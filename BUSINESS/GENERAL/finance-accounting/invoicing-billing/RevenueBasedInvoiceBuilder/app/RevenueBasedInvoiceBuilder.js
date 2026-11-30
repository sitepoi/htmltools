/* RevenueBasedInvoiceBuilder
   Invoices for a software product priced on the customer's MONTHLY TICKET REVENUE.
   The fee is computed with a waterfall (each rate applies only to the revenue inside
   its bracket) using the attached pricing agreement. One tool instance = one
   customer account. Everything is stored in tool.setValue() - no requestObjects. */
(function () {
  'use strict';

  /* ── Pricing agreement (the attached waterfall rules) ─────────────────── */
  var AGREEMENT_BRACKETS = [
    { id: 'b1', label: 'CA $0 - $20,000', from: 0, to: 20000, kind: 'minimum', fee: 300, ratePct: 0, cap: 0 },
    { id: 'b2', label: 'CA $20,001 - $75,000', from: 20000, to: 75000, kind: 'rate', fee: 0, ratePct: 1.1, cap: 550 },
    { id: 'b3', label: 'CA $75,001 - $200,000', from: 75000, to: 200000, kind: 'rate', fee: 0, ratePct: 0.8, cap: 1000 },
    { id: 'b4', label: 'CA $200,001 - $500,000', from: 200000, to: 500000, kind: 'rate', fee: 0, ratePct: 0.6, cap: 1800 },
    { id: 'b5', label: 'CA $500,001 - $1,500,000', from: 500000, to: 1500000, kind: 'rate', fee: 0, ratePct: 0.3, cap: 3000 },
    { id: 'b6', label: 'CA $1,500,001 - $3,000,000', from: 1500000, to: 3000000, kind: 'rate', fee: 0, ratePct: 0.2, cap: 3000 },
    { id: 'b7', label: 'CA $3,000,001+ - negotiated', from: 3000000, to: null, kind: 'negotiated', fee: 0, ratePct: 0, cap: 0 }
  ];
  var NEGOTIATED_FROM = 3000000;

  var CURRENCIES = ['CAD', 'USD', 'EUR', 'GBP', 'TRY'];
  var PAYMENT_TERMS = ['Due on receipt', 'Net 7', 'Net 15', 'Net 30'];
  var WRITE_ROLES = ['admin', 'owner', 'developer', 'user-manager', 'editor'];
  var ADMIN_ROLES = ['admin', 'owner', 'developer', 'user-manager'];
  var ROLE_POLL_DELAYS = [400, 1200, 2600, 5000];

  /* ── State ── */
  var DB = null;
  var _user = null;
  var _readOnly = false;
  var _noIdentity = false;
  var _lastStagedJson = '';
  var _persistTimer = null;
  var _warnedAutosave = false;
  var _editInvoiceId = null;
  var _armDeleteId = null;
  var _armDeleteTimer = null;
  var _editCustomerId = null;
  var _customerPricingDraft = null;
  var _armDeleteCustomerId = null;
  var _armDeleteCustomerTimer = null;
  var _formLines = [];
  var _companyProfiles = [];
  var _profilesLoading = false;
  var _profileAccessError = '';
  var _profilesLoadError = '';
  var _companyProfileObject = null;
  var _companyProfileData = null;
  var _companyProfileLoading = false;
  var _companyProfileLoadError = '';
  var _companyProfileSaving = false;
  var _companyProfileSaveQueued = false;
  var _companyProfileEditRevision = 0;
  var _companyProfileSaveError = '';
  var _companyProfileRetryCount = 0;
  var _pendingInvoicingOverrides = null;
  var _companyProfileSaveTimer = null;
  var _companyProfileDirty = false;
  var _companyProfileSavedAt = '';
  var _companyProfileFieldKey = '';
  var _companyProfileAsString = false;

  function el(id) { return document.getElementById(id); }

  /* ── Small helpers ── */
  function strOf(v) { return typeof v === 'string' ? v : ''; }
  function isObjectConflictError(value) {
    return /conflict|modified elsewhere|version unknown|reload it/i.test(strOf(value));
  }
  function numOf(v) {
    var n = parseFloat(v);
    return isFinite(n) ? n : 0;
  }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
  function pad3(n) { return String(n).padStart(3, '0'); }
  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function clampNum(n, min, max) { return Math.min(max, Math.max(min, n)); }
  function escHtml(s) {
    return strOf(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function fmtMoney(amount, currency) {
    try {
      return new Intl.NumberFormat('en-CA', { style: 'currency', currency: currency || 'CAD' }).format(amount);
    } catch (err) {
      return (currency || 'CAD') + ' ' + Number(amount).toFixed(2);
    }
  }
  /* Plain "CAD 1,530.00" format used by the printed invoice and email so
     amounts match the template exactly. */
  function fmtPlainNumber(amount) {
    var num = Number(amount);
    if (!isFinite(num)) num = 0;
    return num.toLocaleString('en-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function fmtMoneyPlain(amount, currency) {
    return (currency || 'CAD') + ' ' + fmtPlainNumber(amount);
  }
  function validCurrency(c) { return CURRENCIES.indexOf(c) !== -1 ? c : 'CAD'; }
  function validPaymentTerms(t) { return PAYMENT_TERMS.indexOf(t) !== -1 ? t : 'Net 15'; }

  var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function monthLabel(month) {
    var m = strOf(month);
    var parts = m.split('-');
    var year = parseInt(parts[0], 10);
    var monthIndex = parseInt(parts[1], 10) - 1;
    if (!year || isNaN(monthIndex) || monthIndex < 0 || monthIndex > 11) return m;
    return MONTH_NAMES[monthIndex] + ' ' + year;
  }
  function currentMonth() {
    var now = new Date();
    return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
  }
  function monthEndDate(month) {
    var parts = strOf(month).split('-');
    var year = parseInt(parts[0], 10);
    var monthNumber = parseInt(parts[1], 10);
    if (!year || !monthNumber) return '';
    var lastDay = new Date(year, monthNumber, 0).getDate();
    return year + '-' + String(monthNumber).padStart(2, '0') + '-' + String(lastDay).padStart(2, '0');
  }
  function todayIso() {
    var now = new Date();
    return now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  }
  function fmtDate(iso) {
    if (!iso) return '-';
    var parts = iso.slice(0, 10).split('-');
    if (parts.length !== 3) return iso;
    return parts[2] + ' ' + MONTH_NAMES[parseInt(parts[1], 10) - 1].slice(0, 3) + ' ' + parts[0];
  }

  /* ── Pricing engine (the waterfall - the heart of the tool) ───────────── */
  function copyBrackets(list) {
    return (Array.isArray(list) ? list : []).map(function (b) {
      return {
        id: strOf(b.id), label: strOf(b.label),
        from: numOf(b.from), to: b.to === null ? null : numOf(b.to),
        kind: b.kind === 'rate' || b.kind === 'minimum' ? b.kind : 'negotiated',
        fee: numOf(b.fee), ratePct: numOf(b.ratePct), cap: numOf(b.cap)
      };
    });
  }
  function normalizeBrackets(list) {
    var incoming = Array.isArray(list) ? list : [];
    var out = copyBrackets(AGREEMENT_BRACKETS);
    out.forEach(function (b, index) {
      var src = incoming[index];
      if (!src) return;
      if (b.kind === 'minimum') {
        b.fee = clampNum(numOf(src.fee), 0, 1000000);
      } else if (b.kind === 'rate') {
        b.ratePct = clampNum(numOf(src.ratePct), 0, 100);
        b.cap = clampNum(numOf(src.cap), 0, 100000000);
      }
    });
    return out;
  }

  /* Waterfall: each rate applies only to the revenue inside its bracket. */
  function calculateWaterfall(revenue, brackets, applyMinimum, negotiatedFee) {
    var rev = Math.max(0, numOf(revenue));
    var rows = [];
    var standardTotal = 0;
    var needsNegotiation = false;
    (brackets || []).forEach(function (b) {
      if (b.kind === 'negotiated') {
        if (rev > NEGOTIATED_FROM) needsNegotiation = true;
        return;
      }
      var width = Math.min(rev, b.to) - b.from;
      if (width <= 0) {
        rows.push({
          bracketId: b.id, label: b.label, kind: b.kind,
          revenueInBracket: 0, ratePct: b.ratePct, computedFee: 0, cap: b.cap,
          appliedFee: 0, capped: false
        });
        return;
      }
      if (b.kind === 'minimum') {
        var minimumApplied = applyMinimum ? b.fee : 0;
        standardTotal += minimumApplied;
        rows.push({
          bracketId: b.id, label: b.label, kind: b.kind,
          revenueInBracket: Math.min(rev, b.to), ratePct: 0, computedFee: b.fee,
          cap: 0, appliedFee: minimumApplied, capped: false
        });
        return;
      }
      var computedFee = round2(width * b.ratePct / 100);
      var capped = b.cap > 0 && computedFee > b.cap;
      var appliedFee = capped ? b.cap : computedFee;
      standardTotal += appliedFee;
      rows.push({
        bracketId: b.id, label: b.label, kind: b.kind,
        revenueInBracket: width, ratePct: b.ratePct, computedFee: computedFee,
        cap: b.cap, appliedFee: appliedFee, capped: capped
      });
    });
    var negotiatedApplied = 0;
    var negotiatedSet = false;
    if (needsNegotiation && negotiatedFee !== null && negotiatedFee !== '' && isFinite(numOf(negotiatedFee))) {
      negotiatedApplied = round2(numOf(negotiatedFee));
      negotiatedSet = true;
    }
    var fee = round2(standardTotal + negotiatedApplied);
    return {
      rows: rows,
      standardTotal: round2(standardTotal),
      needsNegotiation: needsNegotiation,
      negotiatedApplied: negotiatedApplied,
      negotiatedSet: negotiatedSet,
      fee: fee
    };
  }

  /* Maximum fee each bracket can contribute, for the cumulative-max column. */
  function cumulativeMaxes(brackets) {
    var running = 0;
    return (brackets || []).map(function (b) {
      if (b.kind === 'negotiated') return null;
      var contribution;
      if (b.kind === 'minimum') {
        contribution = b.fee;
      } else {
        var width = b.to - b.from;
        contribution = (b.cap > 0) ? Math.min(round2(width * b.ratePct / 100), b.cap) : round2(width * b.ratePct / 100);
      }
      running = round2(running + contribution);
      return running;
    });
  }

  /* ── Value normalization ── */
  function normalizeLineItem(line) {
    if (!line || typeof line !== 'object') return null;
    return {
      id: strOf(line.id) || uid('ln'),
      description: strOf(line.description),
      amount: round2(numOf(line.amount))
    };
  }

  function normalizeSupportType(supportType) {
    if (!supportType || typeof supportType !== 'object') return null;
    return {
      id: strOf(supportType.id) || uid('sup'),
      name: strOf(supportType.name),
      fee: round2(numOf(supportType.fee))
    };
  }

  /* Pure totals: tax applies to subscription fee + support fee + extra lines. */
  function computeInvoiceTotals(subscriptionFee, extraTotal, taxRate) {
    var subtotal = round2(numOf(subscriptionFee) + numOf(extraTotal));
    var taxAmount = round2(subtotal * clampNum(numOf(taxRate), 0, 100) / 100);
    return { subtotal: subtotal, taxAmount: taxAmount, total: round2(subtotal + taxAmount) };
  }

  function normalizeInvoice(inv) {
    if (!inv || typeof inv !== 'object') return null;
    var lineItems = (Array.isArray(inv.lineItems) ? inv.lineItems : []).map(normalizeLineItem).filter(function (l) { return l !== null; });
    var lineItemsTotal = lineItems.reduce(function (sum, line) { return round2(sum + line.amount); }, 0);
    var supportTypeFee = round2(numOf(inv.supportTypeFee));
    var extraTotal = inv.extraTotal === undefined || inv.extraTotal === null ? round2(lineItemsTotal + supportTypeFee) : round2(numOf(inv.extraTotal));
    var fee = round2(numOf(inv.fee));
    var subtotal = inv.subtotal === undefined || inv.subtotal === null ? round2(fee + extraTotal) : round2(numOf(inv.subtotal));
    return {
      id: strOf(inv.id) || uid('inv'),
      number: strOf(inv.number),
      month: strOf(inv.month),
      revenue: round2(numOf(inv.revenue)),
      currency: validCurrency(inv.currency),
      applyMinimum: inv.applyMinimum !== false,
      negotiatedFee: inv.negotiatedFee === null || inv.negotiatedFee === undefined || inv.negotiatedFee === '' ? null : round2(numOf(inv.negotiatedFee)),
      taxRate: clampNum(numOf(inv.taxRate), 0, 100),
      fee: fee,
      taxAmount: round2(numOf(inv.taxAmount)),
      total: round2(numOf(inv.total)),
      subtotal: subtotal,
      extraTotal: extraTotal,
      lineItems: lineItems,
      supportTypeId: strOf(inv.supportTypeId),
      supportTypeName: strOf(inv.supportTypeName),
      supportTypeFee: supportTypeFee,
      breakdown: Array.isArray(inv.breakdown) ? inv.breakdown : [],
      pricingSnapshot: inv.pricingSnapshot && typeof inv.pricingSnapshot === 'object' ? inv.pricingSnapshot : null,
      pricingSource: inv.pricingSource === 'custom' ? 'custom' : 'default',
      customerId: strOf(inv.customerId),
      customerName: strOf(inv.customerName),
      customerEmail: strOf(inv.customerEmail),
      customerAddress: strOf(inv.customerAddress),
      status: ['draft', 'sent', 'paid', 'void'].indexOf(inv.status) !== -1 ? inv.status : 'draft',
      issuedAt: strOf(inv.issuedAt),
      dueDate: strOf(inv.dueDate),
      paidAt: strOf(inv.paidAt),
      notes: strOf(inv.notes),
      createdAt: strOf(inv.createdAt),
      updatedAt: strOf(inv.updatedAt)
    };
  }

  function normalizeCustomer(customer) {
    if (!customer || typeof customer !== 'object') return null;
    var out = {
      id: strOf(customer.id) || uid('cust'),
      name: strOf(customer.name),
      email: strOf(customer.email),
      address: strOf(customer.address),
      useDefaultPricing: customer.useDefaultPricing !== false,
      pricing: null,
      createdAt: strOf(customer.createdAt),
      updatedAt: strOf(customer.updatedAt)
    };
    if (!out.useDefaultPricing && customer.pricing && typeof customer.pricing === 'object') {
      out.pricing = {
        brackets: normalizeBrackets(customer.pricing.brackets),
        negotiatedNote: strOf(customer.pricing.negotiatedNote)
      };
    }
    return out;
  }

  function normalizeValue(raw) {
    var src = (raw && typeof raw === 'object') ? raw : {};
    var customers = (Array.isArray(src.customers) ? src.customers : []).map(normalizeCustomer).filter(function (c) { return c !== null; });
    /* v1 migration: the old single customer becomes the first customer. */
    if (!customers.length) {
      var legacyCustomer = src.customer;
      if (legacyCustomer && (legacyCustomer.name || legacyCustomer.email)) {
        customers.push(normalizeCustomer({
          id: strOf(legacyCustomer.id) || uid('cust'),
          name: legacyCustomer.name,
          email: legacyCustomer.email,
          address: legacyCustomer.address,
          useDefaultPricing: true,
          pricing: null
        }));
      }
    }
    var invoices = (Array.isArray(src.invoices) ? src.invoices : []).map(normalizeInvoice).filter(function (i) { return i !== null; });
    var firstCustomer = customers[0] || null;
    invoices.forEach(function (inv) {
      if (!inv.customerId && firstCustomer) {
        inv.customerId = firstCustomer.id;
        if (!inv.customerName) inv.customerName = firstCustomer.name;
        if (!inv.customerEmail) inv.customerEmail = firstCustomer.email;
        if (!inv.customerAddress) inv.customerAddress = firstCustomer.address;
      }
    });
    return {
      version: 3,
      flags: (src.flags && typeof src.flags === 'object') ? src.flags : {},
      company: {
        /* The tool stores only the link. Company and invoicing details live in
           the CompanyProfile object and are never copied into this value. */
        profileId: strOf(src.company && src.company.profileId)
      },
      customers: customers,
      settings: {
        currency: validCurrency(src.settings && src.settings.currency),
        taxRate: clampNum(numOf(src.settings && src.settings.taxRate), 0, 100),
        prefix: strOf(src.settings && src.settings.prefix) || 'INV',
        nextSeq: Math.max(1, Math.floor(numOf(src.settings && src.settings.nextSeq)) || 1),
        paymentTerms: validPaymentTerms(src.settings && src.settings.paymentTerms),
        defaultCustomerId: strOf(src.settings && src.settings.defaultCustomerId),
        defaultSupportTypeId: strOf(src.settings && src.settings.defaultSupportTypeId),
        supportTypes: normalizeSupportTypes(src.settings && src.settings.supportTypes)
      },
      pricing: {
        brackets: normalizeBrackets(src.pricing && src.pricing.brackets),
        negotiatedNote: strOf(src.pricing && src.pricing.negotiatedNote)
      },
      invoices: invoices,
      ui: {
        tab: ['invoices', 'customers', 'pricing', 'settings'].indexOf(src.ui && src.ui.tab) !== -1 ? src.ui.tab : 'invoices',
        filter: ['all', 'draft', 'sent', 'paid', 'void'].indexOf(src.ui && src.ui.filter) !== -1 ? src.ui.filter : 'all'
      }
    };
  }

  /* Support types default to three familiar tiers with no fee until the
     user sets one - the default support type is simply a label on invoices. */
  function normalizeSupportTypes(list) {
    var incoming = Array.isArray(list) ? list.map(normalizeSupportType).filter(function (s) { return s !== null; }) : [];
    if (incoming.length) return incoming;
    return [
      { id: 'sup_standard', name: 'Standard', fee: 0 },
      { id: 'sup_premium', name: 'Premium', fee: 0 },
      { id: 'sup_priority', name: 'Priority', fee: 0 }
    ];
  }

  function emptyDatabase() {
    return normalizeValue({
      settings: { currency: 'CAD', taxRate: 0, prefix: 'INV', nextSeq: 1, paymentTerms: 'Net 15' }
    });
  }

  /* ── Customers and per-customer waterfalls ── */
  function findCustomerById(customerId) {
    for (var i = 0; i < DB.customers.length; i++) {
      if (DB.customers[i].id === customerId) return DB.customers[i];
    }
    return null;
  }
  /* The brackets used to bill a customer: their own waterfall when they
     customized it, otherwise the default pricing agreement. */
  function bracketsForCustomer(customerId) {
    var customer = findCustomerById(customerId);
    if (customer && !customer.useDefaultPricing && customer.pricing && customer.pricing.brackets) {
      return customer.pricing.brackets;
    }
    return DB.pricing.brackets;
  }
  function negotiatedNoteForCustomer(customerId) {
    var customer = findCustomerById(customerId);
    if (customer && !customer.useDefaultPricing && customer.pricing) {
      return customer.pricing.negotiatedNote;
    }
    return DB.pricing.negotiatedNote;
  }
  function customWaterfallCustomerCount() {
    return DB.customers.filter(function (c) { return !c.useDefaultPricing && c.pricing; }).length;
  }

  /* ── Support types ── */
  function findSupportTypeById(supportTypeId) {
    for (var i = 0; i < DB.settings.supportTypes.length; i++) {
      if (DB.settings.supportTypes[i].id === supportTypeId) return DB.settings.supportTypes[i];
    }
    return null;
  }
  function renderSupportSelect(select, selectedId) {
    if (!select) return;
    select.innerHTML = DB.settings.supportTypes.map(function (s) {
      return '<option value="' + escHtml(s.id) + '">' + escHtml(s.name) + '</option>';
    }).join('');
    if (selectedId && findSupportTypeById(selectedId)) select.value = selectedId;
    else if (DB.settings.supportTypes.length) select.value = DB.settings.supportTypes[0].id;
  }
  function renderLogo() {
    var details = companyDetails();
    var thumb = el('rbi-logo-thumb');
    var nameEl = el('rbi-logo-name');
    if (!thumb) return;
    if (details.logoUrl) {
      thumb.innerHTML = '<img src="' + escHtml(details.logoUrl) + '" alt="Company logo">';
    } else {
      thumb.textContent = 'No logo';
    }
    if (nameEl) nameEl.textContent = details.logoName || '';
    var removeButton = el('rbi-btn-remove-logo');
    if (removeButton) removeButton.style.display = details.logoUrl ? '' : 'none';
  }

  /* ── Company profile ──
     The only company value this tool stores is the id of the linked
     CompanyProfile object (company-profile-uniconbaseapps by default).
     Company and invoicing details are read from that object and every edit is
     written back to it - there is no local copy. */
  var COMPANY_PROFILE_TYPE_DEFAULT = 'company-profile-uniconbaseapps';

  function hasObjectApi() { return typeof tool.requestObjects === 'function'; }
  function companyProfileType() {
    return strOf(tool.param('companyProfileType', '')) || COMPANY_PROFILE_TYPE_DEFAULT;
  }
  /* Company profiles are shared across instances; the scope is also part of
     the field's allowedObjectTypes entry. */
  function companyProfileScope() {
    return strOf(tool.param('companyProfileScope', '')) || 'shared';
  }
  function copyFieldBag(value) {
    var copy = {};
    if (value && typeof value === 'object') {
      Object.keys(value).forEach(function (key) { copy[key] = value[key]; });
    }
    return copy;
  }
  function looksLikeCompanyProfile(value) {
    return !!(value && typeof value === 'object' && !Array.isArray(value) &&
      (value.basicInfo || value.headquarters || Array.isArray(value.salesTaxDefinitions)));
  }
  function extractObjectList(result) {
    if (!result) return [];
    if (Array.isArray(result)) return result;
    if (Array.isArray(result.objects)) return result.objects;
    if (result.data && Array.isArray(result.data.objects)) return result.data.objects;
    if (result.result && Array.isArray(result.result.objects)) return result.result.objects;
    return [];
  }
  /* The profile value is normally stored under the html-tool field id inside
     productData.data_categoriesBased. Older or flat objects keep it at the top
     level, so both shapes are resolved. */
  function resolveCompanyProfileValue(object) {
    var containers = [];
    if (object && object.productData && object.productData.data_categoriesBased) containers.push(object.productData.data_categoriesBased);
    if (object && object.objectData && object.objectData.data_categoriesBased) containers.push(object.objectData.data_categoriesBased);
    if (object && object.data_categoriesBased) containers.push(object.data_categoriesBased);
    if (object && object.productData) containers.push(object.productData);
    if (object && object.objectData) containers.push(object.objectData);
    for (var i = 0; i < containers.length; i++) {
      var container = containers[i];
      if (!container || typeof container !== 'object') continue;
      if (looksLikeCompanyProfile(container)) {
        return { data: container, fieldKey: '', asString: false };
      }
      var keys = Object.keys(container);
      for (var j = 0; j < keys.length; j++) {
        var candidate = container[keys[j]];
        if (looksLikeCompanyProfile(candidate)) {
          return { data: candidate, fieldKey: keys[j], asString: false };
        }
        if (typeof candidate === 'string') {
          try {
            var parsed = JSON.parse(candidate);
            if (looksLikeCompanyProfile(parsed)) {
              return { data: parsed, fieldKey: keys[j], asString: true };
            }
          } catch (err) { /* not a JSON field */ }
        }
      }
    }
    return null;
  }
  function profileData() { return _companyProfileData || {}; }
  function hasLoadedCompanyProfile() { return !!(DB.company.profileId && _companyProfileData); }
  function joinAddressParts(parts) {
    return (parts || []).map(function (part) { return strOf(part).trim(); })
      .filter(function (part) { return part; }).join(', ');
  }
  function billingSameAsHeadquarters(data) {
    var billing = (data || {}).billingAddress || {};
    return billing.sameAsHQ !== false;
  }
  function invoiceAddressSource(data) {
    return billingSameAsHeadquarters(data) ? ((data || {}).headquarters || {}) : ((data || {}).billingAddress || {});
  }
  function primaryTaxDefinition(data) {
    var taxes = (data || {}).salesTaxDefinitions;
    return (Array.isArray(taxes) && taxes.length) ? taxes[0] : null;
  }
  function companyDetails() {
    var data = profileData();
    var basic = data.basicInfo || {};
    var headquarters = data.headquarters || {};
    var billing = data.billingAddress || {};
    var invoicing = data.invoicing || {};
    var weblinks = data.weblinks || {};
    var taxes = Array.isArray(data.salesTaxDefinitions) ? data.salesTaxDefinitions : [];
    var taxParts = taxes.filter(function (tax) { return tax && strOf(tax.taxNumber).trim(); }).map(function (tax) {
      var taxName = strOf(tax.name).trim();
      var taxNumber = strOf(tax.taxNumber).trim();
      return taxName ? taxName + ' ' + taxNumber : taxNumber;
    });
    var addressSource = invoiceAddressSource(data);
    var primaryTax = primaryTaxDefinition(data);
    return {
      hasProfile: hasLoadedCompanyProfile(),
      name: strOf(basic.legalName).trim() || strOf(basic.tradeName).trim() || strOf(_companyProfileObject && _companyProfileObject.name).trim(),
      displayTaxId: taxParts.join(' · '),
      primaryTaxNumber: strOf(primaryTax && primaryTax.taxNumber).trim(),
      email: strOf(billing.email).trim() || strOf(headquarters.email).trim() || strOf(weblinks.email).trim(),
      phone: strOf(headquarters.phone).trim(),
      address: joinAddressParts([addressSource.address, addressSource.city, addressSource.state, addressSource.postal, addressSource.country]),
      logoUrl: strOf(invoicing.logoUrl).trim(),
      logoName: strOf(invoicing.logoName).trim(),
      paymentInstructions: strOf(invoicing.paymentInstructions).trim(),
      invoiceFooterNote: strOf(invoicing.invoiceFooterNote).trim()
    };
  }
  function profileDisplayName() {
    if (_companyProfileObject && _companyProfileObject.name) return strOf(_companyProfileObject.name);
    var listed = _companyProfiles.filter(function (profile) { return profile.id === DB.company.profileId; })[0];
    return listed ? listed.name : DB.company.profileId;
  }
  function setProfileStatus(message) {
    var statusEl = el('rbi-profile-status');
    if (statusEl) statusEl.textContent = message;
  }
  function profileInputIds() {
    return ['rbi-st-name', 'rbi-st-taxid', 'rbi-st-email', 'rbi-st-phone', 'rbi-st-addr1', 'rbi-st-city',
      'rbi-st-state', 'rbi-st-postal', 'rbi-st-country', 'rbi-st-payment', 'rbi-st-footer'];
  }
  function renderSettingsProfilePicker() {
    var select = el('rbi-st-profile');
    if (!select) return;
    var linkedId = DB.company.profileId;
    var options = ['<option value="">Select a company profile…</option>'];
    _companyProfiles.forEach(function (profile) {
      options.push('<option value="' + escHtml(profile.id) + '">' + escHtml(profile.name || profile.id) + '</option>');
    });
    var linkedListed = _companyProfiles.some(function (profile) { return profile.id === linkedId; });
    if (linkedId && !linkedListed) {
      options.push('<option value="' + escHtml(linkedId) + '">' + escHtml(profileDisplayName()) + '</option>');
    }
    select.innerHTML = options.join('');
    if (linkedId) select.value = linkedId;
    var writable = canWrite();
    var linkButton = el('rbi-btn-link-profile');
    var syncButton = el('rbi-btn-sync-profile');
    var unlinkButton = el('rbi-btn-unlink-profile');
    if (linkButton) linkButton.disabled = !writable || select.value === linkedId;
    if (syncButton) syncButton.disabled = !writable || !linkedId;
    if (unlinkButton) unlinkButton.disabled = !writable || !linkedId;
    var fieldsReady = writable && hasLoadedCompanyProfile();
    profileInputIds().forEach(function (inputId) {
      var input = el(inputId);
      if (input) input.disabled = !fieldsReady;
    });
    var sameAsHeadquarters = el('rbi-st-billing-same');
    if (sameAsHeadquarters) sameAsHeadquarters.disabled = !fieldsReady;
    var queriedType = companyProfileType();
    if (_profileAccessError) {
      setProfileStatus('Company profiles cannot be loaded (' + _profileAccessError + '). Set allowObjectCRUD: yes and add this allowedObjectTypes entry: { "mainObjectType": "' + queriedType + '", "role": "editor", "scope": "' + companyProfileScope() + '", "targetCollection": "private" }. Records in om_private_objects need "targetCollection": "private"; "scope" must stay "shared". The browser console shows the exact query.');
    } else if (_profilesLoading) {
      setProfileStatus('Loading company profiles…');
    } else if (!DB.company.profileId) {
      if (_profilesLoadError) {
        setProfileStatus('The company profile list could not be loaded (' + _profilesLoadError + '). Another tab or tool may be saving the profile - save or close it, then reload this record. The browser console shows the exact query.');
      } else if (!_companyProfiles.length) {
        setProfileStatus('No profiles were returned for "' + queriedType + '" (0 records). If this type stores records in om_private_objects, its allowedObjectTypes entry must include "targetCollection": "private" while "scope" stays "shared" - "instance" filters the query to this record only. Fix the field setting, then reload this record. The browser console shows the exact query.');
      } else {
        setProfileStatus('No company profile linked. Pick one above.');
      }
    } else if (_companyProfileLoading) {
      setProfileStatus('Loading the linked company profile…');
    } else if (_companyProfileLoadError && _companyProfileData) {
      setProfileStatus('Linked to ' + profileDisplayName() + ' - the last refresh failed: ' + _companyProfileLoadError + ' Showing the last loaded values. Click "Sync now" to retry.');
    } else if (_companyProfileData) {
      var savedSuffix = _companyProfileSavedAt ? ' Last saved ' + new Date(_companyProfileSavedAt).toTimeString().slice(0, 5) + '.' : '';
      if (_companyProfileSaveError) {
        setProfileStatus('Linked to ' + profileDisplayName() + ' - the last write to the profile failed: ' + _companyProfileSaveError + ' Edit a field again to retry.');
      } else {
        setProfileStatus('Linked to ' + profileDisplayName() + ' - details are saved directly to this profile; the CMS Save on this record is not needed for them.' + savedSuffix);
      }
    } else if (!_companyProfiles.length) {
      setProfileStatus('Linked to ' + profileDisplayName() + ', but the profile list was empty for "' + queriedType + '". The profile is loaded by id - click "Sync now".');
    } else {
      setProfileStatus('Linked to ' + profileDisplayName() + ' - the profile could not be loaded. Click "Sync now".');
    }
  }
  function loadCompanyProfiles(callback, retryCount) {
    if (!hasObjectApi()) {
      _profileAccessError = 'object access is not available';
      _profilesLoading = false;
      renderSettingsProfilePicker();
      if (callback) callback();
      return;
    }
    _profilesLoading = true;
    _profileAccessError = '';
    _profilesLoadError = '';
    renderSettingsProfilePicker();
    var profileType = companyProfileType();
    tool.requestObjects('query', { mainObjectType: profileType, scope: companyProfileScope() }, function (err, result) {
      _profilesLoading = false;
      var objects = extractObjectList(result);
      if (typeof console !== 'undefined' && console.info) {
        console.info('[RBI] company profile query', { mainObjectType: profileType, scope: companyProfileScope(), error: err || null, count: objects.length });
      }
      if (err) {
        if (isObjectConflictError(err) && (retryCount || 0) < 1) {
          /* The profile tool or another tab is mid-save - read again shortly. */
          setTimeout(function () { loadCompanyProfiles(callback, (retryCount || 0) + 1); }, 400);
          return;
        }
        if (isObjectConflictError(err)) _profilesLoadError = strOf(err);
        else _profileAccessError = strOf(err);
        renderSettingsProfilePicker();
        if (callback) callback();
        return;
      }
      _profilesLoadError = '';
      _companyProfiles = objects.map(function (object) {
        var resolved = resolveCompanyProfileValue(object);
        var legalName = resolved && resolved.data.basicInfo && resolved.data.basicInfo.legalName;
        return { id: strOf(object && object.id), name: strOf(object && object.name) || strOf(legalName) };
      }).filter(function (profile) { return !!profile.id; });
      renderSettingsProfilePicker();
      if (callback) callback();
    });
  }
  function syncLinkedCompanyProfile(silent, retryCount) {
    var profileId = DB.company.profileId;
    if (!profileId) return;
    /* A silent background refresh must not replace edits that are still
       waiting to be written. An explicit Sync (silent=false) may reload. */
    if (_companyProfileSaving || (_companyProfileDirty && silent)) return;
    if (!hasObjectApi()) {
      _profileAccessError = 'object access is not available';
      renderSettingsProfilePicker();
      return;
    }
    _companyProfileLoading = true;
    _companyProfileLoadError = '';
    renderSettingsProfilePicker();
    tool.requestObjects('get', { mainObjectType: companyProfileType(), objectId: profileId, scope: companyProfileScope() }, function (err, result) {
      _companyProfileLoading = false;
      if (err && isObjectConflictError(err) && (retryCount || 0) < 1) {
        /* A save elsewhere still holds the object - read again shortly. */
        setTimeout(function () { syncLinkedCompanyProfile(silent, (retryCount || 0) + 1); }, 400);
        return;
      }
      if (err || !result || !result.object) {
        _companyProfileLoadError = strOf(err) || 'not found';
        if (!_companyProfileData) {
          _companyProfileObject = null;
          _companyProfileFieldKey = '';
          _companyProfileAsString = false;
        }
        renderSettings();
        if (!silent) tool.notify('Could not load the linked company profile: ' + _companyProfileLoadError, 'error');
        return;
      }
      var resolved = resolveCompanyProfileValue(result.object);
      if (!resolved) {
        _companyProfileObject = null;
        _companyProfileData = null;
        _companyProfileFieldKey = '';
        _companyProfileAsString = false;
        _companyProfileLoadError = 'the linked object does not contain a CompanyProfile value';
        renderSettings();
        if (!silent) tool.notify('The linked object does not contain a CompanyProfile value.', 'error');
        return;
      }
      if (_companyProfileSaving || _companyProfileDirty) {
        /* An edit started while this refresh was in flight - keep it. */
        _companyProfileObject = result.object;
        renderSettingsProfilePicker();
        return;
      }
      _companyProfileObject = result.object;
      _companyProfileData = resolved.data;
      _companyProfileFieldKey = resolved.fieldKey;
      _companyProfileAsString = resolved.asString;
      _companyProfileDirty = false;
      _companyProfileSaveError = '';
      _companyProfileRetryCount = 0;
      _companyProfileLoadError = '';
      renderSettings();
      if (!silent) tool.notify('Company profile loaded - details are read from and saved to it.', 'success');
    });
  }
  function linkSelectedCompanyProfile() {
    if (!canWrite()) return;
    var select = el('rbi-st-profile');
    var profileId = select ? select.value : '';
    if (!profileId) { tool.notify('Select a company profile first.', 'warning'); return; }
    DB.company.profileId = profileId;
    _companyProfileObject = null;
    _companyProfileData = null;
    _companyProfileFieldKey = '';
    _companyProfileAsString = false;
    _companyProfileDirty = false;
    _companyProfileSavedAt = '';
    _companyProfileSaveError = '';
    _companyProfileRetryCount = 0;
    _companyProfileLoadError = '';
    _profilesLoadError = '';
    persistNow();
    syncLinkedCompanyProfile(false);
  }
  function unlinkCompanyProfile() {
    if (!canWrite()) return;
    flushProfileSave();
    DB.company.profileId = '';
    _companyProfileObject = null;
    _companyProfileData = null;
    _companyProfileFieldKey = '';
    _companyProfileAsString = false;
    _companyProfileDirty = false;
    _companyProfileSavedAt = '';
    _companyProfileSaveError = '';
    _companyProfileRetryCount = 0;
    _companyProfileLoadError = '';
    _profilesLoadError = '';
    persistNow();
    renderSettings();
    tool.notify('Company profile unlinked. The record no longer holds any company data.', 'info');
  }
  function applyProfileParam() {
    var seededProfileId = strOf(tool.param('companyProfileId', ''));
    if (!seededProfileId || DB.company.profileId) return;
    DB.company.profileId = seededProfileId;
    persistNow();
  }

  /* Every company edit writes back to the profile. The update merges the
     sub-objects we send over the stored ones, so each one is complete. */
  function buildCompanyProfilePatchFromForm() {
    var data = profileData();
    var basic = copyFieldBag(data.basicInfo);
    var headquarters = copyFieldBag(data.headquarters);
    var billing = copyFieldBag(data.billingAddress);
    var invoicing = copyFieldBag(data.invoicing);
    var taxes = (Array.isArray(data.salesTaxDefinitions) ? data.salesTaxDefinitions : []).map(copyFieldBag);

    basic.legalName = strOf(el('rbi-st-name').value).trim();
    var taxNumber = strOf(el('rbi-st-taxid').value).trim();
    if (taxes.length) {
      taxes[0].taxNumber = taxNumber;
    } else if (taxNumber) {
      taxes.push({ name: 'Tax', rate: '', taxNumber: taxNumber, notes: '' });
    }
    billing.email = strOf(el('rbi-st-email').value).trim();
    headquarters.phone = strOf(el('rbi-st-phone').value).trim();

    var useHeadquartersAddress = !!el('rbi-st-billing-same').checked;
    var addressValues = {
      address: strOf(el('rbi-st-addr1').value).trim(),
      city: strOf(el('rbi-st-city').value).trim(),
      state: strOf(el('rbi-st-state').value).trim(),
      postal: strOf(el('rbi-st-postal').value).trim(),
      country: strOf(el('rbi-st-country').value).trim()
    };
    if (useHeadquartersAddress) {
      Object.keys(addressValues).forEach(function (key) { headquarters[key] = addressValues[key]; });
      billing.sameAsHQ = true;
    } else {
      Object.keys(addressValues).forEach(function (key) { billing[key] = addressValues[key]; });
      billing.sameAsHQ = false;
    }
    invoicing.paymentInstructions = strOf(el('rbi-st-payment').value);
    invoicing.invoiceFooterNote = strOf(el('rbi-st-footer').value).slice(0, 160);

    return {
      basicInfo: basic,
      headquarters: headquarters,
      billingAddress: billing,
      salesTaxDefinitions: taxes,
      invoicing: invoicing
    };
  }
  function applyProfilePatchToRuntime(patch) {
    if (!_companyProfileData) return;
    _companyProfileData.basicInfo = patch.basicInfo;
    _companyProfileData.headquarters = patch.headquarters;
    _companyProfileData.billingAddress = patch.billingAddress;
    _companyProfileData.salesTaxDefinitions = patch.salesTaxDefinitions;
    _companyProfileData.invoicing = patch.invoicing;
  }
  function buildProfileUpdatePayload(patch) {
    if (_companyProfileFieldKey) {
      /* The whole field value is replaced in its own key so nothing outside
         the profile field is touched. */
      var updatedProfile = copyFieldBag(_companyProfileData);
      updatedProfile.basicInfo = patch.basicInfo;
      updatedProfile.headquarters = patch.headquarters;
      updatedProfile.billingAddress = patch.billingAddress;
      updatedProfile.salesTaxDefinitions = patch.salesTaxDefinitions;
      updatedProfile.invoicing = patch.invoicing;
      var payload = {};
      payload[_companyProfileFieldKey] = _companyProfileAsString ? JSON.stringify(updatedProfile) : updatedProfile;
      return payload;
    }
    return patch;
  }
  function finishProfileSave(errorText, patch, silent) {
    _companyProfileSaving = false;
    if (errorText) {
      _companyProfileSaveError = strOf(errorText);
      _companyProfileSaveQueued = false;
      if (typeof console !== 'undefined' && console.warn) console.warn('[RBI] company profile save failed', errorText);
      /* Picker only: a full render would replace what the user just typed. */
      renderSettingsProfilePicker();
      if (!silent) tool.notify('Could not save the company profile: ' + errorText, 'error');
      return;
    }
    _companyProfileDirty = false;
    _companyProfileSaveQueued = false;
    _companyProfileSaveError = '';
    _companyProfileSavedAt = new Date().toISOString();
    if (patch) applyProfilePatchToRuntime(patch);
    if (silent) renderSettingsProfilePicker();
    else renderSettings();
  }
  function saveCompanyProfileToCms(silent, invoicingOverrides, force) {
    if (!canWrite() || !hasObjectApi()) return;
    if (!DB.company.profileId || !_companyProfileData) return;
    if (!_companyProfileDirty && !force) return;
    if (invoicingOverrides) {
      _pendingInvoicingOverrides = copyFieldBag(_pendingInvoicingOverrides || {});
      Object.keys(invoicingOverrides).forEach(function (key) {
        _pendingInvoicingOverrides[key] = invoicingOverrides[key];
      });
    }
    if (_companyProfileSaving) {
      /* Coalesce: the in-flight write re-runs once if the data moved on. */
      _companyProfileSaveQueued = true;
      return;
    }
    _companyProfileSaving = true;
    var saveRevision = _companyProfileEditRevision;
    /* Read the object first: update needs the current base version, and the
       profile may have been edited in the CompanyProfile tool meanwhile. */
    tool.requestObjects('get', {
      mainObjectType: companyProfileType(),
      objectId: DB.company.profileId,
      scope: companyProfileScope()
    }, function (getErr, getResult) {
      if (getErr) {
        if (isObjectConflictError(getErr) && _companyProfileRetryCount < 1) {
          _companyProfileRetryCount += 1;
          _companyProfileSaving = false;
          setTimeout(function () { saveCompanyProfileToCms(silent); }, 300);
          return;
        }
        finishProfileSave(getErr, null, silent);
        return;
      }
      if (!getResult || !getResult.object) {
        finishProfileSave('the profile could not be reloaded', null, silent);
        return;
      }
      var resolved = resolveCompanyProfileValue(getResult.object);
      if (!resolved) {
        finishProfileSave('the linked object does not contain a CompanyProfile value', null, silent);
        return;
      }
      _companyProfileObject = getResult.object;
      _companyProfileData = resolved.data;
      _companyProfileFieldKey = resolved.fieldKey;
      _companyProfileAsString = resolved.asString;

      var patch = buildCompanyProfilePatchFromForm();
      if (_pendingInvoicingOverrides) {
        Object.keys(_pendingInvoicingOverrides).forEach(function (key) {
          patch.invoicing[key] = _pendingInvoicingOverrides[key];
        });
      }
      var updatePayload = buildProfileUpdatePayload(patch);
      /* Optimistic: print and the form use the new values at once. */
      applyProfilePatchToRuntime(patch);
      tool.requestObjects('update', {
        mainObjectType: companyProfileType(),
        objectId: DB.company.profileId,
        productData: { data_categoriesBased: updatePayload }
      }, function (updateErr) {
        if (updateErr) {
          var errorText = strOf(updateErr);
          _companyProfileSaving = false;
          if (isObjectConflictError(errorText) && _companyProfileRetryCount < 1) {
            _companyProfileRetryCount += 1;
            setTimeout(function () { saveCompanyProfileToCms(silent); }, 300);
            return;
          }
          finishProfileSave(errorText, null, silent);
          return;
        }
        _companyProfileRetryCount = 0;
        _pendingInvoicingOverrides = null;
        var revisionsMovedOn = _companyProfileEditRevision !== saveRevision;
        if (typeof console !== 'undefined' && console.info) {
          console.info('[RBI] company profile saved', {
            objectId: DB.company.profileId,
            fieldKey: _companyProfileFieldKey,
            keys: Object.keys(updatePayload)
          });
        }
        finishProfileSave('', patch, silent);
        if (revisionsMovedOn) saveCompanyProfileToCms(true, null, true);
      });
    });
  }
  function queueProfileSave() {
    if (!canWrite() || !DB.company.profileId || !_companyProfileData) return;
    _companyProfileEditRevision += 1;
    _companyProfileRetryCount = 0;
    _companyProfileDirty = true;
    if (_companyProfileSaveTimer) clearTimeout(_companyProfileSaveTimer);
    _companyProfileSaveTimer = setTimeout(function () {
      _companyProfileSaveTimer = null;
      saveCompanyProfileToCms(true);
    }, 700);
  }
  function flushProfileSave() {
    if (_companyProfileSaveTimer) {
      clearTimeout(_companyProfileSaveTimer);
      _companyProfileSaveTimer = null;
    }
    saveCompanyProfileToCms(true);
  }

  /* ── Identity and permissions ── */
  function hasUserApi() { return typeof tool.getUser === 'function'; }
  function getUserSafe() {
    try { return hasUserApi() ? tool.getUser() : null; } catch (err) { return null; }
  }
  function effectiveRoles() {
    if (!_user) return [];
    if (Array.isArray(_user.roles) && _user.roles.length) return _user.roles;
    var roles = [];
    var access = _user.effectiveAccess;
    if (access) {
      if (access.isManager) roles.push('admin');
      if (access.isEditor) roles.push('editor');
      if (access.isViewer) roles.push('viewer');
    }
    return roles;
  }
  function canWrite() {
    if (_readOnly) return false;
    if (_noIdentity) return true;
    var roles = effectiveRoles();
    return WRITE_ROLES.some(function (r) { return roles.indexOf(r) !== -1; });
  }
  function canAdmin() {
    if (_readOnly) return false;
    if (_noIdentity) return true;
    var roles = effectiveRoles();
    if (ADMIN_ROLES.some(function (r) { return roles.indexOf(r) !== -1; })) return true;
    return !!( _user && _user.effectiveAccess && _user.effectiveAccess.isManager);
  }
  function refreshUser() {
    _user = getUserSafe();
    if (!_user || !effectiveRoles().length) scheduleRolePoll(0);
  }
  function scheduleRolePoll(attemptIndex) {
    if (attemptIndex >= ROLE_POLL_DELAYS.length) {
      if (!hasUserApi() || !_user) _noIdentity = true;
      applyPermissions();
      return;
    }
    setTimeout(function () {
      _user = getUserSafe();
      if (_user && effectiveRoles().length) {
        _noIdentity = false;
        applyPermissions();
        return;
      }
      scheduleRolePoll(attemptIndex + 1);
    }, ROLE_POLL_DELAYS[attemptIndex]);
  }

  /* ── Persistence ── */
  function persist() {
    if (_persistTimer) clearTimeout(_persistTimer);
    _persistTimer = setTimeout(flushPersist, 350);
  }
  function flushPersist() {
    _persistTimer = null;
    var json = JSON.stringify(DB);
    if (json === _lastStagedJson) return;
    tool.setValue(JSON.parse(json));
    _lastStagedJson = json;
    if (typeof tool.requestSave !== 'function') return;
    if (!_warnedAutosave) {
      _warnedAutosave = true;
      tool.requestSave(function (err, ok) {
        if (err || !ok) {
          tool.notify('Changes are staged - enable autosave (allowRequestSave) in the field settings to save them automatically.', 'warning');
        }
      });
    } else {
      tool.requestSave(function () {});
    }
  }
  function persistNow() {
    if (_persistTimer) clearTimeout(_persistTimer);
    _persistTimer = null;
    flushPersist();
  }

  /* ── Permission-driven UI state ── */
  function applyPermissions() {
    var writable = canWrite();
    var admin = canAdmin();
    var shell = el('rbi-shell');
    if (shell) {
      shell.classList.toggle('rbi-ro', !writable);
      shell.classList.toggle('rbi-readonly-view', !writable);
      shell.classList.toggle('rbi-admin-mode', admin);
    }
    ['rbi-backdrop', 'rbi-cu-backdrop'].forEach(function (backdropId) {
      var backdrop = el(backdropId);
      if (backdrop) backdrop.classList.toggle('rbi-readonly-view', !writable);
    });
    var banner = el('rbi-lock-banner');
    if (banner) banner.style.display = writable ? 'none' : 'block';
    var inputs = document.querySelectorAll('.rbi-input');
    for (var i = 0; i < inputs.length; i++) inputs[i].disabled = !writable;
    el('rbi-inv-minimum').disabled = !writable;
    el('rbi-inv-negotiated').disabled = !writable;
    el('rbi-cu-use-default').disabled = !writable;
    var priceInputs = document.querySelectorAll('.rbi-px-input');
    for (var j = 0; j < priceInputs.length; j++) priceInputs[j].disabled = !canAdmin();
    var customerPriceInputs = document.querySelectorAll('.rbi-cux-input');
    for (var k = 0; k < customerPriceInputs.length; k++) customerPriceInputs[k].disabled = !writable;
    renderModalActions();
    renderSettingsProfilePicker();
  }

  /* ── Rendering ── */
  function renderAll() {
    renderTabs();
    renderStats();
    renderInvoices();
    renderCustomers();
    renderPricing();
    renderExampleBox();
    renderSettings();
    applyPermissions();
    tool.resize();
  }

  function renderTabs() {
    var buttons = document.querySelectorAll('#rbi-tabs .rbi-tab-btn');
    var panes = document.querySelectorAll('.rbi-pane');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle('active', buttons[i].getAttribute('data-tab') === DB.ui.tab);
    }
    for (var j = 0; j < panes.length; j++) {
      panes[j].classList.toggle('active', panes[j].id === 'pane-' + DB.ui.tab);
    }
  }

  function renderStats() {
    var invoices = DB.invoices;
    var invoicedFee = 0;
    var collectedTotal = 0;
    var outstandingTotal = 0;
    var draftCount = 0;
    invoices.forEach(function (inv) {
      if (inv.status === 'void') return;
      invoicedFee += inv.fee;
      if (inv.status === 'paid') collectedTotal += inv.total;
      if (inv.status === 'sent') outstandingTotal += inv.total;
      if (inv.status === 'draft') draftCount++;
    });
    el('rbi-stats').innerHTML =
      '<div class="rbi-stat"><div class="rbi-stat-label">Invoiced fees</div><div class="rbi-stat-value rbi-stat-accent">' + fmtMoney(invoicedFee, DB.settings.currency) + '</div></div>' +
      '<div class="rbi-stat"><div class="rbi-stat-label">Outstanding</div><div class="rbi-stat-value">' + fmtMoney(outstandingTotal, DB.settings.currency) + '</div></div>' +
      '<div class="rbi-stat"><div class="rbi-stat-label">Collected</div><div class="rbi-stat-value">' + fmtMoney(collectedTotal, DB.settings.currency) + '</div></div>' +
      '<div class="rbi-stat"><div class="rbi-stat-label">Drafts</div><div class="rbi-stat-value">' + draftCount + '</div></div>';
  }

  function statusChipHtml(status) {
    return '<span class="rbi-status st-' + status + '">' + status + '</span>';
  }

  function buildInvoiceRowHtml(inv) {
    var sub = (inv.customerName ? escHtml(inv.customerName) + ' · ' : '') +
      'Revenue ' + fmtMoney(inv.revenue, inv.currency) +
      ' · Fee ' + fmtMoney(inv.fee, inv.currency) +
      (inv.taxAmount > 0 ? ' + tax ' + fmtMoney(inv.taxAmount, inv.currency) : '');
    return '<div class="rbi-row" data-act="inv-open" data-id="' + escHtml(inv.id) + '">' +
      '<div class="rbi-row-main">' +
        '<div class="rbi-row-title">' + escHtml(inv.number || 'Draft') + ' · ' + escHtml(monthLabel(inv.month)) + '</div>' +
        '<div class="rbi-row-sub">' + sub + '</div>' +
      '</div>' +
      statusChipHtml(inv.status) +
      '<strong class="rbi-row-total">' + fmtMoney(inv.total, inv.currency) + '</strong>' +
      '<div class="rbi-row-actions">' +
        '<button type="button" class="rbi-rowbtn" data-act="inv-print" data-id="' + escHtml(inv.id) + '" title="Print / save as PDF">📄</button>' +
        '<button type="button" class="rbi-rowbtn" data-act="inv-email" data-id="' + escHtml(inv.id) + '" title="Email to customer">✉️</button>' +
      '</div>' +
    '</div>';
  }

  function renderInvoices() {
    var searchText = el('rbi-inv-search').value.trim().toLowerCase();
    var filter = el('rbi-inv-filter').value;
    var list = DB.invoices.slice().sort(function (a, b) {
      if (a.month !== b.month) return a.month < b.month ? 1 : -1;
      return (a.createdAt || '') < (b.createdAt || '') ? 1 : -1;
    }).filter(function (inv) {
      if (filter !== 'all' && inv.status !== filter) return false;
      if (!searchText) return true;
      var haystack = (inv.number + ' ' + monthLabel(inv.month) + ' ' + inv.notes + ' ' + inv.customerName + ' ' + inv.revenue + ' ' + inv.total).toLowerCase();
      return haystack.indexOf(searchText) !== -1;
    });
    el('rbi-inv-list').innerHTML = list.map(buildInvoiceRowHtml).join('');
    el('rbi-inv-empty').style.display = list.length ? 'none' : 'block';
  }

  function renderPricing() {
    var brackets = DB.pricing.brackets;
    var cumulative = cumulativeMaxes(brackets);
    var admin = canAdmin();
    var currency = DB.settings.currency;
    var rowsHtml = brackets.map(function (b, index) {
      if (b.kind === 'minimum') {
        var minimumFeeCell = admin
          ? '<input type="number" min="0" step="0.01" id="rbi-px-fee-' + index + '" class="rbi-input rbi-px-input" value="' + b.fee + '">'
          : '<span class="rbi-ro-value rbi-ro-value-money">' + fmtMoney(b.fee, currency) + '</span>';
        return '<tr>' +
          '<td>' + escHtml(b.label) + '</td>' +
          '<td><span class="rbi-bd-capped">Minimum fee</span></td>' +
          '<td>' + minimumFeeCell + '</td>' +
          '<td class="rbi-num-right">' + fmtMoney(cumulative[index], currency) + '</td>' +
        '</tr>';
      }
      if (b.kind === 'rate') {
        var rateCell = admin
          ? '<div class="rbi-unit-field"><input type="number" min="0" step="0.01" id="rbi-px-rate-' + index + '" class="rbi-input rbi-px-input" value="' + b.ratePct + '"><span class="rbi-unit-suffix">%</span></div>'
          : '<span class="rbi-ro-value">' + b.ratePct + '%</span>';
        var capCell = admin
          ? '<input type="number" min="0" step="0.01" id="rbi-px-cap-' + index + '" class="rbi-input rbi-px-input" value="' + b.cap + '">'
          : '<span class="rbi-ro-value rbi-ro-value-money">' + fmtMoney(b.cap, currency) + '</span>';
        return '<tr>' +
          '<td>' + escHtml(b.label) + '</td>' +
          '<td>' + rateCell + '</td>' +
          '<td>' + capCell + '</td>' +
          '<td class="rbi-num-right">' + fmtMoney(cumulative[index], currency) + '</td>' +
        '</tr>';
      }
      var negotiatedCell = admin
        ? '<input type="text" id="rbi-px-note" class="rbi-input rbi-px-input rbi-px-input-wide" placeholder="Custom - agreed per contract" value="' + escHtml(DB.pricing.negotiatedNote) + '">'
        : '<span class="rbi-ro-value">' + escHtml(DB.pricing.negotiatedNote || 'Custom - agreed per contract') + '</span>';
      return '<tr>' +
        '<td>' + escHtml(b.label) + '</td>' +
        '<td><span class="rbi-bd-capped">Negotiated</span></td>' +
        '<td colspan="1">' + negotiatedCell + '</td>' +
        '<td class="rbi-num-right">-</td>' +
      '</tr>';
    }).join('');
    el('rbi-price-body').innerHTML = rowsHtml;
    var customCount = customWaterfallCustomerCount();
    el('rbi-pricing-saved').textContent = customCount
      ? 'default waterfall - ' + (customCount === 1 ? '1 customer uses' : customCount + ' customers use') + ' their own waterfall (see the Customers tab)'
      : 'default waterfall - all customers use it';
    var currencyLabel = el('rbi-pricing-currency');
    if (currencyLabel) currencyLabel.textContent = currency;
  }

  function renderCustomers() {
    var customers = DB.customers.slice().sort(function (a, b) {
      return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1;
    });
    var admin = canAdmin();
    var writable = canWrite();
    el('rbi-cu-list').innerHTML = customers.map(function (customer) {
      var custom = !customer.useDefaultPricing && customer.pricing;
      var badge = custom
        ? '<span class="rbi-cu-badge rbi-cu-badge-custom">Custom waterfall</span>'
        : '<span class="rbi-cu-badge rbi-cu-badge-default">Default waterfall</span>';
      return '<div class="rbi-row" data-act="cu-edit" data-id="' + escHtml(customer.id) + '">' +
        '<div class="rbi-row-main">' +
          '<div class="rbi-row-title">' + escHtml(customer.name) + '</div>' +
          '<div class="rbi-row-sub">' + escHtml(customer.email || 'No email') + '</div>' +
        '</div>' +
        badge +
        '<div class="rbi-row-actions">' +
          '<button type="button" class="rbi-rowbtn" data-act="cu-edit" data-id="' + escHtml(customer.id) + '">' + (writable ? '✏️ Edit' : '👁 View') + '</button>' +
          (admin
            ? '<button type="button" class="rbi-rowbtn rbi-rowbtn-danger" data-act="cu-delete" data-id="' + escHtml(customer.id) + '">' + (_armDeleteCustomerId === customer.id ? 'Confirm?' : '🗑 Delete') + '</button>'
            : '') +
        '</div>' +
      '</div>';
    }).join('');
    el('rbi-cu-empty').style.display = customers.length ? 'none' : 'block';
  }

  function renderExampleBox() {
    var exampleRevenue = 160000;
    var wf = calculateWaterfall(exampleRevenue, DB.pricing.brackets, true, null);
    var rowsHtml = wf.rows.filter(function (r) { return r.appliedFee > 0 || r.kind === 'minimum'; }).map(function (r) {
      var rateText = r.kind === 'minimum' ? 'Minimum' : r.ratePct + '%';
      var note = r.capped ? ' <span class="rbi-bd-capped">(capped at ' + fmtMoney(r.cap, DB.settings.currency) + ')</span>' : '';
      return '<div class="rbi-breakdown-row">' +
        '<span class="rbi-bd-label">' + escHtml(r.label) + '</span>' +
        '<span class="rbi-bd-amount">' + rateText + ' on ' + fmtMoney(r.revenueInBracket, DB.settings.currency) + note + '</span>' +
        '<span class="rbi-bd-applied">' + fmtMoney(r.appliedFee, DB.settings.currency) + '</span>' +
      '</div>';
    }).join('');
    rowsHtml += '<div class="rbi-breakdown-row"><span class="rbi-bd-label">Total</span><span class="rbi-bd-amount"></span><span class="rbi-bd-applied">' + fmtMoney(wf.fee, DB.settings.currency) + '</span></div>';
    el('rbi-example-box').innerHTML = rowsHtml;
  }

  function renderSettings() {
    var details = companyDetails();
    var addressSource = invoiceAddressSource(profileData());
    el('rbi-st-name').value = details.name;
    el('rbi-st-taxid').value = details.primaryTaxNumber;
    el('rbi-st-email').value = details.email;
    el('rbi-st-phone').value = details.phone;
    el('rbi-st-addr1').value = strOf(addressSource.address);
    el('rbi-st-city').value = strOf(addressSource.city);
    el('rbi-st-state').value = strOf(addressSource.state);
    el('rbi-st-postal').value = strOf(addressSource.postal);
    el('rbi-st-country').value = strOf(addressSource.country);
    el('rbi-st-billing-same').checked = billingSameAsHeadquarters(profileData());
    el('rbi-st-payment').value = details.paymentInstructions;
    el('rbi-st-footer').value = details.invoiceFooterNote;
    renderLogo();
    renderSettingsProfilePicker();
    renderSettingsDefaultCustomer();
    renderSettingsSupportTypes();
    renderSettingsDefaultSupport();
    el('rbi-st-currency').value = DB.settings.currency;
    el('rbi-st-taxrate').value = DB.settings.taxRate;
    el('rbi-st-prefix').value = DB.settings.prefix;
    el('rbi-st-nextseq').value = DB.settings.nextSeq;
    el('rbi-st-terms').value = DB.settings.paymentTerms;
  }

  function renderSettingsDefaultCustomer() {
    var select = el('rbi-st-defaultcustomer');
    var customers = DB.customers;
    select.innerHTML = customers.map(function (customer) {
      return '<option value="' + escHtml(customer.id) + '">' + escHtml(customer.name) + '</option>';
    }).join('');
    var chosenId = DB.settings.defaultCustomerId;
    if (chosenId && findCustomerById(chosenId)) {
      select.value = chosenId;
    } else if (customers.length) {
      select.value = customers[0].id;
    }
  }

  function renderSettingsSupportTypes() {
    var supportTypes = DB.settings.supportTypes;
    var currency = DB.settings.currency;
    el('rbi-support-types').innerHTML = supportTypes.map(function (supportType, index) {
      return '<div class="rbi-sup-row">' +
        '<input type="text" class="rbi-input rbi-sup-name" id="rbi-sup-name-' + index + '" placeholder="Support type name" value="' + escHtml(supportType.name) + '">' +
        '<div class="rbi-unit-field rbi-sup-fee-field"><input type="number" min="0" step="0.01" class="rbi-input rbi-sup-fee" id="rbi-sup-fee-' + index + '" placeholder="Monthly fee" value="' + supportType.fee + '"><span class="rbi-unit-suffix">' + escHtml(currency) + '</span></div>' +
        '<button type="button" class="rbi-rowbtn rbi-rowbtn-danger" data-act="sup-remove" data-idx="' + index + '">✕</button>' +
      '</div>';
    }).join('');
    var writable = canWrite();
    for (var i = 0; i < supportTypes.length; i++) {
      (function (index) {
        var nameInput = el('rbi-sup-name-' + index);
        var feeInput = el('rbi-sup-fee-' + index);
        nameInput.disabled = !writable;
        feeInput.disabled = !writable;
        nameInput.addEventListener('input', function () {
          DB.settings.supportTypes[index].name = this.value;
          persist();
        });
        nameInput.addEventListener('change', function () {
          var cleanName = strOf(this.value).trim() || 'Support';
          DB.settings.supportTypes[index].name = cleanName;
          this.value = cleanName;
          persistNow();
          renderSettingsDefaultSupport();
        });
        feeInput.addEventListener('input', function () {
          DB.settings.supportTypes[index].fee = round2(numOf(this.value));
          persist();
        });
        feeInput.addEventListener('change', function () {
          var cleanFee = clampNum(round2(numOf(this.value)), 0, 1000000);
          DB.settings.supportTypes[index].fee = cleanFee;
          this.value = cleanFee;
          persistNow();
        });
      })(i);
    }
    el('rbi-btn-add-support-type').style.display = writable ? '' : 'none';
  }

  function renderSettingsDefaultSupport() {
    var select = el('rbi-st-defaultsupport');
    var supportTypes = DB.settings.supportTypes;
    select.innerHTML = supportTypes.map(function (supportType) {
      return '<option value="' + escHtml(supportType.id) + '">' + escHtml(supportType.name) + '</option>';
    }).join('');
    var chosenId = DB.settings.defaultSupportTypeId;
    if (chosenId && supportTypes.some(function (supportType) { return supportType.id === chosenId; })) select.value = chosenId;
    else if (supportTypes.length) select.value = supportTypes[0].id;
  }

  function addSupportType() {
    if (!canWrite()) return;
    DB.settings.supportTypes.push({ id: uid('sup'), name: 'New support type', fee: 0 });
    persistNow();
    renderSettingsSupportTypes();
    renderSettingsDefaultSupport();
  }

  function removeSupportType(index) {
    if (!canWrite()) return;
    var supportTypes = DB.settings.supportTypes;
    if (supportTypes.length <= 1) {
      tool.notify('Keep at least one support type.', 'warning');
      return;
    }
    var removed = supportTypes[index];
    supportTypes.splice(index, 1);
    if (DB.settings.defaultSupportTypeId === removed.id) DB.settings.defaultSupportTypeId = supportTypes[0].id;
    persistNow();
    renderSettingsSupportTypes();
    renderSettingsDefaultSupport();
  }

  function saveProfileLogo(logoUrl, logoName) {
    if (!hasLoadedCompanyProfile()) {
      tool.notify('Link and load a company profile first.', 'warning');
      return false;
    }
    var invoicing = copyFieldBag(profileData().invoicing);
    invoicing.logoUrl = logoUrl;
    invoicing.logoName = logoName;
    _companyProfileData.invoicing = invoicing;
    _companyProfileEditRevision += 1;
    _companyProfileRetryCount = 0;
    _companyProfileDirty = true;
    saveCompanyProfileToCms(false, { logoUrl: logoUrl, logoName: logoName });
    renderSettings();
    return true;
  }

  function uploadCompanyLogo() {
    if (!hasLoadedCompanyProfile()) {
      tool.notify('Link and load a company profile first.', 'warning');
      return;
    }
    if (typeof tool.requestUpload !== 'function') {
      tool.notify('Uploads are not enabled - set allowUpload: yes in the field settings.', 'warning');
      return;
    }
    tool.requestUpload('image/*', function (err, file) {
      if (err) { tool.notify('Logo upload failed: ' + err, 'error'); return; }
      if (!file || !file.url) { tool.notify('No logo file selected.', 'warning'); return; }
      if (saveProfileLogo(file.url, file.name || '')) {
        tool.notify('Logo saved to the company profile.', 'success');
      }
    });
  }

  function removeCompanyLogo() {
    if (saveProfileLogo('', '')) {
      tool.notify('Logo removed from the company profile.', 'info');
    }
  }

  /* ── Breakdown (shared by the live form and saved invoices) ── */
  function buildBreakdownRowsHtml(rows, currency, negotiatedInfo) {
    var html = rows.map(function (r) {
      if (r.kind === 'negotiated') {
        return '<div class="rbi-breakdown-row rbi-bd-row-negotiated">' +
          '<span class="rbi-bd-label">CA $3,000,001+ - negotiated</span>' +
          '<span class="rbi-bd-amount">agreed fee</span>' +
          '<span class="rbi-bd-applied">' + fmtMoney(r.appliedFee, currency) + '</span>' +
        '</div>';
      }
      var rateText = r.kind === 'minimum' ? 'Minimum fee' : r.ratePct + '%';
      var capNote = r.capped ? ' <span class="rbi-bd-capped">(capped at ' + fmtMoney(r.cap, currency) + ')</span>' : '';
      return '<div class="rbi-breakdown-row">' +
        '<span class="rbi-bd-label">' + escHtml(r.label) + '</span>' +
        '<span class="rbi-bd-amount">' + rateText + ' on ' + fmtMoney(r.revenueInBracket, currency) + capNote + '</span>' +
        '<span class="rbi-bd-applied">' + fmtMoney(r.appliedFee, currency) + '</span>' +
      '</div>';
    }).join('');
    return html;
  }

  /* ── Modal ── */
  function openModal() { el('rbi-backdrop').style.display = 'flex'; tool.resize(); }
  function closeModal() {
    el('rbi-backdrop').style.display = 'none';
    _editInvoiceId = null;
    _armDeleteId = null;
    if (_armDeleteTimer) clearTimeout(_armDeleteTimer);
  }
  function findInvoiceById(id) {
    for (var i = 0; i < DB.invoices.length; i++) if (DB.invoices[i].id === id) return DB.invoices[i];
    return null;
  }

  function setFormFieldsEnabled(enabled) {
    var ids = ['rbi-inv-customer', 'rbi-inv-month', 'rbi-inv-revenue', 'rbi-inv-currency', 'rbi-inv-support', 'rbi-inv-taxrate', 'rbi-inv-due', 'rbi-inv-notes', 'rbi-inv-minimum', 'rbi-inv-negotiated'];
    ids.forEach(function (id) { el(id).disabled = !enabled; });
    el('rbi-btn-add-line').style.display = enabled ? '' : 'none';
  }

  function renderInvoiceCustomerSelect() {
    var select = el('rbi-inv-customer');
    var customers = DB.customers;
    if (!customers.length) {
      select.innerHTML = '<option value="">No customers yet - add one in the Customers tab</option>';
      return;
    }
    select.innerHTML = customers.map(function (customer) {
      return '<option value="' + escHtml(customer.id) + '">' + escHtml(customer.name) + '</option>';
    }).join('');
    var chosenId = DB.settings.defaultCustomerId;
    if (chosenId && findCustomerById(chosenId)) {
      select.value = chosenId;
    } else {
      select.value = customers[0].id;
    }
  }

  /* ── Custom invoice lines (in-memory while the modal is open) ── */
  function invoiceFormCurrency() {
    return validCurrency(el('rbi-inv-currency').value || DB.settings.currency);
  }

  /* Keeps the currency code attached to money fields that have no other unit. */
  function syncInvoiceCurrencyUnits() {
    var currency = invoiceFormCurrency();
    var revenueCurrency = el('rbi-inv-revenue-currency');
    if (revenueCurrency) revenueCurrency.textContent = currency;
    var negotiatedCurrency = el('rbi-inv-negotiated-currency');
    if (negotiatedCurrency) negotiatedCurrency.textContent = currency;
  }

  function renderLineRows() {
    var lineCurrency = invoiceFormCurrency();
    el('rbi-inv-lines').innerHTML = _formLines.map(function (line, index) {
      return '<div class="rbi-line-row">' +
        '<input type="text" class="rbi-input rbi-line-desc" id="rbi-line-desc-' + index + '" placeholder="Description (e.g. POS integration setup)" value="' + escHtml(line.description) + '">' +
        '<div class="rbi-unit-field rbi-line-amt-field"><input type="number" min="0" step="0.01" class="rbi-input rbi-line-amt" id="rbi-line-amt-' + index + '" placeholder="0.00" value="' + line.amount + '"><span class="rbi-unit-suffix">' + escHtml(lineCurrency) + '</span></div>' +
        '<button type="button" class="rbi-rowbtn rbi-rowbtn-danger" data-act="inv-line-remove" data-idx="' + index + '">✕</button>' +
      '</div>';
    }).join('');
    var editable = canWrite() && (!_editInvoiceId || findInvoiceById(_editInvoiceId).status === 'draft');
    for (var i = 0; i < _formLines.length; i++) {
      (function (index) {
        var descInput = el('rbi-line-desc-' + index);
        var amountInput = el('rbi-line-amt-' + index);
        descInput.disabled = !editable;
        amountInput.disabled = !editable;
        descInput.addEventListener('input', function () {
          _formLines[index].description = this.value;
        });
        amountInput.addEventListener('input', function () {
          _formLines[index].amount = round2(numOf(this.value));
          liveRecalc();
        });
      })(i);
    }
  }

  function addFormLine() {
    _formLines.push({ id: uid('ln'), description: '', amount: 0 });
    renderLineRows();
    liveRecalc();
  }

  function removeFormLine(index) {
    _formLines.splice(index, 1);
    renderLineRows();
    liveRecalc();
  }

  function formLineItemsTotal() {
    return _formLines.reduce(function (sum, line) { return round2(sum + numOf(line.amount)); }, 0);
  }

  function openNewInvoiceModal() {
    _editInvoiceId = null;
    _formLines = [];
    el('rbi-modal-title').textContent = 'New Invoice';
    el('rbi-view-bar').style.display = 'none';
    setFormFieldsEnabled(true);
    renderInvoiceCustomerSelect();
    renderSupportSelect(el('rbi-inv-support'), DB.settings.defaultSupportTypeId);
    el('rbi-inv-month').value = currentMonth();
    el('rbi-inv-revenue').value = '';
    el('rbi-inv-currency').value = DB.settings.currency;
    syncInvoiceCurrencyUnits();
    el('rbi-inv-taxrate').value = DB.settings.taxRate;
    el('rbi-inv-due').value = monthEndDate(currentMonth());
    el('rbi-inv-minimum').checked = true;
    el('rbi-inv-negotiated').value = '';
    el('rbi-inv-notes').value = '';
    renderLineRows();
    el('rbi-inv-save').style.display = canWrite() ? '' : 'none';
    renderModalActions();
    liveRecalc();
    openModal();
  }

  function openInvoiceModal(invoiceId) {
    var inv = findInvoiceById(invoiceId);
    if (!inv) return;
    _editInvoiceId = invoiceId;
    _formLines = inv.lineItems.map(function (line) { return { id: line.id, description: line.description, amount: line.amount }; });
    var isDraft = inv.status === 'draft';
    el('rbi-modal-title').textContent = isDraft ? 'Draft Invoice' : 'Invoice';
    var viewBar = el('rbi-view-bar');
    viewBar.style.display = 'flex';
    el('rbi-view-status').innerHTML = statusChipHtml(inv.status);
    el('rbi-view-number').textContent = inv.number || 'Draft';
    el('rbi-view-dates').textContent =
      (inv.customerName ? 'Customer: ' + inv.customerName + ' · ' : '') +
      'Issued ' + fmtDate(inv.issuedAt) +
      (inv.dueDate ? ' · Due ' + fmtDate(inv.dueDate) : '') +
      (inv.paidAt ? ' · Paid ' + fmtDate(inv.paidAt) : '');

    setFormFieldsEnabled(isDraft && canWrite());
    renderInvoiceCustomerSelect();
    if (inv.customerId && findCustomerById(inv.customerId)) {
      el('rbi-inv-customer').value = inv.customerId;
    }
    renderSupportSelect(el('rbi-inv-support'), inv.supportTypeId || DB.settings.defaultSupportTypeId);
    el('rbi-inv-month').value = inv.month;
    el('rbi-inv-revenue').value = inv.revenue;
    el('rbi-inv-currency').value = inv.currency;
    syncInvoiceCurrencyUnits();
    el('rbi-inv-taxrate').value = inv.taxRate;
    el('rbi-inv-due').value = inv.dueDate;
    el('rbi-inv-minimum').checked = inv.applyMinimum;
    el('rbi-inv-negotiated').value = inv.negotiatedFee === null ? '' : inv.negotiatedFee;
    el('rbi-inv-notes').value = inv.notes;
    renderLineRows();
    el('rbi-inv-save').style.display = (isDraft && canWrite()) ? '' : 'none';
    renderModalActions();
    if (isDraft) {
      liveRecalc();
    } else {
      renderSavedInvoiceBreakdown(inv);
    }
    openModal();
  }

  /* Extra rows: support type and custom lines, shared by live and saved views. */
  function buildExtraRowsHtml(supportTypeName, supportTypeFee, lineItems, currency) {
    var html = '';
    if (supportTypeName) {
      html += '<div class="rbi-breakdown-row">' +
        '<span class="rbi-bd-label">Support - ' + escHtml(supportTypeName) + '</span>' +
        '<span class="rbi-bd-amount">monthly support fee</span>' +
        '<span class="rbi-bd-applied">' + fmtMoney(supportTypeFee, currency) + '</span>' +
      '</div>';
    }
    (lineItems || []).forEach(function (line) {
      html += '<div class="rbi-breakdown-row">' +
        '<span class="rbi-bd-label">' + escHtml(line.description || 'Additional line') + '</span>' +
        '<span class="rbi-bd-amount">extra line</span>' +
        '<span class="rbi-bd-applied">' + fmtMoney(line.amount, currency) + '</span>' +
      '</div>';
    });
    return html;
  }

  function renderSavedInvoiceBreakdown(inv) {
    var currency = inv.currency;
    var rows = inv.breakdown.length ? inv.breakdown : calculateWaterfall(inv.revenue, DB.pricing.brackets, inv.applyMinimum, inv.negotiatedFee).rows;
    var rowsCopy = rows.slice();
    if (inv.revenue > NEGOTIATED_FROM) {
      rowsCopy.push({ kind: 'negotiated', label: 'CA $3,000,001+ - negotiated', appliedFee: inv.negotiatedFee === null ? 0 : inv.negotiatedFee });
    }
    var waterfallHtml = buildBreakdownRowsHtml(rowsCopy, currency);
    var extrasHtml = buildExtraRowsHtml(inv.supportTypeName, inv.supportTypeFee, inv.lineItems, currency);
    var subtotal = inv.subtotal !== undefined ? inv.subtotal : round2(inv.fee + inv.extraTotal);
    var totalsHtml =
      '<div class="rbi-breakdown-row"><span class="rbi-bd-label">Subtotal (before tax)</span><span class="rbi-bd-amount"></span><span class="rbi-bd-applied">' + fmtMoney(subtotal, currency) + '</span></div>' +
      (inv.taxAmount > 0
        ? '<div class="rbi-breakdown-row"><span class="rbi-bd-label">Tax (' + inv.taxRate + '%)</span><span class="rbi-bd-amount"></span><span class="rbi-bd-applied">' + fmtMoney(inv.taxAmount, currency) + '</span></div>'
        : '');
    el('rbi-breakdown').innerHTML = waterfallHtml + extrasHtml + totalsHtml;
    el('rbi-inv-total').textContent = fmtMoney(inv.total, currency);
    el('rbi-total-label').textContent = 'Invoice total';
    el('rbi-note-tax').textContent = inv.taxAmount > 0
      ? 'Tax (' + inv.taxRate + '%) is applied on the subtotal: ' + fmtMoney(inv.taxAmount, currency) + '.'
      : 'No tax applied on this invoice.';
    el('rbi-negotiated-block').style.display = inv.revenue > NEGOTIATED_FROM ? 'block' : 'none';
    el('rbi-breakdown-sub').textContent = inv.pricingSource === 'custom'
      ? 'computed from ' + (inv.customerName || 'the customer') + "'s custom waterfall (frozen)"
      : 'computed from the default pricing agreement (frozen)';
  }

  /* Recompute the waterfall live from the form as the user types. */
  function liveRecalc() {
    syncInvoiceCurrencyUnits();
    var revenue = numOf(el('rbi-inv-revenue').value);
    var currency = invoiceFormCurrency();
    var applyMinimum = el('rbi-inv-minimum').checked;
    var negotiatedInput = el('rbi-inv-negotiated').value.trim();
    var negotiatedFee = negotiatedInput === '' ? null : numOf(negotiatedInput);
    var customerId = el('rbi-inv-customer').value;
    var customer = findCustomerById(customerId);
    var brackets = bracketsForCustomer(customerId);
    var wf = calculateWaterfall(revenue, brackets, applyMinimum, negotiatedFee);

    var supportType = findSupportTypeById(el('rbi-inv-support').value);
    var supportTypeName = supportType ? supportType.name : '';
    var supportTypeFee = supportType ? supportType.fee : 0;
    var lineItemsTotal = formLineItemsTotal();
    var extraTotal = round2(supportTypeFee + lineItemsTotal);
    var taxRatePct = clampNum(numOf(el('rbi-inv-taxrate').value), 0, 100);
    var totals = computeInvoiceTotals(wf.fee, extraTotal, taxRatePct);

    el('rbi-negotiated-block').style.display = wf.needsNegotiation ? 'block' : 'none';
    el('rbi-negotiated-hint').textContent = wf.needsNegotiation
      ? 'Revenue exceeds CA $3,000,000. The agreement requires a negotiated fee for the portion above that. Enter the agreed amount - the standard waterfall still applies up to $3,000,000.'
      : '';

    var rowsWithNegotiated = wf.rows.slice();
    if (wf.needsNegotiation) {
      rowsWithNegotiated.push({ kind: 'negotiated', label: 'CA $3,000,001+ - negotiated', appliedFee: wf.negotiatedApplied });
    }
    var waterfallHtml = buildBreakdownRowsHtml(rowsWithNegotiated, currency);
    var extrasHtml = buildExtraRowsHtml(supportTypeName, supportTypeFee, _formLines, currency);
    var totalsHtml =
      '<div class="rbi-breakdown-row"><span class="rbi-bd-label">Subtotal (before tax)</span><span class="rbi-bd-amount"></span><span class="rbi-bd-applied">' + fmtMoney(totals.subtotal, currency) + '</span></div>' +
      (totals.taxAmount > 0
        ? '<div class="rbi-breakdown-row"><span class="rbi-bd-label">Tax (' + taxRatePct + '%)</span><span class="rbi-bd-amount"></span><span class="rbi-bd-applied">' + fmtMoney(totals.taxAmount, currency) + '</span></div>'
        : '');
    el('rbi-breakdown').innerHTML = waterfallHtml + extrasHtml + totalsHtml;

    el('rbi-inv-total').textContent = wf.needsNegotiation && !wf.negotiatedSet
      ? 'Enter the negotiated fee'
      : fmtMoney(totals.total, currency);
    el('rbi-total-label').textContent = wf.needsNegotiation && !wf.negotiatedSet ? 'Invoice total (needs negotiated fee)' : 'Invoice total';
    el('rbi-note-tax').textContent = totals.taxAmount > 0
      ? 'Tax (' + taxRatePct + '%) is applied on the subtotal: ' + fmtMoney(totals.taxAmount, currency) + '.'
      : 'No tax applied on this invoice.';
    if (!customer) {
      el('rbi-breakdown-sub').textContent = 'select a customer to compute the waterfall';
    } else if (customer.useDefaultPricing || !customer.pricing) {
      el('rbi-breakdown-sub').textContent = 'computed from the default pricing agreement for ' + customer.name;
    } else {
      el('rbi-breakdown-sub').textContent = 'computed from ' + customer.name + "'s custom waterfall";
    }
    return wf;
  }

  /* Action buttons rendered for the open invoice. */
  function renderModalActions() {
    var box = el('rbi-inv-actions');
    if (!box) return;
    var actions = [];
    if (_editInvoiceId) {
      var inv = findInvoiceById(_editInvoiceId);
      if (inv) {
        actions.push(buttonHtml('inv-print', '📄 Print / PDF', false));
        actions.push(buttonHtml('inv-email', '✉️ Email', false));
        if (canWrite()) {
          if (inv.status === 'draft') actions.push(buttonHtml('inv-status', '➜ Mark sent', false, 'sent'));
          if (inv.status === 'sent') actions.push(buttonHtml('inv-status', '✓ Mark paid', false, 'paid'));
          if (inv.status === 'draft') actions.push(buttonHtml('inv-duplicate', '⧉ Duplicate', false));
          if (inv.status !== 'draft') actions.push(buttonHtml('inv-duplicate', '⧉ Duplicate', false));
          if (inv.status !== 'void') actions.push(buttonHtml('inv-status', '✕ Void', false, 'void'));
        }
        if (canAdmin()) actions.push(buttonHtml('inv-delete', _armDeleteId === inv.id ? 'Confirm delete?' : '🗑 Delete', true));
      }
    }
    box.innerHTML = actions.join('');
  }
  function buttonHtml(action, label, danger, statusValue) {
    return '<button type="button" class="rbi-rowbtn' + (danger ? ' rbi-rowbtn-danger' : '') + '" data-act="' + action + '"' +
      (statusValue ? ' data-status="' + statusValue + '"' : '') +
      ' data-id="' + escHtml(_editInvoiceId || '') + '">' + label + '</button>';
  }

  /* ── Invoice operations ── */
  function assignInvoiceNumber(month) {
    var year = strOf(month).slice(0, 4) || String(new Date().getFullYear());
    var number = DB.settings.prefix + '-' + year + '-' + pad3(DB.settings.nextSeq);
    DB.settings.nextSeq += 1;
    return number;
  }

  function saveInvoiceFromForm() {
    var month = strOf(el('rbi-inv-month').value);
    if (!month) { tool.notify('Choose the billing month first.', 'error'); return; }
    var customerId = el('rbi-inv-customer').value;
    var customer = findCustomerById(customerId);
    if (!customer) {
      tool.notify('Select a customer first - add one in the Customers tab.', 'error');
      return;
    }
    var revenue = round2(numOf(el('rbi-inv-revenue').value));
    var currency = validCurrency(el('rbi-inv-currency').value);
    var taxRatePct = clampNum(numOf(el('rbi-inv-taxrate').value), 0, 100);
    var applyMinimum = el('rbi-inv-minimum').checked;
    var negotiatedInput = el('rbi-inv-negotiated').value.trim();
    var negotiatedFee = negotiatedInput === '' ? null : round2(numOf(negotiatedInput));

    var brackets = bracketsForCustomer(customerId);
    var wf = calculateWaterfall(revenue, brackets, applyMinimum, negotiatedFee);
    if (wf.needsNegotiation && !wf.negotiatedSet) {
      tool.notify('Revenue is above CA $3,000,000 - enter the negotiated fee for that portion.', 'error');
      return;
    }
    var supportType = findSupportTypeById(el('rbi-inv-support').value);
    var lineItems = _formLines
      .map(function (line) { return { id: line.id || uid('ln'), description: strOf(line.description).trim(), amount: round2(numOf(line.amount)) }; })
      .filter(function (line) { return line.description || line.amount > 0; });
    var lineItemsTotal = lineItems.reduce(function (sum, line) { return round2(sum + line.amount); }, 0);
    var supportTypeFee = supportType ? supportType.fee : 0;
    var extraTotal = round2(supportTypeFee + lineItemsTotal);
    var totals = computeInvoiceTotals(wf.fee, extraTotal, taxRatePct);
    var nowIso = new Date().toISOString();

    var existing = _editInvoiceId ? findInvoiceById(_editInvoiceId) : null;
    if (existing && existing.status !== 'draft') return;
    var inv = existing || {
      id: uid('inv'),
      status: 'draft',
      issuedAt: todayIso(),
      createdAt: nowIso
    };
    if (!inv.number) inv.number = assignInvoiceNumber(month);
    inv.month = month;
    inv.customerId = customer.id;
    inv.customerName = customer.name;
    inv.customerEmail = customer.email;
    inv.customerAddress = customer.address;
    inv.pricingSource = (customer.useDefaultPricing || !customer.pricing) ? 'default' : 'custom';
    inv.revenue = revenue;
    inv.currency = currency;
    inv.applyMinimum = applyMinimum;
    inv.negotiatedFee = wf.needsNegotiation ? wf.negotiatedApplied : null;
    inv.supportTypeId = supportType ? supportType.id : '';
    inv.supportTypeName = supportType ? supportType.name : '';
    inv.supportTypeFee = supportTypeFee;
    inv.lineItems = lineItems;
    inv.extraTotal = extraTotal;
    inv.subtotal = totals.subtotal;
    inv.taxRate = taxRatePct;
    inv.fee = wf.fee;
    inv.taxAmount = totals.taxAmount;
    inv.total = totals.total;
    inv.breakdown = wf.rows;
    inv.pricingSnapshot = {
      brackets: copyBrackets(brackets),
      negotiatedNote: negotiatedNoteForCustomer(customerId),
      pricingSource: inv.pricingSource
    };
    inv.dueDate = strOf(el('rbi-inv-due').value);
    inv.notes = strOf(el('rbi-inv-notes').value);
    inv.updatedAt = nowIso;

    if (!existing) DB.invoices.push(inv);
    persistNow();
    closeModal();
    renderAll();
    tool.notify('Invoice ' + inv.number + ' saved for ' + customer.name + '.', 'success');
  }

  function markInvoiceStatus(invoiceId, status) {
    var inv = findInvoiceById(invoiceId);
    if (!inv || inv.status === status) return;
    if (!canWrite()) return;
    inv.status = status;
    if (status === 'paid') inv.paidAt = todayIso();
    inv.updatedAt = new Date().toISOString();
    persistNow();
    renderAll();
    if (_editInvoiceId === invoiceId) openInvoiceModal(invoiceId);
    tool.notify('Invoice ' + (inv.number || 'draft') + ' marked ' + status + '.', 'success');
  }

  function duplicateInvoice(invoiceId) {
    var inv = findInvoiceById(invoiceId);
    if (!inv || !canWrite()) return;
    var copy = JSON.parse(JSON.stringify(inv));
    copy.id = uid('inv');
    copy.number = '';
    copy.status = 'draft';
    copy.issuedAt = todayIso();
    copy.paidAt = '';
    copy.createdAt = new Date().toISOString();
    copy.updatedAt = copy.createdAt;
    copy.notes = inv.notes ? inv.notes + ' (copy)' : 'Copy of invoice from ' + monthLabel(inv.month);
    DB.invoices.push(copy);
    persistNow();
    renderAll();
    openInvoiceModal(copy.id);
    tool.notify('Invoice duplicated as a draft.', 'info');
  }

  function deleteInvoice(invoiceId) {
    if (!canAdmin()) return;
    if (_armDeleteId !== invoiceId) {
      _armDeleteId = invoiceId;
      renderModalActions();
      if (_armDeleteTimer) clearTimeout(_armDeleteTimer);
      _armDeleteTimer = setTimeout(function () {
        _armDeleteId = null;
        renderModalActions();
      }, 4000);
      return;
    }
    DB.invoices = DB.invoices.filter(function (inv) { return inv.id !== invoiceId; });
    persistNow();
    closeModal();
    renderAll();
    tool.notify('Invoice deleted.', 'info');
  }

  /* ── Customer management ── */
  function openCustomerModal(customerId) {
    _editCustomerId = customerId || null;
    var customer = customerId ? findCustomerById(customerId) : null;
    _customerPricingDraft = customer
      ? {
          useDefault: customer.useDefaultPricing,
          brackets: customer.pricing ? copyBrackets(customer.pricing.brackets) : copyBrackets(DB.pricing.brackets),
          negotiatedNote: customer.pricing ? customer.pricing.negotiatedNote : ''
        }
      : { useDefault: true, brackets: copyBrackets(DB.pricing.brackets), negotiatedNote: '' };
    el('rbi-cu-modal-title').textContent = customer ? (canWrite() ? 'Edit Customer' : 'Customer') : 'Add Customer';
    el('rbi-cu-name').value = customer ? customer.name : '';
    el('rbi-cu-email').value = customer ? customer.email : '';
    el('rbi-cu-address').value = customer ? customer.address : '';
    el('rbi-cu-use-default').checked = _customerPricingDraft.useDefault;
    toggleCustomerPricingBlock();
    el('rbi-cu-backdrop').style.display = 'flex';
    tool.resize();
  }

  function closeCustomerModal() {
    el('rbi-cu-backdrop').style.display = 'none';
    _editCustomerId = null;
    _customerPricingDraft = null;
    _armDeleteCustomerId = null;
    if (_armDeleteCustomerTimer) clearTimeout(_armDeleteCustomerTimer);
  }

  function toggleCustomerPricingBlock() {
    var useDefault = el('rbi-cu-use-default').checked;
    el('rbi-cu-price-block').style.display = useDefault ? 'none' : 'block';
    if (!useDefault) renderCustomerBracketRows();
  }

  /* Renders the per-customer waterfall editor from the in-memory draft. */
  function renderCustomerBracketRows() {
    var brackets = _customerPricingDraft.brackets;
    var cumulative = cumulativeMaxes(brackets);
    var writable = canWrite();
    var currency = DB.settings.currency;
    el('rbi-cu-price-body').innerHTML = brackets.map(function (b, index) {
      if (b.kind === 'minimum') {
        var minimumFeeCell = writable
          ? '<input type="number" min="0" step="0.01" id="rbi-cux-fee-' + index + '" class="rbi-input rbi-cux-input" value="' + b.fee + '">'
          : '<span class="rbi-ro-value rbi-ro-value-money">' + fmtMoney(b.fee, currency) + '</span>';
        return '<tr>' +
          '<td>' + escHtml(b.label) + '</td>' +
          '<td><span class="rbi-bd-capped">Minimum fee</span></td>' +
          '<td>' + minimumFeeCell + '</td>' +
          '<td class="rbi-num-right">' + fmtMoney(cumulative[index], currency) + '</td>' +
        '</tr>';
      }
      if (b.kind === 'rate') {
        var rateCell = writable
          ? '<div class="rbi-unit-field"><input type="number" min="0" step="0.01" id="rbi-cux-rate-' + index + '" class="rbi-input rbi-cux-input" value="' + b.ratePct + '"><span class="rbi-unit-suffix">%</span></div>'
          : '<span class="rbi-ro-value">' + b.ratePct + '%</span>';
        var capCell = writable
          ? '<input type="number" min="0" step="0.01" id="rbi-cux-cap-' + index + '" class="rbi-input rbi-cux-input" value="' + b.cap + '">'
          : '<span class="rbi-ro-value rbi-ro-value-money">' + fmtMoney(b.cap, currency) + '</span>';
        return '<tr>' +
          '<td>' + escHtml(b.label) + '</td>' +
          '<td>' + rateCell + '</td>' +
          '<td>' + capCell + '</td>' +
          '<td class="rbi-num-right">' + fmtMoney(cumulative[index], currency) + '</td>' +
        '</tr>';
      }
      var negotiatedCell = writable
        ? '<input type="text" id="rbi-cux-note" class="rbi-input rbi-cux-input rbi-px-input-wide" placeholder="Custom - agreed per contract" value="' + escHtml(_customerPricingDraft.negotiatedNote) + '">'
        : '<span class="rbi-ro-value">' + escHtml(_customerPricingDraft.negotiatedNote || 'Custom - agreed per contract') + '</span>';
      return '<tr>' +
        '<td>' + escHtml(b.label) + '</td>' +
        '<td><span class="rbi-bd-capped">Negotiated</span></td>' +
        '<td>' + negotiatedCell + '</td>' +
        '<td class="rbi-num-right">-</td>' +
      '</tr>';
    }).join('');
    var customerPriceInputs = document.querySelectorAll('.rbi-cux-input');
    for (var k = 0; k < customerPriceInputs.length; k++) customerPriceInputs[k].disabled = !writable;
    var currencyLabel = el('rbi-cu-pricing-currency');
    if (currencyLabel) currencyLabel.textContent = currency;
  }

  function readCustomerBracketInputs() {
    var brackets = _customerPricingDraft.brackets;
    brackets.forEach(function (b, index) {
      if (b.kind === 'minimum') {
        var feeInput = el('rbi-cux-fee-' + index);
        if (feeInput) b.fee = clampNum(numOf(feeInput.value), 0, 1000000);
      } else if (b.kind === 'rate') {
        var rateInput = el('rbi-cux-rate-' + index);
        var capInput = el('rbi-cux-cap-' + index);
        if (rateInput) b.ratePct = clampNum(numOf(rateInput.value), 0, 100);
        if (capInput) b.cap = clampNum(numOf(capInput.value), 0, 100000000);
      }
    });
    var noteInput = el('rbi-cux-note');
    if (noteInput) _customerPricingDraft.negotiatedNote = strOf(noteInput.value);
  }

  function saveCustomerModal() {
    if (!canWrite()) return;
    var name = strOf(el('rbi-cu-name').value).trim();
    if (!name) {
      tool.notify('Enter the customer name first.', 'error');
      return;
    }
    var useDefault = el('rbi-cu-use-default').checked;
    if (!useDefault) readCustomerBracketInputs();
    var existing = _editCustomerId ? findCustomerById(_editCustomerId) : null;
    var customer = existing || { id: uid('cust'), createdAt: new Date().toISOString() };
    customer.name = name;
    customer.email = strOf(el('rbi-cu-email').value).trim();
    customer.address = strOf(el('rbi-cu-address').value);
    customer.useDefaultPricing = useDefault;
    customer.pricing = useDefault
      ? null
      : { brackets: copyBrackets(_customerPricingDraft.brackets), negotiatedNote: _customerPricingDraft.negotiatedNote };
    customer.updatedAt = new Date().toISOString();
    if (!existing) {
      DB.customers.push(customer);
      if (!findCustomerById(DB.settings.defaultCustomerId)) DB.settings.defaultCustomerId = customer.id;
    }
    persistNow();
    closeCustomerModal();
    renderAll();
    tool.notify('Customer ' + customer.name + ' saved.', 'success');
  }

  function deleteCustomer(customerId) {
    if (!canAdmin()) return;
    if (_armDeleteCustomerId !== customerId) {
      _armDeleteCustomerId = customerId;
      renderCustomers();
      if (_armDeleteCustomerTimer) clearTimeout(_armDeleteCustomerTimer);
      _armDeleteCustomerTimer = setTimeout(function () {
        _armDeleteCustomerId = null;
        renderCustomers();
      }, 4000);
      return;
    }
    DB.customers = DB.customers.filter(function (customer) { return customer.id !== customerId; });
    if (DB.settings.defaultCustomerId === customerId) DB.settings.defaultCustomerId = '';
    _armDeleteCustomerId = null;
    persistNow();
    closeCustomerModal();
    renderAll();
    tool.notify('Customer deleted - their invoices keep the saved details.', 'info');
  }

  /* ── Print and email ── */
  function companyMonogramHtml() {
    var companyName = companyDetails().name || 'Co';
    var initials = companyName
      .split(/\s+/)
      .filter(function (word) { return word; })
      .slice(0, 2)
      .map(function (word) { return word.charAt(0).toUpperCase(); })
      .join('');
    return '<span class="brand-mark">' + escHtml(initials || 'Co') + '</span>';
  }

  function printWaterfallRowsHtml(inv) {
    var currency = inv.currency;
    var rows = inv.breakdown.length ? inv.breakdown : [];
    var html = '';
    var contributingRows = rows.filter(function (r) { return r.appliedFee > 0; });
    if (inv.revenue <= 0) {
      html += '<tr><td class="desc">Software subscription - ' + escHtml(monthLabel(inv.month)) + '<div class="sub">No subscription fee</div></td><td class="num">' + fmtMoneyPlain(0, currency) + '</td></tr>';
    } else if (!contributingRows.length) {
      html += '<tr><td class="desc">Software subscription - ' + escHtml(monthLabel(inv.month)) + '<div class="sub">No subscription fee this month</div></td><td class="num">' + fmtMoneyPlain(0, currency) + '</td></tr>';
    } else {
      html += contributingRows.map(function (r) {
        var title;
        var sub;
        if (r.kind === 'minimum') {
          title = 'Software subscription - ' + escHtml(monthLabel(inv.month));
          sub = 'Minimum monthly fee (first CA $20,000)';
        } else {
          title = 'Software subscription - ' + escHtml(r.label);
          sub = r.ratePct + '% of ' + fmtMoneyPlain(r.revenueInBracket, currency) + ' in this bracket' + (r.capped ? ', capped at ' + fmtMoneyPlain(r.cap, currency) : '');
        }
        return '<tr><td class="desc">' + title + '<div class="sub">' + sub + '</div></td><td class="num">' + fmtMoneyPlain(r.appliedFee, currency) + '</td></tr>';
      }).join('');
      if (inv.revenue > NEGOTIATED_FROM) {
        html += '<tr><td class="desc">Negotiated fee (above CA $3,000,000)<div class="sub">agreed amount</div></td><td class="num">' + fmtMoneyPlain(inv.negotiatedFee === null ? 0 : inv.negotiatedFee, currency) + '</td></tr>';
      }
    }
    return html;
  }

  function printStatusPillHtml(status) {
    return '<span class="status"><span class="status-dot"></span>' + status.toUpperCase() + '</span>';
  }

  function printExtrasRowsHtml(inv) {
    var currency = inv.currency;
    var html = '';
    if (inv.supportTypeName) {
      html += '<tr><td class="desc">Support - ' + escHtml(inv.supportTypeName) + '<div class="sub">monthly fee</div></td><td class="num">' + fmtMoneyPlain(inv.supportTypeFee, currency) + '</td></tr>';
    }
    (inv.lineItems || []).forEach(function (line) {
      html += '<tr><td class="desc">' + escHtml(line.description || 'Additional line') + '<div class="sub">one-time</div></td><td class="num">' + fmtMoneyPlain(line.amount, currency) + '</td></tr>';
    });
    return html;
  }

  function buildInvoicePrintHtml(inv) {
    var currency = inv.currency;
    var company = companyDetails();
    var customerName = inv.customerName || (findCustomerById(inv.customerId) || {}).name || 'Customer';
    var customerAddress = inv.customerAddress || (findCustomerById(inv.customerId) || {}).address || '';
    var customerEmail = inv.customerEmail || (findCustomerById(inv.customerId) || {}).email || '';
    var waterfallRows = printWaterfallRowsHtml(inv);
    var extrasRows = printExtrasRowsHtml(inv);
    var subtotal = inv.subtotal !== undefined ? inv.subtotal : round2(inv.fee + inv.extraTotal);
    var logoHtml = company.logoUrl
      ? '<img class="logo" src="' + escHtml(company.logoUrl) + '" alt="' + escHtml(company.name) + '">'
      : companyMonogramHtml();
    var contactLine = [company.address, company.email, company.phone]
      .filter(function (part) { return part && String(part).trim(); })
      .join(' · ');
    var questionLine = [company.email ? 'Questions? ' + company.email : '', company.phone || '']
      .filter(function (part) { return part && String(part).trim(); })
      .join(' · ');
    return '<html><head><meta charset="utf-8"><title>Invoice ' + escHtml(inv.number || 'Draft') + '</title><style>' +
      'body{font-family:Inter,"Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif;color:#0f172a;margin:0;background:#eef1f6;font-size:12.5px;line-height:1.6}' +
      '.page{max-width:720px;min-height:297mm;margin:0 auto;background:#ffffff;padding:54px 54px 40px;display:flex;flex-direction:column}' +
      '.head{display:flex;justify-content:space-between;align-items:flex-start;gap:24px}' +
      '.brand{display:flex;align-items:center;gap:13px}' +
      '.brand-mark{width:40px;height:40px;border-radius:11px;background:#4f46e5;color:#ffffff;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;letter-spacing:.4px;flex:0 0 auto}' +
      '.logo{max-height:40px;max-width:160px;object-fit:contain}' +
      '.co{font-size:15px;font-weight:700;letter-spacing:-.1px}' +
      '.co-sub{font-size:11.5px;color:#64748b;margin-top:2px}' +
      '.head-right{text-align:right}' +
      '.doc-title{font-size:40px;font-weight:600;letter-spacing:-1.2px;line-height:1.02}' +
      '.doc-no{font-size:11.5px;color:#64748b;margin-top:7px;white-space:nowrap}' +
      '.status{display:inline-flex;align-items:center;gap:7px;margin-top:9px;font-size:10.5px;font-weight:700;letter-spacing:1.8px;text-transform:uppercase;color:#334155}' +
      '.status-dot{width:7px;height:7px;border-radius:50%;background:#4f46e5}' +
      '.rule{height:1px;background:#e2e8f0;position:relative;margin:28px 0 32px}' +
      '.rule::before{content:"";position:absolute;top:-2px;left:0;width:68px;height:3px;background:#4f46e5}' +
      '.label{font-size:9.5px;font-weight:700;letter-spacing:1.9px;text-transform:uppercase;color:#64748b}' +
      '.meta{display:grid;grid-template-columns:repeat(3,1fr);gap:28px}' +
      '.meta .v{margin-top:5px;font-size:12.5px;font-weight:600;font-variant-numeric:tabular-nums}' +
      '.split{display:grid;grid-template-columns:1fr auto;gap:32px;align-items:start;margin-top:36px}' +
      '.bill-name{margin-top:7px;font-size:15px;font-weight:600}' +
      '.bill-line{font-size:12.5px;color:#64748b;margin-top:2px}' +
      '.due{text-align:right}' +
      '.due-amount{margin-top:7px;font-size:30px;font-weight:700;letter-spacing:-.6px;font-variant-numeric:tabular-nums}' +
      '.due-amount .currency{font-size:15px;font-weight:600;color:#64748b;margin-right:6px}' +
      '.due-date{font-size:11.5px;color:#64748b;margin-top:3px}' +
      '.sec{margin-top:28px}' +
      '.sec-title{font-size:10px;font-weight:700;letter-spacing:2.2px;text-transform:uppercase;color:#0f172a;padding-bottom:8px;border-bottom:1px solid #e2e8f0}' +
      '.lines{width:100%;border-collapse:collapse}' +
      '.lines th{text-align:left;font-size:9.5px;font-weight:600;letter-spacing:1.6px;text-transform:uppercase;color:#64748b;padding:10px 0 6px}' +
      '.lines th.num{text-align:right}' +
      '.lines td{padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:12.5px;vertical-align:baseline;line-height:1.45}' +
      '.lines tr:last-child td{border-bottom:none}' +
      '.lines td.desc{color:#334155}' +
      '.lines td.num{text-align:right;color:#334155;white-space:nowrap;font-variant-numeric:tabular-nums}' +
      '.lines .sub{font-size:10.5px;color:#64748b;margin-top:1px}' +
      '.totals{margin-top:28px;display:flex;justify-content:flex-end}' +
      '.totals-inner{width:300px}' +
      '.t-row{display:flex;justify-content:space-between;align-items:baseline;padding:6px 0;font-size:12.5px;color:#334155}' +
      '.t-row .t-val{font-variant-numeric:tabular-nums}' +
      '.t-row.t-total{margin-top:9px;padding-top:13px;border-top:1.5px solid #0f172a;font-size:15px;font-weight:700;color:#0f172a}' +
      '.t-row.t-total .t-val{font-size:19px;letter-spacing:-.4px}' +
      '.notes{margin-top:26px;max-width:540px;font-size:11.5px;color:#64748b;white-space:pre-line}' +
      '.footer-note{margin-top:8px;font-size:10.5px;color:#94a3b8}' +
      '.foot{margin-top:auto;padding-top:36px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;gap:16px;font-size:10.5px;color:#64748b}' +
      '.foot .accent{color:#4f46e5;font-weight:600}' +
      '@media print{body{background:#ffffff}.page{min-height:auto}.lines tr{break-inside:avoid}}' +
      '</style></head><body><div class="page">' +
      '<div class="head">' +
        '<div class="brand">' + logoHtml +
          '<div><div class="co">' + escHtml(company.name || 'Your Company') + '</div>' +
          '<div class="co-sub">' + escHtml(contactLine) + '</div></div>' +
        '</div>' +
        '<div class="head-right"><div class="doc-title">Invoice</div>' +
        (company.displayTaxId ? '<div class="doc-no">Tax / GST ID ' + escHtml(company.displayTaxId) + '</div>' : '') +
        printStatusPillHtml(inv.status) + '</div>' +
      '</div>' +
      '<div class="rule"></div>' +
      '<div class="meta">' +
        '<div><div class="label">Issue date</div><div class="v">' + fmtDate(inv.issuedAt) + '</div></div>' +
        '<div><div class="label">Due date</div><div class="v">' + fmtDate(inv.dueDate || '-') + '</div></div>' +
        '<div><div class="label">Payment terms</div><div class="v">' + escHtml(DB.settings.paymentTerms) + '</div></div>' +
      '</div>' +
      '<div class="split">' +
        '<div><div class="label">Billed to</div>' +
        '<div class="bill-name">' + escHtml(customerName) + '</div>' +
        (customerAddress ? '<div class="bill-line">' + escHtml(customerAddress) + '</div>' : '') +
        (customerEmail ? '<div class="bill-line">' + escHtml(customerEmail) + '</div>' : '') +
        '</div>' +
        '<div class="due"><div class="label">Amount due</div>' +
        '<div class="due-amount"><span class="currency">' + escHtml(currency) + '</span>' + fmtPlainNumber(inv.total) + '</div>' +
        '<div class="due-date">Due ' + fmtDate(inv.dueDate || '-') + '</div></div>' +
      '</div>' +
      '<div class="sec"><div class="sec-title">Items</div>' +
      '<table class="lines">' +
      '<tr><th>Description</th><th class="num">Amount</th></tr>' +
      waterfallRows +
      extrasRows +
      '</table></div>' +
      '<div class="totals"><div class="totals-inner">' +
      '<div class="t-row"><span>Subtotal</span><span class="t-val">' + fmtMoneyPlain(subtotal, currency) + '</span></div>' +
      (inv.taxAmount > 0 ? '<div class="t-row"><span>Tax (' + inv.taxRate + '%)</span><span class="t-val">' + fmtMoneyPlain(inv.taxAmount, currency) + '</span></div>' : '') +
      '<div class="t-row t-total"><span>Total due</span><span class="t-val">' + fmtMoneyPlain(inv.total, currency) + '</span></div>' +
      '</div></div>' +
      ((company.paymentInstructions || inv.notes) ? '<p class="notes">' + escHtml(company.paymentInstructions || inv.notes) + '</p>' : '') +
      (company.invoiceFooterNote ? '<p class="footer-note">' + escHtml(company.invoiceFooterNote) + '</p>' : '') +
      '<div class="foot"><span>' + escHtml(company.name || '') + ' &nbsp;·&nbsp; Invoice <span class="accent">' + escHtml(inv.number || 'Draft') + '</span></span>' +
      (questionLine ? '<span>' + escHtml(questionLine) + '</span>' : '') +
      '</div>' +
      '</div></body></html>';
  }

  function buildEmailHtml(inv) {
    var currency = inv.currency;
    var company = companyDetails();
    var customerName = inv.customerName || (findCustomerById(inv.customerId) || {}).name || 'Customer';
    var emailRows = (printWaterfallRowsHtml(inv) + printExtrasRowsHtml(inv))
      .replace(/class="desc"/g, 'style="padding:8px 10px;font-size:13px;color:#334155;border-bottom:1px solid #eef2f7"')
      .replace(/class="num"/g, 'style="padding:8px 10px;text-align:right;white-space:nowrap;border-bottom:1px solid #eef2f7"')
      .replace(/class="sub"/g, 'style="font-size:11px;color:#64748b;margin-top:2px"');
    var subtotal = inv.subtotal !== undefined ? inv.subtotal : round2(inv.fee + inv.extraTotal);
    var logoCell = company.logoUrl
      ? '<img src="' + escHtml(company.logoUrl) + '" alt="" style="max-height:40px;max-width:160px">'
      : '<span style="font-size:15px;font-weight:700;color:#0f172a">' + escHtml(company.name || '') + '</span>';
    return '<p>Dear ' + escHtml(customerName) + ',</p>' +
      '<p>Please find invoice <strong>' + escHtml(inv.number || 'Draft') + '</strong> for ' + escHtml(monthLabel(inv.month)) + ' below.</p>' +
      '<table border="0" cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-size:13px;background:#ffffff">' +
      '<tr><td style="padding:10px 0;border-bottom:1px solid #e2e8f0">' + logoCell + '</td><td align="right" style="padding:10px 0;border-bottom:1px solid #e2e8f0;color:#0f172a;font-weight:600;font-size:18px">Invoice</td></tr>' +
      '<tr><td style="padding:10px 0;font-size:9.5px;text-transform:uppercase;letter-spacing:1.6px;color:#64748b"><strong>Description</strong></td><td align="right" style="padding:10px 0;font-size:9.5px;text-transform:uppercase;letter-spacing:1.6px;color:#64748b"><strong>Amount</strong></td></tr>' +
      emailRows +
      '<tr><td align="right" style="padding:8px 10px">Subtotal</td><td align="right" style="padding:8px 10px">' + fmtMoneyPlain(subtotal, currency) + '</td></tr>' +
      (inv.taxAmount > 0 ? '<tr><td align="right" style="padding:8px 10px">Tax (' + inv.taxRate + '%)</td><td align="right" style="padding:8px 10px">' + fmtMoneyPlain(inv.taxAmount, currency) + '</td></tr>' : '') +
      '<tr style="border-top:2px solid #0f172a"><td align="right" style="padding:10px 10px 0"><strong>Total due</strong></td><td align="right" style="padding:10px 10px 0"><strong>' + fmtMoneyPlain(inv.total, currency) + '</strong></td></tr>' +
      '</table>' +
      (inv.dueDate ? '<p>Due date: ' + fmtDate(inv.dueDate) + '</p>' : '') +
      '<p>' + escHtml(DB.settings.paymentTerms) + '.</p>' +
      (company.paymentInstructions
        ? '<p style="white-space:pre-line">' + escHtml(company.paymentInstructions) + '</p>'
        : '<p>Thank you for your business.</p>') +
      (company.invoiceFooterNote ? '<p style="font-size:12px;color:#64748b">' + escHtml(company.invoiceFooterNote) + '</p>' : '');
  }

  /* Print and email need the linked profile loaded, because company and
     invoicing details are read from it and never stored in this record. */
  function requireCompanyProfile() {
    if (!DB.company.profileId) {
      tool.notify('Link a company profile in Settings before printing or emailing an invoice.', 'warning');
      return false;
    }
    if (!_companyProfileData) {
      tool.notify('The company profile is still loading. Try again in a moment.', 'warning');
      syncLinkedCompanyProfile(true);
      return false;
    }
    return true;
  }

  function printInvoice(invoiceId) {
    if (!requireCompanyProfile()) return;
    var inv = findInvoiceById(invoiceId);
    if (!inv) return;
    tool.requestExportPdf({
      html: buildInvoicePrintHtml(inv),
      filename: inv.number || 'invoice-draft'
    }, function (err, file) {
      if (err) { tool.notify('Export failed: ' + err, 'error'); return; }
      tool.notify('Invoice opened for printing - use Print to save as PDF.', 'success');
      tool.openUrl(file.url);
    });
  }

  function emailInvoice(invoiceId) {
    if (!requireCompanyProfile()) return;
    var inv = findInvoiceById(invoiceId);
    if (!inv) return;
    var customer = findCustomerById(inv.customerId);
    var recipientEmail = (inv.customerEmail || (customer ? customer.email : '') || '').trim();
    if (!recipientEmail) {
      tool.notify('The customer has no email - edit the customer in the Customers tab.', 'warning');
      return;
    }
    tool.requestSendEmail({
      to: recipientEmail,
      subject: 'Invoice ' + (inv.number || 'Draft') + ' - ' + monthLabel(inv.month),
      title: 'Invoice ' + (inv.number || 'Draft'),
      htmlBody: buildEmailHtml(inv)
    }, function (err, result) {
      if (err) { tool.notify('Email failed: ' + err, 'error'); return; }
      tool.notify('Invoice emailed to ' + recipientEmail + '.', 'success');
    });
  }

  /* ── Settings ── */
  /* ── Settings ──
     Company and invoicing fields write back to the linked CompanyProfile
     object. The invoice defaults stay in this record and are saved by the host
     like any other html-tool field - there is no separate Save button. */
  function readInvoiceDefaultsFromForm() {
    var defaultCustomerId = el('rbi-st-defaultcustomer').value;
    DB.settings.defaultCustomerId = findCustomerById(defaultCustomerId) ? defaultCustomerId : '';
    var defaultSupportId = el('rbi-st-defaultsupport').value;
    if (findSupportTypeById(defaultSupportId)) DB.settings.defaultSupportTypeId = defaultSupportId;
    DB.settings.currency = validCurrency(el('rbi-st-currency').value);
    DB.settings.taxRate = clampNum(numOf(el('rbi-st-taxrate').value), 0, 100);
    DB.settings.prefix = strOf(el('rbi-st-prefix').value).trim() || 'INV';
    DB.settings.nextSeq = Math.max(1, Math.floor(numOf(el('rbi-st-nextseq').value)) || 1);
    DB.settings.paymentTerms = validPaymentTerms(el('rbi-st-terms').value);
  }

  function autoSaveSettings(immediate) {
    if (!canWrite()) return;
    readInvoiceDefaultsFromForm();
    if (immediate) persistNow();
    else persist();
  }

  /* Change events also normalise what is on screen (prefix, sequence, rate). */
  function autoSaveSettingsAndRefresh() {
    autoSaveSettings(true);
    renderSettings();
    renderStats();
  }

  function savePricing() {
    if (!canAdmin()) return;
    var brackets = DB.pricing.brackets;
    brackets.forEach(function (b, index) {
      if (b.kind === 'minimum') {
        var feeInput = el('rbi-px-fee-' + index);
        if (feeInput) b.fee = clampNum(numOf(feeInput.value), 0, 1000000);
      } else if (b.kind === 'rate') {
        var rateInput = el('rbi-px-rate-' + index);
        var capInput = el('rbi-px-cap-' + index);
        if (rateInput) b.ratePct = clampNum(numOf(rateInput.value), 0, 100);
        if (capInput) b.cap = clampNum(numOf(capInput.value), 0, 100000000);
      }
    });
    var noteInput = el('rbi-px-note');
    if (noteInput) DB.pricing.negotiatedNote = strOf(noteInput.value);
    persistNow();
    renderPricing();
    renderExampleBox();
    tool.notify('Pricing saved. Existing invoices keep the amounts they were issued with.', 'success');
  }

  function resetPricingToAgreement() {
    if (!canAdmin()) return;
    DB.pricing.brackets = copyBrackets(AGREEMENT_BRACKETS);
    DB.pricing.negotiatedNote = '';
    persistNow();
    renderPricing();
    renderExampleBox();
    tool.notify('Pricing reset to the agreement defaults.', 'success');
  }


  /* ── Params seeding (one-time) ── */
  function seedFromParams() {
    if (DB.flags.seeded) return;
    var seeds = [
      { param: 'customerName', setter: function (v) {
          if (!v) return;
          var firstCustomer = DB.customers[0] || { id: uid('cust'), createdAt: new Date().toISOString(), useDefaultPricing: true, pricing: null };
          if (!firstCustomer.name) firstCustomer.name = v;
          if (DB.customers.indexOf(firstCustomer) === -1) DB.customers.push(firstCustomer);
        } },
      { param: 'customerEmail', setter: function (v) {
          if (!v) return;
          var firstCustomer = DB.customers[0] || { id: uid('cust'), createdAt: new Date().toISOString(), useDefaultPricing: true, pricing: null };
          if (!firstCustomer.email) firstCustomer.email = v;
          if (DB.customers.indexOf(firstCustomer) === -1) DB.customers.push(firstCustomer);
        } },
      { param: 'defaultCurrency', setter: function (v) { if (v && CURRENCIES.indexOf(v) !== -1) DB.settings.currency = v; } },
      { param: 'defaultTaxRate', setter: function (v) { if (v !== '' && v !== null) DB.settings.taxRate = clampNum(numOf(v), 0, 100); } },
      { param: 'invoicePrefix', setter: function (v) { if (v) DB.settings.prefix = v; } },
      { param: 'paymentTerms', setter: function (v) { if (v && PAYMENT_TERMS.indexOf(v) !== -1) DB.settings.paymentTerms = v; } }
    ];
    seeds.forEach(function (seed) {
      var value = tool.param(seed.param, '');
      seed.setter(value);
    });
    DB.flags.seeded = true;
    persist();
  }

  /* ── Event wiring ── */
  function wireEvents() {
    var tabButtons = document.querySelectorAll('#rbi-tabs .rbi-tab-btn');
    for (var i = 0; i < tabButtons.length; i++) {
      tabButtons[i].addEventListener('click', function () {
        switchTab(this.getAttribute('data-tab'));
      });
    }
    el('rbi-inv-search').addEventListener('input', renderInvoices);
    el('rbi-inv-filter').addEventListener('change', function () {
      DB.ui.filter = this.value;
      renderInvoices();
      persist();
    });
    el('rbi-btn-new-invoice').addEventListener('click', function () {
      if (!canWrite()) return;
      if (!DB.customers.length) {
        tool.notify('Add a customer first - do it in the Customers tab.', 'warning');
        switchTab('customers');
        return;
      }
      openNewInvoiceModal();
    });
    el('rbi-btn-new-customer').addEventListener('click', function () {
      if (!canWrite()) return;
      openCustomerModal(null);
    });
    /* Invoice defaults autosave in this record. */
    ['rbi-st-taxrate', 'rbi-st-prefix', 'rbi-st-nextseq'].forEach(function (id) {
      el(id).addEventListener('input', function () { autoSaveSettings(false); });
      el(id).addEventListener('change', autoSaveSettingsAndRefresh);
    });
    ['rbi-st-defaultcustomer', 'rbi-st-defaultsupport', 'rbi-st-currency', 'rbi-st-terms'].forEach(function (id) {
      el(id).addEventListener('change', autoSaveSettingsAndRefresh);
    });
    /* Company and invoicing fields write back to the linked profile. */
    profileInputIds().forEach(function (id) {
      el(id).addEventListener('input', queueProfileSave);
      el(id).addEventListener('change', flushProfileSave);
    });
    el('rbi-st-billing-same').addEventListener('change', function () {
      _companyProfileEditRevision += 1;
      _companyProfileRetryCount = 0;
      _companyProfileDirty = true;
      flushProfileSave();
    });
    el('rbi-btn-save-pricing').addEventListener('click', savePricing);
    el('rbi-btn-reset-pricing').addEventListener('click', resetPricingToAgreement);

    el('rbi-modal-x').addEventListener('click', closeModal);
    el('rbi-inv-cancel').addEventListener('click', closeModal);
    el('rbi-inv-save').addEventListener('click', saveInvoiceFromForm);
    el('rbi-backdrop').addEventListener('click', function (e) {
      if (e.target === el('rbi-backdrop')) closeModal();
    });

    el('rbi-cu-close').addEventListener('click', closeCustomerModal);
    el('rbi-cu-cancel').addEventListener('click', closeCustomerModal);
    el('rbi-cu-save').addEventListener('click', saveCustomerModal);
    el('rbi-cu-use-default').addEventListener('change', toggleCustomerPricingBlock);
    el('rbi-cu-copy-default').addEventListener('click', function () {
      _customerPricingDraft.brackets = copyBrackets(DB.pricing.brackets);
      renderCustomerBracketRows();
    });
    el('rbi-cu-backdrop').addEventListener('click', function (e) {
      if (e.target === el('rbi-cu-backdrop')) closeCustomerModal();
    });

    var formFieldIds = ['rbi-inv-month', 'rbi-inv-revenue', 'rbi-inv-currency', 'rbi-inv-taxrate', 'rbi-inv-due', 'rbi-inv-notes'];
    formFieldIds.forEach(function (id) {
      el(id).addEventListener('input', liveRecalc);
      el(id).addEventListener('change', liveRecalc);
    });
    el('rbi-inv-customer').addEventListener('change', liveRecalc);
    el('rbi-inv-support').addEventListener('change', liveRecalc);
    el('rbi-inv-minimum').addEventListener('change', liveRecalc);
    el('rbi-inv-currency').addEventListener('change', renderLineRows);
    el('rbi-inv-negotiated').addEventListener('input', liveRecalc);
    el('rbi-btn-add-line').addEventListener('click', function () {
      if (!canWrite()) return;
      addFormLine();
    });
    el('rbi-btn-upload-logo').addEventListener('click', uploadCompanyLogo);
    el('rbi-btn-remove-logo').addEventListener('click', removeCompanyLogo);
    el('rbi-btn-add-support-type').addEventListener('click', addSupportType);
    el('rbi-btn-link-profile').addEventListener('click', linkSelectedCompanyProfile);
    el('rbi-btn-sync-profile').addEventListener('click', function () { syncLinkedCompanyProfile(false); });
    el('rbi-btn-unlink-profile').addEventListener('click', unlinkCompanyProfile);
    el('rbi-st-profile').addEventListener('change', function () {
      var linkButton = el('rbi-btn-link-profile');
      if (linkButton) linkButton.disabled = !canWrite() || !this.value || this.value === DB.company.profileId;
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (el('rbi-cu-backdrop').style.display !== 'none') closeCustomerModal();
      else if (el('rbi-backdrop').style.display !== 'none') closeModal();
    });

    document.addEventListener('click', function (e) {
      var target = e.target;
      var button = null;
      var node = target;
      while (node && node !== document) {
        if (node.getAttribute && node.getAttribute('data-act')) { button = node; break; }
        node = node.parentNode;
      }
      if (!button) return;
      var action = button.getAttribute('data-act');
      var dataId = button.getAttribute('data-id');
      if (action === 'inv-open') openInvoiceModal(dataId);
      else if (action === 'inv-print') printInvoice(dataId);
      else if (action === 'inv-email') emailInvoice(dataId);
      else if (action === 'inv-status') markInvoiceStatus(dataId, button.getAttribute('data-status'));
      else if (action === 'inv-duplicate') duplicateInvoice(dataId);
      else if (action === 'inv-delete') deleteInvoice(dataId);
      else if (action === 'inv-line-remove') removeFormLine(parseInt(button.getAttribute('data-idx'), 10) || 0);
      else if (action === 'cu-edit') openCustomerModal(dataId);
      else if (action === 'cu-delete') deleteCustomer(dataId);
      else if (action === 'sup-remove') removeSupportType(parseInt(button.getAttribute('data-idx'), 10) || 0);
    });
  }

  function switchTab(tab) {
    if (['invoices', 'customers', 'pricing', 'settings'].indexOf(tab) === -1) return;
    DB.ui.tab = tab;
    renderTabs();
    persist();
    /* Opening Settings refreshes the profile so edits made in the
       CompanyProfile tool are visible without a reload. */
    if (tab === 'settings' && DB.company.profileId && !_companyProfileDirty && !_companyProfileLoading) {
      syncLinkedCompanyProfile(true);
    }
    tool.resize();
  }

  /* ── Harness sample data ── */
  window.loadSample = function () {
    var currentTab = DB ? DB.ui.tab : 'invoices';
    var sample = emptyDatabase();
    /* Only the link is stored; the mock company profile supplies every detail. */
    sample.company = { profileId: 'cp_acme' };
    var harbourBrackets = copyBrackets(AGREEMENT_BRACKETS);
    harbourBrackets[0].fee = 400;          /* minimum */
    harbourBrackets[1].ratePct = 1.0;      /* 20k-75k */
    harbourBrackets[1].cap = 450;
    harbourBrackets[2].ratePct = 0.9;      /* 75k-200k */
    harbourBrackets[2].cap = 900;
    sample.customers = [
      {
        id: 'cust_lakeside',
        name: 'Lakeside Cinemas Group',
        email: 'accounts@lakesidecinemas.ca',
        address: '22 Harbour Rd, Halifax, NS B3J 1C4',
        useDefaultPricing: true,
        pricing: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      },
      {
        id: 'cust_harbour',
        name: 'Harbour Ferry Tours',
        email: 'billing@harbourferry.ca',
        address: '9 Waterfront Dr, Victoria, BC V8W 1A1',
        useDefaultPricing: false,
        pricing: { brackets: harbourBrackets, negotiatedNote: 'Agreed per contract addendum A' },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }
    ];
    sample.settings = {
      currency: 'CAD',
      taxRate: 13,
      prefix: 'INV',
      nextSeq: 4,
      paymentTerms: 'Net 15',
      defaultCustomerId: 'cust_lakeside',
      defaultSupportTypeId: 'sup_standard',
      supportTypes: [
        { id: 'sup_standard', name: 'Standard', fee: 0 },
        { id: 'sup_premium', name: 'Premium', fee: 250 },
        { id: 'sup_priority', name: 'Priority', fee: 500 }
      ]
    };
    sample.flags = { seeded: true };

    function buildSampleInvoice(month, revenue, customer, taxRate, status, negotiatedFee, notes, supportType, lineItems) {
      var applyMinimum = true;
      var brackets = (customer.useDefaultPricing || !customer.pricing) ? sample.pricing.brackets : customer.pricing.brackets;
      var wf = calculateWaterfall(revenue, brackets, applyMinimum, negotiatedFee);
      var supportTypeFee = supportType ? supportType.fee : 0;
      var lineItemsTotal = (lineItems || []).reduce(function (sum, line) { return round2(sum + line.amount); }, 0);
      var extraTotal = round2(supportTypeFee + lineItemsTotal);
      var totals = computeInvoiceTotals(wf.fee, extraTotal, taxRate);
      var now = new Date();
      var dueDate = monthEndDate(month);
      return normalizeInvoice({
        id: uid('inv'),
        number: 'INV-' + month.slice(0, 4) + '-' + pad3(sample.settings.nextSeq++),
        month: month,
        customerId: customer.id,
        customerName: customer.name,
        customerEmail: customer.email,
        customerAddress: customer.address,
        pricingSource: (customer.useDefaultPricing || !customer.pricing) ? 'default' : 'custom',
        revenue: revenue,
        currency: 'CAD',
        applyMinimum: applyMinimum,
        negotiatedFee: negotiatedFee,
        supportTypeId: supportType ? supportType.id : '',
        supportTypeName: supportType ? supportType.name : '',
        supportTypeFee: supportTypeFee,
        lineItems: (lineItems || []).map(function (line) { return { id: uid('ln'), description: line.description, amount: line.amount }; }),
        extraTotal: extraTotal,
        subtotal: totals.subtotal,
        taxRate: taxRate,
        fee: wf.fee,
        taxAmount: totals.taxAmount,
        total: totals.total,
        breakdown: wf.rows,
        pricingSnapshot: { brackets: copyBrackets(brackets), negotiatedNote: '', pricingSource: (customer.useDefaultPricing || !customer.pricing) ? 'default' : 'custom' },
        status: status,
        issuedAt: todayIso(),
        dueDate: dueDate,
        paidAt: status === 'paid' ? todayIso() : '',
        notes: notes,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString()
      });
    }

    var previousMonth = new Date();
    previousMonth.setMonth(previousMonth.getMonth() - 1);
    var monthBefore = previousMonth.getFullYear() + '-' + String(previousMonth.getMonth() + 1).padStart(2, '0');
    var nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    var monthAfter = nextMonth.getFullYear() + '-' + String(nextMonth.getMonth() + 1).padStart(2, '0');

    var lakeside = sample.customers[0];
    var harbour = sample.customers[1];
    var standardSupport = sample.settings.supportTypes[0];
    var prioritySupport = sample.settings.supportTypes[2];
    sample.invoices = [
      buildSampleInvoice(monthBefore, 18500, lakeside, 13, 'paid', null, 'First months after launch - only the minimum applies.', standardSupport, null),
      buildSampleInvoice(monthBefore, 90000, harbour, 13, 'sent', null, 'Custom waterfall: CA $400 + CA $450 (capped) + CA $135 = CA $985 before tax. Priority support and a POS setup line.', prioritySupport, [
        { description: 'POS integration setup', amount: 800 }
      ]),
      buildSampleInvoice(currentMonth(), 160000, lakeside, 13, 'sent', null, 'Agreement worked example: CA $300 + CA $550 + CA $680 = CA $1,530 before tax.', standardSupport, null),
      buildSampleInvoice(monthAfter, 3450000, lakeside, 13, 'draft', 1250, 'Above CA $3,000,000 - negotiated fee agreed with the customer.', standardSupport, [
        { description: 'Custom reporting module', amount: 1200 }
      ])
    ];
    sample.ui.tab = ['invoices', 'customers', 'pricing', 'settings'].indexOf(currentTab) !== -1 ? currentTab : 'invoices';
    DB = sample;
    var sampleJson = JSON.stringify(DB);
    tool.setValue(JSON.parse(sampleJson));
    _lastStagedJson = sampleJson;
    if (typeof tool.requestSave === 'function') tool.requestSave(function () {});
    renderAll();
    syncLinkedCompanyProfile(true);
    applyDemoHooks();
    tool.notify('Sample data loaded - 2 customers (default + custom waterfall) and 4 invoices.', 'info');
  };

  /* QA hooks used by screenshots (params are ignored in the real CMS). */
  function applyDemoHooks() {
    var demoModalRevenue = tool.param('demoModal', '');
    if (demoModalRevenue) {
      openNewInvoiceModal();
      el('rbi-inv-revenue').value = demoModalRevenue;
      liveRecalc();
      return;
    }
    if (tool.param('demoView', '') === '1') {
      var sentInvoice = null;
      for (var i = 0; i < DB.invoices.length; i++) {
        if (DB.invoices[i].status === 'sent') { sentInvoice = DB.invoices[i]; break; }
      }
      if (sentInvoice) openInvoiceModal(sentInvoice.id);
      return;
    }
    if (tool.param('demoCustomer', '') === '1') {
      var customCustomer = null;
      for (var j = 0; j < DB.customers.length; j++) {
        if (!DB.customers[j].useDefaultPricing) { customCustomer = DB.customers[j]; break; }
      }
      openCustomerModal(customCustomer ? customCustomer.id : (DB.customers[0] ? DB.customers[0].id : null));
    }
  }

  /* ── Boot ── */
  tool.onReady(function (initialValue) {
    DB = normalizeValue(initialValue);
    _lastStagedJson = JSON.stringify(DB);

    wireEvents();
    seedFromParams();

    var currencySelects = [el('rbi-st-currency'), el('rbi-inv-currency')];
    currencySelects.forEach(function (select) {
      if (!select) return;
      select.innerHTML = CURRENCIES.map(function (c) {
        return '<option value="' + c + '">' + c + '</option>';
      }).join('');
    });
    el('rbi-st-terms').innerHTML = PAYMENT_TERMS.map(function (t) {
      return '<option value="' + t + '">' + t + '</option>';
    }).join('');

    refreshUser();

    var qaTab = tool.param('tab', '');
    if (qaTab) switchTab(qaTab);

    /* QA hook for screenshots: ?demoModal=160000 opens the new-invoice form pre-filled. */
    applyDemoHooks();

    tool.declareParams([
      { name: 'customerName', label: 'First Customer Name', type: 'text', default: '', hint: 'Seeds the first customer in the Customers tab.', severity: 'optional' },
      { name: 'customerEmail', label: 'First Customer Email', type: 'text', default: '', hint: 'Seeds the first customer\'s email - where their invoices are emailed.', severity: 'optional' },
      { name: 'defaultCurrency', label: 'Default Currency', type: 'select', default: 'CAD', hint: 'Currency for new invoices (CAD, USD, EUR, GBP, TRY).', severity: 'optional' },
      { name: 'defaultTaxRate', label: 'Default Tax Rate %', type: 'number', default: '0', hint: 'Tax rate pre-filled on new invoices (e.g. 13 for HST).', severity: 'optional' },
      { name: 'invoicePrefix', label: 'Invoice Prefix', type: 'text', default: 'INV', hint: 'Prefix for invoice numbers, e.g. INV.', severity: 'optional' },
      { name: 'paymentTerms', label: 'Payment Terms', type: 'select', default: 'Net 15', hint: 'Shown on invoices: Due on receipt, Net 7, Net 15, Net 30.', severity: 'optional' },
      { name: 'companyProfileId', label: 'Company Profile ID', type: 'text', default: '', hint: 'Optional: link this record to a CompanyProfile object by ID on first load.', severity: 'optional' },
      { name: 'companyProfileType', label: 'Company Profile Object Type', type: 'text', default: 'company-profile-uniconbaseapps', hint: 'CMS object type that stores company profiles.', severity: 'optional' },
      { name: 'companyProfileScope', label: 'Company Profile Scope', type: 'text', default: 'shared', hint: 'Scope used in allowedObjectTypes: shared (default) or instance.', severity: 'optional' },
      { name: 'allowObjectCRUD', label: 'Allow Object Access', type: 'toggle', default: 'yes', hint: 'Must be yes in the field settings so the tool can read the linked CompanyProfile object.', severity: 'goodToHave' }
    ]);

    tool.onValueChange(function (newValue) {
      if (newValue === null || newValue === undefined) return;
      var incomingJson = JSON.stringify(newValue);
      if (incomingJson === _lastStagedJson) return;
      var previousProfileId = DB ? DB.company.profileId : '';
      DB = normalizeValue(newValue);
      _lastStagedJson = incomingJson;
      if (DB.company.profileId !== previousProfileId) {
        _companyProfileObject = null;
        _companyProfileData = null;
        _companyProfileFieldKey = '';
        _companyProfileAsString = false;
        _companyProfileDirty = false;
        _companyProfileSavedAt = '';
        _companyProfileSaveError = '';
        _companyProfileRetryCount = 0;
        _companyProfileLoadError = '';
        _profilesLoadError = '';
        if (DB.company.profileId) syncLinkedCompanyProfile(true);
      }
      renderAll();
      tool.notify('Reloaded - the value changed elsewhere.', 'info');
    });
    tool.onReadonlyChange(function (readOnly) {
      _readOnly = !!readOnly;
      applyPermissions();
    });
    tool.onUserChange(function (user) {
      if (user) { _user = user; _noIdentity = false; }
      applyPermissions();
    });

    applyProfileParam();
    loadCompanyProfiles(function () {
      if (DB.company.profileId) syncLinkedCompanyProfile(true);
    });

    renderAll();
  });
})();
