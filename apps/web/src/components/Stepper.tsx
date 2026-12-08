import { Check } from 'lucide-react'
import { Icon } from './Icon'

export type StepperStep = { id: string; label: string }

/**
 * Wizard progress. Completed and current steps are buttons so people can go
 * back; later steps are inert until the earlier ones are valid.
 */
export function Stepper({
  steps,
  current,
  reachable,
  onSelect,
  label,
}: {
  steps: StepperStep[]
  current: number
  /** Highest step index the user may jump to. */
  reachable: number
  onSelect: (index: number) => void
  label: string
}) {
  return (
    <nav aria-label={label} className="stepper">
      <ol className="stepper__list">
        {steps.map((step, index) => {
          const state = index < current ? 'done' : index === current ? 'current' : 'upcoming'
          const content = (
            <>
              <span className="stepper__marker" aria-hidden="true">
                {state === 'done' ? <Icon icon={Check} size={14} weight="semibold" /> : index + 1}
              </span>
              <span className="stepper__label">
                {step.label}
                <span className="sr-only">
                  {state === 'done' ? ' (completed)' : state === 'current' ? '' : ' (not started)'}
                </span>
              </span>
            </>
          )
          return (
            <li key={step.id} className={`stepper__item stepper__item--${state}`}>
              {index <= reachable ? (
                <button
                  type="button"
                  className="stepper__button"
                  aria-current={state === 'current' ? 'step' : undefined}
                  onClick={() => onSelect(index)}
                >
                  {content}
                </button>
              ) : (
                <span className="stepper__button is-disabled">{content}</span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
