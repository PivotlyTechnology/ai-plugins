#!/usr/bin/env python3
"""
check_surface.py — the Step-7 trace-back gate for a generated native app.

Diffs the DECLARED app surface (src/pivotly/surface.json, one entry per page the app builds; the
navigation itself comes from the resolved app pages) against the authored `app` + `app_page` manifests
(written from LLD-4 into the app folder, e.g. manifests/app.json and manifests/<page_slug>.json). This is the native-app sibling of the
Design Pipeline's check_surface_coverage: instead of matching fnc_* names, it matches pages and the
data slugs each page wires. It reads DATA (a declared manifest), never parses JSX — so it is reliable.

Usage (run from the app folder; every path must be a .json file inside it):
    check_surface.py <surface.json> <app.cfg.json> <app_page.cfg.json> [<app_page.cfg.json> ...]

Each manifest file may be either the raw cfg_data object, or a wrapper containing it under
"cfg_data" (and optionally under "data" -> {... "cfg_data": ...}). Exit non-zero on any ERROR.

What it enforces (structural trace-back — docs govern the data surface):
  1. Page set matches both ways: every surface page has an app_page manifest AND is listed in
     app.pages[]; every app.pages[] / app_page manifest appears in surface.pages[].
  2. Each page self-gates: required_claims include "<page_slug>.view", and surface vs app_page
     required_claims agree.
  3. Every domain/view a surface page READS or WRITES is wired in that app_page's data[].
  4. Picklist reads and all read/write slugs are collected and printed as a MUST-CONFIRM-PUBLISHED
     list (the live published check is a separate step through the manage-domain / manage-data-view /
     manage-picklist skills — saves do not check cross-references).

Runtime behaviour (D9 client runtime) and the endpoint contract (D10) are NOT checked here — those
are source-verified against src/pivotly/bridge.js and src/pivotly/api/. This gate only diffs the DATA surface.
"""
import json
import os
import sys

USAGE = "usage: check_surface.py <surface.json> <app.cfg.json> <app_page.cfg.json> [...]"


def safe_json_path(path, root):
    """Resolve a command-line path and accept it only as an existing .json file inside `root`."""
    real = os.path.realpath(path)
    prefix = root if root.endswith(os.sep) else root + os.sep
    if not real.startswith(prefix):
        raise ValueError(f"{path}: outside the app folder {root} — run from the app folder and pass paths inside it.")
    if not real.lower().endswith(".json") or not os.path.isfile(real):
        raise ValueError(f"{path}: not an existing .json file.")
    return real


def load_cfg(path, root):
    with open(safe_json_path(path, root), encoding="utf-8") as f:
        obj = json.load(f)
    # unwrap common shapes: {data:{cfg_data:{...}}} / {cfg_data:{...}} / raw cfg_data
    if isinstance(obj, dict):
        if "cfg_data" in obj and isinstance(obj["cfg_data"], dict):
            return obj["cfg_data"]
        if "data" in obj and isinstance(obj["data"], dict) and "cfg_data" in obj["data"]:
            return obj["data"]["cfg_data"]
    return obj


def page_slug_of(page_cfg):
    ident = page_cfg.get("identity", {}) if isinstance(page_cfg, dict) else {}
    return ident.get("page_slug") or page_cfg.get("page_slug")


def data_slugs(page_cfg):
    """Domains and view/file-set slugs wired in an app_page's data[]."""
    domains, sources = set(), set()
    for d in (page_cfg.get("data") or []):
        if not isinstance(d, dict):
            continue
        st = d.get("source_type")
        if st == "domain" and d.get("domain"):
            domains.add(d["domain"])
        elif d.get("source_slug"):
            sources.add(d["source_slug"])
    return domains, sources


def check_page_sets(surface_pages, app_page_slugs, app_route_slugs, errors):
    """1. The page set matches three ways: surface <-> app_page manifests <-> app.pages[]."""
    for slug in surface_pages:
        if slug not in app_page_slugs:
            errors.append(f"[page] surface declares '{slug}' but no app_page manifest was provided for it.")
        if slug not in app_route_slugs:
            errors.append(f"[page] surface declares '{slug}' but app.pages[] does not route to it.")
    for slug in app_page_slugs:
        if slug not in surface_pages:
            errors.append(f"[page] app_page manifest '{slug}' exists but surface.json does not declare it (unbuilt/undeclared page).")
    for slug in app_route_slugs:
        if slug not in surface_pages:
            errors.append(f"[page] app.pages[] routes to '{slug}' but surface.json does not declare it.")


