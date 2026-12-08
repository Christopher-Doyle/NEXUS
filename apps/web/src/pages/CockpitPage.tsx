import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Ban,
  CirclePause,
  CirclePlay,
  FileCheck2,
  FileWarning,
  History,
  ListOrdered,
  Receipt,
  Archive,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { Badge } from '../components/Badge'
import { Card, CardHeader } from '../components/Card'
import { CopyableHash } from '../components/CopyableHash'
import { DataTable } from '../components/DataTable'
import { ConfirmDialog } from '../components/Dialog'
import { Disclosure } from '../components/Disclosure'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { SkeletonRows } from '../components/Skeleton'
import { StatusChip, statusTone } from '../components/StatusChip'
import { Tabs } from '../components/Tabs'
import { useToast } from '../components/Toast'
import { ApprovalPanel } from '../features/cockpit/ApprovalPanel'
import { eventLabel, type SearchResult } from '../features/cockpit/eventLabel'
import { stepTarget, toolInfo } from '../features/plan/toolInfo'
import { TERMINAL_STATES } from '../features/task/taskRoutes'
import { api, type Approval, type ExecutionReceipt } from '../lib/api'
import { formatBytes, formatDateTime, formatDuration } from '../lib/format'

type Live = 'connecting' | 'live' | 'reconnecting' | 'closed'

const DONE_STEP_STATES = ['completed', 'skipped']

