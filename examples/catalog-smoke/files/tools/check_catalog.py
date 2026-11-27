"""Check a deployed starter's public API. Pass the origin as the first argument."""
import json
import sys
from urllib.request import urlopen


def main():
    base = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "http://127.0.0.1:3001"
    with urlopen(base + "/api/v1/openapi.json", timeout=5) as response:
        spec = json.load(response)
    if "get" not in spec["paths"]["/api/v1/projects"]:
        raise SystemExit("Missing catalog operation in the OpenAPI contract")
    with urlopen(base + "/api/v1/projects", timeout=5) as response:
        projects = json.load(response)
    if not isinstance(projects, list) or len(projects) > 50:
        raise SystemExit("Unexpected catalog page")
    print(f"Catalog healthy ({len(projects)} projects on first page)")


if __name__ == "__main__":
    main()
