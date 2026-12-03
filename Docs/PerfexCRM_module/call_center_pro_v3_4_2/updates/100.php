<?php

defined('BASEPATH') or exit('No direct script access allowed');

$CI = &get_instance();

// ── Add qualification & service-type columns to ccp_leads ────────────────────
if ($CI->db->table_exists(db_prefix() . 'ccp_leads')) {
    $qual_columns = [
        // Shared / Energy columns
        'project_type'         => "VARCHAR(50) DEFAULT NULL",
        'housing_type'         => "VARCHAR(50) DEFAULT NULL",
        'surface'              => "VARCHAR(20) DEFAULT NULL",
        'category'             => "VARCHAR(20) NOT NULL DEFAULT 'BtoC'",
        'callback_datetime'    => "DATETIME DEFAULT NULL",
        // Master service type discriminator
        'service_type'         => "VARCHAR(30) NOT NULL DEFAULT 'Energy'",
        // Insurance-specific columns
        'insurance_type'       => "VARCHAR(50) DEFAULT NULL",
        'client_type'          => "VARCHAR(20) DEFAULT NULL",
        'age'                  => "INT DEFAULT NULL",
        'profession'           => "VARCHAR(100) DEFAULT NULL",
        'current_insurance'    => "VARCHAR(255) DEFAULT NULL",
        'contract_expiry_date' => "DATE DEFAULT NULL",
        'interest_level'       => "VARCHAR(30) DEFAULT NULL",
        'priority'             => "VARCHAR(20) DEFAULT NULL",
        // Campaign system
        'campaign_id'          => "INT DEFAULT NULL",
    ];

    foreach ($qual_columns as $col => $def) {
        if (!$CI->db->field_exists($col, db_prefix() . 'ccp_leads')) {
            $CI->db->query('ALTER TABLE `' . db_prefix() . 'ccp_leads` ADD COLUMN `' . $col . '` ' . $def);
        }
    }
}

// ── Campaign tables ──────────────────────────────────────────────────────────
if (!$CI->db->table_exists(db_prefix() . 'ccp_campaigns')) {
    $CI->db->query('
        CREATE TABLE `' . db_prefix() . 'ccp_campaigns` (
            `id`          INT AUTO_INCREMENT PRIMARY KEY,
            `name`        VARCHAR(150) NOT NULL,
            `description` TEXT,
            `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=' . $CI->db->char_set . ';
    ');
    $CI->db->insert(db_prefix() . 'ccp_campaigns', ['name' => 'Energy', 'description' => 'Energy leads campaign', 'created_at' => date('Y-m-d H:i:s')]);
    $CI->db->insert(db_prefix() . 'ccp_campaigns', ['name' => 'Insurance', 'description' => 'Insurance leads campaign', 'created_at' => date('Y-m-d H:i:s')]);
}
if (!$CI->db->table_exists(db_prefix() . 'ccp_campaign_agents')) {
    $CI->db->query('
        CREATE TABLE `' . db_prefix() . 'ccp_campaign_agents` (
            `id`          INT AUTO_INCREMENT PRIMARY KEY,
            `campaign_id` INT NOT NULL,
            `staff_id`    INT NOT NULL,
            UNIQUE KEY `uk_campaign_staff` (`campaign_id`, `staff_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=' . $CI->db->char_set . ';
    ');
}

// ── Stage rename migration (Energy: old names → client-specified names) ──────
$stage_renames = [
    'Leads'                   => 'New Lead',
    'Customer Interested'     => 'Client Interested',
    'Customer Not Instersted' => 'Client Not Interested', // fix typo
    'Customer Not Interested' => 'Client Not Interested', // catch corrected typo
];
foreach ($stage_renames as $old => $new) {
    $old_row = $CI->db->where('name', $old)->get(db_prefix() . 'leads_status')->row();
    if ($old_row) {
        $new_row = $CI->db->where('name', $new)->get(db_prefix() . 'leads_status')->row();
        if (!$new_row) {
            $CI->db->where('id', $old_row->id)
                   ->update(db_prefix() . 'leads_status', ['name' => $new]);
            $CI->db->where('pipeline_stage', $old)
                   ->update(db_prefix() . 'ccp_leads', ['pipeline_stage' => $new]);
        } else {
            $CI->db->where('pipeline_stage', $old)
                   ->update(db_prefix() . 'ccp_leads', ['pipeline_stage' => $new]);
            $CI->db->where('id', $old_row->id)->delete(db_prefix() . 'leads_status');
        }
    }
}

// ── Remove Energy stages the client never requested ──────────────────────────
$stages_to_remove = [
    'Qualified',
    'RDV Scheduled',
    'Waiting Confirmation',
    'Confirmed',
    'Completed',
    'Customer',
    'Rejected',
];
foreach ($stages_to_remove as $stage_name) {
    $row = $CI->db->where('name', $stage_name)->get(db_prefix() . 'leads_status')->row();
    if ($row) {
        $CI->db->where('pipeline_stage', $stage_name)
               ->update(db_prefix() . 'ccp_leads', ['pipeline_stage' => 'Call Back Needed']);
        $CI->db->where('id', $row->id)->delete(db_prefix() . 'leads_status');
    }
}

// ── Insert any missing Energy stages ─────────────────────────────────────────
$energy_stages = [
    ['name' => 'New Lead',              'color' => '#3498db'],
    ['name' => 'Call To Do',            'color' => '#f1c40f'],
    ['name' => 'Contacted',             'color' => '#e67e22'],
    ['name' => 'Call Back Needed',      'color' => '#34495e'],
    ['name' => 'Appointment Booked',    'color' => '#d35400'],
    ['name' => 'Client Interested',     'color' => '#1abc9c'],
    ['name' => 'Client Not Interested', 'color' => '#c0392b'],
    ['name' => 'Closed / Converted',    'color' => '#8e44ad'],
];
foreach ($energy_stages as $i => $stage) {
    if (!$CI->db->where('name', $stage['name'])->get(db_prefix() . 'leads_status')->row()) {
        $max = $CI->db->select_max('statusorder')->get(db_prefix() . 'leads_status')->row()->statusorder;
        $CI->db->insert(db_prefix() . 'leads_status', [
            'name'        => $stage['name'],
            'color'       => $stage['color'],
            'statusorder' => ($max ? $max + 1 : $i + 1),
            'isdefault'   => 0,
        ]);
    }
}
