import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { billingApi } from '../../api/billing';
import { apiErrorMessage, newIdempotencyKey } from '../../api/client';
import { StatusBadge } from '../../components/ui/Badge';
import { KpiCard } from '../../components/ui/Charts';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { Banner, CardSkeletonList, EmptyState, ErrorState, useToast } from '../../components/ui/Feedback';
import { Card, PageHeader, Screen, SectionHeader } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { colors, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { ScreenProps } from '../../navigation/types';
import { Invoice } from '../../types/api';
import { formatINR, formatTimestamp } from '../../utils/format';
import { FEE_STATUS, INVOICE_STATUS } from '../../utils/status';

/**
 * Billing (SCR-014/015): fee ledger (owed/held/paid/waived), invoices,
 * sandbox pay-initiate with idempotency key, refund request.
 * Sandbox is labelled honestly until real Razorpay is live.
 */
export default function BillingScreen(_props: ScreenProps) {
  const toast = useToast();
  const fees = useAsync(() => billingApi.feesSummary(), []);
  const invoices = useAsync(() => billingApi.invoices(), []);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refundTarget, setRefundTarget] = useState<Invoice | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [payInfo, setPayInfo] = useState<string | null>(null);
  const idempotencyKeys = useRef<Record<string, string>>({});

  const reloadAll = () => {
    fees.reload();
    invoices.reload();
  };

  const pay = async (invoice: Invoice) => {
    setBusyId(invoice.id);
    setPayInfo(null);
    try {
      const key =
        idempotencyKeys.current[invoice.id] ??
        (idempotencyKeys.current[invoice.id] = newIdempotencyKey());
      const result = await billingApi.payInitiate(invoice.id, key);
      setPayInfo(
        result.sandbox
          ? `Sandbox order ban gaya: ${result.provider_order_id} · ${formatINR(result.amount_inr)}. Ye test mode hai — asal paisa nahi katega. Payment complete hone par invoice Paid dikhega.`
          : `Payment shuru: ${result.provider_order_id} · ${formatINR(result.amount_inr)}.`,
      );
      invoices.reload();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const requestRefund = async () => {
    if (!refundTarget) {
      return;
    }
    setBusyId(refundTarget.id);
    try {
      await billingApi.refundRequest(refundTarget.id, refundReason.trim());
      toast('Refund request bhej di — admin approve karega');
      setRefundTarget(null);
      setRefundReason('');
      invoices.reload();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const generate = async () => {
    setBusyId('generate');
    try {
      await billingApi.generateInvoices();
      toast('Invoices refresh ho gaye');
      invoices.reload();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const summary = fees.data;

  return (
    <Screen
      width="employer"
      refreshing={fees.isRefreshing || invoices.isRefreshing}
      onRefresh={reloadAll}>
      <PageHeader
        title="Billing"
        subtitle="Fee sirf attendance-confirmed filled shift par lagti hai. Worker ko paisa tum seedha dete ho."
      />

      {fees.isLoading ? (
        <CardSkeletonList count={1} />
      ) : fees.error ? (
        <ErrorState error={fees.error} onRetry={fees.reload} />
      ) : summary ? (
        <View style={styles.kpiRow}>
          <KpiCard label="Dena baki" value={formatINR(summary.total_owed_inr)} icon="receipt-outline" hint="Invoice me pay karna hai" />
          <KpiCard label="Contest par hold" value={formatINR(summary.total_held_inr)} icon="hourglass-outline" hint="Abhi collectible nahi" />
          <KpiCard label="Paid" value={formatINR(summary.total_paid_inr)} icon="checkmark-circle-outline" hint="Ab tak di gayi fee" />
          <KpiCard label="Waived" value={formatINR(summary.total_waived_inr)} icon="shield-checkmark-outline" hint="Admin ne maaf ki" />
        </View>
      ) : null}

      <SectionHeader
        title="Invoices"
        actionLabel="Refresh karo"
        onAction={generate}
      />
      {payInfo ? <Banner tone="info" message={payInfo} /> : null}
      {invoices.isLoading ? (
        <CardSkeletonList count={2} />
      ) : invoices.error ? (
        <ErrorState error={invoices.error} onRetry={invoices.reload} />
      ) : (invoices.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon="receipt-outline"
          title="Abhi koi invoice nahi"
          message="Worker shift par aayega aur attendance lagegi, tab fee aur invoice yahan banega."
        />
      ) : (
        <View style={styles.list}>
          {invoices.data!.map(invoice => (
            <Card key={invoice.id}>
              <View style={styles.cardTop}>
                <View>
                  {/* BH-37: payable total (fee + GST), not taxable amount */}
                  <Text style={styles.amount}>
                    {formatINR(invoice.total_amount_inr || invoice.amount_inr)}
                  </Text>
                  {invoice.gst_amount_inr > 0 ? (
                    <Text style={styles.meta}>
                      Fee {formatINR(invoice.taxable_amount_inr)} + GST{' '}
                      {invoice.gst_rate_percent}% {formatINR(invoice.gst_amount_inr)}
                    </Text>
                  ) : null}
                  <Text style={styles.meta}>
                    {invoice.fee_ids.length} fee{invoice.fee_ids.length === 1 ? '' : 's'} ·{' '}
                    {formatTimestamp(invoice.created_at)}
                    {invoice.paid_at ? ` · Paid ${formatTimestamp(invoice.paid_at)}` : ''}
                  </Text>
                </View>
                <StatusBadge meta={INVOICE_STATUS[invoice.status]} />
              </View>
              <View style={styles.actionRow}>
                {['unpaid', 'failed'].includes(invoice.status) ? (
                  <Button
                    label={invoice.status === 'failed' ? 'Payment dobara try karo' : 'Pay karo (sandbox)'}
                    size="sm"
                    icon="card-outline"
                    loading={busyId === invoice.id}
                    disabled={busyId != null}
                    onPress={() => pay(invoice)}
                    style={styles.flex}
                  />
                ) : null}
                {invoice.status === 'paid' ? (
                  <Button
                    label="Refund mango"
                    variant="secondary"
                    size="sm"
                    disabled={busyId != null}
                    onPress={() => setRefundTarget(invoice)}
                    style={styles.flex}
                  />
                ) : null}
                {invoice.status === 'pending' ? (
                  <Text style={styles.note}>
                    Payment chal raha hai — complete hote hi status badal jayega. Dobara
                    pay dabane se duplicate order nahi banega.
                  </Text>
                ) : null}
              </View>
            </Card>
          ))}
        </View>
      )}

      <SectionHeader title="Fee ledger" />
      {summary && summary.fees.length === 0 ? (
        <EmptyState
          icon="list-outline"
          title="Abhi koi fee nahi"
          message="Attendance lagte hi fee yahan dikhegi."
        />
      ) : summary ? (
        <View style={styles.list}>
          {summary.fees.slice(0, 50).map(fee => (
            <Card key={fee.id} style={styles.feeRow}>
              <View style={styles.feeText}>
                <Text style={styles.feeAmount}>{formatINR(fee.amount_inr)}</Text>
                <Text style={styles.meta}>{formatTimestamp(fee.created_at)}</Text>
                {fee.status === 'held' ? (
                  <Text style={styles.note}>{FEE_STATUS.held.hint}</Text>
                ) : null}
              </View>
              <StatusBadge meta={FEE_STATUS[fee.status]} />
            </Card>
          ))}
          {summary.fees.length > 50 ? (
            <Text style={styles.note}>Pehli 50 fees dikh rahi hain (total {summary.fees.length}).</Text>
          ) : null}
        </View>
      ) : null}

      <Dialog
        visible={refundTarget != null}
        title="Refund mango"
        onClose={() => setRefundTarget(null)}>
        <Text style={styles.dialogHint}>
          {refundTarget ? `${formatINR(refundTarget.amount_inr)} ke invoice ka refund admin review ke baad hoga.` : ''}
        </Text>
        <TextField
          label="Wajah"
          value={refundReason}
          onChangeText={setRefundReason}
          placeholder="jaise: Fee galti se do baar lag gayi"
          maxLength={1000}
          multiline
        />
        <Button
          label="Refund request bhejo"
          loading={busyId === refundTarget?.id}
          onPress={requestRefund}
        />
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[3] },
  list: { gap: spacing[3] },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing[3],
  },
  amount: { fontSize: 22, fontWeight: '800', color: colors.textPrimary },
  meta: { ...typography.bodySmall, color: colors.textSecondary, marginTop: 2 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginTop: spacing[3] },
  flex: { flex: 1, minWidth: 160 },
  note: { ...typography.bodySmall, color: colors.textSecondary },
  feeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing[3] },
  feeText: { flex: 1, gap: 1 },
  feeAmount: { ...typography.subtitle, fontWeight: '700', color: colors.textPrimary },
  dialogHint: { ...typography.body, color: colors.textSecondary, marginBottom: spacing[4] },
});
