import React from 'react';
import { Linking, ScrollView, Text, View } from 'react-native';
import type { LoginWebViewProps } from './LoginWebView.native';
import { SITE_ORIGIN } from './loginNavigation';
import { Button } from './ui/Controls';
import { Brand } from './ui/Icon';
import { colors, ui } from './ui/theme';

export default function LoginWebView({ onCancel }: LoginWebViewProps) {
  return <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 18, backgroundColor: colors.canvas }}>
    <View style={[ui.card, { width: '100%', maxWidth: 450, padding: 26 }]}>
      <Brand />
      <Text accessibilityRole="header" style={ui.title}>请在安卓应用中认证</Text>
      <Text style={ui.body}>网页预览仅支持已有的预览会话，无法同步安卓应用或官方网站的登录状态。</Text>
      <Button label="在浏览器中访问官方网站" icon="external" onPress={() => void Linking.openURL(`${SITE_ORIGIN}/login`)} />
      <Button label="返回" tone="secondary" onPress={onCancel} />
    </View>
  </ScrollView>;
}
