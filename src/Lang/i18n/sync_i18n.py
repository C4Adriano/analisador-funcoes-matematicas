#
# Copyright (c) 2025-present Adriano Lima
# Licensed under LICENSE.md. All rights reserved.
#

import argparse
from collections.abc import Callable, Iterator, Sequence
from copy import deepcopy
from dataclasses import dataclass, field
import hashlib
import io
import json
import os
from pathlib import Path
import re
import sys
import time
import traceback
from typing import NamedTuple, cast

type JsonValue = str | int | float | bool | list[JsonValue] | dict[str, JsonValue] | None
type JsonObject = dict[str, JsonValue]
type Replacement = str | Callable[[re.Match[str]], str]

MASTER = "pt-BR"
BASES = ("pt-BR", "en-US", "es-419")
VARIANTS = {"pt-PT": "pt-BR", "en-GB": "en-US", "es-ES": "es-419"}
TODO_MARKER = "[//TODO]"
PAUSE_SECONDS = 0.5
MAX_LISTED = 10
TAG_WIDTH = 12
WIDTH = 60
INDENT = " " * TAG_WIDTH
TAGS = {
    "ok": "OK",
    "changed": "ALTERADO",
    "pending": "PENDENTE",
    "warning": "AVISO",
    "blocked": "BLOQUEADO",
    "migrated": "MIGRADO",
    "pruned": "PODADO",
    "tip": "DICA",
    "interrupted": "INTERROMPIDO",
}
COLORS = {
    "ok": "\033[32m",
    "changed": "\033[36m",
    "pending": "\033[33m",
    "warning": "\033[33m",
    "blocked": "\033[31m",
    "migrated": "\033[35m",
    "pruned": "\033[35m",
    "tip": "\033[34m",
    "interrupted": "\033[33m",
    "error": "\033[31m",
    "title": "\033[1;36m",
    "section": "\033[1m",
    "line": "\033[2m",
    "item": "\033[36m",
}
RESET = "\033[0m"
PROTECTED = re.compile(r"(\{[^{}]*\}|\[//TODO\])")
PLACEHOLDER = re.compile(r"\{[^{}]*\}")
SCHEMA_TYPES: dict[type, str] = {
    str: "string",
    bool: "boolean",
    int: "integer",
    float: "number",
    type(None): "null",
}


