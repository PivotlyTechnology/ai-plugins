#!/usr/bin/env python3
"""issues.py — manage the Pivotly open-issues tracker.

A single, human-auditable markdown file (default: pivotly-open-issues.md) is the
source of truth for every issue the lld-closeout loop finds. Each issue is one line:

  - [ ] OI-001 · mechanical · LLD-1 · <title>
        resolution: <how it was closed>            (optional continuation)

Checkbox: [ ] open · [x] closed · [~] deferred.
Class:    mechanical (auto-closed) · recommendation (judgment fix auto-applied at >90% confidence, review-flagged) · decision (needs a human) · confirm (fact to verify)
          · amend (a change request tracked through an amend; open until the amend ends, ignored by gate and phase0).

Commands:
  init    --feature NAME
  add     --class {mechanical,recommendation,decision,confirm,amend} --source SRC --title "..."   (prints new id)
  close   ID --resolution "..."
  defer   ID --note "..."
  reopen  ID
  list    [--status open,closed,deferred] [--class mechanical,recommendation,decision,confirm,amend]
  gate                 exit 1 if any OPEN MECHANICAL issue remains (the loop's stop condition)
  phase0  [--format {text,md}]   the open decision+confirm items (Build Plan Phase-0 checklist); open
                                 handover items (--source handover) listed apart: they block nothing (D-135)
  summary              counts by status and class

All commands take --file PATH (default ./pivotly-open-issues.md).
"""
import argparse
import datetime
import os
import re
import sys
from collections import Counter

MARK = {' ': 'open', 'x': 'closed', '~': 'deferred'}
INV = {v: k for k, v in MARK.items()}
LINE = re.compile(r'^- \[([ x~])\] (OI-\d+) · (\w+) · (.+)$')
CONT = re.compile(r'^ {6}(resolution|note): (.*)$')
DEFAULT = "pivotly-open-issues.md"
DEFAULT_HEADER = ("# Open issues\n\nTracked by the lld-closeout loop. Statuses: [ ] open · [x] closed · "
                  "[~] deferred. Classes: mechanical (auto-closed) · decision (needs a human) · confirm "
                  "(fact to verify) · recommendation (applied, flagged for review) · amend (change request).\n\n")
COMMANDS = ['init', 'add', 'close', 'defer', 'reopen', 'list', 'gate', 'phase0', 'summary']
CLASSES = ['mechanical', 'recommendation', 'decision', 'confirm', 'amend']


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


def today():
    return datetime.date.today().isoformat()


# ---- the tracker file ---------------------------------------------------------------------------

def parse_issues(lines, i):
    """Issue lines from index i on; a continuation line (resolution / note) belongs to the issue above it."""
    issues = []
    while i < len(lines):
        m = LINE.match(lines[i])
        if m:
            iss = {'mark': m.group(1), 'id': m.group(2), 'cls': m.group(3), 'title': m.group(4), 'extra': None, 'extra_kind': None}
            c = CONT.match(lines[i + 1]) if i + 1 < len(lines) else None
            if c:
                iss['extra_kind'], iss['extra'] = c.group(1), c.group(2)
                i += 1
            issues.append(iss)
        i += 1
    return issues


def load(path):
    """(header, issues) of the tracker; a missing file gives the default header and no issues."""
    if not os.path.exists(path):
        return DEFAULT_HEADER, []
    with open(path, encoding='utf-8') as f:
        lines = f.read().splitlines()
    start = next((i for i, line in enumerate(lines) if LINE.match(line)), len(lines))
    header = "\n".join(lines[:start]).rstrip() + "\n\n" if start else DEFAULT_HEADER
    return header, parse_issues(lines, start)


def dump(path, header, issues):
    out = [header.rstrip() + "\n"]
    for x in issues:
        out.append(f"- [{x['mark']}] {x['id']} · {x['cls']} · {x['title']}")
        if x['extra']:
            out.append(f"      {x['extra_kind']}: {x['extra']}")
    with open(path, 'w', encoding='utf-8') as f:
        f.write("\n".join(out).rstrip() + "\n")


def nextid(issues):
    n = max([int(x['id'].split('-')[1]) for x in issues], default=0) + 1
    return f"OI-{n:03d}"


def find(issues, iid):
    for x in issues:
        if x['id'] == iid.upper():
            return x
    sys.exit(f"no such issue: {iid}")


def is_open(x, *classes):
    return x['mark'] == ' ' and x['cls'] in classes


def is_handover(x):
    # A Still-to-do item an earlier build or amend handed over (titled "handover · "): never blocking the design
    # gate (D-135); when the app's folder holds no checklist, the completion check offers to move it to one (F45 point 5, D-140).
    return x['title'].startswith('handover · ')


# ---- commands: each takes (args, header, issues) -------------------------------------------------

def cmd_init(a, header, issues):
    if a.feature and '\n' in header:
        header = f"# Open issues — {a.feature}\n\n" + header.split('\n', 2)[-1]
    dump(a.file, header, issues)
    print(f"initialised {a.file}")


