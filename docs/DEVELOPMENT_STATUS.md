# NEXUS development status

## Milestone and measured progress

**v1.0.0 is released.** The tag `v1.0.0` points at `0d7efc8` and the GitHub
release was published on 2026-11-18 after the release candidate's API, web and
browser CI jobs passed. The owner accepted the documented v1 scope and security
limitations on 2026-11-18. The project is MIT-licensed (`LICENSE`) and uses
Semantic Versioning. The backend version is defined once in
`services/api/app/__init__.py`; `apps/web/package.json` must match it, and a
backend test enforces that.

Post-v1 work is on the `feat/ui-redesign` branch: frontend restructure,
design system, visual model picker and screen redesign. It is unreleased.

The design specification has 10 P0 IDs: NX-F01 through NX-F07 and NX-N01
through NX-N03. All ten have verified baseline behavior, so functional P0
progress is **10/10 = 100%**. This number does not imply a release-ready
application or passing all security gates.
The [v1 requirement matrix](v1-requirement-matrix.md) records each ID and
cross-cutting acceptance gap against actual code and test evidence.

## Implemented

- FastAPI and React/Vite local application with seven explicit database migrations.
- Task creation with constraints, bounded text attachments or an approved local
  folder; deterministic plan generation, editing, version checks and state transitions.
- Optional Ollama planning with structured JSON, local endpoint restriction,
  configurable bounded timeout, capped generation, one repair attempt and
  availability check. The installed `qwen3.5:9b` model produced a validated
  synthetic two-step plan in a direct adapter check.
- Separate worker process with four allowlisted tools: bounded text read,
  bounded search of selected local files, exact-approved public HTTPS text
  fetch, and approval-gated Markdown report write. HTTPS remains off unless
  the task explicitly grants it.
- Selected local document search now has a read-only provider interface. The
  only production provider remains the bounded local Markdown/text scanner.
- Explicit registry declares each tool's version, input and output schema,
  permission, risk, timeout, output limit, retry and idempotency behavior.
  Safe reads have at most three total attempts. Worker responses are
  schema-checked and size-bounded before persistence.
- Execution records, idempotency hashes, approval scope hashes, append-only
  events, SSE replay, artifact metadata and verified download.
- Journal history uses 500-event cursor pages. The web client follows pages
  for cockpit and task-history export, with a 10,000-event display guard.
- Persisted tool versions and a cockpit receipt view with attempts, timing,
  state, hashes, error codes and validated result metadata. Source text is
  omitted from receipt responses.
- Exported Markdown reports include numbered source citations, line ranges
  and content hashes. A mismatched stored read receipt blocks the write.
- Worker heartbeat with a 10-second liveness window and dashboard status.
- A configurable one-hour default task dispatch deadline is stored with each
  started task. Expired queued, paused and approval-waiting tasks fail before
  another tool action; approval and report-write boundaries recheck it.
- The production worker supervises each action in a killable child process.
  Local tools have five-second timeouts and HTTPS fetch has a 15-second
  timeout beginning at the tool call. Timed-out
  reads fail with `ToolTimeout`; uncertain report writes stop for reconciliation,
  whether a file was created or not.
- Dashboard, task composer, plan review, execution cockpit and persisted task
  history with search, status filtering and pagination. The cockpit includes a
  timeline, approval controls, journal and artifact links.
- A mobile navigation menu opens on demand, closes after navigation and
  exposes its expanded state to assistive technology.
- Optional light appearance is stored per browser. Dark remains the default;
  a mobile Settings axe check covers light-theme contrast and persistence.
- Paginated artifact library with links to the source task and verified downloads.
- The artifact library previews verified report text in-app with a 512 KiB
  client bound, while preserving a separate download and source-task link.
- The library compares two verified Markdown reports on the same page using
  an in-app line diff, bounded to 200 lines per report. Keyboard focus and
  screen-reader line labels accompany added and removed lines.
- Confirmed deletion of inactive tasks removes their database journal,
  execution records, NEXUS-owned inputs and artifacts. External approved
  workspaces are excluded from cleanup.
