#!/usr/bin/env python3
"""Resolve content dates from source metadata and full local Git history (stdlib only).

API: resolve_dates(source, repo=None) -> JSON-serializable dict with datePublished,
dateModified, source, source_evidence and git. `source` is a Markdown path or
`src/lib/blog.ts#slug` / `src/lib/blog-new-posts.ts#slug`, or a literal
`src/lib/*-post.ts#slug`. Relative paths are
relative to repo, or cwd when repo is omitted. resolve_target(canonical_url, repo)
adds canonical_url, slug and mapping_evidence, selecting the actual rendered TS
record, NOT the unwired Markdown migration copies. It validates the current
route/registry assembly and rejects unsupported layouts rather than guessing.

Dates retain their source ISO spelling. Date-only values compare at UTC midnight;
timestamps require an explicit offset. dateModified is max(date, updated, last
source-file committer timestamp). No wall clock, build time, mtime or network is
used. Shared TS file history is intentionally file-wide, not per-record history.
Imported literal posts use their defining file's history, not the registry's.
Dirty source is allowed but explicitly reported: uncommitted edits have no Git
timestamp. Missing/invalid metadata, untracked files and shallow repos raise
ContentDateError. CLI emits one JSON object; failures emit JSON to stderr/exit 2.

Examples:
  python3 scripts/aeo/content_dates.py --repo . --target https://edgelesslab.com/blog/kb-audit-circulation
  python3 scripts/aeo/content_dates.py --repo . --source content/blog/kb-audit-circulation.md
  python3 scripts/aeo/content_dates.py --repo . --source 'src/lib/blog.ts#kb-audit-circulation'
"""
from __future__ import annotations

import argparse
from datetime import date, datetime, timezone
import json
import os
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import urlsplit


class ContentDateError(ValueError):
    """Source identity, metadata or history cannot be established."""


_SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*\Z")
_ISO = re.compile(r"\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?\Z")
_TS_FILES = {"src/lib/blog.ts": "allPosts", "src/lib/blog-new-posts.ts": "newPosts"}


def _instant(value: str, label: str) -> datetime:
    if not _ISO.fullmatch(value):
        raise ContentDateError(f"{label}: expected ISO date or timezone-aware timestamp, got {value!r}")
    try:
        if len(value) == 10:
            return datetime.combine(date.fromisoformat(value), datetime.min.time(), timezone.utc)
        return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(timezone.utc)
    except ValueError as exc:
        raise ContentDateError(f"{label}: invalid date {value!r}") from exc


def _git(repo: Path, *args: str) -> str:
    env = os.environ.copy()
    # Explicit repo must not be redirected by an enclosing tool's Git context.
    for key in ("GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR"):
        env.pop(key, None)
    env["GIT_LITERAL_PATHSPECS"] = "1"
    try:
        run = subprocess.run(["git", "-C", str(repo), *args], capture_output=True,
                             text=True, encoding="utf-8", env=env, timeout=30)
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise ContentDateError(f"Git unavailable: {exc}") from exc
    if run.returncode:
        raise ContentDateError(f"git {' '.join(args)} failed: {run.stderr.strip()}")
    return run.stdout.strip()


def _repository(start: Path) -> Path:
    root = Path(_git(start, "rev-parse", "--show-toplevel")).resolve()
    if _git(root, "rev-parse", "--is-shallow-repository") != "false":
        raise ContentDateError("Shallow Git repository: full content history is required; fetch --unshallow first")
    return root


def _source_path(path: Path, root: Path) -> tuple[Path, str]:
    resolved = path.resolve()
    try:
        relative = resolved.relative_to(root).as_posix()
    except ValueError as exc:
        raise ContentDateError(f"Source outside repository: {path}") from exc
    if not resolved.is_file():
        raise ContentDateError(f"Missing source file: {relative}")
    if _git(root, "ls-files", "--error-unmatch", "--", relative) != relative:
        raise ContentDateError(f"Source is not uniquely tracked: {relative}")
    return resolved, relative


