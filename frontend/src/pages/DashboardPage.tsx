import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { reportsApi } from '../api/reportsApi';
import Navbar from '../components/Navbar';
import ProfileModal from '../components/ProfileModal';
import SummaryReport from '../components/SummaryReport';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { SummaryReport as SummaryReportData } from '../types';
import { extractApiError } from '../utils/helpers';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [report, setReport] = useState<SummaryReportData | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(true);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const fetchSummary = useCallback(async () => {
    setIsLoadingReport(true);
    try {
      const data = await reportsApi.getSummary();
      setReport(data);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to load summary report.').message);
    } finally {
      setIsLoadingReport(false);
    }
  }, [toast]);

  useEffect(() => {
    void fetchSummary();
  }, [fetchSummary]);

  const firstName = user?.full_name.split(' ')[0] || 'there';
  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar onOpenProfile={() => setIsProfileOpen(true)} />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 lg:px-8">
        {/* Greeting Header */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              {todayLabel}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {getGreeting()}, {firstName}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => void fetchSummary()}
            disabled={isLoadingReport}
            className="inline-flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 ${isLoadingReport ? 'animate-spin text-indigo-600' : ''}`}
            />
            Refresh summary
          </button>
        </div>

        {/* Live PostgreSQL Summary Report */}
        <SummaryReport report={report} isLoading={isLoadingReport} />

        {/* Placeholder for Commit 16 workspace */}
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white/70 p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">
            Categories, Search/Filter Bar &amp; Todo CRUD Workspace
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Arriving in Commit 16 — test your Navbar, Profile Settings Modal (avatar
            upload/remove, display name, change password), and live PostgreSQL Summary
            Report above first!
          </p>
        </section>
      </main>

      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
      />
    </div>
  );
}