class Msg:
    TITLE = "Sincronização dos arquivos de i18n"
    HEADER_DIR = "Diretório: {path}"
    HEADER_MASTER = "Arquivo mestre: {name}.json"
    SEC_BASES = "1/5  Bases em relação ao mestre ({master}.json)"
    SEC_VARIANTS = "2/5  Variantes (base + regras + overrides)"
    SEC_ORPHANS = "3/5  Chaves órfãs nas bases"
    SEC_PLACEHOLDERS = "4/5  {{placeholders}}"
    SEC_ARTIFACTS = "5/5  Schema e .d.ts"
    SEC_SUMMARY = "Resumo"
    MORE = "... e mais {count} (use -v para listar tudo)"
    BASE_MISSING = "{name}.json não foi encontrado em {dir}; a base foi ignorada."
    BASE_MISSING_NOTE = "Variantes que dependem dela e não serão geradas: {variants}"
    BASE_ADDED = "{name}.json: {count} chave(s) nova(s) copiada(s) do mestre, marcadas com {marker}."
    BASE_OK = "{name}.json já tem todas as chaves do mestre."
    BASE_PENDING = "{name}.json: {count} texto(s) ainda marcado(s) com {marker} (precisam de tradução):"
    VARIANT_BASE_MISSING = "{variant}.json não foi gerado: a base {base}.json não está disponível."
    MIGRATED = "{path}: {count} override(s) criado(s) a partir de {variant}.json."
    MIGRATED_NOTE = "Só entra em overrides o que as regras não reproduzem. Confira o arquivo antes de seguir."
    OVERRIDE_ORPHANS = "{path}: {count} chave(s) sem correspondente em {base}.json (foram renomeadas ou apagadas na base?):"
    PRUNED = "{path}: {count} override(s) redundante(s) removido(s) (as regras já geram o mesmo texto)."
    REDUNDANT = "{path}: {count} override(s) já são gerados pelas regras. Rode com --prune para limpá-los."
    RULES_LIST = "{variant}: {count} chave(s) alteradas só pelas regras:"
    BLOCKED = "{variant}.json foi editado à mão depois da última geração; nada foi sobrescrito."
    BLOCKED_DIFF = "{count} chave(s) diferem do que seria gerado agora:"
    BLOCKED_KEEP = "Para manter a edição: mova-a para {path}."
    BLOCKED_DROP = "Para descartá-la e regenerar: rode de novo com --force."
    VARIANT_CREATED = "{variant}.json criado ({total} chaves)."
    VARIANT_UNCHANGED = "{variant}.json já estava atualizado ({total} chaves)."
    VARIANT_UPDATED = "{variant}.json atualizado: {changed} chave(s) mudaram ({total} no total)."
    VARIANT_REFORMATTED = "{variant}.json reescrito: mesmo conteúdo, só a formatação mudou."
    ORPHANS_OK = "{name}.json não tem chaves órfãs."
    ORPHANS_FOUND = "{name}.json: {count} chave(s) sem correspondente em {master}.json:"
    PLACEHOLDERS_OK = "Todos os {{placeholders}} batem com {master}.json ({count} arquivo(s) conferidos)."
    PLACEHOLDERS_BAD = "{name}: {count} chave(s) com {{placeholders}} diferentes de {master}.json:"
    PLACEHOLDERS_NOTE = "Placeholder faltando ou renomeado aparece literal para o usuário (ex.: {{language}})."
    ARTIFACT_UPDATED = "{name} atualizado: {path}"
    ARTIFACT_UNCHANGED = "{name} já estava atualizado: {path}"
    SUMMARY_LINE = "{label:<19} {total} chaves = {inherited} herdadas + {rules} por regras + {overrides} overrides"
    SUMMARY_BLOCKED = "{label:<19} BLOQUEADA, o arquivo não foi atualizado"
    ISSUE_BLOCKED = "{count} variante(s) bloqueada(s)"
    ISSUE_WARNINGS = "{count} aviso(s)"
    ISSUE_PENDING = "{count} texto(s) aguardando tradução ({marker})"
    FINAL_CLEAN = "Concluído. Nenhuma pendência."
    FINAL_ISSUES = "Concluído com pendências: {issues}."
    FINAL_QUIET = "i18n: {text}"
    INTERRUPTED = "Interrompido pelo usuário (Ctrl+C). Arquivos já gravados foram mantidos."


class ErrorInfo(NamedTuple):
    what: str
    cause: str
    fix: str


ERRORS: dict[str, ErrorInfo] = {
    "E01": ErrorInfo(
        "Arquivo mestre não encontrado: {path}",
        "O script procura o mestre na pasta {dir} e ele não está lá.",
        "Rode o script a partir da pasta dos JSONs ou passe a pasta: python {script} <pasta>",
    ),
    "E02": ErrorInfo(
        "JSON inválido em {path} (linha {line}, coluna {col}): {reason}",
        "{hint}",
        "Abra o arquivo nessa linha e corrija (o VS Code sublinha o problema). Se for o i18n.lock.json, pode apagá-lo: ele é recriado.",
    ),
    "E03": ErrorInfo(
        "Não foi possível {action} {path}: {detail}",
        "Arquivo aberto ou bloqueado por outro programa, sem permissão, caminho inexistente ou texto fora de UTF-8.",
        "Feche o arquivo em outros programas, confira permissões e o caminho, e rode de novo.",
    ),
    "E04": ErrorInfo(
        "O --migrate não sobrescreve overrides que já existem: {paths}",
        "O --migrate deve rodar UMA vez; refazer apagaria overrides escritos à mão.",
        "Se quer mesmo refazer, use --migrate --force (as diferenças serão recalculadas a partir das variantes atuais).",
    ),
    "E05": ErrorInfo(
        "Não há o que migrar: arquivo(s) ausente(s) em {path}: {variants}",
        "O --migrate lê as variantes atuais para descobrir o que difere das regras.",
        "Se a variante é nova, crie o arquivo dela em {overrides_dir} contendo {{}} e rode sem --migrate.",
    ),
    "E06": ErrorInfo(
        "{variant}.json existe, mas {override} não.",
        "Sem o override, a variante seria gerada só pelas regras e sobrescreveria as diferenças escritas à mão.",
        "Rode uma vez: python {script} --migrate (cria os overrides a partir dos arquivos atuais).",
    ),
    "E07": ErrorInfo(
        "{path} deve ter um objeto JSON na raiz, mas contém {kind}.",
        "Os arquivos de i18n são sempre {{ ... }} com as chaves dentro.",
        "Corrija o arquivo para começar com {{ e terminar com }}.",
    ),
    "E99": ErrorInfo(
        "Erro inesperado ({kind}): {detail}",
        "Provavelmente um bug do script ou um arquivo fora do formato esperado.",
        "Rode de novo com --debug para ver o traceback completo e anote a saída.",
    ),
}

