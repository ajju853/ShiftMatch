/**
 * Admin capability structure (Phase 8).
 *
 * Today the backend has a single internal `admin` role with full access.
 * Support / Finance / Security are designed sub-permissions (IA §5–7), NOT
 * public roles and NOT yet enforced server-side. The UI is structured around
 * capabilities so that when sub-role scopes land on the backend, nav/actions
 * narrow by changing `capabilitiesForAdmin` only — no screen rewrites.
 * Until then every admin sees every capability, and the UI must not claim
 * least-privilege enforcement that does not exist.
 */
export type AdminCapability =
  | 'metrics.view'
  | 'users.view'
  | 'users.suspend'
  | 'employers.verify'
  | 'shifts.moderate'
  | 'disputes.resolve'
  | 'fees.view'
  | 'fees.waive'
  | 'invoices.view'
  | 'refunds.process'
  | 'audit.view';

export type AdminScope = 'platform' | 'support' | 'finance' | 'security';

/** Designed least-privilege mapping (documented, not yet server-enforced). */
export const SCOPE_CAPABILITIES: Record<AdminScope, AdminCapability[]> = {
  platform: [
    'metrics.view', 'users.view', 'users.suspend', 'employers.verify',
    'shifts.moderate', 'disputes.resolve', 'fees.view', 'fees.waive',
    'invoices.view', 'refunds.process', 'audit.view',
  ],
  support: ['metrics.view', 'users.view', 'shifts.moderate', 'disputes.resolve'],
  finance: ['metrics.view', 'fees.view', 'fees.waive', 'invoices.view', 'refunds.process'],
  security: ['users.view', 'users.suspend', 'shifts.moderate', 'audit.view'],
};

/** Current backend truth: one admin role = platform scope. */
export const capabilitiesForAdmin = (): AdminCapability[] => SCOPE_CAPABILITIES.platform;

export const hasCapability = (
  capabilities: AdminCapability[],
  needed: AdminCapability,
): boolean => capabilities.includes(needed);
