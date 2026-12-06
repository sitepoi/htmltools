/* RevenueBasedInvoiceBuilder
   Invoices for a software product priced on the customer's MONTHLY TICKET REVENUE,
   plus standard itemized invoices for other work. The billing mode saved on each
   invoice decides which editor features and document sections apply. Revenue
   invoices use the waterfall (each rate applies only to the revenue inside its
   bracket) from the attached pricing agreement. One tool instance = one customer
   account. Everything is stored in tool.setValue() - no requestObjects. */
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

  var CURRENCIES = ['CAD', 'USD', 'EUR', 'GBP', 'AUD', 'TRY'];
  var PAYMENT_TERMS = ['Prepaid', 'Due on receipt', 'Net 7', 'Net 15', 'Net 30', 'Net 45', 'Net 60', 'Other'];
  var INVOICE_DELIVERY_OPTIONS = ['Email', 'Portal', 'Mail', 'EDI', 'Other'];

  /* ── Billing modes and feature map ─────────────────────────────────────
     A mode is a small declarative bundle. The invoice editor, data
     normalization and document builders ask this map which features belong
     to the current mode instead of scattering `if (revenue)` checks through
     the UI. New modes only need an entry here plus their calculation and
     editor branches. */
  var INVOICE_BILLING_MODES = [
    {
      id: 'revenue',
      label: 'Revenue-based',
      shortLabel: 'Revenue',
      description: 'Monthly customer revenue drives a pricing waterfall, with optional support and extra charges.',
      defaultSettingsHint: 'The existing waterfall invoice.'
    },
    {
      id: 'standard',
      label: 'Standard invoice',
      shortLabel: 'Standard',
      description: 'Itemized invoice with description, quantity, unit price and amount.',
      defaultSettingsHint: 'Regular invoice for fixed products and services.'
    }
  ];
  /* feature -> modes that display/use it. This is the map that keeps the
     editor extensible: add a feature here and mark its container with
     data-invoice-feature="<feature>" in the HTML. */
  var INVOICE_MODE_FEATURES = {
    revenueBilling: { label: 'Revenue & waterfall', modes: ['revenue'] },
    waterfall: { label: 'Waterfall breakdown', modes: ['revenue'] },
    billingPeriod: { label: 'Billing month', modes: ['revenue'] },
    lineItems: { label: 'Invoice lines', modes: ['revenue', 'standard'] },
    quantityColumns: { label: 'Quantity and unit price', modes: ['standard'] }
  };
  function normalizeBillingMode(value) {
    return value === 'standard' ? 'standard' : 'revenue';
  }
  function billingModeConfig(mode) {
    var normalized = normalizeBillingMode(mode);
    for (var i = 0; i < INVOICE_BILLING_MODES.length; i++) {
      if (INVOICE_BILLING_MODES[i].id === normalized) return INVOICE_BILLING_MODES[i];
    }
    return INVOICE_BILLING_MODES[0];
  }
  function invoiceModeSupports(mode, feature) {
    var config = INVOICE_MODE_FEATURES[feature];
    return !!config && config.modes.indexOf(normalizeBillingMode(mode)) !== -1;
  }
  function invoiceBillingMode(inv) {
    return normalizeBillingMode(inv && inv.billingMode);
  }
  function invoiceModeLabel(inv, short) {
    var config = billingModeConfig(invoiceBillingMode(inv));
    return short ? config.shortLabel : config.label;
  }
  function invoicePeriodLabel(inv) {
    return invoiceBillingMode(inv) === 'standard' ? 'itemized invoice' : monthLabel(inv.month);
  }

  /* Address choices. Values match the profile fields (province code, country
     name) so reading and writing the same record never changes its shape. */
  var COUNTRY_OPTIONS = [
    { value: 'Canada', label: 'Canada' },
    { value: 'United States', label: 'United States' },
    { value: 'United Kingdom', label: 'United Kingdom' },
    { value: 'Australia', label: 'Australia' },
    { value: 'New Zealand', label: 'New Zealand' },
    { value: 'Ireland', label: 'Ireland' },
    { value: 'France', label: 'France' },
    { value: 'Germany', label: 'Germany' },
    { value: 'Netherlands', label: 'Netherlands' },
    { value: 'India', label: 'India' },
    { value: 'Pakistan', label: 'Pakistan' },
    { value: 'Türkiye', label: 'Türkiye' },
    { value: 'United Arab Emirates', label: 'United Arab Emirates' },
    { value: 'Saudi Arabia', label: 'Saudi Arabia' },
    { value: 'Other', label: 'Other' }
  ];
  var CANADIAN_PROVINCE_OPTIONS = [
    { value: 'AB', label: 'Alberta' },
    { value: 'BC', label: 'British Columbia' },
    { value: 'MB', label: 'Manitoba' },
    { value: 'NB', label: 'New Brunswick' },
    { value: 'NL', label: 'Newfoundland and Labrador' },
    { value: 'NS', label: 'Nova Scotia' },
    { value: 'NT', label: 'Northwest Territories' },
    { value: 'NU', label: 'Nunavut' },
    { value: 'ON', label: 'Ontario' },
    { value: 'PE', label: 'Prince Edward Island' },
    { value: 'QC', label: 'Quebec' },
    { value: 'SK', label: 'Saskatchewan' },
    { value: 'YT', label: 'Yukon' }
  ];
  /* CRA place-of-supply treatment for a SaaS/software supply. The customer's
     province decides GST versus HST; the seller province does not. Nova
     Scotia is 14% HST; NB, NL and PE are 15%; Ontario is 13%. Quebec is
     shown as the two components that are actually charged. */
  var CANADIAN_TAX_RULES = {
    AB: { provinceName: 'Alberta', label: 'GST 5%', components: [{ code: 'GST', label: 'GST', rate: 5 }] },
    BC: { provinceName: 'British Columbia', label: 'GST 5%', components: [{ code: 'GST', label: 'GST', rate: 5 }] },
    MB: { provinceName: 'Manitoba', label: 'GST 5%', components: [{ code: 'GST', label: 'GST', rate: 5 }] },
    NB: { provinceName: 'New Brunswick', label: 'HST 15%', components: [{ code: 'HST', label: 'HST', rate: 15 }] },
    NL: { provinceName: 'Newfoundland and Labrador', label: 'HST 15%', components: [{ code: 'HST', label: 'HST', rate: 15 }] },
    NS: { provinceName: 'Nova Scotia', label: 'HST 14%', components: [{ code: 'HST', label: 'HST', rate: 14 }] },
    NT: { provinceName: 'Northwest Territories', label: 'GST 5%', components: [{ code: 'GST', label: 'GST', rate: 5 }] },
    NU: { provinceName: 'Nunavut', label: 'GST 5%', components: [{ code: 'GST', label: 'GST', rate: 5 }] },
    ON: { provinceName: 'Ontario', label: 'HST 13%', components: [{ code: 'HST', label: 'HST', rate: 13 }] },
    PE: { provinceName: 'Prince Edward Island', label: 'HST 15%', components: [{ code: 'HST', label: 'HST', rate: 15 }] },
    QC: { provinceName: 'Quebec', label: 'GST 5% + QST 9.975%', components: [{ code: 'GST', label: 'GST', rate: 5 }, { code: 'QST', label: 'QST', rate: 9.975 }] },
    SK: { provinceName: 'Saskatchewan', label: 'GST 5%', components: [{ code: 'GST', label: 'GST', rate: 5 }] },
    YT: { provinceName: 'Yukon', label: 'GST 5%', components: [{ code: 'GST', label: 'GST', rate: 5 }] }
  };
  /* Keep this list identical to CustomerProfile's DEFAULT_STATUS_OPTIONS.
     CustomerProfile also accepts a statusOptions parameter; this tool reads
     the same parameter so both applications show one status vocabulary. */
  var DEFAULT_CUSTOMER_STATUS_OPTIONS = ['Lead', 'Prospect', 'Active', 'Dormant', 'Inactive', 'Blocked'];
  var INVOICE_ACTIVITY_LOG_LIMIT = 300;
  var INVOICE_ACTIVITY_LABELS = {
    'email.sent': 'Email sent',
    'email.failed': 'Email failed'
  };
  var INVOICE_LOGO_ROLES = [
    { id: 'company', label: 'Company logo' },
    { id: 'product', label: 'Product logo' },
    { id: 'additional', label: 'Additional image' }
  ];
  var INVOICE_LOGO_PLACEMENTS = [
    { id: 'header-left', label: 'Header - left' },
    { id: 'header-right', label: 'Header - right' },
    { id: 'footer-left', label: 'Footer - left' },
    { id: 'footer-right', label: 'Footer - right' }
  ];
  var INVOICE_FONT_OPTIONS = [
    { id: 'inter', label: 'Inter / Segoe UI (modern)', stack: 'Inter,"Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif' },
    { id: 'segoe', label: 'Segoe UI (clean)', stack: '"Segoe UI",Inter,system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif' },
    { id: 'arial', label: 'Arial / Helvetica (classic)', stack: 'Arial,Helvetica,sans-serif' },
    { id: 'georgia', label: 'Georgia (editorial serif)', stack: 'Georgia,"Times New Roman",serif' }
  ];
  var INVOICE_SIZE_OPTIONS = [
    { value: 13.5, label: 'Standard - 13.5 px' },
    { value: 14.5, label: 'Comfortable - 14.5 px' },
    { value: 15.5, label: 'Large - 15.5 px' },
    { value: 16.5, label: 'Extra large - 16.5 px' }
  ];
  var INVOICE_ACCENT_PRESETS = [
    { value: '#4f46e5', label: 'Indigo' },
    { value: '#2563eb', label: 'Ocean blue' },
    { value: '#0f766e', label: 'Teal' },
    { value: '#047857', label: 'Emerald' },
    { value: '#9f1239', label: 'Burgundy' },
    { value: '#334155', label: 'Slate' }
  ];
  var INVOICE_DESIGN_DEFAULT = {
    fontFamily: 'inter',
    fontSize: 13.5,
    accentColor: '#4f46e5',
    colorSoftness: 18,
    zebraRows: true,
    showSectionRules: true
  };
  /* Payment methods are owned by the linked CompanyProfile. This tool only
     stores which methods should print on its invoices, plus a snapshot of the
     payable details on each sent invoice. */
  var COMPANY_PAYMENT_METHOD_TYPES = [
    { id: 'bank-transfer', label: 'Bank transfer' },
    { id: 'interac-e-transfer', label: 'Interac e-Transfer' },
    { id: 'credit-card-link', label: 'Credit card link' },
    { id: 'cheque', label: 'Cheque' },
    { id: 'cash', label: 'Cash' },
    { id: 'other', label: 'Other' }
  ];
  var COMPANY_PAYMENT_METHOD_BANK_REGIONS = [
    { id: 'canada', label: 'Canada' },
    { id: 'united-states', label: 'United States' },
    { id: 'europe', label: 'Europe' },
    { id: 'united-kingdom', label: 'United Kingdom' },
    { id: 'australia', label: 'Australia' },
    { id: 'other', label: 'Other' }
  ];
  var COMPANY_PAYMENT_METHOD_FIELDS = [
    'payeeName', 'bankName', 'bankRegion', 'accountHolder', 'accountNumber',
    'transitNumber', 'institutionNumber', 'designationNumber', 'routingNumber',
    'iban', 'swift', 'sortCode', 'bsb', 'branchAddress', 'interacEmail',

    'interacPhone', 'paymentUrl', 'chequePayableTo', 'instructions', 'notes'
  ];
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
  var _loadedRawInvoiceCount = 0;
  var _loadedValueSource = 'onReady';
  var _emptyInvoiceSaveApproved = false;
  var _warnedEmptyInvoiceSave = false;
  var _editInvoiceId = null;
  var _armDeleteId = null;
  var _armDeleteTimer = null;
  var _emailInvoiceId = null;
  var _emailRecipients = [];
  var _emailSending = false;
  var _selectedInvoiceIds = {};
  var _filteredInvoiceIds = [];
  var _pageInvoiceIds = [];
  var _renumberOldArmed = false;
  var _bulkEmailInvoices = [];
  var _bulkEmailRecipientsById = {};
  var _bulkEmailSending = false;
  var _bulkPdfBusy = false;
  var _editCustomerId = null;
  var _customerPricingDraft = null;
  var _customerAdditionalEmails = [];
  var _formLines = [];
  var _companyProfiles = [];
  var _customerObjects = [];
  var _customersLoading = false;
  var _customersLoaded = false;
  var _customersLoadedAt = 0;
  var _lastExternalSyncAt = 0;
  var _customerLoadQueue = [];
  var _customerAccessError = '';
  var _customerLoadError = '';
  var _customerSaving = false;
  var _customerProfileShapeDetected = false;
  var _customerStatusFieldInUse = false;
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
  function errorText(value) {
    if (!value) return '';
    if (typeof value === 'string') return value;
    if (value.message) return String(value.message);
    try { return JSON.stringify(value); } catch (err) { return String(value); }
  }
  function hexToRgb(hex) {
    var clean = strOf(hex).replace('#', '').trim();
    if (/^[0-9a-f]{3}$/i.test(clean)) {
      clean = clean.split('').map(function (part) { return part + part; }).join('');
    }
    if (!/^[0-9a-f]{6}$/i.test(clean)) return null;
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16)
    };
  }
  function rgbToHex(rgb) {
    return '#' + [rgb.r, rgb.g, rgb.b].map(function (value) {
      return Math.max(0, Math.min(255, Math.round(value))).toString(16).padStart(2, '0');
    }).join('');
  }
  function mixHexColors(baseHex, targetHex, weight) {
    var base = hexToRgb(baseHex);
    var target = hexToRgb(targetHex);
    if (!base || !target) return baseHex;
    var ratio = clampNum(weight, 0, 1);
    return rgbToHex({
      r: base.r + (target.r - base.r) * ratio,
      g: base.g + (target.g - base.g) * ratio,
      b: base.b + (target.b - base.b) * ratio
    });
  }
  function hexToRgba(hex, alpha) {
    var rgb = hexToRgb(hex);
    if (!rgb) return 'rgba(79,70,229,' + alpha + ')';
    return 'rgba(' + rgb.r + ',' + rgb.g + ',' + rgb.b + ',' + alpha + ')';
  }
  function invoiceAccentStrong(hex) {
    var rgb = hexToRgb(hex);
    if (!rgb) return '#4338ca';
    var luminance = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
    return luminance > 0.58 ? mixHexColors(hex, '#0f172a', 0.42) : rgbToHex(rgb);
  }
  function invoiceFontStack(fontFamilyId) {
    for (var i = 0; i < INVOICE_FONT_OPTIONS.length; i++) {
      if (INVOICE_FONT_OPTIONS[i].id === fontFamilyId) return INVOICE_FONT_OPTIONS[i].stack;
    }
    return INVOICE_FONT_OPTIONS[0].stack;
  }
  function invoiceDesignTokens(design) {
    var colorSoftness = clampNum(numOf(design.colorSoftness), 0, 100);
    /* 0% keeps the chosen accent; 100% mixes it 55% toward white. Only the
       fill accent is softened; the text tone stays based on the chosen color
       so headings and amounts stay readable. */
    var accent = colorSoftness > 0
      ? mixHexColors(design.accentColor, '#ffffff', colorSoftness * 0.0055)
      : design.accentColor;
    /* Keep the text tone based on the chosen accent so headings, amount due
       and totals stay readable; only the fill accent is softened. */
    var accentStrong = invoiceAccentStrong(design.accentColor);
    return {
      accent: accent,
      strong: accentStrong,
      soft: hexToRgba(accentStrong, 0.08),
      line: hexToRgba(accentStrong, 0.22),
      fontStack: invoiceFontStack(design.fontFamily)
    };
  }
  function normalizeInvoiceDesign(raw) {
    var source = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    var fontFamily = strOf(source.fontFamily);
    if (!INVOICE_FONT_OPTIONS.some(function (option) { return option.id === fontFamily; })) {
      fontFamily = INVOICE_DESIGN_DEFAULT.fontFamily;
    }
    var fontSize = numOf(source.fontSize);
    if (!INVOICE_SIZE_OPTIONS.some(function (option) { return option.value === fontSize; })) {
      fontSize = INVOICE_DESIGN_DEFAULT.fontSize;
    }
    var accentColor = strOf(source.accentColor).trim();
    if (!/^#[0-9a-f]{6}$/i.test(accentColor)) accentColor = INVOICE_DESIGN_DEFAULT.accentColor;
    var colorSoftness = source.colorSoftness === undefined || source.colorSoftness === null || source.colorSoftness === ''
      ? INVOICE_DESIGN_DEFAULT.colorSoftness
      : clampNum(numOf(source.colorSoftness), 0, 100);
    return {
      fontFamily: fontFamily,
      fontSize: fontSize,
      accentColor: accentColor.toLowerCase(),
      colorSoftness: colorSoftness,
      zebraRows: source.zebraRows !== false,
      showSectionRules: source.showSectionRules !== false
    };
  }
  function isObjectConflictError(value) {
    return /conflict|modified elsewhere|version unknown|reload it/i.test(strOf(value));
  }
  function numOf(v) {
    var n = parseFloat(v);
    return isFinite(n) ? n : 0;
  }
  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }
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
  function iconUse(name) {
    return '<svg class="rbi-ico"><use href="#rbi-i-' + name + '"></use></svg>';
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
  function fmtActivityTime(iso) {
    var activityDate = new Date(iso);
    if (isNaN(activityDate.getTime())) return strOf(iso) || '-';
    return activityDate.toLocaleString('en-CA', {
      year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit'
    });
  }
  function paymentTermsDays(terms) {
    var text = strOf(terms);
    if (/receipt|prepaid/i.test(text)) return 0;
    var match = text.match(/\d+/);
    return match ? parseInt(match[0], 10) : 15;
  }
  function addDaysToIsoDate(iso, days) {
    var parts = strOf(iso).slice(0, 10).split('-');
    if (parts.length !== 3) return '';
    var date = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10) + days);
    return date.getFullYear() + '-' +
      String(date.getMonth() + 1).padStart(2, '0') + '-' +
      String(date.getDate()).padStart(2, '0');
  }
  function dueDateForInvoice(inv) {
    var savedDueDate = strOf(inv && inv.dueDate).slice(0, 10);
    if (savedDueDate) return savedDueDate;
    var issuedDate = strOf(inv && inv.issuedAt).slice(0, 10) || todayIso();
    return addDaysToIsoDate(issuedDate, paymentTermsDays(DB.settings.paymentTerms));
  }
  function defaultInvoiceDueDate() {
    return addDaysToIsoDate(todayIso(), paymentTermsDays(DB.settings.paymentTerms));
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
    var quantity = numOf(line.quantity);
    var unitPrice = numOf(line.unitPrice);
    var storedAmount = line.amount === undefined || line.amount === null || line.amount === '' ? null : numOf(line.amount);
    var amount = storedAmount === null && quantity > 0 ? round2(quantity * unitPrice) : round2(storedAmount === null ? 0 : storedAmount);
    return {
      id: strOf(line.id) || uid('ln'),
      description: strOf(line.description),
      quantity: quantity > 0 ? quantity : (amount > 0 && unitPrice > 0 ? round2(amount / unitPrice) : 1),
      unitPrice: round2(unitPrice),
      amount: amount
    };
  }
  function lineItemAmount(line, mode) {
    if (!line) return 0;
    if (normalizeBillingMode(mode) === 'standard') {
      var quantity = numOf(line.quantity) || 1;
      var unitPrice = numOf(line.unitPrice);
      return round2(quantity * unitPrice);
    }
    return round2(numOf(line.amount));
  }
  function lineItemsTotalForStandard(lineItems) {
    return (lineItems || []).reduce(function (sum, line) {
      return round2(sum + lineItemAmount(line, 'standard'));
    }, 0);
  }

  function normalizeSupportType(supportType) {
    if (!supportType || typeof supportType !== 'object') return null;
    return {
      id: strOf(supportType.id) || uid('sup'),
      name: strOf(supportType.name),
      fee: round2(numOf(supportType.fee))
    };
  }

  function normalizeCountryValue(value) {
    var text = strOf(value).trim();
    if (!text) return '';
    var lower = text.toLowerCase();
    var aliases = {
      ca: 'Canada', can: 'Canada', canada: 'Canada',
      us: 'United States', usa: 'United States', 'united states of america': 'United States',
      uk: 'United Kingdom', gb: 'United Kingdom', 'great britain': 'United Kingdom',
      turkiye: 'Türkiye', turkey: 'Türkiye'
    };
    if (aliases[lower]) return aliases[lower];
    for (var i = 0; i < COUNTRY_OPTIONS.length; i++) {
      if (COUNTRY_OPTIONS[i].value.toLowerCase() === lower || COUNTRY_OPTIONS[i].label.toLowerCase() === lower) {
        return COUNTRY_OPTIONS[i].value;
      }
    }
    return text;
  }
  function normalizeProvinceValue(value, countryValue) {
    var text = strOf(value).trim();
    if (!text) return '';
    var country = normalizeCountryValue(countryValue);
    if (country && country !== 'Canada') return text;
    var upper = text.toUpperCase();
    for (var i = 0; i < CANADIAN_PROVINCE_OPTIONS.length; i++) {
      var option = CANADIAN_PROVINCE_OPTIONS[i];
      if (upper === option.value || text.toLowerCase() === option.label.toLowerCase()) return option.value;
    }
    return text;
  }
  function renderCountrySelect(select, selectedValue) {
    if (!select) return;
    var selected = normalizeCountryValue(selectedValue);
    var options = COUNTRY_OPTIONS.slice();
    if (selected && !options.some(function (option) { return option.value === selected; })) {
      options.push({ value: selected, label: selected });
    }
    select.innerHTML = '<option value="">Select country…</option>' + options.map(function (option) {
      return '<option value="' + escHtml(option.value) + '">' + escHtml(option.label) + '</option>';
    }).join('');
    select.value = selected;
  }
  function renderProvinceSelect(select, selectedValue, countryValue) {
    if (!select) return;
    var country = normalizeCountryValue(countryValue);
    var selected = normalizeProvinceValue(selectedValue, country);
    var isCanada = !country || country === 'Canada';
    if (isCanada && selected && !CANADIAN_PROVINCE_OPTIONS.some(function (option) { return option.value === selected; })) {
      selected = '';
    }
    if (!isCanada && CANADIAN_PROVINCE_OPTIONS.some(function (option) { return option.value === selected; })) {
      selected = '';
    }
    var options = isCanada ? CANADIAN_PROVINCE_OPTIONS.slice() : [];
    if (selected && !options.some(function (option) { return option.value === selected; })) {
      options.push({ value: selected, label: selected });
    }
    select.innerHTML = '<option value="">' + (isCanada ? 'Select province / territory…' : 'Not applicable / other') + '</option>' + options.map(function (option) {
      return '<option value="' + escHtml(option.value) + '">' + escHtml(option.label) + '</option>';
    }).join('');
    select.value = selected;
  }
  function roundTaxRate(value) {
    return Math.round((numOf(value) + Number.EPSILON) * 1000) / 1000;
  }
  function taxTotalRate(components) {
    return roundTaxRate((components || []).reduce(function (sum, component) { return sum + clampNum(numOf(component.rate), 0, 100); }, 0));
  }
  function taxRuleForLocation(countryValue, provinceValue) {
    var country = normalizeCountryValue(countryValue);
    var province = normalizeProvinceValue(provinceValue, country);
    if (country && country !== 'Canada') {
      return {
        country: country, province: province, provinceName: '', label: 'Export (0%)', totalRate: 0, components: [],
        note: 'Customer is outside Canada - export treatment, 0% tax.'
      };
    }
    var rule = CANADIAN_TAX_RULES[province];
    if (!rule) {
      return {
        country: country, province: province, provinceName: '', label: 'GST/HST not set', totalRate: 0, components: [],
        note: 'Choose the customer province to apply GST/HST.'
      };
    }
    var components = rule.components.map(function (component) {
      return { code: component.code, label: component.label, rate: component.rate };
    });
    return {
      country: 'Canada', province: province, provinceName: rule.provinceName,
      label: rule.label, totalRate: taxTotalRate(components), components: components,
      note: rule.provinceName + ' - ' + rule.label
    };
  }
  function taxComponentsWithAmounts(components, subtotal) {
    return (Array.isArray(components) ? components : []).map(function (component) {
      var rate = clampNum(numOf(component && component.rate), 0, 100);
      return {
        code: strOf(component && component.code) || 'TAX',
        label: strOf(component && component.label) || 'Tax',
        rate: rate,
        amount: round2(numOf(subtotal) * rate / 100)
      };
    }).filter(function (component) { return component.rate > 0; });
  }
  function normalizeTaxComponents(rawComponents, fallbackRate, fallbackAmount, subtotal) {
    var components = [];
    if (Array.isArray(rawComponents)) {
      rawComponents.forEach(function (component) {
        var rate = clampNum(numOf(component && component.rate), 0, 100);
        if (!rate) return;
        var amount = round2(numOf(component && component.amount));
        components.push({
          code: strOf(component && component.code) || 'TAX',
          label: strOf(component && component.label) || 'Tax',
          rate: rate,
          amount: amount > 0 ? amount : round2(numOf(subtotal) * rate / 100)
        });
      });
    }
    if (!components.length && fallbackAmount > 0) {
      components.push({ code: 'TAX', label: 'Tax', rate: clampNum(numOf(fallbackRate), 0, 100), amount: round2(fallbackAmount) });
    }
    return components;
  }
  function taxComponentsForForm(countryValue, provinceValue, manualRate) {
    var rule = taxRuleForLocation(countryValue, provinceValue);
    var rate = clampNum(numOf(manualRate), 0, 100);
    if (rule.components.length && Math.abs(rule.totalRate - rate) < 0.005) {
      return rule.components.map(function (component) {
        return { code: component.code, label: component.label, rate: component.rate };
      });
    }
    return rate > 0 ? [{ code: 'TAX', label: 'Tax', rate: rate }] : [];
  }
  function taxRuleHintText(countryValue, provinceValue, manualRate) {
    var rule = taxRuleForLocation(countryValue, provinceValue);
    var rate = clampNum(numOf(manualRate), 0, 100);
    if (!rule.components.length) {
      if (rate > 0) return rule.note + ' Using the fallback rate of ' + rate + '%.';
      return rule.note;
    }
    if (Math.abs(rule.totalRate - rate) < 0.005) return rule.note;
    if (rate === 0) return rule.provinceName + ' - tax manually set to 0%';
    return rule.provinceName + ' - manual tax ' + rate + '%';
  }
  function taxRowsHtml(components, currency) {
    return (components || []).filter(function (component) { return component.amount > 0; }).map(function (component) {
      return '<div class="rbi-breakdown-row"><span class="rbi-bd-label">' +
        escHtml(component.label) + ' (' + component.rate + '%)</span><span class="rbi-bd-amount"></span>' +
        '<span class="rbi-bd-applied">' + fmtMoney(component.amount, currency) + '</span></div>';
    }).join('');
  }
  function taxNoteText(components, currency) {
    if (!components || !components.length) return 'No tax applied on this invoice.';
    return components.map(function (component) {
      return component.label + ' (' + component.rate + '%) = ' + fmtMoney(component.amount, currency);
    }).join(' · ');
  }

  /* Pure totals: tax applies to subscription fee + support fee + extra lines. */
  function computeInvoiceTotals(subscriptionFee, extraTotal, taxRate, taxComponents) {
    var subtotal = round2(numOf(subscriptionFee) + numOf(extraTotal));
    var components;
    if (Array.isArray(taxComponents)) {
      components = taxComponentsWithAmounts(taxComponents, subtotal);
    } else {
      var numericRate = clampNum(numOf(taxRate), 0, 100);
      components = numericRate > 0
        ? [{ code: 'TAX', label: 'Tax', rate: numericRate, amount: round2(subtotal * numericRate / 100) }]
        : [];
    }
    var taxAmount = round2(components.reduce(function (sum, component) { return sum + component.amount; }, 0));
    return {
      subtotal: subtotal,
      taxAmount: taxAmount,
      total: round2(subtotal + taxAmount),
      taxRate: taxTotalRate(components),
      taxComponents: components
    };
  }

  function normalizeActivityDetails(details) {
    if (!isPlainObject(details)) return {};
    var normalizedDetails = {};
    Object.keys(details).forEach(function (key) {
      var value = details[key];
      if (value === null || value === undefined) return;
      if (typeof value === 'string') {
        var trimmedValue = value.trim();
        if (trimmedValue) normalizedDetails[key] = trimmedValue.slice(0, 500);
      } else if (typeof value === 'number' || typeof value === 'boolean') {
        normalizedDetails[key] = value;
      } else if (Array.isArray(value)) {
        normalizedDetails[key] = value.slice(0, 20).map(function (item) { return strOf(item).slice(0, 200); });
      } else {
        normalizedDetails[key] = strOf(value).slice(0, 500);
      }
    });
    return normalizedDetails;
  }
  function normalizeInvoiceActivityEvent(activityEvent, index) {
    if (!isPlainObject(activityEvent)) return null;
    var eventType = strOf(activityEvent.eventType).trim().slice(0, 80);
    var occurredAt = strOf(activityEvent.occurredAt).trim();
    if (!eventType || !occurredAt) return null;
    var actorRoles = Array.isArray(activityEvent.actorRoles) ? activityEvent.actorRoles : [];
    return {
      id: strOf(activityEvent.id) || 'event_' + index,
      eventType: eventType,
      occurredAt: occurredAt,
      actorId: strOf(activityEvent.actorId).slice(0, 120),
      actorName: strOf(activityEvent.actorName).slice(0, 120),
      actorEmail: strOf(activityEvent.actorEmail).slice(0, 200),
      actorRoles: actorRoles.map(function (role) { return strOf(role).slice(0, 40); }).filter(function (role) { return !!role; }).slice(0, 10),
      summary: strOf(activityEvent.summary).slice(0, 300),
      details: normalizeActivityDetails(activityEvent.details)
    };
  }
  function normalizeInvoiceActivityLog(rawLog) {
    if (!Array.isArray(rawLog)) return [];
    return rawLog.map(normalizeInvoiceActivityEvent)
      .filter(function (activityEvent) { return !!activityEvent; })
      .slice(-INVOICE_ACTIVITY_LOG_LIMIT);
  }
  function currentActivityActor() {
    var user = _user || {};
    var firstName = strOf(user.firstName).trim();
    var lastName = strOf(user.lastName).trim();
    var actorName = strOf(user.name).trim() || strOf(user.displayName).trim() ||
      [firstName, lastName].filter(function (namePart) { return !!namePart; }).join(' ').trim() ||
      strOf(user.email).trim() || 'Unknown user';
    return {
      id: strOf(user.id) || strOf(user.uid),
      name: actorName.slice(0, 120),
      email: strOf(user.email).slice(0, 200),
      roles: effectiveRoles().slice(0, 10)
    };
  }
  function appendInvoiceActivityEvent(inv, eventType, summary, details) {
    if (!inv || !canWrite()) return null;
    var occurredAt = new Date().toISOString();
    var actor = currentActivityActor();
    var activityEvent = {
      id: uid('evt'),
      eventType: strOf(eventType).slice(0, 80),
      occurredAt: occurredAt,
      actorId: actor.id,
      actorName: actor.name,
      actorEmail: actor.email,
      actorRoles: actor.roles,
      summary: strOf(summary).slice(0, 300),
      details: normalizeActivityDetails(details)
    };
    if (!activityEvent.eventType) return null;
    if (!Array.isArray(inv.activityLog)) inv.activityLog = [];
    inv.activityLog.push(activityEvent);
    if (inv.activityLog.length > INVOICE_ACTIVITY_LOG_LIMIT) {
      inv.activityLog = inv.activityLog.slice(-INVOICE_ACTIVITY_LOG_LIMIT);
    }
    inv.updatedAt = occurredAt;
    return activityEvent;
  }
  function appendInvoiceEmailActivity(inv, emailResult) {
    var emailSent = !!(emailResult && emailResult.sent);
    var recipient = strOf(emailResult && emailResult.recipient).trim();
    var summary = emailSent
      ? 'Invoice emailed to ' + recipient
      : 'Email to ' + (recipient || 'the recipient') + ' failed';
    return appendInvoiceActivityEvent(inv, emailSent ? 'email.sent' : 'email.failed', summary, {
      recipient: recipient,
      subject: emailResult && emailResult.subject,
      attachmentName: emailResult && emailResult.attachmentName,
      sendMode: emailResult && emailResult.sendMode,
      providerMessageId: emailResult && emailResult.providerMessageId,
      error: emailResult && emailResult.error
    });
  }
  function invoiceActivityEventLabel(eventType) {
    if (INVOICE_ACTIVITY_LABELS[eventType]) return INVOICE_ACTIVITY_LABELS[eventType];
    var readableType = strOf(eventType).replace(/[._-]+/g, ' ').trim();
    return readableType ? readableType.charAt(0).toUpperCase() + readableType.slice(1) : 'Activity';
  }
  function normalizeInvoice(inv) {
    if (!inv || typeof inv !== 'object') return null;
    var billingMode = normalizeBillingMode(inv.billingMode);
    var isStandardMode = billingMode === 'standard';
    var lineItems = (Array.isArray(inv.lineItems) ? inv.lineItems : []).map(normalizeLineItem).filter(function (l) { return l !== null; });
    lineItems.forEach(function (line) {
      if (isStandardMode) line.amount = lineItemAmount(line, billingMode);
    });
    var lineItemsTotal = lineItems.reduce(function (sum, line) { return round2(sum + lineItemAmount(line, billingMode)); }, 0);
    var supportTypeFee = isStandardMode ? 0 : round2(numOf(inv.supportTypeFee));
    var extraTotal = isStandardMode
      ? lineItemsTotal
      : (inv.extraTotal === undefined || inv.extraTotal === null ? round2(lineItemsTotal + supportTypeFee) : round2(numOf(inv.extraTotal)));
    var fee = isStandardMode ? 0 : round2(numOf(inv.fee));
    var subtotal = isStandardMode
      ? lineItemsTotal
      : (inv.subtotal === undefined || inv.subtotal === null ? round2(fee + extraTotal) : round2(numOf(inv.subtotal)));
    var storedTaxRate = clampNum(numOf(inv.taxRate), 0, 100);
    var storedTaxAmount = round2(numOf(inv.taxAmount));
    var invoiceCountry = normalizeCountryValue(inv.customerCountry);
    var invoiceProvince = normalizeProvinceValue(inv.customerProvince, invoiceCountry);
    var locationTaxRule = taxRuleForLocation(invoiceCountry, invoiceProvince);
    var storedTaxComponents = inv.taxComponents;
    var hasOnlyGenericTax = Array.isArray(storedTaxComponents) &&
      storedTaxComponents.length === 1 &&
      (strOf(storedTaxComponents[0] && storedTaxComponents[0].code).toUpperCase() === 'TAX' ||
        strOf(storedTaxComponents[0] && storedTaxComponents[0].label).toLowerCase() === 'tax');
    /* Older invoices stored a generic "Tax" row even when the customer
       province had a named tax. When the saved rate matches the provincial
       rule exactly, normalise the row to HST/GST/QST so a legal Ontario
       invoice shows "HST (13%)" rather than "Tax (13%)". */
    if ((!Array.isArray(storedTaxComponents) || !storedTaxComponents.length || hasOnlyGenericTax) &&
        storedTaxRate > 0 &&
        locationTaxRule.components.length &&
        Math.abs(locationTaxRule.totalRate - storedTaxRate) < 0.005) {
      storedTaxComponents = locationTaxRule.components.map(function (component) {
        return {
          code: component.code,
          label: component.label,
          rate: component.rate,
          amount: round2(storedTaxAmount * component.rate / locationTaxRule.totalRate)
        };
      });
      /* Keep the saved tax amount exact. For a one-component tax such as
         Ontario HST this reuses the stored amount; for a multi-component tax
         such as Quebec GST + QST, put any rounding cent on the last row. */
      var convertedTaxTotal = round2(storedTaxComponents.reduce(function (sum, component) {
        return sum + component.amount;
      }, 0));
      var convertedTaxDelta = round2(storedTaxAmount - convertedTaxTotal);
      if (convertedTaxDelta !== 0 && storedTaxComponents.length) {
        var lastComponent = storedTaxComponents[storedTaxComponents.length - 1];
        lastComponent.amount = round2(lastComponent.amount + convertedTaxDelta);
      }
    }
    var taxComponents = normalizeTaxComponents(storedTaxComponents, storedTaxRate, storedTaxAmount, subtotal);
    var taxRate = taxComponents.length ? taxTotalRate(taxComponents) : storedTaxRate;
    var taxAmount = taxComponents.length
      ? round2(taxComponents.reduce(function (sum, component) { return sum + component.amount; }, 0))
      : storedTaxAmount;
    var customerEmails = normalizeEmailAddresses([inv.customerEmails, inv.customerEmail]);
    var emailRecipients = normalizeEmailAddresses(inv.emailRecipients);
    return {
      id: strOf(inv.id) || uid('inv'),
      number: strOf(inv.number),
      billingMode: billingMode,
      month: isStandardMode ? '' : strOf(inv.month),
      revenue: isStandardMode ? 0 : round2(numOf(inv.revenue)),
      currency: validCurrency(inv.currency),
      applyMinimum: isStandardMode ? false : inv.applyMinimum !== false,
      negotiatedFee: isStandardMode ? null : (inv.negotiatedFee === null || inv.negotiatedFee === undefined || inv.negotiatedFee === '' ? null : round2(numOf(inv.negotiatedFee))),
      taxRate: taxRate,
      taxLabel: strOf(inv.taxLabel) || (taxComponents.length ? taxComponents.map(function (component) { return component.label; }).join(' + ') : ''),
      taxComponents: taxComponents,
      fee: fee,
      taxAmount: taxAmount,
      total: round2(numOf(inv.total)),
      subtotal: subtotal,
      extraTotal: extraTotal,
      lineItems: lineItems,
      supportTypeId: isStandardMode ? '' : strOf(inv.supportTypeId),
      supportTypeName: isStandardMode ? '' : strOf(inv.supportTypeName),
      supportTypeFee: supportTypeFee,
      breakdown: isStandardMode ? [] : (Array.isArray(inv.breakdown) ? inv.breakdown : []),
      pricingSnapshot: isStandardMode ? null : (inv.pricingSnapshot && typeof inv.pricingSnapshot === 'object' ? inv.pricingSnapshot : null),
      pricingSource: isStandardMode ? 'standard' : (inv.pricingSource === 'custom' ? 'custom' : 'default'),
      customerId: strOf(inv.customerId),
      customerName: strOf(inv.customerName),
      customerEmail: customerEmails[0] || strOf(inv.customerEmail),
      customerEmails: customerEmails,
      emailRecipients: emailRecipients,
      emailRecipientsUpdatedAt: strOf(inv.emailRecipientsUpdatedAt),
      activityLog: normalizeInvoiceActivityLog(inv.activityLog),
      customerAddress: strOf(inv.customerAddress),
      customerCountry: invoiceCountry,
      customerProvince: invoiceProvince,
      paymentMethods: normalizeInvoicePaymentMethods(inv.paymentMethods),
      paymentMethodsCaptured: inv.paymentMethodsCaptured === true,
      status: ['draft', 'sent', 'paid', 'void'].indexOf(inv.status) !== -1 ? inv.status : 'draft',
      issuedAt: strOf(inv.issuedAt),
      dueDate: strOf(inv.dueDate),
      sentAt: strOf(inv.sentAt),
      paidAt: strOf(inv.paidAt),
      notes: strOf(inv.notes),
      createdAt: strOf(inv.createdAt),
      updatedAt: strOf(inv.updatedAt)
    };
  }

  /* ── Customer record resolution ──
     Customers live in the CMS object type customers-uniconbaseapps. A record
     may keep its values in a flat data_categoriesBased bag or nested under a
     field id (the same shape the CompanyProfile uses), so every shape is
     resolved to one readable customer object. */
  function isPlainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }
  function firstText() {
    for (var i = 0; i < arguments.length; i++) {
      var value = arguments[i];
      if (typeof value === 'string' && value.trim()) return value.trim();
    }
    return '';
  }
  function splitEmailText(value) {
    return strOf(value).split(/[;,\n]+/).map(function (part) {
      return part.trim();
    }).filter(function (part) {
      return !!part;
    });
  }
  /* Saved invoice emails may be stored as a string, an array of strings or an
     array of {value,label} rows. Normalize every shape to a deduped list while
     keeping the first saved address first. */
  function normalizeEmailAddresses(raw) {
    var out = [];
    var seen = {};
    function add(value) {
      if (Array.isArray(value)) {
        value.forEach(add);
        return;
      }
      if (isPlainObject(value)) {
        add(value.value);
        add(value.email);
        add(value.address);
        return;
      }
      splitEmailText(strOf(value)).forEach(function (email) {
        var key = email.toLowerCase();
        if (!email || seen[key]) return;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
        seen[key] = true;
        out.push(email);
      });
    }
    add(raw);
    return out;
  }
  function customerEmailRowValue(row) {
    if (typeof row === 'string') return row.trim();
    if (!isPlainObject(row)) return '';
    return firstText(row.value, row.email, row.address);
  }
  function invoiceEmailLabelText(row) {
    return [row && row.label, row && row.type, row && row.role].filter(Boolean).join(' ');
  }
  function legacyInvoiceEmailRows(lists) {
    var rows = lists && Array.isArray(lists.emails) ? lists.emails : [];
    return rows.filter(function (row) {
      return isPlainObject(row) && /billing|invoice|accounts|\bap\b|finance/i.test(invoiceEmailLabelText(row));
    });
  }
  function customerListInvoiceEmails(lists) {
    var rows = lists && Array.isArray(lists.invoiceEmails) ? lists.invoiceEmails : legacyInvoiceEmailRows(lists);
    return rows.map(customerEmailRowValue).filter(function (value) {
      return !!value;
    });
  }
  function customerListEmails(lists) {
    var rows = lists && Array.isArray(lists.emails) ? lists.emails : [];
    return rows.map(customerEmailRowValue).filter(function (value) {
      return !!value;
    });
  }

  function customerMarkerCount(bag) {
    if (!isPlainObject(bag)) return 0;
    var markers = ['legalName', 'customerName', 'companyName', 'tradeName', 'core_legalName',
      'core_tradeName', 'fullName', 'email', 'billingEmail', 'phone', 'billingPhone', 'address',
      'billingAddress', 'billingAddressLine1', 'headquarters', 'taxNumber', 'core_taxNumber', 'salesTaxDefinitions'];
    var count = 0;
    for (var i = 0; i < markers.length; i++) {
      if (Object.prototype.hasOwnProperty.call(bag, markers[i])) count++;
    }
    return count;
  }
  function customerContainers(object) {
    var containers = [];
    if (isPlainObject(object && object.productData) && isPlainObject(object.productData.data_categoriesBased)) {
      containers.push(object.productData.data_categoriesBased);
    }
    if (isPlainObject(object && object.objectData) && isPlainObject(object.objectData.data_categoriesBased)) {
      containers.push(object.objectData.data_categoriesBased);
    }
    if (isPlainObject(object && object.data_categoriesBased)) containers.push(object.data_categoriesBased);
    if (isPlainObject(object && object.productData)) containers.push(object.productData);
    if (isPlainObject(object && object.objectData)) containers.push(object.objectData);
    return containers;
  }
  function asCustomerObject(value) {
    if (typeof value === 'string' && value.charAt(0) === '{') {
      try { return JSON.parse(value); } catch (err) { return null; }
    }
    return isPlainObject(value) ? value : null;
  }
  /* The CustomerProfile tool stores one record as { values, lists, research,
     customerType, ... }. Detect that shape before the generic field-bag scan so
     core_* fields and billing lists are read and written in the right place. */
  function isCustomerProfileRecord(value) {
    if (!isPlainObject(value) || !isPlainObject(value.values)) return false;
    return isPlainObject(value.lists) || value.customerType === 'company' ||
      value.customerType === 'person' || value.version !== undefined;
  }
  function findCustomerProfileRoot(object) {
    var containers = customerContainers(object);
    for (var i = 0; i < containers.length; i++) {
      var container = containers[i];
      if (!isPlainObject(container)) continue;
      if (isCustomerProfileRecord(container)) return { root: container, key: '', asString: false };
      var keys = Object.keys(container);
      for (var j = 0; j < keys.length; j++) {
        var raw = container[keys[j]];
        var parsed = asCustomerObject(raw);
        if (isCustomerProfileRecord(parsed)) {
          return { root: parsed, key: keys[j], asString: typeof raw === 'string' };
        }
      }
    }
    return null;
  }
  function findCustomerBag(object) {
    var containers = customerContainers(object);
    var best = null;
    for (var i = 0; i < containers.length; i++) {
      var container = containers[i];
      if (!isPlainObject(container)) continue;
      var flatMarkers = customerMarkerCount(container);
      if (flatMarkers >= 2 && (!best || flatMarkers > best.markers)) {
        best = { bag: container, key: '', markers: flatMarkers, asString: false };
      }
      var keys = Object.keys(container);
      for (var j = 0; j < keys.length; j++) {
        var value = container[keys[j]];
        if (isPlainObject(value)) {
          var markers = customerMarkerCount(value);
          if (markers >= 2 && (!best || markers > best.markers)) {
            best = { bag: value, key: keys[j], markers: markers, asString: false };
          }
        } else if (typeof value === 'string' && value.charAt(0) === '{') {
          try {
            var parsed = JSON.parse(value);
            var parsedMarkers = customerMarkerCount(parsed);
            if (parsedMarkers >= 2 && (!best || parsedMarkers > best.markers)) {
              best = { bag: parsed, key: keys[j], markers: parsedMarkers, asString: true };
            }
          } catch (err) { /* not a JSON field */ }
        }
      }
    }
    return best;
  }
  function customerListValue(lists, key) {
    var rows = lists && Array.isArray(lists[key]) ? lists[key] : [];
    for (var i = 0; i < rows.length; i++) {
      if (!isPlainObject(rows[i])) continue;
      var value = firstText(rows[i].value, rows[i].name, rows[i].email);
      if (value) return value;
    }
    return '';
  }
  function customerListContact(lists) {
    var rows = lists && Array.isArray(lists.contacts) ? lists.contacts : [];
    var chosen = null;
    for (var i = 0; i < rows.length; i++) {
      if (!isPlainObject(rows[i])) continue;
      var roleText = [rows[i].roleInPurchase, rows[i].department].join(' ');
      if (/billing|financ|accounts/i.test(roleText)) { chosen = rows[i]; break; }
      if (!chosen && (strOf(rows[i].name) || strOf(rows[i].email))) chosen = rows[i];
    }
    return chosen || {};
  }
  function customerListAddress(lists) {
    var rows = lists && Array.isArray(lists.addresses) ? lists.addresses : [];
    var chosen = null;
    for (var i = 0; i < rows.length; i++) {
      if (!isPlainObject(rows[i])) continue;
      if (/billing/i.test(strOf(rows[i].type) + ' ' + strOf(rows[i].label))) { chosen = rows[i]; break; }
      if (!chosen && (strOf(rows[i].line1) || strOf(rows[i].city))) chosen = rows[i];
    }
    return chosen || {};
  }
  function initialsOf(name) {
    var words = strOf(name).split(/\s+/).filter(function (word) { return !!word; });
    var initials = words.slice(0, 2).map(function (word) { return word.charAt(0).toUpperCase(); }).join('');
    return initials || 'C';
  }
  function resolveCustomerRecord(object) {
    if (!isPlainObject(object)) return null;
    var profileInfo = findCustomerProfileRoot(object);
    var profileRoot = profileInfo ? profileInfo.root : null;
    var lists = profileRoot && isPlainObject(profileRoot.lists) ? profileRoot.lists : {};
    var bagInfo = profileInfo ? null : findCustomerBag(object);
    var bag = profileInfo ? profileRoot.values : (bagInfo ? bagInfo.bag : {});
    var basic = isPlainObject(bag.basicInfo) ? bag.basicInfo : {};
    var billing = isPlainObject(bag.billingAddress) ? bag.billingAddress : {};
    var headquarters = isPlainObject(bag.headquarters) ? bag.headquarters : {};
    var contact = isPlainObject(bag.contact) ? bag.contact : {};
    var weblinks = isPlainObject(bag.weblinks) ? bag.weblinks : {};
    var listAddress = customerListAddress(lists);
    var listContact = customerListContact(lists);
    var listAddressLine = joinAddressParts([listAddress.line1, listAddress.line2]);
    var billingLine = joinAddressParts([bag.billingAddressLine1, bag.billingAddressLine2]);
    var address = {
      address: firstText(billingLine, bag.core_address, bag.addressLine1, bag.street,
        typeof bag.address === 'string' ? bag.address : '',
        billing.address, billing.street, billing.line1,
        headquarters.address, headquarters.street, headquarters.line1,
        listAddressLine),
      city: firstText(bag.billingCity, bag.core_city, bag.city, billing.city, headquarters.city, listAddress.city),
      state: firstText(bag.billingRegion, bag.core_state, bag.state, bag.province,
        billing.state, billing.province, headquarters.state, listAddress.region, listAddress.state),
      postal: firstText(bag.billingPostal, bag.core_postalCode, bag.postal, bag.postalCode, bag.zip,
        billing.postal, billing.postalCode, billing.zip, headquarters.postal, listAddress.postal),
      country: firstText(bag.billingCountry, bag.core_country, bag.country,
        billing.country, headquarters.country, listAddress.country)
    };
    var primaryTax = (Array.isArray(bag.salesTaxDefinitions) && bag.salesTaxDefinitions.length && isPlainObject(bag.salesTaxDefinitions[0]))
      ? bag.salesTaxDefinitions[0] : {};
    var legalName = firstText(basic.legalName, bag.core_legalName, bag.legalName, bag.customerName,
      bag.companyName, bag.fullName, bag.billingLegalName, profileInfo ? '' : bag.name);
    var tradeName = firstText(basic.tradeName, bag.core_tradeName, bag.tradeName);
    var billingName = firstText(bag.billingLegalName, legalName);
    var name = billingName || tradeName || strOf(object.name);
    var listEmails = customerListEmails(lists);
    var listInvoiceEmails = customerListInvoiceEmails(lists);
    var email = firstText(bag.billingEmail, bag.email, bag.primaryEmail, bag.core_email,
      bag.contactEmail, basic.email, billing.email, headquarters.email, weblinks.email,
      listContact.email, listEmails[0]);
    var emails = normalizeEmailAddresses([
      email,
      bag.invoiceEmails,
      bag.billingEmails,
      bag.emails,
      basic.emails,
      billing.emails,
      headquarters.emails,
      listInvoiceEmails
    ]);
    if (!email && emails.length) email = emails[0];
    var phone = firstText(bag.billingPhone, bag.phone, bag.primaryPhone, bag.core_phone,
      basic.phone, headquarters.phone, contact.phone, listContact.phone, customerListValue(lists, 'phones'));
    var addressLine = joinAddressParts([address.address, cityRegionPostalLine(address.city, address.state, address.postal), address.country]);
    if (profileInfo) _customerProfileShapeDetected = true;
    return {
      id: strOf(object.id || object._id || object.objectId),
      object: object,
      objectName: strOf(object.name),
      bag: bag,
      bagKey: profileInfo ? profileInfo.key : (bagInfo ? bagInfo.key : ''),
      bagAsString: profileInfo ? !!profileInfo.asString : (bagInfo ? !!bagInfo.asString : false),
      emails: emails,
      profileFormat: profileInfo ? 'customerProfile' : 'generic',
      profileRoot: profileRoot,
      profileRootKey: profileInfo ? profileInfo.key : '',
      profileRootAsString: profileInfo ? !!profileInfo.asString : false,
      lists: lists,
      name: name,
      legalName: legalName,
      tradeName: tradeName,
      status: firstText(bag.core_status, bag.status, bag.customerStatus, bag.accountStatus, basic.status),
      contactName: firstText(bag.billingContactName, basic.contactName, bag.contactName,
        bag.primaryContactName, contact.name, listContact.name),
      email: email,
      phone: phone,
      taxNumber: firstText(bag.billingTaxId, bag.core_taxNumber, bag.taxNumber, bag.taxId,
        bag.gstNumber, bag.businessNumber, basic.taxNumber, primaryTax.taxNumber),
      notes: firstText(bag.core_notes, bag.notes, bag.internalNotes, bag.invoiceNotes),
      invoiceEmails: normalizeEmailAddresses(listInvoiceEmails).filter(function (value) { return value.toLowerCase() !== strOf(email).toLowerCase(); }),
      paymentTerms: firstText(bag.paymentTerms, bag.payment_terms, bag.invoicePaymentTerms, bag.terms, basic.paymentTerms, billing.paymentTerms),
      currency: firstText(bag.currency, bag.invoiceCurrency, bag.billingCurrency, basic.currency, billing.currency),
      taxExempt: bag.taxExempt === true || strOf(bag.taxExempt).toLowerCase() === 'true',
      invoiceDelivery: firstText(bag.invoiceDelivery, bag.deliveryMethod, bag.invoiceMethod, basic.invoiceDelivery, billing.invoiceDelivery),
      purchaseOrderRequired: bag.purchaseOrderRequired === true || strOf(bag.purchaseOrderRequired).toLowerCase() === 'true',
      purchaseOrderNumber: firstText(bag.purchaseOrderNumber, bag.poNumber, bag.purchaseOrder, basic.purchaseOrderNumber, billing.purchaseOrderNumber),
      invoiceNotes: firstText(bag.invoiceNotes, bag.billingNotes, bag.invoiceNote, basic.invoiceNotes, billing.invoiceNotes),
      accountNumber: firstText(bag.accountNumber, bag.customerAccountNumber, basic.accountNumber, billing.accountNumber),
      creditLimit: firstText(bag.creditLimit, basic.creditLimit, billing.creditLimit),
      address: address,
      addressLine: addressLine,
      initials: initialsOf(name),
      hasCustomPricing: false
    };
  }
  function normalizeCustomerOverrides(raw, legacyCustomers) {
    var out = {};
    if (isPlainObject(raw)) {
      Object.keys(raw).forEach(function (customerId) {
        var entry = raw[customerId];
        if (!isPlainObject(entry) || !Array.isArray(entry.brackets)) return;
        out[strOf(customerId)] = {
          brackets: normalizeBrackets(entry.brackets),
          negotiatedNote: strOf(entry.negotiatedNote),
          updatedAt: strOf(entry.updatedAt)
        };
      });
    }
    /* Old values kept customers inside the tool. Only their waterfall is
       migrated; identity now lives in customers-uniconbaseapps. */
    (Array.isArray(legacyCustomers) ? legacyCustomers : []).forEach(function (customer) {
      if (!isPlainObject(customer) || !customer.id) return;
      if (!isPlainObject(customer.pricing) || !Array.isArray(customer.pricing.brackets)) return;
      out[strOf(customer.id)] = {
        brackets: normalizeBrackets(customer.pricing.brackets),
        negotiatedNote: strOf(customer.pricing.negotiatedNote),
        updatedAt: strOf(customer.updatedAt)
      };
    });
    return out;
  }

  function normalizeInvoiceDailyCounters(raw) {
    var counters = {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return counters;
    Object.keys(raw).forEach(function (dateKey) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return;
      var lastSequence = Math.floor(numOf(raw[dateKey]));
      if (lastSequence > 0) counters[dateKey] = lastSequence;
    });
    return counters;
  }

  function invoiceArrayFromSource(sourceValue) {
    if (!sourceValue || typeof sourceValue !== 'object' || Array.isArray(sourceValue)) return null;
    if (Array.isArray(sourceValue.invoices)) return sourceValue.invoices;
    if (isPlainObject(sourceValue.invoices)) {
      return Object.keys(sourceValue.invoices).map(function (invoiceId) {
        return sourceValue.invoices[invoiceId];
      }).filter(function (invoice) { return isPlainObject(invoice); });
    }
    return null;
  }
  function looksLikeInvoiceArray(invoiceList) {
    if (!Array.isArray(invoiceList) || !invoiceList.length) return false;
    var checked = Math.min(invoiceList.length, 4);
    for (var invoiceIndex = 0; invoiceIndex < checked; invoiceIndex++) {
      var invoice = invoiceList[invoiceIndex];
      if (!isPlainObject(invoice)) continue;
      if (invoice.number || invoice.customerName || invoice.total !== undefined ||
          invoice.fee !== undefined || invoice.revenue !== undefined || invoice.status) {
        return true;
      }
    }
    return false;
  }
  function findInvoiceSource(value, depth) {
    if (depth > 5 || value === null || value === undefined) return null;
    if (typeof value === 'string') {
      var text = value.trim();
      if (!text || (text.charAt(0) !== '{' && text.charAt(0) !== '[')) return null;
      try {
        return findInvoiceSource(JSON.parse(text), depth + 1);
      } catch (parseError) {
        return null;
      }
    }
    if (Array.isArray(value)) {
      return looksLikeInvoiceArray(value) ? { invoices: value } : null;
    }
    if (typeof value !== 'object') return null;
    var directInvoices = invoiceArrayFromSource(value);
    if (directInvoices && looksLikeInvoiceArray(directInvoices)) {
      if (isPlainObject(value.invoices)) {
        var sourceCopy = {};
        Object.keys(value).forEach(function (key) { sourceCopy[key] = value[key]; });
        sourceCopy.invoices = directInvoices;
        return sourceCopy;
      }
      return value;
    }
    var preferredKeys = ['value', 'data', 'payload', 'savedValue', 'toolValue', 'invoiceBuilder', 'revenueBasedInvoiceBuilder', 'fieldValue', 'record'];
    for (var preferredIndex = 0; preferredIndex < preferredKeys.length; preferredIndex++) {
      var preferredKey = preferredKeys[preferredIndex];
      if (!Object.prototype.hasOwnProperty.call(value, preferredKey)) continue;
      var preferredSource = findInvoiceSource(value[preferredKey], depth + 1);
      if (preferredSource) return preferredSource;
    }
    var keys = Object.keys(value);
    for (var keyIndex = 0; keyIndex < keys.length; keyIndex++) {
      var childValue = value[keys[keyIndex]];
      if (!childValue || (typeof childValue !== 'object' && typeof childValue !== 'string')) continue;
      var nestedSource = findInvoiceSource(childValue, depth + 1);
      if (nestedSource) return nestedSource;
    }
    return null;
  }
  function invoiceCountFromValue(value) {
    var sourceValue = findInvoiceSource(value, 0);
    var invoiceList = sourceValue ? invoiceArrayFromSource(sourceValue) : null;
    return invoiceList ? invoiceList.length : 0;
  }
  function mergeInvoiceSource(rawValue, sourceValue) {
    if (!sourceValue) {
      return (rawValue && typeof rawValue === 'object' && !Array.isArray(rawValue)) ? rawValue : {};
    }
    if (!rawValue || typeof rawValue !== 'object' || Array.isArray(rawValue)) return sourceValue;
    var mergedSource = {};
    ['settings', 'pricing', 'company', 'ui', 'flags'].forEach(function (key) {
      if (rawValue[key] !== undefined) mergedSource[key] = rawValue[key];
    });
    Object.keys(sourceValue).forEach(function (key) { mergedSource[key] = sourceValue[key]; });
    return mergedSource;
  }
  function loadBestSavedValue(initialValue) {
    var getterValue = null;
    var fieldValues = null;
    try {
      if (typeof tool.getValue === 'function') getterValue = tool.getValue();
    } catch (getterError) {
      getterValue = null;
    }
    try {
      if (typeof tool.getFields === 'function') fieldValues = tool.getFields();
    } catch (fieldsError) {
      fieldValues = null;
    }
    var candidates = [
      { value: initialValue, source: 'onReady' },
      { value: getterValue, source: 'getValue' },
      { value: fieldValues, source: 'getFields' }
    ];
    var bestCandidate = candidates[0];
    var bestCount = invoiceCountFromValue(bestCandidate.value);
    for (var candidateIndex = 1; candidateIndex < candidates.length; candidateIndex++) {
      var candidateCount = invoiceCountFromValue(candidates[candidateIndex].value);
      if (candidateCount > bestCount) {
        bestCandidate = candidates[candidateIndex];
        bestCount = candidateCount;
      }
    }
    return { value: bestCandidate.value, count: bestCount, source: bestCandidate.source };
  }

  function normalizeValue(raw) {
    var invoiceSource = findInvoiceSource(raw, 0);
    var src = mergeInvoiceSource(raw, invoiceSource);
    var invoices = (Array.isArray(src.invoices) ? src.invoices : []).map(normalizeInvoice).filter(function (i) { return i !== null; });
    return {
      version: 9,
      flags: (src.flags && typeof src.flags === 'object') ? src.flags : {},
      company: {
        /* The tool stores only the link. Company and invoicing details live in
           the CompanyProfile object and are never copied into this value. */
        profileId: strOf(src.company && src.company.profileId)
      },
      settings: {
        currency: validCurrency(src.settings && src.settings.currency),
        defaultBillingMode: normalizeBillingMode(src.settings && src.settings.defaultBillingMode),
        taxRate: clampNum(numOf(src.settings && src.settings.taxRate), 0, 100),
        prefix: strOf(src.settings && src.settings.prefix) || 'INV',
        invoiceDailyCounters: normalizeInvoiceDailyCounters(src.settings && src.settings.invoiceDailyCounters),
        paymentTerms: validPaymentTerms(src.settings && src.settings.paymentTerms),
        defaultCustomerId: strOf(src.settings && src.settings.defaultCustomerId),
        defaultSupportTypeId: strOf(src.settings && src.settings.defaultSupportTypeId),
        supportTypes: normalizeSupportTypes(src.settings && src.settings.supportTypes),
        invoicePaymentMethodIds: normalizePaymentMethodSelectionIds(src.settings && src.settings.invoicePaymentMethodIds),
        invoiceDesign: normalizeInvoiceDesign(src.settings && src.settings.invoiceDesign)
      },
      pricing: {
        brackets: normalizeBrackets(src.pricing && src.pricing.brackets),
        negotiatedNote: strOf(src.pricing && src.pricing.negotiatedNote),
        /* Customer-specific waterfalls stay in this record because they are
           billing rules for this invoice tool, not customer identity. */
        customerOverrides: normalizeCustomerOverrides(src.pricing && src.pricing.customerOverrides, src.customers)
      },
      invoices: invoices,
      ui: {
        tab: ['invoices', 'customers', 'reports', 'pricing', 'settings'].indexOf(src.ui && src.ui.tab) !== -1 ? src.ui.tab : 'invoices',
        filter: ['all', 'draft', 'sent', 'paid', 'void'].indexOf(src.ui && src.ui.filter) !== -1 ? src.ui.filter : 'all',
        invoiceYear: strOf(src.ui && src.ui.invoiceYear) || 'all',
        reportYear: strOf(src.ui && src.ui.reportYear),
        reportCurrency: strOf(src.ui && src.ui.reportCurrency),
        invoiceSort: ['newest', 'oldest', 'total', 'customer'].indexOf(src.ui && src.ui.invoiceSort) !== -1 ? src.ui.invoiceSort : 'newest',
        invoicePage: Math.max(1, Math.floor(numOf(src.ui && src.ui.invoicePage)) || 1),
        customerPage: Math.max(1, Math.floor(numOf(src.ui && src.ui.customerPage)) || 1),
        customerStatus: ['active', 'all'].indexOf(src.ui && src.ui.customerStatus) !== -1 ? src.ui.customerStatus : 'active'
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
      settings: { currency: 'CAD', taxRate: 0, prefix: 'INV', invoiceDailyCounters: {}, paymentTerms: 'Net 15' }
    });
  }

  /* ── Customers and per-customer waterfalls ── */
  function customerType() {
    return strOf(tool.param('customerType', '')) || 'customers-uniconbaseapps';
  }
  function customerScope() {
    return strOf(tool.param('customerScope', '')) || 'shared';
  }
  function customerFieldKey() {
    var value = strOf(tool.param('customerFieldKey', ''));
    if (!value) return 'customerProfile';
    if (value === 'flat' || value === '-') return '';
    return value;
  }

  /* CustomerProfile's readParamList() accepts an array, a JSON array or a
     comma-separated string. This tool mirrors that contract exactly. */
  function readCustomerStatusParamOptions() {
    var rawValue = '';
    try { rawValue = tool.param('statusOptions', ''); } catch (error) { rawValue = ''; }
    if (!rawValue) return DEFAULT_CUSTOMER_STATUS_OPTIONS.slice();
    if (Array.isArray(rawValue)) {
      return rawValue.map(function (item) { return String(item).trim(); }).filter(Boolean);
    }
    var text = String(rawValue).trim();
    if (text.charAt(0) === '[') {
      try {
        var parsed = JSON.parse(text);
        if (Array.isArray(parsed)) {
          return parsed.map(function (item) { return String(item).trim(); }).filter(Boolean);
        }
      } catch (error) { /* fall through to the comma-separated form */ }
    }
    return text.split(',').map(function (item) { return item.trim(); }).filter(Boolean);
  }
  function customerStatusOptions() {
    var options = [];
    var seen = {};
    function addOption(value) {
      var text = strOf(value).trim();
      if (!text) return;
      var key = text.toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      options.push(text);
    }
    readCustomerStatusParamOptions().forEach(addOption);
    if (!options.length) DEFAULT_CUSTOMER_STATUS_OPTIONS.forEach(addOption);
    /* Statuses already used by loaded records stay selectable even when the
       configured list differs, so an existing value is never lost. */
    _customerObjects.forEach(function (customer) { addOption(customer.status); });
    return options;
  }
  function renderCustomerStatusSelect(selectedStatus) {
    var select = el('rbi-cu-status');
    if (!select) return;
    var selected = strOf(selectedStatus).trim();
    var seen = {};
    var seenExact = {};
    var options = ['<option value="">Not set</option>'];
    customerStatusOptions().forEach(function (status) {
      var key = status.toLowerCase();
      seenExact[status] = true;
      if (seen[key]) return;
      seen[key] = true;
      options.push('<option value="' + escHtml(status) + '">' + escHtml(status) + '</option>');
    });
    /* The record's own value wins even when its casing differs from a
       configured option, so an edit never silently changes the status. */
    if (selected && !seenExact[selected]) {
      options.push('<option value="' + escHtml(selected) + '">' + escHtml(selected) + '</option>');
    }
    select.innerHTML = options.join('');
    select.value = selected;
  }

  function renderStringSelect(select, values, selectedValue) {
    if (!select) return;
    var selected = strOf(selectedValue).trim();
    var options = (values || []).slice();
    if (selected && options.indexOf(selected) === -1) options.push(selected);
    select.innerHTML = options.map(function (value) {
      return '<option value="' + escHtml(value) + '">' + escHtml(value) + '</option>';
    }).join('');
    select.value = selected || (options[0] || '');
  }
  function renderPaymentTermsSelect(select, selectedValue) {
    renderStringSelect(select, PAYMENT_TERMS, selectedValue || DB.settings.paymentTerms);
  }
  function renderCurrencySelect(select, selectedValue) {
    renderStringSelect(select, CURRENCIES, selectedValue || DB.settings.currency);
  }
  function renderInvoiceDeliverySelect(select, selectedValue) {
    renderStringSelect(select, INVOICE_DELIVERY_OPTIONS, selectedValue || 'Email');
  }

  /* Profile applications are addressed under the tenant origin, not under the
     sandboxed tool iframe origin. /objects/<type>/<record id> is the installed
     application page; the template parameters let a tenant point at another
     route without touching the code. */
  function readTenantOrigin() {
    var parentPageUrl = '';
    try {
      if (typeof tool.getParentPageUrl === 'function') parentPageUrl = strOf(tool.getParentPageUrl());
    } catch (error) { parentPageUrl = ''; }
    if (parentPageUrl) {
      var parentMatch = parentPageUrl.match(/^(https?:\/\/[^/]+)/i);
      if (parentMatch) return parentMatch[1].replace(/\/+$/, '');
    }
    try {
      if (window.location && window.location.ancestorOrigins && window.location.ancestorOrigins.length) {
        var ancestorOrigin = strOf(window.location.ancestorOrigins[0]);
        if (/^https?:\/\//i.test(ancestorOrigin)) return ancestorOrigin.replace(/\/+$/, '');
      }
    } catch (error) { /* ignore */ }
    try {
      var referrer = strOf(document.referrer);
      var referrerMatch = referrer.match(/^(https?:\/\/[^/]+)/i);
      if (referrerMatch) return referrerMatch[1].replace(/\/+$/, '');
    } catch (error) { /* ignore */ }
    var configuredOrigin = '';
    try { configuredOrigin = strOf(tool.param('tenantBaseUrl', '')).trim(); } catch (error) { configuredOrigin = ''; }
    if (configuredOrigin) return configuredOrigin.replace(/\/+$/, '');
    try {
      if (window.location && /^https?:$/i.test(window.location.protocol)) {
        return strOf(window.location.origin).replace(/\/+$/, '');
      }
    } catch (error) { /* ignore */ }
    return '';
  }
  function appendUrlQuery(url, name, value) {
    var hashIndex = url.indexOf('#');
    var hash = hashIndex === -1 ? '' : url.slice(hashIndex);
    var base = hashIndex === -1 ? url : url.slice(0, hashIndex);
    return base + (base.indexOf('?') === -1 ? '?' : '&') + name + '=' + value + hash;
  }
  function buildProfileAppUrl(kind, objectId) {
    var isCompany = kind === 'company';
    var objectType = isCompany ? companyProfileType() : customerType();
    var templateName = isCompany ? 'companyProfileAppUrlTemplate' : 'customerProfileAppUrlTemplate';
    var template = '';
    try { template = strOf(tool.param(templateName, '')).trim(); } catch (error) { template = ''; }
    var origin = readTenantOrigin();
    var encodedId = encodeURIComponent(strOf(objectId));
    var encodedType = encodeURIComponent(objectType);
    if (template) {
      var hadPlaceholder = /__ID__|\{objectId\}|__TYPE__|\{objectType\}|__ORIGIN__|\{origin\}/.test(template);
      var url = template
        .split('__ID__').join(encodedId)
        .split('{objectId}').join(encodedId)
        .split('__TYPE__').join(encodedType)
        .split('{objectType}').join(encodedType)
        .split('__ORIGIN__').join(origin)
        .split('{origin}').join(origin);
      /* A template without a placeholder is treated as the application URL;
         the record id is then supplied as a query parameter. */
      if (!hadPlaceholder) url = appendUrlQuery(url, 'objectId', encodedId);
      return url;
    }
    if (!origin) return '';
    return origin + '/objects/' + encodedType + '/' + encodedId;
  }
  function openProfileApp(kind, objectId) {
    if (!objectId) {
      tool.notify('Save the record before opening it in its application.', 'warning');
      return;
    }
    var url = buildProfileAppUrl(kind, objectId);
    if (!url) {
      tool.notify('Could not determine the tenant URL. Set the tenantBaseUrl parameter, then try again.', 'warning');
      return;
    }
    try {
      if (typeof console !== 'undefined' && console.info) console.info('[RBI] open profile app', kind, url);
      if (typeof tool.openUrl === 'function') tool.openUrl(url);
      else if (typeof window !== 'undefined' && window.open) window.open(url, '_blank', 'noopener');
      else tool.notify('This CMS does not provide a URL opener.', 'warning');
    } catch (error) {
      tool.notify('Could not open the application: ' + (error && error.message ? error.message : error), 'error');
    }
  }

  function normalizedCustomerStatus(customer) {
    return strOf(customer && customer.status).toLowerCase().replace(/\s+/g, ' ').trim();
  }
  function customerStatusFieldInUse() {
    return _customerStatusFieldInUse;
  }
  /* Only an explicitly active customer can receive a new invoice. The
     CustomerProfile tool uses "Active", "Active customer" and profile-specific
     variants such as "Active partner", so any status beginning with Active
     counts; inactive and blank records do not (except a legacy directory with
     no status values at all). */
  function isActiveCustomer(customer) {
    var status = normalizedCustomerStatus(customer);
    if (!status) return !customerStatusFieldInUse();
    return status === 'active' || status.indexOf('active ') === 0;
  }
  function activeCustomerObjects() {
    return _customerObjects.filter(isActiveCustomer);
  }
  function customerDropdownLabel(customer) {
    var tradeName = strOf(customer && customer.tradeName).trim();
    var legalName = strOf(customer && customer.legalName).trim();
    if (tradeName && legalName && tradeName.toLowerCase() !== legalName.toLowerCase()) {
      return tradeName + ' (' + legalName + ')';
    }
    if (tradeName) return tradeName;
    if (legalName) return legalName;
    return strOf(customer && (customer.objectName || customer.name)) || strOf(customer && customer.id);
  }
  /* When the parameter is not set, a new customer should use the same shape
     as the records already in the directory: their nested bag key, or flat
     fields when every loaded record is flat. */
  function inferredCustomerBagKey() {
    if (strOf(tool.param('customerFieldKey', ''))) return customerFieldKey();
    var sawFlatRecord = false;
    for (var i = 0; i < _customerObjects.length; i++) {
      if (_customerObjects[i].bagKey) return _customerObjects[i].bagKey;
      sawFlatRecord = true;
    }
    return sawFlatRecord ? '' : 'customerProfile';
  }
  function findCustomerById(customerId) {
    for (var i = 0; i < _customerObjects.length; i++) {
      if (_customerObjects[i].id === customerId) return _customerObjects[i];
    }
    return null;
  }
  function customerPricingOverride(customerId) {
    return (DB.pricing.customerOverrides && DB.pricing.customerOverrides[customerId]) || null;
  }
  /* The brackets used to bill a customer: their own waterfall when they
     customized it, otherwise the default pricing agreement. */
  function bracketsForCustomer(customerId) {
    var override = customerPricingOverride(customerId);
    if (override && override.brackets) return override.brackets;
    return DB.pricing.brackets;
  }
  function negotiatedNoteForCustomer(customerId) {
    var override = customerPricingOverride(customerId);
    if (override) return override.negotiatedNote;
    return DB.pricing.negotiatedNote;
  }
  function customWaterfallCustomerCount() {
    var overrides = DB.pricing.customerOverrides || {};
    return Object.keys(overrides).filter(function (customerId) { return !!findCustomerById(customerId); }).length;
  }
  function customerSearchBlob(customer) {
    return [customer.name, customer.legalName, customer.tradeName, customer.contactName, customer.email,
      (customer.emails || []).join(' '), customer.phone, customer.taxNumber, customer.addressLine,
      customer.status, customer.notes].join(' ').toLowerCase();
  }
  function filteredCustomers() {
    var searchEl = el('rbi-cu-search');
    var searchText = searchEl ? strOf(searchEl.value).trim().toLowerCase() : '';
    var showAllStatuses = DB.ui.customerStatus === 'all';
    return _customerObjects.filter(function (customer) {
      if (!showAllStatuses && !isActiveCustomer(customer)) return false;
      return !searchText || customerSearchBlob(customer).indexOf(searchText) !== -1;
    });
  }
  function customerPageSize() { return 9; }
  function clampPage(page, totalItems, pageSize) {
    var totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    return Math.min(Math.max(1, page), totalPages);
  }
  function finishCustomerLoad(callback) {
    if (typeof callback === 'function') callback();
    var queued = _customerLoadQueue.slice();
    _customerLoadQueue = [];
    queued.forEach(function (queuedCallback) {
      try { queuedCallback(); } catch (err) { /* queued view refresh must not break the load */ }
    });
  }
  function loadCustomers(callback, retryCount) {
    if (_customersLoading) {
      if (typeof callback === 'function') _customerLoadQueue.push(callback);
      return;
    }
    if (!hasObjectApi()) {
      _customerAccessError = 'object access is not available';
      _customersLoading = false;
      renderCustomers();
      finishCustomerLoad(callback);
      return;
    }
    _customersLoading = true;
    _customerAccessError = '';
    _customerLoadError = '';
    renderCustomers();
    /* One query per refresh; the directory counts and filters are aggregated
       here. If the CMS later exposes a batched aggregated-list endpoint, this
       single request is the only code that needs to change. */
    tool.requestObjects('query', { mainObjectType: customerType(), scope: customerScope() }, function (err, result) {
      _customersLoading = false;
      var objects = extractObjectList(result);
      if (typeof console !== 'undefined' && console.info) {
        console.info('[RBI] customer query', {
          mainObjectType: customerType(), scope: customerScope(), error: err || null, count: objects.length
        });
      }
      if (err) {
        if (isObjectConflictError(err) && (retryCount || 0) < 1) {
          setTimeout(function () { loadCustomers(callback, (retryCount || 0) + 1); }, 400);
          return;
        }
        if (isObjectConflictError(err)) _customerLoadError = strOf(err);
        else _customerAccessError = strOf(err);
        renderCustomers();
        finishCustomerLoad(callback);
        return;
      }
      var seenIds = {};
      _customerProfileShapeDetected = false;
      _customerObjects = objects.map(resolveCustomerRecord).filter(function (customer) {
        if (!customer || !customer.id || seenIds[customer.id]) return false;
        seenIds[customer.id] = true;
        customer.hasCustomPricing = !!customerPricingOverride(customer.id);
        return true;
      }).sort(function (a, b) {
        var aName = strOf(a.name).toLowerCase();
        var bName = strOf(b.name).toLowerCase();
        return aName < bName ? -1 : (aName > bName ? 1 : 0);
      });
      _customerStatusFieldInUse = _customerObjects.some(function (customer) {
        return !!normalizedCustomerStatus(customer);
      });
      _customersLoaded = true;
      _customersLoadedAt = Date.now();
      var activeCustomers = activeCustomerObjects();
      var defaultIsActive = activeCustomers.some(function (customer) {
        return customer.id === DB.settings.defaultCustomerId;
      });
      if (!defaultIsActive) {
        DB.settings.defaultCustomerId = activeCustomers.length ? activeCustomers[0].id : '';
        persist();
      }
      renderCustomers();
      renderSettingsDefaultCustomer();
      renderNavCounts();
      finishCustomerLoad(callback);
    });
  }
  function renderNavCounts() {
    var invoiceCount = el('rbi-nav-count-invoices');
    if (invoiceCount) invoiceCount.textContent = String(DB.invoices.length);
    var customerCount = el('rbi-nav-count-customers');
    if (customerCount) customerCount.textContent = _customersLoading ? '…' : String(activeCustomerObjects().length);
    var sideCompany = el('rbi-side-company');
    if (sideCompany) {
      var details = companyDetails();
      sideCompany.textContent = details.name || (DB.company.profileId ? 'Profile linked' : 'Not linked');
      sideCompany.title = details.name || '';
    }
  }
  function renderCustomerSummary(filteredCount) {
    var summaryEl = el('rbi-cu-summary');
    if (!summaryEl) return;
    if (_customersLoading) {
      summaryEl.innerHTML = '<span class="rbi-badge rbi-badge-default">Loading customers from ' + escHtml(customerType()) + '…</span>';
      return;
    }
    if (_customerAccessError) {
      summaryEl.innerHTML = '<div class="rbi-inline-alert rbi-inline-alert-error">' +
        '<svg class="rbi-ico"><use href="#rbi-i-alert"></use></svg><div><strong>Customers cannot be loaded.</strong> ' +
        escHtml(_customerAccessError) + ' Enable <code>allowObjectCRUD: yes</code> and add this allowedObjectTypes entry: ' +
        '<code>{ "mainObjectType": "' + escHtml(customerType()) + '", "role": "editor", "scope": "' + escHtml(customerScope()) + '", "targetCollection": "private" }</code>. ' +
        'The browser console shows the exact query. <button type="button" class="rbi-linkbtn" data-act="cu-refresh">Try again</button></div></div>';
      return;
    }
    if (_customerLoadError) {
      summaryEl.innerHTML = '<div class="rbi-inline-alert">' +
        '<svg class="rbi-ico"><use href="#rbi-i-alert"></use></svg><div><strong>The last refresh failed.</strong> ' +
        escHtml(_customerLoadError) + ' The list below is the last loaded set. <button type="button" class="rbi-linkbtn" data-act="cu-refresh">Try again</button></div></div>';
      return;
    }
    var activeCustomers = activeCustomerObjects();
    var visibleCustomers = DB.ui.customerStatus === 'all' ? _customerObjects : activeCustomers;
    var customPricing = visibleCustomers.filter(function (customer) { return customer.hasCustomPricing; }).length;
    var missingEmailVisible = visibleCustomers.filter(function (customer) {
      return !normalizeEmailAddresses([customer.email, customer.emails]).length;
    }).length;
    var html = '<span class="rbi-badge rbi-badge-default">' + activeCustomers.length +
      (activeCustomers.length === 1 ? ' active customer' : ' active customers') + '</span>';
    var inactiveCount = _customerObjects.length - activeCustomers.length;
    if (inactiveCount) {
      html += '<span class="rbi-badge rbi-badge-default">' + inactiveCount + ' not active</span>';
    }
    if (filteredCount !== visibleCustomers.length) {
      html += '<span class="rbi-badge rbi-badge-default">' + filteredCount + ' match the search</span>';
    }
    html += '<span class="rbi-badge rbi-badge-custom">' + customPricing + ' custom waterfall' + (customPricing === 1 ? '' : 's') + '</span>';
    if (missingEmailVisible) html += '<span class="rbi-badge rbi-badge-warn">' + missingEmailVisible + ' missing email</span>';
    summaryEl.innerHTML = html;
  }
  function buildCustomerCardHtml(customer) {
    var details = '';
    var customerEmails = normalizeEmailAddresses([customer.email, customer.emails]);
    if (customerEmails.length) {
      details += '<div class="rbi-cu-detail"><svg class="rbi-ico"><use href="#rbi-i-mail"></use></svg><span>' + escHtml(customerEmails[0]) +
        (customerEmails.length > 1 ? ' +' + (customerEmails.length - 1) + ' more' : '') + '</span></div>';
    }
    if (customer.phone) {
      details += '<div class="rbi-cu-detail"><svg class="rbi-ico"><use href="#rbi-i-user"></use></svg><span>' + escHtml(customer.phone) + '</span></div>';
    }
    if (customer.addressLine) {
      details += '<div class="rbi-cu-detail"><svg class="rbi-ico"><use href="#rbi-i-building"></use></svg><span>' + escHtml(customer.addressLine) + '</span></div>';
    }
    if (customer.taxNumber) {
      details += '<div class="rbi-cu-detail"><svg class="rbi-ico"><use href="#rbi-i-card"></use></svg><span>Tax / ID ' + escHtml(customer.taxNumber) + '</span></div>';
    }
    if (!details) details = '<div class="rbi-cu-detail"><span>No contact details yet.</span></div>';
    var isActive = isActiveCustomer(customer);
    var statusLabel = customer.status || 'No status';
    var statusBadgeClass = !customer.status ? 'rbi-badge-default' : (isActive ? 'rbi-badge-active' : 'rbi-badge-inactive');
    var badges = '<span class="rbi-badge ' + statusBadgeClass + '">' + escHtml(statusLabel) + '</span>';
    badges += customer.hasCustomPricing
      ? '<span class="rbi-badge rbi-badge-custom">Custom waterfall</span>'
      : '<span class="rbi-badge rbi-badge-default">Default waterfall</span>';
    if (!customerEmails.length) badges += '<span class="rbi-badge rbi-badge-warn">No email</span>';
    else if (customerEmails.length > 1) badges += '<span class="rbi-badge rbi-badge-default">' + customerEmails.length + ' invoice emails</span>';
    return '<article class="rbi-cu-card">' +
      '<div class="rbi-cu-card-head">' +
        '<span class="rbi-cu-avatar">' + escHtml(customer.initials) + '</span>' +
        '<div class="rbi-cu-id">' +
          '<div class="rbi-cu-name">' + escHtml(customer.name || 'Unnamed customer') + '</div>' +
          '<div class="rbi-cu-sub">' + escHtml(customer.contactName || 'No contact person') + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="rbi-cu-badges">' + badges + '</div>' +
      '<div class="rbi-cu-details">' + details + '</div>' +
      '<div class="rbi-cu-card-foot">' +
        (isActive
          ? '<button type="button" class="rbi-btn rbi-btn-ghost rbi-btn-sm" data-act="cu-new-invoice" data-id="' + escHtml(customer.id) + '">' +
            '<svg class="rbi-ico"><use href="#rbi-i-plus"></use></svg><span>New invoice</span></button>'
          : '') +
        '<button type="button" class="rbi-btn rbi-btn-sm" data-act="cu-edit" data-id="' + escHtml(customer.id) + '">' +
          '<svg class="rbi-ico"><use href="#rbi-i-pencil"></use></svg><span>Edit customer</span></button>' +
        '<button type="button" class="rbi-btn rbi-btn-ghost rbi-btn-sm" data-act="cu-open-app" data-id="' + escHtml(customer.id) + '" title="Open this customer in the Customer Profile application (new tab)">' +
          '<svg class="rbi-ico"><use href="#rbi-i-external"></use></svg><span>Open customer profile</span></button>' +
      '</div>' +
    '</article>';
  }
  function renderCustomers() {
    var listEl = el('rbi-cu-list');
    if (!listEl) return;
    var statusSelect = el('rbi-cu-status-filter');
    if (statusSelect) statusSelect.value = DB.ui.customerStatus;
    var filtered = filteredCustomers();
    var pageSize = customerPageSize();
    var page = clampPage(DB.ui.customerPage, filtered.length, pageSize);
    DB.ui.customerPage = page;
    var pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);
    renderCustomerSummary(filtered.length);
    listEl.innerHTML = pageItems.map(buildCustomerCardHtml).join('');
    var countEl = el('rbi-cu-count');
    if (countEl) countEl.textContent = filtered.length + (filtered.length === 1 ? ' customer' : ' customers');
    var totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
    var pageInfo = el('rbi-cu-pageinfo');
    if (pageInfo) pageInfo.textContent = 'Page ' + page + ' of ' + totalPages;
    var prev = el('rbi-cu-prev');
    var next = el('rbi-cu-next');
    if (prev) prev.disabled = page <= 1;
    if (next) next.disabled = page >= totalPages;
    var pager = el('rbi-cu-pager');
    if (pager) pager.style.display = filtered.length > pageSize ? '' : 'none';
    var emptyEl = el('rbi-cu-empty');
    if (emptyEl) {
      emptyEl.style.display = !filtered.length && !_customersLoading ? 'block' : 'none';
      var emptyTitle = el('rbi-cu-empty-title');
      var emptySub = el('rbi-cu-empty-sub');
      var searchEl = el('rbi-cu-search');
      var searchText = searchEl ? strOf(searchEl.value).trim() : '';
      var activeCount = activeCustomerObjects().length;
      if (emptyTitle && emptySub) {
        if (searchText) {
          emptyTitle.textContent = 'No customers match this search';
          emptySub.textContent = 'Clear the search box or switch the status filter to All statuses.';
        } else if (DB.ui.customerStatus !== 'all' && _customerObjects.length && !activeCount) {
          emptyTitle.textContent = 'No active customers';
          emptySub.textContent = _customerObjects.length + ' customer record' + (_customerObjects.length === 1 ? ' is' : 's are') +
            ' not Active. Switch the status filter to All statuses to review and activate them.';
        } else {
          emptyTitle.textContent = 'No customers to show';
          emptySub.textContent = 'Customers are read from ' + customerType() + '. Add the first one here, or check the field settings if the list should already contain records.';
        }
      }
      var emptyNew = el('rbi-btn-empty-customer');
      if (emptyNew) emptyNew.style.display = _customerAccessError ? 'none' : '';
      var showAllButton = el('rbi-btn-empty-show-all');
      if (showAllButton) {
        showAllButton.style.display = (DB.ui.customerStatus !== 'all' && _customerObjects.length > activeCount) ? '' : 'none';
      }
    }
    var listVisible = filtered.length > 0;
    listEl.style.display = listVisible ? '' : 'none';
    if (pager && !listVisible) pager.style.display = 'none';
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
  function invoiceLogoOptionsHtml(options, selectedId) {
    return options.map(function (option) {
      return '<option value="' + escHtml(option.id) + '"' + (option.id === selectedId ? ' selected' : '') + '>' +
        escHtml(option.label) + '</option>';
    }).join('');
  }
  function invoiceLogoRowHtml(logo, index, writable) {
    var disabledAttr = writable ? '' : ' disabled';
    return '<div class="rbi-logo-item" data-logo-index="' + index + '">' +
      '<span class="rbi-logo-item-thumb"><img src="' + escHtml(logo.url) + '" alt="' + escHtml(logo.name) + '"></span>' +
      '<input type="text" class="rbi-input rbi-logo-item-name" data-logo-field="name" value="' + escHtml(logo.name) + '" placeholder="Image name"' + disabledAttr + '>' +
      '<select class="rbi-input rbi-select rbi-logo-item-role" data-logo-field="role" title="Image role"' + disabledAttr + '>' +
        invoiceLogoOptionsHtml(INVOICE_LOGO_ROLES, logo.role) +
      '</select>' +
      '<select class="rbi-input rbi-select rbi-logo-item-placement" data-logo-field="placement" title="Where this image prints"' + disabledAttr + '>' +
        invoiceLogoOptionsHtml(INVOICE_LOGO_PLACEMENTS, logo.placement) +
      '</select>' +
      '<label class="rbi-logo-print"><input type="checkbox" data-logo-field="enabled"' + (logo.enabled ? ' checked' : '') + disabledAttr + '> Print</label>' +
      '<button type="button" class="rbi-iconbtn rbi-iconbtn-danger" data-logo-remove title="Remove this image from the invoice"' + disabledAttr + '>' +
        iconUse('x') + '</button>' +
    '</div>';
  }
  function renderInvoiceLogoBrandPicker(details, writable) {
    var select = el('rbi-st-brand-asset');
    var addButton = el('rbi-btn-add-brand-logo');
    if (!select) return;
    var usedUrls = {};
    (details.invoiceLogos || []).forEach(function (logo) { usedUrls[logo.url] = true; });
    var availableAssets = (details.brandAssets || []).filter(function (asset) { return !usedUrls[asset.url]; });
    if (!hasLoadedCompanyProfile()) {
      select.innerHTML = '<option value="">Link a company profile first</option>';
    } else if (!availableAssets.length) {
      select.innerHTML = '<option value="">No company images available</option>';
    } else {
      select.innerHTML = '<option value="">Choose a company image...</option>' + availableAssets.map(function (asset) {
        var kindSuffix = asset.kind ? ' - ' + asset.kind : '';
        return '<option value="' + escHtml(asset.id) + '">' + escHtml(asset.name + kindSuffix) + '</option>';
      }).join('');
    }
    select.disabled = !writable || !availableAssets.length;
    if (addButton) addButton.disabled = !writable || !availableAssets.length || !select.value;
  }
  function renderLogo() {
    var container = el('rbi-invoice-logos');
    if (!container) return;
    var details = companyDetails();
    var writable = canWrite() && hasLoadedCompanyProfile();
    var logos = details.invoiceLogos;
    if (!hasLoadedCompanyProfile()) {
      container.innerHTML = '<p class="rbi-logo-empty">Link a company profile to manage invoice logos.</p>';
    } else if (!logos.length) {
      container.innerHTML = '<p class="rbi-logo-empty">No invoice images yet. Add one from the company profile or upload an image.</p>';
    } else {
      container.innerHTML = logos.map(function (logo, index) {
        return invoiceLogoRowHtml(logo, index, writable);
      }).join('');
      logos.forEach(function (logo, index) {
        var row = container.querySelector('[data-logo-index="' + index + '"]');
        if (!row) return;
        var nameInput = row.querySelector('[data-logo-field="name"]');
        var roleSelect = row.querySelector('[data-logo-field="role"]');
        var placementSelect = row.querySelector('[data-logo-field="placement"]');
        var enabledInput = row.querySelector('[data-logo-field="enabled"]');
        var removeButton = row.querySelector('[data-logo-remove]');
        if (nameInput) {
          nameInput.addEventListener('change', function () {
            updateInvoiceLogo(index, { name: this.value.trim() });
          });
        }
        if (roleSelect) {
          roleSelect.addEventListener('change', function () {
            updateInvoiceLogo(index, { role: this.value });
          });
        }
        if (placementSelect) {
          placementSelect.addEventListener('change', function () {
            updateInvoiceLogo(index, { placement: this.value });
          });
        }
        if (enabledInput) {
          enabledInput.addEventListener('change', function () {
            updateInvoiceLogo(index, { enabled: this.checked });
          });
        }
        if (removeButton) {
          removeButton.addEventListener('click', function () {
            removeInvoiceLogo(index);
          });
        }
      });
    }
    renderInvoiceLogoBrandPicker(details, writable);
    var uploadButton = el('rbi-btn-upload-logo');
    if (uploadButton) {
      uploadButton.disabled = !writable || typeof tool.requestUpload !== 'function';
      uploadButton.title = typeof tool.requestUpload === 'function'
        ? 'Upload an image to the linked company profile'
        : 'Uploads are not enabled for this tool.';
    }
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
  function cityRegionPostalLine(city, region, postal) {
    var regionPostal = [region, postal]
      .map(function (part) { return strOf(part).trim(); })
      .filter(function (part) { return !!part; })
      .join(' ');
    return joinAddressParts([city, regionPostal]);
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
  function invoiceLogoRoleLabel(roleId) {
    for (var i = 0; i < INVOICE_LOGO_ROLES.length; i++) {
      if (INVOICE_LOGO_ROLES[i].id === roleId) return INVOICE_LOGO_ROLES[i].label;
    }
    return INVOICE_LOGO_ROLES[INVOICE_LOGO_ROLES.length - 1].label;
  }
  function unwrapImageProxyUrl(value) {
    var rawUrl = strOf(value).trim();
    if (!rawUrl || /^data:/i.test(rawUrl)) return rawUrl;
    try {
      var parsedUrl = new URL(rawUrl, window.location.href);
      var isImageProxy = parsedUrl.pathname.indexOf('/_next/image') !== -1 ||
        parsedUrl.pathname.indexOf('/_vercel/image') !== -1;
      if (!isImageProxy) return rawUrl;
      var proxiedUrl = parsedUrl.searchParams.get('url');
      if (proxiedUrl && /^https?:\/\//i.test(proxiedUrl)) return proxiedUrl;
    } catch (urlError) {}
    return rawUrl;
  }
  function normalizeStoredImageUrl(value) {
    var storedUrl = unwrapImageProxyUrl(value);
    return /^data:/i.test(storedUrl) ? storedUrl : storedUrl.slice(0, 2000);
  }
  function normalizeInvoiceLogoEntry(entry, index) {
    if (!entry || typeof entry !== 'object') return null;
    var logoUrl = normalizeStoredImageUrl(entry.url);
    if (!logoUrl) return null;
    var role = strOf(entry.role);
    if (!INVOICE_LOGO_ROLES.some(function (option) { return option.id === role; })) role = 'additional';
    var placement = strOf(entry.placement);
    if (!INVOICE_LOGO_PLACEMENTS.some(function (option) { return option.id === placement; })) placement = 'header-left';
    var defaultName = role === 'company' ? 'Company logo' : (role === 'product' ? 'Product logo' : 'Invoice image');
    return {
      id: strOf(entry.id) || 'invoice_logo_' + index,
      brandAssetId: strOf(entry.brandAssetId),
      name: strOf(entry.name).trim().slice(0, 80) || defaultName,
      url: logoUrl,
      role: role,
      placement: placement,
      enabled: entry.enabled !== false
    };
  }
  function normalizeInvoiceLogos(invoicing) {
    var source = invoicing || {};
    var logos = [];
    if (Array.isArray(source.logos)) {
      logos = source.logos.map(normalizeInvoiceLogoEntry).filter(function (logo) { return !!logo; });
    }
    var singleLogoUrl = normalizeStoredImageUrl(source.logoUrl);
    if (singleLogoUrl && !logos.some(function (logo) { return logo.url === singleLogoUrl; })) {
      logos.unshift({
        id: 'legacy_invoice_logo',
        brandAssetId: '',
        name: strOf(source.logoName).trim().slice(0, 80) || 'Invoice logo',
        url: singleLogoUrl,
        role: 'company',
        placement: 'header-left',
        enabled: true
      });
    }
    return logos;
  }
  function normalizeCompanyBrandAssets(rawAssets) {
    if (!Array.isArray(rawAssets)) return [];
    return rawAssets.map(function (asset, index) {
      if (!asset || typeof asset !== 'object') return null;
      var assetUrl = normalizeStoredImageUrl(asset.url);
      if (!assetUrl) return null;
      return {
        id: strOf(asset.id) || 'brand_asset_' + index,
        name: strOf(asset.name).trim().slice(0, 120) || 'Company image',
        kind: strOf(asset.kind).trim().slice(0, 60),
        url: assetUrl
      };
    }).filter(function (asset) { return !!asset; });
  }

  /* ── CompanyProfile payment methods ──
     CompanyProfile owns the payment-method records. This tool reads the
     linked profile, lets the user choose which methods appear on invoices,
     and snapshots the chosen methods onto an invoice when it is saved. */
  function paymentMethodTypeLabel(type) {
    for (var i = 0; i < COMPANY_PAYMENT_METHOD_TYPES.length; i++) {
      if (COMPANY_PAYMENT_METHOD_TYPES[i].id === type) return COMPANY_PAYMENT_METHOD_TYPES[i].label;
    }
    return COMPANY_PAYMENT_METHOD_TYPES[COMPANY_PAYMENT_METHOD_TYPES.length - 1].label;
  }
  function normalizePaymentMethodType(type) {
    var cleanType = strOf(type).trim().toLowerCase();
    return COMPANY_PAYMENT_METHOD_TYPES.some(function (option) { return option.id === cleanType; })
      ? cleanType
      : 'other';
  }
  function paymentMethodBankRegionLabel(region) {
    for (var i = 0; i < COMPANY_PAYMENT_METHOD_BANK_REGIONS.length; i++) {
      if (COMPANY_PAYMENT_METHOD_BANK_REGIONS[i].id === region) return COMPANY_PAYMENT_METHOD_BANK_REGIONS[i].label;
    }
    return '';
  }
  function normalizePaymentMethodBankRegion(region) {
    var cleanRegion = strOf(region).trim().toLowerCase();
    return COMPANY_PAYMENT_METHOD_BANK_REGIONS.some(function (option) { return option.id === cleanRegion; })
      ? cleanRegion
      : 'other';
  }
  function paymentMethodCurrency(value, fallback) {
    var cleanCurrency = strOf(value).trim().toUpperCase();
    if (/^[A-Z]{3}$/.test(cleanCurrency)) return cleanCurrency;
    return fallback || (DB && DB.settings ? DB.settings.currency : 'CAD');
  }
  function normalizePaymentMethodSelectionIds(rawIds) {
    if (!Array.isArray(rawIds)) return null;
    var selection = [];
    var seen = {};
    rawIds.forEach(function (rawId) {
      var id = strOf(rawId).trim();
      if (!id || seen[id]) return;
      seen[id] = true;
      selection.push(id);
    });
    return selection;
  }
  function normalizePaymentMethodRecord(raw, index) {
    if (!isPlainObject(raw)) return null;
    var type = normalizePaymentMethodType(raw.type);
    var method = {
      id: strOf(raw.id).trim().slice(0, 100) || 'payment_method_' + (index + 1),
      type: type,
      label: strOf(raw.label).trim().slice(0, 120) || paymentMethodTypeLabel(type),
      enabled: raw.enabled !== false && raw.enabled !== 'false' && raw.enabled !== 0,
      isDefault: raw.isDefault === true || raw.isDefault === 'true',
      currency: paymentMethodCurrency(raw.currency),
      displayOrder: Math.max(0, Math.floor(numOf(raw.displayOrder)) || index)
    };
    COMPANY_PAYMENT_METHOD_FIELDS.forEach(function (field) {
      method[field] = strOf(raw[field]).trim().slice(0, field === 'paymentUrl' ? 1200 : 1000);
    });
    method.bankRegion = normalizePaymentMethodBankRegion(raw.bankRegion);
    return method;
  }
  function normalizeCompanyPaymentMethods(rawMethods) {
    if (!Array.isArray(rawMethods)) return [];
    var methods = [];
    var seenIds = {};
    rawMethods.forEach(function (raw, index) {
      var method = normalizePaymentMethodRecord(raw, index);
      if (!method) return;
      if (seenIds[method.id]) method.id = method.id + '_' + (index + 1);
      seenIds[method.id] = true;
      methods.push(method);
    });
    methods.sort(function (left, right) {
      if (left.displayOrder !== right.displayOrder) return left.displayOrder - right.displayOrder;
      return paymentMethodLabel(left).localeCompare(paymentMethodLabel(right));
    });
    var defaultSeen = false;
    methods.forEach(function (method, index) {
      method.displayOrder = index;
      if (method.isDefault && !defaultSeen) defaultSeen = true;
      else method.isDefault = false;
    });
    return methods;
  }
  function normalizeInvoicePaymentMethods(rawMethods) {
    if (!Array.isArray(rawMethods)) return [];
    var methods = [];
    rawMethods.forEach(function (raw, index) {
      var method = normalizePaymentMethodRecord(raw, index);
      if (method) methods.push(method);
    });
    methods.sort(function (left, right) {
      if (left.displayOrder !== right.displayOrder) return left.displayOrder - right.displayOrder;
      return paymentMethodLabel(left).localeCompare(paymentMethodLabel(right));
    });
    return methods;
  }
  function paymentMethodLabel(method) {
    return strOf(method && method.label).trim() || paymentMethodTypeLabel(method && method.type);
  }
  function paymentMethodSnapshot(method) {
    var snapshot = {
      id: method.id,
      type: method.type,
      label: paymentMethodLabel(method),
      currency: method.currency,
      isDefault: method.isDefault === true,
      displayOrder: method.displayOrder
    };
    COMPANY_PAYMENT_METHOD_FIELDS.forEach(function (field) {
      snapshot[field] = strOf(method[field]);
    });
    return snapshot;
  }
  function selectedInvoicePaymentMethods() {
    var methods = companyDetails().paymentMethods.filter(function (method) { return method.enabled; });
    var configuredIds = DB.settings.invoicePaymentMethodIds;
    if (!Array.isArray(configuredIds)) return methods;
    return methods.filter(function (method) { return configuredIds.indexOf(method.id) !== -1; });
  }
  function invoicePaymentMethodSnapshot() {
    return selectedInvoicePaymentMethods().map(paymentMethodSnapshot);
  }
  function paymentMethodsForInvoice(invoice) {
    /* A sent invoice keeps the methods it was saved with. Drafts follow the
       current Settings selection until they are saved again. Old invoices
       without a snapshot fall back to the current selection. */
    if (invoice && invoice.status !== 'draft' && invoice.paymentMethodsCaptured) {
      return Array.isArray(invoice.paymentMethods) ? invoice.paymentMethods : [];
    }
    return selectedInvoicePaymentMethods();
  }
  function paymentMethodPaymentUrl(method) {
    var url = strOf(method && method.paymentUrl).trim();
    return /^https:\/\/[^\s]+$/i.test(url) ? url : '';
  }
  function maskedPaymentAccount(value) {
    var cleanValue = strOf(value).replace(/\s+/g, '');
    if (!cleanValue) return '';
    if (cleanValue.length <= 4) return cleanValue;
    return 'ending ' + cleanValue.slice(-4);
  }
  function paymentMethodSettingsSummary(method) {
    if (!method) return '';
    if (method.type === 'bank-transfer') {
      return [method.bankName, method.accountHolder, maskedPaymentAccount(method.accountNumber || method.iban)]
        .filter(function (part) { return !!part; }).join(' · ');
    }
    if (method.type === 'interac-e-transfer') {
      return [method.interacEmail, method.interacPhone].filter(function (part) { return !!part; }).join(' · ');
    }
    if (method.type === 'credit-card-link') {
      var url = paymentMethodPaymentUrl(method);
      return url ? url.replace(/^https:\/\//i, '').split('/')[0] : 'No payment link set';
    }
    if (method.type === 'cheque') return method.chequePayableTo;
    if (method.type === 'cash') return strOf(method.instructions).split('\n')[0];
    return strOf(method.instructions).split('\n')[0];
  }
  function paymentMethodRows(method) {
    var rows = [];
    function addRow(label, value) {
      var cleanValue = strOf(value).trim();
      if (cleanValue) rows.push({ label: label, value: cleanValue });
    }
    if (!method) return rows;
    if (method.type === 'bank-transfer') {
      addRow('Bank region', paymentMethodBankRegionLabel(method.bankRegion));
      addRow('Payee', method.payeeName);
      addRow('Bank', method.bankName);
      addRow('Account holder', method.accountHolder);
      addRow('Account number', method.accountNumber);
      addRow('Transit number', method.transitNumber);
      addRow('Institution number', method.institutionNumber);
      addRow('Designation number', method.designationNumber);
      addRow('Routing number', method.routingNumber);
      addRow('IBAN', method.iban);
      addRow('SWIFT / BIC', method.swift);
      addRow('Sort code', method.sortCode);
      addRow('BSB', method.bsb);
      addRow('Branch address', method.branchAddress);
    } else if (method.type === 'interac-e-transfer') {
      addRow('Payee', method.payeeName);
      addRow('Email', method.interacEmail);
      addRow('Phone', method.interacPhone);
    } else if (method.type === 'credit-card-link') {
      addRow('Payment link', method.paymentUrl);
    } else if (method.type === 'cheque') {
      addRow('Payable to', method.chequePayableTo);
    } else if (method.type === 'cash') {
      addRow('Payee', method.payeeName);
    } else {
      addRow('Payee', method.payeeName);
    }
    addRow('Instructions', method.instructions);
    addRow('Notes', method.notes);
    return rows;
  }
  function invoiceRoleFromBrandKind(kind) {
    var normalizedKind = strOf(kind).toLowerCase();
    if (normalizedKind.indexOf('product') !== -1) return 'product';
    if (normalizedKind.indexOf('logo') !== -1) return 'company';
    return 'additional';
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
    var province = normalizeProvinceValue(addressSource.state, addressSource.country);
    var country = normalizeCountryValue(addressSource.country);
    var cityProvincePostal = cityRegionPostalLine(addressSource.city, province, addressSource.postal);
    var addressLines = [addressSource.address, cityProvincePostal, country]
      .map(function (line) { return strOf(line).trim(); })
      .filter(function (line) { return !!line; });
    var invoiceLogos = normalizeInvoiceLogos(invoicing);
    var primaryLogo = invoiceLogos.filter(function (logo) {
      return logo.enabled && logo.role === 'company' && logo.placement === 'header-left';
    })[0] || invoiceLogos.filter(function (logo) { return logo.enabled; })[0] || null;
    return {
      hasProfile: hasLoadedCompanyProfile(),
      name: strOf(basic.legalName).trim() || strOf(basic.tradeName).trim() || strOf(_companyProfileObject && _companyProfileObject.name).trim(),
      displayTaxId: taxParts.join(' · '),
      primaryTaxNumber: strOf(primaryTax && primaryTax.taxNumber).trim(),
      taxRegistrationNumber: strOf(primaryTax && primaryTax.taxNumber).trim() || taxParts.join(' · '),
      taxRegistrationLabel: 'GST/HST Registration No.',
      email: strOf(billing.email).trim() || strOf(headquarters.email).trim() || strOf(weblinks.email).trim(),
      phone: strOf(headquarters.phone).trim(),
      website: strOf(weblinks.website).trim() || strOf(headquarters.website).trim() || strOf(basic.website).trim(),
      street: strOf(addressSource.address).trim(),
      city: strOf(addressSource.city).trim(),
      province: province,
      postal: strOf(addressSource.postal).trim(),
      country: country,
      addressLines: addressLines,
      address: joinAddressParts([addressSource.address, cityProvincePostal, country]),
      logoUrl: primaryLogo ? primaryLogo.url : '',
      logoName: primaryLogo ? primaryLogo.name : '',
      invoiceLogos: invoiceLogos,
      brandAssets: normalizeCompanyBrandAssets(data.brandAssets),
      paymentMethods: normalizeCompanyPaymentMethods(invoicing.paymentMethods),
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
    var openAppButton = el('rbi-btn-open-company-app');
    if (linkButton) linkButton.disabled = !writable || select.value === linkedId;
    if (syncButton) syncButton.disabled = !writable || !linkedId;
    if (unlinkButton) unlinkButton.disabled = !writable || !linkedId;
    if (openAppButton) openAppButton.disabled = !linkedId;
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
    if (DB && DB.invoices.length === 0 && _loadedRawInvoiceCount > 0 && !_emptyInvoiceSaveApproved) {
      if (!_warnedEmptyInvoiceSave) {
        _warnedEmptyInvoiceSave = true;
        if (typeof console !== 'undefined' && console.error) {
          console.error('[RBI] Blocked an empty save because ' + _loadedRawInvoiceCount + ' saved invoices were detected at load.');
        }
        if (typeof tool.notify === 'function') {
          tool.notify('Existing invoices were detected but are not loaded. Saving was blocked so the record is not overwritten.', 'error');
        }
      }
      return;
    }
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
  function updateInvoicePasteButtonVisibility() {
    var pasteButton = el('rbi-btn-paste-invoice');
    if (pasteButton) pasteButton.style.display = (canWrite() && !_editInvoiceId) ? '' : 'none';
  }
  function applyPermissions() {
    var writable = canWrite();
    var admin = canAdmin();
    var shell = el('rbi-shell');
    if (shell) {
      shell.classList.toggle('rbi-ro', !writable);
      shell.classList.toggle('rbi-readonly-view', !writable);
      shell.classList.toggle('rbi-admin-mode', admin);
    }
    renderDeveloperTools();
    updateInvoicePasteButtonVisibility();
    ['rbi-backdrop', 'rbi-cu-backdrop', 'rbi-email-backdrop', 'rbi-bulk-email-backdrop', 'rbi-data-backdrop'].forEach(function (backdropId) {
      var backdrop = el(backdropId);
      if (backdrop) backdrop.classList.toggle('rbi-readonly-view', !writable);
    });
    var banner = el('rbi-lock-banner');
    if (banner) banner.style.display = writable ? 'none' : 'block';
    var inputs = document.querySelectorAll('.rbi-input');
    var listSearchFilterIds = ['rbi-cu-search', 'rbi-cu-status-filter', 'rbi-inv-search', 'rbi-inv-year', 'rbi-inv-filter', 'rbi-inv-sort', 'rbi-rep-year', 'rbi-rep-currency'];
    for (var i = 0; i < inputs.length; i++) {
      if (listSearchFilterIds.indexOf(inputs[i].id) === -1) inputs[i].disabled = !writable;
    }
    el('rbi-inv-minimum').disabled = !writable;
    el('rbi-inv-negotiated').disabled = !writable;
    el('rbi-cu-use-default').disabled = !writable;
    var priceInputs = document.querySelectorAll('.rbi-px-input');
    for (var j = 0; j < priceInputs.length; j++) priceInputs[j].disabled = !canAdmin();
    var customerPriceInputs = document.querySelectorAll('.rbi-cux-input');
    for (var k = 0; k < customerPriceInputs.length; k++) customerPriceInputs[k].disabled = !writable;
    var paymentMethodToggles = document.querySelectorAll('[data-invoice-payment-method-id]');
    for (var m = 0; m < paymentMethodToggles.length; m++) {
      paymentMethodToggles[m].disabled = !writable || paymentMethodToggles[m].getAttribute('data-method-enabled') !== 'true';
    }
    var designSoftness = el('rbi-st-design-softness');
    if (designSoftness) designSoftness.disabled = !writable;
    renderModalActions();
    renderSettingsProfilePicker();
  }

  /* ── Rendering ── */
  function renderAll() {
    renderTabs();
    renderStats();
    renderInvoices();
    renderReports();
    renderCustomers();
    renderPricing();
    renderExampleBox();
    renderSettings();
    applyPermissions();
    renderNavCounts();
    tool.resize();
  }

  function renderTabs() {
    var buttons = document.querySelectorAll('#rbi-tabs [data-tab]');
    var panes = document.querySelectorAll('.rbi-pane');
    for (var i = 0; i < buttons.length; i++) {
      var isActive = buttons[i].getAttribute('data-tab') === DB.ui.tab;
      buttons[i].classList.toggle('active', isActive);
      buttons[i].classList.toggle('is-active', isActive);
    }
    for (var j = 0; j < panes.length; j++) {
      panes[j].classList.toggle('active', panes[j].id === 'pane-' + DB.ui.tab);
    }
    var pageMeta = {
      invoices: ['Invoices', 'Every invoice for this billing relationship, grouped by year.'],
      customers: ['Customers', 'Customer records from customers-uniconbaseapps. Only active customers can be selected on an invoice; switch the status filter to review the others.'],
      reports: ['Reports', 'Monthly revenue and invoice amount for the selected year and currency, with month-over-month change.'],
      pricing: ['Pricing agreement', 'The revenue waterfall used for every new invoice. Existing invoices keep their issued rates.'],
      settings: ['Settings', 'Company identity from the linked CompanyProfile, plus the invoice defaults stored in this record.']
    };
    var meta = pageMeta[DB.ui.tab] || pageMeta.invoices;
    var titleEl = el('rbi-page-title');
    if (titleEl) titleEl.textContent = meta[0];
    var subEl = el('rbi-page-sub');
    if (subEl) subEl.textContent = meta[1];
  }

  function invoiceSubtotalAmount(invoice) {
    if (!invoice) return 0;
    return invoice.subtotal !== undefined && invoice.subtotal !== null
      ? numOf(invoice.subtotal)
      : round2(numOf(invoice.fee) + numOf(invoice.extraTotal));
  }

  function renderStats() {
    var invoices = DB.invoices;
    var invoicedCharges = 0;
    var collectedTotal = 0;
    var outstandingTotal = 0;
    var notSentCount = 0;
    var overdueCount = 0;
    var today = todayIso();
    var activeCount = 0;
    invoices.forEach(function (inv) {
      if (inv.status === 'void') return;
      activeCount++;
      invoicedCharges = round2(invoicedCharges + invoiceSubtotalAmount(inv));
      if (inv.status === 'paid') collectedTotal += inv.total;
      if (inv.status === 'sent') {
        outstandingTotal += inv.total;
        var invoiceDueDate = dueDateForInvoice(inv);
        if (invoiceDueDate && invoiceDueDate < today) overdueCount++;
      }
      if (inv.status === 'draft') notSentCount++;
    });
    var statsEl = el('rbi-stats');
    if (!statsEl) return;
    statsEl.innerHTML =
      '<div class="rbi-stat"><div class="rbi-stat-label">Invoiced charges</div><div class="rbi-stat-value rbi-stat-accent">' + fmtMoney(invoicedCharges, DB.settings.currency) + '</div><div class="rbi-stat-hint">Before tax · all ' + activeCount + (activeCount === 1 ? ' invoice' : ' invoices') + '</div></div>' +
      '<div class="rbi-stat"><div class="rbi-stat-label">Outstanding</div><div class="rbi-stat-value">' + fmtMoney(outstandingTotal, DB.settings.currency) + '</div><div class="rbi-stat-hint">' + (overdueCount ? overdueCount + ' overdue' : 'Nothing overdue') + '</div></div>' +
      '<div class="rbi-stat"><div class="rbi-stat-label">Collected</div><div class="rbi-stat-value">' + fmtMoney(collectedTotal, DB.settings.currency) + '</div><div class="rbi-stat-hint">Paid invoices</div></div>' +
      '<div class="rbi-stat"><div class="rbi-stat-label">Not sent</div><div class="rbi-stat-value">' + notSentCount + '</div><div class="rbi-stat-hint">Saved, not emailed</div></div>';
  }

  function invoiceStatusLabel(status) {
    if (status === 'draft') return 'Not sent';
    if (status === 'sent') return 'Sent';
    if (status === 'paid') return 'Paid';
    if (status === 'void') return 'Void';
    return status || 'Not sent';
  }
  function statusChipHtml(status) {
    return '<span class="rbi-status st-' + escHtml(status) + '">' + escHtml(invoiceStatusLabel(status)) + '</span>';
  }

  function invoiceYearOf(inv) {
    var month = strOf(inv.month);
    if (month.length >= 4) return month.slice(0, 4);
    return strOf(inv.issuedAt).slice(0, 4) || 'Other';
  }
  function invoiceSearchBlob(inv) {
    var lineText = (inv.lineItems || []).map(function (line) { return line.description; }).join(' ');
    return [inv.number, inv.customerName, monthLabel(inv.month), inv.notes,
      invoiceModeLabel(inv, false), lineText,
      (inv.customerEmails || []).join(' '), (inv.emailRecipients || []).join(' '),
      inv.customerProvince, inv.customerCountry,
      inv.revenue, inv.fee, inv.total, inv.status, invoiceStatusLabel(inv.status)].join(' ').toLowerCase();
  }
  function populateInvoiceYears() {
    var select = el('rbi-inv-year');
    if (!select) return;
    var years = {};
    DB.invoices.forEach(function (inv) {
      var year = invoiceYearOf(inv);
      if (year) years[year] = true;
    });
    var list = Object.keys(years).sort().reverse();
    var selected = DB.ui.invoiceYear;
    var html = '<option value="all">All years</option>' + list.map(function (year) {
      return '<option value="' + escHtml(year) + '">' + escHtml(year) + '</option>';
    }).join('');
    select.innerHTML = html;
    if (selected && selected !== 'all' && years[selected]) select.value = selected;
    else select.value = 'all';
    DB.ui.invoiceYear = select.value || 'all';
  }
  function invoiceSortKey(inv) {
    if (invoiceBillingMode(inv) === 'standard') return strOf(inv.issuedAt);
    return strOf(inv.month) || strOf(inv.issuedAt);
  }
  function invoiceSortValue(a, b) {
    var aKey = invoiceSortKey(a);
    var bKey = invoiceSortKey(b);
    switch (DB.ui.invoiceSort) {
      case 'oldest': return aKey < bKey ? -1 : (aKey > bKey ? 1 : 0);
      case 'total': return b.total - a.total;
      case 'customer': return a.customerName.toLowerCase() < b.customerName.toLowerCase() ? -1 : 1;
      default: return aKey > bKey ? -1 : (aKey < bKey ? 1 : 0);
    }
  }
  function buildInvoiceTableRowHtml(inv) {
    var customerName = inv.customerName || 'No customer';
    var mode = invoiceBillingMode(inv);
    var isStandard = mode === 'standard';
    var isSelected = !!_selectedInvoiceIds[inv.id];
    return '<tr class="rbi-inv-row' + (isSelected ? ' is-selected' : '') + '" data-act="inv-open" data-id="' + escHtml(inv.id) + '">' +
      '<td data-label="Invoice"><input type="checkbox" class="rbi-select-check" data-act="inv-select" data-id="' + escHtml(inv.id) + '" aria-label="Select invoice ' + escHtml(inv.number || 'Unnumbered') + '"' + (isSelected ? ' checked' : '') + '><span class="rbi-inv-no">' + escHtml(inv.number || 'Unnumbered') + '</span><span class="rbi-mode-badge" data-mode="' + mode + '">' + escHtml(invoiceModeLabel(inv, true)) + '</span></td>' +
      '<td data-label="Customer"><div class="rbi-inv-customer" title="' + escHtml(customerName) + '">' + escHtml(customerName) + '</div></td>' +
      '<td data-label="Month" class="rbi-inv-month">' + escHtml(isStandard ? 'Itemized' : monthLabel(inv.month)) + '</td>' +
      '<td data-label="Revenue" class="rbi-num">' + (isStandard ? '-' : fmtMoney(inv.revenue, inv.currency)) + '</td>' +
      '<td data-label="Fee" class="rbi-num">' + (isStandard ? '-' : fmtMoney(inv.fee, inv.currency)) + '</td>' +
      '<td data-label="Total" class="rbi-num rbi-inv-total">' + fmtMoney(inv.total, inv.currency) + '</td>' +
      '<td data-label="Status">' + statusChipHtml(inv.status) + '</td>' +
      '<td data-label="Due" class="rbi-inv-month">' + escHtml(fmtDate(dueDateForInvoice(inv))) + '</td>' +
      '<td data-label="Actions"><div class="rbi-inv-actions">' +
        '<button type="button" class="rbi-iconbtn" data-act="inv-print" data-id="' + escHtml(inv.id) + '" title="Print / save as PDF">' +
          '<svg class="rbi-ico"><use href="#rbi-i-printer"></use></svg></button>' +
        '<button type="button" class="rbi-iconbtn" data-act="inv-email" data-id="' + escHtml(inv.id) + '" title="Email to customer">' +
          '<svg class="rbi-ico"><use href="#rbi-i-mail"></use></svg></button>' +
      '</div></td>' +
    '</tr>';
  }
  function renderInvoiceListTotals(invoices) {
    var regularTotal = 0;
    var taxTotal = 0;
    var grandTotal = 0;
    var countedInvoices = 0;
    var voidInvoices = 0;
    (invoices || []).forEach(function (inv) {
      if (inv.status === 'void') {
        voidInvoices++;
        return;
      }
      var invoiceSubtotal = invoiceSubtotalAmount(inv);
      var invoiceTaxes = invoiceTaxComponents(inv, invoiceSubtotal);
      var invoiceTaxAmount = invoiceTaxes.length
        ? invoiceTaxes.reduce(function (sum, component) { return round2(sum + numOf(component.amount)); }, 0)
        : numOf(inv.taxAmount);
      regularTotal = round2(regularTotal + invoiceSubtotal);
      taxTotal = round2(taxTotal + invoiceTaxAmount);
      grandTotal = round2(grandTotal + numOf(inv.total));
      countedInvoices++;
    });
    var currency = DB.settings.currency;
    var regularEl = el('rbi-inv-regular-total');
    var taxEl = el('rbi-inv-tax-total');
    var grandEl = el('rbi-inv-grand-total');
    if (regularEl) regularEl.textContent = fmtMoney(regularTotal, currency);
    if (taxEl) taxEl.textContent = fmtMoney(taxTotal, currency);
    if (grandEl) grandEl.textContent = fmtMoney(grandTotal, currency);
    var noteEl = el('rbi-inv-totals-note');
    if (noteEl) {
      var note = countedInvoices + (countedInvoices === 1 ? ' invoice' : ' invoices');
      if (voidInvoices) note += ' - ' + voidInvoices + ' void excluded';
      noteEl.textContent = note;
    }
  }

  function selectedInvoices() {
    return DB.invoices.filter(function (invoice) { return !!_selectedInvoiceIds[invoice.id]; });
  }
  function toggleInvoiceSelection(invoiceId) {
    if (!invoiceId || !findInvoiceById(invoiceId)) return;
    var isSelected = !!_selectedInvoiceIds[invoiceId];
    if (isSelected) delete _selectedInvoiceIds[invoiceId];
    else _selectedInvoiceIds[invoiceId] = true;
    var checkboxes = document.querySelectorAll('.rbi-select-check');
    for (var index = 0; index < checkboxes.length; index++) {
      if (checkboxes[index].getAttribute('data-id') !== invoiceId) continue;
      checkboxes[index].checked = !isSelected;
      var row = checkboxes[index].closest ? checkboxes[index].closest('.rbi-inv-row') : null;
      if (row && row.classList) row.classList.toggle('is-selected', !isSelected);
      break;
    }
    renderInvoiceBulkBar();
  }
  function selectInvoicePage() {
    _pageInvoiceIds.forEach(function (invoiceId) { _selectedInvoiceIds[invoiceId] = true; });
    renderInvoices();
  }
  function selectAllInvoices() {
    _filteredInvoiceIds.forEach(function (invoiceId) { _selectedInvoiceIds[invoiceId] = true; });
    renderInvoices();
  }
  function clearInvoiceSelection() {
    _selectedInvoiceIds = {};
    renderInvoices();
  }
  function renderInvoiceBulkBar() {
    var bar = el('rbi-inv-bulkbar');
    if (!bar) return;
    var selectionCount = selectedInvoices().length;
    bar.style.display = DB.invoices.length ? 'flex' : 'none';
    var countEl = el('rbi-inv-selected-count');
    if (countEl) countEl.textContent = selectionCount + ' selected';
    var actionIds = ['rbi-inv-export-csv', 'rbi-inv-export-pdf', 'rbi-inv-email-selected'];
    actionIds.forEach(function (id) {
      var button = el(id);
      if (button) button.disabled = selectionCount === 0 || (id === 'rbi-inv-email-selected' && !canWrite());
    });
    var selectPageButton = el('rbi-inv-select-page');
    if (selectPageButton) selectPageButton.disabled = !_pageInvoiceIds.length;
    var selectAllButton = el('rbi-inv-select-all');
    if (selectAllButton) selectAllButton.disabled = !_filteredInvoiceIds.length;
  }

  function selectedInvoicesChronological() {
    return selectedInvoices().slice().sort(function (a, b) {
      var dateCompare = invoiceSortKey(a).localeCompare(invoiceSortKey(b));
      if (dateCompare) return dateCompare;
      return strOf(a.number).localeCompare(strOf(b.number));
    });
  }
  function csvCell(value) {
    return '"' + strOf(value).replace(/"/g, '""') + '"';
  }
  function invoiceLineItemSummary(invoice) {
    return (invoice.lineItems || []).map(function (line) {
      var description = strOf(line.description) || 'Item';
      if (invoiceBillingMode(invoice) === 'standard') {
        return description + ' (' + (numOf(line.quantity) || 1) + ' x ' + fmtMoneyPlain(numOf(line.unitPrice), invoice.currency) + ')';
      }
      return description + ' (' + fmtMoneyPlain(numOf(line.amount), invoice.currency) + ')';
    }).join(' | ');
  }
  function buildSelectedInvoicesCsv(invoices) {
    var header = [
      'Invoice', 'Issue date', 'Due date', 'Status', 'Invoice type', 'Customer', 'Email',
      'Currency', 'Revenue', 'Fee', 'Support', 'Line items', 'Subtotal', 'Tax', 'Total', 'Notes'
    ];
    var rows = invoices.map(function (invoice) {
      return [
        invoice.number || 'Unnumbered',
        invoice.issuedAt || '',
        dueDateForInvoice(invoice),
        invoiceStatusLabel(invoice.status),
        invoiceModeLabel(invoice, false),
        invoice.customerName || '',
        invoice.customerEmail || '',
        invoice.currency || '',
        invoice.revenue,
        invoice.fee,
        invoice.supportTypeFee,
        invoiceLineItemSummary(invoice),
        invoiceSubtotalAmount(invoice),
        invoice.taxAmount,
        invoice.total,
        invoice.notes || ''
      ].map(csvCell).join(',');
    });
    return '\ufeff' + header.map(csvCell).join(',') + '\n' + rows.join('\n');
  }
  function downloadBlobFile(fileName, blob) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }
  function dataUrlToBlob(dataUrl) {
    var parts = strOf(dataUrl).split(',');
    var mimeMatch = parts[0].match(/^data:([^;]+)/);
    var mimeType = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    var binary = atob(parts[1] || '');
    var bytes = new Uint8Array(binary.length);
    for (var index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    return new Blob([bytes], { type: mimeType });
  }
  function exportSelectedInvoicesCsv() {
    var invoices = selectedInvoicesChronological();
    if (!invoices.length) {
      tool.notify('Select at least one invoice to export.', 'warning');
      return;
    }
    downloadBlobFile('invoices-' + todayIso() + '.csv',
      new Blob([buildSelectedInvoicesCsv(invoices)], { type: 'text/csv;charset=utf-8' }));
    tool.notify('Exported ' + invoices.length + ' invoice' + (invoices.length === 1 ? '' : 's') + ' to CSV.', 'success');
  }
  function downloadSelectedInvoicesPdf() {
    var invoices = selectedInvoicesChronological();
    if (!invoices.length) {
      tool.notify('Select at least one invoice to download.', 'warning');
      return;
    }
    if (_bulkPdfBusy) return;
    if (!requireCompanyProfile()) return;
    _bulkPdfBusy = true;
    var button = el('rbi-inv-export-pdf');
    if (button) button.disabled = true;
    tool.notify('Preparing a combined PDF for ' + invoices.length + ' invoice' + (invoices.length === 1 ? '' : 's') + '...', 'info');
    buildInvoicesPdfDataUrl(invoices, function (pdfError, pdfDataUrl) {
      _bulkPdfBusy = false;
      renderInvoiceBulkBar();
      if (pdfError || !pdfDataUrl) {
        tool.notify('The combined PDF could not be prepared. ' + errorText(pdfError), 'error');
        return;
      }
      downloadBlobFile('invoices-' + todayIso() + '.pdf', dataUrlToBlob(pdfDataUrl));
      tool.notify('Combined PDF downloaded with ' + invoices.length + ' invoice' + (invoices.length === 1 ? '' : 's') + '.', 'success');
    });
  }

  function renderInvoices() {
    var searchEl = el('rbi-inv-search');
    var filterEl = el('rbi-inv-filter');
    var sortEl = el('rbi-inv-sort');
    var searchText = searchEl ? strOf(searchEl.value).trim().toLowerCase() : '';
    var statusFilter = filterEl ? filterEl.value : 'all';
    DB.ui.filter = statusFilter;
    if (sortEl) DB.ui.invoiceSort = sortEl.value;
    populateInvoiceYears();
    var yearFilter = DB.ui.invoiceYear;
    var list = DB.invoices.slice().filter(function (inv) {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false;
      if (yearFilter !== 'all' && invoiceYearOf(inv) !== yearFilter) return false;
      return !searchText || invoiceSearchBlob(inv).indexOf(searchText) !== -1;
    }).sort(invoiceSortValue);

    renderInvoiceListTotals(list);

    var pageSize = 12;
    var page = clampPage(DB.ui.invoicePage, list.length, pageSize);
    DB.ui.invoicePage = page;
    var pageItems = list.slice((page - 1) * pageSize, page * pageSize);
    _filteredInvoiceIds = list.map(function (invoice) { return invoice.id; });
    _pageInvoiceIds = pageItems.map(function (invoice) { return invoice.id; });
    Object.keys(_selectedInvoiceIds).forEach(function (invoiceId) {
      if (!findInvoiceById(invoiceId)) delete _selectedInvoiceIds[invoiceId];
    });

    var rowsHtml = '';
    var runningYear = '';
    pageItems.forEach(function (inv) {
      var year = invoiceYearOf(inv);
      if (year !== runningYear) {
        var yearItems = list.filter(function (item) { return invoiceYearOf(item) === year; });
        var yearCurrencies = {};
        var yearTotal = yearItems.reduce(function (sum, item) {
          yearCurrencies[item.currency] = true;
          return round2(sum + item.total);
        }, 0);
        var yearCurrencyList = Object.keys(yearCurrencies);
        var yearTotalText = yearCurrencyList.length === 1 ? fmtMoney(yearTotal, yearCurrencyList[0]) : 'Mixed currencies';
        rowsHtml += '<tr class="rbi-igroup"><td colspan="9">' + escHtml(year) + ' · ' +
          yearItems.length + (yearItems.length === 1 ? ' invoice' : ' invoices') + ' · ' +
          yearTotalText + '</td></tr>';
        runningYear = year;
      }
      rowsHtml += buildInvoiceTableRowHtml(inv);
    });
    var body = el('rbi-inv-table-body');
    if (body) body.innerHTML = rowsHtml;

    var countEl = el('rbi-inv-count');
    if (countEl) {
      countEl.textContent = list.length === DB.invoices.length
        ? list.length + (list.length === 1 ? ' invoice' : ' invoices')
        : list.length + ' of ' + DB.invoices.length + ' invoices';
    }
    var totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    var pageInfo = el('rbi-inv-pageinfo');
    if (pageInfo) pageInfo.textContent = 'Page ' + page + ' of ' + totalPages;
    var prev = el('rbi-inv-prev');
    var next = el('rbi-inv-next');
    if (prev) prev.disabled = page <= 1;
    if (next) next.disabled = page >= totalPages;
    var pager = el('rbi-inv-pager');
    if (pager) pager.style.display = list.length > pageSize ? '' : 'none';
    renderInvoiceBulkBar();

    var hasInvoices = DB.invoices.length > 0;
    var card = el('rbi-inv-card');
    if (card) card.style.display = hasInvoices ? '' : 'none';
    var emptyEl = el('rbi-inv-empty');
    if (emptyEl) {
      emptyEl.style.display = (hasInvoices && list.length) ? 'none' : 'block';
      var titleEl = emptyEl.querySelector ? emptyEl.querySelector('.rbi-empty-title') : null;
      var subEl = emptyEl.querySelector ? emptyEl.querySelector('.rbi-empty-sub') : null;
      if (titleEl) titleEl.textContent = hasInvoices ? 'No invoices match these filters' : 'No invoices yet';
      if (subEl) {
        subEl.textContent = hasInvoices
          ? 'Adjust the search, year or status filters to see more invoices.'
          : 'Create the first invoice. The fee is calculated from the monthly ticket revenue using the pricing agreement.';
      }
    }
  }

  /* ── Reports ──
     Monthly revenue and invoice amount for one year and currency. Report
     currencies are kept separate because adding CAD to USD would produce a
     meaningless total. Void invoices never contribute to reported activity. */
  function reportMonthKey(invoice) {
    var month = strOf(invoice && invoice.month);
    if (/^\d{4}-\d{2}/.test(month)) return month.slice(0, 7);
    var issuedAt = strOf(invoice && invoice.issuedAt);
    if (/^\d{4}-\d{2}/.test(issuedAt)) return issuedAt.slice(0, 7);
    return '';
  }
  function reportYears() {
    var years = {};
    DB.invoices.forEach(function (invoice) {
      var monthKey = reportMonthKey(invoice);
      if (monthKey) years[monthKey.slice(0, 4)] = true;
    });
    var list = Object.keys(years).sort().reverse();
    if (!list.length) list.push(String(new Date().getFullYear()));
    return list;
  }
  function reportCurrenciesForYear(year) {
    var currencies = [];
    var seen = {};
    DB.invoices.forEach(function (invoice) {
      if (invoice.status === 'void') return;
      if (reportMonthKey(invoice).slice(0, 4) !== year) return;
      var currency = validCurrency(invoice.currency);
      if (seen[currency]) return;
      seen[currency] = true;
      currencies.push(currency);
    });
    if (!currencies.length) currencies.push(DB.settings.currency);
    return currencies;
  }
  function selectedReportYear(years) {
    var selectedYear = strOf(DB.ui.reportYear);
    if (years.indexOf(selectedYear) === -1) {
      var currentYear = String(new Date().getFullYear());
      selectedYear = years.indexOf(currentYear) !== -1 ? currentYear : years[0];
    }
    DB.ui.reportYear = selectedYear;
    return selectedYear;
  }
  function selectedReportCurrency(currencies) {
    var selectedCurrency = strOf(DB.ui.reportCurrency);
    if (currencies.indexOf(selectedCurrency) === -1) {
      selectedCurrency = currencies.indexOf(DB.settings.currency) !== -1 ? DB.settings.currency : currencies[0];
    }
    DB.ui.reportCurrency = selectedCurrency;
    return selectedCurrency;
  }
  function reportBuckets(currency) {
    var buckets = {};
    DB.invoices.forEach(function (invoice) {
      if (invoice.status === 'void') return;
      if (validCurrency(invoice.currency) !== currency) return;
      var monthKey = reportMonthKey(invoice);
      if (!monthKey) return;
      if (!buckets[monthKey]) buckets[monthKey] = { revenue: 0, invoiceAmount: 0, invoiceCount: 0 };
      var bucket = buckets[monthKey];
      bucket.revenue = round2(bucket.revenue + numOf(invoice.revenue));
      bucket.invoiceAmount = round2(bucket.invoiceAmount + numOf(invoice.total));
      bucket.invoiceCount++;
    });
    return buckets;
  }
  function reportRows(year, currency) {
    var buckets = reportBuckets(currency);
    function monthData(yearNumber, monthIndex) {
      var monthKey = String(yearNumber) + '-' + String(monthIndex + 1).padStart(2, '0');
      return buckets[monthKey] || { revenue: 0, invoiceAmount: 0, invoiceCount: 0 };
    }
    var yearNumber = parseInt(year, 10) || new Date().getFullYear();
    var previousMonth = monthData(yearNumber - 1, 11);
    var rows = [];
    for (var monthIndex = 0; monthIndex < 12; monthIndex++) {
      var currentMonth = monthData(yearNumber, monthIndex);
      rows.push({
        monthIndex: monthIndex,
        fullLabel: MONTH_NAMES[monthIndex] + ' ' + yearNumber,
        shortLabel: MONTH_NAMES[monthIndex].slice(0, 3),
        revenue: currentMonth.revenue,
        invoiceAmount: currentMonth.invoiceAmount,
        invoiceCount: currentMonth.invoiceCount,
        previousRevenue: previousMonth.revenue,
        previousInvoiceAmount: previousMonth.invoiceAmount
      });
      previousMonth = currentMonth;
    }
    return rows;
  }
  function reportNiceMax(value) {
    var number = Math.max(0, numOf(value));
    if (number === 0) return 1;
    var magnitude = Math.pow(10, Math.floor(Math.log10(number)));
    var normalized = number / magnitude;
    var step = normalized <= 1 ? 1 : (normalized <= 2 ? 2 : (normalized <= 2.5 ? 2.5 : (normalized <= 5 ? 5 : 10)));
    return step * magnitude;
  }
  function reportCompactNumber(value) {
    var number = numOf(value);
    var absoluteNumber = Math.abs(number);
    if (absoluteNumber >= 1000000) {
      return (number / 1000000).toFixed(absoluteNumber >= 10000000 ? 0 : 1).replace(/\.0$/, '') + 'M';
    }
    if (absoluteNumber >= 1000) {
      return (number / 1000).toFixed(absoluteNumber >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'K';
    }
    return String(Math.round(number));
  }
  function reportDeltaHtml(currentValue, previousValue, currency) {
    if (numOf(currentValue) === 0 && numOf(previousValue) === 0) {
      return '<span class="rbi-rep-delta is-flat">No activity</span>';
    }
    var difference = round2(numOf(currentValue) - numOf(previousValue));
    if (difference === 0) return '<span class="rbi-rep-delta is-flat">No change</span>';
    var direction = difference > 0 ? 'up' : 'down';
    var amountText = (difference > 0 ? '+' : '') + fmtMoney(difference, currency);
    var percentText = numOf(previousValue) > 0
      ? (difference > 0 ? '+' : '') + ((difference / numOf(previousValue)) * 100).toFixed(1) + '%'
      : 'new';
    return '<span class="rbi-rep-delta is-' + direction + '">' + escHtml(amountText) + '</span>' +
      '<span class="rbi-rep-delta-pct is-' + direction + '">' + escHtml(percentText) + '</span>';
  }
  function reportChartPanelHtml(title, rows, values, currency, barClass) {
    var maximum = 0;
    values.forEach(function (value) { if (value > maximum) maximum = value; });
    var niceMaximum = reportNiceMax(maximum);
    var barsHtml = rows.map(function (row, index) {
      var value = values[index];
      var heightPercent = niceMaximum > 0 ? Math.max(0, (value / niceMaximum) * 100) : 0;
      var valueText = row.fullLabel + ': ' + fmtMoney(value, currency);
      return '<div class="rbi-rep-bar-slot" title="' + escHtml(valueText) + '" aria-label="' + escHtml(valueText) + '">' +
        '<div class="rbi-rep-bar-track"><div class="rbi-rep-bar ' + barClass + (value > 0 ? '' : ' is-zero') + '" style="height:' + heightPercent.toFixed(2) + '%"></div></div>' +
        '<span class="rbi-rep-bar-label">' + escHtml(row.shortLabel) + '</span>' +
      '</div>';
    }).join('');
    return '<div class="rbi-rep-chart-panel">' +
      '<div class="rbi-rep-chart-head">' +
        '<span class="rbi-rep-chart-title">' + escHtml(title) + '</span>' +
        '<span class="rbi-rep-chart-peak">Peak ' + escHtml(reportCompactNumber(maximum)) + ' ' + escHtml(currency) + '</span>' +
      '</div>' +
      '<div class="rbi-rep-chart-body">' +
        '<div class="rbi-rep-yaxis" aria-hidden="true">' +
          '<span>' + escHtml(reportCompactNumber(niceMaximum)) + '</span>' +
          '<span>' + escHtml(reportCompactNumber(niceMaximum / 2)) + '</span>' +
          '<span>0</span>' +
        '</div>' +
        '<div class="rbi-rep-plot">' +
          '<div class="rbi-rep-grid" aria-hidden="true"><span></span><span></span><span></span></div>' +
          '<div class="rbi-rep-bars" role="group" aria-label="' + escHtml(title) + '">' + barsHtml + '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }
  function renderReports() {
    var yearSelect = el('rbi-rep-year');
    var currencySelect = el('rbi-rep-currency');
    if (!yearSelect || !currencySelect) return;

    var years = reportYears();
    var year = selectedReportYear(years);
    var currencies = reportCurrenciesForYear(year);
    var currency = selectedReportCurrency(currencies);

    yearSelect.innerHTML = years.map(function (yearOption) {
      return '<option value="' + escHtml(yearOption) + '">' + escHtml(yearOption) + '</option>';
    }).join('');
    yearSelect.value = year;
    currencySelect.innerHTML = currencies.map(function (currencyOption) {
      return '<option value="' + escHtml(currencyOption) + '">' + escHtml(currencyOption) + '</option>';
    }).join('');
    currencySelect.value = currency;

    var rows = reportRows(year, currency);
    var totalRevenue = 0;
    var totalInvoiceAmount = 0;
    var invoiceCount = 0;
    var activeMonthCount = 0;
    rows.forEach(function (row) {
      totalRevenue = round2(totalRevenue + row.revenue);
      totalInvoiceAmount = round2(totalInvoiceAmount + row.invoiceAmount);
      invoiceCount += row.invoiceCount;
      if (row.invoiceCount > 0) activeMonthCount++;
    });
    var voidInvoiceCount = DB.invoices.filter(function (invoice) {
      return invoice.status === 'void' &&
        reportMonthKey(invoice).slice(0, 4) === year &&
        validCurrency(invoice.currency) === currency;
    }).length;
    var averageInvoiceAmount = invoiceCount ? round2(totalInvoiceAmount / invoiceCount) : 0;

    var periodEl = el('rbi-rep-period');
    if (periodEl) periodEl.textContent = 'January - December ' + year;
    var scopeEl = el('rbi-rep-sub');
    if (scopeEl) {
      scopeEl.textContent = currency + ' · ' + invoiceCount + (invoiceCount === 1 ? ' invoice' : ' invoices') +
        ' · ' + activeMonthCount + (activeMonthCount === 1 ? ' active month' : ' active months') +
        (voidInvoiceCount ? ' · ' + voidInvoiceCount + ' void excluded' : '');
    }

    var statsEl = el('rbi-rep-stats');
    if (statsEl) {
      statsEl.innerHTML =
        '<div class="rbi-stat"><div class="rbi-stat-label">Annual revenue</div><div class="rbi-stat-value rbi-stat-accent">' + fmtMoney(totalRevenue, currency) + '</div><div class="rbi-stat-hint">Customer ticket revenue for the year</div></div>' +
        '<div class="rbi-stat"><div class="rbi-stat-label">Annual invoice amount</div><div class="rbi-stat-value">' + fmtMoney(totalInvoiceAmount, currency) + '</div><div class="rbi-stat-hint">Includes tax</div></div>' +
        '<div class="rbi-stat"><div class="rbi-stat-label">Average invoice</div><div class="rbi-stat-value">' + fmtMoney(averageInvoiceAmount, currency) + '</div><div class="rbi-stat-hint">Across ' + invoiceCount + (invoiceCount === 1 ? ' invoice' : ' invoices') + '</div></div>' +
        '<div class="rbi-stat"><div class="rbi-stat-label">Invoices in period</div><div class="rbi-stat-value">' + invoiceCount + '</div><div class="rbi-stat-hint">' + activeMonthCount + (activeMonthCount === 1 ? ' month' : ' months') + ' with activity</div></div>';
    }

    var chartsEl = el('rbi-rep-charts');
    if (chartsEl) {
      chartsEl.innerHTML = invoiceCount
        ? reportChartPanelHtml('Monthly ticket revenue', rows, rows.map(function (row) { return row.revenue; }), currency, 'rbi-rep-bar-revenue') +
          reportChartPanelHtml('Monthly invoice amount', rows, rows.map(function (row) { return row.invoiceAmount; }), currency, 'rbi-rep-bar-invoice')
        : '<div class="rbi-rep-empty">No invoices for ' + escHtml(year) + ' in ' + escHtml(currency) + '. Choose another year or currency.</div>';
    }

    var countEl = el('rbi-rep-count');
    if (countEl) countEl.textContent = invoiceCount + (invoiceCount === 1 ? ' invoice' : ' invoices');
    var tableSubEl = el('rbi-rep-table-sub');
    if (tableSubEl) {
      tableSubEl.textContent = 'Month-over-month change. January compares with December ' + (parseInt(year, 10) - 1) + '.';
    }
    var tableBody = el('rbi-rep-table-body');
    if (!tableBody) return;
    if (!invoiceCount) {
      tableBody.innerHTML = '<tr class="rbi-rep-empty-row"><td colspan="6">No monthly activity for this period.</td></tr>';
      return;
    }
    tableBody.innerHTML = rows.map(function (row) {
      return '<tr' + (row.invoiceCount ? '' : ' class="rbi-rep-idle-row"') + '>' +
        '<td data-label="Month"><span class="rbi-rep-month">' + escHtml(row.fullLabel) + '</span></td>' +
        '<td data-label="Revenue" class="rbi-num">' + fmtMoney(row.revenue, currency) + '</td>' +
        '<td data-label="Revenue change" class="rbi-rep-change">' + reportDeltaHtml(row.revenue, row.previousRevenue, currency) + '</td>' +
        '<td data-label="Invoice amount" class="rbi-num">' + fmtMoney(row.invoiceAmount, currency) + '</td>' +
        '<td data-label="Invoice change" class="rbi-rep-change">' + reportDeltaHtml(row.invoiceAmount, row.previousInvoiceAmount, currency) + '</td>' +
        '<td data-label="Invoices" class="rbi-num">' + row.invoiceCount + '</td>' +
      '</tr>';
    }).join('');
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
          '<td data-label="Bracket">' + escHtml(b.label) + '</td>' +
          '<td data-label="Type"><span class="rbi-bd-capped">Minimum fee</span></td>' +
          '<td data-label="Minimum fee">' + minimumFeeCell + '</td>' +
          '<td data-label="Cumulative max" class="rbi-num-right">' + fmtMoney(cumulative[index], currency) + '</td>' +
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
          '<td data-label="Bracket">' + escHtml(b.label) + '</td>' +
          '<td data-label="Rate">' + rateCell + '</td>' +
          '<td data-label="Cap">' + capCell + '</td>' +
          '<td data-label="Cumulative max" class="rbi-num-right">' + fmtMoney(cumulative[index], currency) + '</td>' +
        '</tr>';
      }
      var negotiatedCell = admin
        ? '<input type="text" id="rbi-px-note" class="rbi-input rbi-px-input rbi-px-input-wide" placeholder="Custom - agreed per contract" value="' + escHtml(DB.pricing.negotiatedNote) + '">'
        : '<span class="rbi-ro-value">' + escHtml(DB.pricing.negotiatedNote || 'Custom - agreed per contract') + '</span>';
      return '<tr>' +
        '<td data-label="Bracket">' + escHtml(b.label) + '</td>' +
        '<td data-label="Type"><span class="rbi-bd-capped">Negotiated</span></td>' +
        '<td data-label="Agreed fee / notes" colspan="1">' + negotiatedCell + '</td>' +
        '<td data-label="Cumulative max" class="rbi-num-right">-</td>' +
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

  /* Customer cards are rendered by renderCustomers above from the CMS query. */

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

  function invoiceDesignPreviewStyle(design) {
    var tokens = invoiceDesignTokens(design);
    return 'font-family:' + tokens.fontStack + ';' +
      'font-size:' + design.fontSize + 'px;' +
      '--preview-accent:' + tokens.accent + ';' +
      '--preview-accent-strong:' + tokens.strong + ';' +
      '--preview-accent-soft:' + tokens.soft + ';' +
      '--preview-accent-line:' + tokens.line + ';';
  }
  function renderInvoiceDesignSwatches(design) {
    var container = el('rbi-design-swatches');
    if (!container) return;
    var writable = canWrite();
    container.innerHTML = INVOICE_ACCENT_PRESETS.map(function (preset) {
      var selected = preset.value.toLowerCase() === design.accentColor;
      return '<button type="button" class="rbi-color-swatch' + (selected ? ' is-selected' : '') + '"' +
        ' data-design-color="' + escHtml(preset.value) + '" title="' + escHtml(preset.label) + '"' +
        ' aria-label="' + escHtml(preset.label) + '"' + (writable ? '' : ' disabled') +
        ' style="--swatch:' + escHtml(preset.value) + '"></button>';
    }).join('');
  }
  function renderInvoiceDesignPreview() {
    var preview = el('rbi-design-preview');
    if (!preview) return;
    var design = normalizeInvoiceDesign(DB.settings && DB.settings.invoiceDesign);
    var previewCompanyName = companyDetails().name || 'Your company';
    var previewCurrency = escHtml(DB.settings.currency || 'CAD');
    var pageClass = 'rbi-design-preview-page' +
      (design.showSectionRules ? '' : ' no-rules');
    var tableClass = 'rbi-design-preview-table' + (design.zebraRows ? ' is-zebra' : '');
    preview.innerHTML = '<div class="' + pageClass + '" style="' + escHtml(invoiceDesignPreviewStyle(design)) + '">' +
      '<div class="rbi-design-preview-head">' +
        '<div><div class="rbi-design-preview-co">' + escHtml(previewCompanyName) + '</div>' +
        '<div class="rbi-design-preview-sub">Invoice address and contact details</div></div>' +
        '<div class="rbi-design-preview-doc">Invoice</div>' +
      '</div>' +
      '<div class="rbi-design-preview-meta">' +
        '<span><b>Issue date</b><em>01 Dec 2026</em></span>' +
        '<span><b>Due date</b><em>15 Dec 2026</em></span>' +
        '<span><b>Billing period</b><em>December 2026</em></span>' +
      '</div>' +
      '<div class="rbi-design-preview-bill">' +
        '<div><b>Billed to</b><em>Lakeside Cinemas Group</em></div>' +
        '<div class="rbi-design-preview-due"><b>Amount due</b><strong>' + previewCurrency + ' 1,780.00</strong></div>' +
      '</div>' +
      '<div class="' + tableClass + '">' +
        '<div class="rbi-design-preview-th"><span>Description</span><span>Amount</span></div>' +
        '<div class="rbi-design-preview-tr"><span>Software subscription - December 2026</span><span>' + previewCurrency + ' 1,530.00</span></div>' +
        '<div class="rbi-design-preview-tr"><span>Support - Premium</span><span>' + previewCurrency + ' 250.00</span></div>' +
      '</div>' +
      '<div class="rbi-design-preview-total"><span>Total due</span><strong>' + previewCurrency + ' 1,780.00</strong></div>' +
    '</div>';
  }
  function readInvoiceDesignFromForm(persistImmediately) {
    if (!canWrite()) return;
    DB.settings.invoiceDesign = normalizeInvoiceDesign({
      fontFamily: el('rbi-st-design-font').value,
      fontSize: numOf(el('rbi-st-design-size').value),
      accentColor: el('rbi-st-design-accent').value,
      colorSoftness: numOf(el('rbi-st-design-softness').value),
      zebraRows: el('rbi-st-design-zebra').checked,
      showSectionRules: el('rbi-st-design-rules').checked
    });
    if (persistImmediately === false) persist();
    else persistNow();
    renderInvoiceDesignSwatches(DB.settings.invoiceDesign);
    renderInvoiceDesignPreview();
  }
  function resetInvoiceDesign() {
    if (!canWrite()) return;
    DB.settings.invoiceDesign = normalizeInvoiceDesign(INVOICE_DESIGN_DEFAULT);
    persistNow();
    renderInvoiceDesignSettings();
    tool.notify('Invoice style reset to the standard design.', 'info');
  }
  function renderInvoiceDesignSettings() {
    var fontSelect = el('rbi-st-design-font');
    if (!fontSelect) return;
    var sizeSelect = el('rbi-st-design-size');
    var accentInput = el('rbi-st-design-accent');
    var softnessInput = el('rbi-st-design-softness');
    var softnessValue = el('rbi-design-softness-value');
    var zebraInput = el('rbi-st-design-zebra');
    var rulesInput = el('rbi-st-design-rules');
    var design = normalizeInvoiceDesign(DB.settings && DB.settings.invoiceDesign);
    var writable = canWrite();
    fontSelect.innerHTML = INVOICE_FONT_OPTIONS.map(function (option) {
      return '<option value="' + escHtml(option.id) + '"' + (option.id === design.fontFamily ? ' selected' : '') + '>' +
        escHtml(option.label) + '</option>';
    }).join('');
    sizeSelect.innerHTML = INVOICE_SIZE_OPTIONS.map(function (option) {
      return '<option value="' + option.value + '"' + (option.value === design.fontSize ? ' selected' : '') + '>' +
        escHtml(option.label) + '</option>';
    }).join('');
    accentInput.value = design.accentColor;
    if (softnessInput) softnessInput.value = design.colorSoftness;
    if (softnessValue) softnessValue.textContent = Math.round(design.colorSoftness) + '%';
    zebraInput.checked = design.zebraRows;
    rulesInput.checked = design.showSectionRules;
    fontSelect.disabled = !writable;
    sizeSelect.disabled = !writable;
    accentInput.disabled = !writable;
    if (softnessInput) softnessInput.disabled = !writable;
    zebraInput.disabled = !writable;
    rulesInput.disabled = !writable;
    var resetButton = el('rbi-btn-design-reset');
    if (resetButton) resetButton.disabled = !writable;
    renderInvoiceDesignSwatches(design);
    renderInvoiceDesignPreview();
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
    renderProvinceSelect(el('rbi-st-state'), addressSource.state, addressSource.country);
    el('rbi-st-postal').value = strOf(addressSource.postal);
    renderCountrySelect(el('rbi-st-country'), addressSource.country);
    el('rbi-st-billing-same').checked = billingSameAsHeadquarters(profileData());
    el('rbi-st-payment').value = details.paymentInstructions;
    el('rbi-st-footer').value = details.invoiceFooterNote;
    renderLogo();
    renderInvoiceDesignSettings();
    renderSettingsProfilePicker();
    renderBillingModeOptions(el('rbi-st-billingmode'), DB.settings.defaultBillingMode);
    renderSettingsDefaultCustomer();
    renderSettingsSupportTypes();
    renderSettingsDefaultSupport();
    renderInvoicePaymentMethodsSettings();
    el('rbi-st-currency').value = DB.settings.currency;
    el('rbi-st-taxrate').value = DB.settings.taxRate;
    el('rbi-st-prefix').value = DB.settings.prefix;
    el('rbi-st-terms').value = DB.settings.paymentTerms;
    renderInvoiceNumberingSettings();
    renderDeveloperTools();
    renderNavCounts();
  }

  function canDeveloperTools() {
    /* Admin-level roles can export diagnostics, including read-only preview.
       Editors and viewers cannot. */
    if (_noIdentity) return true;
    var roles = effectiveRoles();
    if (ADMIN_ROLES.some(function (role) { return roles.indexOf(role) !== -1; })) return true;
    return !!(_user && _user.effectiveAccess && _user.effectiveAccess.isManager);
  }
  function canSettingsExport() {
    return canDeveloperTools();
  }
  function stringifyExportPayload(payload) {
    var seenObjects = [];
    try {
      return JSON.stringify(payload, function (key, value) {
        if (value && typeof value === 'object') {
          if (seenObjects.indexOf(value) !== -1) return '[Circular]';
          seenObjects.push(value);
        }
        return value;
      }, 2);
    } catch (serializeError) {
      return JSON.stringify({
        error: 'The data could not be serialized.',
        detail: errorText(serializeError)
      }, null, 2);
    }
  }
  function buildSettingsExportPayload() {
    return {
      exportedAt: new Date().toISOString(),
      settings: DB.settings,
      company: DB.company
    };
  }
  function toolParamSnapshot() {
    var paramNames = ['customerType', 'customerScope', 'customerFieldKey', 'statusOptions',
      'companyProfileType', 'companyProfileScope', 'companyProfileId', 'tenantBaseUrl'];
    var snapshot = {};
    paramNames.forEach(function (paramName) {
      try { snapshot[paramName] = strOf(tool.param(paramName, '')); }
      catch (paramError) { snapshot[paramName] = ''; }
    });
    return snapshot;
  }
  function currentInvoiceLogosForExport() {
    try {
      return (companyDetails().invoiceLogos || []).map(function (logo) {
        return {
          name: logo.name,
          role: logo.role,
          placement: logo.placement,
          enabled: logo.enabled,
          brandAssetId: logo.brandAssetId,
          url: logo.url
        };
      });
    } catch (logoReadError) {
      return [];
    }
  }
  function buildFullToolExportPayload() {
    var logoDiagnostics = [];
    var captureFailures = [];
    try { logoDiagnostics = window.__rbiInvoiceLogoDebug || []; } catch (logoDebugError) {}
    try { captureFailures = window.__rbiCaptureImageFailures || []; } catch (captureError) {}
    return {
      exportedAt: new Date().toISOString(),
      access: {
        roles: effectiveRoles(),
        canWrite: canWrite(),
        canAdmin: canAdmin(),
        canDeveloperTools: canDeveloperTools()
      },
      params: toolParamSnapshot(),
      toolValue: DB,
      relations: {
        companyProfile: {
          id: DB.company.profileId,
          mainObjectType: companyProfileType(),
          scope: companyProfileScope(),
          fieldKey: _companyProfileFieldKey,
          storedAsString: _companyProfileAsString,
          loaded: hasLoadedCompanyProfile(),
          data: _companyProfileData,
          object: _companyProfileObject
        },
        companyProfiles: _companyProfiles,
        customers: _customerObjects
      },
      diagnostics: {
        currentInvoiceLogos: currentInvoiceLogosForExport(),
        invoiceLogos: logoDiagnostics,
        captureImageFailures: captureFailures
      }
    };
  }
  function copyJsonExport(payload, exportLabel) {
    copyTextToClipboard(stringifyExportPayload(payload), function (clipboardError) {
      if (clipboardError) {
        tool.notify('Could not copy ' + exportLabel + ': ' + errorText(clipboardError), 'error');
        return;
      }
      tool.notify(exportLabel + ' copied to the clipboard.', 'success');
    });
  }
  function copySettingsJson() {
    if (!canSettingsExport()) return;
    copyJsonExport(buildSettingsExportPayload(), 'Settings JSON');
  }
  function copyFullToolJson() {
    if (!canDeveloperTools()) return;
    copyJsonExport(buildFullToolExportPayload(), 'Full tool JSON');
  }
  function openDataInspector() {
    if (!canDeveloperTools()) return;
    var jsonView = el('rbi-data-json');
    jsonView.textContent = stringifyExportPayload(buildFullToolExportPayload());
    jsonView.scrollTop = 0;
    el('rbi-data-backdrop').style.display = 'flex';
    syncPageScrollLock();
    tool.resize();
  }
  function closeDataInspector() {
    el('rbi-data-backdrop').style.display = 'none';
    syncPageScrollLock();
  }
  function renderDeveloperTools() {
    var card = el('rbi-developer-card');
    if (!card) return;
    var canExportSettings = canSettingsExport();
    card.style.display = canExportSettings ? '' : 'none';
    var developerOnlyButtonIds = ['rbi-btn-copy-tool-json', 'rbi-btn-open-data-inspector'];
    developerOnlyButtonIds.forEach(function (buttonId) {
      var button = el(buttonId);
      if (button) button.style.display = canDeveloperTools() ? '' : 'none';
    });
  }

  function renderSettingsDefaultCustomer() {
    var select = el('rbi-st-defaultcustomer');
    if (!select) return;
    if (_customersLoading) {
      select.innerHTML = '<option value="">Loading customers…</option>';
      return;
    }
    var activeCustomers = activeCustomerObjects();
    if (!activeCustomers.length) {
      select.innerHTML = '<option value="">No active customers in ' + escHtml(customerType()) + '</option>';
      return;
    }
    select.innerHTML = activeCustomers.map(function (customer) {
      return '<option value="' + escHtml(customer.id) + '">' + escHtml(customerDropdownLabel(customer)) + '</option>';
    }).join('');
    var chosenId = DB.settings.defaultCustomerId;
    if (chosenId && activeCustomers.some(function (customer) { return customer.id === chosenId; })) select.value = chosenId;
    else select.value = activeCustomers[0].id;
  }

  function renderSettingsSupportTypes() {
    var supportTypes = DB.settings.supportTypes;
    var currency = DB.settings.currency;
    el('rbi-support-types').innerHTML = supportTypes.map(function (supportType, index) {
      return '<div class="rbi-sup-row">' +
        '<input type="text" class="rbi-input rbi-sup-name" id="rbi-sup-name-' + index + '" placeholder="Support type name" value="' + escHtml(supportType.name) + '">' +
        '<div class="rbi-unit-field rbi-sup-fee-field"><input type="number" min="0" step="0.01" class="rbi-input rbi-sup-fee" id="rbi-sup-fee-' + index + '" placeholder="Monthly fee" value="' + supportType.fee + '"><span class="rbi-unit-suffix">' + escHtml(currency) + '</span></div>' +
        '<button type="button" class="rbi-iconbtn rbi-iconbtn-danger" data-act="sup-remove" data-idx="' + index + '" title="Remove support type">' + iconUse('x') + '</button>' +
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

  /* Settings card: the methods come from the linked CompanyProfile, while
     the selection is stored in this tool so each invoice tool can choose its
     own visible methods. */
  function renderInvoicePaymentMethodsSettings() {
    var container = el('rbi-st-payment-methods');
    if (!container) return;
    var source = el('rbi-st-payment-methods-source');
    if (!hasLoadedCompanyProfile()) {
      if (source) source.textContent = 'link a company profile to read its payment methods';
      container.innerHTML = '<div class="rbi-pay-methods-empty">Link a company profile above to show its payment methods here.</div>';
      return;
    }
    var methods = companyDetails().paymentMethods;
    if (!methods.length) {
      if (source) source.textContent = 'no methods in the linked company profile';
      container.innerHTML = '<div class="rbi-pay-methods-empty">No payment methods are defined in the linked Company Profile. Add them in Company Profile &gt; Invoicing, then press <strong>Sync company profile</strong>.</div>';
      return;
    }
    var configuredIds = DB.settings.invoicePaymentMethodIds;
    var enabledMethods = methods.filter(function (method) { return method.enabled; });
    var selectionIds = Array.isArray(configuredIds)
      ? enabledMethods.filter(function (method) { return configuredIds.indexOf(method.id) !== -1; }).map(function (method) { return method.id; })
      : enabledMethods.map(function (method) { return method.id; });
    if (source) {
      source.textContent = selectionIds.length + ' of ' + enabledMethods.length +
        (enabledMethods.length === 1 ? ' enabled method shown' : ' enabled methods shown');
    }
    var writable = canWrite();
    container.innerHTML = methods.map(function (method) {
      var isSelected = method.enabled && selectionIds.indexOf(method.id) !== -1;
      var isDisabled = !writable || !method.enabled;
      var summary = paymentMethodSettingsSummary(method);
      return '<label class="rbi-pay-method-row' + (method.enabled ? '' : ' is-disabled') + '">' +
        '<input type="checkbox" class="rbi-pay-method-check" data-invoice-payment-method-id="' + escHtml(method.id) + '" data-method-enabled="' + (method.enabled ? 'true' : 'false') + '"' +
          (isSelected ? ' checked' : '') + (isDisabled ? ' disabled' : '') + '>' +
        '<span class="rbi-pay-method-copy">' +
          '<span class="rbi-pay-method-title">' + escHtml(paymentMethodLabel(method)) +
            (method.isDefault ? '<span class="rbi-pay-method-badge">Default</span>' : '') +
            (method.enabled ? '' : '<span class="rbi-pay-method-badge is-off">Disabled</span>') +
          '</span>' +
          '<span class="rbi-pay-method-meta">' + escHtml(paymentMethodTypeLabel(method.type)) + ' · ' + escHtml(method.currency) + '</span>' +
          (summary ? '<span class="rbi-pay-method-summary">' + escHtml(summary) + '</span>' : '') +
        '</span>' +
      '</label>';
    }).join('');
    var toggles = container.querySelectorAll('[data-invoice-payment-method-id]');
    for (var i = 0; i < toggles.length; i++) {
      toggles[i].addEventListener('change', function () {
        if (!canWrite()) return;
        var enabledToggles = container.querySelectorAll('[data-invoice-payment-method-id][data-method-enabled="true"]');
        var nextIds = [];
        for (var j = 0; j < enabledToggles.length; j++) {
          if (enabledToggles[j].checked) nextIds.push(enabledToggles[j].getAttribute('data-invoice-payment-method-id'));
        }
        DB.settings.invoicePaymentMethodIds = nextIds;
        persistNow();
        renderInvoicePaymentMethodsSettings();
      });
    }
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

  function currentInvoiceLogos() {
    return normalizeInvoiceLogos(profileData().invoicing);
  }
  function primaryInvoiceLogo(invoiceLogos) {
    var enabledLogos = invoiceLogos.filter(function (logo) { return logo.enabled; });
    return enabledLogos.filter(function (logo) { return logo.role === 'company'; })[0] || enabledLogos[0] || null;
  }
  function nextInvoiceLogoRole() {
    var invoiceLogos = currentInvoiceLogos();
    if (!invoiceLogos.some(function (logo) { return logo.role === 'company'; })) return 'company';
    if (!invoiceLogos.some(function (logo) { return logo.role === 'product'; })) return 'product';
    return 'additional';
  }
  function saveInvoiceLogos(nextLogos, successMessage) {
    if (!canWrite()) return false;
    if (!hasLoadedCompanyProfile()) {
      tool.notify('Link and load a company profile first.', 'warning');
      return false;
    }
    var normalizedLogos = normalizeInvoiceLogos({ logos: nextLogos });
    var primaryLogo = primaryInvoiceLogo(normalizedLogos);
    var invoicing = copyFieldBag(profileData().invoicing);
    invoicing.logos = normalizedLogos;
    /* Keep the legacy single-logo fields in sync so the CompanyProfile tool
       and any other invoice reader still see a usable company logo. */
    invoicing.logoUrl = primaryLogo ? primaryLogo.url : '';
    invoicing.logoName = primaryLogo ? primaryLogo.name : '';
    _companyProfileData.invoicing = invoicing;
    _companyProfileEditRevision += 1;
    _companyProfileRetryCount = 0;
    _companyProfileDirty = true;
    saveCompanyProfileToCms(false, {
      logos: normalizedLogos,
      logoUrl: invoicing.logoUrl,
      logoName: invoicing.logoName
    });
    /* Refresh only the logo manager while the write is in flight. A full
       settings render would replace unrelated fields the user is editing. */
    renderLogo();
    if (successMessage) tool.notify(successMessage, 'success');
    return true;
  }
  function updateInvoiceLogo(index, changes) {
    var invoiceLogos = currentInvoiceLogos().slice();
    if (!invoiceLogos[index]) return;
    Object.keys(changes).forEach(function (key) {
      invoiceLogos[index][key] = changes[key];
    });
    saveInvoiceLogos(invoiceLogos);
  }
  function removeInvoiceLogo(index) {
    var invoiceLogos = currentInvoiceLogos().slice();
    var removedLogo = invoiceLogos.splice(index, 1)[0];
    if (!removedLogo) return;
    saveInvoiceLogos(invoiceLogos, 'Image removed from the invoice.');
  }
  function addCompanyImageAsInvoiceLogo() {
    var select = el('rbi-st-brand-asset');
    var assetId = select ? select.value : '';
    if (!assetId) {
      tool.notify('Choose a company image first.', 'warning');
      return;
    }
    var brandAsset = companyDetails().brandAssets.filter(function (asset) { return asset.id === assetId; })[0];
    if (!brandAsset) {
      tool.notify('That company image could not be found.', 'warning');
      return;
    }
    var invoiceLogos = currentInvoiceLogos().slice();
    if (invoiceLogos.some(function (logo) { return logo.url === brandAsset.url; })) {
      tool.notify('That image is already on the invoice.', 'info');
      return;
    }
    var role = invoiceRoleFromBrandKind(brandAsset.kind);
    invoiceLogos.push({
      id: uid('logo'),
      brandAssetId: brandAsset.id,
      name: brandAsset.name,
      url: brandAsset.url,
      role: role,
      placement: role === 'product' ? 'header-right' : (role === 'company' ? 'header-left' : 'footer-left'),
      enabled: true
    });
    saveInvoiceLogos(invoiceLogos, 'Company image added to the invoice.');
  }
  function uploadInvoiceLogo() {
    if (!canWrite()) return;
    if (!hasLoadedCompanyProfile()) {
      tool.notify('Link and load a company profile first.', 'warning');
      return;
    }
    if (typeof tool.requestUpload !== 'function') {
      tool.notify('Uploads are not enabled - set allowUpload: yes in the field settings.', 'warning');
      return;
    }
    var uploadRole = nextInvoiceLogoRole();
    var uploadPlacement = uploadRole === 'product' ? 'header-right' : (uploadRole === 'company' ? 'header-left' : 'footer-left');
    tool.requestUpload('image/*', function (err, file) {
      if (err) { tool.notify('Image upload failed: ' + err, 'error'); return; }
      if (!file || !file.url) { tool.notify('No image file selected.', 'warning'); return; }
      var fileName = strOf(file.name).trim();
      var baseName = fileName.replace(/\.[^.]+$/, '').trim().slice(0, 80);
      var invoiceLogos = currentInvoiceLogos().slice();
      invoiceLogos.push({
        id: uid('logo'),
        brandAssetId: '',
        name: baseName || invoiceLogoRoleLabel(uploadRole),
        url: file.url,
        role: uploadRole,
        placement: uploadPlacement,
        enabled: true
      });
      saveInvoiceLogos(invoiceLogos, 'Image uploaded and saved to the company profile.');
    });
  }

  /* ── Breakdown (shared by the live form and saved invoices) ── */
  function buildStandardBreakdownRowsHtml(lineItems, currency) {
    return (lineItems || []).filter(function (line) { return lineItemAmount(line, 'standard') > 0; }).map(function (line) {
      var quantity = numOf(line.quantity) || 1;
      var unitPrice = numOf(line.unitPrice);
      return '<div class="rbi-breakdown-row">' +
        '<span class="rbi-bd-label">' + escHtml(line.description || 'Invoice item') + '</span>' +
        '<span class="rbi-bd-amount">' + quantity + ' × ' + fmtMoney(unitPrice, currency) + '</span>' +
        '<span class="rbi-bd-applied">' + fmtMoney(lineItemAmount(line, 'standard'), currency) + '</span>' +
      '</div>';
    }).join('');
  }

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

  /* ── Modal / drawer ── */
  function renderInvoiceActivity(inv) {
    var container = el('rbi-invoice-activity');
    if (!container) return;
    var activityEvents = inv && Array.isArray(inv.activityLog) ? inv.activityLog.slice() : [];
    activityEvents.sort(function (leftEvent, rightEvent) {
      return strOf(rightEvent.occurredAt).localeCompare(strOf(leftEvent.occurredAt));
    });
    var countBadge = el('rbi-inv-activity-count');
    if (countBadge) {
      countBadge.textContent = String(activityEvents.length);
      countBadge.style.display = activityEvents.length ? '' : 'none';
    }
    if (!activityEvents.length) {
      container.innerHTML = '<p class="rbi-activity-empty">No activity yet. Emails sent from this invoice will appear here.</p>';
      return;
    }
    container.innerHTML = activityEvents.map(function (activityEvent) {
      var eventDetails = activityEvent.details || {};
      var eventFailed = activityEvent.eventType === 'email.failed';
      var detailParts = [];
      if (eventDetails.recipient) detailParts.push('To ' + eventDetails.recipient);
      if (eventDetails.subject) detailParts.push('Subject: ' + eventDetails.subject);
      if (eventDetails.attachmentName) detailParts.push('Attachment: ' + eventDetails.attachmentName);
      if (activityEvent.actorName || activityEvent.actorEmail) {
        detailParts.push('By ' + [activityEvent.actorName, activityEvent.actorEmail].filter(function (part) { return !!part; }).join(' · '));
      }
      if (eventDetails.providerMessageId) detailParts.push('Message ID: ' + eventDetails.providerMessageId);
      var errorHtml = eventDetails.error
        ? '<div class="rbi-activity-error">' + escHtml(eventDetails.error) + '</div>'
        : '';
      return '<article class="rbi-activity-item' + (eventFailed ? ' is-failed' : '') + '">' +
        '<span class="rbi-activity-dot" aria-hidden="true"></span>' +
        '<div class="rbi-activity-main">' +
          '<div class="rbi-activity-head">' +
            '<strong class="rbi-activity-title">' + escHtml(invoiceActivityEventLabel(activityEvent.eventType)) + '</strong>' +
            '<time class="rbi-activity-time" datetime="' + escHtml(activityEvent.occurredAt) + '">' + escHtml(fmtActivityTime(activityEvent.occurredAt)) + '</time>' +
          '</div>' +
          '<div class="rbi-activity-summary">' + escHtml(activityEvent.summary || invoiceActivityEventLabel(activityEvent.eventType)) + '</div>' +
          (detailParts.length ? '<div class="rbi-activity-meta">' + detailParts.map(function (part) { return escHtml(part); }).join(' · ') + '</div>' : '') +
          errorHtml +
        '</div>' +
      '</article>';
    }).join('');
  }
  function setInvoiceTab(tabName) {
    var validTabs = ['details', 'breakdown', 'activity'];
    var activeTab = validTabs.indexOf(tabName) !== -1 ? tabName : 'details';
    validTabs.forEach(function (name) {
      var tab = el('rbi-inv-tab-' + name);
      var panel = el('rbi-inv-panel-' + name);
      var isActive = name === activeTab;
      if (tab) {
        tab.classList.toggle('is-active', isActive);
        tab.setAttribute('aria-selected', isActive ? 'true' : 'false');
        tab.tabIndex = isActive ? 0 : -1;
      }
      if (panel) panel.classList.toggle('is-active', isActive);
    });
    var body = el('rbi-modal-body');
    if (body) body.scrollTop = 0;
  }
  function renderBillingModeOptions(select, selectedMode) {
    if (!select) return;
    select.innerHTML = INVOICE_BILLING_MODES.map(function (mode) {
      return '<option value="' + escHtml(mode.id) + '">' + escHtml(mode.label) + '</option>';
    }).join('');
    select.value = normalizeBillingMode(selectedMode);
  }
  function currentInvoiceBillingMode() {
    var select = el('rbi-inv-mode');
    return normalizeBillingMode(select ? select.value : (DB.settings && DB.settings.defaultBillingMode));
  }
  function applyInvoiceBillingModeUi() {
    var select = el('rbi-inv-mode');
    if (!select) return;
    var mode = normalizeBillingMode(select.value);
    var config = billingModeConfig(mode);
    select.value = mode;
    var hint = el('rbi-inv-mode-hint');
    if (hint) hint.textContent = config.description;
    var drawer = el('rbi-modal');
    if (drawer) drawer.setAttribute('data-billing-mode', mode);
    var featureNodes = document.querySelectorAll('[data-invoice-feature]');
    for (var i = 0; i < featureNodes.length; i++) {
      var feature = featureNodes[i].getAttribute('data-invoice-feature');
      featureNodes[i].classList.toggle('rbi-mode-hidden', !invoiceModeSupports(mode, feature));
    }
    var linesTitle = el('rbi-inv-lines-title');
    var linesSub = el('rbi-inv-lines-sub');
    if (linesTitle) linesTitle.textContent = mode === 'standard' ? 'Invoice items' : 'Optional additions';
    if (linesSub) {
      linesSub.textContent = mode === 'standard'
        ? 'Each line is a product or service with quantity and unit price.'
        : 'Custom work, one-time integrations or new agreements from this month.';
    }
    var viewMode = el('rbi-view-mode');
    if (viewMode) {
      viewMode.textContent = invoiceModeLabel({ billingMode: mode }, false);
      viewMode.setAttribute('data-mode', mode);
    }
    if (!invoiceModeSupports(mode, 'waterfall')) {
      var activeTab = document.querySelector('.rbi-drawer-tab.is-active');
      if (activeTab && activeTab.getAttribute('data-inv-tab') === 'breakdown') setInvoiceTab('details');
    }
  }
  /* The backdrop is its own scroll container. While any overlay is open the
     page behind it must not scroll too, otherwise two scrollbars appear. */
  function syncPageScrollLock() {
    var overlayIds = ['rbi-backdrop', 'rbi-cu-backdrop', 'rbi-email-backdrop', 'rbi-bulk-email-backdrop', 'rbi-data-backdrop'];
    var hasOpenOverlay = overlayIds.some(function (backdropId) {
      var backdrop = el(backdropId);
      return !!(backdrop && backdrop.style.display && backdrop.style.display !== 'none');
    });
    var root = document.documentElement;
    var body = document.body;
    if (root) root.classList.toggle('rbi-page-locked', hasOpenOverlay);
    if (body) body.classList.toggle('rbi-page-locked', hasOpenOverlay);
  }
  function openModal() {
    el('rbi-backdrop').style.display = 'flex';
    syncPageScrollLock();
    tool.resize();
  }
  function closeModal() {
    el('rbi-backdrop').style.display = 'none';
    _editInvoiceId = null;
    _armDeleteId = null;
    if (_armDeleteTimer) clearTimeout(_armDeleteTimer);
    syncPageScrollLock();
  }
  function findInvoiceById(id) {
    for (var i = 0; i < DB.invoices.length; i++) if (DB.invoices[i].id === id) return DB.invoices[i];
    return null;
  }

  function setFormFieldsEnabled(enabled) {
    var ids = ['rbi-inv-mode', 'rbi-inv-customer', 'rbi-inv-country', 'rbi-inv-province', 'rbi-inv-month', 'rbi-inv-revenue', 'rbi-inv-currency', 'rbi-inv-support', 'rbi-inv-taxrate', 'rbi-inv-due', 'rbi-inv-notes', 'rbi-inv-minimum', 'rbi-inv-negotiated'];
    ids.forEach(function (id) { if (el(id)) el(id).disabled = !enabled; });
    var addLine = el('rbi-btn-add-line');
    if (addLine) addLine.style.display = enabled ? '' : 'none';
  }

  function renderInvoiceCustomerSelect(preferredCustomerId) {
    var select = el('rbi-inv-customer');
    if (!select) return;
    if (_customersLoading) {
      select.innerHTML = '<option value="">Loading customers…</option>';
      return;
    }
    var editingInvoice = _editInvoiceId ? findInvoiceById(_editInvoiceId) : null;
    var selectable = activeCustomerObjects().slice();
    var currentCustomer = editingInvoice && editingInvoice.customerId ? findCustomerById(editingInvoice.customerId) : null;
    var archivedInvoiceCustomer = editingInvoice && editingInvoice.customerId && !currentCustomer ? editingInvoice : null;
    if (currentCustomer && !isActiveCustomer(currentCustomer) &&
      !selectable.some(function (customer) { return customer.id === currentCustomer.id; })) {
      selectable.push(currentCustomer);
    }
    if (!selectable.length && !archivedInvoiceCustomer) {
      select.innerHTML = '<option value="">No active customers in ' + escHtml(customerType()) + ' - activate one in the Customers section</option>';
      return;
    }
    select.innerHTML = selectable.map(function (customer) {
      var suffix = isActiveCustomer(customer) ? '' : ' (Inactive)';
      return '<option value="' + escHtml(customer.id) + '">' + escHtml(customerDropdownLabel(customer) + suffix) + '</option>';
    }).join('');
    if (archivedInvoiceCustomer) {
      select.innerHTML += '<option value="' + escHtml(editingInvoice.customerId) + '">' +
        escHtml(editingInvoice.customerName || 'Archived customer') + ' (Archived)</option>';
    }
    var chosenId = preferredCustomerId || (editingInvoice && editingInvoice.customerId) || DB.settings.defaultCustomerId;
    if (chosenId && selectable.some(function (customer) { return customer.id === chosenId; })) {
      select.value = chosenId;
    } else if (chosenId && editingInvoice && editingInvoice.customerId === chosenId) {
      select.value = chosenId;
    } else {
      select.value = selectable[0].id;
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
    var mode = currentInvoiceBillingMode();
    var editable = canWrite() && (!_editInvoiceId || (findInvoiceById(_editInvoiceId) || {}).status === 'draft');
    var html = '';
    if (mode === 'standard') {
      html += '<div class="rbi-line-row rbi-line-row-head rbi-line-row-standard">' +
        '<span>Description</span><span>Qty</span><span>Unit price</span><span>Amount</span><span></span>' +
      '</div>';
    }
    html += _formLines.map(function (line, index) {
      if (mode === 'standard') {
        if (!numOf(line.unitPrice) && numOf(line.amount) > 0) {
          line.unitPrice = round2(numOf(line.amount) / (numOf(line.quantity) || 1));
        }
        var amount = lineItemAmount(line, mode);
        return '<div class="rbi-line-row rbi-line-row-standard">' +
          '<input type="text" class="rbi-input rbi-line-desc" id="rbi-line-desc-' + index + '" placeholder="Description (e.g. implementation service)" value="' + escHtml(line.description) + '">' +
          '<input type="number" min="0" step="0.01" class="rbi-input rbi-line-qty" id="rbi-line-qty-' + index + '" placeholder="1" value="' + (numOf(line.quantity) || 1) + '">' +
          '<input type="number" min="0" step="0.01" class="rbi-input rbi-line-unit" id="rbi-line-unit-' + index + '" placeholder="0.00" value="' + (numOf(line.unitPrice) || 0) + '">' +
          '<span class="rbi-line-amount-value" id="rbi-line-amount-' + index + '">' + fmtMoneyPlain(amount, lineCurrency) + '</span>' +
          '<button type="button" class="rbi-iconbtn rbi-iconbtn-danger" data-act="inv-line-remove" data-idx="' + index + '" title="Remove line">' + iconUse('x') + '</button>' +
        '</div>';
      }
      return '<div class="rbi-line-row">' +
        '<input type="text" class="rbi-input rbi-line-desc" id="rbi-line-desc-' + index + '" placeholder="Description (e.g. POS integration setup)" value="' + escHtml(line.description) + '">' +
        '<div class="rbi-unit-field rbi-line-amt-field"><input type="number" min="0" step="0.01" class="rbi-input rbi-line-amt" id="rbi-line-amt-' + index + '" placeholder="0.00" value="' + line.amount + '"><span class="rbi-unit-suffix">' + escHtml(lineCurrency) + '</span></div>' +
        '<button type="button" class="rbi-iconbtn rbi-iconbtn-danger" data-act="inv-line-remove" data-idx="' + index + '" title="Remove line">' + iconUse('x') + '</button>' +
      '</div>';
    }).join('');
    el('rbi-inv-lines').innerHTML = html;
    for (var i = 0; i < _formLines.length; i++) {
      (function (index) {
        var descInput = el('rbi-line-desc-' + index);
        descInput.disabled = !editable;
        descInput.addEventListener('input', function () {
          _formLines[index].description = this.value;
        });
        if (mode === 'standard') {
          var qtyInput = el('rbi-line-qty-' + index);
          var unitInput = el('rbi-line-unit-' + index);
          qtyInput.disabled = !editable;
          unitInput.disabled = !editable;
          var syncStandardAmount = function () {
            var line = _formLines[index];
            line.quantity = numOf(qtyInput.value) || 1;
            line.unitPrice = round2(numOf(unitInput.value));
            line.amount = lineItemAmount(line, 'standard');
            var amountNode = el('rbi-line-amount-' + index);
            if (amountNode) amountNode.textContent = fmtMoneyPlain(line.amount, lineCurrency);
            liveRecalc();
          };
          qtyInput.addEventListener('input', syncStandardAmount);
          unitInput.addEventListener('input', syncStandardAmount);
        } else {
          var amountInput = el('rbi-line-amt-' + index);
          amountInput.disabled = !editable;
          amountInput.addEventListener('input', function () {
            _formLines[index].amount = round2(numOf(this.value));
            liveRecalc();
          });
        }
      })(i);
    }
  }

  function addFormLine() {
    _formLines.push({ id: uid('ln'), description: '', quantity: 1, unitPrice: 0, amount: 0 });
    renderLineRows();
    liveRecalc();
  }

  function removeFormLine(index) {
    _formLines.splice(index, 1);
    renderLineRows();
    liveRecalc();
  }

  function formLineItemsTotal() {
    var mode = currentInvoiceBillingMode();
    return _formLines.reduce(function (sum, line) { return round2(sum + lineItemAmount(line, mode)); }, 0);
  }

  function customerLocation(customer) {
    var address = customer && customer.address ? customer.address : {};
    return {
      country: normalizeCountryValue(address.country),
      province: normalizeProvinceValue(address.state, address.country)
    };
  }
  function customerAddressLineForLocation(customer, countryValue, provinceValue) {
    if (!customer) return '';
    var address = customer.address || {};
    var line = joinAddressParts([
      address.address, cityRegionPostalLine(address.city, provinceValue, address.postal), countryValue
    ]);
    return line || customer.addressLine;
  }
  function renderInvoiceLocation(countryValue, provinceValue) {
    renderCountrySelect(el('rbi-inv-country'), countryValue);
    renderProvinceSelect(el('rbi-inv-province'), provinceValue, countryValue);
  }
  function updateInvoiceTaxHint() {
    var hint = el('rbi-inv-tax-hint');
    if (!hint) return;
    var customer = findCustomerById(el('rbi-inv-customer').value);
    if (customer && customer.taxExempt) {
      var rate = clampNum(numOf(el('rbi-inv-taxrate').value), 0, 100);
      hint.textContent = rate === 0
        ? 'Tax exempt customer - 0% tax from Customer Profile.'
        : 'Tax exempt customer; this invoice overrides the rate at ' + rate + '%.';
      return;
    }
    hint.textContent = taxRuleHintText(
      el('rbi-inv-country').value,
      el('rbi-inv-province').value,
      el('rbi-inv-taxrate').value
    );
  }
  function applyTaxRuleToInvoiceForm(setRate) {
    var country = el('rbi-inv-country').value;
    var province = el('rbi-inv-province').value;
    var rule = taxRuleForLocation(country, province);
    if (setRate) {
      var selectedCustomer = findCustomerById(el('rbi-inv-customer').value);
      if (selectedCustomer && selectedCustomer.taxExempt) {
        el('rbi-inv-taxrate').value = 0;
        updateInvoiceTaxHint();
        return;
      }
      var fallbackRate = clampNum(numOf(DB.settings.taxRate), 0, 100);
      var isExport = !!rule.country && rule.country !== 'Canada';
      el('rbi-inv-taxrate').value = rule.components.length ? rule.totalRate : (isExport ? 0 : fallbackRate);
    }
    updateInvoiceTaxHint();
  }
  function syncInvoiceLocationFromCustomer() {
    var customer = findCustomerById(el('rbi-inv-customer').value);
    var location = customerLocation(customer);
    renderInvoiceLocation(location.country, location.province);
    applyTaxRuleToInvoiceForm(true);
  }
  function currentInvoiceTaxComponents() {
    return taxComponentsForForm(
      el('rbi-inv-country').value,
      el('rbi-inv-province').value,
      el('rbi-inv-taxrate').value
    );
  }
  function invoiceTaxComponents(inv, subtotal) {
    return normalizeTaxComponents(inv && inv.taxComponents, inv && inv.taxRate, inv && inv.taxAmount, subtotal);
  }

  function customerInvoiceCurrency(customer) {
    var value = customer ? strOf(customer.currency) : '';
    return value && value !== 'Other' ? validCurrency(value) : DB.settings.currency;
  }
  function customerInvoiceTerms(customer) {
    return (customer && strOf(customer.paymentTerms)) || DB.settings.paymentTerms;
  }
  function applyCustomerInvoiceDefaults(customer) {
    if (!customer) return;
    el('rbi-inv-currency').value = customerInvoiceCurrency(customer);
    el('rbi-inv-due').value = addDaysToIsoDate(todayIso(), paymentTermsDays(customerInvoiceTerms(customer)));
    el('rbi-inv-notes').value = strOf(customer.invoiceNotes);
    if (customer.taxExempt) el('rbi-inv-taxrate').value = 0;
    syncInvoiceCurrencyUnits();
    updateInvoiceTaxHint();
  }

  function openNewInvoiceModal(preselectCustomerId) {
    if (_customersLoading || (!_customersLoaded && !_customerObjects.length)) {
      tool.notify('Loading customers…', 'info');
      loadCustomers(function () {
        if (activeCustomerObjects().length) openNewInvoiceModal(preselectCustomerId);
        else {
          tool.notify('No active customers yet - activate one in the Customers section.', 'warning');
          switchTab('customers');
        }
      });
      return;
    }
    if (!activeCustomerObjects().length) {
      tool.notify('No active customers yet - activate one in the Customers section.', 'warning');
      switchTab('customers');
      return;
    }
    _editInvoiceId = null;
    _formLines = [];
    updateInvoicePasteButtonVisibility();
    renderInvoiceActivity(null);
    el('rbi-modal-title').textContent = 'New invoice';
    setInvoiceTab('details');
    el('rbi-view-bar').style.display = 'none';
    renderBillingModeOptions(el('rbi-inv-mode'), DB.settings.defaultBillingMode);
    applyInvoiceBillingModeUi();
    setFormFieldsEnabled(true);
    renderInvoiceCustomerSelect(preselectCustomerId);
    var selectedCustomer = findCustomerById(el('rbi-inv-customer').value);
    syncInvoiceLocationFromCustomer();
    renderSupportSelect(el('rbi-inv-support'), DB.settings.defaultSupportTypeId);
    el('rbi-inv-month').value = currentMonth();
    el('rbi-inv-revenue').value = '';
    el('rbi-inv-currency').value = selectedCustomer ? customerInvoiceCurrency(selectedCustomer) : DB.settings.currency;
    syncInvoiceCurrencyUnits();
    el('rbi-inv-due').value = selectedCustomer ? addDaysToIsoDate(todayIso(), paymentTermsDays(customerInvoiceTerms(selectedCustomer))) : defaultInvoiceDueDate();
    el('rbi-inv-minimum').checked = true;
    el('rbi-inv-negotiated').value = '';
    el('rbi-inv-notes').value = selectedCustomer ? strOf(selectedCustomer.invoiceNotes) : '';
    if (selectedCustomer && selectedCustomer.taxExempt) el('rbi-inv-taxrate').value = 0;
    updateInvoiceTaxHint();
    renderLineRows();
    el('rbi-inv-save').style.display = canWrite() ? '' : 'none';
    renderModalActions();
    liveRecalc();
    renderInvoicePaymentMethods(null);
    openModal();
  }

  function openInvoiceModal(invoiceId) {
    var inv = findInvoiceById(invoiceId);
    if (!inv) return;
    _editInvoiceId = invoiceId;
    updateInvoicePasteButtonVisibility();
    _formLines = inv.lineItems.map(function (line) {
      return {
        id: line.id, description: line.description,
        quantity: line.quantity, unitPrice: line.unitPrice, amount: line.amount
      };
    });
    var isNotSent = inv.status === 'draft';
    el('rbi-modal-title').textContent = 'Invoice';
    /* Every invoice opens on Invoice details. The waterfall remains a second
       tab and is never selected implicitly, including for sent or paid
       invoices. */
    setInvoiceTab('details');
    var viewBar = el('rbi-view-bar');
    viewBar.style.display = 'flex';
    el('rbi-view-status').innerHTML = statusChipHtml(inv.status);
    el('rbi-view-number').textContent = inv.number || 'Unnumbered';
    var invoiceDueDate = dueDateForInvoice(inv);
    el('rbi-view-dates').textContent =
      (inv.customerName ? 'Customer: ' + inv.customerName + ' · ' : '') +
      'Issued ' + fmtDate(inv.issuedAt) +
      (invoiceDueDate ? ' · Due ' + fmtDate(invoiceDueDate) : '') +
      (inv.sentAt && inv.status !== 'draft' ? ' · Sent ' + fmtDate(inv.sentAt) : '') +
      (inv.paidAt ? ' · Paid ' + fmtDate(inv.paidAt) : '');

    renderBillingModeOptions(el('rbi-inv-mode'), invoiceBillingMode(inv));
    applyInvoiceBillingModeUi();
    setFormFieldsEnabled(isNotSent && canWrite());
    renderInvoiceCustomerSelect();
    var invoiceCustomer = findCustomerById(inv.customerId);
    if (inv.customerId && invoiceCustomer) {
      el('rbi-inv-customer').value = inv.customerId;
    }
    var savedLocation = customerLocation(invoiceCustomer);
    renderInvoiceLocation(
      inv.customerCountry || savedLocation.country,
      inv.customerProvince || savedLocation.province
    );
    renderSupportSelect(el('rbi-inv-support'), inv.supportTypeId || DB.settings.defaultSupportTypeId);
    el('rbi-inv-month').value = inv.month;
    el('rbi-inv-revenue').value = inv.revenue;
    el('rbi-inv-currency').value = inv.currency;
    syncInvoiceCurrencyUnits();
    el('rbi-inv-taxrate').value = inv.taxRate;
    updateInvoiceTaxHint();
    el('rbi-inv-due').value = invoiceDueDate;
    el('rbi-inv-minimum').checked = inv.applyMinimum;
    el('rbi-inv-negotiated').value = inv.negotiatedFee === null ? '' : inv.negotiatedFee;
    el('rbi-inv-notes').value = inv.notes;
    renderLineRows();
    el('rbi-inv-save').style.display = (isNotSent && canWrite()) ? '' : 'none';
    renderModalActions();
    if (isNotSent) {
      liveRecalc();
    } else {
      renderSavedInvoiceBreakdown(inv);
    }
    renderInvoicePaymentMethods(inv);
    renderInvoiceActivity(inv);
    openModal();
  }

  function invoicePaymentMethodCardHtml(method) {
    var methodRows = paymentMethodRows(method);
    var payUrl = paymentMethodPaymentUrl(method);
    var rowsHtml = methodRows.map(function (row) {
      return '<div class="rbi-inv-pay-row">' +
        '<span class="rbi-inv-pay-row-label">' + escHtml(row.label) + '</span>' +
        '<span class="rbi-inv-pay-row-value">' + escHtml(row.value) + '</span>' +
      '</div>';
    }).join('');
    return '<article class="rbi-inv-pay-card">' +
      '<div class="rbi-inv-pay-head">' +
        '<div class="rbi-inv-pay-heading">' +
          '<strong class="rbi-inv-pay-name">' + escHtml(paymentMethodLabel(method)) + '</strong>' +
          '<span class="rbi-inv-pay-type">' + escHtml(paymentMethodTypeLabel(method.type)) + ' · ' + escHtml(method.currency) + '</span>' +
        '</div>' +
        (method.isDefault ? '<span class="rbi-pay-method-badge">Preferred</span>' : '') +
      '</div>' +
      (rowsHtml ? '<div class="rbi-inv-pay-rows">' + rowsHtml + '</div>' : '') +
      (payUrl ? '<a class="rbi-inv-pay-link" href="' + escHtml(payUrl) + '" target="_blank" rel="noopener noreferrer">Pay online</a>' : '') +
    '</article>';
  }

  function renderInvoicePaymentMethods(inv) {
    var section = el('rbi-inv-payment-methods-section');
    var list = el('rbi-inv-payment-methods-list');
    var source = el('rbi-inv-payment-methods-sub');
    if (!section || !list) return;
    var methods = paymentMethodsForInvoice(inv);
    if (!methods.length) {
      section.style.display = 'none';
      list.innerHTML = '';
      return;
    }
    section.style.display = '';
    if (source) {
      source.textContent = inv && inv.status !== 'draft' && inv.paymentMethodsCaptured
        ? 'saved with this invoice'
        : 'selected in Settings';
    }
    list.innerHTML = methods.map(invoicePaymentMethodCardHtml).join('');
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

  function invoicePreviewLineHtml(title, sub, amount, currency) {
    return '<div class="rbi-live-line">' +
      '<div class="rbi-live-line-text">' +
        '<span class="rbi-live-line-title">' + escHtml(title) + '</span>' +
        (sub ? '<span class="rbi-live-line-sub">' + escHtml(sub) + '</span>' : '') +
      '</div>' +
      '<span class="rbi-live-line-amount">' + fmtMoneyPlain(amount, currency) + '</span>' +
    '</div>';
  }
  function invoicePreviewGroupHtml(title, lines, currency) {
    var countText = lines.length + (lines.length === 1 ? ' line' : ' lines');
    return '<div class="rbi-live-group">' +
      '<div class="rbi-live-group-head">' +
        '<span class="rbi-live-group-title">' + escHtml(title) + '</span>' +
        '<span class="rbi-live-group-count">' + countText + '</span>' +
      '</div>' +
      lines.map(function (line) {
        return invoicePreviewLineHtml(line.title, line.sub, line.amount, currency);
      }).join('') +
    '</div>';
  }
  function invoicePreviewTaxText(taxComponents) {
    var taxParts = (taxComponents || []).filter(function (component) { return component.rate > 0; }).map(function (component) {
      return component.label + ' ' + component.rate + '%';
    });
    return taxParts.length ? taxParts.join(' + ') : 'No tax';
  }

  /* The details tab shows the same charge lines as the PDF/email, not only
     the footer total. Live edits and frozen saved invoices both feed this
     preview so the user can verify every line before saving. */
  function renderInvoiceLinePreview(preview) {
    var linesElement = el('rbi-inv-live-lines');
    if (!linesElement) return;
    var currency = preview.currency || 'CAD';
    var previewMode = normalizeBillingMode(preview.billingMode);
    if (previewMode === 'standard') {
      var itemLines = (preview.lineItems || []).filter(function (line) {
        return lineItemAmount(line, 'standard') > 0;
      }).map(function (line) {
        var quantity = numOf(line.quantity) || 1;
        var unitPrice = numOf(line.unitPrice);
        return {
          title: line.description || 'Invoice item',
          sub: quantity + ' × ' + fmtMoneyPlain(unitPrice, currency),
          amount: lineItemAmount(line, 'standard')
        };
      });
      var itemCount = itemLines.length;
      var itemCountElement = el('rbi-inv-live-count');
      if (itemCountElement) itemCountElement.textContent = itemCount + (itemCount === 1 ? ' line' : ' lines');
      var itemMetaElement = el('rbi-inv-live-meta');
      var itemTotals = preview.totals || {};
      if (itemMetaElement) {
        itemMetaElement.innerHTML =
          '<div class="rbi-live-meta-item"><span>Invoice items</span><strong>' + itemCount + (itemCount === 1 ? ' line' : ' lines') + '</strong></div>' +
          '<div class="rbi-live-meta-item"><span>Subtotal</span><strong>' + fmtMoneyPlain(itemTotals.subtotal || 0, currency) + '</strong></div>' +
          '<div class="rbi-live-meta-item"><span>Tax</span><strong>' + escHtml(invoicePreviewTaxText(itemTotals.taxComponents)) + '</strong></div>';
      }
      linesElement.innerHTML = itemLines.length
        ? invoicePreviewGroupHtml('Invoice items', itemLines, currency)
        : '<div class="rbi-live-empty">No invoice items yet. Add a description, quantity and unit price.</div>';
      var itemTotalsElement = el('rbi-inv-live-totals');
      if (!itemTotalsElement) return;
      var itemTaxComponents = (itemTotals.taxComponents || []).filter(function (component) { return component.amount > 0; });
      itemTotalsElement.innerHTML =
        '<div class="rbi-live-total-row"><span>Subtotal</span><span>' + fmtMoneyPlain(itemTotals.subtotal || 0, currency) + '</span></div>' +
        itemTaxComponents.map(function (component) {
          return '<div class="rbi-live-total-row"><span>' + escHtml(component.label) + ' (' + component.rate + '%)</span><span>' +
            fmtMoneyPlain(component.amount, currency) + '</span></div>';
        }).join('') +
        '<div class="rbi-live-total-row is-grand-total"><span>Invoice total</span><span>' + fmtMoneyPlain(itemTotals.total || 0, currency) + '</span></div>';
      return;
    }
    var subscriptionLines = [];
    (preview.waterfallRows || []).forEach(function (row) {
      if (!(row.appliedFee > 0)) return;
      var title;
      var sub;
      if (row.kind === 'minimum') {
        title = 'Software subscription' + (preview.month ? ' - ' + monthLabel(preview.month) : '');
        sub = 'Minimum monthly fee (first CA $20,000)';
      } else if (row.kind === 'negotiated') {
        title = 'Negotiated fee (above CA $3,000,000)';
        sub = 'Agreed amount';
      } else {
        title = 'Software subscription - ' + row.label;
        sub = row.ratePct + '% of ' + fmtMoneyPlain(row.revenueInBracket, currency) + ' in this bracket' +
          (row.capped ? ', capped at ' + fmtMoneyPlain(row.cap, currency) : '');
      }
      subscriptionLines.push({ title: title, sub: sub, amount: row.appliedFee });
    });
    var additionalLines = [];
    if (preview.supportTypeName && preview.supportTypeFee > 0) {
      additionalLines.push({
        title: 'Support - ' + preview.supportTypeName,
        sub: 'Monthly support fee',
        amount: preview.supportTypeFee
      });
    }
    (preview.lineItems || []).forEach(function (line) {
      if (!(line.amount > 0)) return;
      additionalLines.push({
        title: line.description || 'Additional line',
        sub: 'One-time charge',
        amount: line.amount
      });
    });
    var subscriptionFee = subscriptionLines.reduce(function (sum, line) { return round2(sum + line.amount); }, 0);
    var chargeCount = subscriptionLines.length + additionalLines.length;
    var countElement = el('rbi-inv-live-count');
    if (countElement) countElement.textContent = chargeCount + (chargeCount === 1 ? ' line' : ' lines');
    var metaElement = el('rbi-inv-live-meta');
    if (metaElement) {
      metaElement.innerHTML =
        '<div class="rbi-live-meta-item"><span>Monthly ticket revenue</span><strong>' + fmtMoneyPlain(preview.revenue || 0, currency) + '</strong></div>' +
        '<div class="rbi-live-meta-item"><span>Revenue-based fee</span><strong>' + fmtMoneyPlain(subscriptionFee, currency) + '</strong></div>' +
        '<div class="rbi-live-meta-item"><span>Tax</span><strong>' + escHtml(invoicePreviewTaxText((preview.totals || {}).taxComponents)) + '</strong></div>';
    }
    var linesHtml = '';
    if (subscriptionLines.length) {
      linesHtml += invoicePreviewGroupHtml('Revenue-based subscription', subscriptionLines, currency);
    }
    if (additionalLines.length) {
      linesHtml += invoicePreviewGroupHtml('Support and additional charges', additionalLines, currency);
    }
    if (!linesHtml) {
      linesHtml = '<div class="rbi-live-empty">No charge lines yet. Enter the monthly ticket revenue or add a support or extra line.</div>';
    }
    linesElement.innerHTML = linesHtml;

    var totalsElement = el('rbi-inv-live-totals');
    if (!totalsElement) return;
    var totals = preview.totals || {};
    var taxComponents = (totals.taxComponents || []).filter(function (component) { return component.amount > 0; });
    var negotiatedFeePending = !!preview.needsNegotiatedFee;
    var totalAmountText = negotiatedFeePending ? 'Negotiated fee needed' : fmtMoneyPlain(totals.total || 0, currency);
    var totalsHtml =
      '<div class="rbi-live-total-row"><span>' + (negotiatedFeePending ? 'Subtotal (before negotiated fee)' : 'Subtotal') + '</span><span>' + fmtMoneyPlain(totals.subtotal || 0, currency) + '</span></div>' +
      taxComponents.map(function (component) {
        return '<div class="rbi-live-total-row"><span>' + escHtml(component.label) + ' (' + component.rate + '%)</span><span>' +
          fmtMoneyPlain(component.amount, currency) + '</span></div>';
      }).join('') +
      (negotiatedFeePending
        ? '<div class="rbi-live-pending">Enter the negotiated fee above to complete the invoice total.</div>'
        : '') +
      '<div class="rbi-live-total-row is-grand-total"><span>' + (negotiatedFeePending ? 'Invoice total (pending)' : 'Invoice total') + '</span><span>' + totalAmountText + '</span></div>';
    totalsElement.innerHTML = totalsHtml;
  }

  function renderSavedInvoiceBreakdown(inv) {
    var currency = inv.currency;
    if (invoiceBillingMode(inv) === 'standard') {
      var standardSubtotal = inv.subtotal !== undefined ? inv.subtotal : lineItemsTotalForStandard(inv.lineItems);
      var standardTaxComponents = invoiceTaxComponents(inv, standardSubtotal);
      el('rbi-breakdown').innerHTML =
        (buildStandardBreakdownRowsHtml(inv.lineItems, currency) || '<div class="rbi-live-empty">No invoice items.</div>') +
        '<div class="rbi-breakdown-row"><span class="rbi-bd-label">Subtotal (before tax)</span><span class="rbi-bd-amount"></span><span class="rbi-bd-applied">' + fmtMoney(standardSubtotal, currency) + '</span></div>' +
        taxRowsHtml(standardTaxComponents, currency);
      el('rbi-inv-total').textContent = fmtMoney(inv.total, currency);
      el('rbi-inv-foot-total').textContent = fmtMoney(inv.total, currency);
      el('rbi-total-label').textContent = 'Invoice total';
      el('rbi-note-tax').textContent = taxNoteText(standardTaxComponents, currency);
      el('rbi-negotiated-block').style.display = 'none';
      el('rbi-breakdown-sub').textContent = inv.customerName
        ? 'itemized invoice for ' + inv.customerName
        : 'itemized invoice';
      renderInvoiceLinePreview({
        billingMode: 'standard',
        month: inv.month,
        revenue: 0,
        currency: currency,
        waterfallRows: [],
        supportTypeName: '',
        supportTypeFee: 0,
        lineItems: inv.lineItems,
        totals: {
          subtotal: standardSubtotal,
          taxComponents: standardTaxComponents,
          total: inv.total
        }
      });
      return;
    }
    var rows = (inv.breakdown && inv.breakdown.length) ? inv.breakdown : calculateWaterfall(inv.revenue, bracketsForCustomer(inv.customerId), inv.applyMinimum, inv.negotiatedFee).rows;
    var rowsCopy = rows.slice();
    if (inv.revenue > NEGOTIATED_FROM) {
      rowsCopy.push({ kind: 'negotiated', label: 'CA $3,000,001+ - negotiated', appliedFee: inv.negotiatedFee === null ? 0 : inv.negotiatedFee });
    }
    var waterfallHtml = buildBreakdownRowsHtml(rowsCopy, currency);
    var extrasHtml = buildExtraRowsHtml(inv.supportTypeName, inv.supportTypeFee, inv.lineItems, currency);
    var subtotal = inv.subtotal !== undefined ? inv.subtotal : round2(inv.fee + inv.extraTotal);
    var savedTaxComponents = invoiceTaxComponents(inv, subtotal);
    var totalsHtml =
      '<div class="rbi-breakdown-row"><span class="rbi-bd-label">Subtotal (before tax)</span><span class="rbi-bd-amount"></span><span class="rbi-bd-applied">' + fmtMoney(subtotal, currency) + '</span></div>' +
      taxRowsHtml(savedTaxComponents, currency);
    el('rbi-breakdown').innerHTML = waterfallHtml + extrasHtml + totalsHtml;
    el('rbi-inv-total').textContent = fmtMoney(inv.total, currency);
    el('rbi-inv-foot-total').textContent = fmtMoney(inv.total, currency);
    el('rbi-total-label').textContent = 'Invoice total';
    el('rbi-note-tax').textContent = taxNoteText(savedTaxComponents, currency);
    el('rbi-negotiated-block').style.display = inv.revenue > NEGOTIATED_FROM ? 'block' : 'none';
    el('rbi-breakdown-sub').textContent = inv.pricingSource === 'custom'
      ? 'computed from ' + (inv.customerName || 'the customer') + "'s custom waterfall (frozen)"
      : 'computed from the default pricing agreement (frozen)';
    renderInvoiceLinePreview({
      month: inv.month,
      revenue: inv.revenue,
      currency: currency,
      waterfallRows: rowsCopy,
      supportTypeName: inv.supportTypeName,
      supportTypeFee: inv.supportTypeFee,
      lineItems: inv.lineItems,
      totals: {
        subtotal: subtotal,
        taxComponents: savedTaxComponents,
        total: inv.total
      }
    });
  }

  /* Recompute the waterfall live from the form as the user types. */
  function liveRecalc() {
    syncInvoiceCurrencyUnits();
    var mode = currentInvoiceBillingMode();
    var currency = invoiceFormCurrency();
    var customerId = el('rbi-inv-customer').value;
    var customer = findCustomerById(customerId);
    var taxRatePct = clampNum(numOf(el('rbi-inv-taxrate').value), 0, 100);
    var taxComponents = currentInvoiceTaxComponents();
    updateInvoiceTaxHint();

    if (mode === 'standard') {
      var standardLineTotal = formLineItemsTotal();
      var standardTotals = computeInvoiceTotals(0, standardLineTotal, taxRatePct, taxComponents);
      el('rbi-negotiated-block').style.display = 'none';
      el('rbi-breakdown').innerHTML =
        (buildStandardBreakdownRowsHtml(_formLines, currency) || '<div class="rbi-live-empty">No invoice items yet.</div>') +
        '<div class="rbi-breakdown-row"><span class="rbi-bd-label">Subtotal (before tax)</span><span class="rbi-bd-amount"></span><span class="rbi-bd-applied">' + fmtMoney(standardTotals.subtotal, currency) + '</span></div>' +
        taxRowsHtml(standardTotals.taxComponents, currency);
      el('rbi-inv-total').textContent = fmtMoney(standardTotals.total, currency);
      el('rbi-inv-foot-total').textContent = fmtMoney(standardTotals.total, currency);
      el('rbi-total-label').textContent = 'Invoice total';
      el('rbi-note-tax').textContent = taxNoteText(standardTotals.taxComponents, currency);
      el('rbi-breakdown-sub').textContent = customer
        ? 'itemized invoice for ' + customer.name
        : 'itemized invoice - select a customer to add billing details';
      renderInvoiceLinePreview({
        billingMode: 'standard',
        month: strOf(el('rbi-inv-month').value),
        revenue: 0,
        currency: currency,
        waterfallRows: [],
        supportTypeName: '',
        supportTypeFee: 0,
        lineItems: _formLines,
        totals: standardTotals,
        needsNegotiatedFee: false
      });
      return null;
    }

    var revenue = numOf(el('rbi-inv-revenue').value);
    var applyMinimum = el('rbi-inv-minimum').checked;
    var negotiatedInput = el('rbi-inv-negotiated').value.trim();
    var negotiatedFee = negotiatedInput === '' ? null : numOf(negotiatedInput);
    var brackets = bracketsForCustomer(customerId);
    var wf = calculateWaterfall(revenue, brackets, applyMinimum, negotiatedFee);

    var supportType = findSupportTypeById(el('rbi-inv-support').value);
    var supportTypeName = supportType ? supportType.name : '';
    var supportTypeFee = supportType ? supportType.fee : 0;
    var lineItemsTotal = formLineItemsTotal();
    var extraTotal = round2(supportTypeFee + lineItemsTotal);
    var totals = computeInvoiceTotals(wf.fee, extraTotal, taxRatePct, taxComponents);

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
      taxRowsHtml(totals.taxComponents, currency);
    el('rbi-breakdown').innerHTML = waterfallHtml + extrasHtml + totalsHtml;

    el('rbi-inv-total').textContent = wf.needsNegotiation && !wf.negotiatedSet
      ? 'Enter the negotiated fee'
      : fmtMoney(totals.total, currency);
    el('rbi-inv-foot-total').textContent = wf.needsNegotiation && !wf.negotiatedSet
      ? 'Negotiated fee needed'
      : fmtMoney(totals.total, currency);
    el('rbi-total-label').textContent = wf.needsNegotiation && !wf.negotiatedSet ? 'Invoice total (needs negotiated fee)' : 'Invoice total';
    el('rbi-note-tax').textContent = taxNoteText(totals.taxComponents, currency);
    if (!customer) {
      el('rbi-breakdown-sub').textContent = 'select a customer to compute the waterfall';
    } else if (!customerPricingOverride(customer.id)) {
      el('rbi-breakdown-sub').textContent = 'computed from the default pricing agreement for ' + customer.name;
    } else {
      el('rbi-breakdown-sub').textContent = 'computed from ' + customer.name + "'s custom waterfall";
    }
    renderInvoiceLinePreview({
      month: strOf(el('rbi-inv-month').value),
      revenue: revenue,
      currency: currency,
      waterfallRows: rowsWithNegotiated,
      supportTypeName: supportTypeName,
      supportTypeFee: supportTypeFee,
      lineItems: _formLines,
      totals: totals,
      needsNegotiatedFee: wf.needsNegotiation && !wf.negotiatedSet
    });
    return wf;
  }

  /* Action buttons rendered for the open invoice. */
  function renderModalActions() {
    var box = el('rbi-inv-actions');
    if (!box) return;
    var actions = [];
    var statusChange = el('rbi-inv-status-change');
    var statusSelect = el('rbi-inv-status-select');
    var openInvoice = _editInvoiceId ? findInvoiceById(_editInvoiceId) : null;
    if (statusChange) statusChange.style.display = openInvoice && canWrite() ? 'flex' : 'none';
    if (statusSelect && openInvoice) {
      statusSelect.value = openInvoice.status;
      statusSelect.disabled = !canWrite();
    }
    if (openInvoice) {
      actions.push(buttonHtml('inv-print', iconUse('printer') + '<span>Print / PDF</span>', 'accent'));
      actions.push(buttonHtml('inv-email', iconUse('mail') + '<span>Email</span>', 'accent'));
      actions.push(buttonHtml('inv-copy', iconUse('invoice') + '<span>Copy invoice</span>', ''));
      if (canWrite()) actions.push(buttonHtml('inv-duplicate', iconUse('invoice') + '<span>Duplicate</span>', ''));
      if (canAdmin()) actions.push(buttonHtml('inv-delete', _armDeleteId === openInvoice.id ? '<span>Confirm delete?</span>' : iconUse('x') + '<span>Delete</span>', 'danger'));
    }
    var actionBar = el('rbi-inv-actionbar');
    if (actionBar) actionBar.style.display = actions.length ? 'flex' : 'none';
    box.innerHTML = actions.join('');
  }
  function buttonHtml(action, label, variant, statusValue) {
    var variantClass = variant ? ' rbi-rowbtn-' + variant : '';
    return '<button type="button" class="rbi-rowbtn' + variantClass + '" data-act="' + action + '"' +
      (statusValue ? ' data-status="' + statusValue + '"' : '') +
      ' data-id="' + escHtml(_editInvoiceId || '') + '">' + label + '</button>';
  }

  /* ── Invoice operations ── */
  function invoiceNumberDateKey(issueDate) {
    var dateKey = strOf(issueDate).slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(dateKey) ? dateKey : todayIso();
  }
  function assignInvoiceNumber(issueDate) {
    var dateKey = invoiceNumberDateKey(issueDate);
    var counters = DB.settings.invoiceDailyCounters || (DB.settings.invoiceDailyCounters = {});
    var nextSequence = Math.max(1, Math.floor(numOf(counters[dateKey])) + 1);
    var numberPrefix = DB.settings.prefix + '-' + dateKey + '-';
    /* Existing new-format numbers win over the stored counter, so importing a
       record can never produce a duplicate number for the same issue date. */
    (DB.invoices || []).forEach(function (invoice) {
      if (!invoice || !invoice.number) return;
      var number = strOf(invoice.number);
      if (number.indexOf(numberPrefix) !== 0) return;
      var existingSequence = parseInt(number.slice(numberPrefix.length), 10);
      if (isFinite(existingSequence) && existingSequence >= nextSequence) nextSequence = existingSequence + 1;
    });
    counters[dateKey] = nextSequence;
    return numberPrefix + nextSequence;
  }

  function oldInvoiceNumberMatch(invoice) {
    return strOf(invoice && invoice.number).match(/^(.+)-(\d{4})-(\d{3})$/);
  }
  function oldFormatInvoices() {
    return DB.invoices.filter(function (invoice) { return !!oldInvoiceNumberMatch(invoice); });
  }
  function renderInvoiceNumberingSettings() {
    var button = el('rbi-btn-renumber-old');
    var hint = el('rbi-renumber-hint');
    if (!button && !hint) return;
    var oldInvoices = oldFormatInvoices();
    var hasOldInvoices = oldInvoices.length > 0;
    if (button) {
      button.style.display = hasOldInvoices ? '' : 'none';
      button.disabled = !canAdmin();
      var buttonLabel = button.querySelector('span');
      if (buttonLabel) {
        buttonLabel.textContent = _renumberOldArmed
          ? 'Confirm update'
          : 'Update ' + oldInvoices.length + ' old invoice ID' + (oldInvoices.length === 1 ? '' : 's');
      }
    }
    if (hint) {
      hint.style.display = hasOldInvoices ? '' : 'none';
      hint.textContent = !hasOldInvoices
        ? ''
        : (canAdmin()
          ? 'Only old prefix-year-sequence numbers are changed. New date-based numbers are left alone; click again after the first click to confirm.'
          : 'Only admins can update old invoice IDs.');
    }
    if (!hasOldInvoices) _renumberOldArmed = false;
  }
  function requestRenumberOldInvoices() {
    if (!canAdmin()) return;
    var oldInvoices = oldFormatInvoices();
    if (!oldInvoices.length) {
      tool.notify('No old-format invoice IDs remain.', 'info');
      return;
    }
    if (!_renumberOldArmed) {
      _renumberOldArmed = true;
      renderInvoiceNumberingSettings();
      tool.notify('Click Confirm update to renumber ' + oldInvoices.length + ' old invoice ID' + (oldInvoices.length === 1 ? '' : 's') + '.', 'warning');
      return;
    }
    _renumberOldArmed = false;
    oldInvoices.sort(function (a, b) {
      var dateCompare = strOf(a.issuedAt).localeCompare(strOf(b.issuedAt));
      if (dateCompare) return dateCompare;
      var aOld = oldInvoiceNumberMatch(a);
      var bOld = oldInvoiceNumberMatch(b);
      return (aOld ? parseInt(aOld[3], 10) : 0) - (bOld ? parseInt(bOld[3], 10) : 0);
    });
    var nowIso = new Date().toISOString();
    oldInvoices.forEach(function (invoice) {
      invoice.number = assignInvoiceNumber(invoice.issuedAt);
      invoice.updatedAt = nowIso;
    });
    persistNow();
    renderAll();
    tool.notify('Updated ' + oldInvoices.length + ' old invoice ID' + (oldInvoices.length === 1 ? '' : 's') + '.', 'success');
  }

  var INVOICE_CLIPBOARD_KEY = 'rbi_invoice_clipboard_v1';
  function invoiceClipboardText(invoice) {
    var copy = JSON.parse(JSON.stringify(invoice));
    delete copy.id;
    delete copy.number;
    delete copy.status;
    delete copy.issuedAt;
    delete copy.createdAt;
    delete copy.updatedAt;
    delete copy.sentAt;
    delete copy.paidAt;
    delete copy.activityLog;
    copy.paymentMethods = [];
    copy.paymentMethodsCaptured = false;
    return JSON.stringify({ kind: 'rbi-invoice', version: 1, invoice: copy });
  }
  function storeInvoiceClipboardFallback(text) {
    try { localStorage.setItem(INVOICE_CLIPBOARD_KEY, text); } catch (storageError) {}
  }
  function readInvoiceClipboardFallback() {
    try { return localStorage.getItem(INVOICE_CLIPBOARD_KEY) || ''; } catch (storageError) { return ''; }
  }
  function copyTextToClipboard(text, callback) {
    var finished = false;
    function finish(error) {
      if (finished) return;
      finished = true;
      callback(error);
    }
    function legacyCopy() {
      var textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.cssText = 'position:fixed;left:-10000px;top:0;opacity:0;';
      document.body.appendChild(textarea);
      var copied = false;
      try {
        textarea.select();
        copied = document.execCommand('copy');
      } catch (copyError) {
        copied = false;
      }
      textarea.remove();
      finish(copied ? null : new Error('Clipboard write was blocked.'));
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(function () { finish(null); }, legacyCopy);
      return;
    }
    legacyCopy();
  }
  function readTextFromClipboard(callback) {
    if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
      navigator.clipboard.readText().then(function (text) {
        if (strOf(text).trim()) callback(null, text);
        else callback(new Error('The clipboard does not contain invoice text.'));
      }, function () {
        callback(new Error('Clipboard read was blocked.'));
      });
      return;
    }
    callback(new Error('Clipboard read is not available in this browser.'));
  }
  function copyInvoiceToClipboard(invoiceId) {
    var invoice = findInvoiceById(invoiceId);
    if (!invoice) return;
    var text = invoiceClipboardText(invoice);
    storeInvoiceClipboardFallback(text);
    copyTextToClipboard(text, function (clipboardError) {
      if (clipboardError) {
        tool.notify('Invoice copied for this tool. Clipboard access is blocked; use Paste invoice in this browser.', 'warning');
        return;
      }
      tool.notify('Invoice copied. Open Paste invoice in another tab or tool instance.', 'success');
    });
  }
  function parseClipboardInvoice(text) {
    var parsed;
    try { parsed = JSON.parse(text); } catch (parseError) { parsed = null; }
    if (!parsed || typeof parsed !== 'object') {
      try { parsed = JSON.parse(readInvoiceClipboardFallback()); } catch (fallbackError) { parsed = null; }
    }
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.kind === 'rbi-invoice' && parsed.invoice && typeof parsed.invoice === 'object') return parsed.invoice;
    if (parsed.billingMode || parsed.lineItems || parsed.customerName) return parsed;
    try {
      var fallback = JSON.parse(readInvoiceClipboardFallback());
      if (fallback && fallback.kind === 'rbi-invoice' && fallback.invoice) return fallback.invoice;
    } catch (fallbackError) {}
    return null;
  }
  function pasteInvoiceFromClipboard() {
    if (!canWrite()) return;
    function finishPaste(text) {
      var source = parseClipboardInvoice(text);
      if (!source) {
        tool.notify('The clipboard does not contain a copied invoice. Use Copy invoice first.', 'warning');
        return;
      }
      var pasted = normalizeInvoice(source);
      if (!pasted) {
        tool.notify('The copied invoice could not be read.', 'error');
        return;
      }
      var nowIso = new Date().toISOString();
      pasted.id = uid('inv');
      pasted.number = assignInvoiceNumber(todayIso());
      pasted.status = 'draft';
      pasted.issuedAt = todayIso();
      pasted.createdAt = nowIso;
      pasted.updatedAt = nowIso;
      pasted.sentAt = '';
      pasted.paidAt = '';
      pasted.paymentMethods = [];
      pasted.paymentMethodsCaptured = false;
      var copiedCustomerMissing = !!pasted.customerId && !findCustomerById(pasted.customerId);
      DB.invoices.push(pasted);
      persistNow();
      renderAll();
      openInvoiceModal(pasted.id);
      tool.notify('Invoice pasted as a new draft' + (pasted.number ? ' (' + pasted.number + ')' : '') + '.' +
        (copiedCustomerMissing ? ' The customer is not in the current list; the copied customer details were kept.' : ''),
        copiedCustomerMissing ? 'warning' : 'success');
    }
    readTextFromClipboard(function (readError, text) {
      if (!readError && strOf(text).trim()) {
        finishPaste(text);
        return;
      }
      var fallbackText = readInvoiceClipboardFallback();
      if (fallbackText) finishPaste(fallbackText);
      else tool.notify('Clipboard access is blocked and no copied invoice was found in this browser.', 'warning');
    });
  }

  function saveInvoiceFromForm() {
    var mode = currentInvoiceBillingMode();
    var month = mode === 'standard' ? '' : strOf(el('rbi-inv-month').value);
    if (!month && mode !== 'standard') { tool.notify('Choose the billing month first.', 'error'); return; }
    var customerId = el('rbi-inv-customer').value;
    var customer = findCustomerById(customerId);
    var existing = _editInvoiceId ? findInvoiceById(_editInvoiceId) : null;
    if (!existing && (!customer || !isActiveCustomer(customer))) {
      tool.notify('Only active customers can receive a new invoice.', 'error');
      return;
    }
    if (!customer && !existing) {
      tool.notify('Select a customer first - customers come from ' + customerType() + '.', 'error');
      return;
    }
    var currency = validCurrency(el('rbi-inv-currency').value);
    var taxRatePct = clampNum(numOf(el('rbi-inv-taxrate').value), 0, 100);
    var lineItems = _formLines
      .map(function (line) {
        return {
          id: line.id || uid('ln'),
          description: strOf(line.description).trim(),
          quantity: mode === 'standard' ? (numOf(line.quantity) || 1) : 1,
          unitPrice: mode === 'standard' ? round2(numOf(line.unitPrice)) : 0,
          amount: mode === 'standard'
            ? lineItemAmount(line, 'standard')
            : round2(numOf(line.amount))
        };
      })
      .filter(function (line) { return line.description || line.amount > 0; });
    var lineItemsTotal = lineItems.reduce(function (sum, line) { return round2(sum + lineItemAmount(line, mode)); }, 0);
    if (mode === 'standard' && (!lineItems.length || lineItemsTotal <= 0)) {
      tool.notify('Add at least one invoice item with a description and a positive amount.', 'error');
      return;
    }
    var revenue = 0;
    var wf = null;
    var supportType = null;
    var supportTypeFee = 0;
    var extraTotal = lineItemsTotal;
    if (mode === 'revenue') {
      revenue = round2(numOf(el('rbi-inv-revenue').value));
      var applyMinimum = el('rbi-inv-minimum').checked;
      var negotiatedInput = el('rbi-inv-negotiated').value.trim();
      var negotiatedFee = negotiatedInput === '' ? null : round2(numOf(negotiatedInput));
      var brackets = bracketsForCustomer(customerId);
      wf = calculateWaterfall(revenue, brackets, applyMinimum, negotiatedFee);
      if (wf.needsNegotiation && !wf.negotiatedSet) {
        tool.notify('Revenue is above CA $3,000,000 - enter the negotiated fee for that portion.', 'error');
        return;
      }
      supportType = findSupportTypeById(el('rbi-inv-support').value);
      supportTypeFee = supportType ? supportType.fee : 0;
      extraTotal = round2(supportTypeFee + lineItemsTotal);
    }
    var taxComponents = currentInvoiceTaxComponents();
    var totals = computeInvoiceTotals(wf ? wf.fee : 0, extraTotal, taxRatePct, taxComponents);
    var customerCountry = normalizeCountryValue(el('rbi-inv-country').value);
    var customerProvince = normalizeProvinceValue(el('rbi-inv-province').value, customerCountry);
    var nowIso = new Date().toISOString();

    if (existing && existing.status !== 'draft') return;
    var inv = existing || {
      id: uid('inv'),
      status: 'draft',
      issuedAt: todayIso(),
      createdAt: nowIso,
      activityLog: []
    };
    if (!inv.number) inv.number = assignInvoiceNumber(inv.issuedAt);
    inv.billingMode = mode;
    inv.month = month;
    inv.customerId = customer ? customer.id : customerId;
    inv.customerName = customer ? customer.name : existing.customerName;
    var customerEmails = customer
      ? normalizeEmailAddresses([customer.email, customer.emails])
      : normalizeEmailAddresses([existing && existing.customerEmails, existing && existing.customerEmail]);
    inv.customerEmails = customerEmails;
    inv.customerEmail = customerEmails[0] || '';
    inv.customerAddress = customer
      ? customerAddressLineForLocation(customer, customerCountry, customerProvince)
      : existing.customerAddress;
    inv.customerCountry = customerCountry;
    inv.customerProvince = customerProvince;
    inv.pricingSource = mode === 'standard' ? 'standard' : (customerPricingOverride(inv.customerId) ? 'custom' : 'default');
    inv.revenue = revenue;
    inv.currency = currency;
    inv.applyMinimum = mode === 'revenue' ? el('rbi-inv-minimum').checked : false;
    inv.negotiatedFee = wf && wf.needsNegotiation ? wf.negotiatedApplied : null;
    inv.supportTypeId = supportType ? supportType.id : '';
    inv.supportTypeName = supportType ? supportType.name : '';
    inv.supportTypeFee = supportTypeFee;
    inv.lineItems = lineItems;
    inv.extraTotal = extraTotal;
    inv.subtotal = totals.subtotal;
    inv.taxRate = totals.taxRate;
    inv.taxLabel = taxComponents.map(function (component) { return component.label; }).join(' + ');
    inv.taxComponents = totals.taxComponents;
    inv.fee = wf ? wf.fee : 0;
    inv.taxAmount = totals.taxAmount;
    inv.total = totals.total;
    inv.breakdown = wf ? wf.rows : [];
    inv.pricingSnapshot = wf ? {
      brackets: copyBrackets(bracketsForCustomer(customerId)),
      negotiatedNote: negotiatedNoteForCustomer(customerId),
      pricingSource: inv.pricingSource
    } : null;
    inv.dueDate = strOf(el('rbi-inv-due').value);
    inv.notes = strOf(el('rbi-inv-notes').value);
    inv.paymentMethods = invoicePaymentMethodSnapshot();
    inv.paymentMethodsCaptured = true;
    inv.updatedAt = nowIso;

    if (!existing) DB.invoices.push(inv);
    persistNow();
    closeModal();
    renderAll();
    tool.notify('Invoice ' + inv.number + ' saved for ' + (inv.customerName || 'the customer') + '.', 'success');
  }

  function markInvoiceStatus(invoiceId, status) {
    var inv = findInvoiceById(invoiceId);
    if (!inv || inv.status === status) return;
    if (!canWrite()) return;
    if (['draft', 'sent', 'paid', 'void'].indexOf(status) === -1) return;
    var nowIso = new Date().toISOString();
    inv.status = status;
    /* Moving backward clears the later milestone so the dates match the
       visible status. Void keeps its existing history. */
    if (status === 'draft') {
      inv.sentAt = '';
      inv.paidAt = '';
    } else if (status === 'sent') {
      inv.paidAt = '';
      if (!inv.sentAt) inv.sentAt = nowIso;
    } else if (status === 'paid') {
      if (!inv.paidAt) inv.paidAt = todayIso();
    }
    if ((status === 'sent' || status === 'paid') && !inv.paymentMethodsCaptured) {
      inv.paymentMethods = invoicePaymentMethodSnapshot();
      inv.paymentMethodsCaptured = true;
    }
    inv.updatedAt = nowIso;
    persistNow();
    renderAll();
    if (_editInvoiceId === invoiceId) openInvoiceModal(invoiceId);
    tool.notify('Invoice ' + (inv.number || 'Unnumbered') + ' changed to ' + invoiceStatusLabel(status) + '.', 'success');
  }

  function duplicateInvoice(invoiceId) {
    var inv = findInvoiceById(invoiceId);
    if (!inv || !canWrite()) return;
    var copy = JSON.parse(JSON.stringify(inv));
    copy.id = uid('inv');
    copy.number = '';
    copy.status = 'draft';
    copy.issuedAt = todayIso();
    copy.sentAt = '';
    copy.paidAt = '';
    copy.activityLog = [];
    copy.paymentMethods = [];
    copy.paymentMethodsCaptured = false;
    copy.createdAt = new Date().toISOString();
    copy.updatedAt = copy.createdAt;
    copy.notes = inv.notes ? inv.notes + ' (copy)' : 'Copy of ' + invoicePeriodLabel(inv);
    DB.invoices.push(copy);
    persistNow();
    renderAll();
    openInvoiceModal(copy.id);
    tool.notify('Invoice duplicated. The copy is not sent yet.', 'info');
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
    if (!DB.invoices.length) _emptyInvoiceSaveApproved = true;
    delete _selectedInvoiceIds[invoiceId];
    persistNow();
    closeModal();
    renderAll();
    tool.notify('Invoice deleted.', 'info');
  }

  /* ── Customer management (CMS objects) ── */
  function renderCustomerEmailRows(focusIndex) {
    var container = el('rbi-cu-additional-emails');
    if (!container) return;
    var writable = canWrite() && !_customerSaving;
    if (!_customerAdditionalEmails.length) {
      container.innerHTML = '<p class="rbi-hint">No additional invoice emails yet.</p>';
      return;
    }
    container.innerHTML = _customerAdditionalEmails.map(function (email, index) {
      return '<div class="rbi-email-row" data-customer-email-row="' + index + '">' +
        '<input type="email" class="rbi-input" data-customer-email-input autocomplete="email" placeholder="accounts@customer.com" value="' + escHtml(email) + '"' + (writable ? '' : ' disabled') + '>' +
        '<button type="button" class="rbi-iconbtn rbi-iconbtn-danger" data-customer-email-remove="' + index + '" title="Remove this invoice email"' + (writable ? '' : ' disabled') + '>' +
          iconUse('x') +
        '</button>' +
      '</div>';
    }).join('');
    var inputs = container.querySelectorAll('[data-customer-email-input]');
    for (var i = 0; i < inputs.length; i++) {
      (function (index, input) {
        input.addEventListener('input', function () {
          _customerAdditionalEmails[index] = this.value;
          var row = this.parentNode;
          if (row && row.classList) row.classList.remove('is-invalid');
        });
      })(i, inputs[i]);
    }
    if (typeof focusIndex === 'number' && inputs[focusIndex]) inputs[focusIndex].focus({ preventScroll: true });
  }
  function addCustomerEmailRecipient() {
    if (!canWrite() || _customerSaving) return;
    _customerAdditionalEmails.push('');
    renderCustomerEmailRows(_customerAdditionalEmails.length - 1);
  }
  function removeCustomerEmailRecipient(index) {
    if (!canWrite() || _customerSaving) return;
    _customerAdditionalEmails.splice(index, 1);
    renderCustomerEmailRows(Math.max(0, index - 1));
  }
  function collectCustomerAdditionalEmails() {
    var container = el('rbi-cu-additional-emails');
    if (!container) return [];
    var inputs = container.querySelectorAll('[data-customer-email-input]');
    var values = [];
    var seen = {};
    Array.prototype.slice.call(inputs).forEach(function (input) {
      var value = strOf(input.value).trim();
      var key = value.toLowerCase();
      if (!value || seen[key]) return;
      seen[key] = true;
      values.push(value);
    });
    return values;
  }
  function validateCustomerEmailInputs() {
    var primary = el('rbi-cu-email');
    if (primary) {
      primary.classList.remove('is-invalid');
      if (strOf(primary.value).trim() && !isValidEmailAddress(primary.value)) {
        primary.classList.add('is-invalid');
        primary.focus({ preventScroll: true });
        tool.notify('Enter a valid billing email, or leave it empty.', 'error');
        return false;
      }
    }
    var container = el('rbi-cu-additional-emails');
    var inputs = container ? container.querySelectorAll('[data-customer-email-input]') : [];
    for (var i = 0; i < inputs.length; i++) {
      var input = inputs[i];
      var row = input.parentNode;
      if (row && row.classList) row.classList.remove('is-invalid');
      if (strOf(input.value).trim() && !isValidEmailAddress(input.value)) {
        if (row && row.classList) row.classList.add('is-invalid');
        input.focus({ preventScroll: true });
        tool.notify('Enter a valid email address for every invoice email.', 'error');
        return false;
      }
    }
    return true;
  }
  function openCustomerModal(customerId) {
    if (!canWrite()) return;
    var customer = customerId ? findCustomerById(customerId) : null;
    if (customerId && !customer) {
      tool.notify('That customer is not in the loaded list. Refresh the customer list and try again.', 'warning');
      return;
    }
    _editCustomerId = customer ? customer.id : null;
    var override = customer ? customerPricingOverride(customer.id) : null;
    _customerPricingDraft = {
      brackets: override ? copyBrackets(override.brackets) : copyBrackets(DB.pricing.brackets),
      negotiatedNote: override ? override.negotiatedNote : ''
    };
    var address = customer ? customer.address : { address: '', city: '', state: '', postal: '', country: '' };
    el('rbi-cu-modal-title').textContent = customer ? 'Edit customer' : 'Add customer';
    el('rbi-cu-source').textContent = customer
      ? 'Record in ' + customerType() + ' · ' + customer.id
      : 'Creates a record in ' + customerType();
    el('rbi-cu-name').value = customer ? (customer.legalName || customer.name) : '';
    el('rbi-cu-trade').value = customer ? customer.tradeName : '';
    renderCustomerStatusSelect(customer ? customer.status : 'Active');
    el('rbi-cu-contact').value = customer ? customer.contactName : '';
    var primaryEmail = customer ? customer.email : '';
    var customerEmails = customer ? normalizeEmailAddresses([customer.email, customer.emails]) : [];
    _customerAdditionalEmails = customerEmails.filter(function (email) {
      return email.toLowerCase() !== primaryEmail.toLowerCase();
    });
    if (!primaryEmail && _customerAdditionalEmails.length) primaryEmail = _customerAdditionalEmails.shift();
    el('rbi-cu-email').value = primaryEmail;
    renderCustomerEmailRows();
    el('rbi-cu-phone').value = customer ? customer.phone : '';
    el('rbi-cu-taxid').value = customer ? customer.taxNumber : '';
    el('rbi-cu-address').value = address.address || '';
    el('rbi-cu-city').value = address.city || '';
    renderCountrySelect(el('rbi-cu-country'), address.country || '');
    renderProvinceSelect(el('rbi-cu-state'), address.state || '', address.country || '');
    el('rbi-cu-postal').value = address.postal || '';
    el('rbi-cu-notes').value = customer ? customer.notes : '';
    renderPaymentTermsSelect(el('rbi-cu-terms'), customer ? customer.paymentTerms : DB.settings.paymentTerms);
    renderCurrencySelect(el('rbi-cu-currency'), customer ? customer.currency : DB.settings.currency);
    renderInvoiceDeliverySelect(el('rbi-cu-delivery'), customer ? customer.invoiceDelivery : 'Email');
    el('rbi-cu-taxexempt').checked = customer ? !!customer.taxExempt : false;
    el('rbi-cu-porequired').checked = customer ? !!customer.purchaseOrderRequired : false;
    el('rbi-cu-ponumber').value = customer ? strOf(customer.purchaseOrderNumber) : '';
    el('rbi-cu-accountnumber').value = customer ? strOf(customer.accountNumber) : '';
    el('rbi-cu-creditlimit').value = customer ? strOf(customer.creditLimit) : '';
    el('rbi-cu-invoicenotes').value = customer ? strOf(customer.invoiceNotes) : '';
    el('rbi-cu-use-default').checked = !override;
    toggleCustomerPricingBlock();
    var openButton = el('rbi-cu-open-app');
    if (openButton) openButton.style.display = customer ? '' : 'none';
    setCustomerSaveBusy(false);
    el('rbi-cu-backdrop').style.display = 'flex';
    syncPageScrollLock();
    tool.resize();
    var nameInput = el('rbi-cu-name');
    if (nameInput) nameInput.focus({ preventScroll: true });
  }

  function closeCustomerModal() {
    if (_customerSaving) return;
    el('rbi-cu-backdrop').style.display = 'none';
    _editCustomerId = null;
    _customerPricingDraft = null;
    _customerAdditionalEmails = [];
    syncPageScrollLock();
  }

  function toggleCustomerPricingBlock() {
    var useDefault = el('rbi-cu-use-default').checked;
    el('rbi-cu-price-block').style.display = useDefault ? 'none' : 'block';
    if (!useDefault) renderCustomerBracketRows();
  }

  function setCustomerSaveBusy(isBusy) {
    _customerSaving = !!isBusy;
    var saveButton = el('rbi-cu-save');
    if (!saveButton) return;
    saveButton.disabled = !!isBusy;
    var label = saveButton.querySelector ? saveButton.querySelector('span') : null;
    if (label) label.textContent = isBusy ? 'Saving…' : 'Save customer';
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
          '<td data-label="Bracket">' + escHtml(b.label) + '</td>' +
          '<td data-label="Type"><span class="rbi-bd-capped">Minimum fee</span></td>' +
          '<td data-label="Minimum fee">' + minimumFeeCell + '</td>' +
          '<td data-label="Cumulative max" class="rbi-num-right">' + fmtMoney(cumulative[index], currency) + '</td>' +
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
          '<td data-label="Bracket">' + escHtml(b.label) + '</td>' +
          '<td data-label="Rate">' + rateCell + '</td>' +
          '<td data-label="Cap">' + capCell + '</td>' +
          '<td data-label="Cumulative max" class="rbi-num-right">' + fmtMoney(cumulative[index], currency) + '</td>' +
        '</tr>';
      }
      var negotiatedCell = writable
        ? '<input type="text" id="rbi-cux-note" class="rbi-input rbi-cux-input rbi-px-input-wide" placeholder="Custom - agreed per contract" value="' + escHtml(_customerPricingDraft.negotiatedNote) + '">'
        : '<span class="rbi-ro-value">' + escHtml(_customerPricingDraft.negotiatedNote || 'Custom - agreed per contract') + '</span>';
      return '<tr>' +
        '<td data-label="Bracket">' + escHtml(b.label) + '</td>' +
        '<td data-label="Type"><span class="rbi-bd-capped">Negotiated</span></td>' +
        '<td data-label="Agreed fee / notes">' + negotiatedCell + '</td>' +
        '<td data-label="Cumulative max" class="rbi-num-right">-</td>' +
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

  function readCustomerDraftFromForm() {
    var legalName = strOf(el('rbi-cu-name').value).trim();
    var tradeName = strOf(el('rbi-cu-trade').value).trim();
    var status = strOf(el('rbi-cu-status').value).trim();
    return {
      name: legalName || tradeName,
      legalName: legalName,
      tradeName: tradeName,
      status: status,
      contactName: strOf(el('rbi-cu-contact').value).trim(),
      email: strOf(el('rbi-cu-email').value).trim(),
      additionalEmails: collectCustomerAdditionalEmails(),
      phone: strOf(el('rbi-cu-phone').value).trim(),
      taxNumber: strOf(el('rbi-cu-taxid').value).trim(),
      notes: strOf(el('rbi-cu-notes').value).trim(),
      paymentTerms: strOf(el('rbi-cu-terms').value).trim() || DB.settings.paymentTerms,
      currency: strOf(el('rbi-cu-currency').value).trim() || DB.settings.currency,
      taxExempt: !!el('rbi-cu-taxexempt').checked,
      invoiceDelivery: strOf(el('rbi-cu-delivery').value).trim() || 'Email',
      purchaseOrderRequired: !!el('rbi-cu-porequired').checked,
      purchaseOrderNumber: strOf(el('rbi-cu-ponumber').value).trim(),
      invoiceNotes: strOf(el('rbi-cu-invoicenotes').value).trim(),
      accountNumber: strOf(el('rbi-cu-accountnumber').value).trim(),
      creditLimit: strOf(el('rbi-cu-creditlimit').value).trim(),
      address: {
        address: strOf(el('rbi-cu-address').value).trim(),
        city: strOf(el('rbi-cu-city').value).trim(),
        state: strOf(el('rbi-cu-state').value).trim(),
        postal: strOf(el('rbi-cu-postal').value).trim(),
        country: strOf(el('rbi-cu-country').value).trim()
      },
      useDefaultPricing: el('rbi-cu-use-default').checked
    };
  }

  function pickCustomerKey(bag, candidates, fallback) {
    for (var i = 0; i < candidates.length; i++) {
      if (Object.prototype.hasOwnProperty.call(bag, candidates[i])) return candidates[i];
    }
    return fallback;
  }

  function buildCustomerEmailListRows(existingRows, emails) {
    var existingByValue = {};
    (Array.isArray(existingRows) ? existingRows : []).forEach(function (row) {
      if (typeof row === 'string') {
        if (row.trim()) existingByValue[row.trim().toLowerCase()] = { label: '' };
        return;
      }
      if (!isPlainObject(row)) return;
      var value = firstText(row.value, row.email, row.address);
      if (!value) return;
      existingByValue[value.toLowerCase()] = { id: strOf(row.id), label: firstText(row.label, row.type) };
    });
    return normalizeEmailAddresses(emails).map(function (email) {
      var existing = existingByValue[email.toLowerCase()] || {};
      return {
        id: existing.id || uid('em'),
        label: existing.label || 'Invoice',
        value: email
      };
    });
  }

  /* CustomerProfile records keep their identity under values.core_* and their
     billing lists beside it. Rebuild the whole field value, preserving lists,
     research, profile keys and meta so the CustomerProfile tool keeps working. */
  function buildCustomerProfileWritePayload(record, draft) {
    var root = record && record.profileRoot ? copyFieldBag(record.profileRoot) : {
      version: 2,
      customerType: 'company',
      segmentKey: '',
      profileKey: '',
      profileKeys: [],
      focus: [],
      presetFocus: [],
      showAllSections: false,
      values: {},
      lists: { emails: [], invoiceEmails: [], phones: [], addresses: [], contacts: [], interactions: [] },
      research: {},
      customProfiles: [],
      ui: {},
      meta: { createdAt: new Date().toISOString(), updatedAt: '', updatedByName: '' }
    };
    var values = isPlainObject(root.values) ? copyFieldBag(root.values) : {};
    var legalName = draft.legalName || draft.tradeName || draft.name;
    values.core_legalName = legalName;
    if (Object.prototype.hasOwnProperty.call(values, 'billingLegalName')) values.billingLegalName = legalName;
    var tradeKey = pickCustomerKey(values, ['core_tradeName', 'tradeName'], 'core_tradeName');
    values[tradeKey] = draft.tradeName;
    var statusKey = pickCustomerKey(values, ['core_status', 'status', 'customerStatus', 'accountStatus'], 'core_status');
    values[statusKey] = draft.status;
    var emailKey = pickCustomerKey(values, ['billingEmail', 'email', 'primaryEmail', 'core_email'], 'billingEmail');
    values[emailKey] = draft.email;
    var invoiceEmails = normalizeEmailAddresses([draft.email].concat(draft.additionalEmails || [], draft.emails || []));
    var additionalInvoiceEmails = invoiceEmails.filter(function (email) { return email.toLowerCase() !== strOf(draft.email).toLowerCase(); });
    var phoneKey = pickCustomerKey(values, ['billingPhone', 'phone', 'primaryPhone', 'core_phone'], 'billingPhone');
    values[phoneKey] = draft.phone;
    var contactKey = pickCustomerKey(values, ['billingContactName', 'contactName', 'primaryContactName'], 'billingContactName');
    values[contactKey] = draft.contactName;
    var taxKey = pickCustomerKey(values, ['billingTaxId', 'core_taxNumber', 'taxNumber', 'taxId'], 'billingTaxId');
    values[taxKey] = draft.taxNumber;
    values.billingAddressLine1 = draft.address.address;
    values.billingCity = draft.address.city;
    values.billingRegion = draft.address.state;
    values.billingPostal = draft.address.postal;
    values.billingCountry = draft.address.country;
    var notesKey = pickCustomerKey(values, ['core_notes', 'notes', 'internalNotes'], 'core_notes');
    values[notesKey] = draft.notes;
    var termsKey = pickCustomerKey(values, ['paymentTerms', 'payment_terms', 'invoicePaymentTerms', 'terms'], 'paymentTerms');
    values[termsKey] = draft.paymentTerms;
    var currencyKey = pickCustomerKey(values, ['currency', 'invoiceCurrency', 'billingCurrency'], 'currency');
    values[currencyKey] = draft.currency;
    var taxExemptKey = pickCustomerKey(values, ['taxExempt', 'tax_exempt', 'isTaxExempt'], 'taxExempt');
    values[taxExemptKey] = !!draft.taxExempt;
    var deliveryKey = pickCustomerKey(values, ['invoiceDelivery', 'deliveryMethod', 'invoiceMethod'], 'invoiceDelivery');
    values[deliveryKey] = draft.invoiceDelivery;
    var poRequiredKey = pickCustomerKey(values, ['purchaseOrderRequired', 'poRequired'], 'purchaseOrderRequired');
    values[poRequiredKey] = !!draft.purchaseOrderRequired;
    var poNumberKey = pickCustomerKey(values, ['purchaseOrderNumber', 'poNumber', 'purchaseOrder'], 'purchaseOrderNumber');
    values[poNumberKey] = draft.purchaseOrderNumber;
    var invoiceNotesKey = pickCustomerKey(values, ['invoiceNotes', 'billingNotes', 'invoiceNote'], 'invoiceNotes');
    values[invoiceNotesKey] = draft.invoiceNotes;
    var accountKey = pickCustomerKey(values, ['accountNumber', 'customerAccountNumber'], 'accountNumber');
    values[accountKey] = draft.accountNumber;
    var creditKey = pickCustomerKey(values, ['creditLimit'], 'creditLimit');
    values[creditKey] = draft.creditLimit;
    root.values = values;

    if (!isPlainObject(root.lists)) root.lists = { emails: [], invoiceEmails: [], phones: [], addresses: [], contacts: [], interactions: [] };
    if (!Array.isArray(root.lists.emails)) root.lists.emails = [];
    root.lists.invoiceEmails = buildCustomerEmailListRows(root.lists.invoiceEmails || legacyInvoiceEmailRows(root.lists), additionalInvoiceEmails);
    if (!Array.isArray(root.lists.phones)) root.lists.phones = [];
    if (draft.phone && !root.lists.phones.length) {
      root.lists.phones.push({ id: uid('ph'), label: 'Billing', value: draft.phone });
    }
    if (isPlainObject(root.meta)) root.meta.updatedAt = new Date().toISOString();

    var bagKey = record ? record.profileRootKey : inferredCustomerBagKey();
    var payload = {};
    if (bagKey) payload[bagKey] = (record && record.profileRootAsString) ? JSON.stringify(root) : root;
    else return root;
    return payload;
  }

  /* Writes the customer's values back into the shape that is already stored in
     the CMS. Existing keys are preserved, so a customers app with its own field
     ids keeps working; a new record uses the canonical customerProfile bag. */
  function buildCustomerWritePayload(record, draft) {
    if ((record && record.profileFormat === 'customerProfile') || (!record && _customerProfileShapeDetected)) {
      return buildCustomerProfileWritePayload(record, draft);
    }
    var bag = record ? copyFieldBag(record.bag) : {};
    var bagKey = record ? record.bagKey : inferredCustomerBagKey();
    var bagAsString = record ? !!record.bagAsString : false;

    var nameKey = pickCustomerKey(bag, ['legalName', 'core_legalName', 'billingLegalName', 'customerName', 'companyName', 'tradeName', 'core_tradeName', 'fullName', 'name'], 'legalName');
    bag[nameKey] = draft.legalName || draft.name;
    var tradeKey = pickCustomerKey(bag, ['tradeName', 'core_tradeName'], 'tradeName');
    bag[tradeKey] = draft.tradeName;
    var statusKey = pickCustomerKey(bag, ['status', 'core_status', 'customerStatus', 'accountStatus'], 'status');
    bag[statusKey] = draft.status;
    var emailKey = pickCustomerKey(bag, ['billingEmail', 'email', 'primaryEmail', 'core_email', 'contactEmail'], 'email');
    bag[emailKey] = draft.email;
    var invoiceEmails = normalizeEmailAddresses([draft.email].concat(draft.additionalEmails || [], draft.emails || []));
    bag.invoiceEmails = invoiceEmails;
    var phoneKey = pickCustomerKey(bag, ['billingPhone', 'phone', 'primaryPhone', 'core_phone'], 'phone');
    bag[phoneKey] = draft.phone;
    var contactKey = pickCustomerKey(bag, ['billingContactName', 'contactName', 'primaryContactName'], 'contactName');
    bag[contactKey] = draft.contactName;
    var notesKey = pickCustomerKey(bag, ['core_notes', 'notes', 'internalNotes'], 'notes');
    bag[notesKey] = draft.notes;
    var bagTermsKey = pickCustomerKey(bag, ['paymentTerms', 'payment_terms', 'invoicePaymentTerms', 'terms'], 'paymentTerms');
    bag[bagTermsKey] = draft.paymentTerms;
    var bagCurrencyKey = pickCustomerKey(bag, ['currency', 'invoiceCurrency', 'billingCurrency'], 'currency');
    bag[bagCurrencyKey] = draft.currency;
    var bagTaxExemptKey = pickCustomerKey(bag, ['taxExempt', 'tax_exempt', 'isTaxExempt'], 'taxExempt');
    bag[bagTaxExemptKey] = !!draft.taxExempt;
    var bagDeliveryKey = pickCustomerKey(bag, ['invoiceDelivery', 'deliveryMethod', 'invoiceMethod'], 'invoiceDelivery');
    bag[bagDeliveryKey] = draft.invoiceDelivery;
    var bagPoRequiredKey = pickCustomerKey(bag, ['purchaseOrderRequired', 'poRequired'], 'purchaseOrderRequired');
    bag[bagPoRequiredKey] = !!draft.purchaseOrderRequired;
    var bagPoNumberKey = pickCustomerKey(bag, ['purchaseOrderNumber', 'poNumber', 'purchaseOrder'], 'purchaseOrderNumber');
    bag[bagPoNumberKey] = draft.purchaseOrderNumber;
    var bagInvoiceNotesKey = pickCustomerKey(bag, ['invoiceNotes', 'billingNotes', 'invoiceNote'], 'invoiceNotes');
    bag[bagInvoiceNotesKey] = draft.invoiceNotes;
    var bagAccountKey = pickCustomerKey(bag, ['accountNumber', 'customerAccountNumber'], 'accountNumber');
    bag[bagAccountKey] = draft.accountNumber;
    var bagCreditKey = pickCustomerKey(bag, ['creditLimit'], 'creditLimit');
    bag[bagCreditKey] = draft.creditLimit;

    if (Array.isArray(bag.salesTaxDefinitions)) {
      if (!bag.salesTaxDefinitions.length) bag.salesTaxDefinitions.push({ name: 'Tax', rate: '', taxNumber: '', notes: '' });
      if (isPlainObject(bag.salesTaxDefinitions[0])) bag.salesTaxDefinitions[0].taxNumber = draft.taxNumber;
    } else {
      var taxKey = pickCustomerKey(bag, ['billingTaxId', 'core_taxNumber', 'taxNumber', 'taxId', 'gstNumber', 'businessNumber'], 'taxNumber');
      bag[taxKey] = draft.taxNumber;
    }

    var addressBag = null;
    if (isPlainObject(bag.billingAddress)) addressBag = bag.billingAddress;
    else if (isPlainObject(bag.headquarters)) addressBag = bag.headquarters;
    if (addressBag) {
      addressBag.address = draft.address.address;
      addressBag.city = draft.address.city;
      addressBag.state = draft.address.state;
      addressBag.postal = draft.address.postal;
      addressBag.country = draft.address.country;
      if (Object.prototype.hasOwnProperty.call(addressBag, 'email')) addressBag.email = draft.email;
    } else if (Object.prototype.hasOwnProperty.call(bag, 'billingAddressLine1') ||
      Object.prototype.hasOwnProperty.call(bag, 'billingCity') ||
      Object.prototype.hasOwnProperty.call(bag, 'billingRegion') ||
      Object.prototype.hasOwnProperty.call(bag, 'billingPostal') ||
      Object.prototype.hasOwnProperty.call(bag, 'billingCountry')) {
      bag.billingAddressLine1 = draft.address.address;
      bag.billingCity = draft.address.city;
      bag.billingRegion = draft.address.state;
      bag.billingPostal = draft.address.postal;
      bag.billingCountry = draft.address.country;
    } else if (Object.prototype.hasOwnProperty.call(bag, 'address') ||
      Object.prototype.hasOwnProperty.call(bag, 'city') ||
      Object.prototype.hasOwnProperty.call(bag, 'postal') ||
      Object.prototype.hasOwnProperty.call(bag, 'country')) {
      bag.address = draft.address.address;
      bag.city = draft.address.city;
      bag.state = draft.address.state;
      bag.postal = draft.address.postal;
      bag.country = draft.address.country;
    } else {
      bag.billingAddress = {
        sameAsHQ: true,
        address: draft.address.address,
        city: draft.address.city,
        state: draft.address.state,
        postal: draft.address.postal,
        country: draft.address.country,
        email: draft.email
      };
    }

    var payload = {};
    if (bagKey) payload[bagKey] = bagAsString ? JSON.stringify(bag) : bag;
    else return bag;
    return payload;
  }

  function setCustomerPricingOverride(customerId, draft) {
    if (!customerId) return;
    if (draft.useDefaultPricing) {
      delete DB.pricing.customerOverrides[customerId];
    } else {
      DB.pricing.customerOverrides[customerId] = {
        brackets: copyBrackets(_customerPricingDraft.brackets),
        negotiatedNote: strOf(_customerPricingDraft.negotiatedNote),
        updatedAt: new Date().toISOString()
      };
    }
    persistNow();
  }

  function finishCustomerSave(savedId, draft) {
    if (savedId) {
      setCustomerPricingOverride(savedId, draft);
      if (!DB.settings.defaultCustomerId && isActiveCustomer({ status: draft.status })) {
        DB.settings.defaultCustomerId = savedId;
      }
    }
    loadCustomers(function () {
      setCustomerSaveBusy(false);
      closeCustomerModal();
      renderAll();
      tool.notify('Customer saved in ' + customerType() + '.', 'success');
    });
  }

  function failCustomerSave(err) {
    setCustomerSaveBusy(false);
    if (typeof console !== 'undefined' && console.warn) console.warn('[RBI] customer save failed', err);
    tool.notify('Could not save the customer: ' + (err || 'unknown error'), 'error');
  }

  function updateCustomerRecord(existing, draft, retryCount) {
    tool.requestObjects('get', {
      mainObjectType: customerType(), objectId: existing.id, scope: customerScope()
    }, function (getErr, getResult) {
      if (getErr || !getResult || !getResult.object) {
        if (isObjectConflictError(getErr) && (retryCount || 0) < 1) {
          setTimeout(function () { updateCustomerRecord(existing, draft, (retryCount || 0) + 1); }, 300);
          return;
        }
        failCustomerSave(getErr || 'the customer record could not be reloaded');
        return;
      }
      var record = resolveCustomerRecord(getResult.object);
      var payload = record ? buildCustomerWritePayload(record, draft) : buildCustomerWritePayload(null, draft);
      tool.requestObjects('update', {
        mainObjectType: customerType(),
        objectId: existing.id,
        name: draft.name,
        productData: { data_categoriesBased: payload }
      }, function (updateErr) {
        if (updateErr) {
          if (isObjectConflictError(updateErr) && (retryCount || 0) < 1) {
            setTimeout(function () { updateCustomerRecord(existing, draft, (retryCount || 0) + 1); }, 300);
            return;
          }
          failCustomerSave(updateErr);
          return;
        }
        finishCustomerSave(existing.id, draft);
      });
    });
  }

  function saveCustomerModal() {
    if (!canWrite() || _customerSaving) return;
    var draft = readCustomerDraftFromForm();
    if (!draft.name) {
      tool.notify('Enter the customer name first.', 'error');
      var nameInput = el('rbi-cu-name');
      if (nameInput) nameInput.focus();
      return;
    }
    if (!validateCustomerEmailInputs()) return;
    var allEmails = normalizeEmailAddresses([draft.email].concat(draft.additionalEmails));
    if (!draft.email && allEmails.length) {
      draft.email = allEmails[0];
      el('rbi-cu-email').value = draft.email;
    }
    draft.additionalEmails = allEmails.filter(function (email) {
      return email.toLowerCase() !== draft.email.toLowerCase();
    });
    draft.emails = normalizeEmailAddresses([draft.email].concat(draft.additionalEmails));
    if (!draft.useDefaultPricing) readCustomerBracketInputs();
    setCustomerSaveBusy(true);
    var existing = _editCustomerId ? findCustomerById(_editCustomerId) : null;
    if (existing) {
      updateCustomerRecord(existing, draft, 0);
      return;
    }
    tool.requestObjects('create', {
      mainObjectType: customerType(),
      name: draft.name,
      productData: { data_categoriesBased: buildCustomerWritePayload(null, draft) }
    }, function (createErr, createResult) {
      if (createErr) { failCustomerSave(createErr); return; }
      var created = createResult && createResult.object ? createResult.object : createResult;
      var createdId = strOf(created && (created.id || created._id));
      finishCustomerSave(createdId, draft);
    });
  }

  /* ── Print and email ── */
  function companyMonogramHtml(extraClass, hidden) {
    var companyName = companyDetails().name || 'Co';
    var initials = companyName
      .split(/\s+/)
      .filter(function (word) { return word; })
      .slice(0, 2)
      .map(function (word) { return word.charAt(0).toUpperCase(); })
      .join('');
    return '<span class="brand-mark' + (extraClass ? ' ' + extraClass : '') + '"' +
      (hidden ? ' style="display:none"' : '') + ' data-logo-fallback="1">' + escHtml(initials || 'Co') + '</span>';
  }

  function printLogoGroupHtml(company, placement, extraClass, fallbackHtml) {
    var logos = (company.invoiceLogos || []).filter(function (logo) {
      return logo.enabled && logo.placement === placement;
    });
    if (!logos.length) return '';
    return '<span class="logo-group' + (extraClass ? ' ' + extraClass : '') + '">' + logos.map(function (logo) {
      return '<img class="logo" src="' + escHtml(logo.url) + '" alt="' + escHtml(logo.name || invoiceLogoRoleLabel(logo.role)) + '"' +
        ' data-logo-role="' + escHtml(logo.role) + '" data-logo-placement="' + escHtml(logo.placement) + '">';
    }).join('') + (fallbackHtml || '') + '</span>';
  }

  function emailLogoGroupHtml(company, placements, useFallback) {
    var logos = (company.invoiceLogos || []).filter(function (logo) {
      return logo.enabled && placements.indexOf(logo.placement) !== -1;
    });
    if (!logos.length && useFallback) {
      logos = (company.invoiceLogos || []).filter(function (logo) { return logo.enabled; }).slice(0, 1);
    }
    return logos.map(function (logo) {
      return '<img src="' + escHtml(logo.url) + '" alt="' + escHtml(logo.name || invoiceLogoRoleLabel(logo.role)) + '" style="max-height:40px;max-width:120px;margin-right:8px;vertical-align:middle">';
    }).join('');
  }

  function printWaterfallRowsHtml(inv) {
    var currency = inv.currency;
    var rows = Array.isArray(inv.breakdown) ? inv.breakdown : [];
    var contributingRows = rows.filter(function (r) { return r.appliedFee > 0; });
    /* A zero subscription charge is not a line the customer should read.
       Print only the revenue bands that actually contribute a fee. */
    var html = contributingRows.map(function (r) {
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
    if (inv.revenue > NEGOTIATED_FROM && inv.negotiatedFee > 0) {
      html += '<tr><td class="desc">Negotiated fee (above CA $3,000,000)<div class="sub">agreed amount</div></td><td class="num">' + fmtMoneyPlain(inv.negotiatedFee, currency) + '</td></tr>';
    }
    return html;
  }

  function printStatusPillHtml(status) {
    if (!status || status === 'draft') return '';
    return '<span class="status"><span class="status-dot"></span>' + escHtml(invoiceStatusLabel(status).toUpperCase()) + '</span>';
  }

  function printExtrasRowsHtml(inv) {
    var currency = inv.currency;
    var html = '';
    /* Only intentional charges are printed. A support type with no monthly
       fee, or a zero-value extra line, must not appear on the invoice. */
    if (inv.supportTypeName && inv.supportTypeFee > 0) {
      html += '<tr><td class="desc">Support - ' + escHtml(inv.supportTypeName) + '<div class="sub">monthly fee</div></td><td class="num">' + fmtMoneyPlain(inv.supportTypeFee, currency) + '</td></tr>';
    }
    (inv.lineItems || []).forEach(function (line) {
      if (!line || !(line.amount > 0)) return;
      html += '<tr><td class="desc">' + escHtml(line.description || 'Additional line') + '<div class="sub">one-time</div></td><td class="num">' + fmtMoneyPlain(line.amount, currency) + '</td></tr>';
    });
    return html;
  }
  function printStandardRowsHtml(inv) {
    return (inv.lineItems || []).map(function (line) {
      var amount = lineItemAmount(line, 'standard');
      if (!(amount > 0)) return '';
      var quantity = numOf(line.quantity) || 1;
      var unitPrice = round2(numOf(line.unitPrice));
      return '<tr>' +
        '<td class="desc">' + escHtml(line.description || 'Invoice item') + '</td>' +
        '<td class="num">' + quantity + '</td>' +
        '<td class="num">' + fmtMoneyPlain(unitPrice, inv.currency) + '</td>' +
        '<td class="num">' + fmtMoneyPlain(amount, inv.currency) + '</td>' +
      '</tr>';
    }).join('');
  }
  function printTaxRowsHtml(inv, subtotal) {
    return invoiceTaxComponents(inv, subtotal).filter(function (component) { return component.amount > 0; }).map(function (component) {
      return '<div class="t-row"><span>' + escHtml(component.label) + ' (' + component.rate + '%)</span><span class="t-val">' +
        fmtMoneyPlain(component.amount, inv.currency) + '</span></div>';
    }).join('');
  }
  /* Structured charge lines shared by the PDF attachment and the email
     summary, so both documents describe the invoice identically. */
  function invoiceChargeLines(invoice) {
    var currency = invoice.currency;
    var lines = [];
    if (invoiceBillingMode(invoice) === 'standard') {
      (invoice.lineItems || []).forEach(function (line) {
        var amount = lineItemAmount(line, 'standard');
        if (!(amount > 0)) return;
        var quantity = numOf(line.quantity) || 1;
        lines.push({
          title: strOf(line.description) || 'Invoice item',
          detail: quantity + ' × ' + fmtMoneyPlain(numOf(line.unitPrice), currency),
          amount: amount
        });
      });
      return lines;
    }
    var hasNegotiatedLine = false;
    (Array.isArray(invoice.breakdown) ? invoice.breakdown : []).forEach(function (row) {
      if (!row || !(numOf(row.appliedFee) > 0)) return;
      var title = '';
      var detail = '';
      if (row.kind === 'minimum') {
        title = 'Software subscription - ' + monthLabel(invoice.month);
        detail = 'Minimum monthly fee (first CA $20,000)';
      } else if (row.kind === 'negotiated') {
        title = 'Negotiated fee (above CA $3,000,000)';
        detail = 'Agreed amount';
        hasNegotiatedLine = true;
      } else {
        title = 'Software subscription - ' + strOf(row.label);
        detail = row.ratePct + '% of ' + fmtMoneyPlain(row.revenueInBracket, currency) + ' in this bracket' +
          (row.capped ? ', capped at ' + fmtMoneyPlain(row.cap, currency) : '');
      }
      lines.push({ title: title, detail: detail, amount: round2(numOf(row.appliedFee)) });
    });
    if (invoice.revenue > NEGOTIATED_FROM && numOf(invoice.negotiatedFee) > 0 && !hasNegotiatedLine) {
      lines.push({
        title: 'Negotiated fee (above CA $3,000,000)',
        detail: 'Agreed amount',
        amount: round2(numOf(invoice.negotiatedFee))
      });
    }
    if (invoice.supportTypeName && numOf(invoice.supportTypeFee) > 0) {
      lines.push({
        title: 'Support - ' + invoice.supportTypeName,
        detail: 'Monthly support fee',
        amount: round2(numOf(invoice.supportTypeFee))
      });
    }
    (invoice.lineItems || []).forEach(function (line) {
      if (!line || !(numOf(line.amount) > 0)) return;
      lines.push({
        title: strOf(line.description) || 'Additional line',
        detail: 'One-time charge',
        amount: round2(numOf(line.amount))
      });
    });
    return lines;
  }

  /* ── HTML invoice PDF ──
     Print and email use the same standalone invoice HTML. Print opens that
     document locally (no storage upload). Email renders the document in an
     off-screen frame, paints it through an SVG foreignObject onto a canvas,
     slices the canvas into A4 pages and embeds those pages in a PDF. Only the
     final PDF is uploaded with requestUploadBinary. There is intentionally no
     second PDF design: if the HTML cannot be converted, the email is blocked
     instead of sending a different-looking invoice. */
  var PDF_TEXT_REPLACEMENTS = {
    '\u015f': 's', '\u015e': 'S', '\u011f': 'g', '\u011e': 'G',
    '\u0131': 'i', '\u0130': 'I', '\u2013': '-', '\u2014': '-',
    '\u2212': '-', '\u2018': "'", '\u2019': "'", '\u201c': '"',
    '\u201d': '"', '\u2026': '...', '\u00b7': '|', '\u2022': '-',
    '\u20ac': 'EUR', '\u2122': '(TM)', '\u00a0': ' '
  };
  function pdfSanitizeText(value) {
    var text = value === null || value === undefined ? '' : String(value);
    var result = '';
    for (var i = 0; i < text.length; i++) {
      var character = text.charAt(i);
      if (Object.prototype.hasOwnProperty.call(PDF_TEXT_REPLACEMENTS, character)) {
        result += PDF_TEXT_REPLACEMENTS[character];
        continue;
      }
      var characterCode = text.charCodeAt(i);
      if (characterCode === 10 || characterCode === 13) result += ' ';
      else if (characterCode >= 32 && characterCode <= 255) result += character;
      else result += '?';
    }
    return result;
  }
  function pdfEscapeText(value) {
    return pdfSanitizeText(value)
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  }
  var _pdfMeasureContext = null;
  function pdfMeasureContext() {
    if (_pdfMeasureContext) return _pdfMeasureContext;
    try {
      var canvas = document.createElement('canvas');
      _pdfMeasureContext = canvas.getContext('2d');
    } catch (error) {
      _pdfMeasureContext = null;
    }
    return _pdfMeasureContext;
  }
  function pdfTextWidth(value, fontSize, isBold) {
    var text = pdfSanitizeText(value);
    var context = pdfMeasureContext();
    if (context) {
      context.font = (isBold ? '700 ' : '400 ') + fontSize + 'px Helvetica, Arial, sans-serif';
      return context.measureText(text).width;
    }
    return text.length * fontSize * (isBold ? 0.54 : 0.51);
  }
  function pdfWrapText(value, maxWidth, fontSize, isBold) {
    var paragraphs = String(value === null || value === undefined ? '' : value).split(/\r?\n/);
    var lines = [];
    paragraphs.forEach(function (paragraph) {
      var words = pdfSanitizeText(paragraph).split(/\s+/).filter(function (word) { return !!word; });
      if (!words.length) {
        if (paragraphs.length > 1) lines.push('');
        return;
      }
      var currentLine = '';
      words.forEach(function (word) {
        var candidate = currentLine ? currentLine + ' ' + word : word;
        if (currentLine && pdfTextWidth(candidate, fontSize, isBold) > maxWidth) {
          lines.push(currentLine);
          currentLine = word;
        } else {
          currentLine = candidate;
        }
      });
      if (currentLine) lines.push(currentLine);
    });
    return lines;
  }
  function pdfTruncateText(value, maxWidth, fontSize, isBold) {
    var text = pdfSanitizeText(value);
    if (pdfTextWidth(text, fontSize, isBold) <= maxWidth) return text;
    var ellipsis = '...';
    while (text.length && pdfTextWidth(text + ellipsis, fontSize, isBold) > maxWidth) {
      text = text.slice(0, -1);
    }
    return text + ellipsis;
  }
  function pdfColorFromHex(hexColor) {
    var rgb = hexToRgb(hexColor);
    if (!rgb) return '0.200 0.200 0.200';
    return (rgb.r / 255).toFixed(3) + ' ' + (rgb.g / 255).toFixed(3) + ' ' + (rgb.b / 255).toFixed(3);
  }
  var INVOICE_CAPTURE_WIDTH = 794;
  var INVOICE_CAPTURE_HEIGHT = 1123;
  var INVOICE_PDF_WIDTH = 595.28;
  var INVOICE_PDF_HEIGHT = 841.89;

  function arrayBufferToBase64(bufferOrBytes) {
    var bytes = bufferOrBytes instanceof Uint8Array
      ? bufferOrBytes
      : new Uint8Array(bufferOrBytes);
    var binary = '';
    var chunkSize = 0x8000;
    for (var offset = 0; offset < bytes.length; offset += chunkSize) {
      binary += String.fromCharCode.apply(null, bytes.subarray(offset, offset + chunkSize));
    }
    return btoa(binary);
  }

  var captureImageDataUrlByUrl = {};
  var captureImageFailedAtByUrl = {};
  var captureImageCallbacksByUrl = {};
  var captureSvgRasterizedByDataUrl = {};
  var CAPTURE_IMAGE_FETCH_TIMEOUT_MS = 9000;
  var CAPTURE_IMAGE_FAILURE_RETRY_MS = 60000;

  function captureImageMimeTypeFromUrl(imageUrl) {
    var path = strOf(imageUrl).split('#')[0].split('?')[0].toLowerCase();
    var extensionMatch = path.match(/\.([a-z0-9]+)$/);
    var extension = extensionMatch ? extensionMatch[1] : '';
    if (extension === 'svg' || extension === 'svgz') return 'image/svg+xml';
    if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg';
    if (extension === 'png') return 'image/png';
    if (extension === 'gif') return 'image/gif';
    if (extension === 'webp') return 'image/webp';
    if (extension === 'avif') return 'image/avif';
    if (extension === 'bmp') return 'image/bmp';
    if (extension === 'ico') return 'image/x-icon';
    return '';
  }

  function captureImageMimeTypeFromBytes(bytes) {
    if (!bytes || !bytes.length) return '';
    if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
      return 'image/png';
    }
    if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
    if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 &&
      bytes[3] === 0x38 && (bytes[4] === 0x37 || bytes[4] === 0x39) && bytes[5] === 0x61) {
      return 'image/gif';
    }
    if (bytes.length >= 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
      return 'image/webp';
    }
    if (bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70 &&
      bytes[8] === 0x61 && bytes[9] === 0x76 && bytes[10] === 0x69 && (bytes[11] === 0x66 || bytes[11] === 0x73)) {
      return 'image/avif';
    }
    if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) return 'image/bmp';
    if (bytes.length >= 4 && bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01 && bytes[3] === 0x00) return 'image/x-icon';
    var head = '';
    var headLength = Math.min(bytes.length, 160);
    for (var headIndex = 0; headIndex < headLength; headIndex++) {
      head += String.fromCharCode(bytes[headIndex]);
    }
    if (/^\s*(?:<\?xml[\s\S]*?\?>\s*)?<svg\b/i.test(head)) return 'image/svg+xml';
    return '';
  }

  function captureImageBytesFromPayload(payload) {
    if (!payload) return null;
    if (typeof payload === 'string') {
      if (/^data:/i.test(payload)) return null;
      try {
        var decodedBinary = atob(payload.replace(/\s+/g, ''));
        var decodedBytes = new Uint8Array(decodedBinary.length);
        for (var decodedIndex = 0; decodedIndex < decodedBinary.length; decodedIndex++) {
          decodedBytes[decodedIndex] = decodedBinary.charCodeAt(decodedIndex);
        }
        return decodedBytes;
      } catch (decodeError) {
        return null;
      }
    }
    if (payload instanceof ArrayBuffer) return new Uint8Array(payload);
    if (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView && ArrayBuffer.isView(payload)) {
      return new Uint8Array(payload.buffer, payload.byteOffset, payload.byteLength);
    }
    if (Array.isArray(payload)) return new Uint8Array(payload);
    if (payload.bytes) return captureImageBytesFromPayload(payload.bytes);
    return null;
  }

  function captureImageDataUrlFromBinary(payload, declaredContentType, imageUrl) {
    if (typeof payload === 'string' && /^data:image\//i.test(payload)) return payload;
    var bytes = captureImageBytesFromPayload(payload);
    if (!bytes || !bytes.length) return '';
    var contentType = strOf(declaredContentType).toLowerCase().split(';')[0].trim();
    if (contentType.indexOf('image/') !== 0) {
      contentType = captureImageMimeTypeFromBytes(bytes) || captureImageMimeTypeFromUrl(imageUrl) || 'image/png';
    }
    return 'data:' + contentType + ';base64,' + arrayBufferToBase64(bytes);
  }

  function requestCaptureImageWithTool(imageUrl, callback) {
    if (typeof tool.requestFileBinary !== 'function') {
      callback(new Error('File fetch is not enabled.'));
      return;
    }
    var finished = false;
    var timeout = setTimeout(function () {
      if (finished) return;
      finished = true;
      callback(new Error('The image fetch timed out.'));
    }, CAPTURE_IMAGE_FETCH_TIMEOUT_MS);
    function finish(error, dataUrl) {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      if (!error && dataUrl) callback(null, dataUrl);
      else callback(error || new Error('The image could not be read.'));
    }
    try {
      tool.requestFileBinary({
        url: imageUrl,
        maxBytes: 10 * 1024 * 1024,
        timeoutMs: CAPTURE_IMAGE_FETCH_TIMEOUT_MS
      }, function (fetchError, result) {
        if (fetchError) {
          finish(new Error(strOf(fetchError) || 'The image fetch failed.'));
          return;
        }
        if (!result) {
          finish(new Error('The image fetch returned no result.'));
          return;
        }
        if (typeof result.dataUrl === 'string' && /^data:image\//i.test(result.dataUrl)) {
          finish(null, result.dataUrl);
          return;
        }
        var dataUrl = captureImageDataUrlFromBinary(
          result.bytes,
          result.contentType || result.mimeType || result.type,
          imageUrl
        );
        if (!dataUrl) {
          finish(new Error('The image fetch returned no bytes.'));
          return;
        }
        finish(null, dataUrl);
      });
    } catch (requestError) {
      finish(new Error(strOf(requestError && requestError.message) || 'The image fetch failed.'));
    }
  }

  function requestCaptureImageWithFileContent(imageUrl, callback) {
    if (!/\.svg(?:[?#]|$)/i.test(imageUrl)) {
      callback(new Error('The file content fallback is only used for SVG logos.'));
      return;
    }
    if (typeof tool.requestFileContent !== 'function') {
      callback(new Error('File content extraction is not enabled.'));
      return;
    }
    var finished = false;
    var timeout = setTimeout(function () {
      if (finished) return;
      finished = true;
      callback(new Error('The SVG content fetch timed out.'));
    }, CAPTURE_IMAGE_FETCH_TIMEOUT_MS);
    function finish(error, dataUrl) {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      if (!error && dataUrl) callback(null, dataUrl);
      else callback(error || new Error('The SVG content could not be read.'));
    }
    try {
      tool.requestFileContent(imageUrl, function (contentError, contentText) {
        if (contentError || typeof contentText !== 'string') {
          finish(new Error(strOf(contentError) || 'The SVG content fetch returned no text.'));
          return;
        }
        var svgText = contentText.trim();
        if (svgText.indexOf('<svg') === -1) {
          finish(new Error('The file content did not contain SVG markup.'));
          return;
        }
        finish(null, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText));
      });
    } catch (contentException) {
      finish(new Error(strOf(contentException && contentException.message) || 'The SVG content fetch failed.'));
    }
  }

  function requestCaptureImageWithFetch(imageUrl, callback) {
    if (typeof fetch !== 'function') {
      callback(new Error('Browser image download is not available.'));
      return;
    }
    var finished = false;
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timeout = setTimeout(function () {
      if (finished) return;
      finished = true;
      if (controller) {
        try { controller.abort(); } catch (abortError) {}
      }
      callback(new Error('The image download timed out.'));
    }, CAPTURE_IMAGE_FETCH_TIMEOUT_MS);
    function finish(error, dataUrl) {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      if (!error && dataUrl) callback(null, dataUrl);
      else callback(error || new Error('The image could not be downloaded.'));
    }
    try {
      fetch(imageUrl, {
        mode: 'cors',
        credentials: 'omit',
        signal: controller ? controller.signal : undefined
      }).then(function (response) {
        if (!response || !response.ok) {
          throw new Error('The image request failed with HTTP ' + (response ? response.status : 'unknown') + '.');
        }
        var responseContentType = '';
        try {
          responseContentType = response.headers && response.headers.get('content-type') || '';
        } catch (headerError) {
          responseContentType = '';
        }
        return response.arrayBuffer().then(function (imageBytes) {
          return { bytes: imageBytes, contentType: responseContentType };
        });
      }).then(function (imageResponse) {
        var dataUrl = captureImageDataUrlFromBinary(imageResponse.bytes, imageResponse.contentType, imageUrl);
        if (!dataUrl) throw new Error('The image response was empty.');
        finish(null, dataUrl);
      }).catch(function (downloadError) {
        finish(new Error(strOf(downloadError && downloadError.message) || 'The image download failed.'));
      });
    } catch (fetchException) {
      finish(new Error(strOf(fetchException && fetchException.message) || 'The image download failed.'));
    }
  }

  function requestCaptureImageWithImageElement(imageUrl, callback) {
    if (typeof Image !== 'function') {
      callback(new Error('Browser image loading is not available.'));
      return;
    }
    var finished = false;
    var image = new Image();
    var timeout = setTimeout(function () {
      if (finished) return;
      finished = true;
      callback(new Error('The image load timed out.'));
    }, CAPTURE_IMAGE_FETCH_TIMEOUT_MS);
    function finish(error, dataUrl) {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      if (!error && dataUrl) callback(null, dataUrl);
      else callback(error || new Error('The image could not be loaded.'));
    }
    image.crossOrigin = 'anonymous';
    image.onload = function () {
      try {
        var imageWidth = image.naturalWidth || image.width;
        var imageHeight = image.naturalHeight || image.height;
        if (!imageWidth || !imageHeight) {
          finish(new Error('The image has no drawable size.'));
          return;
        }
        var canvas = document.createElement('canvas');
        canvas.width = imageWidth;
        canvas.height = imageHeight;
        var context = canvas.getContext('2d');
        if (!context) {
          finish(new Error('The image canvas is not available.'));
          return;
        }
        context.drawImage(image, 0, 0);
        var dataUrl = canvas.toDataURL('image/png');
        if (!/^data:image\//i.test(dataUrl)) {
          finish(new Error('The image could not be encoded.'));
          return;
        }
        finish(null, dataUrl);
      } catch (drawError) {
        finish(new Error(strOf(drawError && drawError.message) || 'The image could not be drawn.'));
      }
    };
    image.onerror = function () {
      finish(new Error('The image could not be loaded.'));
    };
    image.src = imageUrl;
  }

  function absoluteCaptureImageUrl(imageUrl) {
    var sourceUrl = strOf(imageUrl).trim();
    if (!sourceUrl || /^data:/i.test(sourceUrl) || /^blob:/i.test(sourceUrl)) return sourceUrl;
    try {
      if (typeof URL === 'function') return new URL(sourceUrl, document.baseURI).href;
      var anchor = document.createElement('a');
      anchor.href = sourceUrl;
      return anchor.href || sourceUrl;
    } catch (urlError) {
      return sourceUrl;
    }
  }

  function rasterizeCaptureSvgDataUrl(svgDataUrl, callback) {
    if (!/^data:image\/svg\+xml/i.test(svgDataUrl)) {
      callback(null, svgDataUrl);
      return;
    }
    if (captureSvgRasterizedByDataUrl[svgDataUrl]) {
      callback(null, captureSvgRasterizedByDataUrl[svgDataUrl]);
      return;
    }
    var image = new Image();
    var finished = false;
    var timeout = setTimeout(function () {
      if (finished) return;
      finished = true;
      callback(new Error('The SVG logo took too long to rasterize.'), svgDataUrl);
    }, CAPTURE_IMAGE_FETCH_TIMEOUT_MS);
    function finish(error, pngDataUrl) {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      if (!error && pngDataUrl) {
        captureSvgRasterizedByDataUrl[svgDataUrl] = pngDataUrl;
        callback(null, pngDataUrl);
        return;
      }
      /* Keep the original SVG data URL when rasterization fails. */
      callback(error || null, svgDataUrl);
    }
    image.onload = function () {
      try {
        var imageWidth = image.naturalWidth || image.width || 0;
        var imageHeight = image.naturalHeight || image.height || 0;
        if (!imageWidth || !imageHeight) {
          imageWidth = 600;
          imageHeight = 200;
        }
        var scale = Math.min(2, 1600 / Math.max(imageWidth, imageHeight));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(imageWidth * scale));
        canvas.height = Math.max(1, Math.round(imageHeight * scale));
        var context = canvas.getContext('2d');
        if (!context) {
          finish(new Error('The SVG logo canvas is not available.'), svgDataUrl);
          return;
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        var pixelData = context.getImageData(0, 0, canvas.width, canvas.height).data;
        var hasVisiblePixel = false;
        for (var pixelIndex = 3; pixelIndex < pixelData.length; pixelIndex += 4) {
          if (pixelData[pixelIndex] !== 0) {
            hasVisiblePixel = true;
            break;
          }
        }
        if (!hasVisiblePixel) {
          finish(new Error('The SVG logo rasterized with no visible pixels.'), svgDataUrl);
          return;
        }
        var pngDataUrl = canvas.toDataURL('image/png');
        if (!/^data:image\/png/i.test(pngDataUrl)) {
          finish(new Error('The SVG logo could not be encoded.'), svgDataUrl);
          return;
        }
        finish(null, pngDataUrl);
      } catch (drawError) {
        finish(drawError, svgDataUrl);
      }
    };
    image.onerror = function () {
      finish(new Error('The SVG logo could not be loaded.'), svgDataUrl);
    };
    image.src = svgDataUrl;
  }

  function resolveCaptureImageDataUrl(imageUrl, callback) {
    var sourceUrl = strOf(imageUrl).trim();
    if (!sourceUrl) {
      callback(new Error('The image has no source.'));
      return;
    }
    if (/^data:/i.test(sourceUrl)) {
      rasterizeCaptureSvgDataUrl(sourceUrl, callback);
      return;
    }
    var absoluteUrl = absoluteCaptureImageUrl(sourceUrl);
    if (captureImageDataUrlByUrl[absoluteUrl]) {
      callback(null, captureImageDataUrlByUrl[absoluteUrl]);
      return;
    }
    var failedAt = captureImageFailedAtByUrl[absoluteUrl];
    if (failedAt && Date.now() - failedAt < CAPTURE_IMAGE_FAILURE_RETRY_MS) {
      callback(new Error('The image could not be loaded in the previous attempt.'));
      return;
    }
    if (captureImageCallbacksByUrl[absoluteUrl]) {
      captureImageCallbacksByUrl[absoluteUrl].push(callback);
      return;
    }
    captureImageCallbacksByUrl[absoluteUrl] = [callback];
    function finish(error, dataUrl) {
      var waitingCallbacks = captureImageCallbacksByUrl[absoluteUrl] || [];
      delete captureImageCallbacksByUrl[absoluteUrl];
      if (!error && dataUrl) {
        captureImageDataUrlByUrl[absoluteUrl] = dataUrl;
        delete captureImageFailedAtByUrl[absoluteUrl];
      } else {
        captureImageFailedAtByUrl[absoluteUrl] = Date.now();
      }
      waitingCallbacks.forEach(function (waitingCallback) {
        try { waitingCallback(error || null, dataUrl || ''); } catch (callbackError) {}
      });
    }
    var strategies = [
      requestCaptureImageWithTool,
      requestCaptureImageWithFileContent,
      requestCaptureImageWithFetch,
      requestCaptureImageWithImageElement
    ];
    var strategyIndex = 0;
    var lastError = null;
    function tryNextStrategy() {
      if (strategyIndex >= strategies.length) {
        finish(lastError || new Error('The image could not be loaded.'));
        return;
      }
      var strategy = strategies[strategyIndex++];
      var strategyFinished = false;
      function strategyDone(strategyError, dataUrl) {
        if (strategyFinished) return;
        strategyFinished = true;
        if (!strategyError && dataUrl) {
          finish(null, dataUrl);
          return;
        }
        lastError = strategyError || lastError;
        tryNextStrategy();
      }
      try {
        strategy(absoluteUrl, strategyDone);
      } catch (strategyException) {
        lastError = new Error(strOf(strategyException && strategyException.message) || 'The image could not be loaded.');
        strategyDone(lastError);
      }
    }
    tryNextStrategy();
  }

  function showCaptureLogoFallbacks(doc) {
    var logoGroups = doc.querySelectorAll('.logo-group');
    for (var groupIndex = 0; groupIndex < logoGroups.length; groupIndex++) {
      var logoGroup = logoGroups[groupIndex];
      var fallbackMark = logoGroup.querySelector('[data-logo-fallback]');
      if (!fallbackMark) continue;
      var remainingLogo = logoGroup.querySelector('img[src]');
      fallbackMark.style.display = remainingLogo ? 'none' : 'inline-flex';
    }
  }

  function buildInvoiceCaptureHtml(invoice) {
    var html = buildInvoicePrintHtml(invoice);
    var design = normalizeInvoiceDesign(DB.settings && DB.settings.invoiceDesign);
    var tokens = invoiceDesignTokens(design);
    var captureCss = '<style>' +
      'html,body{margin:0!important;padding:0!important;background:#ffffff!important;overflow:hidden!important;}' +
      'body{-webkit-print-color-adjust:exact;print-color-adjust:exact;}' +
      '.page{display:block!important;max-width:none!important;width:' + INVOICE_CAPTURE_WIDTH + 'px!important;min-height:' + INVOICE_CAPTURE_HEIGHT + 'px!important;margin:0!important;box-shadow:none!important;border-radius:0!important;' +
      '--accent:' + tokens.accent + ';--accent-strong:' + tokens.strong + ';--accent-soft:' + tokens.soft + ';--accent-line:' + tokens.line + ';--fs:' + design.fontSize + 'px}' +
      '</style>';
    return html.replace('</head>', captureCss + '</head>');
  }

  function inlineCaptureImages(html, callback) {
    var doc;
    try {
      doc = new DOMParser().parseFromString(html, 'text/html');
    } catch (parseError) {
      callback(parseError);
      return;
    }
    var captureImages = [];
    var captureImageFailures = [];
    var imageNodes = doc.querySelectorAll('img[src]');
    for (var i = 0; i < imageNodes.length; i++) {
      var imageSource = strOf(imageNodes[i].getAttribute('src')).trim();
      if (imageSource) captureImages.push(imageNodes[i]);
    }
    if (!captureImages.length) {
      showCaptureLogoFallbacks(doc);
      callback(null, doc);
      return;
    }
    var pending = captureImages.length;
    function finishOne() {
      pending -= 1;
      if (pending <= 0) {
        try { window.__rbiCaptureImageFailures = captureImageFailures; } catch (failureError) {}
        if (captureImageFailures.length && typeof console !== 'undefined' && console.warn) {
          console.warn('[RBI] Invoice images not embedded in the PDF:', captureImageFailures);
        }
        showCaptureLogoFallbacks(doc);
        callback(null, doc);
      }
    }
    captureImages.forEach(function (imageNode) {
      var imageSource = strOf(imageNode.getAttribute('src')).trim();
      resolveCaptureImageDataUrl(imageSource, function (imageError, imageDataUrl) {
        if (imageDataUrl) {
          imageNode.setAttribute('src', imageDataUrl);
          if (imageError) {
            captureImageFailures.push({
              alt: strOf(imageNode.getAttribute('alt')),
              role: strOf(imageNode.getAttribute('data-logo-role')),
              placement: strOf(imageNode.getAttribute('data-logo-placement')),
              source: imageSource.slice(0, 240),
              reason: strOf(imageError && imageError.message) || 'rasterization failed',
              keptOriginal: true
            });
          }
        } else {
          captureImageFailures.push({
            alt: strOf(imageNode.getAttribute('alt')),
            role: strOf(imageNode.getAttribute('data-logo-role')),
            placement: strOf(imageNode.getAttribute('data-logo-placement')),
            source: imageSource.slice(0, 240),
            reason: strOf(imageError && imageError.message) || 'unknown error'
          });
          if (imageNode.parentNode) imageNode.parentNode.removeChild(imageNode);
        }
        finishOne();
      });
    });
  }

  function measureCaptureDocument(html, callback) {
    var frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.setAttribute('scrolling', 'no');
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + INVOICE_CAPTURE_WIDTH + 'px;height:200px;border:0;visibility:hidden;overflow:hidden;';
    var settled = false;
    var timeout = setTimeout(function () {
      finish(new Error('The invoice HTML did not finish loading.'));
    }, 6000);
    function finish(error, result) {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      try { if (frame.parentNode) frame.parentNode.removeChild(frame); } catch (removeError) {}
      callback(error, result);
    }
    frame.onload = function () {
      var doc = frame.contentDocument;
      if (!doc) {
        finish(new Error('The invoice HTML could not be loaded.'));
        return;
      }
      var images = [];
      try { images = Array.prototype.slice.call(doc.images || []); } catch (imageError) { images = []; }
      var pending = images.length;
      function pushStraddlingBlock(block) {
        if (!block) return false;
        var pageNode = doc.querySelector('.page');
        if (!pageNode) return false;
        var pageRect = pageNode.getBoundingClientRect();
        var blockRect = block.getBoundingClientRect();
        var top = blockRect.top - pageRect.top;
        var height = blockRect.height;
        if (height <= 0) return false;
        var boundary = Math.ceil((top + 1) / INVOICE_CAPTURE_HEIGHT) * INVOICE_CAPTURE_HEIGHT;
        if (top + height <= boundary) return false;
        var spacerHeight = boundary - top;
        if (spacerHeight <= 0) return false;
        /* The section heading and the first payment card must start on the
           next page together. A few extra pixels clear the text baseline
           from the previous page slice. */
        if (block.classList && block.classList.contains('payment-sec')) spacerHeight += 18;
        /* Shift the whole block to the next page with its own margin. This is
           more reliable than inserting a spacer element in the flex column:
           the SVG foreignObject renderer keeps the section heading and its
           first card together, exactly like the browser print layout. */
        var currentMarginTop = 0;
        try {
          currentMarginTop = parseFloat(doc.defaultView.getComputedStyle(block).marginTop) || 0;
        } catch (styleError) {
          currentMarginTop = 0;
        }
        block.style.marginTop = (currentMarginTop + spacerHeight) + 'px';
        return true;
      }
      function keepBlocksWhole() {
        /* Document order matters: when an earlier block moves, later blocks
           must be measured against its final position. querySelectorAll
           returns nodes in document order. */
        var blocks = doc.querySelectorAll('.meta, .split, .totals, .payment-sec, .foot');
        for (var blockIndex = 0; blockIndex < blocks.length; blockIndex++) {
          pushStraddlingBlock(blocks[blockIndex]);
        }
        if (doc.querySelector('.payment-sec') && doc.querySelector('.payment-sec').offsetHeight > INVOICE_CAPTURE_HEIGHT) {
          var payCards = doc.querySelectorAll('.pay-card');
          for (var cardIndex = 0; cardIndex < payCards.length; cardIndex++) {
            pushStraddlingBlock(payCards[cardIndex]);
          }
        }
      }
      function measure() {
        if (settled) return;
        keepBlocksWhole();
        var page = doc.querySelector('.page');
        var height = page ? page.offsetHeight : (doc.documentElement ? doc.documentElement.scrollHeight : 0);
        if (!height) height = INVOICE_CAPTURE_HEIGHT;
        var styleText = '';
        var styleNodes = doc.querySelectorAll('style');
        for (var styleIndex = 0; styleIndex < styleNodes.length; styleIndex++) {
          styleText += styleNodes[styleIndex].textContent + '\n';
        }
        var bodyHtml = '';
        for (var child = doc.body.firstChild; child; child = child.nextSibling) {
          bodyHtml += new XMLSerializer().serializeToString(child);
        }
        var links = [];
        var anchors = doc.querySelectorAll('a[href^="https://"]');
        for (var anchorIndex = 0; anchorIndex < anchors.length; anchorIndex++) {
          var rect = anchors[anchorIndex].getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) {
            links.push({
              uri: anchors[anchorIndex].getAttribute('href'),
              x: rect.left,
              y: rect.top,
              width: rect.width,
              height: rect.height
            });
          }
        }
        var captureResult = {
          height: Math.max(INVOICE_CAPTURE_HEIGHT, Math.ceil(height)),
          styleText: styleText,
          bodyHtml: bodyHtml,
          links: links
        };
        window.__rbiCapture = captureResult;
        finish(null, captureResult);
      }
      function imageSettled() {
        pending -= 1;
        if (pending <= 0) setTimeout(measure, 50);
      }
      if (!pending) {
        setTimeout(measure, 80);
        return;
      }
      images.forEach(function (image) {
        if (image.complete) {
          imageSettled();
          return;
        }
        image.addEventListener('load', imageSettled, { once: true });
        image.addEventListener('error', imageSettled, { once: true });
      });
      setTimeout(function () { if (!settled && pending > 0) measure(); }, 1500);
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  }

  function buildCaptureSvg(capture) {
    var safeStyle = strOf(capture.styleText).replace(/\]\]>/g, ']]]]><![CDATA[>');
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + INVOICE_CAPTURE_WIDTH + '" height="' + capture.height + '">' +
      '<foreignObject x="0" y="0" width="' + INVOICE_CAPTURE_WIDTH + '" height="' + capture.height + '">' +
      '<div xmlns="http://www.w3.org/1999/xhtml">' +
      '<style><![CDATA[' + safeStyle + ']]></style>' +
      capture.bodyHtml +
      '</div></foreignObject></svg>';
  }

  function renderInvoiceHtmlToCanvas(invoice, callback) {
    var html = buildInvoiceCaptureHtml(invoice);
    inlineCaptureImages(html, function (inlineError, doc) {
      if (inlineError) {
        callback(inlineError);
        return;
      }
      var measurementHtml = '<!DOCTYPE html>' + new XMLSerializer().serializeToString(doc.documentElement);
      measureCaptureDocument(measurementHtml, function (measureError, capture) {
        if (measureError) {
          callback(measureError);
          return;
        }
        var svg = buildCaptureSvg(capture);
        /* A data-URL SVG keeps the canvas exportable. Drawing an SVG loaded
           from a blob: URL marks the canvas as tainted in Chromium. */
        var svgUrl = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        var image = new Image();
        var scale = 2;
        image.onload = function () {
          try {
            var canvas = document.createElement('canvas');
            canvas.width = Math.round(INVOICE_CAPTURE_WIDTH * scale);
            canvas.height = Math.round(capture.height * scale);
            var context = canvas.getContext('2d');
            context.fillStyle = '#ffffff';
            context.fillRect(0, 0, canvas.width, canvas.height);
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            callback(null, canvas, scale, capture.links || []);
          } catch (drawError) {
            callback(drawError);
          }
        };
        image.onerror = function () {
          callback(new Error('The invoice HTML could not be rendered as an image.'));
        };
        image.src = svgUrl;
      });
    });
  }

  function buildImagePdfDataUrl(pageJpegs, pageLinks, pageWidthPx, pageHeightPx) {
    if (!pageJpegs.length) throw new Error('No PDF pages were generated.');
    var objects = [null, '<< /Type /Catalog /Pages 2 0 R >>', ''];
    var kids = [];
    var pageObjectNumbers = [];
    for (var pageIndex = 0; pageIndex < pageJpegs.length; pageIndex++) {
      var pageDataUrl = pageJpegs[pageIndex];
      var base64 = pageDataUrl.indexOf(',') !== -1 ? pageDataUrl.split(',')[1] : pageDataUrl;
      var imageBytes = atob(base64);
      var pageObjectNumber = objects.length;
      objects.push('');
      var contentObjectNumber = objects.length;
      objects.push('');
      var imageObjectNumber = objects.length;
      objects.push('');
      var content = 'q ' + INVOICE_PDF_WIDTH + ' 0 0 ' + INVOICE_PDF_HEIGHT + ' 0 0 cm /Im0 Do Q';
      objects[contentObjectNumber] = '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream';
      objects[imageObjectNumber] = '<< /Type /XObject /Subtype /Image /Width ' + pageWidthPx +
        ' /Height ' + pageHeightPx + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
        imageBytes.length + ' >>\nstream\n' + imageBytes + '\nendstream';
      objects[pageObjectNumber] = '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + INVOICE_PDF_WIDTH + ' ' + INVOICE_PDF_HEIGHT + ']' +
        ' /Resources << /ProcSet [/PDF /ImageC] /XObject << /Im0 ' + imageObjectNumber + ' 0 R >> >>' +
        ' /Contents ' + contentObjectNumber + ' 0 R >>';
      kids.push(pageObjectNumber + ' 0 R');
      pageObjectNumbers.push(pageObjectNumber);
    }
    objects[2] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + pageJpegs.length + ' >>';
    var annotationsByPage = {};
    (pageLinks || []).forEach(function (link) {
      var linkPageIndex = Math.floor(link.y / INVOICE_CAPTURE_HEIGHT);
      if (linkPageIndex < 0 || linkPageIndex >= pageObjectNumbers.length) return;
      var pageTop = linkPageIndex * INVOICE_CAPTURE_HEIGHT;
      var cssY = Math.max(0, link.y - pageTop);
      var cssHeight = Math.min(link.height, INVOICE_CAPTURE_HEIGHT - cssY);
      if (cssHeight <= 0) return;
      var pdfX = link.x * (INVOICE_PDF_WIDTH / INVOICE_CAPTURE_WIDTH);
      var pdfWidth = link.width * (INVOICE_PDF_WIDTH / INVOICE_CAPTURE_WIDTH);
      var pdfHeight = cssHeight * (INVOICE_PDF_HEIGHT / INVOICE_CAPTURE_HEIGHT);
      var pdfY = INVOICE_PDF_HEIGHT - (cssY + cssHeight) * (INVOICE_PDF_HEIGHT / INVOICE_CAPTURE_HEIGHT);
      var annotationNumber = objects.length;
      objects.push('<< /Type /Annot /Subtype /Link /Rect [' +
        pdfX.toFixed(2) + ' ' + pdfY.toFixed(2) + ' ' + (pdfX + pdfWidth).toFixed(2) + ' ' + (pdfY + pdfHeight).toFixed(2) +
        '] /Border [0 0 0] /A << /S /URI /URI (' + pdfEscapeText(link.uri) + ') >> >>');
      if (!annotationsByPage[linkPageIndex]) annotationsByPage[linkPageIndex] = [];
      annotationsByPage[linkPageIndex].push(annotationNumber + ' 0 R');
    });
    Object.keys(annotationsByPage).forEach(function (pageKey) {
      var pageIndex = parseInt(pageKey, 10);
      var pageObjectNumber = pageObjectNumbers[pageIndex];
      objects[pageObjectNumber] = objects[pageObjectNumber].replace(
        ' /Contents ',
        ' /Annots [' + annotationsByPage[pageKey].join(' ') + '] /Contents '
      );
    });
    var pdf = '%PDF-1.4\n';
    var offsets = [0];
    for (var objectNumber = 1; objectNumber < objects.length; objectNumber++) {
      offsets[objectNumber] = pdf.length;
      pdf += objectNumber + ' 0 obj\n' + objects[objectNumber] + '\nendobj\n';
    }
    var xrefOffset = pdf.length;
    pdf += 'xref\n0 ' + objects.length + '\n0000000000 65535 f \n';
    for (var offsetIndex = 1; offsetIndex < objects.length; offsetIndex++) {
      pdf += String(offsets[offsetIndex]).padStart(10, '0') + ' 00000 n \n';
    }
    pdf += 'trailer\n<< /Size ' + objects.length + ' /Root 1 0 R >>\nstartxref\n' + xrefOffset + '\n%%EOF';
    return 'data:application/pdf;base64,' + btoa(pdf);
  }

  function collectInvoicePdfPages(invoice, callback) {
    renderInvoiceHtmlToCanvas(invoice, function (renderError, canvas, scale, links) {
      if (renderError) {
        callback(renderError);
        return;
      }
      try {
        var pageWidthPx = Math.round(INVOICE_CAPTURE_WIDTH * scale);
        var pageHeightPx = Math.round(INVOICE_CAPTURE_HEIGHT * scale);
        var pageCount = Math.max(1, Math.ceil(canvas.height / pageHeightPx));
        var pageJpegs = [];
        for (var pageIndex = 0; pageIndex < pageCount; pageIndex++) {
          var sourceY = pageIndex * pageHeightPx;
          var sliceHeight = Math.min(pageHeightPx, canvas.height - sourceY);
          var pageCanvas = document.createElement('canvas');
          pageCanvas.width = pageWidthPx;
          pageCanvas.height = pageHeightPx;
          var context = pageCanvas.getContext('2d');
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
          context.drawImage(canvas, 0, sourceY, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);
          pageJpegs.push(pageCanvas.toDataURL('image/jpeg', 0.92));
        }
        callback(null, {
          pageJpegs: pageJpegs,
          pageLinks: links || [],
          pageWidthPx: pageWidthPx,
          pageHeightPx: pageHeightPx
        });
      } catch (pdfError) {
        callback(pdfError);
      }
    });
  }

  function buildInvoiceHtmlPdfDataUrl(invoice, callback) {
    collectInvoicePdfPages(invoice, function (pdfError, result) {
      if (pdfError) {
        callback(pdfError);
        return;
      }
      try {
        callback(null, buildImagePdfDataUrl(result.pageJpegs, result.pageLinks, result.pageWidthPx, result.pageHeightPx));
      } catch (buildError) {
        callback(buildError);
      }
    });
  }

  function buildInvoicesPdfDataUrl(invoices, callback) {
    if (!invoices || !invoices.length) {
      callback(new Error('Select at least one invoice.'));
      return;
    }
    var allPageJpegs = [];
    var allPageLinks = [];
    var pageWidthPx = Math.round(INVOICE_CAPTURE_WIDTH * 2);
    var pageHeightPx = Math.round(INVOICE_CAPTURE_HEIGHT * 2);
    var invoiceIndex = 0;
    function nextInvoice() {
      if (invoiceIndex >= invoices.length) {
        try {
          callback(null, buildImagePdfDataUrl(allPageJpegs, allPageLinks, pageWidthPx, pageHeightPx));
        } catch (buildError) {
          callback(buildError);
        }
        return;
      }
      collectInvoicePdfPages(invoices[invoiceIndex], function (pageError, result) {
        if (pageError) {
          callback(pageError);
          return;
        }
        pageWidthPx = result.pageWidthPx;
        pageHeightPx = result.pageHeightPx;
        var pageOffset = allPageJpegs.length;
        result.pageJpegs.forEach(function (pageJpeg) { allPageJpegs.push(pageJpeg); });
        result.pageLinks.forEach(function (link) {
          allPageLinks.push({
            uri: link.uri,
            x: link.x,
            y: link.y + pageOffset * INVOICE_CAPTURE_HEIGHT,
            width: link.width,
            height: link.height
          });
        });
        invoiceIndex += 1;
        nextInvoice();
      });
    }
    nextInvoice();
  }

  function printPaymentMethodsHtml(paymentMethods) {
    if (!paymentMethods.length) return '';
    return '<div class="sec payment-sec"><div class="sec-title">Payment methods</div><div class="pay-grid">' +
      paymentMethods.map(function (method) {
        var methodRows = paymentMethodRows(method);
        var payUrl = paymentMethodPaymentUrl(method);
        return '<div class="pay-card">' +
          '<div class="pay-head">' +
            '<div><div class="pay-name">' + escHtml(paymentMethodLabel(method)) + '</div>' +
              '<div class="pay-type">' + escHtml(paymentMethodTypeLabel(method.type)) + ' · ' + escHtml(method.currency) + '</div></div>' +
            (method.isDefault ? '<span class="pay-preferred">Preferred</span>' : '') +
          '</div>' +
          (methodRows.length
            ? '<table class="pay-rows">' + methodRows.map(function (row) {
                return '<tr><td class="pay-label">' + escHtml(row.label) + '</td><td class="pay-value">' + escHtml(row.value) + '</td></tr>';
              }).join('') + '</table>'
            : '') +
          (payUrl ? '<a class="pay-link" href="' + escHtml(payUrl) + '" target="_blank" rel="noopener noreferrer">Pay online</a>' : '') +
        '</div>';
      }).join('') +
    '</div></div>';
  }

  function buildInvoicePrintHtml(inv) {
    var currency = inv.currency;
    var company = companyDetails();
    try {
      window.__rbiInvoiceLogoDebug = (company.invoiceLogos || []).map(function (logo) {
        var debugUrl = strOf(logo.url);
        return {
          name: logo.name,
          role: logo.role,
          placement: logo.placement,
          enabled: logo.enabled,
          urlPrefix: debugUrl.slice(0, 80),
          urlLength: debugUrl.length
        };
      });
    } catch (logoDebugError) {}
    var design = normalizeInvoiceDesign(DB.settings && DB.settings.invoiceDesign);
    var designTokens = invoiceDesignTokens(design);
    var accentColor = designTokens.accent;
    var accentStrong = designTokens.strong;
    var accentSoft = designTokens.soft;
    var accentLine = designTokens.line;
    var fontStack = designTokens.fontStack;
    var pageClass = 'page' + (design.zebraRows ? ' zebra' : '') + (design.showSectionRules ? '' : ' no-rules');
    var customerName = inv.customerName || (findCustomerById(inv.customerId) || {}).name || 'Customer';
    var customerAddress = inv.customerAddress || (findCustomerById(inv.customerId) || {}).address || '';
    var customerEmail = inv.customerEmail || (findCustomerById(inv.customerId) || {}).email || '';
    var invoiceDueDate = dueDateForInvoice(inv);
    var printBillingMode = invoiceBillingMode(inv);
    var isStandardPrint = printBillingMode === 'standard';
    var standardRows = isStandardPrint ? printStandardRowsHtml(inv) : '';
    var waterfallRows = isStandardPrint ? '' : printWaterfallRowsHtml(inv);
    var extrasRows = isStandardPrint ? '' : printExtrasRowsHtml(inv);
    var hasPrintedRows = !!(standardRows || waterfallRows || extrasRows);
    var subtotal = inv.subtotal !== undefined ? inv.subtotal : (isStandardPrint ? lineItemsTotalForStandard(inv.lineItems) : round2(inv.fee + inv.extraTotal));
    var invoicePaymentMethods = paymentMethodsForInvoice(inv);
    var paymentMethodsHtml = printPaymentMethodsHtml(invoicePaymentMethods);
    var fallbackPaymentText = invoicePaymentMethods.length
      ? ''
      : (strOf(company.paymentInstructions) || strOf(inv.notes));
    var headerLeftLogos = printLogoGroupHtml(company, 'header-left', '', companyMonogramHtml('logo-fallback', true));
    var headerRightLogos = printLogoGroupHtml(company, 'header-right', 'logo-group-right');
    var footerLeftLogos = printLogoGroupHtml(company, 'footer-left', 'logo-group-foot');
    var footerRightLogos = printLogoGroupHtml(company, 'footer-right', 'logo-group-foot');
    var logoHtml = headerLeftLogos || companyMonogramHtml();
    var contactLine = [company.email, company.phone, company.website]
      .filter(function (part) { return part && String(part).trim(); })
      .join(' · ');
    var companyAddressHtml = (company.addressLines || []).map(function (line) { return escHtml(line); }).join('<br>') || escHtml(company.address);
    var companyTaxLine = company.taxRegistrationNumber ? company.taxRegistrationLabel + ' ' + company.taxRegistrationNumber : '';
    var questionLine = [company.email ? 'Questions? ' + company.email : '', company.phone || '']
      .filter(function (part) { return part && String(part).trim(); })
      .join(' · ');
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Invoice' + (inv.number ? ' ' + escHtml(inv.number) : '') + '</title><style>' +
      ':root{--accent:' + accentColor + ';--accent-strong:' + accentStrong + ';--accent-soft:' + accentSoft + ';--accent-line:' + accentLine + ';--fs:' + design.fontSize + 'px}' +
      '*{box-sizing:border-box}' +
      'body{font-family:' + fontStack + ';color:#0f172a;margin:0;background:#eef1f6;font-size:var(--fs);line-height:1.55;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      '@page{size:A4;margin:0}' +
      '.page{width:794px;max-width:100%;min-height:1123px;margin:0 auto;background:#ffffff;padding:48px 52px 34px;display:flex;flex-direction:column;border-top:6px solid var(--accent);box-shadow:0 12px 40px rgba(15,23,42,.10);font-family:' + fontStack + ';font-size:var(--fs);line-height:1.55;color:#0f172a}' +
      '.head{display:flex;justify-content:space-between;align-items:flex-start;gap:28px;padding-bottom:20px;border-bottom:1px solid #e2e8f0}' +
      '.brand{display:flex;align-items:flex-start;gap:14px;min-width:0}' +
      '.brand-text{min-width:0}' +
      '.brand-mark{width:42px;height:42px;border-radius:12px;background:var(--accent);color:#ffffff;display:inline-flex;align-items:center;justify-content:center;font-weight:750;font-size:14px;letter-spacing:.4px;flex:0 0 auto}' +
      '.logo{max-height:40px;max-width:160px;object-fit:contain}' +
      '.logo-group{display:inline-flex;align-items:center;gap:8px;flex-wrap:wrap;max-width:290px}' +
      '.logo-group .logo{max-height:34px;max-width:124px}' +
      '.logo-group-right{justify-content:flex-end;margin-bottom:7px;max-width:240px}' +
      '.co{font-size:calc(var(--fs) + 3px);font-weight:800;letter-spacing:-.25px;line-height:1.2}' +
      '.co-address{font-size:calc(var(--fs) - 2px);color:#475569;margin-top:6px;line-height:1.5}' +
      '.co-contact{font-size:calc(var(--fs) - 2px);color:#64748b;margin-top:4px;line-height:1.45}' +
      '.co-tax{font-size:calc(var(--fs) - 2.5px);color:#64748b;margin-top:4px;line-height:1.4}' +
      '.head-right{text-align:right;display:flex;flex-direction:column;align-items:flex-end}' +
      '.doc-title{font-size:calc(var(--fs) + 19px);font-weight:800;letter-spacing:.7px;line-height:1;text-transform:uppercase;color:#0f172a}' +
      '.doc-no{font-size:calc(var(--fs) - 1px);color:#64748b;margin-top:7px;white-space:nowrap}' +
      '.status{display:inline-flex;align-items:center;gap:7px;margin-top:10px;padding:4px 9px;border:1px solid var(--accent-line);border-radius:999px;background:var(--accent-soft);font-size:calc(var(--fs) - 2px);font-weight:750;letter-spacing:1.4px;text-transform:uppercase;color:var(--accent-strong)}' +
      '.status-dot{width:6px;height:6px;border-radius:50%;background:var(--accent)}' +
      '.rule{height:4px;border-radius:99px;background:linear-gradient(90deg,var(--accent) 0 72px,#e2e8f0 72px 100%);margin:24px 0 22px}' +
      '.label{font-size:calc(var(--fs) - 3px);font-weight:750;letter-spacing:1.7px;text-transform:uppercase;color:#64748b}' +
      '.meta{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;background:var(--accent-soft);border:1px solid var(--accent-line);border-radius:10px;padding:13px 16px}' +
      '.meta-item{padding:0 16px;border-left:1px solid var(--accent-line);min-width:0}' +
      '.meta-item:first-child{padding-left:0;border-left:none}' +
      '.meta-item:last-child{padding-right:0}' +
      '.meta .v{margin-top:4px;font-size:calc(var(--fs) + .5px);font-weight:650;font-variant-numeric:tabular-nums;line-height:1.35}' +
      '.split{display:grid;grid-template-columns:1fr 300px;gap:26px;align-items:stretch;margin-top:28px}' +
      '.billed{padding:2px 0 2px 15px;border-left:3px solid var(--accent);min-width:0}' +
      '.bill-name{margin-top:7px;font-size:calc(var(--fs) + 2.5px);font-weight:700;letter-spacing:-.15px}' +
      '.bill-line{font-size:calc(var(--fs) - .5px);color:#64748b;margin-top:3px;line-height:1.5}' +
      '.due{display:flex;flex-direction:column;justify-content:center;padding:15px 18px;border:1px solid var(--accent-line);border-radius:10px;background:var(--accent-soft);text-align:right}' +
      '.due-amount{margin-top:5px;font-size:calc(var(--fs) + 14px);font-weight:800;letter-spacing:-.7px;font-variant-numeric:tabular-nums;color:var(--accent-strong);line-height:1.15}' +
      '.due-amount .currency{font-size:calc(var(--fs) + 1px);font-weight:700;color:#475569;margin-right:6px}' +
      '.due-date{font-size:calc(var(--fs) - 2px);color:#64748b;margin-top:3px}' +
      '.sec{margin-top:28px}' +
      '.sec-title{display:flex;align-items:center;gap:8px;font-size:calc(var(--fs) - 2px);font-weight:800;letter-spacing:1.6px;text-transform:uppercase;color:var(--accent-strong);padding-bottom:9px;border-bottom:2px solid var(--accent)}' +
      '.sec-title::before{content:"";width:8px;height:8px;border-radius:50%;background:var(--accent);display:inline-block;flex:0 0 auto}' +
      '.lines{width:100%;border-collapse:separate;border-spacing:0}' +
      '.lines th{text-align:left;font-size:calc(var(--fs) - 3px);font-weight:750;letter-spacing:1.4px;text-transform:uppercase;color:var(--accent-strong);background:var(--accent-soft);padding:9px 10px;border-bottom:1px solid var(--accent-line)}' +
      '.lines th:first-child{border-radius:7px 0 0 0}' +
      '.lines th:last-child{border-radius:0 7px 0 0}' +
      '.lines th.num{text-align:right}' +
      '.lines-standard{table-layout:fixed}' +
      '.lines-standard th:first-child,.lines-standard td:first-child{width:48%}' +
      '.lines-standard th:nth-child(2),.lines-standard td:nth-child(2){width:10%}' +
      '.lines-standard th:nth-child(3),.lines-standard td:nth-child(3){width:21%}' +
      '.lines-standard th:nth-child(4),.lines-standard td:nth-child(4){width:21%}' +
      '.lines td{padding:9px 10px;border-bottom:1px solid #e2e8f0;font-size:calc(var(--fs) - .5px);vertical-align:top;line-height:1.45}' +
      '.lines tbody tr:last-child td{border-bottom:none}' +
      '.lines td.desc{color:#334155}' +
      '.lines td.num{text-align:right;color:#0f172a;white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:650;border-left:1px solid #e2e8f0}' +
      '.lines .sub{font-size:calc(var(--fs) - 2.5px);color:#64748b;margin-top:2px;line-height:1.4}' +
      '.zebra .lines tbody tr:nth-child(even) td{background:#f8fafc}' +
      '.totals{margin-top:20px;display:flex;justify-content:flex-end}' +
      '.totals-inner{width:320px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#ffffff}' +
      '.t-row{display:flex;justify-content:space-between;align-items:baseline;padding:6px 14px;border-bottom:1px solid #f1f5f9;font-size:calc(var(--fs) - .5px);color:#334155}' +
      '.t-row:last-child{border-bottom:none}' +
      '.t-row .t-val{font-variant-numeric:tabular-nums;font-weight:600}' +
      '.t-row.t-total{padding:11px 14px;border-top:2px solid var(--accent);border-bottom:none;background:var(--accent-soft);font-size:calc(var(--fs) + 1px);font-weight:750;color:var(--accent-strong)}' +
      '.t-row.t-total .t-val{font-size:calc(var(--fs) + 5px);letter-spacing:-.4px}' +
      '.notes{margin-top:22px;max-width:560px;padding:11px 14px;border-left:4px solid var(--accent);border-radius:0 8px 8px 0;background:#f8fafc;font-size:calc(var(--fs) - 1px);color:#475569;white-space:pre-line;line-height:1.55}' +
      '.payment-sec .pay-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px;margin-top:14px}' +
      '.pay-card{border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;background:#f8fafc;break-inside:avoid}' +
      '.pay-head{display:flex;align-items:flex-start;justify-content:space-between;gap:9px}' +
      '.pay-name{font-size:calc(var(--fs) - .5px);font-weight:750;line-height:1.35}' +
      '.pay-type{font-size:calc(var(--fs) - 3px);color:#64748b;margin-top:2px}' +
      '.pay-preferred{display:inline-flex;padding:2px 7px;border:1px solid var(--accent-line);border-radius:999px;background:var(--accent-soft);color:var(--accent-strong);font-size:calc(var(--fs) - 5px);font-weight:750;letter-spacing:.5px;text-transform:uppercase;white-space:nowrap}' +
      '.pay-rows{width:100%;border-collapse:collapse;margin-top:8px}' +
      '.pay-rows td{padding:2px 0;vertical-align:top;font-size:calc(var(--fs) - 2px);line-height:1.45;overflow-wrap:anywhere}' +
      '.pay-label{width:38%;padding-right:9px !important;color:#64748b}' +
      '.pay-value{color:#0f172a;font-weight:600}' +
      '.pay-link{display:inline-block;margin-top:10px;padding:7px 12px;border-radius:7px;background:var(--accent);color:#ffffff !important;text-decoration:none;font-size:calc(var(--fs) - 2px);font-weight:750}' +
      '.footer-note{margin-top:8px;font-size:calc(var(--fs) - 2px);color:#94a3b8}' +
      '.foot{margin-top:auto;padding-top:20px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;gap:16px;font-size:calc(var(--fs) - 2.5px);color:#64748b}' +
      '.foot-side{display:flex;align-items:center;gap:9px;flex-wrap:wrap;max-width:330px}' +
      '.foot-side-right{justify-content:flex-end;text-align:right}' +
      '.logo-group-foot{max-width:180px}' +
      '.logo-group-foot .logo{max-height:24px;max-width:88px}' +
      '.foot .accent{color:var(--accent-strong);font-weight:750}' +
      '.no-rules .head{border-bottom-color:#f1f5f9}.no-rules .rule{background:#e2e8f0}.no-rules .sec-title{border-bottom-color:#e2e8f0}.no-rules .sec-title::before{display:none}' +
      '@media print{html,body{background:#ffffff;margin:0;padding:0}.page{width:210mm;max-width:none;min-height:297mm;margin:0;box-shadow:none;border-radius:0}.lines tr,.split,.totals,.notes,.payment-sec,.pay-card{break-inside:avoid;page-break-inside:avoid}.payment-sec{break-inside:avoid;page-break-inside:avoid}.sec-title{break-after:avoid;page-break-after:avoid}.lines thead{display:table-header-group}}' +
      '</style></head><body><div class="' + pageClass + '">' +
      '<div class="head">' +
        '<div class="brand">' + logoHtml +
          '<div class="brand-text"><div class="co">' + escHtml(company.name || 'Your Company') + '</div>' +
          (companyAddressHtml ? '<div class="co-address">' + companyAddressHtml + '</div>' : '') +
          (contactLine ? '<div class="co-contact">' + escHtml(contactLine) + '</div>' : '') +
          (companyTaxLine ? '<div class="co-tax">' + escHtml(companyTaxLine) + '</div>' : '') +
          '</div>' +
        '</div>' +
        '<div class="head-right">' + headerRightLogos + '<div class="doc-title">Invoice</div>' +
        '<div class="doc-no">' + (inv.number ? 'No. ' + escHtml(inv.number) : 'Unnumbered') + '</div>' +
        printStatusPillHtml(inv.status) + '</div>' +
      '</div>' +
      '<div class="rule"></div>' +
      '<div class="meta">' +
        '<div class="meta-item"><div class="label">Issue date</div><div class="v">' + fmtDate(inv.issuedAt) + '</div></div>' +
        '<div class="meta-item"><div class="label">Due date</div><div class="v">' + fmtDate(invoiceDueDate) + '</div></div>' +
        '<div class="meta-item"><div class="label">' + (isStandardPrint ? 'Invoice type' : 'Billing period') + '</div><div class="v">' + escHtml(isStandardPrint ? 'Itemized' : monthLabel(inv.month)) + '</div></div>' +
      '</div>' +
      '<div class="split">' +
        '<div class="billed"><div class="label">Billed to</div>' +
        '<div class="bill-name">' + escHtml(customerName) + '</div>' +
        (customerAddress ? '<div class="bill-line">' + escHtml(customerAddress) + '</div>' : '') +
        (customerEmail ? '<div class="bill-line">' + escHtml(customerEmail) + '</div>' : '') +
        '</div>' +
        '<div class="due"><div class="label">Amount due</div>' +
        '<div class="due-amount"><span class="currency">' + escHtml(currency) + '</span>' + fmtPlainNumber(inv.total) + '</div>' +
        '<div class="due-date">Due ' + fmtDate(invoiceDueDate) + '</div></div>' +
      '</div>' +
      (hasPrintedRows
        ? '<div class="sec"><div class="sec-title">Items</div>' +
          (isStandardPrint
            ? '<table class="lines lines-standard"><thead><tr><th>Description</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead><tbody>' + standardRows + '</tbody></table>'
            : '<table class="lines"><thead><tr><th>Description</th><th class="num">Amount</th></tr></thead><tbody>' + waterfallRows + extrasRows + '</tbody></table>') +
          '</div>'
        : '') +
      '<div class="totals"><div class="totals-inner">' +
      '<div class="t-row"><span>Subtotal</span><span class="t-val">' + fmtMoneyPlain(subtotal, currency) + '</span></div>' +
      printTaxRowsHtml(inv, subtotal) +
      '<div class="t-row t-total"><span>Total due</span><span class="t-val">' + fmtMoneyPlain(inv.total, currency) + '</span></div>' +
      '</div></div>' +
      paymentMethodsHtml +
      (fallbackPaymentText ? '<p class="notes">' + escHtml(fallbackPaymentText) + '</p>' : '') +
      (invoicePaymentMethods.length && inv.notes ? '<p class="notes">' + escHtml(inv.notes) + '</p>' : '') +
      (company.invoiceFooterNote ? '<p class="footer-note">' + escHtml(company.invoiceFooterNote) + '</p>' : '') +
      '<div class="foot">' +
        '<div class="foot-side">' + footerLeftLogos +
          '<span>' + escHtml(company.name || '') + (inv.number ? ' &nbsp;·&nbsp; Invoice <span class="accent">' + escHtml(inv.number) + '</span>' : '') + '</span>' +
        '</div>' +
        '<div class="foot-side foot-side-right">' + footerRightLogos +
          (questionLine ? '<span>' + escHtml(questionLine) + '</span>' : '') +
        '</div>' +
      '</div>' +
      '</div></body></html>';
  }

  function buildEmailHtml(inv) {
    var currency = inv.currency;
    var company = companyDetails();
    var design = normalizeInvoiceDesign(DB.settings && DB.settings.invoiceDesign);
    var designTokens = invoiceDesignTokens(design);
    var emailFont = escHtml(designTokens.fontStack);
    var accent = designTokens.accent;
    var accentStrong = designTokens.strong;
    var accentSoft = mixHexColors(design.accentColor, '#ffffff', 0.92);
    var accentLine = mixHexColors(design.accentColor, '#ffffff', 0.72);
    var ink = '#0f172a';
    var inkSoft = '#334155';
    var muted = '#64748b';
    var line = '#e6ebf3';
    var surface = '#f8fafc';
    var invoiceDueDate = dueDateForInvoice(inv);
    var customerName = inv.customerName || (findCustomerById(inv.customerId) || {}).name || 'Customer';
    var subtotal = inv.subtotal !== undefined ? inv.subtotal : round2(inv.fee + inv.extraTotal);
    var taxComponents = invoiceTaxComponents(inv, subtotal).filter(function (component) { return component.amount > 0; });
    var chargeLines = invoiceChargeLines(inv);
    var invoicePaymentMethods = paymentMethodsForInvoice(inv);
    var emailLogo = emailLogoGroupHtml(company, ['header-left', 'header-right'], true);
    var emailFooterLogos = emailLogoGroupHtml(company, ['footer-left', 'footer-right'], false);
    var emailAddressHtml = (company.addressLines || []).map(function (addressLine) { return escHtml(addressLine); }).join('<br>') || escHtml(company.address);
    var emailContactLine = [company.email, company.phone, company.website]
      .filter(function (part) { return part && String(part).trim(); }).join(' · ');
    var emailTaxLine = company.taxRegistrationNumber ? company.taxRegistrationLabel + ' ' + company.taxRegistrationNumber : '';
    var questionLine = [company.email ? 'Questions? ' + company.email : '', company.phone || '']
      .filter(function (part) { return part && String(part).trim(); }).join(' · ');

    var summaryRows = [
      { label: invoiceBillingMode(inv) === 'standard' ? 'Invoice type' : 'Billing period', value: invoiceBillingMode(inv) === 'standard' ? 'Itemized' : monthLabel(inv.month) },
      { label: 'Issue date', value: fmtDate(inv.issuedAt) },
      { label: 'Due date', value: fmtDate(invoiceDueDate) }
    ].map(function (row) {
      return '<tr><td style="padding:5px 0;font-size:13px;line-height:1.45;color:' + muted + ';">' + escHtml(row.label) + '</td>' +
        '<td align="right" style="padding:5px 0;font-size:13px;line-height:1.45;font-weight:650;color:' + ink + ';">' + escHtml(row.value) + '</td></tr>';
    }).join('');

    var lineRowsHtml = chargeLines.map(function (lineItem) {
      return '<tr>' +
        '<td style="padding:13px 0;border-bottom:1px solid ' + line + ';vertical-align:top;font-size:14px;line-height:1.5;font-weight:650;color:' + ink + ';">' +
          escHtml(lineItem.title) +
          (lineItem.detail ? '<div style="margin-top:3px;font-size:12px;line-height:1.5;font-weight:400;color:' + muted + ';">' + escHtml(lineItem.detail) + '</div>' : '') +
        '</td>' +
        '<td align="right" style="padding:13px 0 13px 12px;border-bottom:1px solid ' + line + ';vertical-align:top;font-size:14px;line-height:1.5;font-weight:700;color:' + ink + ';white-space:nowrap;">' +
          escHtml(fmtPlainNumber(lineItem.amount)) +
        '</td>' +
      '</tr>';
    }).join('') || '<tr><td colspan="2" style="padding:16px 0;border-bottom:1px solid ' + line + ';font-size:13px;color:' + muted + ';">No charge lines.</td></tr>';

    var taxRowsHtml = taxComponents.map(function (component) {
      return '<tr><td align="right" style="padding:4px 0;font-size:13px;line-height:1.45;color:' + muted + ';">' +
          escHtml(component.label) + ' (' + component.rate + '%)</td>' +
        '<td align="right" style="padding:4px 0;font-size:13px;line-height:1.45;color:' + inkSoft + ';white-space:nowrap;">' +
          escHtml(fmtPlainNumber(component.amount)) +
        '</td></tr>';
    }).join('');

    var paymentMethodsHtml = invoicePaymentMethods.map(function (method) {
      var methodRows = paymentMethodRows(method);
      var payUrl = paymentMethodPaymentUrl(method);
      var rowsHtml = methodRows.map(function (row) {
        return '<tr>' +
          '<td style="padding:3px 10px 3px 0;width:38%;vertical-align:top;font-size:12px;line-height:1.45;color:' + muted + ';">' + escHtml(row.label) + '</td>' +
          '<td style="padding:3px 0;vertical-align:top;font-size:12.5px;line-height:1.45;font-weight:600;color:' + ink + ';overflow-wrap:anywhere;">' + escHtml(row.value) + '</td>' +
        '</tr>';
      }).join('');
      return '<div style="margin-top:11px;padding:13px 14px;border:1px solid ' + line + ';border-radius:11px;background:#ffffff;">' +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">' +
          '<tr>' +
            '<td style="vertical-align:top;padding:0;">' +
              '<div style="font-size:13px;line-height:1.4;font-weight:750;color:' + ink + ';">' + escHtml(paymentMethodLabel(method)) + '</div>' +
              '<div style="margin-top:2px;font-size:11px;line-height:1.4;color:' + muted + ';">' + escHtml(paymentMethodTypeLabel(method.type)) + ' · ' + escHtml(method.currency) + '</div>' +
            '</td>' +
            (method.isDefault ? '<td align="right" style="vertical-align:top;padding:0 0 0 8px;white-space:nowrap;">' +
              '<span style="display:inline-block;padding:2px 7px;border:1px solid ' + accentLine + ';border-radius:999px;background:' + accentSoft + ';color:' + accentStrong + ';font-size:9px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;">Preferred</span>' +
            '</td>' : '') +
          '</tr>' +
        '</table>' +
        (rowsHtml ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:8px;">' + rowsHtml + '</table>' : '') +
        (payUrl ? '<a href="' + escHtml(payUrl) + '" target="_blank" rel="noopener noreferrer" style="display:inline-block;margin-top:11px;padding:10px 16px;border-radius:8px;background:' + accent + ';color:#ffffff;text-decoration:none;font-size:13px;line-height:1.2;font-weight:750;">Pay online</a>' : '') +
      '</div>';
    }).join('');
    var paymentMethodsBox = invoicePaymentMethods.length
      ? '<div style="margin-top:22px;padding:16px 18px;border:1px solid ' + line + ';border-radius:14px;background:' + surface + ';">' +
          '<div style="font-size:10px;font-weight:750;letter-spacing:.08em;text-transform:uppercase;color:' + muted + ';">Payment methods</div>' +
          '<div style="margin-top:7px;font-size:12.5px;line-height:1.55;color:' + inkSoft + ';">Use one of the options below and quote invoice <strong style="color:' + ink + ';">' + escHtml(inv.number || 'Unnumbered') + '</strong> as the reference.</div>' +
          paymentMethodsHtml +
          (inv.notes ? '<div style="margin-top:12px;padding-top:10px;border-top:1px solid ' + line + ';font-size:12.5px;line-height:1.6;color:' + inkSoft + ';white-space:pre-line;">' + escHtml(inv.notes) + '</div>' : '') +
        '</div>'
      : '';
    var paymentText = strOf(company.paymentInstructions) || strOf(inv.notes);
    var paymentBox = invoicePaymentMethods.length
      ? paymentMethodsBox
      : (paymentText
        ? '<div style="margin-top:22px;padding:16px 18px;border:1px solid ' + line + ';border-radius:14px;background:' + surface + ';">' +
            '<div style="font-size:10px;font-weight:750;letter-spacing:.08em;text-transform:uppercase;color:' + muted + ';">' +
              (company.paymentInstructions ? 'Payment details' : 'Invoice notes') +
            '</div>' +
            '<div style="margin-top:8px;font-size:14px;line-height:1.65;color:' + inkSoft + ';white-space:pre-line;">' + escHtml(paymentText) + '</div>' +
          '</div>'
        : '');

    return '<style>' +
      '@media only screen and (max-width:600px){' +
        '.rbi-mail-body{padding:0 !important}' +
        '.rbi-mail-summary{padding:14px !important}' +
        '.rbi-mail-amount{font-size:20px !important}' +
      '}' +
      '</style>' +
      '<div class="rbi-mail-body" style="max-width:640px;margin:0 auto;padding:0;font-family:' + emailFont + ';font-size:15px;line-height:1.6;color:' + inkSoft + ';-webkit-text-size-adjust:100%;">' +
        '<div style="margin:0 0 20px;padding:0 0 16px;border-bottom:1px solid ' + line + ';">' +
          '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">' +
            '<tr>' +
              '<td style="vertical-align:middle;padding:0;">' +
                (emailLogo ? '<div style="margin-bottom:8px;">' + emailLogo + '</div>' : '') +
                '<div style="font-size:16px;line-height:1.3;font-weight:750;color:' + ink + ';">' + escHtml(company.name || 'Your Company') + '</div>' +
                (emailAddressHtml ? '<div style="margin-top:4px;font-size:11px;line-height:1.5;color:' + muted + ';">' + emailAddressHtml + '</div>' : '') +
                (emailContactLine ? '<div style="margin-top:2px;font-size:11px;line-height:1.5;color:' + muted + ';">' + escHtml(emailContactLine) + '</div>' : '') +
                (emailTaxLine ? '<div style="margin-top:2px;font-size:11px;line-height:1.5;color:' + muted + ';">' + escHtml(emailTaxLine) + '</div>' : '') +
              '</td>' +
              '<td align="right" style="vertical-align:top;padding-left:12px;">' +
                '<div style="font-size:10px;font-weight:750;letter-spacing:.12em;text-transform:uppercase;color:' + accentStrong + ';">Invoice</div>' +
                '<div style="margin-top:3px;font-size:13px;font-weight:750;color:' + ink + ';white-space:nowrap;">' + escHtml(inv.number || 'Unnumbered') + '</div>' +
              '</td>' +
            '</tr>' +
          '</table>' +
        '</div>' +
        '<p style="margin:0 0 8px;font-size:15px;line-height:1.6;color:' + ink + ';">Hello ' + escHtml(customerName) + ',</p>' +
        '<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:' + inkSoft + ';">Please find invoice <strong style="color:' + ink + ';">' + escHtml(inv.number || 'Unnumbered') + '</strong> for <strong style="color:' + ink + ';">' + escHtml(invoicePeriodLabel(inv)) + '</strong> attached as a PDF. The summary below is for quick reference.</p>' +
        '<div class="rbi-mail-summary" style="margin:0 0 22px;padding:16px 18px;border:1px solid ' + accentLine + ';border-radius:14px;background:' + accentSoft + ';">' +
          '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">' +
            summaryRows +
            '<tr>' +
              '<td style="padding-top:14px;border-top:1px solid ' + accentLine + ';font-size:10px;font-weight:750;letter-spacing:.08em;text-transform:uppercase;color:' + muted + ';">Amount due</td>' +
              '<td class="rbi-mail-amount" align="right" style="padding-top:11px;border-top:1px solid ' + accentLine + ';font-size:22px;line-height:1.2;font-weight:800;color:' + accentStrong + ';white-space:nowrap;">' + escHtml(currency) + ' ' + escHtml(fmtPlainNumber(inv.total)) + '</td>' +
            '</tr>' +
          '</table>' +
        '</div>' +
        '<div style="margin-top:4px;font-size:10.5px;font-weight:750;letter-spacing:.08em;text-transform:uppercase;color:' + accentStrong + ';">Invoice details</div>' +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:4px;">' +
          '<thead><tr>' +
            '<th align="left" style="padding:0 0 8px;border-bottom:1px solid ' + accentLine + ';font-size:10px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:' + muted + ';">Description</th>' +
            '<th align="right" style="padding:0 0 8px;border-bottom:1px solid ' + accentLine + ';font-size:9px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:' + muted + ';white-space:nowrap;">Amount (' + escHtml(currency) + ')</th>' +
          '</tr></thead>' +
          '<tbody>' + lineRowsHtml + '</tbody>' +
        '</table>' +
        '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-top:12px;">' +
          '<tr><td align="right" style="padding:4px 0;font-size:13px;line-height:1.45;color:' + muted + ';">Subtotal</td>' +
            '<td align="right" style="padding:4px 0 4px 14px;font-size:13px;line-height:1.45;font-weight:650;color:' + ink + ';white-space:nowrap;">' + escHtml(fmtPlainNumber(subtotal)) + '</td></tr>' +
          taxRowsHtml +
          '<tr><td align="right" style="padding:12px 0 0;border-top:2px solid ' + accent + ';font-size:14px;font-weight:750;color:' + accentStrong + ';">Total due</td>' +
            '<td align="right" style="padding:12px 0 0 14px;border-top:2px solid ' + accent + ';font-size:17px;font-weight:800;color:' + accentStrong + ';white-space:nowrap;">' + escHtml(currency) + ' ' + escHtml(fmtPlainNumber(inv.total)) + '</td></tr>' +
        '</table>' +
        paymentBox +
        '<div style="margin-top:24px;padding-top:17px;border-top:1px solid ' + line + ';">' +
          (company.invoiceFooterNote
            ? '<p style="margin:0 0 6px;font-size:12px;line-height:1.55;color:' + muted + ';">' + escHtml(company.invoiceFooterNote) + '</p>'
            : '<p style="margin:0 0 6px;font-size:12px;line-height:1.55;color:' + muted + ';">Thank you for your business.</p>') +
          (questionLine ? '<p style="margin:0;font-size:12px;line-height:1.55;color:' + muted + ';">' + escHtml(questionLine) + '</p>' : '') +
          (emailFooterLogos ? '<div style="margin-top:10px;">' + emailFooterLogos + '</div>' : '') +
        '</div>' +
      '</div>';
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

  function printToolbarHtml() {
    return '<div class="rbi-print-toolbar" role="toolbar" aria-label="Invoice document actions">' +
      '<button type="button" class="rbi-print-btn" id="rbi-local-print" aria-label="Print or save this invoice as a PDF" onclick="if (!this.hasAttribute(\'data-rbi-wired\')) { window.print(); }">' +
        '<svg class="rbi-print-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
          '<path d="M7 8V4h10v4" />' +
          '<path d="M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />' +
          '<path d="M7 14h10v6H7z" />' +
        '</svg>' +
        '<span>Print / Save as PDF</span>' +
      '</button>' +
    '</div>';
  }
  function wireLocalPrintDocument(printWindow) {
    if (!printWindow) return;
    var printDocument = null;
    try { printDocument = printWindow.document; } catch (documentError) { return; }
    var printButton = printDocument && printDocument.getElementById('rbi-local-print');
    if (!printButton || printButton.getAttribute('data-rbi-wired') === '1') return;
    printButton.setAttribute('data-rbi-wired', '1');
    printButton.addEventListener('click', function (event) {
      event.preventDefault();
      try { printWindow.focus(); } catch (focusError) {}
      setTimeout(function () {
        try {
          printWindow.print();
        } catch (printError) {
          try { printWindow.document.execCommand('print', false, null); } catch (execError) {}
        }
      }, 30);
    });
  }
  function withPrintToolbar(html) {
    var toolbarCss = '<style>' +
      '.rbi-print-toolbar{position:fixed;top:18px;right:18px;z-index:2147483647;display:flex;align-items:center;padding:6px;border:1px solid rgba(148,163,184,.35);border-radius:14px;background:rgba(255,255,255,.94);box-shadow:0 18px 42px rgba(15,23,42,.18),0 2px 6px rgba(15,23,42,.08);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}' +
      '.rbi-print-btn{display:inline-flex;align-items:center;gap:8px;border:1px solid #4338ca;border-radius:10px;padding:10px 15px;background:linear-gradient(180deg,#6366f1 0%,#4f46e5 100%);color:#fff;font:700 12.5px/1.2 Inter,"Segoe UI",system-ui,-apple-system,sans-serif;letter-spacing:.01em;cursor:pointer;box-shadow:0 6px 14px rgba(79,70,229,.28);transition:transform .12s ease,box-shadow .12s ease,filter .12s ease}' +
      '.rbi-print-btn:hover{transform:translateY(-1px);filter:brightness(1.04);box-shadow:0 9px 18px rgba(79,70,229,.34)}' +
      '.rbi-print-btn:active{transform:translateY(0);box-shadow:0 4px 10px rgba(79,70,229,.24)}' +
      '.rbi-print-btn:focus-visible{outline:3px solid rgba(79,70,229,.35);outline-offset:2px}' +
      '.rbi-print-btn-icon{width:16px;height:16px;flex:0 0 auto}' +
      '@media print{.rbi-print-toolbar{display:none!important}}' +
      '</style>';
    return html.replace('</head>', toolbarCss + '</head>').replace('<body>', '<body>' + printToolbarHtml());
  }
  function openLocalPrintDocument(html) {
    var printHtml = withPrintToolbar(html);
    var printWindow = null;
    try { printWindow = window.open('', '_blank'); } catch (openError) { printWindow = null; }
    if (printWindow && printWindow.document) {
      try {
        printWindow.document.open();
        printWindow.document.write(printHtml);
        printWindow.document.close();
        wireLocalPrintDocument(printWindow);
        try { printWindow.focus(); } catch (focusError) {}
        tool.notify('Invoice opened in a print tab.', 'success');
        return;
      } catch (writeError) {
        try { printWindow.close(); } catch (closeError) {}
      }
    }
    var blob = new Blob([printHtml], { type: 'text/html;charset=utf-8' });
    var blobUrl = URL.createObjectURL(blob);
    try {
      var fallbackWindow = null;
      try { fallbackWindow = window.open(blobUrl, '_blank'); } catch (openError) { fallbackWindow = null; }
      if (fallbackWindow) {
        var wireFallback = function () { wireLocalPrintDocument(fallbackWindow); };
        try { fallbackWindow.addEventListener('load', wireFallback); } catch (loadError) {}
        setTimeout(wireFallback, 350);
      } else {
        tool.openUrl(blobUrl);
      }
      tool.notify('Invoice opened in a print tab.', 'success');
      setTimeout(function () { URL.revokeObjectURL(blobUrl); }, 120000);
    } catch (blobError) {
      URL.revokeObjectURL(blobUrl);
      tool.notify('The print tab could not be opened. Allow pop-ups for this site and try again.', 'error');
    }
  }
  function invoiceEmailRecipients(inv) {
    if (!inv) return [];
    var saved = normalizeEmailAddresses(inv.emailRecipients);
    if (saved.length) return saved;
    var customer = findCustomerById(inv.customerId);
    var live = customer ? normalizeEmailAddresses([customer.email, customer.emails]) : [];
    var snapshot = normalizeEmailAddresses([inv.customerEmails, inv.customerEmail]);
    if (inv.status !== 'draft' && snapshot.length) return snapshot;
    return live.length ? live : snapshot;
  }
  function recordInvoiceEmailRecipients(inv, recipients) {
    if (!inv || !canWrite()) return false;
    var list = normalizeEmailAddresses(recipients);
    if (!list.length) return false;
    inv.emailRecipients = normalizeEmailAddresses([inv.emailRecipients, list]);
    inv.emailRecipientsUpdatedAt = new Date().toISOString();
    inv.updatedAt = inv.emailRecipientsUpdatedAt;
    return true;
  }
  function printInvoice(invoiceId) {
    if (!requireCompanyProfile()) return;
    var inv = findInvoiceById(invoiceId);
    if (!inv) return;
    openLocalPrintDocument(buildInvoicePrintHtml(inv));
  }

  function isValidEmailAddress(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strOf(value).trim());
  }
  function markInvoiceSentAfterEmail(inv) {
    if (!inv || !canWrite() || inv.status !== 'draft') return false;
    var nowIso = new Date().toISOString();
    inv.status = 'sent';
    inv.sentAt = nowIso;
    inv.updatedAt = nowIso;
    persistNow();
    return true;
  }
  function setEmailStatus(message, state) {
    var status = el('rbi-email-status');
    if (!status) return;
    status.textContent = message || '';
    status.className = 'rbi-email-status' + (state ? ' is-' + state : '');
  }
  function setEmailBusy(busy) {
    _emailSending = busy;
    var sendButton = el('rbi-email-send');
    if (sendButton) {
      sendButton.disabled = busy;
      sendButton.setAttribute('aria-busy', busy ? 'true' : 'false');
      var label = sendButton.querySelector('span');
      if (label) label.textContent = busy ? 'Sending...' : 'Send email';
    }
    var closeButton = el('rbi-email-close');
    var cancelButton = el('rbi-email-cancel');
    var addButton = el('rbi-btn-add-email');
    if (closeButton) closeButton.disabled = busy;
    if (cancelButton) cancelButton.disabled = busy;
    if (addButton) addButton.disabled = busy;
    if (el('rbi-email-recipients')) renderEmailRecipientRows();
  }
  function renderEmailRecipientRows(focusIndex) {
    var container = el('rbi-email-recipients');
    if (!container) return;
    var writable = !_emailSending;
    container.innerHTML = _emailRecipients.map(function (email, index) {
      return '<div class="rbi-email-row" data-email-row="' + index + '">' +
        '<input type="email" class="rbi-input rbi-email-input" data-email-input autocomplete="email" placeholder="name@company.com" value="' + escHtml(email) + '"' + (writable ? '' : ' disabled') + '>' +
        '<button type="button" class="rbi-iconbtn rbi-iconbtn-danger" data-email-remove="' + index + '" title="Remove this recipient"' + (writable ? '' : ' disabled') + '>' +
          iconUse('x') +
        '</button>' +
      '</div>';
    }).join('');
    var inputs = container.querySelectorAll('[data-email-input]');
    for (var i = 0; i < inputs.length; i++) {
      (function (index, input) {
        input.addEventListener('input', function () {
          _emailRecipients[index] = this.value;
          var row = this.parentNode;
          if (row && row.classList) row.classList.remove('is-invalid');
        });
      })(i, inputs[i]);
    }
    if (typeof focusIndex === 'number' && inputs[focusIndex]) inputs[focusIndex].focus({ preventScroll: true });
  }
  function openEmailModal(invoiceId) {
    if (!requireCompanyProfile()) return;
    if (typeof tool.requestSendEmail !== 'function') {
      tool.notify('Email sending is not enabled for this tool.', 'warning');
      return;
    }
    var inv = findInvoiceById(invoiceId);
    if (!inv) return;
    var defaultEmails = invoiceEmailRecipients(inv);
    _emailInvoiceId = invoiceId;
    _emailRecipients = defaultEmails.length ? defaultEmails.slice() : [''];
    _emailSending = false;
    el('rbi-email-title').textContent = 'Email invoice' + (inv.number ? ' ' + inv.number : '');
    el('rbi-email-sub').textContent = defaultEmails.length > 1
      ? defaultEmails.length + ' saved invoice emails are filled in. Each recipient gets a separate email with the PDF attached.'
      : 'Each recipient gets a separate, mobile-friendly email with the invoice PDF attached.';
    setEmailBusy(false);
    setEmailStatus('');
    if (typeof tool.requestUploadBinary !== 'function') {
      setEmailStatus('PDF attachments require binary upload. Enable allowBinaryUpload: yes in the field settings.', 'error');
    }
    renderEmailRecipientRows(0);
    el('rbi-email-backdrop').style.display = 'flex';
    syncPageScrollLock();
    tool.resize();
  }
  function closeEmailModal() {
    if (_emailSending) return;
    el('rbi-email-backdrop').style.display = 'none';
    _emailInvoiceId = null;
    _emailRecipients = [];
    setEmailStatus('');
    syncPageScrollLock();
  }
  function addEmailRecipient() {
    if (_emailSending) return;
    _emailRecipients.push('');
    renderEmailRecipientRows(_emailRecipients.length - 1);
  }
  function removeEmailRecipient(index) {
    if (_emailSending) return;
    if (_emailRecipients.length <= 1) {
      _emailRecipients[0] = '';
      renderEmailRecipientRows(0);
      return;
    }
    _emailRecipients.splice(index, 1);
    renderEmailRecipientRows(Math.max(0, index - 1));
  }
  function collectEmailRecipients() {
    var container = el('rbi-email-recipients');
    if (!container) return null;
    var inputs = container.querySelectorAll('[data-email-input]');
    var recipients = [];
    var seen = {};
    for (var i = 0; i < inputs.length; i++) {
      var input = inputs[i];
      var value = strOf(input.value).trim();
      var row = input.parentNode;
      if (row && row.classList) row.classList.remove('is-invalid');
      if (!value) continue;
      if (!isValidEmailAddress(value)) {
        if (row && row.classList) row.classList.add('is-invalid');
        input.focus({ preventScroll: true });
        setEmailStatus('Enter a valid email address for each recipient.', 'error');
        return null;
      }
      var key = value.toLowerCase();
      if (seen[key]) continue;
      seen[key] = true;
      recipients.push(value);
    }
    if (!recipients.length) {
      setEmailStatus('Add at least one email address.', 'error');
      var firstInput = container.querySelector('[data-email-input]');
      if (firstInput) firstInput.focus({ preventScroll: true });
      return null;
    }
    return recipients;
  }
  function uploadInvoicePdf(inv, pdfDataUrl, callback) {
    if (!pdfDataUrl) {
      callback(null, 'The PDF could not be created.');
      return;
    }
    if (typeof tool.requestUploadBinary !== 'function') {
      callback(null, 'Binary upload is unavailable.');
      return;
    }
    var pdfFileName = (strOf(inv.number).trim() || 'invoice') + '.pdf';
    tool.requestUploadBinary({
      dataUrl: pdfDataUrl,
      name: pdfFileName,
      contentType: 'application/pdf'
    }, function (uploadError, uploadedFile) {
      if (uploadError) {
        callback(null, errorText(uploadError));
        return;
      }
      if (!uploadedFile || !uploadedFile.url) {
        callback(null, 'The uploaded PDF file was not returned.');
        return;
      }
      callback({
        filename: uploadedFile.name || pdfFileName,
        url: uploadedFile.url
      }, '');
    });
  }
  function prepareInvoicePdfAttachment(inv, callback) {
    /* One design only: the PDF is the same HTML document that Print opens.
       If the conversion fails, stop and show the real error; never silently
       send the old vector layout. */
    try {
      buildInvoiceHtmlPdfDataUrl(inv, function (htmlPdfError, htmlPdfDataUrl) {
        if (htmlPdfError || !htmlPdfDataUrl) {
          callback(null, 'The invoice HTML could not be converted to PDF: ' + errorText(htmlPdfError));
          return;
        }
        var captureFailures = [];
        try { captureFailures = window.__rbiCaptureImageFailures || []; } catch (failureReadError) { captureFailures = []; }
        if (captureFailures.length) {
          var failedLabels = captureFailures.map(function (failure) {
            return strOf(failure && failure.alt).trim() || 'invoice image';
          }).filter(function (label, index, labels) { return labels.indexOf(label) === index; });
          if (typeof tool.notify === 'function') {
            tool.notify('PDF created, but these images were not embedded: ' + failedLabels.join(', ') + '. Check the browser console for the reason.', 'warning');
          }
        }
        uploadInvoicePdf(inv, htmlPdfDataUrl, callback);
      });
    } catch (htmlPdfException) {
      callback(null, 'The invoice HTML could not be converted to PDF: ' + errorText(htmlPdfException));
    }
  }

  function sendInvoiceEmails() {
    if (_emailSending) return;
    var inv = findInvoiceById(_emailInvoiceId);
    if (!inv) return;
    var recipients = collectEmailRecipients();
    if (!recipients) return;
    setEmailBusy(true);
    setEmailStatus('Preparing the invoice PDF...', 'busy');
    prepareInvoicePdfAttachment(inv, function (attachment, attachmentError) {
      if (attachmentError) {
        if (typeof console !== 'undefined' && console.warn) {
          console.warn('[RBI] invoice PDF attachment unavailable', attachmentError);
        }
        setEmailBusy(false);
        setEmailStatus('The invoice PDF could not be attached. ' + attachmentError +
          ' Enable allowBinaryUpload in the field settings, then try again.', 'error');
        tool.notify('Invoice PDF attachment failed - no email was sent.', 'error');
        return;
      }
      setEmailStatus('Sending to ' + recipients.length + (recipients.length === 1 ? ' recipient...' : ' recipients...'), 'busy');
      var sentRecipients = [];
      var failedRecipients = [];
      var activityChanged = false;
      function finish() {
        setEmailBusy(false);
        var recordedRecipients = sentRecipients.length ? recordInvoiceEmailRecipients(inv, sentRecipients) : false;
        var markedSent = sentRecipients.length ? markInvoiceSentAfterEmail(inv) : false;
        if (activityChanged || (recordedRecipients && !markedSent)) persistNow();
        if (!sentRecipients.length) {
          var firstFailure = failedRecipients.length ? failedRecipients[0].error : '';
          var failureMessage = 'No email was sent.';
          failureMessage += firstFailure ? ' ' + firstFailure : ' Check the server error and try again.';
          failureMessage += ' Check allowSendEmail in the field settings and the CMS email sender configuration.';
          setEmailStatus(failureMessage, 'error');
          tool.notify('No invoice email was sent.', 'error');
          return;
        }
        var summary = 'Invoice PDF sent to ' + sentRecipients.join(', ') + '.';
        if (markedSent) summary += ' Marked as sent.';
        if (failedRecipients.length) summary += ' Failed: ' + failedRecipients.map(function (failure) { return failure.email; }).join(', ') + '.';
        tool.notify(summary, failedRecipients.length ? 'warning' : 'success');
        closeEmailModal();
        renderAll();
        if (_editInvoiceId === inv.id) openInvoiceModal(inv.id);
      }
      function sendNext(index) {
        if (index >= recipients.length) {
          finish();
          return;
        }
        var recipient = recipients[index];
        var emailSubject = 'Invoice' + (inv.number ? ' ' + inv.number : '') + ' - ' + invoicePeriodLabel(inv);
        var emailTitle = 'Invoice' + (inv.number ? ' ' + inv.number : '');
        tool.requestSendEmail({
          to: recipient,
          subject: emailSubject,
          title: emailTitle,
          htmlBody: buildEmailHtml(inv),
          attachments: [attachment]
        }, function (err, result) {
          var failure = errorText(err);
          if (!failure && result && result.ok === false) {
            failure = errorText(result.error || result.message) || 'The email service returned an unsuccessful result.';
          }
          if (failure) {
            failedRecipients.push({ email: recipient, error: failure });
            if (typeof console !== 'undefined' && console.error) {
              console.error('[RBI] invoice email failed', { recipient: recipient, error: failure, result: result || null });
            }
          } else {
            sentRecipients.push(recipient);
          }
          var loggedActivity = appendInvoiceEmailActivity(inv, {
            sent: !failure,
            recipient: recipient,
            subject: emailSubject,
            attachmentName: attachment && attachment.filename,
            sendMode: 'single',
            providerMessageId: result && (result.messageId || result.message_id || result.id),
            error: failure
          });
          if (loggedActivity) activityChanged = true;
          setEmailStatus('Sent ' + sentRecipients.length + ' of ' + recipients.length + '...', 'busy');
          sendNext(index + 1);
        });
      }
      sendNext(0);
    });
  }

  function bulkEmailRecipientsForInvoice(invoice) {
    return invoiceEmailRecipients(invoice);
  }
  function setBulkEmailStatus(message, state) {
    var status = el('rbi-bulk-email-status');
    if (!status) return;
    status.textContent = message || '';
    status.className = 'rbi-email-status' + (state ? ' is-' + state : '');
  }
  function renderBulkEmailRows() {
    var container = el('rbi-bulk-email-list');
    if (!container) return;
    var writable = !_bulkEmailSending;
    container.innerHTML = _bulkEmailInvoices.map(function (invoice) {
      var raw = _bulkEmailRecipientsById[invoice.id];
      var recipients = Array.isArray(raw) ? raw : normalizeEmailAddresses(raw);
      return '<div class="rbi-bulk-email-row" data-bulk-email-row="' + escHtml(invoice.id) + '">' +
        '<div class="rbi-bulk-email-meta"><strong>' + escHtml(invoice.number || 'Unnumbered') + '</strong><span>' + escHtml(invoice.customerName || 'No customer') +
          (recipients.length > 1 ? ' · ' + recipients.length + ' invoice emails' : '') + '</span></div>' +
        '<input type="text" class="rbi-input" data-bulk-email-input="' + escHtml(invoice.id) + '" placeholder="billing@company.com, accounts@company.com" value="' + escHtml(recipients.join(', ')) + '"' + (writable ? '' : ' disabled') + '>' +
      '</div>';
    }).join('');
    var inputs = container.querySelectorAll('[data-bulk-email-input]');
    for (var index = 0; index < inputs.length; index++) {
      (function (input) {
        input.addEventListener('input', function () {
          _bulkEmailRecipientsById[input.getAttribute('data-bulk-email-input')] = this.value;
          var row = input.parentNode;
          if (row && row.classList) row.classList.remove('is-invalid');
        });
      })(inputs[index]);
    }
  }
  function setBulkEmailBusy(busy) {
    _bulkEmailSending = busy;
    var sendButton = el('rbi-bulk-email-send');
    if (sendButton) {
      sendButton.disabled = busy;
      sendButton.setAttribute('aria-busy', busy ? 'true' : 'false');
      var label = sendButton.querySelector('span');
      if (label) label.textContent = busy ? 'Sending...' : 'Send selected invoices';
    }
    var closeButton = el('rbi-bulk-email-close');
    var cancelButton = el('rbi-bulk-email-cancel');
    if (closeButton) closeButton.disabled = busy;
    if (cancelButton) cancelButton.disabled = busy;
    renderBulkEmailRows();
  }
  function openBulkEmailModal() {
    if (!canWrite()) return;
    if (typeof tool.requestSendEmail !== 'function') {
      tool.notify('Email sending is not enabled for this tool.', 'warning');
      return;
    }
    if (typeof tool.requestUploadBinary !== 'function') {
      tool.notify('PDF attachments require binary upload. Enable allowBinaryUpload: yes in the field settings.', 'warning');
      return;
    }
    if (!requireCompanyProfile()) return;
    var invoices = selectedInvoicesChronological();
    if (!invoices.length) {
      tool.notify('Select at least one invoice to email.', 'warning');
      return;
    }
    if (invoices.some(function (invoice) { return invoice.status === 'void'; })) {
      tool.notify('Void invoices cannot be emailed. Clear the void invoice from the selection first.', 'warning');
      return;
    }
    _bulkEmailInvoices = invoices;
    _bulkEmailRecipientsById = {};
    invoices.forEach(function (invoice) {
      _bulkEmailRecipientsById[invoice.id] = bulkEmailRecipientsForInvoice(invoice);
    });
    _bulkEmailSending = false;
    el('rbi-bulk-email-title').textContent = 'Email ' + invoices.length + ' selected invoice' + (invoices.length === 1 ? '' : 's');
    el('rbi-bulk-email-sub').textContent = 'Each invoice is emailed separately to every saved recipient, with its own PDF attached. Edit the comma-separated addresses here before sending.';
    setBulkEmailStatus('');
    setBulkEmailBusy(false);
    el('rbi-bulk-email-backdrop').style.display = 'flex';
    syncPageScrollLock();
    tool.resize();
  }
  function closeBulkEmailModal() {
    if (_bulkEmailSending) return;
    el('rbi-bulk-email-backdrop').style.display = 'none';
    _bulkEmailInvoices = [];
    _bulkEmailRecipientsById = {};
    setBulkEmailStatus('');
    syncPageScrollLock();
  }
  function collectBulkEmailRecipients() {
    var container = el('rbi-bulk-email-list');
    if (!container) return null;
    var inputs = container.querySelectorAll('[data-bulk-email-input]');
    var recipients = {};
    for (var index = 0; index < inputs.length; index++) {
      var input = inputs[index];
      var invoiceId = input.getAttribute('data-bulk-email-input');
      var row = input.parentNode;
      if (row && row.classList) row.classList.remove('is-invalid');
      var pieces = splitEmailText(input.value);
      if (!pieces.length) {
        if (row && row.classList) row.classList.add('is-invalid');
        input.focus({ preventScroll: true });
        setBulkEmailStatus('Add at least one email address for every selected invoice.', 'error');
        return null;
      }
      for (var pieceIndex = 0; pieceIndex < pieces.length; pieceIndex++) {
        if (!isValidEmailAddress(pieces[pieceIndex])) {
          if (row && row.classList) row.classList.add('is-invalid');
          input.focus({ preventScroll: true });
          setBulkEmailStatus('Enter valid email addresses, separated by commas or semicolons.', 'error');
          return null;
        }
      }
      recipients[invoiceId] = normalizeEmailAddresses(pieces);
    }
    return recipients;
  }
  function sendBulkInvoiceEmails() {
    if (_bulkEmailSending) return;
    var recipients = collectBulkEmailRecipients();
    if (!recipients) return;
    var invoices = _bulkEmailInvoices.slice();
    var totalInvoices = invoices.length;
    var totalEmails = invoices.reduce(function (sum, invoice) {
      return sum + (recipients[invoice.id] || []).length;
    }, 0);
    var sentByInvoice = {};
    var failed = [];
    var sentEmailCount = 0;
    var activityChanged = false;
    setBulkEmailBusy(true);
    setBulkEmailStatus('Preparing invoice 1 of ' + totalInvoices + '...', 'busy');
    function finish() {
      setBulkEmailBusy(false);
      Object.keys(sentByInvoice).forEach(function (invoiceId) {
        var sentInvoice = invoices.filter(function (invoice) { return invoice.id === invoiceId; })[0];
        if (!sentInvoice) return;
        recordInvoiceEmailRecipients(sentInvoice, sentByInvoice[invoiceId]);
        markInvoiceSentAfterEmail(sentInvoice);
      });
      if (activityChanged || Object.keys(sentByInvoice).length) persistNow();
      _selectedInvoiceIds = {};
      failed.forEach(function (failure) { _selectedInvoiceIds[failure.invoice.id] = true; });
      closeBulkEmailModal();
      renderAll();
      if (_editInvoiceId) renderInvoiceActivity(findInvoiceById(_editInvoiceId));
      var summary = 'Sent ' + sentEmailCount + ' of ' + totalEmails + ' invoice email' + (totalEmails === 1 ? '' : 's') + '.';
      if (failed.length) {
        summary += ' Failed: ' + failed.map(function (failure) { return (failure.invoice.number || 'Unnumbered') + ' to ' + failure.email; }).join(', ') + '.';
        tool.notify(summary, 'warning');
      } else {
        tool.notify(summary, 'success');
      }
    }
    function sendInvoice(index) {
      if (index >= totalInvoices) {
        finish();
        return;
      }
      var invoice = invoices[index];
      var list = recipients[invoice.id] || [];
      setBulkEmailStatus('Preparing invoice ' + (index + 1) + ' of ' + totalInvoices + '...', 'busy');
      prepareInvoicePdfAttachment(invoice, function (attachment, attachmentError) {
        if (attachmentError) {
          list.forEach(function (email) { failed.push({ invoice: invoice, email: email, error: attachmentError }); });
          sendInvoice(index + 1);
          return;
        }
        function sendRecipient(recipientIndex) {
          if (recipientIndex >= list.length) {
            sendInvoice(index + 1);
            return;
          }
          var recipient = list[recipientIndex];
          var emailSubject = 'Invoice' + (invoice.number ? ' ' + invoice.number : '') + ' - ' + invoicePeriodLabel(invoice);
          var emailTitle = 'Invoice' + (invoice.number ? ' ' + invoice.number : '');
          setBulkEmailStatus('Sending invoice ' + (index + 1) + ' of ' + totalInvoices + ' to ' + recipient + '...', 'busy');
          tool.requestSendEmail({
            to: recipient,
            subject: emailSubject,
            title: emailTitle,
            htmlBody: buildEmailHtml(invoice),
            attachments: [attachment]
          }, function (sendError, result) {
            var failure = errorText(sendError);
            if (!failure && result && result.ok === false) {
              failure = errorText(result.error || result.message) || 'The email service returned an unsuccessful result.';
            }
            if (failure) {
              failed.push({ invoice: invoice, email: recipient, error: failure });
              if (typeof console !== 'undefined' && console.error) {
                console.error('[RBI] bulk invoice email failed', { invoice: invoice.number, email: recipient, error: failure, result: result || null });
              }
            } else {
              if (!sentByInvoice[invoice.id]) sentByInvoice[invoice.id] = [];
              sentByInvoice[invoice.id].push(recipient);
              sentEmailCount++;
            }
            var loggedActivity = appendInvoiceEmailActivity(invoice, {
              sent: !failure,
              recipient: recipient,
              subject: emailSubject,
              attachmentName: attachment && attachment.filename,
              sendMode: 'bulk',
              providerMessageId: result && (result.messageId || result.message_id || result.id),
              error: failure
            });
            if (loggedActivity) activityChanged = true;
            sendRecipient(recipientIndex + 1);
          });
        }
        sendRecipient(0);
      });
    }
    sendInvoice(0);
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
    DB.settings.defaultBillingMode = normalizeBillingMode(el('rbi-st-billingmode') ? el('rbi-st-billingmode').value : DB.settings.defaultBillingMode);
    DB.settings.currency = validCurrency(el('rbi-st-currency').value);
    DB.settings.taxRate = clampNum(numOf(el('rbi-st-taxrate').value), 0, 100);
    DB.settings.prefix = strOf(el('rbi-st-prefix').value).trim() || 'INV';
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
    var tabButtons = document.querySelectorAll('.rbi-side [data-tab]');
    for (var i = 0; i < tabButtons.length; i++) {
      tabButtons[i].addEventListener('click', function () {
        switchTab(this.getAttribute('data-tab'));
      });
    }
    el('rbi-inv-search').addEventListener('input', function () {
      DB.ui.invoicePage = 1;
      renderInvoices();
    });
    ['rbi-inv-year', 'rbi-inv-filter', 'rbi-inv-sort'].forEach(function (id) {
      el(id).addEventListener('change', function () {
        DB.ui.invoicePage = 1;
        if (id === 'rbi-inv-filter') DB.ui.filter = this.value;
        if (id === 'rbi-inv-year') DB.ui.invoiceYear = this.value;
        if (id === 'rbi-inv-sort') DB.ui.invoiceSort = this.value;
        renderInvoices();
        persist();
      });
    });
    el('rbi-rep-year').addEventListener('change', function () {
      DB.ui.reportYear = this.value;
      renderReports();
      persist();
    });
    el('rbi-rep-currency').addEventListener('change', function () {
      DB.ui.reportCurrency = this.value;
      renderReports();
      persist();
    });
    el('rbi-inv-prev').addEventListener('click', function () {
      DB.ui.invoicePage = Math.max(1, DB.ui.invoicePage - 1);
      renderInvoices();
      persist();
    });
    el('rbi-inv-next').addEventListener('click', function () {
      DB.ui.invoicePage += 1;
      renderInvoices();
      persist();
    });
    el('rbi-cu-search').addEventListener('input', function () {
      DB.ui.customerPage = 1;
      renderCustomers();
    });
    el('rbi-cu-status-filter').addEventListener('change', function () {
      DB.ui.customerStatus = this.value === 'all' ? 'all' : 'active';
      DB.ui.customerPage = 1;
      renderCustomers();
      persist();
    });
    el('rbi-btn-empty-show-all').addEventListener('click', function () {
      DB.ui.customerStatus = 'all';
      DB.ui.customerPage = 1;
      renderCustomers();
      persist();
    });
    el('rbi-cu-refresh').addEventListener('click', function () {
      loadCustomers();
    });
    el('rbi-cu-prev').addEventListener('click', function () {
      DB.ui.customerPage = Math.max(1, DB.ui.customerPage - 1);
      renderCustomers();
      persist();
    });
    el('rbi-cu-next').addEventListener('click', function () {
      DB.ui.customerPage += 1;
      renderCustomers();
      persist();
    });
    el('rbi-btn-new-invoice').addEventListener('click', function () {
      if (!canWrite()) return;
      openNewInvoiceModal();
    });
    el('rbi-btn-paste-invoice').addEventListener('click', pasteInvoiceFromClipboard);
    el('rbi-inv-select-page').addEventListener('click', selectInvoicePage);
    el('rbi-inv-select-all').addEventListener('click', selectAllInvoices);
    el('rbi-inv-clear-selection').addEventListener('click', clearInvoiceSelection);
    el('rbi-inv-export-csv').addEventListener('click', exportSelectedInvoicesCsv);
    el('rbi-inv-export-pdf').addEventListener('click', downloadSelectedInvoicesPdf);
    el('rbi-inv-email-selected').addEventListener('click', openBulkEmailModal);
    el('rbi-btn-renumber-old').addEventListener('click', requestRenumberOldInvoices);
    el('rbi-btn-new-customer').addEventListener('click', function () {
      if (!canWrite()) return;
      openCustomerModal(null);
    });
    el('rbi-btn-empty-customer').addEventListener('click', function () {
      if (!canWrite()) return;
      openCustomerModal(null);
    });
    el('rbi-btn-new-invoice-side').addEventListener('click', function () {
      if (!canWrite()) return;
      openNewInvoiceModal();
    });
    el('rbi-btn-empty-invoice').addEventListener('click', function () {
      if (!canWrite()) return;
      openNewInvoiceModal();
    });
    /* Invoice defaults autosave in this record. */
    ['rbi-st-taxrate', 'rbi-st-prefix'].forEach(function (id) {
      el(id).addEventListener('input', function () { autoSaveSettings(false); });
      el(id).addEventListener('change', autoSaveSettingsAndRefresh);
    });
    ['rbi-st-defaultcustomer', 'rbi-st-defaultsupport', 'rbi-st-billingmode', 'rbi-st-currency', 'rbi-st-terms'].forEach(function (id) {
      el(id).addEventListener('change', autoSaveSettingsAndRefresh);
    });
    /* Company and invoicing fields write back to the linked profile. The
       country/province pair is wired separately so the province list is
       rebuilt before the profile is saved. */
    profileInputIds().forEach(function (id) {
      if (id === 'rbi-st-state' || id === 'rbi-st-country') return;
      el(id).addEventListener('input', queueProfileSave);
      el(id).addEventListener('change', flushProfileSave);
    });
    el('rbi-st-country').addEventListener('change', function () {
      renderProvinceSelect(el('rbi-st-state'), el('rbi-st-state').value, this.value);
      queueProfileSave();
      flushProfileSave();
    });
    el('rbi-st-state').addEventListener('change', function () {
      queueProfileSave();
      flushProfileSave();
    });
    el('rbi-cu-country').addEventListener('change', function () {
      renderProvinceSelect(el('rbi-cu-state'), el('rbi-cu-state').value, this.value);
    });
    el('rbi-st-billing-same').addEventListener('change', function () {
      _companyProfileEditRevision += 1;
      _companyProfileRetryCount = 0;
      _companyProfileDirty = true;
      flushProfileSave();
    });
    ['rbi-st-design-font', 'rbi-st-design-size'].forEach(function (id) {
      el(id).addEventListener('change', readInvoiceDesignFromForm);
    });
    el('rbi-st-design-accent').addEventListener('input', function () {
      readInvoiceDesignFromForm(false);
    });
    el('rbi-st-design-accent').addEventListener('change', function () {
      readInvoiceDesignFromForm(true);
    });
    el('rbi-st-design-softness').addEventListener('input', function () {
      var valueLabel = el('rbi-design-softness-value');
      if (valueLabel) valueLabel.textContent = Math.round(numOf(this.value)) + '%';
      readInvoiceDesignFromForm(false);
    });
    el('rbi-st-design-softness').addEventListener('change', function () {
      var valueLabel = el('rbi-design-softness-value');
      if (valueLabel) valueLabel.textContent = Math.round(numOf(this.value)) + '%';
      readInvoiceDesignFromForm(true);
    });
    el('rbi-st-design-zebra').addEventListener('change', readInvoiceDesignFromForm);
    el('rbi-st-design-rules').addEventListener('change', readInvoiceDesignFromForm);
    el('rbi-design-swatches').addEventListener('click', function (e) {
      var node = e.target;
      while (node && node !== this) {
        if (node.getAttribute && node.getAttribute('data-design-color')) {
          var accentInput = el('rbi-st-design-accent');
          if (accentInput && !accentInput.disabled) {
            accentInput.value = node.getAttribute('data-design-color');
            readInvoiceDesignFromForm();
          }
          return;
        }
        node = node.parentNode;
      }
    });
    el('rbi-btn-design-reset').addEventListener('click', resetInvoiceDesign);
    el('rbi-btn-save-pricing').addEventListener('click', savePricing);
    el('rbi-btn-reset-pricing').addEventListener('click', resetPricingToAgreement);

    el('rbi-modal-x').addEventListener('click', closeModal);
    el('rbi-inv-cancel').addEventListener('click', closeModal);
    el('rbi-inv-save').addEventListener('click', saveInvoiceFromForm);
    ['details', 'breakdown', 'activity'].forEach(function (tabName) {
      var tabButton = el('rbi-inv-tab-' + tabName);
      if (tabButton) tabButton.addEventListener('click', function () { setInvoiceTab(tabName); });
    });
    /* The invoice drawer intentionally ignores backdrop clicks; use Cancel,
       the close button or Escape so a stray click cannot discard work. */

    el('rbi-cu-close').addEventListener('click', closeCustomerModal);
    el('rbi-cu-cancel').addEventListener('click', closeCustomerModal);
    el('rbi-cu-save').addEventListener('click', saveCustomerModal);
    el('rbi-cu-add-email').addEventListener('click', addCustomerEmailRecipient);
    el('rbi-cu-additional-emails').addEventListener('click', function (e) {
      var node = e.target;
      while (node && node !== this) {
        if (node.getAttribute && node.getAttribute('data-customer-email-remove') !== null) {
          removeCustomerEmailRecipient(parseInt(node.getAttribute('data-customer-email-remove'), 10) || 0);
          return;
        }
        node = node.parentNode;
      }
    });
    el('rbi-cu-use-default').addEventListener('change', toggleCustomerPricingBlock);
    el('rbi-cu-copy-default').addEventListener('click', function () {
      _customerPricingDraft.brackets = copyBrackets(DB.pricing.brackets);
      renderCustomerBracketRows();
    });
    el('rbi-cu-backdrop').addEventListener('click', function (e) {
      if (e.target === el('rbi-cu-backdrop')) closeCustomerModal();
    });
    el('rbi-email-close').addEventListener('click', closeEmailModal);
    el('rbi-email-cancel').addEventListener('click', closeEmailModal);
    el('rbi-email-send').addEventListener('click', sendInvoiceEmails);
    el('rbi-btn-add-email').addEventListener('click', addEmailRecipient);
    el('rbi-email-recipients').addEventListener('click', function (e) {
      var node = e.target;
      while (node && node !== this) {
        if (node.getAttribute && node.getAttribute('data-email-remove') !== null) {
          removeEmailRecipient(parseInt(node.getAttribute('data-email-remove'), 10) || 0);
          return;
        }
        node = node.parentNode;
      }
    });
    el('rbi-email-backdrop').addEventListener('click', function (e) {
      if (e.target === el('rbi-email-backdrop')) closeEmailModal();
    });
    el('rbi-bulk-email-close').addEventListener('click', closeBulkEmailModal);
    el('rbi-bulk-email-cancel').addEventListener('click', closeBulkEmailModal);
    el('rbi-bulk-email-send').addEventListener('click', sendBulkInvoiceEmails);
    el('rbi-bulk-email-backdrop').addEventListener('click', function (e) {
      if (e.target === el('rbi-bulk-email-backdrop')) closeBulkEmailModal();
    });

    var formFieldIds = ['rbi-inv-month', 'rbi-inv-revenue', 'rbi-inv-currency', 'rbi-inv-taxrate', 'rbi-inv-due', 'rbi-inv-notes'];
    formFieldIds.forEach(function (id) {
      el(id).addEventListener('input', liveRecalc);
      el(id).addEventListener('change', liveRecalc);
    });
    el('rbi-inv-mode').addEventListener('change', function () {
      applyInvoiceBillingModeUi();
      renderLineRows();
      liveRecalc();
    });
    el('rbi-inv-customer').addEventListener('change', function () {
      syncInvoiceLocationFromCustomer();
      applyCustomerInvoiceDefaults(findCustomerById(this.value));
      liveRecalc();
    });
    el('rbi-inv-country').addEventListener('change', function () {
      renderProvinceSelect(el('rbi-inv-province'), el('rbi-inv-province').value, this.value);
      applyTaxRuleToInvoiceForm(true);
      liveRecalc();
    });
    el('rbi-inv-province').addEventListener('change', function () {
      applyTaxRuleToInvoiceForm(true);
      liveRecalc();
    });
    el('rbi-inv-status-select').addEventListener('change', function () {
      if (_editInvoiceId) markInvoiceStatus(_editInvoiceId, this.value);
    });
    el('rbi-inv-support').addEventListener('change', liveRecalc);
    el('rbi-inv-minimum').addEventListener('change', liveRecalc);
    el('rbi-inv-currency').addEventListener('change', renderLineRows);
    el('rbi-inv-negotiated').addEventListener('input', liveRecalc);
    el('rbi-btn-add-line').addEventListener('click', function () {
      if (!canWrite()) return;
      addFormLine();
    });
    el('rbi-btn-upload-logo').addEventListener('click', uploadInvoiceLogo);
    el('rbi-btn-add-brand-logo').addEventListener('click', addCompanyImageAsInvoiceLogo);
    el('rbi-st-brand-asset').addEventListener('change', function () {
      var addButton = el('rbi-btn-add-brand-logo');
      if (addButton) addButton.disabled = !this.value || this.disabled;
    });
    el('rbi-btn-add-support-type').addEventListener('click', addSupportType);
    function bindDeveloperClick(elementId, handler) {
      var element = el(elementId);
      if (element) element.addEventListener('click', handler);
    }
    bindDeveloperClick('rbi-btn-copy-settings-json', copySettingsJson);
    bindDeveloperClick('rbi-btn-copy-tool-json', copyFullToolJson);
    bindDeveloperClick('rbi-btn-open-data-inspector', openDataInspector);
    bindDeveloperClick('rbi-data-copy', copyFullToolJson);
    bindDeveloperClick('rbi-data-close', closeDataInspector);
    bindDeveloperClick('rbi-data-close-foot', closeDataInspector);
    bindDeveloperClick('rbi-data-backdrop', function (e) {
      if (e.target === el('rbi-data-backdrop')) closeDataInspector();
    });
    el('rbi-btn-link-profile').addEventListener('click', linkSelectedCompanyProfile);
    el('rbi-btn-sync-profile').addEventListener('click', function () { syncLinkedCompanyProfile(false); });
    el('rbi-btn-unlink-profile').addEventListener('click', unlinkCompanyProfile);
    el('rbi-btn-open-company-app').addEventListener('click', function () {
      openProfileApp('company', DB.company.profileId);
    });
    el('rbi-cu-open-app').addEventListener('click', function () {
      openProfileApp('customer', _editCustomerId);
    });
    el('rbi-st-profile').addEventListener('change', function () {
      var linkButton = el('rbi-btn-link-profile');
      if (linkButton) linkButton.disabled = !canWrite() || !this.value || this.value === DB.company.profileId;
    });
    document.addEventListener('visibilitychange', refreshFromExternalApplications);
    window.addEventListener('focus', refreshFromExternalApplications);

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (el('rbi-data-backdrop').style.display !== 'none') closeDataInspector();
      else if (el('rbi-bulk-email-backdrop').style.display !== 'none') closeBulkEmailModal();
      else if (el('rbi-email-backdrop').style.display !== 'none') closeEmailModal();
      else if (el('rbi-cu-backdrop').style.display !== 'none') closeCustomerModal();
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
      else if (action === 'inv-select') toggleInvoiceSelection(dataId);
      else if (action === 'inv-print') printInvoice(dataId);
      else if (action === 'inv-email') openEmailModal(dataId);
      else if (action === 'inv-copy') copyInvoiceToClipboard(dataId);
      else if (action === 'inv-status') markInvoiceStatus(dataId, button.getAttribute('data-status'));
      else if (action === 'inv-duplicate') duplicateInvoice(dataId);
      else if (action === 'inv-delete') deleteInvoice(dataId);
      else if (action === 'inv-line-remove') removeFormLine(parseInt(button.getAttribute('data-idx'), 10) || 0);
      else if (action === 'cu-edit') openCustomerModal(dataId);
      else if (action === 'cu-refresh') loadCustomers();
      else if (action === 'cu-new-invoice') {
        if (!canWrite()) return;
        var invoiceCustomer = findCustomerById(dataId);
        if (!invoiceCustomer || !isActiveCustomer(invoiceCustomer)) {
          tool.notify('Only active customers can receive a new invoice.', 'warning');
          return;
        }
        openNewInvoiceModal(dataId);
      }
      else if (action === 'cu-open-app') openProfileApp('customer', dataId);
      else if (action === 'sup-remove') removeSupportType(parseInt(button.getAttribute('data-idx'), 10) || 0);
    });
  }

  /* Both applications write the same CMS record. Re-reading when the user
     returns from another browser tab keeps status changes and profile edits in
     step without a page reload. */
  function refreshFromExternalApplications() {
    if (!DB || document.hidden) return;
    var now = Date.now();
    if (now - _lastExternalSyncAt < 1500) return;
    _lastExternalSyncAt = now;
    if (_customerSaving || _editCustomerId) return;
    if (DB.ui.tab === 'customers' && _customersLoaded && !_customersLoading) loadCustomers();
    if (DB.ui.tab === 'settings' && DB.company.profileId && !_companyProfileDirty && !_companyProfileLoading) {
      syncLinkedCompanyProfile(true);
    }
  }

  function switchTab(tab) {
    if (['invoices', 'customers', 'reports', 'pricing', 'settings'].indexOf(tab) === -1) return;
    DB.ui.tab = tab;
    renderTabs();
    persist();
    if (tab === 'reports') renderReports();
    if (tab === 'customers') {
      /* Always re-read: a status may have changed in CustomerProfile since the
         last visit, and this is the moment the user expects the list to be
         current. */
      if (!_customersLoading && !_customerSaving) loadCustomers();
      else renderCustomers();
    }
    if (tab === 'settings' && !_customerObjects.length && !_customersLoading) {
      loadCustomers();
    }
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
    var sampleCustomers = [
      {
        id: 'cust_lakeside',
        name: 'Lakeside Cinemas Group',
        email: 'accounts@lakesidecinemas.ca',
        address: '22 Harbour Rd, Halifax, NS B3J 1C4',
        custom: false,
        brackets: null
      },
      {
        id: 'cust_harbour',
        name: 'Harbour Ferry Tours',
        email: 'billing@harbourferry.ca',
        address: '9 Waterfront Dr, Victoria, BC V8W 1A1',
        custom: true,
        brackets: harbourBrackets
      }
    ];
    sample.settings = {
      currency: 'CAD',
      taxRate: 13,
      prefix: 'INV',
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
    sample.pricing.customerOverrides = {
      cust_harbour: {
        brackets: copyBrackets(harbourBrackets),
        negotiatedNote: 'Agreed per contract addendum A',
        updatedAt: new Date().toISOString()
      }
    };

    function sampleInvoiceNumber(issueDate) {
      var dateKey = strOf(issueDate).slice(0, 10) || todayIso();
      var counters = sample.settings.invoiceDailyCounters || (sample.settings.invoiceDailyCounters = {});
      var nextSequence = Math.max(1, Math.floor(numOf(counters[dateKey])) + 1);
      counters[dateKey] = nextSequence;
      return sample.settings.prefix + '-' + dateKey + '-' + nextSequence;
    }

    function buildSampleInvoice(month, revenue, customer, taxRate, status, negotiatedFee, notes, supportType, lineItems) {
      var applyMinimum = true;
      var brackets = customer.custom && customer.brackets ? customer.brackets : sample.pricing.brackets;
      var wf = calculateWaterfall(revenue, brackets, applyMinimum, negotiatedFee);
      var supportTypeFee = supportType ? supportType.fee : 0;
      var lineItemsTotal = (lineItems || []).reduce(function (sum, line) { return round2(sum + line.amount); }, 0);
      var extraTotal = round2(supportTypeFee + lineItemsTotal);
      var totals = computeInvoiceTotals(wf.fee, extraTotal, taxRate);
      var now = new Date();
      var dueDate = monthEndDate(month);
      var issuedAt = month ? month + '-01' : todayIso();
      return normalizeInvoice({
        id: uid('inv'),
        number: sampleInvoiceNumber(issuedAt),
        month: month,
        customerId: customer.id,
        customerName: customer.name,
        customerEmail: customer.email,
        customerEmails: normalizeEmailAddresses([customer.email, customer.emails]),
        customerAddress: customer.address,
        pricingSource: customer.custom ? 'custom' : 'default',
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
        pricingSnapshot: { brackets: copyBrackets(brackets), negotiatedNote: customer.custom ? 'Agreed per contract addendum A' : '', pricingSource: customer.custom ? 'custom' : 'default' },
        status: status,
        issuedAt: issuedAt,
        dueDate: dueDate,
        paidAt: status === 'paid' ? todayIso() : '',
        notes: notes,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString()
      });
    }

    function buildStandardSampleInvoice(customer, status) {
      var lineItems = [
        { id: uid('ln'), description: 'Implementation service', quantity: 6, unitPrice: 150, amount: 900 },
        { id: uid('ln'), description: 'Monthly hosting and support', quantity: 1, unitPrice: 120, amount: 120 }
      ];
      var standardSubtotal = lineItemsTotalForStandard(lineItems);
      var standardTaxComponents = [{ code: 'HST', label: 'HST', rate: 13 }];
      var standardTotals = computeInvoiceTotals(0, standardSubtotal, 13, standardTaxComponents);
      var now = new Date();
      var issuedAt = todayIso();
      return normalizeInvoice({
        id: uid('inv'),
        number: sampleInvoiceNumber(issuedAt),
        billingMode: 'standard',
        month: '',
        customerId: customer.id,
        customerName: customer.name,
        customerEmail: customer.email,
        customerEmails: normalizeEmailAddresses([customer.email, customer.emails]),
        customerAddress: customer.address,
        customerCountry: 'Canada',
        customerProvince: 'ON',
        pricingSource: 'standard',
        revenue: 0,
        currency: 'CAD',
        applyMinimum: false,
        negotiatedFee: null,
        supportTypeId: '',
        supportTypeName: '',
        supportTypeFee: 0,
        lineItems: lineItems,
        extraTotal: standardSubtotal,
        subtotal: standardSubtotal,
        taxRate: 13,
        taxComponents: standardTaxComponents,
        fee: 0,
        taxAmount: standardTotals.taxAmount,
        total: standardTotals.total,
        breakdown: [],
        pricingSnapshot: null,
        status: status,
        issuedAt: issuedAt,
        dueDate: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
        notes: 'Itemized project work with quantity and unit price.',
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

    var lakeside = sampleCustomers[0];
    var harbour = sampleCustomers[1];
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
      ]),
      buildStandardSampleInvoice(lakeside, 'sent')
    ];
    sample.ui.tab = ['invoices', 'customers', 'pricing', 'settings'].indexOf(currentTab) !== -1 ? currentTab : 'invoices';
    DB = sample;
    var sampleJson = JSON.stringify(DB);
    tool.setValue(JSON.parse(sampleJson));
    _lastStagedJson = sampleJson;
    if (typeof tool.requestSave === 'function') tool.requestSave(function () {});
    renderAll();
    syncLinkedCompanyProfile(true);
    loadCustomers();
    applyDemoHooks();
    tool.notify('Sample data loaded - 5 invoices and the CMS customer list.', 'info');
  };

  /* QA hooks used by screenshots (params are ignored in the real CMS). */
  function applyDemoHooks() {
    var demoModalRevenue = tool.param('demoModal', '');
    if (demoModalRevenue) {
      var openWithRevenue = function () {
        if (!_customerObjects.length) return;
        openNewInvoiceModal();
        el('rbi-inv-revenue').value = demoModalRevenue;
        liveRecalc();
        /* QA hook: ?demoTab=breakdown captures the informational tab. */
        var demoInvoiceTab = tool.param('demoTab', '');
        if (demoInvoiceTab) setInvoiceTab(demoInvoiceTab);
      };
      if (_customerObjects.length) openWithRevenue();
      else loadCustomers(openWithRevenue);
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
      var openDemoCustomer = function () {
        var customCustomer = _customerObjects.filter(function (customer) { return customer.hasCustomPricing; })[0];
        var targetCustomer = customCustomer || _customerObjects[0];
        if (targetCustomer) openCustomerModal(targetCustomer.id);
      };
      if (_customerObjects.length) openDemoCustomer();
      else loadCustomers(openDemoCustomer);
    }
  }

  /* ── Boot ── */
  tool.onReady(function (initialValue) {
    var loadedValue = loadBestSavedValue(initialValue);
    _loadedRawInvoiceCount = loadedValue.count;
    _loadedValueSource = loadedValue.source;
    DB = normalizeValue(loadedValue.value);
    if (_loadedValueSource === 'getFields' && _loadedRawInvoiceCount > 0 && typeof tool.notify === 'function') {
      tool.notify('Recovered ' + _loadedRawInvoiceCount + ' saved invoices from this record. They are shown but are not yet saved to this field.', 'warning');
    }
    if (_loadedRawInvoiceCount > 0 && DB.invoices.length === 0) {
      if (typeof console !== 'undefined' && console.error) {
        console.error('[RBI] Found ' + _loadedRawInvoiceCount + ' saved invoices but could not normalize them.', {
          source: _loadedValueSource,
          rawType: typeof loadedValue.value
        });
      }
      if (typeof tool.notify === 'function') {
        tool.notify('Found ' + _loadedRawInvoiceCount + ' saved invoices but could not read them. Nothing was overwritten.', 'error');
      }
    }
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
      { name: 'customerType', label: 'Customer Object Type', type: 'text', default: 'customers-uniconbaseapps', hint: 'CMS object type that stores customer records.', severity: 'optional' },
      { name: 'customerScope', label: 'Customer Scope', type: 'text', default: 'shared', hint: 'Scope used in allowedObjectTypes for the customer list.', severity: 'optional' },
      { name: 'customerFieldKey', label: 'Customer Profile Field ID', type: 'text', default: 'customerProfile', hint: 'Field id that holds a nested customer profile bag. Use "flat" when the customer app stores the values directly in data_categoriesBased.', severity: 'optional' },
      { name: 'statusOptions', label: 'Customer Status Options', type: 'text', default: '', hint: 'Optional comma-separated status list. Use the same value as the CustomerProfile statusOptions parameter. Default: Lead, Prospect, Active, Dormant, Inactive, Blocked.', severity: 'optional' },
      { name: 'customerProfileAppUrlTemplate', label: 'Customer Profile App URL Template', type: 'text', default: '', hint: 'URL for the installed Customer Profile application. Use __ID__ (or {objectId}), __TYPE__ (or {objectType}) and __ORIGIN__ (or {origin}). When empty the tool opens <tenant origin>/objects/<customer type>/<record id> in a new tab.', severity: 'optional' },
      { name: 'companyProfileAppUrlTemplate', label: 'Company Profile App URL Template', type: 'text', default: '', hint: 'URL for the installed Company Profile application. Use __ID__ (or {objectId}), __TYPE__ (or {objectType}) and __ORIGIN__ (or {origin}). When empty the tool opens <tenant origin>/objects/<company profile type>/<record id> in a new tab.', severity: 'optional' },
      { name: 'tenantBaseUrl', label: 'Tenant Base URL', type: 'text', default: '', hint: 'Fallback tenant origin for profile application links, e.g. https://acme.uniconhub.com. Normally detected from the parent CMS page.', severity: 'optional' },
      { name: 'defaultCurrency', label: 'Default Currency', type: 'select', default: 'CAD', hint: 'Currency for new invoices (CAD, USD, EUR, GBP, TRY).', severity: 'optional' },
      { name: 'defaultTaxRate', label: 'Default Tax Rate %', type: 'number', default: '0', hint: 'Tax rate pre-filled on new invoices (e.g. 13 for HST).', severity: 'optional' },
      { name: 'invoicePrefix', label: 'Invoice Prefix', type: 'text', default: 'INV', hint: 'Prefix for invoice numbers, e.g. INV.', severity: 'optional' },
      { name: 'paymentTerms', label: 'Payment Terms', type: 'select', default: 'Net 15', hint: 'Default for new invoices; the due date is calculated from the issue date. Options: Due on receipt, Net 7, Net 15, Net 30.', severity: 'optional' },
      { name: 'companyProfileId', label: 'Company Profile ID', type: 'text', default: '', hint: 'Optional: link this record to a CompanyProfile object by ID on first load.', severity: 'optional' },
      { name: 'companyProfileType', label: 'Company Profile Object Type', type: 'text', default: 'company-profile-uniconbaseapps', hint: 'CMS object type that stores company profiles.', severity: 'optional' },
      { name: 'companyProfileScope', label: 'Company Profile Scope', type: 'text', default: 'shared', hint: 'Scope used in allowedObjectTypes: shared (default) or instance.', severity: 'optional' },
      { name: 'allowObjectCRUD', label: 'Allow Object Access', type: 'toggle', default: 'yes', hint: 'Must be yes in the field settings so the tool can read the linked CompanyProfile object.', severity: 'goodToHave' },
      { name: 'allowBinaryUpload', label: 'Allow Binary Upload', type: 'toggle', default: 'yes', hint: 'Required to upload the generated invoice PDF before emailing it. Enable Binary Upload in the field settings.', severity: 'goodToHave' },
      { name: 'allowFileContent', label: 'Allow File Content', type: 'toggle', default: 'yes', hint: 'Optional fallback for SVG logos whose host blocks binary file fetch. Enable File Content in the field settings.', severity: 'goodToHave' },
      { name: 'allowFileFetch', label: 'Allow File Fetch', type: 'toggle', default: 'yes', hint: 'Required to inline company logos from storage into the HTML-rendered email PDF. Enable File Fetch in the field settings.', severity: 'goodToHave' },
      { name: 'allowSendEmail', label: 'Allow Send Email', type: 'toggle', default: 'yes', hint: 'Required to send invoice emails; the CMS must also have an email sender configured.', severity: 'goodToHave' }
    ]);

    tool.onValueChange(function (newValue) {
      if (newValue === null || newValue === undefined) return;
      var incomingJson = JSON.stringify(newValue);
      if (incomingJson === _lastStagedJson) return;
      var previousInvoiceCount = DB ? DB.invoices.length : 0;
      var incomingInvoiceCount = invoiceCountFromValue(newValue);
      var nextDatabase = normalizeValue(newValue);
      if (previousInvoiceCount > 0 && nextDatabase.invoices.length === 0) {
        if (typeof console !== 'undefined' && console.warn) {
          console.warn('[RBI] Ignored an empty value update; keeping the loaded invoices.', {
            previousInvoiceCount: previousInvoiceCount,
            incomingInvoiceCount: incomingInvoiceCount
          });
        }
        return;
      }
      var previousProfileId = DB ? DB.company.profileId : '';
      DB = nextDatabase;
      if (incomingInvoiceCount > _loadedRawInvoiceCount) _loadedRawInvoiceCount = incomingInvoiceCount;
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
    loadCustomers();

    renderAll();
  });
})();
