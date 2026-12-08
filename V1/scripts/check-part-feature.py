import re
import urllib.request

html = urllib.request.urlopen("https://crm.techfluent.in/IETM/", timeout=20).read().decode("utf-8", "replace")
match = re.search(r"assets/index-[^\"']+\.js", html)
print("asset", match.group(0) if match else "none")
if not match:
    raise SystemExit(1)
js = urllib.request.urlopen("https://crm.techfluent.in/IETM/" + match.group(0), timeout=30).read().decode("utf-8", "replace")
for phrase in ("Add part location", "Click to place part", "Interactive parts", "Open 3D"):
    print(phrase, phrase in js)
