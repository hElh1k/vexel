let isConnected = false;
let subscriptions = [];
let activeSubId = null;
let selectedServerIndex = 0;
let activeColorTarget = null;
let hsvState = { h: 270, s: 0.3, v: 1 };

const DEFAULT_COLORS = {
  bgColor: '#141218',
  btnColor: '#D0BCFF',
  cardColor: '#211F26'
};

let settings = {
  lang: 'ru',
  style: 'md3',
  bgEffect: 'none',
  bgColor: DEFAULT_COLORS.bgColor,
  btnColor: DEFAULT_COLORS.btnColor,
  cardColor: DEFAULT_COLORS.cardColor,
  bypass: 'vk.com, yandex.ru, sberbank.ru, gosuslugi.ru'
};

// Связь с VexelCore.exe идёт через background.js (Native Messaging), HTTP-порта больше нет
async function bridgeCall(cmd, payload) {
  const r = await chrome.runtime.sendMessage({ type: 'bridge', cmd, payload });
  if (!r) throw new Error('Vexel Core не отвечает');
  if (r.status === 'error') throw new Error(r.message || 'Vexel Core error');
  return r;
}

const I18N = {
  ru: {
    addSubBtn: '+ Подписка', noSubs: 'Нет сохраненных подписок', namePh: 'Название (необязательно)...',
    urlPh: 'Ссылка https:// или ключ vless://...', addBtn: 'Добавить', pasteBtn: 'Из буфера',
    serversTitle: 'Серверы', pingBtn: '⚡ Пинг', connectBtn: 'Подключиться', disconnectBtn: 'Отключиться',
    ready: 'Готов к работе', disconnected: 'Отключено', connectedTo: 'Подключено: ',
    styleLabel: 'Стиль оформления', bgEffectLabel: 'Эффект на фоне',
    effNone: 'Нет', effBokeh: 'Шарики', effStars: 'Звёзды', effAurora: 'Волны',
    colorsLabel: 'Цвета элементов', bgColorName: 'Фон',
    btnColorName: 'Кнопки', cardColorName: 'Карточки', langLabel: 'Язык интерфейса',
    bypassLabel: 'Сайты-исключения (напрямую без VPN)', resetBtn: 'Сброс', saveBackBtn: 'Сохранить'
  },
  en: {
    addSubBtn: '+ Add Sub', noSubs: 'No saved subscriptions', namePh: 'Name (optional)...',
    urlPh: 'Subscription URL or vless:// key...', addBtn: 'Add', pasteBtn: 'From Clipboard',
    serversTitle: 'Servers', pingBtn: '⚡ Ping', connectBtn: 'Connect', disconnectBtn: 'Disconnect',
    ready: 'Ready to connect', disconnected: 'Disconnected', connectedTo: 'Connected: ',
    styleLabel: 'UI Design Style', bgEffectLabel: 'Background Effect',
    effNone: 'None', effBokeh: 'Bubbles', effStars: 'Stars', effAurora: 'Waves',
    colorsLabel: 'Element Colors', bgColorName: 'Background',
    btnColorName: 'Buttons', cardColorName: 'Cards', langLabel: 'Interface Language',
    bypassLabel: 'Bypass Domains (Direct without VPN)', resetBtn: 'Reset', saveBackBtn: 'Save'
  },
  zh: {
    addSubBtn: '+ 添加订阅', noSubs: '暂无保存的订阅', namePh: '名称（可选）...',
    urlPh: '订阅链接 https:// 或 vless:// 密钥...', addBtn: '添加', pasteBtn: '从剪贴板导入',
    serversTitle: '服务器列表', pingBtn: '⚡ 测速', connectBtn: '连接', disconnectBtn: '断开连接',
    ready: '准备就绪', disconnected: '已断开', connectedTo: '已连接: ',
    styleLabel: '界面风格', bgEffectLabel: '背景特效',
    effNone: '无', effBokeh: '气泡', effStars: '星辰', effAurora: '波浪',
    colorsLabel: '元素颜色', bgColorName: '背景',
    btnColorName: '按钮', cardColorName: '卡片', langLabel: '界面语言',
    bypassLabel: '绕过域名（直连不走代理）', resetBtn: '重置', saveBackBtn: '保存'
  }
};

