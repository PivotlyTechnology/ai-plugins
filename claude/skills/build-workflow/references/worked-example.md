# Worked example: closed HubSpot deals → Teams and Pivotly data

All names and values are made up. Connector facts come from the cards; what a card marks "not verified on dev" stays unverified.

**Request:** "Build me a workflow: when a HubSpot deal closes, post it to our Sales Wins channel in Teams and record it in Pivotly data." An outcome across systems, so this skill (P1).

**Intake (W0), one message:**
1. How it starts. HubSpot has no deal trigger and a Pivotly webhook accepts no HubSpot verifier: **a schedule every 15 minutes (Recommended)**, a webhook your HubSpot side signs in to, or manual only.
2. Time zone: UTC. 3. "Closed": stage `closedwon` (Recommended). 4. Only deals closed from go-live on (Recommended: the first run posts no old wins).
5. The message text. 6. On failure: retry the search ×2, then alert Sales Ops (Recommended). 7. Folder. 8. Runs as you (blank Run As) or a service account you name.

**Inventory (W1), reads only:** 5 cards (HubSpot, Teams, Microsoft 365, Pivotly data, built-ins); the catalog for each operation; connections (HubSpot under both connector names its card lists); the slug is free; domain `closed_deal` missing; system `hubspot` published (an upsert by source reference never matches on `core`).

**Follow-up, one message:** create `closed_deal` through manage-domain, with its own cards (Recommended), or name one; paste the Teams channel links (Recommended), or list teams and channels (two real reads, a card each); post to a test channel while testing (Recommended).

**Plan (W2), steps:**
| # | Step | Does | On error | After |
| --- | --- | --- | --- | --- |
| 1 | `find-deals` | HubSpot · `search_deals` (POST): closedwon, closed since go-live, 50 | retry ×2 | start |
| 2 | `alert-ops` | Teams · `send_channel_message` to Sales Ops | continue | find-deals fails |
| 3 | `has-deals` | condition `${len(find-deals.results) > 0}` (a loop over a `${…}` path that may not resolve to a list fails) | — | find-deals succeeds |
| 3.1 | `each-deal` | for each `${find-deals.results}`, max 50 | — | in has-deals, yes |
| 3.1.1 | `check` | Pivotly data · `read`, `hubspot_deal_id` = `${item.id}` | stop | in each-deal |
| 3.1.2 | `is-new` | condition `${not check}` | — | in each-deal |
| 3.1.2.1 | `save` | Pivotly data · `upsert`, source reference `${item.id}` | stop | in is-new, yes |
| 3.1.2.2 | `post` | Teams · `send_channel_message` (the test channel while testing) | retry ×2 | in is-new, yes |

Data flow: `find-deals.results`, `item.id` and `item.properties.*` are "card shape (unverified)", and so is the Teams message body. The planned preview comes with the plan.

**Checks (W3):** nothing run; 3 output paths unverified.

**How far to test (W5):** test `find-deals` and `check`, mock `save` and `post`, then one full run, because the loop and the conditions show only in a run (Recommended).

**Cards, in order** (manage-workflow's, one call each):
1. ⚠️ create: open preview, the schedule **off** → draft v1.
2. ⚠️ step test `find-deals` → output excerpt kept; its paths become "step test".
3. ⚠️ step test `check`, with `item` = the first result → `[]`; `config_resolved` shows the deal id.
4. ⚠️ publish: closed preview, the schedule still off → publication v1.
5. ⚠️ run: no input, posts to the test channel → the run view at the end. The schedule is off, so it runs.
6. ⚠️ update: the Sales Wins channel, the schedule on → draft v2.
7. ⚠️ publish → publication v2.

**Hand-off (W10):** in the Portal, data access in system `hubspot`, and the HubSpot connection's scopes.

**When running from Claude is off:** say so once, save and publish with the schedule off, and hand over the Portal test sheet: `find-deals` first; then `check`, its input taken from `find-deals`' last test and the selected `each-deal` iteration; `save` and `post` last, to the test channel. The schedule goes on (an update and a publish) only after the user says the Portal tests passed.
