create table configs (
  id bigint generated always as identity primary key,
  angle_unit angle_unit not null,
  decimal_places smallint not null check (decimal_places in (0, 3, 4, 5, 6, 7, 8, 9, 10, 20)),
  decimal_separator decimal_separator not null,
  div_precision numeric not null check (div_precision in (1e-6, 1e-7, 1e-8, 1e-9, 1e-10, 1e-11, 1e-12)),
  exit_confirm toggle not null,
  implicit_multi toggle not null,
  input_confirm toggle not null,
  iteration_limit integer not null check (iteration_limit between 100 and 10000),
  language app_language not null,
  log_precision numeric not null check (log_precision in (1e-6, 1e-7, 1e-8, 1e-9, 1e-10, 1e-11, 1e-12)),
  show_accents toggle not null,
  show_errors toggle not null,
  show_explanations toggle not null,
  show_function show_function not null,
  show_trivial_factors trivial_factors not null,
  show_unicode toggle not null,
  show_welcome toggle not null,
  text_case text_case not null,
  constraint configs_unique unique (
    angle_unit, decimal_places, decimal_separator, div_precision, exit_confirm,
    implicit_multi, input_confirm, iteration_limit, language, log_precision,
    show_accents, show_errors, show_explanations, show_function,
    show_trivial_factors, show_unicode, show_welcome, text_case
  )
);

create table funcs (
  id bigint generated always as identity primary key,
  func_type varchar(5) not null check (func_type in ('poly', 'exp', 'log', 'sin', 'cos', 'tan', 'csc', 'sec', 'cot')),
  value_a numeric,
  value_b numeric,
  value_c numeric,
  constraint funcs_unique unique nulls not distinct (func_type, value_a, value_b, value_c)
);

create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name varchar(100) not null,
  role text not null default 'user' check (role in ('user', 'admin')),
  config_id bigint references configs (id),
  func_id bigint references funcs (id)
);