JSON_HINTS: dict[str, str] = {
    "Expecting property name enclosed in double quotes": "Geralmente é uma vírgula sobrando antes de } ou uma chave sem aspas duplas.",
    "Expecting ',' delimiter": "Falta uma vírgula entre dois itens, ou há aspas sem fechar logo antes.",
    "Expecting ':' delimiter": "Falta o ':' depois do nome da chave.",
    "Expecting value": "Falta um valor, há vírgula sobrando antes de ] ou }, ou o arquivo está vazio.",
    "Unterminated string": "Há um texto com aspas abertas e sem fechar.",
    "Invalid control character": "Há uma quebra de linha ou tab dentro de um texto; use \\n.",
    "Invalid \\escape": "Há uma barra invertida inválida dentro de um texto; use \\\\ para uma barra.",
    "Extra data": "Há conteúdo depois do fim do JSON (chave '}' a mais, ou dois objetos no arquivo).",
    "Unexpected UTF-8 BOM": "O arquivo foi salvo com BOM; salve-o como UTF-8 sem BOM.",
}
JSON_HINT_DEFAULT = "Erro de sintaxe perto dessa posição (vírgula, aspas ou chave faltando/sobrando)."


class SyncError(Exception):
    def __init__(self, code: str, extra: list[str] | None = None, **params: object) -> None:
        super().__init__(code)
        self.code = code
        self.extra = extra or []
        self.params = params


class Console:
    def __init__(self, verbosity: int, pause: float, *, color: bool = True) -> None:
        self.verbosity = verbosity
        self.pause = pause
        self.sections = 0
        self.warnings = 0
        self.color = color and sys.stdout.isatty() and ("NO_COLOR" not in os.environ and os.environ.get("TERM", "").lower() != "dumb")

    def paint(self, text: str, color: str) -> str:
        return f"{COLORS[color]}{text}{RESET}" if self.color else text

    def plain_line(self, template: str, **params: object) -> str:
        return template.format(**params)

    def line(self, template: str, *, level: int = 1, **params: object) -> None:
        if self.verbosity >= level:
            print(self.paint(self.plain_line(template, **params), "line"))

    def say(self, tag: str, template: str, *, level: int = 1, **params: object) -> None:
        if self.verbosity >= level:
            label = f"[{tag}]" if tag else ""
            prefix = f"{label:<{TAG_WIDTH}}"
            print(f"{self.paint(prefix, self._tag_color(tag))}{template.format(**params)}")

    def _tag_color(self, tag: str) -> str:
        for kind, name in TAGS.items():
            if name == tag:
                return kind

        return "error" if tag.startswith("ERRO") else "ok"

    def status(self, kind: str, template: str, *, level: int = 1, **params: object) -> None:
        self.say(TAGS[kind], template, level=level, **params)

    def ok(self, template: str, *, level: int = 1, **params: object) -> None:
        self.status("ok", template, level=level, **params)

    def changed(self, template: str, *, level: int = 2, **params: object) -> None:
        self.status("changed", template, level=level, **params)

    def note(self, template: str, *, level: int = 1, **params: object) -> None:
        self.say("", template, level=level, **params)

    def warn(self, template: str, **params: object) -> None:
        self.warnings += 1
        self.status("warning", template, level=0, **params)

    def items(self, items: Sequence[str], *, level: int = 1) -> None:
        if self.verbosity < level:
            return

        shown = items if self.verbosity >= 2 else items[:MAX_LISTED]

        for item in shown:
            bullet = self.paint("-", "item")
            print(f"{INDENT}{bullet} {item}")

        if len(shown) < len(items):
            self.note(Msg.MORE, level=level, count=len(items) - len(shown))

    def header(self, title: str) -> None:
        if self.verbosity >= 1:
            print(self.paint(title, "title"))
            print(self.paint("=" * WIDTH, "title"))

    def section(self, title: str, **params: object) -> None:
        if self.verbosity < 1:
            return

        if self.sections and self.pause:
            time.sleep(self.pause)

        self.sections += 1
        print()
        print(self.paint(title.format(**params), "section"))
        print(self.paint("-" * WIDTH, "line"))

    def final(self, text: str) -> None:
        if self.verbosity < 1:
            color = "warning" if "pendência" in text.lower() else "ok"
            print(self.paint(Msg.FINAL_QUIET.format(text=text), color))
            return

        print()
        border = "=" * WIDTH
        color = "warning" if "pendência" in text.lower() else "ok"
        print(self.paint(border, color))
        print(self.paint(text, color))
        print(self.paint(border, color))

    def error(self, error: SyncError, script: str) -> None:
        what, cause, fix = ERRORS[error.code]
        params: dict[str, object] = {"script": script, **error.params}
        label = f"[ERRO {error.code}]"
        print(f"{self.paint(f'{label:<{TAG_WIDTH}}', 'error')}{what.format(**params)}")

        for extra in error.extra:
            print(self.paint(INDENT + extra, "line"))

        print(f"{INDENT}{self.paint('Causa:', 'warning')} {cause.format(**params)}")
        print(f"{INDENT}{self.paint('Como resolver:', 'tip')} {fix.format(**params)}")


