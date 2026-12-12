import apiClient from './axios';
import type {
  MessageResponse,
  Todo,
  TodoCreatePayload,
  TodoFilters,
  TodoUpdatePayload,
} from '../types';

export const todosApi = {
  async list(filters: TodoFilters = {}): Promise<Todo[]> {
    const params: Record<string, string | number | boolean> = {};

    if (filters.search?.trim()) params.search = filters.search.trim();
    if (filters.status) params.status = filters.status;
    if (filters.priority) params.priority = filters.priority;
    if (filters.category_id) {
      params.category_id = filters.category_id;
    } else if (filters.uncategorized) {
      params.uncategorized = true;
    }
    if (filters.sort_by) params.sort_by = filters.sort_by;
    if (filters.order) params.order = filters.order;

    const { data } = await apiClient.get<Todo[]>('/todos', { params });
    return data;
  },

  async getById(todoId: number): Promise<Todo> {
    const { data } = await apiClient.get<Todo>(`/todos/${todoId}`);
    return data;
  },

  async create(payload: TodoCreatePayload): Promise<Todo> {
    const { data } = await apiClient.post<Todo>('/todos', payload);
    return data;
  },

  async update(todoId: number, payload: TodoUpdatePayload): Promise<Todo> {
    const { data } = await apiClient.patch<Todo>(`/todos/${todoId}`, payload);
    return data;
  },

  async uploadImage(todoId: number, file: File): Promise<Todo> {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<Todo>(`/todos/${todoId}/image`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async removeImage(todoId: number): Promise<Todo> {
    const { data } = await apiClient.delete<Todo>(`/todos/${todoId}/image`);
    return data;
  },

  async remove(todoId: number): Promise<MessageResponse> {
    const { data } = await apiClient.delete<MessageResponse>(`/todos/${todoId}`);
    return data;
  },
};
