import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { borderRadius, colors, spacing, typography } from '../../constants/theme';
import { useResponsive } from '../../hooks/useResponsive';
import { CancelInput, CancellationReason } from '../../types/api';
import { CANCELLATION_REASONS } from '../../utils/status';
import { validateCancel } from '../../utils/validation';
import { Button } from './Button';
import { TextField } from './TextField';

interface DialogProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** Centred dialog on ≥768, bottom sheet on phones. Esc/back closes (Modal
 *  onRequestClose); backdrop tap closes; labelled for screen readers. */
export const Dialog: React.FC<DialogProps> = ({ visible, title, onClose, children }) => {
  const { isPhone } = useResponsive();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlayWrap}>
        <Pressable
          style={styles.backdrop}
          accessibilityLabel="Band karo"
          accessibilityRole="button"
          onPress={onClose}
        />
        <View
          style={[styles.sheet, isPhone ? styles.sheetPhone : styles.sheetDesktop]}
          accessibilityLabel={title}
          accessibilityViewIsModal>
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Band karo"
              onPress={onClose}
              hitSlop={8}
              style={styles.closeButton}>
              <Text style={styles.closeText}>Band karo</Text>
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

/** Destructive-action confirmation with explicit consequences. */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Nahi, rehne do',
  destructive = false,
  loading = false,
  onConfirm,
  onClose,
}) => (
  <Dialog visible={visible} title={title} onClose={onClose}>
    <Text style={styles.message}>{message}</Text>
    <View style={styles.buttonRow}>
      <Button label={cancelLabel} variant="secondary" onPress={onClose} style={styles.flex} />
      <Button
        label={confirmLabel}
        variant={destructive ? 'destructive' : 'primary'}
        loading={loading}
        onPress={onConfirm}
        style={styles.flex}
      />
    </View>
  </Dialog>
);

interface CancelReasonDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  loading?: boolean;
  onConfirm: (input: CancelInput) => void;
  onClose: () => void;
}

/**
 * Cancel flow with mandatory reason code (+ note for `other`) — mirrors the
 * backend GAP-005 contract so the request can never 422 for a missing reason.
 */
export const CancelReasonDialog: React.FC<CancelReasonDialogProps> = ({
  visible,
  title,
  message,
  confirmLabel,
  loading = false,
  onConfirm,
  onClose,
}) => {
  const [reason, setReason] = useState<CancellationReason | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const input: CancelInput = { reason: reason as CancellationReason, note: note.trim() || undefined };
    const validation = validateCancel(input);
    if (validation) {
      setError(validation);
      return;
    }
    setError(null);
    onConfirm(input);
  };

  return (
    <Dialog visible={visible} title={title} onClose={onClose}>
      <Text style={styles.message}>{message}</Text>
      <Text style={styles.reasonLabel}>Wajah chuno (zaroori hai)</Text>
      <View style={styles.reasonList}>
        {CANCELLATION_REASONS.map(r => {
          const selected = reason === r.code;
          return (
            <Pressable
              key={r.code}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={r.label}
              onPress={() => setReason(r.code)}
              style={({ pressed }) => [
                styles.reasonRow,
                selected && styles.reasonSelected,
                pressed && styles.pressed,
              ]}>
              <View style={[styles.radio, selected && styles.radioSelected]}>
                {selected ? <View style={styles.radioDot} /> : null}
              </View>
              <Text style={styles.reasonText}>{r.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <TextField
        label={reason === 'other' ? 'Note (zaroori hai)' : 'Note (optional)'}
        value={note}
        onChangeText={setNote}
        placeholder="Kuch aur batana hai to likho"
        maxLength={500}
        multiline
      />
      {error ? (
        <Text style={styles.errorText} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <View style={styles.buttonRow}>
        <Button label="Nahi, rehne do" variant="secondary" onPress={onClose} style={styles.flex} />
        <Button
          label={confirmLabel}
          variant="destructive"
          loading={loading}
          onPress={submit}
          style={styles.flex}
        />
      </View>
    </Dialog>
  );
};

const styles = StyleSheet.create({
  overlayWrap: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
  },
  sheet: {
    backgroundColor: colors.surface,
    padding: spacing[5],
    maxHeight: '88%',
  },
  sheetPhone: {
    borderTopLeftRadius: borderRadius.xl,
    borderTopRightRadius: borderRadius.xl,
  },
  sheetDesktop: {
    borderRadius: borderRadius.xl,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    marginVertical: 'auto',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing[3],
  },
  title: { ...typography.h5, color: colors.textPrimary, flex: 1 },
  closeButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing[2] },
  closeText: { ...typography.buttonSmall, color: colors.primary },
  message: { ...typography.body, color: colors.textSecondary, marginBottom: spacing[4] },
  buttonRow: { flexDirection: 'row', gap: spacing[3], marginTop: spacing[2] },
  flex: { flex: 1 },
  reasonLabel: { ...typography.label, fontSize: 13, color: colors.textPrimary, marginBottom: spacing[2] },
  reasonList: { marginBottom: spacing[4] },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 44,
    paddingHorizontal: spacing[3],
    borderRadius: borderRadius.md,
  },
  reasonSelected: { backgroundColor: colors.chipBackground },
  reasonText: { ...typography.body, color: colors.textPrimary },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.textTertiary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderColor: colors.primary },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
  pressed: { opacity: 0.75 },
  errorText: { ...typography.bodySmall, color: colors.errorDark, marginBottom: spacing[2] },
});
