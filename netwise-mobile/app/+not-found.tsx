import { Link } from 'expo-router';
import { Text, View } from 'react-native';

import { colors } from '@/theme/tokens';

export default function NotFoundScreen() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, backgroundColor: colors.background }}>
      <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700' }}>This screen is unavailable.</Text>
      <Link href="/" style={{ color: colors.emerald, fontWeight: '700' }}>Return to NetWise</Link>
    </View>
  );
}
