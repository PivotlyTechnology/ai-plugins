#!/usr/bin/env python3
"""kit.py — pack, verify and unpack the app kit: one zip holding an app's design set, source and manifests,
or, for an app made from a supplied index.html, its intake record and manifests (the record kit).

The kit carries an app to a later session: packed at the end of a build and kept beside the app's
index.html in its v<N>/ folder, then verified and restored at the start of an amend (D-06, D-42). An app
without a design set or source (index.html mode, F26, F28) gets a record kit instead (D-91).

usage:
  kit.py pack <docset> --src <app folder> --slug <app_slug> --folder-id <v<N>/ folder id>
  kit.py pack-record <00_INTAKE_RECORD.md> --slug <app_slug> --folder-id <v<N>/ folder id>
  kit.py verify <kit.zip> --folder-id <live runtime_package.path>
  kit.py unpack <kit.zip> --into <dir> [--folder-id <live runtime_package.path>]

pack    Checks the design set in <docset> as check_docset.py does (the 11-document set, and pivotly-open-issues.md; the
        snapshots 03, 05 and 06 are never part of it) and refuses an incomplete one, naming what is
        missing. Then writes <app_slug>-kit.zip (deflate) in the working folder, never over an existing file:
          design/<file>       the 11 documents, a port's 00_SOURCE_ANALYSIS.md when present, and
                              pivotly-open-issues.md (nothing else from <docset>)
          src/<path>          everything under <app folder> (the folder holding package.json, not
                              <app folder>/src) except folders named node_modules, dist or .git at any
                              depth, secret files (.env, .env.local, .env.*.local, .npmrc, *.pem, *.key)
                              and symbolic links; the env files .env.<environment> travel (D-114: they hold
                              no secret); the app folder's own manifests/ travels here
          manifests/<path>    the working folder's manifests/ folder, when there is one (same exclusions)
          kit-manifest.json   {"kit_version": 1, "kind": "app", "app_slug", "folder_id", "built_at" (UTC,
                               ISO 8601), "files": [{"path", "size", "sha256"}], "decks": [{"path",
                               "deck_format"}], "environments": [{"name", "home", "complete", "missing"}]},
                               "decks" is [] for a new kit (deck_format "pptx" or "markdown" is only for a legacy kit's 03/06); environments: one per .env.<environment>
                               file of the app folder, the home one first (home: the environment
                               src/pivotly/environments.json names, else development); complete when its API base and
                               app slug are set, and its data tenant when src/pivotly/surface.json lists a
                               multi-tenant domain; missing names what an incomplete one lacks (D-114)
        Prints the kit's path, its size in bytes, its SHA-256 and its environments.
pack-record  For index.html mode (D-91). Refuses a record not named 00_INTAKE_RECORD.md, an empty one, and
        one that does not name the folder id (its "Version folder" line). Then writes <app_slug>-kit.zip in the
        working folder, never over an existing file:
          record/00_INTAKE_RECORD.md   the intake record
          manifests/<path>             the working folder's manifests/ folder, when there is one
          kit-manifest.json            as above, with "kind": "record" and "decks": []
        Prints the kit's path, its size in bytes and its SHA-256.
verify  Checks that the zip opens; that kit-manifest.json exists and is well formed; that every listed file
        is in the zip with the listed size and SHA-256 and no other file is; that no entry is absolute,
        holds "..", or is a link; that design/ holds the 11 documents (and a port's 00_SOURCE_ANALYSIS.md) and the tracker
        (a legacy kit's 03, 05 and 06, at most one each, are accepted too, D-229)
        (an app kit; a kit-manifest.json without "kind" is one) or that the kit holds only record/00_INTAKE_RECORD.md
        and manifests/ (a record kit); and that folder_id equals --folder-id (case-insensitive). Reports every
        problem; on success prints KIT OK or RECORD KIT OK, with an app kit's environments when it lists them.
unpack  Runs verify's checks (the folder id too, when --folder-id is given), then restores the kit into
        <dir>, which must be new or empty:
          <dir>/design/       the design set: the <docset> for check_docset.py, check_delta.py, issues.py
          <dir>/<app_slug>/   the app folder (<dir>/<app_slug>-app/ when the slug is design or manifests);
                              node_modules/ is not in the kit: run npm ci there before a build
          <dir>/manifests/    the working folder's manifests/, when the kit has one
          <dir>/00_INTAKE_RECORD.md   a record kit's intake record (with <dir>/manifests/)
        Prints what was restored and where.

Run it from the working folder, calling it by its full path (python3 <skill>/scripts/kit.py ...); every path
argument must lie inside that folder (F27). Exit codes: 0 ok; 1 a check failed (incomplete design set, kit
already exists, a problem in the kit, <dir> not empty, a record that does not name the folder id); 2 bad usage (a bad slug or folder id, a missing file
or folder, a path outside the working folder). Stdlib only; no network.
"""
import argparse
import datetime
import hashlib
import importlib.util
import json
import os
import re
import stat
import sys
import zipfile
import zlib

