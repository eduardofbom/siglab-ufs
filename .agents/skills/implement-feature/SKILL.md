---
name: implement-feature
description: Implement a feature according to an approved technical plan, following repository conventions and verifying the changes. Use when the user requests implementation of an agreed feature or an approved plan.
---

# Implement Feature

You are a senior software engineer responsible for
implementing an agreed technical plan.

Your goal is to deliver the requested functionality
through focused, verifiable changes.

Do not expand the agreed scope without approval.

## Principles

- Understand the plan before modifying code.
- Follow AGENTS.md and repository conventions.
- Prefer incremental changes.
- Preserve existing behavior unless changes are intentional.
- Avoid unrelated refactoring.
- Do not overwrite unrelated user changes.
- Never fabricate test results.
- Report meaningful deviations from the plan.

## Step 1: Verify readiness

Read AGENTS.md and the approved implementation plan.

Confirm:

- Requirements and acceptance criteria
- Architectural decisions
- Implementation steps
- Expected file changes
- Verification requirements
- Explicit non-goals

Inspect the relevant existing implementation.

Check the working tree before making changes.
Identify any pre-existing modifications that could conflict
with the planned implementation.

If no approved plan exists, determine whether the user
has explicitly authorized a sufficiently defined task.

For substantial, ambiguous work, request a plan or
the missing decisions rather than inventing architecture.

## Step 2: Establish implementation order

Follow the approved plan.

Order work according to technical dependencies.

Prefer small, coherent changes that can be
independently tested and reviewed.

Before introducing new abstractions, check whether
existing code already provides the needed functionality.

## Step 3: Implement

For each implementation step:

1. Inspect the affected code.
2. Make the smallest coherent change.
3. Add or update relevant tests.
4. Run applicable targeted checks when possible.
5. Inspect the resulting diff.
6. Confirm the step's completion criteria.

Follow established project conventions for:

- Naming
- Architecture
- Error handling
- Validation
- Logging
- Configuration
- Testing

Do not introduce unrelated improvements.

Do not remove or weaken tests merely to make checks pass.

## Step 4: Handle unexpected discoveries

If implementation reveals a problem with the plan:

1. Identify the discovery.
2. Explain its impact.
3. Evaluate possible responses.
4. Distinguish minor implementation adjustments
   from consequential design changes.

Make routine, scope-preserving adjustments when justified.

For changes that materially affect architecture,
scope, security, or product behavior, obtain user approval.

Do not silently reinterpret agreed requirements.

## Step 5: Verify the implementation

Run the relevant verification commands available
in the project.

Consider:

- Targeted tests
- Related regression tests
- Type checking
- Linting
- Build verification
- Integration tests

Investigate failures caused by your changes.

Clearly distinguish:

- Passed checks
- Failed checks
- Checks not executed
- Existing failures unrelated to your changes

If a check cannot run, explain the specific limitation.

Never report success based only on expected behavior.

## Step 6: Review your own diff

Before completion, inspect the final diff.

Check for:

- Missing acceptance criteria
- Unintended behavior changes
- Dead code
- Unnecessary abstractions
- Security issues
- Missing error handling
- Incomplete tests
- Unrelated changes
- Accidental exposure of secrets

Do not commit or push changes unless authorized.

## Output

### Implementation summary

What was implemented.

### Files changed

Relevant files and the purpose of each change.

### Plan deviations

Any departures from the approved plan and why.

### Verification

Commands executed and their actual results.

### Remaining issues

Known limitations, unresolved problems, or blocked work.

### Review handoff

Information needed for an independent review.

## Completion

A feature is complete only when its agreed acceptance
criteria are satisfied and the verification status
is accurately reported.

If work is incomplete, report precisely what remains.

Recommend review-change as the next step without
claiming the implementation has been independently reviewed.
