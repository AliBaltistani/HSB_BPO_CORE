<?php
defined('BASEPATH') or exit('No direct script access allowed');

class Call_center_pro_model extends App_Model
{
    private $table_logs;
    private $table_ext;
    private $table_pbx;

    public function __construct()
    {
        parent::__construct();
        $this->table_logs = db_prefix() . 'ccp_call_logs';
        $this->table_ext  = db_prefix() . 'ccp_leads';
        $this->table_pbx  = db_prefix() . 'ccp_pbx_logs';
    }

    // ── PIPELINE / KANBAN ────────────────────────────────────────────────────

    /**
     * Get leads grouped by pipeline stage for the Kanban board.
     * Non-admin agents only see their own assigned leads.
     * Scoped by active service type.
     */
    public function get_pipeline_leads($service_type = null)
    {
        $svc = $service_type ?: ccp_get_active_service_type();
        $stages  = ccp_get_pipeline_stages($svc);
        $first_stage = ccp_get_default_stage($svc);

        $grouped = [];
        foreach ($stages as $stage) {
            $grouped[$stage] = [];
        }

        // Pre-fetch campaign IDs before building the query
        $staff_campaign_ids = [];
        if (!is_admin()) {
            $staff_campaign_ids = $this->get_staff_campaign_ids(get_staff_user_id(), $svc);
        }

        $this->db->select(
            db_prefix() . 'leads.id as lead_id, ' .
            db_prefix() . 'leads.name, ' .
            db_prefix() . 'leads.phonenumber, ' .
            db_prefix() . 'leads.email, ' .
            db_prefix() . 'leads.city, ' .
            db_prefix() . 'leads.source, ' .
            db_prefix() . 'leads.assigned, ' .
            db_prefix() . 'leads.dateadded, ' .
            db_prefix() . 'leads.lastcontact, ' .
            'IFNULL(' . $this->table_ext . '.pipeline_stage, "' . $this->db->escape_str($first_stage) . '") as pipeline_stage, ' .
            $this->table_ext . '.next_call_date, ' .
            $this->table_ext . '.callback_datetime, ' .
            $this->table_ext . '.project_type, ' .
            $this->table_ext . '.housing_type, ' .
            $this->table_ext . '.surface, ' .
            $this->table_ext . '.service_type, ' .
            $this->table_ext . '.insurance_type, ' .
            $this->table_ext . '.client_type, ' .
            $this->table_ext . '.interest_level, ' .
            $this->table_ext . '.priority, ' .
            'IFNULL(' . $this->table_ext . '.category, "BtoC") as category, ' .
            'IFNULL(' . $this->table_ext . '.first_name, SUBSTRING_INDEX(' . db_prefix() . 'leads.name, " ", 1)) as first_name, ' .
            'IFNULL(' . $this->table_ext . '.last_name, IF(LOCATE(" ", ' . db_prefix() . 'leads.name) > 0, SUBSTRING(' . db_prefix() . 'leads.name, LOCATE(" ", ' . db_prefix() . 'leads.name) + 1), "")) as last_name, ' .
            $this->table_ext . '.agent_comment'
        );
        $this->db->from(db_prefix() . 'leads');
        $this->db->join(
            $this->table_ext,
            $this->table_ext . '.lead_id = ' . db_prefix() . 'leads.id',
            'left'
        );

        // Filter by service type
        $this->_apply_service_type_filter($svc);

        if (!is_admin()) {
            $staff_id = get_staff_user_id();
            $this->db->group_start();
            $this->db->where(db_prefix() . 'leads.assigned', $staff_id);
            $this->db->or_where(db_prefix() . 'leads.addedfrom', $staff_id);
            $this->db->group_end();
            $cids = $staff_campaign_ids;
            $this->db->group_start();
            if (!empty($cids)) {
                $this->db->where_in($this->table_ext . '.campaign_id', $cids);
                $this->db->or_where($this->table_ext . '.campaign_id IS NULL', null, false);
            } else {
                $this->db->where($this->table_ext . '.campaign_id IS NULL', null, false);
            }
            $this->db->group_end();
        }

        $this->db->order_by($this->table_ext . '.next_call_date', 'ASC');
        $results = $this->db->get()->result();

        foreach ($results as $row) {
            $stage = $row->pipeline_stage ?: $first_stage;
            if (isset($grouped[$stage])) {
                $row->last_call_result = $this->get_last_call_result($row->lead_id);
                $row->agent_name       = $row->assigned ? get_staff_full_name($row->assigned) : '';
                $row->source_name      = '';
                if ($row->source) {
                    $src = $this->db->where('id', $row->source)->get(db_prefix() . 'leads_sources')->row();
                    $row->source_name = $src ? $src->name : '';
                }
                $grouped[$stage][] = $row;
            }
        }

        return $grouped;
    }

    /**
     * Get summary (count per stage), scoped by service type.
     */
    public function get_leads_summary($service_type = null)
    {
        $svc = $service_type ?: ccp_get_active_service_type();
        $stages  = ccp_get_pipeline_stages($svc);
        $first_stage = ccp_get_default_stage($svc);
        $summary = [];

        // Pre-fetch campaign IDs before the loop builds queries
        $staff_campaign_ids = [];
        if (!is_admin()) {
            $staff_campaign_ids = $this->get_staff_campaign_ids(get_staff_user_id(), $svc);
        }

        foreach ($stages as $stage) {
            $this->db->from(db_prefix() . 'leads');
            $this->db->join(
                $this->table_ext,
                $this->table_ext . '.lead_id = ' . db_prefix() . 'leads.id',
                'left'
            );

            $this->_apply_service_type_filter($svc);

            if ($stage === $first_stage) {
                $escaped_stage = $this->db->escape($first_stage);
                $this->db->where('IFNULL(' . $this->table_ext . '.pipeline_stage, ' . $escaped_stage . ') = ' . $escaped_stage, null, false);
            } else {
                $this->db->where($this->table_ext . '.pipeline_stage', $stage);
            }
            if (!is_admin()) {
                $sid = get_staff_user_id();
                $this->db->group_start();
                $this->db->where(db_prefix() . 'leads.assigned', $sid);
                $this->db->or_where(db_prefix() . 'leads.addedfrom', $sid);
                $this->db->group_end();
                $cids_sum = $staff_campaign_ids;
                $this->db->group_start();
                if (!empty($cids_sum)) {
                    $this->db->where_in($this->table_ext . '.campaign_id', $cids_sum);
                    $this->db->or_where($this->table_ext . '.campaign_id IS NULL', null, false);
                } else {
                    $this->db->where($this->table_ext . '.campaign_id IS NULL', null, false);
                }
                $this->db->group_end();
            }
            $count     = $this->db->count_all_results();
            $summary[] = [
                'name'  => $stage,
                'total' => $count,
                'color' => ccp_stage_color($stage),
            ];
        }

        return $summary;
    }

    /**
     * Update a lead's pipeline stage.
     */
    public function update_pipeline_stage($lead_id, $new_stage)
    {
        // Get the lead's service type to validate against correct stages
        $lead = $this->get_lead($lead_id);
        $svc = ($lead && !empty($lead->service_type)) ? $lead->service_type : ccp_get_active_service_type();
        $valid_stages = ccp_get_pipeline_stages($svc);

        if (!in_array($new_stage, $valid_stages)) {
            return false;
        }

        $this->ensure_ccp_row($lead_id);

        $this->db->where('lead_id', $lead_id);
        $this->db->update($this->table_ext, ['pipeline_stage' => $new_stage]);

        // Update native lead status to match
        $status_row = $this->db->where('name', $new_stage)->get(db_prefix() . 'leads_status')->row();
        if ($status_row) {
            $this->db->where('id', $lead_id);
            $this->db->update(db_prefix() . 'leads', [
                'status'             => $status_row->id,
                'last_status_change' => date('Y-m-d H:i:s'),
            ]);
        }

        $this->log_lead_activity(
            $lead_id,
            sprintf(_l('ccp_activity_stage_changed'), $new_stage)
        );

        return true;
    }

    // ── LEAD MANAGEMENT ──────────────────────────────────────────────────────

