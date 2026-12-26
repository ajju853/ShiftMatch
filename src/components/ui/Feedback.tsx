import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { ApiError } from '../../api/client';
import { borderRadius, colors, palette, spacing, typography, zIndex } from '../../constants/theme';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { createShadow, USE_NATIVE_DRIVER } from '../../utils/platform';
import { Button } from './Button';

/** Skeleton block (pulse disabled under reduced motion). */
export const Skeleton: React.FC<{ height?: number; width?: number | string; style?: ViewStyle }> = ({
  height = 16,
  width = '100%',
  style,
}) => {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    if (reduced) {
      opacity.setValue(0.7);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(opacity, { toValue: 0.55, duration: 700, useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reduced]);
  return (
    <Animated.View
      accessibilityLabel="Load ho raha hai"
      style={[
        {
          height,
          width: width as number,
          borderRadius: borderRadius.md,
          backgroundColor: colors.skeleton,
          opacity,
        },
        style,
      ]}
    />
  );
};

export const CardSkeletonList: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <View style={styles.skeletonList} accessibilityLabel="Load ho raha hai">
    {Array.from({ length: count }).map((_, i) => (
      <View key={i} style={styles.skeletonCard}>
        <Skeleton height={18} width="55%" />
        <Skeleton height={14} width="80%" />
        <Skeleton height={14} width="40%" />
      </View>
    ))}
  </View>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Load ho raha hai…' }) => (
  <View style={styles.center} accessibilityLabel={label}>
    <ActivityIndicator size="large" color={colors.primary} />
    <Text style={styles.centerText}>{label}</Text>
  </View>
);

interface EmptyStateProps {
  icon: string;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

/** Designed empty state: why it's empty + next action. */
export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  message,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
}) => (
  <View style={styles.center}>
    <View style={styles.emptyIcon}>
      <Ionicons name={icon} size={30} color={colors.primary} />
    </View>
    <Text style={styles.emptyTitle} accessibilityRole="header">
      {title}
    </Text>
    <Text style={styles.emptyMessage}>{message}</Text>
    {actionLabel && onAction ? (
      <Button label={actionLabel} onPress={onAction} style={styles.emptyAction} />
    ) : null}
    {secondaryActionLabel && onSecondaryAction ? (
      <Button
        label={secondaryActionLabel}
        variant="ghost"
        onPress={onSecondaryAction}
        style={styles.emptySecondary}
      />
    ) : null}
  </View>
);

interface ErrorStateProps {
  error: ApiError;
  onRetry?: () => void;
  title?: string;
}

const ERROR_COPY: Record<ApiError['kind'], { icon: string; title: string }> = {
  offline: { icon: 'cloud-offline-outline', title: 'Internet / server se connect nahi hua' },
  session_expired: { icon: 'lock-closed-outline', title: 'Session khatm ho gaya' },
  forbidden: { icon: 'ban-outline', title: 'Ye dekhne ki permission nahi hai' },
  not_found: { icon: 'search-outline', title: 'Nahi mila' },
  validation: { icon: 'alert-circle-outline', title: 'Kuch sahi nahi bhara' },
  conflict: { icon: 'warning-outline', title: 'State badal gaya hai' },
  rate_limited: { icon: 'hourglass-outline', title: 'Thoda ruko' },
  server: { icon: 'warning-outline', title: 'Server par dikkat hai' },
  unknown: { icon: 'warning-outline', title: 'Kuch galat ho gaya' },
};

/** Error state with kind-aware copy + retry (never a blank screen). */
export const ErrorState: React.FC<ErrorStateProps> = ({ error, onRetry, title }) => {
  const copy = ERROR_COPY[error.kind];
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <View style={[styles.emptyIcon, styles.errorIcon]}>
        <Ionicons name={copy.icon} size={30} color={colors.error} />
      </View>
      <Text style={styles.emptyTitle} accessibilityRole="header">
        {title ?? copy.title}
      </Text>
      <Text style={styles.emptyMessage}>{error.message}</Text>
      {error.code ? <Text style={styles.errorCode}>Code: {error.code}</Text> : null}
      {onRetry ? (
        <Button label="Dobara try karo" icon="refresh" onPress={onRetry} style={styles.emptyAction} />
      ) : null}
    </View>
  );
};

