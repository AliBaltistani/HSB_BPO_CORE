"use strict";

/**
 * Call Center Pro — Agent View JS
 * Lead selection, call button, quick actions, load-more, call logs.
 */
(function ($) {

    var currentIndex = -1;

    // =========================================================
    //  1. Select a lead from the list
    // =========================================================
    function selectLead(index) {
        if (!ccpAgentLeads || index < 0 || index >= ccpAgentLeads.length) return;

        var lead = ccpAgentLeads[index];
        currentIndex = index;

        // Highlight active item
        $('.ccp-agent-lead-item').removeClass('active');
        $('.ccp-agent-lead-item[data-index="' + index + '"]').addClass('active');

        // Scroll to active
        var $active = $('.ccp-agent-lead-item.active');
        if ($active.length) {
            var $container = $active.closest('.ccp-lead-list-body');
            var offset = $active.position().top + $container.scrollTop() - $container.height() / 2;
            $container.animate({ scrollTop: Math.max(0, offset) }, 200);
        }

        // Show detail panel
        $('#ccp-agent-empty-state').hide();
        $('#ccp-agent-lead-detail').show();

        // Populate data
        var name = (lead.first_name || '') + ' ' + (lead.last_name || '');
        $('#ccp-agent-lead-name').text('#' + lead.lead_id + ' — ' + name.trim());
        $('#ccp-agent-lead-stage').text(lead.pipeline_stage)
            .css('background', getStageColor(lead.pipeline_stage));
        if (lead.phone_masked || (lead.phonenumber && lead.phonenumber.indexOf('•') !== -1)) {
            $('#ccp-agent-lead-phone').html(
                '<span class="text-muted" title="Protected Number"><i class="fa fa-lock tw-mr-1"></i> ' + escapeHtml(lead.phonenumber) + '</span>'
            );
        } else {
            $('#ccp-agent-lead-phone').html(
                lead.phonenumber
                    ? '<a href="tel:' + lead.phonenumber + '">' + lead.phonenumber + '</a>'
                    : '—'
            );
        }
        $('#ccp-agent-lead-email').text(lead.email || '—');
        $('#ccp-agent-lead-city').text(lead.city || '—');
        $('#ccp-agent-lead-source').text(lead.source_name || '—');
        $('#ccp-agent-lead-ncd').text(lead.next_call_date || '—');
        $('#ccp-agent-lead-comment').text(lead.agent_comment || '—');
        $('#ccp-agent-current-lead-id').val(lead.lead_id);

        // Populate RDV modal
        $('#ccp-rdv-lead-id').val(lead.lead_id);

        // Populate Qualify modal — service-type-aware
        $('#ccp-qualify-lead-id').val(lead.lead_id);
        var svc = (lead.service_type && lead.service_type.trim() !== '') ? lead.service_type : (ccpActiveServiceType || 'Energy');

        // Hide all qual sections, show the correct one
        $('#ccp-qualify-energy, #ccp-qualify-insurance, #ccp-qualify-inpi, #ccp-qualify-accounting').hide();

        if (svc === 'Insurance') {
            $('#ccp-qualify-insurance').show();
            $('[name="insurance_type"]').val(lead.insurance_type || '').selectpicker('refresh');
            $('[name="client_type"]').val(lead.client_type || '').selectpicker('refresh');
            $('[name="age"]').val(lead.age || '');
            $('[name="profession"]').val(lead.profession || '');
            $('[name="current_insurance"]').val(lead.current_insurance || '');
            $('[name="contract_expiry_date"]').val(lead.contract_expiry_date || '');
            $('[name="interest_level"]').val(lead.interest_level || '').selectpicker('refresh');
            $('[name="priority"]').val(lead.priority || '').selectpicker('refresh');
        } else if (svc === 'INPI') {
            $('#ccp-qualify-inpi').show();
            $('[name="inpi_type"]').val(lead.inpi_type || '').selectpicker('refresh');
            $('[name="company_name"]').val(lead.company_name || '');
        } else if (svc === 'Accounting') {
            $('#ccp-qualify-accounting').show();
            $('[name="accounting_type"]').val(lead.accounting_type || '').selectpicker('refresh');
            $('[name="company_name"]').val(lead.company_name || '');
            $('[name="annual_revenue"]').val(lead.annual_revenue || '');
        } else {
            $('#ccp-qualify-energy').show();
            if ($('#qualify_category').length) {
                $('#qualify_category').val(lead.category || '').selectpicker('refresh');
                $('#qualify_project_type').val(lead.project_type || '').selectpicker('refresh');
                $('#qualify_housing_type').val(lead.housing_type || '').selectpicker('refresh');
                $('[name="surface"]').val(lead.surface || '');
            }
        }

        $('#ccp-agent-note').val('');

        // Re-render quick buttons for this lead's own service type + stage
        renderQuickButtonsForLead(lead);

        // Update RDV modal dropdowns for this lead's service type (Bug 4 fix)
        var leadSvc = (lead.service_type && lead.service_type.trim() !== '')
            ? lead.service_type
            : (ccpActiveServiceType || 'Energy');
        updateRdvDropdowns(leadSvc);



        // Fetch logs
        loadCallLogs(lead.lead_id);
        loadRdvLogs(lead.lead_id);
    }

    // =========================================================
    //  2. Load call logs for selected lead
    // =========================================================
    function loadCallLogs(leadId) {
        var $body = $('#ccp-call-log-body');
        var $count = $('#ccp-call-log-count');

        $body.html('<tr><td colspan="5" class="text-center"><i class="fa fa-spinner fa-spin"></i> Loading...</td></tr>');

        $.ajax({
            url: admin_url + 'call_center_pro/get_lead_call_logs',
            type: 'GET',
            dataType: 'json',
            data: { lead_id: leadId },
            success: function (resp) {
                if (resp && resp.success && resp.logs && resp.logs.length > 0) {
                    var html = '';
                    $count.text(resp.logs.length);
                    resp.logs.forEach(function (log) {
                        var resultClass = getResultLabelClass(log.call_result);
                        html += '<tr>';
                        html += '<td class="tw-text-sm">' + (log.call_date || '—') + '</td>';
                        html += '<td><span class="label ' + resultClass + '">' + escapeHtml(log.call_result || '') + '</span></td>';
                        html += '<td class="tw-text-sm">' + escapeHtml(log.agent_note || '—') + '</td>';
                        html += '<td class="tw-text-sm">' + escapeHtml(log.agent_name || '—') + '</td>';
                        html += '<td class="tw-text-sm">' + escapeHtml(log.extension || '—') + '</td>';
                        html += '</tr>';
                    });
                    $body.html(html);
                } else {
                    $count.text('0');
                    $body.html('<tr><td colspan="5" class="text-center text-muted">No call logs found</td></tr>');
                }
            },
            error: function () {
                $count.text('0');
                $body.html('<tr><td colspan="5" class="text-center text-danger">Error loading call logs</td></tr>');
            }
        });
    }

    // =========================================================
    //  2.5. Load RDV logs for selected lead
    // =========================================================
    function loadRdvLogs(leadId) {
        var $body = $('#ccp-rdv-log-body');
        var $count = $('#ccp-rdv-count');

        $body.html('<tr><td colspan="4" class="text-center"><i class="fa fa-spinner fa-spin"></i> Loading...</td></tr>');

        $.ajax({
            url: admin_url + 'call_center_pro/get_lead_rdvs',
            type: 'POST',
            dataType: 'json',
            data: { lead_id: leadId },
            success: function (resp) {
                if (resp && resp.success && resp.rdvs && resp.rdvs.length > 0) {
                    var html = '';
                    $count.text(resp.rdvs.length);
                    resp.rdvs.forEach(function (rdv) {
                        html += '<tr>';
                        html += '<td class="tw-text-sm">' + (rdv.rdv_date || '—') + '</td>';
                        html += '<td class="tw-text-sm">' + escapeHtml(rdv.team || '—') + '</td>';
                        html += '<td class="tw-text-sm">' + escapeHtml(rdv.intervention_type || '—') + '</td>';
                        html += '<td class="tw-text-sm">' + escapeHtml(rdv.notes || '—') + '</td>';
                        html += '</tr>';
                    });
                    $body.html(html);
                } else {
                    $count.text('0');
                    $body.html('<tr><td colspan="4" class="text-center text-muted">No RDV records found</td></tr>');
                }
            },
            error: function () {
                $count.text('0');
                $body.html('<tr><td colspan="4" class="text-center text-danger">Error loading RDVs</td></tr>');
            }
        });
    }

    // =========================================================
    //  3. Get stage color
    // =========================================================
    function getStageColor(stage) {
        if (typeof ccpPipelineColors !== 'undefined' && ccpPipelineColors[stage]) {
            return ccpPipelineColors[stage];
        }
        return '#757575';
    }

    function getResultLabelClass(result) {
        // Derive from ccpServiceConfig — check all service types
        if (typeof ccpServiceConfig !== 'undefined') {
            for (var svc in ccpServiceConfig) {
                var items = ccpServiceConfig[svc].results || [];
                for (var i = 0; i < items.length; i++) {
                    if (items[i].value === result) {
                        return items[i].cls.replace('btn-', 'label-');
                    }
                }
            }
        }
        return 'label-default';
    }

    function escapeHtml(text) {
        var div = document.createElement('div');
        div.appendChild(document.createTextNode(text));
        return div.innerHTML;
    }

    // =========================================================
    //  4. Get extension — Fix 7: use server-side value
    // =========================================================
    function getExtension() {
        if (typeof CCP_AGENT_EXTENSION !== 'undefined' && CCP_AGENT_EXTENSION) {
            return CCP_AGENT_EXTENSION;
        }
        // No extension configured
        return null;
    }

    // =========================================================
    //  5. Advance to next lead — Fix 6: auto-refetch batch
    // =========================================================
    function advanceToNext() {
        if (currentIndex + 1 < ccpAgentLeads.length) {
            selectLead(currentIndex + 1);
        } else {
            // Attempt to refetch more leads
            var nextPage = Math.ceil(ccpAgentLeads.length / 20) + 1;
            $.ajax({
                url: admin_url + 'call_center_pro/agent_leads_paginated',
                type: 'GET',
                dataType: 'json',
                data: { page: nextPage, campaign_id: $('#ccp-campaign-filter-agent').val() || '' },
                success: function (resp) {
                    if (resp && resp.success && resp.leads && resp.leads.length > 0) {
                        var startIndex = ccpAgentLeads.length;
                        resp.leads.forEach(function (lead, i) {
                            ccpAgentLeads.push(lead);
                            $('#ccp-agent-lead-list').append(renderLeadItem(lead, startIndex + i));
                        });
                        $('#ccp-loaded-count').text(ccpAgentLeads.length);
                        selectLead(startIndex);
                    } else {
                        // Truly exhausted
                        $('#ccp-agent-lead-detail').hide();
                        $('#ccp-agent-empty-state').show().html(
                            '<i class="fa fa-check-circle fa-4x text-success"></i>' +
                            '<h4 class="mtop15">' + escapeHtml(CCP_LANG.all_leads_processed) + '</h4>' +
                            '<p class="text-muted">' + escapeHtml(CCP_LANG.reload_hint) + '</p>'
                        );
                    }
                },
                error: function () {
                    $('#ccp-agent-lead-detail').hide();
                    $('#ccp-agent-empty-state').show().html(
                        '<i class="fa fa-check-circle fa-4x text-success"></i>' +
                        '<h4 class="mtop15">' + escapeHtml(CCP_LANG.all_leads_processed) + '</h4>' +
                        '<p class="text-muted">' + escapeHtml(CCP_LANG.reload_hint) + '</p>'
                    );
                }
            });
        }
    }

    // =========================================================
    //  6. Render a lead item in the sidebar list
    // =========================================================
    function renderLeadItem(lead, index) {
        var overdueClass = '';
        var overdueIcon = '';
        var dateHtml = '';
        if (lead.next_call_date) {
            var ncd = new Date(lead.next_call_date);
            var today = new Date();
            today.setHours(0, 0, 0, 0);
            if (ncd < today) {
                overdueClass = 'text-danger';
                overdueIcon = '<i class="fa fa-exclamation-circle"></i>';
            }
            dateHtml = '<br><small class="' + (overdueClass || 'text-muted') + '">' +
                '<i class="fa fa-calendar"></i> ' + lead.next_call_date + ' ' + overdueIcon +
                '</small>';
        }
        var name = ((lead.first_name || '') + ' ' + (lead.last_name || '')).trim();
        return '<a href="#" class="list-group-item ccp-agent-lead-item" data-lead-id="' + lead.lead_id + '" data-index="' + index + '">' +
            '<div class="tw-flex tw-justify-between tw-items-center">' +
            '<div class="tw-min-w-0 tw-flex-1">' +
            '<strong class="tw-block tw-truncate">' + escapeHtml(name) + '</strong>' +
            '<small class="text-muted"><i class="fa fa-phone"></i> ' + escapeHtml(lead.phonenumber || '') + '</small>' +
            '</div>' +
            '<div class="text-right tw-flex-shrink-0 tw-ml-2">' +
            '<span class="label" style="background:' + getStageColor(lead.pipeline_stage) + ';color:#fff;font-size:10px;">' + escapeHtml(lead.pipeline_stage || '') + '</span>' +
            dateHtml +
            '</div></div></a>';
    }



    // =========================================================
    //  7b. Render quick buttons from lead's own service_type
    // =========================================================
    function getSvcConfig(svc) {
        if (typeof ccpServiceConfig !== 'undefined' && ccpServiceConfig[svc]) {
            return ccpServiceConfig[svc];
        }
        return ccpServiceConfig ? ccpServiceConfig['Energy'] : null;
    }

    function isTerminalStage(stage, svc) {
        var cfg = getSvcConfig(svc);
        return cfg ? cfg.terminalStages.indexOf(stage) !== -1 : false;
    }

    function isPostRdvStage(stage, svc) {
        var cfg = getSvcConfig(svc);
        return cfg ? cfg.postRdvStages.indexOf(stage) !== -1 : false;
    }

    function renderQuickButtonsForLead(lead) {
        var svc, stage, closed, noRdv;

        if (typeof lead === 'object' && lead !== null) {
            svc = (lead.service_type && lead.service_type.trim()) ? lead.service_type : (ccpActiveServiceType || 'Energy');
            stage = lead.pipeline_stage || '';
        } else {
            svc = lead || ccpActiveServiceType || 'Energy';
            stage = '';
        }

        closed = isTerminalStage(stage, svc);
        noRdv = isPostRdvStage(stage, svc) || closed;

        var cfg = getSvcConfig(svc);
        var $c = $('#ccp-quick-actions').empty();

        if (closed) {
            var closedMsg = (typeof CCP_LANG !== 'undefined' && CCP_LANG.lead_closed)
                ? CCP_LANG.lead_closed
                : 'Lead closed';
            $c.html('<span class="label label-default" style="font-size:13px;padding:6px 12px;">' +
                '<i class="fa fa-lock"></i> ' + escapeHtml(closedMsg) + '</span>');
        } else if (cfg && cfg.results) {
            cfg.results.forEach(function (r) {
                var $btn = $('<button type="button">')
                    .addClass('btn ' + r.cls + ' ccp-result-btn')
                    .attr('data-result', r.value)
                    .html('<i class="fa ' + r.icon + '"></i> ' + escapeHtml(r.label));
                $btn.data('original-html', $btn.html());
                $c.append($btn);
            });
        }

        $('#btn-ccp-schedule-rdv').toggle(!noRdv);
        $('#btn-ccp-qualify').toggle(!closed);
        $('#ccp-agent-call-btn').prop('disabled', closed);

        updateStageDropdown(svc, stage);
    }

    // =========================================================
    //  7d. Stage change dropdown management
    // =========================================================
    function updateStageDropdown(svc, currentStage) {
        var cfg = getSvcConfig(svc);
        var $sel = $('#ccp-stage-change-select');
        if (!$sel.length || !cfg) return;

        $sel.find('option:not(:first)').remove();
        var stages = cfg.stages || [];
        stages.forEach(function (s) {
            var selected = (s === currentStage) ? ' selected' : '';
            $sel.append('<option value="' + escapeHtml(s) + '"' + selected + '>' + escapeHtml(s) + '</option>');
        });
        if (typeof $.fn.selectpicker !== 'undefined') {
            $sel.selectpicker('refresh');
        }
    }

    // =========================================================
    //  7c. Update RDV modal dropdowns per lead service type
    // =========================================================
    function updateRdvDropdowns(svc) {
        var cfg = getSvcConfig(svc);
        if (!cfg) return;

        var $team = $('#rdv_team');
        var $int = $('#rdv_intervention_type');

        var teamLabel = (svc === 'Insurance')
            ? (typeof CCP_LANG !== 'undefined' ? 'Partner' : 'Partner')
            : (typeof CCP_LANG !== 'undefined' ? 'Team' : 'Team');
        $('#ccp-rdv-team-label').text(teamLabel);

        $team.find('option:not(:first)').remove();
        (cfg.teams || []).forEach(function (t) {
            $team.append($('<option>').val(t.value).text(t.label));
        });
        $team.selectpicker('refresh');

        $int.find('option:not(:first)').remove();
        (cfg.interventions || []).forEach(function (item) {
            $int.append($('<option>').val(item.value).text(item.label));
        });
        $int.selectpicker('refresh');
    }

    // =========================================================
    //  8. Server-side search
    // =========================================================
    function serverSearch(query) {
        var $list = $('#ccp-agent-lead-list');
        var $count = $('#ccp-agent-leads-count');

        $.ajax({
            url: admin_url + 'call_center_pro/agent_leads_paginated',
            type: 'GET',
            dataType: 'json',
            data: { page: 1, search: query, campaign_id: $('#ccp-campaign-filter-agent').val() || '' },
            success: function (resp) {
                if (resp && resp.success) {
                    ccpAgentLeads = resp.leads || [];
                    $list.empty();
                    ccpAgentLeads.forEach(function (lead, i) {
                        $list.append(renderLeadItem(lead, i));
                    });
                    $count.text(resp.total || 0);
                    $('#ccp-loaded-count').text(ccpAgentLeads.length);
                    $('#ccp-total-count').text(resp.total || 0);

                    currentIndex = -1;
                    if (ccpAgentLeads.length > 0) {
                        selectLead(0);
                    } else {
                        $('#ccp-agent-lead-detail').hide();
                        $('#ccp-agent-empty-state').show();
                    }
                }
            }
        });
    }

    // =========================================================
    //  9. Initialize
    // =========================================================
    $(function () {

        // Lead list click
        $(document).on('click', '.ccp-agent-lead-item', function (e) {
            e.preventDefault();
            var idx = parseInt($(this).data('index'));
            selectLead(idx);
        });

        // Call button — Fix 7: block if no extension
        $('#ccp-agent-call-btn').on('click', function () {
            var leadId = $('#ccp-agent-current-lead-id').val();
            if (!leadId) return;

            var lead = ccpAgentLeads[currentIndex];
            if (!lead || (!lead.phonenumber && !lead.has_phone)) {
                alert_float('warning', CCP_LANG.no_phone);
                return;
            }

            var ext = getExtension();
            if (!ext) {
                alert_float('danger', CCP_LANG.ext_not_configured);
                return;
            }

            if (typeof CcpSoftphone !== 'undefined' && CcpSoftphone.isActive()) {
                alert_float('warning', CCP_LANG.call_in_progress);
                return;
            }

            if (typeof CcpSoftphone !== 'undefined') {
                CcpSoftphone.dial(
                    lead.phonenumber ? lead.phonenumber.replace(/[^0-9+]/g, '') : '',
                    (lead.first_name || '') + ' ' + (lead.last_name || ''),
                    ext,
                    lead.lead_id
                );
            } else {
                alert_float('danger', CCP_LANG.softphone_unavailable);
            }
        });

        // Quick result buttons
        $(document).on('click', '.ccp-result-btn', function () {
            var leadId = $('#ccp-agent-current-lead-id').val();
            if (!leadId) return;

            var result = $(this).data('result');
            var note = $('#ccp-agent-note').val();
            var btn = $(this);
            var nextCallDate = '';

            if (result === 'Callback') {
                // Show the callback date modal instead of a prompt
                var tomorrow = new Date();
                tomorrow.setDate(tomorrow.getDate() + 1);
                var defaultDate = tomorrow.toISOString().split('T')[0];

                // Use a simple modal-like approach with a date input
                var $overlay = $('<div id="ccp-callback-date-overlay" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.5);z-index:10000;display:flex;align-items:center;justify-content:center;">' +
                    '<div style="background:#fff;border-radius:8px;padding:25px;min-width:320px;box-shadow:0 10px 40px rgba(0,0,0,0.3);">' +
                    '<h4 style="margin-top:0;"><i class="fa fa-calendar"></i> ' + escapeHtml(CCP_LANG.schedule_callback) + '</h4>' +
                    '<div class="form-group">' +
                    '<label>' + escapeHtml(CCP_LANG.next_call_date) + '</label>' +
                    '<input type="date" id="ccp-callback-date-input" class="form-control" value="' + defaultDate + '" min="' + new Date().toISOString().split('T')[0] + '">' +
                    '</div>' +
                    '<div style="text-align:right;margin-top:15px;">' +
                    '<button type="button" class="btn btn-default" id="ccp-callback-cancel" style="margin-right:8px;">' + escapeHtml(CCP_LANG.cancel) + '</button>' +
                    '<button type="button" class="btn btn-warning" id="ccp-callback-confirm"><i class="fa fa-check"></i> ' + escapeHtml(CCP_LANG.confirm_callback) + '</button>' +
                    '</div></div></div>');

                $('body').append($overlay);

                $overlay.find('#ccp-callback-cancel').on('click', function () {
                    $overlay.remove();
                });

                $overlay.find('#ccp-callback-confirm').on('click', function () {
                    var selectedDate = $overlay.find('#ccp-callback-date-input').val();
                    $overlay.remove();

                    if (!selectedDate) {
                        alert_float('warning', CCP_LANG.select_date_warning);
                        return;
                    }

                    submitCallResult(leadId, result, note, selectedDate, btn);
                });

                return; // Don't submit yet — wait for modal confirmation
            }

            submitCallResult(leadId, result, note, nextCallDate, btn);
        });

        function submitCallResult(leadId, result, note, nextCallDate, btn) {
            $('.ccp-result-btn').prop('disabled', true);
            btn.html('<i class="fa fa-spinner fa-spin"></i>');

            $.ajax({
                url: admin_url + 'call_center_pro/log_call',
                type: 'POST',
                dataType: 'json',
                data: {
                    lead_id: leadId,
                    call_result: result,
                    agent_note: note,
                    next_call_date: nextCallDate || ''
                },
                success: function (resp) {
                    $('.ccp-result-btn').prop('disabled', false);
                    btn.html(btn.data('original-html') || btn.text());

                    if (resp && resp.success) {
                        alert_float('success', resp.message || 'Call logged.');

                        if (ccpAgentLeads[currentIndex]) {
                            ccpAgentLeads[currentIndex].pipeline_stage = resp.stage || ccpAgentLeads[currentIndex].pipeline_stage;
                            ccpAgentLeads[currentIndex].last_call_result = result;
                        }

                        // Update list item badge
                        var $item = $('.ccp-agent-lead-item[data-index="' + currentIndex + '"]');
                        $item.find('.label').css('background', getStageColor(resp.stage)).text(resp.stage);

                        // Reload call logs
                        loadCallLogs(leadId);

                        // Refresh callback panel after logging a callback
                        if (result === 'Callback' && typeof window.ccpRefreshCallbacks === 'function') {
                            window.ccpRefreshCallbacks();
                        }

                        // Auto-advance
                        setTimeout(function () {
                            advanceToNext();
                        }, 800);
                    } else {
                        alert_float('danger', resp.error || CCP_LANG.server_error);
                    }
                },
                error: function () {
                    $('.ccp-result-btn').prop('disabled', false);
                    btn.html(btn.data('original-html') || btn.text());
                    alert_float('danger', CCP_LANG.server_error);
                }
            });
        }

        // Store original HTML for result buttons
        $('.ccp-result-btn').each(function () {
            $(this).data('original-html', $(this).html());
        });

        // =========================================================
        //  RDV Form Submission
        // =========================================================
        $('#ccp-rdv-form').on('submit', function (e) {
            e.preventDefault();
            var $form = $(this);
            var $btn = $form.find('button[type="submit"]');
            $btn.prop('disabled', true).html('<i class="fa fa-spinner fa-spin"></i>');

            $.ajax({
                url: admin_url + 'call_center_pro/plan_rdv',
                type: 'POST',
                data: $form.serialize(),
                dataType: 'json',
                success: function (resp) {
                    $btn.prop('disabled', false).html('Save');
                    if (resp && resp.success) {
                        alert_float('success', resp.message || 'RDV Scheduled');
                        $('#ccp-rdv-modal').modal('hide');
                        $form[0].reset();

                        // Update UI — use stage from server response (Bug 5 fix)
                        var rdvStage = resp.stage || 'Appointment Booked';

                        if (ccpAgentLeads[currentIndex]) {
                            ccpAgentLeads[currentIndex].pipeline_stage = rdvStage;
                        }
                        var $item = $('.ccp-agent-lead-item[data-index="' + currentIndex + '"]');
                        $item.find('.label').css('background', getStageColor(rdvStage)).text(rdvStage);
                        $('#ccp-agent-lead-stage').text(rdvStage).css('background', getStageColor(rdvStage));

                        var leadId = $('#ccp-agent-current-lead-id').val();
                        loadRdvLogs(leadId);
                    } else {
                        alert_float('danger', resp.error || 'Failed to schedule RDV');
                    }
                },
                error: function () {
                    $btn.prop('disabled', false).html('Save');
                    alert_float('danger', 'Server Error');
                }
            });
        });

        // =========================================================
        //  Qualify Form Submission
        // =========================================================
        $('#ccp-qualify-form').on('submit', function (e) {
            e.preventDefault();
            var $form = $(this);
            var $btn = $form.find('button[type="submit"]');
            $btn.prop('disabled', true).html('<i class="fa fa-spinner fa-spin"></i>');

            $.ajax({
                url: admin_url + 'call_center_pro/qualify_lead',
                type: 'POST',
                data: $form.serialize(),
                dataType: 'json',
                success: function (resp) {
                    $btn.prop('disabled', false).html('Save');
                    if (resp && resp.success) {
                        alert_float('success', resp.message || CCP_LANG.server_error);
                        $('#ccp-qualify-modal').modal('hide');

                        var qualifyStage = resp.stage || 'Qualified';
                        if (ccpAgentLeads[currentIndex]) {
                            ccpAgentLeads[currentIndex].pipeline_stage = qualifyStage;
                        }

                        // Update DOM Badges
                        var $item = $('.ccp-agent-lead-item[data-index="' + currentIndex + '"]');
                        $item.find('.label').css('background', getStageColor(qualifyStage)).text(qualifyStage);
                        $('#ccp-agent-lead-stage').text(qualifyStage).css('background', getStageColor(qualifyStage));
                    } else {
                        alert_float('danger', resp.error || 'Failed to sync qualification');
                    }
                },
                error: function () {
                    $btn.prop('disabled', false).html('Save');
                    alert_float('danger', 'Server Error');
                }
            });
        });

        // Load More button
        $(document).on('click', '#ccp-agent-load-more', function () {
            var btn = $(this);
            if (btn.prop('disabled')) return;

            var page = parseInt(btn.data('page')) + 1;
            btn.prop('disabled', true).html('<i class="fa fa-spinner fa-spin"></i> Loading...');

            $.ajax({
                url: admin_url + 'call_center_pro/agent_leads_paginated',
                type: 'GET',
                dataType: 'json',
                data: { page: page, campaign_id: $('#ccp-campaign-filter-agent').val() || '' },
                success: function (resp) {
                    if (resp && resp.success && resp.leads.length > 0) {
                        var startIndex = ccpAgentLeads.length;
                        resp.leads.forEach(function (lead, i) {
                            ccpAgentLeads.push(lead);
                            $('#ccp-agent-lead-list').append(renderLeadItem(lead, startIndex + i));
                        });

                        btn.data('page', page);
                        $('#ccp-loaded-count').text(ccpAgentLeads.length);

                        if (resp.has_more) {
                            btn.prop('disabled', false).html(
                                '<i class="fa fa-arrow-down"></i> Load More ' +
                                '<span class="text-muted">(' + ccpAgentLeads.length + ' / ' + resp.total + ')</span>'
                            );
                        } else {
                            btn.prop('disabled', true).html(CCP_LANG.all_leads_processed);
                            btn.addClass('disabled');
                        }
                    } else {
                        btn.prop('disabled', true).html('All leads loaded');
                        btn.addClass('disabled');
                    }
                },
                error: function () {
                    btn.prop('disabled', false).html('<i class="fa fa-arrow-down"></i> Load More (retry)');
                    alert_float('danger', 'Failed to load more leads.');
                }
            });
        });

        // Server-side search (Fix 4)
        var searchTimer;
        $('#ccp-agent-search').on('keyup', function () {
            var val = $(this).val().trim();
            clearTimeout(searchTimer);
            searchTimer = setTimeout(function () {
                serverSearch(val);
            }, 400);
        });
        $('#ccp-agent-search-btn').on('click', function () {
            var val = $('#ccp-agent-search').val().trim();
            serverSearch(val);
        });

        // Campaign filter change — reload lead list
        $(document).on('change', '#ccp-campaign-filter-agent', function () {
            var campId = $(this).val();
            $.post(admin_url + 'call_center_pro/switch_campaign', {
                campaign_id: campId
            }, function (resp) {
                window.location.reload();
            }, 'json');
        });

        // Service type switcher — Fix 5: reloads page with new results + buttons
        $('.ccp-svc-btn').on('click', function () {
            var svc = $(this).data('service');
            var $btn = $(this);
            $btn.prop('disabled', true).html('<i class="fa fa-spinner fa-spin"></i>');

            $.post(admin_url + 'call_center_pro/switch_service_type', {
                service_type: svc
            }, function (resp) {
                if (resp.success) {
                    window.location.reload();
                } else {
                    $btn.prop('disabled', false);
                }
            }, 'json');
        });

        // Campaign switcher for agents
        $('.ccp-campaign-switch-btn').on('click', function () {
            var campId = $(this).data('campaign-id');
            var $btn = $(this);
            $btn.prop('disabled', true).html('<i class="fa fa-spinner fa-spin"></i>');

            $.post(admin_url + 'call_center_pro/switch_campaign', {
                campaign_id: campId
            }, function (resp) {
                if (resp.success) {
                    window.location.reload();
                } else {
                    $btn.prop('disabled', false);
                }
            }, 'json');
        });

        // Stage change dropdown
        $(document).on('change', '#ccp-stage-change-select', function () {
            var newStage = $(this).val();
            var leadId = $('#ccp-agent-current-lead-id').val();
            if (!newStage || !leadId) return;

            var $sel = $(this);
            $sel.prop('disabled', true);

            $.ajax({
                url: admin_url + 'call_center_pro/change_stage',
                type: 'POST',
                dataType: 'json',
                data: { lead_id: leadId, new_stage: newStage },
                success: function (resp) {
                    $sel.prop('disabled', false);
                    if (resp && resp.success) {
                        alert_float('success', 'Stage updated to: ' + newStage);

                        // Update local data
                        if (ccpAgentLeads[currentIndex]) {
                            ccpAgentLeads[currentIndex].pipeline_stage = resp.stage;
                        }

                        // Update detail header badge
                        $('#ccp-agent-lead-stage').text(resp.stage)
                            .css('background', resp.color || getStageColor(resp.stage));

                        // Update list item badge
                        var $item = $('.ccp-agent-lead-item[data-index="' + currentIndex + '"]');
                        $item.find('.label').css('background', resp.color || getStageColor(resp.stage)).text(resp.stage);

                        // Re-render quick buttons for new stage
                        if (ccpAgentLeads[currentIndex]) {
                            renderQuickButtonsForLead(ccpAgentLeads[currentIndex]);
                        }
                    } else {
                        alert_float('danger', resp.error || 'Failed to update stage');
                        // Reset dropdown to previous value
                        if (ccpAgentLeads[currentIndex]) {
                            $sel.val(ccpAgentLeads[currentIndex].pipeline_stage);
                            if (typeof $.fn.selectpicker !== 'undefined') {
                                $sel.selectpicker('refresh');
                            }
                        }
                    }
                },
                error: function () {
                    $sel.prop('disabled', false);
                    alert_float('danger', 'Server error');
                }
            });
        });

        // Auto-select first lead
        if (typeof ccpAgentLeads !== 'undefined' && ccpAgentLeads.length > 0) {
            selectLead(0);
        }
    });

    // =========================================================
    //  Global: Select a lead from the callback panel
    //  Called by ccp_call_center_pro.js when a callback item is clicked
    // =========================================================
    window.ccpSelectCallbackLead = function (leadId, alsoCall) {
        leadId = parseInt(leadId);
        if (!leadId) return;

        // 1. Check if lead already exists in the sidebar list
        var foundIndex = -1;
        if (typeof ccpAgentLeads !== 'undefined') {
            for (var i = 0; i < ccpAgentLeads.length; i++) {
                if (parseInt(ccpAgentLeads[i].lead_id) === leadId) {
                    foundIndex = i;
                    break;
                }
            }
        }

        if (foundIndex >= 0) {
            // Lead is in the list — just select it
            selectLead(foundIndex);
            highlightCallbackItem(leadId);
            if (alsoCall) {
                setTimeout(function () { $('#ccp-agent-call-btn').trigger('click'); }, 300);
            }
        } else {
            // Lead is NOT in the sidebar — fetch from server, add to list, then select
            $.ajax({
                url: admin_url + 'call_center_pro/get_lead_data',
                type: 'GET',
                dataType: 'json',
                data: { lead_id: leadId },
                success: function (resp) {
                    if (resp && resp.success && resp.lead) {
                        var lead = resp.lead;
                        var newIndex = ccpAgentLeads.length;
                        ccpAgentLeads.push(lead);

                        // Add to sidebar list
                        $('#ccp-agent-lead-list').append(renderLeadItem(lead, newIndex));
                        $('#ccp-loaded-count').text(ccpAgentLeads.length);

                        // Select the newly added lead
                        selectLead(newIndex);
                        highlightCallbackItem(leadId);

                        if (alsoCall) {
                            setTimeout(function () { $('#ccp-agent-call-btn').trigger('click'); }, 300);
                        }
                    } else {
                        alert_float('warning', 'Could not load lead data.');
                    }
                },
                error: function () {
                    alert_float('danger', 'Server error loading lead data.');
                }
            });
        }
    };

    // Highlight the active callback item briefly
    function highlightCallbackItem(leadId) {
        $('.ccp-callback-select-lead').removeClass('ccp-callback-active');
        $('.ccp-callback-select-lead[data-lead-id="' + leadId + '"]')
            .addClass('ccp-callback-active');
    }

})(jQuery);
