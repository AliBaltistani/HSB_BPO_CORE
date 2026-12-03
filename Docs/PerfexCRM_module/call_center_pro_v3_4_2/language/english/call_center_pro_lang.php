<?php
defined('BASEPATH') or exit('No direct script access allowed');

// ── Menu & Navigation ────────────────────────────────────────────────────────
$lang['ccp_menu_title'] = 'Astra VoIP';
$lang['ccp_pipeline'] = 'Call Center Pipeline';
$lang['ccp_settings_tab'] = 'Astra VoIP';
$lang['ccp_settings_title'] = 'Settings';
$lang['ccp_back_to_pipeline'] = 'Back to Pipeline';
$lang['ccp_agent_view_title'] = 'Agent Calling View';

// ── Lead Management ──────────────────────────────────────────────────────────
$lang['ccp_lead'] = 'Lead';
$lang['ccp_add_lead'] = 'Add Lead';
$lang['ccp_edit_lead'] = 'Edit Lead';
$lang['ccp_lead_detail'] = 'Lead Details';
$lang['ccp_add_failed'] = 'Failed to add lead.';
$lang['ccp_first_name'] = 'First Name';
$lang['ccp_last_name'] = 'Last Name';
$lang['ccp_phone'] = 'Phone';
$lang['ccp_email'] = 'Email';
$lang['ccp_city'] = 'City';
$lang['ccp_source'] = 'Source';
$lang['ccp_assigned_agent'] = 'Assigned Agent';
$lang['ccp_comment'] = 'Comment';
$lang['ccp_next_call_date'] = 'Next Call Date';
$lang['ccp_pipeline_stage'] = 'Pipeline Stage';
$lang['ccp_module_disabled'] = 'Astra VoIP module is disabled.';

// ── Pipeline / Kanban ────────────────────────────────────────────────────────
$lang['ccp_summary'] = 'Pipeline Summary';
$lang['ccp_no_leads_in_stage'] = 'No leads in this stage';

// ── Call Logging ─────────────────────────────────────────────────────────────
$lang['ccp_call_history'] = 'Call History';
$lang['ccp_log_a_call'] = 'Log a Call';
$lang['ccp_call_date'] = 'Call Date';
$lang['ccp_call_result'] = 'Call Result';
$lang['ccp_agent_note'] = 'Note';
$lang['ccp_call_logged'] = 'Call logged successfully.';
$lang['ccp_no_calls_yet'] = 'No call history yet.';

// ── Call Results ─────────────────────────────────────────────────────────────
$lang['ccp_result_no_answer'] = 'No Answer';
$lang['ccp_result_callback'] = 'Callback';
$lang['ccp_result_contacted'] = 'Contacted';
$lang['ccp_result_interested'] = 'Interested';
$lang['ccp_result_appointment'] = 'Appointment Booked';
$lang['ccp_result_not_interested'] = 'Not Interested';
$lang['ccp_result_confirmed'] = 'Confirmed';
$lang['ccp_result_completed'] = 'Completed';
$lang['ccp_result_closed'] = 'Closed';

// ── Agent View ───────────────────────────────────────────────────────────────
$lang['ccp_my_leads'] = 'My Leads';
$lang['ccp_lead_details'] = 'Lead Details';
$lang['ccp_select_lead'] = 'Select a lead from the list to view details';
$lang['ccp_select_lead_hint'] = 'Select a lead from the queue to start calling';
$lang['ccp_quick_actions'] = 'Quick Actions';
$lang['ccp_next_lead'] = 'Next Lead';
$lang['ccp_call_btn'] = 'Call';
$lang['ccp_agent_note_placeholder'] = 'Optional short note...';
$lang['ccp_no_call_logs_found'] = 'No call logs found';

// ── Table Headers ────────────────────────────────────────────────────────────
$lang['ccp_th_result'] = 'Result';
$lang['ccp_th_note'] = 'Note';
$lang['ccp_th_agent'] = 'Agent';
$lang['ccp_th_date'] = 'Date';
$lang['ccp_th_direction'] = 'Direction';
$lang['ccp_th_phone_number'] = 'Phone Number';
$lang['ccp_th_duration'] = 'Duration';
$lang['ccp_th_status'] = 'Status';

// ── PBX Call History ─────────────────────────────────────────────────────────
$lang['ccp_pbx_call_history'] = 'PBX Call History';
$lang['ccp_direction_inbound'] = 'Inbound';
$lang['ccp_direction_outbound'] = 'Outbound';
$lang['ccp_no_pbx_history'] = 'No PBX call history found.';

