import api, { toPage } from './client';
import { Page, ReportInput, UserBlock, UserReport } from '../types/api';

/**
 * Report / block (Phase 9 safety API).
 * Block either direction excludes the pair from feed, swipe/apply, accept,
 * bulk-accept, standby promotion and chat (backend enforced).
 */
export const safetyApi = {
  report: async (input: ReportInput): Promise<UserReport> => {
    const { data } = await api.post<UserReport>('/reports', input);
    return data;
  },

  myReports: async (): Promise<Page<UserReport>> => {
    const response = await api.get<UserReport[]>('/reports/mine');
    return toPage(response);
  },

  block: async (userId: string): Promise<UserBlock> => {
    const { data } = await api.post<UserBlock>(`/users/${userId}/block`);
    return data;
  },

  unblock: async (userId: string): Promise<void> => {
    await api.delete(`/users/${userId}/block`);
  },

  myBlocks: async (): Promise<Page<UserBlock>> => {
    const response = await api.get<UserBlock[]>('/me/blocks');
    return toPage(response);
  },
};
