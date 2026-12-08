"""Upload library media to the production server and point records at the local files."""

from __future__ import annotations

import os
import pathlib

import paramiko

ROOT = pathlib.Path(r"D:\IETM")
UPLOADS = ROOT / "backend" / "uploads"
HOST = "35.154.226.11"
REMOTE_DIR = r"C:\apps\ietm\uploads"
KEY = pathlib.Path.home() / ".ssh" / "pms_deploy_ed25519"
PW_FILE = pathlib.Path(r"C:\Users\mahes\AppData\Local\Temp\ietm-ssh-pw.txt")

FILES = [
    "astronaut.glb",
    "big-buck-bunny.mp4",
    "startup-demo.mp4",
    "maintenance-demo.mp4",
    "seed-certificate.pdf",
    "seed-techspec.pdf",
    "seed-operator-manual.pdf",
    "seed-maintenance-manual.pdf",
    "seed-installation-guide.pdf",
    "seed-safety-datasheet.pdf",
    "seed-system-diagram.svg",
    "seed-hydraulic-subsystem.svg",
    "seed-pump-exploded.svg",
    "seed-control-panel.svg",
    "seed-electrical-wiring.svg",
    "seed-control-arch.svg",
    "seed-maintenance-points.svg",
]

SQL = r"""
BEGIN;
UPDATE "MediaAsset"
SET url = '/uploads/big-buck-bunny.mp4', filename = 'big-buck-bunny.mp4',
    "mimeType" = 'video/mp4', type = 'VIDEO', size = 158008374
WHERE url ILIKE '%BigBuckBunny.mp4%'
   OR (filename = 'big-buck-bunny.mp4' AND url LIKE 'http%');
UPDATE "MediaAsset"
SET url = '/uploads/startup-demo.mp4', filename = 'startup-demo.mp4',
    "mimeType" = 'video/mp4', type = 'VIDEO', size = 2498125
WHERE url ILIKE '%ForBiggerBlazes.mp4%'
   OR (filename = 'startup-demo.mp4' AND url LIKE 'http%');
UPDATE "MediaAsset"
SET url = '/uploads/maintenance-demo.mp4', filename = 'maintenance-demo.mp4',
    "mimeType" = 'video/mp4', type = 'VIDEO', size = 2299653
WHERE url ILIKE '%ForBiggerEscapes.mp4%'
   OR (filename = 'maintenance-demo.mp4' AND url LIKE 'http%');
UPDATE "MediaAsset"
SET url = '/uploads/astronaut.glb', filename = 'astronaut.glb',
    "mimeType" = 'model/gltf-binary', type = 'MODEL3D', size = 2869044
WHERE url ILIKE '%Astronaut.glb%'
   OR (filename = 'astronaut.glb' AND url LIKE 'http%');
UPDATE "DataModule"
SET content = replace(replace(replace(replace(replace(replace(replace(replace(
    content::text,
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', '/uploads/big-buck-bunny.mp4'),
    'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', '/uploads/big-buck-bunny.mp4'),
    'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4', '/uploads/big-buck-bunny.mp4'),
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4', '/uploads/startup-demo.mp4'),
    'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4', '/uploads/startup-demo.mp4'),
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4', '/uploads/maintenance-demo.mp4'),
    'http://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4', '/uploads/maintenance-demo.mp4'),
    'https://modelviewer.dev/shared-assets/models/Astronaut.glb', '/uploads/astronaut.glb'
  )::jsonb
WHERE content::text LIKE '%commondatastorage.googleapis.com%'
   OR content::text LIKE '%modelviewer.dev/shared-assets%'
   OR content::text LIKE '%storage.googleapis.com/gtv-videos-bucket%';
COMMIT;
SELECT type || '|' || filename || '|' || url || '|' || size
FROM "MediaAsset"
WHERE type IN ('PDF', 'VIDEO', 'MODEL3D') OR url LIKE 'http%'
ORDER BY type, filename;
"""


