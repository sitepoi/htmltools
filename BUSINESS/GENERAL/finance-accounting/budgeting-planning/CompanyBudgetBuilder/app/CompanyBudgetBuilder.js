/* js build 2026-12-26-3 */
/* ── Company Budget Builder ──
   Compact bottom-up (inductive) company budgeting for the UniconHub CMS
   html-tool system. Every department budget is induced from its categories
   and line items: item budget = quantity x unit cost x times per year; a
   category budget is the sum of its items; a department budget is the sum
   of its categories; the company budget is the sum of the departments.
   Every expense item carries a funding source (Mandatory = Butceden Zorunlu,
   Additional = Ek Butce, Grant, Own revenue = Kendi Gelirleri), so the four
   funding columns and the department total are induced too. Items can also
   be marked as Income lines so a department like a building shows income,
   expenses and the resulting net. Nothing is aggregated by hand.
   Everything lives in one CMS field value (tool.setValue); no helper object
   types and no external requests are used.
   Value shape:
     { schema, version, company{name,fiscalYear,currency,preparedBy,notes},
       departments[{id,name,manager,notes,target,
         categories[{id,name,items[{id,name,detail,quantity,unit,unitCost,
           frequency,customTimes,funding,direction}]}]}], updatedAt }
────────────────────────────────────────────────────────── */

