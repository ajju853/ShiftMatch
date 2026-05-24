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
import { OnboardingStep, EmployerOnboardingData } from '../../types';
import { workerStore } from '../../store/workerStore';

const INDUSTRIES = [
  'Hospitality',
  'Retail',
  'Healthcare',
  'Logistics',
  'Construction',
  'Education',
  'Technology',
  'Manufacturing',
  'Food & Beverage',
  'Other',
];

const SHIFT_SKILLS = [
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

const TOTAL_STEPS = 3;

interface EmployerOnboardingScreenProps {
  navigation: any;
}

const EmployerOnboardingScreen: React.FC<EmployerOnboardingScreenProps> = ({ navigation }) => {
  const [currentStep, setCurrentStep] = useState<OnboardingStep>(1);
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('');
  const [description, setDescription] = useState('');
  const [shiftTitle, setShiftTitle] = useState('');
  const [shiftRate, setShiftRate] = useState('');
  const [shiftSkills, setShiftSkills] = useState<string[]>([]);
  const [location, setLocation] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showIndustryPicker, setShowIndustryPicker] = useState(false);

  const isNextDisabled = (): boolean => {
    switch (currentStep) {
      case 1:
        return companyName.trim().length === 0 || industry.length === 0;
      case 2:
        return description.trim().length === 0;
      case 3:
        return (
          shiftTitle.trim().length === 0 ||
          shiftRate.trim().length === 0 ||
          isNaN(Number(shiftRate)) ||
          Number(shiftRate) <= 0 ||
          shiftSkills.length === 0 ||
          location.trim().length === 0
        );
      default:
        return true;
    }
  };

  const toggleShiftSkill = (skill: string): void => {
    setShiftSkills(prev =>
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
      const data: EmployerOnboardingData = {
        companyName: companyName.trim(),
        industry,
        description: description.trim(),
        shiftTitle: shiftTitle.trim(),
        shiftRate: Number(shiftRate),
        shiftSkills,
        location: location.trim(),
      };
      workerStore.saveEmployerOnboardingData(data);
      setTimeout(() => {
        setIsSubmitting(false);
        navigation.reset({
          index: 0,
          routes: [{ name: 'EmployerApp' }],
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

  const renderLogoUpload = (): React.ReactElement => {
    return (
      <TouchableOpacity style={styles.logoUpload} activeOpacity={0.7}>
        <Icon name="cloud-upload-outline" size={32} color={COLORS.primary} />
        <Text style={styles.logoUploadText}>Upload Logo</Text>
        <Text style={styles.logoUploadHint}>PNG, JPG up to 5MB</Text>
      </TouchableOpacity>
    );
  };

  const renderIndustryPicker = (): React.ReactElement => {
    if (!showIndustryPicker) {
      return (
        <TouchableOpacity
          style={styles.pickerButton}
          onPress={() => setShowIndustryPicker(true)}
          activeOpacity={0.7}
        >
          <Text
            style={[
              styles.pickerButtonText,
              industry.length === 0 && styles.pickerPlaceholder,
            ]}
          >
            {industry || 'Select industry'}
          </Text>
          <Icon name="chevron-down" size={20} color={COLORS.textTertiary} />
        </TouchableOpacity>
      );
    }
    return (
      <View style={styles.pickerDropdown}>
        {INDUSTRIES.map(item => (
          <TouchableOpacity
            key={item}
            style={[
              styles.pickerOption,
              industry === item && styles.pickerOptionSelected,
            ]}
            onPress={() => {
              setIndustry(item);
              setShowIndustryPicker(false);
            }}
            activeOpacity={0.7}
          >
            <Text
              style={[
                styles.pickerOptionText,
                industry === item && styles.pickerOptionTextSelected,
              ]}
            >
              {item}
            </Text>
            {industry === item && (
              <Icon name="checkmark" size={18} color={COLORS.primary} />
            )}
          </TouchableOpacity>
        ))}
      </View>
    );
  };

  const renderStep1 = (): React.ReactElement => {
    return (
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>Company Details</Text>
        <Text style={styles.stepSubtitle}>Tell us about your business</Text>
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Company Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter company name"
            placeholderTextColor={COLORS.textTertiary}
            value={companyName}
            onChangeText={setCompanyName}
            autoCapitalize="words"
            autoCorrect={false}
          />
        </View>
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Industry</Text>
          {renderIndustryPicker()}
        </View>
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Company Logo</Text>
          {renderLogoUpload()}
        </View>
      </View>
    );
  };

  const renderStep2 = (): React.ReactElement => {
    return (
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>About Your Company</Text>
        <Text style={styles.stepSubtitle}>Describe what you do</Text>
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Description</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Tell workers about your company, culture, and what makes you great to work with..."
            placeholderTextColor={COLORS.textTertiary}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
          />
          <Text style={styles.charCount}>{description.length} characters</Text>
        </View>
      </View>
    );
  };

  const renderStep3 = (): React.ReactElement => {
    return (
      <View style={styles.stepContent}>
        <Text style={styles.stepTitle}>Post Your First Shift</Text>
        <Text style={styles.stepSubtitle}>Create a shift to attract workers</Text>
        <ScrollView
          showsVerticalScrollIndicator={false}
          style={styles.step3Scroll}
        >
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Shift Title</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. Weekend Barista Needed"
              placeholderTextColor={COLORS.textTertiary}
              value={shiftTitle}
              onChangeText={setShiftTitle}
              autoCapitalize="sentences"
            />
          </View>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Hourly Rate ($)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 25"
              placeholderTextColor={COLORS.textTertiary}
              value={shiftRate}
              onChangeText={setShiftRate}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Skills Required</Text>
            <View style={styles.skillsGrid}>
              {SHIFT_SKILLS.map(skill => {
                const isSelected = shiftSkills.includes(skill);
                return (
                  <TouchableOpacity
                    key={skill}
                    style={[
                      styles.skillButton,
                      isSelected && styles.skillButtonSelected,
                    ]}
                    onPress={() => toggleShiftSkill(skill)}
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
          </View>
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Location</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 123 Main St, City"
              placeholderTextColor={COLORS.textTertiary}
              value={location}
              onChangeText={setLocation}
              autoCapitalize="sentences"
            />
            <TouchableOpacity style={styles.locationPlaceholder} activeOpacity={0.7}>
              <Icon name="location-outline" size={18} color={COLORS.primary} />
              <Text style={styles.locationPlaceholderText}>Use current location</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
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
  textArea: {
    minHeight: 140,
    paddingTop: 16,
  },
  charCount: {
    fontSize: 12,
    color: COLORS.textTertiary,
    textAlign: 'right',
    marginTop: 6,
  },
  logoUpload: {
    borderWidth: 2,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    borderRadius: 16,
    paddingVertical: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceAlt,
  },
  logoUploadText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
    marginTop: 8,
  },
  logoUploadHint: {
    fontSize: 12,
    color: COLORS.textTertiary,
    marginTop: 4,
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.inputBackground,
    borderWidth: 1.5,
    borderColor: COLORS.inputBorder,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 16 : 12,
  },
  pickerButtonText: {
    fontSize: 16,
    color: COLORS.textPrimary,
    textTransform: 'capitalize',
  },
  pickerPlaceholder: {
    color: COLORS.textTertiary,
  },
  pickerDropdown: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 12,
    overflow: 'hidden',
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  pickerOptionSelected: {
    backgroundColor: COLORS.chipBackground,
  },
  pickerOptionText: {
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  pickerOptionTextSelected: {
    fontWeight: '600',
    color: COLORS.primary,
  },
  step3Scroll: {
    maxHeight: 420,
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
  locationPlaceholder: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  locationPlaceholderText: {
    fontSize: 14,
    color: COLORS.primary,
    fontWeight: '500',
    marginLeft: 6,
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

export default EmployerOnboardingScreen;
