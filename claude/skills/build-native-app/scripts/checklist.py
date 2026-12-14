#!/usr/bin/env python3
"""checklist.py — write, read and revise the completion checklist: the Still-to-do list of a native app kept
as one Markdown file beside the app in its v<N>/ folder, so a later session finds it (F45, D-139, D-140).

Each upload is a new file, <app_slug>-checklist-r<R>.md: the files tool deletes and overwrites nothing, so a
revision is never changed in Pivotly; a later session takes the highest revision (`latest`). Only this script
writes or reads the file.

usage:
  checklist.py new --slug <app_slug> [--folder-id <v<N>/ folder id>] [--rev <R>]
  checklist.py add <file> --who administrator|you --item "<plain words>" --check <kind>:<target> [--waits-on C-1,C-2]
  checklist.py mark <file> <ID> --done "<how it was checked>" | --drop "<why>"
  checklist.py reopen <file> <ID> --why "<the refusal>"
  checklist.py waits <file> <ID> --add C-1,C-2
  checklist.py read <file> [--slug <app_slug>] [--folder-id <v<N>/ folder id>]
  checklist.py latest --slug <app_slug> <name> ...
  checklist.py next <file> [--folder-id <v<N>/ folder id>] [--rev <R>]
  checklist.py selftest

new     Writes <app_slug>-checklist-r<R>.md (R 1 unless given) with no rows, Replaces: none, in the working
        folder; never over an existing file (exit 1). Prints the file name. Without --folder-id (no v<N>/ folder
        yet, D-144) the header's folder is none until `next --folder-id` sets it.
add     Adds one open row to the local file and prints its ID (C-<n>, one more than the highest ever used).
        A row already open with the same check (spaces folded) is not added again: its ID is printed instead;
        exit 1 when that open row has another Who or Waits on (drop it and add it again, or keep it); the
        same Waits on IDs in another order are the same (D-185).
mark    Marks an open row done or dropped with today's date (the local file only). Exit 1 for an unknown ID or
        a row that isn't open.
reopen  Opens a done row again when a save refuses what it proved (D-142): its status becomes
        "reopened <date>: <why> (was <the done status>)", which counts as open. Exit 1 for an unknown ID or a row
        that isn't done.
waits   Adds rows to an open row's Waits on, keeping its ID and the rows that wait on it (D-243); an ID it
        already waits on is not added twice. Exit 1 for an unknown ID, a row that isn't open, the row itself,
        or a row that already waits on it, directly or through others (the two would wait on each other).
read    Prints the file as JSON: slug, rev, folder_id, date, replaces, items [{id, who, item, check, waits_on,
        status}], open (the number of open rows). Exit 1 when the file isn't a checklist this script wrote.
        With --slug or --folder-id (the app's, from its manifest), exit 1 when the header names another app or
        another folder; a header folder of none is matched on the slug alone (D-194).
latest  From a folder listing's file names, prints the name of this app's highest revision, or "none". Exit 1
        when two names share that revision (a "(1)" copy is not a revision and is ignored).
next    Writes revision R+1 (or the --rev given, which must be above R: exit 2 otherwise) in the working folder: every
        row kept, Replaces: <file>, today's date, the folder id given (an amend's new v<N+1>/) or the same one. Never
        over an existing file (exit 1). Exit 1 when the file's name isn't <app_slug>-checklist-r<R>.md for the app and
        revision its header names. Prints its name.
selftest  Runs the script's own checks in a temporary folder; prints "selftest OK".

Exit 0 on success, 1 for a wrong file or row, 2 for a bad call (wrong arguments, a path outside the working
folder, a file that is missing or can't be read).
"""
import argparse
import datetime
import json
import os
import re
import sys
import tempfile

SLUG = re.compile(r"[a-z][a-z0-9_-]{0,99}")
UUID = re.compile(r"[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}")
KINDS = ("role-claim", "role-assignment", "service-account", "data-group", "folder-grant", "storage-location",
         "connection", "area", "variable", "secret", "published", "schedule", "event-rule", "acceptance",
         "confirm", "delegation", "check-run")
