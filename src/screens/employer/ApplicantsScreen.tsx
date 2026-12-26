import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { apiErrorMessage } from '../../api/client';
import { matchesApi } from '../../api/matches';
import { shiftsApi } from '../../api/shifts';
import { CandidateCard } from '../../components/domain/cards';
import { MatchCelebration } from '../../components/domain/MatchCelebration';
import { SafetyActions, SafetyTarget } from '../../components/domain/SafetyActions';
import { Avatar } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/Dialog';
import { CardSkeletonList, EmptyState, ErrorState, useToast } from '../../components/ui/Feedback';
import { Card, PageHeader, Screen, SectionHeader } from '../../components/ui/Screen';
import { Chip, Select } from '../../components/ui/Select';
import { colors, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { ScreenProps } from '../../navigation/types';
import { Candidate, Shift } from '../../types/api';
import { daysUntilIST, formatINR, formatShiftDate, formatTimeRange } from '../../utils/format';
import { useAuthStore } from '../../store/authStore';

/**
 * Applicants across shifts: pick a shift, review its public-profile
 * candidates, accept (standby-aware) / reject. Phone only after accept.
 */
export default function ApplicantsScreen({ navigation }: ScreenProps) {
  const toast = useToast();
  const user = useAuthStore(s => s.user);
  const shiftsQuery = useAsync(() => shiftsApi.mine({ limit: 200 }), []);
  const openShifts = (shiftsQuery.data?.items ?? []).filter(
    s => (s.status === 'open' || s.status === 'paused') && daysUntilIST(s.date) >= 0,
  );
  const [selectedShiftId, setSelectedShiftId] = useState<string | null>(null);
  const activeShiftId = selectedShiftId ?? openShifts[0]?.id ?? null;
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [safetyTarget, setSafetyTarget] = useState<SafetyTarget | null>(null);
  const [celebration, setCelebration] = useState<{
    workerName: string;
    workerPhoto: string | null;
    matchId: string;
    shift: Shift;
    count: number;
  } | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const toggleCompare = (matchId: string) =>
    setCompareIds(prev =>
      prev.includes(matchId)
        ? prev.filter(id => id !== matchId)
        : prev.length >= 3
          ? prev
          : [...prev, matchId],
    );

  const candidatesQuery = useAsync(
    () =>
      activeShiftId
        ? shiftsApi.candidates(activeShiftId, { limit: 100 })
        : Promise.resolve({ items: [] as Candidate[], total: 0 }),
    [activeShiftId],
  );
  const activeShift = openShifts.find(s => s.id === activeShiftId) ?? null;
  const pending = (candidatesQuery.data?.items ?? []).filter(c => c.status === 'pending_employer');
  const standby = (candidatesQuery.data?.items ?? []).filter(c => c.status === 'standby');

  const act = async (candidate: Candidate, action: 'accept' | 'reject') => {
    setBusyId(candidate.match_id);
    try {
      if (action === 'accept') {
        const result = await matchesApi.accept(candidate.match_id);
        if (result.status === 'standby') {
          toast('Slots full — worker standby me gaya.');
        } else if (activeShift) {
          setCelebration({
            workerName: candidate.worker.name || 'Worker',
            workerPhoto: candidate.worker.photo_url,
            matchId: result.id,
            shift: activeShift,
            count: 1,
          });
        } else {
          toast('Match ho gaya! Chat khul gaya hai.');
        }
      } else {
        await matchesApi.reject(candidate.match_id);
        toast('Reject kar diya.');
      }
      candidatesQuery.reload();
      shiftsQuery.reload();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const toggleSelect = (matchId: string) =>
    setSelectedIds(prev =>
      prev.includes(matchId) ? prev.filter(id => id !== matchId) : [...prev, matchId],
    );
  const slotsLeft = activeShift ? Math.max(activeShift.slots - activeShift.slots_filled, 0) : 0;

  const doBulkAccept = async () => {
    if (!activeShiftId || selectedIds.length === 0 || bulkBusy) {
      return;
    }
    setBulkBusy(true);
    try {
      const result = await matchesApi.bulkAccept(activeShiftId, selectedIds);
      setBulkOpen(false);
      const first = pending.find(c => c.match_id === selectedIds[0]);
      if (activeShift && first) {
        setCelebration({
          workerName:
            result.accepted_count > 1
              ? `${first.worker.name || 'Worker'} + ${result.accepted_count - 1} aur`
              : first.worker.name || 'Worker',
          workerPhoto: first.worker.photo_url,
          matchId: result.accepted[0]?.id ?? first.match_id,
          shift: activeShift,
          count: result.accepted_count,
        });
      } else {
        toast(`${result.accepted_count} worker match ho gaye!`);
      }
      setSelectedIds([]);
      candidatesQuery.reload();
      shiftsQuery.reload();
    } catch (e) {
      // Atomic: kuch bhi accept nahi hua — wajah saaf batao.
      toast(`Bulk accept nahi hua, koi bhi accept nahi hua: ${apiErrorMessage(e)}`, 'error');
      setBulkOpen(false);
    } finally {
      setBulkBusy(false);
    }
  };

  return (
    <Screen width="employer" refreshing={shiftsQuery.isRefreshing} onRefresh={shiftsQuery.reload}>
      <PageHeader
        title="Applicants"
        subtitle="Public profile hi dikhta hai — phone accept ke baad"
      />
      {shiftsQuery.isLoading ? (
        <CardSkeletonList />
      ) : shiftsQuery.error ? (
        <ErrorState error={shiftsQuery.error} onRetry={shiftsQuery.reload} />
      ) : openShifts.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="Koi active shift nahi"
          message="Shift post karo, applicants yahan score ke hisaab se dikhenge."
          actionLabel="Shift post karo"
          onAction={() => navigation.navigate('ShiftForm')}
        />
      ) : (
        <>
          <Select
            label="Shift chuno"
            value={activeShiftId}
            onChange={setSelectedShiftId}
            options={openShifts.map(s => ({
              value: s.id,
              label: `${s.title} · ${formatShiftDate(s.date)} · ${s.slots_filled}/${s.slots} bhare`,
            }))}
          />
          {activeShift?.status === 'paused' ? (
            <Text style={styles.pausedNote}>
              Ye shift paused hai — applicants dikh rahe hain, par accept resume ke
              baad hi hoga. Shifts me jaakar resume karo.
            </Text>
          ) : null}
          <SectionHeader title={`Pending applicants (${pending.length})`} />
          {pending.length > 1 && activeShift?.status === 'open' ? (
            <View style={styles.bulkBar}>
              <Text style={styles.bulkText}>
                {selectedIds.length > 0
                  ? `${selectedIds.length} select kiye · ${slotsLeft} slot baki`
                  : `Bulk accept ke liye workers select karo · ${slotsLeft} slot baki`}
              </Text>
              <View style={styles.bulkActions}>
                <Button
                  label="Top select karo"
                  variant="secondary"
                  size="sm"
                  disabled={slotsLeft === 0}
                  onPress={() =>
                    setSelectedIds(pending.slice(0, Math.max(slotsLeft, 0)).map(c => c.match_id))
                  }
                />
                <Button
                  label={`Bulk accept (${selectedIds.length})`}
                  size="sm"
                  icon="people"
                  disabled={selectedIds.length === 0 || bulkBusy}
                  onPress={() => setBulkOpen(true)}
                />
              </View>
            </View>
          ) : null}
          {candidatesQuery.isLoading ? (
            <CardSkeletonList count={2} />
          ) : candidatesQuery.error ? (
            <ErrorState error={candidatesQuery.error} onRetry={candidatesQuery.reload} />
          ) : pending.length === 0 && standby.length === 0 ? (
            <EmptyState
              icon="hourglass-outline"
              title="Is shift par abhi koi applicant nahi"
              message="Worker apply karte hi yahan dikhega aur notification bhi aayegi."
            />
          ) : (
            <View style={styles.list}>
              {compareIds.length >= 2 ? (
                <Card>
                  <Text style={styles.compareTitle}>
                    Worker comparison ({compareIds.length}) — sirf public profile
                  </Text>
                  <View style={styles.compareRow}>
                    {pending
                      .filter(c => compareIds.includes(c.match_id))
                      .map(c => (
                        <View key={c.match_id} style={styles.compareCol}>
                          <Avatar name={c.worker.name} photoUrl={c.worker.photo_url} size={44} />
                          <Text style={styles.compareName} numberOfLines={1}>
                            {c.worker.name || 'Worker'}
                          </Text>
                          <Text style={styles.note}>Match {Math.round(c.score)}%</Text>
                          <Text style={styles.note}>
                            Rating{' '}
                            {c.worker.rating_count > 0
                              ? `${c.worker.rating_avg?.toFixed(1)} (${c.worker.rating_count})`
                              : 'naya'}
                          </Text>
                          <Text style={styles.note}>
                            Show-up{' '}
                            {c.worker.show_up_rate != null
                              ? `${Math.round(c.worker.show_up_rate * 100)}%`
                              : '—'}
                          </Text>
                          <Text style={styles.note}>
                            Shifts {c.worker.shifts_completed}
                          </Text>
                          <Text style={styles.note}>{c.worker.area || 'Area nahi'}</Text>
                          <Text style={styles.note} numberOfLines={2}>
                            {c.worker.skills.join(', ') || 'Skills nahi'}
                          </Text>
                          <Text style={styles.note} numberOfLines={1}>
                            {c.worker.languages.join(', ') || '—'}
                          </Text>
                        </View>
                      ))}
                  </View>
                </Card>
              ) : compareIds.length === 1 ? (
                <Text style={styles.note}>
                  Ek aur worker 'Compare' karo — side-by-side comparison dikhega (max 3).
                </Text>
              ) : null}
              {pending.map(candidate => (
                <CandidateCard
                  key={candidate.match_id}
                  candidate={candidate}
                  footer={
                    <View style={styles.actionRow}>
                      <Chip
                        label={selectedIds.includes(candidate.match_id) ? 'Select kiya' : 'Select'}
                        selected={selectedIds.includes(candidate.match_id)}
                        onPress={() => toggleSelect(candidate.match_id)}
                        accessibilityLabel={`${candidate.worker.name || 'Worker'} ko bulk accept ke liye ${selectedIds.includes(candidate.match_id) ? 'hatao' : 'select karo'}`}
                      />
                      <Chip
                        label={compareIds.includes(candidate.match_id) ? 'Compare me hai' : 'Compare'}
                        selected={compareIds.includes(candidate.match_id)}
                        onPress={() => toggleCompare(candidate.match_id)}
                        accessibilityLabel={`${candidate.worker.name || 'Worker'} ko comparison me ${compareIds.includes(candidate.match_id) ? 'hatao' : 'jodo'}`}
                      />
                      <Button
                        label="Accept karo"
                        size="sm"
                        icon="checkmark-circle"
                        loading={busyId === candidate.match_id}
                        disabled={busyId != null}
                        onPress={() => act(candidate, 'accept')}
                        style={styles.flex}
                      />
                      <Button
                        label="Reject"
                        variant="secondary"
                        size="sm"
                        disabled={busyId != null}
                        onPress={() => act(candidate, 'reject')}
                        style={styles.flex}
                      />
                      <Button
                        label="Report / Block"
                        variant="ghost"
                        size="sm"
                        icon="shield-outline"
                        disabled={busyId != null}
                        onPress={() =>
                          setSafetyTarget({
                            userId: candidate.worker.id,
                            name: candidate.worker.name || 'Worker',
                            matchId: candidate.match_id,
                            shiftId: activeShiftId ?? undefined,
                          })
                        }
                      />
                    </View>
                  }
                />
              ))}
              {standby.length > 0 ? (
                <>
                  <SectionHeader title={`Standby (${standby.length})`} />
                  {standby.map(candidate => (
                    <CandidateCard
                      key={candidate.match_id}
                      candidate={candidate}
                      footer={
                        <Text style={styles.note}>
                          Standby #{candidate.standby_position ?? '—'} — slot khaali hote hi
                          automatic promotion hoga.
                        </Text>
                      }
                    />
                  ))}
                </>
              ) : null}
            </View>
          )}
        </>
      )}
      <ConfirmDialog
        visible={bulkOpen}
        title={`${selectedIds.length} workers ko ek saath accept karein?`}
        message={`Sab ek saath match honge aur chat khul jayega. Ye atomic hai — capacity, block ya timing clash ho to koi bhi accept nahi hoga aur wajah dikhegi. ${slotsLeft} slot baki hain.`}
        confirmLabel="Haan, sab accept karo"
        loading={bulkBusy}
        onClose={() => setBulkOpen(false)}
        onConfirm={doBulkAccept}
      />
      <SafetyActions
        target={safetyTarget}
        onClose={() => setSafetyTarget(null)}
        onBlocked={() => {
          candidatesQuery.reload();
          setSelectedIds([]);
        }}
      />
      {celebration ? (
        <MatchCelebration
          visible
          title={celebration.count > 1 ? `${celebration.count} match ho gaye!` : 'Match ho gaya!'}
          subtitle="Worker ko khabar gayi hai. Chat me reporting time aur jagah confirm kar do — phone number ab chat me dikhega."
          leftName={user?.business_name || user?.name || 'Tum'}
          leftPhotoUrl={user?.photo_url}
          rightName={celebration.workerName}
          rightPhotoUrl={celebration.workerPhoto}
          shiftTitle={celebration.shift.title}
          shiftMeta={`${formatShiftDate(celebration.shift.date)} · ${formatTimeRange(celebration.shift.start_time, celebration.shift.end_time)} · ${celebration.shift.area} · ${formatINR(celebration.shift.pay_inr)}`}
          primaryLabel="Chat karo"
          onPrimary={() => {
            const matchId = celebration.matchId;
            setCelebration(null);
            navigation.navigate('Chat', { matchId });
          }}
          secondaryLabel="Applicants dekho"
          onSecondary={() => setCelebration(null)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing[3] },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginTop: spacing[2] },
  flex: { flex: 1 },
  note: { ...typography.bodySmall, color: colors.textSecondary },
  compareTitle: {
    ...typography.subtitle,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing[3],
  },
  compareRow: { flexDirection: 'row', gap: spacing[3] },
  compareCol: { flex: 1, gap: 2, alignItems: 'flex-start' },
  compareName: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
  pausedNote: {
    ...typography.body,
    color: colors.warningDark,
    backgroundColor: colors.warningBackground,
    borderRadius: 14,
    padding: spacing[3],
    marginTop: spacing[3],
    fontWeight: '600',
  },
  bulkBar: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: spacing[4],
    gap: spacing[3],
    marginBottom: spacing[3],
  },
  bulkText: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
  bulkActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
});
