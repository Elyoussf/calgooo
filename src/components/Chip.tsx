import { useTheme } from '@/theme';
import { Text, View } from 'react-native';

export default function Chip({ label }: { label: string }) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={{ backgroundColor: colors.surfaceElev, paddingHorizontal: spacing(1.5), paddingVertical: spacing(0.75), borderRadius: radius.lg }}>
      <Text style={{ color: colors.text, fontSize: 14 }}>{label}</Text>
    </View>
  );
}