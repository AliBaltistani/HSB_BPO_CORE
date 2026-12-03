<?php
defined('BASEPATH') or exit('No direct script access allowed');

/*
|--------------------------------------------------------------------------
| Module Name:     Call Center Pro
| Description:     Unified call center: pipeline, click-to-call, CDR sync
| Version:         3.4.2
| Requires at least: 2.3.*
|--------------------------------------------------------------------------
*/

define('CCP_MODULE', 'call_center_pro');

// Load helper early so functions are available for all hooks
$CI = &get_instance();
$CI->load->helper(CCP_MODULE . '/call_center_pro');

// ── Register activation / deactivation / uninstall ──────────────────────────
register_activation_hook(CCP_MODULE, function () {
    require(__DIR__ . '/install.php');
});

register_deactivation_hook(CCP_MODULE, function () {
    // cleanup temporary data only
});

register_uninstall_hook(CCP_MODULE, function () {
    require(__DIR__ . '/uninstall.php');
});

// ── Database Schema Upgrades (versioned) ────────────────────────────────────
hooks()->add_action('app_init', 'ccp_app_init');
function ccp_app_init()
{
    $current_db_version = get_option('ccp_db_version');
    if ($current_db_version === false) {
        // First run — option doesn't exist yet
        add_option('ccp_db_version', '0');
        $current_db_version = '0';
    }

    // Safety guard: if ccp_originate_mode was accidentally set to direct by v3.4.1, restore to local for FreePBX
    if (get_option('ccp_originate_mode') === 'direct') {
        update_option('ccp_originate_mode', 'local');
    }

    $latest_version = 107;
    if ((int) $current_db_version >= $latest_version) {
        return; // Already up-to-date — skip all migration queries
    }

    $updates_dir = __DIR__ . '/updates/';
    $versions = [100, 101, 102, 103, 104, 105, 106, 107];

    foreach ($versions as $version) {
        if ((int) $current_db_version < $version) {
            $file = $updates_dir . $version . '.php';
            if (file_exists($file)) {
                require($file);
            }
            update_option('ccp_db_version', (string) $version);
        }
    }
}

// ── Module description & version diff badge in admin/modules ─────────────────
hooks()->add_filter('module_call_center_pro_description_info', function ($description_info) {
    $CI = &get_instance();
    $module = $CI->app_modules->get(CCP_MODULE);
    if ($module) {
        $installed = $module['installed_version'];
        $current = $module['headers']['version'];
        if ($installed && version_compare($installed, $current, '<')) {
            $description_info[] = '<span class="label label-warning" style="font-size:11px;font-weight:600;">Upgrade Required: Installed v' . htmlspecialchars($installed) . ' &rarr; New Release v' . htmlspecialchars($current) . '</span>';
        } elseif ($installed) {
            $description_info[] = '<span class="label label-success" style="font-size:11px;font-weight:600;">Installed v' . htmlspecialchars($installed) . ' (Latest)</span>';
        }
    }
    return $description_info;
});

// ── Language files ──────────────────────────────────────────────────────────
register_language_files(CCP_MODULE, [CCP_MODULE]);

// ── Exclude NOT-NULL columns from leads import that have no CSV mapping ─────
hooks()->add_filter('not_importable_leads_fields', function ($fields) {
    $extra = ['converted_by_lead_manager'];
    return array_unique(array_merge($fields, $extra));
});

// ── Protect to_sql_date from fatal errors on mismatching date formats ───────
hooks()->add_filter('before_sql_date_format', function ($date, $data) {
    if (empty($date) || !is_string($date)) {
        return $date;
    }
    $is_datetime = isset($data['is_datetime']) ? (bool)$data['is_datetime'] : false;
    $normalized = ccp_to_sql_date($date, $is_datetime);
    return !empty($normalized) ? $normalized : $date;
});

// ── CDR sync cron task ──────────────────────────────────────────────────────
register_cron_task('ccp_sync_cdr');

