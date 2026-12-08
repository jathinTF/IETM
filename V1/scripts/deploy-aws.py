"""Publish IETM on the Windows server at https://crm.techfluent.in/IETM.

The API listens only on 127.0.0.1:3020. Ports 3000, 3001, 3002, 3010, and 4010
belong to the applications already running and are left alone. Caddy on 80/443
routes /IETM. The Accounts site on port 3001 is stopped only when free memory
is below 1 GB.
"""

from __future__ import annotations

import pathlib
import secrets
import sys
import time
import zipfile

import paramiko

ROOT = pathlib.Path(r"D:\IETM")
SSH_PW = pathlib.Path(r"C:\Users\mahes\AppData\Local\Temp\ietm-ssh-pw.txt").read_text(encoding="utf-8").strip()
PG_PW = pathlib.Path(r"C:\Users\mahes\AppData\Local\Temp\ietm-pg-pw.txt").read_text(encoding="utf-8").strip()
DUMP = pathlib.Path(r"C:\Users\mahes\AppData\Local\Temp\ietm-dump.sql")
ZIP_PATH = pathlib.Path(r"C:\Users\mahes\AppData\Local\Temp\ietm-deploy.zip")
HOST = "35.154.226.11"
API_PORT = 3020

CADDY_SNIPPET = """
	handle /IETM/api* {
		uri strip_prefix /IETM
		reverse_proxy 127.0.0.1:3020
	}

	handle /IETM/uploads* {
		uri strip_prefix /IETM
		reverse_proxy 127.0.0.1:3020
	}

	redir /IETM /IETM/ 302

	handle_path /IETM/* {
		root * C:\\apps\\ietm\\www
		try_files {path} /index.html
		file_server
	}

"""


