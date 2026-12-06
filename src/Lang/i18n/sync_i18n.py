#
# Copyright (c) 2025-present Adriano Lima
# Licensed under LICENSE.md. All rights reserved.
#
"""Synchronize locale JSON files, generated variants, and derived artifacts."""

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
import shutil
import subprocess
import sys
import time
import traceback
from typing import NamedTuple, TextIO, cast

type JsonValue = str | int | float | bool | list[JsonValue] | dict[str, JsonValue] | None
type JsonObject = dict[str, JsonValue]
type Replacement = str | Callable[[re.Match[str]], str]

MASTER = "pt-BR"
BASES = ("pt-BR", "en-US", "es-419")
VARIANTS = {"pt-PT": "pt-BR", "en-GB": "en-US", "es-ES": "es-419"}
TODO_MARKER = "[//TODO]"
PAUSE_SECONDS = 0.5
MAX_LISTED = 10
VERBOSE_LEVEL = 2
TAG_WIDTH = 12
WIDTH = 60
JSON_ERROR_PREVIEW_LENGTH = 100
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
    """Define user-facing CLI messages and formatting templates."""

    TITLE = "Sincronização dos arquivos de i18n"
    HEADER_DIR = "Diretório: {path}"
    HEADER_MASTER = "Arquivo mestre: {name}.json"
    SEC_BASES = "1/6  Bases em relação ao mestre ({master}.json)"
    SEC_VARIANTS = "2/6  Variantes (base + regras + overrides)"
    SEC_ORPHANS = "3/6  Chaves órfãs nas bases"
    SEC_PLACEHOLDERS = "4/6  {{placeholders}}"
    SEC_ARTIFACTS = "5/6  Schema e .d.ts"
    SEC_FORMAT = "6/6  Formatação dos arquivos de tradução"
    SEC_SUMMARY = "Resumo"
    TIMING_HEADER = "Tempo por etapa:"
    TIMING_LINE = "  {label}: {seconds:.3f}s"
    TIMING_TOTAL = "Tempo total: {seconds:.3f}s"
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
    """Store the message, cause, and resolution for a synchronization error."""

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
    "E08": ErrorInfo(
        "Node.js não foi encontrado no PATH; os arquivos de tradução não foram formatados.",
        "A sincronização usa Node.js para executar Prettier.",
        "Instale Node.js e rode a sincronização novamente.",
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

ERROR_MASTER_MISSING = "E01"
ERROR_JSON_ROOT_INVALID = "E07"
ERROR_FILE_OPERATION = "E03"
ERROR_OVERRIDE_EXISTS = "E04"
ERROR_VARIANTS_MISSING = "E05"
ERROR_OVERRIDE_MISSING = "E06"
ERROR_NODE_MISSING = "E08"


class SyncError(Exception):
    """Represent an expected error with a stable code and display parameters."""

    def __init__(self, code: str, extra: list[str] | None = None, **params: object) -> None:
        """Initialize an error with its code and optional display details."""
        super().__init__(code)
        self.code = code
        self.extra = extra or []
        self.params = params


def _write_stdout(text: str = "") -> None:
    _stdout().write(f"{text}\n")


def _stdout() -> TextIO:
    return cast("TextIO", sys.stdout)


class Console:
    """Render synchronized status messages for the command-line interface."""

    def __init__(self, verbosity: int, pause: float, *, color: bool = True) -> None:
        """Initialize output settings and per-run counters."""
        self.verbosity = verbosity
        self.pause = pause
        self.sections = 0
        self.warnings = 0
        self.color = color and _stdout().isatty() and ("NO_COLOR" not in os.environ and os.environ.get("TERM", "").lower() != "dumb")

    def paint(self, text: str, color: str) -> str:
        """Apply an ANSI color when terminal colors are enabled."""
        return f"{COLORS[color]}{text}{RESET}" if self.color else text

    def plain_line(self, template: str, **params: object) -> str:
        """Format a message template without writing it."""
        return template.format(**params)

    def line(self, template: str, *, level: int = 1, **params: object) -> None:
        """Write a formatted line when its verbosity level is enabled."""
        if self.verbosity >= level:
            _write_stdout(self.paint(self.plain_line(template, **params), "line"))

    def say(self, tag: str, template: str, *, level: int = 1, **params: object) -> None:
        """Write a tagged message when its verbosity level is enabled."""
        if self.verbosity >= level:
            label = f"[{tag}]" if tag else ""
            prefix = f"{label:<{TAG_WIDTH}}"
            _write_stdout(f"{self.paint(prefix, self._tag_color(tag))}{template.format(**params)}")

    def _tag_color(self, tag: str) -> str:
        for kind, name in TAGS.items():
            if name == tag:
                return kind

        return "error" if tag.startswith("ERRO") else "ok"

    def status(self, kind: str, template: str, *, level: int = 1, **params: object) -> None:
        """Write a message using a named status tag."""
        self.say(TAGS[kind], template, level=level, **params)

    def ok(self, template: str, *, level: int = 1, **params: object) -> None:
        """Write a successful status message."""
        self.status("ok", template, level=level, **params)

    def changed(self, template: str, *, level: int = 2, **params: object) -> None:
        """Write a change status message."""
        self.status("changed", template, level=level, **params)

    def note(self, template: str, *, level: int = 1, **params: object) -> None:
        """Write an untagged message."""
        self.say("", template, level=level, **params)

    def warn(self, template: str, **params: object) -> None:
        """Count and write a warning."""
        self.warnings += 1
        self.status("warning", template, level=0, **params)

    def items(self, items: Sequence[str], *, level: int = 1) -> None:
        """Write a bounded or complete list according to verbosity."""
        if self.verbosity < level:
            return

        shown = items if self.verbosity >= VERBOSE_LEVEL else items[:MAX_LISTED]

        for item in shown:
            bullet = self.paint("-", "item")
            _write_stdout(f"{INDENT}{bullet} {item}")

        if len(shown) < len(items):
            self.note(Msg.MORE, level=level, count=len(items) - len(shown))

    def header(self, title: str) -> None:
        """Write the command-line header."""
        if self.verbosity >= 1:
            _write_stdout(self.paint(title, "title"))
            _write_stdout(self.paint("=" * WIDTH, "title"))

    def section(self, title: str, **params: object) -> None:
        """Write a section heading and pause between sections when configured."""
        if self.verbosity < 1:
            return

        if self.sections and self.pause:
            time.sleep(self.pause)

        self.sections += 1
        _write_stdout()
        _write_stdout(self.paint(title.format(**params), "section"))
        _write_stdout(self.paint("-" * WIDTH, "line"))

    def final(self, text: str) -> None:
        """Write the final summary, respecting quiet mode."""
        if self.verbosity < 1:
            color = "warning" if "pendência" in text.lower() else "ok"
            _write_stdout(self.paint(Msg.FINAL_QUIET.format(text=text), color))
            return

        _write_stdout()
        border = "=" * WIDTH
        color = "warning" if "pendência" in text.lower() else "ok"
        _write_stdout(self.paint(border, color))
        _write_stdout(self.paint(text, color))
        _write_stdout(self.paint(border, color))

    def error(self, error: SyncError, script: str) -> None:
        """Write the detailed explanation for an expected synchronization error."""
        what, cause, fix = ERRORS[error.code]
        params: dict[str, object] = {"script": script, **error.params}
        label = f"[ERRO {error.code}]"
        _write_stdout(f"{self.paint(f'{label:<{TAG_WIDTH}}', 'error')}{what.format(**params)}")

        for extra in error.extra:
            _write_stdout(self.paint(INDENT + extra, "line"))

        _write_stdout(f"{INDENT}{self.paint('Causa:', 'warning')} {cause.format(**params)}")
        _write_stdout(f"{INDENT}{self.paint('Como resolver:', 'tip')} {fix.format(**params)}")


def _new_words() -> dict[str, str]:
    return {}


@dataclass(frozen=True)
class Rules:
    """Group word, regex, and quotation transformations for one locale."""

    words: dict[str, str] = field(default_factory=_new_words)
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
    ],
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
    """Apply locale-specific transformations to translation data."""

    def __init__(self, rules: Rules) -> None:
        """Compile a locale's replacement rules for repeated use."""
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
                },
            )
            if rules.quotes
            else None
        )

    def swap(self, match: re.Match[str]) -> str:
        """Replace a matched word while preserving its capitalization."""
        source = match.group(0)
        target = self.words[source.lower()]

        if len(source) > 1 and source.isupper():
            return target.upper()

        return target[0].upper() + target[1:] if source[0].isupper() else target

    def translate(self, text: str) -> str:
        """Translate unprotected text while preserving placeholders."""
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
        """Recursively translate strings in a JSON-compatible value."""
        if isinstance(node, dict):
            return {key: self.derive(value) for key, value in node.items()}

        return self.translate(node) if isinstance(node, str) else node