def _read(path: Path) -> str:
    try:
        return path.read_text(encoding="utf-8")
    except (OSError, UnicodeError) as exc:
        raise ContentDateError(f"Cannot read source {path}: {exc}") from exc


def _frontmatter(text: str) -> dict[str, str]:
    """Read only top-level date/updated scalar fields; do not pretend to parse YAML."""
    lines = text.splitlines()
    if not lines or lines[0] != "---":
        raise ContentDateError("Missing opening YAML frontmatter delimiter")
    try:
        end = lines.index("---", 1)
    except ValueError as exc:
        raise ContentDateError("Missing closing YAML frontmatter delimiter") from exc
    result = {}
    for line in lines[1:end]:
        match = re.match(r"^(date|updated)\s*:(.*)$", line)
        if not match:
            continue
        key, raw = match.groups()
        if key in result:
            raise ContentDateError(f"Duplicate frontmatter {key}")
        scalar = re.fullmatch(r'''\s*(?:"([^"\\]*)"|'([^']*)'|([^\s#'"\[\]{}]+))\s*(?:#.*)?''', raw)
        if not scalar:
            raise ContentDateError(f"Unsupported frontmatter scalar for {key}: {raw!r}")
        result[key] = next(v for v in scalar.groups() if v is not None)
    if "date" not in result:
        raise ContentDateError("Missing frontmatter date")
    return result


# Small conservative lexer, not a JS interpreter. Strings/templates/comments are
# opaque, so a fake `slug:` in article prose cannot become another post record.
# Tokens are (kind, value); template interpolation is rejected (dynamic content).
def _tokens(text: str) -> list[tuple[str, str]]:
    out = []
    i = 0
    while i < len(text):
        ch = text[i]
        if ch.isspace():
            i += 1
        elif text.startswith("//", i):
            end = text.find("\n", i + 2)
            i = len(text) if end < 0 else end + 1
        elif text.startswith("/*", i):
            end = text.find("*/", i + 2)
            if end < 0:
                raise ContentDateError("Unterminated TS comment")
            i = end + 2
        elif ch in "\"'`":
            quote, start = ch, i
            i += 1
            while i < len(text):
                if text[i] == "\\":
                    i += 2
                    continue
                if quote == "`" and text.startswith("${", i):
                    raise ContentDateError("Unsupported dynamic TS template interpolation")
                if text[i] == quote:
                    break
                i += 1
            if i >= len(text):
                raise ContentDateError("Unterminated TS string/template")
            raw = text[start + 1:i]
            out.append(("template" if quote == "`" else "string", raw))
            i += 1
        else:
            match = re.match(r"[A-Za-z_$][\w$]*|\.\.\.", text[i:])
            if match:
                value = match.group()
                out.append(("word", value))
                i += len(value)
            else:
                out.append(("punct", ch))
                i += 1
    return out


def _end(tokens: list[tuple[str, str]], start: int) -> int:
    pairs = {"[": "]", "{": "}", "(": ")"}
    stack = []
    for i in range(start, len(tokens)):
        kind, value = tokens[i]
        if kind != "punct":
            continue
        if value in pairs:
            stack.append(pairs[value])
        elif value in pairs.values():
            if not stack or stack.pop() != value:
                raise ContentDateError("Unbalanced TS delimiters")
            if not stack:
                return i
    raise ContentDateError("Unclosed TS delimiter")


def _fields(tokens: list[tuple[str, str]]) -> dict[str, str]:
    result = {}
    i = 0
    while i < len(tokens):
        # Inspect property heads only, never nested tags/objects or content prose.
        key = tokens[i][1]
        if tokens[i][0] not in ("word", "string") or i + 1 >= len(tokens) or tokens[i + 1] != ("punct", ":"):
            raise ContentDateError("Unsupported TS post property/spread")
        start = i + 2
        i = start
        while i < len(tokens) and tokens[i] != ("punct", ","):
            if tokens[i][0] == "punct" and tokens[i][1] in "[{(":
                i = _end(tokens, i) + 1
            else:
                i += 1
        if key in ("slug", "date", "updated"):
            value = tokens[start:i]
            if len(value) != 1 or value[0][0] != "string" or "\\" in value[0][1]:
                raise ContentDateError(f"TS {key} must be one literal string")
            if key in result:
                raise ContentDateError(f"Duplicate TS {key}")
            result[key] = value[0][1]
        i += 1
    if not {"slug", "date"} <= result.keys():
        raise ContentDateError("TS post missing literal slug/date")
    if not _SLUG.fullmatch(result["slug"]):
        raise ContentDateError("Unsupported TS slug")
    return result


