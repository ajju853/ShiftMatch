import React, { useState } from 'react';
import {
  KeyboardTypeOptions,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { borderRadius, colors, spacing, typography } from '../../constants/theme';
import { NativeDateTimeField } from './NativeDateTimeField';

interface TextFieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  helperText?: string;
  error?: string | null;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  maxLength?: number;
  multiline?: boolean;
  editable?: boolean;
  prefix?: string;
  testID?: string;
  style?: ViewStyle;
  onSubmitEditing?: () => void;
}

/**
 * Labelled input (never placeholder-only): default / focus / error / disabled.
 * Error is icon + text, announced via accessibilityLiveRegion on web/native.
 */
export const TextField: React.FC<TextFieldProps> = ({
  label,
  value,
  onChangeText,
  placeholder,
  helperText,
  error,
  keyboardType,
  autoCapitalize = 'sentences',
  maxLength,
  multiline = false,
  editable = true,
  prefix,
  testID,
  style,
  onSubmitEditing,
}) => {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.wrap, style]}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.inputRow,
          multiline && styles.multilineRow,
          error
            ? styles.inputError
            : focused
              ? styles.inputFocus
              : styles.inputDefault,
          !editable && styles.inputDisabled,
        ]}>
        {prefix ? <Text style={styles.prefix}>{prefix}</Text> : null}
        <TextInput
          testID={testID}
          accessibilityLabel={label}
          style={[styles.input, multiline && styles.multilineInput]}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textTertiary}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          maxLength={maxLength}
          multiline={multiline}
          editable={editable}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmitEditing}
        />
      </View>
      {error ? (
        <View style={styles.messageRow} accessibilityLiveRegion="polite">
          <Ionicons name="alert-circle" size={14} color={colors.error} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : helperText ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}
    </View>
  );
};

interface SearchInputProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  accessibilityLabel: string;
  style?: ViewStyle;
}

export const SearchInput: React.FC<SearchInputProps> = ({
  value,
  onChangeText,
  placeholder,
  accessibilityLabel,
  style,
}) => {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.searchRow, focused && styles.inputFocus, style]}>
      <Ionicons name="search" size={18} color={colors.textTertiary} />
      <TextInput
        accessibilityLabel={accessibilityLabel}
        accessibilityRole="search"
        style={styles.searchInput}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        autoCapitalize="none"
        returnKeyType="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
      {value ? (
        <Text
          accessibilityRole="button"
          accessibilityLabel="Search saaf karo"
          onPress={() => onChangeText('')}
          style={styles.clearText}>
          Saaf karo
        </Text>
      ) : null}
    </View>
  );
};

/**
 * Date field: real <input type="date"> on web (keyboard accessible),
 * platform calendar dialog on native (@react-native-community/
 * datetimepicker, Phase 10). Value format "YYYY-MM-DD" either way.
 */
export const DateField: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  min?: string;
  testID?: string;
  style?: ViewStyle;
}> = ({ label, value, onChange, error, min, testID, style }) => {
  if (Platform.OS === 'web') {
    return (
      <View style={[styles.wrap, style]}>
        <Text style={styles.label}>{label}</Text>
        {React.createElement('input', {
          type: 'date',
          value,
          min,
          'aria-label': label,
          'data-testid': testID,
          onChange: (e: { target: { value: string } }) => onChange(e.target.value),
          style: {
            height: 48,
            padding: '0 12px',
            borderRadius: borderRadius.lg,
            border: `1px solid ${error ? colors.borderError : colors.inputBorder}`,
            backgroundColor: colors.inputBackground,
            color: colors.textPrimary,
            fontSize: 16,
            fontFamily: 'inherit',
            boxSizing: 'border-box',
            width: '100%',
          },
        })}
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>
    );
  }
  return (
    <NativeDateTimeField
      mode="date"
      label={label}
      value={value}
      onChange={onChange}
      error={error}
      min={min}
      testID={testID}
      style={style}
    />
  );
};

/** Time field: <input type="time"> on web, platform clock dialog on native. */
export const TimeField: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  testID?: string;
  style?: ViewStyle;
}> = ({ label, value, onChange, error, testID, style }) => {
  if (Platform.OS === 'web') {
    return (
      <View style={[styles.wrap, style]}>
        <Text style={styles.label}>{label}</Text>
        {React.createElement('input', {
          type: 'time',
          value: value.slice(0, 5),
          'aria-label': label,
          'data-testid': testID,
          onChange: (e: { target: { value: string } }) => onChange(e.target.value),
          style: {
            height: 48,
            padding: '0 12px',
            borderRadius: borderRadius.lg,
            border: `1px solid ${error ? colors.borderError : colors.inputBorder}`,
            backgroundColor: colors.inputBackground,
            color: colors.textPrimary,
            fontSize: 16,
            fontFamily: 'inherit',
            boxSizing: 'border-box',
            width: '100%',
          },
        })}
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>
    );
  }
  return (
    <NativeDateTimeField
      mode="time"
      label={label}
      value={value.slice(0, 5)}
      onChange={onChange}
      error={error}
      testID={testID}
      style={style}
    />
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
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    backgroundColor: colors.inputBackground,
    paddingHorizontal: spacing[3],
  },
  multilineRow: { alignItems: 'flex-start', paddingVertical: spacing[2] },
  inputDefault: { borderColor: colors.inputBorder },
  inputFocus: { borderColor: colors.inputFocusBorder, borderWidth: 2 },
  inputError: { borderColor: colors.borderError, borderWidth: 2 },
  inputDisabled: { backgroundColor: colors.disabledBackground, opacity: 0.7 },
  prefix: { ...typography.body, color: colors.textSecondary, marginRight: spacing[2] },
  input: {
    flex: 1,
    fontSize: 16,
    color: colors.textPrimary,
    paddingVertical: spacing[2],
    minHeight: 44,
  },
  multilineInput: { minHeight: 88, textAlignVertical: 'top' },
  messageRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing[1] },
  errorText: { ...typography.bodySmall, color: colors.errorDark, marginTop: spacing[1] },
  helperText: { ...typography.bodySmall, color: colors.textSecondary, marginTop: spacing[1] },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    minHeight: 48,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing[3],
  },
  searchInput: { flex: 1, fontSize: 16, color: colors.textPrimary, minHeight: 44 },
  clearText: {
    ...typography.bodySmall,
    fontWeight: '600',
    color: colors.primary,
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[1],
  },
});
