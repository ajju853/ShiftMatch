import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { adminApi } from '../../api/admin';
import { apiErrorMessage } from '../../api/client';
import { Avatar, Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/Dialog';
import { Banner, CardSkeletonList, EmptyState, ErrorState, useToast } from '../../components/ui/Feedback';
import { PageHeader, Screen } from '../../components/ui/Screen';
import { SegmentedControl } from '../../components/ui/Select';
import { DataTable, Pagination } from '../../components/ui/Table';
import { SearchInput } from '../../components/ui/TextField';
import { colors, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { ScreenProps } from '../../navigation/types';
import { AdminUser } from '../../types/api';
import { formatPhone, formatTimestamp } from '../../utils/format';

const PAGE_SIZE = 25;
type RoleFilter = 'all' | 'worker' | 'employer' | 'admin';

interface AdminUsersScreenProps extends ScreenProps {
  presetRole?: RoleFilter;
  verificationsOnly?: boolean;
}

/**
 * Admin users / employers / verifications: search, role filter, pagination,
 * suspend/unsuspend, employer verify — each with confirmation.
 * Verifications queue is client-filtered over fetched employer pages
 * (backend has no verified filter — labelled honestly).
 */
export const AdminUsersScreen: React.FC<AdminUsersScreenProps> = ({
  presetRole = 'all',
  verificationsOnly = false,
}) => {
  const toast = useToast();
  const [role, setRole] = useState<RoleFilter>(verificationsOnly ? 'employer' : presetRole);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{
    user: AdminUser;
    action: 'suspend' | 'unsuspend' | 'verify';
  } | null>(null);

  const effectiveSearch = search.trim();
  const query = useAsync(
    () =>
      adminApi.users({
        role: role === 'all' ? undefined : role,
        search: effectiveSearch || undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      }),
    [role, effectiveSearch, page],
  );

  let users = query.data?.items ?? [];
  if (verificationsOnly) {
    users = users.filter(u => u.role === 'employer' && !u.is_verified);
  }
  const title = verificationsOnly
    ? 'Employer Verifications'
    : presetRole === 'employer'
      ? 'Employers'
      : 'Users';

  const runAction = async () => {
    if (!confirm) {
      return;
    }
    const { user, action } = confirm;
    setBusyId(user.id);
    try {
      if (action === 'suspend') {
        await adminApi.suspendUser(user.id);
        toast('User suspend ho gaya — sessions revoke ho gaye');
      } else if (action === 'unsuspend') {
        await adminApi.unsuspendUser(user.id);
        toast('Suspension hat gaya');
      } else {
        await adminApi.verifyEmployer(user.id);
        toast('Employer verified ho gaya');
      }
      setConfirm(null);
      query.reload();
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const actions = (user: AdminUser) => (
    <View style={styles.actionRow}>
      {user.role === 'employer' && !user.is_verified ? (
        <Button
          label="Verify karo"
          size="sm"
          icon="shield-checkmark"
          disabled={busyId != null}
          onPress={() => setConfirm({ user, action: 'verify' })}
        />
      ) : null}
      {user.role !== 'admin' ? (
        user.is_suspended ? (
          <Button
            label="Unsuspend"
            variant="secondary"
            size="sm"
            disabled={busyId != null}
            onPress={() => setConfirm({ user, action: 'unsuspend' })}
          />
        ) : (
          <Button
            label="Suspend"
            variant="destructive"
            size="sm"
            disabled={busyId != null}
            onPress={() => setConfirm({ user, action: 'suspend' })}
          />
        )
      ) : (
        <Badge label="Admin — suspend nahi hota" tone="neutral" icon="lock-closed" />
      )}
    </View>
  );

  const userCell = (user: AdminUser) => (
    <View style={styles.userCell}>
      <Avatar name={user.name || '?'} photoUrl={user.photo_url} size={40} />
      <View style={styles.userText}>
        <Text style={styles.userName} numberOfLines={1}>
          {user.role === 'employer'
            ? user.business_name || user.name || '—'
            : user.name || '—'}
        </Text>
        <Text style={styles.meta}>
          {formatPhone(user.phone)} · {user.role}
          {user.is_seed ? ' · seed' : ''}
        </Text>
        <View style={styles.badges}>
          {user.role === 'employer' ? (
            <Badge
              label={user.is_verified ? 'Verified' : 'Unverified'}
              tone={user.is_verified ? 'success' : 'warning'}
              icon={user.is_verified ? 'shield-checkmark' : 'time-outline'}
            />
          ) : null}
          {user.is_suspended ? <Badge label="Suspended" tone="error" icon="ban" /> : null}
          {user.rating_count > 0 ? (
            <Badge label={`${user.rating_avg?.toFixed(1)} ★ (${user.rating_count})`} tone="neutral" />
          ) : null}
        </View>
      </View>
    </View>
  );

  return (
    <Screen width="admin" refreshing={query.isRefreshing} onRefresh={query.reload}>
      <PageHeader title={title} subtitle="Internal admin — phone numbers yahan hi dikhte hain" />
      {verificationsOnly ? (
        <Banner
          tone="info"
          message="Verification queue is page ke unverified employers dikhata hai (backend me verified filter nahi hai) — zyada ho to pagination se aage badho."
        />
      ) : null}
      <SearchInput
        value={search}
        onChangeText={text => {
          setSearch(text);
          setPage(0);
        }}
        placeholder="Naam ya phone search karo"
        accessibilityLabel="Users search karo"
        style={styles.search}
      />
      {!verificationsOnly && presetRole === 'all' ? (
        <SegmentedControl
          accessibilityLabel="Role filter"
          value={role}
          onChange={value => {
            setRole(value);
            setPage(0);
          }}
          options={[
            { value: 'all', label: 'Sab' },
            { value: 'worker', label: 'Workers' },
            { value: 'employer', label: 'Employers' },
            { value: 'admin', label: 'Admins' },
          ]}
        />
      ) : null}

      <View style={styles.body}>
        {query.isLoading ? (
          <CardSkeletonList />
        ) : query.error ? (
          <ErrorState error={query.error} onRetry={query.reload} />
        ) : users.length === 0 ? (
          <EmptyState
            icon="people-outline"
            title={verificationsOnly ? 'Koi verification pending nahi' : 'Koi user nahi mila'}
            message={
              verificationsOnly
                ? 'Is page par sab employers verified hain.'
                : 'Search ya filter badal kar dekho.'
            }
          />
        ) : (
          <>
            <DataTable<AdminUser>
              accessibilityLabel="Users table"
              emptyTitle="Koi user nahi mila"
              emptyMessage="Search ya filter badal kar dekho."
              columns={[
                { key: 'user', header: 'User', width: 320, render: userCell },
                {
                  key: 'location',
                  header: 'Location',
                  width: 160,
                  render: u => (
                    <Text style={styles.meta}>
                      {[u.area, u.city].filter(Boolean).join(', ') || '—'}
                    </Text>
                  ),
                },
                {
                  key: 'joined',
                  header: 'Joined',
                  width: 170,
                  render: u => <Text style={styles.meta}>{u.created_at ? formatTimestamp(u.created_at) : '—'}</Text>,
                },
                { key: 'actions', header: 'Actions', width: 240, render: actions },
              ]}
              rows={users}
              keyExtractor={u => u.id}
            />
            <Pagination
              page={page}
              pageSize={PAGE_SIZE}
              total={query.data?.total ?? 0}
              onPageChange={setPage}
            />
          </>
        )}
      </View>

      <ConfirmDialog
        visible={confirm != null}
        title={
          confirm?.action === 'suspend'
            ? 'User suspend karein?'
            : confirm?.action === 'unsuspend'
              ? 'Suspension hatayein?'
              : 'Employer verify karein?'
        }
        message={
          confirm?.action === 'suspend'
            ? 'User turant logout ho jayega (sessions revoke) aur dobara login nahi kar payega jab tak unsuspend na ho. Ye action audit log me jayega.'
            : confirm?.action === 'unsuspend'
              ? 'User dobara login kar payega. Audit log me jayega.'
              : 'Verified badge employer ki shifts par dikhega — workers ka bharosa badhega. Audit log me jayega.'
        }
        confirmLabel={
          confirm?.action === 'suspend'
            ? 'Haan, suspend karo'
            : confirm?.action === 'unsuspend'
              ? 'Haan, unsuspend karo'
              : 'Haan, verify karo'
        }
        destructive={confirm?.action === 'suspend'}
        loading={busyId === confirm?.user.id}
        onClose={() => setConfirm(null)}
        onConfirm={runAction}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  search: { marginBottom: spacing[3] },
  body: { marginTop: spacing[4] },
  userCell: { flexDirection: 'row', gap: spacing[3], alignItems: 'center', flex: 1 },
  userText: { flex: 1, gap: 2 },
  userName: { ...typography.body, fontWeight: '700', color: colors.textPrimary },
  meta: { ...typography.bodySmall, color: colors.textSecondary },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[1], marginTop: 2 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  cardMeta: { marginVertical: spacing[2] },
});
