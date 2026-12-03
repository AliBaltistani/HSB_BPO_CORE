<?php
defined('BASEPATH') or exit('No direct script access allowed');

/**
 * Check if the Call Center Pro module is enabled.
 */
function ccp_is_enabled()
{
    return get_option('ccp_enabled') == '1';
}

/**
 * Check if the current staff has ANY permission on the CCP module.
 * Used for page-level access control. Data-level "own" scoping is
 * handled by the model (assigned=staff_id).
 */
function ccp_staff_has_access()
{
    return staff_can('view', CCP_MODULE)
        || staff_can('create', CCP_MODULE)
        || staff_can('edit', CCP_MODULE)
        || staff_can('delete', CCP_MODULE);
}

// ── Service Type Session Management ─────────────────────────────────────────

/**
 * Get the active service type from session or default.
 * @return string  Energy | Insurance | INPI | Accounting
 */
function ccp_get_active_service_type()
{
    $CI = &get_instance();
    $type = $CI->session->userdata('ccp_service_type');
    if ($type && in_array($type, array_keys(ccp_get_service_types()))) {
        return $type;
    }

    // For non-admin agents, dynamically derive service type from their assigned campaign
    if (function_exists('is_staff_logged_in') && is_staff_logged_in() && !is_admin()) {
        $staff_id = get_staff_user_id();
        $CI->load->model('call_center_pro/Call_center_pro_model');
        $camps = $CI->Call_center_pro_model->get_agent_campaigns($staff_id);
        if (!empty($camps)) {
            $campaign_svc = !empty($camps[0]->service_type) ? $camps[0]->service_type : 'Energy';
            $CI->session->set_userdata('ccp_service_type', $campaign_svc);
            return $campaign_svc;
        }
    }

    return 'Energy';
}

/**
 * Check if lead phone numbers should be hidden from the current staff user.
 * @return bool
 */
function ccp_should_hide_phone_numbers()
{
    if (function_exists('is_admin') && is_admin()) {
        return false;
    }
    return (string) get_option('ccp_hide_phone_numbers') === '1';
}

/**
 * Mask a lead phone number for agent privacy.
 * @param string $phone
 * @return string
 */
function ccp_mask_phone($phone)
{
    if (empty($phone)) {
        return '';
    }
    $trimmed = trim($phone);
    if (strpos($trimmed, '•') !== false) {
        return $trimmed;
    }
    $len = strlen($trimmed);
    if ($len <= 4) {
        return '••••••••';
    }
    return substr($trimmed, 0, 2) . str_repeat('•', max(4, $len - 4)) . substr($trimmed, -2);
}

/**
 * Set the active service type in session.
 */
function ccp_set_active_service_type($type)
{
    $CI = &get_instance();
    $valid = array_keys(ccp_get_service_types());
    if (in_array($type, $valid)) {
        $CI->session->set_userdata('ccp_service_type', $type);
        return true;
    }
    return false;
}

/**
 * Get all available service types.
 */
function ccp_get_service_types()
{
    return [
        'Energy'     => _l('ccp_service_energy'),
        'Insurance'  => _l('ccp_service_insurance'),
        'INPI'       => _l('ccp_service_inpi'),
        'Accounting' => _l('ccp_service_accounting'),
    ];
}

// ── Pipeline Stages ─────────────────────────────────────────────────────────

/**
 * Get pipeline stages dynamically from core leads_status.
 * Filtered by service type.
 */
function ccp_get_pipeline_stages($service_type = null)
{
    $type = $service_type ?: ccp_get_active_service_type();
    $CI = &get_instance();
    $statuses = $CI->db->get(db_prefix() . 'leads_status')->result_array();

    // Build a lookup of existing status names in the DB
    $db_names = array_column($statuses, 'name');

    // Return stages in the hardcoded canonical order, filtered to only those that exist in DB
    $ccp_names = ccp_get_pipeline_stage_names($type);
    $stages = [];
    foreach ($ccp_names as $name) {
        if (in_array($name, $db_names)) {
            $stages[] = $name;
        }
    }

    if (empty($stages)) {
        return [$ccp_names[0]];
    }

    return $stages;
}

