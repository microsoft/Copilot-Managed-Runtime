---
name: bypass-consent
description: Administers app-level consent bypass with `ms admin add bypass-consent` and `ms admin remove bypass-consent`. Use for explicit administrator requests to enable or disable eligible app consent, including another owner's unshared app; not to fix connector authentication or grant Play access.
allowed-tools: Read Grep Bash AskUserQuestion
---

**Shared Instructions: [shared-instructions.md](../../shared/shared-instructions.md)** - Cross-cutting concerns.

# Bypass consent

**Required CLI:** `@microsoft/cmr-cli` **1.1.2-dev.20261208.15** is the minimum
verified prerelease for this workflow. The 1.1.1 release history predates these
commands; no minimum stable release has been verified. Do not assume that
`@latest` includes them. Check `ms --version` and both commands' `--help` before
proceeding. An older or different build without the documented flags is
unsupported: report the mismatch and stop, rather than installing a dev build
automatically. No app SDK update is required for these administration commands.

This changes an app policy, consenting on behalf of its users. It is not a
connector repair, permission grant, or general-purpose way to avoid prompts.
Never enable bypass automatically after a failed connector action or consent
prompt.

## 1. Verify authorization and target

Read any existing app context from the conversation and memory bank as described
in the shared instructions, then run `ms auth status`. Confirm the signed-in
account, target tenant and cloud with the user before a write; do not infer them
from an app name alone. If the status output does not establish a fact, ask for
it. Do not switch accounts or clouds silently.

The caller must use **delegated Global Administrator, Power Platform
Administrator, or AI Administrator** authorization in the target tenant.
App ownership, Environment Maker, and Play/Edit access are not substitutes.
An app-only/service-principal identity is not a substitute for delegated admin
authorization. Ask for the role if unknown; the service ultimately enforces it.
On denied authorization, stop and surface the error, not a sharing or force-based
workaround.

Resolve and show the exact app GUID, tenant, cloud, and intended on/off state:

- Prefer explicit `--app-id <app-guid>`. It must be one GUID, not a display name
  or a repeated flag.
- Omitting `--app-id` infers the current app only inside its supported local
  workspace. Confirm that workspace's app identity first. Outside such a
  workspace, require an explicit app ID; do not guess from a list of apps.
- For another owner's app, **retain its explicit app ID in every operation**,
  including retries, repeat calls, and cleanup. From App A's folder, omitting
  `--app-id` would target App A, not the previously administered App B.
- Use `--cloud <cloud>` consistently for the confirmed cloud. Supported values
  are `public`, `usgov`, `usgovhigh`, `usgovdod`, and `china`. Tenant comes from
  the authenticated context, not an invented `--tenant-id` option.

### Two unshared apps

User A owns App A and has a qualifying delegated admin role. User B owns App B;
neither app needs to be shared with the other user. User A can administer App B
using **App B's explicit GUID**, even while in App A's folder. Do not require
sharing or a successful sharing-protected app read as a prerequisite to the
admin command. User B then plays their own App B. Admin policy authority does
**not** grant User A Play access to App B; do not share the app just to validate
the policy.

## 2. Obtain approval

Before enabling, explain the effect and ask for explicit approval for the
resolved scope, for example:

> Enable app-level consent bypass for app `<app-guid>` in tenant `<tenant-id>`,
> cloud `<cloud>`, consenting on behalf of this app's users? Eligible app consent
> is suppressed; authentication and connector permissions still apply.

Wait for an explicit yes. A general troubleshooting request, an unresolved
"enable it", or approval for another app/tenant/cloud is not approval for this
write. Reuse approval only for the exact target and enabled state in the current
workflow; ask again if scope changes. If approval is refused or absent, do not
mutate. For disabling, an explicit disable request with the target confirmed is
sufficient; explain that existing connections and consent/usage remain.

## 3. Run only the approved operation

Enable after approval:

```bash
ms admin add bypass-consent --app-id <app-guid> --cloud <cloud> --force --json
```

Disable when requested, or as approved validation cleanup:

```bash
ms admin remove bypass-consent --app-id <app-guid> --cloud <cloud> --json
```

| Behavior | Current CLI contract |
| --- | --- |
| Interactive enable without `--force` | Prompts for confirmation; default is no. Cancellation is not proof of a policy change. |
| JSON, non-interactive, or redirected enable | Requires `--force`; otherwise fails with `CONFIRMATION_REQUIRED` before mutation. |
| `--force` / `-f` | Skips CLI confirmation only, never service authorization. Use only after the agent's explicit approval gate. |
| Disable | Does not prompt and does not accept/need `--force`. |
| Workspace inference | Both commands can omit `--app-id` for a confirmed current local workspace app only; never do this for another owner's app. |

Use the returned success/error envelope and exit status, not absence of a
prompt, as evidence. Successful mutation data includes `appId`, `environmentId`,
`bypassConsent`, and `changed`. Report the actual target and on/off state.
`changed: false` means already in the requested state, not a failed operation.
Do not invent an admin `status`, `get`, or `list bypass-consent` command; this
workflow exposes add/remove only.

On `INSUFFICIENT_PERMISSION` (403), stop and explain the required delegated role.
On `APP_NOT_FOUND`, verify the GUID, tenant and cloud without dropping the explicit
target. On an unconfirmed outcome or transport error, report uncertainty; never
toggle the opposite state to probe. Retry only the same intended on/off operation
with the same explicit app ID and confirmed context, within its approval scope.
Do not claim success until a successful receipt is available.

## 4. Explain runtime limits and validate safely

Bypass suppresses **eligible app-level consent**, not Microsoft sign-in,
Conditional Access, connector-specific authentication, permissions, or required
connector input. Healthy eligible connections can be reused; supported no-auth
or first-party SSO paths can create connections silently. Not every connector or
failed connection supports silent creation; remaining prompts are not permission
to broaden access or disable security controls.

Disabling does **not** delete connections or erase existing per-app consent/usage.
Previously recorded usage may allow subsequent actions without a new consent
dialog after disable. It is neither evidence that disable failed nor proof that
consent should return.

For an explicitly requested runtime check, follow the
[disposable-app validation and focused evaluations](references/validation.md).
Do not mutate shared app policies merely to validate these instructions. A CLI
receipt proves the policy operation, not a successful runtime connector action.
