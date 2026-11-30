#!/usr/bin/env zsh
set -uo pipefail
set -o pipefail
ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT_DIR"
SCOPE="all"; RUN_API=false; RUN_DESTRUCTIVE_API=false; RUN_FIXTURE_API=false
RESULT_DIR="${TEST_RESULTS_DIR:-$ROOT_DIR/test-results/automation}"
mkdir -p "$RESULT_DIR"; chmod 700 "$RESULT_DIR" 2>/dev/null || true
REPORT="$RESULT_DIR/summary.txt"; : > "$REPORT"
PASS=0; FAIL=0; BLOCKED=0; SKIP=0; STEP_INDEX=0; RESULTS=()
usage() { cat <<'USAGE'
Usage: zsh scripts/test/run.zsh [--scope all|prd2|prd3|prd4|prd5] [options]
Options:
  --api                 Run safe API suites (auth, audience, campaign)
  --destructive-api     Also run fixture-dependent/destructive API suites (Phase 6/7)
  --fixture-api         Run fixture-dependent read/event suites (Phase 8/9)
  --help                Show this help
Environment:
  API_TEST_PASSWORD     Optional API test password (avoids prompts)
  PHASE6_DRAFT_CAMPAIGN_ID, PHASE6_ACTIVE_CAMPAIGN_ID, PHASE6_ACTIVE_COUPON_ID
  PHASE7_DRAFT_CAMPAIGN_ID, PHASE8_PUBLISHED_CAMPAIGN_ID, PHASE9_CAMPAIGN_ID
  TEST_RESULTS_DIR      Override output directory
All API scripts are guarded against non-local targets by default.
USAGE
}
while [[ $# -gt 0 ]]; do
  case "$1" in
    --scope) SCOPE="$2"; shift 2 ;;
    --api) RUN_API=true; shift ;;
    --destructive-api) RUN_API=true; RUN_DESTRUCTIVE_API=true; shift ;;
    --fixture-api) RUN_API=true; RUN_FIXTURE_API=true; shift ;;
    --help|-h) usage; exit 0 ;;
    *) print -u2 "Unknown option: $1"; usage; exit 2 ;;
  esac
done
if [[ "$SCOPE" != all && "$SCOPE" != prd2 && "$SCOPE" != prd3 && "$SCOPE" != prd4 && "$SCOPE" != prd5 ]]; then print -u2 "Unsupported scope: $SCOPE"; exit 2; fi
run_step() {
  local name="$1"; shift
  (( STEP_INDEX += 1 ))
  local slug="${name//[^A-Za-z0-9._-]/_}"
  slug="${slug[1,48]}"
  local log="$RESULT_DIR/$(printf %02d "$STEP_INDEX")-${slug}.log"
  print "\n===== $name ====="
  if "$@" 2>&1 | tee "$log"; then RESULTS+=("PASS | $name | $log"); (( PASS += 1 ));
  else local rc=$?; RESULTS+=("FAIL | $name | exit=$rc | $log"); (( FAIL += 1 )); print -u2 "FAILED: $name (exit $rc)"; fi
}
skip_step() { RESULTS+=("SKIP | $1 | $2"); (( SKIP += 1 )); print "SKIP: $1 — $2"; }
blocked_step() { RESULTS+=("BLOCKED | $1 | $2"); (( BLOCKED += 1 )); print "BLOCKED: $1 — $2"; }
node_ok=false; java_ok=false
command -v node >/dev/null 2>&1 && node_ok=true
command -v java >/dev/null 2>&1 && java_ok=true
run_frontend_tests() { if ! $node_ok; then blocked_step "Frontend Node tests" "Node.js not installed"; return; fi; run_step "Frontend Node test suite" npm --prefix frontend test; }
run_frontend_build() { if ! $node_ok; then blocked_step "Frontend typecheck/build" "Node.js not installed"; return; fi; if [[ ! -d frontend/node_modules ]]; then blocked_step "Frontend typecheck/build" "dependencies missing; run npm ci in frontend"; return; fi; run_step "Frontend typecheck and production build" npm --prefix frontend run build; }
run_backend_tests() { if ! $java_ok; then blocked_step "Backend Maven tests" "Java not installed"; return; fi; run_step "Backend Maven clean verify" ./mvnw -f backend/pom.xml clean verify; }
run_backend_focused() { if ! $java_ok; then blocked_step "Backend focused tests" "Java not installed"; return; fi; local selector="$1"; run_step "Backend focused tests ($selector)" ./mvnw -f backend/pom.xml clean -Dtest="$selector" test; }
run_security_scan() { run_step "Security log scan" zsh scripts/test/scan-logs.zsh; }
run_api_suite() { local script="$1"; if [[ ! -f "$script" ]]; then skip_step "$script" "script absent"; return; fi; run_step "API $(basename "$script")" zsh "$script"; }
print "Automation test scope: $SCOPE"; print "Results: $RESULT_DIR"
case "$SCOPE" in
  all) run_frontend_tests; run_frontend_build; run_backend_tests; run_security_scan ;;
  prd2) run_frontend_tests; run_frontend_build; run_backend_focused "AuthFlowIntegrationTest,AuthSecurityIntegrationTest,RefreshRotationIntegrationTest,AudienceSegmentApiIntegrationTest,CampaignRepositoryIntegrationTest,CouponServiceValidationTest,CampaignAnalyticsIntegrationTest" ;;
  prd3) run_frontend_tests; run_step "PRD-3 frontend member-related tests" node --test frontend/scripts/phase3-member.test.mjs frontend/scripts/member-management.test.mjs; run_backend_focused "MemberRegistrationIntegrationTest,MemberProfileIntegrationTest,AuthFlowIntegrationTest,AuthSecurityIntegrationTest,RefreshRotationIntegrationTest" ;;
  prd4) run_frontend_tests; run_step "PRD-4 frontend email/push tests" node --test frontend/scripts/prd4-email-push.test.mjs frontend/scripts/phase9-analytics.test.mjs; run_backend_focused "CampaignEmailIntegrationTest,Phase7PublicationDeliveryIntegrationTest,CampaignExperienceIntegrationTest,CampaignAnalyticsIntegrationTest" ;;
  prd5) run_frontend_tests; run_frontend_build; run_backend_focused "AuthSecurityIntegrationTest,AuthFlowIntegrationTest,RefreshRotationIntegrationTest,MemberRegistrationIntegrationTest,RateLimitServiceTest,RateLimitConcurrencyIntegrationTest,CampaignEmailIntegrationTest,DatabaseSchemaIntegrationTest,PasswordResetEmailOutboxIntegrationTest,PasswordResetEmailOutboxDeliveryIntegrationTest"; run_backend_tests; run_security_scan ;;