def build_zip() -> None:
    if not DUMP.exists():
        raise SystemExit(f"Missing database dump: {DUMP}")
    if ZIP_PATH.exists():
        ZIP_PATH.unlink()
    with zipfile.ZipFile(ZIP_PATH, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        dist = ROOT / "frontend" / "dist"
        for path in dist.rglob("*"):
            if path.is_file():
                zf.write(path, pathlib.PurePosixPath("www") / path.relative_to(dist).as_posix())
        backend_dist = ROOT / "backend" / "dist"
        for path in backend_dist.rglob("*"):
            if path.is_file():
                zf.write(path, pathlib.PurePosixPath("backend/dist") / path.relative_to(backend_dist).as_posix())
        zf.write(ROOT / "backend" / "package.json", "backend/package.json")
        zf.write(ROOT / "backend" / "prisma" / "schema.prisma", "backend/prisma/schema.prisma")
        uploads = ROOT / "backend" / "uploads"
        for path in uploads.rglob("*"):
            if path.is_file():
                zf.write(path, pathlib.PurePosixPath("uploads") / path.relative_to(uploads).as_posix())
        zf.write(DUMP, "ietm-dump.sql")
    print(f"zip {ZIP_PATH.stat().st_size} bytes", flush=True)


def connect() -> paramiko.SSHClient:
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    client.connect(
        HOST,
        username="Administrator",
        password=SSH_PW,
        timeout=30,
        allow_agent=False,
        look_for_keys=False,
        banner_timeout=30,
        auth_timeout=30,
    )
    return client


def run(client: paramiko.SSHClient, command: str, timeout: int = 120) -> str:
    stdin, stdout, stderr = client.exec_command(command, timeout=timeout)
    out = stdout.read().decode("utf-8", "replace")
    err = stderr.read().decode("utf-8", "replace")
    code = stdout.channel.recv_exit_status()
    text = out
    if err.strip():
        text += "\n---STDERR---\n" + err
    if code != 0:
        raise SystemExit(f"Remote command failed ({code}): {command}\n{text}")
    return text


def remote_script(jwt_secret: str) -> str:
    pg = PG_PW.replace("'", "''")
    jwt = jwt_secret.replace("'", "''")
    return f"""
$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path C:\\apps\\ietm | Out-Null
if (Test-Path C:\\apps\\ietm\\ietm-deploy.zip) {{ Remove-Item C:\\apps\\ietm\\ietm-deploy.zip -Force }}
Write-Output 'EXPAND'
Expand-Archive -Path C:\\Temp\\ietm-deploy.zip -DestinationPath C:\\apps\\ietm -Force
$os = Get-CimInstance Win32_OperatingSystem
$freeMb = [int]($os.FreePhysicalMemory / 1024)
$totalMb = [int]($os.TotalVisibleMemorySize / 1024)
Write-Output \"MEMORY free=$freeMb total=$totalMb\"
if ($freeMb -lt 1024) {{
  $conn = Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($conn) {{
    $svc = Get-CimInstance Win32_Service | Where-Object {{ $_.ProcessId -eq $conn.OwningProcess }}
    if ($svc) {{
      Write-Output \"STOP_ACCOUNTS_SERVICE=$($svc.Name)\"
      Stop-Service -Name $svc.Name -Force
    }} else {{
      Write-Output \"STOP_ACCOUNTS_PID=$($conn.OwningProcess)\"
      Stop-Process -Id $conn.OwningProcess -Force
    }}
  }} else {{
    Write-Output 'ACCOUNTS_NOT_LISTENING'
  }}
}} else {{
  Write-Output 'ACCOUNTS_LEFT_RUNNING'
}}
Write-Output 'NPM'
Set-Location C:\\apps\\ietm\\backend
& \"$env:ProgramFiles\\nodejs\\npm.cmd\" install --omit=dev --no-fund --no-audit
if ($LASTEXITCODE -ne 0) {{ exit $LASTEXITCODE }}
& \"$env:ProgramFiles\\nodejs\\npm.cmd\" install prisma@6.2.1 --no-save --no-fund --no-audit
if ($LASTEXITCODE -ne 0) {{ exit $LASTEXITCODE }}
& \"$env:ProgramFiles\\nodejs\\npx.cmd\" prisma generate
if ($LASTEXITCODE -ne 0) {{ exit $LASTEXITCODE }}
Write-Output 'DATABASE'
$env:PGPASSWORD = '{pg}'
$env:PGCLIENTENCODING = 'UTF8'
$psql = 'C:\\Program Files\\PostgreSQL\\16\\bin\\psql.exe'
& $psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -c \"SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = 'ietm' AND pid <> pg_backend_pid();\"
& $psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -c \"DROP DATABASE IF EXISTS ietm;\"
if ($LASTEXITCODE -ne 0) {{ exit $LASTEXITCODE }}
& $psql -U postgres -h localhost -d postgres -v ON_ERROR_STOP=1 -c \"CREATE DATABASE ietm;\"
if ($LASTEXITCODE -ne 0) {{ exit $LASTEXITCODE }}
& $psql -U postgres -h localhost -d ietm -v ON_ERROR_STOP=1 -f C:\\apps\\ietm\\ietm-dump.sql
if ($LASTEXITCODE -ne 0) {{ exit $LASTEXITCODE }}
@'
@echo off
set DATABASE_URL=postgresql://postgres:{pg}@localhost:5432/ietm?schema=public
set JWT_SECRET={jwt}
set JWT_EXPIRES_IN=1d
set PORT={API_PORT}
set HOST=127.0.0.1
set CORS_ORIGIN=https://crm.techfluent.in
set UPLOAD_DIR=C:\\apps\\ietm\\uploads
cd /d C:\\apps\\ietm\\backend
\"C:\\Program Files\\nodejs\\node.exe\" dist\\main.js >> C:\\apps\\ietm\\api.log 2>&1
'@ | Set-Content -Path C:\\apps\\ietm\\start-api.cmd -Encoding ASCII
Unregister-ScheduledTask -TaskName 'IETM-API' -Confirm:$false -ErrorAction SilentlyContinue
$action = New-ScheduledTaskAction -Execute 'C:\\Windows\\System32\\cmd.exe' -Argument '/c C:\\apps\\ietm\\start-api.cmd'
$trigger = New-ScheduledTaskTrigger -AtStartup
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable
Register-ScheduledTask -TaskName 'IETM-API' -Action $action -Trigger $trigger -Settings $settings -User 'SYSTEM' -RunLevel Highest -Force | Out-Null
if (Test-Path C:\\apps\\ietm\\api.log) {{ Remove-Item C:\\apps\\ietm\\api.log -Force }}
Start-ScheduledTask -TaskName 'IETM-API'
$ok = $false
for ($i = 0; $i -lt 30; $i++) {{
  try {{
    $r = Invoke-WebRequest -Uri http://127.0.0.1:{API_PORT}/api/settings -UseBasicParsing -TimeoutSec 3
    if ($r.StatusCode -eq 200) {{ $ok = $true; break }}
  }} catch {{}}
  Start-Sleep -Seconds 2
}}
if (-not $ok) {{
  Write-Output 'API_FAILED'
  if (Test-Path C:\\apps\\ietm\\api.log) {{ Get-Content C:\\apps\\ietm\\api.log -Tail 100 }}
  exit 1
}}
Write-Output 'API_OK'
"""


def update_caddy(client: paramiko.SSHClient) -> None:
    sftp = client.open_sftp()
    with sftp.open(r"C:\Caddy\Caddyfile", "r") as fh:
        original = fh.read().decode("utf-8")
    backup = original if "\r\n" in original else original.replace("\n", "\r\n")
    with sftp.open(r"C:\Caddy\Caddyfile.ietm-bak", "w") as fh:
        fh.write(backup.encode("utf-8"))
    marker = "\tredir / /pms 302\n"
    text = original.replace("\r\n", "\n")
    if "handle /IETM/api*" not in text:
        if marker not in text:
            raise SystemExit("Caddyfile no longer has the expected /pms redirect")
        text = text.replace(marker, marker + CADDY_SNIPPET)
    remote = text.replace("\n", "\r\n")
    with sftp.open(r"C:\Caddy\Caddyfile", "w") as fh:
        fh.write(remote.encode("utf-8"))
    sftp.close()
    caddy = r"C:\ProgramData\chocolatey\lib\caddy\tools\caddy.exe"
    try:
        print(run(client, f'"{caddy}" validate --config C:\\Caddy\\Caddyfile', timeout=60), flush=True)
        print(run(client, f'"{caddy}" reload --config C:\\Caddy\\Caddyfile', timeout=60), flush=True)
    except SystemExit:
        sftp = client.open_sftp()
        with sftp.open(r"C:\Caddy\Caddyfile.ietm-bak", "r") as fh:
            backup = fh.read()
        with sftp.open(r"C:\Caddy\Caddyfile", "w") as fh:
            fh.write(backup)
        sftp.close()
        run(client, f'"{caddy}" reload --config C:\\Caddy\\Caddyfile', timeout=60)
        raise


def main() -> None:
    build_zip()
    jwt_secret = secrets.token_hex(32)
    client = connect()
    try:
        run(client, "powershell -NoProfile -Command \"New-Item -ItemType Directory -Force -Path C:\\Temp,C:\\apps\\ietm | Out-Null\"")
        print("uploading", flush=True)
        sftp = client.open_sftp()
        sftp.put(str(ZIP_PATH), r"C:\Temp\ietm-deploy.zip")
        with sftp.open(r"C:\apps\ietm\remote-setup.ps1", "w") as fh:
            fh.write(remote_script(jwt_secret).replace("\n", "\r\n").encode("utf-8"))
        sftp.close()
        print("installing", flush=True)
        output = run(
            client,
            "powershell -NoProfile -ExecutionPolicy Bypass -File C:\\apps\\ietm\\remote-setup.ps1",
            timeout=900,
        )
        print(output, flush=True)
        print("caddy", flush=True)
        update_caddy(client)
        print("caddy reloaded", flush=True)
    finally:
        client.close()


if __name__ == "__main__":
    main()
