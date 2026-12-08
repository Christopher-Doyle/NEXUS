# Local user guide

NEXUS is a single-owner local application. Follow [local setup](development.md)
to start the API, worker and web client. Keep the API and web client on their
documented loopback addresses; this is not a multi-user server.

## Find your way around

The sidebar links to **Overview**, **New task**, **History**, **Artifacts** and
**Settings**. Collapse it to icons with the button at its foot; the choice is
remembered in this browser. On a narrow window the sidebar becomes a menu
behind the button at the top left. The top bar shows where you are and three
status lights: the API, the background worker and the planning model. Select
the model light to open its settings.

**Overview** shows task counts, approvals waiting on you, reports produced and
whether the worker is running. **Needs your attention** lists every paused
action with a link to review it. When tasks were created in the last 14 days,
an activity chart appears, with the same numbers available as a table.

## Create and run a task

1. Choose **New task**. The wizard has five steps, and you can go back to any
   step you have completed:
   - **Objective**: describe the outcome. Open **Advanced** for constraints
     (one per line) and a success criterion.
   - **Sources**: the synthetic demo notes, up to five attached `.md` or `.txt`
     files (64 KiB each), or a folder the operator listed in
     `APPROVED_WORKSPACES`.
   - **Capabilities**: reading the sources and writing the report are always
     on. Text search is optional. **Fetch public HTTPS text** is off unless you
     switch it on; each fetch still needs your approval.
   - **Model**: keep the deterministic demo planner or choose an installed
     Ollama model (see below).
   - **Review & create**: check the summary and what the task may do, then
     choose **Create task**.
2. On **Plan review**, choose **Generate plan**. Each step card shows its tool,
   risk, whether it needs approval, and which steps it follows. Edit a
   description, open **Arguments** to change the file, search text or URL, and
   reorder steps with the arrow buttons. **Save plan** keeps your edits; any
   earlier approval must then be given again.
3. The bar at the bottom says how many steps run on their own and which will
   stop for you. Choose **Start execution**.
4. The cockpit shows the task state, a progress bar and whether live updates
   are connected. When a step needs you, the amber **Approval required** panel
   names the exact file or URL, the step and its scope hash. **Approve write**
   or **Approve request** lets exactly that action run; **Reject** stops the
   task without it.
5. The tabs below hold the record: **Timeline** (each step and its state),
   **Receipts** (one row per tool attempt; expand a row for its timings,
   argument hash, idempotency key and result), **Journal** (every recorded
   event) and **Artifacts** (the verified report).
6. **Pause** stops dispatch after the current step and **Cancel task** prevents
   later actions after a confirmation. An in-flight action may finish first.
   If a report write was interrupted, the cockpit's recovery panel lets you
   accept only an exactly matching report or confirm that the file is absent.

The report quotes and cites source excerpts; it does not verify their claims.
The model proposes steps but cannot add permissions. If a model proposes an
unknown file or tool, correct the plan or use the deterministic demo.

## Choose a planning model

Settings and the wizard's **Model** step show **Choose your model**: one card
for the deterministic demo planner and one card per model family installed in
Ollama on this computer. Move between cards with the arrow buttons, a swipe,
the dots, or the Left and Right arrow keys. Selecting a card shows its
installed variants with their size and quantisation; pick one and choose
**Use this model**. The choice is saved as your default. Each card's emblem
is generated from the family name; NEXUS does not use vendor logos.

If Ollama is not running, the picker says so and offers **Check again**. If
no models are installed it suggests `ollama pull`. NEXUS never downloads a
model and only contacts the local Ollama endpoint.

## Artifacts and history

**Artifacts** lists every report with its size, date, source task and a
**Verified** badge with the truncated SHA-256; the copy button copies the full
value. **Preview** opens the report in a side panel with **Download report**.
NEXUS checks the digest again on every download. With two or more reports,
**Compare reports** shows added and removed lines between any two.

**History** lists every task. Search the goal text, filter by status, sort by
any column and page through results. **Export** downloads a JSON record with
metadata, the bounded journal, receipts and artifact records; it is not a full
backup and does not include report bytes. See
[operations and backup](operations.md) for a complete backup. The delete
button asks for confirmation and removes the task, its journal, receipts,
NEXUS-owned inputs and reports.

## Settings

Settings has foldable sections:

- **Model**: the model picker described above.
- **Planning**: concise or detailed local-model plans, and the model planning
  timeout (10 to 180 seconds).
- **Task deadline**: how long a task may dispatch new actions (60 to 86,400
  seconds).
- **Retention**: off by default. A 30, 90 or 365 day period, confirmed in a
  dialog, lets the worker delete completed, failed and cancelled tasks older
  than that, with their NEXUS-owned files. External folders are never touched.
- **Appearance**: dark (default) or light. The choice applies immediately and
  is stored in this browser only.

**System boundaries** summarises limits set outside the screen: model
availability, the number of approved folders, and the HTTPS fetch policy.

Public HTTPS fetch is optional and off per task by default. Only public port
443 text targets are supported, with bounded redirects and response size.
Avoid credential-bearing URLs: URLs and fetched text are kept in local task
data. A request with an uncertain outcome is not replayed automatically.

For errors, use the correlation ID returned by the API and follow the
[troubleshooting guide](troubleshooting.md).
