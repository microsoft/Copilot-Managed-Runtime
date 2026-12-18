---
name: add-dataverse
description: Adds Microsoft Dataverse through `/add-data-source` with `api-id=shared_commondataserviceforapps`. Use for existing table bindings or Dataverse actions.
allowed-tools: Read AskUserQuestion Skill
---

**📋 Shared Instructions: [shared-instructions.md](./references/bundled/shared/shared-instructions.md)** — Cross-cutting concerns.

# Add Dataverse (Wrapper)

This skill is a thin wrapper. Use `/add-data-source` as the single implementation path.

**Prerequisites:** Current-environment table bindings require `@microsoft/cmr-cli`
**1.2.0+**, the verified `@microsoft/cmr-apps` **1.1.0+** SDK baseline, and an environment
connector contract exposing the required non-`WithOrganization` operations.
Follow [the canonical skill](./references/bundled/skills/add-data-source/SKILL.reference.md) for capability checks and recovery.

## Delegation contract

Invoke `/add-data-source` with:

- `api-id`: `shared_commondataserviceforapps`
- `mode`: `table` for a fixed, existing table. Use `action` when users choose the organization URL or entity-set name inside the app.
- Pass through known table logical names, `connection-id`, and an explicitly requested `dataverse-environment-id`. Delegate one logical table name per add.

In table mode, ask for missing table logical names before delegation. A logical name identifies the table, such as `account`.
In action mode, do not ask for a fixed table. The entity-set name identifies the API collection, such as `accounts`.
This skill binds existing tables. Do not create tables.

For table mode, omit `--dataverse-environment-id` to bind to the configured app/project
environment (`dataSets.current`, non-`WithOrganization` operations, no organization
arguments), not the last CLI account environment. Do not inject the app environment ID:
any explicit GUID selects organization-bound `*WithOrganization` operations, even if it
matches the app environment. Do not pass `--dataset` or use `current` as an environment ID.
Action mode for runtime-selected organizations/entities continues to use `*WithOrganization`.
Follow the canonical skill for refresh, explicit re-add migration and override conflicts.

Use the exact connector ID. Both connectors have the display name "Microsoft Dataverse".
Do not substitute the older `shared_commondataservice` connector unless the user explicitly requests it.
