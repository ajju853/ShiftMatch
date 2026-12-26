import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MatchCard } from '../../components/domain/cards';
import { WorkerMatchActions } from '../../components/domain/MatchActions';
import { Banner, CardSkeletonList, EmptyState } from '../../components/ui/Feedback';
import { PageHeader, Screen } from '../../components/ui/Screen';
import { SegmentedControl } from '../../components/ui/Select';
import { spacing } from '../../constants/theme';
import { ScreenProps } from '../../navigation/types';
import { useMatchStore } from '../../store/matchStore';
import { Match, MatchStatus } from '../../types/api';
import { daysUntilIST } from '../../utils/format';

type ApplicationTab = 'pending' | 'standby' | 'closed';
type BookingTab = 'upcoming' | 'completed' | 'cancelled';

const counterpart = (m: Match) =>
  m.counterpart_business_name || m.counterpart_name || 'Employer';

/**
 * Applications (match != booking) and Bookings share one implementation with
 * different status sets/tabs. Timeline hint on every card explains the state.
 */
export const ApplicationsScreen: React.FC<ScreenProps> = ({ navigation }) => {
  const { matches, isLoading, error, fetchMatches } = useMatchStore();
  const [tab, setTab] = useState<ApplicationTab>('pending');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  const byStatus = (statuses: MatchStatus[]) => matches.filter(m => statuses.includes(m.status));
  const pending = byStatus(['pending_employer']);
  const standby = byStatus(['standby']);
  const closed = byStatus(['rejected', 'withdrawn', 'expired']);
  const data = tab === 'pending' ? pending : tab === 'standby' ? standby : closed;

  return (
    <Screen
      width="worker"
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await fetchMatches();
        setRefreshing(false);
      }}>
      <PageHeader
        title="My Applications"
        subtitle="Application matlab request — booking employer ke accept ke baad banti hai"
      />
      <SegmentedControl
        accessibilityLabel="Application status"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pending', label: 'Pending', count: pending.length },
          { value: 'standby', label: 'Standby', count: standby.length },
          { value: 'closed', label: 'Band', count: closed.length },
        ]}
      />
      <View style={styles.body}>
        {error ? <Banner tone="error" message={error} actionLabel="Retry" onAction={fetchMatches} /> : null}
        {isLoading && matches.length === 0 ? (
          <CardSkeletonList />
        ) : data.length === 0 ? (
          <EmptyState
            icon="hourglass-outline"
            title={
              tab === 'pending'
                ? 'Koi pending application nahi'
                : tab === 'standby'
                  ? 'Standby me kuch nahi'
                  : 'Band applications nahi hain'
            }
            message={
              tab === 'pending'
                ? 'Discover me shift par Apply karo — request yahan dikhegi jab tak employer jawab na de.'
                : 'Slots full hone par accept hue workers standby me aate hain.'
            }
            actionLabel="Shifts dekho"
            onAction={() => navigation.navigate('Discover')}
          />
        ) : (
          <View style={styles.list}>
            {data.map(match => (
              <MatchCard
                key={match.id}
                match={match}
                counterpartLabel={counterpart(match)}
                footer={
                  <WorkerMatchActions
                    match={match}
                    onChat={matchId => navigation.navigate('Chat', { matchId })}
                    onChanged={fetchMatches}
                  />
                }
              />
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
};

export const BookingsScreen: React.FC<ScreenProps> = ({ navigation }) => {
  const { matches, isLoading, error, fetchMatches } = useMatchStore();
  const [tab, setTab] = useState<BookingTab>('upcoming');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  const upcoming = matches.filter(
    m =>
      (m.status === 'matched' || m.status === 'confirmed') &&
      (!m.shift || daysUntilIST(m.shift.date) >= 0),
  );
  const completed = matches.filter(m => m.status === 'attended' || m.status === 'no_show');
  const cancelled = matches.filter(m => m.status === 'cancelled');
  const data = tab === 'upcoming' ? upcoming : tab === 'completed' ? completed : cancelled;

  return (
    <Screen
      width="worker"
      refreshing={refreshing}
      onRefresh={async () => {
        setRefreshing(true);
        await fetchMatches();
        setRefreshing(false);
      }}>
      <PageHeader
        title="My Bookings"
        subtitle="Matched = employer ne accept kiya · Confirmed = tumne bhi pakka kiya"
      />
      <SegmentedControl
        accessibilityLabel="Booking status"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'upcoming', label: 'Upcoming', count: upcoming.length },
          { value: 'completed', label: 'Completed', count: completed.length },
          { value: 'cancelled', label: 'Cancelled', count: cancelled.length },
        ]}
      />
      <View style={styles.body}>
        {error ? <Banner tone="error" message={error} actionLabel="Retry" onAction={fetchMatches} /> : null}
        {isLoading && matches.length === 0 ? (
          <CardSkeletonList />
        ) : data.length === 0 ? (
          <EmptyState
            icon="calendar-outline"
            title={
              tab === 'upcoming'
                ? 'Abhi koi upcoming booking nahi'
                : tab === 'completed'
                  ? 'Abhi koi complete shift nahi'
                  : 'Koi cancelled booking nahi'
            }
            message={
              tab === 'upcoming'
                ? 'Application accept hote hi booking yahan aayegi. Shift se 3 din pehle reconfirm karna hoga.'
                : 'Complete shifts aur unka recorded pay Earnings me bhi dikhta hai.'
            }
            actionLabel={tab === 'upcoming' ? 'Shifts dekho' : 'Earnings dekho'}
            onAction={() =>
              navigation.navigate(tab === 'upcoming' ? 'Discover' : 'Earnings')
            }
          />
        ) : (
          <View style={styles.list}>
            {data.map(match => (
              <MatchCard
                key={match.id}
                match={match}
                counterpartLabel={counterpart(match)}
                footer={
                  <WorkerMatchActions
                    match={match}
                    onChat={matchId => navigation.navigate('Chat', { matchId })}
                    onChanged={fetchMatches}
                  />
                }
              />
            ))}
          </View>
        )}
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  body: { marginTop: spacing[4] },
  list: { gap: spacing[3] },
});
