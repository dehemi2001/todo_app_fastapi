import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Clock,
  Flag,
  Layers,
  ListTodo,
} from 'lucide-react';
import type { SummaryReport as SummaryReportData } from '../types';

interface SummaryReportProps {
  report: SummaryReportData | null;
  isLoading: boolean;
  onSelectCategory?: (categoryId: number | null, uncategorized?: boolean) => void;
}

const PRIORITY_STYLES = {
  high: {
    label: 'High Priority',
    bar: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
  medium: {
    label: 'Medium Priority',
    bar: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
  },
  low: {
    label: 'Low Priority',
    bar: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
} as const;

export default function SummaryReport({
  report,
  isLoading,
  onSelectCategory,
}: SummaryReportProps) {
  if (isLoading && !report) {
    return (
      <section className="space-y-4">
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={idx}
              className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
            >
              <div className="h-3 w-20 rounded bg-slate-200" />
              <div className="mt-4 h-7 w-12 rounded bg-slate-200" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-8" />
          <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4" />
        </div>
      </section>
    );
  }

  if (!report) return null;

  const completionPct =
    report.total_todos > 0
      ? Math.round((report.completed_count / report.total_todos) * 100)
      : 0;

  const kpiCards = [
    {
      label: 'Total Tasks',
      value: report.total_todos,
      icon: ListTodo,
      iconBg: 'bg-indigo-50 text-indigo-600',
      border: 'border-slate-200/80',
      subtext: `${completionPct}% completed`,
    },
    {
      label: 'Pending',
      value: report.pending_count,
      icon: Clock,
      iconBg: 'bg-amber-50 text-amber-600',
      border: 'border-slate-200/80',
      subtext: 'Waiting to start',
    },
    {
      label: 'In Progress',
      value: report.in_progress_count,
      icon: Layers,
      iconBg: 'bg-sky-50 text-sky-600',
      border: 'border-slate-200/80',
      subtext: 'Active work',
    },
    {
      label: 'Completed',
      value: report.completed_count,
      icon: CheckCircle2,
      iconBg: 'bg-emerald-50 text-emerald-600',
      border: 'border-slate-200/80',
      subtext: 'Finished tasks',
    },
    {
      label: 'Overdue',
      value: report.overdue_count,
      icon: AlertTriangle,
      iconBg:
        report.overdue_count > 0
          ? 'bg-rose-100 text-rose-600'
          : 'bg-slate-100 text-slate-500',
      border:
        report.overdue_count > 0
          ? 'border-rose-200 bg-rose-50/40'
          : 'border-slate-200/80',
      subtext: report.overdue_count > 0 ? 'Needs attention' : 'All on track',
    },
  ];

  return (
    <section aria-label="Task summary report" className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        {kpiCards.map(({ label, value, icon: Icon, iconBg, border, subtext }) => (
          <div
            key={label}
            className={`rounded-2xl border bg-white p-4 shadow-2xs transition hover:shadow-sm ${border}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {label}
              </span>
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-xl ${iconBg}`}
              >
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              {value}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">{subtext}</p>
          </div>
        ))}
      </div>

      {/* Category & Priority Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Category Progress */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Progress by Category
              </h2>
            </div>
            <span className="text-xs text-slate-400">
              PostgreSQL GROUP BY aggregation
            </span>
          </div>

          {report.by_category.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">
              No categories or tasks yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {report.by_category.map((item) => {
                const pct =
                  item.total > 0 ? Math.round((item.completed / item.total) * 100) : 0;
                const isClickable = Boolean(onSelectCategory);

                return (
                  <button
                    key={item.category_id ?? 'uncategorized'}
                    type="button"
                    disabled={!isClickable}
                    onClick={() =>
                      onSelectCategory?.(
                        item.category_id,
                        item.category_id === null
                      )
                    }
                    className={`rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-left transition ${
                      isClickable
                        ? 'hover:border-indigo-200 hover:bg-indigo-50/30'
                        : 'cursor-default'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate font-medium text-slate-800">
                          {item.category_name}
                        </span>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-slate-600">
                        {item.completed}/{item.total}
                        <span className="ml-1 font-normal text-slate-400">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Priority Distribution */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs lg:col-span-4">
          <div className="mb-4 flex items-center gap-2">
            <Flag className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              Tasks by Priority
            </h2>
          </div>

          <div className="space-y-3.5">
            {report.by_priority.map((item) => {
              const style = PRIORITY_STYLES[item.priority];
              const share =
                report.total_todos > 0
                  ? Math.round((item.count / report.total_todos) * 100)
                  : 0;

              return (
                <div key={item.priority}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 font-semibold ring-1 ring-inset ${style.badge}`}
                    >
                      {style.label}
                    </span>
                    <span className="font-semibold text-slate-700">
                      {item.count}{' '}
                      <span className="font-normal text-slate-400">({share}%)</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${style.bar}`}
                      style={{ width: `${share}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
