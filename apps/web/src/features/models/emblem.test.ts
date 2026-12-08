import { expect, test } from 'vitest'
import { emblemSpec, fnv1a, monogram } from './emblem'

test('the same family name always produces the same emblem', () => {
  expect(emblemSpec('qwen3.5')).toEqual(emblemSpec('qwen3.5'))
  expect(emblemSpec('Qwen3.5')).toEqual(emblemSpec('qwen3.5'))
})

test('different names produce different geometry', () => {
  const names = ['qwen3.5', 'llama3.2', 'mistral', 'gemma3', 'phi4', 'deepseek-r1']
  const marks = new Set(names.map((name) => JSON.stringify(emblemSpec(name))))
  expect(marks.size).toBe(names.length)
})

test('shapes stay within the design limits', () => {
  for (const name of ['a', 'qwen3.5', 'llama3.2', 'mistral', 'x'.repeat(100)]) {
    const spec = emblemSpec(name)
    expect(spec.sides).toBeGreaterThanOrEqual(3)
    expect(spec.sides).toBeLessThanOrEqual(8)
    expect(spec.hue >= 55 && spec.hue <= 95).toBe(false)
    expect(spec.hue).toBeLessThan(360)
    expect(spec.outer.startsWith('M')).toBe(true)
  }
})

test('monograms use the first letter and first digit', () => {
  expect(monogram('qwen3.5')).toBe('Q3')
  expect(monogram('mistral')).toBe('MI')
  expect(monogram('---')).toBe('?')
})

test('fnv1a matches the published 32-bit test vector', () => {
  expect(fnv1a('a')).toBe(0xe40c292c)
})
