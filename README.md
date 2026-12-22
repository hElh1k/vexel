<div align="center">
  <img src="vexel-extension/icons/icon128.png" alt="Vexel" width="110" />
  <h1>Vexel</h1>
  <p>
    <strong>Браузерный прокси-клиент на базе Xray-core.</strong><br />
    VLESS / VMess / Trojan / Shadowsocks прямо в браузере. Бесплатно на Windows.
  </p>

  <p>
    <a href="https://github.com/hElh1k/vexel/releases/latest">
      <img src="https://img.shields.io/badge/Windows-Скачать-0078D6?style=for-the-badge&logo=windows&logoColor=white" alt="Download for Windows" />
    </a>
  </p>

  <p>
    <img src="https://img.shields.io/github/v/release/hElh1k/vexel?label=version&style=flat" alt="Version" />
    <img src="https://img.shields.io/github/downloads/hElh1k/vexel/total?label=downloads&style=flat" alt="Downloads" />
    <img src="https://img.shields.io/github/stars/hElh1k/vexel?label=stars&style=flat" alt="Stars" />
    <img src="https://img.shields.io/github/license/hElh1k/vexel?label=license&style=flat&cacheSeconds=120&v=2" alt="License" />
  </p>
</div>

Браузерный прокси-клиент на базе [Xray-core](https://github.com/XTLS/Xray-core): расширение для Chromium-браузеров, которое подключается к серверам **VLESS / VMess / Trojan / Shadowsocks**. Работает по принципу Happ, только прямо в браузере. Поддерживает подписки и JSON-конфиги.

> Только Windows. Серверы в комплект не входят: нужна своя подписка или ссылка на сервер.

## Возможности

- Подписки по ссылке, ping серверов, переключение в один клик
- Ссылки `vless://`, `vmess://`, `trojan://`, `ss://` и готовые JSON-конфиги Xray
- Транспорты: TCP, WebSocket, gRPC, xHTTP; TLS и Reality
- Работает в Chrome, Edge, Brave, Yandex Browser, Opera / Opera GX, Vivaldi, Chromium

## Установка

1. Скачай из [Releases](../../releases) два файла: `VexelCore-Setup.exe` и `vexel-extension.zip`.
2. Запусти `VexelCore-Setup.exe`. Права администратора не нужны, всё ставится в `%LOCALAPPDATA%\vexel-core`.
3. Распакуй `vexel-extension.zip`, открой `chrome://extensions`, включи **Режим разработчика** и нажми **Загрузить распакованное**, выбрав папку `vexel-extension`.
4. Перезапусти браузер, добавь подписку в расширении и нажми **Подключиться**.

Порядок важен: сначала установщик, потом расширение.

## Как это работает

```
Расширение  <--Native Messaging-->  VexelCore.exe (bridge.js)  -->  xray.exe
                                                                    SOCKS 127.0.0.1:10808
```

Расширение отправляет команды локальному хосту `VexelCore.exe` через Native Messaging. Хост генерирует конфиг, запускает `xray.exe` и открывает SOCKS-порт `10808`, а расширение направляет через него трафик браузера. При отключении или закрытии браузера Xray останавливается, а системный прокси снимается.

## Сборка из исходников

- **`VexelCore.exe`**: собирается из `bridge.js` (Node.js, упаковка в exe, например через `pkg`).
- **Установщик**: положи рядом с `vexel-setup.iss` файлы `VexelCore.exe`, `xray.exe`, `geoip.dat`, `geosite.dat`, открой скрипт в [Inno Setup 6](https://jrsoftware.org/isdl.php) и нажми **F9**. Результат появится в `Output/VexelCore-Setup.exe`.
- **Расширение**: папка `vexel-extension` загружается как есть.

`config.json` создаётся автоматически при подключении и содержит данные доступа к серверам. Не добавляй его в сборку установщика и не публикуй.

## Примечания

- Установщик и `VexelCore.exe` не подписаны: Windows SmartScreen может показать «Неизвестный издатель» (Подробнее → Выполнить в любом случае), а некоторые антивирусы дают ложные срабатывания на exe, собранные из Node. Можно добавить `%LOCALAPPDATA%\vexel-core` в исключения.
- Расширение загружается в режиме разработчика, поэтому Chrome может периодически предлагать его отключить.
- Расширенные списки `geosite.dat` (с российскими категориями) https://github.com/runetfreedom/russia-v2ray-rules-dat/releases/tag/202612211102.

## Лицензии

- Xray-core: [MPL-2.0](https://github.com/XTLS/Xray-core/blob/main/LICENSE)
- geoip / geosite: [GPL-3.0](https://github.com/runetfreedom/russia-v2ray-rules-dat/blob/main/LICENSE)
- Код Vexel: [MIT](https://github.com/hElh1k/vexel/blob/main/LICENSE)
