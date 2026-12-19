// Mirrors src/serving.py so the live summary matches what the API will compute.
export const ASSUMED_RATE = 0.068;
export const TAX_INSURANCE_RATE = 0.015;

export function monthlyPayment(loan, months, rate = ASSUMED_RATE) {
  const r = rate / 12;
  if (!loan || !months) return 0;
  return (loan * r) / (1 - Math.pow(1 + r, -months));
}

export function estimates(f) {
  const loan = Number(f.loan_amount) || 0;
  const value = Number(f.property_value) || 0;
  const income = Number(f.annual_income) || 0;
  const debts = Number(f.monthly_debts) || 0;
  const months = Number(f.loan_term) || 360;
  const payment = monthlyPayment(loan, months);
  const taxIns = (value * TAX_INSURANCE_RATE) / 12;
  return {
    payment,
    ltv: value > 0 ? (100 * loan) / value : null,
    dti: income > 0 ? (100 * (payment + taxIns + debts)) / (income / 12) : null,
  };
}
