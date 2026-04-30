# Project Tracker (Next.js + Prisma)

A Vercel-friendly web app where users can:
- sign up and log in
- create projects and manage teams
- create, assign, and update tasks
- view dashboard stats (todo, in progress, done, overdue)

## Tech Stack
- Next.js (App Router) for frontend and backend route handlers
- Prisma ORM with PostgreSQL
- JWT cookie-based authentication
- Role-based access control (`ADMIN` / `MEMBER`)
- Zod validation for API inputs

## Setup
1. Copy environment values:
   - `cp .env.example .env` (or create `.env` manually on Windows)
2. Update `.env` with your PostgreSQL connection string and `JWT_SECRET`.
3. Install dependencies:
   - `npm install`
4. Run Prisma migration and client generation:
   - `npm run db:migrate`
   - `npm run db:generate`
5. Start app:
   - `npm run dev`

## API Overview
- `POST /api/auth/signup`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `GET/POST /api/projects`
- `GET/PATCH/DELETE /api/projects/:projectId`
- `POST/DELETE /api/projects/:projectId/members`
- `GET/POST /api/tasks`
- `PATCH/DELETE /api/tasks/:taskId`
- `GET /api/dashboard`

## RBAC Rules
- Only authenticated users can access protected APIs.
- Project creation auto-assigns creator as `ADMIN`.
- Only admins can:
  - update/delete projects
  - add/remove members
  - delete tasks
- Members can create tasks and update task statuses.
