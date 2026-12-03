<?php defined('BASEPATH') or exit('No direct script access allowed'); ?>
<?php init_head(); ?>
<div id="wrapper">
    <div class="content">

        <div class="row">
            <div class="col-md-12">
                <div class="tw-flex  tw-items-center tw-mb-4">
                    <img src="<?php echo module_dir_url(CCP_MODULE, 'assets/imgs/astraVoIP-logo.jpeg'); ?>" alt="Astra VoIP" style="height: 100px; margin-right: 12px; border-radius: 4px;">
                    <h4 class="tw-mt-0 tw-font-semibold"><?php echo $title; ?></h4>
                </div>
            </div>
        </div>

        <!-- Period Selector Bar -->
        <div class="row mbot15">
            <div class="col-md-12">
                <div class="tw-flex tw-flex-wrap tw-items-center tw-justify-between">
                    <div class="tw-flex tw-items-center tw-space-x-4">
                        <div class="btn-group" role="group">
                            <button type="button" class="btn btn-primary ccp-period-btn active" data-period="today">
                                <?php echo _l('ccp_period_today'); ?>
                            </button>
                            <button type="button" class="btn btn-default ccp-period-btn" data-period="week">
                                <?php echo _l('ccp_period_week'); ?>
                            </button>
                            <button type="button" class="btn btn-default ccp-period-btn" data-period="month">
                                <?php echo _l('ccp_period_month'); ?>
                            </button>
                            <button type="button" class="btn btn-default ccp-period-btn" data-period="custom">
                                <?php echo _l('ccp_period_custom'); ?>
                            </button>
                        </div>

                        <!-- Custom Date Pickers (Hidden initially) -->
                        <div id="ccp-custom-date-filters" class="tw-flex tw-items-center tw-space-x-2" style="display:none;">
                            <div class="input-group date">
                                <input type="text" id="ccp_from_date" name="ccp_from_date" class="form-control datepicker" value="" placeholder="<?php echo _l('ccp_from_date'); ?>" autocomplete="off">
                                <div class="input-group-addon">
                                    <i class="fa-regular fa-calendar calendar-icon"></i>
                                </div>
                            </div>
                            <div class="input-group date">
                                <input type="text" id="ccp_to_date" name="ccp_to_date" class="form-control datepicker" value="" placeholder="<?php echo _l('ccp_to_date'); ?>" autocomplete="off">
                                <div class="input-group-addon">
                                    <i class="fa-regular fa-calendar calendar-icon"></i>
                                </div>
                            </div>
                        </div>

                        <!-- Service Type Filter -->
                        <div class="tw-ml-4">
                            <select name="ccp_service_type_filter" id="ccp_service_type_filter" class="selectpicker" data-width="160px">
                                <?php foreach ($service_types as $key => $label) { 
                                    if (!is_admin() && $key !== 'Insurance') continue;
                                    ?>
                                    <option value="<?php echo e($key); ?>" <?php echo $service_type === $key ? 'selected' : ''; ?>>
                                        <?php echo e($label); ?>
                                    </option>
                                <?php } ?>
                            </select>
                        </div>

                        <!-- Insurance Type Sub-Filter (visible only for Insurance) -->
                        <div class="tw-ml-4" id="ccp-insurance-type-wrap" style="<?php echo $service_type !== 'Insurance' ? 'display:none;' : ''; ?>">
                            <select name="ccp_insurance_type_filter" id="ccp_insurance_type_filter" class="selectpicker" data-width="180px">
                                <option value=""><?php echo _l('ccp_all_insurance_types'); ?></option>
                                <?php foreach (ccp_get_insurance_types() as $key => $label) { ?>
                                    <option value="<?php echo e($key); ?>"><?php echo e($label); ?></option>
                                <?php } ?>
                            </select>
                        </div>

                        <!-- Admin Staff Filter -->
                        <?php if (is_admin()) { ?>
                            <div class="tw-ml-4">
                                <select name="ccp_staff_filter" id="ccp_staff_filter" class="selectpicker" data-width="200px" data-none-selected-text="<?php echo _l('ccp_filter_by_staff'); ?>">
                                    <option value=""><?php echo _l('ccp_all_staff'); ?></option>
                                    <?php foreach ($staff as $s) { ?>
                                        <option value="<?php echo $s['staffid']; ?>"><?php echo $s['firstname'] . ' ' . $s['lastname']; ?></option>
                                    <?php } ?>
                                </select>
                            </div>
                        <?php } ?>

                        <!-- Campaign Filter (admin only) -->
                        <?php if (is_admin() && !empty($campaigns)) { ?>
                            <div class="tw-ml-4">
                                <select id="ccp_campaign_filter" class="selectpicker" data-width="180px"
                                        data-none-selected-text="<?php echo _l('ccp_all_campaigns'); ?>">
                                    <option value=""><?php echo _l('ccp_all_campaigns'); ?></option>
                                    <?php foreach ($campaigns as $c) { ?>
                                    <option value="<?php echo $c->id; ?>"><?php echo e($c->name); ?></option>
                                    <?php } ?>
                                </select>
                            </div>
                        <?php } ?>
                    </div>

                    <div class="tw-flex tw-items-center">
                        <span class="text-muted" id="ccp-last-updated">
                            <?php echo _l('ccp_last_updated'); ?>: --:--
                        </span>
                        <button type="button" class="btn btn-default mleft5" id="ccp-refresh-btn" title="Refresh">
                            <i class="fa fa-refresh"></i>
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- KPI Summary Cards -->
        <div class="row" id="ccp-kpi-cards">
            <div class="col-md-2 col-sm-6 tw-mb-4">
                <div class="panel_s tw-shadow-sm tw-mb-0" style="border-radius: 6px;">
                    <div class="panel-body text-center tw-py-8">
                        <h2 class="tw-font-bold tw-mt-0" style="font-size: 36px; color: #2563eb; margin-bottom: 8px;" id="kpi-total-calls">0</h2>
                        <span class="text-muted" style="font-size:13px;"><i class="fa fa-phone tw-mr-1"></i> <?php echo _l('ccp_total_calls'); ?></span>
                    </div>
                </div>
            </div>
            <div class="col-md-2 col-sm-6 tw-mb-4">
                <div class="panel_s tw-shadow-sm tw-mb-0" style="border-radius: 6px;">
                    <div class="panel-body text-center tw-py-8">
                        <h2 class="tw-font-bold tw-mt-0" style="font-size: 36px; color: #059669; margin-bottom: 8px;" id="kpi-total-contacts">0</h2>
                        <span class="text-muted" style="font-size:13px;"><i class="fa fa-users tw-mr-1"></i> <?php echo _l('ccp_total_contacts'); ?></span>
                    </div>
                </div>
            </div>
            <div class="col-md-2 col-sm-6 tw-mb-4">
                <div class="panel_s tw-shadow-sm tw-mb-0" style="border-radius: 6px;">
                    <div class="panel-body text-center tw-py-8">
                        <h2 class="tw-font-bold tw-mt-0" style="font-size: 36px; color: #d97706; margin-bottom: 8px;" id="kpi-total-interested">0</h2>
                        <span class="text-muted" style="font-size:13px;"><i class="fa fa-thumbs-up tw-mr-1"></i> <?php echo _l('ccp_total_interested'); ?></span>
                    </div>
                </div>
            </div>
            <div class="col-md-2 col-sm-6 tw-mb-4">
                <div class="panel_s tw-shadow-sm tw-mb-0" style="border-radius: 6px;">
                    <div class="panel-body text-center tw-py-8">
                        <h2 class="tw-font-bold tw-mt-0" style="font-size: 36px; color: #16a34a; margin-bottom: 8px;" id="kpi-total-rdv">0</h2>
                        <span class="text-muted" style="font-size:13px;"><i class="fa fa-calendar-check-o tw-mr-1"></i> <?php echo _l('ccp_rdv_booked'); ?></span>
                    </div>
                </div>
            </div>
            <div class="col-md-2 col-sm-6 tw-mb-4" id="kpi-signed-card" style="<?php echo !in_array($service_type, ['Insurance', 'INPI', 'Accounting']) ? 'display:none;' : ''; ?>">
                <div class="panel_s tw-shadow-sm tw-mb-0" style="border-radius: 6px;">
                    <div class="panel-body text-center tw-py-8">
                        <h2 class="tw-font-bold tw-mt-0" style="font-size: 36px; color: #7c3aed; margin-bottom: 8px;" id="kpi-total-signed">0</h2>
                        <span class="text-muted" style="font-size:13px;"><i class="fa fa-check-circle tw-mr-1"></i> <?php echo _l('ccp_signed_deals'); ?></span>
                    </div>
                </div>
            </div>
            <div class="col-md-2 col-sm-6 tw-mb-4">
                <div class="panel_s tw-shadow-sm tw-mb-0" style="border-radius: 6px;">
                    <div class="panel-body text-center tw-py-8">
                        <h2 class="tw-font-bold tw-mt-0" style="font-size: 36px; color: #0284c7; margin-bottom: 8px;" id="kpi-conversion-rate">0%</h2>
                        <span class="text-muted" style="font-size:13px;"><i class="fa fa-line-chart tw-mr-1"></i> <?php echo _l('ccp_conversion_rate'); ?></span>
                    </div>
                </div>
            </div>
        </div>

        <!-- Hidden inputs for DataTable server params -->
        <?php echo form_hidden('ccp_period', 'today'); ?>
        <?php echo form_hidden('ccp_from_date_hidden', ''); ?>
        <?php echo form_hidden('ccp_to_date_hidden', ''); ?>
        <?php echo form_hidden('ccp_service_type_hidden', $service_type); ?>
        <?php echo form_hidden('ccp_insurance_type_hidden', ''); ?>
        <?php echo form_hidden('ccp_campaign_id_hidden', ''); ?>
        
        <?php if (!is_admin()) { 
            echo form_hidden('ccp_staff_id', $staff_id); 
        } else {
            echo form_hidden('ccp_staff_id', '');
        } ?>

        <div class="row">

            <!-- Left column: Callbacks -->
            <div class="col-md-5">
                <!-- Callback Panel (server-side rendered, then auto-refreshed via JS) -->
                <div id="ccp-dashboard-callbacks-container" class="tw-mb-4">
                    <?php $this->load->view('call_center_pro/admin/_callbacks_panel', [
                        'callbacks_today'   => $callbacks_today,
                        'callbacks_overdue' => $callbacks_overdue,
                    ]); ?>
                </div>
            </div>

            <!-- Right column: Agent Stats Table (full filtered DataTable) -->
            <div class="col-md-7">
                <div class="panel_s">
                    <div class="panel-heading">
                        <h4 class="panel-title"><?php echo _l('ccp_agent_stats'); ?></h4>
                    </div>
                    <div class="panel-body panel-table-full">
                        <?php
                        $table_data = [
                            _l('ccp_agent_name'),
                            _l('ccp_calls'),
                            _l('ccp_contacts'),
                            _l('ccp_interested'),
                            _l('ccp_rdv_booked'),
                            _l('ccp_conversion_rate'),
                        ];
                        render_datatable($table_data, 'ccp-agent-stats', [], [
                            'id' => 'table-ccp-agent-stats'
                        ]);
                        ?>
                    </div>
                </div>
            </div>
        </div>

    </div>
</div>
<?php init_tail(); ?>
<script>
    var ccp_dashboard_config = {
        is_admin: <?php echo $is_admin ? 'true' : 'false'; ?>,
        staff_id: <?php echo (int) $staff_id; ?>,
        get_stats_url: admin_url + 'call_center_pro/get_dashboard_stats',
        get_table_url: admin_url + 'call_center_pro/get_agent_table',
        service_type: '<?php echo e($service_type); ?>'
    };
</script>
<script src="<?php echo module_dir_url(CCP_MODULE, 'assets/js/ccp_dashboard.js'); ?>?v=201"></script>
</body>
</html>
