---
name: manage-rbac
description: Design and evolve action permissions, reusable permission groups and role templates across supported identity providers.
---

# Manage permissions

Start from what someone may do to a business resource. Give independently assignable actions stable names such as `reports:read` and `reports:export`. Two HTTP routes that perform the same action can share its permission. A public read can stay public. Name who can grant access and whether the target is global, tenant-owned or individually owned.

Group permissions by a responsibility people actually delegate. Compose a role template from those groups. For example, a report reader gets report viewing, while an analyst can get viewing and export. Keep one authoritative membership list per group. Treat adding an action to an existing group as granting it to *every* role and current assignee of that group. A new permission starts unassigned until someone chooses its recipients.

In this starter, follow [the report handler](../../../api/src/reports.rs) into [the policy](../../../api/src/auth/policy.rs). The application declares the required action. Supabase's trusted role names expand locally. Auth0 and WorkOS supply effective permissions from provider-managed roles. Keep the provider's configured grants in sync with the agreed group membership. [Provider setup and token refresh](../../../docs/authentication.md)

Enforce the action on the server for each route, job or alternate entry point that can perform it. Scope the actual read or mutation to the verified tenant or owner when required. A feature flag controls availability. Client visibility helps users discover permitted actions. Neither grants access.

Verify the allowed role, an authenticated caller with only an adjacent grant, an unknown role, and an unauthenticated caller. For private objects also try the same correctly privileged caller against another scope. When changing a grant, consider already-issued tokens, existing custom roles and revocation latency. [NIST RBAC model](https://csrc.nist.gov/projects/role-based-access-control/faqs)
