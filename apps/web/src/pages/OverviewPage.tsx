import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { StatusChip } from '../components/StatusChip'
import { taskPath } from '../features/task/taskRoutes'
import { api } from '../lib/api'

async function fetchHealth() {
  const response = await fetch('/health')
  if (!response.ok) throw new Error('API unavailable')
  return response.json() as Promise<{ status: string }>
}

export function OverviewPage() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    retry: false,
    refetchInterval: 15000,
  })
  const tasks = useQuery({ queryKey: ['tasks'], queryFn: () => api.listTasks() })
  const model = useQuery({ queryKey: ['model'], queryFn: api.modelStatus, retry: false })
  const worker = useQuery({
    queryKey: ['worker'],
    queryFn: api.workerStatus,
    retry: false,
    refetchInterval: 5000,
  })
  return (
    <main>
      <div className="page-heading">
        <p className="kicker">Workspace overview</p>
        <h1>Make every action visible.</h1>
        <p>Plan, approve, and verify local AI workflows from one place.</p>
      </div>
      <div className="overview-grid">
        <section className="feature-panel">
          <h2>Start with an objective</h2>
          <p>
            Describe the outcome you want. NEXUS will prepare a reviewable plan before taking
            action.
          </p>
          <Link className="button" to="/tasks/new">
            Create task
          </Link>
        </section>
        <section className="status-panel">
          <h2>System status</h2>
          <div className="status-row">
            <span>API</span>
            <strong className={health.isSuccess ? 'good' : 'muted'}>
              {health.isLoading ? 'Checking…' : health.isSuccess ? 'Online' : 'Unavailable'}
            </strong>
          </div>
          <div className="status-row">
            <span>Worker</span>
            <strong className={worker.data?.active ? 'good' : 'muted'}>
              {worker.isLoading ? 'Checking…' : worker.data?.active ? 'Online' : 'Offline'}
            </strong>
          </div>
          <div className="status-row">
            <span>Local model</span>
            <strong className={model.data?.available ? 'good' : 'muted'}>
              {model.isLoading
                ? 'Checking…'
                : model.data?.available
                  ? model.data.model
                  : 'Unavailable'}
            </strong>
          </div>
          <p className="help-text">
            {model.data?.message || 'Demo mode works without a local model'}.{' '}
            {worker.data?.active
              ? 'The worker is ready for approved plans.'
              : 'Run the worker to execute approved plans.'}
          </p>
        </section>
      </div>
      <section className="empty-panel">
        <h2>Recent tasks</h2>
        {tasks.isLoading ? (
          <p>Loading tasks…</p>
        ) : tasks.isError ? (
          <p role="alert">{tasks.error.message}</p>
        ) : tasks.data?.items.length ? (
          <ul className="task-list">
            {tasks.data.items.map((task) => (
              <li key={task.id}>
                <Link to={taskPath(task)}>{task.goal}</Link>
                <StatusChip state={task.state} />
              </li>
            ))}
          </ul>
        ) : (
          <p>No tasks yet. Create one to begin a tracked workflow.</p>
        )}
      </section>
    </main>
  )
}
