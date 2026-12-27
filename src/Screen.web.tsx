import React from 'react';
import { View } from 'react-native';

export default function Screen({ children }: React.PropsWithChildren) {
  return <View style={{ flex: 1 }}>{children}</View>;
}
