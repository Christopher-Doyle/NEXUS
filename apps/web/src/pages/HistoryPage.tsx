import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Download, ListChecks, Search, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '../components/Card'
import { DataTable } from '../components/DataTable'
import { ConfirmDialog } from '../components/Dialog'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { SkeletonRows } from '../components/Skeleton'
import { StatusChip } from '../components/StatusChip'
import { useToast } from '../components/Toast'
import { DELETABLE_STATES, TASK_STATES, taskPath } from '../features/task/taskRoutes'
import { api, type Task } from '../lib/api'
import { formatDateTime, formatState } from '../lib/format'

const PAGE_SIZE = 20

export function HistoryPage() {
  const queryClient = useQueryClient()
  const notify = useToast()
  const [searchInput, setSearchInput] = useState('')
  const [stateInput, setStateInput] = useState('')
  const [q, setQ] = useState('')
  const [state, setState] = useState('')
  const [offset, setOffset] = useState(0)
  const [pendingDelete, setPendingDelete] = useState<Task | null>(null)
  const tasks = useQuery({
    queryKey: ['history', q, state, offset],
    queryFn: () => api.listTasks({ q, state, offset }),
  })
  const deletion = useMutation({
    mutationFn: api.deleteTask,
    onSuccess: () => {
      setPendingDelete(null)
      notify('Task deleted with its journal, inputs and artifacts.')
      queryClient.invalidateQueries({ queryKey: ['history'] })
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      queryClient.invalidateQueries({ queryKey: ['artifact-library'] })
    },
  })
  const [exportError, setExportError] = useState('')
  const [exporting, setExporting] = useState<string | null>(null)

  async function exportTask(id: string) {
    setExportError('')
    setExporting(id)
    try {
      const history = await api.exportTask(id)
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(history, null, 2)], { type: 'application/json' }),
      )
      const link = document.createElement('a')
      link.href = url
      link.download = `nexus-task-${id}.json`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Could not export task history')
    } finally {
      setExporting(null)
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    setQ(searchInput.trim())
    setState(stateInput)
    setOffset(0)
  }

  const filtered = Boolean(q || state)
  const total = tasks.data?.total ?? 0
  const items = tasks.data?.items ?? []

  return (
    <div className="page">
      <PageHeader
        title="History"
        description="Every task this computer has run, with its outcome, journal and receipts. Export a full record or delete one you no longer need."
      />

      <Card>
        <form className="filter-bar" onSubmit={submit} role="search" aria-label="Filter tasks">
          <div className="field filter-bar__search">
            <label htmlFor="history-search">Search goals</label>
            <div className="input-with-icon">
              <Icon icon={Search} size={18} className="input-with-icon__icon" />
              <input
                id="history-search"
                value={searchInput}
                maxLength={100}
                onChange={(event) => setSearchInput(event.target.value)}
              />
            </div>
          </div>
          <div className="field">
            <label htmlFor="history-state">Status</label>
            <select
              id="history-state"
              value={stateInput}
              onChange={(event) => setStateInput(event.target.value)}
            >
              <option value="">All statuses</option>
              {TASK_STATES.map((value) => (
                <option key={value} value={value}>
                  {formatState(value)}
                </option>
              ))}
            </select>
          </div>
          <button className="button button--secondary filter-bar__submit">Search</button>
        </form>

        {deletion.isError && (
          <p role="alert" className="form-error">
            {deletion.error.message}
          </p>
        )}
        {exportError && (
          <p role="alert" className="form-error">
            {exportError}
          </p>
        )}

        {tasks.isLoading ? (
          <SkeletonRows rows={6} label="Loading history" />
        ) : tasks.isError ? (
          <p role="alert" className="form-error">
            {tasks.error.message}
          </p>
        ) : (
          <>
            <DataTable<Task>
              caption="Tasks"
              rows={items}
              rowKey={(task) => task.id}
              columns={[
                {
                  id: 'goal',
                  header: 'Objective',
                  hideLabelWhenStacked: true,
                  sortValue: (task) => task.goal.toLowerCase(),
                  cell: (task) => (
                    <Link to={taskPath(task)} className="table-title">
                      {task.goal}
                    </Link>
                  ),
                },
                {
                  id: 'state',
                  header: 'State',
                  sortValue: (task) => task.state,
                  cell: (task) => <StatusChip state={task.state} size="sm" />,
                },
                {
                  id: 'created',
                  header: 'Created',
                  sortValue: (task) => task.created_at,
                  cell: (task) => formatDateTime(task.created_at),
                },
                {
                  id: 'ended',
                  header: 'Ended',
                  sortValue: (task) => task.completed_at ?? '',
                  cell: (task) => (task.completed_at ? formatDateTime(task.completed_at) : '—'),
                },
              ]}
              actionsLabel="Export or delete"
              actions={(task) => (
                <>
                  <button
                    className="button button--secondary button--small"
                    disabled={exporting !== null}
                    aria-label={`Export history for ${task.goal}`}
                    onClick={() => void exportTask(task.id)}
                  >
                    <Icon icon={Download} size={16} weight="semibold" />
                    {exporting === task.id ? 'Exporting…' : 'Export'}
                  </button>
                  {DELETABLE_STATES.includes(task.state) && (
                    <button
                      className="icon-button icon-button--danger"
                      disabled={deletion.isPending}
                      aria-label={`Delete ${task.goal}`}
                      onClick={() => setPendingDelete(task)}
                    >
                      <Icon icon={Trash2} size={18} />
                    </button>
                  )}
                </>
              )}
              empty={
                <EmptyState
                  icon={ListChecks}
                  title={filtered ? 'No tasks match these filters' : 'No tasks yet'}
                  action={
                    !filtered && (
                      <Link className="button button--primary" to="/tasks/new">
                        Create a task
                      </Link>
                    )
                  }
                >
                  <p>
                    {filtered
                      ? 'Try a different search or choose All statuses.'
                      : 'Tasks you create appear here with their full execution record.'}
                  </p>
                </EmptyState>
              }
            />
            {total > 0 && (
              <nav className="pager" aria-label="History pages">
                <button
                  className="button button--secondary button--small"
                  disabled={offset === 0}
                  onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
                >
                  <Icon icon={ChevronLeft} size={16} weight="semibold" />
                  Previous
                </button>
                <span className="pager__range numeric">
                  {offset + 1}–{offset + items.length} of {total}
                </span>
                <button
                  className="button button--secondary button--small"
                  disabled={offset + PAGE_SIZE >= total}
                  onClick={() => setOffset(offset + PAGE_SIZE)}
                >
                  Next
                  <Icon icon={ChevronRight} size={16} weight="semibold" />
                </button>
              </nav>
            )}
          </>
        )}
      </Card>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this task permanently?"
        description="This removes the task, its journal, receipts, uploaded inputs and reports from this computer. It cannot be undone. Folders you approved are not touched."
        details={pendingDelete && <p className="dialog-quote">{pendingDelete.goal}</p>}
        confirmLabel="Delete task"
        pending={deletion.isPending}
        onConfirm={() => pendingDelete && deletion.mutate(pendingDelete.id)}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  )
}
