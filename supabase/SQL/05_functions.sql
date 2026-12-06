CREATE OR REPLACE FUNCTION save_config (p_data jsonb DEFAULT NULL) returns void language plpgsql security definer
SET
    search_path = '' AS $$
declare
    c public.configs;
    v_id bigint;
begin
    if p_data is not null then
        c := jsonb_populate_record(null::public.configs, p_data);

        select id into v_id
        from public.configs
        where (
            angle_unit, decimal_places, decimal_separator, div_precision, exit_confirm,
            implicit_multi, input_confirm, iteration_limit, language, log_precision,
            show_accents, show_errors, show_explanations, show_function,
            show_trivial_factors, show_unicode, show_welcome, text_case
        ) = (
            c.angle_unit, c.decimal_places, c.decimal_separator, c.div_precision, c.exit_confirm,
            c.implicit_multi, c.input_confirm, c.iteration_limit, c.language, c.log_precision,
            c.show_accents, c.show_errors, c.show_explanations, c.show_function,
            c.show_trivial_factors, c.show_unicode, c.show_welcome, c.text_case
        );

        if v_id is null then
            insert into public.configs (
                angle_unit, decimal_places, decimal_separator, div_precision, exit_confirm,
                implicit_multi, input_confirm, iteration_limit, language, log_precision,
                show_accents, show_errors, show_explanations, show_function,
                show_trivial_factors, show_unicode, show_welcome, text_case
            )
            values (
                c.angle_unit, c.decimal_places, c.decimal_separator, c.div_precision, c.exit_confirm,
                c.implicit_multi, c.input_confirm, c.iteration_limit, c.language, c.log_precision,
                c.show_accents, c.show_errors, c.show_explanations, c.show_function,
                c.show_trivial_factors, c.show_unicode, c.show_welcome, c.text_case
            )
            on conflict on constraint configs_unique do update set angle_unit = excluded.angle_unit
            returning id into v_id;
        end if;
    end if;

    update public.profiles
    set config_id = v_id
    where id = (select auth.uid ()) and config_id is distinct from v_id;
end;
$$;

CREATE OR REPLACE FUNCTION save_func (p_data jsonb DEFAULT NULL) returns void language plpgsql security definer
SET
    search_path = '' AS $$
declare
    f public.funcs;
    v_id bigint;
begin
    if p_data is not null then
        f := jsonb_populate_record(null::public.funcs, p_data);

        select id into v_id
        from public.funcs
        where func_type = f.func_type
            and value_a is not distinct from f.value_a
            and value_b is not distinct from f.value_b
            and value_c is not distinct from f.value_c;

        if v_id is null then
            insert into public.funcs (func_type, value_a, value_b, value_c)
            values (f.func_type, f.value_a, f.value_b, f.value_c)
            on conflict on constraint funcs_unique do update set func_type = excluded.func_type
            returning id into v_id;
        end if;
    end if;

    update public.profiles
    set func_id = v_id
    where id = (select auth.uid ()) and func_id is distinct from v_id;
end;
$$;

REVOKE
EXECUTE ON function save_config (jsonb)
FROM
    public,
    anon;

GRANT
EXECUTE ON function save_config (jsonb) TO authenticated;

REVOKE
EXECUTE ON function save_func (jsonb)
FROM
    public,
    anon;

GRANT
EXECUTE ON function save_func (jsonb) TO authenticated;