const SVG_FLAGS = {
  nl: '<svg viewBox="0 0 3 2"><rect width="3" height="2" fill="#21468B"/><rect width="3" height="1.33" fill="#FFF"/><rect width="3" height="0.67" fill="#AE1C28"/></svg>',
  de: '<svg viewBox="0 0 5 3"><rect width="5" height="3" fill="#FFCE00"/><rect width="5" height="2" fill="#D00"/><rect width="5" height="1" fill="#000"/></svg>',
  pl: '<svg viewBox="0 0 8 5"><rect width="8" height="5" fill="#DC143C"/><rect width="8" height="2.5" fill="#FFF"/></svg>',
  fi: '<svg viewBox="0 0 18 11"><rect width="18" height="11" fill="#FFF"/><rect x="5" width="3" height="11" fill="#003580"/><rect y="4" width="18" height="3" fill="#003580"/></svg>',
  se: '<svg viewBox="0 0 16 10"><rect width="16" height="10" fill="#006AA7"/><rect x="5" width="2" height="10" fill="#FECC02"/><rect y="4" width="16" height="2" fill="#FECC02"/></svg>',
  fr: '<svg viewBox="0 0 3 2"><rect width="3" height="2" fill="#ED2939"/><rect width="2" height="2" fill="#FFF"/><rect width="1" height="2" fill="#002395"/></svg>',
  ee: '<svg viewBox="0 0 33 21"><rect width="33" height="21" fill="#FFF"/><rect width="33" height="14" fill="#000"/><rect width="33" height="7" fill="#0072CE"/></svg>',
  lv: '<svg viewBox="0 0 10 5"><rect width="10" height="5" fill="#9E3039"/><rect y="2" width="10" height="1" fill="#FFF"/></svg>',
  ru: '<svg viewBox="0 0 3 2"><rect width="3" height="2" fill="#D52B1E"/><rect width="3" height="1.33" fill="#0039A6"/><rect width="3" height="0.67" fill="#FFF"/></svg>',
  tr: '<svg viewBox="0 0 3 2"><rect width="3" height="2" fill="#E30A17"/><circle cx="1.15" cy="1" r="0.5" fill="#FFF"/><circle cx="1.28" cy="1" r="0.4" fill="#E30A17"/></svg>',
  jp: '<svg viewBox="0 0 3 2"><rect width="3" height="2" fill="#FFF"/><circle cx="1.5" cy="1" r="0.6" fill="#BC002D"/></svg>',
  us: '<svg viewBox="0 0 19 10"><rect width="19" height="10" fill="#B22234"/><path d="M0,1.5h19M0,3.5h19M0,5.5h19M0,7.5h19M0,9.5h19" stroke="#FFF" stroke-width="0.7"/><rect width="8" height="5.4" fill="#3C3B6E"/></svg>',
  gb: '<svg viewBox="0 0 60 30"><rect width="60" height="30" fill="#012169"/><path d="M0,0L60,30M60,0L0,30" stroke="#FFF" stroke-width="6"/><path d="M30,0v30M0,15h60" stroke="#FFF" stroke-width="10"/><path d="M30,0v30M0,15h60" stroke="#C8102E" stroke-width="6"/></svg>',
  kz: '<svg viewBox="0 0 2 1"><rect width="2" height="1" fill="#00AFCA"/><circle cx="1" cy="0.5" r="0.22" fill="#FEC50C"/></svg>'
};

function hexToRgb(hex) {
  const clean = (hex || '#000000').replace('#', '');
  return {
    r: parseInt(clean.substring(0, 2), 16) || 0,
    g: parseInt(clean.substring(2, 4), 16) || 0,
    b: parseInt(clean.substring(4, 6), 16) || 0
  };
}

function rgbToHex(r, g, b) {
  const toHex = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return '#' + toHex(r) + toHex(g) + toHex(b);
}

function hsvToHex(h, s, v) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; b = 0; }
  else if (h < 120) { r = x; g = c; b = 0; }
  else if (h < 180) { r = 0; g = c; b = x; }
  else if (h < 240) { r = 0; g = x; b = c; }
  else if (h < 300) { r = x; g = 0; b = c; }
  else { r = c; g = 0; b = x; }
  return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
}

function hexToHsv(hex) {
  const rgb = hexToRgb(hex);
  const r = rgb.r / 255, g = rgb.g / 255, b = rgb.b / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}
function shiftRgb(rgb, delta) {
  const clamp = (v) => Math.max(0, Math.min(255, v + delta));
  return 'rgb(' + clamp(rgb.r) + ',' + clamp(rgb.g) + ',' + clamp(rgb.b) + ')';
}

