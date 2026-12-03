<?php defined('BASEPATH') or exit('No direct script access allowed'); ?>
<?php init_head(); ?>
<div id="wrapper">
  <div class="content">

    <div class="row">
      <div class="col-md-12">
        <div class="tw-flex tw-justify-between tw-items-center tw-mb-4">
          <h4 class="tw-mt-0 tw-font-semibold">
            <img src="<?php echo module_dir_url(CCP_MODULE, 'assets/imgs/astraVoIP-logo.jpeg'); ?>" alt="Astra VoIP" style="height: 100px; margin-right: 12px; border-radius: 4px;"> 
            <i class="fa fa-bullhorn"></i> <?php echo $title; ?>
          </h4>
          <button type="button" class="btn btn-primary" id="ccp-add-campaign-btn" data-toggle="modal" data-target="#ccp-campaign-modal">
            <i class="fa-regular fa-plus tw-mr-1"></i> <?php echo _l('ccp_add_campaign'); ?>
          </button>
        </div>
      </div>
    </div>

    <!-- Campaigns List -->
    <div class="row">
      <div class="col-md-12">
        <div class="panel_s">
          <div class="panel-body">
            <?php if (empty($campaigns)) { ?>
            <div class="text-center text-muted" style="padding:40px;">
              <i class="fa fa-bullhorn fa-3x"></i>
              <p class="mtop15"><?php echo _l('ccp_no_campaigns'); ?></p>
            </div>
            <?php } else { ?>
            <div class="table-responsive">
              <table class="table table-striped table-hover dt-table" id="ccp-campaigns-table">
                <thead>
                  <tr>
                    <th style="width:5%">#</th>
                    <th><?php echo _l('ccp_campaign_name'); ?></th>
                    <th><?php echo _l('ccp_service_type'); ?></th>
                    <th><?php echo _l('ccp_campaign_description'); ?></th>
                    <th><?php echo _l('ccp_campaign_agents'); ?></th>
                    <th style="width:15%"><?php echo _l('ccp_actions'); ?></th>
                  </tr>
                </thead>
                <tbody>
                  <?php foreach ($campaigns as $campaign) { ?>
                  <tr data-campaign-id="<?php echo $campaign->id; ?>">
                    <td><?php echo $campaign->id; ?></td>
                    <td><strong><?php echo e($campaign->name); ?></strong></td>
                    <td>
                      <?php if (!empty($campaign->service_type)) { ?>
                        <span class="label label-default"><?php echo e($campaign->service_type); ?></span>
                      <?php } else { ?>
                        <span class="text-muted">—</span>
                      <?php } ?>
                    </td>
                    <td><?php echo e($campaign->description ?: '—'); ?></td>
                    <td>
                      <span class="ccp-campaign-agent-badges" id="ccp-agents-<?php echo $campaign->id; ?>">
                        <i class="fa fa-spinner fa-spin fa-sm"></i>
                      </span>
                    </td>
                    <td>
                      <button type="button" class="btn btn-default btn-sm ccp-edit-campaign"
                        data-id="<?php echo $campaign->id; ?>"
                        data-name="<?php echo e($campaign->name); ?>"
                        data-description="<?php echo e($campaign->description); ?>"
                        data-service-type="<?php echo e($campaign->service_type ?? ''); ?>"
                        title="<?php echo _l('ccp_edit_campaign'); ?>">
                        <i class="fa fa-pencil"></i>
                      </button>
                      <button type="button" class="btn btn-info btn-sm ccp-manage-agents"
                        data-id="<?php echo $campaign->id; ?>"
                        data-name="<?php echo e($campaign->name); ?>"
                        title="<?php echo _l('ccp_assign_agents'); ?>">
                        <i class="fa fa-users"></i>
                      </button>
                      <button type="button" class="btn btn-danger btn-sm ccp-delete-campaign"
                        data-id="<?php echo $campaign->id; ?>"
                        data-name="<?php echo e($campaign->name); ?>"
                        title="<?php echo _l('ccp_delete_campaign'); ?>">
                        <i class="fa fa-trash"></i>
                      </button>
                    </td>
                  </tr>
                  <?php } ?>
                </tbody>
              </table>
            </div>
            <?php } ?>
          </div>
        </div>
      </div>
    </div>

  </div>
