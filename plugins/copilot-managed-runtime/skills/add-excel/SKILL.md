---
name: add-excel
description: Adds Excel Online (Business) by delegating to `/add-data-source` with `api-id=shared_excelonlinebusiness` and table mode. Use when binding Excel tables.
allowed-tools: Read AskUserQuestion Skill
---

**📋 Shared Instructions: [shared-instructions.md](../../shared/shared-instructions.md)** — Cross-cutting concerns.

# Add Excel Online (Business) (Wrapper)

This skill is a thin wrapper. Use `/add-data-source` as the single implementation path.

## Delegation contract

Invoke `/add-data-source` with:

- `api-id`: `shared_excelonlinebusiness`
- `mode`: `table`
- required args: `dataset`, `table`

Collect missing `dataset`/`table` values first, then delegate.

## Reading tables at runtime

For [`GetTables`](https://learn.microsoft.com/en-us/connectors/excelonlinebusiness/#get-tables), read each table's lowercase `name` from the response `value` array. Do not assume `Name` or `DisplayName`, even if the generated TypeScript model uses those fields. If the model differs, validate the response fields before use.

Display the returned name in the table picker. Pass the selected table's nonempty identifier to `GetItems`. If the connector returns entries without usable identifiers, show a response error instead of an empty workbook or a row request with a blank table.
