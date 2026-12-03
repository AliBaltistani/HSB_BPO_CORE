<?php defined('BASEPATH') or exit('No direct script access allowed'); ?>
<!-- Profile tab content -->
<div class="row">
  <div class="col-md-6">
    <div class="panel_s">
      <div class="panel-heading">
        <h4 class="panel-title"><?php echo _l('lead_profile'); ?></h4>
      </div>
      <div class="panel-body">
        <table class="table table-striped table-no-bordered">
          <tbody>
            <tr>
              <td class="bold" width="35%"><?php echo _l('ccp_first_name'); ?></td>
              <td><?php echo e($lead->first_name); ?></td>
            </tr>
            <tr>
              <td class="bold"><?php echo _l('ccp_last_name'); ?></td>
              <td><?php echo e($lead->last_name); ?></td>
            </tr>
            <tr>
              <td class="bold"><?php echo _l('ccp_phone'); ?></td>
              <td>
                <?php if (!empty($lead->phonenumber)) { ?>
                  <?php if (ccp_should_hide_phone_numbers()) { ?>
                    <span class="text-muted"><i class="fa fa-lock tw-mr-1"></i> <?php echo ccp_mask_phone($lead->phonenumber); ?></span>
                  <?php } else { ?>
                    <a href="tel:<?php echo e($lead->phonenumber); ?>"><?php echo e($lead->phonenumber); ?></a>
                  <?php } ?>
                <?php } else { echo '—'; } ?>
              </td>
            </tr>
            <tr>
              <td class="bold"><?php echo _l('ccp_email'); ?></td>
              <td>
                <?php if (!empty($lead->email)) { ?>
                <a href="mailto:<?php echo e($lead->email); ?>"><?php echo e($lead->email); ?></a>
                <?php } else { echo '—'; } ?>
              </td>
            </tr>
            <tr>
              <td class="bold"><?php echo _l('ccp_city'); ?></td>
              <td><?php echo e($lead->city ?: '—'); ?></td>
            </tr>
            <tr>
              <td class="bold"><?php echo _l('ccp_source'); ?></td>
              <td><?php echo e($lead->source_name ?: '—'); ?></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>

  <div class="col-md-6">
    <div class="panel_s">
      <div class="panel-heading">
        <h4 class="panel-title"><?php echo _l('ccp_pipeline_stage'); ?></h4>
      </div>
      <div class="panel-body">
        <table class="table table-striped table-no-bordered">
          <tbody>
            <tr>
              <td class="bold" width="40%"><?php echo _l('ccp_pipeline_stage'); ?></td>
              <td>
                <span class="label" style="background:<?php echo e(ccp_stage_color($lead->pipeline_stage)); ?>;color:#fff;">
                  <?php echo e($lead->pipeline_stage); ?>
                </span>
              </td>
            </tr>
            <tr>
              <td class="bold"><?php echo _l('ccp_assigned_agent'); ?></td>
              <td><?php echo e($lead->assigned ? get_staff_full_name($lead->assigned) : '—'); ?></td>
            </tr>
            <tr>
              <td class="bold"><?php echo _l('ccp_callback_datetime'); ?></td>
              <td>
                <?php
                if (!empty($lead->callback_datetime)) {
                    $is_overdue = strtotime($lead->callback_datetime) < time();
                    echo '<span class="' . ($is_overdue ? 'text-danger bold' : '') . '">';
                    echo _dt($lead->callback_datetime);
                    if ($is_overdue) { echo ' <i class="fa fa-exclamation-circle"></i>'; }
                    echo '</span>';
                } else { echo '—'; }
                ?>
              </td>
            </tr>
            <tr>
              <td class="bold"><?php echo _l('ccp_next_call_date'); ?></td>
              <td>
                <?php
                if (!empty($lead->next_call_date)) {
                    $is_overdue = strtotime($lead->next_call_date) < strtotime('today');
                    echo '<span class="' . ($is_overdue ? 'text-danger bold' : '') . '">';
                    echo _d($lead->next_call_date);
                    if ($is_overdue) { echo ' <i class="fa fa-exclamation-circle"></i>'; }
                    echo '</span>';
                } else { echo '—'; }
                ?>
              </td>
            </tr>
            <tr>
              <td class="bold"><?php echo _l('ccp_comment'); ?></td>
              <td><?php echo e($lead->agent_comment ?: '—'); ?></td>
            </tr>
            <tr>
              <td class="bold"><?php echo _l('leads_dt_datecreated'); ?></td>
              <td><?php echo _dt($lead->dateadded); ?></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</div>

<!-- Qualification Panel -->
<div class="row">
  <div class="col-md-12">
    <div class="panel_s">
      <div class="panel-heading">
        <h4 class="panel-title"><i class="fa fa-clipboard"></i> <?php echo _l('ccp_qualification'); ?></h4>
      </div>
      <div class="panel-body">
        <div class="row">
          <div class="col-md-3">
            <table class="table table-striped table-no-bordered">
              <tbody>
                <tr>
                  <td class="bold"><?php echo _l('ccp_project_type'); ?></td>
                  <td><span class="label label-primary"><?php echo e($lead->project_type ?: '—'); ?></span></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="col-md-3">
            <table class="table table-striped table-no-bordered">
              <tbody>
                <tr>
                  <td class="bold"><?php echo _l('ccp_housing_type'); ?></td>
                  <td><?php echo e($lead->housing_type ?: '—'); ?></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="col-md-3">
            <table class="table table-striped table-no-bordered">
              <tbody>
                <tr>
                  <td class="bold"><?php echo _l('ccp_surface'); ?></td>
                  <td><?php echo e($lead->surface ? $lead->surface . ' m²' : '—'); ?></td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="col-md-3">
            <table class="table table-striped table-no-bordered">
              <tbody>
                <tr>
                  <td class="bold"><?php echo _l('ccp_category'); ?></td>
                  <td><span class="label label-info"><?php echo e(isset($lead->category) ? $lead->category : 'BtoC'); ?></span></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- RDV Info Panel (if any RDV exists) -->
<?php if (!empty($rdv_list)) { ?>
<div class="row">
  <div class="col-md-12">
    <div class="panel_s">
      <div class="panel-heading">
        <h4 class="panel-title"><i class="fa fa-calendar-check-o"></i> <?php echo _l('ccp_rdv_info'); ?></h4>
      </div>
      <div class="panel-body panel-table-full">
        <table class="table dt-table" data-order-col="0" data-order-type="asc">
          <thead>
            <tr>
              <th><?php echo _l('ccp_rdv_date'); ?></th>
              <th><?php echo _l('ccp_rdv_team'); ?></th>
              <th><?php echo _l('ccp_rdv_intervention_type'); ?></th>
              <th><?php echo _l('ccp_rdv_notes'); ?></th>
              <th><?php echo _l('options'); ?></th>
            </tr>
          </thead>
          <tbody>
            <?php foreach ($rdv_list as $rdv) { ?>
            <tr id="ccp-rdv-row-<?php echo $rdv->id; ?>">
              <td data-order="<?php echo $rdv->rdv_date; ?>"><?php echo _dt($rdv->rdv_date); ?></td>
              <td><span class="label label-default"><?php echo e($rdv->team); ?></span></td>
              <td><span class="label label-info"><?php echo e($rdv->intervention_type); ?></span></td>
              <td><?php echo e($rdv->notes); ?></td>
              <td>
                <a href="#" class="btn btn-danger btn-xs ccp-delete-rdv" data-id="<?php echo $rdv->id; ?>">
                  <i class="fa fa-trash"></i>
                </a>
              </td>
            </tr>
            <?php } ?>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</div>
<?php } ?>
