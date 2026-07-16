# AI Task Processing Platform

A production-ready monorepo for an AI task processing platform built with React, Express, Python, MongoDB, Redis, Docker, Kubernetes, Argo CD, and GitHub Actions.

## Features
- User registration and login with JWT and bcrypt
- Authenticated task creation and management
- Queue-based task processing with Redis
- Python worker for uppercase, lowercase, reverse, and word count operations
- Live task status tracking in the React dashboard
- Docker Compose for local development
- Kubernetes manifests and GitOps scaffolding

## Repository Layout
- frontend: React + Vite UI
- backend: Express API and MongoDB integration
- worker: Python Redis consumer
- infra: Kubernetes manifests, GitOps, and deployment assets

## Local Development

### Prerequisites
- Docker Desktop or Docker Engine
- Node.js 20+
- Python 3.12+

### Start services with Docker Compose
```bash
docker compose up --build
```

This starts:
- Frontend at http://localhost:5173
- Backend at http://localhost:3000
- MongoDB at localhost:27017
- Redis at localhost:6379

Copy `.env.example` to `.env` and set a long, random `JWT_SECRET` before
starting Compose. The real `.env` file is intentionally ignored by Git.

### Manual backend run
```bash
cd backend
npm install
node server.js
```

### Manual worker run
```bash
cd worker
pip install -r requirements.txt
python worker.py
```

## Environment Variables
The backend and worker use these environment variables:
- PORT
- MONGO_URI
- REDIS_URL
- JWT_SECRET

For local development, defaults are provided in Docker Compose.

## Kubernetes
The manifests live in [infra/k8s](infra/k8s). Apply them with:
```bash
kubectl apply -f infra/k8s
```

Set a production `JWT_SECRET` using your secret manager (or replace the
placeholder in `infra/k8s/secrets.yaml` outside source control) before applying.
The frontend is exposed through the ingress and proxies browser API requests at
`/api`; configure `ai-task-platform.local` in DNS or your hosts file.

## CI/CD and GitOps
- GitHub Actions workflow: [.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml)
- Argo CD application: [infra/gitops/application.yaml](infra/gitops/application.yaml)

The pipeline builds immutable SHA-tagged images, pushes them to Docker Hub, and
commits the promoted tags under `infra/k8s` for Argo CD auto-sync.

## Notes
This repo is structured as a technical assessment starter and uses sensible defaults for local development and deployment scaffolding.
