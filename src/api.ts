import { Parser } from 'htmlparser2';

export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
export type LoginForm = {
  actionUrl: string;
  fields: Record<string, string>;
  hiddenFields?: [string, string][];
  usernameField: string;
  passwordField: string;
};
export type ModelOption = { id: string; label: string };
export type ChatEvent = { event: string; data: string };
export type ChatHistoryItem = { id: string; title: string };
export type ChatConversationMessage = { role: 'user' | 'assistant'; content: string; reasoning?: string; status?: string; errorMessage?: string; hasAttachments?: boolean };
export type ChatConversation = { id: string; title: string; modelId: string | null; messages: ChatConversationMessage[]; messageCount?: number; messageLimit?: number };
type AccountSection = { title: string; lines: string[] };
export type AccountInfo = { username: string | null; subscriptionExpiresAt: string | null };

export class ApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export class ChatLimitReachedError extends ApiError {
  constructor(status?: number) {
    super('此对话已达到消息上限，请新建对话。', status);
    this.name = 'ChatLimitReachedError';
  }
}

export class SessionAlreadyActiveError extends ApiError {
  constructor() {
    super('认证系统已将当前会话跳回网站，正在确认登录状态。');
    this.name = 'SessionAlreadyActiveError';
  }
}

export class SessionExpiredError extends ApiError {
  constructor() {
    super('会话已过期，请重新登录。', 401);
    this.name = 'SessionExpiredError';
  }
}

type Input = { name: string; type: string; value: string; disabled: boolean };
type HtmlForm = { action: string; method: string; inputs: Input[] };
type HtmlSelect = { id: string; name: string; options: ModelOption[] };
type HtmlChoice = { id: string; name: string; type: string; value: string; disabled: boolean; label: string };
const AUTH_ORIGIN = 'https://auth.mywwzh.top';
const SITE_ORIGIN = 'https://oi-debug.mywwzh.top';

// The optional local web preview sets this to its loopback origin. Android never
// sets it and always communicates directly with the two HTTPS origins.
function previewOrigin(): string | undefined {
  const value = (globalThis as typeof globalThis & { __OI_DEBUG_PREVIEW_ORIGIN__?: string }).__OI_DEBUG_PREVIEW_ORIGIN__;
  if (!value) return undefined;
  const url = new URL(value);
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) || url.origin !== value) {
    throw new ApiError('网页预览代理必须使用本地回环地址。');
  }
  return value;
}

function toPreviewUrl(url: string): string {
  const local = previewOrigin();
  if (!local) return url;
  const parsed = new URL(url);
  const route = parsed.origin === SITE_ORIGIN ? 'site' : parsed.origin === AUTH_ORIGIN ? 'auth' : undefined;
  if (!route) throw new ApiError('本地预览遇到未知服务器。');
  return `${local}/__oi_proxy/${route}${parsed.pathname}${parsed.search}${parsed.hash}`;
}

function fromPreviewUrl(url: string): string {
  const local = previewOrigin();
  if (!local) return url;
  for (const [route, origin] of [['site', SITE_ORIGIN], ['auth', AUTH_ORIGIN]]) {
    const prefix = `${local}/__oi_proxy/${route}/`;
    if (url.startsWith(prefix)) return `${origin}/${url.slice(prefix.length)}`;
  }
  throw new ApiError('本地预览遇到意外重定向。');
}

