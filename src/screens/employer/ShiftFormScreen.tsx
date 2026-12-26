import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { apiErrorMessage } from '../../api/client';
import { shiftsApi } from '../../api/shifts';
import { SkillsPicker } from '../../components/domain/ProfileForm';
import { Button } from '../../components/ui/Button';
import { Banner, CardSkeletonList, ErrorState, ProgressBar, useToast } from '../../components/ui/Feedback';
import { Card, PageHeader, Screen } from '../../components/ui/Screen';
import { Chip, Select } from '../../components/ui/Select';
import { DateField, TextField, TimeField } from '../../components/ui/TextField';
import { colors, spacing, typography } from '../../constants/theme';
import { ScreenProps } from '../../navigation/types';
import { CreateShiftInput, ShiftCategory } from '../../types/api';
import { formatINR, formatShiftDate, todayIST } from '../../utils/format';
import { CATEGORY_LABEL } from '../../utils/status';
import { ShiftFormErrors, validateShiftForm } from '../../utils/validation';

const LANGUAGES = ['hindi', 'marathi', 'english'];
const STEPS = ['Kaam kya hai', 'Kab aur kahan', 'Pay aur skills', 'Review'];

/**
 * Multi-step shift create / edit / duplicate (SCR-013).
 * Edit uses the guarded PATCH — server 409 codes surface as readable errors.
 * Duplicate pre-fills from an existing shift with a fresh future date.
 */
