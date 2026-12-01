import {useMemo, useState} from 'preact/hooks';
import {
  Calculator,
  Moon,
  RotateCcw,
  Shield,
  Sun,
  Trash2,
} from 'lucide-preact';
import {calculateEMI} from '../lib/calculations';
import {clampNonNegative, formatINR} from '../lib/format';
import type {AppSettings} from '../types/finance';
import {BottomSheet} from './BottomSheet';

interface MoreViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onLoadDemo: () => Promise<void>;
  onStartFresh: () => Promise<void>;
  onWipeEverything: () => Promise<void>;
}

export function MoreView({
  settings,
  onUpdateSettings,
  onLoadDemo,
  onStartFresh,
  onWipeEverything,
}: MoreViewProps) {
  const [wipeConfirmOpen, setWipeConfirmOpen] = useState(false);

  // EMI & Prepayment Checker State
  const [principal, setPrincipal] = useState('500000');
  const [rate, setRate] = useState('12.5');
  const [tenure, setTenure] = useState('36');
  const [procFee, setProcFee] = useState('5000');
  const [gstPct, setGstPct] = useState('18');
  const [otherCharges, setOtherCharges] = useState('1000');
  const [extraMonthly, setExtraMonthly] = useState('2500');
  const [lumpSum, setLumpSum] = useState('50000');
  const [lumpMonth, setLumpMonth] = useState('6');

  const emiResult = useMemo(
    () =>
      calculateEMI({
        principal: clampNonNegative(principal, 0),
        annualRate: clampNonNegative(rate, 0),
        tenureMonths: clampNonNegative(tenure, 0),
        processingFeeAmount: clampNonNegative(procFee, 0),
        gstOnFeePercent: clampNonNegative(gstPct, 18),
        otherCharges: clampNonNegative(otherCharges, 0),
        extraMonthlyPrepayment: clampNonNegative(extraMonthly, 0),
        lumpSumPrepayment: clampNonNegative(lumpSum, 0),
        lumpSumMonth: Math.max(1, clampNonNegative(lumpMonth, 1)),
      }),
    [
      principal,
      rate,
      tenure,
      procFee,
      gstPct,
      otherCharges,
      extraMonthly,
      lumpSum,
      lumpMonth,
    ],
  );

  return (
    <div class="space-y-6">
      <div>
        <h1 class="font-display text-2xl font-bold tracking-tight">
          Tools, Privacy &amp; Settings
        </h1>
        <p class="text-xs text-slate-600 dark:text-slate-400">
          Configure monthly income, check loan EMIs, manage demo data, and review
          privacy safeguards.
        </p>
      </div>

      {/* Income, Savings Target & Appearance */}
      <div class="grid gap-4 lg:grid-cols-12">
        <section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22] lg:col-span-7">
          <h2 class="font-display text-base font-semibold">
            Monthly Income &amp; Savings Reserve
          </h2>
          <p class="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
            Powers your Safe Daily Spend Limit and detects when debt minimums
            exceed available cash flow.
          </p>

          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label
                for="income-input"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Monthly Available Income (₹)
              </label>
              <input
                id="income-input"
                type="number"
                min="0"
                inputMode="numeric"
                value={settings.monthlyAvailableIncome}
                onInput={(e) =>
                  onUpdateSettings({
                    monthlyAvailableIncome: clampNonNegative(
                      (e.target as HTMLInputElement).value,
                      0,
                    ),
                  })
                }
                class="font-num mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
            </div>

            <div>
              <label
                for="savings-input"
                class="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Monthly Savings Reserve (₹)
              </label>
              <input
                id="savings-input"
                type="number"
                min="0"
                inputMode="numeric"
                value={settings.monthlySavingsTarget}
                onInput={(e) =>
                  onUpdateSettings({
                    monthlySavingsTarget: clampNonNegative(
                      (e.target as HTMLInputElement).value,
                      0,
                    ),
                  })
                }
                class="font-num mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
            </div>
          </div>
        </section>

        <section class="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22] lg:col-span-5">
          <div>
            <h2 class="font-display text-base font-semibold">Appearance</h2>
            <p class="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Obsidian Emerald dark mode is default for calm evening use.
            </p>
          </div>
          <div class="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({theme: 'dark'})}
              class={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                settings.theme === 'dark'
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Moon class="h-4 w-4" />
              Dark Mode
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({theme: 'light'})}
              class={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                settings.theme === 'light'
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Sun class="h-4 w-4" />
              Light Mode
            </button>
          </div>
        </section>
      </div>

      {/* EMI & Loan Prepayment Checker */}
      <section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22]">
        <div class="mb-4 flex items-center gap-2">
          <Calculator class="h-5 w-5 text-emerald-500" />
          <div>
            <h2 class="font-display text-base font-semibold">
              EMI &amp; Loan Prepayment Checker
            </h2>
            <p class="text-xs text-slate-600 dark:text-slate-400">
              Includes processing fee, GST on fee, other charges, and
              prepayment savings.
            </p>
          </div>
        </div>

        <div class="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
          <div>
            <label for="emi-p" class="block text-xs text-slate-600 dark:text-slate-400">
              Loan Amount (₹)
            </label>
            <input
              id="emi-p"
              type="number"
              min="0"
              value={principal}
              onInput={(e) => setPrincipal((e.target as HTMLInputElement).value)}
              class="font-num mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
            />
          </div>
          <div>
            <label for="emi-r" class="block text-xs text-slate-600 dark:text-slate-400">
              Annual Rate (%)
            </label>
            <input
              id="emi-r"
              type="number"
              min="0"
              step="0.1"
              value={rate}
              onInput={(e) => setRate((e.target as HTMLInputElement).value)}
              class="font-num mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
            />
          </div>
          <div>
            <label for="emi-t" class="block text-xs text-slate-600 dark:text-slate-400">
              Tenure (Months)
            </label>
            <input
              id="emi-t"
              type="number"
              min="1"
              value={tenure}
              onInput={(e) => setTenure((e.target as HTMLInputElement).value)}
              class="font-num mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
            />
          </div>
          <div>
            <label for="emi-fee" class="block text-xs text-slate-600 dark:text-slate-400">
              Processing Fee (₹)
            </label>
            <input
              id="emi-fee"
              type="number"
              min="0"
              value={procFee}
              onInput={(e) => setProcFee((e.target as HTMLInputElement).value)}
              class="font-num mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
            />
          </div>
          <div>
            <label for="emi-gst" class="block text-xs text-slate-600 dark:text-slate-400">
              GST on Fee (%)
            </label>
            <input
              id="emi-gst"
              type="number"
              min="0"
              value={gstPct}
              onInput={(e) => setGstPct((e.target as HTMLInputElement).value)}
              class="font-num mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
            />
          </div>
          <div>
            <label for="emi-other" class="block text-xs text-slate-600 dark:text-slate-400">
              Other Charges (₹)
            </label>
            <input
              id="emi-other"
              type="number"
              min="0"
              value={otherCharges}
              onInput={(e) =>
                setOtherCharges((e.target as HTMLInputElement).value)
              }
              class="font-num mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
            />
          </div>
          <div>
            <label for="emi-extra" class="block text-xs text-slate-600 dark:text-slate-400">
              Extra Monthly Prepay (₹)
            </label>
            <input
              id="emi-extra"
              type="number"
              min="0"
              value={extraMonthly}
              onInput={(e) =>
                setExtraMonthly((e.target as HTMLInputElement).value)
              }
              class="font-num mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
            />
          </div>
          <div>
            <label for="emi-lump" class="block text-xs text-slate-600 dark:text-slate-400">
              Lump Sum at Month {lumpMonth || 1} (₹)
            </label>
            <div class="mt-1 flex gap-1.5">
              <input
                id="emi-lump"
                type="number"
                min="0"
                value={lumpSum}
                onInput={(e) => setLumpSum((e.target as HTMLInputElement).value)}
                class="font-num min-h-[44px] w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
              <input
                type="number"
                min="1"
                aria-label="Lump sum month"
                value={lumpMonth}
                onInput={(e) =>
                  setLumpMonth((e.target as HTMLInputElement).value)
                }
                class="font-num min-h-[44px] w-16 rounded-xl border border-slate-300 bg-slate-50 px-2 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F14]"
              />
            </div>
          </div>
        </div>

        {emiResult.valid ? (
          <div class="mt-4 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-[#0B0F14] sm:grid-cols-4">
            <div>
              <p class="text-slate-500 dark:text-slate-400">Monthly EMI</p>
              <p class="font-num mt-0.5 text-base font-bold">
                {formatINR(emiResult.monthlyEMI)}
              </p>
            </div>
            <div>
              <p class="text-slate-500 dark:text-slate-400">
                Total Charges + GST
              </p>
              <p class="font-num mt-0.5 text-base font-semibold">
                {formatINR(emiResult.totalCharges)}
              </p>
            </div>
            <div>
              <p class="text-slate-500 dark:text-slate-400">
                Effective Total Cost
              </p>
              <p class="font-num mt-0.5 text-base font-semibold">
                {formatINR(emiResult.effectiveTotalCost)}
              </p>
            </div>
            <div>
              <p class="text-slate-500 dark:text-slate-400">
                Prepayment Saves
              </p>
              <p class="font-num mt-0.5 text-base font-semibold text-emerald-600 dark:text-emerald-400">
                {formatINR(emiResult.prepaymentInterestSaved)} ·{' '}
                {emiResult.prepaymentMonthsSaved} mo
              </p>
            </div>
          </div>
        ) : (
          <p class="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Enter a loan amount and tenure greater than 0 to compute EMI.
          </p>
        )}
      </section>

      {/* Data Controls & Privacy Notice */}
      <div class="grid gap-4 lg:grid-cols-12">
        <section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22] lg:col-span-6">
          <div class="flex items-center gap-2">
            <Shield class="h-5 w-5 text-emerald-500" />
            <h2 class="font-display text-base font-semibold">
              Privacy, Terms &amp; Disclaimer
            </h2>
          </div>
          <ul class="mt-3 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <li>
              <strong class="text-slate-900 dark:text-slate-200">
                Local-only storage:
              </strong>{' '}
              Everything is saved in your browser&apos;s IndexedDB on this
              device. There is no server database, telemetry, or analytics.
            </li>
            <li>
              <strong class="text-slate-900 dark:text-slate-200">
                No sensitive identifiers:
              </strong>{' '}
              Never enter bank account numbers, full card numbers, CVVs, or UPI
              PINs. Use nicknames only.
            </li>
            <li>
              <strong class="text-slate-900 dark:text-slate-200">
                Not financial or legal advice:
              </strong>{' '}
              Payoff projections, safe spending limits, and lender templates are
              personal planning aids only. Verify figures against lender
              statements.
            </li>
          </ul>
        </section>

        <section class="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22] lg:col-span-6">
          <div>
            <h2 class="font-display text-base font-semibold">
              Ledger Data Controls
            </h2>
            <p class="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              {settings.isDemoMode
                ? 'Currently viewing Demo Data with Indian sample accounts.'
                : 'Currently using your personal on-device ledger.'}
            </p>
          </div>

          <div class="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={onLoadDemo}
              class="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <RotateCcw class="h-4 w-4" />
              Load Demo Data
            </button>
            <button
              type="button"
              onClick={onStartFresh}
              class="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              Start Fresh Empty Ledger
            </button>
            <button
              type="button"
              onClick={() => setWipeConfirmOpen(true)}
              class="flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-500/20 dark:text-rose-400"
            >
              <Trash2 class="h-4 w-4" />
              Delete Everything
            </button>
          </div>
        </section>
      </div>

      {/* Release Roadmap Status */}
      <section class="rounded-3xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#131A22]">
        <h2 class="font-display text-base font-semibold">
          KhataFlow Release Roadmap
        </h2>
        <div class="mt-3 grid gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-3">
          <div class="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3">
            <p class="font-semibold text-emerald-700 dark:text-emerald-300">
              Release 1 · Active
            </p>
            <p class="mt-0.5 text-slate-700 dark:text-slate-300">
              Verified Indian formatting, payoff strategies, negative
              amortization guards, safe daily spend, EMI checker, and unit tests.
            </p>
          </div>
          <div class="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3">
            <p class="font-semibold text-emerald-700 dark:text-emerald-300">
              Release 2 · Active
            </p>
            <p class="mt-0.5 text-slate-700 dark:text-slate-300">
              Dashboard, Debts &amp; Payment History, Daily Expenses with
              anti-double-count card sync, inline SVG charts, and IndexedDB
              migrations.
            </p>
          </div>
          <div class="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
            <p class="font-semibold">Release 3 · Next</p>
            <p class="mt-0.5 text-slate-600 dark:text-slate-400">
              Web Crypto PBKDF2 + AES-GCM encryption, auto-lock passphrase,
              encrypted backup export/import, and CSV export.
            </p>
          </div>
          <div class="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
            <p class="font-semibold">Release 4 · Queued</p>
            <p class="mt-0.5 text-slate-600 dark:text-slate-400">
              Bills &amp; subscriptions, income tracking, full budget planner,
              emergency fund, money lent/borrowed, monthly review, and .ics
              reminders.
            </p>
          </div>
          <div class="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
            <p class="font-semibold">Release 5 · Queued</p>
            <p class="mt-0.5 text-slate-600 dark:text-slate-400">
              Optional user-key Anthropic AI Coach (English/Hinglish), offline
              PWA service worker + iOS install prompt, and Cloudflare/Netlify
              deployment guide.
            </p>
          </div>
          <div class="rounded-2xl border border-slate-200 p-3 dark:border-slate-800">
            <p class="font-semibold">Release 6 · Queued</p>
            <p class="mt-0.5 text-slate-600 dark:text-slate-400">
              Net worth, SIP &amp; investments, insurance renewals, editable tax
              checklist with sources, and UPI/loan/credit safety checklist.
            </p>
          </div>
        </div>
      </section>

      {/* Delete Everything Confirmation */}
      <BottomSheet
        open={wipeConfirmOpen}
        onClose={() => setWipeConfirmOpen(false)}
        title="Delete Everything on This Device?"
        subtitle="Permanently erases all debts, payments, expenses, and settings from IndexedDB."
      >
        <div class="space-y-4">
          <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            This action cannot be undone. You will return to the welcome screen
            with a clean device state.
          </p>
          <div class="flex gap-3">
            <button
              type="button"
              onClick={() => setWipeConfirmOpen(false)}
              class="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                await onWipeEverything();
                setWipeConfirmOpen(false);
              }}
              class="min-h-[44px] flex-1 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500"
            >
              Erase All Data
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
