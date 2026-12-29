# WorkSphere — Project Overview

## 1. Summary

**WorkSphere** is an AI-powered, multi-tenant Project Management and Team Collaboration SaaS platform designed for organizations and software/product teams. It enables teams to organize workspaces, manage projects and tasks, collaborate in real time, monitor delivery velocity, and apply human-in-the-loop AI assistance to accelerate planning and reporting.

## 2. Problem Statement

Modern teams often rely on fragmented tools for task tracking, status reporting, team communication, and sprint planning. Early-stage or growing teams need a single workspace that:

- Enforces strict organization-level data isolation across multiple tenants.
- Provides structured project tracking (Kanban boards, task priorities, deadlines, activity trails).
- Delivers real-time collaboration without stale UI state.
- Integrates AI safely as a productivity co-pilot rather than an unchecked autonomous actor.

## 3. Core Objectives

1. **Multi-Tenant SaaS Foundation:** Organization-scoped memberships, teams, and projects with strict authorization boundaries.
2. **Modular Layered Backend:** Clean separation between HTTP routing (`api`), validation (`schemas`), business logic (`services`), persistence (`repositories`), and ORM models (`models`).
3. **Modern React Frontend:** Strongly typed React + TypeScript application using Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, and Zod.
4. **Real-Time Collaboration:** WebSocket-powered live updates for tasks, comments, and notifications (introduced in Week 6).
5. **Safe AI Integration:** Structured AI outputs, tool/function calling, and mandatory user review before persisting AI-generated tasks or recommendations (introduced in Week 7).
6. **Production Readiness:** Containerized development/deployment with Docker, automated testing (Pytest, Vitest, Playwright), Redis caching, and CI/CD pipelines.

## 4. Target Users

- **Organization Owners:** Provision organizations, manage billing/workspace settings, and control membership roles.
- **Admins / Project Managers:** Create teams, configure projects, assign workloads, and review analytics and weekly reports.
- **Team Members / Contributors:** Manage assigned tasks, update Kanban statuses, collaborate in task comments, and leverage AI summarizers/assistants.

## 5. Technology Stack Summary

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, React Hook Form, Zod |
| Backend | Python, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic |
| Database | PostgreSQL 16 |
| Caching & Jobs (Later Phases) | Redis, Background Workers |
| Real-Time (Later Phases) | FastAPI WebSockets |
| AI Integration (Later Phases) | OpenAI / Gemini API (structured outputs & tool calling) |
| Testing | Pytest, Vitest, Playwright |
| DevOps | Docker, Docker Compose, GitHub Actions |