// ── Menu + Settings tab + Permissions ───────────────────────────────────────
hooks()->add_action('admin_init', 'ccp_register_admin');
function ccp_register_admin()
{
    $CI = &get_instance();

    if (ccp_is_enabled()) {
        $CI->app_menu->add_sidebar_menu_item(CCP_MODULE . '-menu', [
            'name' => _l('ccp_menu_title'),
            'href' => admin_url(CCP_MODULE),
            'icon' => 'fa fa-headphones',
            'position' => 40,
        ]);

        // Dashboard sub-item
        $CI->app_menu->add_sidebar_children_item(CCP_MODULE . '-menu', [
            'slug' => CCP_MODULE . '-dashboard',
            'name' => _l('ccp_dashboard'),
            'href' => admin_url(CCP_MODULE . '/dashboard'),
            'icon' => 'fa fa-bar-chart',
            'position' => 0,
        ]);

        // Pipeline view sub-item
        $CI->app_menu->add_sidebar_children_item(CCP_MODULE . '-menu', [
            'slug' => CCP_MODULE . '-pipeline',
            'name' => _l('ccp_pipeline'),
            'href' => admin_url(CCP_MODULE),
            'icon' => 'fa fa-th',
            'position' => 1,
        ]);

        // Agent view sub-item
        $CI->app_menu->add_sidebar_children_item(CCP_MODULE . '-menu', [
            'slug' => CCP_MODULE . '-agent',
            'name' => _l('ccp_agent_view_title'),
            'href' => admin_url(CCP_MODULE . '/agent_view'),
            'icon' => 'fa fa-phone',
            'position' => 2,
        ]);

        // Campaigns sub-item (admin only)
        if (is_admin()) {
            $CI->app_menu->add_sidebar_children_item(CCP_MODULE . '-menu', [
                'slug' => CCP_MODULE . '-campaigns',
                'name' => _l('ccp_campaigns'),
                'href' => admin_url(CCP_MODULE . '/campaigns'),
                'icon' => 'fa fa-bullhorn',
                'position' => 3,
            ]);
        }
    }

    // Settings tab
    $CI->app_tabs->add_settings_tab(CCP_MODULE, [
        'name' => _l('ccp_settings_tab'),
        'view' => CCP_MODULE . '/admin/settings_section',
        'position' => 100,
        'icon' => 'fa fa-headphones',
    ]);

    // Permissions
    $capabilities = [];
    $capabilities['capabilities'] = [
        'view' => _l('permission_view') . '(' . _l('permission_global') . ')',
        'create' => _l('permission_create'),
        'edit' => _l('permission_edit'),
        'delete' => _l('permission_delete'),
    ];
    register_staff_capabilities(CCP_MODULE, $capabilities, _l('ccp_menu_title'));
}

// ── Save password fields via before_settings_updated ────────────────────────
hooks()->add_filter('before_settings_updated', 'ccp_save_settings_hook');
function ccp_save_settings_hook($data)
{
    $CI = &get_instance();

    $ami_pass = $CI->input->post('ccp_ami_pass');
    if (!empty($ami_pass)) {
        update_option('ccp_ami_pass', $ami_pass);
    }

    $cdr_pass = $CI->input->post('ccp_cdr_pass');
    if (!empty($cdr_pass)) {
        update_option('ccp_cdr_pass', $cdr_pass);
    }

    return $data;
}

// ── Module action links (Modules page) ──────────────────────────────────────
hooks()->add_filter('module_' . CCP_MODULE . '_action_links', 'ccp_module_action_links');
function ccp_module_action_links($actions)
{
    $actions[] = '<a href="' . admin_url('settings?group=' . CCP_MODULE) . '">' . _l('ccp_settings_title') . '</a>';
    return $actions;
}

// ── Inject CSS on all admin pages ───────────────────────────────────────────
hooks()->add_action('app_admin_head', 'ccp_inject_css');
function ccp_inject_css()
{
    echo '<link rel="stylesheet" href="' . module_dir_url(CCP_MODULE, 'assets/css/call_center_pro.css') . '?v=102">';
}

// ── Inject JS via app_admin_footer ──────────────────────────────────────────
hooks()->add_action('app_admin_footer', 'ccp_inject_js');
function ccp_inject_js()
{
    if (!is_staff_logged_in() || !ccp_is_enabled()) {
        return;
    }

    $CI = &get_instance();
    $uri = $CI->uri->segment(2);

    // Load model to get staff extension
    $CI->load->model(CCP_MODULE . '/Call_center_pro_model');
    $staff_ext = $CI->Call_center_pro_model->get_staff_extension(get_staff_user_id());

    // Pass config to JS — extension from DB, channel type from settings
    echo '<script>window.ccp_config = ' . json_encode([
        'extension' => $staff_ext ?: '',
        'channel_type' => get_option('ccp_channel_type') ?: 'SIP',
        'staff_id' => get_staff_user_id(),
        'is_admin' => is_admin(),
        'hide_phone_numbers' => ccp_should_hide_phone_numbers(),
    ]) . ';';

    // Define _l() JS polyfill — Perfex _l() is PHP-only; JS needs this wrapper
    echo 'if(typeof _l==="undefined"){window._l=function(k){return(typeof app!=="undefined"&&app.lang&&app.lang[k])?app.lang[k]:k;};}';

    // Register CCP language strings into app.lang for JS usage
    $js_strings = [
        'ccp_add_campaign' => _l('ccp_add_campaign'),
        'ccp_edit_campaign' => _l('ccp_edit_campaign'),
        'ccp_campaign_delete_confirm' => _l('ccp_campaign_delete_confirm'),
        'ccp_campaign_updated' => _l('ccp_campaign_updated'),
        'ccp_no_callbacks' => _l('ccp_no_callbacks'),
        'ccp_overdue_callbacks' => _l('ccp_overdue_callbacks'),
        'ccp_todays_callbacks' => _l('ccp_todays_callbacks'),
        'ccp_no_data' => _l('ccp_no_data'),
        'ccp_last_updated' => _l('ccp_last_updated'),
    ];
    echo 'if(typeof app!=="undefined"&&app.lang){Object.assign(app.lang,' . json_encode($js_strings) . ');}';
    echo '</script>';

    // Softphone widget + JS on ALL admin pages (so click-to-call works everywhere)
    $CI->load->view(CCP_MODULE . '/softphone_widget');
    echo '<script src="' . module_dir_url(CCP_MODULE, 'assets/js/softphone.js') . '?v=104"></script>';

    // Click-to-call on leads, clients, and CCP module pages
    // Skip on Agent View — it has its own dedicated #ccp-agent-call-btn
    $method_uri = $CI->uri->segment(3);
    if (in_array($uri, ['leads', 'clients', CCP_MODULE]) && $method_uri !== 'agent_view') {
        echo '<script src="' . module_dir_url(CCP_MODULE, 'assets/js/call_button.js') . '?v=106"></script>';
    }

    // Main module JS on module pages
    if ($uri === CCP_MODULE) {
        echo '<script src="' . module_dir_url(CCP_MODULE, 'assets/js/call_center_pro.js') . '?v=103"></script>';

        // Agent view JS
        $method = $CI->uri->segment(3);
        if ($method === 'agent_view') {
            echo '<script src="' . module_dir_url(CCP_MODULE, 'assets/js/agent_view.js') . '?v=103"></script>';
        }
    }
}

