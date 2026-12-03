<?php defined('BASEPATH') or exit('No direct script access allowed'); ?>
<!-- Call Log tab injected into core lead modal -->
<div role="tabpanel" class="tab-pane" id="tab_ccp_call_log">
  <?php if (!empty($call_logs)) { ?>
  <div class="table-responsive mtop10">
    <table class="table table-striped table-condensed">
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
          <td><?php echo _dt($log->call_date); ?></td>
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
  <?php } else { ?>
  <div class="text-center mtop15 mbot15 text-muted">
    <i class="fa fa-phone fa-2x"></i>
    <p class="mtop10"><?php echo _l('ccp_no_calls_yet'); ?></p>
  </div>
  <?php } ?>

  <h4 class="mtop20"><i class="fa fa-server"></i> <?php echo _l('ccp_pbx_call_history'); ?></h4>
  <?php if (!empty($pbx_logs)) { ?>
  <div class="table-responsive mtop10">
    <table class="table table-striped table-condensed">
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
          <td><?php echo _dt($log->call_date); ?></td>
          <td><?php echo $dirIcon; ?></td>
          <td><?php echo e($phone); ?></td>
          <td><?php echo e($log->billsec); ?>s</td>
          <td><span class="label label-<?php echo $badge; ?>"><?php echo e($log->disposition); ?></span></td>
        </tr>
        <?php } ?>
      </tbody>
    </table>
  </div>
  <?php } else { ?>
  <div class="text-center mtop15 mbot15 text-muted">
    <i class="fa fa-server fa-2x"></i>
    <p class="mtop10"><?php echo _l('ccp_no_pbx_history'); ?></p>
  </div>
  <?php } ?>

</div>
