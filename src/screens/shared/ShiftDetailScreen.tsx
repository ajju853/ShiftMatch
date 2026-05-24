import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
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
import { Shift } from '../../types';

const MOCK_SHIFT: Shift = {
  id: 'shift_001',
  employerId: 'emp_001',
  employerName: 'Brew & Bean Café',
  employerAvatar: '',
  employerRating: 4.5,
  title: 'Weekend Barista',
  description:
    'We are looking for an experienced barista to join our weekend team. You will be responsible for preparing and serving coffee beverages, maintaining cleanliness of the work area, and providing excellent customer service. Must be available Saturday and Sunday mornings. Previous experience with espresso machines is preferred but we are willing to train the right candidate.',
  hourlyRate: 27,
  skills: ['barista', 'customer service', 'cashier'],
  date: '2026-05-24',
  startTime: '07:00',
  endTime: '15:00',
  location: '456 Oak Avenue, Downtown, CA 90210',
  distance: 3.2,
  latitude: 34.0522,
  longitude: -118.2437,
  status: 'open',
};

interface ShiftDetailScreenProps {
  navigation: any;
  route?: {
    params?: {
      shift?: Shift;
    };
  };
}

const ShiftDetailScreen: React.FC<ShiftDetailScreenProps> = ({ navigation, route }) => {
  const [shift] = useState<Shift>(route?.params?.shift || MOCK_SHIFT);
  const [isApplying, setIsApplying] = useState(false);
  const [hasApplied, setHasApplied] = useState(false);

  const getInitials = useCallback((name: string): string => {
    return name
      .split(' ')
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }, []);

  const renderStars = useCallback((rating: number): React.ReactElement[] => {
    const stars: React.ReactElement[] = [];
    const fullStars = Math.floor(rating);
    const hasHalf = rating - fullStars >= 0.5;
    for (let i = 0; i < 5; i++) {
      let iconName: string;
      if (i < fullStars) {
        iconName = 'star';
      } else if (i === fullStars && hasHalf) {
        iconName = 'star-half';
      } else {
        iconName = 'star-outline';
      }
      stars.push(
        <Icon key={i} name={iconName} size={14} color={COLORS.star} />
      );
    }
    return stars;
  }, []);

  const formatDate = useCallback((dateStr: string): string => {
    const date = new Date(dateStr);
    const options: Intl.DateTimeFormatOptions = {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    };
    return date.toLocaleDateString('en-US', options);
  }, []);

  const formatTime = useCallback((time: string): string => {
    const [hours, minutes] = time.split(':');
    const h = parseInt(hours, 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hour12 = h % 12 || 12;
    return `${hour12}:${minutes} ${ampm}`;
  }, []);

  const handleApply = useCallback((): void => {
    if (hasApplied) {
      Alert.alert('Already Applied', 'You have already applied for this shift.');
      return;
    }
    setIsApplying(true);
    setTimeout(() => {
      setIsApplying(false);
      setHasApplied(true);
      Alert.alert(
        'Application Submitted',
        'Your application has been sent to the employer. You will be notified when they respond.'
      );
    }, 1500);
  }, [hasApplied]);

  const handleMessage = useCallback((): void => {
    Alert.alert(
      'Message Employer',
      `Send a message to ${shift.employerName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Send', onPress: () => Alert.alert('Message Sent', 'Your message has been sent.') },
      ]
    );
  }, [shift.employerName]);

  const handleBack = useCallback((): void => {
    navigation.goBack();
  }, [navigation]);

  const renderHeader = (): React.ReactElement => {
    return (
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={handleBack}
          activeOpacity={0.7}
        >
          <Icon name="chevron-back" size={24} color={COLORS.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Shift Details</Text>
        <View style={styles.headerRight} />
      </View>
    );
  };

  const renderEmployerCard = (): React.ReactElement => {
    return (
      <View style={styles.employerCard}>
        <View style={styles.employerAvatar}>
          <Text style={styles.employerAvatarText}>
            {getInitials(shift.employerName)}
          </Text>
        </View>
        <View style={styles.employerInfo}>
          <Text style={styles.employerName}>{shift.employerName}</Text>
          <View style={styles.employerRatingRow}>
            <View style={styles.employerStars}>
              {renderStars(shift.employerRating)}
            </View>
            <Text style={styles.employerRatingText}>
              {shift.employerRating}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderShiftTitle = (): React.ReactElement => {
    return (
      <View style={styles.titleSection}>
        <Text style={styles.shiftTitle}>{shift.title}</Text>
        <View style={styles.rateRow}>
          <Text style={styles.rateValue}>${shift.hourlyRate}</Text>
          <Text style={styles.rateUnit}>/ hour</Text>
        </View>
      </View>
    );
  };

  const renderDateTime = (): React.ReactElement => {
    return (
      <View style={styles.infoRow}>
        <View style={styles.infoItem}>
          <View style={styles.infoIconContainer}>
            <Icon name="calendar-outline" size={20} color={COLORS.primary} />
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Date</Text>
            <Text style={styles.infoValue}>{formatDate(shift.date)}</Text>
          </View>
        </View>
        <View style={styles.infoItem}>
          <View style={styles.infoIconContainer}>
            <Icon name="time-outline" size={20} color={COLORS.secondary} />
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Time</Text>
            <Text style={styles.infoValue}>
              {formatTime(shift.startTime)} - {formatTime(shift.endTime)}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderLocation = (): React.ReactElement => {
    return (
      <View style={styles.locationSection}>
        <View style={styles.locationHeader}>
          <Icon name="location-outline" size={20} color={COLORS.primary} />
          <Text style={styles.locationTitle}>Location</Text>
          <View style={styles.distanceBadge}>
            <Icon name="navigate" size={14} color={COLORS.primary} />
            <Text style={styles.distanceText}>{shift.distance} km</Text>
          </View>
        </View>
        <Text style={styles.locationAddress}>{shift.location}</Text>
        <View style={styles.mapPlaceholder}>
          <Icon name="map-outline" size={40} color={COLORS.textTertiary} />
          <Text style={styles.mapPlaceholderText}>Map View</Text>
        </View>
      </View>
    );
  };

  const renderDescription = (): React.ReactElement => {
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Description</Text>
        <Text style={styles.descriptionText}>{shift.description}</Text>
      </View>
    );
  };

  const renderSkills = (): React.ReactElement => {
    if (shift.skills.length === 0) {
      return (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Skills Required</Text>
          <Text style={styles.noSkillsText}>No specific skills required</Text>
        </View>
      );
    }
    return (
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Skills Required</Text>
        <View style={styles.skillsContainer}>
          {shift.skills.map(skill => (
            <View key={skill} style={styles.skillChip}>
              <Text style={styles.skillChipText}>{skill}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderStatus = (): React.ReactElement | null => {
    if (shift.status === 'filled') {
      return (
        <View style={styles.statusBanner}>
          <Icon name="close-circle" size={18} color={COLORS.error} />
          <Text style={styles.statusText}>This shift has been filled</Text>
        </View>
      );
    }
    if (shift.status === 'cancelled') {
      return (
        <View style={styles.statusBanner}>
          <Icon name="warning" size={18} color={COLORS.warning} />
          <Text style={styles.statusText}>This shift has been cancelled</Text>
        </View>
      );
    }
    return null;
  };

  const renderActions = (): React.ReactElement => {
    const isDisabled = shift.status === 'filled' || shift.status === 'cancelled';
    return (
      <View style={styles.actions}>
        <TouchableOpacity
          style={[
            styles.messageButton,
            isDisabled && styles.buttonDisabled,
          ]}
          onPress={handleMessage}
          activeOpacity={0.7}
          disabled={isDisabled}
        >
          <Icon
            name="chatbubble-outline"
            size={20}
            color={isDisabled ? COLORS.disabledText : COLORS.primary}
          />
          <Text
            style={[
              styles.messageButtonText,
              isDisabled && styles.buttonTextDisabled,
            ]}
          >
            Message
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.applyButton,
            hasApplied && styles.appliedButton,
            isDisabled && styles.buttonDisabled,
          ]}
          onPress={handleApply}
          activeOpacity={0.7}
          disabled={isDisabled || isApplying}
        >
          {isApplying ? (
            <ActivityIndicator size="small" color={COLORS.textInverse} />
          ) : (
            <>
              <Icon
                name={hasApplied ? 'checkmark-circle' : 'paper-plane'}
                size={20}
                color={COLORS.textInverse}
              />
              <Text style={styles.applyButtonText}>
                {hasApplied ? 'Applied' : 'Apply Now'}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {renderHeader()}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderEmployerCard()}
        {renderShiftTitle()}
        {renderDateTime()}
        {renderLocation()}
        {renderDescription()}
        {renderSkills()}
        {renderStatus()}
        <View style={styles.bottomSpacer} />
      </ScrollView>
      <View style={styles.footer}>
        {renderActions()}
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
    paddingBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  headerRight: {
    width: 40,
  },
  employerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    marginTop: 20,
    ...Platform.select({
      ios: {
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 1,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  employerAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  employerAvatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.textInverse,
  },
  employerInfo: {
    marginLeft: 12,
    flex: 1,
  },
  employerName: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  employerRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  employerStars: {
    flexDirection: 'row',
    marginRight: 6,
  },
  employerRatingText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  titleSection: {
    marginTop: 20,
  },
  shiftTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: COLORS.textPrimary,
    lineHeight: 34,
  },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 8,
  },
  rateValue: {
    fontSize: 36,
    fontWeight: '800',
    color: COLORS.primary,
  },
  rateUnit: {
    fontSize: 18,
    fontWeight: '500',
    color: COLORS.textSecondary,
    marginLeft: 4,
  },
  infoRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  infoItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    ...Platform.select({
      ios: {
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 1,
        shadowRadius: 4,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  infoIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textTertiary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  locationSection: {
    marginTop: 20,
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    ...Platform.select({
      ios: {
        shadowColor: COLORS.cardShadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 1,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  locationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginLeft: 8,
    flex: 1,
  },
  distanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.chipBackground,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  distanceText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.primary,
    marginLeft: 4,
  },
  locationAddress: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
    lineHeight: 20,
  },
  mapPlaceholder: {
    height: 150,
    borderRadius: 12,
    backgroundColor: COLORS.mapPlaceholder,
    marginTop: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapPlaceholderText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.textTertiary,
    marginTop: 6,
  },
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  descriptionText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    lineHeight: 24,
  },
  noSkillsText: {
    fontSize: 14,
    color: COLORS.textTertiary,
    fontStyle: 'italic',
  },
  skillsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  skillChip: {
    backgroundColor: COLORS.chipBackground,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  skillChipText: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.chipText,
    textTransform: 'capitalize',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: 12,
    padding: 14,
    marginTop: 24,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginLeft: 8,
  },
  bottomSpacer: {
    height: 24,
  },
  footer: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 24,
    paddingVertical: 16,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  messageButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.surface,
  },
  messageButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.primary,
    marginLeft: 8,
  },
  applyButton: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  appliedButton: {
    backgroundColor: COLORS.success,
  },
  applyButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textInverse,
    marginLeft: 8,
  },
  buttonDisabled: {
    backgroundColor: COLORS.disabledBackground,
    borderColor: COLORS.disabledBackground,
  },
  buttonTextDisabled: {
    color: COLORS.disabledText,
  },
});

export default ShiftDetailScreen;
