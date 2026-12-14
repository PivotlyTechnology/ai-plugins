# Renders a Portal change request spec (JSON) as a fillable A4 PDF, or as Markdown with --markdown (see USAGE).
import datetime
import json
import os
import re
import sys

USAGE = (
    "usage: python3 handoff_pdf.py <spec.json> <out.pdf>\n"
    "       python3 handoff_pdf.py <spec.json> --markdown <out.md>\n"
    "<out> may be an existing folder: the file is then named <ref>-portal-request-<date>.pdf (or .md)."
)
FOOTER = "Drafted by the Pivotly plugin. Check values with the requester before saving."
HEADER_LEFT = "Pivotly · Portal change request"
SECRET_TEXT = "Not in this document. Get it through your team's usual channel for secrets and type it yourself."
NOT_IN_PORTAL_LEAD = "A platform administrator has to make these changes. They are not steps in this request."
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"]
FIELD_STYLES = ("code", "text", "choice", "secret")
COLUMN_STYLES = ("text", "code", "effect", "bold", "muted", "num")
TOP_REQUIRED = ("area", "ref", "title", "date", "who_can", "why", "glance", "needs", "steps", "fails")
TOP_OPTIONAL = ("subtitle", "requested_by", "portal_url", "not_in_portal", "send_back_to", "changes_example")
STEP_OPTIONAL = ("link", "menu", "lead", "fields", "table", "expect", "watch_out", "small_print")
CREDENTIAL = re.compile(
    r"-----BEGIN [A-Z ]*PRIVATE KEY|\bBearer\s+[A-Za-z0-9._~+/=-]{12,}|\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\."
    r"|\b(?:sk|pk|rk)[-_](?:live|test)[-_][A-Za-z0-9]{8,}|\bAKIA[0-9A-Z]{16}\b|\bgh[pousr]_[A-Za-z0-9]{20,}"
    r"|\bxox[abprs]-[A-Za-z0-9-]{10,}|\bAIza[0-9A-Za-z_-]{30,}"
)
PLACEHOLDER = re.compile(r"\{[A-Za-z][A-Za-z0-9 _'.-]{0,40}\}")
URL = re.compile(r"^https?://[A-Za-z0-9.-]+(?::\d{1,5})?(?:/[^\s<>\"']*)?$")
LINK = re.compile(r"^/(?!/)[^\s<>\"']*$")
TOKEN = re.compile(r"`([^`\n]+)`|\*\*(?=[^*\s])(.+?)(?<=[^*\s])\*\*")
CONTROL = re.compile(r"[\x00-\x08\x0b-\x1f\x7f]")
BUILTIN_SWAPS = {"●": "•", "→": ">", "←": "<", "⚠": "!", "✓": "v", "✔": "v", "≥": ">=", "≤": "<=", "\ufe0f": ""}


class Checker:
    def __init__(self):
        self.errors = []
        self.strings = []

    def err(self, path, message):
        self.errors.append(f"{path}: {message}")

    def keys(self, obj, path, required, optional):
        if not isinstance(obj, dict):
            self.err(path, "must be an object")
            return False
        allowed = ", ".join(list(required) + list(optional))
        for key in obj:
            if key not in required and key not in optional:
                self.err(f"{path}.{key}", f"unknown key; allowed keys here: {allowed}")
        for key in required:
            if key not in obj:
                self.err(f"{path}.{key}", "required")
        return True

    def text(self, value, path):
        if not isinstance(value, str) or not value.strip():
            self.err(path, "must be a non-empty string")
            return ""
        self.strings.append((path, value))
        return value.strip()

    def texts(self, value, path):
        if isinstance(value, str):
            return [self.text(value, path)]
        if isinstance(value, list) and value:
            return [self.text(item, f"{path}[{i}]") for i, item in enumerate(value)]
        self.err(path, "must be a string or a non-empty list of strings")
        return []

    def items(self, value, path):
        if isinstance(value, list) and value:
            return list(enumerate(value))
        self.err(path, "must be a non-empty list")
        return []

    def cell(self, value, path):
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            return str(value)
        if isinstance(value, str):
            self.strings.append((path, value))
            return value.strip()
        self.err(path, "must be a string or a number")
        return ""


def check_table(c, value, path):
    if not c.keys(value, path, ("columns", "rows"), ()):
        return None
    columns = []
    for i, col in c.items(value.get("columns"), f"{path}.columns"):
        where = f"{path}.columns[{i}]"
        if isinstance(col, str):
            columns.append({"title": c.text(col, where), "style": "text"})
            continue
        if isinstance(col, dict) and "width" in col:
            c.err(f"{where}.width", "not accepted: the script sizes each column from its content. Remove it")
        if not c.keys(col, where, ("title",), ("style", "width")):
            continue
        style = col.get("style", "text")
        if style not in COLUMN_STYLES:
            c.err(f"{where}.style", f"must be one of {', '.join(COLUMN_STYLES)}")
        columns.append({"title": c.text(col.get("title"), f"{where}.title"), "style": style})
    rows = []
    for i, row in c.items(value.get("rows"), f"{path}.rows"):
        where = f"{path}.rows[{i}]"
        if not isinstance(row, list):
            c.err(where, "must be a list of cells")
            continue
        if columns and len(row) != len(columns):
            c.err(where, f"has {len(row)} cells; the table has {len(columns)} columns")
        rows.append([c.cell(cell, f"{where}[{j}]") for j, cell in enumerate(row)])
    return {"columns": columns, "rows": rows}


