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
  4. Picklist and report reads (a report is not a page data source: app_page data[] has no report type)
     and all read/write slugs are collected and printed as a MUST-CONFIRM-PUBLISHED
     list (the live published check is a separate step through the manage-domain / manage-data-view /
     manage-picklist / manage-report skills — saves do not check cross-references).
  5. The layout's own data (D-54): surface.json shell.reads matches the app's runtime_services.data both
     ways (a domain as source_type domain + domain, a view as source_type view + source_slug); a view read
     declares a claim; every claim a shell read declares is in the app's security.claims.
  6. Detail pages (D-58): a surface page with "show_in_menu": false is a detail page; its app.pages[] entry
     has show_in_menu false too, and a page the surface leaves in the menu is not hidden in app.pages[].
  7. The app's permission catalog (D-83): app.security.permission_codes is present and not empty (F17:
     always sent; the app tool refuses a save whose claims has entries without it), and lists app.access,
     every app claim and every page's required_claims and action claims (a missing one is a WARN: the role
     editor would not offer it for the app's roles). The codes of the platform calls the pages make come from
     the design, not from these files, and are not checked here.
  8. Forms (D-100): a surface page's forms[] entry is { name, kind: page | modal | inline, modes: [create, edit],
     gated?, page? }; a name is lowercase letters, digits, - or _, unique on its page. A "page" form names a
     surface detail page ("show_in_menu": false) in page and is never gated (its page's .view gates it); a gated
     modal or inline form has, for each mode, a route action in its page manifest whose required_claim is
     <page_slug>-<name>-form.<mode>, listed in app.security.claims (a missing one is a WARN); a route action
     with such a claim that no gated form declares, a form code on another action type, and two forms of the
     app producing the same code are ERRORs. Codes are compared across this app's pages only.

Runtime behaviour (the bridge, P4–P5) and the endpoint contract (P6, native-apps.md §10) are NOT checked here — those
are source-verified against src/pivotly/bridge.js and src/pivotly/api/. This gate only diffs the DATA surface.
"""
import json
import re
import os
import sys

USAGE = "usage: check_surface.py <surface.json> <app.cfg.json> <app_page.cfg.json> [...]"
KIND_DOMAIN = "domain"
KIND_VIEW = "view"
SOURCE_SLUG = "source_slug"
KEY_KIND = "kind"
KEY_PAGE = "page"
KEY_REQUIRED_CLAIM = "required_claim"
KEY_SHOW_IN_MENU = "show_in_menu"
KIND_PAGE = "page"
FORM_KINDS = {KIND_PAGE, "modal", "inline"}
FORM_NAME = re.compile(r"[a-z0-9][a-z0-9_-]*")
KEY_NAME = "name"
KEY_GATED = "gated"
FORM_MODES = {"create", "edit"}
FORM_GATE_SUFFIXES = ("-form.create", "-form.edit")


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
        if st == KIND_DOMAIN and d.get(KIND_DOMAIN):
            domains.add(d[KIND_DOMAIN])
        elif d.get(SOURCE_SLUG):
            sources.add(d[SOURCE_SLUG])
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
        kind = r.get(KEY_KIND, KIND_DOMAIN)
        slug_ref = r.get("slug") or r.get(KIND_DOMAIN)
        if not slug_ref:
            continue
        confirm.add(slug_ref)
        if kind == KIND_DOMAIN or KIND_DOMAIN in r:
            if slug_ref not in dom:
                errors.append(f"[data] page '{slug}' reads/writes domain '{slug_ref}' but it is not in the app_page data[] (source_type=domain).")
        elif kind == KIND_VIEW and slug_ref not in src:
            errors.append(f"[data] page '{slug}' reads view '{slug_ref}' but it is not in the app_page data[] (source_slug).")
        # picklists (field-level) and reports (no page data[] type): only collected for the published check.


def check_page(slug, sp, pc, app_claims, result):
    """2 + 3 for one surface page; `pc` is its app_page manifest, or None when it has none."""
    errors, warns, confirm = result
    s_claims = set(sp.get("required_claims") or [])
    view_claim = f"{slug}.view"
    if view_claim not in s_claims:
        errors.append(f"[claim] surface page '{slug}' must self-gate on '{view_claim}'.")
    if view_claim not in app_claims:
        # F17: app.security.claims lists every <page_slug>.view; the platform does not check this (app.md §6.5)
        warns.append(f"[claim] app.security.claims is missing '{view_claim}' (F17: resolve's claims map reports only the claims listed there, app.md §10.2).")
    if pc is None:
        return
    p_claims = set(pc.get("security", {}).get("required_claims") or [])
    if s_claims != p_claims:
        errors.append(f"[claim] '{slug}' required_claims differ — surface {sorted(s_claims)} vs manifest {sorted(p_claims)}.")
    check_data_refs(slug, sp, pc, errors, confirm)


def shell_source(entry):
    """(kind, slug) of an app runtime_services.data entry, or None when it names no source."""
    if not isinstance(entry, dict):
        return None
    kind = entry.get("source_type")
    slug = entry.get(KIND_DOMAIN) if kind == KIND_DOMAIN else entry.get(SOURCE_SLUG)
    return (kind, slug) if kind and slug else None


def check_shell(surface, app, app_claims, result):
    """5. surface.json shell.reads <-> the app's runtime_services.data, and the claims they declare."""
    errors, _warns, confirm = result
    shell = surface.get("shell") if isinstance(surface.get("shell"), dict) else {}
    reads = [r for r in (shell.get("reads") or []) if isinstance(r, dict)]
    declared = {}
    for r in reads:
        kind, slug = r.get(KEY_KIND, KIND_DOMAIN), r.get("slug")
        if kind not in (KIND_DOMAIN, KIND_VIEW) or not slug:
            errors.append(f"[shell] shell.reads entry {r} is not {{ kind: domain | view, slug }}.")
            continue
        declared[(kind, slug)] = r
        confirm.add(slug)
        claim = r.get("claim")
        if kind == KIND_VIEW and not claim:
            errors.append(f"[shell] shell read of view '{slug}' declares no claim (resolve answers read: true for every view, so the claim decides who sees it).")
        if claim and claim not in app_claims:
            errors.append(f"[shell] shell read of {kind} '{slug}' declares claim '{claim}', which app.security.claims does not list (resolve would never report it held).")
    services = app.get("runtime_services") if isinstance(app.get("runtime_services"), dict) else {}
    wired = {s for s in (shell_source(e) for e in (services.get("data") or [])) if s}
    for kind, slug in sorted(set(declared) - wired):
        errors.append(f"[shell] surface.json shell.reads declares {kind} '{slug}' but app.runtime_services.data has no matching entry.")
    for kind, slug in sorted(wired - set(declared)):
        errors.append(f"[shell] app.runtime_services.data lists {kind} '{slug}' but surface.json shell.reads does not declare it.")
    return sorted(slug for kind, slug in declared if kind == KIND_DOMAIN)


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


def check_detail_pages(surface_pages, app, errors):
    """6. A detail page (surface show_in_menu false) is hidden from the menu in app.pages[], and only it."""
    routes = {r.get("page_slug"): r for r in (app.get("pages") or []) if isinstance(r, dict)}
    for slug, sp in surface_pages.items():
        route = routes.get(slug)
        if route is None:
            continue
        detail = sp.get(KEY_SHOW_IN_MENU) is False
        hidden = route.get(KEY_SHOW_IN_MENU) is False
        if detail and not hidden:
            errors.append(f"[page] '{slug}' is a detail page (surface show_in_menu false) but app.pages[] shows it in the menu; set its show_in_menu to false.")
        elif hidden and not detail:
            errors.append(f"[page] app.pages[] hides '{slug}' from the menu but surface.json does not mark it as a detail page (\"show_in_menu\": false).")


def form_problem(form, surface_pages):
    """Why a forms[] entry is malformed, or None (every value type-checked before use)."""
    if not isinstance(form, dict) or not isinstance(form.get(KEY_NAME), str) or not FORM_NAME.fullmatch(form[KEY_NAME]):
        return "needs a name of lowercase letters, digits, - or _, starting with a letter or digit"
    kind = form.get(KEY_KIND)
    if not isinstance(kind, str) or kind not in FORM_KINDS:
        return "has no kind page, modal or inline"
    modes = form.get("modes")
    if not isinstance(modes, list) or not modes or not all(isinstance(m, str) and m in FORM_MODES for m in modes):
        return "needs modes, one or both of create and edit"
    if KEY_GATED in form and not isinstance(form[KEY_GATED], bool):
        return "has a gated that is not true or false"
    if kind != KIND_PAGE:
        return None
    if form.get(KEY_GATED) is True:
        return "is a page form marked gated: a form page is gated by its own <page_slug>.view, so drop gated"
    page = form.get(KEY_PAGE)
    target = surface_pages.get(page) if isinstance(page, str) else None
    if not isinstance(target, dict) or target.get(KEY_SHOW_IN_MENU) is not False:
        return "is a page form whose page is not a surface detail page (\"show_in_menu\": false)"
    return None


def form_gate_actions(pc):
    """The page manifest's actions whose required_claim is a form code, as (action_type, claim)."""
    out = []
    for a in ((pc or {}).get("actions") or []):
        claim = a.get(KEY_REQUIRED_CLAIM) if isinstance(a, dict) else None
        if isinstance(claim, str) and claim.endswith(FORM_GATE_SUFFIXES):
            out.append((a.get("action_type"), claim))
    return out


def declared_gates(slug, sp, ctx):
    """The form codes a surface page's gated modal or inline forms need; reports malformed and repeated forms."""
    surface_pages, errors, _warns, owners = ctx
    forms = sp.get("forms", [])
    if not isinstance(forms, list):
        errors.append(f"[form] page '{slug}' forms is not a list.")
        return set()
    expected, names = set(), set()
    for form in forms:
        problem = form_problem(form, surface_pages)
        if problem:
            errors.append(f"[form] page '{slug}' forms[] entry {form} {problem}.")
            continue
        if form[KEY_NAME] in names:
            errors.append(f"[form] page '{slug}' declares the form '{form[KEY_NAME]}' twice: names are unique on a page.")
        names.add(form[KEY_NAME])
        if form[KEY_KIND] != KIND_PAGE and form.get(KEY_GATED) is True:
            for mode in form["modes"]:
                claim = f"{slug}-{form[KEY_NAME]}-form.{mode}"
                expected.add(claim)
                owners.setdefault(claim, set()).add((slug, form[KEY_NAME]))
    return expected


def check_forms(slug, sp, pc, app_claims, ctx):
    """8. One surface page's forms against its manifest's route form gates (D-100)."""
    errors, warns = ctx[1], ctx[2]
    expected = declared_gates(slug, sp, ctx)
    if pc is None:
        return
    gates = form_gate_actions(pc)
    for action_type, claim in gates:
        if action_type != "route":
            errors.append(f"[form] page '{slug}' manifest gates '{claim}' with action_type '{action_type}': a form gate is a route action.")
    present = {claim for action_type, claim in gates if action_type == "route"}
    for claim in sorted(expected - present):
        errors.append(f"[form] page '{slug}' declares a gated form needing '{claim}', but its manifest has no route action with that required_claim.")
    for claim in sorted(present - expected):
        errors.append(f"[form] page '{slug}' manifest has a route action gating '{claim}' that no gated form in surface.json declares.")
    for claim in sorted(expected - app_claims):
        warns.append(f"[form] app.security.claims is missing the form code '{claim}' (F17).")


def check_form_collisions(owners, errors):
    """8. Two forms of the app that produce the same code (a hyphen in a page slug or form name can do it)."""
    for claim, forms in sorted(owners.items()):
        if len(forms) > 1:
            listed = ", ".join(f"page '{p}' form '{n}'" for p, n in sorted(forms))
            errors.append(f"[form] {listed} all produce the code '{claim}': rename one form.")


APP_GATES = ("app.access",)  # native-apps §2.2, app-page.md §10.1: opening the app and its pages needs app.access; no app.resolve is checked (D-252)
AUTHORING_CODES = {"app.create", "app.edit", "app.delete", "app.list", "app.publish"}


def check_permission_codes(app, pages, app_claims, result):
    """7. The app's permission catalog: never empty when the app has claims, and listing every code its pages check."""
    errors, warns, _confirm = result
    security = app.get("security") if isinstance(app.get("security"), dict) else {}
    entries = security.get("permission_codes")
    if not isinstance(entries, list) or not entries:
        errors.append("[codes] app.security.permission_codes is missing or empty: it always holds at least the app gates, the "
                      "app tool refuses a save with claims and no codes, and the role editor would offer none of the app's "
                      "own permissions for its roles (F17, D-83).")
        return
    codes = {e.get("code") for e in entries if isinstance(e, dict)}
    for code in sorted(c for c in codes if isinstance(c, str)):
        if "*" in code or code == "page.view" or code in AUTHORING_CODES:
            warns.append(f"[codes] app.security.permission_codes lists '{code}': never a wildcard, the generic page.view or "
                         "an authoring code (F17).")
    needed = set(APP_GATES) | app_claims
    for pc in pages:
        page_security = pc.get("security") if isinstance(pc.get("security"), dict) else {}
        needed |= set(page_security.get("required_claims") or [])
        needed |= {a.get(KEY_REQUIRED_CLAIM) for a in (pc.get("actions") or [])
                   if isinstance(a, dict) and a.get(KEY_REQUIRED_CLAIM)}
    for code in sorted(needed - codes):
        warns.append(f"[codes] app.security.permission_codes does not list '{code}': the role editor would not "
                     "offer it for the app's roles (D-83).")


def main(argv):
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")  # a cp1252 console garbles the · and § in the output (D-109)
    if len(argv) < 3:
        print(USAGE)
        return 2

    root = os.path.realpath(os.getcwd())
    try:
        surface = load_cfg(argv[1], root)
        app = load_cfg(argv[2], root)
        pages = [load_cfg(p, root) for p in argv[3:]]
    except (OSError, ValueError) as error:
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
    check_detail_pages(surface_pages, app, errors)
    form_owners = {}
    for slug, sp in surface_pages.items():
        check_page(slug, sp, app_page_slugs.get(slug), app_claims, (errors, warns, confirm))
        check_forms(slug, sp, app_page_slugs.get(slug), app_claims, (surface_pages, errors, warns, form_owners))
    check_form_collisions(form_owners, errors)
    shell_domains = check_shell(surface, app, app_claims, (errors, warns, confirm))
    check_permission_codes(app, pages, app_claims, (errors, warns, confirm))
    if shell_domains:
        warns.append("[shell] publish these shell domains before the app: an unpublished one fails the app resolve for everyone "
                     f"(500 DATA_SOURCE_UNRESOLVED): {', '.join(shell_domains)}.")

    return report(errors, warns, confirm, len(surface_pages))


if __name__ == "__main__":
    sys.exit(main(sys.argv))