function applyAllColors() {
  const btn = hexToRgb(settings.btnColor || DEFAULT_COLORS.btnColor);
  const card = hexToRgb(settings.cardColor || DEFAULT_COLORS.cardColor);

  const btnLum = (0.299 * btn.r + 0.587 * btn.g + 0.114 * btn.b) / 255;
  const onPrimary = btnLum > 0.55 ? '#141218' : '#FFFFFF';

  const root = document.documentElement.style;
  root.setProperty('--bg-custom', settings.bgColor);

  root.setProperty('--primary', settings.btnColor);
  root.setProperty('--on-primary', onPrimary);
  root.setProperty('--sec-cont', 'rgba(' + btn.r + ',' + btn.g + ',' + btn.b + ', 0.24)');
  root.setProperty('--on-sec-cont', '#F4EFFA');
  root.setProperty('--tint-glow', 'rgba(' + btn.r + ',' + btn.g + ',' + btn.b + ', 0.28)');

  root.setProperty('--surf-low', shiftRgb(card, -6));
  root.setProperty('--surf', settings.cardColor);
  root.setProperty('--surf-high', shiftRgb(card, 11));
  root.setProperty('--surf-highest', shiftRgb(card, 22));

  document.getElementById('bgCircle').style.background = settings.bgColor;
  document.getElementById('btnCircle').style.background = settings.btnColor;
  document.getElementById('cardCircle').style.background = settings.cardColor;
}


// Движок фоновых эффектов на Canvas (Шарики, Звезды, Волны)
const bgCanvas = document.getElementById('bgCanvas');
const bgCtx = bgCanvas.getContext('2d');
let particles = [];
let animFrameId = null;
let waveTime = 0;

function initBgEffect() {
  if (animFrameId) cancelAnimationFrame(animFrameId);
  bgCanvas.width = 356;
  bgCanvas.height = 560;
  bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);

  if (!settings.bgEffect || settings.bgEffect === 'none') return;

  particles = [];
  const count = settings.bgEffect === 'stars' ? 45 : 14;
  for (let i = 0; i < count; i++) {
    particles.push({
      x: Math.random() * bgCanvas.width,
      y: Math.random() * bgCanvas.height,
      r: settings.bgEffect === 'stars' ? (Math.random() * 1.6 + 0.5) : (Math.random() * 22 + 10),
      vx: (Math.random() - 0.5) * (settings.bgEffect === 'stars' ? 0.15 : 0.45),
      vy: (Math.random() - 0.5) * (settings.bgEffect === 'stars' ? 0.15 : 0.45),
      phase: Math.random() * Math.PI * 2
    });
  }
  renderBgEffect();
}

function renderBgEffect() {
  bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
  const btn = hexToRgb(settings.btnColor || '#D0BCFF');

  if (settings.bgEffect === 'bokeh') {
    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < -30) p.x = bgCanvas.width + 30;
      if (p.x > bgCanvas.width + 30) p.x = -30;
      if (p.y < -30) p.y = bgCanvas.height + 30;
      if (p.y > bgCanvas.height + 30) p.y = -30;

      const grad = bgCtx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r);
      grad.addColorStop(0, 'rgba(' + btn.r + ',' + btn.g + ',' + btn.b + ', 0.26)');
      grad.addColorStop(1, 'rgba(' + btn.r + ',' + btn.g + ',' + btn.b + ', 0)');
      bgCtx.fillStyle = grad;
      bgCtx.beginPath();
      bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      bgCtx.fill();
    });
  } else if (settings.bgEffect === 'stars') {
    waveTime += 0.03;
    particles.forEach(p => {
      p.y -= 0.12;
      if (p.y < 0) p.y = bgCanvas.height;
      const alpha = 0.25 + 0.55 * Math.abs(Math.sin(waveTime + p.phase));
      bgCtx.fillStyle = 'rgba(255, 255, 255, ' + alpha + ')';
      bgCtx.beginPath();
      bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      bgCtx.fill();
    });
  } else if (settings.bgEffect === 'aurora') {
    waveTime += 0.018;
    for (let w = 0; w < 3; w++) {
      bgCtx.beginPath();
      bgCtx.moveTo(0, bgCanvas.height);
      for (let x = 0; x <= bgCanvas.width; x += 12) {
        const y = 260 + w * 70 + Math.sin(x * 0.012 + waveTime + w * 1.4) * 38;
        bgCtx.lineTo(x, y);
      }
      bgCtx.lineTo(bgCanvas.width, bgCanvas.height);
      bgCtx.closePath();
      bgCtx.fillStyle = 'rgba(' + btn.r + ',' + btn.g + ',' + btn.b + ', ' + (0.06 + w * 0.025) + ')';
      bgCtx.fill();
    }
  }
  animFrameId = requestAnimationFrame(renderBgEffect);
}
function updateCustomPickerUI() {
  if (!activeColorTarget) return;
  document.getElementById('satValPad').style.background = 'hsl(' + hsvState.h + ', 100%, 50%)';
  document.getElementById('satValCursor').style.left = (hsvState.s * 100) + '%';
  document.getElementById('satValCursor').style.top = ((1 - hsvState.v) * 100) + '%';
  document.getElementById('hueThumb').style.left = ((hsvState.h / 360) * 100) + '%';
}

