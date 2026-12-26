import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Select';
import { TextField } from '../ui/TextField';
import { colors, spacing, typography } from '../../constants/theme';
import { ProfilePatch, User } from '../../types/api';

export const COMMON_SKILLS = [
  'promoter', 'usher', 'registration', 'hosting', 'customer service',
  'cash handling', 'barista', 'cafe', 'warehouse', 'packing', 'retail',
  'sales', 'event setup', 'cleaning', 'delivery', 'driving',
];
export const LANGUAGE_OPTIONS = ['hindi', 'marathi', 'english'];

export const SkillsPicker: React.FC<{
  skills: string[];
  onChange: (skills: string[]) => void;
}> = ({ skills, onChange }) => {
  const [custom, setCustom] = useState('');
  const toggle = (skill: string) =>
    onChange(skills.includes(skill) ? skills.filter(s => s !== skill) : [...skills, skill]);
  const addCustom = () => {
    const value = custom.trim().toLowerCase();
    if (value && !skills.includes(value)) {
      onChange([...skills, value]);
    }
    setCustom('');
  };
  return (
    <View>
      <View style={styles.chipWrap}>
        {COMMON_SKILLS.map(skill => (
          <Chip
            key={skill}
            label={skill}
            selected={skills.includes(skill)}
            onPress={() => toggle(skill)}
            accessibilityLabel={`Skill ${skill}`}
          />
        ))}
        {skills
          .filter(s => !COMMON_SKILLS.includes(s))
          .map(skill => (
            <Chip
              key={skill}
              label={skill}
              selected
              onPress={() => toggle(skill)}
              accessibilityLabel={`Skill ${skill} hatao`}
            />
          ))}
      </View>
      <View style={styles.customRow}>
        <View style={styles.customInput}>
          <TextField
            label="Apni skill add karo"
            value={custom}
            onChangeText={setCustom}
            placeholder="jaise: billing"
            autoCapitalize="none"
            onSubmitEditing={addCustom}
          />
        </View>
        <Button label="Add" variant="secondary" onPress={addCustom} style={styles.addButton} />
      </View>
    </View>
  );
};

interface ProfileFormProps {
  user: User;
  /** Step subset for onboarding; omit for full profile edit. */
  fields?: ('name' | 'location' | 'skills' | 'business' | 'rate')[];
  onSave: (patch: ProfilePatch) => Promise<void>;
  saveLabel: string;
}

