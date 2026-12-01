# KhataFlow — Project Notes

## Overview
Private-by-design, offline-first personal finance web application built for users in India on iPhone Safari and Home Screen. Zero backend, zero trackers, Preact + Vite + TypeScript + Tailwind CSS v4 + IndexedDB.

---

## Architecture & File Map
- `index.html`: App entry HTML with iPhone Safari `viewport-fit=cover`, `apple-mobile-web-app-*` meta tags, strict Content-Security-Policy (`connect-src 'self' https://api.anthropic.com`, no inline scripts).
- `src/index.css`: Tailwind v4 configuration with `@custom-variant dark`, Obsidian Emerald & Warm Amber dark-first theme tokens, light mode pair, tabular numerals (`.font-num`), and iPhone safe-area utilities.
- `src/types/finance.ts`: Core TypeScript domain models (`Debt`, `DebtPayment`, `Expense`, `Category`, `AppSettings`, `PayoffPlanResult`, `SafeSpendResult`, `EMIResult`, `FinancialAlert`).
- `src/lib/format.ts`: `en-IN` Rupee formatting (`₹1,24,500`, `₹1.25L`), finite number sanitization, and due-date calendar math.
- `src/lib/calculations.ts`: Pure deterministic financial engine (Avalanche / Snowball / Custom payoff plans, lump-sum simulation, negative-amortization & minimum-shortfall warnings, safe daily spend limit reserving dues + savings, reducing-balance EMI + GST/charges + prepayment savings, expense aggregation).
- `src/lib/drafts.ts`: Calm, non-legalistic lender hardship, payment delay notice, and recovery agent reply templates.
- `src/db/indexedDb.ts`: Versioned IndexedDB wrapper (`khataflow-db`, `CURRENT_SCHEMA_VERSION = 1`) with migration registry, atomic credit-card purchase sync, atomic payment balance update, demo loader, and full wipe.
- `src/data/demoData.ts`: Indian sample ledger (credit card, BNPL with overdue sample, personal loan, education loan, UPI/cash/card expenses).
- `src/components/SvgCharts.tsx`: Pure inline SVG charts (`DebtBreakdownChart`, `BalanceOverTimeChart`, `InterestComparisonChart`, `ExpenseTrendChart`, `BudgetSplitChart`).
- `src/components/BottomSheet.tsx`: Mobile-first `rounded-t-3xl` bottom sheet / desktop dialog with `Escape` handling and safe-area padding.
- `src/components/OnboardingView.tsx`: First-visit privacy notice + Demo / Fresh start screen.
- `src/components/DashboardView.tsx`: Debt-free hero, payoff progress bar, safe daily spend breakdown, alerts, SVG charts, and interest assumptions.
- `src/components/DebtsView.tsx`: Debt CRUD (no card/account numbers), payment recording + history, strategy simulator, schedule table, and lender drafts.
- `src/components/ExpensesView.tsx`: Daily/weekly/monthly views, search & filters, quick-add sheet with credit-card balance sync, recurring entries, and editable categories/limits.
- `src/components/MoreView.tsx`: Monthly income/savings reserve, EMI & prepayment checker, dark/light toggle, privacy/terms notice, data wipe, and release roadmap.
- `tests/calculations.test.ts`: Automated TypeScript unit tests run via `npm test` (`tsx --test`).

---

## Key Decisions
1. **Preact over React**: Switched Vite preset to `@preact/preset-vite` and icons to `lucide-preact` for minimal bundle size on Indian mobile networks.
2. **No Double Counting**: Expenses paid via `credit_card` increase the linked card's `balance` and count toward spend/category limits. Paying a credit card bill creates a `DebtPayment` record that lowers the card's `balance` without creating an `Expense`.
3. **Pure Calculation Core**: All financial math lives outside UI/IndexedDB so every figure is unit-tested and ready for Release 5 AI explanation without letting an LLM perform arithmetic.
4. **IndexedDB Versioned Migrations**: Store operations go through `openDatabase()` with sequential `MIGRATIONS[v]` hooks so Release 3 Web Crypto AES-GCM envelopes can migrate cleanly.

---

## Release Progress
- [x] **Release 1**: Calculations engine + 9 passing TypeScript unit tests (`npm test`).
- [x] **Release 2**: Dashboard, Debts & Payoff Planner, Daily Expenses, EMI & Prepayment Checker, Demo Mode, IndexedDB migrations, Dark-first Obsidian Emerald theme.
- [ ] **Release 3**: Web Crypto PBKDF2 + AES-GCM encryption, passphrase lock & auto-lock, encrypted backup export/import, CSV export with unencrypted warning.
- [ ] **Release 4**: Bills & subscriptions, regular/irregular income, full budget planner, emergency fund, money lent/borrowed, yearly expenses, monthly review, `.ics` reminders.
- [ ] **Release 5**: Optional browser Anthropic AI Coach (`claude-haiku-5-5`, data preview, name hiding), full offline PWA service worker + iOS install prompt, Cloudflare Pages / Netlify deployment guide.
- [ ] **Release 6**: Net worth, SIP/investment tracking, insurance renewals, editable tax deadline/document checklist, UPI/loan/credit safety checklist.

---

## Known Edge Cases & Notes
- `vite-plugin-pwa` and Web Crypto encryption are intentionally deferred to Releases 3 and 5 per the release order.
- Safari private browsing may restrict IndexedDB; `App.tsx` catches and surfaces a clear error state if IndexedDB cannot open.
