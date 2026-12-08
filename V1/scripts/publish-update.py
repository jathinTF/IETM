"""Replace the live IETM site files. Does not touch the database, uploads, or Caddy."""

from __future__ import annotations

import pathlib
import zipfile

import paramiko

ROOT = pathlib.Path(r"D:\IETM")
ZIP_PATH = pathlib.Path(r"C:\Users\mahes\AppData\Local\Temp\ietm-update.zip")
HOST = "35.154.226.11"
KEY = pathlib.Path.home() / ".ssh" / "pms_deploy_ed25519"

REMOTE = r"""
$ErrorActionPreference = 'Stop'
Write-Output 'REPLACE_WWW'
if (Test-Path 'C:\apps\ietm\www') { Remove-Item 'C:\apps\ietm\www' -Recurse -Force }
Write-Output 'EXPAND'
Expand-Archive -Path 'C:\apps\ietm\update.zip' -DestinationPath 'C:\apps\ietm' -Force
Remove-Item 'C:\apps\ietm\update.zip' -Force
Write-Output 'RESTART'
Stop-ScheduledTask -TaskName 'IETM-API' -ErrorAction SilentlyContinue
Get-NetTCPConnection -LocalPort 3020 -State Listen -ErrorAction SilentlyContinue |
  ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
Start-Sleep -Seconds 2
Start-ScheduledTask -TaskName 'IETM-API'
$ok = $false
for ($i = 0; $i -lt 20; $i++) {
  try {
    $s = Invoke-WebRequest -Uri http://127.0.0.1:3020/api/settings -UseBasicParsing -TimeoutSec 3
    $p = Invoke-WebRequest -Uri http://127.0.0.1:3020/uploads/seed-safety-datasheet.pdf -UseBasicParsing -TimeoutSec 3
    if ($s.StatusCode -eq 200 -and $p.StatusCode -eq 200) {
      Write-Output ("READY settings=" + $s.StatusCode + " pdf=" + $p.StatusCode + " bytes=" + $p.RawContentLength)
      $ok = $true
      break
    }
  } catch {
    Write-Output ("WAIT " + $i)
  }
  Start-Sleep -Seconds 2
}
if (-not $ok) {
  Write-Output 'NOT_READY'
  if (Test-Path 'C:\apps\ietm\api.log') {
    Get-Content 'C:\apps\ietm\api.log' -Tail 20 | Where-Object { $_ -notmatch 'postgres://|JWT|PASSWORD|SECRET' }
  }
  exit 1
}
$html = Get-Content 'C:\apps\ietm\www\index.html' -Raw
if ($html -match 'assets/index-[^"]+\.js') { Write-Output ("ASSET " + $Matches[0]) }
Remove-Item 'C:\apps\ietm\publish-update.ps1' -Force -ErrorAction SilentlyContinue
"""


def build_zip() -> None:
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
    print(f"zip {ZIP_PATH.stat().st_size} bytes", flush=True)


def connect() -> paramiko.SSHClient:
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    key = paramiko.Ed25519Key.from_private_key_file(str(KEY))
    client.connect(
        HOST,
        username="Administrator",
        pkey=key,
        timeout=30,
        allow_agent=False,
        look_for_keys=False,
        banner_timeout=30,
        auth_timeout=30,
    )
    return client


def main() -> None:
    build_zip()
    client = connect()
    try:
        sftp = client.open_sftp()
        sftp.put(str(ZIP_PATH), r"C:\apps\ietm\update.zip")
        with sftp.open(r"C:\apps\ietm\publish-update.ps1", "w") as fh:
            fh.write(REMOTE.replace("\n", "\r\n"))
        sftp.close()
        print("uploaded", flush=True)
        _stdin, stdout, stderr = client.exec_command(
            "powershell -NoProfile -ExecutionPolicy Bypass -File C:\\apps\\ietm\\publish-update.ps1",
            timeout=240,
        )
        out = stdout.read().decode("utf-8", "replace")
        err = stderr.read().decode("utf-8", "replace")
        print(out)
        if err.strip():
            print("---STDERR---")
            print(err)
        code = stdout.channel.recv_exit_status()
        if code != 0:
            raise SystemExit(code)
    finally:
        client.close()


if __name__ == "__main__":
    main()
