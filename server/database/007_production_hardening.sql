-- CloudOpsHub production hardening migration
-- Safe to run multiple times.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS password_reset_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  otp_hash TEXT NOT NULL,
  otp_code VARCHAR(6),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_password_reset_requests_active
  ON password_reset_requests (email, expires_at)
  WHERE used_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_shipments_assigned_to
  ON shipments (assigned_to);

CREATE INDEX IF NOT EXISTS idx_shipments_status_created
  ON shipments (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_alerts_status_created
  ON alerts (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_sensor_readings_shipment_recorded
  ON sensor_readings (shipment_id, recorded_at);

CREATE INDEX IF NOT EXISTS idx_audit_log_created
  ON audit_log (created_at DESC);
