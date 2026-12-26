import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { apiErrorMessage } from '../../api/client';
import { matchesApi } from '../../api/matches';
import { shiftsApi } from '../../api/shifts';
import { CandidateCard, MatchCard, ShiftCard } from '../../components/domain/cards';
import { Button } from '../../components/ui/Button';
import { CancelReasonDialog, ConfirmDialog } from '../../components/ui/Dialog';
import { Banner, CardSkeletonList, EmptyState, ErrorState, useToast } from '../../components/ui/Feedback';
import { PageHeader, Screen, SectionHeader } from '../../components/ui/Screen';
import { Pagination } from '../../components/ui/Table';
import { colors, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { useResponsive } from '../../hooks/useResponsive';
import { ScreenProps } from '../../navigation/types';
import { Candidate, Match } from '../../types/api';
import { daysUntilIST, formatPhone } from '../../utils/format';

const CANDIDATE_PAGE = 20;

/**
 * Shift manage (SCR-012 detail): applicants (public profile only),
 * accept/reject (standby aware), matched workers + attendance (fee warning),
 * edit/duplicate/cancel-with-reason.
 */
export default function ShiftManageScreen({ navigation, params }: ScreenProps) {
  const toast = useToast();
  const { isDesktop } = useResponsive();
  const shiftId = params.shiftId ?? '';
  const [candidatePage, setCandidatePage] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [attendanceTarget, setAttendanceTarget] = useState<{ match: Match; attended: boolean } | null>(null);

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

  const candidateActions = (candidate: Candidate) => (
    <View style={styles.actionRow}>
      <Button
        label="Accept karo"
        size="sm"
        icon="checkmark-circle"
        loading={busyId === candidate.match_id}
        disabled={busyId != null}
        onPress={() =>
          run(candidate.match_id, async () => {
            const result = await matchesApi.accept(candidate.match_id);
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
    </View>
  );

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
  phone: { ...typography.body, fontWeight: '600', color: colors.primary },
});
