import {useCallback, useEffect, useMemo, useState} from 'preact/hooks';
import {
  CreditCard,
  LayoutDashboard,
  Moon,
  Plus,
  Receipt,
  Sliders,
  Sun,
  Wallet,
} from 'lucide-preact';
import {DashboardView} from './components/DashboardView';
import {DebtsView} from './components/DebtsView';
import {ExpensesView} from './components/ExpensesView';
import {MoreView} from './components/MoreView';
import {OnboardingView} from './components/OnboardingView';
import {createDefaultSettings} from './data/demoData';
import {
  deleteCategory,
  deleteDebt,
  deleteExpenseWithCardSync,
  loadAllData,
  loadDemoDatasetIntoDB,
  recordDebtPaymentAndSync,
  saveCategory,
  saveDebt,
  saveDebtOrders,
  saveExpenseWithCardSync,
  saveSettings,
  startFreshLedgerInDB,
  wipeAllDataFromDB,
} from './db/indexedDb';
import {
  aggregateExpenses,
  calculateSafeDailySpend,
  computeDebtPayoffPlan,
  deriveFinancialAlerts,
  getNextDueSummary,
} from './lib/calculations';
import type {
  AppSettings,
  Category,
  Debt,
  DebtPayment,
  Expense,
} from './types/finance';

type ActiveTab = 'dashboard' | 'debts' | 'expenses' | 'more';

