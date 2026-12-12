import apiClient from './axios';
import type { HealthResponse, SummaryReport } from '../types';

export const reportsApi = {
  async getSummary(): Promise<SummaryReport> {
    const { data } = await apiClient.get<SummaryReport>('/reports/summary');
    return data;
  },

  async getHealth(): Promise<HealthResponse> {
    const { data } = await apiClient.get<HealthResponse>('/health');
    return data;
  },
};
