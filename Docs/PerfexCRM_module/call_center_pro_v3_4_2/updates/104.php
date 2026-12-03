<?php
defined('BASEPATH') or exit('No direct script access allowed');

$CI = &get_instance();

// ── Update 104: Extend extension field for mobile fallback support ─────────────
// Changes ccp_staff_extensions.extension from VARCHAR(20) to VARCHAR(100)
// to support mobile fallback format: number@TrunkName
// Example: 0763477033@Trunk_33547740462

if ($CI->db->table_exists(db_prefix() . 'ccp_staff_extensions')) {
    // Get the current column definition
    $columns = $CI->db->query(
        "SHOW COLUMNS FROM `" . db_prefix() . "ccp_staff_extensions` WHERE Field = 'extension'"
    )->result_array();
    
    if (!empty($columns)) {
        $col = $columns[0];
        // Check if the column is still VARCHAR(20)
        if (strpos($col['Type'], 'VARCHAR(20)') !== false) {
            $CI->db->query(
                "ALTER TABLE `" . db_prefix() . "ccp_staff_extensions` 
                 MODIFY COLUMN `extension` VARCHAR(100) NOT NULL"
            );
        }
    }
}
