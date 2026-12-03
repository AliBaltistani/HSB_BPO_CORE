<?php
defined('BASEPATH') or exit('No direct script access allowed');

class Call_center_pro extends AdminController
{
    public function __construct()
    {
        parent::__construct();
        $this->load->model('call_center_pro/Call_center_pro_model');
        $this->load->helper('call_center_pro/call_center_pro');
    }

    // ── MAIN PIPELINE PAGE ──────────────────────────────────────────────────
    public function index()
    {
        if (!ccp_is_enabled()) {
            set_alert('warning', _l('ccp_module_disabled'));
            redirect(admin_url());
        }

        if (!is_admin() && !ccp_staff_has_access()) {
            access_denied(CCP_MODULE);
        }

        $this->load->model('leads_model');

        $data['title'] = _l('ccp_pipeline');
        $data['statuses'] = $this->leads_model->get_status();
        $data['base_currency'] = get_base_currency();
        $data['summary'] = get_leads_summary();
        $data['sources'] = $this->leads_model->get_source();
        $data['staff'] = $this->Call_center_pro_model->get_staff_members();

        // Service type context
        $data['service_type'] = ccp_get_active_service_type();
        $data['service_types'] = ccp_get_service_types();

        // Campaign system
        $data['campaigns'] = $this->Call_center_pro_model->get_campaigns(ccp_get_active_service_type());
        $data['stages'] = ccp_get_pipeline_stages();

        $data['switch_kanban'] = true;
        if ($this->session->userdata('ccp_kanban_view') == 'true') {
            $data['switch_kanban'] = false;
            $data['bodyclass'] = 'kan-ban-body';
        }
        $data['isKanBan'] = $this->session->has_userdata('ccp_kanban_view') &&
            $this->session->userdata('ccp_kanban_view') == 'true';

        $this->load->view('call_center_pro/admin/index', $data);
    }

    // ── SWITCH KANBAN / TABLE ───────────────────────────────────────────────
    public function switch_kanban($set = 0)
    {
        $set = ($set == 1) ? 'true' : 'false';
        $this->session->set_userdata(['ccp_kanban_view' => $set]);
        redirect(admin_url(CCP_MODULE));
    }

    // ── AJAX: SWITCH SERVICE TYPE ───────────────────────────────────────────
    public function switch_service_type()
    {
        if ($this->input->is_ajax_request() && is_staff_logged_in()) {
            $type = $this->input->post('service_type');
            $ok = ccp_set_active_service_type($type);
            $this->session->unset_userdata('ccp_active_campaign_id');
            echo json_encode(['success' => $ok, 'service_type' => ccp_get_active_service_type()]);
        } else {
            // Non-AJAX fallback (direct URL)
            $type = $this->uri->segment(4);
            if ($type) {
                ccp_set_active_service_type($type);
                $this->session->unset_userdata('ccp_active_campaign_id');
            }
            redirect(admin_url(CCP_MODULE));
        }
    }

    // ── KANBAN AJAX ─────────────────────────────────────────────────────────
    public function kanban()
    {
        if (!is_staff_logged_in()) {
            ajax_access_denied();
        }
        $this->load->model('leads_model');
        $all_statuses = $this->leads_model->get_status();

        $ccp_names = ccp_get_pipeline_stages();

        $status_lookup = [];
        foreach ($all_statuses as $status) {
            $status_lookup[$status['name']] = $status;
        }

        $data['statuses'] = [];
        foreach ($ccp_names as $name) {
            if (isset($status_lookup[$name])) {
                $data['statuses'][] = $status_lookup[$name];
            }
        }

        $data['base_currency'] = get_base_currency();
        $data['summary'] = get_leads_summary();

        echo $this->load->view('call_center_pro/admin/kan-ban', $data, true);
    }

    // ── KANBAN LOAD MORE ─────────────────────────────────────────────────
    public function kanban_load_more()
    {
        if (!is_staff_logged_in()) {
            ajax_access_denied();
        }

        $status = $this->input->get('status');
        $page = $this->input->get('page');

        $this->db->where('id', $status);
        $status = $this->db->get(db_prefix() . 'leads_status')->row_array();

        $leads = (new \app\services\leads\LeadsKanban($status['id']))
            ->search($this->input->get('search'))
            ->sortBy(
                $this->input->get('sort_by'),
                $this->input->get('sort')
            )
            ->page($page)->get();

        foreach ($leads as $lead) {
            $this->load->view('call_center_pro/admin/_kan_ban_card', [
                'lead' => $lead,
                'status' => $status,
                'base_currency' => get_base_currency(),
            ]);
        }
    }

    // ── TABLE AJAX ──────────────────────────────────────────────────────────
    public function table()
    {
        if (!is_staff_logged_in()) {
            ajax_access_denied();
        }
        $this->load->view('call_center_pro/admin/tables/cc_leads');
    }

    // ── ADD / EDIT LEAD ─────────────────────────────────────────────────────
    public function manage($lead_id = '')
    {
        if ($this->input->post()) {
            $svc = $this->input->post('service_type', true) ?: ccp_get_active_service_type();

            $post_data = [
                'first_name' => $this->input->post('first_name', true),
                'last_name' => $this->input->post('last_name', true),
                'phone' => $this->input->post('phone', true),
                'email' => $this->input->post('email', true),
                'city' => $this->input->post('city', true),
                'source' => $this->input->post('source'),
                'assigned' => $this->input->post('assigned'),
                'pipeline_stage' => $this->input->post('pipeline_stage'),
                'next_call_date' => (trim($this->input->post('next_call_date') ?? '') != '')
                    ? (ccp_to_sql_date($this->input->post('next_call_date'), true) ?: null)
                    : null,
                'agent_comment' => $this->input->post('agent_comment', true),
                'service_type' => $svc,
                'callback_datetime' => (trim($this->input->post('callback_datetime') ?? '') != '')
                    ? (ccp_to_sql_date($this->input->post('callback_datetime'), true) ?: null)
                    : null,
                'campaign_id' => $this->input->post('campaign_id') ? intval($this->input->post('campaign_id')) : null,
            ];

            // Energy-specific fields
            if ($svc === 'Energy') {
                $post_data['project_type'] = $this->input->post('project_type', true);
                $post_data['housing_type'] = $this->input->post('housing_type', true);
                $post_data['surface'] = $this->input->post('surface', true);
                $post_data['category'] = $this->input->post('category', true) ?: 'BtoC';
            }

            // Insurance-specific fields
            if ($svc === 'Insurance') {
                $post_data['insurance_type'] = $this->input->post('insurance_type', true);
                $post_data['client_type'] = $this->input->post('client_type', true);
                $post_data['age'] = $this->input->post('age', true);
                $post_data['profession'] = $this->input->post('profession', true);
                $post_data['current_insurance'] = $this->input->post('current_insurance', true);
                $post_data['contract_expiry_date'] = (trim($this->input->post('contract_expiry_date') ?? '') != '')
                    ? (ccp_to_sql_date($this->input->post('contract_expiry_date')) ?: null)
                    : null;
                $post_data['interest_level'] = $this->input->post('interest_level', true);
                $post_data['priority'] = $this->input->post('priority', true);
            }

            // INPI-specific fields
            if ($svc === 'INPI') {
                $post_data['inpi_type'] = $this->input->post('inpi_type', true);
                $post_data['company_name'] = $this->input->post('company_name', true);
            }

            // Accounting-specific fields
            if ($svc === 'Accounting') {
                $post_data['accounting_type'] = $this->input->post('accounting_type', true);
                $post_data['company_name'] = $this->input->post('company_name', true);
                $post_data['annual_revenue'] = $this->input->post('annual_revenue', true);
            }

            // ── Mandatory agent assignment ──────────────────────────────
            if (empty($post_data['assigned'])) {
                set_alert('warning', _l('ccp_agent_required'));
                redirect(admin_url(CCP_MODULE . '/manage' . ($lead_id ? '/' . $lead_id : '')));
            }

            // ── Mandatory project type (Energy only) ────────────────────
            if ($svc === 'Energy' && empty($post_data['project_type'])) {
                set_alert('warning', _l('ccp_project_type_required'));
                redirect(admin_url(CCP_MODULE . '/manage' . ($lead_id ? '/' . $lead_id : '')));
            }

            // ── Duplicate validation ────────────────────────────────────
            $dup_error = $this->_check_lead_duplicates($post_data, $lead_id);
            if ($dup_error) {
                set_alert('warning', $dup_error);
                redirect(admin_url(CCP_MODULE . '/manage' . ($lead_id ? '/' . $lead_id : '')));
            }

            if ($lead_id == '') {
                if (!staff_can('create', CCP_MODULE)) {
                    access_denied(CCP_MODULE);
                }
                $new_id = $this->Call_center_pro_model->add_lead($post_data);
                if ($new_id) {
                    set_alert('success', _l('added_successfully', _l('ccp_lead')));
                    redirect(admin_url(CCP_MODULE . '/lead/' . $new_id));
                }
                set_alert('danger', _l('ccp_add_failed'));
                redirect(admin_url(CCP_MODULE . '/manage'));
            } else {
                if (!staff_can('edit', CCP_MODULE)) {
                    access_denied(CCP_MODULE);
                }
                $success = $this->Call_center_pro_model->update_lead($post_data, $lead_id);
                if ($success) {
                    set_alert('success', _l('updated_successfully', _l('ccp_lead')));
                }
                redirect(admin_url(CCP_MODULE . '/lead/' . $lead_id));
            }
        }

        if ($lead_id !== '') {
            if (!is_admin() && !ccp_staff_has_access()) {
                access_denied(CCP_MODULE);
            }
            $data['lead'] = $this->Call_center_pro_model->get_lead($lead_id);
            if (!$data['lead']) {
                show_404();
            }
            // Staff with global view can see any lead; others only their own
            if (!is_admin() && !staff_can('view', CCP_MODULE) && $data['lead']->assigned != get_staff_user_id()) {
                access_denied(CCP_MODULE);
            }
            $data['title'] = _l('ccp_edit_lead');
            // Use lead's own service type for editing
            $svc = $data['lead']->service_type ?: 'Energy';
        } else {
            if (!is_admin() && !staff_can('create', CCP_MODULE)) {
                access_denied(CCP_MODULE);
            }
            $data['title'] = _l('ccp_add_lead');
            $svc = ccp_get_active_service_type();
        }

        $data['sources'] = $this->Call_center_pro_model->get_lead_sources();
        $data['staff'] = $this->Call_center_pro_model->get_staff_members();
        $data['stages'] = ccp_get_pipeline_stages($svc);
        $data['service_type'] = $svc;
        $data['service_types'] = ccp_get_service_types();
        $data['campaigns'] = $this->Call_center_pro_model->get_campaigns();

        $this->load->view('call_center_pro/admin/manage_lead', $data);
    }