def connect() -> paramiko.SSHClient:
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    errors: list[str] = []
    if KEY.exists():
        try:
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
            print("connected with key", flush=True)
            return client
        except Exception as exc:
            errors.append(type(exc).__name__)
            client.close()
            client = paramiko.SSHClient()
            client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    password = os.environ.get("IETM_SSH_PW", "").strip()
    if not password and PW_FILE.exists():
        password = PW_FILE.read_text(encoding="utf-8").strip()
    if not password:
        raise SystemExit("SSH login failed: " + ", ".join(errors or ["no credentials"]))
    client.connect(
        HOST,
        username="Administrator",
        password=password,
        timeout=30,
        allow_agent=False,
        look_for_keys=False,
        banner_timeout=30,
        auth_timeout=30,
    )
    print("connected", flush=True)
    return client


def main() -> None:
    missing = [name for name in FILES if not (UPLOADS / name).is_file()]
    if missing:
        raise SystemExit("missing local files: " + ", ".join(missing))
    glb = (UPLOADS / "astronaut.glb").read_bytes()[:4]
    if glb != b"glTF":
        raise SystemExit("astronaut.glb is not a glTF file")
    for name in ("big-buck-bunny.mp4", "startup-demo.mp4", "maintenance-demo.mp4"):
        head = (UPLOADS / name).read_bytes()[:12]
        if b"ftyp" not in head:
            raise SystemExit(f"{name} is not an mp4")
    for name in FILES[:4]:
        size = (UPLOADS / name).stat().st_size
        print(f"local {name} {size}", flush=True)

    client = connect()
    try:
        sftp = client.open_sftp()
        try:
            sftp.stat(REMOTE_DIR)
        except IOError:
            raise SystemExit(f"remote upload folder missing: {REMOTE_DIR}")
        for name in FILES:
            local = UPLOADS / name
            remote = REMOTE_DIR + "\\" + name
            print(f"upload {name} {local.stat().st_size}", flush=True)
            sftp.put(str(local), remote)
        with sftp.open(r"C:\apps\ietm\link-media.sql", "w") as handle:
            handle.write(SQL.replace("\n", "\r\n"))
        sftp.close()

        remote_ps = r"""
$ErrorActionPreference = 'Stop'
$line = Get-Content C:\apps\ietm\start-api.cmd | Where-Object { $_ -like 'set DATABASE_URL=*' } | Select-Object -First 1
if (-not $line) { Write-Output 'NO_DATABASE_URL'; exit 1 }
$uriText = $line.Substring('set DATABASE_URL='.Length)
$httpUri = [uri]$uriText.Replace('postgresql://','http://')
$env:PGPASSWORD = [uri]::UnescapeDataString(($httpUri.UserInfo -split ':',2)[1])
$psql = 'C:\Program Files\PostgreSQL\16\bin\psql.exe'
& $psql -U postgres -h localhost -d ietm -v ON_ERROR_STOP=1 -f C:\apps\ietm\link-media.sql
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Remove-Item C:\apps\ietm\link-media.sql -Force
Write-Output '--- FILES ---'
Get-Item C:\apps\ietm\uploads\astronaut.glb, C:\apps\ietm\uploads\big-buck-bunny.mp4, C:\apps\ietm\uploads\startup-demo.mp4, C:\apps\ietm\uploads\maintenance-demo.mp4 |
  ForEach-Object { $_.Name + ' ' + $_.Length }
"""
        stdin, stdout, stderr = client.exec_command("powershell -NoProfile -Command -", timeout=180)
        stdin.write(remote_ps.replace("\n", "\r\n"))
        stdin.channel.shutdown_write()
        out = stdout.read().decode("utf-8", "replace")
        err = stderr.read().decode("utf-8", "replace")
        print(out)
        safe = [
            line
            for line in err.splitlines()
            if "postgres://" not in line.lower() and "password" not in line.lower()
        ]
        if safe:
            print("---STDERR---")
            print("\n".join(safe))
        code = stdout.channel.recv_exit_status()
        if code != 0:
            raise SystemExit(code)
    finally:
        client.close()


if __name__ == "__main__":
    main()