    /**
     * Create a new lead in both tblleads and ccp_leads.
     */
    public function add_lead($data)
    {
        $this->db->trans_start();

        $svc = isset($data['service_type']) && !empty($data['service_type']) ? $data['service_type'] : ccp_get_active_service_type();
        $first_stage = ccp_get_default_stage($svc);

        $status_row = $this->db->where('name', $first_stage)->get(db_prefix() . 'leads_status')->row();
        $status_id  = $status_row ? $status_row->id : 1;

        $lead_data = [
            'name'        => trim($data['first_name'] . ' ' . $data['last_name']),
            'phonenumber' => $data['phone'],
            'email'       => $data['email'],
            'city'        => $data['city'],
            'source'      => intval($data['source']),
            'assigned'    => intval($data['assigned']),
            'status'      => $status_id,
            'dateadded'   => date('Y-m-d H:i:s'),
            'addedfrom'   => get_staff_user_id(),
            'lastcontact' => null,
            'is_public'   => 0,
            'country'     => 0,
            'description' => '',
            'address'     => '',
        ];
        $this->db->insert(db_prefix() . 'leads', $lead_data);
        $lead_id = $this->db->insert_id();

        if (!$lead_id) {
            $this->db->trans_rollback();
            return false;
        }

        $ext_data = [
            'lead_id'           => $lead_id,
            'first_name'        => $data['first_name'],
            'last_name'         => $data['last_name'],
            'pipeline_stage'    => isset($data['pipeline_stage']) && $data['pipeline_stage'] != '' ? $data['pipeline_stage'] : $first_stage,
            'next_call_date'    => !empty($data['next_call_date']) ? $data['next_call_date'] : null,
            'callback_datetime' => !empty($data['callback_datetime']) ? $data['callback_datetime'] : null,
            'service_type'      => $svc,
            'agent_comment'     => isset($data['agent_comment']) ? $data['agent_comment'] : '',
            'dateadded'         => date('Y-m-d H:i:s'),
            'addedfrom'         => get_staff_user_id(),
            'campaign_id'       => !empty($data['campaign_id']) ? intval($data['campaign_id']) : null,
        ];

        // Energy-specific fields
        if ($svc === 'Energy') {
            $ext_data['project_type'] = isset($data['project_type']) ? $data['project_type'] : null;
            $ext_data['housing_type'] = isset($data['housing_type']) ? $data['housing_type'] : null;
            $ext_data['surface']      = isset($data['surface']) ? $data['surface'] : null;
            $ext_data['category']     = isset($data['category']) ? $data['category'] : 'BtoC';
        }

        // Insurance-specific fields
        if ($svc === 'Insurance') {
            $ext_data['insurance_type']       = isset($data['insurance_type']) ? $data['insurance_type'] : null;
            $ext_data['client_type']          = isset($data['client_type']) ? $data['client_type'] : null;
            $ext_data['age']                  = isset($data['age']) && $data['age'] !== '' ? intval($data['age']) : null;
            $ext_data['profession']           = isset($data['profession']) ? $data['profession'] : null;
            $ext_data['current_insurance']    = isset($data['current_insurance']) ? $data['current_insurance'] : null;
            $ext_data['contract_expiry_date'] = !empty($data['contract_expiry_date']) ? $data['contract_expiry_date'] : null;
            $ext_data['interest_level']       = isset($data['interest_level']) ? $data['interest_level'] : null;
            $ext_data['priority']             = isset($data['priority']) ? $data['priority'] : null;
        }

        // INPI-specific fields
        if ($svc === 'INPI') {
            $ext_data['inpi_type']    = isset($data['inpi_type']) ? $data['inpi_type'] : null;
            $ext_data['company_name'] = isset($data['company_name']) ? $data['company_name'] : null;
        }

        // Accounting-specific fields
        if ($svc === 'Accounting') {
            $ext_data['accounting_type'] = isset($data['accounting_type']) ? $data['accounting_type'] : null;
            $ext_data['company_name']    = isset($data['company_name']) ? $data['company_name'] : null;
            $ext_data['annual_revenue']  = isset($data['annual_revenue']) ? $data['annual_revenue'] : null;
        }

        $this->db->insert($this->table_ext, $ext_data);

        $this->log_lead_activity($lead_id, _l('ccp_activity_lead_created'));

        $this->db->trans_complete();

        if ($this->db->trans_status() === false) {
            return false;
        }

        return $lead_id;
    }

    /**
     * Update an existing lead.
     */
    public function update_lead($data, $lead_id)
    {
        $this->db->trans_start();

        // Get existing lead to determine service type
        $existing = $this->get_lead($lead_id);
        $svc = ($existing && !empty($existing->service_type)) ? $existing->service_type : ccp_get_active_service_type();

        $lead_data = [
            'name'        => trim($data['first_name'] . ' ' . $data['last_name']),
            'phonenumber' => $data['phone'],
            'email'       => $data['email'],
            'city'        => $data['city'],
            'source'      => intval($data['source']),
            'assigned'    => intval($data['assigned']),
        ];

        if (!empty($data['pipeline_stage'])) {
            $status_row = $this->db->where('name', $data['pipeline_stage'])->get(db_prefix() . 'leads_status')->row();
            if ($status_row) {
                $lead_data['status']             = $status_row->id;
                $lead_data['last_status_change'] = date('Y-m-d H:i:s');
            }
        }

        $this->db->where('id', $lead_id);
        $this->db->update(db_prefix() . 'leads', $lead_data);

        $first_stage = ccp_get_default_stage($svc);

        $ext_data = [
            'first_name'        => $data['first_name'],
            'last_name'         => $data['last_name'],
            'pipeline_stage'    => isset($data['pipeline_stage']) && $data['pipeline_stage'] != '' ? $data['pipeline_stage'] : $first_stage,
            'next_call_date'    => !empty($data['next_call_date']) ? $data['next_call_date'] : null,
            'callback_datetime' => !empty($data['callback_datetime']) ? $data['callback_datetime'] : null,
            'agent_comment'     => isset($data['agent_comment']) ? $data['agent_comment'] : '',
            'campaign_id'       => !empty($data['campaign_id']) ? intval($data['campaign_id']) : null,
        ];

        // Allow changing service type if explicitly provided
        if (isset($data['service_type']) && !empty($data['service_type'])) {
            $ext_data['service_type'] = $data['service_type'];
            $svc = $data['service_type'];
        }

        // Energy-specific fields
        if ($svc === 'Energy') {
            $ext_data['project_type'] = isset($data['project_type']) ? $data['project_type'] : null;
            $ext_data['housing_type'] = isset($data['housing_type']) ? $data['housing_type'] : null;
            $ext_data['surface']      = isset($data['surface']) ? $data['surface'] : null;
            $ext_data['category']     = isset($data['category']) ? $data['category'] : 'BtoC';
        }

        // Insurance-specific fields
        if ($svc === 'Insurance') {
            $ext_data['insurance_type']       = isset($data['insurance_type']) ? $data['insurance_type'] : null;
            $ext_data['client_type']          = isset($data['client_type']) ? $data['client_type'] : null;
            $ext_data['age']                  = isset($data['age']) && $data['age'] !== '' ? intval($data['age']) : null;
            $ext_data['profession']           = isset($data['profession']) ? $data['profession'] : null;
            $ext_data['current_insurance']    = isset($data['current_insurance']) ? $data['current_insurance'] : null;
            $ext_data['contract_expiry_date'] = !empty($data['contract_expiry_date']) ? $data['contract_expiry_date'] : null;
            $ext_data['interest_level']       = isset($data['interest_level']) ? $data['interest_level'] : null;
            $ext_data['priority']             = isset($data['priority']) ? $data['priority'] : null;
        }

        // INPI-specific fields
        if ($svc === 'INPI') {
            $ext_data['inpi_type']    = isset($data['inpi_type']) ? $data['inpi_type'] : null;
            $ext_data['company_name'] = isset($data['company_name']) ? $data['company_name'] : null;
        }

        // Accounting-specific fields
        if ($svc === 'Accounting') {
            $ext_data['accounting_type'] = isset($data['accounting_type']) ? $data['accounting_type'] : null;
            $ext_data['company_name']    = isset($data['company_name']) ? $data['company_name'] : null;
            $ext_data['annual_revenue']  = isset($data['annual_revenue']) ? $data['annual_revenue'] : null;
        }

        // Upsert: update if exists, insert if not
        $exists = $this->db->where('lead_id', $lead_id)->get($this->table_ext)->row();
        if ($exists) {
            $this->db->where('lead_id', $lead_id);
            $this->db->update($this->table_ext, $ext_data);
        } else {
            $ext_data['lead_id']      = $lead_id;
            $ext_data['service_type'] = $svc;
            $ext_data['dateadded']    = date('Y-m-d H:i:s');
            $ext_data['addedfrom']    = get_staff_user_id();
            $this->db->insert($this->table_ext, $ext_data);
        }

        $this->db->trans_complete();

        return $this->db->trans_status() !== false;
    }

