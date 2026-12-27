"""Conservative static visibility, NOT a computed-style/browser proof.

Resolve inline styles and same-origin local CSS beneath an explicit export root.
Simple tag/id/class/descendant/child selectors are supported. Hiding rules with
unsupported selectors, conditional rules, imports, variables or unreadable sheets
make visibility unverified and block publication. Never fetch remote CSS.
"""
from pathlib import Path
import re
from urllib.parse import urljoin, urlsplit, unquote


def hides(style):
    style = re.sub(r'/\*.*?\*/', '', style, flags=re.S)
    for prop, value in re.findall(r'([\w-]+)\s*:\s*([^;{}]+)', style.lower()):
        value = re.sub(r'\s*!important\s*$', '', value).strip()
        if ((prop == 'display' and value == 'none') or
            (prop in {'visibility', 'content-visibility'} and value in {'hidden', 'collapse'}) or
            (prop == 'opacity' and re.fullmatch(r'0(?:\.0*)?%?', value)) or
            (prop == 'font-size' and re.fullmatch(r'0(?:px|em|rem|%)?', value)) or
            (prop in {'width', 'height', 'max-width', 'max-height'} and re.fullmatch(r'0(?:px|em|rem|%)?', value)) or
            (prop == 'clip' and re.fullmatch(r'rect\(\s*0(?:px)?(?:[ ,]+0(?:px)?){3}\s*\)', value)) or
            (prop == 'clip-path' and re.fullmatch(r'inset\(\s*50%\s*\)', value)) or
            (prop == 'transform' and re.fullmatch(r'scale\(\s*0(?:\.0*)?\s*\)', value)) or
            (prop == 'text-indent' and re.fullmatch(r'-[1-9]\d{2,}(?:px|em|rem)', value))):
            return True
    return False


def compound(node, selector):
    if not re.fullmatch(r'(?:[a-zA-Z][\w-]*|\*)?(?:[.#][\w-]+)*', selector) or not selector:
        raise ValueError('unsupported selector')
    tag = re.match(r'^[a-zA-Z][\w-]*', selector)
    return ((not tag or node.tag == tag[0].lower()) and
            all(node.attrs.get('id') == x for x in re.findall(r'#([\w-]+)', selector)) and
            all(x in node.attrs.get('class', '').split() for x in re.findall(r'\.([\w-]+)', selector)))


def matches(node, selector):
    tokens = re.sub(r'\s*>\s*', ' > ', selector.strip()).split()
    # Validate even when the rightmost node doesn't match.
    for token in tokens:
        if token != '>':
            compound(node, token)
    if not tokens or tokens[0] == '>' or tokens[-1] == '>' or '> >' in ' '.join(tokens):
        raise ValueError('unsupported selector')
    def walk(current, index):
        if current is None or not compound(current, tokens[index]):
            return False
        if index == 0:
            return True
        if tokens[index - 1] == '>':
            return walk(current.parent, index - 2)
        ancestor = current.parent
        while ancestor is not None:
            if walk(ancestor, index - 1):
                return True
            ancestor = ancestor.parent
        return False
    return walk(node, len(tokens) - 1)


def evaluate(all_nodes, canonical, target=None, export_root=None):
    sheets, issues, hidden = [], [], set()
    for node in all_nodes:
        if hides(node.attrs.get('style', '')):
            hidden.add(id(node))
        if node.tag == 'style':
            sheets.append(node.text())
        if node.tag != 'link' or 'stylesheet' not in node.attrs.get('rel', '').lower().split():
            continue
        href = node.attrs.get('href', '')
        resolved = urlsplit(urljoin(canonical, href))
        if (not target or str(target).startswith(('http://', 'https://')) or not export_root or
            resolved.netloc != urlsplit(canonical).netloc):
            issues.append('unresolved_stylesheet:' + href)
            continue
        root = Path(export_root).resolve()
        path = (root / unquote(resolved.path).lstrip('/')).resolve()
        try:
            path.relative_to(root)
            sheets.append(path.read_text())
        except (OSError, ValueError):
            issues.append('unresolved_stylesheet:' + href)
    for css in sheets:
        css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
        if re.search(r'@import\b', css, re.I):
            issues.append('css_import')
        # Unknown dynamic values could change visibility; don't silently approve.
        if re.search(r'(?:display|visibility|opacity|content-visibility|font-size|width|height|max-width|max-height|clip|clip-path|transform|text-indent)\s*:\s*[^;{}]*(?:var\(|env\()', css, re.I):
            issues.append('dynamic_visibility')
        stack, start = [], 0
        for match in re.finditer(r'[{}]', css):
            if match[0] == '{':
                selector = css[start:match.start()].strip()
                stack.append((selector, match.end()))
                start = match.end()
            else:
                if not stack:
                    issues.append('malformed_css')
                    start = match.end()
                    continue
                selector, body_start = stack.pop()
                body = css[body_start:match.start()]
                if '{' not in body and hides(body):
                    if any(s.lstrip().startswith('@') for s, _ in stack) or selector.startswith('@'):
                        issues.append('conditional_hiding_rule')
                    else:
                        for part in selector.split(','):
                            try:
                                for node in all_nodes:
                                    if matches(node, part):
                                        hidden.add(id(node))
                            except ValueError:
                                issues.append('unsupported_hiding_selector:' + part[:160])
                start = match.end()
        if stack:
            issues.append('malformed_css')
    # Inline dynamic visibility isn't resolved either.
    for node in all_nodes:
        if re.search(r'(?:display|visibility|opacity|content-visibility|font-size|width|height|max-width|max-height|clip|clip-path|transform|text-indent)\s*:[^;]*(?:var\(|env\()', node.attrs.get('style', ''), re.I):
            issues.append('dynamic_inline_visibility')
    return hidden, ('unverified_external_css' if issues else 'verified_static_css'), sorted(set(issues))
