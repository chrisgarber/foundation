# Compute burn across uneven replicas

Illustrative availability objective for eligible catalog reads: 99.9% over 28 days. For this objective, count 2xx and 5xx, excluding rejected client requests. This PromQL expression computes the five-minute burn rate across replicas:

```promql
(
  sum(rate(foundation_http_requests_total{route="/api/v1/projects",status_class="5xx"}[5m]))
  /
  sum(rate(foundation_http_requests_total{route="/api/v1/projects",status_class=~"2xx|5xx"}[5m]))
) / 0.001
```

Use the deployment's environment/namespace labels on both selectors. A window with 1 error out of 10 reads on replica A and 0 out of 990 on B has 1× burn. Averaging the two replica percentages gives 50× and can page the wrong team. Treat absent or stale scrapes separately; a missing replica changes the denominator. Pair the short window with a longer window before paging and check that both refer to the same eligible population. [Multiwindow burn alerts](https://sre.google/workbook/alerting-on-slos/)
