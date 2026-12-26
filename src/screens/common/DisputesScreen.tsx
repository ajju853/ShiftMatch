import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { disputesApi } from '../../api/matches';
import { apiErrorMessage } from '../../api/client';
import { StatusBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Dialog } from '../../components/ui/Dialog';
import { CardSkeletonList, EmptyState, ErrorState, useToast } from '../../components/ui/Feedback';
import { Card, PageHeader, Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { colors, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { ScreenProps } from '../../navigation/types';
import { formatRelative } from '../../utils/format';
import { DISPUTE_STATUS } from '../../utils/status';

/** My disputes + create (SCR-020). Attendance contests appear here too. */
export default function DisputesScreen({ navigation, params }: ScreenProps) {
  const toast = useToast();
  const [createOpen, setCreateOpen] = useState(!!params.matchId);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const { data, error, isLoading, isRefreshing, reload } = useAsync(
    () => disputesApi.mine({ limit: 100 }),
    [],
  );

  const submit = async () => {
    if (subject.trim().length < 3 || subject.trim().length > 160) {
      setFormError('Subject 3–160 akshar ka rakho');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await disputesApi.create({
        subject: subject.trim(),
        description: description.trim(),
        ...(params.matchId ? { match_id: params.matchId } : {}),
      });
      setCreateOpen(false);
      setSubject('');
      setDescription('');
      toast('Dispute ban gaya — admin review karega');
      await reload();
    } catch (e) {
      setFormError(apiErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen width="worker" refreshing={isRefreshing} onRefresh={reload}>
      <PageHeader
        title="Mere disputes"
        subtitle="Shikayat aur attendance contest ka status"
        onBack={navigation.canGoBack ? navigation.goBack : undefined}
        right={
          <Button label="Naya dispute" size="sm" icon="add" onPress={() => setCreateOpen(true)} />
        }
      />
      {isLoading ? (
        <CardSkeletonList />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon="flag-outline"
          title="Koi dispute nahi hai"
          message="Kisi booking, payment ya vyavhaar par dikkat ho to dispute banao. Admin dono taraf dekh kar faisla karta hai."
          actionLabel="Dispute banao"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <View style={styles.list}>
          {data.items.map(dispute => (
            <Card key={dispute.id}>
              <View style={styles.cardTop}>
                <Text style={styles.subject}>{dispute.subject}</Text>
                <StatusBadge meta={DISPUTE_STATUS[dispute.status]} />
              </View>
              <Text style={styles.meta}>
                {dispute.type === 'attendance_contest' ? 'Attendance contest' : 'General dispute'} ·{' '}
                {formatRelative(dispute.created_at)}
              </Text>
              {dispute.description ? (
                <Text style={styles.description}>{dispute.description}</Text>
              ) : null}
              {dispute.resolution ? (
                <View style={styles.resolution}>
                  <Text style={styles.resolutionLabel}>Admin ka faisla</Text>
                  <Text style={styles.description}>{dispute.resolution}</Text>
                </View>
              ) : dispute.status === 'open' ? (
                <Text style={styles.description}>Review chal raha hai — faisla aate hi notification aayegi.</Text>
              ) : null}
            </Card>
          ))}
        </View>
      )}

      <Dialog visible={createOpen} title="Naya dispute" onClose={() => setCreateOpen(false)}>
        <Text style={styles.dialogHint}>
          Kya hua, saaf likho. {params.matchId ? 'Ye dispute is booking se jud jayega.' : ''}
        </Text>
        <TextField
          label="Subject"
          value={subject}
          onChangeText={setSubject}
          placeholder="jaise: Payment time par nahi mila"
          maxLength={160}
        />
        <TextField
          label="Detail"
          value={description}
          onChangeText={setDescription}
          placeholder="Date, shift aur kya hua — sab likho"
          maxLength={2000}
          multiline
        />
        {formError ? (
          <Text style={styles.errorText} accessibilityLiveRegion="polite">
            {formError}
          </Text>
        ) : null}
        <Button label="Dispute bhejo" loading={submitting} onPress={submit} />
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing[3] },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing[3],
  },
  subject: { ...typography.subtitle, fontWeight: '600', color: colors.textPrimary, flex: 1 },
  meta: { ...typography.bodySmall, color: colors.textTertiary, marginTop: 2 },
  description: { ...typography.body, color: colors.textSecondary, marginTop: spacing[2] },
  resolution: {
    marginTop: spacing[3],
    backgroundColor: colors.successBackground,
    borderRadius: 10,
    padding: spacing[3],
  },
  resolutionLabel: { ...typography.bodySmall, fontWeight: '700', color: colors.successDark },
  dialogHint: { ...typography.body, color: colors.textSecondary, marginBottom: spacing[4] },
  errorText: { ...typography.body, color: colors.errorDark, marginBottom: spacing[3] },
});