def check_field(c, value, path):
    if not c.keys(value, path, ("field",), ("enter", "enter_style", "note", "warning")):
        return None
    style = value.get("enter_style", "text")
    if style not in FIELD_STYLES:
        c.err(f"{path}.enter_style", f"must be one of {', '.join(FIELD_STYLES)}")
    if style == "secret":
        if "enter" in value:
            c.err(f"{path}.enter", "leave it out when enter_style is secret: a secret's value never goes in the spec")
        enter = SECRET_TEXT
    elif "enter" not in value:
        c.err(f"{path}.enter", "required unless enter_style is secret")
        enter = ""
    else:
        enter = c.cell(value.get("enter"), f"{path}.enter")
    field = {"field": c.text(value.get("field"), f"{path}.field"), "enter": enter, "style": style}
    for key in ("note", "warning"):
        field[key] = c.text(value[key], f"{path}.{key}") if key in value else ""
    return field


def check_expect(c, value, path):
    if isinstance(value, str):
        return {"when": "", "message": c.text(value, path)}
    if not c.keys(value, path, ("message",), ("when",)):
        return None
    when = c.text(value["when"], f"{path}.when") if "when" in value else ""
    return {"when": when, "message": c.text(value.get("message"), f"{path}.message")}


def check_step(c, value, path):
    if not c.keys(value, path, ("title",), STEP_OPTIONAL):
        return None
    step = {"title": c.text(value.get("title"), f"{path}.title")}
    if "link" in value:
        link = c.text(value["link"], f"{path}.link")
        if link and not LINK.match(link):
            c.err(f"{path}.link", "must be a Portal path starting with / (e.g. /admin/roles); the host comes from "
                                  "portal_url and is never written here")
        step["link"] = link
        if "menu" not in value:
            c.err(f"{path}.menu", "required with link: without portal_url the menu path is all the reader gets")
    for key in ("menu", "lead", "small_print"):
        step[key] = c.text(value[key], f"{path}.{key}") if key in value else ""
    step["fields"] = [check_field(c, f, f"{path}.fields[{i}]") for i, f in c.items(value["fields"], f"{path}.fields")] \
        if "fields" in value else []
    step["table"] = check_table(c, value["table"], f"{path}.table") if "table" in value else None
    step["expect"] = [check_expect(c, e, f"{path}.expect[{i}]") for i, e in c.items(value["expect"], f"{path}.expect")] \
        if "expect" in value else []
    step["watch_out"] = c.texts(value["watch_out"], f"{path}.watch_out") if "watch_out" in value else []
    return step


def check_spec(spec):
    c = Checker()
    if not c.keys(spec, "spec", TOP_REQUIRED, TOP_OPTIONAL):
        return None, c.errors
    n = {key: c.text(spec.get(key), f"spec.{key}") for key in ("area", "ref", "title", "who_can")}
    try:
        n["date"] = datetime.date.fromisoformat(spec.get("date")) if isinstance(spec.get("date"), str) else None
    except ValueError:
        n["date"] = None
    if n["date"] is None or not re.match(r"^\d{4}-\d{2}-\d{2}$", str(spec.get("date"))):
        c.err("spec.date", "must be a date written YYYY-MM-DD")
    n["subtitle"] = c.texts(spec["subtitle"], "spec.subtitle") if "subtitle" in spec else []
    n["why"] = c.texts(spec.get("why"), "spec.why")
    n["needs"] = c.texts(spec.get("needs"), "spec.needs")
    n["not_in_portal"] = c.texts(spec["not_in_portal"], "spec.not_in_portal") if "not_in_portal" in spec else []
    n["requester"], n["team"] = "", ""
    who = spec.get("requested_by")
    if isinstance(who, str):
        n["requester"] = c.text(who, "spec.requested_by")
    elif who is not None and c.keys(who, "spec.requested_by", ("name",), ("team",)):
        n["requester"] = c.text(who.get("name"), "spec.requested_by.name")
        n["team"] = c.text(who["team"], "spec.requested_by.team") if "team" in who else ""
    n["portal_url"] = ""
    if "portal_url" in spec:
        url = c.text(spec["portal_url"], "spec.portal_url").rstrip("/")
        if url and not URL.match(url):
            c.err("spec.portal_url", "must be the Portal address from pivotly_server_info or the user, "
                                     "e.g. https://portal.example.com")
        n["portal_url"] = url
    n["send_back_to"] = c.text(spec["send_back_to"], "spec.send_back_to") if "send_back_to" in spec else ""
    n["changes_example"] = c.text(spec["changes_example"], "spec.changes_example") if "changes_example" in spec else ""
    glance = spec.get("glance")
    n["glance"] = None
    if "glance" in spec and c.keys(glance, "spec.glance", ("table",), ("intro",)):
        n["glance"] = {"intro": c.text(glance["intro"], "spec.glance.intro") if "intro" in glance else "",
                       "table": check_table(c, glance.get("table"), "spec.glance.table")}
    n["steps"] = [check_step(c, s, f"spec.steps[{i}]") for i, s in c.items(spec.get("steps"), "spec.steps")]
    n["fails"] = []
    for i, row in c.items(spec.get("fails"), "spec.fails"):
        where = f"spec.fails[{i}]"
        if c.keys(row, where, ("shows", "means", "do"), ()):
            n["fails"].append({k: c.text(row.get(k), f"{where}.{k}") for k in ("shows", "means", "do")})
    for path, value in c.strings:
        if CREDENTIAL.search(value):
            c.err(path, "looks like a secret value or a credential; a secret's value never goes in the spec")
        hole = PLACEHOLDER.search(value)
        if hole:
            c.err(path, f"has the unfilled placeholder {hole.group(0)}: fill it in from the draft")
    return n, c.errors


