import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { notificationsApi } from '../../api/notifications';
import { apiErrorMessage } from '../../api/client';
import { Button, IconButton } from '../../components/ui/Button';
import { CardSkeletonList, EmptyState, ErrorState, useToast } from '../../components/ui/Feedback';
import { PageHeader, Screen } from '../../components/ui/Screen';
import { Pagination } from '../../components/ui/Table';
import { borderRadius, colors, palette, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { ScreenProps } from '../../navigation/types';
import { useNotificationStore } from '../../store/notificationStore';
import { NotificationItem } from '../../types/api';
import { formatRelative } from '../../utils/format';

const PAGE_SIZE = 25;

const TYPE_ICON: Record<string, string> = {
  new_candidate: 'person-add-outline',
  match_accepted: 'checkmark-circle-outline',
  match_rejected: 'close-circle-outline',
  match_cancelled: 'ban-outline',
  shift_cancelled: 'ban-outline',
  shift_updated: 'create-outline',
  standby_promoted: 'arrow-up-circle-outline',
  standby_skipped: 'hourglass-outline',
  attendance_marked: 'clipboard-outline',
  fee_alert: 'receipt-outline',
  payment_quarantined: 'warning-outline',
  dispute_update: 'flag-outline',
  reminder: 'alarm-outline',
};

/** Notifications (SCR-017): list, unread, mark read/all, deep-link by data ids. */
export default function NotificationsScreen({ navigation }: ScreenProps) {
  const toast = useToast();
  const setUnread = useNotificationStore(s => s.setUnread);
  const refreshUnread = useNotificationStore(s => s.refreshUnread);
  const [page, setPage] = useState(0);
  const [markingAll, setMarkingAll] = useState(false);
  const { data, error, isLoading, isRefreshing, reload, setData } = useAsync(
    () => notificationsApi.list({ limit: PAGE_SIZE, offset: page * PAGE_SIZE }),
    [page],
  );

  const openNotification = async (item: NotificationItem) => {
    if (!item.read_at && data) {
      try {
        const updated = await notificationsApi.markRead(item.id);
        setData({
          ...data,
          items: data.items.map(n => (n.id === item.id ? updated : n)),
        });
        refreshUnread();
      } catch {
        // Read-mark fail ho to bhi navigation nahi rukna chahiye.
      }
    }
    const matchId = typeof item.data?.match_id === 'string' ? item.data.match_id : undefined;
    const shiftId = typeof item.data?.shift_id === 'string' ? item.data.shift_id : undefined;
    if (matchId) {
      navigation.navigate('Chat', { matchId });
    } else if (shiftId) {
      navigation.navigate('ShiftDetail', { shiftId });
    }
  };

  const markAll = async () => {
    setMarkingAll(true);
    try {
      const marked = await notificationsApi.markAllRead();
      setUnread(0);
      toast(marked > 0 ? `${marked} notifications read mark ho gayi` : 'Sab pehle se read hain');
      await reload();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <Screen
      width="worker"
      refreshing={isRefreshing}
      onRefresh={reload}>
      <PageHeader
        title="Notifications"
        subtitle="Match, booking, fee aur dispute ki khabar yahan aati hai"
        onBack={navigation.canGoBack ? navigation.goBack : undefined}
        right={
          <IconButton
            icon="settings-outline"
            accessibilityLabel="Notification settings"
            onPress={() => navigation.navigate('Settings')}
          />
        }
      />
      {data && data.items.some(n => !n.read_at) ? (
        <Button
          label="Sab read mark karo"
          variant="secondary"
          icon="checkmark-done"
          loading={markingAll}
          onPress={markAll}
          style={styles.markAll}
        />
      ) : null}

      {isLoading ? (
        <CardSkeletonList />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title="Abhi koi notification nahi"
          message="Jab employer jawab dega, booking badlegi ya fee lagegi, to khabar yahan aayegi."
        />
      ) : (
        <>
          <View style={styles.list}>
            {data.items.map(item => {
              const unread = !item.read_at;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${unread ? 'Unread. ' : ''}${item.title}. ${item.body}`}
                  onPress={() => openNotification(item)}
                  style={({ pressed }) => [
                    styles.item,
                    unread && styles.itemUnread,
                    pressed && styles.pressed,
                  ]}>
                  <View style={[styles.iconWrap, unread && styles.iconWrapUnread]}>
                    <Ionicons
                      name={TYPE_ICON[item.type] ?? 'notifications-outline'}
                      size={20}
                      color={unread ? colors.primary : colors.textSecondary}
                    />
                  </View>
                  <View style={styles.itemText}>
                    <Text style={[styles.itemTitle, unread && styles.itemTitleUnread]}>
                      {item.title}
                    </Text>
                    {item.body ? <Text style={styles.itemBody}>{item.body}</Text> : null}
                    <Text style={styles.itemTime}>{formatRelative(item.created_at)}</Text>
                  </View>
                  {unread ? <View style={styles.unreadDot} accessibilityElementsHidden /> : null}
                </Pressable>
              );
            })}
          </View>
          <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPageChange={setPage} />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  markAll: { marginBottom: spacing[4], alignSelf: 'flex-start' },
  list: { gap: spacing[2] },
  item: {
    flexDirection: 'row',
    gap: spacing[3],
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[4],
    minHeight: 64,
  },
  itemUnread: { borderColor: palette.primary[200], backgroundColor: palette.primary[50] },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapUnread: { backgroundColor: colors.surface },
  itemText: { flex: 1, gap: 2 },
  itemTitle: { ...typography.body, fontSize: 15, color: colors.textPrimary },
  itemTitleUnread: { fontWeight: '700' },
  itemBody: { ...typography.body, color: colors.textSecondary },
  itemTime: { ...typography.bodySmall, color: colors.textTertiary },
  unreadDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
    marginTop: 6,
  },
  pressed: { opacity: 0.85 },
});
