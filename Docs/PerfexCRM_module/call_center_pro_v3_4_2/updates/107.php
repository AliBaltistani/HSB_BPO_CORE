<?php
defined('BASEPATH') or exit('No direct script access allowed');

$CI = &get_instance();

// ── Update 107: FreePBX Outbound Recording Deduplication & Local Channel Default ──
add_option('ccp_channel_type', 'PJSIP');
add_option('ccp_originate_mode', 'local');
update_option('ccp_originate_mode', 'local');
add_option('ccp_originate_context', 'from-internal');
add_option('ccp_force_record', '1');
update_option('ccp_force_record', '1');
