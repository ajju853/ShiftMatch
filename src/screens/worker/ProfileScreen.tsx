import React, { useEffect, useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, StyleSheet, Platform,
  TextInput, Alert, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';
import { useAuthStore } from '../../store/authStore';
import { apiErrorMessage } from '../../api/client';
import { SkillsManager } from '../../components/profile/SkillsManager';
import { ProfilePatch } from '../../types/api';

const LANGUAGE_OPTIONS = ['hindi', 'marathi', 'english'];

const ProfileScreen: React.FC<any> = () => {
  const { user, refreshProfile, updateProfile, logout } = useAuthStore();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>([]);
  const [expectedRate, setExpectedRate] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [businessType, setBusinessType] = useState('');

  useEffect(() => {
    refreshProfile().catch(() => undefined);
  }, [refreshProfile]);

  useEffect(() => {
    if (user && !editing) {
      setName(user.name ?? '');
      setCity(user.city ?? '');
      setArea(user.area ?? '');
      setSkills(user.skills ?? []);
      setLanguages(user.languages ?? []);
      setExpectedRate(
        user.expected_day_rate_inr != null ? String(user.expected_day_rate_inr) : '',
      );
      setBusinessName(user.business_name ?? '');
      setBusinessType(user.business_type ?? '');
    }
  }, [user, editing]);

  if (!user) {
    return (
      <SafeAreaView style={s.container}>
        <View style={s.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const isWorker = user.role === 'worker';
  const displayName = isWorker
    ? user.name || 'Naam set karo'
    : user.business_name || user.name || 'Business naam set karo';
  const initials = displayName
    .split(' ')
    .map(p => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
  const rating = user.rating_avg ?? 0;

  const stars: React.ReactElement[] = [];
  for (let i = 0; i < 5; i++) {
    const filled = i < Math.floor(rating);
    const half = i === Math.floor(rating) && rating - Math.floor(rating) >= 0.5;
    stars.push(
      <Icon
        key={i}
        name={filled ? 'star' : half ? 'star-half' : 'star-outline'}
        size={13}
        color="#FFD43B"
        style={{ marginRight: 1 }}
      />,
    );
  }

  const toggleLanguage = (lang: string) => {
    setLanguages(prev =>
      prev.includes(lang) ? prev.filter(l => l !== lang) : [...prev, lang],
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const patch: ProfilePatch = {
        name: name.trim() || undefined,
        city: city.trim() || undefined,
        area: area.trim() || undefined,
      };
      if (isWorker) {
        patch.skills = skills;
        patch.languages = languages;
        const rate = parseInt(expectedRate, 10);
        if (!Number.isNaN(rate)) {
          patch.expected_day_rate_inr = rate;
        }
      } else {
        patch.business_name = businessName.trim() || undefined;
        patch.business_type = businessType.trim() || undefined;
      }
      await updateProfile(patch);
      setEditing(false);
      Alert.alert('Save ho gaya', 'Profile update ho gayi.');
    } catch (e) {
      Alert.alert('Error', apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout karein?', 'Dobara OTP se login karna hoga.', [
      { text: 'Nahi', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <SafeAreaView style={s.container}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.topCard}>
          <View style={s.avatar}><Text style={s.avatarText}>{initials}</Text></View>
          <Text style={s.name}>{displayName}</Text>
          <Text style={s.roleLabel}>{isWorker ? 'Worker' : 'Employer'}</Text>
          <View style={s.starsRow}>{stars}</View>
          <Text style={s.ratingLabel}>
            {user.rating_count > 0
              ? `${rating.toFixed(1)} · ${user.rating_count} reviews`
              : 'Abhi koi rating nahi'}
          </Text>
          {!editing && (
            <TouchableOpacity style={s.editBtn} onPress={() => setEditing(true)}>
              <Icon name="create-outline" size={14} color={COLORS.primary} />
              <Text style={s.editBtnText}>Edit Profile</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={s.statsRow}>
          <View style={s.stat}>
            <Text style={s.statValue}>{user.shifts_completed}</Text>
            <Text style={s.statLabel}>Shifts complete</Text>
          </View>
          <View style={s.statDiv} />
          <View style={s.stat}>
            <Text style={s.statValue}>
              {user.show_up_rate != null
                ? `${Math.round(user.show_up_rate * 100)}%`
                : '—'}
            </Text>
            <Text style={s.statLabel}>Show-up rate</Text>
          </View>
          {isWorker && (
            <>
              <View style={s.statDiv} />
              <View style={s.stat}>
                <Text style={s.statValue}>
                  {user.expected_day_rate_inr != null
                    ? `₹${user.expected_day_rate_inr.toLocaleString('en-IN')}`
                    : '—'}
                </Text>
                <Text style={s.statLabel}>Expected / day</Text>
              </View>
            </>
          )}
        </View>

        <View style={s.block}>
          <Text style={s.blockLabel}>CONTACT</Text>
          <View style={s.contactCard}>
            <View style={s.contactRow}>
              <Icon name="call-outline" size={15} color={COLORS.primary} />
              <Text style={s.contactText}>{user.phone}</Text>
            </View>
            <View style={s.divider} />
            <View style={s.contactRow}>
              <Icon name="location-outline" size={15} color={COLORS.primary} />
              <Text style={s.contactText}>
                {[user.area, user.city].filter(Boolean).join(', ') || 'Area / city set karo'}
              </Text>
            </View>
          </View>
        </View>

        {isWorker && !editing && (
          <View style={s.block}>
            <Text style={s.blockLabel}>SKILLS</Text>
            <View style={s.skillsRow}>
              {(user.skills ?? []).length === 0 ? (
                <Text style={s.emptyText}>Skills add karo — match score badhega</Text>
              ) : (
                user.skills.map(sk => (
                  <View key={sk} style={s.skill}><Text style={s.skillText}>{sk}</Text></View>
                ))
              )}
            </View>
          </View>
        )}

        {editing && (
          <View style={s.block}>
            <Text style={s.blockLabel}>PROFILE EDIT</Text>
            <View style={s.formCard}>
              <Text style={s.fieldLabel}>Naam</Text>
              <TextInput style={s.input} value={name} onChangeText={setName} placeholder="Apna naam" />
              {!isWorker && (
                <>
                  <Text style={s.fieldLabel}>Business naam</Text>
                  <TextInput style={s.input} value={businessName} onChangeText={setBusinessName} placeholder="e.g. Pune Events Agency" />
                  <Text style={s.fieldLabel}>Business type</Text>
                  <TextInput style={s.input} value={businessType} onChangeText={setBusinessType} placeholder="e.g. event agency, cafe, warehouse" />
                </>
              )}
              <Text style={s.fieldLabel}>City</Text>
              <TextInput style={s.input} value={city} onChangeText={setCity} placeholder="Pune" />
              <Text style={s.fieldLabel}>Area / corridor</Text>
              <TextInput style={s.input} value={area} onChangeText={setArea} placeholder="Baner" />
              {isWorker && (
                <>
                  <Text style={s.fieldLabel}>Expected pay (₹ / day)</Text>
                  <TextInput
                    style={s.input}
                    value={expectedRate}
                    onChangeText={setExpectedRate}
                    placeholder="1200"
                    keyboardType="number-pad"
                  />
                  <Text style={s.fieldLabel}>Languages</Text>
                  <View style={s.skillsRow}>
                    {LANGUAGE_OPTIONS.map(lang => (
                      <TouchableOpacity
                        key={lang}
                        style={[s.skill, languages.includes(lang) && s.skillSelected]}
                        onPress={() => toggleLanguage(lang)}
                      >
                        <Text style={[s.skillText, languages.includes(lang) && s.skillTextSelected]}>
                          {lang}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Text style={s.fieldLabel}>Skills</Text>
                  <SkillsManager skills={skills} onSkillsChange={setSkills} />
                </>
              )}
              <View style={s.formActions}>
                <TouchableOpacity
                  style={[s.saveBtn, saving && s.btnDisabled]}
                  onPress={handleSave}
                  disabled={saving}
                >
                  {saving ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <Text style={s.saveBtnText}>Save karo</Text>
                  )}
                </TouchableOpacity>
                <TouchableOpacity style={s.cancelBtn} onPress={() => setEditing(false)}>
                  <Text style={s.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        <TouchableOpacity style={s.logout} onPress={handleLogout}>
          <Icon name="log-out-outline" size={17} color={COLORS.error} />
          <Text style={s.logoutText}>Logout</Text>
        </TouchableOpacity>

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
};

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20 },
  topCard: { backgroundColor: COLORS.surface, borderRadius: 22, padding: 24, alignItems: 'center', marginTop: 14, marginBottom: 18, ...Platform.select({ web: { boxShadow: '0 2px 6px rgba(0,0,0,0.05)' }, ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6 }, android: { elevation: 2 } }) },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  avatarText: { fontSize: 26, fontWeight: '700', color: '#FFF' },
  name: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginBottom: 2 },
  roleLabel: { fontSize: 12, fontWeight: '600', color: COLORS.primary, marginBottom: 5 },
  starsRow: { flexDirection: 'row', marginBottom: 3 },
  ratingLabel: { fontSize: 11, color: COLORS.textLight, marginBottom: 14 },
  editBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 18, backgroundColor: `${COLORS.primary}10` },
  editBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
  statsRow: { flexDirection: 'row', backgroundColor: COLORS.surface, borderRadius: 16, padding: 18, marginBottom: 22, alignItems: 'center', ...Platform.select({ web: { boxShadow: '0 1px 3px rgba(0,0,0,0.03)' }, ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.03, shadowRadius: 3 }, android: { elevation: 1 } }) },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 18, fontWeight: '700', color: COLORS.text, marginBottom: 1 },
  statLabel: { fontSize: 10, color: COLORS.textLighter, fontWeight: '500' },
  statDiv: { width: 1, height: 32, backgroundColor: COLORS.borderLight, marginHorizontal: 14 },
  block: { marginBottom: 22 },
  blockLabel: { fontSize: 10, fontWeight: '600', color: COLORS.textLighter, letterSpacing: 1, marginBottom: 8 },
  contactCard: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 14 },
  contactRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 },
  contactText: { fontSize: 13, color: COLORS.text, flex: 1 },
  divider: { height: 1, backgroundColor: COLORS.borderLight, marginVertical: 3 },
  skillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  skill: { backgroundColor: COLORS.chipBackground, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16 },
  skillSelected: { backgroundColor: COLORS.primary },
  skillText: { fontSize: 12, color: COLORS.chipText, fontWeight: '500' },
  skillTextSelected: { color: '#FFF' },
  emptyText: { fontSize: 12, color: COLORS.textLight },
  formCard: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 16 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: COLORS.text, marginTop: 12, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 12, fontSize: 15, backgroundColor: COLORS.background, color: COLORS.text },
  formActions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  saveBtn: { flex: 1, backgroundColor: COLORS.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  saveBtnText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  cancelBtn: { paddingHorizontal: 20, paddingVertical: 14, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center' },
  cancelBtnText: { fontSize: 15, fontWeight: '600', color: COLORS.textLight },
  btnDisabled: { opacity: 0.6 },
  logout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: `${COLORS.error}18`, backgroundColor: COLORS.surface },
  logoutText: { fontSize: 13, fontWeight: '600', color: COLORS.error },
});

export default ProfileScreen;
