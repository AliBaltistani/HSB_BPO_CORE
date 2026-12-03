<?php defined('BASEPATH') or exit('No direct script access allowed'); ?>
<!-- RDV Modal -->
<div class="modal fade" id="ccp-rdv-modal" tabindex="-1" role="dialog">
  <div class="modal-dialog">
    <div class="modal-content">
      <div class="modal-header">
        <button type="button" class="close" data-dismiss="modal" aria-label="Close"><span aria-hidden="true">&times;</span></button>
        <h4 class="modal-title"><i class="fa fa-calendar-plus-o"></i> <?php echo _l('ccp_plan_rdv'); ?></h4>
      </div>
      <div class="modal-body">
        <input type="hidden" id="rdv_lead_id" value="<?php echo intval($lead->id); ?>">

        <div class="form-group">
          <label class="control-label"><?php echo _l('ccp_rdv_date'); ?> <span class="text-danger">*</span></label>
          <div class="input-group date">
            <input type="text" name="rdv_date" id="rdv_date" class="form-control datetimepicker" autocomplete="off" required>
            <div class="input-group-addon"><i class="fa fa-calendar"></i></div>
          </div>
        </div>

        <div class="form-group">
          <label class="control-label"><?php echo _l('ccp_rdv_team'); ?> <span class="text-danger">*</span></label>
          <select name="rdv_team" id="rdv_team" class="selectpicker" data-width="100%" required>
            <option value=""><?php echo _l('ccp_select'); ?></option>
            <?php foreach ($teams as $key => $label) { ?>
            <option value="<?php echo e($key); ?>"><?php echo e($label); ?></option>
            <?php } ?>
          </select>
        </div>

        <div class="form-group">
          <label class="control-label"><?php echo _l('ccp_rdv_intervention_type'); ?> <span class="text-danger">*</span></label>
          <select name="rdv_intervention_type" id="rdv_intervention_type" class="selectpicker" data-width="100%" required>
            <option value=""><?php echo _l('ccp_select'); ?></option>
            <?php foreach ($intervention_types as $key => $label) { ?>
            <option value="<?php echo e($key); ?>"><?php echo e($label); ?></option>
            <?php } ?>
          </select>
        </div>

        <div class="form-group">
          <label class="control-label"><?php echo _l('ccp_rdv_notes'); ?></label>
          <textarea name="rdv_notes" id="rdv_notes" class="form-control" rows="3"></textarea>
        </div>

      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-dismiss="modal"><?php echo _l('close'); ?></button>
        <button type="button" class="btn btn-primary" id="ccp-btn-save-rdv" data-loading-text="<?php echo _l('wait_text'); ?>">
          <i class="fa fa-check"></i> <?php echo _l('ccp_save_rdv'); ?>
        </button>
      </div>
    </div>
  </div>
</div>