function applyThemeAndLang() {
  applyAllColors();
  initBgEffect();

  const dict = I18N[settings.lang] || I18N.ru;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.textContent = dict[key];
  });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => {
    const key = el.getAttribute('data-i18n-ph');
    if (dict[key]) el.placeholder = dict[key];
  });

  document.querySelectorAll('#bgEffectGroup .pill-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-effect') === settings.bgEffect);
  });
  document.querySelectorAll('#langGroup .pill-btn').forEach(b => {
    b.classList.toggle('active', b.getAttribute('data-lang') === settings.lang);
  });
  document.getElementById('bypassDomains').value = settings.bypass || '';
}


chrome.storage.local.get(['subscriptions', 'activeSubId', 'selectedServerIndex', 'isConnected', 'settings'], (data) => {
  if (data.settings) settings = Object.assign(settings, data.settings);
  applyThemeAndLang();

  subscriptions = Array.isArray(data.subscriptions) ? data.subscriptions : [];
  activeSubId = data.activeSubId || (subscriptions.length > 0 ? subscriptions[0].id : null);
  selectedServerIndex = data.selectedServerIndex || 0;

  if (subscriptions.length === 0) document.getElementById('addSubPanel').classList.add('open');

  renderSubscriptionsDropdown();
  renderCurrentSubscription();

  if (data.isConnected) {
    isConnected = true;
    updateConnectionUI(true);
  }
});

function saveState() {
  chrome.storage.local.set({ subscriptions, activeSubId, selectedServerIndex, settings });
}

function getActiveSub() {
  return subscriptions.find(s => s.id === activeSubId) || null;
}

function parseCountryAndCleanName(rawName) {
  let code = '';
  let cleanName = rawName;
  const flagRegex = /[\uD83C][\uDDE6-\uDDFF][\uD83C][\uDDE6-\uDDFF]/;
  const match = rawName.match(flagRegex);

  if (match) {
    const first = match[0].codePointAt(0) - 0x1F1E6 + 65;
    const second = match[0].codePointAt(2) - 0x1F1E6 + 65;
    code = String.fromCharCode(first, second).toLowerCase();
    cleanName = rawName.replace(match[0], '').trim();
  } else {
    const lower = rawName.toLowerCase();
    const map = {
      'netherlands': 'nl', 'нидерланд': 'nl', 'amsterdam': 'nl',
      'germany': 'de', 'герман': 'de', 'frankfurt': 'de',
      'poland': 'pl', 'польш': 'pl', 'warsaw': 'pl',
      'finland': 'fi', 'финлянд': 'fi', 'helsinki': 'fi',
      'sweden': 'se', 'швец': 'se', 'stockholm': 'se',
      'usa': 'us', 'united states': 'us', 'сша': 'us',
      'uk': 'gb', 'britain': 'gb', 'london': 'gb',
      'france': 'fr', 'франц': 'fr', 'paris': 'fr',
      'estonia': 'ee', 'эстон': 'ee', 'latvia': 'lv', 'латв': 'lv',
      'turkey': 'tr', 'турц': 'tr', 'kazakhstan': 'kz', 'казахстан': 'kz',
      'russia': 'ru', 'росси': 'ru', 'japan': 'jp', 'япон': 'jp'
    };
    for (const key in map) {
      if (lower.includes(key)) { code = map[key]; break; }
    }
  }
  return { code, cleanName };
}

