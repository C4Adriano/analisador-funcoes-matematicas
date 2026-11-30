alter table profiles enable row level security;
alter table configs enable row level security;
alter table funcs enable row level security;

drop policy if exists "profiles_select_own" on profiles;
create policy "profiles_select_own" on profiles
  for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "profiles_update_own" on profiles;
create policy "profiles_update_own" on profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists "configs_select_own" on configs;
create policy "configs_select_own" on configs
  for select to authenticated
  using (exists (select 1 from profiles where profiles.config_id = configs.id and profiles.id = (select auth.uid())));

drop policy if exists "funcs_select_all" on funcs;
create policy "funcs_select_all" on funcs
  for select to anon, authenticated
  using (true);

drop policy if exists "funcs_insert_authenticated" on funcs;
create policy "funcs_insert_authenticated" on funcs
  for insert to authenticated
  with check (true);

revoke update on profiles from authenticated;
grant update (name) on profiles to authenticated;
