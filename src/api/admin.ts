import api, { toPage } from './client';
import {
  AdminMetrics,
  AdminUser,
  AuditLog,
  Dispute,
  DisputeResolveInput,
  DisputeStatus,
  Fee,
  FeeStatus,
  Invoice,
  InvoiceStatus,
  ModerateShiftInput,
  Page,
  Role,
  Shift,
  ShiftStatus,
} from '../types/api';

/** Internal admin APIs (role=admin only; every action is audit-logged). */
export const adminApi = {
  /** Seed data default excluded; demo ke liye includeSeed=true. */
  metrics: async (includeSeed = false): Promise<AdminMetrics> => {
    const { data } = await api.get<AdminMetrics>('/admin/metrics', {
      params: { include_seed: includeSeed },
    });
    return data;
  },

  users: async (params?: {
    role?: Role;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<Page<AdminUser>> => {
    const response = await api.get<AdminUser[]>('/admin/users', { params });
    return toPage(response);
  },

  suspendUser: async (userId: string): Promise<AdminUser> => {
    const { data } = await api.post<AdminUser>(`/admin/users/${userId}/suspend`);
    return data;
  },

  unsuspendUser: async (userId: string): Promise<AdminUser> => {
    const { data } = await api.post<AdminUser>(`/admin/users/${userId}/unsuspend`);
    return data;
  },

  verifyEmployer: async (userId: string): Promise<AdminUser> => {
    const { data } = await api.post<AdminUser>(`/admin/employers/${userId}/verify`);
    return data;
  },

  shifts: async (params?: {
    status?: ShiftStatus;
    limit?: number;
    offset?: number;
  }): Promise<Page<Shift>> => {
    const response = await api.get<Shift[]>('/admin/shifts', { params });
    return toPage(response);
  },

  moderateShift: async (shiftId: string, input: ModerateShiftInput): Promise<Shift> => {
    const { data } = await api.post<Shift>(`/admin/shifts/${shiftId}/moderate`, input);
    return data;
  },

  disputes: async (params?: {
    status?: DisputeStatus;
    limit?: number;
    offset?: number;
  }): Promise<Page<Dispute>> => {
    const response = await api.get<Dispute[]>('/admin/disputes', { params });
    return toPage(response);
  },

  resolveDispute: async (disputeId: string, input: DisputeResolveInput): Promise<Dispute> => {
    const { data } = await api.post<Dispute>(`/admin/disputes/${disputeId}/resolve`, input);
    return data;
  },

  fees: async (params?: {
    status?: FeeStatus;
    limit?: number;
    offset?: number;
  }): Promise<Page<Fee>> => {
    const response = await api.get<Fee[]>('/admin/fees', { params });
    return toPage(response);
  },

  waiveFee: async (feeId: string, reason: string): Promise<Fee> => {
    const { data } = await api.post<Fee>(`/admin/fees/${feeId}/waive`, { reason });
    return data;
  },

  auditLogs: async (params?: { limit?: number; offset?: number }): Promise<Page<AuditLog>> => {
    const response = await api.get<AuditLog[]>('/admin/audit-logs', { params });
    return toPage(response);
  },

  invoices: async (params?: {
    status?: InvoiceStatus;
    limit?: number;
    offset?: number;
  }): Promise<Page<Invoice>> => {
    const response = await api.get<Invoice[]>('/admin/invoices', { params });
    return toPage(response);
  },

  refundApprove: async (invoiceId: string): Promise<Invoice> => {
    const { data } = await api.post<Invoice>(`/admin/invoices/${invoiceId}/refund/approve`);
    return data;
  },

  refundProcess: async (invoiceId: string): Promise<Invoice> => {
    const { data } = await api.post<Invoice>(`/admin/invoices/${invoiceId}/refund/process`);
    return data;
  },
};
