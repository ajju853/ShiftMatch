import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { apiErrorMessage } from '../../api/client';
import { shiftsApi } from '../../api/shifts';
import { Avatar, Badge, MatchScoreBadge, StatusBadge, VerifiedBadge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Banner, CardSkeletonList, ErrorState, useToast } from '../../components/ui/Feedback';
import { Card, PageHeader, Screen, SectionHeader } from '../../components/ui/Screen';
import { SafetyActions } from '../../components/domain/SafetyActions';
import { CategoryArt } from '../../components/swipe/CategoryArt';
import { borderRadius, colors, palette, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { ScreenProps } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { SwipeAction } from '../../types/api';
import { formatINR, formatShiftDateLong, formatTimeRange } from '../../utils/format';
import { CATEGORY_LABEL, SHIFT_STATUS } from '../../utils/status';

/**
 * Shift detail (SCR-006/028): verified employer, pay, date/time IST, area,
 * skills, spots. No fake distance/rating — only fields the API returns.
 * Apply = application; booking only after employer accept + reconfirm.
 */
export default function ShiftDetailScreen({ navigation, params }: ScreenProps) {
  const toast = useToast();
  const user = useAuthStore(s => s.user);
  const shiftId = params.shiftId ?? '';
  const { data: shift, error, isLoading, reload } = useAsync(
    () => shiftsApi.get(shiftId),
    [shiftId],
  );
  const [busy, setBusy] = useState<SwipeAction | null>(null);
  const [applied, setApplied] = useState<string | null>(null);
  const [safetyOpen, setSafetyOpen] = useState(false);

  const swipe = async (action: SwipeAction) => {
    if (!shift || busy) {
      return;
    }
    setBusy(action);
    try {
      const result = await shiftsApi.swipe(shift.id, action);
      if (action === 'pass') {
        toast('Pass kar diya', 'info');
        navigation.goBack();
      } else {
        setApplied(result.match_status ?? 'pending_employer');
        toast('Request bhej di! Employer accept kare to match hoga.');
      }
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  if (isLoading) {
    return (
      <Screen width="worker">
        <PageHeader title="Shift detail" onBack={navigation.goBack} />
        <CardSkeletonList count={2} />
      </Screen>
    );
  }
  if (error || !shift) {
    return (
      <Screen width="worker">
        <PageHeader title="Shift detail" onBack={navigation.goBack} />
        {error ? (
          <ErrorState
            error={error}
            onRetry={reload}
            title={error.kind === 'not_found' ? 'Shift nahi mili / band ho gayi' : undefined}
          />
        ) : null}
      </Screen>
    );
  }

  const employer = shift.employer_business_name || shift.employer_name || 'Employer';
  const spotsLeft = Math.max(shift.slots - shift.slots_filled, 0);
  const isWorker = user?.role === 'worker';

  const fact = (icon: string, label: string, value: string) => (
    <View style={styles.fact}>
      <Ionicons name={icon} size={19} color={colors.primary} />
      <View style={styles.factText}>
        <Text style={styles.factLabel}>{label}</Text>
        <Text style={styles.factValue}>{value}</Text>
      </View>
    </View>
  );

  return (
    <Screen width="worker">
      <PageHeader title="Shift detail" onBack={navigation.goBack} />

      <View style={styles.hero}>
        <View style={styles.heroArt}>
          <CategoryArt category={shift.category} employerName={employer} height={170} />
          {shift.score != null ? (
            <View style={styles.matchPill}>
              <Ionicons name="sparkles" size={14} color={palette.success[300]} />
              <Text style={styles.matchPillText}>{Math.round(shift.score)}% match</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.heroBody}>
        <View style={styles.heroTop}>
          <Avatar name={employer} photoUrl={shift.employer_photo_url} size={54} />
          <View style={styles.heroEmployer}>
            <View style={styles.employerRow}>
              <Text style={styles.employerName}>{employer}</Text>
              {shift.employer_is_verified ? <VerifiedBadge /> : null}
            </View>
            <Text style={styles.heroCategory}>
              {CATEGORY_LABEL[shift.category]}
              {shift.employer_is_verified ? ' · Verified employer' : ' · Verification pending'}
            </Text>
          </View>
          {shift.score != null ? <MatchScoreBadge score={shift.score} /> : null}
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {shift.title}
        </Text>
        <View style={styles.payRow}>
          <Text style={styles.pay}>{formatINR(shift.pay_inr)}</Text>
          <Text style={styles.payUnit}>per shift · employer seedha pay karega</Text>
        </View>
        <View style={styles.badgeRow}>
          <StatusBadge meta={SHIFT_STATUS[shift.status]} />
          <Badge
            label={spotsLeft > 0 ? `${spotsLeft} spots baki` : 'Slots full — standby milega'}
            tone={spotsLeft > 0 ? 'success' : 'warning'}
          />
        </View>
        </View>
      </View>

      <Card style={styles.factsCard}>
        {fact('calendar-outline', 'Date', formatShiftDateLong(shift.date))}
        {fact('time-outline', 'Time', formatTimeRange(shift.start_time, shift.end_time))}
        {fact(
          'location-outline',
          'Jagah',
          `${shift.distance_km != null ? `~${shift.distance_km} km · ` : ''}${shift.area}, ${shift.city} (exact reporting jagah match ke baad chat me milegi)`,
        )}
        {fact('people-outline', 'Slots', `${shift.slots_filled}/${shift.slots} bhare`)}
        {shift.language ? fact('chatbubbles-outline', 'Language', shift.language) : null}
      </Card>

      {shift.score != null && shift.score_breakdown.length > 0 ? (
        <>
          <SectionHeader title={`Match score ${Math.round(shift.score)}% — kyun?`} />
          <Card style={styles.breakdownCard}>
            {shift.score_breakdown.map(component => (
              <View
                key={component.key}
                style={styles.breakdownRow}
                accessibilityLabel={`${component.label}: ${component.points} of ${component.max_points}. ${component.detail}`}>
                <View style={styles.breakdownText}>
                  <Text style={styles.breakdownLabel}>{component.label}</Text>
                  <Text style={styles.breakdownDetail}>{component.detail}</Text>
                </View>
                <Text style={styles.breakdownPoints}>
                  {Math.round(component.points)}/{component.max_points}
                </Text>
              </View>
            ))}
            <Text style={styles.breakdownNote}>
              Score sirf ranking ke liye hai — booking employer ke accept aur
              tumhare reconfirm ke baad hi pakki hoti hai.
            </Text>
          </Card>
        </>
      ) : null}

      {shift.description ? (
        <>
          <SectionHeader title="About this shift" />
          <Card>
            <Text style={styles.description}>{shift.description}</Text>
          </Card>
        </>
      ) : null}

      {shift.required_skills.length > 0 ? (
        <>
          <SectionHeader title="Skills required" />
          <View style={styles.badgeRow}>
            {shift.required_skills.map(skill => (
              <Badge key={skill} label={skill} tone="primary" />
            ))}
          </View>
        </>
      ) : null}

      {isWorker ? (
        <View style={styles.applyBlock}>
          {applied ? (
            <>
              <Banner
                tone="success"
                message="Request bhej di hai. Ye abhi booking nahi hai — employer accept kare to match hoga, phir tum reconfirm karoge."
              />
              <Button
                label="Applications dekho"
                onPress={() => navigation.navigate('Applications')}
              />
            </>
          ) : shift.status === 'paused' ? (
            <Banner
              tone="warning"
              message="Employer ne ye shift filhaal pause ki hai — resume hote hi apply kar sakoge."
            />
          ) : shift.status !== 'open' ? (
            <Banner tone="warning" message="Ye shift ab open nahi hai, apply nahi kar sakte." />
          ) : (
            <>
              <Button
                label="Apply Now"
                icon="heart"
                loading={busy === 'like'}
                disabled={busy != null}
                onPress={() => swipe('like')}
                testID="apply-shift"
              />
              <View style={styles.applyRow}>
                <Button
                  label="Super like"
                  variant="secondary"
                  icon="star"
                  loading={busy === 'super_like'}
                  disabled={busy != null}
                  onPress={() => swipe('super_like')}
                  style={styles.flex}
                />
                <Button
                  label="Pass"
                  variant="ghost"
                  icon="close"
                  loading={busy === 'pass'}
                  disabled={busy != null}
                  onPress={() => swipe('pass')}
                  style={styles.flex}
                />
              </View>
              <Text style={styles.applyHint}>
                Super like se tumhari application employer ko pehle dikhti hai. Dono
                hi haal me booking employer ke accept ke baad hi pakki hoti hai.
              </Text>
            </>
          )}
        </View>
      ) : null}
      {isWorker ? (
        <View style={styles.safetyRow}>
          <Button
            label="Employer ko report / block karo"
            variant="ghost"
            size="sm"
            icon="shield-outline"
            onPress={() => setSafetyOpen(true)}
          />
        </View>
      ) : null}
      <SafetyActions
        target={
          safetyOpen
            ? { userId: shift.employer_id, name: employer, shiftId: shift.id }
            : null
        }
        onClose={() => setSafetyOpen(false)}
        onBlocked={() => navigation.goBack()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: colors.surface,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    marginBottom: spacing[4],
  },
  heroArt: { height: 170 },
  matchPill: {
    position: 'absolute',
    left: spacing[4],
    bottom: spacing[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(8,10,32,0.82)',
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing[3],
    paddingVertical: 7,
  },
  matchPillText: { fontSize: 14, fontWeight: '800', color: colors.textInverse },
  heroBody: { padding: spacing[5], gap: spacing[3] },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: spacing[3] },
  heroEmployer: { flex: 1, gap: 2 },
  employerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], flexWrap: 'wrap' },
  employerName: { ...typography.subtitle, fontWeight: '700', color: colors.textPrimary },
  heroCategory: { ...typography.body, color: colors.textSecondary },
  title: { ...typography.h3, color: colors.textPrimary },
  payRow: { flexDirection: 'row', alignItems: 'baseline', gap: spacing[2], flexWrap: 'wrap' },
  pay: { fontSize: 32, fontWeight: '800', color: colors.primary },
  payUnit: { ...typography.body, color: colors.textSecondary },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  factsCard: { gap: spacing[1] },
  fact: { flexDirection: 'row', gap: spacing[3], paddingVertical: spacing[2], alignItems: 'flex-start' },
  factText: { flex: 1, gap: 1 },
  factLabel: {
    ...typography.bodySmall,
    fontWeight: '700',
    color: colors.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  factValue: { ...typography.body, fontSize: 15, color: colors.textPrimary },
  description: { ...typography.body, fontSize: 15, color: colors.textPrimary },
  breakdownCard: { gap: spacing[2] },
  breakdownRow: {
    flexDirection: 'row',
    gap: spacing[3],
    alignItems: 'flex-start',
    paddingVertical: spacing[1],
  },
  breakdownText: { flex: 1, gap: 1 },
  breakdownLabel: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
  breakdownDetail: { ...typography.bodySmall, color: colors.textSecondary },
  breakdownPoints: {
    ...typography.body,
    fontWeight: '800',
    color: colors.primary,
    minWidth: 44,
    textAlign: 'right',
  },
  breakdownNote: { ...typography.bodySmall, color: colors.textTertiary, marginTop: spacing[1] },
  applyBlock: { marginTop: spacing[6], gap: spacing[3] },
  applyRow: { flexDirection: 'row', gap: spacing[3] },
  flex: { flex: 1 },
  safetyRow: { alignItems: 'center', marginTop: spacing[5] },
  applyHint: { ...typography.bodySmall, color: colors.textSecondary, textAlign: 'center' },
});
