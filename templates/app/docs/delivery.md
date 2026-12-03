# Deliver an application release

The generated pipeline runs on changes and merge candidates. It checks Rust formatting, Clippy, locked tests and OpenAPI export, then checks frontend formatting, lint, tests, production build, Storybook build and Chromium interactions. Deployment requires an owner-configured target. Run the portable delivery checks from the project root with `python -m unittest discover -s deploy/tests`.

## Require green merges

| Generated provider | Repository setting | What to require |
| --- | --- | --- |
| GitHub Actions | Protect the default branch with a ruleset. Enable **Require merge queue** where available. | Require **Application quality**. It depends on the API, web and delivery jobs on both pull requests and `merge_group` commits. |
| GitLab CI | Protect the default branch. Enable **Pipelines must succeed**, merged results pipelines and merge trains where available. | The verification jobs run for `merge_request_event`, including train pipelines. Use ordinary unprivileged Docker runners for these jobs. |

Check the synthetic merge commit in a trial queue before enforcing the rule. Queue features depend on the host plan. [GitHub merge queues](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue) · [GitLab merge trains](https://docs.gitlab.com/ci/pipelines/merge_trains/)

## Publish the first release

Set `PUBLIC_WEB_ENV` to the multiline **public** values from the generated `web/.env.example` for the application origin. These values become browser assets. Set the repository variable `PUBLISH_RELEASES=true`. A green push to the default branch builds API and web images for Linux AMD64. Change `TARGET_PLATFORM` in the packaging job to match the target nodes.

GitHub publishes to GHCR with the job-scoped token. Enable package write access for the repository. GitLab publishes to its project container registry. Add a protected, ephemeral Linux shell runner tagged `foundation-publish` with Docker Buildx, Bash and Python 3 installed. Each pipeline saves the commit SHA and both immutable image references in the `release.env` artifact. Retain artifacts and registry digests across the rollback window.

## Connect a Kubernetes target

1. Allocate one application namespace per environment, with an external PostgreSQL database. Install Argo Rollouts and Istio, then select an HTTPS Istio Gateway that serves the application hostname. Configure registry pull credentials on the namespace's default service account. Set CPU and memory requests and limits using the target's measured workload.
2. Provide a Kubernetes Secret named `foundation-api` with `DATABASE_URL` and the server identity settings from `api/.env.example`. Keep migrations compatible with the running version. The pipeline runs one migration Job per delivery attempt before any routing change. Failed attempts retain their Job for a day. Rollback cannot undo a database schema change.
3. Change the hostname and gateway in `deploy/traffic.yaml`. Apply it once with `kubectl -n "$DEPLOY_NAMESPACE" apply -f deploy/traffic.yaml`. Argo subsequently owns the Service selectors and VirtualService weights. Keep those fields out of any competing reconciliation loop. [Argo Istio routing](https://argo-rollouts.readthedocs.io/en/stable/features/traffic-management/istio/)
4. Add the job in `deploy/prometheus-scrape.yaml` to Prometheus. Set the correct namespace and grant Prometheus service discovery there. Set up a cluster-internal query endpoint accessible to the analysis Jobs and run `kubectl -n "$DEPLOY_NAMESPACE" create configmap foundation-observability --from-literal=PROMETHEUS_URL=http://prometheus.monitoring.svc:9090` with its actual address. Verify the target has `job="foundation-api"`, `namespace` and `rollout_hash` labels. The web proxy keeps the API metrics port internal. [Prometheus Kubernetes discovery](https://prometheus.io/docs/prometheus/latest/configuration/configuration/#kubernetes_sd_config)
5. Scope the deployment identity to this namespace. It needs read/create/patch on Rollouts and AnalysisTemplates, patch on Rollout status, and create/get/list/watch on Jobs. With GitHub, configure the **production** environment for the protected default branch and supply its `KUBE_CONFIG` secret as kubeconfig YAML. The hosted runner needs connectivity to the API server. A private cluster can use an ephemeral, isolated deployment runner restricted to the protected deployment workflow. With GitLab, configure a protected Linux shell runner tagged `foundation-production`, restrict deployments to the protected production environment, and set a protected `KUBECONFIG` **file** variable. Both runners require Python 3 and kubectl. Set `DEPLOY_NAMESPACE` for the deployment job.

Deploy the first tested release from a matching checkout using its trusted pipeline artifact and the operator's authenticated kubectl context. The first Rollout establishes the baseline. Keep public traffic off that route until the readiness probes and an authenticated user journey pass.

```sh
set -a
. ./release.env
set +a
python3 deploy/release.py --namespace "$DEPLOY_NAMESPACE" --bootstrap
```

Confirm the stable Service serves the project list, the configured identity can sign in and Prometheus shows catalog traffic. Enable the repository variable `DEPLOY_ENABLED=true`. Each subsequent successful default-branch package promotes its existing digests. A per-environment deployment lock and branch-head check prevent queued jobs from overtaking a newer release.

## Understand a promotion or rollback

Argo routes 10% and then 50% of traffic to the candidate. Each stage waits 150 seconds, then queries its revision's two-minute catalog window. The example policy in `deploy/canary.py` requires every discovered target to be up and reporting catalog metrics. A nonzero `missing_targets` means a replica lacks the request counters or latency buckets needed to evaluate the window. The aggregate gate requires a scrape age of at most 45 seconds, at least 100 requests, at most 1% server errors and p95 latency at most 300 ms. Choose the volume, thresholds and windows against your service SLO and normal load. Low-volume services need a longer window or representative synthetic demand. [Argo inline analysis](https://argo-rollouts.readthedocs.io/en/stable/features/analysis/) · [Prometheus query API](https://prometheus.io/docs/prometheus/latest/querying/api/)

A failed Job, unavailable telemetry or insufficient traffic aborts promotion and Argo shifts traffic back to the stable ReplicaSet. The controller keeps working if the CI runner disconnects. CI also checks that the observed generation and stable revision match before reporting success. After an abort the Rollout retains the rejected desired spec and reports Degraded. Deploy the fixed commit or restore the previous tested `release.env` with `deploy/release.py` to reconcile desired state. Serialize manual releases with the deployment job.

Inspect the rejected AnalysisRun's Job logs for candidate metrics, then inspect `kubectl -n "$DEPLOY_NAMESPACE" get virtualservice foundation -o yaml` and confirm the stable backend weight is 100. Correlate the revision hash, release SHA, response request ID and database migration Job before changing thresholds.
