import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { WebView } from 'react-native-webview';
import type { ShouldStartLoadRequest, WebViewNavigation } from 'react-native-webview/lib/WebViewTypes';
import { ApiClient } from './api';
import { colors, ui } from './ui/theme';
import { classifyLoginLocation, shouldCheckLoginSession, SITE_ORIGIN } from './loginNavigation';

const LOGIN_URL = `${SITE_ORIGIN}/login`;

export type LoginWebViewProps = {
  onAuthenticated: () => void;
  onCancel: () => void;
};

export default function LoginWebView({ onAuthenticated, onCancel }: LoginWebViewProps) {
  const webView = useRef<WebView<object>>(null);
  const mounted = useRef(true);
  const cancelled = useRef(false);
  const authenticated = useRef(false);
  const authSeen = useRef(false);
  const callbackSeen = useRef(false);
  const eligible = useRef(false);
  const checking = useRef(false);
  const checkedReturn = useRef(false);
  const generation = useRef(0);
  const externalPrompt = useRef<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const verifySession = async () => {
    if (!eligible.current || checking.current || authenticated.current || cancelled.current) return;
    checking.current = true;
    checkedReturn.current = true;
    const checkGeneration = generation.current;
    setError(null);
    setVerifying(true);
    try {
      const hasSession = await new ApiClient(SITE_ORIGIN).hasSession();
      if (!mounted.current || cancelled.current || checkGeneration !== generation.current || !eligible.current) return;
      if (hasSession) {
        authenticated.current = true;
        onAuthenticated();
      } else {
        setError('尚未检测到登录会话，请重试或取消。');
      }
    } catch {
      if (mounted.current && !cancelled.current && checkGeneration === generation.current && eligible.current) {
        setError('无法确认登录状态，请检查网络后重试。');
      }
    } finally {
      checking.current = false;
      if (mounted.current && !cancelled.current) {
        setVerifying(false);
        // A new return may have completed while the previous check was in flight.
        if (checkGeneration !== generation.current && eligible.current && !checkedReturn.current) void verifySession();
      }
    }
  };

  const leaveEligiblePage = () => {
    if (eligible.current) {
      eligible.current = false;
      generation.current++;
    }
  };

  const promptExternal = (value: string) => {
    if (classifyLoginLocation(value) !== 'external' || externalPrompt.current === value) return;
    externalPrompt.current = value;
    Alert.alert('打开外部链接', '此链接不属于登录网站，是否在外部浏览器中打开？', [
      { text: '取消', style: 'cancel', onPress: () => { externalPrompt.current = null; } },
      { text: '打开', onPress: () => {
        externalPrompt.current = null;
        void Linking.openURL(value).catch(() => Alert.alert('无法打开链接', '请稍后重试。'));
      } },
    ], { cancelable: false });
  };

  const shouldStart = (request: ShouldStartLoadRequest): boolean => {
    const location = classifyLoginLocation(request.url);
    if (location === 'unsafe' || location === 'external') {
      if (request.isTopFrame !== false && location === 'external') promptExternal(request.url);
      return false;
    }
    if (request.isTopFrame !== false) {
      if (location === 'auth') {
        authSeen.current = true;
        checkedReturn.current = false;
        leaveEligiblePage();
      } else if (location === 'callback') {
        callbackSeen.current = true;
        checkedReturn.current = false;
        leaveEligiblePage();
      }
    }
    return true;
  };

  const navigationChanged = (navigation: WebViewNavigation) => {
    const location = classifyLoginLocation(navigation.url);
    if (location === 'unsafe' || location === 'external') {
      leaveEligiblePage();
      webView.current?.stopLoading();
      if (location === 'external') promptExternal(navigation.url);
      return;
    }
    if (location === 'auth') {
      authSeen.current = true;
      checkedReturn.current = false;
      leaveEligiblePage();
      return;
    }
    if (location === 'callback') {
      callbackSeen.current = true;
      checkedReturn.current = false;
      leaveEligiblePage();
      return;
    }
    // Android may omit every intermediate redirect. A finished site page
    // other than the initial /login is also checked, but never trusted alone.
    const returnedFromLogin = new URL(navigation.url).pathname !== '/login';
    if (shouldCheckLoginSession(location, navigation.loading, authSeen.current, callbackSeen.current, returnedFromLogin)) {
      eligible.current = true;
      if (!checkedReturn.current) void verifySession();
    }
  };

  const cancel = () => {
    cancelled.current = true;
    generation.current++;
    onCancel();
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>官方统一认证</Text>
        <TouchableOpacity accessibilityRole="button" onPress={cancel}><Text style={styles.action}>取消</Text></TouchableOpacity>
      </View>
      {verifying && <View style={styles.notice}><ActivityIndicator color={colors.blue} /><Text style={ui.muted}>正在确认登录状态…</Text></View>}
      {error && <View style={styles.notice}>
        <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
        <TouchableOpacity accessibilityRole="button" onPress={() => {
          if (eligible.current) void verifySession();
          else { setError(null); webView.current?.reload(); }
        }}><Text style={styles.action}>重试</Text></TouchableOpacity>
      </View>}
      <WebView<object>
        ref={webView}
        source={{ uri: LOGIN_URL }}
        // The library opens non-whitelisted URLs itself without confirmation.
        // Route every scheme through shouldStart instead, then validate exactly.
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={shouldStart}
        onNavigationStateChange={navigationChanged}
        onError={() => {
          leaveEligiblePage();
          setError('认证页面加载失败，请检查网络后重试。');
        }}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        mixedContentMode="never"
        allowFileAccess={false}
        allowUniversalAccessFromFileURLs={false}
        setSupportMultipleWindows={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  header: { ...ui.row, paddingHorizontal: 16, minHeight: 56, borderBottomWidth: 1, borderBottomColor: colors.line, justifyContent: 'space-between' },
  title: ui.heading,
  action: { ...ui.link, fontSize: 16, paddingVertical: 12 },
  notice: { ...ui.row, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.canvas },
  error: { color: colors.red, flex: 1 },
});
