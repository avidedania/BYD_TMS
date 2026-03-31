-- Lightweight API performance metrics for p50/p95/p99 visibility

CREATE TABLE IF NOT EXISTS api_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint text NOT NULL,
  method text NOT NULL,
  status_code integer NOT NULL,
  duration_ms integer NOT NULL,
  row_count integer,
  payload_bytes integer,
  error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_metrics_endpoint_created
  ON api_metrics(endpoint, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_api_metrics_created
  ON api_metrics(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_api_metrics_status_created
  ON api_metrics(status_code, created_at DESC);