function extractHostPort(link, isJson) {
  try {
    if (isJson) {
      const cfg = JSON.parse(link);
      const outbounds = Array.isArray(cfg.outbounds) ? cfg.outbounds : [];
      const proxyOut = outbounds.find(o => ['vless', 'vmess', 'trojan', 'shadowsocks'].includes(o.protocol));
      if (proxyOut && proxyOut.settings && Array.isArray(proxyOut.settings.vnext) && proxyOut.settings.vnext[0]) {
        return { host: proxyOut.settings.vnext[0].address, port: proxyOut.settings.vnext[0].port };
      }
      if (proxyOut && proxyOut.settings && Array.isArray(proxyOut.settings.servers) && proxyOut.settings.servers[0]) {
        return { host: proxyOut.settings.servers[0].address, port: proxyOut.settings.servers[0].port };
      }
    } else if (link.includes('://')) {
      const url = new URL(link);
      return { host: url.hostname, port: parseInt(url.port, 10) || 443 };
    }
  } catch (e) {}
  return { host: '', port: 0 };
}
function parseSubscriptionContent(rawText) {
  let content = rawText.trim();
  if (!content.startsWith('vless://') && !content.startsWith('vmess://') && 
      !content.startsWith('trojan://') && !content.startsWith('ss://') && 
      !content.startsWith('{') && !content.startsWith('[')) {
    try {
      const binString = atob(content.replace(/-/g, '+').replace(/_/g, '/'));
      const bytes = Uint8Array.from(binString, (m) => m.codePointAt(0));
      content = new TextDecoder().decode(bytes);
    } catch (e) { throw new Error('Invalid format'); }
  }

  if (content.startsWith('{') || content.startsWith('[')) {
    const parsed = JSON.parse(content);
    const configs = Array.isArray(parsed) ? parsed : [parsed];
    const result = [];
    configs.forEach((cfg, idx) => {
      if (cfg.outbounds && Array.isArray(cfg.outbounds)) {
        const proxyOut = cfg.outbounds.find(o => ['vless', 'vmess', 'trojan', 'shadowsocks'].includes(o.protocol || o.type));
        if (proxyOut) {
          const linkStr = JSON.stringify(cfg);
          const { host, port } = extractHostPort(linkStr, true);
          const name = cfg.remarks || proxyOut.tag || (host ? host + ' (JSON)' : 'Server ' + (idx + 1));
          result.push({ name, link: linkStr, isJson: true, host, port, ping: null });
        }
      }
    });
    if (result.length > 0) return result;
    throw new Error('No servers in JSON');
  }

  const lines = content.split('\n').map(l => l.trim()).filter(l => l.includes('://'));
  if (lines.length === 0) throw new Error('No links found');

  return lines.map((link, idx) => {
    const hashIndex = link.indexOf('#');
    let name = hashIndex !== -1 ? decodeURIComponent(link.slice(hashIndex + 1)) : 'Server ' + (idx + 1);
    const { host, port } = extractHostPort(link, false);
    return { name, link, isJson: false, host, port, ping: null };
  });
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 GB';
  const gb = bytes / (1024 * 1024 * 1024);
  return gb >= 100 ? Math.round(gb) + ' GB' : gb.toFixed(1) + ' GB';
}

function renderTrafficInfo(subInfoStr) {
  const box = document.getElementById('trafficBox');
  if (!subInfoStr) { box.style.display = 'none'; return; }
  const params = {};
  subInfoStr.split(';').forEach(part => {
    const pair = part.trim().split('=');
    if (pair[0] && pair[1]) params[pair[0].toLowerCase()] = parseInt(pair[1], 10);
  });
  const used = (params.upload || 0) + (params.download || 0);
  const total = params.total || 0;
  const expire = params.expire || 0;
  if (!total && !expire) { box.style.display = 'none'; return; }

  box.style.display = 'block';
  const trafficText = document.getElementById('trafficText');
  const expireText = document.getElementById('expireText');
  const progress = document.getElementById('trafficProgress');

  if (total > 0) {
    trafficText.textContent = formatBytes(used) + ' / ' + formatBytes(total);
    const pct = Math.min(100, Math.round((used / total) * 100));
    progress.style.width = pct + '%';
    progress.style.background = pct > 90 ? '#F2B8B5' : 'var(--primary)';
  } else {
    trafficText.textContent = formatBytes(used) + ' / ∞';
    progress.style.width = '100%';
  }
  expireText.textContent = expire > 0 ? new Date(expire * 1000).toLocaleDateString() : '∞';
}

