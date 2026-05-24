import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { COLORS } from '../../constants/colors';

interface RateInputProps {
    value: number;
    onChange: (rate: number) => void;
}

export const RateInput: React.FC<RateInputProps> = ({ value, onChange }) => {
    const [inputValue, setInputValue] = useState(value > 0 ? value.toString() : '');

    const handleChange = (text: string) => {
        const numericValue = parseFloat(text);
        setInputValue(text);
        if (!isNaN(numericValue)) onChange(numericValue);
    };

    return (
        <View style={styles.container}>
            <View style={styles.inputWrapper}>
                <Text style={styles.currencySymbol}>$</Text>
                <TextInput
                    style={styles.input}
                    value={inputValue}
                    onChangeText={handleChange}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    placeholderTextColor={COLORS.textLighter}
                />
                <Text style={styles.perHour}>/ hour</Text>
            </View>
            <Text style={styles.hint}>This is your minimum acceptable hourly rate</Text>
        </View>
    );
};

const styles = StyleSheet.create({
    container: { padding: 16, alignItems: 'center' },
    inputWrapper: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.background, borderRadius: 16, paddingHorizontal: 20, paddingVertical: 16, borderWidth: 1, borderColor: COLORS.border, marginBottom: 12 },
    currencySymbol: { fontSize: 24, fontWeight: 'bold', color: COLORS.primary, marginRight: 8 },
    input: { fontSize: 32, fontWeight: 'bold', color: COLORS.text, minWidth: 120, textAlign: 'center' },
    perHour: { fontSize: 16, color: COLORS.textLight, marginLeft: 8 },
    hint: { fontSize: 12, color: COLORS.textLight, textAlign: 'center' },
});