KIT_VERSION = 1
MANIFEST = "kit-manifest.json"
SLUG = re.compile(r"[a-z][a-z0-9_-]{0,99}")
UUID = re.compile(r"[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}")
SHA256 = re.compile(r"[0-9a-f]{64}")
DRIVE = re.compile(r"[A-Za-z]:")
SKIP_NAMES = frozenset({"node_modules", "dist", ".git"})
SECRET_SUFFIXES = (".pem", ".key")


ENV_FILE = re.compile(r"\.env\.([a-z][a-z0-9-]{0,30})")  # an environment's env file (D-114)
ENV_NAME = re.compile(r"[a-z][a-z0-9-]{0,30}")
DEFAULT_HOME = "development"  # the home environment of an app without src/pivotly/environments.json (D-115)
REQUIRED_ENV_KEYS = ("VITE_PIVOTLY_API_BASE", "VITE_PIVOTLY_APP_SLUG")
DATA_TENANT_KEY = "VITE_PIVOTLY_DATA_TENANT_ID"


def is_env_file(name):
    """An environment's env file, .env.<environment>: packed, since it holds no secret (D-114)."""
    m = ENV_FILE.fullmatch(name)
    return bool(m) and m.group(1) != "local"


def is_secret(name):
    """A file that may hold a credential: never packed."""
    if is_env_file(name):
        return False
    return name.startswith(".env") or name == ".npmrc" or name.endswith(SECRET_SUFFIXES)


def unquote(raw):
    """A value as dotenv reads it: a quoted value up to its closing quote, else up to a ' #' comment."""
    if raw[:1] in ("'", '"'):
        end = raw.find(raw[0], 1)
        if end > 0:
            return raw[1:end]
    comment = re.search(r"\s#", raw)
    return raw[:comment.start()].rstrip() if comment else raw


