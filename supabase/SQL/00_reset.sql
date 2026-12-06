DROP TRIGGER if EXISTS on_auth_user_created ON auth.users;

DROP FUNCTION if EXISTS handle_new_user ();

DROP FUNCTION if EXISTS save_profile (jsonb, jsonb);

DROP FUNCTION if EXISTS save_config (jsonb);

DROP FUNCTION if EXISTS save_func (jsonb);

DROP TABLE IF EXISTS funcs cascade;

DROP TABLE IF EXISTS profiles cascade;

DROP TABLE IF EXISTS configs cascade;

DROP TABLE IF EXISTS states cascade;

DROP TYPE if EXISTS toggle cascade;

DROP TYPE if EXISTS user_role cascade;

DROP TYPE if EXISTS func_type cascade;

DROP TYPE if EXISTS angle_unit cascade;

DROP TYPE if EXISTS decimal_separator cascade;

DROP TYPE if EXISTS app_language cascade;

DROP TYPE if EXISTS show_function cascade;

DROP TYPE if EXISTS trivial_factors cascade;

DROP TYPE if EXISTS text_case cascade;
