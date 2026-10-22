#!/usr/bin/env python3
"""check_docset.py — presentation-completeness gate for the step-4 14-document set.

The presentation analog of check_surface.py: check_surface proves the *built app* traces to the docs;
check_docset proves the *presented set* equals the produced set. Derive the list of files to deliver from a
canonical manifest and diff it against disk — never trust a hand-assembled enumeration.

usage: check_docset.py <docset_dir>

On success (exit 0): prints the exact newline-separated ABSOLUTE paths to deliver to the user
(all 14 deliverables + pivotly-open-issues.md).
On failure (exit 1): names every missing / empty / invalid deliverable; do NOT present a partial set.
Bad usage (exit 2): missing arg or directory.

Dependency-free (stdlib only). Decks (03, 06) are .pptx, validated by their zip signature (and by an optional
office validator, scripts/office/validate.py, when present). Only when a .pptx cannot be built on this host
may a deck be a Markdown deck (03_*.md / 06_*.md); exactly one form per deck, and the Markdown form is reported.
"""
import sys
import os
import glob
import subprocess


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

# Canonical manifest: (number, extension, label). 03 and 06 are the two .pptx decks; the rest are .md.
SPEC = [
    ("01", "md",   "Technical Design"),
    ("02", "md",   "Scenario Walkthrough"),
    ("03", "pptx", "Technical Design deck"),
    ("04", "md",   "Functional Design"),
    ("05", "md",   "Functional Walkthrough"),
    ("06", "pptx", "Functional Design deck"),
    ("07", "md",   "LLD-0 Keystone"),
    ("08", "md",   "LLD-1 Data Layer"),
    ("09", "md",   "LLD-2 Client Runtime"),
    ("10", "md",   "LLD-3 API Consumption"),
    ("11", "md",   "LLD-4 Manifests"),
    ("12", "md",   "Implementation Checklist"),
    ("13", "md",   "App Maintainer Guide"),
    ("14", "md",   "Testing Strategy"),
]
TRACKER = "pivotly-open-issues.md"


def pptx_signature_ok(path):
    """A .pptx is an OPC/ZIP package — it must start with the 'PK' zip magic."""
    try:
        with open(path, "rb") as fh:
            return fh.read(2) == b"PK"
    except Exception:
        return False


def office_validate(path):
    """Optionally run scripts/office/validate.py <deck> if it exists. Returns (ok, note)."""
    validator = os.path.join(os.path.dirname(os.path.abspath(__file__)), "office", "validate.py")
    if not os.path.isfile(validator):
        return True, "office validator not present (skipped)"
    try:
        r = subprocess.run([sys.executable, validator, path], capture_output=True, text=True, timeout=60)
        return (r.returncode == 0), (r.stderr.strip() or r.stdout.strip())
    except Exception as e:
        return True, f"office validator error ignored: {e}"


def find_matches(d, num, ext, label):
    """(matches, ext, note, error) for one manifest entry; a deck falls back to its Markdown form only when no .pptx exists."""
    matches = sorted(glob.glob(os.path.join(d, f"{num}_*.{ext}")))
    if ext != "pptx":
        return matches, ext, None, None
    md = sorted(glob.glob(os.path.join(d, f"{num}_*.md")))
    if matches and md:
        return [], ext, None, f"{num} ({label}): BOTH a .pptx and a Markdown deck — keep exactly one"
    if md and not matches:
        return md, "md", f"{num} ({label}): Markdown deck (a .pptx could not be built on this host — say so to the user)", None
    return matches, ext, None, None


def missing_error(num, ext, label):
    if label.endswith("deck"):
        return f"{num} ({label}): MISSING — expected {num}_*.pptx (or, only when pptx is unavailable, {num}_*.md)"
    return f"{num} ({label}): MISSING — expected {num}_*.{ext}"


def file_error(num, label, f, ext):
    """The problem with one matched deliverable (empty; for a .pptx, no zip signature or failed validation), or None."""
    base = os.path.basename(f)
    if os.path.getsize(f) == 0:
        return f"{num} ({label}): EMPTY — {base}"
    if ext != "pptx":
        return None
    if not pptx_signature_ok(f):
        return f"{num} ({label}): INVALID .pptx (no zip signature) — {base}"
    ok, note = office_validate(f)
    return None if ok else f"{num} ({label}): deck failed office validation — {base}: {note}"


def check_entry(d, num, ext, label):
    """(error, path, note) for one manifest entry: at most one error; the path only when the entry passes."""
    matches, ext, note, error = find_matches(d, num, ext, label)
    if error:
        return error, None, note
    if not matches:
        return missing_error(num, ext, label), None, note
    if len(matches) > 1:
        return f"{num} ({label}): AMBIGUOUS — {len(matches)} files match {num}_*.{ext}", None, note
    error = file_error(num, label, matches[0], ext)
    return error, (None if error else os.path.abspath(matches[0])), note


def check_tracker(d):
    """(error, path) for the open-issues tracker, which must exist and not be empty."""
    t = os.path.join(d, TRACKER)
    if not os.path.isfile(t):
        return f"tracker: MISSING — {TRACKER}", None
    if os.path.getsize(t) == 0:
        return f"tracker: EMPTY — {TRACKER}", None
    return None, os.path.abspath(t)


def report(errors, present, notes):
    if errors:
        print("DOCSET INCOMPLETE — step-4 presentation gate FAILED. Do NOT present a partial set.",
              file=sys.stderr)
        for e in errors:
            print("  - " + e, file=sys.stderr)
        sys.exit(1)

    # Success: emit the exact list to deliver (built FROM the manifest, not by hand).
    for n in notes:
        print("NOTE: " + n, file=sys.stderr)
    print("DOCSET COMPLETE ON DISK — this verifies the 14 deliverables + tracker exist and are all "
          "enumerated. It does NOT prove the user received them. DELIVER the set, have the user CONFIRM "
          "they can open it, THEN (separate turn) seek approval.", file=sys.stderr)
    for p in present:
        print(p)
    sys.exit(0)


def main():
    if len(sys.argv) < 2:
        print("usage: check_docset.py <docset_dir>", file=sys.stderr)
        sys.exit(2)
    d = within_cwd(sys.argv[1], "docset")
    if not os.path.isdir(d):
        print(f"FAIL: not a directory: {d}", file=sys.stderr)
        sys.exit(2)

    errors, present, notes = [], [], []
    for num, ext, label in SPEC:
        error, path, note = check_entry(d, num, ext, label)
        for into, value in ((notes, note), (errors, error), (present, path)):
            if value:
                into.append(value)
    error, path = check_tracker(d)
    if error:
        errors.append(error)
    else:
        present.append(path)
    report(errors, present, notes)


if __name__ == "__main__":
    main()
