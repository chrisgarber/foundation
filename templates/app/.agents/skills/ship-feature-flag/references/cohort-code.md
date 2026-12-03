# Assign a reproducible rollout bucket

For an optional tenant-level rollout, the server can hash a versioned assignment key. One Python reference implementation for services sharing the same rule:

```python
from hashlib import sha256

def bucket(flag, tenant):
    # These identifiers have already been validated to exclude NUL.
    key = ("v1\0" + flag + "\0" + tenant).encode("utf-8")
    return int.from_bytes(sha256(key).digest()[:8], "big") % 10_000
```

Enable a tenant when its bucket is below the exposure in basis points. Check ordinary permissions on every request, including when exposure is 100%. Unavailable targeting context takes the feature's documented fallback. Record only bounded variant/revision labels. The hash is deterministic and public; it is unsuitable as an authorization secret.

Pin expected values for a few synthetic identifiers in each language that evaluates the flag. Give two workers identical inputs and compare outputs. Increasing the threshold from 100 to 500 must keep every previously included tenant in the cohort. Salt per flag so unrelated experiments do not share cohorts. [OpenFeature targeting keys](https://openfeature.dev/specification/sections/evaluation-context/) · [Release toggle lifecycle](https://martinfowler.com/articles/feature-toggles.html)
