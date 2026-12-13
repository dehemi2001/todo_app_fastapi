import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { authApi } from '../api/authApi';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../utils/helpers';

type ConfirmStatus = 'verifying' | 'success' | 'error';

export default function VerifyEmailChangePage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() || '';
  const { isAuthenticated, refreshUser } = useAuth();

  const [status, setStatus] = useState<ConfirmStatus>(() =>
    token ? 'verifying' : 'error'
  );
  const [message, setMessage] = useState<string>(() =>
    token
      ? 'Confirming your new email address...'
      : 'Email change token is missing from this link.'
  );

  // Prevent React 19 StrictMode double-execution from consuming the one-time token twice
  const calledRef = useRef(false);

  useEffect(() => {
    if (!token || calledRef.current) return;
    calledRef.current = true;

    authApi
      .confirmEmailChange(token)
      .then(async (res) => {
        setStatus('success');
        setMessage(res.message);
        if (isAuthenticated) {
          await refreshUser();
        }
      })
      .catch((err) => {
        setStatus('error');
        setMessage(
          extractApiError(
            err,
            'This email change link is invalid or has expired.'
          ).message
        );
      });
  }, [token, isAuthenticated, refreshUser]);

  return (
    <AuthLayout
      title={
        status === 'verifying'
          ? 'Confirming email change'
          : status === 'success'
            ? 'Email updated!'
            : 'Confirmation failed'
      }
      subtitle={
        status === 'verifying'
          ? 'Please wait while we verify your new email address.'
          : status === 'success'
            ? 'Your account now uses your new verified email address.'
            : 'This confirmation link may have expired or already been used.'
      }
    >
      {status === 'verifying' && (
        <div className="flex flex-col items-center py-6 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
          <p className="mt-4 text-sm text-slate-600">{message}</p>
        </div>
      )}

      {status === 'success' && (
        <div className="flex flex-col items-center py-2 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <p className="text-sm text-slate-600">{message}</p>
          <Link
            to={isAuthenticated ? '/' : '/login'}
            className="mt-6 flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            {isAuthenticated ? 'Back to Workspace' : 'Continue to Sign In'}
          </Link>
        </div>
      )}

      {status === 'error' && (
        <div className="flex flex-col items-center py-2 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <XCircle className="h-7 w-7" />
          </div>
          <p className="text-sm font-medium text-rose-700">{message}</p>
          <p className="mt-2 text-xs text-slate-500">
            You can request a fresh email change link anytime from Account Settings.
          </p>
          <Link
            to={isAuthenticated ? '/' : '/login'}
            className="mt-6 flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            {isAuthenticated ? 'Return to Workspace' : 'Back to Sign In'}
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}
