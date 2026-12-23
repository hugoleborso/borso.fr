-- One row per write a tab sent with an Idempotency-Key, so a change sent again
-- after a lost answer is not applied twice (ADR-2026-12-23T0102).
--
-- The row is inserted before the change runs, with no status. The answer fills
-- status, content_type and body. member_id names who sent it, and a visitor
-- with no session is named by visitor_fingerprint, the hash of the token their
-- browser holds. One of the two is always set by the code.
--
-- No index beyond the primary key: the daily cleanup is the one read that does
-- not go through the key.
CREATE TABLE IF NOT EXISTS "idempotent_write" (
  "key" uuid PRIMARY KEY,
  "member_id" uuid,
  "visitor_fingerprint" text,
  "request_fingerprint" text NOT NULL,
  "status" integer,
  "content_type" text,
  "body" text,
  "created_at" timestamp with time zone NOT NULL,
  "answered_at" timestamp with time zone
);
