<?php

defined('BASEPATH') or exit('No direct script access allowed');

class Migration_Version_342 extends App_module_migration
{
    public function up()
    {
        $CI = &get_instance();

        // 1. Ensure all standalone options are registered with defaults
        add_option('ccp_enabled', '1', 1);
        add_option('ccp_channel_type', 'PJSIP');
        add_option('ccp_originate_mode', 'local');
        add_option('ccp_originate_context', 'from-internal');
        add_option('ccp_force_record', '1');
        add_option('ccp_trunk_name', 'Trunk_33547740462');
        add_option('ccp_hide_phone_numbers', '1');

        // Restore originate mode to local for full FreePBX dialplan & recording routing
        update_option('ccp_originate_mode', 'local');
        update_option('ccp_force_record', '1');

        // 2. Run all incremental updates from updates/ directory (100 through 107)
        $current_db_version = get_option('ccp_db_version') ?: '0';
        $updates_dir = module_dir_path('call_center_pro', 'updates/');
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

    public function down()
    {
    }
}
