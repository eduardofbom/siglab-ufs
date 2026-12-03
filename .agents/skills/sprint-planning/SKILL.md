---
name: sew-planning
description: Prepares an evidence-based sprint plan with the Sprint Goal, capacity, task selection, priorities, dependencies, risks, and deliverables. Use on Monday, when starting a new sprint, or when the backlog must be scoped.
---

# Sprint Planning

## Purpose

Produce a realistic, evidence-based sprint plan that selects the right work for the
available capacity and gives every selected task a clear investigation and validation
path. Planning is a decision-making activity, not an implementation activity.

## When to use

- Monday planning, or the first working session of a new sprint.
- A backlog needs prioritization, sizing, and a Sprint Goal.
- Tasks are too large or ambiguous to start safely.

## Hard constraints

- Read `AGENTS.md` first. This skill operates inside SEW.
- Do not modify application source code, configuration, infrastructure, migrations, or
  tests while planning.
- Do not invent task IDs, estimates, owners, commands, modules, or delivery dates.
- Write planning artifacts only under `docs/sprints/`.
- If the team does not use ISO-week sprint IDs, ask which identifier to use. The default
  is `YYYY-Www`, for example `2026-W45`.

## Inputs

Collect or request:

- The available task list, issue tracker links, and existing priorities.
- The previous sprint's `closing-report.md` and `retrospective.md`, if they exist.
- Team capacity for the week, including absences and operational support load.
- Known dependencies, external deadlines, and release constraints.
- The current repository state and the project commands that will be used for
  validation.

## Planning process

1. **Read the operating rules.** Read `AGENTS.md` and any sprint artifacts that already
   exist for the current sprint.
2. **Inspect the repository.** Verify the current branch, working tree, recent history,
   and build/test/lint scripts. Use read-only commands such as `git status`,
   `git branch -a`, `git log --oneline`, and `git diff`. Do not run `npm run lint` while
   planning because the script passes `--fix`.
3. **Inventory the work.** For every candidate task, record the task ID, a one-sentence
   outcome, the affected area, the investigation level, dependencies, and unknowns.
4. **Classify the investigation.** Use Level 1 for simple, isolated, low-risk tasks and
   Level 2 for large, cross-module, architectural, data, API, or high-risk changes. If
   uncertain, use Level 2.
5. **Estimate honestly.** Estimate relative effort and complexity, not optimistic
   calendar dates. Include investigation, implementation, testing, review, and
   integration effort. State the basis for each estimate.
6. **Define the Sprint Goal.** Write one outcome-focused goal that describes the value
   delivered and can be evaluated at closing. Do not use a list of tasks as the goal.
7. **Select work against capacity.** Reserve capacity for review, integration, incident
   response, and the Friday closing activities. Do not fill 100% of the week with new
   implementation.
8. **Defer explicitly.** Move tasks that do not fit into the deferred list with a reason
   and a proposed sprint. Do not silently drop work.
9. **Map dependencies.** Record ordering constraints, shared branches, external services,
   data migrations, and review dependencies.
10. **Define deliverables and evidence.** State what will exist at the end of the sprint
    and which commands or checks will prove it.
11. **Write the plan.** Copy `docs/sprints/templates/planning.md` into
    `docs/sprints/<sprint-id>/planning.md` and fill it in.

## Required output

A completed planning document with:

- Sprint identification and dates.
- Sprint Goal.
- Available capacity and assumptions.
- Selected tasks, each with an investigation level and owner.
- Deferred tasks with reasons.
- Priorities and sequencing.
- Dependencies.
- Risks and mitigations.
- Expected deliverables and validation evidence.
- Approval status.

## Quality checklist

- [ ] The Sprint Goal is outcome-focused and measurable.
- [ ] Every selected task has an ID, scope, investigation level, and acceptance signal.
- [ ] Capacity includes review, integration, and closing work.
- [ ] Deferred work is recorded, not hidden.
- [ ] Dependencies and risks are explicit.
- [ ] Uncertainties are marked `Unknown` with the decision needed.
- [ ] No application source code was modified during planning.
- [ ] The plan follows `AGENTS.md` and the actual repository commands.

## Handoff

End by listing the selected tasks that need investigation, the recommended investigation
level for each, and any decisions the human approver must make before Tuesday.
