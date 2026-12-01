import type {
  Category,
  CategorySpendSummary,
  Debt,
  EMIInput,
  EMIResult,
  Expense,
  ExpenseAggregation,
  FinancialAlert,
  LumpSumEntry,
  PaymentMode,
  PayoffMonthRow,
  PayoffPlanResult,
  PayoffStrategy,
  PayoffWarning,
  SafeSpendResult,
} from '../types/finance';
import {
  clampNonNegative,
  formatDateIN,
  formatINR,
  getDaysUntilDue,
  getNextDueDate,
  parseISODate,
  toISODate,
} from './format';

const MAX_SIMULATION_MONTHS = 360;

export function calculateMonthlyInterest(
  balance: number,
  annualRatePercent: number,
): number {
  const safeBalance = clampNonNegative(balance);
  const safeRate = clampNonNegative(annualRatePercent);
  if (safeBalance <= 0 || safeRate <= 0) return 0;
  return (safeBalance * (safeRate / 100)) / 12;
}

function sortDebtsByStrategy(
  debts: Debt[],
  strategy: PayoffStrategy,
  customOrderIds?: string[],
): Debt[] {
  const active = debts.filter((d) => clampNonNegative(d.balance) > 0);
  if (strategy === 'avalanche') {
    return [...active].sort((a, b) => {
      const rateDiff =
        clampNonNegative(b.annualRate) - clampNonNegative(a.annualRate);
      if (Math.abs(rateDiff) > 0.0001) return rateDiff;
      return clampNonNegative(a.balance) - clampNonNegative(b.balance);
    });
  }
  if (strategy === 'snowball') {
    return [...active].sort((a, b) => {
      const balDiff = clampNonNegative(a.balance) - clampNonNegative(b.balance);
      if (Math.abs(balDiff) > 0.01) return balDiff;
      return clampNonNegative(b.annualRate) - clampNonNegative(a.annualRate);
    });
  }

  const indexMap = new Map<string, number>();
  (customOrderIds ?? []).forEach((id, idx) => indexMap.set(id, idx));
  return [...active].sort((a, b) => {
    const idxA = indexMap.has(a.id) ? indexMap.get(a.id)! : a.customOrder;
    const idxB = indexMap.has(b.id) ? indexMap.get(b.id)! : b.customOrder;
    if (idxA !== idxB) return idxA - idxB;
    return clampNonNegative(b.annualRate) - clampNonNegative(a.annualRate);
  });
}

function addMonthsToDate(baseDate: Date, months: number): string {
  const target = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth() + months,
    baseDate.getDate(),
  );
  return toISODate(target);
}

interface SimDebt {
  id: string;
  balance: number;
  annualRate: number;
  minimumPayment: number;
}