def display_path(path: Path) -> Path:
    """Return a path relative to the current directory when possible."""
    try:
        return path.relative_to(Path.cwd())
    except ValueError:
        return path


def json_error(path: Path, exc: json.JSONDecodeError) -> SyncError:
    """Build a user-facing error with a source excerpt and correction hint."""
    lines = exc.doc.splitlines() or [""]
    text = lines[exc.lineno - 1] if exc.lineno <= len(lines) else ""
    text = text.replace("\t", " ").rstrip()
    shown = text[:JSON_ERROR_PREVIEW_LENGTH] + ("..." if len(text) > JSON_ERROR_PREVIEW_LENGTH else "")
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
    """Load a UTF-8 JSON object and translate read or parse errors."""
    try:
        with path.open(encoding="utf-8") as file:
            data = json.load(file)
    except json.JSONDecodeError as exc:
        raise json_error(path, exc) from exc
    except (OSError, UnicodeDecodeError) as exc:
        raise SyncError(ERROR_FILE_OPERATION, action="ler", path=display_path(path), detail=str(exc)) from exc

    if not isinstance(data, dict):
        raise SyncError(ERROR_JSON_ROOT_INVALID, path=display_path(path), kind=type(data).__name__)

    return cast("JsonObject", data)


def dump_json(data: JsonObject) -> str:
    """Serialize a JSON object with the project's indentation and newline."""
    return json.dumps(data, ensure_ascii=False, indent=4) + "\n"