    /**
     * Get a single lead with extension data (all columns).
     */
    public function get_lead($lead_id)
    {
        $this->db->select(
            db_prefix() . 'leads.*, ' .
            $this->table_ext . '.first_name, ' .
            $this->table_ext . '.last_name, ' .
            $this->table_ext . '.pipeline_stage, ' .
            $this->table_ext . '.next_call_date, ' .
            $this->table_ext . '.callback_datetime, ' .
            $this->table_ext . '.project_type, ' .
            $this->table_ext . '.housing_type, ' .
            $this->table_ext . '.surface, ' .
            'IFNULL(' . $this->table_ext . '.category, "BtoC") as category, ' .
            'IFNULL(' . $this->table_ext . '.service_type, "Energy") as service_type, ' .
            $this->table_ext . '.insurance_type, ' .
            $this->table_ext . '.client_type, ' .
            $this->table_ext . '.age, ' .
            $this->table_ext . '.profession, ' .
            $this->table_ext . '.current_insurance, ' .
            $this->table_ext . '.contract_expiry_date, ' .
            $this->table_ext . '.interest_level, ' .
            $this->table_ext . '.priority, ' .
            $this->table_ext . '.agent_comment, ' .
            $this->table_ext . '.inpi_type, ' .
            $this->table_ext . '.accounting_type, ' .
            $this->table_ext . '.company_name, ' .
            $this->table_ext . '.annual_revenue, ' .
            $this->table_ext . '.campaign_id'
        );
        $this->db->from(db_prefix() . 'leads');
        $this->db->join($this->table_ext, $this->table_ext . '.lead_id = ' . db_prefix() . 'leads.id', 'left');
        $this->db->where(db_prefix() . 'leads.id', $lead_id);

        $lead = $this->db->get()->row();

        if ($lead) {
            $lead->source_name = '';
            if ($lead->source) {
                $src = $this->db->where('id', $lead->source)->get(db_prefix() . 'leads_sources')->row();
                $lead->source_name = $src ? $src->name : '';
            }
        }

        return $lead;
    }

    /**
     * Delete a lead and its extension data + call logs + RDVs.
     */
    public function delete_lead($lead_id)
    {
        $this->db->trans_start();
        $this->db->where('lead_id', $lead_id)->delete($this->table_logs);
        $this->db->where('lead_id', $lead_id)->delete(db_prefix() . 'ccp_rdv');
        $this->db->where('lead_id', $lead_id)->delete($this->table_ext);
        $this->db->where('id', $lead_id)->delete(db_prefix() . 'leads');
        $this->db->trans_complete();

        return $this->db->trans_status() !== false;
    }

    // ── CALL LOG ─────────────────────────────────────────────────────────────

    /**
     * Log a call for a lead.
     */
    public function add_call_log($data)
    {
        $this->ensure_ccp_row(intval($data['lead_id']));

        $log_data = [
            'lead_id'     => intval($data['lead_id']),
            'call_date'   => $data['call_date'],
            'call_result' => $data['call_result'],
            'agent_note'  => isset($data['agent_note']) ? $data['agent_note'] : '',
            'staff_id'    => get_staff_user_id(),
            'extension'   => isset($data['extension']) ? $data['extension'] : $this->get_staff_extension(get_staff_user_id()),
            'dateadded'   => date('Y-m-d H:i:s'),
        ];
        $this->db->insert($this->table_logs, $log_data);
        $insert_id = $this->db->insert_id();

        if ($insert_id) {
            $this->log_lead_activity(
                $data['lead_id'],
                sprintf(_l('ccp_activity_call_logged'), $data['call_result']),
                $data['agent_note']
            );

            // Determine lead's service type for correct stage mapping
            $lead = $this->get_lead($data['lead_id']);
            $svc = ($lead && !empty($lead->service_type)) ? $lead->service_type : ccp_get_active_service_type();

            // Auto-move lead to matching pipeline stage
            $new_stage = ccp_result_to_stage($data['call_result'], $svc);
            $is_auto_cdr = isset($data['is_auto_cdr']) && $data['is_auto_cdr'];

            if ($new_stage) {
                if ($is_auto_cdr) {
                    // Softphone Auto-CDR fallback
                    if ($lead) {
                        $stages = ccp_get_pipeline_stages($svc);
                        $allowed_stages = [
                            isset($stages[0]) ? $stages[0] : ccp_get_default_stage($svc),
                            isset($stages[1]) ? $stages[1] : '',
                            isset($stages[3]) ? $stages[3] : '',
                            'Pistes',
                            'Leads'
                        ];

                        if (in_array($lead->pipeline_stage, $allowed_stages) || $lead->pipeline_stage === $new_stage) {
                            $this->update_pipeline_stage(intval($data['lead_id']), $new_stage);
                        }
                    }
                } else {
                    $this->update_pipeline_stage(intval($data['lead_id']), $new_stage);
                }
            }

            // Update next_call_date if provided (Callback result)
            if (!empty($data['next_call_date'])) {
                $this->db->where('lead_id', intval($data['lead_id']));
                $this->db->update($this->table_ext, ['next_call_date' => $data['next_call_date']]);
            } elseif ($data['call_result'] !== 'Callback') {
                // Clear next_call_date when a non-callback result is logged
                // This removes stale callbacks from the reminder panel
                $this->db->where('lead_id', intval($data['lead_id']));
                $this->db->update($this->table_ext, ['next_call_date' => null]);
            }

            // Update lastcontact on native lead
            $this->db->where('id', intval($data['lead_id']));
            $this->db->update(db_prefix() . 'leads', [
                'lastcontact' => $data['call_date'],
            ]);

            return $insert_id;
        }

        return false;
    }

    /**
     * Get call logs for a lead.
     */
    public function get_call_logs($lead_id)
    {
        $this->db->where('lead_id', $lead_id);
        if (!is_admin()) {
            $this->db->where('staff_id', get_staff_user_id());
        }
        return $this->db
            ->order_by('call_date', 'DESC')
            ->get($this->table_logs)
            ->result();
    }

    /**
     * Get PBX CDR logs for a lead.
     */
    public function get_pbx_logs_for_lead($lead_id)
    {
        return $this->db
            ->where('lead_id', $lead_id)
            ->order_by('call_date', 'DESC')
            ->get($this->table_pbx)
            ->result();
    }

    /**
     * Get the last call result for a lead.
     */
    public function get_last_call_result($lead_id)
    {
        $row = $this->db
            ->select('call_result')
            ->where('lead_id', $lead_id)
            ->order_by('call_date', 'DESC')
            ->limit(1)
            ->get($this->table_logs)
            ->row();

        return $row ? $row->call_result : '';
    }

    // ── AGENT VIEW ───────────────────────────────────────────────────────────

