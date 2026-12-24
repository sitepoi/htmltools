/* js build 2026-12-22-1 */
(function () {
  'use strict';

  var TOOL_BUILD = '2026-12-22-1';
  console.log('[TOOL:BOOT] build ' + TOOL_BUILD + ' FurnitureStoreManager - products, inventory and invoicing');

  /* ══════════════════════════════════════════════════════════════════
     Constants
     ══════════════════════════════════════════════════════════════════ */

  var PRODUCT_TYPE_DEFAULT = 'products-uniconbaseapps';
  var INVOICE_TYPE_DEFAULT = 'invoices-uniconbaseapps';
  var WRITE_ROLES = ['admin', 'owner', 'developer', 'user-manager', 'editor'];
  var ADMIN_ROLES = ['admin', 'owner', 'developer', 'user-manager'];
  var ROLE_POLL_DELAYS = [400, 1200, 2600, 5000];
  var TABS = ['overview', 'products', 'inventory', 'invoices', 'definitions', 'settings'];
  var INVOICE_STATUSES = ['draft', 'issued', 'paid', 'void'];
  var INVOICE_STATUS_LABELS = { draft: 'Draft', issued: 'Issued', paid: 'Paid', void: 'Void' };
  var CURRENCY_OPTIONS = ['CAD', 'USD', 'EUR', 'GBP', 'AUD', 'TRY'];
  var STOCK_MOVEMENT_LIMIT = 200;
  var MONTH_NAMES_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var PRODUCT_FIELD_ALIASES = {
    name: ['name', 'productName', 'productTitle', 'title', 'itemName', 'core_name'],
    sku: ['sku', 'productSku', 'productCode', 'itemCode', 'stockCode', 'code', 'reference'],
    category: ['category', 'productCategory', 'itemCategory', 'department', 'collection'],
    description: ['description', 'productDescription', 'itemDescription', 'details', 'core_description', 'notes'],
    unitPrice: ['unitPrice', 'price', 'salePrice', 'sellingPrice', 'retailPrice', 'listPrice'],
    costPrice: ['costPrice', 'cost', 'purchasePrice', 'buyPrice', 'wholesalePrice'],
    currency: ['currency', 'currencyCode'],
    active: ['active', 'isActive', 'enabled', 'isEnabled']
  };

  var INVOICE_FIELD_ALIASES = {
    invoiceNumber: ['invoiceNumber', 'invoiceNo', 'invoiceCode', 'number', 'code'],
    status: ['status', 'invoiceStatus'],
    date: ['date', 'invoiceDate', 'issueDate', 'issuedAt', 'dateIssued'],
    dueDate: ['dueDate', 'paymentDueDate', 'due'],
    customerName: ['customerName', 'customer', 'clientName', 'billTo', 'billToName', 'soldTo'],
    customerEmail: ['customerEmail', 'clientEmail', 'email'],
    customerPhone: ['customerPhone', 'clientPhone', 'phone', 'telephone'],
    customerAddress: ['customerAddress', 'clientAddress', 'billingAddress', 'address'],
    shopId: ['shopId', 'locationId', 'storeId'],
    shopName: ['shopName', 'locationName'],
    warehouseId: ['warehouseId', 'stockWarehouseId'],
    warehouseName: ['warehouseName', 'stockWarehouseName'],
    items: ['items', 'lines', 'lineItems', 'invoiceItems', 'products', 'entries'],
    subtotal: ['subtotal', 'subTotal', 'netAmount', 'amountBeforeTax'],
    taxRate: ['taxRate', 'taxPercent', 'taxPercentage', 'vatRate'],
    taxAmount: ['taxAmount', 'tax', 'vatAmount', 'totalTax'],
    total: ['total', 'totalAmount', 'grandTotal', 'amountDue'],
    currency: ['currency', 'currencyCode'],
    notes: ['notes', 'note', 'memo', 'message'],
    stockApplied: ['stockApplied', 'stockDeducted', 'inventoryApplied'],
    stockAppliedAt: ['stockAppliedAt', 'stockDeductedAt'],
    stockRestoredAt: ['stockRestoredAt'],
    paidAt: ['paidAt', 'paidDate', 'paymentDate'],
    createdAt: ['createdAt', 'created'],
    updatedAt: ['updatedAt', 'updated']
  };

  /* ══════════════════════════════════════════════════════════════════
     Tool parameters
     ══════════════════════════════════════════════════════════════════ */

  tool.declareParams([
    {
      name: 'productsType', label: 'Products object type', type: 'text', default: PRODUCT_TYPE_DEFAULT, severity: 'optional',
      hint: 'CMS mainObjectType for products (default products-uniconbaseapps). Add it to allowedObjectTypes: { "mainObjectType": "products-uniconbaseapps", "role": "editor", "scope": "shared" } and set allowObjectCRUD to yes.'
    },
    {
      name: 'invoicesType', label: 'Invoices object type', type: 'text', default: INVOICE_TYPE_DEFAULT, severity: 'optional',
      hint: 'CMS mainObjectType for invoices (default invoices-uniconbaseapps). Add it to allowedObjectTypes: { "mainObjectType": "invoices-uniconbaseapps", "role": "editor", "scope": "shared" } and set allowObjectCRUD to yes.'
    },
    {
      name: 'productsScope', label: 'Products query scope', type: 'text', default: 'shared', severity: 'optional',
      hint: 'Scope passed with product queries (default shared; must match the allowedObjectTypes entry).'
    },
    {
      name: 'invoicesScope', label: 'Invoices query scope', type: 'text', default: 'shared', severity: 'optional',
      hint: 'Scope passed with invoice queries (default shared; must match the allowedObjectTypes entry).'
    },
    {
      name: 'defaultCurrency', label: 'Default currency', type: 'text', default: 'CAD', severity: 'optional',
      hint: 'Currency code used by default for prices, invoices and stock value (CAD, USD, EUR, GBP, AUD, TRY). Only used when this record has no saved settings yet.'
    },
    {
      name: 'defaultTaxRate', label: 'Default tax rate (%)', type: 'number', default: '0', severity: 'optional',
      hint: 'Default tax rate applied to new invoices. Only used when this record has no saved settings yet.'
    },
    {
      name: 'invoicePrefix', label: 'Invoice number prefix', type: 'text', default: 'INV', severity: 'optional',
      hint: 'Prefix for suggested invoice numbers, for example INV gives INV-0001. Only used when this record has no saved settings yet.'
    },
    {
      name: 'productFieldMap', label: 'Product field map (JSON)', type: 'text', default: '', severity: 'optional',
      hint: 'Optional JSON mapping canonical product fields to your CMS field ids, for example {"sku":"product_code","unitPrice":"price_ex_gst"}. Canonical keys: name, sku, category, description, unitPrice, costPrice, currency, active.'
    },
    {
      name: 'invoiceFieldMap', label: 'Invoice field map (JSON)', type: 'text', default: '', severity: 'optional',
      hint: 'Optional JSON mapping canonical invoice fields to your CMS field ids, for example {"invoiceNumber":"invoice_no","total":"grand_total"}. Canonical keys: invoiceNumber, status, date, dueDate, customerName, customerEmail, customerPhone, customerAddress, items, subtotal, taxRate, taxAmount, total, notes, stockApplied and related fields.'
    }
  ]);

  tool.declareOutput({
    type: 'object',
    description: 'Furniture store manager record value: settings, warehouse and shop definitions, inventory and stock movements. Products and invoices live in CMS objects.',
    properties: {
      version: { type: 'number' },
      settings: { type: 'object', description: 'Store details, currency, tax rate, invoice numbering and stock options' },
      warehouses: { type: 'array', description: 'Warehouse definitions' },
      shops: { type: 'array', description: 'Shop/location definitions' },
      inventory: { type: 'object', description: 'Stock quantity per product and warehouse' },
      stockMovements: { type: 'array', description: 'Recent stock movements (capped at 200)' },
      ui: { type: 'object', description: 'Last active tab' }
    }
  });

  /* ══════════════════════════════════════════════════════════════════
     Small helpers
     ══════════════════════════════════════════════════════════════════ */

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function escAttr(value) { return escapeHtml(value); }

  function el(id) { return document.getElementById(id); }

  function isPlainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }

  function hasOwn(object, key) {
    return !!object && Object.prototype.hasOwnProperty.call(object, key);
  }

  function str(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value.trim();
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    return '';
  }

  function toFiniteNumber(value, fallback) {
    if (typeof value === 'number' && isFinite(value)) return value;
    if (typeof value === 'string') {
      var cleaned = value.replace(/[^0-9.\-]/g, '');
      if (cleaned === '' || cleaned === '-' || cleaned === '.' || cleaned === '-.') return fallback;
      var parsed = parseFloat(cleaned);
      return isFinite(parsed) ? parsed : fallback;
    }
    return fallback;
  }

  function clampNumber(value, minimum, maximum) {
    var number = toFiniteNumber(value, NaN);
    if (!isFinite(number)) return minimum;
    if (number < minimum) return minimum;
    if (number > maximum) return maximum;
    return number;
  }

  function roundMoney(value) {
    var number = toFiniteNumber(value, 0);
    return Math.round((number + Number.EPSILON) * 100) / 100;
  }

  function roundQuantity(value) {
    var number = toFiniteNumber(value, 0);
    return Math.round((number + Number.EPSILON) * 100) / 100;
  }

  function formatPlainNumber(value) {
    var number = toFiniteNumber(value, 0);
    return String(Math.round(number * 100) / 100);
  }

  function uniqueId(prefix) {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function nowIso() { return new Date().toISOString(); }

  function todayIsoLocal() {
    var now = new Date();
    var month = String(now.getMonth() + 1).padStart(2, '0');
    var day = String(now.getDate()).padStart(2, '0');
    return now.getFullYear() + '-' + month + '-' + day;
  }

  function addDaysIso(isoDate, days) {
    var parts = str(isoDate).split('-');
    if (parts.length !== 3) return '';
    var date = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    if (isNaN(date.getTime())) return '';
    date.setDate(date.getDate() + days);
    var month = String(date.getMonth() + 1).padStart(2, '0');
    var day = String(date.getDate()).padStart(2, '0');
    return date.getFullYear() + '-' + month + '-' + day;
  }

  function formatDateLabel(isoDate) {
    var text = str(isoDate);
    if (!text) return '';
    var datePart = text.slice(0, 10);
    var parts = datePart.split('-');
    if (parts.length !== 3) return text;
    var year = parseInt(parts[0], 10);
    var month = parseInt(parts[1], 10);
    var day = parseInt(parts[2], 10);
    if (!year || !month || !day || month < 1 || month > 12) return text;
    return day + ' ' + MONTH_NAMES_SHORT[month - 1] + ' ' + year;
  }

  function formatDateTimeLabel(isoValue) {
    var text = str(isoValue);
    if (!text) return '';
    var date = new Date(text);
    if (isNaN(date.getTime())) return text;
    var hours = String(date.getHours()).padStart(2, '0');
    var minutes = String(date.getMinutes()).padStart(2, '0');
    return date.getDate() + ' ' + MONTH_NAMES_SHORT[date.getMonth()] + ' ' + date.getFullYear() + ', ' + hours + ':' + minutes;
  }

  function timeNowLabel() {
    var now = new Date();
    return String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
  }

  function currencySymbol(code) {
    var value = str(code).toUpperCase();
    if (value === 'EUR') return '€';
    if (value === 'GBP') return '£';
    if (value === 'TRY') return '₺';
    return '$';
  }

  function formatMoney(amount, currencyCode) {
    var number = toFiniteNumber(amount, 0);
    var negative = number < 0;
    number = Math.abs(number);
    var fixed = number.toFixed(2);
    var parts = fixed.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    var code = str(currencyCode) || (DB && DB.settings ? DB.settings.currency : 'CAD');
    return (negative ? '-' : '') + currencySymbol(code) + parts.join('.');
  }

  function formatUnits(value) {
    var number = roundQuantity(value);
    var text = String(number);
    return number === 1 ? '1 unit' : text + ' units';
  }

  function normalizeCurrency(value) {
    var code = str(value).toUpperCase();
    return CURRENCY_OPTIONS.indexOf(code) !== -1 ? code : 'CAD';
  }

  function truthyFlag(value) {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    var text = str(value).toLowerCase();
    if (!text) return false;
    return ['true', 'yes', '1', 'active', 'enabled', 'y', 'ok', 'published'].indexOf(text) !== -1;
  }

  function activeFlagFromValue(value) {
    if (value === undefined || value === null || value === '') return true;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    var text = str(value).toLowerCase();
    if (['false', 'no', '0', 'inactive', 'disabled', 'draft', 'archived'].indexOf(text) !== -1) return false;
    return true;
  }

  function copyPlainObject(value) {
    if (!isPlainObject(value)) return {};
    try { return JSON.parse(JSON.stringify(value)); } catch (error) { return {}; }
  }

  function extractObjectList(result) {
    if (!result) return [];
    if (Array.isArray(result)) return result;
    if (Array.isArray(result.objects)) return result.objects;
    if (Array.isArray(result.items)) return result.items;
    if (result.object) return [result.object];
    return [];
  }

  function isConflictError(error) {
    return /conflict|modified elsewhere|version/i.test(String(error || ''));
  }

  /* ══════════════════════════════════════════════════════════════════
     State
     ══════════════════════════════════════════════════════════════════ */

  var DB = null;
  var activeTab = 'overview';
  var currentUser = null;
  var isReadOnly = false;
  var identityUnavailable = false;
  var rolePollAttempt = 0;

  var products = [];
  var invoices = [];
  var productsLoaded = false;
  var invoicesLoaded = false;
  var productsLoading = false;
  var invoicesLoading = false;
  var productsLoadError = '';
  var invoicesLoadError = '';

  var productFieldMapValue = {};
  var invoiceFieldMapValue = {};

  var productFilter = { search: '', category: 'all', stock: 'all' };
  var invoiceFilter = { search: '', status: 'all' };
  var inventoryFilter = { warehouseId: 'all', search: '', lowOnly: false };

  var modalContext = null;
  var pendingInvoiceDraft = null;
  var toastTimer = null;
  var saveDebounceTimer = null;
  var lastStagedJson = '';
  var warnedRequestSave = false;
  var productsRefreshSequence = 0;
  var invoicesRefreshSequence = 0;

  /* ══════════════════════════════════════════════════════════════════
     Parameter helpers
     ══════════════════════════════════════════════════════════════════ */

  function readParamText(name, fallback) {
    try {
      var value = tool.param(name, fallback);
      if (value === undefined || value === null) return fallback;
      var text = String(value).trim();
      return text || fallback;
    } catch (error) {
      return fallback;
    }
  }

  function productsType() { return readParamText('productsType', PRODUCT_TYPE_DEFAULT); }
  function invoicesType() { return readParamText('invoicesType', INVOICE_TYPE_DEFAULT); }
  function productsScope() { return readParamText('productsScope', 'shared'); }
  function invoicesScope() { return readParamText('invoicesScope', 'shared'); }

  function parseFieldMap(text) {
    var map = {};
    var raw = str(text);
    if (!raw || raw.charAt(0) !== '{') return map;
    try {
      var parsed = JSON.parse(raw);
      if (isPlainObject(parsed)) {
        Object.keys(parsed).forEach(function (key) {
          var fieldId = str(parsed[key]);
          if (fieldId) map[key] = fieldId;
        });
      }
    } catch (error) { /* invalid JSON is ignored and reported once at boot */ }
    return map;
  }

  function initParamCaches() {
    productFieldMapValue = parseFieldMap(readParamText('productFieldMap', ''));
    invoiceFieldMapValue = parseFieldMap(readParamText('invoiceFieldMap', ''));
  }

  function reportMissingMandatoryParams() {
    /* Every parameter has a working default, so nothing blocks the tool.
       The call is still kept so the CMS can show the missing-param banner
       whenever a mandatory parameter is added later. */
    var missing = [];
    if (missing.length) {
      tool.reportMissingParams(missing, 'Furniture Store Manager needs configuration before it can run.');
    }
  }

  /* ══════════════════════════════════════════════════════════════════
     CMS object bag resolution (tolerant field lookup)
     ══════════════════════════════════════════════════════════════════ */

  function normalizeFieldToken(token) {
    return String(token || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function buildNormalizedKeyMap(bag) {
    var map = {};
    var keys = Object.keys(bag);
    for (var i = 0; i < keys.length; i++) {
      var token = normalizeFieldToken(keys[i]);
      if (token && !hasOwn(map, token)) map[token] = keys[i];
    }
    return map;
  }

  function findExistingFieldKey(bag, canonical, aliases, fieldMap) {
    if (!isPlainObject(bag)) return '';
    if (fieldMap && fieldMap[canonical] && hasOwn(bag, fieldMap[canonical])) return fieldMap[canonical];
    if (hasOwn(bag, canonical)) return canonical;
    var list = aliases || [];
    for (var i = 0; i < list.length; i++) {
      if (hasOwn(bag, list[i])) return list[i];
    }
    var normalizedMap = buildNormalizedKeyMap(bag);
    var candidates = [canonical].concat(list);
    for (var j = 0; j < candidates.length; j++) {
      var token = normalizeFieldToken(candidates[j]);
      if (token && hasOwn(normalizedMap, token)) return normalizedMap[token];
    }
    return '';
  }

  function readFieldValue(bag, canonical, aliases, fieldMap) {
    if (!isPlainObject(bag)) return undefined;
    var key = findExistingFieldKey(bag, canonical, aliases, fieldMap);
    return key ? bag[key] : undefined;
  }

  function writeFieldValue(bag, canonical, value, aliases, fieldMap) {
    var mappedKey = fieldMap && fieldMap[canonical] ? fieldMap[canonical] : '';
    var key = mappedKey || findExistingFieldKey(bag, canonical, aliases, fieldMap) || canonical;
    bag[key] = value;
  }

  function parseMaybeJsonObject(value) {
    if (typeof value === 'string') {
      var trimmed = value.replace(/^\s+|\s+$/g, '');
      if (trimmed.charAt(0) === '{') {
        try {
          var parsed = JSON.parse(trimmed);
          return isPlainObject(parsed) ? parsed : null;
        } catch (error) { return null; }
      }
      return null;
    }
    return isPlainObject(value) ? value : null;
  }

  function recordContainers(object) {
    var containers = [];
    if (!isPlainObject(object)) return containers;
    if (isPlainObject(object.productData) && isPlainObject(object.productData.data_categoriesBased)) containers.push(object.productData.data_categoriesBased);
    if (isPlainObject(object.objectData) && isPlainObject(object.objectData.data_categoriesBased)) containers.push(object.objectData.data_categoriesBased);
    if (isPlainObject(object.data_categoriesBased)) containers.push(object.data_categoriesBased);
    if (isPlainObject(object.productData)) containers.push(object.productData);
    if (isPlainObject(object.objectData)) containers.push(object.objectData);
    return containers;
  }

  function countMarkersInBag(bag, aliases, fieldMap) {
    var count = 0;
    var canonicals = Object.keys(aliases);
    for (var i = 0; i < canonicals.length; i++) {
      if (findExistingFieldKey(bag, canonicals[i], aliases[canonicals[i]], fieldMap)) count++;
    }
    return count;
  }

  function resolveFieldBag(object, aliases, fieldMap) {
    var containers = recordContainers(object);
    var best = null;
    function consider(bag, bagKey, bagAsString) {
      if (!isPlainObject(bag)) return;
      var markers = countMarkersInBag(bag, aliases, fieldMap);
      if (markers < 2) return;
      if (!best || markers > best.markers) {
        best = { bag: bag, bagKey: bagKey || '', bagAsString: !!bagAsString, markers: markers };
      }
    }
    for (var i = 0; i < containers.length; i++) {
      var container = containers[i];
      consider(container, '', false);
      var keys = Object.keys(container);
      for (var j = 0; j < keys.length; j++) {
        var raw = container[keys[j]];
        var parsed = parseMaybeJsonObject(raw);
        if (parsed) consider(parsed, keys[j], typeof raw === 'string');
      }
    }
    if (best) return best;
    if (isPlainObject(object) && isPlainObject(object.productData) && isPlainObject(object.productData.data_categoriesBased)) {
      return { bag: object.productData.data_categoriesBased, bagKey: '', bagAsString: false, markers: 0 };
    }
    return { bag: {}, bagKey: '', bagAsString: false, markers: 0 };
  }

  function wrapBagPayload(bagInfo, bag) {
    if (bagInfo && bagInfo.bagKey) {
      var payload = {};
      payload[bagInfo.bagKey] = bagInfo.bagAsString ? JSON.stringify(bag) : bag;
      return payload;
    }
    return bag;
  }

  /* ══════════════════════════════════════════════════════════════════
     Database normalization
     ══════════════════════════════════════════════════════════════════ */

  function defaultSettingsFromParams() {
    return {
      currency: normalizeCurrency(readParamText('defaultCurrency', 'CAD')),
      taxRate: clampNumber(toFiniteNumber(readParamText('defaultTaxRate', '0'), 0), 0, 100),
      invoicePrefix: (readParamText('invoicePrefix', 'INV') || 'INV').toUpperCase().slice(0, 12),
      nextInvoiceNumber: 1,
      storeName: '',
      storeAddress: '',
      storePhone: '',
      storeEmail: '',
      storeTaxId: '',
      invoiceFooterNote: '',
      allowNegativeStock: false
    };
  }

  function normalizeDefinitionList(list, kind) {
    var result = [];
    var seenIds = {};
    var source = Array.isArray(list) ? list : [];
    for (var i = 0; i < source.length; i++) {
      var raw = source[i];
      if (!isPlainObject(raw)) continue;
      var name = str(raw.name).slice(0, 120);
      if (!name) continue;
      var id = str(raw.id);
      if (!id || seenIds[id]) id = uniqueId(kind === 'shop' ? 'shop' : 'wh');
      seenIds[id] = true;
      var entry = {
        id: id,
        name: name,
        code: str(raw.code).slice(0, 30),
        address: str(raw.address).slice(0, 300),
        note: str(raw.note).slice(0, 300),
        isDefault: raw.isDefault === true,
        active: raw.active === undefined ? true : raw.active !== false
      };
      if (kind === 'shop') entry.phone = str(raw.phone).slice(0, 60);
      result.push(entry);
    }
    var defaultCount = 0;
    for (var j = 0; j < result.length; j++) {
      if (result[j].isDefault) defaultCount++;
    }
    if (defaultCount > 1) {
      var keptDefault = false;
      for (var k = 0; k < result.length; k++) {
        if (result[k].isDefault) {
          if (keptDefault) result[k].isDefault = false;
          keptDefault = true;
        }
      }
    } else if (defaultCount === 0 && result.length) {
      result[0].isDefault = true;
    }
    return result;
  }

  function defaultWarehouseDefinition() {
    return { id: 'wh_main', name: 'Main warehouse', code: 'MAIN', address: '', note: '', isDefault: true, active: true };
  }

  function defaultShopDefinition() {
    return { id: 'shop_main', name: 'Main shop', code: 'SHOP', address: '', phone: '', note: '', isDefault: true, active: true };
  }

  function normalizeInventoryMap(incoming) {
    var result = {};
    if (!isPlainObject(incoming)) return result;
    var keys = Object.keys(incoming);
    for (var i = 0; i < keys.length; i++) {
      var raw = incoming[keys[i]];
      if (!isPlainObject(raw)) continue;
      var productId = str(raw.productId);
      var warehouseId = str(raw.warehouseId);
      if (!productId || !warehouseId) continue;
      var key = inventoryKeyFor(productId, warehouseId);
      result[key] = {
        productId: productId,
        warehouseId: warehouseId,
        quantity: roundQuantity(toFiniteNumber(raw.quantity, 0)),
        reorderLevel: Math.max(0, roundQuantity(toFiniteNumber(raw.reorderLevel, 0))),
        updatedAt: str(raw.updatedAt)
      };
    }
    return result;
  }

  function normalizeMovementList(incoming) {
    var result = [];
    var source = Array.isArray(incoming) ? incoming : [];
    for (var i = 0; i < source.length && result.length < STOCK_MOVEMENT_LIMIT; i++) {
      var raw = source[i];
      if (!isPlainObject(raw)) continue;
      result.push({
        id: str(raw.id) || uniqueId('mv'),
        at: str(raw.at),
        productId: str(raw.productId),
        productName: str(raw.productName) || 'Product',
        sku: str(raw.sku),
        warehouseId: str(raw.warehouseId),
        warehouseName: str(raw.warehouseName),
        delta: toFiniteNumber(raw.delta, 0),
        quantityBefore: toFiniteNumber(raw.quantityBefore, 0),
        quantityAfter: toFiniteNumber(raw.quantityAfter, 0),
        reason: str(raw.reason),
        kind: str(raw.kind),
        invoiceId: str(raw.invoiceId),
        invoiceNumber: str(raw.invoiceNumber),
        userId: str(raw.userId),
        userName: str(raw.userName)
      });
    }
    return result;
  }

  function normalizeDatabase(value) {
    var isFirstRun = value === null || value === undefined || value === '';
    var incoming = isPlainObject(value) ? value : {};
    var defaults = defaultSettingsFromParams();
    var incomingSettings = isPlainObject(incoming.settings) ? incoming.settings : {};
    var settings = {
      currency: normalizeCurrency(incomingSettings.currency || defaults.currency),
      taxRate: clampNumber(toFiniteNumber(incomingSettings.taxRate, defaults.taxRate), 0, 100),
      invoicePrefix: (str(incomingSettings.invoicePrefix) || defaults.invoicePrefix).toUpperCase().slice(0, 12) || 'INV',
      nextInvoiceNumber: Math.max(1, Math.floor(toFiniteNumber(incomingSettings.nextInvoiceNumber, 1)) || 1),
      storeName: str(incomingSettings.storeName).slice(0, 120),
      storeAddress: str(incomingSettings.storeAddress).slice(0, 400),
      storePhone: str(incomingSettings.storePhone).slice(0, 60),
      storeEmail: str(incomingSettings.storeEmail).slice(0, 160),
      storeTaxId: str(incomingSettings.storeTaxId).slice(0, 80),
      invoiceFooterNote: str(incomingSettings.invoiceFooterNote).slice(0, 400),
      allowNegativeStock: incomingSettings.allowNegativeStock === true
    };
    var warehouses = normalizeDefinitionList(incoming.warehouses, 'warehouse');
    var shops = normalizeDefinitionList(incoming.shops, 'shop');
    if (isFirstRun) {
      if (!warehouses.length) warehouses = [defaultWarehouseDefinition()];
      if (!shops.length) shops = [defaultShopDefinition()];
    }
    var incomingUi = isPlainObject(incoming.ui) ? incoming.ui : {};
    return {
      version: 1,
      settings: settings,
      warehouses: warehouses,
      shops: shops,
      inventory: normalizeInventoryMap(incoming.inventory),
      stockMovements: normalizeMovementList(incoming.stockMovements),
      ui: {
        activeTab: TABS.indexOf(incomingUi.activeTab) !== -1 ? incomingUi.activeTab : 'overview'
      }
    };
  }

  /* ══════════════════════════════════════════════════════════════════
     Inventory & definition helpers
     ══════════════════════════════════════════════════════════════════ */

  function inventoryKeyFor(productId, warehouseId) {
    return String(productId || '') + '::' + String(warehouseId || '');
  }

  function getInventoryEntry(productId, warehouseId) {
    if (!DB || !productId || !warehouseId) return null;
    return DB.inventory[inventoryKeyFor(productId, warehouseId)] || null;
  }

  function getStockQuantity(productId, warehouseId) {
    var entry = getInventoryEntry(productId, warehouseId);
    return entry ? roundQuantity(toFiniteNumber(entry.quantity, 0)) : 0;
  }

  function getReorderLevel(productId, warehouseId) {
    var entry = getInventoryEntry(productId, warehouseId);
    return entry ? Math.max(0, toFiniteNumber(entry.reorderLevel, 0)) : 0;
  }

  function setInventoryEntry(productId, warehouseId, quantity, reorderLevel, previousEntry) {
    var key = inventoryKeyFor(productId, warehouseId);
    var entry = previousEntry || getInventoryEntry(productId, warehouseId) || {
      productId: productId,
      warehouseId: warehouseId,
      quantity: 0,
      reorderLevel: 0,
      updatedAt: ''
    };
    entry.productId = productId;
    entry.warehouseId = warehouseId;
    entry.quantity = roundQuantity(quantity);
    entry.reorderLevel = Math.max(0, roundQuantity(reorderLevel));
    entry.updatedAt = nowIso();
    DB.inventory[key] = entry;
    return entry;
  }

  function stockStatus(quantity, reorderLevel) {
    var qty = roundQuantity(quantity);
    if (qty <= 0) return 'out';
    if (reorderLevel > 0 && qty <= reorderLevel) return 'low';
    return 'ok';
  }

  function stockStatusLabel(status) {
    if (status === 'out') return 'Out of stock';
    if (status === 'low') return 'Low stock';
    return 'In stock';
  }

  function stockStatusChipHtml(status) {
    var cssClass = status === 'out' ? 'fsm-chip-danger' : (status === 'low' ? 'fsm-chip-warn' : 'fsm-chip-ok');
    return '<span class="fsm-chip ' + cssClass + '">' + stockStatusLabel(status) + '</span>';
  }

  function warehouseById(id) {
    var wanted = str(id);
    if (!wanted || !DB) return null;
    for (var i = 0; i < DB.warehouses.length; i++) {
      if (DB.warehouses[i].id === wanted) return DB.warehouses[i];
    }
    return null;
  }

  function shopById(id) {
    var wanted = str(id);
    if (!wanted || !DB) return null;
    for (var i = 0; i < DB.shops.length; i++) {
      if (DB.shops[i].id === wanted) return DB.shops[i];
    }
    return null;
  }

  function labelForWarehouse(warehouseId, fallbackName) {
    var warehouse = warehouseById(warehouseId);
    if (warehouse) return warehouse.name;
    return str(fallbackName) || 'Warehouse';
  }

  function labelForShop(shopId, fallbackName) {
    var shop = shopById(shopId);
    if (shop) return shop.name;
    return str(fallbackName) || '';
  }

  function defaultWarehouseId() {
    if (!DB || !DB.warehouses.length) return '';
    for (var i = 0; i < DB.warehouses.length; i++) {
      if (DB.warehouses[i].isDefault) return DB.warehouses[i].id;
    }
    return DB.warehouses[0].id;
  }

  function defaultShopId() {
    if (!DB || !DB.shops.length) return '';
    for (var i = 0; i < DB.shops.length; i++) {
      if (DB.shops[i].isDefault) return DB.shops[i].id;
    }
    return DB.shops[0].id;
  }

  function findProductById(productId) {
    var wanted = str(productId);
    if (!wanted) return null;
    for (var i = 0; i < products.length; i++) {
      if (products[i].id === wanted) return products[i];
    }
    return null;
  }

  function findInvoiceById(invoiceId) {
    var wanted = str(invoiceId);
    if (!wanted) return null;
    for (var i = 0; i < invoices.length; i++) {
      if (invoices[i].id === wanted) return invoices[i];
    }
    return null;
  }

  /* ══════════════════════════════════════════════════════════════════
     Identity & permissions
     ══════════════════════════════════════════════════════════════════ */

  function hasUserApi() { return typeof tool.getUser === 'function'; }

  function getUserSafe() {
    try { return hasUserApi() ? tool.getUser() : null; } catch (error) { return null; }
  }

  function effectiveRoles() {
    if (!currentUser) return [];
    if (Array.isArray(currentUser.roles) && currentUser.roles.length) return currentUser.roles;
    var roles = [];
    var access = currentUser.effectiveAccess;
    if (access) {
      if (access.isManager) roles.push('admin');
      if (access.isEditor) roles.push('editor');
      if (access.isViewer) roles.push('viewer');
    }
    return roles;
  }

  function hasAnyRole(roleList) {
    var roles = effectiveRoles();
    for (var i = 0; i < roleList.length; i++) {
      if (roles.indexOf(roleList[i]) !== -1) return true;
    }
    return false;
  }

  function canWrite() {
    if (isReadOnly) return false;
    if (identityUnavailable) return true;
    return hasAnyRole(WRITE_ROLES);
  }

  function canAdmin() {
    if (isReadOnly) return false;
    if (identityUnavailable) return true;
    if (hasAnyRole(ADMIN_ROLES)) return true;
    return !!(currentUser && currentUser.effectiveAccess && currentUser.effectiveAccess.isManager);
  }

  function startIdentityPolling(attemptIndex) {
    if (attemptIndex >= ROLE_POLL_DELAYS.length) {
      if (!hasUserApi() || !currentUser) identityUnavailable = true;
      renderIdentityState();
      return;
    }
    setTimeout(function () {
      currentUser = getUserSafe();
      if (currentUser && effectiveRoles().length) {
        identityUnavailable = false;
        renderAll();
        return;
      }
      startIdentityPolling(attemptIndex + 1);
    }, ROLE_POLL_DELAYS[attemptIndex]);
  }

  function renderIdentityState() {
    var root = el('fsm-app');
    if (!root) return;
    root.classList.toggle('fsm-ro', !canWrite());
    var banner = el('fsm-readonly-banner');
    if (banner) {
      banner.hidden = !(isReadOnly && !identityUnavailable);
    }
  }

  /* ══════════════════════════════════════════════════════════════════
     Persistence & save state
     ══════════════════════════════════════════════════════════════════ */

  function updateSaveChip(state, label) {
    var chip = el('fsm-save-chip');
    if (!chip) return;
    chip.classList.remove('is-dirty', 'is-staged', 'is-saved');
    chip.textContent = label;
    if (state === 'dirty') chip.classList.add('is-dirty');
    if (state === 'staged') chip.classList.add('is-staged');
    if (state === 'saved') chip.classList.add('is-saved');
  }

  function stageValue() {
    if (!DB) return;
    DB.ui.activeTab = activeTab;
    var snapshot = JSON.stringify(DB);
    lastStagedJson = snapshot;
    try {
      tool.setValue(JSON.parse(snapshot));
    } catch (error) { /* staging failed - the next save retries */ }
  }

  function requestParentSave() {
    if (typeof tool.requestSave !== 'function') return;
    try {
      tool.requestSave(function (error, ok) {
        if (error || !ok) {
          updateSaveChip('staged', 'Staged - save the record');
          if (!warnedRequestSave) {
            warnedRequestSave = true;
            showToast('Changes are staged in this record. Enable allowRequestSave on the field, or click Save on the CMS record.', 'warn');
          }
          return;
        }
        updateSaveChip('saved', 'Saved ' + timeNowLabel());
      });
    } catch (error) {
      updateSaveChip('staged', 'Staged - save the record');
    }
  }

  function persistNow() {
    if (!DB) return;
    stageValue();
    updateSaveChip('saved', 'Saved ' + timeNowLabel());
    requestParentSave();
  }

  function schedulePersist() {
    if (!DB) return;
    updateSaveChip('dirty', 'Saving...');
    if (saveDebounceTimer) clearTimeout(saveDebounceTimer);
    saveDebounceTimer = setTimeout(function () {
      saveDebounceTimer = null;
      persistNow();
    }, 380);
  }

  /* ══════════════════════════════════════════════════════════════════
     Toast, modal and confirmation helpers
     ══════════════════════════════════════════════════════════════════ */

  function showToast(message, kind) {
    var toast = el('fsm-toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.remove('is-warn', 'is-error', 'is-success');
    if (kind === 'warn') toast.classList.add('is-warn');
    if (kind === 'error') toast.classList.add('is-error');
    if (kind === 'success') toast.classList.add('is-success');
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 3200);
  }

  function notify(message, kind) {
    var severity = kind || 'info';
    try { if (typeof tool.notify === 'function') tool.notify(message, severity); } catch (error) { /* host may not expose notify */ }
    showToast(message, severity);
  }

  function openModal(title, bodyHtml, footHtml, context) {
    modalContext = context || {};
    var titleElement = el('fsm-modal-title');
    var bodyElement = el('fsm-modal-body');
    var footElement = el('fsm-modal-foot');
    var modalElement = el('fsm-modal');
    var overlay = el('fsm-modal-overlay');
    if (titleElement) titleElement.textContent = title || '';
    if (bodyElement) bodyElement.innerHTML = bodyHtml || '';
    if (footElement) footElement.innerHTML = footHtml || '';
    if (modalElement) modalElement.classList.toggle('fsm-modal-wide', !!(modalContext && modalContext.wide));
    if (overlay) overlay.hidden = false;
    var firstInput = bodyElement && bodyElement.querySelector ? bodyElement.querySelector('input, select, textarea') : null;
    if (firstInput && firstInput.focus) {
      try { firstInput.focus(); } catch (error) { /* focus is optional */ }
    }
  }

  function closeModal() {
    var overlay = el('fsm-modal-overlay');
    if (overlay) overlay.hidden = true;
    var bodyElement = el('fsm-modal-body');
    var footElement = el('fsm-modal-foot');
    if (bodyElement) bodyElement.innerHTML = '';
    if (footElement) footElement.innerHTML = '';
    modalContext = null;
    pendingInvoiceDraft = null;
  }

  function modalErrorHtml() {
    return '<div class="fsm-modal-error" id="fsm-modal-error" hidden></div>';
  }

  function setModalError(message) {
    var box = el('fsm-modal-error');
    if (!box) return;
    if (!message) { box.hidden = true; box.textContent = ''; return; }
    box.textContent = message;
    box.hidden = false;
    if (box.scrollIntoView) { try { box.scrollIntoView({ block: 'nearest' }); } catch (error) { /* optional */ } }
  }

  function setModalBusy(busy) {
    if (!modalContext) return;
    modalContext.busy = !!busy;
    var footElement = el('fsm-modal-foot');
    if (!footElement) return;
    var buttons = footElement.querySelectorAll('button');
    for (var i = 0; i < buttons.length; i++) buttons[i].disabled = !!busy;
  }

  function openConfirmModal(options) {
    var title = options.title || 'Confirm';
    var confirmLabel = options.confirmLabel || 'Confirm';
    var confirmClass = options.tone === 'danger' ? 'fsm-btn fsm-btn-danger' : 'fsm-btn fsm-btn-primary';
    var bodyHtml = '<div class="fsm-confirm-text">' + (options.messageHtml || '') + '</div>' + modalErrorHtml();
    var footHtml =
      '<button type="button" class="fsm-btn fsm-btn-ghost" data-act="confirm-cancel">Cancel</button>' +
      '<button type="button" class="' + confirmClass + '" data-act="confirm-ok">' + escapeHtml(confirmLabel) + '</button>';
    openModal(title, bodyHtml, footHtml, { type: 'confirm', onConfirm: options.onConfirm });
  }

  function openMessageModal(title, messageHtml) {
    openModal(title, messageHtml + modalErrorHtml(), '<button type="button" class="fsm-btn fsm-btn-primary" data-act="modal-close">Close</button>', { type: 'message' });
  }

  /* ══════════════════════════════════════════════════════════════════
     Product & invoice normalization
     ══════════════════════════════════════════════════════════════════ */

  function normalizeProductObject(object) {
    if (!isPlainObject(object)) return null;
    var fieldMap = productFieldMapValue;
    var bagInfo = resolveFieldBag(object, PRODUCT_FIELD_ALIASES, fieldMap);
    var bag = bagInfo.bag;
    function read(canonical) { return readFieldValue(bag, canonical, PRODUCT_FIELD_ALIASES[canonical], fieldMap); }
    var objectName = str(object.name);
    var name = str(read('name')) || objectName || 'Untitled product';
    var activeValue = read('active');
    var product = {
      id: str(object.id || object._id || object.objectId),
      objectName: objectName,
      bag: bag,
      bagKey: bagInfo.bagKey,
      bagAsString: bagInfo.bagAsString,
      name: name,
      sku: str(read('sku')),
      category: str(read('category')),
      description: str(read('description')),
      unitPrice: roundMoney(toFiniteNumber(read('unitPrice'), 0)),
      costPrice: roundMoney(toFiniteNumber(read('costPrice'), 0)),
      currency: normalizeCurrency(str(read('currency')) || (DB ? DB.settings.currency : 'CAD')),
      active: activeFlagFromValue(activeValue)
    };
    product.searchText = (product.name + ' ' + product.sku + ' ' + product.category + ' ' + product.description).toLowerCase();
    return product;
  }

  function readLooseValue(source, names) {
    if (!isPlainObject(source)) return undefined;
    for (var i = 0; i < names.length; i++) {
      if (hasOwn(source, names[i]) && source[names[i]] !== undefined && source[names[i]] !== null && source[names[i]] !== '') return source[names[i]];
    }
    var normalizedMap = buildNormalizedKeyMap(source);
    for (var j = 0; j < names.length; j++) {
      var token = normalizeFieldToken(names[j]);
      if (token && hasOwn(normalizedMap, token)) {
        var value = source[normalizedMap[token]];
        if (value !== undefined && value !== null && value !== '') return value;
      }
    }
    return undefined;
  }

  function normalizeInvoiceItems(rawItems, invoiceWarehouseId, invoiceWarehouseName) {
    var list = rawItems;
    if (typeof list === 'string') {
      try { list = JSON.parse(list); } catch (error) { list = null; }
    }
    if (!Array.isArray(list)) list = [];
    var result = [];
    for (var i = 0; i < list.length; i++) {
      var raw = list[i];
      if (!isPlainObject(raw)) continue;
      var productObject = isPlainObject(raw.product) ? raw.product : null;
      var productId = str(readLooseValue(raw, ['productId', 'product_id', 'itemId', 'id'])) || '';
      if (!productId && productObject) productId = str(productObject.id || productObject._id || '');
      var productName = str(readLooseValue(raw, ['productName', 'product_name', 'name', 'title', 'description'])) ||
        (productObject ? str(productObject.name || productObject.title) : '') || 'Product';
      var sku = str(readLooseValue(raw, ['sku', 'productSku', 'code']));
      var quantity = toFiniteNumber(readLooseValue(raw, ['quantity', 'qty', 'count']), 0);
      var unitPrice = toFiniteNumber(readLooseValue(raw, ['unitPrice', 'unit_price', 'price', 'rate']), 0);
      var lineTotal = toFiniteNumber(readLooseValue(raw, ['lineTotal', 'line_total', 'total', 'amount']), NaN);
      if (!isFinite(lineTotal)) lineTotal = roundMoney(quantity * unitPrice);
      var itemWarehouseId = str(readLooseValue(raw, ['warehouseId', 'warehouse_id'])) || str(invoiceWarehouseId) || '';
      var itemWarehouseName = str(readLooseValue(raw, ['warehouseName'])) || (itemWarehouseId === str(invoiceWarehouseId) ? str(invoiceWarehouseName) : '');
      result.push({
        productId: productId,
        productName: productName,
        sku: sku,
        warehouseId: itemWarehouseId,
        warehouseName: itemWarehouseName,
        quantity: roundQuantity(quantity),
        unitPrice: roundMoney(unitPrice),
        lineTotal: roundMoney(lineTotal)
      });
    }
    return result;
  }

  function normalizeInvoiceStatus(rawStatus, stockApplied) {
    var status = str(rawStatus).toLowerCase();
    if (!status) return stockApplied ? 'issued' : 'draft';
    if (['draft', 'pending', 'new'].indexOf(status) !== -1) return 'draft';
    if (['issued', 'sent', 'open', 'unpaid', 'confirmed', 'finalized'].indexOf(status) !== -1) return 'issued';
    if (['paid', 'settled', 'completed'].indexOf(status) !== -1) return 'paid';
    if (['void', 'voided', 'cancelled', 'canceled', 'deleted'].indexOf(status) !== -1) return 'void';
    return 'draft';
  }

  function computeInvoiceTotalsFromLines(lines, taxRate) {
    var subtotal = 0;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      var lineTotal = toFiniteNumber(line.lineTotal, NaN);
      if (!isFinite(lineTotal)) lineTotal = roundMoney(toFiniteNumber(line.quantity, 0) * toFiniteNumber(line.unitPrice, 0));
      subtotal += lineTotal;
    }
    subtotal = roundMoney(subtotal);
    var rate = clampNumber(toFiniteNumber(taxRate, 0), 0, 100);
    var taxAmount = roundMoney(subtotal * rate / 100);
    return { subtotal: subtotal, taxRate: rate, taxAmount: taxAmount, total: roundMoney(subtotal + taxAmount) };
  }

  function normalizeInvoiceObject(object) {
    if (!isPlainObject(object)) return null;
    var fieldMap = invoiceFieldMapValue;
    var bagInfo = resolveFieldBag(object, INVOICE_FIELD_ALIASES, fieldMap);
    var bag = bagInfo.bag;
    function read(canonical) { return readFieldValue(bag, canonical, INVOICE_FIELD_ALIASES[canonical], fieldMap); }
    var invoiceNumber = str(read('invoiceNumber')) || str(object.name);
    var stockApplied = truthyFlag(read('stockApplied'));
    var status = normalizeInvoiceStatus(read('status'), stockApplied);
    var warehouseId = str(read('warehouseId'));
    var warehouseName = str(read('warehouseName'));
    var items = normalizeInvoiceItems(read('items'), warehouseId, warehouseName);
    var taxRateValue = toFiniteNumber(read('taxRate'), NaN);
    var taxRate = isFinite(taxRateValue) ? clampNumber(taxRateValue, 0, 100) : 0;
    var computed = computeInvoiceTotalsFromLines(items, taxRate);
    var subtotalValue = toFiniteNumber(read('subtotal'), NaN);
    var taxAmountValue = toFiniteNumber(read('taxAmount'), NaN);
    var totalValue = toFiniteNumber(read('total'), NaN);
    var subtotal = isFinite(subtotalValue) ? roundMoney(subtotalValue) : computed.subtotal;
    var taxAmount = isFinite(taxAmountValue) ? roundMoney(taxAmountValue) : roundMoney(subtotal * taxRate / 100);
    var total = isFinite(totalValue) ? roundMoney(totalValue) : roundMoney(subtotal + taxAmount);
    var invoice = {
      id: str(object.id || object._id || object.objectId),
      objectName: str(object.name),
      bag: bag,
      bagKey: bagInfo.bagKey,
      bagAsString: bagInfo.bagAsString,
      invoiceNumber: invoiceNumber,
      status: status,
      date: str(read('date')),
      dueDate: str(read('dueDate')),
      customerName: str(read('customerName')),
      customerEmail: str(read('customerEmail')),
      customerPhone: str(read('customerPhone')),
      customerAddress: str(read('customerAddress')),
      shopId: str(read('shopId')),
      shopName: str(read('shopName')),
      warehouseId: warehouseId,
      warehouseName: warehouseName,
      items: items,
      subtotal: subtotal,
      taxRate: taxRate,
      taxAmount: taxAmount,
      total: total,
      currency: normalizeCurrency(str(read('currency')) || (DB ? DB.settings.currency : 'CAD')),
      notes: str(read('notes')),
      stockApplied: stockApplied,
      stockAppliedAt: str(read('stockAppliedAt')),
      stockRestoredAt: str(read('stockRestoredAt')),
      paidAt: str(read('paidAt')),
      createdAt: str(read('createdAt')) || str(object.created),
      updatedAt: str(read('updatedAt')) || str(object.updated)
    };
    invoice.searchText = buildInvoiceSearchText(invoice);
    return invoice;
  }

  function buildInvoiceSearchText(invoice) {
    var parts = [invoice.invoiceNumber, invoice.customerName, invoice.customerEmail, invoice.shopName, invoice.warehouseName, invoice.notes];
    for (var i = 0; i < invoice.items.length; i++) {
      parts.push(invoice.items[i].productName);
      parts.push(invoice.items[i].sku);
    }
    return parts.join(' ').toLowerCase();
  }

  /* ══════════════════════════════════════════════════════════════════
     CMS data loading
     ══════════════════════════════════════════════════════════════════ */

  function hasObjectCrud() {
    return typeof tool.requestObjects === 'function';
  }

  function loadProducts(callback) {
    var sequence = ++productsRefreshSequence;
    if (!hasObjectCrud()) {
      products = [];
      productsLoaded = true;
      productsLoading = false;
      productsLoadError = 'The CMS did not provide requestObjects, so CMS product objects cannot be read.';
      if (callback) callback();
      return;
    }
    productsLoading = true;
    productsLoadError = '';
    if (callback && productsLoaded) renderProductsArea();
    tool.requestObjects('query', { mainObjectType: productsType(), scope: productsScope() }, function (error, result) {
      if (sequence !== productsRefreshSequence) return;
      productsLoading = false;
      productsLoaded = true;
      if (error) {
        productsLoadError = str(error) || 'Unknown error';
        if (callback) callback();
        return;
      }
      var objects = extractObjectList(result);
      var normalized = [];
      for (var i = 0; i < objects.length; i++) {
        var product = normalizeProductObject(objects[i]);
        if (product && product.id) normalized.push(product);
      }
      normalized.sort(function (a, b) { return a.name.localeCompare(b.name); });
      products = normalized;
      if (callback) callback();
    });
  }

  function loadInvoices(callback) {
    var sequence = ++invoicesRefreshSequence;
    if (!hasObjectCrud()) {
      invoices = [];
      invoicesLoaded = true;
      invoicesLoading = false;
      invoicesLoadError = 'The CMS did not provide requestObjects, so CMS invoice objects cannot be read.';
      if (callback) callback();
      return;
    }
    invoicesLoading = true;
    invoicesLoadError = '';
    tool.requestObjects('query', { mainObjectType: invoicesType(), scope: invoicesScope() }, function (error, result) {
      if (sequence !== invoicesRefreshSequence) return;
      invoicesLoading = false;
      invoicesLoaded = true;
      if (error) {
        invoicesLoadError = str(error) || 'Unknown error';
        if (callback) callback();
        return;
      }
      var objects = extractObjectList(result);
      var normalized = [];
      for (var i = 0; i < objects.length; i++) {
        var invoice = normalizeInvoiceObject(objects[i]);
        if (invoice && invoice.id) normalized.push(invoice);
      }
      normalized.sort(compareInvoicesNewestFirst);
      invoices = normalized;
      syncNextInvoiceNumberFromInvoices();
      if (callback) callback();
    });
  }

  function reloadAllCmsData(callback) {
    var pending = 2;
    function done() {
      pending--;
      if (pending === 0 && callback) callback();
    }
    loadProducts(function () { done(); });
    loadInvoices(function () { done(); });
  }

  function compareInvoicesNewestFirst(invoiceA, invoiceB) {
    var keyA = (invoiceA.date || '') + '|' + (invoiceA.createdAt || '') + '|' + (invoiceA.invoiceNumber || '');
    var keyB = (invoiceB.date || '') + '|' + (invoiceB.createdAt || '') + '|' + (invoiceB.invoiceNumber || '');
    if (keyA === keyB) return 0;
    return keyA < keyB ? 1 : -1;
  }

  function syncNextInvoiceNumberFromInvoices() {
    if (!DB) return;
    var highestSeen = 0;
    for (var i = 0; i < invoices.length; i++) {
      var match = /(\d+)\s*$/.exec(invoices[i].invoiceNumber || '');
      if (match) {
        var value = parseInt(match[1], 10);
        if (value > highestSeen) highestSeen = value;
      }
    }
    if (highestSeen >= DB.settings.nextInvoiceNumber) {
      DB.settings.nextInvoiceNumber = highestSeen + 1;
      stageValue();
    }
  }

  /* ══════════════════════════════════════════════════════════════════
     Product editor and CMS writes
     ══════════════════════════════════════════════════════════════════ */

  function productCategories() {
    var seen = {};
    var list = [];
    for (var i = 0; i < products.length; i++) {
      var category = products[i].category;
      if (category && !seen[category.toLowerCase()]) {
        seen[category.toLowerCase()] = true;
        list.push(category);
      }
    }
    list.sort(function (a, b) { return a.localeCompare(b); });
    return list;
  }

  function openProductModal(productId) {
    if (!canWrite()) return;
    var product = productId ? findProductById(productId) : null;
    var draft = {
      name: product ? product.name : '',
      sku: product ? product.sku : '',
      category: product ? product.category : '',
      unitPrice: product ? product.unitPrice : 0,
      costPrice: product ? product.costPrice : 0,
      description: product ? product.description : '',
      active: product ? product.active : true
    };
    var datalistOptions = productCategories().map(function (category) {
      return '<option value="' + escAttr(category) + '"></option>';
    }).join('');
    var bodyHtml = '' +
      '<div class="fsm-field">' +
        '<label class="fsm-field-label" for="fsm-pm-name">Product name</label>' +
        '<input class="fsm-input" type="text" id="fsm-pm-name" maxlength="160" value="' + escAttr(draft.name) + '" placeholder="e.g. Oslo 3-Seater Sofa">' +
      '</div>' +
      '<div class="fsm-form-grid">' +
        '<div class="fsm-field">' +
          '<label class="fsm-field-label" for="fsm-pm-sku">SKU / product code</label>' +
          '<input class="fsm-input" type="text" id="fsm-pm-sku" maxlength="60" value="' + escAttr(draft.sku) + '" placeholder="e.g. FUR-SOF-001">' +
        '</div>' +
        '<div class="fsm-field">' +
          '<label class="fsm-field-label" for="fsm-pm-category">Category</label>' +
          '<input class="fsm-input" type="text" id="fsm-pm-category" list="fsm-product-categories" maxlength="80" value="' + escAttr(draft.category) + '" placeholder="e.g. Sofas">' +
          '<datalist id="fsm-product-categories">' + datalistOptions + '</datalist>' +
        '</div>' +
        '<div class="fsm-field">' +
          '<label class="fsm-field-label" for="fsm-pm-unit-price">Sale price</label>' +
          '<input class="fsm-input" type="number" id="fsm-pm-unit-price" min="0" step="0.01" inputmode="decimal" value="' + escAttr(formatPlainNumber(draft.unitPrice)) + '">' +
        '</div>' +
        '<div class="fsm-field">' +
          '<label class="fsm-field-label" for="fsm-pm-cost-price">Cost price (optional)</label>' +
          '<input class="fsm-input" type="number" id="fsm-pm-cost-price" min="0" step="0.01" inputmode="decimal" value="' + escAttr(formatPlainNumber(draft.costPrice)) + '">' +
        '</div>' +
      '</div>' +
      '<div class="fsm-field">' +
        '<label class="fsm-field-label" for="fsm-pm-description">Description (optional)</label>' +
        '<textarea class="fsm-input" id="fsm-pm-description" rows="3" maxlength="1000" placeholder="Material, size, colour or other notes">' + escapeHtml(draft.description) + '</textarea>' +
      '</div>' +
      '<label class="fsm-check" for="fsm-pm-active"><input type="checkbox" id="fsm-pm-active"' + (draft.active ? ' checked' : '') + '> Active - available for new invoices</label>' +
      modalErrorHtml();
    var footHtml = '' +
      '<button type="button" class="fsm-btn fsm-btn-ghost" data-act="modal-close">Cancel</button>' +
      '<button type="button" class="fsm-btn fsm-btn-primary" data-act="product-save">' + (product ? 'Save product' : 'Create product') + '</button>';
    openModal(product ? 'Edit product' : 'New product', bodyHtml, footHtml, { type: 'product', productId: product ? product.id : '' });
  }

  function readProductDraftFromModal() {
    return {
      name: el('fsm-pm-name') ? el('fsm-pm-name').value.trim() : '',
      sku: el('fsm-pm-sku') ? el('fsm-pm-sku').value.trim() : '',
      category: el('fsm-pm-category') ? el('fsm-pm-category').value.trim() : '',
      unitPrice: roundMoney(clampNumber(el('fsm-pm-unit-price') ? el('fsm-pm-unit-price').value : 0, 0, 999999999)),
      costPrice: roundMoney(clampNumber(el('fsm-pm-cost-price') ? el('fsm-pm-cost-price').value : 0, 0, 999999999)),
      description: el('fsm-pm-description') ? el('fsm-pm-description').value.trim().slice(0, 1000) : '',
      active: el('fsm-pm-active') ? !!el('fsm-pm-active').checked : true
    };
  }

  function applyProductDraftToBag(bag, draft, forCreate) {
    var fieldMap = productFieldMapValue;
    writeFieldValue(bag, 'name', draft.name, PRODUCT_FIELD_ALIASES.name, fieldMap);
    writeFieldValue(bag, 'sku', draft.sku, PRODUCT_FIELD_ALIASES.sku, fieldMap);
    writeFieldValue(bag, 'category', draft.category, PRODUCT_FIELD_ALIASES.category, fieldMap);
    writeFieldValue(bag, 'description', draft.description, PRODUCT_FIELD_ALIASES.description, fieldMap);
    writeFieldValue(bag, 'unitPrice', draft.unitPrice, PRODUCT_FIELD_ALIASES.unitPrice, fieldMap);
    writeFieldValue(bag, 'costPrice', draft.costPrice, PRODUCT_FIELD_ALIASES.costPrice, fieldMap);
    writeFieldValue(bag, 'active', !!draft.active, PRODUCT_FIELD_ALIASES.active, fieldMap);
    if (forCreate) writeFieldValue(bag, 'currency', DB.settings.currency, PRODUCT_FIELD_ALIASES.currency, fieldMap);
  }

  function failModalSave(message) {
    if (modalContext) modalContext.busy = false;
    setModalBusy(false);
    setModalError(message);
    notify(message, 'error');
  }

  function saveProductFromModal() {
    if (!canWrite()) return;
    if (modalContext && modalContext.busy) return;
    var draft = readProductDraftFromModal();
    if (!draft.name) {
      setModalError('Enter a product name before saving.');
      return;
    }
    setModalError('');
    setModalBusy(true);
    if (modalContext && modalContext.productId) {
      updateProductRecord(modalContext.productId, draft, 0);
    } else {
      createProductRecord(draft);
    }
  }

  function createProductRecord(draft) {
    var bag = {};
    applyProductDraftToBag(bag, draft, true);
    tool.requestObjects('create', {
      mainObjectType: productsType(),
      name: draft.name,
      productData: { data_categoriesBased: bag }
    }, function (error) {
      if (error) { failModalSave('Could not create the product: ' + str(error)); return; }
      loadProducts(function () {
        closeModal();
        renderAll();
        notify('Product "' + draft.name + '" created in ' + productsType() + '.', 'success');
      });
    });
  }

  function updateProductRecord(productId, draft, retryCount) {
    tool.requestObjects('get', { mainObjectType: productsType(), objectId: productId, scope: productsScope() }, function (getError, getResult) {
      if (getError || !getResult || !getResult.object) {
        if (isConflictError(getError) && (retryCount || 0) < 1) {
          setTimeout(function () { updateProductRecord(productId, draft, 1); }, 300);
          return;
        }
        failModalSave('Could not reload the product before saving: ' + (str(getError) || 'not found'));
        return;
      }
      var object = getResult.object;
      var bagInfo = resolveFieldBag(object, PRODUCT_FIELD_ALIASES, productFieldMapValue);
      var updatedBag = copyPlainObject(bagInfo.bag);
      applyProductDraftToBag(updatedBag, draft, false);
      var payload = wrapBagPayload(bagInfo, updatedBag);
      tool.requestObjects('update', {
        mainObjectType: productsType(),
        objectId: productId,
        scope: productsScope(),
        name: draft.name,
        productData: { data_categoriesBased: payload }
      }, function (updateError) {
        if (updateError) {
          if (isConflictError(updateError) && (retryCount || 0) < 1) {
            setTimeout(function () { updateProductRecord(productId, draft, 1); }, 300);
            return;
          }
          failModalSave('Could not save the product: ' + str(updateError));
          return;
        }
        loadProducts(function () {
          closeModal();
          renderAll();
          notify('Product "' + draft.name + '" saved.', 'success');
        });
      });
    });
  }

  function countInventoryEntriesForProduct(productId) {
    var entries = 0;
    var units = 0;
    var keys = Object.keys(DB.inventory);
    for (var i = 0; i < keys.length; i++) {
      var entry = DB.inventory[keys[i]];
      if (!entry || entry.productId !== productId) continue;
      units += toFiniteNumber(entry.quantity, 0);
      if (toFiniteNumber(entry.quantity, 0) !== 0) entries++;
    }
    return { entries: entries, units: roundQuantity(units) };
  }

  function removeInventoryForProduct(productId) {
    var keys = Object.keys(DB.inventory);
    for (var i = 0; i < keys.length; i++) {
      var entry = DB.inventory[keys[i]];
      if (entry && entry.productId === productId) delete DB.inventory[keys[i]];
    }
  }

  function requestDeleteProduct(productId) {
    if (!canWrite()) return;
    var product = findProductById(productId);
    if (!product) return;
    var usage = countInventoryEntriesForProduct(productId);
    var messageHtml = '<p>Delete <strong>' + escapeHtml(product.name) + '</strong> from ' + escapeHtml(productsType()) + '?</p>';
    if (usage.entries > 0) {
      messageHtml += '<p class="fsm-alert fsm-alert-warn">This product has stock recorded in ' + usage.entries + ' warehouse' + (usage.entries === 1 ? '' : 's') + ' (' + formatUnits(usage.units) + '). Those stock records will also be removed.</p>';
    }
    messageHtml += '<p class="fsm-hint">Existing invoices keep their own item snapshots and are not changed.</p>';
    openConfirmModal({
      title: 'Delete product',
      messageHtml: messageHtml,
      confirmLabel: 'Delete product',
      tone: 'danger',
      onConfirm: function () {
        tool.requestObjects('delete', { mainObjectType: productsType(), objectId: productId, scope: productsScope() }, function (error) {
          if (error) {
            setModalError('Could not delete the product: ' + str(error));
            setModalBusy(false);
            return;
          }
          removeInventoryForProduct(productId);
          persistNow();
          closeModal();
          loadProducts(function () {
            renderAll();
            notify('Product "' + product.name + '" deleted.', 'info');
          });
        });
      }
    });
  }

  /* ══════════════════════════════════════════════════════════════════
     Stock movement recording & invoice stock effects
     ══════════════════════════════════════════════════════════════════ */

  function recordStockMovement(movement) {
    if (!DB) return;
    var entry = {
      id: uniqueId('mv'),
      at: nowIso(),
      productId: str(movement.productId),
      productName: str(movement.productName) || 'Product',
      sku: str(movement.sku),
      warehouseId: str(movement.warehouseId),
      warehouseName: str(movement.warehouseName),
      delta: roundQuantity(toFiniteNumber(movement.delta, 0)),
      quantityBefore: roundQuantity(toFiniteNumber(movement.quantityBefore, 0)),
      quantityAfter: roundQuantity(toFiniteNumber(movement.quantityAfter, 0)),
      reason: str(movement.reason),
      kind: str(movement.kind),
      invoiceId: str(movement.invoiceId),
      invoiceNumber: str(movement.invoiceNumber),
      userId: currentUser ? str(currentUser.id) : '',
      userName: currentUser ? (str(currentUser.name) || str(currentUser.email) || 'User') : 'System'
    };
    DB.stockMovements.unshift(entry);
    if (DB.stockMovements.length > STOCK_MOVEMENT_LIMIT) DB.stockMovements.length = STOCK_MOVEMENT_LIMIT;
  }

  function collectStockNeeds(lines, fallbackWarehouseId) {
    var needsByKey = {};
    var missingWarehouse = [];
    var source = Array.isArray(lines) ? lines : [];
    for (var i = 0; i < source.length; i++) {
      var line = source[i];
      var quantity = roundQuantity(toFiniteNumber(line.quantity, 0));
      if (quantity <= 0) continue;
      var warehouseId = str(line.warehouseId) || str(fallbackWarehouseId) || '';
      var productName = str(line.productName) || 'Product';
      if (!warehouseId) {
        missingWarehouse.push({ productName: productName, quantity: quantity });
        continue;
      }
      var key = inventoryKeyFor(line.productId, warehouseId);
      if (!needsByKey[key]) {
        needsByKey[key] = {
          productId: str(line.productId),
          productName: productName,
          sku: str(line.sku),
          warehouseId: warehouseId,
          warehouseName: labelForWarehouse(warehouseId, line.warehouseName),
          quantity: 0
        };
      }
      needsByKey[key].quantity = roundQuantity(needsByKey[key].quantity + quantity);
    }
    var needs = [];
    var keys = Object.keys(needsByKey);
    for (var j = 0; j < keys.length; j++) needs.push(needsByKey[keys[j]]);
    return { needs: needs, missingWarehouse: missingWarehouse };
  }

  function validateStockForLines(lines, fallbackWarehouseId) {
    var problems = [];
    var collected = collectStockNeeds(lines, fallbackWarehouseId);
    if (collected.missingWarehouse.length) {
      for (var m = 0; m < collected.missingWarehouse.length; m++) {
        problems.push('Choose a stock warehouse for ' + collected.missingWarehouse[m].productName + '.');
      }
    }
    for (var i = 0; i < collected.needs.length; i++) {
      var need = collected.needs[i];
      var warehouse = warehouseById(need.warehouseId);
      if (!warehouse) {
        problems.push('The warehouse for ' + need.productName + ' no longer exists. Choose another warehouse.');
        continue;
      }
      var available = getStockQuantity(need.productId, need.warehouseId);
      if (need.quantity > available && !(DB && DB.settings && DB.settings.allowNegativeStock)) {
        problems.push(need.productName + ' at ' + warehouse.name + ': need ' + need.quantity + ', on hand ' + available + '.');
      }
    }
    return problems;
  }

  function applyStockDeductionForInvoice(invoiceId, invoiceNumber, lines, fallbackWarehouseId) {
    var collected = collectStockNeeds(lines, fallbackWarehouseId);
    var appliedLines = 0;
    var appliedUnits = 0;
    for (var i = 0; i < collected.needs.length; i++) {
      var need = collected.needs[i];
      var quantityBefore = getStockQuantity(need.productId, need.warehouseId);
      var quantityAfter = roundQuantity(quantityBefore - need.quantity);
      var previousEntry = getInventoryEntry(need.productId, need.warehouseId);
      var reorderLevel = previousEntry ? toFiniteNumber(previousEntry.reorderLevel, 0) : 0;
      setInventoryEntry(need.productId, need.warehouseId, quantityAfter, reorderLevel, previousEntry);
      recordStockMovement({
        productId: need.productId,
        productName: need.productName,
        sku: need.sku,
        warehouseId: need.warehouseId,
        warehouseName: labelForWarehouse(need.warehouseId, need.warehouseName),
        delta: -need.quantity,
        quantityBefore: quantityBefore,
        quantityAfter: quantityAfter,
        reason: 'Invoice ' + invoiceNumber,
        kind: 'invoice',
        invoiceId: invoiceId,
        invoiceNumber: invoiceNumber
      });
      appliedLines++;
      appliedUnits += need.quantity;
    }
    return { lines: appliedLines, units: roundQuantity(appliedUnits) };
  }

  function restoreStockForInvoice(invoice) {
    var restoredLines = 0;
    var restoredUnits = 0;
    var skippedLines = 0;
    var items = invoice && Array.isArray(invoice.items) ? invoice.items : [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var warehouseId = str(item.warehouseId) || str(invoice.warehouseId);
      var quantity = roundQuantity(toFiniteNumber(item.quantity, 0));
      if (!warehouseId || quantity <= 0) { skippedLines++; continue; }
      var warehouse = warehouseById(warehouseId);
      if (!warehouse) { skippedLines++; continue; }
      var quantityBefore = getStockQuantity(item.productId, warehouseId);
      var quantityAfter = roundQuantity(quantityBefore + quantity);
      var previousEntry = getInventoryEntry(item.productId, warehouseId);
      var reorderLevel = previousEntry ? toFiniteNumber(previousEntry.reorderLevel, 0) : 0;
      setInventoryEntry(item.productId, warehouseId, quantityAfter, reorderLevel, previousEntry);
      recordStockMovement({
        productId: item.productId,
        productName: item.productName,
        sku: item.sku,
        warehouseId: warehouseId,
        warehouseName: warehouse.name,
        delta: quantity,
        quantityBefore: quantityBefore,
        quantityAfter: quantityAfter,
        reason: 'Invoice ' + invoice.invoiceNumber + ' voided - stock returned',
        kind: 'restore',
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber
      });
      restoredLines++;
      restoredUnits += quantity;
    }
    return { lines: restoredLines, units: roundQuantity(restoredUnits), skipped: skippedLines };
  }

  /* ══════════════════════════════════════════════════════════════════
     Invoice numbering & data builders
     ══════════════════════════════════════════════════════════════════ */

  function suggestInvoiceNumber() {
    var prefix = (DB.settings.invoicePrefix || 'INV').toUpperCase();
    var nextNumber = Math.max(1, Math.floor(toFiniteNumber(DB.settings.nextInvoiceNumber, 1)) || 1);
    return prefix + '-' + String(nextNumber).padStart(4, '0');
  }

  function advanceInvoiceCounter(invoiceNumber) {
    var match = /(\d+)\s*$/.exec(str(invoiceNumber));
    if (!match) return;
    var parsed = parseInt(match[1], 10);
    if (parsed >= DB.settings.nextInvoiceNumber) {
      DB.settings.nextInvoiceNumber = parsed + 1;
    }
  }

  function invoiceNumberExists(invoiceNumber, exceptInvoiceId) {
    var wanted = str(invoiceNumber).toLowerCase();
    if (!wanted) return false;
    for (var i = 0; i < invoices.length; i++) {
      if (exceptInvoiceId && invoices[i].id === exceptInvoiceId) continue;
      if (str(invoices[i].invoiceNumber).toLowerCase() === wanted) return true;
    }
    return false;
  }

  function buildInvoiceDataFromExisting(invoice, overrides) {
    var items = [];
    for (var i = 0; i < invoice.items.length; i++) {
      var item = invoice.items[i];
      items.push({
        productId: str(item.productId),
        productName: str(item.productName) || 'Product',
        sku: str(item.sku),
        warehouseId: str(item.warehouseId) || str(invoice.warehouseId),
        warehouseName: str(item.warehouseName) || labelForWarehouse(item.warehouseId || invoice.warehouseId, ''),
        quantity: roundQuantity(toFiniteNumber(item.quantity, 0)),
        unitPrice: roundMoney(toFiniteNumber(item.unitPrice, 0)),
        lineTotal: roundMoney(toFiniteNumber(item.lineTotal, 0))
      });
    }
    var data = {
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      date: invoice.date || todayIsoLocal(),
      dueDate: invoice.dueDate,
      customerName: invoice.customerName,
      customerEmail: invoice.customerEmail,
      customerPhone: invoice.customerPhone,
      customerAddress: invoice.customerAddress,
      shopId: invoice.shopId,
      shopName: invoice.shopName || labelForShop(invoice.shopId, ''),
      warehouseId: invoice.warehouseId,
      warehouseName: invoice.warehouseName || labelForWarehouse(invoice.warehouseId, ''),
      items: items,
      subtotal: invoice.subtotal,
      taxRate: invoice.taxRate,
      taxAmount: invoice.taxAmount,
      total: invoice.total,
      currency: invoice.currency || DB.settings.currency,
      notes: invoice.notes,
      stockApplied: invoice.stockApplied,
      stockAppliedAt: invoice.stockAppliedAt,
      stockRestoredAt: invoice.stockRestoredAt,
      paidAt: invoice.paidAt,
      createdAt: invoice.createdAt || nowIso(),
      updatedAt: nowIso()
    };
    if (overrides) {
      Object.keys(overrides).forEach(function (key) { data[key] = overrides[key]; });
    }
    return data;
  }

  function applyInvoiceDataToBag(bag, data) {
    var fieldMap = invoiceFieldMapValue;
    var scalars = ['invoiceNumber', 'status', 'date', 'dueDate', 'customerName', 'customerEmail', 'customerPhone',
      'customerAddress', 'shopId', 'shopName', 'warehouseId', 'warehouseName', 'subtotal', 'taxRate', 'taxAmount',
      'total', 'currency', 'notes', 'stockApplied', 'stockAppliedAt', 'stockRestoredAt', 'paidAt', 'createdAt', 'updatedAt'];
    for (var i = 0; i < scalars.length; i++) {
      var canonical = scalars[i];
      if (data[canonical] === undefined) continue;
      writeFieldValue(bag, canonical, data[canonical], INVOICE_FIELD_ALIASES[canonical], fieldMap);
    }
    var items = [];
    var sourceItems = Array.isArray(data.items) ? data.items : [];
    for (var j = 0; j < sourceItems.length; j++) {
      var item = sourceItems[j];
      items.push({
        productId: str(item.productId),
        productName: str(item.productName) || 'Product',
        sku: str(item.sku),
        warehouseId: str(item.warehouseId),
        warehouseName: str(item.warehouseName),
        quantity: roundQuantity(toFiniteNumber(item.quantity, 0)),
        unitPrice: roundMoney(toFiniteNumber(item.unitPrice, 0)),
        lineTotal: roundMoney(toFiniteNumber(item.lineTotal, 0))
      });
    }
    writeFieldValue(bag, 'items', items, INVOICE_FIELD_ALIASES.items, fieldMap);
  }

  function createInvoiceRecord(data, callback) {
    var bag = {};
    applyInvoiceDataToBag(bag, data);
    tool.requestObjects('create', {
      mainObjectType: invoicesType(),
      name: 'Invoice ' + data.invoiceNumber,
      productData: { data_categoriesBased: bag }
    }, function (error, result) {
      if (error) {
        callback('Could not create the invoice: ' + str(error));
        return;
      }
      var createdObject = result && result.object ? result.object : (result || {});
      callback(null, { id: str(createdObject.id || createdObject._id), data: data });
    });
  }

  function updateInvoiceRecord(invoiceId, data, callback, retryCount) {
    tool.requestObjects('get', { mainObjectType: invoicesType(), objectId: invoiceId, scope: invoicesScope() }, function (getError, getResult) {
      if (getError || !getResult || !getResult.object) {
        if (isConflictError(getError) && (retryCount || 0) < 1) {
          setTimeout(function () { updateInvoiceRecord(invoiceId, data, callback, 1); }, 300);
          return;
        }
        callback('Could not reload the invoice before saving: ' + (str(getError) || 'not found'));
        return;
      }
      var object = getResult.object;
      var bagInfo = resolveFieldBag(object, INVOICE_FIELD_ALIASES, invoiceFieldMapValue);
      var updatedBag = copyPlainObject(bagInfo.bag);
      applyInvoiceDataToBag(updatedBag, data);
      var payload = wrapBagPayload(bagInfo, updatedBag);
      tool.requestObjects('update', {
        mainObjectType: invoicesType(),
        objectId: invoiceId,
        scope: invoicesScope(),
        name: 'Invoice ' + data.invoiceNumber,
        productData: { data_categoriesBased: payload }
      }, function (updateError) {
        if (updateError) {
          if (isConflictError(updateError) && (retryCount || 0) < 1) {
            setTimeout(function () { updateInvoiceRecord(invoiceId, data, callback, 1); }, 300);
            return;
          }
          callback('Could not save the invoice: ' + str(updateError));
          return;
        }
        callback(null, { id: invoiceId, data: data });
      });
    });
  }

  /* ══════════════════════════════════════════════════════════════════
     Invoice editor
     ══════════════════════════════════════════════════════════════════ */

  function openInvoiceEditor(invoiceId) {
    if (!canWrite()) return;
    if (products.length === 0) {
      notify('Add at least one product before creating an invoice.', 'warning');
      return;
    }
    var existingInvoice = invoiceId ? findInvoiceById(invoiceId) : null;
    if (invoiceId && (!existingInvoice || existingInvoice.status !== 'draft')) {
      notify('Only draft invoices can be edited.', 'warning');
      return;
    }
    var lines = [];
    if (existingInvoice) {
      for (var i = 0; i < existingInvoice.items.length; i++) {
        var item = existingInvoice.items[i];
        lines.push({
          productId: item.productId,
          productName: item.productName,
          sku: item.sku,
          quantity: item.quantity,
          unitPrice: item.unitPrice
        });
      }
    }
    if (!lines.length) lines.push({ productId: '', productName: '', sku: '', quantity: 1, unitPrice: 0 });
    var warehouseId = existingInvoice ? (existingInvoice.warehouseId || defaultWarehouseId()) : defaultWarehouseId();
    pendingInvoiceDraft = {
      mode: existingInvoice ? 'edit' : 'create',
      invoiceId: existingInvoice ? existingInvoice.id : '',
      invoiceNumber: existingInvoice ? existingInvoice.invoiceNumber : suggestInvoiceNumber(),
      date: existingInvoice && existingInvoice.date ? existingInvoice.date : todayIsoLocal(),
      dueDate: existingInvoice ? existingInvoice.dueDate : '',
      customerName: existingInvoice ? existingInvoice.customerName : '',
      customerEmail: existingInvoice ? existingInvoice.customerEmail : '',
      customerPhone: existingInvoice ? existingInvoice.customerPhone : '',
      customerAddress: existingInvoice ? existingInvoice.customerAddress : '',
      shopId: existingInvoice ? (existingInvoice.shopId || defaultShopId()) : defaultShopId(),
      warehouseId: warehouseId,
      taxRate: existingInvoice ? existingInvoice.taxRate : DB.settings.taxRate,
      notes: existingInvoice ? existingInvoice.notes : '',
      createdAt: existingInvoice ? (existingInvoice.createdAt || '') : '',
      lines: lines
    };
    renderInvoiceEditorModal();
  }

  function selectOptionsHtml(options, selectedValue) {
    var html = '';
    for (var i = 0; i < options.length; i++) {
      var option = options[i];
      html += '<option value="' + escAttr(option.value) + '"' + (String(option.value) === String(selectedValue) ? ' selected' : '') + '>' + escapeHtml(option.label) + '</option>';
    }
    return html;
  }

  function warehouseSelectOptions(selectedId, includeEmpty) {
    var options = [];
    if (includeEmpty) options.push({ value: '', label: 'Select warehouse...' });
    for (var i = 0; i < DB.warehouses.length; i++) {
      var warehouse = DB.warehouses[i];
      options.push({ value: warehouse.id, label: warehouse.name + (warehouse.active ? '' : ' (inactive)') });
    }
    return selectOptionsHtml(options, selectedId);
  }

  function shopSelectOptions(selectedId) {
    var options = [{ value: '', label: 'No shop selected' }];
    for (var i = 0; i < DB.shops.length; i++) {
      var shop = DB.shops[i];
      options.push({ value: shop.id, label: shop.name + (shop.active ? '' : ' (inactive)') });
    }
    return selectOptionsHtml(options, selectedId);
  }

  function productOptionsHtml(selectedId, fallbackId, fallbackName) {
    var html = '<option value="">Select product...</option>';
    var foundSelected = false;
    for (var i = 0; i < products.length; i++) {
      var product = products[i];
      var isSelected = product.id === selectedId;
      if (isSelected) foundSelected = true;
      var label = product.name + (product.sku ? ' (' + product.sku + ')' : '') + ' - ' + formatMoney(product.unitPrice, product.currency || DB.settings.currency);
      html += '<option value="' + escAttr(product.id) + '"' + (isSelected ? ' selected' : '') + '>' + escapeHtml(label) + '</option>';
    }
    if (selectedId && !foundSelected) {
      html += '<option value="' + escAttr(selectedId) + '" selected>' + escapeHtml((fallbackName || fallbackId) + ' (not in catalog)') + '</option>';
    }
    return html;
  }

  function invoiceLineRowHtml(line, index) {
    var product = line.productId ? findProductById(line.productId) : null;
    var fallbackName = line.productName || line.productId;
    return '' +
      '<div class="fsm-line-row" data-line-index="' + index + '">' +
        '<div class="fsm-line-product" data-label="Product">' +
          '<select class="fsm-input fsm-select" data-line-field="productId" aria-label="Product for line ' + (index + 1) + '">' +
            productOptionsHtml(line.productId || '', line.productId || '', fallbackName) +
          '</select>' +
          '<div class="fsm-line-stock" data-line-stock></div>' +
        '</div>' +
        '<div data-label="Quantity">' +
          '<input class="fsm-input" type="number" min="1" step="1" inputmode="numeric" data-line-field="quantity" value="' + escAttr(formatPlainNumber(line.quantity || 1)) + '" aria-label="Quantity for line ' + (index + 1) + '">' +
        '</div>' +
        '<div data-label="Unit price">' +
          '<input class="fsm-input" type="number" min="0" step="0.01" inputmode="decimal" data-line-field="unitPrice" value="' + escAttr(formatPlainNumber(line.unitPrice || 0)) + '" aria-label="Unit price for line ' + (index + 1) + '">' +
        '</div>' +
        '<div data-label="Line total">' +
          '<span class="fsm-line-total" data-line-total>' + escapeHtml(formatMoney(roundMoney((line.quantity || 0) * (line.unitPrice || 0)))) + '</span>' +
        '</div>' +
        '<div class="fsm-line-remove">' +
          '<button type="button" class="fsm-icon-btn fsm-icon-btn-sm" data-act="invoice-remove-line" data-index="' + index + '" aria-label="Remove line ' + (index + 1) + '" title="Remove line">&#10005;</button>' +
        '</div>' +
      '</div>';
  }

  function renderInvoiceLines() {
    var container = el('fsm-invoice-lines');
    if (!container || !pendingInvoiceDraft) return;
    var html = '';
    for (var i = 0; i < pendingInvoiceDraft.lines.length; i++) {
      html += invoiceLineRowHtml(pendingInvoiceDraft.lines[i], i);
    }
    if (!html) {
      html = '<div class="fsm-hint">No lines yet - click Add item to add a product.</div>';
    }
    container.innerHTML = html;
    for (var j = 0; j < pendingInvoiceDraft.lines.length; j++) updateInvoiceLineStockHint(j);
    updateInvoiceEditorTotals();
  }

  function renderInvoiceEditorModal() {
    var draft = pendingInvoiceDraft;
    if (!draft) return;
    var bodyHtml = '' +
      '<div class="fsm-editor-section">' +
        '<h3 class="fsm-editor-section-title">Invoice details</h3>' +
        '<div class="fsm-form-grid">' +
          '<div class="fsm-field"><label class="fsm-field-label" for="fsm-inv-number">Invoice number</label>' +
            '<input class="fsm-input" type="text" id="fsm-inv-number" data-invoice-field="invoiceNumber" maxlength="60" value="' + escAttr(draft.invoiceNumber) + '"></div>' +
          '<div class="fsm-field"><label class="fsm-field-label" for="fsm-inv-date">Invoice date</label>' +
            '<input class="fsm-input" type="date" id="fsm-inv-date" data-invoice-field="date" value="' + escAttr(draft.date) + '"></div>' +
          '<div class="fsm-field"><label class="fsm-field-label" for="fsm-inv-due-date">Due date (optional)</label>' +
            '<input class="fsm-input" type="date" id="fsm-inv-due-date" data-invoice-field="dueDate" value="' + escAttr(draft.dueDate) + '"></div>' +
          '<div class="fsm-field"><label class="fsm-field-label" for="fsm-inv-shop">Shop / location</label>' +
            '<select class="fsm-input fsm-select" id="fsm-inv-shop" data-invoice-field="shopId">' + shopSelectOptions(draft.shopId) + '</select></div>' +
          '<div class="fsm-field"><label class="fsm-field-label" for="fsm-inv-warehouse">Stock warehouse</label>' +
            '<select class="fsm-input fsm-select" id="fsm-inv-warehouse" data-invoice-field="warehouseId">' + warehouseSelectOptions(draft.warehouseId, true) + '</select>' +
            '<div class="fsm-field-hint">When the invoice is issued, the item quantities are deducted from this warehouse.</div></div>' +
        '</div>' +
      '</div>' +
      '<div class="fsm-editor-section">' +
        '<h3 class="fsm-editor-section-title">Customer</h3>' +
        '<div class="fsm-form-grid">' +
          '<div class="fsm-field"><label class="fsm-field-label" for="fsm-inv-customer-name">Customer name</label>' +
            '<input class="fsm-input" type="text" id="fsm-inv-customer-name" data-invoice-field="customerName" maxlength="160" value="' + escAttr(draft.customerName) + '"></div>' +
          '<div class="fsm-field"><label class="fsm-field-label" for="fsm-inv-customer-phone">Phone</label>' +
            '<input class="fsm-input" type="text" id="fsm-inv-customer-phone" data-invoice-field="customerPhone" maxlength="60" value="' + escAttr(draft.customerPhone) + '"></div>' +
          '<div class="fsm-field"><label class="fsm-field-label" for="fsm-inv-customer-email">Email</label>' +
            '<input class="fsm-input" type="text" id="fsm-inv-customer-email" data-invoice-field="customerEmail" maxlength="160" value="' + escAttr(draft.customerEmail) + '"></div>' +
        '</div>' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-inv-customer-address">Address</label>' +
          '<textarea class="fsm-input" id="fsm-inv-customer-address" data-invoice-field="customerAddress" rows="2" maxlength="400">' + escapeHtml(draft.customerAddress) + '</textarea></div>' +
      '</div>' +
      '<div class="fsm-editor-section">' +
        '<h3 class="fsm-editor-section-title">Items</h3>' +
        '<p class="fsm-editor-section-sub">Pick products from ' + escapeHtml(productsType()) + '. The unit price is filled from the product and can be changed for this invoice.</p>' +
        '<div class="fsm-line-head" aria-hidden="true"><span>Product</span><span>Qty</span><span>Unit price</span><span class="is-right">Line total</span><span></span></div>' +
        '<div id="fsm-invoice-lines"></div>' +
        '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="invoice-add-line">+ Add item</button>' +
      '</div>' +
      '<div class="fsm-editor-section">' +
        '<h3 class="fsm-editor-section-title">Tax and notes</h3>' +
        '<div class="fsm-form-grid">' +
          '<div class="fsm-field"><label class="fsm-field-label" for="fsm-inv-tax-rate">Tax rate (%)</label>' +
            '<input class="fsm-input" type="number" id="fsm-inv-tax-rate" data-invoice-field="taxRate" min="0" max="100" step="0.01" inputmode="decimal" value="' + escAttr(formatPlainNumber(draft.taxRate)) + '"></div>' +
          '<div class="fsm-field"><label class="fsm-field-label" for="fsm-inv-notes">Notes (optional)</label>' +
            '<input class="fsm-input" type="text" id="fsm-inv-notes" data-invoice-field="notes" maxlength="500" value="' + escAttr(draft.notes) + '"></div>' +
        '</div>' +
        '<div class="fsm-totals" id="fsm-invoice-totals"></div>' +
      '</div>' +
      modalErrorHtml();
    var footHtml = '' +
      '<button type="button" class="fsm-btn fsm-btn-ghost" data-act="modal-close">Cancel</button>' +
      '<button type="button" class="fsm-btn fsm-btn-ghost" data-act="invoice-save-draft">Save draft</button>' +
      '<button type="button" class="fsm-btn fsm-btn-primary" data-act="invoice-save-issue">Save &amp; issue invoice</button>';
    openModal(draft.mode === 'edit' ? 'Edit draft invoice' : 'New invoice', bodyHtml, footHtml, { type: 'invoice-editor', wide: true, busy: false });
    renderInvoiceLines();
  }

  function findInvoiceDraftLineRow(index) {
    var container = el('fsm-invoice-lines');
    if (!container || !container.querySelector) return null;
    return container.querySelector('.fsm-line-row[data-line-index="' + index + '"]');
  }

  function updateInvoiceLineStockHint(index) {
    if (!pendingInvoiceDraft) return;
    var row = findInvoiceDraftLineRow(index);
    if (!row) return;
    var hint = row.querySelector('[data-line-stock]');
    if (!hint) return;
    var line = pendingInvoiceDraft.lines[index];
    hint.classList.remove('is-short');
    if (!line || !line.productId) { hint.textContent = ''; return; }
    var warehouseId = pendingInvoiceDraft.warehouseId;
    if (!warehouseId) { hint.textContent = 'Choose a stock warehouse to see availability.'; return; }
    var warehouse = warehouseById(warehouseId);
    var warehouseName = warehouse ? warehouse.name : 'selected warehouse';
    var available = getStockQuantity(line.productId, warehouseId);
    var quantityNeeded = roundQuantity(toFiniteNumber(line.quantity, 0));
    if (quantityNeeded > available && !DB.settings.allowNegativeStock) {
      hint.textContent = 'Only ' + available + ' on hand at ' + warehouseName + ' - short by ' + roundQuantity(quantityNeeded - available) + '.';
      hint.classList.add('is-short');
    } else {
      hint.textContent = 'On hand at ' + warehouseName + ': ' + available + ' ' + (available === 1 ? 'unit' : 'units');
    }
  }

  function updateInvoiceLineRow(index) {
    if (!pendingInvoiceDraft) return;
    var row = findInvoiceDraftLineRow(index);
    if (!row) return;
    var line = pendingInvoiceDraft.lines[index];
    if (!line) return;
    var totalElement = row.querySelector('[data-line-total]');
    if (totalElement) {
      totalElement.textContent = formatMoney(roundMoney(toFiniteNumber(line.quantity, 0) * toFiniteNumber(line.unitPrice, 0)));
    }
    updateInvoiceLineStockHint(index);
  }

  function updateInvoiceEditorTotals() {
    var container = el('fsm-invoice-totals');
    if (!container || !pendingInvoiceDraft) return;
    var lines = [];
    for (var i = 0; i < pendingInvoiceDraft.lines.length; i++) {
      var line = pendingInvoiceDraft.lines[i];
      if (!line.productId) continue;
      lines.push({
        quantity: toFiniteNumber(line.quantity, 0),
        unitPrice: toFiniteNumber(line.unitPrice, 0),
        lineTotal: roundMoney(toFiniteNumber(line.quantity, 0) * toFiniteNumber(line.unitPrice, 0))
      });
    }
    var totals = computeInvoiceTotalsFromLines(lines, pendingInvoiceDraft.taxRate);
    container.innerHTML = '' +
      '<div class="fsm-totals-row"><span>Subtotal</span><span>' + escapeHtml(formatMoney(totals.subtotal)) + '</span></div>' +
      '<div class="fsm-totals-row"><span>Tax (' + escapeHtml(formatPlainNumber(totals.taxRate)) + '%)</span><span>' + escapeHtml(formatMoney(totals.taxAmount)) + '</span></div>' +
      '<div class="fsm-totals-row is-total"><span>Total</span><span>' + escapeHtml(formatMoney(totals.total)) + '</span></div>';
  }

  function syncInvoiceLinesFromDom() {
    if (!pendingInvoiceDraft) return;
    var container = el('fsm-invoice-lines');
    if (!container) return;
    var rows = container.querySelectorAll('.fsm-line-row');
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var index = parseInt(row.getAttribute('data-line-index'), 10);
      if (isNaN(index) || !pendingInvoiceDraft.lines[index]) continue;
      var productControl = row.querySelector('[data-line-field="productId"]');
      var quantityControl = row.querySelector('[data-line-field="quantity"]');
      var priceControl = row.querySelector('[data-line-field="unitPrice"]');
      var line = pendingInvoiceDraft.lines[index];
      if (productControl) line.productId = productControl.value;
      if (quantityControl) line.quantity = toFiniteNumber(quantityControl.value, 0);
      if (priceControl) line.unitPrice = toFiniteNumber(priceControl.value, 0);
    }
  }

  function collectInvoiceDraftFromModal() {
    if (!pendingInvoiceDraft) return;
    syncInvoiceLinesFromDom();
    var draft = pendingInvoiceDraft;
    draft.invoiceNumber = el('fsm-inv-number') ? el('fsm-inv-number').value.trim() : draft.invoiceNumber;
    draft.date = el('fsm-inv-date') ? el('fsm-inv-date').value : draft.date;
    draft.dueDate = el('fsm-inv-due-date') ? el('fsm-inv-due-date').value : draft.dueDate;
    draft.shopId = el('fsm-inv-shop') ? el('fsm-inv-shop').value : draft.shopId;
    draft.warehouseId = el('fsm-inv-warehouse') ? el('fsm-inv-warehouse').value : draft.warehouseId;
    draft.customerName = el('fsm-inv-customer-name') ? el('fsm-inv-customer-name').value.trim() : draft.customerName;
    draft.customerEmail = el('fsm-inv-customer-email') ? el('fsm-inv-customer-email').value.trim() : draft.customerEmail;
    draft.customerPhone = el('fsm-inv-customer-phone') ? el('fsm-inv-customer-phone').value.trim() : draft.customerPhone;
    draft.customerAddress = el('fsm-inv-customer-address') ? el('fsm-inv-customer-address').value.trim() : draft.customerAddress;
    draft.notes = el('fsm-inv-notes') ? el('fsm-inv-notes').value.trim() : draft.notes;
    draft.taxRate = clampNumber(el('fsm-inv-tax-rate') ? el('fsm-inv-tax-rate').value : draft.taxRate, 0, 100);
  }

  function buildInvoiceDataFromEditor(issueNow) {
    var draft = pendingInvoiceDraft;
    var lines = [];
    for (var i = 0; i < draft.lines.length; i++) {
      var line = draft.lines[i];
      if (!line.productId) continue;
      var product = findProductById(line.productId);
      var quantity = Math.floor(toFiniteNumber(line.quantity, 0));
      var unitPrice = roundMoney(toFiniteNumber(line.unitPrice, 0));
      lines.push({
        productId: line.productId,
        productName: product ? product.name : (str(line.productName) || 'Product'),
        sku: product ? product.sku : str(line.sku),
        warehouseId: draft.warehouseId,
        warehouseName: labelForWarehouse(draft.warehouseId, ''),
        quantity: quantity,
        unitPrice: unitPrice,
        lineTotal: roundMoney(quantity * unitPrice)
      });
    }
    var totals = computeInvoiceTotalsFromLines(lines, draft.taxRate);
    return {
      invoiceNumber: draft.invoiceNumber,
      status: issueNow ? 'issued' : 'draft',
      date: draft.date || todayIsoLocal(),
      dueDate: draft.dueDate,
      customerName: draft.customerName,
      customerEmail: draft.customerEmail,
      customerPhone: draft.customerPhone,
      customerAddress: draft.customerAddress,
      shopId: draft.shopId,
      shopName: labelForShop(draft.shopId, ''),
      warehouseId: draft.warehouseId,
      warehouseName: labelForWarehouse(draft.warehouseId, ''),
      items: lines,
      subtotal: totals.subtotal,
      taxRate: totals.taxRate,
      taxAmount: totals.taxAmount,
      total: totals.total,
      currency: DB.settings.currency,
      notes: draft.notes,
      stockApplied: !!issueNow,
      stockAppliedAt: issueNow ? nowIso() : '',
      stockRestoredAt: '',
      paidAt: '',
      createdAt: draft.createdAt || nowIso(),
      updatedAt: nowIso()
    };
  }

  function validateInvoiceDraft(issueNow) {
    var problems = [];
    var draft = pendingInvoiceDraft;
    if (!draft) return ['The invoice editor is not ready.'];
    if (!draft.invoiceNumber) problems.push('Enter an invoice number.');
    else if (invoiceNumberExists(draft.invoiceNumber, draft.mode === 'edit' ? draft.invoiceId : '')) {
      problems.push('Invoice number ' + draft.invoiceNumber + ' is already used by another invoice.');
    }
    if (!draft.customerName) problems.push('Enter the customer name.');
    var validLines = [];
    for (var i = 0; i < draft.lines.length; i++) {
      var line = draft.lines[i];
      if (!line.productId) continue;
      var product = findProductById(line.productId);
      var label = product ? product.name : (str(line.productName) || 'line ' + (i + 1));
      var quantity = toFiniteNumber(line.quantity, NaN);
      if (!isFinite(quantity) || quantity < 1 || Math.floor(quantity) !== quantity) {
        problems.push('Quantity for ' + label + ' must be a whole number of at least 1.');
        continue;
      }
      var unitPrice = toFiniteNumber(line.unitPrice, NaN);
      if (!isFinite(unitPrice) || unitPrice < 0) {
        problems.push('Enter a valid unit price for ' + label + '.');
        continue;
      }
      validLines.push({
        productId: line.productId,
        productName: product ? product.name : (str(line.productName) || 'Product'),
        sku: product ? product.sku : str(line.sku),
        warehouseId: draft.warehouseId,
        warehouseName: labelForWarehouse(draft.warehouseId, ''),
        quantity: quantity,
        unitPrice: unitPrice
      });
    }
    if (!validLines.length) {
      problems.push('Add at least one product line.');
    }
    if (issueNow && validLines.length) {
      if (!draft.warehouseId) {
        problems.push('Choose the warehouse to deduct stock from.');
      } else if (!warehouseById(draft.warehouseId)) {
        problems.push('The selected warehouse no longer exists. Create one in Definitions or pick another warehouse.');
      } else {
        var stockProblems = validateStockForLines(validLines, draft.warehouseId);
        for (var p = 0; p < stockProblems.length && p < 3; p++) problems.push(stockProblems[p]);
      }
    }
    return problems;
  }

  function saveInvoiceFromEditor(issueNow) {
    if (!canWrite() || !pendingInvoiceDraft) return;
    if (modalContext && modalContext.busy) return;
    collectInvoiceDraftFromModal();
    var problems = validateInvoiceDraft(issueNow);
    if (problems.length) {
      setModalError(problems.slice(0, 4).join(' '));
      return;
    }
    setModalError('');
    setModalBusy(true);
    var draft = pendingInvoiceDraft;
    var data = buildInvoiceDataFromEditor(issueNow);
    var wasEdit = draft.mode === 'edit';
    var invoiceIdForEdit = draft.invoiceId;
    var finish = function (error, saved) {
      if (error) {
        setModalBusy(false);
        setModalError(error);
        notify(error, 'error');
        return;
      }
      var savedId = saved && saved.id ? saved.id : invoiceIdForEdit;
      advanceInvoiceCounter(data.invoiceNumber);
      var stockResult = null;
      if (issueNow) {
        stockResult = applyStockDeductionForInvoice(savedId, data.invoiceNumber, data.items, data.warehouseId);
      }
      persistNow();
      closeModal();
      renderAll();
      loadInvoices(function () {
        renderAll();
        var message = issueNow
          ? ('Invoice ' + data.invoiceNumber + ' ' + (wasEdit ? 'updated and issued' : 'issued') + ' - ' + (stockResult ? formatUnits(stockResult.units) : '0 units') + ' deducted from stock.')
          : ('Draft invoice ' + data.invoiceNumber + ' saved.');
        notify(message, 'success');
      });
    };
    if (wasEdit) {
      updateInvoiceRecord(invoiceIdForEdit, data, finish, 0);
    } else {
      createInvoiceRecord(data, finish);
    }
  }

  function updateInvoiceDraftFieldFromControl(control) {
    if (!pendingInvoiceDraft || !control) return;
    var field = control.getAttribute('data-invoice-field');
    if (!field) return;
    if (field === 'taxRate') {
      pendingInvoiceDraft.taxRate = clampNumber(control.value, 0, 100);
      updateInvoiceEditorTotals();
      return;
    }
    if (field === 'warehouseId') {
      pendingInvoiceDraft.warehouseId = control.value;
      for (var i = 0; i < pendingInvoiceDraft.lines.length; i++) updateInvoiceLineStockHint(i);
      return;
    }
    pendingInvoiceDraft[field] = control.value;
  }

  function updateInvoiceLineFromControl(control) {
    if (!pendingInvoiceDraft || !control) return;
    var row = control.closest ? control.closest('[data-line-index]') : null;
    if (!row) return;
    var index = parseInt(row.getAttribute('data-line-index'), 10);
    if (isNaN(index) || !pendingInvoiceDraft.lines[index]) return;
    var field = control.getAttribute('data-line-field');
    var line = pendingInvoiceDraft.lines[index];
    if (field === 'productId') {
      line.productId = control.value;
      var product = findProductById(line.productId);
      if (product) {
        line.unitPrice = product.unitPrice;
        var priceControl = row.querySelector('[data-line-field="unitPrice"]');
        if (priceControl) priceControl.value = formatPlainNumber(product.unitPrice);
      }
      updateInvoiceLineRow(index);
    } else if (field === 'quantity') {
      line.quantity = toFiniteNumber(control.value, 0);
      updateInvoiceLineRow(index);
    } else if (field === 'unitPrice') {
      line.unitPrice = toFiniteNumber(control.value, 0);
      updateInvoiceLineRow(index);
    }
    updateInvoiceEditorTotals();
  }

  /* ══════════════════════════════════════════════════════════════════
     Invoice view and status actions
     ══════════════════════════════════════════════════════════════════ */

  function invoiceStatusChipHtml(status) {
    var normalized = INVOICE_STATUSES.indexOf(status) !== -1 ? status : 'draft';
    return '<span class="fsm-chip fsm-st-' + normalized + '">' + INVOICE_STATUS_LABELS[normalized] + '</span>';
  }

  function invoiceStockChipHtml(invoice) {
    if (invoice.stockApplied && invoice.stockRestoredAt) return '<span class="fsm-chip fsm-chip-info">Stock restored</span>';
    if (invoice.stockApplied) return '<span class="fsm-chip fsm-chip-ok">Stock deducted</span>';
    if (invoice.status === 'draft') return '<span class="fsm-chip">Stock not deducted</span>';
    return '';
  }

  function invoiceCustomerLabel(invoice) {
    return invoice.customerName || 'No customer name';
  }

  function openInvoiceView(invoiceId) {
    var invoice = findInvoiceIdSafe(invoiceId);
    if (!invoice) return;
    var itemsHtml = '';
    for (var i = 0; i < invoice.items.length; i++) {
      var item = invoice.items[i];
      itemsHtml += '' +
        '<div class="fsm-view-row">' +
          '<div><div class="fsm-cell-main">' + escapeHtml(item.productName) + '</div>' +
            (item.sku ? '<div class="fsm-cell-sub">' + escapeHtml(item.sku) + '</div>' : '') + '</div>' +
          '<div class="is-right">' + escapeHtml(formatPlainNumber(item.quantity)) + '</div>' +
          '<div class="is-right">' + escapeHtml(formatMoney(item.unitPrice, invoice.currency)) + '</div>' +
          '<div class="is-right">' + escapeHtml(formatMoney(item.lineTotal, invoice.currency)) + '</div>' +
        '</div>';
    }
    if (!itemsHtml) itemsHtml = '<div class="fsm-view-row"><div class="fsm-hint">No item lines recorded on this invoice.</div></div>';
    var stockNote = 'Not deducted from stock';
    if (invoice.stockApplied && invoice.stockRestoredAt) stockNote = 'Deducted, then returned to stock on ' + formatDateTimeLabel(invoice.stockRestoredAt);
    else if (invoice.stockApplied) stockNote = 'Deducted from stock' + (invoice.stockAppliedAt ? ' on ' + formatDateTimeLabel(invoice.stockAppliedAt) : '');
    else if (invoice.status === 'draft') stockNote = 'Not deducted yet - stock is deducted when the invoice is issued';
    var customerLines = [];
    if (invoice.customerEmail) customerLines.push(invoice.customerEmail);
    if (invoice.customerPhone) customerLines.push(invoice.customerPhone);
    if (invoice.customerAddress) customerLines.push(invoice.customerAddress);
    var bodyHtml = '' +
      '<div class="fsm-invoice-title fsm-mb10">' + invoiceStatusChipHtml(invoice.status) + invoiceStockChipHtml(invoice) + '</div>' +
      '<div class="fsm-view-grid">' +
        '<div class="fsm-view-item"><div class="fsm-view-label">Customer</div><div class="fsm-view-value">' + escapeHtml(invoiceCustomerLabel(invoice)) +
          (customerLines.length ? '\n' + escapeHtml(customerLines.join('\n')) : '') + '</div></div>' +
        '<div class="fsm-view-item"><div class="fsm-view-label">Invoice date</div><div class="fsm-view-value">' + escapeHtml(formatDateLabel(invoice.date) || 'Not set') +
          (invoice.dueDate ? '\nDue ' + escapeHtml(formatDateLabel(invoice.dueDate)) : '') + '</div></div>' +
        '<div class="fsm-view-item"><div class="fsm-view-label">Shop / location</div><div class="fsm-view-value">' + escapeHtml(invoice.shopName || labelForShop(invoice.shopId, '') || 'Not set') + '</div></div>' +
        '<div class="fsm-view-item"><div class="fsm-view-label">Stock warehouse</div><div class="fsm-view-value">' + escapeHtml(invoice.warehouseName || labelForWarehouse(invoice.warehouseId, '') || 'Not set') + '</div></div>' +
        '<div class="fsm-view-item"><div class="fsm-view-label">Stock status</div><div class="fsm-view-value">' + escapeHtml(stockNote) + '</div></div>' +
        '<div class="fsm-view-item"><div class="fsm-view-label">Notes</div><div class="fsm-view-value">' + escapeHtml(invoice.notes || 'None') + '</div></div>' +
      '</div>' +
      '<div class="fsm-view-table">' +
        '<div class="fsm-view-row fsm-view-head"><span>Item</span><span class="is-right">Qty</span><span class="is-right">Unit price</span><span class="is-right">Line total</span></div>' +
        itemsHtml +
      '</div>' +
      '<div class="fsm-totals fsm-mb10">' +
        '<div class="fsm-totals-row"><span>Subtotal</span><span>' + escapeHtml(formatMoney(invoice.subtotal, invoice.currency)) + '</span></div>' +
        '<div class="fsm-totals-row"><span>Tax (' + escapeHtml(formatPlainNumber(invoice.taxRate)) + '%)</span><span>' + escapeHtml(formatMoney(invoice.taxAmount, invoice.currency)) + '</span></div>' +
        '<div class="fsm-totals-row is-total"><span>Total</span><span>' + escapeHtml(formatMoney(invoice.total, invoice.currency)) + '</span></div>' +
      '</div>' +
      modalErrorHtml();
    var footHtml = '';
    if (canWrite()) {
      footHtml += '<button type="button" class="fsm-btn fsm-btn-danger" data-act="invoice-delete" data-invoice-id="' + escAttr(invoice.id) + '">Delete</button>';
    }
    footHtml += '<span class="fsm-foot-spacer"></span>';
    footHtml += '<button type="button" class="fsm-btn fsm-btn-ghost" data-act="modal-close">Close</button>';
    footHtml += '<button type="button" class="fsm-btn fsm-btn-ghost" data-act="invoice-export" data-invoice-id="' + escAttr(invoice.id) + '">Export PDF</button>';
    if (canWrite()) {
      if (invoice.status === 'draft') {
        footHtml += '<button type="button" class="fsm-btn fsm-btn-ghost" data-act="invoice-edit" data-invoice-id="' + escAttr(invoice.id) + '">Edit draft</button>';
        footHtml += '<button type="button" class="fsm-btn fsm-btn-primary" data-act="invoice-issue" data-invoice-id="' + escAttr(invoice.id) + '">Issue invoice</button>';
      }
      if (invoice.status === 'issued') {
        footHtml += '<button type="button" class="fsm-btn fsm-btn-ghost" data-act="invoice-void" data-invoice-id="' + escAttr(invoice.id) + '">Void</button>';
        footHtml += '<button type="button" class="fsm-btn fsm-btn-primary" data-act="invoice-pay" data-invoice-id="' + escAttr(invoice.id) + '">Mark paid</button>';
      }
      if (invoice.status === 'paid') {
        footHtml += '<button type="button" class="fsm-btn fsm-btn-ghost" data-act="invoice-void" data-invoice-id="' + escAttr(invoice.id) + '">Void</button>';
      }
    }
    openModal('Invoice ' + (invoice.invoiceNumber || ''), bodyHtml, footHtml, { type: 'invoice-view', invoiceId: invoice.id, wide: true });
  }

  function findInvoiceIdSafe(invoiceId) {
    var invoice = findInvoiceById(invoiceId);
    if (!invoice) notify('That invoice could not be found. Reload the invoice list and try again.', 'error');
    return invoice;
  }

  function issueInvoiceTargetLines(invoice) {
    var lines = [];
    for (var i = 0; i < invoice.items.length; i++) {
      var item = invoice.items[i];
      lines.push({
        productId: item.productId,
        productName: item.productName,
        sku: item.sku,
        warehouseId: item.warehouseId || invoice.warehouseId,
        warehouseName: item.warehouseName || labelForWarehouse(item.warehouseId || invoice.warehouseId, ''),
        quantity: item.quantity,
        unitPrice: item.unitPrice
      });
    }
    return lines;
  }

  function requestIssueInvoice(invoiceId) {
    if (!canWrite()) return;
    var invoice = findInvoiceIdSafe(invoiceId);
    if (!invoice || invoice.status !== 'draft') return;
    if (!invoice.items.length) {
      openMessageModal('Cannot issue invoice', '<p>Invoice <strong>' + escapeHtml(invoice.invoiceNumber) + '</strong> has no item lines. Edit the draft and add at least one product first.</p>');
      return;
    }
    var lines = issueInvoiceTargetLines(invoice);
    if (!invoice.warehouseId && !lines.some(function (line) { return !!line.warehouseId; })) {
      openMessageModal('Cannot issue invoice', '<p>No stock warehouse is set on this invoice. Edit the draft and choose the warehouse to deduct stock from.</p>');
      return;
    }
    var problems = validateStockForLines(lines, invoice.warehouseId);
    if (problems.length) {
      var listHtml = '<p>Invoice <strong>' + escapeHtml(invoice.invoiceNumber) + '</strong> cannot be issued yet:</p><ul class="fsm-problem-list">';
      for (var i = 0; i < problems.length && i < 6; i++) listHtml += '<li>' + escapeHtml(problems[i]) + '</li>';
      listHtml += '</ul><p class="fsm-hint">Receive the missing stock in the Inventory tab or edit the draft invoice quantities.</p>';
      openMessageModal('Not enough stock', listHtml);
      return;
    }
    var totalUnits = 0;
    for (var j = 0; j < lines.length; j++) totalUnits += toFiniteNumber(lines[j].quantity, 0);
    var summary = '<p>Issue invoice <strong>' + escapeHtml(invoice.invoiceNumber) + '</strong> for <strong>' + escapeHtml(formatMoney(invoice.total, invoice.currency)) + '</strong>?</p>' +
      '<p>' + escapeHtml(formatUnits(totalUnits)) + ' will be deducted from <strong>' + escapeHtml(invoice.warehouseName || labelForWarehouse(invoice.warehouseId, '')) + '</strong>.</p>';
    openConfirmModal({
      title: 'Issue invoice',
      messageHtml: summary,
      confirmLabel: 'Issue invoice',
      onConfirm: function () { issueDraftInvoice(invoice); }
    });
  }

  function issueDraftInvoice(invoice) {
    var lines = issueInvoiceTargetLines(invoice);
    var data = buildInvoiceDataFromExisting(invoice, {
      status: 'issued',
      stockApplied: true,
      stockAppliedAt: nowIso(),
      updatedAt: nowIso(),
      items: lines
    });
    updateInvoiceRecord(invoice.id, data, function (error) {
      if (error) {
        setModalError(error);
        setModalBusy(false);
        notify(error, 'error');
        return;
      }
      var stockResult = applyStockDeductionForInvoice(invoice.id, invoice.invoiceNumber, data.items, invoice.warehouseId);
      persistNow();
      closeModal();
      loadInvoices(function () {
        renderAll();
        notify('Invoice ' + invoice.invoiceNumber + ' issued - ' + formatUnits(stockResult.units) + ' deducted from stock.', 'success');
      });
    }, 0);
  }

  function requestMarkInvoicePaid(invoiceId) {
    if (!canWrite()) return;
    var invoice = findInvoiceIdSafe(invoiceId);
    if (!invoice || invoice.status !== 'issued') return;
    var data = buildInvoiceDataFromExisting(invoice, { status: 'paid', paidAt: nowIso(), updatedAt: nowIso() });
    updateInvoiceRecord(invoice.id, data, function (error) {
      if (error) {
        setModalError(error);
        setModalBusy(false);
        notify(error, 'error');
        return;
      }
      closeModal();
      loadInvoices(function () {
        renderAll();
        notify('Invoice ' + invoice.invoiceNumber + ' marked as paid.', 'success');
      });
    }, 0);
  }

  function requestVoidInvoice(invoiceId) {
    if (!canWrite()) return;
    var invoice = findInvoiceIdSafe(invoiceId);
    if (!invoice || (invoice.status !== 'issued' && invoice.status !== 'paid')) return;
    var needsRestore = invoice.stockApplied && !invoice.stockRestoredAt;
    var message = '<p>Void invoice <strong>' + escapeHtml(invoice.invoiceNumber) + '</strong>?</p>' +
      (needsRestore ? '<p>The stock deducted for this invoice will be returned to <strong>' + escapeHtml(invoice.warehouseName || labelForWarehouse(invoice.warehouseId, '') || 'the warehouse') + '</strong>.</p>' : '<p>No stock was deducted for this invoice, so stock is not changed.</p>') +
      '<p class="fsm-hint">Voided invoices stay in the list for the record.</p>';
    openConfirmModal({
      title: 'Void invoice',
      messageHtml: message,
      confirmLabel: 'Void invoice',
      tone: 'danger',
      onConfirm: function () {
        var stockRestoredAt = needsRestore ? nowIso() : invoice.stockRestoredAt;
        var data = buildInvoiceDataFromExisting(invoice, { status: 'void', stockRestoredAt: stockRestoredAt, updatedAt: nowIso() });
        updateInvoiceRecord(invoice.id, data, function (error) {
          if (error) {
            setModalError(error);
            setModalBusy(false);
            notify(error, 'error');
            return;
          }
          var restoreResult = needsRestore ? restoreStockForInvoice(invoice) : null;
          persistNow();
          closeModal();
          loadInvoices(function () {
            renderAll();
            var suffix = restoreResult ? ' - ' + formatUnits(restoreResult.units) + ' returned to stock' + (restoreResult.skipped ? ' (' + restoreResult.skipped + ' line' + (restoreResult.skipped === 1 ? '' : 's') + ' skipped - warehouse missing)' : '') : '';
            notify('Invoice ' + invoice.invoiceNumber + ' voided' + suffix + '.', 'info');
          });
        }, 0);
      }
    });
  }

  function requestDeleteInvoice(invoiceId) {
    if (!canWrite()) return;
    var invoice = findInvoiceIdSafe(invoiceId);
    if (!invoice) return;
    var needsRestore = invoice.stockApplied && !invoice.stockRestoredAt;
    var message = '<p>Delete invoice <strong>' + escapeHtml(invoice.invoiceNumber) + '</strong> permanently from ' + escapeHtml(invoicesType()) + '?</p>' +
      (needsRestore ? '<p>The stock deducted for this invoice will be returned to the warehouse before the invoice is removed.</p>' : '') +
      '<p class="fsm-hint">This cannot be undone. Voiding keeps the invoice in the list instead.</p>';
    openConfirmModal({
      title: 'Delete invoice',
      messageHtml: message,
      confirmLabel: 'Delete invoice',
      tone: 'danger',
      onConfirm: function () {
        tool.requestObjects('delete', { mainObjectType: invoicesType(), objectId: invoice.id, scope: invoicesScope() }, function (error) {
          if (error) {
            setModalError('Could not delete the invoice: ' + str(error));
            setModalBusy(false);
            return;
          }
          var restoreResult = needsRestore ? restoreStockForInvoice(invoice) : null;
          persistNow();
          for (var i = invoices.length - 1; i >= 0; i--) {
            if (invoices[i].id === invoice.id) invoices.splice(i, 1);
          }
          closeModal();
          renderAll();
          loadInvoices(function () {
            renderAll();
            var suffix = restoreResult ? ' - ' + formatUnits(restoreResult.units) + ' returned to stock' : '';
            notify('Invoice ' + invoice.invoiceNumber + ' deleted' + suffix + '.', 'info');
          });
        });
      }
    });
  }

  /* ══════════════════════════════════════════════════════════════════
     Invoice export (printable HTML)
     ══════════════════════════════════════════════════════════════════ */

  function buildInvoicePrintHtml(invoice) {
    var settings = DB.settings;
    var storeName = settings.storeName || 'Furniture Store';
    var itemRows = '';
    for (var i = 0; i < invoice.items.length; i++) {
      var item = invoice.items[i];
      itemRows += '<tr>' +
        '<td style="padding:8px 10px;border-bottom:1px solid #e5e1da">' + escapeHtml(item.productName) + (item.sku ? '<div style="font-size:11px;color:#667085">' + escapeHtml(item.sku) + '</div>' : '') + '</td>' +
        '<td style="padding:8px 10px;border-bottom:1px solid #e5e1da;text-align:right">' + escapeHtml(formatPlainNumber(item.quantity)) + '</td>' +
        '<td style="padding:8px 10px;border-bottom:1px solid #e5e1da;text-align:right">' + escapeHtml(formatMoney(item.unitPrice, invoice.currency)) + '</td>' +
        '<td style="padding:8px 10px;border-bottom:1px solid #e5e1da;text-align:right">' + escapeHtml(formatMoney(item.lineTotal, invoice.currency)) + '</td>' +
        '</tr>';
    }
    var storeLines = [];
    if (settings.storeAddress) storeLines.push(settings.storeAddress);
    if (settings.storePhone) storeLines.push(settings.storePhone);
    if (settings.storeEmail) storeLines.push(settings.storeEmail);
    if (settings.storeTaxId) storeLines.push(settings.storeTaxId);
    var customerLines = [];
    if (invoice.customerEmail) customerLines.push(invoice.customerEmail);
    if (invoice.customerPhone) customerLines.push(invoice.customerPhone);
    if (invoice.customerAddress) customerLines.push(invoice.customerAddress);
    return '' +
      '<div style="font-family:Inter,Segoe UI,system-ui,sans-serif;color:#1f2328;max-width:760px;margin:0 auto;padding:24px;background:#ffffff">' +
        '<div style="display:flex;justify-content:space-between;gap:16px;border-bottom:3px solid #7a4a24;padding-bottom:14px;margin-bottom:18px">' +
          '<div><div style="font-size:22px;font-weight:700">' + escapeHtml(storeName) + '</div>' +
            (storeLines.length ? '<div style="font-size:12px;color:#667085;margin-top:4px;white-space:pre-line">' + escapeHtml(storeLines.join('\n')) + '</div>' : '') +
          '</div>' +
          '<div style="text-align:right"><div style="font-size:12px;letter-spacing:1px;color:#667085;text-transform:uppercase">Invoice</div>' +
            '<div style="font-size:20px;font-weight:700">' + escapeHtml(invoice.invoiceNumber) + '</div>' +
            '<div style="font-size:12px;color:#667085;margin-top:4px">' + escapeHtml(INVOICE_STATUS_LABELS[invoice.status] || invoice.status) + '</div>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;gap:16px;margin-bottom:16px;flex-wrap:wrap">' +
          '<div><div style="font-size:11px;text-transform:uppercase;color:#667085;letter-spacing:0.5px">Bill to</div>' +
            '<div style="font-size:14px;font-weight:600;margin-top:2px">' + escapeHtml(invoiceCustomerLabel(invoice)) + '</div>' +
            (customerLines.length ? '<div style="font-size:12px;color:#667085;white-space:pre-line;margin-top:2px">' + escapeHtml(customerLines.join('\n')) + '</div>' : '') +
          '</div>' +
          '<div style="text-align:right;font-size:12px;color:#667085">' +
            '<div>Date: <strong style="color:#1f2328">' + escapeHtml(formatDateLabel(invoice.date) || '-') + '</strong></div>' +
            (invoice.dueDate ? '<div>Due: <strong style="color:#1f2328">' + escapeHtml(formatDateLabel(invoice.dueDate)) + '</strong></div>' : '') +
            '<div>Shop: ' + escapeHtml(invoice.shopName || labelForShop(invoice.shopId, '') || '-') + '</div>' +
            '<div>Warehouse: ' + escapeHtml(invoice.warehouseName || labelForWarehouse(invoice.warehouseId, '') || '-') + '</div>' +
          '</div>' +
        '</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:13px">' +
          '<thead><tr style="background:#faf7f3">' +
            '<th style="text-align:left;padding:8px 10px;font-size:11px;text-transform:uppercase;color:#667085">Item</th>' +
            '<th style="text-align:right;padding:8px 10px;font-size:11px;text-transform:uppercase;color:#667085">Qty</th>' +
            '<th style="text-align:right;padding:8px 10px;font-size:11px;text-transform:uppercase;color:#667085">Unit price</th>' +
            '<th style="text-align:right;padding:8px 10px;font-size:11px;text-transform:uppercase;color:#667085">Line total</th>' +
          '</tr></thead>' +
          '<tbody>' + (itemRows || '<tr><td colspan="4" style="padding:10px;color:#667085">No items</td></tr>') + '</tbody>' +
        '</table>' +
        '<div style="display:flex;justify-content:flex-end;margin-top:14px">' +
          '<div style="min-width:240px">' +
            '<div style="display:flex;justify-content:space-between;font-size:13px;padding:3px 0"><span>Subtotal</span><span>' + escapeHtml(formatMoney(invoice.subtotal, invoice.currency)) + '</span></div>' +
            '<div style="display:flex;justify-content:space-between;font-size:13px;padding:3px 0"><span>Tax (' + escapeHtml(formatPlainNumber(invoice.taxRate)) + '%)</span><span>' + escapeHtml(formatMoney(invoice.taxAmount, invoice.currency)) + '</span></div>' +
            '<div style="display:flex;justify-content:space-between;font-size:17px;font-weight:700;border-top:1px solid #e5e1da;margin-top:5px;padding-top:7px"><span>Total</span><span>' + escapeHtml(formatMoney(invoice.total, invoice.currency)) + '</span></div>' +
          '</div>' +
        '</div>' +
        (invoice.notes ? '<div style="margin-top:16px;font-size:12px;color:#475467;white-space:pre-line"><strong>Notes:</strong> ' + escapeHtml(invoice.notes) + '</div>' : '') +
        (settings.invoiceFooterNote ? '<div style="margin-top:18px;padding-top:10px;border-top:1px solid #e5e1da;font-size:12px;color:#667085">' + escapeHtml(settings.invoiceFooterNote) + '</div>' : '') +
      '</div>';
  }

  function exportInvoicePdf(invoiceId) {
    var invoice = findInvoiceIdSafe(invoiceId);
    if (!invoice) return;
    if (typeof tool.requestExportPdf !== 'function') {
      notify('PDF export is not available in this environment.', 'warning');
      return;
    }
    var filename = 'Invoice-' + str(invoice.invoiceNumber).replace(/[^A-Za-z0-9_-]+/g, '-');
    tool.requestExportPdf({ html: buildInvoicePrintHtml(invoice), filename: filename }, function (error, file) {
      if (error) {
        notify('Invoice export failed: ' + str(error), 'error');
        return;
      }
      if (file && file.url && typeof tool.openUrl === 'function') tool.openUrl(file.url);
      notify('Invoice ' + invoice.invoiceNumber + ' export ready - print or save it as PDF.', 'success');
    });
  }

  /* ══════════════════════════════════════════════════════════════════
     Stock adjustment modal
     ══════════════════════════════════════════════════════════════════ */

  function openStockAdjustModal(productId, warehouseId) {
    if (!canWrite()) return;
    var product = findProductById(productId);
    if (!product) { notify('That product could not be found.', 'error'); return; }
    if (!DB.warehouses.length) {
      notify('Add a warehouse first in the Definitions tab.', 'warning');
      switchTab('definitions');
      return;
    }
    var selectedWarehouseId = str(warehouseId) && warehouseById(warehouseId) ? str(warehouseId) : defaultWarehouseId();
    if (!selectedWarehouseId) selectedWarehouseId = DB.warehouses[0].id;
    var bodyHtml = '' +
      '<div class="fsm-field"><span class="fsm-field-label">Product</span>' +
        '<div class="fsm-edit-static">' + escapeHtml(product.name) + (product.sku ? ' <span class="fsm-cell-sub">' + escapeHtml(product.sku) + '</span>' : '') + '</div>' +
      '</div>' +
      '<div class="fsm-form-grid">' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-adj-warehouse">Warehouse</label>' +
          '<select class="fsm-input fsm-select" id="fsm-adj-warehouse">' + warehouseSelectOptions(selectedWarehouseId, false) + '</select></div>' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-adj-mode">Adjustment type</label>' +
          '<select class="fsm-input fsm-select" id="fsm-adj-mode">' +
            '<option value="add">Add stock (delivery, return)</option>' +
            '<option value="remove">Remove stock (damaged, transfer out)</option>' +
            '<option value="set">Set exact count (stock count)</option>' +
          '</select></div>' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-adj-quantity">Quantity</label>' +
          '<input class="fsm-input" type="number" id="fsm-adj-quantity" min="0" step="1" inputmode="numeric" value="1"></div>' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-adj-reorder">Reorder level (optional)</label>' +
          '<input class="fsm-input" type="number" id="fsm-adj-reorder" min="0" step="1" inputmode="numeric" value="' + escAttr(formatPlainNumber(getReorderLevel(product.id, selectedWarehouseId))) + '"></div>' +
      '</div>' +
      '<div class="fsm-field"><label class="fsm-field-label" for="fsm-adj-reason">Reason (optional)</label>' +
        '<input class="fsm-input" type="text" id="fsm-adj-reason" maxlength="200" placeholder="Delivery received, stock count, damaged item..."></div>' +
      '<div class="fsm-adj-summary">' +
        '<div class="fsm-adj-line" id="fsm-adj-current"></div>' +
        '<div class="fsm-adj-line fsm-adj-preview" id="fsm-adj-preview"></div>' +
      '</div>' +
      modalErrorHtml();
    var footHtml = '' +
      '<button type="button" class="fsm-btn fsm-btn-ghost" data-act="modal-close">Cancel</button>' +
      '<button type="button" class="fsm-btn fsm-btn-primary" data-act="adjust-save">Save adjustment</button>';
    openModal('Adjust stock - ' + product.name, bodyHtml, footHtml, { type: 'adjust', productId: product.id, warehouseId: selectedWarehouseId });
    updateStockAdjustPreview();
  }

  function updateStockAdjustPreview() {
    if (!modalContext || modalContext.type !== 'adjust') return;
    var productId = modalContext.productId;
    var warehouseSelect = el('fsm-adj-warehouse');
    var modeSelect = el('fsm-adj-mode');
    var quantityInput = el('fsm-adj-quantity');
    var currentBox = el('fsm-adj-current');
    var previewBox = el('fsm-adj-preview');
    if (!warehouseSelect || !modeSelect || !quantityInput) return;
    modalContext.warehouseId = warehouseSelect.value;
    var warehouse = warehouseById(warehouseSelect.value);
    var warehouseName = warehouse ? warehouse.name : 'warehouse';
    var current = getStockQuantity(productId, warehouseSelect.value);
    var quantity = toFiniteNumber(quantityInput.value, 0);
    var mode = modeSelect.value;
    var newQuantity = mode === 'add' ? current + quantity : (mode === 'remove' ? current - quantity : quantity);
    if (currentBox) currentBox.textContent = 'On hand in ' + warehouseName + ': ' + current + ' ' + (current === 1 ? 'unit' : 'units');
    if (previewBox) {
      var delta = roundQuantity(newQuantity - current);
      var deltaText = delta === 0 ? 'no change' : (delta > 0 ? '+' + delta : String(delta));
      previewBox.textContent = 'New on hand: ' + roundQuantity(newQuantity) + ' (' + deltaText + ')';
      previewBox.classList.toggle('is-negative', newQuantity < 0);
    }
  }

  function saveStockAdjustment() {
    if (!canWrite() || !modalContext || modalContext.type !== 'adjust') return;
    var productId = modalContext.productId;
    var product = findProductById(productId);
    var warehouseSelect = el('fsm-adj-warehouse');
    var modeSelect = el('fsm-adj-mode');
    var quantityInput = el('fsm-adj-quantity');
    var reorderInput = el('fsm-adj-reorder');
    var reasonInput = el('fsm-adj-reason');
    var warehouseId = warehouseSelect ? warehouseSelect.value : '';
    var warehouse = warehouseById(warehouseId);
    if (!warehouse) { setModalError('Choose a warehouse.'); return; }
    var rawQuantity = quantityInput ? quantityInput.value.trim() : '';
    var quantity = toFiniteNumber(rawQuantity, NaN);
    if (rawQuantity === '' || !isFinite(quantity) || quantity < 0 || Math.floor(quantity) !== quantity) {
      setModalError('Enter a whole number of 0 or more for the quantity.');
      return;
    }
    var reorderLevel = clampNumber(reorderInput ? reorderInput.value : 0, 0, 999999999);
    if (Math.floor(reorderLevel) !== reorderLevel) {
      setModalError('Reorder level must be a whole number.');
      return;
    }
    var mode = modeSelect ? modeSelect.value : 'add';
    var current = getStockQuantity(productId, warehouseId);
    var newQuantity = mode === 'add' ? current + quantity : (mode === 'remove' ? current - quantity : quantity);
    newQuantity = roundQuantity(newQuantity);
    if (newQuantity < 0 && !DB.settings.allowNegativeStock) {
      setModalError('Cannot remove more than the ' + current + ' units on hand. Enable "Allow negative stock" in Settings to override.');
      return;
    }
    var currentEntry = getInventoryEntry(productId, warehouseId);
    var previousReorder = currentEntry ? toFiniteNumber(currentEntry.reorderLevel, 0) : 0;
    if (newQuantity === current && reorderLevel === previousReorder) {
      closeModal();
      notify('No stock change was needed.', 'info');
      return;
    }
    var reasonText = reasonInput ? reasonInput.value.trim() : '';
    if (!reasonText) {
      reasonText = mode === 'add' ? 'Stock added' : (mode === 'remove' ? 'Stock removed' : 'Stock count set');
    }
    setInventoryEntry(productId, warehouseId, newQuantity, reorderLevel, currentEntry);
    if (newQuantity !== current) {
      recordStockMovement({
        productId: productId,
        productName: product ? product.name : 'Product',
        sku: product ? product.sku : '',
        warehouseId: warehouseId,
        warehouseName: warehouse.name,
        delta: roundQuantity(newQuantity - current),
        quantityBefore: current,
        quantityAfter: newQuantity,
        reason: reasonText,
        kind: 'adjust'
      });
    }
    persistNow();
    closeModal();
    renderAll();
    notify('Stock updated for ' + (product ? product.name : 'product') + ' at ' + warehouse.name + ' - now ' + newQuantity + ' ' + (newQuantity === 1 ? 'unit' : 'units') + '.', 'success');
  }

  /* ══════════════════════════════════════════════════════════════════
     Warehouse & shop definition modals
     ══════════════════════════════════════════════════════════════════ */

  function openWarehouseModal(warehouseId) {
    if (!canWrite()) return;
    var warehouse = warehouseId ? warehouseById(warehouseId) : null;
    var editing = !!warehouse;
    var draft = warehouse || { name: '', code: '', address: '', note: '', active: true, isDefault: false };
    var bodyHtml = '' +
      '<div class="fsm-form-grid">' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-wh-name">Warehouse name</label>' +
          '<input class="fsm-input" type="text" id="fsm-wh-name" maxlength="120" value="' + escAttr(draft.name) + '" placeholder="e.g. Main warehouse"></div>' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-wh-code">Short code (optional)</label>' +
          '<input class="fsm-input" type="text" id="fsm-wh-code" maxlength="30" value="' + escAttr(draft.code) + '" placeholder="e.g. MAIN"></div>' +
      '</div>' +
      '<div class="fsm-field"><label class="fsm-field-label" for="fsm-wh-address">Address (optional)</label>' +
        '<input class="fsm-input" type="text" id="fsm-wh-address" maxlength="300" value="' + escAttr(draft.address) + '"></div>' +
      '<div class="fsm-field"><label class="fsm-field-label" for="fsm-wh-note">Note (optional)</label>' +
        '<input class="fsm-input" type="text" id="fsm-wh-note" maxlength="300" value="' + escAttr(draft.note) + '"></div>' +
      '<div class="fsm-field-row">' +
        '<label class="fsm-check" for="fsm-wh-active"><input type="checkbox" id="fsm-wh-active"' + (draft.active ? ' checked' : '') + '> Active</label>' +
        '<label class="fsm-check" for="fsm-wh-default"><input type="checkbox" id="fsm-wh-default"' + (draft.isDefault ? ' checked' : '') + '> Default warehouse for new invoices</label>' +
      '</div>' +
      modalErrorHtml();
    var footHtml = '' +
      '<button type="button" class="fsm-btn fsm-btn-ghost" data-act="modal-close">Cancel</button>' +
      '<button type="button" class="fsm-btn fsm-btn-primary" data-act="warehouse-save">' + (editing ? 'Save warehouse' : 'Add warehouse') + '</button>';
    openModal(editing ? 'Edit warehouse' : 'New warehouse', bodyHtml, footHtml, { type: 'warehouse', warehouseId: editing ? warehouse.id : '' });
  }

  function saveWarehouseFromModal() {
    if (!canWrite() || !modalContext || modalContext.type !== 'warehouse') return;
    var name = el('fsm-wh-name') ? el('fsm-wh-name').value.trim() : '';
    if (!name) { setModalError('Enter a warehouse name.'); return; }
    var entry = {
      name: name.slice(0, 120),
      code: el('fsm-wh-code') ? el('fsm-wh-code').value.trim().slice(0, 30) : '',
      address: el('fsm-wh-address') ? el('fsm-wh-address').value.trim().slice(0, 300) : '',
      note: el('fsm-wh-note') ? el('fsm-wh-note').value.trim().slice(0, 300) : '',
      active: el('fsm-wh-active') ? !!el('fsm-wh-active').checked : true,
      isDefault: el('fsm-wh-default') ? !!el('fsm-wh-default').checked : false
    };
    var existingId = modalContext.warehouseId;
    var target = null;
    if (existingId) {
      target = warehouseById(existingId);
      if (!target) { setModalError('This warehouse no longer exists.'); return; }
      target.name = entry.name;
      target.code = entry.code;
      target.address = entry.address;
      target.note = entry.note;
      target.active = entry.active;
    } else {
      target = {
        id: uniqueId('wh'),
        name: entry.name,
        code: entry.code,
        address: entry.address,
        note: entry.note,
        isDefault: false,
        active: entry.active
      };
      DB.warehouses.push(target);
    }
    applyDefaultFlag(DB.warehouses, target, entry.isDefault);
    persistNow();
    closeModal();
    renderAll();
    notify('Warehouse "' + target.name + '" ' + (existingId ? 'saved' : 'added') + '.', 'success');
  }

  function openShopModal(shopId) {
    if (!canWrite()) return;
    var shop = shopId ? shopById(shopId) : null;
    var editing = !!shop;
    var draft = shop || { name: '', code: '', address: '', phone: '', note: '', active: true, isDefault: false };
    var bodyHtml = '' +
      '<div class="fsm-form-grid">' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-sh-name">Shop / location name</label>' +
          '<input class="fsm-input" type="text" id="fsm-sh-name" maxlength="120" value="' + escAttr(draft.name) + '" placeholder="e.g. Downtown showroom"></div>' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-sh-code">Short code (optional)</label>' +
          '<input class="fsm-input" type="text" id="fsm-sh-code" maxlength="30" value="' + escAttr(draft.code) + '" placeholder="e.g. DWTN"></div>' +
      '</div>' +
      '<div class="fsm-field"><label class="fsm-field-label" for="fsm-sh-address">Address (optional)</label>' +
        '<input class="fsm-input" type="text" id="fsm-sh-address" maxlength="300" value="' + escAttr(draft.address) + '"></div>' +
      '<div class="fsm-form-grid">' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-sh-phone">Phone (optional)</label>' +
          '<input class="fsm-input" type="text" id="fsm-sh-phone" maxlength="60" value="' + escAttr(draft.phone) + '"></div>' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-sh-note">Note (optional)</label>' +
          '<input class="fsm-input" type="text" id="fsm-sh-note" maxlength="300" value="' + escAttr(draft.note) + '"></div>' +
      '</div>' +
      '<div class="fsm-field-row">' +
        '<label class="fsm-check" for="fsm-sh-active"><input type="checkbox" id="fsm-sh-active"' + (draft.active ? ' checked' : '') + '> Active</label>' +
        '<label class="fsm-check" for="fsm-sh-default"><input type="checkbox" id="fsm-sh-default"' + (draft.isDefault ? ' checked' : '') + '> Default shop for new invoices</label>' +
      '</div>' +
      modalErrorHtml();
    var footHtml = '' +
      '<button type="button" class="fsm-btn fsm-btn-ghost" data-act="modal-close">Cancel</button>' +
      '<button type="button" class="fsm-btn fsm-btn-primary" data-act="shop-save">' + (editing ? 'Save shop' : 'Add shop') + '</button>';
    openModal(editing ? 'Edit shop' : 'New shop', bodyHtml, footHtml, { type: 'shop', shopId: editing ? shop.id : '' });
  }

  function saveShopFromModal() {
    if (!canWrite() || !modalContext || modalContext.type !== 'shop') return;
    var name = el('fsm-sh-name') ? el('fsm-sh-name').value.trim() : '';
    if (!name) { setModalError('Enter a shop name.'); return; }
    var entry = {
      name: name.slice(0, 120),
      code: el('fsm-sh-code') ? el('fsm-sh-code').value.trim().slice(0, 30) : '',
      address: el('fsm-sh-address') ? el('fsm-sh-address').value.trim().slice(0, 300) : '',
      phone: el('fsm-sh-phone') ? el('fsm-sh-phone').value.trim().slice(0, 60) : '',
      note: el('fsm-sh-note') ? el('fsm-sh-note').value.trim().slice(0, 300) : '',
      active: el('fsm-sh-active') ? !!el('fsm-sh-active').checked : true,
      isDefault: el('fsm-sh-default') ? !!el('fsm-sh-default').checked : false
    };
    var existingId = modalContext.shopId;
    var target = null;
    if (existingId) {
      target = shopById(existingId);
      if (!target) { setModalError('This shop no longer exists.'); return; }
      target.name = entry.name;
      target.code = entry.code;
      target.address = entry.address;
      target.phone = entry.phone;
      target.note = entry.note;
      target.active = entry.active;
    } else {
      target = {
        id: uniqueId('shop'),
        name: entry.name,
        code: entry.code,
        address: entry.address,
        phone: entry.phone,
        note: entry.note,
        isDefault: false,
        active: entry.active
      };
      DB.shops.push(target);
    }
    applyDefaultFlag(DB.shops, target, entry.isDefault);
    persistNow();
    closeModal();
    renderAll();
    notify('Shop "' + target.name + '" ' + (existingId ? 'saved' : 'added') + '.', 'success');
  }

  function applyDefaultFlag(list, target, makeDefault) {
    if (makeDefault) {
      for (var i = 0; i < list.length; i++) list[i].isDefault = (list[i] === target);
      target.isDefault = true;
    } else {
      target.isDefault = false;
      var hasDefault = false;
      for (var j = 0; j < list.length; j++) {
        if (list[j].isDefault) { hasDefault = true; break; }
      }
      if (!hasDefault && list.length) list[0].isDefault = true;
    }
  }

  function setDefaultWarehouse(warehouseId) {
    if (!canWrite()) return;
    var warehouse = warehouseById(warehouseId);
    if (!warehouse) return;
    for (var i = 0; i < DB.warehouses.length; i++) DB.warehouses[i].isDefault = (DB.warehouses[i].id === warehouse.id);
    persistNow();
    renderAll();
    notify('"' + warehouse.name + '" is now the default warehouse.', 'success');
  }

  function setDefaultShop(shopId) {
    if (!canWrite()) return;
    var shop = shopById(shopId);
    if (!shop) return;
    for (var i = 0; i < DB.shops.length; i++) DB.shops[i].isDefault = (DB.shops[i].id === shop.id);
    persistNow();
    renderAll();
    notify('"' + shop.name + '" is now the default shop.', 'success');
  }

  function warehouseStockUsage(warehouseId) {
    var units = 0;
    var entries = 0;
    var keys = Object.keys(DB.inventory);
    for (var i = 0; i < keys.length; i++) {
      var entry = DB.inventory[keys[i]];
      if (!entry || entry.warehouseId !== warehouseId) continue;
      var quantity = toFiniteNumber(entry.quantity, 0);
      units += quantity;
      if (quantity !== 0) entries++;
    }
    return { entries: entries, units: roundQuantity(units) };
  }

  function requestDeleteWarehouse(warehouseId) {
    if (!canWrite()) return;
    var warehouse = warehouseById(warehouseId);
    if (!warehouse) return;
    var usage = warehouseStockUsage(warehouseId);
    var message = '<p>Delete warehouse <strong>' + escapeHtml(warehouse.name) + '</strong>?</p>';
    if (usage.entries > 0) {
      message += '<p class="fsm-alert fsm-alert-warn">' + usage.entries + ' stock record' + (usage.entries === 1 ? '' : 's') + ' (' + formatUnits(usage.units) + ') in this warehouse will be removed.</p>';
    }
    message += '<p class="fsm-hint">Invoices keep their warehouse name snapshot.</p>';
    openConfirmModal({
      title: 'Delete warehouse',
      messageHtml: message,
      confirmLabel: 'Delete warehouse',
      tone: 'danger',
      onConfirm: function () {
        for (var i = DB.warehouses.length - 1; i >= 0; i--) {
          if (DB.warehouses[i].id === warehouseId) DB.warehouses.splice(i, 1);
        }
        var keys = Object.keys(DB.inventory);
        for (var j = 0; j < keys.length; j++) {
          var entry = DB.inventory[keys[j]];
          if (entry && entry.warehouseId === warehouseId) delete DB.inventory[keys[j]];
        }
        if (DB.warehouses.length && !DB.warehouses.some(function (item) { return item.isDefault; })) DB.warehouses[0].isDefault = true;
        if (inventoryFilter.warehouseId === warehouseId) inventoryFilter.warehouseId = 'all';
        persistNow();
        closeModal();
        renderAll();
        notify('Warehouse "' + warehouse.name + '" deleted.', 'info');
      }
    });
  }

  function requestDeleteShop(shopId) {
    if (!canWrite()) return;
    var shop = shopById(shopId);
    if (!shop) return;
    openConfirmModal({
      title: 'Delete shop',
      messageHtml: '<p>Delete shop <strong>' + escapeHtml(shop.name) + '</strong>?</p><p class="fsm-hint">Invoices keep their shop name snapshot.</p>',
      confirmLabel: 'Delete shop',
      tone: 'danger',
      onConfirm: function () {
        for (var i = DB.shops.length - 1; i >= 0; i--) {
          if (DB.shops[i].id === shopId) DB.shops.splice(i, 1);
        }
        if (DB.shops.length && !DB.shops.some(function (item) { return item.isDefault; })) DB.shops[0].isDefault = true;
        persistNow();
        closeModal();
        renderAll();
        notify('Shop "' + shop.name + '" deleted.', 'info');
      }
    });
  }

  /* ══════════════════════════════════════════════════════════════════
     Summary data builders
     ══════════════════════════════════════════════════════════════════ */

  function productStockSummary(productId) {
    var total = 0;
    var hasLow = false;
    var parts = [];
    for (var i = 0; i < DB.warehouses.length; i++) {
      var warehouse = DB.warehouses[i];
      var quantity = getStockQuantity(productId, warehouse.id);
      var reorder = getReorderLevel(productId, warehouse.id);
      var status = stockStatus(quantity, reorder);
      total += quantity;
      if (status === 'low') hasLow = true;
      parts.push({ warehouse: warehouse, quantity: quantity, reorderLevel: reorder, status: status });
    }
    return {
      total: roundQuantity(total),
      hasLow: hasLow,
      outOfStock: total <= 0,
      parts: parts
    };
  }

  function warehouseBreakdownText(parts) {
    if (!parts.length) return '';
    var pieces = [];
    for (var i = 0; i < parts.length; i++) {
      pieces.push(parts[i].warehouse.name + ' ' + parts[i].quantity);
    }
    return pieces.join(' · ');
  }

  function computeInventoryStats() {
    var totalUnits = 0;
    var stockValue = 0;
    var lowAlertCount = 0;
    var outOfStockProducts = 0;
    var lowStockProducts = 0;
    for (var i = 0; i < products.length; i++) {
      var product = products[i];
      var summary = productStockSummary(product.id);
      totalUnits += summary.total;
      if (summary.outOfStock) outOfStockProducts++;
      else if (summary.hasLow) lowStockProducts++;
      for (var j = 0; j < summary.parts.length; j++) {
        var part = summary.parts[j];
        if (part.status === 'low' || (part.status === 'out' && part.reorderLevel > 0)) lowAlertCount++;
        if (part.quantity > 0) {
          stockValue += part.quantity * (product.costPrice > 0 ? product.costPrice : product.unitPrice);
        }
      }
    }
    return {
      totalUnits: roundQuantity(totalUnits),
      stockValue: roundMoney(stockValue),
      lowAlertCount: lowAlertCount,
      lowStockProducts: lowStockProducts,
      outOfStockProducts: outOfStockProducts
    };
  }

  function computeInvoiceStats() {
    var openCount = 0;
    var openTotal = 0;
    var draftCount = 0;
    var paidThisMonth = 0;
    var monthPrefix = todayIsoLocal().slice(0, 7);
    for (var i = 0; i < invoices.length; i++) {
      var invoice = invoices[i];
      if (invoice.status === 'issued') {
        openCount++;
        openTotal += toFiniteNumber(invoice.total, 0);
      } else if (invoice.status === 'draft') {
        draftCount++;
      } else if (invoice.status === 'paid' && str(invoice.date).slice(0, 7) === monthPrefix) {
        paidThisMonth += toFiniteNumber(invoice.total, 0);
      }
    }
    return {
      openCount: openCount,
      openTotal: roundMoney(openTotal),
      draftCount: draftCount,
      paidThisMonth: roundMoney(paidThisMonth)
    };
  }

  function buildInventoryRows(options) {
    var filterByWarehouse = options.warehouseId || 'all';
    var searchText = str(options.search).toLowerCase();
    var lowOnly = !!options.lowOnly;
    var rows = [];
    for (var i = 0; i < products.length; i++) {
      var product = products[i];
      if (searchText && product.searchText.indexOf(searchText) === -1) continue;
      for (var j = 0; j < DB.warehouses.length; j++) {
        var warehouse = DB.warehouses[j];
        if (filterByWarehouse !== 'all' && warehouse.id !== filterByWarehouse) continue;
        var quantity = getStockQuantity(product.id, warehouse.id);
        var reorderLevel = getReorderLevel(product.id, warehouse.id);
        var status = stockStatus(quantity, reorderLevel);
        if (lowOnly && status === 'ok') continue;
        rows.push({
          product: product,
          warehouse: warehouse,
          quantity: quantity,
          reorderLevel: reorderLevel,
          status: status
        });
      }
    }
    return rows;
  }

  function lowStockAlertRows() {
    var rows = [];
    for (var i = 0; i < products.length; i++) {
      var product = products[i];
      for (var j = 0; j < DB.warehouses.length; j++) {
        var warehouse = DB.warehouses[j];
        var reorderLevel = getReorderLevel(product.id, warehouse.id);
        if (reorderLevel <= 0) continue;
        var quantity = getStockQuantity(product.id, warehouse.id);
        if (quantity <= reorderLevel) {
          rows.push({ product: product, warehouse: warehouse, quantity: quantity, reorderLevel: reorderLevel, status: stockStatus(quantity, reorderLevel) });
        }
      }
    }
    rows.sort(function (a, b) { return (a.quantity - a.reorderLevel) - (b.quantity - b.reorderLevel); });
    return rows;
  }

  function filteredProducts() {
    var searchText = productFilter.search.trim().toLowerCase();
    var result = [];
    for (var i = 0; i < products.length; i++) {
      var product = products[i];
      if (searchText && product.searchText.indexOf(searchText) === -1) continue;
      if (productFilter.category !== 'all' && product.category !== productFilter.category) continue;
      if (productFilter.stock !== 'all') {
        var summary = productStockSummary(product.id);
        if (productFilter.stock === 'in' && summary.outOfStock) continue;
        if (productFilter.stock === 'low' && !summary.hasLow) continue;
        if (productFilter.stock === 'out' && !summary.outOfStock) continue;
      }
      result.push(product);
    }
    return result;
  }

  function filteredInvoices() {
    var searchText = invoiceFilter.search.trim().toLowerCase();
    var result = [];
    for (var i = 0; i < invoices.length; i++) {
      var invoice = invoices[i];
      if (searchText && invoice.searchText.indexOf(searchText) === -1) continue;
      if (invoiceFilter.status !== 'all' && invoice.status !== invoiceFilter.status) continue;
      result.push(invoice);
    }
    return result;
  }

  /* ══════════════════════════════════════════════════════════════════
     Render: shell, tabs, overview
     ══════════════════════════════════════════════════════════════════ */

  function renderAll() {
    if (!DB) return;
    renderChrome();
    renderActivePane();
    if (typeof tool.resize === 'function') { try { tool.resize(); } catch (error) { /* optional */ } }
  }

  function renderChrome() {
    var badge = el('fsm-build-badge');
    if (badge) badge.textContent = 'tool build ' + TOOL_BUILD;
    renderIdentityState();
    var tabButtons = document.querySelectorAll ? document.querySelectorAll('.fsm-tab') : [];
    for (var i = 0; i < tabButtons.length; i++) {
      var button = tabButtons[i];
      var isActive = button.getAttribute('data-tab') === activeTab;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-selected', isActive ? 'true' : 'false');
    }
    for (var j = 0; j < TABS.length; j++) {
      var pane = el('fsm-pane-' + TABS[j]);
      if (pane) {
        var paneActive = TABS[j] === activeTab;
        pane.classList.toggle('is-active', paneActive);
        pane.hidden = !paneActive;
      }
    }
    var productsCount = el('fsm-tab-count-products');
    if (productsCount) productsCount.textContent = productsLoaded ? String(products.length) : '';
    var invoicesCount = el('fsm-tab-count-invoices');
    if (invoicesCount) invoicesCount.textContent = invoicesLoaded ? String(invoices.length) : '';
  }

  function switchTab(tabName) {
    if (TABS.indexOf(tabName) === -1) return;
    activeTab = tabName;
    if (DB) {
      DB.ui.activeTab = tabName;
      stageValue();
    }
    renderAll();
  }

  function renderActivePane() {
    if (activeTab === 'overview') renderOverview();
    else if (activeTab === 'products') renderProductsArea();
    else if (activeTab === 'inventory') renderInventoryArea();
    else if (activeTab === 'invoices') renderInvoicesArea();
    else if (activeTab === 'definitions') renderDefinitionsBody();
    else if (activeTab === 'settings') renderSettingsBody();
  }

  function emptyStateHtml(title, sub, actionsHtml) {
    return '<div class="fsm-empty">' +
      '<div class="fsm-empty-title">' + escapeHtml(title) + '</div>' +
      (sub ? '<div class="fsm-empty-sub">' + escapeHtml(sub) + '</div>' : '') +
      (actionsHtml ? '<div class="fsm-empty-actions">' + actionsHtml + '</div>' : '') +
      '</div>';
  }

  function cmsErrorAlertHtml(kind, errorText) {
    var isProducts = kind === 'products';
    var typeName = isProducts ? productsType() : invoicesType();
    var scope = isProducts ? productsScope() : invoicesScope();
    var label = isProducts ? 'products' : 'invoices';
    var retryAction = isProducts ? 'retry-products' : 'retry-invoices';
    var entry = { mainObjectType: typeName, role: 'editor', scope: scope };
    return '<div class="fsm-alert fsm-alert-error">' +
      '<strong>Could not load ' + label + ' from ' + escapeHtml(typeName) + '.</strong> ' + escapeHtml(errorText) +
      '<div class="fsm-mt8">Enable <code>allowObjectCRUD: yes</code> on this tool field and add this entry to <code>allowedObjectTypes</code>:</div>' +
      '<pre>' + escapeHtml(JSON.stringify(entry, null, 2)) + '</pre>' +
      '<div class="fsm-hint">If the type is not registered in App Designer, add "targetCollection": "private" to the entry. Use "viewer" instead of "editor" for read-only use.</div>' +
      '<div class="fsm-row-actions fsm-mt8"><button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="' + retryAction + '">Try again</button></div>' +
      '</div>';
  }

  function renderOverview() {
    var container = el('fsm-overview-body');
    if (!container) return;
    var html = '';
    if (productsLoadError) html += cmsErrorAlertHtml('products', productsLoadError);
    if (invoicesLoadError) html += cmsErrorAlertHtml('invoices', invoicesLoadError);
    var inventoryStats = computeInventoryStats();
    var invoiceStats = computeInvoiceStats();
    var activeProducts = 0;
    for (var i = 0; i < products.length; i++) if (products[i].active) activeProducts++;

    html += '<div class="fsm-kpi-grid">' +
      '<div class="fsm-kpi-card"><div class="fsm-kpi-label">Products</div><div class="fsm-kpi-value">' + products.length + '</div>' +
        '<div class="fsm-kpi-sub">' + activeProducts + ' active' + (productsLoaded ? '' : ' · loading...') + '</div></div>' +
      '<div class="fsm-kpi-card"><div class="fsm-kpi-label">Units on hand</div><div class="fsm-kpi-value">' + escapeHtml(formatPlainNumber(inventoryStats.totalUnits)) + '</div>' +
        '<div class="fsm-kpi-sub">' + inventoryStats.lowAlertCount + ' low-stock alert' + (inventoryStats.lowAlertCount === 1 ? '' : 's') + ' · ' + inventoryStats.outOfStockProducts + ' out of stock</div></div>' +
      '<div class="fsm-kpi-card"><div class="fsm-kpi-label">Stock value</div><div class="fsm-kpi-value">' + escapeHtml(formatMoney(inventoryStats.stockValue)) + '</div>' +
        '<div class="fsm-kpi-sub">At cost price where set, otherwise sale price</div></div>' +
      '<div class="fsm-kpi-card"><div class="fsm-kpi-label">Open invoices</div><div class="fsm-kpi-value">' + invoiceStats.openCount + '</div>' +
        '<div class="fsm-kpi-sub">' + escapeHtml(formatMoney(invoiceStats.openTotal)) + ' issued · ' + escapeHtml(formatMoney(invoiceStats.paidThisMonth)) + ' paid this month</div></div>' +
    '</div>';

    var alerts = lowStockAlertRows();
    var alertHtml = '';
    if (!alerts.length) {
      alertHtml = '<p class="fsm-hint">No low-stock alerts. Set a reorder level on a stock row in the Inventory tab to watch it here.</p>';
    } else {
      for (var a = 0; a < alerts.length && a < 6; a++) {
        var alert = alerts[a];
        alertHtml += '<div class="fsm-panel-row">' +
          '<div class="fsm-panel-row-main"><div class="fsm-panel-row-title">' + escapeHtml(alert.product.name) + '</div>' +
            '<div class="fsm-panel-row-sub">' + escapeHtml(alert.warehouse.name) + ' · ' + alert.quantity + ' on hand · reorder at ' + alert.reorderLevel + '</div></div>' +
          stockStatusChipHtml(alert.status) +
          (canWrite() ? '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="adjust-stock" data-product-id="' + escAttr(alert.product.id) + '" data-warehouse-id="' + escAttr(alert.warehouse.id) + '">Adjust</button>' : '') +
        '</div>';
      }
    }

    var recentInvoicesHtml = '';
    for (var r = 0; r < invoices.length && r < 5; r++) {
      var invoice = invoices[r];
      recentInvoicesHtml += '<div class="fsm-panel-row">' +
        '<div class="fsm-panel-row-main">' +
          '<button type="button" class="fsm-link-btn" data-act="view-invoice" data-id="' + escAttr(invoice.id) + '">' +
            '<div class="fsm-panel-row-title">' + escapeHtml(invoice.invoiceNumber || 'Invoice') + ' · ' + escapeHtml(invoiceCustomerLabel(invoice)) + '</div>' +
          '</button>' +
          '<div class="fsm-panel-row-sub">' + escapeHtml(formatDateLabel(invoice.date) || 'No date') + ' · ' + escapeHtml(formatMoney(invoice.total, invoice.currency)) + '</div>' +
        '</div>' + invoiceStatusChipHtml(invoice.status) +
      '</div>';
    }
    if (!recentInvoicesHtml) recentInvoicesHtml = '<p class="fsm-hint">' + (invoicesLoading ? 'Loading invoices...' : 'No invoices yet. Create one from the Invoices tab.') + '</p>';

    var recentMovementsHtml = '';
    for (var m = 0; m < DB.stockMovements.length && m < 5; m++) {
      recentMovementsHtml += movementRowHtml(DB.stockMovements[m]);
    }
    if (!recentMovementsHtml) recentMovementsHtml = '<p class="fsm-hint">No stock movements yet.</p>';

    var warehouseHtml = '';
    for (var w = 0; w < DB.warehouses.length; w++) {
      var warehouse = DB.warehouses[w];
      var usage = warehouseStockUsage(warehouse.id);
      warehouseHtml += '<div class="fsm-panel-row">' +
        '<div class="fsm-panel-row-main"><div class="fsm-panel-row-title">' + escapeHtml(warehouse.name) + '</div>' +
          '<div class="fsm-panel-row-sub">' + usage.entries + ' product' + (usage.entries === 1 ? '' : 's') + ' with stock · ' + escapeHtml(formatUnits(usage.units)) + '</div></div>' +
      '</div>';
    }
    if (!warehouseHtml) warehouseHtml = '<p class="fsm-hint">No warehouses defined yet. Add one in the Definitions tab.</p>';

    html += '<div class="fsm-overview-grid">' +
      '<div class="fsm-card"><div class="fsm-card-head"><div><h2 class="fsm-card-title">Low stock alerts</h2><p class="fsm-hint">Rows at or below their reorder level.</p></div></div><div class="fsm-panel-list">' + alertHtml + '</div></div>' +
      '<div class="fsm-card"><div class="fsm-card-head"><div><h2 class="fsm-card-title">Recent invoices</h2><p class="fsm-hint">Newest first from ' + escapeHtml(invoicesType()) + '.</p></div></div><div class="fsm-panel-list">' + recentInvoicesHtml + '</div></div>' +
      '<div class="fsm-card"><div class="fsm-card-head"><div><h2 class="fsm-card-title">Stock by warehouse</h2><p class="fsm-hint">Units currently on hand per warehouse.</p></div></div><div class="fsm-panel-list">' + warehouseHtml + '</div></div>' +
      '<div class="fsm-card"><div class="fsm-card-head"><div><h2 class="fsm-card-title">Recent stock movements</h2><p class="fsm-hint">Invoice deductions, returns and adjustments.</p></div></div><div class="fsm-panel-list">' + recentMovementsHtml + '</div></div>' +
    '</div>';

    if (products.length === 0 && DB.warehouses.length === 0 && invoices.length === 0) {
      html += '<div class="fsm-card fsm-mt16">' +
        '<div class="fsm-card-head"><div><h2 class="fsm-card-title">Getting started</h2><p class="fsm-hint">Four steps to a working furniture store.</p></div></div>' +
        '<ol class="fsm-steps">' +
          '<li><strong>Add definitions</strong> - warehouses and shops/locations in the Definitions tab.</li>' +
          '<li><strong>Add products</strong> - create the catalog in the Products tab (stored as ' + escapeHtml(productsType()) + ' objects).</li>' +
          '<li><strong>Receive stock</strong> - set quantities per warehouse in the Inventory tab.</li>' +
          '<li><strong>Invoice</strong> - create an invoice, add products, then Save &amp; issue to deduct stock automatically.</li>' +
        '</ol>' +
      '</div>';
    }
    container.innerHTML = html;
  }

  /* ══════════════════════════════════════════════════════════════════
     Render: products
     ══════════════════════════════════════════════════════════════════ */

  function renderProductsArea() {
    refreshProductCategoryOptions();
    renderProductsSummary();
    renderProductsList();
  }

  function refreshProductCategoryOptions() {
    var select = el('fsm-product-category');
    if (!select) return;
    var categories = productCategories();
    var current = productFilter.category;
    if (current !== 'all' && categories.indexOf(current) === -1 && productsLoaded) {
      productFilter.category = 'all';
      current = 'all';
    }
    var html = '<option value="all">All categories</option>';
    for (var i = 0; i < categories.length; i++) {
      html += '<option value="' + escAttr(categories[i]) + '"' + (categories[i] === current ? ' selected' : '') + '>' + escapeHtml(categories[i]) + '</option>';
    }
    select.innerHTML = html;
    select.value = current;
  }

  function renderProductsSummary() {
    var box = el('fsm-products-summary');
    if (!box) return;
    if (productsLoading && !productsLoaded) { box.textContent = 'Loading products from ' + productsType() + '...'; return; }
    var visible = filteredProducts();
    var inventoryStats = computeInventoryStats();
    var parts = [
      products.length + ' product' + (products.length === 1 ? '' : 's'),
      escapeHtml(formatPlainNumber(inventoryStats.totalUnits)) + ' units on hand',
      inventoryStats.lowStockProducts + ' low',
      inventoryStats.outOfStockProducts + ' out of stock'
    ];
    if (visible.length !== products.length) parts.push(visible.length + ' match the filters');
    box.innerHTML = parts.join(' · ');
  }

  function renderProductsList() {
    var container = el('fsm-products-list');
    if (!container) return;
    if (productsLoadError) {
      container.innerHTML = cmsErrorAlertHtml('products', productsLoadError);
      return;
    }
    if (!productsLoaded) {
      container.innerHTML = '<div class="fsm-empty"><div class="fsm-empty-title">Loading products...</div><div class="fsm-empty-sub">Reading ' + escapeHtml(productsType()) + ' from the CMS.</div></div>';
      return;
    }
    var visible = filteredProducts();
    if (!products.length) {
      container.innerHTML = emptyStateHtml(
        'No products yet',
        'Create your first product to start tracking stock and invoicing. Products are stored as ' + productsType() + ' objects in the CMS.',
        canWrite() ? '<button type="button" class="fsm-btn fsm-btn-primary" data-act="new-product">+ New product</button>' : ''
      );
      return;
    }
    if (!visible.length) {
      container.innerHTML = emptyStateHtml('No products match the filters', 'Try a different search, category or stock level.');
      return;
    }
    var html = '';
    for (var i = 0; i < visible.length; i++) html += productRowHtml(visible[i]);
    container.innerHTML = html;
  }

  function productRowHtml(product) {
    var summary = productStockSummary(product.id);
    var stockClass = summary.outOfStock ? 'fsm-chip-danger' : (summary.hasLow ? 'fsm-chip-warn' : 'fsm-chip-ok');
    var stockText = summary.outOfStock ? 'Out of stock' : (summary.hasLow ? 'Low stock' : 'In stock');
    var metaParts = [];
    if (product.sku) metaParts.push('SKU ' + product.sku);
    if (product.category) metaParts.push(product.category);
    if (!product.active) metaParts.push('Inactive');
    var breakdown = warehouseBreakdownText(summary.parts);
    var actions = '';
    if (canWrite()) {
      actions = '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="adjust-stock" data-product-id="' + escAttr(product.id) + '">Adjust stock</button>' +
        '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="edit-product" data-id="' + escAttr(product.id) + '">Edit</button>' +
        '<button type="button" class="fsm-btn fsm-btn-danger fsm-btn-sm" data-act="delete-product" data-id="' + escAttr(product.id) + '">Delete</button>';
    }
    var initial = str(product.name).charAt(0).toUpperCase() || 'P';
    return '' +
      '<article class="fsm-product-row">' +
        '<div class="fsm-product-main">' +
          '<span class="fsm-product-badge" aria-hidden="true">' + escapeHtml(initial) + '</span>' +
          '<div class="fsm-product-text">' +
            '<div class="fsm-product-name">' + escapeHtml(product.name) +
              (product.active ? '' : ' <span class="fsm-chip">Inactive</span>') +
            '</div>' +
            (metaParts.length ? '<div class="fsm-product-meta">' + escapeHtml(metaParts.join(' · ')) + '</div>' : '') +
            (product.description ? '<div class="fsm-product-desc">' + escapeHtml(product.description) + '</div>' : '') +
          '</div>' +
        '</div>' +
        '<div class="fsm-product-side">' +
          '<div class="fsm-product-money">' +
            '<div class="fsm-product-price">' + escapeHtml(formatMoney(product.unitPrice, product.currency)) + '</div>' +
            '<div class="fsm-product-stock"><span class="fsm-chip ' + stockClass + '">' + stockText + '</span> ' +
              escapeHtml(formatUnits(summary.total)) + (breakdown ? ' · ' + escapeHtml(breakdown) : '') +
            '</div>' +
          '</div>' +
          (actions ? '<div class="fsm-row-actions">' + actions + '</div>' : '') +
        '</div>' +
      '</article>';
  }

  /* ══════════════════════════════════════════════════════════════════
     Render: inventory & movements
     ══════════════════════════════════════════════════════════════════ */

  function renderInventoryArea() {
    refreshInventoryWarehouseOptions();
    renderInventorySummary();
    renderInventoryTable();
    renderMovementsList();
  }

  function refreshInventoryWarehouseOptions() {
    var select = el('fsm-inventory-warehouse');
    if (!select) return;
    var current = inventoryFilter.warehouseId;
    if (current !== 'all' && !warehouseById(current)) {
      inventoryFilter.warehouseId = 'all';
      current = 'all';
    }
    var options = [{ value: 'all', label: 'All warehouses' }];
    for (var i = 0; i < DB.warehouses.length; i++) {
      options.push({ value: DB.warehouses[i].id, label: DB.warehouses[i].name + (DB.warehouses[i].active ? '' : ' (inactive)') });
    }
    select.innerHTML = selectOptionsHtml(options, current);
    select.value = current;
  }

  function renderInventorySummary() {
    var box = el('fsm-inventory-summary');
    if (!box) return;
    var rows = buildInventoryRows({ warehouseId: inventoryFilter.warehouseId, search: inventoryFilter.search, lowOnly: inventoryFilter.lowOnly });
    var totalUnits = 0;
    var lowCount = 0;
    var outCount = 0;
    for (var i = 0; i < rows.length; i++) {
      totalUnits += rows[i].quantity;
      if (rows[i].status === 'low') lowCount++;
      if (rows[i].status === 'out') outCount++;
    }
    box.textContent = rows.length + ' stock row' + (rows.length === 1 ? '' : 's') + ' · ' + escapeHtml(formatPlainNumber(totalUnits)) + ' units on hand' +
      (lowCount ? ' · ' + lowCount + ' low' : '') + (outCount ? ' · ' + outCount + ' out' : '');
  }

  function renderInventoryTable() {
    var container = el('fsm-inventory-table');
    if (!container) return;
    if (!products.length) {
      container.innerHTML = emptyStateHtml(
        'No products to track',
        'Add products first; stock is tracked for every product and warehouse combination.',
        canWrite() ? '<button type="button" class="fsm-btn fsm-btn-primary" data-act="new-product">+ New product</button>' : ''
      );
      return;
    }
    if (!DB.warehouses.length) {
      container.innerHTML = emptyStateHtml(
        'No warehouses defined',
        'Add a warehouse in Definitions to start recording stock.',
        '<button type="button" class="fsm-btn fsm-btn-ghost" data-act="tab" data-tab="definitions">Open Definitions</button>'
      );
      return;
    }
    var rows = buildInventoryRows({ warehouseId: inventoryFilter.warehouseId, search: inventoryFilter.search, lowOnly: inventoryFilter.lowOnly });
    if (!rows.length) {
      container.innerHTML = emptyStateHtml('No stock rows match the filters', 'Try a different warehouse, search or clear the low-stock filter.');
      return;
    }
    var html = '<div class="fsm-table">' +
      '<div class="fsm-grid fsm-grid-inventory fsm-grid-head"><span>Product</span><span>Warehouse</span><span>On hand</span><span>Reorder level</span><span>Status</span><span></span></div>';
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      html += '<div class="fsm-grid fsm-grid-inventory fsm-grid-row">' +
        '<div class="fsm-cell-main" data-label="Product">' + escapeHtml(row.product.name) +
          (row.product.sku ? '<div class="fsm-cell-sub">' + escapeHtml(row.product.sku) + '</div>' : '') + '</div>' +
        '<div class="fsm-cell-text" data-label="Warehouse">' + escapeHtml(row.warehouse.name) + '</div>' +
        '<div class="fsm-qty" data-label="On hand">' + escapeHtml(formatPlainNumber(row.quantity)) + '</div>' +
        '<div class="fsm-cell-text" data-label="Reorder level">' + (row.reorderLevel > 0 ? escapeHtml(formatPlainNumber(row.reorderLevel)) : '-') + '</div>' +
        '<div data-label="Status">' + stockStatusChipHtml(row.status) + '</div>' +
        '<div class="fsm-grid-action">' +
          (canWrite() ? '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="adjust-stock" data-product-id="' + escAttr(row.product.id) + '" data-warehouse-id="' + escAttr(row.warehouse.id) + '">Adjust</button>' : '') +
        '</div>' +
      '</div>';
    }
    html += '</div>';
    container.innerHTML = html;
  }

  function movementRowHtml(movement) {
    var delta = roundQuantity(toFiniteNumber(movement.delta, 0));
    var deltaClass = delta >= 0 ? 'is-plus' : 'is-minus';
    var deltaText = (delta >= 0 ? '+' : '') + delta;
    var metaParts = [];
    if (movement.warehouseName) metaParts.push(movement.warehouseName);
    if (movement.reason) metaParts.push(movement.reason);
    metaParts.push(formatDateTimeLabel(movement.at));
    if (movement.userName) metaParts.push(movement.userName);
    return '<div class="fsm-movement-row">' +
      '<div class="fsm-movement-main">' +
        '<div class="fsm-movement-title">' + escapeHtml(movement.productName) + (movement.sku ? ' <span class="fsm-cell-sub">' + escapeHtml(movement.sku) + '</span>' : '') + '</div>' +
        '<div class="fsm-movement-meta">' + escapeHtml(metaParts.join(' · ')) + '</div>' +
      '</div>' +
      '<div class="fsm-movement-delta ' + deltaClass + '">' + escapeHtml(deltaText) + ' · now ' + escapeHtml(formatPlainNumber(movement.quantityAfter)) + '</div>' +
    '</div>';
  }

  function renderMovementsList() {
    var container = el('fsm-movements-list');
    if (!container) return;
    if (!DB.stockMovements.length) {
      container.innerHTML = '<p class="fsm-hint">No stock movements recorded yet. Adjust stock or issue an invoice to see movements here.</p>';
      return;
    }
    var html = '';
    for (var i = 0; i < DB.stockMovements.length && i < 40; i++) html += movementRowHtml(DB.stockMovements[i]);
    if (DB.stockMovements.length > 40) {
      html += '<p class="fsm-hint">Showing the 40 most recent movements. The full log keeps the last ' + STOCK_MOVEMENT_LIMIT + '.</p>';
    }
    container.innerHTML = html;
  }

  /* ══════════════════════════════════════════════════════════════════
     Render: invoices
     ══════════════════════════════════════════════════════════════════ */

  function renderInvoicesArea() {
    renderInvoicesSummary();
    renderInvoicesList();
  }

  function renderInvoicesSummary() {
    var box = el('fsm-invoices-summary');
    if (!box) return;
    if (invoicesLoading && !invoicesLoaded) { box.textContent = 'Loading invoices from ' + invoicesType() + '...'; return; }
    var visible = filteredInvoices();
    var stats = computeInvoiceStats();
    var parts = [
      invoices.length + ' invoice' + (invoices.length === 1 ? '' : 's'),
      stats.draftCount + ' draft' + (stats.draftCount === 1 ? '' : 's'),
      stats.openCount + ' issued · ' + escapeHtml(formatMoney(stats.openTotal)) + ' open'
    ];
    if (visible.length !== invoices.length) parts.push(visible.length + ' match the filters');
    box.innerHTML = parts.join(' · ');
  }

  function renderInvoicesList() {
    var container = el('fsm-invoices-list');
    if (!container) return;
    if (invoicesLoadError) {
      container.innerHTML = cmsErrorAlertHtml('invoices', invoicesLoadError);
      return;
    }
    if (!invoicesLoaded) {
      container.innerHTML = '<div class="fsm-empty"><div class="fsm-empty-title">Loading invoices...</div><div class="fsm-empty-sub">Reading ' + escapeHtml(invoicesType()) + ' from the CMS.</div></div>';
      return;
    }
    if (!invoices.length) {
      container.innerHTML = emptyStateHtml(
        'No invoices yet',
        'Create an invoice, add products, then issue it to deduct the sold quantities from warehouse stock. Invoices are stored as ' + invoicesType() + ' objects.',
        canWrite() && products.length ? '<button type="button" class="fsm-btn fsm-btn-primary" data-act="new-invoice">+ New invoice</button>' : ''
      );
      return;
    }
    var visible = filteredInvoices();
    if (!visible.length) {
      container.innerHTML = emptyStateHtml('No invoices match the filters', 'Try a different search or status.');
      return;
    }
    var html = '';
    for (var i = 0; i < visible.length; i++) html += invoiceRowHtml(visible[i]);
    container.innerHTML = html;
  }

  function invoiceRowHtml(invoice) {
    var metaParts = [invoiceCustomerLabel(invoice)];
    if (invoice.date) metaParts.push(formatDateLabel(invoice.date));
    var shopText = invoice.shopName || labelForShop(invoice.shopId, '');
    if (shopText) metaParts.push(shopText);
    metaParts.push(invoice.items.length + ' item' + (invoice.items.length === 1 ? '' : 's'));
    var actions = '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="view-invoice" data-id="' + escAttr(invoice.id) + '">View</button>';
    if (canWrite()) {
      if (invoice.status === 'draft') {
        actions += '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="edit-invoice" data-id="' + escAttr(invoice.id) + '">Edit</button>';
        actions += '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="issue-invoice" data-id="' + escAttr(invoice.id) + '">Issue</button>';
      }
      if (invoice.status === 'issued') {
        actions += '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="pay-invoice" data-id="' + escAttr(invoice.id) + '">Mark paid</button>';
        actions += '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="void-invoice" data-id="' + escAttr(invoice.id) + '">Void</button>';
      }
      if (invoice.status === 'paid') {
        actions += '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="void-invoice" data-id="' + escAttr(invoice.id) + '">Void</button>';
      }
      actions += '<button type="button" class="fsm-btn fsm-btn-danger fsm-btn-sm" data-act="delete-invoice" data-id="' + escAttr(invoice.id) + '">Delete</button>';
    }
    return '' +
      '<article class="fsm-invoice-row">' +
        '<div class="fsm-invoice-main">' +
          '<div class="fsm-invoice-title">' + escapeHtml(invoice.invoiceNumber || 'Invoice') +
            invoiceStatusChipHtml(invoice.status) + invoiceStockChipHtml(invoice) +
          '</div>' +
          '<div class="fsm-invoice-meta">' + escapeHtml(metaParts.join(' · ')) + '</div>' +
        '</div>' +
        '<div class="fsm-invoice-side">' +
          '<div class="fsm-invoice-total">' + escapeHtml(formatMoney(invoice.total, invoice.currency)) + '</div>' +
          '<div class="fsm-row-actions">' + actions + '</div>' +
        '</div>' +
      '</article>';
  }

  /* ══════════════════════════════════════════════════════════════════
     Render: definitions & settings
     ══════════════════════════════════════════════════════════════════ */

  function renderDefinitionsBody() {
    var container = el('fsm-definitions-body');
    if (!container) return;
    var html = '';

    html += '<div class="fsm-card fsm-def-section">' +
      '<div class="fsm-card-head">' +
        '<div><h2 class="fsm-card-title">Warehouses</h2>' +
          '<p class="fsm-hint">Definitions stored with this tool. Stock is tracked for every product and warehouse combination.</p></div>' +
        (canWrite() ? '<button type="button" class="fsm-btn fsm-btn-primary fsm-btn-sm" data-act="new-warehouse">+ Add warehouse</button>' : '') +
      '</div>';
    if (!DB.warehouses.length) {
      html += '<div class="fsm-empty"><div class="fsm-empty-title">No warehouses yet</div><div class="fsm-empty-sub">Add a warehouse to start tracking stock per location.</div>' +
        (canWrite() ? '<div class="fsm-empty-actions"><button type="button" class="fsm-btn fsm-btn-primary" data-act="new-warehouse">+ Add warehouse</button></div>' : '') + '</div>';
    } else {
      html += '<div class="fsm-def-list">';
      for (var i = 0; i < DB.warehouses.length; i++) {
        var warehouse = DB.warehouses[i];
        var usage = warehouseStockUsage(warehouse.id);
        var metaParts = [];
        if (warehouse.code) metaParts.push('Code ' + warehouse.code);
        metaParts.push(usage.entries + ' product' + (usage.entries === 1 ? '' : 's') + ' with stock');
        metaParts.push(formatUnits(usage.units));
        html += '<div class="fsm-def-row">' +
          '<div class="fsm-def-main">' +
            '<div class="fsm-def-name">' + escapeHtml(warehouse.name) +
              (warehouse.isDefault ? ' <span class="fsm-chip fsm-chip-primary">Default</span>' : '') +
              (warehouse.active ? '' : ' <span class="fsm-chip">Inactive</span>') +
            '</div>' +
            '<div class="fsm-def-meta">' + escapeHtml(metaParts.join(' · ')) + '</div>' +
            (warehouse.address ? '<div class="fsm-def-note">' + escapeHtml(warehouse.address) + '</div>' : '') +
            (warehouse.note ? '<div class="fsm-def-note">' + escapeHtml(warehouse.note) + '</div>' : '') +
          '</div>' +
          '<div class="fsm-row-actions">' +
            (canWrite() && !warehouse.isDefault ? '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="default-warehouse" data-id="' + escAttr(warehouse.id) + '">Make default</button>' : '') +
            (canWrite() ? '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="edit-warehouse" data-id="' + escAttr(warehouse.id) + '">Edit</button>' : '') +
            (canWrite() ? '<button type="button" class="fsm-btn fsm-btn-danger fsm-btn-sm" data-act="delete-warehouse" data-id="' + escAttr(warehouse.id) + '">Delete</button>' : '') +
          '</div>' +
        '</div>';
      }
      html += '</div>';
    }
    html += '</div>';

    html += '<div class="fsm-card fsm-def-section">' +
      '<div class="fsm-card-head">' +
        '<div><h2 class="fsm-card-title">Shops and locations</h2>' +
          '<p class="fsm-hint">Definitions stored with this tool. Invoices reference a shop - the shop name is snapshotted on each invoice.</p></div>' +
        (canWrite() ? '<button type="button" class="fsm-btn fsm-btn-primary fsm-btn-sm" data-act="new-shop">+ Add shop</button>' : '') +
      '</div>';
    if (!DB.shops.length) {
      html += '<div class="fsm-empty"><div class="fsm-empty-title">No shops yet</div><div class="fsm-empty-sub">Add the shop or showroom locations that invoices are billed from.</div>' +
        (canWrite() ? '<div class="fsm-empty-actions"><button type="button" class="fsm-btn fsm-btn-primary" data-act="new-shop">+ Add shop</button></div>' : '') + '</div>';
    } else {
      html += '<div class="fsm-def-list">';
      for (var j = 0; j < DB.shops.length; j++) {
        var shop = DB.shops[j];
        var shopMeta = [];
        if (shop.code) shopMeta.push('Code ' + shop.code);
        if (shop.phone) shopMeta.push(shop.phone);
        html += '<div class="fsm-def-row">' +
          '<div class="fsm-def-main">' +
            '<div class="fsm-def-name">' + escapeHtml(shop.name) +
              (shop.isDefault ? ' <span class="fsm-chip fsm-chip-primary">Default</span>' : '') +
              (shop.active ? '' : ' <span class="fsm-chip">Inactive</span>') +
            '</div>' +
            (shopMeta.length ? '<div class="fsm-def-meta">' + escapeHtml(shopMeta.join(' · ')) + '</div>' : '') +
            (shop.address ? '<div class="fsm-def-note">' + escapeHtml(shop.address) + '</div>' : '') +
            (shop.note ? '<div class="fsm-def-note">' + escapeHtml(shop.note) + '</div>' : '') +
          '</div>' +
          '<div class="fsm-row-actions">' +
            (canWrite() && !shop.isDefault ? '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="default-shop" data-id="' + escAttr(shop.id) + '">Make default</button>' : '') +
            (canWrite() ? '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="edit-shop" data-id="' + escAttr(shop.id) + '">Edit</button>' : '') +
            (canWrite() ? '<button type="button" class="fsm-btn fsm-btn-danger fsm-btn-sm" data-act="delete-shop" data-id="' + escAttr(shop.id) + '">Delete</button>' : '') +
          '</div>' +
        '</div>';
      }
      html += '</div>';
    }
    html += '</div>';
    container.innerHTML = html;
  }

  function cmsConfigSnippetText() {
    return JSON.stringify([
      { mainObjectType: productsType(), role: 'editor', scope: productsScope() },
      { mainObjectType: invoicesType(), role: 'editor', scope: invoicesScope() }
    ], null, 2);
  }

  function renderSettingsBody() {
    var container = el('fsm-settings-body');
    if (!container) return;
    var settings = DB.settings;
    var disabledAttr = canWrite() ? '' : ' disabled';
    var currencyOptions = '';
    for (var i = 0; i < CURRENCY_OPTIONS.length; i++) {
      currencyOptions += '<option value="' + CURRENCY_OPTIONS[i] + '"' + (CURRENCY_OPTIONS[i] === settings.currency ? ' selected' : '') + '>' + CURRENCY_OPTIONS[i] + '</option>';
    }
    var html = '';
    html += '<div class="fsm-card fsm-settings-section">' +
      '<div class="fsm-card-head"><div><h2 class="fsm-card-title">Store details</h2>' +
        '<p class="fsm-hint">Printed in the header and footer of exported invoices.</p></div></div>' +
      '<div class="fsm-form-grid">' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-set-store-name">Store name</label>' +
          '<input class="fsm-input" type="text" id="fsm-set-store-name" data-setting="storeName" maxlength="120" value="' + escAttr(settings.storeName) + '"' + disabledAttr + '></div>' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-set-store-tax-id">Tax or business number</label>' +
          '<input class="fsm-input" type="text" id="fsm-set-store-tax-id" data-setting="storeTaxId" maxlength="80" value="' + escAttr(settings.storeTaxId) + '"' + disabledAttr + '></div>' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-set-store-phone">Phone</label>' +
          '<input class="fsm-input" type="text" id="fsm-set-store-phone" data-setting="storePhone" maxlength="60" value="' + escAttr(settings.storePhone) + '"' + disabledAttr + '></div>' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-set-store-email">Email</label>' +
          '<input class="fsm-input" type="text" id="fsm-set-store-email" data-setting="storeEmail" maxlength="160" value="' + escAttr(settings.storeEmail) + '"' + disabledAttr + '></div>' +
      '</div>' +
      '<div class="fsm-field fsm-field-after-grid"><label class="fsm-field-label" for="fsm-set-store-address">Store address</label>' +
        '<textarea class="fsm-input" id="fsm-set-store-address" data-setting="storeAddress" rows="2" maxlength="400"' + disabledAttr + '>' + escapeHtml(settings.storeAddress) + '</textarea></div>' +
      '<div class="fsm-field"><label class="fsm-field-label" for="fsm-set-footer-note">Invoice footer note</label>' +
        '<input class="fsm-input" type="text" id="fsm-set-footer-note" data-setting="invoiceFooterNote" maxlength="400" value="' + escAttr(settings.invoiceFooterNote) + '"' + disabledAttr + '></div>' +
    '</div>';

    html += '<div class="fsm-card fsm-settings-section">' +
      '<div class="fsm-card-head"><div><h2 class="fsm-card-title">Invoicing defaults</h2>' +
        '<p class="fsm-hint">Used when a new invoice is opened. Each invoice can still change its own date, tax rate and warehouse.</p></div></div>' +
      '<div class="fsm-form-grid">' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-set-currency">Currency</label>' +
          '<select class="fsm-input fsm-select" id="fsm-set-currency" data-setting="currency"' + disabledAttr + '>' + currencyOptions + '</select></div>' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-set-tax-rate">Default tax rate (%)</label>' +
          '<input class="fsm-input" type="number" id="fsm-set-tax-rate" data-setting="taxRate" min="0" max="100" step="0.01" inputmode="decimal" value="' + escAttr(formatPlainNumber(settings.taxRate)) + '"' + disabledAttr + '></div>' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-set-invoice-prefix">Invoice number prefix</label>' +
          '<input class="fsm-input" type="text" id="fsm-set-invoice-prefix" data-setting="invoicePrefix" maxlength="12" value="' + escAttr(settings.invoicePrefix) + '"' + disabledAttr + '></div>' +
        '<div class="fsm-field"><label class="fsm-field-label" for="fsm-set-next-number">Next invoice number</label>' +
          '<input class="fsm-input" type="number" id="fsm-set-next-number" data-setting="nextInvoiceNumber" min="1" step="1" inputmode="numeric" value="' + escAttr(String(settings.nextInvoiceNumber)) + '"' + disabledAttr + '></div>' +
      '</div>' +
      '<div class="fsm-field-row fsm-field-after-grid">' +
        '<label class="fsm-check" for="fsm-set-negative-stock"><input type="checkbox" id="fsm-set-negative-stock" data-setting="allowNegativeStock"' + (settings.allowNegativeStock ? ' checked' : '') + disabledAttr + '> Allow issuing invoices when stock is not enough (negative stock)</label>' +
      '</div>' +
    '</div>';

    html += '<div class="fsm-card fsm-settings-section">' +
      '<div class="fsm-card-head"><div><h2 class="fsm-card-title">CMS object types</h2>' +
        '<p class="fsm-hint">Products and invoices are stored as separate CMS objects. This record keeps settings, warehouse and shop definitions, inventory and the stock movement log.</p></div></div>' +
      '<div class="fsm-view-grid">' +
        '<div class="fsm-view-item"><div class="fsm-view-label">Products type</div><div class="fsm-view-value"><code>' + escapeHtml(productsType()) + '</code></div></div>' +
        '<div class="fsm-view-item"><div class="fsm-view-label">Invoices type</div><div class="fsm-view-value"><code>' + escapeHtml(invoicesType()) + '</code></div></div>' +
      '</div>' +
      '<div class="fsm-hint">Set <code>allowObjectCRUD: yes</code> on this tool field and add both entries to <code>allowedObjectTypes</code>. If a type is not registered in App Designer, add "targetCollection": "private" to its entry.</div>' +
      '<pre class="fsm-cms-snippet" id="fsm-cms-config-snippet">' + escapeHtml(cmsConfigSnippetText()) + '</pre>' +
      '<div class="fsm-row-actions fsm-mt10">' +
        '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="copy-cms-config">Copy config</button>' +
        '<button type="button" class="fsm-btn fsm-btn-ghost fsm-btn-sm" data-act="reload-cms">Reload products and invoices</button>' +
      '</div>' +
    '</div>';

    container.innerHTML = html;
  }

  /* ══════════════════════════════════════════════════════════════════
     Event handling
     ══════════════════════════════════════════════════════════════════ */

  function closestWithAttribute(node, attributeName) {
    var current = node;
    while (current && current !== document) {
      if (current.getAttribute && current.getAttribute(attributeName) !== null) return current;
      current = current.parentNode;
    }
    return null;
  }

  function handleAppClick(event) {
    var actionNode = closestWithAttribute(event.target, 'data-act');
    if (!actionNode) return;
    var action = actionNode.getAttribute('data-act');
    var dataId = actionNode.getAttribute('data-id');
    var invoiceId = actionNode.getAttribute('data-invoice-id') || dataId;
    var productId = actionNode.getAttribute('data-product-id') || dataId;
    var warehouseId = actionNode.getAttribute('data-warehouse-id') || '';

    if (action === 'tab') { switchTab(actionNode.getAttribute('data-tab')); return; }
    if (action === 'modal-close') { closeModal(); return; }
    if (action === 'confirm-cancel') { closeModal(); return; }
    if (action === 'confirm-ok') {
      if (!modalContext || !modalContext.onConfirm) return;
      setModalBusy(true);
      modalContext.onConfirm();
      return;
    }
    if (action === 'new-product') { openProductModal(''); return; }
    if (action === 'edit-product') { openProductModal(dataId); return; }
    if (action === 'delete-product') { requestDeleteProduct(dataId); return; }
    if (action === 'product-save') { saveProductFromModal(); return; }
    if (action === 'adjust-stock') { openStockAdjustModal(productId, warehouseId); return; }
    if (action === 'adjust-save') { saveStockAdjustment(); return; }
    if (action === 'new-invoice') { openInvoiceEditor(''); return; }
    if (action === 'edit-invoice') { closeModal(); openInvoiceEditor(dataId); return; }
    if (action === 'view-invoice') { openInvoiceView(dataId); return; }
    if (action === 'issue-invoice') { closeModal(); requestIssueInvoice(dataId); return; }
    if (action === 'pay-invoice') { requestMarkInvoicePaid(dataId); return; }
    if (action === 'void-invoice') { requestVoidInvoice(dataId); return; }
    if (action === 'delete-invoice') { requestDeleteInvoice(dataId); return; }
    if (action === 'invoice-export') { exportInvoicePdf(invoiceId); return; }
    if (action === 'invoice-edit') { closeModal(); openInvoiceEditor(invoiceId); return; }
    if (action === 'invoice-issue') { closeModal(); requestIssueInvoice(invoiceId); return; }
    if (action === 'invoice-pay') { requestMarkInvoicePaid(invoiceId); return; }
    if (action === 'invoice-void') { requestVoidInvoice(invoiceId); return; }
    if (action === 'invoice-delete') { requestDeleteInvoice(invoiceId); return; }
    if (action === 'invoice-add-line') {
      if (!pendingInvoiceDraft) return;
      pendingInvoiceDraft.lines.push({ productId: '', productName: '', sku: '', quantity: 1, unitPrice: 0 });
      renderInvoiceLines();
      return;
    }
    if (action === 'invoice-remove-line') {
      if (!pendingInvoiceDraft) return;
      var index = parseInt(actionNode.getAttribute('data-index'), 10);
      if (isNaN(index) || !pendingInvoiceDraft.lines[index]) return;
      pendingInvoiceDraft.lines.splice(index, 1);
      if (!pendingInvoiceDraft.lines.length) pendingInvoiceDraft.lines.push({ productId: '', productName: '', sku: '', quantity: 1, unitPrice: 0 });
      renderInvoiceLines();
      return;
    }
    if (action === 'invoice-save-draft') { saveInvoiceFromEditor(false); return; }
    if (action === 'invoice-save-issue') { saveInvoiceFromEditor(true); return; }
    if (action === 'new-warehouse') { openWarehouseModal(''); return; }
    if (action === 'edit-warehouse') { openWarehouseModal(dataId); return; }
    if (action === 'warehouse-save') { saveWarehouseFromModal(); return; }
    if (action === 'delete-warehouse') { requestDeleteWarehouse(dataId); return; }
    if (action === 'default-warehouse') { setDefaultWarehouse(dataId); return; }
    if (action === 'new-shop') { openShopModal(''); return; }
    if (action === 'edit-shop') { openShopModal(dataId); return; }
    if (action === 'shop-save') { saveShopFromModal(); return; }
    if (action === 'delete-shop') { requestDeleteShop(dataId); return; }
    if (action === 'default-shop') { setDefaultShop(dataId); return; }
    if (action === 'retry-products') { loadProducts(function () { renderAll(); }); return; }
    if (action === 'retry-invoices') { loadInvoices(function () { renderAll(); }); return; }
    if (action === 'reload-cms') {
      notify('Reloading products and invoices...', 'info');
      reloadAllCmsData(function () { renderAll(); notify('Products and invoices reloaded from the CMS.', 'success'); });
      return;
    }
    if (action === 'copy-cms-config') {
      var snippetElement = el('fsm-cms-config-snippet');
      copyTextWithFallback(snippetElement ? snippetElement.textContent : cmsConfigSnippetText(), 'CMS config copied.');
      return;
    }
  }

  function handleAppInput(event) {
    var target = event.target;
    if (!target) return;
    var targetId = target.id || '';
    if (targetId === 'fsm-product-search') {
      productFilter.search = target.value;
      renderProductsSummary();
      renderProductsList();
      return;
    }
    if (targetId === 'fsm-inventory-search') {
      inventoryFilter.search = target.value;
      renderInventorySummary();
      renderInventoryTable();
      return;
    }
    if (targetId === 'fsm-invoice-search') {
      invoiceFilter.search = target.value;
      renderInvoicesSummary();
      renderInvoicesList();
      return;
    }
    if (target.hasAttribute && target.hasAttribute('data-setting')) {
      var settingField = target.getAttribute('data-setting');
      if (target.type === 'checkbox') DB.settings[settingField] = !!target.checked;
      else DB.settings[settingField] = target.value;
      schedulePersist();
      return;
    }
    if (target.hasAttribute && target.hasAttribute('data-invoice-field')) {
      updateInvoiceDraftFieldFromControl(target);
      return;
    }
    if (target.hasAttribute && target.hasAttribute('data-line-field')) {
      updateInvoiceLineFromControl(target);
      return;
    }
    if (targetId === 'fsm-adj-quantity' || targetId === 'fsm-adj-reorder' || targetId === 'fsm-adj-reason') {
      updateStockAdjustPreview();
    }
  }

  function handleAppChange(event) {
    var target = event.target;
    if (!target) return;
    var targetId = target.id || '';
    if (targetId === 'fsm-product-category') { productFilter.category = target.value; renderProductsSummary(); renderProductsList(); return; }
    if (targetId === 'fsm-product-stock-filter') { productFilter.stock = target.value; renderProductsSummary(); renderProductsList(); return; }
    if (targetId === 'fsm-invoice-status') { invoiceFilter.status = target.value; renderInvoicesSummary(); renderInvoicesList(); return; }
    if (targetId === 'fsm-inventory-warehouse') { inventoryFilter.warehouseId = target.value; renderInventorySummary(); renderInventoryTable(); return; }
    if (targetId === 'fsm-inventory-low-only') { inventoryFilter.lowOnly = !!target.checked; renderInventorySummary(); renderInventoryTable(); return; }
    if (target.hasAttribute && target.hasAttribute('data-setting')) {
      applySettingsFieldChange(target);
      return;
    }
    if (target.hasAttribute && target.hasAttribute('data-invoice-field')) {
      updateInvoiceDraftFieldFromControl(target);
      return;
    }
    if (target.hasAttribute && target.hasAttribute('data-line-field')) {
      updateInvoiceLineFromControl(target);
      return;
    }
    if (targetId === 'fsm-adj-warehouse') { updateStockAdjustPreview(); return; }
    if (targetId === 'fsm-adj-mode') {
      var quantityInput = el('fsm-adj-quantity');
      var warehouseSelect = el('fsm-adj-warehouse');
      if (quantityInput && modalContext && modalContext.type === 'adjust') {
        if (target.value === 'set') {
          quantityInput.value = formatPlainNumber(getStockQuantity(modalContext.productId, warehouseSelect ? warehouseSelect.value : ''));
        } else {
          quantityInput.value = '1';
        }
      }
      updateStockAdjustPreview();
      return;
    }
  }

  function applySettingsFieldChange(control) {
    var field = control.getAttribute('data-setting');
    if (field === 'currency') {
      DB.settings.currency = normalizeCurrency(control.value);
      control.value = DB.settings.currency;
    } else if (field === 'taxRate') {
      DB.settings.taxRate = clampNumber(control.value, 0, 100);
      control.value = formatPlainNumber(DB.settings.taxRate);
    } else if (field === 'nextInvoiceNumber') {
      var nextValue = Math.max(1, Math.floor(toFiniteNumber(control.value, 1)) || 1);
      DB.settings.nextInvoiceNumber = nextValue;
      control.value = String(nextValue);
    } else if (field === 'invoicePrefix') {
      var prefix = str(control.value).toUpperCase().slice(0, 12) || 'INV';
      DB.settings.invoicePrefix = prefix;
      control.value = prefix;
    } else if (field === 'allowNegativeStock') {
      DB.settings.allowNegativeStock = !!control.checked;
    } else {
      DB.settings[field] = str(control.value).slice(0, 400);
    }
    persistNow();
  }

  function handleDocumentKeydown(event) {
    if (event.key !== 'Escape') return;
    var overlay = el('fsm-modal-overlay');
    if (overlay && !overlay.hidden) {
      if (modalContext && modalContext.busy) return;
      closeModal();
    }
  }

  function copyTextWithFallback(text, successMessage) {
    function succeed() { notify(successMessage || 'Copied.', 'success'); }
    function fallbackCopy() {
      try {
        var area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', 'readonly');
        area.style.position = 'fixed';
        area.style.left = '-9999px';
        document.body.appendChild(area);
        if (area.select) area.select();
        var copied = false;
        if (document.execCommand) { try { copied = document.execCommand('copy'); } catch (error) { copied = false; } }
        document.body.removeChild(area);
        if (copied) { succeed(); return; }
      } catch (error) { /* fall through to the manual hint */ }
      notify('Copy failed - select the text and copy it manually.', 'warning');
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(succeed, fallbackCopy);
        return;
      }
    } catch (error) { /* fall through */ }
    fallbackCopy();
  }

  function bindEvents() {
    var root = el('fsm-app');
    if (!root) return;
    root.addEventListener('click', handleAppClick);
    root.addEventListener('input', handleAppInput);
    root.addEventListener('change', handleAppChange);
    document.addEventListener('keydown', handleDocumentKeydown);
    var overlay = el('fsm-modal-overlay');
    if (overlay) {
      overlay.addEventListener('click', function (event) {
        if (event.target === overlay && !(modalContext && modalContext.busy)) closeModal();
      });
    }
  }

  /* ══════════════════════════════════════════════════════════════════
     Boot
     ══════════════════════════════════════════════════════════════════ */

  tool.onReady(function (value) {
    initParamCaches();
    isReadOnly = !!tool.isReadOnly();
    currentUser = getUserSafe();
    if (!hasUserApi()) identityUnavailable = true;

    DB = normalizeDatabase(value);
    activeTab = DB.ui.activeTab;
    productsLoaded = false;
    invoicesLoaded = false;

    var badge = el('fsm-build-badge');
    if (badge) badge.textContent = 'tool build ' + TOOL_BUILD;

    reportMissingMandatoryParams();
    bindEvents();
    renderAll();

    if (value === null || value === undefined || value === '') {
      stageValue();
      updateSaveChip('saved', 'Ready');
    } else {
      lastStagedJson = JSON.stringify(value);
      updateSaveChip('saved', 'Loaded');
    }

    if (currentUser && effectiveRoles().length) {
      identityUnavailable = false;
    } else if (hasUserApi()) {
      startIdentityPolling(0);
    }

    tool.onValueChange(function (incomingValue) {
      var incomingJson = JSON.stringify(incomingValue || null);
      if (incomingJson === lastStagedJson) return;
      DB = normalizeDatabase(incomingValue);
      activeTab = DB.ui.activeTab;
      lastStagedJson = incomingJson;
      renderAll();
    });

    tool.onReadonlyChange(function (readOnly) {
      isReadOnly = !!readOnly;
      renderAll();
    });

    if (typeof tool.onUserChange === 'function') {
      tool.onUserChange(function (user) {
        if (user) {
          currentUser = user;
          identityUnavailable = false;
          renderAll();
        }
      });
    }

    reloadAllCmsData(function () {
      renderAll();
      var root = el('fsm-app');
      if (root) root.setAttribute('data-ready', '1');
    });
  });

  /* ══════════════════════════════════════════════════════════════════
     Harness sample data (used only by test-harness.html)
     ══════════════════════════════════════════════════════════════════ */

  window.loadSample = function () {
    var today = todayIsoLocal();
    var sampleInventory = {};
    function stock(productId, warehouseId, quantity, reorderLevel) {
      sampleInventory[inventoryKeyFor(productId, warehouseId)] = {
        productId: productId, warehouseId: warehouseId, quantity: quantity, reorderLevel: reorderLevel, updatedAt: nowIso()
      };
    }
    stock('prod_oslo_sofa', 'wh_main', 6, 3);
    stock('prod_oslo_sofa', 'wh_north', 2, 1);
    stock('prod_nordvik_table', 'wh_main', 4, 2);
    stock('prod_nordvik_table', 'wh_north', 0, 0);
    stock('prod_berg_chair', 'wh_main', 24, 8);
    stock('prod_berg_chair', 'wh_north', 10, 4);
    stock('prod_aurora_bed', 'wh_main', 3, 4);
    stock('prod_aurora_bed', 'wh_north', 1, 0);
    stock('prod_fjord_wardrobe', 'wh_main', 2, 2);
    stock('prod_malvik_shelf', 'wh_main', 15, 5);
    stock('prod_kron_desk', 'wh_main', 7, 3);
    stock('prod_kron_desk', 'wh_north', 3, 0);
    stock('prod_luna_armchair', 'wh_main', 0, 0);
    stock('prod_luna_armchair', 'wh_north', 2, 1);

    DB = normalizeDatabase({
      version: 1,
      settings: {
        currency: 'CAD',
        taxRate: 12,
        invoicePrefix: 'INV',
        nextInvoiceNumber: 5,
        storeName: 'Harbourline Furniture Co.',
        storeAddress: '18 Harbour Road, Vancouver, BC V6B 2L4',
        storePhone: '+1 (604) 555-0123',
        storeEmail: 'sales@harbourline.example',
        storeTaxId: 'GST 12345 6789 RT0001',
        invoiceFooterNote: 'Thank you for shopping with Harbourline Furniture.',
        allowNegativeStock: false
      },
      warehouses: [
        { id: 'wh_main', name: 'Main warehouse', code: 'MAIN', address: '18 Harbour Road, Vancouver, BC', note: 'Receiving dock and main stock', isDefault: true, active: true },
        { id: 'wh_north', name: 'North annex warehouse', code: 'NORTH', address: '240 Northline Avenue, Burnaby, BC', note: 'Overflow furniture stock', isDefault: false, active: true }
      ],
      shops: [
        { id: 'shop_downtown', name: 'Downtown showroom', code: 'DWTN', address: '120 Granville Street, Vancouver, BC', phone: '+1 (604) 555-0100', note: '', isDefault: true, active: true },
        { id: 'shop_west', name: 'Westside showroom', code: 'WEST', address: '58 Marine Drive, West Vancouver, BC', phone: '+1 (604) 555-0148', note: '', isDefault: false, active: true }
      ],
      inventory: sampleInventory,
      stockMovements: [
        { id: 'mv_sample_1', at: new Date(Date.now() - 3600000 * 26).toISOString(), productId: 'prod_berg_chair', productName: 'Berg Dining Chair', sku: 'FUR-CHR-003', warehouseId: 'wh_main', warehouseName: 'Main warehouse', delta: -4, quantityBefore: 28, quantityAfter: 24, reason: 'Invoice INV-0002', kind: 'invoice', invoiceId: 'inv_sample_2', invoiceNumber: 'INV-0002', userId: 'u_ada', userName: 'Ada Owner' },
        { id: 'mv_sample_2', at: new Date(Date.now() - 3600000 * 50).toISOString(), productId: 'prod_fjord_wardrobe', productName: 'Fjord 3-Door Wardrobe', sku: 'FUR-WRD-005', warehouseId: 'wh_main', warehouseName: 'Main warehouse', delta: 4, quantityBefore: 0, quantityAfter: 4, reason: 'Delivery received', kind: 'adjust', userId: 'u_ada', userName: 'Ada Owner' },
        { id: 'mv_sample_3', at: new Date(Date.now() - 3600000 * 74).toISOString(), productId: 'prod_oslo_sofa', productName: 'Oslo 3-Seater Sofa', sku: 'FUR-SOF-001', warehouseId: 'wh_main', warehouseName: 'Main warehouse', delta: -1, quantityBefore: 7, quantityAfter: 6, reason: 'Invoice INV-0001', kind: 'invoice', invoiceId: 'inv_sample_1', invoiceNumber: 'INV-0001', userId: 'u_ada', userName: 'Ada Owner' }
      ],
      ui: { activeTab: 'overview' }
    });
    activeTab = 'overview';
    persistNow();
    if (typeof tool.requestSave === 'function') { /* mock saves on setValue */ }
    renderAll();
    loadProducts(function () { renderAll(); });
    loadInvoices(function () { renderAll(); });
    return { today: today };
  };

})();
