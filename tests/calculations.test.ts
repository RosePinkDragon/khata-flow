import assert from 'node:assert/strict';
import test from 'node:test';
import {
  aggregateExpenses,
  calculateEMI,
  calculateMonthlyInterest,
  calculateSafeDailySpend,
  computeDebtPayoffPlan,
} from '../src/lib/calculations.ts';
import {
  formatINR,
  formatINRCompact,
  parsePositiveAmount,
  sanitizeFiniteNumber,
} from '../src/lib/format.ts';
import type {Category, Debt, Expense} from '../src/types/finance.ts';

function makeDebt(overrides: Partial<Debt> & {id: string; nickname: string}): Debt {
  return {
    type: 'credit_card',
    balance: 50000,
    initialBalance: 50000,
    annualRate: 36,
    minimumPayment: 3000,
    dueDay: 10,
    overdueAmount: 0,
    customOrder: 0,
    createdAt: '2026-11-01T00:00:00Z',
    updatedAt: '2026-11-01T00:00:00Z',
    ...overrides,
  };
}

test('Indian currency formatting and sanitization handle edge cases', () => {
  assert.equal(formatINR(124500), '₹1,24,500');
  assert.equal(formatINR(0), '₹0');
  assert.equal(formatINR(NaN), '₹0');
  assert.equal(formatINRCompact(250000), '₹2.50L');
  assert.equal(formatINRCompact(15000000), '₹1.50Cr');
  assert.equal(parsePositiveAmount('₹1,250.50'), 1250.5);
  assert.equal(parsePositiveAmount('0'), null);
  assert.equal(parsePositiveAmount('-500'), null);
  assert.equal(sanitizeFiniteNumber(Infinity, 10), 10);
});

test('Avalanche saves equal or more interest than Snowball when rates differ', () => {
  const debts: Debt[] = [
    makeDebt({
      id: 'card-high-apr',
      nickname: 'High APR Card',
      balance: 60000,
      annualRate: 42,
      minimumPayment: 3000,
    }),
    makeDebt({
      id: 'loan-low-apr',
      nickname: 'Low APR Loan',
      balance: 20000,
      type: 'personal_loan',
      annualRate: 12,
      minimumPayment: 2000,
    }),
  ];

  const start = new Date(2026, 11, 1);
  const avalanche = computeDebtPayoffPlan(
    debts,
    'avalanche',
    4000,
    [],
    undefined,
    start,
  );
  const snowball = computeDebtPayoffPlan(
    debts,
    'snowball',
    4000,
    [],
    undefined,
    start,
  );

  assert.equal(avalanche.priorityOrder[0].id, 'card-high-apr');
  assert.equal(snowball.priorityOrder[0].id, 'loan-low-apr');
  assert.ok(avalanche.totalInterestPaid < snowball.totalInterestPaid);
  assert.ok(avalanche.interestSaved > 0);
  assert.ok(avalanche.monthsToPayoff < avalanche.baselineMonthsToPayoff);
});

test('Custom strategy respects user-defined priority order', () => {
  const debts: Debt[] = [
    makeDebt({id: 'd1', nickname: 'First', balance: 40000, annualRate: 14, customOrder: 2}),
    makeDebt({id: 'd2', nickname: 'Second', balance: 30000, annualRate: 36, customOrder: 0}),
  ];

  const plan = computeDebtPayoffPlan(
    debts,
    'custom',
    1000,
    [],
    ['d1', 'd2'],
    new Date(2026, 11, 1),
  );
  assert.equal(plan.priorityOrder[0].id, 'd1');
  assert.equal(plan.priorityOrder[1].id, 'd2');
});

test('Lump-sum payment accelerates payoff and reduces total interest', () => {
  const debts: Debt[] = [
    makeDebt({
      id: 'd1',
      nickname: 'Card',
      balance: 100000,
      annualRate: 36,
      minimumPayment: 5000,
    }),
  ];

  const noLump = computeDebtPayoffPlan(debts, 'avalanche', 0, []);
  const withLump = computeDebtPayoffPlan(debts, 'avalanche', 0, [
    {id: 'ls1', monthOffset: 1, amount: 40000, debtId: 'd1'},
  ]);

  assert.ok(withLump.monthsToPayoff < noLump.monthsToPayoff);
  assert.ok(withLump.totalInterestPaid < noLump.totalInterestPaid);
});

