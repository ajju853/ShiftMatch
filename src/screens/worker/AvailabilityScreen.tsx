import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { authApi } from '../../api/auth';
import { apiErrorMessage } from '../../api/client';
import { Button, IconButton } from '../../components/ui/Button';
import { Banner, CardSkeletonList, EmptyState, ErrorState, useToast } from '../../components/ui/Feedback';
import { Card, PageHeader, Screen } from '../../components/ui/Screen';
import { Chip } from '../../components/ui/Select';
import { DateField, TimeField } from '../../components/ui/TextField';
import { colors, spacing, typography } from '../../constants/theme';
import { useAsync } from '../../hooks/useAsync';
import { ScreenProps } from '../../navigation/types';
import { AvailabilityWindow } from '../../types/api';
import { formatShiftDate, formatTime } from '../../utils/format';
import { validateAvailabilityWindow } from '../../utils/validation';

const WEEKDAYS = ['Somvaar', 'Mangalvaar', 'Budhvaar', 'Guruvaar', 'Shukravaar', 'Shanivaar', 'Ravivaar'];

/**
 * Availability editor (SCR-010): weekly windows + specific dates.
 * Backend is replace-all — UI warns and saves the whole set at once.
 * Availability is worker-private; employers never see raw windows.
 */
export default function AvailabilityScreen({ navigation }: ScreenProps) {
  const toast = useToast();
  const { data, error, isLoading, reload } = useAsync(() => authApi.getAvailability(), []);
  const [windows, setWindows] = useState<AvailabilityWindow[]>([]);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (data) {
      setWindows(data);
      setDirty(false);
    }
  }, [data]);

  const update = (index: number, patch: Partial<AvailabilityWindow>) => {
    setWindows(prev => prev.map((w, i) => (i === index ? { ...w, ...patch } : w)));
    setDirty(true);
  };
  const remove = (index: number) => {
    setWindows(prev => prev.filter((_, i) => i !== index));
    setDirty(true);
  };
  const addWeekly = () => {
    setWindows(prev => [
      ...prev,
      { weekday: 0, date: null, start_time: '09:00:00', end_time: '18:00:00' },
    ]);
    setDirty(true);
  };
  const addDate = () => {
    setWindows(prev => [
      ...prev,
      { weekday: null, date: '', start_time: '09:00:00', end_time: '18:00:00' },
    ]);
    setDirty(true);
  };

  const save = async () => {
    for (const w of windows) {
      const validation = validateAvailabilityWindow(w);
      if (validation) {
        setFormError(validation);
        return;
      }
    }
    setFormError(null);
    setSaving(true);
    try {
      const saved = await authApi.putAvailability(
        windows.map(w => ({
          weekday: w.weekday,
          date: w.date || null,
          start_time: w.start_time.slice(0, 5) + ':00',
          end_time: w.end_time.slice(0, 5) + ':00',
        })),
      );
      setWindows(saved);
      setDirty(false);
      toast('Availability save ho gayi');
    } catch (e) {
      toast(apiErrorMessage(e), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen width="worker">
      <PageHeader
        title="Meri availability"
        subtitle="Kab kaam kar sakte ho — ye sirf tumhe dikhta hai, employer ko nahi"
        onBack={navigation.goBack}
      />
      <Banner
        tone="info"
        message="Save karne par poori availability isi list se badal jayegi (purani windows hat jayengi). Zyada se zyada 50 windows."
      />
      {isLoading ? (
        <CardSkeletonList count={2} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : windows.length === 0 ? (
        <EmptyState
          icon="calendar-outline"
          title="Availability set nahi hai"
          message="Hafta ke din ya khaas date ke liye time windows add karo, taaki sahi shifts pehle dikhein."
          actionLabel="Weekly window add karo"
          onAction={addWeekly}
        />
      ) : (
        <View style={styles.list}>
          {windows.map((w, index) => (
            <Card key={index}>
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle}>
                  {w.weekday != null
                    ? `Har ${WEEKDAYS[w.weekday]}`
                    : w.date
                      ? formatShiftDate(w.date)
                      : 'Khaas date'}
                  {` · ${formatTime(w.start_time)}–${formatTime(w.end_time)}`}
                </Text>
                <IconButton
                  icon="trash-outline"
                  accessibilityLabel="Ye window hatao"
                  color={colors.error}
                  onPress={() => remove(index)}
                />
              </View>
              {w.weekday != null ? (
                <View style={styles.chipWrap}>
                  {WEEKDAYS.map((day, dayIndex) => (
                    <Chip
                      key={day}
                      label={day.slice(0, 3)}
                      selected={w.weekday === dayIndex}
                      onPress={() => update(index, { weekday: dayIndex })}
                      accessibilityLabel={day}
                    />
                  ))}
                </View>
              ) : (
                <DateField
                  label="Date"
                  value={w.date ?? ''}
                  onChange={value => update(index, { date: value })}
                />
              )}
              <View style={styles.row}>
                <TimeField
                  label="Start"
                  value={w.start_time}
                  onChange={value => update(index, { start_time: value })}
                  style={styles.half}
                />
                <TimeField
                  label="End"
                  value={w.end_time}
                  onChange={value => update(index, { end_time: value })}
                  style={styles.half}
                />
              </View>
            </Card>
          ))}
        </View>
      )}

      <View style={styles.addRow}>
        <Button label="Weekly window" variant="secondary" icon="add" onPress={addWeekly} style={styles.flex} />
        <Button label="Khaas date" variant="secondary" icon="add" onPress={addDate} style={styles.flex} />
      </View>
      {formError ? (
        <Text style={styles.errorText} accessibilityLiveRegion="polite">
          {formError}
        </Text>
      ) : null}
      <Button
        label={dirty ? 'Availability save karo' : 'Save ho gaya hai'}
        loading={saving}
        disabled={!dirty || windows.length > 50}
        onPress={save}
        style={styles.saveButton}
      />
      {windows.length > 50 ? (
        <Text style={styles.errorText}>50 se zyada windows nahi ho sakti — kuch hatao.</Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing[3] },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { ...typography.subtitle, fontWeight: '600', color: colors.textPrimary },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginVertical: spacing[3] },
  row: { flexDirection: 'row', gap: spacing[3] },
  half: { flex: 1 },
  addRow: { flexDirection: 'row', gap: spacing[3], marginTop: spacing[4] },
  flex: { flex: 1 },
  saveButton: { marginTop: spacing[4] },
  errorText: { ...typography.body, color: colors.errorDark, marginTop: spacing[3] },
});