def write_text(path: Path, text: str) -> bool:
    """Write UTF-8 text only when the file content differs."""
    try:
        if path.exists() and path.read_text(encoding="utf-8") == text:
            return False

        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8", newline="\n")
    except (OSError, UnicodeDecodeError) as exc:
        raise SyncError(ERROR_FILE_OPERATION, action="gravar", path=display_path(path), detail=str(exc)) from exc

    return True


def digest(data: JsonObject) -> str:
    """Return a stable SHA-256 digest for a JSON object."""
    text = json.dumps(data, ensure_ascii=False, sort_keys=True)

    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def join(prefix: str, key: str) -> str:
    """Join a nested JSON key to its dotted path prefix."""
    return f"{prefix}.{key}" if prefix else key


def leaves(node: JsonObject, prefix: str = "") -> Iterator[tuple[str, JsonValue]]:
    """Yield every non-object JSON value with its dotted key path."""
    for key, value in node.items():
        path = join(prefix, key)

        if isinstance(value, dict):
            yield from leaves(value, path)
        else:
            yield path, value


def differing_paths(first: JsonObject, second: JsonObject) -> list[str]:
    """List leaf paths whose values differ or exist in only one object."""
    left, right = dict(leaves(first)), dict(leaves(second))
    paths = [path for path in left if left[path] != right.get(path)]

    return paths + [path for path in right if path not in left]


def merge(base: JsonObject, override: JsonObject) -> JsonObject:
    """Recursively apply override values over a base object."""
    result: JsonObject = {}

    for key, value in base.items():
        other = override.get(key, value)
        result[key] = merge(value, other) if isinstance(value, dict) and isinstance(other, dict) else other

    return result


def diff(actual: JsonObject, expected: JsonObject) -> JsonObject:
    """Return only values that differ from the expected object."""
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
    """Remove overrides that already match derived values and return their paths."""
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
    """Copy missing source keys into a target and mark untranslated strings."""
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
    """Return target paths that no longer exist in the source object."""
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
    """Return paths whose string values still carry the translation marker."""
    return [path for path, value in leaves(data) if isinstance(value, str) and value.startswith(TODO_MARKER)]


def placeholder_problems(data: JsonObject, master: JsonObject) -> list[str]:
    """Find translated strings with placeholders that differ from the master."""
    expected = {path: sorted(PLACEHOLDER.findall(value)) for path, value in leaves(master) if isinstance(value, str)}
    problems: list[str] = []

    for path, value in leaves(data):
        if isinstance(value, str) and path in expected:
            found = sorted(PLACEHOLDER.findall(value))

            if found != expected[path]:
                problems.append(f"{path}: esperado {expected[path]}, encontrado {found}")

    return problems


def build_schema(node: JsonValue) -> JsonObject:
    """Build a JSON Schema fragment matching the supplied value's shape."""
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
    """Summarize generated, rule-translated, overridden, and blocked keys."""

    variant: str
    base: str
    total: int
    rules: int
    overrides: int
    blocked: bool = False


@dataclass
class _RunContext:
    args: argparse.Namespace
    directory: Path
    overrides_dir: Path
    lock: JsonObject
    out: Console
    bases: dict[str, JsonObject]


@dataclass
class _VariantState:
    variant: str
    base_name: str
    base: JsonObject
    derived: JsonObject
    variant_path: Path
    override_path: Path
    label: Path
    on_disk: JsonObject | None
    override: JsonObject


