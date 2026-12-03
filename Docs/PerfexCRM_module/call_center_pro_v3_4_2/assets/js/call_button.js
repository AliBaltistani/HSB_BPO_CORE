"use strict";

/**
 * Call Center Pro — Click-to-Call & Privacy Masking JS
 * Injected via app_admin_footer on leads, clients, and module pages.
 * Extension is read from window.ccp_config (set by PHP from DB).
 * Applies phone masking and server-side dial lookup when hide_phone_numbers is enabled.
 */
(function ($) {

    // =========================================================
    //  0. Phone Masking Helpers
    // =========================================================
    function ccpMaskPhone(phone) {
        if (!phone) return '';
        var trimmed = String(phone).trim();
        if (trimmed.indexOf('•') !== -1) return trimmed;
        var len = trimmed.length;
        if (len <= 4) return '••••••••';
        var bullets = '';
        var count = Math.max(4, len - 4);
        for (var i = 0; i < count; i++) {
            bullets += '•';
        }
        return trimmed.substr(0, 2) + bullets + trimmed.substr(-2);
    }

    function shouldHidePhoneNumbers() {
        var config = window.ccp_config || {};
        return !!config.hide_phone_numbers;
    }

    // =========================================================
    //  1. Get extension from DB-backed config
    // =========================================================
    function getExtension() {
        var config = window.ccp_config || {};
        if (config.extension && config.extension.trim() !== '') {
            return config.extension.trim();
        }
        return null;
    }

    // =========================================================
    //  2. Call button creation
    // =========================================================
    function createCallButton(number, name, leadId) {
        var btn = $('<button class="btn btn-xs btn-success ccp-call-btn" type="button" style="margin-left: 6px; padding: 1px 6px; font-size: 11px; vertical-align: middle;">' +
            '<i class="fa fa-phone"></i> Call</button>');

        if (leadId) {
            btn.attr('data-lead-id', leadId);
        }

        btn.on('click', function (e) {
            e.preventDefault();
            e.stopPropagation();
            initiateCall(number, name || '', btn, leadId);
        });

        return btn;
    }

    // =========================================================
    //  3. Initiate call via Softphone Widget
    // =========================================================
    function initiateCall(number, name, btn, explicitLeadId) {
        // Resolve leadId if not explicitly provided
        var leadId = explicitLeadId || null;
        if (!leadId && btn && btn.length) {
            leadId = btn.attr('data-lead-id') || btn.data('lead-id') || null;
            if (!leadId) {
                // Check closest table row: id="lead_123"
                var rowId = btn.closest('tr').attr('id');
                if (rowId && rowId.indexOf('lead_') === 0) {
                    leadId = rowId.replace('lead_', '');
                }
            }
            if (!leadId) {
                // Check closest kanban card: li[data-lead-id="123"]
                var card = btn.closest('li[data-lead-id]');
                if (card.length) {
                    leadId = card.attr('data-lead-id') || card.data('lead-id');
                }
            }
            if (!leadId) {
                // Check siblings or parent links
                var siblingLink = btn.siblings('a[data-lead-id]');
                if (siblingLink.length) {
                    leadId = siblingLink.attr('data-lead-id') || siblingLink.data('lead-id');
                }
            }
            if (!leadId) {
                // Check lead modal inputs
                var modal = btn.closest('.modal, #lead-modal');
                if (modal.length) {
                    leadId = modal.find('input[name="id"], input[name="leadid"]').val();
                } else if ($('#lead-modal').is(':visible')) {
                    leadId = $('#lead-modal').find('input[name="id"], input[name="leadid"]').val();
                }
            }
        }

        if ((!number || number.trim() === '') && !leadId) {
            alert_float('warning', 'No phone number found.');
            return;
        }

        // Block if a call is already in progress
        if (typeof CcpSoftphone !== 'undefined' && CcpSoftphone.isActive()) {
            alert_float('warning', 'A call is already in progress.');
            return;
        }

        var ext = getExtension();
        if (!ext) {
            alert_float('warning', 'No extension configured. Please set your extension in Call Center Pro settings.');
            return;
        }

        // Launch the softphone widget
        if (typeof CcpSoftphone !== 'undefined') {
            var isMasked = (number && number.indexOf('•') !== -1) || (shouldHidePhoneNumbers() && leadId);
            var dialNumber = isMasked ? (number || '') : (number ? number.replace(/[^0-9+]/g, '') : '');

            CcpSoftphone.dial(
                dialNumber,
                name || '',
                ext,
                leadId
            );
        } else {
            alert_float('danger', 'Softphone widget not available.');
        }
    }

    // =========================================================
    //  4. Inject call buttons & apply masking on page
    // =========================================================
    function injectCallButtons() {
        try {
            var hidePhone = shouldHidePhoneNumbers();

            // Helper to extract leadId from an element context
            function extractLeadId($el) {
                if ($el.attr('data-lead-id')) return $el.attr('data-lead-id');
                if ($el.data('lead-id')) return $el.data('lead-id');
                var tr = $el.closest('tr');
                if (tr.length && tr.attr('id') && tr.attr('id').indexOf('lead_') === 0) {
                    return tr.attr('id').replace('lead_', '');
                }
                var li = $el.closest('li[data-lead-id]');
                if (li.length) return li.attr('data-lead-id') || li.data('lead-id');
                var modal = $el.closest('.modal, #lead-modal');
                if (modal.length) {
                    var val = modal.find('input[name="id"], input[name="leadid"]').val();
                    if (val) return val;
                }
                if ($('#lead-modal').length && $('#lead-modal').is(':visible')) {
                    var mVal = $('#lead-modal').find('input[name="id"], input[name="leadid"]').val();
                    if (mVal) return mVal;
                }
                return null;
            }

            // --- Phone links (tel:) ---
            $('a[href^="tel:"]').each(function () {
                var $link = $(this);
                var rawHref = $link.attr('href') || '';
                var phone = rawHref.replace(/^tel:/i, '').trim();
                var text = $link.text().trim();
                var leadId = extractLeadId($link);

                if (leadId && !$link.attr('data-lead-id')) {
                    $link.attr('data-lead-id', leadId);
                }

                // If hidePhone is active, mask the visible text and tel: link
                if (hidePhone) {
                    var masked = ccpMaskPhone(phone || text);
                    if ($link.text().trim() !== masked) {
                        $link.text(masked);
                    }
                    if ($link.attr('href') !== 'tel:' + masked) {
                        $link.attr('href', 'tel:' + masked);
                    }
                    phone = masked;
                }

                if ($link.siblings('.ccp-call-btn').length || $link.parent().hasClass('ccp-call-injected')) {
                    // Update button leadId if needed
                    var existingBtn = $link.siblings('.ccp-call-btn');
                    if (existingBtn.length && leadId && !existingBtn.attr('data-lead-id')) {
                        existingBtn.attr('data-lead-id', leadId);
                    }
                    return;
                }

                if (!phone && !leadId) return;

                $link.parent().addClass('ccp-call-injected');
                var btn = createCallButton(phone, '', leadId);
                $link.after(btn);
            });

            // --- Phone input fields (lead/contact forms) ---
            $('input[name="phonenumber"], input[name="phone"], #lead_phonenumber, #contact_phonenumber').each(function () {
                var $input = $(this);
                var leadId = extractLeadId($input);

                if (hidePhone) {
                    var val = $input.val();
                    if (val && val.indexOf('•') === -1) {
                        $input.val(ccpMaskPhone(val));
                    }
                    // Prevent editing masked number to protect database integrity
                    $input.prop('readonly', true).attr('title', 'Phone number hidden by administrator');
                }

                if ($input.closest('.ccp-call-injected').length || $input.siblings('.ccp-call-btn').length || $input.parent().find('.ccp-call-btn').length) {
                    return;
                }

                var phoneVal = $input.val();
                if ((!phoneVal || phoneVal.trim() === '') && !leadId) return;

                var $parent = $input.parent();
                $parent.addClass('ccp-call-injected');

                var btn = createCallButton(phoneVal, '', leadId);
                if ($parent.hasClass('input-group')) {
                    var span = $('<span class="input-group-btn"></span>');
                    span.append(btn);
                    $parent.append(span);
                } else {
                    $parent.append(btn);
                }
            });

            // --- Data-field attributes (Perfex detail views) ---
            $('[data-field="phone"], [data-field="phonenumber"]').each(function () {
                var $el = $(this);
                var num = $el.text().trim();
                var leadId = extractLeadId($el);

                if (hidePhone && num) {
                    var masked = ccpMaskPhone(num);
                    if ($el.text() !== masked) {
                        $el.text(masked);
                    }
                    num = masked;
                }

                if ($el.closest('.ccp-call-injected').length || $el.siblings('.ccp-call-btn').length) return;
                if (!num && !leadId) return;

                $el.addClass('ccp-call-injected');
                var btn = createCallButton(num, '', leadId);
                $el.after(btn);
            });

            // --- Table cells that look like phone numbers (fallback for tables without tel: links) ---
            $('td[data-order]').each(function () {
                var $td = $(this);
                if ($td.find('a[href^="tel:"], .ccp-call-btn').length) return;

                var text = $td.text().trim();
                var leadId = extractLeadId($td);

                if (/^[+]?[\d\s\-().]{6,}$/.test(text) || text.indexOf('•') !== -1) {
                    if (hidePhone) {
                        var masked = ccpMaskPhone(text);
                        if ($td.text().trim() !== masked) {
                            $td.text(masked);
                        }
                        text = masked;
                    }
                    if ($td.closest('.ccp-call-injected').length) return;
                    $td.addClass('ccp-call-injected');
                    var btn = createCallButton(text, '', leadId);
                    $td.append(btn);
                }
            });

        } catch (e) {
            console.log('CCP call button injection error:', e);
        }
    }

    // =========================================================
    //  5. Extension badge (bottom-right corner)
    // =========================================================
    function addExtensionBadge() {
        if ($('#ccp-extension-badge').length) return;

        var config = window.ccp_config || {};
        var currentExt = config.extension || 'Not set';
        var isAdmin = config.is_admin;

        if (!isAdmin) return;

        var badge = $('<div id="ccp-extension-badge">' +
            '<i class="fa fa-phone"></i> Ext: <strong>' + currentExt + '</strong>' +
            ' <span style="opacity:0.6;margin-left:4px;">(click to change)</span>' +
            '</div>');

        badge.on('click', function () {
            var newExt = prompt('Enter your desk phone extension:', config.extension || '');
            if (newExt !== null && newExt.trim() !== '') {
                newExt = newExt.trim();
                // Save to DB via AJAX
                $.post(admin_url + 'call_center_pro/save_staff_extension', {
                    staff_id: config.staff_id,
                    extension: newExt
                }, function (resp) {
                    var r = (typeof resp === 'string') ? JSON.parse(resp) : resp;
                    if (r.success) {
                        config.extension = newExt;
                        window.ccp_config.extension = newExt;
                        badge.find('strong').text(newExt);
                        alert_float('success', 'Extension saved: ' + newExt);
                    } else {
                        alert_float('danger', r.error || 'Could not save extension.');
                    }
                }).fail(function () {
                    alert_float('danger', 'Failed to save extension.');
                });
            }
        });

        $('body').append(badge);
    }

    // =========================================================
    //  6. Initialize
    // =========================================================
    function init() {
        setTimeout(function () {
            injectCallButtons();
            addExtensionBadge();
        }, 800);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // Re-inject when modals open or AJAX completes (e.g., DataTables load, Kanban load)
    $(document).ajaxComplete(function () {
        setTimeout(injectCallButtons, 250);
    });

    $(document).on('shown.bs.modal', function () {
        setTimeout(injectCallButtons, 350);
    });

    // When Kanban card expand arrow is clicked
    $(document).on('click', '.kan-ban-expand-top', function () {
        setTimeout(injectCallButtons, 100);
    });

    // Extra trigger on kanban board interactions
    $(document).on('click', '.lead-kan-ban', function () {
        setTimeout(injectCallButtons, 200);
    });

})(jQuery);
