<?php defined('BASEPATH') or exit('No direct script access allowed'); ?>
<?php init_head(); ?>
<div id="wrapper">
  <div class="content">
    <div class="row">
      <div class="col-md-12">

        <!-- Header -->
        <div class="tw-flex tw-justify-between tw-items-center tw-mb-4">
          <h4 class="tw-mt-0 tw-font-semibold">
            <?php
            $name = trim($lead->first_name . ' ' . $lead->last_name);
            echo '#' . $lead->id . ' - ' . e($name ?: _l('ccp_lead'));
            ?>
            <div class="tw-ml-4 -tw-mt-2 tw-inline-block">
              <span class="label" id="ccp-detail-stage-badge" style="background:<?php echo e(ccp_stage_color($lead->pipeline_stage)); ?>;color:#fff;">
                <?php echo e($lead->pipeline_stage); ?>
              </span>
              <?php if (isset($lead->category)) { ?>
              <span class="label label-info"><?php echo e($lead->category); ?></span>
              <?php } ?>
              <select id="ccp-detail-stage-select" class="form-control input-sm" style="width:200px;display:inline-block;margin-left:8px;">
                <option value=""><?php echo _l('ccp_change_stage'); ?></option>
                <?php
                  $lead_svc = $lead->service_type ?: 'Energy';
                  $lead_stages = ccp_get_pipeline_stages($lead_svc);
                  foreach ($lead_stages as $s) {
                    $sel = ($s === $lead->pipeline_stage) ? ' selected' : '';
                ?>
                <option value="<?php echo e($s); ?>"<?php echo $sel; ?>><?php echo e($s); ?></option>
                <?php } ?>
              </select>
            </div>
          </h4>
          <div>
            <a href="<?php echo admin_url(CCP_MODULE . '/manage/' . $lead->id); ?>" class="btn btn-default btn-sm mright5">
              <i class="fa fa-pencil"></i> <?php echo _l('edit'); ?>
            </a>
            <?php if (staff_can('delete', CCP_MODULE)) { ?>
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

    <!-- Tabs -->
    <div class="row">
      <div class="col-md-12">
        <div class="horizontal-scrollable-tabs preview-tabs-top panel-full-width-tabs mbot20">
          <div class="scroller arrow-left"><i class="fa fa-angle-left"></i></div>
          <div class="scroller arrow-right"><i class="fa fa-angle-right"></i></div>
          <div class="horizontal-tabs">
            <ul class="nav-tabs-horizontal nav nav-tabs" role="tablist">
              <li role="presentation" class="active">
                <a href="#tab_ccp_profile" aria-controls="tab_ccp_profile" role="tab" data-toggle="tab">
                  <?php echo _l('lead_profile'); ?>
                </a>
              </li>
              <li role="presentation">
                <a href="#tab_ccp_call_log" aria-controls="tab_ccp_call_log" role="tab" data-toggle="tab">
                  <i class="fa fa-phone"></i> <?php echo _l('ccp_call_history'); ?>
                  <?php if (!empty($call_logs)) { ?>
                  <span class="badge"><?php echo count($call_logs); ?></span>
                  <?php } ?>
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div class="tab-content">

          <!-- Profile Tab -->
          <div role="tabpanel" class="tab-pane active" id="tab_ccp_profile">
            <?php $this->load->view('call_center_pro/admin/_profile'); ?>
          </div>

          <!-- Call Log Tab -->
          <div role="tabpanel" class="tab-pane" id="tab_ccp_call_log">
            <!-- Log a Call form -->
            <?php if (staff_can('create', CCP_MODULE)) { ?>
            <div class="panel_s mtop15">
              <div class="panel-heading">
                <h4 class="panel-title">
                  <i class="fa fa-plus-circle"></i> <?php echo _l('ccp_log_a_call'); ?>
                </h4>
              </div>
              <div class="panel-body">
                <div class="row">
                  <div class="col-md-4">
                    <?php echo render_datetime_input('ccp_call_date', _l('ccp_call_date'),
                        _dt(date('Y-m-d H:i:s'))); ?>
                  </div>
                  <div class="col-md-4">
                    <div class="form-group" app-field-wrapper="ccp_call_result">
                      <label class="control-label"><?php echo _l('ccp_call_result'); ?> <span class="text-danger">*</span></label>
                      <select name="ccp_call_result" id="ccp_call_result" class="selectpicker" data-width="100%">
                        <option value=""></option>
                        <?php foreach ($results as $r) { ?>
                        <option value="<?php echo e($r); ?>"><?php echo e($r); ?></option>
                        <?php } ?>
                      </select>
                    </div>
                  </div>
                  <div class="col-md-4">
                    <?php echo render_textarea('ccp_agent_note', _l('ccp_agent_note'), '', ['rows' => 2]); ?>
                  </div>
                </div>
                <div class="text-right">
                  <input type="hidden" id="ccp_log_lead_id" value="<?php echo intval($lead->id); ?>">
                  <button type="button" class="btn btn-primary" id="ccp-btn-log-call"
                          data-loading-text="<?php echo _l('wait_text'); ?>">
                    <i class="fa fa-phone"></i> <?php echo _l('ccp_log_a_call'); ?>
                  </button>
                </div>
              </div>
            </div>
            <?php } ?>

            <!-- Call History Table -->
            <?php if (!empty($call_logs)) { ?>
            <div class="panel_s">
              <div class="panel-heading">
                <h4 class="panel-title">
                  <i class="fa fa-history"></i> <?php echo _l('ccp_call_history'); ?>
                </h4>
              </div>
              <div class="panel-body panel-table-full">
                <table class="table dt-table" data-order-col="0" data-order-type="desc">
                  <thead>
                    <tr>
                      <th><?php echo _l('ccp_call_date'); ?></th>
                      <th><?php echo _l('ccp_call_result'); ?></th>
                      <th><?php echo _l('ccp_agent_note'); ?></th>
                      <th><?php echo _l('ccp_assigned_agent'); ?></th>
                    </tr>
                  </thead>
                  <tbody>
                    <?php foreach ($call_logs as $log) { ?>
                    <tr>
                      <td data-order="<?php echo $log->call_date; ?>"><?php echo _dt($log->call_date); ?></td>
                      <td>
                        <span class="label <?php echo ccp_result_label_class($log->call_result); ?>">
                          <?php echo e($log->call_result); ?>
                        </span>
                      </td>
                      <td><?php echo e($log->agent_note); ?></td>
                      <td><?php echo e(get_staff_full_name($log->staff_id)); ?></td>
                    </tr>
                    <?php } ?>
                  </tbody>
                </table>
              </div>
            </div>
            <?php } else { ?>
            <div class="text-center mtop15 text-muted">
              <i class="fa fa-phone fa-3x"></i>
              <p class="mtop10"><?php echo _l('ccp_no_calls_yet'); ?></p>
            </div>
            <?php } ?>

            <!-- PBX Call History -->
            <div class="panel_s mtop20">
              <div class="panel-heading">
                <h4 class="panel-title"><i class="fa fa-server"></i> <?php echo _l('ccp_pbx_call_history'); ?></h4>
              </div>
              <div class="panel-body panel-table-full">
                <?php if (!empty($pbx_logs)) { ?>
                <table class="table dt-table" data-order-col="0" data-order-type="desc">
                  <thead>
                    <tr>
                      <th><?php echo _l('ccp_th_date'); ?></th>
                      <th><?php echo _l('ccp_th_direction'); ?></th>
                      <th><?php echo _l('ccp_th_phone_number'); ?></th>
                      <th><?php echo _l('ccp_th_duration'); ?></th>
                      <th><?php echo _l('ccp_th_status'); ?></th>
                    </tr>
                  </thead>
                  <tbody>
                    <?php foreach ($pbx_logs as $log) {
                        $dirIcon = ($log->direction === 'inbound')
                            ? '<i class="fa fa-arrow-down text-info"></i> ' . _l('ccp_direction_inbound')
                            : '<i class="fa fa-arrow-up text-success"></i> ' . _l('ccp_direction_outbound');
                        $badge = 'default';
                        if ($log->disposition === 'ANSWERED') $badge = 'success';
                        elseif ($log->disposition === 'NO ANSWER') $badge = 'warning';
                        elseif ($log->disposition === 'BUSY' || $log->disposition === 'FAILED') $badge = 'danger';
                        $phone = ($log->direction === 'inbound') ? $log->caller_number : $log->dest_number;
                    ?>
                    <tr>
                      <td data-order="<?php echo $log->call_date; ?>"><?php echo _dt($log->call_date); ?></td>
                      <td><?php echo $dirIcon; ?></td>
                      <td><?php echo e($phone); ?></td>
                      <td><?php echo e($log->billsec); ?>s</td>
                      <td><span class="label label-<?php echo $badge; ?>"><?php echo e($log->disposition); ?></span></td>
                    </tr>
                    <?php } ?>
                  </tbody>
                </table>
                <?php } else { ?>
                <div class="text-center mtop15 mbot15 text-muted">
                  <i class="fa fa-server fa-3x"></i>
                  <p class="mtop10"><?php echo _l('ccp_no_pbx_history'); ?></p>
                </div>
                <?php } ?>
              </div>
            </div>
          </div>

        </div><!-- /.tab-content -->

        <!-- Planifier un RDV button (at bottom of lead detail) -->
        <?php if (staff_can('create', CCP_MODULE)) { ?>
        <div class="text-center mtop20 mbot20">
          <button type="button" class="btn btn-success btn-lg" data-toggle="modal" data-target="#ccp-rdv-modal">
            <i class="fa fa-calendar-plus-o"></i> <?php echo _l('ccp_plan_rdv'); ?>
          </button>
        </div>
        <?php } ?>

      </div>
    </div>

  </div>
</div>

<!-- RDV Modal -->
<?php $this->load->view('call_center_pro/admin/_rdv_modal'); ?>

<?php init_tail(); ?>
<script>
$(function() {
    ccp_init_log_call();
    ccp_init_rdv();

    // Init datetimepicker for modal
    if (typeof $.fn.datetimepicker !== 'undefined') {
        $('#rdv_date').datetimepicker({
            format: 'Y-m-d H:i',
            step: 15
        });
    }

    // Pipeline stage change dropdown
    $('#ccp-detail-stage-select').on('change', function() {
        var newStage = $(this).val();
        if (!newStage) return;

        var leadId = <?php echo intval($lead->id); ?>;
        var $sel = $(this);
        $sel.prop('disabled', true);

        $.ajax({
            url: admin_url + 'call_center_pro/change_stage',
            type: 'POST',
            dataType: 'json',
            data: { lead_id: leadId, new_stage: newStage },
            success: function(resp) {
                $sel.prop('disabled', false);
                if (resp && resp.success) {
                    alert_float('success', 'Stage updated to: ' + newStage);
                    // Update badge
                    $('#ccp-detail-stage-badge').text(resp.stage)
                        .css('background', resp.color || '#757575');
                } else {
                    alert_float('danger', resp.error || 'Failed to update stage');
                    $sel.val('<?php echo e($lead->pipeline_stage); ?>');
                }
            },
            error: function() {
                $sel.prop('disabled', false);
                alert_float('danger', 'Server error');
            }
        });
    });
});
</script>
</body>
</html>
