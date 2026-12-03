---
name: sew-investigation
description: Investigates a task's architecture, affected files, business rules, risks, alternatives, acceptance criteria, and testing strategy before implementation. Use on Monday or before development when a task is not yet safe to implement.
---

# Technical Investigation

## Purpose

Remove material uncertainty before implementation. The investigation must give another
engineer enough evidence to implement the task without repeating the full analysis.

## When to use

- A selected task has no approved investigation.
- The affected modules, data flow, business rules, or compatibility constraints are
  unclear.
- A change crosses authentication, authorization, tenant boundaries, persistence,
  external integrations, or multiple modules.
- The implementation approach has meaningful alternatives.

## Hard constraints

- **Do not modify application source code.** This skill is read-only with respect to
  `src/`, tests, configuration, infrastructure, migrations, and build files.
- Do not implement features, fix bugs, refactor code, or update dependencies.
- Do not run commands that modify the repository. Use read-only inspection commands.
  `npm run lint` is not read-only because the repository script passes `--fix`.
- Write investigation artifacts only under `docs/sprints/`.
- Do not invent modules, endpoints, tables, commands, or requirements. Mark unknowns as
  `Unknown` and state what evidence or decision is needed.

## Inputs

- The approved task or issue, including its ID and requested outcome.
- The sprint planning document.
- The current branch, commit, and working-tree state.
- Relevant existing code, tests, migrations, documentation, and issue history.

## Investigation process

1. **Read the operating rules.** Read `AGENTS.md`, the task, and the planning document.
2. **Establish the baseline.** Record the current branch and commit. Inspect the working
   tree and the relevant diff. Do not assume the branch is clean.
3. **Map the current behavior.** Identify the entry points, controllers, services,
   guards, DTOs, entities, repositories, migrations, and external integrations involved.
   Cite files with line references where useful.
4. **Map the data flow.** Trace request/response flow, authorization checks, tenant
   scoping, database access, transactions, caching, and error handling.
5. **Inspect existing tests.** Note the testing conventions, relevant existing specs,
   test gaps, and whether the declared E2E setup is actually runnable.
6. **State the business rules.** Capture validations, profile/function mappings, tenant
   boundaries, pagination, soft-delete behavior, and any canonical exceptions. Separate
   verified rules from assumptions.
7. **Evaluate alternatives.** Describe at least two viable implementation approaches for
   non-trivial tasks, including trade-offs, operational impact, and backward
   compatibility. For simple Level 1 tasks, a short recommendation is sufficient.
8. **Recommend an approach.** Explain why it is the best fit for the existing
   architecture and conventions.
9. **Identify risks and dependencies.** Include regression risk, data migration risk,
   security risk, performance risk, external service dependency, and rollout/rollback
   concerns.
10. **Define acceptance criteria.** Make them observable and testable. Include negative
    cases, authorization boundaries, tenant isolation, validation failures, and
    compatibility requirements where relevant.
11. **Define the testing strategy.** Name the layers (unit, integration, E2E,
    regression), the cases to cover, the actual commands, and the environment
    prerequisites. Do not claim a layer is available when its configuration is missing.
12. **Document implementation steps.** Provide an ordered plan with dependencies and the
    files likely to change. Note where the implementer must stop and request a decision.
13. **Write the investigation.** Copy `docs/sprints/templates/investigation-task.md` into
    `docs/sprints/<sprint-id>/investigations/<task-id>.md` and fill it in.

## Investigation depth

### Level 1

Keep the document concise. Cover the problem, expected behavior, affected files, current
implementation, risks, acceptance criteria, implementation approach, and testing
approach. Do not create architectural analysis that the task does not need.

### Level 2

Include the full architecture and data-flow map, affected components, business rules,
alternatives, backward compatibility, data/API/migration impact, layered testing
strategy, sequencing, and rollout considerations. The document must be implementable by
another engineer without redoing the analysis.

## Evidence standard

- Cite the file path and, when useful, the line or symbol.
- Distinguish `Verified`, `Assumed`, and `Unknown`.
- Do not present a graph or report as evidence if it may be stale.
- If the graphify knowledge graph exists and is current, use it to orient architecture
  questions. Verify important findings against source files.
- Include exact commands only if they were executed or if they are declared in
  `package.json` and clearly marked as declared.

## Required output

A completed investigation document with:

- Task identification, branch, and status.
- Problem, expected behavior, current implementation.
- Affected files, modules, data stores, endpoints, and dependencies.
- Technical analysis and business rules.
- Alternatives and recommended approach.
- Risks, regressions, and compatibility notes.
- Acceptance criteria.
- Testing strategy and commands.
- Ordered implementation steps.
- Open questions and decisions needed.

## Quality checklist

- [ ] The investigation is grounded in inspected code, not assumptions.
- [ ] Current behavior and expected behavior are separate and explicit.
- [ ] Affected modules and data flows are mapped.
- [ ] Business rules, authorization, and tenant boundaries are covered when relevant.
- [ ] Alternatives and trade-offs are documented for non-trivial work.
- [ ] Acceptance criteria are observable and testable.
- [ ] The testing strategy uses real repository commands.
- [ ] Unknowns and decisions are explicit.
- [ ] No application source code or repository configuration was modified.
- [ ] The document is written under `docs/sprints/` and is ready for review.

## Handoff

End with the recommended implementation sequence, the blocking unknowns, and the
acceptance criteria the implementer and reviewer must use.