// Parse markup rather than matching tags with regular expressions: attributes and text
// can be quoted, escaped, or split across parser callbacks.
function inspectHtml(html: string): { forms: HtmlForm[]; selects: HtmlSelect[]; choices: HtmlChoice[]; chatLoginPrompt: boolean } {
  const forms: HtmlForm[] = [];
  let chatLoginPrompt = false;
  const selects: HtmlSelect[] = [];
  const choices: HtmlChoice[] = [];
  const labels: { target: string; text: string; choices: HtmlChoice[] }[] = [];
  let label: { target: string; text: string; choices: HtmlChoice[] } | undefined;
  let form: HtmlForm | undefined;
  let select: HtmlSelect | undefined;
  let option: { value?: string; text: string; disabled: boolean } | undefined;
  const parser = new Parser({
    onopentag(name, attrs) {
      if ((attrs.class || '').split(/\s+/).includes('chat-login-card')) chatLoginPrompt = true;
      if (name === 'form') {
        form = { action: attrs.action || '', method: (attrs.method || 'get').toLowerCase(), inputs: [] };
        forms.push(form);
      } else if (name === 'input' && attrs.name) {
        const type = (attrs.type || 'text').toLowerCase();
        if (form) form.inputs.push({ name: attrs.name, type, value: attrs.value || '', disabled: 'disabled' in attrs });
        if ((type === 'radio' || type === 'checkbox') && attrs.value) {
          const choice = { id: attrs.id || '', name: attrs.name, type, value: attrs.value, disabled: 'disabled' in attrs, label: '' };
          choices.push(choice);
          if (label) label.choices.push(choice);
        }
      } else if (name === 'label') {
        label = { target: attrs.for || '', text: '', choices: [] };
        labels.push(label);
      } else if (name === 'select') {
        select = { id: attrs.id || '', name: attrs.name || '', options: [] };
        selects.push(select);
      } else if (name === 'option' && select) {
        option = { value: attrs.value, text: '', disabled: 'disabled' in attrs };
      }
    },
    ontext(text) {
      if (option) option.text += text;
      if (label) label.text += text;
    },
    onclosetag(name) {
      if (name === 'option' && option && select) {
        const label = option.text.trim();
        const id = option.value === undefined ? label : option.value;
        if (id && !option.disabled) select.options.push({ id, label: label || id });
        option = undefined;
      } else if (name === 'select') {
        select = undefined;
      } else if (name === 'label') {
        label = undefined;
      } else if (name === 'form') {
        form = undefined;
      }
    },
  }, { decodeEntities: true });
  parser.end(html);
  for (const item of labels) {
    const text = item.text.replace(/\s+/g, ' ').trim();
    for (const choice of choices) {
      if (item.choices.includes(choice) || (item.target && item.target === choice.id)) choice.label = text;
    }
  }
  return { forms, selects, choices, chatLoginPrompt };
}

// The account page is server-rendered. Extract visible text from its main
// content instead of depending on private class names or evaluating scripts.
function extractAccountSections(html: string): AccountSection[] {
  const sections: AccountSection[] = [];
  let current: AccountSection = { title: '账户信息', lines: [] };
  let insideMain = false;
  let mainDepth = 0;
  let skipDepth = 0;
  let text = '';
  let heading: string | null = null;
  let count = 0;
  const flush = () => {
    const line = text.replace(/\s+/g, ' ').trim();
    text = '';
    if (line && current.lines[current.lines.length - 1] !== line && count < 160) {
      current.lines.push(line.slice(0, 500));
      count++;
    }
  };
  const finishSection = () => {
    if (current.lines.length) sections.push(current);
  };
  const blocks = new Set(['div', 'section', 'article', 'p', 'li', 'dt', 'dd', 'tr', 'br', 'hr']);
  const headings = new Set(['h1', 'h2', 'h3', 'h4']);
  const parser = new Parser({
    onopentag(name, attrs) {
      if (!insideMain) {
        if (name === 'main') { insideMain = true; mainDepth = 1; }
        return;
      }
      mainDepth++;
      if (skipDepth) { skipDepth++; return; }
      if (['script', 'style', 'svg', 'noscript', 'nav', 'button', 'form'].includes(name) ||
          'hidden' in attrs || attrs['aria-hidden'] === 'true' ||
          (attrs.class || '').split(/\s+/).includes('hidden')) {
        skipDepth = 1;
        return;
      }
      if (headings.has(name)) { flush(); heading = name; }
      else if (!heading && blocks.has(name)) flush();
    },
    ontext(value) {
      if (insideMain && !skipDepth) text += value;
    },
    onclosetag(name) {
      if (!insideMain) return;
      if (skipDepth) {
        skipDepth--;
      } else if (heading === name) {
        const title = text.replace(/\s+/g, ' ').trim();
        text = '';
        finishSection();
        current = { title: title || '账户信息', lines: [] };
        heading = null;
      } else if (!heading && blocks.has(name)) {
        flush();
      }
      mainDepth--;
      if (mainDepth === 0) { flush(); finishSection(); insideMain = false; }
    },
  }, { decodeEntities: true });
  parser.end(html);
  return sections;
}