    /**
     * Get leads assigned to a specific agent, sorted by next call date.
     * Scoped by service type.
     */
    public function get_agent_leads($staff_id, $limit = 20, $offset = 0, $service_type = null, $search = '', $campaign_id = null)
    {
        $svc = $service_type ?: ccp_get_active_service_type();
        $stages = ccp_get_pipeline_stages($svc);
        $first_stage = ccp_get_default_stage($svc);

        // Pre-fetch campaign IDs BEFORE building the main query to avoid
        // CI3 query-builder state being flushed by the sub-query's ->get().
        $staff_campaign_ids = [];
        if (!is_admin()) {
            $staff_campaign_ids = $this->get_staff_campaign_ids($staff_id, $svc);
        }

        $this->db->select(
            db_prefix() . 'leads.id as lead_id, ' .
            db_prefix() . 'leads.name, ' .
            db_prefix() . 'leads.phonenumber, ' .
            db_prefix() . 'leads.email, ' .
            db_prefix() . 'leads.city, ' .
            db_prefix() . 'leads.source, ' .
            db_prefix() . 'leads.assigned, ' .
            db_prefix() . 'leads.dateadded, ' .
            'IFNULL(' . $this->table_ext . '.first_name, SUBSTRING_INDEX(' . db_prefix() . 'leads.name, " ", 1)) as first_name, ' .
            'IFNULL(' . $this->table_ext . '.last_name, IF(LOCATE(" ", ' . db_prefix() . 'leads.name) > 0, SUBSTRING(' . db_prefix() . 'leads.name, LOCATE(" ", ' . db_prefix() . 'leads.name) + 1), "")) as last_name, ' .
            'IFNULL(' . $this->table_ext . '.pipeline_stage, "' . $this->db->escape_str($first_stage) . '") as pipeline_stage, ' .
            $this->table_ext . '.next_call_date, ' .
            $this->table_ext . '.callback_datetime, ' .
            'IFNULL(' . $this->table_ext . '.service_type, "Energy") as service_type, ' .
            'IFNULL(' . $this->table_ext . '.category, "BtoC") as category, ' .
            $this->table_ext . '.insurance_type, ' .
            $this->table_ext . '.client_type, ' .
            $this->table_ext . '.interest_level, ' .
            $this->table_ext . '.priority, ' .
            $this->table_ext . '.agent_comment'
        );
        $this->db->from(db_prefix() . 'leads');
        $this->db->join(
            $this->table_ext,
            $this->table_ext . '.lead_id = ' . db_prefix() . 'leads.id',
            'left'
        );

        // Filter by service type
        $this->_apply_service_type_filter($svc);

        if (!is_admin()) {
            // Agents see leads assigned to them or created by them
            $this->db->group_start();
            $this->db->where(db_prefix() . 'leads.assigned', $staff_id);
            $this->db->or_where(db_prefix() . 'leads.addedfrom', $staff_id);
            $this->db->group_end();
            // Always enforce campaign scope
            $cids = $staff_campaign_ids;
            $this->db->group_start();
            if (!empty($cids)) {
                $this->db->where_in($this->table_ext . '.campaign_id', $cids);
                $this->db->or_where($this->table_ext . '.campaign_id IS NULL', null, false);
            } else {
                $this->db->where($this->table_ext . '.campaign_id IS NULL', null, false);
            }
            $this->db->group_end();
        }

        // Campaign filter (from agent or admin filter)
        if ($campaign_id) {
            $this->db->where($this->table_ext . '.campaign_id', $campaign_id);
        }

        // Exclude terminal stages (signed/closed + rejected) — agents see all active stages
        // JS handles disabling call/RDV buttons for post-RDV leads
        $terminal_map = [
            'Energy'     => ['Client Not Interested', 'Closed / Converted'],
            'Insurance'  => ['Signed', 'Rejected (Insurance)'],
            'INPI'       => ['Signed (INPI)', 'Rejected (INPI)'],
            'Accounting' => ['Client Signed', 'Rejected (Accounting)'],
        ];
        $terminal = isset($terminal_map[$svc]) ? $terminal_map[$svc] : $terminal_map['Energy'];
        $terminal_escaped = array_map([$this->db, 'escape'], $terminal);
        $this->db->where(
            'IFNULL(' . $this->table_ext . '.pipeline_stage, ' . $this->db->escape($first_stage) . ')
             NOT IN (' . implode(',', $terminal_escaped) . ')',
            null, false
        );

        // Server-side search filter
        if (!empty($search)) {
            $s = $this->db->escape_like_str(trim($search));
            $this->db->group_start();
            $this->db->like($this->table_ext . '.first_name', $s);
            $this->db->or_like($this->table_ext . '.last_name', $s);
            $this->db->or_like(db_prefix() . 'leads.phonenumber', $s);
            $this->db->or_like(db_prefix() . 'leads.email', $s);
            $this->db->group_end();
        }

        $this->db->order_by(
            'CASE
               WHEN ' . $this->table_ext . '.callback_datetime IS NOT NULL
                    AND ' . $this->table_ext . '.callback_datetime < NOW() THEN 0
               WHEN ' . $this->table_ext . '.callback_datetime IS NOT NULL THEN 1
               ELSE 2
             END ASC,
             ' . $this->table_ext . '.callback_datetime ASC,
             ' . db_prefix() . 'leads.dateadded DESC',
            '', false
        );
        $this->db->limit($limit, $offset);

        $leads = $this->db->get()->result();

        foreach ($leads as &$lead) {
            $lead->last_call_result = $this->get_last_call_result($lead->lead_id);
            $lead->source_name      = '';
            if ($lead->source) {
                $src = $this->db->where('id', $lead->source)->get(db_prefix() . 'leads_sources')->row();
                $lead->source_name = $src ? $src->name : '';
            }
        }

        return $leads;
    }

    /**
     * Count total agent leads (for pagination), scoped by service type.
     */
    public function count_agent_leads($staff_id, $service_type = null, $search = '', $campaign_id = null)
    {
        $svc = $service_type ?: ccp_get_active_service_type();
        $first_stage = ccp_get_default_stage($svc);

        // Pre-fetch campaign IDs before building the query
        $staff_campaign_ids = [];
        if (!is_admin()) {
            $staff_campaign_ids = $this->get_staff_campaign_ids($staff_id, $svc);
        }

        $this->db->from(db_prefix() . 'leads');
        $this->db->join(
            $this->table_ext,
            $this->table_ext . '.lead_id = ' . db_prefix() . 'leads.id',
            'left'
        );

        $this->_apply_service_type_filter($svc);

        if (!is_admin()) {
            $this->db->group_start();
            $this->db->where(db_prefix() . 'leads.assigned', $staff_id);
            $this->db->or_where(db_prefix() . 'leads.addedfrom', $staff_id);
            $this->db->group_end();
            $cids = $staff_campaign_ids;
            $this->db->group_start();
            if (!empty($cids)) {
                $this->db->where_in($this->table_ext . '.campaign_id', $cids);
                $this->db->or_where($this->table_ext . '.campaign_id IS NULL', null, false);
            } else {
                $this->db->where($this->table_ext . '.campaign_id IS NULL', null, false);
            }
            $this->db->group_end();
        }

        if ($campaign_id) {
            $this->db->where($this->table_ext . '.campaign_id', $campaign_id);
        }

        // Exclude terminal stages (signed/closed + rejected)
        $terminal_map = [
            'Energy'     => ['Client Not Interested', 'Closed / Converted'],
            'Insurance'  => ['Signed', 'Rejected (Insurance)'],
            'INPI'       => ['Signed (INPI)', 'Rejected (INPI)'],
            'Accounting' => ['Client Signed', 'Rejected (Accounting)'],
        ];
        $terminal = isset($terminal_map[$svc]) ? $terminal_map[$svc] : $terminal_map['Energy'];
        $terminal_escaped = array_map([$this->db, 'escape'], $terminal);
        $this->db->where(
            'IFNULL(' . $this->table_ext . '.pipeline_stage, ' . $this->db->escape($first_stage) . ')
             NOT IN (' . implode(',', $terminal_escaped) . ')',
            null, false
        );

        // Server-side search filter
        if (!empty($search)) {
            $s = $this->db->escape_like_str(trim($search));
            $this->db->group_start();
            $this->db->like($this->table_ext . '.first_name', $s);
            $this->db->or_like($this->table_ext . '.last_name', $s);
            $this->db->or_like(db_prefix() . 'leads.phonenumber', $s);
            $this->db->or_like(db_prefix() . 'leads.email', $s);
            $this->db->group_end();
        }

        return $this->db->count_all_results();
    }

    /**
     * Ensure a ccp_leads row exists for a given lead_id. Auto-creates with defaults if missing.
     */
    public function ensure_ccp_row($lead_id)
    {
        $exists = $this->db->where('lead_id', $lead_id)->get($this->table_ext)->row();
        if (!$exists) {
            $lead = $this->db->where('id', $lead_id)->get(db_prefix() . 'leads')->row();
            if ($lead) {
                $name_parts = explode(' ', $lead->name, 2);
                $svc = ccp_get_active_service_type();
                $first_stage = ccp_get_default_stage($svc);
                $this->db->insert($this->table_ext, [
                    'lead_id'        => $lead_id,
                    'first_name'     => $name_parts[0],
                    'last_name'      => isset($name_parts[1]) ? $name_parts[1] : '',
                    'pipeline_stage' => $first_stage,
                    'service_type'   => $svc,
                    'dateadded'      => date('Y-m-d H:i:s'),
                    'addedfrom'      => get_staff_user_id(),
                ]);
            }
        }
    }

    // ── PBX / CDR ────────────────────────────────────────────────────────────