function runPayoffSimulation(
  orderedDebts: Debt[],
  extraMonthly: number,
  lumpSums: LumpSumEntry[],
  startDate: Date,
): {
  months: number;
  totalInterest: number;
  capped: boolean;
  rows: Array<{
    monthIndex: number;
    dateISO: string;
    startingBalance: number;
    interestCharged: number;
    principalPaid: number;
    totalPayment: number;
    endingBalance: number;
  }>;
} {
  if (orderedDebts.length === 0) {
    return {
      months: 0,
      totalInterest: 0,
      capped: false,
      rows: [],
    };
  }

  const state: SimDebt[] = orderedDebts.map((d) => ({
    id: d.id,
    balance: clampNonNegative(d.balance),
    annualRate: clampNonNegative(d.annualRate),
    minimumPayment: clampNonNegative(d.minimumPayment),
  }));

  const safeExtra = clampNonNegative(extraMonthly);
  const totalMinimumPool = state.reduce((sum, d) => sum + d.minimumPayment, 0);
  const monthlyBudget = totalMinimumPool + safeExtra;

  // Guard: if total monthly budget is zero while debt > 0, payoff cannot proceed.
  if (monthlyBudget <= 0 && lumpSums.length === 0) {
    return {
      months: MAX_SIMULATION_MONTHS,
      totalInterest: 0,
      capped: true,
      rows: [],
    };
  }

  const rows: Array<{
    monthIndex: number;
    dateISO: string;
    startingBalance: number;
    interestCharged: number;
    principalPaid: number;
    totalPayment: number;
    endingBalance: number;
  }> = [];

  let totalInterest = 0;
  let monthIndex = 0;

  while (
    state.some((d) => d.balance > 0.01) &&
    monthIndex < MAX_SIMULATION_MONTHS
  ) {
    monthIndex += 1;
    const startingBalance = state.reduce((sum, d) => sum + d.balance, 0);
    let monthInterest = 0;

    // 1. Accrue monthly interest
    for (const d of state) {
      if (d.balance <= 0.01) continue;
      const interest = calculateMonthlyInterest(d.balance, d.annualRate);
      d.balance += interest;
      monthInterest += interest;
    }

    totalInterest += monthInterest;

    // 2. Apply targeted lump sums for this month first
    let monthTotalPayment = 0;
    const monthLumps = lumpSums.filter(
      (ls) => Math.max(1, Math.round(ls.monthOffset)) === monthIndex && ls.amount > 0,
    );
    for (const ls of monthLumps) {
      let remainingLump = clampNonNegative(ls.amount);
      if (ls.debtId) {
        const target = state.find((d) => d.id === ls.debtId && d.balance > 0.01);
        if (target) {
          const pay = Math.min(target.balance, remainingLump);
          target.balance -= pay;
          remainingLump -= pay;
          monthTotalPayment += pay;
        }
      }
      // Roll over any unused lump sum in strategy priority order
      for (const d of state) {
        if (remainingLump <= 0.01) break;
        if (d.balance <= 0.01) continue;
        const pay = Math.min(d.balance, remainingLump);
        d.balance -= pay;
        remainingLump -= pay;
        monthTotalPayment += pay;
      }
    }

    // 3. Pay minimums on all active debts (rolling freed minimums into pool)
    let availablePool = monthlyBudget;
    for (const d of state) {
      if (d.balance <= 0.01 || availablePool <= 0.01) continue;
      const minPay = Math.min(d.balance, d.minimumPayment, availablePool);
      d.balance -= minPay;
      availablePool -= minPay;
      monthTotalPayment += minPay;
    }

    // 4. Apply remaining extra + rolled-over minimums in strategy priority order
    for (const d of state) {
      if (availablePool <= 0.01) break;
      if (d.balance <= 0.01) continue;
      const extraPay = Math.min(d.balance, availablePool);
      d.balance -= extraPay;
      availablePool -= extraPay;
      monthTotalPayment += extraPay;
    }

    // Clamp floating-point dust
    for (const d of state) {
      if (d.balance < 0.01) d.balance = 0;
    }

    const endingBalance = state.reduce((sum, d) => sum + d.balance, 0);
    const principalPaid = Math.max(0, startingBalance - endingBalance);

    rows.push({
      monthIndex,
      dateISO: addMonthsToDate(startDate, monthIndex),
      startingBalance: Math.round(startingBalance * 100) / 100,
      interestCharged: Math.round(monthInterest * 100) / 100,
      principalPaid: Math.round(principalPaid * 100) / 100,
      totalPayment: Math.round(monthTotalPayment * 100) / 100,
      endingBalance: Math.round(endingBalance * 100) / 100,
    });
  }

  const capped = state.some((d) => d.balance > 0.01);
  return {
    months: monthIndex,
    totalInterest: Math.round(totalInterest * 100) / 100,
    capped,
    rows,
  };
}

