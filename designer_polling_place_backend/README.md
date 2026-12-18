# Voting-Go Backend/Frontend Connection

## Frontend

Open:

designer_polling_place/svelte-app

Run the frontend normally:

```bash
npm run dev
```

---

## Backend

Open:

designer_polling_place_backend/ (Go module name: voting-go)

Migrate/generate the database:

```bash
go run ./cmd/migrate
```

Create `.env` in this directory by copying `.env.example` and setting a
long random `JWT_SECRET` (for example the output of `openssl rand -hex 32`).
`.env` is git-ignored; never commit it. Optional variables `DB_PATH` and
`LISTEN_ADDR` are documented in `.env.example`.

```bash
cp .env.example .env
```

Run the backend server:

```bash
go run ./cmd/api
```

---


# API Endpoints

Base: `/api/v0`

## Auth
- `POST /auth/register`
- `POST /auth/verify`
- `POST /auth/login`
- `POST /auth/forgot`
- `POST /auth/reset`
- `GET /auth/current`

## Groups
- `GET /groups/list`
- `POST /groups/create`
- `GET /groups/:group_pid`
- `PUT /groups/:group_pid`
- `DELETE /groups/:group_pid`
- `POST /groups/join`

## Group Permissions
- `POST /group_permissions/grant`
- `POST /group_permissions/revoke`
- `POST /group_permissions/check`
- `GET /group_permissions/get/:group_pid`
- `GET /group_permissions/enumerate`
- `GET /group_permissions/enumerate_users/:group_pid`

## User Permissions
- `POST /user_permissions/grant`
- `POST /user_permissions/revoke`
- `GET /user_permissions/check`

## Database
- `GET /database/download`

## Maps
- `POST /maps/create`
- `GET /maps/:map_pid`
- `PUT /maps/:map_pid`
- `DELETE /maps/:map_pid`

## Map Permissions
- `POST /map_permissions/grant`
- `DELETE /map_permissions/revoke`
- `GET /map_permissions/:map_pid/users`
- `GET /map_permissions/enumerate`
- `GET /map_permissions/enumerate_maps/:group_pid`

## Demo templates (no authentication)
- `GET /demo/templates`
- `GET /demo/template/:pid`

## Inputs and Outputs

### Auth
- `POST /auth/register`
  - Input: `{ email, username, password }`
  - Output: `{ message, user_id }`
- `POST /auth/verify`
  - Input: `{ token }`
  - Output: `{ message }`
- `POST /auth/login`
  - Input: `{ credential, password }`
  - Output: `{ token, user }`
- `POST /auth/forgot`
  - Input: `{ email }`
  - Output: `{}`
- `POST /auth/reset`
  - Input: `{ token, password }`
  - Output: `{}`
- `GET /auth/current`
  - Input: `Authorization: Bearer <token>`
  - Output: `{ user }`

### Groups
- `GET /groups/list`
  - Input: `Authorization: Bearer <token>`
  - Output: `Group[]`
- `POST /groups/create`
  - Input: `{ name, description, is_public }`
  - Output: `Group`
- `GET /groups/:group_pid`
  - Input: `group_pid`
  - Output: `Group`
- `PUT /groups/:group_pid`
  - Input: `group_pid`, partial `{ name, description, is_public }`
  - Output: `Group`
- `DELETE /groups/:group_pid`
  - Input: `group_pid`
  - Output: `{ message }`
- `POST /groups/join`
  - Input: `{ group_pid, join_code }`
  - Output: `{ message }`

### Group Permissions
- `POST /group_permissions/grant`
  - Input: `{ granted_to_id, group_pid, permission }`
  - Output: `{ message }`
- `POST /group_permissions/revoke`
  - Input: `{ revoked_from_id, group_pid }`
  - Output: `{ message }`
- `POST /group_permissions/check`
  - Input: `{ group_pid, permission }`
  - Output: `{ has_permission }`
- `GET /group_permissions/get/:group_pid`
  - Input: `group_pid`
  - Output: `{ permission }`
- `GET /group_permissions/enumerate`
  - Input: none
  - Output: `Array<{ group_pid, name, description, permission }>`
- `GET /group_permissions/enumerate_users/:group_pid`
  - Input: `group_pid`
  - Output: `Array<{ user_id, permission }>`

### Maps
- `POST /maps/create`
  - Input: `{ name, description, representation, notes, diagram_scale, precinct, when, group_pid? }`
  - Output: `{ message, map_pid }`
- `GET /maps/:map_pid`
  - Input: `map_pid`
  - Output: `Map`
- `PUT /maps/:map_pid`
  - Input: `map_pid`, partial `{ name, description, representation, notes, diagram_scale, precinct, when }`
  - Output: `Map`
- `DELETE /maps/:map_pid`
  - Input: `map_pid`
  - Output: `{ message }`

### User Permissions
- `POST /user_permissions/grant`
  - Input: `{ granted_to_id }`
  - Output: `{ message }`
  - Requires the caller to have `database_admin`
- `POST /user_permissions/revoke`
  - Input: `{ revoked_from_id }`
  - Output: `{ message }`
  - Requires the caller to have `database_admin`
- `GET /user_permissions/check`
  - Input: `Authorization: Bearer <token>`
  - Output: `{ has_permission }`

### Database
- `GET /database/download`
  - Input: `Authorization: Bearer <token>`
  - Output: sqlite file `dev.sqlite`
  - Requires the caller to have `database_admin`

### Map Permissions
- `POST /map_permissions/grant`
  - Input: `{ granted_to_email, map_pid, permission }`
  - Output: `{ message }`
- `DELETE /map_permissions/revoke`
  - Input: `{ revoked_from_email, map_pid }`
  - Output: `{ message }`
- `GET /map_permissions/:map_pid/users`
  - Input: `map_pid`
  - Output: `Array<{ user_id, email, permission }>`
- `GET /map_permissions/enumerate`
  - Input: none
  - Output: `Array<{ map_pid, permission }>`
- `GET /map_permissions/enumerate_maps/:group_pid`
  - Input: `group_pid`
  - Output: `string[]` (map pids)
