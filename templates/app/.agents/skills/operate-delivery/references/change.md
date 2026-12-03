# Change a delivery setting

Identify its owner and effect in `docs/delivery.md`. Branch rules and credentials belong to the host, build settings to the selected pipeline, traffic stages to `deploy/rollout.yaml`, thresholds to `deploy/canary.py`, and metric labels to Prometheus discovery. Read the selected file and its consumer before editing either side.

For CI changes, compare event, job name, dependency edges and credential availability for a fork PR, synthetic merge and protected-branch push. Exercise the required check on a trial queue. For threshold changes, replay a healthy window, a known bad window and a missing-signal window using evidence from the target. Update the local gate cases, run `python -m unittest discover -s deploy/tests`, then rehearse on staging with production-like traffic. Record the prior values and the commit or artifact that restores them.
