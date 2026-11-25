#!/usr/bin/env python3
"""check_handoff.py — the handoff-mode gate: every handoff file read, every screen mapped (D-59, D-60, D-61).

Reads two tables of the Technical Design (§4 Pages) and checks them against the handoff folder:

  "Handoff files" (D-59): one row per file of the handoff, columns
      | File | Kind | Read | Taken from it | Page |
    File  the path inside the handoff folder (forward slashes; backticks allowed)
    Kind  design source, static html, screenshot, screenshot (rendered), readme, asset or other
          ("screenshot (rendered)": one rendered from the static HTML for a screen with none, D-59)
    Read  "yes — <how>" once read in full (a screenshot viewed, a large file read in chunks)
    Page  for a screenshot, the page_slug(s) it shows, comma-separated; otherwise "—"

  "Design fidelity map" (D-60): one subsection per page, headed by its page_slug in backticks, each with
      | Element | In the design | Built with | Status | Reason | Accepted |
    Status    exact, same look other means, substitute or not built
    Reason    required for substitute and not built (the platform or scaffold limit that forces it)
    Accepted  "yes" for substitute and not built, once the user accepted it at the design gate;
              "pending" until then (only --pending lets it pass)

usage:
  check_handoff.py <technical design .md> --handoff <handoff folder> [--pending] [--surface <surface.json>] [--design <design.json>]

--pending is for the first delivery of the design set only (phase 1 of the design gate): a substitute or
element not built whose Accepted reads "pending" passes and is counted as awaiting the user's answer, settled
with the design decisions. Every later run (the review before approval, Step 7) is without it.

Fails (exit 1) when: a file of the handoff is not in "Handoff files", or is not read; a row names a file
the handoff does not have (other than a rendered screenshot); a Kind is unknown; a screenshot names no
page, or a page with no fidelity-map section; a fidelity-map row has an unknown status, or is a substitute
or not built without a reason or the user's acceptance ("pending" only with --pending); a section has no rows. With --surface: every
surface.json page has a section and a screenshot (given or rendered), and every section is a surface page.
With --design: design.json expects at least one value (D-61). Exit 2: bad usage, a missing file, or a path
outside the working folder (F27). Dependency-free (stdlib only).
"""
import argparse
import json
import os
import re
import sys

HANDOFF_TABLE = "Handoff files"
FIDELITY_TABLE = "Design fidelity map"
RENDERED = "screenshot (rendered)"
KINDS = {"design source", "static html", "screenshot", RENDERED, "readme", "asset", "other"}
SCREENSHOT_KINDS = {"screenshot", RENDERED}
ENCODING = "utf-8"
STATUSES = {"exact", "same look other means", "substitute", "not built"}
NEEDS_ACCEPT = {"substitute", "not built"}
PENDING = "pending"
SKIPPED_NAMES = {".DS_Store", "Thumbs.db", "__MACOSX"}
HEADING = re.compile(r"^(#{2,6})\s+(.*?)\s*$")
SLUG_HEADING = re.compile(r"`([a-z0-9][a-z0-9_-]*)`")
NONE_MARKS = {"", "-", "—", "n/a", "none"}


def fail(code, message):
    print(message, file=sys.stderr)
    sys.exit(code)


def walk_error(error):
    fail(2, f"FAIL: cannot read the handoff folder: {error}")


def within_cwd(path, what):
    """Resolve a command-line path; it must lie inside the folder the script runs from, else exit 2."""
    root = os.path.realpath(os.getcwd())
    real = os.path.realpath(path)
    prefix = root if root.endswith(os.sep) else root + os.sep
    if real != root and not real.startswith(prefix):
        fail(2, f"FAIL: {what} {path} is outside the working folder {root} — run from the working folder "
                "(call the script by its full path) and pass paths inside it.")
    return real


def clean(cell):
    """A table cell without backticks, bold marks and surrounding spaces."""
    return cell.strip().strip("`").replace("**", "").strip()


def norm(text):
    """Lower-case, commas dropped, spaces collapsed: 'Same look, other means' -> 'same look other means'."""
    return " ".join(text.lower().replace(",", " ").split())


def section_lines(lines, title):
    """The lines under the heading whose text contains `title`, up to the next heading of the same or a higher level."""
    for i, line in enumerate(lines):
        m = HEADING.match(line)
        if m and title.lower() in m.group(2).lower():
            level = len(m.group(1))
            out = []
            for nxt in lines[i + 1:]:
                h = HEADING.match(nxt)
                if h and len(h.group(1)) <= level:
                    break
                out.append(nxt)
            return out
    return None


