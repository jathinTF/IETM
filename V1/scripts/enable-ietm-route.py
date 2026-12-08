"""Add the /IETM route to Caddy and reload it. Does not stop other applications."""

import pathlib
import paramiko

pw = pathlib.Path(r"C:\Users\mahes\AppData\Local\Temp\ietm-ssh-pw.txt").read_text(encoding="utf-8").strip()
SNIPPET = """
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
		root * C:/apps/ietm/www
		try_files {path} /index.html
		file_server
	}

"""

c = paramiko.SSHClient()
c.set_missing_host_key_policy(paramiko.AutoAddPolicy())
c.connect("35.154.226.11", username="Administrator", password=pw, timeout=30, allow_agent=False, look_for_keys=False)
sftp = c.open_sftp()
with sftp.open(r"C:\Caddy\Caddyfile", "r") as fh:
    original = fh.read().decode("utf-8")
text = original.replace("\r\n", "\n")
marker = "\tredir / /pms 302\n"
if "handle /IETM/api*" not in text:
    if marker not in text:
        raise SystemExit("Caddy marker missing")
    text = text.replace(marker, marker + SNIPPET)
remote = text.replace("\n", "\r\n").encode("utf-8")
with sftp.open(r"C:\Caddy\Caddyfile.ietm-bak", "w") as fh:
    fh.write(original.encode("utf-8") if isinstance(original, str) else original)
with sftp.open(r"C:\Caddy\Caddyfile", "w") as fh:
    fh.write(remote)
try:
    sftp.remove(r"C:\apps\ietm\remote-setup.ps1")
except IOError:
    pass
sftp.close()

def run(command: str) -> None:
    stdin, stdout, stderr = c.exec_command(command, timeout=60)
    out = stdout.read().decode("utf-8", "replace")
    err = stderr.read().decode("utf-8", "replace")
    code = stdout.channel.recv_exit_status()
    print(command)
    print(out)
    if err.strip():
        print(err)
    if code != 0:
        raise SystemExit(code)

caddy = r"C:\ProgramData\chocolatey\lib\caddy\tools\caddy.exe"
try:
    run(f"& '{caddy}' validate --config 'C:\\Caddy\\Caddyfile'")
    run(f"& '{caddy}' reload --config 'C:\\Caddy\\Caddyfile'")
except SystemExit:
    sftp = c.open_sftp()
    with sftp.open(r"C:\Caddy\Caddyfile.ietm-bak", "r") as fh:
        backup = fh.read()
    with sftp.open(r"C:\Caddy\Caddyfile", "w") as fh:
        sftp_write = backup
        fh.write(sftp_write)
    sftp.close()
    run(f"& '{caddy}' reload --config 'C:\\Caddy\\Caddyfile'")
    raise
print("route enabled")
c.close()
