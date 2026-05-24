import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';

const COMMON_SKILLS = [
    'Barista', 'Customer Service', 'Cash Handling', 'Espresso',
    'Kitchen Prep', 'Cleaning', 'Delivery', 'Biking',
    'Food Safety', 'POS System', 'Bartending', 'Hosting',
    'Dishwashing', 'Stocking', 'Cashier', 'Management',
];

interface SkillsManagerProps {
    skills: string[];
    onSkillsChange: (skills: string[]) => void;
}

export const SkillsManager: React.FC<SkillsManagerProps> = ({ skills, onSkillsChange }) => {
    const [newSkill, setNewSkill] = useState('');

    const addSkill = () => {
        if (newSkill.trim() && !skills.includes(newSkill.trim())) {
            onSkillsChange([...skills, newSkill.trim()]);
            setNewSkill('');
        }
    };

    const removeSkill = (skill: string) => {
        onSkillsChange(skills.filter(s => s !== skill));
    };

    const toggleCommonSkill = (skill: string) => {
        if (skills.includes(skill)) {
            onSkillsChange(skills.filter(s => s !== skill));
        } else {
            onSkillsChange([...skills, skill]);
        }
    };

    return (
        <View style={styles.container}>
            <View style={styles.inputContainer}>
                <TextInput style={styles.input} placeholder="Add a skill..." value={newSkill} onChangeText={setNewSkill} onSubmitEditing={addSkill} />
                <TouchableOpacity style={styles.addButton} onPress={addSkill}>
                    <Ionicons name="add" size={24} color={COLORS.primary} />
                </TouchableOpacity>
            </View>
            {skills.length > 0 && (
                <View style={styles.skillsList}>
                    {skills.map((skill, index) => (
                        <View key={index} style={styles.skillChip}>
                            <Text style={styles.skillText}>{skill}</Text>
                            <TouchableOpacity onPress={() => removeSkill(skill)}>
                                <Ionicons name="close-circle" size={18} color={COLORS.error} />
                            </TouchableOpacity>
                        </View>
                    ))}
                </View>
            )}
            <Text style={styles.sectionTitle}>Common Skills</Text>
            <View style={styles.commonSkillsList}>
                {COMMON_SKILLS.map((skill, index) => (
                    <TouchableOpacity
                        key={index}
                        style={[styles.commonSkillChip, skills.includes(skill) && styles.commonSkillChipActive]}
                        onPress={() => toggleCommonSkill(skill)}
                    >
                        <Text style={[styles.commonSkillText, skills.includes(skill) && styles.commonSkillTextActive]}>{skill}</Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { padding: 16 },
    inputContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
    input: { flex: 1, backgroundColor: COLORS.background, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, borderWidth: 1, borderColor: COLORS.border },
    addButton: { marginLeft: 12, padding: 8 },
    skillsList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
    skillChip: { flexDirection: 'row', alignItems: 'center', backgroundColor: `${COLORS.primary}10`, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, gap: 8 },
    skillText: { color: COLORS.primary, fontSize: 14, fontWeight: '500' },
    sectionTitle: { fontSize: 14, fontWeight: '600', color: COLORS.textLight, marginBottom: 12 },
    commonSkillsList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    commonSkillChip: { backgroundColor: COLORS.background, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border },
    commonSkillChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    commonSkillText: { fontSize: 13, color: COLORS.text },
    commonSkillTextActive: { color: '#FFFFFF' },
});
