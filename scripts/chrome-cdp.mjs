import { writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';

const endpoint = '127.0.0.1:9222';
const help = `用法
  node scripts/chrome-cdp.mjs list
  node scripts/chrome-cdp.mjs <分頁 ID> watch [秒數]
  node scripts/chrome-cdp.mjs <分頁 ID> inspect <CSS 選擇器>
  node scripts/chrome-cdp.mjs <分頁 ID> click <CSS 選擇器> [--confirmed]
  node scripts/chrome-cdp.mjs <分頁 ID> type <CSS 選擇器> <文字>
  node scripts/chrome-cdp.mjs <分頁 ID> get <同源 API 路徑>
  node scripts/chrome-cdp.mjs <分頁 ID> eval <JavaScript 表達式>
  node scripts/chrome-cdp.mjs <分頁 ID> screenshot <檔案.png>

watch 預設監看 20 秒，可在這段時間重現操作。遇到網路錯誤時會顯示狀態，並附上可取得的 JSON 或純文字回應摘要。
新增、修改、刪除資料或送出表單前，先列出操作並取得使用者確認。點擊表單的送出按鈕時，確認後才加 --confirmed。
eval 會直接在頁面執行 JavaScript。只使用已檢查的表達式，避免讀取憑證。type 可替換一般文字欄位的內容。
先確認截圖範圍內可見的內容適合存成檔案。`;

const sensitiveName = /authorization|cookie|pass(?:word|wd|phrase)|secret|token|csrf|xsrf|api[-_ ]?key|credential/i;
const credentialInText = /\b(?:authorization|(?:set[-_ ])?cookie|(?:[\w-]+[-_])?token|password|passwd|passphrase|(?:[\w-]+[-_])?secret|[\w-]*csrf[\w-]*|[\w-]*xsrf[\w-]*|api[-_ ]?key|credentials?)["']?\s*[:=]|\b(?:bearer|basic)\s+[A-Za-z0-9+/_=.-]{6,}|\beyJ[\w-]{10,}/i;

function displayUrl(value) {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return url.protocol;
    const segments = url.pathname.split('/');
    const sensitiveSegment = segments.findIndex((segment) => {
      const decoded = decodeURIComponent(segment);
      return sensitiveName.test(decoded) || credentialInText.test(decoded);
    });
    const path = sensitiveSegment < 0 ? url.pathname : `${segments.slice(0, sensitiveSegment).join('/')}/[已遮蔽]`;
    return `${url.origin}${path}`;
  } catch {
    return '[網址無法顯示]';
  }
}

function displayText(value) {
  const text = value.replace(/https?:\/\/[^\s"'<>]+/gi, displayUrl);
  if (credentialInText.test(text)) return '[已遮蔽]';
  return text.length > 800 ? `${text.slice(0, 800)}…` : text;
}

function displayValue(value, depth = 0) {
  if (typeof value === 'string') return displayText(value);
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 5) return '[略]';
  if (Array.isArray(value)) return value.slice(0, 30).map((item) => displayValue(item, depth + 1));
  return Object.fromEntries(Object.keys(value).slice(0, 30).map((key) => [
    displayText(key),
    sensitiveName.test(key) || /headers/i.test(key) ? '[已遮蔽]' : displayValue(value[key], depth + 1),
  ]));
}

function responsePreview(body, mimeType) {
  if (/[/+]json\b/i.test(mimeType)) {
    try {
      return displayValue(JSON.parse(body));
    } catch {
      return '[無法解析 JSON]';
    }
  }
  if (/^text\/plain\b/i.test(mimeType)) {
    return displayText(body);
  }
  return '[回應格式省略]';
}

function print(value) {
  console.log(JSON.stringify(value, null, 2));
}

async function listTabs() {
  try {
    const response = await fetch(`http://${endpoint}/json/list`, {
      redirect: 'error',
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw new Error();
    const targets = await response.json();
    return targets.filter(({ type, url, id, webSocketDebuggerUrl }) =>
      type === 'page' && /^https?:\/\//i.test(url) && /^[\da-f]+$/i.test(id) &&
      webSocketDebuggerUrl === `ws://${endpoint}/devtools/page/${id}`,
    );
  } catch {
    throw new Error(`無法連接 ${endpoint}。請確認 Chrome 測試視窗已啟用除錯埠。`);
  }
}

async function connect(address, onEvent) {
  const socket = new WebSocket(address);
  const pending = new Map();
  let nextId = 0;
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data, (key, value) =>
      /^(?:headers|headersText|requestHeaders|requestHeadersText|postData|postDataEntries|associatedCookies|blockedCookies|exemptedCookies|cookieLine)$/i.test(key)
        ? undefined : value,
    );
    const call = pending.get(message.id);
    if (call) {
      clearTimeout(call.timeout);
      pending.delete(message.id);
      if (message.error) call.reject(new Error(`${call.method} 失敗（${message.error.code}）`));
      else call.resolve(message.result);
    }
    if (message.method && message.params) onEvent?.(message.method, message.params);
  });
  socket.addEventListener('close', () => {
    for (const call of pending.values()) {
      clearTimeout(call.timeout);
      call.reject(new Error('Chrome 除錯連線已中斷。'));
    }
    pending.clear();
  });
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Chrome WebSocket 連線逾時。')), 3000);
      socket.addEventListener('open', () => { clearTimeout(timeout); resolve(); }, { once: true });
      socket.addEventListener('error', () => {
        clearTimeout(timeout);
        reject(new Error('Chrome WebSocket 連線失敗。'));
      }, { once: true });
    });
  } catch (error) {
    socket.close();
    throw error;
  }
  return {
    close: () => socket.close(),
    send(method, params = {}) {
      return new Promise((resolve, reject) => {
        if (socket.readyState !== WebSocket.OPEN) throw new Error('Chrome 除錯連線已中斷。');
        const id = ++nextId;
        const timeout = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`${method} 逾時。`));
        }, 5000);
        pending.set(id, { method, resolve, reject, timeout });
        socket.send(JSON.stringify({ id, method, params }));
      });
    },
  };
}