export function computeDebtPayoffPlan(
  debts: Debt[],
  strategy: PayoffStrategy,
  extraMonthlyPayment = 0,
  lumpSums: LumpSumEntry[] = [],
  customOrderIds?: string[],
  startDate: Date = new Date(),
  monthlyAvailableIncome?: number,
): PayoffPlanResult {
  const ordered = sortDebtsByStrategy(debts, strategy, customOrderIds);
  const totalDebt = debts.reduce((sum, d) => sum + clampNonNegative(d.balance), 0);
  const totalInitialDebt = debts.reduce(
    (sum, d) =>
      sum +
      Math.max(clampNonNegative(d.initialBalance), clampNonNegative(d.balance)),
    0,
  );
  const monthlyMinimums = ordered.reduce(
    (sum, d) => sum + clampNonNegative(d.minimumPayment),
    0,
  );
  const totalOverdue = debts.reduce(
    (sum, d) => sum + clampNonNegative(d.overdueAmount),
    0,
  );

  const planSim = runPayoffSimulation(
    ordered,
    extraMonthlyPayment,
    lumpSums,
    startDate,
  );
  const baselineSim = runPayoffSimulation(ordered, 0, [], startDate);

  const maxRows = Math.max(planSim.rows.length, baselineSim.rows.length);
  const schedule: PayoffMonthRow[] = [];
  for (let i = 0; i < planSim.rows.length; i++) {
    const p = planSim.rows[i];
    const bEnd =
      i < baselineSim.rows.length ? baselineSim.rows[i].endingBalance : 0;
    schedule.push({
      ...p,
      baselineEndingBalance: bEnd,
    });
  }
  void maxRows;

  const warnings: PayoffWarning[] = [];

  if (totalOverdue > 0) {
    warnings.push({
      code: 'OVERDUE_PRESENT',
      severity: 'danger',
      title: 'Overdue balance needs attention',
      detail: `You have ${formatINR(totalOverdue)} marked overdue. Clearing overdue amounts first helps stop late fees and penalty interest.`,
    });
  }

  for (const d of ordered) {
    const monthlyInterest = calculateMonthlyInterest(d.balance, d.annualRate);
    if (
      d.balance > 0 &&
      d.annualRate > 0 &&
      d.minimumPayment <= monthlyInterest
    ) {
      warnings.push({
        code: 'NEGATIVE_AMORTIZATION',
        severity: 'danger',
        debtId: d.id,
        title: `${d.nickname}: payment does not cover interest`,
        detail: `Monthly interest is ~${formatINR(monthlyInterest)}, while minimum/EMI is ${formatINR(d.minimumPayment)}. Balance will grow unless you pay more.`,
      });
    }
  }

  if (
    typeof monthlyAvailableIncome === 'number' &&
    monthlyAvailableIncome >= 0 &&
    monthlyMinimums > monthlyAvailableIncome &&
    ordered.length > 0
  ) {
    warnings.push({
      code: 'MINIMUMS_EXCEED_INCOME',
      severity: 'danger',
      title: 'Monthly minimums exceed available income',
      detail: `Total dues (${formatINR(monthlyMinimums)}) exceed your monthly available income (${formatINR(monthlyAvailableIncome)}) by ${formatINR(monthlyMinimums - monthlyAvailableIncome)}. Consider reviewing hardship restructuring drafts.`,
    });
  }

  if (planSim.capped && ordered.length > 0) {
    warnings.push({
      code: 'PAYOFF_CAP_REACHED',
      severity: 'warning',
      title: 'Payoff exceeds 30-year simulation cap',
      detail:
        'At the current payment rate, one or more debts are not paid off within 360 months. Increase monthly payments or check minimum payment amounts.',
    });
  }

  const projectedDebtFreeDate =
    ordered.length === 0
      ? toISODate(startDate)
      : planSim.capped
        ? null
        : addMonthsToDate(startDate, planSim.months);

  const baselineDebtFreeDate =
    ordered.length === 0
      ? toISODate(startDate)
      : baselineSim.capped
        ? null
        : addMonthsToDate(startDate, baselineSim.months);

  const interestSaved = Math.max(
    0,
    Math.round((baselineSim.totalInterest - planSim.totalInterest) * 100) / 100,
  );
  const monthsSaved = Math.max(0, baselineSim.months - planSim.months);

  return {
    strategy,
    totalDebt: Math.round(totalDebt * 100) / 100,
    totalInitialDebt: Math.round(totalInitialDebt * 100) / 100,
    monthlyMinimums: Math.round(monthlyMinimums * 100) / 100,
    totalOverdue: Math.round(totalOverdue * 100) / 100,
    monthsToPayoff: ordered.length === 0 ? 0 : planSim.months,
    baselineMonthsToPayoff: ordered.length === 0 ? 0 : baselineSim.months,
    projectedDebtFreeDate,
    baselineDebtFreeDate,
    totalInterestPaid: planSim.totalInterest,
    baselineInterestPaid: baselineSim.totalInterest,
    interestSaved,
    monthsSaved,
    cappedAtMaxHorizon: planSim.capped,
    schedule,
    warnings,
    priorityOrder: ordered.map((d) => ({
      id: d.id,
      nickname: d.nickname,
      balance: clampNonNegative(d.balance),
      annualRate: clampNonNegative(d.annualRate),
      minimumPayment: clampNonNegative(d.minimumPayment),
      monthlyInterest:
        Math.round(calculateMonthlyInterest(d.balance, d.annualRate) * 100) /
        100,
    })),
  };
}

