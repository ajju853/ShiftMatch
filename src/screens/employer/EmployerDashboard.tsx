import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl,
  Alert, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';
import { useEmployerStore } from '../../store/employerStore';
import { apiErrorMessage } from '../../api/client';
import { Candidate, Match, Shift } from '../../types/api';
import CreateShiftScreen from './CreateShiftScreen';

type ViewMode =
  | { kind: 'list' }
  | { kind: 'create' }
  | { kind: 'detail'; shift: Shift };

const isTodayOrPast = (dateStr: string): boolean =>
  dateStr <= new Date().toISOString().slice(0, 10);

export default function EmployerDashboard({ navigation }: any) {
  const {
    myShifts, candidates, shiftMatches, error,
    fetchMyShifts, cancelShift, fetchCandidates, acceptCandidate,
    rejectCandidate, fetchShiftMatches, markAttendance,
  } = useEmployerStore();
  const [view, setView] = useState<ViewMode>({ kind: 'list' });
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => { fetchMyShifts(); }, [fetchMyShifts]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchMyShifts();
    setRefreshing(false);
  };

  const runAction = async (id: string, action: () => Promise<unknown>) => {
    setBusyId(id);
    try {
      await action();
    } catch (e) {
      Alert.alert('Error', apiErrorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  if (view.kind === 'create') {
    return (
      <CreateShiftScreen
        onBack={() => setView({ kind: 'list' })}
        onDone={() => {
          setView({ kind: 'list' });
          fetchMyShifts();
        }}
      />
    );
  }

  if (view.kind === 'detail') {
    const shift = myShifts.find(s => s.id === view.shift.id) || view.shift;
    const shiftCandidates = candidates[shift.id] || [];
    const pending = shiftCandidates.filter(c => c.status === 'pending_employer');
    const accepted = shiftMatches[shift.id] || [];
    const canMarkAttendance = isTodayOrPast(shift.date);

    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setView({ kind: 'list' })} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={22} color={COLORS.text} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerTitle} numberOfLines={1}>{shift.title}</Text>
            <Text style={styles.headerSub}>
              {shift.date} · {shift.start_time.slice(0, 5)}–{shift.end_time.slice(0, 5)} · ₹{shift.pay_inr.toLocaleString('en-IN')} · {shift.slots_filled}/{shift.slots} slots bhare
            </Text>
          </View>
          {shift.status === 'open' && (
            <TouchableOpacity
              style={styles.cancelShiftBtn}
              onPress={() =>
                Alert.alert('Shift cancel karein?', 'Pending/matched sab cancel ho jayenge.', [
                  { text: 'Nahi', style: 'cancel' },
                  {
                    text: 'Haan',
                    style: 'destructive',
                    onPress: () =>
                      runAction(shift.id, async () => {
                        await cancelShift(shift.id);
                        setView({ kind: 'list' });
                      }),
                  },
                ])
              }
            >
              <Text style={styles.cancelShiftText}>Cancel</Text>
            </TouchableOpacity>
          )}
        </View>

        <ScrollView contentContainerStyle={styles.listContent}>
          <Text style={styles.sectionTitle}>
            Candidates ({pending.length}) — score ke hisaab se
          </Text>
          {pending.length === 0 ? (
            <Text style={styles.emptyText}>
              Abhi kisi worker ne like nahi kiya. Shift feed me dikh rahi hai.
            </Text>
          ) : (
            pending.map((candidate: Candidate) => (
              <View key={candidate.match_id} style={styles.card}>
                <View style={styles.cardTop}>
                  <Text style={styles.cardName}>
                    {candidate.worker.name || 'Worker'}
                    {candidate.super_like ? '  ★' : ''}
                  </Text>
                  <View style={styles.scoreBadge}>
                    <Text style={styles.scoreText}>{Math.round(candidate.score)}% match</Text>
                  </View>
                </View>
                <Text style={styles.cardMeta}>
                  {(candidate.worker.skills || []).join(', ') || 'Skills nahi diye'}
                  {candidate.worker.area ? ` · ${candidate.worker.area}` : ''}
                  {candidate.worker.rating_count > 0
                    ? ` · ★ ${candidate.worker.rating_avg?.toFixed(1)}`
                    : ''}
                  {candidate.worker.show_up_rate != null
                    ? ` · show-up ${Math.round(candidate.worker.show_up_rate * 100)}%`
                    : ' · naya worker'}
                </Text>
                <View style={styles.actionRow}>
                  <TouchableOpacity
                    style={[styles.acceptBtn, busyId === candidate.match_id && styles.btnDisabled]}
                    disabled={busyId === candidate.match_id}
                    onPress={() =>
                      runAction(candidate.match_id, async () => {
                        const result = await acceptCandidate(shift.id, candidate.match_id);
                        Alert.alert(
                          result.status === 'standby' ? 'Standby me gaya' : 'Match ho gaya',
                          result.status === 'standby'
                            ? 'Slots full hain, worker standby list me hai.'
                            : 'Chat khul gaya hai, worker se baat kar sakte ho.',
                        );
                      })
                    }
                  >
                    <Text style={styles.acceptBtnText}>Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.rejectBtn, busyId === candidate.match_id && styles.btnDisabled]}
                    disabled={busyId === candidate.match_id}
                    onPress={() =>
                      runAction(candidate.match_id, () =>
                        rejectCandidate(shift.id, candidate.match_id),
                      )
                    }
                  >
                    <Text style={styles.rejectBtnText}>Reject</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}

          <Text style={[styles.sectionTitle, { marginTop: 24 }]}>
            Matched workers ({accepted.length})
          </Text>
          {accepted.length === 0 ? (
            <Text style={styles.emptyText}>Abhi koi matched worker nahi hai.</Text>
          ) : (
            accepted.map((match: Match) => {
              const candidateInfo = shiftCandidates.find(
                c => c.match_id === match.id,
              );
              return (
                <View key={match.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardName}>
                      {candidateInfo?.worker.name || 'Worker'}
                    </Text>
                    <Text style={styles.statusText}>
                      {match.status}
                      {match.status === 'standby' && match.standby_position
                        ? ` #${match.standby_position}`
                        : ''}
                    </Text>
                  </View>
                  <View style={styles.actionRow}>
                    {['matched', 'confirmed'].includes(match.status) && (
                      <TouchableOpacity
                        style={styles.rejectBtn}
                        onPress={() =>
                          navigation.navigate('Chat', { matchId: match.id })
                        }
                      >
                        <Text style={[styles.rejectBtnText, { color: COLORS.primary }]}>
                          Chat
                        </Text>
                      </TouchableOpacity>
                    )}
                    {canMarkAttendance &&
                      ['matched', 'confirmed'].includes(match.status) && (
                        <>
                          <TouchableOpacity
                            style={[styles.acceptBtn, busyId === match.id && styles.btnDisabled]}
                            disabled={busyId === match.id}
                            onPress={() =>
                              runAction(match.id, async () => {
                                await markAttendance(shift.id, match.id, true);
                                Alert.alert('Attendance lag gayi', 'Fee ledger me jud gayi hai.');
                              })
                            }
                          >
                            <Text style={styles.acceptBtnText}>Aaya tha</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={[styles.rejectBtn, busyId === match.id && styles.btnDisabled]}
                            disabled={busyId === match.id}
                            onPress={() =>
                              runAction(match.id, () =>
                                markAttendance(shift.id, match.id, false),
                              )
                            }
                          >
                            <Text style={styles.rejectBtnText}>Nahi aaya</Text>
                          </TouchableOpacity>
                        </>
                      )}
                  </View>
                  {!canMarkAttendance && ['matched', 'confirmed'].includes(match.status) && (
                    <Text style={styles.cardMeta}>
                      Attendance shift wale din mark hogi.
                    </Text>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  const renderShiftCard = ({ item }: { item: Shift }) => (
    <TouchableOpacity
      style={styles.shiftCard}
      onPress={() => {
        setView({ kind: 'detail', shift: item });
        fetchCandidates(item.id).catch(e => Alert.alert('Error', apiErrorMessage(e)));
        fetchShiftMatches(item.id).catch(() => undefined);
      }}
    >
      <View style={styles.shiftHeader}>
        <Text style={styles.shiftTitle}>{item.title}</Text>
        <View style={styles.statusBadge}>
          <Text style={styles.statusBadgeText}>{item.status}</Text>
        </View>
      </View>
      <View style={styles.shiftDetails}>
        <View style={styles.detailRow}>
          <Ionicons name="calendar-outline" size={16} color={COLORS.textLight} />
          <Text style={styles.detailText}>
            {item.date} · {item.start_time.slice(0, 5)}–{item.end_time.slice(0, 5)}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Ionicons name="cash-outline" size={16} color={COLORS.textLight} />
          <Text style={styles.detailText}>₹{item.pay_inr.toLocaleString('en-IN')} / shift</Text>
        </View>
        <View style={styles.detailRow}>
          <Ionicons name="people-outline" size={16} color={COLORS.textLight} />
          <Text style={styles.detailText}>
            {item.slots_filled}/{item.slots} slots bhare · {item.area}, {item.city}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>My Shifts</Text>
        <TouchableOpacity
          style={styles.createButton}
          onPress={() => setView({ kind: 'create' })}
        >
          <Ionicons name="add" size={24} color="#FFFFFF" />
          <Text style={styles.createButtonText}>Post Shift</Text>
        </TouchableOpacity>
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <FlatList
        data={myShifts}
        keyExtractor={item => item.id}
        renderItem={renderShiftCard}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyText}>Abhi koi shift post nahi ki</Text>
            <TouchableOpacity
              style={styles.emptyButton}
              onPress={() => setView({ kind: 'create' })}
            >
              <Text style={styles.emptyButtonText}>Pehli shift post karo</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  headerTitle: { fontSize: 24, fontWeight: 'bold', color: COLORS.text },
  headerSub: { fontSize: 12, color: COLORS.textLight, marginTop: 2 },
  backBtn: { padding: 4, marginRight: 6 },
  createButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 25, gap: 8 },
  createButtonText: { color: '#FFFFFF', fontWeight: '600' },
  cancelShiftBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: COLORS.error },
  cancelShiftText: { color: COLORS.error, fontSize: 12, fontWeight: '700' },
  errorText: { color: COLORS.error, fontSize: 12, paddingHorizontal: 16, paddingTop: 8 },
  listContent: { padding: 16 },
  shiftCard: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  shiftHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  shiftTitle: { fontSize: 16, fontWeight: '600', color: COLORS.text, flex: 1 },
  statusBadge: { backgroundColor: `${COLORS.success}10`, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusBadgeText: { fontSize: 11, fontWeight: '600', color: COLORS.success, textTransform: 'capitalize' },
  shiftDetails: { gap: 8 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  detailText: { fontSize: 14, color: COLORS.textLight },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 10 },
  card: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 14, marginBottom: 10 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardName: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  cardMeta: { fontSize: 12, color: COLORS.textLight, marginTop: 4 },
  scoreBadge: { backgroundColor: `${COLORS.primary}12`, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  scoreText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  statusText: { fontSize: 12, fontWeight: '700', color: COLORS.primary, textTransform: 'capitalize' },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  acceptBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 18 },
  acceptBtnText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  rejectBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border },
  rejectBtnText: { fontSize: 13, fontWeight: '600', color: COLORS.error },
  btnDisabled: { opacity: 0.5 },
  emptyContainer: { alignItems: 'center', paddingVertical: 48 },
  emptyText: { fontSize: 14, color: COLORS.textLight, marginBottom: 16 },
  emptyButton: { backgroundColor: COLORS.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 25 },
  emptyButtonText: { color: '#FFFFFF', fontWeight: '600' },
});
