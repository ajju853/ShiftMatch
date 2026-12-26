import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';
import { useChatStore } from '../../store/chatStore';
import { useAuthStore } from '../../store/authStore';
import { apiErrorMessage } from '../../api/client';
import { Message } from '../../types/api';

export default function ChatScreen({ route }: any) {
  const routeMatchId: string | undefined = route?.params?.matchId;
  const { user } = useAuthStore();
  const { rooms, messages, isLoading, error, fetchRooms, openChat, closeChat, sendMessage } =
    useChatStore();
  const [activeMatchId, setActiveMatchId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [opening, setOpening] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);

  const myRole = user?.role ?? 'worker';

  const openConversation = useCallback(
    async (matchId: string) => {
      setActiveMatchId(matchId);
      setOpening(true);
      try {
        await openChat(matchId);
      } catch (e) {
        Alert.alert('Chat nahi khula', apiErrorMessage(e));
        setActiveMatchId(null);
      } finally {
        setOpening(false);
      }
    },
    [openChat],
  );

  useEffect(() => {
    fetchRooms(myRole);
  }, [fetchRooms, myRole]);

  // Matches screen se Chat button dabane par seedha conversation khule.
  useEffect(() => {
    if (routeMatchId) {
      openConversation(routeMatchId);
    }
  }, [routeMatchId, openConversation]);

  useEffect(() => () => closeChat(), [closeChat]);

  const room = activeMatchId ? rooms.find(r => r.matchId === activeMatchId) : null;
  const msgs = activeMatchId ? messages[activeMatchId] || [] : [];

  const handleSend = async () => {
    if (!text.trim() || !activeMatchId) {return;}
    const body = text.trim();
    setText('');
    try {
      await sendMessage(activeMatchId, body);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      Alert.alert('Message nahi gaya', apiErrorMessage(e));
      setText(body);
    }
  };

  if (isLoading && rooms.length === 0 && !activeMatchId) {
    return (
      <SafeAreaView style={s.container}>
        <View style={s.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!activeMatchId) {
    return (
      <SafeAreaView style={s.container}>
        <View style={s.section}>
          <Text style={s.title}>Messages</Text>
          {error ? <Text style={s.errorText}>{error}</Text> : null}
        </View>
        <FlatList
          data={rooms}
          keyExtractor={i => i.matchId}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={s.roomCard}
              onPress={() => openConversation(item.matchId)}
              activeOpacity={0.7}
            >
              <View style={s.roomAvatar}>
                <Text style={s.roomAvatarText}>
                  {item.otherName.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={s.roomInfo}>
                <Text style={s.roomName}>{item.otherName}</Text>
                <Text style={s.roomShift}>{item.shiftTitle}</Text>
                <Text style={s.roomStatus}>{item.status}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={COLORS.textLighter} />
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <View style={s.emptyIconWrap}>
                <Ionicons name="chatbubbles-outline" size={32} color={COLORS.primary} />
              </View>
              <Text style={s.emptyTitle}>Abhi koi conversation nahi</Text>
              <Text style={s.emptySub}>
                Match pakka hone par chat yahan khulega
              </Text>
            </View>
          }
          contentContainerStyle={rooms.length === 0 ? s.emptyList : undefined}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container}>
      <View style={s.chatHeader}>
        <TouchableOpacity
          onPress={() => {
            closeChat();
            setActiveMatchId(null);
            fetchRooms(myRole);
          }}
          style={s.back}
        >
          <Ionicons name="chevron-back" size={22} color={COLORS.text} />
        </TouchableOpacity>
        <View style={s.chatAvatar}>
          <Text style={s.chatAvatarText}>
            {(room?.otherName || '?').charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={s.chatInfo}>
          <Text style={s.chatName}>{room?.otherName || 'Chat'}</Text>
          <Text style={s.chatSub}>{room?.shiftTitle}</Text>
        </View>
      </View>

      {opening ? (
        <View style={s.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={msgs}
          keyExtractor={i => i.id}
          renderItem={({ item }) => {
            const isOwn = item.sender_id === user?.id;
            return (
              <View style={[s.msgRow, isOwn && s.msgRowOwn]}>
                <View style={[s.msgBubble, isOwn ? s.msgOwn : s.msgOther]}>
                  <Text style={[s.msgText, isOwn && s.msgTextOwn]}>{item.body}</Text>
                  <View style={s.msgMeta}>
                    <Text style={[s.msgTime, isOwn && s.msgTimeOwn]}>
                      {new Date(item.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </Text>
                  </View>
                </View>
              </View>
            );
          }}
          contentContainerStyle={s.msgList}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <View style={s.emptyMsg}>
              <Text style={s.emptyMsgText}>Abhi koi message nahi — pehla bhejo</Text>
            </View>
          }
        />
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <View style={s.inputBar}>
          <TextInput
            style={s.input}
            placeholder="Message..."
            placeholderTextColor={COLORS.textLighter}
            value={text}
            onChangeText={setText}
            multiline
          />
          <TouchableOpacity
            style={[s.sendBtn, !text.trim() && s.sendBtnDisabled]}
            onPress={handleSend}
            disabled={!text.trim()}
            activeOpacity={0.7}
          >
            <Ionicons name="send" size={16} color="#FFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  section: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 4 },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 },
  errorText: { color: COLORS.error, fontSize: 12, marginTop: 6 },
  roomCard: { flexDirection: 'row', padding: 14, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: COLORS.borderLight },
  roomAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  roomAvatarText: { fontSize: 17, fontWeight: '700', color: '#FFF' },
  roomInfo: { flex: 1 },
  roomName: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  roomShift: { fontSize: 11, color: COLORS.primary, marginTop: 1, fontWeight: '500' },
  roomStatus: { fontSize: 10, color: COLORS.textLighter, marginTop: 1, textTransform: 'capitalize' },
  chatHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight },
  back: { padding: 4, marginRight: 6 },
  chatAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginRight: 10 },
  chatAvatarText: { fontSize: 14, fontWeight: '700', color: '#FFF' },
  chatInfo: { flex: 1 },
  chatName: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  chatSub: { fontSize: 10, color: COLORS.textLight },
  msgList: { paddingHorizontal: 12, paddingVertical: 10, flexGrow: 1 },
  msgRow: { marginBottom: 5, alignItems: 'flex-start' },
  msgRowOwn: { alignItems: 'flex-end' },
  msgBubble: { maxWidth: '78%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
  msgOther: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderLight, borderBottomLeftRadius: 3 },
  msgOwn: { backgroundColor: COLORS.primary, borderBottomRightRadius: 3 },
  msgText: { fontSize: 13, color: COLORS.text, lineHeight: 18 },
  msgTextOwn: { color: '#FFF' },
  msgMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', marginTop: 2 },
  msgTime: { fontSize: 8, color: COLORS.textLighter },
  msgTimeOwn: { color: 'rgba(255,255,255,0.5)' },
  inputBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: COLORS.borderLight },
  input: { flex: 1, backgroundColor: COLORS.background, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7, maxHeight: 80, fontSize: 13, marginRight: 8, borderWidth: 1, borderColor: COLORS.borderLight, color: COLORS.text },
  sendBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center' },
  sendBtnDisabled: { opacity: 0.4 },
  empty: { alignItems: 'center', paddingVertical: 48 },
  emptyIconWrap: { width: 68, height: 68, borderRadius: 34, backgroundColor: `${COLORS.primary}10`, justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  emptyList: { flexGrow: 1, justifyContent: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginTop: 4 },
  emptySub: { fontSize: 12, color: COLORS.textLight, marginTop: 3, textAlign: 'center' },
  emptyMsg: { alignItems: 'center', paddingVertical: 32 },
  emptyMsgText: { fontSize: 12, color: COLORS.textLighter, fontStyle: 'italic' },
});
