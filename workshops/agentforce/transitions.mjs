import cases from './cases.json' with { type: 'json' }

export { cases }

export function start(scenario = 'review') {
  if (scenario !== 'review' && scenario !== 'routine') throw new RangeError('Choose review or routine.')
  const request = cases[scenario]
  const review = request.requested > cases.policy.limit
  return {
    ...cases.policy,
    ...request,
    status: review ? 'review' : 'pending',
    approved: review ? null : request.requested,
    receipt: null,
  }
}

export function advance(state, action) {
  if (state.status === 'review') {
    if (action === 'approve') return { ...state, status: 'pending', approved: state.eligible }
    if (action === 'decline') return { ...state, status: 'declined' }
  }
  if (state.status === 'pending' && action === 'recover') {
    // Read the original processor record. Never issue another refund to obtain a receipt.
    const receipt = cases.receipts.find(row =>
      row.operation === state.operation && row.amount === state.approved && row.currency === state.currency)
    if (receipt) return { ...state, status: 'confirmed', receipt: { ...receipt } }
  }
  return state
}