// ── AMI Settings ─────────────────────────────────────────────────────────────
$lang['ccp_ami_settings'] = 'AMI Connection Settings';
$lang['ccp_ami_settings_desc'] = 'Configure the Asterisk Manager Interface (AMI) connection for click-to-call.';
$lang['ccp_ami_host'] = 'AMI Host';
$lang['ccp_ami_port'] = 'AMI Port';
$lang['ccp_ami_user'] = 'AMI Username';
$lang['ccp_ami_pass'] = 'AMI Password';
$lang['ccp_test_connection'] = 'Test AMI Connection';
$lang['ccp_testing'] = 'Testing...';
$lang['ccp_test_success'] = 'Connection successful!';
$lang['ccp_test_failed'] = 'Connection failed.';
$lang['ccp_ami_not_configured'] = 'AMI is not configured. Please set host, username, and password.';
$lang['ccp_ami_connection_failed'] = 'Could not connect to AMI server.';
$lang['ccp_ami_login_failed'] = 'AMI login failed. Check credentials.';
$lang['ccp_originate_failed'] = 'Failed to originate call.';

// ── CDR Settings ─────────────────────────────────────────────────────────────
$lang['ccp_cdr_settings'] = 'CDR Database Settings';
$lang['ccp_cdr_settings_desc'] = 'Configure the external CDR database (read-only) for call log synchronization.';
$lang['ccp_cdr_host'] = 'CDR DB Host';
$lang['ccp_cdr_name'] = 'CDR DB Name';
$lang['ccp_cdr_user'] = 'CDR DB Username';
$lang['ccp_cdr_pass'] = 'CDR DB Password';
$lang['ccp_sync_now'] = 'Sync CDR Now';
$lang['ccp_syncing'] = 'Syncing...';
$lang['ccp_sync_complete'] = 'CDR sync complete.';
$lang['ccp_sync_complete_count'] = 'Synced %d call records.';
$lang['ccp_sync_error'] = 'CDR sync failed.';
$lang['ccp_cdr_not_configured'] = 'CDR database is not configured.';
$lang['ccp_cdr_connection_failed'] = 'Could not connect to CDR database.';
$lang['ccp_cdr_query_failed'] = 'Failed to query CDR table.';

// ── Misc Settings ────────────────────────────────────────────────────────────
$lang['ccp_default_extension'] = 'Default SIP Extension';
$lang['ccp_default_ext_help'] = 'Used as fallback if agent has not set their extension (e.g. 10101).';
$lang['ccp_enter_password'] = 'Enter password';
$lang['ccp_password_placeholder'] = 'Leave blank to keep current password.';
$lang['ccp_originate_mode'] = 'Extension Call Mode';
$lang['ccp_originate_mode_help'] = 'Local Channel mode is recommended for FreePBX to ensure full dialplan integration and outbound call recording with zero duplicates.';
$lang['ccp_originate_mode_local'] = 'Local Channel (Local/ext@from-internal — Recommended for FreePBX)';
$lang['ccp_originate_mode_direct'] = 'Direct Endpoint (PJSIP/ext or SIP/ext)';
$lang['ccp_missing_params'] = 'Extension and phone number are required.';

// ── Outbound Call Settings ───────────────────────────────────────────────────
$lang['ccp_outbound_settings'] = 'Outbound Call Settings';
$lang['ccp_outbound_settings_desc'] = 'Configure how phone numbers are formatted before sending to the PBX for outbound calls.';
$lang['ccp_outbound_prefix'] = 'Trunk Access Prefix';
$lang['ccp_outbound_prefix_help'] = 'Prefix digit(s) required to get an outside line (e.g. 0 or 9). Leave blank if none needed.';
$lang['ccp_number_format'] = 'Number Format';
$lang['ccp_number_format_help'] = 'How phone numbers should be formatted before dialing.';
$lang['ccp_nf_e164_no_plus'] = 'E.164 without + (e.g. 33763477033)';
$lang['ccp_nf_00_prefix'] = '00 + Country Code (e.g. 0033763477033)';
$lang['ccp_nf_national'] = 'National Format (e.g. 0763477033)';
$lang['ccp_nf_raw'] = 'Raw — pass number exactly as stored';
$lang['ccp_test_number'] = 'Test Number Format';
$lang['ccp_test_number_input'] = 'Enter a number to test';
$lang['ccp_test_number_btn'] = 'Test Format';
$lang['ccp_test_number_result'] = 'PBX will receive';
$lang['ccp_national_prefix'] = 'National Prefix';
$lang['ccp_national_prefix_help'] = 'Prefix to add when using National Format (default: 0). Only used with National Format.';
$lang['ccp_country_code'] = 'Country Code';
$lang['ccp_country_code_help'] = 'Country code to strip for National Format (e.g. 33 for France). Required for National Format.';
$lang['ccp_mobile_fallback_mode'] = 'Mobile Fallback Mode';
$lang['ccp_mobile_fallback_info'] = 'Mobile Fallback info';

