import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context';

export default function Screen({ children }: React.PropsWithChildren) {
  return <SafeAreaProvider initialMetrics={initialWindowMetrics} style={{ backgroundColor: '#fff' }}>
    <StatusBar barStyle="dark-content" />
    <SafeAreaView style={{ flex: 1 }}>{children}</SafeAreaView>
  </SafeAreaProvider>;
}
