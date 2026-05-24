import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, StyleSheet,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';
import { useChatStore } from '../../store/chatStore';
import { useAuthStore } from '../../store/authStore';

export default function ChatScreen({ route, navigation }: any) {
  const { chatRoomId } = route?.params || {};
  const { user } = useAuthStore();
  const { chatRooms, messages, isLoading, fetchChatRooms, fetchMessages, sendMessage, markAsRead } = useChatStore();
  const [text, setText] = useState('');
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    fetchChatRooms().then(() => {
      if (chatRoomId) { fetchMessages(chatRoomId); markAsRead(chatRoomId); }
    });
  }, [chatRoomId]);

  const room = chatRoomId ? chatRooms.find(r => r.id === chatRoomId) : null;
  const msgs = chatRoomId ? (messages[chatRoomId] || []) : [];
  const isList = !chatRoomId;

  const handleSend = async () => {
    if (!text.trim() || !chatRoomId) return;
    const content = text.trim();
    setText('');
    await sendMessage(chatRoomId, content);
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
  };

  if (isLoading && chatRooms.length === 0) {
    return <SafeAreaView style={s.container}><View style={s.center}><ActivityIndicator size="large" color={COLORS.primary} /></View></SafeAreaView>;
  }

  if (isList) {
    return (
      <SafeAreaView style={s.container}>
        <View style={s.section}><Text style={s.title}>Messages</Text></View>
        <FlatList
          data={chatRooms}
          keyExtractor={i => i.id}
          renderItem={({ item }) => (
            <TouchableOpacity style={s.roomCard} onPress={() => navigation.navigate('Chat', { chatRoomId: item.id })} activeOpacity={0.7}>
              <View style={s.roomAvatar}>
                <Text style={s.roomAvatarText}>{item.otherUser.name.charAt(0)}</Text>
                {item.unreadCount > 0 && (
                  <View style={s.unreadDot}><Text style={s.unreadDotText}>{item.unreadCount}</Text></View>
                )}
              </View>
              <View style={s.roomInfo}>
                <View style={s.roomTop}>
                  <Text style={[s.roomName, item.unreadCount > 0 && s.roomNameBold]}>{item.otherUser.name}</Text>
                  {item.lastMessage && <Text style={s.roomTime}>{new Date(item.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>}
                </View>
                <Text style={s.roomShift}>{item.shiftTitle}</Text>
                {item.lastMessage && <Text style={[s.roomLast, item.unreadCount > 0 && s.roomLastBold]} numberOfLines={1}>{item.lastMessage.content}</Text>}
              </View>
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={s.empty}>
              <View style={s.emptyIconWrap}><Ionicons name="chatbubbles-outline" size={32} color={COLORS.primary} /></View>
              <Text style={s.emptyTitle}>No conversations</Text>
              <Text style={s.emptySub}>Match with a shift to start chatting</Text>
            </View>
          }
          contentContainerStyle={chatRooms.length === 0 ? s.emptyList : undefined}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.container}>
      <View style={s.chatHeader}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={s.back}><Ionicons name="chevron-back" size={22} color={COLORS.text} /></TouchableOpacity>
        <View style={s.chatAvatar}><Text style={s.chatAvatarText}>{room?.otherUser?.name?.charAt(0) || '?'}</Text></View>
        <View style={s.chatInfo}>
          <Text style={s.chatName}>{room?.otherUser?.name || 'Chat'}</Text>
          <Text style={s.chatSub}>{room?.shiftTitle}</Text>
        </View>
      </View>

      <FlatList
        ref={listRef}
        data={msgs}
        keyExtractor={i => i.id}
        renderItem={({ item }) => {
          const isOwn = item.senderId === user?.id;
          return (
            <View style={[s.msgRow, isOwn && s.msgRowOwn]}>
              <View style={[s.msgBubble, isOwn ? s.msgOwn : s.msgOther]}>
                <Text style={[s.msgText, isOwn && s.msgTextOwn]}>{item.content}</Text>
                <View style={s.msgMeta}>
                  <Text style={[s.msgTime, isOwn && s.msgTimeOwn]}>
                    {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                  {isOwn && <Ionicons name={item.isRead ? 'checkmark-done' : 'checkmark'} size={10} color="rgba(255,255,255,0.45)" style={{ marginLeft: 2 }} />}
                </View>
              </View>
            </View>
          );
        }}
        contentContainerStyle={s.msgList}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={() => <View style={s.emptyMsg}><Text style={s.emptyMsgText}>No messages yet</Text></View>}
      />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}>
        <View style={s.inputBar}>
          <TextInput style={s.input} placeholder="Message..." placeholderTextColor={COLORS.textLighter} value={text} onChangeText={setText} multiline />
          <TouchableOpacity style={[s.sendBtn, !text.trim() && s.sendBtnDisabled]} onPress={handleSend} disabled={!text.trim()} activeOpacity={0.7}>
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
  roomCard: { flexDirection: 'row', padding: 14, alignItems: 'center', borderBottomWidth: 1, borderBottomColor: COLORS.borderLight },
  roomAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginRight: 12, position: 'relative' },
  roomAvatarText: { fontSize: 17, fontWeight: '700', color: '#FFF' },
  unreadDot: { position: 'absolute', top: -2, right: -2, backgroundColor: COLORS.error, minWidth: 16, height: 16, borderRadius: 8, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 3 },
  unreadDotText: { fontSize: 8, color: '#FFF', fontWeight: '700' },
  roomInfo: { flex: 1 },
  roomTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 1 },
  roomName: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  roomNameBold: { fontWeight: '700' },
  roomTime: { fontSize: 10, color: COLORS.textLighter },
  roomShift: { fontSize: 11, color: COLORS.primary, marginBottom: 1, fontWeight: '500' },
  roomLast: { fontSize: 12, color: COLORS.textLight },
  roomLastBold: { fontWeight: '600', color: COLORS.text },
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
  input: { flex: 1, backgroundColor: COLORS.background, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7, maxHeight: 80, fontSize: 13, marginRight: 8, borderWidth: 1, borderColor: COLORS.borderLight },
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