// ── Activity Log ─────────────────────────────────────────────────────────────
$lang['ccp_activity_lead_created'] = 'Lead created in Astra VoIP.';
$lang['ccp_activity_stage_changed'] = 'Pipeline stage changed to: %s';
$lang['ccp_activity_call_logged'] = 'Call logged — Result: %s';

// ── Duplicate Validation ─────────────────────────────────────────────────
$lang['ccp_duplicate_phone'] = 'A lead with this phone number already exists.';
$lang['ccp_duplicate_email'] = 'A lead with this email already exists.';
$lang['ccp_phone_exists'] = 'This phone number is already in use by another lead.';
$lang['ccp_email_exists'] = 'This email is already in use by another lead.';

// ── Import ──────────────────────────────────────────────────────────────
$lang['ccp_import_leads'] = 'Import CCP Leads';
$lang['ccp_fallback'] = '(fallback)';

// ── Softphone Widget ────────────────────────────────────────────────────
$lang['ccp_sp_connecting'] = 'Connecting';
$lang['ccp_sp_connecting_pbx'] = 'Connecting to PBX...';
$lang['ccp_sp_ringing'] = 'Ringing';
$lang['ccp_sp_pick_up_phone'] = 'Pick up your desk phone';
$lang['ccp_sp_in_call'] = 'In Call';
$lang['ccp_sp_connected'] = 'Connected';
$lang['ccp_sp_call_sent_pbx'] = 'Call sent to PBX. Pick up your phone.';
$lang['ccp_sp_call_ended'] = 'Call Ended';
$lang['ccp_sp_call_failed'] = 'Call Failed';
$lang['ccp_sp_disconnect'] = 'Disconnect';
$lang['ccp_sp_hangup'] = 'Hang Up';
$lang['ccp_sp_close'] = 'Close';
$lang['ccp_sp_disposition'] = 'Disposition';
$lang['ccp_sp_duration_label'] = 'Duration';
$lang['ccp_sp_billsec'] = 'Talk Time';
$lang['ccp_sp_call_logged_crm'] = 'Call logged to CRM';
$lang['ccp_sp_fetching_cdr'] = 'Fetching call record...';
$lang['ccp_sp_drag_to_move'] = 'Drag to move';

// ── Channel & Staff Extensions ──────────────────────────────────────────
$lang['ccp_channel_extensions'] = 'Channel & Staff Extensions';
$lang['ccp_channel_type'] = 'Channel Technology';
$lang['ccp_channel_type_help'] = 'Select the channel driver used by your PBX (SIP, PJSIP, or IAX2).';
$lang['ccp_trunk_name'] = 'Outbound Trunk Name';
$lang['ccp_trunk_name_help'] = 'Name of the trunk used for outbound calls (e.g., Trunk_33547740462). Required for mobile fallback mode.';
$lang['ccp_originate_context'] = 'Originate Context';
$lang['ccp_originate_context_help'] = 'Dialplan context for originating calls (default: from-internal). Used when calling through plain extensions.';
$lang['ccp_staff_extensions'] = 'Staff Extensions';
$lang['ccp_staff_extensions_desc'] = '<strong>Two modes supported:</strong><br><strong>Mode 1 - Normal:</strong> Enter plain extension (e.g., <code>10101</code>) — CRM will ring the desk phone.<br><strong>Mode 2 - Mobile Fallback:</strong> Enter mobile number + trunk (e.g., <code>0763477033@Trunk_33547740462</code>) — CRM will ring the agent\'s mobile, then bridge to prospect. Use this if extension 10101 is not registered.';
$lang['ccp_staff_member'] = 'Staff Member';
$lang['ccp_extension'] = 'Extension';
$lang['ccp_actions'] = 'Actions';
$lang['ccp_save'] = 'Save';
$lang['ccp_select_staff'] = '— Select Staff —';
$lang['ccp_add_extension'] = 'Add Extension';
$lang['ccp_ext_saved'] = 'Extension saved.';
$lang['ccp_ext_removed'] = 'Extension removed.';
$lang['ccp_ext_required'] = 'Extension is required.';
$lang['ccp_select_staff_member'] = 'Select a staff member.';
$lang['ccp_enter_extension'] = 'Enter an extension.';
$lang['ccp_remove_ext_confirm'] = 'Remove this extension?';
$lang['ccp_ext_added_for'] = 'Extension added for %s';
$lang['ccp_ext_error_saving'] = 'Error saving.';
$lang['ccp_ext_error_adding'] = 'Error adding.';
$lang['ccp_own_ext_only'] = 'You can only set your own extension.';
$lang['ccp_ext_format_help'] = '<strong>Extension Format:</strong><br>• Plain extension: <code>10101</code><br>• Mobile + trunk: <code>0763477033@Trunk_33547740462</code><br><strong>Mobile fallback will ring your mobile first, then bridge calls to the prospect.</strong>';
$lang['ccp_ext_not_configured'] = 'No extension configured. Please set your extension in CRM settings.';
$lang['ccp_ext_mismatch'] = 'Extension mismatch. Check your assigned extension.';