function renderSubscriptionsDropdown() {
  const dict = I18N[settings.lang] || I18N.ru;
  const label = document.getElementById('subDropdownLabel');
  const menu = document.getElementById('subDropdownMenu');
  menu.innerHTML = '';

  if (subscriptions.length === 0) {
    label.textContent = dict.noSubs;
    return;
  }

  const active = getActiveSub();
  label.textContent = active ? active.name : subscriptions[0].name;

  subscriptions.forEach(sub => {
    const item = document.createElement('div');
    item.className = 'md3-dropdown-item' + (sub.id === activeSubId ? ' active' : '');
    const titleSpan = document.createElement('span');
    titleSpan.textContent = sub.name;
    item.appendChild(titleSpan);

    if (sub.id === activeSubId) {
      const checkSpan = document.createElement('span');
      checkSpan.textContent = '✓';
      item.appendChild(checkSpan);
    }

    item.onclick = () => {
      activeSubId = sub.id;
      selectedServerIndex = 0;
      saveState();
      renderSubscriptionsDropdown();
      renderCurrentSubscription();
      document.getElementById('subDropdown').classList.remove('open');
    };
    menu.appendChild(item);
  });
}

document.getElementById('subDropdownTrigger').addEventListener('click', (e) => {
  e.stopPropagation();
  if (subscriptions.length > 0) document.getElementById('subDropdown').classList.toggle('open');
});
document.addEventListener('click', () => document.getElementById('subDropdown').classList.remove('open'));
function renderCurrentSubscription() {
  const sub = getActiveSub();
  const list = document.getElementById('serverList');
  list.innerHTML = '';

  if (!sub) { document.getElementById('trafficBox').style.display = 'none'; return; }
  renderTrafficInfo(sub.subInfo);

  sub.servers.forEach((srv, index) => {
    const div = document.createElement('div');
    div.className = 'server-item' + (index === selectedServerIndex ? ' selected' : '');
    const leftDiv = document.createElement('div');
    leftDiv.className = 'server-left';

    const { code, cleanName } = parseCountryAndCleanName(srv.name);
    if (code && SVG_FLAGS[code]) {
      const flagBox = document.createElement('span');
      flagBox.className = 'flag-box';
      flagBox.innerHTML = SVG_FLAGS[code];
      leftDiv.appendChild(flagBox);
    }

    const nameSpan = document.createElement('span');
    nameSpan.className = 'server-name';
    nameSpan.textContent = cleanName || srv.name;
    leftDiv.appendChild(nameSpan);
    div.appendChild(leftDiv);

    const pingSpan = document.createElement('span');
    pingSpan.className = 'ping-badge';
    if (srv.ping === '...') {
      pingSpan.textContent = '...';
    } else if (typeof srv.ping === 'number') {
      if (srv.ping < 0) {
        pingSpan.textContent = 'Timeout';
        pingSpan.classList.add('ping-bad');
      } else {
        pingSpan.textContent = srv.ping + ' ms';
        if (srv.ping < 120) pingSpan.classList.add('ping-good');
        else if (srv.ping < 280) pingSpan.classList.add('ping-med');
        else pingSpan.classList.add('ping-bad');
      }
    } else {
      pingSpan.textContent = '—';
    }
    div.appendChild(pingSpan);

    div.onclick = () => {
      selectedServerIndex = index;
      saveState();
      renderCurrentSubscription();
    };
    list.appendChild(div);
  });
}

async function addOrUpdateSubscription(urlOrKey, customName = '', existingId = null) {
  const status = document.getElementById('status');
  const isUrl = urlOrKey.startsWith('http://') || urlOrKey.startsWith('https://');

  try {
    let rawContent = urlOrKey;
    let subInfo = '';
    let serverProfileTitle = '';

    if (isUrl) {
      status.textContent = '...';
      const data = await bridgeCall('fetch-sub', { url: urlOrKey });
      rawContent = data.content;
      subInfo = data.subInfo || '';
      serverProfileTitle = data.profileTitle || '';
    }

    const parsedServers = parseSubscriptionContent(rawContent);
    const finalName = customName || serverProfileTitle || (isUrl ? new URL(urlOrKey).hostname : 'Keys (' + parsedServers.length + ')');

    if (existingId) {
      const sub = subscriptions.find(s => s.id === existingId);
      if (sub) {
        sub.servers = parsedServers;
        sub.subInfo = subInfo;
        if (serverProfileTitle && !customName) sub.name = serverProfileTitle;
      }
    } else {
      const newSub = { id: Date.now().toString(), name: finalName, url: isUrl ? urlOrKey : '', subInfo, servers: parsedServers };
      subscriptions.push(newSub);
      activeSubId = newSub.id;
      selectedServerIndex = 0;
    }

    saveState();
    renderSubscriptionsDropdown();
    renderCurrentSubscription();
    document.getElementById('addSubPanel').classList.remove('open');
    document.getElementById('newSubName').value = '';
    document.getElementById('newSubUrl').value = '';
    status.textContent = 'OK (' + parsedServers.length + ')';
    runPingForActiveSub();
  } catch (err) {
    status.textContent = err.message;
  }
}

