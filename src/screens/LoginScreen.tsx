import React, { useState } from 'react';
import { Alert, Linking, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import LoginWebView from '../LoginWebView';
import { SITE_ORIGIN } from '../loginNavigation';
import { Companion } from '../ui/Companion';
import { Button, Check, Dialog, Loading, Notice } from '../ui/Controls';
import { Brand, Icon } from '../ui/Icon';
import { colors, ui, wideAt } from '../ui/theme';

function LoginHelp({ onClose }: { onClose: () => void }) {
  return <Dialog title="登录帮助" onClose={onClose}>
    <Text style={ui.label}>如何登录？</Text>
    <Text style={ui.body}>阅读用户协议并确认所在地区后，点击「前往官方认证」。请在官方页面登录并手动完成人机验证，成功后会自动返回工作台。</Text>
    {Platform.OS === 'web' && <Text style={ui.body}>网页预览仅能使用已有的预览会话。首次登录请使用安卓应用，浏览器和应用之间不会同步登录状态。</Text>}
    <Text style={ui.label}>无法确认登录状态？</Text>
    <Text style={ui.body}>请检查网络连接后重试。如果认证页面没有自动返回，请取消并重新进入。</Text>
    <Button label="知道了" onPress={onClose} />
  </Dialog>;
}

type Props = {
  checking: boolean;
  error: string | null;
  onRetry: () => void;
  onAuthenticated: () => void;
};

export default function LoginScreen({ checking, error, onRetry, onAuthenticated }: Props) {
  const { width, height } = useWindowDimensions();
  const wide = width >= wideAt;
  const [agreed, setAgreed] = useState(false);
  const [outsideMainland, setOutsideMainland] = useState(false);
  const [authVisible, setAuthVisible] = useState(false);
  const [help, setHelp] = useState(false);
  const artWidth = wide ? Math.min(width * 0.43, 500) : Math.min(width - 28, height * 0.4, 370);

  if (authVisible) return <LoginWebView onAuthenticated={onAuthenticated} onCancel={() => setAuthVisible(false)} />;

  return <View style={styles.screen}>
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" accessible={false}>
        <Defs>
          <LinearGradient id="sky" x1="0%" y1="0%" x2="65%" y2="100%">
            <Stop stopColor="#E2EBFF" /><Stop offset=".64" stopColor="#F8FAFF" /><Stop offset="1" stopColor="#EFF1FF" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#sky)" />
      </Svg>
    </View>
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={[styles.header, wide && styles.headerWide]}>
        <Brand />
        <TouchableOpacity accessibilityRole="button" onPress={() => setHelp(true)} style={styles.help}>
          <Icon name="help" size={18} color={colors.muted} /><Text style={ui.muted}>登录帮助</Text>
        </TouchableOpacity>
      </View>
      <View style={[styles.main, wide && styles.mainWide]}>
        <View style={[styles.hero, wide && ui.fill]}>
          <Companion width={artWidth} />
          <Text accessibilityRole="header" style={[styles.headline, wide && styles.headlineWide]}>你的 <Text style={ui.link}>AI</Text> 编程搭档</Text>
          <Text style={[ui.muted, wide && styles.subtitleWide]}>梳理解题思路，定位代码错误，追踪调试进度。</Text>
        </View>
        <View style={[styles.panel, wide && styles.panelWide]}>
          {checking || error ? <>
            <Text style={ui.title}>{checking ? '连接工作台' : '无法确认登录状态'}</Text>
            {checking ? <Loading label="正在检查登录状态…" /> : <>
              <Notice error={error} />
              <Button label="重新检查" icon="refresh" onPress={onRetry} />
            </>}
          </> : <>
            <View style={styles.intro}>
              <Text accessibilityRole="header" style={ui.title}>登录工作台</Text>
              <Text style={ui.muted}>请在官方统一认证页登录并完成人机验证。</Text>
            </View>
            <View>
              <View style={styles.terms}>
                <Check label="我已阅读并同意" checked={agreed} onPress={() => setAgreed(value => !value)} />
                <TouchableOpacity accessibilityRole="link" style={styles.link} onPress={() => {
                  void Linking.openURL(`${SITE_ORIGIN}/terms`).catch(() => Alert.alert('无法打开用户协议'));
                }}><Text style={ui.link}>《用户协议》</Text></TouchableOpacity>
              </View>
              <Check label="我确认当前不在中国大陆地区" checked={outsideMainland} onPress={() => setOutsideMainland(value => !value)} />
            </View>
            <Button label="前往官方认证" icon="right" onPress={() => setAuthVisible(true)} disabled={!agreed || !outsideMainland} />
            <View style={styles.privacy}>
              <Icon name="shield" size={16} color={colors.muted} />
              <Text style={styles.caption}>本应用不会收集你的密码</Text>
            </View>
          </>}
        </View>
      </View>
    </ScrollView>
    {help && <LoginHelp onClose={() => setHelp(false)} />}
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  scroll: { flexGrow: 1, alignItems: 'center' },
  header: { ...ui.row, width: '100%', maxWidth: 1260, paddingHorizontal: 20, paddingVertical: 12, justifyContent: 'space-between' },
  headerWide: { paddingHorizontal: 44, paddingVertical: 24 },
  help: { ...ui.row, minHeight: 44, gap: 6 },
  main: { flexGrow: 1, width: '100%', maxWidth: 1090, paddingHorizontal: 18, paddingBottom: 32, alignItems: 'center', justifyContent: 'center', gap: 28 },
  mainWide: { flexDirection: 'row', paddingHorizontal: 40, paddingBottom: 88, gap: '6%' },
  hero: { alignItems: 'center', gap: 6 },
  headline: { color: colors.ink, fontWeight: '800', fontSize: 27, textAlign: 'center' },
  headlineWide: { fontSize: 40, marginVertical: 10 },
  subtitleWide: { fontSize: 17, lineHeight: 28, textAlign: 'center' },
  panel: { ...ui.card, width: '100%', maxWidth: 430, padding: 24, borderRadius: 26, gap: 16, borderColor: 'white', boxShadow: '0 14px 45px rgba(53, 76, 156, 0.10)' },
  panelWide: { width: '46%', padding: 36, gap: 24 },
  intro: { gap: 6 },
  terms: { flexDirection: 'row', alignItems: 'center' },
  link: { minHeight: 44, justifyContent: 'center' },
  privacy: { ...ui.row, gap: 6, justifyContent: 'center' },
  caption: { color: colors.muted, fontSize: 13, flexShrink: 1 },
});
