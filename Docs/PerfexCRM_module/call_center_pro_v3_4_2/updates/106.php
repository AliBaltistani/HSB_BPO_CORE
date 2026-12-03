<?php
defined('BASEPATH') or exit('No direct script access allowed');

$CI = &get_instance();

// ── Update 106: FreePBX Recording Support Options ─────────────────────────────
add_option('ccp_channel_type', 'PJSIP');
add_option('ccp_originate_mode', 'direct');
update_option('ccp_originate_mode', 'direct');
add_option('ccp_originate_context', 'from-internal');
add_option('ccp_force_record', '1');