async function runPingForActiveSub() {
  const sub = getActiveSub();
  if (!sub || sub.servers.length === 0) return;
  sub.servers.forEach(s => s.ping = '...');
  renderCurrentSubscription();

  try {
    const targets = sub.servers.map(s => ({ host: s.host, port: s.port }));
    const data = await bridgeCall('ping', { targets });
    if (Array.isArray(data.pings)) {
      data.pings.forEach((ms, idx) => { if (sub.servers[idx]) sub.servers[idx].ping = ms; });
      saveState();
      renderCurrentSubscription();
    }
  } catch (e) {
    sub.servers.forEach(s => s.ping = null);
    renderCurrentSubscription();
  }
}

function buildChromeProxyConfig() {
  const bypassList = (settings.bypass || '')
    .split(/[\n,]+/)
    .map(d => d.trim().toLowerCase())
    .filter(d => d.length > 0);

  if (bypassList.length === 0) {
    return {
      mode: 'fixed_servers',
      rules: { singleProxy: { scheme: 'socks5', host: '127.0.0.1', port: 10808 } }
    };
  }

  const conditions = bypassList.map(domain => {
    const clean = domain.replace(/^\*\./, '');
    return 'dnsDomainIs(host, ".' + clean + '") || host === "' + clean + '"';
  }).join(' || ');

  const pacScript = 'function FindProxyForURL(url, host) { if (isPlainHostName(host) || shExpMatch(host, "127.*") || shExpMatch(host, "192.168.*") || ' + conditions + ') { return "DIRECT"; } return "SOCKS5 127.0.0.1:10808; SOCKS 127.0.0.1:10808"; }';

  return { mode: 'pac_script', pacScript: { data: pacScript } };
}

document.getElementById('openSettingsBtn').addEventListener('click', () => {
  const isSettingsOpen = document.getElementById('settingsView').classList.contains('active');
  document.getElementById('mainView').classList.toggle('active', isSettingsOpen);
  document.getElementById('settingsView').classList.toggle('active', !isSettingsOpen);
});

document.querySelectorAll('#styleGroup .pill-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    settings.style = btn.getAttribute('data-style');
    applyThemeAndLang();
  });
});

document.querySelectorAll('#bgEffectGroup .pill-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    settings.bgEffect = btn.getAttribute('data-effect');
    applyThemeAndLang();
  });
});

document.querySelectorAll('#langGroup .pill-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    settings.lang = btn.getAttribute('data-lang');
    applyThemeAndLang();
  });
});

document.querySelectorAll('.picker-item').forEach(item => {
  item.addEventListener('click', () => {
    const target = item.getAttribute('data-target');
    const box = document.getElementById('customPickerBox');

    if (activeColorTarget === target && box.classList.contains('open')) {
      box.classList.remove('open');
      item.classList.remove('active');
      activeColorTarget = null;
      return;
    }

    document.querySelectorAll('.picker-item').forEach(i => i.classList.remove('active'));
    item.classList.add('active');
    activeColorTarget = target;
    hsvState = hexToHsv(settings[target]);
    updateCustomPickerUI();
    box.classList.add('open');
  });
});
function handleSatValMove(e) {
  if (!activeColorTarget) return;
  const rect = document.getElementById('satValPad').getBoundingClientRect();
  const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
  const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
  hsvState.s = x / rect.width;
  hsvState.v = 1 - (y / rect.height);
  settings[activeColorTarget] = hsvToHex(hsvState.h, hsvState.s, hsvState.v);
  updateCustomPickerUI();
  applyAllColors();
}

function handleHueMove(e) {
  if (!activeColorTarget) return;
  const rect = document.getElementById('hueSliderWrap').getBoundingClientRect();
  const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
  hsvState.h = Math.round((x / rect.width) * 360);
  settings[activeColorTarget] = hsvToHex(hsvState.h, hsvState.s, hsvState.v);
  updateCustomPickerUI();
  applyAllColors();
}

let isDraggingSV = false;
let isDraggingHue = false;

