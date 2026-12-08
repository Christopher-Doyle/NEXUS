import { useQuery } from '@tanstack/react-query'
import {
  Archive,
  Hand,
  ListChecks,
  Plus,
  Workflow,
  CircleCheck,
  type LucideIcon,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSystemStatus } from '../app/systemStatus'
import { Card, CardHeader } from '../components/Card'
import { DataTable } from '../components/DataTable'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { Skeleton, SkeletonRows } from '../components/Skeleton'
import { StatusChip } from '../components/StatusChip'
import { ActivityChart } from '../features/task/ActivityChart'
import { ACTIVITY_SAMPLE, tasksPerDay } from '../features/task/activity'
import { taskPath } from '../features/task/taskRoutes'
import { api, type Task } from '../lib/api'
import { formatDateTime, plural } from '../lib/format'

const STATE_GROUPS = {
  active: ['queued', 'running', 'pausing', 'paused', 'waiting_approval'],
  completed: ['completed'],
  failed: ['failed'],
  cancelled: ['cancelled'],
  planning: ['draft', 'review_required'],
} as const

async function countTasks(): Promise<Record<keyof typeof STATE_GROUPS, number>> {
  const entries = await Promise.all(
    Object.entries(STATE_GROUPS).map(async ([group, states]) => {
      const totals = await Promise.all(states.map((state) => api.listTasks({ state, limit: 1 })))
      return [group, totals.reduce((sum, page) => sum + page.total, 0)] as const
    }),
  )
  return Object.fromEntries(entries) as Record<keyof typeof STATE_GROUPS, number>
}

function Kpi({
  icon,
  label,
  value,
  detail,
  tone = 'neutral',
  loading,
}: {
  icon: LucideIcon
  label: string
  value: string | number
  detail: string
  tone?: 'neutral' | 'approval' | 'ok' | 'warn'
  loading: boolean
}) {
  return (
    <div className={`kpi kpi--${tone}`}>
      <p className="kpi__label">
        <Icon icon={icon} size={16} weight="semibold" />
        {label}
      </p>
      <p className="kpi__value numeric">
        {loading ? <Skeleton width="3ch" height="1em" /> : value}
      </p>
      <p className="kpi__detail">{loading ? <Skeleton width="80%" height="0.85em" /> : detail}</p>
    </div>
  )
}