/** Inline banner for partial errors / offline notices (content still visible). */
export const Banner: React.FC<{
  tone: 'warning' | 'error' | 'info' | 'success';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}> = ({ tone, message, actionLabel, onAction }) => {
  const paletteMap = {
    warning: { bg: colors.warningBackground, fg: colors.warningDark, icon: 'warning-outline' },
    error: { bg: colors.errorBackground, fg: colors.errorDark, icon: 'alert-circle-outline' },
    info: { bg: colors.chipBackground, fg: colors.primary, icon: 'information-circle-outline' },
    success: { bg: colors.successBackground, fg: colors.successDark, icon: 'checkmark-circle-outline' },
  }[tone];
  return (
    <View style={[styles.banner, { backgroundColor: paletteMap.bg }]} accessibilityLiveRegion="polite">
      <Ionicons name={paletteMap.icon} size={18} color={paletteMap.fg} />
      <Text style={[styles.bannerText, { color: paletteMap.fg }]}>{message}</Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          onPress={onAction}
          hitSlop={8}
          style={styles.bannerAction}>
          <Text style={[styles.bannerActionText, { color: paletteMap.fg }]}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
};

export const ProgressBar: React.FC<{ percent: number; label: string }> = ({ percent, label }) => (
  <View
    accessibilityRole="progressbar"
    accessibilityLabel={label}
    accessibilityValue={{ min: 0, max: 100, now: Math.round(percent) }}
    style={styles.progressTrack}>
    <View
      style={[
        styles.progressFill,
        { width: `${Math.max(0, Math.min(100, percent))}%` as unknown as number },
      ]}
    />
  </View>
);

// --------------------------------------------------------------------- toast
type ToastTone = 'success' | 'info' | 'error';
interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

const ToastContext = createContext<(message: string, tone?: ToastTone) => void>(() => undefined);

export const useToast = () => useContext(ToastContext);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const show = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = nextId.current++;
    setToasts(prev => [...prev.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4200);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <View style={styles.toastWrap} pointerEvents="box-none">
        {toasts.map(toast => (
          <View
            key={toast.id}
            style={[
              styles.toast,
              toast.tone === 'error'
                ? styles.toastError
                : toast.tone === 'info'
                  ? styles.toastInfo
                  : styles.toastSuccess,
            ]}
            accessibilityLiveRegion="polite">
            <Ionicons
              name={
                toast.tone === 'error'
                  ? 'alert-circle'
                  : toast.tone === 'info'
                    ? 'information-circle'
                    : 'checkmark-circle'
              }
              size={18}
              color={colors.textInverse}
            />
            <Text style={styles.toastText}>{toast.message}</Text>
          </View>
        ))}
      </View>
    </ToastContext.Provider>
  );
};

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing[10],
    paddingHorizontal: spacing[6],
  },
  centerText: { ...typography.body, color: colors.textSecondary, marginTop: spacing[3] },
  emptyIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 6,
    borderColor: palette.primary[100],
    backgroundColor: colors.chipBackground,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[4],
  },
  errorIcon: { backgroundColor: colors.errorBackground },
  emptyTitle: { ...typography.h5, color: colors.textPrimary, textAlign: 'center' },
  emptyMessage: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing[2],
    maxWidth: 420,
  },
  emptyAction: { marginTop: spacing[5], minWidth: 220 },
  emptySecondary: { marginTop: spacing[1], minWidth: 220 },
  errorCode: { ...typography.bodySmall, color: colors.textTertiary, marginTop: spacing[2] },
  skeletonList: { gap: spacing[3] },
  skeletonCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: spacing[5],
    gap: spacing[3],
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
    marginBottom: spacing[3],
  },
  bannerText: { ...typography.body, flex: 1 },
  bannerAction: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing[2] },
  bannerActionText: { ...typography.buttonSmall },
  progressTrack: {
    height: 8,
    borderRadius: borderRadius.full,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: borderRadius.full },
  toastWrap: {
    position: 'absolute',
    left: spacing[4],
    right: spacing[4],
    bottom: spacing[6],
    alignItems: 'center',
    gap: spacing[2],
    zIndex: zIndex.toast,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    borderRadius: 999,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    maxWidth: 520,
    ...createShadow(4, 0.16, 16, 6),
  },
  toastSuccess: { backgroundColor: palette.success[700] },
  toastInfo: { backgroundColor: palette.primary[700] },
  toastError: { backgroundColor: palette.error[700] },
  toastText: { ...typography.body, color: colors.textInverse, fontWeight: '600', flexShrink: 1 },
});
