CREATE TABLE IF NOT EXISTS billing_tokens (
  digest TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('login', 'session'))
);
CREATE INDEX IF NOT EXISTS billing_tokens_expiry ON billing_tokens(expires_at);
CREATE TABLE IF NOT EXISTS billing_rate (
  digest TEXT NOT NULL,
  bucket INTEGER NOT NULL,
  count INTEGER NOT NULL,
  PRIMARY KEY (digest, bucket)
);
CREATE INDEX IF NOT EXISTS billing_rate_expiry ON billing_rate(bucket);
CREATE INDEX IF NOT EXISTS customers_email_normalized ON customers(lower(email));
