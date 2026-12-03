<?php
defined('BASEPATH') or exit('No direct script access allowed');
?>

<!-- Injected inside native Perfex Settings page — NO init_head/init_tail, NO form tag -->

<div class="row">
  <div class="col-md-12">

    <!-- Section: AMI Connection -->
    <div class="panel_s">
      <div class="panel-body">
        <h4 class="no-margin font-bold">
          <img src="<?php echo module_dir_url(CCP_MODULE, 'assets/imgs/astraVoIP-logo.jpeg'); ?>" alt="Astra VoIP" style="height: 100px;">
          <i class="fa fa-plug"></i> <?php echo _l('ccp_ami_settings'); ?>
        </h4>
        <hr class="hr-panel-heading" />
        <p class="text-muted"><?php echo _l('ccp_ami_settings_desc'); ?></p>

        <div class="row">
          <div class="col-md-6">
            <?php echo render_input('settings[ccp_ami_host]', _l('ccp_ami_host'), get_option('ccp_ami_host'), 'text', ['placeholder' => 'e.g. 192.168.1.10']); ?>
          </div>
          <div class="col-md-6">
            <?php echo render_input('settings[ccp_ami_port]', _l('ccp_ami_port'), get_option('ccp_ami_port'), 'text', ['placeholder' => '5038']); ?>
          </div>
        </div>

        <div class="row">
          <div class="col-md-6">
            <?php echo render_input('settings[ccp_ami_user]', _l('ccp_ami_user'), get_option('ccp_ami_user'), 'text', ['placeholder' => 'AMI username']); ?>
          </div>
          <div class="col-md-6">
            <div class="form-group">
              <label for="ccp_ami_pass" class="control-label"><?php echo _l('ccp_ami_pass'); ?></label>
              <input type="password" class="form-control" name="ccp_ami_pass" id="ccp_ami_pass"
                     value=""
                     placeholder="<?php echo get_option('ccp_ami_pass') ? '••••••••' : _l('ccp_enter_password'); ?>">
              <small class="text-muted"><?php echo _l('ccp_password_placeholder'); ?></small>
            </div>
          </div>
        </div>

        <!-- Test Connection Button -->
        <div class="row">
          <div class="col-md-12">
            <button type="button" class="btn btn-default btn-sm" id="ccp-test-ami-btn">
              <i class="fa fa-plug"></i> <?php echo _l('ccp_test_connection'); ?>
            </button>
            <span id="ccp-ami-test-result" class="mleft5" style="display:none;"></span>
          </div>
        </div>
      </div>
    </div>

    <!-- Section: CDR Database -->
    <div class="panel_s">
      <div class="panel-body">
        <h4 class="no-margin font-bold">
          <i class="fa fa-database"></i> <?php echo _l('ccp_cdr_settings'); ?>
        </h4>
        <hr class="hr-panel-heading" />
        <p class="text-muted"><?php echo _l('ccp_cdr_settings_desc'); ?></p>

        <div class="row">
          <div class="col-md-6">
            <?php echo render_input('settings[ccp_cdr_host]', _l('ccp_cdr_host'), get_option('ccp_cdr_host'), 'text', ['placeholder' => 'e.g. 192.168.1.10']); ?>
          </div>
          <div class="col-md-6">
            <?php echo render_input('settings[ccp_cdr_name]', _l('ccp_cdr_name'), get_option('ccp_cdr_name'), 'text', ['placeholder' => 'e.g. asteriskcdrdb']); ?>
          </div>
        </div>

        <div class="row">
          <div class="col-md-6">
            <?php echo render_input('settings[ccp_cdr_user]', _l('ccp_cdr_user'), get_option('ccp_cdr_user'), 'text', ['placeholder' => 'CDR DB username']); ?>
          </div>
          <div class="col-md-6">
            <div class="form-group">
              <label for="ccp_cdr_pass" class="control-label"><?php echo _l('ccp_cdr_pass'); ?></label>
              <input type="password" class="form-control" name="ccp_cdr_pass" id="ccp_cdr_pass"
                     value=""
                     placeholder="<?php echo get_option('ccp_cdr_pass') ? '••••••••' : _l('ccp_enter_password'); ?>">
              <small class="text-muted"><?php echo _l('ccp_password_placeholder'); ?></small>
            </div>
          </div>
        </div>

        <!-- Manual CDR Sync Button -->
        <div class="row">
          <div class="col-md-12">
            <button type="button" class="btn btn-default btn-sm" id="ccp-sync-now-btn">
              <i class="fa fa-refresh"></i> <?php echo _l('ccp_sync_now'); ?>
            </button>
            <span id="ccp-sync-result" class="mleft5" style="display:none;"></span>
          </div>
        </div>
      </div>
    </div>

    <!-- Section: Privacy & Lead Security -->
    <div class="panel_s">
      <div class="panel-body">
        <h4 class="no-margin font-bold">
          <i class="fa fa-shield"></i> <?php echo _l('ccp_privacy_settings'); ?>
        </h4>
        <hr class="hr-panel-heading" />
        <p class="text-muted"><?php echo _l('ccp_privacy_settings_desc'); ?></p>

        <div class="row">
          <div class="col-md-12">
            <?php echo render_yes_no_option('ccp_hide_phone_numbers', _l('ccp_hide_phone_numbers'), _l('ccp_hide_phone_numbers_help')); ?>
          </div>
        </div>
      </div>
    </div>

    <!-- Section: Channel & Extensions -->
    <div class="panel_s">
      <div class="panel-body">
        <h4 class="no-margin font-bold">
          <i class="fa fa-headphones"></i> <?php echo _l('ccp_channel_extensions'); ?>
        </h4>
        <hr class="hr-panel-heading" />

        <!-- Channel Technology & Context -->
        <div class="row">
          <div class="col-md-6">
            <div class="form-group">
              <label for="ccp_channel_type" class="control-label"><?php echo _l('ccp_channel_type'); ?></label>
              <select class="form-control" name="settings[ccp_channel_type]" id="ccp_channel_type">
                <option value="SIP" <?php echo get_option('ccp_channel_type') === 'SIP' ? 'selected' : ''; ?>>SIP</option>
                <option value="PJSIP" <?php echo get_option('ccp_channel_type') === 'PJSIP' ? 'selected' : ''; ?>>PJSIP</option>
                <option value="IAX2" <?php echo get_option('ccp_channel_type') === 'IAX2' ? 'selected' : ''; ?>>IAX2</option>
                <option value="LOCAL" <?php echo get_option('ccp_channel_type') === 'LOCAL' ? 'selected' : ''; ?>>Local (dialplan)</option>
              </select>
              <small class="text-muted"><?php echo _l('ccp_channel_type_help'); ?></small>
            </div>
          </div>
          <div class="col-md-6">
            <?php echo render_input('settings[ccp_originate_context]', _l('ccp_originate_context'), get_option('ccp_originate_context') ?: 'from-internal', 'text', ['placeholder' => 'from-internal']); ?>
            <small class="text-muted"><?php echo _l('ccp_originate_context_help'); ?></small>
          </div>
        </div>

        <hr />

        <!-- Trunk Name & Originate Mode -->
        <div class="row">
          <div class="col-md-6">
            <?php echo render_input('settings[ccp_trunk_name]', _l('ccp_trunk_name'), get_option('ccp_trunk_name'), 'text', ['placeholder' => 'e.g. Trunk_33547740462']); ?>
            <small class="text-muted"><?php echo _l('ccp_trunk_name_help'); ?></small>
          </div>
          <div class="col-md-6">
            <div class="form-group">
              <label for="ccp_originate_mode" class="control-label"><?php echo _l('ccp_originate_mode'); ?></label>
              <select class="form-control" name="settings[ccp_originate_mode]" id="ccp_originate_mode">
                <option value="local" <?php echo get_option('ccp_originate_mode') !== 'direct' ? 'selected' : ''; ?>>
                  <?php echo _l('ccp_originate_mode_local'); ?>
                </option>
                <option value="direct" <?php echo get_option('ccp_originate_mode') === 'direct' ? 'selected' : ''; ?>>
                  <?php echo _l('ccp_originate_mode_direct'); ?>
                </option>
              </select>
              <small class="text-muted"><?php echo _l('ccp_originate_mode_help'); ?></small>
            </div>
          </div>
        </div>
        <hr />

        <!-- Call Recording (FreePBX MixMonitor / sub-record-check) -->
        <div class="row">
          <div class="col-md-6">
            <div class="form-group">
              <label for="ccp_force_record" class="control-label"><?php echo _l('ccp_force_record'); ?></label>
              <select class="form-control" name="settings[ccp_force_record]" id="ccp_force_record">
                <option value="1" <?php echo get_option('ccp_force_record') !== '0' ? 'selected' : ''; ?>><?php echo _l('ccp_force_record_enabled'); ?></option>
                <option value="0" <?php echo get_option('ccp_force_record') === '0' ? 'selected' : ''; ?>><?php echo _l('ccp_force_record_disabled'); ?></option>
              </select>
              <small class="text-muted"><?php echo _l('ccp_force_record_help'); ?></small>
            </div>
          </div>
          <div class="col-md-6">
            <div class="alert alert-info" style="margin-top:5px; margin-bottom:0; font-size:12px;">
              <strong><i class="fa fa-info-circle"></i> <?php echo _l('ccp_freepbx_recording_notice_title'); ?></strong><br>
              <?php echo _l('ccp_freepbx_recording_notice_desc'); ?>
            </div>
          </div>
        </div>

        <hr />

        <!-- Staff Extensions Table -->
        <div class="row">
          <div class="col-md-8">
            <h5 class="font-bold"><?php echo _l('ccp_staff_extensions'); ?></h5>
            <p class="text-muted"><?php echo _l('ccp_staff_extensions_desc'); ?></p>
          </div>
          <div class="col-md-4 text-right" style="padding-top:10px;">
            <a href="<?php echo admin_url('call_center_pro/campaigns'); ?>" class="btn btn-default btn-sm" target="_blank">
              <i class="fa fa-bullhorn"></i> <?php echo _l('ccp_manage_campaigns'); ?>
            </a>
          </div>
        </div>

        <!-- Mobile Fallback Info Box -->
        <div class="alert alert-info" style="border-left: 4px solid #3498db;">
          <strong><i class="fa fa-mobile"></i> <?php echo _l('ccp_mobile_fallback_mode'); ?></strong><br>
          <?php echo _l('ccp_mobile_fallback_info'); ?>
        </div>

        <div class="table-responsive">
          <table class="table table-striped table-bordered" id="ccp-staff-ext-table">
            <thead>
              <tr>
                <th><?php echo _l('ccp_staff_member'); ?></th>
                <th style="width:140px;"><?php echo _l('ccp_extension'); ?></th>
                <th style="width:220px;"><?php echo _l('ccp_assigned_campaign'); ?></th>
                <th style="width:120px;"><?php echo _l('ccp_actions'); ?></th>
              </tr>
            </thead>
            <tbody>
              <?php
              $CI = &get_instance();
              $CI->load->model(CCP_MODULE . '/Call_center_pro_model');
              $staff_exts = $CI->Call_center_pro_model->get_all_staff_extensions();
              $all_campaigns = $CI->Call_center_pro_model->get_campaigns();
              if (!empty($staff_exts)):
                  foreach ($staff_exts as $se):
              ?>
              <tr data-staff-id="<?php echo $se['staff_id']; ?>">
                <td><?php echo e($se['firstname'] . ' ' . $se['lastname']); ?></td>
                <td>
                  <input type="text" class="form-control input-sm ccp-ext-input"
                         value="<?php echo htmlspecialchars($se['extension']); ?>"
                         placeholder="e.g. 101">
                </td>
                <td>
                  <select class="form-control input-sm ccp-campaign-select">
                    <option value="0">-- <?php echo _l('ccp_no_campaign'); ?> --</option>
                    <?php if (!empty($all_campaigns)): foreach ($all_campaigns as $camp): 
                      $cId = is_object($camp) ? $camp->id : $camp['id'];
                      $cName = is_object($camp) ? $camp->name : $camp['name'];
                      $cSvc = is_object($camp) ? $camp->service_type : (isset($camp['service_type']) ? $camp['service_type'] : '');
                      $seCampId = isset($se['campaign_id']) ? $se['campaign_id'] : (isset($se->campaign_id) ? $se->campaign_id : 0);
                    ?>
                      <option value="<?php echo $cId; ?>" <?php echo ((int)$seCampId === (int)$cId) ? 'selected' : ''; ?>>
                        <?php echo e($cName . ($cSvc ? ' (' . $cSvc . ')' : '')); ?>
                      </option>
                    <?php endforeach; endif; ?>
                  </select>
                </td>
                <td>
                  <button type="button" class="btn btn-info btn-xs ccp-save-ext-btn">
                    <i class="fa fa-check"></i> <?php echo _l('ccp_save'); ?>
                  </button>
                  <button type="button" class="btn btn-danger btn-xs ccp-del-ext-btn">
                    <i class="fa fa-trash"></i>
                  </button>
                </td>
              </tr>
              <?php
                  endforeach;
              endif;
              ?>
            </tbody>
          </table>
        </div>

        <!-- Add New Extension Section -->
        <div class="panel panel-default" style="margin-top:20px; background-color: #fbfbfb; border: 1px dashed #d0d0d0;">
          <div class="panel-heading" style="background-color: transparent; font-weight: 600;">
            <i class="fa fa-user-plus text-success"></i> <?php echo _l('ccp_add_extension'); ?>
          </div>
          <div class="panel-body">
            <div class="row">
              <div class="col-md-4">
                <label class="control-label" for="ccp-new-staff-select"><?php echo _l('ccp_staff_member'); ?></label>
                <select class="form-control" id="ccp-new-staff-select">
                  <option value=""><?php echo _l('ccp_select_staff'); ?></option>
                  <?php
                  $all_staff = $CI->db->select('staffid, firstname, lastname')
                      ->where('active', 1)
                      ->order_by('firstname', 'ASC')
                      ->get(db_prefix() . 'staff')
                      ->result();
                  foreach ($all_staff as $s):
                  ?>
                  <option value="<?php echo $s->staffid; ?>"><?php echo e($s->firstname . ' ' . $s->lastname); ?></option>
                  <?php endforeach; ?>
                </select>
              </div>
              <div class="col-md-3">
                <label class="control-label" for="ccp-new-ext-input"><?php echo _l('ccp_extension'); ?></label>
                <input type="text" class="form-control" id="ccp-new-ext-input" placeholder="e.g. 10103">
              </div>
              <div class="col-md-3">
                <label class="control-label" for="ccp-new-campaign-select"><?php echo _l('ccp_assigned_campaign'); ?></label>
                <select class="form-control" id="ccp-new-campaign-select">
                  <option value="0">-- <?php echo _l('ccp_no_campaign'); ?> --</option>
                  <?php if (!empty($all_campaigns)): foreach ($all_campaigns as $camp): 
                    $cId = is_object($camp) ? $camp->id : $camp['id'];
                    $cName = is_object($camp) ? $camp->name : $camp['name'];
                    $cSvc = is_object($camp) ? $camp->service_type : (isset($camp['service_type']) ? $camp['service_type'] : '');
                  ?>
                    <option value="<?php echo $cId; ?>"><?php echo e($cName . ($cSvc ? ' (' . $cSvc . ')' : '')); ?></option>
                  <?php endforeach; endif; ?>
                </select>
              </div>
              <div class="col-md-2" style="padding-top: 25px;">
                <button type="button" class="btn btn-success btn-block" id="ccp-add-ext-btn">
                  <i class="fa fa-plus"></i> <?php echo _l('ccp_add_extension'); ?>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

  </div>
