// app/index.tsx
import { Redirect } from 'expo-router';

export default function Index() {
  // Always show onboarding first (for now).
  return <Redirect href="/onboarding" />;
}