async function watch(address, seconds) {
  const requests = new Map();
  const bodyReads = new Set();
  let session;
  function onEvent(method, event) {
    const { requestId } = event;
    const request = requests.get(requestId);
    switch (method) {
      case 'Runtime.consoleAPICalled': {
        const sensitive = event.args.some(({ value }) => typeof value === 'string' && sensitiveName.test(value));
        const args = sensitive ? ['[已遮蔽]'] : event.args.map((arg) =>
          'value' in arg ? displayValue(arg.value) : `[${arg.className ?? arg.type}]`,
        );
        print({ console: event.type, args });
        break;
      }
      case 'Runtime.exceptionThrown': {
        const { text, exception, url, lineNumber } = event.exceptionDetails;
        const description = (exception?.description ?? text).split('\n', 1)[0];
        print({ exception: displayText(description), url: url && displayUrl(url), line: lineNumber + 1 });
        break;
      }
      case 'Log.entryAdded':
        print({ log: event.entry.level, text: displayText(event.entry.text) });
        break;
      case 'Network.requestWillBeSent':
        if (event.redirectResponse) {
          const { url, status } = event.redirectResponse;
          if (status < 200 || status >= 300) print({ method: request?.method, status, url: displayUrl(url), response: '[轉址回應略過]' });
        }
        requests.set(requestId, { method: event.request.method, url: displayUrl(event.request.url) });
        break;
      case 'Network.responseReceived': {
        const { url, status, mimeType } = event.response;
        requests.set(requestId, { ...request, url: displayUrl(url), status, mimeType });
        break;
      }
      case 'Network.loadingFailed':
        requests.delete(requestId);
        print({ ...request, failed: displayText(event.errorText), canceled: event.canceled ?? false });
        break;
      case 'Network.loadingFinished': {
        requests.delete(requestId);
        if (!request?.status || (request.status >= 200 && request.status < 300)) break;
        const { mimeType, ...info } = request;
        if (!/[/+]json\b|^text\/plain\b/i.test(mimeType)) {
          print({ ...info, response: '[回應格式省略]' });
          break;
        }
        const read = session.send('Network.getResponseBody', { requestId }).then(({ body, base64Encoded }) => {
          print({ ...info, response: base64Encoded ? '[編碼回應省略]' : responsePreview(body, mimeType) });
        }).catch(() => print({ ...info, response: '[回應內容無法取得]' }));
        bodyReads.add(read);
        void read.finally(() => bodyReads.delete(read));
        break;
      }
    }
  }

  session = await connect(address, onEvent);
  try {
    await Promise.all([
      session.send('Runtime.enable'),
      session.send('Log.enable'),
      session.send('Network.enable', { maxPostDataSize: 0, maxResourceBufferSize: 64 * 1024, maxTotalBufferSize: 2 * 1024 * 1024 }),
    ]);
    console.error(`正在監看 ${seconds} 秒，可以開始重現操作。`);
    await delay(seconds * 1000);
  } finally {
    session.close();
    await Promise.allSettled(bodyReads);
  }
}

async function evaluate(session, expression) {
  const { result, exceptionDetails } = await session.send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (exceptionDetails) throw new Error(displayText(exceptionDetails.exception?.description ?? exceptionDetails.text));
  return result.value;
}

// These functions run in the selected Chrome tab.
function inspect(selector) {
  return Array.from(document.querySelectorAll(selector)).filter((element) =>
    element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
    !element.matches('input[type=password], script, style, noscript'),
  ).slice(0, 20).map((element) => ({
    tag: element.localName,
    id: element.id,
    role: element.getAttribute('role'),
    text: (element.innerText ?? '').trim().slice(0, 800),
  }));
}

