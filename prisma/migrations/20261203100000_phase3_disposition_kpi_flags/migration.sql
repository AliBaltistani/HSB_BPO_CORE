-- AlterTable
ALTER TABLE `dispositions`
    ADD COLUMN `counts_as_worked` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `counts_as_reached` BOOLEAN NOT NULL DEFAULT false;

-- Backfill reached flag accurately for existing seeded dispositions
UPDATE `dispositions`
SET `counts_as_reached` = true
WHERE `code` IN ('CALLBACK', 'INTERESTED', 'APPOINTMENT', 'NOT_INTERESTED');