@dataclass(frozen=True)
class Rules:
    words: dict[str, str] = field(default_factory=dict)  # type: ignore
    regex: tuple[tuple[str, Replacement], ...] = ()
    quotes: tuple[str, str] | None = None


def _subscript_to_number(match: re.Match[str]) -> str:
    return f"{match.group(1)} {ord(match.group(2)) - 0x2080}"


_PRETERITE = {"ou": "aste", "eu": "este", "iu": "iste"}


def _voce_preterite(match: re.Match[str]) -> str:
    pronoun, stem, ending = match.groups()
    tu = "Tu" if pronoun[0].isupper() else "tu"

    return f"{tu} {stem}{_PRETERITE[ending]}"


_IZE = r"(?i)\b([A-Za-z]{2,}?)(iz|yz)(e|es|ed|ing|er|ers|ation|ations)\b"
_NOT_ISE = frozenset(
    [
        "size",
        "sizes",
        "sized",
        "sizing",
        "resize",
        "resized",
        "resizing",
        "downsize",
        "downsized",
        "upsize",
        "oversize",
        "oversized",
        "prize",
        "prizes",
        "prized",
        "seize",
        "seized",
        "seizing",
        "capsize",
        "capsized",
    ]
)


def _ize_to_ise(match: re.Match[str]) -> str:
    word = match.group(0)

    if word.lower() in _NOT_ISE:
        return word

    stem, kind, ending = match.groups()
    result = stem + ("is" if kind.lower() == "iz" else "ys") + ending

    return result.upper() if word.isupper() else result


RULES: dict[str, Rules] = {
    "pt-PT": Rules(
        quotes=("«", "»"),
        regex=(
            (r"\b([Vv]ocê) (\w+?)(ou|eu|iu)\b", _voce_preterite),
            (r"\bObs\.", "Nota"),
            (r"\b(Nota)([₁-₉])", _subscript_to_number),
        ),
        words={
            "Configurações": "Definições",
            "Exibe": "Mostra",
            "Deseja": "Pretendes",
            "Digite": "Introduz",
            "restaura": "repõe",
            "Revisar": "Rever",
            "pertencente": "pertence",
            "ômega": "ómega",
            "rô": "ró",
            "parêntese": "parêntesis",
            "Inclinação": "Declive",
            "laços": "ciclos",
            "você quis": "quiseste",
        },
    ),
    "en-GB": Rules(
        regex=(
            (_IZE, _ize_to_ise),
            (r"\b(Note)([₁-₉])", _subscript_to_number),
        ),
        words={
            "color": "colour",
            "colors": "colours",
            "favorite": "favourite",
            "behavior": "behaviour",
            "center": "centre",
            "slope": "gradient",
            "parenthesis": "bracket",
            "parentheses": "brackets",
            "affine": "linear",
            "do you want": "would you like",
        },
    ),
    "es-ES": Rules(
        words={
            "aún": "todavía",
            "polinomiales": "polinómicas",
            "polinomial": "polinómica",
            "intersectan": "cortan",
            "ingresar": "introducir",
            "ingresado": "introducido",
            "ingresados": "introducidos",
            "deshabilitado": "desactivado",
            "deshabilitados": "desactivados",
            "deshabilitar": "desactivar",
            "deshabilitarán": "desactivarán",
            "deshabilitarse": "desactivarse",
            "habilitarlas": "activarlas",
            "reemplazar": "sustituir",
            "reemplazará": "sustituirá",
            "reemplazarán": "sustituirán",
            "variaciones": "variantes",
        },
    ),
}


