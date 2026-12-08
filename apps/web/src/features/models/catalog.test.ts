import { expect, test } from 'vitest'
import type { InstalledModel } from '../../lib/api'
import { choiceLabel, groupModels, sizeLabels } from './catalog'

function model(name: string, extra: Partial<InstalledModel> = {}): InstalledModel {
  return {
    name,
    group: name.split(':')[0],
    family: null,
    parameter_size: null,
    quantization: null,
    size_bytes: null,
    modified_at: null,
    selectable: true,
    ...extra,
  }
}

test('variants are grouped into one card per repository name', () => {
  const families = groupModels([
    model('qwen3.5:9b', { family: 'qwen3', parameter_size: '9.2B' }),
    model('llama3.2:3b'),
    model('qwen3.5:4b', { parameter_size: '4B' }),
  ])
  expect(families.map((family) => family.group)).toEqual(['llama3.2', 'qwen3.5'])
  expect(families[1].variants.map((variant) => variant.name)).toEqual(['qwen3.5:4b', 'qwen3.5:9b'])
  expect(families[1].family).toBe('qwen3')
})

test('size labels prefer parameter sizes and fall back to the tag', () => {
  const [family] = groupModels([
    model('mistral:latest'),
    model('mistral:7b', { parameter_size: '7.2B' }),
  ])
  expect(sizeLabels(family)).toEqual(['7.2B', 'latest'])
})

test('choice labels name the demo planner or the exact model tag', () => {
  expect(choiceLabel({ kind: 'demo' })).toBe('Deterministic demo planner')
  expect(choiceLabel({ kind: 'ollama', model: 'qwen3.5:9b' })).toBe('qwen3.5:9b')
})
