import { useTheme } from '@/theme';
import { TextInput, View } from 'react-native';

export default function SearchBar({ value, onChangeText, placeholder = 'Search' }: { value: string; onChangeText: (t: string) => void; placeholder?: string }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={{ backgroundColor: colors.surfaceElev, borderRadius: radius.lg, paddingHorizontal: spacing(2), paddingVertical: spacing(1), borderWidth: 1, borderColor: colors.border }}>
      <TextInput
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        value={value}
        onChangeText={onChangeText}
        style={{ color: colors.text }}
      />
    </View>
  );
}