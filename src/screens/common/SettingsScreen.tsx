import React, { useState } from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { notificationsApi } from '../../api/notifications';
import { safetyApi } from '../../api/safety';
import { apiErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog, Dialog } from '../../components/ui/Dialog';
import { Banner, CardSkeletonList, ErrorState, useToast } from '../../components/ui/Feedback';
import { Card, PageHeader, Screen, SectionHeader } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { colors, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { ScreenProps } from '../../navigation/types';
import { requestPushPermission } from '../../services/pushNotifications';
import { useAuthStore } from '../../store/authStore';
import { NotificationPrefs } from '../../types/api';

const PREF_LABELS: { key: keyof NotificationPrefs; label: string; hint: string }[] = [
  { key: 'match_updates', label: 'Match updates', hint: 'Accept, reject, standby, cancel ki khabar' },
  { key: 'new_candidate', label: 'Naye candidates (employer)', hint: 'Shift par koi apply kare to' },
  { key: 'reminders', label: 'Shift reminders', hint: 'Shift se pehle reconfirm ki yaad' },
  { key: 'fee_alerts', label: 'Fee alerts (employer)', hint: 'Fee lage ya invoice bane to' },
  { key: 'dispute_alerts', label: 'Dispute updates', hint: 'Contest/dispute ka faisla aaye to' },
  { key: 'push_enabled', label: 'Push notifications', hint: 'Phone par turant khabar (app notifications hamesha rahenge)' },
];

/** Settings hub (SCR-018/019/024): notification prefs, privacy, help,
 *  account deletion (type-to-confirm), logout. */
export default function SettingsScreen({ navigation }: ScreenProps) {
  const toast = useToast();
  const user = useAuthStore(s => s.user);
  const logout = useAuthStore(s => s.logout);
  const deleteAccount = useAuthStore(s => s.deleteAccount);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [savingPref, setSavingPref] = useState<string | null>(null);

  const prefs = useAsync(() => notificationsApi.getPreferences(), []);
  const blocks = useAsync(() => safetyApi.myBlocks(), []);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  const doUnblock = async (userId: string) => {
    setUnblockingId(userId);
    try {
      await safetyApi.unblock(userId);
      toast('Unblock ho gaya — ye user ab dikh sakta hai.', 'info');
      blocks.reload();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setUnblockingId(null);
    }
  };

  const togglePref = async (key: keyof NotificationPrefs, value: boolean) => {
    if (!prefs.data) {
      return;
    }
    if (key === 'push_enabled' && value) {
      // Android 13+ runtime permission, asked in context (Phase 10).
      // FCM delivery itself is Phase 12 (GAP-034); in-app notifications
      // work regardless. If the user denies, keep the pref honestly OFF.
      const status = await requestPushPermission();
      if (status === 'denied' || status === 'never_ask_again') {
        toast(
          status === 'never_ask_again'
            ? 'Notifications band hain. Phone Settings → Apps → ShiftMatch → Notifications se allow karo.'
            : 'Notification permission nahi mili, isliye push OFF rakha hai. App ke andar notifications milte rahenge.',
          'info',
        );
        return;
      }
    }
    setSavingPref(key);
    const previous = prefs.data;
    prefs.setData({ ...previous, [key]: value });
    try {
      const updated = await notificationsApi.patchPreferences({ [key]: value });
      prefs.setData(updated);
    } catch (e) {
      prefs.setData(previous);
      toast(apiErrorMessage(e), 'error');
    } finally {
      setSavingPref(null);
    }
  };

  const doDelete = async () => {
    setDeleting(true);
    try {
      await deleteAccount();
      toast('Account delete ho gaya hai');
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
      setDeleting(false);
    }
  };

  const linkRow = (icon: string, label: string, hint: string, screen: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => navigation.navigate(screen)}
      style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}>
      <Ionicons name={icon} size={20} color={colors.textSecondary} />
      <View style={styles.linkText}>
        <Text style={styles.linkLabel}>{label}</Text>
        <Text style={styles.linkHint}>{hint}</Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
    </Pressable>
  );

  return (
    <Screen width="worker">
      <PageHeader
        title="Settings"
        onBack={navigation.canGoBack ? navigation.goBack : undefined}
      />

      <SectionHeader title="Notifications" />
      <Banner
        tone="info"
        message="Cancel aur attendance jaisi zaroori khabar preference off ho tab bhi aati hai — ye safety ke liye hai."
      />
      {prefs.isLoading ? (
        <CardSkeletonList count={2} />
      ) : prefs.error ? (
        <ErrorState error={prefs.error} onRetry={prefs.reload} />
      ) : prefs.data ? (
        <Card>
          {PREF_LABELS.filter(
            p =>
              user?.role === 'admin' ||
              (user?.role === 'worker' && p.key !== 'new_candidate' && p.key !== 'fee_alerts') ||
              user?.role === 'employer',
          ).map(pref => (
            <View key={pref.key} style={styles.prefRow}>
              <View style={styles.linkText}>
                <Text style={styles.linkLabel}>{pref.label}</Text>
                <Text style={styles.linkHint}>{pref.hint}</Text>
              </View>
              <Switch
                accessibilityLabel={pref.label}
                value={prefs.data![pref.key]}
                disabled={savingPref === pref.key}
                onValueChange={value => togglePref(pref.key, value)}
                trackColor={{ false: colors.surfaceAlt, true: colors.primary }}
              />
            </View>
          ))}
        </Card>
      ) : null}

      <SectionHeader title="Blocked users" />
      <Card>
        {blocks.isLoading ? (
          <Text style={styles.linkHint}>Load ho raha hai…</Text>
        ) : blocks.error ? (
          <Text style={styles.linkHint}>Blocked list load nahi hui — dobara try karo.</Text>
        ) : (blocks.data?.items.length ?? 0) === 0 ? (
          <Text style={styles.linkHint}>
            Koi blocked nahi hai. Kisi ko block karo to wo yahan dikhega aur
            yahin se unblock hoga.
          </Text>
        ) : (
          blocks.data!.items.map(block => (
            <View key={block.blocked_user_id} style={styles.prefRow}>
              <View style={styles.linkText}>
                <Text style={styles.linkLabel}>Blocked user</Text>
                <Text style={styles.linkHint}>
                  {new Date(block.created_at).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}{' '}
                  se blocked
                </Text>
              </View>
              <Button
                label="Unblock"
                variant="secondary"
                size="sm"
                loading={unblockingId === block.blocked_user_id}
                disabled={unblockingId != null}
                onPress={() => doUnblock(block.blocked_user_id)}
              />
            </View>
          ))
        )}
      </Card>

      <SectionHeader title="Account" />
      <Card>
        {user?.role === 'worker'
          ? linkRow('calendar-outline', 'Meri availability', 'Kab kaam kar sakte ho, ye set karo', 'Availability')
          : null}
        {linkRow('flag-outline', 'Mere disputes', 'Shikayat aur attendance contest ka status', 'Disputes')}
        {linkRow('help-circle-outline', 'Help aur sawal-jawab', 'OTP, standby, fee, verification', 'Help')}
        {linkRow('document-text-outline', 'Privacy aur terms', 'Data kaise use hota hai', 'Privacy')}
      </Card>

      <SectionHeader title="Session" />
      <Card>
        <Text style={styles.linkHint}>
          {user ? `${user.phone} se login ho` : ''}
        </Text>
        <Button
          label="Logout"
          variant="secondary"
          icon="log-out-outline"
          onPress={() => setLogoutOpen(true)}
          style={styles.sessionButton}
        />
      </Card>

      <SectionHeader title="Danger zone" />
      <Card>
        <Text style={styles.linkLabel}>Account delete karo</Text>
        <Text style={styles.linkHint}>
          Naam, photo aur phone mita diye jayenge, aane wali bookings cancel ho
          jayengi aur login band ho jayega. Fee/rating ka hisaab bina pehchan ke
          record me rahega. Ye wapas nahi hoga.
        </Text>
        <Button
          label="Account delete karo"
          variant="destructive"
          icon="trash-outline"
          onPress={() => setDeleteOpen(true)}
          style={styles.sessionButton}
        />
      </Card>

      <ConfirmDialog
        visible={logoutOpen}
        title="Logout karein?"
        message="Dobara OTP se login karna hoga."
        confirmLabel="Logout"
        onConfirm={() => {
          setLogoutOpen(false);
          logout();
        }}
        onClose={() => setLogoutOpen(false)}
      />

      <Dialog visible={deleteOpen} title="Account pakka delete karein?" onClose={() => setDeleteOpen(false)}>
        <Text style={styles.deleteMessage}>
          Ye permanent hai. Confirm karne ke liye neeche DELETE likho.
        </Text>
        <TextField
          label="DELETE likho"
          value={deleteText}
          onChangeText={setDeleteText}
          autoCapitalize="characters"
          placeholder="DELETE"
        />
        <View style={styles.buttonRow}>
          <Button label="Nahi, rehne do" variant="secondary" onPress={() => setDeleteOpen(false)} style={styles.flex} />
          <Button
            label="Delete karo"
            variant="destructive"
            loading={deleting}
            disabled={deleteText.trim().toUpperCase() !== 'DELETE'}
            onPress={doDelete}
            style={styles.flex}
          />
        </View>
      </Dialog>
    </Screen>
  );
}

const styles = StyleSheet.create({
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 56,
    paddingVertical: spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 56,
    paddingVertical: spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  linkText: { flex: 1, gap: 1 },
  linkLabel: { ...typography.body, fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  linkHint: { ...typography.bodySmall, color: colors.textSecondary },
  pressed: { opacity: 0.75 },
  sessionButton: { marginTop: spacing[3], alignSelf: 'flex-start' },
  deleteMessage: { ...typography.body, color: colors.textSecondary, marginBottom: spacing[4] },
  buttonRow: { flexDirection: 'row', gap: spacing[3] },
  flex: { flex: 1 },
});
