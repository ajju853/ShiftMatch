import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, StyleSheet, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';
import { useEmployerStore } from '../../store/employerStore';
import { Fee } from '../../types/api';

export default function FeesScreen() {
  const { fees, error, fetchFees } = useEmployerStore();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { fetchFees(); }, [fetchFees]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchFees();
    setRefreshing(false);
  };

  const renderFee = ({ item }: { item: Fee }) => (
    <View style={styles.feeCard}>
      <View style={{ flex: 1 }}>
        <Text style={styles.feeAmount}>
          ₹{item.amount_inr.toLocaleString('en-IN')}
        </Text>
        <Text style={styles.feeMeta}>
          {new Date(item.created_at).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </Text>
      </View>
      <View
        style={[
          styles.statusBadge,
          item.status === 'paid' ? styles.statusPaid : styles.statusOwed,
        ]}
      >
        <Text style={styles.statusText}>
          {item.status === 'paid' ? 'Paid' : 'Baki hai'}
        </Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.section}>
        <Text style={styles.title}>Fees</Text>
        <Text style={styles.subtitle}>
          Har attendance-confirmed filled shift par fee lagti hai. Worker ko
          paisa tum seedha UPI karte ho — ye sirf ShiftMatch ki fee ka hisaab hai.
        </Text>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>
            ₹{(fees?.total_owed_inr ?? 0).toLocaleString('en-IN')}
          </Text>
          <Text style={styles.summaryLabel}>Dena baki</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryValue}>
            ₹{(fees?.total_paid_inr ?? 0).toLocaleString('en-IN')}
          </Text>
          <Text style={styles.summaryLabel}>Paid</Text>
        </View>
      </View>

      <FlatList
        data={fees?.fees ?? []}
        keyExtractor={item => item.id}
        renderItem={renderFee}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>Abhi koi fee nahi</Text>
            <Text style={styles.emptySub}>
              Worker shift par aayega aur attendance lagegi, tab fee yahan dikhegi.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  section: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 4 },
  title: { fontSize: 26, fontWeight: '800', color: COLORS.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 12, color: COLORS.textLight, marginTop: 6, lineHeight: 17 },
  errorText: { color: COLORS.error, fontSize: 12, marginTop: 8 },
  summaryRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, marginTop: 16 },
  summaryCard: { flex: 1, backgroundColor: COLORS.surface, borderRadius: 16, padding: 18, alignItems: 'center' },
  summaryValue: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  summaryLabel: { fontSize: 11, color: COLORS.textLighter, fontWeight: '500', marginTop: 2 },
  list: { padding: 16 },
  feeCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.surface,
    borderRadius: 14, padding: 14, marginBottom: 10,
  },
  feeAmount: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  feeMeta: { fontSize: 11, color: COLORS.textLighter, marginTop: 2 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  statusPaid: { backgroundColor: `${COLORS.success}15` },
  statusOwed: { backgroundColor: `${COLORS.warning}20` },
  statusText: { fontSize: 11, fontWeight: '700', color: COLORS.text },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  emptySub: { fontSize: 12, color: COLORS.textLight, textAlign: 'center', lineHeight: 17 },
});
