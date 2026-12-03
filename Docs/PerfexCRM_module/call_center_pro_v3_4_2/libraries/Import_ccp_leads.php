<?php
defined('BASEPATH') or exit('No direct script access allowed');
require_once(APPPATH . 'libraries/import/App_import.php');

class Import_ccp_leads extends App_import
{
    protected $notImportableFields = [];

    protected $requiredFields = ['first_name'];

    protected $sources;

    protected $stages;

    /**
     * The CCP-specific fields in the order they appear in the CSV.
     * These are NOT real DB columns – they are virtual names we map manually.
     * Updated: includes service_type + Insurance qualification fields.
     */
    private $ccpFields = [
        'first_name',
        'last_name',
        'phone',
        'email',
        'city',
        'source',
        'pipeline_stage',
        'service_type',
        'campaign_id',
        // Energy fields
        'project_type',
        'housing_type',
        'surface',
        'category',
        // Insurance fields
        'insurance_type',
        'client_type',
        'age',
        'profession',
        'current_insurance',
        'contract_expiry_date',
        'interest_level',
        'priority',
        // INPI fields
        'inpi_type',
        'company_name',
        // Accounting fields
        'accounting_type',
        'annual_revenue',
        // Common
        'callback_datetime',
        'next_call_date',
        'agent_comment',
        'tags',
    ];

    public function __construct()
    {
        parent::__construct();

        $this->sources = $this->ci->db->get(db_prefix() . 'leads_sources')->result_array();
        $this->stages  = ccp_get_pipeline_stages();

        $this->addImportGuidelinesInfo(
            '<b>first_name</b> is the only required field. All other columns are optional.'
        );
        $this->addImportGuidelinesInfo(
            '<b>service_type</b> must be <b>Energy</b>, <b>Insurance</b>, <b>INPI</b>, or <b>Accounting</b>. If empty, defaults to the active service type.'
        );
        $this->addImportGuidelinesInfo(
            '<b>campaign_id</b> is the numeric ID of the campaign. If left empty, the fallback campaign selected below is used.'
        );
        $this->addImportGuidelinesInfo(
            '<b>source</b> can be the source name or numeric ID. If left empty the fallback value selected below is used.'
        );
        $first_stage = $this->stages[0] ?? 'Leads';
        $this->addImportGuidelinesInfo(
            '<b>pipeline_stage</b> must match a valid stage for the service type. If empty defaults to <b>' . $first_stage . '</b>.'
        );
        $this->addImportGuidelinesInfo(
            '<b>Energy fields:</b> project_type (' . implode(', ', array_keys(ccp_get_project_types())) . '), housing_type, surface (m²), category (BtoC/BtoB).'
        );
        $this->addImportGuidelinesInfo(
            '<b>Insurance fields:</b> insurance_type, client_type, age, profession, current_insurance, contract_expiry_date, interest_level, priority.'
        );
        $this->addImportGuidelinesInfo(
            '<b>INPI fields:</b> inpi_type (Trademark/Patent/Company Registration/Other), company_name.'
        );
        $this->addImportGuidelinesInfo(
            '<b>Accounting fields:</b> accounting_type (Tax Filing/Payroll/Audit/Advisory/Other), company_name, annual_revenue.'
        );
    }

    // ── Override: we define our own field list, not from DB columns ──────────
    public function getImportableDatabaseFields()
    {
        return $this->ccpFields;
    }

    public function getDatabaseFields()
    {
        return $this->ccpFields;
    }