// ── Sync Core Lead Status to CCP Pipeline Stage ─────────────────────────────
hooks()->add_action('lead_status_changed', 'ccp_sync_kanban_status');
function ccp_sync_kanban_status($data)
{
    if (ccp_is_enabled() && isset($data['lead_id']) && isset($data['status'])) {
        $CI = &get_instance();
        // Look up the name of the new status
        $status_row = $CI->db->where('id', $data['status'])->get(db_prefix() . 'leads_status')->row();
        if ($status_row) {
            // Update the module's pipeline_stage field to match
            $CI->db->where('lead_id', $data['lead_id']);
            $CI->db->update(db_prefix() . 'ccp_leads', ['pipeline_stage' => $status_row->name]);
        }
    }
}

// ── Inject "Call Log" tab into core lead modal ──────────────────────────────
hooks()->add_action('after_lead_lead_tabs', 'ccp_add_lead_tab');
function ccp_add_lead_tab($lead)
{
    if (!$lead || !ccp_is_enabled()) {
        return;
    }
    $CI = &get_instance();
    $CI->load->model(CCP_MODULE . '/Call_center_pro_model');
    $count = count($CI->Call_center_pro_model->get_call_logs($lead->id));
    ?>
    <li role="presentation">
        <a href="#tab_ccp_call_log" aria-controls="tab_ccp_call_log" role="tab" data-toggle="tab">
            <i class="fa fa-phone"></i> <?php echo _l('ccp_call_history'); ?>
            <?php if ($count > 0) { ?>
                <span class="badge"><?php echo $count; ?></span>
            <?php } ?>
        </a>
    </li>
    <?php
}

hooks()->add_action('after_lead_tabs_content', 'ccp_add_lead_tab_content');
function ccp_add_lead_tab_content($lead)
{
    if (!$lead || !ccp_is_enabled()) {
        return;
    }
    $CI = &get_instance();
    $CI->load->model(CCP_MODULE . '/Call_center_pro_model');

    $data = [
        'lead' => $lead,
        'call_logs' => $CI->Call_center_pro_model->get_call_logs($lead->id),
        'pbx_logs' => $CI->Call_center_pro_model->get_pbx_logs_for_lead($lead->id),
        'results' => ccp_get_call_results(),
    ];
    $CI->load->view(CCP_MODULE . '/admin/_lead_call_log_tab', $data);
}

// ── Lead Phone Privacy Hooks (Applies Astra VoIP masking to Core Leads) ─────

// 1. Mask Phone Column in Core Leads DataTables Table (admin/leads)
hooks()->add_filter('leads_table_row_data', 'ccp_mask_core_leads_table_row', 10, 2);
function ccp_mask_core_leads_table_row($row, $aRow)
{
    if (function_exists('ccp_should_hide_phone_numbers') && ccp_should_hide_phone_numbers()) {
        $rawPhone = isset($aRow['phonenumber']) ? $aRow['phonenumber'] : '';
        if ($rawPhone !== '') {
            $maskedPhone = ccp_mask_phone($rawPhone);
            $leadId = isset($aRow['id']) ? $aRow['id'] : '';
            foreach ($row as $idx => $cell) {
                if (is_string($cell) && strpos($cell, 'href="tel:') !== false) {
                    $row[$idx] = '<a href="tel:' . htmlspecialchars($maskedPhone) . '" data-lead-id="' . $leadId . '" data-has-phone="true">' . htmlspecialchars($maskedPhone) . '</a>';
                }
            }
        }
    }
    return $row;
}