    // ── LEAD DETAIL ─────────────────────────────────────────────────────────
    public function lead($lead_id)
    {
        if (!is_admin() && !ccp_staff_has_access()) {
            access_denied(CCP_MODULE);
        }

        $data['lead'] = $this->Call_center_pro_model->get_lead($lead_id);
        if (!$data['lead']) {
            show_404();
        }

        // Non-admin without global view can only see their own assigned leads
        if (!is_admin() && !staff_can('view', CCP_MODULE) && $data['lead']->assigned != get_staff_user_id()) {
            access_denied(CCP_MODULE);
        }

        // Use the lead's own service type, not the session service type
        $lead_svc = $data['lead']->service_type ?: ccp_get_active_service_type();

        $data['title'] = _l('ccp_lead_detail');
        $data['call_logs'] = $this->Call_center_pro_model->get_call_logs($lead_id);
        $data['pbx_logs'] = $this->Call_center_pro_model->get_pbx_logs_for_lead($lead_id);
        $data['rdv_list'] = $this->Call_center_pro_model->get_lead_rdv($lead_id);
        $data['results'] = ccp_get_call_results($lead_svc);
        $data['sources'] = $this->Call_center_pro_model->get_lead_sources();
        $data['staff'] = $this->Call_center_pro_model->get_staff_members();
        $data['stages'] = ccp_get_pipeline_stages($lead_svc);
        $data['teams'] = ccp_get_teams($lead_svc);
        $data['intervention_types'] = ccp_get_intervention_types($lead_svc);

        $this->load->view('call_center_pro/admin/lead_detail', $data);
    }

    // ── DELETE LEAD ─────────────────────────────────────────────────────────
    public function delete($lead_id)
    {
        if (!staff_can('delete', CCP_MODULE)) {
            access_denied(CCP_MODULE);
        }
        if (!$lead_id) {
            redirect(admin_url(CCP_MODULE));
        }

        $success = $this->Call_center_pro_model->delete_lead($lead_id);
        if ($success) {
            set_alert('success', _l('deleted', _l('ccp_lead')));
        } else {
            set_alert('warning', _l('problem_deleting', _l('ccp_lead')));
        }
        redirect(admin_url(CCP_MODULE));
    }

    // ── IMPORT LEADS (dedicated CCP import) ─────────────────────────────────
    public function import()
    {
        if (!is_admin() && get_option('allow_non_admin_members_to_import_leads') != '1') {
            access_denied('Leads Import');
        }

        $this->load->library('call_center_pro/import_ccp_leads', [], 'import');

        if ($this->input->post('download_sample') === 'true') {
            $this->import->downloadSample();
        }

        if (
            $this->input->post()
            && isset($_FILES['file_csv']['name']) && $_FILES['file_csv']['name'] != ''
        ) {
            $this->import->setSimulation($this->input->post('simulate'))
                ->setTemporaryFileLocation($_FILES['file_csv']['tmp_name'])
                ->setFilename($_FILES['file_csv']['name'])
                ->perform();

            $data['total_rows_post'] = $this->import->totalRows();

            if (!$this->import->isSimulation()) {
                set_alert('success', _l('import_total_imported', $this->import->totalImported()));
            }
        }

        $data['sources'] = $this->Call_center_pro_model->get_lead_sources();
        $data['members'] = $this->Call_center_pro_model->get_staff_members();
        $data['stages'] = ccp_get_pipeline_stages();
        $data['campaigns'] = $this->Call_center_pro_model->get_campaigns();

        $data['title'] = _l('ccp_import_leads');
        $this->load->view('call_center_pro/admin/import', $data);
    }

    // ── AJAX: VALIDATE UNIQUE FIELD ─────────────────────────────────────────
    public function validate_unique_field()
    {
        if ($this->input->post()) {
            $lead_id = $this->input->post('lead_id');
            $field = $this->input->post('field');
            $value = $this->input->post($field);

            if (empty($value)) {
                echo json_encode(true);
                return;
            }

            if ($lead_id != '') {
                $this->db->select($field);
                $this->db->where('id', $lead_id);
                $row = $this->db->get(db_prefix() . 'leads')->row();
                if ($row && $row->{$field} == $value) {
                    echo json_encode(true);
                    return;
                }
            }

            echo total_rows(db_prefix() . 'leads', [$field => $value]) > 0 ? 'false' : 'true';
        }
    }

    // ── PRIVATE: CHECK DUPLICATES ───────────────────────────────────────────
    private function _check_lead_duplicates($data, $lead_id = '')
    {
        $phone = isset($data['phone']) ? trim($data['phone']) : '';
        $email = isset($data['email']) ? trim($data['email']) : '';

        if ($phone != '') {
            $this->db->where('phonenumber', $phone);
            if ($lead_id != '') {
                $this->db->where('id !=', $lead_id);
            }
            if ($this->db->count_all_results(db_prefix() . 'leads') > 0) {
                return _l('ccp_duplicate_phone');
            }
        }

        if ($email != '') {
            $this->db->where('email', $email);
            if ($lead_id != '') {
                $this->db->where('id !=', $lead_id);
            }
            if ($this->db->count_all_results(db_prefix() . 'leads') > 0) {
                return _l('ccp_duplicate_email');
            }
        }

        return false;
    }