def parse_args() -> argparse.Namespace:
    """Parse command-line options for locale synchronization."""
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


def _load_bases(directory: Path, out: Console) -> tuple[dict[str, JsonObject], int]:
    if not (directory / f"{MASTER}.json").exists():
        raise SyncError(ERROR_MASTER_MISSING, path=display_path(directory / f"{MASTER}.json"), dir=directory)

    bases: dict[str, JsonObject] = {}

    for name in BASES:
        path = directory / f"{name}.json"

        if path.exists():
            bases[name] = load(path)
            continue

        out.warn(Msg.BASE_MISSING, name=name, dir=display_path(directory))

        if dependents := [variant for variant, base in VARIANTS.items() if base == name]:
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

    return bases, pending


def _validate_migration(context: _RunContext) -> None:
    if not context.args.migrate:
        return

    existing = [str(display_path(context.overrides_dir / f"{variant}.json")) for variant in VARIANTS if (context.overrides_dir / f"{variant}.json").exists()]

    if existing and not context.args.force:
        raise SyncError(ERROR_OVERRIDE_EXISTS, paths=", ".join(existing))

    missing = [f"{variant}.json" for variant in VARIANTS if not (context.directory / f"{variant}.json").exists()]

    if missing:
        raise SyncError(
            ERROR_VARIANTS_MISSING,
            variants=", ".join(missing),
            path=context.directory,
            overrides_dir=display_path(context.overrides_dir),
        )


def _prepare_variant(context: _RunContext, variant: str) -> _VariantState:
    args = context.args
    out = context.out
    directory = context.directory
    overrides_dir = context.overrides_dir
    base_name = VARIANTS[variant]
    base = context.bases[base_name]
    derived = cast("JsonObject", Translator(RULES[variant]).derive(base))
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
        raise SyncError(ERROR_OVERRIDE_MISSING, variant=variant, override=label)
    else:
        override = {}

    return _VariantState(variant, base_name, base, derived, variant_path, override_path, label, on_disk, override)


def _process_variant(context: _RunContext, state: _VariantState) -> tuple[VariantReport, JsonObject]:
    args = context.args
    out = context.out
    variant = state.variant
    base_name = state.base_name
    base = state.base
    derived = state.derived
    variant_path = state.variant_path
    override_path = state.override_path
    label = state.label
    on_disk = state.on_disk
    override = state.override
    lock = context.lock
    orphans = find_orphans(override, base)

    if orphans:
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
    overridden = {path for path, _ in leaves(override)} - set(orphans)
    rule_paths = [path for (path, new), (_, old) in zip(leaves(derived), leaves(base), strict=True) if new != old and path not in overridden]
    report = VariantReport(
        variant,
        base_name,
        len(dict(leaves(final))),
        len(rule_paths),
        len(overridden),
    )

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
        return report, final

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

    return report, final


def _process_variants(context: _RunContext) -> tuple[list[VariantReport], dict[str, JsonObject]]:
    reports: list[VariantReport] = []
    outputs: dict[str, JsonObject] = {}

    for variant, base_name in VARIANTS.items():
        if base_name not in context.bases:
            context.out.warn(Msg.VARIANT_BASE_MISSING, variant=variant, base=base_name)
            continue

        report, final = _process_variant(context, _prepare_variant(context, variant))
        reports.append(report)
        outputs[variant] = final

    return reports, outputs


def _report_orphans(bases: dict[str, JsonObject], master: JsonObject, out: Console) -> None:
    for name, data in bases.items():
        if name == MASTER:
            continue

        if orphans := find_orphans(data, master):
            out.warn(Msg.ORPHANS_FOUND, name=name, count=len(orphans), master=MASTER)
            out.items(orphans, level=0)
        else:
            out.ok(Msg.ORPHANS_OK, name=name)


def _report_placeholders(
    bases: dict[str, JsonObject],
    outputs: dict[str, JsonObject],
    master: JsonObject,
    out: Console,
) -> None:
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


def _write_artifacts(directory: Path, master: JsonObject, out: Console) -> None:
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