// 2. Mask Phone Number in Core Lead Modal / Profile View
hooks()->add_filter('lead_view_data', 'ccp_mask_core_lead_view_data');
function ccp_mask_core_lead_view_data($data)
{
    if (function_exists('ccp_should_hide_phone_numbers') && ccp_should_hide_phone_numbers()) {
        if (isset($data['lead']) && is_object($data['lead']) && !empty($data['lead']->phonenumber)) {
            $data['lead']->phonenumber = ccp_mask_phone($data['lead']->phonenumber);
        }
    }
    return $data;
}

// 3. Prevent overwriting real phone numbers with masked bullets when an agent saves
hooks()->add_action('admin_init', 'ccp_prevent_masked_phone_overwrite');
hooks()->add_action('app_admin_head', 'ccp_prevent_masked_phone_overwrite');
function ccp_prevent_masked_phone_overwrite()
{
    if (isset($_POST['phonenumber']) && is_string($_POST['phonenumber']) && (strpos($_POST['phonenumber'], '•') !== false || strpos($_POST['phonenumber'], '&#8226;') !== false)) {
        unset($_POST['phonenumber']);
    }
    if (isset($_POST['phone']) && is_string($_POST['phone']) && (strpos($_POST['phone'], '•') !== false || strpos($_POST['phone'], '&#8226;') !== false)) {
        unset($_POST['phone']);
    }
}

// ── CDR sync cron function ──────────────────────────────────────────────────
function ccp_sync_cdr()
{
    $CI = &get_instance();
    $CI->load->model(CCP_MODULE . '/Call_center_pro_model');

    $cdr = ccp_connect_cdr();
    if (!$cdr) {
        return ['success' => false, 'error' => _l('ccp_cdr_not_configured')];
    }

    try {
        if (!$cdr->conn_id) {
            return ['success' => false, 'error' => _l('ccp_cdr_connection_failed')];
        }

        // Bypass PHP timezone entirely; rely strictly on the Database's own `NOW()` clock.
        $query = $cdr->where('calldate >= DATE_SUB(NOW(), INTERVAL 7 DAY)', null, false)
            ->order_by('calldate', 'DESC')
            ->get('cdr');

        if (!$query) {
            $cdr->close();
            return ['success' => false, 'error' => _l('ccp_cdr_query_failed')];
        }

        $calls = $query->result();
        $synced = 0;

        foreach ($calls as $call) {
            $caller = preg_replace('/[^0-9+]/', '', $call->src);
            $dest = preg_replace('/[^0-9+]/', '', $call->dst);

            // Determine direction: outbound = src is an internal extension (short number ≤ 6 digits)
            $is_outbound = (strlen($caller) <= 6);
            $direction = $is_outbound ? 'outbound' : 'inbound';

            $log_data = [
                'uniqueid' => $call->uniqueid,
                'caller_number' => $caller,
                'dest_number' => $dest,
                'duration' => intval($call->duration),
                'billsec' => intval($call->billsec),
                'disposition' => $call->disposition,
                'direction' => $direction,
                'call_date' => $call->calldate,
            ];

            $is_new = $CI->Call_center_pro_model->save_pbx_log($log_data);

            if ($is_new) {
                // For outbound calls match by DESTINATION (customer number)
                // For inbound calls match by SOURCE (customer number)
                $match_number = $is_outbound ? $dest : $caller;

                // Try to match to a lead
                $lead = $CI->Call_center_pro_model->find_lead_by_phone($match_number);
                if ($lead) {
                    $log_data['lead_id'] = $lead->id;
                    $note = '[' . strtoupper($direction) . '] ' . $call->disposition . ' — ' . $call->billsec . 's — ' . ($is_outbound ? 'to ' . $dest : 'from ' . $caller);
                    $CI->Call_center_pro_model->add_lead_note($lead->id, $note);
                }

                // Try to match to a contact
                $contact = $CI->Call_center_pro_model->find_contact_by_phone($match_number);
                if ($contact) {
                    $log_data['contact_id'] = $contact->id;
                    $note = '[' . strtoupper($direction) . '] ' . $call->disposition . ' — ' . $call->billsec . 's';
                    $CI->Call_center_pro_model->add_contact_note($contact->id, $note);
                }

                $synced++;
            }
        }

        $cdr->close();

        return ['success' => true, 'message' => sprintf(_l('ccp_sync_complete_count'), $synced), 'count' => $synced];

    } catch (Exception $e) {
        return ['success' => false, 'error' => $e->getMessage()];
    }
}

