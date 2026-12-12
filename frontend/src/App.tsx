import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { CheckCircle2, Database, Loader2, XCircle } from 'lucide-react';
import { reportsApi } from './api/reportsApi';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import type { HealthResponse } from './types';
import { API_BASE_URL, extractApiError } from './utils/helpers';

function ScaffoldStatusPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    reportsApi
      .getHealth()
      .then((res) => setHealth(res))
      .catch((err) => setError(extractApiError(err).message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">TaskFlow Frontend Ready</h1>
            <p className="text-xs text-slate-500">React + TypeScript + Vite + Tailwind v4</p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-500">
            Backend Connectivity ({API_BASE_URL})
          </p>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
              Checking FastAPI &amp; PostgreSQL...
            </div>
          ) : health ? (
            <div className="flex items-center gap-2 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              API: {health.status} &bull; PostgreSQL: {health.database} ({health.environment})
            </div>
          ) : (
            <div className="flex items-start gap-2 text-sm text-rose-700">
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <span>{error || 'Unable to connect to backend.'}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="*" element={<ScaffoldStatusPage />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