// The site's profile panel puts the account name in its heading, without a
// label, and the expiry in a dedicated element. Do not use the usage panels.
function profileAccountInfo(html: string): { found: boolean; info: AccountInfo } {
  const info: AccountInfo = { username: null, subscriptionExpiresAt: null };
  let depth = 0;
  let profileDepth = 0;
  let captureDepth = 0;
  let capture: 'username' | 'expiry' | null = null;
  let value = '';
  let found = false;
  const parser = new Parser({
    onopentag(name, attrs) {
      depth++;
      const classes = (attrs.class || '').split(/\s+/);
      if (!found && classes.includes('profile-panel')) {
        found = true;
        profileDepth = depth;
      }
      if (!profileDepth || capture) return;
      if (name === 'h2' && info.username === null) capture = 'username';
      else if (classes.includes('subscription-expiry') && info.subscriptionExpiresAt === null) capture = 'expiry';
      if (capture) { captureDepth = depth; value = ''; }
    },
    ontext(text) {
      if (capture) value += text;
    },
    onclosetag() {
      if (capture && depth === captureDepth) {
        const text = value.replace(/\s+/g, ' ').trim();
        if (capture === 'username') info.username = text || null;
        else info.subscriptionExpiresAt = text.replace(/^(?:订阅|套餐)?(?:到期时间|到期日期|到期日|到期|有效期至|有效期)\s*[：:]\s*/, '').trim() || null;
        capture = null;
      }
      if (profileDepth && depth === profileDepth) profileDepth = 0;
      depth--;
    },
  }, { decodeEntities: true });
  parser.end(html);
  return { found, info };
}

// Fall back to explicitly labelled fields if the website changes its profile
// panel. Never infer subscription expiry from reset-card dates or page quotas.
function accountInfo(sections: AccountSection[]): AccountInfo {
  const usernameLabel = /^(?:用户名|用户名称|账户名称|账号名称|帐号名称|账户名|账号名|帐号名|登录名)\s*[：:]?\s*(.*)$/;
  const genericUsernameLabel = /^(?:账号|帐号|账户)\s*[：:]\s*(.*)$/;
  const expiryLabel = /^(?:(?:订阅|套餐)\s*)?(?:到期时间|到期日期|到期日|到期|失效时间|截止时间|有效期至|有效期|截止日期)\s*[：:]?\s*(.*)$/;
  const expiryValue = /(?:\d{4}[-/.年]\s*\d{1,2}[-/.月]\s*\d{1,2}日?|永久|永不过期|长期有效|无期限|不限时|未订阅|已过期)/;
  const isLabel = (line: string) => usernameLabel.test(line) || genericUsernameLabel.test(line) || expiryLabel.test(line);
  let username: string | null = null;
  let subscriptionExpiresAt: string | null = null;
  for (const section of sections) {
    const lines = [section.title, ...section.lines].map(line => line.trim()).filter(Boolean);
    const isUnrelated = /重置|卡密|兑换|优惠券|邀请|福利|账单|记录/.test(section.title);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!username) {
        const match = line.match(usernameLabel) || line.match(genericUsernameLabel);
        if (match) {
          const value = match[1].trim() || (lines[i + 1] && !isLabel(lines[i + 1]) ? lines[i + 1] : '');
          if (value) username = value;
        }
      }
      if (!subscriptionExpiresAt && !isUnrelated) {
        const match = line.match(expiryLabel);
        if (match) {
          const value = match[1].trim() || (lines[i + 1] && !isLabel(lines[i + 1]) ? lines[i + 1] : '');
          if (value && expiryValue.test(value)) subscriptionExpiresAt = value;
        }
      }
    }
  }
  return { username, subscriptionExpiresAt };
}

