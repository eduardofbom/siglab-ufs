---
name: sew-code-review
description: Performs an independent, severity-classified review of a SEW implementation against its requirements, tests, security, performance, and architecture. Use on Thursday before human approval or whenever a change needs critical review.
---

# Sprint Code Review

## Purpose

Find defects and risks before integration. The review is independent, evidence-based, and
focused on whether the change is correct, safe, tested, and maintainable against the
approved task.

## When to use

- Thursday finalization, before human review and integration.
- A pull request is ready for critical review.
- A change touches security, authorization, tenant isolation, persistence, external
  integrations, or shared contracts.

## Hard constraints

- **Do not edit files.** Do not fix the findings you report.
- Do not run commands that modify the repository. Use read-only inspection commands.
  `npm run lint` is not allowed because it passes `--fix`; `npm run build` writes
  `dist/`; do not run either.
- Do not approve work based on compilation alone.
- Do not fabricate test results or assume a command succeeded.
- Do not accept "it works" without evidence. If a claim is unverified, report it as
  unverified.
- Do not modify the implementation or the sprint documents. The reviewer produces
  findings; the author or primary agent records them.

## Inputs

- The task ID, planning document, and investigation with acceptance criteria.
- The implementation document, including validation evidence.
- The branch, commit range, and full diff.
- Relevant tests and test results.
- Security and architecture context from `AGENTS.md`.

## Review process

1. **Establish the baseline.** Read `AGENTS.md`, the task, the investigation, and the
   implementation document. Confirm the reviewed commit or working-tree range.
2. **Inspect the diff.** Read the full diff, not only the latest commit. Check for
   accidental changes, unrelated files, debug code, secrets, and generated artifacts.
3. **Verify requirements.** Map each acceptance criterion to evidence in the code and
   tests. Report missing or partial coverage.
4. **Review correctness.** Look for logic errors, boundary conditions, null/undefined
   handling, date/time and timezone mistakes, race conditions, transaction gaps, and
   incorrect error propagation.
5. **Review security and tenancy.** Check authorization, IDOR, tenant isolation, input
   validation, output encoding, secrets handling, logging, and error disclosure.
6. **Review persistence and performance.** Check query shape, N+1 risks, indexes,
   pagination, transaction scope, migrations, and dual-database behavior where relevant.
7. **Review tests.** Check that tests assert the changed behavior, cover negative and
   authorization cases, avoid fragile mocks, and actually run. Distinguish executed
   evidence from unverified claims.
8. **Review maintainability.** Check naming, module boundaries, dependency injection,
   DTO/type quality, duplication, and adherence to existing conventions.
9. **Look for regressions.** Consider callers, API consumers, migrations, scheduled jobs,
   and backward compatibility.
10. **Classify findings.** Use the severity scale below and provide evidence, impact, and
    a suggested correction for every significant finding.
11. **State the verdict.** Approve, approve with changes, request changes, or block.

## Severity scale

| Severity | Meaning |
| --- | --- |
| **Critical** | Exploitable security issue, data loss/corruption, broken authorization, or a defect that makes the feature unusable in production. Blocks integration. |
| **High** | Serious functional defect, tenant-isolation gap, material regression, or missing test for a high-risk path. Blocks integration until resolved or explicitly accepted. |
| **Medium** | Correctness or maintainability issue with a practical workaround or limited blast radius. Should be fixed before integration when feasible. |
| **Low** | Minor quality, consistency, or documentation issue. Can be deferred with a follow-up. |
| **Informational** | Observation, question, or suggestion that does not require action. |

Critical and High findings block approval until resolved or explicitly accepted by the
human approver with documented rationale.

## Finding format

Every significant finding must include:

```text
Severity: <Critical | High | Medium | Low | Informational>
Location: <file>:<line or symbol>
Evidence: <what the code does and why it is a problem>
Impact: <affected behavior, users, data, or security boundary>
Suggested correction: <specific, minimal correction>
```

Do not report a finding without evidence. If evidence is insufficient, report it as an
open question or an unverified risk.

## Review checklist

- [ ] The reviewed range and commit are identified.
- [ ] The diff contains only task-related changes.
- [ ] Every acceptance criterion is mapped to code and test evidence.
- [ ] Logic, boundary conditions, and error handling are sound.
- [ ] Authorization, tenant isolation, input validation, and secrets handling are safe.
- [ ] Persistence, transactions, indexes, pagination, and migrations are correct.
- [ ] Tests are relevant, meaningful, and actually executed.
- [ ] API contracts and backward compatibility are preserved or intentionally changed.
- [ ] No debug code, sensitive data, or generated artifacts are included.
- [ ] Findings are severity-classified with evidence, impact, and a suggested correction.
- [ ] The verdict is explicit.
- [ ] No files were modified during review.

## Handoff

Return the structured findings, the verdict, and the residual risks. The author addresses
findings in the implementation document; the human approver decides whether any
Critical/High finding is acceptable and why.