WHO = ("administrator", "you")
ID = re.compile(r"C-([1-9][0-9]*)")
NAME = re.compile(r"(?P<slug>[a-z][a-z0-9_-]{0,99})-checklist-r(?P<rev>[1-9][0-9]*)\.md")
HEADER = re.compile(
    r"\*\*App:\*\* `(?P<slug>[^`]+)` · \*\*Revision:\*\* (?P<rev>[1-9][0-9]*) · \*\*Folder:\*\* "
    r"(?P<folder>`[^`]+`|none) · \*\*Date:\*\* (?P<date>\d{4}-\d{2}-\d{2}) · \*\*Replaces:\*\* (?P<replaces>`[^`]+`|none)")
COLUMNS = "| ID | Who | Item | Check | Waits on | Status |"
RULE = "|---|---|---|---|---|---|"
STATUS = re.compile(r"open|(?:done|dropped|reopened) \d{4}-\d{2}-\d{2}: .+")
NOTE = ("Kept beside the app by the build-native-app skill (F45): written and read only by `checklist.py`; "
        "don't edit it by hand. Each update is a new revision; the highest one is current.")


def fail(code, message):
    print(f"FAIL: {message}", file=sys.stderr)
    sys.exit(code)


def today():
    return datetime.date.today().isoformat()


def within_cwd(path, what):
    """Resolve a command-line path; it must lie inside the folder the script runs from, else exit 2."""
    root = os.path.realpath(os.getcwd())
    real = os.path.realpath(path)
    prefix = root if root.endswith(os.sep) else root + os.sep
    if real != root and not real.startswith(prefix):
        fail(2, f"{what} {path} is outside the working folder {root} — run from the working folder "
                "(call the script by its full path) and pass paths inside it.")
    return real


def slug_arg(value):
    if not SLUG.fullmatch(value):
        raise argparse.ArgumentTypeError(f"invalid app slug {value!r}")
    return value


def uuid_arg(value):
    if not UUID.fullmatch(value):
        raise argparse.ArgumentTypeError(f"invalid folder id {value!r}: expected a UUID, the v<N>/ folder's id")
    return value.lower()


def rev_arg(value):
    if not re.fullmatch(r"[1-9][0-9]{0,5}", value):
        raise argparse.ArgumentTypeError(f"invalid revision {value!r}: a whole number from 1")
    return int(value)


def cell(text):
    """One table cell: a pipe escaped, line breaks folded to spaces."""
    return " ".join(str(text).split()).replace("|", "\\|")


def split_row(line):
    """The cells of one table row, splitting only on pipes that are not escaped."""
    if not (line.startswith("|") and line.endswith("|")):
        return None
    cells = re.split(r"(?<!\\)\|", line[1:-1])
    return [c.strip().replace("\\|", "|") for c in cells]


def parse(text, name):
    lines = text.split("\n")
    head = next((HEADER.fullmatch(x) for x in lines if x.startswith("**App:**")), None)
    if not head:
        fail(1, f"{name} has no checklist header line — not a file this script wrote.")
    try:
        start = lines.index(COLUMNS)
    except ValueError:
        fail(1, f"{name} has no checklist table.")
    if start + 1 >= len(lines) or lines[start + 1] != RULE:
        fail(1, f"{name}: the table's rule line is missing.")
    items = []
    for line in lines[start + 2:]:
        if not line.startswith("|"):
            break
        cells = split_row(line)
        if not cells or len(cells) != 6:
            fail(1, f"{name}: a row without six cells: {line}")
        iid, who, item, check, waits, status = cells
        if not ID.fullmatch(iid) or who not in WHO or not check_ok(check) or not STATUS.fullmatch(status):
            fail(1, f"{name}: a malformed row: {line}")
        waits_on = [] if waits == "—" else [w.strip() for w in waits.split(",")]
        if any(not ID.fullmatch(w) for w in waits_on):
            fail(1, f"{name}: a malformed Waits on cell: {line}")
        if status.startswith("reopened ") and not re.search(r" \(was done \d{4}-\d{2}-\d{2}: .+\)$", status):
            fail(1, f"{name}: a reopened row without the done status it replaced: {line}")
        items.append({"id": iid, "who": who, "item": item, "check": check, "waits_on": waits_on, "status": status})
    ids = [x["id"] for x in items]
    if len(set(ids)) != len(ids):
        fail(1, f"{name}: an ID is used twice.")
    replaces = head["replaces"].strip("`") if head["replaces"] != "none" else None
    folder = head["folder"].strip("`") if head["folder"] != "none" else None
    return {"slug": head["slug"], "rev": int(head["rev"]), "folder_id": folder, "date": head["date"],
            "replaces": replaces, "items": items, "open": sum(1 for x in items if is_open(x["status"]))}


