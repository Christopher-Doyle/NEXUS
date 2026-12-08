import { Cpu, Server, Workflow, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { useSystemStatus } from './systemStatus'

type Tone = 'ok' | 'warn' | 'idle' | 'unknown'

function Pill({
  icon,
  label,
  value,
  tone,
  to,
}: {
  icon: LucideIcon
  label: string
  value: string
  tone: Tone
  to?: string
}) {
  const content = (
    <>
      <span className={`pill__lamp pill__lamp--${tone}`} aria-hidden="true" />
      <Icon icon={icon} size={15} />
      <span className="pill__label">{label}</span>
      <span className="pill__value">{value}</span>
    </>
  )
  return to ? (
    <Link to={to} className="pill pill--link">
      {content}
      <span className="sr-only">, open model settings</span>
    </Link>
  ) : (
    <span className="pill">{content}</span>
  )
}

export function StatusPills() {
  const { health, worker, model } = useSystemStatus()
  const api: [string, Tone] = health.isLoading
    ? ['Checking', 'unknown']
    : health.isSuccess
      ? ['Online', 'ok']
      : ['Offline', 'warn']
  const run: [string, Tone] = worker.isLoading
    ? ['Checking', 'unknown']
    : worker.data?.active
      ? ['Running', 'ok']
      : ['Stopped', 'warn']
  const llm: [string, Tone] = model.isLoading
    ? ['Checking', 'unknown']
    : model.data?.available
      ? [model.data.model, 'ok']
      : model.data?.model
        ? ['Unavailable', 'warn']
        : ['Demo planner', 'idle']
  return (
    <div className="pills" aria-label="System status" role="group">
      <Pill icon={Server} label="API" value={api[0]} tone={api[1]} />
      <Pill icon={Workflow} label="Worker" value={run[0]} tone={run[1]} />
      <Pill icon={Cpu} label="Model" value={llm[0]} tone={llm[1]} to="/settings" />
    </div>
  )
}
