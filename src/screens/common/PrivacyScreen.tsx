import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Banner } from '../../components/ui/Feedback';
import { Card, PageHeader, Screen } from '../../components/ui/Screen';
import { colors, spacing, typography } from '../../constants/theme';
import { ScreenProps } from '../../navigation/types';

const SECTIONS: { title: string; body: string }[] = [
  {
    title: 'Hum kya data rakhte hain',
    body: 'Mobile number (login ke liye), naam, city/area, skills/languages ya business details, photo (agar tum lagao), shifts/applications/bookings, chat messages, ratings, aur employer fees/invoices ka hisaab.',
  },
  {
    title: 'Phone number kab dikhta hai',
    body: 'Match accept hone ke baad hi doosri party ko. Usse pehle employer ko sirf public profile (naam, photo, skills, languages, area, rating, show-up) dikhta hai. Expected rate kabhi employer ko nahi dikhta.',
  },
  {
    title: 'Location',
    body: 'Shift ka area/city sabko dikhta hai. Exact reporting jagah employer chat me batata hai. Hum tumhari live location track nahi karte.',
  },
  {
    title: 'Paisa',
    body: 'Worker ki mazdoori employer seedha deta hai — ShiftMatch kabhi worker ka paisa nahi rakhta. Employer fee attendance ke baad lagti hai aur invoice se pay hoti hai.',
  },
  {
    title: 'Account deletion',
    body: 'Settings se kabhi bhi account delete kar sakte ho. Pehchan (naam/photo/phone) mita di jaati hai, aane wali bookings cancel hoti hain. Fee/rating ka hisaab bina pehchan ke record me rehta hai taaki doosri party ka record na toote.',
  },
  {
    title: 'Terms — khaas baatein',
    body: 'Role (worker/employer) number ke liye permanent hai. Galat attendance par 48 ghante me contest kar sakte ho. Baar-baar late cancel/no-show par admin review ho sakta hai. Galat jaankari ya policy violation par account suspend ho sakta hai.',
  },
];

/**
 * Privacy/terms summary (SCR-025). Honest plain-language summary of how the
 * product actually behaves; final legal text needs Ajju/legal review before
 * public launch — the banner says so instead of faking a legal document.
 */
export default function PrivacyScreen({ navigation }: ScreenProps) {
  return (
    <Screen width="worker">
      <PageHeader title="Privacy aur terms" onBack={navigation.goBack} />
      <Banner
        tone="warning"
        message="Ye saaf bhasha me summary hai ki app asal me data kaise use karta hai. Public launch se pehle final legal policy yahan aayegi."
      />
      <View style={styles.list}>
        {SECTIONS.map(section => (
          <Card key={section.title}>
            <Text style={styles.sectionTitle} accessibilityRole="header">
              {section.title}
            </Text>
            <Text style={styles.sectionBody}>{section.body}</Text>
          </Card>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing[3] },
  sectionTitle: { ...typography.h5, fontSize: 16, color: colors.textPrimary, marginBottom: spacing[2] },
  sectionBody: { ...typography.body, color: colors.textSecondary },
});
