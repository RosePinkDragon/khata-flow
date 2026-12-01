import {ShieldCheck, Sparkles, Wallet} from 'lucide-preact';

interface OnboardingViewProps {
  onLoadDemo: () => void;
  onStartFresh: () => void;
  busy: boolean;
}

export function OnboardingView({
  onLoadDemo,
  onStartFresh,
  busy,
}: OnboardingViewProps) {
  return (
    <div class="mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-5 py-10">
      <div class="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-[#131A22] sm:p-8">
        <div class="flex items-center gap-3">
          <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <Wallet class="h-6 w-6" />
          </div>
          <div>
            <h1 class="font-display text-2xl font-bold tracking-tight">
              KhataFlow
            </h1>
            <p class="text-xs text-slate-600 dark:text-slate-400">
              Private Debt &amp; Daily Spend Ledger
            </p>
          </div>
        </div>

        <p class="mt-5 text-base leading-relaxed text-slate-700 dark:text-slate-300">
          Track credit cards, EMIs, and daily UPI or cash expenses in one calm
          place designed for iPhone Safari and Home Screen use.
        </p>

        <div class="mt-6 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0B0F14]">
          <div class="flex items-start gap-3">
            <ShieldCheck class="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <div class="space-y-1 text-sm text-slate-700 dark:text-slate-300">
              <p class="font-medium text-slate-900 dark:text-slate-100">
                100% on-device privacy
              </p>
              <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                No backend servers, no bank logins, and no analytics trackers.
                Your records stay in your browser&apos;s local IndexedDB on this
                device. We never ask for card or account numbers.
              </p>
              <p class="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Calculations and message drafts are educational planning tools,
                not regulated financial or legal advice.
              </p>
            </div>
          </div>
        </div>

        <div class="mt-7 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            disabled={busy}
            onClick={onLoadDemo}
            class="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-emerald-400 disabled:opacity-50"
          >
            <Sparkles class="h-4 w-4" />
            Explore Demo Data
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onStartFresh}
            class="flex min-h-[48px] flex-1 items-center justify-center rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-800 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-emerald-400 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Start Fresh Ledger
          </button>
        </div>
      </div>
    </div>
  );
}
