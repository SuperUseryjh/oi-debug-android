import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { ApiClient, ChatLimitReachedError, SessionExpiredError, type AccountInfo, type ChatEvent, type ChatHistoryItem, type JsonValue, type ModelOption } from './src/api';
import { object, type JsonObject } from './src/data';
import { SITE_ORIGIN } from './src/loginNavigation';
import Screen from './src/Screen';
import AccountScreen from './src/screens/AccountScreen';
import ChatScreen, { type Message } from './src/screens/ChatScreen';
import DebugScreen from './src/screens/DebugScreen';
import LoginScreen from './src/screens/LoginScreen';
import StatusScreen from './src/screens/StatusScreen';
import Workspace, { type Tab } from './src/ui/Workspace';

const api = new ApiClient(SITE_ORIGIN);

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请重试。';
}

function serverError(value: JsonObject, fallback: string): string {
  return typeof value.message === 'string' ? value.message : typeof value.msg === 'string' ? value.msg : fallback;
}

function countValue(value: JsonValue | undefined): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) return null;
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 0 ? count : null;
}

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checking, setChecking] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const bootstrapAttempt = useRef(0);

  const restoreSession = useCallback(async () => {
    const attempt = ++bootstrapAttempt.current;
    const isCurrent = () => bootstrapAttempt.current === attempt;
    setAuthenticated(false);
    setChecking(true);
    setSessionError(null);
    try {
      const active = await api.hasSession();
      if (isCurrent()) setAuthenticated(active);
    } catch (err) {
      if (isCurrent()) setSessionError(errorMessage(err));
    } finally {
      if (isCurrent()) setChecking(false);
    }
  }, []);

  useEffect(() => {
    void restoreSession();
    return () => { bootstrapAttempt.current += 1; };
  }, [restoreSession]);

  return <Screen>
    {authenticated
      ? <Session onExpired={restoreSession} onLogout={() => setAuthenticated(false)} />
      : <LoginScreen checking={checking} error={sessionError} onRetry={restoreSession} onAuthenticated={() => setAuthenticated(true)} />}
  </Screen>;
}

