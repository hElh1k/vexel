const http = require('http');
const https = require('https');
const net = require('net');
const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const os = require('os');
const crypto = require('crypto');

const baseDir = path.basename(process.execPath).toLowerCase() === 'node.exe'
  ? __dirname
  : path.dirname(process.execPath);

const XRAY_PATH = path.join(baseDir, 'xray.exe');
const CONFIG_PATH = path.join(baseDir, 'config.json');

let xrayProcess = null;

function stopXray() {
  if (xrayProcess) {
    try { xrayProcess.kill(); } catch (e) {}
    xrayProcess = null;
  }
}

function parseLinkToOutbound(link) {
  const url = new URL(link);
  const protocol = url.protocol.replace(':', '').toLowerCase();
  const address = url.hostname;
  const port = parseInt(url.port, 10) || 443;
  const params = url.searchParams;

  const network = params.get('type') || 'tcp';
  const security = params.get('security') || 'none';
  const sni = params.get('sni') || params.get('peer') || address;
  const fp = params.get('fp') || 'chrome';
  const alpnRaw = params.get('alpn');
  const alpn = alpnRaw ? alpnRaw.split(',').map(s => s.trim()) : undefined;

  const streamSettings = { network, security };

  if (security === 'tls') {
    streamSettings.tlsSettings = {
      serverName: sni,
      fingerprint: fp,
      allowInsecure: params.get('allowInsecure') === '1'
    };
    if (alpn) streamSettings.tlsSettings.alpn = alpn;
  } else if (security === 'reality') {
    streamSettings.realitySettings = {
      serverName: sni,
      fingerprint: fp,
      publicKey: params.get('pbk') || '',
      shortId: params.get('sid') || '',
      spiderX: params.get('spx') || '/'
    };
  }

  if (network === 'ws') {
    streamSettings.wsSettings = {
      path: params.get('path') || '/',
      headers: params.get('host') ? { Host: params.get('host') } : {}
    };
  } else if (network === 'grpc') {
    streamSettings.grpcSettings = {
      serviceName: params.get('serviceName') || '',
      multiMode: params.get('mode') === 'multi'
    };
  } else if (network === 'xhttp' || network === 'splithttp') {
    streamSettings.xhttpSettings = {
      path: params.get('path') || '/',
      host: params.get('host') || ''
    };
  }

  if (protocol === 'vless') {
    const user = {
      id: decodeURIComponent(url.username),
      encryption: params.get('encryption') || 'none'
    };
    const flow = params.get('flow');
    if (flow) user.flow = flow;

    return {
      tag: 'proxy',
      protocol: 'vless',
      settings: { vnext: [{ address, port, users: [user] }] },
      streamSettings
    };
  }

  if (protocol === 'trojan') {
    return {
      tag: 'proxy',
      protocol: 'trojan',
      settings: {
        servers: [{ address, port, password: decodeURIComponent(url.username) }]
      },
      streamSettings
    };
  }

  if (protocol === 'ss' || protocol === 'shadowsocks') {
    let method = 'aes-256-gcm';
    let password = '';
    const userInfo = decodeURIComponent(url.username);
    if (userInfo.includes(':')) {
      [method, password] = userInfo.split(':');
    } else {
      const decoded = Buffer.from(userInfo, 'base64').toString('utf8');
      [method, password] = decoded.split(':');
    }
    return {
      tag: 'proxy',
      protocol: 'shadowsocks',
      settings: { servers: [{ address, port, method, password }] },
      streamSettings
    };
  }

  throw new Error('Unsupported protocol: ' + protocol);
}
function parseVmessToOutbound(link) {
  const b64 = link.replace('vmess://', '').trim();
  const cfg = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));
  const streamSettings = {
    network: cfg.net || 'tcp',
    security: cfg.tls || 'none'
  };

  if (cfg.tls === 'tls') {
    streamSettings.tlsSettings = {
      serverName: cfg.sni || cfg.host || cfg.add,
      fingerprint: cfg.fp || 'chrome'
    };
  }
  if (cfg.net === 'ws') {
    streamSettings.wsSettings = {
      path: cfg.path || '/',
      headers: cfg.host ? { Host: cfg.host } : {}
    };
  } else if (cfg.net === 'grpc') {
    streamSettings.grpcSettings = { serviceName: cfg.path || '' };
  }

  return {
    tag: 'proxy',
    protocol: 'vmess',
    settings: {
      vnext: [{
        address: cfg.add,
        port: parseInt(cfg.port, 10),
        users: [{ id: cfg.id, alterId: parseInt(cfg.aid || '0', 10), security: cfg.scy || 'auto' }]
      }]
    },
    streamSettings
  };
}

