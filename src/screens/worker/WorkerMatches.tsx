import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';
import { useMatchStore } from '../../store/matchStore';
import { useChatStore } from '../../store/chatStore';

export default function WorkerMatches({ navigation }: any) {
  const { matches, isLoading, fetchMatches, acceptMatch, declineMatch } = useMatchStore();
  const { fetchChatRooms } = useChatStore();
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<'active' | 'pending'>('active');

  useEffect(() => { loadData(); }, []);

  const loadData = async () => { await fetchMatches(); await fetchChatRooms(); };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const accepted = matches.filter(m => m.status === 'ACCEPTED');
  const pending = matches.filter(m => m.status === 'PENDING');
  const data = tab === 'active' ? accepted : pending;

  const getTime = (expiresAt: string) => {
    const diff = new Date(expiresAt).getTime() - Date.now();
    const h = Math.floor(diff / 3600000);
    if (h < 1) return 'Expires soon';
    if (h < 24) return `${h}h remaining`;
    return `${Math.floor(h / 24)}d remaining`;
  };

  const renderItem = ({ item }: any) => (
    <TouchableOpacity
      style={s.card}
      onPress={() => item.status === 'ACCEPTED' && navigation.navigate('Chat', { chatRoomId: item.chatRoomId })}
      activeOpacity={0.92}
    >
      <View style={s.cardLeft}>
        <View style={s.avatar}>
          <Text style={s.avatarText}>{item.employerName.charAt(0)}</Text>
        </View>
        <View style={[s.scoreBadge,
          item.score >= 85 ? s.scoreHigh : item.score >= 70 ? s.scoreMid : s.scoreLow
        ]}>
          <Text style={s.scoreText}>{item.score}</Text>
        </View>
      </View>
      <View style={s.cardCenter}>
        <Text style={s.cardName} numberOfLines={1}>{item.employerName}</Text>
        <Text style={s.cardShift} numberOfLines={1}>{item.shiftTitle}</Text>
        <View style={s.cardTimeRow}>
          <Ionicons name="time-outline" size={10} color={COLORS.textLighter} />
          <Text style={s.cardTime}>{getTime(item.expiresAt)}</Text>
        </View>
      </View>
      {item.status === 'PENDING' ? (
        <View style={s.actions}>
          <TouchableOpacity style={s.declineBtn} onPress={() => declineMatch(item.id)}>
            <Ionicons name="close" size={14} color={COLORS.error} />
          </TouchableOpacity>
          <TouchableOpacity style={s.acceptBtn} onPress={() => acceptMatch(item.id)}>
            <Ionicons name="checkmark" size={14} color="#FFF" />
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity style={s.chatBtn} onPress={() => navigation.navigate('Chat', { chatRoomId: item.chatRoomId })}>
          <Ionicons name="chatbubble" size={16} color={COLORS.primary} />
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={s.container}>
      <View style={s.section}>
        <Text style={s.title}>Matches</Text>
        <View style={s.tabs}>
          {(['active', 'pending'] as const).map(t => (
            <TouchableOpacity key={t} style={[s.tab, tab === t && s.tabActive]} onPress={() => setTab(t)}>
              <Text style={[s.tabText, tab === t && s.tabTextActive]}>
                {t.charAt(0).toUpperCase() + t.slice(1)}
                <Text style={s.tabCount}> ({tab === t ? (t === 'active' ? accepted.length : pending.length) : (t === 'active' ? accepted.length : pending.length)})</Text>
              </Text>
            </TouchableOpacity>
          ))}
        </View>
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
            <Text style={s.emptyTitle}>{tab === 'active' ? 'No active matches' : 'No pending requests'}</Text>
            <Text style={s.emptySub}>{tab === 'active' ? 'Keep swiping to find your next shift' : 'Pending requests will appear here'}</Text>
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
  list: { padding: 16, paddingTop: 8 },
  card: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface,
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
  cardShift: { fontSize: 11, color: COLORS.textLight, marginTop: 1 },
  cardTimeRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 3 },
  cardTime: { fontSize: 10, color: COLORS.textLighter },
  actions: { flexDirection: 'column', gap: 5 },
  acceptBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  declineBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: `${COLORS.error}12`, justifyContent: 'center', alignItems: 'center' },
  chatBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: `${COLORS.primary}10`, justifyContent: 'center', alignItems: 'center' },
  empty: { alignItems: 'center', paddingVertical: 48 },
  emptyIconWrap: { width: 68, height: 68, borderRadius: 34, backgroundColor: `${COLORS.primary}10`, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 3 },
  emptySub: { fontSize: 12, color: COLORS.textLight, textAlign: 'center', paddingHorizontal: 40, lineHeight: 17 },
});
