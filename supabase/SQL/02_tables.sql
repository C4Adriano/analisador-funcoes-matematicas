CREATE TABLE configs (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    angle_unit angle_unit NOT NULL,
    decimal_places smallint NOT NULL CHECK (decimal_places IN (0, 3, 4, 5, 6, 7, 8, 9, 10, 20)),
    decimal_separator decimal_separator NOT NULL,
    div_precision numeric NOT NULL CHECK (div_precision IN (1e-6, 1e-7, 1e-8, 1e-9, 1e-10, 1e-11, 1e-12)),
    exit_confirm toggle NOT NULL,
    implicit_multi toggle NOT NULL,
    input_confirm toggle NOT NULL,
    iteration_limit integer NOT NULL CHECK (iteration_limit BETWEEN 100 AND 10000),
    language app_language NOT NULL,
    log_precision numeric NOT NULL CHECK (log_precision IN (1e-6, 1e-7, 1e-8, 1e-9, 1e-10, 1e-11, 1e-12)),
    show_accents toggle NOT NULL,
    show_errors toggle NOT NULL,
    show_explanations toggle NOT NULL,
    show_function show_function NOT NULL,
    show_trivial_factors trivial_factors NOT NULL,
    show_unicode toggle NOT NULL,
    show_welcome toggle NOT NULL,
    text_case text_case NOT NULL,
    CONSTRAINT configs_unique UNIQUE (
        angle_unit,
        decimal_places,
        decimal_separator,
        div_precision,
        exit_confirm,
        implicit_multi,
        input_confirm,
        iteration_limit,
        language,
        log_precision,
        show_accents,
        show_errors,
        show_explanations,
        show_function,
        show_trivial_factors,
        show_unicode,
        show_welcome,
        text_case
    )
);

CREATE TABLE funcs (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    func_type func_type NOT NULL,
    value_a numeric,
    value_b numeric,
    value_c numeric,
    CONSTRAINT funcs_unique UNIQUE nulls NOT DISTINCT (func_type, value_a, value_b, value_c)
);

CREATE TABLE profiles (
    id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    name varchar(100) NOT NULL,
    role user_role NOT NULL DEFAULT 'user',
    config_id bigint REFERENCES configs (id),
    func_id bigint REFERENCES funcs (id)
);
