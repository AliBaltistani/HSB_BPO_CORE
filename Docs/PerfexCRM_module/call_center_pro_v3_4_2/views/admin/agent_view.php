<?php defined('BASEPATH') or exit('No direct script access allowed'); ?>
<?php init_head(); ?>
<div id="wrapper">
  <div class="content">

    <div class="row">
      <div class="col-md-12">
        <div class="tw-flex tw-justify-between tw-items-center tw-mb-4">
          <h4 class="tw-mt-0 tw-font-semibold tw-flex tw-items-center">
            <img src="<?php echo module_dir_url(CCP_MODULE, 'assets/imgs/astraVoIP-logo.jpeg'); ?>" alt="Astra VoIP" style="height: 100px; margin-right: 12px; border-radius: 4px;">
            <?php echo _l('ccp_agent_view_title'); ?>
          </h4>
          <!-- Service Type / Campaign Switcher -->
          <div class="tw-flex tw-items-center">
            <?php if (!empty($active_campaign)) { ?>
              <span class="label label-info tw-text-sm tw-mr-2" style="font-size: 13px; padding: 6px 14px; display: inline-flex; align-items: center; gap: 6px;">
                <i class="fa fa-bullhorn"></i> <?php echo _l('ccp_campaign'); ?>: <strong><?php echo e($active_campaign->name); ?></strong>
              </span>
            <?php } else { ?>
              <span class="label label-default tw-text-sm tw-mr-2" style="font-size: 13px; padding: 6px 14px; display: inline-flex; align-items: center; gap: 6px;">
                <i class="fa fa-bullhorn"></i> <?php echo _l('ccp_campaign'); ?>: <strong><?php echo _l('ccp_all_campaigns'); ?></strong>
              </span>
            <?php } ?>

            <?php if (is_admin()) { ?>
            <div class="btn-group" role="group" id="ccp-service-switcher">
              <?php foreach ($service_types as $key => $label) { ?>
              <button type="button" class="btn <?php echo $service_type === $key ? 'btn-default ccp-svc-active' : 'btn-default'; ?> ccp-svc-btn" data-service="<?php echo e($key); ?>">
                <i class="fa <?php echo $key === 'Insurance' ? 'fa-shield' : ($key === 'INPI' ? 'fa-registered' : ($key === 'Accounting' ? 'fa-calculator' : 'fa-bolt')); ?>"></i> <?php echo e($label); ?>
              </button>
              <?php }  ?>
            </div>
            <?php } else if (!empty($agent_campaigns) && count($agent_campaigns) > 1) { ?>
            <div class="btn-group" role="group" id="ccp-agent-campaign-switcher">
              <?php foreach ($agent_campaigns as $camp) { ?>
              <button type="button" class="btn <?php echo (isset($active_campaign_id) && $active_campaign_id == $camp->id) ? 'btn-primary' : 'btn-default'; ?> ccp-campaign-switch-btn" data-campaign-id="<?php echo $camp->id; ?>" data-service="<?php echo e($camp->service_type ?: 'Energy'); ?>">
                <?php echo e($camp->name); ?>
              </button>
              <?php } ?>
            </div>
            <?php } ?>
          </div>
        </div>
      </div>

    <?php if (empty($my_extension)) { ?>
    <div class="row">
      <div class="col-md-12">
        <div class="alert alert-warning tw-mb-4">
          <i class="fa fa-phone-slash"></i>
          <strong><?php echo _l('ccp_ext_not_configured'); ?></strong> —
          <?php echo _l('ccp_ext_not_configured_hint'); ?>
          <?php if (is_admin()) { ?>
          <a href="<?php echo admin_url('settings?group=call_center_pro'); ?>"><?php echo _l('settings'); ?></a>
          <?php } else { ?>
          <?php echo _l('ccp_ext_contact_admin'); ?>
          <?php } ?>
        </div>
      </div>
    </div>
    <?php } else { ?>
    <div class="row">
      <div class="col-md-12">
        <div class="tw-mb-2" style="font-size:12px;color:var(--text-muted)">
          <i class="fa fa-phone text-success"></i>
          <?php echo _l('ccp_your_extension'); ?>: <strong><?php echo e($my_extension); ?></strong>
        </div>
      </div>
    </div>
    <?php } ?>

    <div class="row ccp-agent-layout">

      <!-- ═══ Left Panel: Lead Queue ═══ -->
      <div class="col-md-4">
        <!-- Callback Reminder Panel -->
        <?php $this->load->view('call_center_pro/admin/_callbacks_panel', [
            'callbacks_today'   => $callbacks_today,
            'callbacks_overdue' => $callbacks_overdue,
        ]); ?>

        <div class="panel_s ccp-lead-list-panel">
          <div class="panel-heading">
            <h4 class="panel-title">
              <?php echo _l('ccp_my_leads'); ?>
              <span class="badge" id="ccp-agent-leads-count"><?php echo $total_leads; ?></span>
            </h4>
          </div>
          <!-- Search -->
          <div class="panel-body" style="padding:10px 15px; border-bottom:1px solid #e6e6e6;">
            <div class="input-group input-group-sm">
              <input type="text" class="form-control" id="ccp-agent-search" placeholder="<?php echo _l('leads_search'); ?>">
              <span class="input-group-btn">
                <button class="btn btn-default" type="button" id="ccp-agent-search-btn">
                  <i class="fa fa-search"></i>
                </button>
              </span>
            </div>
          </div>
          <!-- Campaign Filter -->
          <?php if (!empty($agent_campaigns)) { ?>
          <div class="panel-body" style="padding:6px 15px; border-bottom:1px solid #e6e6e6;">
            <select id="ccp-campaign-filter-agent" class="form-control input-sm">
              <option value="" <?php echo empty($active_campaign_id) ? 'selected' : ''; ?>><?php echo _l('ccp_all_campaigns'); ?></option>
              <?php foreach ($agent_campaigns as $c) { ?>
              <option value="<?php echo intval($c->id); ?>" <?php echo (!empty($active_campaign_id) && $active_campaign_id == $c->id) ? 'selected' : ''; ?>><?php echo e($c->name); ?></option>
              <?php } ?>
            </select>
          </div>
          <?php } ?>
          <div class="ccp-lead-list-body" id="ccp-lead-list-body" style="max-height:65vh; overflow-y:auto; padding:10px;">
            <?php if (empty($leads)) { ?>
            <div class="text-center text-muted mtop15 mbot15">
              <i class="fa fa-inbox fa-2x"></i>
              <p class="mtop10"><?php echo _l('ccp_no_leads_in_stage'); ?></p>
            </div>
            <?php } else { ?>
            <div class="list-group ccp-agent-lead-list" id="ccp-agent-lead-list">
              <?php foreach ($leads as $i => $lead) { ?>
              <a href="#" class="list-group-item ccp-agent-lead-item "
                 data-lead-id="<?php echo intval($lead->lead_id); ?>"
                 data-index="<?php echo $i; ?>">
                <div class="tw-flex tw-justify-between tw-items-center">
                  <div class="tw-min-w-0 tw-flex-1">
                    <strong class="tw-block tw-truncate"><?php echo e(trim($lead->first_name . ' ' . $lead->last_name)); ?></strong>
                    <small class="text-muted">
                      <i class="fa fa-phone"></i> <?php echo e($lead->phonenumber); ?>
                    </small>
                  </div>
                  <div class="text-right tw-flex-shrink-0 tw-ml-2">
                    <span class="label" style="background:<?php echo e(ccp_stage_color($lead->pipeline_stage)); ?>;color:#fff;font-size:10px;">
                      <?php echo e($lead->pipeline_stage); ?>
                    </span>
                    <?php if (!empty($lead->next_call_date)) {
                        $is_overdue = strtotime($lead->next_call_date) < strtotime('today');
                    ?>
                    <br><small class="<?php echo $is_overdue ? 'text-danger' : 'text-muted'; ?>">
                      <i class="fa fa-calendar"></i> <?php echo _d($lead->next_call_date); ?>
                      <?php if ($is_overdue) { ?><i class="fa fa-exclamation-circle"></i><?php } ?>
                    </small>
                    <?php } ?>
                  </div>
                </div>
              </a>
              <?php } ?>
            </div>
            <?php } ?>
            <!-- Load More -->
            <?php if ($total_leads > 0) { ?>
            <div class="text-center" id="ccp-agent-load-more-wrap" style="padding:10px;">
              <button type="button" class="btn btn-default btn-block btn-sm" id="ccp-agent-load-more" data-page="1" <?php if ($total_leads <= count($leads)) { echo 'disabled'; } ?>>
                <i class="fa fa-arrow-down"></i> <?php echo _l('load_more'); ?>
                <span class="text-muted">(<span id="ccp-loaded-count"><?php echo count($leads); ?></span> / <span id="ccp-total-count"><?php echo $total_leads; ?></span>)</span>
              </button>
            </div>
            <?php } ?>
          </div>
        </div>
      </div>

      <!-- ═══ Right Panel: Lead Details + Actions (REDESIGNED) ═══ -->
      <div class="col-md-8">
        <div class="panel_s ccp-lead-detail-panel" id="ccp-agent-detail">
          <div class="panel-body" style="padding:0;">

            <!-- Empty state -->
            <div id="ccp-agent-empty-state" class="text-center text-muted" style="padding:80px 20px;">
              <i class="fa fa-phone fa-4x"></i>
              <h4 class="mtop15"><?php echo _l('ccp_select_lead'); ?></h4>
              <p class="text-muted"><?php echo _l('ccp_select_lead_hint'); ?></p>
            </div>

            <!-- Lead detail (hidden initially) -->
            <div id="ccp-agent-lead-detail" style="display:none;">

              <!-- ──────────────────────────────────────────────────────
                   SECTION 1: Lead Header Card
                   ────────────────────────────────────────────────────── -->
              <div class="ccp-detail-header">
                <div class="ccp-detail-header-top">
                  <div class="ccp-detail-header-info">
                    <h4 class="ccp-detail-lead-name" id="ccp-agent-lead-name"></h4>
                    <span class="label ccp-detail-stage-badge" id="ccp-agent-lead-stage" style="color:#fff;"></span>
                  </div>
                  <div class="ccp-detail-header-actions">
                    <select id="ccp-stage-change-select" class="form-control input-sm ccp-stage-select">
                      <option value=""><?php echo _l('ccp_change_stage'); ?></option>
                    </select>
                  </div>
                </div>
                <!-- Lead info pills -->
                <div class="ccp-detail-info-row">
                  <div class="ccp-info-pill">
                    <i class="fa fa-phone"></i>
                    <span id="ccp-agent-lead-phone"></span>
                  </div>
                  <div class="ccp-info-pill">
                    <i class="fa fa-envelope"></i>
                    <span id="ccp-agent-lead-email"></span>
                  </div>
                  <div class="ccp-info-pill">
                    <i class="fa fa-map-marker"></i>
                    <span id="ccp-agent-lead-city"></span>
                  </div>
                  <div class="ccp-info-pill">
                    <i class="fa fa-globe"></i>
                    <span id="ccp-agent-lead-source"></span>
                  </div>
                  <div class="ccp-info-pill">
                    <i class="fa fa-calendar"></i>
                    <span id="ccp-agent-lead-ncd"></span>
                  </div>
                  <div class="ccp-info-pill ccp-info-pill-wide">
                    <i class="fa fa-comment"></i>
                    <span id="ccp-agent-lead-comment"></span>
                  </div>
                </div>
              </div>

              <!-- ──────────────────────────────────────────────────────
                   SECTION 2: Primary Action — Call Button
                   ────────────────────────────────────────────────────── -->
              <div class="ccp-action-bar">
                <button type="button" class="btn ccp-call-btn-primary" id="ccp-agent-call-btn">
                  <i class="fa fa-phone"></i>
                  <span><?php echo _l('ccp_call_btn'); ?></span>
                </button>
                <button type="button" class="btn ccp-action-card" id="btn-ccp-schedule-rdv" data-toggle="modal" data-target="#ccp-rdv-modal">
                  <i class="fa fa-calendar-plus-o"></i>
                  <span><?php echo _l('ccp_schedule_rdv'); ?></span>
                </button>
                <button type="button" class="btn ccp-action-card ccp-action-qualify" id="btn-ccp-qualify" data-toggle="modal" data-target="#ccp-qualify-modal">
                  <i class="fa fa-check-square-o"></i>
                  <span><?php echo _l('ccp_qualify_lead'); ?></span>
                </button>
              </div>

              <!-- ──────────────────────────────────────────────────────
                   SECTION 3: Quick Call Results + Note
                   ────────────────────────────────────────────────────── -->
              <div class="ccp-quick-section">
                <div class="ccp-quick-results-area">
                  <div class="ccp-section-label">
                    <i class="fa fa-bolt"></i> <?php echo _l('ccp_quick_actions'); ?>
                  </div>
                  <div class="ccp-quick-actions-grid" id="ccp-quick-actions">
                    <?php foreach ($results as $res): ?>
                      <button type="button" class="btn <?php echo e(str_replace('label-', 'btn-', ccp_result_label_class($res))); ?> ccp-result-btn" data-result="<?php echo e($res); ?>">
                        <i class="fa <?php echo e(ccp_get_result_icon($res)); ?>"></i> <?php echo ccp_translate_call_result($res); ?>
                      </button>
                    <?php endforeach; ?>
                  </div>
                </div>
                <div class="ccp-note-area">
                  <textarea id="ccp-agent-note" class="form-control ccp-note-input" rows="2" placeholder="<?php echo _l('ccp_agent_note_placeholder'); ?>"></textarea>
                </div>
              </div>

              <!-- ──────────────────────────────────────────────────────
                   SECTION 4: History (Tabbed — Call Logs + RDV)
                   ────────────────────────────────────────────────────── -->
              <div class="ccp-history-section">
                <ul class="nav nav-tabs ccp-history-tabs" role="tablist">
                  <li role="presentation" class="active">
                    <a href="#ccp-tab-calls" aria-controls="ccp-tab-calls" role="tab" data-toggle="tab">
                      <i class="fa fa-history"></i> <?php echo _l('ccp_call_history'); ?>
                      <span class="badge ccp-tab-badge" id="ccp-call-log-count">0</span>
                    </a>
                  </li>
                  <li role="presentation">
                    <a href="#ccp-tab-rdv" aria-controls="ccp-tab-rdv" role="tab" data-toggle="tab">
                      <i class="fa fa-calendar-check-o"></i> <?php echo _l('ccp_rdv_history'); ?>
                      <span class="badge ccp-tab-badge" id="ccp-rdv-count">0</span>
                    </a>
                  </li>
                </ul>
                <div class="tab-content ccp-history-content">
                  <!-- Call Log Tab -->
                  <div role="tabpanel" class="tab-pane active" id="ccp-tab-calls">
                    <div class="table-responsive" id="ccp-call-log-wrapper" style="max-height:250px; overflow-y:auto;">
                      <table class="table table-striped table-condensed table-hover" id="ccp-call-log-table">
                        <thead>
                          <tr>
                            <th><?php echo _l('leads_dt_datecreated'); ?></th>
                            <th><?php echo _l('ccp_th_result'); ?></th>
                            <th><?php echo _l('ccp_th_note'); ?></th>
                            <th><?php echo _l('ccp_th_agent'); ?></th>
                            <th><?php echo _l('ccp_extension'); ?></th>
                          </tr>
                        </thead>
                        <tbody id="ccp-call-log-body">
                          <tr id="ccp-call-log-empty">
                            <td colspan="5" class="text-center text-muted"><?php echo _l('ccp_no_call_logs_found'); ?></td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <!-- RDV Tab -->
                  <div role="tabpanel" class="tab-pane" id="ccp-tab-rdv">
                    <div id="ccp-rdv-history-wrapper">
                      <div class="table-responsive" style="max-height:250px; overflow-y:auto;">
                        <table class="table table-striped table-condensed table-hover">
                          <thead>
                            <tr>
                              <th><?php echo _l('ccp_th_date'); ?></th>
                              <th><?php echo _l('ccp_team'); ?></th>
                              <th><?php echo _l('ccp_intervention_type'); ?></th>
                              <th><?php echo _l('ccp_th_note'); ?></th>
                            </tr>
                          </thead>
                          <tbody id="ccp-rdv-log-body">
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <!-- ═══ Modals ═══ -->
              
              <!-- RDV Modal -->
              <div class="modal fade" id="ccp-rdv-modal" tabindex="-1" role="dialog">
                <div class="modal-dialog" role="document">
                  <div class="modal-content">
                    <?php echo form_open('', ['id' => 'ccp-rdv-form']); ?>
                      <div class="modal-header">
                        <button type="button" class="close" data-dismiss="modal" aria-label="Close"><span aria-hidden="true">&times;</span></button>
                        <h4 class="modal-title"><?php echo _l('ccp_schedule_rdv'); ?></h4>
                      </div>
                      <div class="modal-body">
                        <input type="hidden" name="lead_id" id="ccp-rdv-lead-id">
                        <?php echo render_datetime_input('rdv_date', 'ccp_rdv_date'); ?>
                        
                        <div class="form-group">
                            <label for="rdv_team" id="ccp-rdv-team-label"><?php echo _l('ccp_team'); ?></label>
                            <select name="team" id="rdv_team" class="selectpicker" data-width="100%">
                                <option value=""></option>
                            </select>
                        </div>

                        <div class="form-group" id="ccp-rdv-intervention-wrap">
                            <label for="rdv_intervention_type"><?php echo _l('ccp_intervention_type'); ?></label>
                            <select name="intervention_type" id="rdv_intervention_type" class="selectpicker" data-width="100%">
                                <option value=""></option>
                            </select>
                        </div>
                        
                        <?php echo render_textarea('notes', 'ccp_notes'); ?>
                      </div>
                      <div class="modal-footer">
                        <button type="button" class="btn btn-default" data-dismiss="modal"><?php echo _l('close'); ?></button>
                        <button type="submit" class="btn btn-primary"><?php echo _l('save'); ?></button>
                      </div>
                    <?php echo form_close(); ?>
                  </div>
                </div>
              </div>

              <!-- Qualify Modal — Dynamic based on service type -->
              <div class="modal fade" id="ccp-qualify-modal" tabindex="-1" role="dialog">
                <div class="modal-dialog" role="document">
                  <div class="modal-content">
                    <?php echo form_open('', ['id' => 'ccp-qualify-form']); ?>
                      <div class="modal-header">
                        <button type="button" class="close" data-dismiss="modal" aria-label="Close"><span aria-hidden="true">&times;</span></button>
                        <h4 class="modal-title"><?php echo _l('ccp_qualify_lead'); ?></h4>
                      </div>
                      <div class="modal-body">
                        <input type="hidden" name="lead_id" id="ccp-qualify-lead-id">
                        
                        <!-- Energy Qualify Fields -->
                        <div id="ccp-qualify-energy" style="<?php echo $service_type !== 'Energy' ? 'display:none;' : ''; ?>">
                          <div class="form-group">
                              <label for="qualify_category"><?php echo _l('ccp_category'); ?></label>
                              <select name="category" id="qualify_category" class="selectpicker" data-width="100%">
                                  <?php foreach($categories as $db_key => $lang_key) { ?>
                                      <option value="<?php echo $db_key; ?>"><?php echo $lang_key; ?></option>
                                  <?php } ?>
                              </select>
                          </div>

                          <div class="form-group">
                              <label for="qualify_project_type"><?php echo _l('ccp_project_type'); ?></label>
                              <select name="project_type" id="qualify_project_type" class="selectpicker" data-width="100%">
                                  <option value=""></option>
                                  <?php foreach($project_types as $db_key => $lang_key) { ?>
                                      <option value="<?php echo $db_key; ?>"><?php echo $lang_key; ?></option>
                                  <?php } ?>
                              </select>
                          </div>

                          <div class="form-group">
                              <label for="qualify_housing_type"><?php echo _l('ccp_housing_type'); ?></label>
                              <select name="housing_type" id="qualify_housing_type" class="selectpicker" data-width="100%">
                                  <option value=""></option>
                                  <?php foreach($housing_types as $db_key => $lang_key) { ?>
                                      <option value="<?php echo $db_key; ?>"><?php echo $lang_key; ?></option>
                                  <?php } ?>
                              </select>
                          </div>

                          <?php echo render_input('surface', 'ccp_surface', '', 'number', ['placeholder' => 'm²']); ?>
                        </div>

                        <!-- Insurance Qualify Fields -->
                        <div id="ccp-qualify-insurance" style="<?php echo $service_type !== 'Insurance' ? 'display:none;' : ''; ?>">
                          <div class="form-group">
                              <label><?php echo _l('ccp_insurance_type'); ?></label>
                              <select name="insurance_type" class="selectpicker" data-width="100%">
                                  <option value=""></option>
                                  <?php foreach($insurance_types as $db_key => $lang_key) { ?>
                                      <option value="<?php echo $db_key; ?>"><?php echo $lang_key; ?></option>
                                  <?php } ?>
                              </select>
                          </div>

                          <div class="form-group">
                              <label><?php echo _l('ccp_client_type'); ?></label>
                              <select name="client_type" class="selectpicker" data-width="100%">
                                  <option value=""></option>
                                  <?php foreach($client_types as $db_key => $lang_key) { ?>
                                      <option value="<?php echo $db_key; ?>"><?php echo $lang_key; ?></option>
                                  <?php } ?>
                              </select>
                          </div>

                          <div class="row">
                            <div class="col-md-6">
                              <?php echo render_input('age', 'ccp_age', '', 'number'); ?>
                            </div>
                            <div class="col-md-6">
                              <?php echo render_input('profession', 'ccp_profession'); ?>
                            </div>
                          </div>

                          <?php echo render_input('current_insurance', 'ccp_current_insurance'); ?>

                          <div class="form-group">
                              <label><?php echo _l('ccp_contract_expiry'); ?></label>
                              <div class="input-group date">
                                  <input type="text" name="contract_expiry_date" class="form-control datepicker" autocomplete="off">
                                  <div class="input-group-addon"><i class="fa fa-calendar"></i></div>
                              </div>
                          </div>

                          <div class="row">
                            <div class="col-md-6">
                              <div class="form-group">
                                  <label><?php echo _l('ccp_interest_level'); ?></label>
                                  <select name="interest_level" class="selectpicker" data-width="100%">
                                      <option value=""></option>
                                      <?php foreach($interest_levels as $db_key => $lang_key) { ?>
                                          <option value="<?php echo $db_key; ?>"><?php echo $lang_key; ?></option>
                                      <?php } ?>
                                  </select>
                              </div>
                            </div>
                            <div class="col-md-6">
                              <div class="form-group">
                                  <label><?php echo _l('ccp_priority'); ?></label>
                                  <select name="priority" class="selectpicker" data-width="100%">
                                      <option value=""></option>
                                      <?php foreach($priority_levels as $db_key => $lang_key) { ?>
                                          <option value="<?php echo $db_key; ?>"><?php echo $lang_key; ?></option>
                                      <?php } ?>
                                  </select>
                              </div>
                            </div>
                          </div>
                        </div>

                        <!-- INPI Qualify Fields -->
                        <div id="ccp-qualify-inpi" style="<?php echo $service_type !== 'INPI' ? 'display:none;' : ''; ?>">
                          <div class="form-group">
                              <label><?php echo _l('ccp_inpi_type'); ?></label>
                              <select name="inpi_type" class="selectpicker" data-width="100%">
                                  <option value=""></option>
                                  <?php foreach($inpi_types as $db_key => $lang_key) { ?>
                                      <option value="<?php echo $db_key; ?>"><?php echo $lang_key; ?></option>
                                  <?php } ?>
                              </select>
                          </div>
                          <?php echo render_input('company_name', 'ccp_company_name'); ?>
                        </div>

                        <!-- Accounting Qualify Fields -->
                        <div id="ccp-qualify-accounting" style="<?php echo $service_type !== 'Accounting' ? 'display:none;' : ''; ?>">
                          <div class="form-group">
                              <label><?php echo _l('ccp_accounting_type'); ?></label>
                              <select name="accounting_type" class="selectpicker" data-width="100%">
                                  <option value=""></option>
                                  <?php foreach($accounting_types as $db_key => $lang_key) { ?>
                                      <option value="<?php echo $db_key; ?>"><?php echo $lang_key; ?></option>
                                  <?php } ?>
                              </select>
                          </div>
                          <?php echo render_input('company_name', 'ccp_company_name'); ?>
                          <?php echo render_input('annual_revenue', 'ccp_annual_revenue'); ?>
                        </div>
                      </div>
                      <div class="modal-footer">
                        <button type="button" class="btn btn-default" data-dismiss="modal"><?php echo _l('close'); ?></button>
                        <button type="submit" class="btn btn-info"><?php echo _l('save'); ?></button>
                      </div>
                    <?php echo form_close(); ?>
                  </div>
                </div>
              </div>

              <!-- Hidden fields -->
              <input type="hidden" id="ccp-agent-current-lead-id" value="">

            </div>
          </div>
        </div>
      </div>

    </div>

  </div>
