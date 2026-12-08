import { expect, test } from 'vitest'
import { sortRows } from './tableSort'

const rows = [
  { name: 'step 10', size: 3 },
  { name: 'step 9', size: 12 },
  { name: 'Step 2', size: 3 },
]

test('strings sort in natural order, case-insensitively', () => {
  expect(sortRows(rows, (row) => row.name, 'ascending').map((row) => row.name)).toEqual([
    'Step 2',
    'step 9',
    'step 10',
  ])
})

test('numbers sort numerically and descending reverses the order', () => {
  expect(sortRows(rows, (row) => row.size, 'descending').map((row) => row.size)).toEqual([12, 3, 3])
})

test('ties keep their original order and the input is not mutated', () => {
  const before = [...rows]
  const sorted = sortRows(rows, (row) => row.size, 'ascending')
  expect(sorted.map((row) => row.name)).toEqual(['step 10', 'Step 2', 'step 9'])
  expect(rows).toEqual(before)
})
