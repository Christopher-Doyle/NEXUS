import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { applyTheme, currentTheme, type Theme } from '../features/settings/theme'
import { api, type LocalSettings } from '../lib/api'

export function SettingsPage() {
  const [theme, setTheme] = useState<Theme>(currentTheme)
  const queryClient = useQueryClient()
  const settings = useQuery({ queryKey: ['settings'], queryFn: api.settings })
  const model = useQuery({ queryKey: ['model'], queryFn: api.modelStatus, retry: false })
  const save = useMutation({
    mutationFn: api.updateSettings,
    onSuccess: (value) => {
      queryClient.setQueryData(['settings'], value)
      queryClient.invalidateQueries({ queryKey: ['model'] })
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const changes: Pick<
      LocalSettings,
      | 'ollama_model'
      | 'planning_style'
      | 'ollama_timeout_seconds'
      | 'task_timeout_seconds'
      | 'retention_days'
    > = {
      ollama_model: String(form.get('ollama_model') || '').trim(),
      planning_style: String(form.get('planning_style')) as LocalSettings['planning_style'],
      ollama_timeout_seconds: Number(form.get('ollama_timeout_seconds')),
      task_timeout_seconds: Number(form.get('task_timeout_seconds')),
      retention_days: Number(form.get('retention_days')),
    }
    if (
      changes.retention_days > 0 &&
      changes.retention_days !== settings.data?.retention_days &&
      !window.confirm(
        `Automatically delete completed, failed and cancelled tasks older than ${changes.retention_days} days? This includes their journals, uploaded inputs and artifacts.`,
      )
    )
      return
    save.mutate(changes)
  }

  return (
    <main>
      <div className="page-heading">
        <p className="kicker">Local configuration</p>
        <h1>Settings.</h1>
        <p>
          Choose a model and execution limits. Folder grants stay in the operator's local
          environment file.
        </p>
      </div>
      {settings.isLoading ? (
        <section className="empty-panel">
          <p>Loading settings…</p>
        </section>
      ) : settings.isError || !settings.data ? (
        <section className="empty-panel">
          <p role="alert">{settings.error?.message || 'Settings unavailable'}</p>
        </section>
      ) : (
        <>
          <form
            className="form-panel"
            key={`${settings.data.ollama_model}-${settings.data.planning_style}-${settings.data.ollama_timeout_seconds}-${settings.data.task_timeout_seconds}-${settings.data.retention_days}`}
            onSubmit={submit}
          >
            <label htmlFor="setting-model">
              Installed Ollama model <span className="optional">optional</span>
            </label>
            <input
              id="setting-model"
              name="ollama_model"
              defaultValue={settings.data.ollama_model}
              maxLength={100}
              placeholder="qwen3.5:9b"
            />
            <label htmlFor="setting-planning-style">Planning style</label>
            <select
              id="setting-planning-style"
              name="planning_style"
              defaultValue={settings.data.planning_style}
            >
              <option value="concise">Concise plan</option>
              <option value="detailed">Detailed plan</option>
            </select>
            <label htmlFor="setting-model-timeout">Model planning timeout, seconds</label>
            <input
              id="setting-model-timeout"
              name="ollama_timeout_seconds"
              type="number"
              min={10}
              max={180}
              required
              defaultValue={settings.data.ollama_timeout_seconds}
            />
            <label htmlFor="setting-task-timeout">Task dispatch deadline, seconds</label>
            <input
              id="setting-task-timeout"
              name="task_timeout_seconds"
              type="number"
              min={60}
              max={86400}
              required
              defaultValue={settings.data.task_timeout_seconds}
            />
            <p className="help-text">
              The deadline stops new tool actions after it expires. An action already in progress
              may finish.
            </p>
            <label htmlFor="setting-retention">Completed task retention</label>
            <select
              id="setting-retention"
              name="retention_days"
              defaultValue={settings.data.retention_days}
            >
              <option value="0">Keep until I delete them</option>
              <option value="30">30 days</option>
              <option value="90">90 days</option>
              <option value="365">365 days</option>
            </select>
            <p className="help-text">
              The local worker checks at startup and about once an hour. Only completed, failed and
              cancelled tasks are eligible. Deletion also removes NEXUS-owned inputs, journals and
              artifacts; selected external folders remain untouched.
            </p>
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
            <button className="button" disabled={save.isPending}>
              {save.isPending ? 'Saving…' : 'Save settings'}
            </button>
          </form>
          <section className="empty-panel">
            <h2>System boundaries</h2>
            <div className="status-row">
              <span>Local model</span>
              <strong className={model.data?.available ? 'good' : 'muted'}>
                {model.isLoading ? 'Checking…' : model.data?.available ? 'Ready' : 'Unavailable'}
              </strong>
            </div>
            <p>{model.data?.message || 'Demo planning works without a model.'}</p>
            <p>
              {settings.data.approved_workspace_count} operator-approved workspace
              {settings.data.approved_workspace_count === 1 ? '' : 's'} configured. Public HTTPS
              fetches are off by default and require a task grant plus exact approval.
            </p>
          </section>
          <section className="empty-panel">
            <h2>Appearance</h2>
            <label htmlFor="setting-theme">Appearance</label>
            <select
              id="setting-theme"
              className="theme-select"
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
            <p>This preference is stored in this browser.</p>
          </section>
        </>
      )}
    </main>
  )
}
