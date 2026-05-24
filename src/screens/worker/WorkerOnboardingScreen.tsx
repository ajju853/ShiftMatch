import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';
import { OnboardingStep, WorkerOnboardingData } from '../../types';
import { workerStore } from '../../store/workerStore';

const SKILLS_LIST = [
  'barista',
  'cashier',
  'delivery',
  'cleaning',
  'kitchen',
  'retail',
  'customer service',
  'driving',
  'warehouse',
  'other',
];

const TOTAL_STEPS = 4;

interface WorkerOnboardingScreenProps {
  navigation: any;
}

const WorkerOnboardingScreen: React.FC<WorkerOnboardingScreenProps> = ({ navigation }) => {
  const [currentStep, setCurrentStep] = useState<OnboardingStep>(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [hourlyRate, setHourlyRate] = useState(20);
  const [maxDistance, setMaxDistance] = useState(25);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isNextDisabled = (): boolean => {
    switch (currentStep) {
      case 1:
        return name.trim().length === 0 || email.trim().length === 0;
      case 2:
        return selectedSkills.length === 0;
      case 3:
      case 4:
        return false;
      default:
        return true;
    }
  };

  const toggleSkill = (skill: string): void => {
    setSelectedSkills(prev =>
      prev.includes(skill)
        ? prev.filter(s => s !== skill)
        : [...prev, skill]
    );
  };

  const handleNext = (): void => {
    if (currentStep < TOTAL_STEPS) {
      setCurrentStep(prev => (prev + 1) as OnboardingStep);
    }
  };

  const handleBack = (): void => {
    if (currentStep > 1) {
      setCurrentStep(prev => (prev - 1) as OnboardingStep);
    }
  };

  const handleFinish = async (): Promise<void> => {
    setIsSubmitting(true);
    try {
      const data: WorkerOnboardingData = {
        name: name.trim(),
        email: email.trim(),
        skills: selectedSkills,
        hourlyRate,
        maxDistance,
      };
      workerStore.saveOnboardingData(data);
      setTimeout(() => {
        setIsSubmitting(false);
        navigation.reset({
          index: 0,
          routes: [{ name: 'WorkerApp' }],
        });
      }, 500);
    } catch (error) {
      setIsSubmitting(false);
      Alert.alert('Error', 'Failed to save profile. Please try again.');
    }
  };

  const renderStepIndicator = (): React.ReactElement => {
    return (
      <View style={styles.stepIndicatorContainer}>
        {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map(step => {
          const isActive = step === currentStep;
          const isCompleted = step < currentStep;
          return (
            <React.Fragment key={step}>
              <View
                style={[
                  styles.stepCircle,
                  isActive && styles.stepCircleActive,
                  isCompleted && styles.stepCircleCompleted,
                ]}
              >
                {isCompleted ? (
                  <Icon name="checkmark" size={16} color={COLORS.textInverse} />
                ) : (
                  <Text
                    style={[
                      styles.stepNumber,
                      (isActive || isCompleted) && styles.stepNumberActive,
                    ]}
                  >
                    {step}
                  </Text>
                )}
              </View>
              {step < TOTAL_STEPS && (
                <View
                  style={[
                    styles.stepLine,
                    isCompleted && styles.stepLineCompleted,
                  ]}
                />
              )}
            </React.Fragment>
          );
        })}
      </View>
    );
  };

  const renderStep1 = (): React.ReactElement => {
    return (
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>Your Details</Text>
        <Text style={styles.stepSubtitle}>Let us get to know you</Text>
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Full Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your full name"
            placeholderTextColor={COLORS.textTertiary}
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            autoCorrect={false}
          />
        </View>
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Email Address</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your email"
            placeholderTextColor={COLORS.textTertiary}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      </View>
    );
  };

  const renderStep2 = (): React.ReactElement => {
    return (
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>Your Skills</Text>
        <Text style={styles.stepSubtitle}>Select all that apply</Text>
        <View style={styles.skillsGrid}>
          {SKILLS_LIST.map(skill => {
            const isSelected = selectedSkills.includes(skill);
            return (
              <TouchableOpacity
                key={skill}
                style={[
                  styles.skillButton,
                  isSelected && styles.skillButtonSelected,
                ]}
                onPress={() => toggleSkill(skill)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.skillButtonText,
                    isSelected && styles.skillButtonTextSelected,
                  ]}
                >
                  {skill}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {selectedSkills.length > 0 && (
          <Text style={styles.skillCount}>
            {selectedSkills.length} skill{selectedSkills.length !== 1 ? 's' : ''} selected
          </Text>
        )}
      </View>
    );
  };

  const renderStep3 = (): React.ReactElement => {
    return (
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>Hourly Rate</Text>
        <Text style={styles.stepSubtitle}>Set your minimum hourly rate</Text>
        <View style={styles.sliderContainer}>
          <View style={styles.rateDisplay}>
            <Text style={styles.rateValue}>${hourlyRate}</Text>
            <Text style={styles.rateUnit}>/hour</Text>
          </View>
          <View style={styles.sliderWrapper}>
            <View style={styles.sliderTrack}>
              <View
                style={[
                  styles.sliderActive,
                  { width: `${((hourlyRate - 10) / 40) * 100}%` },
                ]}
              />
            </View>
            <View style={styles.sliderTicksContainer}>
              {[10, 20, 30, 40, 50].map(rate => (
                <TouchableOpacity
                  key={rate}
                  style={styles.sliderTick}
                  onPress={() => setHourlyRate(rate)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.sliderTickDot,
                      hourlyRate >= rate && styles.sliderTickDotActive,
                    ]}
                  />
                  <Text style={styles.sliderTickLabel}>${rate}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.sliderValueRow}>
            <Text style={styles.sliderBound}>$10</Text>
            <Text style={styles.sliderBound}>$50</Text>
          </View>
          <View style={styles.presetRow}>
            {[15, 20, 25, 30, 35].map(preset => (
              <TouchableOpacity
                key={preset}
                style={[
                  styles.presetButton,
                  hourlyRate === preset && styles.presetButtonActive,
                ]}
                onPress={() => setHourlyRate(preset)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.presetButtonText,
                    hourlyRate === preset && styles.presetButtonTextActive,
                  ]}
                >
                  ${preset}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    );
  };

  const renderStep4 = (): React.ReactElement => {
    return (
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>Max Distance</Text>
        <Text style={styles.stepSubtitle}>How far are you willing to travel?</Text>
        <View style={styles.sliderContainer}>
          <View style={styles.rateDisplay}>
            <Text style={styles.rateValue}>{maxDistance}</Text>
            <Text style={styles.rateUnit}>km</Text>
          </View>
          <View style={styles.sliderWrapper}>
            <View style={styles.sliderTrack}>
              <View
                style={[
                  styles.sliderActive,
                  { width: `${((maxDistance - 1) / 49) * 100}%` },
                ]}
              />
            </View>
            <View style={styles.sliderTicksContainer}>
              {[1, 10, 20, 30, 40, 50].map(dist => (
                <TouchableOpacity
                  key={dist}
                  style={styles.sliderTick}
                  onPress={() => setMaxDistance(dist)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.sliderTickDot,
                      maxDistance >= dist && styles.sliderTickDotActive,
                    ]}
                  />
                  <Text style={styles.sliderTickLabel}>{dist}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={styles.sliderValueRow}>
            <Text style={styles.sliderBound}>1 km</Text>
            <Text style={styles.sliderBound}>50 km</Text>
          </View>
          <View style={styles.presetRow}>
            {[5, 10, 15, 25, 35].map(preset => (
              <TouchableOpacity
                key={preset}
                style={[
                  styles.presetButton,
                  maxDistance === preset && styles.presetButtonActive,
                ]}
                onPress={() => setMaxDistance(preset)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.presetButtonText,
                    maxDistance === preset && styles.presetButtonTextActive,
                  ]}
                >
                  {preset} km
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    );
  };

  const renderStep = (): React.ReactElement => {
    switch (currentStep) {
      case 1:
        return renderStep1();
      case 2:
        return renderStep2();
      case 3:
        return renderStep3();
      case 4:
        return renderStep4();
      default:
        return <View />;
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {renderStepIndicator()}
        <View style={styles.stepLabelRow}>
          <Text style={styles.stepLabel}>
            Step {currentStep} of {TOTAL_STEPS}
          </Text>
        </View>
        {renderStep()}
      </ScrollView>
      <View style={styles.footer}>
        {currentStep > 1 && (
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleBack}
            activeOpacity={0.7}
            disabled={isSubmitting}
          >
            <Icon name="chevron-back" size={20} color={COLORS.primary} />
            <Text style={styles.backButtonText}>Back</Text>
          </TouchableOpacity>
        )}
        {currentStep < TOTAL_STEPS ? (
          <TouchableOpacity
            style={[
              styles.nextButton,
              isNextDisabled() && styles.nextButtonDisabled,
            ]}
            onPress={handleNext}
            activeOpacity={0.7}
            disabled={isNextDisabled() || isSubmitting}
          >
            <Text
              style={[
                styles.nextButtonText,
                isNextDisabled() && styles.nextButtonTextDisabled,
              ]}
            >
              Next
            </Text>
            <Icon
              name="chevron-forward"
              size={20}
              color={isNextDisabled() ? COLORS.disabledText : COLORS.textInverse}
            />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.finishButton}
            onPress={handleFinish}
            activeOpacity={0.7}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color={COLORS.textInverse} />
            ) : (
              <>
                <Icon name="checkmark-circle" size={20} color={COLORS.textInverse} />
                <Text style={styles.finishButtonText}>Finish</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 32,
  },
  stepIndicatorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  stepCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.stepInactive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: COLORS.stepActive,
  },
  stepCircleCompleted: {
    backgroundColor: COLORS.stepCompleted,
  },
  stepNumber: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textTertiary,
  },
  stepNumberActive: {
    color: COLORS.textInverse,
  },
  stepLine: {
    flex: 1,
    height: 3,
    backgroundColor: COLORS.stepInactive,
    marginHorizontal: 6,
    borderRadius: 2,
  },
  stepLineCompleted: {
    backgroundColor: COLORS.stepCompleted,
  },
  stepLabelRow: {
    alignItems: 'center',
    marginBottom: 8,
  },
  stepLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  stepContent: {
    flex: 1,
    paddingTop: 16,
  },
  stepTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  stepSubtitle: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginBottom: 28,
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 8,
  },
  input: {
    backgroundColor: COLORS.inputBackground,
    borderWidth: 1.5,
    borderColor: COLORS.inputBorder,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 16 : 12,
    fontSize: 16,
    color: COLORS.textPrimary,
  },
  skillsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  skillButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: COLORS.skillUnselected,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  skillButtonSelected: {
    backgroundColor: COLORS.skillSelected,
    borderColor: COLORS.skillSelected,
  },
  skillButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.skillTextUnselected,
    textTransform: 'capitalize',
  },
  skillButtonTextSelected: {
    color: COLORS.skillTextSelected,
  },
  skillCount: {
    fontSize: 13,
    color: COLORS.textTertiary,
    textAlign: 'center',
    marginTop: 20,
  },
  sliderContainer: {
    alignItems: 'center',
    paddingTop: 12,
  },
  rateDisplay: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 36,
  },
  rateValue: {
    fontSize: 56,
    fontWeight: '700',
    color: COLORS.primary,
  },
  rateUnit: {
    fontSize: 20,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
  sliderWrapper: {
    width: '100%',
    marginBottom: 12,
  },
  sliderTrack: {
    height: 6,
    backgroundColor: COLORS.sliderTrack,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 16,
  },
  sliderActive: {
    height: '100%',
    backgroundColor: COLORS.sliderActive,
    borderRadius: 3,
  },
  sliderTicksContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  sliderTick: {
    alignItems: 'center',
  },
  sliderTickDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.sliderTrack,
    marginBottom: 4,
  },
  sliderTickDotActive: {
    backgroundColor: COLORS.sliderActive,
  },
  sliderTickLabel: {
    fontSize: 12,
    color: COLORS.textTertiary,
    fontWeight: '500',
  },
  sliderValueRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: 8,
    marginBottom: 24,
  },
  sliderBound: {
    fontSize: 12,
    color: COLORS.textTertiary,
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  presetButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  presetButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  presetButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  presetButtonTextActive: {
    color: COLORS.textInverse,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 16,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceAlt,
  },
  backButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
    marginLeft: 4,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    marginLeft: 12,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  nextButtonDisabled: {
    backgroundColor: COLORS.disabledBackground,
  },
  nextButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textInverse,
    marginRight: 4,
  },
  nextButtonTextDisabled: {
    color: COLORS.disabledText,
  },
  finishButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    marginLeft: 12,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: COLORS.success,
  },
  finishButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textInverse,
    marginLeft: 6,
  },
});

export default WorkerOnboardingScreen;
