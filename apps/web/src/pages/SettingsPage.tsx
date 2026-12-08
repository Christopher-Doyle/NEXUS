import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleAlert, FolderLock, Globe, Save, Sparkles } from 'lucide-react'
import { Card, CardHeader } from '../components/Card'
import { ConfirmDialog } from '../components/Dialog'
import { Accordion, Disclosure } from '../components/Disclosure'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { SkeletonRows } from '../components/Skeleton'
import { useToast } from '../components/Toast'
import { ModelPicker } from '../features/models/ModelPicker'
import { applyTheme, currentTheme, type Theme } from '../features/settings/theme'
import { api, type LocalSettings, type SettingsChanges } from '../lib/api'
import { plural } from '../lib/format'

type FormChanges = Required<
  Pick<
    SettingsChanges,
    'planning_style' | 'ollama_timeout_seconds' | 'task_timeout_seconds' | 'retention_days'
  >
>

const RETENTION_LABEL: Record<number, string> = {
  0: 'Keep until I delete them',
  30: '30 days',
  90: '90 days',
  365: '365 days',
}

export function SettingsPage() {
  const [theme, setTheme] = useState<Theme>(currentTheme)
  const [confirmRetention, setConfirmRetention] = useState<FormChanges | null>(null)
  const notify = useToast()
  const queryClient = useQueryClient()
  const settings = useQuery({ queryKey: ['settings'], queryFn: api.settings })
  const model = useQuery({ queryKey: ['model'], queryFn: api.modelStatus, retry: false })
  const save = useMutation({
    mutationFn: api.updateSettings,
    onSuccess: (value) => {
      setConfirmRetention(null)
      queryClient.setQueryData(['settings'], value)
      queryClient.invalidateQueries({ queryKey: ['model'] })
    },
  })
  const saveModel = useMutation({
    mutationFn: (name: string) => api.updateSettings({ ollama_model: name }),
    onSuccess: (value) => {
      queryClient.setQueryData(['settings'], value)
      queryClient.invalidateQueries({ queryKey: ['model'] })
      queryClient.invalidateQueries({ queryKey: ['models'] })
      notify(
        value.ollama_model
          ? `${value.ollama_model} is now the default planning model.`
          : 'The demo planner is now the default.',
      )
    },
    onError: (error) => notify(error.message, 'error'),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const changes: FormChanges = {
      planning_style: String(form.get('planning_style')) as LocalSettings['planning_style'],
      ollama_timeout_seconds: Number(form.get('ollama_timeout_seconds')),
      task_timeout_seconds: Number(form.get('task_timeout_seconds')),
      retention_days: Number(form.get('retention_days')),
    }
    if (changes.retention_days > 0 && changes.retention_days !== settings.data?.retention_days) {
      setConfirmRetention(changes)
      return
    }
    save.mutate(changes)
  }

  const data = settings.data

  return (
    <div className="page page--narrow">
      <PageHeader
        title="Settings"
        description="Choose the planning model and the limits every task runs under. Folder grants stay in the operator's local environment file."
      />
      {settings.isLoading ? (
        <SkeletonRows rows={5} label="Loading settings" />
      ) : settings.isError || !data ? (
        <EmptyState icon={CircleAlert} tone="danger" title="Settings are unavailable" role="alert">
          <p>{settings.error?.message || 'The API did not return settings.'}</p>
        </EmptyState>
      ) : (
        <>
          <Accordion>
            <Disclosure
              headingLevel={2}
              defaultOpen
              title="Model"
              summary={data.ollama_model || 'Demo planner'}
            >
              <p className="muted section-lead">
                The default planner for new tasks. Only models already installed in Ollama on this
                computer are listed.
              </p>
              <ModelPicker
                context="settings"
                committed={
                  data.ollama_model
                    ? { kind: 'ollama', model: data.ollama_model }
                    : { kind: 'demo' }
                }
                pending={saveModel.isPending}
                demoActionLabel="Use the demo planner by default"
                onUse={(choice) => saveModel.mutate(choice.kind === 'ollama' ? choice.model : '')}
              />
            </Disclosure>

            <form
              className="settings-form"
              key={`${data.planning_style}-${data.ollama_timeout_seconds}-${data.task_timeout_seconds}-${data.retention_days}`}
              onSubmit={submit}
              aria-label="Execution limits"
            >
              <Disclosure
                headingLevel={2}
                defaultOpen
                title="Planning"
                summary={data.planning_style === 'detailed' ? 'Detailed' : 'Concise'}
              >
                <div className="field-grid">
                  <div className="field">
                    <label htmlFor="setting-planning-style">Planning style</label>
                    <select
                      id="setting-planning-style"
                      name="planning_style"
                      defaultValue={data.planning_style}
                    >
                      <option value="concise">Concise plan</option>
                      <option value="detailed">Detailed plan</option>
                    </select>
                    <p className="help-text">
                      Applies to local-model plans. Concise aims for four steps or fewer; detailed
                      adds fuller step descriptions and dependencies.
                    </p>
                  </div>
                  <div className="field">
                    <label htmlFor="setting-model-timeout">Model planning timeout, seconds</label>
                    <input
                      id="setting-model-timeout"
                      name="ollama_timeout_seconds"
                      type="number"
                      inputMode="numeric"
                      min={10}
                      max={180}
                      required
                      defaultValue={data.ollama_timeout_seconds}
                    />
                    <p className="help-text">
                      Between 10 and 180. Slow computers need more time for larger models.
                    </p>
                  </div>
                </div>
              </Disclosure>

              <Disclosure
                headingLevel={2}
                defaultOpen
                title="Task deadline"
                summary={`${data.task_timeout_seconds} s`}
              >
                <div className="field">
                  <label htmlFor="setting-task-timeout">Task dispatch deadline, seconds</label>
                  <input
                    id="setting-task-timeout"
                    name="task_timeout_seconds"
                    type="number"
                    inputMode="numeric"
                    min={60}
                    max={86400}
                    required
                    defaultValue={data.task_timeout_seconds}
                  />
                  <p className="help-text">
                    Between 60 and 86,400. The deadline stops new tool actions after it expires. An
                    action already in progress may finish.
                  </p>
                </div>
              </Disclosure>

              <Disclosure
                headingLevel={2}
                defaultOpen
                title="Retention"
                summary={RETENTION_LABEL[data.retention_days] ?? `${data.retention_days} days`}
              >
                <div className="field">
                  <label htmlFor="setting-retention">Completed task retention</label>
                  <select
                    id="setting-retention"
                    name="retention_days"
                    defaultValue={data.retention_days}
                  >
                    <option value="0">Keep until I delete them</option>
                    <option value="30">30 days</option>
                    <option value="90">90 days</option>
                    <option value="365">365 days</option>
                  </select>
                  <p className="help-text">
                    The local worker checks at startup and about once an hour. Only completed,
                    failed and cancelled tasks are eligible. Deletion also removes NEXUS-owned
                    inputs, journals and artifacts; selected external folders remain untouched.
                  </p>
                </div>
              </Disclosure>

              <div className="settings-form__footer">
                {save.isError && (
                  <p role="alert" className="form-error">
                    {save.error.message}
                  </p>
                )}
                {save.isSuccess && (
                  <p role="status" className="notice">
                    Settings saved locally.
                  </p>
                )}
                <button className="button button--primary" disabled={save.isPending}>
                  <Icon icon={Save} size={18} weight="semibold" />
                  {save.isPending ? 'Saving…' : 'Save settings'}
                </button>
              </div>
            </form>

            <Disclosure
              headingLevel={2}
              defaultOpen
              title="Appearance"
              summary={theme === 'light' ? 'Light' : 'Dark'}
            >
              <div className="field">
                <label htmlFor="setting-theme">Appearance</label>
                <select
                  id="setting-theme"
                  value={theme}
                  onChange={(event) => {
                    const value = event.target.value === 'light' ? 'light' : 'dark'
                    setTheme(value)
                    applyTheme(value)
                  }}
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                </select>
                <p className="help-text">Applies immediately and is remembered in this browser.</p>
              </div>
            </Disclosure>
          </Accordion>

          <Card aria-labelledby="boundaries-title">
            <CardHeader
              id="boundaries-title"
              title="System boundaries"
              description="Limits set outside this screen. They protect your files and network even if a plan is wrong."
            />
            <ul className="boundaries">
              <li>
                <Icon icon={Sparkles} size={20} className="boundaries__icon" />
                <div>
                  <p className="boundaries__title">
                    Local model:{' '}
                    {model.isLoading
                      ? 'Checking…'
                      : model.data?.available
                        ? 'Ready'
                        : 'Unavailable'}
                  </p>
                  <p className="muted small">
                    {model.data?.message || 'Demo planning works without a model.'}
                  </p>
                </div>
              </li>
              <li>
                <Icon icon={FolderLock} size={20} className="boundaries__icon" />
                <div>
                  <p className="boundaries__title">
                    {plural(data.approved_workspace_count, 'operator-approved workspace')}{' '}
                    configured
                  </p>
                  <p className="muted small">
                    Tasks can only read folders listed in the local environment file.
                  </p>
                </div>
              </li>
              <li>
                <Icon icon={Globe} size={20} className="boundaries__icon" />
                <div>
                  <p className="boundaries__title">
                    Public HTTPS fetches{' '}
                    {data.network_access_enabled ? 'need a task grant' : 'are disabled'}
                  </p>
                  <p className="muted small">
                    Off for every new task unless you turn it on, and each request still waits for
                    your approval of the exact address.
                  </p>
                </div>
              </li>
            </ul>
          </Card>
        </>
      )}

      <ConfirmDialog
        open={confirmRetention !== null}
        title="Delete old tasks automatically?"
        description={`Completed, failed and cancelled tasks older than ${confirmRetention?.retention_days ?? 0} days will be deleted with their journals, uploaded inputs and artifacts. This cannot be undone.`}
        confirmLabel="Turn on automatic deletion"
        cancelLabel="Keep everything"
        pending={save.isPending}
        onConfirm={() => confirmRetention && save.mutate(confirmRetention)}
        onCancel={() => setConfirmRetention(null)}
      />
    </div>
  )
}
