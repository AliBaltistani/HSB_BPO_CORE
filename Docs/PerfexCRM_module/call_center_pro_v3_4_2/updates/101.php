<?php

defined('BASEPATH') or exit('No direct script access allowed');

$CI = &get_instance();

// ── Insert INPI stages ──────────────────────────────────────────────────────
$inpi_stages = [
    ['name' => 'New Lead (INPI)',      'color' => '#2980b9'],
    ['name' => 'Contacted (INPI)',     'color' => '#f39c12'],
    ['name' => 'Qualified (INPI)',     'color' => '#8e44ad'],
    ['name' => 'RDV Scheduled (INPI)', 'color' => '#e74c3c'],
    ['name' => 'File In Progress',     'color' => '#16a085'],
    ['name' => 'Signed (INPI)',        'color' => '#27ae60'],
    ['name' => 'Rejected (INPI)',      'color' => '#7f8c8d'],
];
foreach ($inpi_stages as $stage) {
    if (!$CI->db->where('name', $stage['name'])->get(db_prefix() . 'leads_status')->row()) {
        $max = $CI->db->select_max('statusorder')->get(db_prefix() . 'leads_status')->row()->statusorder;
        $CI->db->insert(db_prefix() . 'leads_status', [
            'name'        => $stage['name'],
            'color'       => $stage['color'],
            'statusorder' => ($max ? $max + 1 : 1),
            'isdefault'   => 0,
        ]);
    }
}

// ── Insert Accounting stages ─────────────────────────────────────────────────
$accounting_stages = [
    ['name' => 'New Lead (Accounting)', 'color' => '#2c3e50'],
    ['name' => 'Contacted (Accounting)','color' => '#e67e22'],
    ['name' => 'Qualified (Accounting)','color' => '#9b59b6'],
    ['name' => 'Proposal Sent',         'color' => '#3498db'],
    ['name' => 'Client Signed',         'color' => '#27ae60'],
    ['name' => 'Rejected (Accounting)', 'color' => '#7f8c8d'],
];
foreach ($accounting_stages as $stage) {
    if (!$CI->db->where('name', $stage['name'])->get(db_prefix() . 'leads_status')->row()) {
        $max = $CI->db->select_max('statusorder')->get(db_prefix() . 'leads_status')->row()->statusorder;
        $CI->db->insert(db_prefix() . 'leads_status', [
            'name'        => $stage['name'],
            'color'       => $stage['color'],
            'statusorder' => ($max ? $max + 1 : 1),
            'isdefault'   => 0,
        ]);
    }
}

// ── Add service_type to ccp_campaigns if missing ─────────────────────────────
if ($CI->db->table_exists(db_prefix() . 'ccp_campaigns')) {
    if (!$CI->db->field_exists('service_type', db_prefix() . 'ccp_campaigns')) {
        $CI->db->query("ALTER TABLE `" . db_prefix() . "ccp_campaigns`
            ADD COLUMN `service_type` VARCHAR(30) NOT NULL DEFAULT 'Energy'");
    }
}

// ── Add INPI/Accounting qualify columns to ccp_leads ─────────────────────────
$extra_qual_columns = [
    'inpi_type'        => "VARCHAR(50) DEFAULT NULL",
    'accounting_type'  => "VARCHAR(50) DEFAULT NULL",
    'company_name'     => "VARCHAR(150) DEFAULT NULL",
    'annual_revenue'   => "VARCHAR(50) DEFAULT NULL",
];
foreach ($extra_qual_columns as $col => $def) {
    if ($CI->db->table_exists(db_prefix() . 'ccp_leads') && !$CI->db->field_exists($col, db_prefix() . 'ccp_leads')) {
        $CI->db->query('ALTER TABLE `' . db_prefix() . 'ccp_leads`
            ADD COLUMN `' . $col . '` ' . $def);
    }
}
