## 1. 架构设计

```mermaid
graph TB
    subgraph "前端 (Nuxt3 + Vue3)"
        A["页面组件"] --> B["Composables"]
        B --> C["Server API 调用"]
    end

    subgraph "后端 (Nuxt3 Server API)"
        C --> D["API Routes"]
        D --> E["Service 层"]
        E --> F["Drizzle ORM"]
    end

    subgraph "数据层"
        F --> G["PostgreSQL"]
    end

    subgraph "外部服务"
        E --> H["GitHub REST API"]
    end

    subgraph "定时任务"
        I["Cron Job (每日凌晨)"] --> E
    end
```

## 2. 技术说明

- **前端**：Nuxt3 + Vue3 + Tailwind CSS + TypeScript
- **初始化工具**：`npx nuxi@latest init`
- **后端**：Nuxt3 Server API（内置 h3）
- **数据库**：PostgreSQL + Drizzle ORM
- **认证**：nuxt-auth-utils（GitHub OAuth）
- **定时任务**：node-cron
- **全文搜索**：PostgreSQL tsvector（中文分词使用 zhparser 或简单 LIKE 搜索）
- **Markdown 渲染**：@nuxtjs/mdc 或 markdown-it
- **包管理器**：pnpm

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| `/` | 登录页（未登录）/ 重定向到仪表盘（已登录） |
| `/dashboard` | 仪表盘 — 项目列表与管理 |
| `/project/[id]` | 项目详情页 — 热力图、Release、备注 |

## 4. API 定义

### 4.1 认证相关

```
GET  /api/auth/github        → GitHub OAuth 登录
GET  /api/auth/github/callback → OAuth 回调
POST /api/auth/logout        → 登出
GET  /api/auth/session       → 获取当前会话
```

### 4.2 项目管理

```typescript
interface Project {
  id: string
  userId: string
  repoOwner: string
  repoName: string
  fullName: string        // "owner/repo"
  lastSyncAt: Date | null
  createdAt: Date
  updatedAt: Date
}

GET    /api/projects          → 获取当前用户项目列表
POST   /api/projects          → 创建项目 { repoOwner, repoName }
GET    /api/projects/:id      → 获取项目详情
DELETE /api/projects/:id      → 删除项目
POST   /api/projects/:id/sync → 手动触发同步
```

### 4.3 Release 数据

```typescript
interface Release {
  id: string
  projectId: string
  githubId: number
  tagName: string
  name: string | null
  body: string | null
  isPrerelease: boolean
  publishedAt: Date
  semverMajor: number
  semverMinor: number
  semverPatch: number
  versionType: "major" | "minor" | "patch" | "prerelease"
  createdAt: Date
}

GET /api/projects/:id/releases            → 获取项目 Release 列表（分页）
GET /api/projects/:id/releases/calendar   → 获取日历聚合数据
  Response: { [date: string]: ReleaseCalendarItem[] }

interface ReleaseCalendarItem {
  date: string
  releases: { tagName: string; versionType: string; isPrerelease: boolean }[]
}
```

### 4.4 发布备注

```typescript
interface ReleaseNote {
  id: string
  projectId: string
  date: string          // "YYYY-MM-DD"
  content: string       // Markdown
  createdAt: Date
  updatedAt: Date
}

GET    /api/projects/:id/notes           → 获取项目所有备注
POST   /api/projects/:id/notes           → 创建/更新备注 { date, content }
DELETE /api/projects/:id/notes/:noteId   → 删除备注
GET    /api/projects/:id/notes/search?q= → 全文搜索备注
```

## 5. 服务端架构图

```mermaid
graph LR
    A["API Routes"] --> B["Service 层"]
    B --> C["Drizzle ORM"]
    C --> D["PostgreSQL"]
    B --> E["GitHub API 客户端"]
    E --> F["GitHub REST API"]
    G["Cron Job"] --> B
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erDiagram
    User {
        string id PK
        string githubId
        string username
        string avatarUrl
        string accessToken
        datetime createdAt
        datetime updatedAt
    }

    Project {
        string id PK
        string userId FK
        string repoOwner
        string repoName
        string fullName
        datetime lastSyncAt
        datetime createdAt
        datetime updatedAt
    }

    Release {
        string id PK
        string projectId FK
        number githubId
        string tagName
        string name
        string body
        boolean isPrerelease
        datetime publishedAt
        number semverMajor
        number semverMinor
        number semverPatch
        string versionType
        datetime createdAt
    }

    ReleaseNote {
        string id PK
        string projectId FK
        string date
        string content
        datetime createdAt
        datetime updatedAt
    }

    User ||--o{ Project : "拥有"
    Project ||--o{ Release : "包含"
    Project ||--o{ ReleaseNote : "关联"
```

### 6.2 数据定义语言

```sql
CREATE TABLE "user" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "github_id" INTEGER NOT NULL UNIQUE,
  "username" VARCHAR(255) NOT NULL,
  "avatar_url" TEXT,
  "access_token" TEXT NOT NULL,
  "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE "project" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL REFERENCES "user"("id") ON DELETE CASCADE,
  "repo_owner" VARCHAR(255) NOT NULL,
  "repo_name" VARCHAR(255) NOT NULL,
  "full_name" VARCHAR(511) NOT NULL,
  "last_sync_at" TIMESTAMP,
  "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE("user_id", "full_name")
);

CREATE TABLE "release" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL REFERENCES "project"("id") ON DELETE CASCADE,
  "github_id" INTEGER NOT NULL,
  "tag_name" VARCHAR(255) NOT NULL,
  "name" VARCHAR(255),
  "body" TEXT,
  "is_prerelease" BOOLEAN NOT NULL DEFAULT FALSE,
  "published_at" TIMESTAMP NOT NULL,
  "semver_major" INTEGER NOT NULL DEFAULT 0,
  "semver_minor" INTEGER NOT NULL DEFAULT 0,
  "semver_patch" INTEGER NOT NULL DEFAULT 0,
  "version_type" VARCHAR(20) NOT NULL,
  "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE("project_id", "github_id")
);

CREATE INDEX "idx_release_project_date" ON "release"("project_id", "published_at");
CREATE INDEX "idx_release_version_type" ON "release"("project_id", "version_type");

CREATE TABLE "release_note" (
  "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  "project_id" UUID NOT NULL REFERENCES "project"("id") ON DELETE CASCADE,
  "date" DATE NOT NULL,
  "content" TEXT NOT NULL,
  "created_at" TIMESTAMP NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE("project_id", "date")
);

CREATE INDEX "idx_release_note_search" ON "release_note" USING gin(to_tsvector('simple', "content"));
```
