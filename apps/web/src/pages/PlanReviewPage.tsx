import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowUp,
  FileSearch,
  Globe,
  Hand,
  Play,
  RefreshCw,
  Save,
  Sparkles,
} from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Badge, RiskBadge } from '../components/Badge'
import { Card, CardHeader } from '../components/Card'
import { Disclosure } from '../components/Disclosure'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { SkeletonRows } from '../components/Skeleton'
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
import { stepTarget, toolInfo } from '../features/plan/toolInfo'
import { api, type Step } from '../lib/api'
import { plural } from '../lib/format'

export function PlanReviewPage() {
  const { id } = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const task = useQuery({
    queryKey: ['task', id],
    queryFn: () => api.getTask(id!),
    enabled: Boolean(id),
  })
  const settings = useQuery({ queryKey: ['settings'], queryFn: api.settings })
  const [draft, setDraft] = useState<Step[] | null>(null)
  const [notice, setNotice] = useState('')
  const [mode, setMode] = useState<'demo' | 'ollama'>(
    search.get('planner') === 'ollama' ? 'ollama' : 'demo',
  )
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
    onSuccess: (result) => {
      queryClient.setQueryData(['task', id], result)
      navigate(`/tasks/${id}/run`)
    },
  })

  if (task.isLoading)
    return (
      <div className="page">
        <SkeletonRows rows={4} label="Loading plan" />
      </div>
    )
  if (task.isError || !task.data)
    return (
      <div className="page">
        <p role="alert" className="form-error">
          {task.error?.message || 'Task not found'}
        </p>
      </div>
    )

  const data = task.data
  const editable = data.state === 'review_required'
  const plannable = data.state === 'review_required' || data.state === 'draft'
  const steps = draft ?? data.steps
  const approvals = steps.filter((step) => toolInfo(step.tool_name).approval)
  const automatic = steps.length - approvals.length
  const model = settings.data?.ollama_model
  const updateStep = (index: number, changes: Partial<Step>) =>
    setDraft(steps.map((step, i) => (i === index ? { ...step, ...changes } : step)))

  const planner = (
    <div className="field field--inline">
      <label htmlFor="planning-mode">Planning mode</label>
      <select
        id="planning-mode"
        value={mode}
        disabled={!plannable}
        onChange={(event) => setMode(event.target.value as 'demo' | 'ollama')}
      >
        <option value="demo">Deterministic demo planner</option>
        <option value="ollama">
          {model ? `Local model: ${model}` : 'Local Ollama model (none chosen)'}
        </option>
      </select>
    </div>
  )

  return (
    <div className={`page${editable && steps.length ? ' page--with-bar' : ''}`}>
      <PageHeader
        title="Plan review"
        description={data.goal}
        meta={
          <>
            <StatusChip state={data.state} />
            <span className="mono small muted">Plan version {data.plan_version}</span>
            <span className="small muted">{plural(steps.length, 'step')}</span>
          </>
        }
      />
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {(plan.isError || save.isError || start.isError) && (
        <p className="form-error" role="alert">
          {plan.error?.message || save.error?.message || start.error?.message}
        </p>
      )}

      {!steps.length ? (
        <Card aria-labelledby="draft-title">
          <CardHeader
            id="draft-title"
            title="Draft the plan"
            description="NEXUS proposes numbered steps using only the tools this task was granted. You can edit them before anything runs."
          />
          <div className="draft-plan">
            {planner}
            {mode === 'ollama' && !model && (
              <p className="inline-note">
                No local model is selected yet. <Link to="/settings">Choose one in Settings</Link>,
                or use the demo planner.
              </p>
            )}
            <button
              className="button button--primary"
              onClick={() => plan.mutate()}
              disabled={plan.isPending || !plannable}
            >
              <Icon icon={Sparkles} size={18} weight="semibold" />
              {plan.isPending ? 'Generating…' : 'Generate plan'}
            </button>
            {plan.isPending && mode === 'ollama' && (
              <p className="small muted">
                The local model can take up to {settings.data?.ollama_timeout_seconds ?? 90}{' '}
                seconds.
              </p>
            )}
          </div>
        </Card>
      ) : (
        <>
          <div className="plan-toolbar">
            {planner}
            <div className="plan-toolbar__actions">
              <button
                className="button button--secondary"
                onClick={() => setDraft(prependStep(steps, SEARCH_STEP))}
                disabled={
                  !editable ||
                  !data.capabilities.includes('search_local_docs') ||
                  steps.length >= MAX_PLAN_STEPS
                }
              >
                <Icon icon={FileSearch} size={18} weight="semibold" />
                Add text search
              </button>
              <button
                className="button button--secondary"
                onClick={() => setDraft(prependStep(steps, FETCH_STEP))}
                disabled={!editable || !data.network_access || steps.length >= MAX_PLAN_STEPS}
              >
                <Icon icon={Globe} size={18} weight="semibold" />
                Add HTTPS fetch
              </button>
              <button
                className="button button--secondary"
                onClick={() => plan.mutate()}
                disabled={!editable || plan.isPending}
              >
                <Icon icon={RefreshCw} size={18} weight="semibold" />
                {plan.isPending ? 'Regenerating…' : 'Regenerate'}
              </button>
            </div>
          </div>

          <ol className="steps" aria-label="Plan steps">
            {steps.map((step, index) => {
              const tool = toolInfo(step.tool_name)
              const value = argumentValue(step)
              return (
                <li key={step.id} className="step-card">
                  <div className="step-card__rail" aria-hidden="true">
                    <span className="step-card__number mono">{index + 1}</span>
                  </div>
                  <div className="step-card__body">
                    <div className="step-card__head">
                      <span className="step-card__tool">
                        <Icon icon={tool.icon} size={18} weight="semibold" />
                        {tool.label}
                      </span>
                      <RiskBadge level={step.risk_level} />
                      {tool.approval && (
                        <Badge tone="warning" icon={Hand}>
                          Needs approval
                        </Badge>
                      )}
                      {step.dependencies.map((dependency) => (
                        <span key={dependency} className="dep-chip mono">
                          after step {dependency}
                        </span>
                      ))}
                      <span className="step-card__reorder">
                        <button
                          type="button"
                          className="icon-button icon-button--ghost"
                          onClick={() => setDraft(moveStep(steps, index, -1))}
                          disabled={!editable || !canMove(steps, index, -1)}
                          aria-label={`Move up step ${index + 1}`}
                        >
                          <Icon icon={ArrowUp} size={18} weight="semibold" />
                        </button>
                        <button
                          type="button"
                          className="icon-button icon-button--ghost"
                          onClick={() => setDraft(moveStep(steps, index, 1))}
                          disabled={!editable || !canMove(steps, index, 1)}
                          aria-label={`Move down step ${index + 1}`}
                        >
                          <Icon icon={ArrowDown} size={18} weight="semibold" />
                        </button>
                      </span>
                    </div>
                    <div className="field">
                      <label htmlFor={`description-${step.id}`} className="sr-only">
                        Step {index + 1} description
                      </label>
                      <input
                        id={`description-${step.id}`}
                        className="step-card__description"
                        value={step.description}
                        readOnly={!editable}
                        onChange={(event) => updateStep(index, { description: event.target.value })}
                      />
                    </div>
                    <Disclosure
                      title="Arguments"
                      summary={<span className="mono">{stepTarget(step)}</span>}
                      defaultOpen={editable && !value}
                    >
                      <div className="field">
                        <label htmlFor={`arg-${step.id}`}>{argumentLabel(step.tool_name)}</label>
                        <input
                          id={`arg-${step.id}`}
                          className="mono"
                          value={value}
                          readOnly={!editable}
                          spellCheck={false}
                          onChange={(event) =>
                            updateStep(index, {
                              args: argumentsFor(step.tool_name, event.target.value),
                            })
                          }
                        />
                      </div>
                    </Disclosure>
                  </div>
                </li>
              )
            })}
          </ol>
          {!editable && (
            <EmptyState icon={Play} title="This plan is locked">
              <p>Plans cannot change after execution starts.</p>
              <Link className="button button--secondary" to={`/tasks/${id}/run`}>
                View execution
              </Link>
            </EmptyState>
          )}
        </>
      )}

      {editable && steps.length > 0 && (
        <div className="start-bar" role="region" aria-label="Start execution">
          <div className="start-bar__summary">
            <p className="start-bar__title">
              {draft
                ? 'You have unsaved edits. Save the plan before starting.'
                : `${plural(automatic, 'step')} run automatically · ${plural(approvals.length, 'step')} will stop for your approval`}
            </p>
            {!draft && approvals.length > 0 && (
              <p className="start-bar__detail small muted">
                Approval needed for:{' '}
                {approvals
                  .map(
                    (step) => `${toolInfo(step.tool_name).label.toLowerCase()} ${stepTarget(step)}`,
                  )
                  .join('; ')}
              </p>
            )}
          </div>
          <div className="start-bar__actions">
            <button
              className="button button--secondary"
              disabled={!draft || save.isPending}
              onClick={() => save.mutate()}
            >
              <Icon icon={Save} size={18} weight="semibold" />
              {save.isPending ? 'Saving…' : 'Save plan'}
            </button>
            <button
              className="button button--primary"
              disabled={Boolean(draft) || start.isPending}
              onClick={() => start.mutate()}
            >
              <Icon icon={Play} size={18} weight="semibold" />
              {start.isPending ? 'Starting…' : 'Start execution'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