// ── Phase 1: Qualification ──────────────────────────────────────────────
$lang['ccp_qualification'] = 'Qualification';
$lang['ccp_project_type'] = 'Project Type';
$lang['ccp_project_type_required'] = 'You must select a project type before saving.';
$lang['ccp_housing_type'] = 'Housing Type';
$lang['ccp_surface'] = 'Surface (m²)';
$lang['ccp_category'] = 'Category';
$lang['ccp_callback_datetime'] = 'Callback Date & Time';
$lang['ccp_select'] = '— Select —';
$lang['ccp_select_agent'] = '— Select Agent —';
$lang['ccp_agent_required'] = 'You must assign this lead to an agent before saving.';
$lang['ccp_yes'] = 'Yes';
$lang['ccp_no'] = 'No';

// ── Phase 1: Intervention Types ─────────────────────────────────────────
$lang['ccp_intervention_pre_visit'] = 'Pre-Visit';
$lang['ccp_intervention_energy_study'] = 'Energy Study';
$lang['ccp_intervention_installation'] = 'Installation';
$lang['ccp_intervention_sav'] = 'After-Sales Service';
$lang['ccp_intervention_other'] = 'Other';

// ── Phase 1: Project Types ──────────────────────────────────────────────
$lang['ccp_project_pac'] = 'PAC';
$lang['ccp_project_renovation'] = 'Renovation';
$lang['ccp_project_other'] = 'Other';

// ── Phase 1: Housing Types ──────────────────────────────────────────────
$lang['ccp_housing_house'] = 'House';
$lang['ccp_housing_apartment'] = 'Apartment';

// ── Phase 1: Categories ─────────────────────────────────────────────────
$lang['ccp_category_btoc'] = 'BtoC';
$lang['ccp_category_btob'] = 'BtoB';

// ── Phase 1: Teams ──────────────────────────────────────────────────────
$lang['ccp_team_confirmateur'] = 'MPR Confirmator';
$lang['ccp_team_commercial'] = 'Commercial';
$lang['ccp_team_technique'] = 'Technical';

// ── Phase 1: RDV / Appointments ─────────────────────────────────────────
$lang['ccp_plan_rdv'] = 'Schedule Appointment';
$lang['ccp_save_rdv'] = 'Save Appointment';
$lang['ccp_rdv_date'] = 'Date & Time';
$lang['ccp_rdv_team'] = 'Team';
$lang['ccp_rdv_intervention_type'] = 'Intervention Type';
$lang['ccp_rdv_notes'] = 'Notes';
$lang['ccp_rdv_info'] = 'Scheduled Appointments';
$lang['ccp_rdv_created'] = 'Appointment scheduled successfully.';
$lang['ccp_rdv_create_failed'] = 'Failed to schedule appointment.';
$lang['ccp_rdv_delete_failed'] = 'Failed to delete appointment.';
$lang['ccp_rdv_fields_required'] = 'Date, team, and intervention type are required.';
$lang['ccp_no_rdv_yet'] = 'No appointments scheduled yet.';

// ── Phase 1: Activity Log ───────────────────────────────────────────────
$lang['ccp_activity_rdv_created'] = 'Appointment scheduled — Type: %s';
$lang['ccp_activity_rdv_deleted'] = 'Appointment deleted.';

// ── Controller Error Messages ───────────────────────────────────────────
$lang['ccp_error_unauthorized'] = 'Unauthorized';
$lang['ccp_error_invalid_result'] = 'Invalid call result';
$lang['ccp_error_log_failed'] = 'Failed to log call';
$lang['ccp_error_no_ext_provided'] = 'No extension provided';
$lang['ccp_error_no_dest_number'] = 'No destination number';
$lang['ccp_error_admin_only'] = 'Admin only';
$lang['ccp_error_terminal_stage'] = 'This lead is in a terminal stage and cannot be modified.';
$lang['ccp_rdv_stage_not_eligible'] = 'RDV cannot be scheduled at this pipeline stage';
$lang['ccp_lead_already_closed'] = 'This lead is already closed or rejected and cannot be re-qualified';
$lang['ccp_lead_not_found'] = 'Lead not found';
$lang['ccp_change_stage'] = 'Change Stage';
$lang['ccp_error_invalid_stage'] = 'Invalid stage for this service type';
$lang['ccp_error_self_call'] = 'Cannot call your own number. The prospect number matches your agent mobile number.';