</div>

<!-- Campaign Create/Edit Modal -->
<div class="modal fade" id="ccp-campaign-modal" tabindex="-1" role="dialog">
  <div class="modal-dialog" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <button type="button" class="close" data-dismiss="modal"><span>&times;</span></button>
        <h4 class="modal-title" id="ccp-campaign-modal-title"><?php echo _l('ccp_add_campaign'); ?></h4>
      </div>
      <div class="modal-body">
        <input type="hidden" id="ccp-campaign-id" value="">
        <div class="form-group">
          <label for="ccp-campaign-name"><?php echo _l('ccp_campaign_name'); ?> <span class="text-danger">*</span></label>
          <input type="text" class="form-control" id="ccp-campaign-name" placeholder="<?php echo _l('ccp_campaign_name'); ?>">
        </div>
        <div class="form-group">
          <label for="ccp-campaign-desc"><?php echo _l('ccp_campaign_description'); ?></label>
          <textarea class="form-control" id="ccp-campaign-desc" rows="3"></textarea>
        </div>
        <div class="form-group">
          <label for="ccp-campaign-svc"><?php echo _l('ccp_service_type'); ?></label>
          <select class="selectpicker" id="ccp-campaign-svc" data-width="100%">
            <option value=""><?php echo _l('ccp_all_campaigns'); ?></option>
            <?php foreach ($service_types as $key => $label) { ?>
            <option value="<?php echo e($key); ?>"><?php echo e($label); ?></option>
            <?php } ?>
          </select>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-dismiss="modal"><?php echo _l('close'); ?></button>
        <button type="button" class="btn btn-primary" id="ccp-save-campaign"><?php echo _l('ccp_save'); ?></button>
      </div>
    </div>
  </div>
</div>

<!-- Agent Assignment Modal -->
<div class="modal fade" id="ccp-agents-modal" tabindex="-1" role="dialog">
  <div class="modal-dialog" role="document">
    <div class="modal-content">
      <div class="modal-header">
        <button type="button" class="close" data-dismiss="modal"><span>&times;</span></button>
        <h4 class="modal-title">
          <i class="fa fa-users"></i> <?php echo _l('ccp_assign_agents'); ?>
          — <span id="ccp-agents-campaign-name"></span>
        </h4>
      </div>
      <div class="modal-body">
        <input type="hidden" id="ccp-agents-campaign-id" value="">
        <div class="form-group">
          <label><?php echo _l('ccp_staff_member'); ?></label>
          <select id="ccp-agents-select" class="selectpicker" data-width="100%" data-live-search="true" multiple data-actions-box="true">
            <?php foreach ($staff as $s) { ?>
            <option value="<?php echo $s['staffid']; ?>"><?php echo $s['firstname'] . ' ' . $s['lastname']; ?></option>
            <?php } ?>
          </select>
        </div>
      </div>
      <div class="modal-footer">
        <button type="button" class="btn btn-default" data-dismiss="modal"><?php echo _l('close'); ?></button>
        <button type="button" class="btn btn-primary" id="ccp-save-agents"><?php echo _l('ccp_save'); ?></button>
      </div>
    </div>
  </div>
</div>

<?php init_tail(); ?>
<script>
var ccpCampaignsConfig = {
    create_url: admin_url + 'call_center_pro/create_campaign',
    update_url: admin_url + 'call_center_pro/update_campaign',
    delete_url: admin_url + 'call_center_pro/delete_campaign',
    save_agents_url: admin_url + 'call_center_pro/save_campaign_agents',
    get_agents_url: admin_url + 'call_center_pro/get_campaign_agents',
    csrf_name: '<?php echo $this->security->get_csrf_token_name(); ?>',
    csrf_hash: '<?php echo $this->security->get_csrf_hash(); ?>'
};
</script>
<script src="<?php echo module_dir_url(CCP_MODULE, 'assets/js/ccp_campaigns.js'); ?>?v=100"></script>
</body>
</html>
