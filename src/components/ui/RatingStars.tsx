import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { colors, palette, spacing, typography } from '../../constants/theme';

interface RatingStarsProps {
  value: number;
  onChange?: (stars: number) => void;
  disabled?: boolean;
  label?: string;
}

/** 1–5 star rating; 44px targets, labelled "3 of 5 stars" for screen readers. */
export const RatingStars: React.FC<RatingStarsProps> = ({
  value,
  onChange,
  disabled = false,
  label = 'Rating do',
}) => (
  <View style={styles.row} accessibilityLabel={label}>
    {[1, 2, 3, 4, 5].map(star => {
      const filled = value >= star;
      const icon = (
        <Ionicons
          name={filled ? 'star' : 'star-outline'}
          size={26}
          color={filled ? palette.accent[600] : colors.textTertiary}
        />
      );
      if (!onChange) {
        return (
          <View key={star} style={styles.starStatic} accessibilityLabel={`${star} of 5 stars`}>
            {icon}
          </View>
        );
      }
      return (
        <Pressable
          key={star}
          accessibilityRole="radio"
          accessibilityState={{ selected: value === star, disabled }}
          accessibilityLabel={`${star} of 5 stars`}
          disabled={disabled}
          onPress={() => onChange(star)}
          style={styles.starButton}>
          {icon}
        </Pressable>
      );
    })}
    {value > 0 ? <Text style={styles.valueText}>{value}/5</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
  starButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starStatic: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center' },
  valueText: { ...typography.body, fontWeight: '600', color: colors.textPrimary, marginLeft: spacing[2] },
});
