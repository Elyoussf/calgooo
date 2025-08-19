import { useTheme } from '@/theme';
import { Text, View } from 'react-native';
import Button from './Button';

export default function EmptyState({ title, subtitle, cta }: { title: string; subtitle?: string; cta?: { label: string; href: string } }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: spacing(4), gap: spacing(1) }}>
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>{title}</Text>
      {!!subtitle && <Text style={{ color: colors.muted }}>{subtitle}</Text>}
      {!!cta && <Button label={cta.label} href={cta.href} />}
    </View>
  );
}