def table_rows(lines):
    """The body rows of the Markdown tables in `lines`, each a list of cleaned cells (header and rule skipped)."""
    rows, in_table = [], False
    for line in lines:
        if not line.strip().startswith("|"):
            in_table = False
            continue
        cells = [clean(c) for c in line.strip().strip("|").split("|")]
        if not in_table:
            in_table = True  # the header row
            continue
        if all(set(c) <= set("-: ") for c in cells):
            continue
        rows.append(cells)
    return rows


def handoff_files(folder):
    """Every file under the handoff folder, as a forward-slash path relative to it (hidden and OS files skipped)."""
    out = set()
    for here, dirs, files in os.walk(folder, onerror=walk_error):
        dirs[:] = [d for d in dirs if not d.startswith(".") and d not in SKIPPED_NAMES]
        for name in files:
            if name.startswith(".") or name in SKIPPED_NAMES:
                continue
            out.add(os.path.relpath(os.path.join(here, name), folder).replace(os.sep, "/"))
    return out


def pages_of(cell):
    return [] if norm(cell) in NONE_MARKS else [p.strip().strip("`") for p in cell.split(",") if p.strip()]


def check_file_row(cells, present, problems):
    """One "Handoff files" row: its kind, its read mark, its file. Returns (file, kind, pages)."""
    cells = (cells + [""] * 5)[:5]
    name, kind, read, _taken, page = cells
    kind_n = norm(kind)
    if kind_n not in KINDS:
        problems.append(f"Handoff files: '{name}' has the kind '{kind}' — use one of: {', '.join(sorted(KINDS))}.")
    if not norm(read).startswith("yes"):
        problems.append(f"Handoff files: '{name}' is not marked as read ('{read}') — read it in full (view a screenshot, read a large file in chunks), then write \"yes — <how>\".")
    if name not in present and kind_n != RENDERED:
        problems.append(f"Handoff files: '{name}' is not a file of the handoff — write its path inside the handoff folder.")
    return name, kind_n, pages_of(page)


def check_handoff_table(lines, folder, problems):
    """The "Handoff files" table against the folder. Returns {page_slug: [screenshot files]}."""
    rows = section_lines(lines, HANDOFF_TABLE)
    if rows is None:
        problems.append(f"the Technical Design has no \"{HANDOFF_TABLE}\" table (§4, D-59).")
        return {}
    present = handoff_files(folder)
    listed, shots = set(), {}
    for cells in table_rows(rows):
        name, kind, pages = check_file_row(cells, present, problems)
        listed.add(name)
        if kind in SCREENSHOT_KINDS:
            if not pages:
                problems.append(f"Handoff files: screenshot '{name}' names no page — every screen of the handoff matches a page (D-59).")
            for p in pages:
                shots.setdefault(p, []).append(name)
    for name in sorted(present - listed):
        problems.append(f"Handoff files: '{name}' is in the handoff but not in the table — list it, read it, and say what was taken from it (D-59).")
    return shots


def check_map_row(slug, cells, problems, pending):
    """One fidelity-map row. Returns 1 when it is a substitute or not built still awaiting the user (with --pending), else 0."""
    cells = (cells + [""] * 6)[:6]
    element, _where, _built, status, reason, accepted = cells
    status_n = norm(status)
    if status_n not in STATUSES:
        problems.append(f"fidelity map '{slug}': '{element}' has the status '{status}' — use exact, same look other means, substitute or not built.")
        return 0
    if status_n not in NEEDS_ACCEPT:
        return 0
    if norm(reason) in NONE_MARKS:
        problems.append(f"fidelity map '{slug}': '{element}' is {status_n} with no reason — name the platform or scaffold limit that forces it, or build it as designed (D-60).")
    answer = norm(accepted)
    if answer.startswith("yes"):
        return 0
    if pending and answer == PENDING:
        return 1
    if answer == PENDING:
        problems.append(f"fidelity map '{slug}': '{element}' is {status_n} and still pending — settle it with the user among the design decisions, then write \"yes\" (D-60, D-65).")
    else:
        problems.append(f"fidelity map '{slug}': '{element}' is {status_n} and not accepted — write \"pending\" until the user answers at the design gate, \"yes\" once they accept it (D-60).")
    return 0


