import {useMemo, useState} from 'preact/hooks';
import {
  Pencil,
  Plus,
  Repeat,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-preact';
import {isValidExpenseDate} from '../lib/calculations';
import {
  clampNonNegative,
  formatDateIN,
  formatINR,
  parsePositiveAmount,
  todayISO,
  toISODate,
} from '../lib/format';
import type {
  Category,
  Debt,
  Expense,
  ExpenseAggregation,
  PaymentMode,
  RecurringFrequency,
  SafeSpendResult,
} from '../types/finance';
import {BottomSheet} from './BottomSheet';
import {BudgetSplitChart, ExpenseTrendChart} from './SvgCharts';

const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  upi: 'UPI',
  cash: 'Cash',
  debit_card: 'Debit Card',
  credit_card: 'Credit Card',
  netbanking: 'NetBanking',
};

const CATEGORY_SWATCHES = [
  '#34D399',
  '#38BDF8',
  '#FBBF24',
  '#A78BFA',
  '#FB7185',
  '#94A3B8',
];

type PeriodView = 'daily' | 'weekly' | 'monthly';

interface ExpensesViewProps {
  expenses: Expense[];
  categories: Category[];
  debts: Debt[];
  aggregation: ExpenseAggregation;
  safeSpend: SafeSpendResult;
  quickAddOpen: boolean;
  onOpenQuickAdd: () => void;
  onCloseQuickAdd: () => void;
  onSaveExpense: (
    next: Expense,
    previous?: Expense,
  ) => Promise<void>;
  onDeleteExpense: (expense: Expense) => Promise<void>;
  onSaveCategory: (cat: Category) => Promise<void>;
  onDeleteCategory: (categoryId: string) => Promise<void>;
}