</div>

<!-- JavaScript for Test Connection, Sync, and Staff Extensions -->
<script>
document.addEventListener('DOMContentLoaded', function() {
    var $ = jQuery;

    // Test AMI Connection
    $('#ccp-test-ami-btn').on('click', function() {
        var btn = $(this);
        var originalHtml = btn.html();
        btn.prop('disabled', true).html('<i class="fa fa-spinner fa-spin"></i> <?php echo addslashes(_l("ccp_testing")); ?>');
        $('#ccp-ami-test-result').hide();

        $.post(admin_url + 'call_center_pro/test_connection', {
            <?php echo $this->security->get_csrf_token_name(); ?>: '<?php echo $this->security->get_csrf_hash(); ?>'
        }, function(resp) {
            var r = (typeof resp === 'string') ? JSON.parse(resp) : resp;
            var resultEl = $('#ccp-ami-test-result');
            resultEl.removeClass('text-success text-danger');
            if (r.success) {
                resultEl.addClass('text-success').html('<i class="fa fa-check"></i> <?php echo addslashes(_l("ccp_test_success")); ?>');
            } else {
                resultEl.addClass('text-danger').html('<i class="fa fa-times"></i> ' + (r.error || '<?php echo addslashes(_l("ccp_test_failed")); ?>'));
            }
            resultEl.show();
            btn.prop('disabled', false).html(originalHtml);
        }).fail(function() {
            btn.prop('disabled', false).html(originalHtml);
            $('#ccp-ami-test-result').removeClass('text-success').addClass('text-danger')
                .html('<i class="fa fa-times"></i> <?php echo addslashes(_l("ccp_test_failed")); ?>').show();
        });
    });

    // Manual CDR Sync
    $('#ccp-sync-now-btn').on('click', function() {
        var btn = $(this);
        var originalHtml = btn.html();
        btn.prop('disabled', true).html('<i class="fa fa-spinner fa-spin"></i> <?php echo addslashes(_l("ccp_syncing")); ?>');
        $('#ccp-sync-result').hide();

        $.post(admin_url + 'call_center_pro/sync_now', {
            <?php echo $this->security->get_csrf_token_name(); ?>: '<?php echo $this->security->get_csrf_hash(); ?>'
        }, function(resp) {
            var r = (typeof resp === 'string') ? JSON.parse(resp) : resp;
            var resultEl = $('#ccp-sync-result');
            resultEl.removeClass('text-success text-danger');
            if (r.success) {
                resultEl.addClass('text-success').html('<i class="fa fa-check"></i> ' + (r.message || '<?php echo addslashes(_l("ccp_sync_complete")); ?>'));
            } else {
                resultEl.addClass('text-danger').html('<i class="fa fa-times"></i> ' + (r.error || '<?php echo addslashes(_l("ccp_sync_error")); ?>'));
            }
            resultEl.show();
            btn.prop('disabled', false).html(originalHtml);
        }).fail(function() {
            btn.prop('disabled', false).html(originalHtml);
            $('#ccp-sync-result').removeClass('text-success').addClass('text-danger')
                .html('<i class="fa fa-times"></i> <?php echo addslashes(_l("ccp_sync_error")); ?>').show();
        });
    });

    // ── Staff Extensions CRUD ──────────────────────────────────────────────

    // Save existing extension
    $(document).on('click', '.ccp-save-ext-btn', function() {
        var $row = $(this).closest('tr');
        var staffId = $row.data('staff-id');
        var ext = $row.find('.ccp-ext-input').val().trim();
        var campId = $row.find('.ccp-campaign-select').val() || 0;
        if (!ext) { alert_float('warning', '<?php echo addslashes(_l("ccp_ext_required")); ?>'); return; }

        $.post(admin_url + 'call_center_pro/save_staff_extension', {
            staff_id: staffId, extension: ext, campaign_id: campId
        }, function(resp) {
            var r = (typeof resp === 'string') ? JSON.parse(resp) : resp;
            if (r.success) {
                alert_float('success', '<?php echo addslashes(_l("ccp_ext_saved")); ?>');
            } else {
                alert_float('danger', r.error || '<?php echo addslashes(_l("ccp_ext_error_saving")); ?>');
            }
        });
    });

    // Delete extension
    $(document).on('click', '.ccp-del-ext-btn', function() {
        var $row = $(this).closest('tr');
        var staffId = $row.data('staff-id');
        if (!confirm('<?php echo addslashes(_l("ccp_remove_ext_confirm")); ?>')) return;

        $.post(admin_url + 'call_center_pro/delete_staff_extension', {
            staff_id: staffId
        }, function(resp) {
            var r = (typeof resp === 'string') ? JSON.parse(resp) : resp;
            if (r.success) {
                $row.fadeOut(300, function() { $(this).remove(); });
                alert_float('success', '<?php echo addslashes(_l("ccp_ext_removed")); ?>');
            }
        });
    });

    // Add new extension
    $('#ccp-add-ext-btn').on('click', function() {
        var staffId = $('#ccp-new-staff-select').val();
        var ext = $('#ccp-new-ext-input').val().trim();
        var campId = $('#ccp-new-campaign-select').val() || 0;
        if (!staffId) { alert_float('warning', '<?php echo addslashes(_l("ccp_select_staff_member")); ?>'); return; }
        if (!ext) { alert_float('warning', '<?php echo addslashes(_l("ccp_enter_extension")); ?>'); return; }

        var staffName = $('#ccp-new-staff-select option:selected').text();

        $.post(admin_url + 'call_center_pro/save_staff_extension', {
            staff_id: staffId, extension: ext, campaign_id: campId
        }, function(resp) {
            var r = (typeof resp === 'string') ? JSON.parse(resp) : resp;
            if (r.success) {
                // Check if row already exists (update)
                var $existing = $('tr[data-staff-id="' + staffId + '"]');
                if ($existing.length) {
                    $existing.find('.ccp-ext-input').val(ext);
                    $existing.find('.ccp-campaign-select').val(campId);
                } else {
                    // Reload to get populated campaign options cleanly
                    location.reload();
                    return;
                }
                $('#ccp-new-staff-select').val('');
                $('#ccp-new-ext-input').val('');
                $('#ccp-new-campaign-select').val('0');
                alert_float('success', '<?php echo addslashes(_l("ccp_ext_added_for")); ?>'.replace('%s', staffName));
            } else {
                alert_float('danger', r.error || '<?php echo addslashes(_l("ccp_ext_error_adding")); ?>');
            }
        });
    });

    // ── Test Number Format ────────────────────────────────────────────────────
    $('#ccp-test-format-btn').on('click', function() {
        var num = $('#ccp-test-number-input').val().trim();
        if (!num) {
            alert_float('warning', 'Enter a phone number to test.');
            return;
        }
        var btn = $(this);
        btn.prop('disabled', true);
        $('#ccp-test-format-result').hide();

        $.post(admin_url + 'call_center_pro/test_dial_format', {
            number: num
        }, function(resp) {
            var r = (typeof resp === 'string') ? JSON.parse(resp) : resp;
            var resultEl = $('#ccp-test-format-result');
            if (r.success) {
                resultEl.removeClass('text-danger').addClass('text-success')
                    .html('<i class="fa fa-check"></i> <?php echo addslashes(_l("ccp_test_number_result")); ?>: <code>' + r.formatted + '</code>');
            } else {
                resultEl.removeClass('text-success').addClass('text-danger')
                    .html('<i class="fa fa-times"></i> ' + (r.error || 'Error'));
            }
            resultEl.show();
            btn.prop('disabled', false);
        }).fail(function() {
            btn.prop('disabled', false);
            $('#ccp-test-format-result').removeClass('text-success').addClass('text-danger')
                .html('<i class="fa fa-times"></i> Server error').show();
        });
    });
});
</script>
