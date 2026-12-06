CREATE OR REPLACE FUNCTION handle_new_user () returns trigger language plpgsql security definer
SET
    search_path = '' AS $$
begin
    insert into public.profiles (id, name)
    values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)));
    return new;
end;
$$;

DROP TRIGGER if EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users FOR EACH ROW
EXECUTE FUNCTION handle_new_user ();
