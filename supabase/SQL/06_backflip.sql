INSERT INTO
    public.profiles (id, name)
SELECT
    id,
    coalesce(raw_user_meta_data ->> 'name', split_part(email, '@', 1)) AS name
FROM
    auth.users
ON CONFLICT (id) DO NOTHING;