// ── Dashboard ───────────────────────────────────────────────────────────
$lang['ccp_dashboard'] = 'Dashboard';
$lang['ccp_total_calls'] = 'Total Calls';
$lang['ccp_total_contacts'] = 'Contacts';
$lang['ccp_total_interested'] = 'Interested';
$lang['ccp_total_rdv'] = 'RDV Booked';
$lang['ccp_conversion_rate'] = 'Conversion Rate';
$lang['ccp_period_today'] = 'Today';
$lang['ccp_period_week'] = 'This Week';
$lang['ccp_period_month'] = 'This Month';
$lang['ccp_period_custom'] = 'Custom';

$lang['ccp_from_date'] = 'From Date';
$lang['ccp_to_date'] = 'To Date';
$lang['ccp_filter_by_staff'] = 'Filter by Staff';
$lang['ccp_all_staff'] = 'All Staff';

$lang['ccp_agent_name'] = 'Agent';
$lang['ccp_calls'] = 'Calls';
$lang['ccp_contacts'] = 'Contacts';
$lang['ccp_interested'] = 'Interested';
$lang['ccp_rdv_booked'] = 'RDV Booked';
$lang['ccp_my_stats'] = 'My Stats';
$lang['ccp_agent_stats'] = 'Agent Performance Stats';
$lang['ccp_last_updated'] = 'Last updated';
$lang['ccp_no_data'] = 'No data available';

// ── Phase 3: Agent View Additions ───────────────────────────────────────
$lang['ccp_schedule_rdv'] = 'Schedule RDV';
$lang['ccp_qualify_lead'] = 'Qualify Lead';
$lang['ccp_rdv_history'] = 'RDV Appointments';
$lang['ccp_team'] = 'Team';
$lang['ccp_intervention_type'] = 'Intervention Type';
$lang['ccp_notes'] = 'Notes';
$lang['ccp_error_saving'] = 'Error saving data.';
$lang['ccp_activity_lead_qualified'] = 'Lead Qualified.';

// ── Service Types ───────────────────────────────────────────────────────
$lang['ccp_service_type'] = 'Service Type';
$lang['ccp_service_energy'] = 'Energy';
$lang['ccp_service_insurance'] = 'Insurance';
$lang['ccp_service_inpi'] = 'INPI';
$lang['ccp_service_accounting'] = 'Accounting';

// ── Insurance Qualification Fields ──────────────────────────────────────
$lang['ccp_insurance_type'] = 'Insurance Type';
$lang['ccp_insurance_health'] = 'Health / Mutual';
$lang['ccp_insurance_life'] = 'Life / Prevoyance';
$lang['ccp_insurance_auto'] = 'Auto';
$lang['ccp_insurance_home'] = 'Home';
$lang['ccp_insurance_professional'] = 'Professional';
$lang['ccp_client_type'] = 'Client Type';
$lang['ccp_client_individual'] = 'Individual';
$lang['ccp_client_business'] = 'Business';
$lang['ccp_age'] = 'Age';
$lang['ccp_profession'] = 'Profession';
$lang['ccp_current_insurance'] = 'Current Insurance';
$lang['ccp_contract_expiry'] = 'Contract Expiry Date';
$lang['ccp_interest_level'] = 'Interest Level';
$lang['ccp_priority'] = 'Priority';
$lang['ccp_priority_low'] = 'Low';
$lang['ccp_priority_medium'] = 'Medium';
$lang['ccp_priority_high'] = 'High';

// ── Insurance Call Results ──────────────────────────────────────────────
$lang['ccp_result_rdv_booked'] = 'RDV Booked';

// ── Insurance Pipeline Stages ───────────────────────────────────────────
$lang['ccp_stage_new_lead_ins'] = 'New Lead (Insurance)';
$lang['ccp_stage_contacted_ins'] = 'Contacted (Insurance)';
$lang['ccp_stage_qualified_ins'] = 'Qualified (Insurance)';
$lang['ccp_stage_interested_ins'] = 'Interested (Insurance)';
$lang['ccp_stage_rdv_scheduled_ins'] = 'RDV Scheduled (Ins.)';
$lang['ccp_stage_documents_received'] = 'Documents Received';
$lang['ccp_stage_sent_to_partner'] = 'Sent to Partner';
$lang['ccp_stage_signed'] = 'Signed';
$lang['ccp_stage_rejected_ins'] = 'Rejected (Insurance)';

// ── Insurance Teams ─────────────────────────────────────────────────────
$lang['ccp_team_insurance_partner'] = 'Insurance Partner';
$lang['ccp_team_internal_agent'] = 'Internal Agent';
$lang['ccp_team_broker'] = 'Broker';
$lang['ccp_partner'] = 'Partner';

