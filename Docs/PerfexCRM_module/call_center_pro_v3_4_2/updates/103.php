<?php
defined('BASEPATH') or exit('No direct script access allowed');

// ── Update 103: Outbound call format settings ───────────────────────────────
// Adds configurable outbound prefix and number format for PBX dialing.
add_option('ccp_outbound_prefix', '');
add_option('ccp_number_format', 'e164_no_plus');
add_option('ccp_country_code', '33');
add_option('ccp_national_prefix', '0');
