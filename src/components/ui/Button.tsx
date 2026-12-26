import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { colors, palette, spacing, typography } from '../../constants/theme';
import { createShadow } from '../../utils/platform';

export type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'ghost' | 'success';
export type ButtonSize = 'md' | 'sm';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: string;
  loading?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: ViewStyle;
  testID?: string;
}

const VARIANTS: Record<
  ButtonVariant,
  { bg: string; bgHover: string; bgPressed: string; fg: string; border: string }
> = {
  primary: {
    bg: palette.primary[600], bgHover: palette.primary[700], bgPressed: palette.primary[800],
    fg: colors.textInverse, border: palette.primary[600],
  },
  secondary: {
    bg: colors.surfaceAlt, bgHover: '#232C55', bgPressed: '#2A3565',
    fg: colors.primary, border: colors.border,
  },
  destructive: {
    bg: palette.error[600], bgHover: palette.error[700], bgPressed: palette.error[800],
    fg: colors.textInverse, border: palette.error[600],
  },
  success: {
    bg: palette.success[700], bgHover: palette.success[800], bgPressed: palette.success[900],
    fg: colors.textInverse, border: palette.success[700],
  },
  ghost: {
    bg: 'transparent', bgHover: palette.primary[50], bgPressed: palette.primary[100],
    fg: colors.primary, border: 'transparent',
  },
};

/**
 * Button with all states: default / hover (web) / focus ring / pressed /
 * disabled / loading (spinner + disabled, prevents duplicate submits).
 * Min height 48 (md) / 44 (sm) — WCAG touch target.
 */
export const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  accessibilityLabel,
  style,
  testID,
}) => {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const v = VARIANTS[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={isDisabled ? undefined : onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' ? styles.sm : styles.md,
        {
          backgroundColor: isDisabled
            ? colors.disabledBackground
            : pressed
              ? v.bgPressed
              : hovered
                ? v.bgHover
                : v.bg,
          borderColor: isDisabled ? colors.disabledBackground : v.border,
        },
        focused && styles.focusRing,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'secondary' || variant === 'ghost' ? colors.primary : colors.textInverse}
        />
      ) : (
        <View style={styles.content}>
          {icon ? (
            <Ionicons
              name={icon}
              size={size === 'sm' ? 16 : 18}
              color={isDisabled ? colors.disabledText : v.fg}
            />
          ) : null}
          <Text
            style={[
              size === 'sm' ? typography.buttonSmall : typography.button,
              { color: isDisabled ? colors.disabledText : v.fg },
            ]}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
};

interface IconButtonProps {
  icon: string;
  accessibilityLabel: string;
  onPress: () => void;
  badgeCount?: number;
  disabled?: boolean;
  color?: string;
  testID?: string;
}

/** 44×44 icon-only button; label is mandatory (screen readers). */
export const IconButton: React.FC<IconButtonProps> = ({
  icon,
  accessibilityLabel,
  onPress,
  badgeCount,
  disabled = false,
  color = colors.textPrimary,
  testID,
}) => {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const showBadge = badgeCount != null && badgeCount > 0;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={
        showBadge ? `${accessibilityLabel}, ${badgeCount} unread` : accessibilityLabel
      }
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.iconButton,
        {
          backgroundColor: pressed
            ? palette.neutral[200]
            : hovered
              ? palette.neutral[100]
              : 'transparent',
          opacity: disabled ? 0.4 : 1,
        },
        focused && styles.focusRing,
      ]}>
      <Ionicons name={icon} size={22} color={color} />
      {showBadge ? (
        <View style={styles.badge} accessibilityElementsHidden>
          <Text style={styles.badgeText}>{badgeCount > 99 ? '99+' : badgeCount}</Text>
        </View>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[5],
  },
  md: { minHeight: 52, ...createShadow(6, 0.14, 16, 4) },
  sm: { minHeight: 44, paddingHorizontal: spacing[4], ...createShadow(3, 0.08, 10, 2) },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  focusRing: {
    borderColor: colors.borderFocus,
    borderWidth: 2,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: palette.error[600],
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.textInverse, fontSize: 11, fontWeight: '700' },
});