function prepareInput(selector, action, confirmed) {
  const matches = document.querySelectorAll(selector);
  if (matches.length !== 1) throw new Error('請指定只符合一個元素的 CSS 選擇器。');
  const element = matches[0];
  if (!element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
      element.matches(':disabled, input[type=password]')) {
    throw new Error('元素不可見、已停用或屬於密碼欄位。');
  }
  if (action === 'type') {
    if (!element.matches('textarea, input:is([type=text], [type=search], [type=email], [type=tel], [type=url], :not([type]))') ||
        element.readOnly || /pass|secret|token|csrf|xsrf|credential|api[-_ ]?key|otp/i.test(`${element.name} ${element.id}`) ||
        /password|one-time-code/i.test(element.autocomplete)) {
      throw new Error('只可輸入一般可編輯的文字欄位。');
    }
    element.focus();
    if (document.activeElement !== element) throw new Error('欄位無法取得焦點。');
    element.select();
    return null;
  }
  const control = element.closest('button, input');
  if (control?.form && ['submit', 'image'].includes(control.type) && !confirmed) {
    throw new Error('這個按鈕會送出表單。請先取得確認，再使用 --confirmed。');
  }
  element.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  const rect = element.getBoundingClientRect();
  const left = Math.max(0, rect.left);
  const right = Math.min(innerWidth, rect.right);
  const top = Math.max(0, rect.top);
  const bottom = Math.min(innerHeight, rect.bottom);
  const x = (left + right) / 2;
  const y = (top + bottom) / 2;
  if (left >= right || top >= bottom || !element.contains(document.elementFromPoint(x, y))) {
    throw new Error('元素的點擊位置被遮住或在畫面之外。');
  }
  return { x, y };
}

async function get(path) {
  const url = new URL(path, location.href);
  if (url.origin !== location.origin || url.username || url.password || !['http:', 'https:'].includes(url.protocol)) {
    throw new Error('GET 只接受同源的 HTTP 或 HTTPS 網址。');
  }
  const response = await fetch(url, { credentials: 'same-origin', redirect: 'error' });
  const mimeType = response.headers.get('content-type') ?? '';
  const body = /[/+]json\b|^text\/plain\b/i.test(mimeType) ? await response.text() : '';
  return { status: response.status, mimeType, body: body.length <= 65536 ? body : null };
}

function pageCall(fn, ...args) {
  return `(${fn.toString()})(${args.map((arg) => JSON.stringify(arg)).join(', ')})`;
}

async function main([tabId, action, ...args]) {
  if (!tabId || tabId === '--help') {
    console.log(help);
    return;
  }
  if (tabId === 'list' && !action) {
    print((await listTabs()).map(({ id, url }) => ({ id, url: displayUrl(url) })));
    return;
  }

  const [value, extra] = args;
  const valid = {
    watch: args.length <= 1 && /^\d+$/.test(value ?? '20') && Number(value ?? '20') >= 1 && Number(value ?? '20') <= 300,
    inspect: args.length === 1 && Boolean(value),
    click: Boolean(value) && (args.length === 1 || (args.length === 2 && extra === '--confirmed')),
    type: args.length === 2 && Boolean(value),
    get: args.length === 1 && Boolean(value),
    eval: args.length === 1 && Boolean(value),
    screenshot: args.length === 1 && /\.png$/i.test(value),
  };
  if (!Object.hasOwn(valid, action) || !valid[action]) throw new Error('指令或參數有誤。請執行 --help 查詢用法。');
  const tab = (await listTabs()).find(({ id }) => id.toLowerCase() === tabId.toLowerCase());
  if (!tab) throw new Error('找不到指定的分頁。請執行 list 取得 HTTP 或 HTTPS 分頁 ID。');
  if (action === 'watch') {
    await watch(tab.webSocketDebuggerUrl, Number(value ?? '20'));
    return;
  }

  const session = await connect(tab.webSocketDebuggerUrl);
  try {
    switch (action) {
      case 'inspect':
        print(displayValue(await evaluate(session, pageCall(inspect, value))));
        break;
      case 'click': {
        const point = await evaluate(session, pageCall(prepareInput, value, action, extra === '--confirmed'));
        const mouse = { ...point, button: 'left', clickCount: 1 };
        await session.send('Input.dispatchMouseEvent', { ...mouse, type: 'mousePressed' });
        await session.send('Input.dispatchMouseEvent', { ...mouse, type: 'mouseReleased' });
        print({ clicked: true });
        break;
      }
      case 'type':
        await evaluate(session, pageCall(prepareInput, value, action, false));
        await session.send('Input.insertText', { text: extra });
        print({ typed: true });
        break;
      case 'get': {
        const { status, mimeType, body } = await evaluate(session, pageCall(get, value));
        print({ status, response: body === null ? '[回應過大]' : responsePreview(body, mimeType) });
        break;
      }
      case 'eval':
        print(displayValue(await evaluate(session, value)) ?? null);
        break;
      case 'screenshot': {
        const { data } = await session.send('Page.captureScreenshot', { format: 'png' });
        await writeFile(value, Buffer.from(data, 'base64'), { flag: 'wx' });
        print({ screenshot: value });
        break;
      }
    }
  } finally {
    session.close();
  }
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(displayText(error.message));
  process.exitCode = 1;
}
