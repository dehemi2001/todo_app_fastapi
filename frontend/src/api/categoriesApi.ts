import apiClient from './axios';
import type {
  Category,
  CategoryCreatePayload,
  CategoryUpdatePayload,
  MessageResponse,
} from '../types';

export const categoriesApi = {
  async list(): Promise<Category[]> {
    const { data } = await apiClient.get<Category[]>('/categories');
    return data;
  },

  async create(payload: CategoryCreatePayload): Promise<Category> {
    const { data } = await apiClient.post<Category>('/categories', payload);
    return data;
  },

  async update(categoryId: number, payload: CategoryUpdatePayload): Promise<Category> {
    const { data } = await apiClient.patch<Category>(
      `/categories/${categoryId}`,
      payload
    );
    return data;
  },

  async remove(categoryId: number): Promise<MessageResponse> {
    const { data } = await apiClient.delete<MessageResponse>(
      `/categories/${categoryId}`
    );
    return data;
  },
};
