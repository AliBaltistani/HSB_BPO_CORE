"use strict";

/**
 * Call Center Pro — Softphone Widget
 *
 * Simplified call lifecycle:
 *   IDLE → CONNECTING (originate sent) → CONNECTED (AMI accepted, call active)
 *        → ENDED (hangup + CDR fetched)
 *
 * Originate with Async=yes returns "queued" which means AMI accepted it.
 * We immediately show CONNECTED and start a timer + polling.
 * Polling detects when the call ends (only after a grace period).
 * Hangup sends AMI Hangup command to terminate the PBX call.
 */
var CcpSoftphone = (function ($) {

    var STATE = {
        IDLE: 'idle',
        CONNECTING: 'connecting',
        CONNECTED: 'connected',
        ENDED: 'ended',
        ERROR: 'error'
    };

    var _state = STATE.IDLE;
    var _extension = '';
    var _destNumber = '';
    var _calleeName = '';
    var _callStarted = null;
    var _callStartedDbTime = null;
    var _leadId = null;
    var _channel = '';
    var _pollTimer = null;
    var _timerInterval = null;
    var _callSeconds = 0;
    var _inactivePolls = 0; // count consecutive "not active" polls
    var _displayNumber = '';

    var $widget, $connecting, $connected, $ended, $error;

    // ── Init ────────────────────────────────────────────────────────────
    function init() {
        $widget = $('#ccp-softphone');
        $connecting = $('#ccp-sp-connecting');
        $connected = $('#ccp-sp-connected');
        $ended = $('#ccp-sp-ended');
        $error = $('#ccp-sp-error');

        try {
            if ($.fn.draggable) {
                $widget.draggable({ handle: '.ccp-sp-drag-handle', containment: 'window' });
            }
        } catch (e) { /* jQuery UI compat */ }

        $('#ccp-sp-btn-cancel').on('click', function () { hangup(); });
        $('#ccp-sp-btn-hangup').on('click', function () { hangup(); });
        $('#ccp-sp-btn-close').on('click', function () { hide(); });
        $('#ccp-sp-btn-close-error').on('click', function () { hide(); });
    }

    // ── Dial ─────────────────────────────────────────────────────────────
    function dial(number, name, extension, leadId) {
        if (_state !== STATE.IDLE) {
            alert_float('warning', 'A call is already in progress.');
            return;
        }

        if (!number || number.trim() === '') {
            alert_float('warning', 'No phone number provided.');
            return;
        }
        if (!extension || extension.trim() === '') {
            alert_float('warning', 'Extension is required.');
            return;
        }

        var isMasked = number && (number.indexOf('•') !== -1 || (number.length < 5 && leadId));
        _destNumber = isMasked ? '' : number.replace(/[^0-9+]/g, '');
        _displayNumber = isMasked ? (number.indexOf('•') !== -1 ? number : '•••••••••• (Protected)') : _destNumber;
        _calleeName = name || '';
        _extension = extension.trim();
        _callStarted = new Date();
        _leadId = leadId || null;
        _channel = '';
        _callSeconds = 0;
        _inactivePolls = 0;

        setState(STATE.CONNECTING);
        showCallee(_calleeName, _displayNumber);

        $.ajax({
            url: admin_url + 'call_center_pro/dial',
            type: 'POST',
            dataType: 'json',
            data: {
                extension: _extension,
                number: _destNumber,
                name: _calleeName,
                lead_id: _leadId
            },
            success: function (resp) {
                // Log FULL raw AMI response to console for debugging
                console.log('=== CCP AMI DIAL RESPONSE ===');
                console.log('AMI Command:', resp ? resp.ami_command : 'N/A');
                console.log('AMI Connection:', resp ? resp.ami_connection : 'N/A');
                console.log('AMI Response:', resp ? resp.ami_response : 'N/A');
                console.log('AMI Raw Output:', resp ? resp.ami_raw_output : 'N/A');
                console.log('Full Response:', resp);
                console.log('=============================');

                if (resp && resp.success) {
                    _callStartedDbTime = resp.db_time || null;
                    _channel = resp.channel || '';

                    // AMI accepted the originate → call is now being placed.
                    setState(STATE.CONNECTED);
                    showCallee(_calleeName, _displayNumber);
                    startTimer();
                    startPolling();
                } else {
                    showError(resp ? resp.error : 'Unknown error from PBX');
                }
            },
            error: function () {
                showError('Server error — could not reach PBX.');
            }
        });
    }

    // ── Live Call Polling ────────────────────────────────────────────────
    // Polls AMI call_status every 4s to detect when the call ends.
    // Ignores the first 10 seconds (grace period for call setup).
    // After grace period, requires 2 consecutive "inactive" polls before ending.
    function startPolling() {
        stopPolling();
        _inactivePolls = 0;

        _pollTimer = setInterval(function () {
            if (_state !== STATE.CONNECTED) {
                stopPolling();
                return;
            }

            // Grace period: don't check for hangup in the first 10 seconds
            if (_callSeconds < 10) return;

            $.ajax({
                url: admin_url + 'call_center_pro/call_status',
                type: 'POST',
                dataType: 'json',
                data: { extension: _extension },
                success: function (resp) {
                    if (!resp) return;

                    if (resp.active) {
                        _inactivePolls = 0; // reset counter
                        if (resp.state) {
                            var stateText = resp.state === 'Up' ? 'In call' : resp.state;
                            $('#ccp-sp-connected-status').text(stateText);
                        }
                    } else {
                        // Call not active — count consecutive inactive polls
                        _inactivePolls++;
                        if (_inactivePolls >= 2) {
                            // 2 consecutive polls show no active call → call ended
                            endCall();
                        }
                    }
                },
                error: function () { /* silent — retry on next poll */ }
            });
        }, 4000);
    }

    function stopPolling() {
        if (_pollTimer) {
            clearInterval(_pollTimer);
            _pollTimer = null;
        }
    }

    // ── Call Timer ──────────────────────────────────────────────────────
    function startTimer() {
        stopTimer();
        _callSeconds = 0;
        $('#ccp-sp-timer').text('00:00');
        _timerInterval = setInterval(function () {
            _callSeconds++;
            $('#ccp-sp-timer').text(formatSeconds(_callSeconds));
        }, 1000);
    }

    function stopTimer() {
        if (_timerInterval) {
            clearInterval(_timerInterval);
            _timerInterval = null;
        }
    }

    // ── State Management ────────────────────────────────────────────────
    function setState(newState) {
        _state = newState;

        $connecting.hide();
        $connected.hide();
        $ended.hide();
        $error.hide();

        switch (newState) {
            case STATE.CONNECTING:
                $widget.show();
                $connecting.show();
                break;
            case STATE.CONNECTED:
                $widget.show();
                $connected.show();
                break;
            case STATE.ENDED:
                $widget.show();
                $ended.show();
                break;
            case STATE.ERROR:
                $widget.show();
                $error.show();
                break;
            case STATE.IDLE:
                $widget.hide();
                break;
        }
    }

    function showCallee(name, number) {
        $('#ccp-sp-callee-name, #ccp-sp-connected-name, #ccp-sp-ended-name').text(name || '');
        $('#ccp-sp-callee-number, #ccp-sp-connected-number, #ccp-sp-ended-number').text(number || '');
    }

    function showError(msg) {
        setState(STATE.ERROR);
        $('#ccp-sp-error-msg').text(msg || 'Unknown error');
    }

    // ── Hangup → send AMI Hangup → fetch CDR ───────────────────────────
    function hangup() {
        stopPolling();
        stopTimer();

        if (_state === STATE.CONNECTING || _state === STATE.CONNECTED) {
            setState(STATE.ENDED);
            showCallee(_calleeName, _displayNumber || _destNumber);
            $('#ccp-sp-ended-status').html('<i class="fa fa-spinner fa-spin"></i> Disconnecting...');

            // Send AMI Hangup to terminate the PBX call
            $.ajax({
                url: admin_url + 'call_center_pro/hangup',
                type: 'POST',
                dataType: 'json',
                data: {
                    channel: _channel,
                    extension: _extension
                },
                complete: function () {
                    // Fetch CDR regardless of hangup result
                    fetchCDR();
                }
            });
        } else {
            endCall();
        }
    }

    // Called when PBX reports call ended (detected via polling)
    function endCall() {
        stopPolling();
        stopTimer();
        if (_state === STATE.ENDED) return; // already ended
        setState(STATE.ENDED);
        showCallee(_calleeName, _displayNumber || _destNumber);
        fetchCDR();
    }

    function hide() {
        stopPolling();
        stopTimer();
        setState(STATE.IDLE);
        _extension = '';
        _destNumber = '';
        _calleeName = '';
        _callStarted = null;
        _callStartedDbTime = null;
        _leadId = null;
        _channel = '';
        _callSeconds = 0;
        _inactivePolls = 0;
    }

    // ── CDR Fetch ───────────────────────────────────────────────────────
    function fetchCDR() {
        var since = _callStartedDbTime || '';

        $('#ccp-sp-ended-status').html('<i class="fa fa-spinner fa-spin"></i> Fetching call record...');

        $.ajax({
            url: admin_url + 'call_center_pro/get_call_cdr',
            type: 'POST',
            dataType: 'json',
            data: {
                dest_number: _destNumber,
                since: since
            },
            success: function (resp) {
                if (resp && resp.found) {
                    displayCDR(resp);
                    var effectiveLeadId = _leadId || resp.lead_id;
                    if (effectiveLeadId) {
                        autoLogCall(effectiveLeadId, resp);
                    }
                } else {
                    $('#ccp-sp-cdr-disp').text('Pending...');
                    $('#ccp-sp-ended-status').html('<i class="fa fa-clock-o"></i> CDR not yet available. Retrying...');
                    setTimeout(function () { retryCDR(since); }, 5000);
                }
            },
            error: function () {
                $('#ccp-sp-cdr-disp').text('Unavailable');
                $('#ccp-sp-ended-status').html('<i class="fa fa-info-circle"></i> CDR lookup failed');
            }
        });
    }

    function retryCDR(since) {
        $.ajax({
            url: admin_url + 'call_center_pro/get_call_cdr',
            type: 'POST',
            dataType: 'json',
            data: { dest_number: _destNumber, since: since },
            success: function (resp) {
                if (resp && resp.found) {
                    displayCDR(resp);
                    var effectiveLeadId = _leadId || resp.lead_id;
                    if (effectiveLeadId) {
                        autoLogCall(effectiveLeadId, resp);
                    }
                } else {
                    $('#ccp-sp-cdr-disp').text('Not found');
                    $('#ccp-sp-ended-status').html('<i class="fa fa-info-circle"></i> CDR will be synced automatically');
                }
            }
        });
    }

    function displayCDR(cdr) {
        var dispClass = 'ccp-sp-disp-' + (cdr.disposition || 'unknown').toLowerCase().replace(/\s+/g, '-');
        $('#ccp-sp-cdr-disp').text(cdr.disposition || '—').addClass(dispClass);
        $('#ccp-sp-cdr-duration').text(formatSeconds(cdr.duration || 0));
        $('#ccp-sp-cdr-billsec').text(formatSeconds(cdr.billsec || 0));
        $('#ccp-sp-ended-status').html('<i class="fa fa-check-circle"></i> Call recorded');

        if (cdr.lead_name) {
            $('#ccp-sp-ended-name').text(cdr.lead_name);
        }
    }

    function autoLogCall(leadId, cdr) {
        var resultMap = {
            'ANSWERED': 'Callback',
            'NO ANSWER': 'No Answer',
            'BUSY': 'No Answer',
            'FAILED': 'No Answer',
            'CONGESTION': 'No Answer'
        };
        var callResult = resultMap[(cdr.disposition || '').toUpperCase()] || 'No Answer';

        $.ajax({
            url: admin_url + 'call_center_pro/log_call',
            type: 'POST',
            dataType: 'json',
            data: {
                lead_id: leadId,
                call_result: callResult,
                agent_note: 'Duration: ' + formatSeconds(cdr.billsec || 0) + '. Disposition: ' + (cdr.disposition || 'Unknown'),
                call_date: cdr.calldate || '',
                is_auto_cdr: 'true'
            },
            success: function (resp) {
                if (resp && resp.success) {
                    $('#ccp-sp-ended-status').html('<i class="fa fa-check-circle" style="color:#2ecc71;"></i> Call logged to CRM');
                }
                refreshDataTables();
            }
        });
    }

    // ── Helpers ──────────────────────────────────────────────────────────
    function pad2(n) { return n < 10 ? '0' + n : '' + n; }

    function formatSeconds(s) {
        var h = Math.floor(s / 3600);
        var m = Math.floor((s % 3600) / 60);
        var sec = s % 60;
        return h > 0 ? pad2(h) + ':' + pad2(m) + ':' + pad2(sec) : pad2(m) + ':' + pad2(sec);
    }

    function refreshDataTables() {
        try {
            if (typeof table_lead_manager !== 'undefined') {
                table_lead_manager.DataTable().ajax.reload(null, false);
            }
            $('.dataTable').each(function () {
                var dt = $(this).DataTable();
                if (dt && dt.ajax) { dt.ajax.reload(null, false); }
            });
        } catch (e) { /* silent */ }
    }

    // ── Public API ──────────────────────────────────────────────────────
    $(document).ready(function () { init(); });

    return {
        dial: dial,
        hangup: hangup,
        hide: hide,
        isActive: function () { return _state !== STATE.IDLE; },
        getState: function () { return _state; },
        STATE: STATE
    };

})(jQuery);
