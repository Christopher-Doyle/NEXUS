# API reference

The API is local only and binds to `127.0.0.1` by default. Mutating requests
require `X-Nexus-Intent: local`; browser requests must have a permitted local
Origin. This is a single-owner development boundary, not a remote access
authentication scheme.

| Method | Route | Behaviour |
| --- | --- | --- |
| GET | `/health` | Process liveness |
| GET | `/ready` | Database connection check |
| POST | `/api/v1/tasks` | Create a draft task |
| GET | `/api/v1/tasks` | List tasks with bounded pagination, `q` goal search and `state` filter |
| GET | `/api/v1/tasks/{id}` | Read a task and its steps |
| DELETE | `/api/v1/tasks/{id}` | Confirmed deletion of an inactive task and its NEXUS-owned files |
| POST | `/api/v1/tasks/{id}/plan` | Generate the deterministic demo plan |
| PATCH | `/api/v1/tasks/{id}/steps` | Replace a plan with a matching version |
| GET | `/api/v1/model/status` | Check configured local Ollama model |
| GET | `/api/v1/models` | Installed local Ollama models and reachability, for the model picker |
| GET/PATCH | `/api/v1/settings` | Read and update local model, planning style, timeout and retention preferences |
| GET | `/api/v1/worker/status` | Recent worker heartbeat and active process count |
| POST | `/api/v1/tasks/{id}/start` | Queue a reviewed plan |
| POST | `/api/v1/tasks/{id}/pause` | Pause after the current step |
| POST | `/api/v1/tasks/{id}/resume` | Resume a paused task |
| POST | `/api/v1/tasks/{id}/cancel` | Cancel an active task |
| GET | `/api/v1/tasks/{id}/events` | SSE event stream with cursor replay |
| GET | `/api/v1/tasks/{id}/journal` | Event history in 500-event cursor pages (`?after=<last id>`) |
| GET | `/api/v1/tasks/{id}/executions` | Bounded tool receipts with version, timing, hashes and safe result metadata |
| GET | `/api/v1/tasks/{id}/recovery` | Inspect an uncertain report write and compare its exact expected digest |
| POST | `/api/v1/tasks/{id}/recovery` | Accept a matching existing report or acknowledge that no report exists |
| GET | `/api/v1/tasks/{id}/artifacts` | Artifact metadata |
| GET | `/api/v1/artifacts` | Paginated artifact library |
| GET | `/api/v1/approvals` | Pending approvals |
| POST | `/api/v1/approvals/{id}/decision` | Decide an exact approval scope |
| GET | `/api/v1/artifacts/{id}` | Verified artifact download |

The History page can download one task's JSON record. It combines the task,
journal (up to 500 events), execution receipts (up to 100) and artifact
metadata from these read endpoints. The export is a browser snapshot, not an
atomic database backup; it excludes source file contents and artifact bytes.

The checked-in [OpenAPI schema](openapi.json) is generated from the running
FastAPI contract with `python scripts/export_openapi.py` from `services/api`;
CI checks that it remains current. Interactive OpenAPI is at `/docs` while
the API runs. `POST /plan` accepts
`{"mode":"demo"}` or `{"mode":"ollama"}`. Ollama requires `OLLAMA_MODEL` in
the environment; no model is downloaded automatically. The worker must run in
a separate process for queued tasks to progress. API responses include a
correlation ID for HTTP and validation errors.
Validation errors include bounded `fields` entries with a field path, message
and type, without echoing the submitted body.
Mutation rate limits return 429 and `Retry-After`. Unexpected errors return a
generic 500 body with a correlation ID; exception text is not sent to the client.
Mutating request bodies are limited to 512 KiB before JSON parsing; larger
bodies return 413, including when sent without `Content-Length`.

Started tasks include `deadline_at`. `TASK_TIMEOUT_SECONDS` defaults to 3600
and may be set from 60 to 86400. The deadline prevents new tool dispatch and
approval after expiry; it does not interrupt an in-flight operation.
The separate registry timeout kills a stalled worker child. Execution receipts
record `ToolTimeout`; the journal emits `tool_timeout`. A report timeout
requires recovery inspection before the file is accepted or confirmed absent.