// Keep drafts, streams and task progress across tabs, but never across accounts.
function Session({ onExpired, onLogout }: { onExpired: () => void; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>('Chat');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chatModels, setChatModels] = useState<ModelOption[]>([]);
  const [debugModels, setDebugModels] = useState<ModelOption[]>([]);
  const [mistakeOptions, setMistakeOptions] = useState<ModelOption[]>([]);
  const [chatModel, setChatModel] = useState<string | null>(null);
  const [debugModel, setDebugModel] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamStatus, setStreamStatus] = useState('');
  const [streamError, setStreamError] = useState<string | null>(null);
  const [historyVisible, setHistoryVisible] = useState(false);
  const [historyItems, setHistoryItems] = useState<ChatHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyOpeningId, setHistoryOpeningId] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyGenerating, setHistoryGenerating] = useState(false);
  const [messageCount, setMessageCount] = useState<number | null>(null);
  const [messageLimit, setMessageLimit] = useState<number | null>(null);
  const [limitRejected, setLimitRejected] = useState(false);
  const limitReached = limitRejected || (messageLimit !== null && messageCount !== null && messageCount >= messageLimit);
  const historyAttempt = useRef(0);
  const [status, setStatus] = useState<JsonObject | null>(null);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [quota, setQuota] = useState<JsonObject | null>(null);
  const [accountLoadError, setAccountLoadError] = useState<string | null>(null);
  const [quotaLoadError, setQuotaLoadError] = useState<string | null>(null);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [code, setCode] = useState('');
  const [mistakes, setMistakes] = useState<string[]>([]);
  const [recordId, setRecordId] = useState<string | null>(null);
  const [debugProgress, setDebugProgress] = useState<JsonObject | null>(null);
  const [debugProgressError, setDebugProgressError] = useState<string | null>(null);
  const [progressRefresh, setProgressRefresh] = useState(0);
  const stopStream = useRef<(() => void) | null>(null);
  const logoutInProgress = useRef(false);

  useEffect(() => () => {
    historyAttempt.current += 1;
    stopStream.current?.();
  }, []);

  useEffect(() => {
    if (!recordId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const progress = object(await api.getDebugProgress(recordId));
        if (!progress || (typeof progress.code === 'number' && progress.code !== 200)) {
          throw new Error(progress ? serverError(progress, '加载调试进度失败。') : '调试进度响应格式有误。');
        }
        if (cancelled) return;
        setDebugProgress(progress);
        setDebugProgressError(null);
        if (progress.record_type !== 1 && progress.record_type !== 2) timer = setTimeout(poll, 2000);
      } catch (err) {
        if (!cancelled) setDebugProgressError(errorMessage(err));
      }
    };
    setDebugProgressError(null);
    void poll();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [recordId, progressRefresh]);

  const loadTab = useCallback(async (selected: Tab) => {
    setBusy(true);
    setError(null);
    try {
      if (selected === 'Chat') {
        const models = await api.getChatModels();
        setChatModels(models);
        setChatModel(current => models.some(model => model.id === current) ? current : models[0]?.id ?? null);
      } else if (selected === 'Debug') {
        const [models, options] = await Promise.all([api.getDebugModels(), api.getDebugMistakeTypes()]);
        setDebugModels(models);
        setMistakeOptions(options);
        setMistakes(current => current.filter(id => options.some(option => option.id === id)));
        setDebugModel(current => models.some(model => model.id === current) ? current : models[0]?.id ?? null);
      } else if (selected === 'Account') {
        setAccountLoadError(null);
        setQuotaLoadError(null);
        const [accountResult, quotaResult] = await Promise.allSettled([api.getAccount(), api.getQuota()]);
        if (accountResult.status === 'rejected' && accountResult.reason instanceof SessionExpiredError) throw accountResult.reason;
        if (quotaResult.status === 'rejected' && quotaResult.reason instanceof SessionExpiredError) throw quotaResult.reason;
        if (accountResult.status === 'fulfilled') setAccount(accountResult.value);
        else { setAccount(null); setAccountLoadError('加载账号信息失败，请刷新重试。'); }
        if (quotaResult.status === 'fulfilled') setQuota(object(quotaResult.value));
        else { setQuota(null); setQuotaLoadError('加载使用额度失败，请刷新重试。'); }
      } else {
        const data = object(await api.getModelStatus());
        if (!data || !Array.isArray(data.models)) throw new Error('模型状态响应格式有误。');
        setStatus(data);
      }
    } catch (err) {
      if (err instanceof SessionExpiredError) onExpired();
      else setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [onExpired]);

  useEffect(() => { void loadTab(tab); }, [tab, loadTab]);
  const refresh = () => { void loadTab(tab); };

  const newChat = () => {
    setConversationId(null);
    setHistoryGenerating(false);
    setMessageCount(null);
    setMessageLimit(null);
    setLimitRejected(false);
    setMessages([]);
    setStreamStatus('');
    setStreamError(null);
    setError(null);
  };

  const closeHistory = () => {
    historyAttempt.current += 1;
    setHistoryVisible(false);
    setHistoryLoading(false);
    setHistoryOpeningId(null);
    setHistoryError(null);
  };

  const loadHistory = async () => {
    const attempt = ++historyAttempt.current;
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const items = await api.getChatHistory();
      if (attempt === historyAttempt.current) setHistoryItems(items);
    } catch (err) {
      if (attempt !== historyAttempt.current) return;
      if (err instanceof SessionExpiredError) onExpired();
      else setHistoryError(errorMessage(err));
    } finally {
      if (attempt === historyAttempt.current) setHistoryLoading(false);
    }
  };

  const openHistory = () => {
    if (busy || streaming) return;
    setHistoryVisible(true);
    void loadHistory();
  };

  const openConversation = async (id: string) => {
    if (busy || streaming || historyLoading || historyOpeningId !== null) return;
    const attempt = ++historyAttempt.current;
    setHistoryOpeningId(id);
    setHistoryError(null);
    try {
      const conversation = await api.getChatConversation(id);
      if (attempt !== historyAttempt.current) return;
      setConversationId(conversation.id);
      const modelAvailable = conversation.modelId && chatModels.some(model => model.id === conversation.modelId);
      if (modelAvailable) setChatModel(conversation.modelId);
      setMessages(conversation.messages);
      setMessageCount(conversation.messageCount ?? (conversation.messageLimit ? conversation.messages.length : null));
      setMessageLimit(conversation.messageLimit ?? null);
      setLimitRejected(false);
      setHistoryGenerating(conversation.messages.some(message => message.role === 'assistant' && message.status === 'generating'));
      setStreamStatus(conversation.modelId && !modelAvailable ? '原对话模型已不可用，将使用当前选择的模型。' : '');
      setStreamError(null);
      setError(null);
      closeHistory();
    } catch (err) {
      if (attempt !== historyAttempt.current) return;
      if (err instanceof SessionExpiredError) onExpired();
      else setHistoryError(errorMessage(err));
    } finally {
      if (attempt === historyAttempt.current) setHistoryOpeningId(null);
    }
  };

  const finishStream = (status = '') => {
    stopStream.current?.();
    stopStream.current = null;
    setStreaming(false);
    setStreamStatus(status);
  };

  const sendChat = async () => {
    const content = chatInput.trim();
    if (!content || !chatModel || historyGenerating || limitReached) return;
    setBusy(true);
    setError(null);
    setStreamError(null);
    try {
      const result = object(await api.sendChat(content, conversationId, chatModel));
      if (!result || (typeof result.message_id !== 'string' && typeof result.message_id !== 'number') ||
          (typeof result.conversation_id !== 'string' && typeof result.conversation_id !== 'number')) {
        throw new Error(result ? serverError(result, '消息发送失败。') : '对话响应格式有误。');
      }
      setConversationId(String(result.conversation_id));
      const count = countValue(result.message_count);
      const limit = countValue(result.message_limit);
      if (count !== null) setMessageCount(count);
      if (limit !== null && limit > 0) setMessageLimit(limit);
      setChatInput('');
      setMessages(current => [...current, { role: 'user', content }, { role: 'assistant', content: '' }]);
      setStreaming(true);
      setStreamStatus('正在等待回复…');
      const onEvent = (event: ChatEvent) => {
        let value: JsonValue;
        try { value = JSON.parse(event.data) as JsonValue; }
        catch { setStreamError('对话流响应格式有误。'); finishStream(); return; }
        const data = object(value);
        if (!data) return;
        if (data.type === 'delta' && typeof data.text === 'string') {
          const text = data.text;
          setStreamStatus('');
          setMessages(current => current.map((message, index) => index === current.length - 1 ? { ...message, content: message.content + text } : message));
        } else if (data.type === 'restart') {
          setMessages(current => current.map((message, index) => index === current.length - 1 ? { ...message, content: '' } : message));
          setStreamStatus('正在重新生成回复…');
        } else if (data.type === 'status' && typeof data.message === 'string') {
          setStreamStatus(data.message);
        } else if (data.type === 'complete' || data.type === 'error') {
          if (data.type === 'error') setStreamError(serverError(data, '对话生成失败。'));
          finishStream();
        }
      };
      stopStream.current = api.streamChat(String(result.message_id), onEvent, err => {
        setStreamError(errorMessage(err));
        finishStream();
      });
    } catch (err) {
      if (err instanceof ChatLimitReachedError) setLimitRejected(true);
      setStreamError(errorMessage(err));
      finishStream();
    } finally {
      setBusy(false);
    }
  };

  const submitDebug = async () => {
    if (!debugModel || !description.trim() || !code.trim() || mistakes.length === 0) {
      setError('请选择模型和至少一种错误类型，并填写题目描述及代码。');
      return;
    }
    const numericId = Number(debugModel);
    if (!Number.isSafeInteger(numericId)) { setError('调试模型编号无效。'); return; }
    setBusy(true);
    setError(null);
    setRecordId(null);
    setDebugProgress(null);
    setDebugProgressError(null);
    try {
      const result = object(await api.createDebugTask({ model_id: numericId, problem_description: description, user_code: code, mistake_types: mistakes }));
      if (!result || result.code !== 200 || (typeof result.rid !== 'string' && typeof result.rid !== 'number')) {
        throw new Error(result ? serverError(result, '创建调试任务失败。') : '调试响应格式有误。');
      }
      setRecordId(String(result.rid));
    } catch (err) { setError(errorMessage(err)); } finally { setBusy(false); }
  };

  const logout = async () => {
    if (logoutInProgress.current) return;
    logoutInProgress.current = true;
    setBusy(true);
    setLogoutError(null);
    try {
      await api.logout();
      onLogout();
    } catch {
      setLogoutError('退出登录失败，无法确认会话已结束，请重试。');
      setBusy(false);
      logoutInProgress.current = false;
    }
  };

  const confirmLogout = () => {
    const warning = '确定要退出登录吗？这也可能使使用统一认证的其他服务退出登录。';
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(warning)) void logout();
    } else {
      Alert.alert('退出登录', warning, [
        { text: '取消', style: 'cancel' },
        { text: '确认', style: 'destructive', onPress: () => void logout() },
      ]);
    }
  };

  return <Workspace tab={tab} busy={busy} onChange={next => {
    if (next !== tab) { setError(null); setTab(next); }
  }}>
    {tab === 'Chat' && <ChatScreen busy={busy} error={error ?? streamError} onRetry={() => { setStreamError(null); refresh(); }}
      model={{ models: chatModels, selectedId: chatModel, onSelect: id => {
        if (id !== chatModel) { setChatModel(id); newChat(); }
      } }} messages={messages} conversationId={conversationId} draft={chatInput} onDraft={setChatInput} streaming={streaming} streamStatus={streamStatus}
      historyGenerating={historyGenerating} limitReached={limitReached} history={{ visible: historyVisible, items: historyItems, loading: historyLoading, openingId: historyOpeningId,
        error: historyError, onOpen: openHistory, onClose: closeHistory, onRefresh: () => void loadHistory(), onSelect: id => void openConversation(id) }}
      onNew={newChat} onSend={sendChat} onStop={() => finishStream('已停止接收。')} />}
    {tab === 'Debug' && <DebugScreen busy={busy} error={error} onRetry={refresh} onSubmit={submitDebug}
      model={{ models: debugModels, selectedId: debugModel, onSelect: setDebugModel }}
      description={description} onDescription={setDescription} code={code} onCode={setCode}
      options={mistakeOptions} mistakes={mistakes}
      onToggle={id => setMistakes(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id])}
      result={recordId ? { recordId, progress: debugProgress, error: debugProgressError, onRetry: () => setProgressRefresh(value => value + 1) } : null} />}
    {tab === 'Status' && <StatusScreen busy={busy} error={error} status={status} onRefresh={refresh} />}
    {tab === 'Account' && <AccountScreen busy={busy} account={account} quota={quota} accountError={accountLoadError}
      quotaError={quotaLoadError} logoutError={logoutError} onRefresh={refresh} onLogout={confirmLogout} />}
  </Workspace>;
}