// ── Connect to external CDR database ─────────────────────────────────────────
function ccp_connect_cdr()
{
    $CI = &get_instance();

    $host = get_option('ccp_cdr_host');
    $user = get_option('ccp_cdr_user');
    $pass = get_option('ccp_cdr_pass');
    $name = get_option('ccp_cdr_name');

    $config = [
        'hostname' => $host,
        'username' => $user,
        'password' => $pass,
        'database' => $name,
        'dbdriver' => 'mysqli',
        'db_debug' => false,
    ];

    if (empty($config['hostname']) || empty($config['database']) || empty($config['username'])) {
        return false;
    }

    return $CI->load->database($config, true);
}

// ── Get AMI connection settings ──────────────────────────────────────────────
function ccp_get_ami_settings()
{
    $host = get_option('ccp_ami_host');
    $user = get_option('ccp_ami_user');
    $pass = get_option('ccp_ami_pass');
    $port = intval(get_option('ccp_ami_port')) ?: 5038;

    return ['host' => $host, 'port' => $port, 'user' => $user, 'pass' => $pass];
}

// ── AMI Originate call ──────────────────────────────────────────────────────
// RC1: Uses ccp_channel_type setting (SIP/PJSIP/Local) for the Channel field.
// RC2: Async: yes means AMI queues the call — we return 'queued' not 'connected'.
// The frontend must poll call_status to know when the call is actually answered.
function ccp_ami_originate($extension, $destination, $caller_name = 'Customer')
{
    $ami = ccp_get_ami_settings();

    if (!$ami['host'] || !$ami['user'] || !$ami['pass']) {
        return ['success' => false, 'error' => _l('ccp_ami_not_configured')];
    }

    // Connect to AMI
    $sock = @fsockopen($ami['host'], $ami['port'], $errno, $errstr, 5);
    if (!$sock) {
        return ['success' => false, 'error' => _l('ccp_ami_connection_failed') . ": $errstr ($errno)"];
    }

    fgets($sock, 1024); // read banner

    // Login
    fputs($sock, "Action: Login\r\n");
    fputs($sock, "Username: {$ami['user']}\r\n");
    fputs($sock, "Secret: {$ami['pass']}\r\n\r\n");

    $resp = '';
    while (!feof($sock)) {
        $line = fgets($sock, 1024);
        $resp .= $line;
        if (trim($line) === '')
            break;
    }
    if (strpos($resp, 'Response: Success') === false) {
        fclose($sock);
        return ['success' => false, 'error' => _l('ccp_ami_login_failed') . " - Raw: " . trim($resp)];
    }

    // Format destination number for PBX
    $formatted_dest = ccp_format_dial_number($destination);

    $ext_raw = trim($extension);
    $channel_type = strtoupper(get_option('ccp_channel_type') ?: 'PJSIP');
    $context = get_option('ccp_originate_context') ?: 'from-internal';
    $orig_mode = strtolower(get_option('ccp_originate_mode') ?: 'local');
    $action_id = time() . mt_rand(1000, 9999);

    if (strpos($ext_raw, '@Trunk_') !== false) {
        // Mobile fallback mode: agent extension is mobile@Trunk_xxx
        $parts = explode('@', $ext_raw, 2);
        $agent_mobile = $parts[0];               // e.g. 0547740462
        $trunk_name = !empty($parts[1]) ? $parts[1] : (get_option('ccp_trunk_name') ?: 'Trunk_33547740462');
        $channel = $channel_type . '/' . $agent_mobile . '@' . $trunk_name;
        $caller_id = "$caller_name <$agent_mobile>";
        $clean_ext = preg_replace('/[^0-9]/', '', $agent_mobile);
    } elseif (strpos($ext_raw, '/') !== false) {
        // Format 3: already a full channel string (e.g. PJSIP/10102 or Local/10102@from-internal)
        $channel = $ext_raw;
        $clean_ext = preg_replace('/[^0-9a-zA-Z_\-]/', '', preg_replace('/^[^\/]+\//', '', $ext_raw));
        $caller_id = "$caller_name <$clean_ext>";
    } elseif (strpos($ext_raw, '@') !== false) {
        // Format 2: other @-syntax (non-trunk)
        $channel = $channel_type . '/' . $ext_raw;
        $clean_ext = preg_replace('/[^0-9a-zA-Z_\-]/', '', explode('@', $ext_raw)[0]);
        $caller_id = "$caller_name <$clean_ext>";
    } else {
        // Format 1: plain extension number (e.g. 10101, 10102)
        $clean_ext = preg_replace('/[^0-9a-zA-Z_\-]/', '', $ext_raw);
        if ($orig_mode === 'direct') {
            // Direct endpoint driver (PJSIP/10102 or SIP/10102)
            $channel = $channel_type . '/' . $clean_ext;
        } else {
            // Local dialplan channel (recommended for FreePBX): Local/10102@from-internal/n
            $channel = 'Local/' . $clean_ext . '@' . $context . '/n';
        }
        $caller_id = "$caller_name <$clean_ext>";
    }

    // ── Build FreePBX Outbound Recording Variables ──
    // FREEPBX CALL RECORDING & DEDUPLICATION ARCHITECTURE:
    // 1. __FROMEXTEN and __AMPUSER identify the agent extension to FreePBX macro-user-callerid,
    //    allowing the outbound route sub-record-check to match the extension's recording policy
    //    and correctly populate the recording file in CDR.
    // 2. __REC_POLICY_MODE=force, __CALL_RECORDING_STATE=FORCE_ON, and __REC_FORCE_MODE=yes
    //    guarantee that sub-record-check triggers MixMonitor for the outbound call.
    // 3. ZERO DUPLICATES GUARANTEE:
    //    - We DO NOT pass AUDIOHOOK_INHERIT(MixMonitor)=yes (which caused Asterisk to clone audiohooks across bridges).
    //    - We DO NOT pass __REC_STATUS=INITIALIZED (which broke FreePBX's native REC_STATUS=RECORDING deduplication guard).
    //    - We DO NOT pass __MIXMON_DIAL=1 (which caused macro-dialout-trunk to spawn a redundant 2nd/3rd MixMonitor).
    //    - We NEVER pass REC_POLICY_MODE=never (which completely aborted recording in v3.4.1).
    $force_record = get_option('ccp_force_record') !== '0';
    $variables = [
        "__FROMEXTEN={$clean_ext}",
        "FROMEXTEN={$clean_ext}",
        "__AMPUSER={$clean_ext}",
        "AMPUSER={$clean_ext}",
    ];

    if ($force_record) {
        $variables[] = "__REC_POLICY_MODE=force";
        $variables[] = "REC_POLICY_MODE=force";
        $variables[] = "__CALL_RECORDING_STATE=FORCE_ON";
        $variables[] = "CALL_RECORDING_STATE=FORCE_ON";
        $variables[] = "__REC_FORCE_MODE=yes";
        $variables[] = "REC_FORCE_MODE=yes";
    }

    $ami_cmd = [
        'Action'   => 'Originate',
        'ActionID' => $action_id,
        'Channel'  => $channel,
        'Context'  => $context,
        'Exten'    => $formatted_dest,
        'Priority' => '1',
        'CallerID' => $caller_id,
        'Timeout'  => '60000',
        'Async'    => 'yes',
        'Variable' => $variables,
    ];

    // Log the exact command for debugging
    log_activity("CCP AMI Originate: " . json_encode($ami_cmd));

    // Send each line via fputs
    foreach ($ami_cmd as $key => $val) {
        if ($key === 'Variable' && is_array($val)) {
            foreach ($val as $v) {
                fputs($sock, "Variable: $v\r\n");
            }
        } elseif ($key === 'Variable' && !empty($val)) {
            fputs($sock, "Variable: $val\r\n");
        } else {
            fputs($sock, "$key: $val\r\n");
        }
    }
    fputs($sock, "\r\n"); // end of command

    // Read ALL raw AMI output — capture everything the PBX sends back
    $originate_ok = false;
    $originate_resp = '';  // matched response block
    $raw_output = '';      // ALL raw output from AMI
    $start_time = time();

    while (!feof($sock) && (time() - $start_time) < 10) {
        $block = '';
        while (!feof($sock)) {
            stream_set_timeout($sock, 2);
            $line = fgets($sock, 1024);
            if ($line === false)
                break;
            $block .= $line;
            if (trim($line) === '')
                break;
        }

        if (empty(trim($block)))
            break; // no more data

        $raw_output .= $block . "\n---\n"; // separate blocks

        if (strpos($block, "ActionID: $action_id") !== false) {
            $originate_resp = $block;
            if (strpos($block, 'Response: Success') !== false) {
                $originate_ok = true;
            }
            break; // got our response
        }
    }

    // Log the raw AMI output
    log_activity("CCP AMI Raw Output: " . str_replace(["\r\n", "\n"], " | ", trim($raw_output)));

    // Logoff
    fputs($sock, "Action: Logoff\r\n\r\n");
    fclose($sock);

    return [
        'success' => $originate_ok,
        'status' => $originate_ok ? 'queued' : 'failed',
        'error' => $originate_ok ? null : _l('ccp_originate_failed') . " - AMI: " . str_replace("\r\n", " | ", trim($originate_resp)),
        'channel' => $channel,
        'formatted_num' => $formatted_dest,
        'ami_command' => $ami_cmd,
        'ami_connection' => [
            'host' => $ami['host'],
            'port' => $ami['port'],
            'username' => $ami['user'],
            'extension' => $extension,
            'source' => 'call_center_pro',
        ],
        'ami_response' => trim($originate_resp),
        'ami_raw_output' => trim($raw_output),
    ];
}

