# Copilot Managed Runtime Plugin

Copilot plugin for building apps on **Copilot Managed Runtime** using `@microsoft/cmr-cli` (binary `ms`), React, and Vite. Works with both Claude Code and GitHub Copilot.

Apps on Copilot Managed Runtime run locally against the App Player with hot reload (`ms app dev`) and deploy to the cloud only when you choose to.

## What's Included

| Command category | Includes |
| ---------------- | -------- |
| Scaffold         | `/create-app` |
| Existing app onboarding | `/init-app` |
| Lifecycle        | `/dev`, `/deploy`, `/play`, `/share`, `/share-link`, `/delete-app`, `/list-apps` |
| App backend database | `/add-backend` |
| Data sources     | `/add-data-source`, `/add-dataverse`, `/add-sharepoint`, `/add-excel`, `/add-office365`, `/add-office365-users`, `/add-teams`, `/add-onedrive`, `/add-azuredevops`, `/add-mcscopilot`, `/add-workiq`, `/list-connectors` |

### Diagnose before reporting

Use `/troubleshoot` for CLI, app load/runtime, build or agent-guidance failures.
It checks applicable guidance, explains the likely cause and verifies a safe fix.
For escalation, `/report-issue` reuses evidence and minimal reproduction steps,
reviews privacy, and asks approval of the exact public draft before filing in
[microsoft/Copilot-Managed-Runtime](https://github.com/microsoft/Copilot-Managed-Runtime).
These are instruction-only workflows: unavailable provenance stays unknown,
private IDs are excluded, and there is no automated sanitization guarantee.

### Bring an existing app

Run `/init-app` from an existing web app, cloned sample or exported project's root.
It uses `ms app init` to register the app and configure a
platform-managed Git repository **without scaffolding over the existing code**.
It inspects build settings, gets approval for existing-remote changes, verifies
runtime integration and the build, and starts local development. The workflow
follows the shared CMR package baseline and requires Node.js **24.11.0+**,
Git **2.27.0+** and Git Credential Manager. Omit `--repo` when no `origin` is
detected; use `--repo native` for approved native rebinding.

Use `/create-app` only for a new app from a template. For an already registered
app, use `/dev` or `/deploy`; do not rerun init. A first-time `/deploy` request
for unregistered existing code routes through `/init-app`, then resumes deployment
with explicit confirmation. Registration itself does not migrate SDKs, connector
bindings or server-dependent frameworks, and does not deploy the app.

### App backend database

Use `/add-backend` only for an explicitly requested app backend database with
Fabric (preview, using the Rayfin runtime). The scaffold command is
`ms app add backend --provider fabric`; the skill verifies that the installed CLI
supports this provider and the `fabric` feature key before using them.
Existing `rayfin/` configuration, `@microsoft/rayfin-*` packages and `initializeRayfin()`
remain unchanged.
Its two reference documents point to the installed SDK docs for API guidance:

| Reference | Code and checks |
| --- | --- |
| [Data modeling](skills/add-backend/references/rayfin-data-modeling.md) | Entity/client integration using installed SDK docs. |
| [CRUD UI](skills/add-backend/references/rayfin-crud-ui.md) | Lists, forms, mutation handling and persistence checks. |

The entry skill applies the [shared feature policy](shared/shared-instructions.md#fabric-feature-gate).
The database follows the same [build and deployment workflow](shared/development-standards.md#build--deploy)
as the rest of the app, not a separate Rayfin workflow. Scaffolding prepares backend
definitions. `/add-backend`, `/create-app` and `/dev` wait for backend setup to
complete and `rayfin/rayfin.yml` to be in place before starting a dev server.
This local setup prerequisite does not require provisioning or deploying first.
The backend workflow requires CMR CLI and SDK **1.0.0**, with Rayfin **2.x**
dependencies and explicit data-service composition through the host-backed helper.
See the [CMR package baseline](shared/development-standards.md#cmr-package-baseline)
for the CLI, SDK, common package and Vite plugin versions.

## Prerequisites

- [Node.js 24.11.0+](https://nodejs.org/)
- Git + Git Credential Manager
- [Claude Code](https://code.claude.com/docs/en/getting-started) or [GitHub Copilot CLI](https://github.com/features/copilot/cli/)
- Access to a Copilot Managed Runtime-enabled tenant and an available release of [`@microsoft/cmr-cli`](https://www.npmjs.com/package/@microsoft/cmr-cli) on the public npm registry.

The `/create-app` and `/init-app` skills handle the global install of `@microsoft/cmr-cli@latest` — you don't need to set that up by hand.

## Install the plugin

### Claude Code and GitHub Copilot

1. Open your copilot in any project folder:
   ```
   claude
   ```
   or
   ```
   copilot
   ```

2. Add the marketplace:
   ```
   /plugin marketplace add microsoft/Copilot-Managed-Runtime
   ```

3. Install the plugin:
   ```
   /plugin install copilot-managed-runtime@Copilot-Managed-Runtime
   ```

### Agent Plugins and Codex discovery

The canonical manifest is `plugins/copilot-managed-runtime/plugin.json`, relative to the repository root.
It declares the [Agent Plugins 1.0.0 schema](https://agent-plugins.org/specification).
The published format uses root `plugin.json`, not `.plugin/plugin.json`.
Compatible clients discover the existing `skills/` directory from this plugin root.
This package does not bundle an MCP server, so it does not need `mcp.json`.

For Codex, the repository includes `.agents/plugins/marketplace.json`, following the
[Codex packaging guide](https://developers.openai.com/plugins/build/plugins).
Its entry points to the same plugin directory as the existing Claude marketplace.

To evaluate a local checkout containing these changes:

1. Add its repository root with `codex plugin marketplace add <checkout-path>`.
2. Open the Plugins Directory in the ChatGPT desktop app with Codex plugin support.
3. Select `Copilot-Managed-Runtime` and install `copilot-managed-runtime`, following the current Codex packaging guide.
4. Start a new session before checking the installed skills.

**Compatibility status:** the portable package does not establish full Codex runtime support.
Skills use document-relative links to shared resources. They do not require `${CLAUDE_PLUGIN_ROOT}`.
The package does not provide a Codex architect agent or Codex hooks.
Shared instructions request `MS_CLI_ORIGIN=plugin` while preserving an existing value.
They do not set `MS_PLUGIN_REPORT_AGENT` because the shared instructions do not identify the host.
This attribution depends on the agent following instructions, not hook enforcement.
Complete the client checks below before using workflows that change resources.

### Compatibility layout and model selection

| Path within the plugin | Consumer and purpose |
| --- | --- |
| `plugin.json` | Canonical Agent Plugins 1.0.0 metadata. |
| `.claude-plugin/plugin.json` | Claude Code and legacy clients. Regular JSON mirror, excluding only `$schema`. |
| `skills/` | One portable skill set for all clients. |
| `agents/microsoft-apps-architect.md` | Claude Code and legacy Copilot architect. |
| `com.github.copilot/agents/microsoft-apps-architect.agent.md` | Architect copy for Copilot's Agent Plugins discovery. Only relative resource paths differ. |
| `hooks/hooks.json` | Claude Code and legacy Copilot hook configuration. |
| `com.github.copilot/hooks/hooks.json` | Native Copilot hook configuration using `${PLUGIN_ROOT}`. |
| `hooks/*.sh` and `hooks/*.ps1` | Shared executable hooks. Both configurations run these same scripts. |

Keep the Claude manifest. Claude still reads it even when a newer Copilot selects the root manifest.
This repository publishes marketplace `Copilot-Managed-Runtime` and plugin `copilot-managed-runtime`.
It is a separate installation from the original repository, not an in-place upgrade of its plugin.
All compatibility copies are regular files, not symlinks.

Attribution hooks update command input without granting permission to run it.
The host retains its normal permission checks, including when a hook cannot process its input.

**Intentional behavior change for review:** skills now inherit the model selected in the client.
Version 2.1.4 requested Sonnet or Opus through Claude-specific `model` fields.
The portable skill set removes those overrides instead of duplicating skill definitions.
This can change response quality, speed, and cost for Claude users.
The original compatibility work recorded this exception to
[microsoft/Managed-Apps#34](https://github.com/microsoft/Managed-Apps/issues/34)'s unchanged-behavior requirement.
The removed `user-invocable: true` field matches Claude's default, so skills remain user-invocable.
The workflow instructions and tool permissions remain, with portable resource links.

The current package includes 25 skills, including `/add-backend`, `/init-app`,
`/troubleshoot` and `/report-issue`.
The recorded 2.1.4-to-2.1.5 results below cover the earlier 21-skill package.

### Self-contained skill resources

Each published skill includes its local file dependencies inside its own folder.
Awesome Copilot runs Vally lint separately for each skill and rejects links outside
that folder, even when they point to another file in the same plugin.

The authored workflows remain in `skills/<name>/SKILL.md` and their original
reference files. Shared documents remain authored in `shared/`. After editing
either, run `bun run plugin:bundle` from the repository root. The bundler rewrites
local links and copies their transitive dependencies into each skill's
`references/bundled/` folder. This folder is generated; do not edit its copies.
Copied sibling workflows use `SKILL.reference.md`, not `SKILL.md`, so clients do
not discover duplicate skills. Links and heading fragments remain local to the
owning skill, including links inside copied documents.

Resource paths retain URL encoding, so repeated bundling does not corrupt links
or remove copies when filenames contain spaces or URL-sensitive characters.
For Awesome Copilot intake, prefer simple resource filenames without these
characters: Vally 0.20.0 checks percent-encoded paths literally, without decoding.

Add new links using the document-relative path to the original plugin resource,
then run the bundler. Existing bundled links retain their source identity, so
later edits to a shared document or sibling workflow update every required copy.
The bundler removes obsolete generated files and rejects missing resources or
references outside the plugin. Commit the generated files with their sources;
installation does not run a build or require Bun.

Running `bun install --frozen-lockfile` also sets up the repository's Husky
pre-commit hook. Before each commit, it regenerates working-tree bundles and checks
the staged plugin files in a temporary directory. It does not stage files or
include unstaged edits in the commit. If the staged bundles are stale, review and
stage the matching source and resource changes, then retry the commit.
`bun run plugin:pre-commit` runs the same check manually.
If unfinished working-tree edits prevent regeneration, the hook prints a warning
and still validates the staged snapshot. A valid staged snapshot can proceed;
invalid or stale staged resources still block the commit.

Git hooks are local and can be skipped, so CI still rejects stale bundles.
The hook is for contributors to this repository, not users installing the plugin.
If you maintain custom Git hooks, set `HUSKY=0` when installing dependencies and
call `bun run plugin:pre-commit` from your existing pre-commit hook.

### Package maintenance and validation

The legacy `.claude-plugin/plugin.json` is a regular JSON mirror of the canonical manifest, excluding only `$schema`.
This preserves the legacy format while the canonical manifest declares the Agent Plugins version.
Do not replace either file with a symlink.
The root `.claude-plugin/marketplace.json` registers only the new marketplace and plugin identities.
Keep its source pointed at `./plugins/copilot-managed-runtime`; do not add aliases to the original repository.

From the repository root, run:

```sh
bun install --frozen-lockfile
bun run plugin:bundle
bun run plugin:check-bundle
bun run plugin:lint
node scripts/validate-plugin-compatibility.mjs
bun run test
python -m pip install -r scripts/requirements-plugin-validation.txt
python scripts/validate_plugin_skills.py
python -m unittest discover -s scripts -p "*_test.py"
```

The contributor tools require Bun 1.4.5 and Node.js 22.14.0 or later.
The locked `@microsoft/vally` 0.20.0 check matches Awesome Copilot's intake version.
It checks each immediate skill separately, including metadata, the 500-line limit
and local file-reference containment. Package validation also rejects stale
generated resources. These checks do not run the app workflows.

Run the Python commands in a virtual environment with Python 3.11 or later.
Python is a development dependency, not a new requirement for plugin installation.
The existing Bash hooks still require a working Python interpreter.

The generic `PR pipeline` workflow in `.github/workflows/pr.yml` runs plugin compatibility as its first and only job.
This job runs these checks on Windows and Ubuntu. Add future PR checks as separate jobs in the same workflow.
To block merges, require both platform-specific `Plugin compatibility` checks in the repository ruleset.
Validation checks manifests, regular files, metadata equivalence, marketplace identity, architect copies, hook configurations, self-contained local resource links, and generated-resource freshness.
The pinned Agent Skills reference library checks every immediate skill directory.
Regression tests reject invalid skill metadata, missing components, and compatibility drift.
Hook tests check both payload formats, command attribution, user overrides, and paths containing spaces.
Windows tests execute PowerShell scripts. Ubuntu tests execute Bash scripts.
Only the canonical `$schema` field is excluded from the manifest comparison.
Object key order and whitespace do not affect the comparison.
Update both manifests and the legacy marketplace version together for each release.

### Client test matrix

Package checks cannot prove client runtime compatibility.
Record the exact client version, OS, source revision, commands, observed components, and results for each row.
Run install and upgrade checks in disposable client profiles, never an existing customer profile.
Do not mark an unexecuted check as passed.

For the new identity, fresh installation and discovery, updates, activation, agent and hook
loading, shared resources, daily version checks, and representative workflows need new evidence.
Claude Code and Codex runtime checks are pending. No cloud app has been created or deployed
as part of the repository rename.

**New-identity local evidence (2026-11-04):** Windows, Copilot CLI `1.0.103`,
candidate plugin `2.1.11` based on source revision
`76bbf184c475e2f774f46cd303cabd8282e9786e` plus this repository's identity changes.
In an empty disposable `COPILOT_HOME` with `COPILOT_AUTO_UPDATE=false`, adding
the candidate checkout as a local marketplace and installing
`copilot-managed-runtime@Copilot-Managed-Runtime` reported `Installed 22 skills`.
Plugin and marketplace lists showed one new-identity registration and one enabled
`v2.1.11` plugin. Skill JSON contained exactly 22 enabled plugin skills under
`plugins/copilot-managed-runtime/skills`. Disable removed enabled plugin skills;
enable restored all 22. Marketplace update succeeded; plugin update reported that
the local source loads live, with nothing to copy. These checks do not prove a
Git-backed update or runtime agent/hook loading. Repository setup and publication
access were subsequently completed. Git-backed installation needs separate
verification using the public install commands below.

Use the following commands in an empty disposable `COPILOT_HOME` with
`COPILOT_AUTO_UPDATE=false`, from a disposable project:

```text
copilot --version
copilot plugin marketplace add microsoft/Copilot-Managed-Runtime
copilot plugin install copilot-managed-runtime@Copilot-Managed-Runtime
copilot plugin list
copilot plugin marketplace list
copilot skill list --json
```

For subsequent releases of this new identity, use:

```text
copilot plugin marketplace update Copilot-Managed-Runtime
copilot plugin update copilot-managed-runtime@Copilot-Managed-Runtime
```

Do not use the historical commands below to install or update this repository's plugin.

#### Historical baseline: original repository, not the CMR identity

The following matrix and captured results describe `microsoft/Managed-Apps`,
marketplace `Managed-Apps`, and plugin `microsoft-managed-apps` on 2026-10-26.
They are retained as historical evidence only, not results for this repository's new identity.
The current 23-skill requirements were added after those 21-skill checks.

| Client and scenario | Required result | Current evidence |
| --- | --- | --- |
| Claude Code, fresh install | 23 skills, architect, both hooks, resource links, daily version check, selected model, `/create-app`, `/init-app`, and one `/add-*`. | Pending. Claude is not installed on the implementation machine. |
| Claude Code, upgrade from 2.1.4 | Same components after update, without reinstalling. Existing marketplace and plugin identities remain. | Pending. |
| Copilot CLI, fresh install on Windows | 23 skills, architect from `com.github.copilot`, both hooks, resource links, daily version check, `/init-app`, and user attribution overrides. | Earlier local marketplace installation and discovery passed for 21 skills. Runtime agent and hook loading remain pending. |
| Copilot CLI, upgrade from 2.1.4 on Windows | Same components and identity after update, without reinstalling. | Local marketplace changed from 2.1.4 to 2.1.5 with the same 21 skill names and one `Managed-Apps` registration. Git-backed update and runtime checks remain pending. |
| Codex, fresh install | 23 skills, resolved shared resources, `/init-app`, representative CLI attribution, and documented absence of bundled agents/hooks. | Pending. Codex is not installed on the implementation machine. |
| Windows and Linux client flows | Fresh and upgrade results agree across platforms. | Windows local discovery evidence only. Both CI platforms are configured. Linux client flows remain pending. |
| Activation and updates | Disable and enable without reinstalling. No duplicate identity. Malformed or drifted compatibility files fail CI. | Negative package checks pass locally. Activation remains pending because the installed CLI rejects the documented enable/disable subcommands. |

The Windows checks ran on 2026-10-26.
`copilot --version` reported `1.0.102-0.unstable.r40029025960.g5a14a15`.
The local CLI dispatcher supports installation and skill listing but rejects `plugin list --json` and `plugin enable`/`disable`.
These limits prevent a full runtime-support claim.

#### Historical commands and evidence (original identity only)

For a fresh Copilot check, set `COPILOT_HOME` to an empty disposable directory.
Set `COPILOT_AUTO_UPDATE=false` to prevent unrelated marketplace updates.
Run these commands from a disposable project:

```text
copilot --version
copilot plugin marketplace add <repository-root>
copilot plugin install microsoft-managed-apps@Managed-Apps
copilot plugin list
copilot plugin marketplace list
copilot skill list --json
```

Captured local results: installation reported `Installed 21 skills`.
The plugin list contained one enabled `microsoft-managed-apps@Managed-Apps (v2.1.5)` entry.
The skill list contained all 21 packaged skill names.

For the local upgrade check, export baseline commit `a069a3a2b8702db7f2cff2499b3162d2fee3d539` with `git archive`.
Include `plugins/microsoft-managed-apps` and `.claude-plugin/marketplace.json`.
Extract the archive into a disposable marketplace directory.
Register and install that directory with the fresh-install commands above.
Capture the 2.1.4 plugin and skill lists.
Replace its plugin files and marketplace manifest with the candidate files, without changing its registered path.
Then run:

```text
copilot plugin marketplace update Managed-Apps
copilot plugin update microsoft-managed-apps@Managed-Apps
copilot plugin list
copilot plugin marketplace list
copilot skill list --json
```

Captured local results: version changed from 2.1.4 to 2.1.5, all 21 skill names matched, and one marketplace registration remained.
The CLI reported that the local plugin loads live and needs no copy or reinstall.
This does not prove a Git-backed cache update.

For Git-backed Claude and Copilot upgrades, install baseline 2.1.4 through a disposable marketplace pointing at that revision.
Advance that same source to the candidate revision.
In each client's interactive session, run `/plugin marketplace update Managed-Apps` and `/plugin update microsoft-managed-apps@Managed-Apps`.
Do not uninstall, reinstall, or add another marketplace.
Record `/plugin`, `/skills`, and `/agent` results using the commands supported by that client version.
Run the client's enable/disable actions and confirm that the same components return.

For each supported Claude and Copilot runtime, run `ms --version` through a shell tool.
Capture the rewritten command or CLI attribution evidence.
Repeat with `MS_CLI_ORIGIN=review/custom` already set and confirm that the hook preserves it.
Check that the native Copilot entry point also sets `MS_PLUGIN_REPORT_AGENT=github-copilot`.
Check that shared hooks remove inherited reports, even when agent environment markers exist.
Check session-start guidance and the daily version-check instructions.
Run `/create-app`, `/init-app` and a representative `/add-*` only in an authorized test environment.
For `/init-app`, cover existing code without Git, an existing `origin` preserved
with approval, and an already registered app that must not be initialized again.
Verify that onboarding preserves source and behavior, native Git is configured,
local preview works, and no deployment occurs without explicit confirmation.
For Codex, verify the documented instruction-based attribution instead of expecting a hook.
Attach client versions, commands, and sanitized results to the PR before claiming full runtime compatibility.

## Try it

```
/create-app <description here>
```

Describe the app in the command and the skill generates its name, plans the complete requested experience for your approval, scaffolds it, builds it, and starts a local dev server in the App Player. Nothing deploys to the cloud unless you explicitly ask.

## Telemetry

This plugin marks commands that invoke `@microsoft/cmr-cli` (`ms`) with `MS_CLI_ORIGIN=plugin`.
The CLI uses this value as `cliSource`, the source of the command.
The [Bash hook](hooks/pre-tool-use.sh) and [PowerShell hook](hooks/pre-tool-use.ps1) apply this default before tool execution.
They preserve existing origin values, including empty values and inline assignments.
They leave non-`ms` commands unchanged and do not transmit telemetry themselves.

Agent identity is separate from command origin.
Only a known host-specific entry point supplies `MS_PLUGIN_REPORT_AGENT`.
The plugin does not inspect agent environment markers.

| Entry point within this plugin | Agent report |
| --- | --- |
| [com.github.copilot/hooks/hooks.json](com.github.copilot/hooks/hooks.json) | Fixed `github-copilot`, selected by the hook argument `--github-copilot` or `-GitHubCopilot`. |
| [hooks/hooks.json](hooks/hooks.json), shared by Claude Code and legacy Copilot | Omitted. This configuration does not identify one host. |
| Shared skills, including Codex and Cursor consumers | Omitted. No host-specific reporting hook exists. |

The native report identifies Copilot without claiming CLI or VS Code.
It replaces an inherited report and remains independent of any origin override.
Shared hooks remove inherited reports before the command executes.
They remove the variable rather than set an empty value, so stale reports cannot bypass CLI detection.
The `.claude-plugin` directory and shell type do not identify the host.

The CLI treats a supplied report as authoritative.
A recognized report determines the agent name without environment-marker detection.
An empty or unrecognized report produces `unknown` without fallback detection.
Only an absent report allows the CLI to detect the agent from environment markers.
This change does not add model detection or a CLI agent-selection option.

Older CLI versions receive `plugin` instead of `plugin/<host-agent>` and ignore the new report.
Release CLI support for the separate report before this plugin when continuous agent attribution is required.

To override the origin, set `MS_CLI_ORIGIN` in your shell environment or inline on the command.
An origin override is not a telemetry opt-out.
Use the CLI's telemetry controls to disable telemetry.
To disable hooks, use the client's settings rather than editing only the shared hook configuration.

## Uninstall

```
/plugin uninstall copilot-managed-runtime
```

## Documentation

- [`@microsoft/cmr-cli` on npm](https://www.npmjs.com/package/@microsoft/cmr-cli)
- [Claude Code Plugins](https://code.claude.com/docs/en/plugins-reference)