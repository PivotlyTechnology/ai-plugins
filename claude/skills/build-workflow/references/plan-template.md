# <Workflow name> workflow plan

As of <date> · Workflow `<slug>` · <new | change of draft v<n>> · Folder <code | none> · Runs as <service account | whoever starts it (blank)>

## 1. Purpose
<Two or three sentences: what starts it, what it reads, what it writes or sends, and who relies on it.>

## 2. Starting point
| Item | Slug | State today | Plan |
| --- | --- | --- | --- |
| Workflow | `<slug>` | free / draft v<n> / published v<n> | new / change |
| Connection (<connector>) | `<slug>` | found / several (chosen) / none | use / you create it in the Portal |
| <Domain, script, prompt, data view, system> | `<slug>` | published / saved / missing | reuse / its own skill, on your yes / you create it |

For a "change" row: **before → after** for every value that changes.

## 3. Trigger
| Trigger | Settings | Sample trigger data | During testing |
| --- | --- | --- | --- |
| <Manual start / Webhook POST / Schedule> | <methods and verifier / cadence and time zone> | `<{ ... }>` or none | <off until you confirm the tests / nothing to hold off> |

## 4. Steps
| # | Step id | Name | Connector · operation | Method | Connection | Inputs ← source | Publishes | On error | After | Card |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `<id>` | <display name> | <connector> · `<operation>` | GET / POST / ... / may write | `<slug>` / none | `<key>` ← `${...}` (<source>) | `<keys later steps read>` | stop / continue / retry ×N / — | start / `<a>` succeeds / fails / either way / in `<parent>` | card / catalog only |

## 5. Data flow
| Value | From | Into | Checked by |
| --- | --- | --- | --- |
| `<path>` | <trigger data / step id / variable / loop item> | `<step>.<key>` | step test <date> / Portal test <date> / mocked / card shape / card shape (unverified) / catalog only (unchecked) / script contract |

## 6. Checks (nothing run)
| Check | Result | Notes |
| --- | --- | --- |
| Definition (the save's own checks, nothing saved) | passed / refused | |
| Catalog: operations active, required fields, locations | | |
| Connections exist for their connectors | | |
| Step ids, one start step, edges, no switch | | |
| Mapping: order, scope, trigger data, expression rules | | |
| Output paths and traps against the cards | | |
| Related items exist and are published | | |
| Run As: blank, or a service account (warned before the save) | whoever starts it / <account>: warned | |
| Code Script steps: `result`, inputs read, required checks, nothing from the environment | | |
| Not checked | <live data, access at run time, connector behaviour> | |

## 7. Tests
How far: <No run (Portal test sheet) / Steps: `<id>`, `<id>` / Steps: `<id>`, `<id>` (or none), then one full run>

### Step tests
| Step | Sample in | Expected | Result | Took | Output excerpt (≤ 200 characters) |
| --- | --- | --- | --- | --- | --- |

### Full run
| Run | Publication | Result | Failed steps | Notes |
| --- | --- | --- | --- | --- |

### Portal test sheet (every step not tested here)
In the Portal, open the workflow, right-click the step and choose **Execute step** (a step in the older form: **Refresh** in its data panel). Go in this order: the Portal takes each step's input from the steps before it. Paste each output back here.

**`<id>`**: <what it does> · <method or "may write"> · Should receive:
```json
{ "trigger_data": { ... }, "<upstream id>": { ... } }
```

## 8. Build status
| # | Phase | Call (owning skill) | Status |
| --- | --- | --- | --- |
| 1 | Save | create (manage-workflow) | planned / done / failed |

## 9. You do in the Portal
- [ ] <a connection to create or reconnect, a secret, Run As delegation, data access for the run's account in a system, a Portal step test>

## 10. Open points
- [ ] <anything the docs, the cards or a test don't settle, never guessed>
