import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { ChatHistoryItem } from '../api';
import { Dialog, IconButton, Loading, Notice } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { colors, ui } from '../ui/theme';

type Props = {
  items: ChatHistoryItem[];
  selectedId: string | null;
  loading: boolean;
  openingId: string | null;
  error: string | null;
  onClose: () => void;
  onRefresh: () => void;
  onSelect: (id: string) => void;
};

export default function ChatHistoryDialog({ items, selectedId, loading, openingId, error, onClose, onRefresh, onSelect }: Props) {
  return <Dialog title="历史对话" onClose={onClose}>
    <View style={styles.actions}>
      <Text style={[ui.muted, ui.fill]}>查看并继续之前的对话</Text>
      <IconButton label="刷新历史对话" icon="refresh" onPress={onRefresh} disabled={loading || openingId !== null} />
    </View>
    <Notice error={error} />
    {loading && <Loading label="正在加载历史对话…" />}
    {!loading && !error && items.length === 0 && <Text style={styles.empty}>暂无历史对话</Text>}
    {items.map(item => <TouchableOpacity key={item.id} accessibilityRole="button"
      accessibilityLabel={`打开对话：${item.title}`} accessibilityState={{ disabled: loading || openingId !== null, selected: selectedId === item.id }}
      disabled={loading || openingId !== null} onPress={() => onSelect(item.id)}
      style={[styles.row, selectedId === item.id && styles.selected]}>
      <Icon name="chat" size={19} />
      <Text numberOfLines={2} style={[ui.body, ui.fill]}>{item.title}</Text>
      {openingId === item.id ? <Loading label="打开中" /> : <Icon name="right" size={18} color={colors.muted} />}
    </TouchableOpacity>)}
  </Dialog>;
}

const styles = StyleSheet.create({
  actions: { ...ui.row, gap: 8 },
  row: { ...ui.row, gap: 10, padding: 12, minHeight: 54, borderRadius: 14, borderWidth: 1, borderColor: colors.line },
  selected: { backgroundColor: colors.tint, borderColor: colors.lightBlue },
  empty: { ...ui.muted, textAlign: 'center', paddingVertical: 24 },
});