export function ExpensesView({
  expenses,
  categories,
  debts,
  aggregation,
  safeSpend,
  quickAddOpen,
  onOpenQuickAdd,
  onCloseQuickAdd,
  onSaveExpense,
  onDeleteExpense,
  onSaveCategory,
  onDeleteCategory,
}: ExpensesViewProps) {
  const [period, setPeriod] = useState<PeriodView>('monthly');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterMode, setFilterMode] = useState<string>('all');
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [categoriesSheetOpen, setCategoriesSheetOpen] = useState(false);

  // Expense form state
  const [amountStr, setAmountStr] = useState('');
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '');
  const [expDate, setExpDate] = useState(todayISO());
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('upi');
  const [linkedDebtId, setLinkedDebtId] = useState('');
  const [note, setNote] = useState('');
  const [recurringFreq, setRecurringFreq] =
    useState<RecurringFrequency>('none');
  const [formError, setFormError] = useState<string | null>(null);

  // Category editor state
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catLimitStr, setCatLimitStr] = useState('');
  const [catColor, setCatColor] = useState(CATEGORY_SWATCHES[0]);

  const creditCards = debts.filter((d) => d.type === 'credit_card' || d.type === 'bnpl');
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const openNewExpense = () => {
    setEditingExpense(null);
    setAmountStr('');
    setCategoryId(categories[0]?.id ?? '');
    setExpDate(todayISO());
    setPaymentMode('upi');
    setLinkedDebtId(creditCards[0]?.id ?? '');
    setNote('');
    setRecurringFreq('none');
    setFormError(null);
    onOpenQuickAdd();
  };

  const openEditExpense = (exp: Expense) => {
    setEditingExpense(exp);
    setAmountStr(String(exp.amount));
    setCategoryId(exp.categoryId);
    setExpDate(exp.date);
    setPaymentMode(exp.paymentMode);
    setLinkedDebtId(exp.linkedDebtId ?? creditCards[0]?.id ?? '');
    setNote(exp.note);
    setRecurringFreq(exp.recurringFrequency);
    setFormError(null);
    onOpenQuickAdd();
  };

  const handleSaveExpense = async (e: Event) => {
    e.preventDefault();
    const amt = parsePositiveAmount(amountStr);
    if (!amt) {
      setFormError('Enter an expense amount greater than ₹0.');
      return;
    }
    if (!categoryId) {
      setFormError('Select a category.');
      return;
    }
    if (!isValidExpenseDate(expDate)) {
      setFormError('Choose a valid date.');
      return;
    }

    const next: Expense = {
      id: editingExpense?.id ?? `exp-${crypto.randomUUID()}`,
      amount: amt,
      categoryId,
      date: expDate,
      paymentMode,
      linkedDebtId:
        paymentMode === 'credit_card' && linkedDebtId
          ? linkedDebtId
          : undefined,
      note: note.trim(),
      isRecurring: recurringFreq !== 'none',
      recurringFrequency: recurringFreq,
      createdAt: editingExpense?.createdAt ?? new Date().toISOString(),
    };

    await onSaveExpense(next, editingExpense ?? undefined);
    setEditingExpense(null);
    onCloseQuickAdd();
  };

  const filteredExpenses = useMemo(() => {
    const now = new Date();
    const todayStr = toISODate(now);
    const weekStartStr = toISODate(
      new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6),
    );
    const monthPrefix = todayStr.slice(0, 7);
    const q = searchQuery.trim().toLowerCase();

    return expenses.filter((exp) => {
      if (period === 'daily' && exp.date !== todayStr) return false;
      if (
        period === 'weekly' &&
        (exp.date < weekStartStr || exp.date > todayStr)
      ) {
        return false;
      }
      if (period === 'monthly' && !exp.date.startsWith(monthPrefix)) {
        return false;
      }
      if (filterCategory !== 'all' && exp.categoryId !== filterCategory) {
        return false;
      }
      if (filterMode !== 'all' && exp.paymentMode !== filterMode) {
        return false;
      }
      if (q) {
        const catNameMatch = (categoryMap.get(exp.categoryId)?.name ?? '')
          .toLowerCase()
          .includes(q);
        const noteMatch = exp.note.toLowerCase().includes(q);
        const modeMatch = PAYMENT_MODE_LABELS[exp.paymentMode]
          .toLowerCase()
          .includes(q);
        if (!catNameMatch && !noteMatch && !modeMatch) return false;
      }
      return true;
    });
  }, [
    expenses,
    period,
    filterCategory,
    filterMode,
    searchQuery,
    categoryMap,
  ]);

  const filteredTotal = filteredExpenses.reduce(
    (sum, exp) => sum + exp.amount,
    0,
  );

  const handleSaveCat = async (e: Event) => {
    e.preventDefault();
    const clean = catName.trim();
    if (!clean) return;
    const limit = clampNonNegative(catLimitStr, 0);
    const next: Category = {
      id: editingCat?.id ?? `cat-${crypto.randomUUID()}`,
      name: clean,
      monthlyLimit: limit,
      color: catColor,
      isDefault: editingCat?.isDefault ?? false,
    };
    await onSaveCategory(next);
    setEditingCat(null);
    setCatName('');
    setCatLimitStr('');
  };

  return (
    <div class="space-y-6">
      {/* Header */}
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="font-display text-2xl font-bold tracking-tight">
            Daily Expenses
          </h1>
          <p class="text-xs text-slate-600 dark:text-slate-400">
            Safe daily limit:{' '}
            <strong class="font-num text-emerald-600 dark:text-emerald-400">
              {formatINR(safeSpend.safeDailyLimit)}/day
            </strong>{' '}
            · Today spent:{' '}
            <strong class="font-num">{formatINR(aggregation.dailySpent)}</strong>
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCategoriesSheetOpen(true)}
            class="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <SlidersHorizontal class="h-4 w-4" />
            Categories
          </button>
          <button
            type="button"
            onClick={openNewExpense}
            class="flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            <Plus class="h-4 w-4" />
            Quick Add
          </button>
        </div>
      </div>

      {/* Period Summary + Tabs */}
      <section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22]">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div
            class="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0B0F14]"
            role="tablist"
            aria-label="Expense timeframe"
          >
            {(['daily', 'weekly', 'monthly'] as PeriodView[]).map((p) => (
              <button
                key={p}
                type="button"
                role="tab"
                aria-selected={period === p}
                onClick={() => setPeriod(p)}
                class={`min-h-[40px] rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                  period === p
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div class="text-right">
            <p class="text-[11px] text-slate-500 dark:text-slate-400">
              Showing {filteredExpenses.length} entries
            </p>
            <p class="font-num text-xl font-bold">
              {formatINR(filteredTotal)}
            </p>
          </div>
        </div>

        {/* Search & Filters */}
        <div class="mt-4 grid gap-2.5 sm:grid-cols-3">
          <div class="relative">
            <Search class="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Search note or category..."
              aria-label="Search expenses"
              value={searchQuery}
              onInput={(e) =>
                setSearchQuery((e.target as HTMLInputElement).value)
              }
              class="min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pr-3 pl-9 text-xs dark:border-slate-700 dark:bg-[#0B0F14]"
            />
          </div>
          <select
            aria-label="Filter by category"
            value={filterCategory}
            onChange={(e) =>
              setFilterCategory((e.target as HTMLSelectElement).value)
            }
            class="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B0F14]"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by payment mode"
            value={filterMode}
            onChange={(e) =>
              setFilterMode((e.target as HTMLSelectElement).value)
            }
            class="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B0F14]"
          >
            <option value="all">All Payment Modes</option>
            {(Object.keys(PAYMENT_MODE_LABELS) as PaymentMode[]).map((m) => (
              <option key={m} value={m}>
                {PAYMENT_MODE_LABELS[m]}
              </option>
            ))}
          </select>
        </div>

        {/* Expense Rows */}
        <div class="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
          {filteredExpenses.length === 0 ? (
            <div class="py-8 text-center">
              <p class="text-sm font-medium">No expenses match this view</p>
              <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Tap Quick Add to log a UPI, cash, or card expense.
              </p>
            </div>
          ) : (
            filteredExpenses.map((exp) => {
              const cat = categoryMap.get(exp.categoryId);
              const linkedCard = exp.linkedDebtId
                ? debts.find((d) => d.id === exp.linkedDebtId)
                : undefined;

              return (
                <div
                  key={exp.id}
                  class="flex min-h-[60px] items-center justify-between gap-3 py-2.5"
                >
                  <div class="flex min-w-0 items-center gap-3">
                    <span
                      class="h-3 w-3 shrink-0 rounded-full"
                      style={{backgroundColor: cat?.color ?? '#94A3B8'}}
                      aria-hidden="true"
                    />
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5">
                        <p class="truncate text-sm font-medium">
                          {exp.note || cat?.name || 'Expense'}
                        </p>
                        {exp.isRecurring && (
                          <Repeat
                            class="h-3.5 w-3.5 shrink-0 text-sky-500"
                            aria-label="Recurring expense"
                          />
                        )}
                      </div>
                      <p class="truncate text-xs text-slate-500 dark:text-slate-400">
                        {cat?.name ?? 'Uncategorized'} ·{' '}
                        {PAYMENT_MODE_LABELS[exp.paymentMode]}
                        {linkedCard ? ` (${linkedCard.nickname})` : ''} ·{' '}
                        {formatDateIN(exp.date)}
                      </p>
                    </div>
                  </div>

                  <div class="flex shrink-0 items-center gap-1">
                    <span class="font-num mr-1 text-sm font-semibold">
                      {formatINR(exp.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditExpense(exp)}
                      aria-label="Edit expense"
                      class="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                    >
                      <Pencil class="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteExpense(exp)}
                      aria-label="Delete expense"
                      class="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-rose-500/10 hover:text-rose-500 dark:text-slate-400"
                    >
                      <Trash2 class="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Trend & Category Budget Charts */}
      <div class="grid gap-4 lg:grid-cols-12">
        <section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22] lg:col-span-6">
          <h2 class="font-display mb-3 text-base font-semibold">
            14-Day Spending Trend
          </h2>
          <ExpenseTrendChart series={aggregation.dailySeries} />
        </section>

        <section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22] lg:col-span-6">
          <div class="mb-3 flex items-center justify-between">
            <h2 class="font-display text-base font-semibold">
              Monthly Budget Split
            </h2>
            <span class="font-num text-xs text-slate-500 dark:text-slate-400">
              {formatINR(aggregation.monthlySpent)} this month
            </span>
          </div>
          <BudgetSplitChart categories={aggregation.byCategory} />
        </section>
      </div>

      {/* Quick Add / Edit Expense Sheet */}
      <BottomSheet
        open={quickAddOpen}
        onClose={() => {
          setEditingExpense(null);
          onCloseQuickAdd();
        }}
        title={editingExpense ? 'Edit Expense' : 'Quick Add Expense'}
        subtitle="Credit card purchases update your card balance automatically."
      >
        <form onSubmit={handleSaveExpense} class="space-y-4">
          {formError && (
            <p class="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400">
              {formError}
            </p>
          )}

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label
                for="exp-amount"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Amount (₹)
              </label>
              <input
                id="exp-amount"
                type="number"
                min="1"
                step="0.01"
                inputMode="decimal"
                placeholder="250"
                value={amountStr}
                onInput={(e) =>
                  setAmountStr((e.target as HTMLInputElement).value)
                }
                class="font-num mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-base font-semibold dark:border-slate-700 dark:bg-[#0B0F14]"
              />
            </div>
            <div>
              <label
                for="exp-date"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Date
              </label>
              <input
                id="exp-date"
                type="date"
                value={expDate}
                onInput={(e) =>
                  setExpDate((e.target as HTMLInputElement).value)
                }
                class="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label
                for="exp-cat"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Category
              </label>
              <select
                id="exp-cat"
                value={categoryId}
                onChange={(e) =>
                  setCategoryId((e.target as HTMLSelectElement).value)
                }
                class="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                for="exp-mode"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Payment Mode
              </label>
              <select
                id="exp-mode"
                value={paymentMode}
                onChange={(e) =>
                  setPaymentMode(
                    (e.target as HTMLSelectElement).value as PaymentMode,
                  )
                }
                class="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              >
                {(Object.keys(PAYMENT_MODE_LABELS) as PaymentMode[]).map(
                  (m) => (
                    <option key={m} value={m}>
                      {PAYMENT_MODE_LABELS[m]}
                    </option>
                  ),
                )}
              </select>
            </div>
          </div>

          {paymentMode === 'credit_card' && (
            <div class="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-2">
              <label
                for="exp-card"
                class="block text-xs font-semibold text-slate-900 dark:text-slate-100"
              >
                Link to Card / BNPL Account
              </label>
              {creditCards.length > 0 ? (
                <select
                  id="exp-card"
                  value={linkedDebtId}
                  onChange={(e) =>
                    setLinkedDebtId((e.target as HTMLSelectElement).value)
                  }
                  class="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
                >
                  <option value="">Do not link to a debt balance</option>
                  {creditCards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nickname} ({formatINR(c.balance)})
                    </option>
                  ))}
                </select>
              ) : (
                <p class="text-xs text-slate-700 dark:text-slate-300">
                  No credit card accounts added yet in Debts.
                </p>
              )}
              <p class="text-[11px] text-slate-700 dark:text-slate-300">
                This increases the selected card&apos;s balance. Recording a
                card bill payment later in Debts will not double-count this
                spend.
              </p>
            </div>
          )}

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label
                for="exp-note"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Note
              </label>
              <input
                id="exp-note"
                type="text"
                maxLength={80}
                placeholder="e.g. Sabzi mandi"
                value={note}
                onInput={(e) => setNote((e.target as HTMLInputElement).value)}
                class="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
            </div>
            <div>
              <label
                for="exp-recurring"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Recurring
              </label>
              <select
                id="exp-recurring"
                value={recurringFreq}
                onChange={(e) =>
                  setRecurringFreq(
                    (e.target as HTMLSelectElement).value as RecurringFrequency,
                  )
                }
                class="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              >
                <option value="none">One-time</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            class="min-h-[48px] w-full rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            {editingExpense ? 'Save Changes' : 'Save Expense'}
          </button>
        </form>
      </BottomSheet>

      {/* Manage Categories Sheet */}
      <BottomSheet
        open={categoriesSheetOpen}
        onClose={() => setCategoriesSheetOpen(false)}
        title="Editable Categories &amp; Budgets"
        subtitle="Set monthly limits to trigger category budget warnings."
      >
        <div class="space-y-5">
          <form
            onSubmit={handleSaveCat}
            class="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#0B0F14]"
          >
            <p class="text-xs font-semibold">
              {editingCat ? `Edit "${editingCat.name}"` : 'Add New Category'}
            </p>
            <div class="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                maxLength={32}
                placeholder="Category name"
                aria-label="Category name"
                value={catName}
                onInput={(e) =>
                  setCatName((e.target as HTMLInputElement).value)
                }
                class="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#131A22]"
              />
              <input
                type="number"
                min="0"
                inputMode="numeric"
                placeholder="Monthly limit ₹"
                aria-label="Monthly budget limit"
                value={catLimitStr}
                onInput={(e) =>
                  setCatLimitStr((e.target as HTMLInputElement).value)
                }
                class="font-num min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#131A22]"
              />
            </div>
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                {CATEGORY_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    aria-label={`Select color ${swatch}`}
                    onClick={() => setCatColor(swatch)}
                    class={`h-7 w-7 rounded-full border-2 ${
                      catColor === swatch
                        ? 'border-white ring-2 ring-emerald-500'
                        : 'border-transparent'
                    }`}
                    style={{backgroundColor: swatch}}
                  />
                ))}
              </div>
              <div class="flex gap-2">
                {editingCat && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCat(null);
                      setCatName('');
                      setCatLimitStr('');
                    }}
                    class="min-h-[40px] rounded-xl border border-slate-300 px-3 text-xs dark:border-slate-700"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  class="min-h-[40px] rounded-xl bg-emerald-500 px-4 text-xs font-semibold text-slate-950"
                >
                  {editingCat ? 'Update' : 'Add'}
                </button>
              </div>
            </div>
          </form>

          <div class="divide-y divide-slate-200 dark:divide-slate-800">
            {categories.map((cat) => (
              <div
                key={cat.id}
                class="flex min-h-[52px] items-center justify-between gap-3 py-2"
              >
                <div class="flex min-w-0 items-center gap-2.5">
                  <span
                    class="h-3 w-3 shrink-0 rounded-full"
                    style={{backgroundColor: cat.color}}
                  />
                  <div class="min-w-0">
                    <p class="truncate text-sm font-medium">{cat.name}</p>
                    <p class="font-num text-xs text-slate-500 dark:text-slate-400">
                      Limit:{' '}
                      {cat.monthlyLimit > 0
                        ? formatINR(cat.monthlyLimit)
                        : 'No limit'}
                    </p>
                  </div>
                </div>
                <div class="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCat(cat);
                      setCatName(cat.name);
                      setCatLimitStr(String(cat.monthlyLimit));
                      setCatColor(cat.color);
                    }}
                    aria-label={`Edit ${cat.name}`}
                    class="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Pencil class="h-4 w-4" />
                  </button>
                  {categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteCategory(cat.id)}
                      aria-label={`Delete ${cat.name}`}
                      class="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Trash2 class="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
