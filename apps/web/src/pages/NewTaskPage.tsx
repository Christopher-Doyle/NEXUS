import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, FileStack, FolderOpen, Lock, Paperclip } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { RiskBadge } from '../components/Badge'
import { Card } from '../components/Card'
import { Disclosure } from '../components/Disclosure'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { Stepper } from '../components/Stepper'
import { useToast } from '../components/Toast'
import { ModelPicker } from '../features/models/ModelPicker'
import { choiceLabel, type PlannerChoice } from '../features/models/catalog'
import { CAPABILITIES } from '../features/task/capabilities'
import { buildTaskDraft, validateTaskInputs } from '../features/task/taskDraft'
import { api } from '../lib/api'
import { plural } from '../lib/format'

const STEPS = [
  { id: 'objective', label: 'Objective' },
  { id: 'sources', label: 'Sources' },
  { id: 'capabilities', label: 'Capabilities' },
  { id: 'model', label: 'Model' },
  { id: 'review', label: 'Review & create' },
]

type SourceKind = 'demo' | 'files' | 'folder'

const SOURCES: { id: SourceKind; title: string; description: string; icon: typeof FileStack }[] = [
  {
    id: 'demo',
    title: 'Synthetic demo notes',
    description: 'Two bundled sample notes. Nothing from your computer is read.',
    icon: FileStack,
  },
  {
    id: 'files',
    title: 'Attach files',
    description: 'Up to five .md or .txt files, 64 KiB each. NEXUS stores its own copy.',
    icon: Paperclip,
  },
  {
    id: 'folder',
    title: 'Approved folder',
    description: 'A folder the operator listed in APPROVED_WORKSPACES. Read only, never deleted.',
    icon: FolderOpen,
  },
]