    /**
     * Save or update a PBX call log record (from CDR sync).
     */
    public function save_pbx_log($data)
    {
        $exists = $this->db
            ->where('uniqueid', $data['uniqueid'])
            ->get($this->table_pbx)->row();

        if ($exists) {
            $this->db->where('uniqueid', $data['uniqueid']);
            $this->db->update($this->table_pbx, $data);
            return false;
        }

        $this->db->insert($this->table_pbx, $data);
        return true;
    }

    /**
     * Find a lead by phone number (fuzzy last-7-digit match).
     */
    public function find_lead_by_phone($phone)
    {
        if (empty($phone)) {
            return null;
        }

        $clean_phone = preg_replace('/[^0-9]/', '', $phone);
        $search      = substr($clean_phone, -7);

        if (empty($search)) {
            return null;
        }

        $this->db->where(
            "REPLACE(REPLACE(REPLACE(REPLACE(phonenumber, ' ', ''), '-', ''), '(', ''), ')', '') LIKE '%" .
            $this->db->escape_like_str($search) . "%'"
        );
        return $this->db->get(db_prefix() . 'leads')->row();
    }

    /**
     * Find a contact by phone number (fuzzy last-7-digit match).
     */
    public function find_contact_by_phone($phone)
    {
        if (empty($phone)) {
            return null;
        }

        $clean_phone = preg_replace('/[^0-9]/', '', $phone);
        $search      = substr($clean_phone, -7);

        if (empty($search)) {
            return null;
        }

        $this->db->where(
            "REPLACE(REPLACE(REPLACE(REPLACE(phonenumber, ' ', ''), '-', ''), '(', ''), ')', '') LIKE '%" .
            $this->db->escape_like_str($search) . "%'"
        );
        return $this->db->get(db_prefix() . 'contacts')->row();
    }

    /**
     * Add a note to a lead's activity log.
     */
    public function add_lead_note($lead_id, $note)
    {
        return $this->db->insert(db_prefix() . 'lead_activity_log', [
            'leadid'      => $lead_id,
            'description' => $note,
            'additional_data' => '',
            'date'        => date('Y-m-d H:i:s'),
            'staffid'     => get_staff_user_id() ?: 0,
            'full_name'   => get_staff_full_name(get_staff_user_id() ?: 0),
            'custom_activity' => 1,
        ]);
    }

    /**
     * Add a note to a contact's client record.
     */
    public function add_contact_note($contact_id, $note)
    {
        $contact = $this->db->select('userid')
            ->where('id', $contact_id)
            ->get(db_prefix() . 'contacts')->row();

        if (!$contact) {
            return false;
        }

        return $this->db->insert(db_prefix() . 'notes', [
            'rel_id'      => $contact->userid,
            'rel_type'    => 'customer',
            'description' => $note,
            'addedfrom'   => get_staff_user_id() ?: 0,
            'dateadded'   => date('Y-m-d H:i:s'),
        ]);
    }

    /**
     * Get recent PBX logs.
     */
    public function get_recent_pbx_logs($limit = 50)
    {
        return $this->db
            ->order_by('call_date', 'DESC')
            ->limit($limit)
            ->get($this->table_pbx)
            ->result();
    }

    // ── HELPERS ──────────────────────────────────────────────────────────────

    /**
     * Get all lead sources.
     */
    public function get_lead_sources()
    {
        $this->db->order_by('name', 'asc');
        return $this->db->get(db_prefix() . 'leads_sources')->result_array();
    }

    /**
     * Get all active staff members.
     */
    public function get_staff_members()
    {
        return $this->db
            ->where('active', 1)
            ->get(db_prefix() . 'staff')
            ->result_array();
    }

    /**
     * Log activity to the native lead_activity_log table.
     */
    public function log_lead_activity($lead_id, $description, $additional_data = '')
    {
        $this->db->insert(db_prefix() . 'lead_activity_log', [
            'leadid'          => $lead_id,
            'description'     => $description,
            'additional_data' => $additional_data,
            'date'            => date('Y-m-d H:i:s'),
            'staffid'         => get_staff_user_id(),
            'full_name'       => get_staff_full_name(get_staff_user_id()),
            'custom_activity' => 1,
        ]);
    }

    // ── STAFF EXTENSIONS ────────────────────────────────────────────────────

    public function get_staff_extension($staff_id)
    {
        $row = $this->db->where('staff_id', $staff_id)
            ->get(db_prefix() . 'ccp_staff_extensions')
            ->row();
        return $row ? $row->extension : null;
    }

    public function save_staff_extension($staff_id, $extension)
    {
        $existing = $this->db->where('staff_id', $staff_id)
            ->get(db_prefix() . 'ccp_staff_extensions')
            ->row();

        $extension = trim($extension);

        if ($existing) {
            $this->db->where('staff_id', $staff_id);
            return $this->db->update(db_prefix() . 'ccp_staff_extensions', [
                'extension' => $extension,
            ]);
        }

        return $this->db->insert(db_prefix() . 'ccp_staff_extensions', [
            'staff_id'  => $staff_id,
            'extension' => $extension,
        ]);
    }

    public function delete_staff_extension($staff_id)
    {
        $this->db->where('staff_id', $staff_id);
        return $this->db->delete(db_prefix() . 'ccp_staff_extensions');
    }

    public function get_all_staff_extensions()
    {
        return $this->db
            ->select('se.id, se.staff_id, se.extension, s.firstname, s.lastname, ca.campaign_id, c.name as campaign_name')
            ->from(db_prefix() . 'ccp_staff_extensions as se')
            ->join(db_prefix() . 'staff as s', 's.staffid = se.staff_id', 'left')
            ->join(db_prefix() . 'ccp_campaign_agents as ca', 'ca.staff_id = se.staff_id', 'left')
            ->join(db_prefix() . 'ccp_campaigns as c', 'c.id = ca.campaign_id', 'left')
            ->order_by('s.firstname', 'ASC')
            ->get()
            ->result_array();
    }

    // ── RDV (Rendez-vous) ────────────────────────────────────────────────────

    /**
     * Schedule a new RDV for a lead.
     * Automatically sets lead status to the appropriate RDV stage.
     */
    public function add_rdv($data)
    {
        $rdv = [
            'lead_id'           => intval($data['lead_id']),
            'rdv_date'          => $data['rdv_date'],
            'team'              => $data['team'],
            'intervention_type' => isset($data['intervention_type']) ? $data['intervention_type'] : '',
            'notes'             => isset($data['notes']) ? $data['notes'] : '',
            'staff_id'          => get_staff_user_id(),
            'dateadded'         => date('Y-m-d H:i:s'),
        ];
        $this->db->insert(db_prefix() . 'ccp_rdv', $rdv);
        $id = $this->db->insert_id();

        if ($id) {
            // Note: Pipeline stage update is handled by the controller plan_rdv()
            // to avoid conflicting double-set with service-type-specific logic.
            $this->log_lead_activity(
                $data['lead_id'],
                sprintf(_l('ccp_activity_rdv_created'), isset($data['intervention_type']) ? $data['intervention_type'] : $data['team'])
            );
        }

        return $id;
    }

    /**
     * Get all RDVs for a lead.
     */
    public function get_lead_rdv($lead_id)
    {
        return $this->db
            ->where('lead_id', $lead_id)
            ->order_by('rdv_date', 'ASC')
            ->get(db_prefix() . 'ccp_rdv')
            ->result();
    }

    /**
     * Delete an RDV.
     */
    public function delete_rdv($id)
    {
        $rdv = $this->db->where('id', $id)->get(db_prefix() . 'ccp_rdv')->row();
        if ($rdv) {
            $this->db->where('id', $id)->delete(db_prefix() . 'ccp_rdv');
            $this->log_lead_activity(
                $rdv->lead_id,
                _l('ccp_activity_rdv_deleted')
            );
            return true;
        }
        return false;
    }

    // ── DASHBOARD ────────────────────────────────────────────────────────────

    /**
     * Apply period filter to the query builder.
     */
    private function _apply_period_filter($period, $col = 'call_date', $from = '', $to = '')
    {
        switch ($period) {
            case 'custom':
                if ($from != '') {
                    $this->db->where('DATE(' . $col . ') >=', ccp_to_sql_date($from));
                }
                if ($to != '') {
                    $this->db->where('DATE(' . $col . ') <=', ccp_to_sql_date($to));
                }
                break;
            case 'week':
                $this->db->where('DATE(' . $col . ') >=', date('Y-m-d', strtotime('monday this week')));
                $this->db->where('DATE(' . $col . ') <=', date('Y-m-d', strtotime('sunday this week')));
                break;
            case 'month':
                $this->db->where('MONTH(' . $col . ')', date('m'));
                $this->db->where('YEAR(' . $col . ')', date('Y'));
                break;
            case 'today':
            default:
                $this->db->where('DATE(' . $col . ')', date('Y-m-d'));
                break;
        }
    }

