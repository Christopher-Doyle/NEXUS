import { Check, Hand, X } from 'lucide-react'
import { CopyableHash } from '../../components/CopyableHash'
import { Icon } from '../../components/Icon'
import type { Approval, Step } from '../../lib/api'
import { formatDateTime } from '../../lib/format'
import { stepTarget, toolInfo } from '../plan/toolInfo'

/**
 * The hold point. Shows exactly what will happen if approved, bound to the
 * step's argument hash; approval of edited arguments is impossible server-side.
 */
export function ApprovalPanel({
  approvals,
  steps,
  pending,
  onDecide,
}: {
  approvals: Approval[]
  steps: Step[]
  pending: boolean
  onDecide: (approval: Approval, decision: 'approved' | 'rejected') => void
}) {
  return (
    <section className="hold" aria-labelledby="hold-title">
      <div className="hold__stripe" aria-hidden="true" />
      <div className="hold__body">
        <header className="hold__header">
          <span className="hold__icon">
            <Icon icon={Hand} size={22} weight="semibold" />
          </span>
          <div>
            <h2 id="hold-title" className="hold__title">
              Approval required
            </h2>
            <p className="hold__lead">
              The task is paused at this step. Approval covers only the exact action below; if the
              plan changes, NEXUS asks again.
            </p>
          </div>
        </header>
        {approvals.map((approval) => {
          const step = steps.find((item) => item.id === approval.step_id)
          const tool = step ? toolInfo(step.tool_name) : null
          const isFetch = approval.requested_action.startsWith('Fetch HTTPS')
          return (
            <article key={approval.id} className="hold__request">
              <p className="hold__action">{approval.requested_action}</p>
              <dl className="hold__facts">
                {step && tool && (
                  <>
                    <div>
                      <dt>Step</dt>
                      <dd>
                        {step.ordinal}. {step.description}
                      </dd>
                    </div>
                    <div>
                      <dt>Tool</dt>
                      <dd>
                        <Icon icon={tool.icon} size={16} /> {tool.label}{' '}
                        <span className="mono muted">({step.tool_name})</span>
                      </dd>
                    </div>
                    <div>
                      <dt>{isFetch ? 'Address' : 'File'}</dt>
                      <dd className="mono">{stepTarget(step)}</dd>
                    </div>
                  </>
                )}
                <div>
                  <dt>Scope</dt>
                  <dd>
                    <CopyableHash value={approval.scope_hash} label="Scope hash" />
                  </dd>
                </div>
                <div>
                  <dt>Expires</dt>
                  <dd>
                    {approval.expires_at
                      ? formatDateTime(approval.expires_at)
                      : 'With the task deadline'}
                  </dd>
                </div>
              </dl>
              <p className="hold__consequence small">
                {isFetch
                  ? 'Approving lets the worker make one HTTPS request to this address. If the outcome is uncertain it is not retried.'
                  : 'Approving lets the worker create this one report file. Rejecting stops the task with no file written.'}
              </p>
              <div className="hold__actions">
                <button
                  className="button button--approve button--large"
                  onClick={() => onDecide(approval, 'approved')}
                  disabled={pending}
                >
                  <Icon icon={Check} size={18} weight="semibold" />
                  {isFetch ? 'Approve request' : 'Approve write'}
                </button>
                <button
                  className="button button--secondary button--large"
                  onClick={() => onDecide(approval, 'rejected')}
                  disabled={pending}
                >
                  <Icon icon={X} size={18} weight="semibold" />
                  Reject
                </button>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
