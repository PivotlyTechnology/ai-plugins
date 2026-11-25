#!/usr/bin/env python3
"""check_delta.py — mechanical gate for a LIVE-APP AMEND delta (mirrors check_docset.py for amends).

The amend delta must be a summary of design docs ALREADY edited on disk + tracker updated —
never a forward-looking prose plan. This gate makes "docs were actually written before you
present the delta" checkable, so the unguarded amend step can't be silently skipped.

Usage (in this order; each step refuses to run before the one it follows):
  check_delta.py --start <docset_dir>              # first change request: write .amend-start, clear later markers
  check_delta.py --close-batch <docset_dir>        # explicit end signal: write .batch-closed (needs .amend-start)
  check_delta.py <docset_dir> --src <src> | --no-code-change "<reason>"
                                                   # BEFORE PRESENTING the delta: verify, then write .delta-checked
  check_delta.py --preview-approved <docset_dir>   # after the preview approval (needs .delta-checked)
  check_delta.py --republish-gate <docset_dir>     # before the app manifest is updated and republished

Re-running a step clears the markers of the steps after it, so they must be redone for the new state:
--start clears all, --close-batch clears .delta-checked and .preview-approved, and a passing delta check clears
.preview-approved. The republish gate passes only when .batch-closed, .delta-checked and .preview-approved are
all newer than .amend-start and in that order.

Pre-present check passes (exit 0) only if ALL hold, else exit 1 naming what's missing:
  1. .amend-start marker exists (you entered the loop via --start) and .batch-closed is newer than it
  2. >=1 design deliverable ({NN}_*.md/.pptx) has mtime NEWER than the marker
     (a real amend edits at least the keystone/an LLD — ZERO edited = a plan, not a delta)
  3. the tracker (pivotly-open-issues.md) was updated after the marker AND has >=1 OPEN OI of class `amend`
     (the amend's tracking item: `issues.py add --file <docset_dir>/pivotly-open-issues.md --class amend
     --source amend --title "<the change>"`; every hint prints the full command)

Honest limits: mtime proves a file CHANGED after the marker, not that the change is correct or
complete; the separate "consistency check" is an instructed step, not run here. Bad usage → exit 2.
"""
import glob
import os
import re
import shlex
import sys
import time

MARKER = ".amend-start"
BATCH_CLOSED = ".batch-closed"      # written only after the user's explicit end-signal
DELTA_OK = ".delta-checked"         # written by a passing delta check (the pre-present check)
PREVIEW_OK = ".preview-approved"    # written after the 5a mock-preview approval
# Each progress marker, in order: (file, how it is written). A step needs the one before it.
STEPS = ((BATCH_CLOSED, "the user's explicit end signal ('that's all'/'proceed') and `--close-batch`"),
         (DELTA_OK, "a passing delta check (`check_delta.py <docset> --src <src>` or `--no-code-change`)"),
         (PREVIEW_OK, "the preview approval and `--preview-approved`"))
TRACKER = "pivotly-open-issues.md"
OPEN_AMEND_OI = re.compile(r"^- \[ \] (OI-\d+) · amend · ")  # open amend-class items only
DELIVERABLE = re.compile(r"^\d{2}_.*\.(md|pptx)$")
ISSUES_PY = os.path.join(os.path.dirname(os.path.realpath(__file__)), "issues.py")  # shipped beside this script


def issues_cmd(d, command, rest):
    """The full issues.py command for the tracker in <docset_dir> d: this Python, the script's full path, --file."""
    tracker = os.path.join(d, TRACKER)
    return f"{shlex.quote(sys.executable or 'python3')} {shlex.quote(ISSUES_PY)} {command} --file {shlex.quote(tracker)} {rest}"


def add_amend_cmd(d):
    """The command that adds the amend's tracking item."""
    return issues_cmd(d, "add", '--class amend --source amend --title "<the change>"')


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


def clear(d, names):
    """Remove the given markers if present (a re-run step invalidates the steps after it)."""
    for name in names:
        try:
            os.remove(os.path.join(d, name))
        except FileNotFoundError:
            pass  # nothing to clear


def write_marker(d, name, label):
    with open(os.path.join(d, name), "w", encoding="utf-8") as f:
        f.write(f"{label} {time.strftime('%Y-%m-%dT%H:%M:%S')}\n")


def later_steps(name):
    """The progress markers that come after `name` in STEPS."""
    names = [s[0] for s in STEPS]
    return names[names.index(name) + 1:]


