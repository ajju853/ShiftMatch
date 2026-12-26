import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { apiErrorMessage } from '../../api/client';
import { ProfileForm } from '../../components/domain/ProfileForm';
import { Avatar, Badge, VerifiedBadge } from '../../components/ui/Badge';
import { ProgressRing } from '../../components/ui/Brand';
import { Button } from '../../components/ui/Button';
import { Banner, useToast } from '../../components/ui/Feedback';
import { RatingStars } from '../../components/ui/RatingStars';
import { Card, PageHeader, Screen, SectionHeader } from '../../components/ui/Screen';
import { colors, palette, spacing, typography } from '../../constants/theme';
import { ScreenProps } from '../../navigation/types';
import { pickProfilePhoto } from '../../services/photoPicker';
import { useAuthStore } from '../../store/authStore';
import { formatINR, formatPhone, profileCompletion } from '../../utils/format';

/** Profile (SCR-016/023): view/edit role fields, photo, stats, verification. */
export default function ProfileScreen({ navigation }: ScreenProps) {
  const toast = useToast();
  const user = useAuthStore(s => s.user);
  const refreshProfile = useAuthStore(s => s.refreshProfile);
  const updateProfile = useAuthStore(s => s.updateProfile);
  const uploadPhoto = useAuthStore(s => s.uploadPhoto);
  const [editing, setEditing] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);

  useEffect(() => {
    refreshProfile().catch(() => undefined);
  }, [refreshProfile]);

  if (!user) {
    return (
      <Screen width="worker">
        <Banner tone="info" message="Profile load ho raha hai…" />
      </Screen>
    );
  }

  const isWorker = user.role === 'worker';
  const isEmployer = user.role === 'employer';
  const displayName = isEmployer
    ? user.business_name || user.name || 'Business naam set karo'
    : user.name || 'Naam set karo';
  const completion = profileCompletion(user);

  const pickPhoto = async () => {
    if (Platform.OS !== 'web') {
      // Native system photo picker (Phase 10): no storage permission needed.
      const result = await pickProfilePhoto();
      if (result.status === 'cancelled') {
        return;
      }
      if (result.status === 'error') {
        toast(result.message, 'error');
        return;
      }
      setPhotoBusy(true);
      try {
        await uploadPhoto(result.photo);
        toast('Photo update ho gayi');
      } catch (e) {
        toast(apiErrorMessage(e), 'error');
      } finally {
        setPhotoBusy(false);
      }
      return;
    }
    if (typeof document === 'undefined') {
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/webp';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        toast('Photo 2MB se chhoti rakho', 'error');
        return;
      }
      setPhotoBusy(true);
      try {
        await uploadPhoto(file);
        toast('Photo update ho gayi');
      } catch (e) {
        toast(apiErrorMessage(e), 'error');
      } finally {
        setPhotoBusy(false);
      }
    };
    input.click();
  };

  const stat = (value: string, label: string) => (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  return (
    <Screen width="worker">
      <PageHeader
        title="Profile"
        right={
          <Button
            label={editing ? 'Band karo' : 'Edit karo'}
            variant="secondary"
            size="sm"
            icon="create-outline"
            onPress={() => setEditing(!editing)}
          />
        }
      />

      <Card style={styles.headerCard}>
        <View style={styles.headerRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Profile photo badlo"
            onPress={pickPhoto}
            style={styles.avatarWrap}>
            <Avatar name={displayName} photoUrl={user.photo_url} size={72} />
            <View style={styles.cameraBadge}>
              <Ionicons name="camera" size={14} color={colors.textInverse} />
            </View>
          </Pressable>
          <View style={styles.headerText}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{displayName}</Text>
              {isEmployer && user.is_verified ? <VerifiedBadge /> : null}
            </View>
            <Text style={styles.roleText}>
              {isWorker ? 'Worker' : isEmployer ? 'Employer' : 'Admin (internal)'} ·{' '}
              {[user.area, user.city].filter(Boolean).join(', ') || 'Area set karo'}
            </Text>
            <View style={styles.ratingRow}>
              <RatingStars value={Math.round(user.rating_avg ?? 0)} label="Tumhari rating" />
              <Text style={styles.ratingText}>
                {user.rating_count > 0
                  ? `${user.rating_avg?.toFixed(1)} · ${user.rating_count} reviews`
                  : 'Abhi koi rating nahi'}
              </Text>
            </View>
          </View>
          <ProgressRing percent={completion.percent} size={58} />
        </View>
        {photoBusy ? <Text style={styles.photoBusy}>Photo upload ho rahi hai…</Text> : null}
        {completion.percent < 100 ? (
          <View style={styles.completionRow}>
            <Text style={styles.completionText}>
              Profile {completion.percent}% complete — baki: {completion.missing.join(', ')}.
              Complete profile ko behtar matches milte hain.
            </Text>
            <Button
              label="Complete karo"
              size="sm"
              onPress={() => navigation.navigate('Onboarding')}
            />
          </View>
        ) : null}
      </Card>

      <View style={styles.statsRow}>
        {stat(String(user.shifts_completed), isWorker ? 'Shifts complete' : 'Workers aaye')}
        {stat(
          user.show_up_rate != null ? `${Math.round(user.show_up_rate * 100)}%` : '—',
          'Show-up rate',
        )}
        {isWorker
          ? stat(
              user.expected_day_rate_inr != null ? formatINR(user.expected_day_rate_inr) : '—',
              'Expected / day',
            )
          : stat(user.is_verified ? 'Verified' : 'Pending', 'Verification')}
      </View>

      {isEmployer && !user.is_verified ? (
        <Banner
          tone="warning"
          message="Verification pending hai. Admin business details review karke verified badge dega — tab tak bhi shift post kar sakte ho, bas badge nahi dikhega."
        />
      ) : null}
      {(user.cancellation_count > 0 || user.late_cancellation_count > 0) && (
        <Banner
          tone="info"
          message={`Reliability record: ${user.cancellation_count} cancellations (${user.late_cancellation_count} late). Ye admin review ke liye record hota hai, auto-ban nahi hai.`}
        />
      )}

      {editing ? (
        <>
          <SectionHeader title="Profile edit karo" />
          <Card>
            <ProfileForm
              user={user}
              saveLabel="Save karo"
              onSave={async patch => {
                await updateProfile(patch);
                setEditing(false);
                toast('Profile save ho gayi');
              }}
            />
          </Card>
        </>
      ) : (
        <>
          <SectionHeader title="Details" />
          <Card>
            <View style={styles.detailRow}>
              <Ionicons name="call-outline" size={17} color={colors.textSecondary} />
              <Text style={styles.detailText}>
                {formatPhone(user.phone, true)} (login number — match ke baad hi share hota hai)
              </Text>
            </View>
            <View style={styles.detailRow}>
              <Ionicons name="location-outline" size={17} color={colors.textSecondary} />
              <Text style={styles.detailText}>
                {[user.area, user.city].filter(Boolean).join(', ') || 'Area / city set karo'}
              </Text>
            </View>
            {isWorker && user.skills.length > 0 ? (
              <View style={styles.badgeWrap}>
                {user.skills.map(skill => (
                  <Badge key={skill} label={skill} tone="primary" />
                ))}
              </View>
            ) : null}
            {isWorker && user.languages.length > 0 ? (
              <View style={styles.detailRow}>
                <Ionicons name="chatbubbles-outline" size={17} color={colors.textSecondary} />
                <Text style={styles.detailText}>{user.languages.join(', ')}</Text>
              </View>
            ) : null}
            {isEmployer && user.business_type ? (
              <View style={styles.detailRow}>
                <Ionicons name="business-outline" size={17} color={colors.textSecondary} />
                <Text style={styles.detailText}>{user.business_type}</Text>
              </View>
            ) : null}
          </Card>
        </>
      )}

      <SectionHeader title="Shortcuts" />
      <Card>
        {isWorker ? (
          <>
            <ShortcutRow
              icon="cash-outline"
              label="Meri earnings"
              hint="Complete shifts ka recorded pay"
              onPress={() => navigation.navigate('Earnings')}
            />
            <ShortcutRow
              icon="calendar-outline"
              label="Meri availability"
              hint="Kab kaam kar sakte ho"
              onPress={() => navigation.navigate('Availability')}
            />
          </>
        ) : null}
        <ShortcutRow
          icon="notifications-outline"
          label="Notifications"
          hint="Match aur booking ki khabar"
          onPress={() => navigation.navigate('Notifications')}
        />
        <ShortcutRow
          icon="settings-outline"
          label="Settings"
          hint="Notification prefs, privacy, logout"
          onPress={() => navigation.navigate('Settings')}
        />
      </Card>
    </Screen>
  );
}

const ShortcutRow: React.FC<{
  icon: string;
  label: string;
  hint: string;
  onPress: () => void;
}> = ({ icon, label, hint, onPress }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    onPress={onPress}
    style={({ pressed }) => [styles.shortcutRow, pressed && styles.pressed]}>
    <Ionicons name={icon} size={20} color={colors.textSecondary} />
    <View style={styles.shortcutText}>
      <Text style={styles.shortcutLabel}>{label}</Text>
      <Text style={styles.shortcutHint}>{hint}</Text>
    </View>
    <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
  </Pressable>
);

const styles = StyleSheet.create({
  headerCard: { backgroundColor: palette.navy[900], borderColor: palette.navy[900] },
  headerRow: { flexDirection: 'row', gap: spacing[4], alignItems: 'flex-start' },
  avatarWrap: { position: 'relative' },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: palette.navy[900],
  },
  headerText: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], flexWrap: 'wrap' },
  name: { ...typography.h5, color: colors.textInverse },
  roleText: { ...typography.body, color: colors.sidebarText },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], flexWrap: 'wrap' },
  ratingText: { ...typography.bodySmall, color: colors.sidebarText },
  photoBusy: { ...typography.bodySmall, color: colors.sidebarText, marginTop: spacing[3] },
  completionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    marginTop: spacing[4],
    flexWrap: 'wrap',
  },
  completionText: { ...typography.body, color: colors.sidebarText, flex: 1, minWidth: 200 },
  statsRow: { flexDirection: 'row', gap: spacing[3], marginVertical: spacing[4] },
  stat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[4],
    alignItems: 'center',
    gap: 2,
  },
  statValue: { fontSize: 20, fontWeight: '800', color: colors.textPrimary },
  statLabel: { ...typography.bodySmall, color: colors.textSecondary, textAlign: 'center' },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], minHeight: 44 },
  detailText: { ...typography.body, color: colors.textPrimary, flexShrink: 1 },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], paddingVertical: spacing[2] },
  shortcutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 56,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  shortcutText: { flex: 1, gap: 1 },
  shortcutLabel: { ...typography.body, fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  shortcutHint: { ...typography.bodySmall, color: colors.textSecondary },
  pressed: { opacity: 0.75 },
});