document.getElementById('satValPad').addEventListener('mousedown', (e) => { isDraggingSV = true; handleSatValMove(e); });
document.getElementById('hueSliderWrap').addEventListener('mousedown', (e) => { isDraggingHue = true; handleHueMove(e); });
document.addEventListener('mousemove', (e) => {
  if (isDraggingSV) handleSatValMove(e);
  if (isDraggingHue) handleHueMove(e);
});
document.addEventListener('mouseup', () => { isDraggingSV = false; isDraggingHue = false; });

document.getElementById('resetColorsBtn').addEventListener('click', () => {
  settings.bgColor = DEFAULT_COLORS.bgColor;
  settings.btnColor = DEFAULT_COLORS.btnColor;
  settings.cardColor = DEFAULT_COLORS.cardColor;
  applyAllColors();
  if (activeColorTarget) {
    hsvState = hexToHsv(settings[activeColorTarget]);
    updateCustomPickerUI();
  }
});

document.getElementById('saveSettingsBtn').addEventListener('click', () => {
  settings.bypass = document.getElementById('bypassDomains').value.trim();
  saveState();
  applyThemeAndLang();
  renderSubscriptionsDropdown();
  updateConnectionUI(isConnected);

  if (isConnected) {
    chrome.proxy.settings.set({ value: buildChromeProxyConfig(), scope: 'regular' });
  }

  document.getElementById('settingsView').classList.remove('active');
  document.getElementById('mainView').classList.add('active');
});

document.getElementById('toggleAddBtn').addEventListener('click', () => document.getElementById('addSubPanel').classList.toggle('open'));
document.getElementById('saveSubBtn').addEventListener('click', () => {
  const url = document.getElementById('newSubUrl').value.trim();
  if (url) addOrUpdateSubscription(url, document.getElementById('newSubName').value.trim());
});
document.getElementById('pasteSubBtn').addEventListener('click', async () => {
  try {
    const text = (await navigator.clipboard.readText()).trim();
    if (text) addOrUpdateSubscription(text, document.getElementById('newSubName').value.trim());
  } catch (e) {}
});
document.getElementById('refreshSubBtn').addEventListener('click', () => {
  const sub = getActiveSub();
  if (sub && sub.url) addOrUpdateSubscription(sub.url, sub.name, sub.id);
});
document.getElementById('deleteSubBtn').addEventListener('click', () => {
  if (!activeSubId) return;
  subscriptions = subscriptions.filter(s => s.id !== activeSubId);
  activeSubId = subscriptions.length > 0 ? subscriptions[0].id : null;
  selectedServerIndex = 0;
  saveState();
  renderSubscriptionsDropdown();
  renderCurrentSubscription();
});
document.getElementById('pingAllBtn').addEventListener('click', () => runPingForActiveSub());

function updateConnectionUI(connected) {
  const dict = I18N[settings.lang] || I18N.ru;
  const btn = document.getElementById('toggleBtn');
  const dot = document.getElementById('statusDot');
  const status = document.getElementById('status');
  const sub = getActiveSub();

  if (connected) {
    btn.textContent = dict.disconnectBtn;
    btn.classList.add('connected');
    dot.classList.add('active');
    const srv = sub && sub.servers[selectedServerIndex];
    const clean = srv ? parseCountryAndCleanName(srv.name).cleanName : '127.0.0.1:10808';
    status.textContent = dict.connectedTo + clean;
  } else {
    btn.textContent = dict.connectBtn;
    btn.classList.remove('connected');
    dot.classList.remove('active');
    status.textContent = dict.disconnected;
  }
}

document.getElementById('toggleBtn').addEventListener('click', async () => {
  const status = document.getElementById('status');
  const sub = getActiveSub();

  if (!isConnected) {
    const selectedServer = sub && sub.servers[selectedServerIndex];
    if (!selectedServer) return;

    try {
      status.textContent = 'Starting Xray...';
      await bridgeCall('connect', selectedServer);

      chrome.proxy.settings.set({ value: buildChromeProxyConfig(), scope: 'regular' }, () => {
        isConnected = true;
        chrome.storage.local.set({ isConnected: true });
        updateConnectionUI(true);
      });
    } catch (err) {
      status.textContent = err.message;
    }
  } else {
    chrome.proxy.settings.clear({ scope: 'regular' }, async () => {
      try { await bridgeCall('disconnect'); } catch (e) {}
      isConnected = false;
      chrome.storage.local.set({ isConnected: false });
      updateConnectionUI(false);
    });
  }
});