    // ── Perform the import ──────────────────────────────────────────────────
    public function perform()
    {
        $this->initialize();

        $fields      = $this->ccpFields;
        $totalFields = count($fields);

        foreach ($this->getRows() as $rowNumber => $row) {
            $insert = [];
            for ($i = 0; $i < $totalFields; $i++) {
                $val = isset($row[$i]) ? $this->checkNullValueAddedByUser($row[$i]) : '';

                // first_name is required — fallback to "/"
                if ($fields[$i] == 'first_name' && empty($val)) {
                    $val = '/';
                } elseif ($fields[$i] == 'source') {
                    $val = $this->resolveSource($val);
                } elseif ($fields[$i] == 'pipeline_stage') {
                    $val = $this->resolveStage($val);
                } elseif ($fields[$i] == 'project_type') {
                    $val = $this->resolveProjectType($val);
                } elseif ($fields[$i] == 'housing_type') {
                    $val = $this->resolveHousingType($val);
                } elseif ($fields[$i] == 'category') {
                    $val = $this->resolveCategory($val);
                }

                $insert[$fields[$i]] = $val;
            }

            $insert = $this->trimInsertValues($insert);

            if (count($insert) == 0) {
                continue;
            }

            // Duplicate check on phone / email
            if ($this->isDuplicateLead($insert)) {
                continue;
            }

            $this->incrementImported();

            $id = null;

            if (!$this->isSimulation()) {
                // ── 1. Build core tblleads row ──────────────────────────────
                $fullName = trim(
                    ($insert['first_name'] ?? '') . ' ' . ($insert['last_name'] ?? '')
                );

                // Determine service type from CSV or fallback to active
                $svc = $this->resolveServiceType(isset($insert['service_type']) ? $insert['service_type'] : '');
                $first_stage = ccp_get_default_stage($svc);

                // Validate pipeline_stage against the correct service type stages
                $valid_stages = ccp_get_pipeline_stages($svc);
                $stage = (!empty($insert['pipeline_stage']) && in_array($insert['pipeline_stage'], $valid_stages))
                    ? $insert['pipeline_stage']
                    : $first_stage;

                $status_row = $this->ci->db
                    ->where('name', $stage)
                    ->get(db_prefix() . 'leads_status')->row();
                $status_id = $status_row ? $status_row->id : 1;

                $lead_data = [
                    'name'        => $fullName,
                    'phonenumber' => $insert['phone'] ?? '',
                    'email'       => $insert['email'] ?? '',
                    'city'        => $insert['city'] ?? '',
                    'source'      => intval($insert['source']),
                    'status'      => $status_id,
                    'dateadded'   => date('Y-m-d H:i:s'),
                    'addedfrom'   => get_staff_user_id(),
                    'lastcontact' => null,
                    'is_public'   => 0,
                    'country'     => 0,
                    'description' => '',
                    'address'     => '',
                ];

                // Assigned agent from fallback dropdown
                if ($this->ci->input->post('responsible')) {
                    $lead_data['assigned'] = $this->ci->input->post('responsible');
                }

                $tags = '';
                if (!empty($insert['tags'])) {
                    $tags = $insert['tags'];
                }

                $this->ci->db->insert(db_prefix() . 'leads', $lead_data);
                $id = $this->ci->db->insert_id();

                if ($id) {
                    // ── 2. Build ccp_leads extension row ──
                    $ext_data = [
                        'lead_id'           => $id,
                        'first_name'        => $insert['first_name'] ?? '',
                        'last_name'         => $insert['last_name'] ?? '',
                        'pipeline_stage'    => $stage,
                        'service_type'      => $svc,
                        'campaign_id'       => $this->resolveCampaignId(isset($insert['campaign_id']) ? $insert['campaign_id'] : ''),
                        // Energy fields
                        'project_type'      => !empty($insert['project_type']) ? $insert['project_type'] : null,
                        'housing_type'      => !empty($insert['housing_type']) ? $insert['housing_type'] : null,
                        'surface'           => !empty($insert['surface']) ? $insert['surface'] : null,
                        'category'          => !empty($insert['category']) ? $insert['category'] : 'BtoC',
                        // Insurance fields
                        'insurance_type'       => !empty($insert['insurance_type']) ? $insert['insurance_type'] : null,
                        'client_type'          => !empty($insert['client_type']) ? $insert['client_type'] : null,
                        'age'                  => !empty($insert['age']) ? intval($insert['age']) : null,
                        'profession'           => !empty($insert['profession']) ? $insert['profession'] : null,
                        'current_insurance'    => !empty($insert['current_insurance']) ? $insert['current_insurance'] : null,
                        'contract_expiry_date' => !empty($insert['contract_expiry_date']) ? $insert['contract_expiry_date'] : null,
                        'interest_level'       => !empty($insert['interest_level']) ? $insert['interest_level'] : null,
                        'priority'             => !empty($insert['priority']) ? $insert['priority'] : null,
                        // INPI fields
                        'inpi_type'         => !empty($insert['inpi_type']) ? $insert['inpi_type'] : null,
                        'company_name'      => !empty($insert['company_name']) ? $insert['company_name'] : null,
                        // Accounting fields
                        'accounting_type'   => !empty($insert['accounting_type']) ? $insert['accounting_type'] : null,
                        'annual_revenue'    => !empty($insert['annual_revenue']) ? $insert['annual_revenue'] : null,
                        // Common
                        'callback_datetime' => !empty($insert['callback_datetime']) ? $insert['callback_datetime'] : null,
                        'next_call_date'    => !empty($insert['next_call_date']) ? $insert['next_call_date'] : null,
                        'agent_comment'     => $insert['agent_comment'] ?? '',
                        'dateadded'         => date('Y-m-d H:i:s'),
                        'addedfrom'         => get_staff_user_id(),
                    ];
                    $this->ci->db->insert(db_prefix() . 'ccp_leads', $ext_data);

                    // Handle tags
                    if ($tags !== '') {
                        handle_tags_save($tags, $id, 'lead');
                    }

                    // Activity log
                    $this->ci->db->insert(db_prefix() . 'lead_activity_log', [
                        'leadid'          => $id,
                        'description'     => 'Imported via Call Center Pro CSV import.',
                        'additional_data' => '',
                        'date'            => date('Y-m-d H:i:s'),
                        'staffid'         => get_staff_user_id(),
                        'full_name'       => get_staff_full_name(get_staff_user_id()),
                        'custom_activity' => 1,
                    ]);
                }
            } else {
                $this->simulationData[$rowNumber] = $this->formatValuesForSimulation($insert);
            }

            if ($this->isSimulation() && $rowNumber >= $this->maxSimulationRows) {
                break;
            }
        }
    }