export default function ShiftFormScreen({ navigation, params }: ScreenProps) {
  const toast = useToast();
  const editId = params.editShiftId;
  const duplicateId = params.duplicateShiftId;
  const [step, setStep] = useState(0);
  const [loadingSource, setLoadingSource] = useState(!!editId || !!duplicateId);
  const [sourceError, setSourceError] = useState<Error | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<ShiftFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const tomorrow = todayIST(new Date(Date.now() + 86400000));
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ShiftCategory>('promoter');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(tomorrow);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('18:00');
  const [city, setCity] = useState('Pune');
  const [area, setArea] = useState('');
  const [pay, setPay] = useState('');
  const [slots, setSlots] = useState('1');
  const [skills, setSkills] = useState<string[]>([]);
  const [language, setLanguage] = useState('hindi');

  useEffect(() => {
    const sourceId = editId || duplicateId;
    if (!sourceId) {
      return;
    }
    shiftsApi
      .get(sourceId)
      .then(shift => {
        setTitle(duplicateId ? `${shift.title} (copy)` : shift.title);
        setCategory(shift.category);
        setDescription(shift.description ?? '');
        setDate(duplicateId ? tomorrow : shift.date);
        setStartTime(shift.start_time.slice(0, 5));
        setEndTime(shift.end_time.slice(0, 5));
        setCity(shift.city);
        setArea(shift.area);
        setPay(String(shift.pay_inr));
        setSlots(String(shift.slots));
        setSkills(shift.required_skills);
        setLanguage(shift.language ?? 'hindi');
      })
      .catch(e => setSourceError(e instanceof Error ? e : new Error('Load nahi hua')))
      .finally(() => setLoadingSource(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId, duplicateId]);

  const buildInput = (): CreateShiftInput => ({
    title: title.trim(),
    category,
    description: description.trim() || undefined,
    date,
    start_time: `${startTime}:00`,
    end_time: `${endTime}:00`,
    city: city.trim(),
    area: area.trim(),
    pay_inr: parseInt(pay, 10),
    slots: parseInt(slots, 10),
    required_skills: skills,
    language,
  });

  const stepFields: (keyof ShiftFormErrors)[][] = [
    ['title'],
    ['date', 'start_time', 'end_time', 'city', 'area'],
    ['pay_inr', 'slots'],
    [],
  ];

  const next = () => {
    const all = validateShiftForm(buildInput());
    const relevant = Object.fromEntries(
      Object.entries(all).filter(([key]) => stepFields[step].includes(key)),
    );
    setErrors(relevant);
    if (Object.keys(relevant).length === 0) {
      setStep(Math.min(step + 1, STEPS.length - 1));
    }
  };

  const submit = async () => {
    const input = buildInput();
    const all = validateShiftForm(input);
    setErrors(all);
    if (Object.keys(all).length > 0) {
      setSubmitError('Kuch fields sahi nahi hain — peeche jaakar theek karo.');
      return;
    }
    setSubmitError(null);
    setSubmitting(true);
    try {
      if (editId) {
        await shiftsApi.patch(editId, input);
        toast('Shift update ho gayi. Badlav ki khabar affected workers ko gayi hai.');
      } else {
        await shiftsApi.create(input);
        toast('Shift post ho gayi — workers ko feed me dikhne lagegi.');
      }
      navigation.navigate('Shifts');
    } catch (e) {
      setSubmitError(apiErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingSource) {
    return (
      <Screen width="form">
        <PageHeader title="Shift load ho rahi hai" onBack={navigation.goBack} />
        <CardSkeletonList count={2} />
      </Screen>
    );
  }
  if (sourceError) {
    return (
      <Screen width="form">
        <PageHeader title="Shift nahi mili" onBack={navigation.goBack} />
        <ErrorState error={sourceError as never} onRetry={navigation.goBack} />
      </Screen>
    );
  }

  const input = buildInput();

  return (
    <Screen width="form">
      <PageHeader
        title={editId ? 'Shift edit karo' : duplicateId ? 'Shift duplicate karo' : 'Nayi shift post karo'}
        subtitle="Worker aaya to hi fee lagegi — post karna free hai"
        onBack={navigation.goBack}
      />
      <Text style={styles.stepLabel}>
        Step {step + 1} / {STEPS.length} · {STEPS[step]}
      </Text>
      <ProgressBar percent={((step + 1) / STEPS.length) * 100} label="Shift form progress" />
      <View style={styles.form}>
        {step === 0 ? (
          <Card>
            <TextField
              label="Shift title"
              value={title}
              onChangeText={setTitle}
              placeholder="jaise: Mall brand promoter"
              maxLength={160}
              error={errors.title}
              testID="shift-title"
            />
            <Select
              label="Category"
              value={category}
              onChange={setCategory}
              options={(Object.keys(CATEGORY_LABEL) as ShiftCategory[]).map(cat => ({
                value: cat,
                label: CATEGORY_LABEL[cat],
              }))}
            />
            <TextField
              label="Description (kaam kya hai, kahan report karna hai)"
              value={description}
              onChangeText={setDescription}
              placeholder="jaise: Weekend mall activation, main gate par report karo, black t-shirt pehen kar aana"
              multiline
            />
          </Card>
        ) : step === 1 ? (
          <Card>
            <DateField label="Date" value={date} onChange={setDate} min={todayIST()} error={errors.date} testID="shift-date" />
            <View style={styles.row}>
              <TimeField label="Start time" value={startTime} onChange={setStartTime} error={errors.start_time} style={styles.half} />
              <TimeField label="End time" value={endTime} onChange={setEndTime} error={errors.end_time} style={styles.half} />
            </View>
            <View style={styles.row}>
              <View style={styles.half}>
                <TextField label="City" value={city} onChangeText={setCity} placeholder="Pune" error={errors.city} autoCapitalize="words" />
              </View>
              <View style={styles.half}>
                <TextField
                  label="Area"
                  value={area}
                  onChangeText={setArea}
                  placeholder="jaise: Baner"
                  error={errors.area}
                  autoCapitalize="words"
                  helperText="Workers ko area dikhta hai; exact jagah chat me batao"
                  testID="shift-area"
                />
              </View>
            </View>
          </Card>
        ) : step === 2 ? (
          <Card>
            <View style={styles.row}>
              <View style={styles.half}>
                <TextField
                  label="Pay per shift (₹)"
                  value={pay}
                  onChangeText={text => setPay(text.replace(/\D/g, '').slice(0, 6))}
                  placeholder="1500"
                  keyboardType="number-pad"
                  error={errors.pay_inr}
                  helperText="Worker ko tum seedha pay karoge"
                  testID="shift-pay"
                />
              </View>
              <View style={styles.half}>
                <TextField
                  label="Kitne workers (slots)"
                  value={slots}
                  onChangeText={text => setSlots(text.replace(/\D/g, '').slice(0, 3))}
                  placeholder="2"
                  keyboardType="number-pad"
                  error={errors.slots}
                />
              </View>
            </View>
            <Text style={styles.groupLabel}>Skills chahiye</Text>
            <SkillsPicker skills={skills} onChange={setSkills} />
            <Text style={styles.groupLabel}>Language</Text>
            <View style={styles.chipWrap}>
              {LANGUAGES.map(lang => (
                <Chip
                  key={lang}
                  label={lang}
                  selected={language === lang}
                  onPress={() => setLanguage(lang)}
                  accessibilityLabel={`Language ${lang}`}
                />
              ))}
            </View>
          </Card>
        ) : (
          <Card>
            <Text style={styles.reviewTitle}>{input.title || '—'}</Text>
            <Text style={styles.reviewLine}>
              {CATEGORY_LABEL[input.category]} · {formatShiftDate(input.date)} · {startTime}–{endTime} IST
            </Text>
            <Text style={styles.reviewLine}>
              {input.area}, {input.city} · {formatINR(input.pay_inr || 0)} per shift · {input.slots} slots
            </Text>
            {input.required_skills.length > 0 ? (
              <Text style={styles.reviewLine}>Skills: {input.required_skills.join(', ')}</Text>
            ) : null}
            {input.description ? <Text style={styles.reviewLine}>{input.description}</Text> : null}
            <Banner
              tone="info"
              message="Post karte hi shift tumhare sheher ke workers ko feed me dikhegi. Fee sirf tab lagegi jab worker aaye aur tum attendance lagao."
            />
            {editId ? (
              <Banner
                tone="warning"
                message="Edit ke niyam: applications ke baad pay kam nahi ho sakta; confirmed booking ho to date/time/jagah lock rehti hai; slots bhare hue se kam nahi ho sakte."
              />
            ) : null}
          </Card>
        )}
      </View>

      {submitError ? <Banner tone="error" message={submitError} /> : null}

      <View style={styles.navRow}>
        {step > 0 ? (
          <Button label="Pichla" variant="secondary" onPress={() => setStep(step - 1)} style={styles.flex} />
        ) : null}
        {step < STEPS.length - 1 ? (
          <Button label="Aage badho" onPress={next} style={styles.flex} testID="shift-next" />
        ) : (
          <Button
            label={editId ? 'Changes save karo' : 'Shift post karo'}
            loading={submitting}
            onPress={submit}
            style={styles.flex}
            testID="shift-submit"
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stepLabel: {
    ...typography.bodySmall,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: spacing[2],
  },
  form: { marginTop: spacing[5] },
  row: { flexDirection: 'row', gap: spacing[3] },
  half: { flex: 1 },
  groupLabel: {
    ...typography.label,
    fontSize: 13,
    color: colors.textPrimary,
    marginBottom: spacing[2],
    marginTop: spacing[2],
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  reviewTitle: { ...typography.h5, color: colors.textPrimary, marginBottom: spacing[2] },
  reviewLine: { ...typography.body, color: colors.textSecondary, marginBottom: spacing[1] },
  navRow: { flexDirection: 'row', gap: spacing[3], marginTop: spacing[5] },
  flex: { flex: 1 },
});