class Translator:
    def __init__(self, rules: Rules) -> None:
        self.words = {word.lower(): new for word, new in rules.words.items()}
        names = sorted(self.words, key=len, reverse=True)
        self.word_pattern = re.compile(r"\b(" + "|".join(map(re.escape, names)) + r")\b", re.IGNORECASE) if names else None
        self.regex = [(re.compile(pattern), repl) for pattern, repl in rules.regex]
        self.quote_table = (
            str.maketrans(
                {
                    "“": rules.quotes[0],
                    "«": rules.quotes[0],
                    "”": rules.quotes[1],
                    "»": rules.quotes[1],
                }
            )
            if rules.quotes
            else None
        )

    def swap(self, match: re.Match[str]) -> str:
        source = match.group(0)
        target = self.words[source.lower()]

        if len(source) > 1 and source.isupper():
            return target.upper()

        return target[0].upper() + target[1:] if source[0].isupper() else target

    def translate(self, text: str) -> str:
        parts = PROTECTED.split(text)

        for index in range(0, len(parts), 2):
            part = parts[index]

            if self.word_pattern:
                part = self.word_pattern.sub(self.swap, part)

            for pattern, repl in self.regex:
                part = pattern.sub(repl, part)

            parts[index] = part.translate(self.quote_table) if self.quote_table else part

        return "".join(parts)

    def derive(self, node: JsonValue) -> JsonValue:
        if isinstance(node, dict):
            return {key: self.derive(value) for key, value in node.items()}

        return self.translate(node) if isinstance(node, str) else node


def display_path(path: Path) -> Path:
    try:
        return path.relative_to(Path.cwd())
    except ValueError:
        return path


def json_error(path: Path, exc: json.JSONDecodeError) -> SyncError:
    lines = exc.doc.splitlines() or [""]
    text = lines[exc.lineno - 1] if exc.lineno <= len(lines) else ""
    text = text.replace("\t", " ").rstrip()
    shown = text[:100] + ("..." if len(text) > 100 else "")
    prefix = f"linha {exc.lineno}: "
    hint = next(
        (hint for start, hint in JSON_HINTS.items() if exc.msg.startswith(start)),
        JSON_HINT_DEFAULT,
    )

    return SyncError(
        "E02",
        extra=[
            prefix + shown,
            " " * (len(prefix) + min(exc.colno - 1, len(shown))) + "^",
        ],
        path=display_path(path),
        line=exc.lineno,
        col=exc.colno,
        reason=exc.msg,
        hint=hint,
    )


def load(path: Path) -> JsonObject:
    try:
        with open(path, encoding="utf-8") as file:
            data = json.load(file)
    except json.JSONDecodeError as exc:
        raise json_error(path, exc) from exc
    except (OSError, UnicodeDecodeError) as exc:
        raise SyncError("E03", action="ler", path=display_path(path), detail=str(exc)) from exc

    if not isinstance(data, dict):
        raise SyncError("E07", path=display_path(path), kind=type(data).__name__)

    return cast(JsonObject, data)


def dump_json(data: JsonObject) -> str:
    return json.dumps(data, ensure_ascii=False, indent=4) + "\n"


def write_text(path: Path, text: str) -> bool:
    try:
        if path.exists() and path.read_text(encoding="utf-8") == text:
            return False

        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8", newline="\n")
    except (OSError, UnicodeDecodeError) as exc:
        raise SyncError("E03", action="gravar", path=display_path(path), detail=str(exc)) from exc

    return True


def digest(data: JsonObject) -> str:
    text = json.dumps(data, ensure_ascii=False, sort_keys=True)

    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def join(prefix: str, key: str) -> str:
    return f"{prefix}.{key}" if prefix else key


def leaves(node: JsonObject, prefix: str = "") -> Iterator[tuple[str, JsonValue]]:
    for key, value in node.items():
        path = join(prefix, key)

        if isinstance(value, dict):
            yield from leaves(value, path)
        else:
            yield path, value


def differing_paths(first: JsonObject, second: JsonObject) -> list[str]:
    left, right = dict(leaves(first)), dict(leaves(second))
    paths = [path for path in left if left[path] != right.get(path)]

    return paths + [path for path in right if path not in left]


def merge(base: JsonObject, override: JsonObject) -> JsonObject:
    result: JsonObject = {}

    for key, value in base.items():
        other = override.get(key, value)
        result[key] = merge(value, other) if isinstance(value, dict) and isinstance(other, dict) else other

    return result