(function () {
  'use strict';

  // ── tool build (first console line + visible header badge) ──
  var TOOL_BUILD = '2026-12-26-3';
  console.log('[TOOL:BOOT] build ' + TOOL_BUILD + ' ...');

  if (!window.tool || typeof window.tool.onReady !== 'function') {
    console.error('[TOOL:BOOT] window.tool SDK is missing - run this tool inside the CMS.');
    return;
  }
  var tool = window.tool;

  var SCHEMA = 'company-budget-builder';
  var DATA_VERSION = 2;
  var SAVE_DELAY_MS = 350;

  // ── funding sources (the Birimler budget columns) ──
  var FUNDING_SOURCES = [
    { id: 'mandatory', label: 'Mandatory', column: 'Mandatory', hint: 'Butceden Zorunlu - required from the core budget' },
    { id: 'additional', label: 'Additional', column: 'Additional', hint: 'Ek Butce - additional budget' },
    { id: 'grant', label: 'Grant', column: 'Grant', hint: 'Grant funding' },
    { id: 'own', label: 'Own revenue', column: 'Own revenue', hint: 'Kendi Gelirleri - covered by the department own revenue' }
  ];
  var FUNDING_BY_ID = {};
  FUNDING_SOURCES.forEach(function (source) { FUNDING_BY_ID[source.id] = source; });

  // ── frequency multipliers (times per budget year) ──
  var FREQUENCIES = [
    { id: 'oneTime', label: 'One-time', factor: 1, factorText: '1' },
    { id: 'monthly', label: 'Monthly', factor: 12, factorText: '12' },
    { id: 'quarterly', label: 'Quarterly', factor: 4, factorText: '4' },
    { id: 'semiAnnual', label: 'Every 6 months', factor: 2, factorText: '2' },
    { id: 'annual', label: 'Annual', factor: 1, factorText: '1' },
    { id: 'custom', label: 'Custom times/year', factor: 0, factorText: '' }
  ];
  var FREQUENCY_BY_ID = {};
  FREQUENCIES.forEach(function (frequency) { FREQUENCY_BY_ID[frequency.id] = frequency; });

  var CURRENCY_CODES = [
    'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'NZD', 'TRY', 'AED', 'SAR', 'INR', 'JPY',
    'CNY', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'ZAR', 'NGN', 'KES', 'BRL', 'MXN',
    'SGD', 'HKD', 'PKR', 'IDR', 'MYR', 'PHP', 'EGP'
  ];

  var STARTER_DEPARTMENTS = [
    { name: 'Operations', categories: ['Personnel', 'Facilities', 'Equipment', 'Supplies'] },
    { name: 'Sales and Marketing', categories: ['Personnel', 'Advertising and Promotion', 'Events', 'Travel', 'Software and Licenses'] },
    { name: 'Finance and Administration', categories: ['Personnel', 'Professional Services', 'Insurance', 'Office Supplies'] },
    { name: 'Information Technology', categories: ['Personnel', 'Software and Licenses', 'Hardware', 'Cloud Infrastructure'] }
  ];

  var TRASH_SVG = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M6 6l1 14h10l1-14"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>';
  var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // ── small helpers ──
  function byId(id) { return document.getElementById(id); }
  function qsa(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function clampText(value, max) { return String(value == null ? '' : value).slice(0, max); }
  function nowIso() { return new Date().toISOString(); }
  function makeId(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function toNumber(value) {
    var number = parseFloat(String(value == null ? '' : value).replace(/,/g, ''));
    return isFinite(number) ? number : 0;
  }
  function clampNum(value) {
    var number = toNumber(value);
    if (!isFinite(number) || number < 0) return 0;
    return number;
  }
  function roundMoney(value) {
    return Math.round((toNumber(value) + Number.EPSILON) * 100) / 100;
  }
  function numAttr(value) { return String(clampNum(value)); }
  function plural(count, word) {
    var n = toNumber(count);
    if (n === 1) return n + ' ' + word;
    if (/[^aeiou]y$/.test(word)) return n + ' ' + word.slice(0, -1) + 'ies';
    return n + ' ' + word + 's';
  }
  function frequencyLabel(id) {
    var def = FREQUENCY_BY_ID[id];
    return def ? def.label : 'Annual';
  }
  function normalizeFrequency(id) {
    return FREQUENCY_BY_ID[id] ? id : 'annual';
  }
  function normalizeFunding(id) {
    return FUNDING_BY_ID[id] ? id : 'mandatory';
  }
  function normalizeDirection(value) {
    return value === 'income' ? 'income' : 'expense';
  }
  function slugify(text) {
    var normalized = String(text || '');
    if (normalized.normalize) normalized = normalized.normalize('NFKD');
    var stripped = normalized.replace(/[\u0300-\u036f]/g, '');
    var turkishMap = { '\u00e7': 'c', '\u00c7': 'c', '\u011f': 'g', '\u011e': 'g', '\u0131': 'i', '\u0130': 'i', '\u00f6': 'o', '\u00d6': 'o', '\u015f': 's', '\u015e': 's', '\u00fc': 'u', '\u00dc': 'u' };
    return stripped.replace(/[\u00e7\u00c7\u011f\u011e\u0131\u0130\u00f6\u00d6\u015f\u015e\u00fc\u00dc]/g, function (ch) { return turkishMap[ch]; })
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'company-budget';
  }
  function todayLabel() {
    var date = new Date();
    return date.getDate() + ' ' + MONTHS_SHORT[date.getMonth()] + ' ' + date.getFullYear();
  }
  function notify(message, severity) {
    try {
      if (typeof tool.notify === 'function') { tool.notify(message, severity || 'info'); return; }
    } catch (error) { /* fall through to console */ }
    console.log('[CBB] ' + (severity || 'info') + ': ' + message);
  }
  function requestResize() {
    try { if (typeof tool.resize === 'function') tool.resize(); } catch (error) { /* ignore */ }
  }

  // ── currency formatting (compact: no trailing .00) ──
  function currencyCode() {
    var code = String(DB && DB.company ? DB.company.currency : 'USD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    return code || 'USD';
  }
  function currencySymbol(codeOverride) {
    var code = String(codeOverride || currencyCode()).toUpperCase();
    try {
      var parts = new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).formatToParts(0);
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].type === 'currency') return parts[i].value;
      }
    } catch (error) { /* fall through */ }
    return code;
  }
  function formatNumber(value) {
    var amount = toNumber(value);
    try {
      return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amount);
    } catch (error) {
      return String(amount);
    }
  }
  function formatMoney(value, codeOverride) {
    var amount = toNumber(value);
    var code = String(codeOverride || currencyCode()).toUpperCase();
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: code,
        currencyDisplay: 'symbol',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
      }).format(amount);
    } catch (error) {
      return formatNumber(amount) + ' ' + code;
    }
  }
  function formatSignedMoney(value, codeOverride) {
    var amount = roundMoney(value);
    if (amount > 0) return '+' + formatMoney(amount, codeOverride);
    if (amount < 0) return '-' + formatMoney(Math.abs(amount), codeOverride);
    return formatMoney(0, codeOverride);
  }
  function shareRatio(part, total) {
    var p = toNumber(part);
    var t = toNumber(total);
    if (t <= 0) return 0;
    return Math.max(0, Math.min(1, p / t));
  }
  function formatPercentValue(ratio) {
    var pct = Math.round(toNumber(ratio) * 1000) / 10;
    return (pct % 1 === 0 ? String(pct) : pct.toFixed(1)) + '%';
  }

  // ── data defaults and normalization ──
  function defaultCompany() {
    var defaultYear = String(tool.param('defaultFiscalYear', '') || '').trim();
    if (!defaultYear) defaultYear = String(new Date().getFullYear());
    var defaultCurrency = String(tool.param('defaultCurrency', 'USD') || 'USD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'USD';
    return { name: '', fiscalYear: defaultYear, currency: defaultCurrency, preparedBy: '', notes: '' };
  }
  function defaultDatabase() {
    return { schema: SCHEMA, version: DATA_VERSION, company: defaultCompany(), departments: [], updatedAt: '' };
  }
  function normalizeCompany(raw, fallbackCurrency, fallbackYear) {
    raw = raw && typeof raw === 'object' ? raw : {};
    var currency = String(raw.currency || fallbackCurrency || 'USD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
    if (!currency) currency = 'USD';
    return {
      name: clampText(raw.name, 100),
      fiscalYear: clampText(raw.fiscalYear || fallbackYear || '', 24),
      currency: currency,
      preparedBy: clampText(raw.preparedBy, 100),
      notes: clampText(raw.notes, 2000)
    };
  }
  function normalizeData(raw) {
    var source = raw;
    if (typeof source === 'string') {
      try { source = JSON.parse(source); } catch (error) { source = null; }
    }
    var base = defaultDatabase();
    if (!source || typeof source !== 'object' || Array.isArray(source)) return base;

    var companySource = source.company && typeof source.company === 'object' ? source.company : {};
    var company = normalizeCompany(companySource, base.company.currency, base.company.fiscalYear);
    var seenIds = {};
    function takeId(rawId, prefix) {
      var text = String(rawId == null ? '' : rawId);
      if (!/^[A-Za-z0-9_-]{3,64}$/.test(text) || seenIds[text]) text = makeId(prefix);
      seenIds[text] = true;
      return text;
    }
    function numberOr(rawValue, fallback) {
      if (rawValue == null || rawValue === '') return fallback;
      return clampNum(rawValue);
    }

    var departments = [];
    (Array.isArray(source.departments) ? source.departments : []).forEach(function (depRaw) {
      if (!depRaw || typeof depRaw !== 'object') return;
      var dep = {
        id: takeId(depRaw.id, 'dep'),
        name: clampText(depRaw.name, 80),
        manager: clampText(depRaw.manager, 80),
        notes: clampText(depRaw.notes, 2000),
        target: numberOr(depRaw.target, 0),
        categories: []
      };
      (Array.isArray(depRaw.categories) ? depRaw.categories : []).forEach(function (catRaw) {
        if (!catRaw || typeof catRaw !== 'object') return;
        var cat = { id: takeId(catRaw.id, 'cat'), name: clampText(catRaw.name, 60), items: [] };
        (Array.isArray(catRaw.items) ? catRaw.items : []).forEach(function (itemRaw) {
          if (!itemRaw || typeof itemRaw !== 'object') return;
          var direction = normalizeDirection(itemRaw.direction);
          cat.items.push({
            id: takeId(itemRaw.id, 'itm'),
            name: clampText(itemRaw.name, 90),
            detail: clampText(itemRaw.detail, 160),
            quantity: numberOr(itemRaw.quantity, 1),
            unit: clampText(itemRaw.unit, 20),
            unitCost: numberOr(itemRaw.unitCost, 0),
            frequency: normalizeFrequency(itemRaw.frequency),
            customTimes: numberOr(itemRaw.customTimes, 1),
            funding: normalizeFunding(itemRaw.funding),
            direction: direction
          });
        });
        dep.categories.push(cat);
      });
      departments.push(dep);
    });

    return {
      schema: SCHEMA,
      version: DATA_VERSION,
      company: company,
      departments: departments,
      updatedAt: typeof source.updatedAt === 'string' ? source.updatedAt : ''
    };
  }
  function storedPayload(data) {
    return {
      schema: SCHEMA,
      version: DATA_VERSION,
      company: {
        name: data.company.name || '',
        fiscalYear: data.company.fiscalYear || '',
        currency: data.company.currency || 'USD',
        preparedBy: data.company.preparedBy || '',
        notes: data.company.notes || ''
      },
      departments: (data.departments || []).map(function (dep) {
        return {
          id: dep.id,
          name: dep.name || '',
          manager: dep.manager || '',
          notes: dep.notes || '',
          target: clampNum(dep.target),
          categories: (dep.categories || []).map(function (cat) {
            return {
              id: cat.id,
              name: cat.name || '',
              items: (cat.items || []).map(function (item) {
                return {
                  id: item.id,
                  name: item.name || '',
                  detail: item.detail || '',
                  quantity: clampNum(item.quantity),
                  unit: item.unit || '',
                  unitCost: clampNum(item.unitCost),
                  frequency: normalizeFrequency(item.frequency),
                  customTimes: clampNum(item.customTimes),
                  funding: normalizeFunding(item.funding),
                  direction: normalizeDirection(item.direction)
                };
              })
            };
          })
        };
      }),
      updatedAt: data.updatedAt || nowIso()
    };
  }
  function dataSignature(data) {
    var payload = storedPayload(data);
    return JSON.stringify({ company: payload.company, departments: payload.departments });
  }

  // ── induction arithmetic (the single source of every total) ──
  function frequencyFactor(item) {
    if (item.frequency === 'custom') return clampNum(item.customTimes);
    var def = FREQUENCY_BY_ID[item.frequency];
    return def ? def.factor : 1;
  }
  function frequencyFactorText(item) {
    if (item.frequency === 'custom') return formatNumber(clampNum(item.customTimes));
    var def = FREQUENCY_BY_ID[item.frequency];
    return def ? def.factorText : '1';
  }
  function itemAmount(item) {
    return roundMoney(clampNum(item.quantity) * clampNum(item.unitCost) * frequencyFactor(item));
  }
  function itemAmountText(item) {
    return (item.direction === 'income' ? '+' : '') + formatMoney(itemAmount(item));
  }
  function itemFormulaText(item) {
    return formatNumber(clampNum(item.quantity)) + ' \u00d7 ' + formatMoney(clampNum(item.unitCost)) + ' \u00d7 ' + frequencyFactorText(item);
  }
  function emptyFunding() { return { mandatory: 0, additional: 0, grant: 0, own: 0 }; }
  function emptyCatInfo() {
    return { expenseTotal: 0, incomeTotal: 0, net: 0, itemCount: 0, funding: emptyFunding() };
  }
  function emptyDeptInfo() {
    return { expenseTotal: 0, incomeTotal: 0, net: 0, itemCount: 0, categoryCount: 0, funding: emptyFunding() };
  }
  function computeModel(data) {
    var model = {
      expenseTotal: 0,
      incomeTotal: 0,
      net: 0,
      funding: emptyFunding(),
      departmentCount: 0,
      categoryCount: 0,
      itemCount: 0,
      deptById: {},
      catById: {},
      itemById: {}
    };
    (data.departments || []).forEach(function (dep) {
      var dept = emptyDeptInfo();
      model.departmentCount += 1;
      dept.categoryCount = (dep.categories || []).length;
      (dep.categories || []).forEach(function (cat) {
        var info = emptyCatInfo();
        model.categoryCount += 1;
        (cat.items || []).forEach(function (item) {
          var amount = itemAmount(item);
          var direction = normalizeDirection(item.direction);
          var funding = normalizeFunding(item.funding);
          model.itemById[item.id] = { amount: amount, direction: direction, funding: funding };
          if (direction === 'income') {
            info.incomeTotal += amount;
          } else {
            info.expenseTotal += amount;
            info.funding[funding] = roundMoney(info.funding[funding] + amount);
          }
          info.itemCount += 1;
        });
        info.expenseTotal = roundMoney(info.expenseTotal);
        info.incomeTotal = roundMoney(info.incomeTotal);
        info.net = roundMoney(info.incomeTotal - info.expenseTotal);
        model.catById[cat.id] = info;
        dept.expenseTotal += info.expenseTotal;
        dept.incomeTotal += info.incomeTotal;
        dept.itemCount += info.itemCount;
        FUNDING_SOURCES.forEach(function (source) {
          dept.funding[source.id] = roundMoney(dept.funding[source.id] + (info.funding[source.id] || 0));
        });
      });
      dept.expenseTotal = roundMoney(dept.expenseTotal);
      dept.incomeTotal = roundMoney(dept.incomeTotal);
      dept.net = roundMoney(dept.incomeTotal - dept.expenseTotal);
      model.deptById[dep.id] = dept;
      model.expenseTotal += dept.expenseTotal;
      model.incomeTotal += dept.incomeTotal;
      model.itemCount += dept.itemCount;
      FUNDING_SOURCES.forEach(function (source) {
        model.funding[source.id] = roundMoney(model.funding[source.id] + (dept.funding[source.id] || 0));
      });
    });
    model.expenseTotal = roundMoney(model.expenseTotal);
    model.incomeTotal = roundMoney(model.incomeTotal);
    model.net = roundMoney(model.incomeTotal - model.expenseTotal);
    model.companyTotal = model.expenseTotal;
    return model;
  }

  // ── entity lookups ──
  function findDepartment(id) {
    for (var i = 0; i < DB.departments.length; i++) {
      if (DB.departments[i].id === id) return DB.departments[i];
    }
    return null;
  }
  function findCategory(dep, catId) {
    if (!dep) return null;
    for (var i = 0; i < dep.categories.length; i++) {
      if (dep.categories[i].id === catId) return dep.categories[i];
    }
    return null;
  }
  function findItem(cat, itemId) {
    if (!cat) return null;
    for (var i = 0; i < cat.items.length; i++) {
      if (cat.items[i].id === itemId) return cat.items[i];
    }
    return null;
  }
  function currentDepartment() { return findDepartment(state.currentDeptId); }
  function deptDisplayName(dep) {
    return String(dep && dep.name ? dep.name : '').trim() || 'Untitled department';
  }
  function deptPositionLabel(dep) {
    var index = -1;
    for (var i = 0; i < DB.departments.length; i++) {
      if (DB.departments[i].id === dep.id) { index = i; break; }
    }
    return 'Department ' + (index + 1) + ' of ' + DB.departments.length;
  }
  function deptTargetText(dep, total) {
    var target = clampNum(dep.target);
    if (target <= 0) return 'No target set';
    var variance = roundMoney(target - toNumber(total));
    if (variance >= 0) return 'Target ' + formatMoney(target) + ' \u00b7 ' + formatMoney(variance) + ' left';
    return 'Target ' + formatMoney(target) + ' \u00b7 ' + formatMoney(Math.abs(variance)) + ' over';
  }
  function deptNetText(info) {
    return 'Income ' + formatMoney(info.incomeTotal) + ' \u00b7 net ' + formatSignedMoney(info.net);
  }
  function categoryDisplay(info, deptInfo) {
    var hasIncome = info.incomeTotal > 0;
    return {
      hasIncome: hasIncome,
      main: hasIncome ? formatSignedMoney(info.net) : formatMoney(info.expenseTotal),
      sub: hasIncome
        ? ('In ' + formatMoney(info.incomeTotal) + ' \u00b7 Out ' + formatMoney(info.expenseTotal))
        : formatPercentValue(shareRatio(info.expenseTotal, deptInfo.expenseTotal)) + ' of department',
      negative: hasIncome && info.net < 0
    };
  }
  function nextUniqueName(existingNames, base) {
    var names = {};
    existingNames.forEach(function (name) { names[String(name || '').trim().toLowerCase()] = true; });
    var index = 1;
    while (names[(base + ' ' + index).toLowerCase()]) index += 1;
    return base + ' ' + index;
  }

  // ── state ──
  var DB = {
    schema: SCHEMA,
    version: DATA_VERSION,
    company: { name: '', fiscalYear: '', currency: 'USD', preparedBy: '', notes: '' },
    departments: [],
    updatedAt: ''
  };
  var state = {
    view: 'overview',
    currentDeptId: '',
    readOnly: false,
    scale: 'annual',
    collapsed: {},
    persistTimer: null,
    lastStagedJson: '',
    hasStoredValue: false,
    pendingExternal: null,
    pendingConfirm: null,
    importCandidate: null,
    focusAfterRender: '',
    booted: false
  };

  // ── save state and persistence ──
  function setSaveState(kind) {
    var element = byId('cbb-save-state');
    if (!element) return;
    element.classList.remove('is-saving', 'is-saved', 'is-error');
    if (kind === 'saving') { element.classList.add('is-saving'); element.textContent = 'Saving...'; }
    else if (kind === 'saved') { element.classList.add('is-saved'); element.textContent = 'Saved'; }
    else if (kind === 'error') { element.classList.add('is-error'); element.textContent = 'Save failed'; }
    else { element.textContent = 'Not saved yet'; }
  }
  function persistSoon() {
    if (state.readOnly) return;
    setSaveState('saving');
    if (state.persistTimer) clearTimeout(state.persistTimer);
    state.persistTimer = setTimeout(function () {
      state.persistTimer = null;
      persistNow();
    }, SAVE_DELAY_MS);
  }
  function persistNow() {
    if (state.readOnly) return false;
    if (state.persistTimer) {
      clearTimeout(state.persistTimer);
      state.persistTimer = null;
    }
    DB.updatedAt = nowIso();
    var payload = storedPayload(DB);
    state.lastStagedJson = JSON.stringify({ company: payload.company, departments: payload.departments });
    try {
      tool.setValue(payload);
      state.hasStoredValue = true;
      setSaveState('saved');
      return true;
    } catch (error) {
      console.warn('[CBB] Save failed:', error);
      setSaveState('error');
      return false;
    }
  }

  // ── rendering: compact top bar context ──
  function renderBrandMeta() {
    var sub = byId('cbb-brand-sub');
    if (!sub) return;
    var companyName = String(DB.company.name || '').trim();
    var period = String(DB.company.fiscalYear || '').trim();
    var text;
    if (!companyName && !period) {
      text = 'Bottom-up department budgeting';
    } else {
      var bits = [companyName || 'Untitled company'];
      if (period) bits.push(period);
      bits.push(currencyCode());
      text = bits.join(' \u00b7 ');
    }
    sub.textContent = text;
    sub.title = text;
  }

  // ── rendering: overview (budget table) ──
  function emptyStateHtml() {
    return '<div class="cbb-empty">' +
      '<h2 class="cbb-empty-title">Start the budget</h2>' +
      '<p class="cbb-empty-lead">Department budgets are found by induction (bottom-up): every item is priced from its own details, items sum into their category, categories sum into the department and departments sum into the company budget. The Mandatory, Additional, Grant and Own revenue columns are induced too.</p>' +
      '<ol class="cbb-empty-steps">' +
        '<li><strong>Add a department</strong> - one row in the budget table.</li>' +
        '<li><strong>Add categories and items</strong> - name, details, quantity, unit cost and frequency.</li>' +
        '<li><strong>Choose the funding source</strong> - Mandatory, Additional, Grant or Own revenue; mark incoming money as Income.</li>' +
        '<li><strong>Read the induced totals</strong> - category, funding, department and company totals update as you type.</li>' +
      '</ol>' +
      '<div class="cbb-empty-actions">' +
        '<button type="button" class="cbb-btn cbb-btn-primary" data-act="add-department" data-writer-only title="Add the first department">+ Add first department</button>' +
        '<button type="button" class="cbb-btn cbb-btn-outline" data-act="starter-departments" data-writer-only title="Create four common departments with their usual categories, ready for your items">Add starter departments</button>' +
        '<button type="button" class="cbb-btn cbb-btn-outline" data-act="open-import" data-writer-only title="Import a JSON backup created from a spreadsheet or a previous export">Import JSON</button>' +
      '</div>' +
      '<p class="cbb-empty-note">Starter departments create Operations, Sales and Marketing, Finance and Administration, and Information Technology with standard categories. They contain no items until you add them. Import JSON loads a backup file (or pasted JSON) and shows a preview before replacing the budget.</p>' +
    '</div>';
  }
  function statHtml(label, value, sub, extraClass) {
    return '<div class="cbb-stat' + (extraClass ? ' ' + extraClass : '') + '">' +
      '<span>' + esc(label) + '</span>' +
      '<strong>' + esc(value) + '</strong>' +
      (sub ? '<em>' + esc(sub) + '</em>' : '') +
    '</div>';
  }
  function statsHtml(model, factor) {
    var monthlyScale = state.scale === 'monthly';
    var mainSub = monthlyScale
      ? 'Annual ' + formatMoney(model.expenseTotal)
      : 'Monthly ' + formatMoney(model.expenseTotal / 12);
    var html = '<div class="cbb-stats">' +
      statHtml('Planned expenses', formatMoney(model.expenseTotal * factor), mainSub, 'is-main') +
      statHtml('Departments', String(model.departmentCount), plural(model.categoryCount, 'category'), '') +
      statHtml('Line items', String(model.itemCount), 'Induced from details', '');
    if (model.incomeTotal > 0) {
      html += statHtml('Income', formatMoney(model.incomeTotal * factor), 'Net ' + formatSignedMoney(model.net * factor), '');
    }
    html += '</div>';
    return html;
  }
  function fundBarHtml(model, factor) {
    var chips = FUNDING_SOURCES.map(function (source) {
      return '<span class="cbb-fchip" title="' + esc(source.hint) + '"><i>' + esc(source.label) + '</i><b>' + formatMoney((model.funding[source.id] || 0) * factor) + '</b></span>';
    }).join('');
    if (model.incomeTotal > 0) {
      chips += '<span class="cbb-fchip cbb-fchip-income" title="Income items across all departments"><i>Income</i><b>' + formatMoney(model.incomeTotal * factor) + '</b></span>';
      var netClass = model.net < 0 ? ' is-neg' : (model.net > 0 ? ' is-pos' : '');
      chips += '<span class="cbb-fchip cbb-fchip-net' + netClass + '" title="Income minus planned expenses across all departments"><i>Net</i><b>' + formatSignedMoney(model.net * factor) + '</b></span>';
    }
    return '<div class="cbb-fund-strip">' + chips + '</div>';
  }
  function budgetRowHtml(dep, model, factor) {
    var info = model.deptById[dep.id] || emptyDeptInfo();
    var name = deptDisplayName(dep);
    var share = shareRatio(info.expenseTotal, model.expenseTotal);
    var metaBits = [plural(info.categoryCount, 'category'), plural(info.itemCount, 'item')];
    var totalSub = formatPercentValue(share) + ' of company';
    if (info.incomeTotal > 0) totalSub += ' \u00b7 net ' + formatSignedMoney(info.net * factor);
    var fundCells = FUNDING_SOURCES.map(function (source) {
      var value = info.funding[source.id] || 0;
      return '<span class="cbb-bfund" title="' + esc(source.hint) + '">' + (value > 0 ? formatMoney(value * factor) : '-') + '</span>';
    }).join('');
    var mobileParts = [];
    FUNDING_SOURCES.forEach(function (source) {
      var value = info.funding[source.id] || 0;
      if (value > 0) mobileParts.push(source.label + ' ' + formatMoney(value * factor));
    });
    if (info.incomeTotal > 0) mobileParts.push('income ' + formatMoney(info.incomeTotal * factor) + ', net ' + formatSignedMoney(info.net * factor));
    if (!mobileParts.length) mobileParts.push('No items yet');
    return '<button type="button" class="cbb-brow" data-dept-id="' + esc(dep.id) + '" title="Open ' + esc(name) + '">' +
      '<span class="cbb-bname"><span class="cbb-bname-main">' + esc(name) + '</span><span class="cbb-bname-meta">' + esc(metaBits.join(' \u00b7 ')) + '</span></span>' +
      fundCells +
      '<span class="cbb-btotal-cell"><strong>' + formatMoney(info.expenseTotal * factor) + '</strong><span class="cbb-bsub' + (info.net < 0 ? ' is-neg' : '') + '">' + esc(totalSub) + '</span></span>' +
      '<span class="cbb-bgo" aria-hidden="true">\u203a</span>' +
      '<span class="cbb-bmobile">' + esc(mobileParts.join(' \u00b7 ')) + '</span>' +
    '</button>';
  }
  function budgetTableHtml(model, factor) {
    var rows = DB.departments.map(function (dep) { return budgetRowHtml(dep, model, factor); }).join('');
    var totals = FUNDING_SOURCES.map(function (source) {
      return '<span class="cbb-bfund cbb-btotal-fund" title="' + esc(source.hint) + '">' + formatMoney((model.funding[source.id] || 0) * factor) + '</span>';
    }).join('');
    return '<section class="cbb-panel">' +
      '<div class="cbb-panel-head">' +
        '<div class="cbb-panel-title">Department budgets <span class="cbb-panel-tag">' + plural(DB.departments.length, 'department') + '</span></div>' +
        '<div class="cbb-seg" role="group" aria-label="Amount period">' +
          '<button type="button" class="cbb-seg-btn' + (state.scale === 'annual' ? ' is-active' : '') + '" data-act="set-scale" data-scale="annual" aria-pressed="' + (state.scale === 'annual' ? 'true' : 'false') + '">Annual</button>' +
          '<button type="button" class="cbb-seg-btn' + (state.scale === 'monthly' ? ' is-active' : '') + '" data-act="set-scale" data-scale="monthly" aria-pressed="' + (state.scale === 'monthly' ? 'true' : 'false') + '">Monthly</button>' +
        '</div>' +
      '</div>' +
      '<div class="cbb-btable">' +
        '<div class="cbb-bhead"><span>Department</span><span class="cbb-num">Mandatory</span><span class="cbb-num">Additional</span><span class="cbb-num">Grant</span><span class="cbb-num">Own revenue</span><span class="cbb-num">Total</span><span></span></div>' +
        rows +
        '<div class="cbb-btotal">' +
          '<span class="cbb-btotal-label">Total</span>' +
          totals +
          '<strong class="cbb-btotal-value">' + formatMoney(model.expenseTotal * factor) + '</strong>' +
          '<span class="cbb-btotal-spacer"></span>' +
        '</div>' +
      '</div>' +
    '</section>';
  }
  function overviewHtml(model) {
    if (!DB.departments.length) return emptyStateHtml();
    var factor = state.scale === 'monthly' ? 1 / 12 : 1;
    var head = '<div class="cbb-view-head">' +
      '<div>' +
        '<h2 class="cbb-view-title">Company budget</h2>' +
        '<p class="cbb-view-sub">Department budgets are induced bottom-up from their categories and items. The Mandatory, Additional, Grant and Own revenue columns add up to each department total and to the company total - no total is typed directly.</p>' +
      '</div>' +
      '<div class="cbb-view-actions">' +
        '<button type="button" class="cbb-btn cbb-btn-outline cbb-btn-small" data-act="edit-company" data-writer-only title="Edit company name, fiscal year, currency and notes">Company details</button>' +
        '<button type="button" class="cbb-btn cbb-btn-primary cbb-btn-small" data-act="add-department" data-writer-only title="Add a department">+ Department</button>' +
      '</div>' +
    '</div>';
    var notes = '';
    if (String(DB.company.notes || '').trim()) {
      notes = '<details class="cbb-notes"><summary>Company budget notes</summary><div class="cbb-notes-body"><p class="cbb-prose">' + esc(DB.company.notes.trim()) + '</p></div></details>';
    }
    return head + statsHtml(model, factor) + fundBarHtml(model, factor) + budgetTableHtml(model, factor) + notes;
  }

  // ── rendering: department view (compact sheet) ──
  function frequencyOptionsHtml(selected) {
    var current = normalizeFrequency(selected);
    return FREQUENCIES.map(function (frequency) {
      var label = frequency.id === 'custom'
        ? 'Custom times/year'
        : frequency.label + (frequency.factor > 1 ? ' (\u00d7' + frequency.factor + '/yr)' : '');
      return '<option value="' + frequency.id + '"' + (frequency.id === current ? ' selected' : '') + '>' + esc(label) + '</option>';
    }).join('');
  }
  function itemTypeOptionsHtml(item) {
    var selected = item.direction === 'income' ? 'income' : 'expense:' + normalizeFunding(item.funding);
    var html = FUNDING_SOURCES.map(function (source) {
      var value = 'expense:' + source.id;
      return '<option value="' + value + '"' + (selected === value ? ' selected' : '') + '>' + esc(source.label) + '</option>';
    }).join('');
    html += '<option value="income"' + (selected === 'income' ? ' selected' : '') + '>Income</option>';
    return html;
  }
  function itemRowHtml(cat, item) {
    var income = item.direction === 'income';
    var attrs = ' data-scope="item" data-cat-id="' + esc(cat.id) + '" data-item-id="' + esc(item.id) + '"';
    var customHidden = item.frequency === 'custom' ? '' : ' hidden';
    return '<div class="cbb-item' + (income ? ' is-income' : '') + '" data-item-id="' + esc(item.id) + '">' +
      '<label class="cbb-icell cbb-i-name"><span class="cbb-ilabel">Item</span><input type="text" class="cbb-cell-input" maxlength="90"' + attrs + ' data-field="name" value="' + esc(item.name) + '" placeholder="Item name" aria-label="Item name"></label>' +
      '<label class="cbb-icell cbb-i-detail"><span class="cbb-ilabel">Details</span><input type="text" class="cbb-cell-input" maxlength="160"' + attrs + ' data-field="detail" value="' + esc(item.detail) + '" placeholder="Details / allocation" aria-label="Details"></label>' +
      '<label class="cbb-icell cbb-i-qty"><span class="cbb-ilabel">Qty</span><input type="number" class="cbb-cell-input" min="0" step="any" inputmode="decimal"' + attrs + ' data-field="quantity" value="' + numAttr(item.quantity) + '" aria-label="Quantity"></label>' +
      '<label class="cbb-icell cbb-i-unit"><span class="cbb-ilabel">Unit</span><input type="text" class="cbb-cell-input" maxlength="20"' + attrs + ' data-field="unit" value="' + esc(item.unit) + '" placeholder="month" aria-label="Unit"></label>' +
      '<label class="cbb-icell cbb-i-cost"><span class="cbb-ilabel">Unit cost</span><input type="number" class="cbb-cell-input" min="0" step="any" inputmode="decimal"' + attrs + ' data-field="unitCost" value="' + numAttr(item.unitCost) + '" aria-label="Unit cost"></label>' +
      '<div class="cbb-icell cbb-i-freq"><span class="cbb-ilabel">Frequency</span><span class="cbb-ifreq-line"><select class="cbb-cell-input"' + attrs + ' data-field="frequency" aria-label="Frequency">' + frequencyOptionsHtml(item.frequency) + '</select><input type="number" class="cbb-cell-input cbb-times" min="0" step="any" inputmode="decimal"' + attrs + ' data-field="customTimes" value="' + numAttr(item.customTimes) + '" aria-label="Times per year" title="Times per year" placeholder="\u00d7/yr"' + customHidden + '></span></div>' +
      '<label class="cbb-icell cbb-i-type"><span class="cbb-ilabel">Funding / type</span><select class="cbb-cell-input"' + attrs + ' data-field="type" aria-label="Funding source or income" title="Funding source for an expense, or Income for money coming in">' + itemTypeOptionsHtml(item) + '</select></label>' +
      '<span class="cbb-icell cbb-i-amt"><strong data-item-amount="' + esc(item.id) + '">' + esc(itemAmountText(item)) + '</strong><em data-item-formula="' + esc(item.id) + '">' + esc(itemFormulaText(item)) + '</em></span>' +
      '<button type="button" class="cbb-icon-btn cbb-i-del" data-act="delete-item" data-cat-id="' + esc(cat.id) + '" data-item-id="' + esc(item.id) + '" data-writer-only aria-label="Remove item" title="Remove item">' + TRASH_SVG + '</button>' +
    '</div>';
  }
  function categoryCardHtml(dep, cat, model) {
    var info = model.catById[cat.id] || emptyCatInfo();
    var deptInfo = model.deptById[dep.id] || emptyDeptInfo();
    var display = categoryDisplay(info, deptInfo);
    var collapsed = !!state.collapsed[cat.id];
    var itemsHtml = (cat.items || []).map(function (item) { return itemRowHtml(cat, item); }).join('');
    if (!cat.items.length) {
      itemsHtml = '<div class="cbb-items-empty">No items yet. Add each line with its quantity, unit cost and frequency - the category total is the sum of these items.</div>';
    }
    return '<section class="cbb-cat' + (collapsed ? ' is-collapsed' : '') + '" data-cat-id="' + esc(cat.id) + '">' +
      '<header class="cbb-cat-head">' +
        '<button type="button" class="cbb-collapse-btn" data-act="toggle-category" data-cat-id="' + esc(cat.id) + '" aria-expanded="' + (collapsed ? 'false' : 'true') + '" aria-label="Show or hide items" title="Show or hide items"><span class="cbb-collapse-glyph" aria-hidden="true">\u25be</span></button>' +
        '<input type="text" class="cbb-cat-name" data-scope="category" data-cat-id="' + esc(cat.id) + '" data-field="name" list="cbb-category-suggestions" maxlength="60" value="' + esc(cat.name) + '" placeholder="Category name" aria-label="Category name">' +
        '<span class="cbb-cat-count" data-cat-count="' + esc(cat.id) + '">' + plural(info.itemCount, 'item') + '</span>' +
        '<span class="cbb-cat-sum"><strong data-cat-total="' + esc(cat.id) + '"' + (display.negative ? ' class="is-neg"' : '') + '>' + esc(display.main) + '</strong><em data-cat-sub="' + esc(cat.id) + '">' + esc(display.sub) + '</em></span>' +
        '<button type="button" class="cbb-icon-btn cbb-danger-hover" data-act="delete-category" data-cat-id="' + esc(cat.id) + '" data-writer-only aria-label="Remove category" title="Remove category">' + TRASH_SVG + '</button>' +
      '</header>' +
      '<div class="cbb-cat-body"' + (collapsed ? ' hidden' : '') + '>' +
        '<div class="cbb-item-head" aria-hidden="true"><span>Item</span><span>Details</span><span>Qty</span><span>Unit</span><span>Unit cost</span><span>Frequency</span><span>Funding / type</span><span class="cbb-num">Annual</span><span></span></div>' +
        '<div class="cbb-items">' + itemsHtml + '</div>' +
        '<button type="button" class="cbb-add-item" data-act="add-item" data-cat-id="' + esc(cat.id) + '" data-writer-only title="Add an item to this category">+ Add item</button>' +
      '</div>' +
    '</section>';
  }
  function departmentViewHtml(dep, model) {
    var info = model.deptById[dep.id] || emptyDeptInfo();
    var share = shareRatio(info.expenseTotal, model.expenseTotal);
    var target = clampNum(dep.target);
    var targetClass = target > 0 ? (target - info.expenseTotal >= 0 ? ' is-ok' : ' is-over') : '';
    var options = DB.departments.map(function (item) {
      return '<option value="' + esc(item.id) + '"' + (item.id === dep.id ? ' selected' : '') + '>' + esc(deptDisplayName(item)) + '</option>';
    }).join('');
    var catsHtml = dep.categories.map(function (cat) { return categoryCardHtml(dep, cat, model); }).join('');
    if (!dep.categories.length) {
      catsHtml = '<div class="cbb-hintbox">No categories yet. Add a category, then list its items - the department budget is induced from them.</div>';
    }
    var fundChips = FUNDING_SOURCES.map(function (source) {
      return '<span class="cbb-fchip" title="' + esc(source.hint) + '"><i>' + esc(source.label) + '</i><b data-dept-fund="' + source.id + '">' + formatMoney(info.funding[source.id] || 0) + '</b></span>';
    }).join('');
    var incomeChip = '<span class="cbb-fchip cbb-fchip-income" data-dept-income-wrap' + (info.incomeTotal > 0 ? '' : ' hidden') + ' title="Income lines in this department"><i>Income</i><b data-dept-income>' + formatMoney(info.incomeTotal) + '</b></span>';
    return '<div class="cbb-dept-bar">' +
        '<button type="button" class="cbb-link-btn" data-act="back-overview" title="Back to the budget table">\u2190 Budget table</button>' +
        '<select class="cbb-dept-switch" data-dept-switch="1" data-nav-control="1" aria-label="Switch department">' + options + '</select>' +
        '<span class="cbb-dept-pos">' + esc(deptPositionLabel(dep)) + '</span>' +
        '<span class="cbb-flex-spacer"></span>' +
        '<button type="button" class="cbb-btn cbb-btn-danger-ghost cbb-btn-small" data-act="delete-department" data-writer-only title="Remove this department">Delete department</button>' +
      '</div>' +
      '<section class="cbb-dept-head">' +
        '<div class="cbb-dept-fields">' +
          '<label class="cbb-inline-field cbb-inline-grow"><span>Department</span><input type="text" class="cbb-head-input" data-scope="department" data-field="name" maxlength="80" value="' + esc(dep.name) + '" placeholder="Department name"></label>' +
          '<label class="cbb-inline-field"><span>Manager</span><input type="text" class="cbb-input" data-scope="department" data-field="manager" maxlength="80" value="' + esc(dep.manager) + '" placeholder="Owner"></label>' +
          '<label class="cbb-inline-field"><span>Control target</span><span class="cbb-money-input"><span class="cbb-money-prefix">' + esc(currencySymbol()) + '</span><input type="number" class="cbb-input" min="0" step="any" inputmode="decimal" data-scope="department" data-field="target" value="' + numAttr(dep.target) + '" placeholder="0" title="Optional ceiling to compare against - it never changes the induced budget"></span></label>' +
        '</div>' +
        '<div class="cbb-dept-summary">' +
          '<div class="cbb-dept-sum-main"><span class="cbb-sum-label">Induced budget</span><strong data-dept-total>' + formatMoney(info.expenseTotal) + '</strong><span class="cbb-sum-monthly" data-dept-monthly>' + formatMoney(info.expenseTotal / 12) + ' / month</span></div>' +
          '<div class="cbb-dept-sum-side">' +
            '<span data-dept-share>' + esc(formatPercentValue(share) + ' of company') + '</span>' +
            '<span class="cbb-var' + targetClass + '" data-dept-variance>' + esc(deptTargetText(dep, info.expenseTotal)) + '</span>' +
            '<span class="cbb-net-line' + (info.net < 0 ? ' is-neg' : '') + '" data-dept-net' + (info.incomeTotal > 0 ? '' : ' hidden') + '>' + esc(deptNetText(info)) + '</span>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '<div class="cbb-fund-strip" aria-label="Funding sources">' + fundChips + incomeChip + '<span class="cbb-flex-spacer"></span><span class="cbb-fund-note">' + plural(info.categoryCount, 'category') + ' \u00b7 ' + plural(info.itemCount, 'item') + '</span></div>' +
      '<div class="cbb-cat-list">' + catsHtml + '</div>' +
      '<button type="button" class="cbb-add-category" data-act="add-category" data-writer-only title="Add a category to this department">+ Add category</button>' +
      '<details class="cbb-notes"' + (String(dep.notes || '').trim() ? ' open' : '') + '><summary>Department notes</summary><div class="cbb-notes-body"><textarea class="cbb-textarea" data-scope="department" data-field="notes" rows="2" maxlength="2000" placeholder="Assumptions, exclusions, approval notes">' + esc(dep.notes) + '</textarea></div></details>';
  }

  // ── active view rendering ──
  function renderActiveView(model) {
    if (state.view === 'department' && !findDepartment(state.currentDeptId)) {
      state.view = 'overview';
      state.currentDeptId = '';
    }
    var overviewView = byId('cbb-view-overview');
    var departmentView = byId('cbb-view-department');
    if (!overviewView || !departmentView) return;
    if (state.view === 'department') {
      var dep = findDepartment(state.currentDeptId);
      overviewView.hidden = true;
      overviewView.innerHTML = '';
      departmentView.hidden = false;
      departmentView.innerHTML = departmentViewHtml(dep, model);
    } else {
      departmentView.hidden = true;
      departmentView.innerHTML = '';
      overviewView.hidden = false;
      overviewView.innerHTML = overviewHtml(model);
    }
  }

  // ── live computed refresh (keeps input focus while typing) ──
  function setText(selector, text) {
    qsa(selector).forEach(function (element) {
      if (element.textContent !== text) element.textContent = text;
    });
  }
  function updateDeptTargetLine(dep, total) {
    var element = document.querySelector('[data-dept-variance]');
    if (!element) return;
    var target = clampNum(dep.target);
    element.textContent = deptTargetText(dep, total);
    element.classList.toggle('is-ok', target > 0 && target - total >= 0);
    element.classList.toggle('is-over', target > 0 && target - total < 0);
  }
  function refreshComputed() {
    var model = computeModel(DB);
    renderBrandMeta();
    if (state.view !== 'department') return;
    var dep = currentDepartment();
    if (!dep) return;

    var deptInfo = model.deptById[dep.id] || emptyDeptInfo();
    setText('[data-dept-total]', formatMoney(deptInfo.expenseTotal));
    setText('[data-dept-monthly]', formatMoney(deptInfo.expenseTotal / 12) + ' / month');
    setText('[data-dept-share]', formatPercentValue(shareRatio(deptInfo.expenseTotal, model.expenseTotal)) + ' of company');
    updateDeptTargetLine(dep, deptInfo.expenseTotal);
    FUNDING_SOURCES.forEach(function (source) {
      setText('[data-dept-fund="' + source.id + '"]', formatMoney(deptInfo.funding[source.id] || 0));
    });
    var incomeWrap = document.querySelector('[data-dept-income-wrap]');
    if (incomeWrap) incomeWrap.hidden = deptInfo.incomeTotal <= 0;
    setText('[data-dept-income]', formatMoney(deptInfo.incomeTotal));
    var netElement = document.querySelector('[data-dept-net]');
    if (netElement) {
      netElement.hidden = deptInfo.incomeTotal <= 0;
      netElement.textContent = deptNetText(deptInfo);
      netElement.classList.toggle('is-neg', deptInfo.net < 0);
    }

    dep.categories.forEach(function (cat) {
      var catInfo = model.catById[cat.id] || emptyCatInfo();
      var display = categoryDisplay(catInfo, deptInfo);
      var totalElement = document.querySelector('[data-cat-total="' + cat.id + '"]');
      if (totalElement) {
        totalElement.textContent = display.main;
        totalElement.classList.toggle('is-neg', display.negative);
      }
      setText('[data-cat-sub="' + cat.id + '"]', display.sub);
      setText('[data-cat-count="' + cat.id + '"]', plural(catInfo.itemCount, 'item'));

      cat.items.forEach(function (item) {
        var row = document.querySelector('.cbb-item[data-item-id="' + item.id + '"]');
        if (!row) return;
        row.classList.toggle('is-income', item.direction === 'income');
        setText('[data-item-amount="' + item.id + '"]', itemAmountText(item));
        setText('[data-item-formula="' + item.id + '"]', itemFormulaText(item));
        var timesInput = row.querySelector('.cbb-times');
        if (timesInput) timesInput.hidden = item.frequency !== 'custom';
      });
    });
  }

  // ── read-only handling ──
  function applyReadOnlyState() {
    var app = byId('cbb-app');
    if (!app) return;
    app.classList.toggle('cbb-is-readonly', !!state.readOnly);
    var roBadge = byId('cbb-ro-badge');
    if (roBadge) roBadge.hidden = !state.readOnly;
    var roBanner = byId('cbb-ro-banner');
    if (roBanner) roBanner.hidden = !state.readOnly;
    qsa('input, select, textarea', app).forEach(function (control) {
      if (control.type === 'hidden') return;
      if (control.getAttribute('data-nav-control') === '1') return;
      control.disabled = !!state.readOnly;
    });
    if (state.readOnly) {
      closeExportMenu();
      closeAllModals();
    }
  }

  // ── navigation and full render ──
  function renderAll() {
    var model = computeModel(DB);
    renderBrandMeta();
    renderActiveView(model);
    applyReadOnlyState();
    if (state.focusAfterRender) {
      var selector = state.focusAfterRender;
      state.focusAfterRender = '';
      var element = document.querySelector(selector);
      if (element && typeof element.focus === 'function') {
        try {
          element.focus();
          if (typeof element.select === 'function') element.select();
        } catch (error) { /* focus is best effort */ }
      }
    }
    requestResize();
  }
  function showOverview() {
    state.view = 'overview';
    state.currentDeptId = '';
    renderAll();
  }
  function openDepartment(deptId) {
    var dep = findDepartment(deptId);
    if (!dep) return;
    state.view = 'department';
    state.currentDeptId = deptId;
    renderAll();
  }

  // ── structural actions ──
  function addDepartment() {
    if (state.readOnly) return;
    var name = nextUniqueName(DB.departments.map(function (dep) { return dep.name; }), 'Department');
    var dep = { id: makeId('dep'), name: name, manager: '', notes: '', target: 0, categories: [] };
    DB.departments.push(dep);
    state.view = 'department';
    state.currentDeptId = dep.id;
    state.focusAfterRender = '.cbb-head-input[data-scope="department"]';
    renderAll();
    persistNow();
  }
  function addStarterDepartments() {
    if (state.readOnly) return;
    if (DB.departments.length) {
      notify('Starter departments can only be added to an empty budget.', 'info');
      return;
    }
    STARTER_DEPARTMENTS.forEach(function (template) {
      DB.departments.push({
        id: makeId('dep'),
        name: template.name,
        manager: '',
        notes: '',
        target: 0,
        categories: template.categories.map(function (catName) {
          return { id: makeId('cat'), name: catName, items: [] };
        })
      });
    });
    state.view = 'overview';
    state.currentDeptId = '';
    renderAll();
    persistNow();
    notify('Starter departments added. Open a department to add its items.', 'success');
  }
  function addCategory() {
    if (state.readOnly) return;
    var dep = currentDepartment();
    if (!dep) return;
    var name = nextUniqueName(dep.categories.map(function (cat) { return cat.name; }), 'Category');
    var cat = { id: makeId('cat'), name: name, items: [] };
    dep.categories.push(cat);
    state.focusAfterRender = '.cbb-cat[data-cat-id="' + cat.id + '"] .cbb-cat-name';
    renderAll();
    persistNow();
  }
  function addItem(catId) {
    if (state.readOnly) return;
    var dep = currentDepartment();
    var cat = findCategory(dep, catId);
    if (!cat) return;
    var item = { id: makeId('itm'), name: '', detail: '', quantity: 1, unit: '', unitCost: 0, frequency: 'annual', customTimes: 1, funding: 'mandatory', direction: 'expense' };
    cat.items.push(item);
    delete state.collapsed[catId];
    state.focusAfterRender = '.cbb-item[data-item-id="' + item.id + '"] input[data-field="name"]';
    renderAll();
    persistNow();
  }
  function toggleCategoryCollapsed(button) {
    var catId = button.getAttribute('data-cat-id');
    if (!catId) return;
    var card = button.closest('.cbb-cat');
    if (!card) return;
    var collapsed = !card.classList.contains('is-collapsed');
    state.collapsed[catId] = collapsed;
    card.classList.toggle('is-collapsed', collapsed);
    button.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    var body = card.querySelector('.cbb-cat-body');
    if (body) body.hidden = collapsed;
    requestResize();
  }

  // ── confirm modal (destructive actions) ──
  function askConfirm(options) {
    var modal = byId('cbb-confirm-modal');
    if (!modal) return;
    byId('cbb-confirm-title').textContent = options.title || 'Confirm';
    byId('cbb-confirm-message').textContent = options.message || '';
    var okButton = byId('cbb-confirm-ok');
    okButton.textContent = options.confirmLabel || 'Remove';
    okButton.className = 'cbb-btn ' + (options.danger === false ? 'cbb-btn-primary' : 'cbb-btn-danger');
    state.pendingConfirm = typeof options.onConfirm === 'function' ? options.onConfirm : null;
    modal.hidden = false;
    try { okButton.focus(); } catch (error) { /* focus is best effort */ }
  }
  function cancelConfirm() {
    state.pendingConfirm = null;
    var modal = byId('cbb-confirm-modal');
    if (modal) modal.hidden = true;
  }
  function runConfirm() {
    var callback = state.pendingConfirm;
    state.pendingConfirm = null;
    var modal = byId('cbb-confirm-modal');
    if (modal) modal.hidden = true;
    if (typeof callback === 'function') callback();
  }
  function askDeleteDepartment() {
    var dep = currentDepartment();
    if (!dep) return;
    var model = computeModel(DB);
    var info = model.deptById[dep.id] || emptyDeptInfo();
    var message = 'Remove "' + deptDisplayName(dep) + '" with ' + plural(info.categoryCount, 'category') + ' and ' + plural(info.itemCount, 'item') + ' (' + formatMoney(info.expenseTotal) + ' expenses)?';
    if (info.incomeTotal > 0) message += ' It also holds ' + formatMoney(info.incomeTotal) + ' of income.';
    askConfirm({
      title: 'Remove department?',
      message: message,
      confirmLabel: 'Remove department',
      onConfirm: function () {
        var index = -1;
        for (var i = 0; i < DB.departments.length; i++) {
          if (DB.departments[i].id === dep.id) { index = i; break; }
        }
        if (index === -1) return;
        DB.departments.splice(index, 1);
        state.view = 'overview';
        state.currentDeptId = '';
        renderAll();
        persistNow();
        notify('Department removed.', 'success');
      }
    });
  }
  function askDeleteCategory(catId) {
    var dep = currentDepartment();
    var cat = findCategory(dep, catId);
    if (!cat) return;
    var model = computeModel(DB);
    var info = model.catById[catId] || emptyCatInfo();
    var amountText = info.incomeTotal > 0
      ? 'income ' + formatMoney(info.incomeTotal) + ', expenses ' + formatMoney(info.expenseTotal)
      : 'expenses ' + formatMoney(info.expenseTotal);
    askConfirm({
      title: 'Remove category?',
      message: 'Remove category "' + (String(cat.name || '').trim() || 'Untitled category') + '" with ' + plural(info.itemCount, 'item') + ' (' + amountText + ') from ' + deptDisplayName(dep) + '?',
      confirmLabel: 'Remove category',
      onConfirm: function () {
        var index = dep.categories.indexOf(cat);
        if (index === -1) return;
        dep.categories.splice(index, 1);
        delete state.collapsed[catId];
        renderAll();
        persistNow();
      }
    });
  }
  function askDeleteItem(catId, itemId) {
    var dep = currentDepartment();
    var cat = findCategory(dep, catId);
    var item = findItem(cat, itemId);
    if (!cat || !item) return;
    var itemName = String(item.name || '').trim();
    var directionText = item.direction === 'income' ? 'income ' : '';
    askConfirm({
      title: 'Remove item?',
      message: 'Remove ' + (itemName ? '"' + itemName + '"' : 'this item') + ' (' + directionText + formatMoney(itemAmount(item)) + ') from ' + (String(cat.name || '').trim() || 'Untitled category') + '?',
      confirmLabel: 'Remove item',
      onConfirm: function () {
        var index = cat.items.indexOf(item);
        if (index === -1) return;
        cat.items.splice(index, 1);
        renderAll();
        persistNow();
      }
    });
  }

  // ── field editing (delegated input events) ──
  function handleFieldChange(element) {
    var scope = element.getAttribute('data-scope');
    var field = element.getAttribute('data-field');
    if (!scope || !field) return;
    if (state.readOnly) return;
    var changed = false;

    if (scope === 'department') {
      var dep = currentDepartment();
      if (!dep) return;
      if (field === 'name') dep.name = clampText(element.value, 80);
      else if (field === 'manager') dep.manager = clampText(element.value, 80);
      else if (field === 'notes') dep.notes = clampText(element.value, 2000);
      else if (field === 'target') dep.target = clampNum(element.value);
      else return;
      changed = true;
    } else if (scope === 'category') {
      var deptForCategory = currentDepartment();
      var cat = findCategory(deptForCategory, element.getAttribute('data-cat-id'));
      if (!cat) return;
      if (field !== 'name') return;
      cat.name = clampText(element.value, 60);
      changed = true;
    } else if (scope === 'item') {
      var deptForItem = currentDepartment();
      var catForItem = findCategory(deptForItem, element.getAttribute('data-cat-id'));
      var item = findItem(catForItem, element.getAttribute('data-item-id'));
      if (!item) return;
      if (field === 'name') item.name = clampText(element.value, 90);
      else if (field === 'detail') item.detail = clampText(element.value, 160);
      else if (field === 'quantity') item.quantity = clampNum(element.value);
      else if (field === 'unit') item.unit = clampText(element.value, 20);
      else if (field === 'unitCost') item.unitCost = clampNum(element.value);
      else if (field === 'frequency') item.frequency = normalizeFrequency(element.value);
      else if (field === 'customTimes') item.customTimes = clampNum(element.value);
      else if (field === 'type') {
        var rawType = String(element.value || '');
        if (rawType === 'income') {
          item.direction = 'income';
        } else {
          item.direction = 'expense';
          item.funding = normalizeFunding(rawType.split(':')[1]);
        }
      } else return;
      changed = true;
    }

    if (!changed) return;
    refreshComputed();
    persistSoon();
  }
  function onAppInput(event) {
    var element = event.target;
    if (!element || !element.getAttribute) return;
    if (!element.getAttribute('data-scope')) return;
    if (state.readOnly) return;
    handleFieldChange(element);
  }
  function onAppChange(event) {
    var element = event.target;
    if (!element || !element.getAttribute) return;
    if (element.getAttribute('data-dept-switch') === '1') {
      openDepartment(element.value);
      return;
    }
    if (!element.getAttribute('data-scope')) return;
    if (String(element.tagName || '').toLowerCase() !== 'select') return;
    if (state.readOnly) return;
    handleFieldChange(element);
  }
  function onAppClick(event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var actionElement = target.closest('[data-act]');
    if (actionElement) {
      var action = actionElement.getAttribute('data-act');
      if (action === 'back-overview') { showOverview(); return; }
      if (action === 'edit-company') { openCompanyModal(); return; }
      if (action === 'add-department') { addDepartment(); return; }
      if (action === 'starter-departments') { addStarterDepartments(); return; }
      if (action === 'open-import') { if (!state.readOnly) openImportModal(); return; }
      if (action === 'add-category') { addCategory(); return; }
      if (action === 'add-item') { addItem(actionElement.getAttribute('data-cat-id')); return; }
      if (action === 'toggle-category') { toggleCategoryCollapsed(actionElement); return; }
      if (action === 'set-scale') {
        var scale = actionElement.getAttribute('data-scale');
        if ((scale === 'annual' || scale === 'monthly') && scale !== state.scale) {
          state.scale = scale;
          renderAll();
        }
        return;
      }
      if (action === 'delete-department') { if (!state.readOnly) askDeleteDepartment(); return; }
      if (action === 'delete-category') { if (!state.readOnly) askDeleteCategory(actionElement.getAttribute('data-cat-id')); return; }
      if (action === 'delete-item') { if (!state.readOnly) askDeleteItem(actionElement.getAttribute('data-cat-id'), actionElement.getAttribute('data-item-id')); return; }
      return;
    }
    var deptElement = target.closest('.cbb-brow[data-dept-id]');
    if (deptElement) openDepartment(deptElement.getAttribute('data-dept-id'));
  }

  // ── modal helpers ──
  function openModal(id) {
    var modal = byId(id);
    if (!modal) return;
    modal.hidden = false;
    var focusable = modal.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled])') || modal.querySelector('button:not([disabled])');
    if (focusable) {
      try { focusable.focus(); } catch (error) { /* focus is best effort */ }
    }
  }
  function closeModal(id) {
    var modal = byId(id);
    if (modal) modal.hidden = true;
  }
  function closeAllModals() {
    qsa('.cbb-overlay').forEach(function (overlay) { overlay.hidden = true; });
    state.pendingConfirm = null;
  }

  // ── company details modal ──
  function currencyOptionsHtml(selected) {
    var codes = CURRENCY_CODES.slice();
    var current = String(selected || 'USD').toUpperCase();
    if (codes.indexOf(current) === -1) codes.unshift(current);
    return codes.map(function (code) {
      return '<option value="' + code + '"' + (code === current ? ' selected' : '') + '>' + code + '</option>';
    }).join('');
  }
  function openCompanyModal() {
    if (state.readOnly) return;
    byId('cbb-company-name').value = DB.company.name || '';
    byId('cbb-company-year').value = DB.company.fiscalYear || '';
    byId('cbb-company-currency').innerHTML = currencyOptionsHtml(DB.company.currency);
    byId('cbb-company-preparedby').value = DB.company.preparedBy || '';
    byId('cbb-company-notes').value = DB.company.notes || '';
    openModal('cbb-company-modal');
  }
  function saveCompanyModal() {
    if (state.readOnly) return;
    DB.company.name = clampText(byId('cbb-company-name').value, 100);
    DB.company.fiscalYear = clampText(byId('cbb-company-year').value, 24);
    DB.company.currency = String(byId('cbb-company-currency').value || 'USD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'USD';
    DB.company.preparedBy = clampText(byId('cbb-company-preparedby').value, 100);
    DB.company.notes = clampText(byId('cbb-company-notes').value, 2000);
    closeModal('cbb-company-modal');
    renderAll();
    persistNow();
    notify('Company details saved.', 'success');
  }

  // ── JSON backup import modal ──
  function resetImportPreview() {
    state.importCandidate = null;
    var confirmButton = byId('cbb-data-confirm');
    if (confirmButton) confirmButton.hidden = true;
    var preview = byId('cbb-data-preview');
    if (preview) { preview.hidden = true; preview.textContent = ''; }
    var errorBox = byId('cbb-data-error');
    if (errorBox) { errorBox.hidden = true; errorBox.textContent = ''; }
  }
  function showImportError(message) {
    var errorBox = byId('cbb-data-error');
    errorBox.textContent = message;
    errorBox.hidden = false;
    var preview = byId('cbb-data-preview');
    if (preview) preview.hidden = true;
    var confirmButton = byId('cbb-data-confirm');
    if (confirmButton) confirmButton.hidden = true;
    state.importCandidate = null;
  }
  function openImportModal() {
    if (state.readOnly) return;
    byId('cbb-data-textarea').value = '';
    byId('cbb-data-file').value = '';
    resetImportPreview();
    openModal('cbb-data-modal');
  }
  function onImportFileChosen(event) {
    var input = event.target;
    var file = input && input.files && input.files[0];
    if (!file) return;
    if (typeof FileReader !== 'function') {
      showImportError('This browser cannot read the chosen file. Paste the JSON text instead.');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      byId('cbb-data-textarea').value = String(reader.result || '');
      validateImportText();
    };
    reader.onerror = function () {
      showImportError('The chosen file could not be read. Paste the JSON text instead.');
    };
    reader.readAsText(file);
  }
  function validateImportText() {
    resetImportPreview();
    var text = String(byId('cbb-data-textarea').value || '').trim();
    if (!text) {
      showImportError('Paste a JSON backup or choose a .json file first.');
      return;
    }
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      showImportError('That text is not valid JSON. Check for missing quotes or brackets and try again.');
      return;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Array.isArray(parsed.departments)) {
      showImportError('This JSON is not a Company Budget Builder backup: the "departments" list is missing.');
      return;
    }
    var candidate = normalizeData(parsed);
    state.importCandidate = candidate;
    var model = computeModel(candidate);
    var companyName = String(candidate.company.name || '').trim() || 'Untitled company';
    var bits = [companyName, plural(model.departmentCount, 'department'), plural(model.categoryCount, 'category'), plural(model.itemCount, 'item'), 'expenses ' + formatMoney(model.expenseTotal, candidate.company.currency)];
    if (model.incomeTotal > 0) {
      bits.push('income ' + formatMoney(model.incomeTotal, candidate.company.currency));
      bits.push('net ' + formatSignedMoney(model.net, candidate.company.currency));
    }
    var preview = byId('cbb-data-preview');
    preview.textContent = 'Ready to import: ' + bits.join(' \u00b7 ') + '. Replace the current budget?';
    preview.hidden = false;
    byId('cbb-data-confirm').hidden = false;
  }
  function confirmImport() {
    if (state.readOnly) return;
    if (!state.importCandidate) {
      validateImportText();
      return;
    }
    DB = state.importCandidate;
    state.importCandidate = null;
    state.view = 'overview';
    state.currentDeptId = '';
    state.collapsed = {};
    closeModal('cbb-data-modal');
    renderAll();
    persistNow();
    notify('Budget imported.', 'success');
  }

  // ── external change banner ──
  function handleExternalValue(newValue) {
    if (newValue == null) return;
    var incoming = normalizeData(newValue);
    var incomingSignature = dataSignature(incoming);
    if (incomingSignature === state.lastStagedJson) return;
    if (incomingSignature === dataSignature(DB)) return;
    state.pendingExternal = incoming;
    var banner = byId('cbb-external');
    if (banner) banner.hidden = false;
  }
  function loadExternalValue() {
    if (!state.pendingExternal) return;
    DB = state.pendingExternal;
    state.pendingExternal = null;
    var banner = byId('cbb-external');
    if (banner) banner.hidden = true;
    state.lastStagedJson = dataSignature(DB);
    if (state.view === 'department' && !findDepartment(state.currentDeptId)) {
      state.view = 'overview';
      state.currentDeptId = '';
    }
    renderAll();
    setSaveState('saved');
    notify('Latest budget loaded.', 'info');
  }

  // ── export menu and export builders ──
  function toggleExportMenu(forceOpen) {
    var wrap = byId('cbb-export-wrap');
    var menu = byId('cbb-export-menu');
    var trigger = byId('cbb-export-trigger');
    if (!wrap || !menu || !trigger) return;
    var open = typeof forceOpen === 'boolean' ? forceOpen : menu.hidden;
    menu.hidden = !open;
    wrap.classList.toggle('is-open', open);
    trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function closeExportMenu() { toggleExportMenu(false); }
  function allowExportPdf() {
    var value = String(tool.param('allowExportPdf', 'no') || '').toLowerCase();
    return value === 'yes' || value === 'true' || value === '1' || value === 'on';
  }
  function budgetFileBase() {
    var company = String(DB.company.name || '').trim() || 'company';
    var year = String(DB.company.fiscalYear || '').trim();
    return 'company-budget-' + slugify(company) + (year ? '-' + slugify(year) : '');
  }
  function downloadFile(content, filename, mimeType) {
    try {
      var blob = new Blob([content], { type: mimeType || 'text/plain' });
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
        } catch (error) { /* cleanup is best effort */ }
      }, 1500);
      return true;
    } catch (error) {
      console.warn('[CBB] Download failed:', error);
      return false;
    }
  }
  function csvCell(value) {
    var text = String(value == null ? '' : value);
    if (/[",\r\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }
  function buildCsvText() {
    var model = computeModel(DB);
    var lines = [];
    lines.push(['Department', 'Category', 'Item', 'Details', 'Type', 'Funding', 'Quantity', 'Unit', 'Unit cost', 'Frequency', 'Times per year', 'Item budget', 'Department budget', 'Currency', 'Fiscal year'].map(csvCell).join(','));
    DB.departments.forEach(function (dep) {
      var deptInfo = model.deptById[dep.id] || emptyDeptInfo();
      (dep.categories || []).forEach(function (cat) {
        (cat.items || []).forEach(function (item) {
          var income = item.direction === 'income';
          var fundingDef = FUNDING_BY_ID[normalizeFunding(item.funding)];
          lines.push([
            deptDisplayName(dep),
            String(cat.name || '').trim() || 'Untitled category',
            String(item.name || '').trim(),
            String(item.detail || '').trim(),
            income ? 'Income' : 'Expense',
            income ? '-' : (fundingDef ? fundingDef.label : 'Mandatory'),
            clampNum(item.quantity),
            String(item.unit || '').trim(),
            clampNum(item.unitCost),
            frequencyLabel(item.frequency),
            frequencyFactor(item),
            itemAmount(item).toFixed(2),
            roundMoney(deptInfo.expenseTotal).toFixed(2),
            currencyCode(),
            String(DB.company.fiscalYear || '').trim()
          ].map(csvCell).join(','));
        });
      });
    });
    return lines.join('\r\n');
  }
  function exportCsv() {
    var csv = '\ufeff' + buildCsvText();
    var downloaded = downloadFile(csv, budgetFileBase() + '-items.csv', 'text/csv;charset=utf-8');
    notify(downloaded ? 'CSV downloaded.' : 'The CSV could not be downloaded.', downloaded ? 'success' : 'error');
  }
  function downloadJsonBackup() {
    var payload = storedPayload(DB);
    var downloaded = downloadFile(JSON.stringify(payload, null, 2), budgetFileBase() + '.json', 'application/json');
    notify(downloaded ? 'JSON backup downloaded.' : 'The JSON backup could not be downloaded.', downloaded ? 'success' : 'error');
  }
  function copyJsonBackup() {
    var text = JSON.stringify(storedPayload(DB), null, 2);
    copyTextToClipboard(text, 'Budget JSON copied.');
  }
  function copyTextToClipboard(text, successMessage) {
    function fallback() {
      var area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var copied = false;
      try { copied = document.execCommand('copy'); } catch (error) { copied = false; }
      document.body.removeChild(area);
      if (copied) notify(successMessage, 'success');
      else notify('Copy failed - use Download JSON instead.', 'error');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        notify(successMessage, 'success');
      }).catch(fallback);
    } else {
      fallback();
    }
  }

  // report document CSS (inline in the exported report)
  var REPORT_CSS = [
    '@page { size: A4 landscape; margin: 12mm; }',
    '* { box-sizing: border-box; }',
    'body { margin: 0; font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; font-size: 9.5pt; line-height: 1.4; }',
    '.rp-hint { border: 1px solid #fcd34d; border-radius: 8px; padding: 7px 10px; font-size: 9pt; margin-bottom: 12px; }',
    '.rp-eyebrow { margin: 0 0 2px; font-size: 8.5pt; font-weight: 700; letter-spacing: 1.3px; text-transform: uppercase; color: #0f766e; }',
    'h1 { margin: 0 0 2px; font-size: 19pt; letter-spacing: -.3px; }',
    '.rp-sub { margin: 0 0 10px; color: #475569; font-size: 9pt; }',
    'h2 { margin: 14px 0 6px; padding-bottom: 3px; border-bottom: 1.5px solid #1d4ed8; color: #1e3a8a; font-size: 12pt; }',
    'h3 { margin: 11px 0 2px; font-size: 11pt; }',
    'h4 { margin: 8px 0 3px; color: #0f766e; font-size: 9.5pt; text-transform: uppercase; letter-spacing: .4px; }',
    '.rp-cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 7px; margin: 0 0 8px; }',
    '.rp-card { border: 1px solid #cbd5e1; border-radius: 7px; padding: 6px 9px; }',
    '.rp-card-label { font-size: 7.5pt; font-weight: 700; letter-spacing: .5px; text-transform: uppercase; color: #64748b; }',
    '.rp-card-value { margin-top: 1px; font-size: 12pt; font-weight: 700; overflow-wrap: anywhere; }',
    '.rp-method { border: 1px solid #a7f3d0; border-radius: 7px; padding: 7px 10px; margin: 0 0 10px; font-size: 9pt; }',
    'table { width: 100%; border-collapse: collapse; margin: 3px 0 8px; }',
    'th, td { border: 1px solid #cbd5e1; padding: 4px 6px; text-align: left; vertical-align: top; font-size: 8.5pt; }',
    'th { font-size: 7.5pt; font-weight: 700; letter-spacing: .4px; text-transform: uppercase; }',
    'tr { break-inside: avoid; }',
    '.rp-num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }',
    '.rp-total-row td { font-weight: 700; }',
    '.rp-dept { margin-bottom: 7px; }',
    '.rp-dept-meta { margin: 0 0 4px; color: #475569; font-size: 8.5pt; }',
    '.rp-dept-total { display: flex; justify-content: space-between; gap: 12px; margin: 2px 0 6px; padding: 5px 8px; border: 1.5px solid #a7f3d0; border-radius: 6px; font-size: 9.5pt; font-weight: 700; }',
    '.rp-notes { border: 1px solid #cbd5e1; border-radius: 7px; padding: 7px 9px; font-size: 9pt; white-space: pre-wrap; }',
    '.rp-foot { margin-top: 14px; padding-top: 5px; border-top: 1px solid #cbd5e1; color: #64748b; font-size: 8pt; }',
    '@media print { .rp-hint { display: none; } }'
  ].join('\n');

  function reportCard(label, value) {
    return '<div class="rp-card"><div class="rp-card-label">' + esc(label) + '</div><div class="rp-card-value">' + esc(value) + '</div></div>';
  }
  function buildReportHtml() {
    var model = computeModel(DB);
    var hasIncome = model.incomeTotal > 0;
    var companyName = String(DB.company.name || '').trim() || 'Untitled company';
    var period = String(DB.company.fiscalYear || '').trim();
    var generated = todayLabel();
    var parts = [];
    parts.push('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(companyName + ' - Company budget' + (period ? ' ' + period : '')) + '</title><style>' + REPORT_CSS + '</style></head><body>');
    parts.push('<div class="rp-hint">Use your browser Print (Ctrl+P or Cmd+P) and choose "Save as PDF" to create the PDF file.</div>');
    parts.push('<p class="rp-eyebrow">Company budget' + (period ? ' \u00b7 ' + esc(period) : '') + '</p>');
    parts.push('<h1>' + esc(companyName) + '</h1>');
    var subParts = [];
    if (String(DB.company.preparedBy || '').trim()) subParts.push('Prepared by ' + esc(DB.company.preparedBy.trim()));
    subParts.push('Currency ' + esc(currencyCode()));
    subParts.push('Generated ' + esc(generated));
    parts.push('<p class="rp-sub">' + subParts.join(' \u00b7 ') + '</p>');

    parts.push('<div class="rp-cards">' +
      reportCard('Planned expenses (induced)', formatMoney(model.expenseTotal)) +
      reportCard('Departments', String(model.departmentCount)) +
      reportCard('Categories', String(model.categoryCount)) +
      reportCard('Line items', String(model.itemCount)) +
    '</div>');
    if (hasIncome) {
      parts.push('<div class="rp-cards">' +
        reportCard('Income', formatMoney(model.incomeTotal)) +
        reportCard('Net (income - expenses)', formatSignedMoney(model.net)) +
        reportCard('Mandatory', formatMoney(model.funding.mandatory)) +
        reportCard('Grant', formatMoney(model.funding.grant)) +
      '</div>');
    }
    parts.push('<div class="rp-method"><strong>Induction method (bottom-up):</strong> each item budget = quantity \u00d7 unit cost \u00d7 times per year. Category budgets sum their items; each department budget sums its categories; the company budget sums the department budgets. Every expense item carries a funding source (Mandatory, Additional, Grant or Own revenue) and every funding column is the sum of its items. Income lines are shown separately from expenses.</div>');

    parts.push('<h2>Department budgets</h2>');
    var headerCells = '<th>Department</th><th>Manager / owner</th><th class="rp-num">Mandatory</th><th class="rp-num">Additional</th><th class="rp-num">Grant</th><th class="rp-num">Own revenue</th><th class="rp-num">Total</th>' +
      (hasIncome ? '<th class="rp-num">Income</th><th class="rp-num">Net</th>' : '');
    var summaryRows = DB.departments.map(function (dep) {
      var info = model.deptById[dep.id] || emptyDeptInfo();
      var share = shareRatio(info.expenseTotal, model.expenseTotal);
      return '<tr>' +
        '<td>' + esc(deptDisplayName(dep)) + '</td>' +
        '<td>' + esc(String(dep.manager || '').trim() || '-') + '</td>' +
        '<td class="rp-num">' + esc(formatMoney(info.funding.mandatory)) + '</td>' +
        '<td class="rp-num">' + esc(formatMoney(info.funding.additional)) + '</td>' +
        '<td class="rp-num">' + esc(formatMoney(info.funding.grant)) + '</td>' +
        '<td class="rp-num">' + esc(formatMoney(info.funding.own)) + '</td>' +
        '<td class="rp-num">' + esc(formatMoney(info.expenseTotal)) + '<br><span style="font-weight:400;color:#64748b;">' + esc(formatPercentValue(share)) + '</span></td>' +
        (hasIncome ? '<td class="rp-num">' + (info.incomeTotal > 0 ? esc(formatMoney(info.incomeTotal)) : '-') + '</td><td class="rp-num">' + (info.incomeTotal > 0 ? esc(formatSignedMoney(info.net)) : '-') + '</td>' : '') +
      '</tr>';
    }).join('');
    var totalCells = '<td colspan="2">Total</td>' +
      FUNDING_SOURCES.map(function (source) { return '<td class="rp-num">' + esc(formatMoney(model.funding[source.id] || 0)) + '</td>'; }).join('') +
      '<td class="rp-num">' + esc(formatMoney(model.expenseTotal)) + '</td>' +
      (hasIncome ? '<td class="rp-num">' + esc(formatMoney(model.incomeTotal)) + '</td><td class="rp-num">' + esc(formatSignedMoney(model.net)) + '</td>' : '');
    parts.push('<table><thead><tr>' + headerCells + '</tr></thead><tbody>' + summaryRows + '<tr class="rp-total-row">' + totalCells + '</tr></tbody></table>');

    parts.push('<h2>Department details</h2>');
    if (!DB.departments.length) parts.push('<p>No departments have been added yet.</p>');
    DB.departments.forEach(function (dep) {
      var info = model.deptById[dep.id] || emptyDeptInfo();
      var metaBits = [];
      if (String(dep.manager || '').trim()) metaBits.push('Manager: ' + dep.manager.trim());
      metaBits.push(plural(info.categoryCount, 'category'));
      metaBits.push(plural(info.itemCount, 'item'));
      if (clampNum(dep.target) > 0) metaBits.push('Control target: ' + formatMoney(dep.target));
      parts.push('<section class="rp-dept">');
      parts.push('<h3>' + esc(deptDisplayName(dep)) + '</h3>');
      parts.push('<p class="rp-dept-meta">' + esc(metaBits.join(' \u00b7 ')) + '</p>');
      if (!dep.categories.length) parts.push('<p>No categories yet.</p>');
      dep.categories.forEach(function (cat) {
        var catInfo = model.catById[cat.id] || emptyCatInfo();
        var catName = String(cat.name || '').trim() || 'Untitled category';
        var catHasIncome = catInfo.incomeTotal > 0;
        parts.push('<h4>' + esc(catName) + ' - ' + esc(catHasIncome ? formatSignedMoney(catInfo.net) : formatMoney(catInfo.expenseTotal)) + '</h4>');
        if (!cat.items.length) {
          parts.push('<p>No items in this category.</p>');
          return;
        }
        var itemRows = cat.items.map(function (item) {
          var income = item.direction === 'income';
          var itemName = String(item.name || '').trim() || 'Untitled item';
          var detail = String(item.detail || '').trim();
          var fundingText = income ? 'Income' : (FUNDING_BY_ID[normalizeFunding(item.funding)] || { label: 'Mandatory' }).label;
          return '<tr>' +
            '<td>' + esc(itemName) + (detail ? '<br><span style="color:#64748b;font-size:8pt;">' + esc(detail) + '</span>' : '') + '</td>' +
            '<td>' + esc(income ? 'Income' : 'Expense') + '</td>' +
            '<td>' + esc(fundingText) + '</td>' +
            '<td class="rp-num">' + esc(formatNumber(clampNum(item.quantity))) + '</td>' +
            '<td>' + esc(String(item.unit || '').trim()) + '</td>' +
            '<td class="rp-num">' + esc(formatMoney(clampNum(item.unitCost))) + '</td>' +
            '<td>' + esc(frequencyLabel(item.frequency)) + '</td>' +
            '<td class="rp-num">' + esc(frequencyFactorText(item)) + '</td>' +
            '<td class="rp-num">' + esc(income ? '+' + formatMoney(itemAmount(item)) : formatMoney(itemAmount(item))) + '</td>' +
          '</tr>';
        }).join('');
        var catFooter = catHasIncome
          ? 'Category net (' + esc(catName) + ') - income ' + esc(formatMoney(catInfo.incomeTotal)) + ', expenses ' + esc(formatMoney(catInfo.expenseTotal))
          : 'Category budget (' + esc(catName) + ')';
        parts.push('<table><thead><tr><th>Item</th><th>Type</th><th>Funding</th><th class="rp-num">Qty</th><th>Unit</th><th class="rp-num">Unit cost</th><th>Frequency</th><th class="rp-num">Times/yr</th><th class="rp-num">Annual</th></tr></thead><tbody>' +
          itemRows +
          '<tr class="rp-total-row"><td colspan="8">' + catFooter + '</td><td class="rp-num">' + esc(catHasIncome ? formatSignedMoney(catInfo.net) : formatMoney(catInfo.expenseTotal)) + '</td></tr>' +
        '</tbody></table>');
      });
      parts.push('<div class="rp-dept-total"><span>Department budget (induced)</span><span>' + esc(formatMoney(info.expenseTotal)) + '</span></div>');
      if (info.incomeTotal > 0) {
        parts.push('<div class="rp-dept-total"><span>Income ' + esc(formatMoney(info.incomeTotal)) + ' \u00b7 net</span><span>' + esc(formatSignedMoney(info.net)) + '</span></div>');
      }
      if (String(dep.notes || '').trim()) {
        parts.push('<div class="rp-notes"><strong>Department notes:</strong> ' + esc(dep.notes.trim()) + '</div>');
      }
      parts.push('</section>');
    });

    if (String(DB.company.notes || '').trim()) {
      parts.push('<h2>Company budget notes</h2><div class="rp-notes">' + esc(DB.company.notes.trim()) + '</div>');
    }
    parts.push('<div class="rp-foot">Generated by Company Budget Builder' + (period ? ' \u00b7 ' + esc(period) : '') + ' \u00b7 ' + esc(generated) + '</div>');
    parts.push('</body></html>');
    return parts.join('');
  }

  function exportReportPdf() {
    var html = buildReportHtml();
    var filename = budgetFileBase() + '-report';
    var canUseCmsExport = allowExportPdf() && typeof tool.requestExportPdf === 'function';
    if (!canUseCmsExport) {
      var saved = downloadFile(html, filename + '.html', 'text/html;charset=utf-8');
      notify(saved ? 'Report downloaded as an HTML file - open it and print to PDF.' : 'The report could not be exported.', saved ? 'success' : 'error');
      return;
    }
    notify('Building the budget report...', 'info');
    tool.requestExportPdf({ html: html, filename: filename, landscape: true }, function (error, file) {
      if (error || !file || !file.url) {
        console.warn('[CBB] requestExportPdf failed:', error);
        var fallbackSaved = downloadFile(html, filename + '.html', 'text/html;charset=utf-8');
        notify(fallbackSaved ? 'PDF export is unavailable right now - the report was downloaded as HTML instead.' : 'The report could not be exported.', fallbackSaved ? 'warning' : 'error');
        return;
      }
      notify('Budget report ready. Print it to PDF from the new tab.', 'success');
      try {
        if (typeof tool.openUrl === 'function') tool.openUrl(file.url);
        else downloadFile(html, filename + '.html', 'text/html;charset=utf-8');
      } catch (openError) {
        downloadFile(html, filename + '.html', 'text/html;charset=utf-8');
      }
    });
  }

  // ── presentation export: visual 16:9 slide deck built from the induced model ──
  var PR_FUNDING_COLORS = { mandatory: '#123A5E', additional: '#94A3B8', grant: '#C08A2E', own: '#0E7C6B' };
  var PR_FUNDING_CLASS = { mandatory: 'p-seg-m', additional: 'p-seg-a', grant: 'p-seg-g', own: 'p-seg-o' };
  var PRESENTATION_CSS = [
    '@page { size: 1280px 720px; margin: 0; }',
    '* { box-sizing: border-box; }',
    'html, body { margin: 0; padding: 0; background: #ffffff; }',
    'body { font-family: "Segoe UI", Arial, sans-serif; color: #16283c; -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
    '.pr-hint { margin: 0; padding: 9px 16px; background: #fff7e6; border-bottom: 1px solid #f2d18b; color: #7a5718; font-size: 12.5px; }',
    '.pr-deck { background: #e7ecf2; padding: 18px 0 26px; }',
    '.pr-slide { position: relative; width: 1280px; height: 720px; margin: 0 auto 18px; padding: 38px 54px 50px; overflow: hidden; background: #ffffff; display: flex; flex-direction: column; border-radius: 8px; box-shadow: 0 12px 30px rgba(15, 42, 71, .16); page-break-after: always; break-after: page; }',
    '.pr-slide:last-child { page-break-after: auto; break-after: auto; }',
    '@media print { .pr-hint { display: none; } .pr-deck { background: #ffffff; padding: 0; } .pr-slide { margin: 0; border-radius: 0; box-shadow: none; } }',
    '.p-head { flex: none; margin-bottom: 16px; }',
    '.p-kicker { margin: 0 0 6px; font-size: 11px; font-weight: 800; letter-spacing: .17em; text-transform: uppercase; color: #c8102e; }',
    '.p-title { margin: 0; font-size: 33px; line-height: 1.12; font-weight: 800; letter-spacing: -.015em; color: #0f2a47; }',
    '.p-sub { margin: 6px 0 0; font-size: 14px; line-height: 1.4; color: #42566c; }',
    '.p-body { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 16px; }',
    '.p-foot { position: absolute; left: 54px; right: 54px; bottom: 16px; display: flex; justify-content: space-between; gap: 16px; padding-top: 8px; border-top: 1px solid #e1e8ef; font-size: 10px; color: #8fa0b2; }',
    '.p-foot span:last-child { font-weight: 800; letter-spacing: .05em; font-variant-numeric: tabular-nums; white-space: nowrap; }',
    '.p-foot-light { border-top-color: rgba(255, 255, 255, .18); color: rgba(255, 255, 255, .56); }',
    '.p-note { margin: 0; padding: 9px 13px; border-left: 3px solid #c8102e; border-radius: 0 10px 10px 0; background: #f5f7fa; font-size: 11.5px; line-height: 1.45; color: #42566c; }',
    '.p-empty { margin: 0; font-size: 16px; color: #42566c; }',
    '.p-kpis { display: grid; gap: 12px; }',
    '.p-kpis-2 { grid-template-columns: repeat(2, 1fr); }',
    '.p-kpis-3 { grid-template-columns: repeat(3, 1fr); }',
    '.p-kpi { border: 1px solid #e1e8ef; border-radius: 14px; padding: 14px 16px 13px; background: #ffffff; min-width: 0; }',
    '.p-k-label { display: block; font-size: 9.5px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #6e8195; }',
    '.p-k-value { display: block; margin-top: 5px; font-size: 26px; line-height: 1.1; font-weight: 800; letter-spacing: -.02em; color: #0f2a47; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }',
    '.p-k-sub { display: block; margin-top: 4px; font-size: 11px; font-style: normal; line-height: 1.4; color: #42566c; }',
    '.p-summary-grid { display: grid; grid-template-columns: 372px 1fr; gap: 20px; align-items: stretch; }',
    '.p-card { border: 1px solid #e1e8ef; border-radius: 16px; background: #ffffff; }',
    '.p-card-pad { padding: 16px 18px; }',
    '.p-donut-wrap { display: flex; flex-direction: column; align-items: center; gap: 14px; }',
    '.p-donut { position: relative; width: 214px; height: 214px; border-radius: 50%; }',
    '.p-donut::after { content: ""; position: absolute; inset: 42px; border-radius: 50%; background: #ffffff; }',
    '.p-donut-center { position: absolute; inset: 0; z-index: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }',
    '.p-donut-center strong { font-size: 20px; font-weight: 800; color: #0f2a47; font-variant-numeric: tabular-nums; }',
    '.p-donut-center span { margin-top: 2px; font-size: 9px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #6e8195; }',
    '.p-legend { width: 100%; display: flex; flex-direction: column; gap: 7px; }',
    '.p-legend div { display: flex; align-items: center; gap: 8px; font-size: 12px; color: #42566c; }',
    '.p-legend i { flex: none; width: 10px; height: 10px; border-radius: 50%; }',
    '.p-legend b { margin-left: auto; color: #0f2a47; font-variant-numeric: tabular-nums; white-space: nowrap; }',
    '.p-legend b em { font-style: normal; font-weight: 600; color: #6e8195; }',
    '.p-legend-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 6px 16px; font-size: 11px; color: #42566c; }',
    '.p-legend-row i { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 5px; }',
    '.p-bars { display: flex; flex-direction: column; gap: 8px; min-width: 0; }',
    '.p-brow { display: grid; grid-template-columns: 262px 1fr 132px; align-items: center; gap: 12px; }',
    '.p-bname { font-size: 12.5px; font-weight: 600; color: #16283c; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '.p-bname em { display: block; font-style: normal; font-size: 9.5px; font-weight: 500; color: #6e8195; }',
    '.p-track { height: 22px; border-radius: 6px; background: #f1f4f8; overflow: hidden; }',
    '.p-fill { display: flex; height: 100%; border-radius: 6px; overflow: hidden; }',
    '.p-fill span { display: block; height: 100%; }',
    '.p-val { text-align: right; font-size: 12.5px; font-weight: 800; color: #0f2a47; white-space: nowrap; font-variant-numeric: tabular-nums; }',
    '.p-val em { display: block; font-style: normal; font-size: 10px; font-weight: 700; color: #6e8195; }',
    '.p-seg-m { background: #123A5E; }',
    '.p-seg-a { background: #94A3B8; }',
    '.p-seg-g { background: #C08A2E; }',
    '.p-seg-o { background: #0E7C6B; }',
    '.p-net-row { display: grid; grid-template-columns: 300px 1fr 124px; align-items: center; gap: 12px; }',
    '.p-net-track { position: relative; height: 22px; border-radius: 6px; background: #f1f4f8; }',
    '.p-net-track::before { content: ""; position: absolute; left: 50%; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: #b9c6d5; z-index: 1; }',
    '.p-net-bar { position: absolute; top: 0; height: 22px; }',
    '.p-net-bar.is-pos { left: 50%; background: #157f3c; border-radius: 0 6px 6px 0; }',
    '.p-net-bar.is-neg { right: 50%; background: #c8102e; border-radius: 6px 0 0 6px; }',
    '.p-val.is-pos { color: #157f3c; }',
    '.p-val.is-neg { color: #c8102e; }',
    '.p-cover, .p-close { background: radial-gradient(115% 130% at 82% 0%, #1d436c 0%, #0e2942 46%, #071626 100%); color: #ffffff; }',
    '.p-cover-grid { flex: 1; display: grid; grid-template-columns: 1.12fr .88fr; gap: 40px; align-items: center; }',
    '.p-eyebrow-l { margin: 0 0 10px; font-size: 11px; font-weight: 800; letter-spacing: .2em; text-transform: uppercase; color: #f0a3ae; }',
    '.p-cover h1 { margin: 0 0 10px; font-size: 50px; line-height: 1.06; font-weight: 800; letter-spacing: -.03em; }',
    '.p-cover-sub { margin: 0 0 20px; font-size: 20px; color: rgba(255, 255, 255, .85); }',
    '.p-chips { display: flex; flex-wrap: wrap; gap: 8px; }',
    '.p-chips span { padding: 6px 13px; border: 1px solid rgba(255, 255, 255, .24); border-radius: 999px; font-size: 12px; color: rgba(255, 255, 255, .88); background: rgba(255, 255, 255, .06); }',
    '.p-cover-panel { border: 1px solid rgba(255, 255, 255, .16); border-radius: 18px; background: rgba(255, 255, 255, .06); padding: 18px 22px; }',
    '.p-cp-row { padding: 12px 0; border-bottom: 1px solid rgba(255, 255, 255, .13); }',
    '.p-cp-row:last-child { border-bottom: none; }',
    '.p-cp-row span { display: block; font-size: 11.5px; color: rgba(255, 255, 255, .66); }',
    '.p-cp-row strong { display: block; font-size: 26px; font-weight: 800; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }',
    '.p-cp-row em { display: block; margin-top: 1px; font-style: normal; font-size: 11px; color: rgba(255, 255, 255, .6); }',
    '.p-close { align-items: center; justify-content: center; text-align: center; }',
    '.p-close h1 { margin: 0 0 10px; font-size: 50px; font-weight: 800; letter-spacing: -.03em; color: #ffffff; }',
    '.p-close-sub { margin: 0 0 20px; font-size: 18px; font-weight: 600; color: rgba(255, 255, 255, .9); }',
    '.p-close .p-chips { justify-content: center; max-width: 860px; margin-bottom: 16px; }',
    '.p-close-note { margin: 0; max-width: 720px; font-size: 11.5px; line-height: 1.55; color: rgba(255, 255, 255, .62); }'
  ].join('\n');

  function pad2(value) {
    var n = Math.max(0, Math.floor(toNumber(value)));
    return (n < 10 ? '0' : '') + n;
  }
  function presentationData() {
    var model = computeModel(DB);
    var funds = FUNDING_SOURCES.map(function (source) {
      var amount = roundMoney(model.funding[source.id] || 0);
      return { id: source.id, label: source.label, amount: amount, share: shareRatio(amount, model.expenseTotal) };
    });
    var departments = DB.departments.map(function (dep) {
      var info = model.deptById[dep.id] || emptyDeptInfo();
      return { name: deptDisplayName(dep), info: info };
    });
    var withExpense = departments.filter(function (entry) { return entry.info.expenseTotal > 0; })
      .sort(function (first, second) { return second.info.expenseTotal - first.info.expenseTotal; });
    var withIncome = departments.filter(function (entry) { return entry.info.incomeTotal > 0; })
      .sort(function (first, second) { return first.info.net - second.info.net; });
    var categoryMap = {};
    DB.departments.forEach(function (dep) {
      (dep.categories || []).forEach(function (cat) {
        var info = model.catById[cat.id] || emptyCatInfo();
        if (info.expenseTotal <= 0) return;
        var name = String(cat.name || '').trim() || 'Untitled category';
        if (!categoryMap[name]) categoryMap[name] = { name: name, amount: 0 };
        categoryMap[name].amount = roundMoney(categoryMap[name].amount + info.expenseTotal);
      });
    });
    var categories = Object.keys(categoryMap).map(function (key) { return categoryMap[key]; })
      .sort(function (first, second) { return second.amount - first.amount; });
    return {
      model: model,
      company: String(DB.company.name || '').trim() || 'Untitled company',
      period: String(DB.company.fiscalYear || '').trim(),
      preparedBy: String(DB.company.preparedBy || '').trim(),
      generated: todayLabel(),
      currency: currencyCode(),
      funds: funds,
      departments: withExpense,
      incomeDepartments: withIncome,
      categories: categories,
      hasIncome: model.incomeTotal > 0
    };
  }
  function prFoot(data, index, total, light) {
    var bits = [data.company];
    if (data.period) bits.push(data.period);
    bits.push('Budget presentation');
    return '<footer class="p-foot' + (light ? ' p-foot-light' : '') + '"><span>' + esc(bits.join(' \u00b7 ')) + '</span><span>' + pad2(index) + ' / ' + pad2(total) + '</span></footer>';
  }
  function prHead(kicker, title, sub) {
    return '<header class="p-head"><p class="p-kicker">' + esc(kicker) + '</p><h2 class="p-title">' + esc(title) + '</h2>' + (sub ? '<p class="p-sub">' + esc(sub) + '</p>' : '') + '</header>';
  }
  function prKpi(label, value, sub) {
    return '<div class="p-kpi"><span class="p-k-label">' + esc(label) + '</span><strong class="p-k-value">' + esc(value) + '</strong>' + (sub ? '<em class="p-k-sub">' + esc(sub) + '</em>' : '') + '</div>';
  }
  function prFundingLegend(funds) {
    return '<div class="p-legend">' + funds.map(function (fund) {
      return '<div><i style="background:' + PR_FUNDING_COLORS[fund.id] + '"></i><span>' + esc(fund.label) + '</span><b>' + esc(formatMoney(fund.amount)) + (fund.share > 0 ? ' <em>(' + esc(formatPercentValue(fund.share)) + ')</em>' : '') + '</b></div>';
    }).join('') + '</div>';
  }
  function prDonutStyle(funds, total) {
    if (total <= 0) return 'background:#eef2f6;';
    var stops = [];
    var start = 0;
    funds.forEach(function (fund) {
      if (fund.amount <= 0) return;
      var end = Math.min(100, start + (fund.amount / total) * 100);
      stops.push(PR_FUNDING_COLORS[fund.id] + ' ' + start.toFixed(2) + '% ' + end.toFixed(2) + '%');
      start = end;
    });
    if (!stops.length) return 'background:#eef2f6;';
    return 'background:conic-gradient(' + stops.join(', ') + ');';
  }
  function prBarChart(rows, maxValue) {
    var max = maxValue > 0 ? maxValue : 1;
    return '<div class="p-bars">' + rows.map(function (row) {
      var fillWidth = Math.max(0, Math.min(100, (row.value / max) * 100));
      var segments = (row.segments || []).filter(function (seg) { return seg.amount > 0; });
      var inner;
      if (segments.length && row.value > 0) {
        inner = segments.map(function (seg) {
          return '<span class="' + (PR_FUNDING_CLASS[seg.id] || '') + '" style="width:' + ((seg.amount / row.value) * 100).toFixed(2) + '%"></span>';
        }).join('');
      } else {
        inner = '<span class="p-seg-m" style="width:100%"></span>';
      }
      return '<div class="p-brow"><span class="p-bname" title="' + esc(row.name) + '">' + esc(row.name) + '</span>' +
        '<div class="p-track"><div class="p-fill" style="width:' + fillWidth.toFixed(2) + '%">' + inner + '</div></div>' +
        '<span class="p-val">' + esc(row.valueText || formatMoney(row.value)) + (row.sub ? '<em>' + esc(row.sub) + '</em>' : '') + '</span></div>';
    }).join('') + '</div>';
  }
  function prCoverSlide(data, index, total) {
    var model = data.model;
    var chips = [data.currency + ' \u00b7 ' + data.generated];
    if (data.preparedBy) chips.push('Prepared by ' + data.preparedBy);
    var rows = '<div class="p-cp-row"><span>Payments from the core budget (Mandatory)</span><strong>' + esc(formatMoney(model.funding.mandatory || 0)) + '</strong><em>' + esc(formatPercentValue(shareRatio(model.funding.mandatory || 0, model.expenseTotal)) + ' of planned expenses') + '</em></div>' +
      '<div class="p-cp-row"><span>Planned expenses</span><strong>' + esc(formatMoney(model.expenseTotal)) + '</strong><em>' + esc(plural(model.departmentCount, 'department') + ' \u00b7 ' + plural(model.itemCount, 'item')) + '</em></div>';
    if (data.hasIncome) {
      rows += '<div class="p-cp-row"><span>Income \u00b7 net</span><strong>' + esc(formatMoney(model.incomeTotal) + ' \u00b7 ' + formatSignedMoney(model.net)) + '</strong><em>Income lines are shown separately from expenses</em></div>';
    }
    return '<section class="pr-slide p-cover"><div class="p-cover-grid"><div>' +
      '<p class="p-eyebrow-l">' + esc('Company budget' + (data.period ? ' \u00b7 ' + data.period : '')) + '</p>' +
      '<h1>' + esc(data.company) + '</h1>' +
      '<p class="p-cover-sub">Budget presentation</p>' +
      '<div class="p-chips">' + chips.map(function (chip) { return '<span>' + esc(chip) + '</span>'; }).join('') + '</div>' +
      '</div><div class="p-cover-panel">' + rows + '</div></div>' + prFoot(data, index, total, true) + '</section>';
  }
  function prSummarySlide(data, index, total) {
    var model = data.model;
    var otherFunding = roundMoney((model.funding.additional || 0) + (model.funding.grant || 0) + (model.funding.own || 0));
    var kpis = '<div class="p-kpis p-kpis-2">' +
      prKpi('Planned expenses', formatMoney(model.expenseTotal), 'Monthly ' + formatMoney(model.expenseTotal / 12)) +
      prKpi('Mandatory - core budget', formatMoney(model.funding.mandatory || 0), formatPercentValue(shareRatio(model.funding.mandatory || 0, model.expenseTotal)) + ' of planned expenses') +
      prKpi('Other funding', formatMoney(otherFunding), 'Grant ' + formatMoney(model.funding.grant || 0) + ' \u00b7 own revenue ' + formatMoney(model.funding.own || 0) + ' \u00b7 additional ' + formatMoney(model.funding.additional || 0)) +
      prKpi('Structure', String(model.departmentCount), plural(model.categoryCount, 'category') + ' \u00b7 ' + plural(model.itemCount, 'item')) +
    '</div>';
    var donut = '<div class="p-donut-wrap"><div class="p-donut" style="' + prDonutStyle(data.funds, model.expenseTotal) + '"><div class="p-donut-center"><strong>' + esc(formatMoney(model.expenseTotal)) + '</strong><span>' + esc(data.currency + ' total') + '</span></div></div>' + prFundingLegend(data.funds) + '</div>';
    return '<section class="pr-slide">' + prHead('Budget summary', 'Budget at a glance', 'Funding sources are induced from the items; Mandatory is the part paid from the core budget.') +
      '<div class="p-body"><div class="p-summary-grid"><div class="p-card p-card-pad">' + donut + '</div>' + kpis + '</div></div>' + prFoot(data, index, total) + '</section>';
  }
  function prCoreSlide(data, index, total) {
    var model = data.model;
    var mandatoryTotal = model.funding.mandatory || 0;
    var useMandatory = mandatoryTotal > 0;
    var rowsData = data.departments.map(function (entry) {
      var value = useMandatory ? (entry.info.funding.mandatory || 0) : entry.info.expenseTotal;
      return { name: entry.name, value: roundMoney(value) };
    }).filter(function (row) { return row.value > 0; }).sort(function (first, second) { return second.value - first.value; });
    var limit = 12;
    var rows = rowsData.slice(0, limit);
    var rest = rowsData.slice(limit);
    if (rest.length) {
      var restSum = rest.reduce(function (sum, row) { return sum + row.value; }, 0);
      rows.push({ name: 'Other departments (' + rest.length + ')', value: roundMoney(restSum) });
    }
    var focusTotal = useMandatory ? mandatoryTotal : model.expenseTotal;
    var subBits = [formatMoney(focusTotal), plural(rowsData.length, 'department')];
    if (useMandatory) subBits.push(formatPercentValue(shareRatio(mandatoryTotal, model.expenseTotal)) + ' of planned expenses');
    var note = useMandatory
      ? 'Mandatory = payments required from the core budget. Grant and own revenue are supplementary funding; departments without a core-budget share are not listed.'
      : 'No mandatory funding is recorded yet; this chart shows the total planned expenses by department.';
    return '<section class="pr-slide">' + prHead('Core-budget payments', useMandatory ? 'Payments from the core budget by department' : 'Planned expenses by department', subBits.join(' \u00b7 ')) +
      '<div class="p-body">' + (rows.length ? prBarChart(rows, rowsData.length ? rowsData[0].value : 0) : '<p class="p-empty">No department budgets yet.</p>') + '<p class="p-note">' + esc(note) + '</p></div>' + prFoot(data, index, total) + '</section>';
  }
  function prFundingByDepartmentSlide(data, index, total) {
    var model = data.model;
    var rowsData = data.departments.map(function (entry) {
      return {
        name: entry.name,
        value: entry.info.expenseTotal,
        segments: FUNDING_SOURCES.map(function (source) { return { id: source.id, amount: entry.info.funding[source.id] || 0 }; })
      };
    });
    var limit = 12;
    var rows = rowsData.slice(0, limit);
    var rest = rowsData.slice(limit);
    if (rest.length) {
      var restValue = 0;
      var restSegments = FUNDING_SOURCES.map(function (source) { return { id: source.id, amount: 0 }; });
      rest.forEach(function (row) {
        restValue += row.value;
        row.segments.forEach(function (seg, segIndex) { restSegments[segIndex].amount += seg.amount; });
      });
      rows.push({ name: 'Other departments (' + rest.length + ')', value: roundMoney(restValue), segments: restSegments });
    }
    var legend = '<div class="p-legend-row">' + FUNDING_SOURCES.map(function (source) {
      return '<span><i style="background:' + PR_FUNDING_COLORS[source.id] + '"></i>' + esc(source.label) + '</span>';
    }).join('') + '</div>';
    return '<section class="pr-slide">' + prHead('Funding mix by department', 'Each department and its funding sources', formatMoney(model.expenseTotal) + ' total planned expenses \u00b7 ' + plural(model.departmentCount, 'department')) +
      '<div class="p-body">' + legend + (rows.length ? prBarChart(rows, rowsData.length ? rowsData[0].value : 0) : '<p class="p-empty">No department budgets yet.</p>') +
      '<p class="p-note">Mandatory (core budget) is the main segment. Grant, additional and own revenue are supplementary funding sources.</p></div>' + prFoot(data, index, total) + '</section>';
  }
  function prCategorySlide(data, index, total) {
    var model = data.model;
    var limit = 10;
    var rows = data.categories.slice(0, limit).map(function (cat) {
      return { name: cat.name, value: cat.amount, sub: formatPercentValue(shareRatio(cat.amount, model.expenseTotal)) };
    });
    var rest = data.categories.slice(limit);
    if (rest.length) {
      var restSum = rest.reduce(function (sum, cat) { return sum + cat.amount; }, 0);
      rows.push({ name: 'Other categories (' + rest.length + ')', value: roundMoney(restSum), sub: formatPercentValue(shareRatio(restSum, model.expenseTotal)) });
    }
    return '<section class="pr-slide">' + prHead('Spending by category', 'Where the budget is spent', formatMoney(model.expenseTotal) + ' across ' + plural(model.categoryCount, 'category')) +
      '<div class="p-body">' + (rows.length ? prBarChart(rows, rows.length ? rows[0].value : 0) : '<p class="p-empty">No expense items yet.</p>') +
      '<p class="p-note">Each category budget is the sum of its items across all departments.</p></div>' + prFoot(data, index, total) + '</section>';
  }
  function prIncomeSlide(data, index, total) {
    var model = data.model;
    var kpis = '<div class="p-kpis p-kpis-3">' +
      prKpi('Income', formatMoney(model.incomeTotal), plural(data.incomeDepartments.length, 'department') + ' with income') +
      prKpi('Planned expenses', formatMoney(model.expenseTotal), 'Expenses never include income items') +
      prKpi('Net (income - expenses)', formatSignedMoney(model.net), formatPercentValue(shareRatio(model.incomeTotal, model.expenseTotal)) + ' of planned expenses') +
    '</div>';
    var limit = 9;
    var entries = data.incomeDepartments.slice(0, limit);
    var maxAbs = entries.reduce(function (max, entry) { return Math.max(max, Math.abs(entry.info.net)); }, 0) || 1;
    var rows = entries.map(function (entry) {
      var net = entry.info.net;
      var width = Math.max(0.8, (Math.abs(net) / maxAbs) * 50);
      var cls = net < 0 ? 'is-neg' : 'is-pos';
      return '<div class="p-net-row"><span class="p-bname">' + esc(entry.name) + '<em>' + esc('Income ' + formatMoney(entry.info.incomeTotal) + ' \u00b7 expenses ' + formatMoney(entry.info.expenseTotal)) + '</em></span>' +
        '<div class="p-net-track"><div class="p-net-bar ' + cls + '" style="width:' + width.toFixed(2) + '%"></div></div>' +
        '<span class="p-val ' + cls + '">' + esc(formatSignedMoney(net)) + '</span></div>';
    }).join('');
    var restCount = data.incomeDepartments.length - entries.length;
    return '<section class="pr-slide">' + prHead('Income and net', 'Income, expenses and net', 'Net = income minus expenses; expense totals stay expenses only.') +
      '<div class="p-body">' + kpis + '<div class="p-bars">' + (rows || '<p class="p-empty">No income departments.</p>') + '</div>' +
      (restCount > 0 ? '<p class="p-note">' + esc('Plus ' + plural(restCount, 'department') + ' with income not shown.') + '</p>' : '') + '</div>' + prFoot(data, index, total) + '</section>';
  }
  function prCloseSlide(data, index, total) {
    var model = data.model;
    var chips = [
      formatMoney(model.expenseTotal) + ' planned expenses',
      formatMoney(model.funding.mandatory || 0) + ' Mandatory (core budget)',
      formatMoney(model.funding.grant || 0) + ' Grant',
      formatMoney(model.funding.own || 0) + ' Own revenue'
    ];
    if (data.hasIncome) chips.push(formatMoney(model.incomeTotal) + ' income \u00b7 net ' + formatSignedMoney(model.net));
    chips.push(plural(model.departmentCount, 'department') + ' \u00b7 ' + plural(model.itemCount, 'item'));
    var note = 'Generated by Company Budget Builder \u00b7 ' + data.generated + (data.period ? ' \u00b7 ' + data.period : '') + '. Every figure is induced from the item details.';
    return '<section class="pr-slide p-close">' +
      '<p class="p-eyebrow-l" lang="en">' + esc(data.company) + '</p>' +
      '<h1>Thank you</h1>' +
      '<p class="p-close-sub">' + esc('Budget presentation' + (data.period ? ' \u00b7 ' + data.period : '')) + '</p>' +
      '<div class="p-chips">' + chips.map(function (chip) { return '<span>' + esc(chip) + '</span>'; }).join('') + '</div>' +
      '<p class="p-close-note">' + esc(note) + '</p>' +
      prFoot(data, index, total, true) + '</section>';
  }
  function buildPresentationHtml() {
    var data = presentationData();
    var head = '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(data.company + ' - Budget presentation' + (data.period ? ' ' + data.period : '')) + '</title><style>' + PRESENTATION_CSS + '</style></head><body>';
    if (!DB.departments.length) {
      return head + '<div class="pr-deck"><section class="pr-slide"><header class="p-head"><p class="p-kicker">Company budget</p><h2 class="p-title">' + esc(data.company) + '</h2></header><div class="p-body"><p class="p-empty">No department budgets yet. Add departments and items, then export the presentation again.</p></div>' + prFoot(data, 1, 1) + '</section></div></body></html>';
    }
    var hasIncome = data.hasIncome;
    var totalSlides = hasIncome ? 7 : 6;
    var builders = [prCoverSlide, prSummarySlide, prCoreSlide, prFundingByDepartmentSlide, prCategorySlide];
    if (hasIncome) builders.push(prIncomeSlide);
    builders.push(prCloseSlide);
    var slides = builders.map(function (builder, builderIndex) {
      return builder(data, builderIndex + 1, totalSlides);
    });
    return head + '<div class="pr-hint">Use your browser Print (Ctrl+P or Cmd+P) and choose "Save as PDF" - landscape, 16:9 pages. Each slide prints on its own page.</div>' +
      '<div class="pr-deck">' + slides.join('') + '</div></body></html>';
  }
  function exportPresentationPdf() {
    var html = buildPresentationHtml();
    var filename = budgetFileBase() + '-presentation';
    var canUseCmsExport = allowExportPdf() && typeof tool.requestExportPdf === 'function';
    if (!canUseCmsExport) {
      var saved = downloadFile(html, filename + '.html', 'text/html;charset=utf-8');
      notify(saved ? 'Presentation downloaded as an HTML file - open it and print to PDF.' : 'The presentation could not be exported.', saved ? 'success' : 'error');
      return;
    }
    notify('Building the budget presentation...', 'info');
    tool.requestExportPdf({ html: html, filename: filename, landscape: true }, function (error, file) {
      if (error || !file || !file.url) {
        console.warn('[CBB] requestExportPdf failed:', error);
        var fallbackSaved = downloadFile(html, filename + '.html', 'text/html;charset=utf-8');
        notify(fallbackSaved ? 'PDF export is unavailable right now - the presentation was downloaded as HTML instead.' : 'The presentation could not be exported.', fallbackSaved ? 'warning' : 'error');
        return;
      }
      notify('Budget presentation ready. Print it to PDF from the new tab.', 'success');
      try {
        if (typeof tool.openUrl === 'function') tool.openUrl(file.url);
        else downloadFile(html, filename + '.html', 'text/html;charset=utf-8');
      } catch (openError) {
        downloadFile(html, filename + '.html', 'text/html;charset=utf-8');
      }
    });
  }

  // ── SDK declarations ──
  function declareToolParams() {
    if (typeof tool.declareParams !== 'function') return;
    tool.declareParams([
      {
        name: 'defaultCurrency',
        label: 'Default currency code',
        type: 'text',
        default: 'USD',
        severity: 'optional',
        hint: 'Three-letter currency code used when a new budget is first opened, for example USD, EUR, GBP or CAD. It can be changed in Company details.'
      },
      {
        name: 'defaultFiscalYear',
        label: 'Default fiscal year',
        type: 'text',
        default: '',
        severity: 'optional',
        hint: 'Fiscal year or period label used when a new budget is first opened, for example 2027. Leave empty to use the current year.'
      },
      {
        name: 'allowExportPdf',
        label: 'Allow PDF report export',
        type: 'toggle',
        default: 'no',
        severity: 'goodToHave',
        hint: 'Set to yes (field setting allowExportPdf: yes) so Presentation (PDF) and Budget report (PDF) open through the CMS print pipeline. Without it, both download as HTML files you print to PDF.'
      }
    ]);
  }
  function reportMissingParams() {
    if (typeof tool.reportMissingParams !== 'function') return;
    var missing = [];
    // Every parameter of this tool is optional and falls back to a safe default
    // (USD, current year, HTML report download), so there is nothing to report.
    if (missing.length) tool.reportMissingParams(missing, 'Company Budget Builder is missing a required parameter.');
  }
  function declareToolOutput() {
    if (typeof tool.declareOutput !== 'function') return;
    tool.declareOutput({
      type: 'object',
      description: 'One company budget built bottom-up: departments contain categories, categories contain priced line items (expense or income, with a funding source), and every funding column and total is derived from the item details.',
      properties: {
        schema: { type: 'string' },
        version: { type: 'number' },
        company: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            fiscalYear: { type: 'string' },
            currency: { type: 'string' },
            preparedBy: { type: 'string' },
            notes: { type: 'string' }
          }
        },
        departments: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              manager: { type: 'string' },
              notes: { type: 'string' },
              target: { type: 'number', description: 'Optional control ceiling compared against the induced department budget.' },
              categories: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    name: { type: 'string' },
                    items: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          id: { type: 'string' },
                          name: { type: 'string' },
                          detail: { type: 'string' },
                          quantity: { type: 'number' },
                          unit: { type: 'string' },
                          unitCost: { type: 'number' },
                          frequency: { type: 'string', description: 'oneTime, monthly, quarterly, semiAnnual, annual or custom.' },
                          customTimes: { type: 'number', description: 'Times per year when frequency is custom.' },
                          funding: { type: 'string', description: 'Expense funding source: mandatory, additional, grant or own.' },
                          direction: { type: 'string', description: 'expense or income.' }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        },
        updatedAt: { type: 'string' }
      }
    });
  }

  // ── events ──
  function bindEvents() {
    var app = byId('cbb-app');
    if (!app || app.getAttribute('data-bound') === '1') return;
    app.setAttribute('data-bound', '1');

    app.addEventListener('click', onAppClick);
    app.addEventListener('input', onAppInput);
    app.addEventListener('change', onAppChange);

    byId('cbb-open-company').addEventListener('click', openCompanyModal);
    byId('cbb-export-trigger').addEventListener('click', function (event) {
      event.stopPropagation();
      toggleExportMenu();
    });
    byId('cbb-export-presentation').addEventListener('click', function () { closeExportMenu(); exportPresentationPdf(); });
    byId('cbb-export-pdf').addEventListener('click', function () { closeExportMenu(); exportReportPdf(); });
    byId('cbb-export-csv').addEventListener('click', function () { closeExportMenu(); exportCsv(); });
    byId('cbb-export-json').addEventListener('click', function () { closeExportMenu(); downloadJsonBackup(); });
    byId('cbb-copy-json').addEventListener('click', function () { closeExportMenu(); copyJsonBackup(); });
    byId('cbb-open-import').addEventListener('click', function () { closeExportMenu(); openImportModal(); });
    byId('cbb-external-load').addEventListener('click', loadExternalValue);

    byId('cbb-company-close').addEventListener('click', function () { closeModal('cbb-company-modal'); });
    byId('cbb-company-cancel').addEventListener('click', function () { closeModal('cbb-company-modal'); });
    byId('cbb-company-save').addEventListener('click', saveCompanyModal);

    byId('cbb-data-close').addEventListener('click', function () { closeModal('cbb-data-modal'); });
    byId('cbb-data-cancel').addEventListener('click', function () { closeModal('cbb-data-modal'); });
    byId('cbb-data-validate').addEventListener('click', validateImportText);
    byId('cbb-data-confirm').addEventListener('click', confirmImport);
    byId('cbb-data-textarea').addEventListener('input', resetImportPreview);
    byId('cbb-data-file').addEventListener('change', onImportFileChosen);

    byId('cbb-confirm-close').addEventListener('click', cancelConfirm);
    byId('cbb-confirm-cancel').addEventListener('click', cancelConfirm);
    byId('cbb-confirm-ok').addEventListener('click', runConfirm);

    qsa('.cbb-overlay').forEach(function (overlay) {
      overlay.addEventListener('click', function (event) {
        if (event.target !== overlay) return;
        if (overlay.id === 'cbb-confirm-modal') cancelConfirm();
        else closeModal(overlay.id);
      });
    });

    document.addEventListener('click', function (event) {
      var wrap = byId('cbb-export-wrap');
      if (wrap && wrap.classList.contains('is-open') && !wrap.contains(event.target)) closeExportMenu();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      var wrap = byId('cbb-export-wrap');
      if (wrap && wrap.classList.contains('is-open')) { closeExportMenu(); return; }
      var openOverlays = qsa('.cbb-overlay').filter(function (overlay) { return !overlay.hidden; });
      if (!openOverlays.length) return;
      var topOverlay = openOverlays[openOverlays.length - 1];
      if (topOverlay.id === 'cbb-confirm-modal') cancelConfirm();
      else closeModal(topOverlay.id);
    });
  }

  // ── boot ──
  function boot(rawValue) {
    declareToolParams();
    declareToolOutput();
    reportMissingParams();

    var buildBadge = byId('cbb-build-badge');
    if (buildBadge) buildBadge.textContent = 'tool build ' + TOOL_BUILD;

    DB = normalizeData(rawValue);
    state.readOnly = typeof tool.isReadOnly === 'function' ? !!tool.isReadOnly() : false;
    state.hasStoredValue = rawValue != null;
    state.lastStagedJson = dataSignature(DB);
    state.view = 'overview';
    state.currentDeptId = '';
    state.scale = 'annual';
    state.collapsed = {};
    state.pendingExternal = null;
    state.pendingConfirm = null;

    bindEvents();
    renderAll();
    setSaveState(rawValue == null ? 'idle' : 'saved');
    state.booted = true;

    if (typeof tool.onValueChange === 'function') {
      tool.onValueChange(function (newValue) { handleExternalValue(newValue); });
    }
    if (typeof tool.onReadonlyChange === 'function') {
      tool.onReadonlyChange(function (readOnly) {
        state.readOnly = !!readOnly;
        applyReadOnlyState();
      });
    }
  }

  tool.onReady(function (rawValue) {
    boot(rawValue);
  });
})();
