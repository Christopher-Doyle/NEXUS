import { useState, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { buildTaskDraft, validateTaskInputs } from '../features/task/taskDraft'
import { api } from '../lib/api'

export function NewTaskPage() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [goal, setGoal] = useState(
    'Read the sample project notes and generate a structured report.',
  )
  const [constraints, setConstraints] = useState('')
  const [success, setSuccess] = useState('A Markdown report with findings and source references.')
  const [workspace, setWorkspace] = useState('')
  const [network, setNetwork] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [inputError, setInputError] = useState('')
  const mutation = useMutation({
    mutationFn: api.createTask,
    onSuccess: (task) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      navigate(`/tasks/${task.id}/plan`)
    },
  })

  async function submit(event: FormEvent) {
    event.preventDefault()
    setInputError('')
    const problem = validateTaskInputs({ workspace, files })
    if (problem) {
      setInputError(problem)
      return
    }
    mutation.mutate(await buildTaskDraft({ goal, constraints, success, workspace, network, files }))
  }

  return (
    <main>
      <div className="page-heading">
        <p className="kicker">New task</p>
        <h1>Define the objective.</h1>
        <p>
          Review your plan before any tools run. The default demo uses synthetic notes and no
          network access.
        </p>
      </div>
      <form className="form-panel" onSubmit={submit}>
        <label htmlFor="goal">Goal</label>
        <textarea
          id="goal"
          rows={4}
          required
          minLength={8}
          maxLength={4000}
          value={goal}
          onChange={(event) => setGoal(event.target.value)}
        />
        <label htmlFor="constraints">
          Constraints <span className="optional">one per line, optional</span>
        </label>
        <textarea
          id="constraints"
          rows={3}
          value={constraints}
          onChange={(event) => setConstraints(event.target.value)}
          placeholder="Use only the supplied sample notes"
        />
        <label htmlFor="success">Success criteria</label>
        <textarea
          id="success"
          rows={2}
          value={success}
          onChange={(event) => setSuccess(event.target.value)}
        />
        <label htmlFor="workspace">
          Approved workspace folder{' '}
          <span className="optional">optional, configured by the operator</span>
        </label>
        <input
          id="workspace"
          value={workspace}
          onChange={(event) => setWorkspace(event.target.value)}
          placeholder="C:\Projects\Notes"
        />
        <label htmlFor="files">
          Supporting files <span className="optional">up to five .md or .txt files</span>
        </label>
        <input
          id="files"
          type="file"
          accept=".md,.txt"
          multiple
          onChange={(event) => setFiles(Array.from(event.target.files || []))}
        />
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={network}
            onChange={(event) => setNetwork(event.target.checked)}
          />{' '}
          Allow approved HTTPS text fetches
        </label>
        <div className="scope-note">
          <strong>Task scope</strong>
          <p>
            {workspace
              ? 'Read the approved folder'
              : files.length
                ? `Read ${files.length} attached file(s)`
                : 'Read two supplied demo notes'}{' '}
            · Search selected files · Write a Markdown report after approval ·{' '}
            {network ? 'Public HTTPS text only after separate URL approval' : 'No network access'}
          </p>
        </div>
        {inputError && (
          <p className="form-error" role="alert">
            {inputError}
          </p>
        )}
        {mutation.isError && (
          <p className="form-error" role="alert">
            {mutation.error.message}
          </p>
        )}
        <button className="button" disabled={mutation.isPending}>
          {mutation.isPending ? 'Creating…' : 'Create task'}
        </button>
      </form>
    </main>
  )
}
