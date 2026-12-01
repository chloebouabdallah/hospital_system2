BEGIN;

ALTER TABLE doctor_reviews
  ADD COLUMN IF NOT EXISTS hidden_reason VARCHAR(40),
  ADD COLUMN IF NOT EXISTS hidden_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMP;

ALTER TABLE doctor_reviews DROP CONSTRAINT IF EXISTS doctor_reviews_hidden_reason_check;
ALTER TABLE doctor_reviews
  ADD CONSTRAINT doctor_reviews_hidden_reason_check CHECK (
    (status = 'visible' AND hidden_reason IS NULL)
    OR (status = 'hidden' AND hidden_reason IN ('offensive', 'private_info', 'spam', 'off_topic'))
  ) NOT VALID;

COMMIT;