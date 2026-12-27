import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { Companion } from '../ui/Companion';
import { IconButton, ModelPicker, Notice, type ModelSelection } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { colors, ui } from '../ui/theme';
import type { ChatHistoryItem } from '../api';
import ChatHistoryDialog from './ChatHistoryDialog';

export type Message = { role: 'user' | 'assistant'; content: string; reasoning?: string; status?: string; errorMessage?: string; hasAttachments?: boolean };

type Props = {
  model: ModelSelection;
  messages: Message[];
  conversationId: string | null;
  historyGenerating: boolean;
  limitReached: boolean;
  history: {
    visible: boolean;
    items: ChatHistoryItem[];
    loading: boolean;
    openingId: string | null;
    error: string | null;
    onOpen: () => void;
    onClose: () => void;
    onRefresh: () => void;
    onSelect: (id: string) => void;
  };
  draft: string;
  onDraft: (value: string) => void;
  streaming: boolean;
  streamStatus: string;
  busy: boolean;
  error: string | null;
  onRetry: () => void;
  onNew: () => void;
  onSend: () => void;
  onStop: () => void;
};

const suggestions = [
  { icon: 'idea', label: '解题思路', prompt: '请帮我梳理这道题的解题思路：\n' },
  { icon: 'code', label: '边界条件', prompt: '请帮我找出以下代码可能遗漏的边界条件：\n' },
  { icon: 'chart', label: '复杂度', prompt: '请分析以下代码的时间和空间复杂度：\n' },
] as const;

const Bubble = React.memo(function Bubble({ message }: { message: Message }) {
  const user = message.role === 'user';
  const [reasoningOpen, setReasoningOpen] = useState(false);
  return <View style={[styles.bubble, user ? styles.user : styles.assistant]}>
    {!user && <View style={styles.role}>
      <Icon name="code" size={17} /><Text style={ui.link}>OI Debug</Text>
    </View>}
    {!!message.reasoning && <>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: reasoningOpen }} onPress={() => setReasoningOpen(value => !value)}>
        <Text style={user ? styles.userText : ui.link}>{reasoningOpen ? '收起思考过程' : '查看思考过程'}</Text>
      </TouchableOpacity>
      {reasoningOpen && <Text selectable style={[ui.body, user && styles.userText]}>{message.reasoning}</Text>}
    </>}
    {!!message.content && <Text selectable style={[ui.body, user && styles.userText]}>{message.content}</Text>}
    {message.hasAttachments && <Text style={[ui.muted, user && styles.userText]}>此消息含附件，请前往官方网站查看。</Text>}
    {message.status === 'failed' && <Text style={styles.messageError}>{message.errorMessage || '生成失败。'}</Text>}
  </View>;
});