def cmd_add(a, header, issues):
    if not (a.cls and a.source and a.title):
        sys.exit("add needs --class --source --title")
    iid = nextid(issues)
    issues.append({'mark': ' ', 'id': iid, 'cls': a.cls, 'title': f"{a.source} · {a.title}",
                   'extra': f"raised {today()}", 'extra_kind': 'note'})
    dump(a.file, header, issues)
    print(iid)


# close / defer / reopen: (mark, note kind, default note); reopen keeps the existing note.
STATUS_CHANGES = {'close': ('x', 'resolution', 'fixed'), 'defer': ('~', 'note', 'deferred'), 'reopen': (' ', None, None)}


def cmd_status(a, header, issues):
    x = find(issues, a.id)
    mark, kind, default = STATUS_CHANGES[a.cmd]
    x['mark'] = mark
    if kind:
        given = a.resolution if a.cmd == 'close' else a.note
        x['extra_kind'] = kind
        x['extra'] = (given or default) + f" ({today()})"
    dump(a.file, header, issues)
    print(f"{x['id']} -> {MARK[x['mark']]}")


def matches(a, x):
    if a.status and MARK[x['mark']] not in a.status.split(','):
        return False
    return not (a.cls and x['cls'] != a.cls)


def cmd_list(a, _header, issues):
    rows = [x for x in issues if matches(a, x)]
    for x in rows:
        extra = f"  ({x['extra_kind']}: {x['extra']})" if x['extra'] else ""
        print(f"[{x['mark']}] {x['id']} · {x['cls']} · {x['title']}" + extra)
    print(f"\n{len(rows)} issue(s)")


def cmd_gate(_a, _header, issues):
    openmech = [x for x in issues if is_open(x, 'mechanical')]
    if openmech:
        print(f"GATE FAIL: {len(openmech)} open mechanical issue(s):")
        for x in openmech:
            print(f"    ! {x['id']} · {x['title']}")
        sys.exit(1)
    print("GATE OK: no open mechanical issues.")


def cmd_phase0(a, _header, issues):
    dec = [x for x in issues if is_open(x, 'decision')]
    con = [x for x in issues if is_open(x, 'confirm') and not is_handover(x)]
    hand = [x for x in issues if is_open(x, 'confirm') and is_handover(x)]
    if a.format == 'md':
        print("### Phase-0 checklist (open items)\n")
        print("**Decisions (gate Phase 0):**")
        for x in dec:
            print(f"- [ ] {x['id']} — {x['title']}")
        print("\n**Confirms:**")
        for x in con:
            print(f"- [ ] {x['id']} — {x['title']}")
        if hand:
            print("\n**Handover (carried over, not blocking):**")
            for x in hand:
                print(f"- [ ] {x['id']} — {x['title']}")
    else:
        print("DECISIONS (gate Phase 0):")
        for x in dec:
            print(f"  {x['id']} · {x['title']}")
        print("CONFIRMS:")
        for x in con:
            print(f"  {x['id']} · {x['title']}")
        if hand:
            print("HANDOVER (carried over, not blocking):")
            for x in hand:
                print(f"  {x['id']} · {x['title']}")


def cmd_summary(_a, _header, issues):
    st = Counter(MARK[x['mark']] for x in issues)
    cl = Counter(x['cls'] for x in issues)
    print(f"total {len(issues)} | open {st['open']} closed {st['closed']} deferred {st['deferred']}")
    print('by class: ' + ' '.join(f"{name} {cl[name]}" for name in CLASSES))
    openmech = sum(1 for x in issues if is_open(x, 'mechanical'))
    print(f"open mechanical: {openmech}  ->  loop {'DONE' if openmech == 0 else 'CONTINUE'}")


HANDLERS = {'init': cmd_init, 'add': cmd_add, 'close': cmd_status, 'defer': cmd_status, 'reopen': cmd_status,
            'list': cmd_list, 'gate': cmd_gate, 'phase0': cmd_phase0, 'summary': cmd_summary}


def parse_args():
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument('cmd', choices=COMMANDS)
    ap.add_argument('id', nargs='?')
    ap.add_argument('--file', default=DEFAULT)
    ap.add_argument('--feature')
    ap.add_argument('--source')
    ap.add_argument('--title')
    ap.add_argument('--class', dest='cls', choices=CLASSES)
    ap.add_argument('--resolution')
    ap.add_argument('--note')
    ap.add_argument('--status')
    ap.add_argument('--format', default='text', choices=['text', 'md'])
    return ap.parse_args()


def main():
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")  # a cp1252 console garbles the · and § in the output (D-109)
    a = parse_args()
    a.file = within_cwd(a.file, "--file")
    header, issues = load(a.file)
    HANDLERS[a.cmd](a, header, issues)


if __name__ == '__main__':
    main()