    // ── AJAX: UPDATE PIPELINE STAGE (Kanban drag-and-drop) ──────────────────
    public function update_stage()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false]);
            return;
        }

        $lead_id = intval($this->input->post('lead_id'));
        $new_stage = $this->input->post('new_stage');

        $success = $this->Call_center_pro_model->update_pipeline_stage($lead_id, $new_stage);
        if ($success) {
            $this->Call_center_pro_model->log_lead_activity(
                $lead_id,
                sprintf(_l('ccp_activity_stage_changed'), $new_stage)
            );
        }
        echo json_encode(['success' => $success]);
    }

    // ── AJAX: MANUAL PIPELINE STAGE CHANGE (Agent View) ─────────────────────
    public function change_stage()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        $lead_id = intval($this->input->post('lead_id'));
        $new_stage = $this->input->post('new_stage', true);

        if (!$lead_id || empty($new_stage)) {
            echo json_encode(['success' => false, 'error' => _l('ccp_missing_params')]);
            return;
        }

        // Get lead to validate ownership and service type
        $lead = $this->Call_center_pro_model->get_lead($lead_id);
        if (!$lead) {
            echo json_encode(['success' => false, 'error' => _l('ccp_lead_not_found')]);
            return;
        }

        // Non-admin agents can only change their own leads
        if (!is_admin() && $lead->assigned != get_staff_user_id()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        // Validate new_stage against lead's own service type
        $svc = $lead->service_type ?: ccp_get_active_service_type();
        $valid_stages = ccp_get_pipeline_stages($svc);
        if (!in_array($new_stage, $valid_stages)) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_invalid_stage')]);
            return;
        }

        $success = $this->Call_center_pro_model->update_pipeline_stage($lead_id, $new_stage);
        echo json_encode([
            'success' => $success,
            'stage' => $new_stage,
            'color' => ccp_stage_color($new_stage),
        ]);
    }

    // ── AJAX: LOG A CALL ────────────────────────────────────────────────────
    public function log_call()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        // Parse next_call_date — safely parse any date format
        $raw_ncd = trim($this->input->post('next_call_date') ?? '');
        $parsed_ncd = ($raw_ncd !== '') ? ccp_to_sql_date($raw_ncd) : null;

        $call_result = $this->input->post('call_result');

        // If result is 'Callback' but no next_call_date was provided, default to tomorrow
        if ($call_result === 'Callback' && empty($parsed_ncd)) {
            $parsed_ncd = date('Y-m-d', strtotime('+1 day'));
        }

        $call_data = [
            'lead_id' => intval($this->input->post('lead_id')),
            'call_date' => $this->input->post('call_date')
                ? (ccp_to_sql_date($this->input->post('call_date'), true) ?: date('Y-m-d H:i:s'))
                : date('Y-m-d H:i:s'),
            'call_result' => $call_result,
            'agent_note' => $this->input->post('agent_note', true),
            'next_call_date' => $parsed_ncd,
            'is_auto_cdr' => $this->input->post('is_auto_cdr') === 'true'
        ];

        // Validate result — check against lead's service type
        $lead_check = $this->Call_center_pro_model->get_lead($call_data['lead_id']);
        $svc = ($lead_check && !empty($lead_check->service_type)) ? $lead_check->service_type : ccp_get_active_service_type();
        $valid_results = ccp_get_call_results($svc);
        if (!in_array($call_data['call_result'], $valid_results)) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_invalid_result')]);
            return;
        }

        $insert_id = $this->Call_center_pro_model->add_call_log($call_data);
        if ($insert_id) {
            // Get updated lead stage for frontend
            $lead = $this->Call_center_pro_model->get_lead($call_data['lead_id']);
            echo json_encode([
                'success' => true,
                'message' => _l('ccp_call_logged'),
                'stage' => $lead ? $lead->pipeline_stage : '',
            ]);
        } else {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_log_failed')]);
        }
    }

    // ── AGENT CALLING VIEW ──────────────────────────────────────────────────
    public function agent_view()
    {
        if (!ccp_is_enabled()) {
            set_alert('warning', _l('ccp_module_disabled'));
            redirect(admin_url());
        }

        if (!is_admin() && !ccp_staff_has_access()) {
            access_denied(CCP_MODULE);
        }

        $staff_id = get_staff_user_id();
        $svc = ccp_get_active_service_type();

        $agent_campaigns = is_admin()
            ? $this->Call_center_pro_model->get_campaigns()
            : $this->Call_center_pro_model->get_agent_campaigns($staff_id);

        // Filter campaigns for the active service type
        $filtered_campaigns = [];
        if (!empty($agent_campaigns)) {
            foreach ($agent_campaigns as $camp) {
                if (empty($camp->service_type) || $camp->service_type === $svc) {
                    $filtered_campaigns[] = $camp;
                }
            }
        }
        if (empty($filtered_campaigns)) {
            $filtered_campaigns = $agent_campaigns;
        }

        // Check if an explicit campaign was requested via GET or session
        $camp_get = $this->input->get('campaign_id');
        if ($camp_get !== null) {
            if ($camp_get === '' || $camp_get === 'all') {
                $active_campaign_id = null;
                $this->session->unset_userdata('ccp_active_campaign_id');
            } else {
                $active_campaign_id = intval($camp_get);
                $this->session->set_userdata('ccp_active_campaign_id', $active_campaign_id);
            }
        } else {
            $active_campaign_id = $this->session->userdata('ccp_active_campaign_id') ?: null;
        }

        $active_campaign = null;
        if (!empty($active_campaign_id)) {
            foreach ($agent_campaigns as $camp) {
                if ($camp->id == $active_campaign_id) {
                    // Only keep active if matching current service type
                    if (empty($camp->service_type) || $camp->service_type === $svc) {
                        $active_campaign = $camp;
                    } else {
                        // Service switched; clear campaign filter to show All Campaigns
                        $active_campaign_id = null;
                        $this->session->unset_userdata('ccp_active_campaign_id');
                    }
                    break;
                }
            }
            if (!$active_campaign) {
                $active_campaign_id = null;
                $this->session->unset_userdata('ccp_active_campaign_id');
            }
        }

        $data['active_campaign'] = $active_campaign;
        $data['active_campaign_id'] = $active_campaign_id;
        $data['agent_campaigns'] = $filtered_campaigns;

        $data['title'] = _l('ccp_agent_view_title');
        $leads = $this->Call_center_pro_model->get_agent_leads($staff_id, 20, 0, $svc, '', $active_campaign_id);
        $total_leads = $this->Call_center_pro_model->count_agent_leads($staff_id, $svc, '', $active_campaign_id);

        if (ccp_should_hide_phone_numbers()) {
            foreach ($leads as &$l) {
                $l->has_phone = !empty($l->phonenumber);
                $l->phonenumber = ccp_mask_phone($l->phonenumber);
            }
        }

        $data['leads'] = $leads;
        $data['total_leads'] = $total_leads;
        $data['results'] = ccp_get_call_results($svc);
        $data['stages'] = ccp_get_pipeline_stages($svc);

        // Service type context
        $data['service_type'] = $svc;
        $data['service_types'] = ccp_get_service_types();

        // Qualification & RDV Dropdowns (service-type-aware)
        $data['teams'] = ccp_get_teams($svc);
        $data['intervention_types'] = ccp_get_intervention_types($svc);

        // Energy-specific
        $data['project_types'] = ccp_get_project_types();
        $data['housing_types'] = ccp_get_housing_types();
        $data['categories'] = ccp_get_categories();

        // Insurance-specific
        $data['insurance_types'] = ccp_get_insurance_types();
        $data['client_types'] = ccp_get_client_types();
        $data['interest_levels'] = ccp_get_interest_levels();
        $data['priority_levels'] = ccp_get_priority_levels();

        // INPI-specific
        $data['inpi_types'] = ccp_get_inpi_types();

        // Accounting-specific
        $data['accounting_types'] = ccp_get_accounting_types();

        // Agent's SIP extension (Fix 7 — block calling if null)
        $data['my_extension'] = $this->Call_center_pro_model->get_staff_extension($staff_id);

        // Callback panel data — admins see all callbacks, agents see only their own
        $cb_staff_id = is_admin() ? null : $staff_id;
        $data['callbacks_today'] = $this->Call_center_pro_model->get_callbacks_today($cb_staff_id);
        $data['callbacks_overdue'] = $this->Call_center_pro_model->get_callbacks_overdue($cb_staff_id);

        // Full JS config — all service types' results, stages, terminals (no hardcoded JS)
        $data['ccp_js_config'] = ccp_build_js_config();

        $this->load->view('call_center_pro/admin/agent_view', $data);
    }

    // ── AJAX: PLAN RDV ─────────────────────────────────────────────────────
    public function plan_rdv()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        $data = [
            'lead_id' => intval($this->input->post('lead_id')),
            'rdv_date' => $this->input->post('rdv_date')
                ? (ccp_to_sql_date($this->input->post('rdv_date'), true) ?: date('Y-m-d H:i:s'))
                : date('Y-m-d H:i:s'),
            'team' => $this->input->post('team', true),
            'intervention_type' => $this->input->post('intervention_type', true),
            'notes' => $this->input->post('notes', true),
        ];

        if (empty($data['rdv_date']) || empty($data['team']) || empty($data['intervention_type'])) {
            echo json_encode(['success' => false, 'error' => _l('ccp_rdv_fields_required')]);
            return;
        }

        // Stage guard: reject RDV on ineligible stages (Fix 11)
        $lead = $this->Call_center_pro_model->get_lead($data['lead_id']);
        if (!$lead) {
            echo json_encode(['success' => false, 'error' => _l('ccp_lead_not_found')]);
            return;
        }

        $svc = $lead->service_type ?: ccp_get_active_service_type();

        // Per-service-type blocklist for RDV booking — only terminal/rejected stages are blocked (Bug 2 fix)
        $blocked_map = [
            'Energy' => ['Client Not Interested', 'Closed / Converted'],
            'Insurance' => ['Rejected (Insurance)', 'Signed'],
            'INPI' => ['Rejected (INPI)', 'Signed (INPI)'],
            'Accounting' => ['Rejected (Accounting)', 'Client Signed'],
        ];
        $blocked_stages = $blocked_map[$svc] ?? [];
        $current_stage = $lead->pipeline_stage ?? ccp_get_pipeline_stage_names($svc)[0];

        if (in_array($current_stage, $blocked_stages)) {
            echo json_encode([
                'success' => false,
                'error' => _l('ccp_rdv_stage_not_eligible') .
                    ' (' . e($current_stage) . ')'
            ]);
            return;
        }

        $id = $this->Call_center_pro_model->add_rdv($data);
        if ($id) {
            // Move pipeline stage based on the lead's own service_type (Bug 1 fix)
            $rdv_stage_map = [
                'Insurance' => 'RDV Scheduled (Ins.)',
                'INPI' => 'RDV Scheduled (INPI)',
                'Accounting' => 'Proposal Sent',
                'Energy' => 'Appointment Booked',
            ];
            $rdv_stage = $rdv_stage_map[$svc] ?? 'Appointment Booked';
            $this->Call_center_pro_model->update_pipeline_stage($data['lead_id'], $rdv_stage);
            $this->Call_center_pro_model->log_lead_activity(
                $data['lead_id'],
                sprintf(_l('ccp_activity_stage_changed'), $rdv_stage)
            );
            echo json_encode(['success' => true, 'message' => _l('ccp_rdv_created'), 'id' => $id, 'stage' => $rdv_stage]);
        } else {
            echo json_encode(['success' => false, 'error' => _l('ccp_rdv_create_failed')]);
        }
    }

    // ── AJAX: DELETE RDV ───────────────────────────────────────────────────
    public function delete_rdv()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        $id = intval($this->input->post('id'));
        if ($id > 0 && $this->Call_center_pro_model->delete_rdv($id)) {
            echo json_encode(['success' => true]);
        } else {
            echo json_encode(['success' => false, 'error' => _l('ccp_rdv_delete_failed')]);
        }
    }

    // ── AJAX: GET SINGLE LEAD DATA (for callback panel click) ───────────────
    public function get_lead_data()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false]);
            return;
        }

        $lead_id = intval($this->input->get_post('lead_id'));
        if (!$lead_id) {
            echo json_encode(['success' => false, 'error' => 'No lead_id']);
            return;
        }

        $lead = $this->Call_center_pro_model->get_lead($lead_id);
        if (!$lead) {
            echo json_encode(['success' => false, 'error' => 'Lead not found']);
            return;
        }

        $phone = $lead->phonenumber;
        $is_masked = false;
        if (ccp_should_hide_phone_numbers()) {
            $phone = ccp_mask_phone($phone);
            $is_masked = true;
        }

        // Format to match agent_leads structure
        $lead_data = (object) [
            'lead_id' => $lead->id,
            'name' => $lead->name,
            'phonenumber' => $phone,
            'has_phone' => !empty($lead->phonenumber),
            'phone_masked' => $is_masked,
            'email' => $lead->email,
            'city' => $lead->city,
            'source' => $lead->source,
            'assigned' => $lead->assigned,
            'first_name' => $lead->first_name ?: explode(' ', $lead->name ?? '')[0],
            'last_name' => $lead->last_name ?: (strpos($lead->name ?? '', ' ') !== false ? substr($lead->name, strpos($lead->name, ' ') + 1) : ''),
            'pipeline_stage' => $lead->pipeline_stage ?: ccp_get_default_stage(),
            'next_call_date' => $lead->next_call_date,
            'callback_datetime' => $lead->callback_datetime ?? null,
            'service_type' => $lead->service_type ?: 'Energy',
            'category' => $lead->category ?: 'BtoC',
            'insurance_type' => $lead->insurance_type ?? null,
            'client_type' => $lead->client_type ?? null,
            'interest_level' => $lead->interest_level ?? null,
            'priority' => $lead->priority ?? null,
            'agent_comment' => $lead->agent_comment ?? '',
            'source_name' => $lead->source_name ?? '',
            'project_type' => $lead->project_type ?? null,
            'housing_type' => $lead->housing_type ?? null,
            'surface' => $lead->surface ?? null,
            'inpi_type' => $lead->inpi_type ?? null,
            'accounting_type' => $lead->accounting_type ?? null,
            'company_name' => $lead->company_name ?? null,
            'annual_revenue' => $lead->annual_revenue ?? null,
            'last_call_result' => $this->Call_center_pro_model->get_last_call_result($lead_id),
        ];

        echo json_encode(['success' => true, 'lead' => $lead_data]);
    }

    // ── AJAX: AGENT LEADS LIST ──────────────────────────────────────────────
    public function agent_leads()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false]);
            return;
        }

        $svc = ccp_get_active_service_type();
        $staff_id = get_staff_user_id();
        $campaign_id = $this->session->userdata('ccp_active_campaign_id');
        $leads = $this->Call_center_pro_model->get_agent_leads($staff_id, 20, 0, $svc, '', $campaign_id);

        if (ccp_should_hide_phone_numbers()) {
            foreach ($leads as &$l) {
                $l->has_phone = !empty($l->phonenumber);
                $l->phonenumber = ccp_mask_phone($l->phonenumber);
            }
        }

        echo json_encode(['success' => true, 'leads' => $leads]);
    }

    // ── AJAX: GET LEAD RDVS ──────────────────────────────────────────────────
    public function get_lead_rdvs()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false]);
            return;
        }

        $lead_id = intval($this->input->post('lead_id'));
        $rdvs = $this->Call_center_pro_model->get_lead_rdv($lead_id);

        echo json_encode(['success' => true, 'rdvs' => $rdvs]);
    }

    // ── AJAX: QUALIFY LEAD ───────────────────────────────────────────────────
    public function qualify_lead()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        $lead_id = intval($this->input->post('lead_id'));

        // Determine the lead's service type
        $lead = $this->Call_center_pro_model->get_lead($lead_id);
        $svc = ($lead && !empty($lead->service_type)) ? $lead->service_type : ccp_get_active_service_type();

        // Stage guard: block re-qualification of closed/rejected leads (Fix 12)
        $stage_names = ccp_get_pipeline_stage_names($svc);
        $terminal_stages = [
            end($stage_names),
            'Closed / Converted',
            'Client Signed',
            'Signed',
            'Signed (INPI)',
        ];
        $current_stage = $lead->pipeline_stage ?? '';

        if (in_array($current_stage, $terminal_stages)) {
            echo json_encode([
                'success' => false,
                'error' => _l('ccp_lead_already_closed')
            ]);
            return;
        }

        // Ensure row exists
        $this->Call_center_pro_model->ensure_ccp_row($lead_id);

        // Build qualification data based on service type
        switch ($svc) {
            case 'Insurance':
                $data = [
                    'insurance_type' => $this->input->post('insurance_type', true),
                    'client_type' => $this->input->post('client_type', true),
                    'age' => $this->input->post('age', true) ?: null,
                    'profession' => $this->input->post('profession', true),
                    'current_insurance' => $this->input->post('current_insurance', true),
                    'contract_expiry_date' => $this->input->post('contract_expiry_date')
                        ? (ccp_to_sql_date($this->input->post('contract_expiry_date')) ?: null)
                        : null,
                    'interest_level' => $this->input->post('interest_level', true),
                    'priority' => $this->input->post('priority', true),
                ];
                $qualify_stage = 'Qualified (Insurance)';
                break;

            case 'INPI':
                $data = [
                    'inpi_type' => $this->input->post('inpi_type', true),
                    'company_name' => $this->input->post('company_name', true),
                    'priority' => $this->input->post('priority', true),
                ];
                $qualify_stage = 'Qualified (INPI)';
                break;

            case 'Accounting':
                $data = [
                    'accounting_type' => $this->input->post('accounting_type', true),
                    'company_name' => $this->input->post('company_name', true),
                    'annual_revenue' => $this->input->post('annual_revenue', true),
                    'priority' => $this->input->post('priority', true),
                ];
                $qualify_stage = 'Qualified (Accounting)';
                break;

            default: // Energy
                $data = [
                    'project_type' => $this->input->post('project_type', true),
                    'housing_type' => $this->input->post('housing_type', true),
                    'surface' => $this->input->post('surface', true),
                    'category' => $this->input->post('category', true),
                ];
                $qualify_stage = 'Client Interested';
                break;
        }

        $this->db->where('lead_id', $lead_id);
        $success = $this->db->update(db_prefix() . 'ccp_leads', $data);

        if ($success) {
            $this->Call_center_pro_model->log_lead_activity($lead_id, _l('ccp_activity_lead_qualified'));

            // Auto-update pipeline stage when not already terminal
            $stages = ccp_get_pipeline_stages($svc);
            if (in_array($qualify_stage, $stages)) {
                $this->Call_center_pro_model->update_pipeline_stage($lead_id, $qualify_stage);
            }

            echo json_encode(['success' => true, 'stage' => $qualify_stage]);
        } else {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_saving')]);
        }
    }

    // ── AJAX: PAGINATED AGENT LEADS ─────────────────────────────────────
    public function agent_leads_paginated()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false]);
            return;
        }

        $page = intval($this->input->get('page')) ?: 1;
        $limit = 20;
        $offset = ($page - 1) * $limit;
        $search = $this->input->get('search');
        $camp_input = $this->input->get('campaign_id');
        if ($camp_input !== null && $camp_input !== '') {
            $campaign_id = intval($camp_input);
        } else if ($camp_input === '') {
            $campaign_id = null;
        } else {
            $campaign_id = $this->session->userdata('ccp_active_campaign_id') ?: null;
        }
        $staff_id = get_staff_user_id();

        $svc = ccp_get_active_service_type();
        $leads = $this->Call_center_pro_model->get_agent_leads($staff_id, $limit, $offset, $svc, $search, $campaign_id);
        $total = $this->Call_center_pro_model->count_agent_leads($staff_id, $svc, $search, $campaign_id);

        if (ccp_should_hide_phone_numbers()) {
            foreach ($leads as &$l) {
                $l->has_phone = !empty($l->phonenumber);
                $l->phonenumber = ccp_mask_phone($l->phonenumber);
            }
        }

        echo json_encode([
            'success' => true,
            'leads' => $leads,
            'total' => $total,
            'page' => $page,
            'has_more' => ($offset + $limit) < $total,
        ]);
    }

    // ── AJAX: GET CALL RESULTS FOR SERVICE TYPE ─────────────────────────
    public function get_call_results()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false]);
            return;
        }

        // Accept explicit service_type parameter (for lead-specific context)
        $svc = $this->input->get('service_type') ?: ccp_get_active_service_type();
        // Validate against known service types
        if (!array_key_exists($svc, ccp_get_service_types())) {
            $svc = ccp_get_active_service_type();
        }
        $results = ccp_get_call_results($svc);
        $translated = [];
        foreach ($results as $r) {
            $translated[] = [
                'value' => $r,
                'label' => ccp_translate_call_result($r),
                'class' => str_replace('label-', 'btn-', ccp_result_label_class($r)),
            ];
        }

        echo json_encode(['success' => true, 'results' => $translated, 'service_type' => $svc]);
    }

    // ── AJAX: GET CALL LOGS FOR A LEAD ──────────────────────────────────
    public function get_lead_call_logs()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false]);
            return;
        }

        $lead_id = intval($this->input->get('lead_id'));
        if (!$lead_id) {
            echo json_encode(['success' => false, 'logs' => []]);
            return;
        }

        $logs = $this->Call_center_pro_model->get_call_logs($lead_id);
        // Enrich with staff names
        foreach ($logs as &$log) {
            $log->agent_name = !empty($log->staff_id) ? get_staff_full_name($log->staff_id) : '—';
        }

        echo json_encode(['success' => true, 'logs' => $logs]);
    }

    // ── AJAX: DIAL VIA AMI ──────────────────────────────────────────────────
    public function dial()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        $extension = $this->input->post('extension');
        $number = $this->input->post('number');
        $name = $this->input->post('name');
        $lead_id = $this->input->post('lead_id');

        // Secure server-side phone number lookup by lead_id (supports privacy masking)
        if (!empty($lead_id)) {
            $this->db->select('phonenumber, name');
            $this->db->where('id', intval($lead_id));
            $lead_row = $this->db->get(db_prefix() . 'leads')->row();
            if ($lead_row && !empty($lead_row->phonenumber)) {
                $number = $lead_row->phonenumber;
                if (empty($name)) {
                    $name = $lead_row->name;
                }
            }
        }

        if (empty($extension) || empty($number)) {
            echo json_encode(['success' => false, 'error' => _l('ccp_missing_params')]);
            return;
        }

        // ── Extension Validation ────────────────────────────────────────────
        // Only allow calling from the staff member's own assigned extension.
        // No default extensions. No fallbacks. Must match DB assignment exactly.
        $staff_id = get_staff_user_id();
        $db_extension = $this->Call_center_pro_model->get_staff_extension($staff_id);

        if (empty($db_extension)) {
            echo json_encode([
                'success' => false,
                'error' => _l('ccp_ext_not_configured')
            ]);
            return;
        }

        $extension = trim($extension);
        if ($extension !== $db_extension) {
            echo json_encode([
                'success' => false,
                'error' => _l('ccp_ext_mismatch')
            ]);
            return;
        }

        $number = preg_replace('/[^0-9+]/', '', $number);
        $name = $name ? htmlspecialchars($name) : _l('ccp_lead');

        // ── Self-call prevention ────────────────────────────────────────────
        // In mobile fallback mode (extension = mobile@Trunk), block if the
        // agent's own mobile number matches the prospect's number.
        // This prevents the CRM from dialling the agent twice.
        if (strpos($extension, '@') !== false) {
            $agent_mobile = preg_replace('/[^0-9+]/', '', explode('@', $extension)[0]);
            $prospect_clean = preg_replace('/[^0-9+]/', '', $number);
            // Compare last 9 digits to handle different prefix formats (0763… vs +33763…)
            if (
                strlen($agent_mobile) >= 9 && strlen($prospect_clean) >= 9
                && substr($agent_mobile, -9) === substr($prospect_clean, -9)
            ) {
                echo json_encode([
                    'success' => false,
                    'error' => _l('ccp_error_self_call')
                ]);
                return;
            }
        }

        $result = ccp_ami_originate($extension, $number, $name);

        // Pass the CRM local time to the frontend for CDR lookup
        $result['db_time'] = date('Y-m-d H:i:s');

        echo json_encode($result);
    }

    // ── AJAX: MANUAL CDR SYNC ───────────────────────────────────────────────
    public function sync_now()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_admin()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        try {
            $result = ccp_sync_cdr();
            echo json_encode($result);
        } catch (Exception $e) {
            echo json_encode(['success' => false, 'error' => $e->getMessage()]);
        }
    }

    // ── AJAX: TEST AMI CONNECTION ───────────────────────────────────────────
    public function test_connection()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_admin()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        $result = ccp_ami_test_connection();
        echo json_encode($result);
    }

    // ── COMPREHENSIVE DIAGNOSTIC PAGE ─────────────────────────────────────
    // URL: admin/call_center_pro/ami_diag?ext=10101&number=0763477033
    public function ami_diag()
    {
        if (!is_admin()) {
            die('Access Denied');
        }

        $ext = $this->input->get('ext') ?: '10101';
        $test_number = $this->input->get('number') ?: '0763477033';
        $ami = ccp_get_ami_settings();
        $channel_type = get_option('ccp_channel_type') ?: 'SIP';
        $context = get_option('ccp_originate_context') ?: 'from-internal';

        echo '<!DOCTYPE html><html><head><title>CCP Diagnostic</title>
        <style>
        body{font-family:Arial,sans-serif;margin:20px;background:#f5f5f5;}
        .panel{background:#fff;border:1px solid #ddd;border-radius:5px;padding:20px;margin-bottom:20px;}
        .ok{color:#27ae60;font-weight:bold;} .fail{color:#e74c3c;font-weight:bold;} .warn{color:#f39c12;font-weight:bold;}
        table{border-collapse:collapse;width:100%;} td,th{border:1px solid #ddd;padding:8px;text-align:left;}
        th{background:#f8f9fa;} pre{background:#2d2d2d;color:#f8f8f2;padding:12px;border-radius:4px;overflow-x:auto;font-size:13px;}
        h2{color:#2c3e50;border-bottom:2px solid #3498db;padding-bottom:8px;} h3{color:#34495e;}
        </style></head><body>';

        echo "<h1>🔧 Call Center Pro — Comprehensive Diagnostic</h1>";
        echo "<small>" . date('Y-m-d H:i:s') . " | Server: " . ($_SERVER['SERVER_ADDR'] ?? 'unknown') . "</small><hr>";

        // ═══ 1. Current Settings ═══
        echo "<div class='panel'><h2>1. Current CCP Settings</h2><table>";
        echo "<tr><th colspan='2' style='background:#3498db;color:#fff;'>AMI Connection</th></tr>";
        echo "<tr><td>Host</td><td><b>{$ami['host']}</b></td></tr>";
        echo "<tr><td>Port</td><td><b>{$ami['port']}</b></td></tr>";
        echo "<tr><td>Username</td><td><b>{$ami['user']}</b></td></tr>";
        echo "<tr><td>Password</td><td><b>" . str_repeat('•', strlen($ami['pass'])) . "</b></td></tr>";
        echo "<tr><td>Source</td><td><span class='ok'>CCP settings</span></td></tr>";

        echo "<tr><th colspan='2' style='background:#3498db;color:#fff;'>Channel & Originate</th></tr>";
        echo "<tr><td>Channel Type</td><td><b>$channel_type</b></td></tr>";
        echo "<tr><td>Originate Context</td><td><b>$context</b></td></tr>";

        echo "<tr><th colspan='2' style='background:#3498db;color:#fff;'>Outbound Number Format</th></tr>";
        $nf = get_option('ccp_number_format') ?: 'e164_no_plus';
        $op = get_option('ccp_outbound_prefix') ?: '';
        $cc = get_option('ccp_country_code') ?: '33';
        $np = get_option('ccp_national_prefix') ?: '0';
        echo "<tr><td>Format</td><td><b>$nf</b></td></tr>";
        echo "<tr><td>Outbound Prefix</td><td><b>" . ($op ?: '(none)') . "</b></td></tr>";
        echo "<tr><td>Country Code</td><td><b>$cc</b></td></tr>";
        echo "<tr><td>National Prefix</td><td><b>$np</b></td></tr>";

        echo "<tr><th colspan='2' style='background:#3498db;color:#fff;'>CDR Database</th></tr>";
        $ch = get_option('ccp_cdr_host');
        $cn = get_option('ccp_cdr_name');
        $cu = get_option('ccp_cdr_user');
        echo "<tr><td>CDR Host</td><td><b>" . ($ch ?: '<span class="fail">Not set</span>') . "</b></td></tr>";
        echo "<tr><td>CDR Database</td><td><b>" . ($cn ?: '<span class="fail">Not set</span>') . "</b></td></tr>";
        echo "<tr><td>CDR User</td><td><b>" . ($cu ?: '<span class="fail">Not set</span>') . "</b></td></tr>";
        echo "</table></div>";

        // ═══ 2. Simulated Originate Command ═══
        echo "<div class='panel'><h2>2. Simulated Originate Command</h2>";
        echo "<p>Exact command for ext <b>$ext</b> calling <b>$test_number</b>:</p>";
        $formatted = ccp_format_dial_number($test_number);
        $clean_ext = preg_replace('/[^0-9a-zA-Z_\-]/', '', $ext);
        $orig_mode = strtolower(get_option('ccp_originate_mode') ?: 'local');
        $caller_name = get_option('ccp_caller_id_name') ?: 'CRM Click2Call';
        if (strpos($ext, '@Trunk_') !== false) {
            $parts = explode('@', $ext, 2);
            $agent_mob = $parts[0];
            $trk = !empty($parts[1]) ? $parts[1] : (get_option('ccp_trunk_name') ?: 'Trunk_33547740462');
            $ch = "$channel_type/$agent_mob@$trk";
            $cid = "$caller_name &lt;$agent_mob&gt;";
        } elseif ($orig_mode === 'direct') {
            $ch = "$channel_type/$clean_ext";
            $cid = "$caller_name &lt;$clean_ext&gt;";
        } else {
            $ch = "Local/$clean_ext@$context/n";
            $cid = "$caller_name &lt;$clean_ext&gt;";
        }
        $var_preview = "Variable: __FROMEXTEN=$clean_ext\nVariable: FROMEXTEN=$clean_ext\nVariable: __AMPUSER=$clean_ext\nVariable: AMPUSER=$clean_ext\nVariable: __REC_POLICY_MODE=force\nVariable: REC_POLICY_MODE=force\nVariable: __CALL_RECORDING_STATE=FORCE_ON\nVariable: CALL_RECORDING_STATE=FORCE_ON\nVariable: __REC_FORCE_MODE=yes\nVariable: REC_FORCE_MODE=yes";
        echo "<pre>Action: Originate\nChannel: $ch\nContext: $context\nExten: $formatted\nPriority: 1\nCallerID: $cid\nTimeout: 60000\nAsync: yes\n$var_preview</pre>";
        echo "<p><small><code>$test_number</code> → <code>$formatted</code> (format: $nf" . ($op ? ", prefix: $op" : "") . ")</small></p></div>";

        // ═══ 3. AMI Connection Test ═══
        echo "<div class='panel'><h2>3. AMI Connection Test</h2>";
        if (!$ami['host'] || !$ami['user'] || !$ami['pass']) {
            echo "<p class='fail'>❌ AMI not configured.</p></div></body></html>";
            return;
        }
        $sock = @fsockopen($ami['host'], $ami['port'], $errno, $errstr, 5);
        if (!$sock) {
            echo "<p class='fail'>❌ TCP Failed: $errstr ($errno)</p></div></body></html>";
            return;
        }
        echo "<p class='ok'>✅ TCP Connection OK</p>";
        $banner = fgets($sock, 1024);
        echo "<p>Banner: <code>" . htmlspecialchars(trim($banner)) . "</code></p>";

        fputs($sock, "Action: Login\r\nUsername: {$ami['user']}\r\nSecret: {$ami['pass']}\r\n\r\n");
        $resp = '';
        while (!feof($sock)) {
            $line = fgets($sock, 1024);
            $resp .= $line;
            if (trim($line) === '')
                break;
        }
        if (strpos($resp, 'Response: Success') === false) {
            echo "<p class='fail'>❌ Login FAILED</p><pre>" . htmlspecialchars($resp) . "</pre></div>";
            fclose($sock);
            echo "</body></html>";
            return;
        }
        echo "<p class='ok'>✅ AMI Login OK</p>";

        // Permissions check
        echo "<h3>3a. AMI Permissions</h3>";
        $aid_cmd = 'cmd_' . time();
        fputs($sock, "Action: Command\r\nActionID: $aid_cmd\r\nCommand: core show version\r\n\r\n");
        $cmd_r = $this->_read_ami_blocks($sock, 3);
        if (strpos($cmd_r, 'Permission denied') !== false) {
            echo "<p class='warn'>⚠ <code>command</code>: DENIED</p>";
        } else {
            echo "<p class='ok'>✅ <code>command</code>: OK</p>";
            if (preg_match('/Output:\s*(.+)/i', $cmd_r, $vm))
                echo "<p>Asterisk: <code>" . htmlspecialchars(trim($vm[1])) . "</code></p>";
        }
        echo "</div>";

        // ═══ 4. Extension Registration ═══
        echo "<div class='panel'><h2>4. Extension Registration — $ext</h2>";

        // SIP
        echo "<h3>4a. SIP</h3>";
        fputs($sock, "Action: SIPshowpeer\r\nPeer: $ext\r\n\r\n");
        $sip_r = $this->_read_ami_blocks($sock, 3);
        echo "<pre>" . htmlspecialchars($sip_r) . "</pre>";
        $sip_ok = (strpos($sip_r, 'Status: OK') !== false || strpos($sip_r, 'Status: Unmonitored') !== false);
        $sip_denied = (strpos($sip_r, 'Permission denied') !== false);
        if ($sip_ok)
            echo "<p class='ok'>✅ Registered as SIP → Use <b>SIP</b></p>";
        elseif ($sip_denied)
            echo "<p class='warn'>⚠ Permission denied</p>";
        else
            echo "<p class='warn'>✗ Not found as SIP</p>";

        // PJSIP
        echo "<h3>4b. PJSIP</h3>";
        fputs($sock, "Action: PJSIPShowEndpoint\r\nEndpoint: $ext\r\n\r\n");
        $pjsip_r = $this->_read_ami_blocks($sock, 3);
        echo "<pre>" . htmlspecialchars($pjsip_r) . "</pre>";
        $pjsip_ok = (strpos($pjsip_r, 'DeviceState:') !== false || strpos($pjsip_r, 'Endpoint:') !== false);
        $pjsip_denied = (strpos($pjsip_r, 'Permission denied') !== false);
        if ($pjsip_ok)
            echo "<p class='ok'>✅ Registered as PJSIP → Use <b>PJSIP</b></p>";
        elseif ($pjsip_denied)
            echo "<p class='warn'>⚠ Permission denied</p>";
        else
            echo "<p class='warn'>✗ Not found as PJSIP</p>";

        // IAX2
        echo "<h3>4c. IAX2</h3>";
        fputs($sock, "Action: IAXpeerlist\r\n\r\n");
        $iax_r = $this->_read_ami_blocks($sock, 3);
        $iax_ok = (stripos($iax_r, "ObjectName: $ext") !== false);
        if ($iax_ok)
            echo "<p class='ok'>✅ Found as IAX2 → Use <b>IAX2</b></p>";
        elseif (strpos($iax_r, 'Permission denied') !== false)
            echo "<p class='warn'>⚠ Permission denied</p>";
        else
            echo "<p>✗ Not found as IAX2</p>";
        echo "</div>";

        // ═══ 5. Active Channels ═══
        echo "<div class='panel'><h2>5. Active Channels</h2>";
        fputs($sock, "Action: CoreShowChannels\r\n\r\n");
        $ch_r = $this->_read_ami_blocks($sock, 5);
        if (strpos($ch_r, 'Permission denied') !== false) {
            echo "<p class='warn'>⚠ Permission denied — needs <code>call</code> read permission</p>";
        } elseif (empty(trim($ch_r)) || strpos($ch_r, 'ListItems: 0') !== false) {
            echo "<p>No active channels.</p>";
        } else {
            echo "<pre>" . htmlspecialchars($ch_r) . "</pre>";
        }
        echo "</div>";

        // ═══ 6. CDR Database ═══
        echo "<div class='panel'><h2>6. CDR Database Test</h2>";
        try {
            $cdr = ccp_connect_cdr();
            if (!$cdr || !$cdr->conn_id) {
                echo "<p class='fail'>❌ CDR connection FAILED</p>";
            } else {
                echo "<p class='ok'>✅ CDR connection OK</p>";
                $q = $cdr->query("SELECT COUNT(*) as cnt FROM cdr");
                if ($q) {
                    $row = $q->row();
                    echo "<p>Total records: <b>" . number_format($row->cnt) . "</b></p>";
                }
                $q2 = $cdr->order_by('calldate', 'DESC')->limit(1)->get('cdr');
                if ($q2 && $q2->num_rows() > 0) {
                    $last = $q2->row();
                    echo "<p>Latest: <code>{$last->calldate}</code> | {$last->src} → {$last->dst} | {$last->disposition} | {$last->billsec}s</p>";
                }
                $cdr->close();
            }
        } catch (Exception $e) {
            echo "<p class='fail'>❌ CDR Error: " . htmlspecialchars($e->getMessage()) . "</p>";
        }
        echo "</div>";

        // ═══ 7. Recommendations ═══
        echo "<div class='panel'><h2>7. Recommendations</h2><table>";
        echo "<tr><th>#</th><th>Issue</th><th>Fix</th><th>Who</th></tr>";
        $n = 1;

        if ($sip_denied && $pjsip_denied) {
            echo "<tr><td>$n</td><td class='fail'>AMI permissions insufficient</td>";
            echo "<td>Add <code>read/write = system,call,agent,originate</code> in <code>manager.conf</code></td>";
            echo "<td>PBX Dev</td></tr>";
            $n++;
        }
        if ($pjsip_ok && strtoupper($channel_type) !== 'PJSIP') {
            echo "<tr><td>$n</td><td class='warn'>Channel mismatch</td>";
            echo "<td>Ext is PJSIP but setting is <b>$channel_type</b>. Change to <b>PJSIP</b>.</td>";
            echo "<td>CRM Admin</td></tr>";
            $n++;
        }
        if ($sip_ok && strtoupper($channel_type) !== 'SIP') {
            echo "<tr><td>$n</td><td class='warn'>Channel mismatch</td>";
            echo "<td>Ext is SIP but setting is <b>$channel_type</b>. Change to <b>SIP</b>.</td>";
            echo "<td>CRM Admin</td></tr>";
            $n++;
        }
        if (!$sip_ok && !$pjsip_ok && !$sip_denied && !$pjsip_denied) {
            echo "<tr><td>$n</td><td class='fail'>Ext $ext not registered</td>";
            echo "<td>Not found as SIP or PJSIP. Verify it exists on PBX.</td>";
            echo "<td>PBX Dev</td></tr>";
            $n++;
        }
        if ($n === 1)
            echo "<tr><td colspan='4' class='ok'>✅ No issues detected!</td></tr>";

        echo "</table>";
        echo "<br><small>Run: <code>admin/call_center_pro/ami_diag?ext=XXXXX&number=YYYYY</code></small></div>";

        fputs($sock, "Action: Logoff\r\n\r\n");
        fclose($sock);
        echo "</body></html>";
    }

    // Helper: read AMI blocks until Complete event or timeout
    private function _read_ami_blocks($sock, $max_seconds = 3)
    {
        $buffer = '';
        $start = time();
        stream_set_timeout($sock, 2);
        while (!feof($sock) && (time() - $start) < $max_seconds) {
            $line = fgets($sock, 1024);
            if ($line === false) {
                $meta = stream_get_meta_data($sock);
                if ($meta['timed_out'] || $meta['eof'])
                    break;
                continue;
            }
            $buffer .= $line;
            if (trim($line) === '' && (strpos($buffer, 'Response: Error') !== false || strpos($buffer, 'Permission denied') !== false))
                break;
            if (strpos($line, 'Complete') !== false)
                break;
            if (strpos($line, 'EndpointDetailComplete') !== false)
                break;
            if (strpos($line, 'CoreShowChannelsComplete') !== false)
                break;
            if (strpos($line, 'PeerlistComplete') !== false)
                break;
        }
        return $buffer;
    }

    // ── AJAX: TEST DIAL FORMAT (preview formatted number without calling) ────
    public function test_dial_format()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_admin()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        $number = $this->input->post('number');
        if (empty($number)) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_no_dest_number')]);
            return;
        }

        $formatted = ccp_format_dial_number($number);
        echo json_encode([
            'success' => true,
            'original' => $number,
            'formatted' => $formatted,
        ]);
    }

    // ── AJAX: CALL STATUS (poll AMI for active channel) ─────────────────────
    public function call_status()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['active' => false, 'state' => 'error', 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        $extension = $this->input->post('extension');
        if (empty($extension)) {
            echo json_encode(['active' => false, 'state' => 'error', 'error' => _l('ccp_error_no_ext_provided')]);
            return;
        }

        $extension = preg_replace('/[^0-9+]/', '', $extension);
        $result = ccp_ami_call_status($extension);
        echo json_encode($result);
    }

    // ── RC5: AJAX: HANGUP (terminate PBX call via AMI) ──────────────────────
    public function hangup()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        $channel = $this->input->post('channel');
        $extension = $this->input->post('extension');

        // If no explicit channel, construct from extension + channel_type
        if (empty($channel) && !empty($extension)) {
            $ext = preg_replace('/[^0-9]/', '', $extension);
            $type = strtoupper(get_option('ccp_channel_type') ?: 'SIP');
            if ($type === 'PJSIP') {
                $channel = "PJSIP/$ext";
            } elseif ($type === 'LOCAL') {
                $channel = "Local/$ext@from-internal";
            } else {
                $channel = "SIP/$ext";
            }
        }

        if (empty($channel)) {
            echo json_encode(['success' => false, 'error' => 'No channel or extension provided']);
            return;
        }

        $result = ccp_ami_hangup($channel);
        echo json_encode($result);
    }

    // ── AJAX: GET CALL CDR (fetch CDR record after call ends) ───────────────
    public function get_call_cdr()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['found' => false, 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        $dest_number = $this->input->post('dest_number');
        $since = $this->input->post('since');

        if (empty($dest_number)) {
            echo json_encode(['found' => false, 'error' => _l('ccp_error_no_dest_number')]);
            activity_log('Call Center Pro', 'No destination number provided');
            return;
        }

        $result = ccp_ami_get_cdr($dest_number, $since);

        // If CDR found, also try to match to a lead and auto-log
        if (!empty($result['found']) && $result['found']) {
            $lead = $this->Call_center_pro_model->find_lead_by_phone($dest_number);
            $result['lead_id'] = $lead ? $lead->id : null;
            $result['lead_name'] = $lead ? $lead->name : null;

            // Auto-save to PBX logs
            $log_data = [
                'uniqueid' => $result['uniqueid'],
                'caller_number' => $result['src'],
                'dest_number' => $result['dst'],
                'duration' => $result['duration'],
                'billsec' => $result['billsec'],
                'disposition' => $result['disposition'],
                'direction' => 'outbound',
                'call_date' => $result['calldate'],
            ];
            if ($lead) {
                $log_data['lead_id'] = $lead->id;
            }
            $this->Call_center_pro_model->save_pbx_log($log_data);
        }

        echo json_encode($result);
    }

    // ── AJAX: SAVE STAFF EXTENSION ──────────────────────────────────────────
    public function save_staff_extension()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_unauthorized')]);
            return;
        }

        $staff_id = intval($this->input->post('staff_id'));
        $extension = $this->input->post('extension');
        $campaign_id = $this->input->post('campaign_id');

        // Non-admins can only set their own extension
        if (!is_admin() && $staff_id != get_staff_user_id()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_own_ext_only')]);
            return;
        }

        if (empty($extension)) {
            echo json_encode(['success' => false, 'error' => _l('ccp_ext_required')]);
            return;
        }

        $this->Call_center_pro_model->save_staff_extension($staff_id, $extension);

        // Update campaign assignment if provided by admin
        if (is_admin() && $campaign_id !== null) {
            $campaign_id = intval($campaign_id);
            $this->db->where('staff_id', $staff_id)->delete(db_prefix() . 'ccp_campaign_agents');
            if ($campaign_id > 0) {
                $this->db->insert(db_prefix() . 'ccp_campaign_agents', [
                    'campaign_id' => $campaign_id,
                    'staff_id'    => $staff_id,
                ]);
            }
        }

        echo json_encode(['success' => true]);
    }

    // ── AJAX: SWITCH AGENT CAMPAIGN ──────────────────────────────────────────
    public function switch_campaign()
    {
        if (!$this->input->is_ajax_request() || !is_staff_logged_in()) {
            show_404();
        }

        $raw_campaign_id = $this->input->post('campaign_id');
        if (empty($raw_campaign_id) || $raw_campaign_id === 'all') {
            $this->session->unset_userdata('ccp_active_campaign_id');
            echo json_encode([
                'success' => true,
                'campaign_id' => '',
                'campaign_name' => _l('ccp_all_campaigns'),
                'service_type' => ccp_get_active_service_type(),
            ]);
            return;
        }

        $campaign_id = intval($raw_campaign_id);
        $campaign = $this->Call_center_pro_model->get_campaign($campaign_id);

        if ($campaign) {
            $this->session->set_userdata('ccp_active_campaign_id', $campaign->id);
            if (!empty($campaign->service_type)) {
                $this->session->set_userdata('ccp_service_type', $campaign->service_type);
            }
            echo json_encode([
                'success' => true,
                'campaign_id' => $campaign->id,
                'campaign_name' => $campaign->name,
                'service_type' => $campaign->service_type
            ]);
            return;
        }

        echo json_encode(['success' => false, 'error' => 'Campaign not found']);
    }

    // ── AJAX: DELETE STAFF EXTENSION ────────────────────────────────────────
    public function delete_staff_extension()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_admin()) {
            echo json_encode(['success' => false, 'error' => _l('ccp_error_admin_only')]);
            return;
        }

        $staff_id = intval($this->input->post('staff_id'));
        if ($staff_id > 0) {
            $this->Call_center_pro_model->delete_staff_extension($staff_id);
        }
        echo json_encode(['success' => true]);
    }

    // ── AJAX: GET MY EXTENSION ──────────────────────────────────────────────
    public function get_my_extension()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['extension' => null]);
            return;
        }

        $ext = $this->Call_center_pro_model->get_staff_extension(get_staff_user_id());
        echo json_encode(['extension' => $ext]);
    }

    // ── DASHBOARD ──────────────────────────────────────────────────────────

    /**
     * Renders the Performance Dashboard view.
     */
    public function dashboard()
    {
        if (!ccp_is_enabled()) {
            set_alert('warning', _l('ccp_module_disabled'));
            redirect(admin_url());
        }

        if (!is_admin() && !ccp_staff_has_access()) {
            access_denied(CCP_MODULE);
        }

        $this->load->model('staff_model');

        $svc = ccp_get_active_service_type();

        $data['title'] = _l('ccp_dashboard');
        $data['is_admin'] = is_admin();
        $data['staff_id'] = get_staff_user_id();
        $data['staff'] = $this->staff_model->get('', ['active' => 1]);
        $data['service_type'] = $svc;
        $data['service_types'] = ccp_get_service_types();

        // Callback panel: server-side initial render
        $cb_staff_id = is_admin() ? null : get_staff_user_id();
        $data['callbacks_today'] = $this->Call_center_pro_model->get_callbacks_today($cb_staff_id);
        $data['callbacks_overdue'] = $this->Call_center_pro_model->get_callbacks_overdue($cb_staff_id);

        // Campaigns for filter dropdown
        $data['campaigns'] = $this->Call_center_pro_model->get_campaigns();

        $this->load->view('call_center_pro/admin/dashboard', $data);
    }

    /**
     * AJAX — Returns JSON for KPI cards.
     * GET params: period (today|week|month), staff_id (admin only), service_type
     */
    public function get_dashboard_stats()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false]);
            return;
        }

        $period = $this->input->get('period') ?: 'today';
        $from_date = $this->input->get('from_date');
        $to_date = $this->input->get('to_date');
        $requested_id = $this->input->get('staff_id') ? intval($this->input->get('staff_id')) : null;
        $svc = $this->input->get('service_type') ?: ccp_get_active_service_type();
        $ins_type = $this->input->get('insurance_type') ?: '';
        $campaign_id = $this->input->get('campaign_id') ? intval($this->input->get('campaign_id')) : null;

        // Non-admin cannot request other agent's data
        if (!is_admin() && $requested_id !== null && $requested_id != get_staff_user_id()) {
            echo json_encode(['success' => false, 'error' => 'Access denied']);
            return;
        }

        // For non-admin, always scope to their own ID
        $staff_id = is_admin() ? $requested_id : get_staff_user_id();

        $kpi = $this->Call_center_pro_model->get_kpi_summary($staff_id, $period, $from_date, $to_date, $svc, $ins_type, $campaign_id);

        echo json_encode([
            'success' => true,
            'data' => $kpi,
            'service_type' => $svc,
        ]);
    }

    /**
     * AJAX — Returns DataTable-compatible JSON for agent stats table.
     */
    public function get_agent_table()
    {
        if (!is_staff_logged_in()) {
            ajax_access_denied();
        }
        $this->load->view('call_center_pro/admin/tables/agent_stats');
    }

    /**
     * Temporary Raw Diagnostic Route
     * Bypasses the UI to test raw connections and print exact errors.
     * URL: admin/call_center_pro/test_raw
     */
    public function test_raw()
    {
        if (!is_admin()) {
            die('Access Denied');
        }

        ini_set('display_errors', 1);
        error_reporting(E_ALL);

        $ami_host = get_option('ccp_ami_host');
        $ami_port = intval(get_option('ccp_ami_port')) ?: 5038;
        $ami_user = get_option('ccp_ami_user');
        $ami_pass = get_option('ccp_ami_pass');

        $db_host = get_option('ccp_cdr_host');
        $db_name = get_option('ccp_cdr_name');
        $db_user = get_option('ccp_cdr_user');
        $db_pass = get_option('ccp_cdr_pass');

        echo "<h2>PBX Connection Diagnostic (Raw Route)</h2>";
        echo "<b>Server IP (where CRM is running):</b> " . $_SERVER['SERVER_ADDR'] . "<br>";
        echo "<b>Your IP (who is loading this page):</b> " . $_SERVER['REMOTE_ADDR'] . "<br><hr>";

        // --- 1. AMI TCP Connection Test ---
        echo "<h3>1. AMI Connection Test</h3>";
        echo "Attempting to connect to AMI at $ami_host:$ami_port as $ami_user...<br>";

        $errno = 0;
        $errstr = '';
        $socket = @fsockopen($ami_host, $ami_port, $errno, $errstr, 5);

        if (!$socket) {
            echo "<span style='color:red; font-weight:bold;'>FAILED</span> to connect via TCP: $errstr ($errno)<br>";
            echo "<i>This means a firewall is blocking port $ami_port, or the PBX is offline/not listening.</i><br>";
        } else {
            echo "<span style='color:green; font-weight:bold;'>SUCCESS:</span> TCP Connection established!<br>";

            $banner = fgets($socket, 1024);
            echo "Server Banner: <code>" . htmlspecialchars(trim($banner)) . "</code><br>";

            echo "Attempting Login...<br>";
            $login = "Action: Login\r\n";
            $login .= "Username: {$ami_user}\r\n";
            $login .= "Secret: {$ami_pass}\r\n\r\n";

            fwrite($socket, $login);

            stream_set_timeout($socket, 3);
            $response = '';
            while (!feof($socket)) {
                $line = fgets($socket);
                if ($line === false)
                    break;
                $response .= $line;
                if (trim($line) === '')
                    break;
            }

            echo "Login Response:<br><pre>" . htmlspecialchars(trim($response)) . "</pre>";

            if (strpos($response, 'Authentication failed') !== false) {
                echo "<span style='color:red;'>Login Failed: Invalid credentials or IP not allowed in manager.conf.</span><br>";
            } else {
                echo "<span style='color:green; font-weight:bold;'>Login Successful!</span><br>";
            }

            fwrite($socket, "Action: Logoff\r\n\r\n");
            fclose($socket);
        }

        // --- 2. Database Connection Test ---
        echo "<hr><h3>2. MySQL Database Test</h3>";
        echo "Attempting to connect to MySQL at $db_host as '$db_user'...<br>";

        try {
            $mysqli = @new mysqli($db_host, $db_user, $db_pass, $db_name);

            if ($mysqli->connect_error) {
                echo "<span style='color:red; font-weight:bold;'>FAILED</span> to connect via MySQL: " . $mysqli->connect_error . "<br>";
                echo "<i>This usually means the DB IP whitelist is incorrect, or port 3306 is blocked by a firewall.</i><br>";
            } else {
                echo "<span style='color:green; font-weight:bold;'>SUCCESS:</span> Database connection established!<br>";

                $result = $mysqli->query("SELECT * FROM cdr ORDER BY calldate DESC LIMIT 1");
                if ($result) {
                    echo "<span style='color:green;'>SUCCESS:</span> Queried 'cdr' table correctly.<br>";
                } else {
                    echo "<span style='color:red;'>FAILED</span> to query 'cdr' table: " . $mysqli->error . "<br>";
                }

                $mysqli->close();
            }
        } catch (Exception $e) {
            echo "<span style='color:red; font-weight:bold;'>EXCEPTION:</span> " . $e->getMessage() . "<br>";
        }
    }

    // ══════════════════════════════════════════════════════════════════════════
    // ── CAMPAIGN MANAGEMENT ──────────────────────────────────────────────────
    // ══════════════════════════════════════════════════════════════════════════

    /**
     * Campaign management page (admin only).
     */
    public function campaigns()
    {
        if (!is_admin()) {
            access_denied(CCP_MODULE);
        }
        if (!ccp_is_enabled()) {
            set_alert('warning', _l('ccp_module_disabled'));
            redirect(admin_url());
        }

        $this->load->model('staff_model');

        $data['title'] = _l('ccp_campaigns');
        $data['campaigns'] = $this->Call_center_pro_model->get_campaigns();
        $data['staff'] = $this->staff_model->get('', ['active' => 1]);
        $data['service_types'] = ccp_get_service_types();

        $this->load->view('call_center_pro/admin/campaigns', $data);
    }

    /**
     * AJAX: Create a campaign.
     */
    public function create_campaign()
    {
        if (!$this->input->is_ajax_request() || !is_admin()) {
            show_404();
        }

        $name = trim($this->input->post('name', true));
        if (empty($name)) {
            echo json_encode(['success' => false, 'error' => _l('ccp_campaign_name_required')]);
            return;
        }

        $id = $this->Call_center_pro_model->add_campaign([
            'name' => $name,
            'description' => $this->input->post('description', true),
            'service_type' => $this->input->post('service_type', true) ?: null,
        ]);

        echo json_encode([
            'success' => (bool) $id,
            'id' => $id,
            'message' => $id ? _l('ccp_campaign_created') : _l('ccp_error_saving'),
        ]);
    }

    /**
     * AJAX: Update a campaign.
     */
    public function update_campaign()
    {
        if (!$this->input->is_ajax_request() || !is_admin()) {
            show_404();
        }

        $id = intval($this->input->post('id'));
        $name = trim($this->input->post('name', true));
        if (empty($name)) {
            echo json_encode(['success' => false, 'error' => _l('ccp_campaign_name_required')]);
            return;
        }

        $ok = $this->Call_center_pro_model->update_campaign($id, [
            'name' => $name,
            'description' => $this->input->post('description', true),
            'service_type' => $this->input->post('service_type', true) ?: null,
        ]);

        echo json_encode([
            'success' => (bool) $ok,
            'message' => $ok ? _l('ccp_campaign_updated') : _l('ccp_error_saving'),
        ]);
    }

    /**
     * AJAX: Delete a campaign.
     */
    public function delete_campaign()
    {
        if (!$this->input->is_ajax_request() || !is_admin()) {
            show_404();
        }

        $id = intval($this->input->post('id'));
        $ok = $this->Call_center_pro_model->delete_campaign($id);

        echo json_encode([
            'success' => (bool) $ok,
            'message' => $ok ? _l('ccp_campaign_deleted') : _l('ccp_error_saving'),
        ]);
    }

    /**
     * AJAX: Save agent assignments for a campaign.
     */
    public function save_campaign_agents()
    {
        if (!$this->input->is_ajax_request() || !is_admin()) {
            show_404();
        }

        $campaign_id = intval($this->input->post('campaign_id'));
        $staff_ids = $this->input->post('staff_ids') ?: [];

        $ok = $this->Call_center_pro_model->set_campaign_agents($campaign_id, $staff_ids);
        echo json_encode(['success' => (bool) $ok]);
    }

    /**
     * AJAX: Get campaign agents list.
     */
    public function get_campaign_agents()
    {
        if (!$this->input->is_ajax_request() || !is_admin()) {
            show_404();
        }
        $campaign_id = intval($this->input->get('campaign_id'));
        $agents = $this->Call_center_pro_model->get_campaign_agents($campaign_id);
        echo json_encode(['success' => true, 'agents' => $agents]);
    }

    // ══════════════════════════════════════════════════════════════════════════
    // ── CALLBACK PANEL ───────────────────────────────────────────────────────
    // ══════════════════════════════════════════════════════════════════════════

    /**
     * AJAX: Returns JSON for callback panel.
     */
    public function callbacks_panel()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false]);
            return;
        }

        $staff_id = is_admin() ? null : get_staff_user_id();

        echo json_encode([
            'success' => true,
            'today' => $this->Call_center_pro_model->get_callbacks_today($staff_id),
            'overdue' => $this->Call_center_pro_model->get_callbacks_overdue($staff_id),
        ]);
    }

    // ══════════════════════════════════════════════════════════════════════════
    // ── ADMIN CONTROL TOOLS ──────────────────────────────────────────────────
    // ══════════════════════════════════════════════════════════════════════════

    /**
     * AJAX: Reassign a single lead.
     */
    public function reassign_lead()
    {
        if (!$this->input->is_ajax_request() || !is_admin()) {
            show_404();
        }

        $lead_id = intval($this->input->post('lead_id'));
        $staff_id = intval($this->input->post('staff_id'));

        $ok = $this->Call_center_pro_model->reassign_lead($lead_id, $staff_id);
        echo json_encode([
            'success' => (bool) $ok,
            'message' => $ok ? _l('ccp_lead_reassigned') : _l('ccp_error_saving'),
        ]);
    }

    /**
     * AJAX: Bulk action on selected leads.
     * POST: action (assign_agent | move_stage | assign_campaign), lead_ids[], value
     */
    public function bulk_action()
    {
        if (!$this->input->is_ajax_request() || !is_admin()) {
            show_404();
        }

        $action = $this->input->post('action', true);
        $lead_ids = $this->input->post('lead_ids') ?: [];
        $value = $this->input->post('value', true);

        if (empty($lead_ids) || empty($action) || $value === '' || $value === null) {
            echo json_encode(['success' => false, 'error' => _l('ccp_select_items')]);
            return;
        }

        $count = 0;
        switch ($action) {
            case 'assign_agent':
                $count = $this->Call_center_pro_model->bulk_assign_agent($lead_ids, intval($value));
                break;
            case 'move_stage':
                $count = $this->Call_center_pro_model->bulk_move_stage($lead_ids, $value);
                break;
            case 'assign_campaign':
                $count = $this->Call_center_pro_model->bulk_assign_campaign($lead_ids, intval($value));
                break;
            default:
                echo json_encode(['success' => false, 'error' => 'Invalid action']);
                return;
        }

        echo json_encode([
            'success' => true,
            'message' => sprintf(_l('ccp_bulk_action_complete'), $count),
            'count' => $count,
        ]);
    }

    /**
     * AJAX: Agent performance summary for dashboard.
     */
    public function agent_performance()
    {
        if (!$this->input->is_ajax_request()) {
            show_404();
        }
        if (!is_staff_logged_in()) {
            echo json_encode(['success' => false]);
            return;
        }

        $data = $this->Call_center_pro_model->get_agent_performance_summary();
        echo json_encode(['success' => true, 'data' => $data]);
    }
}
