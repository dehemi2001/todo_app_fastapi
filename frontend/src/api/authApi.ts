import apiClient from './axios';
import type {
  AuthResponse,
  ChangePasswordPayload,
  DeleteAccountPayload,
  EmailChangePayload,
  EmailPayload,
  LoginPayload,
  MessageResponse,
  RegisterPayload,
  ResetPasswordPayload,
  User,
  UserProfileUpdatePayload,
} from '../types';

export const authApi = {
  async register(payload: RegisterPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>('/auth/register', payload);
    return data;
  },

  async verifyEmail(token: string): Promise<MessageResponse> {
    const { data } = await apiClient.get<MessageResponse>('/auth/verify-email', {
      params: { token },
    });
    return data;
  },

  async resendVerification(payload: EmailPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>(
      '/auth/resend-verification',
      payload
    );
    return data;
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
    return data;
  },

  async getMe(): Promise<User> {
    const { data } = await apiClient.get<User>('/auth/me');
    return data;
  },

  async updateMe(payload: UserProfileUpdatePayload): Promise<User> {
    const { data } = await apiClient.patch<User>('/auth/me', payload);
    return data;
  },

  async uploadAvatar(file: File): Promise<User> {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post<User>('/auth/me/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async removeAvatar(): Promise<User> {
    const { data } = await apiClient.delete<User>('/auth/me/avatar');
    return data;
  },

  async changePassword(payload: ChangePasswordPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>(
      '/auth/change-password',
      payload
    );
    return data;
  },

  async requestEmailChange(payload: EmailChangePayload): Promise<User> {
    const { data } = await apiClient.post<User>('/auth/request-email-change', payload);
    return data;
  },

  async cancelEmailChange(): Promise<User> {
    const { data } = await apiClient.delete<User>('/auth/request-email-change');
    return data;
  },

  async confirmEmailChange(token: string): Promise<MessageResponse> {
    const { data } = await apiClient.get<MessageResponse>(
      '/auth/confirm-email-change',
      { params: { token } }
    );
    return data;
  },

  async deleteAccount(payload: DeleteAccountPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>(
      '/auth/delete-account',
      payload
    );
    return data;
  },

  async forgotPassword(payload: EmailPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>(
      '/auth/forgot-password',
      payload
    );
    return data;
  },

  async resetPassword(payload: ResetPasswordPayload): Promise<MessageResponse> {
    const { data } = await apiClient.post<MessageResponse>(
      '/auth/reset-password',
      payload
    );
    return data;
  },
};
