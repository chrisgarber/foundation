use axum::{
    extract::{MatchedPath, Request, State},
    http::header,
    middleware::Next,
    response::Response,
};
use prometheus::{
    Encoder, HistogramOpts, HistogramVec, IntCounterVec, Opts, Registry, TextEncoder,
};
use std::time::Instant;
use tracing::Instrument;
use uuid::Uuid;

#[derive(Clone)]
pub struct Metrics {
    registry: Registry,
    requests: IntCounterVec,
    latency: HistogramVec,
}

impl Metrics {
    pub fn new() -> Self {
        let registry = Registry::new();
        let requests = IntCounterVec::new(
            Opts::new("foundation_http_requests_total", "Completed API requests"),
            &["route", "status_class"],
        )
        .expect("static metric");
        let latency = HistogramVec::new(
            HistogramOpts::new(
                "foundation_http_request_duration_seconds",
                "Time to API response headers",
            )
            .buckets(vec![0.01, 0.05, 0.1, 0.3, 1.0, 5.0]),
            &["route"],
        )
        .expect("static metric");
        registry
            .register(Box::new(requests.clone()))
            .expect("unique metric");
        registry
            .register(Box::new(latency.clone()))
            .expect("unique metric");
        // Publish actual zeros before the first error so canary queries can distinguish
        // healthy traffic from missing telemetry. Scrape labels identify each replica.
        for route in ["/api/v1/projects", "/api/v1/reports/summary"] {
            for class in ["2xx", "4xx", "5xx"] {
                requests.with_label_values(&[route, class]);
            }
            latency.with_label_values(&[route]);
        }
        Self {
            registry,
            requests,
            latency,
        }
    }
    pub fn render(&self) -> ([(header::HeaderName, &'static str); 1], Vec<u8>) {
        let mut bytes = Vec::new();
        TextEncoder::new()
            .encode(&self.registry.gather(), &mut bytes)
            .expect("memory buffer");
        (
            [(
                header::CONTENT_TYPE,
                "text/plain; version=0.0.4; charset=utf-8",
            )],
            bytes,
        )
    }
}

pub async fn measure(State(metrics): State<Metrics>, req: Request, next: Next) -> Response {
    let start = Instant::now();
    // A router template keeps user-controlled URLs and IDs out of telemetry.
    let route = req
        .extensions()
        .get::<MatchedPath>()
        .map(|p| p.as_str().to_owned())
        .unwrap_or_else(|| "unmatched".into());
    let request_id = Uuid::new_v4().to_string();
    let span = tracing::info_span!("request", %request_id, %route);
    async move {
        let mut response = next.run(req).await;
        let status = response.status();
        let elapsed = start.elapsed();
        if route.starts_with("/api/") {
            let class = match status.as_u16() / 100 { 2 => "2xx", 3 => "3xx", 4 => "4xx", 5 => "5xx", _ => "other" };
            metrics.requests.with_label_values(&[&route, class]).inc();
            metrics.latency.with_label_values(&[&route]).observe(elapsed.as_secs_f64());
        }
        response.headers_mut().insert("x-request-id", request_id.parse().expect("UUID header"));
        tracing::info!(%route, status=status.as_u16(), elapsed_ms=elapsed.as_millis() as u64, "http");
        response
    }.instrument(span).await
}
