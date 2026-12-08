import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { StatusChip } from '../components/StatusChip'
import {
  FETCH_STEP,
  MAX_PLAN_STEPS,
  SEARCH_STEP,
  argumentLabel,
  argumentValue,
  argumentsFor,
  canMove,
  moveStep,
  prependStep,
} from '../features/plan/planSteps'
import { api, type Step } from '../lib/api'

export function PlanReviewPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const task = useQuery({
    queryKey: ['task', id],
    queryFn: () => api.getTask(id!),
    enabled: Boolean(id),
  })
  const [draft, setDraft] = useState<Step[] | null>(null)
  const [notice, setNotice] = useState('')
  const [mode, setMode] = useState<'demo' | 'ollama'>('demo')
  const plan = useMutation({
    mutationFn: () => api.planTask(id!, mode),
    onSuccess: (result) => {
      queryClient.setQueryData(['task', id], result)
      setDraft(null)
      setNotice('Plan generated.')
    },
  })
  const save = useMutation({
    mutationFn: () => api.editPlan(task.data!, draft!),
    onSuccess: (result) => {
      queryClient.setQueryData(['task', id], result)
      setDraft(null)
      setNotice('Plan saved. Any earlier approvals require renewal.')
    },
  })
  const start = useMutation({
    mutationFn: () => api.startTask(id!),
    onSuccess: () => navigate(`/tasks/${id}/run`),
  })

  if (task.isLoading)
    return (
      <main>
        <p>Loading plan…</p>
      </main>
    )
  if (task.isError || !task.data)
    return (
      <main>
        <p role="alert">{task.error?.message || 'Task not found'}</p>
      </main>
    )

  const editable = task.data.state === 'review_required'
  const steps = draft ?? task.data.steps
  const updateStep = (index: number, changes: Partial<Step>) =>
    setDraft(steps.map((step, i) => (i === index ? { ...step, ...changes } : step)))

  return (
    <main>
      <div className="page-heading">
        <p className="kicker">
          <Link to="/">Overview</Link> / Plan review
        </p>
        <h1>Review the steps.</h1>
        <p>{task.data.goal}</p>
      </div>
      <div className="review-head">
        <StatusChip state={task.data.state} />
        <span>Version {task.data.plan_version}</span>
      </div>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      <div className="mode-picker">
        <label htmlFor="planning-mode">Planning mode</label>
        <select
          id="planning-mode"
          value={mode}
          disabled={task.data.state !== 'review_required' && task.data.state !== 'draft'}
          onChange={(event) => setMode(event.target.value as 'demo' | 'ollama')}
        >
          <option value="demo">Deterministic demo</option>
          <option value="ollama">Local Ollama model</option>
        </select>
      </div>
      {!steps.length ? (
        <section className="empty-panel">
          <h2>No plan yet</h2>
          <p>Generate a reviewable plan using the selected mode.</p>
          <button className="button" onClick={() => plan.mutate()} disabled={plan.isPending}>
            {plan.isPending ? 'Generating…' : 'Generate plan'}
          </button>
        </section>
      ) : (
        <section className="steps" aria-label="Plan steps">
          {steps.map((step, index) => (
            <article className="step-card" key={step.id}>
              <div className="step-number">{index + 1}</div>
              <div className="step-body">
                <label htmlFor={`description-${step.id}`}>Step description</label>
                <input
                  id={`description-${step.id}`}
                  value={step.description}
                  readOnly={!editable}
                  onChange={(event) => updateStep(index, { description: event.target.value })}
                />
                <div className="step-meta">
                  <span>{step.tool_name.replaceAll('_', ' ')}</span>
                  <span>{step.risk_level} risk</span>
                  {step.dependencies.length > 0 && (
                    <span>After steps {step.dependencies.join(', ')}</span>
                  )}
                </div>
                <label htmlFor={`arg-${step.id}`}>{argumentLabel(step.tool_name)}</label>
                <input
                  id={`arg-${step.id}`}
                  value={argumentValue(step)}
                  readOnly={!editable}
                  onChange={(event) =>
                    updateStep(index, { args: argumentsFor(step.tool_name, event.target.value) })
                  }
                />
                <div className="reorder">
                  <button
                    type="button"
                    onClick={() => setDraft(moveStep(steps, index, -1))}
                    disabled={!editable || !canMove(steps, index, -1)}
                    aria-label={`Move up step ${index + 1}`}
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft(moveStep(steps, index, 1))}
                    disabled={!editable || !canMove(steps, index, 1)}
                    aria-label={`Move down step ${index + 1}`}
                  >
                    Move down
                  </button>
                </div>
              </div>
            </article>
          ))}
          <div className="plan-actions">
            <button
              className="button"
              disabled={!editable || !draft || save.isPending}
              onClick={() => save.mutate()}
            >
              {save.isPending ? 'Saving…' : 'Save plan'}
            </button>
            <button
              className="text-button"
              onClick={() => setDraft(prependStep(steps, SEARCH_STEP))}
              disabled={
                !editable ||
                !task.data.capabilities.includes('search_local_docs') ||
                steps.length >= MAX_PLAN_STEPS
              }
            >
              Add text search
            </button>
            <button
              className="text-button"
              onClick={() => setDraft(prependStep(steps, FETCH_STEP))}
              disabled={!editable || !task.data.network_access || steps.length >= MAX_PLAN_STEPS}
            >
              Add HTTPS fetch
            </button>
            <button
              className="text-button"
              onClick={() => plan.mutate()}
              disabled={!editable || plan.isPending}
            >
              Regenerate
            </button>
          </div>
          <p className="help-text">
            {editable
              ? 'Save any edits before starting. The report write requires a separate approval.'
              : 'This plan is locked after execution starts.'}
          </p>
        </section>
      )}
      {editable && steps.length > 0 && (
        <button
          className="button"
          disabled={Boolean(draft) || start.isPending}
          onClick={() => start.mutate()}
        >
          {start.isPending ? 'Starting…' : 'Start approved plan'}
        </button>
      )}
      {task.data.state !== 'draft' && !editable && (
        <Link className="button" to={`/tasks/${id}/run`}>
          View execution
        </Link>
      )}
      {(plan.isError || save.isError || start.isError) && (
        <p className="form-error" role="alert">
          {plan.error?.message || save.error?.message || start.error?.message}
        </p>
      )}
    </main>
  )
}
