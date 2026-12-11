# Hoozhan | Frontend

**Organizational Knowledge Management & Employee Onboarding Platform**

Hoozhan helps teams organize their knowledge, access documents, ask AI-powered questions, and guide new employees through structured learning paths.

This repository contains the Persian, right-to-left (RTL) web application. It provides role-based dashboards and connects users to the Hoozhan backend and AI capabilities.

## Features

| Feature | Description |
| --- | --- |
| Authentication | Sign in through the backend API and access protected pages. |
| Role-based dashboards | Display the workspace and navigation appropriate to each user's role. |
| Organizational knowledge | Browse, add, and view organizational documents and their details. |
| Knowledge organization | Organize knowledge by product and browse document resources and version history. |
| Code sources | Work with software project resources and code-related conversations. |
| AI conversations | Ask questions about organizational knowledge and source material. |
| Learning paths | Define structured training paths with stages, tasks, and learning resources. |
| Job-based onboarding | Access relevant learning paths based on an employee's job title. |
| Employee onboarding | Study resources, complete learning tasks, and follow personal progress. |
| Employee progress dashboard | Help managers follow employees' learning activities and progress. |
| AI assessments | Generate and view quizzes to support knowledge assessment. |
| Persian RTL interface | Provide Persian navigation, dashboards, and learning workflows. |

> API authentication is connected. Integration of the remaining modules is incremental; some screens may still use local or sample data. Quiz submission, scoring, and integration of quiz results into the manager's progress dashboard are not yet confirmed as complete.

## Technology Stack

| Technology | Purpose |
| --- | --- |
| React | User interface and reusable components |
| TypeScript | Type-safe frontend development |
| Vite | Development server and production build |
| Tailwind CSS | Styling and layout |
| Biome | Code formatting and linting |
| Vitest | Automated unit tests |
| Playwright | Desktop browser and end-to-end tests |
| Node.js / npm / Yarn | Development runtime and dependency management |
| REST API / Laravel | Integration with the Hoozhan backend |
| AI / RAG | AI conversations, knowledge retrieval, and quiz generation |
| Python / PostgreSQL | External AI service and its database |

The Laravel backend uses PostgreSQL for application data. Neither database nor the Python service needs to be installed to run the frontend itself.

## Architecture

```mermaid
flowchart LR
    User[Web Browser] --> Frontend[React Frontend]
    Frontend -->|REST API| Backend[Laravel Backend API]
    Backend --> DB[(PostgreSQL)]
    Backend -->|REST API| AI[External AI Service - Python]
    AI --> AIDB[(PostgreSQL - AI Service)]
```

The frontend handles the user experience. Laravel manages authentication, permissions, and application data. A separate Python service provides AI capabilities. This diagram shows the intended service boundaries; API integration is being completed module by module.

## User Roles

| Role | Main responsibility |
| --- | --- |
| `owner` | Manage the team workspace, knowledge resources, learning paths, and employee progress. |
| `member` | Access organizational knowledge, AI conversations, and available learning activities. |
| `trainee` | Follow assigned learning paths, study resources, complete tasks, and take quizzes. |

The frontend uses roles returned by the backend to determine access to pages. Backend permissions remain the source of truth for access to organizational data.

## Employee Onboarding

```text
Learning Path
  - Stage
      - Task
          - Learning Resources (Documents)
```

Managers define learning paths for job roles. Employees follow relevant paths, study resources, and complete tasks. AI assessments support learning; full quiz result reporting is being integrated.

## Getting Started

### Requirements

- Node.js 22.12+ (compatible LTS version recommended).
- npm or Yarn, according to the repository's committed lockfile.
- A modern browser; Microsoft Edge for the configured desktop E2E tests.
- Access to the Hoozhan backend API for connected features.

### Installation

From the project root, install dependencies using the committed lockfile:

```bash
# If the repository uses yarn.lock
yarn install
```

For a checkout using `package-lock.json`, use `npm ci --ignore-scripts` instead. Do not mix package managers or replace the lockfile without reviewing the dependency changes.

Start the development server:

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

On Windows PowerShell, use `npm.cmd` instead of `npm` if script execution is restricted.

## API Documentation

| Service | Documentation |
| --- | --- |
| Hoozhan Backend API | [Swagger UI](https://api.hoozhan-ekm.ir/docs) |
| External AI Service | [Swagger UI](https://ai.hoozhan-ekm.ir/docs#/) |
| Local Backend API | [Swagger UI](http://localhost:8000/docs) |

Configure the API addresses using the project's existing frontend configuration. Use the backend API for authenticated application operations. Keep private AI service credentials on the server; never expose API keys in frontend code.

## Development & Testing

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run preview
```

The production build is generated in `dist/`.

Additional desktop and build checks (run after building):

```bash
node scripts/check-bundle.mjs
npm run test:e2e -- --project=desktop --workers=1
```

Desktop E2E tests use Microsoft Edge and port `4173`. The original Stable release did not include mobile testing in its acceptance criteria.

## Security

- Protected pages require an authenticated session and a valid backend role.
- The original authentication implementation stores the access token in memory; refreshing or opening a new tab requires signing in again unless session persistence has since been updated.
- The backend must enforce organization isolation and resource permissions independently of frontend access checks.
- Do not commit credentials or expose confidential data in demo screens that still use local storage or sample data.
