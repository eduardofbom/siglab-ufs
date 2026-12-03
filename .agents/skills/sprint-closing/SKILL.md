---
name: sew-closing
description: Closes a SEW sprint by verifying the Definition of Done, summarizing delivered and incomplete work, reporting validation and review evidence, and producing the closing report and retrospective inputs. Use on Friday or when a sprint is being closed.
---

# Sprint Closing

## Purpose

Close the sprint with an accurate, evidence-based account of what was delivered, what was
not, what remains risky, and what the team should change next. Closing is not a
summary-writing exercise; it is the final verification gate.

## When to use

- Friday integration and closing.
- A sprint is being ended early or rolled over.
- A release or milestone requires a technical delivery report.

## Hard constraints

- Do not mark a task complete based only on compilation, a verbal report, or an
  unverified assumption.
- Do not fabricate test results, review outcomes, approvals, or dates.
- Do not modify application source code as part of closing.
- Do not merge or integrate unfinished, untested, or unapproved work.
- Do not hide incomplete tasks, deviations, or residual risks. Record them explicitly.
- Write closing artifacts only under `docs/sprints/`.

## Inputs

- `docs/sprints/<sprint-id>/planning.md`.
- Every task investigation and implementation document.
- Pull request links, review findings, and approval evidence.
- Test commands and observed results, including `NOT RUN` items.
- The current repository state, branch, and commit.
- Any incidents, blockers, or scope changes that occurred during the sprint.

## Closing process

1. **Read the plan.** Restate the Sprint Goal and the selected tasks. Confirm any approved
   scope changes.
2. **Verify the Definition of Done per task.** Check acceptance criteria, investigation
   alignment, tests, build/lint evidence, review findings, human approval, and
   documentation. Use the checklist in `AGENTS.md`.
3. **Inspect the repository.** Verify the final branch state, diff, and recent commits.
   Confirm that only intended changes are present and that no secrets or generated
   artifacts were added.
4. **Reconcile evidence.** Match each claimed result to a command, review record, or
   approval. Mark anything unverified as `Unknown` or `NOT RUN`.
5. **Classify the work.** List completed tasks, partially completed tasks, deferred
   tasks, and cancelled tasks with reasons.
6. **Summarize delivered changes.** Describe user-visible and technical outcomes, not
   only a file list. Note migrations, API changes, configuration changes, and operational
   impact.
7. **Report validation.** Include unit, integration, E2E, regression, build, lint, and
   Python results with exact commands and observed outcomes. State what could not run and
   why.
8. **Report review and approval.** Summarize findings by severity, their resolution, and
   any accepted risks. Confirm human approval where required.
9. **Record risks and unresolved issues.** Assign owners and follow-up actions. Do not
   bury them in prose.
10. **Record deviations.** Compare the delivered work with the plan and explain material
    differences.
11. **Write the closing report.** Copy `docs/sprints/templates/closing-report.md` into
    `docs/sprints/<sprint-id>/closing-report.md` and fill it in.
12. **Prepare the retrospective.** Copy `docs/sprints/templates/retrospective.md` into
    `docs/sprints/<sprint-id>/retrospective.md` and capture discussion points and action
    items.
13. **State the final sprint status.** Use an explicit status such as `Completed`,
    `Completed with accepted risks`, `Partially completed`, or `Not completed`.

## Required output

A completed closing report with:

- Sprint Goal and final status.
- Completed and incomplete tasks.
- Delivered changes and operational impact.
- Test and validation evidence.
- Review findings and approval status.
- Risks, unresolved issues, and owners.
- Deviations from the plan.
- Technical observations.
- Links to the planning document and task documents.

## Retrospective inputs

Capture:

- What went well.
- What did not go well.
- What should be improved.
- Technical bottlenecks.
- Process bottlenecks.
- Lessons learned.
- Action items with owners and target dates.

Keep the retrospective blameless and specific. Convert observations into actions that can
be verified in the next sprint.

## Quality checklist

- [ ] The Sprint Goal and scope changes are restated accurately.
- [ ] Every task has a completion status and evidence.
- [ ] The Definition of Done was verified, not assumed.
- [ ] Test, build, lint, and review evidence is reported exactly as observed.
- [ ] Incomplete work and residual risks are explicit.
- [ ] Deviations from the plan are documented.
- [ ] The closing report links to the plan and task documents.
- [ ] Retrospective action items are actionable and owned.
- [ ] No application source code was modified during closing.
- [ ] The final status is clear and defensible.

## Handoff

End with the final status, the unresolved risks that require follow-up, and the
retrospective action items for the next sprint.
