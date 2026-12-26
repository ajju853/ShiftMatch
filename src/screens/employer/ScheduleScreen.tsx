import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { apiErrorMessage } from '../../api/client';
import { matchesApi } from '../../api/matches';
import { MatchCard } from '../../components/domain/cards';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/Dialog';
import { Banner, CardSkeletonList, EmptyState, ErrorState, useToast } from '../../components/ui/Feedback';
import { PageHeader, Screen, SectionHeader } from '../../components/ui/Screen';
import { colors, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { ScreenProps } from '../../navigation/types';
import { Match } from '../../types/api';
import { daysUntilIST, formatPhone, formatShiftDateLong } from '../../utils/format';

/**
 * Schedule + attendance: matched/confirmed workers grouped by shift date,
 * attendance marking on/after the day, contest awareness.
 */
export default function ScheduleScreen({ navigation }: ScreenProps) {
  const toast = useToast();
  const { data, error, isLoading, isRefreshing, reload } = useAsync(
    () => matchesApi.mine({ limit: 200 }),
    [],
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkConfirm, setBulkConfirm] = useState<Match[] | null>(null);
  const [target, setTarget] = useState<{ match: Match; attended: boolean } | null>(null);

  const relevant = (data?.items ?? []).filter(m =>
    ['matched', 'confirmed', 'attended', 'no_show'].includes(m.status),
  );
  const byDate = new Map<string, Match[]>();
  relevant.forEach(m => {
    const key = m.shift?.date ?? 'unknown';
    byDate.set(key, [...(byDate.get(key) ?? []), m]);
  });
  const dates = Array.from(byDate.keys()).sort();

  const mark = async () => {
    if (!target) {
      return;
    }
    setBusyId(target.match.id);
    try {
      await matchesApi.attendance(target.match.id, target.attended);
      toast(
        target.attended
          ? 'Attendance lag gayi — fee ledger me jud gayi.'
          : 'No-show lag gaya — koi fee nahi bani.',
      );
      setTarget(null);
      reload();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusyId(null);
    }
  };

  // Bulk attendance: real per-match API calls, sequential, partial-failure honest.
  const bulkMarkAttended = async (targets: Match[]) => {
    setBulkBusy(true);
    let done = 0;
    let failed = 0;
    for (const match of targets) {
      try {
        await matchesApi.attendance(match.id, true);
        done += 1;
      } catch {
        failed += 1;
      }
    }
    setBulkBusy(false);
    setBulkConfirm(null);
    toast(
      failed === 0
        ? `${done} workers ki attendance lag gayi — fees ledger me jud gayi.`
        : `${done} ki attendance lagi, ${failed} fail hui — unhe alag se try karo.`,
      failed === 0 ? 'success' : 'error',
    );
    reload();
  };

  return (
    <Screen width="employer" refreshing={isRefreshing} onRefresh={reload}>
      <PageHeader
        title="Schedule"
        subtitle="Kaun kab aa raha hai, aur attendance yahin lagegi"
      />
      {isLoading ? (
        <CardSkeletonList />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : relevant.length === 0 ? (
        <EmptyState
          icon="calendar-outline"
          title="Schedule khaali hai"
          message="Applicant accept karte hi worker schedule me aayega."
          actionLabel="Applicants dekho"
          onAction={() => navigation.navigate('Applicants')}
        />
      ) : (
        dates.map(date => (
          <View key={date}>
            <SectionHeader
              title={
                date === 'unknown'
                  ? 'Date nahi mili'
                  : `${formatShiftDateLong(date)}${daysUntilIST(date) === 0 ? ' · Aaj' : daysUntilIST(date) === 1 ? ' · Kal' : ''}`
              }
              actionLabel={
                date !== 'unknown' &&
                daysUntilIST(date) <= 0 &&
                (byDate.get(date) ?? []).some(m =>
                  ['matched', 'confirmed'].includes(m.status),
                )
                  ? 'Sab aaye — bulk attendance'
                  : undefined
              }
              onAction={() =>
                setBulkConfirm(
                  (byDate.get(date) ?? []).filter(m =>
                    ['matched', 'confirmed'].includes(m.status),
                  ),
                )
              }
            />
            <View style={styles.list}>
              {(byDate.get(date) ?? []).map(match => {
                const canMark =
                  ['matched', 'confirmed'].includes(match.status) &&
                  match.shift != null &&
                  daysUntilIST(match.shift.date) <= 0;
                return (
                  <MatchCard
                    key={match.id}
                    match={match}
                    counterpartLabel={match.counterpart_name || 'Worker'}
                    footer={
                      <View style={styles.footer}>
                        {match.counterpart_phone ? (
                          <Text style={styles.phone}>
                            Worker: {formatPhone(match.counterpart_phone)}
                          </Text>
                        ) : null}
                        {(match.status === 'attended' || match.status === 'no_show') &&
                        match.attendance_contest_deadline ? (
                          <Banner
                            tone="info"
                            message="Worker 48 ghante ke andar attendance contest kar sakta hai; contest par fee hold ho jayegi."
                          />
                        ) : null}
                        <View style={styles.actionRow}>
                          {['matched', 'confirmed', 'attended'].includes(match.status) ? (
                            <Button
                              label="Chat"
                              variant="secondary"
                              size="sm"
                              icon="chatbubbles-outline"
                              onPress={() => navigation.navigate('Chat', { matchId: match.id })}
                              style={styles.flex}
                            />
                          ) : null}
                          {canMark ? (
                            <>
                              <Button
                                label="Aaya — attendance"
                                size="sm"
                                icon="checkmark-circle"
                                disabled={busyId != null}
                                onPress={() => setTarget({ match, attended: true })}
                                style={styles.flex}
                              />
                              <Button
                                label="Nahi aaya"
                                variant="secondary"
                                size="sm"
                                disabled={busyId != null}
                                onPress={() => setTarget({ match, attended: false })}
                                style={styles.flex}
                              />
                            </>
                          ) : ['matched', 'confirmed'].includes(match.status) ? (
                            <Text style={styles.note}>Attendance shift wale din lagegi.</Text>
                          ) : null}
                        </View>
                      </View>
                    }
                  />
                );
              })}
            </View>
          </View>
        ))
      )}

      <ConfirmDialog
        visible={bulkConfirm != null}
        title="Bulk attendance lagayein?"
        message={`${bulkConfirm?.length ?? 0} workers ko 'aaya' mark karenge — har ek par ShiftMatch fee ledger me judegi. Jo nahi aaya, use pehle alag se no-show mark karo.`}
        confirmLabel="Haan, sab aaye the"
        loading={bulkBusy}
        onClose={() => setBulkConfirm(null)}
        onConfirm={() => bulkConfirm && bulkMarkAttended(bulkConfirm)}
      />
      <ConfirmDialog
        visible={target != null}
        title={target?.attended ? 'Attendance lagayein?' : 'No-show lagayein?'}
        message={
          target?.attended
            ? 'Attendance lagte hi ShiftMatch fee ledger me jud jayegi. Worker 48 ghante me contest kar sakta hai.'
            : 'Koi fee nahi lagegi, worker ki show-up rate giregi. Worker contest kar sakta hai.'
        }
        confirmLabel={target?.attended ? 'Haan, aaya tha' : 'Haan, nahi aaya'}
        destructive={!target?.attended}
        loading={busyId === target?.match.id}
        onClose={() => setTarget(null)}
        onConfirm={mark}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing[3] },
  footer: { gap: spacing[2] },
  phone: { ...typography.body, fontWeight: '600', color: colors.primary },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  flex: { flex: 1, minWidth: 130 },
  note: { ...typography.bodySmall, color: colors.textSecondary },
});