function passwordForm(forms: HtmlForm[]): HtmlForm | undefined {
  return forms.find(form => form.inputs.some(input => input.type === 'password' && !input.disabled));
}

function chatSessionState(page: ReturnType<typeof inspectHtml>): 'authenticated' | 'loggedOut' | 'unknown' {
  const authenticated = page.selects.some(select => select.id === 'chat-model-select');
  const loggedOut = page.chatLoginPrompt || Boolean(passwordForm(page.forms));
  if (authenticated === loggedOut) return 'unknown';
  return authenticated ? 'authenticated' : 'loggedOut';
}

// React Native's URL implementation does not perform standard relative resolution.
function resolveFormAction(action: string, pageUrl: string): string {
  if (!action) return pageUrl;
  if (/^[a-z][a-z\d+.-]*:/i.test(action)) return action;
  const page = new URL(pageUrl);
  const origin = `${page.protocol}//${page.host}`;
  if (action.startsWith('//')) return `${page.protocol}${action}`;
  if (action.startsWith('?')) return `${origin}${page.pathname}${action}`;
  if (action.startsWith('#')) return `${origin}${page.pathname}${page.search}${action}`;
  const parts = action.split(/(?=[?#])/);
  const path = parts.shift() || '';
  const combined = path.startsWith('/') ? path : `${page.pathname.slice(0, page.pathname.lastIndexOf('/') + 1)}${path}`;
  const segments: string[] = [];
  for (const segment of combined.split('/')) {
    if (segment === '..') segments.pop();
    else if (segment && segment !== '.') segments.push(segment);
  }
  return `${origin}/${segments.join('/')}${path.endsWith('/') && segments.length ? '/' : ''}${parts.join('')}`;
}

function preserveOpaqueParameter(actionUrl: string, pageUrl: string): string {
  const rawParam = (url: string) => {
    const query = url.split('#', 1)[0].split('?').slice(1).join('?');
    return query.split('&').find(part => part.split('=', 1)[0] === 'p');
  };
  const parameter = rawParam(pageUrl);
  if (!parameter || rawParam(actionUrl)) return actionUrl;
  const hashAt = actionUrl.indexOf('#');
  const head = hashAt < 0 ? actionUrl : actionUrl.slice(0, hashAt);
  const hash = hashAt < 0 ? '' : actionUrl.slice(hashAt);
  return `${head}${head.includes('?') ? '&' : '?'}${parameter}${hash}`;
}

function validateLoginAction(actionUrl: string): void {
  const action = new URL(actionUrl);
  if (action.origin !== AUTH_ORIGIN || action.pathname !== '/login' || action.username || action.password) {
    throw new ApiError('登录表单指向了意外的认证地址。');
  }
}

function numericId(value: string, name: string): number {
  if (!/^\d+$/.test(value)) throw new ApiError(`${name}无效。`);
  const id = Number(value);
  if (!Number.isSafeInteger(id)) throw new ApiError(`${name}无效。`);
  return id;
}

function conversationId(value: unknown): string {
  if ((typeof value !== 'string' && typeof value !== 'number') || !/^\d+$/.test(String(value))) {
    throw new ApiError('会话 ID 无效。');
  }
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) throw new ApiError('会话 ID 无效。');
  return String(id);
}

function extractChatHistory(html: string): ChatHistoryItem[] {
  const items: ChatHistoryItem[] = [];
  let depth = 0;
  let listDepth = 0;
  let found = false;
  let row: { depth: number; id: string; title: string; itemDepth: number; foundItem: boolean } | undefined;
  const invalid = () => { throw new ApiError('聊天历史列表格式无效。'); };
  const parser = new Parser({
    onopentag(_name, attrs) {
      depth++;
      if (attrs.id === 'chat-history-list') {
        if (found) invalid();
        found = true;
        listDepth = depth;
      }
      if (!listDepth || depth === listDepth) return;
      const classes = (attrs.class || '').split(/\s+/);
      if (classes.includes('chat-history-row')) {
        if (row) invalid();
        row = { depth, id: conversationId(attrs['data-conversation-id']), title: '', itemDepth: 0, foundItem: false };
      }
      if (row && classes.includes('chat-history-item')) {
        if (row.foundItem) invalid();
        row.foundItem = true;
        row.itemDepth = depth;
      }
    },
    ontext(text) { if (row?.itemDepth) row.title += text; },
    onclosetag() {
      if (row?.itemDepth === depth) row.itemDepth = 0;
      if (row?.depth === depth) {
        if (!row.foundItem) invalid();
        items.push({ id: row.id, title: row.title.replace(/\s+/g, ' ').trim() || '新对话' });
        row = undefined;
      }
      if (listDepth === depth) listDepth = 0;
      depth--;
    },
  }, { decodeEntities: true });
  parser.end(html);
  if (!found) throw new ApiError('未找到聊天历史列表，网站可能已更新。');
  return items;
}

function parseChatConversation(value: unknown, expectedId: string): ChatConversation {
  const invalid = (): never => { throw new ApiError('聊天会话详情格式无效。'); };
  const object = (item: unknown): Record<string, unknown> =>
    item !== null && typeof item === 'object' && !Array.isArray(item) ? item as Record<string, unknown> : invalid();
  const root = object(value);
  const conversation = object(root.conversation);
  let id: string;
  let modelId: string | null;
  try {
    id = conversationId(conversation.id);
    modelId = conversation.model_id == null ? null : conversationId(conversation.model_id);
  } catch { return invalid(); }
  if (id !== expectedId || typeof conversation.title !== 'string' || !Array.isArray(root.messages)) return invalid();
  const messages = root.messages.map((value: unknown): ChatConversationMessage => {
    const item = object(value);
    const noTextYet = item.content == null && (item.status === 'generating' || item.status === 'failed' ||
      Array.isArray(item.attachments) && item.attachments.length > 0);
    if ((item.role !== 'user' && item.role !== 'assistant') || (typeof item.content !== 'string' && !noTextYet) ||
        (item.status != null && typeof item.status !== 'string') ||
        (item.reasoning != null && typeof item.reasoning !== 'string') ||
        (item.error_message != null && typeof item.error_message !== 'string') ||
        (item.attachments != null && !Array.isArray(item.attachments))) return invalid();
    return {
      role: item.role, content: typeof item.content === 'string' ? item.content : '',
      ...(typeof item.reasoning === 'string' && item.reasoning ? { reasoning: item.reasoning } : {}),
      ...(typeof item.status === 'string' ? { status: item.status } : {}),
      ...(typeof item.error_message === 'string' ? { errorMessage: item.error_message } : {}),
      ...(Array.isArray(item.attachments) && item.attachments.length > 0 ? { hasAttachments: true } : {}),
    };
  });
  const count = optionalCount(root.message_count);
  const limit = optionalCount(root.message_limit);
  return { id, title: conversation.title, modelId, messages,
    ...(count !== null ? { messageCount: count } : {}),
    ...(limit !== null && limit > 0 ? { messageLimit: limit } : {}),
  };
}

function optionalCount(value: unknown): number | null {
  if (typeof value !== 'number' && (typeof value !== 'string' || !/^\d+$/.test(value))) return null;
  const count = Number(value);
  return Number.isSafeInteger(count) && count >= 0 ? count : null;
}

export class ApiClient {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    const url = new URL(baseUrl);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new ApiError('服务器地址必须使用 HTTP 或 HTTPS。');
    if (!url.host || url.username || url.password) throw new ApiError('服务器地址无效。');
    this.baseUrl = `${url.protocol}//${url.host}`;
  }

  private url(path: string): string {
    return /^https?:\/\//i.test(path) ? path : `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
  }

  private async request(url: string, init: RequestInit = {}, detectChatLimit = false): Promise<Response> {
    let response: Response;
    try {
      response = await fetch(toPreviewUrl(url), { ...init, credentials: 'include' });
    } catch {
      throw new ApiError('网络请求失败，请检查网络和服务器地址。');
    }
    if (!response.ok) {
      if (detectChatLimit && response.status !== 401 && response.status !== 403) {
        try {
          const data = await response.json() as { limit_reached?: unknown } | null;
          if (data && data.limit_reached === true) throw new ChatLimitReachedError(response.status);
        } catch (error) {
          if (error instanceof ChatLimitReachedError) throw error;
        }
      }
      throw new ApiError(response.status === 401 || response.status === 403
        ? '请先登录或检查访问权限。'
        : `服务器请求失败（${response.status}）。`, response.status);
    }
    return response;
  }

  private async json(path: string, init?: RequestInit): Promise<JsonValue> {
    const response = await this.request(this.url(path), init);
    try {
      return await response.json() as JsonValue;
    } catch {
      throw new ApiError('服务器未返回 JSON，会话可能已过期。', response.status);
    }
  }

  private postJson(path: string, payload: JsonValue): Promise<JsonValue> {
    return this.json(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    });
  }

  async getLoginForm(): Promise<LoginForm> {
    const response = await this.request(this.url('/login'));
    const pageUrl = response.url ? fromPreviewUrl(response.url) : this.url('/login');
    const parsed = inspectHtml(await response.text());
    const form = passwordForm(parsed.forms);
    if (!form && new URL(pageUrl).origin === SITE_ORIGIN) throw new SessionAlreadyActiveError();
    if (!form) throw new ApiError('服务器响应中未找到登录表单。');
    if (form.method !== 'post') throw new ApiError('登录表单未使用 POST。');
    const password = form.inputs.find(input => input.type === 'password' && !input.disabled)!;
    const candidates = form.inputs.filter(input => !input.disabled && (input.type === 'text' || input.type === 'email'));
    const username = candidates.find(input => /user|account|email/i.test(input.name)) || candidates[0];
    if (!username) throw new ApiError('登录表单中未找到用户名字段。');
    const fields: Record<string, string> = Object.create(null);
    const hiddenFields: [string, string][] = [];
    for (const input of form.inputs) {
      if (input.type === 'hidden' && !input.disabled) {
        fields[input.name] = input.value;
        hiddenFields.push([input.name, input.value]);
      }
    }
    const actionUrl = preserveOpaqueParameter(resolveFormAction(form.action, pageUrl), pageUrl);
    validateLoginAction(actionUrl);
    return { actionUrl, fields, hiddenFields, usernameField: username.name, passwordField: password.name };
  }

  private async getPage(path: string): Promise<ReturnType<typeof inspectHtml>> {
    const response = await this.request(this.url(path));
    const parsed = inspectHtml(await response.text());
    if (passwordForm(parsed.forms)) throw new SessionExpiredError();
    return parsed;
  }

  async hasSession(): Promise<boolean> {
    const response = await this.request(this.url('/chat'));
    const page = inspectHtml(await response.text());
    const state = chatSessionState(page);
    if (state === 'unknown') throw new ApiError('无法确认登录状态，请稍后重试。');
    return state === 'authenticated';
  }

  async getChatModels(): Promise<ModelOption[]> {
    const page = await this.getPage('/chat');
    const state = chatSessionState(page);
    if (state === 'loggedOut') throw new SessionExpiredError();
    if (state === 'unknown') throw new ApiError('无法确认登录状态，请稍后重试。');
    const select = page.selects.find(item => item.id === 'chat-model-select');
    if (!select) throw new ApiError('未找到聊天模型选择器。');
    return select.options;
  }

  private async historyRequest(url: string, init?: RequestInit): Promise<Response> {
    try {
      return await this.request(url, init);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) throw new SessionExpiredError();
      throw error;
    }
  }

  async getChatHistory(): Promise<ChatHistoryItem[]> {
    const response = await this.historyRequest(this.url('/chat'), { cache: 'no-store' });
    const html = await response.text();
    const page = inspectHtml(html);
    const pageUrl = response.url ? fromPreviewUrl(response.url) : this.url('/chat');
    if (passwordForm(page.forms) || page.chatLoginPrompt || new URL(pageUrl).origin === AUTH_ORIGIN) throw new SessionExpiredError();
    return extractChatHistory(html);
  }

  async getChatConversation(id: string): Promise<ChatConversation> {
    const validId = conversationId(id);
    const response = await this.historyRequest(this.url(`/api/chat/conversations/${validId}`), {
      headers: { Accept: 'application/json' }, cache: 'no-store',
    });
    const pageUrl = response.url ? fromPreviewUrl(response.url) : this.url(`/api/chat/conversations/${validId}`);
    if (new URL(pageUrl).origin === AUTH_ORIGIN) throw new SessionExpiredError();
    const text = await response.text();
    let data: unknown;
    try { data = JSON.parse(text); } catch {
      const page = inspectHtml(text);
      if (passwordForm(page.forms) || page.chatLoginPrompt) throw new SessionExpiredError();
      throw new ApiError('服务器未返回 JSON，会话可能已过期。', response.status);
    }
    return parseChatConversation(data, validId);
  }

  async getDebugModels(): Promise<ModelOption[]> {
    const page = await this.getPage('/');
    return page.choices.filter(choice => choice.type === 'radio' && choice.name === 'model_id' && !choice.disabled)
      .map(choice => ({ id: choice.value, label: choice.label || choice.value }));
  }

  async getDebugMistakeTypes(): Promise<ModelOption[]> {
    const page = await this.getPage('/');
    return page.choices.filter(choice => choice.type === 'checkbox' && choice.name === 'mistake_type' && !choice.disabled)
      .map(choice => ({ id: choice.value, label: choice.label || choice.value }));
  }

  async sendChat(content: string, conversationId: string | null, modelId: string): Promise<JsonValue> {
    const payload = { content, attachment_ids: [], conversation_id: conversationId === null ? null : numericId(conversationId, '会话 ID'), model_id: numericId(modelId, '模型 ID') };
    const response = await this.request(this.url('/api/chat/send'), {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload),
    }, true);
    try { return await response.json() as JsonValue; }
    catch { throw new ApiError('服务器未返回 JSON，会话可能已过期。', response.status); }
  }

  streamChat(messageId: string, onEvent: (event: ChatEvent) => void, onError: (error: Error) => void): () => void {
    const xhr = new XMLHttpRequest();
    let offset = 0;
    let buffer = '';
    let eventName = '';
    let data: string[] = [];
    let stopped = false;
    let failed = false;
    let terminalEvent = false;
    let firstLine = true;
    const fail = (message: string, status?: number) => {
      if (stopped || failed) return;
      failed = true;
      onError(new ApiError(message, status));
    };
    const line = (value: string) => {
      if (firstLine) {
        value = value.replace(/^\uFEFF/, '');
        firstLine = false;
      }
      if (!value) {
        if (data.length) {
          const event = eventName || 'message';
          if (event === 'complete' || event === 'error') terminalEvent = true;
          onEvent({ event, data: data.join('\n') });
        }
        eventName = '';
        data = [];
      } else if (!value.startsWith(':')) {
        const colon = value.indexOf(':');
        const field = colon < 0 ? value : value.slice(0, colon);
        let fieldValue = colon < 0 ? '' : value.slice(colon + 1);
        if (fieldValue.startsWith(' ')) fieldValue = fieldValue.slice(1);
        if (field === 'event') eventName = fieldValue;
        if (field === 'data') data.push(fieldValue);
      }
    };
    const read = (final = false) => {
      if (stopped || failed) return;
      if (xhr.status && (xhr.status < 200 || xhr.status >= 300)) {
        fail(xhr.status === 401 || xhr.status === 403 ? '请先登录或检查访问权限。' : `流请求失败（${xhr.status}）。`, xhr.status);
        return;
      }
      const contentType = xhr.getResponseHeader('Content-Type');
      if (contentType && !contentType.toLowerCase().includes('text/event-stream')) {
        fail('服务器未返回事件流，会话可能已过期。', xhr.status);
        return;
      }
      const text = xhr.responseText || '';
      buffer += text.slice(offset);
      offset = text.length;
      let start = 0;
      for (let i = 0; i < buffer.length; i++) {
        if (buffer[i] !== '\n' && buffer[i] !== '\r') continue;
        if (buffer[i] === '\r' && i === buffer.length - 1 && !final) break;
        line(buffer.slice(start, i));
        if (buffer[i] === '\r' && buffer[i + 1] === '\n') i++;
        start = i + 1;
      }
      buffer = buffer.slice(start);
    };
    xhr.open('GET', toPreviewUrl(this.url(`/api/chat/messages/${encodeURIComponent(messageId)}/stream`)), true);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Accept', 'text/event-stream');
    xhr.onprogress = () => read();
    xhr.onload = () => {
      if (!xhr.status) fail('流连接失败。');
      else {
        read(true);
        if (!terminalEvent) fail('流在完成前已结束。');
      }
    };
    xhr.onerror = () => fail('流连接失败。');
    xhr.ontimeout = () => fail('流连接超时。');
    xhr.send();
    return () => {
      stopped = true;
      xhr.abort();
    };
  }

  getModelStatus(): Promise<JsonValue> {
    return this.json('/api/model-status');
  }

  async getAccount(): Promise<AccountInfo> {
    const response = await this.request(this.url('/account'));
    const pageUrl = response.url ? fromPreviewUrl(response.url) : this.url('/account');
    const html = await response.text();
    const page = inspectHtml(html);
    if (passwordForm(page.forms) || new URL(pageUrl).origin === AUTH_ORIGIN) throw new SessionExpiredError();
    const url = new URL(pageUrl);
    if (url.origin !== SITE_ORIGIN || url.pathname !== '/account') throw new ApiError('无法加载账户页面，请稍后重试。');
    const profile = profileAccountInfo(html);
    if (profile.found) return profile.info;
    const sections = extractAccountSections(html);
    if (!sections.length) throw new ApiError('账户页面没有可显示的信息，网站可能已更新。');
    return accountInfo(sections);
  }

  getQuota(): Promise<JsonValue> {
    return this.json('/api/chat/quota', { headers: { Accept: 'application/json' }, cache: 'no-store' });
  }

  async logout(): Promise<void> {
    // End the unified-auth session first so the site's logout cannot silently
    // sign in again while following redirects. Both requests are user-initiated.
    for (const url of [`${AUTH_ORIGIN}/logout`, this.url('/logout')]) {
      let response: Response;
      try {
        response = await fetch(toPreviewUrl(url), { method: 'GET', credentials: 'include', redirect: 'manual' });
      } catch {
        throw new ApiError('退出请求失败，请检查网络后重试。');
      }
      // Browsers expose manual redirects as opaque responses (status 0).
      if (response.status >= 400) throw new ApiError(`退出请求失败（${response.status}）。`);
    }
    if (await this.hasSession()) throw new ApiError('退出后仍检测到有效会话，请重试。');
    try {
      await this.getLoginForm();
    } catch (error) {
      if (error instanceof SessionAlreadyActiveError) throw new ApiError('统一认证仍保持登录，无法确认退出，请重试。');
      throw error;
    }
  }

  createDebugTask(payload: JsonValue): Promise<JsonValue> {
    return this.postJson('/api/add_task', payload);
  }

  getDebugProgress(recordId: string): Promise<JsonValue> {
    return this.json(`/api/records/${encodeURIComponent(recordId)}/progress`);
  }
}
