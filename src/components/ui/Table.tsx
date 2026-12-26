import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { borderRadius, colors, spacing, typography } from '../../constants/theme';
import { useResponsive } from '../../hooks/useResponsive';
import { EmptyState } from './Feedback';

export interface TableColumn<T> {
  key: string;
  header: string;
  width: number;
  render: (row: T) => React.ReactNode;
}

interface DataTableProps<T> {
  columns: TableColumn<T>[];
  rows: T[];
  keyExtractor: (row: T) => string;
  onRowPress?: (row: T) => void;
  emptyTitle: string;
  emptyMessage: string;
  accessibilityLabel: string;
}

/**
 * Admin/employer data table. Desktop: real table with sticky-style header.
 * Phone: each row becomes a stacked card (no horizontal squeeze); the table
 * scrolls horizontally on tablet widths between the two.
 */
export function DataTable<T>({
  columns,
  rows,
  keyExtractor,
  onRowPress,
  emptyTitle,
  emptyMessage,
  accessibilityLabel,
}: DataTableProps<T>) {
  const { isPhone } = useResponsive();

  if (rows.length === 0) {
    return <EmptyState icon="list-outline" title={emptyTitle} message={emptyMessage} />;
  }

  if (isPhone) {
    return (
      <View style={styles.cardList} accessibilityLabel={accessibilityLabel}>
        {rows.map(row => {
          const content = (
            <View style={styles.rowCard}>
              {columns.map(col => (
                <View key={col.key} style={styles.cardField}>
                  <Text style={styles.cardFieldLabel}>{col.header}</Text>
                  <View style={styles.cardFieldValue}>{col.render(row)}</View>
                </View>
              ))}
            </View>
          );
          return onRowPress ? (
            <Pressable
              key={keyExtractor(row)}
              accessibilityRole="button"
              onPress={() => onRowPress(row)}
              style={({ pressed }) => pressed && styles.pressed}>
              {content}
            </Pressable>
          ) : (
            <View key={keyExtractor(row)}>{content}</View>
          );
        })}
      </View>
    );
  }

  const totalWidth = columns.reduce((sum, c) => sum + c.width, 0);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View
        style={[styles.table, { minWidth: totalWidth }]}
        accessibilityLabel={accessibilityLabel}>
        <View style={styles.headerRow}>
          {columns.map(col => (
            <Text key={col.key} style={[styles.headerCell, { width: col.width }]}>
              {col.header}
            </Text>
          ))}
        </View>
        {rows.map((row, index) => {
          const cells = columns.map(col => (
            <View key={col.key} style={[styles.cell, { width: col.width }]}>
              {col.render(row)}
            </View>
          ));
          const rowStyle = [styles.row, index % 2 === 1 && styles.rowAlt];
          return onRowPress ? (
            <Pressable
              key={keyExtractor(row)}
              accessibilityRole="button"
              onPress={() => onRowPress(row)}
              style={({ pressed }) => [...rowStyle, pressed && styles.pressed]}>
              {cells}
            </Pressable>
          ) : (
            <View key={keyExtractor(row)} style={rowStyle}>
              {cells}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

interface PaginationProps {
  page: number; // 0-based
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({ page, pageSize, total, onPageChange }) => {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  if (total <= pageSize) {
    return (
      <Text style={styles.pageInfo} accessibilityLabel={`Total ${total}`}>
        Total {total}
      </Text>
    );
  }
  return (
    <View style={styles.pagination}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Pichla page"
        accessibilityState={{ disabled: page === 0 }}
        disabled={page === 0}
        onPress={() => onPageChange(page - 1)}
        style={[styles.pageButton, page === 0 && styles.pageButtonDisabled]}>
        <Ionicons name="chevron-back" size={18} color={colors.textPrimary} />
        <Text style={styles.pageButtonText}>Pichla</Text>
      </Pressable>
      <Text style={styles.pageInfo} accessibilityLabel={`Page ${page + 1} of ${pageCount}, total ${total}`}>
        Page {page + 1} / {pageCount} · Total {total}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Agla page"
        accessibilityState={{ disabled: page >= pageCount - 1 }}
        disabled={page >= pageCount - 1}
        onPress={() => onPageChange(page + 1)}
        style={[styles.pageButton, page >= pageCount - 1 && styles.pageButtonDisabled]}>
        <Text style={styles.pageButtonText}>Agla</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textPrimary} />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  table: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[3],
  },
  headerCell: {
    ...typography.label,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  rowAlt: { backgroundColor: colors.background },
  cell: { paddingRight: spacing[3], justifyContent: 'center' },
  pressed: { opacity: 0.75 },
  cardList: { gap: spacing[3] },
  rowCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[4],
    gap: spacing[2],
  },
  cardField: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing[3] },
  cardFieldLabel: { ...typography.bodySmall, color: colors.textTertiary, fontWeight: '600' },
  cardFieldValue: { flex: 1, alignItems: 'flex-end' },
  pagination: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing[4],
  },
  pageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    minHeight: 44,
    paddingHorizontal: spacing[3],
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pageButtonDisabled: { opacity: 0.4 },
  pageButtonText: { ...typography.buttonSmall, color: colors.textPrimary },
  pageInfo: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing[3] },
});