export function calculateSafeDailySpend(params: {
  monthlyAvailableIncome: number;
  monthlyDuesTotal: number;
  monthlySavingsTarget: number;
  spentThisMonth: number;
  currentDate?: Date;
}): SafeSpendResult {
  const income = clampNonNegative(params.monthlyAvailableIncome);
  const dues = clampNonNegative(params.monthlyDuesTotal);
  const savings = clampNonNegative(params.monthlySavingsTarget);
  const spent = clampNonNegative(params.spentThisMonth);
  const now = params.currentDate ?? new Date();

  const daysInMonth = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
  ).getDate();
  const daysRemainingInMonth = Math.max(1, daysInMonth - now.getDate() + 1);

  const disposableAfterCommitments = income - dues - savings;
  const remainingMonthlyBudget = disposableAfterCommitments - spent;
  const safeDailyLimit = Math.max(
    0,
    Math.floor(remainingMonthlyBudget / daysRemainingInMonth),
  );

  return {
    monthlyAvailableIncome: income,
    monthlyDuesTotal: dues,
    monthlySavingsTarget: savings,
    spentThisMonth: spent,
    disposableAfterCommitments,
    remainingMonthlyBudget,
    daysRemainingInMonth,
    safeDailyLimit,
    minimumsExceedIncome: dues > income && dues > 0,
    commitmentsExceedIncome: disposableAfterCommitments < 0,
  };
}

export function calculateEMI(input: EMIInput): EMIResult {
  const principal = clampNonNegative(input.principal);
  const annualRate = clampNonNegative(input.annualRate);
  const tenureMonths = Math.round(clampNonNegative(input.tenureMonths));
  const processingFeeAmount = clampNonNegative(input.processingFeeAmount);
  const gstOnFeePercent = clampNonNegative(input.gstOnFeePercent);
  const otherCharges = clampNonNegative(input.otherCharges);
  const extraMonthlyPrepayment = clampNonNegative(input.extraMonthlyPrepayment);
  const lumpSumPrepayment = clampNonNegative(input.lumpSumPrepayment);
  const lumpSumMonth = Math.max(1, Math.round(clampNonNegative(input.lumpSumMonth, 1)));

  if (principal <= 0 || tenureMonths <= 0) {
    return {
      valid: false,
      monthlyEMI: 0,
      baseTotalInterest: 0,
      baseTotalPayable: 0,
      processingFeeWithGst: 0,
      totalCharges: 0,
      effectiveTotalCost: 0,
      prepaymentNewMonths: 0,
      prepaymentMonthsSaved: 0,
      prepaymentTotalInterest: 0,
      prepaymentInterestSaved: 0,
    };
  }

  const monthlyRate = annualRate / 100 / 12;
  let monthlyEMI = 0;
  if (monthlyRate === 0) {
    monthlyEMI = principal / tenureMonths;
  } else {
    const factor = Math.pow(1 + monthlyRate, tenureMonths);
    monthlyEMI = (principal * monthlyRate * factor) / (factor - 1);
  }

  const baseTotalPayable = monthlyEMI * tenureMonths;
  const baseTotalInterest = Math.max(0, baseTotalPayable - principal);

  const processingFeeWithGst =
    processingFeeAmount * (1 + gstOnFeePercent / 100);
  const totalCharges = processingFeeWithGst + otherCharges;
  const effectiveTotalCost = baseTotalPayable + totalCharges;

  // Simulate prepayment impact
  let balance = principal;
  let prepayInterest = 0;
  let prepayMonths = 0;

  while (balance > 0.01 && prepayMonths < tenureMonths + 60) {
    prepayMonths += 1;
    const interest = balance * monthlyRate;
    balance += interest;
    prepayInterest += interest;

    if (lumpSumPrepayment > 0 && prepayMonths === lumpSumMonth) {
      const lump = Math.min(balance, lumpSumPrepayment);
      balance -= lump;
    }

    if (balance > 0.01) {
      const payment = Math.min(balance, monthlyEMI + extraMonthlyPrepayment);
      balance -= payment;
    }
    if (balance < 0.01) balance = 0;
  }

  const prepaymentMonthsSaved = Math.max(0, tenureMonths - prepayMonths);
  const prepaymentInterestSaved = Math.max(0, baseTotalInterest - prepayInterest);

  return {
    valid: true,
    monthlyEMI: Math.round(monthlyEMI * 100) / 100,
    baseTotalInterest: Math.round(baseTotalInterest * 100) / 100,
    baseTotalPayable: Math.round(baseTotalPayable * 100) / 100,
    processingFeeWithGst: Math.round(processingFeeWithGst * 100) / 100,
    totalCharges: Math.round(totalCharges * 100) / 100,
    effectiveTotalCost: Math.round(effectiveTotalCost * 100) / 100,
    prepaymentNewMonths: prepayMonths,
    prepaymentMonthsSaved,
    prepaymentTotalInterest: Math.round(prepayInterest * 100) / 100,
    prepaymentInterestSaved: Math.round(prepaymentInterestSaved * 100) / 100,
  };
}