def long_date(d):
    return f"{d.day} {MONTHS[d.month - 1]} {d.year}"


def file_name(n, ext):
    slug = re.sub(r"[^a-z0-9]+", "-", n["ref"].lower()).strip("-") or "portal-change"
    return f"{slug}-portal-request-{n['date'].isoformat()}{ext}"


def host_of(url):
    return re.sub(r"^https?://", "", url).split("/")[0]


def md_plain(s):
    s = re.sub(r"<(?=[A-Za-z/!?])", r"\\<", s)
    return re.sub(r"\*{3,}", lambda m: "\\*" * len(m.group(0)), s)


def md_text(s, cell=False):
    out, pos = [], 0
    for m in re.finditer(r"`[^`\n]+`", s):
        out.append(md_plain(s[pos:m.start()]))
        out.append(m.group(0))
        pos = m.end()
    out.append(md_plain(s[pos:]))
    text = "".join(out)
    if cell:
        text = text.replace("|", "\\|").replace("\n", " ")
    return text.replace("\n", "  \n")


def md_code(s, cell=True):
    if "`" in s:
        return md_text(s, cell)
    return md_text(f"`{s}`", cell)


def md_cell(value, style):
    if not value:
        return ""
    if style == "code":
        return md_code(value)
    if style in ("effect", "bold") and value.lower() in ("allow", "deny") or style == "bold":
        return f"**{md_text(value, True)}**"
    return md_text(value, True)


def md_table(columns, rows):
    lines = ["| " + " | ".join(md_text(col["title"], True) for col in columns) + " |",
             "| " + " | ".join("---" for _ in columns) + " |"]
    for row in rows:
        lines.append("| " + " | ".join(md_cell(v, columns[j]["style"]) for j, v in enumerate(row)) + " |")
    return lines


