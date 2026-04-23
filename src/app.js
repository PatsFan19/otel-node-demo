// src/app.js
// Load OpenTelemetry FIRST — before any other imports
require('./instrumentation');

'use strict';

const express = require('express');
const { trace, metrics, SpanStatusCode } = require('@opentelemetry/api');

const app = express();
app.use(express.json());

// ── OTel Handles ──────────────────────────────────────────────────────────
const tracer = trace.getTracer('otel-node-demo', '1.0.0');
const meter  = metrics.getMeter('otel-node-demo', '1.0.0');

// ── Metrics ───────────────────────────────────────────────────────────────
const requestCounter = meter.createCounter('http_requests_total', {
  description: 'Total number of HTTP requests received',
});

const requestDuration = meter.createHistogram('http_request_duration_ms', {
  description: 'Duration of HTTP requests in milliseconds',
  unit: 'ms',
});

const activeRequests = meter.createUpDownCounter('http_active_requests', {
  description: 'Number of requests currently in flight',
});

// ── Middleware: track every request ──────────────────────────────────────
app.use((req, res, next) => {
  const start = Date.now();
  activeRequests.add(1, { route: req.path });

  res.on('finish', () => {
    const duration = Date.now() - start;
    const labels = {
      method: req.method,
      route:  req.route?.path ?? req.path,
      status: String(res.statusCode),
    };

    requestCounter.add(1, labels);
    requestDuration.record(duration, labels);
    activeRequests.add(-1, { route: req.path });
  });

  next();
});

// ── Routes ────────────────────────────────────────────────────────────────

// GET /  — health check
app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'otel-node-demo', timestamp: new Date().toISOString() });
});

// GET /items  — list items with a manual span
app.get('/items', async (req, res) => {
  const span = tracer.startSpan('list-items');

  try {
    // Simulate some async work
    const items = await fakeDbQuery(span, 'SELECT * FROM items');
    span.setStatus({ code: SpanStatusCode.OK });
    res.json({ items });
  } catch (err) {
    span.recordException(err);
    span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
    res.status(500).json({ error: err.message });
  } finally {
    span.end();
  }
});

// GET /items/:id  — get one item, child span example
app.get('/items/:id', async (req, res) => {
  const parentSpan = tracer.startSpan('get-item');
  parentSpan.setAttribute('item.id', req.params.id);

  try {
    const item = await fakeDbQuery(parentSpan, `SELECT * FROM items WHERE id = ${req.params.id}`);
    parentSpan.setStatus({ code: SpanStatusCode.OK });
    res.json({ item: { id: req.params.id, ...item[0] } });
  } catch (err) {
    parentSpan.recordException(err);
    parentSpan.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
    res.status(500).json({ error: err.message });
  } finally {
    parentSpan.end();
  }
});

// POST /items  — create item
app.post('/items', async (req, res) => {
  const span = tracer.startSpan('create-item');
  span.setAttributes({ 'item.name': req.body.name ?? 'unknown' });

  try {
    await fakeDbQuery(span, 'INSERT INTO items ...');
    span.setStatus({ code: SpanStatusCode.OK });
    res.status(201).json({ created: true, item: req.body });
  } catch (err) {
    span.recordException(err);
    span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
    res.status(500).json({ error: err.message });
  } finally {
    span.end();
  }
});

// GET /error  — intentional error to demo error tracing
app.get('/error', (req, res) => {
  const span = tracer.startSpan('intentional-error');
  const err  = new Error('This error is intentional — for demo purposes!');
  span.recordException(err);
  span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
  span.end();
  res.status(500).json({ error: err.message });
});

// ── Helpers ───────────────────────────────────────────────────────────────
async function fakeDbQuery(parentSpan, query) {
  // Create a child span for the "DB call"
  const ctx  = trace.setSpan(require('@opentelemetry/api').context.active(), parentSpan);
  const span = tracer.startSpan('db.query', { attributes: { 'db.statement': query } }, ctx);

  try {
    // Simulate latency
    const delay = Math.floor(Math.random() * 80) + 20;
    await new Promise(r => setTimeout(r, delay));

    const fakeData = [
      { name: 'Widget A', price: 9.99 },
      { name: 'Widget B', price: 19.99 },
    ];
    span.setAttribute('db.rows_returned', fakeData.length);
    span.setStatus({ code: SpanStatusCode.OK });
    return fakeData;
  } finally {
    span.end();
  }
}

// ── Start Server ──────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀  Server running at http://localhost:${PORT}`);
  console.log('📡  Emitting traces + metrics to OTLP endpoint');
  console.log('');
  console.log('Try these endpoints:');
  console.log(`  GET  http://localhost:${PORT}/`);
  console.log(`  GET  http://localhost:${PORT}/items`);
  console.log(`  GET  http://localhost:${PORT}/items/42`);
  console.log(`  POST http://localhost:${PORT}/items  (body: { "name": "foo" })`);
  console.log(`  GET  http://localhost:${PORT}/error`);
});