export function aggregateExpenses(
  expenses: Expense[],
  categories: Category[],
  referenceDate: Date = new Date(),
  trendDays = 14,
): ExpenseAggregation {
  const todayStr = toISODate(referenceDate);
  const currentYear = referenceDate.getFullYear();
  const currentMonth = referenceDate.getMonth();

  const weekStart = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() - 6,
  );
  const weekStartStr = toISODate(weekStart);

  const monthStartStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-01`;
  const nextMonthStart = new Date(currentYear, currentMonth + 1, 1);
  const nextMonthStartStr = toISODate(nextMonthStart);

  let totalSpent = 0;
  let dailySpent = 0;
  let weeklySpent = 0;
  let monthlySpent = 0;

  const byPaymentMode: Record<PaymentMode, number> = {
    upi: 0,
    cash: 0,
    debit_card: 0,
    credit_card: 0,
    netbanking: 0,
  };

  const monthlyCategoryTotals = new Map<string, number>();

  for (const exp of expenses) {
    const amt = clampNonNegative(exp.amount);
    if (amt <= 0) continue;
    totalSpent += amt;

    if (exp.date === todayStr) {
      dailySpent += amt;
    }
    if (exp.date >= weekStartStr && exp.date <= todayStr) {
      weeklySpent += amt;
    }
    if (exp.date >= monthStartStr && exp.date < nextMonthStartStr) {
      monthlySpent += amt;
      monthlyCategoryTotals.set(
        exp.categoryId,
        (monthlyCategoryTotals.get(exp.categoryId) ?? 0) + amt,
      );
      byPaymentMode[exp.paymentMode] =
        (byPaymentMode[exp.paymentMode] ?? 0) + amt;
    }
  }

  const byCategory: CategorySpendSummary[] = categories.map((cat) => {
    const spent = Math.round((monthlyCategoryTotals.get(cat.id) ?? 0) * 100) / 100;
    const limit = clampNonNegative(cat.monthlyLimit);
    const utilizationRatio = limit > 0 ? spent / limit : 0;
    return {
      categoryId: cat.id,
      name: cat.name,
      color: cat.color,
      spent,
      monthlyLimit: limit,
      utilizationRatio,
      isOverBudget: limit > 0 && spent > limit,
      isNearBudget: limit > 0 && spent <= limit && utilizationRatio >= 0.8,
    };
  });

  // Build daily trend series for last N days
  const dayAmountMap = new Map<string, number>();
  for (const exp of expenses) {
    const amt = clampNonNegative(exp.amount);
    if (amt <= 0) continue;
    dayAmountMap.set(exp.date, (dayAmountMap.get(exp.date) ?? 0) + amt);
  }

  const dailySeries: Array<{date: string; label: string; amount: number}> = [];
  for (let offset = trendDays - 1; offset >= 0; offset--) {
    const d = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate() - offset,
    );
    const iso = toISODate(d);
    const label = d.toLocaleDateString('en-IN', {day: 'numeric', month: 'short'});
    dailySeries.push({
      date: iso,
      label,
      amount: Math.round((dayAmountMap.get(iso) ?? 0) * 100) / 100,
    });
  }

  return {
    totalSpent: Math.round(totalSpent * 100) / 100,
    dailySpent: Math.round(dailySpent * 100) / 100,
    weeklySpent: Math.round(weeklySpent * 100) / 100,
    monthlySpent: Math.round(monthlySpent * 100) / 100,
    byCategory,
    byPaymentMode,
    dailySeries,
  };
}

export function getNextDueSummary(
  debts: Debt[],
  referenceDate: Date = new Date(),
): {
  nextDebt: Debt | null;
  nextDueDateISO: string | null;
  daysUntilDue: number | null;
} {
  const active = debts.filter((d) => clampNonNegative(d.balance) > 0);
  if (active.length === 0) {
    return {nextDebt: null, nextDueDateISO: null, daysUntilDue: null};
  }

  let bestDebt = active[0];
  let bestDays = getDaysUntilDue(bestDebt.dueDay, referenceDate);

  for (let i = 1; i < active.length; i++) {
    const d = active[i];
    const days = getDaysUntilDue(d.dueDay, referenceDate);
    if (days < bestDays) {
      bestDays = days;
      bestDebt = d;
    }
  }

  const nextDate = getNextDueDate(bestDebt.dueDay, referenceDate);
  return {
    nextDebt: bestDebt,
    nextDueDateISO: toISODate(nextDate),
    daysUntilDue: bestDays,
  };
}

export function deriveFinancialAlerts(
  debts: Debt[],
  payoffPlan: PayoffPlanResult,
  safeSpend: SafeSpendResult,
  aggregation: ExpenseAggregation,
  referenceDate: Date = new Date(),
): FinancialAlert[] {
  const alerts: FinancialAlert[] = [];

  for (const w of payoffPlan.warnings) {
    alerts.push({
      id: `warn-${w.code}-${w.debtId ?? 'all'}`,
      severity: w.severity,
      title: w.title,
      message: w.detail,
      actionTab: 'debts',
    });
  }

  if (safeSpend.commitmentsExceedIncome && !safeSpend.minimumsExceedIncome) {
    alerts.push({
      id: 'warn-commitments-exceed',
      severity: 'warning',
      title: 'Dues + savings target exceed monthly income',
      message: `After reserving ${formatINR(safeSpend.monthlyDuesTotal)} for dues and ${formatINR(safeSpend.monthlySavingsTarget)} for savings, daily spend budget is ₹0.`,
      actionTab: 'more',
    });
  }

  const dueSummary = getNextDueSummary(debts, referenceDate);
  if (
    dueSummary.nextDebt &&
    dueSummary.daysUntilDue !== null &&
    dueSummary.daysUntilDue <= 5 &&
    dueSummary.nextDebt.overdueAmount === 0
  ) {
    alerts.push({
      id: `due-soon-${dueSummary.nextDebt.id}`,
      severity: 'warning',
      title: `${dueSummary.nextDebt.nickname} due ${
        dueSummary.daysUntilDue === 0
          ? 'today'
          : `in ${dueSummary.daysUntilDue} day${dueSummary.daysUntilDue === 1 ? '' : 's'}`
      }`,
      message: `Minimum/EMI of ${formatINR(dueSummary.nextDebt.minimumPayment)} is due on ${formatDateIN(dueSummary.nextDueDateISO)}.`,
      actionTab: 'debts',
    });
  }

  for (const cat of aggregation.byCategory) {
    if (cat.isOverBudget) {
      alerts.push({
        id: `cat-over-${cat.categoryId}`,
        severity: 'warning',
        title: `${cat.name} exceeded monthly budget`,
        message: `Spent ${formatINR(cat.spent)} against a ${formatINR(cat.monthlyLimit)} limit this month.`,
        actionTab: 'expenses',
      });
    }
  }

  return alerts;
}

export function isValidExpenseDate(iso: string): boolean {
  return parseISODate(iso) !== null;
}
