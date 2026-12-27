export interface CalcInput {
  bonus: number
  deposit: number
  holdDays: number
  monthlyFee: number
  feeMonths: number
  otherFees: number
  /** APY the money would earn elsewhere, in percent */
  benchmarkApy: number
  /** APY paid by this account while the money sits there, in percent */
  accountApy: number
  /** Marginal tax rate, in percent. Zero means "before tax". */
  taxRate: number
}

export interface CalcResult {
  fees: number
  interestHere: number
  interestElsewhere: number
  opportunityCost: number
  tax: number
  netProfit: number
  /** Simple annualized return on the deposit, in percent. Null when there is no deposit or holding period. */
  annualizedReturn: number | null
}

const growth = (principal: number, apyPercent: number, days: number) =>
  principal * (Math.pow(1 + apyPercent / 100, days / 365) - 1)

export function calculate(i: CalcInput): CalcResult {
  const fees = i.monthlyFee * i.feeMonths + i.otherFees
  const keep = 1 - i.taxRate / 100
  const interestHere = growth(i.deposit, i.accountApy, i.holdDays)
  const interestElsewhere = growth(i.deposit, i.benchmarkApy, i.holdDays)
  // After-tax interest given up by parking the money here. Negative when this account pays more.
  const opportunityCost = (interestElsewhere - interestHere) * keep
  // Bonuses are generally reported as interest income; bank fees are generally not deductible.
  const tax = i.bonus * (1 - keep)
  const netProfit = i.bonus - fees - tax - opportunityCost
  const earned = i.bonus - fees - tax + interestHere * keep
  const annualizedReturn = i.deposit > 0 && i.holdDays > 0 ? (earned / i.deposit) * (365 / i.holdDays) * 100 : null
  return { fees, interestHere, interestElsewhere, opportunityCost, tax, netProfit, annualizedReturn }
}
