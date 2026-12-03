<?php defined('BASEPATH') or exit('No direct script access allowed'); ?>
<?php init_head(); ?>
<div id="wrapper">
  <div class="content">
    <div class="row">
      <div class="col-md-12">
        <div class="_buttons tw-mb-2 sm:tw-mb-4 tw-flex tw-items-center tw-gap-2">
      
         <a href="<?php echo admin_url(CCP_MODULE . '/manage'); ?>"
             class=" mright5 pull-left display-block">
            <img src="<?php echo module_dir_url(CCP_MODULE, 'assets/imgs/astraVoIP-logo.jpeg'); ?>" alt="Astra VoIP" style="height: 100px;">
          </a>
          <?php if (staff_can('create', CCP_MODULE)) { ?>
          <a href="<?php echo admin_url(CCP_MODULE . '/manage'); ?>"
             class="btn btn-primary mright5 pull-left display-block">
            <i class="fa-regular fa-plus tw-mr-1"></i>
            <?php echo _l('ccp_add_lead'); ?>
          </a>
          <?php } ?>
          <?php if (is_admin() || get_option('allow_non_admin_members_to_import_leads') == '1') { ?>
          <a href="<?php echo admin_url(CCP_MODULE . '/import'); ?>"
             class="btn btn-default mright5 pull-left display-block">
            <i class="fa fa-upload tw-mr-1"></i>
            <?php echo _l('import'); ?>
          </a>
          <?php } ?>
          <!-- Service Type Switcher -->
          <div class="btn-group pull-left mleft10" role="group" id="ccp-index-svc-switcher">
            <?php foreach ($service_types as $key => $label) { 
                if (!is_admin() && $key !== 'Insurance') continue;
            ?>
            <a href="<?php echo admin_url(CCP_MODULE . '/switch_service_type/' . e($key)); ?>"
               class="btn <?php echo $service_type === $key ? 'btn-primary' : 'btn-default'; ?>">
              <i class="fa <?php echo $key === 'Insurance' ? 'fa-shield' : ($key === 'INPI' ? 'fa-registered' : ($key === 'Accounting' ? 'fa-calculator' : 'fa-bolt')); ?>"></i> <?php echo e($label); ?>
            </a>
            <?php } ?>
          </div>
          <?php if (is_admin() && !empty($campaigns)) { ?>
          <!-- Campaign Filter -->
          <div class="pull-left mleft10">
            <select id="ccp-campaign-filter" class="selectpicker" data-width="180px" data-none-selected-text="<?php echo _l('ccp_filter_by_campaign'); ?>">
              <option value=""><?php echo _l('ccp_all_campaigns'); ?></option>
              <?php foreach ($campaigns as $c) { ?>
              <option value="<?php echo $c->id; ?>"><?php echo e($c->name); ?></option>
              <?php } ?>
            </select>
          </div>
          <?php } ?>
          <div class="row">
            <div class="col-sm-5 tw-flex tw-items-center tw-gap-2">
              <a href="#" class="btn btn-default btn-with-tooltip" data-toggle="tooltip"
                 data-title="<?php echo _l('ccp_summary'); ?>" data-placement="top"
                 onclick="slideToggle('.ccp-leads-overview'); return false;">
                <i class="fa fa-bar-chart"></i>
              </a>
              <a href="<?php echo admin_url(CCP_MODULE . '/switch_kanban/' . ($switch_kanban ? 1 : 0)); ?>"
                 class="btn btn-default mleft5 hidden-xs" data-toggle="tooltip" data-placement="top"
                 data-title="<?php echo $switch_kanban
                    ? _l('leads_switch_to_kanban')
                    : _l('switch_to_list_view'); ?>">
                <?php if ($switch_kanban) { ?>
                <i class="fa-solid fa-grip-vertical"></i>
                <?php } else { ?>
                <i class="fa-solid fa-table-list"></i>
                <?php }; ?>
              </a>
            </div>
            <div class="col-sm-4 col-xs-12 pull-right leads-search">
              <?php if ($isKanBan) { ?>
              <div data-toggle="tooltip" data-placement="top"
                   data-title="<?php echo _l('leads_search'); ?>">
                <?php echo render_input('search', '', '', 'search', [
                    'data-name'   => 'search',
                    'onkeyup'     => 'ccp_kanban_search(this.value);',
                    'placeholder' => _l('leads_search'),
                ], [], 'no-margin'); ?>
              </div>
              <?php } ?>
              <?php echo form_hidden('sort_type'); ?>
              <?php echo form_hidden('sort'); ?>
            </div>
          </div>
          <div class="clearfix"></div>

          <!-- Summary Bar -->
          <div class="hide ccp-leads-overview tw-mt-2 sm:tw-mt-4 tw-mb-4 sm:tw-mb-0">
            <h4 class="tw-mt-0 tw-font-semibold tw-text-lg">
              <?php echo _l('ccp_summary'); ?>
            </h4>
            <div class="tw-flex tw-flex-wrap tw-flex-col lg:tw-flex-row tw-w-full tw-gap-3 lg:tw-gap-6">
              <?php foreach ($summary as $status_s) { ?>
              <div class="lg:tw-border-r lg:tw-border-solid lg:tw-border-neutral-300 tw-flex-1 tw-flex tw-items-center last:tw-border-r-0">
                <span class="tw-font-semibold tw-mr-3 rtl:tw-ml-3 tw-text-lg">
                  <?php echo $status_s['total']; ?>
                </span>
                <span style="color:<?php echo e($status_s['color'] ?? '#757575'); ?>">
                  <?php echo e($status_s['name']); ?>
                </span>
              </div>
              <?php } ?>
            </div>
          </div>
        </div>

        <div class="<?php echo $isKanBan ? '' : 'panel_s'; ?>">
          <div class="<?php echo $isKanBan ? '' : 'panel-body'; ?>">
            <div class="tab-content">
              <?php if ($isKanBan) { ?>
              <!-- Kanban View -->
              <div class="active kan-ban-tab" id="kan-ban-tab" style="overflow:auto;">
                <div class="kanban-leads-sort">
                  <span class="bold"><?php echo _l('leads_sort_by'); ?>: </span>
                  <a href="#" onclick="ccp_kanban_sort('dateadded'); return false;" class="dateadded">
                    <?php echo _l('leads_sort_by_datecreated'); ?>
                  </a> |
                  <a href="#" onclick="ccp_kanban_sort('lastcontact'); return false;" class="lastcontact">
                    <?php echo _l('leads_dt_last_contact'); ?>
                  </a>
                </div>
                <div class="row">
                  <div class="container-fluid leads-kan-ban">
                    <div id="kan-ban">
                      <?php $this->load->view('call_center_pro/admin/kan-ban', [
                          'statuses'      => $statuses,
                          'base_currency' => $base_currency,
                          'summary'       => $summary,
                      ]); ?>
                    </div>
                  </div>
                </div>
              </div>
              <?php } else { ?>
              <!-- Table View -->
              <div class="row" id="ccp-leads-table">
                <div class="col-md-12">
                  <?php if (is_admin()) { ?>
                  <!-- Bulk Action Bar -->
                  <div id="ccp-bulk-bar" class="alert alert-info tw-flex tw-items-center tw-gap-3" style="display:none;margin-bottom:10px;">
                    <strong><span id="ccp-bulk-count">0</span> <?php echo _l('ccp_items_selected'); ?></strong>
                    <select id="ccp-bulk-action" class="form-control" style="width:180px;display:inline-block;">
                      <option value=""><?php echo _l('ccp_bulk_action_select'); ?></option>
                      <option value="assign_agent"><?php echo _l('ccp_bulk_assign_agent'); ?></option>
                      <option value="move_stage"><?php echo _l('ccp_bulk_move_stage'); ?></option>
                      <option value="assign_campaign"><?php echo _l('ccp_bulk_assign_campaign'); ?></option>
                    </select>
                    <select id="ccp-bulk-value" class="form-control" style="width:200px;display:inline-block;"></select>
                    <button type="button" class="btn btn-primary btn-sm" id="ccp-bulk-apply">
                      <i class="fa fa-check"></i> <?php echo _l('ccp_save'); ?>
                    </button>
                  </div>
                  <?php
                  // Pass data for bulk action JS
                  echo '<script>var ccpBulkData = {';
                  echo 'staff: ' . json_encode($staff) . ',';
                  echo 'stages: ' . json_encode($stages) . ',';
                  echo 'campaigns: ' . json_encode($campaigns);
                  echo '};</script>';
                  ?>
                  <?php } ?>
                  <?php
                  $table_data = [];
                  if (is_admin()) {
                      $table_data[] = [
                          'name'     => '<span class="hide"> - </span><div class="checkbox mass_select_all_wrap"><input type="checkbox" id="mass_select_all" data-to-table="ccp-leads"><label></label></div>',
                          'th_attrs' => ['class' => 'toggleable', 'id' => 'th-ccp-mass-select'],
                      ];
                  }
                  $table_data = array_merge($table_data, [
                    [
                      'name'     => _l('the_number_sign'),
                      'th_attrs' => ['class' => 'toggleable', 'id' => 'th-ccp-number'],
                    ],
                    [
                      'name'     => _l('leads_dt_name'),
                      'th_attrs' => ['class' => 'toggleable', 'id' => 'th-ccp-name'],
                    ],
                    [
                      'name'     => _l('lead_add_edit_phonenumber'),
                      'th_attrs' => ['class' => 'toggleable', 'id' => 'th-ccp-phone'],
                    ],
                    [
                      'name'     => _l('lead_add_edit_email'),
                      'th_attrs' => ['class' => 'toggleable', 'id' => 'th-ccp-email'],
                    ],
                    [
                      'name'     => _l('lead_city'),
                      'th_attrs' => ['class' => 'toggleable', 'id' => 'th-ccp-city'],
                    ],
                    [
                      'name'     => _l('lead_add_edit_source'),
                      'th_attrs' => ['class' => 'toggleable', 'id' => 'th-ccp-source'],
                    ],
                    [
                      'name'     => _l('ccp_campaign'),
                      'th_attrs' => ['class' => 'toggleable', 'id' => 'th-ccp-campaign'],
                    ],
                    [
                      'name'     => _l('leads_dt_assigned'),
                      'th_attrs' => ['class' => 'toggleable', 'id' => 'th-ccp-assigned'],
                    ],
                    [
                      'name'     => _l('ccp_pipeline_stage'),
                      'th_attrs' => ['class' => 'toggleable', 'id' => 'th-ccp-stage'],
                    ],
                    [
                      'name'     => _l('ccp_next_call_date'),
                      'th_attrs' => ['class' => 'toggleable', 'id' => 'th-ccp-ncd'],
                    ],
                    [
                      'name'     => _l('leads_dt_datecreated'),
                      'th_attrs' => ['class' => 'date-created toggleable', 'id' => 'th-ccp-date-created'],
                    ],
                  ]);
                  ?>
                  <div class="panel-table-full">
                    <?php
                    render_datatable(
                      $table_data,
                      'ccp-leads',
                      ['customizable-table'],
                      [
                        'id'                         => 'ccp-leads',
                        'data-last-order-identifier' => 'ccp-leads',
                        'data-default-order'         => get_table_last_order('ccp-leads'),
                      ]
                    );
                    ?>
                  </div>
                </div>
              </div>
              <?php } ?>
            </div>
          </div>
        </div>

      </div>
    </div>
  </div>
