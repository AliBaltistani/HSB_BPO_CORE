<?php
defined('BASEPATH') or exit('No direct script access allowed');

$CI = &get_instance();

// ── 1. Create ccp_call_logs table (manual call results by agents) ────────────
if (!$CI->db->table_exists(db_prefix() . 'ccp_call_logs')) {
    $CI->db->query('
        CREATE TABLE `' . db_prefix() . 'ccp_call_logs` (
            `id`          INT AUTO_INCREMENT PRIMARY KEY,
            `lead_id`     INT NOT NULL,
            `call_date`   DATETIME NOT NULL,
            `call_result` VARCHAR(50) NOT NULL,
            `agent_note`  MEDIUMTEXT,
            `staff_id`    INT NOT NULL DEFAULT 0,
            `dateadded`   DATETIME NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=' . $CI->db->char_set . ';
    ');
}

// ── 2. Create ccp_leads extension table ──────────────────────────────────────
if (!$CI->db->table_exists(db_prefix() . 'ccp_leads')) {
    $CI->db->query('
        CREATE TABLE `' . db_prefix() . 'ccp_leads` (
            `id`             INT AUTO_INCREMENT PRIMARY KEY,
            `lead_id`        INT NOT NULL,
            `first_name`     VARCHAR(100) NOT NULL,
            `last_name`      VARCHAR(100) DEFAULT NULL,
            `pipeline_stage` VARCHAR(50) NOT NULL DEFAULT "Leads",
            `next_call_date` DATE DEFAULT NULL,
            `agent_comment`  MEDIUMTEXT,
            `dateadded`      DATETIME NOT NULL,
            `addedfrom`      INT NOT NULL DEFAULT 0,
            UNIQUE KEY `uk_lead_id` (`lead_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=' . $CI->db->char_set . ';
    ');
}

// ── 3. Create ccp_pbx_logs table (CDR sync records) ─────────────────────────
if (!$CI->db->table_exists(db_prefix() . 'ccp_pbx_logs')) {
    $CI->db->query('
        CREATE TABLE `' . db_prefix() . 'ccp_pbx_logs` (
            `id`            INT AUTO_INCREMENT PRIMARY KEY,
            `uniqueid`      VARCHAR(64) NOT NULL UNIQUE,
            `caller_number` VARCHAR(30),
            `dest_number`   VARCHAR(30),
            `duration`      INT DEFAULT 0,
            `billsec`       INT DEFAULT 0,
            `disposition`   VARCHAR(20),
            `direction`     VARCHAR(10) DEFAULT \'outbound\',
            `call_date`     DATETIME,
            `lead_id`       INT DEFAULT NULL,
            `contact_id`    INT DEFAULT NULL,
            `synced_at`     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=' . $CI->db->char_set . ';
    ');
}

// ── 3b. Add qualification columns to ccp_leads (Phase 1 + Insurance) ────────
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
];
foreach ($qual_columns as $col => $def) {
    if (!$CI->db->field_exists($col, db_prefix() . 'ccp_leads')) {
        $CI->db->query('ALTER TABLE `' . db_prefix() . 'ccp_leads` ADD COLUMN `' . $col . '` ' . $def);
    }
}

// ── 3c. Create ccp_rdv table (RDV scheduling) ───────────────────────────────
if (!$CI->db->table_exists(db_prefix() . 'ccp_rdv')) {
    $CI->db->query('
        CREATE TABLE `' . db_prefix() . 'ccp_rdv` (
            `id`                INT AUTO_INCREMENT PRIMARY KEY,
            `lead_id`           INT NOT NULL,
            `rdv_date`          DATETIME NOT NULL,
            `team`              VARCHAR(100) NOT NULL,
            `intervention_type` VARCHAR(100) NOT NULL,
            `notes`             TEXT,
            `staff_id`          INT NOT NULL DEFAULT 0,
            `dateadded`         DATETIME NOT NULL,
            INDEX `idx_lead` (`lead_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=' . $CI->db->char_set . ';
    ');
}

// ── 4. Insert pipeline stages into tblleads_status ───────────────────────────
// Energy pipeline stages
$stages = [
    ['name' => 'Leads',                   'color' => '#3498db'],
    ['name' => 'Call To Do',              'color' => '#f1c40f'],
    ['name' => 'Contacted',               'color' => '#e67e22'],
    ['name' => 'Call Back Needed',        'color' => '#34495e'],
    ['name' => 'Qualified',               'color' => '#9b59b6'],
    ['name' => 'Customer Interested',     'color' => '#1abc9c'],
    ['name' => 'RDV Scheduled',           'color' => '#e74c3c'],
    ['name' => 'Waiting Confirmation',    'color' => '#f39c12'],
    ['name' => 'Appointment Booked',      'color' => '#d35400'],
    ['name' => 'Confirmed',               'color' => '#27ae60'],
    ['name' => 'Completed',               'color' => '#2ecc71'],
    ['name' => 'Closed / Converted',      'color' => '#8e44ad'],
    ['name' => 'Customer',                'color' => '#2980b9'],
    ['name' => 'Customer Not Interested', 'color' => '#c0392b'],
    ['name' => 'Rejected',                'color' => '#7f8c8d'],
];

// Insurance pipeline stages (client-specified 9 stages)
$insurance_stages = [
    ['name' => 'New Lead (Insurance)',     'color' => '#3498db'],
    ['name' => 'Contacted (Insurance)',    'color' => '#e67e22'],
    ['name' => 'Qualified (Insurance)',    'color' => '#9b59b6'],
    ['name' => 'Interested (Insurance)',   'color' => '#1abc9c'],
    ['name' => 'RDV Scheduled (Ins.)',     'color' => '#e74c3c'],
    ['name' => 'Documents Received',       'color' => '#f39c12'],
    ['name' => 'Sent to Partner',          'color' => '#2980b9'],
    ['name' => 'Signed',                   'color' => '#27ae60'],
    ['name' => 'Rejected (Insurance)',     'color' => '#7f8c8d'],
];

$all_stages = array_merge($stages, $insurance_stages);

foreach ($all_stages as $stage) {
    $existing = $CI->db->where('name', $stage['name'])->get(db_prefix() . 'leads_status')->row();
    if (!$existing) {
        $max_order = $CI->db->select_max('statusorder')->get(db_prefix() . 'leads_status')->row()->statusorder;
        $next_order = $max_order ? ($max_order + 1) : 1;

        $CI->db->insert(db_prefix() . 'leads_status', [
            'name'        => $stage['name'],
            'color'       => $stage['color'],
            'statusorder' => $next_order,
            'isdefault'   => 0,
        ]);
    }
}

// ── Merge existing 'Lead' and 'New Lead' stages into 'Leads' ─────────────────
$old_names = ['Lead', 'New Lead'];
foreach ($old_names as $old_name) {
    $old_stage = $CI->db->where('name', $old_name)->get(db_prefix() . 'leads_status')->row();
    if ($old_stage) {
        $new_stage = $CI->db->where('name', 'Leads')->get(db_prefix() . 'leads_status')->row();
        if ($new_stage && $new_stage->id != $old_stage->id) {
            // Migrate all leads referencing old status to new status
            $CI->db->where('status', $old_stage->id)
                   ->update(db_prefix() . 'leads', ['status' => $new_stage->id]);
            // Delete the old status
            $CI->db->where('id', $old_stage->id)->delete(db_prefix() . 'leads_status');
        } else if (!$new_stage) {
            // Just rename the old one
            $CI->db->where('id', $old_stage->id)
                   ->update(db_prefix() . 'leads_status', ['name' => 'Leads']);
        }
        
        // Update ccp_leads rows that still reference the old name
        $CI->db->where('pipeline_stage', $old_name)
               ->update(db_prefix() . 'ccp_leads', ['pipeline_stage' => 'Leads']);
    }
}

// ── 5. Create "Call Center Agent" role ────────────────────────────────────────
$existing_role = $CI->db->where('name', 'Call Center Agent')->get(db_prefix() . 'roles')->row();
if (!$existing_role) {
    $permissions = [
        CCP_MODULE => ['view', 'create', 'edit'],
    ];
    $CI->db->insert(db_prefix() . 'roles', [
        'name'        => 'Call Center Agent',
        'permissions' => serialize($permissions),
    ]);
}

// ── 6. Default options (all empty — configured via Settings page) ────────────
add_option('ccp_enabled', '1', 1);
add_option('ccp_ami_host', '');
add_option('ccp_ami_port', '5038');
add_option('ccp_ami_user', '');
add_option('ccp_ami_pass', '');
add_option('ccp_cdr_host', '');
add_option('ccp_cdr_name', '');
add_option('ccp_cdr_user', '');
add_option('ccp_cdr_pass', '');
add_option('ccp_default_extension', '');
add_option('ccp_channel_type', 'PJSIP');
add_option('ccp_outbound_prefix', '');
add_option('ccp_number_format', 'e164_no_plus');
add_option('ccp_country_code', '33');
add_option('ccp_national_prefix', '0');
add_option('ccp_originate_context', 'from-internal');
add_option('ccp_originate_mode', 'direct');
add_option('ccp_force_record', '1');
add_option('ccp_trunk_name', 'Trunk_33547740462');
add_option('ccp_hide_phone_numbers', '1');

// ── 7. Create ccp_staff_extensions table (per-user SIP extensions) ───────────
if (!$CI->db->table_exists(db_prefix() . 'ccp_staff_extensions')) {
    $CI->db->query('
        CREATE TABLE `' . db_prefix() . 'ccp_staff_extensions` (
            `id`        INT AUTO_INCREMENT PRIMARY KEY,
            `staff_id`  INT NOT NULL,
            `extension` VARCHAR(100) NOT NULL,
            UNIQUE KEY `uk_staff` (`staff_id`)
        ) ENGINE=InnoDB DEFAULT CHARSET=' . $CI->db->char_set . ';
    ');
}

// ── 8. Create ccp_campaigns table ────────────────────────────────────────────
if (!$CI->db->table_exists(db_prefix() . 'ccp_campaigns')) {
    $CI->db->query('
        CREATE TABLE `' . db_prefix() . 'ccp_campaigns` (
            `id`          INT AUTO_INCREMENT PRIMARY KEY,
            `name`        VARCHAR(150) NOT NULL,
            `description` TEXT,
            `created_at`  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=' . $CI->db->char_set . ';
    ');

    // Seed default campaigns
    $CI->db->insert(db_prefix() . 'ccp_campaigns', [
        'name'        => 'Energy',
        'description' => 'Energy leads campaign',
        'created_at'  => date('Y-m-d H:i:s'),
    ]);
    $CI->db->insert(db_prefix() . 'ccp_campaigns', [
        'name'        => 'Insurance',
        'description' => 'Insurance leads campaign',
        'created_at'  => date('Y-m-d H:i:s'),
    ]);
}

// ── 9. Create ccp_campaign_agents join table ─────────────────────────────────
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

// ── 10. Add campaign_id column to ccp_leads ──────────────────────────────────
if ($CI->db->table_exists(db_prefix() . 'ccp_leads')) {
    if (!$CI->db->field_exists('campaign_id', db_prefix() . 'ccp_leads')) {
        $CI->db->query('ALTER TABLE `' . db_prefix() . 'ccp_leads` ADD COLUMN `campaign_id` INT DEFAULT NULL');
    }
}

// ── 11. Fix typo: "Customer Not Instersted" → "Customer Not Interested" ──────
$typo_old = 'Customer Not Instersted';
$typo_new = 'Customer Not Interested';
$typo_check = $CI->db->where('name', $typo_old)->get(db_prefix() . 'leads_status')->row();
if ($typo_check) {
    // Check if the correct name already exists
    $correct_exists = $CI->db->where('name', $typo_new)->get(db_prefix() . 'leads_status')->row();
    if ($correct_exists) {
        // Merge: move leads from misspelled status to correct one, then delete misspelled
        $CI->db->where('status', $typo_check->id)
               ->update(db_prefix() . 'leads', ['status' => $correct_exists->id]);
        $CI->db->where('id', $typo_check->id)->delete(db_prefix() . 'leads_status');
    } else {
        // Just rename the misspelled status
        $CI->db->where('id', $typo_check->id)
               ->update(db_prefix() . 'leads_status', ['name' => $typo_new]);
    }
    // Update ccp_leads rows that reference the misspelled name
    $CI->db->where('pipeline_stage', $typo_old)
           ->update(db_prefix() . 'ccp_leads', ['pipeline_stage' => $typo_new]);
}

// ── 12. Add service_type column to ccp_campaigns ─────────────────────────────
if ($CI->db->table_exists(db_prefix() . 'ccp_campaigns')) {
    if (!$CI->db->field_exists('service_type', db_prefix() . 'ccp_campaigns')) {
        $CI->db->query('ALTER TABLE `' . db_prefix() . 'ccp_campaigns` ADD COLUMN `service_type` VARCHAR(30) DEFAULT NULL');
    }
}
