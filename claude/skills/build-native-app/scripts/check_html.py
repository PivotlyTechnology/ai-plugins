#!/usr/bin/env python3
"""Index.html mode: what a ready-made app file loads from other sites, and its javascript: links (D-103, F26).

  python3 <skill>/scripts/check_html.py <file>

Run from the working folder (F27); the file must be inside it (an attachment is saved there, a local path
outside it copied in, before the check). The file is used as is (F26), so this only reports; the skill flags
each finding with why and records the user's decision in the intake record. It looks for:
  - a <script src> or <link href> on another site (http:, https: or //);
  - an address set from code to another site (.src = "https://<host>/…", .href = …, setAttribute("src", …)),
    as tag-manager snippets do, and any quoted script address (….js, …/js) on another site, as pixel snippets
    pass in;
  - a quoted address on another site next to a script element created in code, as bundled loaders do;
  - a small inline <script> (under 16 KB, so never the app's bundle) that creates elements and names another
    site: the shape of a tag-manager or pixel snippet that builds its address in code;
  - a CSS @import or url() of another site;
  - an import() of a module on another site, with any quote style;
  - a javascript: or vbscript: URL in an attribute of the page's markup, after decoding HTML entities
    ("&#106;avascript:") and dropping the tabs and line breaks browsers ignore (outside <script> blocks: React
    19's own bundle holds "javascript:" text in its URL blocker, which is safe).
It does not look for raw-HTML code (innerHTML and the like): in a built file the app's code cannot be told
from its libraries', which hold such code safely. The intake record says so.

Exit 0: nothing found. Exit 1: findings, one per line. Exit 2: a bad call, a path outside the working folder,
or a file that cannot be read.
"""
import html
import os
import re
import sys

REMOTE = r"(?:https?:)?//"
SCRIPT_BLOCK = re.compile(r"<script\b[^>]*>.*?</script\s*>", re.IGNORECASE | re.DOTALL)
SCRIPT_SRC = re.compile(r"<script\b[^>]*?\bsrc\s*=\s*[\"']?(" + REMOTE + r"[^\"'\s>]+)", re.IGNORECASE)
LINK_HREF = re.compile(r"<link\b[^>]*?\bhref\s*=\s*[\"']?(" + REMOTE + r"[^\"'\s>]+)", re.IGNORECASE)
RUNTIME_SRC = re.compile(r"(?:\.(?:src|href)\s*=\s*\(?\s*|\bsetAttribute\s*\(\s*[\"'`](?:src|href)[\"'`]\s*,\s*)"
                         r"[\"'`](" + REMOTE + r"[^\"'`\s]+)", re.IGNORECASE)
SCRIPT_URL = re.compile(r"[\"'`](" + REMOTE + r"[^\"'`\s]+(?:\.m?js|/js))(?:[?#][^\"'`\s]*)?[\"'`]", re.IGNORECASE)
SMALL_SCRIPT_LIMIT = 16 * 1024
CREATES_ELEMENTS = re.compile(r"\bcreateElement\s*\(")
REMOTE_TEXT = re.compile(r"[\"'`]" + REMOTE)
SCRIPT_ELEMENT = re.compile(r"\bcreateElement\s*\(\s*[\"'`]script[\"'`]\s*\)", re.IGNORECASE)
QUOTED_REMOTE = re.compile(r"[\"'`](" + REMOTE + r"[^\"'`\s]+)")
NEAR = 400  # characters either side of the createElement("script") call
IMAGE = re.compile(r"\.(?:gif|png|jpe?g|svg|webp|ico)(?:[?#]|$)", re.IGNORECASE)
CSS_IMPORT = re.compile(r"@import\s+(?:url\(\s*)?[\"'`]?(" + REMOTE + r"[^\"'`)\s;]+)", re.IGNORECASE)
CSS_URL = re.compile(r"url\(\s*[\"'`]?(" + REMOTE + r"[^\"'`)\s]+)", re.IGNORECASE)
REMOTE_IMPORT = re.compile(r"(?<![\w$.])import\s*\(\s*[\"'`](" + REMOTE + r"[^\"'`]+)", re.IGNORECASE)
ATTRIBUTE = re.compile(r"\b[\w:-]+\s*=\s*(\"[^\"]*\"|'[^']*'|[^\s>]+)")
SCRIPT_SCHEME = re.compile(r"^(?:javascript|vbscript):", re.IGNORECASE)