def render_markdown(n):
    date = long_date(n["date"])
    L = [f"*{HEADER_LEFT} · {md_text(n['area'])} · {md_text(n['ref'])} · {date}*", "", f"# {md_text(n['title'])}", ""]
    if n["subtitle"]:
        L += [" · ".join(md_text(x) for x in n["subtitle"]), ""]
    who = (n["requester"] + (f", {n['team']}" if n["team"] else "")) if n["requester"] else "________________"
    portal = n["portal_url"] or "Use the menu path in each step"
    L += ["| Requested by | Date | Who can do this | Portal |", "| --- | --- | --- | --- |",
          f"| {md_text(who, True)} | {date} | {md_text(n['who_can'], True)} | {md_text(portal, True)} |", ""]
    L += ["## Why", ""] + [x for p in n["why"] for x in (md_text(p), "")]
    L += ["## At a glance", ""]
    if n["glance"]["intro"]:
        L += [md_text(n["glance"]["intro"]), ""]
    L += md_table(n["glance"]["table"]["columns"], n["glance"]["table"]["rows"]) + [""]
    L += ["## You'll need", ""] + [x for p in n["needs"] for x in (md_text(p), "")]
    if n["not_in_portal"]:
        L += ["## Not in the Portal", "", NOT_IN_PORTAL_LEAD, ""] + [f"- {md_text(x)}" for x in n["not_in_portal"]]
        L += [""]
    for num, step in enumerate(n["steps"], 1):
        L += [f"## Step {num}. {md_text(step['title'])}", "", "Done: ☐", ""]
        url = n["portal_url"] + step["link"] if n["portal_url"] and step.get("link") else ""
        if url:
            L += [f"Open: {url}", ""]
        if step["menu"]:
            L += [("Or use the menu: " if url else "Menu: ") + md_text(step["menu"]), ""]
        if step["lead"]:
            L += [md_text(step["lead"]), ""]
        if step["fields"]:
            L += ["| Field | Enter | Note |", "| --- | --- | --- |"]
            for f in step["fields"]:
                enter = md_code(f["enter"]) if f["style"] == "code" else \
                    f"**{md_text(f['enter'], True)}**" if f["style"] == "choice" else md_text(f["enter"], True)
                note = " ".join(x for x in (md_text(f["note"], True), "⚠️ " + md_text(f["warning"], True)
                                            if f["warning"] else "") if x)
                L.append(f"| **{md_text(f['field'], True)}** | {enter} | {note} |")
            L += [""]
        if step["table"]:
            L += md_table(step["table"]["columns"], step["table"]["rows"]) + [""]
        for e in step["expect"]:
            lead = f"{md_text(e['when'])}, expect" if e["when"] else "Expect"
            L += [f"{lead} “{md_text(e['message'])}”", ""]
        if step["watch_out"]:
            L += ["**Watch out**", ""] + [f"- {md_text(x)}" for x in step["watch_out"]] + [""]
        if step["small_print"]:
            small = md_text(step["small_print"])
            L += [small if small[:1] in "*`" or small[-1:] in "*`" else f"*{small}*", ""]
    L += ["## If something fails", "", "| The Portal shows | It means | Do |", "| --- | --- | --- |"]
    L += [f"| {md_text(r['shows'], True)} | {md_text(r['means'], True)} | {md_text(r['do'], True)} |" for r in n["fails"]]
    to = n["send_back_to"] or n["requester"] or "the requester"
    changes = "Changes from this request" + (f" (for example, {n['changes_example']})" if n["changes_example"] else "")
    L += ["", "## Send this back to the requester", "", f"Fill in the lines below and send this back to {md_text(to)}.",
          "", "- Done by: ________________", "- Date: ________________", f"- {md_text(changes)}: ________________",
          "", "---", "", f"*{FOOTER}*", ""]
    return "\n".join(L)


def find_font(names):
    dirs = [os.path.join(os.environ.get("WINDIR", "C:\\Windows"), "Fonts"), "/usr/share/fonts/truetype/dejavu",
            "/usr/share/fonts/dejavu", "/usr/share/fonts/TTF", "/usr/share/fonts/truetype", "/Library/Fonts",
            os.path.expanduser("~/Library/Fonts"), os.path.expanduser("~/.fonts"),
            os.path.expanduser("~/.local/share/fonts")]
    found = [next((os.path.join(d, x) for d in dirs if os.path.isfile(os.path.join(d, x))), None) for x in names]
    return found if all(found) else None


