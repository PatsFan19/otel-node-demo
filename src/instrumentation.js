// instrumentation.js
// Must be loaded BEFORE your app code via --require flag or first import

'use strict';

const { NodeSDK } = require('@opentelemetry/sdk-node');
const { Resource } = require('@opentelemetry/resources');
const { ATTR_SERVICE_NAME, ATTR_SERVICE_VERSION } = require('@opentelemetry/semantic-conventions');
const { getNodeAutoInstrumentations } = require('@opentelemetry/auto-instrumentations-node');
const { OTLPTraceExporter } = require('@opentelemetry/exporter-trace-otlp-http');
const { OTLPMetricExporter } = require('@opentelemetry/exporter-metrics-otlp-http');
const { PeriodicExportingMetricReader } = require('@opentelemetry/sdk-metrics');

// ── Exporters ──────────────────────────────────────────────────────────────
// By default these point to a local OpenTelemetry Collector (localhost:4318).
// Set OTEL_EXPORTER_OTLP_ENDPOINT env var to override.
const traceExporter = new OTLPTraceExporter({
  url: process.env.OTEL_EXPORTER_OTLP_ENDPOINT
    ? `${process.env.OTEL_EXPORTER_OTLP_ENDPOINT}/v1/traces`
    : 'http://localhost:4318/v1/traces',
});

const metricExporter = new OTLPMetricExporter({
  url: process.env.OTEL_EXPORTER_OTLP_ENDPOINT
    ? `${process.env.OTEL_EXPORTER_OTLP_ENDPOINT}/v1/metrics`
    : 'http://localhost:4318/v1/metrics',
});

// ── SDK Setup ──────────────────────────────────────────────────────────────
const sdk = new NodeSDK({
  resource: new Resource({
    [ATTR_SERVICE_NAME]: process.env.SERVICE_NAME || 'otel-node-demo',
    [ATTR_SERVICE_VERSION]: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
  }),

  traceExporter,

  metricReader: new PeriodicExportingMetricReader({
    exporter: metricExporter,
    exportIntervalMillis: 10_000, // export metrics every 10 seconds
  }),

  instrumentations: [
    getNodeAutoInstrumentations({
      '@opentelemetry/instrumentation-fs': { enabled: false }, // too noisy
    }),
  ],
});

sdk.start();
console.log('✅  OpenTelemetry SDK started');

// Graceful shutdown
process.on('SIGTERM', () => {
  sdk.shutdown().then(() => {
    console.log('🛑  OpenTelemetry SDK shut down');
    process.exit(0);
  });
});
