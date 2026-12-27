import React from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Brand, Icon, type IconName } from './Icon';
import { IconButton } from './Controls';
import { colors, ui, wideAt } from './theme';

const tabs = [
  { id: 'Chat', label: '对话', icon: 'chat' },
  { id: 'Debug', label: '调试', icon: 'code' },
  { id: 'Status', label: '状态', icon: 'status' },
  { id: 'Account', label: '账号', icon: 'account' },
] as const;

export type Tab = typeof tabs[number]['id'];

type Props = React.PropsWithChildren<{
  tab: Tab;
  busy: boolean;
  onChange: (tab: Tab) => void;
}>;

export default function Workspace({ tab, busy, onChange, children }: Props) {
  const wide = useWindowDimensions().width >= wideAt;
  const navigation = <View style={[styles.bar, wide ? styles.top : styles.bottom]}>
    <View style={styles.navigation}>
      {wide && <Brand />}
      <View style={[styles.tabs, wide && styles.tabsWide]}>
        {tabs.map(({ id, label, icon }) => {
          const selected = tab === id;
          const color = selected ? colors.blue : colors.muted;
          return <TouchableOpacity key={id} accessibilityRole="tab" accessibilityState={{ selected, disabled: busy }}
            disabled={busy} onPress={() => onChange(id)} style={[styles.tab, wide && styles.tabWide, selected && styles.selected]}>
            <Icon name={icon} size={wide ? 20 : 22} color={color} />
            <Text style={[styles.tabText, { color }, wide && styles.tabTextWide]}>{label}</Text>
          </TouchableOpacity>;
        })}
      </View>
    </View>
  </View>;
  return <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    {wide && navigation}
    {children}
    {!wide && navigation}
  </KeyboardAvoidingView>;
}

type HeaderProps = { title: string; icon: IconName; action: string; busy: boolean; onPress: () => void };

export function PageHeader({ title, icon, action, busy, onPress }: HeaderProps) {
  return <View style={ui.row}>
    <Text accessibilityRole="header" style={[ui.title, ui.fill]}>{title}</Text>
    <IconButton label={action} icon={icon} disabled={busy} onPress={onPress} />
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  bar: { backgroundColor: 'white', borderColor: colors.line },
  bottom: { borderTopWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  top: { borderBottomWidth: 1, paddingHorizontal: 32, paddingVertical: 14 },
  navigation: { ...ui.row, justifyContent: 'space-between', maxWidth: 1140, width: '100%', alignSelf: 'center' },
  tabs: { flexDirection: 'row', gap: 6, flex: 1 },
  tabsWide: { maxWidth: 464 },
  tab: { alignItems: 'center', justifyContent: 'center', minHeight: 54, flex: 1, gap: 3, borderRadius: 16 },
  tabWide: { flexDirection: 'row', minHeight: 44, gap: 8, borderRadius: 14 },
  selected: { backgroundColor: colors.tint },
  tabText: { fontSize: 12, fontWeight: '600' },
  tabTextWide: { fontSize: 15 },
});
