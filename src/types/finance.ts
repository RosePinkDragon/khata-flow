export type ThemeMode = 'dark' | 'light';

export type DebtType =
  | 'credit_card'
  | 'personal_loan'
  | 'bnpl'
  | 'education_loan'
  | 'auto_loan'
  | 'other';

export interface Debt {
  id: string;
  nickname: string;
  type: DebtType;
  balance: number;
  initialBalance: number;
  annualRate: number;
  minimumPayment: number;
  dueDay: number;
  overdueAmount: number;
  customOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface DebtPayment {
  id: string;
  debtId: string;
  debtNickname: string;
  amount: number;
  date: string;
  note: string;
  isLumpSum: boolean;
  balanceAfter: number;
  createdAt: string;
}

export type PaymentMode =
  | 'upi'
  | 'cash'
  | 'debit_card'
  | 'credit_card'
  | 'netbanking';

export type RecurringFrequency = 'none' | 'weekly' | 'monthly';

export interface Expense {
  id: string;
  amount: number;
  categoryId: string;
  date: string;
  paymentMode: PaymentMode;
  linkedDebtId?: string;
  note: string;
  isRecurring: boolean;
  recurringFrequency: RecurringFrequency;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  monthlyLimit: number;
  color: string;
  isDefault?: boolean;
}

export type PayoffStrategy = 'avalanche' | 'snowball' | 'custom';

export interface LumpSumEntry {
  id: string;
  monthOffset: number;
  amount: number;
  debtId?: string;
}

export interface AppSettings {
  id: 'primary';
  schemaVersion: number;
  theme: ThemeMode;
  onboarded: boolean;
  isDemoMode: boolean;
  monthlyAvailableIncome: number;
  monthlySavingsTarget: number;
  payoffStrategy: PayoffStrategy;
  extraMonthlyPayment: number;
  lumpSums: LumpSumEntry[];
  lastBackupAt?: string;
}

export interface PayoffMonthRow {
  monthIndex: number;
  dateISO: string;
  startingBalance: number;
  interestCharged: number;
  principalPaid: number;
  totalPayment: number;
  endingBalance: number;
  baselineEndingBalance: number;
}

export interface PayoffWarning {
  code:
    | 'NEGATIVE_AMORTIZATION'
    | 'PAYOFF_CAP_REACHED'
    | 'MINIMUMS_EXCEED_INCOME'
    | 'COMMITMENTS_EXCEED_INCOME'
    | 'OVERDUE_PRESENT';
  severity: 'danger' | 'warning';
  title: string;
  detail: string;
  debtId?: string;
}

export interface PayoffPlanResult {
  strategy: PayoffStrategy;
  totalDebt: number;
  totalInitialDebt: number;
  monthlyMinimums: number;
  totalOverdue: number;
  monthsToPayoff: number;
  baselineMonthsToPayoff: number;
  projectedDebtFreeDate: string | null;
  baselineDebtFreeDate: string | null;
  totalInterestPaid: number;
  baselineInterestPaid: number;
  interestSaved: number;
  monthsSaved: number;
  cappedAtMaxHorizon: boolean;
  schedule: PayoffMonthRow[];
  warnings: PayoffWarning[];
  priorityOrder: Array<{
    id: string;
    nickname: string;
    balance: number;
    annualRate: number;
    minimumPayment: number;
    monthlyInterest: number;
  }>;
}

export interface SafeSpendResult {
  monthlyAvailableIncome: number;
  monthlyDuesTotal: number;
  monthlySavingsTarget: number;
  spentThisMonth: number;
  disposableAfterCommitments: number;
  remainingMonthlyBudget: number;
  daysRemainingInMonth: number;
  safeDailyLimit: number;
  minimumsExceedIncome: boolean;
  commitmentsExceedIncome: boolean;
}

export interface EMIInput {
  principal: number;
  annualRate: number;
  tenureMonths: number;
  processingFeeAmount: number;
  gstOnFeePercent: number;
  otherCharges: number;
  extraMonthlyPrepayment: number;
  lumpSumPrepayment: number;
  lumpSumMonth: number;
}

export interface EMIResult {
  valid: boolean;
  monthlyEMI: number;
  baseTotalInterest: number;
  baseTotalPayable: number;
  processingFeeWithGst: number;
  totalCharges: number;
  effectiveTotalCost: number;
  prepaymentNewMonths: number;
  prepaymentMonthsSaved: number;
  prepaymentTotalInterest: number;
  prepaymentInterestSaved: number;
}

export interface CategorySpendSummary {
  categoryId: string;
  name: string;
  color: string;
  spent: number;
  monthlyLimit: number;
  utilizationRatio: number;
  isOverBudget: boolean;
  isNearBudget: boolean;
}

export interface ExpenseAggregation {
  totalSpent: number;
  dailySpent: number;
  weeklySpent: number;
  monthlySpent: number;
  byCategory: CategorySpendSummary[];
  byPaymentMode: Record<PaymentMode, number>;
  dailySeries: Array<{date: string; label: string; amount: number}>;
}

export interface FinancialAlert {
  id: string;
  severity: 'danger' | 'warning' | 'info';
  title: string;
  message: string;
  actionTab?: 'debts' | 'expenses' | 'more';
}

export interface DraftTemplate {
  id: string;
  title: string;
  category: 'hardship' | 'recovery' | 'restructure';
  summary: string;
  body: string;
}
