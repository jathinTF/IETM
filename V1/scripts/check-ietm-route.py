import pathlib
import paramiko

pw = pathlib.Path(r"C:\Users\mahes\AppData\Local\Temp\ietm-ssh-pw.txt").read_text(encoding="utf-8").strip()
c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect("35.154.226.11", username="Administrator", password=pw, timeout=30, allow_agent=False, look_for_keys=False)
cmd = r'''powershell -NoProfile -Command "Write-Output '---FILES---'; Get-ChildItem C:\apps\ietm\www -Recurse -File | Select-Object -ExpandProperty FullName; Write-Output '---LOCALAPI---'; (Invoke-WebRequest -Uri http://127.0.0.1:3020/api/settings -UseBasicParsing).Content.Substring(0,180); Write-Output '---CADDY---'; Select-String -Path C:\Caddy\Caddyfile -Pattern 'IETM|3020' | ForEach-Object { $_.Line }"'''
stdin, stdout, stderr = c.exec_command(cmd, timeout=40)
print(stdout.read().decode("utf-8", "replace"))
err = stderr.read().decode("utf-8", "replace")
if err.strip():
    print("---STDERR---")
    print(err)
c.close()
