# ADR 0002: Synchronous planning for v1

Status: accepted for v1 (2026-12-08). Supersedes the earlier "temporary" status.

## Context

The design specification describes plan generation as a durable asynchronous
operation (`POST /plan` returning 202 with `state=planning`). During the local
MVP the planner was implemented as a bounded synchronous request: the handler
calls the deterministic planner or the local Ollama adapter, validates the
result, and returns the reviewed plan in the same response. The original ADR
required moving this to a durable job before v1.

## Decision

v1.0.0 shipped with synchronous planning, and it stays that way for the v1
line. Reasons:

- Planning has no side effects. It reads task metadata, calls a loopback model
  with `trust_env=False`, and validates the plan before saving it. If the
  request fails, it can be retried without reconciliation, unlike tool
  execution, which already runs in the leased worker.
- The request is bounded. The model call has a configurable timeout
  (10–180 seconds, default 90), a capped generation length and at most one
  repair attempt. Planning also has its own rate-limit bucket.
- There is one owner on loopback. Blocking one browser request while a local
  model generates is acceptable, and the UI shows a pending state for it.
- A job would add a second queue, cancellation semantics and recovery states
  for an operation that never needs them for correctness.

The state machine keeps the `planning` state. The handler moves through
`planning` and on to `review_required` in one transaction, so clients never
observe it between requests.

## Consequences

- `POST /plan` still returns 202 with the reviewed task, not an
  intermediate `planning` snapshot.
- A slow model holds one HTTP request open up to the configured timeout.
- Closing the browser during planning abandons the request. Nothing is saved
  unless the plan validated.

## Future work

Move planning to a background job when any of these become true: planning
takes multiple model calls, planning needs to survive a browser disconnect, or
more than one operator shares an instance. The job would reuse the worker's
leased-record pattern, expose `planning` through the existing SSE stream, and
support cancellation.