def step_problem(d, name, t0):
    """Why the marker `name` does not count for this amend, or None when it does."""
    how = dict(STEPS)[name]
    pth = os.path.join(d, name)
    if not os.path.exists(pth):
        return f"missing {name} — needs {how}."
    if os.path.getmtime(pth) < t0:
        return f"{name} is stale (older than this amend's start) — redo {how} for THIS amend."
    return None


def deliverables(d):
    return [p for p in glob.glob(os.path.join(d, "*")) if DELIVERABLE.match(os.path.basename(p))]


def do_start(d):
    if not os.path.isdir(d):
        print(f"FAIL: not a directory: {d}", file=sys.stderr); sys.exit(2)
    mp = os.path.join(d, MARKER)
    write_marker(d, MARKER, "amend-start")
    clear(d, [s[0] for s in STEPS])  # this cycle starts clean
    print(f"AMEND STARTED — marker written: {mp} (later markers cleared)\nNow gather the change requests until the "
          f"user's explicit end signal, then `check_delta.py --close-batch {d}`; author the affected docs "
          f"keystone-first, add the amend's tracking OI (`{add_amend_cmd(d)}`), "
          f"run the consistency check, then `check_delta.py {d} --src <src>` before presenting the delta.")
    sys.exit(0)


def do_mark(d, name, label, precondition, requires=None):
    """Write a progress marker (batch-closed / preview-approved) once the step before it is done for this
    amend, and clear the markers of the steps after it."""
    if not os.path.isdir(d):
        print(f"FAIL: not a directory: {d}", file=sys.stderr); sys.exit(2)
    mp = os.path.join(d, MARKER)
    if not os.path.exists(mp):
        print(f"FAIL: no .amend-start marker — start the amend first (`check_delta.py --start {d}`).", file=sys.stderr)
        sys.exit(1)
    problem = step_problem(d, requires, os.path.getmtime(mp)) if requires else None
    if problem:
        print(f"FAIL: {name} not written, out of order — {problem}", file=sys.stderr)
        sys.exit(1)
    write_marker(d, name, label)
    clear(d, later_steps(name))
    print(f"marker written: {name} — {precondition}")
    sys.exit(0)


def do_republish_gate(d):
    """The app-manifest republish must pass this: all three progress markers present, newer than amend-start
    and in order (batch closed, delta checked, preview approved)."""
    if not os.path.isdir(d):
        print(f"FAIL: not a directory: {d}", file=sys.stderr); sys.exit(2)
    mp = os.path.join(d, MARKER)
    if not os.path.exists(mp):
        print("REPUBLISH GATE FAILED: no .amend-start marker — this republish is not part of a tracked amend.", file=sys.stderr)
        sys.exit(1)
    t0 = os.path.getmtime(mp)
    problems = [p for p in (step_problem(d, name, t0) for name, _ in STEPS) if p]
    if not problems:
        times = [os.path.getmtime(os.path.join(d, name)) for name, _ in STEPS]
        if times != sorted(times):
            problems.append("the markers are out of order (batch closed, delta checked, preview approved) — "
                            "redo the steps from the first one out of place.")
    if problems:
        print("REPUBLISH GATE FAILED — do NOT save/publish the app manifest:", file=sys.stderr)
        for p in problems:
            print("  - " + p, file=sys.stderr)
        sys.exit(1)
    print("REPUBLISH GATE PASS — the batch was explicitly closed, the delta passed its check and the preview was approved for this amend. "
          "Safe to update+republish. (markers are instructed writes — they attest the steps ran, they don't prove content.)")
    sys.exit(0)


def tracker_problems(d, t0):
    """The tracker exists, changed after the amend started, and holds at least one OPEN amend-class OI."""
    tp = os.path.join(d, TRACKER)
    if not os.path.exists(tp):
        init = issues_cmd(d, "init", '--feature "<the app>"')
        return [f"tracker missing: {TRACKER} (run `{init}`)."]
    problems = []
    if os.path.getmtime(tp) <= t0:
        problems.append(f"{TRACKER} was not updated since amend start — add the amend's tracking OI "
                        f"(`{add_amend_cmd(d)}`).")
    with open(tp, encoding="utf-8") as f:
        opens = [m.group(1) for m in (OPEN_AMEND_OI.match(line) for line in f.read().splitlines()) if m]
    if not opens:
        problems.append("no OPEN amend-class OI in the tracker — the amend must be tracked "
                        f"(`{add_amend_cmd(d)}`).")
    return problems


