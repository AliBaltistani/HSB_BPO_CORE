-- Add COMPANY_CITY value to DuplicateMatchType enum and archive fields on leads
ALTER TABLE `duplicate_reviews`
  MODIFY COLUMN `match_type` ENUM('PHONE', 'EMAIL', 'BOTH', 'COMPANY_CITY') NOT NULL;

ALTER TABLE `leads`
  ADD COLUMN `is_archived` BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN `archived_at` DATETIME(3) NULL;

CREATE INDEX `leads_is_archived_idx` ON `leads`(`is_archived`);