export function OverviewPage() {
  const { worker } = useSystemStatus()
  const tasks = useQuery({
    queryKey: ['tasks', 'recent'],
    queryFn: () => api.listTasks({ limit: ACTIVITY_SAMPLE }),
  })
  const counts = useQuery({ queryKey: ['tasks', 'counts'], queryFn: countTasks })
  const approvals = useQuery({
    queryKey: ['approvals'],
    queryFn: api.approvals,
    refetchInterval: 5000,
  })
  const reports = useQuery({
    queryKey: ['artifact-library', 0],
    queryFn: () => api.artifactLibrary(0),
  })

  const goals = new Map(tasks.data?.items.map((task) => [task.id, task.goal]))
  const days = tasks.data ? tasksPerDay(tasks.data.items, tasks.data.total) : null
  const hasActivity = Boolean(days?.some((day) => day.count > 0))
  const pending = approvals.data ?? []
  const c = counts.data

  return (
    <div className="page">
      <PageHeader
        title="Overview"
        description="What the agent is doing now, what is waiting on you, and what it has produced."
        action={
          <Link className="button button--primary" to="/tasks/new">
            <Icon icon={Plus} size={18} weight="semibold" />
            New task
          </Link>
        }
      />

      <section className="kpis" aria-label="Key figures">
        <Kpi
          icon={ListChecks}
          label="Tasks"
          loading={counts.isLoading}
          value={c ? c.active + c.completed + c.failed + c.cancelled + c.planning : '—'}
          detail={
            c
              ? `${c.active} active · ${c.completed} completed · ${c.failed} failed · ${c.cancelled} cancelled · ${c.planning} in planning`
              : 'Counts unavailable'
          }
        />
        <Kpi
          icon={Hand}
          label="Approvals waiting"
          loading={approvals.isLoading}
          tone={pending.length ? 'approval' : 'neutral'}
          value={approvals.isError ? '—' : pending.length}
          detail={
            pending.length ? 'Actions are paused until you decide' : 'No action is waiting on you'
          }
        />
        <Kpi
          icon={Archive}
          label="Reports produced"
          loading={reports.isLoading}
          value={reports.data?.total ?? '—'}
          detail="Verified Markdown artifacts"
        />
        <Kpi
          icon={Workflow}
          label="Worker"
          loading={worker.isLoading}
          tone={worker.data?.active ? 'ok' : 'warn'}
          value={worker.data?.active ? 'Running' : 'Stopped'}
          detail={
            worker.data?.active
              ? `${plural(worker.data.active_count, 'process', 'processes')} reporting`
              : 'Start it with python -m app.worker'
          }
        />
      </section>

      <div className="overview-grid">
        <Card
          tone={pending.length ? 'hold' : 'default'}
          className="attention"
          aria-labelledby="attention-title"
        >
          <CardHeader
            id="attention-title"
            title="Needs your attention"
            description="Each request names the exact file or URL. Nothing runs until you approve it."
          />
          {approvals.isLoading ? (
            <SkeletonRows rows={2} label="Loading approvals" />
          ) : approvals.isError ? (
            <p role="alert" className="form-error">
              {approvals.error.message}
            </p>
          ) : pending.length ? (
            <ul className="attention__list">
              {pending.map((approval) => (
                <li key={approval.id} className="attention__item">
                  <Icon icon={Hand} size={18} className="attention__icon" />
                  <div className="attention__text">
                    <p className="attention__action">{approval.requested_action}</p>
                    {goals.get(approval.task_id) && (
                      <p className="attention__task muted small">
                        For: {goals.get(approval.task_id)}
                      </p>
                    )}
                  </div>
                  <Link
                    className="button button--warning button--small"
                    to={`/tasks/${approval.task_id}/run`}
                  >
                    Review request
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={CircleCheck} title="Nothing is waiting on you">
              <p>
                Report writes and HTTPS requests will appear here when a running task reaches them.
              </p>
            </EmptyState>
          )}
        </Card>

        {hasActivity && days && (
          <Card aria-labelledby="activity-title">
            <CardHeader
              id="activity-title"
              title="Activity"
              description="Tasks created in the last 14 days."
            />
            <ActivityChart days={days} />
          </Card>
        )}
      </div>

      <Card aria-labelledby="recent-title">
        <CardHeader
          id="recent-title"
          title="Recent tasks"
          actions={
            <Link to="/history" className="text-link">
              Open history
            </Link>
          }
        />
        {tasks.isLoading ? (
          <SkeletonRows rows={4} label="Loading tasks" />
        ) : tasks.isError ? (
          <p role="alert" className="form-error">
            {tasks.error.message}
          </p>
        ) : (
          <DataTable<Task>
            caption="Recent tasks"
            rows={tasks.data?.items.slice(0, 8) ?? []}
            rowKey={(task) => task.id}
            columns={[
              {
                id: 'goal',
                header: 'Objective',
                hideLabelWhenStacked: true,
                cell: (task) => (
                  <Link to={taskPath(task)} className="table-title">
                    {task.goal}
                  </Link>
                ),
              },
              {
                id: 'state',
                header: 'State',
                cell: (task) => <StatusChip state={task.state} size="sm" />,
              },
              {
                id: 'steps',
                header: 'Steps',
                numeric: true,
                align: 'end',
                cell: (task) => task.steps.length,
              },
              { id: 'created', header: 'Created', cell: (task) => formatDateTime(task.created_at) },
            ]}
            empty={
              <EmptyState
                icon={ListChecks}
                title="No tasks yet"
                action={
                  <Link className="button button--primary" to="/tasks/new">
                    Create your first task
                  </Link>
                }
              >
                <p>
                  Describe an outcome and NEXUS drafts a plan you can review before any tool runs.
                </p>
              </EmptyState>
            }
          />
        )}
      </Card>
    </div>
  )
}