    // ── Helpers ──────────────────────────────────────────────────────────────

    protected function failureRedirectURL()
    {
        return admin_url('call_center_pro/import');
    }

    private function resolveSource($value)
    {
        if ($value === '' || is_null($value)) {
            return $this->ci->input->post('source') ?: 0;
        }
        foreach ($this->sources as $src) {
            if ($src['name'] == $value || $src['id'] == $value) {
                return $src['id'];
            }
        }
        return $this->ci->input->post('source') ?: 0;
    }

    private function resolveStage($value)
    {
        $value = trim($value);
        if ($value !== '' && in_array($value, $this->stages)) {
            return $value;
        }
        // Fallback from form dropdown or default
        $post_stage = $this->ci->input->post('pipeline_stage');
        if ($post_stage && in_array($post_stage, $this->stages)) {
            return $post_stage;
        }
        return ccp_get_pipeline_stages()[0] ?? 'Leads';
    }

    private function resolveServiceType($value)
    {
        $value = trim($value);
        $valid = array_keys(ccp_get_service_types());
        if ($value !== '' && in_array($value, $valid)) {
            return $value;
        }
        return ccp_get_active_service_type();
    }

    private function resolveProjectType($value)
    {
        $value = trim($value);
        $valid = ccp_get_project_types();
        if ($value !== '' && in_array($value, $valid)) {
            return $value;
        }
        // Fallback from form dropdown
        $post_val = $this->ci->input->post('project_type');
        if ($post_val && in_array($post_val, $valid)) {
            return $post_val;
        }
        return '';
    }

    private function resolveHousingType($value)
    {
        $value = trim($value);
        $valid = ccp_get_housing_types();
        if ($value !== '' && in_array($value, $valid)) {
            return $value;
        }
        return '';
    }

    private function resolveCategory($value)
    {
        $value = trim($value);
        $valid = ccp_get_categories();
        if ($value !== '' && in_array($value, $valid)) {
            return $value;
        }
        // Fallback from form dropdown
        $post_val = $this->ci->input->post('category');
        if ($post_val && in_array($post_val, $valid)) {
            return $post_val;
        }
        return 'BtoC';
    }

