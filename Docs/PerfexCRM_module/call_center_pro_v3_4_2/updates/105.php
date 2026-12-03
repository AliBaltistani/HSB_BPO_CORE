<?php
defined('BASEPATH') or exit('No direct script access allowed');

$CI = &get_instance();

// ── Update 105: Ensure Standalone Options Exist ──────────────────────────────
add_option('ccp_originate_context', 'from-internal');
add_option('ccp_originate_mode', 'local');
add_option('ccp_trunk_name', 'Trunk_33547740462');
add_option('ccp_hide_phone_numbers', '1');
