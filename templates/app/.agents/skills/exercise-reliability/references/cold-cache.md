# Distinguish cache fallback from a cached success

A warm first page can make a database outage look harmless. In the generated [fixture](../../../../tools/reliability.py), trace `container_exercise`, `database_outage` and `warm`. They tie observations to owned container IDs and a unique namespace, and run recovery in a finally block.

| Phase | Probe | Expected evidence |
| --- | --- | --- |
| Warm | Read the default first page and inspect the fixture cache. | Response and cached JSON match the seeded rows. |
| Database stopped | Request `/health/live`, `/health/ready` and `/api/v1/projects?after=1`. | 204, 503, 503. The cursor bypasses the warm first page and the public error code is `unavailable`. |
| Database restarted | Repeat readiness and the same cursor through the *same API process*. | 204 then 200 with an empty page. Recheck the seeded default page. |

If the cursor unexpectedly returns 200 during the outage, inspect the selected binary, actual database URL source and cache eligibility. Preserve the temporary fixture's safe probe output. Run the Docker drill in an isolated environment with its generated dependencies. [Principles of Chaos Engineering](https://principlesofchaos.org/)
