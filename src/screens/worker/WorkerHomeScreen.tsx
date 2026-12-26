import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { matchesApi } from '../../api/matches';
import { shiftsApi } from '../../api/shifts';
import { MatchCard, ShiftCard } from '../../components/domain/cards';
import { ProgressRing } from '../../components/ui/Brand';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Select';
import { CardSkeletonList, EmptyState, ErrorState } from '../../components/ui/Feedback';
import { Card, Screen, SectionHeader } from '../../components/ui/Screen';
import { borderRadius, colors, palette, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { useResponsive } from '../../hooks/useResponsive';
import { ScreenProps } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { ShiftCategory } from '../../types/api';
import { daysUntilIST, profileCompletion } from '../../utils/format';
import { CATEGORY_LABEL } from '../../utils/status';

const CATEGORIES = Object.keys(CATEGORY_LABEL) as ShiftCategory[];

/**
 * Worker home: greeting, profile-completion ring, recommended shifts
 * (real feed, match %), upcoming bookings, quick status. Desktop adds
 * search entry + category shortcuts (reference direction, real data).
 */
export default function WorkerHomeScreen({ navigation }: ScreenProps) {
  const user = useAuthStore(s => s.user);
  const { isDesktop } = useResponsive();
  const feed = useAsync(() => shiftsApi.feed({ limit: 12 }), []);
  const matches = useAsync(() => matchesApi.mine({ limit: 100 }), []);

  const firstName = user?.name?.split(' ')[0] || 'dost';
  const completion = user ? profileCompletion(user) : null;
  const upcoming = (matches.data?.items ?? [])
    .filter(
      m =>
        (m.status === 'matched' || m.status === 'confirmed') &&
        m.shift &&
        daysUntilIST(m.shift.date) >= 0,
    )
    .sort((a, b) => (a.shift!.date < b.shift!.date ? -1 : 1))
    .slice(0, 3);
  const pendingCount = (matches.data?.items ?? []).filter(
    m => m.status === 'pending_employer' || m.status === 'standby',
  ).length;
  const recommended = (feed.data?.items ?? []).slice(0, isDesktop ? 6 : 4);

  return (
    <Screen
      width={isDesktop ? 'employer' : 'worker'}
      refreshing={feed.isRefreshing || matches.isRefreshing}
      onRefresh={() => {
        feed.reload();
        matches.reload();
      }}>
      <View style={styles.heroPanel}>
      <View style={styles.greetingRow}>
        <View style={styles.greetingText}>
          <Text style={styles.greeting} accessibilityRole="header">
            Hello {firstName}
          </Text>
          <Text style={styles.greetingHint}>
            {user?.area ? `${user.area}, ${user.city ?? ''} ke aas-paas ki shifts` : 'Find your next opportunity'}
          </Text>
        </View>
        {pendingCount > 0 ? (
          <Button
            label={`${pendingCount} application${pendingCount === 1 ? '' : 's'} pending`}
            variant="secondary"
            size="sm"
            icon="hourglass-outline"
            onPress={() => navigation.navigate('Applications')}
          />
        ) : null}
      </View>

      {completion && completion.percent < 100 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Profile ${completion.percent} percent complete. Complete karo`}
          onPress={() => navigation.navigate('Onboarding')}
          style={({ pressed }) => [styles.completionCard, pressed && styles.pressed]}>
          <View style={styles.completionText}>
            <Text style={styles.completionTitle}>Complete your profile</Text>
            <Text style={styles.completionHint}>
              Baki: {completion.missing.join(', ')}. Complete profile ko zyada aur
              behtar matches milte hain.
            </Text>
            <Text style={styles.completionCta}>Complete profile →</Text>
          </View>
          <ProgressRing percent={completion.percent} size={72} onDark />
        </Pressable>
      ) : null}

      <>
          <Pressable
            accessibilityRole="search"
            accessibilityLabel="Shifts search karo"
            onPress={() => navigation.navigate('Discover')}
            style={({ pressed }) => [styles.searchBar, pressed && styles.pressed]}>
            <Ionicons name="search" size={19} color={colors.textTertiary} />
            <Text style={styles.searchPlaceholder}>Search shifts, skills, location…</Text>
            <View style={styles.searchButton}>
              <Text style={styles.searchButtonText}>Search</Text>
            </View>
          </Pressable>
          <SectionHeader title="Popular categories" />
          <View style={styles.categoryRow}>
            {CATEGORIES.map(category => (
              <Chip
                key={category}
                label={CATEGORY_LABEL[category]}
                onPress={() => navigation.navigate('Discover', { category })}
                accessibilityLabel={`${CATEGORY_LABEL[category]} shifts dekho`}
              />
            ))}
          </View>
      </>
      </View>

      <SectionHeader
        title="Top matches for you"
        actionLabel="Sab dekho"
        onAction={() => navigation.navigate('Discover')}
      />
      {feed.isLoading ? (
        <CardSkeletonList count={2} />
      ) : feed.error ? (
        <ErrorState error={feed.error} onRetry={feed.reload} />
      ) : recommended.length === 0 ? (
        <EmptyState
          icon="briefcase-outline"
          title="Abhi tumhare sheher me open shift nahi"
          message="Profile me city/area sahi rakho. Nayi shift aate hi yahan aur Discover me dikhegi."
          actionLabel="Profile check karo"
          onAction={() => navigation.navigate('Profile')}
        />
      ) : (
        <View style={[styles.cardGrid, isDesktop && styles.cardGridDesktop]}>
          {recommended.map(shift => (
            <View key={shift.id} style={isDesktop ? styles.gridCell : undefined}>
              <ShiftCard
                shift={shift}
                onPress={() => navigation.navigate('ShiftDetail', { shiftId: shift.id })}
                footer={
                  <Button
                    label="Apply karo"
                    size="sm"
                    onPress={() => navigation.navigate('ShiftDetail', { shiftId: shift.id })}
                    style={styles.applyButton}
                  />
                }
              />
            </View>
          ))}
        </View>
      )}

      <SectionHeader
        title="Upcoming bookings"
        actionLabel="Bookings dekho"
        onAction={() => navigation.navigate('Bookings')}
      />
      {matches.isLoading ? (
        <CardSkeletonList count={1} />
      ) : matches.error ? (
        <ErrorState error={matches.error} onRetry={matches.reload} />
      ) : upcoming.length === 0 ? (
        <Card>
          <Text style={styles.noBooking}>
            Abhi koi upcoming booking nahi. Apply karo, employer accept kare to
            match hoga, phir reconfirm karke booking pakki hogi.
          </Text>
        </Card>
      ) : (
        <View style={styles.cardGrid}>
          {upcoming.map(match => (
            <MatchCard
              key={match.id}
              match={match}
              counterpartLabel={
                match.counterpart_business_name || match.counterpart_name || 'Employer'
              }
              onPress={() => navigation.navigate('Bookings')}
            />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroPanel: {
    backgroundColor: palette.navy[800],
    ...(Platform.OS === 'web'
      ? ({ backgroundImage: 'linear-gradient(150deg, #120D33 0%, #2E1065 60%, #7C3AED 135%)' } as object)
      : null),
    borderRadius: 28,
    borderWidth: 1,
    borderColor: palette.primary[200],
    padding: spacing[5],
    marginBottom: spacing[2],
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
    flexWrap: 'wrap',
  },
  greetingText: { flex: 1, minWidth: 200 },
  greeting: { ...typography.h3, fontSize: 28, color: colors.textPrimary },
  greetingHint: { ...typography.body, color: colors.textSecondary, marginTop: 2 },
  completionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[4],
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: borderRadius.xl,
    padding: spacing[5],
    marginTop: spacing[4],
  },
  completionText: { flex: 1, gap: 4 },
  completionTitle: { ...typography.h5, color: colors.textInverse },
  completionHint: { ...typography.body, color: colors.sidebarText },
  completionCta: { ...typography.button, color: palette.primary[300], marginTop: spacing[1] },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingLeft: spacing[4],
    paddingRight: spacing[2],
    minHeight: 56,
    marginTop: spacing[5],
  },
  searchPlaceholder: { ...typography.body, fontSize: 15, color: colors.textTertiary, flex: 1 },
  searchButton: {
    backgroundColor: palette.primary[600],
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing[5],
    minHeight: 44,
    justifyContent: 'center',
  },
  searchButtonText: { ...typography.button, color: colors.textInverse },
  categoryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  cardGrid: { gap: spacing[3] },
  cardGridDesktop: { flexDirection: 'row', flexWrap: 'wrap' },
  gridCell: { width: '48.5%' },
  applyButton: { marginTop: spacing[2] },
  noBooking: { ...typography.body, color: colors.textSecondary },
  pressed: { opacity: 0.88 },
});
