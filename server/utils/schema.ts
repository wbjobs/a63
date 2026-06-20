import { pgTable, uuid, integer, varchar, text, boolean, timestamp, date, uniqueIndex, index } from 'drizzle-orm/pg-core'

export const users = pgTable('user', {
  id: uuid('id').primaryKey().defaultRandom(),
  githubId: integer('github_id').notNull().unique(),
  username: varchar('username', { length: 255 }).notNull(),
  avatarUrl: text('avatar_url'),
  accessToken: text('access_token').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const projects = pgTable('project', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  repoOwner: varchar('repo_owner', { length: 255 }).notNull(),
  repoName: varchar('repo_name', { length: 255 }).notNull(),
  fullName: varchar('full_name', { length: 511 }).notNull(),
  lastSyncAt: timestamp('last_sync_at', { withTimezone: true }),
  lastSuccessfulReleaseDate: timestamp('last_successful_release_date', { withTimezone: true }),
  releasesEtag: varchar('releases_etag', { length: 255 }),
  lastSyncStatus: varchar('last_sync_status', { length: 20 }),
  lastSyncError: text('last_sync_error'),
  lastFailedAt: timestamp('last_failed_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('project_user_fullname_unique').on(table.userId, table.fullName),
])

export const releases = pgTable('release', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  githubId: integer('github_id').notNull(),
  tagName: varchar('tag_name', { length: 255 }).notNull(),
  name: varchar('name', { length: 255 }),
  body: text('body'),
  isPrerelease: boolean('is_prerelease').notNull().default(false),
  publishedAt: timestamp('published_at', { withTimezone: true }).notNull(),
  semverMajor: integer('semver_major').notNull().default(0),
  semverMinor: integer('semver_minor').notNull().default(0),
  semverPatch: integer('semver_patch').notNull().default(0),
  versionType: varchar('version_type', { length: 20 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('release_project_github_unique').on(table.projectId, table.githubId),
  index('idx_release_project_date').on(table.projectId, table.publishedAt),
  index('idx_release_version_type').on(table.projectId, table.versionType),
])

export const releaseNotes = pgTable('release_note', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'cascade' }),
  date: date('date').notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('release_note_project_date_unique').on(table.projectId, table.date),
])

export const schema = {
  users,
  projects,
  releases,
  releaseNotes,
}