def check_ok(check):
    kind, sep, target = check.partition(":")
    return bool(sep) and kind in KINDS and bool(target.strip())


def is_open(status):
    return status == "open" or status.startswith("reopened ")


def render(doc):
    replaces = f"`{doc['replaces']}`" if doc["replaces"] else "none"
    folder = f"`{doc['folder_id']}`" if doc["folder_id"] else "none"
    out = [f"# Completion checklist — {doc['slug']}", "",
           f"**App:** `{doc['slug']}` · **Revision:** {doc['rev']} · **Folder:** {folder} · "
           f"**Date:** {doc['date']} · **Replaces:** {replaces}", "", NOTE, "", COLUMNS, RULE]
    for x in doc["items"]:
        waits = ", ".join(x["waits_on"]) if x["waits_on"] else "—"
        out.append(f"| {x['id']} | {x['who']} | {cell(x['item'])} | {cell(x['check'])} | {waits} | {cell(x['status'])} |")
    open_rows = sum(1 for x in doc["items"] if is_open(x["status"]))
    out += ["", "**Nothing left.**" if open_rows == 0 else f"**Open:** {open_rows}", ""]
    return "\n".join(out)


def load(path):
    real = within_cwd(path, "checklist")
    try:
        with open(real, encoding="utf-8") as fh:
            text = fh.read().replace("\r\n", "\n")
    except (OSError, UnicodeDecodeError) as exc:
        fail(2, f"can't read {path}: {exc}")
    return real, parse(text, path)


def save(real, doc):
    with open(real, "w", encoding="utf-8", newline="\n") as fh:
        fh.write(render(doc))


def create(name, doc):
    real = within_cwd(name, "new checklist")
    try:
        with open(real, "x", encoding="utf-8", newline="\n") as fh:
            fh.write(render(doc))
    except FileExistsError:
        fail(1, f"{name} already exists — read the folder listing and take the next revision.")
    print(name)


def file_name(slug, rev):
    return f"{slug}-checklist-r{rev}.md"


def cmd_new(a):
    create(file_name(a.slug, a.rev), {"slug": a.slug, "rev": a.rev, "folder_id": a.folder_id, "date": today(),
                                      "replaces": None, "items": []})


def cmd_add(a):
    real, doc = load(a.file)
    check = " ".join(a.check.split())
    if not check_ok(check):
        fail(2, f"--check {a.check!r}: expected <kind>:<target>, kind one of {', '.join(KINDS)}")
    if not a.item.strip():
        fail(2, "--item is empty")
    waits_on = [w.strip() for w in a.waits_on.split(",")] if a.waits_on else []
    if any(not w for w in waits_on):
        fail(2, f"--waits-on {a.waits_on!r} has an empty ID")
    known = {x["id"] for x in doc["items"]}
    unknown = [w for w in waits_on if w not in known]
    if unknown:
        fail(1, f"--waits-on names unknown IDs: {', '.join(unknown)}")
    same = next((x for x in doc["items"] if is_open(x["status"]) and x["check"] == check), None)
    if same:
        if same["who"] != a.who or sorted(same["waits_on"]) != sorted(waits_on):
            fail(1, f"{same['id']} is already open for {check} with Who {same['who']} and Waits on "
                    f"{', '.join(same['waits_on']) or '—'}: drop it and add it again, or keep it.")
        print(same["id"])
        return
    top = max((int(ID.fullmatch(x["id"]).group(1)) for x in doc["items"]), default=0)
    iid = f"C-{top + 1}"
    doc["items"].append({"id": iid, "who": a.who, "item": a.item.strip(), "check": check,
                         "waits_on": waits_on, "status": "open"})
    save(real, doc)
    print(iid)


