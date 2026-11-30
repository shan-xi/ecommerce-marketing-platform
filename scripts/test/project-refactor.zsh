#!/usr/bin/env zsh
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT_DIR"

fail() { print -u2 -- "FAIL: $*"; exit 1; }
pass() { print -- "PASS: $*"; }

command -v docker >/dev/null 2>&1 || fail "Docker CLI is required."
docker compose version >/dev/null 2>&1 || fail "Docker Compose plugin is required."
command -v curl >/dev/null 2>&1 || fail "curl is required."
command -v node >/dev/null 2>&1 || fail "Node.js is required to parse JSON responses."

SMOKE_DIR="$(mktemp -d "${TMPDIR:-/tmp}/marketing-platform-smoke.XXXXXX")"
PROJECT="marketing-platform-smoke-$$"
PORT="${PROJECT_REFRACTOR_SMOKE_PORT:-18088}"
BASE_URL="http://localhost:${PORT}"
SMOKE_PASSWORD="Smoke-${$}-LocalOnly-A9!"
ENV_FILE="$SMOKE_DIR/.env"
COOKIE_JAR="$SMOKE_DIR/cookies.txt"

cleanup() {
  local exit_code=$?
  docker compose --env-file "$ENV_FILE" -p "$PROJECT" down --volumes --remove-orphans >/dev/null 2>&1 || true
  rm -rf "$SMOKE_DIR"
  return $exit_code
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

awk -F= '$1 != "APP_PORT" && $1 != "DEMO_SEED_PASSWORD" && $1 != "DOCKER_FRONTEND_ORIGIN" && $1 != "APP_PUBLIC_BASE_URL_DOCKER" && $1 != "CAMPAIGN_PUBLIC_BASE_URL_DOCKER" { print }' .env.example > "$ENV_FILE"
cat >> "$ENV_FILE" <<ENV
APP_PORT=${PORT}
DEMO_SEED_PASSWORD=${SMOKE_PASSWORD}
DOCKER_FRONTEND_ORIGIN=http://localhost:${PORT}
APP_PUBLIC_BASE_URL_DOCKER=http://localhost:${PORT}
CAMPAIGN_PUBLIC_BASE_URL_DOCKER=http://localhost:${PORT}
ENV

compose() {
  env -u APP_PORT -u POSTGRES_DB -u POSTGRES_USER -u POSTGRES_PASSWORD \
    -u JWT_SECRET_BASE64 -u JWT_ISSUER -u JWT_AUDIENCE -u ACCESS_TOKEN_TTL -u REFRESH_TOKEN_TTL \
    -u DEMO_SEED_PASSWORD -u SPRING_DATASOURCE_URL_DOCKER -u DOCKER_SPRING_PROFILES_ACTIVE \
    -u DOCKER_FRONTEND_ORIGIN -u APP_PUBLIC_BASE_URL_DOCKER -u CAMPAIGN_PUBLIC_BASE_URL_DOCKER \
    -u DB_POOL_SIZE -u DB_MIN_IDLE -u RATE_LIMIT_CLEANUP_MS -u PASSWORD_RESET_EMAIL_POLL_DELAY_MS \
    -u MAIL_HOST -u MAIL_PORT -u MAIL_USERNAME -u MAIL_PASSWORD -u MAIL_FROM \
    -u PASSWORD_RESET_TOKEN_TTL_MINUTES -u CAMPAIGN_EMAIL_FROM -u CAMPAIGN_EMAIL_SENDER_NAME \
    -u CAMPAIGN_EMAIL_REPLY_TO -u CAMPAIGN_EMAIL_CONTACT_FOOTER -u CAMPAIGN_EMAIL_BATCH_SIZE \
    -u CAMPAIGN_EMAIL_SEND_DELAY_MS -u CAMPAIGN_EMAIL_POLL_DELAY_MS -u CAMPAIGN_EMAIL_BACKOFF_SECONDS \
    -u CAMPAIGN_EMAIL_BACKOFF_JITTER_PERCENT -u CAMPAIGN_EMAIL_SENDING_ENABLED \
    -u CAMPAIGN_EMAIL_PRODUCTION_READY -u TRUSTED_PROXY_CIDRS \
    docker compose --env-file "$ENV_FILE" -p "$PROJECT" "$@"
}

print -- "Project: $PROJECT"
print -- "URL: $BASE_URL"
print -- "The smoke suite uses a unique Compose project and disposable named volume."

compose config --quiet || fail "Compose configuration validation failed."
pass "Compose configuration"

compose up --build -d --wait --wait-timeout 240 || fail "Stack did not become healthy. Inspect: docker compose -p $PROJECT logs"
pass "Build and service startup"

if compose port backend 8080 2>/dev/null | grep -q .; then fail "Backend unexpectedly publishes a host port."; fi
if compose port postgres 5432 2>/dev/null | grep -q .; then fail "PostgreSQL unexpectedly publishes a host port."; fi
pass "Backend and PostgreSQL remain internal-only"

curl --fail --silent "$BASE_URL/" -o "$SMOKE_DIR/index.html" || fail "Frontend root did not return HTTP 200."
grep -q '<div id="root"' "$SMOKE_DIR/index.html" || fail "Frontend response is not the SPA index document."
pass "Nginx serves the production SPA"

curl --fail --silent "$BASE_URL/admin/campaigns" -o "$SMOKE_DIR/route.html" || fail "SPA direct route did not return HTTP 200."
grep -q '<div id="root"' "$SMOKE_DIR/route.html" || fail "SPA direct route did not return the app shell."
pass "SPA history fallback"

for endpoint in readyz livez actuator/health; do
  HEALTH_FILE="$SMOKE_DIR/health.json"
  curl --fail --silent "$BASE_URL/$endpoint" -o "$HEALTH_FILE" || fail "Backend health proxy failed for /$endpoint."
  node -e 'const fs=require("fs"); const v=JSON.parse(fs.readFileSync(process.argv[1],"utf8")); if(v.status!=="UP") process.exit(1)' "$HEALTH_FILE" || fail "Backend health status is not UP for /$endpoint."
done
pass "Nginx to Backend liveness/readiness/health proxy"

CSRF_BODY="$(curl --fail --silent --dump-header "$SMOKE_DIR/csrf.headers" --cookie-jar "$COOKIE_JAR" "$BASE_URL/api/v1/auth/csrf")" || fail "CSRF bootstrap endpoint failed through Nginx."
grep -Eiq '^set-cookie: XSRF-TOKEN=.*; path=/' "$SMOKE_DIR/csrf.headers" || fail "CSRF cookie path is unexpected."
grep -Eiq '^set-cookie: XSRF-TOKEN=.*; samesite=lax' "$SMOKE_DIR/csrf.headers" || fail "CSRF cookie SameSite attribute is unexpected."
if grep -Ei '^set-cookie: XSRF-TOKEN=.*; (httponly|secure)(;|[[:space:]]|$)' "$SMOKE_DIR/csrf.headers" >/dev/null; then
  fail "Local CSRF cookie must be readable by the frontend and non-Secure on localhost HTTP."
fi
CSRF_TOKEN="$(printf '%s' "$CSRF_BODY" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const v=JSON.parse(s);process.stdout.write(v.data?.csrfToken||"")})')"
[[ -n "$CSRF_TOKEN" ]] || fail "CSRF response did not contain a token."
pass "Same-origin API proxy and CSRF bootstrap"

LOGIN_BODY="$(node -e 'process.stdout.write(JSON.stringify({email:"admin@example.test",password:process.argv[1]}))' "$SMOKE_PASSWORD")"
LOGIN_STATUS="$(curl --silent --output "$SMOKE_DIR/login.json" --dump-header "$SMOKE_DIR/login.headers" --write-out '%{http_code}' \
  --cookie "$COOKIE_JAR" --cookie-jar "$COOKIE_JAR" \
  -H 'Content-Type: application/json' -H "X-CSRF-TOKEN: $CSRF_TOKEN" \
  --data "$LOGIN_BODY" "$BASE_URL/api/v1/auth/login")"
[[ "$LOGIN_STATUS" == "200" ]] || fail "Login through Nginx returned HTTP $LOGIN_STATUS."
grep -Eiq '^set-cookie: access_token=.*; httponly' "$SMOKE_DIR/login.headers" || fail "Access cookie must be HttpOnly."
grep -Eiq '^set-cookie: access_token=.*; samesite=lax' "$SMOKE_DIR/login.headers" || fail "Access cookie SameSite attribute is unexpected."
grep -Eiq '^set-cookie: access_token=.*; path=/api/v1([;[:space:]]|$)' "$SMOKE_DIR/login.headers" || fail "Access cookie path is unexpected."
grep -Eiq '^set-cookie: refresh_token=.*; httponly' "$SMOKE_DIR/login.headers" || fail "Refresh cookie must be HttpOnly."
grep -Eiq '^set-cookie: refresh_token=.*; samesite=lax' "$SMOKE_DIR/login.headers" || fail "Refresh cookie SameSite attribute is unexpected."
grep -Eiq '^set-cookie: refresh_token=.*; path=/api/v1/auth([;[:space:]]|$)' "$SMOKE_DIR/login.headers" || fail "Refresh cookie path is unexpected."
if grep -Ei '^set-cookie: (access_token|refresh_token)=.*; secure([;[:space:]]|$)' "$SMOKE_DIR/login.headers" >/dev/null; then
  fail "Local HTTP auth cookies unexpectedly include Secure."
fi
curl --fail --silent --cookie "$COOKIE_JAR" "$BASE_URL/api/v1/auth/me" -o "$SMOKE_DIR/me.json" || fail "Authenticated /me request failed."
node -e 'const fs=require("fs"); const v=JSON.parse(fs.readFileSync(process.argv[1],"utf8")); if(v.data?.role!=="ADMIN") process.exit(1)' "$SMOKE_DIR/me.json" || fail "Authenticated /me response did not identify ADMIN."
pass "Login, auth cookie attributes, and authenticated session"

NO_CSRF_STATUS="$(curl --silent --output /dev/null --write-out '%{http_code}' \
  --request POST --cookie "$COOKIE_JAR" "$BASE_URL/api/v1/auth/refresh")"
[[ "$NO_CSRF_STATUS" == "403" ]] || fail "A refresh request without CSRF token should return HTTP 403, got $NO_CSRF_STATUS."
pass "CSRF rejects state-changing request without token"

REFRESH_STATUS="$(curl --silent --output "$SMOKE_DIR/refresh.json" --write-out '%{http_code}' \
  --request POST --cookie "$COOKIE_JAR" --cookie-jar "$COOKIE_JAR" \
  -H "X-CSRF-TOKEN: $CSRF_TOKEN" "$BASE_URL/api/v1/auth/refresh")"
[[ "$REFRESH_STATUS" == "200" ]] || fail "Session refresh through Nginx returned HTTP $REFRESH_STATUS."
curl --fail --silent --cookie "$COOKIE_JAR" "$BASE_URL/api/v1/auth/me" >/dev/null || fail "Session did not remain authenticated after refresh."
pass "Refresh-token rotation and continued session"

LOGOUT_STATUS="$(curl --silent --output /dev/null --write-out '%{http_code}' \
  --request POST --cookie "$COOKIE_JAR" --cookie-jar "$COOKIE_JAR" \
  -H "X-CSRF-TOKEN: $CSRF_TOKEN" "$BASE_URL/api/v1/auth/logout")"
[[ "$LOGOUT_STATUS" == "204" ]] || fail "Logout through Nginx returned HTTP $LOGOUT_STATUS."
pass "CSRF-protected logout"

# Verify the DB survives a container restart inside this disposable project.
compose exec -T postgres psql -U marketing_app -d marketing_platform -v ON_ERROR_STOP=1 \
  -c 'CREATE TABLE IF NOT EXISTS refactor_smoke_persistence (marker text PRIMARY KEY);' \
  -c "INSERT INTO refactor_smoke_persistence(marker) VALUES ('$PROJECT') ON CONFLICT DO NOTHING;" >/dev/null
compose restart postgres >/dev/null
for attempt in {1..30}; do
  if compose exec -T postgres pg_isready -U marketing_app -d marketing_platform >/dev/null 2>&1; then break; fi
  sleep 2
done
PERSISTED="$(compose exec -T postgres psql -U marketing_app -d marketing_platform -tAc "SELECT count(*) FROM refactor_smoke_persistence WHERE marker='$PROJECT'")"
[[ "${PERSISTED//[[:space:]]/}" == "1" ]] || fail "Database marker was not preserved after PostgreSQL restart."
pass "PostgreSQL data survives container restart"

# `down` without `-v` must preserve the isolated project's named volume.
compose down >/dev/null
compose up -d --wait --wait-timeout 240 || fail "Stack did not recover after ordinary compose down/up."
PERSISTED_AFTER_DOWN="$(compose exec -T postgres psql -U marketing_app -d marketing_platform -tAc "SELECT count(*) FROM refactor_smoke_persistence WHERE marker='$PROJECT'")"
[[ "${PERSISTED_AFTER_DOWN//[[:space:]]/}" == "1" ]] || fail "Database marker was not preserved after docker compose down/up."
pass "PostgreSQL data survives ordinary compose down/up"

# Confirm API readiness recovers after full stack recreation.
curl --fail --silent "$BASE_URL/readyz" >/dev/null || fail "Backend readiness did not recover after compose down/up."
pass "Backend readiness after full stack recreation"

print -- "\nProject Refactor smoke result: PASS"
print -- "Disposable project '$PROJECT' will now be removed, including its isolated volume."