export default function ChatScreen({ model, messages, conversationId, historyGenerating, limitReached, history, draft, onDraft, streaming, streamStatus, busy, error, onRetry, onNew, onSend, onStop }: Props) {
  const { width, height } = useWindowDimensions();
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const field = useRef<React.ComponentRef<typeof TextInput>>(null);
  const follow = useRef(true);
  const [focused, setFocused] = useState(false);
  useEffect(() => { follow.current = true; }, [conversationId]);
  const disabled = busy || historyGenerating || limitReached || !model.selectedId || !draft.trim();
  const scrollToLatest = () => {
    if (follow.current && messages.length) list.current?.scrollToEnd({ animated: false });
  };

  return <View style={styles.chat}>
    <View style={styles.toolbar}>
      <View style={styles.picker}>
        <ModelPicker {...model} disabled={busy || streaming} loading={busy} resetChat={messages.length > 0} />
      </View>
      <IconButton label="历史对话" icon="history" disabled={busy || streaming} onPress={history.onOpen} />
      <IconButton label="新建对话" icon="newChat" disabled={busy || streaming} onPress={onNew} />
    </View>
    <ScrollView ref={list} style={ui.fill} contentContainerStyle={styles.messages} keyboardShouldPersistTaps="handled"
      onLayout={scrollToLatest} onContentSizeChange={scrollToLatest} scrollEventThrottle={48}
      onScroll={({ nativeEvent: { contentOffset, layoutMeasurement, contentSize } }) => {
        // Let readers scroll back without being pulled down by each streamed token.
        follow.current = contentOffset.y + layoutMeasurement.height >= contentSize.height - 64;
      }}>
      {!messages.length && <View style={styles.empty}>
        <Companion width={Math.min(width * 0.62, height * 0.33, 290)} />
        <Text accessibilityRole="header" style={ui.title}>今天想讨论哪道题？</Text>
        <Text style={ui.muted}>发来题目或代码，我们一起分析。</Text>
        {!draft && <View style={styles.suggestions}>
          {suggestions.map(({ icon, label, prompt }) => <TouchableOpacity key={label} accessibilityRole="button"
            style={styles.suggestion} onPress={() => { onDraft(prompt); field.current?.focus(); }}>
            <Icon name={icon} size={17} /><Text style={styles.promptLabel}>{label}</Text>
          </TouchableOpacity>)}
        </View>}
      </View>}
      {messages.map((message, index) => message.content || message.reasoning || message.hasAttachments || message.status === 'failed' ? <Bubble key={`${conversationId ?? 'new'}:${index}`} message={message} /> : null)}
      {historyGenerating && <Text style={ui.muted}>此对话仍在生成，请稍后重新打开历史记录以刷新状态。</Text>}
      {limitReached && <Text style={ui.muted}>此对话已达到消息上限，请新建对话。</Text>}
      {!!streamStatus && <View style={ui.row}>
        {streaming && <ActivityIndicator color={colors.blue} />}<Text style={[ui.muted, ui.fill]}>{streamStatus}</Text>
      </View>}
    </ScrollView>
    <View style={styles.footer}>
      <Notice error={error} retry={onRetry} />
      <View style={[styles.composer, focused && styles.focused]}>
        <TextInput ref={field} accessibilityLabel="消息" value={draft} onChangeText={onDraft} editable={!busy}
          placeholder="输入问题或粘贴代码…" placeholderTextColor={colors.hint} style={styles.field}
          multiline autoCapitalize="none" autoCorrect={false} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} />
        {streaming ? <TouchableOpacity accessibilityRole="button" accessibilityLabel="停止接收" onPress={onStop} style={styles.send}>
          <View style={styles.stop} />
        </TouchableOpacity> : <TouchableOpacity accessibilityRole="button" accessibilityLabel="发送" accessibilityState={{ disabled }}
          disabled={disabled} onPress={() => { follow.current = true; onSend(); }} style={[styles.send, disabled && styles.disabled]}>
          {busy ? <ActivityIndicator color={colors.blue} /> : <Icon name="up" size={24} color={disabled ? colors.blue : 'white'} />}
        </TouchableOpacity>}
      </View>
    </View>
    {history.visible && <ChatHistoryDialog items={history.items} selectedId={conversationId} loading={history.loading}
      openingId={history.openingId} error={history.error} onClose={history.onClose} onRefresh={history.onRefresh} onSelect={history.onSelect} />}
  </View>;
}

const styles = StyleSheet.create({
  chat: { flex: 1, width: '100%', alignSelf: 'center', maxWidth: 900 },
  toolbar: { ...ui.row, justifyContent: 'space-between', padding: 16, paddingBottom: 8 },
  picker: { flex: 1, maxWidth: 280 },
  messages: { flexGrow: 1, paddingHorizontal: 16, paddingVertical: 16, gap: 16 },
  empty: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 6, paddingBottom: 16 },
  suggestions: { ...ui.wrap, justifyContent: 'center', marginTop: 16, gap: 7 },
  suggestion: { ...ui.row, gap: 5, paddingHorizontal: 10, minHeight: 44, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: 'white' },
  promptLabel: { color: colors.text, fontSize: 13, fontWeight: '500' },
  bubble: { maxWidth: '94%', paddingHorizontal: 16, paddingVertical: 13, borderRadius: 18, gap: 8 },
  assistant: { alignSelf: 'flex-start', borderTopLeftRadius: 5, backgroundColor: 'white', borderWidth: 1, borderColor: colors.line },
  role: { ...ui.row, gap: 6 },
  user: { alignSelf: 'flex-end', borderTopRightRadius: 5, backgroundColor: colors.blue },
  userText: { color: 'white' },
  messageError: { ...ui.body, color: colors.red },
  footer: { padding: 14, gap: 10 },
  composer: { ...ui.row, alignItems: 'flex-end', padding: 9, paddingLeft: 16, backgroundColor: 'white', borderWidth: 1, borderColor: colors.border, borderRadius: 22, boxShadow: '0 5px 18px rgba(36, 55, 120, .06)' },
  focused: { borderColor: colors.blue },
  field: { ...ui.fill, minHeight: 44, maxHeight: 150, fontSize: 16, color: colors.ink, lineHeight: 24, paddingVertical: 10, outlineWidth: 0 },
  send: { alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 15, backgroundColor: colors.blue },
  disabled: { backgroundColor: colors.tint },
  stop: { height: 15, width: 15, borderRadius: 3, backgroundColor: 'white' },
});
