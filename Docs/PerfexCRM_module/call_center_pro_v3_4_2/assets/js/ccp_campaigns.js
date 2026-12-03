/**
 * Call Center Pro - Campaigns Management JS
 */

$(function () {
    "use strict";

    // Init DataTable
    var campaignsTable = initDataTable('#ccp-campaigns-table', window.location.href, [4], [4]);

    // Add Campaign button click
    $('#ccp-add-campaign-btn').on('click', function () {
        $('#ccp-campaign-id').val('');
        $('#ccp-campaign-name').val('');
        $('#ccp-campaign-desc').val('');
        $('#ccp-campaign-svc').val('').selectpicker('refresh');
        $('#ccp-campaign-modal-title').text(_l('ccp_add_campaign'));
    });

    // Save Campaign (Create / Update)
    $('#ccp-save-campaign').on('click', function () {
        var id = $('#ccp-campaign-id').val();
        var data = {
            id: id,
            name: $('#ccp-campaign-name').val(),
            description: $('#ccp-campaign-desc').val(),
            service_type: $('#ccp-campaign-svc').val() || '',
        };
        data[ccpCampaignsConfig.csrf_name] = ccpCampaignsConfig.csrf_hash;

        var url = id === '' ? ccpCampaignsConfig.create_url : ccpCampaignsConfig.update_url;

        $.post(url, data).done(function (response) {
            response = JSON.parse(response);
            if (response.success === true) {
                alert_float('success', response.message);
                $('#ccp-campaign-modal').modal('hide');
                window.location.reload(); // Reload to reflect changes in datatable/dom
            } else {
                alert_float('warning', response.error);
            }
        });
    });

    // Edit Campaign
    $('.ccp-edit-campaign').on('click', function () {
        var id = $(this).data('id');
        var name = $(this).data('name');
        var desc = $(this).data('description');
        var svc = $(this).data('service-type') || '';

        $('#ccp-campaign-id').val(id);
        $('#ccp-campaign-name').val(name);
        $('#ccp-campaign-desc').val(desc);
        $('#ccp-campaign-svc').val(svc).selectpicker('refresh');
        $('#ccp-campaign-modal-title').text(_l('ccp_edit_campaign'));
        $('#ccp-campaign-modal').modal('show');
    });

    // Delete Campaign
    $('.ccp-delete-campaign').on('click', function () {
        var id = $(this).data('id');
        if (confirm(_l('ccp_campaign_delete_confirm'))) {
            var data = { id: id };
            data[ccpCampaignsConfig.csrf_name] = ccpCampaignsConfig.csrf_hash;
            $.post(ccpCampaignsConfig.delete_url, data).done(function (response) {
                response = JSON.parse(response);
                if (response.success === true) {
                    alert_float('success', response.message);
                    window.location.reload();
                } else {
                    alert_float('warning', response.message);
                }
            });
        }
    });

    // Open Agent Assignment Modal
    $('.ccp-manage-agents').on('click', function () {
        var id = $(this).data('id');
        var name = $(this).data('name');

        $('#ccp-agents-campaign-id').val(id);
        $('#ccp-agents-campaign-name').text(name);

        // Fetch current agents
        $.get(ccpCampaignsConfig.get_agents_url, { campaign_id: id }).done(function(response) {
            response = JSON.parse(response);
            if (response.success) {
                var selectedIds = response.agents.map(function(a) { return parseInt(a.staff_id); });
                $('#ccp-agents-select').selectpicker('val', selectedIds);
                $('#ccp-agents-modal').modal('show');
            }
        });
    });

    // Save Agent Assignments
    $('#ccp-save-agents').on('click', function () {
        var id = $('#ccp-agents-campaign-id').val();
        var staffIds = $('#ccp-agents-select').val();
        
        var data = {
            campaign_id: id,
            staff_ids: staffIds
        };
        data[ccpCampaignsConfig.csrf_name] = ccpCampaignsConfig.csrf_hash;

        $.post(ccpCampaignsConfig.save_agents_url, data).done(function(response) {
            response = JSON.parse(response);
            if (response.success) {
                alert_float('success', _l('ccp_campaign_updated'));
                $('#ccp-agents-modal').modal('hide');
                loadAllCampaignAgents(id); // Reload specific badge column
            }
        });
    });

    // Load agents for all rows on init
    function loadAllCampaignAgents(specificId = null) {
        $('.ccp-campaign-agent-badges').each(function() {
            var container = $(this);
            var id = container.attr('id').replace('ccp-agents-', '');
            
            if (specificId !== null && parseInt(id) !== parseInt(specificId)) return;

            $.get(ccpCampaignsConfig.get_agents_url, { campaign_id: id }).done(function(response) {
                response = JSON.parse(response);
                if (response.success) {
                    container.empty();
                    if (response.agents.length === 0) {
                        container.html('<span class="text-muted">—</span>');
                    } else {
                        response.agents.forEach(function(a) {
                            container.append('<span class="label label-default mright5">' + a.firstname + ' ' + a.lastname + '</span>');
                        });
                    }
                }
            });
        });
    }

    loadAllCampaignAgents();
});