`search_local_docs` is a read-only plan tool. It searches only the task's
selected Markdown and text files, returning at most 20 line excerpts. A user
can add the step during plan review and provide the literal search text.

The event stream sends each event with an SSE `id`. On reconnect, a client can
send `Last-Event-ID: <last processed id>` or use `?after=<id>` to replay later
events, in batches of 100. Browser `EventSource` reconnects with its last ID;
the cockpit also refreshes task, journal and receipts on reconnect or stream
error. A new client should first read the task and journal snapshot, then
open the stream using the last journal event ID. The journal endpoint returns
up to 500 events after a cursor; the web client follows cursor pages through
the whole task journal, with a 10,000-event display guard.

`fetch_url` is a high-risk plan tool. Task creation must grant both the
`fetch_url` capability and `network_access: true`; both are off by default.
The plan step accepts a full public `https://` URL and requires an exact-step
approval before execution. The worker validates public DNS answers, pins the
TLS connection to the validated address, confines redirects to the same
origin, accepts only text/HTML/Markdown and reads at most 64 KiB. The registry
timeout is 15 seconds; an uncertain fetch is not automatically retried.
Fetched text can be cited by a later `write_report` step. URLs and source
text are stored in task data; do not put credentials in URLs.

`DELETE /tasks/{id}` requires `{"confirm_id":"<same task ID>"}` and returns
204. Active tasks must be cancelled before deletion. Selected external
workspaces are not deleted.

`PATCH /settings` accepts `ollama_model`, `planning_style` (`concise` or
`detailed`), `ollama_timeout_seconds` (10–180),
`task_timeout_seconds` (60–86400) and `retention_days` (0, 30, 90 or 365).
Zero retains records until manual deletion. The local worker checks at startup
and about once an hour, pruning up to 20 terminal tasks per pass when enabled.
Only completed, failed and cancelled tasks whose completion time is older
than the selected period are eligible. Values persist in SQLite. Workspace
grants and the Ollama endpoint remain operator environment settings.

Execution receipts persist the registered tool version at dispatch. The
`/executions` response omits source file contents and validates stored result
schemas before returning metadata. Historical receipts remain tied to the
version that produced them.

Recovery applies only to a failed task with a `needs_review` report step and
execution. The POST body contains `step_id`, `expected_sha256` from the GET
inspection, and `decision` (`accept_existing` or `confirm_absent`). A matching
file is checked against the report rebuilt from verified read receipts before
an artifact record is restored. A missing file can be acknowledged without
retrying the write. Mismatched or redirected files cannot be accepted.
When a report is accepted, unfinished dependent steps are queued if the task
deadline has not expired. An expired task stays failed with its verified
artifact available for download.

## Installed models

`GET /api/v1/models` reads Ollama's `GET /api/tags` from the configured
loopback endpoint. It uses the same local-origin restriction, 3-second
timeout (1-second connect) and `trust_env=False` as the status check. It never
pulls, deletes or downloads a model, and it never contacts a non-local host.
The response is always 200, so the picker can show why the list is empty:

```json
{
  "status": "ready",
  "reachable": true,
  "message": "2 installed models",
  "configured_model": "qwen3.5:9b",
  "configured_installed": true,
  "models": [
    {
      "name": "qwen3.5:9b",
      "group": "qwen3.5",
      "family": "qwen3",
      "parameter_size": "9.2B",
      "quantization": "Q4_K_M",
      "size_bytes": 6600000000,
      "modified_at": "2026-11-02T10:15:00+02:00",
      "selectable": true
    }
  ]
}
```

`status` values:

- `ready`: models are listed.
- `empty`: Ollama is running but has no models; install one with `ollama pull <model>`.
- `unreachable`: nothing answered, or the endpoint is not a local HTTP origin.
- `invalid`: Ollama answered with an error or with JSON NEXUS could not read.

`group` is the tag's repository name (`qwen3.5` for `qwen3.5:9b`); the picker
shows one card per group. `family` is the architecture Ollama reports, which can
differ (a `deepseek-r1` tag may report `qwen2`). Missing or malformed optional
fields are returned as `null`, never guessed. `selectable` is false for names
that `PATCH /settings` would reject. Saving a choice still goes through
`PATCH /settings` with `ollama_model`. The list is capped at 200 entries.
