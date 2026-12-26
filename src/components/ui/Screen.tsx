import React from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, contentWidth, spacing, typography } from '../../constants/theme';
import { createShadow } from '../../utils/platform';
import { useResponsive } from '../../hooks/useResponsive';
import { IconButton } from './Button';

interface ScreenProps {
  children: React.ReactNode;
  /** Content column: worker 640 / employer 1120 / admin 1200 / auth 440. */
  width?: keyof typeof contentWidth;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  style?: ViewStyle;
  contentStyle?: ViewStyle;
}

/** Page container: centred max-width column on desktop, padded on phone. */
export const Screen: React.FC<ScreenProps> = ({
  children,
  width = 'worker',
  scroll = true,
  refreshing = false,
  onRefresh,
  style,
  contentStyle,
}) => {
  const { isPhone } = useResponsive();
  const inner = (
    <View
      style={[
        styles.inner,
        !scroll && styles.innerFill,
        { maxWidth: contentWidth[width], paddingHorizontal: isPhone ? spacing[4] : spacing[6] },
        contentStyle,
      ]}>
      {children}
    </View>
  );
  return (
    <SafeAreaView style={[styles.root, style]} edges={['top']}>
      {scroll ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.primary}
              />
            ) : undefined
          }>
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
};

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
}

export const PageHeader: React.FC<PageHeaderProps> = ({ title, subtitle, onBack, right }) => (
  <View style={styles.header}>
    {onBack ? (
      <IconButton icon="chevron-back" accessibilityLabel="Wapas jao" onPress={onBack} />
    ) : null}
    <View style={styles.headerText}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
    {right}
  </View>
);

export const SectionHeader: React.FC<{
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, actionLabel, onAction }) => (
  <View style={styles.sectionHeader}>
    <Text style={styles.sectionTitle} accessibilityRole="header">
      {title}
    </Text>
    {actionLabel && onAction ? (
      <Text
        accessibilityRole="button"
        accessibilityLabel={actionLabel}
        onPress={onAction}
        style={styles.sectionAction}>
        {actionLabel}
      </Text>
    ) : null}
  </View>
);

export const Card: React.FC<{
  children: React.ReactNode;
  style?: ViewStyle;
  accessibilityLabel?: string;
}> = ({ children, style, accessibilityLabel }) => (
  <View style={[styles.card, style]} accessibilityLabel={accessibilityLabel}>
    {children}
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  inner: {
    width: '100%',
    alignSelf: 'center',
    paddingTop: spacing[4],
    paddingBottom: spacing[10],
  },
  innerFill: { flex: 1, paddingBottom: spacing[3] },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    marginBottom: spacing[4],
  },
  headerText: { flex: 1 },
  title: { fontSize: 28, lineHeight: 33, fontWeight: '800', letterSpacing: -0.6, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: 3, fontWeight: '500' },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing[6],
    marginBottom: spacing[3],
  },
  sectionTitle: { fontSize: 19, fontWeight: '800', letterSpacing: -0.3, color: colors.textPrimary },
  sectionAction: {
    ...typography.buttonSmall,
    color: colors.primary,
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[2],
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15,42,92,0.08)',
    padding: spacing[5],
    ...createShadow(4, 0.06, 18, 2),
  },
});
