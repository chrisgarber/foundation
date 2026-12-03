# Trace a configuration rollout to a running pod

Suppose a change sets FEATURE_REPORTS in a Secret, but one replica still returns the disabled response. Record the release, a synthetic request ID, affected operation and whether the authenticated caller is eligible. An upstream authorization failure is a different observation from `feature_disabled`.

```sh
kubectl -n "$ns" get pods -l app=foundation -L rollouts-pod-template-hash
kubectl -n "$ns" get rollout foundation -o jsonpath='{.status.stableRS}'
kubectl -n "$ns" get pod "$pod" -o jsonpath='{.status.startTime}'
```

Check the manifest to see whether the value comes from `envFrom`, individual `env` entries or a mounted file. Explicit environment entries take precedence over `envFrom`. An environment value captured at startup needs a new process to change. Avoid dumping environment or Secret contents into the incident timeline. Compare two pod revisions with the same synthetic request, safe correlation IDs and effective feature behavior. A later pod start establishes sequence; the observed route result establishes adoption. Rehearse restoration with the earlier config and release, especially if persistent data changed. [Kubernetes configuration update behavior](https://kubernetes.io/docs/tutorials/configuration/updating-configuration-via-a-configmap/)