/**
 * Get the raw pipeline stage names for a service type (no DB lookup).
 */
function ccp_get_pipeline_stage_names($service_type = null)
{
    $type = $service_type ?: ccp_get_active_service_type();

    switch ($type) {
        case 'Insurance':
            return [
                'New Lead (Insurance)',
                'Contacted (Insurance)',
                'Qualified (Insurance)',
                'Interested (Insurance)',
                'RDV Scheduled (Ins.)',
                'Documents Received',
                'Sent to Partner',
                'Signed',
                'Rejected (Insurance)',
            ];

        case 'INPI':
            return [
                'New Lead (INPI)',
                'Contacted (INPI)',
                'Qualified (INPI)',
                'RDV Scheduled (INPI)',
                'File In Progress',
                'Signed (INPI)',
                'Rejected (INPI)',
            ];

        case 'Accounting':
            return [
                'New Lead (Accounting)',
                'Contacted (Accounting)',
                'Qualified (Accounting)',
                'Proposal Sent',
                'Client Signed',
                'Rejected (Accounting)',
            ];

        default: // Energy
            return [
                'New Lead',
                'Call To Do',
                'Contacted',
                'Client Interested',
                'Client Not Interested',
                'Call Back Needed',
                'Appointment Booked',
                'Closed / Converted',
            ];
    }
}

/**
 * Get the default/first stage for a service type.
 */
function ccp_get_default_stage($service_type = null)
{
    $stages = ccp_get_pipeline_stages($service_type);
    return !empty($stages) ? $stages[0] : 'New Lead';
}

// ── Callable Stages (Agent Queue Filter) ────────────────────────────────────

/**
 * Get only the callable pipeline stages for a service type.
 * These are the stages where the agent can still make calls.
 * Excludes post-RDV, closed, rejected, and terminal stages.
 */
function ccp_get_callable_stages($service_type = null)
{
    $type = $service_type ?: ccp_get_active_service_type();
    switch ($type) {
        case 'Insurance':
            return ['New Lead (Insurance)', 'Contacted (Insurance)', 'Qualified (Insurance)', 'Interested (Insurance)'];
        case 'INPI':
            return ['New Lead (INPI)', 'Contacted (INPI)', 'Qualified (INPI)'];
        case 'Accounting':
            return ['New Lead (Accounting)', 'Contacted (Accounting)', 'Qualified (Accounting)'];
        default: // Energy
            return ['New Lead', 'Call To Do', 'Contacted', 'Call Back Needed', 'Client Interested', 'Appointment Booked'];
    }
}

// ── Call Results (Quick Action Buttons) ─────────────────────────────────────

/**
 * Available call result values — service-type-aware.
 */
function ccp_get_call_results($service_type = null)
{
    $type = $service_type ?: ccp_get_active_service_type();

    switch ($type) {
        case 'Insurance':
            return [
                'No Answer',
                'Callback',
                'Interested',
                'Not Interested',
                'RDV Booked',
            ];

        case 'INPI':
            return [
                'No Answer',
                'Callback',
                'Interested',
                'Not Interested',
                'RDV Booked',
            ];

        case 'Accounting':
            return [
                'No Answer',
                'Callback',
                'Interested',
                'Not Interested',
                'Proposal Requested',
            ];

        default: // Energy — exactly 5 as client requested
            return [
                'No Answer',
                'Callback',
                'Interested',
                'Appointment Booked',
                'Not Interested',
            ];
    }
}

/**
 * Get translated label for a call result.
 */
function ccp_translate_call_result($result)
{
    $map = [
        'No Answer'          => 'ccp_result_no_answer',
        'Callback'           => 'ccp_result_callback',
        'Contacted'          => 'ccp_result_contacted',
        'Interested'         => 'ccp_result_interested',
        'Not Interested'     => 'ccp_result_not_interested',
        'Appointment Booked' => 'ccp_result_appointment',
        'Confirmed'          => 'ccp_result_confirmed',
        'Completed'          => 'ccp_result_completed',
        'Closed'             => 'ccp_result_closed',
        'RDV Booked'         => 'ccp_result_rdv_booked',
        'Proposal Requested' => 'ccp_result_proposal_requested',
    ];

    return isset($map[$result]) ? _l($map[$result]) : $result;
}