export function CockpitPage() {
  const { id } = useParams()
  const notify = useToast()
  const [connection, setConnection] = useState<Exclude<Live, 'closed'>>('connecting')
  const [tab, setTab] = useState('timeline')
  const [confirmCancel, setConfirmCancel] = useState(false)
  const queryClient = useQueryClient()
  const task = useQuery({
    queryKey: ['task', id],
    queryFn: () => api.getTask(id!),
    enabled: Boolean(id),
  })
  const terminal = TERMINAL_STATES.includes(task.data?.state || '')
  const live: Live = !id || terminal ? 'closed' : connection
  const approvals = useQuery({
    queryKey: ['approvals'],
    queryFn: api.approvals,
    refetchInterval: terminal ? false : 5000,
  })
  const journal = useQuery({
    queryKey: ['journal', id],
    queryFn: () => api.journal(id!),
    enabled: Boolean(id),
  })
  const executions = useQuery({
    queryKey: ['executions', id],
    queryFn: () => api.executions(id!),
    enabled: Boolean(id),
  })
  const artifacts = useQuery({
    queryKey: ['artifacts', id],
    queryFn: () => api.artifacts(id!),
    enabled: Boolean(id),
  })
  const needsRecovery =
    ['failed', 'cancelled'].includes(task.data?.state || '') &&
    task.data?.steps.some(
      (step) => step.state === 'needs_review' && step.tool_name === 'write_report',
    )
  const uncertainNetwork = task.data?.steps.some(
    (step) => step.state === 'needs_review' && step.tool_name === 'fetch_url',
  )
  const recovery = useQuery({
    queryKey: ['recovery', id],
    queryFn: () => api.recovery(id!),
    enabled: Boolean(id && needsRecovery),
  })
  const decision = useMutation({
    mutationFn: ({ approval, value }: { approval: Approval; value: 'approved' | 'rejected' }) =>
      api.decide(approval, value),
    onSuccess: (_result, variables) => {
      notify(
        variables.value === 'approved'
          ? 'Approved. The worker will continue.'
          : 'Rejected. The task will stop.',
      )
      queryClient.invalidateQueries({ queryKey: ['task', id] })
      queryClient.invalidateQueries({ queryKey: ['approvals'] })
    },
  })
  const cancel = useMutation({
    mutationFn: () => api.cancelTask(id!),
    onSuccess: () => {
      setConfirmCancel(false)
      notify('Task cancelled.')
      queryClient.invalidateQueries({ queryKey: ['task', id] })
    },
  })
  const pause = useMutation({
    mutationFn: () => api.pauseTask(id!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['task', id] }),
  })
  const resume = useMutation({
    mutationFn: () => api.resumeTask(id!),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['task', id] }),
  })
  const resolveRecovery = useMutation({
    mutationFn: (value: 'accept_existing' | 'confirm_absent') =>
      api.resolveRecovery(id!, recovery.data!, value),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['task', id] })
      queryClient.invalidateQueries({ queryKey: ['recovery', id] })
      queryClient.invalidateQueries({ queryKey: ['artifacts', id] })
      queryClient.invalidateQueries({ queryKey: ['journal', id] })
      queryClient.invalidateQueries({ queryKey: ['executions', id] })
    },
  })

  useEffect(() => {
    if (!id || terminal) return
    const events = new EventSource(`/api/v1/tasks/${id}/events`)
    const update = () => {
      queryClient.invalidateQueries({ queryKey: ['task', id] })
      queryClient.invalidateQueries({ queryKey: ['journal', id] })
      queryClient.invalidateQueries({ queryKey: ['executions', id] })
      queryClient.invalidateQueries({ queryKey: ['artifacts', id] })
      queryClient.invalidateQueries({ queryKey: ['approvals'] })
    }
    events.addEventListener('update', update)
    events.onopen = () => {
      setConnection('live')
      update()
    }
    events.onerror = () => {
      setConnection('reconnecting')
      update()
    }
    return () => {
      events.removeEventListener('update', update)
      events.close()
    }
  }, [id, queryClient, terminal])

  if (task.isLoading)
    return (
      <div className="page">
        <SkeletonRows rows={5} label="Loading execution" />
      </div>
    )
  if (task.isError || !task.data)
    return (
      <div className="page">
        <EmptyState
          icon={FileWarning}
          title="This task could not be opened"
          tone="danger"
          role="alert"
        >
          <p>{task.error?.message || 'Task not found'}</p>
          <p>
            <Link to="/history">Open task history</Link>
          </p>
        </EmptyState>
      </div>
    )

  const data = task.data
  const pending = approvals.data?.filter((item) => item.task_id === id) || []
  const done = data.steps.filter((step) => DONE_STEP_STATES.includes(step.state)).length
  const total = data.steps.length
  const percent = total ? Math.round((done / total) * 100) : 0
  const actionError =
    decision.error?.message ||
    cancel.error?.message ||
    pause.error?.message ||
    resume.error?.message ||
    resolveRecovery.error?.message

  const timeline = (
    <ol className="timeline">
      {data.steps.map((step) => {
        const tool = toolInfo(step.tool_name)
        return (
          <li key={step.id} className={`timeline__item tone-${statusTone(step.state)}`}>
            <span className="timeline__marker" aria-hidden="true">
              <Icon icon={tool.icon} size={16} weight="semibold" />
            </span>
            <div className="timeline__body">
              <p className="timeline__title">
                <span className="numeric muted">{step.ordinal}.</span> {step.description}
              </p>
              <p className="timeline__meta small muted">
                {tool.label} · <span className="mono">{stepTarget(step)}</span>
              </p>
            </div>
            <StatusChip state={step.state} size="sm" />
          </li>
        )
      })}
    </ol>
  )

  const receipts = (
    <>
      <h2 className="panel-heading">Tool receipts</h2>
      <p className="muted small panel-lead">
        One receipt per tool attempt, bound to the argument hash the worker actually ran.
      </p>
      {executions.isLoading ? (
        <SkeletonRows rows={3} label="Loading tool receipts" />
      ) : executions.isError ? (
        <p role="alert" className="form-error">
          {executions.error.message}
        </p>
      ) : (
        <DataTable<ExecutionReceipt>
          caption="Tool receipts"
          rows={executions.data ?? []}
          rowKey={(item) => item.id}
          initialSort={{ id: 'step', direction: 'ascending' }}
          detailLabel={(item) =>
            `Details for Step ${item.step_ordinal}: ${item.tool_name} v${item.tool_version} · attempt ${item.attempt} · ${item.status}`
          }
          columns={[
            {
              id: 'step',
              header: 'Step',
              numeric: true,
              sortValue: (item) => item.step_ordinal * 100 + item.attempt,
              cell: (item) => item.step_ordinal,
              width: '5rem',
            },
            {
              id: 'tool',
              header: 'Tool',
              cell: (item) => (
                <span className="inline-icon">
                  <Icon icon={toolInfo(item.tool_name).icon} size={16} />
                  <span className="mono">
                    {item.tool_name} v{item.tool_version}
                  </span>
                </span>
              ),
            },
            {
              id: 'attempt',
              header: 'Attempt',
              numeric: true,
              align: 'end',
              cell: (item) => item.attempt,
            },
            {
              id: 'status',
              header: 'Status',
              sortValue: (item) => item.status,
              cell: (item) => <StatusChip state={item.status} size="sm" />,
            },
            {
              id: 'duration',
              header: 'Duration',
              numeric: true,
              align: 'end',
              cell: (item) => formatDuration(item.started_at, item.ended_at),
            },
          ]}
          detail={(item) => (
            <div className="receipt-detail">
              <dl className="facts">
                <div>
                  <dt>Started</dt>
                  <dd>{item.started_at ? formatDateTime(item.started_at) : 'Pending'}</dd>
                </div>
                <div>
                  <dt>Ended</dt>
                  <dd>{item.ended_at ? formatDateTime(item.ended_at) : 'Pending'}</dd>
                </div>
                <div>
                  <dt>Arguments SHA-256</dt>
                  <dd>
                    <CopyableHash value={item.args_hash} label="Arguments SHA-256" />
                  </dd>
                </div>
                <div>
                  <dt>Idempotency key</dt>
                  <dd>
                    <CopyableHash value={item.idempotency_key} label="Idempotency key" />
                  </dd>
                </div>
                {item.error_code && (
                  <div>
                    <dt>Error code</dt>
                    <dd className="mono">{item.error_code}</dd>
                  </div>
                )}
              </dl>
              {item.result && (
                // A scrollable result block must be keyboard focusable (WCAG 2.1.1).
                <pre
                  className="code-block"
                  // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
                  tabIndex={0}
                  aria-label={`Result of step ${item.step_ordinal}`}
                >
                  {JSON.stringify(item.result, null, 2)}
                </pre>
              )}
            </div>
          )}
          empty={
            <EmptyState icon={Receipt} title="No tool has started yet">
              <p>Receipts appear as soon as the worker begins the first step.</p>
            </EmptyState>
          }
        />
      )}
    </>
  )

  const journalPanel = (
    <>
      <h2 className="panel-heading">Execution journal</h2>
      <p className="muted small panel-lead">
        The append-only record of every state change for this task.
      </p>
      {journal.isLoading ? (
        <SkeletonRows rows={4} label="Loading events" />
      ) : journal.isError ? (
        <p role="alert" className="form-error">
          {journal.error.message}
        </p>
      ) : journal.data?.length ? (
        <ol className="journal">
          {journal.data.map((event) => {
            const result = event.payload.result as SearchResult | undefined
            return (
              <li key={event.id} className="journal__item">
                <time className="journal__time numeric" dateTime={event.occurred_at}>
                  {formatDateTime(event.occurred_at)}
                </time>
                <div className="journal__body">
                  <p className="journal__label">{eventLabel(event)}</p>
                  {event.payload.tool_name === 'search_local_docs' && result?.matches && (
                    <Disclosure
                      title={`${result.matches.length} source matches${result.truncated ? ' (limit reached)' : ''}`}
                      className="disclosure--compact"
                    >
                      <ul className="matches">
                        {result.matches.map((match, index) => (
                          <li key={`${match.source}-${match.line}-${index}`}>
                            <span className="mono">
                              {match.source}:{match.line}
                            </span>{' '}
                            {match.excerpt}
                          </li>
                        ))}
                      </ul>
                    </Disclosure>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      ) : (
        <EmptyState icon={History} title="No events yet">
          <p>Events are recorded when the task is queued.</p>
        </EmptyState>
      )}
    </>
  )

  const artifactPanel = (
    <>
      <h2 className="panel-heading">Artifacts</h2>
      {artifacts.isLoading ? (
        <SkeletonRows rows={1} label="Loading artifacts" />
      ) : artifacts.data?.length ? (
        <ul className="artifact-list">
          {artifacts.data.map((item) => (
            <li key={item.id} className="artifact-list__item">
              <Icon icon={FileCheck2} size={20} className="artifact-list__icon" />
              <div className="artifact-list__text">
                <a href={`/api/v1/artifacts/${item.id}`}>{item.filename}</a>
                <p className="small muted">
                  <span className="numeric">{formatBytes(item.size_bytes)}</span> ·{' '}
                  {formatDateTime(item.created_at)}
                </p>
              </div>
              <Badge tone="success" icon={FileCheck2}>
                Verified
              </Badge>
              <CopyableHash value={item.sha256} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Archive} title="No report has been written yet.">
          <p>The report appears here after its write is approved and verified.</p>
        </EmptyState>
      )}
    </>
  )

  return (
    <div className="page">
      <PageHeader
        title="Execution cockpit"
        description={data.goal}
        meta={
          <span className={`live live--${live}`}>
            <Icon icon={live === 'reconnecting' ? WifiOff : Wifi} size={14} weight="semibold" />
            {live === 'live'
              ? 'Live updates on'
              : live === 'reconnecting'
                ? 'Live updates disconnected — reconnecting'
                : live === 'connecting'
                  ? 'Connecting to live updates'
                  : 'Run finished — showing the saved record'}
          </span>
        }
      />

      <Card className="cockpit-head" aria-label="Task state">
        <div className="cockpit-head__row">
          <StatusChip state={data.state} />
          <div className="progress">
            <div className="progress__label small">
              <span>
                <span className="numeric">{done}</span> of <span className="numeric">{total}</span>{' '}
                steps finished
              </span>
              {data.deadline_at && !terminal && (
                <span className="muted">Deadline {formatDateTime(data.deadline_at)}</span>
              )}
            </div>
            <div
              className={`progress__track tone-${statusTone(data.state)}`}
              role="progressbar"
              aria-label="Steps finished"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={done}
            >
              <span className="progress__fill" style={{ width: `${percent}%` }} />
            </div>
          </div>
          <div className="cockpit-head__controls">
            {data.state === 'running' && (
              <button
                className="button button--secondary"
                onClick={() => pause.mutate()}
                disabled={pause.isPending}
              >
                <Icon icon={CirclePause} size={18} weight="semibold" />
                Pause
              </button>
            )}
            {data.state === 'paused' && (
              <button
                className="button button--secondary"
                onClick={() => resume.mutate()}
                disabled={resume.isPending}
              >
                <Icon icon={CirclePlay} size={18} weight="semibold" />
                Resume
              </button>
            )}
            {!terminal && (
              <button
                className="button button--ghost-danger"
                onClick={() => setConfirmCancel(true)}
              >
                <Icon icon={Ban} size={18} weight="semibold" />
                Cancel task
              </button>
            )}
          </div>
        </div>
        {live === 'reconnecting' && (
          <p role="status" className="notice notice--warning">
            Live updates disconnected. Reconnecting and refreshing the journal…
          </p>
        )}
      </Card>

      {pending.length > 0 && (
        <ApprovalPanel
          approvals={pending}
          steps={data.steps}
          pending={decision.isPending}
          onDecide={(approval, value) => decision.mutate({ approval, value })}
        />
      )}

      {uncertainNetwork && (
        <Card tone="hold" aria-labelledby="uncertain-title">
          <CardHeader
            id="uncertain-title"
            title="HTTPS request needs review"
            description="The request may have reached the remote site. NEXUS will not retry it automatically. Inspect the journal and receipt, then create a new task if you choose to try again."
          />
        </Card>
      )}

      {needsRecovery && (
        <Card tone="hold" aria-labelledby="recovery-title">
          <CardHeader
            id="recovery-title"
            title="Report recovery required"
            description="The worker stopped during a report write. NEXUS will not repeat this action automatically."
          />
          {recovery.isLoading ? (
            <SkeletonRows rows={1} label="Inspecting the report file" />
          ) : recovery.isError ? (
            <p role="alert" className="form-error">
              {recovery.error.message}
            </p>
          ) : (
            recovery.data && (
              <div className="recovery">
                <p>
                  <strong className="mono">{recovery.data.filename}</strong> —{' '}
                  {recovery.data.status === 'matches'
                    ? 'File matches the expected report'
                    : recovery.data.status === 'absent'
                      ? 'No report file was found'
                      : 'File needs operator inspection'}
                </p>
                <dl className="facts">
                  <div>
                    <dt>Expected SHA-256</dt>
                    <dd>
                      <CopyableHash
                        value={recovery.data.expected_sha256}
                        label="Expected SHA-256"
                      />
                    </dd>
                  </div>
                  {recovery.data.actual_sha256 && (
                    <div>
                      <dt>Found</dt>
                      <dd>
                        <CopyableHash value={recovery.data.actual_sha256} label="Found SHA-256" />
                      </dd>
                    </div>
                  )}
                </dl>
                <div className="button-row">
                  {recovery.data.status === 'matches' && (
                    <button
                      className="button button--primary"
                      onClick={() => resolveRecovery.mutate('accept_existing')}
                      disabled={resolveRecovery.isPending}
                    >
                      Accept verified report
                    </button>
                  )}
                  {recovery.data.status === 'absent' && (
                    <button
                      className="button button--primary"
                      onClick={() => resolveRecovery.mutate('confirm_absent')}
                      disabled={resolveRecovery.isPending}
                    >
                      Confirm report absent
                    </button>
                  )}
                  {['mismatch', 'unsafe'].includes(recovery.data.status) && (
                    <p role="alert" className="form-error">
                      The saved file differs from the expected report or has an unsafe path. Inspect
                      the local data directory before resolving this task.
                    </p>
                  )}
                </div>
              </div>
            )
          )}
        </Card>
      )}

      {actionError && (
        <p role="alert" className="form-error">
          {actionError}
        </p>
      )}

      <Card className="cockpit-tabs">
        <Tabs
          label="Execution record"
          value={tab}
          onChange={setTab}
          items={[
            { id: 'timeline', label: 'Timeline', icon: ListOrdered, count: total, panel: timeline },
            {
              id: 'receipts',
              label: 'Receipts',
              icon: Receipt,
              count: executions.data?.length,
              panel: receipts,
            },
            {
              id: 'journal',
              label: 'Journal',
              icon: History,
              count: journal.data?.length,
              panel: journalPanel,
            },
            {
              id: 'artifacts',
              label: 'Artifacts',
              icon: Archive,
              count: artifacts.data?.length,
              panel: artifactPanel,
            },
          ]}
        />
      </Card>

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this task?"
        description="No new tool action will start. An action already in progress may finish, and its receipt is kept."
        confirmLabel="Cancel task"
        cancelLabel="Keep running"
        pending={cancel.isPending}
        onConfirm={() => cancel.mutate()}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  )
}
