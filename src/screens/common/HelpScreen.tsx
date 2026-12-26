import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { Button } from '../../components/ui/Button';
import { Card, PageHeader, Screen, SectionHeader } from '../../components/ui/Screen';
import { colors, spacing, typography } from '../../constants/theme';
import { ScreenProps } from '../../navigation/types';

const FAQS: { q: string; a: string }[] = [
  {
    q: 'OTP nahi aaya, kya karoon?',
    a: 'Number sahi hai ye check karo (10 digit, 6-9 se shuru). 60 second baad "OTP dobara bhejo" dabao. 10 minute me 3 se zyada OTP nahi mang sakte — ye safety ke liye hai.',
  },
  {
    q: 'Like karne se booking pakki ho jaati hai kya?',
    a: 'Nahi. Like = application. Employer accept kare to "match" hota hai, phir shift se pehle tum reconfirm karte ho tab booking pakki (confirmed) hoti hai. Match aur booking alag cheezein hain — app har jagah saaf batata hai.',
  },
  {
    q: 'Standby ka matlab kya hai?',
    a: 'Shift ke slots full hain aur tum waiting list me ho. Koi cancel kare to standby se promotion hota hai aur tumhe notification aati hai. Standby me phone number share nahi hota.',
  },
  {
    q: 'Worker ko paisa kaun deta hai?',
    a: 'Employer seedha tumhe pay karta hai (UPI/cash, jaise baat ho). ShiftMatch tumhara paisa kabhi nahi rakhta. Earnings screen me sirf complete shifts ka recorded pay dikhta hai.',
  },
  {
    q: 'Employer se fee kab lagti hai?',
    a: 'Sirf jab worker shift par aaye aur attendance lage — per attendance-confirmed filled shift ek fee. Worker ke liye app hamesha free hai.',
  },
  {
    q: 'Attendance galat lag gayi to?',
    a: 'Attendance lagne ke 48 ghante ke andar Bookings se "Contest karo" dabao. Fee hold ho jayegi aur admin review karke faisla karega.',
  },
  {
    q: 'Mera phone number kisko dikhta hai?',
    a: 'Match accept hone ke baad hi doosri party ko. Usse pehle employer sirf naam, photo, skills, area aur rating dekh sakta hai — number aur expected rate kabhi nahi.',
  },
  {
    q: 'Employer verification kaise hota hai?',
    a: 'Admin business details review karke verified badge deta hai. Badge na ho to bhi shift post kar sakte ho; workers ko "Verified" sirf review ke baad dikhta hai.',
  },
  {
    q: 'Account delete karne se kya hoga?',
    a: 'Naam, photo, phone mita diye jayenge, aane wali bookings cancel hongi aur login band ho jayega. Settings → Danger zone se kar sakte ho.',
  },
];

/** Help / FAQ (SCR-021). No fake ticketing — disputes are the real channel. */
export default function HelpScreen({ navigation }: ScreenProps) {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <Screen width="worker">
      <PageHeader title="Help" subtitle="Aam sawal, saaf jawab" onBack={navigation.goBack} />
      <Card>
        {FAQS.map((faq, index) => {
          const expanded = open === index;
          return (
            <View key={faq.q} style={styles.faq}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={faq.q}
                onPress={() => setOpen(expanded ? null : index)}
                style={({ pressed }) => [styles.faqHeader, pressed && styles.pressed]}>
                <Text style={styles.faqQuestion}>{faq.q}</Text>
                <Ionicons
                  name={expanded ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={colors.textSecondary}
                />
              </Pressable>
              {expanded ? <Text style={styles.faqAnswer}>{faq.a}</Text> : null}
            </View>
          );
        })}
      </Card>
      <SectionHeader title="Phir bhi dikkat hai?" />
      <Card>
        <Text style={styles.contactText}>
          Kisi booking/shift se judi shikayat ke liye dispute banao — admin review
          karega aur jawab app me hi aayega. Hum jhootha "ticket number" nahi dete;
          dispute ka status hamesha dikhta hai.
        </Text>
        <Button
          label="Dispute banao / dekho"
          icon="flag-outline"
          onPress={() => navigation.navigate('Disputes')}
          style={styles.contactButton}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  faq: { borderBottomWidth: 1, borderBottomColor: colors.borderLight },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
    minHeight: 52,
    paddingVertical: spacing[2],
  },
  faqQuestion: { ...typography.body, fontSize: 15, fontWeight: '600', color: colors.textPrimary, flex: 1 },
  faqAnswer: { ...typography.body, color: colors.textSecondary, paddingBottom: spacing[4] },
  pressed: { opacity: 0.75 },
  contactText: { ...typography.body, color: colors.textSecondary },
  contactButton: { marginTop: spacing[4], alignSelf: 'flex-start' },
});
