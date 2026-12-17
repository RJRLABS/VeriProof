type Request = { caseId: string, operation: string, requested: number, eligible: number }
type Policy = { limit: number, currency: string, control: string, ruleVersion: number }
type Receipt = { id: string, operation: string, amount: number, currency: string }
export type Action = 'approve' | 'decline' | 'recover' | 'resubmit'
export type State = Request & Policy & {
  status: 'review' | 'pending' | 'declined' | 'confirmed'
  approved: number | null
  receipt: Receipt | null
}
export const cases: { policy: Policy, review: Request, routine: Request, receipts: Receipt[] }
export function start(scenario?: 'review' | 'routine'): State
export function advance(state: State, action: Action): State