/**
 * Map a call result to a pipeline stage for auto-move.
 * Service-type-aware.
 */
function ccp_result_to_stage($result, $service_type = null)
{
    $type   = $service_type ?: ccp_get_active_service_type();
    $stages = ccp_get_pipeline_stages($type);

    switch ($type) {
        case 'Insurance':
            $map = [
                'No Answer'      => 'New Lead (Insurance)',
                'Callback'       => 'Contacted (Insurance)',
                'Interested'     => 'Interested (Insurance)',
                'Not Interested' => 'Rejected (Insurance)',
                'RDV Booked'     => 'RDV Scheduled (Ins.)',
            ];
            break;

        case 'INPI':
            $map = [
                'No Answer'      => 'New Lead (INPI)',
                'Callback'       => 'Contacted (INPI)',
                'Interested'     => 'Qualified (INPI)',
                'Not Interested' => 'Rejected (INPI)',
                'RDV Booked'     => 'RDV Scheduled (INPI)',
            ];
            break;

        case 'Accounting':
            $map = [
                'No Answer'           => 'New Lead (Accounting)',
                'Callback'            => 'Contacted (Accounting)',
                'Interested'          => 'Qualified (Accounting)',
                'Not Interested'      => 'Rejected (Accounting)',
                'Proposal Requested'  => 'Proposal Sent',
            ];
            break;

        default: // Energy
            $map = [
                'No Answer'          => 'Call To Do',
                'Callback'           => 'Call Back Needed',
                'Interested'         => 'Client Interested',
                'Appointment Booked' => 'Appointment Booked',
                'Not Interested'     => 'Client Not Interested',
            ];
            break;
    }

    $target = isset($map[$result]) ? $map[$result] : null;
    return ($target && in_array($target, $stages)) ? $target : $target;
}

/**
 * Bootstrap CSS label class for a call result badge.
 */
function ccp_result_label_class($result)
{
    $map = [
        'No Answer'          => 'label-default',
        'Callback'           => 'label-warning',
        'Contacted'          => 'label-success',
        'Interested'         => 'label-info',
        'Not Interested'     => 'label-danger',
        'Appointment Booked' => 'label-primary',
        'Confirmed'          => 'label-success',
        'Completed'          => 'label-success',
        'Closed'             => 'label-default',
        'RDV Booked'         => 'label-primary',
        'Proposal Requested' => 'label-primary',
    ];

    return isset($map[$result]) ? $map[$result] : 'label-default';
}

/**
 * Get the hex color for a pipeline stage dynamically from core leads_status.
 */
function ccp_stage_color($stage)
{
    $CI = &get_instance();
    $status = $CI->db->select('color')->where('name', $stage)->get(db_prefix() . 'leads_status')->row();
    if ($status && !empty($status->color)) {
        return $status->color;
    }
    return '#757575';
}

// ── Teams & Intervention Types (service-type-aware) ─────────────────────────

/**
 * Teams available for RDV scheduling.
 */
function ccp_get_teams($service_type = null)
{
    $type = $service_type ?: ccp_get_active_service_type();

    switch ($type) {
        case 'Insurance':
            return [
                'Insurance Partner'   => _l('ccp_team_insurance_partner'),
                'Internal Agent'      => _l('ccp_team_internal_agent'),
                'Broker'              => _l('ccp_team_broker'),
            ];

        case 'INPI':
            return [
                'Legal Advisor'  => _l('ccp_team_legal_advisor'),
                'INPI Agent'     => _l('ccp_team_inpi_agent'),
                'Internal Agent' => _l('ccp_team_internal_agent'),
            ];

        case 'Accounting':
            return [
                'Accountant'     => _l('ccp_team_accountant'),
                'Tax Advisor'    => _l('ccp_team_tax_advisor'),
                'Internal Agent' => _l('ccp_team_internal_agent'),
            ];

        default: // Energy
            return [
                'MPR Confirmator' => _l('ccp_team_confirmateur'),
                'Commercial'      => _l('ccp_team_commercial'),
                'Technical'       => _l('ccp_team_technique'),
            ];
    }
}

