import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { apiErrorMessage } from '../../api/client';
import { matchesApi } from '../../api/matches';
import { shiftsApi } from '../../api/shifts';
import { CandidateCard, MatchCard, ShiftCard } from '../../components/domain/cards';
import { MatchCelebration } from '../../components/domain/MatchCelebration';
import { SafetyActions, SafetyTarget } from '../../components/domain/SafetyActions';
import { Button } from '../../components/ui/Button';
import { CancelReasonDialog, ConfirmDialog } from '../../components/ui/Dialog';
import { Banner, CardSkeletonList, EmptyState, ErrorState, useToast } from '../../components/ui/Feedback';
import { PageHeader, Screen, SectionHeader } from '../../components/ui/Screen';
import { Pagination } from '../../components/ui/Table';
import { colors, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { useResponsive } from '../../hooks/useResponsive';
import { ScreenProps } from '../../navigation/types';
import { Candidate, Match, Shift } from '../../types/api';
import { daysUntilIST, formatINR, formatPhone, formatShiftDate, formatTimeRange, formatTimestamp } from '../../utils/format';
import { useAuthStore } from '../../store/authStore';
import { Chip } from '../../components/ui/Select';

const CANDIDATE_PAGE = 20;

/**
 * Shift manage (SCR-012 detail): applicants (public profile only),
 * accept/reject (standby aware), matched workers + attendance (fee warning),
 * edit/duplicate/cancel-with-reason.
 */
export default function ShiftManageScreen({ navigation, params }: ScreenProps) {
  const toast = useToast();
  const user = useAuthStore(s => s.user);
  const { isDesktop } = useResponsive();
  const shiftId = params.shiftId ?? '';
  const [candidatePage, setCandidatePage] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [attendanceTarget, setAttendanceTarget] = useState<{ match: Match; attended: boolean } | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [safetyTarget, setSafetyTarget] = useState<SafetyTarget | null>(null);
  const [celebration, setCelebration] = useState<{
    workerName: string;
    workerPhoto: string | null;
    matchId: string;
    shift: Shift;
    count: number;
  } | null>(null);

  const shiftQuery = useAsync(() => shiftsApi.get(shiftId), [shiftId]);
  const candidatesQuery = useAsync(
    () => shiftsApi.candidates(shiftId, { limit: CANDIDATE_PAGE, offset: candidatePage * CANDIDATE_PAGE }),
    [shiftId, candidatePage],
  );
  const matchesQuery = useAsync(() => matchesApi.mine({ limit: 200 }), []);

  const shift = shiftQuery.data;
  const candidates = candidatesQuery.data?.items ?? [];
  const pending = candidates.filter(c => c.status === 'pending_employer');
  const standbyCandidates = candidates.filter(c => c.status === 'standby');
  const shiftMatches = (matchesQuery.data?.items ?? []).filter(
    m =>
      m.shift_id === shiftId &&
      ['matched', 'confirmed', 'attended', 'no_show', 'standby'].includes(m.status),
  );
  const canMarkAttendance = shift ? daysUntilIST(shift.date) <= 0 : false;

  const reloadAll = () => {
    shiftQuery.reload();
    candidatesQuery.reload();
    matchesQuery.reload();
  };

  const run = async (id: string, action: () => Promise<string>) => {
    setBusyId(id);
    try {
      const message = await action();
      toast(message);
      reloadAll();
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

  const candidateActions = (candidate: Candidate) => (
    <View style={styles.actionRow}>
      <Chip
        label={selectedIds.includes(candidate.match_id) ? 'Select kiya' : 'Select'}
        selected={selectedIds.includes(candidate.match_id)}
        onPress={() => toggleSelect(candidate.match_id)}
        accessibilityLabel={`${candidate.worker.name || 'Worker'} ko bulk accept ke liye select karo`}
      />
      <Button
        label="Accept karo"
        size="sm"
        icon="checkmark-circle"
        loading={busyId === candidate.match_id}
        disabled={busyId != null}
        onPress={() =>
          run(candidate.match_id, async () => {
            const result = await matchesApi.accept(candidate.match_id);
            if (result.status !== 'standby' && shift) {
              setCelebration({
                workerName: candidate.worker.name || 'Worker',
                workerPhoto: candidate.worker.photo_url,
                matchId: result.id,
                shift,
                count: 1,
              });
            }
            return result.status === 'standby'
              ? 'Slots full hain — worker standby list me gaya. Slot khaali hote hi promotion hoga.'
              : 'Match ho gaya! Chat khul gaya hai, worker se baat kar sakte ho.';
          })
        }
        style={styles.flex}
      />
      <Button
        label="Reject"
        variant="secondary"
        size="sm"
        disabled={busyId != null}
        onPress={() =>
          run(candidate.match_id, async () => {
            await matchesApi.reject(candidate.match_id);
            return 'Reject kar diya — worker ko khabar gayi.';
          })
        }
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
            shiftId,
          })
        }
      />
    </View>
  );

  const doBulkAccept = () =>
    run('bulk', async () => {
      const result = await matchesApi.bulkAccept(shiftId, selectedIds);
      setBulkOpen(false);
      const first = pending.find(c => c.match_id === selectedIds[0]);
      if (shift && first) {
        setCelebration({
          workerName:
            result.accepted_count > 1
              ? `${first.worker.name || 'Worker'} + ${result.accepted_count - 1} aur`
              : first.worker.name || 'Worker',
          workerPhoto: first.worker.photo_url,
          matchId: result.accepted[0]?.id ?? first.match_id,
          shift,
          count: result.accepted_count,
        });
      }
      setSelectedIds([]);
      return `${result.accepted_count} worker match ho gaye!`;
    });

  return (
    <Screen width="employer" refreshing={shiftQuery.isRefreshing} onRefresh={reloadAll}>
      <PageHeader title="Shift manage karo" onBack={navigation.goBack} />
      {shiftQuery.isLoading ? (
        <CardSkeletonList count={2} />
      ) : shiftQuery.error || !shift ? (
        shiftQuery.error ? <ErrorState error={shiftQuery.error} onRetry={reloadAll} /> : null
      ) : (
        <>
          <ShiftCard shift={shift} showStatus />
          {shift.status === 'paused' ? (
            <Banner
              tone="warning"
              message="Shift paused hai — workers ko feed me nahi dikh rahi aur naye accept band hain. Existing applications safe hain; resume karte hi sab wapas chalega."
            />
          ) : null}
          {shift.status === 'hidden' ? (
            <Banner
              tone="warning"
              message="Admin ne ye shift hide ki hai — workers ko feed me nahi dikh rahi. Dispute se baat karo agar galti lagti hai."
            />
          ) : null}
          <View style={styles.actionRow}>
            {shift.status === 'open' ? (
              <>
                <Button
                  label="Edit karo"
                  variant="secondary"
                  icon="create-outline"
                  onPress={() => navigation.navigate('ShiftForm', { editShiftId: shift.id })}
                  style={styles.flex}
                />
                <Button
                  label="Duplicate"
                  variant="secondary"
                  icon="copy-outline"
                  onPress={() => navigation.navigate('ShiftForm', { duplicateShiftId: shift.id })}
                  style={styles.flex}
                />
                <Button
                  label="Pause karo"
                  variant="secondary"
                  icon="pause-circle-outline"
                  loading={busyId === 'pause'}
                  disabled={busyId != null}
                  onPress={() =>
                    run('pause', async () => {
                      await shiftsApi.pause(shift.id);
                      return 'Shift pause ho gayi — feed se hat gayi, applications safe hain.';
                    })
                  }
                  style={styles.flex}
                />
                <Button
                  label="Shift cancel karo"
                  variant="destructive"
                  onPress={() => setCancelOpen(true)}
                  style={styles.flex}
                />
              </>
            ) : shift.status === 'paused' ? (
              <>
                <Button
                  label="Resume karo"
                  icon="play-circle-outline"
                  loading={busyId === 'resume'}
                  disabled={busyId != null}
                  onPress={() =>
                    run('resume', async () => {
                      await shiftsApi.resume(shift.id);
                      return 'Shift resume ho gayi — feed me wapas dikh rahi hai.';
                    })
                  }
                  style={styles.flex}
                />
                <Button
                  label="Duplicate"
                  variant="secondary"
                  icon="copy-outline"
                  onPress={() => navigation.navigate('ShiftForm', { duplicateShiftId: shift.id })}
                  style={styles.flex}
                />
                <Button
                  label="Shift cancel karo"
                  variant="destructive"
                  onPress={() => setCancelOpen(true)}
                  style={styles.flex}
                />
              </>
            ) : (
              <Button
                label="Isi jaisi nayi shift"
                icon="copy-outline"
                onPress={() => navigation.navigate('ShiftForm', { duplicateShiftId: shift.id })}
                style={styles.flex}
              />
            )}
          </View>

          <View style={[styles.columns, isDesktop && styles.columnsDesktop]}>
            <View style={styles.column}>
              <SectionHeader title={`Applicants (${pending.length} pending)`} />
              <Text style={styles.privacyNote}>
                Match se pehle sirf public profile dikhta hai — phone number accept
                ke baad hi milta hai.
              </Text>
              {candidatesQuery.isLoading ? (
                <CardSkeletonList count={2} />
              ) : candidatesQuery.error ? (
                <ErrorState error={candidatesQuery.error} onRetry={candidatesQuery.reload} />
              ) : pending.length === 0 && standbyCandidates.length === 0 ? (
                <EmptyState
                  icon="people-outline"
                  title="Abhi koi applicant nahi"
                  message="Shift feed me dikh rahi hai. Worker apply kare to yahan score ke hisaab se dikhega."
                />
              ) : (
                <View style={styles.list}>
                  {pending.length > 1 && shift.status === 'open' ? (
                    <View style={styles.bulkBar}>
                      <Text style={styles.bulkText}>
                        {selectedIds.length > 0
                          ? `${selectedIds.length} select kiye — ek saath accept karo (atomic)`
                          : 'Bulk accept: workers select karo, sab ek saath match honge'}
                      </Text>
                      <Button
                        label={`Bulk accept (${selectedIds.length})`}
                        size="sm"
                        icon="people"
                        disabled={selectedIds.length === 0 || busyId != null}
                        onPress={() => setBulkOpen(true)}
                      />
                    </View>
                  ) : null}
                  {pending.map(candidate => (
                    <CandidateCard
                      key={candidate.match_id}
                      candidate={candidate}
                      footer={candidateActions(candidate)}
                    />
                  ))}
                  {standbyCandidates.map(candidate => (
                    <CandidateCard
                      key={candidate.match_id}
                      candidate={candidate}
                      footer={
                        <Text style={styles.privacyNote}>
                          Standby #{candidate.standby_position ?? '—'} — slot khaali hote hi
                          promotion hoga.
                        </Text>
                      }
                    />
                  ))}
                  <Pagination
                    page={candidatePage}
                    pageSize={CANDIDATE_PAGE}
                    total={candidatesQuery.data?.total ?? 0}
                    onPageChange={setCandidatePage}
                  />
                </View>
              )}
            </View>

            <View style={styles.column}>
              <SectionHeader title={`Matched workers (${shiftMatches.length})`} />
              {matchesQuery.isLoading ? (
                <CardSkeletonList count={2} />
              ) : shiftMatches.length === 0 ? (
                <EmptyState
                  icon="checkmark-circle-outline"
                  title="Abhi koi matched worker nahi"
                  message="Applicant accept karte hi worker yahan aayega aur chat khul jayega."
                />
              ) : (
                <View style={styles.list}>
                  {shiftMatches.map(match => (
                    <MatchCard
                      key={match.id}
                      match={match}
                      counterpartLabel={match.counterpart_name || 'Worker'}
                      footer={
                        <View style={styles.matchFooter}>
                          {match.counterpart_phone ? (
                            <Text style={styles.phone}>
                              Worker: {formatPhone(match.counterpart_phone)}
                            </Text>
                          ) : null}
                          {match.checked_in_at ? (
                            <Text style={styles.privacyNote}>
                              Check-in: {formatTimestamp(match.checked_in_at)}
                              {match.checked_out_at
                                ? ` · Check-out: ${formatTimestamp(match.checked_out_at)}`
                                : ' · abhi shift par hai'}
                            </Text>
                          ) : null}
                          {match.attendance_contest_deadline &&
                          (match.status === 'attended' || match.status === 'no_show') ? (
                            <Banner
                              tone="info"
                              message="Worker attendance contest kar sakta hai — contest ho to fee hold ho jayegi aur khabar aayegi."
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
                            {['matched', 'confirmed'].includes(match.status) ? (
                              canMarkAttendance ? (
                                <>
                                  <Button
                                    label="Aaya — attendance"
                                    size="sm"
                                    icon="checkmark-circle"
                                    disabled={busyId != null}
                                    onPress={() => setAttendanceTarget({ match, attended: true })}
                                    style={styles.flex}
                                  />
                                  <Button
                                    label="Nahi aaya"
                                    variant="secondary"
                                    size="sm"
                                    disabled={busyId != null}
                                    onPress={() => setAttendanceTarget({ match, attended: false })}
                                    style={styles.flex}
                                  />
                                </>
                              ) : (
                                <Text style={styles.privacyNote}>
                                  Attendance shift wale din lagegi.
                                </Text>
                              )
                            ) : null}
                          </View>
                        </View>
                      }
                    />
                  ))}
                </View>
              )}
            </View>
          </View>

          <CancelReasonDialog
            visible={cancelOpen}
            title="Shift cancel karein?"
            message="Pending, matched, confirmed aur standby — sab cancel ho jayenge aur har worker ko turant khabar jayegi. Booked shift start ke 12 ghante ke andar cancel karna 'late cancellation' record hota hai."
            confirmLabel="Haan, shift cancel karo"
            loading={busyId === shift.id}
            onClose={() => setCancelOpen(false)}
            onConfirm={input => {
              run(shift.id, async () => {
                await shiftsApi.cancel(shift.id, input);
                setCancelOpen(false);
                navigation.navigate('Shifts');
                return 'Shift cancel ho gayi — workers ko khabar gayi.';
              });
            }}
          />

          <ConfirmDialog
            visible={bulkOpen}
            title={`${selectedIds.length} workers ko ek saath accept karein?`}
            message="Sab ek saath match honge. Atomic hai — capacity, block ya timing clash ho to koi bhi accept nahi hoga."
            confirmLabel="Haan, sab accept karo"
            loading={busyId === 'bulk'}
            onClose={() => setBulkOpen(false)}
            onConfirm={() => {
              doBulkAccept().catch(() => setBulkOpen(false));
            }}
          />
          <SafetyActions
            target={safetyTarget}
            onClose={() => setSafetyTarget(null)}
            onBlocked={() => {
              setSelectedIds([]);
              reloadAll();
            }}
          />
          {celebration ? (
            <MatchCelebration
              visible
              title={celebration.count > 1 ? `${celebration.count} match ho gaye!` : 'Match ho gaya!'}
              subtitle="Worker ko khabar gayi hai. Chat me reporting time aur jagah confirm kar do."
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
              secondaryLabel="Shift manage karo"
              onSecondary={() => setCelebration(null)}
            />
          ) : null}

          <ConfirmDialog
            visible={attendanceTarget != null}
            title={attendanceTarget?.attended ? 'Attendance lagayein?' : 'No-show lagayein?'}
            message={
              attendanceTarget?.attended
                ? 'Worker aaya tha — attendance lagte hi ShiftMatch fee ledger me jud jayegi (invoice me aayegi). Worker 48 ghante me contest kar sakta hai, tab fee hold ho jayegi.'
                : 'Worker nahi aaya — koi fee nahi lagegi, par worker ki show-up rate giregi. Worker 48 ghante me contest kar sakta hai.'
            }
            confirmLabel={attendanceTarget?.attended ? 'Haan, aaya tha' : 'Haan, nahi aaya'}
            destructive={!attendanceTarget?.attended}
            loading={busyId === attendanceTarget?.match.id}
            onClose={() => setAttendanceTarget(null)}
            onConfirm={() => {
              if (!attendanceTarget) {
                return;
              }
              const { match, attended } = attendanceTarget;
              run(match.id, async () => {
                await matchesApi.attendance(match.id, attended);
                setAttendanceTarget(null);
                return attended
                  ? 'Attendance lag gayi — fee ledger me jud gayi.'
                  : 'No-show lag gaya — koi fee nahi bani.';
              });
            }}
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginTop: spacing[3] },
  flex: { flex: 1, minWidth: 130 },
  columns: { gap: spacing[2] },
  columnsDesktop: { flexDirection: 'row', gap: spacing[6], alignItems: 'flex-start' },
  column: { flex: 1 },
  list: { gap: spacing[3] },
  privacyNote: { ...typography.bodySmall, color: colors.textSecondary, marginBottom: spacing[3] },
  matchFooter: { gap: spacing[2] },
  bulkBar: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: spacing[4],
    gap: spacing[3],
  },
  bulkText: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
  phone: { ...typography.body, fontWeight: '600', color: colors.primary },
});