// ── Insurance Intervention Types ────────────────────────────────────────
$lang['ccp_intervention_consultation'] = 'Consultation';
$lang['ccp_intervention_quote_review'] = 'Quote Review';
$lang['ccp_intervention_document_pickup'] = 'Document Pickup';
$lang['ccp_intervention_signing'] = 'Signing';

// ── Dashboard: Signed Deals ─────────────────────────────────────────────
$lang['ccp_signed_deals'] = 'Signed Deals';
$lang['ccp_all_insurance_types'] = 'All Insurance Types';

// ── Feature: Campaign System ────────────────────────────────────────────
$lang['ccp_campaigns'] = 'Campaigns';
$lang['ccp_campaign'] = 'Campaign';
$lang['ccp_add_campaign'] = 'Add Campaign';
$lang['ccp_edit_campaign'] = 'Edit Campaign';
$lang['ccp_delete_campaign'] = 'Delete Campaign';
$lang['ccp_campaign_name'] = 'Campaign Name';
$lang['ccp_campaign_description'] = 'Description';
$lang['ccp_campaign_agents'] = 'Campaign Agents';
$lang['ccp_assign_agents'] = 'Assign Agents';
$lang['ccp_no_campaigns'] = 'No campaigns found.';
$lang['ccp_campaign_created'] = 'Campaign created successfully.';
$lang['ccp_campaign_updated'] = 'Campaign updated successfully.';
$lang['ccp_campaign_deleted'] = 'Campaign deleted successfully.';
$lang['ccp_campaign_delete_confirm'] = 'Are you sure you want to delete this campaign? Leads will be unlinked.';
$lang['ccp_filter_by_campaign'] = 'Filter by Campaign';
$lang['ccp_all_campaigns'] = 'All Campaigns';
$lang['ccp_select_campaign'] = '— Select Campaign —';
$lang['ccp_campaign_name_required'] = 'Campaign name is required.';

// ── Feature: Callback & Follow-up Panel ─────────────────────────────────
$lang['ccp_callbacks'] = 'Callbacks';
$lang['ccp_todays_callbacks'] = 'Today\'s Callbacks';
$lang['ccp_overdue_callbacks'] = 'Overdue Callbacks';
$lang['ccp_no_callbacks'] = 'No callbacks at this time.';
$lang['ccp_call_now'] = 'Call Now';
$lang['ccp_callback_panel'] = 'Callback Reminders';
$lang['ccp_refresh_callbacks'] = 'Refresh';
$lang['ccp_scheduled_date'] = 'Scheduled Date';
$lang['ccp_overdue'] = 'Overdue';

// ── Feature: Admin Control Tools ────────────────────────────────────────
$lang['ccp_reassign_lead'] = 'Reassign Lead';
$lang['ccp_reassign_to'] = 'Reassign To';
$lang['ccp_bulk_actions'] = 'Bulk Actions';
$lang['ccp_bulk_assign_agent'] = 'Assign to Agent';
$lang['ccp_bulk_move_stage'] = 'Move to Stage';
$lang['ccp_bulk_assign_campaign'] = 'Assign to Campaign';
$lang['ccp_bulk_confirm'] = 'Apply to %d selected leads?';
$lang['ccp_select_items'] = 'Select leads using checkboxes';
$lang['ccp_items_selected'] = '%d leads selected';
$lang['ccp_lead_reassigned'] = 'Lead reassigned successfully.';
$lang['ccp_bulk_action_complete'] = 'Bulk action completed on %d leads.';
$lang['ccp_bulk_action_select'] = '— Select Action —';

// ── Feature: Agent Performance ──────────────────────────────────────────
$lang['ccp_agent_performance'] = 'Agent Performance';
$lang['ccp_total_leads_assigned'] = 'Leads Assigned';
$lang['ccp_calls_today'] = 'Calls Today';
$lang['ccp_rdv_this_week'] = 'RDV This Week';
$lang['ccp_view_leads'] = 'View Leads';

// ── INPI Service ───────────────────────────────────────────────────────
$lang['ccp_inpi_type'] = 'INPI Type';
$lang['ccp_inpi_trademark'] = 'Trademark';
$lang['ccp_inpi_patent'] = 'Patent';
$lang['ccp_inpi_company_reg'] = 'Company Registration';
$lang['ccp_inpi_other'] = 'Other';
$lang['ccp_company_name'] = 'Company Name';

// ── INPI Pipeline Stages ────────────────────────────────────────────────
$lang['ccp_stage_new_lead_inpi'] = 'New Lead (INPI)';
$lang['ccp_stage_contacted_inpi'] = 'Contacted (INPI)';
$lang['ccp_stage_qualified_inpi'] = 'Qualified (INPI)';
$lang['ccp_stage_rdv_scheduled_inpi'] = 'RDV Scheduled (INPI)';
$lang['ccp_stage_file_in_progress'] = 'File In Progress';
$lang['ccp_stage_signed_inpi'] = 'Signed (INPI)';
$lang['ccp_stage_rejected_inpi'] = 'Rejected (INPI)';

