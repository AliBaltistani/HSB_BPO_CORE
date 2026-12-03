<?php
defined('BASEPATH') or exit('No direct script access allowed');

$CI = &get_instance();

// Drop module tables
$CI->db->query('DROP TABLE IF EXISTS `' . db_prefix() . 'ccp_call_logs`');
$CI->db->query('DROP TABLE IF EXISTS `' . db_prefix() . 'ccp_leads`');
$CI->db->query('DROP TABLE IF EXISTS `' . db_prefix() . 'ccp_pbx_logs`');
$CI->db->query('DROP TABLE IF EXISTS `' . db_prefix() . 'ccp_rdv`');
$CI->db->query('DROP TABLE IF EXISTS `' . db_prefix() . 'ccp_staff_extensions`');
$CI->db->query('DROP TABLE IF EXISTS `' . db_prefix() . 'ccp_campaign_agents`');
$CI->db->query('DROP TABLE IF EXISTS `' . db_prefix() . 'ccp_campaigns`');

// Delete module options
$options = [
    'ccp_enabled', 'ccp_ami_host', 'ccp_ami_port', 'ccp_ami_user', 'ccp_ami_pass',
    'ccp_cdr_host', 'ccp_cdr_name', 'ccp_cdr_user', 'ccp_cdr_pass', 'ccp_default_extension',
    'ccp_channel_type', 'ccp_db_version',
];
foreach ($options as $opt) {
    delete_option($opt);
}
