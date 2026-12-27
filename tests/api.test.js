import { afterEach, describe, expect, test } from 'bun:test';
import { ApiClient, ApiError, ChatLimitReachedError, SessionAlreadyActiveError, SessionExpiredError } from '../src/api';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; delete globalThis.__OI_DEBUG_PREVIEW_ORIGIN__; });

function reply(body, url, type = 'text/html') {
  const response = new Response(body, { status: 200, headers: { 'Content-Type': type } });
  Object.defineProperty(response, 'url', { value: url });
  return response;
}

describe('OI Debug API client', () => {
  test('loads the real auth form when confirming sign-out', async () => {
    const calls = [];
    globalThis.fetch = async (url, init) => {
      calls.push([String(url), init]);
      if (String(url).endsWith('/login')) return reply('<form method="post"><input name="p" type="hidden" value="opaque"><input name="username" type="text"><input name="password" type="password"></form>', 'https://auth.mywwzh.top/login?p=opaque');
      return reply('{"success":true,"captcha_id":"id","image":"AA==","starting_angle":10}', String(url), 'application/json');
    };
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    const form = await client.getLoginForm();
    expect(form.actionUrl).toBe('https://auth.mywwzh.top/login?p=opaque');
    expect(form.fields.p).toBe('opaque');
    expect(calls[0][0]).toBe('https://oi-debug.mywwzh.top/login');
    expect(calls[0][1].credentials).toBe('include');
  });

  test('uses the loopback proxy while preserving the canonical auth form URL', async () => {
    globalThis.__OI_DEBUG_PREVIEW_ORIGIN__ = 'http://127.0.0.1:5173';
    const calls = [];
    globalThis.fetch = async (url) => {
      calls.push(String(url));
      return reply('<form method="post"><input name="username"><input name="password" type="password"></form>', 'http://127.0.0.1:5173/__oi_proxy/auth/login?p=opaque');
    };
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    const form = await client.getLoginForm();
    expect(calls).toEqual(['http://127.0.0.1:5173/__oi_proxy/site/login']);
    expect(form.actionUrl).toBe('https://auth.mywwzh.top/login?p=opaque');
  });

  test('rejects an unexpected login form action before transmitting credentials', async () => {
    let count = 0;
    globalThis.fetch = async () => {
      count++;
      return reply('<form method="post" action="https://other.example/login"><input name="username"><input name="password" type="password"></form>', 'https://auth.mywwzh.top/login?p=x');
    };
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    await expect(client.getLoginForm()).rejects.toThrow('登录表单指向了意外的认证地址');
    expect(count).toBe(1);
  });

  test('detects an existing session from the authenticated chat page', async () => {
    globalThis.fetch = async url => reply('<select id="chat-model-select"><option value="3">模型</option></select>', String(url));
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    expect(await client.hasSession()).toBe(true);
  });

  test('detects a logged-out chat page without confusing it with a server error', async () => {
    globalThis.fetch = async url => reply('<section class="empty-card chat-login-card"><a href="/login?next=/chat">登录</a></section>', String(url));
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    expect(await client.hasSession()).toBe(false);
    globalThis.fetch = async url => reply('<h1>维护中</h1>', String(url));
    await expect(client.hasSession()).rejects.toThrow('无法确认登录状态');
    globalThis.fetch = async url => reply('<select id="chat-model-select"></select><section class="chat-login-card"></section>', String(url));
    await expect(client.hasSession()).rejects.toThrow('无法确认登录状态');
  });

  test('identifies an SSO redirect back to the main site instead of treating it as a broken login form', async () => {
    globalThis.fetch = async () => reply('<h1>首页</h1>', 'https://oi-debug.mywwzh.top/');
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    await expect(client.getLoginForm()).rejects.toBeInstanceOf(SessionAlreadyActiveError);
  });

  test('extracts available chat models and debug choices from server HTML', async () => {
    globalThis.fetch = async url => reply(String(url).endsWith('/chat')
      ? '<select id="chat-model-select"><option value="3">Model A</option><option disabled value="4">Unavailable</option></select>'
      : '<form><label><input type="radio" name="model_id" value="7">Model B</label><label><input type="checkbox" name="mistake_type" value="wa">Wrong Answer</label></form>', String(url));
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    expect(await client.getChatModels()).toEqual([{ id: '3', label: 'Model A' }]);
    expect(await client.getDebugModels()).toEqual([{ id: '7', label: 'Model B' }]);
    expect(await client.getDebugMistakeTypes()).toEqual([{ id: 'wa', label: 'Wrong Answer' }]);
  });

  test('reads the profile panel heading and expiry without taking page quota', async () => {
    globalThis.fetch = async url => reply('<main><div class="account-grid"><section class="panel profile-panel"><div class="avatar large">T</div><div><h2>TestUser</h2><p>test@example.com</p><p class="subscription-expiry">订阅到期：2027-01-03</p><span class="group-pill">Pro + 订阅</span></div></section><section class="panel usage-panel"><h2>30 天额度</h2><strong>53.5%</strong></section><section class="panel quota-reset-panel"><h2>可用重置卡</h2><p>到期时间：2026-12-31</p></section></div></main>', String(url));
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    expect(await client.getAccount()).toEqual({ username: 'TestUser', subscriptionExpiresAt: '2027-01-03' });
  });

  test('does not take quota or reset-card details when the profile expiry is absent', async () => {
    globalThis.fetch = async url => reply('<main><section class="panel profile-panel"><h2>TestUser</h2></section><section class="quota-reset-panel"><h2>重置卡</h2><p>到期时间：2026-12-31</p></section></main>', String(url));
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    expect(await client.getAccount()).toEqual({ username: 'TestUser', subscriptionExpiresAt: null });
  });

  test('matches only username and subscription expiry from the account page', async () => {
    globalThis.fetch = async url => reply('<header>导航</header><main><h1>订阅与用量</h1><section><h2>账号信息</h2><div>用户名：<strong>测试用户</strong></div></section><section><h2>当前订阅</h2><div>套餐：<strong>Lite</strong></div><p>有效期至 2027-01-01</p><div>月度用量：99%</div><script>secret</script><div class="hidden">不显示</div></section></main>', String(url));
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    expect(await client.getAccount()).toEqual({ username: '测试用户', subscriptionExpiresAt: '2027-01-01' });
  });

  test('matches separated labels and ignores reset-card expiry', async () => {
    globalThis.fetch = async url => reply('<main><h2>账户</h2><div>账号名称</div><div>示例账户</div><h2>重置卡</h2><div>到期时间：2026-12-31</div><h2>当前订阅</h2><div>订阅到期时间</div><div>2027-02-03 12:00:00</div></main>', String(url));
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    expect(await client.getAccount()).toEqual({ username: '示例账户', subscriptionExpiresAt: '2027-02-03 12:00:00' });
  });

  test('does not invent account fields when no matching labels are present', async () => {
    globalThis.fetch = async url => reply('<main><h2>重置卡</h2><div>到期时间：2026-12-31</div><p>五小时用量：99%</p></main>', String(url));
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    expect(await client.getAccount()).toEqual({ username: null, subscriptionExpiresAt: null });
  });

  test('ends unified auth and site sessions and confirms logout', async () => {
    const calls = [];
    globalThis.fetch = async (url, init) => {
      calls.push([String(url), init]);
      if (String(url).endsWith('/logout')) return new Response(null, { status: 302 });
      if (String(url).endsWith('/chat')) return reply('<section class="chat-login-card">登录</section>', String(url));
      return reply('<form method="post"><input name="username"><input name="password" type="password"></form>', 'https://auth.mywwzh.top/login?p=opaque');
    };
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    await client.logout();
    expect(calls.map(([url]) => url)).toEqual(['https://auth.mywwzh.top/logout', 'https://oi-debug.mywwzh.top/logout', 'https://oi-debug.mywwzh.top/chat', 'https://oi-debug.mywwzh.top/login']);
    expect(calls[0][1].redirect).toBe('manual');
    expect(calls.every(([, init]) => init.credentials === 'include')).toBe(true);
  });

  test('does not claim logout succeeded if the website is still signed in', async () => {
    globalThis.fetch = async (url) => String(url).endsWith('/logout')
      ? new Response(null, { status: 302 })
      : reply('<select id="chat-model-select"></select>', String(url));
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    await expect(client.logout()).rejects.toThrow('仍检测到有效会话');
  });

  test('loads history rows including grouped rows and decoded special characters', async () => {
    const calls = [];
    globalThis.fetch = async (url, init) => {
      calls.push([String(url), init]);
      return reply('<div class="chat-history-row" data-conversation-id="99"><button class="chat-history-item">外部</button></div><div id="chat-history-list"><div class="chat-group"><div class="chat-group-body"><div class="chat-history-row active" data-conversation-id="12"><button class="chat-history-item"><i></i><span>甲 &amp; &lt;乙&gt; &#39;引用&#39;</span></button><button>删除</button></div></div></div><div class="chat-history-row" data-conversation-id="13"><button class="chat-history-item"><span>第二 <b>对话</b></span></button></div></div>', String(url));
    };
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    expect(await client.getChatHistory()).toEqual([{ id: '12', title: "甲 & <乙> '引用'" }, { id: '13', title: '第二 对话' }]);
    expect(calls[0][0]).toBe('https://oi-debug.mywwzh.top/chat');
    expect(calls[0][1].credentials).toBe('include');
  });

  test('distinguishes an empty history list from missing or malformed markup', async () => {
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    for (const [html, valid] of [
      ['<div id="chat-history-list"><div class="chat-group"></div></div>', true],
      ['<main>维护中</main>', false],
      ['<div id="chat-history-list"><div class="chat-history-row" data-conversation-id="0"><button class="chat-history-item">x</button></div></div>', false],
      ['<div id="chat-history-list"><div class="chat-history-row" data-conversation-id="1"></div></div>', false],
      ['<div id="chat-history-list"></div><div id="chat-history-list"></div>', false],
    ]) {
      globalThis.fetch = async url => reply(html, String(url));
      if (valid) expect(await client.getChatHistory()).toEqual([]);
      else await expect(client.getChatHistory()).rejects.toBeInstanceOf(ApiError);
    }
  });

  test('reports expired history and detail sessions without exposing response contents', async () => {
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    for (const html of ['<section class="chat-login-card">secret</section>', '<form><input type="password" name="password"></form>']) {
      globalThis.fetch = async url => reply(html, String(url));
      await expect(client.getChatHistory()).rejects.toBeInstanceOf(SessionExpiredError);
      await expect(client.getChatConversation('1')).rejects.toBeInstanceOf(SessionExpiredError);
    }
    globalThis.fetch = async () => reply('<h1>login</h1>', 'https://auth.mywwzh.top/login');
    await expect(client.getChatHistory()).rejects.toBeInstanceOf(SessionExpiredError);
    await expect(client.getChatConversation('1')).rejects.toBeInstanceOf(SessionExpiredError);
  });

  test('loads typed conversation details and preserves generating and failed statuses', async () => {
    let call;
    globalThis.fetch = async (url, init) => {
      call = [String(url), init];
      return reply(JSON.stringify({ conversation: { id: 12, title: '标题', model_id: 3 }, messages: [
        { role: 'user', content: '你好', status: null },
        { role: 'assistant', content: '部分回答', reasoning: '分析过程', status: 'generating', error_message: null },
        { role: 'assistant', content: '', status: 'failed', error_message: '连接失败' },
      ] }), String(url), 'application/json');
    };
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    expect(await client.getChatConversation('12')).toEqual({ id: '12', title: '标题', modelId: '3', messages: [
      { role: 'user', content: '你好' },
      { role: 'assistant', content: '部分回答', reasoning: '分析过程', status: 'generating' },
      { role: 'assistant', content: '', status: 'failed', errorMessage: '连接失败' },
    ] });
    expect(call[0]).toBe('https://oi-debug.mywwzh.top/api/chat/conversations/12');
    expect(call[1].credentials).toBe('include');
    expect(call[1].headers.Accept).toBe('application/json');
    expect(call[1].cache).toBe('no-store');
    globalThis.fetch = async url => reply('{"conversation":{"id":"12","title":"","model_id":null},"messages":[]}', String(url), 'application/json');
    expect(await client.getChatConversation('12')).toEqual({ id: '12', title: '', modelId: null, messages: [] });
    globalThis.fetch = async url => reply(JSON.stringify({ conversation: { id: 12, title: '附件' }, messages: [
      { role: 'user', content: null, attachments: [{ kind: 'image' }] },
      { role: 'assistant', content: null, status: 'generating' },
    ] }), String(url), 'application/json');
    expect(await client.getChatConversation('12')).toEqual({ id: '12', title: '附件', modelId: null, messages: [
      { role: 'user', content: '', hasAttachments: true }, { role: 'assistant', content: '', status: 'generating' },
    ] });
    globalThis.fetch = async url => reply(JSON.stringify({ conversation: { id: 12, title: '标题', model_id: 3 }, messages: [], message_count: '30', message_limit: 30 }), String(url), 'application/json');
    expect(await client.getChatConversation('12')).toEqual({ id: '12', title: '标题', modelId: '3', messages: [], messageCount: 30, messageLimit: 30 });
  });

  test('rejects invalid conversation IDs before fetching and malformed detail responses', async () => {
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    let count = 0;
    globalThis.fetch = async url => { count++; return reply('{}', String(url), 'application/json'); };
    for (const id of ['', '0', '-1', '1/2', '1?x=2', ' 1', '9007199254740992']) {
      await expect(client.getChatConversation(id)).rejects.toBeInstanceOf(ApiError);
    }
    expect(count).toBe(0);
    const good = { conversation: { id: 1, title: 'title', model_id: 2 }, messages: [{ role: 'user', content: 'x' }] };
    const bad = [null, {}, { ...good, messages: null }, { ...good, conversation: { ...good.conversation, id: 2 } },
      { ...good, messages: [{ role: 'system', content: 'x' }] },
      { ...good, messages: [{ role: 'assistant', content: null }] },
      { ...good, messages: [{ role: 'assistant', content: '', reasoning: {} }] },
      { ...good, messages: [{ role: 'assistant', content: '', status: 5 }] },
      { ...good, messages: [{ role: 'assistant', content: '', error_message: {} }] }];
    for (const value of bad) {
      globalThis.fetch = async url => reply(JSON.stringify(value), String(url), 'application/json');
      await expect(client.getChatConversation('1')).rejects.toBeInstanceOf(ApiError);
    }
    globalThis.fetch = async url => reply('secret invalid json', String(url));
    await expect(client.getChatConversation('1')).rejects.toThrow('服务器未返回 JSON');
    globalThis.fetch = async () => new Response('secret', { status: 401 });
    await expect(client.getChatConversation('1')).rejects.toMatchObject({ status: 401 });
  });

  test('reports an explicit chat limit without exposing an upstream error body', async () => {
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    globalThis.fetch = async () => new Response(JSON.stringify({ limit_reached: true, msg: 'sensitive' }), { status: 400 });
    await expect(client.sendChat('hello', '9', '3')).rejects.toBeInstanceOf(ChatLimitReachedError);
    await expect(client.sendChat('hello', '9', '3')).rejects.toThrow('此对话已达到消息上限');
    globalThis.fetch = async () => new Response(JSON.stringify({ limit_reached: false, msg: 'sensitive' }), { status: 400 });
    await expect(client.sendChat('hello', '9', '3')).rejects.toThrow('服务器请求失败（400）');
  });

  test('posts a chat message with numeric model and conversation IDs', async () => {
    let body;
    globalThis.fetch = async (url, init) => { body = JSON.parse(init.body); return reply('{"message_id":42,"conversation_id":9}', String(url), 'application/json'); };
    const client = new ApiClient('https://oi-debug.mywwzh.top');
    await client.sendChat('hello', '9', '3');
    expect(body).toEqual({ content: 'hello', attachment_ids: [], conversation_id: 9, model_id: 3 });
  });
});