    /**
     * Apply staff scope: restrict to a specific agent or to own data for non-admin.
     */
    private function _apply_staff_scope($staff_id = null, $table = '')
    {
        $col = ($table ? $table . '.' : '') . 'staff_id';
        if ($staff_id !== null) {
            $this->db->where($col, $staff_id);
        } elseif (!is_admin()) {
            $this->db->where($col, get_staff_user_id());
        }
    }

    /**
     * Apply service type filter on ccp_leads join.
     */
    private function _apply_service_type_filter($service_type, $table_alias = '')
    {
        $tbl = $table_alias ?: $this->table_ext;
        $escaped = $this->db->escape($service_type);
        $this->db->where('IFNULL(' . $tbl . '.service_type, \'Energy\') = ' . $escaped, null, false);
    }

    /**
     * Apply service type filter for dashboard queries that join through leads.
     */
    private function _apply_dashboard_service_filter($service_type, $logs_tbl)
    {
        if ($service_type) {
            $this->db->join(
                $this->table_ext . ' as ccp_ext_dash',
                'ccp_ext_dash.lead_id = ' . $logs_tbl . '.lead_id',
                'left'
            );
            $escaped_svc = $this->db->escape($service_type);
            $this->db->where('IFNULL(ccp_ext_dash.service_type, \'Energy\') = ' . $escaped_svc, null, false);
        }
    }

    /**
     * KPI summary for dashboard cards.
     * Returns: total_calls, total_contacts, total_interested, total_rdv, total_signed, conversion_rate
     */
    public function get_kpi_summary($staff_id = null, $period = 'today', $from_date = '', $to_date = '', $service_type = null, $insurance_type = '', $campaign_id = null)
    {
        $svc = $service_type ?: ccp_get_active_service_type();
        $leads_tbl = db_prefix() . 'leads';
        $logs_tbl  = $this->table_logs;
        $rdv_tbl   = db_prefix() . 'ccp_rdv';

        // ── total_calls ─────────────────────────────────────────────
        $this->db->select('COUNT(*) as cnt');
        $this->db->from($logs_tbl);
        $this->db->join($leads_tbl, $leads_tbl . '.id = ' . $logs_tbl . '.lead_id', 'left');
        $this->db->join($this->table_ext, $this->table_ext . '.lead_id = ' . $logs_tbl . '.lead_id', 'left');
        $this->_apply_service_type_filter($svc);
        if (!empty($insurance_type)) { $this->db->where($this->table_ext . '.insurance_type', $insurance_type); }
        if (!empty($campaign_id)) { $this->db->where($this->table_ext . '.campaign_id', $campaign_id); }
        $this->_apply_period_filter($period, $logs_tbl . '.call_date', $from_date, $to_date);
        $this->_apply_staff_scope($staff_id, $logs_tbl);
        $total_calls = (int) $this->db->get()->row()->cnt;

        // ── total_contacts ──────────────────────────────────────────
        $this->db->select('COUNT(*) as cnt');
        $this->db->from($logs_tbl);
        $this->db->join($leads_tbl, $leads_tbl . '.id = ' . $logs_tbl . '.lead_id', 'left');
        $this->db->join($this->table_ext, $this->table_ext . '.lead_id = ' . $logs_tbl . '.lead_id', 'left');
        $this->_apply_service_type_filter($svc);
        if (!empty($insurance_type)) { $this->db->where($this->table_ext . '.insurance_type', $insurance_type); }
        if (!empty($campaign_id)) { $this->db->where($this->table_ext . '.campaign_id', $campaign_id); }
        // Count only real engagement results (not No Answer, not Callback)
        $contact_results_map = [
            'Energy'     => ['Interested', 'Appointment Booked', 'Not Interested'],
            'Insurance'  => ['Interested', 'Not Interested', 'RDV Booked'],
            'INPI'       => ['Interested', 'Not Interested', 'RDV Booked'],
            'Accounting' => ['Interested', 'Not Interested', 'Proposal Requested'],
        ];
        $contact_results = isset($contact_results_map[$svc]) ? $contact_results_map[$svc] : $contact_results_map['Energy'];
        $this->db->where_in($logs_tbl . '.call_result', $contact_results);
        $this->_apply_period_filter($period, $logs_tbl . '.call_date', $from_date, $to_date);
        $this->_apply_staff_scope($staff_id, $logs_tbl);
        $total_contacts = (int) $this->db->get()->row()->cnt;

        // ── total_interested ────────────────────────────────────────
        $interested_map = [
            'Energy'     => ['Interested', 'Appointment Booked'],
            'Insurance'  => ['Interested', 'RDV Booked'],
            'INPI'       => ['Interested', 'RDV Booked'],
            'Accounting' => ['Interested', 'Proposal Requested'],
        ];
        $interested_results = isset($interested_map[$svc]) ? $interested_map[$svc] : $interested_map['Energy'];
        $this->db->select('COUNT(*) as cnt');
        $this->db->from($logs_tbl);
        $this->db->join($leads_tbl, $leads_tbl . '.id = ' . $logs_tbl . '.lead_id', 'left');
        $this->db->join($this->table_ext, $this->table_ext . '.lead_id = ' . $logs_tbl . '.lead_id', 'left');
        $this->_apply_service_type_filter($svc);
        if (!empty($insurance_type)) { $this->db->where($this->table_ext . '.insurance_type', $insurance_type); }
        if (!empty($campaign_id)) { $this->db->where($this->table_ext . '.campaign_id', $campaign_id); }
        $this->db->where_in($logs_tbl . '.call_result', $interested_results);
        $this->_apply_period_filter($period, $logs_tbl . '.call_date', $from_date, $to_date);
        $this->_apply_staff_scope($staff_id, $logs_tbl);
        $total_interested = (int) $this->db->get()->row()->cnt;

        // ── total_rdv ───────────────────────────────────────────────
        $this->db->select('COUNT(*) as cnt');
        $this->db->from($rdv_tbl);
        $this->db->join($leads_tbl, $leads_tbl . '.id = ' . $rdv_tbl . '.lead_id', 'left');
        $this->db->join($this->table_ext, $this->table_ext . '.lead_id = ' . $rdv_tbl . '.lead_id', 'left');
        $this->_apply_service_type_filter($svc);
        if (!empty($insurance_type)) { $this->db->where($this->table_ext . '.insurance_type', $insurance_type); }
        if (!empty($campaign_id)) { $this->db->where($this->table_ext . '.campaign_id', $campaign_id); }
        $this->_apply_period_filter($period, $rdv_tbl . '.dateadded', $from_date, $to_date);
        $this->_apply_staff_scope($staff_id, $rdv_tbl);
        $total_rdv = (int) $this->db->get()->row()->cnt;

        // ── total_signed (leads in terminal/success stage) ─────────
        $total_signed = 0;
        $signed_stage_map = [
            'Insurance'  => 'Signed',
            'INPI'       => 'Signed (INPI)',
            'Accounting' => 'Client Signed',
        ];
        if (isset($signed_stage_map[$svc])) {
            $this->db->select('COUNT(*) as cnt');
            $this->db->from($this->table_ext);
            $this->db->join($leads_tbl, $leads_tbl . '.id = ' . $this->table_ext . '.lead_id', 'left');
            $this->db->where($this->table_ext . '.service_type', $svc);
            if ($svc === 'Insurance' && !empty($insurance_type)) {
                $this->db->where($this->table_ext . '.insurance_type', $insurance_type);
            }
            if (!empty($campaign_id)) { $this->db->where($this->table_ext . '.campaign_id', $campaign_id); }
            $this->db->where($this->table_ext . '.pipeline_stage', $signed_stage_map[$svc]);
            if ($staff_id !== null) {
                $this->db->group_start();
                $this->db->where($leads_tbl . '.assigned', $staff_id);
                $this->db->or_where($leads_tbl . '.addedfrom', $staff_id);
                $this->db->group_end();
            } elseif (!is_admin()) {
                $this->db->group_start();
                $this->db->where($leads_tbl . '.assigned', get_staff_user_id());
                $this->db->or_where($leads_tbl . '.addedfrom', get_staff_user_id());
                $this->db->group_end();
            }
            $total_signed = (int) $this->db->get()->row()->cnt;
        }

        // ── conversion_rate ─────────────────────────────────────────
        $conversion_rate = $total_calls > 0
            ? round(($total_rdv / $total_calls) * 100, 1)
            : 0;

        return [
            'total_calls'      => $total_calls,
            'total_contacts'   => $total_contacts,
            'total_interested' => $total_interested,
            'total_rdv'        => $total_rdv,
            'total_signed'     => $total_signed,
            'conversion_rate'  => $conversion_rate,
        ];
    }