def single_pass_problems(src, no_code, t0):
    """Single-pass derive check (Part A): the code half must be derived alongside the docs, not deferred."""
    if no_code is not None:
        return [] if str(no_code).strip() else ["--no-code-change requires a non-empty reason (logged)."]
    if not src:
        return ["single-pass not verified: pass --src <app_source_dir> (enforces the code half was derived "
                "with the docs) OR --no-code-change \"<reason>\"."]
    if not os.path.isdir(src):
        return [f"--src not a directory: {src}"]
    code = [p for p in glob.glob(os.path.join(src, "**", "*"), recursive=True)
            if re.search(r"\.(jsx?|tsx?|mjs|cjs)$", p) and os.path.getmtime(p) > t0]
    if code:
        return []
    return ["SINGLE-PASS: no source file changed since amend start — derive the code/frontend "
            "change ALONGSIDE the docs (one pass), or pass --no-code-change \"<reason>\" if this "
            "amend genuinely touches no code. A doc-only delta defers code the approval won't cover."]


def do_check(d, src=None, no_code=None):
    if not os.path.isdir(d):
        print(f"FAIL: not a directory: {d}", file=sys.stderr); sys.exit(2)
    mp = os.path.join(d, MARKER)
    if not os.path.exists(mp):
        print("AMEND DELTA GATE FAILED: no .amend-start marker — run `check_delta.py --start <docset>` "
              "at step-4 entry first (you have not entered the amend loop).", file=sys.stderr)
        sys.exit(1)
    t0 = os.path.getmtime(mp)
    closed = step_problem(d, BATCH_CLOSED, t0)
    if closed:
        print(f"AMEND DELTA GATE FAILED: the batch is not closed for this amend — {closed}", file=sys.stderr)
        sys.exit(1)

    edited = [os.path.basename(p) for p in deliverables(d) if os.path.getmtime(p) > t0]
    problems = [] if edited else [
        "no design deliverable was edited since amend start — you are presenting a PLAN, not a "
        "doc-grounded delta. Author the affected docs (keystone-first) on disk first."]
    problems += tracker_problems(d, t0)
    problems += single_pass_problems(src, no_code, t0)

    if problems:
        print("AMEND DELTA GATE FAILED — do NOT present the delta:", file=sys.stderr)
        for p in problems:
            print("  - " + p, file=sys.stderr)
        sys.exit(1)

    if no_code is not None:
        tail = f"; no-code-change logged: {no_code}"
    elif src:
        tail = "; source verified touched"
    else:
        tail = ""
    write_marker(d, DELTA_OK, "delta-checked")
    clear(d, later_steps(DELTA_OK))  # a re-checked delta needs a fresh preview approval
    print(f"AMEND DELTA GATE PASS — {len(edited)} deliverable(s) edited since amend start "
          f"({', '.join(sorted(edited))}); tracker updated with open amend OI(s){tail}. "
          f"Safe to present the doc-grounded delta; marker written: {DELTA_OK}. (mtime proves change, not "
          "correctness — the consistency check remains a required manual step.)")
    sys.exit(0)


USAGE = ("usage: check_delta.py [--start|--close-batch|--preview-approved|--republish-gate] <docset_dir> "
         "[--src <app_source_dir>] [--no-code-change \"<reason>\"]")

# The marker modes: each takes only <docset_dir>.
MARK_MODES = {
    "--start": do_start,
    "--close-batch": lambda d: do_mark(d, BATCH_CLOSED, "batch-closed", "run ONLY after the user's explicit end-signal ('that's all'/'proceed')."),
    "--preview-approved": lambda d: do_mark(d, PREVIEW_OK, "preview-approved", "run ONLY after the 5a mock-preview approval.",
                                            requires=DELTA_OK),
    "--republish-gate": do_republish_gate,
}


def usage_exit(text):
    print(text, file=sys.stderr)
    sys.exit(2)


def check_options(rest):
    """(src, no_code) from the options after <docset_dir>; anything else is bad usage."""
    src = None
    no_code = None
    i = 0
    while i < len(rest):
        if rest[i] == "--src" and i + 1 < len(rest):
            src = within_cwd(rest[i + 1], "--src")
        elif rest[i] == "--no-code-change":
            no_code = rest[i + 1] if i + 1 < len(rest) else ""
        else:
            usage_exit(f"unknown arg: {rest[i]}")
        i += 2
    return src, no_code


def main():
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")  # a cp1252 console garbles the · and § in the output (D-109)
    args = sys.argv[1:]
    if not args:
        usage_exit(USAGE)
    mode = args[0]
    if mode in MARK_MODES:
        if len(args) < 2:
            usage_exit(f"usage: check_delta.py {mode} <docset_dir>")
        MARK_MODES[mode](within_cwd(args[1], "docset"))
        return
    docset = within_cwd(mode, "docset")
    src, no_code = check_options(args[1:])
    do_check(docset, src=src, no_code=no_code)


if __name__ == "__main__":
    main()
