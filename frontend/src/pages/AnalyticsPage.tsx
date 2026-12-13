import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { reportsApi } from '../api/reportsApi';
import { todosApi } from '../api/todosApi';
import Navbar from '../components/Navbar';
import SummaryReport from '../components/SummaryReport';
import { useToast } from '../context/ToastContext';
import type { SummaryReport as SummaryReportData, Todo } from '../types';
import { extractApiError } from '../utils/helpers';

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDueDate(isoDate: string): string {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function AnalyticsPage() {
  const toast = useToast();
  const navigate = useNavigate();

  const [report, setReport] = useState<SummaryReportData | null>(null);
  const [overdueTodos, setOverdueTodos] = useState<Todo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [completingId, setCompletingId] = useState<number | null>(null);

  const fetchAnalytics = useCallback(async () => {
    setIsLoading(true);
    try {
      const [summaryData, allTodos] = await Promise.all([
        reportsApi.getSummary(),
        todosApi.list({ sort_by: 'due_date', order: 'asc' }),
      ]);
      setReport(summaryData);

      const todayIso = getTodayIsoDate();
      setOverdueTodos(
        allTodos.filter(
          (t) => t.due_date && t.status !== 'completed' && t.due_date < todayIso
        )
      );
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to load analytics data.').message);
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void fetchAnalytics();
  }, [fetchAnalytics]);

  const handleCompleteOverdue = async (todo: Todo) => {
    setCompletingId(todo.id);
    try {
      await todosApi.update(todo.id, { status: 'completed' });
      toast.success(`Completed "${todo.title}".`);
      await fetchAnalytics();
    } catch (err) {
      toast.error(extractApiError(err, 'Could not complete task.').message);
    } finally {
      setCompletingId(null);
    }
  };

  const handleSelectCategory = (
    categoryId: number | null,
    uncategorized?: boolean
  ) => {
    if (uncategorized) {
      navigate('/?uncategorized=true');
    } else if (categoryId !== null) {
      navigate(`/?category=${categoryId}`);
    } else {
      navigate('/');
    }
  };

  const completionPct =
    report && report.total_todos > 0
      ? Math.round((report.completed_count / report.total_todos) * 100)
      : 0;

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <Navbar />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              PostgreSQL Reporting
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Workspace Analytics
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Real-time task distribution, completion progress by category, and overdue
              deadlines.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchAnalytics()}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin text-indigo-600' : ''}`}
              />
              Refresh
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              View Tasks
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Overall Completion Banner */}
        {report && (
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Overall Completion Rate
                </h2>
                <p className="text-xs text-slate-500">
                  {report.completed_count} of {report.total_todos} tasks completed across
                  your workspace
                </p>
              </div>
              <span className="text-2xl font-bold tracking-tight text-indigo-600">
                {completionPct}%
              </span>
            </div>
            <div className="mt-3.5 h-3 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </section>
        )}

        {/* Full KPI + Category Progress + Priority Distribution */}
        <SummaryReport
          report={report}
          isLoading={isLoading}
          onSelectCategory={handleSelectCategory}
        />

        {/* Overdue Tasks Spotlight */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                  overdueTodos.length > 0
                    ? 'bg-rose-50 text-rose-600'
                    : 'bg-emerald-50 text-emerald-600'
                }`}
              >
                {overdueTodos.length > 0 ? (
                  <AlertTriangle className="h-4 w-4" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Overdue Tasks Spotlight
                </h2>
                <p className="text-xs text-slate-500">
                  {overdueTodos.length > 0
                    ? `${overdueTodos.length} unfinished ${
                        overdueTodos.length === 1 ? 'task' : 'tasks'
                      } past due date`
                    : 'Great job — no overdue tasks right now!'}
                </p>
              </div>
            </div>
          </div>

          {overdueTodos.length > 0 && (
            <div className="divide-y divide-slate-100 rounded-xl border border-rose-100 bg-rose-50/30">
              {overdueTodos.map((todo) => (
                <div
                  key={todo.id}
                  className="flex flex-col justify-between gap-3 p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">
                      {todo.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 font-semibold text-rose-700">
                        <Calendar className="h-3.5 w-3.5" />
                        Due {todo.due_date ? formatDueDate(todo.due_date) : ''}
                      </span>
                      {todo.category && (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-white px-2 py-0.5 font-medium text-slate-600 ring-1 ring-slate-200">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: todo.category.color }}
                          />
                          {todo.category.name}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={completingId === todo.id}
                    onClick={() => void handleCompleteOverdue(todo)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {completingId === todo.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    Mark completed
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
