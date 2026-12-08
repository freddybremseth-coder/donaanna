-- Apply only after isolated integration tests and public intake dependency review.
BEGIN;
CREATE OR REPLACE FUNCTION olivia.create_internal_quote_atomic(
  p_company text, p_contact_name text, p_email text,
  p_package_name text, p_quantity integer, p_amount numeric, p_notes text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog
AS $$
DECLARE
  v_id text := gen_random_uuid()::text;
  v_customer olivia.commerce_customers%ROWTYPE;
  v_order olivia.commerce_orders%ROWTYPE;
  v_targets jsonb := '["realtyflow","email","dashboard"]'::jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT COALESCE(olivia_private.is_internal_user(),false) THEN
    RAISE EXCEPTION 'Internal access required' USING ERRCODE='42501';
  END IF;
  IF p_company IS NULL OR length(btrim(p_company)) NOT BETWEEN 1 AND 200
     OR p_contact_name IS NULL OR length(btrim(p_contact_name)) NOT BETWEEN 1 AND 200
     OR p_email IS NULL OR length(btrim(p_email)) > 254 OR btrim(p_email) !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
     OR p_package_name IS NULL OR length(btrim(p_package_name)) NOT BETWEEN 1 AND 200
     OR p_quantity IS NULL OR p_quantity NOT BETWEEN 1 AND 100000
     OR p_amount IS NULL OR NOT (p_amount BETWEEN 0 AND 10000000) OR p_amount <> round(p_amount,2)
     OR length(coalesce(p_notes,'')) > 4000 THEN
    RAISE EXCEPTION 'Invalid quote details' USING ERRCODE='22023';
  END IF;
  INSERT INTO olivia.commerce_customers(id,name,company,contact_name,email,customer_type,price_tier,payment_terms,status,notes,metadata)
  VALUES ('cust-'||v_id,btrim(p_contact_name),btrim(p_company),btrim(p_contact_name),lower(btrim(p_email)),'b2b','b2b','Avtales','lead',nullif(btrim(p_notes),''),jsonb_build_object('source','olivia-commerce','lastPackage',btrim(p_package_name)))
  RETURNING * INTO v_customer;
  INSERT INTO olivia.commerce_orders(id,order_number,customer_id,customer_name,order_type,status,payment_status,subtotal,total_amount,currency,notes,metadata)
  VALUES ('order-'||v_id,'DA-'||extract(year from current_date)::text||'-'||v_id,v_customer.id,v_customer.company,'quote','Tilbud','pending',p_amount,p_amount,'EUR',p_quantity::text||' x '||btrim(p_package_name)||CASE WHEN coalesce(btrim(p_notes),'')='' THEN '' ELSE ' · '||btrim(p_notes) END,
  jsonb_build_object('source','olivia-commerce','packageName',btrim(p_package_name),'quantity',p_quantity,'notificationTargets',v_targets,'priceBasis','manual_internal_quote','createdBy',auth.uid()))
  RETURNING * INTO v_order;
  INSERT INTO olivia.commerce_notifications(id,event_type,title,body,severity,channel_targets,status,related_order_id,related_customer_id,payload)
  VALUES ('notify-'||v_id,'quote_created','Nytt B2B-tilbud: '||v_customer.company,btrim(p_package_name)||' · EUR '||p_amount::text,'high',v_targets,'new',v_order.id,v_customer.id,
  jsonb_build_object('company',v_customer.company,'contactName',v_customer.contact_name,'email',v_customer.email,'packageName',btrim(p_package_name),'quantity',p_quantity,'amount',p_amount));
  RETURN jsonb_build_object('customer',to_jsonb(v_customer),'order',to_jsonb(v_order),'notificationSaved',true);
END;
$$;
REVOKE ALL ON FUNCTION olivia.create_internal_quote_atomic(text,text,text,text,integer,numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION olivia.create_internal_quote_atomic(text,text,text,text,integer,numeric,text) TO authenticated;
COMMIT;
