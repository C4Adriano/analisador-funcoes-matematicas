ALTER TABLE profiles enable ROW level security;

ALTER TABLE configs enable ROW level security;

ALTER TABLE funcs enable ROW level security;

DROP POLICY if EXISTS profiles_select_own ON profiles;

CREATE POLICY profiles_select_own ON profiles FOR
SELECT
    TO authenticated USING (
        id = (
            SELECT
                auth.uid ()
        )
    );

DROP POLICY if EXISTS profiles_update_own ON profiles;

CREATE POLICY profiles_update_own ON profiles
FOR UPDATE
    TO authenticated USING (
        id = (
            SELECT
                auth.uid ()
        )
    )
WITH
    CHECK (
        id = (
            SELECT
                auth.uid ()
        )
    );

DROP POLICY if EXISTS configs_select_own ON configs;

CREATE POLICY configs_select_own ON configs FOR
SELECT
    TO authenticated USING (
        EXISTS (
            SELECT
                1
            FROM
                profiles
            WHERE
                profiles.config_id = configs.id
                AND profiles.id = (
                    SELECT
                        auth.uid ()
                )
        )
    );

DROP POLICY if EXISTS funcs_select_all ON funcs;

CREATE POLICY funcs_select_all ON funcs FOR
SELECT
    TO anon,
    authenticated USING (TRUE);

DROP POLICY if EXISTS funcs_insert_authenticated ON funcs;

CREATE POLICY funcs_insert_authenticated ON funcs FOR insert TO authenticated
WITH
    CHECK (TRUE);

REVOKE
UPDATE ON profiles
FROM
    authenticated;

GRANT
UPDATE (name) ON profiles TO authenticated;
