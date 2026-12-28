# RBAC & Permissions Skill

> Load when: adding a feature that needs role checks, building admin pages,
> wiring per-resource permissions, or replacing `roleKey === 'admin'` checks.

> See `docs/architecture/authorization-hardening-plan.md` phases 2–5.

## TL;DR — the contract

1. **Permissions are strings shaped `resource.action`** — e.g. `contact_messages.delete`, `users.read`.
2. **A module declares its own** in `manifest.ts`, with the roles that start with each. A row in
   `role_permissions` overrides that default either way (`allowed`). Super admin always has all.
3. **The server decides:** `requirePermission(context, 'x')` at the top of every server function and
   API route. A guard test fails on one that checks nothing.
4. **The screen only hides:** `useCurrentUser().can('x')`, or `requiredPermission` on a navigation item.
5. **Never test for a role name** to decide access. Roles only rank who may manage whom.

## File map

| File                                                  | Role                                                |
| ----------------------------------------------------- | --------------------------------------------------- |
| `src/modules/*/manifest.ts`                           | declares `permissions` and default roles            |
| `src/modules/core/permissions.ts`                     | catalogue built from the manifests                  |
| `src/shared/lib/auth/authorize.ts`                    | `can()`, `requirePermission()`, `listPermissions()` |
| `src/shared/lib/db/schema.ts`                         | `permissions`, `role_permissions`, `resource_roles` |
| `tests/unit/shared/lib/auth/permission-guard.test.ts` | every entry point checks or is listed with a reason |

## Adding a permission

```ts
// src/modules/invoices/manifest.ts
permissions: [{ resource: 'invoices', actions: { export: { defaultRoles: ['admin'] } } }],
```

```ts
// server
await requirePermission(context, 'invoices.export')
```

```tsx
// screen
const { can } = useCurrentUser()
return can('invoices.export') && <Button>Export</Button>
```

Nothing to seed. A server entry point that needs no permission goes on the guard test's
`WITHOUT_PERMISSION` list, with the reason.

## Per-resource roles

Use `resource_roles` for project/workspace-scoped grants (e.g. _Alice is editor on project X_):

```ts
await db.insert(resourceRoles).values({
  userId: aliceId,
  resourceType: 'project',
  resourceId: projectId,
  role: 'editor',
  grantedBy: ctx.user.userId,
})
```

Then check on the server with `canOnResource(userId, 'projects.update', 'project', projectId)`.
