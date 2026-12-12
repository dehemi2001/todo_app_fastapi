import axios from 'axios';
import type { ApiErrorResponse } from '../types';

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api'
).replace(/\/+$/, '');

export function resolveMediaUrl(mediaPath: string | null | undefined): string | null {
  if (!mediaPath) return null;
  if (mediaPath.startsWith('http://') || mediaPath.startsWith('https://')) {
    return mediaPath;
  }

  // Local dev: http://localhost:8000/api -> http://localhost:8000
  // Production (same-origin Nginx): /api -> ""
  const backendOrigin = API_BASE_URL.replace(/\/api$/, '');
  return `${backendOrigin}${mediaPath.startsWith('/') ? mediaPath : `/${mediaPath}`}`;
}

export interface ParsedApiError {
  message: string;
  fieldErrors: Record<string, string>;
  status?: number;
}

export function extractApiError(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): ParsedApiError {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const status = error.response?.status;
    const data = error.response?.data;
    const fieldErrors: Record<string, string> = {};

    if (data?.errors && Array.isArray(data.errors)) {
      for (const item of data.errors) {
        if (item.field && item.message && !fieldErrors[item.field]) {
          fieldErrors[item.field] = item.message.replace(/^Value error,\s*/i, '');
        }
      }
    }

    if (data?.detail && typeof data.detail === 'string') {
      const firstFieldMsg = Object.values(fieldErrors)[0];
      return {
        message: firstFieldMsg || data.detail,
        fieldErrors,
        status,
      };
    }

    if (!error.response) {
      return {
        message: 'Unable to reach the server. Please verify the backend is running.',
        fieldErrors,
      };
    }

    return { message: fallback, fieldErrors, status };
  }

  if (error instanceof Error && error.message) {
    return { message: error.message, fieldErrors: {} };
  }

  return { message: fallback, fieldErrors: {} };
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
