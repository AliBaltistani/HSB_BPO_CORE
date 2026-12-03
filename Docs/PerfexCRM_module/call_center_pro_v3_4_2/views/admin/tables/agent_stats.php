<?php
defined('BASEPATH') or exit('No direct script access allowed');

/**
 * Agent Stats — DataTable server-side processing file.
 *
 * Called via: $this->load->view('call_center_pro/admin/tables/agent_stats')
 * Same pattern as cc_leads.php in this module.
 */

$CI = &get_instance();
$CI->load->model('call_center_pro/Call_center_pro_model');

$period       = $CI->input->post('period') ?: 'today';
$from_date    = $CI->input->post('from_date');
$to_date      = $CI->input->post('to_date');
$staff_id     = $CI->input->post('staff_id') ? intval($CI->input->post('staff_id')) : null;
$service_type   = $CI->input->post('service_type') ?: ccp_get_active_service_type();
$insurance_type = $CI->input->post('insurance_type') ?: '';
$campaign_id    = $CI->input->post('campaign_id') ? intval($CI->input->post('campaign_id')) : null;

// Non-admin cannot request other agent's data
if (!is_admin() && $staff_id !== null && $staff_id != get_staff_user_id()) {
    $staff_id = get_staff_user_id();
}
// For non-admin, always scope to own ID
if (!is_admin()) {
    $staff_id = get_staff_user_id();
}

$agents = $CI->Call_center_pro_model->get_agent_stats($period, $staff_id, $from_date, $to_date, $service_type, $insurance_type, $campaign_id);

$output = [
    'draw'            => intval($CI->input->post('draw')),
    'recordsTotal'    => count($agents),
    'recordsFiltered' => count($agents),
    'aaData'          => [],
];

foreach ($agents as $agent) {
    $row = [];
    $row[] = is_admin() ? htmlspecialchars($agent['staff_name']) : _l('ccp_my_stats');
    $row[] = $agent['calls'];
    $row[] = $agent['contacts'];
    $row[] = $agent['interested'];
    $row[] = $agent['rdv_booked'];
    $row[] = $agent['conversion'] . '%';

    $row['DT_RowClass'] = 'has-row-options';
    $output['aaData'][] = $row;
}

echo json_encode($output);
