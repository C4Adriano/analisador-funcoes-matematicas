CREATE TYPE toggle AS enum('on', 'off');

CREATE TYPE user_role AS enum('user', 'admin');

CREATE TYPE func_type AS enum('poly', 'exp', 'log', 'sin', 'cos', 'tan', 'csc', 'sec', 'cot');

CREATE TYPE angle_unit AS enum('deg', 'rad');

CREATE TYPE decimal_separator AS enum('comma', 'dot');

CREATE TYPE app_language AS enum('pt-br', 'pt-pt', 'en-us', 'en-gb', 'es-419', 'es-es');

CREATE TYPE show_function AS enum('on', 'off', 'changed');

CREATE TYPE trivial_factors AS enum('on', 'off', 'zero', 'one');

CREATE TYPE text_case AS enum('default', 'uppercase', 'capitalized', 'lowercase');
