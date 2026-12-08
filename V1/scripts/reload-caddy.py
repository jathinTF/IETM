"""Reload Caddy after the IETM route was written, then remove the setup script."""

import pathlib
import paramiko

pw = pathlib.Path(r"C:\Users\mahes\AppData\Local\Temp\ietm-ssh-pw.txt").read_text(encoding="utf-8").strip()
c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect("35.154.226.11", username="Administrator", password=pw, timeout=30, allow_agent=False, look_for_keys=False)
cmd = (
    "powershell -NoProfile -Command "
    "\"& 'C:\\ProgramData\\chocolatey\\lib\\caddy\\tools\\caddy.exe' validate --config 'C:\\Caddy\\Caddyfile'; "
    "if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; "
    "& 'C:\\ProgramData\\chocolatey\\lib\\caddy\\tools\\caddy.exe' reload --config 'C:\\Caddy\\Caddyfile'; "
    "Select-String -Path 'C:\\Caddy\\Caddyfile' -Pattern 'IETM' | ForEach-Object { $_.Line }; "
    "Remove-Item 'C:\\apps\\ietm\\remote-setup.ps1' -Force -ErrorAction SilentlyContinue\""
)
stdin, stdout, stderr = c.exec_command(cmd, timeout=60)
print(stdout.read().decode("utf-8", "replace"))
err = stderr.read().decode("utf-8", "replace")
code = stdout.channel.recv_exit_status()
if err.strip():
    print("---STDERR---")
    print(err)
print("exit", code)
c.close()
