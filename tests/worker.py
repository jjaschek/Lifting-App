# Push-Server (server/worker.js) lokal prüfen: KV, Durable Object mit Alarm, Minuten-Cron – ohne Cloudflare
import os, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
errs = []
p = subprocess.run(['node', os.path.join(HERE, 'worker_mock.mjs')], capture_output=True, text=True, timeout=60)
print(p.stdout.strip())
if p.returncode != 0 or not p.stdout.strip().endswith('WORKER OK'): errs.append((p.stderr or p.stdout).strip()[-800:])
print('ERR', errs)
