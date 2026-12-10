/* js build 2026-12-08-5 */
/*
  StaffFundLedger
  One CMS object = one staff fund for one year.

  Two simple things:
    1. Money received into the fund.
    2. Payments out of the fund, each one with its receipt.

  The balance at the top is always money in minus payments.
  Everything lives in tool.setValue(). Receipt files are uploaded through
  tool.requestUpload and only their URL/metadata is stored in the value.
  No CMS object reads, no network, no browser storage.
*/

(function () {
  'use strict';

  var TOOL_BUILD = '2026-12-08-5';
  var SCHEMA = 'uniconhub-staff-fund-log';
  var VALUE_VERSION = 2;
  var SAVE_DEBOUNCE_MS = 600;
  var MAX_NOTE_LENGTH = 300;
  var MAX_AMOUNT_CENTS = 100000000;
  var SIZE_WARN_CHARS = 800000;
  var MAX_VENDOR_LENGTH = 120;
  var MAX_RULE_USES_LENGTH = 4000;
  var MAX_RULE_PLACES_LENGTH = 2000;
  var MAX_RULESETS = 40;
  var MAX_AUDIT_BATCH = 25;
  var MAX_EXTRACT_TEXT_LENGTH = 20000;
  var MONEY_RECEIVED_METHODS = ['cash', 'cheque', 'e-transfer', 'bank-transfer', 'card', 'other'];

  var MONTH_NAMES_LONG = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  var MONTH_NAMES_SHORT = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
  ];

  console.log('[TOOL:BOOT] build ' + TOOL_BUILD + ' - ' + SCHEMA);

  var tool = window.tool;
  if (!tool) {
    console.error('[TOOL:BOOT] window.tool is missing - this tool must run inside the CMS.');
    return;
  }

  var state = emptyState();
  var ui = {
    booted: false,
    wired: false,
    readOnly: false,
    dirty: false,
    saveTimer: null,
    saveSeq: 0,
    lastStagedSignature: '',
    pendingExternal: undefined,
    warnedStaged: false,
    warnedSize: false,
    activeTab: 'log',
    filter: 'all',
    rulesTab: 'active',
    ruleEditId: '',
    ruleBusy: false,
    ruleDeleteArmed: false,
    ruleDeleteTimer: null,
    hasStoredValue: false,
    userName: '',
    yearTouched: false,
    formOpen: false,
    formMode: 'in',
    editEntryId: '',
    formTouched: false,
    formSeq: 0,
    formReceipt: null,
    uploadBusy: false,
    uploadBlocked: false,
    deleteArmed: false,
    deleteArmTimer: null,
    extractBusy: false,
    extractSeq: 0,
    extractStatus: '',
    extractStatusKind: '',
    extractTargetUrl: '',
    formReceiptExtractedAt: '',
    auditBusy: false,
    auditInFlight: [],
    auditProgress: { done: 0, total: 0 },
    exportBusy: false
  };

  /* ── Small helpers ───────────────────────────────── */

  function $(id) {
    return document.getElementById(id);
  }

  function $$(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function pad2(number) {
    return (number < 10 ? '0' : '') + number;
  }

  function text(value) {
    return String(value == null ? '' : value).trim();
  }

  function escHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function notify(message, severity) {
    try {
      if (tool && typeof tool.notify === 'function') tool.notify(message, severity || 'info');
    } catch (error) {
      /* notifications are best effort */
    }
  }

  function requestResize() {
    try {
      if (tool && typeof tool.resize === 'function') tool.resize();
    } catch (error) {
      /* resizing is best effort */
    }
  }

  function paramText(name, fallback) {
    try {
      var value = typeof tool.param === 'function' ? tool.param(name, fallback) : fallback;
      return value == null ? (fallback || '') : String(value);
    } catch (error) {
      return fallback || '';
    }
  }

  function paramFlag(name, fallback) {
    var rawValue = paramText(name, fallback ? 'yes' : 'no').trim().toLowerCase();
    if (rawValue === 'yes' || rawValue === 'true' || rawValue === '1' || rawValue === 'on') return true;
    if (rawValue === 'no' || rawValue === 'false' || rawValue === '0' || rawValue === 'off') return false;
    return !!fallback;
  }

  function safeJson(value) {
    try {
      return JSON.stringify(value);
    } catch (error) {
      return '';
    }
  }

  function signatureOf(value) {
    if (value == null) return '';
    return safeJson(value);
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function hashString(value) {
    var source = String(value == null ? '' : value);
    var hash = 5381;
    for (var index = 0; index < source.length; index++) {
      hash = ((hash << 5) + hash + source.charCodeAt(index)) >>> 0;
    }
    return hash.toString(36) + '-' + source.length;
  }

  function parseAiJson(rawValue) {
    var source = String(rawValue == null ? '' : rawValue)
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();
    var start = source.indexOf('{');
    var end = source.lastIndexOf('}');
    if (start === -1 || end <= start) return null;
    var body = source.slice(start, end + 1);
    try {
      return JSON.parse(body);
    } catch (error) {
      try {
        return JSON.parse(body.replace(/,\s*([}\]])/g, '$1'));
      } catch (secondError) {
        return null;
      }
    }
  }

  function linesFromText(value) {
    return String(value == null ? '' : value)
      .split(/\r?\n/)
      .map(function (line) { return text(line).replace(/^[-*•]\s*/, ''); })
      .filter(Boolean);
  }

  function bulletsHtml(lines, fallback) {
    var items = lines.length ? lines : [fallback || 'Not specified.'];
    return '<ul class="sfl-ruleset-list">' + items.map(function (line) {
      return '<li>' + escHtml(line) + '</li>';
    }).join('') + '</ul>';
  }

  /* ── Currency and money ──────────────────────────── */

  var moneyFormatterCache = {};

  function currencyCode() {
    var code = paramText('defaultCurrency', 'CAD').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(code)) code = 'CAD';
    return code;
  }

  function moneyFormatterFor(code) {
    if (Object.prototype.hasOwnProperty.call(moneyFormatterCache, code)) return moneyFormatterCache[code];
    var formatter = null;
    try {
      formatter = new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: code,
        currencyDisplay: 'narrowSymbol'
      });
    } catch (error) {
      formatter = null;
    }
    moneyFormatterCache[code] = formatter;
    return formatter;
  }

  function formatMoney(cents) {
    var amount = (Number(cents) || 0) / 100;
    var formatter = moneyFormatterFor(currencyCode());
    if (formatter) {
      try {
        return formatter.format(amount);
      } catch (error) {
        /* fall through */
      }
    }
    return currencyCode() + ' ' + amount.toFixed(2);
  }

  function formatMoneyPlain(cents) {
    return currencyCode() + ' ' + ((Number(cents) || 0) / 100).toFixed(2);
  }

  function currencySymbol() {
    var formatter = moneyFormatterFor(currencyCode());
    if (formatter && typeof formatter.formatToParts === 'function') {
      try {
        var parts = formatter.formatToParts(0);
        for (var index = 0; index < parts.length; index++) {
          if (parts[index].type === 'currency') {
            var symbol = parts[index].value;
            return symbol.length <= 3 ? symbol : currencyCode();
          }
        }
      } catch (error) {
        /* fall through */
      }
    }
    return currencyCode();
  }

  function parseAmountToCents(rawValue) {
    var value = text(rawValue).replace(/\s/g, '').replace(/[^\d.,-]/g, '');
    if (!value) return 0;
    if (value.indexOf('-') === 0) return 0;
    value = value.replace(/-/g, '');
    if (!value) return 0;

    var lastComma = value.lastIndexOf(',');
    var lastDot = value.lastIndexOf('.');
    if (lastComma !== -1 && lastDot !== -1) {
      if (lastComma > lastDot) {
        value = value.replace(/\./g, '').replace(/,/g, '.');
      } else {
        value = value.replace(/,/g, '');
      }
    } else if (lastComma !== -1) {
      var afterComma = value.length - lastComma - 1;
      if ((value.match(/,/g) || []).length === 1 && afterComma >= 1 && afterComma <= 2) {
        value = value.replace(/,/g, '.');
      } else {
        value = value.replace(/,/g, '');
      }
    }

    var amount = parseFloat(value);
    if (!isFinite(amount) || amount <= 0) return 0;
    return Math.round(amount * 100);
  }

  function formatAmountForInput(cents) {
    return ((Number(cents) || 0) / 100).toFixed(2);
  }

  /* ── Dates ───────────────────────────────────────── */

  function currentYear() {
    return new Date().getFullYear();
  }

  function localDateKey(dateValue) {
    return dateValue.getFullYear() + '-' + pad2(dateValue.getMonth() + 1) + '-' + pad2(dateValue.getDate());
  }

  function todayDateKey() {
    return localDateKey(new Date());
  }

  function normalizeDateKey(rawValue) {
    var value = text(rawValue);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
    var year = Number(value.slice(0, 4));
    var month = Number(value.slice(5, 7));
    var day = Number(value.slice(8, 10));
    if (month < 1 || month > 12 || day < 1 || day > 31) return '';
    var checkDate = new Date(year, month - 1, day);
    if (checkDate.getFullYear() !== year || checkDate.getMonth() !== month - 1 || checkDate.getDate() !== day) return '';
    return value;
  }

  function validYear(rawValue) {
    var value = Number(text(rawValue));
    if (!isFinite(value)) return 0;
    var year = Math.floor(value);
    if (year < 2000 || year > 2100) return 0;
    return year;
  }

  function yearOfDateKey(dateKey) {
    return Number(dateKey.slice(0, 4));
  }

  function formatDateShort(dateKey) {
    var month = Number(dateKey.slice(5, 7));
    return Number(dateKey.slice(8, 10)) + ' ' + MONTH_NAMES_SHORT[month - 1];
  }

  function formatDateMedium(dateKey) {
    var month = Number(dateKey.slice(5, 7));
    return Number(dateKey.slice(8, 10)) + ' ' + MONTH_NAMES_SHORT[month - 1] + ' ' + dateKey.slice(0, 4);
  }

  function formatMonthLabel(dateKey) {
    var month = Number(dateKey.slice(5, 7));
    return MONTH_NAMES_LONG[month - 1] + ' ' + dateKey.slice(0, 4);
  }

  /* ── Value normalization ─────────────────────────── */

  function emptyState() {
    return {
      schema: SCHEMA,
      version: VALUE_VERSION,
      year: 0,
      entries: [],
      personRole: '',
      rulesets: [],
      updatedAt: ''
    };
  }

  function makeEntryId() {
    return 'e_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function makeRulesetId() {
    return 'r_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function normalizeReceipt(rawValue) {
    if (!rawValue || typeof rawValue !== 'object') return null;
    var url = text(rawValue.url);
    if (!/^(https?:\/\/|data:image\/(?:png|jpe?g|webp|gif);base64,)/i.test(url)) return null;
    var size = Number(rawValue.size);
    return {
      url: url.slice(0, 2000),
      name: text(rawValue.name).slice(0, 180) || 'Receipt',
      type: text(rawValue.type).slice(0, 80),
      size: isFinite(size) && size > 0 ? Math.round(size) : 0
    };
  }

  function normalizeEntry(rawValue) {
    if (!rawValue || typeof rawValue !== 'object') return null;

    var type = rawValue.type === 'in' ? 'in' : (rawValue.type === 'out' ? 'out' : '');
    if (!type) return null;

    var amountCents = 0;
    if (typeof rawValue.amountCents === 'number' || typeof rawValue.amountCents === 'string') {
      var storedCents = Number(rawValue.amountCents);
      if (isFinite(storedCents)) amountCents = Math.round(storedCents);
    }
    if (!amountCents) {
      var legacyAmount = Number(rawValue.amount);
      if (isFinite(legacyAmount)) amountCents = Math.round(legacyAmount * 100);
    }
    if (amountCents <= 0 || amountCents > MAX_AMOUNT_CENTS) return null;

    var dateKey = normalizeDateKey(rawValue.date);
    if (!dateKey) return null;

    var receiptTotalCents = 0;
    if (typeof rawValue.receiptTotalCents === 'number' || typeof rawValue.receiptTotalCents === 'string') {
      var storedReceiptTotal = Number(rawValue.receiptTotalCents);
      if (isFinite(storedReceiptTotal) && storedReceiptTotal >= 0 && storedReceiptTotal <= MAX_AMOUNT_CENTS) {
        receiptTotalCents = Math.round(storedReceiptTotal);
      }
    }

    return {
      id: typeof rawValue.id === 'string' && rawValue.id ? rawValue.id.slice(0, 80) : makeEntryId(),
      type: type,
      date: dateKey,
      amountCents: amountCents,
      note: text(rawValue.note).slice(0, MAX_NOTE_LENGTH),
      moneyReceivedType: type === 'in'
        ? (rawValue.moneyReceivedType === 'reimbursement' ? 'reimbursement' : 'upfront')
        : '',
      moneyReceivedMethod: type === 'in' ? normalizeMoneyReceivedMethod(rawValue.moneyReceivedMethod) : '',
      receipt: normalizeReceipt(rawValue.receipt),
      receiptVendor: type === 'out' ? text(rawValue.receiptVendor || rawValue.vendor).slice(0, MAX_VENDOR_LENGTH) : '',
      receiptTotalCents: type === 'out' ? receiptTotalCents : 0,
      receiptExtractedAt: type === 'out' ? text(rawValue.receiptExtractedAt).slice(0, 40) : '',
      audit: type === 'out' ? normalizeAudit(rawValue.audit) : null,
      createdAt: text(rawValue.createdAt),
      createdBy: text(rawValue.createdBy).slice(0, 80),
      updatedAt: text(rawValue.updatedAt),
      updatedBy: text(rawValue.updatedBy).slice(0, 80)
    };
  }

  function normalizeAudit(rawValue) {
    if (!rawValue || typeof rawValue !== 'object') return null;
    var status = rawValue.status === 'to_audit' ? 'to_audit' : (rawValue.status === 'clear' ? 'clear' : '');
    if (!status) return null;
    var rawScore = Number(rawValue.irrelevancyScore);
    var irrelevancyScore = isFinite(rawScore)
      ? Math.max(0, Math.min(100, Math.round(rawScore)))
      : null;
    return {
      status: status,
      reason: text(rawValue.reason).slice(0, 300),
      rulesetId: text(rawValue.rulesetId).slice(0, 80),
      rulesSignature: text(rawValue.rulesSignature).slice(0, 80),
      irrelevancyScore: irrelevancyScore,
      checkedAt: text(rawValue.checkedAt).slice(0, 40)
    };
  }

  function normalizeRuleset(rawValue) {
    if (!rawValue || typeof rawValue !== 'object') return null;
    var title = text(rawValue.title).slice(0, 120);
    var startDate = normalizeDateKey(rawValue.startDate);
    var endDate = normalizeDateKey(rawValue.endDate);
    var allowedUses = String(rawValue.allowedUses == null ? '' : rawValue.allowedUses).trim().slice(0, MAX_RULE_USES_LENGTH);
    var allowedPlaces = String(rawValue.allowedPlaces == null ? '' : rawValue.allowedPlaces).trim().slice(0, MAX_RULE_PLACES_LENGTH);
    if (!title || !startDate || !endDate || startDate > endDate) return null;
    if (!allowedUses && !allowedPlaces) return null;
    return {
      id: typeof rawValue.id === 'string' && rawValue.id ? rawValue.id.slice(0, 80) : makeRulesetId(),
      title: title,
      role: text(rawValue.role).slice(0, 80),
      startDate: startDate,
      endDate: endDate,
      allowedUses: allowedUses,
      allowedPlaces: allowedPlaces,
      createdAt: text(rawValue.createdAt),
      createdBy: text(rawValue.createdBy).slice(0, 80),
      updatedAt: text(rawValue.updatedAt),
      updatedBy: text(rawValue.updatedBy).slice(0, 80)
    };
  }

  function compareRulesetsAscending(rulesetA, rulesetB) {
    if (rulesetA.startDate !== rulesetB.startDate) return rulesetA.startDate < rulesetB.startDate ? -1 : 1;
    if (rulesetA.role !== rulesetB.role) return rulesetA.role < rulesetB.role ? -1 : 1;
    return rulesetA.title < rulesetB.title ? -1 : (rulesetA.title > rulesetB.title ? 1 : 0);
  }

  function compareEntriesAscending(entryA, entryB) {
    if (entryA.date !== entryB.date) return entryA.date < entryB.date ? -1 : 1;
    var createdA = entryA.createdAt || '';
    var createdB = entryB.createdAt || '';
    if (createdA !== createdB) return createdA < createdB ? -1 : 1;
    return entryA.id < entryB.id ? -1 : (entryA.id > entryB.id ? 1 : 0);
  }

  function compareEntriesDescending(entryA, entryB) {
    return compareEntriesAscending(entryB, entryA);
  }

  function normalizeValue(rawValue) {
    if (typeof rawValue === 'string') {
      try {
        rawValue = JSON.parse(rawValue);
      } catch (error) {
        rawValue = null;
      }
    }
    var source = rawValue && typeof rawValue === 'object' ? rawValue : {};
    var entries = [];
    if (Array.isArray(source.entries)) {
      entries = source.entries.map(normalizeEntry).filter(Boolean);
    }
    entries.sort(compareEntriesAscending);

    var rulesets = [];
    if (Array.isArray(source.rulesets)) {
      rulesets = source.rulesets.map(normalizeRuleset).filter(Boolean);
    }
    rulesets.sort(compareRulesetsAscending);
    rulesets = rulesets.slice(0, MAX_RULESETS);

    return {
      schema: SCHEMA,
      version: VALUE_VERSION,
      year: validYear(source.year),
      entries: entries,
      personRole: text(source.personRole).slice(0, 80),
      rulesets: rulesets,
      updatedAt: text(source.updatedAt)
    };
  }

  function buildSaveValue() {
    state.updatedAt = nowIso();
    return {
      schema: SCHEMA,
      version: VALUE_VERSION,
      year: state.year,
      personRole: state.personRole,
      rulesets: state.rulesets.map(function (ruleset) {
        return {
          id: ruleset.id,
          title: ruleset.title,
          role: ruleset.role,
          startDate: ruleset.startDate,
          endDate: ruleset.endDate,
          allowedUses: ruleset.allowedUses,
          allowedPlaces: ruleset.allowedPlaces,
          createdAt: ruleset.createdAt,
          createdBy: ruleset.createdBy,
          updatedAt: ruleset.updatedAt,
          updatedBy: ruleset.updatedBy
        };
      }),
      entries: state.entries.map(function (entry) {
        return {
          id: entry.id,
          type: entry.type,
          date: entry.date,
          amountCents: entry.amountCents,
          note: entry.note,
          moneyReceivedType: entry.type === 'in' ? entry.moneyReceivedType : '',
          moneyReceivedMethod: entry.type === 'in' ? entry.moneyReceivedMethod : '',
          receipt: entry.receipt ? {
            url: entry.receipt.url,
            name: entry.receipt.name,
            type: entry.receipt.type,
            size: entry.receipt.size
          } : null,
          receiptVendor: entry.type === 'out' ? entry.receiptVendor : '',
          receiptTotalCents: entry.type === 'out' ? entry.receiptTotalCents : 0,
          receiptExtractedAt: entry.type === 'out' ? entry.receiptExtractedAt : '',
          audit: entry.type === 'out' && entry.audit ? {
            status: entry.audit.status,
            reason: entry.audit.reason,
            rulesetId: entry.audit.rulesetId,
            rulesSignature: entry.audit.rulesSignature,
            irrelevancyScore: entry.audit.irrelevancyScore,
            checkedAt: entry.audit.checkedAt
          } : null,
          createdAt: entry.createdAt,
          createdBy: entry.createdBy,
          updatedAt: entry.updatedAt,
          updatedBy: entry.updatedBy
        };
      }),
      updatedAt: state.updatedAt
    };
  }

  function yearFromRecord(fields) {
    var candidates = [];
    if (fields && typeof fields === 'object') {
      candidates.push(fields.name, fields.title, fields.recordName, fields.label);
    }
    try {
      if (typeof tool.getFields === 'function') {
        var ownFields = tool.getFields();
        if (ownFields && typeof ownFields === 'object') {
          candidates.push(ownFields.name, ownFields.title, ownFields.recordName);
        }
      }
    } catch (error) {
      /* field names are optional */
    }
    for (var index = 0; index < candidates.length; index++) {
      var candidate = text(candidates[index]);
      if (!candidate) continue;
      var match = candidate.match(/(?:^|\D)(20\d{2}|2100)(?:\D|$)/);
      if (match) {
        var year = validYear(match[1]);
        if (year) return year;
      }
    }
    return 0;
  }

  function resolveInitialYear(savedYear, fields) {
    var year = validYear(savedYear);
    if (year) return year;
    year = validYear(paramText('defaultYear', ''));
    if (year) return year;
    year = yearFromRecord(fields);
    if (year) return year;
    return currentYear();
  }

  /* ── User identity ───────────────────────────────── */

  function safeGetUser() {
    try {
      return typeof tool.getUser === 'function' ? tool.getUser() : null;
    } catch (error) {
      return null;
    }
  }

  function userNameFromUser(user) {
    if (!user || typeof user !== 'object') return '';
    return text(user.name || user.displayName || user.fullName || user.email);
  }

  function rolesOfUser(user) {
    if (!user || typeof user !== 'object') return [];
    var rawRoles = user.roles || user.role || [];
    if (!Array.isArray(rawRoles)) rawRoles = [rawRoles];
    return rawRoles.map(function (role) {
      if (role == null) return '';
      if (typeof role === 'string') return role.toLowerCase();
      if (typeof role === 'object') return text(role.name || role.id || role.code || role.role).toLowerCase();
      return '';
    }).filter(Boolean);
  }

  function hasAdminRole() {
    if (typeof tool.getUser !== 'function') return true;
    var user = safeGetUser();
    if (!user) return false;
    var roles = rolesOfUser(user);
    for (var index = 0; index < roles.length; index++) {
      if (roles[index] === 'admin' || roles[index] === 'owner' || roles[index] === 'developer' || roles[index] === 'user-manager' || roles[index] === 'tenant-admin') return true;
    }
    if (user.effectiveAccess && user.effectiveAccess.isManager) return true;
    return false;
  }

  function canManageRules() {
    return !ui.readOnly && hasAdminRole();
  }

  function canViewAudit() {
    return hasAdminRole();
  }

  function pollForUserName(attemptIndex) {
    var delays = [400, 1200, 2600, 5000];
    if (attemptIndex >= delays.length) return;
    setTimeout(function () {
      var name = userNameFromUser(safeGetUser());
      if (name) {
        ui.userName = name;
        return;
      }
      pollForUserName(attemptIndex + 1);
    }, delays[attemptIndex]);
  }

  /* ── Totals ──────────────────────────────────────── */

  function computeTotals(entries) {
    var inCents = 0;
    var outCents = 0;
    var missingReceipt = 0;
    entries.forEach(function (entry) {
      if (entry.type === 'in') {
        inCents += entry.amountCents;
      } else {
        outCents += entry.amountCents;
        if (!entry.receipt) missingReceipt += 1;
      }
    });
    return {
      inCents: inCents,
      outCents: outCents,
      balanceCents: inCents - outCents,
      missingReceipt: missingReceipt,
      count: entries.length
    };
  }

  function runningBalancesById() {
    var balances = {};
    var running = 0;
    state.entries.slice().sort(compareEntriesAscending).forEach(function (entry) {
      running += entry.type === 'in' ? entry.amountCents : -entry.amountCents;
      balances[entry.id] = running;
    });
    return balances;
  }

  function findEntry(entryId) {
    for (var index = 0; index < state.entries.length; index++) {
      if (state.entries[index].id === entryId) return state.entries[index];
    }
    return null;
  }

  function roleMatchesRuleset(ruleset) {
    if (!ruleset.role) return true;
    var personRole = text(state.personRole).toLowerCase();
    return !!personRole && ruleset.role.toLowerCase() === personRole;
  }

  function rulesetCoversDate(ruleset, dateKey) {
    return ruleset.startDate <= dateKey && dateKey <= ruleset.endDate;
  }

  function compareRulesetsSpecificFirst(rulesetA, rulesetB) {
    var aSpecific = rulesetA.role ? 1 : 0;
    var bSpecific = rulesetB.role ? 1 : 0;
    if (aSpecific !== bSpecific) return bSpecific - aSpecific;
    if (rulesetA.startDate !== rulesetB.startDate) return rulesetA.startDate < rulesetB.startDate ? 1 : -1;
    return rulesetA.id < rulesetB.id ? 1 : -1;
  }

  function rulesetForDate(dateKey) {
    var candidates = state.rulesets.filter(function (ruleset) {
      return rulesetCoversDate(ruleset, dateKey) && roleMatchesRuleset(ruleset);
    });
    candidates.sort(compareRulesetsSpecificFirst);
    return candidates[0] || null;
  }

  function todayRuleset() {
    return rulesetForDate(todayDateKey());
  }

  function upcomingRulesetsForRole() {
    var todayKey = todayDateKey();
    return state.rulesets.filter(function (ruleset) {
      return ruleset.startDate > todayKey && roleMatchesRuleset(ruleset);
    }).sort(function (rulesetA, rulesetB) {
      if (rulesetA.startDate !== rulesetB.startDate) return rulesetA.startDate < rulesetB.startDate ? -1 : 1;
      return rulesetA.title < rulesetB.title ? -1 : 1;
    });
  }

  function pastRulesetsForRole() {
    var todayKey = todayDateKey();
    return state.rulesets.filter(function (ruleset) {
      return ruleset.endDate < todayKey && roleMatchesRuleset(ruleset);
    }).sort(function (rulesetA, rulesetB) {
      if (rulesetA.endDate !== rulesetB.endDate) return rulesetA.endDate < rulesetB.endDate ? 1 : -1;
      return rulesetA.title < rulesetB.title ? -1 : 1;
    });
  }

  function rulesetSignature(ruleset) {
    if (!ruleset) return '';
    return hashString([
      ruleset.id,
      ruleset.title,
      ruleset.role,
      ruleset.startDate,
      ruleset.endDate,
      ruleset.allowedUses,
      ruleset.allowedPlaces
    ].join('|'));
  }

  function formatRulesPeriod(ruleset) {
    return formatDateMedium(ruleset.startDate) + ' - ' + formatDateMedium(ruleset.endDate);
  }

  function paymentsToAudit() {
    return state.entries.filter(function (entry) {
      if (entry.type !== 'out') return false;
      var ruleset = rulesetForDate(entry.date);
      if (!ruleset) return false;
      var signature = rulesetSignature(ruleset);
      return !entry.audit || entry.audit.rulesSignature !== signature;
    });
  }

  /* ── Receipt reading and payment checks (AI) ─────── */

  function bytesToBase64(bytes) {
    var binary = '';
    var chunkSize = 0x8000;
    for (var index = 0; index < bytes.length; index += chunkSize) {
      var chunk = bytes.subarray ? bytes.subarray(index, index + chunkSize) : bytes.slice(index, index + chunkSize);
      binary += String.fromCharCode.apply(null, chunk);
    }
    return btoa(binary);
  }

  function receiptIsPdf(receipt) {
    var type = text(receipt && receipt.type).toLowerCase();
    if (type === 'application/pdf') return true;
    return /\.pdf$/i.test(text(receipt && receipt.name));
  }

  function imageTypeForReceipt(receipt) {
    var type = text(receipt && receipt.type).toLowerCase();
    if (/^image\/(jpeg|png|webp|gif|bmp)$/.test(type)) return type;
    var name = text(receipt && receipt.name).toLowerCase();
    if (/\.jpe?g$/.test(name)) return 'image/jpeg';
    if (/\.png$/.test(name)) return 'image/png';
    if (/\.webp$/.test(name)) return 'image/webp';
    if (/\.gif$/.test(name)) return 'image/gif';
    if (/\.bmp$/.test(name)) return 'image/bmp';
    return '';
  }

  function setExtractStatus(message, kind) {
    ui.extractStatus = message || '';
    ui.extractStatusKind = kind || '';
    updateReceiptDetailsUi();
  }

  function prepareReceiptImage(dataUrl, callback) {
    var image = new Image();
    var finished = false;
    function finish(url) {
      if (finished) return;
      finished = true;
      callback(url);
    }
    image.onload = function () {
      try {
        var maxSide = 1600;
        var width = image.naturalWidth || image.width;
        var height = image.naturalHeight || image.height;
        if (!width || !height || (width <= maxSide && height <= maxSide)) {
          finish(dataUrl);
          return;
        }
        var scale = Math.min(1, maxSide / Math.max(width, height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        var context = canvas.getContext('2d');
        if (!context) {
          finish(dataUrl);
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        finish(canvas.toDataURL('image/jpeg', 0.85));
      } catch (error) {
        finish(dataUrl);
      }
    };
    image.onerror = function () { finish(dataUrl); };
    image.src = dataUrl;
  }

  function readReceiptText(receipt, callback) {
    if (receiptIsPdf(receipt)) {
      if (!fileContentAvailable()) {
        callback('PDF text reading is not enabled for this field. Enter the vendor and total if you want them.');
        return;
      }
      tool.requestFileContent(receipt.url, function (readError, content) {
        if (readError) {
          callback('Could not read this PDF. Enter the vendor and total if you want them.');
          return;
        }
        var contentText = '';
        if (typeof content === 'string') contentText = content;
        else if (content && typeof content === 'object') contentText = content.text || content.content || '';
        contentText = String(contentText || '').trim();
        if (!contentText) {
          callback('No readable text in this PDF. Enter the vendor and total if you want them.');
          return;
        }
        callback(null, contentText.slice(0, MAX_EXTRACT_TEXT_LENGTH));
      });
      return;
    }

    var imageType = imageTypeForReceipt(receipt);
    if (!imageType) {
      callback('Use a JPG, PNG or WebP photo of the receipt, or enter the details.');
      return;
    }
    if (!visionAvailable()) {
      callback('AI vision is off for this field, so the receipt image cannot be read.');
      return;
    }
    if (!fileBinaryAvailable()) {
      callback('Receipt image reading is not enabled for this field.');
      return;
    }
    tool.requestFileBinary({ url: receipt.url, maxBytes: 4 * 1024 * 1024, timeoutMs: 45000 }, function (fetchError, result) {
      if (fetchError || !result || !result.bytes) {
        callback('Could not open this receipt image. Enter the details if you want them.');
        return;
      }
      var dataUrl = '';
      try {
        dataUrl = 'data:' + imageType + ';base64,' + bytesToBase64(new Uint8Array(result.bytes));
      } catch (error) {
        callback('Could not read this receipt image.');
        return;
      }
      prepareReceiptImage(dataUrl, function (preparedUrl) {
        tool.requestAIVision({
          instruction: 'Read every printed line on this payment receipt, including the vendor name and the final total. Return the plain receipt text only.',
          pages: [{ dataUrl: preparedUrl, pageIndex: 1, isScan: true, hasTextLayer: false }],
          options: { detail: 'high', returnRegions: false, returnText: true, language: 'auto' }
        }, function (visionError, visionResult) {
          if (visionError) {
            callback('Could not read this receipt image. Enter the details if you want them.');
            return;
          }
          var pages = (visionResult && visionResult.pages) || [];
          var pieces = [];
          pages.forEach(function (page) {
            if (page && page.text) pieces.push(String(page.text));
          });
          var receiptText = pieces.join('\n').trim();
          if (!receiptText) {
            callback('No readable text on this receipt image. Enter the details if you want them.');
            return;
          }
          callback(null, receiptText.slice(0, MAX_EXTRACT_TEXT_LENGTH));
        });
      });
    });
  }

  function extractReceiptFieldsFromText(receiptText, callback) {
    var instruction = [
      'You read payment receipts for a staff fund ledger.',
      'Return ONLY one JSON object with this exact shape: {"vendor":"","total":""}.',
      'vendor: the person or company that received the payment, for example "Tim Hortons", "City Parking" or "John Smith". Do not use the payer or the card holder.',
      'total: the final amount paid, digits and a dot only with two decimals, for example 12.34. Do not include a currency symbol or a tax breakdown.',
      'If a value is not readable, use an empty string for it. Never guess.',
      'Do not add markdown or explanations.'
    ].join('\n');
    var context = 'Receipt text:\n' + String(receiptText || '').slice(0, MAX_EXTRACT_TEXT_LENGTH);
    tool.requestAI(instruction, context, function (error, response) {
      if (!response) {
        callback(error ? 'The AI could not read this receipt. Enter the details if you want them.' : 'The AI returned an empty answer. Enter the details if you want them.');
        return;
      }
      var parsed = parseAiJson(response);
      if (!parsed || typeof parsed !== 'object') {
        callback('The AI did not return receipt details. Enter them if you want them.');
        return;
      }
      var vendor = text(parsed.vendor).slice(0, MAX_VENDOR_LENGTH);
      var totalText = text(parsed.total).replace(/[^0-9.,]/g, '');
      var totalCents = parseAmountToCents(totalText);
      callback(null, { vendor: vendor, totalCents: totalCents > 0 ? totalCents : 0 });
    });
  }

  function startReceiptExtraction(receipt) {
    if (!receipt || !receipt.url || ui.extractBusy) return;
    if (!aiAvailable()) {
      setExtractStatus('AI is off for this field. Enter the vendor and total if you want them.', 'is-warn');
      return;
    }
    var sequence = ui.extractSeq + 1;
    ui.extractSeq = sequence;
    ui.extractBusy = true;
    ui.extractTargetUrl = receipt.url;
    setExtractStatus('Reading receipt...', 'is-busy');
    readReceiptText(receipt, function (readError, receiptText) {
      if (readError) {
        if (sequence === ui.extractSeq) {
          ui.extractBusy = false;
          setExtractStatus(readError, 'is-warn');
        }
        return;
      }
      extractReceiptFieldsFromText(receiptText, function (extractError, extracted) {
        if (sequence !== ui.extractSeq) {
          if (!extractError && extracted) applyExtractedReceiptToSavedEntry(extracted, receipt);
          return;
        }
        ui.extractBusy = false;
        if (extractError) {
          setExtractStatus(extractError, 'is-warn');
          return;
        }
        applyExtractedReceiptToForm(extracted, receipt, sequence);
      });
    });
  }

  function applyExtractedReceiptToForm(extracted, receipt, sequence) {
    if (!ui.formOpen || !ui.formReceipt || ui.formReceipt.url !== receipt.url || sequence !== ui.extractSeq) {
      applyExtractedReceiptToSavedEntry(extracted, receipt);
      return;
    }
    var vendorInput = $('sfl-vendor');
    var receiptTotalInput = $('sfl-receipt-total');
    var applied = false;
    if (extracted.vendor && vendorInput && !text(vendorInput.value)) {
      vendorInput.value = extracted.vendor;
      applied = true;
    }
    if (extracted.totalCents > 0 && receiptTotalInput && !text(receiptTotalInput.value)) {
      receiptTotalInput.value = formatAmountForInput(extracted.totalCents);
      applied = true;
    }
    if (!applied) {
      setExtractStatus(
        (extracted.vendor || extracted.totalCents > 0)
          ? 'Receipt read. The fields already have values, so they were left alone.'
          : 'No vendor or total could be read. You can enter them.',
        (extracted.vendor || extracted.totalCents > 0) ? 'is-ok' : 'is-warn'
      );
      return;
    }
    ui.formReceiptExtractedAt = nowIso();
    ui.formTouched = true;
    if (!ui.dirty) setSaveState('unsaved');
    setFieldError('sfl-receipt-total', '');
    setExtractStatus('Receipt read. Check the values before saving.', 'is-ok');
  }

  function applyExtractedReceiptToSavedEntry(extracted, receipt) {
    if (!extracted || !receipt || !receipt.url) return;
    if (!extracted.vendor && !(extracted.totalCents > 0)) return;
    var matchingEntry = null;
    state.entries.forEach(function (entry) {
      if (matchingEntry) return;
      if (entry.type !== 'out' || !entry.receipt || entry.receipt.url !== receipt.url) return;
      if (entry.receiptVendor || entry.receiptTotalCents > 0) return;
      matchingEntry = entry;
    });
    if (!matchingEntry) return;
    matchingEntry.receiptVendor = extracted.vendor || '';
    matchingEntry.receiptTotalCents = extracted.totalCents > 0 ? extracted.totalCents : 0;
    matchingEntry.receiptExtractedAt = nowIso();
    matchingEntry.audit = null;
    matchingEntry.updatedAt = nowIso();
    matchingEntry.updatedBy = ui.userName;
    markDirty();
    saveNow();
    renderAll();
    startAuditForEntry(matchingEntry.id);
  }

  function applyAuditToEntry(entryId, expectedUpdatedAt, audit) {
    var entry = findEntry(entryId);
    if (!entry || entry.type !== 'out' || entry.updatedAt !== expectedUpdatedAt) return false;
    var currentRuleset = rulesetForDate(entry.date);
    if (!currentRuleset || rulesetSignature(currentRuleset) !== audit.rulesSignature) return false;
    entry.audit = audit;
    return true;
  }

  function requestAuditFromAi(entry, ruleset, callback) {
    if (!aiAvailable()) {
      callback('AI is off.');
      return;
    }
    var instruction = [
      'You audit one staff fund payment against a Use of Funds ruleset.',
      'Return ONLY one JSON object with this exact shape: {"verdict":"allowed","reason":"","irrelevancy":0}.',
      'verdict must be "allowed" or "to_audit".',
      'Use "allowed" only when the payment clearly fits the allowed uses and the allowed places.',
      'Use "to_audit" when the payment is outside the rules, the vendor or purpose is unclear, or the rules do not clearly cover it.',
      'irrelevancy must be a whole number from 0 to 100: 0 means the payment is fully relevant and allowed by the rules, 100 means it is completely irrelevant or outside the rules.',
      'reason: one short sentence in plain language, at most 200 characters. No markdown.'
    ].join('\n');
    var context = [
      'RULESET',
      'Title: ' + ruleset.title,
      'Role: ' + (ruleset.role || 'all roles'),
      'Dates: ' + ruleset.startDate + ' to ' + ruleset.endDate,
      'Allowed uses:',
      ruleset.allowedUses || '(not specified)',
      'Allowed places:',
      ruleset.allowedPlaces || '(not specified)',
      '',
      'PAYMENT',
      'Date: ' + entry.date,
      'Amount: ' + formatMoney(entry.amountCents),
      'Description: ' + entry.note,
      'Vendor: ' + (entry.receiptVendor || '(not known)'),
      'Document total: ' + (entry.receiptTotalCents > 0 ? formatMoney(entry.receiptTotalCents) : '(not known)'),
      'Document attached: ' + (entry.receipt ? 'yes' : 'no')
    ].join('\n');
    tool.requestAI(instruction, context, function (error, response) {
      if (!response) {
        callback(error || 'The AI returned an empty answer.');
        return;
      }
      var parsed = parseAiJson(response);
      if (!parsed || typeof parsed !== 'object') {
        callback('The AI answer could not be read.');
        return;
      }
      var scoreMatch = String(parsed.irrelevancy == null ? '' : parsed.irrelevancy).match(/-?\d+(\.\d+)?/);
      var rawScore = scoreMatch ? Number(scoreMatch[0]) : NaN;
      var irrelevancyScore = isFinite(rawScore) ? Math.max(0, Math.min(100, Math.round(rawScore))) : null;
      var verdict = text(parsed.verdict).toLowerCase();
      if (verdict !== 'allowed' && verdict !== 'to_audit') {
        if (irrelevancyScore === null) {
          callback('The AI answer did not contain a verdict.');
          return;
        }
        verdict = irrelevancyScore >= 50 ? 'to_audit' : 'allowed';
      }
      var reason = text(parsed.reason).slice(0, 300);
      callback(null, {
        status: verdict === 'allowed' ? 'clear' : 'to_audit',
        reason: reason || (verdict === 'allowed' ? 'The payment matches the rules for its date.' : 'Check this payment against the rules for its date.'),
        rulesetId: ruleset.id,
        rulesSignature: rulesetSignature(ruleset),
        irrelevancyScore: irrelevancyScore,
        checkedAt: nowIso()
      });
    });
  }

  function startAuditForEntry(entryId) {
    if (!aiAvailable()) return;
    var entry = findEntry(entryId);
    if (!entry || entry.type !== 'out') return;
    var ruleset = rulesetForDate(entry.date);
    if (!ruleset) return;
    if (entry.audit && entry.audit.rulesSignature === rulesetSignature(ruleset)) return;
    if (ui.auditInFlight.indexOf(entryId) !== -1) return;
    ui.auditInFlight.push(entryId);
    var expectedUpdatedAt = entry.updatedAt;
    requestAuditFromAi(entry, ruleset, function (error, audit) {
      ui.auditInFlight = ui.auditInFlight.filter(function (id) { return id !== entryId; });
      if (error || !audit) return;
      if (applyAuditToEntry(entryId, expectedUpdatedAt, audit)) {
        saveNow();
        renderAll();
      } else if (findEntry(entryId)) {
        startAuditForEntry(entryId);
      }
    });
  }

  function recheckPayments() {
    if (ui.auditBusy || !canManageRules() || !aiAvailable()) return;
    var pending = paymentsToAudit();
    if (!pending.length) {
      notify('No payments need a check.', 'info');
      renderRules();
      renderAudit();
      return;
    }
    var batch = pending.slice(0, MAX_AUDIT_BATCH);
    ui.auditBusy = true;
    ui.auditProgress = { done: 0, total: batch.length };
    renderRules();
    renderAudit();
    var index = 0;

    function runNext() {
      if (index >= batch.length) {
        ui.auditBusy = false;
        saveNow();
        renderAll();
        notify('Checked ' + batch.length + (batch.length === 1 ? ' payment.' : ' payments.') +
          (pending.length > batch.length ? ' Run again for the remaining payments.' : ''), 'success');
        return;
      }
      var entry = findEntry(batch[index].id);
      index += 1;
      if (!entry) {
        runNext();
        return;
      }
      var ruleset = rulesetForDate(entry.date);
      if (!ruleset) {
        ui.auditProgress.done += 1;
        renderRules();
        renderAudit();
        runNext();
        return;
      }
      var expectedUpdatedAt = entry.updatedAt;
      requestAuditFromAi(entry, ruleset, function (error, audit) {
        if (!error && audit) applyAuditToEntry(entry.id, expectedUpdatedAt, audit);
        ui.auditProgress.done += 1;
        renderRules();
        renderAudit();
        runNext();
      });
    }

    runNext();
  }

  /* ── Ruleset editor ──────────────────────────────── */

  function findRuleset(rulesetId) {
    for (var index = 0; index < state.rulesets.length; index++) {
      if (state.rulesets[index].id === rulesetId) return state.rulesets[index];
    }
    return null;
  }

  function showRuleError(message) {
    var errorElement = $('sfl-rule-error');
    if (!errorElement) return;
    errorElement.hidden = !message;
    errorElement.textContent = message || '';
  }

  function resetRuleDeleteArm() {
    ui.ruleDeleteArmed = false;
    if (ui.ruleDeleteTimer) {
      clearTimeout(ui.ruleDeleteTimer);
      ui.ruleDeleteTimer = null;
    }
    var deleteButton = $('sfl-rule-delete');
    if (deleteButton) {
      deleteButton.textContent = 'Delete';
      deleteButton.classList.remove('is-armed');
    }
  }

  function closeRuleForm() {
    ui.ruleEditId = '';
    ui.ruleBusy = false;
    resetRuleDeleteArm();
    showRuleError('');
    var card = $('sfl-rule-form-card');
    if (card) card.hidden = true;
  }

  function defaultRuleStartDate() {
    var todayKey = todayDateKey();
    if (yearOfDateKey(todayKey) === state.year) return todayKey;
    return state.year + '-01-01';
  }

  function clearAuditsForRuleset(rulesetId) {
    state.entries.forEach(function (entry) {
      if (entry.audit && entry.audit.rulesetId === rulesetId) entry.audit = null;
    });
  }

  function openNewRuleset() {
    if (!canManageRules()) return;
    ui.ruleEditId = '';
    ui.ruleBusy = false;
    resetRuleDeleteArm();
    showRuleError('');
    setText('sfl-rule-form-title', 'New ruleset');
    var titleInput = $('sfl-rule-title');
    var roleInput = $('sfl-rule-role');
    var startInput = $('sfl-rule-start');
    var endInput = $('sfl-rule-end');
    var usesInput = $('sfl-rule-uses');
    var placesInput = $('sfl-rule-places');
    var startDate = defaultRuleStartDate();
    if (titleInput) titleInput.value = '';
    if (roleInput) roleInput.value = state.personRole || '';
    if (startInput) startInput.value = startDate;
    if (endInput) endInput.value = state.year + '-12-31';
    if (usesInput) usesInput.value = '';
    if (placesInput) placesInput.value = '';
    var deleteButton = $('sfl-rule-delete');
    if (deleteButton) deleteButton.hidden = true;
    var card = $('sfl-rule-form-card');
    if (card) card.hidden = false;
    if (titleInput && typeof titleInput.focus === 'function') titleInput.focus();
    if (card && typeof card.scrollIntoView === 'function') card.scrollIntoView({ block: 'nearest' });
  }

  function openEditRuleset(rulesetId) {
    if (!canManageRules()) return;
    var ruleset = findRuleset(rulesetId);
    if (!ruleset) return;
    ui.ruleEditId = rulesetId;
    ui.ruleBusy = false;
    resetRuleDeleteArm();
    showRuleError('');
    setText('sfl-rule-form-title', 'Edit ruleset');
    var titleInput = $('sfl-rule-title');
    var roleInput = $('sfl-rule-role');
    var startInput = $('sfl-rule-start');
    var endInput = $('sfl-rule-end');
    var usesInput = $('sfl-rule-uses');
    var placesInput = $('sfl-rule-places');
    if (titleInput) titleInput.value = ruleset.title;
    if (roleInput) roleInput.value = ruleset.role;
    if (startInput) startInput.value = ruleset.startDate;
    if (endInput) endInput.value = ruleset.endDate;
    if (usesInput) usesInput.value = ruleset.allowedUses;
    if (placesInput) placesInput.value = ruleset.allowedPlaces;
    var deleteButton = $('sfl-rule-delete');
    if (deleteButton) deleteButton.hidden = false;
    var card = $('sfl-rule-form-card');
    if (card) card.hidden = false;
    if (titleInput && typeof titleInput.focus === 'function') titleInput.focus();
    if (card && typeof card.scrollIntoView === 'function') card.scrollIntoView({ block: 'nearest' });
  }

  function saveRuleset() {
    if (!canManageRules() || ui.ruleBusy) return;
    var titleInput = $('sfl-rule-title');
    var roleInput = $('sfl-rule-role');
    var startInput = $('sfl-rule-start');
    var endInput = $('sfl-rule-end');
    var usesInput = $('sfl-rule-uses');
    var placesInput = $('sfl-rule-places');
    var title = text(titleInput ? titleInput.value : '').slice(0, 120);
    var role = text(roleInput ? roleInput.value : '').slice(0, 80);
    var startDate = normalizeDateKey(startInput ? startInput.value : '');
    var endDate = normalizeDateKey(endInput ? endInput.value : '');
    var allowedUses = String(usesInput ? usesInput.value : '').trim().slice(0, MAX_RULE_USES_LENGTH);
    var allowedPlaces = String(placesInput ? placesInput.value : '').trim().slice(0, MAX_RULE_PLACES_LENGTH);

    if (!title) {
      showRuleError('Add a title for this ruleset.');
      if (titleInput) titleInput.focus();
      return;
    }
    if (!startDate) {
      showRuleError('Pick a start date.');
      if (startInput) startInput.focus();
      return;
    }
    if (!endDate) {
      showRuleError('Pick an end date.');
      if (endInput) endInput.focus();
      return;
    }
    if (startDate > endDate) {
      showRuleError('The start date must be on or before the end date.');
      if (endInput) endInput.focus();
      return;
    }
    if (!allowedUses && !allowedPlaces) {
      showRuleError('Add at least one allowed use or one allowed place.');
      if (usesInput) usesInput.focus();
      return;
    }

    var wasEditing = !!ui.ruleEditId;
    var timestamp = nowIso();
    if (wasEditing) {
      var existing = findRuleset(ui.ruleEditId);
      if (!existing) {
        closeRuleForm();
        renderRules();
        return;
      }
      existing.title = title;
      existing.role = role;
      existing.startDate = startDate;
      existing.endDate = endDate;
      existing.allowedUses = allowedUses;
      existing.allowedPlaces = allowedPlaces;
      existing.updatedAt = timestamp;
      existing.updatedBy = ui.userName;
      clearAuditsForRuleset(existing.id);
    } else {
      if (state.rulesets.length >= MAX_RULESETS) {
        showRuleError('You can add up to ' + MAX_RULESETS + ' rulesets.');
        return;
      }
      state.rulesets.push({
        id: makeRulesetId(),
        title: title,
        role: role,
        startDate: startDate,
        endDate: endDate,
        allowedUses: allowedUses,
        allowedPlaces: allowedPlaces,
        createdAt: timestamp,
        createdBy: ui.userName,
        updatedAt: timestamp,
        updatedBy: ui.userName
      });
    }

    state.rulesets.sort(compareRulesetsAscending);
    closeRuleForm();
    renderAll();
    markDirty();
    saveNow();
    notify(wasEditing ? 'Ruleset updated.' : 'Ruleset added.', 'success');
  }

  function handleRuleDelete() {
    if (!canManageRules() || !ui.ruleEditId) return;
    if (!ui.ruleDeleteArmed) {
      ui.ruleDeleteArmed = true;
      var deleteButton = $('sfl-rule-delete');
      if (deleteButton) {
        deleteButton.textContent = 'Tap again to delete';
        deleteButton.classList.add('is-armed');
      }
      ui.ruleDeleteTimer = setTimeout(resetRuleDeleteArm, 3200);
      return;
    }
    var rulesetId = ui.ruleEditId;
    state.rulesets = state.rulesets.filter(function (ruleset) { return ruleset.id !== rulesetId; });
    clearAuditsForRuleset(rulesetId);
    closeRuleForm();
    renderAll();
    markDirty();
    saveNow();
    notify('Ruleset deleted.', 'success');
  }

  function handleRulesViewClick(event) {
    var target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    var tabButton = target.closest('[data-rules-tab]');
    if (tabButton) {
      setRulesTab(tabButton.getAttribute('data-rules-tab'));
      return;
    }
    if (target.closest('#sfl-new-ruleset')) {
      openNewRuleset();
      return;
    }
    var editButton = target.closest('[data-rule-edit]');
    if (editButton) {
      openEditRuleset(editButton.getAttribute('data-rule-edit'));
      return;
    }
    if (target.closest('#sfl-recheck-payments')) {
      recheckPayments();
    }
  }

  function handlePersonRoleChange() {
    if (!canManageRules()) {
      renderPersonSettings();
      return;
    }
    var input = $('sfl-person-role');
    var newRole = text(input ? input.value : '').slice(0, 80);
    if (newRole === state.personRole) return;
    state.personRole = newRole;
    state.entries.forEach(function (entry) { entry.audit = null; });
    renderAll();
    markDirty();
    saveNow();
    notify('Person role updated. Payments will be checked against the new role rules.', 'success');
  }

  /* ── Permissions ─────────────────────────────────── */

  function readOnlyNow() {
    try {
      return typeof tool.isReadOnly === 'function' ? !!tool.isReadOnly() : false;
    } catch (error) {
      return false;
    }
  }

  function canEdit() {
    return !ui.readOnly;
  }

  function canAttemptUpload() {
    return typeof tool.requestUpload === 'function' && !ui.uploadBlocked;
  }

  function pdfExportAllowed() {
    return paramFlag('allowExportPdf', false) && typeof tool.requestExportPdf === 'function';
  }

  function aiAvailable() {
    return paramFlag('allowAi', true) && typeof tool.requestAI === 'function';
  }

  function visionAvailable() {
    return typeof tool.requestAIVision === 'function';
  }

  function fileBinaryAvailable() {
    return typeof tool.requestFileBinary === 'function';
  }

  function fileContentAvailable() {
    return typeof tool.requestFileContent === 'function';
  }

  /* ── Save state and staging ──────────────────────── */

  function setSaveState(kind) {
    var element = $('sfl-save-state');
    if (!element) return;
    var states = {
      idle: ['Not saved yet', 'is-idle'],
      unsaved: ['Unsaved changes', 'is-unsaved'],
      saving: ['Saving...', 'is-saving'],
      saved: ['Saved', 'is-saved'],
      staged: ['Draft - use Save', 'is-staged'],
      error: ['Could not save', 'is-error']
    };
    var picked = states[kind] || states.idle;
    element.textContent = picked[0];
    element.className = 'sfl-save ' + picked[1];
  }

  function warnOnceStaged() {
    if (ui.warnedStaged) return;
    ui.warnedStaged = true;
    notify('Your changes are kept in this form. Click Save in the CMS to store them.', 'info');
  }

  function requestParentSave() {
    if (typeof tool.requestSave !== 'function') {
      setSaveState('staged');
      warnOnceStaged();
      return;
    }
    var sequence = ++ui.saveSeq;
    try {
      tool.requestSave(function (error, ok) {
        if (sequence !== ui.saveSeq) return;
        if (error || !ok) {
          setSaveState('staged');
          warnOnceStaged();
        } else {
          setSaveState('saved');
        }
      });
    } catch (error) {
      setSaveState('staged');
      warnOnceStaged();
    }
  }

  function saveNow() {
    if (ui.saveTimer) {
      clearTimeout(ui.saveTimer);
      ui.saveTimer = null;
    }
    if (!canEdit() || !ui.booted) return;

    var value = buildSaveValue();
    var signature = signatureOf(value);
    if (!signature) {
      setSaveState('error');
      return;
    }
    if (signature === ui.lastStagedSignature) {
      ui.dirty = false;
      setSaveState('saved');
      return;
    }

    var json = safeJson(value);
    if (json.length > SIZE_WARN_CHARS && !ui.warnedSize) {
      ui.warnedSize = true;
      notify('This log is getting very large. Fewer or smaller receipts keep it saving quickly.', 'warning');
    }

    ui.lastStagedSignature = signature;
    ui.dirty = false;
    try {
      tool.setValue(value);
      ui.hasStoredValue = true;
    } catch (error) {
      ui.dirty = true;
      setSaveState('error');
      return;
    }
    setSaveState('saving');
    requestParentSave();
  }

  function markDirty() {
    if (!canEdit()) return;
    ui.dirty = true;
    ui.saveSeq += 1;
    setSaveState('unsaved');
    if (ui.saveTimer) clearTimeout(ui.saveTimer);
    ui.saveTimer = setTimeout(saveNow, SAVE_DEBOUNCE_MS);
  }

  function flushPendingSave() {
    if (!ui.dirty || !canEdit()) return;
    saveNow();
  }

  /* ── External value changes ──────────────────────── */

  function showExternalBanner(show) {
    var banner = $('sfl-external');
    if (!banner) return;
    banner.hidden = !show;
  }

  function applyValue(rawValue) {
    closeForm(true);
    closeRuleForm();
    var nextState = normalizeValue(rawValue);
    nextState.year = nextState.year || state.year || resolveInitialYear(0, null);
    state = nextState;
    ui.lastStagedSignature = signatureOf(rawValue);
    ui.hasStoredValue = rawValue != null;
    ui.dirty = false;
    ui.pendingExternal = undefined;
    showExternalBanner(false);
    renderAll();
    setSaveState(rawValue == null ? 'idle' : 'saved');
  }

  function handleIncomingValue(rawValue) {
    var signature = signatureOf(rawValue);
    if (signature === ui.lastStagedSignature) return;

    if (ui.dirty || ui.formOpen) {
      ui.pendingExternal = rawValue;
      showExternalBanner(true);
      return;
    }
    applyValue(rawValue);
  }

  function applyPendingExternal() {
    if (ui.pendingExternal === undefined) {
      showExternalBanner(false);
      return;
    }
    var pending = ui.pendingExternal;
    ui.pendingExternal = undefined;
    applyValue(pending);
    notify('Loaded the latest version of this log.', 'success');
  }

  /* ── Tabs and filters ────────────────────────────── */

  function switchTab(tabName) {
    if (tabName === 'audit' && !canViewAudit()) tabName = 'log';
    ui.activeTab = tabName === 'settings'
      ? 'settings'
      : (tabName === 'rules' ? 'rules' : (tabName === 'audit' ? 'audit' : 'log'));
    var tabs = { log: $('sfl-tab-log'), rules: $('sfl-tab-rules'), audit: $('sfl-tab-audit'), settings: $('sfl-tab-settings') };
    var views = { log: $('sfl-view-log'), rules: $('sfl-view-rules'), audit: $('sfl-view-audit'), settings: $('sfl-view-settings') };
    Object.keys(tabs).forEach(function (key) {
      var active = key === ui.activeTab;
      var button = tabs[key];
      var view = views[key];
      if (button) {
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      if (view) view.hidden = !active;
    });
    if (ui.activeTab === 'rules') renderRules();
    if (ui.activeTab === 'audit') renderAudit();
    requestResize();
  }

  function setFilter(filterName) {
    if (ui.formOpen && ui.editEntryId) {
      notify('Save or cancel this entry before changing the filter.', 'info');
      return;
    }
    ui.filter = filterName === 'in' || filterName === 'out' ? filterName : 'all';
    $$('.sfl-filter').forEach(function (button) {
      var isActive = button.getAttribute('data-filter') === ui.filter;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
    renderLog();
  }

  /* ── Rendering ───────────────────────────────────── */

  function renderAll() {
    renderSummary();
    renderCurrencyLabels();
    renderLog();
    renderRules();
    renderAudit();
    renderSettings();
    syncDateBounds();
    updateFootText();
    requestResize();
  }

  function syncDateBounds() {
    var dateInput = $('sfl-date');
    if (!dateInput) return;
    dateInput.min = state.year + '-01-01';
    dateInput.max = state.year + '-12-31';
  }

  function setText(id, value) {
    var element = $(id);
    if (element) element.textContent = value;
  }

  function renderSummary() {
    var totals = computeTotals(state.entries);
    var card = $('sfl-balance-card');
    var balanceValue = $('sfl-balance-value');
    var note = $('sfl-balance-note');

    if (balanceValue) balanceValue.textContent = formatMoney(totals.balanceCents);
    setText('sfl-total-in', formatMoney(totals.inCents));
    setText('sfl-total-out', formatMoney(totals.outCents));

    if (card) card.classList.toggle('is-negative', totals.balanceCents < 0);
    if (note) {
      if (totals.balanceCents < 0) {
        note.hidden = false;
        note.textContent = 'The fund is over by ' + formatMoney(Math.abs(totals.balanceCents)) + '.';
      } else {
        note.hidden = true;
        note.textContent = '';
      }
    }
  }

  function renderCurrencyLabels() {
    var symbolElement = $('sfl-currency');
    if (symbolElement) symbolElement.textContent = currencySymbol();
    setText('sfl-set-currency', 'Currency: ' + currencyCode());
  }

  function renderLog() {
    var totals = computeTotals(state.entries);
    setText('sfl-log-title', state.year + ' fund log');
    setText('sfl-log-sub', totals.count === 0
      ? 'No entries yet'
      : totals.count + (totals.count === 1 ? ' entry' : ' entries'));

    var noReceipts = $('sfl-no-receipts');
    if (noReceipts) {
      if (totals.missingReceipt > 0) {
        noReceipts.hidden = false;
        noReceipts.textContent = totals.missingReceipt === 1
          ? '1 payment has no document. Tap it to open the entry.'
          : totals.missingReceipt + ' payments have no document. Tap one to open the entry.';
      } else {
        noReceipts.hidden = true;
        noReceipts.textContent = '';
      }
    }

    var auditCountsValue = auditCounts();
    var auditBanner = $('sfl-audit-banner');
    if (auditBanner) {
      if (auditCountsValue.flagged > 0) {
        auditBanner.hidden = false;
        auditBanner.textContent = auditCountsValue.flagged === 1
          ? '1 payment is marked to be audited. Review it against the Use of Funds rules.'
          : auditCountsValue.flagged + ' payments are marked to be audited. Review them against the Use of Funds rules.';
      } else {
        auditBanner.hidden = true;
        auditBanner.textContent = '';
      }
    }

    var filteredEntries = state.entries.filter(function (entry) {
      if (ui.filter === 'all') return true;
      return entry.type === ui.filter;
    });

    var entriesHost = $('sfl-entries');
    if (entriesHost) {
      if (filteredEntries.length) {
        entriesHost.innerHTML = buildMonthGroupsHtml(filteredEntries);
      } else {
        entriesHost.innerHTML = '';
      }
    }
    renderEmptyState(filteredEntries.length, totals.count);
    syncFormPlacement();
  }

  function renderEmptyState(filteredCount, totalCount) {
    var emptyStateElement = $('sfl-empty');
    if (!emptyStateElement) return;
    var title = $('sfl-empty-title');
    var message = $('sfl-empty-text');
    if (filteredCount > 0) {
      emptyStateElement.hidden = true;
      return;
    }
    emptyStateElement.hidden = false;
    if (totalCount === 0) {
      if (title) title.textContent = 'No entries yet';
      if (message) {
        message.innerHTML = 'When the fund is topped up, tap <strong>Money received</strong>. When you pay for something, tap <strong>New payment</strong> and add its document if you have one.';
      }
      return;
    }
    if (title) title.textContent = 'Nothing in this view';
    if (message) {
      message.textContent = ui.filter === 'in'
        ? 'There are no money-in entries in this year. Switch to All to see every entry.'
        : 'There are no payments in this year. Switch to All to see every entry.';
    }
  }

  function buildMonthGroupsHtml(entries) {
    var descending = entries.slice().sort(compareEntriesDescending);
    var monthlyCounts = {};
    descending.forEach(function (entry) {
      var monthKey = entry.date.slice(0, 7);
      monthlyCounts[monthKey] = (monthlyCounts[monthKey] || 0) + 1;
    });

    var balances = runningBalancesById();
    var html = '';
    var currentMonth = '';
    descending.forEach(function (entry) {
      var monthKey = entry.date.slice(0, 7);
      if (monthKey !== currentMonth) {
        if (currentMonth) html += '</div>';
        currentMonth = monthKey;
        var count = monthlyCounts[monthKey];
        html += '<div class="sfl-month">' +
          '<h3 class="sfl-month-title"><span>' + escHtml(formatMonthLabel(entry.date)) + '</span>' +
          '<span class="sfl-month-total">' + count + (count === 1 ? ' entry' : ' entries') + '</span></h3>';
      }
      html += buildEntryHtml(entry, balances[entry.id]);
    });
    if (currentMonth) html += '</div>';
    return html;
  }

  function buildEntryHtml(entry, runningBalanceCents) {
    var isIn = entry.type === 'in';
    var note = entry.note || (isIn ? 'Money received' : 'Payment');
    var metaParts = [escHtml(formatDateShort(entry.date))];
    if (isIn) {
      metaParts.push(moneyReceivedMethodLabel(entry.moneyReceivedMethod));
      metaParts.push(entry.moneyReceivedType === 'reimbursement' ? 'Reimbursement' : 'Upfront');
      metaParts.push(entry.receipt
        ? '<span class="is-ok">Document attached</span>'
        : 'No document');
    } else {
      metaParts.push(entry.receipt
        ? '<span class="is-ok">Document attached</span>'
        : '<span class="is-warn">No document</span>');
      if (entry.receiptVendor) metaParts.push('Vendor: ' + escHtml(entry.receiptVendor));
      if (entry.receiptTotalCents > 0) metaParts.push('Document total ' + escHtml(formatMoney(entry.receiptTotalCents)));
      if (entry.audit && entry.audit.status === 'to_audit') {
        metaParts.push('<span class="sfl-audit-badge">To be audited</span>');
      }
    }
    if (entry.createdBy) metaParts.push('by ' + escHtml(entry.createdBy));
    if (typeof runningBalanceCents === 'number') {
      metaParts.push('balance ' + escHtml(formatMoney(runningBalanceCents)));
    }
    var ariaLabel = (isIn ? 'Money received' : 'Payment') + ' on ' + formatDateShort(entry.date) +
      ': ' + note + ', ' + formatMoney(entry.amountCents) + '. Open details.';
    var isEditing = ui.formOpen && ui.editEntryId === entry.id;

    var entryHtml = '<button type="button" class="sfl-entry' + (isEditing ? ' is-editing' : '') + '" data-entry-id="' + escHtml(entry.id) + '" aria-label="' + escHtml(ariaLabel) + '">' +
      '<span class="sfl-entry-main">' +
        '<span class="sfl-entry-icon ' + (isIn ? 'is-in' : 'is-out') + '" aria-hidden="true">' + (isIn ? '+' : '−') + '</span>' +
        '<span class="sfl-entry-body">' +
          '<span class="sfl-entry-note">' + escHtml(note) + '</span>' +
          '<span class="sfl-entry-meta">' + metaParts.join(' · ') + '</span>' +
        '</span>' +
        '<span class="sfl-entry-amount ' + (isIn ? 'is-in' : 'is-out') + '">' + (isIn ? '+' : '−') + escHtml(formatMoney(entry.amountCents)) + '</span>' +
      '</span>' +
    '</button>';

    if (isEditing) {
      entryHtml += '<div class="sfl-inline-form-slot" data-inline-form-for="' + escHtml(entry.id) + '"></div>';
    }
    return entryHtml;
  }

  function renderSettings() {
    var totals = computeTotals(state.entries);
    setText('sfl-sum-in', formatMoney(totals.inCents));
    setText('sfl-sum-out', formatMoney(totals.outCents));
    setText('sfl-sum-count', String(totals.count));

    var missingChip = $('sfl-sum-missing-chip');
    if (missingChip) {
      if (totals.missingReceipt > 0) {
        missingChip.hidden = false;
        setText('sfl-sum-missing', String(totals.missingReceipt));
        setText('sfl-sum-missing-label', totals.missingReceipt === 1
          ? 'payment without a document'
          : 'payments without a document');
      } else {
        missingChip.hidden = true;
      }
    }

    var yearInput = $('sfl-year');
    var yearLock = $('sfl-year-lock');
    var yearHint = $('sfl-year-hint');
    var yearLocked = state.entries.length > 0;
    if (yearInput) {
      yearInput.value = String(state.year);
      yearInput.disabled = ui.readOnly || yearLocked;
    }
    if (yearLock) yearLock.hidden = !yearLocked;
    if (yearHint) {
      yearHint.textContent = yearLocked
        ? 'This log already has entries, so its year is locked. One log covers one year.'
        : 'One log covers one year. Pick the year before you add entries.';
    }

    var pdfButton = $('sfl-export-pdf');
    var pdfHint = $('sfl-export-pdf-hint');
    if (pdfButton) pdfButton.disabled = !pdfExportAllowed() || ui.exportBusy || state.entries.length === 0;
    if (pdfHint) {
      pdfHint.textContent = pdfExportAllowed()
        ? 'PDF opens a print-ready page; choose Save as PDF in the print dialog.'
        : 'PDF export is not enabled for this field. Set Allow PDF export to yes to use it.';
    }

    renderPersonSettings();
  }

  function auditCounts() {
    var flagged = 0;
    var checked = 0;
    state.entries.forEach(function (entry) {
      if (entry.type !== 'out' || !entry.audit) return;
      if (entry.audit.status === 'to_audit') flagged += 1;
      if (entry.audit.status === 'to_audit' || entry.audit.status === 'clear') checked += 1;
    });
    return { flagged: flagged, checked: checked };
  }

  function renderRules() {
    var manageAllowed = canManageRules();
    var manageTab = $('sfl-rules-manage-tab');
    if (manageTab) manageTab.hidden = !manageAllowed;
    if (!manageAllowed && ui.rulesTab === 'manage') ui.rulesTab = 'active';
    if (!manageAllowed) closeRuleForm();

    var roleLine = $('sfl-rules-role');
    if (roleLine) {
      if (state.personRole) {
        roleLine.innerHTML = 'Person role: <strong>' + escHtml(state.personRole) + '</strong>' +
          (manageAllowed ? ' · Change it in Settings.' : '');
      } else {
        roleLine.innerHTML = 'Person role: <strong>not set</strong> · ' +
          (manageAllowed ? 'Set it in Settings so role-specific rules can match.' : 'Ask an administrator to set it.');
      }
    }

    renderRulesActivePane();
    renderRulesPastPane();
    renderRulesManageList();
    updateRulesTabs();
  }

  function updateRulesTabs() {
    $$('[data-rules-tab]').forEach(function (button) {
      var active = button.getAttribute('data-rules-tab') === ui.rulesTab;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    var activePane = $('sfl-rules-active');
    var pastPane = $('sfl-rules-past');
    var managePane = $('sfl-rules-manage');
    if (activePane) activePane.hidden = ui.rulesTab !== 'active';
    if (pastPane) pastPane.hidden = ui.rulesTab !== 'past';
    if (managePane) managePane.hidden = ui.rulesTab !== 'manage';
  }

  function setRulesTab(tabName) {
    if (tabName === 'manage' && !canManageRules()) return;
    ui.rulesTab = tabName === 'past' ? 'past' : (tabName === 'manage' ? 'manage' : 'active');
    renderRules();
    requestResize();
  }

  function renderRulesActivePane() {
    var host = $('sfl-rules-active');
    if (!host) return;
    var active = todayRuleset();
    var upcoming = upcomingRulesetsForRole();
    var counts = auditCounts();
    var html = '';

    if (active) {
      html += rulesetCardHtml(active, 'active');
    } else {
      html += '<div class="sfl-empty-rules">' + escHtml(emptyRulesMessage()) + '</div>';
    }

    if (upcoming.length) {
      html += '<h2 class="sfl-section-title">Upcoming rules</h2>';
      html += upcoming.map(function (ruleset) {
        return rulesetCardHtml(ruleset, 'upcoming');
      }).join('');
    }

    html += auditSummaryHtml(counts);
    host.innerHTML = html;
  }

  function emptyRulesMessage() {
    if (!state.rulesets.length) {
      return canManageRules()
        ? 'No Use of Funds rules yet. Add the first ruleset in Manage rules.'
        : 'No Use of Funds rules have been set up yet. Ask an administrator.';
    }
    if (!state.personRole) {
      return canManageRules()
        ? 'No rules match because the person role is not set. Set it in Settings.'
        : 'No rules match because the person role is not set. Ask an administrator.';
    }
    return 'No rules are active today for this role.';
  }

  function rulesetCardHtml(ruleset, status) {
    var statusBadge = '';
    if (status === 'active') {
      statusBadge = '<span class="sfl-badge is-active">Active today</span>';
    } else if (status === 'upcoming') {
      statusBadge = '<span class="sfl-badge is-upcoming">Starts ' + escHtml(formatDateMedium(ruleset.startDate)) + '</span>';
    } else {
      statusBadge = '<span class="sfl-badge is-past">Past</span>';
    }
    var roleBadge = ruleset.role
      ? '<span class="sfl-badge">' + escHtml(ruleset.role) + '</span>'
      : '<span class="sfl-badge">All roles</span>';

    return '<article class="sfl-ruleset-card">' +
      '<div class="sfl-ruleset-head">' +
        '<h3 class="sfl-ruleset-title">' + escHtml(ruleset.title) + '</h3>' +
        '<div class="sfl-ruleset-badges">' + statusBadge + roleBadge + '</div>' +
      '</div>' +
      '<p class="sfl-ruleset-period">' + escHtml(formatRulesPeriod(ruleset)) + '</p>' +
      '<div class="sfl-ruleset-section">' +
        '<h4>What the fund can pay for</h4>' +
        bulletsHtml(linesFromText(ruleset.allowedUses), 'Not specified.') +
      '</div>' +
      '<div class="sfl-ruleset-section">' +
        '<h4>Where payments can be made</h4>' +
        bulletsHtml(linesFromText(ruleset.allowedPlaces), 'Not specified.') +
      '</div>' +
    '</article>';
  }

  function auditSummaryHtml(counts) {
    var html = '<div class="sfl-audit-summary">' +
      '<p class="sfl-audit-summary-title">Payment checks</p>';

    if (!aiAvailable()) {
      html += '<p class="sfl-audit-summary-text">AI checks are off. Enable AI in the field settings to check payments against these rules.</p>';
    } else if (!state.rulesets.length) {
      html += '<p class="sfl-audit-summary-text">No rules are configured yet, so payments cannot be checked.</p>';
    } else {
      var pending = paymentsToAudit().length;
      html += '<p class="sfl-audit-summary-text">';
      if (counts.flagged) {
        html += counts.flagged + (counts.flagged === 1 ? ' payment is' : ' payments are') + ' marked to be audited. ';
      } else if (counts.checked) {
        html += 'Checked payments look allowed. ';
      } else {
        html += 'No payments have been checked yet. ';
      }
      if (pending) {
        html += pending + (pending === 1 ? ' payment needs' : ' payments need') + ' a check against the current rules.';
      } else {
        html += 'All payments are checked against the current rules.';
      }
      html += '</p>';
      if (canManageRules() && pending) {
        html += '<button type="button" class="sfl-btn" id="sfl-recheck-payments"' +
          (ui.auditBusy ? ' disabled' : '') + '>Check ' + pending + (pending === 1 ? ' payment' : ' payments') + '</button>';
      }
    }

    if (ui.auditBusy) {
      html += '<span class="sfl-audit-progress">Checking ' + ui.auditProgress.done + ' of ' + ui.auditProgress.total + '...</span>';
    }
    html += '</div>';
    return html;
  }

  function renderRulesPastPane() {
    var host = $('sfl-rules-past');
    if (!host) return;
    var past = pastRulesetsForRole();
    host.innerHTML = past.length
      ? past.map(function (ruleset) { return rulesetCardHtml(ruleset, 'past'); }).join('')
      : '<div class="sfl-empty-rules">No past rules for this role.</div>';
  }

  function listStatusOfRuleset(ruleset) {
    if (!roleMatchesRuleset(ruleset)) return 'Other role';
    var todayKey = todayDateKey();
    if (ruleset.startDate > todayKey) return 'Upcoming';
    if (ruleset.endDate < todayKey) return 'Past';
    return 'Active';
  }

  function renderRulesManageList() {
    var host = $('sfl-rules-manage-list');
    if (!host) return;
    if (!canManageRules()) {
      host.innerHTML = '';
      return;
    }
    if (!state.rulesets.length) {
      host.innerHTML = '<div class="sfl-empty-rules">No rulesets yet. Add the first one.</div>';
      return;
    }
    var sorted = state.rulesets.slice().sort(function (rulesetA, rulesetB) {
      if (rulesetA.startDate !== rulesetB.startDate) return rulesetA.startDate < rulesetB.startDate ? 1 : -1;
      return rulesetA.title < rulesetB.title ? -1 : 1;
    });
    host.innerHTML = sorted.map(function (ruleset) {
      var roleLabel = ruleset.role || 'All roles';
      return '<div class="sfl-manage-row">' +
        '<div class="sfl-manage-main">' +
          '<span class="sfl-manage-title">' + escHtml(ruleset.title) + '</span>' +
          '<span class="sfl-manage-meta">' + escHtml(roleLabel) + ' · ' + escHtml(formatRulesPeriod(ruleset)) + ' · ' + escHtml(listStatusOfRuleset(ruleset)) + '</span>' +
        '</div>' +
        '<button type="button" class="sfl-btn" data-rule-edit="' + escHtml(ruleset.id) + '">Edit</button>' +
      '</div>';
    }).join('');
  }

  function renderPersonSettings() {
    var input = $('sfl-person-role');
    if (input) {
      input.value = state.personRole;
      input.disabled = !canManageRules() || ui.readOnly;
    }
    var hint = $('sfl-person-role-hint');
    if (hint) {
      hint.textContent = canManageRules()
        ? 'Role-specific Use of Funds rulesets apply to this role. Update it when the person role changes.'
        : 'Only an admin can change the person role.';
    }
    var aiStatus = $('sfl-ai-status');
    if (aiStatus) {
      var aiOn = aiAvailable();
      aiStatus.className = 'sfl-meta-line sfl-ai-status ' + (aiOn ? 'is-on' : 'is-off');
      aiStatus.textContent = aiOn
        ? 'AI receipt reading and payment checks: on. Receipt images also need AI vision; PDFs need file content reading.'
        : 'AI receipt reading and payment checks: off. Set Allow AI to yes and enable AI in the field settings.';
    }
  }

  /* ── Audit tab ───────────────────────────────────── */

  function isDocumentAmountMismatch(entry) {
    return entry.type === 'out' && !!entry.receipt && entry.receiptTotalCents > 0 && entry.receiptTotalCents !== entry.amountCents;
  }

  function auditMetrics() {
    var payments = state.entries.filter(function (entry) { return entry.type === 'out'; });
    var noDocument = payments.filter(function (entry) { return !entry.receipt; });
    var amountMismatch = payments.filter(isDocumentAmountMismatch);
    var outsideRules = payments.filter(function (entry) {
      return !!entry.audit && entry.audit.status === 'to_audit';
    });
    var checked = payments.filter(function (entry) { return !!entry.audit; });
    var pending = paymentsToAudit();
    return {
      payments: payments,
      noDocument: noDocument,
      amountMismatch: amountMismatch,
      outsideRules: outsideRules,
      checked: checked,
      pending: pending
    };
  }

  function auditEntryRowHtml(entry, showReason, showAmountComparison) {
    var score = entry.audit && typeof entry.audit.irrelevancyScore === 'number'
      ? entry.audit.irrelevancyScore
      : null;
    var scoreClass = '';
    if (score !== null) {
      if (score <= 40) scoreClass = ' is-ok';
      else if (score >= 70) scoreClass = ' is-danger';
    }
    var metaParts = [formatDateShort(entry.date), entry.receipt ? 'Document attached' : 'No document'];
    if (entry.receiptVendor) metaParts.push(entry.receiptVendor);
    if (score !== null) metaParts.push('Irrelevancy ' + score + '/100');
    if (showAmountComparison && entry.receiptTotalCents > 0) {
      metaParts.push('Amount ' + formatMoney(entry.amountCents) + ' vs document ' + formatMoney(entry.receiptTotalCents));
    }
    if (showReason && entry.audit && entry.audit.reason) metaParts.push(entry.audit.reason);
    return '<button type="button" class="sfl-audit-entry" data-audit-entry="' + escHtml(entry.id) + '">' +
      '<span class="sfl-audit-score' + scoreClass + '">' + (score === null ? 'n/a' : score) + '</span>' +
      '<span class="sfl-audit-entry-main">' +
        '<span class="sfl-audit-entry-title">' + escHtml(entry.note || 'Payment') + '</span>' +
        '<span class="sfl-audit-entry-meta">' + metaParts.map(escHtml).join(' · ') + '</span>' +
      '</span>' +
      '<span class="sfl-audit-entry-amount">' + escHtml(formatMoney(entry.amountCents)) + '</span>' +
    '</button>';
  }

  function auditSectionHtml(title, entries, emptyText, showReason, showAmountComparison) {
    var rows = entries.map(function (entry) {
      return auditEntryRowHtml(entry, showReason, showAmountComparison);
    }).join('');
    return '<details class="sfl-audit-group"' + (entries.length ? ' open' : '') + '>' +
      '<summary><span>' + escHtml(title) + '</span><span class="sfl-audit-group-count">' + entries.length + '</span></summary>' +
      (rows || '<p class="sfl-audit-empty">' + escHtml(emptyText) + '</p>') +
    '</details>';
  }

  function auditStatHtml(key, label, value, tone) {
    return '<div class="sfl-audit-stat' + (tone ? ' ' + tone : '') + '" data-audit-stat="' + escHtml(key) + '">' +
      '<span class="sfl-audit-stat-value">' + value + '</span>' +
      '<span class="sfl-audit-stat-label">' + escHtml(label) + '</span>' +
    '</div>';
  }

  function renderAudit() {
    var tabButton = $('sfl-tab-audit');
    if (tabButton) tabButton.hidden = !canViewAudit();
    var host = $('sfl-audit-content');
    if (!host) return;
    if (!canViewAudit()) {
      host.innerHTML = '';
      if (ui.activeTab === 'audit') switchTab('log');
      return;
    }

    var metrics = auditMetrics();
    var paymentsNewestFirst = metrics.payments.slice().reverse();
    var html = '';

    if (!aiAvailable()) {
      html += '<p class="sfl-audit-empty">AI checks are off. Document counts still work; rule relevance and irrelevancy groups need AI.</p>';
    }

    html += '<div class="sfl-audit-stats">' +
      auditStatHtml('payments', 'Payments', metrics.payments.length, '') +
      auditStatHtml('no-document', 'No document', metrics.noDocument.length, metrics.noDocument.length ? 'is-warn' : 'is-ok') +
      auditStatHtml('amount-mismatch', 'Document amount differs', metrics.amountMismatch.length, metrics.amountMismatch.length ? 'is-warn' : 'is-ok') +
      auditStatHtml('outside-rules', 'Outside rules', metrics.outsideRules.length, metrics.outsideRules.length ? 'is-danger' : 'is-ok') +
      auditStatHtml('checked', 'Checked', metrics.checked.length, '') +
      auditStatHtml('pending', 'Pending checks', metrics.pending.length, metrics.pending.length ? 'is-warn' : 'is-ok') +
    '</div>';

    html += '<div class="sfl-audit-toolbar">';
    if (!aiAvailable()) {
      html += '<span class="sfl-field-hint">Enable AI in the field settings to score rule relevance.</span>';
    } else if (metrics.pending.length) {
      html += '<button type="button" class="sfl-btn" id="sfl-audit-recheck"' + (ui.auditBusy ? ' disabled' : '') + '>Check ' + metrics.pending.length + (metrics.pending.length === 1 ? ' pending payment' : ' pending payments') + '</button>';
      html += '<span class="sfl-field-hint">At most ' + MAX_AUDIT_BATCH + ' payments per run.</span>';
    } else {
      html += '<span class="sfl-field-hint">All payments with a matching ruleset are checked.</span>';
    }
    if (ui.auditBusy) {
      html += '<span class="sfl-audit-progress">Checking ' + ui.auditProgress.done + ' of ' + ui.auditProgress.total + '...</span>';
    }
    html += '</div>';

    html += '<h2 class="sfl-section-title">Irrelevancy groups</h2>';
    html += '<p class="sfl-field-hint">0 means fully relevant and allowed by the rules; 100 means completely irrelevant or outside the rules. The score comes from the AI check.</p>';

    var buckets = [
      { label: '0-20 - relevant', min: 0, max: 20 },
      { label: '21-40 - mostly relevant', min: 21, max: 40 },
      { label: '41-60 - unclear', min: 41, max: 60 },
      { label: '61-80 - likely outside', min: 61, max: 80 },
      { label: '81-100 - irrelevant', min: 81, max: 100 }
    ];
    buckets.forEach(function (bucket) {
      var entries = paymentsNewestFirst.filter(function (entry) {
        var score = entry.audit && typeof entry.audit.irrelevancyScore === 'number'
          ? entry.audit.irrelevancyScore
          : null;
        if (score === null) return false;
        return score >= bucket.min && score <= bucket.max;
      });
      html += auditSectionHtml(bucket.label, entries, 'No payments in this group.', true, false);
    });

    var unscored = paymentsNewestFirst.filter(function (entry) {
      return !entry.audit || typeof entry.audit.irrelevancyScore !== 'number';
    });
    html += auditSectionHtml('Not scored yet', unscored, 'Every payment has an AI irrelevancy score.', false, false);

    html += '<h2 class="sfl-section-title">Documents and rules</h2>';
    html += auditSectionHtml('Payments without a document', metrics.noDocument, 'Every payment has a document.', false, false);
    html += auditSectionHtml('Document amount differs from payment', metrics.amountMismatch, 'No differences found.', false, true);
    html += auditSectionHtml('Outside the rules', metrics.outsideRules, 'No payment is marked to be audited.', true, false);

    host.innerHTML = html;
  }

  function openEntryFromAudit(entryId) {
    if (!findEntry(entryId)) return;
    if (ui.formOpen) closeForm(true);
    ui.filter = 'all';
    $$('.sfl-filter').forEach(function (button) {
      var isActive = button.getAttribute('data-filter') === 'all';
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
    switchTab('log');
    openEditEntry(entryId);
  }

  function handleAuditViewClick(event) {
    var target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    var entryButton = target.closest('[data-audit-entry]');
    if (entryButton) {
      openEntryFromAudit(entryButton.getAttribute('data-audit-entry'));
      return;
    }
    if (target.closest('#sfl-audit-recheck')) recheckPayments();
  }

  function updateFootText() {
    var foot = $('sfl-foot-text');
    if (!foot) return;
    foot.textContent = ui.readOnly
      ? 'View only. You do not have permission to change this log.'
      : 'Changes save automatically.';
  }

  /* ── Entry form ──────────────────────────────────── */

  function defaultDateForYear() {
    var todayKey = todayDateKey();
    if (yearOfDateKey(todayKey) === state.year) return todayKey;
    return state.year + '-01-01';
  }

  function setFieldError(fieldId, message) {
    var errorElement = $(fieldId + '-error');
    if (errorElement) {
      errorElement.hidden = !message;
      errorElement.textContent = message || '';
    }
    var input = $(fieldId);
    if (input && input.classList) input.classList.toggle('is-invalid', !!message);
  }

  function clearFormErrors() {
    setFieldError('sfl-amount', '');
    setFieldError('sfl-date', '');
    setFieldError('sfl-note', '');
    setFieldError('sfl-receipt', '');
    setFieldError('sfl-receipt-total', '');
  }

  function updateFormTexts() {
    var isIn = ui.formMode === 'in';
    var isEdit = !!ui.editEntryId;
    var titleElement = $('sfl-form-title');
    var leadElement = $('sfl-form-lead');
    var noteLabel = $('sfl-note-label');
    var noteInput = $('sfl-note');
    var noteHint = $('sfl-note-hint');

    if (titleElement) {
      if (ui.readOnly) titleElement.textContent = isIn ? 'Money received' : 'Payment details';
      else if (isEdit) titleElement.textContent = isIn ? 'Edit money received' : 'Edit payment';
      else titleElement.textContent = isIn ? 'Money received' : 'New payment';
    }
    if (leadElement) {
      leadElement.textContent = isIn
        ? (isEdit ? 'Update the money that came into the fund.' : 'Add money that came into the fund.')
        : (isEdit ? 'Update the payment and its document.' : 'Record the payment and add its document if you have one.');
    }
    if (noteLabel) noteLabel.textContent = isIn ? 'Where did it come from?' : 'What did you pay for?';
    if (noteInput) noteInput.placeholder = isIn ? 'For example: yearly fund from head office' : 'For example: snacks for the workshop';
    if (noteHint) noteHint.textContent = isIn
      ? 'A short description so the log makes sense later.'
      : 'A short description so the log makes sense later.';
  }

  function updateFormVisibility() {
    var isIn = ui.formMode === 'in';
    var isEdit = !!ui.editEntryId;
    var isReadOnly = ui.readOnly;

    var receiptBlock = $('sfl-receipt-block');
    if (receiptBlock) receiptBlock.hidden = false;
    var receivedTypeBlock = $('sfl-received-type-block');
    if (receivedTypeBlock) receivedTypeBlock.hidden = !isIn;
    var receivedMethodBlock = $('sfl-received-method-block');
    if (receivedMethodBlock) receivedMethodBlock.hidden = !isIn;
    var formBalance = $('sfl-form-balance');
    if (formBalance) formBalance.hidden = !isEdit || !ui.editEntryId;

    setHidden('sfl-form-save', isReadOnly);
    setHidden('sfl-form-cancel', isReadOnly);
    setHidden('sfl-form-delete', isReadOnly || !isEdit);

    var saveButton = $('sfl-form-save');
    if (saveButton) saveButton.textContent = isEdit ? 'Save changes' : 'Save';
    var cancelButton = $('sfl-form-cancel');
    if (cancelButton) cancelButton.textContent = 'Cancel';
  }

  function setHidden(id, hidden) {
    var element = $(id);
    if (element) element.hidden = !!hidden;
  }

  function setReceivedType(value) {
    var target = value === 'reimbursement' ? 'reimbursement' : 'upfront';
    $$('input[name="sfl-received-type"]').forEach(function (input) {
      input.checked = input.value === target;
    });
  }

  function selectedReceivedType() {
    var selected = document.querySelector('input[name="sfl-received-type"]:checked');
    return selected && selected.value === 'reimbursement' ? 'reimbursement' : 'upfront';
  }

  function normalizeMoneyReceivedMethod(value) {
    var method = text(value).toLowerCase();
    return MONEY_RECEIVED_METHODS.indexOf(method) === -1 ? 'cash' : method;
  }

  function moneyReceivedMethodLabel(value) {
    var method = normalizeMoneyReceivedMethod(value);
    if (method === 'cheque') return 'Cheque';
    if (method === 'e-transfer') return 'E-transfer';
    if (method === 'bank-transfer') return 'Bank transfer';
    if (method === 'card') return 'Card';
    if (method === 'other') return 'Other';
    return 'Cash';
  }

  function renderAuditBox(entry) {
    var box = $('sfl-audit-box');
    if (!box) return;
    if (!entry || entry.type !== 'out' || !entry.audit) {
      box.hidden = true;
      box.classList.remove('is-ok');
      return;
    }
    box.hidden = false;
    box.classList.toggle('is-ok', entry.audit.status === 'clear');
    setText('sfl-audit-box-title', entry.audit.status === 'to_audit' ? 'Marked to be audited' : 'Checked: looks allowed');
    setText('sfl-audit-box-reason', entry.audit.reason || '');
    var scoreElement = $('sfl-audit-box-score');
    if (scoreElement) {
      var hasScore = typeof entry.audit.irrelevancyScore === 'number';
      scoreElement.hidden = !hasScore;
      scoreElement.textContent = hasScore ? 'Irrelevancy ' + entry.audit.irrelevancyScore + ' / 100' : '';
    }
  }

  function openNewEntry(type) {
    if (!canEdit()) return;
    ui.formOpen = true;
    ui.formSeq += 1;
    ui.formMode = type === 'in' ? 'in' : 'out';
    ui.editEntryId = '';
    ui.formTouched = false;
    ui.formReceipt = null;
    ui.uploadBusy = false;
    ui.deleteArmed = false;
    resetDeleteArm();
    ui.extractBusy = false;
    ui.extractSeq += 1;
    ui.extractStatus = '';
    ui.extractStatusKind = '';
    ui.extractTargetUrl = '';
    ui.formReceiptExtractedAt = '';

    var amountInput = $('sfl-amount');
    var dateInput = $('sfl-date');
    var noteInput = $('sfl-note');
    var vendorInput = $('sfl-vendor');
    var receiptTotalInput = $('sfl-receipt-total');
    var methodSelect = $('sfl-received-method');
    syncDateBounds();
    if (amountInput) amountInput.value = '';
    if (dateInput) dateInput.value = defaultDateForYear();
    if (noteInput) noteInput.value = '';
    if (vendorInput) vendorInput.value = '';
    if (receiptTotalInput) receiptTotalInput.value = '';
    if (methodSelect) methodSelect.value = 'cash';
    setReceivedType('upfront');
    renderAuditBox(null);
    clearFormErrors();

    var card = $('sfl-form-card');
    if (card) card.hidden = false;
    updateFormTexts();
    updateFormVisibility();
    updateReceiptUi();
    updateFormReadOnly();
    setFormBalanceLine(null);
    returnFormHome();
    renderLog();
    focusAmount();

    requestResize();
    try {
      if (card && typeof card.scrollIntoView === 'function') card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } catch (error) {
      /* scrolling is a convenience */
    }
  }

  function openEditEntry(entryId) {
    var entry = findEntry(entryId);
    if (!entry) return;

    ui.formOpen = true;
    ui.formSeq += 1;
    ui.formMode = entry.type;
    ui.editEntryId = entry.id;
    ui.formTouched = false;
    ui.formReceipt = entry.receipt ? {
      url: entry.receipt.url,
      name: entry.receipt.name,
      type: entry.receipt.type,
      size: entry.receipt.size
    } : null;
    ui.uploadBusy = false;
    ui.deleteArmed = false;
    resetDeleteArm();
    ui.extractBusy = false;
    ui.extractSeq += 1;
    ui.extractStatus = '';
    ui.extractStatusKind = '';
    ui.extractTargetUrl = '';
    ui.formReceiptExtractedAt = entry.receiptExtractedAt || '';

    var amountInput = $('sfl-amount');
    var dateInput = $('sfl-date');
    var noteInput = $('sfl-note');
    var vendorInput = $('sfl-vendor');
    var receiptTotalInput = $('sfl-receipt-total');
    var methodSelect = $('sfl-received-method');
    syncDateBounds();
    if (amountInput) amountInput.value = formatAmountForInput(entry.amountCents);
    if (dateInput) dateInput.value = entry.date;
    if (noteInput) noteInput.value = entry.note;
    if (vendorInput) vendorInput.value = entry.receiptVendor || '';
    if (receiptTotalInput) receiptTotalInput.value = entry.receiptTotalCents > 0 ? formatAmountForInput(entry.receiptTotalCents) : '';
    if (methodSelect) methodSelect.value = entry.moneyReceivedMethod || 'cash';
    setReceivedType(entry.moneyReceivedType);
    renderAuditBox(entry);
    clearFormErrors();

    var card = $('sfl-form-card');
    if (card) card.hidden = false;
    updateFormTexts();
    updateFormVisibility();
    updateReceiptUi();
    updateFormReadOnly();

    var balances = runningBalancesById();
    setFormBalanceLine(typeof balances[entry.id] === 'number' ? balances[entry.id] : null);

    var deleteButton = $('sfl-form-delete');
    if (deleteButton) deleteButton.textContent = 'Delete';

    renderLog();
    requestResize();
  }

  function focusAmount() {
    if (ui.readOnly) return;
    setTimeout(function () {
      var amountInput = $('sfl-amount');
      if (amountInput && typeof amountInput.focus === 'function') {
        try {
          amountInput.focus();
          amountInput.select();
        } catch (error) {
          /* focus is best effort */
        }
      }
    }, 40);
  }

  function setFormBalanceLine(balanceCents) {
    var line = $('sfl-form-balance');
    var value = $('sfl-form-balance-value');
    if (!line || !value) return;
    if (balanceCents == null) {
      line.hidden = true;
      value.textContent = '';
      return;
    }
    line.hidden = false;
    line.classList.toggle('is-negative', balanceCents < 0);
    value.textContent = formatMoney(balanceCents);
  }

  function mountFormHome() {
    var home = $('sfl-form-home');
    var form = $('sfl-form-card');
    if (home && form && form.parentNode !== home) home.appendChild(form);
  }

  function returnFormHome() {
    var home = $('sfl-form-home');
    var form = $('sfl-form-card');
    if (!home || !form) return;
    if (form.parentNode !== home) home.appendChild(form);
    form.classList.remove('is-inline');
  }

  function syncFormPlacement() {
    var form = $('sfl-form-card');
    if (!form) return;
    if (ui.formOpen && ui.editEntryId) {
      var slots = $$('.sfl-inline-form-slot');
      for (var index = 0; index < slots.length; index++) {
        if (slots[index].getAttribute('data-inline-form-for') === ui.editEntryId) {
          if (form.parentNode !== slots[index]) slots[index].appendChild(form);
          form.classList.add('is-inline');
          return;
        }
      }
    }
    returnFormHome();
  }

  function closeForm(force) {
    if (!ui.formOpen && !force) return;
    var wasInline = !!(ui.formOpen && ui.editEntryId);
    ui.formOpen = false;
    ui.formSeq += 1;
    ui.extractSeq += 1;
    ui.editEntryId = '';
    ui.formTouched = false;
    ui.formReceipt = null;
    ui.uploadBusy = false;
    ui.deleteArmed = false;
    ui.extractBusy = false;
    ui.extractStatus = '';
    ui.extractStatusKind = '';
    ui.extractTargetUrl = '';
    ui.formReceiptExtractedAt = '';
    resetDeleteArm();
    returnFormHome();
    var card = $('sfl-form-card');
    if (card) card.hidden = true;
    var amountInput = $('sfl-amount');
    var noteInput = $('sfl-note');
    if (amountInput) amountInput.value = '';
    if (noteInput) noteInput.value = '';
    clearFormErrors();
    if (!ui.dirty && ui.booted) setSaveState(ui.hasStoredValue ? 'saved' : 'idle');
    if (wasInline && ui.booted) renderLog();
    requestResize();
  }

  function updateFormReadOnly() {
    var editable = canEdit();
    ['sfl-amount', 'sfl-date', 'sfl-note', 'sfl-vendor', 'sfl-receipt-total', 'sfl-received-method'].forEach(function (id) {
      var element = $(id);
      if (element) element.disabled = !editable;
    });
    $$('input[name="sfl-received-type"]').forEach(function (input) {
      input.disabled = !editable;
    });
    var uploadButton = $('sfl-receipt-add');
    if (uploadButton) uploadButton.disabled = !editable || ui.uploadBusy || !canAttemptUpload();
    $$('[data-receipt-act]').forEach(function (button) {
      var action = button.getAttribute('data-receipt-act');
      button.hidden = !editable && action !== 'view';
      button.disabled = !editable && action !== 'view';
    });
    var extractButton = $('sfl-extract-receipt');
    if (extractButton) {
      extractButton.disabled = !editable || ui.extractBusy || !aiAvailable();
      extractButton.hidden = !editable || !aiAvailable();
    }
  }

  /* ── Receipt field ───────────────────────────────── */

  function isImageReceipt(receipt) {
    if (!receipt) return false;
    if (/^image\//i.test(receipt.type)) return true;
    if (/^data:image\//i.test(receipt.url)) return true;
    return /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(receipt.name || '');
  }

  function receiptFileLabel(receipt) {
    if (!receipt) return '';
    if (/pdf/i.test(receipt.type) || /\.pdf$/i.test(receipt.name || '')) return 'PDF';
    return 'FILE';
  }

  function updateReceiptUi() {
    var block = $('sfl-receipt-block');
    if (!block) return;
    var isIn = ui.formMode === 'in';
    block.hidden = false;

    var emptyElement = $('sfl-receipt-empty');
    var filledElement = $('sfl-receipt-filled');
    var uploadButton = $('sfl-receipt-add');
    var addText = $('sfl-receipt-add-text');
    var labelElement = $('sfl-receipt-label');
    var hintElement = $('sfl-receipt-hint');
    var requiredNote = $('sfl-receipt-required-note');

    if (labelElement) labelElement.textContent = isIn ? 'Proof of money received' : 'Document';

    if (ui.formReceipt) {
      if (emptyElement) emptyElement.hidden = true;
      if (filledElement) filledElement.hidden = false;
      renderReceiptPreview(ui.formReceipt);
      var nameElement = $('sfl-receipt-name');
      if (nameElement) nameElement.textContent = ui.formReceipt.name || (isIn ? 'Document' : 'Receipt');
    } else {
      if (filledElement) filledElement.hidden = true;
      if (emptyElement) emptyElement.hidden = false;
    }

    if (uploadButton) {
      uploadButton.hidden = ui.uploadBlocked || !canEdit();
      uploadButton.disabled = ui.uploadBusy || !canEdit() || !canAttemptUpload();
    }
    if (addText) {
      addText.textContent = ui.uploadBusy
        ? 'Uploading...'
        : (isIn ? 'Add proof or PDF' : 'Add document or PDF');
    }

    if (hintElement) {
      if (ui.readOnly) {
        hintElement.textContent = ui.formReceipt
          ? (isIn ? 'The document is saved with this money received.' : 'The document is saved with this payment.')
          : (isIn ? 'No document is attached to this money received.' : 'No document is attached to this payment.');
      } else if (ui.uploadBlocked) {
        hintElement.textContent = 'File upload is not available in this field. You can save without a document.';
      } else if (ui.formReceipt) {
        hintElement.textContent = isIn
          ? 'The document is saved with this money received.'
          : 'The document is saved with this payment.';
      } else if (isIn) {
        hintElement.textContent = 'Optional: attach a screenshot, cheque photo, bank slip or PDF.';
      } else {
        hintElement.textContent = 'Optional: attach a photo of the receipt or a PDF.';
      }
    }

    if (requiredNote) {
      requiredNote.hidden = isIn || ui.readOnly;
      requiredNote.textContent = 'A document is optional. Add it if you have one.';
    }

    updateFormVisibility();
    updateReceiptDetailsUi();
    updateFormReadOnly();
  }

  function updateReceiptDetailsUi() {
    var details = $('sfl-receipt-details');
    if (!details) return;
    var show = ui.formMode === 'out' && !!ui.formReceipt;
    details.hidden = !show;
    if (!show) return;

    var extractButton = $('sfl-extract-receipt');
    if (extractButton) {
      extractButton.textContent = ui.extractBusy ? 'Reading document...' : 'Read document with AI';
      extractButton.disabled = !canEdit() || ui.extractBusy || !aiAvailable();
      extractButton.hidden = !canEdit() || !aiAvailable();
    }
    var status = $('sfl-extract-status');
    if (status) {
      status.textContent = ui.extractStatus || '';
      status.className = 'sfl-extract-status' + (ui.extractStatusKind ? ' ' + ui.extractStatusKind : '');
    }
  }

  function renderReceiptPreview(receipt) {
    var preview = $('sfl-receipt-preview');
    if (!preview) return;
    preview.innerHTML = '';
    if (isImageReceipt(receipt)) {
      var image = document.createElement('img');
      image.alt = 'Receipt: ' + (receipt.name || 'photo');
      image.src = receipt.url;
      image.addEventListener('error', function () {
        preview.innerHTML = '';
        var badge = document.createElement('span');
        badge.className = 'sfl-file-badge';
        badge.textContent = receiptFileLabel(receipt) || 'FILE';
        preview.appendChild(badge);
      });
      preview.appendChild(image);
    } else {
      var fileBadge = document.createElement('span');
      fileBadge.className = 'sfl-file-badge';
      fileBadge.textContent = receiptFileLabel(receipt) || 'FILE';
      preview.appendChild(fileBadge);
    }
  }

  function friendlyUploadError(rawError) {
    var message = String(rawError == null ? '' : rawError);
    console.warn('[StaffFundLedger] receipt upload failed:', message);
    if (/allowUpload|not enabled|not configured|unsupported|not available|permission/i.test(message)) {
      return 'Receipt upload is not enabled for this field.';
    }
    if (/size|too large|limit|max/i.test(message)) {
      return 'That file is too large. Try a photo or a smaller PDF.';
    }
    return 'Try again, or choose a different file.';
  }

  function startReceiptUpload() {
    if (!canEdit() || ui.uploadBusy) return;
    if (typeof tool.requestUpload !== 'function') {
      ui.uploadBlocked = true;
      showReceiptError('Receipt upload is not available in this field.');
      updateReceiptUi();
      return;
    }
    if (ui.uploadBlocked) {
      showReceiptError('Receipt upload is not available in this field.');
      updateReceiptUi();
      return;
    }

    ui.uploadBusy = true;
    showReceiptError('');
    updateReceiptUi();
    var formSequence = ui.formSeq;

    try {
      tool.requestUpload('image/*,.pdf', function (error, file) {
        if (formSequence !== ui.formSeq || !ui.formOpen) return;
        ui.uploadBusy = false;

        if (error) {
          var message = String(error);
          if (/allowUpload|not enabled|not configured|unsupported|not available|permission/i.test(message)) {
            ui.uploadBlocked = true;
          }
          showReceiptError('Could not add the document. ' + friendlyUploadError(message));
          updateReceiptUi();
          return;
        }

        var receipt = normalizeReceipt(file ? {
          url: file.url,
          name: file.name,
          type: file.type,
          size: file.size
        } : null);
        if (!receipt) {
          showReceiptError('That file could not be used. Try a photo or a PDF.');
          updateReceiptUi();
          return;
        }

        ui.formReceipt = receipt;
        ui.formTouched = true;
        ui.formReceiptExtractedAt = '';
        ui.extractStatus = '';
        ui.extractStatusKind = '';
        var vendorInput = $('sfl-vendor');
        var receiptTotalInput = $('sfl-receipt-total');
        if (vendorInput) vendorInput.value = '';
        if (receiptTotalInput) receiptTotalInput.value = '';
        showReceiptError('');
        updateReceiptUi();
        if (ui.formMode === 'out') startReceiptExtraction(receipt);
      });
    } catch (error) {
      ui.uploadBusy = false;
      showReceiptError('Could not add the document. Try again.');
      updateReceiptUi();
    }
  }

  function showReceiptError(message) {
    var errorElement = $('sfl-receipt-error');
    if (!errorElement) return;
    errorElement.hidden = !message;
    errorElement.textContent = message || '';
  }

  function openReceipt(url) {
    if (!url) return;
    try {
      if (typeof tool.openUrl === 'function') {
        tool.openUrl(url);
        return;
      }
      window.open(url, '_blank', 'noopener');
    } catch (error) {
      notify('Could not open the receipt.', 'warning');
    }
  }

  function handleReceiptAction(action) {
    if (!ui.formReceipt) return;
    if (action === 'view') {
      openReceipt(ui.formReceipt.url);
      return;
    }
    if (!canEdit()) return;
    if (action === 'replace') {
      startReceiptUpload();
      return;
    }
    if (action === 'remove') {
      ui.formReceipt = null;
      ui.formTouched = true;
      ui.extractBusy = false;
      ui.extractSeq += 1;
      ui.extractStatus = '';
      ui.extractStatusKind = '';
      ui.extractTargetUrl = '';
      ui.formReceiptExtractedAt = '';
      var vendorInput = $('sfl-vendor');
      var receiptTotalInput = $('sfl-receipt-total');
      if (vendorInput) vendorInput.value = '';
      if (receiptTotalInput) receiptTotalInput.value = '';
      showReceiptError('');
      updateReceiptUi();
    }
  }

  /* ── Validate and save an entry ──────────────────── */

  function validationForForm() {
    var amountInput = $('sfl-amount');
    var dateInput = $('sfl-date');
    var noteInput = $('sfl-note');
    var amountCents = parseAmountToCents(amountInput ? amountInput.value : '');
    var dateKey = normalizeDateKey(dateInput ? dateInput.value : '');
    var note = text(noteInput ? noteInput.value : '').slice(0, MAX_NOTE_LENGTH);
    var vendorInput = $('sfl-vendor');
    var receiptTotalInput = $('sfl-receipt-total');
    var methodSelect = $('sfl-received-method');
    var hasReceipt = ui.formMode === 'out' && !!ui.formReceipt;
    var receiptVendor = hasReceipt ? text(vendorInput ? vendorInput.value : '').slice(0, MAX_VENDOR_LENGTH) : '';
    var receiptTotalText = hasReceipt ? text(receiptTotalInput ? receiptTotalInput.value : '') : '';
    var receiptTotalCents = receiptTotalText ? parseAmountToCents(receiptTotalText) : 0;
    var errors = {};

    if (amountCents <= 0) {
      errors.amount = 'Enter an amount greater than zero.';
    } else if (amountCents > MAX_AMOUNT_CENTS) {
      errors.amount = 'That amount is too large.';
    }
    if (!dateKey) {
      errors.date = 'Pick a date.';
    } else if (yearOfDateKey(dateKey) !== state.year) {
      errors.date = 'Pick a date in ' + state.year + '.';
    }
    if (!note) {
      errors.note = 'Add a short description.';
    }
    if (receiptTotalText && receiptTotalCents <= 0) {
      errors.receiptTotal = 'Enter a valid receipt total or leave it empty.';
    } else if (receiptTotalCents > MAX_AMOUNT_CENTS) {
      errors.receiptTotal = 'That amount is too large.';
    }

    return {
      amountCents: amountCents,
      dateKey: dateKey,
      note: note,
      moneyReceivedType: ui.formMode === 'in' ? selectedReceivedType() : '',
      moneyReceivedMethod: ui.formMode === 'in' ? normalizeMoneyReceivedMethod(methodSelect ? methodSelect.value : '') : '',
      receiptVendor: receiptVendor,
      receiptTotalCents: receiptTotalCents,
      errors: errors,
      ok: Object.keys(errors).length === 0
    };
  }

  function showFormErrors(errors) {
    setFieldError('sfl-amount', errors.amount || '');
    setFieldError('sfl-date', errors.date || '');
    setFieldError('sfl-note', errors.note || '');
    setFieldError('sfl-receipt', errors.receipt || '');
    setFieldError('sfl-receipt-total', errors.receiptTotal || '');

    if (errors.amount) focusField('sfl-amount');
    else if (errors.date) focusField('sfl-date');
    else if (errors.note) focusField('sfl-note');
    else if (errors.receiptTotal) focusField('sfl-receipt-total');
    else if (errors.receipt) {
      var uploadButton = $('sfl-receipt-add');
      if (uploadButton && !uploadButton.hidden && typeof uploadButton.focus === 'function') uploadButton.focus();
    }
  }

  function focusField(id) {
    var element = $(id);
    if (element && typeof element.focus === 'function') {
      try {
        element.focus();
      } catch (error) {
        /* focus is best effort */
      }
    }
  }

  function saveForm() {
    if (!canEdit()) return;
    var validation = validationForForm();

    if (!validation.ok) {
      showFormErrors(validation.errors);
      return;
    }

    var timestamp = nowIso();
    var receipt = ui.formReceipt ? {
      url: ui.formReceipt.url,
      name: ui.formReceipt.name,
      type: ui.formReceipt.type,
      size: ui.formReceipt.size
    } : null;
    var receiptExtractedAt = (ui.formMode === 'out' && receipt && (validation.receiptVendor || validation.receiptTotalCents > 0))
      ? (ui.formReceiptExtractedAt || '')
      : '';
    var savedEntry = null;

    if (ui.editEntryId) {
      var existing = findEntry(ui.editEntryId);
      if (!existing) {
        closeForm(true);
        return;
      }
      existing.date = validation.dateKey;
      existing.amountCents = validation.amountCents;
      existing.note = validation.note;
      existing.receipt = receipt;
      existing.moneyReceivedType = validation.moneyReceivedType;
      existing.moneyReceivedMethod = validation.moneyReceivedMethod;
      existing.receiptVendor = validation.receiptVendor;
      existing.receiptTotalCents = validation.receiptTotalCents;
      existing.receiptExtractedAt = receiptExtractedAt;
      existing.audit = null;
      existing.updatedAt = timestamp;
      existing.updatedBy = ui.userName;
      savedEntry = existing;
    } else {
      savedEntry = {
        id: makeEntryId(),
        type: ui.formMode,
        date: validation.dateKey,
        amountCents: validation.amountCents,
        note: validation.note,
        receipt: receipt,
        moneyReceivedType: validation.moneyReceivedType,
        moneyReceivedMethod: validation.moneyReceivedMethod,
        receiptVendor: validation.receiptVendor,
        receiptTotalCents: validation.receiptTotalCents,
        receiptExtractedAt: receiptExtractedAt,
        audit: null,
        createdAt: timestamp,
        createdBy: ui.userName,
        updatedAt: timestamp,
        updatedBy: ui.userName
      };
      state.entries.push(savedEntry);
    }

    state.entries.sort(compareEntriesAscending);
    ui.formTouched = false;
    closeForm(true);
    renderAll();
    markDirty();
    saveNow();
    if (savedEntry.type === 'out') startAuditForEntry(savedEntry.id);
    notify(ui.formMode === 'in' ? 'Money received saved.' : 'Payment saved.', 'success');
  }

  function resetDeleteArm() {
    ui.deleteArmed = false;
    if (ui.deleteArmTimer) {
      clearTimeout(ui.deleteArmTimer);
      ui.deleteArmTimer = null;
    }
    var deleteButton = $('sfl-form-delete');
    if (deleteButton) {
      deleteButton.textContent = 'Delete';
      deleteButton.classList.remove('is-armed');
    }
  }

  function handleDeleteClick() {
    if (!canEdit() || !ui.editEntryId) return;
    if (!ui.deleteArmed) {
      ui.deleteArmed = true;
      var deleteButton = $('sfl-form-delete');
      if (deleteButton) {
        deleteButton.textContent = 'Tap again to delete';
        deleteButton.classList.add('is-armed');
      }
      ui.deleteArmTimer = setTimeout(resetDeleteArm, 3200);
      return;
    }

    var entryId = ui.editEntryId;
    state.entries = state.entries.filter(function (entry) { return entry.id !== entryId; });
    resetDeleteArm();
    closeForm(true);
    renderAll();
    markDirty();
    saveNow();
    notify('Entry deleted.', 'success');
  }

  /* ── Year setting ────────────────────────────────── */

  function handleYearChange() {
    var yearInput = $('sfl-year');
    if (!yearInput) return;
    if (!canEdit()) {
      yearInput.value = String(state.year);
      return;
    }
    var nextYear = validYear(yearInput.value);
    if (!nextYear) {
      yearInput.value = String(state.year);
      notify('Pick a year between 2000 and 2100.', 'warning');
      return;
    }
    if (nextYear === state.year) return;
    if (state.entries.length) {
      yearInput.value = String(state.year);
      notify('This log already has entries, so the year is locked.', 'warning');
      return;
    }
    ui.yearTouched = true;
    state.year = nextYear;
    renderAll();
    markDirty();
    saveNow();
  }

  /* ── Exports ─────────────────────────────────────── */

  function csvCell(value) {
    var textValue = String(value == null ? '' : value);
    if (/[",\r\n]/.test(textValue)) {
      return '"' + textValue.replace(/"/g, '""') + '"';
    }
    return textValue;
  }

  function buildCsvText() {
    var lines = [];
    lines.push(['Date', 'Type', 'Description', 'Amount', 'Currency', 'Received as', 'Method', 'Vendor', 'Document total', 'Document', 'Check', 'Irrelevancy', 'Added by', 'Updated at'].join(','));
    state.entries.slice().sort(compareEntriesAscending).forEach(function (entry) {
      var isIn = entry.type === 'in';
      lines.push([
        entry.date,
        isIn ? 'Money received' : 'Payment',
        entry.note,
        (entry.amountCents / 100).toFixed(2),
        currencyCode(),
        isIn ? (entry.moneyReceivedType === 'reimbursement' ? 'Reimbursement' : 'Upfront') : '',
        isIn ? moneyReceivedMethodLabel(entry.moneyReceivedMethod) : '',
        entry.receiptVendor || '',
        entry.receiptTotalCents > 0 ? (entry.receiptTotalCents / 100).toFixed(2) : '',
        entry.receipt ? entry.receipt.url : (isIn ? 'None' : 'No document'),
        entry.audit ? (entry.audit.status === 'to_audit' ? 'To be audited' : 'Allowed') : '',
        entry.audit && typeof entry.audit.irrelevancyScore === 'number' ? String(entry.audit.irrelevancyScore) : '',
        entry.createdBy || '',
        entry.updatedAt || ''
      ].map(csvCell).join(','));
    });
    return lines.join('\r\n');
  }

  function downloadFile(content, filename, mimeType) {
    try {
      var blob = new Blob([content], { type: mimeType });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      setTimeout(function () {
        try {
          URL.revokeObjectURL(url);
          if (link.parentNode) link.parentNode.removeChild(link);
        } catch (error) {
          /* cleanup is best effort */
        }
      }, 1500);
      return true;
    } catch (error) {
      console.warn('[StaffFundLedger] download failed:', error);
      return false;
    }
  }

  function exportCsv() {
    var csv = '\uFEFF' + buildCsvText();
    var downloaded = downloadFile(csv, 'staff-fund-ledger-' + state.year + '.csv', 'text/csv;charset=utf-8');
    var status = $('sfl-export-status');
    if (status) {
      status.className = downloaded ? 'sfl-export-status' : 'sfl-export-status is-error';
      status.textContent = downloaded ? 'CSV downloaded.' : 'The CSV could not be downloaded.';
    }
    if (downloaded) notify('CSV downloaded.', 'success');
  }

  function buildPdfHtml() {
    var totals = computeTotals(state.entries);
    var rows = state.entries.slice().sort(compareEntriesAscending).map(function (entry) {
      var isIn = entry.type === 'in';
      var receiptCell = entry.receipt
        ? '<a href="' + escHtml(entry.receipt.url) + '" style="color:#0f766e;">' + escHtml(entry.receipt.name || 'Document') + '</a>'
        : '<span style="color:' + (isIn ? '#64748b' : '#b45309') + (isIn ? ';">None</span>' : ';font-weight:600;">No document</span>');
      var detailParts = [];
      if (isIn) {
        detailParts.push(moneyReceivedMethodLabel(entry.moneyReceivedMethod));
        detailParts.push(entry.moneyReceivedType === 'reimbursement' ? 'Reimbursement' : 'Upfront');
        detailParts.push(entry.receipt ? 'Document attached' : 'No document');
      } else {
        if (entry.receiptVendor) detailParts.push('Vendor: ' + entry.receiptVendor);
        if (entry.receiptTotalCents > 0) detailParts.push('Document total: ' + formatMoneyPlain(entry.receiptTotalCents));
        if (entry.audit && entry.audit.status === 'to_audit') detailParts.push('TO BE AUDITED');
      }
      var flagged = !isIn && entry.audit && entry.audit.status === 'to_audit';
      var detailsHtml = detailParts.length
        ? '<div style="font-size:11px;color:' + (flagged ? '#b45309' : '#64748b') + ';margin-top:2px;' + (flagged ? 'font-weight:600;' : '') + '">' + escHtml(detailParts.join(' · ')) + '</div>'
        : '';
      return '<tr>' +
        '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;white-space:nowrap;">' + escHtml(entry.date) + '</td>' +
        '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;">' + escHtml(entry.note || (isIn ? 'Money received' : 'Payment')) + detailsHtml + '</td>' +
        '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:right;white-space:nowrap;color:#15803d;">' + (isIn ? escHtml(formatMoneyPlain(entry.amountCents)) : '') + '</td>' +
        '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;text-align:right;white-space:nowrap;color:#b91c1c;">' + (!isIn ? escHtml(formatMoneyPlain(entry.amountCents)) : '') + '</td>' +
        '<td style="padding:7px 8px;border-bottom:1px solid #e2e8f0;font-size:11px;">' + receiptCell + '</td>' +
        '</tr>';
    }).join('');

    return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
      '<title>Staff fund ledger ' + state.year + '</title></head>' +
      '<body style="margin:0;padding:26px;background:#ffffff;color:#0f172a;font-family:Segoe UI,Arial,sans-serif;font-size:13px;">' +
      '<div style="max-width:860px;margin:0 auto;">' +
      '<h1 style="margin:0 0 4px;font-size:24px;">Staff fund ledger ' + state.year + '</h1>' +
      '<p style="margin:0 0 18px;color:#64748b;">Prepared ' + escHtml(todayDateKey()) + ' - one year, money in and payments out.</p>' +
      '<table style="width:100%;border-collapse:collapse;margin:0 0 18px;">' +
      '<tr>' +
      '<td style="padding:10px 12px;background:#f0fdf4;border:1px solid #dcfce7;"><div style="font-size:11px;color:#166534;">MONEY IN</div><div style="font-size:18px;font-weight:700;color:#166534;">' + escHtml(formatMoneyPlain(totals.inCents)) + '</div></td>' +
      '<td style="padding:10px 12px;background:#fef2f2;border:1px solid #fecaca;"><div style="font-size:11px;color:#991b1b;">PAYMENTS</div><div style="font-size:18px;font-weight:700;color:#991b1b;">' + escHtml(formatMoneyPlain(totals.outCents)) + '</div></td>' +
      '<td style="padding:10px 12px;background:#f0fdfa;border:1px solid #ccfbf1;"><div style="font-size:11px;color:#115e59;">REMAINING BALANCE</div><div style="font-size:18px;font-weight:700;color:#115e59;">' + escHtml(formatMoneyPlain(totals.balanceCents)) + '</div></td>' +
      '</tr></table>' +
      '<table style="width:100%;border-collapse:collapse;">' +
      '<thead><tr>' +
      '<th style="text-align:left;padding:7px 8px;border-bottom:2px solid #cbd5e1;font-size:11px;color:#475569;">DATE</th>' +
      '<th style="text-align:left;padding:7px 8px;border-bottom:2px solid #cbd5e1;font-size:11px;color:#475569;">DESCRIPTION</th>' +
      '<th style="text-align:right;padding:7px 8px;border-bottom:2px solid #cbd5e1;font-size:11px;color:#475569;">MONEY IN</th>' +
      '<th style="text-align:right;padding:7px 8px;border-bottom:2px solid #cbd5e1;font-size:11px;color:#475569;">PAYMENT</th>' +
      '<th style="text-align:left;padding:7px 8px;border-bottom:2px solid #cbd5e1;font-size:11px;color:#475569;">DOCUMENT</th>' +
      '</tr></thead>' +
      '<tbody>' + (rows || '<tr><td colspan="5" style="padding:14px;color:#64748b;">No entries yet.</td></tr>') + '</tbody>' +
      '</table>' +
      '<p style="margin:18px 0 0;color:#94a3b8;font-size:11px;">Document links open the uploaded file. Payments marked No document can still be saved and need a manual check. Payments marked TO BE AUDITED need a manual check against the Use of Funds rules.</p>' +
      '</div></body></html>';
  }

  function exportPdf() {
    if (!pdfExportAllowed() || ui.exportBusy) return;
    if (!state.entries.length) {
      notify('Add at least one entry before exporting a PDF.', 'info');
      return;
    }

    ui.exportBusy = true;
    renderSettings();
    var status = $('sfl-export-status');
    if (status) {
      status.className = 'sfl-export-status';
      status.textContent = 'Preparing the PDF...';
    }

    try {
      tool.requestExportPdf({
        html: buildPdfHtml(),
        filename: 'staff-fund-ledger-' + state.year,
        landscape: false
      }, function (error, file) {
        ui.exportBusy = false;
        renderSettings();
        if (error) {
          if (status) {
            status.className = 'sfl-export-status is-error';
            status.textContent = 'The PDF could not be prepared. Try again.';
          }
          notify('The PDF could not be prepared.', 'error');
          return;
        }
        if (status) {
          status.className = 'sfl-export-status';
          status.textContent = 'PDF ready. Use Print and choose Save as PDF.';
        }
        if (file && file.url) openReceipt(file.url);
        notify('PDF page opened.', 'success');
      });
    } catch (error) {
      ui.exportBusy = false;
      renderSettings();
      if (status) {
        status.className = 'sfl-export-status is-error';
        status.textContent = 'The PDF could not be prepared. Try again.';
      }
    }
  }

  /* ── Event wiring ────────────────────────────────── */

  function handleEntryListClick(event) {
    var target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    var entryButton = target.closest('.sfl-entry');
    if (!entryButton) return;
    var entryId = entryButton.getAttribute('data-entry-id');
    if (!entryId) return;
    if (ui.formOpen && ui.editEntryId === entryId) return;
    if (ui.formOpen && ui.formTouched) {
      notify('Save or cancel this entry before opening another one.', 'info');
      return;
    }
    openEditEntry(entryId);
  }

  function handleFilterClick(event) {
    var target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    var filterButton = target.closest('.sfl-filter');
    if (!filterButton) return;
    setFilter(filterButton.getAttribute('data-filter'));
  }

  function handleReceiptClick(event) {
    var target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    var actionButton = target.closest('[data-receipt-act]');
    if (!actionButton) return;
    handleReceiptAction(actionButton.getAttribute('data-receipt-act'));
  }

  function handleFormInput(event) {
    if (!ui.formOpen) return;
    ui.formTouched = true;
    if (!ui.dirty) setSaveState('unsaved');
    var target = event.target;
    if (!target || !target.id) return;
    if (target.id === 'sfl-amount') setFieldError('sfl-amount', '');
    if (target.id === 'sfl-date') setFieldError('sfl-date', '');
    if (target.id === 'sfl-note') setFieldError('sfl-note', '');
    if (target.id === 'sfl-receipt-total') setFieldError('sfl-receipt-total', '');
    if (target.id === 'sfl-vendor' || target.id === 'sfl-receipt-total') ui.formReceiptExtractedAt = '';
  }

  function wireEvents() {
    if (ui.wired) return;
    ui.wired = true;

    var logTab = $('sfl-tab-log');
    if (logTab) logTab.addEventListener('click', function () { switchTab('log'); });
    var rulesTab = $('sfl-tab-rules');
    if (rulesTab) rulesTab.addEventListener('click', function () { switchTab('rules'); });
    var auditTab = $('sfl-tab-audit');
    if (auditTab) auditTab.addEventListener('click', function () { switchTab('audit'); });
    var settingsTab = $('sfl-tab-settings');
    if (settingsTab) settingsTab.addEventListener('click', function () { switchTab('settings'); });

    var addIn = $('sfl-add-in');
    if (addIn) addIn.addEventListener('click', function () { openNewEntry('in'); });
    var addOut = $('sfl-add-out');
    if (addOut) addOut.addEventListener('click', function () { openNewEntry('out'); });

    var closeButton = $('sfl-form-close');
    if (closeButton) closeButton.addEventListener('click', function () { closeForm(false); });
    var cancelButton = $('sfl-form-cancel');
    if (cancelButton) cancelButton.addEventListener('click', function () { closeForm(false); });
    var saveButton = $('sfl-form-save');
    if (saveButton) saveButton.addEventListener('click', function () { saveForm(); });
    var deleteButton = $('sfl-form-delete');
    if (deleteButton) deleteButton.addEventListener('click', handleDeleteClick);

    var card = $('sfl-form-card');
    if (card) {
      card.addEventListener('input', handleFormInput);
      card.addEventListener('change', handleFormInput);
    }

    var extractButton = $('sfl-extract-receipt');
    if (extractButton) extractButton.addEventListener('click', function () {
      if (ui.formReceipt) startReceiptExtraction(ui.formReceipt);
    });

    var receiptAdd = $('sfl-receipt-add');
    if (receiptAdd) receiptAdd.addEventListener('click', startReceiptUpload);
    var receiptFilled = $('sfl-receipt-filled');
    if (receiptFilled) receiptFilled.addEventListener('click', handleReceiptClick);

    var entriesHost = $('sfl-entries');
    if (entriesHost) entriesHost.addEventListener('click', handleEntryListClick);
    var filters = $('sfl-filters');
    if (filters) filters.addEventListener('click', handleFilterClick);

    var rulesView = $('sfl-view-rules');
    if (rulesView) rulesView.addEventListener('click', handleRulesViewClick);
    var auditView = $('sfl-view-audit');
    if (auditView) auditView.addEventListener('click', handleAuditViewClick);
    var ruleSave = $('sfl-rule-save');
    if (ruleSave) ruleSave.addEventListener('click', saveRuleset);
    var ruleCancel = $('sfl-rule-cancel');
    if (ruleCancel) ruleCancel.addEventListener('click', closeRuleForm);
    var ruleDelete = $('sfl-rule-delete');
    if (ruleDelete) ruleDelete.addEventListener('click', handleRuleDelete);

    var personRole = $('sfl-person-role');
    if (personRole) personRole.addEventListener('change', handlePersonRoleChange);

    var yearInput = $('sfl-year');
    if (yearInput) yearInput.addEventListener('change', handleYearChange);

    var exportCsvButton = $('sfl-export-csv');
    if (exportCsvButton) exportCsvButton.addEventListener('click', exportCsv);
    var exportPdfButton = $('sfl-export-pdf');
    if (exportPdfButton) exportPdfButton.addEventListener('click', exportPdf);

    var externalLoad = $('sfl-external-load');
    if (externalLoad) externalLoad.addEventListener('click', applyPendingExternal);

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      if (ui.formOpen && !ui.uploadBusy) {
        closeForm(false);
        return;
      }
      var ruleCard = $('sfl-rule-form-card');
      if (ruleCard && !ruleCard.hidden) closeRuleForm();
    });

    if (typeof tool.onValueChange === 'function') {
      tool.onValueChange(handleIncomingValue);
    }

    if (typeof tool.onReadonlyChange === 'function') {
      tool.onReadonlyChange(function (value) {
        applyReadOnly(value);
      });
    }

    if (typeof tool.onUserChange === 'function') {
      tool.onUserChange(function () {
        var name = userNameFromUser(safeGetUser());
        if (name) ui.userName = name;
        renderRules();
        renderPersonSettings();
        renderAudit();
      });
    }

    if (typeof tool.onFieldsChange === 'function') {
      tool.onFieldsChange(function (fields) {
        if (state.entries.length || ui.yearTouched) return;
        var detectedYear = yearFromRecord(fields);
        if (detectedYear && detectedYear !== state.year) {
          state.year = detectedYear;
          renderAll();
        }
      });
    }

    window.addEventListener('pagehide', flushPendingSave);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') flushPendingSave();
    });
  }

  /* ── Read-only ───────────────────────────────────── */

  function applyReadOnly(readOnly) {
    ui.readOnly = !!readOnly;
    var app = $('sfl-app');
    if (app) app.classList.toggle('is-readonly', ui.readOnly);

    if (ui.readOnly) closeForm(true);

    var yearInput = $('sfl-year');
    if (yearInput) yearInput.disabled = ui.readOnly || state.entries.length > 0;

    ['sfl-amount', 'sfl-date', 'sfl-note', 'sfl-vendor', 'sfl-receipt-total', 'sfl-received-method'].forEach(function (id) {
      var element = $(id);
      if (element) element.disabled = ui.readOnly;
    });

    if (ui.readOnly) closeRuleForm();
    updateFootText();
    renderSettings();
    renderRules();
    renderAudit();
    updateFormReadOnly();
    requestResize();
  }

  /* ── Boot ────────────────────────────────────────── */

  function boot(rawValue, fields) {
    state = normalizeValue(rawValue);
    state.year = resolveInitialYear(state.year, fields);
    ui.lastStagedSignature = signatureOf(rawValue);
    ui.hasStoredValue = rawValue != null;
    ui.readOnly = readOnlyNow();
    ui.userName = userNameFromUser(safeGetUser());
    ui.uploadBlocked = typeof tool.requestUpload !== 'function';

    var buildBadge = $('sfl-build');
    if (buildBadge) buildBadge.textContent = 'tool build ' + TOOL_BUILD;

    mountFormHome();
    wireEvents();
    renderAll();
    applyReadOnly(ui.readOnly);
    ui.booted = true;
    setSaveState(rawValue == null ? 'idle' : 'saved');

    if (!ui.userName) pollForUserName(0);
  }

  if (typeof tool.declareParams === 'function') {
    tool.declareParams([
      {
        name: 'defaultYear',
        label: 'Default year (YYYY)',
        type: 'text',
        default: '',
        severity: 'optional',
        hint: 'Year used when this log is first opened, for example 2026. The year can also come from the record name or be picked in Settings.'
      },
      {
        name: 'defaultCurrency',
        label: 'Currency code',
        type: 'text',
        default: 'CAD',
        severity: 'optional',
        hint: 'Three-letter currency code, for example CAD, USD, EUR or GBP.'
      },
      {
        name: 'allowExportPdf',
        label: 'Allow PDF export',
        type: 'toggle',
        default: 'no',
        severity: 'goodToHave',
        hint: 'Required for the Export PDF button in Settings. CSV export always works.'
      },
      {
        name: 'allowAi',
        label: 'Allow AI receipt reading and payment checks',
        type: 'toggle',
        default: 'yes',
        severity: 'goodToHave',
        hint: 'Turns on reading the vendor and total from receipts and checking payments against Use of Funds rules. The field settings must also allow AI (allowAi); receipt images need allowAiVision and allowFileFetch; PDF receipts need allowFileContent.'
      }
    ]);
  }

  if (typeof tool.declareOutput === 'function') {
    tool.declareOutput({
      type: 'object',
      description: 'One year staff fund ledger: money received with its method and document, payments with optional documents, and the remaining balance derived from both.',
      properties: {
        schema: { type: 'string' },
        version: { type: 'number' },
        year: { type: 'number', description: 'The year this log covers.' },
        personRole: { type: 'string', description: 'The role used to match role-specific Use of Funds rulesets.' },
        rulesets: {
          type: 'array',
          description: 'Use of Funds rulesets with date ranges, optional role, allowed uses and allowed places.',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              role: { type: 'string', description: 'Blank means every role.' },
              startDate: { type: 'string', description: 'First day the ruleset applies, YYYY-MM-DD.' },
              endDate: { type: 'string', description: 'Last day the ruleset applies, YYYY-MM-DD.' },
              allowedUses: { type: 'string', description: 'One allowed use per line.' },
              allowedPlaces: { type: 'string', description: 'One allowed place or exclusion per line.' },
              createdAt: { type: 'string' },
              createdBy: { type: 'string' },
              updatedAt: { type: 'string' },
              updatedBy: { type: 'string' }
            }
          }
        },
        entries: {
          type: 'array',
          description: 'One item per money-in or payment entry, sorted by date.',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              type: { type: 'string', description: 'in = money received, out = payment.' },
              date: { type: 'string', description: 'Date in YYYY-MM-DD form.' },
              amountCents: { type: 'number', description: 'Positive amount in cents.' },
              note: { type: 'string', description: 'Short description.' },
              moneyReceivedType: { type: 'string', description: 'For money in: upfront or reimbursement.' },
              moneyReceivedMethod: { type: 'string', description: 'For money in: cash, cheque, e-transfer, bank-transfer, card or other.' },
              receiptVendor: { type: 'string', description: 'Person or company paid, read from the receipt when AI is available.' },
              receiptTotalCents: { type: 'number', description: 'Total printed on the receipt in cents, 0 when unknown.' },
              receiptExtractedAt: { type: 'string', description: 'When AI read the vendor or total, empty for manual entry.' },
              receipt: {
                type: 'object',
                description: 'Uploaded document metadata: url, name, type, size. Null when there is no document.',
                properties: {
                  url: { type: 'string' },
                  name: { type: 'string' },
                  type: { type: 'string' },
                  size: { type: 'number' }
                }
              },
              audit: {
                type: 'object',
                description: 'Payment check against the Use of Funds ruleset for its date. Null when not checked.',
                properties: {
                  status: { type: 'string', description: 'clear = allowed, to_audit = needs a manual check.' },
                  reason: { type: 'string' },
                  rulesetId: { type: 'string' },
                  rulesSignature: { type: 'string' },
                  irrelevancyScore: { type: 'number', description: '0 = fully relevant, 100 = completely irrelevant or outside the rules.' },
                  checkedAt: { type: 'string' }
                }
              },
              createdAt: { type: 'string' },
              createdBy: { type: 'string' },
              updatedAt: { type: 'string' },
              updatedBy: { type: 'string' }
            }
          }
        },
        updatedAt: { type: 'string' }
      }
    });
  }

  tool.onReady(function (rawValue, fields) {
    boot(rawValue, fields);
  });
})();