def render_pdf(n, out):
    from reportlab.lib import colors
    from reportlab.lib.colors import HexColor
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.styles import ParagraphStyle
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    from reportlab.platypus import (BaseDocTemplate, CondPageBreak, Flowable, Frame, PageTemplate, Paragraph, Spacer,
                                    Table, TableStyle)

    ui, ui_bold, mono_font = "Helvetica", "Helvetica-Bold", "Courier"
    for faces in (("segoeui.ttf", "seguisb.ttf", "segoeuii.ttf"),
                  ("DejaVuSans.ttf", "DejaVuSans-Bold.ttf", "DejaVuSans-Oblique.ttf")):
        paths = find_font(faces)
        if paths:
            for name, path in zip(("HUI", "HUI-Bold", "HUI-Italic"), paths):
                pdfmetrics.registerFont(TTFont(name, path))
            pdfmetrics.registerFontFamily("HUI", normal="HUI", bold="HUI-Bold", italic="HUI-Italic",
                                          boldItalic="HUI-Bold")
            ui, ui_bold = "HUI", "HUI-Bold"
            break
    for face in ("consola.ttf", "DejaVuSansMono.ttf"):
        paths = find_font([face])
        if paths:
            pdfmetrics.registerFont(TTFont("HMono", paths[0]))
            mono_font = "HMono"
            break
    ui_builtin, mono_builtin = ui == "Helvetica", mono_font == "Courier"

    INK, MUTED, FAINT, LINE = HexColor("#1a1e26"), HexColor("#596072"), HexColor("#848b9b"), HexColor("#d3d8e0")
    SURF, ACCENT, ACCENT_SOFT = HexColor("#f2f4f7"), HexColor("#2f54c0"), HexColor("#eef2fc")
    AMBER, AMBER_SOFT = HexColor("#94570a"), HexColor("#fbf3e3")
    GREEN, GREEN_SOFT, RED = HexColor("#1d7646"), HexColor("#e5f3ea"), HexColor("#b0281f")
    W, H = A4
    M = 54
    CW = W - 2 * M
    TOP, BOTTOM = 54, 52
    FRAME_H = H - TOP - BOTTOM

    def style(name, font, size, leading, color, **kw):
        return ParagraphStyle(name, fontName=font, fontSize=size, leading=leading, textColor=color, **kw)

    S = {
        "eyebrow": style("eyebrow", ui_bold, 8.5, 11, ACCENT),
        "h1": style("h1", ui_bold, 21, 26, INK, spaceBefore=4, spaceAfter=3),
        "sub": style("sub", ui, 10.5, 14.5, MUTED),
        "h2": style("h2", ui_bold, 12.5, 16, INK, spaceAfter=5),
        "step": style("step", ui_bold, 12.5, 16, INK),
        "body": style("body", ui, 9.6, 13.6, INK),
        "small": style("small", ui, 8.6, 12, MUTED),
        "label": style("label", ui_bold, 7.6, 10, FAINT),
        "meta": style("meta", ui, 9.2, 12.4, INK),
        "cell": style("cell", ui, 8.8, 11.8, INK),
        "cellm": style("cellm", ui, 8.4, 11.4, MUTED),
        "head": style("head", ui_bold, 8, 10.5, MUTED),
        "warn": style("warn", ui, 8.8, 12.2, AMBER),
        "warnh": style("warnh", ui_bold, 8.8, 12, AMBER),
        "warnb": style("warnb", ui, 8.8, 12.2, AMBER, leftIndent=11, bulletIndent=1, bulletFontName=ui),
    }

    def clean(s, builtin):
        s = re.sub(r"([●•]) ", "\\1\u00a0", CONTROL.sub(" ", s))
        if builtin:
            for a, b in BUILTIN_SWAPS.items():
                s = s.replace(a, b)
            s = "".join(ch if ch in "\n" or _cp1252(ch) else "?" for ch in s)
        return s

    def esc(s, builtin):
        s = clean(s, builtin)
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\n", "<br/>")

    def mono(s, size):
        return f'<font name="{mono_font}" size="{size}">{esc(s, mono_builtin)}</font>'

    def code_spans(s, size):
        out, pos = [], 0
        for m in re.finditer(r"`([^`\n]+)`", s):
            out += [esc(s[pos:m.start()], ui_builtin), mono(m.group(1), size)]
            pos = m.end()
        return "".join(out + [esc(s[pos:], ui_builtin)])

    def fmt(s, size=9.6):
        msize = round(min(size * 0.9, 8.6) if size < 12 else size * 0.86, 1)
        out, pos = [], 0
        for m in TOKEN.finditer(s):
            out.append(esc(s[pos:m.start()], ui_builtin))
            out.append(mono(m.group(1), msize) if m.group(1) is not None else f"<b>{code_spans(m.group(2), msize)}</b>")
            pos = m.end()
        return "".join(out + [esc(s[pos:], ui_builtin)])

    def P(text, st="body"):
        return Paragraph(fmt(text, S[st].fontSize), S[st])

    def Pm(markup, st="body"):
        return Paragraph(markup, S[st])

    def link(url, text=None):
        return f'<a href="{esc(url, False)}" color="{ACCENT.hexval()}">{esc(text or url, ui_builtin)}</a>'

    def chip(message):
        return (f'<font color="{GREEN.hexval()}"><span backColor="{GREEN_SOFT.hexval()}">&nbsp;'
                f'{esc(message, ui_builtin)}&nbsp;</span></font>')

    def check_box(canv, name, x, y, size, tip):
        canv.acroForm.checkbox(name=name, x=x, y=y, size=size, buttonStyle="check", borderColor=FAINT,
                               fillColor=colors.white, textColor=GREEN, borderWidth=0.8, forceBorder=True,
                               relative=True, tooltip=tip)

    class StepHeader(Flowable):
        def __init__(self, num, title, field):
            super().__init__()
            self.num, self.field = num, field
            self.para = Paragraph(fmt(title, 12.5), S["step"])

        def wrap(self, aw, ah):
            self.width = aw
            _, ph = self.para.wrap(aw - 31 - 64, ah)
            self.ph = ph
            self.height = max(26, ph + 8)
            return aw, self.height

        def draw(self):
            c = self.canv
            top = self.height
            c.setFillColor(ACCENT)
            c.roundRect(0, top - 23, 21, 21, 5, stroke=0, fill=1)
            c.setFillColor(colors.white)
            c.setFont(ui_bold, 10.5)
            c.drawCentredString(10.5, top - 16.4, str(self.num))
            self.para.drawOn(c, 31, top - 4.5 - self.ph)
            c.setFont(ui, 8.5)
            c.setFillColor(MUTED)
            c.drawRightString(self.width - 19, top - 16, "Done")
            check_box(c, self.field, self.width - 14, top - 18.5, 13, f"Tick when step {self.num} is done")

    class InlineField(Flowable):
        def __init__(self, name, tip, height=20):
            super().__init__()
            self.name, self.tip, self.height = name, tip, height

        def wrap(self, aw, ah):
            self.width = aw
            return aw, self.height

        def draw(self):
            self.canv.acroForm.textfield(name=self.name, x=0, y=0, width=self.width - 6, height=self.height,
                                         borderColor=LINE, fillColor=colors.white, textColor=INK, borderWidth=0.8,
                                         forceBorder=True, relative=True, fontName="Helvetica", fontSize=9,
                                         maxlen=200, tooltip=self.tip)

    class FormFields(Flowable):
        def __init__(self, rows, gap=12, label_h=13, row_gap=8):
            super().__init__()
            self.rows, self.gap, self.label_h, self.row_gap = rows, gap, label_h, row_gap
            self.height = sum(label_h + max(f[2] for f in r) for r in rows) + row_gap * (len(rows) - 1)

        def wrap(self, aw, ah):
            self.width = aw
            return aw, self.height

        def draw(self):
            c = self.canv
            y = self.height
            for row in self.rows:
                h = max(f[2] for f in row)
                fw = (self.width - self.gap * (len(row) - 1)) / len(row)
                for i, (label, name, fh) in enumerate(row):
                    x = i * (fw + self.gap)
                    c.setFont(ui_bold, 8)
                    c.setFillColor(MUTED)
                    c.drawString(x, y - 9, clean(label, ui_builtin))
                    c.acroForm.textfield(name=name, x=x, y=y - self.label_h - fh, width=fw, height=fh,
                                         borderColor=LINE, fillColor=colors.white, textColor=INK, borderWidth=0.8,
                                         forceBorder=True, relative=True, fontName="Helvetica", fontSize=10,
                                         maxlen=2000, tooltip=label, fieldFlags="multiline" if fh > 30 else "")
                y -= self.label_h + h + self.row_gap

    def table(rows, widths):
        t = Table(rows, colWidths=widths, repeatRows=1)
        t.setStyle(TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("LEFTPADDING", (0, 0), (-1, -1), 6), ("RIGHTPADDING", (0, 0), (-1, -1), 6),
            ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ("LINEBELOW", (0, 0), (-1, -1), 0.5, LINE),
            ("BACKGROUND", (0, 0), (-1, 0), SURF), ("LINEABOVE", (0, 0), (-1, 0), 0.5, LINE),
        ]))
        return t

    def box(flowables, bg, pad=11):
        t = Table([[flowables]], colWidths=[CW])
        t.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), bg), ("ROUNDEDCORNERS", [6, 6, 6, 6]),
            ("LEFTPADDING", (0, 0), (-1, -1), pad), ("RIGHTPADDING", (0, 0), (-1, -1), pad),
            ("TOPPADDING", (0, 0), (-1, -1), 9), ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
        ]))
        return t

    def effect_cell(value):
        low = value.lower()
        if low in ("allow", "deny"):
            color = (GREEN if low == "allow" else RED).hexval()
            return Pm(f'<font color="{color}"><b>{esc(value, ui_builtin)}</b></font>', "cell")
        return P(value, "cell")

    def cell(value, st):
        if st == "code":
            return Pm(mono(value, 8.4), "cell") if value else Pm("", "cell")
        if st == "effect":
            return effect_cell(value)
        if st == "bold":
            return Pm(f"<b>{fmt(value, 8.8)}</b>", "cell")
        if st in ("muted", "num"):
            return P(value, "cellm")
        return P(value, "cell")

    def cell_font(st):
        if st == "code":
            return mono_font, 8.4, mono_builtin
        if st in ("effect", "bold"):
            return ui_bold, 8.8, ui_builtin
        if st in ("muted", "num"):
            return ui, 8.4, ui_builtin
        return ui, 8.8, ui_builtin

    def measure(s, font, size, builtin):
        return pdfmetrics.stringWidth(clean(s, builtin), font, size)

    def widths_for(columns, rows):
        # Auto layout: every column gets its longest word, short columns their whole text, long text the rest
        pad = 13
        lo, hi = [], []
        for j, col in enumerate(columns):
            font, size, builtin = cell_font(col["style"])
            texts = [(re.sub(r"\*\*|`", "", r[j]), font, size, builtin) for r in rows]
            texts.append((col["title"], ui_bold, 8, ui_builtin))
            words = [measure(w, f, z, b) for s, f, z, b in texts for w in s.split()]
            lines = [measure(x, f, z, b) for s, f, z, b in texts for x in s.split("\n")]
            lo.append(min(CW, max(words + [0]) + pad))
            hi.append(min(CW, max(lines + [0]) + pad))
        if sum(hi) <= CW:
            return [x * CW / sum(hi) for x in hi]
        if sum(lo) >= CW:
            return [x * CW / sum(lo) for x in lo]
        room, slack = CW - sum(lo), [h - l for h, l in zip(hi, lo)]
        return [l + room * s / sum(slack) for l, s in zip(lo, slack)]

    def data_table(spec_table):
        columns, rows = spec_table["columns"], spec_table["rows"]
        body = [[P(col["title"], "head") for col in columns]]
        body += [[cell(v, columns[j]["style"]) for j, v in enumerate(r)] for r in rows]
        return table(body, widths_for(columns, rows))

    def watch(lines, title="Watch out"):
        return box([Pm(esc(title, ui_builtin), "warnh"), Spacer(1, 2)] + [P(x, "warn") for x in lines], AMBER_SOFT)

    def height_of(f):
        _, h = f.wrap(CW, FRAME_H)
        return h + f.getSpaceBefore() + f.getSpaceAfter()

    def lead_height(f):
        h = height_of(f)
        if isinstance(f, Table) and len(f._rowHeights) > 2:
            return sum(f._rowHeights[:2])
        return min(h, 90)

    def keep(head, follow):
        need = sum(height_of(f) for f in head)
        for f in follow:
            if isinstance(f, Spacer):
                need += f.height
                continue
            need += lead_height(f)
            break
        return [CondPageBreak(min(need + 6, FRAME_H - 24))] + head + follow

    date = long_date(n["date"])
    story = [Spacer(1, 4), Pm(esc(f"PORTAL CHANGE REQUEST  ·  {n['area'].upper()}", ui_builtin), "eyebrow"),
             P(n["title"], "h1")]
    if n["subtitle"]:
        story.append(Pm("  ·  ".join(fmt(x, 10.5) for x in n["subtitle"]), "sub"))
    story.append(Spacer(1, 12))
    q = (CW - 30) / 4
    if n["requester"]:
        who = [P(n["requester"], "meta")] + ([P(n["team"], "meta")] if n["team"] else [])
    else:
        who = [InlineField("requested_by", "Requested by")]
    portal = Pm(link(n["portal_url"], host_of(n["portal_url"])), "meta") if n["portal_url"] else \
        P("Use the menu path in each step", "meta")
    meta = Table([[Pm(x, "label") for x in ("REQUESTED BY", "DATE", "WHO CAN DO THIS", "PORTAL")],
                  [who, P(date, "meta"), P(n["who_can"], "meta"), portal]], colWidths=[q + 10] * 3 + [q])
    meta.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), SURF), ("ROUNDEDCORNERS", [6, 6, 6, 6]), ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 11), ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, 0), 9), ("BOTTOMPADDING", (0, 0), (-1, 0), 1),
        ("TOPPADDING", (0, 1), (-1, 1), 1), ("BOTTOMPADDING", (0, 1), (-1, 1), 10),
    ]))
    story += [meta, Spacer(1, 12)]
    story += keep([P("Why", "h2")], [P(p) for p in n["why"][:1]]) + [P(p) for p in n["why"][1:]] + [Spacer(1, 12)]
    glance_head = [P("At a glance", "h2")]
    if n["glance"]["intro"]:
        glance_head += [P(n["glance"]["intro"], "small"), Spacer(1, 5)]
    story += keep(glance_head, [data_table(n["glance"]["table"])]) + [Spacer(1, 12)]
    story += [box([Pm("<b>You'll need</b>"), Spacer(1, 2)] + [P(x) for x in n["needs"]], ACCENT_SOFT), Spacer(1, 12)]
    if n["not_in_portal"]:
        items = [Paragraph(fmt(x, 8.8), S["warnb"], bulletText="•") for x in n["not_in_portal"]]
        story += [box([Pm("Not in the Portal", "warnh"), Spacer(1, 2), P(NOT_IN_PORTAL_LEAD, "warn"), Spacer(1, 3)]
                      + items, AMBER_SOFT), Spacer(1, 12)]
    story.append(Spacer(1, 2))
    for num, step in enumerate(n["steps"], 1):
        head = [StepHeader(num, step["title"], f"step{num}_done"), Spacer(1, 3)]
        url = n["portal_url"] + step["link"] if n["portal_url"] and step.get("link") else ""
        if url:
            head.append(Pm(link(url)))
        if step["menu"]:
            head.append(P(("Or use the menu: " if url else "Menu: ") + step["menu"], "small"))
        if step["lead"]:
            head += [Spacer(1, 3) if (url or step["menu"]) else Spacer(1, 0), P(step["lead"])]
        body = []
        if step["fields"]:
            rows = [[P("Field", "head"), P("Enter", "head"), P("Note", "head")]]
            for f in step["fields"]:
                if f["style"] == "code":
                    enter = Pm(mono(f["enter"], 8.4), "cell")
                elif f["style"] == "choice":
                    enter = Pm(f"<b>{fmt(f['enter'], 8.8)}</b>", "cell")
                elif f["style"] == "secret":
                    enter = P(f["enter"], "warn")
                else:
                    enter = P(f["enter"], "cell")
                note = ([P(f["note"], "cellm")] if f["note"] else []) + ([P(f["warning"], "warn")] if f["warning"] else [])
                rows.append([Pm(f"<b>{fmt(f['field'], 8.8)}</b>", "cell"), enter, note or P("", "cellm")])
            body += [Spacer(1, 5), table(rows, [86, 150, CW - 236])]
        if step["table"]:
            body += [Spacer(1, 6), data_table(step["table"])]
        for e in step["expect"]:
            lead = f"{fmt(e['when'])}, expect" if e["when"] else "Expect"
            body += [Spacer(1, 6), Pm(f"{lead} {chip(e['message'])}")]
        if step["watch_out"]:
            body += [Spacer(1, 8), watch(step["watch_out"])]
        if step["small_print"]:
            body += [Spacer(1, 7), P(step["small_print"], "small")]
        story += keep(head, body) + [Spacer(1, 16)]
    fails = [[P("The Portal shows", "head"), P("It means", "head"), P("Do", "head")]]
    fails += [[P(r["shows"], "cell"), P(r["means"], "cellm"), P(r["do"], "cellm")] for r in n["fails"]]
    story += keep([P("If something fails", "h2")], [table(fails, [150, (CW - 150) / 2, (CW - 150) / 2])])
    to = n["send_back_to"] or n["requester"] or "the requester"
    changes = "Changes from this request" + (f" (for example, {n['changes_example']})" if n["changes_example"] else "")
    send = [P("Send this back to the requester", "h2"),
            P(f"Fill in the fields below, save the PDF and send it to {to}.", "small"), Spacer(1, 8),
            FormFields([[("Done by", "done_by", 24), ("Date", "done_date", 24)], [(changes, "done_changes", 50)]])]
    story += [Spacer(1, 16), CondPageBreak(sum(height_of(f) for f in send) + 6)] + send

    right = clean(f"{n['ref']} · {date}", ui_builtin)

    def deco(c, doc):
        c.saveState()
        c.setFont(ui, 8)
        c.setFillColor(FAINT)
        c.drawString(M, H - 32, clean(HEADER_LEFT, ui_builtin))
        c.drawRightString(W - M, H - 32, right)
        c.setStrokeColor(LINE)
        c.setLineWidth(0.5)
        c.line(M, H - 38, W - M, H - 38)
        c.line(M, 40, W - M, 40)
        c.drawString(M, 28, FOOTER)
        c.drawRightString(W - M, 28, f"Page {doc.page}")
        c.restoreState()

    doc = BaseDocTemplate(out, pagesize=A4, leftMargin=M, rightMargin=M, topMargin=TOP, bottomMargin=BOTTOM,
                          title=clean(f"Portal change request: {n['ref']}", False), author="Pivotly plugin",
                          subject=clean(n["title"], False))
    doc.addPageTemplates([PageTemplate(id="p", frames=[Frame(M, BOTTOM, CW, FRAME_H, id="f", leftPadding=0,
                                                             rightPadding=0, topPadding=0, bottomPadding=0)],
                                       onPage=deco)])
    doc.build(story)
    return doc.page