def _literal_post(text: str, name: str | None = None) -> dict[str, str]:
    """Accept only a type import and one exported literal; never execute TS."""
    tokens = _tokens(text)
    prefix = _tokens('import type { BlogPost } from "./blog-types";')
    if tokens[:len(prefix)] == prefix:
        tokens = tokens[len(prefix):]
    if (len(tokens) < 9 or tokens[:2] != _tokens('export const') or
            tokens[2][0] != 'word' or (name is not None and tokens[2][1] != name) or
            tokens[3:7] != _tokens(': BlogPost = {')):
        raise ContentDateError("Unsupported imported BlogPost declaration")
    stop = _end(tokens, 6)
    if tokens[stop + 1:] != [('punct', ';')]:
        raise ContentDateError("Unsupported imported BlogPost assembly")
    return _fields(tokens[7:stop])


# Explicit adapters, not general import evaluation. These modules must remain
# leaf literals: imports/recursion/dynamic assembly in them are rejected.
_KNOWN_IMPORTS = {
    'creativeCodingGuides': './creative-coding-guides',
    'superdarkFactoryPost': './blog-superdark-factory',
}


def _literal_array(text: str, name: str) -> list[dict[str, str]]:
    tokens = _tokens(text)
    prefix = _tokens('import type { BlogPost } from "./blog-types";')
    if tokens[:len(prefix)] == prefix:
        tokens = tokens[len(prefix):]
    head = _tokens('export const ' + name + ': BlogPost[] = [')
    if tokens[:len(head)] != head:
        raise ContentDateError(f"Unsupported literal array declaration: {name}")
    stop = _end(tokens, len(head) - 1)
    if tokens[stop + 1:] != [('punct', ';')]:
        raise ContentDateError(f"Unsupported literal array assembly: {name}")
    records, spread = _registry(text, name)
    if spread:
        raise ContentDateError(f"Unsupported literal array spread: {name}")
    return records


def _new_posts_module(tokens: list[tuple[str, str]], start: int, end: int) -> None:
    """Allow only known imports, one literal array, and no later mutation."""
    prefix = tokens[:start]
    allowed = [_tokens('import type { BlogPost } from "./blog-types";')]
    allowed += [_tokens('import { ' + name + ' } from "' + source + '";')
                for name, source in _KNOWN_IMPORTS.items()]
    used = set()
    while prefix and prefix[0] == ('word', 'import'):
        match = next((i for i, form in enumerate(allowed) if prefix[:len(form)] == form), None)
        if match is None or match in used:
            raise ContentDateError("Unsupported newPosts import assembly")
        used.add(match)
        prefix = prefix[len(allowed[match]):]
    if prefix != [('word', 'export')] or tokens[end + 1:] != [('punct', ';')]:
        raise ContentDateError("Unsupported newPosts module assembly")


def _imported_post(tokens: list[tuple[str, str]], name: str, root: Path) -> dict[str, str]:
    head = _tokens('import { ' + name + ' } from')
    starts = [i for i in range(len(tokens)) if tokens[i:i + len(head)] == head]
    if len(starts) != 1:
        raise ContentDateError(f"Expected one named literal post import: {name}")
    i = starts[0] + len(head)
    if (i + 1 >= len(tokens) or tokens[i][0] != 'string' or
            not (re.fullmatch(r'\./[a-z0-9]+(?:-[a-z0-9]+)*-post', tokens[i][1]) or
                 (name == 'superdarkFactoryPost' and tokens[i][1] == _KNOWN_IMPORTS[name])) or
            tokens[i + 1] != ('punct', ';')):
        raise ContentDateError(f"Unsupported literal post import: {name}")
    path, relative = _source_path(root / 'src/lib' / (tokens[i][1] + '.ts'), root)
    fields = _literal_post(_read(path), name)
    fields['_source'] = relative
    return fields


