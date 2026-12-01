import {toISODate} from '../lib/format';
import type {
  AppSettings,
  Category,
  Debt,
  DebtPayment,
  Expense,
} from '../types/finance';

export const DEFAULT_CATEGORIES: Category[] = [
  {
    id: 'cat-groceries',
    name: 'Groceries & Kirana',
    monthlyLimit: 8000,
    color: '#34D399',
    isDefault: true,
  },
  {
    id: 'cat-food',
    name: 'Food & Chai',
    monthlyLimit: 4500,
    color: '#FBBF24',
    isDefault: true,
  },
  {
    id: 'cat-commute',
    name: 'Commute & Metro',
    monthlyLimit: 3500,
    color: '#38BDF8',
    isDefault: true,
  },
  {
    id: 'cat-utilities',
    name: 'Utilities & Recharge',
    monthlyLimit: 3000,
    color: '#A78BFA',
    isDefault: true,
  },
  {
    id: 'cat-health',
    name: 'Health & Pharmacy',
    monthlyLimit: 2500,
    color: '#FB7185',
    isDefault: true,
  },
  {
    id: 'cat-misc',
    name: 'Household & Misc',
    monthlyLimit: 4000,
    color: '#94A3B8',
    isDefault: true,
  },
];

export function createDefaultSettings(
  overrides: Partial<AppSettings> = {},
): AppSettings {
  return {
    id: 'primary',
    schemaVersion: 1,
    theme: 'dark',
    onboarded: false,
    isDemoMode: false,
    monthlyAvailableIncome: 55000,
    monthlySavingsTarget: 5000,
    payoffStrategy: 'avalanche',
    extraMonthlyPayment: 0,
    lumpSums: [],
    ...overrides,
  };
}

function daysAgoISO(daysAgo: number, baseDate: Date): string {
  const d = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() - daysAgo,
  );
  return toISODate(d);
}

function sameMonthDayISO(day: number, baseDate: Date): string {
  const daysInMonth = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth() + 1,
    0,
  ).getDate();
  const safeDay = Math.min(Math.max(1, day), daysInMonth, baseDate.getDate());
  return toISODate(
    new Date(baseDate.getFullYear(), baseDate.getMonth(), safeDay),
  );
}

