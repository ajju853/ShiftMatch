import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { borderRadius, colors, palette, spacing, typography } from '../../constants/theme';
import { Dialog } from './Dialog';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface SelectProps<T extends string> {
  label: string;
  value: T | null;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  placeholder?: string;
  helper?: string;
  error?: string | null;
  style?: ViewStyle;
  testID?: string;
}

/** Dropdown select: button + modal option list (keyboard/screen-reader friendly
 *  on web and native alike; no native picker dependency). */
export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Chuno',
  helper,
  error,
  style,
  testID,
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const selected = options.find(o => o.value === value);
  return (
    <View style={[styles.wrap, style]}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? placeholder}. Badalne ke liye dabao`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.selectButton,
          error ? styles.selectError : null,
          pressed && styles.pressed,
        ]}>
        <Text style={[styles.selectText, !selected && styles.placeholderText]}>
          {selected?.label ?? placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.textSecondary} />
      </Pressable>
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : helper ? (
        <Text style={styles.helperText}>{helper}</Text>
      ) : null}
      <Dialog visible={open} title={label} onClose={() => setOpen(false)}>
        <ScrollView style={styles.optionList}>
          {options.map(option => {
            const isSelected = option.value === value;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={option.label}
                onPress={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
                style={({ pressed }) => [
                  styles.option,
                  isSelected && styles.optionSelected,
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>
                  {option.label}
                </Text>
                {isSelected ? (
                  <Ionicons name="checkmark" size={18} color={colors.primary} />
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </Dialog>
    </View>
  );
}

interface ChipProps {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: string;
  accessibilityLabel?: string;
}

/** Filter/toggle chip: 40px visual + hitSlop = 44px+ target, check icon when on. */
export const Chip: React.FC<ChipProps> = ({ label, selected = false, onPress, icon, accessibilityLabel }) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel ?? label}
    accessibilityState={{ selected }}
    onPress={onPress}
    hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
    style={({ pressed }) => [
      styles.chip,
      selected ? styles.chipSelected : styles.chipDefault,
      pressed && styles.pressed,
    ]}>
    {selected ? <Ionicons name="checkmark" size={14} color={colors.textInverse} /> : null}
    {icon && !selected ? <Ionicons name={icon} size={14} color={colors.textSecondary} /> : null}
    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
  </Pressable>
);

interface SegmentedProps<T extends string> {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
}

/** Segmented tabs with counts; horizontally scrollable when labels are long. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: SegmentedProps<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={accessibilityLabel}
      contentContainerStyle={styles.segmentRow}>
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={
              option.count != null ? `${option.label}, ${option.count}` : option.label
            }
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              selected ? styles.segmentSelected : styles.segmentDefault,
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.segmentText, selected && styles.segmentTextSelected]}>
              {option.label}
              {option.count != null ? ` (${option.count})` : ''}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing[4] },
  label: { ...typography.label, fontSize: 13, color: colors.textPrimary, marginBottom: 6 },
  selectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.inputBackground,
    paddingHorizontal: spacing[3],
  },
  selectError: { borderColor: colors.borderError, borderWidth: 2 },
  selectText: { fontSize: 16, color: colors.textPrimary },
  placeholderText: { color: colors.textTertiary },
  helperText: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing[1] },
  errorText: { ...typography.bodySmall, color: colors.errorDark, marginTop: spacing[1] },
  optionList: { maxHeight: 360 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: spacing[3],
    borderRadius: borderRadius.md,
  },
  optionSelected: { backgroundColor: palette.primary[50] },
  optionText: { ...typography.body, fontSize: 15, color: colors.textPrimary },
  optionTextSelected: { fontWeight: '600', color: palette.primary[300] },
  pressed: { opacity: 0.75 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 42,
    paddingHorizontal: spacing[3],
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  chipDefault: { backgroundColor: colors.surface, borderColor: palette.neutral[300] },
  chipSelected: { backgroundColor: palette.primary[600], borderColor: palette.primary[500] },
  chipText: { fontSize: 13, fontWeight: '500', color: colors.textSecondary },
  chipTextSelected: { color: colors.textInverse, fontWeight: '700' },
  segmentRow: { flexDirection: 'row', gap: spacing[2], paddingVertical: 2 },
  segment: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing[4],
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  segmentDefault: { backgroundColor: colors.surface, borderColor: colors.border },
  segmentSelected: { backgroundColor: palette.primary[600], borderColor: palette.primary[500] },
  segmentText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  segmentTextSelected: { color: colors.textInverse },
});