def _format_translations(directory: Path, out: Console) -> None:
    project_root = Path(__file__).resolve().parents[3]
    node = shutil.which("node")

    if node is None:
        raise SyncError(ERROR_NODE_MISSING)

    files = [directory / f"{name}.json" for name in (*BASES, *VARIANTS) if (directory / f"{name}.json").exists()]
    declaration = directory / f"{MASTER}.d.ts"
    if declaration.exists():
        files.append(declaration)

    if not files:
        return

    prettier = project_root / "node_modules" / "prettier" / "bin" / "prettier.cjs"
    # The formatter is fixed; locale paths are separate argv values and never pass through a shell.
    result = subprocess.run(  # noqa: S603
        [
            node,
            str(prettier),
            "--config",
            str(project_root / ".prettierrc.json"),
            "--write",
            *[str(path.resolve()) for path in files],
        ],
        cwd=project_root,
        check=True,
        stdout=subprocess.PIPE,
        text=True,
    )
    for line in result.stdout.splitlines():
        out.ok(line)


def _summarize(
    reports: list[VariantReport],
    pending: int,
    timings: list[tuple[str, float]],
    total_started: float,
    out: Console,
) -> int:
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
    out.line(Msg.TIMING_HEADER)

    for label, seconds in timings:
        out.line(Msg.TIMING_LINE, label=label, seconds=seconds)

    out.line(Msg.TIMING_TOTAL, seconds=time.perf_counter() - total_started)
    out.final(Msg.FINAL_ISSUES.format(issues=", ".join(issues)) if issues else Msg.FINAL_CLEAN)

    return blocked


def run(args: argparse.Namespace, out: Console) -> int:
    """Synchronize locale bases, variants, and generated artifacts."""
    total_started = time.perf_counter()
    directory: Path = args.directory or Path(__file__).resolve().parent
    overrides_dir = directory / "overrides"
    lock_path = directory / "i18n.lock.json"
    timings: list[tuple[str, float]] = []

    out.header(Msg.TITLE)
    out.line(Msg.HEADER_DIR, path=directory)
    out.line(Msg.HEADER_MASTER, name=MASTER)
    out.section(Msg.SEC_BASES, master=MASTER)
    phase_started = time.perf_counter()
    bases, pending = _load_bases(directory, out)
    timings.append((out.plain_line(Msg.SEC_BASES, master=MASTER), time.perf_counter() - phase_started))
    master = bases[MASTER]

    out.section(Msg.SEC_VARIANTS)
    phase_started = time.perf_counter()
    lock: JsonObject = load(lock_path) if lock_path.exists() else {}
    context = _RunContext(args, directory, overrides_dir, lock, out, bases)
    _validate_migration(context)
    reports, outputs = _process_variants(context)
    write_text(lock_path, dump_json(dict(sorted(lock.items()))))
    timings.append((out.plain_line(Msg.SEC_VARIANTS), time.perf_counter() - phase_started))

    out.section(Msg.SEC_ORPHANS)
    phase_started = time.perf_counter()
    _report_orphans(bases, master, out)
    timings.append((out.plain_line(Msg.SEC_ORPHANS), time.perf_counter() - phase_started))

    out.section(Msg.SEC_PLACEHOLDERS)
    phase_started = time.perf_counter()
    _report_placeholders(bases, outputs, master, out)
    timings.append((out.plain_line(Msg.SEC_PLACEHOLDERS), time.perf_counter() - phase_started))

    out.section(Msg.SEC_ARTIFACTS)
    phase_started = time.perf_counter()
    _write_artifacts(directory, master, out)
    timings.append((out.plain_line(Msg.SEC_ARTIFACTS), time.perf_counter() - phase_started))

    out.section(Msg.SEC_FORMAT)
    phase_started = time.perf_counter()
    _format_translations(directory, out)
    timings.append((out.plain_line(Msg.SEC_FORMAT), time.perf_counter() - phase_started))
    blocked = _summarize(reports, pending, timings, total_started, out)

    return 1 if blocked else 0


def main() -> int:
    """Run the command-line interface and return its process status."""
    stdout = _stdout()
    if isinstance(stdout, io.TextIOWrapper):
        cast("io.TextIOWrapper[io.BufferedWriter]", stdout).reconfigure(errors="replace")

    args = parse_args()
    out = Console(
        0 if args.quiet else VERBOSE_LEVEL if args.verbose else 1,
        0 if args.nosleep or not stdout.isatty() else PAUSE_SECONDS,
        color=not args.no_color,
    )
    script = Path(sys.argv[0]).name

    try:
        return run(args, out)
    except SyncError as error:
        _write_stdout()
        out.error(error, script)

        if args.debug:
            traceback.print_exc()

        return 1
    except KeyboardInterrupt:
        _write_stdout()
        out.status("interrupted", Msg.INTERRUPTED, level=0)
        return 130
    except Exception as exc:
        if args.debug:
            raise

        _write_stdout()
        out.error(SyncError("E99", kind=type(exc).__name__, detail=str(exc)), script)
        return 1


if __name__ == "__main__":
    sys.exit(main())
