# <Domain name> process engine plan

As of <date> · Process `<process-slug>` on domain `<domain_slug>`

## 1. Use case
<Two or three sentences: what moves through which stages, and who does what.>

| Stage | Order | Terminal | Buttons offered | What changes on screen |
| --- | --- | --- | --- | --- |
| <stage> | 1 | no | <action>, <action> | <form, fields, sections> |

## 2. Starting point
| Item | Slug | State today | Plan |
| --- | --- | --- | --- |
| Domain | `<slug>` | published / saved / missing | reuse / change / new |

## 3. Components
### Data and lookups
| Component | Slug | Plan | Configuration |
| --- | --- | --- | --- |
### Forms
| Form | Slug | Plan | Contents | Chosen when |
| --- | --- | --- | --- | --- |
### Process
<target_domain, stage attribute (column), stages with order and terminal flag, related domains.>
### Actions
| Action | `action_key` | From → to | Claims | Preconditions (mode) | Derived writes / tasks |
| --- | --- | --- | --- | --- | --- |
### Rule sets
| Rule set | `stage_attribute` | Rule | Topic or policy | `enforced_on` / operations | Criteria | Output |
| --- | --- | --- | --- | --- | --- | --- |

For a "change" row: **before → after** for every value that changes.

## 4. Build order and status
| # | Phase | Item | Call (owning skill) | Status |
| --- | --- | --- | --- | --- |
| 1 | Domains | `<slug>` | publish (manage-domain) | planned / done / failed |

## 5. You do in the Portal
- [ ] <role grant or data access step, drafted by manage-roles-permissions / manage-data-access-control>

## 6. Check script
| # | Record | Step | Expected | Check call | Result |
| --- | --- | --- | --- | --- | --- |

## 7. Open points
- [ ] <anything the docs do not settle, never guessed>
