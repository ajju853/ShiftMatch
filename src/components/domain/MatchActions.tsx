import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { apiErrorMessage } from '../../api/client';
import { Button } from '../ui/Button';
import { CancelReasonDialog, Dialog } from '../ui/Dialog';
import { Banner, useToast } from '../ui/Feedback';
import { RatingStars } from '../ui/RatingStars';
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
  const { reconfirm, cancel, rate, contest } = useMatchStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [contestOpen, setContestOpen] = useState(false);
  const [contestText, setContestText] = useState('');
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [rated, setRated] = useState(false);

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

  return (
    <View style={styles.wrap}>
      {match.counterpart_phone ? (
        <Text style={styles.phone} accessibilityLabel={`Employer ka number ${formatPhone(match.counterpart_phone)}`}>
          Employer: {formatPhone(match.counterpart_phone)}
        </Text>
      ) : null}
      {reconfirmHint ? <Text style={styles.hint}>{reconfirmHint}</Text> : null}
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
});