// ---- Защита от geosite/geoip-тегов, которых нет в локальных .dat ----
// Конфиг из подписки может ссылаться на категории (например geosite:win-spy),
// отсутствующие в нашем geosite.dat -> xray падает с "failed to check code ... EOF".
const datCache = {};
function datHas(kind, code) {
  const file = path.join(baseDir, kind + '.dat');
  if (!(file in datCache)) {
    try { datCache[file] = fs.readFileSync(file); } catch (_) { datCache[file] = null; }
  }
  const buf = datCache[file];
  if (!buf) return false;
  return buf.includes(Buffer.from(code.toUpperCase(), 'utf8'));
}

function geoTagOk(entry) {
  if (typeof entry !== 'string') return true;
  const m = entry.match(/^(geosite|geoip):(.+)$/i);
  if (!m) return true;                       // domain:, full:, regexp:, ext: и т.д. не трогаем
  const kind = m[1].toLowerCase();
  const code = m[2].split('@')[0].replace(/^!/, '');
  if (datHas(kind, code)) return true;
  try { log('removed unknown ' + entry + ' (not in ' + kind + '.dat)'); } catch (_) {}
  return false;
}

function sanitizeGeoRefs(cfg) {
  const rules = cfg && cfg.routing && Array.isArray(cfg.routing.rules) ? cfg.routing.rules : null;
  if (rules) {
    cfg.routing.rules = rules.filter((r) => {
      for (const key of ['domain', 'ip', 'source']) {
        if (!Array.isArray(r[key])) continue;
        const before = r[key].length;
        r[key] = r[key].filter(geoTagOk);
        if (before > 0 && r[key].length === 0) delete r[key];
      }
      // правило без единого условия — удаляем (иначе оно сматчит всё)
      const conds = ['domain', 'ip', 'port', 'sourcePort', 'network', 'source', 'user', 'inboundTag', 'protocol', 'attrs'];
      return conds.some((k) => r[k] !== undefined && r[k] !== '' );
    });
  }
  const servers = cfg && cfg.dns && Array.isArray(cfg.dns.servers) ? cfg.dns.servers : [];
  for (const sv of servers) {
    if (sv && typeof sv === 'object') {
      for (const key of ['domains', 'expectIPs']) {
        if (Array.isArray(sv[key])) sv[key] = sv[key].filter(geoTagOk);
      }
    }
  }
  return cfg;
}

function buildXrayConfig(serverData) {
  if (serverData.isJson) {
    const cfg = JSON.parse(serverData.link);
    cfg.inbounds = [{
      tag: 'socks-in',
      port: 10808,
      listen: '127.0.0.1',
      protocol: 'socks',
      settings: { udp: true }
    }];
    return sanitizeGeoRefs(cfg);
  }

  const link = serverData.link.trim();
  const outbound = link.startsWith('vmess://')
    ? parseVmessToOutbound(link)
    : parseLinkToOutbound(link);

  return {
    log: { loglevel: 'warning' },
    inbounds: [{
      tag: 'socks-in',
      port: 10808,
      listen: '127.0.0.1',
      protocol: 'socks',
      settings: { udp: true }
    }],
    outbounds: [
      outbound,
      { tag: 'direct', protocol: 'freedom' }
    ]
  };
}

