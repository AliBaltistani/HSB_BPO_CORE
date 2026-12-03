-- =============================================================================
-- HSB BPO Core (Base 2) - Production Least-Privilege MySQL Grants
-- Replace 'hsb_bpo_app' and the placeholder password before applying in prod.
-- Never run against Base 1 (perfex / perfex_test).
-- =============================================================================

CREATE USER IF NOT EXISTS 'hsb_bpo_app'@'localhost' IDENTIFIED BY 'REPLACE_WITH_STRONG_RANDOM_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE
  ON `hsb_bpo_core_app`.*
  TO 'hsb_bpo_app'@'localhost';

-- Enforce append-only immutability on audit and activity logs at DB privilege level
REVOKE UPDATE, DELETE ON `hsb_bpo_core_app`.`audit_logs` FROM 'hsb_bpo_app'@'localhost';
REVOKE UPDATE, DELETE ON `hsb_bpo_core_app`.`lead_activities` FROM 'hsb_bpo_app'@'localhost';

GRANT SELECT, INSERT ON `hsb_bpo_core_app`.`audit_logs` TO 'hsb_bpo_app'@'localhost';
GRANT SELECT, INSERT ON `hsb_bpo_core_app`.`lead_activities` TO 'hsb_bpo_app'@'localhost';

FLUSH PRIVILEGES;