- Optional 30, 90 or 365 day retention prunes old terminal tasks and their
  NEXUS-owned files in batches of 20 when the worker runs. Default zero keeps
  records until manual deletion; the Settings page confirms enabling cleanup.
- Read paths reject drive, UNC, device, alternate-stream and control-character
  syntax across platforms. Local folder grants require absolute paths. Reads
  and artifact downloads compare the opened file identity with the validated
  path before consuming bytes. Deletion now covers actual uploaded workspace
  directories as well as legacy input directories.
- An uncertain report write has a recovery inspection and cockpit action.
  The operator can accept an on-disk file only when it exactly matches the
  report rebuilt from verified read receipts, or confirm that no file exists.
  Accepted reports requeue dependent steps if the task deadline is still valid.
- On POSIX, report creation now pins a no-follow directory handle and creates
  the file relative to it with exclusive flags. Windows retains checked-path
  creation; a hostile same-user process remains outside the supported trust
  boundary on both platforms.
- Local settings page persists the chosen Ollama model, planning timeout,
  a bounded concise/detailed planning style, task dispatch deadline and
  retention period. Operator-approved workspace paths and the loopback
  endpoint remain environment-only.
- Local mutation rate limits and redacted, correlated 500 responses. Planning
  has a separate request bucket; the limiter is in-process and resets on restart.
- The web API client displays named validation fields and includes the local
  correlation reference on server errors so operator logs can be matched.
- Checked-in generated OpenAPI contract with a CI drift check. Validation
  errors identify bounded field paths without echoing the submitted body.
  The cockpit refreshes persisted state and shows reconnect status if its SSE
  stream drops; the API supports `Last-Event-ID` and `after` replay.
- User, troubleshooting and operations guides now document the tested local
  workflow, consistent stopped-service backup, restore procedure and logical
  deletion limits. A release checklist names outstanding acceptance gates.
- README now identifies implemented capabilities, gives a short local launch
  path and links the detailed operator guides and release gates.
- Security review fixes reject ungranted network access, bound each task
  constraint, redact filesystem exceptions from journal errors and escape
  untrusted HTML in exported reports. Findings and open risks are tracked in
  [the local security review](security-audit.md).

## Incomplete

- Public HTTPS text fetch is implemented with exact approval and SSRF tests;
  one owner-approved `https://example.com/` request completed in an isolated
  task with one outbound call after approval. General document parsers remain
  out of scope for the current text tools.
- SQLite scheduling uses an immediate transaction and active step leases.
  Two Windows processes completed a shared 12-task queue with one execution
  per task. The task deadline stops future tool dispatch; the registered tool
  timeout kills a stalled action. Pause/cancel during reads and cancellation at the
  report write boundary are covered by tests.
- The supervisor has a 30-second startup bound before a tool reports its
  start. A child lost before that point still uses the durable lease recovery
  path; broader process fault injection remains a release gate.
- The primary approved and rejected workflows pass isolated Playwright tests
  from a fresh migrated database. Automated WCAG A/AA checks pass on the
  dashboard, task form, settings, plan review and completed cockpit. Manual
  assistive technology review remains unverified. Automated keyboard
  focus order and Enter submission pass for the task form. The separate
  clean-checkout setup and opt-in browser Ollama plan test passed.
- The local security review documents remaining limitations. There is no
  bulk task export UI or secure erasure of SQLite pages and backups yet.

## Checks executed

- Fresh-database E2E setup applied all seven migrations through
  `f6a916c64f20`.
- A targeted prior-schema migration test upgraded an existing execution from
  `a721d11d5509` to head, preserved its receipt, backfilled tool version 1,
  and passed SQLite integrity and foreign-key checks.
- A separate local checkout succeeded. Offline installation found uncached
  packages; after approval, `uv sync --extra dev` and `npm ci` installed the
  lockfile dependencies. The clean frontend production build and all seven
  documented database migrations passed. The initial backend run found a
  line-ending assumption in a report assertion. After correcting it and
  updating the checkout to `13e1643`, 77 backend tests passed with three
  Windows symlink skips; Ruff, three frontend tests and six standard browser
  tests passed (one opt-in Ollama test skipped).