export function App() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [debts, setDebts] = useState<Debt[]>([]);
  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() =>
    createDefaultSettings(),
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);
  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);
  const [preselectedDebtId, setPreselectedDebtId] = useState<string | null>(
    null,
  );
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  const refreshFromDB = useCallback(async () => {
    const snap = await loadAllData();
    setDebts(snap.debts);
    setPayments(snap.payments);
    setExpenses(snap.expenses);
    setCategories(snap.categories);
    setSettings(snap.settings);
  }, []);

  useEffect(() => {
    let active = true;
    loadAllData()
      .then((snap) => {
        if (!active) return;
        setDebts(snap.debts);
        setPayments(snap.payments);
        setExpenses(snap.expenses);
        setCategories(snap.categories);
        setSettings(snap.settings);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Could not read local IndexedDB storage.',
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const isDark = settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0B0F14' : '#F8FAFC');
    }
  }, [settings.theme]);

  const now = useMemo(() => new Date(), [debts, expenses, payments, settings]);

  const payoffPlan = useMemo(
    () =>
      computeDebtPayoffPlan(
        debts,
        settings.payoffStrategy,
        settings.extraMonthlyPayment,
        settings.lumpSums,
        debts.map((d) => d.id),
        now,
        settings.monthlyAvailableIncome,
      ),
    [debts, settings, now],
  );

  const aggregation = useMemo(
    () => aggregateExpenses(expenses, categories, now, 14),
    [expenses, categories, now],
  );

  const safeSpend = useMemo(
    () =>
      calculateSafeDailySpend({
        monthlyAvailableIncome: settings.monthlyAvailableIncome,
        monthlyDuesTotal: payoffPlan.monthlyMinimums,
        monthlySavingsTarget: settings.monthlySavingsTarget,
        spentThisMonth: aggregation.monthlySpent,
        currentDate: now,
      }),
    [settings, payoffPlan.monthlyMinimums, aggregation.monthlySpent, now],
  );

  const nextDue = useMemo(() => getNextDueSummary(debts, now), [debts, now]);

  const alerts = useMemo(
    () =>
      deriveFinancialAlerts(debts, payoffPlan, safeSpend, aggregation, now),
    [debts, payoffPlan, safeSpend, aggregation, now],
  );

  const totalPaymentsRecorded = useMemo(
    () => payments.reduce((sum, p) => sum + p.amount, 0),
    [payments],
  );

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    const next = {...settings, ...patch};
    setSettings(next);
    await saveSettings(next);
  };

  const handleLoadDemo = async () => {
    setBusy(true);
    try {
      const snap = await loadDemoDatasetIntoDB();
      setDebts(snap.debts);
      setPayments(snap.payments);
      setExpenses(snap.expenses);
      setCategories(snap.categories);
      setSettings(snap.settings);
      setActiveTab('dashboard');
      showToast('Demo data loaded on-device.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartFresh = async () => {
    setBusy(true);
    try {
      const snap = await startFreshLedgerInDB();
      setDebts(snap.debts);
      setPayments(snap.payments);
      setExpenses(snap.expenses);
      setCategories(snap.categories);
      setSettings(snap.settings);
      setActiveTab('dashboard');
      showToast('Started a fresh private ledger.');
    } finally {
      setBusy(false);
    }
  };

  const handleWipeEverything = async () => {
    setBusy(true);
    try {
      const snap = await wipeAllDataFromDB();
      setDebts(snap.debts);
      setPayments(snap.payments);
      setExpenses(snap.expenses);
      setCategories(snap.categories);
      setSettings(snap.settings);
      setActiveTab('dashboard');
      showToast('All local data erased.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div class="flex min-h-screen items-center justify-center bg-[#0B0F14] text-slate-300">
        <p class="text-sm font-medium">Opening local KhataFlow ledger...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div class="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 text-center">
        <h1 class="font-display text-xl font-bold">Storage Unavailable</h1>
        <p class="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {loadError} Please ensure Safari private browsing restrictions are
          disabled for IndexedDB.
        </p>
      </div>
    );
  }

  if (!settings.onboarded) {
    return (
      <OnboardingView
        onLoadDemo={handleLoadDemo}
        onStartFresh={handleStartFresh}
        busy={busy}
      />
    );
  }

  const navItems: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    {id: 'dashboard', label: 'Home', icon: LayoutDashboard},
    {id: 'debts', label: 'Debts', icon: CreditCard},
    {id: 'expenses', label: 'Spend', icon: Receipt},
    {id: 'more', label: 'More', icon: Sliders},
  ];

  return (
    <div class="min-h-screen bg-[#F8FAFC] text-slate-900 dark:bg-[#0B0F14] dark:text-slate-100">
      {/* Compact Sticky Top Bar */}
      <header class="sticky top-0 z-30 border-b border-slate-200 bg-white/90 pt-safe backdrop-blur-md dark:border-slate-800 dark:bg-[#0B0F14]/90">
        <div class="mx-auto flex h-[52px] max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('dashboard');
            }}
            class="flex items-center gap-2 font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0"
          >
            <Wallet class="h-5 w-5 text-emerald-500" />
            KhataFlow
          </a>

          <nav
            class="hidden items-center gap-6 lg:flex"
            aria-label="Primary navigation"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                class={`min-h-[44px] whitespace-nowrap shrink-0 text-sm font-medium transition-colors ${
                  activeTab === item.id
                    ? 'text-emerald-600 underline decoration-2 underline-offset-8 dark:text-emerald-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                handleUpdateSettings({
                  theme: settings.theme === 'dark' ? 'light' : 'dark',
                })
              }
              aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} mode`}
              class="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              {settings.theme === 'dark' ? (
                <Sun class="h-4 w-4" />
              ) : (
                <Moon class="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('expenses');
                setQuickExpenseOpen(true);
              }}
              class="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              <Plus class="h-4 w-4" />
              Expense
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main class="mx-auto max-w-6xl px-4 py-5 pb-nav-safe sm:px-6 lg:py-8 lg:pb-12">
        {activeTab === 'dashboard' && (
          <DashboardView
            debts={debts}
            payoffPlan={payoffPlan}
            safeSpend={safeSpend}
            alerts={alerts}
            nextDue={nextDue}
            settings={settings}
            totalPaymentsRecorded={totalPaymentsRecorded}
            onNavigate={(tab) => setActiveTab(tab)}
            onOpenQuickExpense={() => {
              setActiveTab('expenses');
              setQuickExpenseOpen(true);
            }}
            onOpenRecordPayment={() => {
              setPreselectedDebtId(null);
              setActiveTab('debts');
              setPaymentSheetOpen(true);
            }}
          />
        )}

        {activeTab === 'debts' && (
          <DebtsView
            debts={debts}
            payments={payments}
            payoffPlan={payoffPlan}
            settings={settings}
            paymentSheetOpen={paymentSheetOpen}
            preselectedDebtId={preselectedDebtId}
            onOpenPaymentSheet={(debtId) => {
              setPreselectedDebtId(debtId ?? null);
              setPaymentSheetOpen(true);
            }}
            onClosePaymentSheet={() => {
              setPaymentSheetOpen(false);
              setPreselectedDebtId(null);
            }}
            onSaveDebt={async (debt) => {
              await saveDebt(debt);
              await refreshFromDB();
              showToast(`Saved ${debt.nickname}.`);
            }}
            onDeleteDebt={async (debtId) => {
              await deleteDebt(debtId);
              await refreshFromDB();
              showToast('Debt removed.');
            }}
            onReorderDebts={async (reordered) => {
              setDebts(reordered);
              await saveDebtOrders(reordered);
            }}
            onRecordPayment={async (params) => {
              const res = await recordDebtPaymentAndSync(params);
              await refreshFromDB();
              if (res) {
                showToast(`Payment saved for ${res.updatedDebt.nickname}.`);
              }
            }}
            onUpdatePlanSettings={handleUpdateSettings}
          />
        )}

        {activeTab === 'expenses' && (
          <ExpensesView
            expenses={expenses}
            categories={categories}
            debts={debts}
            aggregation={aggregation}
            safeSpend={safeSpend}
            quickAddOpen={quickExpenseOpen}
            onOpenQuickAdd={() => setQuickExpenseOpen(true)}
            onCloseQuickAdd={() => setQuickExpenseOpen(false)}
            onSaveExpense={async (next, prev) => {
              await saveExpenseWithCardSync(next, prev);
              await refreshFromDB();
              showToast(prev ? 'Expense updated.' : 'Expense saved.');
            }}
            onDeleteExpense={async (exp) => {
              await deleteExpenseWithCardSync(exp);
              await refreshFromDB();
              showToast('Expense deleted.');
            }}
            onSaveCategory={async (cat) => {
              await saveCategory(cat);
              await refreshFromDB();
              showToast(`Saved category "${cat.name}".`);
            }}
            onDeleteCategory={async (catId) => {
              await deleteCategory(catId);
              await refreshFromDB();
              showToast('Category deleted.');
            }}
          />
        )}

        {activeTab === 'more' && (
          <MoreView
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onLoadDemo={handleLoadDemo}
            onStartFresh={handleStartFresh}
            onWipeEverything={handleWipeEverything}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Natural Thumb Zone) */}
      <nav
        aria-label="Mobile navigation"
        class="fixed right-0 bottom-0 left-0 z-40 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md dark:border-slate-800 dark:bg-[#0B0F14]/95 lg:hidden"
      >
        <div class="grid h-[60px] grid-cols-4 items-center">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                class={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                <Icon class="h-5 w-5" />
                <span class="text-[11px] font-medium tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          class="fixed right-4 bottom-20 z-50 rounded-xl border border-emerald-500/30 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:bg-[#1A232E] lg:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
export default App;
