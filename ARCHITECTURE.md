# Architecture

## System Overview
The platform uses a modular monorepo split into frontend, backend, worker, and infrastructure layers. The React frontend communicates with the Express backend through authenticated HTTP requests. The backend writes task records to MongoDB and publishes queue messages to Redis. A Python worker consumes those messages, performs the requested operation, and updates the task result, logs, and final state in MongoDB.

## Component Responsibilities
- Frontend: login/register UI, task dashboard, task creation form
- Backend: authentication, task CRUD, validation, JWT middleware, Redis publishing
- Worker: task execution, status transitions, result persistence, error handling
- MongoDB: durable task and user storage
- Redis: lightweight job queue and coordination layer

## Worker Scaling Strategy
The worker deployment in [infra/k8s/worker.yaml](infra/k8s/worker.yaml) starts with two replicas, and [infra/k8s/worker-hpa.yaml](infra/k8s/worker-hpa.yaml) permits two to ten replicas based on CPU utilisation. Every worker consumes one Redis job at a time, so replicas can be added without changing the API. Each job is identified by its MongoDB task ID; the worker writes `Running` before executing, then atomically writes `Success` or `Failed` with its result and logs.

CPU is a useful safety signal but not a perfect queue-depth signal. In production, the preferred autoscaling metric is Redis queue depth divided by the number of ready workers, exported through a Redis exporter and consumed by a custom-metrics HPA or KEDA. A sensible target is a small number of waiting jobs per worker, with a scale-up cooldown shorter than the scale-down cooldown. This avoids flapping during short bursts. Workers should have a graceful termination period: stop claiming jobs, finish the currently claimed job, then exit.

## Handling ~100,000 Tasks/Day
For approximately 100,000 tasks per day, the system should plan for:
- MongoDB indexing on userId, status, createdAt, and operationType
- Redis queue consumers with multiple replicas
- Async processing and batched writes where possible
- Structured logging and monitoring for worker failures
- Idempotent task processing and retries with backoff

100,000 jobs/day averages only about 1.2 jobs/second, but capacity is designed for bursts rather than the daily average. At three to five times peak throughput, lightweight text transformations need only a small worker fleet; the expensive operations in a future version would be isolated in their own queue and deployment. The API remains stateless and can scale horizontally behind its Service. MongoDB and Redis should use managed, highly available offerings in production, while Kubernetes resource requests protect neighbouring workloads from noisy workers.

Observability is part of this capacity design. The API should emit request latency, authentication failures, queue publish failures, and task-creation counts. Workers should emit processing latency, successes, failures, retry count, and queue lag. Correlation IDs and the task ID should be attached to structured logs. Alerts should cover growing queue age, failed-task rate, Redis availability, Mongo replication health, and pods that are repeatedly restarting.

## MongoDB Indexing Strategy
Recommended indexes:
- userId + createdAt for user task history queries
- status + createdAt for operational dashboards
- operationType + status for analytics and worker routing
- unique email index on users

The implemented `userId` index supports ownership lookups. In production, add a compound `{ userId: 1, createdAt: -1 }` index for the dashboard query, since it filters by user then sorts by newest task. Add `{ status: 1, createdAt: -1 }` for operator views and stuck-job scans; add `{ operationType: 1, status: 1 }` only if reporting or routing requires it. Indexes are selected from real query profiles rather than added indiscriminately, because every index adds write and storage cost. Task input and result payloads should have size limits; large payloads belong in object storage with a reference in MongoDB.

## Redis Failure Handling and Recovery
Redis should be treated as a transient queueing component. If Redis becomes unavailable, the backend should return a controlled error or retry the publish operation. The worker should tolerate reconnects and continue from the queue when Redis becomes available again. Task state remains authoritative in MongoDB so recovery is possible after temporary queue disruption.

The simple list queue is appropriate for this exercise, but production recovery needs an acknowledgement-aware queue. Redis Streams consumer groups, BullMQ, or a managed queue provide a pending-entry list, visibility timeout, retry policy, and dead-letter queue. If the backend creates a MongoDB record but publishing fails, an outbox record or periodic reconciler finds `Pending` tasks that have not been enqueued and republishes them. Workers must treat a task ID idempotently: a duplicate message may safely overwrite the same deterministic result. Permanent failures are marked `Failed` with a bounded error message, while transient network failures are retried with exponential backoff.

## Staging vs Production Strategy
A practical deployment path is:
- Staging: deploy to a separate namespace with lower resource limits and a non-production domain
- Production: use dedicated secrets, stronger resource settings, stricter ingress controls, and broader monitoring
- GitOps: use separate Argo CD applications or branches for staging and production manifests
- CI/CD: promote immutable image tags from CI to GitOps-managed manifests

Staging and production use distinct namespaces, secrets, hostnames, and Argo CD Applications. Staging permits representative test traffic and image promotion checks with smaller replica counts. Production requires protected branches, immutable registry tags, restricted RBAC, TLS, backup/restore tests, and alerting. Configuration that is not sensitive lives in ConfigMaps; credentials and signing keys are injected from Kubernetes Secrets or, preferably, an external secret manager. No actual secret is stored in this repository.

## Delivery Flow
GitHub Actions validates syntax, builds the frontend, builds the three container images, pushes SHA-tagged images, and updates the GitOps manifests in `infra/k8s`. Argo CD watches that manifest folder and automatically reconciles the target namespace with pruning and self-healing enabled. The Argo Application is intentionally declarative: the pipeline does not run `kubectl` against production. Rollback is a Git revert to a prior known-good immutable image tag, followed by Argo reconciliation.
