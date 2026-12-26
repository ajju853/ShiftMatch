import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { apiErrorMessage } from '../../api/client';
import { safetyApi } from '../../api/safety';
import { Button } from '../ui/Button';
import { ConfirmDialog, Dialog } from '../ui/Dialog';
import { useToast } from '../ui/Feedback';
import { Chip } from '../ui/Select';
import { TextField } from '../ui/TextField';
import { colors, spacing, typography } from '../../constants/theme';
import { ReportReason } from '../../types/api';
import { REPORT_REASONS } from '../../utils/status';

export interface SafetyTarget {
  userId: string;
  /** Display name shown in copy (business or person). */
  name: string;
  matchId?: string;
  shiftId?: string;
}

/**
 * Report / block flow (Phase 9 safety API), shared by Discover, shift
 * detail, chat, applicants and bookings. Block is confirmed with its real
 * consequences; report goes to the admin queue with a reason code.
 * onBlocked lets the host screen remove the user from its lists/deck.
 */
export const SafetyActions: React.FC<{
  target: SafetyTarget | null;
  onClose: () => void;
  onBlocked?: (userId: string) => void;
}> = ({ target, onClose, onBlocked }) => {
  const toast = useToast();
  const [mode, setMode] = useState<'menu' | 'report' | 'block'>('menu');
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);

  const close = () => {
    setMode('menu');
    setReason(null);
    setDescription('');
    onClose();
  };

  if (!target) {
    return null;
  }

  const submitReport = async () => {
    if (!reason || busy) {
      return;
    }
    setBusy(true);
    try {
      await safetyApi.report({
        reported_user_id: target.userId,
        reason,
        description: description.trim() || undefined,
        match_id: target.matchId,
        shift_id: target.shiftId,
      });
      toast('Report bhej di — admin team review karegi. Dhanyavaad.');
      close();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const submitBlock = async () => {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      await safetyApi.block(target.userId);
      toast(`${target.name} block ho gaya — ab ye tumhe kahin nahi dikhega.`, 'info');
      onBlocked?.(target.userId);
      close();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'block') {
    return (
      <ConfirmDialog
        visible
        title={`${target.name} ko block karein?`}
        message="Block ke baad ye user tumhe feed, applications aur chat — kahin nahi dikhega, aur tum bhi use nahi dikhoge. Settings se kabhi bhi unblock kar sakte ho."
        confirmLabel="Haan, block karo"
        destructive
        loading={busy}
        onClose={close}
        onConfirm={submitBlock}
      />
    );
  }

  return (
    <Dialog
      visible
      title={mode === 'report' ? `${target.name} ki report karo` : target.name}
      onClose={close}>
      {mode === 'menu' ? (
        <View style={styles.menu}>
          <Text style={styles.hint}>
            Kuch galat laga? Report admin team tak jayegi. Block karne par ye user
            tumhe kahin nahi dikhega.
          </Text>
          <Button
            label="Report karo"
            variant="secondary"
            icon="flag-outline"
            onPress={() => setMode('report')}
          />
          <Button
            label="Block karo"
            variant="destructive"
            icon="ban-outline"
            onPress={() => setMode('block')}
          />
        </View>
      ) : (
        <View style={styles.menu}>
          <Text style={styles.label}>Wajah chuno</Text>
          <View style={styles.chipRow}>
            {REPORT_REASONS.map(r => (
              <Chip
                key={r.code}
                label={r.label}
                selected={reason === r.code}
                onPress={() => setReason(r.code)}
              />
            ))}
          </View>
          <TextField
            label="Kya hua? (optional)"
            value={description}
            onChangeText={setDescription}
            placeholder="Thoda detail likho — admin ko madad milegi"
            maxLength={2000}
            multiline
          />
          <Button
            label="Report bhejo"
            icon="flag"
            loading={busy}
            disabled={!reason}
            onPress={submitReport}
          />
          <Button label="Wapas" variant="ghost" onPress={() => setMode('menu')} />
        </View>
      )}
    </Dialog>
  );
};

const styles = StyleSheet.create({
  menu: { gap: spacing[3] },
  hint: { ...typography.body, color: colors.textSecondary },
  label: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
});
