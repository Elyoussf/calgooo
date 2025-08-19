import { useTheme } from '@/theme';
import { Text, View } from 'react-native';

export default function Badge({ label, tone = 'info' }: { label: string; tone?: 'info'|'success'|'danger' }) {
  const { colors, radius, spacing } = useTheme();
  const bg = tone === 'success' ? colors.success : tone === 'danger' ? colors.danger : colors.primary;
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.sm, paddingHorizontal: spacing(1), paddingVertical: 4 }}>
      <Text style={{ color: '#fff', fontWeight: '600', fontSize: 12 }}>{label}</Text>
    </View>
  );
}