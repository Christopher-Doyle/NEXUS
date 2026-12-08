import { expect, test } from 'vitest'
import { truncateMiddle } from '../components/CopyableHash'
import { formatBytes, formatDuration, formatState, parseTimestamp, plural } from './format'

test('states read as words', () => {
  expect(formatState('waiting_approval')).toBe('waiting approval')
})

test('byte sizes use decimal units like Ollama', () => {
  expect(formatBytes(512)).toBe('512 bytes')
  expect(formatBytes(6_600_000_000)).toBe('6.6 GB')
  expect(formatBytes(null)).toBe('Unknown')
})

test('durations are short and never negative', () => {
  expect(formatDuration('2026-12-09T10:00:00Z', '2026-12-09T10:00:01.400Z')).toBe('1.4 s')
  expect(formatDuration('2026-12-09T10:00:00Z', '2026-12-09T10:02:05Z')).toBe('2 min 5 s')
  expect(formatDuration('2026-12-09T10:00:05Z', '2026-12-09T10:00:00Z')).toBe('—')
  expect(formatDuration(null, null)).toBe('—')
})

test('plural agrees with the count', () => {
  expect(plural(1, 'step')).toBe('1 step')
  expect(plural(3, 'process', 'processes')).toBe('3 processes')
})

test('hashes keep both ends when truncated', () => {
  const digest = 'a'.repeat(6) + 'b'.repeat(52) + 'c'.repeat(6)
  expect(truncateMiddle(digest)).toBe('aaaaaa…cccccc')
  expect(truncateMiddle('short')).toBe('short')
})

test('timestamps without an offset are read as UTC, not local time', () => {
  expect(parseTimestamp('2026-12-09T00:08:48').toISOString()).toBe('2026-12-09T00:08:48.000Z')
  expect(parseTimestamp('2026-12-09T00:08:48.250').toISOString()).toBe('2026-12-09T00:08:48.250Z')
  expect(parseTimestamp('2026-12-09T02:08:48+02:00').toISOString()).toBe('2026-12-09T00:08:48.000Z')
  expect(parseTimestamp('2026-12-09T00:08:48Z').toISOString()).toBe('2026-12-09T00:08:48.000Z')
})