export function NewTaskPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const notify = useToast()
  const [step, setStep] = useState(0)
  const [reached, setReached] = useState(0)
  const [goal, setGoal] = useState(
    'Read the sample project notes and generate a structured report.',
  )
  const [constraints, setConstraints] = useState('')
  const [success, setSuccess] = useState('A Markdown report with findings and source references.')
  const [source, setSource] = useState<SourceKind>('demo')
  const [workspace, setWorkspace] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [search, setSearch] = useState(true)
  const [network, setNetwork] = useState(false)
  const [planner, setPlanner] = useState<PlannerChoice>({ kind: 'demo' })
  const [stepError, setStepError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)

  const saveModel = useMutation({
    mutationFn: (model: string) => api.updateSettings({ ollama_model: model }),
    onSuccess: (settings) => {
      queryClient.setQueryData(['settings'], settings)
      queryClient.invalidateQueries({ queryKey: ['model'] })
      queryClient.invalidateQueries({ queryKey: ['models'] })
      setPlanner({ kind: 'ollama', model: settings.ollama_model })
      notify(`${settings.ollama_model} is now your default local model.`)
    },
  })
  const create = useMutation({
    mutationFn: api.createTask,
    onSuccess: (task) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      navigate(`/tasks/${task.id}/plan${planner.kind === 'ollama' ? '?planner=ollama' : ''}`)
    },
  })

  // Announce each new step by moving focus to its heading (not on first render).
  useEffect(() => {
    if (moved.current) heading.current?.focus()
  }, [step])

  const sourceFiles = source === 'files' ? files : []
  const sourceFolder = source === 'folder' ? workspace.trim() : ''

  function validate(index: number): string {
    if (index === 0 && goal.trim().length < 8)
      return 'Describe the objective in at least 8 characters.'
    if (index === 1) {
      if (source === 'files' && !files.length)
        return 'Attach at least one file, or choose another source.'
      if (source === 'folder' && !sourceFolder)
        return 'Enter the approved folder path, or choose another source.'
      return validateTaskInputs({ workspace: sourceFolder, files: sourceFiles })
    }
    return ''
  }

  function goTo(index: number) {
    for (let check = step; check < index; check += 1) {
      const problem = validate(check)
      if (problem) {
        setStepError(problem)
        return
      }
    }
    setStepError('')
    moved.current = true
    setStep(index)
    setReached((current) => Math.max(current, index))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (step < STEPS.length - 1) {
      goTo(step + 1)
      return
    }
    for (let check = 0; check < STEPS.length; check += 1) {
      const problem = validate(check)
      if (problem) {
        setStepError(problem)
        moved.current = true
        setStep(check)
        return
      }
    }
    create.mutate(
      await buildTaskDraft({
        goal,
        constraints,
        success,
        workspace: sourceFolder,
        network,
        files: sourceFiles,
        search,
      }),
    )
  }

  const grants = CAPABILITIES.filter(
    (item) => (item.id !== 'search_local_docs' || search) && (item.id !== 'fetch_url' || network),
  )
  const sourceSummary =
    source === 'demo'
      ? 'Two synthetic demo notes (brief.md, meeting.md)'
      : source === 'files'
        ? files.length
          ? `${plural(files.length, 'attached file')}: ${files.map((file) => file.name).join(', ')}`
          : 'No files attached'
        : sourceFolder || 'No folder entered'

  return (
    <div className="page page--narrow">
      <PageHeader
        title="New task"
        description="Describe the outcome, choose what NEXUS may read and do, then review a plan before anything runs."
      />
      <Stepper
        label="Task setup progress"
        steps={STEPS}
        current={step}
        reachable={reached}
        onSelect={goTo}
      />
      <form className="wizard" onSubmit={submit} noValidate>
        <Card className="wizard__panel" aria-labelledby="wizard-step-title">
          <h2 id="wizard-step-title" ref={heading} tabIndex={-1} className="wizard__title">
            <span className="wizard__count mono">
              Step {step + 1} of {STEPS.length}
            </span>
            {
              [
                'What should this task achieve?',
                'Where should NEXUS read from?',
                'What may the agent do?',
                'How should the plan be drafted?',
                'Review and create',
              ][step]
            }
          </h2>

          {step === 0 && (
            <div className="stack">
              <div className="field">
                <label htmlFor="goal">Goal</label>
                <p className="field__hint" id="goal-hint">
                  A specific outcome. The planner sees this text, your constraints and the file
                  names.
                </p>
                <textarea
                  id="goal"
                  rows={4}
                  required
                  minLength={8}
                  maxLength={4000}
                  aria-describedby="goal-hint"
                  value={goal}
                  onChange={(event) => setGoal(event.target.value)}
                />
              </div>
              <Disclosure
                title="Advanced"
                summary={
                  constraints.trim() || success.trim()
                    ? 'Constraints and success criteria set'
                    : 'Constraints and success criteria'
                }
              >
                <div className="stack">
                  <div className="field">
                    <label htmlFor="constraints">Constraints</label>
                    <p className="field__hint" id="constraints-hint">
                      One per line, optional. Each line is limited to 500 characters.
                    </p>
                    <textarea
                      id="constraints"
                      rows={3}
                      aria-describedby="constraints-hint"
                      value={constraints}
                      onChange={(event) => setConstraints(event.target.value)}
                      placeholder="Use only the supplied sample notes"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="success">Success criteria</label>
                    <textarea
                      id="success"
                      rows={2}
                      value={success}
                      onChange={(event) => setSuccess(event.target.value)}
                    />
                  </div>
                </div>
              </Disclosure>
            </div>
          )}

          {step === 1 && (
            <div className="stack">
              <fieldset className="choice-grid">
                <legend className="sr-only">Source</legend>
                {SOURCES.map((item) => (
                  <label key={item.id} className="choice-card">
                    <input
                      type="radio"
                      name="source"
                      value={item.id}
                      checked={source === item.id}
                      onChange={() => setSource(item.id)}
                    />
                    <span className="choice-card__icon">
                      <Icon icon={item.icon} size={20} />
                    </span>
                    <span className="choice-card__title">{item.title}</span>
                    <span className="choice-card__text">{item.description}</span>
                  </label>
                ))}
              </fieldset>
              {source === 'files' && (
                <div className="field">
                  <label htmlFor="files">Supporting files</label>
                  <p className="field__hint" id="files-hint">
                    Simple names only, such as notes_1.md. Up to five files.
                  </p>
                  <input
                    id="files"
                    type="file"
                    accept=".md,.txt"
                    multiple
                    aria-describedby="files-hint"
                    onChange={(event) => setFiles(Array.from(event.target.files || []))}
                  />
                </div>
              )}
              {source === 'folder' && (
                <div className="field">
                  <label htmlFor="workspace">Approved workspace folder</label>
                  <p className="field__hint" id="workspace-hint">
                    The absolute path exactly as listed in APPROVED_WORKSPACES. NEXUS reads up to
                    five top-level text files.
                  </p>
                  <input
                    id="workspace"
                    className="mono"
                    aria-describedby="workspace-hint"
                    value={workspace}
                    onChange={(event) => setWorkspace(event.target.value)}
                    placeholder="C:\Projects\Notes"
                    spellCheck={false}
                  />
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <fieldset className="capability-grid">
              <legend className="sr-only">Capabilities</legend>
              {CAPABILITIES.map((item) => {
                const checked =
                  item.id === 'search_local_docs'
                    ? search
                    : item.id === 'fetch_url'
                      ? network
                      : true
                return (
                  <label
                    key={item.id}
                    className={`toggle-card${item.locked ? ' is-locked' : ''}${checked ? ' is-on' : ''}`}
                  >
                    <span className="toggle-card__head">
                      <Icon icon={item.icon} size={20} />
                      <span className="toggle-card__title">{item.title}</span>
                      <input
                        type="checkbox"
                        role="switch"
                        className="switch"
                        checked={checked}
                        disabled={Boolean(item.locked)}
                        aria-describedby={`cap-${item.id}`}
                        onChange={(event) =>
                          item.id === 'search_local_docs'
                            ? setSearch(event.target.checked)
                            : setNetwork(event.target.checked)
                        }
                      />
                    </span>
                    <span id={`cap-${item.id}`} className="toggle-card__text">
                      {item.description}
                    </span>
                    <span className="toggle-card__meta">
                      <RiskBadge level={item.risk} />
                      <span className="small muted">{item.approval}</span>
                    </span>
                    {item.locked && (
                      <span className="toggle-card__locked small muted">
                        <Icon icon={Lock} size={14} />
                        {item.locked}
                      </span>
                    )}
                  </label>
                )
              })}
            </fieldset>
          )}

          {step === 3 && (
            <ModelPicker
              context="wizard"
              committed={planner}
              pending={saveModel.isPending}
              onUse={(choice) => {
                if (choice.kind === 'demo') setPlanner(choice)
                else saveModel.mutate(choice.model)
              }}
            />
          )}

          {step === 4 && (
            <div className="stack">
              <dl className="review-list">
                <div>
                  <dt>Goal</dt>
                  <dd>{goal}</dd>
                </div>
                <div>
                  <dt>Constraints</dt>
                  <dd>
                    {constraints.trim() ? (
                      <ul>
                        {constraints
                          .split('\n')
                          .map((line) => line.trim())
                          .filter(Boolean)
                          .map((line) => (
                            <li key={line}>{line}</li>
                          ))}
                      </ul>
                    ) : (
                      'None'
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Success criteria</dt>
                  <dd>{success.trim() || 'Not set'}</dd>
                </div>
                <div>
                  <dt>Sources</dt>
                  <dd>{sourceSummary}</dd>
                </div>
                <div>
                  <dt>Planner</dt>
                  <dd className={planner.kind === 'ollama' ? 'mono' : undefined}>
                    {choiceLabel(planner)}
                  </dd>
                </div>
              </dl>
              <div className="scope-panel">
                <p className="scope-panel__title">What this task may do</p>
                <ul className="scope-panel__list">
                  {grants.map((item) => (
                    <li key={item.id}>
                      <Icon icon={item.icon} size={16} />
                      <span>{item.title}</span>
                      <span className="muted small">{item.approval}</span>
                    </li>
                  ))}
                </ul>
                {!network && <p className="small muted">No network access.</p>}
              </div>
            </div>
          )}

          {(stepError || create.isError || saveModel.isError) && (
            <p className="form-error" role="alert">
              {stepError || create.error?.message || saveModel.error?.message}
            </p>
          )}

          <div className="wizard__actions">
            {step > 0 && (
              <button
                type="button"
                className="button button--secondary"
                onClick={() => goTo(step - 1)}
              >
                <Icon icon={ArrowLeft} size={18} weight="semibold" />
                Back
              </button>
            )}
            {step < STEPS.length - 1 ? (
              <button type="submit" className="button button--primary">
                Next
                <Icon icon={ArrowRight} size={18} weight="semibold" />
              </button>
            ) : (
              <button type="submit" className="button button--primary" disabled={create.isPending}>
                {create.isPending ? 'Creating…' : 'Create task'}
              </button>
            )}
          </div>
        </Card>
      </form>
    </div>
  )
}
