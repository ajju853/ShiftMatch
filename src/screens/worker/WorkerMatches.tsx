import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl, Platform, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';
import { useMatchStore } from '../../store/matchStore';
import { apiErrorMessage } from '../../api/client';
import { Match, MatchStatus } from '../../types/api';

const STATUS_LABEL: Record<MatchStatus, string> = {
  pending_employer: 'Employer ka jawab baki',
  matched: 'Match ho gaya',
  confirmed: 'Confirmed — jaana pakka',
  standby: 'Standby list me',
  attended: 'Shift complete',
  no_show: 'No-show laga',
  rejected: 'Employer ne mana kiya',
  withdrawn: 'Request wapas li',
  cancelled: 'Cancel ho gaya',
};

const ACTIVE_STATUSES: MatchStatus[] = ['matched', 'confirmed', 'standby', 'attended'];

const daysUntil = (dateStr: string): number => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
};

export default function WorkerMatches({ navigation }: any) {
  const { matches, error, fetchMatches, reconfirm, cancel, rate } = useMatchStore();
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<'active' | 'pending'>('active');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rated, setRated] = useState<Record<string, number>>({});

  useEffect(() => { fetchMatches(); }, [fetchMatches]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchMatches();
    setRefreshing(false);
  };

  const active = matches.filter(m => ACTIVE_STATUSES.includes(m.status));
  const pending = matches.filter(m => m.status === 'pending_employer');
  const data = tab === 'active' ? active : pending;

  const runAction = async (matchId: string, action: () => Promise<unknown>) => {
    setBusyId(matchId);
    try {
      await action();
    } catch (e) {
      Alert.alert('Error', apiErrorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  const renderItem = ({ item }: { item: Match }) => {
    const shift = item.shift;
    const businessName = shift?.employer_business_name || 'Employer';
    const canChat = ['matched', 'confirmed', 'attended'].includes(item.status);
    const canReconfirm =
      item.status === 'matched' && shift !== null && daysUntil(shift.date) <= 3 && daysUntil(shift.date) >= 0;
    const busy = busyId === item.id;

    return (
      <View style={s.card}>
        <View style={s.cardLeft}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{businessName.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={[s.scoreBadge,
            item.score >= 85 ? s.scoreHigh : item.score >= 70 ? s.scoreMid : s.scoreLow,
          ]}>
            <Text style={s.scoreText}>{Math.round(item.score)}</Text>
          </View>
        </View>
        <View style={s.cardCenter}>
          <Text style={s.cardName} numberOfLines={1}>{businessName}</Text>
          <Text style={s.cardShift} numberOfLines={1}>{shift?.title || 'Shift'}</Text>
          <Text style={s.cardMeta}>
            {shift
              ? `${new Date(`${shift.date}T${shift.start_time}`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · ${shift.start_time.slice(0, 5)}–${shift.end_time.slice(0, 5)} · ₹${shift.pay_inr.toLocaleString('en-IN')}`
              : ''}
          </Text>
          <Text style={s.statusText}>
            {STATUS_LABEL[item.status]}
            {item.status === 'standby' && item.standby_position
              ? ` (#${item.standby_position})`
              : ''}
            {item.super_like ? ' · ★ Super like' : ''}
          </Text>

          <View style={s.actionRow}>
            {canReconfirm && (
              <TouchableOpacity
                style={[s.primaryBtn, busy && s.btnDisabled]}
                disabled={busy}
                onPress={() => runAction(item.id, () => reconfirm(item.id))}
              >
                <Text style={s.primaryBtnText}>Main aa raha hoon</Text>
              </TouchableOpacity>
            )}
            {canChat && (
              <TouchableOpacity
                style={s.secondaryBtn}
                onPress={() => navigation.navigate('Chat', { matchId: item.id })}
              >
                <Ionicons name="chatbubble" size={14} color={COLORS.primary} />
                <Text style={s.secondaryBtnText}>Chat</Text>
              </TouchableOpacity>
            )}
            {['pending_employer', 'matched', 'confirmed', 'standby'].includes(item.status) && (
              <TouchableOpacity
                style={[s.secondaryBtn, busy && s.btnDisabled]}
                disabled={busy}
                onPress={() =>
                  Alert.alert('Cancel karein?', 'Ye match/request cancel ho jayegi.', [
                    { text: 'Nahi', style: 'cancel' },
                    {
                      text: 'Haan, cancel',
                      style: 'destructive',
                      onPress: () => runAction(item.id, () => cancel(item.id)),
                    },
                  ])
                }
              >
                <Text style={[s.secondaryBtnText, { color: COLORS.error }]}>Cancel</Text>
              </TouchableOpacity>
            )}
          </View>

          {item.status === 'attended' && (
            <View style={s.rateRow}>
              <Text style={s.rateLabel}>Employer ko rating do:</Text>
              {[1, 2, 3, 4, 5].map(star => (
                <TouchableOpacity
                  key={star}
                  disabled={busy || rated[item.id] !== undefined}
                  onPress={() =>
                    runAction(item.id, async () => {
                      await rate(item.id, star);
                      setRated(prev => ({ ...prev, [item.id]: star }));
                    })
                  }
                >
                  <Ionicons
                    name={(rated[item.id] ?? 0) >= star ? 'star' : 'star-outline'}
                    size={20}
                    color="#FFD43B"
                  />
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={s.container}>
      <View style={s.section}>
        <Text style={s.title}>Matches</Text>
        <View style={s.tabs}>
          {(['active', 'pending'] as const).map(t => (
            <TouchableOpacity key={t} style={[s.tab, tab === t && s.tabActive]} onPress={() => setTab(t)}>
              <Text style={[s.tabText, tab === t && s.tabTextActive]}>
                {t === 'active' ? 'Active' : 'Pending'}
                <Text style={s.tabCount}> ({t === 'active' ? active.length : pending.length})</Text>
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        {error ? <Text style={s.errorText}>{error}</Text> : null}
      </View>

      <FlatList
        data={data}
        keyExtractor={i => i.id}
        renderItem={renderItem}
        contentContainerStyle={s.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
        ListEmptyComponent={
          <View style={s.empty}>
            <View style={s.emptyIconWrap}>
              <Ionicons name={tab === 'active' ? 'heart-outline' : 'time-outline'} size={32} color={COLORS.primary} />
            </View>
            <Text style={s.emptyTitle}>{tab === 'active' ? 'Abhi koi active match nahi' : 'Koi pending request nahi'}</Text>
            <Text style={s.emptySub}>
              {tab === 'active'
                ? 'Discover me shifts swipe karo, employer accept karega to match yahan aayega'
                : 'Like ki hui shifts yahan dikhengi jab tak employer jawab na de'}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  section: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 4 },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5, marginBottom: 14 },
  tabs: { flexDirection: 'row', gap: 6 },
  tab: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 18, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderLight },
  tabActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabText: { fontSize: 13, fontWeight: '600', color: COLORS.textLight },
  tabTextActive: { color: '#FFF' },
  tabCount: { fontWeight: '500', opacity: 0.7 },
  errorText: { color: COLORS.error, fontSize: 12, marginTop: 8 },
  list: { padding: 16, paddingTop: 8 },
  card: {
    flexDirection: 'row', alignItems: 'flex-start', backgroundColor: COLORS.surface,
    borderRadius: 16, padding: 14, marginBottom: 10,
    ...Platform.select({ web: { boxShadow: '0 1px 4px rgba(0,0,0,0.04)' }, ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4 }, android: { elevation: 1 } }),
  },
  cardLeft: { position: 'relative', marginRight: 14 },
  avatar: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.primary,
    justifyContent: 'center', alignItems: 'center',
  },
  avatarText: { fontSize: 18, fontWeight: '700', color: '#FFF' },
  scoreBadge: {
    position: 'absolute', bottom: -3, right: -3, minWidth: 20, height: 16, borderRadius: 8,
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4,
    borderWidth: 2, borderColor: COLORS.surface,
  },
  scoreHigh: { backgroundColor: COLORS.success },
  scoreMid: { backgroundColor: COLORS.warning },
  scoreLow: { backgroundColor: COLORS.error },
  scoreText: { fontSize: 8, fontWeight: '700', color: '#FFF' },
  cardCenter: { flex: 1 },
  cardName: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  cardShift: { fontSize: 12, color: COLORS.textLight, marginTop: 1 },
  cardMeta: { fontSize: 11, color: COLORS.textLighter, marginTop: 3 },
  statusText: { fontSize: 11, fontWeight: '600', color: COLORS.primary, marginTop: 4 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  primaryBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18 },
  primaryBtnText: { color: '#FFF', fontSize: 12, fontWeight: '700' },
  secondaryBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18,
    borderWidth: 1, borderColor: COLORS.border,
  },
  secondaryBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
  btnDisabled: { opacity: 0.5 },
  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 10 },
  rateLabel: { fontSize: 11, color: COLORS.textLight, marginRight: 4 },
  empty: { alignItems: 'center', paddingVertical: 48 },
  emptyIconWrap: { width: 68, height: 68, borderRadius: 34, backgroundColor: `${COLORS.primary}10`, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 3 },
  emptySub: { fontSize: 12, color: COLORS.textLight, textAlign: 'center', paddingHorizontal: 40, lineHeight: 17 },
});
