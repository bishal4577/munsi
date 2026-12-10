-- Migration 004: Phase 2 Security Hardening Schema
-- Adds refresh-token family tracking, optional TOTP MFA + recovery codes,
-- immutable security_audit_logs, security_alerts, and security_incidents.
--
-- Rollback Note:
--   DROP TABLE IF EXISTS security_incidents, security_alerts, security_audit_logs, mfa_recovery_codes;
--   ALTER TABLE users DROP COLUMN IF EXISTS mfa_enabled, DROP COLUMN IF EXISTS mfa_secret, DROP COLUMN IF EXISTS mfa_verified_at;
--   ALTER TABLE refresh_tokens DROP COLUMN IF EXISTS family_id, DROP COLUMN IF EXISTS ip_address, DROP COLUMN IF EXISTS user_agent, DROP COLUMN IF EXISTS last_used_at;

-- 1. Refresh Token Session & Family Tracking
ALTER TABLE refresh_tokens
  ADD COLUMN IF NOT EXISTS family_id UUID NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS ip_address VARCHAR(64),
  ADD COLUMN IF NOT EXISTS user_agent TEXT,
  ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_family ON refresh_tokens(family_id);

-- 2. Optional TOTP Multi-Factor Authentication
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS mfa_secret TEXT,
  ADD COLUMN IF NOT EXISTS mfa_verified_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS mfa_recovery_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash VARCHAR(255) NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mfa_recovery_user ON mfa_recovery_codes(user_id);

-- 3. Security Audit Logs (append-only via application API)
CREATE TABLE IF NOT EXISTS security_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type VARCHAR(80) NOT NULL,
  severity VARCHAR(20) NOT NULL CHECK (
    severity IN ('informational', 'low', 'medium', 'high', 'critical')
  ),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  session_id UUID,
  ip_address VARCHAR(64),
  user_agent TEXT,
  resource_type VARCHAR(60),
  rule_id VARCHAR(60),
  outcome VARCHAR(30) NOT NULL,
  correlation_id VARCHAR(80),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_security_audit_user_time ON security_audit_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_audit_type_time ON security_audit_logs(event_type, created_at DESC);

-- 4. Security Alerts
CREATE TABLE IF NOT EXISTS security_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  rule_id VARCHAR(60) NOT NULL,
  severity VARCHAR(20) NOT NULL CHECK (
    severity IN ('informational', 'low', 'medium', 'high', 'critical')
  ),
  risk_score INTEGER NOT NULL DEFAULT 0,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  recommended_response TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
  acknowledged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_security_alerts_user_status ON security_alerts(user_id, status, created_at DESC);

CREATE TRIGGER trg_security_alerts_updated_at
  BEFORE UPDATE ON security_alerts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 5. Security Incidents (Incident Response Tracking)
CREATE TABLE IF NOT EXISTS security_incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category VARCHAR(60) NOT NULL,
  severity VARCHAR(20) NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  status VARCHAR(30) NOT NULL DEFAULT 'detected' CHECK (
    status IN ('detected', 'triaged', 'contained', 'investigating', 'eradicated', 'recovered', 'closed')
  ),
  summary TEXT NOT NULL,
  affected_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  containment_actions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_security_incidents_updated_at
  BEFORE UPDATE ON security_incidents
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Enable Supabase RLS on all new Phase 2 tables (blocks direct PostgREST anon/authenticated access)
ALTER TABLE mfa_recovery_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE security_incidents ENABLE ROW LEVEL SECURITY;
