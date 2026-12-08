-- Run ONLY against a disposable empty PostgreSQL database as postgres.
\set ON_ERROR_STOP on
CREATE ROLE authenticated;
CREATE ROLE anon;
CREATE SCHEMA olivia;
CREATE SCHEMA olivia_private;
CREATE TABLE olivia.user_profiles (
 id uuid PRIMARY KEY, name text NOT NULL DEFAULT '',
 role text NOT NULL DEFAULT 'b2b_customer',
 subscription text NOT NULL DEFAULT 'trial',
 subscription_start text NOT NULL DEFAULT to_char(current_date,'YYYY-MM-DD')
);
CREATE FUNCTION olivia_private.is_olivia_admin() RETURNS boolean
LANGUAGE sql STABLE AS $$ SELECT false $$;
GRANT USAGE ON SCHEMA olivia, olivia_private TO authenticated;
GRANT SELECT, INSERT, UPDATE ON olivia.user_profiles TO authenticated;
\ir ../supabase_migrations/20261208_olivia_profile_guard.sql
INSERT INTO olivia.user_profiles(id,role,subscription)
VALUES ('00000000-0000-0000-0000-000000000001','farmer','annual');
SET ROLE authenticated;
INSERT INTO olivia.user_profiles(id,name)
VALUES ('00000000-0000-0000-0000-000000000002','Customer');
UPDATE olivia.user_profiles SET name='Updated'
WHERE id='00000000-0000-0000-0000-000000000002';
DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM olivia.user_profiles WHERE id='00000000-0000-0000-0000-000000000002' AND name='Updated' AND subscription='trial') THEN
 RAISE EXCEPTION 'Profile defaults or ordinary update failed';
 END IF;
 BEGIN
 UPDATE olivia.user_profiles SET subscription='lifetime' WHERE id='00000000-0000-0000-0000-000000000002';
 RAISE EXCEPTION 'Unauthorized subscription update succeeded';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 BEGIN
 UPDATE olivia.user_profiles SET subscription_start='2099-01-01' WHERE id='00000000-0000-0000-0000-000000000002';
 RAISE EXCEPTION 'Unauthorized date update succeeded';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 BEGIN
 UPDATE olivia.user_profiles SET role='super_admin' WHERE id='00000000-0000-0000-0000-000000000002';
 RAISE EXCEPTION 'Unauthorized role update succeeded';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 BEGIN
 INSERT INTO olivia.user_profiles(id,subscription) VALUES ('00000000-0000-0000-0000-000000000003','annual');
 RAISE EXCEPTION 'Unauthorized subscription insert succeeded';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
END $$;
RESET ROLE;
UPDATE olivia.user_profiles SET subscription='lifetime' WHERE id='00000000-0000-0000-0000-000000000001';
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM olivia.user_profiles WHERE id='00000000-0000-0000-0000-000000000001' AND subscription='lifetime') THEN
 RAISE EXCEPTION 'Trusted update failed';
 END IF;
END $$;
