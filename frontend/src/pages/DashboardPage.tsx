import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CheckSquare,
  Clock,
  Layers,
  ListTodo,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import { categoriesApi } from '../api/categoriesApi';
import { reportsApi } from '../api/reportsApi';
import { todosApi } from '../api/todosApi';
import CategoryManager from '../components/CategoryManager';
import ConfirmModal from '../components/ConfirmModal';
import FilterBar from '../components/FilterBar';
import Navbar from '../components/Navbar';
import TodoCard from '../components/TodoCard';
import TodoModal from '../components/TodoModal';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type {
  Category,
  SortOrder,
  SummaryReport as SummaryReportData,
  Todo,
  TodoPriority,
  TodoSortBy,
  TodoStatus,
} from '../types';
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
  const [searchParams, setSearchParams] = useSearchParams();

  // Initialize category filter from deep-link query params (e.g. from /analytics)
  const initialCategoryParam = searchParams.get('category');
  const parsedInitialCategory =
    initialCategoryParam && /^\d+$/.test(initialCategoryParam)
      ? Number(initialCategoryParam)
      : null;
  const initialUncategorized =
    !parsedInitialCategory && searchParams.get('uncategorized') === 'true';

  // Core data
  const [todos, setTodos] = useState<Todo[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [report, setReport] = useState<SummaryReportData | null>(null);

  // Loading states
  const [isLoadingTodos, setIsLoadingTodos] = useState(true);
  const [isLoadingReport, setIsLoadingReport] = useState(true);
  const [updatingTodoId, setUpdatingTodoId] = useState<number | null>(null);

  // Filters & sorting
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<TodoStatus | ''>('');
  const [priorityFilter, setPriorityFilter] = useState<TodoPriority | ''>('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    parsedInitialCategory
  );
  const [uncategorizedOnly, setUncategorizedOnly] = useState<boolean>(
    initialUncategorized
  );
  const [sortBy, setSortBy] = useState<TodoSortBy>('created_at');
  const [order, setOrder] = useState<SortOrder>('desc');

  // UI modals
  const [isTodoModalOpen, setIsTodoModalOpen] = useState(false);
  const [editingTodo, setEditingTodo] = useState<Todo | null>(null);

  // Delete confirmation targets
  const [todoToDelete, setTodoToDelete] = useState<Todo | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<Category | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Image lightbox state
  const [lightboxImage, setLightboxImage] = useState<{
    url: string;
    title: string;
  } | null>(null);

  // Sync URL query params cleanly if navigated from /analytics
  useEffect(() => {
    const catParam = searchParams.get('category');
    const uncatParam = searchParams.get('uncategorized');
    if (catParam && /^\d+$/.test(catParam)) {
      setSelectedCategoryId(Number(catParam));
      setUncategorizedOnly(false);
      setSearchParams({}, { replace: true });
    } else if (uncatParam === 'true') {
      setSelectedCategoryId(null);
      setUncategorizedOnly(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Debounce search input by 300ms
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Close lightbox on Escape
  useEffect(() => {
    if (!lightboxImage) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxImage]);

  const fetchCategories = useCallback(async () => {
    try {
      const data = await categoriesApi.list();
      setCategories(data);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to load categories.').message);
    }
  }, [toast]);

  const fetchSummary = useCallback(async () => {
    setIsLoadingReport(true);
    try {
      const data = await reportsApi.getSummary();
      setReport(data);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to load summary stats.').message);
    } finally {
      setIsLoadingReport(false);
    }
  }, [toast]);

  const fetchTodos = useCallback(async () => {
    setIsLoadingTodos(true);
    try {
      const data = await todosApi.list({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        category_id: selectedCategoryId,
        uncategorized: uncategorizedOnly,
        sort_by: sortBy,
        order,
      });
      setTodos(data);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to load tasks.').message);
    } finally {
      setIsLoadingTodos(false);
    }
  }, [
    debouncedSearch,
    statusFilter,
    priorityFilter,
    selectedCategoryId,
    uncategorizedOnly,
    sortBy,
    order,
    toast,
  ]);

  useEffect(() => {
    void fetchCategories();
    void fetchSummary();
  }, [fetchCategories, fetchSummary]);

  useEffect(() => {
    void fetchTodos();
  }, [fetchTodos]);

  const refreshAll = useCallback(async () => {
    await Promise.all([fetchTodos(), fetchSummary(), fetchCategories()]);
  }, [fetchTodos, fetchSummary, fetchCategories]);

  const handleStatusChange = async (todo: Todo, nextStatus: TodoStatus) => {
    if (todo.status === nextStatus) return;
    setUpdatingTodoId(todo.id);
    try {
      await todosApi.update(todo.id, { status: nextStatus });
      toast.success(
        nextStatus === 'completed'
          ? `Marked "${todo.title}" as completed.`
          : `Updated status to ${nextStatus.replace('_', ' ')}.`
      );
      await Promise.all([fetchTodos(), fetchSummary()]);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to update task status.').message);
    } finally {
      setUpdatingTodoId(null);
    }
  };

  const handleConfirmDeleteTodo = async () => {
    if (!todoToDelete) return;
    setIsDeleting(true);
    try {
      await todosApi.remove(todoToDelete.id);
      toast.success(`Deleted "${todoToDelete.title}".`);
      setTodoToDelete(null);
      await Promise.all([fetchTodos(), fetchSummary()]);
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete task.').message);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmDeleteCategory = async () => {
    if (!categoryToDelete) return;
    setIsDeleting(true);
    try {
      await categoriesApi.remove(categoryToDelete.id);
      toast.success(`Deleted category "${categoryToDelete.name}".`);
      if (selectedCategoryId === categoryToDelete.id) {
        setSelectedCategoryId(null);
      }
      setCategoryToDelete(null);
      await refreshAll();
    } catch (err) {
      toast.error(extractApiError(err, 'Failed to delete category.').message);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('');
    setPriorityFilter('');
    setSelectedCategoryId(null);
    setUncategorizedOnly(false);
    setSortBy('created_at');
    setOrder('desc');
  };

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      statusFilter ||
      priorityFilter ||
      selectedCategoryId !== null ||
      uncategorizedOnly ||
      sortBy !== 'created_at' ||
      order !== 'desc'
  );

  const activeHeading = uncategorizedOnly
    ? 'Uncategorized Tasks'
    : selectedCategoryId !== null
      ? categories.find((c) => c.id === selectedCategoryId)?.name || 'Category Tasks'
      : 'All Tasks';

  const firstName = user?.full_name.split(' ')[0] || 'there';
  const todayLabel = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const openCreateTodoModal = () => {
    setEditingTodo(null);
    setIsTodoModalOpen(true);
  };

  const openEditTodoModal = (todo: Todo) => {
    setEditingTodo(todo);
    setIsTodoModalOpen(true);
  };

  const quickStats: Array<{
    label: string;
    value: number;
    icon: typeof ListTodo;
    color: string;
    active: boolean;
    onClick: () => void;
  }> = report
    ? [
        {
          label: 'Total',
          value: report.total_todos,
          icon: ListTodo,
          color: 'text-indigo-600 bg-indigo-50',
          active: statusFilter === '',
          onClick: () => setStatusFilter(''),
        },
        {
          label: 'Pending',
          value: report.pending_count,
          icon: Clock,
          color: 'text-amber-600 bg-amber-50',
          active: statusFilter === 'pending',
          onClick: () =>
            setStatusFilter((prev) => (prev === 'pending' ? '' : 'pending')),
        },
        {
          label: 'In Progress',
          value: report.in_progress_count,
          icon: Layers,
          color: 'text-sky-600 bg-sky-50',
          active: statusFilter === 'in_progress',
          onClick: () =>
            setStatusFilter((prev) => (prev === 'in_progress' ? '' : 'in_progress')),
        },
        {
          label: 'Completed',
          value: report.completed_count,
          icon: CheckCircle2,
          color: 'text-emerald-600 bg-emerald-50',
          active: statusFilter === 'completed',
          onClick: () =>
            setStatusFilter((prev) => (prev === 'completed' ? '' : 'completed')),
        },
      ]
    : [];

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <Navbar onNewTodo={openCreateTodoModal} />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {/* Compact Header */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              {todayLabel}
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
              {getGreeting()}, {firstName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/analytics"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:text-indigo-600"
            >
              <BarChart3 className="h-3.5 w-3.5 text-indigo-600" />
              Full Analytics
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => void refreshAll()}
              disabled={isLoadingReport || isLoadingTodos}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  isLoadingReport || isLoadingTodos ? 'animate-spin text-indigo-600' : ''
                }`}
              />
              Refresh
            </button>
          </div>
        </div>

        {/* Sleek Interactive Quick-Stat Strip (keeps Tasks above the fold!) */}
        {report && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {quickStats.map(({ label, value, icon: Icon, color, active, onClick }) => (
              <button
                key={label}
                type="button"
                onClick={onClick}
                className={`flex items-center justify-between rounded-xl border bg-white px-3.5 py-2.5 text-left transition ${
                  active
                    ? 'border-indigo-300 ring-2 ring-indigo-500/15'
                    : 'border-slate-200/80 hover:border-slate-300'
                }`}
              >
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {label}
                  </p>
                  <p className="text-lg font-bold text-slate-900">{value}</p>
                </div>
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-lg ${color}`}
                >
                  <Icon className="h-4 w-4" />
                </div>
              </button>
            ))}

            <Link
              to="/analytics"
              className={`col-span-2 flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition sm:col-span-1 ${
                report.overdue_count > 0
                  ? 'border-rose-200 bg-rose-50/50 hover:border-rose-300'
                  : 'border-slate-200/80 bg-white hover:border-slate-300'
              }`}
            >
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Overdue
                </p>
                <p
                  className={`text-lg font-bold ${
                    report.overdue_count > 0 ? 'text-rose-700' : 'text-slate-900'
                  }`}
                >
                  {report.overdue_count}
                </p>
              </div>
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                  report.overdue_count > 0
                    ? 'bg-rose-100 text-rose-600'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                <AlertTriangle className="h-4 w-4" />
              </div>
            </Link>
          </div>
        )}

        {/* Workspace Grid: Categories Sidebar + Todos Main Column */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div className="lg:sticky lg:top-22 lg:col-span-3">
            <CategoryManager
              categories={categories}
              report={report}
              selectedCategoryId={selectedCategoryId}
              uncategorizedOnly={uncategorizedOnly}
              onSelectAll={() => {
                setSelectedCategoryId(null);
                setUncategorizedOnly(false);
              }}
              onSelectCategory={(catId) => {
                setSelectedCategoryId(catId);
                setUncategorizedOnly(false);
              }}
              onSelectUncategorized={() => {
                setSelectedCategoryId(null);
                setUncategorizedOnly(true);
              }}
              onRequestDelete={(cat) => setCategoryToDelete(cat)}
              onCategoriesChanged={refreshAll}
            />
          </div>

          <section className="space-y-4 lg:col-span-9">
            <FilterBar
              searchInput={searchInput}
              statusFilter={statusFilter}
              priorityFilter={priorityFilter}
              sortBy={sortBy}
              order={order}
              hasActiveFilters={hasActiveFilters}
              onSearchChange={setSearchInput}
              onStatusChange={setStatusFilter}
              onPriorityChange={setPriorityFilter}
              onSortChange={(nextSortBy, nextOrder) => {
                setSortBy(nextSortBy);
                setOrder(nextOrder);
              }}
              onClearFilters={handleClearFilters}
            />

            {/* List Header */}
            <div className="flex items-center justify-between gap-3 px-1">
              <div className="flex items-baseline gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {activeHeading}
                </h2>
                <span className="text-xs font-medium text-slate-500">
                  {todos.length} {todos.length === 1 ? 'task' : 'tasks'}
                </span>
              </div>

              <button
                type="button"
                onClick={openCreateTodoModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Add Task
              </button>
            </div>

            {/* Todo Cards / Skeleton / Empty State */}
            {isLoadingTodos ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div className="h-4 w-1/3 rounded bg-slate-200" />
                    <div className="mt-2.5 h-3 w-2/3 rounded bg-slate-100" />
                    <div className="mt-3 flex gap-2">
                      <div className="h-5 w-14 rounded bg-slate-100" />
                      <div className="h-5 w-20 rounded bg-slate-100" />
                    </div>
                  </div>
                ))}
              </div>
            ) : todos.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                  <CheckSquare className="h-6 w-6" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">
                  {hasActiveFilters ? 'No matching tasks found' : 'No tasks yet'}
                </h3>
                <p className="mt-1 max-w-sm text-sm text-slate-500">
                  {hasActiveFilters
                    ? 'Try adjusting or clearing your search and filter criteria.'
                    : 'Create your first task to start tracking deadlines, priorities, and progress.'}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleClearFilters}
                      className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                    >
                      Clear filters
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={openCreateTodoModal}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                  >
                    <Plus className="h-4 w-4" />
                    Create Task
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {todos.map((todo) => (
                  <TodoCard
                    key={todo.id}
                    todo={todo}
                    isUpdating={updatingTodoId === todo.id}
                    onStatusChange={handleStatusChange}
                    onEdit={openEditTodoModal}
                    onDelete={(item) => setTodoToDelete(item)}
                    onPreviewImage={(url, title) => setLightboxImage({ url, title })}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Modals */}
      <TodoModal
        isOpen={isTodoModalOpen}
        todo={editingTodo}
        categories={categories}
        defaultCategoryId={selectedCategoryId}
        onClose={() => setIsTodoModalOpen(false)}
        onSaved={async () => {
          await Promise.all([fetchTodos(), fetchSummary()]);
        }}
      />

      <ConfirmModal
        isOpen={Boolean(todoToDelete)}
        title="Delete task?"
        message={
          todoToDelete
            ? `Permanently delete "${todoToDelete.title}"? Any attached image will also be removed.`
            : ''
        }
        confirmLabel="Delete task"
        isLoading={isDeleting}
        onConfirm={() => void handleConfirmDeleteTodo()}
        onCancel={() => setTodoToDelete(null)}
      />

      <ConfirmModal
        isOpen={Boolean(categoryToDelete)}
        title="Delete category?"
        message={
          categoryToDelete
            ? `Delete "${categoryToDelete.name}"? Tasks currently assigned to this category will not be deleted — they will move to Uncategorized.`
            : ''
        }
        confirmLabel="Delete category"
        isLoading={isDeleting}
        onConfirm={() => void handleConfirmDeleteCategory()}
        onCancel={() => setCategoryToDelete(null)}
      />

      {/* Image Lightbox */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="animate-modal-in relative max-h-[90vh] max-w-4xl overflow-hidden rounded-2xl bg-slate-900 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 text-white">
              <p className="truncate text-sm font-medium">{lightboxImage.title}</p>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                className="rounded-lg p-1 text-slate-300 transition hover:bg-white/10 hover:text-white"
                aria-label="Close preview"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.title}
              className="max-h-[80vh] w-auto max-w-full object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
