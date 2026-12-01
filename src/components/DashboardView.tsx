import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Plus,
  ReceiptIndianRupee,
  ShieldAlert,
  TrendingDown,
} from 'lucide-preact';
import {
  formatDateIN,
  formatINR,
  formatMonthYearIN,
} from '../lib/format';
import type {
  AppSettings,
  Debt,
  FinancialAlert,
  PayoffPlanResult,
  SafeSpendResult,
} from '../types/finance';
import {
  BalanceOverTimeChart,
  DebtBreakdownChart,
  InterestComparisonChart,
} from './SvgCharts';

interface DashboardViewProps {
  debts: Debt[];
  payoffPlan: PayoffPlanResult;
  safeSpend: SafeSpendResult;
  alerts: FinancialAlert[];
  nextDue: {
    nextDebt: Debt | null;
    nextDueDateISO: string | null;
    daysUntilDue: number | null;
  };
  settings: AppSettings;
  totalPaymentsRecorded: number;
  onNavigate: (tab: 'dashboard' | 'debts' | 'expenses' | 'more') => void;
  onOpenQuickExpense: () => void;
  onOpenRecordPayment: () => void;
}

export function DashboardView({
  debts,
  payoffPlan,
  safeSpend,
  alerts,
  nextDue,
  settings,
  totalPaymentsRecorded,
  onNavigate,
  onOpenQuickExpense,
  onOpenRecordPayment,
}: DashboardViewProps) {
  const paidOffAmount = Math.max(
    0,
    payoffPlan.totalInitialDebt - payoffPlan.totalDebt,
  );
  const denominator =
    payoffPlan.totalInitialDebt > 0
      ? payoffPlan.totalInitialDebt
      : payoffPlan.totalDebt + totalPaymentsRecorded;
  const progressPct =
    denominator > 0
      ? Math.min(100, Math.max(0, (paidOffAmount / denominator) * 100))
      : debts.length === 0
        ? 0
        : 100;

  return (
    <div class="space-y-6">
      {/* Hero Debt-Free Card + Safe Daily Spend */}
      <div class="grid gap-4 lg:grid-cols-12">
        <section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22] lg:col-span-7 sm:p-6">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p class="text-xs font-medium text-slate-600 dark:text-slate-400">
                Total Active Debt
              </p>
              <h1 class="font-num mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-4xl">
                {formatINR(payoffPlan.totalDebt)}
              </h1>
            </div>
            <div class="text-right">
              <p class="text-xs font-medium text-slate-600 dark:text-slate-400">
                Projected Debt-Free
              </p>
              <p class="font-display mt-1 text-lg font-semibold text-emerald-600 dark:text-emerald-400">
                {payoffPlan.totalDebt === 0
                  ? 'Debt-Free'
                  : payoffPlan.projectedDebtFreeDate
                    ? formatMonthYearIN(payoffPlan.projectedDebtFreeDate)
                    : '30+ yrs (check dues)'}
              </p>
            </div>
          </div>

          {/* Progress Bar */}
          <div class="mt-5 space-y-2">
            <div class="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
              <span>Payoff progress</span>
              <span class="font-num font-medium text-slate-900 dark:text-slate-200">
                {progressPct.toFixed(1)}% cleared ({formatINR(paidOffAmount)})
              </span>
            </div>
            <div
              class="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
              role="progressbar"
              aria-valuenow={Math.round(progressPct)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Overall debt payoff progress"
            >
              <div
                class="h-full rounded-full bg-emerald-500 transition-all duration-200"
                style={{width: `${progressPct}%`}}
              />
            </div>
          </div>

          {/* 3-Metric Row */}
          <div class="mt-5 grid grid-cols-3 gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div>
              <p class="text-[11px] text-slate-600 dark:text-slate-400">
                Monthly Dues
              </p>
              <p class="font-num mt-0.5 text-sm font-semibold sm:text-base">
                {formatINR(payoffPlan.monthlyMinimums)}
              </p>
            </div>
            <div>
              <p class="text-[11px] text-slate-600 dark:text-slate-400">
                Next Due Date
              </p>
              <p class="font-num mt-0.5 text-sm font-semibold sm:text-base">
                {nextDue.nextDueDateISO
                  ? formatDateIN(nextDue.nextDueDateISO)
                  : 'None'}
              </p>
              {nextDue.nextDebt && nextDue.daysUntilDue !== null && (
                <p class="truncate text-[11px] text-slate-500 dark:text-slate-400">
                  {nextDue.nextDebt.nickname} ·{' '}
                  {nextDue.daysUntilDue === 0
                    ? 'Today'
                    : `${nextDue.daysUntilDue}d`}
                </p>
              )}
            </div>
            <div>
              <p class="text-[11px] text-slate-600 dark:text-slate-400">
                Strategy
              </p>
              <p class="mt-0.5 text-sm font-semibold capitalize text-emerald-600 dark:text-emerald-400 sm:text-base">
                {payoffPlan.strategy}
              </p>
              {payoffPlan.interestSaved > 0 && (
                <p class="font-num truncate text-[11px] text-slate-500 dark:text-slate-400">
                  Saves {formatINR(payoffPlan.interestSaved)}
                </p>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div class="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onOpenQuickExpense}
              class="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-emerald-400"
            >
              <Plus class="h-4 w-4" />
              Add Expense
            </button>
            <button
              type="button"
              onClick={onOpenRecordPayment}
              disabled={debts.every((d) => d.balance <= 0)}
              class="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-400 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ReceiptIndianRupee class="h-4 w-4" />
              Pay Debt
            </button>
          </div>
        </section>

        {/* Safe Daily Spending Card */}
        <section class="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22] lg:col-span-5 sm:p-6">
          <div>
            <div class="flex items-center justify-between gap-2">
              <p class="text-xs font-medium text-slate-600 dark:text-slate-400">
                Safe Daily Spend Limit
              </p>
              <span class="font-num text-xs text-slate-500 dark:text-slate-400">
                {safeSpend.daysRemainingInMonth} days left
              </span>
            </div>
            <p class="font-num mt-1 text-3xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
              {formatINR(safeSpend.safeDailyLimit)}
              <span class="text-sm font-normal text-slate-500 dark:text-slate-400">
                /day
              </span>
            </p>
            <p class="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Calculated after reserving your monthly debt dues and savings
              target from available monthly income.
            </p>
          </div>

          <div class="mt-5 space-y-2 border-t border-slate-200 pt-4 text-xs dark:border-slate-800">
            <div class="flex justify-between">
              <span class="text-slate-600 dark:text-slate-400">
                Monthly income
              </span>
              <span class="font-num font-medium">
                {formatINR(safeSpend.monthlyAvailableIncome)}
              </span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-600 dark:text-slate-400">
                Reserved debt dues
              </span>
              <span class="font-num font-medium text-amber-600 dark:text-amber-400">
                -{formatINR(safeSpend.monthlyDuesTotal)}
              </span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-600 dark:text-slate-400">
                Reserved savings target
              </span>
              <span class="font-num font-medium text-sky-600 dark:text-sky-400">
                -{formatINR(safeSpend.monthlySavingsTarget)}
              </span>
            </div>
            <div class="flex justify-between">
              <span class="text-slate-600 dark:text-slate-400">
                Spent this month
              </span>
              <span class="font-num font-medium">
                -{formatINR(safeSpend.spentThisMonth)}
              </span>
            </div>
            <div class="flex justify-between border-t border-slate-200 pt-2 font-medium dark:border-slate-800">
              <span>Remaining for month</span>
              <span
                class={`font-num ${
                  safeSpend.remainingMonthlyBudget < 0
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {formatINR(safeSpend.remainingMonthlyBudget)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Warnings & Due Alerts */}
      {alerts.length > 0 && (
        <section aria-label="Financial alerts" class="space-y-2.5">
          <h2 class="font-display text-sm font-semibold text-slate-800 dark:text-slate-200">
            Needs Attention
          </h2>
          <div class="grid gap-3 md:grid-cols-2">
            {alerts.map((alert) => {
              const isDanger = alert.severity === 'danger';
              return (
                <div
                  key={alert.id}
                  class={`flex items-start justify-between gap-3 rounded-2xl border p-4 ${
                    isDanger
                      ? 'border-rose-500/30 bg-rose-500/10 text-slate-900 dark:text-slate-100'
                      : 'border-amber-500/30 bg-amber-500/10 text-slate-900 dark:text-slate-100'
                  }`}
                >
                  <div class="flex items-start gap-3">
                    {isDanger ? (
                      <ShieldAlert class="mt-0.5 h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />
                    ) : (
                      <AlertTriangle class="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
                    )}
                    <div class="space-y-0.5">
                      <p class="text-sm font-semibold">{alert.title}</p>
                      <p class="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {alert.message}
                      </p>
                    </div>
                  </div>
                  {alert.actionTab && (
                    <button
                      type="button"
                      onClick={() => onNavigate(alert.actionTab!)}
                      class="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-slate-700 hover:bg-black/5 dark:text-slate-300 dark:hover:bg-white/5"
                      aria-label={`Open ${alert.actionTab}`}
                    >
                      <ArrowRight class="h-4 w-4" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Inline SVG Charts */}
      <div class="grid gap-4 lg:grid-cols-12">
        <section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22] lg:col-span-5">
          <div class="mb-4 flex items-center justify-between">
            <h2 class="font-display text-base font-semibold">
              Debt Breakdown
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('debts')}
              class="min-h-[44px] px-2 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              Manage debts
            </button>
          </div>
          <DebtBreakdownChart debts={debts} />
        </section>

        <section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22] lg:col-span-7">
          <div class="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 class="font-display text-base font-semibold">
                Balance Over Time
              </h2>
              <p class="text-xs text-slate-600 dark:text-slate-400">
                {payoffPlan.monthsToPayoff > 0
                  ? `${payoffPlan.monthsToPayoff} months to debt-free`
                  : 'No active payoff horizon'}
                {payoffPlan.monthsSaved > 0
                  ? ` · ${payoffPlan.monthsSaved} months faster than minimums`
                  : ''}
              </p>
            </div>
            <TrendingDown class="h-5 w-5 text-emerald-500" />
          </div>
          <BalanceOverTimeChart
            schedule={payoffPlan.schedule}
            initialTotal={payoffPlan.totalDebt}
          />
        </section>
      </div>

      <div class="grid gap-4 lg:grid-cols-12">
        <section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22] lg:col-span-6">
          <h2 class="font-display mb-3 text-base font-semibold">
            Interest Comparison
          </h2>
          <InterestComparisonChart
            baselineInterest={payoffPlan.baselineInterestPaid}
            planInterest={payoffPlan.totalInterestPaid}
            interestSaved={payoffPlan.interestSaved}
          />
        </section>

        <section class="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22] lg:col-span-6">
          <div class="space-y-2">
            <div class="flex items-center gap-2 text-sm font-semibold">
              <CalendarClock class="h-4 w-4 text-slate-500 dark:text-slate-400" />
              <span>Interest &amp; Privacy Assumptions</span>
            </div>
            <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Interest is modeled monthly using{' '}
              <span class="font-num">balance × (annual rate ÷ 12)</span> before
              payments apply, assuming minimums and extra payments are paid once
              per month. Actual bank daily-average compounding, GST on card
              interest, or late fees may vary.
            </p>
            <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              {settings.isDemoMode
                ? 'Demo mode active with sample Indian figures. Switch to a fresh ledger anytime in More.'
                : 'On-device IndexedDB storage only. Encrypted backup export arrives in Release 3 — avoid clearing Safari site data without a backup.'}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
