import React from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { object, type JsonObject } from '../data';
import { Loading, Notice } from '../ui/Controls';
import { Meter } from '../ui/Meter';
import { PageHeader } from '../ui/Workspace';
import { colors, ui, wideAt } from '../ui/theme';

const states = {
  ok: { label: '正常', color: colors.green, backgroundColor: colors.mint },
  down: { label: '不可用', color: colors.red, backgroundColor: colors.blush },
  unknown: { label: '未知', color: colors.muted, backgroundColor: colors.canvas },
};

function ModelCard({ model }: { model: JsonObject }) {
  const state = states[model.current === 'ok' || model.current === 'down' ? model.current : 'unknown'];
  const uptime = model.uptime_24h;
  return <View style={ui.card}>
    <View style={ui.row}>
      <Text style={[ui.heading, ui.fill]}>{String(model.display_name ?? model.model_name ?? '模型')}</Text>
      <View style={[styles.badge, { backgroundColor: state.backgroundColor }]}>
        <View style={[styles.dot, { backgroundColor: state.color }]} />
        <Text style={{ color: state.color, fontWeight: '600' }}>{state.label}</Text>
      </View>
    </View>
    {model.effort != null && <Text style={ui.muted}>思考强度：{String(model.effort)}</Text>}
    <Meter label="24 小时可用率" value={typeof uptime === 'number' ? (uptime * 100).toFixed(2) : uptime} color={state.color} />
  </View>;
}

type Props = { status: JsonObject | null; busy: boolean; error: string | null; onRefresh: () => void };

export default function StatusScreen({ status, busy, error, onRefresh }: Props) {
  const wide = useWindowDimensions().width >= wideAt;
  const models = Array.isArray(status?.models) ? status.models.map(object).filter((item): item is JsonObject => !!item) : [];
  const online = models.filter(model => model.current === 'ok').length;
  return <ScrollView contentContainerStyle={ui.page}>
    <PageHeader title="模型状态" action="刷新状态" icon="refresh" busy={busy} onPress={onRefresh} />
    {busy && <Loading />}
    <Notice error={error} retry={onRefresh} />
    {models.length > 0 ? <>
      <View style={styles.summary}>
        <Text style={ui.label}><Text style={ui.link}>{online} / {models.length}</Text> 个模型正常</Text>
        {typeof status?.generated_at === 'string' && <Text style={ui.muted}>更新于 {status.generated_at}</Text>}
      </View>
      <View style={styles.grid}>
        {models.map((model, index) => <View style={wide ? styles.half : styles.full} key={index}>
          <ModelCard model={model} />
        </View>)}
      </View>
    </> : !busy && !error && <Text style={ui.muted}>暂无模型状态。</Text>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  summary: { ...ui.wrap, alignItems: 'center', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  half: { width: '49%' },
  full: { width: '100%' },
  badge: { ...ui.row, borderRadius: 20, paddingHorizontal: 11, paddingVertical: 6, gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