- An isolated backup/restore check migrated a temporary database, saved a
  synthetic artifact and an expired read lease, copied and restored the
  stopped data directory, reran migrations, verified the artifact download
  digest and completed the restored read on attempt two. CI runs this gate.
- `python -m pytest -q`: 102 passed, four POSIX/symlink skips on this Windows host,
  one dependency deprecation warning.
- `ruff check app tests`: passed.
- `npm run build`: passed.
- `npm test`: seven frontend tests passed, including bounded report diff checks.
- `npm run test:e2e`: twelve standard browser tests passed with installed Chrome, fresh
  temporary SQLite database, API, worker and web client. The mobile Settings
  path persists a deadline after reload without horizontal overflow at 390px.
  It also confirms and persists a 30-day retention choice after reload.
  Automated WCAG A/AA checks pass on five core views after correcting the
  plan reorder buttons' accessible names.
- The refreshed synthetic screenshots show the fully generated plan, scoped
  approval, completed cockpit, loaded overview, two-report comparison and
  mobile light Settings. The screenshot run passed all nine standard browser
  tests, with the opt-in Ollama case skipped. Mobile light-mode axe checks
  found no WCAG A/AA violations, and the preference survived reload.
- Three additional light-theme browser checks found no automated WCAG A/AA
  violations on the dashboard, task form and Settings page.
- The report comparison browser test confirms keyboard Tab navigation from
  Before to After to the scrollable, labelled diff list.
- A keyboard-only task-form path verified focus order through all fields and
  submitted with Enter to reach plan review.
- With `NEXUS_E2E_OLLAMA_MODEL=qwen3.5:9b`, all 13 browser tests passed on
  the current checkout;
  the installed model generated a plan, the supervised worker executed it,
  the report write was approved and the task completed.
- The browser flow downloads a per-task JSON history export and checks its
  task state, journal, report execution receipt and artifact metadata.
- `npm audit` reported zero vulnerabilities on 2026-12-08, so the temporary
  `picomatch` GHSA-fc5q-39xc-vjpf exception was removed. The audit policy now
  fails on any high or critical finding.
- Browser smoke test: task creation, plan review, approval, report artifact,
  persisted history after API restart, and rejection with no artifact passed.
  Four synthetic screenshots were captured and visually inspected.
- Threaded worker claim test: one read execution across simultaneous calls.
  Multi-process test: two workers, 12 tasks, 12 single-attempt executions.
  SSE test: `Last-Event-ID` replays the next event. Pause and cancel during
  an active read leave later steps pending. Local search tests cover scope,
  typed arguments and result bounds.
- Report cancellation race tests: a cancellation committed before the write
  boundary prevents output; a cancellation during a locked write waits and
  receives a conflict after the task completes.
- Report export test: source citations include line ranges and verified read
  hashes; a tampered read receipt prevents an artifact. Browser E2E checks
  the downloaded report contains its citation section.
- Expired read lease recovery stops with `RetryExhausted` after the third
  attempt, without dispatching another tool call.
- A spawned worker process was terminated inside an active read. After its
  lease expired, a second worker completed the same step on attempt two.
- Another worker process was terminated after creating a report file but
  before committing its artifact record. Recovery left one file and one
  execution and flagged the write for review without replaying it.
- Recovery API tests cover exact-match acceptance, stale digest rejection,
  absent-file acknowledgement, mismatched-file refusal, resumed dependent
  steps and deadline-guarded recovery. The real killed-write test reconciles
  its on-disk report to completion.
- Receipt API test verifies tool version, execution metadata and exclusion
  of read contents; browser E2E checks the receipt view.
- Platform-neutral path tests cover Windows and POSIX absolute paths,
  traversal, UNC and device syntax, alternate streams and control characters.
  A file-swap test rejects a changed selected file; an artifact-swap test
  rejects a changed download. Approved local folders still work. Deleting a
  draft task removes the uploaded input files actually created by the API.
  Linux CI exercises the redirected-upload-root test skipped on this Windows
  host.
