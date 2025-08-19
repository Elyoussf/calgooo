import { useTheme } from '@/theme';
import { Pressable, Text, View } from 'react-native';

export default function Segmented({ options, value, onChange }: { options: string[]; value: string; onChange: (v: string) => void }) {
  const { colors, radius } = useTheme();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: colors.surfaceElev, borderRadius: radius.lg, overflow: 'hidden' }}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onChange(o)} style={{ paddingHorizontal: 12, paddingVertical: 8, backgroundColor: value === o ? colors.primary : 'transparent' }}>
          <Text style={{ color: value === o ? '#fff' : colors.text }}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}