import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ProfileForm } from '../../components/domain/ProfileForm';
import { ProgressRing } from '../../components/ui/Brand';
import { Button } from '../../components/ui/Button';
import { ProgressBar } from '../../components/ui/Feedback';
import { Screen } from '../../components/ui/Screen';
import { colors, spacing, typography } from '../../constants/theme';
import { ScreenProps } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { profileCompletion } from '../../utils/format';

type StepFields = ('name' | 'location' | 'skills' | 'business' | 'rate')[];

/**
 * Progressive onboarding (SCR-004): save-per-step, skippable, resumable from
 * Profile. Never gates the first swipe/post — "Baad me" always works.
 */
export default function OnboardingScreen({ navigation }: ScreenProps) {
  const user = useAuthStore(s => s.user);
  const updateProfile = useAuthStore(s => s.updateProfile);
  const completeOnboarding = useAuthStore(s => s.completeOnboarding);
  const [step, setStep] = useState(0);

  if (!user) {
    return null;
  }
  const isWorker = user.role === 'worker';
  const steps: { title: string; hint: string; fields: StepFields }[] = isWorker
    ? [
        { title: 'Naam aur area', hint: 'Employer ko naam tabhi dikhta hai jab tum apply karte ho.', fields: ['name', 'location'] },
        { title: 'Skills aur languages', hint: 'Sahi skills = zyada match % wali shifts pehle.', fields: ['skills'] },
        { title: 'Expected pay', hint: 'Tumhari rate private hai — match score behtar hoga.', fields: ['rate'] },
      ]
    : [
        { title: 'Business details', hint: 'Workers ko business naam aur area dikhta hai, phone nahi.', fields: ['name', 'business'] },
        { title: 'City aur area', hint: 'Tumhari shifts usi city ke workers ko dikhengi.', fields: ['location'] },
      ];

  const finish = () => {
    completeOnboarding();
    navigation.goBack();
  };
  const current = steps[step];
  const completion = profileCompletion(user);

  return (
    <Screen width="auth">
      <View style={styles.topRow}>
        <View style={styles.topText}>
          <Text style={styles.eyebrow}>
            Step {step + 1} / {steps.length}
          </Text>
          <Text style={styles.title} accessibilityRole="header">
            {current.title}
          </Text>
          <Text style={styles.hint}>{current.hint}</Text>
        </View>
        <ProgressRing percent={completion.percent} size={62} />
      </View>
      <ProgressBar percent={((step + 1) / steps.length) * 100} label="Onboarding progress" />
      <View style={styles.form}>
        <ProfileForm
          key={step}
          user={user}
          fields={current.fields}
          saveLabel={step === steps.length - 1 ? 'Save karke shuru karo' : 'Save karke aage badho'}
          onSave={async patch => {
            await updateProfile(patch);
            if (step === steps.length - 1) {
              finish();
            } else {
              setStep(step + 1);
            }
          }}
        />
      </View>
      <View style={styles.skipRow}>
        {step > 0 ? (
          <Button label="Pichla step" variant="ghost" onPress={() => setStep(step - 1)} />
        ) : null}
        <Button
          label={step === steps.length - 1 ? 'Skip karke shuru karo' : 'Ye step baad me'}
          variant="ghost"
          onPress={() => (step === steps.length - 1 ? finish() : setStep(step + 1))}
        />
      </View>
      <Text style={styles.note}>
        Profile baad me bhi Profile tab se complete kar sakte ho — abhi skip karna
        bilkul theek hai.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', gap: spacing[4], alignItems: 'flex-start', marginBottom: spacing[4] },
  topText: { flex: 1 },
  eyebrow: {
    ...typography.bodySmall,
    fontWeight: '700',
    color: colors.primary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  title: { ...typography.h3, color: colors.textPrimary, marginTop: 4 },
  hint: { ...typography.body, color: colors.textSecondary, marginTop: 4 },
  form: { marginTop: spacing[6] },
  skipRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing[3] },
  note: { ...typography.bodySmall, color: colors.textTertiary, textAlign: 'center', marginTop: spacing[4] },
});
