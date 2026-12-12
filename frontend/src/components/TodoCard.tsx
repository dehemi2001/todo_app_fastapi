import {
  AlertCircle,
  Calendar,
  Check,
  Clock,
  Expand,
  Loader2,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { Todo, TodoPriority, TodoStatus } from '../types';
import { resolveMediaUrl } from '../utils/helpers';

interface TodoCardProps {
  todo: Todo;
  isUpdating: boolean;
  onStatusChange: (todo: Todo, nextStatus: TodoStatus) => void;
  onEdit: (todo: Todo) => void;
  onDelete: (todo: Todo) => void;
  onPreviewImage: (imageUrl: string, title: string) => void;
}

const PRIORITY_META: Record<
  TodoPriority,
  { label: string; accent: string; badge: string }
> = {
  high: {
    label: 'High',
    accent: 'bg-rose-500',
    badge: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
  medium: {
    label: 'Medium',
    accent: 'bg-amber-500',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
  },
  low: {
    label: 'Low',
    accent: 'bg-emerald-500',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
};

const STATUS_META: Record<TodoStatus, { label: string; badge: string }> = {
  pending: {
    label: 'Pending',
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
  },
  in_progress: {
    label: 'In Progress',
    badge: 'bg-sky-50 text-sky-700 ring-sky-200',
  },
  completed: {
    label: 'Completed',
    badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
};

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

export default function TodoCard({
  todo,
  isUpdating,
  onStatusChange,
  onEdit,
  onDelete,
  onPreviewImage,
}: TodoCardProps) {
  const isCompleted = todo.status === 'completed';
  const todayIso = getTodayIsoDate();
  const isOverdue = Boolean(
    todo.due_date && !isCompleted && todo.due_date < todayIso
  );
  const isDueToday = Boolean(
    todo.due_date && !isCompleted && todo.due_date === todayIso
  );

  const priority = PRIORITY_META[todo.priority];
  const imageSrc = resolveMediaUrl(todo.image_url);

  const handleToggleCompleted = () => {
    const nextStatus: TodoStatus = isCompleted ? 'pending' : 'completed';
    onStatusChange(todo, nextStatus);
  };

  return (
    <article
      className={`group relative overflow-hidden rounded-2xl border bg-white p-4 shadow-2xs transition hover:shadow-md ${
        isOverdue
          ? 'border-rose-200/90 hover:border-rose-300'
          : 'border-slate-200/80 hover:border-slate-300'
      }`}
    >
      {/* Subtle Priority Accent Bar */}
      <div
        className={`absolute inset-y-0 left-0 w-1 ${
          isCompleted ? 'bg-emerald-400' : priority.accent
        }`}
      />

      <div className="flex items-start gap-3.5 pl-1.5">
        {/* Quick Complete Checkbox */}
        <button
          type="button"
          disabled={isUpdating}
          onClick={handleToggleCompleted}
          aria-label={isCompleted ? 'Mark task as pending' : 'Mark task as completed'}
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
            isCompleted
              ? 'border-emerald-500 bg-emerald-500 text-white'
              : 'border-slate-300 bg-white text-transparent hover:border-indigo-500'
          } disabled:opacity-50`}
        >
          {isUpdating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
          ) : (
            <Check className="h-3.5 w-3.5 stroke-[3]" />
          )}
        </button>

        {/* Main Content */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3
              className={`text-sm font-semibold leading-snug sm:text-base ${
                isCompleted ? 'text-slate-400 line-through' : 'text-slate-900'
              }`}
            >
              {todo.title}
            </h3>

            {/* Card Actions */}
            <div className="flex shrink-0 items-center gap-1">
              <select
                aria-label="Change task status"
                disabled={isUpdating}
                value={todo.status}
                onChange={(e) => onStatusChange(todo, e.target.value as TodoStatus)}
                className={`rounded-lg px-2 py-1 text-xs font-semibold ring-1 ring-inset transition focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60 ${STATUS_META[todo.status].badge}`}
              >
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>

              <button
                type="button"
                onClick={() => onEdit(todo)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-600"
                aria-label={`Edit ${todo.title}`}
                title="Edit task"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onDelete(todo)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                aria-label={`Delete ${todo.title}`}
                title="Delete task"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>

          {todo.description && (
            <p
              className={`mt-1 line-clamp-2 text-sm leading-relaxed ${
                isCompleted ? 'text-slate-400' : 'text-slate-600'
              }`}
            >
              {todo.description}
            </p>
          )}

          {/* Badges Row */}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center rounded-md px-2 py-0.5 font-semibold ring-1 ring-inset ${priority.badge}`}
            >
              {priority.label}
            </span>

            {todo.category ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200/80 bg-slate-50 px-2 py-0.5 font-medium text-slate-700"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: todo.category.color }}
                />
                {todo.category.name}
              </span>
            ) : (
              <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-500">
                Uncategorized
              </span>
            )}

            {todo.due_date && (
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium ${
                  isOverdue
                    ? 'bg-rose-50 font-semibold text-rose-700 ring-1 ring-inset ring-rose-200'
                    : isDueToday
                      ? 'bg-amber-50 font-semibold text-amber-700 ring-1 ring-inset ring-amber-200'
                      : 'bg-slate-50 text-slate-600 ring-1 ring-inset ring-slate-200/80'
                }`}
              >
                {isOverdue ? (
                  <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                ) : isDueToday ? (
                  <Clock className="h-3.5 w-3.5 text-amber-600" />
                ) : (
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                )}
                {isOverdue
                  ? `Overdue · ${formatDueDate(todo.due_date)}`
                  : isDueToday
                    ? 'Due today'
                    : formatDueDate(todo.due_date)}
              </span>
            )}
          </div>
        </div>

        {/* Optional Attachment Thumbnail */}
        {imageSrc && (
          <button
            type="button"
            onClick={() => onPreviewImage(imageSrc, todo.title)}
            className="group/img relative hidden h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:block"
            title="Click to preview image"
          >
            <img
              src={imageSrc}
              alt={`Attachment for ${todo.title}`}
              className="h-full w-full object-cover transition duration-200 group-hover/img:scale-105"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-slate-900/0 transition group-hover/img:bg-slate-900/35">
              <Expand className="h-4 w-4 text-white opacity-0 transition group-hover/img:opacity-100" />
            </div>
          </button>
        )}
      </div>

      {/* Mobile Image Thumbnail */}
      {imageSrc && (
        <button
          type="button"
          onClick={() => onPreviewImage(imageSrc, todo.title)}
          className="mt-3 block w-full overflow-hidden rounded-xl border border-slate-200 sm:hidden"
        >
          <img
            src={imageSrc}
            alt={`Attachment for ${todo.title}`}
            className="max-h-44 w-full object-cover"
          />
        </button>
      )}
    </article>
  );
}
