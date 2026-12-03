<?php defined('BASEPATH') or exit('No direct script access allowed'); ?>
<?php init_head(); ?>
<div id="wrapper">
  <div class="content">
    <div class="row">
      <div class="col-md-12">

        <?php if (!$this->import->isSimulation()) { ?>
        <div class="alert alert-info">
          <?php echo $this->import->importGuidelinesInfoHtml(); ?>
        </div>
        <?php } ?>

        <h4 class="tw-font-semibold tw-text-lg tw-text-neutral-700 tw-flex tw-justify-between tw-items-center">
          <?php echo _l('ccp_import_leads'); ?>
          <?php echo $this->import->downloadSampleFormHtml(); ?>
        </h4>

        <div class="panel_s">
          <div class="panel-body">
            <?php echo $this->import->maxInputVarsWarningHtml(); ?>

            <?php if (!$this->import->isSimulation()) { ?>
            <?php echo $this->import->createSampleTableHtml(); ?>
            <?php } else { ?>
            <div class="tw-mb-6">
              <?php echo $this->import->simulationDataInfo(); ?>
            </div>
            <?php echo $this->import->createSampleTableHtml(true); ?>
            <?php } ?>

            <div class="tw-mt-4">
              <div class="row">
                <div class="col-md-5">
                  <?php echo form_open_multipart($this->uri->uri_string(), ['id' => 'ccp_import_form']); ?>
                  <?php echo form_hidden('ccp_leads_import', 'true'); ?>

                  <?php echo render_input('file_csv', 'choose_csv_file', '', 'file'); ?>

                  <?php echo render_select(
                      'source',
                      $sources,
                      ['id', 'name'],
                      _l('lead_import_source') . ' (fallback)',
                      $this->input->post('source')
                  ); ?>

                  <?php echo render_select(
                      'responsible',
                      $members,
                      ['staffid', ['firstname', 'lastname']],
                      'leads_import_assignee',
                      $this->input->post('responsible')
                  ); ?>

                  <div class="form-group" app-field-wrapper="pipeline_stage">
                    <label class="control-label">
                      <?php echo _l('ccp_pipeline_stage'); ?> <?php echo _l('ccp_fallback'); ?>
                    </label>
                    <select name="pipeline_stage" class="selectpicker" data-width="100%">
                      <?php foreach ($stages as $s) { ?>
                      <option value="<?php echo e($s); ?>"
                        <?php echo ($this->input->post('pipeline_stage') == $s) ? 'selected' : ($s == 'Leads' ? 'selected' : ''); ?>>
                        <?php echo e($s); ?>
                      </option>
                      <?php } ?>
                    </select>
                  </div>

                  <!-- Service Type fallback -->
                  <div class="form-group" app-field-wrapper="service_type_fallback">
                    <label class="control-label">
                      <?php echo _l('ccp_service_type'); ?> <?php echo _l('ccp_fallback'); ?>
                    </label>
                    <select name="service_type_fallback" class="selectpicker" data-width="100%">
                      <?php foreach (ccp_get_service_types() as $key => $label) { ?>
                      <option value="<?php echo e($key); ?>"
                        <?php echo ($this->input->post('service_type_fallback') == $key || (!$this->input->post('service_type_fallback') && $key == ccp_get_active_service_type())) ? 'selected' : ''; ?>>
                        <?php echo e($label); ?>
                      </option>
                      <?php } ?>
                    </select>
                  </div>

                  <!-- Campaign fallback -->
                  <?php
                  $campaigns_arr = [];
                  foreach ($campaigns as $c) {
                      $campaigns_arr[] = ['id' => $c->id, 'name' => $c->name];
                  }
                  echo render_select(
                      'campaign_id',
                      $campaigns_arr,
                      ['id', 'name'],
                      _l('ccp_campaign') . ' (' . _l('ccp_fallback') . ')',
                      $this->input->post('campaign_id')
                  );
                  ?>

                  <!-- Phase 1: Project Type fallback -->
                  <div class="form-group" app-field-wrapper="project_type">
                    <label class="control-label">
                      <?php echo _l('ccp_project_type'); ?> <?php echo _l('ccp_fallback'); ?>
                    </label>
                    <select name="project_type" class="selectpicker" data-width="100%">
                      <option value=""><?php echo _l('ccp_select'); ?></option>
                      <?php foreach (ccp_get_project_types() as $key => $label) { ?>
                      <option value="<?php echo e($key); ?>"
                        <?php echo ($this->input->post('project_type') == $key) ? 'selected' : ''; ?>>
                        <?php echo e($label); ?>
                      </option>
                      <?php } ?>
                    </select>
                  </div>

                  <!-- Phase 1: Category fallback -->
                  <div class="form-group" app-field-wrapper="category">
                    <label class="control-label">
                      <?php echo _l('ccp_category'); ?> <?php echo _l('ccp_fallback'); ?>
                    </label>
                    <select name="category" class="selectpicker" data-width="100%">
                      <?php foreach (ccp_get_categories() as $key => $label) { ?>
                      <option value="<?php echo e($key); ?>"
                        <?php echo ($this->input->post('category') == $key || (!$this->input->post('category') && $key == 'BtoC')) ? 'selected' : ''; ?>>
                        <?php echo e($label); ?>
                      </option>
                      <?php } ?>
                    </select>
                  </div>

                  <div class="form-group">
                    <button type="button"
                      class="btn btn-primary import btn-import-submit">
                      <?php echo _l('import'); ?>
                    </button>
                    <button type="button"
                      class="btn btn-primary simulate btn-import-submit">
                      <?php echo _l('simulate_import'); ?>
                    </button>
                  </div>
                  <?php echo form_close(); ?>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  </div>
</div>
<?php init_tail(); ?>
<script src="<?php echo base_url('assets/plugins/jquery-validation/additional-methods.min.js'); ?>"></script>
<script>
$(function() {
    appValidateForm($('#ccp_import_form'), {
        file_csv: {
            required: true,
            extension: "csv"
        },
        source: 'required'
    });

    // Import button — submit without simulation
    $('body').on('click', '.btn-import-submit.import', function(e) {
        e.preventDefault();
        $('#ccp_import_form').find('input[name="simulate"]').remove();
        if ($('#ccp_import_form').valid()) {
            $('#ccp_import_form').submit();
        }
    });

    // Simulate button — add hidden simulate field then submit
    $('body').on('click', '.btn-import-submit.simulate', function(e) {
        e.preventDefault();
        if ($('#ccp_import_form').find('input[name="simulate"]').length === 0) {
            $('#ccp_import_form').append('<input type="hidden" name="simulate" value="true">');
        }
        if ($('#ccp_import_form').valid()) {
            $('#ccp_import_form').submit();
        }
    });
});
</script>
</body>
</html>
