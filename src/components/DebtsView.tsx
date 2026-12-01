import {useState} from 'preact/hooks';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  FileText,
  History,
  Pencil,
  Plus,
  ReceiptIndianRupee,
  Trash2,
} from 'lucide-preact';
import {LENDER_DRAFT_TEMPLATES} from '../lib/drafts';
import {
  clampDueDay,
  clampNonNegative,
  formatDateIN,
  formatINR,
  formatMonthYearIN,
  formatOrdinalDay,
  parsePositiveAmount,
  todayISO,
} from '../lib/format';
import type {
  AppSettings,
  Debt,
  DebtPayment,
  DebtType,
  LumpSumEntry,
  PayoffPlanResult,
  PayoffStrategy,
} from '../types/finance';
import {BottomSheet} from './BottomSheet';

const DEBT_TYPE_LABELS: Record<DebtType, string> = {
  credit_card: 'Credit Card',
  personal_loan: 'Personal Loan',
  bnpl: 'BNPL / PayLater',
  education_loan: 'Education Loan',
  auto_loan: 'Auto Loan',
  other: 'Other Debt',
};

interface DebtsViewProps {
  debts: Debt[];
  payments: DebtPayment[];
  payoffPlan: PayoffPlanResult;
  settings: AppSettings;
  paymentSheetOpen: boolean;
  preselectedDebtId: string | null;
  onOpenPaymentSheet: (debtId?: string) => void;
  onClosePaymentSheet: () => void;
  onSaveDebt: (debt: Debt) => Promise<void>;
  onDeleteDebt: (debtId: string) => Promise<void>;
  onReorderDebts: (reordered: Debt[]) => Promise<void>;
  onRecordPayment: (params: {
    debtId: string;
    amount: number;
    date: string;
    note: string;
    isLumpSum: boolean;
  }) => Promise<void>;
  onUpdatePlanSettings: (patch: Partial<AppSettings>) => Promise<void>;
}