// ── INPI Teams ──────────────────────────────────────────────────────────
$lang['ccp_team_legal_advisor'] = 'Legal Advisor';
$lang['ccp_team_inpi_agent'] = 'INPI Agent';

// ── Accounting Service ───────────────────────────────────────────────────
$lang['ccp_accounting_type'] = 'Accounting Type';
$lang['ccp_acct_tax'] = 'Tax Filing';
$lang['ccp_acct_payroll'] = 'Payroll';
$lang['ccp_acct_audit'] = 'Audit';
$lang['ccp_acct_advisory'] = 'Advisory';
$lang['ccp_acct_other'] = 'Other';
$lang['ccp_annual_revenue'] = 'Annual Revenue';

// ── Accounting Pipeline Stages ──────────────────────────────────────────
$lang['ccp_stage_new_lead_acct'] = 'New Lead (Accounting)';
$lang['ccp_stage_contacted_acct'] = 'Contacted (Accounting)';
$lang['ccp_stage_qualified_acct'] = 'Qualified (Accounting)';
$lang['ccp_stage_proposal_sent'] = 'Proposal Sent';
$lang['ccp_stage_client_signed'] = 'Client Signed';
$lang['ccp_stage_rejected_acct'] = 'Rejected (Accounting)';

// ── Energy Teams ────────────────────────────────────────────────────────
$lang['ccp_team_confirmateur'] = 'MPR Confirmator';
$lang['ccp_team_commercial'] = 'Commercial';
$lang['ccp_team_technique'] = 'Technical';

// ── Insurance Teams ─────────────────────────────────────────────────────
$lang['ccp_team_insurance_partner'] = 'Insurance Partner';
$lang['ccp_team_internal_agent'] = 'Internal Agent';
$lang['ccp_team_broker'] = 'Broker';

// ── Accounting Teams ────────────────────────────────────────────────────
$lang['ccp_team_accountant'] = 'Accountant';
$lang['ccp_team_tax_advisor'] = 'Tax Advisor';

// ── Energy Intervention Types ───────────────────────────────────────────
$lang['ccp_intervention_pre_visit'] = 'Pre-Visit';
$lang['ccp_intervention_energy_study'] = 'Energy Study';
$lang['ccp_intervention_installation'] = 'Installation';
$lang['ccp_intervention_sav'] = 'After-Sales Service';

// ── Shared Intervention Types ───────────────────────────────────────────
$lang['ccp_intervention_consultation'] = 'Consultation';
$lang['ccp_intervention_quote_review'] = 'Quote Review';
$lang['ccp_intervention_document_pickup'] = 'Document Pickup';
$lang['ccp_intervention_signing'] = 'Signing';
$lang['ccp_intervention_other'] = 'Other';
$lang['ccp_intervention_file_review'] = 'File Review';
$lang['ccp_intervention_tax_review'] = 'Tax Review';

// ── Additional Call Results ─────────────────────────────────────────────
$lang['ccp_result_proposal_requested'] = 'Proposal Requested';

// ── Extension / Calling Blocks ──────────────────────────────────────────
$lang['ccp_no_extension_configured'] = 'Your SIP extension is not configured. Contact your administrator.';
$lang['ccp_ext_not_configured'] = 'Extension Not Configured';
$lang['ccp_ext_not_configured_hint'] = 'Your SIP extension is not set up. Calling features are unavailable.';
$lang['ccp_ext_contact_admin'] = 'Please contact your administrator to configure your extension.';
$lang['ccp_your_extension'] = 'Your Extension';
$lang['ccp_agent_extensions'] = 'Agent Extensions';
$lang['ccp_ext_mismatch'] = 'Extension mismatch — the extension sent does not match your assigned extension.';

// ── JS UI Strings (CCP_LANG) ────────────────────────────────────────────
$lang['ccp_lead_closed'] = 'Lead closed — no further calls';
$lang['ccp_all_leads_processed'] = 'All leads processed!';
$lang['ccp_reload_hint'] = 'Reload the page to refresh the queue';
$lang['ccp_schedule_callback'] = 'Schedule Callback';
$lang['ccp_confirm_callback'] = 'Confirm Callback';
$lang['ccp_select_date_warning'] = 'Please select a date for the callback.';
$lang['ccp_no_phone_number'] = 'No phone number found.';
$lang['ccp_call_in_progress'] = 'A call is already in progress.';
$lang['ccp_softphone_unavailable'] = 'Softphone widget not available.';
$lang['ccp_server_error'] = 'Server error.';
$lang['ccp_extension'] = 'Extension';