    /**
     * Per-agent stats rows for the DataTable.
     */
    public function get_agent_stats($period = 'today', $staff_id = null, $from_date = '', $to_date = '', $service_type = null, $insurance_type = '', $campaign_id = null)
    {
        $svc = $service_type ?: ccp_get_active_service_type();
        $leads_tbl = db_prefix() . 'leads';
        $logs_tbl  = $this->table_logs;
        $rdv_tbl   = db_prefix() . 'ccp_rdv';
        $staff_tbl = db_prefix() . 'staff';

        // Build a list of staff IDs to iterate
        if ($staff_id !== null) {
            $staff_ids = [$staff_id];
        } elseif (!is_admin()) {
            $staff_ids = [get_staff_user_id()];
        } else {
            // All staff who have at least one call log in this period + service type
            $this->db->select('DISTINCT(' . $logs_tbl . '.staff_id) as sid');
            $this->db->from($logs_tbl);
            $this->db->join($this->table_ext, $this->table_ext . '.lead_id = ' . $logs_tbl . '.lead_id', 'left');
            $this->_apply_service_type_filter($svc);
            if (!empty($insurance_type)) { $this->db->where($this->table_ext . '.insurance_type', $insurance_type); }
            if (!empty($campaign_id)) { $this->db->where($this->table_ext . '.campaign_id', $campaign_id); }
            $this->_apply_period_filter($period, $logs_tbl . '.call_date', $from_date, $to_date);
            $this->db->where($logs_tbl . '.staff_id IS NOT NULL');
            $this->db->where($logs_tbl . '.staff_id !=', 0);
            $rows = $this->db->get()->result();
            $staff_ids = array_map(function ($r) { return (int) $r->sid; }, $rows);
        }

        $results = [];
        foreach ($staff_ids as $sid) {
            $stats = $this->get_kpi_summary($sid, $period, $from_date, $to_date, $svc, $insurance_type, $campaign_id);

            $agent = $this->db->select('firstname, lastname')
                ->where('staffid', $sid)
                ->get($staff_tbl)
                ->row();

            $name = $agent ? trim($agent->firstname . ' ' . $agent->lastname) : _l('ccp_no_data');

            $row = [
                'staff_id'   => $sid,
                'staff_name' => $name,
                'calls'      => $stats['total_calls'],
                'contacts'   => $stats['total_contacts'],
                'interested' => $stats['total_interested'],
                'rdv_booked' => $stats['total_rdv'],
                'conversion' => $stats['conversion_rate'],
            ];

            // Add signed deals for Insurance
            if ($svc === 'Insurance') {
                $row['signed'] = $stats['total_signed'];
            }

            $results[] = $row;
        }

        return $results;
    }

    /**
     * Daily totals shortcut.
     */
    public function get_daily_totals($staff_id = null, $service_type = null)
    {
        $kpi = $this->get_kpi_summary($staff_id, 'today', '', '', $service_type);
        return [
            'calls_today'           => $kpi['total_calls'],
            'rdv_today'             => $kpi['total_rdv'],
            'conversion_rate_today' => $kpi['conversion_rate'],
        ];
    }

    // ══════════════════════════════════════════════════════════════════════════
    // ── CAMPAIGN SYSTEM ──────────────────────────────────────────────────────
    // ══════════════════════════════════════════════════════════════════════════

    /**
     * Get all campaigns.
     */
    public function get_campaigns($service_type = null)
    {
        if ($service_type) {
            $this->db->group_start();
            $this->db->where('service_type', $service_type);
            $this->db->or_where('service_type IS NULL');
            $this->db->group_end();
        }
        $this->db->order_by('name', 'ASC');
        return $this->db->get(db_prefix() . 'ccp_campaigns')->result();
    }

    /**
     * Get a single campaign.
     */
    public function get_campaign($id)
    {
        return $this->db->where('id', $id)->get(db_prefix() . 'ccp_campaigns')->row();
    }

    /**
     * Create a campaign.
     */
    public function add_campaign($data)
    {
        $this->db->insert(db_prefix() . 'ccp_campaigns', [
            'name'         => trim($data['name']),
            'description'  => isset($data['description']) ? $data['description'] : '',
            'service_type' => isset($data['service_type']) ? $data['service_type'] : null,
            'created_at'   => date('Y-m-d H:i:s'),
        ]);
        return $this->db->insert_id();
    }

    /**
     * Update a campaign.
     */
    public function update_campaign($id, $data)
    {
        $this->db->where('id', $id);
        return $this->db->update(db_prefix() . 'ccp_campaigns', [
            'name'         => trim($data['name']),
            'description'  => isset($data['description']) ? $data['description'] : '',
            'service_type' => isset($data['service_type']) ? $data['service_type'] : null,
        ]);
    }

    /**
     * Delete a campaign. Unlinks leads and removes agent assignments.
     */
    public function delete_campaign($id)
    {
        $this->db->trans_start();
        // Unlink leads
        $this->db->where('campaign_id', $id);
        $this->db->update($this->table_ext, ['campaign_id' => null]);
        // Remove agent assignments
        $this->db->where('campaign_id', $id)->delete(db_prefix() . 'ccp_campaign_agents');
        // Delete campaign
        $this->db->where('id', $id)->delete(db_prefix() . 'ccp_campaigns');
        $this->db->trans_complete();
        return $this->db->trans_status() !== false;
    }

    /**
     * Get agents assigned to a campaign.
     */
    public function get_campaign_agents($campaign_id)
    {
        return $this->db
            ->select('ca.staff_id, s.firstname, s.lastname')
            ->from(db_prefix() . 'ccp_campaign_agents as ca')
            ->join(db_prefix() . 'staff as s', 's.staffid = ca.staff_id', 'left')
            ->where('ca.campaign_id', $campaign_id)
            ->order_by('s.firstname', 'ASC')
            ->get()->result();
    }

    /**
     * Set agents for a campaign (replace all).
     */
    public function set_campaign_agents($campaign_id, $staff_ids)
    {
        $this->db->where('campaign_id', $campaign_id)->delete(db_prefix() . 'ccp_campaign_agents');
        if (!empty($staff_ids) && is_array($staff_ids)) {
            foreach ($staff_ids as $sid) {
                $sid = intval($sid);
                if ($sid > 0) {
                    $this->db->insert(db_prefix() . 'ccp_campaign_agents', [
                        'campaign_id' => $campaign_id,
                        'staff_id'    => $sid,
                    ]);
                }
            }
        }
        return true;
    }

    /**
     * Get campaign IDs assigned to a specific staff member.
     * Optionally filter by service_type for campaign isolation.
     */
    public function get_staff_campaign_ids($staff_id, $service_type = null)
    {
        $agents_tbl = db_prefix() . 'ccp_campaign_agents';
        $camps_tbl  = db_prefix() . 'ccp_campaigns';

        $this->db->select($agents_tbl . '.campaign_id');
        $this->db->from($agents_tbl);
        $this->db->where($agents_tbl . '.staff_id', $staff_id);

        if ($service_type) {
            $this->db->join($camps_tbl, $camps_tbl . '.id = ' . $agents_tbl . '.campaign_id', 'inner');
            $this->db->where($camps_tbl . '.service_type', $service_type);
        }

        $rows = $this->db->get()->result();
        return array_map(function ($r) { return (int)$r->campaign_id; }, $rows);
    }

