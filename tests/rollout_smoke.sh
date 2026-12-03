#!/usr/bin/env bash
# Run in a freshly generated project. Restrict all mutations to a throwaway KinD cluster.
set -euo pipefail
fixtures=$(cd "$(dirname "$0")" && pwd)
cluster="foundation-drill-$RANDOM"
workspace=$(mktemp -d)
export KUBECONFIG="$workspace/config"
cleanup() {
  local result=$?
  if (( result != 0 )) && kubectl cluster-info >/dev/null 2>&1; then
    kubectl get pods,jobs,rollouts,analysisruns -o wide || true
    kubectl get rollout foundation -o yaml || true
    kubectl get events --sort-by=.metadata.creationTimestamp | tail -40 || true
  fi
  kind delete cluster --name "$cluster"
  rm -rf -- "$workspace"
}
trap cleanup EXIT
kind create cluster --name "$cluster" --wait 120s
# Establish the Istio routing APIs before Argo starts its informers.
helm install istio-base https://istio-release.storage.googleapis.com/charts/base-1.30.9.tgz \
  --namespace istio-system --create-namespace
kubectl wait --for=condition=Established --timeout=90s \
  crd/virtualservices.networking.istio.io crd/destinationrules.networking.istio.io
kubectl create namespace argo-rollouts
kubectl apply --server-side -n argo-rollouts \
  -f https://github.com/argoproj/argo-rollouts/releases/download/v1.10.2/install.yaml
kubectl -n argo-rollouts rollout status deployment/argo-rollouts --timeout=240s

docker build -f deploy/Dockerfile --target api -t foundation-drill/api:local .
docker build -f deploy/Dockerfile --target web --secret id=public_web_env,src=web/.env.example -t foundation-drill/web:local .
kind load docker-image --name "$cluster" foundation-drill/api:local foundation-drill/web:local

kubectl run db --image=postgres:17-alpine --env=POSTGRES_PASSWORD=drill --port=5432
kubectl expose pod db --port=5432
kubectl wait --for=condition=Ready pod/db --timeout=180s
for attempt in {1..60}; do
  if kubectl exec db -- pg_isready -h 127.0.0.1 -U postgres; then break; fi
  sleep 2
done
kubectl exec db -- pg_isready -h 127.0.0.1 -U postgres
kubectl create secret generic foundation-api --from-literal=DATABASE_URL=postgres://postgres:drill@db:5432/postgres
kubectl run metrics --image=foundation-drill/api:local --port=9090 \
  --command -- python3 -u -c "$(cat "$fixtures/rollout_prometheus.py")"
kubectl expose pod metrics --port=9090
kubectl wait --for=condition=Ready pod/metrics --timeout=120s
kubectl create configmap foundation-observability --from-literal=PROMETHEUS_URL=http://metrics:9090
kubectl apply -f deploy/traffic.yaml
kubectl apply -f deploy/analysis.yaml

# Use loaded image tags and shortened windows inside this isolated test cluster.
# The production entry point requires registry digests and full observation windows.
export API_IMAGE=foundation-drill/api:local WEB_IMAGE=foundation-drill/web:local
export DRILL_MANIFESTS="$workspace/manifests"
mkdir "$DRILL_MANIFESTS"
cp deploy/analysis.yaml deploy/migration.yaml "$DRILL_MANIFESTS/"
sed 's/2m30s/3s/g' deploy/rollout.yaml > "$DRILL_MANIFESTS/rollout.yaml"
promote() {
  RELEASE_SHA="$1" python3 - "$2" <<'PY'
import os
from pathlib import Path
import subprocess
import sys
from deploy import release
release.HERE = Path(os.environ["DRILL_MANIFESTS"])
def kube(*args, manifest=None):
    return subprocess.run(["kubectl", *args], input=manifest, check=True, text=True, stdout=subprocess.PIPE).stdout
release.deploy(kube, {k: os.environ[k] for k in ("API_IMAGE", "WEB_IMAGE", "RELEASE_SHA")}, bootstrap=sys.argv[1] == "first")
PY
}
promote "$(printf '%040d' 1)" first
promote "$(printf '%040d' 2)" update
stable=$(kubectl get rollout foundation -o jsonpath='{.status.stableRS}')
test -n "$stable"
test "$(kubectl get analysisruns -l "rollouts-pod-template-hash=$stable" -o jsonpath='{.items[*].status.phase}')" = "Successful Successful"
kubectl exec metrics -- python3 -c 'import json,urllib.request; assert json.load(urllib.request.urlopen("http://foundation-stable/api/v1/projects"))[0]["name"] == "Foundation"'
for scenario in regression outage; do
  kubectl exec metrics -- sh -c "echo $scenario > /tmp/scenario"
  if [[ $scenario == regression ]]; then revision=3; else revision=4; fi
  if promote "$(printf '%040d' "$revision")" update; then
    echo "Unexpected promotion during $scenario" >&2
    exit 1
  fi
  kubectl wait --for=jsonpath='{.status.phase}'=Degraded rollout/foundation --timeout=120s
  test "$(kubectl get rollout foundation -o jsonpath='{.spec.template.metadata.annotations.foundation\.release}')" = "$(printf '%040d' "$revision")"
  candidate=$(kubectl get rollout foundation -o jsonpath='{.status.currentPodHash}')
  test -n "$candidate" && test "$candidate" != "$stable"
  test "$(kubectl get analysisruns -l "rollouts-pod-template-hash=$candidate" -o jsonpath='{.items[*].status.phase}')" = "Failed"
  kubectl wait --for=jsonpath='{.spec.http[0].route[0].weight}'=100 virtualservice/foundation --timeout=120s
  test "$(kubectl get rollout foundation -o jsonpath='{.status.stableRS}')" = "$stable"
  test "$(kubectl get svc foundation-stable -o jsonpath='{.spec.selector.rollouts-pod-template-hash}')" = "$stable"
  kubectl get analysisruns -o custom-columns='RUN:.metadata.name,RESULT:.status.phase'
done