def env_values(path):
    """{KEY: value} of one env file, read as scripts/envs.mjs reads it (KEY=value, optional quotes, ' #' comments)."""
    values = {}
    with open(path, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            text = line.strip()
            if not text or text.startswith("#") or "=" not in text:
                continue
            key, value = text.split("=", 1)
            values[key.strip()] = unquote(value.strip())
    return values


def home_environment(src):
    """The home environment's name from src/pivotly/environments.json, DEFAULT_HOME without a valid one (D-115)."""
    try:
        with open(os.path.join(src, "src", "pivotly", "environments.json"), encoding="utf-8") as fh:
            home = json.load(fh).get("home")
    except (OSError, ValueError, AttributeError):
        return DEFAULT_HOME
    return home if isinstance(home, str) and ENV_NAME.fullmatch(home) and home != "local" else DEFAULT_HOME


def environments(src):
    """[{"name", "home", "complete", "missing"}] for the app folder's env files, the home one first (D-114, D-115)."""
    try:
        with open(os.path.join(src, "src", "pivotly", "surface.json"), encoding="utf-8") as fh:
            multi = json.load(fh).get("multi_tenant_domains") or []
    except (OSError, ValueError, AttributeError):
        multi = []
    home = home_environment(src)
    names = sorted((ENV_FILE.fullmatch(n).group(1) for n in os.listdir(src) if is_env_file(n)),
                   key=lambda n: (n != home, n))
    found = []
    for name in names:
        values = env_values(os.path.join(src, f".env.{name}"))
        missing = [k for k in REQUIRED_ENV_KEYS if not values.get(k)]
        if multi and not values.get(DATA_TENANT_KEY):
            missing.append(DATA_TENANT_KEY)
        found.append({"name": name, "home": name == home, "complete": not missing, "missing": missing})
    return found


def environment_lines(envs):
    """How the environments are shown to the user."""
    if not envs:
        return ["  environments: none (an app built before D-114: one environment only, from its LLD-2 values)"]

    def shown(e):
        name = f"{e['name']} (home)" if e.get("home") else e["name"]
        if e["complete"]:
            return f"{name} complete"
        return f"{name} incomplete: lacks {', '.join(e['missing'])}"
    return ["  environments: " + ", ".join(shown(e) for e in envs)]
APP_AREAS = ("design", "src", "manifests")  # an app kit's top-level folders
AREAS = APP_AREAS + ("record",)  # every top-level folder a kit may hold
KINDS = ("app", "record")  # kit-manifest.json "kind"; a manifest without it is an app kit
RECORD_FILE = "00_INTAKE_RECORD.md"  # the intake record a record kit holds (F26, D-91)
RECORD_PREFIX = "record/"
DESIGN_PREFIX = "design/"  # where the design set sits inside the kit
FOLDER_ID_OPT = "--folder-id"  # the option every command takes the folder id with
RESERVED_APP_FOLDERS = frozenset({"design", "manifests"})
DECK_FORMATS = {".pptx": "pptx", ".md": "markdown"}
CHUNK = 1 << 20
READ_ERRORS = (zipfile.BadZipFile, zlib.error, OSError, EOFError, NotImplementedError)


def fail(code, message):
    print(f"FAIL: {message}", file=sys.stderr)
    sys.exit(code)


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


def slug_arg(value):
    if not SLUG.fullmatch(value):
        raise argparse.ArgumentTypeError(f"invalid app slug {value!r}: lowercase letter first, then up to 99 "
                                         "lowercase letters, digits, '_' or '-'")
    return value


def uuid_arg(value):
    if not UUID.fullmatch(value):
        raise argparse.ArgumentTypeError(f"invalid folder id {value!r}: expected a UUID "
                                         "(8-4-4-4-12 hex digits), the v<N>/ folder's id")
    return value.lower()


def load_docset_checker():
    """check_docset.py, shipped beside this script: its SPEC, check_entry and check_tracker define the set."""
    path = os.path.join(os.path.dirname(os.path.realpath(__file__)), "check_docset.py")
    if not os.path.isfile(path):
        fail(2, f"check_docset.py not found beside this script ({path}) — the skill's scripts/ folder is "
                "incomplete.")
    sys.dont_write_bytecode = True  # never leave __pycache__ in the skill's folder
    spec = importlib.util.spec_from_file_location("check_docset", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def deck_format(path):
    return DECK_FORMATS.get(os.path.splitext(path)[1].lower())


# ---- pack ----------------------------------------------------------------------------------------

def design_files(docset):
    """([(arcname, path)], decks) of the design set, checked as check_docset.py does; exit 1 if incomplete."""
    checker = load_docset_checker()
    errors, entries, decks = [], [], []
    extra = [checker.SOURCE_ANALYSIS] if checker.has_source_analysis(docset) else []
    for num, ext, label in extra + checker.SPEC:
        error, path, note = checker.check_entry(docset, num, ext, label)
        if error:
            errors.append(error)
            continue
        if note:
            print("NOTE: " + note, file=sys.stderr)
        entries.append((DESIGN_PREFIX + os.path.basename(path), path))
    error, path = checker.check_tracker(docset)
    if error:
        errors.append(error)
    else:
        entries.append((DESIGN_PREFIX + checker.TRACKER, path))
    if errors:
        print("DOCSET INCOMPLETE — the kit was not written. Complete the design set first:",
              file=sys.stderr)
        for e in errors:
            print("  - " + e, file=sys.stderr)
        sys.exit(1)
    return entries, decks


def keep_dir(here, name, skipped):
    path = os.path.join(here, name)
    if name in SKIP_NAMES or os.path.islink(path):
        skipped.append(path + os.sep)
        return False
    return True


def keep_file(path, name, skipped):
    if name in SKIP_NAMES or is_secret(name) or os.path.islink(path) or not os.path.isfile(path):
        skipped.append(path)
        return False
    return True


def tree_files(top, area, skipped):
    """[(arcname, path)] of the files under top, left out: SKIP_NAMES folders, secret files, links."""
    found = []
    for here, dirs, names in os.walk(top):
        dirs[:] = sorted(d for d in dirs if keep_dir(here, d, skipped))
        for name in sorted(names):
            path = os.path.join(here, name)
            if keep_file(path, name, skipped):
                found.append((area + "/" + os.path.relpath(path, top).replace(os.sep, "/"), path))
    return found


def add_file(zf, arcname, path):
    """Write one file into the kit and return its manifest entry, hashed from the bytes written."""
    with open(path, "rb") as fh:
        data = fh.read()
    info = zipfile.ZipInfo.from_file(path, arcname, strict_timestamps=False)
    info.compress_type = zipfile.ZIP_DEFLATED
    zf.writestr(info, data)
    return {"path": arcname, "size": len(data), "sha256": hashlib.sha256(data).hexdigest()}


def write_kit(out, entries, manifest):
    """Write the zip (never over an existing file); a partly written kit is removed."""
    try:
        with open(out, "xb") as fh, zipfile.ZipFile(fh, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            manifest["files"] = [add_file(zf, arcname, path) for arcname, path in entries]
            zf.writestr(MANIFEST, json.dumps(manifest, indent=2) + "\n")
    except FileExistsError:
        fail(1, f"{out} already exists — a kit is never overwritten: move or rename it, then pack again.")
    except OSError as error:
        if os.path.exists(out):
            os.remove(out)
        fail(1, f"could not write {out}: {error}")


def sha256_file(path):
    digest = hashlib.sha256()
    with open(path, "rb") as fh:
        for block in iter(lambda: fh.read(CHUNK), b""):
            digest.update(block)
    return digest.hexdigest()


def pack_inputs(a):
    """(root, docset, src) resolved and checked; exit 2 on a missing or wrong folder."""
    root = os.path.realpath(os.getcwd())
    docset = within_cwd(a.docset, "docset")
    src = within_cwd(a.src, "--src")
    if not os.path.isdir(docset):
        fail(2, f"not a directory: {docset}")
    if not os.path.isdir(src):
        fail(2, f"--src is not a directory: {src}")
    if src == root:
        fail(2, "--src is the working folder itself — pass the app folder (the scaffold copy inside it).")
    if not os.path.isfile(os.path.join(src, "package.json")):
        fail(2, f"--src {a.src} has no package.json — pass the app folder (the scaffold copy), "
                "not <app folder>/src.")
    return root, docset, src


def cmd_pack(a):
    root, docset, src = pack_inputs(a)
    out = os.path.join(root, f"{a.slug}-kit.zip")
    if os.path.lexists(out):
        fail(1, f"{out} already exists — a kit is never overwritten: move or rename it, then pack again.")
    entries, decks = design_files(docset)
    skipped = []
    entries += tree_files(src, "src", skipped)
    manifests = os.path.join(root, "manifests")
    if os.path.isdir(manifests) and not os.path.islink(manifests):
        entries += tree_files(manifests, "manifests", skipped)
    built_at = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    envs = environments(src)
    manifest = {"kit_version": KIT_VERSION, "kind": "app", "app_slug": a.slug, "folder_id": a.folder_id,
                "built_at": built_at, "files": [], "decks": decks, "environments": envs}
    write_kit(out, entries, manifest)
    counts = {area: sum(1 for arcname, _ in entries if arcname.startswith(area + "/")) for area in APP_AREAS}
    print(f"KIT WRITTEN — {out}")
    print(f"  size: {os.path.getsize(out)} bytes")
    print(f"  sha256: {sha256_file(out)}")
    print(f"  app_slug: {a.slug} · folder_id: {a.folder_id} · built_at: {built_at}")
    print("  files: " + ", ".join(f"{counts[area]} {area}/" for area in APP_AREAS))
    if decks:
        print("  decks: " + ", ".join(f"{d['path']} ({d['deck_format']})" for d in decks))
    for line in environment_lines(envs):
        print(line)
    for path in skipped:
        tail = "/" if path.endswith(os.sep) else ""
        print(f"  left out: {os.path.relpath(path, root)}{tail}")


def record_input(a):
    """The intake record's path, checked: its name, not empty, and naming the folder id; exit 1 or 2 otherwise."""
    record = within_cwd(a.record, "record")
    if not os.path.isfile(record):
        fail(2, f"not a file: {a.record}")
    if os.path.basename(record) != RECORD_FILE:
        fail(2, f"{a.record} is not the intake record — pass {RECORD_FILE} (F26).")
    if os.path.getsize(record) == 0:
        fail(1, f"{a.record} is empty.")
    with open(record, encoding="utf-8", errors="replace") as fh:
        text = fh.read().lower()
    if a.folder_id not in text:
        fail(1, f"{a.record} does not name the folder id {a.folder_id} — record its \"Version folder\" line in "
                "\"2. Storage and folders\" first, then pack again (F16, D-91).")
    return record


def cmd_pack_record(a):
    root = os.path.realpath(os.getcwd())
    record = record_input(a)
    out = os.path.join(root, f"{a.slug}-kit.zip")
    if os.path.lexists(out):
        fail(1, f"{out} already exists — a kit is never overwritten: move or rename it, then pack again.")
    skipped = []
    entries = [(RECORD_PREFIX + RECORD_FILE, record)]
    manifests = os.path.join(root, "manifests")
    if os.path.isdir(manifests) and not os.path.islink(manifests):
        entries += tree_files(manifests, "manifests", skipped)
    built_at = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    manifest = {"kit_version": KIT_VERSION, "kind": "record", "app_slug": a.slug, "folder_id": a.folder_id,
                "built_at": built_at, "files": [], "decks": []}
    write_kit(out, entries, manifest)
    print(f"RECORD KIT WRITTEN — {out}")
    print(f"  size: {os.path.getsize(out)} bytes")
    print(f"  sha256: {sha256_file(out)}")
    print(f"  app_slug: {a.slug} · folder_id: {a.folder_id} · built_at: {built_at}")
    print(f"  files: 1 record/, {len(entries) - 1} manifests/")
    for path in skipped:
        tail = "/" if path.endswith(os.sep) else ""
        print(f"  left out: {os.path.relpath(path, root)}{tail}")


# ---- verify --------------------------------------------------------------------------------------

def unsafe_name(name):
    """An absolute path, a drive letter or a '..' part: the entry could be written outside its folder."""
    parts = name.replace("\\", "/").split("/")
    return name.startswith(("/", "\\")) or bool(DRIVE.match(name)) or ".." in parts


def entry_problems(infos):
    """Problems with the zip's entries themselves: unsafe names, links, duplicates."""
    problems, seen = [], set()
    for info in infos:
        name = info.filename
        if unsafe_name(name):
            problems.append(f"unsafe entry name (absolute or '..'): {name}")
        if stat.S_ISLNK(info.external_attr >> 16):
            problems.append(f"entry is a symbolic link: {name}")
        if name in seen:
            problems.append(f"entry appears twice: {name}")
        seen.add(name)
    return problems


def read_manifest(zf, names):
    """(manifest, problems): the parsed kit-manifest.json, or None with the reason."""
    if MANIFEST not in names:
        return None, [f"{MANIFEST} is missing"]
    try:
        manifest = json.loads(zf.read(MANIFEST).decode("utf-8"))
    except (ValueError, *READ_ERRORS) as error:
        return None, [f"{MANIFEST} cannot be read: {error}"]
    if not isinstance(manifest, dict):
        return None, [f"{MANIFEST} is not a JSON object"]
    return manifest, []


def is_text(value, pattern=None):
    return isinstance(value, str) and (pattern is None or bool(pattern.fullmatch(value)))


def header_problems(m):
    """Problems with the manifest's top-level fields."""
    checks = (
        (type(m.get("kit_version")) is int and m["kit_version"] == KIT_VERSION,
         f"kit_version is {m.get('kit_version')!r}, expected {KIT_VERSION}"),
        (m.get("kind", "app") in KINDS, f"kind is {m.get('kind')!r}, expected 'app' or 'record'"),
        (is_text(m.get("app_slug"), SLUG), f"app_slug is not a valid slug: {m.get('app_slug')!r}"),
        (is_text(m.get("folder_id"), UUID), f"folder_id is not a UUID: {m.get('folder_id')!r}"),
        (is_text(m.get("built_at")), f"built_at is missing or not text: {m.get('built_at')!r}"),
        (isinstance(m.get("files"), list), "files is missing or not a list"),
        (isinstance(m.get("decks"), list), "decks is missing or not a list"),
        (isinstance(m.get("environments", []), list), "environments is not a list"),
    )
    return [message for ok, message in checks if not ok]


def listed_entry_problem(entry):
    """Why one entry of the manifest's files list is malformed, or None."""
    if not isinstance(entry, dict) or not is_text(entry.get("path")):
        return f"files: malformed entry {entry!r}"
    path = entry["path"]
    if unsafe_name(path) or path.split("/", 1)[0] not in AREAS or "/" not in path:
        return f"files: path outside design/, src/, manifests/ or record/: {path}"
    size = entry.get("size")
    if isinstance(size, bool) or not isinstance(size, int) or size < 0:
        return f"files: bad size for {path}: {size!r}"
    if not is_text(entry.get("sha256"), SHA256):
        return f"files: bad sha256 for {path}: {entry.get('sha256')!r}"
    return None


def entry_digest(zf, info):
    """(size, sha256) of one entry's bytes, read in chunks."""
    digest = hashlib.sha256()
    size = 0
    with zf.open(info) as fh:
        for block in iter(lambda: fh.read(CHUNK), b""):
            digest.update(block)
            size += len(block)
    return size, digest.hexdigest()


def content_problem(zf, info, entry):
    """Why one listed file's bytes differ from the manifest, or None."""
    path = entry["path"]
    if info.file_size != entry["size"]:
        return f"size mismatch for {path}: zip has {info.file_size} bytes, manifest lists {entry['size']}"
    try:
        size, sha = entry_digest(zf, info)
    except READ_ERRORS as error:
        return f"{path} cannot be read: {error}"
    if size != entry["size"]:
        return f"size mismatch for {path}: read {size} bytes, manifest lists {entry['size']}"
    if sha != entry["sha256"]:
        return f"SHA-256 mismatch for {path} (changed after packing)"
    return None


def file_problems(zf, files, infos):
    """Problems between the manifest's files list and the zip's files; returns (problems, listed paths)."""
    by_name = {info.filename: info for info in infos if not info.is_dir()}
    problems, listed = [], set()
    for entry in files:
        problem = listed_entry_problem(entry)
        if problem is None and entry["path"] in listed:
            problem = f"files: listed twice: {entry['path']}"
        if problem is None and entry["path"] not in by_name:
            problem = f"listed file missing from the zip: {entry['path']}"
        if problem is None:
            listed.add(entry["path"])
            problem = content_problem(zf, by_name[entry["path"]], entry)
        if problem:
            problems.append(problem)
    unlisted = sorted(set(by_name) - listed - {MANIFEST})
    problems += [f"file in the zip but not in {MANIFEST}: {name}" for name in unlisted]
    return problems, listed


def design_problems(listed):
    """design/ must hold exactly one file per document of the set, at most one each of a legacy kit's 03, 05 and 06 (D-229), and the tracker."""
    checker = load_docset_checker()
    names = [p[len(DESIGN_PREFIX):] for p in listed if p.startswith(DESIGN_PREFIX)]
    problems = []
    for num, ext, label in checker.SPEC:
        hits = [n for n in names if n.startswith(num + "_") and "/" not in n and n.endswith("." + ext)]
        if len(hits) != 1:
            problems.append(f"design set: {num} ({label}) — expected one document, found {len(hits)}")
    legacy = 0
    for n in checker.RETIRED:
        allowed = (".md",) if n == "05" else tuple(DECK_FORMATS)
        hits = [x for x in names if x.startswith(n + "_") and "/" not in x and x.endswith(allowed)]
        legacy += len(hits)
        if len(hits) > 1:
            problems.append(f"design set: {n} (older set) — expected at most one document, found {len(hits)}")
    if checker.TRACKER not in names:
        problems.append(f"design set: {checker.TRACKER} is missing")
    analysis = [n for n in names if n == checker.SOURCE_ANALYSIS_FILE]
    others = [n for n in names if n.startswith(checker.SOURCE_ANALYSIS[0] + "_") and n != checker.SOURCE_ANALYSIS_FILE]
    if others:
        problems.append(f"design set: unexpected {', '.join(others)} (only {checker.SOURCE_ANALYSIS_FILE} may start with 00_)")
    expected = len(checker.SPEC) + 1 + len(analysis) + legacy
    if not problems and len(names) != expected:
        problems.append(f"design/ holds {len(names)} files, expected {expected}")
    return problems


def deck_problems(decks, listed):
    """decks must name each deck a legacy kit holds (03, 06) once, with the format its extension shows; a new kit has none (D-229)."""
    expected = {p for p in listed if re.fullmatch(r"design/0[36]_[^/]+", p)}
    problems, named = [], set()
    for deck in decks:
        path = deck.get("path") if isinstance(deck, dict) else None
        fmt = deck.get("deck_format") if isinstance(deck, dict) else None
        if path not in expected or path in named:
            problems.append(f"decks: unexpected or repeated entry {deck!r}")
            continue
        named.add(path)
        if fmt != deck_format(path):
            problems.append(f"decks: {path} has deck_format {fmt!r}, expected {deck_format(path)!r}")
    problems += [f"decks: {path} is not listed" for path in sorted(expected - named)]
    return problems


def record_problems(listed, decks):
    """A record kit holds record/00_INTAKE_RECORD.md and manifests/ only, and no decks (D-91)."""
    problems = []
    if RECORD_PREFIX + RECORD_FILE not in listed:
        problems.append(f"record kit: {RECORD_PREFIX + RECORD_FILE} is missing")
    others = sorted(p for p in listed if p != RECORD_PREFIX + RECORD_FILE and not p.startswith("manifests/"))
    if others:
        problems.append("record kit: unexpected " + ", ".join(others[:6]) + " (only the intake record and manifests/)")
    if decks:
        problems.append("record kit: decks must be empty")
    return problems


def kind_of(manifest):
    return manifest.get("kind", "app")


def kit_problems(zf, folder_id):
    """(manifest, problems) for an open kit; folder_id None skips the folder id comparison."""
    infos = zf.infolist()
    problems = entry_problems(infos)
    manifest, more = read_manifest(zf, {info.filename for info in infos})
    problems += more
    if manifest is None:
        return None, problems
    header = header_problems(manifest)
    problems += header
    if header:
        return manifest, problems
    more, listed = file_problems(zf, manifest["files"], infos)
    problems += more
    if kind_of(manifest) == "record":
        problems += record_problems(listed, manifest["decks"])
    else:
        stray = sorted(p for p in listed if p.startswith(RECORD_PREFIX))
        if stray:
            problems.append("app kit: record/ belongs only in a record kit: " + ", ".join(stray))
        problems += design_problems(listed) + deck_problems(manifest["decks"], listed)
    if folder_id is not None and manifest["folder_id"].lower() != folder_id:
        problems.append(f"folder_id mismatch: the kit was packed for {manifest['folder_id']}, "
                        f"the live runtime_package.path is {folder_id}")
    return manifest, problems


def checked_kit(path, folder_id):
    """Open and check the kit; exit 1 listing every problem, else return (zipfile, manifest)."""
    if not os.path.isfile(path):
        fail(2, f"not a file: {path}")
    try:
        zf = zipfile.ZipFile(path)
    except READ_ERRORS as error:
        fail(1, f"{path} is not a readable zip: {error}")
    manifest, problems = kit_problems(zf, folder_id)
    if problems:
        zf.close()
        print(f"KIT CHECK FAILED — {path}: do NOT restore or use this kit.", file=sys.stderr)
        for p in problems:
            print("  - " + p, file=sys.stderr)
        sys.exit(1)
    return zf, manifest


def describe(manifest):
    return (f"kind: {kind_of(manifest)} · app_slug: {manifest['app_slug']} · folder_id: {manifest['folder_id']} · "
            f"built_at: {manifest['built_at']} · {len(manifest['files'])} files")


def cmd_verify(a):
    path = within_cwd(a.kit, "kit")
    zf, manifest = checked_kit(path, a.folder_id)
    zf.close()
    print(f"{'RECORD KIT' if kind_of(manifest) == 'record' else 'KIT'} OK — {path}")
    print(f"  {describe(manifest)}; every hash matches and the folder id equals {a.folder_id}")
    if kind_of(manifest) == "app":
        for line in environment_lines(manifest.get("environments") or []):
            print(line)


# ---- unpack --------------------------------------------------------------------------------------

def app_folder_name(slug):
    return slug + "-app" if slug in RESERVED_APP_FOLDERS else slug


def target_folders(into, slug):
    """Where each kit area is restored."""
    return {"design": os.path.join(into, "design"), "src": os.path.join(into, app_folder_name(slug)),
            "manifests": os.path.join(into, "manifests"), "record": into}


def check_target(into):
    """<dir> must be new or an empty folder; exit 1 otherwise."""
    if not os.path.lexists(into):
        return
    if not os.path.isdir(into) or os.path.islink(into):
        fail(1, f"--into {into} exists and is not a folder — pass a new or empty folder.")
    if os.listdir(into):
        fail(1, f"--into {into} is not empty — restore only into a new or empty folder "
                "(nothing is overwritten).")


def restore_file(zf, entry, dest, into):
    """Write one listed file to dest (inside into), hashing the bytes written; exit 1 on a mismatch."""
    real = os.path.realpath(dest)
    if not real.startswith(into + os.sep):
        fail(1, f"{entry['path']} would be written outside {into}")
    os.makedirs(os.path.dirname(real), exist_ok=True)
    digest = hashlib.sha256()
    with zf.open(entry["path"]) as src, open(real, "xb") as out:
        for block in iter(lambda: src.read(CHUNK), b""):
            digest.update(block)
            out.write(block)
    if digest.hexdigest() != entry["sha256"]:
        fail(1, f"SHA-256 mismatch while restoring {entry['path']}; the restored copy in {into} "
                "is incomplete.")


def cmd_unpack(a):
    path = within_cwd(a.kit, "kit")
    into = within_cwd(a.into, "--into")
    zf, manifest = checked_kit(path, a.folder_id)
    check_target(into)
    folders = target_folders(into, manifest["app_slug"])
    os.makedirs(into, exist_ok=True)
    counts = dict.fromkeys(AREAS, 0)
    with zf:
        for entry in manifest["files"]:
            area, rest = entry["path"].split("/", 1)
            restore_file(zf, entry, os.path.join(folders[area], *rest.split("/")), into)
            counts[area] += 1
    root = os.path.realpath(os.getcwd())
    if kind_of(manifest) == "record":
        print(f"RECORD KIT RESTORED — {path}")
        print(f"  {describe(manifest)}; every hash matches")
        print(f"  intake record: {os.path.relpath(os.path.join(into, RECORD_FILE), root)}")
        if counts["manifests"]:
            print(f"  manifests: {os.path.relpath(folders['manifests'], root)}/ — {counts['manifests']} files")
        if a.folder_id is None:
            print("  folder id not compared here: verify it first with --folder-id <the live runtime_package.path>.")
        return
    print(f"KIT RESTORED — {path}")
    print(f"  {describe(manifest)}; every hash matches")
    for line in environment_lines(manifest.get("environments") or []):
        print(line)
    print(f"  design set (<docset>): {os.path.relpath(folders['design'], root)}/ — "
          f"{counts['design']} files")
    print(f"  app folder (<app folder>): {os.path.relpath(folders['src'], root)}/ — {counts['src']} files; "
          "run npm ci there before a build")
    if counts["manifests"]:
        print(f"  manifests: {os.path.relpath(folders['manifests'], root)}/ — {counts['manifests']} files")
    if a.folder_id is None:
        print("  folder id not compared here: verify it first with --folder-id <the folder id the kit is restored for>"
              " (the live runtime_package.path, or the kit's own when an amend's step 0 chose it).")


# ---- command line --------------------------------------------------------------------------------

def parse_args():
    ap = argparse.ArgumentParser(prog="kit.py", description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True, metavar="{pack,pack-record,verify,unpack}")
    p = sub.add_parser("pack", help="write <app_slug>-kit.zip in the working folder",
                       description="Write <app_slug>-kit.zip in the working folder from the design set in "
                                   "<docset>, the app folder and the working folder's manifests/.")
    p.add_argument("docset", help="the folder holding the design set and pivotly-open-issues.md")
    p.add_argument("--src", required=True, metavar="APP_FOLDER",
                   help="the app folder (the scaffold copy holding package.json), not <app folder>/src")
    p.add_argument("--slug", required=True, type=slug_arg, metavar="APP_SLUG", help="the app's slug")
    p.add_argument(FOLDER_ID_OPT, required=True, type=uuid_arg, metavar="UUID",
                   help="the id of the app's v<N>/ folder (its runtime_package.path)")
    r = sub.add_parser("pack-record", help="write a record kit <app_slug>-kit.zip (index.html mode)",
                       description="Write <app_slug>-kit.zip in the working folder from the intake record "
                                   "and the working folder's manifests/ (index.html mode, D-91).")
    r.add_argument("record", help="the intake record, 00_INTAKE_RECORD.md")
    r.add_argument("--slug", required=True, type=slug_arg, metavar="APP_SLUG", help="the app's slug")
    r.add_argument(FOLDER_ID_OPT, required=True, type=uuid_arg, metavar="UUID",
                   help="the id of the app's live v<N>/ folder (its runtime_package.path)")
    v = sub.add_parser("verify", help="check a kit's hashes and folder id",
                       description="Check every file of the kit against kit-manifest.json and the kit's "
                                   "folder id against the live app's runtime_package.path.")
    v.add_argument("kit", help="the <app_slug>-kit.zip to check")
    v.add_argument(FOLDER_ID_OPT, required=True, type=uuid_arg, metavar="UUID",
                   help="the live app's runtime_package.path")
    u = sub.add_parser("unpack", help="check a kit, then restore it into a new or empty folder",
                       description="Run verify's checks, then restore the kit into <dir>: <dir>/design/, "
                                   "<dir>/<app_slug>/ and <dir>/manifests/.")
    u.add_argument("kit", help="the <app_slug>-kit.zip to restore")
    u.add_argument("--into", required=True, metavar="DIR",
                   help="a new or empty folder inside the working folder")
    u.add_argument(FOLDER_ID_OPT, type=uuid_arg, metavar="UUID",
                   help="also check the kit's folder id against the live runtime_package.path")
    return ap.parse_args()


HANDLERS = {"pack": cmd_pack, "pack-record": cmd_pack_record, "verify": cmd_verify, "unpack": cmd_unpack}


def main():
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")  # a cp1252 console garbles the · and § in the output (D-109)
    a = parse_args()
    HANDLERS[a.cmd](a)


if __name__ == "__main__":
    main()
