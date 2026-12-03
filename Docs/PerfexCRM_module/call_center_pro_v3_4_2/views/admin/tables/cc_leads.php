<?php
defined('BASEPATH') or exit('No direct script access allowed');

$aColumns = [
    db_prefix() . 'leads.id as lead_id',
    'CONCAT(IFNULL(' . db_prefix() . 'ccp_leads.first_name, SUBSTRING_INDEX(' . db_prefix() . 'leads.name, " ", 1)), " ", IFNULL(' . db_prefix() . 'ccp_leads.last_name, IF(LOCATE(" ", ' . db_prefix() . 'leads.name) > 0, SUBSTRING(' . db_prefix() . 'leads.name, LOCATE(" ", ' . db_prefix() . 'leads.name) + 1), ""))) as full_name',
    db_prefix() . 'leads.phonenumber as phonenumber',
    db_prefix() . 'leads.email as email',
    db_prefix() . 'leads.city as city',
    db_prefix() . 'leads_sources.name as source_name',
    db_prefix() . 'ccp_campaigns.name as campaign_name',
    'CONCAT(' . db_prefix() . 'staff.firstname, \' \', ' . db_prefix() . 'staff.lastname) as agent_name',
    'IFNULL(' . db_prefix() . 'ccp_leads.pipeline_stage, "Leads") as pipeline_stage',
    db_prefix() . 'ccp_leads.next_call_date as next_call_date',
    db_prefix() . 'leads.dateadded as dateadded',
];

$sIndexColumn = 'id';
$sTable       = db_prefix() . 'leads';

$join = [
    'LEFT JOIN ' . db_prefix() . 'ccp_leads ON ' . db_prefix() . 'ccp_leads.lead_id = ' . db_prefix() . 'leads.id',
    'LEFT JOIN ' . db_prefix() . 'leads_sources ON ' . db_prefix() . 'leads_sources.id = ' . db_prefix() . 'leads.source',
    'LEFT JOIN ' . db_prefix() . 'staff ON ' . db_prefix() . 'staff.staffid = ' . db_prefix() . 'leads.assigned',
    'LEFT JOIN ' . db_prefix() . 'ccp_campaigns ON ' . db_prefix() . 'ccp_campaigns.id = ' . db_prefix() . 'ccp_leads.campaign_id',
];

$where = [];

// Filter by active service type
$CI = &get_instance();
$active_svc = ccp_get_active_service_type();
array_push($where, 'AND IFNULL(' . db_prefix() . 'ccp_leads.service_type, "Energy") = "' . $CI->db->escape_str($active_svc) . '"');

// Admin Campaign Filter
if (is_admin() && $CI->input->get('campaign_id')) {
    array_push($where, 'AND ' . db_prefix() . 'ccp_leads.campaign_id = ' . intval($CI->input->get('campaign_id')));
}

// Non-admin agents only see their own leads and campaign-filtered leads
if (!is_admin()) {
    array_push($where, 'AND (' . db_prefix() . 'leads.assigned=' . get_staff_user_id() . ' OR ' . db_prefix() . 'leads.addedfrom=' . get_staff_user_id() . ')');
    // Apply agent campaign restriction via model (only if agent has campaigns assigned)
    $CI->load->model('call_center_pro/Call_center_pro_model');
    $cids = $CI->Call_center_pro_model->get_staff_campaign_ids(get_staff_user_id(), $active_svc);
    if (!empty($cids)) {
        array_push($where, 'AND (' . db_prefix() . 'ccp_leads.campaign_id IN (' . implode(',', $cids) . ') OR ' . db_prefix() . 'ccp_leads.campaign_id IS NULL)');
    }
    // If agent has no campaign assignments, skip campaign filter — assigned scope is sufficient
}

$additionalSelect = [
    db_prefix() . 'leads.assigned as assigned_id',
    db_prefix() . 'leads.id as real_lead_id',
];

$result  = data_tables_init($aColumns, $sIndexColumn, $sTable, $join, $where, $additionalSelect);
$output  = $result['output'];
$rResult = $result['rResult'];

foreach ($rResult as $aRow) {
    $row = [];

    // Checkbox (Admin Only)
    if (is_admin()) {
        $row[] = '<div class="checkbox"><input type="checkbox" value="' . $aRow['real_lead_id'] . '"><label></label></div>';
    }

    // # (Lead ID)
    $row[] = $aRow['real_lead_id'];

    // Name (linked) + row-options
    $name = trim(e($aRow['full_name']));
    $nameCol = '<a href="' . admin_url(CCP_MODULE . '/lead/' . $aRow['real_lead_id']) . '">' . $name . '</a>';
    $nameCol .= '<div class="row-options">';
    $nameCol .= '<a href="' . admin_url(CCP_MODULE . '/lead/' . $aRow['real_lead_id']) . '">' . _l('view') . '</a>';
    if (staff_can('edit', CCP_MODULE)) {
        $nameCol .= ' | <a href="' . admin_url(CCP_MODULE . '/manage/' . $aRow['real_lead_id']) . '">' . _l('edit') . '</a>';
    }
    if (staff_can('delete', CCP_MODULE)) {
        $nameCol .= ' | <a href="' . admin_url(CCP_MODULE . '/delete/' . $aRow['real_lead_id']) . '" class="_delete text-danger">' . _l('delete') . '</a>';
    }
    $nameCol .= '</div>';
    $row[] = $nameCol;

    // Phone
    $phone = e($aRow['phonenumber']);
    if (ccp_should_hide_phone_numbers()) {
        $row[] = $phone ? '<span class="text-muted"><i class="fa fa-lock tw-mr-1"></i> ' . ccp_mask_phone($phone) . '</span>' : '-';
    } else {
        $row[] = $phone ? '<a href="tel:' . $phone . '">' . $phone . '</a>' : '-';
    }

    // Email
    $email = e($aRow['email']);
    $row[] = $email ? '<a href="mailto:' . $email . '">' . $email . '</a>' : '-';

    // City
    $row[] = e($aRow['city'] ?: '-');

    // Source name
    $row[] = e(isset($aRow['source_name']) ? $aRow['source_name'] : '-');

    // Campaign name
    $row[] = e(isset($aRow['campaign_name']) && $aRow['campaign_name'] ? $aRow['campaign_name'] : '-');

    // Assigned Agent
    $row[] = !empty($aRow['agent_name']) ? e($aRow['agent_name']) : '-';

    // Pipeline Stage badge
    $stage = $aRow['pipeline_stage'];
    $color = ccp_stage_color($stage);
    $row[] = '<span class="label" style="background:' . e($color) . ';color:#fff;">' . e($stage) . '</span>';

    // Next Call Date
    $row[] = !empty($aRow['next_call_date']) ? _d($aRow['next_call_date']) : '-';

    // Date Created
    $row[] = _dt($aRow['dateadded']);

    $row['DT_RowClass'] = 'has-row-options';
    $output['aaData'][] = $row;
}

echo json_encode($output);
