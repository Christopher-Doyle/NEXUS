import type { InstalledModel } from '../../lib/api'

export type PlannerChoice = { kind: 'demo' } | { kind: 'ollama'; model: string }

export type ModelFamily = {
  /** Repository name shared by the variants, e.g. `qwen3.5`. */
  group: string
  /** Architecture reported by Ollama, when present. */
  family: string | null
  variants: InstalledModel[]
}

export const DEMO_CARD_ID = 'demo'

/** One card per repository group, variants ordered by tag, groups by name. */
export function groupModels(models: InstalledModel[]): ModelFamily[] {
  const groups = new Map<string, InstalledModel[]>()
  for (const model of models) groups.set(model.group, [...(groups.get(model.group) ?? []), model])
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([group, variants]) => ({
      group,
      family: variants.find((variant) => variant.family)?.family ?? null,
      variants: [...variants].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
      ),
    }))
}

/** Short size labels for a card, e.g. `9.2B · 4B`; falls back to the tag after the colon. */
export function sizeLabels(family: ModelFamily): string[] {
  const labels = family.variants.map(
    (variant) => variant.parameter_size ?? variant.name.split(':')[1] ?? variant.name,
  )
  return [...new Set(labels)]
}

export function choiceLabel(choice: PlannerChoice): string {
  return choice.kind === 'demo' ? 'Deterministic demo planner' : choice.model
}
