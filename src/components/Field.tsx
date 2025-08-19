import { useTheme } from '@/theme';
import { Text, TextInput, View } from 'react-native';

type Props = {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  keyboardType?: any;
  placeholder?: string;
};

export default function Field({ label, value, onChangeText, keyboardType, placeholder }: Props) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View accessibilityRole="text" style={{ gap: 6 }}>
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        style={{
          backgroundColor: colors.surfaceElev,
          color: colors.text,
          borderRadius: radius.md,
          paddingHorizontal: spacing(2),
          paddingVertical: spacing(1.25),
          borderWidth: 1,
          borderColor: colors.border,
        }}
      />
    </View>
  );
}