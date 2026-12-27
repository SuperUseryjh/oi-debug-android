import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, ui } from './theme';

const paths = {
  code: 'M7 6.8 1.8 12 7 17.2M17 6.8l5.2 5.2-5.2 5.2M14.1 4l-4.2 16',
  chat: 'M21 11.5c0 5-4 8.5-9 8.5-1.6 0-3.2-.3-4.4-.9L3 20.5l1.3-4.4A8 8 0 0 1 3 11.5C3 6.6 7 3 12 3s9 3.6 9 8.5ZM8 10h8M8 14h5',
  status: 'M2 12h4.5L10 3l4.2 18 3.3-9H22',
  account: 'M16.3 7.3a4.3 4.3 0 1 1-8.6 0 4.3 4.3 0 1 1 8.6 0ZM4 21a8 6.5 0 0 1 16 0Z',
  model: 'M12 2 2.8 7v10l9.2 5 9.2-5V7ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  check: 'M4.5 12.5 10 18 20 6.5',
  close: 'M6 6l12 12M6 18 18 6',
  down: 'M6 9l6 6 6-6',
  right: 'M4 12h16M13 5l7 7-7 7',
  up: 'M12 20V4M5 11l7-7 7 7',
  external: 'M5 19 19 5M6 5h13v13',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4.6 2.55c-1 .65-1.6 1-1.6 2.45M12 17.5v.1',
  shield: 'M12 2C9 4 6 5 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5c-2 0-5-1-8-3ZM8.5 11.5l2.5 2.6 4.8-5',
  newChat: 'M12 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6M17 4l3 3M9 12l9.5-9.5a1.4 1.4 0 0 1 2 0l1 1a1.4 1.4 0 0 1 0 2L12 15l-4 1Z',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3.5 2',
  refresh: 'M20.5 10A8.7 8.7 0 0 0 6 5.7L3.5 8M3.5 3v5H9M3.5 14a8.7 8.7 0 0 0 14.5 4.3l2.5-2.3m0 5v-5H15',
  logout: 'M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5M10 12h11M16 7l5 5-5 5',
  idea: 'M9 17c0-3-4-3.5-4-8a7 7 0 1 1 14 0c0 4.5-4 5-4 8ZM10 21h4',
  chart: 'M4 4v16h16M8 15l4-5 3 2 5-7',
  image: 'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3ZM3 17l5-5 5 5 3-3 5 5M17 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4M17 3v4M3 10h18',
};

export type IconName = keyof typeof paths;

export function Icon({ name, size = 20, color = colors.blue }: { name: IconName; size?: number; color?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
    <Path d={paths[name]} stroke={color} fill="none" strokeWidth={name === 'code' || name === 'check' ? 2.3 : 1.9}
      strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}

export function Brand() {
  return <View style={ui.row}>
    <View style={styles.logo}><Icon name="code" size={26} color="white" /></View>
    <Text style={styles.name}>OI Debug</Text>
  </View>;
}

const styles = StyleSheet.create({
  logo: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.blue },
  name: { fontSize: 22, fontWeight: '800', color: colors.ink, letterSpacing: -0.65 },
});
