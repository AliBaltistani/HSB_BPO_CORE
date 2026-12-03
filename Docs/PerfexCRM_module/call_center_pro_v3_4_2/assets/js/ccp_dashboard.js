"use strict";

(function () {
    var currentPeriod = 'today';
    var currentServiceType = (typeof ccp_dashboard_config !== 'undefined' && ccp_dashboard_config.service_type)
        ? ccp_dashboard_config.service_type
        : 'Energy';
    var currentInsuranceType = '';
    var agentTable = null;
    var refreshInterval = null;

    $(function () {
        loadKpiCards(currentPeriod);
        initAgentTable();
        bindPeriodButtons();
        bindRefreshButton();
        bindCustomFilters();
        bindServiceTypeFilter();
        startAutoRefresh();
    });

    /**
     * Load KPI cards via AJAX GET — includes service_type
     */
    function loadKpiCards(period) {
        var url = ccp_dashboard_config.get_stats_url + '?period=' + period;
        
        url += '&staff_id=' + $('input[name="ccp_staff_id"]').val();
        url += '&service_type=' + encodeURIComponent(currentServiceType);
        url += '&insurance_type=' + encodeURIComponent(currentInsuranceType);
        url += '&campaign_id=' + encodeURIComponent($('#ccp_campaign_filter').val() || '');
        
        if (period === 'custom') {
            url += '&from_date=' + encodeURIComponent($('[name="ccp_from_date_hidden"]').val());
            url += '&to_date=' + encodeURIComponent($('[name="ccp_to_date_hidden"]').val());
        }

        $.ajax({
            url: url,
            type: 'GET',
            dataType: 'json',
            data: {},
            success: function (response) {
                if (response.success && response.data) {
                    var d = response.data;
                    animateValue('#kpi-total-calls', d.total_calls);
                    animateValue('#kpi-total-contacts', d.total_contacts);
                    animateValue('#kpi-total-interested', d.total_interested);
                    animateValue('#kpi-total-rdv', d.total_rdv);
                    $('#kpi-conversion-rate').text(d.conversion_rate + '%');

                    // Show signed card for Insurance, INPI, Accounting
                    if (['Insurance', 'INPI', 'Accounting'].indexOf(currentServiceType) !== -1) {
                        $('#kpi-signed-card').show();
                        animateValue('#kpi-total-signed', d.total_signed || 0);
                    } else {
                        $('#kpi-signed-card').hide();
                    }
                }
                updateTimestamp();
            }
        });
    }

    /**
     * Simple fade animation for updating KPI values
     */
    function animateValue(selector, value) {
        var $el = $(selector);
        $el.fadeOut(150, function () {
            $el.text(value).fadeIn(150);
        });
    }

    /**
     * Initialize the agent stats DataTable using Perfex initDataTable()
     */
    function initAgentTable() {
        initDataTable(
            '.table-ccp-agent-stats',
            ccp_dashboard_config.get_table_url,
            [],     // non-sortable columns
            [],     // hidden columns
            fnServerParams,
            [1, 'desc']  // default sort by Calls desc
        );

        agentTable = $('body').find('.table-ccp-agent-stats');
    }

    /**
     * Perfex initDataTable expects fnServerParams to be an object of selectors
     */
    var fnServerParams = {
        "period": "[name='ccp_period']",
        "from_date": "[name='ccp_from_date_hidden']",
        "to_date": "[name='ccp_to_date_hidden']",
        "service_type": "[name='ccp_service_type_hidden']",
        "insurance_type": "[name='ccp_insurance_type_hidden']",
        "campaign_id": "[name='ccp_campaign_id_hidden']"
    };
    if (typeof ccp_dashboard_config !== 'undefined' && ccp_dashboard_config.is_admin) {
        fnServerParams["staff_id"] = "input[name='ccp_staff_id']";
    }

    /**
     * Bind custom filters (Date Range & Staff Select)
     */
    function bindCustomFilters() {
        // When date inputs change
        $('#ccp_from_date, #ccp_to_date').on('change', function () {
            var from = $('#ccp_from_date').val();
            var to = $('#ccp_to_date').val();
            
            $('[name="ccp_from_date_hidden"]').val(from);
            $('[name="ccp_to_date_hidden"]').val(to);

            if (currentPeriod === 'custom') {
                loadKpiCards(currentPeriod);
                reloadAgentTable();
            }
        });

        // When staff filter changes
        $('#ccp_staff_filter').on('change', function () {
            var selectedId = $(this).val();
            $('input[name="ccp_staff_id"]').val(selectedId);
            
            loadKpiCards(currentPeriod);
            reloadAgentTable();
        });

        // Campaign filter
        $('#ccp_campaign_filter').on('change', function () {
            $('[name="ccp_campaign_id_hidden"]').val($(this).val());
            loadKpiCards(currentPeriod);
            reloadAgentTable();
        });
    }

    /**
     * Bind service type filter
     */
    function bindServiceTypeFilter() {
        $('#ccp_service_type_filter').on('change', function () {
            currentServiceType = $(this).val();
            $('[name="ccp_service_type_hidden"]').val(currentServiceType);

            // Show/hide insurance type sub-filter
            if (currentServiceType === 'Insurance') {
                $('#ccp-insurance-type-wrap').show();
            } else {
                $('#ccp-insurance-type-wrap').hide();
                currentInsuranceType = '';
                $('[name="ccp_insurance_type_hidden"]').val('');
                $('#ccp_insurance_type_filter').val('').selectpicker('refresh');
            }

            loadKpiCards(currentPeriod);
            reloadAgentTable();
        });

        // Insurance type sub-filter
        $('#ccp_insurance_type_filter').on('change', function () {
            currentInsuranceType = $(this).val();
            $('[name="ccp_insurance_type_hidden"]').val(currentInsuranceType);
            loadKpiCards(currentPeriod);
            reloadAgentTable();
        });
    }

    /**
     * Bind period selector buttons
     */
    function bindPeriodButtons() {
        $(document).on('click', '.ccp-period-btn', function (e) {
            e.preventDefault();
            var $btn = $(this);

            // Update active state
            $('.ccp-period-btn').removeClass('btn-primary active').addClass('btn-default');
            $btn.addClass('btn-primary active').removeClass('btn-default');

            currentPeriod = $btn.data('period');
            $('[name="ccp_period"]').val(currentPeriod);

            // Toggle custom date pickers
            if (currentPeriod === 'custom') {
                $('#ccp-custom-date-filters').slideDown();
            } else {
                $('#ccp-custom-date-filters').slideUp();
                $('[name="ccp_from_date_hidden"]').val('');
                $('[name="ccp_to_date_hidden"]').val('');
                $('#ccp_from_date, #ccp_to_date').val('');
            }

            // Reload KPI cards and DataTable
            loadKpiCards(currentPeriod);
            reloadAgentTable();
        });
    }

    /**
     * Bind refresh button
     */
    function bindRefreshButton() {
        $('#ccp-refresh-btn').on('click', function () {
            var $icon = $(this).find('i');
            $icon.addClass('fa-spin');
            loadKpiCards(currentPeriod);
            reloadAgentTable();
            setTimeout(function () { $icon.removeClass('fa-spin'); }, 1000);
        });
    }

    /**
     * Reload the agent stats DataTable
     */
    function reloadAgentTable() {
        if (agentTable && agentTable.length && $.fn.DataTable.isDataTable(agentTable)) {
            agentTable.DataTable().ajax.reload(null, false);
        }
    }

    /**
     * Update the "Last updated" timestamp
     */
    function updateTimestamp() {
        var now = new Date();
        var hh = String(now.getHours()).padStart(2, '0');
        var mm = String(now.getMinutes()).padStart(2, '0');
        var ss = String(now.getSeconds()).padStart(2, '0');
        $('#ccp-last-updated').text(
            (app.lang.ccp_last_updated || 'Last updated') + ': ' + hh + ':' + mm + ':' + ss
        );
    }

    /**
     * Auto-refresh every 60 seconds
     */
    function startAutoRefresh() {
        if (refreshInterval) {
            clearInterval(refreshInterval);
        }
        refreshInterval = setInterval(function () {
            loadKpiCards(currentPeriod);
            reloadAgentTable();
            if (typeof window.ccpRefreshCallbacks === 'function') {
                window.ccpRefreshCallbacks();
            }
        }, 60000);
    }

    // Initial load calls
    $(function() {
        if (typeof window.ccpRefreshCallbacks === 'function') {
            window.ccpRefreshCallbacks();
        }
    });

})();