def check_data_refs(slug, sp, pc, errors, confirm):
    """3. Every domain / view the surface page reads or writes is wired in its app_page data[]."""
    dom, src = data_slugs(pc)
    for r in (sp.get("reads") or []) + (sp.get("writes") or []):
        kind = r.get("kind", "domain")
        slug_ref = r.get("slug") or r.get("domain")
        if not slug_ref:
            continue
        confirm.add(slug_ref)
        if kind == "domain" or "domain" in r:
            if slug_ref not in dom:
                errors.append(f"[data] page '{slug}' reads/writes domain '{slug_ref}' but it is not in the app_page data[] (source_type=domain).")
        elif kind == "view" and slug_ref not in src:
            errors.append(f"[data] page '{slug}' reads view '{slug_ref}' but it is not in the app_page data[] (source_slug).")
        # picklists: field-level, not page data[] — only collected for the published check.


def check_page(slug, sp, pc, app_claims, result):
    """2 + 3 for one surface page; `pc` is its app_page manifest, or None when it has none."""
    errors, warns, confirm = result
    s_claims = set(sp.get("required_claims") or [])
    view_claim = f"{slug}.view"
    if view_claim not in s_claims:
        errors.append(f"[claim] surface page '{slug}' must self-gate on '{view_claim}'.")
    if view_claim not in app_claims:
        # app.security.claims should be a superset incl. each <page>.view (warned in platform too)
        warns.append(f"[claim] app.security.claims is missing '{view_claim}' (needed for resolve visibility).")
    if pc is None:
        return
    p_claims = set(pc.get("security", {}).get("required_claims") or [])
    if s_claims != p_claims:
        errors.append(f"[claim] '{slug}' required_claims differ — surface {sorted(s_claims)} vs manifest {sorted(p_claims)}.")
    check_data_refs(slug, sp, pc, errors, confirm)


def report(errors, warns, confirm, page_count):
    for w in warns:
        print("WARN  " + w)
    for e in errors:
        print("ERROR " + e)
    if confirm:
        print("\nCONFIRM PUBLISHED (check through the manage-* skills — not verified here):")
        for s in sorted(confirm):
            print("  - " + s)
    if errors:
        print(f"\nFAIL: {len(errors)} error(s). Surface does not trace to the manifests — fix the app or the docs, not this script.")
        return 1
    print(f"\nPASS: surface traces to the manifests ({page_count} page(s)). Confirm the slugs above are published before publishing the app.")
    return 0


def main(argv):
    if len(argv) < 3:
        print(USAGE)
        return 2

    root = os.path.realpath(os.getcwd())
    try:
        surface = load_cfg(argv[1], root)
        app = load_cfg(argv[2], root)
        pages = [load_cfg(p, root) for p in argv[3:]]
    except ValueError as error:
        print("ERROR " + str(error))
        return 2

    errors, warns, confirm = [], [], set()

    surface_pages = {p.get("page_slug"): p for p in (surface.get("pages") or []) if p.get("page_slug")}
    if not surface_pages:
        errors.append("surface.json has no pages[] — the generator must declare every page it builds.")

    app_page_slugs = {page_slug_of(p): p for p in pages if page_slug_of(p)}
    app_route_slugs = {r.get("page_slug") for r in (app.get("pages") or []) if isinstance(r, dict)}
    app_claims = set(app.get("security", {}).get("claims", []))

    check_page_sets(surface_pages, app_page_slugs, app_route_slugs, errors)
    for slug, sp in surface_pages.items():
        check_page(slug, sp, app_page_slugs.get(slug), app_claims, (errors, warns, confirm))

    return report(errors, warns, confirm, len(surface_pages))


if __name__ == "__main__":
    sys.exit(main(sys.argv))
