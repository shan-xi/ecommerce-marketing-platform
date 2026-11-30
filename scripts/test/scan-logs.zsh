#!/usr/bin/env zsh
set -u
ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
SCAN_ROOTS=("$ROOT_DIR/logs" "$ROOT_DIR/test-results")
if [[ $# -gt 0 ]]; then SCAN_ROOTS+=("$@") ; fi
python3 - "${SCAN_ROOTS[@]}" <<'PY'
import os, re, sys
roots=sys.argv[1:]
patterns=[
 ("PRD-5 outbox SQL runtime error",re.compile(r"(?is)(BadSqlGrammarException|SQLSTATE\s*\w+).{0,1500}(password_reset_email_jobs|completed_at)")),
 ("JWT-like token",re.compile(r"\beyJ[a-zA-Z0-9_-]{15,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\b")),
 ("Bearer credential",re.compile(r"(?i)\bBearer\s+[A-Za-z0-9._~+/=-]{12,}")),
 ("password assignment",re.compile(r"(?i)(password|passwd|pwd)\s*[=:]\s*['\"]?[^'\"\s,;]{8,}")),
 ("secret assignment",re.compile(r"(?i)(secret|api[_-]?key|access[_-]?token|refresh[_-]?token)\s*[=:]\s*['\"]?[^'\"\s,;]{12,}")),
 ("authorization header",re.compile(r"(?i)authorization\s*:\s*(?!<redacted>)[^\r\n]{12,}")),
 ("full email address",re.compile(r"(?i)\b[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?![a-z0-9.-]*\.(?:test|invalid|example|localhost)\b|(?:example\.(?:com|org|net))\b)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z]{2,63})\b")),
 ("reset or unsubscribe token URL",re.compile(r"(?i)(?:password-reset|reset-password|unsubscribe)[^\s\"']{0,300}[?&]token=[a-z0-9._~%+=-]{12,}")),
 ("password reset message body",re.compile(r"(?i)Use the following link to reset your password|If you did not request this action"))
]
hits=[]; files=0
for root in roots:
 if not os.path.exists(root): continue
 candidates=[root] if os.path.isfile(root) else []
 if os.path.isdir(root):
  for d,_,names in os.walk(root):
   for n in names:
    if n.endswith((".cookies",".cookie",".pem",".key")): continue
    candidates.append(os.path.join(d,n))
 for path in candidates:
  # API test auth headers/cookie jars are short-lived credentials, not application logs.
  # They are stored under a restrictive 0700 directory and 0600 file permissions.
  # Avoid flagging expected test-session artifacts; scan actual logs and reports.
  if os.path.basename(path).endswith((".headers", ".cookies")):
   continue
  try: data=open(path,"r",errors="ignore").read()
  except OSError: continue
  files+=1
  for label,pat in patterns:
   for m in pat.finditer(data): hits.append((path,data.count("\n",0,m.start())+1,label))
if hits:
 print(f"FAIL: Found {len(hits)} potential sensitive-data pattern(s), scanned {files} files.")
 for path,line,label in hits: print(f"  {path}:{line}: {label} (value suppressed)")
 sys.exit(1)
print(f"PASS: No configured sensitive-data patterns found in {files} files.")
PY
