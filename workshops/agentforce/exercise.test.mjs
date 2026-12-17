import test from 'node:test'
import assert from 'node:assert/strict'
import { start, advance, cases } from './transitions.mjs'

test('review holds payment, then a reduced approval still needs a processor receipt', () => {
  const queued = start()
  assert.equal(queued.status, 'review')
  assert.equal(queued.approved, null)
  assert.equal(advance(queued, 'recover'), queued)
  const pending = advance(queued, 'approve')
  assert.equal(pending.approved, 600)
  assert.equal(pending.status, 'pending')
  assert.equal(pending.receipt, null)
  assert.equal(advance(pending, 'resubmit'), pending)

  const confirmed = advance(pending, 'recover')
  assert.equal(confirmed.status, 'confirmed')
  assert.equal(confirmed.receipt.operation, queued.operation)
  assert.equal(confirmed.receipt.amount, pending.approved)
  assert.equal(confirmed.receipt.currency, queued.currency)
  for (const action of ['recover', 'resubmit', 'approve', 'decline']) {
    assert.equal(advance(confirmed, action), confirmed)
  }
  assert.equal(cases.receipts.filter(row => row.operation === queued.operation).length, 1)
})

test('a mismatch in any receipt field leaves the outcome open', () => {
  const pending = advance(start(), 'approve')
  for (const mismatch of [{ operation: 'unknown' }, { approved: 900 }, { currency: 'CAD' }]) {
    const state = { ...pending, ...mismatch }
    assert.equal(advance(state, 'recover'), state)
  }
})

test('decline ends the request without a refund', () => {
  const declined = advance(start(), 'decline')
  assert.equal(declined.status, 'declined')
  assert.equal(declined.approved, null)
  assert.equal(declined.receipt, null)
  for (const action of ['approve', 'recover', 'resubmit']) assert.equal(advance(declined, action), declined)
})

test('the routine path skips review and matches its own receipt', () => {
  const pending = start('routine')
  assert.equal(pending.status, 'pending')
  assert.equal(pending.receipt, null)
  assert.equal(advance(pending, 'recover').receipt.amount, 400)
})