def cmd_mark(a):
    real, doc = load(a.file)
    row = next((x for x in doc["items"] if x["id"] == a.id), None)
    if not row:
        fail(1, f"no row {a.id} in {a.file}")
    if not is_open(row["status"]):
        fail(1, f"{a.id} isn't open ({row['status']})")
    how = a.done if a.done is not None else a.drop
    if not how.strip():
        fail(2, "--done / --drop needs a reason")
    row["status"] = f"{'done' if a.done is not None else 'dropped'} {today()}: {' '.join(how.split())}"
    save(real, doc)
    print(f"{a.id} {row['status']}")


def cmd_reopen(a):
    real, doc = load(a.file)
    row = next((x for x in doc["items"] if x["id"] == a.id), None)
    if not row:
        fail(1, f"no row {a.id} in {a.file}")
    if not row["status"].startswith("done "):
        fail(1, f"{a.id} isn't done ({row['status']})")
    if not a.why.strip():
        fail(2, "--why needs the refusal")
    row["status"] = f"reopened {today()}: {' '.join(a.why.split())} (was {row['status']})"
    save(real, doc)
    print(f"{a.id} {row['status']}")


def cmd_waits(a):
    real, doc = load(a.file)
    rows = {x["id"]: x for x in doc["items"]}
    row = rows.get(a.id)
    if not row:
        fail(1, f"no row {a.id} in {a.file}")
    if not is_open(row["status"]):
        fail(1, f"{a.id} isn't open ({row['status']})")
    adds = [w.strip() for w in a.add.split(",")]
    if any(not w for w in adds):
        fail(2, f"--add {a.add!r} has an empty ID")
    unknown = [w for w in adds if w not in rows]
    if unknown:
        fail(1, f"--add names unknown IDs: {', '.join(unknown)}")
    for w in adds:
        seen, todo = set(), [w]
        while todo:  # D-243: no row may end up waiting on itself.
            cur = todo.pop()
            if cur == a.id:
                fail(1, f"{a.id} can't wait on {w}: {w} already waits on {a.id}, directly or through others.")
            if cur not in seen:
                seen.add(cur)
                todo += rows[cur]["waits_on"] if cur in rows else []
    row["waits_on"] += [w for w in dict.fromkeys(adds) if w not in row["waits_on"]]
    save(real, doc)
    print(f"{a.id} waits on {', '.join(row['waits_on'])}")


def cmd_read(a):
    _, doc = load(a.file)
    # D-194: the file must name the app and folder the manifest gives; a file in the folder can't vouch for itself.
    if a.slug and doc["slug"] != a.slug:
        fail(1, f"{a.file} names another app ({doc['slug']}), not {a.slug}: don't use it; ask the user.")
    if a.folder_id and doc["folder_id"] and doc["folder_id"] != a.folder_id:
        fail(1, f"{a.file} names another folder ({doc['folder_id']}), not {a.folder_id}: don't use it; ask the user.")
    print(json.dumps(doc, indent=1))


def cmd_latest(a):
    found = {}
    for name in a.names:
        m = NAME.fullmatch(os.path.basename(name))
        if m and m["slug"] == a.slug:
            found.setdefault(int(m["rev"]), []).append(name)
    if not found:
        print("none")
        return
    top = max(found)
    if len(found[top]) > 1:
        fail(1, f"two files share revision {top}: {', '.join(found[top])} — ask which is current.")
    print(found[top][0])


