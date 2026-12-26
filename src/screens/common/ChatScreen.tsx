import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { apiErrorMessage } from '../../api/client';
import { Avatar, Badge } from '../../components/ui/Badge';
import { IconButton } from '../../components/ui/Button';
import {
  Banner,
  CardSkeletonList,
  EmptyState,
  LoadingState,
  useToast,
} from '../../components/ui/Feedback';
import { PageHeader, Screen } from '../../components/ui/Screen';
import { borderRadius, colors, palette, spacing, typography } from '../../constants/theme';
import { useResponsive } from '../../hooks/useResponsive';
import { ScreenProps } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { ChatRoom, useChatStore } from '../../store/chatStore';
import { SafetyActions } from '../../components/domain/SafetyActions';
import { Message } from '../../types/api';
import { formatTimestamp } from '../../utils/format';
import { MATCH_STATUS } from '../../utils/status';

/**
 * Chat (SCR-009): room list + thread. Unread badges, read receipts,
 * connection state (live/reconnecting), optimistic send with failed-retry.
 * Desktop: two-pane. Chat khulta hai sirf matched/confirmed/attended par.
 */
export default function ChatScreen({ navigation, params }: ScreenProps) {
  const toast = useToast();
  const user = useAuthStore(s => s.user);
  const { isDesktop } = useResponsive();
  const {
    rooms,
    messages,
    pending,
    connectionStatus,
    isLoading,
    error,
    fetchRooms,
    openChat,
    closeChat,
    sendMessage,
    retryMessage,
  } = useChatStore();
  const [activeMatchId, setActiveMatchId] = useState<string | null>(params.matchId ?? null);
  const [opening, setOpening] = useState(false);
  const [text, setText] = useState('');
  const [safetyOpen, setSafetyOpen] = useState(false);
  const listRef = useRef<FlatList<Message>>(null);

  const openConversation = useCallback(
    async (matchId: string) => {
      setActiveMatchId(matchId);
      setOpening(true);
      try {
        await openChat(matchId);
      } catch (e) {
        toast(apiErrorMessage(e), 'error');
        setActiveMatchId(null);
      } finally {
        setOpening(false);
      }
    },
    [openChat, toast],
  );

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  useEffect(() => {
    if (params.matchId) {
      openConversation(params.matchId);
    }
  }, [params.matchId, openConversation]);

  useEffect(() => () => closeChat(), [closeChat]);

  const room = activeMatchId ? rooms.find(r => r.matchId === activeMatchId) : null;
  const msgs = activeMatchId ? messages[activeMatchId] || [] : [];
  const pendingMsgs = activeMatchId ? pending[activeMatchId] || [] : [];

  const handleSend = async () => {
    const body = text.trim();
    if (!body || !activeMatchId || !user) {
      return;
    }
    if (body.length > 2000) {
      toast('Message 2000 akshar se chhota rakho', 'error');
      return;
    }
    setText('');
    try {
      await sendMessage(activeMatchId, body, user.id);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {
      toast('Message nahi gaya — neeche retry kar sakte ho', 'error');
    }
  };

  const roomRow = (item: ChatRoom) => (
    <Pressable
      key={item.matchId}
      accessibilityRole="button"
      accessibilityLabel={`${item.otherName}, ${item.shiftTitle}${item.unreadCount > 0 ? `, ${item.unreadCount} unread message` : ''}`}
      onPress={() => openConversation(item.matchId)}
      style={({ pressed }) => [
        styles.roomCard,
        activeMatchId === item.matchId && styles.roomCardActive,
        pressed && styles.pressed,
      ]}>
      <Avatar name={item.otherName} photoUrl={item.otherPhotoUrl} size={48} />
      <View style={styles.roomInfo}>
        <Text style={styles.roomName} numberOfLines={1}>
          {item.otherName}
        </Text>
        <Text style={styles.roomShift} numberOfLines={1}>
          {item.shiftTitle}
        </Text>
        <Text style={styles.roomStatus}>{MATCH_STATUS[item.status].label}</Text>
      </View>
      {item.unreadCount > 0 ? (
        <Badge label={String(item.unreadCount)} tone="primary" />
      ) : (
        <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
      )}
    </Pressable>
  );

  const roomList = (
    <View style={isDesktop ? styles.roomPane : styles.roomListFull}>
      <PageHeader title="Messages" subtitle="Match pakka hone par chat khulta hai" />
      {error ? <Banner tone="error" message={error} actionLabel="Retry" onAction={fetchRooms} /> : null}
      {isLoading && rooms.length === 0 ? (
        <CardSkeletonList count={3} />
      ) : rooms.length === 0 ? (
        <EmptyState
          icon="chatbubbles-outline"
          title="Abhi koi conversation nahi"
          message="Employer accept karega to match hoga aur chat yahan khulega. Tab tak Discover me shifts dekho."
          actionLabel={user?.role === 'worker' ? 'Shifts dekho' : undefined}
          onAction={user?.role === 'worker' ? () => navigation.navigate('Discover') : undefined}
        />
      ) : (
        <View style={styles.roomList}>{rooms.map(roomRow)}</View>
      )}
    </View>
  );

  const thread = activeMatchId ? (
    <View style={styles.threadPane}>
      <View style={styles.chatHeader}>
        {!isDesktop ? (
          <IconButton
            icon="chevron-back"
            accessibilityLabel="Conversations par wapas"
            onPress={() => {
              closeChat();
              setActiveMatchId(null);
              fetchRooms();
            }}
          />
        ) : null}
        <Avatar name={room?.otherName} photoUrl={room?.otherPhotoUrl} size={40} />
        <View style={styles.chatHeaderText}>
          <Text style={styles.chatName} numberOfLines={1}>
            {room?.otherName || 'Chat'}
          </Text>
          <Text style={styles.chatSub} numberOfLines={1}>
            {room?.shiftTitle}
            {connectionStatus === 'live'
              ? ' · Live'
              : connectionStatus === 'reconnecting'
                ? ' · Dobara connect ho raha hai…'
                : connectionStatus === 'connecting'
                  ? ' · Connect ho raha hai…'
                  : ''}
          </Text>
        </View>
        <IconButton
          icon="flag-outline"
          accessibilityLabel="Dispute banao"
          onPress={() => navigation.navigate('Disputes', { matchId: activeMatchId })}
        />
        <IconButton
          icon="shield-outline"
          accessibilityLabel="Report ya block karo"
          onPress={() => setSafetyOpen(true)}
        />
      </View>

      {connectionStatus === 'reconnecting' ? (
        <Banner
          tone="warning"
          message="Connection tuta hai, dobara judne ki koshish ho rahi hai. Message bhejoge to save ho jayega."
        />
      ) : null}

      {opening ? (
        <LoadingState label="Chat khul raha hai…" />
      ) : (
        <FlatList
          ref={listRef}
          data={msgs}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.msgList}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <EmptyState
              icon="chatbubble-outline"
              title="Abhi koi message nahi"
              message="Pehla message bhejo — reporting time aur jagah confirm kar lo."
            />
          }
          renderItem={({ item }) => {
            const isOwn = item.sender_id === user?.id;
            return (
              <View style={[styles.msgRow, isOwn && styles.msgRowOwn]}>
                <View style={[styles.msgBubble, isOwn ? styles.msgOwn : styles.msgOther]}>
                  <Text style={[styles.msgText, isOwn && styles.msgTextOwn]}>{item.body}</Text>
                  <Text style={[styles.msgMeta, isOwn && styles.msgMetaOwn]}>
                    {formatTimestamp(item.created_at)}
                    {isOwn ? (item.read_at ? ' · Padha gaya' : ' · Bheja gaya') : ''}
                  </Text>
                </View>
              </View>
            );
          }}
          ListFooterComponent={
            <View>
              {pendingMsgs.map(p => (
                <View key={p.clientMsgId} style={[styles.msgRow, styles.msgRowOwn]}>
                  <View style={[styles.msgBubble, styles.msgOwn, styles.msgPending]}>
                    <Text style={[styles.msgText, styles.msgTextOwn]}>{p.body}</Text>
                    {p.state === 'sending' ? (
                      <Text style={[styles.msgMeta, styles.msgMetaOwn]}>Bhej raha hai…</Text>
                    ) : (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Message dobara bhejo"
                        onPress={() =>
                          user && retryMessage(activeMatchId, p.clientMsgId, user.id).catch(() => undefined)
                        }
                        style={styles.retryButton}>
                        <Ionicons name="refresh" size={14} color={colors.textInverse} />
                        <Text style={styles.retryText}>Nahi gaya — dobara bhejo</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              ))}
            </View>
          }
        />
      )}

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.inputBar}>
          <TextInput
            accessibilityLabel="Message likho"
            style={styles.input}
            placeholder="Message likho…"
            placeholderTextColor={colors.textTertiary}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={2000}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Message bhejo"
            accessibilityState={{ disabled: !text.trim() }}
            disabled={!text.trim()}
            onPress={handleSend}
            style={({ pressed }) => [
              styles.sendButton,
              !text.trim() && styles.sendDisabled,
              pressed && styles.pressed,
            ]}>
            <Ionicons name="send" size={19} color={colors.textInverse} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  ) : null;

  if (isDesktop) {
    return (
      <Screen width="employer" scroll={false} contentStyle={styles.desktopContent}>
        <View style={styles.desktopRow}>
          {roomList}
          {thread ?? (
            <View style={styles.threadPlaceholder}>
              <EmptyState
                icon="chatbubbles-outline"
                title="Conversation chuno"
                message="Left se koi chat chuno, baat yahan khulegi."
              />
            </View>
          )}
        </View>
      <SafetyActions
        target={
          safetyOpen && room && activeMatchId
            ? { userId: room.otherUserId, name: room.otherName, matchId: activeMatchId }
            : null
        }
        onClose={() => setSafetyOpen(false)}
        onBlocked={() => {
          closeChat();
          setActiveMatchId(null);
          fetchRooms();
        }}
      />
      </Screen>
    );
  }

  return (
    <Screen width="worker" scroll={false} contentStyle={styles.mobileContent}>
      {thread ?? roomList}
      <SafetyActions
        target={
          safetyOpen && room && activeMatchId
            ? { userId: room.otherUserId, name: room.otherName, matchId: activeMatchId }
            : null
        }
        onClose={() => setSafetyOpen(false)}
        onBlocked={() => {
          closeChat();
          setActiveMatchId(null);
          fetchRooms();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  desktopContent: { flex: 1, paddingBottom: spacing[4] },
  mobileContent: { flex: 1, paddingBottom: spacing[2] },
  desktopRow: { flex: 1, flexDirection: 'row', gap: spacing[4] },
  roomPane: { width: 340 },
  roomListFull: { flex: 1 },
  roomList: { gap: spacing[2] },
  roomCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(15,42,92,0.08)',
    padding: spacing[4],
    minHeight: 72,
  },
  roomCardActive: { borderColor: colors.primary, backgroundColor: palette.primary[50] },
  roomInfo: { flex: 1, gap: 1 },
  roomName: { ...typography.body, fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  roomShift: { ...typography.body, color: colors.textSecondary },
  roomStatus: { ...typography.bodySmall, color: colors.primary, fontWeight: '600' },
  threadPane: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[3],
  },
  threadPlaceholder: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    paddingBottom: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    marginBottom: spacing[3],
  },
  chatHeaderText: { flex: 1 },
  chatName: { ...typography.subtitle, fontWeight: '600', color: colors.textPrimary },
  chatSub: { ...typography.bodySmall, color: colors.textSecondary },
  msgList: { paddingVertical: spacing[2], gap: spacing[2] },
  msgRow: { flexDirection: 'row', marginBottom: spacing[2] },
  msgRowOwn: { justifyContent: 'flex-end' },
  msgBubble: {
    maxWidth: '82%',
    borderRadius: 16,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    gap: 2,
  },
  msgOwn: { backgroundColor: palette.primary[600], borderBottomRightRadius: 4 },
  msgOther: { backgroundColor: colors.surfaceAlt, borderBottomLeftRadius: 4 },
  msgPending: { opacity: 0.75 },
  msgText: { ...typography.body, fontSize: 15, color: colors.textPrimary },
  msgTextOwn: { color: colors.textInverse },
  msgMeta: { ...typography.bodySmall, fontSize: 11, color: colors.textTertiary },
  msgMetaOwn: { color: palette.primary[100] },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
  },
  retryText: { ...typography.bodySmall, fontWeight: '700', color: colors.textInverse },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing[2],
    paddingTop: spacing[3],
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.inputBackground,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
    fontSize: 16,
    color: colors.textPrimary,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { backgroundColor: colors.disabledBackground },
  pressed: { opacity: 0.8 },
});
