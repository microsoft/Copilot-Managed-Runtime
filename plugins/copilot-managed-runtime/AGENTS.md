# Copilot Managed Runtime Plugin — Development Guidelines

This file provides instructions for assistants working on the Copilot Managed Runtime plugin itself (not for end-users of the plugin).

## Overview

The Copilot Managed Runtime plugin wraps `@microsoft/cmr-cli` (binary `ms`) to scaffold, develop, and ship apps on Copilot Managed Runtime end-to-end. It provides skills for:

- Creating a new app (`/create-app`) — global install of the CLI, scaffold, local dev loop.
- Onboarding existing code (`/init-app`) — native Git registration, integration checks, local dev without replacement scaffolding.
- Iterating locally (`/dev`) — `ms app dev`, hot reload against the App Player.
- Lifecycle ops (`/deploy`, `/share`, `/delete-app`, `/list-apps`).
- Defining an app backend database (`/add-backend`) — entities and a typed runtime client.
- Binding data sources (`/add-dataverse`, `/add-sharepoint`, etc.) — generates typed TypeScript services under `src/`.

## Memory Bank System

This plugin uses a memory bank (`memory-bank.md`) to persist state across sessions.

- **Location**: `<PROJECT_ROOT>/memory-bank.md` (in the user's project, not the plugin).
- **Instructions**: See `shared/memory-bank.md` for the full schema.
- Skills read the memory bank at start and update it after major steps. The schema records the environment id the CLI resolved for **reference only** (e.g. reconstructing the App Player URL); it is not used to re-target `ms app create`, which resolves an environment automatically each run.

## Shared Resources

| File                                | Purpose                                                                                         |
| ----------------------------------- | ----------------------------------------------------------------------------------------------- |
| `shared/shared-instructions.md`     | Meta file aggregating all cross-cutting concerns — every skill links to it.                     |
| `shared/planning-policy.md`         | When to enter plan mode and what to include in the plan.                                        |
| `shared/memory-bank.md`             | Memory bank schema + read/update protocol.                                                      |
| `shared/development-standards.md`   | Theme, CLI install pattern, build rules, TypeScript strict mode.                                |
| `shared/allowed-actions.md`         | `allowedActions` authoring for shared connection references — required before pack/deploy.      |
| `shared/version-check.md`           | Daily plugin-version check against the marketplace.                                             |

### Adding new shared instructions

1. Create the file in `shared/` (e.g., `new-policy.md`).
2. Add a section to `shared/shared-instructions.md` referencing it.
3. Run `bun run plugin:bundle` from the repository root and commit the generated resources.
   Do not manually edit copies in `skills/*/references/bundled/`.

## Skills

### Stage 1: create or onboard

| Skill         | What it does                                                  |
| ------------- | ------------------------------------------------------------- |
| `/create-app` | Installs the CLI globally, scaffolds, ends on `ms app dev`.   |
| `/init-app` | Uses `ms app init` with native Git for existing code; preserves source and verifies integration before local dev. |

### Stage 2: lifecycle

| Skill          | Wraps                                            |
| -------------- | ------------------------------------------------ |
| `/dev`         | `ms app dev` (local App Player, hot reload).     |
| `/deploy`      | `ms app deploy`; standalone `ms app build` / `ms app build-status` only for explicit requests or diagnostics. |
| `/play`        | `ms app play` — open live or preview URL in browser. |
| `/share`       | `ms app share` / `unshare`.                      |
| `/share-link`  | `ms app share link create` / `list` / `revoke`.  |
| `/delete-app`  | `ms app delete` (idempotent).                    |
| `/list-apps`   | `ms app list` / `ms app show`.                   |
| `/troubleshoot` | Evidence-based diagnosis, safe recovery and minimal reproduction. |
| `/report-issue` | Privacy-reviewed public issue draft and approval-gated reporting. |

### Stage 3: data sources

| Skill              | What it adds                                                              |
| ------------------ | ------------------------------------------------------------------------- |
| `/state`           | Built-in app state schema via `ms project state` and generated TypeScript services. |
| `/add-dataverse`   | Dataverse tables (typed services).                                        |
| `/add-sharepoint`  | SharePoint Online lists/documents.                                        |
| `/add-excel`       | Excel Online (Business) workbooks.                                        |
| `/add-office365`   | Office 365 Outlook (calendar, email).                                     |
| `/add-office365-users` | Office 365 Users (profiles, org relationships, profile photos).       |
| `/add-teams`       | Teams messaging.                                                          |
| `/add-onedrive`    | OneDrive for Business files.                                              |
| `/add-azuredevops` | Azure DevOps work items / pipelines.                                      |
| `/add-mcscopilot`  | Microsoft Copilot Studio agents.                                          |
| `/add-workiq`      | Work IQ Copilot MCP for Microsoft 365 knowledge-grounded search/chat.     |
| `/add-data-source` | Generic fallback for any other connector.                                 |
| `/list-connectors` | Enumerate connectors / bound data sources for discovery.                  |

### App backend database

**Setup:** `/add-backend` scaffolds Fabric backend configuration and code (preview) with `ms app add backend --provider fabric`; scaffolding does not provision the database. Its local references use the installed SDK docs for API guidance. Use the `fabric` feature key, but keep the Rayfin paths, packages and SDK APIs unchanged. Wait for backend setup to complete and `rayfin/rayfin.yml` to exist before starting a dev server.

Select it only for an explicit app backend database request (including
`/add-backend`, Fabric or Rayfin).

All Fabric backend work requires the [Fabric feature gate](shared/shared-instructions.md#fabric-feature-gate).

| Reference | Purpose |
| --- | --- |
| [Data modeling](skills/add-backend/references/rayfin-data-modeling.md) | Write entities and the typed runtime client using installed SDK docs. |
| [CRUD UI](skills/add-backend/references/rayfin-crud-ui.md) | Write database-backed lists, forms and CRUD operations; check UI behavior and persistence. |

### Workflow

```
/create-app
   └── /dev (default loop)
   └── /add-backend (when explicitly requested)
   └── /add-data-source (or a specific connector skill)
   └── /deploy (explicit, requires confirmation)
   └── /share, /delete-app (explicit, require confirmation)

/init-app (existing code; native platform-managed Git)
   └── /dev (after integration and build verification)
   └── /deploy (only when requested, requires confirmation)
```

For an existing app without CMR configuration, route to `/init-app`, not a new
template. Preserve and approve any existing-remote changes before native init
configures `origin`; omit `--repo` when no `origin` is detected and use `--repo native`
for approved rebinding. Do not reinitialize registered apps or assume registration
migrates runtime dependencies and connector bindings.

### Skill structure

```
skills/<skill-name>/
├── SKILL.md                  # Workflow
└── references/               # Optional deep-dive docs
    └── <topic>-reference.md
```

Every distributed skill must be self-contained. Run `bun run plugin:bundle` after
editing a workflow, a reference document, a shared document or plugin metadata.
The bundler copies transitive plugin resources into each skill's
`references/bundled/` folder and rewrites document-relative links. It renames
copied sibling `SKILL.md` files to `SKILL.reference.md` to avoid duplicate discovery.
Keep this generated folder committed and do not edit its copies. The original
workflows and `shared/` documents remain the authoring sources.

For a new link, use the relative path to its original plugin resource, then run
the bundler. Existing bundled paths map back to those original sources on later
runs. Do not remove link syntax or use remote URLs to bypass containment checks.
`bun run plugin:check-bundle` rejects source/copy drift. `bun run plugin:lint`
runs the same per-skill Vally version as Awesome Copilot intake.

`bun install --frozen-lockfile` sets up the Husky pre-commit hook. It regenerates
working-tree bundles and validates the staged plugin snapshot without staging
files or including unstaged edits. If it blocks a commit, review the staged
sources and stage their matching skill resources before retrying.
Unfinished unstaged documents can cause a regeneration warning, but do not block
a valid staged snapshot. Invalid staged documents or stale copies still block it.
`bun run plugin:pre-commit` runs it manually. Keep CI freshness checks because
local hooks can be skipped. This is a repository Git hook, not a plugin runtime hook.

### Skill header

```markdown
---
name: kebab-case-name
description: Short, action-oriented sentence the model uses for retrieval. Mention `ms` CLI verbs explicitly.
allowed-tools: Read Edit Write Grep Glob Bash AskUserQuestion
---

**Shared Instructions: [shared-instructions.md](./references/bundled/shared/shared-instructions.md)** - Cross-cutting concerns.
```

Use only [Agent Skills frontmatter fields](https://agentskills.io/specification).
Keep one skill set for all clients. Do not add `model` or `user-invocable`.
Skills inherit the client's selected model. Claude's default keeps skills user-invocable.
Resolve resource links relative to the containing Markdown file, not the user's project.

Every skill for a new feature must state the required minimum version of
`@microsoft/cmr-cli` near the top of its `SKILL.md`. If the feature requires the
SDK, also state the required minimum version of `@microsoft/cmr-apps`; omit the
SDK requirement otherwise. Verify each minimum against the release history and
the commands or APIs the workflow actually uses, not just the latest version.

## Agent

| Agent                       | Purpose                                                                 |
| --------------------------- | ----------------------------------------------------------------------- |
| `microsoft-apps-architect`  | Architecture advisor for connector selection, codegen patterns, deploy. |

## Testing changes

After modifying this plugin:

1. Update the canonical `plugin.json` at this plugin's root. Bump its version once per pull request, not for each commit or push; subsequent changes in the same PR keep that version.
2. Copy its metadata to `.claude-plugin/plugin.json`, excluding only `$schema`. Keep both files as regular JSON files, never symlinks.
3. Update the matching version and description in the repo-root `.claude-plugin/marketplace.json`. Preserve its marketplace name, plugin name, and source path.
4. Keep the repo-root `.agents/plugins/marketplace.json` entry pointed at this same plugin directory.
5. Run `bun install --frozen-lockfile`, `bun run plugin:bundle`, `bun run plugin:check-bundle`,
   `bun run plugin:lint` and `node scripts/validate-plugin-compatibility.mjs` from the repository root.
6. Run `bun run test` from the repository root. This includes bundling, compatibility and hook tests.
7. Install validation dependencies with `python -m pip install -r scripts/requirements-plugin-validation.txt` in a virtual environment.
8. Run `python scripts/validate_plugin_skills.py`.
9. Run `python -m unittest discover -s scripts -p "*_test.py"`.
10. Verify that generated skill resources are committed with their source changes.
11. Follow the client test matrix in [README.md](README.md) before claiming runtime compatibility.
12. Verify any new `allowed-tools` entries are minimal — request only what the skill needs.

Keep `agents/microsoft-apps-architect.md` as the source for the architect.
Copy it to `com.github.copilot/agents/microsoft-apps-architect.agent.md` after each edit.
Change its `../shared/` links to `../../shared/` and `../skills/` links to `../../skills/` in the copy.
The validator rejects any other difference.

Keep executable hooks in `hooks/`. Do not copy their scripts.
Claude and legacy Copilot discover `hooks/hooks.json`.
Agent Plugins Copilot discovers `com.github.copilot/hooks/hooks.json`.
The latter uses native Copilot events, `${PLUGIN_ROOT}`, and the same scripts.
Validation checks both configurations for equivalent scripts, matchers, and timeouts.
Only the native Copilot entry point passes `--github-copilot` / `-GitHubCopilot` to report `MS_PLUGIN_REPORT_AGENT=github-copilot`.
Shared hooks must remove inherited reports. Do not detect the host from environment markers or shell type.
Keep the agent report independent of `MS_CLI_ORIGIN=plugin` and user-provided origin overrides.
Keep both hook payload contracts when editing a script.

The canonical manifest follows [Agent Plugins 1.0.0](https://agent-plugins.org/specification).
That version requires root `plugin.json`, not the older `.plugin/plugin.json` layout.
The generic `PR pipeline` workflow in `.github/workflows/pr.yml` contains one job: plugin compatibility.
This job checks manifests, component compatibility, self-contained resource links,
generated-resource freshness, Vally lint, skill validity, and hooks on Windows and Ubuntu.
The Python dependency is the Agent Skills reference validator, pinned to a Git commit.
Add future PR checks as separate jobs in this workflow.
Client installation, updates, shared-resource resolution, and hook behavior still need host-level checks before claiming support for a new client.