def _registry(text: str, name: str, root: Path | None = None) -> tuple[list[dict[str, str]], str]:
    tokens = _tokens(text)
    starts = [i for i in range(len(tokens) - 1)
              if tokens[i] == ("word", "const") and tokens[i + 1] == ("word", name)]
    if len(starts) != 1:
        raise ContentDateError(f"Expected one const {name} registry")
    i = starts[0] + 2
    while i < len(tokens) and tokens[i] != ("punct", "="):
        i += 1
    if i + 1 >= len(tokens) or tokens[i + 1] != ("punct", "["):
        raise ContentDateError(f"Unsupported {name} registry initializer")
    end = _end(tokens, i + 1)
    if name == 'newPosts':
        _new_posts_module(tokens, starts[0], end)
    i += 2
    records = []
    inline_slugs = set()
    imported_members = set()
    spread = ""
    while i < end:
        if tokens[i] == ("punct", ","):
            i += 1
            continue
        if tokens[i] == ("punct", "{"):
            stop = _end(tokens, i)
            fields = _fields(tokens[i + 1:stop])
            if name == 'allPosts' and fields['slug'] in inline_slugs:
                raise ContentDateError(f"Duplicate slug within {name}; source is ambiguous")
            inline_slugs.add(fields['slug'])
            records.append(fields)
            i = stop + 1
        elif (root is not None and name == 'newPosts' and
              tokens[i:i + 2] == _tokens('...creativeCodingGuides') and
              (i + 2 == end or tokens[i + 2] == ('punct', ','))):
            if 'creativeCodingGuides' in imported_members:
                raise ContentDateError('Repeated creativeCodingGuides spread')
            imported_members.add('creativeCodingGuides')
            required = _tokens('import { creativeCodingGuides } from "./creative-coding-guides";')
            if not any(tokens[j:j + len(required)] == required for j in range(starts[0])):
                raise ContentDateError('Missing known creativeCodingGuides import')
            path, relative = _source_path(root / 'src/lib/creative-coding-guides.ts', root)
            for fields in _literal_array(_read(path), 'creativeCodingGuides'):
                fields['_source'] = relative
                fields['_shared'] = 'true'
                records.append(fields)
            i += 2
        elif tokens[i] == ("word", "..."):
            if name != 'allPosts':
                raise ContentDateError(f'Unsupported {name} spread')
            # The actual blog.ts has exactly one sorted newPosts spread at end.
            spread = "".join(value for _, value in tokens[i:end]).rstrip(",")
            i = end
        elif (root is not None and
              (name == 'allPosts' or (name == 'newPosts' and tokens[i] == ('word', 'superdarkFactoryPost'))) and
              tokens[i][0] == 'word' and
              (i + 1 == end or tokens[i + 1] == ('punct', ','))):
            if tokens[i][1] in imported_members:
                raise ContentDateError(f'Repeated imported member in {name}')
            imported_members.add(tokens[i][1])
            records.append(_imported_post(tokens, tokens[i][1], root))
            i += 1
        else:
            raise ContentDateError(f"Unsupported {name} array member")
    return records, spread