/** Role-scoped profile form — cross-role fields are never rendered (422-safe). */
export const ProfileForm: React.FC<ProfileFormProps> = ({
  user,
  fields,
  onSave,
  saveLabel,
}) => {
  const isWorker = user.role === 'worker';
  const show = (field: string) => !fields || fields.includes(field as never);
  const [name, setName] = useState(user.name ?? '');
  const [city, setCity] = useState(user.city ?? 'Pune');
  const [area, setArea] = useState(user.area ?? '');
  const [skills, setSkills] = useState<string[]>(user.skills ?? []);
  const [languages, setLanguages] = useState<string[]>(user.languages ?? []);
  const [rate, setRate] = useState(
    user.expected_day_rate_inr != null ? String(user.expected_day_rate_inr) : '',
  );
  const [businessName, setBusinessName] = useState(user.business_name ?? '');
  const [businessType, setBusinessType] = useState(user.business_type ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleLanguage = (lang: string) =>
    setLanguages(prev => (prev.includes(lang) ? prev.filter(l => l !== lang) : [...prev, lang]));

  const save = async () => {
    setError(null);
    const patch: ProfilePatch = {};
    if (show('name')) {
      if (name.trim().length > 120) {
        setError('Naam 120 akshar se chhota rakho');
        return;
      }
      patch.name = name.trim() || undefined;
    }
    if (show('location')) {
      patch.city = city.trim() || undefined;
      patch.area = area.trim() || undefined;
    }
    if (isWorker && show('skills')) {
      patch.skills = skills;
      patch.languages = languages;
    }
    if (isWorker && show('rate')) {
      const parsed = parseInt(rate, 10);
      if (rate.trim() && (Number.isNaN(parsed) || parsed < 0 || parsed > 100000)) {
        setError('Expected rate ₹0–₹1,00,000 ke beech rakho');
        return;
      }
      if (!Number.isNaN(parsed)) {
        patch.expected_day_rate_inr = parsed;
      }
    }
    if (!isWorker && show('business')) {
      patch.business_name = businessName.trim() || undefined;
      patch.business_type = businessType.trim() || undefined;
    }
    setSaving(true);
    try {
      await onSave(patch);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save nahi hua');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View>
      {show('name') ? (
        <TextField
          label={isWorker ? 'Tumhara naam' : 'Tumhara naam (owner/manager)'}
          value={name}
          onChangeText={setName}
          placeholder={isWorker ? 'jaise: Sneha Patil' : 'jaise: Rahul Sharma'}
          autoCapitalize="words"
          maxLength={120}
          testID="profile-name"
        />
      ) : null}
      {!isWorker && show('business') ? (
        <>
          <TextField
            label="Business ka naam"
            value={businessName}
            onChangeText={setBusinessName}
            placeholder="jaise: Pune Events Agency"
            autoCapitalize="words"
            maxLength={160}
            testID="profile-business-name"
          />
          <TextField
            label="Business type"
            value={businessType}
            onChangeText={setBusinessType}
            placeholder="jaise: event agency, cafe, warehouse"
            maxLength={60}
          />
        </>
      ) : null}
      {show('location') ? (
        <View style={styles.row}>
          <View style={styles.half}>
            <TextField label="City" value={city} onChangeText={setCity} placeholder="Pune" autoCapitalize="words" />
          </View>
          <View style={styles.half}>
            <TextField
              label="Area"
              value={area}
              onChangeText={setArea}
              placeholder={isWorker ? 'jaise: Baner' : 'jaise: Hinjewadi'}
              autoCapitalize="words"
              helperText={isWorker ? 'Isi area ke aas-paas shifts pehle dikhengi' : undefined}
            />
          </View>
        </View>
      ) : null}
      {isWorker && show('skills') ? (
        <>
          <Text style={styles.groupLabel}>Skills — jo kaam aata hai chuno</Text>
          <SkillsPicker skills={skills} onChange={setSkills} />
          <Text style={styles.groupLabel}>Languages</Text>
          <View style={styles.chipWrap}>
            {LANGUAGE_OPTIONS.map(lang => (
              <Chip
                key={lang}
                label={lang}
                selected={languages.includes(lang)}
                onPress={() => toggleLanguage(lang)}
                accessibilityLabel={`Language ${lang}`}
              />
            ))}
          </View>
        </>
      ) : null}
      {isWorker && show('rate') ? (
        <TextField
          label="Expected pay per day (₹)"
          value={rate}
          onChangeText={text => setRate(text.replace(/\D/g, '').slice(0, 6))}
          placeholder="jaise: 1200"
          keyboardType="number-pad"
          helperText="Ye employer ko match se pehle nahi dikhta — sirf behtar matches ke liye hai."
        />
      ) : null}
      {error ? (
        <Text style={styles.errorText} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <Button label={saveLabel} loading={saving} onPress={save} testID="profile-save" />
    </View>
  );
};

const styles = StyleSheet.create({
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2], marginBottom: spacing[4] },
  customRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing[3] },
  customInput: { flex: 1 },
  addButton: { marginTop: 26 },
  row: { flexDirection: 'row', gap: spacing[3] },
  half: { flex: 1 },
  groupLabel: {
    ...typography.label,
    fontSize: 13,
    color: colors.textPrimary,
    marginBottom: spacing[2],
    marginTop: spacing[2],
  },
  errorText: { ...typography.body, color: colors.errorDark, marginBottom: spacing[3] },
});