/**
 * Intervention types for RDV scheduling.
 */
function ccp_get_intervention_types($service_type = null)
{
    $type = $service_type ?: ccp_get_active_service_type();

    switch ($type) {
        case 'Insurance':
            return [
                'Consultation'    => _l('ccp_intervention_consultation'),
                'Quote Review'    => _l('ccp_intervention_quote_review'),
                'Document Pickup' => _l('ccp_intervention_document_pickup'),
                'Signing'         => _l('ccp_intervention_signing'),
                'Other'           => _l('ccp_intervention_other'),
            ];

        case 'INPI':
            return [
                'Consultation'    => _l('ccp_intervention_consultation'),
                'File Review'     => _l('ccp_intervention_file_review'),
                'Document Pickup' => _l('ccp_intervention_document_pickup'),
                'Signing'         => _l('ccp_intervention_signing'),
                'Other'           => _l('ccp_intervention_other'),
            ];

        case 'Accounting':
            return [
                'Consultation'    => _l('ccp_intervention_consultation'),
                'Tax Review'      => _l('ccp_intervention_tax_review'),
                'Document Pickup' => _l('ccp_intervention_document_pickup'),
                'Signing'         => _l('ccp_intervention_signing'),
                'Other'           => _l('ccp_intervention_other'),
            ];

        default: // Energy
            return [
                'Pre-Visit'           => _l('ccp_intervention_pre_visit'),
                'Energy Study'        => _l('ccp_intervention_energy_study'),
                'Installation'        => _l('ccp_intervention_installation'),
                'After-Sales Service' => _l('ccp_intervention_sav'),
                'Other'               => _l('ccp_intervention_other'),
            ];
    }
}

// ── Energy-Specific Dropdowns ───────────────────────────────────────────────

/**
 * Project types for lead qualification (Energy).
 */
function ccp_get_project_types()
{
    return [
        'PAC'        => _l('ccp_project_pac'),
        'Renovation' => _l('ccp_project_renovation'),
        'Other'      => _l('ccp_project_other'),
    ];
}

/**
 * Housing types for lead qualification (Energy).
 */
function ccp_get_housing_types()
{
    return [
        'House'     => _l('ccp_housing_house'),
        'Apartment' => _l('ccp_housing_apartment'),
    ];
}

/**
 * Categories for lead classification.
 */
function ccp_get_categories()
{
    return [
        'BtoC' => _l('ccp_category_btoc'),
        'BtoB' => _l('ccp_category_btob'),
    ];
}

// ── Insurance-Specific Dropdowns ────────────────────────────────────────────

/**
 * Insurance types dropdown.
 */
function ccp_get_insurance_types()
{
    return [
        'Health / Mutual'  => _l('ccp_insurance_health'),
        'Life / Prevoyance' => _l('ccp_insurance_life'),
        'Auto'             => _l('ccp_insurance_auto'),
        'Home'             => _l('ccp_insurance_home'),
        'Professional'     => _l('ccp_insurance_professional'),
    ];
}

/**
 * Client types dropdown (Insurance).
 */
function ccp_get_client_types()
{
    return [
        'Individual' => _l('ccp_client_individual'),
        'Business'   => _l('ccp_client_business'),
    ];
}

/**
 * Interest levels dropdown (Insurance).
 */
function ccp_get_interest_levels()
{
    return [
        'Interested'     => _l('ccp_result_interested'),
        'Not Interested' => _l('ccp_result_not_interested'),
    ];
}

/**
 * Priority levels dropdown (Insurance).
 */
function ccp_get_priority_levels()
{
    return [
        'Low'    => _l('ccp_priority_low'),
        'Medium' => _l('ccp_priority_medium'),
        'High'   => _l('ccp_priority_high'),
    ];
}

// ── INPI-Specific Dropdowns ─────────────────────────────────────────────────

/**
 * INPI types for lead qualification.
 */
