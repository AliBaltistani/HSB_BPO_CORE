-- AlterTable
ALTER TABLE `users`
    ADD COLUMN `failed_logins` INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN `locked_until` DATETIME(3) NULL,
    ADD COLUMN `token_version` INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE `leads`
    ADD COLUMN `public_id` VARCHAR(36) NULL,
    ADD COLUMN `version` INTEGER NOT NULL DEFAULT 1;

-- Backfill non-sequential public_id values for existing leads before enforcing NOT NULL + UNIQUE
UPDATE `leads`
SET `public_id` = CONCAT('lead_', REPLACE(UUID(), '-', ''))
WHERE `public_id` IS NULL;

-- AlterColumn
ALTER TABLE `leads`
    MODIFY COLUMN `public_id` VARCHAR(36) NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX `leads_public_id_key` ON `leads`(`public_id`);
