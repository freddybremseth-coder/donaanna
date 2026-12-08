-- Olivia-only; review and test in isolated database before applying.
BEGIN;
CREATE OR REPLACE FUNCTION olivia_private.guard_profile_entitlements()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.role IS DISTINCT FROM 'b2b_customer'
        OR NEW.subscription IS DISTINCT FROM 'trial'
        OR NEW.subscription_start IS DISTINCT FROM to_char(CURRENT_DATE, 'YYYY-MM-DD') THEN
        RAISE EXCEPTION 'Profile entitlements are server-managed' USING ERRCODE = '42501';
      END IF;
    ELSIF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.subscription IS DISTINCT FROM OLD.subscription
       OR NEW.subscription_start IS DISTINCT FROM OLD.subscription_start THEN
      IF NOT olivia_private.is_olivia_admin() THEN
        RAISE EXCEPTION 'Profile entitlements are server-managed' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION olivia_private.guard_profile_entitlements() FROM PUBLIC;
DROP TRIGGER IF EXISTS guard_profile_entitlements ON olivia.user_profiles;
CREATE TRIGGER guard_profile_entitlements
BEFORE INSERT OR UPDATE ON olivia.user_profiles
FOR EACH ROW EXECUTE FUNCTION olivia_private.guard_profile_entitlements();
COMMIT;
