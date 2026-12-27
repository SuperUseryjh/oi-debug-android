import React, { useState } from 'react';
import {
  ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import type { ModelOption } from '../api';
import { Icon, type IconName } from './Icon';
import { colors, ui } from './theme';

type Action = { label: string; onPress: () => void; disabled?: boolean };

export function Button({ label, onPress, disabled, icon, tone = 'primary' }: Action & {
  icon?: IconName; tone?: 'primary' | 'secondary' | 'danger';
}) {
  const color = tone === 'danger' ? colors.red : tone === 'secondary' ? colors.blue : 'white';
  return <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={[styles.button, styles[tone], disabled && styles.disabled]}>
    <Text style={[ui.label, { color }]}>{label}</Text>
    {icon && <Icon name={icon} color={color} size={19} />}
  </TouchableOpacity>;
}

export function IconButton({ label, onPress, disabled, icon }: Action & { icon: IconName }) {
  return <TouchableOpacity accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }}
    disabled={disabled} onPress={onPress} style={[styles.iconButton, disabled && styles.disabled]}>
    <Icon name={icon} size={21} />
  </TouchableOpacity>;
}

export function Check({ checked, label, onPress, disabled, chip = false }: Action & { checked: boolean; chip?: boolean }) {
  return <TouchableOpacity accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked, disabled }}
    disabled={disabled} onPress={onPress} style={[styles.checkRow, chip && styles.chip, chip && checked && styles.selected]}>
    <View style={[styles.box, checked && styles.checked]}>{checked && <Icon name="check" size={16} color="white" />}</View>
    <Text style={[styles.checkText, chip && checked && ui.link]}>{label}</Text>
  </TouchableOpacity>;
}

export function Loading({ label = '正在加载…' }: { label?: string }) {
  return <View style={styles.loading}>
    <ActivityIndicator color={colors.blue} /><Text style={ui.muted}>{label}</Text>
  </View>;
}

export function Notice({ error, retry }: { error: string | null; retry?: () => void }) {
  if (!error) return null;
  return <View style={styles.notice}>
    <Text accessibilityRole="alert" selectable style={styles.error}>{error}</Text>
    {retry && <TouchableOpacity accessibilityRole="button" style={styles.retry} onPress={retry}>
      <Text style={[ui.label, { color: colors.red }]}>重试</Text>
    </TouchableOpacity>}
  </View>;
}

export function Dialog({ title, onClose, children }: React.PropsWithChildren<{ title: string; onClose: () => void }>) {
  return <Modal transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.overlay}>
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={styles.dialog} accessibilityViewIsModal>
        <View style={styles.dialogTitle}>
          <Text accessibilityRole="header" style={[ui.heading, ui.fill]}>{title}</Text>
          <IconButton label="关闭" icon="close" onPress={onClose} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.dialogBody}>{children}</ScrollView>
      </View>
    </View>
  </Modal>;
}

export type ModelSelection = {
  models: ModelOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
};

export function ModelPicker({ models, selectedId, onSelect, disabled, loading, resetChat }: ModelSelection & {
  disabled: boolean; loading: boolean; resetChat?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const label = models.find(item => item.id === selectedId)?.label ?? (loading ? '加载模型…' : '暂无可用模型');
  const locked = disabled || !models.length;
  return <>
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={`选择模型：${label}`}
      accessibilityState={{ disabled: locked, expanded: open }} disabled={locked}
      style={styles.picker} onPress={() => setOpen(true)}>
      <Icon name="model" />
      <Text numberOfLines={1} style={[ui.label, ui.fill]}>{label}</Text>
      <Icon name="down" size={17} color={colors.muted} />
    </TouchableOpacity>
    {open && <Dialog title="选择模型" onClose={() => setOpen(false)}>
      {resetChat && <Text style={ui.muted}>切换模型会开启新对话，当前消息将被清空。</Text>}
      {models.map(item => {
        const selected = item.id === selectedId;
        return <TouchableOpacity key={item.id} accessibilityRole="radio" accessibilityState={{ checked: selected }}
          disabled={locked} onPress={() => { setOpen(false); onSelect(item.id); }}
          style={[styles.option, selected && styles.selected]}>
          <Text style={[ui.body, ui.fill, selected && ui.link]}>{item.label}</Text>
          {selected && <Icon name="check" />}
        </TouchableOpacity>;
      })}
    </Dialog>}
  </>;
}

const styles = StyleSheet.create({
  button: { ...ui.row, justifyContent: 'center', minHeight: 50, padding: 12, borderRadius: 14 },
  primary: { backgroundColor: colors.blue },
  secondary: { backgroundColor: colors.tint },
  danger: { backgroundColor: colors.blush },
  disabled: { opacity: 0.55 },
  iconButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' },
  checkRow: { ...ui.row, minHeight: 44, paddingVertical: 6, flexShrink: 1 },
  box: { width: 20, height: 20, borderRadius: 6, backgroundColor: 'white', borderWidth: 1.5, borderColor: '#ACB7D0', alignItems: 'center', justifyContent: 'center' },
  checked: { backgroundColor: colors.blue, borderColor: colors.blue },
  checkText: { ...ui.body, fontSize: 14, flexShrink: 1 },
  chip: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 12, maxWidth: '100%' },
  loading: { ...ui.row, justifyContent: 'center', paddingVertical: 10 },
  notice: { ...ui.row, backgroundColor: colors.blush, paddingHorizontal: 14, borderRadius: 14 },
  error: { ...ui.muted, color: colors.red, flex: 1, paddingVertical: 12 },
  retry: { paddingVertical: 12, paddingHorizontal: 4 },
  overlay: { flex: 1, backgroundColor: 'rgba(18, 29, 65, 0.38)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  dialog: { width: '100%', maxWidth: 460, maxHeight: '80%', borderRadius: 24, backgroundColor: 'white', paddingBottom: 8 },
  dialogTitle: { ...ui.row, padding: 16, paddingLeft: 22 },
  dialogBody: { paddingHorizontal: 18, paddingBottom: 14, gap: 10 },
  picker: { ...ui.row, paddingHorizontal: 14, minHeight: 46, backgroundColor: 'white', borderWidth: 1, borderColor: colors.line, borderRadius: 14 },
  option: { ...ui.row, borderRadius: 12, padding: 12, borderWidth: 1, borderColor: 'transparent' },
  selected: { backgroundColor: colors.tint, borderColor: colors.lightBlue },
});