def diff(actual: JsonObject, expected: JsonObject) -> JsonObject:
    result: JsonObject = {}

    for key, value in actual.items():
        other = expected.get(key)

        if isinstance(value, dict) and isinstance(other, dict):
            if nested := diff(value, other):
                result[key] = nested
        elif value != other:
            result[key] = value

    return result


def remove_redundant(override: JsonObject, derived: JsonObject, prefix: str = "") -> list[str]:
    removed: list[str] = []

    for key in list(override):
        path = join(prefix, key)
        value, other = override[key], derived.get(key)

        if isinstance(value, dict) and isinstance(other, dict):
            removed += remove_redundant(value, other, path)

            if not value:
                del override[key]
        elif value == other:
            removed.append(path)
            del override[key]

    return removed


def fill_missing(target: JsonObject, source: JsonObject, prefix: str = "") -> list[str]:
    added: list[str] = []

    for key, value in source.items():
        path = join(prefix, key)

        if isinstance(value, dict):
            existing = target.get(key)
            child: JsonObject = existing if isinstance(existing, dict) else {}
            target[key] = child
            added += fill_missing(child, value, path)
        elif key not in target:
            target[key] = f"{TODO_MARKER} {value}" if isinstance(value, str) else value
            added.append(path)

    return added


def find_orphans(target: JsonObject, source: JsonObject, prefix: str = "") -> list[str]:
    orphans: list[str] = []

    for key, value in target.items():
        path = join(prefix, key)
        other = source.get(key)

        if key not in source:
            orphans.append(path)
        elif isinstance(value, dict) and isinstance(other, dict):
            orphans += find_orphans(value, other, path)

    return orphans


def todo_paths(data: JsonObject) -> list[str]:
    return [path for path, value in leaves(data) if isinstance(value, str) and value.startswith(TODO_MARKER)]


def placeholder_problems(data: JsonObject, master: JsonObject) -> list[str]:
    expected = {path: sorted(PLACEHOLDER.findall(value)) for path, value in leaves(master) if isinstance(value, str)}
    problems: list[str] = []

    for path, value in leaves(data):
        if isinstance(value, str) and path in expected:
            found = sorted(PLACEHOLDER.findall(value))

            if found != expected[path]:
                problems.append(f"{path}: esperado {expected[path]}, encontrado {found}")

    return problems


def build_schema(node: JsonValue) -> JsonObject:
    if isinstance(node, dict):
        return {
            "type": "object",
            "additionalProperties": False,
            "properties": {key: build_schema(value) for key, value in node.items()},
        }

    if isinstance(node, list):
        return {"type": "array", "items": build_schema(node[0]) if node else {}}

    return {"type": SCHEMA_TYPES[type(node)]}


@dataclass
class VariantReport:
    variant: str
    base: str
    total: int
    rules: int
    overrides: int
    blocked: bool = False


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Sincroniza os arquivos de i18n.")
    parser.add_argument(
        "directory",
        nargs="?",
        type=Path,
        help="pasta dos JSONs (padrão: a pasta deste script)",
    )
    options = (
        ("--migrate", "cria overrides/ a partir das variantes atuais (use UMA vez)"),
        ("--prune", "apaga dos overrides o que as regras já geram"),
        ("--force", "sobrescreve variantes editadas à mão e overrides existentes"),
        ("--nosleep", "sem pausas entre os tópicos"),
        ("--debug", "mostra o traceback completo quando algo falha"),
        ("--no-color", "desativa as cores ANSI"),
    )
    for option, help_text in options:
        parser.add_argument(option, action="store_true", help=help_text)
    verbosity = parser.add_mutually_exclusive_group()
    verbosity.add_argument("-q", "--quiet", action="store_true", help="só avisos, erros e a linha final")
    verbosity.add_argument(
        "-v",
        "--verbose",
        action="store_true",
        help="mostra também as listas completas de chaves",
    )

    return parser.parse_args()