// ---- Идентификация устройства для подписки (Happ-совместимая) ----
const HAPP_VERSION = '3.13.0';

// Стабильный HWID: одно и то же устройство -> один и тот же ID (не меняется между запусками)
function getHwid() {
  const file = path.join(baseDir, 'hwid.txt');
  try {
    const saved = fs.readFileSync(file, 'utf8').trim();
    if (saved.length >= 8) return saved;
  } catch (_) {}
  let seed = '';
  if (process.platform === 'win32') {
    try {
      const out = execFileSync('reg', ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid'],
        { encoding: 'utf8', windowsHide: true });
      const m = out.match(/MachineGuid\s+REG_SZ\s+(\S+)/i);
      if (m) seed = m[1];
    } catch (_) {}
  }
  const hwid = seed
    ? crypto.createHash('sha256').update('vexel:' + seed).digest('hex').slice(0, 16)
    : crypto.randomBytes(8).toString('hex');
  try { fs.writeFileSync(file, hwid); } catch (_) {}
  return hwid;
}

function getDeviceInfo() {
  const p = process.platform;
  const osName = p === 'win32' ? 'Windows' : p === 'darwin' ? 'macOS' : 'Linux';
  return { osName, osVer: os.release(), model: os.hostname() || (osName + ' PC') };
}

function subscriptionHeaders() {
  const d = getDeviceInfo();
  return {
    'User-Agent': 'Happ/' + HAPP_VERSION + '/' + d.osName.toLowerCase(),
    'Accept': '*/*',
    'x-hwid': getHwid(),
    'x-device-os': d.osName,
    'x-ver-os': d.osVer,
    'x-device-model': d.model
  };
}

function fetchSubscriptionOnce(subUrl, headers, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 5) return reject(new Error('Too many redirects'));
    const client = subUrl.startsWith('https://') ? https : http;
    const req = client.get(subUrl, { headers }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        const nextUrl = new URL(res.headers.location, subUrl).toString();
        return resolve(fetchSubscriptionOnce(nextUrl, headers, redirects + 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error('HTTP ' + res.statusCode));
      }

      res.setEncoding('utf8');
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        let profileTitle = '';
        const rawTitle = res.headers['profile-title'] || '';
        if (rawTitle.startsWith('base64:')) {
          try { profileTitle = Buffer.from(rawTitle.slice(7), 'base64').toString('utf8'); } catch (e) {}
        } else {
          profileTitle = rawTitle;
        }
        resolve({
          content: data,
          subInfo: res.headers['subscription-userinfo'] || '',
          profileTitle
        });
      });
    });
    req.on('error', reject);
    req.setTimeout(10000, () => { req.destroy(); reject(new Error('Timeout')); });
  });
}

async function fetchSubscription(subUrl) {
  subUrl = String(subUrl || '').trim();
  const headers = subscriptionHeaders();
  try {
    return await fetchSubscriptionOnce(subUrl, headers);
  } catch (e) {
    try { log('fetch-sub failed (' + headers['User-Agent'] + '): ' + e.message); } catch (_) {}
    throw e;
  }
}

function tcpPing(host, port) {
  return new Promise((resolve) => {
    if (!host || !port) return resolve(-1);
    const start = Date.now();
    const socket = new net.Socket();
    socket.setTimeout(2500);
    socket.on('connect', () => {
      const ms = Date.now() - start;
      socket.destroy();
      resolve(ms);
    });
    socket.on('timeout', () => { socket.destroy(); resolve(-1); });
    socket.on('error', () => { socket.destroy(); resolve(-1); });
    socket.connect(port, host);
  });
}

const logStream = fs.createWriteStream(path.join(baseDir, 'vexel.log'), { flags: 'a' });
const log = (msg) => logStream.write(`[${new Date().toISOString()}] ${msg}\n`);