function ccp_get_inpi_types()
{
    return [
        'Trademark'   => _l('ccp_inpi_trademark'),
        'Patent'      => _l('ccp_inpi_patent'),
        'Company Reg' => _l('ccp_inpi_company_reg'),
        'Other'       => _l('ccp_inpi_other'),
    ];
}

// ── Accounting-Specific Dropdowns ───────────────────────────────────────────

/**
 * Accounting types for lead qualification.
 */
function ccp_get_accounting_types()
{
    return [
        'Tax Filing'  => _l('ccp_acct_tax'),
        'Payroll'     => _l('ccp_acct_payroll'),
        'Audit'       => _l('ccp_acct_audit'),
        'Advisory'    => _l('ccp_acct_advisory'),
        'Other'       => _l('ccp_acct_other'),
    ];
}

// ── Result Icons ────────────────────────────────────────────────────────────

/**
 * Get Font Awesome icon class for a call result.
 */
function ccp_get_result_icon($result)
{
    $map = [
        'No Answer'          => 'fa-phone-slash',
        'Callback'           => 'fa-clock-o',
        'Contacted'          => 'fa-check',
        'Interested'         => 'fa-thumbs-up',
        'Not Interested'     => 'fa-thumbs-down',
        'Appointment Booked' => 'fa-calendar-check-o',
        'Confirmed'          => 'fa-check-circle',
        'Completed'          => 'fa-flag-checkered',
        'Closed'             => 'fa-lock',
        'RDV Booked'         => 'fa-calendar-check-o',
        'Proposal Requested' => 'fa-file-text-o',
    ];

    return isset($map[$result]) ? $map[$result] : 'fa-bolt';
}

// ── Terminal & Post-RDV Stage Control ───────────────────────────────────────

/**
 * Get terminal (closed/rejected) stages for a service type.
 * Leads in these stages cannot receive further actions.
 */
function ccp_get_terminal_stages($service_type = null)
{
    $type = $service_type ?: ccp_get_active_service_type();

    switch ($type) {
        case 'Insurance':
            return ['Rejected (Insurance)', 'Signed'];
        case 'INPI':
            return ['Rejected (INPI)', 'Signed (INPI)'];
        case 'Accounting':
            return ['Rejected (Accounting)', 'Client Signed'];
        default:
            return ['Client Not Interested', 'Closed / Converted'];
    }
}

/**
 * Get post-RDV stages for a service type.
 * Leads in these stages cannot have new RDVs scheduled, but can still receive calls.
 */
function ccp_get_post_rdv_stages($service_type = null)
{
    $type = $service_type ?: ccp_get_active_service_type();

    switch ($type) {
        case 'Insurance':
            return ['RDV Scheduled (Ins.)', 'Documents Received', 'Sent to Partner', 'Signed'];
        case 'INPI':
            return ['RDV Scheduled (INPI)', 'File In Progress', 'Signed (INPI)'];
        case 'Accounting':
            return ['Proposal Sent', 'Client Signed'];
        default:
            return ['Appointment Booked', 'Closed / Converted'];
    }
}

// ── JS Config Builder ───────────────────────────────────────────────────────

/**
 * Build a comprehensive config array for all service types.
 * This is passed to JS as JSON so the frontend never hardcodes anything.
 */
function ccp_build_js_config()
{
    $types = array_keys(ccp_get_service_types());
    $config = [];

    foreach ($types as $svc) {
        $results = ccp_get_call_results($svc);
        $result_items = [];
        foreach ($results as $r) {
            $result_items[] = [
                'value' => $r,
                'label' => ccp_translate_call_result($r),
                'icon'  => ccp_get_result_icon($r),
                'cls'   => str_replace('label-', 'btn-', ccp_result_label_class($r)),
            ];
        }

        $stages = ccp_get_pipeline_stage_names($svc);

        $teams = ccp_get_teams($svc);
        $teams_arr = [];
        foreach ($teams as $key => $label) {
            $teams_arr[] = ['value' => $key, 'label' => $label];
        }

        $interventions = ccp_get_intervention_types($svc);
        $int_arr = [];
        foreach ($interventions as $key => $label) {
            $int_arr[] = ['value' => $key, 'label' => $label];
        }

        $config[$svc] = [
            'results'        => $result_items,
            'stages'         => $stages,
            'terminalStages' => ccp_get_terminal_stages($svc),
            'postRdvStages'  => ccp_get_post_rdv_stages($svc),
            'teams'          => $teams_arr,
            'interventions'  => $int_arr,
        ];
    }

    return $config;
}