export function DebtsView({
  debts,
  payments,
  payoffPlan,
  settings,
  paymentSheetOpen,
  preselectedDebtId,
  onOpenPaymentSheet,
  onClosePaymentSheet,
  onSaveDebt,
  onDeleteDebt,
  onReorderDebts,
  onRecordPayment,
  onUpdatePlanSettings,
}: DebtsViewProps) {
  const [debtModalOpen, setDebtModalOpen] = useState(false);
  const [editingDebt, setEditingDebt] = useState<Debt | null>(null);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [scheduleExpanded, setScheduleExpanded] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Debt Form State
  const [nickname, setNickname] = useState('');
  const [debtType, setDebtType] = useState<DebtType>('credit_card');
  const [balanceStr, setBalanceStr] = useState('');
  const [rateStr, setRateStr] = useState('');
  const [minPayStr, setMinPayStr] = useState('');
  const [dueDayStr, setDueDayStr] = useState('10');
  const [overdueStr, setOverdueStr] = useState('0');
  const [debtFormError, setDebtFormError] = useState<string | null>(null);

  // Payment Form State
  const [payDebtId, setPayDebtId] = useState<string>('');
  const [payAmountStr, setPayAmountStr] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payNote, setPayNote] = useState('');
  const [payIsLump, setPayIsLump] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  // Lump-sum simulator state
  const [lumpAmountStr, setLumpAmountStr] = useState('');
  const [lumpMonthStr, setLumpMonthStr] = useState('1');
  const [lumpDebtId, setLumpDebtId] = useState('');

  // Editable draft text state
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    LENDER_DRAFT_TEMPLATES[0].id,
  );
  const [customDraftText, setCustomDraftText] = useState(
    LENDER_DRAFT_TEMPLATES[0].body,
  );

  const openAddDebt = () => {
    setEditingDebt(null);
    setNickname('');
    setDebtType('credit_card');
    setBalanceStr('');
    setRateStr('');
    setMinPayStr('');
    setDueDayStr('10');
    setOverdueStr('0');
    setDebtFormError(null);
    setDebtModalOpen(true);
  };

  const openEditDebt = (d: Debt) => {
    setEditingDebt(d);
    setNickname(d.nickname);
    setDebtType(d.type);
    setBalanceStr(String(d.balance));
    setRateStr(String(d.annualRate));
    setMinPayStr(String(d.minimumPayment));
    setDueDayStr(String(d.dueDay));
    setOverdueStr(String(d.overdueAmount));
    setDebtFormError(null);
    setDebtModalOpen(true);
  };

  const handleDebtSubmit = async (e: Event) => {
    e.preventDefault();
    const cleanName = nickname.trim();
    if (!cleanName) {
      setDebtFormError('Enter a nickname (e.g. HDFC Card or Personal Loan).');
      return;
    }
    const bal = clampNonNegative(balanceStr, -1);
    if (bal < 0) {
      setDebtFormError('Enter a valid balance of ₹0 or more.');
      return;
    }
    const rate = clampNonNegative(rateStr, -1);
    if (rate < 0 || rate > 120) {
      setDebtFormError('Annual interest rate must be between 0% and 120%.');
      return;
    }
    const minPay = clampNonNegative(minPayStr, -1);
    if (minPay < 0) {
      setDebtFormError('Enter a valid minimum/EMI of ₹0 or more.');
      return;
    }
    const overdue = clampNonNegative(overdueStr, 0);
    const dueDay = clampDueDay(dueDayStr);
    const nowISO = new Date().toISOString();

    const next: Debt = editingDebt
      ? {
          ...editingDebt,
          nickname: cleanName,
          type: debtType,
          balance: bal,
          initialBalance: Math.max(editingDebt.initialBalance, bal),
          annualRate: rate,
          minimumPayment: minPay,
          dueDay,
          overdueAmount: overdue,
          updatedAt: nowISO,
        }
      : {
          id: `debt-${crypto.randomUUID()}`,
          nickname: cleanName,
          type: debtType,
          balance: bal,
          initialBalance: bal,
          annualRate: rate,
          minimumPayment: minPay,
          dueDay,
          overdueAmount: overdue,
          customOrder: debts.length,
          createdAt: nowISO,
          updatedAt: nowISO,
        };

    await onSaveDebt(next);
    setDebtModalOpen(false);
  };

  // Sync payment modal defaults when opened externally
  const activeDebts = debts.filter((d) => d.balance > 0);
  const resolvedPayDebtId =
    payDebtId && debts.some((d) => d.id === payDebtId)
      ? payDebtId
      : preselectedDebtId && debts.some((d) => d.id === preselectedDebtId)
        ? preselectedDebtId
        : activeDebts[0]?.id ?? debts[0]?.id ?? '';

  const handlePaymentSubmit = async (e: Event) => {
    e.preventDefault();
    if (!resolvedPayDebtId) {
      setPayError('Select a debt account.');
      return;
    }
    const amt = parsePositiveAmount(payAmountStr);
    if (!amt) {
      setPayError('Enter a payment amount greater than ₹0.');
      return;
    }
    await onRecordPayment({
      debtId: resolvedPayDebtId,
      amount: amt,
      date: payDate || todayISO(),
      note: payNote,
      isLumpSum: payIsLump,
    });
    setPayAmountStr('');
    setPayNote('');
    setPayIsLump(false);
    setPayError(null);
    onClosePaymentSheet();
  };

  const moveDebtOrder = async (debtId: string, dir: -1 | 1) => {
    const idx = debts.findIndex((d) => d.id === debtId);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= debts.length) return;
    const copy = [...debts];
    const temp = copy[idx];
    copy[idx] = copy[swapIdx];
    copy[swapIdx] = temp;
    const reindexed = copy.map((d, i) => ({...d, customOrder: i}));
    await onReorderDebts(reindexed);
  };

  const handleAddLumpSum = async (e: Event) => {
    e.preventDefault();
    const amt = parsePositiveAmount(lumpAmountStr);
    if (!amt) return;
    const monthOffset = Math.max(1, Math.min(360, Math.round(Number(lumpMonthStr) || 1)));
    const nextEntry: LumpSumEntry = {
      id: `ls-${crypto.randomUUID()}`,
      monthOffset,
      amount: amt,
      debtId: lumpDebtId || undefined,
    };
    await onUpdatePlanSettings({
      lumpSums: [...settings.lumpSums, nextEntry],
    });
    setLumpAmountStr('');
  };

  const handleRemoveLumpSum = async (id: string) => {
    await onUpdatePlanSettings({
      lumpSums: settings.lumpSums.filter((l) => l.id !== id),
    });
  };

  const handleCopyDraft = async () => {
    try {
      await navigator.clipboard.writeText(customDraftText);
      setCopiedId(selectedTemplateId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div class="space-y-6">
      {/* Header Row */}
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 class="font-display text-2xl font-bold tracking-tight">
            Debts &amp; Payoff Plan
          </h1>
          <p class="text-xs text-slate-600 dark:text-slate-400">
            Total {formatINR(payoffPlan.totalDebt)} · Monthly minimums{' '}
            {formatINR(payoffPlan.monthlyMinimums)}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDraftsOpen(true)}
            class="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FileText class="h-4 w-4" />
            Lender Drafts
          </button>
          <button
            type="button"
            onClick={() => onOpenPaymentSheet()}
            disabled={activeDebts.length === 0}
            class="flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/20 disabled:opacity-40 dark:text-emerald-300"
          >
            <ReceiptIndianRupee class="h-4 w-4" />
            Record Payment
          </button>
          <button
            type="button"
            onClick={openAddDebt}
            class="flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            <Plus class="h-4 w-4" />
            Add Debt
          </button>
        </div>
      </div>

      {/* Warnings Banner */}
      {payoffPlan.warnings.length > 0 && (
        <div class="space-y-2">
          {payoffPlan.warnings.map((w) => (
            <div
              key={`${w.code}-${w.debtId ?? 'all'}`}
              class="flex items-start gap-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs"
            >
              <AlertCircle class="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <div>
                <p class="font-semibold text-slate-900 dark:text-slate-100">
                  {w.title}
                </p>
                <p class="mt-0.5 text-slate-700 dark:text-slate-300">
                  {w.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Strategy & Extra Payment Planner */}
      <section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22]">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 class="font-display text-base font-semibold">
              Payoff Strategy
            </h2>
            <p class="text-xs text-slate-600 dark:text-slate-400">
              {settings.payoffStrategy === 'avalanche'
                ? 'Avalanche: targets highest interest rate first to minimize total interest.'
                : settings.payoffStrategy === 'snowball'
                  ? 'Snowball: clears smallest balance first for quicker momentum.'
                  : 'Custom: pays off debts in the exact order you set below.'}
            </p>
          </div>

          <div
            class="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-[#0B0F14]"
            role="tablist"
            aria-label="Debt payoff strategy"
          >
            {(['avalanche', 'snowball', 'custom'] as PayoffStrategy[]).map(
              (strat) => (
                <button
                  key={strat}
                  type="button"
                  role="tab"
                  aria-selected={settings.payoffStrategy === strat}
                  onClick={() => onUpdatePlanSettings({payoffStrategy: strat})}
                  class={`min-h-[40px] whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                    settings.payoffStrategy === strat
                      ? 'bg-emerald-500 text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {strat}
                </button>
              ),
            )}
          </div>
        </div>

        <div class="mt-4 grid gap-4 border-t border-slate-200 pt-4 dark:border-slate-800 md:grid-cols-2">
          <div>
            <label
              for="extra-monthly-input"
              class="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Extra Monthly Payment (₹)
            </label>
            <input
              id="extra-monthly-input"
              type="number"
              min="0"
              inputMode="numeric"
              value={settings.extraMonthlyPayment}
              onInput={(e) => {
                const val = clampNonNegative(
                  (e.target as HTMLInputElement).value,
                  0,
                );
                onUpdatePlanSettings({extraMonthlyPayment: val});
              }}
              class="font-num mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F14] dark:text-slate-100"
            />
          </div>

          <form onSubmit={handleAddLumpSum} class="space-y-1.5">
            <span class="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Simulate One-Time Lump Sum
            </span>
            <div class="flex flex-wrap gap-2">
              <input
                type="number"
                min="1"
                inputMode="numeric"
                placeholder="₹ Amount"
                aria-label="Lump sum amount"
                value={lumpAmountStr}
                onInput={(e) =>
                  setLumpAmountStr((e.target as HTMLInputElement).value)
                }
                class="font-num min-h-[44px] min-w-[110px] flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
              <input
                type="number"
                min="1"
                max="360"
                inputMode="numeric"
                placeholder="Month #"
                aria-label="Lump sum month offset"
                value={lumpMonthStr}
                onInput={(e) =>
                  setLumpMonthStr((e.target as HTMLInputElement).value)
                }
                class="font-num min-h-[44px] w-20 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
              <select
                aria-label="Target debt for lump sum"
                value={lumpDebtId}
                onChange={(e) =>
                  setLumpDebtId((e.target as HTMLSelectElement).value)
                }
                class="min-h-[44px] rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-[#0B0F14]"
              >
                <option value="">Auto priority</option>
                {activeDebts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nickname}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                class="min-h-[44px] rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-200 dark:text-slate-950 dark:hover:bg-white"
              >
                Add
              </button>
            </div>
          </form>
        </div>

        {settings.lumpSums.length > 0 && (
          <div class="mt-3 flex flex-wrap gap-2">
            {settings.lumpSums.map((ls) => {
              const target = debts.find((d) => d.id === ls.debtId);
              return (
                <div
                  key={ls.id}
                  class="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#0B0F14]"
                >
                  <span class="font-num font-semibold">
                    {formatINR(ls.amount)}
                  </span>
                  <span class="text-slate-500 dark:text-slate-400">
                    Month {ls.monthOffset} · {target ? target.nickname : 'Priority'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveLumpSum(ls.id)}
                    aria-label="Remove lump sum"
                    class="ml-1 text-slate-400 hover:text-rose-500"
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Summary Output Strip */}
        <div class="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 text-xs dark:border-slate-800 sm:grid-cols-4">
          <div>
            <p class="text-slate-500 dark:text-slate-400">Debt-Free Date</p>
            <p class="font-num mt-0.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              {payoffPlan.totalDebt === 0
                ? 'Debt-Free'
                : payoffPlan.projectedDebtFreeDate
                  ? formatMonthYearIN(payoffPlan.projectedDebtFreeDate)
                  : '30+ yrs'}
            </p>
          </div>
          <div>
            <p class="text-slate-500 dark:text-slate-400">Months Left</p>
            <p class="font-num mt-0.5 text-sm font-semibold">
              {payoffPlan.monthsToPayoff} mo
            </p>
          </div>
          <div>
            <p class="text-slate-500 dark:text-slate-400">Projected Interest</p>
            <p class="font-num mt-0.5 text-sm font-semibold">
              {formatINR(payoffPlan.totalInterestPaid)}
            </p>
          </div>
          <div>
            <p class="text-slate-500 dark:text-slate-400">Interest Saved</p>
            <p class="font-num mt-0.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
              {formatINR(payoffPlan.interestSaved)}
            </p>
          </div>
        </div>

        <p class="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Assumption: Monthly interest = balance × (annual rate ÷ 12), applied
          before payments each month. Paid-off minimums automatically roll into
          the next priority debt.
        </p>

        {payoffPlan.schedule.length > 0 && (
          <div class="mt-3">
            <button
              type="button"
              onClick={() => setScheduleExpanded((v) => !v)}
              class="min-h-[44px] text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
            >
              {scheduleExpanded
                ? 'Hide month-by-month payoff schedule'
                : `View payoff schedule (${payoffPlan.schedule.length} months)`}
            </button>

            {scheduleExpanded && (
              <div class="mt-2 max-h-72 overflow-x-auto overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800">
                <table class="w-full text-left text-xs">
                  <thead class="sticky top-0 bg-slate-100 text-slate-600 dark:bg-[#0B0F14] dark:text-slate-400">
                    <tr>
                      <th class="px-3 py-2 font-medium">Month</th>
                      <th class="px-3 py-2 font-medium">Payment</th>
                      <th class="px-3 py-2 font-medium">Interest</th>
                      <th class="px-3 py-2 font-medium">Principal</th>
                      <th class="px-3 py-2 text-right font-medium">Balance</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-200 font-num dark:divide-slate-800">
                    {payoffPlan.schedule.slice(0, 60).map((row) => (
                      <tr key={row.monthIndex}>
                        <td class="whitespace-nowrap px-3 py-2 font-sans">
                          {formatMonthYearIN(row.dateISO)}
                        </td>
                        <td class="px-3 py-2">{formatINR(row.totalPayment)}</td>
                        <td class="px-3 py-2 text-amber-600 dark:text-amber-400">
                          {formatINR(row.interestCharged)}
                        </td>
                        <td class="px-3 py-2 text-emerald-600 dark:text-emerald-400">
                          {formatINR(row.principalPaid)}
                        </td>
                        <td class="px-3 py-2 text-right font-semibold">
                          {formatINR(row.endingBalance)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Active & Cleared Debts List */}
      <section class="space-y-3">
        <h2 class="font-display text-base font-semibold">
          Your Debt Accounts ({debts.length})
        </h2>

        {debts.length === 0 ? (
          <div class="rounded-3xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
            <p class="text-sm font-medium">No debts added yet</p>
            <p class="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Add a credit card, BNPL, or loan to track dues and payoff dates.
            </p>
            <button
              type="button"
              onClick={openAddDebt}
              class="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950"
            >
              <Plus class="h-4 w-4" />
              Add First Debt
            </button>
          </div>
        ) : (
          <div class="grid gap-3 md:grid-cols-2">
            {debts.map((debt, idx) => {
              const priorityIdx = payoffPlan.priorityOrder.findIndex(
                (p) => p.id === debt.id,
              );
              return (
                <article
                  key={debt.id}
                  class="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#131A22] sm:p-5"
                >
                  <div>
                    <div class="flex items-start justify-between gap-3">
                      <div class="min-w-0">
                        <h3 class="truncate font-display text-base font-semibold">
                          {debt.nickname}
                        </h3>
                        <p class="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {DEBT_TYPE_LABELS[debt.type]} · {debt.annualRate}% APR
                          · Due {formatOrdinalDay(debt.dueDay)}
                          {priorityIdx >= 0
                            ? ` · Priority #${priorityIdx + 1}`
                            : ''}
                        </p>
                      </div>
                      <p class="font-num shrink-0 text-lg font-bold">
                        {formatINR(debt.balance)}
                      </p>
                    </div>

                    <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                      <span>
                        Min/EMI:{' '}
                        <strong class="font-num text-slate-900 dark:text-slate-100">
                          {formatINR(debt.minimumPayment)}
                        </strong>
                      </span>
                      {debt.overdueAmount > 0 && (
                        <span class="font-semibold text-rose-600 dark:text-rose-400">
                          Overdue: {formatINR(debt.overdueAmount)}
                        </span>
                      )}
                      {debt.balance === 0 && (
                        <span class="font-semibold text-emerald-600 dark:text-emerald-400">
                          Paid Off
                        </span>
                      )}
                    </div>
                  </div>

                  <div class="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                    <div class="flex items-center gap-1">
                      {settings.payoffStrategy === 'custom' && (
                        <>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveDebtOrder(debt.id, -1)}
                            aria-label={`Move ${debt.nickname} up`}
                            class="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                          >
                            <ArrowUp class="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === debts.length - 1}
                            onClick={() => moveDebtOrder(debt.id, 1)}
                            aria-label={`Move ${debt.nickname} down`}
                            class="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                          >
                            <ArrowDown class="h-4 w-4" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditDebt(debt)}
                        aria-label={`Edit ${debt.nickname}`}
                        class="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        <Pencil class="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(debt.id)}
                        aria-label={`Delete ${debt.nickname}`}
                        class="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-rose-500/10 hover:text-rose-500 dark:text-slate-400"
                      >
                        <Trash2 class="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={debt.balance <= 0}
                      onClick={() => {
                        setPayDebtId(debt.id);
                        setPayAmountStr(String(debt.minimumPayment || ''));
                        onOpenPaymentSheet(debt.id);
                      }}
                      class="min-h-[44px] rounded-xl bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-500/25 disabled:opacity-40 dark:text-emerald-300"
                    >
                      Pay Balance
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Payment History */}
      <section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22]">
        <div class="mb-3 flex items-center gap-2">
          <History class="h-4 w-4 text-slate-500 dark:text-slate-400" />
          <h2 class="font-display text-base font-semibold">
            Payment History ({payments.length})
          </h2>
        </div>
        {payments.length === 0 ? (
          <p class="py-4 text-xs text-slate-500 dark:text-slate-400">
            No payments recorded yet. Paying a credit card bill here reduces its
            balance without double-counting your card purchases.
          </p>
        ) : (
          <div class="divide-y divide-slate-200 dark:divide-slate-800">
            {payments.slice(0, 15).map((p) => (
              <div
                key={p.id}
                class="flex items-center justify-between gap-3 py-3 text-sm"
              >
                <div class="min-w-0">
                  <p class="truncate font-medium">
                    {p.debtNickname}
                    {p.isLumpSum ? ' · Lump sum' : ''}
                  </p>
                  <p class="truncate text-xs text-slate-500 dark:text-slate-400">
                    {formatDateIN(p.date)}
                    {p.note ? ` · ${p.note}` : ''}
                  </p>
                </div>
                <div class="shrink-0 text-right font-num">
                  <p class="font-semibold text-emerald-600 dark:text-emerald-400">
                    -{formatINR(p.amount)}
                  </p>
                  <p class="text-[11px] text-slate-500 dark:text-slate-400">
                    Bal: {formatINR(p.balanceAfter)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Add / Edit Debt Sheet */}
      <BottomSheet
        open={debtModalOpen}
        onClose={() => setDebtModalOpen(false)}
        title={editingDebt ? 'Edit Debt' : 'Add Debt'}
        subtitle="Never enter card numbers or bank account numbers."
      >
        <form onSubmit={handleDebtSubmit} class="space-y-4">
          {debtFormError && (
            <p class="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400">
              {debtFormError}
            </p>
          )}
          <div>
            <label
              for="debt-nickname"
              class="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Nickname
            </label>
            <input
              id="debt-nickname"
              type="text"
              maxLength={48}
              placeholder="e.g. HDFC Card or Personal Loan"
              value={nickname}
              onInput={(e) => setNickname((e.target as HTMLInputElement).value)}
              class="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label
                for="debt-type"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Type
              </label>
              <select
                id="debt-type"
                value={debtType}
                onChange={(e) =>
                  setDebtType((e.target as HTMLSelectElement).value as DebtType)
                }
                class="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              >
                {(Object.keys(DEBT_TYPE_LABELS) as DebtType[]).map((t) => (
                  <option key={t} value={t}>
                    {DEBT_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                for="debt-balance"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Current Balance (₹)
              </label>
              <input
                id="debt-balance"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="48500"
                value={balanceStr}
                onInput={(e) =>
                  setBalanceStr((e.target as HTMLInputElement).value)
                }
                class="font-num mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label
                for="debt-rate"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Annual Rate (%)
              </label>
              <input
                id="debt-rate"
                type="number"
                min="0"
                max="120"
                step="0.1"
                inputMode="decimal"
                placeholder="36"
                value={rateStr}
                onInput={(e) =>
                  setRateStr((e.target as HTMLInputElement).value)
                }
                class="font-num mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
            </div>
            <div>
              <label
                for="debt-min"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Minimum / EMI (₹)
              </label>
              <input
                id="debt-min"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                placeholder="3200"
                value={minPayStr}
                onInput={(e) =>
                  setMinPayStr((e.target as HTMLInputElement).value)
                }
                class="font-num mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
            </div>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label
                for="debt-due"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Due Day (1–31)
              </label>
              <input
                id="debt-due"
                type="number"
                min="1"
                max="31"
                inputMode="numeric"
                value={dueDayStr}
                onInput={(e) =>
                  setDueDayStr((e.target as HTMLInputElement).value)
                }
                class="font-num mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
            </div>
            <div>
              <label
                for="debt-overdue"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Overdue Amount (₹)
              </label>
              <input
                id="debt-overdue"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={overdueStr}
                onInput={(e) =>
                  setOverdueStr((e.target as HTMLInputElement).value)
                }
                class="font-num mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
            </div>
          </div>

          <button
            type="submit"
            class="min-h-[48px] w-full rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            {editingDebt ? 'Save Changes' : 'Add Debt'}
          </button>
        </form>
      </BottomSheet>

      {/* Record Payment Sheet */}
      <BottomSheet
        open={paymentSheetOpen}
        onClose={onClosePaymentSheet}
        title="Record Debt Payment"
        subtitle="Updates balance & overdue amount without double-counting expenses."
      >
        <form onSubmit={handlePaymentSubmit} class="space-y-4">
          {payError && (
            <p class="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400">
              {payError}
            </p>
          )}
          <div>
            <label
              for="pay-debt"
              class="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Debt Account
            </label>
            <select
              id="pay-debt"
              value={resolvedPayDebtId}
              onChange={(e) =>
                setPayDebtId((e.target as HTMLSelectElement).value)
              }
              class="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
            >
              {debts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nickname} ({formatINR(d.balance)})
                </option>
              ))}
            </select>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label
                for="pay-amount"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Amount Paid (₹)
              </label>
              <input
                id="pay-amount"
                type="number"
                min="1"
                step="0.01"
                inputMode="decimal"
                placeholder="3200"
                value={payAmountStr}
                onInput={(e) =>
                  setPayAmountStr((e.target as HTMLInputElement).value)
                }
                class="font-num mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
            </div>
            <div>
              <label
                for="pay-date"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Date
              </label>
              <input
                id="pay-date"
                type="date"
                value={payDate}
                onInput={(e) =>
                  setPayDate((e.target as HTMLInputElement).value)
                }
                class="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
            </div>
          </div>

          <div>
            <label
              for="pay-note"
              class="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Note (optional)
            </label>
            <input
              id="pay-note"
              type="text"
              maxLength={80}
              placeholder="e.g. Paid via UPI"
              value={payNote}
              onInput={(e) => setPayNote((e.target as HTMLInputElement).value)}
              class="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
            />
          </div>

          <label class="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm">
            <input
              type="checkbox"
              checked={payIsLump}
              onChange={(e) =>
                setPayIsLump((e.target as HTMLInputElement).checked)
              }
              class="h-4 w-4 rounded accent-emerald-500"
            />
            <span>Mark as extra / lump-sum payment</span>
          </label>

          <button
            type="submit"
            class="min-h-[48px] w-full rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
          >
            Save Payment &amp; Update Balance
          </button>
        </form>
      </BottomSheet>

      {/* Delete Debt Confirm Sheet */}
      <BottomSheet
        open={confirmDeleteId !== null}
        onClose={() => setConfirmDeleteId(null)}
        title="Delete Debt Account?"
        subtitle="Removes this debt account from your active ledger."
      >
        <div class="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => setConfirmDeleteId(null)}
            class="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={async () => {
              if (confirmDeleteId) {
                await onDeleteDebt(confirmDeleteId);
              }
              setConfirmDeleteId(null);
            }}
            class="min-h-[44px] flex-1 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
          >
            Delete
          </button>
        </div>
      </BottomSheet>

      {/* Lender Communication Drafts Sheet */}
      <BottomSheet
        open={draftsOpen}
        onClose={() => setDraftsOpen(false)}
        title="Lender &amp; Recovery Reply Drafts"
        subtitle="Calm, factual templates with no invented legal claims. Edit placeholders before sending."
      >
        <div class="space-y-4">
          <div class="flex flex-wrap gap-2">
            {LENDER_DRAFT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setSelectedTemplateId(tpl.id);
                  setCustomDraftText(tpl.body);
                }}
                class={`min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  selectedTemplateId === tpl.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'border border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {tpl.title}
              </button>
            ))}
          </div>

          <p class="text-xs text-slate-600 dark:text-slate-400">
            {
              LENDER_DRAFT_TEMPLATES.find((t) => t.id === selectedTemplateId)
                ?.summary
            }
          </p>

          <textarea
            rows={10}
            value={customDraftText}
            onInput={(e) =>
              setCustomDraftText((e.target as HTMLTextAreaElement).value)
            }
            aria-label="Editable draft message"
            class="w-full rounded-2xl border border-slate-300 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-900 focus:border-emerald-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F14] dark:text-slate-100"
          />

          <button
            type="button"
            onClick={handleCopyDraft}
            class="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950"
          >
            {copiedId === selectedTemplateId ? (
              <>
                <Check class="h-4 w-4" />
                Copied to Clipboard
              </>
            ) : (
              <>
                <Copy class="h-4 w-4" />
                Copy Draft Message
              </>
            )}
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