test('Detects negative amortization when minimum does not cover monthly interest', () => {
  const monthlyInt = calculateMonthlyInterest(100000, 36);
  assert.equal(monthlyInt, 3000);

  const debts: Debt[] = [
    makeDebt({
      id: 'bad-min',
      nickname: 'Revolving Card',
      balance: 100000,
      annualRate: 36,
      minimumPayment: 2500,
    }),
  ];

  const plan = computeDebtPayoffPlan(debts, 'avalanche', 0, [], undefined, new Date(2026, 11, 1), 20000);
  assert.ok(
    plan.warnings.some((w) => w.code === 'NEGATIVE_AMORTIZATION'),
    'Expected negative amortization warning',
  );
  assert.ok(
    plan.warnings.some((w) => w.code === 'PAYOFF_CAP_REACHED'),
    'Expected payoff cap warning when balance grows forever',
  );
});

test('Detects when monthly minimums exceed available income', () => {
  const debts: Debt[] = [
    makeDebt({id: 'd1', nickname: 'Loan A', balance: 150000, minimumPayment: 18000, annualRate: 14}),
    makeDebt({id: 'd2', nickname: 'Loan B', balance: 80000, minimumPayment: 12000, annualRate: 18}),
  ];

  const plan = computeDebtPayoffPlan(
    debts,
    'avalanche',
    0,
    [],
    undefined,
    new Date(2026, 11, 1),
    25000,
  );
  assert.ok(
    plan.warnings.some((w) => w.code === 'MINIMUMS_EXCEED_INCOME'),
    'Expected minimums exceed income warning',
  );
});

test('Safe daily spending limit reserves upcoming dues and savings target', () => {
  // Dec has 31 days; on Dec 22 there are 10 days left (22..31 inclusive)
  const result = calculateSafeDailySpend({
    monthlyAvailableIncome: 60000,
    monthlyDuesTotal: 20000,
    monthlySavingsTarget: 10000,
    spentThisMonth: 10000,
    currentDate: new Date(2026, 11, 22),
  });

  // Disposable = 60k - 20k - 10k = 30k; remaining = 30k - 10k = 20k; 20k / 10 days = 2000/day
  assert.equal(result.disposableAfterCommitments, 30000);
  assert.equal(result.remainingMonthlyBudget, 20000);
  assert.equal(result.daysRemainingInMonth, 10);
  assert.equal(result.safeDailyLimit, 2000);
  assert.equal(result.minimumsExceedIncome, false);
});

test('EMI calculator computes exact reducing-balance EMI, charges with GST, and prepayment savings', () => {
  const emi = calculateEMI({
    principal: 500000,
    annualRate: 12,
    tenureMonths: 36,
    processingFeeAmount: 5000,
    gstOnFeePercent: 18,
    otherCharges: 1000,
    extraMonthlyPrepayment: 3000,
    lumpSumPrepayment: 50000,
    lumpSumMonth: 6,
  });

  assert.equal(emi.valid, true);
  assert.ok(Math.abs(emi.monthlyEMI - 16607.15) < 0.5);
  assert.equal(emi.processingFeeWithGst, 5900);
  assert.equal(emi.totalCharges, 6900);
  assert.ok(emi.prepaymentMonthsSaved > 0);
  assert.ok(emi.prepaymentInterestSaved > 0);

  const zeroRate = calculateEMI({
    principal: 12000,
    annualRate: 0,
    tenureMonths: 12,
    processingFeeAmount: 0,
    gstOnFeePercent: 18,
    otherCharges: 0,
    extraMonthlyPrepayment: 0,
    lumpSumPrepayment: 0,
    lumpSumMonth: 1,
  });
  assert.equal(zeroRate.monthlyEMI, 1000);
  assert.equal(zeroRate.baseTotalInterest, 0);
});

test('Expense aggregation enforces daily/weekly/monthly windows and category warnings', () => {
  const categories: Category[] = [
    {id: 'food', name: 'Food & Chai', monthlyLimit: 5000, color: '#34d399'},
    {id: 'travel', name: 'Commute', monthlyLimit: 2000, color: '#38bdf8'},
  ];

  const expenses: Expense[] = [
    {
      id: 'e1',
      amount: 3500,
      categoryId: 'food',
      date: '2026-12-01',
      paymentMode: 'credit_card',
      linkedDebtId: 'card-1',
      note: 'Groceries',
      isRecurring: false,
      recurringFrequency: 'none',
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'e2',
      amount: 2000,
      categoryId: 'food',
      date: '2026-12-01',
      paymentMode: 'upi',
      note: 'Dinner',
      isRecurring: false,
      recurringFrequency: 'none',
      createdAt: '2026-12-01T19:00:00Z',
    },
  ];

  const agg = aggregateExpenses(expenses, categories, new Date(2026, 11, 1));
  assert.equal(agg.dailySpent, 5500);
  assert.equal(agg.monthlySpent, 5500);
  assert.equal(agg.byPaymentMode.credit_card, 3500);
  assert.equal(agg.byPaymentMode.upi, 2000);
  const foodSummary = agg.byCategory.find((c) => c.categoryId === 'food')!;
  assert.equal(foodSummary.isOverBudget, true);
});
