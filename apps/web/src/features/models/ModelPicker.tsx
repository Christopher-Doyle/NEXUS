import { useId, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CircleAlert, PackageOpen, RefreshCw, Unplug } from 'lucide-react'
import { Badge } from '../../components/Badge'
import { EmptyState } from '../../components/EmptyState'
import { Icon } from '../../components/Icon'
import { Skeleton } from '../../components/Skeleton'
import { api, type InstalledModel, type ModelCatalog } from '../../lib/api'
import { formatBytes, formatDateTime, plural } from '../../lib/format'
import { Carousel, type CarouselItem } from './Carousel'
import {
  DEMO_CARD_ID,
  groupModels,
  sizeLabels,
  type ModelFamily,
  type PlannerChoice,
} from './catalog'
import { DemoEmblem, ModelEmblem } from './ModelEmblem'

/** Query hook shared by the picker, Settings and the wizard. */
export function useModelCatalog() {
  return useQuery({ queryKey: ['models'], queryFn: api.models, retry: false, staleTime: 10_000 })
}

function catalogNotice(catalog: ModelCatalog | undefined, error: Error | null, retry: () => void) {
  const again = (
    <button type="button" className="button button--secondary button--small" onClick={retry}>
      <Icon icon={RefreshCw} size={16} weight="semibold" />
      Check again
    </button>
  )
  if (error) {
    return (
      <EmptyState
        icon={CircleAlert}
        tone="danger"
        title="NEXUS could not read the model list"
        action={again}
      >
        <p>{error.message}</p>
      </EmptyState>
    )
  }
  if (!catalog || catalog.status === 'ready') return null
  if (catalog.status === 'unreachable') {
    return (
      <EmptyState icon={Unplug} tone="warning" title="Ollama is not running" action={again}>
        <p>
          Start the Ollama app, or run <code>ollama serve</code> in a terminal, then check again.
          NEXUS only connects to Ollama on this computer. The demo planner works without it.
        </p>
      </EmptyState>
    )
  }
  if (catalog.status === 'empty') {
    return (
      <EmptyState
        icon={PackageOpen}
        tone="neutral"
        title="No local models installed yet"
        action={again}
      >
        <p>
          Install one with <code>ollama pull &lt;model&gt;</code>, for example{' '}
          <code>ollama pull qwen3.5:9b</code>. NEXUS never downloads models itself.
        </p>
      </EmptyState>
    )
  }
  return (
    <EmptyState
      icon={CircleAlert}
      tone="warning"
      title="Ollama sent an unexpected response"
      action={again}
    >
      <p>{catalog.message}. Restart Ollama and check again.</p>
    </EmptyState>
  )
}

function FamilyCard({
  family,
  inUse,
  chosen,
}: {
  family: ModelFamily
  inUse: boolean
  chosen: boolean
}) {
  return (
    <>
      <ModelEmblem name={family.group} />
      <span className="model-card__name">{family.group}</span>
      <span className="model-card__meta">
        {family.family ? `${family.family} architecture` : 'Architecture not reported'}
      </span>
      <span className="model-card__sizes mono">{sizeLabels(family).join(' · ')}</span>
      <span className="model-card__badges">
        <Badge tone="neutral">{plural(family.variants.length, 'variant')} installed</Badge>
        {chosen && <Badge tone="accent">Selected</Badge>}
        {!chosen && inUse && <Badge tone="success">Current default</Badge>}
      </span>
    </>
  )
}

function DemoCard({ chosen }: { chosen: boolean }) {
  return (
    <>
      <DemoEmblem />
      <span className="model-card__name">Deterministic demo planner</span>
      <span className="model-card__meta">No model needed</span>
      <span className="model-card__sizes mono">Fixed read → report plan</span>
      <span className="model-card__badges">
        <Badge tone="neutral">Always available</Badge>
        {chosen && <Badge tone="accent">Selected</Badge>}
      </span>
    </>
  )
}