process.on('uncaughtException', (e) => log('Uncaught: ' + (e && e.stack || e)));
process.on('unhandledRejection', (e) => log('Unhandled: ' + (e && e.stack || e)));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Native Messaging: 4 байта длины (LE) + JSON, через stdin/stdout ----
// ВАЖНО: в stdout нельзя писать ничего кроме этих кадров. Логи только в vexel.log.
function send(obj) {
  let json = Buffer.from(JSON.stringify(obj), 'utf8');
  if (json.length > 1000000) { // лимит Chrome на сообщение от host к браузеру: 1 МБ
    json = Buffer.from(JSON.stringify({ id: obj.id, status: 'error', message: 'Response too large' }), 'utf8');
  }
  const header = Buffer.alloc(4);
  header.writeUInt32LE(json.length, 0);
  process.stdout.write(Buffer.concat([header, json]));
}

async function handleConnect(payload) {
  if (!fs.existsSync(XRAY_PATH)) throw new Error('xray.exe not found in ' + baseDir);
  stopXray();
  const config = buildXrayConfig(payload);
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2), 'utf8');

  const proc = spawn(XRAY_PATH, ['run', '-c', CONFIG_PATH], {
    windowsHide: true,
    cwd: baseDir,
    env: Object.assign({}, process.env, { XRAY_LOCATION_ASSET: baseDir })
  });
  xrayProcess = proc;

  let outTail = '';
  const grab = (d) => { const t = d.toString(); outTail = (outTail + t).slice(-500); log('xray: ' + t.trim()); };
  proc.stdout.on('data', grab);
  proc.stderr.on('data', grab);
  proc.on('error', (err) => log('Xray error: ' + err.message));
  proc.on('exit', (code) => {
    log('Xray exited with code ' + code);
    if (xrayProcess === proc) {          // упал сам, а не по команде disconnect
      xrayProcess = null;
      send({ event: 'xray-exit', code });
    }
  });

  // Ждём, пока xray реально откроет socks-порт, и только потом говорим "подключено"
  for (let i = 0; i < 25; i++) {
    if (proc.exitCode !== null) throw new Error('Xray exited: ' + (outTail.trim() || 'code ' + proc.exitCode));
    if ((await tcpPing('127.0.0.1', 10808)) >= 0) return {};
    await sleep(200);
  }
  stopXray();
  throw new Error('Xray did not open port 10808');
}

async function dispatch(msg) {
  const payload = msg.payload || {};
  switch (msg.cmd) {
    case 'connect':
      return await handleConnect(payload);
    case 'disconnect':
      stopXray();
      return {};
    case 'fetch-sub':
      return await fetchSubscription(payload.url);
    case 'ping': {
      const targets = Array.isArray(payload.targets) ? payload.targets : [];
      const pings = await Promise.all(targets.map((t) => tcpPing(t.host, t.port)));
      return { pings };
    }
    default:
      throw new Error('Unknown command: ' + msg.cmd);
  }
}

async function onMessage(raw) {
  let msg;
  try { msg = JSON.parse(raw.toString('utf8')); } catch (e) { return log('Bad JSON from browser'); }
  try {
    const result = await dispatch(msg);
    send(Object.assign({ id: msg.id, status: 'ok' }, result));
  } catch (err) {
    log('Command ' + msg.cmd + ' failed: ' + err.message);
    send({ id: msg.id, status: 'error', message: err.message });
  }
}

let inBuf = Buffer.alloc(0);
process.stdin.on('data', (chunk) => {
  inBuf = Buffer.concat([inBuf, chunk]);
  while (inBuf.length >= 4) {
    const len = inBuf.readUInt32LE(0);
    if (inBuf.length < 4 + len) break;
    const body = inBuf.subarray(4, 4 + len);
    inBuf = inBuf.subarray(4 + len);
    onMessage(Buffer.from(body));
  }
});

// Браузер закрыл канал (закрыт браузер / расширение отключено) -> гасим xray и выходим
const shutdown = () => { stopXray(); process.exit(0); };
process.stdin.on('end', shutdown);
process.stdin.on('close', shutdown);
process.stdin.resume();

log('Vexel Bridge started (native messaging, pid ' + process.pid + ')');
