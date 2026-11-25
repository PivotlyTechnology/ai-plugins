# Skeleton — Still to do (the closing message of a build or an amend)

The last message of the pipeline (F39): what still needs someone's action once the app is live, for the user
and for a Pivotly administrator, then the choice to wait. Fill it from the build's records; never invent an
item.

**How to use:**

- Keep only the sections that have something in them, in this order. With nothing left at all, send only the
  "**Open the app:**" line (when this run published or republished the app) and the line under "Nothing left",
  and no choice.
- Open the message with the "**Open the app:**" line when this run published or republished the app (F18, F39);
  otherwise leave it out.
- Plain words first (the user may not be technical): name what the user sees in the app ("the Submit button on
  Timesheets"), explain a platform word once in brackets ("workflow (an automated process)"), and put slugs and
  other technical names in the last column only. The administrator section stays exact.
- Number the items **across the whole message** (1, 2, 3 … through every table), so the user can answer
  "3 and 7 done", "fix 4" or "change 10".
- **Impact**, most serious first, in these words only: **Nobody can open the app** · **A page doesn't work** ·
  **One feature doesn't work** · **Changes later will be hard** · **Might not open** · **Not tried yet** ·
  **Rarely used**. Each table is ordered by impact; the tables of "What isn't working yet" are ordered by their
  most serious row.
- The administrator tables are shown in full here; their step-by-step Portal instructions are only in the file
  made from `ADMIN_SETUP-skeleton.md`.

---

<when this run published or republished the app:> **Open the app:** <Portal address>/applications/<app_slug>

**Still to do**

<App> is <live / saved but not published>; <n> of <m> acceptance checks passed. <k> things are left for you
and <j> for your Pivotly administrator.

## What isn't working yet

### Checks not done or not passing
| # | Impact | Check | Where | Status | Blocked by | What to do |
|---|---|---|---|---|---|---|
| <n> | <impact> | <the check, in plain words> | <page, or "a script"> | failed: <what happened> / not run | <item numbers> / — | <for example "try it in the app and tell me what happened"> |

### Known problems you agreed to leave for now
| # | Impact | What doesn't work | Until it's fixed | How to fix it | Recorded in |
|---|---|---|---|---|---|
| <n> | <impact> | <in plain words> | <what fails> | <the ways that apply, for example "add the missing list (you give its definition) · or a corrected index.html"> | <intake record, open item k> |

Reply "fix <n>" to go through the ways to fix that item.

### Things the app relies on that aren't ready
| # | Impact | What isn't ready | Where you'll notice | What to do | Technical name |
|---|---|---|---|---|---|
| <n> | <impact> | <for example "the approval process (an automated workflow) isn't switched on"> | <page › button> | <"I can publish it: reply fix <n>" / "ask your administrator, then tell me"> | <workflow / prompt / process / file set `<slug>`> |

### Automatic runs not set up
| # | Impact | What it does | When it should run | Until then | What to do | Technical name |
|---|---|---|---|---|---|---|
| <n> | <impact> | <in plain words> | <for example "every Monday, 8:00 (Singapore time)"> | <what doesn't happen> | I can set it up: reply "fix <n>" | `<script slug>` |

### Automatic reactions not set up
| # | Impact | When this happens | This should happen | Until then | What to do | Technical name |
|---|---|---|---|---|---|---|
| <n> | <impact> | <in plain words> | <in plain words> | <what doesn't happen> | I can set it up: reply "fix <n>" | `<event rule slug>` |

### Where the app is stored
| # | Impact | What's wrong | Where you'll notice | What to do |
|---|---|---|---|---|
| <n> | Nobody can open the app / Might not open | the app is stored with <provider>, which the app will likely not open from | <the app shows an error> | ask your administrator to enable Local Storage, then reply "fix <n>" and I'll move the app there |

## Who can't use the app yet
| # | Impact | Who | What they can't do yet | What to do |
|---|---|---|---|---|
| <n> | <impact> | <group of people> | <in plain words> | send the setup file below to your Pivotly administrator |

## For your administrator

### 1. Data groups (what data each group of people can reach)
**<data group>** · for the role(s) <role names>

| Data set | Read | Insert | Update | Delete | Purge | Direct Write | Attribute default | Elevated |
|---|---|---|---|---|---|---|---|---|
| `<domain or data view>` | ✓ | ✓ / — | ✓ / — | ✓ / — | — | ✓ / — | Include | — |

| Hidden attribute | Data set | Read | Write | Unmask |
|---|---|---|---|---|
| `<attribute>` | `<domain>` | — | — | — |

*Data access changes take up to 15 minutes to apply.*

### 2. Roles
| Role | Data group | Scope | App / tenant | Assign to | For |
|---|---|---|---|---|---|
| <role> | <data group> | `app` / `tenant` | `<app-slug>` / <tenant name> (`<tenant UUID>`), as you gave it: not checked | <group> / each person directly, each a member of the tenant | <what they do> |

<only for `tenant` roles:> *These roles are bound to tenant <name>. Assign them to each person, not to a group:
a group's tenant roles don't count. Each person also needs the group's app role: the app role opens <App>, the
tenant role lets them see <name>'s records and run its reports and actions.*

### 3. Permissions per role
**<role>** · data group: <data group>

| Group | Permission | What it unlocks |
|---|---|---|
| Opening the app | `app.resolve` · `app.access` · `app.view` | open <App> |
| Pages | `<page_slug>.view` … | <pages> |
| Actions | `<page_slug>.<action>` … | <actions> |
| Platform services | `picklist.view` · `picklist.resolve` · `data_view.execute` · `report.execute` · `folder.download` | <dropdowns, data views, reports> |

*For a role of <App> (scope `app` or `tenant`), the role editor offers only the permissions <App> lists; every
permission above is on that list.*

### 4. Folder grants
| Folder | Role | Level | Why |
|---|---|---|---|
| <folder path> | <roles> | read / write | <why> |

<only for the app's base folder:> *Keep <folder> to the roles above: it holds the app's source and design
documents.*

### 5. Script settings and secrets
| Name | Type | Allowed for / scope | Value | Used by | For |
|---|---|---|---|---|---|
| `<name>` | setting (`env`) | scope `app` (label) | <example value> | <script, in plain words> | <what it holds> |
| `<name>` | secret | allowed for script `<script slug>` (approved) | set in the Portal; never shown | <script> | <why> |

*A script reads a setting by its name whatever its scope, so two active settings with the same name make its
value unpredictable.*

### 6. Connections
| Connection | System (connector) | Status | Used by | For |
|---|---|---|---|---|
| `<connection slug>` | <system> | missing / inactive | <script> | <what it's for> |

### 7. Storage location
| Location | Why |
|---|---|
| `fsl-local` (Local Storage) | the app will likely open only from Pivotly's own storage |

### 8. Functional Area
| Area | Code | To do | Why |
|---|---|---|---|
| <name> | `<code>` (slug `fa-<code>`) | create and publish / re-enable and publish / publish | groups <App>'s items in the Portal; ask <user's name> to tag the items afterwards |

**The setup file for your administrator:** <file name> (<PDF / Markdown: why not PDF>). It has every table above
with step-by-step Portal instructions.

## Decisions you put off
| # | What you put off | What the app does for now | To pick it up | Reference |
|---|---|---|---|---|
| <n> | <in plain words> | <in plain words> | reply "change <n>": I'll start a change to the app | <OI-…> |

## Keep these files
| What | Where | Why it matters |
|---|---|---|
| The app kit (design documents and source) | in Pivotly: <location › folder › v<N>> [<Portal folder link>]; and <your folder> | needed to change the app later |
| The copy I gave you | <your folder> | a second copy |

<when the kit couldn't be stored, this row moves up to "What isn't working yet" with impact "Changes later
will be hard": **Only copy:** the app kit · <your folder> · Pivotly couldn't store it; without it, changing
the app later means rebuilding it.>

## Nothing left
<App> is live and nothing is left to do.

---

**Next** — choose "Wait and check" (recommended): tell me what's done ("all", or the numbers) and I'll check
what I can, then show this list again, until it's empty. Or "Finish now": the list stays in
<the tracker / the intake record> for the next change. You can also reply "fix <n>" or "change <n>".
