# Worked example: service requests

Domain `je_pe_service_requests_clone` (`request_number`, `stage` not null, `work_status`, `priority`,
`description`, `cancel_status`). Form `frm-je-pe-service-request` already exists (reuse, change).

- **Stages** (`stage`, primary): new 1, triage 2, in_progress 3, resolved 4, closed 5 (terminal),
  cancelled 6 (terminal).
- **Lookups:** `pkl-je-sr-priority` (low, medium, high, urgent), `pkl-je-sr-work-status` (not_started,
  in_progress, blocked, done); data extension `dex-je-sr-resolution` (resolution_notes, resolved_on); template
  `tpl-je-sr-closure-note`; related domain `je_pe_sr_tasks` (request_number, task_name, task_status).
- **Forms:** `frm-je-pe-service-request` (default) and `frm-je-pe-service-request-urgent` (priority eq urgent).
- **Actions:** submit (new → triage, precondition description is_not_null, block), start (triage → in_progress,
  priority is_not_null, derived write work_status = in_progress), resolve (in_progress → resolved, confirmation,
  work_status ne blocked, warn with override note), reopen (resolved → in_progress), close (resolved → closed,
  claim `je_sr.close`), cancel (new, triage, in_progress → cancelled, derived write cancel_status = true).
- **`rst-je-sr-selection`** (`stage_attribute` null, every rule `enforced_on` all_transactions): action_selection
  per open stage; form_selection default (priority 0) and urgent (priority 10); field_rules binding both picklists
  and `stage` enabled false; data_extension_selection from in_progress (required at resolved); template_selection
  at resolved and closed; related_records at in_progress (tasks done, fulfillment check, mode warn).
- **`rst-je-sr-stage-policy`** (`stage_attribute` `stage`): require priority when moving into in_progress, create
  the first task when moving into in_progress (an `outputs.related_records` step whose `on_missing.effect` has
  `op` insert, `rule-set.md` §6.6), work_status done when moving
  into resolved, lock description, priority and work_status in closed and cancelled. Every transition rule uses
  `stage_transitions` with a criterion on the new stage, never `forward_stage_transitions` (P5).
- **New records** are inserted with `stage` = new (P6).
- **Check:** resolve_new for a new request; insert SR-001 on approval; dry-run submit, start (blocked without
  priority), resolve (warn); validate with `stage`; real runs only on approval; offer to delete SR-001 at the end.
