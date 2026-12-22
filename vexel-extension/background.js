const HOST = 'com.vexel.core';

let port = null;
let nextId = 1;
let lastError = '';
const pending = new Map();

function resetState() {
  // Host/xray умер -> системный прокси нужно снять, иначе пропадёт интернет
  chrome.proxy.settings.clear({ scope: 'regular' });
  chrome.storage.local.set({ isConnected: false });
}

function failPending(message) {
  for (const w of pending.values()) {
    clearTimeout(w.timer);
    w.reject(new Error(message));
  }
  pending.clear();
}

function startHost() {
  if (port) return;
  lastError = '';
  const p = chrome.runtime.connectNative(HOST);
  port = p;

  p.onMessage.addListener((m) => {
    if (m && m.event === 'xray-exit') { resetState(); return; }
    const w = m && pending.get(m.id);
    if (!w) return;
    pending.delete(m.id);
    clearTimeout(w.timer);
    w.resolve(m);
  });

  p.onDisconnect.addListener(() => {
    const err = chrome.runtime.lastError;
    if (err) lastError = err.message;
    port = null;
    failPending(hostErrorText());
    resetState();
  });
}

function hostErrorText() {
  if (/not found|forbidden/i.test(lastError)) {
    return 'Vexel Core не установлен. Запусти VexelCore-Setup.exe';
  }
  return lastError || 'Vexel Core остановлен';
}

function call(cmd, payload, timeoutMs = 20000) {
  startHost();
  return new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error('Timeout'));
    }, timeoutMs);
    pending.set(id, { resolve, reject, timer });
    try {
      port.postMessage({ id, cmd, payload });
    } catch (e) {
      pending.delete(id);
      clearTimeout(timer);
      reject(e);
    }
  });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.type !== 'bridge') return;
  // disconnect не должен без нужды запускать exe
  if (msg.cmd === 'disconnect' && !port) {
    sendResponse({ status: 'ok' });
    return;
  }
  call(msg.cmd, msg.payload)
    .then(sendResponse)
    .catch((e) => sendResponse({ status: 'error', message: e.message }));
  return true; // async response
});

// После перезапуска браузера / обновления расширения xray уже не работает
chrome.runtime.onStartup.addListener(resetState);
chrome.runtime.onInstalled.addListener(resetState);
