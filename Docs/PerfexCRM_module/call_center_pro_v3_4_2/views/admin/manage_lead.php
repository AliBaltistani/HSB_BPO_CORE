<?php
/**
 * Call Center Pro - Manage Lead (Add / Edit)
 * Follows Perfex CRM panel_s / render_input pattern.
 */
defined('BASEPATH') or exit('No direct script access allowed');

$is_edit = !empty($lead);
$cc_lead = $is_edit ? $lead : null;
$svc     = isset($service_type) ? $service_type : 'Insurance';
init_head();
?>
<div id="wrapper">
  <div class="content">

    <div class="row">
      <div class="col-md-12">
        <div class="tw-flex tw-justify-between tw-items-center tw-mb-4">
          <h4 class="tw-mt-0 tw-font-semibold">
            <i class="fa fa-<?php echo $is_edit ? 'pencil' : 'plus-circle'; ?>"></i>
            <?php echo $is_edit ? _l('ccp_edit_lead') : _l('ccp_add_lead'); ?>
          </h4>
          <div>
            <?php if ($is_edit && staff_can('delete', CCP_MODULE)) { ?>
            <a href="<?php echo admin_url(CCP_MODULE . '/delete/' . $lead->id); ?>"
               class="btn btn-danger btn-sm _delete mright5"
               data-confirm="<?php echo _l('confirm_action_prompt'); ?>">
              <i class="fa fa-trash"></i> <?php echo _l('delete'); ?>
            </a>
            <?php } ?>
            <a href="<?php echo admin_url(CCP_MODULE); ?>" class="btn btn-default btn-sm">
              <i class="fa fa-arrow-left"></i> <?php echo _l('ccp_back_to_pipeline'); ?>
            </a>
          </div>
        </div>
      </div>
    </div>

    <?php echo form_open(admin_url(CCP_MODULE . '/manage' . ($is_edit ? '/' . $lead->id : '')), ['id' => 'ccp-lead-form']); ?>
    <input type="hidden" name="service_type" value="<?php echo e($svc); ?>">

    <div class="row">
      <!-- Left Column: Lead Info -->
      <div class="col-md-8">
        <div class="panel_s">
          <div class="panel-heading">
            <h4 class="panel-title">
              <i class="fa fa-user"></i> <?php echo _l('ccp_lead_detail'); ?>
            </h4>
          </div>
          <div class="panel-body">

            <div class="row">
              <div class="col-md-6">
                <?php echo render_input('first_name', _l('ccp_first_name'),
                  ($is_edit && $cc_lead) ? $cc_lead->first_name : '', 'text', ['required' => true]); ?>
              </div>
              <div class="col-md-6">
                <?php echo render_input('last_name', _l('ccp_last_name'),
                  ($is_edit && $cc_lead) ? $cc_lead->last_name : ''); ?>
              </div>
            </div>

            <div class="row">
              <div class="col-md-6">
                <?php echo render_input('phone', _l('ccp_phone'),
                  $is_edit ? $lead->phonenumber : '', 'text', ['required' => true]); ?>
              </div>
              <div class="col-md-6">
                <?php echo render_input('email', _l('email'),
                  $is_edit ? $lead->email : '', 'email'); ?>
              </div>
            </div>

            <div class="row">
              <div class="col-md-6">
                <?php echo render_input('city', _l('ccp_city'),
                  $is_edit ? $lead->city : ''); ?>
              </div>
              <div class="col-md-6">
                <?php // sources = result_array => arrays with 'id', 'name'
                echo render_select('source', $sources, ['id', 'name'], _l('ccp_source'),
                  $is_edit ? $lead->source : '');
                ?>
              </div>
            </div>

            <hr class="hr-panel-heading" />

            <div class="row">
              <div class="col-md-6">
                <?php // staff = result_array => arrays with 'staffid', 'firstname', 'lastname'
                echo render_select('assigned', $staff, ['staffid', ['firstname', 'lastname']], _l('ccp_assigned_agent'),
                  $is_edit ? $lead->assigned : '');
                ?>
              </div>
              <div class="col-md-6">
                <?php // campaigns = result() => objects with id, name
                // Convert to arrays for render_select
                $campaigns_arr = [];
                foreach ($campaigns as $c) {
                    $campaigns_arr[] = ['id' => $c->id, 'name' => $c->name];
                }
                echo render_select('campaign_id', $campaigns_arr, ['id', 'name'], _l('ccp_campaign'),
                  ($is_edit && isset($cc_lead->campaign_id)) ? $cc_lead->campaign_id : '');
                ?>
              </div>
            </div>

            <div class="row">
              <div class="col-md-6">
                <?php
                $stage_opts = [];
                foreach ($stages as $st) { $stage_opts[] = ['val' => $st, 'label' => $st]; }
                echo render_select('pipeline_stage', $stage_opts, ['val', 'label'], _l('ccp_pipeline_stage'),
                  ($is_edit && $cc_lead) ? $cc_lead->pipeline_stage : 'New Lead');
                ?>
              </div>
              <div class="col-md-6">
                <?php echo render_datetime_input('next_call_date', _l('ccp_next_call_date'),
                  ($is_edit && $cc_lead && $cc_lead->next_call_date) ? _dt($cc_lead->next_call_date) : ''); ?>
              </div>
            </div>

            <?php echo render_textarea('agent_comment', _l('ccp_comment'),
              ($is_edit && $cc_lead) ? $cc_lead->agent_comment : '', ['rows' => 3]); ?>

          </div>
        </div>
      </div>

      <!-- Right Column: Service-Specific Qualification -->
      <div class="col-md-4">

        <!-- Service Type Badge -->
        <div class="panel_s">
          <div class="panel-heading">
            <h4 class="panel-title"><i class="fa fa-cog"></i> <?php echo _l('ccp_service_type'); ?></h4>
          </div>
          <div class="panel-body">
            <?php
            $svc_icons = ['Energy' => 'fa-bolt', 'Insurance' => 'fa-shield', 'INPI' => 'fa-registered', 'Accounting' => 'fa-calculator'];
            foreach ($service_types as $key => $label) {
                if (!is_admin() && $key !== 'Insurance') continue;
                $active = ($svc === $key) ? 'btn-primary' : 'btn-default';
                $icon   = isset($svc_icons[$key]) ? $svc_icons[$key] : 'fa-cog';
            ?>
            <button type="button" class="btn <?php echo $active; ?> btn-sm mright5 mbot5 ccp-svc-switch-btn"
                    data-service="<?php echo e($key); ?>"
                    <?php echo ($svc === $key) ? 'disabled' : ''; ?>>
              <i class="fa <?php echo $icon; ?>"></i> <?php echo e($label); ?>
            </button>
            <?php } ?>
          </div>
        </div>

        <!-- Energy-Specific Fields -->
        <?php if ($svc === 'Energy') { ?>
        <div class="panel_s">
          <div class="panel-heading">
            <h4 class="panel-title"><i class="fa fa-bolt"></i> <?php echo _l('ccp_qualification'); ?></h4>
          </div>
          <div class="panel-body">
            <?php
            $proj_types = [
                ['val' => '', 'label' => _l('ccp_select')],
                ['val' => 'PAC', 'label' => _l('ccp_project_pac')],
                ['val' => 'Renovation', 'label' => _l('ccp_project_renovation')],
                ['val' => 'Other', 'label' => _l('ccp_project_other')],
            ];
            echo render_select('project_type', $proj_types, ['val', 'label'], _l('ccp_project_type'),
              ($is_edit && $cc_lead) ? $cc_lead->project_type : '');

            $house_types = [
                ['val' => '', 'label' => _l('ccp_select')],
                ['val' => 'House', 'label' => _l('ccp_housing_house')],
                ['val' => 'Apartment', 'label' => _l('ccp_housing_apartment')],
            ];
            echo render_select('housing_type', $house_types, ['val', 'label'], _l('ccp_housing_type'),
              ($is_edit && $cc_lead) ? $cc_lead->housing_type : '');

            echo render_input('surface', _l('ccp_surface'),
              ($is_edit && $cc_lead) ? $cc_lead->surface : '');

            $cats = [
                ['val' => 'BtoC', 'label' => _l('ccp_category_btoc')],
                ['val' => 'BtoB', 'label' => _l('ccp_category_btob')],
            ];
            echo render_select('category', $cats, ['val', 'label'], _l('ccp_category'),
              ($is_edit && $cc_lead) ? $cc_lead->category : 'BtoC');
            ?>
          </div>
        </div>
        <?php } ?>

        <!-- Insurance-Specific Fields -->
        <?php if ($svc === 'Insurance') { ?>
        <div class="panel_s">
          <div class="panel-heading">
            <h4 class="panel-title"><i class="fa fa-shield"></i> <?php echo _l('ccp_qualification'); ?></h4>
          </div>
          <div class="panel-body">
            <?php
            $ins_types = [
                ['val' => '', 'label' => _l('ccp_select')],
                ['val' => 'Health', 'label' => _l('ccp_insurance_health')],
                ['val' => 'Life', 'label' => _l('ccp_insurance_life')],
                ['val' => 'Auto', 'label' => _l('ccp_insurance_auto')],
                ['val' => 'Home', 'label' => _l('ccp_insurance_home')],
                ['val' => 'Professional', 'label' => _l('ccp_insurance_professional')],
            ];
            echo render_select('insurance_type', $ins_types, ['val', 'label'], _l('ccp_insurance_type'),
              ($is_edit && $cc_lead) ? $cc_lead->insurance_type : '');

            $client_types = [
                ['val' => '', 'label' => _l('ccp_select')],
                ['val' => 'Individual', 'label' => _l('ccp_client_individual')],
                ['val' => 'Business', 'label' => _l('ccp_client_business')],
            ];
            echo render_select('client_type', $client_types, ['val', 'label'], _l('ccp_client_type'),
              ($is_edit && $cc_lead) ? $cc_lead->client_type : '');

            echo render_input('age', _l('ccp_age'),
              ($is_edit && $cc_lead) ? $cc_lead->age : '', 'number');
            echo render_input('profession', _l('ccp_profession'),
              ($is_edit && $cc_lead) ? $cc_lead->profession : '');
            echo render_input('current_insurance', _l('ccp_current_insurance'),
              ($is_edit && $cc_lead) ? $cc_lead->current_insurance : '');
            echo render_date_input('contract_expiry_date', _l('ccp_contract_expiry'),
              ($is_edit && $cc_lead && $cc_lead->contract_expiry_date) ? _d($cc_lead->contract_expiry_date) : '');

            $levels = [
                ['val' => '', 'label' => _l('ccp_select')],
                ['val' => 'Low', 'label' => _l('ccp_priority_low')],
                ['val' => 'Medium', 'label' => _l('ccp_priority_medium')],
                ['val' => 'High', 'label' => _l('ccp_priority_high')],
            ];
            echo render_select('interest_level', $levels, ['val', 'label'], _l('ccp_interest_level'),
              ($is_edit && $cc_lead) ? $cc_lead->interest_level : '');
            echo render_select('priority', $levels, ['val', 'label'], _l('ccp_priority'),
              ($is_edit && $cc_lead) ? $cc_lead->priority : '');
            ?>
          </div>
        </div>
        <?php } ?>

        <!-- INPI-Specific Fields -->
        <?php if ($svc === 'INPI') { ?>
        <div class="panel_s">
          <div class="panel-heading">
            <h4 class="panel-title"><i class="fa fa-registered"></i> <?php echo _l('ccp_qualification'); ?></h4>
          </div>
          <div class="panel-body">
            <?php
            $inpi_types = [
                ['val' => '', 'label' => _l('ccp_select')],
                ['val' => 'Trademark', 'label' => _l('ccp_inpi_trademark')],
                ['val' => 'Patent', 'label' => _l('ccp_inpi_patent')],
                ['val' => 'Company Registration', 'label' => _l('ccp_inpi_company_reg')],
                ['val' => 'Other', 'label' => _l('ccp_inpi_other')],
            ];
            echo render_select('inpi_type', $inpi_types, ['val', 'label'], _l('ccp_inpi_type'),
              ($is_edit && $cc_lead) ? $cc_lead->inpi_type : '');
            echo render_input('company_name', _l('ccp_company_name'),
              ($is_edit && $cc_lead) ? $cc_lead->company_name : '');
            ?>
          </div>
        </div>
        <?php } ?>

        <!-- Accounting-Specific Fields -->
        <?php if ($svc === 'Accounting') { ?>
        <div class="panel_s">
          <div class="panel-heading">
            <h4 class="panel-title"><i class="fa fa-calculator"></i> <?php echo _l('ccp_qualification'); ?></h4>
          </div>
          <div class="panel-body">
            <?php
            $acct_types = [
                ['val' => '', 'label' => _l('ccp_select')],
                ['val' => 'Tax Filing', 'label' => _l('ccp_acct_tax')],
                ['val' => 'Payroll', 'label' => _l('ccp_acct_payroll')],
                ['val' => 'Audit', 'label' => _l('ccp_acct_audit')],
                ['val' => 'Advisory', 'label' => _l('ccp_acct_advisory')],
                ['val' => 'Other', 'label' => _l('ccp_acct_other')],
            ];
            echo render_select('accounting_type', $acct_types, ['val', 'label'], _l('ccp_accounting_type'),
              ($is_edit && $cc_lead) ? $cc_lead->accounting_type : '');
            echo render_input('company_name', _l('ccp_company_name'),
              ($is_edit && $cc_lead) ? $cc_lead->company_name : '');
            echo render_input('annual_revenue', _l('ccp_annual_revenue'),
              ($is_edit && $cc_lead) ? $cc_lead->annual_revenue : '');
            ?>
          </div>
        </div>
        <?php } ?>

      </div>
    </div>

    <!-- Submit Bar -->
    <div class="row">
      <div class="col-md-12">
        <div class="panel_s">
          <div class="panel-body text-right">
            <a href="<?php echo admin_url(CCP_MODULE); ?>" class="btn btn-default mright5">
              <i class="fa fa-times"></i> <?php echo _l('cancel'); ?>
            </a>
            <button type="submit" class="btn btn-primary" data-loading-text="<?php echo _l('wait_text'); ?>">
              <i class="fa fa-save"></i>
              <?php echo $is_edit ? _l('update') : _l('submit'); ?>
            </button>
          </div>
        </div>
      </div>
    </div>

    <?php echo form_close(); ?>

  </div>
</div>
<?php init_tail(); ?>
<script>
$(function() {
    // Service type switcher — changes hidden field and reloads qualification panel via POST
    $('.ccp-svc-switch-btn').on('click', function() {
        $('input[name="service_type"]').val($(this).data('service'));
        $.post(admin_url + 'call_center_pro/switch_service_type', {
            service_type: $(this).data('service')
        }, function() {
            window.location.reload();
        }, 'json');
    });
});
</script>
</body>
</html>