- Artifact and deletion-directory symlink redirection is rejected in code.
  The real symlink tests are skipped locally because directory symlinks are
  unavailable here; Linux CI will exercise them.
- Retention test: exact confirmation and inactive-state checks; deletion of
  task records, inputs and artifacts leaves the selected external workspace intact.
- Age-based retention test: default zero preserves data; enabling 30 days
  removes an old completed task and its owned report while preserving a recent
  task, an old draft and the selected external workspace. A worker-startup
  integration test confirms the saved retention choice triggers pruning.
- Settings test: preferences persist and a newly started task receives the
  configured deadline.
- API error tests: local mutation rate limiting returns `Retry-After`; an
  unexpected failure returns a correlation ID without exposing exception text.
  Mutating bodies above 512 KiB return 413 with and without `Content-Length`.
- Timeout tests terminate stalled read and report child processes, preserve
  cancellation, and verify before-write and after-write reconciliation.
  The standard browser tests pass with the supervised production worker.
- Security tests cover Host, Origin and intent rejection, explicit network
  denial, bounded constraints, HTML escaping and journal path redaction.
- A standalone HTTPS policy rejects ambiguous URLs, mixed public/private
  DNS answers, private/cross-origin redirects and oversized responses in
  mocked tests. The TCP connection is pinned to the validated public address
  while TLS checks the original hostname. An API/worker test verifies exact
  approval and no automatic replay after an uncertain request. Another test
  produces a cited report from approved mocked HTTPS text. The browser test
  grants the tool, rejects HTTP syntax and denies the pending HTTPS request
  before any outbound call.
- `scripts/measure_local.py` ran against an isolated migrated SQLite database
  and loopback API on Windows 11 / Python 3.13.16. For 100 sequential requests,
  `/health` median/p95/max was 1.09/1.38/4.16 ms and `/ready` was
  1.16/1.44/1.60 ms. Ten synthetic task creates measured 3.59/5.17/15.97 ms.
  These are one-host smoke timings, not throughput or capacity claims.
- A four-client sample of 100 `/ready` requests on the same Windows host had
  3.45 ms median, 4.60 ms p95 and 24.41 ms maximum, with 1041.4 requests per
  second across that short sample. This does not test sustained load or
  multi-user behavior.
- A later 30-second, four-client `/ready` sample on Windows 11 / Python
  3.13.16 completed 34,837 requests with zero errors, 3.41 ms median,
  4.27 ms p95 and 23.41 ms maximum, about 1,161.2 requests per second.
  This is loopback database-readiness throughput on one host, not task
  execution or multi-user capacity.
- `python scripts/measure_worker.py --tasks 40` used a fresh migrated SQLite
  database, synthetic local notes and the production supervised worker on
  Windows 11 / Python 3.13.16. All 40 tasks completed with 40 single-attempt
  receipts in 46.73 seconds (0.86 tasks/second), with no failed or pending
  steps. This is a bounded one-worker sample, not a capacity guarantee.
- An isolated migrated task with only one `fetch_url` step reached completed
  after exact approval for `https://example.com/`. The one-shot harness
  counted zero outbound requests before approval and exactly one after;
  the receipt contained source URL and SHA-256 without source text in the
  receipt response. This exercised the direct task worker path, not the
  supervised child on a live connection. The owner-approved one-time public
  authorization is consumed.
- On 2026-11-18, the owner approved a 30-day exception solely for
  `picomatch@4.0.7` advisory GHSA-fc5q-39xc-vjpf in the development-only
  Vite/Vitest tree. On 2026-12-08 `npm audit` no longer reported it, and the
  exception was removed from `scripts/audit-dependencies.mjs`.

