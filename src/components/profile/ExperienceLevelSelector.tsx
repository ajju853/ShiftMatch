import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS } from '../../constants/colors';

export type ExperienceLevel = 'entry' | 'intermediate' | 'advanced' | 'expert';

interface ExperienceLevelSelectorProps {
    value: ExperienceLevel | null;
    onChange: (level: ExperienceLevel) => void;
}

const LEVELS: { value: ExperienceLevel; label: string; years: string }[] = [
    { value: 'entry', label: 'Entry Level', years: '0-1 years' },
    { value: 'intermediate', label: 'Intermediate', years: '1-3 years' },
    { value: 'advanced', label: 'Advanced', years: '3-5 years' },
    { value: 'expert', label: 'Expert', years: '5+ years' },
];

export const ExperienceLevelSelector: React.FC<ExperienceLevelSelectorProps> = ({ value, onChange }) => {
    return (
        <View style={styles.container}>
            {LEVELS.map((level) => (
                <TouchableOpacity
                    key={level.value}
                    style={[styles.levelCard, value === level.value && styles.levelCardActive]}
                    onPress={() => onChange(level.value)}
                >
                    <Text style={[styles.levelLabel, value === level.value && styles.levelLabelActive]}>{level.label}</Text>
                    <Text style={[styles.levelYears, value === level.value && styles.levelYearsActive]}>{level.years}</Text>
                </TouchableOpacity>
            ))}
        </View>
    );
};

const styles = StyleSheet.create({
    container: { padding: 16, gap: 12 },
    levelCard: { padding: 16, backgroundColor: COLORS.background, borderRadius: 12, borderWidth: 1, borderColor: COLORS.border },
    levelCardActive: { backgroundColor: `${COLORS.primary}10`, borderColor: COLORS.primary },
    levelLabel: { fontSize: 16, fontWeight: '600', color: COLORS.text, marginBottom: 4 },
    levelLabelActive: { color: COLORS.primary },
    levelYears: { fontSize: 13, color: COLORS.textLight },
    levelYearsActive: { color: COLORS.primary },
});