// ── RC5: AMI Hangup — send Hangup command to terminate the PBX call ─────────
function ccp_ami_hangup($channel)
{
    $ami = ccp_get_ami_settings();

    if (!$ami['host'] || !$ami['user'] || !$ami['pass']) {
        return ['success' => false, 'error' => 'AMI not configured'];
    }

    $sock = @fsockopen($ami['host'], $ami['port'], $errno, $errstr, 5);
    if (!$sock) {
        return ['success' => false, 'error' => 'AMI connection failed'];
    }

    fgets($sock, 1024); // banner

    fputs($sock, "Action: Login\r\n");
    fputs($sock, "Username: {$ami['user']}\r\n");
    fputs($sock, "Secret: {$ami['pass']}\r\n\r\n");

    $resp = '';
    while (!feof($sock)) {
        $line = fgets($sock, 1024);
        $resp .= $line;
        if (trim($line) === '')
            break;
    }
    if (strpos($resp, 'Response: Success') === false) {
        fclose($sock);
        return ['success' => false, 'error' => 'AMI login failed'];
    }

    // Send Hangup for the channel
    $action_id = 'hup_' . time() . mt_rand(100, 999);
    fputs($sock, "Action: Hangup\r\n");
    fputs($sock, "ActionID: $action_id\r\n");
    fputs($sock, "Channel: $channel\r\n");
    fputs($sock, "Cause: 16\r\n\r\n");

    $hangup_ok = false;
    $hangup_resp = '';
    $start = time();
    while (!feof($sock) && (time() - $start) < 3) {
        $block = '';
        while (!feof($sock)) {
            stream_set_timeout($sock, 1);
            $line = fgets($sock, 1024);
            if ($line === false)
                break;
            $block .= $line;
            if (trim($line) === '')
                break;
        }
        if (strpos($block, "ActionID: $action_id") !== false) {
            $hangup_resp = $block;
            if (strpos($block, 'Response: Success') !== false) {
                $hangup_ok = true;
            }
            break;
        }
    }

    fputs($sock, "Action: Logoff\r\n\r\n");
    fclose($sock);

    log_activity("CCP AMI Hangup ($channel): " . ($hangup_ok ? 'OK' : trim($hangup_resp)));

    return ['success' => $hangup_ok, 'ami_response' => trim($hangup_resp)];
}