    private function resolveCampaignId($value)
    {
        $value = trim($value);
        if ($value !== '' && is_numeric($value)) {
            // Verify campaign exists
            $exists = $this->ci->db->where('id', intval($value))->get(db_prefix() . 'ccp_campaigns')->row();
            if ($exists) {
                return intval($value);
            }
        }
        // Fallback from form dropdown
        $post_val = $this->ci->input->post('campaign_id');
        if ($post_val && is_numeric($post_val)) {
            return intval($post_val);
        }
        return null;
    }

    private function isDuplicateLead($data)
    {
        // Check phone duplicate
        $phone = isset($data['phone']) ? trim($data['phone']) : '';
        if ($phone !== '') {
            if (total_rows(db_prefix() . 'leads', ['phonenumber' => $phone]) > 0) {
                return true;
            }
        }

        // Check email duplicate
        $email = isset($data['email']) ? trim($data['email']) : '';
        if ($email !== '') {
            if (total_rows(db_prefix() . 'leads', ['email' => $email]) > 0) {
                return true;
            }
        }

        return false;
    }

    private function formatValuesForSimulation($values)
    {
        foreach ($values as $column => $val) {
            if ($column == 'source' && !empty($val) && is_numeric($val)) {
                foreach ($this->sources as $src) {
                    if ($src['id'] == $val) {
                        $values[$column] = $src['name'];
                        break;
                    }
                }
            }
        }
        return $values;
    }

    // ── Sample data formatters ──────────────────────────────────────────────

    protected function first_name_formatSampleData()
    {
        return 'John';
    }

    protected function last_name_formatSampleData()
    {
        return 'Doe';
    }

    protected function phone_formatSampleData()
    {
        return '+1234567890';
    }

    protected function email_formatSampleData()
    {
        return 'john.doe@example.com';
    }

    protected function city_formatSampleData()
    {
        return 'Paris';
    }

    protected function source_formatSampleData()
    {
        return 'Google';
    }

    protected function pipeline_stage_formatSampleData()
    {
        return ccp_get_pipeline_stages()[0] ?? 'Leads';
    }

    protected function service_type_formatSampleData()
    {
        return 'Energy';
    }

    protected function project_type_formatSampleData()
    {
        return 'PAC';
    }

    protected function housing_type_formatSampleData()
    {
        return 'House';
    }

    protected function surface_formatSampleData()
    {
        return '120';
    }

    protected function category_formatSampleData()
    {
        return 'BtoC';
    }

    protected function insurance_type_formatSampleData()
    {
        return 'Health / Mutual';
    }

    protected function client_type_formatSampleData()
    {
        return 'Individual';
    }

    protected function age_formatSampleData()
    {
        return '35';
    }

    protected function profession_formatSampleData()
    {
        return 'Engineer';
    }

    protected function current_insurance_formatSampleData()
    {
        return 'AXA';
    }

    protected function contract_expiry_date_formatSampleData()
    {
        return date('Y-m-d', strtotime('+6 months'));
    }

    protected function interest_level_formatSampleData()
    {
        return 'Interested';
    }

    protected function priority_formatSampleData()
    {
        return 'High';
    }

    protected function callback_datetime_formatSampleData()
    {
        return date('Y-m-d H:i', strtotime('+2 days 10:00'));
    }

    protected function next_call_date_formatSampleData()
    {
        return date('Y-m-d', strtotime('+1 day'));
    }

    protected function agent_comment_formatSampleData()
    {
        return 'Imported lead notes';
    }

    protected function tags_formatSampleData()
    {
        return 'tag1,tag2';
    }

    protected function campaign_id_formatSampleData()
    {
        return '1';
    }

    protected function inpi_type_formatSampleData()
    {
        return 'Trademark';
    }

    protected function company_name_formatSampleData()
    {
        return 'Acme Corp';
    }

    protected function accounting_type_formatSampleData()
    {
        return 'Tax Filing';
    }

    protected function annual_revenue_formatSampleData()
    {
        return '500000';
    }
}
