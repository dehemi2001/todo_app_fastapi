import { ArrowUpDown, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import type { SortOrder, TodoPriority, TodoSortBy, TodoStatus } from '../types';

interface FilterBarProps {
  searchInput: string;
  statusFilter: TodoStatus | '';
  priorityFilter: TodoPriority | '';
  sortBy: TodoSortBy;
  order: SortOrder;
  hasActiveFilters: boolean;
  onSearchChange: (value: string) => void;
  onStatusChange: (value: TodoStatus | '') => void;
  onPriorityChange: (value: TodoPriority | '') => void;
  onSortChange: (sortBy: TodoSortBy, order: SortOrder) => void;
  onClearFilters: () => void;
}

const SORT_OPTIONS: Array<{
  value: string;
  label: string;
  sortBy: TodoSortBy;
  order: SortOrder;
}> = [
  { value: 'created_at:desc', label: 'Newest first', sortBy: 'created_at', order: 'desc' },
  { value: 'created_at:asc', label: 'Oldest first', sortBy: 'created_at', order: 'asc' },
  { value: 'due_date:asc', label: 'Due date (soonest)', sortBy: 'due_date', order: 'asc' },
  { value: 'due_date:desc', label: 'Due date (latest)', sortBy: 'due_date', order: 'desc' },
  { value: 'priority:desc', label: 'Priority (high → low)', sortBy: 'priority', order: 'desc' },
  { value: 'priority:asc', label: 'Priority (low → high)', sortBy: 'priority', order: 'asc' },
];

export default function FilterBar({
  searchInput,
  statusFilter,
  priorityFilter,
  sortBy,
  order,
  hasActiveFilters,
  onSearchChange,
  onStatusChange,
  onPriorityChange,
  onSortChange,
  onClearFilters,
}: FilterBarProps) {
  const currentSortValue = `${sortBy}:${order}`;

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-2xs">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tasks by title or description..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-9 pl-10 text-sm text-slate-900 placeholder-slate-400 transition focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Dropdown Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex items-center">
            <SlidersHorizontal className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => onStatusChange(e.target.value as TodoStatus | '')}
              className="rounded-xl border border-slate-200 bg-white py-2 pr-8 pl-8 text-xs font-medium text-slate-700 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => onPriorityChange(e.target.value as TodoPriority | '')}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">All priorities</option>
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>

          <div className="relative flex items-center">
            <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
            <select
              aria-label="Sort tasks"
              value={currentSortValue}
              onChange={(e) => {
                const match = SORT_OPTIONS.find((opt) => opt.value === e.target.value);
                if (match) onSortChange(match.sortBy, match.order);
              }}
              className="rounded-xl border border-slate-200 bg-white py-2 pr-8 pl-8 text-xs font-medium text-slate-700 transition focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onClearFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
