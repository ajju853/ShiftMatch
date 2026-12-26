import React, { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import {
  borderRadius,
  colors,
  palette,
  spacing,
  StatusTone,
  statusTones,
} from '../../constants/theme';
import { avatarHueIndex, initialsOf } from '../../utils/format';
import { StatusMeta } from '../../utils/status';

/** Status pill: dot + text label (never colour alone). */
export const StatusBadge: React.FC<{ meta: StatusMeta; english?: boolean }> = ({
  meta,
  english = false,
}) => {
  const tone = statusTones[meta.tone];
  const label = english ? meta.labelEn : meta.label;
  return (
    <View
      style={[styles.badge, { backgroundColor: tone.bg }]}
      accessibilityLabel={`Status: ${label}`}>
      <View style={[styles.dot, { backgroundColor: tone.dot }]} />
      <Text style={[styles.badgeText, { color: tone.fg }]}>{label}</Text>
    </View>
  );
};

export const Badge: React.FC<{ label: string; tone?: StatusTone; icon?: string }> = ({
  label,
  tone = 'neutral',
  icon,
}) => {
  const t = statusTones[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      {icon ? <Ionicons name={icon} size={12} color={t.fg} /> : null}
      <Text style={[styles.badgeText, { color: t.fg }]}>{label}</Text>
    </View>
  );
};

/** Match compatibility — worker sees own score (product feature, Master §6). */
export const MatchScoreBadge: React.FC<{ score: number }> = ({ score }) => (
  <Badge label={`${Math.round(score)}% match`} tone={score >= 75 ? 'success' : score >= 55 ? 'primary' : 'neutral'} />
);

export const VerifiedBadge: React.FC = () => (
  <View style={styles.verified} accessibilityLabel="Verified employer">
    <Ionicons name="shield-checkmark" size={14} color={colors.successDark} />
    <Text style={styles.verifiedText}>Verified</Text>
  </View>
);

const AVATAR_BG = [
  palette.primary[600],
  palette.success[700],
  palette.secondary[700],
  palette.accent[700],
  palette.warning[700],
  palette.neutral[600],
];

interface AvatarProps {
  name: string | null | undefined;
  photoUrl?: string | null;
  size?: number;
}

/** Photo with initials fallback; broken image URLs fall back, never a broken icon. */
export const Avatar: React.FC<AvatarProps> = ({ name, photoUrl, size = 48 }) => {
  const [failed, setFailed] = useState(false);
  const showPhoto = !!photoUrl && !failed;
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: AVATAR_BG[avatarHueIndex(name || '?')],
        },
      ]}
      accessibilityLabel={name ? `${name} ki photo` : 'Profile photo'}>
      {showPhoto ? (
        <Image
          source={{ uri: photoUrl! }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          onError={() => setFailed(true)}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <Text style={[styles.avatarText, { fontSize: Math.max(12, size * 0.38) }]}>
          {initialsOf(name)}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing[2] + 2,
    paddingVertical: 4,
    borderRadius: borderRadius.full,
  },
  dot: { width: 7, height: 7, borderRadius: 4 },
  badgeText: { fontSize: 12, fontWeight: '600' },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  verifiedText: { fontSize: 12, fontWeight: '600', color: colors.successDark },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarText: { color: colors.textInverse, fontWeight: '700' },
});
