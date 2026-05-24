import React, { useState } from 'react';
import {
    View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS } from '../../constants/colors';

const SKILLS_LIST = ['Barista', 'Customer Service', 'Cash Handling', 'Kitchen Prep', 'Cleaning', 'Delivery', 'Bartending', 'Hosting', 'Dishwashing'];

export default function CreateShiftScreen({ navigation }: any) {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [hourlyRate, setHourlyRate] = useState('');
    const [spotsAvailable, setSpotsAvailable] = useState('1');
    const [selectedSkills, setSelectedSkills] = useState<string[]>([]);

    const toggleSkill = (skill: string) => {
        if (selectedSkills.includes(skill)) {
            setSelectedSkills(selectedSkills.filter(s => s !== skill));
        } else {
            setSelectedSkills([...selectedSkills, skill]);
        }
    };

    const handleCreate = async () => {
        if (!title || !hourlyRate || selectedSkills.length === 0) {
            Alert.alert('Error', 'Please fill all required fields');
            return;
        }
        Alert.alert('Success', 'Shift created successfully', [
            { text: 'OK', onPress: () => navigation.goBack() }
        ]);
    };

    return (
        <SafeAreaView style={styles.container}>
            <ScrollView showsVerticalScrollIndicator={false}>
                <View style={styles.header}>
                    <Text style={styles.title}>Post a New Shift</Text>
                    <Text style={styles.subtitle}>Find qualified workers quickly</Text>
                </View>

                <View style={styles.section}>
                    <Text style={styles.label}>Shift Title *</Text>
                    <TextInput style={styles.input} placeholder="e.g., Morning Barista Needed" value={title} onChangeText={setTitle} />
                </View>

                <View style={styles.section}>
                    <Text style={styles.label}>Description</Text>
                    <TextInput style={[styles.input, styles.textArea]} placeholder="Describe the shift responsibilities..." value={description} onChangeText={setDescription} multiline numberOfLines={4} />
                </View>

                <View style={styles.section}>
                    <Text style={styles.label}>Hourly Rate ($) *</Text>
                    <TextInput style={styles.input} placeholder="22.50" value={hourlyRate} onChangeText={setHourlyRate} keyboardType="decimal-pad" />
                </View>

                <View style={styles.section}>
                    <Text style={styles.label}>Spots Available</Text>
                    <TextInput style={styles.input} placeholder="1" value={spotsAvailable} onChangeText={setSpotsAvailable} keyboardType="number-pad" />
                </View>

                <View style={styles.section}>
                    <Text style={styles.label}>Skills Required *</Text>
                    <View style={styles.skillsGrid}>
                        {SKILLS_LIST.map(skill => (
                            <TouchableOpacity key={skill} style={[styles.skillChip, selectedSkills.includes(skill) && styles.skillChipSelected]} onPress={() => toggleSkill(skill)}>
                                <Text style={[styles.skillText, selectedSkills.includes(skill) && styles.skillTextSelected]}>{skill}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                <TouchableOpacity style={styles.submitButton} onPress={handleCreate}>
                    <Text style={styles.submitText}>Post Shift</Text>
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    header: { padding: 20, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    title: { fontSize: 24, fontWeight: 'bold', color: COLORS.text },
    subtitle: { fontSize: 14, color: COLORS.textLight, marginTop: 4 },
    section: { backgroundColor: COLORS.surface, padding: 16, marginTop: 12 },
    label: { fontSize: 14, fontWeight: '600', color: COLORS.text, marginBottom: 8 },
    input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 12, fontSize: 16, backgroundColor: COLORS.background },
    textArea: { height: 100, textAlignVertical: 'top' },
    skillsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
    skillChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border },
    skillChipSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    skillText: { fontSize: 13, color: COLORS.text },
    skillTextSelected: { color: '#FFFFFF' },
    submitButton: { backgroundColor: COLORS.primary, margin: 20, padding: 16, borderRadius: 12, alignItems: 'center' },
    submitText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
