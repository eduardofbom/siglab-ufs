---
name: sew-development
description: Implements an approved SEW task against its investigation and acceptance criteria, with focused changes, tests, traceability, and deviation reporting. Use Tuesday through Thursday when the task is approved and investigated.
---

# Sprint Development

## Purpose

Deliver the approved task with the smallest correct, tested, and reviewable change that
satisfies the acceptance criteria and respects the repository's architecture and
conventions.

## When to use

- The sprint plan and the task investigation are approved.
- The task has a branch and a clear acceptance criteria set.
- The work is implementation, test writing, or implementation-document maintenance.

## Preconditions

Stop and request clarification if any of these are missing:

- An approved task ID and scope.
- An approved planning and investigation document.
- Acceptance criteria that can be verified.
- Explicit human approval to start implementation, as required by the existing local
  rules in `.agents/AGENTS.md`.
- A branch that follows the repository convention (`feat/<slug>`, `fix/<slug>`, or
  `refactor/<slug>`).

Do not treat a general request to investigate or "look at" a task as approval to
implement it.

## Hard constraints

- Follow the approved investigation. If it is wrong or incomplete, stop and update the
  investigation or record a documented deviation before changing direction.
- Keep changes focused on the task. Do not perform unrelated refactoring, dependency
  upgrades, formatting sweeps, or file moves.
- Do not introduce `any`; use explicit types, DTOs, and interfaces.
- Do not commit, push, merge, rewrite history, or create pull requests unless the user
  explicitly asks.
- Do not bypass authorization, tenant isolation, validation, or error-handling
  requirements to make a test pass.
- Do not claim a test or check passed unless it was executed and the result was observed.

## Development process

1. **Re-read the contract.** Read `AGENTS.md`, the planning document, the investigation,
   and the acceptance criteria.
2. **Verify the baseline.** Inspect `git status`, the current branch, and the relevant
   diff. Confirm that the working tree contains only intended changes.
3. **Trace the implementation.** Read the affected controllers, services, guards, DTOs,
   entities, repositories, migrations, and tests before editing. Follow existing naming,
   module, and error-handling patterns.
4. **Implement in small steps.** Make the smallest change that satisfies the next
   acceptance criterion. Keep unrelated cleanup out of the branch.
5. **Protect boundaries.** Apply input validation, safe error handling, least privilege,
   tenant isolation, and transaction boundaries where the task requires them. Preserve
   existing API contracts unless the investigation approves a change.
6. **Write tests with the change.** Add or update unit tests for business logic,
   validation, authorization, tenant isolation, and regressions. Use integration/E2E
   tests when the change crosses module, database, HTTP, or auth boundaries, but do not
   claim E2E coverage while `test/jest-e2e.json` is missing.
7. **Run the relevant checks.** Use the repository commands:
   - `npm test` for unit tests.
   - `npm run test:cov` only when coverage is requested or useful; no threshold is
     configured.
   - `npm run build` for the Nest build.
   - `npm run lint` with the understanding that it passes `--fix` and may modify files.
   - `python -m unittest discover -s test -p 'test_*.py'` for Python helpers when the
     active interpreter has the dependencies from `requirements-py.txt`.
   Report the exact command, environment, exit status, and observed result. If a command
   cannot run, report `NOT RUN` with the reason.
8. **Review your own diff.** Check for accidental changes, debug output, secrets, unsafe
   logging, missing tests, and convention drift.
9. **Update the implementation document.** Copy
   `docs/sprints/templates/implementation.md` into
   `docs/sprints/<sprint-id>/implementations/<task-id>.md` and record the changes,
   decisions, tests, validation results, deviations, limitations, and review status.
10. **Hand off to review.** Provide the reviewer with the task, investigation,
    implementation document, diff, and the exact validation evidence.

## Project-specific checks

- NestJS guards: a module that declares a controller using a guard must import the module
  that provides the guard, or provide the guard directly.
- RBAC and multi-tenant behavior: preserve the canonical profile/function mapping and
  tenant boundaries. `PERFIL_USUARIO.tipo` is a string column. Normalize
  `x-profile-role` by removing accents. A Síndico is limited to their active
  condominium; a Parceiro Administrador is limited to their own `IdParceiro`.
- RBAC writes that touch functions, permissions, and links must use transactions.
- Add indexes for critical foreign keys when introducing or changing schema.
- Listing endpoints must support `page`, `pageSize` (default `5`), `totalItems`, and
  `totalPages`, with the list in `data` and pagination metadata.
- Do not expose stack traces or sensitive details in API errors.
- Database changes must account for both the PostgreSQL primary connection and the
  `azure_sql` MSSQL connection when the affected code uses both.

## When the investigation is insufficient

- Stop before making a material guess.
- Record the missing fact, the evidence available, and the decision needed.
- Ask for clarification or recommend returning to investigation.
- If a deviation is approved, document it in the implementation document with the
  reason and impact.

## Required output

A completed implementation document with:

- Task identification and branch.
- Investigation reference.
- Implementation summary and files changed.
- Technical decisions and trade-offs.
- Tests created or modified.
- Exact validation commands and observed results.
- Deviations from the investigation.
- Known limitations and follow-up work.
- Review status.

## Quality checklist

- [ ] The investigation and acceptance criteria were verified before coding.
- [ ] The change is limited to the approved task.
- [ ] Business rules, validation, authorization, and tenant isolation are correct.
- [ ] Error handling is safe and does not leak sensitive details.
- [ ] Tests cover the changed behavior and relevant edge cases.
- [ ] Build and lint were run or reported as `NOT RUN` with a reason.
- [ ] No secrets, debug artifacts, or unrelated changes were introduced.
- [ ] The implementation document is updated with evidence.
- [ ] The work is ready for independent review.

## Handoff

End with the acceptance criteria status, the evidence produced, the known risks, and a
request for independent review.
