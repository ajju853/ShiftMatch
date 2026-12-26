import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { adminApi } from '../../api/admin';
import { apiErrorMessage } from '../../api/client';
import { ShiftCard } from '../../components/domain/cards';
import { Badge, StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { CancelReasonDialog, ConfirmDialog, Dialog } from '../../components/ui/Dialog';
import { Banner, CardSkeletonList, EmptyState, ErrorState, useToast } from '../../components/ui/Feedback';
import { Card, PageHeader, Screen } from '../../components/ui/Screen';
import { Chip, SegmentedControl, Select } from '../../components/ui/Select';
import { Pagination } from '../../components/ui/Table';
import { TextField } from '../../components/ui/TextField';
import { colors, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { ScreenProps } from '../../navigation/types';
import { Dispute, Fee, Invoice, Shift } from '../../types/api';
import { formatINR, formatPhone, formatTimestamp } from '../../utils/format';
import { DISPUTE_STATUS, FEE_STATUS, INVOICE_STATUS } from '../../utils/status';

const PAGE_SIZE = 25;

/** Admin shift moderation: hide / unhide / cancel (reason required). */
export const AdminShiftsScreen: React.FC<ScreenProps> = () => {
  const toast = useToast();
  const [status, setStatus] = useState<'all' | 'open' | 'hidden' | 'cancelled'>('all');
  const [page, setPage] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Shift | null>(null);
  const [confirm, setConfirm] = useState<{ shift: Shift; action: 'hide' | 'unhide' } | null>(null);
  const query = useAsync(
    () =>
      adminApi.shifts({
        status: status === 'all' ? undefined : status,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      }),
    [status, page],
  );

  const moderate = async (shift: Shift, action: 'hide' | 'unhide') => {
    setBusyId(shift.id);
    try {
      await adminApi.moderateShift(shift.id, { action });
      toast(action === 'hide' ? 'Shift hide ho gayi' : 'Shift dobara dikhne lagi');
      setConfirm(null);
      query.reload();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Screen width="admin" refreshing={query.isRefreshing} onRefresh={query.reload}>
      <PageHeader title="Shift Moderation" subtitle="Hide karne se feed se gayab; cancel par sab ko khabar" />
      <SegmentedControl
        accessibilityLabel="Shift status filter"
        value={status}
        onChange={value => {
          setStatus(value);
          setPage(0);
        }}
        options={[
          { value: 'all', label: 'Sab' },
          { value: 'open', label: 'Open' },
          { value: 'hidden', label: 'Hidden' },
          { value: 'cancelled', label: 'Cancelled' },
        ]}
      />
      <View style={styles.body}>
        {query.isLoading ? (
          <CardSkeletonList />
        ) : query.error ? (
          <ErrorState error={query.error} onRetry={query.reload} />
        ) : (query.data?.items.length ?? 0) === 0 ? (
          <EmptyState icon="briefcase-outline" title="Is status me koi shift nahi" message="Doosra filter dekho." />
        ) : (
          <View style={styles.list}>
            {query.data!.items.map(shift => (
              <ShiftCard
                key={shift.id}
                shift={shift}
                showStatus
                footer={
                  <View style={styles.actionRow}>
                    {shift.status === 'open' ? (
                      <Button
                        label="Hide karo"
                        variant="secondary"
                        size="sm"
                        icon="eye-off-outline"
                        disabled={busyId != null}
                        onPress={() => setConfirm({ shift, action: 'hide' })}
                        style={styles.flex}
                      />
                    ) : null}
                    {shift.status === 'hidden' ? (
                      <Button
                        label="Unhide karo"
                        size="sm"
                        icon="eye-outline"
                        disabled={busyId != null}
                        onPress={() => setConfirm({ shift, action: 'unhide' })}
                        style={styles.flex}
                      />
                    ) : null}
                    {shift.status !== 'cancelled' ? (
                      <Button
                        label="Admin cancel"
                        variant="destructive"
                        size="sm"
                        disabled={busyId != null}
                        onPress={() => setCancelTarget(shift)}
                        style={styles.flex}
                      />
                    ) : null}
                  </View>
                }
              />
            ))}
            <Pagination page={page} pageSize={PAGE_SIZE} total={query.data?.total ?? 0} onPageChange={setPage} />
          </View>
        )}
      </View>

      <ConfirmDialog
        visible={confirm != null}
        title={confirm?.action === 'hide' ? 'Shift hide karein?' : 'Shift unhide karein?'}
        message={
          confirm?.action === 'hide'
            ? 'Shift worker feed se gayab ho jayegi; employer ko hidden status dikhega. Audit log me jayega.'
            : 'Shift dobara worker feed me dikhne lagegi.'
        }
        confirmLabel={confirm?.action === 'hide' ? 'Haan, hide karo' : 'Haan, unhide karo'}
        loading={busyId === confirm?.shift.id}
        onClose={() => setConfirm(null)}
        onConfirm={() => confirm && moderate(confirm.shift, confirm.action)}
      />
      <CancelReasonDialog
        visible={cancelTarget != null}
        title="Admin shift cancel karein?"
        message="Saare pending/matched/confirmed/standby matches cancel ho jayenge aur sab ko khabar jayegi. Wajah zaroori hai."
        confirmLabel="Haan, admin cancel karo"
        loading={busyId === cancelTarget?.id}
        onClose={() => setCancelTarget(null)}
        onConfirm={input => {
          if (!cancelTarget) {
            return;
          }
          setBusyId(cancelTarget.id);
          adminApi
            .moderateShift(cancelTarget.id, {
              action: 'cancel',
              cancellation_reason: input.reason,
              reason: input.note,
            })
            .then(() => {
              toast('Shift admin-cancel ho gayi');
              setCancelTarget(null);
              query.reload();
            })
            .catch(e => toast(apiErrorMessage(e), 'error'))
            .finally(() => setBusyId(null));
        }}
      />
    </Screen>
  );
};

/** Admin disputes: resolve with fee_action + corrected attendance. */
export const AdminDisputesScreen: React.FC<ScreenProps> = () => {
  const toast = useToast();
  const [status, setStatus] = useState<'open' | 'resolved' | 'rejected' | 'all'>('open');
  const [page, setPage] = useState(0);
  const [target, setTarget] = useState<Dispute | null>(null);
  const [resolution, setResolution] = useState('');
  const [decision, setDecision] = useState<'resolved' | 'rejected'>('resolved');
  const [feeAction, setFeeAction] = useState<'none' | 'uphold_fee' | 'waive_fee'>('none');
  const [correctedAttendance, setCorrectedAttendance] = useState<'none' | 'attended' | 'no_show'>('none');
  const [busy, setBusy] = useState(false);

  const query = useAsync(
    () =>
      adminApi.disputes({
        status: status === 'all' ? undefined : status,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      }),
    [status, page],
  );

  const openResolve = (dispute: Dispute) => {
    setTarget(dispute);
    setResolution('');
    setDecision('resolved');
    setFeeAction('none');
    setCorrectedAttendance('none');
  };

  const resolve = async () => {
    if (!target) {
      return;
    }
    setBusy(true);
    try {
      await adminApi.resolveDispute(target.id, {
        resolution: resolution.trim(),
        status: decision,
        fee_action: feeAction === 'none' ? undefined : feeAction,
        corrected_attendance:
          correctedAttendance === 'none' ? undefined : correctedAttendance === 'attended',
      });
      toast('Dispute band ho gaya — dono parties ko khabar gayi');
      setTarget(null);
      query.reload();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen width="admin" refreshing={query.isRefreshing} onRefresh={query.reload}>
      <PageHeader title="Disputes" subtitle="Attendance contest par fee hold rehti hai jab tak resolve na ho" />
      <SegmentedControl
        accessibilityLabel="Dispute status filter"
        value={status}
        onChange={value => {
          setStatus(value);
          setPage(0);
        }}
        options={[
          { value: 'open', label: 'Open' },
          { value: 'resolved', label: 'Resolved' },
          { value: 'rejected', label: 'Rejected' },
          { value: 'all', label: 'Sab' },
        ]}
      />
      <View style={styles.body}>
        {query.isLoading ? (
          <CardSkeletonList />
        ) : query.error ? (
          <ErrorState error={query.error} onRetry={query.reload} />
        ) : (query.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            icon="flag-outline"
            title={status === 'open' ? 'Koi open dispute nahi' : 'Is status me koi dispute nahi'}
            message="Naya dispute aate hi yahan dikhega."
          />
        ) : (
          <View style={styles.list}>
            {query.data!.items.map(dispute => (
              <Card key={dispute.id}>
                <View style={styles.cardTop}>
                  <Text style={styles.cardTitle}>{dispute.subject}</Text>
                  <StatusBadge meta={DISPUTE_STATUS[dispute.status]} />
                </View>
                <View style={styles.badges}>
                  <Badge
                    label={dispute.type === 'attendance_contest' ? 'Attendance contest' : 'General'}
                    tone={dispute.type === 'attendance_contest' ? 'warning' : 'neutral'}
                    icon="flag-outline"
                  />
                  <Badge label={formatTimestamp(dispute.created_at)} tone="neutral" />
                </View>
                <Text style={styles.bodyText}>{dispute.description}</Text>
                <Text style={styles.meta}>
                  Reporter: {dispute.reporter_id.slice(0, 8)}…
                  {dispute.match_id ? ` · Match: ${dispute.match_id.slice(0, 8)}…` : ''}
                  {dispute.shift_id ? ` · Shift: ${dispute.shift_id.slice(0, 8)}…` : ''}
                </Text>
                {dispute.resolution ? (
                  <Text style={styles.meta}>Resolution: {dispute.resolution}</Text>
                ) : null}
                {dispute.status === 'open' ? (
                  <Button
                    label="Resolve karo"
                    size="sm"
                    icon="checkmark-circle-outline"
                    onPress={() => openResolve(dispute)}
                    style={styles.cardButton}
                  />
                ) : null}
              </Card>
            ))}
            <Pagination page={page} pageSize={PAGE_SIZE} total={query.data?.total ?? 0} onPageChange={setPage} />
          </View>
        )}
      </View>

      <Dialog visible={target != null} title="Dispute resolve karo" onClose={() => setTarget(null)}>
        <Text style={styles.dialogHint}>{target?.subject}</Text>
        <Select
          label="Decision"
          value={decision}
          onChange={setDecision}
          options={[
            { value: 'resolved', label: 'Resolved — baat sahi nikli / sulah ho gaya' },
            { value: 'rejected', label: 'Rejected — dispute sahi nahi' },
          ]}
        />
        {target?.type === 'attendance_contest' ? (
          <>
            <Select
              label="Fee action"
              value={feeAction}
              onChange={setFeeAction}
              helper="Waive sirf Resolved par chalega; rejected par fee uphold hogi."
              options={[
                { value: 'none', label: 'Koi action nahi' },
                { value: 'uphold_fee', label: 'Fee uphold karo (owed banegi)' },
                { value: 'waive_fee', label: 'Fee waive karo (sirf resolved)' },
              ]}
            />
            <Select
              label="Attendance correction"
              value={correctedAttendance}
              onChange={setCorrectedAttendance}
              helper="Match status theek karna ho to chuno."
              options={[
                { value: 'none', label: 'Jaisa hai waisa rakho' },
                { value: 'attended', label: 'Attended karo' },
                { value: 'no_show', label: 'No-show karo' },
              ]}
            />
          </>
        ) : null}
        <TextField
          label="Resolution (dono ko dikhega)"
          value={resolution}
          onChangeText={setResolution}
          placeholder="Kya decide hua aur kyun…"
          maxLength={2000}
          multiline
          error={resolution.trim().length > 0 && resolution.trim().length < 3 ? 'Kam se kam 3 characters' : undefined}
        />
        <Button
          label="Resolve karo"
          loading={busy}
          disabled={resolution.trim().length < 3}
          onPress={resolve}
        />
      </Dialog>
    </Screen>
  );
};

/** Admin finance: fees waive + invoice refund approve/process. */
export const AdminFinanceScreen: React.FC<ScreenProps> = () => {
  const toast = useToast();
  const [feeStatus, setFeeStatus] = useState<'all' | 'owed' | 'held' | 'paid' | 'waived'>('all');
  const [feePage, setFeePage] = useState(0);
  const [invoiceStatus, setInvoiceStatus] = useState<'all' | Invoice['status']>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [waiveTarget, setWaiveTarget] = useState<Fee | null>(null);
  const [waiveReason, setWaiveReason] = useState('');
  const [refundConfirm, setRefundConfirm] = useState<{ invoice: Invoice; step: 'approve' | 'process' } | null>(null);

  const fees = useAsync(
    () =>
      adminApi.fees({
        status: feeStatus === 'all' ? undefined : feeStatus,
        limit: PAGE_SIZE,
        offset: feePage * PAGE_SIZE,
      }),
    [feeStatus, feePage],
  );
  const invoices = useAsync(
    () =>
      adminApi.invoices({
        status: invoiceStatus === 'all' ? undefined : invoiceStatus,
        limit: PAGE_SIZE,
      }),
    [invoiceStatus],
  );

  const waive = async () => {
    if (!waiveTarget) {
      return;
    }
    setBusyId(waiveTarget.id);
    try {
      await adminApi.waiveFee(waiveTarget.id, waiveReason.trim());
      toast('Fee waive ho gayi');
      setWaiveTarget(null);
      setWaiveReason('');
      fees.reload();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const refundStep = async () => {
    if (!refundConfirm) {
      return;
    }
    setBusyId(refundConfirm.invoice.id);
    try {
      if (refundConfirm.step === 'approve') {
        await adminApi.refundApprove(refundConfirm.invoice.id);
        toast('Refund approve ho gaya — ab process karna hai');
      } else {
        await adminApi.refundProcess(refundConfirm.invoice.id);
        toast('Refund process ho gaya');
      }
      setRefundConfirm(null);
      invoices.reload();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Screen
      width="admin"
      refreshing={fees.isRefreshing || invoices.isRefreshing}
      onRefresh={() => {
        fees.reload();
        invoices.reload();
      }}>
      <PageHeader title="Finance" subtitle="Fees, waivers aur invoice refunds" />

      <Text style={styles.sectionTitle}>Fees</Text>
      <SegmentedControl
        accessibilityLabel="Fee status filter"
        value={feeStatus}
        onChange={value => {
          setFeeStatus(value);
          setFeePage(0);
        }}
        options={[
          { value: 'all', label: 'Sab' },
          { value: 'owed', label: 'Owed' },
          { value: 'held', label: 'Held' },
          { value: 'paid', label: 'Paid' },
          { value: 'waived', label: 'Waived' },
        ]}
      />
      <View style={styles.body}>
        {fees.isLoading ? (
          <CardSkeletonList count={2} />
        ) : fees.error ? (
          <ErrorState error={fees.error} onRetry={fees.reload} />
        ) : (fees.data?.items.length ?? 0) === 0 ? (
          <EmptyState icon="cash-outline" title="Is status me koi fee nahi" message="Attendance lagte hi fees banti hain." />
        ) : (
          <View style={styles.list}>
            {fees.data!.items.map(fee => (
              <Card key={fee.id} style={styles.rowCard}>
                <View style={styles.rowText}>
                  <Text style={styles.amount}>{formatINR(fee.amount_inr)}</Text>
                  <Text style={styles.meta}>
                    {formatTimestamp(fee.created_at)}
                  </Text>
                </View>
                <StatusBadge meta={FEE_STATUS[fee.status]} />
                {fee.status !== 'paid' && fee.status !== 'waived' ? (
                  <Button
                    label="Waive karo"
                    variant="secondary"
                    size="sm"
                    disabled={busyId != null}
                    onPress={() => setWaiveTarget(fee)}
                  />
                ) : null}
              </Card>
            ))}
            <Pagination page={feePage} pageSize={PAGE_SIZE} total={fees.data?.total ?? 0} onPageChange={setFeePage} />
          </View>
        )}
      </View>

      <Text style={[styles.sectionTitle, styles.sectionTitleSpaced]}>Invoices</Text>
      <View style={styles.chipWrap}>
        {(['all', 'unpaid', 'pending', 'paid', 'failed', 'refund_requested', 'refund_approved', 'refunded', 'void'] as const).map(
          s => (
            <Chip
              key={s}
              label={s === 'all' ? 'Sab' : INVOICE_STATUS[s].label}
              selected={invoiceStatus === s}
              onPress={() => setInvoiceStatus(s)}
              accessibilityLabel={`Invoice filter ${s}`}
            />
          ),
        )}
      </View>
      <View style={styles.body}>
        {invoices.isLoading ? (
          <CardSkeletonList count={2} />
        ) : invoices.error ? (
          <ErrorState error={invoices.error} onRetry={invoices.reload} />
        ) : (invoices.data?.items.length ?? 0) === 0 ? (
          <EmptyState icon="receipt-outline" title="Is status me koi invoice nahi" message="Doosra filter dekho." />
        ) : (
          <View style={styles.list}>
            {invoices.data!.items.map(invoice => (
              <Card key={invoice.id} style={styles.rowCard}>
                <View style={styles.rowText}>
                  <Text style={styles.amount}>{formatINR(invoice.amount_inr)}</Text>
                  <Text style={styles.meta}>
                    {invoice.fee_ids.length} fees · {formatTimestamp(invoice.created_at)}
                  </Text>
                </View>
                <StatusBadge meta={INVOICE_STATUS[invoice.status]} />
                {invoice.status === 'refund_requested' ? (
                  <Button
                    label="Refund approve"
                    size="sm"
                    disabled={busyId != null}
                    onPress={() => setRefundConfirm({ invoice, step: 'approve' })}
                  />
                ) : null}
                {invoice.status === 'refund_approved' ? (
                  <Button
                    label="Refund process"
                    size="sm"
                    disabled={busyId != null}
                    onPress={() => setRefundConfirm({ invoice, step: 'process' })}
                  />
                ) : null}
              </Card>
            ))}
          </View>
        )}
      </View>

      <Dialog visible={waiveTarget != null} title="Fee waive karo" onClose={() => setWaiveTarget(null)}>
        <Banner tone="warning" message="Paid fee waive nahi hoti. Waive audit log me jayega." />
        <TextField
          label="Wajah (zaroori)"
          value={waiveReason}
          onChangeText={setWaiveReason}
          placeholder="jaise: Attendance galti se lagi thi"
          maxLength={1000}
          multiline
        />
        <Button
          label="Fee waive karo"
          loading={busyId === waiveTarget?.id}
          disabled={waiveReason.trim().length === 0}
          onPress={waive}
        />
      </Dialog>

      <ConfirmDialog
        visible={refundConfirm != null}
        title={refundConfirm?.step === 'approve' ? 'Refund approve karein?' : 'Refund process karein?'}
        message={
          refundConfirm?.step === 'approve'
            ? 'Approve ke baad refund process karna hoga — tabhi paisa wapas jayega.'
            : 'Process karte hi refund final ho jayega. Ye wapas nahi hoga.'
        }
        confirmLabel={refundConfirm?.step === 'approve' ? 'Haan, approve karo' : 'Haan, process karo'}
        destructive={refundConfirm?.step === 'process'}
        loading={busyId === refundConfirm?.invoice.id}
        onClose={() => setRefundConfirm(null)}
        onConfirm={refundStep}
      />
    </Screen>
  );
};

/** Admin audit logs: paginated, details viewer, phone masked in details. */
export const AdminAuditScreen: React.FC<ScreenProps> = () => {
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const query = useAsync(
    () => adminApi.auditLogs({ limit: PAGE_SIZE, offset: page * PAGE_SIZE }),
    [page],
  );
  const selected = (query.data?.items ?? []).find(log => log.id === selectedId);

  const maskedDetails = (details: Record<string, unknown> | null) => {
    if (!details) {
      return '—';
    }
    const copy: Record<string, unknown> = { ...details };
    Object.keys(copy).forEach(key => {
      if (key.toLowerCase().includes('phone') && typeof copy[key] === 'string') {
        copy[key] = formatPhone(copy[key] as string);
      }
    });
    return JSON.stringify(copy, null, 2);
  };

  return (
    <Screen width="admin" refreshing={query.isRefreshing} onRefresh={query.reload}>
      <PageHeader title="Audit Logs" subtitle="Har admin action yahan record hota hai (UTC)" />
      {query.isLoading ? (
        <CardSkeletonList />
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={query.reload} />
      ) : (query.data?.items.length ?? 0) === 0 ? (
        <EmptyState icon="list-outline" title="Abhi koi audit log nahi" message="Admin action hote hi yahan dikhega." />
      ) : (
        <View style={styles.list}>
          {query.data!.items.map(log => (
            <Card key={log.id}>
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle}>{log.action}</Text>
                <Badge label={formatTimestamp(log.created_at)} tone="neutral" />
              </View>
              <Text style={styles.meta}>
                Admin: {log.admin_id ? `${log.admin_id.slice(0, 8)}…` : 'system'}
                {log.target_type ? ` · Target: ${log.target_type}` : ''}
                {log.target_id ? ` ${log.target_id.slice(0, 8)}…` : ''}
              </Text>
              <Button
                label={selectedId === log.id ? 'Details chhupao' : 'Details dekho'}
                variant="ghost"
                size="sm"
                onPress={() => setSelectedId(selectedId === log.id ? null : log.id)}
                style={styles.cardButton}
              />
              {selected?.id === log.id ? (
                <Text style={styles.details}>{maskedDetails(log.details)}</Text>
              ) : null}
            </Card>
          ))}
          <Pagination page={page} pageSize={PAGE_SIZE} total={query.data?.total ?? 0} onPageChange={setPage} />
        </View>
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  body: { marginTop: spacing[4] },
  list: { gap: spacing[3] },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginTop: spacing[2] },
  flex: { flex: 1, minWidth: 130 },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing[3],
  },
  cardTitle: { ...typography.subtitle, fontWeight: '700', color: colors.textPrimary, flex: 1 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[1], marginVertical: spacing[2] },
  bodyText: { ...typography.body, color: colors.textSecondary, marginBottom: spacing[2] },
  meta: { ...typography.bodySmall, color: colors.textSecondary },
  cardButton: { alignSelf: 'flex-start', marginTop: spacing[2] },
  dialogHint: { ...typography.body, color: colors.textSecondary, marginBottom: spacing[4] },
  sectionTitle: { ...typography.h4, fontSize: 18, color: colors.textPrimary, marginBottom: spacing[3] },
  sectionTitleSpaced: { marginTop: spacing[6] },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], flexWrap: 'wrap' },
  rowText: { flex: 1, minWidth: 160 },
  amount: { ...typography.subtitle, fontWeight: '700', color: colors.textPrimary },
  details: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: colors.textSecondary,
    backgroundColor: colors.background,
    borderRadius: 8,
    padding: spacing[3],
    marginTop: spacing[2],
  },
});
