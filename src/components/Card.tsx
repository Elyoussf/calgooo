import { useTheme } from '@/theme';
import { Text, View } from 'react-native';

type Props = { title?: string; subtitle?: string; children?: React.ReactNode };

export default function Card({ title, subtitle, children }: Props) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing(2), marginBottom: spacing(2), borderWidth: 1, borderColor: colors.border }}>
      {!!title && <Text style={{ color: colors.text, fontWeight: '700', fontSize: 18 }}>{title}</Text>}
      {!!subtitle && <Text style={{ color: colors.muted, marginTop: 2 }}>{subtitle}</Text>}
      <View style={{ marginTop: spacing(1) }}>{children}</View>
    </View>
  );
}