import React, { useState } from 'react';
import {
    View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';

const MOCK_SHIFTS = [
    { id: '1', title: 'Morning Barista', date: 'Tomorrow, 7:00 AM', hourlyRate: 22.50, applicants: 5, status: 'ACTIVE' },
    { id: '2', title: 'Afternoon Cashier', date: 'Thursday, 12:00 PM', hourlyRate: 18.00, applicants: 3, status: 'ACTIVE' },
    { id: '3', title: 'Weekend Delivery', date: 'Saturday, 9:00 AM', hourlyRate: 20.00, applicants: 8, status: 'ACTIVE' },
];

export default function EmployerDashboard({ navigation }: any) {
    const [shifts, setShifts] = useState(MOCK_SHIFTS);
    const [refreshing, setRefreshing] = useState(false);

    const onRefresh = async () => {
        setRefreshing(true);
        setRefreshing(false);
    };

    const renderShiftCard = ({ item }: any) => (
        <TouchableOpacity style={styles.shiftCard} onPress={() => navigation.navigate('ShiftDetail', { shiftId: item.id })}>
            <View style={styles.shiftHeader}>
                <Text style={styles.shiftTitle}>{item.title}</Text>
                <View style={styles.statusBadge}><Text style={styles.statusText}>{item.status}</Text></View>
            </View>
            <View style={styles.shiftDetails}>
                <View style={styles.detailRow}>
                    <Ionicons name="calendar-outline" size={16} color={COLORS.textLight} />
                    <Text style={styles.detailText}>{item.date}</Text>
                </View>
                <View style={styles.detailRow}>
                    <Ionicons name="cash-outline" size={16} color={COLORS.textLight} />
                    <Text style={styles.detailText}>${item.hourlyRate}/hr</Text>
                </View>
                <View style={styles.detailRow}>
                    <Ionicons name="people-outline" size={16} color={COLORS.textLight} />
                    <Text style={styles.detailText}>{item.applicants} applicants</Text>
                </View>
            </View>
        </TouchableOpacity>
    );

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>My Shifts</Text>
                <TouchableOpacity style={styles.createButton} onPress={() => navigation.navigate('CreateShift')}>
                    <Ionicons name="add" size={24} color="#FFFFFF" />
                    <Text style={styles.createButtonText}>Post Shift</Text>
                </TouchableOpacity>
            </View>
            <FlatList
                data={shifts}
                keyExtractor={(item) => item.id}
                renderItem={renderShiftCard}
                refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
                contentContainerStyle={styles.listContent}
                ListEmptyComponent={
                    <View style={styles.emptyContainer}>
                        <Text style={styles.emptyText}>No shifts posted yet</Text>
                        <TouchableOpacity style={styles.emptyButton} onPress={() => navigation.navigate('CreateShift')}>
                            <Text style={styles.emptyButtonText}>Create your first shift</Text>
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
    createButton: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 25, gap: 8 },
    createButtonText: { color: '#FFFFFF', fontWeight: '600' },
    listContent: { padding: 16 },
    shiftCard: { backgroundColor: COLORS.surface, borderRadius: 16, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
    shiftHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    shiftTitle: { fontSize: 16, fontWeight: '600', color: COLORS.text },
    statusBadge: { backgroundColor: `${COLORS.success}10`, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
    statusText: { fontSize: 11, fontWeight: '600', color: COLORS.success },
    shiftDetails: { gap: 8 },
    detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    detailText: { fontSize: 14, color: COLORS.textLight },
    emptyContainer: { alignItems: 'center', paddingVertical: 48 },
    emptyText: { fontSize: 16, color: COLORS.textLight, marginBottom: 16 },
    emptyButton: { backgroundColor: COLORS.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 25 },
    emptyButtonText: { color: '#FFFFFF', fontWeight: '600' },
});