def _result(path: Path, relative: str, root: Path, fields: dict[str, str], kind: str) -> dict:
    if "date" not in fields:
        raise ContentDateError("Missing source date")
    candidates = [(fields["date"], "date")]
    if "updated" in fields:
        candidates.append((fields["updated"], "updated"))
    log = _git(root, "log", "-1", "--format=%H%n%cI", "--", relative).splitlines()
    if len(log) != 2:
        raise ContentDateError(f"No committed source history for {relative}")
    commit, committed_at = log
    candidates.append((committed_at, "git"))
    modified, winner = max(candidates, key=lambda item: _instant(item[0], item[1]))
    return {
        "datePublished": fields["date"], "dateModified": modified,
        "source": relative,
        "source_evidence": {"kind": kind, "slug": fields.get("slug"),
                            "date": fields["date"], "updated": fields.get("updated"),
                            "shared_file_history": kind == "typescript-record",
                            "modified_from": winner},
        "git": {"commit": commit, "committed_at": committed_at,
                "head": _git(root, "rev-parse", "HEAD"), "shallow": False,
                "tracked": True, "dirty": bool(_git(root, "status", "--porcelain", "--", relative)),
                "command": ["git", "log", "-1", "--format=%cI", "--", relative]},
    }


def resolve_dates(source: str | Path, repo: str | Path | None = None) -> dict:
    """Return source-backed dates/evidence; TS paths require a #slug selector."""
    raw, sep, slug = str(source).partition("#")
    base = Path(repo).resolve() if repo is not None else Path.cwd()
    candidate = Path(raw) if Path(raw).is_absolute() else base / raw
    root = _repository(base if repo is not None else candidate.parent)
    path, relative = _source_path(candidate, root)
    text = _read(path)
    if relative in _TS_FILES:
        if not sep or not _SLUG.fullmatch(slug):
            raise ContentDateError("Shared TS source requires a valid #slug selector")
        records, _ = _registry(text, _TS_FILES[relative], root)
        if relative == 'src/lib/blog-new-posts.ts':
            records.sort(key=lambda record: _instant(record['date'], 'date'), reverse=True)
        found = [record for record in records if record["slug"] == slug]
        if not found:
            raise ContentDateError(f"Unknown or ambiguous slug {slug!r} in {relative}")
        if '_source' in found[0]:
            path, relative = _source_path(root / found[0]['_source'], root)
            kind = 'typescript-record' if found[0].get('_shared') else 'typescript-literal-post'
            return _result(path, relative, root, found[0], kind)
        return _result(path, relative, root, found[0], "typescript-record")
    if relative == 'src/lib/creative-coding-guides.ts' and sep and _SLUG.fullmatch(slug):
        found = [record for record in _literal_array(text, 'creativeCodingGuides') if record['slug'] == slug]
        if not found:
            raise ContentDateError(f"Unknown slug {slug!r} in {relative}")
        return _result(path, relative, root, found[0], 'typescript-record')
    if ((re.fullmatch(r'src/lib/[a-z0-9]+(?:-[a-z0-9]+)*-post\.ts', relative) or
         relative == 'src/lib/blog-superdark-factory.ts') and
            sep and _SLUG.fullmatch(slug)):
        fields = _literal_post(text, 'superdarkFactoryPost' if relative == 'src/lib/blog-superdark-factory.ts' else None)
        if fields['slug'] != slug:
            raise ContentDateError(f"Unknown slug {slug!r} in {relative}")
        return _result(path, relative, root, fields, 'typescript-literal-post')
    if sep or path.suffix.lower() not in (".md", ".mdx"):
        raise ContentDateError(f"Unsupported source format/selector: {source}")
    return _result(path, relative, root, _frontmatter(text), "markdown-frontmatter")


