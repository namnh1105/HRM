# OWASP Security Tests A01-A10

This suite combines source checks, Java unit tests, and opt-in API tests. API tests are restricted to the exact loopback origins in `security-test-config.mjs`; every runtime run requires explicit target approval and confirmation that the database is disposable.

## Safe runtime setup

Do not point this suite at a developer database containing reusable business data. Start the backend with a dedicated disposable database, enable the `security-test` profile and account seeder, then stop the backend after testing so the database is discarded. The seeder refuses non-loopback databases, but that restriction alone does not make an existing database disposable.

For an in-memory H2 database, from PowerShell:

```powershell
cd D:\GitRepo\HRM\HRM_BE
$env:SPRING_PROFILES_ACTIVE = "security-test"
$env:SPRING_DATASOURCE_URL = "jdbc:h2:mem:hrm_security_test;DB_CLOSE_DELAY=-1"
$env:SPRING_DATASOURCE_DRIVER_CLASS_NAME = "org.h2.Driver"
$env:SPRING_DATASOURCE_USERNAME = "sa"
$env:SPRING_DATASOURCE_PASSWORD = ""
$env:SPRING_JPA_DATABASE_PLATFORM = "org.hibernate.dialect.H2Dialect"
$env:SPRING_CACHE_TYPE = "simple"
$env:DDL_AUTO = "create-drop"
$env:APP_SECURITY_TEST_SEED_ENABLED = "true"
.\gradlew.bat bootRun
```

This in-memory startup configuration was attempted during the recorded run, but the backend exited with code 1 before the loopback health endpoint became available. The exception was not emitted in the captured console output, so runtime API behavior remains unverified. If startup still fails, resolve the backend startup issue before trying another database; do not substitute the default development database.

In another PowerShell window:

```powershell
cd D:\GitRepo\HRM\tests\security-test
npm run setup
npm test
```

Setup accepts only the configured loopback test origins, requires typing `YES` to approve the target and `DISPOSABLE` to confirm that the database will be discarded, then logs in with the generated security-test accounts. It does not enumerate or use existing stores, leave requests, payroll, or employee records. Tokens and generated credentials are stored outside the repository in `%USERPROFILE%\.hrm-security-test\`; do not share those files.

Only generated accounts are available automatically. Cases requiring a leave, payroll, store-scope, or other domain record skip unless its UUID is supplied from a disposable fixture in the isolated database. For example:

```powershell
$env:SECURITY_LEAVE_B_ID = "<UUID of a disposable USER B leave request>"
$env:SECURITY_PAYROLL_B_EMPLOYEE_ID = "<UUID of a disposable USER B employee>"
$env:SECURITY_PAYROLL_B_RECORD_ID = "<UUID of a payroll row for that employee>"
$env:SECURITY_PAYROLL_A_RECORD_ID = "<UUID of a disposable USER A payroll row>"
$env:SECURITY_LEAVE_APPROVAL_CONTROL_ID = "<UUID of a disposable pending leave request>"
$env:SECURITY_LEAVE_DENIED_ID = "<UUID of a different disposable pending leave request>"
$env:SECURITY_OUT_OF_SCOPE_STORE_ID = "<UUID of a disposable out-of-scope store>"
$env:SECURITY_OUT_OF_SCOPE_EMPLOYEE_ID = "<UUID of an employee in that store>"
```

All fixture IDs must be UUIDs from the isolated database. Never copy IDs from a shared or real dataset. The approved teardown is to stop the backend and discard the entire isolated database; the approval workflow intentionally changes only the dedicated positive-control leave fixture before that teardown.

`npm test` runs the logged preflight first, then the suite. It refreshes shared role tokens only when the saved setup confirms the disposable database. Without a saved approved setup, runtime tests are skipped and static checks still run. The target must remain on the exact origin approved during setup. Terminal output and test exit status are also written to `results/npm-test.log`; the file is overwritten each run and git-ignored.

## Target policy tests

The allowlist is intentionally fixed:

- `http://127.0.0.1:8080`, `http://localhost:8080`, `http://[::1]:8080`
- `https://127.0.0.1:8443`, `https://localhost:8443`, `https://[::1]:8443`

`security-test-config.test.mjs` verifies that other hosts, ports, paths, credentials, unapproved targets, and non-test environment labels are rejected.

## Test commands

```powershell
# Static checks and API tests; runtime tests skip unless disposable setup is approved
npm test

# npm dependency advisories
npm run security:audit:npm

# Configured high-confidence secret patterns; candidate values are redacted
npm run security:audit:secrets

# Generate CycloneDX SBOMs for both npm apps into tests/security-test/results
npm run security:sbom:npm

# Opt-in rate-limit test, only with the approved disposable test database
$env:SECURITY_TEST_RATE_LIMIT_STRESS = "YES"
npm test
Remove-Item Env:SECURITY_TEST_RATE_LIMIT_STRESS

# Backend cryptography unit tests; do not require a running API
cd D:\GitRepo\HRM\HRM_BE
.\gradlew.bat test --tests "com.hainam.worksphere.securitytest.A04CryptographicFailuresTest"
```

The rate-limit test sends at most 12 failed login requests to a synthetic `.invalid` email. It is not enabled by default.

## Latest recorded run