def run(args: argparse.Namespace, out: Console) -> int:
    directory: Path = args.directory or Path(__file__).resolve().parent
    overrides_dir = directory / "overrides"
    lock_path = directory / "i18n.lock.json"

    out.header(Msg.TITLE)
    out.line(Msg.HEADER_DIR, path=directory)
    out.line(Msg.HEADER_MASTER, name=MASTER)
    out.section(Msg.SEC_BASES, master=MASTER)

    if not (directory / f"{MASTER}.json").exists():
        raise SyncError("E01", path=display_path(directory / f"{MASTER}.json"), dir=directory)

    bases: dict[str, JsonObject] = {}

    for name in BASES:
        path = directory / f"{name}.json"

        if path.exists():
            bases[name] = load(path)
            continue

        out.warn(Msg.BASE_MISSING, name=name, dir=display_path(directory))

        if dependents := [v for v, base in VARIANTS.items() if base == name]:
            out.note(Msg.BASE_MISSING_NOTE, level=0, variants=", ".join(dependents))

    master = bases[MASTER]
    pending = 0

    for name, data in bases.items():
        if name != MASTER:
            if added := fill_missing(data, master):
                write_text(directory / f"{name}.json", dump_json(data))
                out.changed(
                    Msg.BASE_ADDED,
                    name=name,
                    count=len(added),
                    marker=TODO_MARKER,
                )
            else:
                out.ok(Msg.BASE_OK, name=name)

        if todos := todo_paths(data):
            pending += len(todos)
            out.status(
                "pending",
                Msg.BASE_PENDING,
                level=0,
                name=name,
                count=len(todos),
                marker=TODO_MARKER,
            )
            out.items(todos)

    out.section(Msg.SEC_VARIANTS)
    lock: JsonObject = load(lock_path) if lock_path.exists() else {}

    if args.migrate:
        existing = [str(display_path(overrides_dir / f"{variant}.json")) for variant in VARIANTS if (overrides_dir / f"{variant}.json").exists()]

        if existing and not args.force:
            raise SyncError("E04", paths=", ".join(existing))

        missing = [f"{variant}.json" for variant in VARIANTS if not (directory / f"{variant}.json").exists()]

        if missing:
            raise SyncError(
                "E05",
                variants=", ".join(missing),
                path=directory,
                overrides_dir=display_path(overrides_dir),
            )

    reports: list[VariantReport] = []
    outputs: dict[str, JsonObject] = {}

    for variant, base_name in VARIANTS.items():
        if base_name not in bases:
            out.warn(Msg.VARIANT_BASE_MISSING, variant=variant, base=base_name)
            continue

        base = bases[base_name]
        derived = cast(JsonObject, Translator(RULES[variant]).derive(base))
        variant_path = directory / f"{variant}.json"
        override_path = overrides_dir / f"{variant}.json"
        label = display_path(override_path)
        on_disk = load(variant_path) if variant_path.exists() else None

        if args.migrate:
            override = diff(on_disk or {}, derived)
            write_text(override_path, dump_json(override))
            out.status(
                "migrated",
                Msg.MIGRATED,
                path=label,
                count=len(dict(leaves(override))),
                variant=variant,
            )
            out.note(Msg.MIGRATED_NOTE)
        elif override_path.exists():
            override = load(override_path)
        elif on_disk is not None:
            raise SyncError("E06", variant=variant, override=label)
        else:
            override = {}

        if orphans := find_orphans(override, base):
            out.warn(Msg.OVERRIDE_ORPHANS, path=label, count=len(orphans), base=base_name)
            out.items(orphans, level=0)

        redundant = remove_redundant(override if args.prune else deepcopy(override), derived)

        if redundant and args.prune:
            write_text(override_path, dump_json(override))
            out.status("pruned", Msg.PRUNED, path=label, count=len(redundant))
            out.items(redundant, level=2)
        elif redundant:
            out.status("tip", Msg.REDUNDANT, path=label, count=len(redundant))
            out.items(redundant, level=2)

        final = merge(derived, override)
        outputs[variant] = final
        overridden = {path for path, _ in leaves(override)} - set(orphans)
        rule_paths = [path for (path, new), (_, old) in zip(leaves(derived), leaves(base), strict=True) if new != old and path not in overridden]
        report = VariantReport(
            variant,
            base_name,
            len(dict(leaves(final))),
            len(rule_paths),
            len(overridden),
        )
        reports.append(report)

        if rule_paths:
            out.ok(Msg.RULES_LIST, level=2, variant=variant, count=len(rule_paths))
            out.items(rule_paths, level=2)

        if on_disk is not None and variant in lock and not (args.migrate or args.force) and digest(on_disk) != lock[variant]:
            report.blocked = True
            edited = differing_paths(on_disk, final)
            out.status("blocked", Msg.BLOCKED, level=0, variant=variant)
            out.note(Msg.BLOCKED_DIFF, level=0, count=len(edited))
            out.items(edited, level=0)
            out.note(Msg.BLOCKED_KEEP, level=0, path=label)
            out.note(Msg.BLOCKED_DROP, level=0)
            continue

        wrote = write_text(variant_path, dump_json(final))
        lock[variant] = digest(final)

        if on_disk is None:
            out.changed(Msg.VARIANT_CREATED, variant=variant, total=report.total)
        elif not wrote:
            out.ok(Msg.VARIANT_UNCHANGED, variant=variant, total=report.total)
        elif changed := differing_paths(on_disk, final):
            out.changed(
                Msg.VARIANT_UPDATED,
                variant=variant,
                changed=len(changed),
                total=report.total,
            )
            out.items(changed, level=2)
        else:
            out.changed(Msg.VARIANT_REFORMATTED, variant=variant)

    write_text(lock_path, dump_json(dict(sorted(lock.items()))))

    out.section(Msg.SEC_ORPHANS)

    for name, data in bases.items():
        if name == MASTER:
            continue

        if orphans := find_orphans(data, master):
            out.warn(Msg.ORPHANS_FOUND, name=name, count=len(orphans), master=MASTER)
            out.items(orphans, level=0)
        else:
            out.ok(Msg.ORPHANS_OK, name=name)

    out.section(Msg.SEC_PLACEHOLDERS)
    every_locale = bases | outputs
    placeholders_ok = True

    for name, data in every_locale.items():
        if problems := placeholder_problems(data, master):
            placeholders_ok = False
            out.warn(Msg.PLACEHOLDERS_BAD, name=name, count=len(problems), master=MASTER)
            out.items(problems, level=0)

    if placeholders_ok:
        out.ok(Msg.PLACEHOLDERS_OK, master=MASTER, count=len(every_locale))
    else:
        out.note(Msg.PLACEHOLDERS_NOTE, level=0)

    out.section(Msg.SEC_ARTIFACTS)
    schema: JsonObject = {
        "$schema": "http://json-schema.org/draft-07/schema#",
        "title": "i18n schema (gerado automaticamente a partir de pt-BR.json; todas as chaves são opcionais)",
        **build_schema(master),
    }
    literal = json.dumps(master, ensure_ascii=False, indent=4)
    artifacts = (
        ("Schema", directory / "schemas" / "i18n.schema.json", dump_json(schema)),
        (
            ".d.ts",
            directory / f"{MASTER}.d.ts",
            f"declare const ptBR: {literal}\n\nexport default ptBR\n",
        ),
    )

    for name, path, text in artifacts:
        wrote = write_text(path, text)
        out.status(
            "ok",
            Msg.ARTIFACT_UPDATED if wrote else Msg.ARTIFACT_UNCHANGED,
            name=name,
            path=display_path(path),
        )

    out.section(Msg.SEC_SUMMARY)

    for report in reports:
        label = f"{report.variant} (de {report.base})"

        if report.blocked:
            out.line(Msg.SUMMARY_BLOCKED, label=label)
        else:
            out.line(
                Msg.SUMMARY_LINE,
                label=label,
                total=report.total,
                inherited=report.total - report.rules - report.overrides,
                rules=report.rules,
                overrides=report.overrides,
            )

    blocked = sum(report.blocked for report in reports)
    issues = [
        text.format(count=count, marker=TODO_MARKER)
        for count, text in (
            (blocked, Msg.ISSUE_BLOCKED),
            (out.warnings, Msg.ISSUE_WARNINGS),
            (pending, Msg.ISSUE_PENDING),
        )
        if count
    ]
    out.final(Msg.FINAL_ISSUES.format(issues=", ".join(issues)) if issues else Msg.FINAL_CLEAN)

    return 1 if blocked else 0


def main() -> int:
    if isinstance(sys.stdout, io.TextIOWrapper):
        sys.stdout.reconfigure(errors="replace")  # type: ignore

    args = parse_args()
    out = Console(
        0 if args.quiet else 2 if args.verbose else 1,
        0 if args.nosleep or not sys.stdout.isatty() else PAUSE_SECONDS,  # type: ignore
        color=not args.no_color,
    )
    script = Path(sys.argv[0]).name

    try:
        return run(args, out)
    except SyncError as error:
        print()
        out.error(error, script)

        if args.debug:
            traceback.print_exc()

        return 1
    except KeyboardInterrupt:
        print()
        out.status("interrupted", Msg.INTERRUPTED, level=0)
        return 130
    except Exception as exc:
        if args.debug:
            raise

        print()
        out.error(SyncError("E99", kind=type(exc).__name__, detail=str(exc)), script)
        return 1


if __name__ == "__main__":
    sys.exit(main())
