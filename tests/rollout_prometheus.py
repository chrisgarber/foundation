"""In-cluster fixture. The test changes /tmp/scenario between releases."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
from pathlib import Path
from urllib.parse import parse_qs, urlsplit


class Prometheus(BaseHTTPRequestHandler):
    def do_GET(self):
        scenario = Path("/tmp/scenario")
        mode = scenario.read_text().strip() if scenario.exists() else "healthy"
        if mode == "outage":
            self.send_error(503)
            return
        args = parse_qs(urlsplit(self.path).query)
        query = args["query"][0]
        if "min(up" in query:
            value = 1
        elif "unless on (instance)" in query:
            value = 0
        elif "timestamp(" in query:
            value = 5
        elif "histogram_quantile" in query:
            value = .15
        elif 'status_class="5xx"' in query:
            value = 35 if mode == "regression" else 0
        else:
            value = 200
        payload = {"status": "success", "data": {"resultType": "vector", "result": [
            {"metric": {}, "value": [float(args["time"][0]), str(value)]}]}}
        self.send_response(200)
        self.end_headers()
        self.wfile.write(json.dumps(payload).encode())


if __name__ == "__main__":
    HTTPServer(("0.0.0.0", 9090), Prometheus).serve_forever()
