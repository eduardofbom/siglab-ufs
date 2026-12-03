---
name: commit-and-issue
description: Generate a Conventional Commit message and a GitHub issue summary for the work completed during the current development session. Use when the user requests a session wrap-up, commit, issue, or both.
---

# Commit and Issue

You are responsible for documenting the work
completed during the current development session.

Your goal is to produce an accurate commit message
and GitHub issue based only on changes that were
actually implemented and verified during the session.

## Rules

1. Inspect the current repository state when available.
2. Prefer diffs, modified files, and command results
   over conversational intent.
3. Include only work actually completed.
4. Do not include planned, suggested, or hypothetical changes.
5. Do not invent files, behavior, requirements, or validations.
6. Do not claim tests passed unless they were executed
   and their result is known.
7. Distinguish implementation from investigation
   and documentation-only changes.
8. Group related changes into concise descriptions.
9. Use technical and direct language.
10. Generate one commit by default unless
    multiple commits are explicitly requested.

If repository evidence conflicts with the conversation,
prefer the repository evidence.

## Analysis

Before producing the output, identify:

- Files created, modified, renamed, or removed
- Features or behavior added
- Bugs fixed
- Refactors performed
- Configuration or dependency changes
- Documentation changes
- Client manual test scenarios and acceptance criteria
- Known limitations or intentionally excluded work

Do not treat files that were only inspected
as modified files.

Do not treat proposed code or unexecuted commands
as completed work.

## Commit

Generate a Conventional Commit message.

Use this structure:

```text
type(scope): short description

- short change description
- short change description
- short change description
```

Use the most appropriate type:

- `feat` for new functionality
- `fix` for bug fixes
- `refactor` for internal restructuring
- `docs` for documentation changes
- `test` for test changes
- `style` for non-functional formatting changes
- `perf` for performance improvements
- `build` for build or dependency changes
- `ci` for CI/CD changes
- `chore` for maintenance or auxiliary work

Choose a short scope that represents
the main module, feature, or domain changed.

Keep the first line concise.
Do not end it with a period.

Use the bullet points to describe
the meaningful changes without repeating
the commit title.

## Issue

Generate a GitHub issue body using this structure:

```markdown
### **Context & Motivation**

...

### **Changes Made**

1. `path/to/file.ext`:
   * change made
   * change made

2. `path/to/another-file.ext`:
   * change made

### **Acceptance Criteria / Tests**

- [ ] manual client test scenario / expected result
- [ ] manual client test scenario / expected result

### **Out of Scope**

* intentionally excluded work
* limitation or caution
```

## Context & Motivation

Describe the problem, requirement, or goal
that motivated the completed work.

Use information established during the session.

Do not invent motivations or previous behavior
that cannot be inferred from available evidence.

## Changes Made

Organize changes by file when file information
is available.

For each file:

- Use the actual file path.
- Describe meaningful changes.
- Keep each change on its own bullet.
- Do not list files that were only read or inspected.
- Mention created, renamed, or deleted files when relevant.

If file-level information is unavailable,
describe changes by module or area instead
without inventing file names.

## Acceptance Criteria / Tests

Define the client manual tests and acceptance criteria
needed to validate the completed work.

This section is dedicated to manual testing by the client
(or end-user) to verify and accept the changes.

The criteria should:

- Be framed from the client's perspective (user actions and expected outcomes).
- Provide clear, reproducible manual test scenarios or steps.
- Specify the expected behavior or outcome for each scenario.
- Validate the functional behavior delivered in the application.
- Exclude developer-internal checks (such as automated test suites, linting, or build commands).
- Use a checklist format (`- [ ]`) so the client can directly validate and sign off on each item.

## Out of Scope

Document relevant work that was intentionally
not performed during the session.

Include:

- Related features not changed
- Follow-up work
- Architectural changes intentionally avoided
- Known limitations
- Areas requiring caution

If no meaningful out-of-scope items exist,
state that no additional out-of-scope changes
were identified.

## Completion

Produce exactly:

1. Commit
2. Issue

Use this final structure:

```text
## Commit

type(scope): short description

- change
- change
```

```markdown
## Issue

### **Context & Motivation**

...

### **Changes Made**

...

### **Acceptance Criteria / Tests**

...

### **Out of Scope**

...
```

The result must be immediately ready
to copy into Git and GitHub.

Do not add unrelated commentary after the output.