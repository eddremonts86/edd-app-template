import { sql } from 'drizzle-orm'
import {
  integer,
  primaryKey,
  pgTable,
  text,
  timestamp,
  boolean,
  unique,
  uniqueIndex,
  index,
  jsonb,
} from 'drizzle-orm/pg-core'
import { idOrder, textOrder } from './table-query'

// ---------------------------------------------------------------------------
// Authentication Tables (Better Auth)
// ---------------------------------------------------------------------------

export const authUsers = pgTable('auth_users', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  image: text('image'),
  role: text('role').default('user').notNull(),
  banned: boolean('banned').default(false),
  banReason: text('ban_reason'),
  banExpires: timestamp('ban_expires'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export const authSessions = pgTable('auth_sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => authUsers.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
  token: text('token').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  // Set by the Better Auth admin plugin while an admin impersonates a user.
  impersonatedBy: text('impersonated_by'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

export const authAccounts = pgTable(
  'auth_accounts',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => authUsers.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at'),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
    scope: text('scope'),
    idToken: text('id_token'),
    password: text('password'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => ({
    providerAccountUnique: unique('auth_accounts_provider_id_account_id_unique').on(
      t.providerId,
      t.accountId,
    ),
  }),
)

export const authVerifications = pgTable('auth_verifications', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
})

// ---------------------------------------------------------------------------
// Users Table
// Application-level user profile linked to the auth identity.
// Extend this table with app-specific fields in your derived app.
// ---------------------------------------------------------------------------

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull().unique(),
    avatar: text('avatar'),
    role: text('role').default('user').notNull(),
    // Auth provider this user authenticates with: 'better-auth' | 'clerk' | 'local'
    // 'local' means the user was created from the admin UI without an auth identity yet.
    provider: text('provider').default('local').notNull(),
    // External auth identity id (Better Auth user id OR Clerk user id, etc.).
    // No FK so users from any provider can be linked. Uniqueness still enforced.
    authUserId: text('auth_user_id').unique(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  // Built by drizzle/0011: one per sortable column, the filters in date order, and trigram search.
  (t) => [
    index('users_name_sort_idx').on(textOrder(t.name), idOrder(t.id)),
    index('users_role_sort_idx').on(textOrder(t.role), idOrder(t.id)),
    index('users_provider_sort_idx').on(textOrder(t.provider), idOrder(t.id)),
    index('users_created_sort_idx').on(t.createdAt, idOrder(t.id)),
    index('users_role_created_idx').on(t.role, t.createdAt, idOrder(t.id)),
    index('users_provider_created_idx').on(t.provider, t.createdAt, idOrder(t.id)),
    index('users_name_trgm_idx').using('gin', sql`${t.name} gin_trgm_ops`),
    index('users_email_trgm_idx').using('gin', sql`${t.email} gin_trgm_ops`),
    index('users_name_lower_idx').using('hash', sql`lower(${t.name})`),
    index('users_email_lower_idx').using('hash', sql`lower(${t.email})`),
  ],
)

// ---------------------------------------------------------------------------
// Contact Messages
// Public landing contact briefs submitted by visitors.
// ---------------------------------------------------------------------------

export const contactMessages = pgTable(
  'contact_messages',
  {
    id: text('id').primaryKey(),
    ownerUserId: text('owner_user_id').references(() => users.id, {
      onDelete: 'cascade',
      onUpdate: 'cascade',
    }),
    email: text('email').notNull(),
    projectType: text('project_type').notNull(),
    message: text('message'),
    status: text('status').default('new').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('contact_messages_email_sort_idx').on(textOrder(t.email), idOrder(t.id)),
    index('contact_messages_project_type_sort_idx').on(textOrder(t.projectType), idOrder(t.id)),
    index('contact_messages_status_sort_idx').on(textOrder(t.status), idOrder(t.id)),
    index('contact_messages_created_sort_idx').on(t.createdAt, idOrder(t.id)),
    index('contact_messages_status_created_idx').on(t.status, t.createdAt, idOrder(t.id)),
    index('contact_messages_project_type_created_idx').on(
      t.projectType,
      t.createdAt,
      idOrder(t.id),
    ),
    index('contact_messages_email_trgm_idx').using('gin', sql`${t.email} gin_trgm_ops`),
    index('contact_messages_message_trgm_idx').using('gin', sql`${t.message} gin_trgm_ops`),
    index('contact_messages_email_lower_idx').using('hash', sql`lower(${t.email})`),
    index('contact_messages_message_lower_idx').using('hash', sql`lower(${t.message})`),
  ],
)

// ---------------------------------------------------------------------------
// Notifications
// Dashboard notifications. Can target a specific user.
// ---------------------------------------------------------------------------

export const notifications = pgTable(
  'notifications',
  {
    id: text('id').primaryKey(),
    ownerUserId: text('owner_user_id').references(() => users.id, {
      onDelete: 'cascade',
      onUpdate: 'cascade',
    }),
    recipientUserId: text('recipient_user_id').references(() => users.id, {
      onDelete: 'cascade',
      onUpdate: 'cascade',
    }),
    kind: text('kind').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    entityType: text('entity_type'),
    entityId: text('entity_id'),
    link: text('link'),
    isRead: boolean('is_read').default(false).notNull(),
    readAt: timestamp('read_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    index('notifications_owner_idx').on(t.ownerUserId),
    index('notifications_recipient_read_idx').on(t.recipientUserId, t.isRead),
    index('notifications_created_at_idx').on(t.createdAt),
    index('notifications_recipient_created_idx').on(t.recipientUserId, t.createdAt),
  ],
)

// ---------------------------------------------------------------------------
// RBAC
// ---------------------------------------------------------------------------

export const permissions = pgTable('permissions', {
  id: text('id').primaryKey(),
  resource: text('resource').notNull(),
  action: text('action').notNull(),
  description: text('description'),
})

export const rolePermissions = pgTable(
  'role_permissions',
  {
    role: text('role').notNull(),
    permissionId: text('permission_id')
      .notNull()
      .references(() => permissions.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    /** A row overrides the module's default either way. */
    allowed: boolean('allowed').notNull().default(true),
  },
  (t) => [unique('role_permissions_role_permission_id_unique').on(t.role, t.permissionId)],
)

/** Roles made in the app. The built-in ones live in `users/model/permissions.ts`. */
export const roles = pgTable(
  'roles',
  {
    /** What `users.role` and `role_permissions.role` hold. */
    key: text('key').primaryKey(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('roles_name_unique').on(sql`lower(${t.name})`)],
)

/** What one person may or may not do whatever their role says. No row: the role decides. */
export const userPermissions = pgTable(
  'user_permissions',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    permissionId: text('permission_id')
      .notNull()
      .references(() => permissions.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    allowed: boolean('allowed').notNull(),
  },
  (t) => [unique('user_permissions_user_permission_unique').on(t.userId, t.permissionId)],
)

export const resourceRoles = pgTable(
  'resource_roles',
  {
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id').notNull(),
    role: text('role').notNull(),
    grantedAt: timestamp('granted_at').defaultNow().notNull(),
    grantedBy: text('granted_by').references(() => users.id, {
      onDelete: 'set null',
      onUpdate: 'cascade',
    }),
  },
  (t) => [
    unique('resource_roles_user_type_id_unique').on(t.userId, t.resourceType, t.resourceId),
    index('resource_roles_resource_idx').on(t.resourceType, t.resourceId),
  ],
)

// ---------------------------------------------------------------------------
// Site Settings (key/value store for dynamic site configuration)
// ---------------------------------------------------------------------------
export const siteSettings = pgTable('site_settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  updatedBy: text('updated_by'),
})

/** Who changed what roles and people may do, and when. Kept when either is gone. */
export const permissionChanges = pgTable(
  'permission_changes',
  {
    id: text('id').primaryKey(),
    /** 'permission' | 'role_created' | 'role_renamed' | 'role_deleted' | 'role_assigned' */
    action: text('action').notNull().default('permission'),
    role: text('role'),
    /** Names as they were: a role's own, or the key of a built-in one. */
    roleName: text('role_name'),
    previousRole: text('previous_role'),
    /** Set when the change is about one person. */
    userName: text('user_name'),
    permissionId: text('permission_id'),
    /** Null when a person goes back to what their role says. */
    allowed: boolean('allowed'),
    changedBy: text('changed_by').notNull(),
    changedAt: timestamp('changed_at').defaultNow().notNull(),
  },
  (t) => [index('permission_changes_changed_at_idx').on(t.changedAt)],
)

/** What failed on the server, written by `observability/error-store.ts`. Holds no personal data. */
export const systemErrors = pgTable(
  'system_errors',
  {
    /** Where: a route such as `GET /api/users/export`, a server function or `ai-chat:<provider>`. */
    source: text('source').notNull(),
    message: text('message').notNull(),
    occurrences: integer('occurrences').default(1).notNull(),
    firstSeenAt: timestamp('first_seen_at').defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.source, t.message] }),
    index('system_errors_last_seen_at_idx').on(t.lastSeenAt),
  ],
)
