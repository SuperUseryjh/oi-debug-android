import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { JsonValue } from '../api';
import { colors, ui } from './theme';

export function Meter({ label, value, color = colors.blue }: { label: string; value?: JsonValue; color?: string }) {
  const raw = typeof value === 'number' || typeof value === 'string' ? String(value).trim() : '';
  const percent = raw ? Number(raw.replace(/%$/, '')) : NaN;
  const known = Number.isFinite(percent);
  return <View style={styles.group}>
    <View style={ui.row}>
      <Text style={[ui.muted, ui.fill]}>{label}</Text>
      <Text style={ui.label}>{known && !raw.endsWith('%') ? `${raw}%` : raw || '暂无数据'}</Text>
    </View>
    {known && <View style={styles.track}>
      <View style={[styles.track, { backgroundColor: color, width: `${Math.max(0, Math.min(100, percent))}%` }]} />
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 9 },
  track: { height: 7, backgroundColor: colors.tint, borderRadius: 4 },
});
