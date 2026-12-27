import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import type { ModelOption } from '../api';
import type { JsonObject } from '../data';
import { Button, Check, Loading, ModelPicker, Notice, type ModelSelection } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { PageHeader } from '../ui/Workspace';
import { colors, mono, ui, wideAt } from '../ui/theme';

type ProgressProps = {
  recordId: string;
  progress: JsonObject | null;
  error: string | null;
  onRetry: () => void;
};

function Progress({ recordId, progress, error, onRetry }: ProgressProps) {
  const complete = progress?.record_type === 1;
  const failed = progress?.record_type === 2;
  return <View style={ui.card}>
    <View style={ui.row}>
      {!complete && !failed && !error && <ActivityIndicator color={colors.blue} />}
      <Text style={[ui.heading, ui.fill]}>{complete ? '调试完成' : failed ? '调试失败' : error ? '无法加载进度' : '调试进行中'}</Text>
    </View>
    <Text selectable style={ui.muted}>记录编号：{recordId}</Text>
    {typeof progress?.queue_ahead === 'number' && <Text style={ui.body}>前方排队人数：{progress.queue_ahead}</Text>}
    {typeof progress?.content === 'string' && !!progress.content && <Text selectable style={ui.body}>{progress.content}</Text>}
    {typeof progress?.error_message === 'string' && <Notice error={progress.error_message} />}
    <Notice error={error} retry={onRetry} />
  </View>;
}

type InputProps = { label: string; placeholder: string; value: string; onChange: (value: string) => void; code?: boolean };

function Editor({ label, placeholder, value, onChange, code }: InputProps) {
  const [focused, setFocused] = useState(false);
  return <View style={styles.group}>
    <View style={ui.row}>
      {code && <Icon name="code" />}<Text style={ui.label}>{label}</Text>
    </View>
    <TextInput accessibilityLabel={label} style={[styles.input, code && styles.code, focused && styles.focused]}
      value={value} multiline autoCorrect={false} autoCapitalize="none" textAlignVertical="top"
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onChangeText={onChange}
      placeholder={placeholder} placeholderTextColor={code ? '#A8B9DF' : colors.hint} />
  </View>;
}

type Props = {
  model: ModelSelection;
  description: string;
  onDescription: (value: string) => void;
  code: string;
  onCode: (value: string) => void;
  options: ModelOption[];
  mistakes: string[];
  onToggle: (id: string) => void;
  result: ProgressProps | null;
  busy: boolean;
  error: string | null;
  onRetry: () => void;
  onSubmit: () => void;
};

export default function DebugScreen({ model, description, onDescription, code, onCode, options, mistakes, onToggle, result, busy, error, onRetry, onSubmit }: Props) {
  const wide = useWindowDimensions().width >= wideAt;
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (result?.recordId) scroll.current?.scrollTo({ y: 0 });
  }, [result?.recordId]);

  return <ScrollView ref={scroll} contentContainerStyle={ui.page} keyboardShouldPersistTaps="handled">
    <PageHeader title="代码调试" action="刷新模型与错误类型" icon="refresh" busy={busy} onPress={onRetry} />
    {result && !wide && <Progress {...result} />}
    <View style={[ui.stack, wide && styles.columns]}>
      <View style={[ui.card, wide && styles.editor]}>
        <Editor label="题目描述" value={description} onChange={onDescription} placeholder="说明题意、输入输出和数据范围…" />
        <Editor label="你的代码" value={code} onChange={onCode} placeholder="在这里粘贴源代码…" code />
      </View>
      <View style={[ui.stack, wide && ui.fill]}>
        <View style={ui.card}>
          <View style={styles.group}>
            <Text style={ui.label}>调试模型</Text>
            <ModelPicker {...model} disabled={busy} loading={busy} />
          </View>
          <View style={styles.group}>
            <View style={ui.row}>
              <Text style={ui.label}>错误类型</Text><Text style={ui.muted}>至少选择一项</Text>
            </View>
            {!busy && !options.length && <Text style={ui.muted}>暂无可选错误类型。</Text>}
            <View style={ui.wrap}>
              {options.map(item => <Check key={item.id} label={item.label} checked={mistakes.includes(item.id)}
                disabled={busy} chip onPress={() => onToggle(item.id)} />)}
            </View>
          </View>
          {busy && <Loading label="正在处理…" />}
          <Notice error={error} retry={!model.models.length || !options.length ? onRetry : undefined} />
          <Button label="提交调试任务" icon="right" disabled={busy || !model.selectedId}
            onPress={() => { Keyboard.dismiss(); onSubmit(); }} />
        </View>
        {result && wide && <Progress {...result} />}
      </View>
    </View>
  </ScrollView>;
}

const styles = StyleSheet.create({
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  editor: { flex: 1.4 },
  group: { gap: 10 },
  input: { minHeight: 120, maxHeight: 340, padding: 14, fontSize: 16, lineHeight: 24, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.canvas, color: colors.ink, outlineWidth: 0 },
  code: { minHeight: 240, fontSize: 14, lineHeight: 22, fontFamily: mono, backgroundColor: '#162344', color: '#EFF4FF', borderColor: '#162344' },
  focused: { borderColor: colors.blue },
});
