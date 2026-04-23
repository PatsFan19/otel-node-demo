# 📡 OpenTelemetry Node.js Demo

A minimal but complete OpenTelemetry demo using **Node.js + Express** that showcases:

- ✅ **Distributed Tracing** — manual spans, child spans, error recording
- ✅ **Metrics** — counters, histograms, up-down counters
- ✅ **Auto-instrumentation** — HTTP, Express, and more via `@opentelemetry/auto-instrumentations-node`
- ✅ **Full local stack** — OTel Collector → Jaeger (traces) + Prometheus (metrics)

---

## 🗂 Project Structure

```
otel-node-demo/
├── src/
│   ├── instrumentation.js   # OTel SDK setup — loaded first
│   └── app.js               # Express app with tracing + metrics
├── docker-compose.yaml      # Full local observability stack
├── otel-collector-config.yaml
├── prometheus.yaml
├── Dockerfile
└── package.json
```

---

## 🚀 Quick Start

### Option A — Docker (recommended, zero setup)

```bash
docker compose up --build
```

| UI            | URL                      |
|---------------|--------------------------|
| Your app      | http://localhost:3000    |
| Jaeger (traces) | http://localhost:16686 |
| Prometheus (metrics) | http://localhost:9090 |

### Option B — Run locally (no Docker)

> Requires a running [OTel Collector](https://opentelemetry.io/docs/collector/) on `localhost:4318`

```bash
npm install
npm start
```

---

## 🔌 API Endpoints

| Method | Path        | Description                        |
|--------|-------------|------------------------------------|
| GET    | `/`         | Health check                       |
| GET    | `/items`    | List items (with DB child span)    |
| GET    | `/items/:id`| Get one item                       |
| POST   | `/items`    | Create item (body: `{"name":"x"}`) |
| GET    | `/error`    | Intentional error — demos error tracing |

### Example curl requests

```bash
# Health check
curl http://localhost:3000/

# List items
curl http://localhost:3000/items

# Get single item
curl http://localhost:3000/items/42

# Create item
curl -X POST http://localhost:3000/items \
  -H "Content-Type: application/json" \
  -d '{"name": "Widget C"}'

# Trigger an error span
curl http://localhost:3000/error
```

---

## 📊 Metrics Emitted

| Metric | Type | Description |
|--------|------|-------------|
| `http_requests_total` | Counter | Total HTTP requests by method/route/status |
| `http_request_duration_ms` | Histogram | Request latency in milliseconds |
| `http_active_requests` | UpDownCounter | Requests currently in flight |

Query them in Prometheus at `http://localhost:9090`.

---

## 🔍 Key Concepts

### Tracing
- **`instrumentation.js`** bootstraps the OTel SDK before any app code runs
- **`tracer.startSpan()`** creates manual spans around business logic
- **Child spans** are created for "DB calls" to show parent→child relationships
- Errors are recorded with `span.recordException()` and `SpanStatusCode.ERROR`

### Metrics
- A **Counter** increments on every request
- A **Histogram** records request durations (auto-creates p50/p90/p99 buckets)
- An **UpDownCounter** tracks concurrent in-flight requests

---

## ⚙️ Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://localhost:4318` | OTel Collector endpoint |
| `SERVICE_NAME` | `otel-node-demo` | Name shown in Jaeger/Prometheus |
| `PORT` | `3000` | Express server port |
| `NODE_ENV` | `development` | Environment tag on spans |

---

## 📚 References

- [OpenTelemetry JS Docs](https://opentelemetry.io/docs/languages/js/)
- [OTel Collector](https://opentelemetry.io/docs/collector/)
- [Jaeger](https://www.jaegertracing.io/)
- [Prometheus](https://prometheus.io/)