function VariantDetails({ model }: { model: InstalledModel }) {
  const rows: [string, string, boolean?][] = [
    ['Model tag', model.name, true],
    ['Architecture', model.family ?? 'Not reported'],
    ['Parameters', model.parameter_size ?? 'Not reported', true],
    ['Quantisation', model.quantization ?? 'Not reported', true],
    ['Size on disk', formatBytes(model.size_bytes), true],
    ['Last modified', formatDateTime(model.modified_at)],
  ]
  return (
    <dl className="details-grid">
      {rows.map(([term, value, mono]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd className={mono ? 'mono' : undefined}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * "Choose your model": one card per installed Ollama family plus the demo planner,
 * a variant list for the chosen family, its details, and a confirm action.
 * The user never types a model name.
 */
export function ModelPicker({
  committed,
  onUse,
  pending = false,
  demoActionLabel = 'Use the demo planner',
  context,
}: {
  /** The choice currently in effect (saved default or this task's planner). */
  committed: PlannerChoice
  onUse: (choice: PlannerChoice) => void
  pending?: boolean
  demoActionLabel?: string
  context: 'settings' | 'wizard'
}) {
  const catalog = useModelCatalog()
  const families = useMemo(() => groupModels(catalog.data?.models ?? []), [catalog.data])
  const committedGroup =
    committed.kind === 'ollama'
      ? (families.find((family) =>
          family.variants.some((variant) => variant.name === committed.model),
        )?.group ?? null)
      : DEMO_CARD_ID
  const [cardId, setCardId] = useState<string | null>(null)
  const [variantByGroup, setVariantByGroup] = useState<Record<string, string>>({})
  const selectId = useId()

  const activeCard = cardId ?? committedGroup ?? DEMO_CARD_ID
  const family = families.find((item) => item.group === activeCard)
  const variantName =
    family &&
    (variantByGroup[family.group] ??
      (committed.kind === 'ollama' && family.variants.some((v) => v.name === committed.model)
        ? committed.model
        : family.variants[0].name))
  const variant = family?.variants.find((item) => item.name === variantName)
  const configured = catalog.data?.configured_model ?? ''

  const items: CarouselItem[] = [
    {
      id: DEMO_CARD_ID,
      label: 'Deterministic demo planner',
      content: <DemoCard chosen={committed.kind === 'demo'} />,
    },
    ...families.map((item) => ({
      id: item.group,
      label: item.group,
      content: (
        <FamilyCard
          family={item}
          chosen={committedGroup === item.group}
          inUse={item.variants.some((v) => v.name === configured)}
        />
      ),
    })),
  ]

  const isCommitted =
    activeCard === DEMO_CARD_ID
      ? committed.kind === 'demo'
      : committed.kind === 'ollama' && committed.model === variant?.name

  return (
    <div className="model-picker">
      <div className="model-picker__intro">
        <h3 className="model-picker__title">Choose your model</h3>
        <p className="muted">
          {context === 'wizard'
            ? 'Pick how NEXUS drafts this task’s plan. You review every step before anything runs.'
            : 'Installed local models from Ollama on this computer. Plans are always reviewed before they run.'}
        </p>
      </div>

      {catalog.isLoading ? (
        <div
          className="carousel carousel--loading"
          role="group"
          aria-busy="true"
          aria-label="Loading installed models"
        >
          <ul className="carousel__viewport">
            {[0, 1, 2].map((index) => (
              <li key={index} className="carousel__item">
                <div className="model-card model-card--skeleton">
                  <Skeleton width="56px" height="56px" radius="12px" />
                  <Skeleton width="60%" height="1.1em" />
                  <Skeleton width="80%" height="0.9em" />
                  <Skeleton width="40%" height="0.9em" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <Carousel
          label="Choose your model"
          items={items}
          selectedId={activeCard}
          onSelect={setCardId}
        />
      )}

      {catalogNotice(catalog.data, catalog.error, () => void catalog.refetch())}

      {catalog.data?.configured_model &&
        !catalog.data.configured_installed &&
        catalog.data.reachable && (
          <p className="inline-note">
            Your saved default <code>{catalog.data.configured_model}</code> is not installed in
            Ollama. Choose an installed model below.
          </p>
        )}

      <div className="model-picker__detail">
        {family && variant ? (
          <>
            <div className="field">
              <label htmlFor={selectId}>Installed variant</label>
              <select
                id={selectId}
                value={variant.name}
                onChange={(event) =>
                  setVariantByGroup((current) => ({
                    ...current,
                    [family.group]: event.target.value,
                  }))
                }
              >
                {family.variants.map((item) => (
                  <option key={item.name} value={item.name}>
                    {[
                      item.name,
                      item.parameter_size,
                      item.quantization,
                      item.size_bytes !== null ? formatBytes(item.size_bytes) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </option>
                ))}
              </select>
            </div>
            <VariantDetails model={variant} />
            {!variant.selectable && (
              <p className="inline-note">
                This tag contains characters NEXUS settings do not accept. Rename it in Ollama with{' '}
                <code>ollama cp</code> to use it.
              </p>
            )}
            <div className="model-picker__actions">
              <button
                type="button"
                className="button button--primary"
                disabled={pending || !variant.selectable || isCommitted}
                onClick={() => onUse({ kind: 'ollama', model: variant.name })}
              >
                {isCommitted ? 'In use' : pending ? 'Saving…' : 'Use this model'}
              </button>
              <span className="muted small">
                {context === 'wizard'
                  ? 'Also saved as your default model for local planning.'
                  : 'Saved locally. New plans use it when you choose the local model planner.'}
              </span>
            </div>
          </>
        ) : (
          <>
            <p className="model-picker__demo-copy">
              The demo planner builds the same plan every time: read each selected file, then write
              one cited Markdown report. It needs no model and runs entirely offline, which makes it
              the reference path for testing.
            </p>
            <div className="model-picker__actions">
              <button
                type="button"
                className="button button--primary"
                disabled={pending || isCommitted}
                onClick={() => onUse({ kind: 'demo' })}
              >
                {isCommitted ? 'In use' : demoActionLabel}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
