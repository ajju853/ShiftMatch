import api from './client';
import { FeesSummary, Invoice, PayInitiateResult } from '../types/api';

/** Employer billing: fee ledger + invoices (sandbox payment until Razorpay live). */
export const billingApi = {
  feesSummary: async (): Promise<FeesSummary> => {
    const { data } = await api.get<FeesSummary>('/employer/fees');
    return data;
  },

  invoices: async (): Promise<Invoice[]> => {
    const { data } = await api.get<Invoice[]>('/employer/invoices');
    return data;
  },

  generateInvoices: async (): Promise<Invoice[]> => {
    const { data } = await api.post<Invoice[]>('/employer/invoices/generate');
    return data;
  },

  /** Sandbox order; initiate par invoice amount freeze ho jaata hai.
   *  Retry par wahi idempotency key bhejo taaki duplicate order na bane. */
  payInitiate: async (invoiceId: string, idempotencyKey: string): Promise<PayInitiateResult> => {
    const { data } = await api.post<PayInitiateResult>(
      `/employer/invoices/${invoiceId}/pay/initiate`,
      { idempotency_key: idempotencyKey },
      { headers: { 'Idempotency-Key': idempotencyKey } },
    );
    return data;
  },

  refundRequest: async (invoiceId: string, reason: string): Promise<Invoice> => {
    const { data } = await api.post<Invoice>(
      `/employer/invoices/${invoiceId}/refund/request`,
      { reason },
    );
    return data;
  },
};