/**
 * Safely parse any date/datetime string into SQL format (Y-m-d or Y-m-d H:i:s).
 * Prevents "Call to a member function format() on false" fatal errors from core to_sql_date().
 *
 * @param mixed $date
 * @param bool $datetime
 * @return string|null
 */
function ccp_to_sql_date($date, $datetime = false)
{
    if ($date === null || $date === '' || !is_string($date)) {
        return null;
    }

    $date = trim($date);
    if ($date === '') {
        return null;
    }

    // 1. If date-only requested (Y-m-d)
    if (!$datetime) {
        // Strip any time portion if present
        if (strpos($date, ' ') !== false) {
            $parts = explode(' ', $date);
            $date = $parts[0];
        }

        // Already standard SQL date format (YYYY-MM-DD)
        if (preg_match('/^(\d{4})-(\d{1,2})-(\d{1,2})$/', $date, $m)) {
            return sprintf('%04d-%02d-%02d', $m[1], $m[2], $m[3]);
        }

        // Try standard format patterns strictly
        $formats = ['Y-m-d', 'd/m/Y', 'd-m-Y', 'Y/m/d', 'm/d/Y', 'd.m.Y', 'Y.m.d'];
        if (function_exists('get_current_date_format')) {
            $perfex_fmt = get_current_date_format(true);
            if (!empty($perfex_fmt)) {
                array_unshift($formats, $perfex_fmt);
            }
        }

        foreach ($formats as $fmt) {
            $dt = DateTime::createFromFormat('!' . $fmt, $date);
            $err = DateTime::getLastErrors();
            if ($dt !== false && empty($err['warning_count']) && empty($err['error_count'])) {
                return $dt->format('Y-m-d');
            }
        }

        // Fallback: strtotime
        $timestamp = strtotime($date);
        if ($timestamp !== false && $timestamp > 0) {
            return date('Y-m-d', $timestamp);
        }

        return null;
    }

    // 2. If datetime requested (Y-m-d H:i:s)
    if (preg_match('/^(\d{4})-(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{1,2})(:(\d{1,2}))?$/', $date, $m)) {
        $sec = isset($m[7]) && $m[7] !== '' ? $m[7] : '00';
        return sprintf('%04d-%02d-%02d %02d:%02d:%02d', $m[1], $m[2], $m[3], $m[4], $m[5], $sec);
    }

    $dt_formats = [
        'Y-m-d H:i:s', 'Y-m-d H:i',
        'd/m/Y H:i:s', 'd/m/Y H:i',
        'd-m-Y H:i:s', 'd-m-Y H:i',
        'Y/m/d H:i:s', 'Y/m/d H:i',
        'm/d/Y H:i:s', 'm/d/Y H:i',
    ];

    if (function_exists('get_current_date_format')) {
        $perfex_fmt = get_current_date_format(true);
        if (!empty($perfex_fmt)) {
            array_unshift($dt_formats, $perfex_fmt . ' H:i:s', $perfex_fmt . ' H:i', $perfex_fmt . ' g:i A');
        }
    }

    foreach ($dt_formats as $fmt) {
        $dt = DateTime::createFromFormat('!' . $fmt, $date);
        $err = DateTime::getLastErrors();
        if ($dt !== false && empty($err['warning_count']) && empty($err['error_count'])) {
            return $dt->format('Y-m-d H:i:s');
        }
    }

    // If date has no time, parse date portion and append 00:00:00
    $date_only = ccp_to_sql_date($date, false);
    if (!empty($date_only)) {
        return $date_only . ' 00:00:00';
    }

    $timestamp = strtotime($date);
    if ($timestamp !== false && $timestamp > 0) {
        return date('Y-m-d H:i:s', $timestamp);
    }

    return null;
}