</div>
<?php init_tail(); ?>
<script>
// Status ID → Stage Name map for kanban drag resolution
var ccpStatusMap = <?php
    $status_map = [];
    $all_statuses = $this->db->get(db_prefix() . 'leads_status')->result_array();
    foreach ($all_statuses as $s) {
        $status_map[$s['id']] = $s['name'];
    }
    echo json_encode($status_map);
?>;

$(function() {
    <?php if ($isKanBan) { ?>
    // Initialize CCP Kanban — uses core init_kanban with CCP URL
    ccp_kanban();
    <?php } else { ?>
    initDataTable('.table-ccp-leads', admin_url + 'call_center_pro/table', undefined, undefined, undefined, [9, 'desc']);
    <?php } ?>
});

// CCP Kanban init — mirrors leads_kanban() but uses CCP controller URL
function ccp_kanban(search) {
    init_kanban(
        'call_center_pro/kanban',
        ccp_kanban_update,
        '.leads-status',
        315,
        360
    );
}

// Callback when a lead card is dragged to a new status column
function ccp_kanban_update(ui, object) {
    if (object !== ui.item.parent()[0]) {
        return;
    }

    var statusId = $(ui.item.parent()[0]).attr('data-lead-status-id');
    var leadId   = $(ui.item).attr('data-lead-id');
    var newStage = ccpStatusMap[statusId] || '';

    if (!newStage) {
        alert_float('danger', 'Unknown pipeline stage.');
        ccp_kanban();
        return;
    }

    setTimeout(function() {
        $.post(admin_url + 'call_center_pro/update_stage', {
            lead_id:   leadId,
            new_stage: newStage
        }).done(function(response) {
            try { response = JSON.parse(response); } catch(e) {}
            if (response && response.success) {
                update_kan_ban_total_when_moving(ui, statusId);
            } else {
                alert_float('danger', 'Failed to update stage.');
            }
            ccp_kanban();
        });
    }, 200);
}

// CCP Kanban sort
function ccp_kanban_sort(type) {
    kan_ban_sort(type, ccp_kanban);
}

// CCP Kanban search
function ccp_kanban_search(value) {
    if (typeof kanban_search_timeout != 'undefined') {
        clearTimeout(kanban_search_timeout);
    }
    kanban_search_timeout = setTimeout(function() {
        ccp_kanban();
    }, 600);
}
</script>
</body>
</html>