Remote CI for the release-evidence checkpoint (`891a657`) passed API and browser
jobs but failed the web job at the new `picomatch` dependency audit. The
worker-startup clock issue found in the earlier Linux run is fixed and
covered by a 100-second monotonic-clock test.
Ollama is installed with
two local models. A real `qwen3.5:9b` readiness check passed and a direct
adapter call returned a validated read/write plan. The first 30-second call
and a 90-second call without generation controls timed out; the bounded
no-thinking call completed in about four seconds. The opt-in browser plan
journey passed in 22 seconds with the same installed model. Execution of a
model-generated plan now completes in the opt-in browser workflow after the
planner was constrained to the task's actual selected filenames. The first
full run exposed a hallucinated read path; that validation was added and the
next full run passed.

## UI redesign checks — 2026-12-09 (`feat/ui-redesign`, local only)

Run on Windows 11 in this checkout; nothing was pushed, so CI has not run on
this branch. Browser tests used Google Chrome with
`NEXUS_E2E_TIMEOUT_SCALE=3` because tool child processes start slowly on
this host.

- `npm run lint`, `npm run format:check`, `npm run build`: passed.
- `npm test` (Vitest): 27 tests passed in 7 files, including table sorting,
  model catalog grouping, model emblems, activity bucketing and UTC timestamp
  parsing.
- `node scripts/run-e2e.mjs` with screenshot capture: 28 passed, 1 skipped
  (the opt-in Ollama test; Ollama is not installed here). The suite covers
  the component harness (carousel keyboard, selection and edge buttons, tabs,
  accordion, data table sorting, dialog focus), the five-step wizard, the
  model picker without Ollama, approve and reject runs, report comparison,
  mobile Settings, and axe WCAG 2.2 A/AA checks on every screen in both
  themes with a 390px overflow check.
- `ruff check app tests`, `scripts/export_openapi.py --check`: passed.
- `pytest -q`: 115 passed, 4 skipped (POSIX and symlink tests on Windows),
  1 dependency deprecation warning.
- `npm audit` and `npm audit --omit=dev`: 0 vulnerabilities.
  `scripts/audit-dependencies.mjs`: pass.

The earlier mobile Settings failure was one browser stall during a full run.
It recorded no frames after the menu opened. It did not recur in two later
full runs or in isolated probes in Chromium and Chrome. If it returns in CI,
the trace is the place to start.

Manual Narrator, keyboard and physical-device checks have not been repeated
for the redesign.

## Manual owner verification — 2026-11-18

The owner ran NEXUS locally, successfully created and executed tasks with
approval-gated report writes, opened a generated report in Downloads and
compared two reports in the artifact view. The owner stated that a task was
planned with Ollama; a previously recorded automated browser suite also
verified installed-model planning and execution. The owner reported that
keyboard navigation worked and Windows Narrator announced buttons, labels
and status messages. The owner then reported a successful Chrome 400px responsive-emulation
navigation check after being asked to include Narrator. These are
owner-attested manual checks, not independent accessibility certification
or testing on a physical mobile device.

At commit `75a7151`, all three GitHub Actions CI jobs passed, including the
owner-approved, advisory-specific temporary development-tool audit policy
and the separate production dependency audit. The final release candidate
must be verified again after any further changes.

## Version control

`v1.0.0` is tagged at `0d7efc8` and published. The one-shot publication
workflow (`publish-v1.yml`, which held `contents: write`) was removed after
use. Development continues on feature branches; nothing is pushed or tagged
without an explicit owner decision.

## Known risks

Local Host, Origin and explicit intent checks protect mutations in the
single-owner development setup; they are not remote authentication. The
worker stops uncertain writes for operator reconciliation in the cockpit.
The report quotes and escapes local source text without treating it as
instructions or making unsupported claims. App-owned report writes still
have a same-user directory-swap race; SQLite deletion is not secure erasure.

## Exact next task

Finish and review the `feat/ui-redesign` branch: frontend restructure with
lint and format gates, the OKLCH design system, the visual Ollama model picker
backed by `GET /api/v1/models`, and the redesigned screens. Then run the full
CI on the pushed branch and repeat the owner's manual Narrator, keyboard and
mobile checks, which the material UI change requires, before merging to `main`.
