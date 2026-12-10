import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  normalizeDateAnswer,
  normalizeTextAnswer,
  normalizeSecurityAnswer,
} from '../lib/security-answer'

test('normalizeDateAnswer: accepts varied natural and numeric DMY formats for 10 December 2026', () => {
  const validInputs = [
    '10th December 2026',
    '10 December 2026',
    'December 10, 2026',
    '10 Dec 2026',
    '10/12/2026',
    '10-12-2026',
    '10.12.2026',
    '2026-12-10',
    '  10th   DECEMBER ,  2026  ',
    'december   10,   2026',
    ' 10 / 12 / 2026 ',
  ]

  for (const input of validInputs) {
    assert.equal(normalizeDateAnswer(input), '2026-12-10', `Expected "${input}" -> 2026-12-10`)
  }
})

test('normalizeDateAnswer: rejects invalid calendar dates, incomplete dates, and relative dates', () => {
  const invalidInputs: unknown[] = [
    '31/02/2026',
    'December 2026',
    '10 December',
    'today',
    'tomorrow',
    'yesterday',
    'last week',
    'now',
    '',
    '   ',
    null,
    undefined,
    12345,
    'x'.repeat(41),
  ]

  for (const input of invalidInputs) {
    assert.equal(normalizeDateAnswer(input), null, `Expected "${String(input)}" -> null`)
  }
})

test('normalizeTextAnswer: trims, lowercases, and collapses internal spaces', () => {
  assert.equal(normalizeTextAnswer('  St.   Mary   College  '), 'st. mary college')
  assert.equal(normalizeTextAnswer('LAGOS'), 'lagos')
  assert.equal(normalizeTextAnswer('   '), null)
  assert.equal(normalizeTextAnswer(42), null)
})

test('normalizeSecurityAnswer: dispatches by answer type', () => {
  assert.equal(normalizeSecurityAnswer('10 December 2026', 'date'), '2026-12-10')
  assert.equal(normalizeSecurityAnswer('  My   Answer  ', 'text'), 'my answer')
})
