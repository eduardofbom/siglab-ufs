---
name: graphify
description: Use Graphify to build, inspect, query and maintain a semantic knowledge graph of the current codebase. Activate when exploring architecture, tracing dependencies, understanding unfamiliar modules, planning cross-module changes, or reviewing architectural impact.
---

# Graphify — Codebase Knowledge Graph

## Purpose

Use Graphify as a supplementary source of architectural context.

The knowledge graph helps identify:
- Modules, classes, functions and their relationships.
- Imports, calls, inheritance and dependencies.
- Architectural communities and highly connected components.
- Documentation concepts and their relationships to implementation.
- Potential impact areas before modifying code.

The graph supplements source-code inspection. It never replaces verification against the actual source files.

## 1. Initial Detection

Before using Graphify:

1. Check whether the `graphify` CLI is installed.
2. Check whether `graphify-out/graph.json` exists.
3. Check whether the official Graphify skill is installed and available.
4. Inspect `.gitignore` and project instructions.
5. Identify the repository root.

If Graphify is unavailable, explain the missing dependency and suggest:

```bash
uv tool install graphifyy
```

Do not silently simulate Graphify commands or pretend that a graph exists.

## 2. Graph Generation

When the repository has no graph, use the official Graphify skill or CLI.

For the AI-assisted workflow:

```text
/graphify .
```

For a CLI workflow (structural, no API key required; this project's configured mode):

```bash
graphify extract . --code-only
graphify cluster-only . --no-label
```

Omitting `--code-only` triggers semantic extraction, which requires a configured LLM backend key.

Use the appropriate installed integration for the current assistant.

The extraction should cover:
- Source code.
- Project documentation.
- Database schemas and migrations.
- Configuration files.
- Architectural documentation and ADRs.

Exclude:
- Dependencies and generated files.
- Build artifacts.
- Secrets and credentials.
- Large irrelevant binary files.
- Local environment files.

Respect existing Graphify configuration and project exclusions.

## 3. Semantic Extraction

Prefer the host assistant's model for semantic extraction when using the official skill.

When Gemini is explicitly configured, use it as the semantic extraction backend.

Check for:

- `GEMINI_API_KEY`
- `GOOGLE_API_KEY`

For headless Gemini extraction, install the optional dependency:

```bash
uv tool install "graphifyy[gemini]"
```

Do not expose API keys in logs, terminal output, documentation or generated files.

Never request credentials if the host assistant can perform semantic extraction itself.

Code-only extraction should remain local and deterministic.

## 4. Query Before Exploration

When investigating unfamiliar architecture, query Graphify before performing broad searches.

Useful commands:

```bash
graphify query "How does authentication work?"
graphify query "Where is user persistence implemented?"
graphify explain "UserService"
graphify path "UserController" "UserRepository"
```

Use scoped queries based on the task.

Examples:

- How does a request flow from controller to database?
- Which services depend on this module?
- Where are database transactions managed?
- Which components implement authorization?
- What could be affected by changing this entity?

After receiving graph results, inspect the actual source files before making technical decisions.

## 5. Before Modifying Code

For changes involving multiple modules:

1. Identify the relevant graph nodes.
2. Trace their dependencies.
3. Identify callers and dependents.
4. Inspect related tests.
5. Inspect the actual implementation.
6. Build an impact summary.

Report:
- Relevant components.
- Dependency relationships.
- Files likely to be affected.
- Potential regression areas.
- Tests that should be executed.

Do not use graph relationships as proof of behavior without checking source code.

## 6. After Modifying Code

After significant architectural changes:

1. Check whether the graph is stale.
2. Update or rebuild it using the supported Graphify command.
3. Verify that modified components appear in the graph.
4. Check relevant relationships.
5. Report any extraction failures.

Prefer incremental updates when supported by the installed Graphify version.

Avoid rebuilding the entire graph after trivial changes unless necessary.

## 7. Accuracy and Confidence

Graphify distinguishes:

- `EXTRACTED`: relationship explicitly identified in source code.
- `INFERRED`: relationship resolved or inferred by Graphify.

Always preserve this distinction when explaining architecture.

Never:
- Treat inferred relationships as confirmed implementation facts.
- Invent graph nodes or dependencies.
- Assume an outdated graph represents the current code.
- Replace tests or source inspection with graph queries.
- Claim that extraction succeeded without verifying its output.

## 8. Performance and Context Management

Use Graphify to reduce unnecessary repository exploration.

Prefer:

```bash
graphify query "specific architectural question"
```

Instead of repeatedly reading the entire `GRAPH_REPORT.md`.

Use `graphify explain` for individual concepts and `graphify path` for dependency tracing.

Do not generate a new graph for every question.

## 9. Final Reporting

When Graphify materially contributes to an investigation, include:

- What was queried.
- Relevant graph findings.
- Which relationships were extracted or inferred.
- Which source files were inspected.
- Remaining uncertainties.

If Graphify was not available or its graph was stale, explicitly state that limitation.