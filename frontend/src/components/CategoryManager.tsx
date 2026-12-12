import { useState, type FormEvent } from 'react';
import {
  Folder,
  FolderOpen,
  Inbox,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { categoriesApi } from '../api/categoriesApi';
import { useToast } from '../context/ToastContext';
import type { Category, SummaryReport } from '../types';
import { extractApiError } from '../utils/helpers';

interface CategoryManagerProps {
  categories: Category[];
  report: SummaryReport | null;
  selectedCategoryId: number | null;
  uncategorizedOnly: boolean;
  onSelectAll: () => void;
  onSelectCategory: (categoryId: number) => void;
  onSelectUncategorized: () => void;
  onRequestDelete: (category: Category) => void;
  onCategoriesChanged: () => Promise<void>;
}

const PRESET_COLORS = [
  '#3B82F6',
  '#8B5CF6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#EC4899',
  '#14B8A6',
  '#6366F1',
];

export default function CategoryManager({
  categories,
  report,
  selectedCategoryId,
  uncategorizedOnly,
  onSelectAll,
  onSelectCategory,
  onSelectUncategorized,
  onRequestDelete,
  onCategoriesChanged,
}: CategoryManagerProps) {
  const toast = useToast();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#3B82F6');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const countByCategory = new Map<number | null, number>();
  if (report) {
    for (const item of report.by_category) {
      countByCategory.set(item.category_id, item.total);
    }
  }

  const openCreateForm = () => {
    setEditingCategory(null);
    setName('');
    setColor(PRESET_COLORS[categories.length % PRESET_COLORS.length]);
    setError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (category: Category) => {
    setEditingCategory(category);
    setName(category.name);
    setColor(category.color);
    setError(null);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingCategory(null);
    setName('');
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setError('Category name is required.');
      return;
    }

    setIsSaving(true);
    try {
      if (editingCategory) {
        await categoriesApi.update(editingCategory.id, {
          name: trimmed,
          color: color.toUpperCase(),
        });
        toast.success(`Category "${trimmed}" updated.`);
      } else {
        await categoriesApi.create({
          name: trimmed,
          color: color.toUpperCase(),
        });
        toast.success(`Category "${trimmed}" created.`);
      }
      closeForm();
      await onCategoriesChanged();
    } catch (err) {
      setError(extractApiError(err, 'Unable to save category.').message);
    } finally {
      setIsSaving(false);
    }
  };

  const isAllSelected = selectedCategoryId === null && !uncategorizedOnly;

  return (
    <aside className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-4 w-4 text-indigo-600" />
          <h2 className="text-sm font-semibold text-slate-900">Categories</h2>
        </div>
        <button
          type="button"
          onClick={isFormOpen && !editingCategory ? closeForm : openCreateForm}
          className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
        >
          {isFormOpen && !editingCategory ? (
            <>
              <X className="h-3.5 w-3.5" /> Close
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" /> Add
            </>
          )}
        </button>
      </div>

      {/* Inline Create / Edit Form */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="mb-4 rounded-xl border border-indigo-100 bg-indigo-50/40 p-3"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-indigo-900">
              {editingCategory ? `Edit "${editingCategory.name}"` : 'New Category'}
            </span>
            <button
              type="button"
              onClick={closeForm}
              className="rounded p-0.5 text-slate-400 hover:text-slate-600"
              aria-label="Cancel category form"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <input
            type="text"
            maxLength={50}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Category name"
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            autoFocus
          />

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {PRESET_COLORS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setColor(preset)}
                className={`h-5 w-5 rounded-full transition ${
                  color.toUpperCase() === preset
                    ? 'scale-110 ring-2 ring-slate-900 ring-offset-1'
                    : 'hover:scale-110'
                }`}
                style={{ backgroundColor: preset }}
                aria-label={`Select color ${preset}`}
              />
            ))}
            <label
              className="ml-auto flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-medium text-slate-600"
              title="Pick custom hex color"
            >
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value.toUpperCase())}
                className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
              />
              {color.toUpperCase()}
            </label>
          </div>

          {error && <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>}

          <button
            type="submit"
            disabled={isSaving}
            className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {editingCategory ? 'Update category' : 'Create category'}
          </button>
        </form>
      )}

      {/* Filter Navigation List */}
      <nav className="space-y-1">
        <button
          type="button"
          onClick={onSelectAll}
          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
            isAllSelected
              ? 'bg-indigo-50 text-indigo-700'
              : 'text-slate-700 hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Layers className="h-4 w-4" />
            All Tasks
          </span>
          {report && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                isAllSelected
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {report.total_todos}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onSelectUncategorized}
          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
            uncategorizedOnly
              ? 'bg-indigo-50 text-indigo-700'
              : 'text-slate-700 hover:bg-slate-50'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Inbox className="h-4 w-4" />
            Uncategorized
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
              uncategorizedOnly
                ? 'bg-indigo-100 text-indigo-700'
                : 'bg-slate-100 text-slate-500'
            }`}
          >
            {countByCategory.get(null) ?? 0}
          </span>
        </button>

        <div className="my-2 border-t border-slate-100" />

        {categories.length === 0 ? (
          <div className="flex flex-col items-center py-6 text-center text-xs text-slate-400">
            <Folder className="mb-1.5 h-6 w-6 text-slate-300" />
            <p>No categories yet.</p>
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-1 font-semibold text-indigo-600 hover:underline"
            >
              Create your first category
            </button>
          </div>
        ) : (
          categories.map((cat) => {
            const isSelected = selectedCategoryId === cat.id;
            const count = countByCategory.get(cat.id) ?? 0;

            return (
              <div
                key={cat.id}
                className={`group flex items-center justify-between rounded-xl px-2 py-1 transition ${
                  isSelected ? 'bg-indigo-50' : 'hover:bg-slate-50'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 px-1 py-1 text-left"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span
                    className={`truncate text-sm font-medium ${
                      isSelected ? 'text-indigo-700' : 'text-slate-700'
                    }`}
                  >
                    {cat.name}
                  </span>
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditForm(cat)}
                    className="rounded-md p-1 text-slate-400 opacity-100 transition hover:bg-white hover:text-indigo-600 sm:opacity-0 sm:group-hover:opacity-100"
                    aria-label={`Edit ${cat.name}`}
                    title="Edit category"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDelete(cat)}
                    className="rounded-md p-1 text-slate-400 opacity-100 transition hover:bg-white hover:text-rose-600 sm:opacity-0 sm:group-hover:opacity-100"
                    aria-label={`Delete ${cat.name}`}
                    title="Delete category"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  <span
                    className={`ml-0.5 rounded-full px-2 py-0.5 text-xs font-semibold ${
                      isSelected
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </nav>
    </aside>
  );
}