def cmd_next(a):
    _, doc = load(a.file)
    m = NAME.fullmatch(os.path.basename(a.file))
    if not m or m["slug"] != doc["slug"] or int(m["rev"]) != doc["rev"]:
        fail(1, f"{a.file}: the name doesn't match its header ({file_name(doc['slug'], doc['rev'])}) — take the "
                "file `latest` names.")
    doc["replaces"] = os.path.basename(a.file)
    rev = doc["rev"] + 1
    if a.rev is not None:
        if a.rev <= doc["rev"]:
            fail(2, f"--rev {a.rev}: must be above the file's revision {doc['rev']}")
        rev = a.rev
    doc["rev"] = rev
    doc["date"] = today()
    if a.folder_id:
        doc["folder_id"] = a.folder_id
    create(file_name(doc["slug"], doc["rev"]), doc)


def cmd_selftest(_a):
    here = os.getcwd()
    me = os.path.realpath(__file__)
    folder = "1b4e28ba-2fa1-11d2-883f-0016d3cca427"
    with tempfile.TemporaryDirectory() as tmp:
        os.chdir(tmp)
        try:
            run = lambda *args: main_args([*args])  # noqa: E731
            run("new", "--slug", "app-x", "--folder-id", folder)
            first = run("add", "app-x-checklist-r1.md", "--who", "administrator", "--item", "Role A | with pipe",
                        "--check", "role-claim:app-x-users app.view")
            assert first == "C-1", first
            assert run("add", "app-x-checklist-r1.md", "--who", "administrator", "--item", "again",
                       "--check", "role-claim:app-x-users app.view") == "C-1"
            assert run("add", "app-x-checklist-r1.md", "--who", "you", "--item", "Nightly run",
                       "--check", "schedule:app-x-nightly", "--waits-on", "C-1") == "C-2"
            run("mark", "app-x-checklist-r1.md", "C-1", "--done", "role claims read")
            doc = json.loads(run("read", "app-x-checklist-r1.md"))
            assert doc["open"] == 1 and doc["items"][0]["item"] == "Role A | with pipe", doc
            assert doc["items"][1]["waits_on"] == ["C-1"], doc
            assert run("next", "app-x-checklist-r1.md") == "app-x-checklist-r2.md"
            doc2 = json.loads(run("read", "app-x-checklist-r2.md"))
            assert doc2["rev"] == 2 and doc2["replaces"] == "app-x-checklist-r1.md" and len(doc2["items"]) == 2
            run("mark", "app-x-checklist-r2.md", "C-2", "--drop", "no longer needed")
            assert run("add", "app-x-checklist-r2.md", "--who", "you", "--item", "Other",
                       "--check", "confirm:other") == "C-3"
            with open("app-x-checklist-r2.md", encoding="utf-8") as fh:
                assert "**Open:** 1" in fh.read()
            run("mark", "app-x-checklist-r2.md", "C-3", "--done", "user, said so")
            with open("app-x-checklist-r2.md", encoding="utf-8") as fh:
                assert "**Nothing left.**" in fh.read()
            assert run("latest", "--slug", "app-x", "app-x-checklist-r1.md", "app-x-checklist-r2.md",
                       "app-x-checklist-r2 (1).md", "app-y-checklist-r9.md") == "app-x-checklist-r2.md"
            assert run("latest", "--slug", "app-z", "app-x-checklist-r2.md") == "none"
            for bad in (["latest", "--slug", "app-x", "app-x-checklist-r2.md", "sub/app-x-checklist-r2.md"],
                        ["mark", "app-x-checklist-r2.md", "C-1", "--done", "twice"],
                        ["mark", "app-x-checklist-r2.md", "C-9", "--done", "x"],
                        ["next", "app-x-checklist-r1.md"]):
                assert exit_code(bad) == 1, bad
            for bad in (["add", "app-x-checklist-r2.md", "--who", "you", "--item", "x", "--check", "nokind:x"],
                        ["read", os.path.join("..", "outside.md")],
                        ["new", "--slug", "App", "--folder-id", folder]):
                assert exit_code(bad) == 2, bad
            with open("broken.md", "w", encoding="utf-8") as fh:
                fh.write("# not a checklist\n")
            assert exit_code(["read", "broken.md"]) == 1
            # D-144: no folder yet, then set by next.
            run("new", "--slug", "app-n")
            assert json.loads(run("read", "app-n-checklist-r1.md"))["folder_id"] is None
            assert exit_code(["new", "--slug", "app-n"]) == 1
            assert run("next", "app-n-checklist-r1.md", "--folder-id", folder.upper()) == "app-n-checklist-r2.md"
            assert json.loads(run("read", "app-n-checklist-r2.md"))["folder_id"] == folder
            # D-222: next --rev numbers the file above both, and must be above the file's own revision.
            run("new", "--slug", "app-r")
            assert run("next", "app-r-checklist-r1.md", "--rev", "4") == "app-r-checklist-r4.md"
            assert json.loads(run("read", "app-r-checklist-r4.md"))["replaces"] == "app-r-checklist-r1.md"
            assert exit_code(["next", "app-r-checklist-r4.md", "--rev", "4"]) == 2
            # D-194: the header must name the app and folder given; a folder of none is matched on the slug alone.
            other = "00000000-0000-4000-8000-000000000001"
            assert json.loads(run("read", "app-x-checklist-r2.md", "--slug", "app-x", "--folder-id", folder))["rev"] == 2
            assert exit_code(["read", "app-x-checklist-r2.md", "--slug", "app-y"]) == 1
            assert exit_code(["read", "app-x-checklist-r2.md", "--slug", "app-x", "--folder-id", other]) == 1
            assert json.loads(run("read", "app-n-checklist-r1.md", "--slug", "app-n", "--folder-id", other))["rev"] == 1
            # D-163: spaces folded; a duplicate with other fields refused; pipes in Check and Status.
            n = "app-n-checklist-r2.md"
            assert run("add", n, "--who", "administrator", "--item", "acct", "--check", "service-account:svc  a") == "C-1"
            assert run("add", n, "--who", "administrator", "--item", "acct", "--check", "service-account:svc a") == "C-1"
            assert exit_code(["add", n, "--who", "you", "--item", "acct", "--check", "service-account:svc a"]) == 1
            assert run("add", n, "--who", "administrator", "--item", "deleg", "--check", "delegation:me|svc a",
                       "--waits-on", "C-1") == "C-2"
            run("mark", n, "C-1", "--done", "save as svc | passed")
            # D-142: reopen a done row; it counts as open again.
            assert exit_code(["reopen", n, "C-2", "--why", "x"]) == 1
            run("reopen", n, "C-1", "--why", "RUN_AS_INVALID")
            doc3 = json.loads(run("read", n))
            assert doc3["open"] == 2 and doc3["items"][0]["status"].startswith("reopened "), doc3
            assert doc3["items"][1]["check"] == "delegation:me|svc a", doc3
            run("mark", n, "C-1", "--done", "save passed")
            # D-185: the same Waits on IDs in another order are the same row.
            assert run("add", n, "--who", "you", "--item", "order", "--check", "confirm:order", "--waits-on", "C-1,C-2") == "C-3"
            assert run("add", n, "--who", "you", "--item", "order", "--check", "confirm:order", "--waits-on", "C-2, C-1") == "C-3"
            for bad in (["add", n, "--who", "you", "--item", "x", "--check", "confirm:y", "--waits-on", "C-1,"],
                        ["add", n, "--who", "you", "--item", "x", "--check", "confirm:y", "--waits-on", "C-9"],
                        ["read", "missing.md"]):
                assert exit_code(bad) == (1 if "C-9" in bad else 2), bad
            # D-243: waits adds to an open row's Waits on, keeping every ID; no self-wait, no cycle.
            w = "app-w-checklist-r1.md"
            run("new", "--slug", "app-w")
            run("add", w, "--who", "you", "--item", "test", "--check", "acceptance:sync")
            run("add", w, "--who", "you", "--item", "publish", "--check", "published:sync", "--waits-on", "C-1")
            run("add", w, "--who", "administrator", "--item", "codes", "--check", "confirm:codes")
            assert run("waits", w, "C-1", "--add", "C-3") == "C-1 waits on C-3"
            assert run("waits", w, "C-1", "--add", "C-3,C-3") == "C-1 waits on C-3"
            doc4 = json.loads(run("read", w))
            assert [x["waits_on"] for x in doc4["items"]] == [["C-3"], ["C-1"], []], doc4
            for bad in (["waits", w, "C-9", "--add", "C-3"], ["waits", w, "C-1", "--add", "C-9"],
                        ["waits", w, "C-1", "--add", "C-1"], ["waits", w, "C-3", "--add", "C-2"]):
                assert exit_code(bad) == 1, bad
            assert exit_code(["waits", w, "C-1", "--add", "C-3,"]) == 2
            run("mark", w, "C-3", "--done", "user, said so")
            assert exit_code(["waits", w, "C-3", "--add", "C-2"]) == 1
            # D-237: a script's test run is a check-run row.
            assert run("add", w, "--who", "you", "--item", "run", "--check", "check-run:sync",
                       "--waits-on", "C-3") == "C-4"
            # CRLF input reads; a non-UTF-8 file is exit 2; a renamed copy is refused by next.
            with open(n, encoding="utf-8") as fh:
                body = fh.read()
            with open("app-n-checklist-r3.md", "w", encoding="utf-8", newline="\r\n") as fh:
                fh.write(body)
            assert json.loads(run("read", "app-n-checklist-r3.md"))["rev"] == 2
            assert exit_code(["next", "app-n-checklist-r3.md"]) == 1
            with open("latin.md", "wb") as fh:
                fh.write(b"\xff\xfe not utf-8")
            assert exit_code(["read", "latin.md"]) == 2
        finally:
            os.chdir(here)
    print(f"selftest OK ({os.path.basename(me)})")


