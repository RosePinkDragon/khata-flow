import {useState} from 'preact/hooks';
import {formatINR, formatINRCompact, formatMonthYearIN} from '../lib/format';
import type {
  CategorySpendSummary,
  Debt,
  PayoffMonthRow,
} from '../types/finance';

const DEBT_PALETTE = [
  '#34D399',
  '#38BDF8',
  '#FBBF24',
  '#A78BFA',
  '#FB7185',
  '#94A3B8',
];

export function DebtBreakdownChart({debts}: {debts: Debt[]}) {
  const active = debts.filter((d) => d.balance > 0);
  const total = active.reduce((sum, d) => sum + d.balance, 0);

  if (active.length === 0 || total <= 0) {
    return (
      <p class="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
        No active debt balances to chart.
      </p>
    );
  }

  let cursor = 0;
  const segments = active.map((d, idx) => {
    const pct = (d.balance / total) * 100;
    const seg = {
      id: d.id,
      nickname: d.nickname,
      balance: d.balance,
      annualRate: d.annualRate,
      pct,
      x: cursor,
      color: DEBT_PALETTE[idx % DEBT_PALETTE.length],
    };
    cursor += pct;
    return seg;
  });

  return (
    <div class="space-y-4">
      <svg
        viewBox="0 0 100 10"
        class="h-4 w-full overflow-hidden rounded-lg bg-slate-200 dark:bg-slate-800"
        role="img"
        aria-label="Debt breakdown by account"
      >
        {segments.map((s) => (
          <rect
            key={s.id}
            x={s.x}
            y={0}
            width={Math.max(0.8, s.pct)}
            height={10}
            fill={s.color}
          />
        ))}
      </svg>

      <div class="space-y-2.5">
        {segments.map((s) => (
          <div
            key={s.id}
            class="flex items-center justify-between gap-3 text-sm"
          >
            <div class="flex min-w-0 items-center gap-2.5">
              <span
                class="h-2.5 w-2.5 shrink-0 rounded-sm"
                style={{backgroundColor: s.color}}
                aria-hidden="true"
              />
              <span class="truncate font-medium text-slate-800 dark:text-slate-200">
                {s.nickname}
              </span>
              <span class="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                {s.annualRate}% APR
              </span>
            </div>
            <div class="flex shrink-0 items-center gap-2 font-num text-xs">
              <span class="font-semibold text-slate-900 dark:text-slate-100">
                {formatINR(s.balance)}
              </span>
              <span class="w-11 text-right text-slate-500 dark:text-slate-400">
                {s.pct.toFixed(0)}%
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BalanceOverTimeChart({
  schedule,
  initialTotal,
}: {
  schedule: PayoffMonthRow[];
  initialTotal: number;
}) {
  if (schedule.length === 0 || initialTotal <= 0) {
    return (
      <p class="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Add an active debt to see your projected payoff curve.
      </p>
    );
  }

  const width = 360;
  const height = 165;
  const padLeft = 44;
  const padRight = 12;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const planPoints = [
    {monthIndex: 0, dateISO: '', val: initialTotal},
    ...schedule.map((r) => ({
      monthIndex: r.monthIndex,
      dateISO: r.dateISO,
      val: r.endingBalance,
    })),
  ];

  const baselinePoints = [
    {monthIndex: 0, val: initialTotal},
    ...schedule.map((r) => ({
      monthIndex: r.monthIndex,
      val: r.baselineEndingBalance,
    })),
  ];

  const maxY = Math.max(
    initialTotal,
    ...planPoints.map((p) => p.val),
    ...baselinePoints.map((p) => p.val),
    1,
  );
  const maxX = Math.max(1, planPoints.length - 1);

  const toX = (idx: number) => padLeft + (idx / maxX) * plotW;
  const toY = (val: number) => padTop + plotH - (val / maxY) * plotH;

  const planPath = planPoints
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.val).toFixed(1)}`,
    )
    .join(' ');

  const areaPath = `${planPath} L ${toX(planPoints.length - 1).toFixed(1)} ${(
    padTop + plotH
  ).toFixed(1)} L ${toX(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const baselinePath = baselinePoints
    .map(
      (p, i) =>
        `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.val).toFixed(1)}`,
    )
    .join(' ');

  const lastDate = schedule[schedule.length - 1]?.dateISO;
  const midIdx = Math.floor(schedule.length / 2);
  const midDate = schedule[midIdx]?.dateISO;

  return (
    <div class="space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        class="h-44 w-full"
        role="img"
        aria-label="Projected debt balance over time comparing your plan and minimum payments"
      >
        <defs>
          <linearGradient id="kfBalanceFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34D399" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#34D399" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 0.5, 1].map((frac) => {
          const y = padTop + plotH * (1 - frac);
          const labelVal = maxY * frac;
          return (
            <g key={frac}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.1"
                strokeDasharray="3 3"
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                class="fill-slate-500 font-num text-[9px] dark:fill-slate-400"
              >
                {formatINRCompact(labelVal)}
              </text>
            </g>
          );
        })}

        <path
          d={baselinePath}
          fill="none"
          stroke="#94A3B8"
          strokeWidth="1.75"
          strokeDasharray="4 3"
        />
        <path d={areaPath} fill="url(#kfBalanceFill)" />
        <path
          d={planPath}
          fill="none"
          stroke="#34D399"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        <text
          x={padLeft}
          y={height - 6}
          textAnchor="start"
          class="fill-slate-500 text-[9px] dark:fill-slate-400"
        >
          Now
        </text>
        {midDate && (
          <text
            x={padLeft + plotW / 2}
            y={height - 6}
            textAnchor="middle"
            class="fill-slate-500 text-[9px] dark:fill-slate-400"
          >
            {formatMonthYearIN(midDate)}
          </text>
        )}
        {lastDate && (
          <text
            x={width - padRight}
            y={height - 6}
            textAnchor="end"
            class="fill-slate-500 text-[9px] dark:fill-slate-400"
          >
            {formatMonthYearIN(lastDate)}
          </text>
        )}
      </svg>

      <div class="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
        <span class="flex items-center gap-1.5">
          <span class="inline-block h-0.5 w-4 bg-emerald-400" />
          Selected plan
        </span>
        <span class="flex items-center gap-1.5">
          <span class="inline-block h-0.5 w-4 border-t-2 border-dashed border-slate-400" />
          Minimums only
        </span>
      </div>
    </div>
  );
}

export function InterestComparisonChart({
  baselineInterest,
  planInterest,
  interestSaved,
}: {
  baselineInterest: number;
  planInterest: number;
  interestSaved: number;
}) {
  const maxVal = Math.max(baselineInterest, planInterest, 1);
  const basePct = (baselineInterest / maxVal) * 100;
  const planPct = (planInterest / maxVal) * 100;

  if (baselineInterest <= 0 && planInterest <= 0) {
    return (
      <p class="py-4 text-sm text-slate-500 dark:text-slate-400">
        No interest projected on current balances.
      </p>
    );
  }

  return (
    <div class="space-y-3">
      <div>
        <div class="mb-1 flex items-center justify-between text-xs">
          <span class="text-slate-600 dark:text-slate-400">
            Minimums only interest
          </span>
          <span class="font-num font-medium text-slate-800 dark:text-slate-200">
            {formatINR(baselineInterest)}
          </span>
        </div>
        <svg viewBox="0 0 100 6" class="h-3 w-full rounded bg-slate-200 dark:bg-slate-800">
          <rect x={0} y={0} width={basePct} height={6} rx={2} fill="#94A3B8" />
        </svg>
      </div>

      <div>
        <div class="mb-1 flex items-center justify-between text-xs">
          <span class="text-slate-600 dark:text-slate-400">
            Your plan interest
          </span>
          <span class="font-num font-medium text-emerald-600 dark:text-emerald-400">
            {formatINR(planInterest)}
          </span>
        </div>
        <svg viewBox="0 0 100 6" class="h-3 w-full rounded bg-slate-200 dark:bg-slate-800">
          <rect x={0} y={0} width={planPct} height={6} rx={2} fill="#34D399" />
        </svg>
      </div>

      <p class="text-xs text-slate-600 dark:text-slate-400">
        Estimated interest saved:{' '}
        <span class="font-num font-semibold text-emerald-600 dark:text-emerald-400">
          {formatINR(interestSaved)}
        </span>
      </p>
    </div>
  );
}

export function ExpenseTrendChart({
  series,
}: {
  series: Array<{date: string; label: string; amount: number}>;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  if (series.length === 0) return null;

  const maxAmount = Math.max(...series.map((s) => s.amount), 1);
  const allZero = series.every((s) => s.amount === 0);

  if (allZero) {
    return (
      <p class="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Log daily expenses to see your 14-day spending pattern.
      </p>
    );
  }

  const width = 360;
  const height = 128;
  const padX = 8;
  const padTop = 12;
  const padBottom = 22;
  const plotH = height - padTop - padBottom;
  const slotW = (width - padX * 2) / series.length;
  const barW = Math.max(8, slotW * 0.62);

  const activePoint =
    selectedIdx !== null && series[selectedIdx]
      ? series[selectedIdx]
      : series[series.length - 1];

  return (
    <div class="space-y-2">
      <div class="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
        <span>{activePoint.label}</span>
        <span class="font-num font-semibold text-slate-900 dark:text-slate-100">
          {formatINR(activePoint.amount)}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        class="h-32 w-full"
        role="img"
        aria-label="Daily expense trend for the last 14 days"
      >
        {series.map((pt, i) => {
          const barH = pt.amount > 0 ? Math.max(4, (pt.amount / maxAmount) * plotH) : 2;
          const x = padX + i * slotW + (slotW - barW) / 2;
          const y = padTop + plotH - barH;
          const isSelected =
            selectedIdx === i || (selectedIdx === null && i === series.length - 1);

          return (
            <g key={pt.date}>
              <rect
                x={x}
                y={y}
                width={barW}
                height={barH}
                rx={3}
                fill={
                  pt.amount === 0
                    ? '#334155'
                    : isSelected
                      ? '#34D399'
                      : '#38BDF8'
                }
                fillOpacity={pt.amount === 0 ? 0.35 : isSelected ? 1 : 0.72}
                class="cursor-pointer transition-opacity"
                onClick={() => setSelectedIdx(i)}
              />
              {(i === 0 || i === Math.floor(series.length / 2) || i === series.length - 1) && (
                <text
                  x={x + barW / 2}
                  y={height - 5}
                  textAnchor="middle"
                  class="fill-slate-500 text-[9px] dark:fill-slate-400"
                >
                  {pt.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function BudgetSplitChart({
  categories,
}: {
  categories: CategorySpendSummary[];
}) {
  const active = categories.filter((c) => c.spent > 0 || c.monthlyLimit > 0);
  if (active.length === 0) {
    return (
      <p class="py-4 text-sm text-slate-500 dark:text-slate-400">
        No categories configured yet.
      </p>
    );
  }

  return (
    <div class="space-y-3">
      {active.map((cat) => {
        const pct =
          cat.monthlyLimit > 0
            ? Math.min(100, (cat.spent / cat.monthlyLimit) * 100)
            : cat.spent > 0
              ? 100
              : 0;
        const barColor = cat.isOverBudget
          ? '#FB7185'
          : cat.isNearBudget
            ? '#FBBF24'
            : cat.color;

        return (
          <div key={cat.categoryId} class="space-y-1">
            <div class="flex items-center justify-between gap-2 text-xs">
              <span class="truncate font-medium text-slate-800 dark:text-slate-200">
                {cat.name}
              </span>
              <span class="shrink-0 font-num text-slate-600 dark:text-slate-400">
                <span
                  class={
                    cat.isOverBudget
                      ? 'font-semibold text-rose-500 dark:text-rose-400'
                      : 'font-semibold text-slate-900 dark:text-slate-100'
                  }
                >
                  {formatINR(cat.spent)}
                </span>
                {cat.monthlyLimit > 0 ? ` / ${formatINR(cat.monthlyLimit)}` : ''}
              </span>
            </div>
            <svg viewBox="0 0 100 5" class="h-2 w-full rounded bg-slate-200 dark:bg-slate-800">
              <rect
                x={0}
                y={0}
                width={pct}
                height={5}
                rx={2.5}
                fill={barColor}
              />
            </svg>
            {cat.isOverBudget && (
              <p class="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                Over monthly limit by {formatINR(cat.spent - cat.monthlyLimit)}
              </p>
            )}
            {cat.isNearBudget && !cat.isOverBudget && (
              <p class="text-[11px] text-amber-600 dark:text-amber-400">
                {Math.round(cat.utilizationRatio * 100)}% of monthly limit used
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
