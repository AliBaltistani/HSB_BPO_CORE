<?php

defined('BASEPATH') or exit('No direct script access allowed');

/**
 * Release handler for Call Center Pro
 * Perfex CRM natively checks this file in App_modules::get_new_version_data()
 */
$CI = &get_instance();
$module = $CI->app_modules->get('call_center_pro');
$installed = $module ? $module['installed_version'] : false;
$current   = $module ? $module['headers']['version'] : '3.4.2';

if ($installed && version_compare($installed, $current, '<')) {
    return [
        'version'   => $current,
        'changelog' => '',
    ];
}

return false;