// ── Format phone number for PBX dialing ─────────────────────────────────────
// Raw mode: pass number exactly as stored, only strip non-digit characters.
function ccp_format_dial_number($number)
{
    $clean = preg_replace('/[^0-9+]/', '', $number);
    $clean = str_replace('+', '', $clean);

    return $clean;
}

// ── AMI Call Status — check if extension has an active channel ──────────────
function ccp_ami_call_status($extension)
{
    $ami = ccp_get_ami_settings();

    if (!$ami['host'] || !$ami['user'] || !$ami['pass']) {
        return ['active' => false, 'state' => 'error', 'error' => _l('ccp_ami_not_configured')];
    }

    $sock = @fsockopen($ami['host'], $ami['port'], $errno, $errstr, 10);
    if (!$sock) {
        return ['active' => false, 'state' => 'error', 'error' => _l('ccp_ami_connection_failed') . ': ' . $errstr];
    }

    // Set a 2-second read timeout for each fgets call
    stream_set_timeout($sock, 2);

    // Read and discard the AMI banner
    fgets($sock, 1024);

    // Login
    fputs($sock, "Action: Login\r\n");
    fputs($sock, "Username: {$ami['user']}\r\n");
    fputs($sock, "Secret: {$ami['pass']}\r\n\r\n");
    $login_resp = '';
    while ($line = fgets($sock, 1024)) {
        $login_resp .= $line;
        if (trim($line) === '')
            break;
    }
    if (strpos($login_resp, 'Response: Success') === false) {
        fclose($sock);
        return ['active' => false, 'state' => 'error', 'error' => _l('ccp_ami_login_failed')];
    }

    // Send Action: Status (all channels)
    $action_id = 'st_' . time() . mt_rand(100, 999);
    fwrite($sock, "Action: Status\r\nActionID: $action_id\r\n\r\n");

    // Read all AMI response into a buffer until StatusComplete or timeout
    $buffer = '';
    $start_time = time();
    $max_wait = 4; // max 4 seconds total

    while ((time() - $start_time) < $max_wait) {
        $line = fgets($sock, 1024);

        // Check for stream timeout (fgets returned false or empty due to timeout)
        if ($line === false) {
            $meta = stream_get_meta_data($sock);
            if ($meta['timed_out'] || $meta['eof']) {
                break; // true timeout or connection closed
            }
            continue;
        }

        $buffer .= $line;

        // Stop as soon as we see StatusComplete
        if (strpos($line, 'StatusComplete') !== false) {
            break;
        }
    }

    // Logoff and close immediately
    fwrite($sock, "Action: Logoff\r\n\r\n");
    fclose($sock);

    // Now parse the buffer for our extension's channel
    $channel_type = get_option('ccp_channel_type') ?: 'SIP';
    $primary_prefix = $channel_type . '/' . $extension;
    $alt_prefix = ($channel_type === 'SIP') ? 'PJSIP/' . $extension : 'SIP/' . $extension;
    $local_prefix = 'Local/' . $extension . '@';

    $found = false;
    $call_state = 'idle';
    $duration = 0;
    $callee = '';
    $all_channels = []; // debug: collect all active channel names

    // Split buffer into event blocks (separated by blank lines)
    $blocks = preg_split('/\r?\n\r?\n/', $buffer);

    foreach ($blocks as $block) {
        if (strpos($block, 'Event: Status') === false) {
            continue; // skip non-Status blocks (Response header, StatusComplete, etc.)
        }

        // Extract channel name for debug
        if (preg_match('/Channel:\s*(\S+)/i', $block, $cm)) {
            $all_channels[] = $cm[1];
        }

        // Check if this block contains our extension
        if (stripos($block, $primary_prefix) !== false || stripos($block, $alt_prefix) !== false || stripos($block, $local_prefix) !== false) {
            $found = true;

            if (preg_match('/ChannelStateDesc:\s*(\S+)/i', $block, $m)) {
                $call_state = strtolower(trim($m[1]));
            }
            if (preg_match('/Seconds:\s*(\d+)/i', $block, $m)) {
                $duration = intval($m[1]);
            }
            if (preg_match('/ConnectedLineNum:\s*(\S+)/i', $block, $m)) {
                $callee = trim($m[1]);
            }
        }
    }

    return [
        'active' => $found,
        'state' => $found ? $call_state : 'idle',
        'duration' => $duration,
        'callee' => $callee,
        '_debug' => [
            'search_primary' => $primary_prefix,
            'search_alt' => $alt_prefix,
            'search_local' => $local_prefix,
            'active_channels' => array_slice($all_channels, 0, 10),
            'total_channels' => count($all_channels),
        ],
    ];
}

