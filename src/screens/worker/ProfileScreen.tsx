import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';

const PROFILE = {
  name: 'Alex Johnson',
  email: 'alex@email.com',
  phone: '+1 (555) 123-4567',
  skills: ['barista', 'cashier', 'customer service'],
  rate: 22,
  distance: 30,
  rating: 4.8,
  reviews: 24,
};

const ProfileScreen: React.FC<any> = () => {
  const [dark, setDark] = useState(false);
  const initials = PROFILE.name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);

  const stars: React.ReactElement[] = [];
  for (let i = 0; i < 5; i++) {
    const filled = i < Math.floor(PROFILE.rating);
    const half = i === Math.floor(PROFILE.rating) && PROFILE.rating - Math.floor(PROFILE.rating) >= 0.5;
    stars.push(<Icon key={i} name={filled ? 'star' : half ? 'star-half' : 'star-outline'} size={13} color="#FFD43B" style={{ marginRight: 1 }} />);
  }

  return (
    <SafeAreaView style={s.container}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <View style={s.topCard}>
          <View style={s.avatar}><Text style={s.avatarText}>{initials}</Text></View>
          <Text style={s.name}>{PROFILE.name}</Text>
          <View style={s.starsRow}>{stars}</View>
          <Text style={s.ratingLabel}>{PROFILE.rating} &middot; {PROFILE.reviews} reviews</Text>
          <TouchableOpacity style={s.editBtn}>
            <Icon name="create-outline" size={14} color={COLORS.primary} />
            <Text style={s.editBtnText}>Edit Profile</Text>
          </TouchableOpacity>
        </View>

        <View style={s.statsRow}>
          <View style={s.stat}><Text style={s.statValue}>${PROFILE.rate}</Text><Text style={s.statLabel}>Hourly</Text></View>
          <View style={s.statDiv} />
          <View style={s.stat}><Text style={s.statValue}>{PROFILE.distance} km</Text><Text style={s.statLabel}>Max distance</Text></View>
        </View>

        <View style={s.block}>
          <Text style={s.blockLabel}>CONTACT</Text>
          <View style={s.contactCard}>
            <View style={s.contactRow}>
              <Icon name="mail-outline" size={15} color={COLORS.primary} />
              <Text style={s.contactText}>{PROFILE.email}</Text>
            </View>
            <View style={s.divider} />
            <View style={s.contactRow}>
              <Icon name="call-outline" size={15} color={COLORS.primary} />
              <Text style={s.contactText}>{PROFILE.phone}</Text>
            </View>
          </View>
        </View>

        <View style={s.block}>
          <Text style={s.blockLabel}>SKILLS</Text>
          <View style={s.skillsRow}>
            {PROFILE.skills.map(sk => (
              <View key={sk} style={s.skill}><Text style={s.skillText}>{sk}</Text></View>
            ))}
          </View>
        </View>

        <View style={s.block}>
          <TouchableOpacity style={s.setting} onPress={() => setDark(p => !p)}>
            <View style={s.settingLeft}>
              <Icon name={dark ? 'moon' : 'moon-outline'} size={17} color={COLORS.text} />
              <Text style={s.settingText}>Dark Mode</Text>
            </View>
            <View style={[s.toggle, dark && s.toggleOn]}><View style={[s.toggleCircle, dark && s.toggleCircleOn]} /></View>
          </TouchableOpacity>
          <TouchableOpacity style={s.setting}>
            <View style={s.settingLeft}>
              <Icon name="notifications-outline" size={17} color={COLORS.text} />
              <Text style={s.settingText}>Notifications</Text>
            </View>
            <Icon name="chevron-forward" size={15} color={COLORS.textLighter} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={s.logout}>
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
  scroll: { paddingHorizontal: 20 },
  topCard: { backgroundColor: COLORS.surface, borderRadius: 22, padding: 24, alignItems: 'center', marginTop: 14, marginBottom: 18, ...Platform.select({ web: { boxShadow: '0 2px 6px rgba(0,0,0,0.05)' }, ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6 }, android: { elevation: 2 } }) },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  avatarText: { fontSize: 26, fontWeight: '700', color: '#FFF' },
  name: { fontSize: 20, fontWeight: '700', color: COLORS.text, marginBottom: 5 },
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
  skillText: { fontSize: 12, color: COLORS.chipText, fontWeight: '500' },
  setting: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: COLORS.surface, borderRadius: 12, padding: 14, marginBottom: 6 },
  settingLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  settingText: { fontSize: 13, fontWeight: '500', color: COLORS.text },
  toggle: { width: 40, height: 24, borderRadius: 12, backgroundColor: COLORS.sliderTrack, justifyContent: 'center', paddingHorizontal: 2 },
  toggleOn: { backgroundColor: COLORS.primary },
  toggleCircle: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#FFF' },
  toggleCircleOn: { alignSelf: 'flex-end' },
  logout: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: `${COLORS.error}18`, backgroundColor: COLORS.surface },
  logoutText: { fontSize: 13, fontWeight: '600', color: COLORS.error },
});

export default ProfileScreen;