</div>
<?php init_tail(); ?>

<!-- Pass data to JS -->
<script>
<?php
$stage_colors = [];
if (!empty($stages)) {
    foreach ($stages as $stage) {
        $stage_name = is_array($stage) ? $stage['name'] : (string)$stage;
        $stage_colors[$stage_name] = ccp_stage_color($stage_name);
    }
}
?>
var ccpPipelineColors = <?php echo json_encode($stage_colors); ?>;
var ccpAgentLeads = <?php echo json_encode($leads); ?>;
var ccpAgentPerPage = 20;
var ccpActiveServiceType = <?php echo json_encode($service_type); ?>;
var CCP_AGENT_EXTENSION = <?php echo json_encode($my_extension); ?>;
var ccpServiceConfig = <?php echo json_encode($ccp_js_config); ?>;
var CCP_LANG = {
    lead_closed: <?php echo json_encode(_l('ccp_lead_closed')); ?>,
    all_leads_processed: <?php echo json_encode(_l('ccp_all_leads_processed')); ?>,
    reload_hint: <?php echo json_encode(_l('ccp_reload_hint')); ?>,
    schedule_callback: <?php echo json_encode(_l('ccp_schedule_callback')); ?>,
    next_call_date: <?php echo json_encode(_l('ccp_next_call_date')); ?>,
    cancel: <?php echo json_encode(_l('close')); ?>,
    confirm_callback: <?php echo json_encode(_l('ccp_confirm_callback')); ?>,
    select_date_warning: <?php echo json_encode(_l('ccp_select_date_warning')); ?>,
    no_phone: <?php echo json_encode(_l('ccp_no_phone_number')); ?>,
    ext_not_configured: <?php echo json_encode(_l('ccp_ext_not_configured')); ?>,
    call_in_progress: <?php echo json_encode(_l('ccp_call_in_progress')); ?>,
    softphone_unavailable: <?php echo json_encode(_l('ccp_softphone_unavailable')); ?>,
    server_error: <?php echo json_encode(_l('ccp_server_error')); ?>
};
</script>

</body>
</html>