// ── Settings: AMI / CDR / Channel ───────────────────────────────────────
$lang['ccp_ami_settings'] = 'AMI Connection';
$lang['ccp_ami_host'] = 'AMI Host';
$lang['ccp_ami_port'] = 'AMI Port';
$lang['ccp_ami_user'] = 'AMI Username';
$lang['ccp_ami_pass'] = 'AMI Password';
$lang['ccp_ami_not_configured'] = 'AMI connection is not configured.';
$lang['ccp_ami_connection_failed'] = 'Could not connect to AMI.';
$lang['ccp_ami_login_failed'] = 'AMI login failed — check username/password.';
$lang['ccp_test_connection'] = 'Test Connection';
$lang['ccp_originate_failed'] = 'Originate failed';

$lang['ccp_cdr_settings'] = 'CDR Database';
$lang['ccp_cdr_host'] = 'CDR Host';
$lang['ccp_cdr_name'] = 'CDR Database Name';
$lang['ccp_cdr_user'] = 'CDR Username';
$lang['ccp_cdr_pass'] = 'CDR Password';
$lang['ccp_sync_now'] = 'Sync CDR Now';

$lang['ccp_channel_extensions'] = 'Channel & Extensions';
$lang['ccp_channel_type'] = 'Channel Type';
$lang['ccp_channel_type_help'] = 'SIP, PJSIP, IAX2, or Local — must match your PBX extension technology.';
$lang['ccp_originate_context'] = 'Originate Context';
$lang['ccp_originate_context_help'] = 'Asterisk dialplan context for outbound calls (e.g. from-internal, outbound-allroutes).';
$lang['ccp_staff_extensions'] = 'Staff Extensions';
$lang['ccp_staff_extensions_desc'] = 'Assign a SIP/PJSIP extension to each staff member for click-to-call.';
$lang['ccp_staff_member'] = 'Staff Member';
$lang['ccp_actions'] = 'Actions';

$lang['ccp_outbound_settings'] = 'Outbound Call Settings';
$lang['ccp_outbound_settings_desc'] = 'Configure how phone numbers are formatted before sending to the PBX.';
$lang['ccp_outbound_prefix'] = 'Trunk Access Prefix';
$lang['ccp_number_format'] = 'Number Format';
$lang['ccp_number_format_help'] = 'How to format the dialed number for your PBX trunk.';
$lang['ccp_country_code'] = 'Country Code';
$lang['ccp_country_code_help'] = 'Your country code without + sign (e.g. 33 for France).';
$lang['ccp_national_prefix'] = 'National Prefix';

// ── Privacy & Lead Security ─────────────────────────────────────────────
$lang['ccp_privacy_settings'] = 'Lead Privacy & Security';
$lang['ccp_privacy_settings_desc'] = 'Control how sensitive lead information like phone numbers are displayed to agents.';
$lang['ccp_hide_phone_numbers'] = 'Hide Phone Numbers from Non-Admin Agents';
$lang['ccp_hide_phone_numbers_help'] = 'When enabled, phone numbers are masked (e.g. ••••••••••) for agents. Click-to-call dials securely through the PBX via Lead ID without disclosing the number.';
$lang['ccp_assigned_campaign'] = 'Assigned Campaign';
$lang['ccp_no_campaign'] = 'No Campaign';
$lang['ccp_manage_campaigns'] = 'Manage Campaigns';
$lang['ccp_phone_protected'] = 'Protected (Click Call to Dial)';
$lang['ccp_active_campaign'] = 'Campaign';
$lang['ccp_switch_campaign'] = 'Switch Campaign';

// ── FreePBX Recording Strings ───────────────────────────────────────────
$lang['ccp_force_record'] = 'FreePBX Outbound Recording Support';
$lang['ccp_force_record_enabled'] = 'Enabled (Pass FreePBX sub-record-check & MixMonitor variables)';
$lang['ccp_force_record_disabled'] = 'Disabled (Defer to PBX default policies)';
$lang['ccp_force_record_help'] = 'Passes __FROMEXTEN, __AMPUSER, and __REC_POLICY_MODE=force during AMI Originate to ensure exactly one complete call recording with zero duplicates.';
$lang['ccp_freepbx_recording_notice_title'] = 'FreePBX Call Recording Integration:';
$lang['ccp_freepbx_recording_notice_desc']  = 'AMI Originate passes channel variables <code>__FROMEXTEN</code>, <code>__AMPUSER</code>, and <code>__REC_POLICY_MODE=force</code>, triggering <code>sub-record-check</code> on the outbound route to produce a single, complete recording per call with zero duplicate files.';

