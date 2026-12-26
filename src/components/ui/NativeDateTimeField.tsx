import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { borderRadius, colors, spacing, typography } from '../../constants/theme';

/**
 * Native date/time picker (Phase 10, closes D-NATIVE-DATE).
 *
 * Library: @react-native-community/datetimepicker 7.6.2 (exact pin, the
 * release contemporary with RN 0.73.4). Android shows the platform
 * calendar/clock dialog. Values stay in the exact wire formats the API
 * already uses — date "YYYY-MM-DD", time "HH:MM" (24h, IST wall-clock) —
 * formatted from LOCAL date parts, never via toISOString() (which would
 * shift the day across timezones). Web never renders this component:
 * TextField uses real <input type=date/time> there and webpack resolves
 * NativeDateTimeField.web.tsx (null stub) instead.
 */
export interface NativeDateTimeFieldProps {
  mode: 'date' | 'time';
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  min?: string;
  testID?: string;
  style?: ViewStyle;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Pure formatters/parsers, unit-tested in __tests__/native.test.ts. */
export function formatDateValue(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function formatTimeValue(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function parseDateValue(value: string, fallback: Date): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) {
    return fallback;
  }
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

export function parseTimeValue(value: string, fallback: Date): Date {
  const m = /^(\d{2}):(\d{2})/.exec(value);
  if (!m) {
    return fallback;
  }
  const d = new Date(fallback);
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return d;
}

export const NativeDateTimeField: React.FC<NativeDateTimeFieldProps> = ({
  mode,
  label,
  value,
  onChange,
  error,
  min,
  testID,
  style,
}) => {
  const [open, setOpen] = useState(false);
  const now = new Date();
  const pickerValue =
    mode === 'date' ? parseDateValue(value, now) : parseTimeValue(value, now);

  const handleChange = (event: DateTimePickerEvent, selected?: Date) => {
    setOpen(false);
    if (event.type !== 'set' || !selected) {
      return; // dismissed: keep the previous value untouched
    }
    onChange(mode === 'date' ? formatDateValue(selected) : formatTimeValue(selected));
  };

  return (
    <View style={[styles.wrap, style]}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || 'set nahi hai'}. Badalne ke liye tap karo`}
        onPress={() => setOpen(true)}
        style={[styles.field, error ? styles.fieldError : styles.fieldDefault]}>
        <Ionicons
          name={mode === 'date' ? 'calendar-outline' : 'time-outline'}
          size={18}
          color={colors.textSecondary}
        />
        <Text style={[styles.value, !value && styles.placeholder]}>
          {value || (mode === 'date' ? 'Date chuno' : 'Time chuno')}
        </Text>
      </Pressable>
      {error ? (
        <View style={styles.messageRow} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={14} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
      {open ? (
        <DateTimePicker
          value={pickerValue}
          mode={mode}
          display={mode === 'date' ? 'calendar' : 'clock'}
          is24Hour
          minimumDate={mode === 'date' && min ? parseDateValue(min, now) : undefined}
          onChange={handleChange}
        />
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing[4] },
  label: {
    ...typography.label,
    fontSize: 13,
    color: colors.textPrimary,
    marginBottom: spacing[1] + 2,
  },
  field: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[3],
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    backgroundColor: colors.inputBackground,
  },
  fieldDefault: { borderColor: colors.inputBorder },
  fieldError: { borderColor: colors.borderError },
  value: { ...typography.body, color: colors.textPrimary },
  placeholder: { color: colors.textTertiary },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    marginTop: spacing[1] + 2,
  },
  errorText: { ...typography.bodySmall, color: colors.error },
});