    /**
     * Apply campaign-based access filter on queries that already have ccp_leads joined.
     * For non-admin: restrict to campaigns the agent is assigned to.
     * If $campaign_id is given (admin filter), restrict to that specific campaign.
     */
    public function apply_campaign_filter($campaign_id = null, $staff_id = null, $pre_fetched_cids = null, $service_type = null)
    {
        if ($campaign_id) {
            $this->db->where($this->table_ext . '.campaign_id', intval($campaign_id));
        } elseif (!is_admin() && $staff_id) {
            // Use pre-fetched IDs if available, otherwise fetch now (caller
            // must ensure this is not called mid-query-build without pre-fetch).
            $cids = $pre_fetched_cids !== null ? $pre_fetched_cids : $this->get_staff_campaign_ids($staff_id, $service_type);
            if (!empty($cids)) {
                $this->db->where_in($this->table_ext . '.campaign_id', $cids);
            }
            // If agent has no campaigns, we DON'T add extra filter — backward compatible
        }
    }

    // ══════════════════════════════════════════════════════════════════════════
    // ── CALLBACK & FOLLOW-UP PANEL ───────────────────────────────────────────
    // ══════════════════════════════════════════════════════════════════════════

    /**
     * Get today's callbacks: leads with next_call_date = today AND pipeline_stage = 'Call Back Needed'
     */
    public function get_callbacks_today($staff_id = null)
    {
        return $this->_get_callbacks('today', $staff_id);
    }

    /**
     * Get overdue callbacks: leads with next_call_date < today AND pipeline_stage = 'Call Back Needed'
     */
    public function get_callbacks_overdue($staff_id = null)
    {
        return $this->_get_callbacks('overdue', $staff_id);
    }

    /**
     * Internal callback query builder.
     * Shows any lead with a next_call_date set, excluding terminal/closed stages.
     */
    private function _get_callbacks($type, $staff_id = null)
    {
        // Terminal stages — callbacks from these are irrelevant
        $terminal_stages = [
            'Client Not Interested', 'Closed / Converted',
            'Signed', 'Rejected (Insurance)',
            'Signed (INPI)', 'Rejected (INPI)',
            'Client Signed', 'Rejected (Accounting)',
        ];

        $this->db->select(
            db_prefix() . 'leads.id as lead_id, ' .
            db_prefix() . 'leads.name, ' .
            db_prefix() . 'leads.phonenumber, ' .
            db_prefix() . 'leads.assigned, ' .
            $this->table_ext . '.next_call_date, ' .
            $this->table_ext . '.pipeline_stage, ' .
            $this->table_ext . '.service_type, ' .
            'IFNULL(' . $this->table_ext . '.first_name, SUBSTRING_INDEX(' . db_prefix() . 'leads.name, " ", 1)) as first_name, ' .
            'IFNULL(' . $this->table_ext . '.last_name, IF(LOCATE(" ", ' . db_prefix() . 'leads.name) > 0, SUBSTRING(' . db_prefix() . 'leads.name, LOCATE(" ", ' . db_prefix() . 'leads.name) + 1), "")) as last_name'
        );
        $this->db->from(db_prefix() . 'leads');
        $this->db->join($this->table_ext, $this->table_ext . '.lead_id = ' . db_prefix() . 'leads.id', 'inner');

        // Must have a next_call_date set
        $this->db->where($this->table_ext . '.next_call_date IS NOT NULL');
        $this->db->where($this->table_ext . '.next_call_date !=', '0000-00-00');

        // Exclude terminal/closed stages
        $this->db->where_not_in($this->table_ext . '.pipeline_stage', $terminal_stages);

        if ($type === 'today') {
            $this->db->where('DATE(' . $this->table_ext . '.next_call_date)', date('Y-m-d'));
        } else {
            $this->db->where('DATE(' . $this->table_ext . '.next_call_date) <', date('Y-m-d'));
        }

        // Filter by staff_id when provided (works for both admin and non-admin)
        if ($staff_id) {
            $this->db->group_start();
            $this->db->where(db_prefix() . 'leads.assigned', $staff_id);
            $this->db->or_where(db_prefix() . 'leads.addedfrom', $staff_id);
            $this->db->group_end();
        }

        $this->db->order_by($this->table_ext . '.next_call_date', 'ASC');
        $this->db->limit(50);
        $leads = $this->db->get()->result();

        foreach ($leads as &$lead) {
            $lead->agent_name = $lead->assigned ? get_staff_full_name($lead->assigned) : '—';
        }

        return $leads;
    }

    // ══════════════════════════════════════════════════════════════════════════
    // ── ADMIN CONTROL TOOLS ──────────────────────────────────────────────────
    // ══════════════════════════════════════════════════════════════════════════

    /**
     * Reassign a lead to a different agent.
     */
    public function reassign_lead($lead_id, $new_staff_id)
    {
        $this->db->where('id', $lead_id);
        $ok = $this->db->update(db_prefix() . 'leads', ['assigned' => intval($new_staff_id)]);
        if ($ok) {
            $this->log_lead_activity($lead_id, sprintf(_l('ccp_lead_reassigned') . ' → %s', get_staff_full_name($new_staff_id)));
        }
        return $ok;
    }

    /**
     * Bulk assign leads to an agent.
     */
    public function bulk_assign_agent($lead_ids, $staff_id)
    {
        if (empty($lead_ids)) return 0;
        $count = 0;
        foreach ($lead_ids as $lid) {
            $lid = intval($lid);
            if ($lid > 0) {
                $this->db->where('id', $lid)->update(db_prefix() . 'leads', ['assigned' => intval($staff_id)]);
                $count++;
            }
        }
        return $count;
    }

    /**
     * Bulk move leads to a pipeline stage.
     */
    public function bulk_move_stage($lead_ids, $stage)
    {
        if (empty($lead_ids)) return 0;
        $count = 0;
        foreach ($lead_ids as $lid) {
            $lid = intval($lid);
            if ($lid > 0) {
                $this->update_pipeline_stage($lid, $stage);
                $count++;
            }
        }
        return $count;
    }

    /**
     * Bulk assign leads to a campaign.
     */
    public function bulk_assign_campaign($lead_ids, $campaign_id)
    {
        if (empty($lead_ids)) return 0;
        $count = 0;
        $campaign_id = intval($campaign_id);
        foreach ($lead_ids as $lid) {
            $lid = intval($lid);
            if ($lid > 0) {
                $this->ensure_ccp_row($lid);
                $this->db->where('lead_id', $lid)->update($this->table_ext, ['campaign_id' => $campaign_id]);
                $count++;
            }
        }
        return $count;
    }

    /**
     * Agent performance summary rows for dashboard.
     * Returns per-agent: total_leads, calls_today, rdv_this_week.
     */
    public function get_agent_performance_summary()
    {
        $staff_tbl  = db_prefix() . 'staff';
        $leads_tbl  = db_prefix() . 'leads';
        $logs_tbl   = $this->table_logs;
        $rdv_tbl    = db_prefix() . 'ccp_rdv';

        // Get all active staff
        $staff_rows = $this->db->where('active', 1)->get($staff_tbl)->result();
        $results = [];

        foreach ($staff_rows as $s) {
            $sid = $s->staffid;

            // Total leads assigned
            $total_leads = $this->db
                ->where('assigned', $sid)
                ->count_all_results($leads_tbl);

            // Calls made today
            $calls_today = $this->db
                ->where('staff_id', $sid)
                ->where('DATE(call_date)', date('Y-m-d'))
                ->count_all_results($logs_tbl);

            // RDV booked this week
            $week_start = date('Y-m-d', strtotime('monday this week'));
            $week_end   = date('Y-m-d', strtotime('sunday this week'));
            $rdv_week = $this->db
                ->where('staff_id', $sid)
                ->where('DATE(dateadded) >=', $week_start)
                ->where('DATE(dateadded) <=', $week_end)
                ->count_all_results($rdv_tbl);

            if ($total_leads > 0 || $calls_today > 0 || $rdv_week > 0) {
                $results[] = [
                    'staff_id'      => $sid,
                    'staff_name'    => trim($s->firstname . ' ' . $s->lastname),
                    'total_leads'   => $total_leads,
                    'today_calls'   => $calls_today,
                    'week_rdv'      => $rdv_week,
                ];
            }
        }

        return $results;
    }

    /**
     * Get campaigns assigned to a specific agent.
     */
    public function get_agent_campaigns($staff_id)
    {
        $this->db->select('c.*');
        $this->db->from(db_prefix() . 'ccp_campaigns c');
        $this->db->join(db_prefix() . 'ccp_campaign_agents ca', 'ca.campaign_id = c.id');
        $this->db->where('ca.staff_id', $staff_id);
        return $this->db->get()->result();
    }
}