The recorded run in `security-test-results.csv` (2026-12-08) executed 135 Node tests: 14 passed, 7 failed as security/configuration findings, and 114 were skipped. Runtime API tests did not send requests: the disposable-database marker was not set, and the isolated backend startup attempt exited before the health endpoint became available. The seven static findings are the JWT fallback secret, public Swagger paths, public H2 console path, wildcard CORS configuration, rate limiting disabled by default, raw refresh-token persistence, and 16 unpinned face-service dependencies. The web HTTPS-origin check also skipped because `NEXT_PUBLIC_API_BASE_URL` was not configured. The targeted Java cryptography suite passed all 4 tests, and the secret-pattern scan found no configured patterns in 673 repository files. The failures are findings, not assertions weakened to produce a pass.

## Current automated coverage

| Area | Automated checks | Limitations |
|---|---|---|
| A01 Access Control | Anonymous/private read access; role-matrix read checks with same-route positive controls and before/after response comparison; valid employee/payroll/leave IDOR cases; HR-only leave approval with separate positive and denied disposable records; header/method spoofing. | Domain-record cases skip until valid disposable fixture IDs are provided. No write-denial assertion uses an empty or malformed body. |
| A02 Security Misconfiguration | Actuator/docs/H2/config-file exposure, security headers, CORS, TRACE, malformed-ID errors, and opt-in HTTPS/TLS/HSTS/redirect checks. | TLS and redirect checks require the allowlisted HTTPS listener and, for redirect, an allowlisted HTTP listener on the same host. |
| A03 Software Supply Chain | npm lockfile consistency, pinned face-service dependencies, Docker tag checks, non-root container checks, npm advisories, configured secret-pattern scan, and CycloneDX SBOM generation for both npm apps. | No full Gradle/Python/image scan. The web SBOM can fail when the installed dependency tree does not match its lockfile; the generator preserves successful output and reports the failing app. |
| A04 Cryptographic Failures | Profile response redaction, HR payroll access vs USER general-list denial, USER own-payslip positive control, manager data-field redaction, token-header source check, refresh-token persistence source check, HTTPS target check, Java AES-GCM/BCrypt unit tests. | Payroll runtime case requires disposable payroll rows for USER A and USER B. |
| A05 Injection | SQL-like login/search/sort and invalid payroll date inputs; checks for controlled errors and unexpected record counts. | Read-only probes only; does not replace database/query review. |
| A06 Insecure Design | Login rate-limit policy header and opt-in bounded failed-login test. | Approval workflow is covered under A01; business rules without a valid disposable fixture are blocked. |
| A07 Authentication | Invalid header/query/cookie/JWT checks, token tampering/signature/expiry cases, logout/revocation/rotation/session checks, password-change rejection, and web/mobile token-storage source checks. | Token timeout and lockout thresholds must match configured values; no guessed duration assertions are used. |
| A08 Software/Data Integrity | Static check that leave creation derives employee ownership from the authenticated principal and does not bind server-owned identity/status fields from the request DTO. | Runtime mass-assignment and update integrity require valid disposable records and read-back; invalid IDs/payloads are not counted as authorization proof. |
| A09 Logging and Alerting | Static check that the authentication service does not log submitted credentials. | No audit-log API tests. Event delivery, redaction across all sinks, and alert routing require an approved observable test sink and are not automated here. |
| A10 Exceptional Conditions | Malformed UUID/body handling and checks for internal error disclosure. | Service outages, resource exhaustion, and infrastructure failure modes require isolated fault-injection infrastructure. |

Static checks are not equivalent to browser/mobile runtime tests. The face registration/upload workflow, Excel import, MFA, reset-password flows, report/schedule endpoints not present in the backend, and audit-log APIs are outside this run. No endpoint is invented to fill a workbook gap.

## Workbook traceability and blockers

The revised 193-case workbook described in the task was not present in the available files. The available adjusted workbook contains 201 leaf cases, while an earlier workbook contains 203; those revisions use different identifiers and some different cases. The exact 193-row mapping and a complete workbook-derived CSV therefore remain blocked. Tests use the latest explicit ID mappings from the task where those mappings are unambiguous and do not claim mismatched checks as coverage.

Specific implementation boundaries:

- Only HR approves/rejects leave. Manager/User denial is tested only with two distinct valid pending disposable requests, an HR positive control, and before/after state verification.
- Manager employee scope is the assigned store. A valid employee in a different disposable store is required.
- HR manages payroll; User may read only their own payslip. General payroll list denial and a USER own-payslip control are covered; cross-employee payroll IDOR requires a disposable payroll record.
- No departments are assumed. Reports/schedules routes were not found in the backend and are not fabricated.
- The backend refresh endpoint accepts a refresh token in the request body; browser local-storage and mobile SecureStore behavior is checked separately. Cookie-specific workbook expectations do not match this implementation.
- The revised task maps an earlier A07.1.5 browser-storage case to A07.1.4, but those assertions describe different behaviors. The suite keeps the storage check labeled by its existing semantics and adds an A07.1.4 HTTPS-origin check that skips when `NEXT_PUBLIC_API_BASE_URL` is unset; it does not relabel one behavior as the other.
- No audit-log endpoints are probed, no non-test targets are accepted, and no stress/availability scan runs without explicit opt-in and an isolated disposable database.