def _cp1252(ch):
    try:
        ch.encode("cp1252")
        return True
    except UnicodeEncodeError:
        return False


def main(argv):
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")
        sys.stderr.reconfigure(errors="replace")
    args = list(argv)
    markdown = "--markdown" in args
    if markdown:
        args.remove("--markdown")
    if len(args) != 2 or any(a.startswith("--") for a in args):
        print(USAGE, file=sys.stderr)
        return 2
    spec_path, out = args
    try:
        with open(spec_path, encoding="utf-8-sig") as fh:
            spec = json.load(fh)
    except (OSError, ValueError) as e:
        print(f"SPEC NOT READ: {spec_path}: {e}", file=sys.stderr)
        return 2
    n, errors = check_spec(spec)
    if errors:
        print(f"SPEC INVALID: {len(errors)} problem(s); nothing was written.", file=sys.stderr)
        for e in errors:
            print(f"  - {e}", file=sys.stderr)
        return 2
    ext = ".md" if markdown else ".pdf"
    if os.path.isdir(out):
        out = os.path.join(out, file_name(n, ext))
    out = os.path.abspath(out)
    if not os.path.isdir(os.path.dirname(out)):
        print(f"NO FOLDER: {os.path.dirname(out)} does not exist", file=sys.stderr)
        return 2
    if markdown:
        with open(out, "w", encoding="utf-8", newline="\n") as fh:
            fh.write(render_markdown(n))
        print(f"WROTE {out} (Markdown)")
        return 0
    try:
        import reportlab
    except ImportError:
        print("NO REPORTLAB: the PDF needs the reportlab package (python3 -m pip install reportlab). "
              "Nothing was written; --markdown works without it.", file=sys.stderr)
        return 3
    pages = render_pdf(n, out)
    print(f"WROTE {out} ({pages} page{'s' if pages != 1 else ''}, reportlab {reportlab.Version})")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
