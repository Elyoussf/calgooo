import { useTheme } from '@/theme';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function TopInset() {
  const ins = useSafeAreaInsets();
  const { colors } = useTheme();
  return <View style={{ height: ins.top, backgroundColor: colors.bg }} />;
}