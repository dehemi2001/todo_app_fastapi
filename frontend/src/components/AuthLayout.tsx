import type { ReactNode } from 'react';
import { CheckCircle2, FolderKanban, Image, ShieldCheck } from 'lucide-react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

const HIGHLIGHTS = [
  {
    icon: FolderKanban,
    title: 'Structured Workspace',
    description: 'Organize tasks with color-coded categories, priorities, and instant SQL-powered filtering.',
  },
  {
    icon: Image,
    title: 'Visual Task Attachments',
    description: 'Attach screenshots, receipts, or study notes directly to tasks with secure media storage.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified & Secure Auth',
    description: 'End-to-end email verification, encrypted passwords, and JWT-protected personal workspaces.',
  },
];

export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: AuthLayoutProps) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-slate-50 lg:grid-cols-12">
      {/* Left Brand Panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-12 text-white lg:col-span-5 lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-96 w-96 rounded-full bg-indigo-600/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-violet-500/20 blur-3xl"
        />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500 text-white shadow-lg shadow-indigo-500/30">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <span className="text-lg font-semibold tracking-tight text-white">
              TaskFlow
            </span>
            <p className="text-xs text-slate-400">PostgreSQL &bull; FastAPI Workspace</p>
          </div>
        </div>

        <div className="relative z-10 my-auto py-10">
          <h2 className="text-3xl font-bold leading-tight tracking-tight text-white">
            Focus on what matters.
            <br />
            <span className="text-indigo-400">Track every milestone.</span>
          </h2>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">
            A fast, cleanly engineered task workspace built on async FastAPI and
            PostgreSQL with live analytics, smart filters, and media attachments.
          </p>

          <div className="mt-8 space-y-4">
            {HIGHLIGHTS.map(({ icon: Icon, title: itemTitle, description }) => (
              <div
                key={itemTitle}
                className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-sm"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-300">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-white">{itemTitle}</h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          &copy; {new Date().getFullYear()} TaskFlow &bull; IT304061 Database Implementation
        </p>
      </aside>

      {/* Right Form Area */}
      <main className="flex flex-col items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-md">
          {/* Mobile brand header */}
          <div className="mb-8 flex items-center justify-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              TaskFlow
            </span>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-7 shadow-sm sm:p-9">
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>
            </div>

            {children}
          </div>

          {footer && (
            <div className="mt-6 text-center text-sm text-slate-600">{footer}</div>
          )}
        </div>
      </main>
    </div>
  );
}
