# Project scripts

Scripts are grouped by purpose. Run from the project root; all test scripts use local/non-production targets by default.

## Automation test entry points

| Command | Scope |
|---|---|
| `zsh scripts/test/all.zsh` | Frontend tests, production typecheck/build (when dependencies exist), backend `clean verify`, security log scan |
| `zsh scripts/test/prd-2.zsh` | UI refactor regressions: frontend tests/build + auth/routing-related backend and API contract tests |
| `zsh scripts/test/prd-3.zsh` | Member registration/profile/management frontend and backend tests |
| `zsh scripts/test/prd-4.zsh` | Campaign Email/Push frontend, delivery, publication, engagement, analytics backend tests |
| `zsh scripts/test/prd-5.zsh` | Frontend tests/build, focused security/reliability backend tests, full backend verification and security log scan |

Run safe local API suites in addition to a PRD scope:

```zsh
zsh scripts/test/prd-2.zsh --api
```

The `--api` option is opt-in and executes the Phase 3 authentication, Phase 4 audience and Phase 5 campaign API suites where applicable. These suites need a running backend and local seed accounts; password may be supplied through `API_TEST_PASSWORD` or entered interactively. Never set this to a production target.

Fixture-dependent suites require explicit flags and disposable fixture IDs:

```zsh
zsh scripts/test/all.zsh --api --destructive-api --fixture-api
```

- `--destructive-api`: Phase 6 and Phase 7 tests; Phase 7 publishes and pauses a disposable campaign and cannot be rerun against the same campaign.
- `--fixture-api`: Phase 9 read-only analytics; Phase 8 member experience is included when `PHASE8_PUBLISHED_CAMPAIGN_ID` is set.
- Campaign fixture IDs are documented in `scripts/api-tests/README.md`.

## Output

`test-results/automation/summary.txt` summarizes PASS, FAIL, BLOCKED and SKIP. Each step's output is saved in a separate `.log`. Test output files may contain local fixture data; keep them private and do not share cookie jars or credentials.

## Existing API scripts

`scripts/api-tests/` remains the home for HTTP tests, shared curl/CSRF/auth helpers, and phase suites. The new `scripts/test/` directory orchestrates existing tests and adds consistent execution/reporting; it does not duplicate the API helpers or relocate existing script paths.

## Local development

- `scripts/dev/run-backend.zsh`: clean compile then start Spring Boot.
- `scripts/dev/verify-backend.zsh`: clean Maven verification.

### Security log scan notes

The security scanner scans repository `logs/` and `test-results/` by default. It does not sweep unrelated `/tmp` API-test scratch data; pass an explicit path to `zsh scripts/test/scan-logs.zsh /path/to/audit` when that data should be audited. It excludes `.headers` and `.cookies` files because these are intentional API-test session artifacts (cookie jars/response headers) stored with restrictive local permissions; these are credentials, not application logs. Do not share these files. Reserved test/example email domains (`.test`, `.invalid`, `.example`, `.localhost`, and `example.com/.org/.net`) are not treated as real-address findings; ordinary email domains remain scanned.
