import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  Loader2,
  Mail,
  Send,
  XCircle,
} from 'lucide-react';
import { authApi } from '../api/authApi';
import AuthLayout from '../components/AuthLayout';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../utils/helpers';

type VerifyStatus = 'verifying' | 'success' | 'error';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() || '';
  const toast = useToast();

  const [verifyStatus, setVerifyStatus] = useState<VerifyStatus>(() =>
    token ? 'verifying' : 'error'
  );
  const [message, setMessage] = useState<string>(() =>
    token ? 'Verifying your email address...' : 'Verification token is missing from this link.'
  );
  const [resendEmail, setResendEmail] = useState('');
  const [isResending, setIsResending] = useState(false);

  // Prevent React 19 StrictMode double-execution from consuming the one-time token twice
  const calledRef = useRef(false);

  useEffect(() => {
    if (!token || calledRef.current) return;
    calledRef.current = true;

    authApi
      .verifyEmail(token)
      .then((res) => {
        setVerifyStatus('success');
        setMessage(res.message);
      })
      .catch((err) => {
        setVerifyStatus('error');
        setMessage(extractApiError(err, 'Verification link is invalid or has expired.').message);
      });
  }, [token]);

  const handleResend = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = resendEmail.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      toast.error('Please enter a valid email address.');
      return;
    }

    setIsResending(true);
    try {
      const res = await authApi.resendVerification({ email: cleaned });
      toast.success(res.message);
      setResendEmail('');
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to resend verification link.').message);
    } finally {
      setIsResending(false);
    }
  };

  return (
    <AuthLayout
      title={
        verifyStatus === 'verifying'
          ? 'Verifying your email'
          : verifyStatus === 'success'
            ? 'Email verified!'
            : 'Verification failed'
      }
      subtitle={
        verifyStatus === 'verifying'
          ? 'Please wait while we confirm your account.'
          : verifyStatus === 'success'
            ? 'Your account is now active and ready to use.'
            : 'This link may have expired or already been used.'
      }
    >
      {verifyStatus === 'verifying' && (
        <div className="flex flex-col items-center py-6 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
          <p className="mt-4 text-sm text-slate-600">{message}</p>
        </div>
      )}

      {verifyStatus === 'success' && (
        <div className="flex flex-col items-center py-2 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <p className="text-sm text-slate-600">{message}</p>
          <Link
            to="/login"
            className="mt-6 flex w-full items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            Continue to Sign In
          </Link>
        </div>
      )}

      {verifyStatus === 'error' && (
        <div className="space-y-6">
          <div className="flex flex-col items-center text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <XCircle className="h-7 w-7" />
            </div>
            <p className="text-sm font-medium text-rose-700">{message}</p>
          </div>

          <form
            onSubmit={handleResend}
            className="rounded-xl border border-slate-200 bg-slate-50 p-4"
            noValidate
          >
            <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Need a fresh verification link?
            </p>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <button
                type="submit"
                disabled={isResending}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {isResending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                Resend
              </button>
            </div>
          </form>

          <Link
            to="/login"
            className="flex w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Back to Sign In
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}
