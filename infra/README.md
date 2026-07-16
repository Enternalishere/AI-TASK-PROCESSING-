# Infrastructure / GitOps

This folder contains only Kubernetes and Argo CD manifests. Buildable application
code lives alongside `frontend`, `backend`, and `worker` at the repository root.

Before deployment, replace the `JWT_SECRET` placeholder in `k8s/secrets.yaml`
through your secret manager or CI system. Apply all manifests with:

```bash
kubectl apply -f k8s
kubectl apply -f gitops/application.yaml
```