esac
if $RUN_API; then
  if [[ "$SCOPE" == all || "$SCOPE" == prd2 ]]; then run_api_suite scripts/api-tests/suites/phase3-auth-verification.zsh; run_api_suite scripts/api-tests/suites/phase4-audience-verification.zsh; run_api_suite scripts/api-tests/suites/phase5-campaign-verification.zsh; fi
  if [[ "$SCOPE" == all || "$SCOPE" == prd4 ]]; then if [[ -n "${PHASE8_PUBLISHED_CAMPAIGN_ID:-}" ]]; then run_api_suite scripts/api-tests/suites/phase8-member-experience-verification.zsh; else skip_step "Phase 8 live API" "PHASE8_PUBLISHED_CAMPAIGN_ID not set"; fi; fi
  if [[ "$SCOPE" == all || "$SCOPE" == prd3 ]]; then print "PRD-3 registration/reset API scenarios are covered by backend integration tests; standalone live API script not yet present."; fi
  if [[ "$SCOPE" == all || "$SCOPE" == prd5 ]]; then print "PRD-5 live rate-limit/reset/email reliability scenarios currently rely on backend integration tests."; fi
  if $RUN_DESTRUCTIVE_API; then
    if [[ -n "${PHASE6_DRAFT_CAMPAIGN_ID:-}" ]]; then run_api_suite scripts/api-tests/suites/phase6-coupon-claim-verification.zsh; else skip_step "Phase 6 live API" "PHASE6_DRAFT_CAMPAIGN_ID not set"; fi
    if [[ -n "${PHASE7_DRAFT_CAMPAIGN_ID:-}" ]]; then run_api_suite scripts/api-tests/suites/phase7-message-publication-delivery-verification.zsh; else skip_step "Phase 7 live API" "PHASE7_DRAFT_CAMPAIGN_ID not set (publishes and pauses a disposable campaign)"; fi
  fi
  if $RUN_FIXTURE_API; then if [[ -n "${PHASE9_CAMPAIGN_ID:-}" ]]; then run_api_suite scripts/api-tests/suites/phase9-analytics-verification.zsh; else skip_step "Phase 9 live API" "PHASE9_CAMPAIGN_ID not set"; fi; fi
else skip_step "Live API suites" "opt-in via --api; fixture-dependent suites need separate opt-ins"; fi
{
  print "Automation Test Summary — $(date)"; print "Scope: $SCOPE"; print "PASS: $PASS"; print "FAIL: $FAIL"; print "BLOCKED: $BLOCKED"; print "SKIP: $SKIP"; print ""; for item in "${RESULTS[@]}"; do print "$item"; done
} | tee "$REPORT"
print "\nReport: $REPORT"
(( FAIL == 0 ))