def exit_code(args):
    try:
        main_args(args, quiet=True)
    except SystemExit as exc:
        return exc.code
    return 0


def main_args(args, quiet=False):
    """Runs one command in this process and returns what it printed (for selftest)."""
    import contextlib
    import io
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err if quiet else sys.stderr):
        dispatch(parser().parse_args(args))
    return out.getvalue().strip()


def parser():
    ap = argparse.ArgumentParser(prog="checklist.py", description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("new")
    p.add_argument("--slug", required=True, type=slug_arg)
    p.add_argument("--folder-id", type=uuid_arg)
    p.add_argument("--rev", type=rev_arg, default=1, metavar="R")
    p = sub.add_parser("add")
    p.add_argument("file")
    p.add_argument("--who", required=True, choices=WHO)
    p.add_argument("--item", required=True)
    p.add_argument("--check", required=True)
    p.add_argument("--waits-on")
    p = sub.add_parser("mark")
    p.add_argument("file")
    p.add_argument("id")
    g = p.add_mutually_exclusive_group(required=True)
    g.add_argument("--done")
    g.add_argument("--drop")
    p = sub.add_parser("reopen")
    p.add_argument("file")
    p.add_argument("id")
    p.add_argument("--why", required=True)
    p = sub.add_parser("waits")
    p.add_argument("file")
    p.add_argument("id")
    p.add_argument("--add", required=True)
    p = sub.add_parser("read")
    p.add_argument("file")
    p.add_argument("--slug", type=slug_arg)
    p.add_argument("--folder-id", type=uuid_arg)
    p = sub.add_parser("latest")
    p.add_argument("--slug", required=True, type=slug_arg)
    p.add_argument("names", nargs="+")
    p = sub.add_parser("next")
    p.add_argument("file")
    p.add_argument("--folder-id", type=uuid_arg)
    p.add_argument("--rev", type=rev_arg, metavar="R")
    sub.add_parser("selftest")
    return ap


def dispatch(a):
    {"new": cmd_new, "add": cmd_add, "mark": cmd_mark, "reopen": cmd_reopen, "waits": cmd_waits, "read": cmd_read,
     "latest": cmd_latest, "next": cmd_next, "selftest": cmd_selftest}[a.cmd](a)


def main():
    # A console that can't show a character (cp1252 on Windows) gets an escape, never a crash.
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(errors="backslashreplace")
    dispatch(parser().parse_args())


if __name__ == "__main__":
    main()
