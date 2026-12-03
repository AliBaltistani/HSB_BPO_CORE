<?php

defined('BASEPATH') or exit('No direct script access allowed');

$CI = &get_instance();

// ── Add extension column to ccp_call_logs ────────────────────────────────────
if ($CI->db->table_exists(db_prefix() . 'ccp_call_logs')) {
    if (!$CI->db->field_exists('extension', db_prefix() . 'ccp_call_logs')) {
        $CI->db->query('ALTER TABLE `' . db_prefix() . 'ccp_call_logs`
            ADD COLUMN `extension` VARCHAR(20) DEFAULT NULL AFTER `staff_id`');
    }
}
