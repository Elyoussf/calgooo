import { useTheme } from '@/theme';
import { Text, View } from 'react-native';

export default function TopBar({ title, subtitle }: { title: string; subtitle?: string }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ marginBottom: spacing(2) }}>
      <Text style={{ color: colors.text, fontSize: 28, fontWeight: '800' }}>{title}</Text>
      {!!subtitle && <Text style={{ color: colors.muted }}>{subtitle}</Text>}
    </View>
  );
}