---
name: sew-testing
description: Defines, executes, and evaluates the SEW testing strategy across unit, integration, end-to-end, regression, and security cases, reporting only observed results. Use during development, Thursday validation, or when test coverage is uncertain.
---

# Sprint Testing

## Purpose

Provide credible evidence that the change satisfies its acceptance criteria and does not
regress critical behavior. Testing is a delivery activity, not a formality performed
after coding.

## When to use

- A task has an approved investigation and implementation work is underway.
- Acceptance criteria need to be translated into executable checks.
- Thursday validation or Friday regression checks are being prepared.
- A reviewer needs to know which test layers and cases are covered.

## Hard constraints

- Never fabricate a test result, command output, exit code, or coverage number.
- Never claim a test passed unless it was executed and the result was observed.
- Report a test as `NOT RUN` when the environment, credentials, services, or
  configuration are unavailable, and state the reason.
- Do not use `npm run lint` as a substitute for testing. The script runs ESLint with
  `--fix` and may modify files.
- Do not weaken assertions, delete tests, or bypass business rules to obtain a green
  result.
- Do not change application source code when this skill is used strictly for evaluation;
  if a test reveals a defect, report it and route the fix through the approved
  implementation flow.

## Repository test facts

| Layer | Command | Current status |
| --- | --- | --- |
| Unit | `npm test` | Available; Jest uses `rootDir: src` and `*.spec.ts` |
| Coverage | `npm run test:cov` | Available; writes coverage output, no configured threshold |
| E2E | `npm run test:e2e` | Script declared, but `test/jest-e2e.json` is missing; not currently runnable |
| Python helpers | `python -m unittest discover -s test -p 'test_*.py'` | Depends on the active interpreter and `requirements-py.txt` |

Verify the active interpreter before running Python tests. Do not assume `python` points
to a virtual environment with the required packages.

## Testing process

1. **Read the task contract.** Read the acceptance criteria and investigation testing
   strategy before selecting tests.
2. **Inspect existing conventions.** Find the nearest existing specs and mirror their
   structure, naming, mocking style, and assertion patterns. Existing examples include
   `src/app.controller.spec.ts`, `src/cors.spec.ts`,
   `src/registration-audit/audit.spec.ts`, and
   `src/reports/reports-wall-clock.spec.ts`.
3. **Choose the layers.**
   - Unit tests for business logic, validation, transformations, guards, and pure
     functions.
   - Integration tests for module wiring, persistence, migrations, HTTP boundaries, and
     external adapters.
   - E2E tests for critical user or API flows, only when the E2E configuration exists.
   - Regression tests for previously broken behavior and incident follow-ups.
   - Security tests for authorization, tenant isolation, and input validation.
4. **Identify edge cases.** Include empty, malformed, boundary, duplicate, unauthorized,
   cross-tenant, and failure-path inputs. Cover timezone/date behavior where relevant.
5. **Execute the narrowest useful command first.** Use Jest filters or the Python test
   module for fast feedback, then run the broader suite when appropriate.
6. **Capture evidence.** Record the command, environment, exit status, pass/fail counts,
   failing test names, and the relevant error message. Do not paste unnecessary logs.
7. **Evaluate coverage.** Check whether the changed behavior and its negative cases are
   asserted. Missing coverage is a finding, not an automatic failure, unless the task
   requires it.
8. **Report honestly.** Distinguish `PASS`, `FAIL`, `NOT RUN`, and `FLAKY`. Include the
   reason for anything not run.

## Test design expectations

- Tests must assert observable behavior, not implementation details, unless the
  implementation detail is the contract.
- Mock external services and persistence at the appropriate boundary. Do not mock the
  behavior under test.
- Include at least one negative or authorization test for security-sensitive changes.
- Preserve timezone and date semantics when testing report or audit features.
- Keep tests deterministic. Avoid real clocks, random data, network calls, and shared
  mutable state unless the test explicitly controls them.
- For database or dual-connection code, state which connection the test exercises.

## Reporting format

Use this structure in the implementation document or review response:

```text
Command: <exact command>
Environment: <local | CI | container | NOT RUN>
Result: <PASS | FAIL | NOT RUN | FLAKY>
Evidence: <exit code, counts, failing test names, relevant error>
Coverage notes: <covered and missing cases>
```

## Quality checklist

- [ ] The acceptance criteria map to concrete test cases.
- [ ] The appropriate unit/integration/E2E/regression layers were considered.
- [ ] Edge cases, validation failures, and authorization boundaries are covered.
- [ ] Existing test conventions were followed.
- [ ] The exact commands and observed results are recorded.
- [ ] Missing coverage and unavailable layers are reported.
- [ ] No test result was fabricated or assumed.
- [ ] No application code was weakened to make a test pass.

## Handoff

End with the evidence table, the uncovered risks, and the recommended next validation
step. If a defect was found, route it to the development flow instead of silently fixing
it.
