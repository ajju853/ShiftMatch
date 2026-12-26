import React, { useState } from 'react';
import { Platform, StyleSheet, Switch, Text, View } from 'react-native';
import { apiErrorMessage } from '../../api/client';
import { Button } from '../ui/Button';
import { CancelReasonDialog, Dialog } from '../ui/Dialog';
import { Banner, useToast } from '../ui/Feedback';
import { RatingStars } from '../ui/RatingStars';
import { SafetyActions } from './SafetyActions';
import { TextField } from '../ui/TextField';
import { colors, spacing, typography } from '../../constants/theme';
import { useMatchStore } from '../../store/matchStore';
import { CancelInput, Match } from '../../types/api';
import { daysUntilIST, formatPhone, formatTimestamp } from '../../utils/format';

/**
 * Worker-side match actions: reconfirm (3-day window), cancel with reason,
 * chat entry, counterpart phone (post-accept only), attendance contest
 * (48h window), rating after attended. Duplicate-submit guarded by busy.
 */
export const WorkerMatchActions: React.FC<{
  match: Match;
  onChat: (matchId: string) => void;
  onChanged?: () => void;
}> = ({ match, onChat, onChanged }) => {
  const toast = useToast();
  const { reconfirm, cancel, rate, contest, checkIn, checkOut } = useMatchStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [contestOpen, setContestOpen] = useState(false);
  const [contestText, setContestText] = useState('');
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [rated, setRated] = useState(false);
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [shareLocation, setShareLocation] = useState(false);
  const [safetyOpen, setSafetyOpen] = useState(false);

  const shift = match.shift;
  const days = shift ? daysUntilIST(shift.date) : null;
  const canReconfirm = match.status === 'matched' && days != null && days >= 0 && days <= 3;
  const reconfirmHint =
    match.status === 'matched' && days != null && days > 3
      ? `Reconfirm shift se 3 din pehle khulega (${days} din baki)`
      : null;
  const canCancel = ['pending_employer', 'matched', 'confirmed', 'standby'].includes(match.status);
  const canChat = ['matched', 'confirmed', 'attended'].includes(match.status);
  const contestDeadline = match.attendance_contest_deadline
    ? new Date(match.attendance_contest_deadline)
    : null;
  const isShiftDay = days === 0;
  const canCheckIn =
    (match.status === 'matched' || match.status === 'confirmed') &&
    isShiftDay &&
    !match.checked_in_at;
  const canCheckOut =
    !!match.checked_in_at &&
    !match.checked_out_at &&
    ['matched', 'confirmed', 'attended'].includes(match.status);
  const canContest =
    (match.status === 'attended' || match.status === 'no_show') &&
    contestDeadline != null &&
    contestDeadline.getTime() > Date.now();

  const run = async (key: string, action: () => Promise<void>, success: string) => {
    setBusy(key);
    try {
      await action();
      toast(success);
      onChanged?.();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusy(null);
    }
  };

  const doCheckIn = async () => {
    const finish = (input: { lat?: number; lng?: number; location_consent?: boolean }) =>
      run('checkin', async () => {
        await checkIn(match.id, input);
        setCheckInOpen(false);
      }, 'Check-in ho gaya — employer ko khabar gayi. Kaam shuru karo!');
    if (shareLocation && Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos =>
          finish({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            location_consent: true,
          }),
        () => {
          toast('Location nahi mili — bina location check-in kar rahe hain.', 'info');
          finish({});
        },
        { timeout: 8000 },
      );
    } else {
      finish({});
    }
  };

  return (
    <View style={styles.wrap}>
      {match.counterpart_phone ? (
        <Text style={styles.phone} accessibilityLabel={`Employer ka number ${formatPhone(match.counterpart_phone)}`}>
          Employer: {formatPhone(match.counterpart_phone)}
        </Text>
      ) : null}
      {reconfirmHint ? <Text style={styles.hint}>{reconfirmHint}</Text> : null}
      {match.checked_in_at && !match.checked_out_at ? (
        <Banner
          tone="success"
          message={`Check-in ho gaya (${formatTimestamp(match.checked_in_at)}). Shift khatm ho to check-out karna.`}
        />
      ) : null}
      {match.checked_out_at ? (
        <Banner tone="info" message={`Check-out ho gaya (${formatTimestamp(match.checked_out_at)}).`} />
      ) : null}
      {(match.status === 'matched' || match.status === 'confirmed') && days != null && days > 0 ? (
        <Text style={styles.hint}>Check-in shift wale din yahin se hoga.</Text>
      ) : null}
      {canContest && contestDeadline ? (
        <Banner
          tone="warning"
          message={`Attendance galat lagi hai to ${formatTimestamp(match.attendance_contest_deadline!)} tak contest kar sakte ho.`}
        />
      ) : null}

      <View style={styles.row}>
        {canReconfirm ? (
          <Button
            label="Main aa raha/rahi hoon"
            size="sm"
            icon="checkmark-circle"
            loading={busy === 'reconfirm'}
            disabled={busy != null}
            onPress={() =>
              run('reconfirm', async () => {
                await reconfirm(match.id);
              }, 'Booking confirmed — jaana pakka!')
            }
          />
        ) : null}
        {canChat ? (
          <Button
            label={match.unread_count > 0 ? `Chat (${match.unread_count})` : 'Chat'}
            variant="secondary"
            size="sm"
            icon="chatbubbles-outline"
            onPress={() => onChat(match.id)}
          />
        ) : null}
        {canCheckIn ? (
          <Button
            label="Check-in karo"
            size="sm"
            icon="location"
            loading={busy === 'checkin'}
            disabled={busy != null}
            onPress={() => setCheckInOpen(true)}
          />
        ) : null}
        {canCheckOut ? (
          <Button
            label="Check-out karo"
            variant="secondary"
            size="sm"
            icon="exit-outline"
            loading={busy === 'checkout'}
            disabled={busy != null}
            onPress={() =>
              run('checkout', async () => {
                await checkOut(match.id);
              }, 'Check-out ho gaya — dhanyavaad!')
            }
          />
        ) : null}
        {canContest ? (
          <Button
            label="Attendance contest karo"
            variant="secondary"
            size="sm"
            icon="flag-outline"
            onPress={() => setContestOpen(true)}
          />
        ) : null}
        {canCancel ? (
          <Button
            label="Cancel karo"
            variant="ghost"
            size="sm"
            disabled={busy != null}
            onPress={() => setCancelOpen(true)}
          />
        ) : null}
        <Button
          label="Report / Block"
          variant="ghost"
          size="sm"
          icon="shield-outline"
          disabled={busy != null}
          onPress={() => setSafetyOpen(true)}
        />
      </View>

      {match.status === 'attended' && !rated ? (
        <View style={styles.rateBlock}>
          <Text style={styles.rateLabel}>Employer ko rating do</Text>
          <RatingStars value={stars} onChange={setStars} label="Employer ko rating do" />
          {stars > 0 ? (
            <>
              <TextField
                label="Comment (optional)"
                value={comment}
                onChangeText={setComment}
                placeholder="Payment time par mila, kaam saaf tha…"
                maxLength={1000}
              />
              <Button
                label="Rating bhejo"
                size="sm"
                loading={busy === 'rate'}
                disabled={busy != null}
                onPress={() =>
                  run(
                    'rate',
                    async () => {
                      await rate(match.id, stars, comment.trim() || undefined);
                      setRated(true);
                    },
                    'Rating bhej di — shukriya!',
                  )
                }
              />
            </>
          ) : null}
        </View>
      ) : null}
      {rated ? <Text style={styles.hint}>Rating bhej di hai.</Text> : null}

      <CancelReasonDialog
        visible={cancelOpen}
        title="Cancel karein?"
        message={
          match.status === 'pending_employer' || match.status === 'standby'
            ? 'Tumhari request wapas ho jayegi. Employer ko khabar jayegi.'
            : 'Booking cancel ho jayegi aur employer ko turant khabar jayegi. Shift ke 12 ghante ke andar cancel "late" record hota hai.'
        }
        confirmLabel="Haan, cancel karo"
        loading={busy === 'cancel'}
        onClose={() => setCancelOpen(false)}
        onConfirm={(input: CancelInput) => {
          run(
            'cancel',
            async () => {
              await cancel(match.id, input);
              setCancelOpen(false);
            },
            'Cancel ho gaya',
          );
        }}
      />

      <Dialog visible={checkInOpen} title="Check-in karein?" onClose={() => setCheckInOpen(false)}>
        <Text style={styles.dialogHint}>
          Venue par pahunch gaye ho to check-in karo — employer ko turant khabar
          jayegi. Location share karna optional hai; share karo to sirf approx
          area (~100m) record hota hai, exact GPS kabhi nahi.
        </Text>
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Approx location share karo</Text>
          <Switch
            accessibilityLabel="Approx location share karo"
            value={shareLocation}
            onValueChange={setShareLocation}
            trackColor={{ false: colors.surfaceAlt, true: colors.primary }}
          />
        </View>
        <Button
          label="Check-in karo"
          icon="location"
          loading={busy === 'checkin'}
          onPress={doCheckIn}
        />
      </Dialog>

      <SafetyActions
        target={
          safetyOpen
            ? {
                userId: match.employer_id,
                name: match.counterpart_business_name || match.counterpart_name || 'Employer',
                matchId: match.id,
                shiftId: match.shift_id,
              }
            : null
        }
        onClose={() => setSafetyOpen(false)}
        onBlocked={() => onChanged?.()}
      />

      <Dialog
        visible={contestOpen}
        title="Attendance contest karo"
        onClose={() => setContestOpen(false)}>
        <Text style={styles.dialogHint}>
          Kya galat hua, saaf likho. Contest par employer ki fee hold ho jayegi aur
          admin review karke attendance sudhaar sakta hai.
        </Text>
        <TextField
          label="Tumhari baat"
          value={contestText}
          onChangeText={setContestText}
          placeholder="jaise: Main time par pahuncha tha, supervisor ne naam likha tha…"
          maxLength={2000}
          multiline
        />
        <Button
          label="Contest bhejo"
          loading={busy === 'contest'}
          disabled={contestText.trim().length < 3}
          onPress={() =>
            run(
              'contest',
              async () => {
                await contest(match.id, contestText.trim());
                setContestOpen(false);
              },
              'Contest bhej diya — admin review karega',
            )
          }
        />
      </Dialog>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: spacing[2], marginTop: spacing[1] },
  phone: { ...typography.body, fontWeight: '600', color: colors.primary },
  hint: { ...typography.bodySmall, color: colors.textSecondary },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  rateBlock: { gap: spacing[2], marginTop: spacing[2] },
  rateLabel: { ...typography.body, fontWeight: '600', color: colors.textPrimary },
  dialogHint: { ...typography.body, color: colors.textSecondary, marginBottom: spacing[4] },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    marginBottom: spacing[4],
  },
  switchLabel: { ...typography.body, fontWeight: '600', color: colors.textPrimary, flex: 1 },
});
