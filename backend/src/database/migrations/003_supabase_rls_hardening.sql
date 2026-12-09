-- Migration 003: Enable Row Level Security (RLS) on all public tables.
--
-- Security Rationale (Supabase):
-- In Supabase, tables in the `public` schema can be exposed to PostgREST Data API
-- (`anon` and `authenticated` roles). Enabling RLS with no permissive policies
-- blocks direct public Data API access by default while allowing the backend
-- PostgreSQL owner role (`postgres` / `munsi_user`) to operate normally.

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE lending_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE lending_repayments ENABLE ROW LEVEL SECURITY;
ALTER TABLE borrowing_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE borrowing_repayments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_action_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE schema_migrations ENABLE ROW LEVEL SECURITY;
