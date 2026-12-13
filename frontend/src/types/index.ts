export type TodoStatus = 'pending' | 'in_progress' | 'completed';
export type TodoPriority = 'low' | 'medium' | 'high';
export type TodoSortBy = 'due_date' | 'created_at' | 'priority';
export type SortOrder = 'asc' | 'desc';

export interface MessageResponse {
  message: string;
}

export interface HealthResponse {
  status: string;
  database: string;
  environment: string;
}

export interface User {
  id: number;
  full_name: string;
  email: string;
  pending_email: string | null;
  is_verified: boolean;
  avatar_url: string | null;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface EmailPayload {
  email: string;
}

export interface ResetPasswordPayload {
  token: string;
  new_password: string;
}

export interface UserProfileUpdatePayload {
  full_name: string;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
}

export interface EmailChangePayload {
  new_email: string;
  current_password: string;
}

export interface DeleteAccountPayload {
  password: string;
}

export interface Category {
  id: number;
  name: string;
  color: string;
}

export interface CategoryCreatePayload {
  name: string;
  color: string;
}

export interface CategoryUpdatePayload {
  name?: string;
  color?: string;
}

export interface Todo {
  id: number;
  title: string;
  description: string | null;
  status: TodoStatus;
  priority: TodoPriority;
  due_date: string | null;
  image_url: string | null;
  category_id: number | null;
  category: Category | null;
  created_at: string;
  updated_at: string;
}

export interface TodoCreatePayload {
  title: string;
  description?: string | null;
  status?: TodoStatus;
  priority?: TodoPriority;
  due_date?: string | null;
  category_id?: number | null;
}

export interface TodoUpdatePayload {
  title?: string;
  description?: string | null;
  status?: TodoStatus;
  priority?: TodoPriority;
  due_date?: string | null;
  category_id?: number | null;
}

export interface TodoFilters {
  search?: string;
  status?: TodoStatus | '';
  priority?: TodoPriority | '';
  category_id?: number | null;
  uncategorized?: boolean;
  sort_by?: TodoSortBy;
  order?: SortOrder;
}

export interface CategoryReportItem {
  category_id: number | null;
  category_name: string;
  color: string;
  total: number;
  completed: number;
}

export interface PriorityReportItem {
  priority: TodoPriority;
  count: number;
}

export interface SummaryReport {
  total_todos: number;
  completed_count: number;
  in_progress_count: number;
  pending_count: number;
  overdue_count: number;
  by_category: CategoryReportItem[];
  by_priority: PriorityReportItem[];
}

export interface ValidationFieldError {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  detail?: string;
  errors?: ValidationFieldError[];
}
