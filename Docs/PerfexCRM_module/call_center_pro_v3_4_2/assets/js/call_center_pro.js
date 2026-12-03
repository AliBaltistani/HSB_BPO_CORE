"use strict";

/**
 * Call Center Pro — Main Module JS
 * Call log form handler + RDV modal handler (lead detail page).
 * Kanban is now handled by core Perfex JS (leads.js).
 */
(function($) {

    // =========================================================
    //  Log Call form handler (lead detail page)
    // =========================================================
    window.ccp_init_log_call = function() {
        $('#ccp-btn-log-call').on('click', function() {
            var btn = $(this);
            var leadId = $('#ccp_log_lead_id').val();
            var result = $('#ccp_call_result').val();
            var note   = $('textarea[name="ccp_agent_note"]').val();
            var date   = $('input[name="ccp_call_date"]').val();

            if (!result) {
                alert_float('warning', 'Please select a call result.');
                return;
            }

            btn.button('loading');

            $.ajax({
                url: admin_url + 'call_center_pro/log_call',
                type: 'POST',
                dataType: 'json',
                data: {
                    lead_id: leadId,
                    call_result: result,
                    agent_note: note,
                    call_date: date
                },
                success: function(resp) {
                    btn.button('reset');
                    if (resp && resp.success) {
                        alert_float('success', resp.message || 'Call logged.');
                        setTimeout(function() {
                            location.reload();
                        }, 1000);
                    } else {
                        alert_float('danger', resp.error || 'Failed to log call.');
                    }
                },
                error: function() {
                    btn.button('reset');
                    alert_float('danger', 'Server error.');
                }
            });
        });
    };

    // =========================================================
    //  RDV Modal handler (lead detail page)
    // =========================================================
    window.ccp_init_rdv = function() {

        // Save RDV from modal
        $('#ccp-btn-save-rdv').on('click', function() {
            var btn    = $(this);
            var leadId = $('#rdv_lead_id').val();
            var rdvDate = $('#rdv_date').val();
            var team   = $('#rdv_team').val();
            var iType  = $('#rdv_intervention_type').val();
            var notes  = $('#rdv_notes').val();

            // Validation: date, team, and intervention type are required
            if (!rdvDate) {
                alert_float('warning', 'Date and time is required.');
                return;
            }
            if (!team) {
                alert_float('warning', 'Team is required.');
                return;
            }
            if (!iType) {
                alert_float('warning', 'Intervention type is required.');
                return;
            }

            btn.button('loading');

            $.ajax({
                url: admin_url + 'call_center_pro/plan_rdv',
                type: 'POST',
                dataType: 'json',
                data: {
                    lead_id: leadId,
                    rdv_date: rdvDate,
                    team: team,
                    intervention_type: iType,
                    notes: notes
                },
                success: function(resp) {
                    btn.button('reset');
                    if (resp && resp.success) {
                        alert_float('success', resp.message || 'RDV scheduled.');
                        $('#ccp-rdv-modal').modal('hide');
                        setTimeout(function() {
                            location.reload();
                        }, 1000);
                    } else {
                        alert_float('danger', resp.error || 'Failed to schedule RDV.');
                    }
                },
                error: function() {
                    btn.button('reset');
                    alert_float('danger', 'Server error.');
                }
            });
        });

        // Delete RDV
        $(document).on('click', '.ccp-delete-rdv', function(e) {
            e.preventDefault();
            var id = $(this).data('id');
            if (!confirm('Are you sure you want to delete this RDV?')) {
                return;
            }

            $.ajax({
                url: admin_url + 'call_center_pro/delete_rdv',
                type: 'POST',
                dataType: 'json',
                data: { id: id },
                success: function(resp) {
                    if (resp && resp.success) {
                        alert_float('success', 'RDV deleted.');
                        $('#ccp-rdv-row-' + id).fadeOut(300, function() {
                            $(this).remove();
                        });
                    } else {
                        alert_float('danger', resp.error || 'Failed to delete.');
                    }
                },
                error: function() {
                    alert_float('danger', 'Server error.');
                }
            });
        });

        // Reset modal on close
        $('#ccp-rdv-modal').on('hidden.bs.modal', function() {
            $('#rdv_date').val('');
            $('#rdv_team').selectpicker('val', '');
            $('#rdv_intervention_type').selectpicker('val', '');
            $('#rdv_notes').val('');
        });
    };

    // =========================================================
    //  Global Callback Panel Auto-Refresh & Click-to-Call
    // =========================================================
    window.ccpRefreshCallbacks = function() {
        var btn = $('#ccp-refresh-callbacks-btn i');
        btn.addClass('fa-spin');
        
        $.get(admin_url + 'call_center_pro/callbacks_panel').done(function(resp) {
            btn.removeClass('fa-spin');
            resp = JSON.parse(resp);
            if (!resp.success) return;

            var container = $('#ccp-callback-body .panel-body');
            if (!container.length) return;
            
            var totalAll = resp.overdue.length + resp.today.length;
            var headerBadge = $('.ccp-callback-panel .panel-title > span:first .badge');
            if (totalAll > 0) {
                if (headerBadge.length) {
                    headerBadge.text(totalAll);
                } else {
                    $('.ccp-callback-panel .panel-title > span:first').append(' <span class="badge badge-warning" style="background:#d97706;color:#fff;margin-left:5px;">' + totalAll + '</span>');
                }
                // Auto-expand if collapsed
                var $body = $('#ccp-callback-body');
                if ($body.is(':hidden')) {
                    $body.slideDown();
                    $('.ccp-callback-panel .panel-heading .fa-chevron-down').removeClass('fa-chevron-down').addClass('fa-chevron-up');
                }
            } else {
                headerBadge.remove();
            }

            container.empty();

            if (totalAll === 0) {
                container.append('<div class="text-center text-muted" style="padding:20px;"><i class="fa fa-check-circle fa-2x text-success"></i><p class="mtop10">' + _l('ccp_no_callbacks') + '</p></div>');
                return;
            }

            function buildItem(cb, color, isOverdue) {
                var html = '<div class="list-group-item ccp-callback-item ccp-callback-select-lead" style="' + (isOverdue ? 'background:#fff5f5;' : '') + 'border-left:3px solid ' + color + ';cursor:pointer;" data-lead-id="' + cb.lead_id + '" data-phone="' + (cb.phonenumber || '') + '">';
                html += '<div class="tw-flex tw-justify-between tw-items-center"><div class="tw-min-w-0 tw-flex-1">';
                html += '<span class="tw-font-semibold" style="color:#1a56db;">' + ((cb.first_name || '') + ' ' + (cb.last_name || '')).trim() + '</span><br>';
                html += '<small class="text-muted"><i class="fa fa-phone"></i> ' + (cb.phonenumber || '') + ' &nbsp;|&nbsp; <i class="fa fa-user"></i> ' + (cb.agent_name || '') + '</small>';
                if (isOverdue) {
                    html += '<br><small class="text-danger"><i class="fa fa-calendar"></i> ' + cb.next_call_date + ' <span class="label label-danger" style="font-size:9px;margin-left:4px;">Overdue</span></small>';
                }
                html += '</div><div class="tw-flex-shrink-0 tw-ml-2">';
                html += '<button type="button" class="btn btn-success btn-sm ccp-callback-call-btn" data-phone="' + (cb.phonenumber || '') + '" data-lead-id="' + cb.lead_id + '"><i class="fa fa-phone"></i> Call</button>';
                html += '</div></div></div>';
                return html;
            }

            if (resp.overdue.length > 0) {
                var ovHtml = '<div class="ccp-callback-section"><div class="ccp-callback-section-header" style="background:#fef2f2;padding:8px 15px;border-bottom:1px solid #fecaca;"><strong class="text-danger"><i class="fa fa-exclamation-triangle"></i> ' + _l('ccp_overdue_callbacks') + ' <span class="badge" style="background:#dc2626;color:#fff;">' + resp.overdue.length + '</span></strong></div><div class="list-group" style="margin-bottom:0;">';
                resp.overdue.forEach(function(cb) { ovHtml += buildItem(cb, '#dc2626', true); });
                ovHtml += '</div></div>';
                container.append(ovHtml);
            }

            if (resp.today.length > 0) {
                var tdHtml = '<div class="ccp-callback-section"><div class="ccp-callback-section-header" style="background:#eff6ff;padding:8px 15px;border-bottom:1px solid #bfdbfe;"><strong class="text-primary"><i class="fa fa-clock-o"></i> ' + _l('ccp_todays_callbacks') + ' <span class="badge" style="background:#2563eb;color:#fff;">' + resp.today.length + '</span></strong></div><div class="list-group" style="margin-bottom:0;">';
                resp.today.forEach(function(cb) { tdHtml += buildItem(cb, '#2563eb', false); });
                tdHtml += '</div></div>';
                container.append(tdHtml);
            }
        });
    };

    // Auto refresh callbacks every minute
    $(function() {
        if ($('.ccp-callback-panel').length > 0) {
            setInterval(window.ccpRefreshCallbacks, 60000);
        }

        // Click on callback item → select lead in right panel (agent view) or navigate (other pages)
        $(document).on('click', '.ccp-callback-select-lead', function(e) {
            // Don't trigger if the Call Now button was clicked
            if ($(e.target).closest('.ccp-callback-call-btn').length) return;

            var leadId = $(this).data('lead-id');
            if (!leadId) return;

            // If we're in the agent view (ccpSelectCallbackLead is available), select in right panel
            if (typeof window.ccpSelectCallbackLead === 'function') {
                window.ccpSelectCallbackLead(leadId);
            } else {
                // Fallback: navigate to lead detail page
                window.location.href = admin_url + 'call_center_pro/lead/' + leadId;
            }
        });

        // Call Now button in callback panel
        $(document).on('click', '.ccp-callback-call-btn', function(e) {
            e.stopPropagation();
            var leadId = $(this).data('lead-id');

            // If in agent view, select the lead first then trigger call
            if (typeof window.ccpSelectCallbackLead === 'function') {
                window.ccpSelectCallbackLead(leadId, true); // true = also trigger call
            } else {
                window.location.href = admin_url + 'call_center_pro/lead/' + leadId + '?call=1';
            }
        });
    });

    // =========================================================
    //  Campaign Filter & Bulk Actions (Pipeline / Leads Table)
    // =========================================================
    $(function() {
        // Campaign filter change listener -> refresh datatable
        $('#ccp-campaign-filter').on('change', function() {
            var val = $(this).val();
            if ($.fn.DataTable.isDataTable('.table-ccp-leads')) {
                $('.table-ccp-leads').DataTable().ajax.url(
                    admin_url + 'call_center_pro/table' + (val ? '?campaign_id=' + val : '')
                ).load();
            }
        });

        // Add filter parameter to DataTable init
        var ccp_table = $('.table-ccp-leads');
        if (ccp_table.length > 0) {
            ccp_table.on('preXhr.dt', function (e, settings, data) {
                var c_id = $('#ccp-campaign-filter').val();
                if (c_id) {
                    data.campaign_id = c_id;
                }
            });
        }

        // Bulk Actions Logic
        var bulkBar = $('#ccp-bulk-bar');
        if (bulkBar.length > 0) {
            // Select all
            $(document).on('change', '#mass_select_all', function() {
                var checked = $(this).prop('checked');
                $('.table-ccp-leads tbody input[type="checkbox"]').prop('checked', checked);
                updateBulkCount();
            });

            // Individual checkbox
            $(document).on('change', '.table-ccp-leads tbody input[type="checkbox"]', function() {
                updateBulkCount();
            });

            function updateBulkCount() {
                var count = $('.table-ccp-leads tbody input[type="checkbox"]:checked').length;
                $('#ccp-bulk-count').text(count);
                if (count > 0) {
                    bulkBar.slideDown(200);
                } else {
                    bulkBar.slideUp(200);
                }
            }

            // Action dropdown change -> populate value dropdown
            $('#ccp-bulk-action').on('change', function() {
                var action = $(this).val();
                var valSelect = $('#ccp-bulk-value');
                valSelect.empty();

                if (!action || typeof ccpBulkData === 'undefined') return;

                var dataMap = {
                    'assign_agent': { data: ccpBulkData.staff, idVal: 'staffid', textVal: ['firstname', 'lastname'] },
                    'move_stage': { data: ccpBulkData.stages, isFlat: true },
                    'assign_campaign': { data: ccpBulkData.campaigns, idVal: 'id', textVal: ['name'] }
                };

                var items = dataMap[action];
                if (!items) return;

                if (items.isFlat) {
                    $.each(items.data, function(i, v) {
                        valSelect.append('<option value="' + v + '">' + v + '</option>');
                    });
                } else {
                    $.each(items.data, function(i, obj) {
                        var text = items.textVal.length == 2 ? obj[items.textVal[0]] + ' ' + obj[items.textVal[1]] : obj[items.textVal[0]];
                        valSelect.append('<option value="' + obj[items.idVal] + '">' + text + '</option>');
                    });
                }
            });

            // Apply Bulk Action
            $('#ccp-bulk-apply').on('click', function() {
                var action = $('#ccp-bulk-action').val();
                var value = $('#ccp-bulk-value').val();
                var ids = [];

                $('.table-ccp-leads tbody input[type="checkbox"]:checked').each(function() {
                    ids.push($(this).val());
                });

                if (!action || ids.length === 0) return;

                $.post(admin_url + 'call_center_pro/bulk_action', {
                    action: action,
                    value: value,
                    lead_ids: ids
                }).done(function(resp) {
                    resp = JSON.parse(resp);
                    if (resp.success) {
                        alert_float('success', resp.message);
                        $('.table-ccp-leads').DataTable().ajax.reload();
                        $('#mass_select_all').prop('checked', false);
                        updateBulkCount();
                    } else {
                        alert_float('warning', resp.error);
                    }
                });
            });
        }
    });

})(jQuery);
