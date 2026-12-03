<?php
/**
 * Reusable Callback & Follow-up Panel partial.
 * Variables: $callbacks_today, $callbacks_overdue (arrays from model)
 */
defined('BASEPATH') or exit('No direct script access allowed');

$total_overdue = count($callbacks_overdue);
$total_today   = count($callbacks_today);
$total_all     = $total_overdue + $total_today;
?>

<div class="panel_s ccp-callback-panel" id="ccp-callback-panel">
  <div class="panel-heading" style="cursor:pointer;" onclick="slideToggle('#ccp-callback-body'); $(this).find('.fa-chevron-down, .fa-chevron-up').toggleClass('fa-chevron-down fa-chevron-up');">
    <h4 class="panel-title tw-flex tw-items-center tw-justify-between">
      <span>
        <i class="fa fa-bell text-warning tw-mr-1"></i>
        <?php echo _l('ccp_callback_panel'); ?>
        <?php if ($total_all > 0) { ?>
        <span class="badge badge-warning" style="background:#d97706;color:#fff;margin-left:5px;"><?php echo $total_all; ?></span>
        <?php } ?>
      </span>
      <span>
        <button type="button" class="btn btn-default btn-xs" id="ccp-refresh-callbacks-btn" onclick="event.stopPropagation(); ccpRefreshCallbacks();" title="<?php echo _l('ccp_refresh_callbacks'); ?>">
          <i class="fa fa-refresh"></i>
        </button>
        <i class="fa <?php echo $total_all > 0 ? 'fa-chevron-up' : 'fa-chevron-down'; ?> tw-ml-2"></i>
      </span>
    </h4>
  </div>
  <div id="ccp-callback-body" style="<?php echo $total_all > 0 ? '' : 'display:none;'; ?>">
    <div class="panel-body" style="padding:0;">

      <!-- Overdue Callbacks -->
      <?php if ($total_overdue > 0) { ?>
      <div class="ccp-callback-section ccp-callback-overdue">
        <div class="ccp-callback-section-header" style="background:#fef2f2;padding:8px 15px;border-bottom:1px solid #fecaca;">
          <strong class="text-danger">
            <i class="fa fa-exclamation-triangle"></i> <?php echo _l('ccp_overdue_callbacks'); ?>
            <span class="badge" style="background:#dc2626;color:#fff;"><?php echo $total_overdue; ?></span>
          </strong>
        </div>
        <div class="list-group" style="margin-bottom:0;">
          <?php foreach ($callbacks_overdue as $cb) { ?>
          <div class="list-group-item ccp-callback-item ccp-callback-select-lead" style="background:#fff5f5;border-left:3px solid #dc2626;cursor:pointer;"
               data-lead-id="<?php echo $cb->lead_id; ?>"
               data-phone="<?php echo e($cb->phonenumber); ?>">
            <div class="tw-flex tw-justify-between tw-items-center">
              <div class="tw-min-w-0 tw-flex-1">
                <span class="tw-font-semibold" style="color:#1a56db;">
                  <?php echo e(trim($cb->first_name . ' ' . $cb->last_name)); ?>
                </span>
                <br>
                <small class="text-muted">
                  <i class="fa fa-phone"></i> <?php echo e($cb->phonenumber); ?>
                  &nbsp;|&nbsp;
                  <i class="fa fa-user"></i> <?php echo e($cb->agent_name); ?>
                </small>
                <br>
                <small class="text-danger">
                  <i class="fa fa-calendar"></i> <?php echo _d($cb->next_call_date); ?>
                  <span class="label label-danger" style="font-size:9px;margin-left:4px;"><?php echo _l('ccp_overdue'); ?></span>
                </small>
              </div>
              <div class="tw-flex-shrink-0 tw-ml-2">
                <button type="button" class="btn btn-success btn-sm ccp-callback-call-btn"
                  data-phone="<?php echo e($cb->phonenumber); ?>"
                  data-lead-id="<?php echo $cb->lead_id; ?>">
                  <i class="fa fa-phone"></i> <?php echo _l('ccp_call_now'); ?>
                </button>
              </div>
            </div>
          </div>
          <?php } ?>
        </div>
      </div>
      <?php } ?>

      <!-- Today's Callbacks -->
      <?php if ($total_today > 0) { ?>
      <div class="ccp-callback-section ccp-callback-today">
        <div class="ccp-callback-section-header" style="background:#eff6ff;padding:8px 15px;border-bottom:1px solid #bfdbfe;">
          <strong class="text-primary">
            <i class="fa fa-clock-o"></i> <?php echo _l('ccp_todays_callbacks'); ?>
            <span class="badge" style="background:#2563eb;color:#fff;"><?php echo $total_today; ?></span>
          </strong>
        </div>
        <div class="list-group" style="margin-bottom:0;">
          <?php foreach ($callbacks_today as $cb) { ?>
          <div class="list-group-item ccp-callback-item ccp-callback-select-lead" style="border-left:3px solid #2563eb;cursor:pointer;"
               data-lead-id="<?php echo $cb->lead_id; ?>"
               data-phone="<?php echo e($cb->phonenumber); ?>">
            <div class="tw-flex tw-justify-between tw-items-center">
              <div class="tw-min-w-0 tw-flex-1">
                <span class="tw-font-semibold" style="color:#1a56db;">
                  <?php echo e(trim($cb->first_name . ' ' . $cb->last_name)); ?>
                </span>
                <br>
                <small class="text-muted">
                  <i class="fa fa-phone"></i> <?php echo e($cb->phonenumber); ?>
                  &nbsp;|&nbsp;
                  <i class="fa fa-user"></i> <?php echo e($cb->agent_name); ?>
                </small>
              </div>
              <div class="tw-flex-shrink-0 tw-ml-2">
                <button type="button" class="btn btn-success btn-sm ccp-callback-call-btn"
                  data-phone="<?php echo e($cb->phonenumber); ?>"
                  data-lead-id="<?php echo $cb->lead_id; ?>">
                  <i class="fa fa-phone"></i> <?php echo _l('ccp_call_now'); ?>
                </button>
              </div>
            </div>
          </div>
          <?php } ?>
        </div>
      </div>
      <?php } ?>

      <!-- Empty state -->
      <?php if ($total_all === 0) { ?>
      <div class="text-center text-muted" style="padding:20px;">
        <i class="fa fa-check-circle fa-2x text-success"></i>
        <p class="mtop10"><?php echo _l('ccp_no_callbacks'); ?></p>
      </div>
      <?php } ?>

    </div>
  </div>
</div>
