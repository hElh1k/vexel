; Inno Setup 6 — https://jrsoftware.org/isdl.php
; Положи рядом с этим файлом: VexelCore.exe, xray.exe, config.json, geoip.dat, geosite.dat
; Затем: Inno Setup Compiler -> Open -> Build -> Compile. Результат: Output\VexelCore-Setup.exe

#define AppName "Vexel Core"
#define AppVersion "1.0.0"
#define HostName "com.vexel.core"
#define ExtId "jmcpdhpfiondafcendlamdnjcibbnffd"

[Setup]
AppId={{6E1B7A52-3C4D-4F0A-9B7E-5A1C0D2E4F60}
AppName={#AppName}
AppVersion={#AppVersion}
DefaultDirName={localappdata}\vexel-core
DisableDirPage=yes
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputBaseFilename=VexelCore-Setup
Compression=lzma2
SolidCompression=yes
UninstallDisplayName={#AppName}
WizardStyle=modern

[Languages]
Name: "russian"; MessagesFile: "compiler:Languages\Russian.isl"
Name: "english"; MessagesFile: "compiler:Default.isl"

[Files]
Source: "VexelCore.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "xray.exe";      DestDir: "{app}"; Flags: ignoreversion
Source: "geoip.dat";     DestDir: "{app}"; Flags: ignoreversion
Source: "geosite.dat";   DestDir: "{app}"; Flags: ignoreversion
Source: "config.json";   DestDir: "{app}"; Flags: onlyifdoesntexist

; Регистрация native host во всех Chromium-браузерах (HKCU, права админа не нужны)
[Registry]
Root: HKCU; Subkey: "Software\Google\Chrome\NativeMessagingHosts\{#HostName}";                    ValueType: string; ValueData: "{app}\{#HostName}.json"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Chromium\NativeMessagingHosts\{#HostName}";                         ValueType: string; ValueData: "{app}\{#HostName}.json"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Microsoft\Edge\NativeMessagingHosts\{#HostName}";                   ValueType: string; ValueData: "{app}\{#HostName}.json"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Yandex\YandexBrowser\NativeMessagingHosts\{#HostName}";             ValueType: string; ValueData: "{app}\{#HostName}.json"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\BraveSoftware\Brave-Browser\NativeMessagingHosts\{#HostName}";      ValueType: string; ValueData: "{app}\{#HostName}.json"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Opera Software\Opera Stable\NativeMessagingHosts\{#HostName}";      ValueType: string; ValueData: "{app}\{#HostName}.json"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Opera Software\Opera GX Stable\NativeMessagingHosts\{#HostName}";   ValueType: string; ValueData: "{app}\{#HostName}.json"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Vivaldi\NativeMessagingHosts\{#HostName}";                          ValueType: string; ValueData: "{app}\{#HostName}.json"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\CentBrowser\NativeMessagingHosts\{#HostName}";                      ValueType: string; ValueData: "{app}\{#HostName}.json"; Flags: uninsdeletekey

[Code]
procedure KillRunning();
var
  rc: Integer;
begin
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/F /IM VexelCore.exe', '', SW_HIDE, ewWaitUntilTerminated, rc);
  Exec(ExpandConstant('{sys}\taskkill.exe'), '/F /IM xray.exe', '', SW_HIDE, ewWaitUntilTerminated, rc);
end;

// JSON-строка в чистом ASCII: не-ASCII символы (например кириллица в имени пользователя)
// пишем как \uXXXX, чтобы не зависеть от кодировки файла
function JsonEscape(const S: String): String;
var
  i: Integer;
  c: Integer;
begin
  Result := '';
  for i := 1 to Length(S) do
  begin
    c := Ord(S[i]);
    if S[i] = '\' then Result := Result + '\\'
    else if S[i] = '"' then Result := Result + '\"'
    else if (c < 32) or (c > 126) then Result := Result + '\u' + Lowercase(Format('%.4x', [c]))
    else Result := Result + S[i];
  end;
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  KillRunning();
  Result := '';
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  json: String;
begin
  if CurStep = ssPostInstall then
  begin
    json :=
      '{' + #13#10 +
      '  "name": "{#HostName}",' + #13#10 +
      '  "description": "Vexel Xray Bridge Host",' + #13#10 +
      '  "path": "' + JsonEscape(ExpandConstant('{app}\VexelCore.exe')) + '",' + #13#10 +
      '  "type": "stdio",' + #13#10 +
      '  "allowed_origins": ["chrome-extension://{#ExtId}/"]' + #13#10 +
      '}';
    SaveStringToFile(ExpandConstant('{app}\{#HostName}.json'), json, False);
  end;
end;

function InitializeUninstall(): Boolean;
begin
  KillRunning();
  Result := True;
end;

[UninstallDelete]
Type: files; Name: "{app}\{#HostName}.json"
Type: files; Name: "{app}\vexel.log"
Type: files; Name: "{app}\config.json"
