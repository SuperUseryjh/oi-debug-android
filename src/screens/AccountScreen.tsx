import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { AccountInfo, JsonValue } from '../api';
import { object, type JsonObject } from '../data';
import { Button, Loading, Notice } from '../ui/Controls';
import { Icon } from '../ui/Icon';
import { Meter } from '../ui/Meter';
import { PageHeader } from '../ui/Workspace';
import { colors, ui } from '../ui/theme';

function count(value?: JsonValue) {
  return typeof value === 'number' || typeof value === 'string' && value.trim() !== '' ? String(value) : '暂无数据';
}

function imageUsage(quota: JsonObject | null) {
  if (quota?.unlimited === true) return '不限量';
  if (quota?.unlimited === false || quota?.used != null || quota?.limit != null) {
    return `已用 ${count(quota.used)}，总额 ${count(quota.limit)}`;
  }
  return '暂无数据';
}

type Props = {
  account: AccountInfo | null;
  quota: JsonObject | null;
  busy: boolean;
  accountError: string | null;
  quotaError: string | null;
  logoutError: string | null;
  onRefresh: () => void;
  onLogout: () => void;
};

export default function AccountScreen({ account, quota, busy, accountError, quotaError, logoutError, onRefresh, onLogout }: Props) {
  return <ScrollView contentContainerStyle={[ui.page, styles.page]}>
    <PageHeader title="账号与用量" action="刷新账号与用量" icon="refresh" busy={busy} onPress={onRefresh} />
    {busy && <Loading label="正在处理…" />}
    <View style={ui.card}>
      <View style={ui.row}>
        <View style={styles.avatar}><Icon name="account" size={29} /></View>
        <View style={ui.fill}>
          <Text style={ui.muted}>用户名</Text>
          <Text selectable style={ui.heading}>{account?.username?.trim() || '暂无数据'}</Text>
        </View>
      </View>
      <View style={ui.divider} />
      <View style={ui.row}>
        <Icon name="calendar" color={colors.muted} size={18} />
        <Text style={ui.muted}>订阅到期时间</Text>
        <Text style={styles.value}>{account?.subscriptionExpiresAt?.trim() || '暂无数据'}</Text>
      </View>
      <Notice error={accountError} retry={onRefresh} />
    </View>
    <View style={ui.card}>
      <Text style={ui.heading}>使用额度</Text>
      <Meter label="五小时用量" value={quota?.five_hour_percent} />
      <Meter label="月度用量" value={quota?.monthly_percent} />
      <View style={ui.divider} />
      <View style={ui.row}>
        <Icon name="image" color={colors.muted} size={18} />
        <Text style={ui.muted}>图片额度</Text>
        <Text style={styles.value}>{imageUsage(object(quota?.image_quota ?? null))}</Text>
      </View>
      <Notice error={quotaError} retry={onRefresh} />
    </View>
    <Notice error={logoutError} />
    <Button label="退出登录" icon="logout" tone="danger" disabled={busy} onPress={onLogout} />
  </ScrollView>;
}

const styles = StyleSheet.create({
  page: { maxWidth: 680 },
  avatar: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: colors.tint },
  value: { ...ui.label, flex: 1, textAlign: 'right' },
});