def resolve_target(canonical_url: str, repo: str | Path) -> dict:
    """Map canonical blog URL using the active, tracked TS route and registry."""
    try:
        url = urlsplit(canonical_url)
    except ValueError as exc:
        raise ContentDateError("Invalid canonical URL") from exc
    match = re.fullmatch(r"/blog/([a-z0-9]+(?:-[a-z0-9]+)*)/?", url.path)
    if (url.scheme != "https" or url.netloc != "edgelesslab.com" or
            url.query or url.fragment or not match or "?" in canonical_url or "#" in canonical_url):
        raise ContentDateError("Expected canonical https://edgelesslab.com/blog/<slug> URL")
    slug = match.group(1)
    root = _repository(Path(repo).resolve())
    route, route_rel = _source_path(root / "src/app/blog/[slug]/page.tsx", root)
    route_text = _read(route)
    # Lex only imports and the page's lookup preamble, not arbitrary JSX/regex
    # renderers: this deliberately bounded adapter is not a TSX parser.
    imports = " ".join(value for _, value in _tokens(route_text.split("export", 1)[0]))
    if not re.search(r"import \{ posts \} from @/lib/blog ;", imports):
        raise ContentDateError("Unsupported blog route: active posts import is not @/lib/blog")
    marker = "export default async function BlogPostPage"
    render = re.search(r'const\s+html\s*=\s*(?:renderMarkdown\(post\.content\)|'
                       r'insertShopPick\(renderMarkdown\(post\.content\),\s*post\.slug\))\s*;',
                       route_text.split(marker, 1)[-1])
    if marker not in route_text or render is None:
        raise ContentDateError("Unsupported blog route: missing known page/content rendering")
    preamble = route_text.split(marker, 1)[1][:render.start()]
    route_code = "".join(value for _, value in _tokens(preamble))
    if not re.search(r"constpost=posts\.find\(\(?p\)?=>p\.slug===slug\);", route_code):
        raise ContentDateError("Unsupported blog route: no direct posts.find by slug")
    registry, registry_rel = _source_path(root / "src/lib/blog.ts", root)
    text = _read(registry)
    records, spread = _registry(text, "allPosts", root)
    code = "".join(value for _, value in _tokens(text))
    expected_spread = "...newPosts.sort((a:BlogPost,b:BlogPost)=>newDate(b.date).getTime()-newDate(a.date).getTime())"
    if spread != expected_spread or 'import{newPosts}from./blog-new-posts;' not in code:
        raise ContentDateError("Unsupported blog registry: newPosts import/spread changed")
    expected_tail = ('constseenSlugs=newSet<string>();exportconstposts:BlogPost[]=allPosts.filter((post)=>{'
                     'if(seenSlugs.has(post.slug))returnfalse;seenSlugs.add(post.slug);returntrue;});')
    if not code.endswith(expected_tail):
        raise ContentDateError("Unsupported blog registry: first-slug-wins assembly changed")
    # Validate the complete active assembly even if allPosts already has the
    # requested slug. Python's stable sort matches JS newest-first/tie ordering.
    extra, extra_rel = _source_path(root / "src/lib/blog-new-posts.ts", root)
    new_records, _ = _registry(_read(extra), "newPosts", root)
    new_records.sort(key=lambda record: _instant(record['date'], 'date'), reverse=True)
    found = next((record for record in records if record["slug"] == slug), None)
    source = registry_rel
    if found is None:
        found = next((record for record in new_records if record["slug"] == slug), None)
        source = extra_rel
    if found is None:
        raise ContentDateError(f"Unknown rendered blog slug: {slug}; Markdown copies are not active sources")
    source = found.get('_source', source)
    path, source = _source_path(root / source, root)
    kind = 'typescript-literal-post' if '_source' in found and not found.get('_shared') else 'typescript-record'
    result = _result(path, source, root, found, kind)
    result.update({"canonical_url": f"https://edgelesslab.com/blog/{slug}", "slug": slug,
                   "mapping_evidence": {"route": route_rel, "registry": registry_rel,
                                        "selection": "allPosts first, then sorted newPosts; first slug wins",
                                        "markdown_loader_active": False}})
    return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--repo", default=".", help="Local Git repository (full history required)")
    selection = parser.add_mutually_exclusive_group(required=True)
    selection.add_argument("--source", help="Markdown path or known TS path#slug")
    selection.add_argument("--target", help="Canonical blog URL")
    args = parser.parse_args(argv)
    try:
        result = resolve_target(args.target, args.repo) if args.target else resolve_dates(args.source, args.repo)
    except ContentDateError as exc:
        print(json.dumps({"error": str(exc)}), file=sys.stderr)
        return 2
    print(json.dumps(result, indent=2, sort_keys=True))
    return 0


if __name__ == "__main__":
    sys.exit(main())