def map_sections(body):
    """{page_slug: its lines} for each subsection of the map headed by a page_slug in backticks."""
    sections, current = {}, None
    for line in body:
        h = HEADING.match(line)
        if not h:
            if current:
                sections[current].append(line)
            continue
        m = SLUG_HEADING.search(h.group(2))
        current = m.group(1) if m else None
        if current:
            sections[current] = []
    return sections


def check_fidelity_map(lines, problems, pending):
    """The "Design fidelity map": one section per page, each row valid. Returns (the page slugs it maps, rows awaiting the user)."""
    body = section_lines(lines, FIDELITY_TABLE)
    if body is None:
        problems.append(f"the Technical Design has no \"{FIDELITY_TABLE}\" (§4, D-60).")
        return set(), 0
    sections = map_sections(body)
    waiting = 0
    for slug, sec in sections.items():
        rows = table_rows(sec)
        if not rows:
            problems.append(f"fidelity map '{slug}': no rows — list every element of the screen (D-60).")
        for cells in rows:
            waiting += check_map_row(slug, cells, problems, pending)
    return set(sections), waiting


def surface_pages(path):
    try:
        with open(path, encoding=ENCODING) as fh:
            data = json.load(fh)
    except (OSError, ValueError) as error:
        fail(2, f"FAIL: cannot read {path}: {error}")
    return {p.get("page_slug") for p in data.get("pages") or [] if isinstance(p, dict) and p.get("page_slug")}


def check_surface_pages(pages, mapped, shots, problems):
    """Every surface.json page has a fidelity-map section and a screenshot; every section is a page."""
    for slug in sorted(pages - mapped):
        problems.append(f"page '{slug}' has no section in the fidelity map (D-60).")
    for slug in sorted(mapped - pages):
        problems.append(f"the fidelity map has a section for '{slug}', which is not a surface.json page.")
    for slug in sorted(pages - set(shots)):
        problems.append(f"page '{slug}' has no screenshot to compare the preview with — render one from the static HTML at the design's width and list it as \"screenshot (rendered)\" (D-59, D-61).")


def check_design(path, problems):
    try:
        with open(path, encoding=ENCODING) as fh:
            design = json.load(fh)
    except (OSError, ValueError) as error:
        fail(2, f"FAIL: cannot read {path}: {error}")
    expect = design.get("expect") if isinstance(design, dict) else None
    if not isinstance(expect, dict) or not expect:
        problems.append("design.json expects nothing — fill \"expect\" (and \"width\", \"colorScheme\") from the design source, so verify can compare the rendered app with it (D-61).")


def main():
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")  # a cp1252 console garbles the · and § in the output (D-109)
    ap = argparse.ArgumentParser(description="Check the handoff files and the design fidelity map of a Technical Design.")
    ap.add_argument("technical_design")
    ap.add_argument("--handoff", required=True)
    ap.add_argument("--pending", action="store_true",
                    help="first delivery only: a substitute or element not built marked pending passes, counted as awaiting the user")
    ap.add_argument("--surface")
    ap.add_argument("--design")
    a = ap.parse_args()
    td = within_cwd(a.technical_design, "technical design")
    folder = within_cwd(a.handoff, "handoff folder")
    if not os.path.isfile(td) or not os.path.isdir(folder):
        fail(2, "FAIL: give the Technical Design file and the handoff folder (unpacked).")
    try:
        with open(td, encoding=ENCODING) as fh:
            lines = fh.read().splitlines()
    except (OSError, ValueError) as error:
        fail(2, f"FAIL: cannot read the Technical Design {td}: {error}")
    problems = []
    shots = check_handoff_table(lines, folder, problems)
    mapped, waiting = check_fidelity_map(lines, problems, a.pending)
    for slug in sorted(set(shots) - mapped):
        problems.append(f"screenshot(s) {', '.join(shots[slug])} show page '{slug}', which has no section in the fidelity map.")
    if a.surface:
        check_surface_pages(surface_pages(within_cwd(a.surface, "surface.json")), mapped, shots, problems)
    if a.design:
        check_design(within_cwd(a.design, "design.json"), problems)
    if problems:
        print("FAIL: handoff check — " + str(len(problems)) + " problem(s):")
        for p in problems:
            print(" - " + p)
        return 1
    if waiting:
        print(f"OK (pending): every handoff file listed and read; {len(mapped)} page(s) mapped; {waiting} substitute(s) or element(s) not built await the user's answer — settle them with the design decisions, then run again without --pending.")
    else:
        print(f"OK: every handoff file listed and read; {len(mapped)} page(s) mapped, each substitute and element not built accepted with its reason.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
