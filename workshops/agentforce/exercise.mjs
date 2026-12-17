import { start, advance } from './transitions.mjs'

const [path = 'review', ...extra] = process.argv.slice(2)
if (extra.length || !['review', 'pending', 'routine', 'decline'].includes(path)) {
  console.error('Choose one path: review, pending, routine or decline.')
  process.exit(1)
}

let state = start(path === 'routine' ? 'routine' : 'review')
const money = amount => '$' + amount
console.log('Salesforce Agentforce · Practice case ' + state.caseId)
console.log('Agentforce proposes ' + money(state.requested) + '. The action returns reference ' + state.operation + '.')
console.log('VeriProof checks the ' + money(state.limit) + ' limit under rule v' + state.ruleVersion + ', mapped to ' + state.control + '.')

if (state.status === 'review') {
  console.log('The refund waits. The assigned reviewer opens the review form from Teams.')
  if (path === 'decline') {
    state = advance(state, 'decline')
    console.log('Alternate case: The customer kept the order. No items qualify for a refund.')
    console.log('Decision: ' + state.status + '. No payment was requested.')
  } else {
    state = advance(state, 'approve')
    console.log('Only part of the order qualifies. The reviewer approves ' + money(state.approved) + '.')
  }
} else {
  console.log('The rule allows this amount without a reviewer.')
}

if (state.status === 'pending') {
  console.log('The worker submits ' + money(state.approved) + '. Salesforce is waiting for confirmation.')
  if (path === 'pending') {
    console.log('What can you tell the customer? Find the receipt for ' + state.operation + ' in cases.json.')
    console.log('Run the default example to check your answer.')
  } else {
    const result = advance(state, 'recover')
    if (result.receipt) {
      const { id, amount, currency, operation } = result.receipt
      console.log('Receipt ' + id + ' matches ' + operation + ' for ' + currency + ' ' + amount + '.')
      console.log('Salesforce update: The processor issued ' + money(amount) + '. The posting date is unknown.')
      console.log('Repeat lookup: ' + advance(result, 'recover').receipt.id + '. No second refund.')
    } else {
      console.log('No matching receipt. Keep the case open and check the original operation before taking further action.')
    }
  }
}
