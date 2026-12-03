<?php defined('BASEPATH') or exit('No direct script access allowed'); ?>

<!-- CCP Softphone Widget — Simplified floating call UI -->
<div id="ccp-softphone" class="ccp-softphone-container" style="display:none;">

    <!-- STATE: CONNECTING (sending originate to PBX) -->
    <div class="ccp-sp-state ccp-sp-connecting" id="ccp-sp-connecting">
        <div class="ccp-sp-header">
            <i class="fa fa-phone ccp-sp-pulse"></i>
            <span class="ccp-sp-title"><?php echo _l('ccp_sp_connecting'); ?></span>
        </div>
        <div class="ccp-sp-body">
            <div class="ccp-sp-callee-name" id="ccp-sp-callee-name"></div>
            <div class="ccp-sp-callee-number" id="ccp-sp-callee-number"></div>
            <div class="ccp-sp-status-text" id="ccp-sp-status-connecting">
                <i class="fa fa-spinner fa-spin"></i> <?php echo _l('ccp_sp_connecting_pbx'); ?>
            </div>
        </div>
        <div class="ccp-sp-actions">
            <button type="button" class="btn ccp-sp-btn-hangup" id="ccp-sp-btn-cancel" title="<?php echo _l('ccp_sp_disconnect'); ?>">
                <i class="fa fa-phone ccp-sp-icon-decline"></i>
            </button>
        </div>
    </div>

    <!-- STATE: CONNECTED (originate accepted by PBX) -->
    <div class="ccp-sp-state ccp-sp-incall" id="ccp-sp-connected" style="display:none;">
        <div class="ccp-sp-header">
            <i class="fa fa-phone ccp-sp-active-icon"></i>
            <span class="ccp-sp-title"><?php echo _l('ccp_sp_connected'); ?></span>
        </div>
        <div class="ccp-sp-body">
            <div class="ccp-sp-callee-name" id="ccp-sp-connected-name"></div>
            <div class="ccp-sp-callee-number" id="ccp-sp-connected-number"></div>
            <div class="ccp-sp-status-text" id="ccp-sp-call-state">
                <i class="fa fa-circle ccp-sp-live-dot"></i> <?php echo _l('ccp_sp_call_sent_pbx'); ?>
            </div>
        </div>
        <div class="ccp-sp-actions">
            <button type="button" class="btn ccp-sp-btn-hangup" id="ccp-sp-btn-hangup" title="<?php echo _l('ccp_sp_hangup'); ?>">
                <i class="fa fa-phone ccp-sp-icon-decline"></i>
            </button>
        </div>
    </div>

    <!-- STATE: CALL ENDED -->
    <div class="ccp-sp-state ccp-sp-ended" id="ccp-sp-ended" style="display:none;">
        <div class="ccp-sp-header">
            <i class="fa fa-phone ccp-sp-icon-decline"></i>
            <span class="ccp-sp-title"><?php echo _l('ccp_sp_call_ended'); ?></span>
        </div>
        <div class="ccp-sp-body">
            <div class="ccp-sp-callee-name" id="ccp-sp-ended-name"></div>
            <div class="ccp-sp-callee-number" id="ccp-sp-ended-number"></div>
            <div class="ccp-sp-cdr-info" id="ccp-sp-cdr-info">
                <div class="ccp-sp-cdr-row">
                    <span class="ccp-sp-cdr-label"><?php echo _l('ccp_sp_disposition'); ?></span>
                    <span class="ccp-sp-cdr-value" id="ccp-sp-cdr-disp">—</span>
                </div>
                <div class="ccp-sp-cdr-row">
                    <span class="ccp-sp-cdr-label"><?php echo _l('ccp_sp_duration_label'); ?></span>
                    <span class="ccp-sp-cdr-value" id="ccp-sp-cdr-duration">—</span>
                </div>
                <div class="ccp-sp-cdr-row">
                    <span class="ccp-sp-cdr-label"><?php echo _l('ccp_sp_billsec'); ?></span>
                    <span class="ccp-sp-cdr-value" id="ccp-sp-cdr-billsec">—</span>
                </div>
            </div>
            <div class="ccp-sp-status-text" id="ccp-sp-ended-status">
                <i class="fa fa-spinner fa-spin"></i> <?php echo _l('ccp_sp_fetching_cdr'); ?>
            </div>
        </div>
        <div class="ccp-sp-actions">
            <button type="button" class="btn ccp-sp-btn-close" id="ccp-sp-btn-close" title="<?php echo _l('ccp_sp_close'); ?>">
                <i class="fa fa-times"></i> <?php echo _l('ccp_sp_close'); ?>
            </button>
        </div>
    </div>

    <!-- STATE: ERROR -->
    <div class="ccp-sp-state ccp-sp-error" id="ccp-sp-error" style="display:none;">
        <div class="ccp-sp-header">
            <i class="fa fa-exclamation-triangle"></i>
            <span class="ccp-sp-title"><?php echo _l('ccp_sp_call_failed'); ?></span>
        </div>
        <div class="ccp-sp-body">
            <div class="ccp-sp-error-msg" id="ccp-sp-error-msg"></div>
        </div>
        <div class="ccp-sp-actions">
            <button type="button" class="btn ccp-sp-btn-close" id="ccp-sp-btn-close-error" title="<?php echo _l('ccp_sp_close'); ?>">
                <i class="fa fa-times"></i> <?php echo _l('ccp_sp_close'); ?>
            </button>
        </div>
    </div>

    <!-- Drag handle -->
    <div class="ccp-sp-drag-handle" title="<?php echo _l('ccp_sp_drag_to_move'); ?>">
        <i class="fa fa-ellipsis-h"></i>
    </div>
</div>