export function buildDemoDataset(baseDate: Date = new Date()): {
  debts: Debt[];
  payments: DebtPayment[];
  expenses: Expense[];
  categories: Category[];
  settings: AppSettings;
} {
  const nowISO = baseDate.toISOString();

  const debts: Debt[] = [
    {
      id: 'demo-debt-hdfc',
      nickname: 'HDFC Millennia Card',
      type: 'credit_card',
      balance: 48500,
      initialBalance: 65000,
      annualRate: 39,
      minimumPayment: 3200,
      dueDay: 12,
      overdueAmount: 0,
      customOrder: 0,
      createdAt: nowISO,
      updatedAt: nowISO,
    },
    {
      id: 'demo-debt-bnpl',
      nickname: 'QuickPay BNPL',
      type: 'bnpl',
      balance: 14200,
      initialBalance: 20000,
      annualRate: 24,
      minimumPayment: 2500,
      dueDay: 5,
      overdueAmount: 1200,
      customOrder: 1,
      createdAt: nowISO,
      updatedAt: nowISO,
    },
    {
      id: 'demo-debt-personal',
      nickname: 'Personal Loan',
      type: 'personal_loan',
      balance: 165000,
      initialBalance: 210000,
      annualRate: 14.5,
      minimumPayment: 6450,
      dueDay: 8,
      overdueAmount: 0,
      customOrder: 2,
      createdAt: nowISO,
      updatedAt: nowISO,
    },
    {
      id: 'demo-debt-edu',
      nickname: 'Education Loan',
      type: 'education_loan',
      balance: 112000,
      initialBalance: 150000,
      annualRate: 9.2,
      minimumPayment: 3800,
      dueDay: 18,
      overdueAmount: 0,
      customOrder: 3,
      createdAt: nowISO,
      updatedAt: nowISO,
    },
  ];

  const payments: DebtPayment[] = [
    {
      id: 'demo-pay-1',
      debtId: 'demo-debt-hdfc',
      debtNickname: 'HDFC Millennia Card',
      amount: 5500,
      date: daysAgoISO(12, baseDate),
      note: 'Monthly card bill via UPI',
      isLumpSum: false,
      balanceAfter: 48500,
      createdAt: nowISO,
    },
    {
      id: 'demo-pay-2',
      debtId: 'demo-debt-personal',
      debtNickname: 'Personal Loan',
      amount: 6450,
      date: daysAgoISO(18, baseDate),
      note: 'Auto-debit EMI',
      isLumpSum: false,
      balanceAfter: 165000,
      createdAt: nowISO,
    },
    {
      id: 'demo-pay-3',
      debtId: 'demo-debt-edu',
      debtNickname: 'Education Loan',
      amount: 3800,
      date: daysAgoISO(21, baseDate),
      note: 'Monthly EMI',
      isLumpSum: false,
      balanceAfter: 112000,
      createdAt: nowISO,
    },
  ];

  const expenses: Expense[] = [
    {
      id: 'demo-exp-1',
      amount: 1450,
      categoryId: 'cat-groceries',
      date: daysAgoISO(0, baseDate),
      paymentMode: 'upi',
      note: 'Kirana vegetables & milk',
      isRecurring: false,
      recurringFrequency: 'none',
      createdAt: nowISO,
    },
    {
      id: 'demo-exp-2',
      amount: 180,
      categoryId: 'cat-food',
      date: daysAgoISO(0, baseDate),
      paymentMode: 'cash',
      note: 'Evening chai & snacks',
      isRecurring: false,
      recurringFrequency: 'none',
      createdAt: nowISO,
    },
    {
      id: 'demo-exp-3',
      amount: 1200,
      categoryId: 'cat-commute',
      date: daysAgoISO(1, baseDate),
      paymentMode: 'upi',
      note: 'Metro card recharge',
      isRecurring: true,
      recurringFrequency: 'monthly',
      createdAt: nowISO,
    },
    {
      id: 'demo-exp-4',
      amount: 2150,
      categoryId: 'cat-utilities',
      date: daysAgoISO(2, baseDate),
      paymentMode: 'credit_card',
      linkedDebtId: 'demo-debt-hdfc',
      note: 'Electricity & broadband bill',
      isRecurring: true,
      recurringFrequency: 'monthly',
      createdAt: nowISO,
    },
    {
      id: 'demo-exp-5',
      amount: 2680,
      categoryId: 'cat-groceries',
      date: sameMonthDayISO(3, baseDate),
      paymentMode: 'credit_card',
      linkedDebtId: 'demo-debt-hdfc',
      note: 'Monthly ration & staples',
      isRecurring: false,
      recurringFrequency: 'none',
      createdAt: nowISO,
    },
    {
      id: 'demo-exp-6',
      amount: 940,
      categoryId: 'cat-health',
      date: sameMonthDayISO(2, baseDate),
      paymentMode: 'debit_card',
      note: 'Pharmacy medicines',
      isRecurring: false,
      recurringFrequency: 'none',
      createdAt: nowISO,
    },
    {
      id: 'demo-exp-7',
      amount: 1650,
      categoryId: 'cat-food',
      date: sameMonthDayISO(1, baseDate),
      paymentMode: 'upi',
      note: 'Tiffin & lunch box',
      isRecurring: false,
      recurringFrequency: 'none',
      createdAt: nowISO,
    },
  ];

  const settings = createDefaultSettings({
    onboarded: true,
    isDemoMode: true,
    monthlyAvailableIncome: 68000,
    monthlySavingsTarget: 8000,
    payoffStrategy: 'avalanche',
    extraMonthlyPayment: 3500,
  });

  return {
    debts,
    payments,
    expenses,
    categories: DEFAULT_CATEGORIES.map((c) => ({...c})),
    settings,
  };
}