RUNS_CODE = "its code runs in the app, on the Portal's origin, and can change without a new upload"
LOADS = "it loads from another site at run time; the app should be one self-contained file"
CHECKS = (
    ("script from another site", SCRIPT_SRC, RUNS_CODE),
    ("stylesheet or link to another site", LINK_HREF, LOADS),
    ("address set at run time to another site", RUNTIME_SRC, RUNS_CODE),
    ("script address on another site", SCRIPT_URL, RUNS_CODE),
    ("CSS @import from another site", CSS_IMPORT, LOADS),
    ("CSS url() on another site", CSS_URL, LOADS),
    ("import() of a module on another site", REMOTE_IMPORT, RUNS_CODE),
)
SCRIPT_LINK = ("javascript: link in the markup", "clicking it runs code with the Portal's rights")
NEAR_SCRIPT = "address next to a script element created at run time"
SNIPPET = ("small script that adds elements at run time",
           "the shape of a tag-manager or pixel snippet, which loads code from another site: read it")


def why_for(match, why):
    '''A stylesheet, link or image address loads; a script address runs code.'''
    if why == RUNS_CODE and (IMAGE.search(match.group(1)) or "href" in match.group(0).lower()):
        return LOADS
    return why


def snippets(text):
    '''Small inline <script> blocks that create elements and name another site (each shown by its start).'''
    for match in SCRIPT_BLOCK.finditer(text):
        block = match.group(0)
        if len(block) < SMALL_SCRIPT_LIMIT and CREATES_ELEMENTS.search(block) and REMOTE_TEXT.search(block):
            yield " ".join(block.split())


def near_script(text):
    '''Quoted remote addresses near a script element created at run time, in any block (a bundled loader).'''
    for block in SCRIPT_BLOCK.finditer(text):
        code = block.group(0)
        for element in SCRIPT_ELEMENT.finditer(code):
            yield from QUOTED_REMOTE.finditer(code[max(0, element.start() - NEAR):element.end() + NEAR])


def within_cwd(path, what):
    """Resolve a command-line path; it must lie inside the folder the script runs from, else exit 2."""
    root = os.path.realpath(os.getcwd())
    real = os.path.realpath(path)
    prefix = root if root.endswith(os.sep) else root + os.sep
    if real != root and not real.startswith(prefix):
        print(f"FAIL: {what} {path} is outside the working folder {root} — run from the working folder "
              "(call the script by its full path) and pass paths inside it.", file=sys.stderr)
        sys.exit(2)
    return real


def read(path):
    try:
        with open(path, "rb") as fh:
            return fh.read().decode("utf-8", errors="replace")
    except OSError as exc:
        print(f"check_html: cannot read {path}: {exc.strerror or exc}", file=sys.stderr)
        sys.exit(2)


def script_links(markup):
    """javascript: / vbscript: attribute values in the markup, as a browser reads them."""
    for match in ATTRIBUTE.finditer(markup):
        value = match.group(1).strip("\"'")
        decoded = "".join(c for c in html.unescape(value) if ord(c) > 32).strip()
        if SCRIPT_SCHEME.match(decoded):
            yield value


def findings(text):
    found = []
    seen = set()  # each address once, under the first check that finds it (an @import url() is not a url() too)
    for label, pattern, why in CHECKS:
        for match in pattern.finditer(text):
            value = match.group(1).strip()
            if value not in seen:
                seen.add(value)
                found.append((label, value[:120], why_for(match, why)))
    for match in near_script(text):
        value = match.group(1).strip()
        if value not in seen:
            seen.add(value)
            found.append((NEAR_SCRIPT, value[:120], RUNS_CODE))
    for value in snippets(text):
        found.append((SNIPPET[0], value[:120], SNIPPET[1]))
    for value in script_links(SCRIPT_BLOCK.sub(" ", text)):
        if value not in seen:
            seen.add(value)
            found.append((SCRIPT_LINK[0], value[:120], SCRIPT_LINK[1]))
    return found


def main(argv):
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")  # a cp1252 console garbles the · and § in the output (D-109)
    if len(argv) != 2:
        print("usage: check_html.py <file>", file=sys.stderr)
        return 2
    found = findings(read(within_cwd(argv[1], "file")))
    for label, value, why in found:
        print(f"FLAG {label}: {value} ({why})")
    if not found:
        print("check_html: nothing loaded from another site and no javascript: link in the markup. "
              "Raw-HTML use is not checked: a built file cannot be checked for it.")
        return 0
    print(f"check_html: {len(found)} finding(s); flag each with why and record the user's decision (F26, D-103). "
          "Raw-HTML use is not checked: a built file cannot be checked for it.")
    return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv))
