import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';
import { useEmployerStore } from '../../store/employerStore';
import { apiErrorMessage } from '../../api/client';
import { ShiftCategory } from '../../types/api';

const CATEGORIES: { key: ShiftCategory; label: string }[] = [
  { key: 'promoter', label: 'Promoter' },
  { key: 'usher', label: 'Usher' },
  { key: 'event_hospitality', label: 'Event hospitality' },
  { key: 'cafe', label: 'Cafe' },
  { key: 'warehouse', label: 'Warehouse' },
  { key: 'retail', label: 'Retail' },
  { key: 'other', label: 'Other' },
];

const SKILLS_LIST = [
  'promoter', 'usher', 'registration', 'hosting', 'customer service',
  'cash handling', 'barista', 'warehouse', 'packing', 'retail', 'sales',
  'event setup',
];

const LANGUAGES = ['hindi', 'marathi', 'english'];

const tomorrow = (): string => {
  const d = new Date(Date.now() + 86400000);
  return d.toISOString().slice(0, 10);
};

interface Props {
  onDone: () => void;
  onBack: () => void;
}

export default function CreateShiftScreen({ onDone, onBack }: Props) {
  const createShift = useEmployerStore(state => state.createShift);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ShiftCategory>('promoter');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState(tomorrow());
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('18:00');
  const [city, setCity] = useState('Pune');
  const [area, setArea] = useState('');
  const [payInr, setPayInr] = useState('');
  const [slots, setSlots] = useState('1');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [language, setLanguage] = useState<string>('hindi');
  const [submitting, setSubmitting] = useState(false);

  const toggleSkill = (skill: string) => {
    setSelectedSkills(prev =>
      prev.includes(skill) ? prev.filter(s => s !== skill) : [...prev, skill],
    );
  };

  const handleCreate = async () => {
    const pay = parseInt(payInr, 10);
    const slotCount = parseInt(slots, 10);
    if (title.trim().length < 3) {
      Alert.alert('Error', 'Shift title kam se kam 3 akshar ka rakho');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      Alert.alert('Error', 'Date YYYY-MM-DD format me daalo, jaise 2026-12-28');
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
      Alert.alert('Error', 'Time HH:MM format me daalo, jaise 10:00');
      return;
    }
    if (!area.trim() || !city.trim()) {
      Alert.alert('Error', 'City aur area zaroori hai');
      return;
    }
    if (Number.isNaN(pay) || pay < 100) {
      Alert.alert('Error', 'Pay kam se kam ₹100 rakho');
      return;
    }
    if (Number.isNaN(slotCount) || slotCount < 1) {
      Alert.alert('Error', 'Slots kam se kam 1 rakho');
      return;
    }
    setSubmitting(true);
    try {
      // Asli API call — success tabhi dikhega jab backend shift bana dega.
      await createShift({
        title: title.trim(),
        category,
        description: description.trim() || undefined,
        date,
        start_time: `${startTime}:00`,
        end_time: `${endTime}:00`,
        city: city.trim(),
        area: area.trim(),
        pay_inr: pay,
        slots: slotCount,
        required_skills: selectedSkills,
        language,
      });
      Alert.alert('Shift post ho gayi', 'Workers ko feed me dikhne lagegi.', [
        { text: 'OK', onPress: onDone },
      ]);
    } catch (e) {
      Alert.alert('Shift post nahi hui', apiErrorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <TouchableOpacity onPress={onBack} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={22} color={COLORS.text} />
          </TouchableOpacity>
          <View>
            <Text style={styles.title}>Post a New Shift</Text>
            <Text style={styles.subtitle}>Worker aaya to hi fee lagegi</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Shift Title *</Text>
          <TextInput style={styles.input} placeholder="e.g. Mall brand promoter" value={title} onChangeText={setTitle} />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Category *</Text>
          <View style={styles.skillsGrid}>
            {CATEGORIES.map(c => (
              <TouchableOpacity
                key={c.key}
                style={[styles.skillChip, category === c.key && styles.skillChipSelected]}
                onPress={() => setCategory(c.key)}
              >
                <Text style={[styles.skillText, category === c.key && styles.skillTextSelected]}>
                  {c.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Description</Text>
          <TextInput style={[styles.input, styles.textArea]} placeholder="Kaam kya hai, kahan report karna hai..." value={description} onChangeText={setDescription} multiline numberOfLines={4} />
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Date (YYYY-MM-DD) *</Text>
          <TextInput style={styles.input} placeholder="2026-12-28" value={date} onChangeText={setDate} />
          <View style={styles.row}>
            <View style={styles.half}>
              <Text style={styles.label}>Start (HH:MM) *</Text>
              <TextInput style={styles.input} placeholder="10:00" value={startTime} onChangeText={setStartTime} />
            </View>
            <View style={styles.half}>
              <Text style={styles.label}>End (HH:MM) *</Text>
              <TextInput style={styles.input} placeholder="18:00" value={endTime} onChangeText={setEndTime} />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.row}>
            <View style={styles.half}>
              <Text style={styles.label}>City *</Text>
              <TextInput style={styles.input} placeholder="Pune" value={city} onChangeText={setCity} />
            </View>
            <View style={styles.half}>
              <Text style={styles.label}>Area *</Text>
              <TextInput style={styles.input} placeholder="Baner" value={area} onChangeText={setArea} />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.row}>
            <View style={styles.half}>
              <Text style={styles.label}>Pay (₹ / shift) *</Text>
              <TextInput style={styles.input} placeholder="1500" value={payInr} onChangeText={setPayInr} keyboardType="number-pad" />
            </View>
            <View style={styles.half}>
              <Text style={styles.label}>Slots *</Text>
              <TextInput style={styles.input} placeholder="2" value={slots} onChangeText={setSlots} keyboardType="number-pad" />
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Skills chahiye</Text>
          <View style={styles.skillsGrid}>
            {SKILLS_LIST.map(skill => (
              <TouchableOpacity
                key={skill}
                style={[styles.skillChip, selectedSkills.includes(skill) && styles.skillChipSelected]}
                onPress={() => toggleSkill(skill)}
              >
                <Text style={[styles.skillText, selectedSkills.includes(skill) && styles.skillTextSelected]}>
                  {skill}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>Language</Text>
          <View style={styles.skillsGrid}>
            {LANGUAGES.map(lang => (
              <TouchableOpacity
                key={lang}
                style={[styles.skillChip, language === lang && styles.skillChipSelected]}
                onPress={() => setLanguage(lang)}
              >
                <Text style={[styles.skillText, language === lang && styles.skillTextSelected]}>
                  {lang}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <TouchableOpacity
          style={[styles.submitButton, submitting && styles.btnDisabled]}
          onPress={handleCreate}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitText}>Post Shift</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 20, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  backBtn: { padding: 4 },
  title: { fontSize: 24, fontWeight: 'bold', color: COLORS.text },
  subtitle: { fontSize: 14, color: COLORS.textLight, marginTop: 4 },
  section: { backgroundColor: COLORS.surface, padding: 16, marginTop: 12 },
  label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 8, marginTop: 4 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 12, fontSize: 16, backgroundColor: COLORS.background, color: COLORS.text },
  textArea: { height: 100, textAlignVertical: 'top' },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  skillsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  skillChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border },
  skillChipSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  skillText: { fontSize: 13, color: COLORS.text },
  skillTextSelected: { color: '#FFFFFF' },
  submitButton: { backgroundColor: COLORS.primary, margin: 20, padding: 16, borderRadius: 12, alignItems: 'center' },
  submitText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  btnDisabled: { opacity: 0.6 },
});