// ── CDR Lookup — fetch CDR record for a specific call ───────────────────────
function ccp_ami_get_cdr($dest_number, $since = null)
{
    $cdr = ccp_connect_cdr();
    if (!$cdr || !$cdr->conn_id) {
        return ['found' => false, 'error' => 'CDR DB connection failed'];
    }

    $clean_dest = preg_replace('/[^0-9]/', '', $dest_number);
    if (empty($clean_dest)) {
        return ['found' => false, 'error' => 'Invalid destination number'];
    }

    // Match by last 9 digits in EITHER src OR dst.
    // In mobile fallback mode (Application: Dial), the CDR may store the
    // prospect number in src or dst depending on which call leg is recorded.
    $suffix = substr($clean_dest, -9);
    $escaped = $cdr->escape_like_str($suffix);
    $cdr->where("(REPLACE(dst, ' ', '') LIKE '%{$escaped}' OR REPLACE(src, ' ', '') LIKE '%{$escaped}')", null, false);

    // Exclude internal-only CDR records (short extension numbers like 10101)
    $cdr->where("(CHAR_LENGTH(REPLACE(dst, ' ', '')) > 6 OR CHAR_LENGTH(REPLACE(src, ' ', '')) > 6)", null, false);

    $cdr->order_by('calldate', 'DESC');
    $cdr->limit(1);
    $query = $cdr->get('cdr');

    if (!$query || $query->num_rows() === 0) {
        $cdr->close();
        return ['found' => false];
    }

    $row = $query->row();
    $cdr->close();

    return [
        'found' => true,
        'uniqueid' => $row->uniqueid,
        'src' => $row->src,
        'dst' => $row->dst,
        'disposition' => $row->disposition,
        'duration' => intval($row->duration),
        'billsec' => intval($row->billsec),
        'calldate' => $row->calldate,
        'recordingfile' => isset($row->recordingfile) ? $row->recordingfile : '',
    ];
}

// ── Test AMI connection ─────────────────────────────────────────────────────
function ccp_ami_test_connection()
{
    $ami = ccp_get_ami_settings();

    if (!$ami['host'] || !$ami['user'] || !$ami['pass']) {
        return ['success' => false, 'error' => _l('ccp_ami_not_configured')];
    }

    $sock = @fsockopen($ami['host'], $ami['port'], $errno, $errstr, 5);
    if (!$sock) {
        return ['success' => false, 'error' => _l('ccp_ami_connection_failed') . ': ' . $errstr];
    }

    fgets($sock, 1024); // read banner

    fputs($sock, "Action: Login\r\n");
    fputs($sock, "Username: {$ami['user']}\r\n");
    fputs($sock, "Secret: {$ami['pass']}\r\n\r\n");
    $resp = '';
    while (!feof($sock)) {
        $line = fgets($sock, 1024);
        $resp .= $line;
        if (trim($line) === '')
            break;
    }

    $ok = strpos($resp, 'Response: Success') !== false;

    fputs($sock, "Action: Logoff\r\n\r\n");
    fclose($sock);

    return [
        'success' => $ok,
        'error' => $ok ? null : _l('ccp_ami_login_failed'),
        'source' => 'call_center_pro',
    ];
}