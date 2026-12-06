/* ── Company Profile ──
   Comprehensive company/organization data collection tool.
   Built for UniconHub CMS HTML-tool system.
────────────────────────────────────────── */

/* ── Helpers ── */
function genId() { return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7); }
function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function el(id) { return document.getElementById(id); }
function val(id) { return (el(id) || {}).value || ''; }
function setVal(id, v) { var e = el(id); if (e) e.value = v || ''; }
function parseLines(text) { return (text || '').split('\n').map(function(l){ return l.trim(); }).filter(Boolean); }
function parseCsv(text) { return (text || '').split(',').map(function(l){ return l.trim(); }).filter(Boolean); }

/* ── Section Definitions ── */
var SECTIONS = [
	{ id: 'basic',         group: 'Foundation',         icon: 'building', title: 'Basic Information',          desc: 'Core company identity and classification' },
	{ id: 'weblinks',      group: 'Foundation',         icon: 'link',     title: 'Weblinks & Social Media',    navLabel: 'Weblinks & Social', desc: 'Links, social channels and the merged company research' },
	{ id: 'research',      group: 'Foundation',         icon: 'spark',    title: 'Research Data',              navLabel: 'Research Data', desc: 'Every researched value, its source and the section it belongs to' },
	{ id: 'mission',       group: 'Foundation',         icon: 'target',   title: 'Brand & Positioning',        desc: 'Purpose, direction and how the company presents itself' },
	{ id: 'industry',      group: 'Foundation',         icon: 'factory',  title: 'Industry & Capabilities',    desc: 'Sector classification, capabilities and procurement codes' },
	{ id: 'headquarters',  group: 'Contact & Locations', icon: 'pin',     title: 'Headquarters',               desc: 'Primary business address and contact information' },
	{ id: 'offices',       group: 'Contact & Locations', icon: 'offices', title: 'Other Offices & Branches',   navLabel: 'Offices & Branches', desc: 'Additional locations, branches and satellite offices', needs: ['locations'], count: function() { return DB.otherOffices.length; } },
	{ id: 'billing',       group: 'Contact & Locations', icon: 'card',    title: 'Billing Address',            desc: 'Address used for invoicing and financial correspondence', needs: ['salesTax'] },
	{ id: 'geographic',    group: 'Contact & Locations', icon: 'globe',   title: 'Geographic Coverage',        desc: 'Areas where the business operates, used for tender matching', needs: ['coverage', 'tenders'] },
	{ id: 'contacts',      group: 'Contact & Locations', icon: 'users',   title: 'Contacts',                   desc: 'Key people and points of contact', count: function() { return DB.contacts.others.length; } },
	{ id: 'taxes',         group: 'Commercial',         icon: 'receipt',  title: 'Sales Tax Registrations',    navLabel: 'Sales Tax', desc: 'Tax numbers, rates and responsibilities', needs: ['salesTax'], count: function() { return DB.salesTaxDefinitions.length; } },
	{ id: 'invoicing',     group: 'Commercial',         icon: 'receipt',  title: 'Invoicing',                  desc: 'Payment instructions and invoice branding' },
	{ id: 'financials',    group: 'Commercial',         icon: 'chart',    title: 'Financial Standing',         desc: 'Revenue history and financial position', needs: ['financials', 'tenders', 'grants'] },
	{ id: 'documents',     group: 'Compliance',         icon: 'shield',   title: 'Documents & Certificates',   navLabel: 'Documents', desc: 'Licences, certifications, insurance and supporting documents', needs: ['compliance', 'tenders'], count: function() { return (DB.documents.certificates || []).length; } },
	{ id: 'refletters',    group: 'Compliance',         icon: 'mail',     title: 'Reference Letters',          desc: 'Recommendations from clients and partners', needs: ['portfolio', 'tenders'], count: function() { return (DB.referenceLetters || []).length; } },
	{ id: 'assets-owned',  group: 'Capacity',           icon: 'truck',    title: 'Owned Assets',               desc: 'Equipment, vehicles, facilities and other owned resources', needs: ['fleet'], count: function() { return (DB.assets.owned || []).length; } },
	{ id: 'assets-partner',group: 'Capacity',           icon: 'share',    title: 'Partner Assets',             desc: 'Resources available through partnerships and alliances', needs: ['fleet'], count: function() { return (DB.assets.partnerAccessible || []).length; } },
	{ id: 'hr',            group: 'Capacity',           icon: 'users2',   title: 'Workforce & Skills',         desc: 'Team structure, roles and expertise', needs: ['workforce'], count: function() { return (DB.humanResources.staffCapabilities || []).length; } },
	{ id: 'projects',      group: 'Experience',         icon: 'folder',   title: 'Reference Projects',         desc: 'Past projects, clients and outcomes', needs: ['portfolio', 'tenders'], count: function() { return (DB.referenceProjects || []).length; } }
];

/* ── Sections available before the profile is configured ── */
var BASIC_SECTION_IDS = ['basic', 'weblinks', 'mission'];

/* ── Profile focus areas (drive which sections are shown) ── */
var PROFILE_FOCUS_AREAS = [
	{ id: 'tenders',    label: 'Bids & tenders',        desc: 'Public procurement, RFPs, prequalification' },
	{ id: 'grants',     label: 'Grants & funding',      desc: 'Grant applications and public funding' },
	{ id: 'compliance', label: 'Certifications',        desc: 'Licences, insurance, safety and quality' },
	{ id: 'fleet',      label: 'Equipment & fleet',     desc: 'Owned and partner-accessible equipment' },
	{ id: 'locations',  label: 'Multiple locations',    desc: 'Branches, sites and satellite offices' },
	{ id: 'coverage',   label: 'Service coverage',      desc: 'Regions, cities and service radius' },
	{ id: 'salesTax',   label: 'Sales tax',             desc: 'Tax registrations and billing details' },
	{ id: 'workforce',  label: 'Workforce',             desc: 'Team capacity, roles and skills' },
	{ id: 'financials', label: 'Financial standing',    desc: 'Revenue history and financial ratios' },
	{ id: 'portfolio',  label: 'Projects & references', desc: 'Reference projects and client letters' }
];

/* ── Industries with the sections they usually need ── */
var INDUSTRIES = [
	{ id: 'construction',   label: 'Construction & Trades',              preset: ['tenders', 'compliance', 'fleet', 'workforce', 'portfolio', 'financials', 'salesTax'] },
	{ id: 'technology',     label: 'Technology & IT',                    preset: ['portfolio', 'workforce', 'compliance', 'salesTax'] },
	{ id: 'consulting',     label: 'Consulting & Professional Services', preset: ['portfolio', 'workforce', 'financials', 'salesTax'] },
	{ id: 'healthcare',     label: 'Healthcare & Life Sciences',         preset: ['compliance', 'workforce', 'salesTax'] },
	{ id: 'education',      label: 'Education & Training',               preset: ['grants', 'workforce', 'compliance'] },
	{ id: 'manufacturing',  label: 'Manufacturing',                      preset: ['tenders', 'compliance', 'fleet', 'workforce', 'portfolio', 'salesTax'] },
	{ id: 'retail',         label: 'Retail & Wholesale',                 preset: ['salesTax', 'locations'] },
	{ id: 'transportation', label: 'Transportation & Logistics',         preset: ['tenders', 'fleet', 'compliance', 'workforce', 'coverage', 'salesTax'] },
	{ id: 'energy',         label: 'Energy & Utilities',                 preset: ['tenders', 'compliance', 'fleet', 'workforce', 'portfolio', 'financials', 'salesTax'] },
	{ id: 'agriculture',    label: 'Agriculture & Food',                 preset: ['fleet', 'compliance', 'salesTax'] },
	{ id: 'hospitality',    label: 'Hospitality & Tourism',              preset: ['locations', 'workforce', 'salesTax'] },
	{ id: 'realestate',     label: 'Real Estate',                        preset: ['portfolio', 'locations', 'financials', 'salesTax'] },
	{ id: 'finance',        label: 'Finance & Insurance',                preset: ['compliance', 'workforce', 'financials'] },
	{ id: 'nonprofit',      label: 'Non-Profit & Social Services',       preset: ['grants', 'workforce', 'compliance'] },
	{ id: 'media',          label: 'Media & Communications',             preset: ['portfolio', 'workforce', 'salesTax'] },
	{ id: 'mining',         label: 'Mining & Natural Resources',         preset: ['tenders', 'compliance', 'fleet', 'workforce', 'financials', 'salesTax'] },
	{ id: 'pharma',         label: 'Pharmaceuticals & Life Sciences',    preset: ['compliance', 'workforce', 'financials', 'salesTax'] },
	{ id: 'environmental',  label: 'Environmental Services',             preset: ['tenders', 'compliance', 'fleet', 'workforce', 'portfolio', 'salesTax'] },
	{ id: 'security',       label: 'Security & Defense',                 preset: ['tenders', 'compliance', 'workforce', 'portfolio', 'salesTax'] },
	{ id: 'government',     label: 'Government & Public Sector',         preset: ['tenders', 'compliance', 'workforce', 'financials'] },
	{ id: 'other',          label: 'Other',                              preset: [] }
];

/* ── Starting templates for common profile scenarios ──
   Adding a new scenario is a data change: append one entry with the industry
   and the coverage areas it needs. No other code has to change. */
var PROFILE_TEMPLATES = [
	{ id: 'general',   label: 'General company',       desc: 'Identity, contacts and brand only',                    industry: 'other',        focus: [] },
	{ id: 'tenders',   label: 'Public tenders',        desc: 'Procurement, certifications, capacity and references', industry: 'construction', focus: ['tenders', 'compliance', 'fleet', 'workforce', 'portfolio', 'financials', 'salesTax', 'coverage'] },
	{ id: 'software',  label: 'Software / IT vendor',  desc: 'Projects, team and security documentation',            industry: 'technology',   focus: ['portfolio', 'workforce', 'compliance', 'salesTax'] },
	{ id: 'grants',    label: 'Nonprofit & grants',    desc: 'Funding, workforce and compliance evidence',           industry: 'nonprofit',    focus: ['grants', 'workforce', 'compliance', 'financials'] },
	{ id: 'healthcare',label: 'Healthcare provider',   desc: 'Certifications, workforce and tax registration',       industry: 'healthcare',   focus: ['compliance', 'workforce', 'salesTax'] }
];

/* ── Brand & positioning statements shown as editable cards ── */
var STATEMENTS = [
	{ key: 'mission', label: 'Mission statement', hint: 'Why the company exists today', icon: 'target' },
	{ key: 'vision',  label: 'Vision statement',  hint: 'What it is building toward',   icon: 'globe' },
	{ key: 'values',  label: 'Core values',       hint: 'Principles that guide decisions', icon: 'shield' },
	{ key: 'targets', label: 'Goals & targets',   hint: 'What success looks like',      icon: 'chart' },
	{ key: 'about',   label: 'About the company', hint: 'History, products and services', icon: 'building', wide: true }
];

/* ── Flexible custom data: field types and helpers ── */
var CUSTOM_FIELD_TYPES = [
	{ id: 'text',     label: 'Text' },
	{ id: 'textarea', label: 'Long text' },
	{ id: 'number',   label: 'Number' },
	{ id: 'date',     label: 'Date' },
	{ id: 'url',      label: 'Link' },
	{ id: 'email',    label: 'Email' }
];

var CURRENT_SCHEMA_VERSION = 4;
var BRAND_IMAGE_KINDS = [
	'Company logo',
	'Logo variant',
	'Product logo',
	'Invoice image',
	'Icon / favicon',
	'Hero / banner',
	'Team / office photo',
	'Product image',
	'Other'
];
var BRAND_IMAGE_KIND_ALIASES = {
	'logo': 'Logo variant',
	'brand logo': 'Logo variant',
	'logo for dark backgrounds': 'Logo variant',
	'logo for light backgrounds': 'Logo variant',
	'team photo': 'Team / office photo',
	'office photo': 'Team / office photo',
	'product photo': 'Product image',
	'invoice logo': 'Invoice image'
};
var BRAND_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
var editingStatementKey = null;

/* ── Payment methods ──
   Stored under invoicing.paymentMethods. All values are primitives, so the
   saved document stays CMS-safe (no nested arrays). */
var PAYMENT_METHOD_TYPES = [
	{ id: 'bank-transfer', label: 'Bank transfer' },
	{ id: 'interac-e-transfer', label: 'Interac e-Transfer' },
	{ id: 'credit-card-link', label: 'Credit-card payment link' },
	{ id: 'cheque', label: 'Cheque' },
	{ id: 'cash', label: 'Cash' },
	{ id: 'other', label: 'Other' }
];
var PAYMENT_METHOD_STRING_FIELDS = [
	'payeeName', 'bankName', 'accountHolder', 'accountNumber',
	'transitNumber', 'institutionNumber', 'routingNumber', 'iban', 'swift',
	'bankRegion', 'designationNumber', 'sortCode', 'bsb',
	'branchAddress', 'interacEmail', 'interacPhone', 'paymentUrl', 'chequePayableTo',
	'instructions', 'notes', 'updatedAt'
];
var PAYMENT_BANK_REGIONS = [
	{ id: 'canada', label: 'Canada' },
	{ id: 'united-states', label: 'United States' },
	{ id: 'europe', label: 'Europe (IBAN)' },
	{ id: 'united-kingdom', label: 'United Kingdom' },
	{ id: 'australia', label: 'Australia' },
	{ id: 'other', label: 'Other international' }
];
var PAYMENT_BANK_REGION_DEFAULT = 'canada';
var PAYMENT_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;
var PAYMENT_ATTACHMENT_LIMIT = 5;
var PAYMENT_METHOD_DEFAULT_CURRENCY = 'CAD';
var paymentMethodDraft = null;

function newId(prefix) {
	return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
}

function findCustomSection(sectionId) {
	var list = (DB.profile && DB.profile.customSections) || [];
	for (var i = 0; i < list.length; i++) {
		if (list[i].id === sectionId) return list[i];
	}
	return null;
}

function customFieldListFor(owner) {
	if (owner.indexOf('custom:') === 0) {
		var customSection = findCustomSection(owner.slice(7));
		if (!customSection) return [];
		if (!customSection.fields) customSection.fields = [];
		return customSection.fields;
	}
	if (!DB.profile.customFields) DB.profile.customFields = {};
	if (!DB.profile.customFields[owner]) DB.profile.customFields[owner] = [];
	return DB.profile.customFields[owner];
}

function customFieldTypeById(typeId) {
	for (var i = 0; i < CUSTOM_FIELD_TYPES.length; i++) {
		if (CUSTOM_FIELD_TYPES[i].id === typeId) return CUSTOM_FIELD_TYPES[i];
	}
	return CUSTOM_FIELD_TYPES[0];
}

/* ── Inline line icons (no external library) ── */
var ICON_PATHS = {
	building: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M9 20.5v-4h6v4M8 7.5h.01M12 7.5h.01M16 7.5h.01M8 11.5h.01M12 11.5h.01M16 11.5h.01"/>',
	target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".6"/>',
	factory: '<path d="M3.5 20.5h17M4.5 20.5V9l5 3V9l5 3V9l4.9 2.9v8.6"/><path d="M8 20.5v-4M13 20.5v-4M18 20.5v-4"/>',
	pin: '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
	offices: '<rect x="3" y="7" width="8" height="13.5" rx="1.6"/><rect x="13" y="3.5" width="8" height="17" rx="1.6"/><path d="M6 10.5h2M6 14h2M16 7h2M16 10.5h2M16 14h2"/>',
	card: '<rect x="2.8" y="5" width="18.4" height="14" rx="2.4"/><path d="M2.8 10h18.4M6.5 15h3.5"/>',
	globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.5 2.5 3.8 5.6 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.6-3.8-9S9.5 5.5 12 3Z"/>',
	users: '<circle cx="9" cy="8" r="3.4"/><path d="M2.8 20.2a6.2 6.2 0 0 1 12.4 0"/><path d="M15.5 5.2a3.4 3.4 0 0 1 0 5.6M17.2 14.6a6.2 6.2 0 0 1 4 5.6"/>',
	users2: '<circle cx="12" cy="8" r="3.4"/><path d="M5.8 20.2a6.2 6.2 0 0 1 12.4 0"/><path d="M5 6.4a3 3 0 0 1 0 4.6M19 6.4a3 3 0 0 0 0 4.6"/>',
	link: '<path d="M9.6 14.4a4.6 4.6 0 0 0 6.5 0l2.6-2.6a4.6 4.6 0 0 0-6.5-6.5L10.6 7"/><path d="M14.4 9.6a4.6 4.6 0 0 0-6.5 0l-2.6 2.6a4.6 4.6 0 0 0 6.5 6.5l1.6-1.6"/>',
	receipt: '<path d="M5.5 3.5h13v17l-2.6-1.7-2.4 1.7-2.5-1.7-2.5 1.7-2.9-1.7v-15Z"/><path d="M9 8h6M9 11.6h6M9 15.2h3.5"/>',
	shield: '<path d="M12 3.2 19 6v6.1c0 4.4-2.9 7.6-7 8.9-4.1-1.3-7-4.5-7-8.9V6l7-2.8Z"/><path d="m9 12 2.1 2.1L15.4 10"/>',
	mail: '<rect x="3" y="5" width="18" height="14" rx="2.4"/><path d="m3.6 7 8.4 6 8.4-6"/>',
	phone: '<path d="M6.6 3.6h3.1l1.5 3.9-2 1.4a11.8 11.8 0 0 0 5.9 5.9l1.4-2 3.9 1.5v3.1a2 2 0 0 1-2.2 2A17.6 17.6 0 0 1 4.6 5.8a2 2 0 0 1 2-2.2Z"/>',
	truck: '<path d="M3 16.5V6.5h10.5v10M13.5 10h4l3 3.2v3.3h-7"/><circle cx="7" cy="18" r="1.9"/><circle cx="17.2" cy="18" r="1.9"/>',
	share: '<circle cx="6" cy="12" r="2.4"/><circle cx="18" cy="6" r="2.4"/><circle cx="18" cy="18" r="2.4"/><path d="m8.2 10.9 7.6-3.7M8.2 13.1l7.6 3.7"/>',
	chart: '<path d="M4 20V4M4 20h16"/><path d="M8 20v-5M12.5 20V9M17 20v-7.5"/>',
	folder: '<path d="M3 7.2a2 2 0 0 1 2-2h3.6l2 2.2H19a2 2 0 0 1 2 2v8.4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7.2Z"/>',
	file: '<path d="M6 3.5h7l5 5v12H6z"/><path d="M13 3.5v5h5M9 13h6M9 16.5h4"/>',
	check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
	plus: '<path d="M12 5v14M5 12h14"/>',
	chevronLeft: '<path d="m14.5 6-6 6 6 6"/>',
	chevronRight: '<path d="m9.5 6 6 6-6 6"/>',
	sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/>',
	moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.6 8.6 0 1 0 10.5 10.5Z"/>',
	pencil: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m15 6.5 3 3"/>',
	spark: '<path d="M12 3.5 13.8 9l5.5 1.8-5.5 1.8L12 18l-1.8-5.4L4.7 10.8 10.2 9 12 3.5Z"/>'
};

function iconSvg(name) {
	var body = ICON_PATHS[name];
	if (!body) return '';
	return '<svg class="cp-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + body + '</svg>';
}

function sectionById(sectionId) {
	for (var i = 0; i < SECTIONS.length; i++) {
		if (SECTIONS[i].id === sectionId) return SECTIONS[i];
	}
	return null;
}

function industryById(industryId) {
	for (var i = 0; i < INDUSTRIES.length; i++) {
		if (INDUSTRIES[i].id === industryId) return INDUSTRIES[i];
	}
	return null;
}

function industryLabel(industryId) {
	var industry = industryById(industryId);
	return industry ? industry.label : '';
}

/* ── Dropdown Options ── */
var ASSET_TYPES = [
	'Vehicle', 'Heavy Equipment', 'Light Equipment', 'Machinery', 'Tools',
	'IT Hardware', 'Software', 'Office Equipment', 'Facility / Building',
	'Land / Real Estate', 'Vehicle Fleet', 'Laboratory Equipment',
	'Safety Equipment', 'Communication Devices', 'Medical Equipment',
	'Manufacturing Plant', 'Warehouse', 'Other'
];
var OWNERSHIP_TYPES = ['Owned', 'Leased', 'Financed', 'Rented', 'Shared', 'Other'];
var READINESS_TYPES = ['Ready (Immediate)', 'Ready (< 1 week)', 'Ready (< 1 month)', 'Requires Maintenance', 'Not Available', 'Seasonal'];
var RELIABILITY_TYPES = ['Highly Reliable', 'Reliable', 'Moderate', 'Variable', 'Uncertain'];
var EXPERTISE_LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Expert', 'Master / Specialist'];
var SKILL_LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];
var EDUCATION_LEVELS = ['High School', 'Associate Degree', 'Bachelor\'s Degree', 'Master\'s Degree', 'Doctorate', 'Professional Certification', 'Trade Certification', 'Other'];
var DOC_TYPES = ['Business License', 'Insurance Certificate', 'ISO Certification', 'Safety Certification', 'Environmental Permit', 'Professional License', 'Tax Certificate', 'WCB / Workers Comp', 'Bond / Surety', 'Patent', 'Trademark', 'Copyright', 'Industry Certification', 'Supplier Registration', 'Other'];
var COMPANY_TYPE_OPTIONS = [
	{ value: 'corporation', label: 'Corporation (for-profit)' },
	{ value: 'llc', label: 'Limited liability company (LLC)' },
	{ value: 'partnership', label: 'Partnership' },
	{ value: 'sole-proprietorship', label: 'Sole proprietorship' },
	{ value: 'nonprofit', label: 'Non-profit organization' },
	{ value: 'registered-charity', label: 'Registered charity' },
	{ value: 'cooperative', label: 'Cooperative' },
	{ value: 'joint-venture', label: 'Joint venture' },
	{ value: 'public', label: 'Public company' },
	{ value: 'government', label: 'Government entity' },
	{ value: 'other', label: 'Other' }
];

function companyTypeLabel(companyType) {
	for (var i = 0; i < COMPANY_TYPE_OPTIONS.length; i++) {
		if (COMPANY_TYPE_OPTIONS[i].value === companyType) return COMPANY_TYPE_OPTIONS[i].label;
	}
	return companyType;
}

var COMPANY_TYPES_EXTRA = {
	'nonprofit': ['Non-Profit Organization', 'Registered Charity', 'Foundation', 'Social Enterprise', 'NGO', 'Community Organization', 'Association'],
	'default': []
};

/* ── Default DB ── */
function emptyDB() {
	return {
		schemaVersion:   CURRENT_SCHEMA_VERSION,
		basicInfo:       { legalName:'', tradeName:'', companyType:'', yearEstablished:'', numEmployees:'', businessNumber:'' },
		mission:         { mission:'', vision:'', values:'', about:'', targets:'' },
		salesTaxDefinitions: [],
		headquarters:    { name:'', address:'', city:'', state:'', postal:'', country:'', email:'', phone:'', website:'' },
		otherOffices:    [],
		billingAddress:  { sameAsHQ:true, address:'', city:'', state:'', postal:'', country:'', email:'' },
		geographicCoverage: { countries:'', states:'', cities:'', excluded:'', notes:'' },
		contacts:        { primary:{ name:'', title:'', email:'', phone:'', linkedin:'' }, others:[] },
		weblinks:        { website:'', email:'', linkedin:'', facebook:'', instagram:'', twitter:'', youtube:'', tiktok:'', whatsapp:'', otherSocials:[], otherWebSources:[] },
		industryOps:     { primaryIndustry:'', subIndustries:'', specializations:'', unscspCodes:'', naicsCodes:'', otherKeywords:'', capabilities:[] },
		documents:       { certificates:[] },
		referenceLetters: [],
		assets:          { owned:[], partnerAccessible:[] },
		humanResources:  { staffCapabilities:[] },
		financials:      { annualRevenues:[], currentAssets:'', currentLiabilities:'', workingCapital:'' },
		invoicing:       { paymentInstructions:'', invoiceFooterNote:'', logoUrl:'', logoName:'', paymentMethods:[] },
		referenceProjects: [],
		brandAssets: [],
		companyResearch: defaultCompanyResearch(),
		profile:         {
			focus: [], presetFocus: [], showAllSections: false, extraSections: [], updatedAt: '', initialized: false,
			templateId: '', customFields: {}, customSections: []
		}
	};
}

var DB = emptyDB();
var isReadOnly = false;
var saveTimeout = null;
var modalCb = null;
var visibleSections = null; // null = all, or Set of section IDs
var selfSaving = false; // flag to prevent re-render on self-initiated saves
var currentSection = null; // currently active tab section id
var profileSetupOpenOverride = null; // null = follow the saved data, true/false = the user's choice

/* ── Persistence ── */
function saveDB() {
	clearTimeout(saveTimeout);
	normalizeBrandAssets();
	normalizeInvoiceBranding();
	var indicator = el('cp-save-indicator');
	if (indicator) { indicator.className = 'cp-save-indicator saving'; }
	saveTimeout = setTimeout(function() {
		normalizeResearchProductSources(DB.companyResearch);
		if (DB.invoicing) DB.invoicing.paymentMethods = normalizePaymentMethods(DB.invoicing.paymentMethods);
		selfSaving = true;
		tool.setValue(DB);
		selfSaving = false;
		if (indicator) { indicator.className = 'cp-save-indicator'; }
		updateCompletion();
		updateHeaderName();
		updateBadges();
	}, 400);
}

function loadDB(val) {
	if (val && typeof val === 'object') {
		DB = deepMerge(emptyDB(), val);
	} else {
		DB = emptyDB();
	}
	normalizeDB();
	ensureProfileDefaults();
}

/* Guarantees the flexible parts of the model always exist and are well formed.
   New optional keys can be added here without touching any saved record. */
function normalizeDB() {
	DB.schemaVersion = CURRENT_SCHEMA_VERSION;
	if (!DB.profile || typeof DB.profile !== 'object') {
		DB.profile = { focus: [], presetFocus: [], showAllSections: false, extraSections: [], updatedAt: '', initialized: false, templateId: '', customFields: {}, customSections: [] };
	}
	if (!Array.isArray(DB.profile.focus)) DB.profile.focus = [];
	if (!Array.isArray(DB.profile.presetFocus)) DB.profile.presetFocus = [];
	if (!Array.isArray(DB.profile.extraSections)) DB.profile.extraSections = [];
	DB.profile.extraSections = DB.profile.extraSections.map(String).filter(function(sectionId, index, list) { return !!sectionId && list.indexOf(sectionId) === index; });
	if (DB.profile.showAllSections !== true) DB.profile.showAllSections = false;
	if (typeof DB.profile.templateId !== 'string') DB.profile.templateId = '';
	if (!DB.profile.customFields || typeof DB.profile.customFields !== 'object' || Array.isArray(DB.profile.customFields)) {
		DB.profile.customFields = {};
	}
	Object.keys(DB.profile.customFields).forEach(function(sectionId) {
		DB.profile.customFields[sectionId] = normalizeCustomFields(DB.profile.customFields[sectionId]);
	});
	if (!Array.isArray(DB.profile.customSections)) DB.profile.customSections = [];
	var seenSectionIds = new Set();
	DB.profile.customSections = DB.profile.customSections.filter(function(section) {
		if (!section || typeof section !== 'object') return false;
		if (!section.id || typeof section.id !== 'string') section.id = newId('cs');
		if (seenSectionIds.has(section.id)) section.id = newId('cs');
		seenSectionIds.add(section.id);
		section.title = String(section.title || 'Custom section').slice(0, 80);
		section.description = String(section.description || '').slice(0, 300);
		section.fields = normalizeCustomFields(section.fields);
		return true;
	});
	if (!DB.companyResearch || typeof DB.companyResearch !== 'object' || Array.isArray(DB.companyResearch)) {
		DB.companyResearch = defaultCompanyResearch();
	}
	var researchKeys = ['generatedAt','summary','industry','subIndustries','differentiators','targetCustomers','keywords','locations','foundedYear','employeeCount','certifications','tone'];
	for (var researchKeyIndex = 0; researchKeyIndex < researchKeys.length; researchKeyIndex++) {
		DB.companyResearch[researchKeys[researchKeyIndex]] = String(DB.companyResearch[researchKeys[researchKeyIndex]] || '');
	}
	if (!Array.isArray(DB.companyResearch.sourceUrls)) DB.companyResearch.sourceUrls = [];
	if (!Array.isArray(DB.companyResearch.sourceLabels)) DB.companyResearch.sourceLabels = [];
	if (!Array.isArray(DB.companyResearch.failedSources)) DB.companyResearch.failedSources = [];
	if (!Array.isArray(DB.companyResearch.productsServices)) DB.companyResearch.productsServices = [];
	if (!Array.isArray(DB.companyResearch.images)) DB.companyResearch.images = [];
	if (!DB.companyResearch.fieldSources || typeof DB.companyResearch.fieldSources !== 'object' || Array.isArray(DB.companyResearch.fieldSources)) DB.companyResearch.fieldSources = {};
	normalizeResearchProductSources(DB.companyResearch);
	if (!Array.isArray(DB.companyResearch.dismissedImages)) DB.companyResearch.dismissedImages = [];
	DB.companyResearch.dismissedImages = DB.companyResearch.dismissedImages.map(String).filter(function(imageUrl, index, list) { return !!imageUrl && list.indexOf(imageUrl) === index; });
	DB.companyResearch.sourceUrls = DB.companyResearch.sourceUrls.map(String).slice(0, 12);
	DB.companyResearch.sourceLabels = DB.companyResearch.sourceLabels.map(String).slice(0, 12);
	DB.companyResearch.failedSources = DB.companyResearch.failedSources.map(String).slice(0, 12);
	DB.companyResearch.productsServices = DB.companyResearch.productsServices.filter(function(product) {
		return !!(product && String(product.name || '').trim());
	});
	DB.companyResearch.images = DB.companyResearch.images.filter(function(image) {
		return !!(image && String(image.url || '').trim());
	});
	normalizeBrandAssets();
	if (!DB.invoicing || typeof DB.invoicing !== 'object' || Array.isArray(DB.invoicing)) {
		DB.invoicing = { paymentInstructions: '', invoiceFooterNote: '', logoUrl: '', logoName: '', paymentMethods: [] };
	}
	DB.invoicing.paymentInstructions = String(DB.invoicing.paymentInstructions || '');
	DB.invoicing.invoiceFooterNote = String(DB.invoicing.invoiceFooterNote || '').slice(0, 160);
	DB.invoicing.logoUrl = String(DB.invoicing.logoUrl || '');
	DB.invoicing.logoName = String(DB.invoicing.logoName || '').slice(0, 160);
	DB.invoicing.paymentMethods = normalizePaymentMethods(DB.invoicing.paymentMethods);
	normalizeInvoiceBranding();
}

function normalizeCustomFields(fields) {
	if (!Array.isArray(fields)) return [];
	var seenFieldIds = new Set();
	return fields.filter(function(field) {
		if (!field || typeof field !== 'object') return false;
		if (!field.id || typeof field.id !== 'string' || seenFieldIds.has(field.id)) field.id = newId('cf');
		seenFieldIds.add(field.id);
		field.label = String(field.label || '').slice(0, 120);
		field.type = customFieldTypeById(field.type).id;
		field.value = (field.value === undefined || field.value === null) ? '' : String(field.value);
		return true;
	});
}

/* Existing profiles created before the profile setup existed adopt the
   industry suggestion once, so nothing disappears from their sidebar. */
function ensureProfileDefaults() {
	if (!DB.profile) DB.profile = { focus: [], presetFocus: [], showAllSections: false, extraSections: [], updatedAt: '', initialized: false };
	if (DB.profile.initialized) return;
	DB.profile.initialized = true;
	if (!DB.profile.focus.length && !DB.profile.presetFocus.length && DB.industryOps.primaryIndustry) {
		var preset = presetForIndustry(DB.industryOps.primaryIndustry);
		DB.profile.focus = preset.slice();
		DB.profile.presetFocus = preset.slice();
	}
}

function deepMerge(target, source) {
	var out = {};
	var keys = Object.keys(target).concat(Object.keys(source));
	for (var i = 0; i < keys.length; i++) {
		var k = keys[i];
		if (out[k] !== undefined) continue;
		var tv = target[k], sv = source[k];
		if (sv === undefined) { out[k] = tv; continue; }
		if (tv === undefined) { out[k] = sv; continue; }
		if (Array.isArray(tv) && Array.isArray(sv)) { out[k] = sv; continue; }
		if (typeof tv === 'object' && tv !== null && typeof sv === 'object' && sv !== null && !Array.isArray(tv)) {
			out[k] = deepMerge(tv, sv);
		} else {
			out[k] = sv;
		}
	}
	return out;
}

function stableJson(value) {
	if (value === null || typeof value !== 'object') return JSON.stringify(value);
	if (Array.isArray(value)) {
		var items = [];
		for (var i = 0; i < value.length; i++) items.push(stableJson(value[i]));
		return '[' + items.join(',') + ']';
	}
	var keys = Object.keys(value).sort();
	var parts = [];
	for (var k = 0; k < keys.length; k++) {
		if (value[keys[k]] === undefined) continue;
		parts.push(JSON.stringify(keys[k]) + ':' + stableJson(value[keys[k]]));
	}
	return '{' + parts.join(',') + '}';
}

/* ── Section Visibility ── */
function isSectionVisible(sectionId) {
	if (sectionId === 'research') return !!(DB.companyResearch && String(DB.companyResearch.summary || '').trim()) && (!visibleSections || visibleSections.has('research'));
	if (sectionId.indexOf('custom-') === 0) return true;
	if (visibleSections && !visibleSections.has(sectionId)) return false;
	if (DB.profile && DB.profile.showAllSections) return true;
	return !sectionHiddenByProfile(sectionId);
}

/* Before an industry, template or area is chosen only the basics are shown.
   Nothing is deleted: the other sections return as soon as the profile is set. */
function sectionHiddenByProfile(sectionId) {
	if (sectionId === 'research') return false;
	if (DB.profile && Array.isArray(DB.profile.extraSections) && DB.profile.extraSections.indexOf(sectionId) !== -1) return false;
	if (!profileIsConfigured()) return BASIC_SECTION_IDS.indexOf(sectionId) === -1;
	return !sectionMatchesProfile(sectionId);
}

function parseVisibleSections() {
	var raw = tool.param('visibleSections', 'all');
	if (!raw || raw === 'all' || raw === '*') { visibleSections = null; return; }
	visibleSections = new Set(raw.split(',').map(function(s){ return s.trim().toLowerCase(); }).filter(Boolean));
}

function profileIsConfigured() {
	if (profileFocusSet().size) return true;
	if (DB.profile && DB.profile.templateId) return true;
	var industry = industryById(DB.industryOps.primaryIndustry);
	return !!(industry && industry.preset.length > 0);
}

function profileFocusSet() {
	var set = new Set();
	var list = (DB.profile && DB.profile.focus) || [];
	for (var i = 0; i < list.length; i++) set.add(list[i]);
	return set;
}

function focusToList(focusSet) {
	var out = [];
	for (var i = 0; i < PROFILE_FOCUS_AREAS.length; i++) {
		if (focusSet.has(PROFILE_FOCUS_AREAS[i].id)) out.push(PROFILE_FOCUS_AREAS[i].id);
	}
	return out;
}

function sectionMatchesProfile(sectionId) {
	var section = sectionById(sectionId);
	if (!section || !section.needs || !section.needs.length) return true;
	var focus = profileFocusSet();
	for (var i = 0; i < section.needs.length; i++) {
		if (focus.has(section.needs[i])) return true;
	}
	return false;
}

function presetForIndustry(industryId) {
	var industry = industryById(industryId);
	return industry ? industry.preset.slice() : [];
}

function sameStringList(a, b) {
	if (a.length !== b.length) return false;
	var set = new Set(a);
	for (var i = 0; i < b.length; i++) {
		if (!set.has(b[i])) return false;
	}
	return true;
}

/* Keeps manual focus choices, but adopts the industry suggestion when the
   current selection is still exactly the previous suggestion (untouched). */
function applyIndustryPreset(force) {
	var preset = presetForIndustry(DB.industryOps.primaryIndustry);
	var current = (DB.profile.focus || []).slice();
	var previousPreset = (DB.profile.presetFocus || []).slice();
	var untouched = sameStringList(current, previousPreset);
	DB.profile.presetFocus = preset.slice();
	if (force || untouched) {
		DB.profile.focus = preset.slice();
		return true;
	}
	return false;
}

function focusMatchesPreset() {
	var preset = presetForIndustry(DB.industryOps.primaryIndustry);
	return sameStringList(focusToList(profileFocusSet()), preset);
}

function toggleFocusArea(areaId) {
	profileSetupOpenOverride = true;
	var focus = profileFocusSet();
	if (focus.has(areaId)) focus.delete(areaId); else focus.add(areaId);
	DB.profile.focus = focusToList(focus);
	DB.profile.templateId = '';
	DB.profile.updatedAt = new Date().toISOString();
	saveDB();
	renderProfileSetup();
	buildNav();
	syncSectionVisibility();
	updateCompletion();
}

function toggleShowAllSections() {
	DB.profile.showAllSections = !DB.profile.showAllSections;
	saveDB();
	renderProfileSetup();
	buildNav();
	syncSectionVisibility();
	updateCompletion();
}

/* ── UI Helpers ── */
function buildSelectOptions(options, selectedVal) {
	return options.map(function(o) {
		return '<option value="' + esc(o) + '"' + (o === selectedVal ? ' selected' : '') + '>' + esc(o) + '</option>';
	}).join('');
}

function buildSelect(name, options, selectedVal, extraClass) {
	extraClass = extraClass || '';
	return '<select class="cp-input cp-select ' + extraClass + '" data-field="' + name + '">' +
		'<option value="">— Select —</option>' + buildSelectOptions(options, selectedVal) + '</select>';
}

/* ── Record cards ──
   Every repeating list renders as read-first cards instead of an always-open
   form. A card shows the saved data, and one card at a time can be opened for
   editing. Save writes the fields, Cancel leaves the saved record untouched.
   Adding a list means adding one entry to RECORD_VIEWS - no new render code. */

var openRecordViewId = '';
var openRecordIndex = -1;
var recordEditorDraft = null;
var openFieldGroupId = '';

function recordView(viewId) { return RECORD_VIEWS[viewId] || null; }

function recordListFor(view) {
	var list = view && typeof view.list === 'function' ? view.list() : [];
	return Array.isArray(list) ? list : [];
}

function recordChipsHtml(chips) {
	var html = '';
	for (var i = 0; i < (chips || []).length; i++) {
		var chip = chips[i];
		if (!chip || !chip.label) continue;
		html += '<span class="cp-tag' + (chip.tone ? ' cp-tag-' + chip.tone : '') + '">' + esc(chip.label) + '</span>';
	}
	return html;
}

function recordFactsHtml(facts) {
	var html = '';
	for (var i = 0; i < (facts || []).length; i++) {
		var fact = facts[i];
		if (!fact || fact.value === undefined || fact.value === null || !String(fact.value).trim()) continue;
		html += '<div class="cp-card-fact">' +
			'<span class="cp-card-fact-label">' + esc(fact.label) + '</span>' +
			'<span class="cp-card-fact-value">' + esc(fact.value) + '</span>' +
			(fact.source ? '<span class="cp-card-fact-source">Source: ' + esc(fact.source) + '</span>' : '') +
			'</div>';
	}
	return html ? '<div class="cp-card-facts">' + html + '</div>' : '';
}

function formatAmount(value) {
	var text = String(value === undefined || value === null ? '' : value).trim();
	if (!text) return '';
	var amount = Number(text.replace(/,/g, ''));
	if (!isFinite(amount)) return text;
	return amount.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function recordEmptyHtml(view) {
	return '<div class="cp-record-empty">' +
		'<span class="cp-record-empty-icon">' + iconSvg(view.icon || 'folder') + '</span>' +
		'<div class="cp-record-empty-text">' +
			'<strong>' + esc(view.emptyTitle || 'Nothing here yet') + '</strong>' +
			'<span>' + esc(view.emptyHint || 'Use the button below to add the first entry.') + '</span>' +
		'</div>' +
	'</div>';
}

function recordCardHtml(view, index, item) {
	var title = view.title ? view.title(item) : '';
	var subtitle = view.subtitle ? view.subtitle(item) : '';
	var chips = view.chips ? view.chips(item) : [];
	var facts = view.facts ? view.facts(item) : [];
	var note = view.note ? view.note(item) : '';
	var bodyHtml = view.bodyHtml ? view.bodyHtml(item) : '';
	var html = '<article class="cp-card">' +
		'<header class="cp-card-head">' +
			'<span class="cp-card-avatar">' + iconSvg(view.icon || 'folder') + '</span>' +
			'<div class="cp-card-titles">' +
				'<h4 class="cp-card-title' + (title ? '' : ' is-empty') + '">' + esc(title || view.untitled || 'Untitled') + '</h4>' +
				(subtitle ? '<p class="cp-card-sub">' + esc(subtitle) + '</p>' : '') +
			'</div>' +
			(chips.length ? '<div class="cp-card-tags">' + recordChipsHtml(chips) + '</div>' : '') +
			(view.actionsHtml ? view.actionsHtml(item, index) : '') +
			'<button type="button" class="cp-btn cp-btn-sm cp-card-edit" data-record-action="edit" data-record-view="' + view.id + '" data-record-idx="' + index + '">' + iconSvg('pencil') + 'Edit</button>' +
		'</header>' +
		(note ? '<p class="cp-card-note">' + esc(note) + '</p>' : '') +
		bodyHtml +
		recordFactsHtml(facts) +
	'</article>';
	return html;
}

function recordSelectHtml(field, value, fieldId) {
	var html = '<select class="cp-input cp-select" id="' + fieldId + '" data-record-field="' + field.key + '">';
	html += '<option value="">' + esc(field.emptyLabel || 'Not set') + '</option>';
	if (field.type === 'boolean') {
		html += '<option value="true"' + (value === 'true' ? ' selected' : '') + '>Yes</option>';
		html += '<option value="false"' + (value === 'false' ? ' selected' : '') + '>No</option>';
	} else {
		var options = field.options || [];
		for (var i = 0; i < options.length; i++) {
			var optionValue = typeof options[i] === 'object' ? options[i].value : options[i];
			var optionLabel = typeof options[i] === 'object' ? options[i].label : options[i];
			html += '<option value="' + esc(optionValue) + '"' + (optionValue === value ? ' selected' : '') + '>' + esc(optionLabel) + '</option>';
		}
	}
	return html + '</select>';
}

function recordFieldHtml(view, field, item) {
	var fieldId = 'rf-' + view.id + '-' + field.key;
	var rawValue = item && item[field.key] !== undefined && item[field.key] !== null ? item[field.key] : '';
	var value = field.type === 'boolean' ? (rawValue === true ? 'true' : (rawValue === false ? 'false' : '')) : String(rawValue);
	var control = '';
	if (field.type === 'textarea') {
		control = '<textarea class="cp-input cp-textarea" id="' + fieldId + '" data-record-field="' + field.key + '" rows="' + (field.rows || 3) + '"' +
			(field.placeholder ? ' placeholder="' + esc(field.placeholder) + '"' : '') + '>' + esc(value) + '</textarea>';
	} else if (field.type === 'select' || field.type === 'boolean') {
		control = recordSelectHtml(field, value, fieldId);
	} else {
		var inputType = field.type || 'text';
		control = '<input type="' + inputType + '" class="cp-input" id="' + fieldId + '" data-record-field="' + field.key + '" value="' + esc(value) + '"' +
			(field.placeholder ? ' placeholder="' + esc(field.placeholder) + '"' : '') +
			(field.min !== undefined ? ' min="' + field.min + '"' : '') +
			(field.maxLength ? ' maxlength="' + field.maxLength + '"' : '') + '>';
	}
	return '<div class="cp-field' + (field.span === 2 || field.type === 'textarea' ? ' cp-field-full' : '') + '">' +
		'<label class="cp-label" for="' + fieldId + '">' + esc(field.label) + '</label>' +
		control +
		(field.help ? '<span class="cp-field-help">' + esc(field.help) + '</span>' : '') +
	'</div>';
}

function recordSkillRowHtml(view, skill, rowIndex) {
	var fields = view.nested.fields || [];
	var html = '<div class="cp-skill-row" data-skill-row="' + rowIndex + '">';
	for (var i = 0; i < fields.length; i++) {
		var field = fields[i];
		var fieldId = 'rf-' + view.id + '-skill-' + rowIndex + '-' + field.key;
		var value = skill && skill[field.key] !== undefined && skill[field.key] !== null ? String(skill[field.key]) : '';
		html += '<div class="cp-skill-cell' + (field.span === 2 ? ' cp-skill-cell-wide' : '') + '">' +
			'<label class="cp-label" for="' + fieldId + '">' + esc(field.label) + '</label>';
		if (field.type === 'select') {
			html += '<select class="cp-input cp-select" id="' + fieldId + '" data-skill-field="' + field.key + '">' +
				'<option value="">Not set</option>' + buildSelectOptions(field.options || [], value) + '</select>';
		} else {
			html += '<input type="text" class="cp-input" id="' + fieldId + '" data-skill-field="' + field.key + '" value="' + esc(value) + '"' +
				(field.placeholder ? ' placeholder="' + esc(field.placeholder) + '"' : '') + '>';
		}
		html += '</div>';
	}
	html += '<button type="button" class="cp-btn cp-btn-sm cp-btn-danger cp-skill-remove" data-record-action="skill-remove" data-skill-index="' + rowIndex + '" title="Remove this skill" aria-label="Remove this skill">&#10005;</button>';
	return html + '</div>';
}

function recordNestedHtml(view, item) {
	var nested = view.nested;
	var skills = item && Array.isArray(item[nested.key]) ? item[nested.key] : [];
	var html = '<div class="cp-card-nested">' +
		'<div class="cp-card-nested-head"><span class="cp-label">' + esc(nested.label) + '</span>' +
		'<span class="cp-hint">' + skills.length + ' listed</span></div>';
	if (!skills.length) {
		html += '<p class="cp-card-nested-empty">' + esc(nested.emptyText || 'Nothing listed yet.') + '</p>';
	}
	for (var i = 0; i < skills.length; i++) {
		html += recordSkillRowHtml(view, skills[i], i);
	}
	html += '<button type="button" class="cp-btn cp-btn-sm cp-btn-add" data-record-action="skill-add">+ ' + esc(nested.addLabel || 'Add row') + '</button>';
	return html + '</div>';
}

function recordEditorHtml(view, index, item) {
	var fields = view.fields || [];
	var formHtml = '';
	for (var i = 0; i < fields.length; i++) {
		formHtml += recordFieldHtml(view, fields[i], item);
	}
	var html = '<article class="cp-card editing" data-record-editor data-record-view="' + view.id + '" data-record-idx="' + index + '">' +
		'<header class="cp-card-head">' +
			'<span class="cp-card-avatar is-editing">' + iconSvg(view.icon || 'folder') + '</span>' +
			'<div class="cp-card-titles">' +
				'<h4 class="cp-card-title">' + esc(view.editorTitle || 'Edit entry') + '</h4>' +
				'<p class="cp-card-sub">' + esc(view.editorHint || 'Changes are applied when you save.') + '</p>' +
			'</div>' +
		'</header>' +
		'<div class="cp-card-form">' + formHtml + '</div>' +
		(view.nested ? recordNestedHtml(view, item) : '') +
		'<footer class="cp-card-foot">' +
			'<button type="button" class="cp-btn cp-btn-sm cp-btn-danger cp-card-remove" data-record-action="remove" data-record-view="' + view.id + '" data-record-idx="' + index + '">Remove</button>' +
			'<span class="cp-card-foot-note">Nothing is changed until you save.</span>' +
			'<button type="button" class="cp-btn cp-btn-sm" data-record-action="cancel">Cancel</button>' +
			'<button type="button" class="cp-btn cp-btn-sm cp-btn-primary" data-record-action="save">Save</button>' +
		'</footer>' +
	'</article>';
	return html;
}

function renderRecordList(viewId) {
	var view = recordView(viewId);
	if (!view) return;
	var container = el(view.containerId);
	if (!container) return;
	var items = recordListFor(view);
	if (!items.length) {
		container.innerHTML = recordEmptyHtml(view);
		return;
	}
	var html = '';
	for (var i = 0; i < items.length; i++) {
		var isOpen = openRecordViewId === viewId && openRecordIndex === i && recordEditorDraft;
		html += isOpen ? recordEditorHtml(view, i, recordEditorDraft.item) : recordCardHtml(view, i, items[i]);
	}
	container.innerHTML = html;
}

function focusRecordEditor() {
	var firstField = document.querySelector('[data-record-editor] .cp-input');
	if (firstField && typeof firstField.focus === 'function') {
		firstField.focus({ preventScroll: true });
	}
}

function openRecordEditor(viewId, index) {
	var view = recordView(viewId);
	if (!view) return;
	var items = recordListFor(view);
	if (index < 0 || index >= items.length) return;
	if (openRecordViewId === viewId && openRecordIndex === index) return;
	var previousViewId = openRecordViewId;
	if (recordEditorDraft) saveRecordEditor(true);
	openRecordViewId = viewId;
	openRecordIndex = index;
	recordEditorDraft = { item: JSON.parse(JSON.stringify(items[index])) };
	if (!Array.isArray(recordEditorDraft.item[view.nested ? view.nested.key : ''])) {
		// no-op: keeps the draft shape identical to the saved item
	}
	renderRecordList(viewId);
	if (previousViewId && previousViewId !== viewId) renderRecordList(previousViewId);
	focusRecordEditor();
}

function collectRecordEditorFields() {
	if (!recordEditorDraft) return;
	var editor = document.querySelector('[data-record-editor]');
	if (!editor) return;
	editor.querySelectorAll('[data-record-field]').forEach(function(input) {
		recordEditorDraft.item[input.getAttribute('data-record-field')] = input.value;
	});
}

function closeRecordEditor() {
	var previousViewId = openRecordViewId;
	openRecordViewId = '';
	openRecordIndex = -1;
	recordEditorDraft = null;
	if (previousViewId) renderRecordList(previousViewId);
}

function saveRecordEditor(silent) {
	if (!recordEditorDraft) return;
	var view = recordView(openRecordViewId);
	if (!view) { closeRecordEditor(); return; }
	collectRecordEditorFields();
	var editor = document.querySelector('[data-record-editor]');
	if (view.nested && editor) {
		var nestedSkills = [];
		editor.querySelectorAll('[data-skill-row]').forEach(function(row) {
			var skill = {};
			var hasValue = false;
			row.querySelectorAll('[data-skill-field]').forEach(function(input) {
				var value = input.value;
				skill[input.getAttribute('data-skill-field')] = value;
				if (String(value).trim()) hasValue = true;
			});
			if (hasValue) nestedSkills.push(skill);
		});
		recordEditorDraft.item[view.nested.key] = nestedSkills;
	}
	var items = recordListFor(view);
	var target = items[openRecordIndex];
	if (target) {
		Object.keys(recordEditorDraft.item).forEach(function(key) {
			if (view.fields && view.fields.some(function(field) { return field.key === key && field.type === 'boolean'; })) {
				var rawBoolean = recordEditorDraft.item[key];
				target[key] = rawBoolean === 'true' ? true : (rawBoolean === 'false' ? false : null);
			} else {
				target[key] = recordEditorDraft.item[key];
			}
		});
	}
	saveDB();
	closeRecordEditor();
	if (!silent && tool.notify) tool.notify(view.savedMessage || 'Changes saved.', 'success');
}

function addRecordItem(viewId) {
	var view = recordView(viewId);
	if (!view) return;
	var items = recordListFor(view);
	items.push(view.create());
	saveDB();
	openRecordEditor(viewId, items.length - 1);
	renderRecordList(viewId);
}

function removeRecordItem(viewId, index) {
	var view = recordView(viewId);
	if (!view) return;
	var items = recordListFor(view);
	if (index < 0 || index >= items.length) return;
	items.splice(index, 1);
	if (openRecordViewId === viewId) {
		openRecordViewId = '';
		openRecordIndex = -1;
		recordEditorDraft = null;
	}
	saveDB();
	renderRecordList(viewId);
	if (tool.notify) tool.notify(view.removedMessage || 'Entry removed.', 'info');
}

function requestRemoveRecord(button) {
	if (button.getAttribute('data-armed') !== '1') {
		button.setAttribute('data-armed', '1');
		button.textContent = 'Click again to remove';
		return;
	}
	removeRecordItem(button.getAttribute('data-record-view'), parseInt(button.getAttribute('data-record-idx'), 10));
}

function addRecordSkill() {
	if (!recordEditorDraft) return;
	collectRecordEditorFields();
	var view = recordView(openRecordViewId);
	if (!view || !view.nested) return;
	if (!Array.isArray(recordEditorDraft.item[view.nested.key])) recordEditorDraft.item[view.nested.key] = [];
	recordEditorDraft.item[view.nested.key].push(view.nested.create());
	renderRecordList(openRecordViewId);
	focusRecordEditor();
}

function removeRecordSkill(rowIndex) {
	if (!recordEditorDraft) return;
	collectRecordEditorFields();
	var view = recordView(openRecordViewId);
	if (!view || !view.nested) return;
	var skills = recordEditorDraft.item[view.nested.key] || [];
	skills.splice(rowIndex, 1);
	renderRecordList(openRecordViewId);
}

/* ── Field groups: single read card with one inline editor ── */
function fieldGroup(groupId) { return FIELD_GROUPS[groupId] || null; }

function fieldGroupCardHtml(group) {
	var data = group.target();
	var displayTitle = group.titleValue ? group.titleValue(data) : group.title;
	var chips = group.chips ? group.chips(data) : [];
	var facts = group.facts ? group.facts(data) : [];
	var note = group.note ? group.note(data) : '';
	var bodyHtml = group.bodyHtml ? group.bodyHtml(data) : '';
	return '<article class="cp-card cp-card-wide">' +
		'<header class="cp-card-head">' +
			'<span class="cp-card-avatar">' + iconSvg(group.icon || 'folder') + '</span>' +
			'<div class="cp-card-titles">' +
				'<h4 class="cp-card-title">' + esc(displayTitle || group.title) + '</h4>' +
				(group.hint ? '<p class="cp-card-sub">' + esc(group.subtitle || (group.titleValue ? group.title : group.hint)) + '</p>' : '') +
			'</div>' +
			(chips.length ? '<div class="cp-card-tags">' + recordChipsHtml(chips) + '</div>' : '') +
			'<button type="button" class="cp-btn cp-btn-sm cp-card-edit" data-group-action="edit" data-group-id="' + group.id + '">' + iconSvg('pencil') + 'Edit</button>' +
		'</header>' +
		(note ? '<p class="cp-card-note">' + esc(note) + '</p>' : '') +
		bodyHtml +
		recordFactsHtml(facts) +
	'</article>';
}

function fieldGroupEditorHtml(group, isFirstEntry) {
	var data = group.target();
	var formHtml = '';
	for (var i = 0; i < group.fields.length; i++) {
		var field = group.fields[i];
		var fieldId = 'gf-' + group.id + '-' + field.key;
		var rawValue = data[field.key] === undefined || data[field.key] === null ? '' : data[field.key];
		var value = String(rawValue);
		var control;
		if (field.type === 'textarea') {
			control = '<textarea class="cp-input cp-textarea" id="' + fieldId + '" data-group-field="' + field.key + '" rows="' + (field.rows || 3) + '"' +
				(field.placeholder ? ' placeholder="' + esc(field.placeholder) + '"' : '') + '>' + esc(value) + '</textarea>';
		} else if (field.type === 'boolean') {
			control = '<select class="cp-input cp-select" id="' + fieldId + '" data-group-field="' + field.key + '">';
			control += '<option value="">Not set</option>';
			control += '<option value="true"' + (value === 'true' ? ' selected' : '') + '>Yes</option>';
			control += '<option value="false"' + (value === 'false' ? ' selected' : '') + '>No</option>';
			control += '</select>';
		} else if (field.type === 'select') {
			control = '<select class="cp-input cp-select" id="' + fieldId + '" data-group-field="' + field.key + '">';
			control += '<option value="">Not set</option>';
			for (var optionIndex = 0; optionIndex < (field.options || []).length; optionIndex++) {
				var option = field.options[optionIndex];
				var optionValue = typeof option === 'object' ? option.value : option;
				var optionLabel = typeof option === 'object' ? option.label : option;
				control += '<option value="' + esc(optionValue) + '"' + (optionValue === value ? ' selected' : '') + '>' + esc(optionLabel) + '</option>';
			}
			control += '</select>';
		} else {
		control = '<input type="' + (field.type || 'text') + '" class="cp-input" id="' + fieldId + '" data-group-field="' + field.key + '" value="' + esc(value) + '"' +
			(field.placeholder ? ' placeholder="' + esc(field.placeholder) + '"' : '') +
			(field.maxLength ? ' maxlength="' + field.maxLength + '"' : '') + '>';
		}
		formHtml += '<div class="cp-field' + (field.span === 2 || field.type === 'textarea' ? ' cp-field-full' : '') + '">' +
			'<label class="cp-label" for="' + fieldId + '">' + esc(field.label) + '</label>' + control +
			(field.help ? '<span class="cp-field-help">' + esc(field.help) + '</span>' : '') +
		'</div>';
	}
	return '<article class="cp-card cp-card-wide editing" data-group-editor data-group-id="' + group.id + '">' +
		'<header class="cp-card-head">' +
			'<span class="cp-card-avatar is-editing">' + iconSvg(group.icon || 'folder') + '</span>' +
			'<div class="cp-card-titles">' +
				'<h4 class="cp-card-title">' + (isFirstEntry ? esc(group.title) : 'Edit ' + esc(group.title.toLowerCase())) + '</h4>' +
				'<p class="cp-card-sub">' + (isFirstEntry ? 'Fill this in once - every section reuses it.' : 'Nothing is changed until you save.') + '</p>' +
			'</div>' +
		'</header>' +
		(group.editorExtraHtml ? group.editorExtraHtml(data) : '') +
		'<div class="cp-card-form">' + formHtml + '</div>' +
		'<footer class="cp-card-foot">' +
			'<span class="cp-card-foot-note">' + (isFirstEntry ? 'Fill this in once - it is reused across every section.' : 'Nothing is changed until you save.') + '</span>' +
			(isFirstEntry ? '' : '<button type="button" class="cp-btn cp-btn-sm" data-group-action="cancel" data-group-id="' + group.id + '">Cancel</button>') +
			'<button type="button" class="cp-btn cp-btn-sm cp-btn-primary" data-group-action="save" data-group-id="' + group.id + '">Save</button>' +
		'</footer>' +
	'</article>';
}

var autoEditDismissedGroups = {}; // auto-opened editors the user closed without filling them

function renderFieldGroup(groupId) {
	var group = fieldGroup(groupId);
	if (!group) return;
	var container = el(group.containerId);
	if (!container) return;
	var missing = !!(group.isEmpty && group.isEmpty(group.target()));
	var autoEdit = missing && !autoEditDismissedGroups[groupId] && (group.autoEditWhenEmpty || group.autoEditWhenMissing);
	var isFirstEntry = autoEdit && !!group.autoEditWhenEmpty && openFieldGroupId !== groupId;
	container.innerHTML = (openFieldGroupId === groupId || autoEdit) ? fieldGroupEditorHtml(group, isFirstEntry) : (group.viewHtml ? group.viewHtml(group.target()) : fieldGroupCardHtml(group));
}

function openFieldGroupEditor(groupId) {
	if (openFieldGroupId === groupId) return;
	delete autoEditDismissedGroups[groupId];
	var previousGroupId = openFieldGroupId;
	if (previousGroupId) saveFieldGroup(previousGroupId, true);
	openFieldGroupId = groupId;
	renderFieldGroup(groupId);
	var firstField = document.querySelector('[data-group-editor] .cp-input');
	if (firstField) firstField.focus({ preventScroll: true });
}

function saveFieldGroup(groupId, silent) {
	var group = fieldGroup(groupId);
	if (!group) return;
	var editor = document.querySelector('[data-group-editor]');
	if (editor) {
		var target = group.target();
		editor.querySelectorAll('[data-group-field]').forEach(function(input) {
			var groupFieldKey = input.getAttribute('data-group-field');
			var isBooleanField = (group.fields || []).some(function(field) { return field.key === groupFieldKey && field.type === 'boolean'; });
			if (isBooleanField) {
				target[groupFieldKey] = input.value === 'true' ? true : (input.value === 'false' ? false : null);
			} else {
				target[groupFieldKey] = input.value;
			}
		});
		if (group.afterSave) group.afterSave(target);
		saveDB();
	}
	if (openFieldGroupId === groupId) openFieldGroupId = '';
	autoEditDismissedGroups[groupId] = true;
	renderFieldGroup(groupId);
	if (editor && !silent && tool.notify) tool.notify(group.savedMessage || 'Changes saved.', 'success');
}

function cancelFieldGroup(groupId) {
	openFieldGroupId = '';
	autoEditDismissedGroups[groupId] = true;
	renderFieldGroup(groupId);
}

function handleRecordAction(button) {
	var action = button.getAttribute('data-record-action');
	var viewId = button.getAttribute('data-record-view');
	var index = parseInt(button.getAttribute('data-record-idx'), 10);
	if (action === 'edit') openRecordEditor(viewId, index);
	else if (action === 'save') saveRecordEditor();
	else if (action === 'cancel') closeRecordEditor();
	else if (action === 'remove') requestRemoveRecord(button);
	else if (action === 'skill-add') addRecordSkill();
	else if (action === 'skill-remove') removeRecordSkill(parseInt(button.getAttribute('data-skill-index'), 10));
}

function handleGroupAction(button) {
	var action = button.getAttribute('data-group-action');
	var groupId = button.getAttribute('data-group-id') || openFieldGroupId;
	if (action === 'edit') openFieldGroupEditor(groupId);
	else if (action === 'save') saveFieldGroup(groupId);
	else if (action === 'cancel') cancelFieldGroup(groupId);
}

/* ── Read models for every repeating list ── */
var RECORD_VIEWS = {
	capabilities: {
		id: 'capabilities',
		containerId: 'cp-capabilities-container',
		icon: 'spark',
		untitled: 'Untitled capability',
		editorTitle: 'Edit capability',
		savedMessage: 'Capability saved.',
		removedMessage: 'Capability removed.',
		emptyTitle: 'No capabilities yet',
		emptyHint: 'Add what the company can deliver, with the evidence that supports it.',
		list: function() { return DB.industryOps.capabilities || []; },
		create: function() { return { name:'', description:'', serviceCategories:'', expertiseLevel:'', certified:'', relatedStandards:'', supportingDocs:'' }; },
		title: function(item) { return item.name; },
		chips: function(item) {
			return [
				{ label: item.expertiseLevel ? 'Expertise: ' + item.expertiseLevel : '', tone: 'accent' },
				{ label: item.certified === 'Yes' ? 'Certified: Yes' : '', tone: 'success' }
			];
		},
		note: function(item) { return item.description; },
		facts: function(item) {
			return [
				{ label: 'Expertise level', value: item.expertiseLevel },
				{ label: 'Certified for this work', value: item.certified },
				{ label: 'Service categories', value: item.serviceCategories },
				{ label: 'Standards', value: item.relatedStandards },
				{ label: 'Supporting documents', value: item.supportingDocs }
			];
		},
		fields: [
			{ key: 'name', label: 'Capability name', span: 2, placeholder: 'e.g. Seismic bridge retrofit' },
			{ key: 'serviceCategories', label: 'Service categories', span: 2, placeholder: 'Comma-separated, e.g. Bridge design, Seismic retrofit' },
			{ key: 'description', label: 'What it means in practice', type: 'textarea', rows: 3, placeholder: 'What the company delivers, for whom, and with what result' },
			{ key: 'expertiseLevel', label: 'Expertise level', type: 'select', options: EXPERTISE_LEVELS },
			{ key: 'certified', label: 'Certified for this work', type: 'select', options: ['Yes', 'No'] },
			{ key: 'relatedStandards', label: 'Related standards or regulations', span: 2, placeholder: 'e.g. CSA S6, ISO 9001' },
			{ key: 'supportingDocs', label: 'Supporting documents', span: 2, placeholder: 'Links or references to evidence' }
		]
	},

	taxes: {
		id: 'taxes',
		containerId: 'cp-taxes-container',
		icon: 'receipt',
		untitled: 'Untitled tax registration',
		editorTitle: 'Edit tax registration',
		savedMessage: 'Tax registration saved.',
		removedMessage: 'Tax registration removed.',
		emptyTitle: 'No tax registrations yet',
		emptyHint: 'Add each sales tax number the company uses on invoices.',
		list: function() { return DB.salesTaxDefinitions; },
		create: function() { return { name:'', rate:'', taxNumber:'', notes:'' }; },
		title: function(item) { return item.name; },
		chips: function(item) { return []; },
		facts: function(item) {
			return [
				{ label: 'Rate', value: item.rate },
				{ label: 'Tax number', value: item.taxNumber },
				{ label: 'Notes', value: item.notes }
			];
		},
		fields: [
			{ key: 'name', label: 'Tax name', span: 2, placeholder: 'e.g. Canada GST' },
			{ key: 'rate', label: 'Rate', placeholder: 'e.g. 5%' },
			{ key: 'taxNumber', label: 'Tax number / ID', placeholder: 'e.g. 123456789 RT0001' },
			{ key: 'notes', label: 'Notes', span: 2, placeholder: 'Where this registration applies' }
		]
	},

	offices: {
		id: 'offices',
		containerId: 'cp-offices-container',
		icon: 'pin',
		untitled: 'Untitled office',
		editorTitle: 'Edit office',
		savedMessage: 'Office saved.',
		removedMessage: 'Office removed.',
		emptyTitle: 'No other offices yet',
		emptyHint: 'Add branches, warehouses and satellite locations.',
		list: function() { return DB.otherOffices; },
		create: function() { return { name:'', type:'branch', address:'', city:'', state:'', postal:'', country:'', email:'', phone:'' }; },
		title: function(item) { return item.name; },
		subtitle: function(item) { var location = [item.city, item.country].filter(Boolean).join(', '); return location ? 'Location: ' + location : ''; },
		chips: function(item) { return [{ label: officeTypeLabel(item.type) ? 'Type: ' + officeTypeLabel(item.type) : '', tone: 'neutral' }]; },
		facts: function(item) {
			return [
				{ label: 'Type', value: officeTypeLabel(item.type) },
				{ label: 'Address', value: [item.address, item.postal].filter(Boolean).join(', ') },
				{ label: 'Email', value: item.email },
				{ label: 'Phone', value: item.phone }
			];
		},
		fields: [
			{ key: 'name', label: 'Office name', span: 2, placeholder: 'e.g. Alberta Operations Centre' },
			{ key: 'type', label: 'Type', type: 'select', options: ['Branch', 'Satellite Office', 'Warehouse', 'Retail Location', 'Other'] },
			{ key: 'address', label: 'Street address', span: 2 },
			{ key: 'city', label: 'City' },
			{ key: 'state', label: 'State / province' },
			{ key: 'postal', label: 'Postal / ZIP' },
			{ key: 'country', label: 'Country' },
			{ key: 'email', label: 'Email', type: 'email' },
			{ key: 'phone', label: 'Phone' }
		]
	},

	contacts: {
		id: 'contacts',
		containerId: 'cp-contacts-container',
		icon: 'users',
		untitled: 'Untitled contact',
		editorTitle: 'Edit contact',
		savedMessage: 'Contact saved.',
		removedMessage: 'Contact removed.',
		emptyTitle: 'No other contacts yet',
		emptyHint: 'Add the people clients and partners should reach.',
		list: function() { return DB.contacts.others; },
		create: function() { return { name:'', title:'', email:'', phone:'', linkedin:'' }; },
		title: function(item) { return item.name; },
		chips: function(item) { return [{ label: item.title ? 'Title: ' + item.title : '', tone: 'neutral' }]; },
		facts: function(item) {
			return [
				{ label: 'Title', value: item.title },
				{ label: 'Email', value: item.email },
				{ label: 'Phone', value: item.phone },
				{ label: 'LinkedIn', value: item.linkedin }
			];
		},
		fields: [
			{ key: 'name', label: 'Full name', span: 2 },
			{ key: 'title', label: 'Title / position', span: 2 },
			{ key: 'email', label: 'Email', type: 'email' },
			{ key: 'phone', label: 'Phone' },
			{ key: 'linkedin', label: 'LinkedIn URL', type: 'url', span: 2 }
		]
	},

	certs: {
		id: 'certs',
		containerId: 'cp-certs-container',
		icon: 'shield',
		untitled: 'Untitled document',
		editorTitle: 'Edit document',
		savedMessage: 'Document saved.',
		removedMessage: 'Document removed.',
		emptyTitle: 'No documents yet',
		emptyHint: 'Add licences, insurance certificates and certifications.',
		list: function() { return DB.documents.certificates || []; },
		create: function() { return { name:'', type:'', effectiveDate:'', expiryDate:'', file:'', isValid:null, description:'' }; },
		title: function(item) { return item.name; },
		chips: function(item) {
			return [
				{ label: item.type ? 'Type: ' + item.type : '', tone: 'neutral' },
				{ label: item.isValid === true ? 'Status: Valid' : (item.isValid === false ? 'Status: Expired' : ''), tone: item.isValid === false ? 'danger' : 'success' }
			];
		},
		facts: function(item) {
			return [
				{ label: 'Type', value: item.type },
				{ label: 'Status', value: item.isValid === true ? 'Valid' : (item.isValid === false ? 'Expired' : '') },
				{ label: 'Effective', value: item.effectiveDate },
				{ label: 'Expires', value: item.expiryDate },
				{ label: 'File', value: item.file },
				{ label: 'Description', value: item.description }
			];
		},
		fields: [
			{ key: 'name', label: 'Document name', span: 2 },
			{ key: 'type', label: 'Document type', type: 'select', options: DOC_TYPES },
			{ key: 'isValid', label: 'Currently valid', type: 'boolean' },
			{ key: 'effectiveDate', label: 'Effective date', type: 'date' },
			{ key: 'expiryDate', label: 'Expiry date', type: 'date' },
			{ key: 'file', label: 'File reference', span: 2, placeholder: 'File link or reference' },
			{ key: 'description', label: 'Description', span: 2 }
		]
	},

	refletters: {
		id: 'refletters',
		containerId: 'cp-refletters-container',
		icon: 'mail',
		untitled: 'Untitled reference letter',
		editorTitle: 'Edit reference letter',
		savedMessage: 'Reference letter saved.',
		removedMessage: 'Reference letter removed.',
		emptyTitle: 'No reference letters yet',
		emptyHint: 'Add letters from clients and partners who can vouch for the work.',
		list: function() { return DB.referenceLetters || []; },
		create: function() { return { title:'', file:'', issuedBy:'', issueDate:'', summary:'', associatedProjects:'' }; },
		title: function(item) { return item.title; },
		chips: function(item) { return [{ label: item.issuedBy ? 'Issued by: ' + item.issuedBy : '', tone: 'neutral' }]; },
		note: function(item) { return item.summary; },
		facts: function(item) {
			return [
				{ label: 'Issued by', value: item.issuedBy },
				{ label: 'Issued', value: item.issueDate },
				{ label: 'Projects', value: item.associatedProjects },
				{ label: 'File', value: item.file }
			];
		},
		fields: [
			{ key: 'title', label: 'Letter title', span: 2 },
			{ key: 'issuedBy', label: 'Issued by' },
			{ key: 'issueDate', label: 'Issue date', type: 'date' },
			{ key: 'associatedProjects', label: 'Projects it covers', span: 2 },
			{ key: 'file', label: 'File reference', span: 2 },
			{ key: 'summary', label: 'Summary / comments', type: 'textarea', rows: 3 }
		]
	},

	'assets-owned': {
		id: 'assets-owned',
		containerId: 'cp-assets-owned-container',
		icon: 'truck',
		untitled: 'Untitled asset',
		editorTitle: 'Edit owned asset',
		savedMessage: 'Asset saved.',
		removedMessage: 'Asset removed.',
		emptyTitle: 'No owned assets yet',
		emptyHint: 'Add equipment, vehicles and facilities the company owns.',
		list: function() { return DB.assets.owned || []; },
		create: function() { return { name:'', type:'', quantity:'', description:'', ownership:'', readiness:'', technicalSpecs:'', certifications:'' }; },
		title: function(item) { return item.name; },
		chips: function(item) {
			return [
				{ label: item.type ? 'Type: ' + item.type : '', tone: 'neutral' },
				{ label: item.readiness ? 'Readiness: ' + item.readiness : '', tone: readinessTone(item.readiness) }
			];
		},
		note: function(item) { return item.description; },
		facts: function(item) {
			return [
				{ label: 'Quantity', value: item.quantity },
				{ label: 'Ownership', value: item.ownership },
				{ label: 'Readiness', value: item.readiness },
				{ label: 'Certifications', value: item.certifications },
				{ label: 'Technical specs', value: item.technicalSpecs }
			];
		},
		fields: [
			{ key: 'name', label: 'Asset name', span: 2 },
			{ key: 'type', label: 'Asset type', type: 'select', options: ASSET_TYPES },
			{ key: 'quantity', label: 'Quantity', type: 'number', min: 0 },
			{ key: 'description', label: 'Description', span: 2 },
			{ key: 'ownership', label: 'Ownership', type: 'select', options: OWNERSHIP_TYPES },
			{ key: 'readiness', label: 'Readiness', type: 'select', options: READINESS_TYPES },
			{ key: 'technicalSpecs', label: 'Technical specs', type: 'textarea', rows: 2 },
			{ key: 'certifications', label: 'Certifications', span: 2 }
		]
	},

	othersocial: {
		id: 'othersocial',
		containerId: 'cp-othersocial-container',
		icon: 'link',
		untitled: 'Untitled social link',
		editorTitle: 'Edit social link',
		savedMessage: 'Social link saved.',
		removedMessage: 'Social link removed.',
		emptyTitle: 'No extra social links yet',
		emptyHint: 'Add any channel that is not covered by the social profiles card.',
		list: function() { return DB.weblinks.otherSocials || []; },
		create: function() { return { platform:'', url:'' }; },
		title: function(item) { return item.platform; },
		facts: function(item) { return [{ label: 'URL', value: item.url }]; },
		actionsHtml: function(item) { return recordResearchButtonHtml(item.url); },
		fields: [
			{ key: 'platform', label: 'Platform', span: 2, placeholder: 'e.g. Threads, Pinterest' },
			{ key: 'url', label: 'URL', type: 'url', span: 2, placeholder: 'https://' }
		]
	},

	otherweb: {
		id: 'otherweb',
		containerId: 'cp-otherweb-container',
		icon: 'globe',
		untitled: 'Untitled web source',
		editorTitle: 'Edit web source',
		savedMessage: 'Web source saved.',
		removedMessage: 'Web source removed.',
		emptyTitle: 'No other web sources yet',
		emptyHint: 'Add catalogues, directories or extra company pages.',
		list: function() { return DB.weblinks.otherWebSources || []; },
		create: function() { return { label:'', url:'' }; },
		title: function(item) { return item.label; },
		facts: function(item) { return [{ label: 'URL', value: item.url }]; },
		actionsHtml: function(item) { return recordResearchButtonHtml(item.url); },
		fields: [
			{ key: 'label', label: 'Label', span: 2, placeholder: 'e.g. Product catalogue' },
			{ key: 'url', label: 'URL', type: 'url', span: 2, placeholder: 'https://' }
		]
	},

	'assets-partner': {		id: 'assets-partner',
		containerId: 'cp-assets-partner-container',
		icon: 'share',
		untitled: 'Untitled partner asset',
		editorTitle: 'Edit partner asset',
		savedMessage: 'Partner asset saved.',
		removedMessage: 'Partner asset removed.',
		emptyTitle: 'No partner assets yet',
		emptyHint: 'Add resources available through partners and alliances.',
		list: function() { return DB.assets.partnerAccessible || []; },
		create: function() { return { name:'', type:'', quantity:'', description:'', reliability:'', readiness:'', technicalSpecs:'', certifications:'' }; },
		title: function(item) { return item.name; },
		chips: function(item) {
			return [
				{ label: item.type ? 'Type: ' + item.type : '', tone: 'neutral' },
				{ label: item.readiness ? 'Readiness: ' + item.readiness : '', tone: readinessTone(item.readiness) }
			];
		},
		note: function(item) { return item.description; },
		facts: function(item) {
			return [
				{ label: 'Quantity', value: item.quantity },
				{ label: 'Reliability', value: item.reliability },
				{ label: 'Readiness', value: item.readiness },
				{ label: 'Certifications', value: item.certifications },
				{ label: 'Technical specs', value: item.technicalSpecs }
			];
		},
		fields: [
			{ key: 'name', label: 'Asset name', span: 2 },
			{ key: 'type', label: 'Asset type', type: 'select', options: ASSET_TYPES },
			{ key: 'quantity', label: 'Quantity', type: 'number', min: 0 },
			{ key: 'description', label: 'Description', span: 2 },
			{ key: 'reliability', label: 'Reliability', type: 'select', options: RELIABILITY_TYPES },
			{ key: 'readiness', label: 'Readiness', type: 'select', options: READINESS_TYPES },
			{ key: 'technicalSpecs', label: 'Technical specs', type: 'textarea', rows: 2 },
			{ key: 'certifications', label: 'Certifications', span: 2 }
		]
	},

	hr: {
		id: 'hr',
		containerId: 'cp-hr-container',
		icon: 'users2',
		untitled: 'Untitled staff member',
		editorTitle: 'Edit staff member',
		savedMessage: 'Staff member saved.',
		removedMessage: 'Staff member removed.',
		emptyTitle: 'No staff members yet',
		emptyHint: 'Add the roles the team can staff, with the skills behind them.',
		list: function() { return DB.humanResources.staffCapabilities || []; },
		create: function() { return { name:'', role:'', experience:'', educationLevel:'', skills:[] }; },
		title: function(item) { return item.role || item.name; },
		subtitle: function(item) { return item.role && item.name ? 'Person: ' + item.name : ''; },
		chips: function(item) {
			return [
				{ label: item.experience ? 'Experience: ' + item.experience : '', tone: 'accent' },
				{ label: item.educationLevel ? 'Education: ' + item.educationLevel : '', tone: 'neutral' }
			];
		},
		facts: function(item) {
			return [
				{ label: 'Experience', value: item.experience },
				{ label: 'Education level', value: item.educationLevel }
			];
		},
		bodyHtml: function(item) {
			var skills = item.skills || [];
			if (!skills.length) return '';
			var rows = '';
			for (var i = 0; i < skills.length; i++) {
				var skill = skills[i];
				rows += '<div class="cp-card-skill">' +
					'<span class="cp-card-skill-name">' + esc(skill.name || 'Unnamed skill') + '</span>' +
					(skill.years ? '<span class="cp-card-skill-meta">' + esc(skill.years) + ' yrs</span>' : '') +
					(skill.level ? '<span class="cp-tag cp-tag-neutral">' + esc(skill.level) + '</span>' : '') +
					(skill.certification ? '<span class="cp-card-skill-meta">' + esc(skill.certification) + '</span>' : '') +
				'</div>';
			}
			return '<div class="cp-card-skills">' + rows + '</div>';
		},
		nested: {
			key: 'skills',
			label: 'Skills',
			emptyText: 'No skills listed yet.',
			addLabel: 'Add skill',
			create: function() { return { name:'', years:'', level:'', certification:'' }; },
			fields: [
				{ key: 'name', label: 'Skill', placeholder: 'e.g. Structural design', span: 2 },
				{ key: 'years', label: 'Years', placeholder: 'e.g. 10' },
				{ key: 'level', label: 'Level', type: 'select', options: SKILL_LEVELS },
				{ key: 'certification', label: 'Certification', placeholder: 'e.g. P.Eng.' }
			]
		},
		fields: [
			{ key: 'role', label: 'Role', span: 2, placeholder: 'e.g. Site Superintendent' },
			{ key: 'name', label: 'Name (optional)' },
			{ key: 'experience', label: 'Experience', placeholder: 'e.g. 10 years' },
			{ key: 'educationLevel', label: 'Education level', type: 'select', options: EDUCATION_LEVELS }
		]
	},

	revenues: {
		id: 'revenues',
		containerId: 'cp-revenues-container',
		icon: 'chart',
		untitled: 'Untitled year',
		editorTitle: 'Edit revenue year',
		savedMessage: 'Revenue year saved.',
		removedMessage: 'Revenue year removed.',
		emptyTitle: 'No revenue history yet',
		emptyHint: 'Add one line per year so tender and grant reviews see the trend.',
		list: function() { return DB.financials.annualRevenues || []; },
		create: function() { return { year:'', revenue:'', netIncome:'' }; },
		title: function(item) { return item.year; },
		chips: function(item) { return []; },
		facts: function(item) {
			return [
				{ label: 'Revenue', value: formatAmount(item.revenue) },
				{ label: 'Net income', value: formatAmount(item.netIncome) }
			];
		},
		fields: [
			{ key: 'year', label: 'Year', type: 'number', placeholder: '2025' },
			{ key: 'revenue', label: 'Annual revenue', type: 'number', placeholder: '0' },
			{ key: 'netIncome', label: 'Net income', type: 'number', placeholder: '0' }
		]
	},

	projects: {
		id: 'projects',
		containerId: 'cp-projects-container',
		icon: 'folder',
		untitled: 'Untitled project',
		editorTitle: 'Edit reference project',
		savedMessage: 'Project saved.',
		removedMessage: 'Project removed.',
		emptyTitle: 'No reference projects yet',
		emptyHint: 'Add completed work that proves the company can deliver.',
		list: function() { return DB.referenceProjects || []; },
		create: function() { return { name:'', clientName:'', contractValue:'', location:'', description:'', startDate:'', endDate:'' }; },
		title: function(item) { return item.name; },
		subtitle: function(item) { return item.clientName ? 'Client: ' + item.clientName : ''; },
		chips: function(item) { return []; },
		note: function(item) { return item.description; },
		facts: function(item) {
			return [
				{ label: 'Contract value', value: item.contractValue },
				{ label: 'Location', value: item.location },
				{ label: 'Timeline', value: [item.startDate, item.endDate].filter(Boolean).join(' to ') }
			];
		},
		fields: [
			{ key: 'name', label: 'Project name', span: 2 },
			{ key: 'clientName', label: 'Client' },
			{ key: 'contractValue', label: 'Contract value', placeholder: 'e.g. $4.2M' },
			{ key: 'location', label: 'Location' },
			{ key: 'startDate', label: 'Start date', type: 'date' },
			{ key: 'endDate', label: 'End date', type: 'date' },
			{ key: 'description', label: 'Description / scope', type: 'textarea', rows: 3 }
		]
	}
};

function officeTypeLabel(type) {
	var labels = { branch: 'Branch', satellite: 'Satellite office', warehouse: 'Warehouse', retail: 'Retail location', other: 'Other' };
	return labels[type] || '';
}

function readinessTone(readiness) {
	if (!readiness) return 'neutral';
	if (readiness.indexOf('Ready (Immediate)') === 0 || readiness.indexOf('Ready (< 1') === 0) return 'success';
	if (readiness === 'Not Available') return 'danger';
	return 'warning';
}

/* ── Shared media library and invoice branding ──
   brandAssets is the only image library. Invoicing stores references to
   library images in invoicing.logos, which is also the invoice builder's
   layout contract. logoUrl and logoName are compatibility mirrors only -
   they are always derived and never edited directly. */
function normalizeBrandImageUrl(value) {
	return String(value || '').trim().slice(0, 2000);
}

function normalizeBrandAssetKind(value) {
	var kind = String(value || '').trim();
	if (!kind) return 'Other';
	var kinds = Array.isArray(BRAND_IMAGE_KINDS) ? BRAND_IMAGE_KINDS : [];
	for (var i = 0; i < kinds.length; i++) {
		if (kinds[i].toLowerCase() === kind.toLowerCase()) return kinds[i];
	}
	var aliases = BRAND_IMAGE_KIND_ALIASES || {};
	var aliasKey = kind.toLowerCase();
	var alias = Object.prototype.hasOwnProperty.call(aliases, aliasKey) ? aliases[aliasKey] : '';
	return alias || 'Other';
}

function brandAssetById(assetId) {
	var cleanId = String(assetId || '').trim();
	if (!cleanId || !Array.isArray(DB.brandAssets)) return null;
	for (var i = 0; i < DB.brandAssets.length; i++) {
		if (String(DB.brandAssets[i].id || '') === cleanId) return DB.brandAssets[i];
	}
	return null;
}

function brandAssetByUrl(imageUrl) {
	var cleanUrl = normalizeBrandImageUrl(imageUrl);
	if (!cleanUrl || !Array.isArray(DB.brandAssets)) return null;
	for (var i = 0; i < DB.brandAssets.length; i++) {
		if (normalizeBrandImageUrl(DB.brandAssets[i].url) === cleanUrl) return DB.brandAssets[i];
	}
	return null;
}

function mergeBrandAssetMetadata(targetAsset, duplicateAsset) {
	if (!targetAsset || !duplicateAsset) return;
	var targetKind = String(targetAsset.kind || '').trim();
	var duplicateKind = String(duplicateAsset.kind || '').trim();
	if (duplicateKind.toLowerCase() === 'company logo') {
		targetAsset.kind = duplicateKind;
	} else if ((!targetKind || targetKind === 'Other') && duplicateKind) {
		targetAsset.kind = duplicateKind;
	}
	if (!String(targetAsset.name || '').trim() && String(duplicateAsset.name || '').trim()) {
		targetAsset.name = duplicateAsset.name;
	}
	if (!String(targetAsset.caption || '').trim() && String(duplicateAsset.caption || '').trim()) {
		targetAsset.caption = duplicateAsset.caption;
	}
	Object.keys(duplicateAsset).forEach(function(key) {
		if (targetAsset[key] === undefined || targetAsset[key] === null || targetAsset[key] === '') {
			targetAsset[key] = duplicateAsset[key];
		}
	});
}

function normalizeBrandAssets() {
	if (!Array.isArray(DB.brandAssets)) DB.brandAssets = [];
	var seenAssetIds = Object.create(null);
	var assetByUrl = Object.create(null);
	var normalizedAssets = [];
	DB.brandAssets.forEach(function(rawAsset) {
		if (!rawAsset || typeof rawAsset !== 'object' || Array.isArray(rawAsset)) return;
		var brandAsset = rawAsset;
		var assetId = String(brandAsset.id || '').trim();
		if (!assetId || seenAssetIds[assetId]) assetId = newId('bi');
		seenAssetIds[assetId] = true;
		brandAsset.id = assetId;
		brandAsset.url = normalizeBrandImageUrl(brandAsset.url);
		if (!brandAsset.url) return;
		brandAsset.kind = normalizeBrandAssetKind(brandAsset.kind);
		brandAsset.name = String(brandAsset.name || '').trim().slice(0, 120);
		brandAsset.caption = String(brandAsset.caption || '').trim().slice(0, 160);
		if (assetByUrl[brandAsset.url]) {
			mergeBrandAssetMetadata(assetByUrl[brandAsset.url], brandAsset);
			return;
		}
		assetByUrl[brandAsset.url] = brandAsset;
		normalizedAssets.push(brandAsset);
	});
	var companyLogoSeen = false;
	normalizedAssets.forEach(function(brandAsset) {
		if (brandAsset.kind !== 'Company logo') return;
		if (companyLogoSeen) brandAsset.kind = 'Logo variant';
		companyLogoSeen = true;
	});
	DB.brandAssets = normalizedAssets;
}

function ensureBrandAssetForImage(imageUrl, imageName, imageKind, imageCaption) {
	var cleanUrl = normalizeBrandImageUrl(imageUrl);
	if (!cleanUrl) return null;
	var existingAsset = brandAssetByUrl(cleanUrl);
	if (existingAsset) {
		if (!String(existingAsset.name || '').trim() && String(imageName || '').trim()) {
			existingAsset.name = String(imageName).trim().slice(0, 120);
		}
		if (!String(existingAsset.caption || '').trim() && String(imageCaption || '').trim()) {
			existingAsset.caption = String(imageCaption).trim().slice(0, 160);
		}
		return existingAsset;
	}
	var brandAsset = {
		id: newId('bi'),
		kind: normalizeBrandAssetKind(imageKind || 'Other'),
		name: String(imageName || '').trim().slice(0, 120),
		url: cleanUrl,
		caption: String(imageCaption || '').trim().slice(0, 160)
	};
	DB.brandAssets.push(brandAsset);
	return brandAsset;
}

function invoiceLogoEntries() {
	return DB.invoicing && Array.isArray(DB.invoicing.logos) ? DB.invoicing.logos : null;
}

function invoicePrimaryLogoIndex() {
	var logos = invoiceLogoEntries();
	if (!logos) return -1;
	for (var i = 0; i < logos.length; i++) {
		var logo = logos[i];
		if (!logo || logo.enabled === false) continue;
		if (String(logo.role || '') === 'company' && String(logo.placement || '') === 'header-left') return i;
	}
	for (var j = 0; j < logos.length; j++) {
		if (logos[j] && logos[j].enabled !== false) return j;
	}
	return -1;
}

function invoiceLogoAssetFromEntry(entry) {
	if (!entry) return null;
	return brandAssetById(entry.brandAssetId) || brandAssetByUrl(entry.url);
}

function invoiceLogoAsset() {
	var primaryIndex = invoicePrimaryLogoIndex();
	if (primaryIndex !== -1) return invoiceLogoAssetFromEntry(invoiceLogoEntries()[primaryIndex]);
	if (invoiceLogoEntries()) return null;
	if (!DB.invoicing) return null;
	return brandAssetByUrl(DB.invoicing.logoUrl);
}

function normalizeInvoiceLogoRole(role) {
	var cleanRole = String(role || '').trim();
	return cleanRole === 'company' || cleanRole === 'product' || cleanRole === 'additional'
		? cleanRole
		: 'additional';
}

function normalizeInvoiceLogoPlacement(placement) {
	var cleanPlacement = String(placement || '').trim();
	return cleanPlacement === 'header-left' || cleanPlacement === 'header-right' ||
		cleanPlacement === 'footer-left' || cleanPlacement === 'footer-right'
		? cleanPlacement
		: 'header-left';
}

function brandAssetKindForInvoiceRole(role) {
	if (role === 'company') return 'Company logo';
	if (role === 'product') return 'Product logo';
	return 'Invoice image';
}

function updateInvoiceLogoEntryFromAsset(entry, asset, forceName) {
	if (!entry || !asset) return entry;
	if (forceName || !String(entry.name || '').trim()) {
		entry.name = String(asset.name || asset.kind || 'Invoice image').slice(0, 80);
	}
	entry.brandAssetId = asset.id;
	entry.url = asset.url;
	if (!String(entry.id || '').trim()) entry.id = newId('logo');
	if (!String(entry.role || '').trim()) entry.role = 'company';
	if (!String(entry.placement || '').trim()) entry.placement = 'header-left';
	if (entry.enabled === undefined) entry.enabled = true;
	return entry;
}

function normalizeInvoiceLogosForLibrary() {
	if (!DB.invoicing || !Array.isArray(DB.invoicing.logos)) return;
	var seenLogoIds = Object.create(null);
	var normalizedLogos = [];
	DB.invoicing.logos.forEach(function(rawLogo) {
		if (!rawLogo || typeof rawLogo !== 'object' || Array.isArray(rawLogo)) return;
		var logo = rawLogo;
		var logoUrl = normalizeBrandImageUrl(logo.url);
		var brandAsset = brandAssetById(logo.brandAssetId) || brandAssetByUrl(logoUrl);
		if (!brandAsset && logoUrl) {
			brandAsset = ensureBrandAssetForImage(
				logoUrl,
				logo.name,
				brandAssetKindForInvoiceRole(logo.role),
				'Used on invoices'
			);
		}
		if (!brandAsset) return;
		logo.id = String(logo.id || '').trim();
		if (!logo.id || seenLogoIds[logo.id]) logo.id = newId('logo');
		seenLogoIds[logo.id] = true;
		updateInvoiceLogoEntryFromAsset(logo, brandAsset, false);
		logo.name = String(logo.name || '').trim().slice(0, 80);
		logo.role = normalizeInvoiceLogoRole(logo.role);
		logo.placement = normalizeInvoiceLogoPlacement(logo.placement);
		logo.enabled = logo.enabled !== false;
		normalizedLogos.push(logo);
	});
	DB.invoicing.logos = normalizedLogos;
}

function syncInvoiceLogoCompatibility() {
	if (!DB.invoicing) return;
	var primaryIndex = invoicePrimaryLogoIndex();
	var primaryEntry = primaryIndex === -1 ? null : invoiceLogoEntries()[primaryIndex];
	var primaryAsset = invoiceLogoAssetFromEntry(primaryEntry);
	var legacyAsset = invoiceLogoEntries() ? null : brandAssetByUrl(DB.invoicing.logoUrl);
	var invoiceAsset = primaryAsset || legacyAsset;
	if (invoiceAsset) {
		DB.invoicing.logoUrl = invoiceAsset.url;
		DB.invoicing.logoName = String(
			(primaryEntry && primaryEntry.name) || invoiceAsset.name || invoiceAsset.kind || 'Invoice logo'
		).slice(0, 160);
	} else {
		DB.invoicing.logoUrl = '';
		DB.invoicing.logoName = '';
	}
}

function normalizeInvoiceBranding() {
	if (!DB.invoicing || typeof DB.invoicing !== 'object' || Array.isArray(DB.invoicing)) return;
	if (!Array.isArray(DB.brandAssets)) DB.brandAssets = [];
	if (Array.isArray(DB.invoicing.logos)) {
		normalizeInvoiceLogosForLibrary();
	} else {
		if (DB.invoicing.logos !== undefined && DB.invoicing.logos !== null) delete DB.invoicing.logos;
		var legacyLogoUrl = normalizeBrandImageUrl(DB.invoicing.logoUrl);
		if (legacyLogoUrl) {
			var legacyKind = identityLogoAsset() ? 'Invoice image' : 'Company logo';
			ensureBrandAssetForImage(
				legacyLogoUrl,
				DB.invoicing.logoName || 'Invoice logo',
				legacyKind,
				'Imported from the invoice logo'
			);
		}
	}
	/* Invoice imports can add a second Company logo. Re-run the library
	   normalizer so the one-company-logo rule still holds. */
	normalizeBrandAssets();
	syncInvoiceLogoCompatibility();
}

function removeInvoiceReferencesForAsset(brandAsset) {
	if (!DB.invoicing || !brandAsset) return;
	var brandAssetUrl = normalizeBrandImageUrl(brandAsset.url);
	if (Array.isArray(DB.invoicing.logos)) {
		DB.invoicing.logos = DB.invoicing.logos.filter(function(logo) {
			if (!logo || typeof logo !== 'object') return false;
			return String(logo.brandAssetId || '') !== String(brandAsset.id || '') &&
				normalizeBrandImageUrl(logo.url) !== brandAssetUrl;
		});
	}
	if (normalizeBrandImageUrl(DB.invoicing.logoUrl) === brandAssetUrl) {
		DB.invoicing.logoUrl = '';
		DB.invoicing.logoName = '';
	}
}

/* ── Company identity hero ──
   The identity card reads as a compact company page: cover, logo, legal name,
   chips and the three contact channels, with a single Edit action. The logo
   is stored in the shared image library so invoices and documents reuse it. */
function identityLogoAssetIndex() {
	var assets = DB.brandAssets || [];
	for (var i = 0; i < assets.length; i++) {
		if (String(assets[i].kind || '').toLowerCase() === 'company logo') return i;
	}
	for (var j = 0; j < assets.length; j++) {
		var fallbackKind = String(assets[j].kind || '').toLowerCase();
		if (fallbackKind.indexOf('logo') !== -1 && fallbackKind.indexOf('product') === -1) return j;
	}
	return -1;
}

function identityLogoAsset() {
	var index = identityLogoAssetIndex();
	return index === -1 ? null : DB.brandAssets[index];
}

function identityChannels() {
	return {
		website: String(DB.weblinks.website || DB.headquarters.website || '').trim(),
		email: String(DB.headquarters.email || DB.weblinks.email || '').trim(),
		phone: String(DB.headquarters.phone || '').trim()
	};
}

function identityCompleteness(data) {
	var channels = identityChannels();
	var checks = [
		!!String(data.legalName || '').trim(),
		!!identityLogoAsset(),
		!!String(data.companyType || '').trim(),
		!!String(data.yearEstablished || '').trim(),
		!!String(data.numEmployees || '').trim(),
		!!channels.website,
		!!channels.email,
		!!channels.phone
	];
	var doneChecks = 0;
	for (var i = 0; i < checks.length; i++) {
		if (checks[i]) doneChecks++;
	}
	return { done: doneChecks, total: checks.length };
}

function identityContactTileHtml(iconName, label, value, href) {
	var text = String(value || '').trim();
	if (!text) {
		return '<div class="cp-hero-contact is-empty">' +
			'<span class="cp-hero-contact-icon">' + iconSvg(iconName) + '</span>' +
			'<span class="cp-hero-contact-body"><span class="cp-hero-contact-label">' + esc(label) + '</span>' +
			'<span class="cp-hero-contact-value">Not set</span></span></div>';
	}
	var tag = href ? 'a' : 'div';
	var attributes = href ? ' href="' + esc(href) + '"' + (href.indexOf('http') === 0 ? ' target="_blank" rel="noopener"' : '') : '';
	return '<' + tag + attributes + ' class="cp-hero-contact">' +
		'<span class="cp-hero-contact-icon">' + iconSvg(iconName) + '</span>' +
		'<span class="cp-hero-contact-body"><span class="cp-hero-contact-label">' + esc(label) + '</span>' +
		'<span class="cp-hero-contact-value">' + esc(text) + '</span></span></' + tag + '>';
}

function companyIdentityHeroHtml(data) {
	var logoAsset = identityLogoAsset();
	var channels = identityChannels();
	var completeness = identityCompleteness(data);
	var percent = Math.round((completeness.done / completeness.total) * 100);
	var chips = [];
	if (data.companyType) chips.push({ label: companyTypeLabel(data.companyType), tone: 'accent' });
	if (data.yearEstablished) chips.push({ label: 'Since ' + data.yearEstablished, tone: 'neutral' });
	if (data.numEmployees) chips.push({ label: data.numEmployees + ' employees', tone: 'neutral' });
	var industry = industryLabel(DB.industryOps.primaryIndustry);
	if (industry) chips.push({ label: industry, tone: 'muted' });
	var title = data.legalName || data.tradeName;
	var subtitle = data.legalName && data.tradeName ? data.tradeName : '';
	var websiteText = channels.website.replace(/^https?:\/\//, '');
	return '<article class="cp-card cp-card-wide cp-identity-hero">' +
		'<div class="cp-hero-cover"></div>' +
		'<div class="cp-hero-actions">' +
			'<button type="button" class="cp-btn cp-btn-sm cp-hero-edit" data-group-action="edit" data-group-id="company-identity">' + iconSvg('pencil') + 'Edit details</button>' +
		'</div>' +
		'<div class="cp-hero-body">' +
			'<div class="cp-hero-logo' + (logoAsset ? ' has-image' : '') + '">' +
				(logoAsset ? '<img src="' + esc(logoAsset.url) + '" alt="">' : iconSvg('building')) +
			'</div>' +
			'<div class="cp-hero-text">' +
				'<h3 class="cp-hero-title' + (title ? '' : ' is-empty') + '">' + (title ? esc(title) : 'Add the company name') + '</h3>' +
				(subtitle ? '<p class="cp-hero-subtitle">' + esc(subtitle) + '</p>' : '') +
				(chips.length ? '<div class="cp-hero-chips">' + recordChipsHtml(chips) + '</div>' : '') +
			'</div>' +
		'</div>' +
		'<div class="cp-hero-contacts">' +
			identityContactTileHtml('mail', 'Email', channels.email, channels.email ? 'mailto:' + channels.email : '') +
			identityContactTileHtml('phone', 'Phone', channels.phone, channels.phone ? 'tel:' + channels.phone.replace(/[^+0-9]/g, '') : '') +
			identityContactTileHtml('globe', 'Website', websiteText, channels.website) +
		'</div>' +
		'<div class="cp-hero-complete">' +
			'<div class="cp-hero-complete-head"><span>Company profile strength</span><span>' + completeness.done + ' of ' + completeness.total + '</span></div>' +
			'<div class="cp-hero-complete-bar"><span style="width:' + percent + '%"></span></div>' +
		'</div>' +
	'</article>';
}

function identityLogoFieldInnerHtml() {
	var asset = identityLogoAsset();
	var canUpload = typeof tool.requestUpload === 'function';
	return '<span class="cp-label">Company logo</span>' +
		'<div class="cp-identity-logo-row">' +
			'<div class="cp-identity-logo-preview' + (asset ? ' has-image' : '') + '">' +
				(asset ? '<img src="' + esc(asset.url) + '" alt="Company logo preview">' : iconSvg('building')) +
			'</div>' +
			'<div class="cp-identity-logo-actions">' +
				(canUpload ? '<button type="button" class="cp-btn cp-btn-sm" data-identity-logo-action="upload">' + (asset ? 'Replace logo' : 'Upload logo') + '</button>' : '') +
				(asset ? '<button type="button" class="cp-btn cp-btn-sm cp-btn-danger" data-identity-logo-action="remove">Remove</button>' : '') +
			'</div>' +
			(!canUpload ? '<div class="cp-logo-url"><label class="cp-label" for="cp-identity-logo-url">Logo URL</label>' +
				'<div class="cp-identity-logo-url-row"><input type="url" class="cp-input" id="cp-identity-logo-url" placeholder="https://example.com/logo.png" value="' + esc(asset ? asset.url : '') + '">' +
				'<button type="button" class="cp-btn cp-btn-sm" data-identity-logo-action="apply-url">Use link</button></div></div>' : '') +
		'</div>' +
		'<span class="cp-field-help">The logo is stored in the shared image library and reused on documents, invoices and listings.</span>';
}

function identityLogoFieldHtml() {
	return '<div class="cp-identity-logo-field" data-identity-logo-field>' + identityLogoFieldInnerHtml() + '</div>';
}

function renderIdentityLogoField() {
	var holder = document.querySelector('[data-identity-logo-field]');
	if (holder) holder.innerHTML = identityLogoFieldInnerHtml();
}

function handleIdentityLogoAction(button) {
	var action = button.getAttribute('data-identity-logo-action');
	if (action === 'upload') { uploadIdentityLogo(); return; }
	if (action === 'apply-url') { applyIdentityLogoUrl(); return; }
	if (action === 'remove') {
		if (button.getAttribute('data-armed') !== '1') {
			button.setAttribute('data-armed', '1');
			button.textContent = 'Click again to remove';
			return;
		}
		removeIdentityLogo();
	}
}

function setIdentityLogo(url, name) {
	var cleanUrl = normalizeBrandImageUrl(url);
	if (!cleanUrl) return;
	if (!Array.isArray(DB.brandAssets)) DB.brandAssets = [];
	var currentCompanyIndex = identityLogoAssetIndex();
	var currentCompanyAsset = currentCompanyIndex === -1 ? null : DB.brandAssets[currentCompanyIndex];
	var logoAsset = brandAssetByUrl(cleanUrl);
	if (!logoAsset) {
		logoAsset = currentCompanyAsset;
		if (logoAsset) {
			logoAsset.url = cleanUrl;
		} else {
			logoAsset = ensureBrandAssetForImage(
				cleanUrl,
				name || 'Company logo',
				'Company logo',
				'Used on documents and invoices'
			);
		}
	}
	if (!logoAsset) return;
	if (currentCompanyAsset && currentCompanyAsset !== logoAsset && String(currentCompanyAsset.kind || '').toLowerCase() === 'company logo') {
		currentCompanyAsset.kind = 'Logo variant';
	}
	logoAsset.kind = 'Company logo';
	if (name) logoAsset.name = String(name).slice(0, 120);
	if (!String(logoAsset.caption || '').trim()) logoAsset.caption = 'Used on documents and invoices';
	saveDB();
	renderIdentityLogoField();
	renderBrandAssets();
	if (tool.notify) tool.notify('Company logo saved.', 'success');
}

function removeIdentityLogo() {
	var index = identityLogoAssetIndex();
	if (index === -1) return;
	removeBrandAssetAt(index, 'Company logo removed.');
	renderIdentityLogoField();
}

function applyIdentityLogoUrl() {
	var input = el('cp-identity-logo-url');
	var url = String(input ? input.value : '').trim();
	if (!url) {
		if (tool.notify) tool.notify('Paste an image link first.', 'warning');
		return;
	}
	setIdentityLogo(url, 'Company logo');
}

function uploadIdentityLogo() {
	if (typeof tool.requestUpload !== 'function') {
		if (tool.notify) tool.notify('Uploads are not enabled - paste an image link instead.', 'warning');
		return;
	}
	tool.requestUpload('image/*', function(uploadError, uploadedFile) {
		if (uploadError) {
			if (tool.notify) tool.notify('Logo upload failed: ' + uploadError, 'error');
			return;
		}
		if (!uploadedFile || !uploadedFile.url) {
			if (tool.notify) tool.notify('No image selected.', 'warning');
			return;
		}
		if (uploadedFile.size && uploadedFile.size > BRAND_IMAGE_MAX_BYTES) {
			if (tool.notify) tool.notify('The image must be 5 MB or smaller.', 'warning');
			return;
		}
		if (!isAllowedBrandImage(uploadedFile)) {
			if (tool.notify) tool.notify('Use a PNG, JPG, SVG or WebP image.', 'warning');
			return;
		}
		setIdentityLogo(uploadedFile.url, String(uploadedFile.name || '').replace(/\.[^.]+$/, '') || 'Company logo');
	});
}

var FIELD_GROUPS = {
	'hq-location': {
		id: 'hq-location',
		containerId: 'cp-hq-location',
		icon: 'pin',
		title: 'Headquarters location',
		hint: 'Where the business is registered and reached by post',
		target: function() { return DB.headquarters; },
		titleValue: function(data) { return data.name || 'Headquarters'; },
		subtitle: 'Main office',
		savedMessage: 'Headquarters saved.',
		facts: function(data) {
			return [
				{ label: 'Address', value: [data.address, data.city, data.state, data.postal].filter(Boolean).join(', ') },
				{ label: 'Country', value: data.country }
			];
		},
		fields: [
			{ key: 'name', label: 'Office / location name', span: 2, placeholder: 'e.g. Corporate Headquarters' },
			{ key: 'address', label: 'Street address', span: 2, placeholder: 'Street address, building, suite' },
			{ key: 'city', label: 'City' },
			{ key: 'state', label: 'State / province' },
			{ key: 'postal', label: 'Postal / ZIP code' },
			{ key: 'country', label: 'Country' }
		]
	},

	'hq-channels': {
		id: 'hq-channels',
		containerId: 'cp-hq-channels',
		icon: 'mail',
		title: 'Contact channels',
		hint: 'Used on the profile, invoices and tender documents',
		target: function() { return DB.headquarters; },
		savedMessage: 'Contact channels saved.',
		facts: function(data) {
			return [
				{ label: 'Email', value: data.email },
				{ label: 'Phone', value: data.phone },
				{ label: 'Website', value: data.website }
			];
		},
		fields: [
			{ key: 'email', label: 'Email', type: 'email', span: 2 },
			{ key: 'phone', label: 'Phone', span: 2 },
			{ key: 'website', label: 'Website', type: 'url', span: 2 }
		]
	},

	'billing-address': {
		id: 'billing-address',
		containerId: 'cp-billing-card',
		icon: 'card',
		title: 'Billing address',
		hint: 'Address used for invoicing and financial correspondence',
		target: function() { return DB.billingAddress; },
		savedMessage: 'Billing address saved.',
		chips: function(data) {
			return [{ label: data.sameAsHQ !== false ? 'Same as headquarters' : '', tone: 'success' }];
		},
		bodyHtml: function(data) {
			if (data.sameAsHQ === false) return '';
			var hq = DB.headquarters;
			var addressLine = [hq.address, hq.city, hq.state, hq.postal, hq.country].filter(Boolean).join(', ');
			return '<p class="cp-card-note">' + esc(addressLine || 'No headquarters address recorded yet.') + '</p>';
		},
		facts: function(data) {
			if (data.sameAsHQ !== false) {
				return [{ label: 'Billing email', value: data.email }];
			}
			return [
				{ label: 'Address', value: [data.address, data.city, data.state, data.postal].filter(Boolean).join(', ') },
				{ label: 'Country', value: data.country },
				{ label: 'Billing email', value: data.email }
			];
		},
		fields: [
			{ key: 'sameAsHQ', label: 'Use the headquarters address', type: 'boolean' },
			{ key: 'email', label: 'Billing email', type: 'email' },
			{ key: 'address', label: 'Street address', span: 2 },
			{ key: 'city', label: 'City' },
			{ key: 'state', label: 'State / province' },
			{ key: 'postal', label: 'Postal / ZIP code' },
			{ key: 'country', label: 'Country' }
		]
	},

	'weblink-channels': {
		id: 'weblink-channels',
		containerId: 'cp-weblink-channels',
		icon: 'link',
		title: 'Primary channels',
		hint: 'The links a client should use first',
		target: function() { return DB.weblinks; },
		savedMessage: 'Primary channels saved.',
		autoEditWhenMissing: true,
		isEmpty: function(data) { return !String(data.website || '').trim(); },
		bodyHtml: function(data) {
			return channelResearchRowHtml('globe', 'Website', data.website, 'Website') +
				channelResearchRowHtml('mail', 'Email', data.email, '') +
				channelResearchRowHtml('users', 'LinkedIn', data.linkedin, 'LinkedIn');
		},
		fields: [
			{ key: 'website', label: 'Website', type: 'url', span: 2, placeholder: 'https://' },
			{ key: 'email', label: 'Email', type: 'email', span: 2, placeholder: 'info@company.com' },
			{ key: 'linkedin', label: 'LinkedIn', type: 'url', span: 2, placeholder: 'https://linkedin.com/company/' }
		]
	},

	'weblink-social': {
		id: 'weblink-social',
		containerId: 'cp-weblink-social',
		icon: 'share',
		title: 'Social profiles',
		hint: 'Channels the company is active on',
		target: function() { return DB.weblinks; },
		savedMessage: 'Social profiles saved.',
		bodyHtml: function(data) {
			var channels = [
				{ label: 'Facebook', value: data.facebook },
				{ label: 'Instagram', value: data.instagram },
				{ label: 'X / Twitter', value: data.twitter },
				{ label: 'YouTube', value: data.youtube },
				{ label: 'TikTok', value: data.tiktok },
				{ label: 'WhatsApp', value: data.whatsapp }
			];
			var html = '';
			for (var i = 0; i < channels.length; i++) {
				if (!channels[i].value) continue;
				html += channelResearchRowHtml('link', channels[i].label, channels[i].value, channels[i].label);
			}
			return html || '<p class="cp-card-note">No social profiles recorded yet.</p>';
		},
		fields: [
			{ key: 'facebook', label: 'Facebook', type: 'url', span: 2, placeholder: 'https://facebook.com/' },
			{ key: 'instagram', label: 'Instagram', type: 'url', span: 2, placeholder: 'https://instagram.com/' },
			{ key: 'twitter', label: 'X / Twitter', type: 'url', span: 2, placeholder: 'https://x.com/' },
			{ key: 'youtube', label: 'YouTube', type: 'url', span: 2, placeholder: 'https://youtube.com/@' },
			{ key: 'tiktok', label: 'TikTok', type: 'url', span: 2, placeholder: 'https://tiktok.com/@' },
			{ key: 'whatsapp', label: 'WhatsApp', span: 2, placeholder: 'WhatsApp number or link' }
		]
	},

	'invoice-payment': {
		id: 'invoice-payment',
		containerId: 'cp-invoice-payment-card',
		icon: 'receipt',
		title: 'Fallback payment instructions',
		hint: 'Used only when no enabled payment method exists',
		target: function() { return DB.invoicing; },
		savedMessage: 'Payment instructions saved.',
		note: function(data) { return data.paymentInstructions || 'No payment instructions recorded yet.'; },
		fields: [
			{ key: 'paymentInstructions', label: 'Payment instructions', type: 'textarea', rows: 7, placeholder: 'Bank name, account name, account number, IBAN, SWIFT, payment terms...', help: 'One instruction per line reads best.' }
		]
	},

	'invoice-footer': {
		id: 'invoice-footer',
		containerId: 'cp-invoice-footer-card',
		icon: 'mail',
		title: 'Invoice footer note',
		hint: 'One short line at the bottom of the invoice',
		target: function() { return DB.invoicing; },
		savedMessage: 'Invoice footer note saved.',
		note: function(data) { return data.invoiceFooterNote || 'No footer note recorded yet.'; },
		fields: [
			{ key: 'invoiceFooterNote', label: 'Footer note', span: 2, maxLength: 160, placeholder: 'Registered in Canada - GST/HST number on file', help: '160 characters maximum.' }
		]
	},

	'company-identity': {		id: 'company-identity',
		containerId: 'cp-company-identity',
		icon: 'building',
		title: 'Company identity',
		hint: 'Legal details reused across tenders, contracts and invoices',
		target: function() { return DB.basicInfo; },
		titleValue: function(data) { return data.legalName || data.tradeName; },
		subtitle: 'Legal name',
		viewHtml: companyIdentityHeroHtml,
		editorExtraHtml: identityLogoFieldHtml,
		autoEditWhenEmpty: true,
		isEmpty: function(data) {
			return !data.legalName && !data.tradeName && !data.companyType && !data.yearEstablished && !data.numEmployees && !data.businessNumber;
		},
		savedMessage: 'Company identity saved.',
		chips: function(data) {
		return [
			{ label: companyTypeLabel(data.companyType), tone: 'accent' },
			{ label: data.numEmployees ? data.numEmployees + ' employees' : '', tone: 'neutral' }
		];
		},
		facts: function(data) {
		return [
			{ label: 'Trade name', value: data.tradeName },
			{ label: 'Established', value: data.yearEstablished },
			{ label: 'Employees', value: data.numEmployees },
			{ label: 'Registration / business number', value: data.businessNumber }
		];
		},
		afterSave: function() {
		// Non-profit and charity records usually work with grants, so offer that area once.
		var companyType = DB.basicInfo.companyType;
		if (companyType !== 'nonprofit' && companyType !== 'registered-charity') return;
		var focus = profileFocusSet();
		if (focus.has('grants')) return;
		focus.add('grants');
		DB.profile.focus = focusToList(focus);
		},
		fields: [
		{ key: 'legalName', label: 'Legal company name', span: 2, placeholder: 'Registered legal name' },
		{ key: 'tradeName', label: 'Trade name / DBA', span: 2, placeholder: 'Doing business as (if different)' },
		{ key: 'companyType', label: 'Company type', type: 'select', options: COMPANY_TYPE_OPTIONS },
		{ key: 'yearEstablished', label: 'Year established', type: 'number', placeholder: 'e.g. 2010' },
		{ key: 'numEmployees', label: 'Number of employees', type: 'number', placeholder: 'e.g. 250' },
		{ key: 'businessNumber', label: 'Registration / business number', span: 2, placeholder: 'Government registration or business number' }
		]
		},

	'industry-classification': {
		id: 'industry-classification',
		containerId: 'cp-industry-classification',
		icon: 'factory',
		title: 'Classification',
		hint: 'How the business describes what it does',
		target: function() { return DB.industryOps; },
		savedMessage: 'Classification saved.',
		chips: function(data) {
			return parseCsv(data.subIndustries).map(function(tag) { return { label: tag, tone: 'accent' }; });
		},
		note: function(data) { return data.specializations || 'No specializations recorded yet.'; },
		facts: function(data) {
			return parseCsv(data.subIndustries).length ? [] : [{ label: 'Sub-industries', value: 'No sub-industries tagged yet' }];
		},
		fields: [
			{ key: 'subIndustries', label: 'Sub-industries', span: 2, placeholder: 'Comma-separated, e.g. Road construction, Bridge building', help: 'Each comma-separated value becomes a tag on the card.' },
			{ key: 'specializations', label: 'Specializations / special notes', type: 'textarea', rows: 3, placeholder: 'Any special expertise, niche focus, or notable capability' }
		]
	},

	'industry-codes': {
		id: 'industry-codes',
		containerId: 'cp-industry-codes',
		icon: 'shield',
		title: 'Procurement codes',
		hint: 'Used to match tender and vendor lists',
		target: function() { return DB.industryOps; },
		savedMessage: 'Procurement codes saved.',
		bodyHtml: function(data) {
			var groups = [
				{ label: 'UNSPSC', value: data.unscspCodes },
				{ label: 'NAICS', value: data.naicsCodes },
				{ label: 'Keywords / tags', value: data.otherKeywords }
			];
			var html = '';
			for (var i = 0; i < groups.length; i++) {
				var tags = parseCsv(groups[i].value);
				if (!tags.length) continue;
				html += '<div class="cp-card-tagrow"><span class="cp-card-tagrow-label">' + esc(groups[i].label) + '</span>' +
					'<div class="cp-card-tags is-inline">' + recordChipsHtml(tags.map(function(tag) { return { label: tag, tone: 'neutral' }; })) + '</div></div>';
			}
			return html || '<p class="cp-card-note">No procurement codes recorded yet. Add UNSPSC, NAICS or search keywords to be matched with tender lists.</p>';
		},
		fields: [
			{ key: 'unscspCodes', label: 'UNSPSC codes', span: 2, placeholder: 'Comma-separated, e.g. 72101500, 72102901' },
			{ key: 'naicsCodes', label: 'NAICS codes', span: 2, placeholder: 'Comma-separated, e.g. 236220, 237310' },
			{ key: 'otherKeywords', label: 'Other keywords / tags', span: 2, placeholder: 'Comma-separated search keywords' }
		]
	},

	'primary-contact': {
		id: 'primary-contact',
		containerId: 'cp-primary-contact-card',
		icon: 'users',
		title: 'Primary contact',
		hint: 'The person a client should reach first',
		target: function() { return DB.contacts.primary; },
		titleValue: function(data) { return data.name; },
		subtitle: 'Primary contact',
		savedMessage: 'Primary contact saved.',
		chips: function(data) { return [{ label: data.title ? 'Title: ' + data.title : '', tone: 'accent' }]; },
		facts: function(data) {
			return [
				{ label: 'Title', value: data.title },
				{ label: 'Email', value: data.email },
				{ label: 'Phone', value: data.phone },
				{ label: 'LinkedIn', value: data.linkedin }
			];
		},
		fields: [
			{ key: 'name', label: 'Full name', span: 2 },
			{ key: 'title', label: 'Title / position', span: 2 },
			{ key: 'email', label: 'Email', type: 'email' },
			{ key: 'phone', label: 'Phone' },
			{ key: 'linkedin', label: 'LinkedIn URL', type: 'url', span: 2 }
		]
	},

	'financial-position': {
		id: 'financial-position',
		containerId: 'cp-financial-position',
		icon: 'chart',
		title: 'Financial position',
		hint: 'Current balance sheet snapshot',
		target: function() { return DB.financials; },
		savedMessage: 'Financial position saved.',
		facts: function(data) {
			return [
				{ label: 'Current assets', value: formatAmount(data.currentAssets) },
				{ label: 'Current liabilities', value: formatAmount(data.currentLiabilities) },
				{ label: 'Working capital', value: formatAmount(data.workingCapital) }
			];
		},
		fields: [
			{ key: 'currentAssets', label: 'Current assets', type: 'number', placeholder: '0' },
			{ key: 'currentLiabilities', label: 'Current liabilities', type: 'number', placeholder: '0' },
			{ key: 'workingCapital', label: 'Working capital', type: 'number', placeholder: '0' }
		]
	},

	'geographic-coverage': {
		id: 'geographic-coverage',
		containerId: 'cp-geographic-card',
		icon: 'globe',
		title: 'Coverage',
		hint: 'Where the business can take work',
		target: function() { return DB.geographicCoverage; },
		savedMessage: 'Coverage saved.',
		bodyHtml: function(data) {
			function tagRow(label, text, tone) {
				var tags = parseLines(text);
				if (!tags.length) return '';
				var visibleTags = tags.slice(0, 8);
				var hiddenCount = tags.length - visibleTags.length;
				var chips = recordChipsHtml(visibleTags.map(function(tag) { return { label: tag, tone: tone }; }));
				if (hiddenCount > 0) chips += '<span class="cp-tag cp-tag-muted">+' + hiddenCount + ' more</span>';
				return '<div class="cp-card-tagrow"><span class="cp-card-tagrow-label">' + esc(label) + '</span><div class="cp-card-tags is-inline">' + chips + '</div></div>';
			}
			var html = tagRow('Countries', data.countries, 'accent') +
				tagRow('States / provinces', data.states, 'neutral') +
				tagRow('Cities / service areas', data.cities, 'neutral') +
				tagRow('Excluded', data.excluded, 'danger');
			return html || '<p class="cp-card-note">No coverage recorded yet.</p>';
		},
		facts: function(data) {
			return [{ label: 'Service radius / notes', value: data.notes }];
		},
		fields: [
			{ key: 'countries', label: 'Countries', type: 'textarea', rows: 2, placeholder: 'One country per line', help: 'One value per line.' },
			{ key: 'states', label: 'States / provinces', type: 'textarea', rows: 2, placeholder: 'One per line' },
			{ key: 'cities', label: 'Cities / service areas', type: 'textarea', rows: 3, placeholder: 'One per line' },
			{ key: 'excluded', label: 'Excluded cities / areas', type: 'textarea', rows: 2, placeholder: 'One per line' },
			{ key: 'notes', label: 'Service radius / coverage notes', span: 2, placeholder: 'e.g. Within 200km of Vancouver' }
		]
	}
};



/* Research, brand copy and website-image state (declared before the first render). */
var researchState = { status: 'idle', message: '' };
var researchNotesDraft = '';
var brandCopyState = { status: 'idle', message: '' };
var brandCopyPromptDraft = '';
var researchRunStartedAt = 0;
var brandCopyRunStartedAt = 0;
var researchStreamText = '';
var brandCopyStreamText = '';
var researchPagesRead = 0;
var researchPagesPlanned = 0;
var researchAiStartedAt = 0;
var activityTicker = null;

var RESEARCH_FIELD_MAP = [
	{ key: 'summary', label: 'Company summary', sectionId: 'mission', targetLabel: 'About the company', path: 'mission.about' },
	{ key: 'foundedYear', label: 'Year established', sectionId: 'basic', targetLabel: 'Year established', path: 'basicInfo.yearEstablished' },
	{ key: 'employeeCount', label: 'Number of employees', sectionId: 'basic', targetLabel: 'Number of employees', path: 'basicInfo.numEmployees' },
	{ key: 'industry', label: 'Industry', sectionId: 'industry', targetLabel: 'Industry select', contextOnly: true, contextNote: 'Suggestion only - choose it in Profile setup.' },
	{ key: 'subIndustries', label: 'Sub-industries', sectionId: 'industry', targetLabel: 'Sub-industries', path: 'industryOps.subIndustries' },
	{ key: 'differentiators', label: 'Differentiators', sectionId: 'industry', targetLabel: 'Specializations', path: 'industryOps.specializations' },
	{ key: 'keywords', label: 'Search keywords', sectionId: 'industry', targetLabel: 'Search keywords', path: 'industryOps.otherKeywords' },
	{ key: 'locations', label: 'Locations', sectionId: 'geographic', targetLabel: 'Coverage notes', path: 'geographicCoverage.notes', coverage: true },
	{ key: 'targetCustomers', label: 'Target customers', sectionId: 'geographic', targetLabel: 'Coverage notes', path: 'geographicCoverage.notes', coverage: true },
	{ key: 'certifications', label: 'Certifications', sectionId: 'documents', targetLabel: 'Certificates list', path: 'documents.certificates', records: 'certificates' },
	{ key: 'tone', label: 'Brand tone', sectionId: 'mission', targetLabel: 'Used by Write with AI', contextOnly: true, contextNote: 'Context only - guides brand text generation.' },
	{ key: 'productsServices', label: 'Products and services', sectionId: 'industry', targetLabel: 'Capabilities list', path: 'industryOps.capabilities', records: 'capabilities' }
];

/* ── Initialize ── */
tool.onReady(function(val, fields) {
	loadDB(val);
	isReadOnly = !!tool.isReadOnly();
	if (isReadOnly) lockUI(true);
	parseVisibleSections();
	injectStaticIcons();
	applySectionMeta();
	renderIndustryOptions();
	wireAppControls();
	buildNav();
	renderAll();
	updateHeaderName();
	updateThemeToggleIcon();


	tool.onValueChange(function(v) {
		if (selfSaving) return; // skip re-render on self-initiated saves
		// A late echo of the value we already hold must not close open editors.
		try { if (stableJson(v) === stableJson(DB)) return; } catch (compareError) { /* fall through to the normal reload */ }
		// An external change replaces the data, so any open card editor is dropped.
		openRecordViewId = ''; openRecordIndex = -1; recordEditorDraft = null; openFieldGroupId = '';
		loadDB(v); renderAll(); updateHeaderName();
	});
	tool.onReadonlyChange(function(ro) {
		isReadOnly = ro;
		lockUI(ro);
		renderProfileSetup();
		renderPaymentMethods();
	});
	tool.onFieldsChange(function(f) { /* react to sibling fields if needed */ });
	tool.resize();
});

/* ── Icons and section headings ── */
function injectStaticIcons() {
	var nodes = document.querySelectorAll('[data-icon]');
	for (var i = 0; i < nodes.length; i++) {
		var iconName = nodes[i].getAttribute('data-icon');
		if (iconName && ICON_PATHS[iconName]) nodes[i].innerHTML = iconSvg(iconName);
	}
}

function applySectionMeta() {
	for (var i = 0; i < SECTIONS.length; i++) {
		var section = SECTIONS[i];
		var sectionEl = el('sec-' + section.id);
		if (!sectionEl) continue;
		var iconEl = sectionEl.querySelector('.cp-section-icon');
		if (iconEl) iconEl.innerHTML = iconSvg(section.icon);
		var titleEl = sectionEl.querySelector('.cp-section-title');
		if (titleEl) titleEl.textContent = section.title;
		var descEl = sectionEl.querySelector('.cp-section-desc');
		if (descEl) descEl.textContent = section.desc;
		var headerEl = sectionEl.querySelector('.cp-section-header');
		if (!headerEl) continue;
		var stateEl = headerEl.querySelector('.cp-section-state');
		if (!stateEl) {
			stateEl = document.createElement('div');
			stateEl.className = 'cp-section-state';
			stateEl.id = 'cp-state-' + section.id;
			var badgeEl = headerEl.querySelector('.cp-section-badge');
			if (badgeEl) headerEl.insertBefore(stateEl, badgeEl);
			else headerEl.appendChild(stateEl);
		}
	}
}

function renderIndustryOptions() {
	var select = el('f-profile-industry');
	if (!select) return;
	var html = '<option value="">Select an industry</option>';
	for (var i = 0; i < INDUSTRIES.length; i++) {
		html += '<option value="' + INDUSTRIES[i].id + '">' + esc(INDUSTRIES[i].label) + '</option>';
	}
	select.innerHTML = html;
}

/* ── App-level controls ── */
function wireAppControls() {
	var app = el('app');
	if (!app) return;

	app.addEventListener('click', function(e) {
		var focusChip = e.target.closest('[data-focus]');
		if (focusChip) {
			if (!isReadOnly) toggleFocusArea(focusChip.getAttribute('data-focus'));
			return;
		}
		if (e.target.closest('#cp-scope-toggle')) {
			if (!isReadOnly) toggleShowAllSections();
			return;
		}
		if (e.target.closest('#cp-profile-setup-toggle')) {
			if (!isReadOnly) {
				profileSetupOpenOverride = !profileSetupIsOpen();
				renderProfileSetup();
			}
			return;
		}
		var templateChip = e.target.closest('[data-template]');
		if (templateChip) {
			if (!isReadOnly) applyTemplate(templateChip.getAttribute('data-template'));
			return;
		}
		if (e.target.closest('[data-apply-preset]')) {
			if (isReadOnly) return;
			profileSetupOpenOverride = true;
			applyIndustryPreset(true);
			saveDB();
			renderProfileSetup();
			buildNav();
			syncSectionVisibility();
			updateCompletion();
			if (tool.notify) tool.notify('Suggested sections applied', 'info');
			return;
		}
		var statementEdit = e.target.closest('[data-stmt-edit]');
		if (statementEdit) {
			if (!isReadOnly) openStatementEditor(statementEdit.getAttribute('data-stmt-edit'));
			return;
		}
		var statementSave = e.target.closest('[data-stmt-save]');
		if (statementSave) {
			if (!isReadOnly) saveStatementEditor(statementSave.getAttribute('data-stmt-save'));
			return;
		}
		var statementCancel = e.target.closest('[data-stmt-cancel]');
		if (statementCancel) { cancelStatementEditor(); return; }
		var customAdd = e.target.closest('[data-custom-add]');
		if (customAdd) {
			if (!isReadOnly) addCustomField(customAdd.getAttribute('data-custom-add'));
			return;
		}
		var customRemove = e.target.closest('[data-custom-remove]');
		if (customRemove) {
			if (!isReadOnly) removeCustomField(customRemove.getAttribute('data-custom-owner'), customRemove.getAttribute('data-custom-remove'));
			return;
		}
		var customEdit = e.target.closest('[data-custom-edit]');
		if (customEdit) {
			if (!isReadOnly) openCustomSectionModal(customEdit.getAttribute('data-custom-edit'));
			return;
		}
		if (e.target.closest('#cp-add-custom-section')) {
			if (!isReadOnly) openCustomSectionModal(null);
			return;
		}
		var paymentAction = e.target.closest('[data-payment-action]');
		if (paymentAction) {
			if (!isReadOnly) handlePaymentAction(paymentAction);
			return;
		}
		var researchOpenButton = e.target.closest('[data-research-open-section]');
		if (researchOpenButton) { showResearchTargetSection(researchOpenButton.getAttribute('data-research-open-section')); return; }
		var gotoButton = e.target.closest('[data-goto-section]');
		if (gotoButton) { switchToSection(gotoButton.getAttribute('data-goto-section')); return; }
		var stepButton = e.target.closest('[data-nav-step]');
		if (stepButton) { navigateSection(parseInt(stepButton.getAttribute('data-nav-step'), 10) || 1); return; }
		var navItem = e.target.closest('[data-nav]');
		if (navItem) { switchToSection(navItem.getAttribute('data-nav')); }
	});

	app.addEventListener('input', function(e) {
		var customProp = e.target.closest('[data-custom-prop]');
		if (customProp && customProp.getAttribute('data-custom-prop') !== 'type') {
			updateCustomFieldProp(customProp);
		}
		if (e.target.id === 'cp-stmt-input') {
			var countEl = el('cp-stmt-count');
			if (countEl) countEl.textContent = statementWordCountLabel(e.target.value);
		}
	});

	app.addEventListener('change', function(e) {
		var customType = e.target.closest('[data-custom-prop="type"]');
		if (customType) {
			updateCustomFieldProp(customType);
		}
	});

	var modalBody = el('cp-modal-body');
	if (modalBody) {
		modalBody.addEventListener('click', function(e) {
			var deleteButton = e.target.closest('[data-custom-section-delete]');
			if (!deleteButton) return;
			if (deleteButton.getAttribute('data-armed') !== '1') {
				deleteButton.setAttribute('data-armed', '1');
				deleteButton.textContent = 'Click again to delete this section';
				return;
			}
			var sectionId = deleteButton.getAttribute('data-custom-section-delete');
			modalCb = null;
			closeModal();
			deleteCustomSection(sectionId);
		});
	}

	var themeButton = el('cp-theme-toggle');
	if (themeButton) {
		themeButton.addEventListener('click', function() {
			el('app').classList.toggle('cp-dark');
			updateThemeToggleIcon();
		});
	}
}

function updateThemeToggleIcon() {
	var button = el('cp-theme-toggle');
	if (!button) return;
	var isDark = el('app').classList.contains('cp-dark');
	button.innerHTML = iconSvg(isDark ? 'sun' : 'moon');
	button.setAttribute('aria-pressed', isDark ? 'true' : 'false');
}

/* ── Navigation ── */
function buildNav() {
	var nav = el('cp-nav');
	if (!nav) return;
	var html = '';
	var lastGroup = '';
	for (var i = 0; i < SECTIONS.length; i++) {
		var section = SECTIONS[i];
		if (!isSectionVisible(section.id)) continue;
		if (section.group !== lastGroup) {
			html += '<div class="cp-nav-group">' + esc(section.group) + '</div>';
			lastGroup = section.group;
		}
		var trailing = '';
		var itemCount = section.count ? section.count() : 0;
		if (itemCount > 0) {
			trailing = '<span class="cp-nav-badge" title="' + itemCount + ' saved ' + (itemCount === 1 ? 'item' : 'items') + '">' + itemCount + '</span>';
		} else if (sectionProgress(section.id).complete) {
			trailing = '<span class="cp-nav-done">' + iconSvg('check') + '</span>';
		}
		html += '<button type="button" class="cp-nav-item' + (currentSection === section.id ? ' active' : '') + '" data-nav="' + section.id + '">' +
			'<span class="cp-nav-icon">' + iconSvg(section.icon) + '</span>' +
			'<span class="cp-nav-label">' + esc(section.navLabel || section.title) + '</span>' + trailing +
			'</button>';
	}
	html = appendCustomNavItems(html);
	nav.innerHTML = html;
	updateScopeControls();
}
function appendCustomNavItems(html) {
	var customSections = (DB.profile && DB.profile.customSections) || [];
	if (!customSections.length) return html;
	html += '<div class="cp-nav-group">Custom sections</div>';
	for (var i = 0; i < customSections.length; i++) {
		var custom = customSections[i];
		var customId = 'custom-' + custom.id;
		var fieldCount = (custom.fields || []).length;
		html += '<button type="button" class="cp-nav-item' + (currentSection === customId ? ' active' : '') + '" data-nav="' + customId + '">' +
			'<span class="cp-nav-icon">' + iconSvg('spark') + '</span>' +
			'<span class="cp-nav-label">' + esc(custom.title) + '</span>' +
			(fieldCount ? '<span class="cp-nav-badge">' + fieldCount + '</span>' : '') +
			'</button>';
	}
	return html;
}

function visibleSectionList() {
	var list = [];
	for (var i = 0; i < SECTIONS.length; i++) {
		if (isSectionVisible(SECTIONS[i].id)) list.push(SECTIONS[i].id);
	}
	var customSections = (DB.profile && DB.profile.customSections) || [];
	for (var j = 0; j < customSections.length; j++) list.push('custom-' + customSections[j].id);
	return list;
}

function syncSectionVisibility() {
	for (var i = 0; i < SECTIONS.length; i++) {
		var sectionEl = el('sec-' + SECTIONS[i].id);
		if (!sectionEl) continue;
		sectionEl.style.display = isSectionVisible(SECTIONS[i].id) ? '' : 'none';
	}
	if (!currentSection || !isSectionVisible(currentSection)) {
		var list = visibleSectionList();
		if (list.length) switchToSection(list[0]);
	}
	renderPager();
}

function updateScopeControls() {
	var profileHidden = 0;
	var configHidden = 0;
	for (var i = 0; i < SECTIONS.length; i++) {
		var section = SECTIONS[i];
		if (visibleSections && !visibleSections.has(section.id)) { configHidden++; continue; }
		if (sectionHiddenByProfile(section.id)) profileHidden++;
	}
	var note = el('cp-hidden-note');
	if (note) {
		if (!profileIsConfigured() && !DB.profile.showAllSections) {
			note.textContent = profileHidden + ' sections appear once you choose an industry, template or area';
		} else if (!profileHidden) {
			note.textContent = configHidden ? configHidden + ' sections hidden by configuration' : 'All sections match this profile';
		} else if (DB.profile.showAllSections) {
			note.textContent = profileHidden + ' sections hidden by this profile - currently showing all';
		} else {
			note.textContent = profileHidden + (profileHidden === 1 ? ' section hidden' : ' sections hidden') + ' by this profile';
		}
	}
	var toggle = el('cp-scope-toggle');
	if (toggle) toggle.textContent = DB.profile.showAllSections ? 'Hide sections not needed' : 'Show all sections';

	var industry = industryLabel(DB.industryOps.primaryIndustry);
	var chipValue = el('cp-profile-chip-value');
	var chipSub = el('cp-profile-chip-sub');
	var focusCount = profileFocusSet().size;
	if (chipValue) chipValue.textContent = industry || 'Not set';
	if (chipSub) {
		chipSub.textContent = industry
			? (focusCount + (focusCount === 1 ? ' area covered' : ' areas covered'))
			: 'Choose an industry in Basic Information';
	}
}

function sectionTitleById(sectionId) {
	if (sectionId.indexOf('custom-') === 0) {
		var customSection = findCustomSection(sectionId.slice(7));
		return customSection ? customSection.title : 'Section';
	}
	var section = sectionById(sectionId);
	return section ? section.title : 'Section';
}

function renderPager() {
	var pager = el('cp-pager');
	if (!pager) return;
	var list = visibleSectionList();
	if (list.length < 2) { pager.innerHTML = ''; return; }
	var index = list.indexOf(currentSection);
	if (index === -1) index = 0;
	var previousTitle = sectionTitleById(list[(index - 1 + list.length) % list.length]);
	var nextTitle = sectionTitleById(list[(index + 1) % list.length]);
	pager.innerHTML =
		'<button type="button" class="cp-pager-btn" data-nav-step="-1">' + iconSvg('chevronLeft') +
			'<span class="cp-pager-text"><span class="cp-pager-eyebrow">Previous</span><strong>' + esc(previousTitle) + '</strong></span></button>' +
		'<span class="cp-pager-count">' + (index + 1) + ' / ' + list.length + '</span>' +
		'<button type="button" class="cp-pager-btn cp-pager-next" data-nav-step="1">' +
			'<span class="cp-pager-text"><span class="cp-pager-eyebrow">Next</span><strong>' + esc(nextTitle) + '</strong></span>' + iconSvg('chevronRight') + '</button>';
}

/* ── Lock / Read-only ── */
function lockUI(ro) {
	var app = el('app');
	if (ro) { app.classList.add('cp-readonly'); }
	else { app.classList.remove('cp-readonly'); }
}

/* ── Navigation ── */
function switchToSection(sectionId) {
	if (!isSectionVisible(sectionId)) return;
	if (editingStatementKey && sectionId !== 'mission') editingStatementKey = null;
	currentSection = sectionId;
	// Hide all sections, show only the target
	var allSections = document.querySelectorAll('.cp-section');
	for (var i = 0; i < allSections.length; i++) {
		allSections[i].classList.remove('active');
	}
	var secEl = el('sec-' + sectionId);
	if (secEl) { secEl.classList.add('active'); }
	// Update nav active state
	updateNavActive();
	renderPager();
	// Render the target section (ensure it has fresh data)
	renderSection(sectionId);
	tool.resize();
}

function renderSection(sectionId) {
	if (sectionId.indexOf('custom-') === 0) {
		var customSection = findCustomSection(sectionId.slice(7));
		if (customSection) renderOneCustomSection(customSection);
		return;
	}
	switch (sectionId) {
		case 'basic': renderBasicInfo(); break;
		case 'mission': renderMission(); break;
		case 'taxes': renderTaxes(); break;
		case 'headquarters': renderHeadquarters(); break;
		case 'offices': renderOffices(); break;
		case 'billing': renderBilling(); break;
		case 'invoicing': renderInvoicing(); break;
		case 'geographic': renderGeographic(); break;
		case 'contacts': renderContacts(); break;
		case 'weblinks': renderWeblinks(); break;
		case 'research': renderResearchDataSection(); break;
		case 'industry': renderIndustry(); break;
		case 'documents': renderDocuments(); break;
		case 'refletters': renderRefLetters(); break;
		case 'assets-owned': renderAssetsOwned(); break;
		case 'assets-partner': renderAssetsPartner(); break;
		case 'hr': renderHR(); break;
		case 'financials': renderFinancials(); break;
		case 'projects': renderProjects(); break;
	}
}

function updateNavActive() {
	var items = document.querySelectorAll('.cp-nav-item');
	items.forEach(function(item) { item.classList.remove('active'); });
	if (currentSection) {
		var navItem = document.querySelector('[data-nav="' + currentSection + '"]');
		if (navItem) navItem.classList.add('active');
	}
}

/* ── Render All ── */
function renderAll() {
	// Hide sections not in visibleSections
	for (var i = 0; i < SECTIONS.length; i++) {
		var secEl = el('sec-' + SECTIONS[i].id);
		if (!secEl) continue;
		if (!isSectionVisible(SECTIONS[i].id)) {
			secEl.style.display = 'none';
		} else {
			secEl.style.display = '';
		}
	}

	// Render all sections (populate values)
	renderBasicInfo();
	renderMission();
	renderTaxes();
	renderHeadquarters();
	renderOffices();
	renderBilling();
	renderInvoicing();
	renderGeographic();
	renderContacts();
	renderWeblinks();
	renderResearchDataSection();
	renderIndustry();
	renderDocuments();
	renderRefLetters();
	renderAssetsOwned();
	renderAssetsPartner();
	renderHR();
	renderFinancials();
	renderProjects();
	renderCustomFieldBlocks();
	renderCustomSections();

	// Activate first visible section (or restore current)
	if (!currentSection || !isSectionVisible(currentSection)) {
		// Find first visible section
		for (var j = 0; j < SECTIONS.length; j++) {
			if (isSectionVisible(SECTIONS[j].id)) {
				switchToSection(SECTIONS[j].id);
				break;
			}
		}
	} else {
		switchToSection(currentSection);
	}

	updateBadges();
	tool.resize();
}

/* ── Basic Info ── */
function renderBasicInfo() {
	var b = DB.basicInfo;
	renderFieldGroup('company-identity');
	setVal('f-profile-industry', DB.industryOps.primaryIndustry);
	renderProfileSetup();
}

function readBasicInfo() {
	var b = DB.basicInfo;
	if (el('f-legalName')) b.legalName = val('f-legalName');
	if (el('f-tradeName')) b.tradeName = val('f-tradeName');
	if (el('f-profile-industry')) DB.industryOps.primaryIndustry = val('f-profile-industry');
	if (el('f-companyType')) b.companyType = val('f-companyType');
	if (el('f-yearEstablished')) b.yearEstablished = val('f-yearEstablished');
	if (el('f-numEmployees')) b.numEmployees = val('f-numEmployees');
	if (el('f-businessNumber')) b.businessNumber = val('f-businessNumber');
}

function profileSetupIsOpen() {
	if (profileSetupOpenOverride === true || profileSetupOpenOverride === false) return profileSetupOpenOverride;
	return !profileIsConfigured();
}

function profileSetupSummaryHtml() {
	var chips = [];
	var industry = industryLabel(DB.industryOps.primaryIndustry);
	if (industry) chips.push({ label: industry, tone: 'accent' });
	var templateLabel = '';
	for (var i = 0; i < PROFILE_TEMPLATES.length; i++) {
		if (PROFILE_TEMPLATES[i].id === DB.profile.templateId) templateLabel = PROFILE_TEMPLATES[i].label;
	}
	if (templateLabel) chips.push({ label: 'Template: ' + templateLabel, tone: 'neutral' });
	var focus = profileFocusSet();
	for (var f = 0; f < PROFILE_FOCUS_AREAS.length; f++) {
		if (focus.has(PROFILE_FOCUS_AREAS[f].id)) chips.push({ label: PROFILE_FOCUS_AREAS[f].label, tone: 'neutral' });
	}
	if (DB.profile.showAllSections) chips.push({ label: 'All sections shown', tone: 'muted' });
	if (DB.profile.extraSections && DB.profile.extraSections.length) chips.push({ label: DB.profile.extraSections.length + ' opened from research', tone: 'muted' });
	if (!chips.length) {
		return '<p class="cp-profile-summary-empty">Nothing selected yet. Pick a template, an industry or the areas this profile covers.</p>';
	}
	var sectionCount = visibleSectionList().length;
	return '<div class="cp-profile-summary-chips">' + recordChipsHtml(chips) + '</div>' +
		'<span class="cp-profile-summary-note">' + sectionCount + (sectionCount === 1 ? ' section' : ' sections') + ' in the sidebar</span>';
}

function renderProfileSetup() {
	if (!DB.profile) DB.profile = { focus: [], presetFocus: [], showAllSections: false, updatedAt: '', initialized: true, templateId: '', customFields: {}, customSections: [] };
	renderTemplateChips();
	var focus = profileFocusSet();
	var grid = el('cp-focus-grid');
	if (grid) {
		var html = '';
		for (var i = 0; i < PROFILE_FOCUS_AREAS.length; i++) {
			var area = PROFILE_FOCUS_AREAS[i];
			var selected = focus.has(area.id);
			html += '<button type="button" class="cp-focus-chip" data-focus="' + area.id + '" aria-pressed="' + (selected ? 'true' : 'false') + '">' +
				'<span class="cp-focus-box">' + iconSvg('check') + '</span>' +
				'<span class="cp-focus-text">' +
					'<span class="cp-focus-label">' + esc(area.label) + '</span>' +
					'<span class="cp-focus-desc">' + esc(area.desc) + '</span>' +
				'</span></button>';
		}
		grid.innerHTML = html;
	}

	var industry = industryLabel(DB.industryOps.primaryIndustry);
	var hint = el('cp-focus-hint');
	if (hint) hint.textContent = industry ? ('Suggested for ' + industry) : 'Pick an industry for suggestions';

	var note = el('cp-profile-note');
	if (note) {
		if (!profileIsConfigured()) {
			note.innerHTML = 'Only Basic Information and Brand &amp; Positioning are shown until you choose an industry, a template or an area. Nothing is deleted - the matching sections appear immediately.';
		} else if (DB.profile.showAllSections) {
			note.innerHTML = 'All sections are shown. Hiding a section never deletes its data.';
		} else if (!focusMatchesPreset()) {
			note.innerHTML = 'Your selection differs from the ' + esc(industry || 'industry') + ' suggestion. ' +
				'<button type="button" class="cp-linkbtn" data-apply-preset>Use the suggested set</button>';
		} else {
			note.innerHTML = 'Only the sections that matter for these choices appear in the sidebar. Change this at any time.';
		}
	}

	var industrySelect = el('f-profile-industry');
	if (industrySelect && industrySelect.value !== DB.industryOps.primaryIndustry) {
		industrySelect.value = DB.industryOps.primaryIndustry || '';
	}
	var setup = el('cp-profile-setup');
	var setupOpen = !isReadOnly && profileSetupIsOpen();
	if (setup) setup.classList.toggle('is-open', setupOpen);
	var setupToggle = el('cp-profile-setup-toggle');
	if (setupToggle) setupToggle.textContent = setupOpen ? 'Done' : 'Edit setup';
	var setupSummary = el('cp-profile-summary');
	if (setupSummary) setupSummary.innerHTML = profileSetupSummaryHtml();
	updateIndustryReadout();
	updateScopeControls();
}

function updateIndustryReadout() {
	var readout = el('cp-industry-readout');
	if (readout) readout.textContent = industryLabel(DB.industryOps.primaryIndustry) || 'Not set';
}

/* ── Brand & positioning (statement cards) ── */
function renderMission() {
	var grid = el('cp-stmts');
	if (!grid) return;
	var html = '';
	for (var i = 0; i < STATEMENTS.length; i++) {
		var statement = STATEMENTS[i];
		var value = (DB.mission && DB.mission[statement.key]) || '';
		var isEditing = editingStatementKey === statement.key;
		html += '<article class="cp-stmt-card' + (statement.wide ? ' cp-stmt-wide' : '') + (isEditing ? ' editing' : '') + '">' +
			'<header class="cp-stmt-head">' +
				'<span class="cp-stmt-icon">' + iconSvg(statement.icon) + '</span>' +
				'<span class="cp-stmt-titles">' +
					'<span class="cp-stmt-label">' + esc(statement.label) + '</span>' +
					'<span class="cp-stmt-hint">' + esc(statement.hint) + '</span>' +
				'</span>' +
				(isEditing ? '' : '<span class="cp-stmt-actions">' +
					'<button type="button" class="cp-stmt-generate" data-copy-action="generate-block" data-copy-block="' + statement.key + '" title="Generate this text with AI">' + iconSvg('spark') + (value ? 'Generate again' : 'Generate') + '</button>' +
					'<button type="button" class="cp-stmt-edit" data-stmt-edit="' + statement.key + '">' + (value ? 'Edit' : 'Add') + '</button>' +
				'</span>') +
			'</header>';
		if (isEditing) {
			html += '<div class="cp-stmt-editor">' +
				'<textarea class="cp-input cp-textarea cp-stmt-input" id="cp-stmt-input" rows="' + (statement.wide ? 5 : 4) + '" placeholder="' + esc(statement.hint) + '">' + esc(value) + '</textarea>' +
				'<div class="cp-stmt-foot">' +
					'<span class="cp-stmt-count" id="cp-stmt-count">' + statementWordCountLabel(value) + '</span>' +
					'<button type="button" class="cp-btn cp-btn-sm" data-stmt-cancel="' + statement.key + '">Cancel</button>' +
					'<button type="button" class="cp-btn cp-btn-sm cp-btn-primary" data-stmt-save="' + statement.key + '">Save</button>' +
				'</div>' +
			'</div>';
		} else {
			html += '<p class="cp-stmt-text' + (value ? '' : ' empty') + '">' + (value ? esc(value) : 'Not added yet') + '</p>';
		}
		html += '</article>';
	}
	grid.innerHTML = html;
	var input = el('cp-stmt-input');
	if (input) {
		input.focus();
		input.setSelectionRange(input.value.length, input.value.length);
	}
	renderBrandAssets();
	renderBrandCopyPanel();
}

/* ── Shared image library ──
   One library holds every logo and company image. The profile logo and the
   invoice image are references to library entries, never separate uploads.
   The gallery follows the same read-card pattern as the other sections: a
   gallery of saved images and one editor at a time. */
var brandAssetDraft = null;

function brandAssetKindOptions(selectedKind) {
	var normalizedKind = normalizeBrandAssetKind(selectedKind);
	var html = '<option value="">Choose an image type</option>';
	for (var i = 0; i < BRAND_IMAGE_KINDS.length; i++) {
		html += '<option value="' + esc(BRAND_IMAGE_KINDS[i]) + '"' + (BRAND_IMAGE_KINDS[i] === normalizedKind ? ' selected' : '') + '>' + esc(BRAND_IMAGE_KINDS[i]) + '</option>';
	}
	return html;
}

function brandAssetUsageTags(item) {
	if (!item) return [];
	var tags = [];
	var profileLogo = identityLogoAsset();
	if (profileLogo && String(profileLogo.id) === String(item.id)) tags.push('Profile logo');
	var invoiceLogos = invoiceLogoEntries();
	var usedOnInvoice = invoiceLogos
		? invoiceLogos.some(function(logo) {
			if (!logo || logo.enabled === false) return false;
			return String(logo.brandAssetId || '') === String(item.id) || normalizeBrandImageUrl(logo.url) === normalizeBrandImageUrl(item.url);
		})
		: !!(DB.invoicing && normalizeBrandImageUrl(DB.invoicing.logoUrl) === normalizeBrandImageUrl(item.url));
	if (usedOnInvoice) tags.push('Invoice image');
	return tags;
}

function brandAssetUsageHtml(item) {
	var tags = brandAssetUsageTags(item);
	if (!tags.length) return '';
	return '<div class="cp-brand-usage">' + tags.map(function(tag) {
		return '<span class="cp-tag ' + (tag === 'Profile logo' ? 'cp-tag-success' : 'cp-tag-accent') + '">' + esc(tag) + '</span>';
	}).join('') + '</div>';
}

function brandAssetCardHtml(item, index) {
	return '<article class="cp-brand-card">' +
		'<div class="cp-brand-thumb">' +
			'<img src="' + esc(item.url) + '" alt="' + esc(item.name || 'Brand image') + '">' +
			'<span class="cp-brand-thumb-fallback">' + iconSvg('spark') + 'Preview unavailable</span>' +
		'</div>' +
		'<div class="cp-brand-body">' +
			(item.kind ? '<span class="cp-tag cp-tag-accent">' + esc(item.kind) + '</span>' : '') +
			'<h4 class="cp-brand-name">' + esc(item.name || 'Untitled image') + '</h4>' +
			brandAssetUsageHtml(item) +
			(item.caption ? '<p class="cp-brand-caption">' + esc(item.caption) + '</p>' : '') +
		'</div>' +
		'<button type="button" class="cp-btn cp-btn-sm cp-card-edit" data-brand-action="edit" data-brand-index="' + index + '">' + iconSvg('pencil') + 'Edit</button>' +
	'</article>';
}

function brandAssetEditorHtml() {
	var item = brandAssetDraft.item;
	var canUpload = typeof tool.requestUpload === 'function';
	var html = '<article class="cp-card cp-card-wide editing" data-brand-editor>' +
		'<header class="cp-card-head">' +
			'<span class="cp-card-avatar is-editing">' + iconSvg('spark') + '</span>' +
			'<div class="cp-card-titles">' +
				'<h4 class="cp-card-title">' + (brandAssetDraft.index === -1 ? 'Add an image' : 'Edit image') + '</h4>' +
				'<p class="cp-card-sub">One shared library for the profile, invoices, documents and listings.</p>' +
			'</div>' +
		'</header>' +
		'<div class="cp-card-form">' +
			'<div class="cp-field"><label class="cp-label" for="bf-kind">Image type</label>' +
				'<select class="cp-input cp-select" id="bf-kind" data-brand-field="kind">' + brandAssetKindOptions(item.kind) + '</select>' +
			'</div>' +
			'<div class="cp-field"><label class="cp-label" for="bf-name">Name</label>' +
				'<input type="text" class="cp-input" id="bf-name" data-brand-field="name" value="' + esc(item.name) + '" placeholder="e.g. ApexCon logo">' +
			'</div>' +
			'<div class="cp-field cp-field-full">' +
				'<span class="cp-label">Image</span>' +
				'<div class="cp-logo-field">' +
					(item.url ? '<div class="cp-logo-preview"><img id="cp-brand-draft-img" src="' + esc(item.url) + '" alt="Brand image preview"><span class="cp-logo-fallback">Preview unavailable - the image link did not load.</span></div>' : '') +
					'<div class="cp-logo-actions">' +
						(canUpload ? '<button type="button" class="cp-btn cp-btn-sm" data-brand-action="upload">' + (item.url ? 'Replace image' : 'Upload image') + '</button>' : '') +
						(!canUpload ? '<div class="cp-logo-url"><label class="cp-label" for="bf-url">Image URL</label><input type="url" class="cp-input" id="bf-url" data-brand-field="url" value="' + esc(item.url) + '" placeholder="https://example.com/logo.png"></div>' : '') +
					'</div>' +
					'<span class="cp-field-help">PNG, JPG, SVG or WebP, up to 5 MB. ' + (canUpload ? 'Uploads go to CMS storage; only the link and the name are saved.' : 'Paste a public image link; only the link is saved.') + '</span>' +
				'</div>' +
			'</div>' +
			'<div class="cp-field cp-field-full"><label class="cp-label" for="bf-caption">Caption</label>' +
				'<input type="text" class="cp-input" id="bf-caption" data-brand-field="caption" maxlength="160" value="' + esc(item.caption) + '" placeholder="Where or how this image is used">' +
			'</div>' +
		'</div>' +
		'<footer class="cp-card-foot">' +
			'<button type="button" class="cp-btn cp-btn-sm cp-btn-danger cp-card-remove" data-brand-action="remove">Remove</button>' +
			'<span class="cp-card-foot-note">Nothing is changed until you save.</span>' +
			'<button type="button" class="cp-btn cp-btn-sm" data-brand-action="cancel">Cancel</button>' +
			'<button type="button" class="cp-btn cp-btn-sm cp-btn-primary" data-brand-action="save">Save</button>' +
		'</footer>' +
	'</article>';
	return html;
}

function renderBrandAssets() {
	var grid = el('cp-brand-assets');
	if (!grid) return;
	var items = DB.brandAssets || [];
	var html = '';
	if (brandAssetDraft && brandAssetDraft.index === -1) html += brandAssetEditorHtml();
	for (var i = 0; i < items.length; i++) {
		if (brandAssetDraft && brandAssetDraft.index === i) {
			html += brandAssetEditorHtml();
		} else {
			html += brandAssetCardHtml(items[i], i);
		}
	}
	if (!html) {
		html = '<div class="cp-record-empty">' +
			'<span class="cp-record-empty-icon">' + iconSvg('spark') + '</span>' +
			'<div class="cp-record-empty-text"><strong>No images yet</strong><span>Add the company logo first, then any image used in the profile, invoices or documents.</span></div>' +
		'</div>';
	}
	grid.innerHTML = html;
	attachBrandImageErrorHandlers();
	renderWebsiteImageCandidates();
	renderInvoiceLogoField();
}

function attachBrandImageErrorHandlers() {
	var images = document.querySelectorAll('#cp-brand-assets .cp-brand-thumb img, #cp-brand-draft-img');
	for (var i = 0; i < images.length; i++) {
		images[i].addEventListener('error', function() {
			var thumb = this.closest('.cp-brand-thumb');
			if (thumb) { thumb.classList.add('is-broken'); return; }
			var preview = this.closest('.cp-logo-preview');
			if (preview) preview.classList.add('is-broken');
		});
	}
}

function addBrandAsset() {
	if (brandAssetDraft) saveBrandAsset(true);
	var defaultKind = identityLogoAssetIndex() === -1 ? 'Company logo' : 'Other';
	brandAssetDraft = {
		index: -1,
		item: { id: newId('bi'), kind: defaultKind, name: '', url: '', caption: '' }
	};
	renderBrandAssets();
	var nameInput = el('bf-name');
	if (nameInput) nameInput.focus({ preventScroll: true });
	var editor = document.querySelector('[data-brand-editor]');
	if (editor && editor.scrollIntoView) editor.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function editBrandAsset(index) {
	var items = DB.brandAssets || [];
	if (index < 0 || index >= items.length) return;
	if (brandAssetDraft) saveBrandAsset(true);
	brandAssetDraft = { index: index, item: JSON.parse(JSON.stringify(items[index])) };
	renderBrandAssets();
	var nameInput = el('bf-name');
	if (nameInput) nameInput.focus({ preventScroll: true });
}

function collectBrandAssetFields() {
	if (!brandAssetDraft) return;
	var editor = document.querySelector('[data-brand-editor]');
	if (!editor) return;
	editor.querySelectorAll('[data-brand-field]').forEach(function(input) {
		brandAssetDraft.item[input.getAttribute('data-brand-field')] = input.value;
	});
}

function saveBrandAsset(silent) {
	if (!brandAssetDraft) return false;
	collectBrandAssetFields();
	var item = brandAssetDraft.item;
	item.url = normalizeBrandImageUrl(item.url);
	if (!item.url) {
		if (!silent && tool.notify) tool.notify('Upload or paste an image before saving.', 'warning');
		return false;
	}
	item.kind = normalizeBrandAssetKind(item.kind);
	item.name = String(item.name || '').trim().slice(0, 120);
	item.caption = String(item.caption || '').trim().slice(0, 160);
	var duplicateAsset = brandAssetByUrl(item.url);
	if (duplicateAsset && (brandAssetDraft.index === -1 || DB.brandAssets.indexOf(duplicateAsset) !== brandAssetDraft.index)) {
		if (!silent && tool.notify) tool.notify('That image is already in the library. Edit the existing image instead.', 'warning');
		return false;
	}
	if (brandAssetDraft.index === -1) {
		DB.brandAssets.push(item);
	} else {
		DB.brandAssets[brandAssetDraft.index] = item;
	}
	saveDB();
	if (!silent && tool.notify) tool.notify('Image saved.', 'success');
	closeBrandAssetEditor();
	return true;
}

function closeBrandAssetEditor() {
	brandAssetDraft = null;
	renderBrandAssets();
}

function cancelBrandAsset() {
	closeBrandAssetEditor();
}

function removeBrandAssetAt(index, notification) {
	var items = DB.brandAssets || [];
	if (index < 0 || index >= items.length) return;
	var removedAsset = items.splice(index, 1)[0];
	removeInvoiceReferencesForAsset(removedAsset);
	brandAssetDraft = null;
	saveDB();
	renderIdentityLogoField();
	renderBrandAssets();
	if (notification && tool.notify) tool.notify(notification, 'info');
}

function removeBrandAsset(index) {
	removeBrandAssetAt(index, 'Image removed.');
}

function requestRemoveBrandAsset(button) {
	if (button.getAttribute('data-armed') !== '1') {
		button.setAttribute('data-armed', '1');
		button.textContent = 'Click again to remove';
		return;
	}
	removeBrandAsset(brandAssetDraft ? brandAssetDraft.index : -1);
}

function isAllowedBrandImage(uploadedFile) {
	var fileType = String(uploadedFile.type || '').toLowerCase();
	if (fileType) {
		return fileType === 'image/png' || fileType === 'image/jpeg' || fileType === 'image/svg+xml' || fileType === 'image/webp';
	}
	return /\.(png|jpe?g|svg|webp)$/.test(String(uploadedFile.name || '').toLowerCase());
}

function uploadBrandAssetImage() {
	if (!brandAssetDraft) return;
	if (typeof tool.requestUpload !== 'function') {
		if (tool.notify) tool.notify('Uploads are not enabled - set allowUpload: yes in the field settings.', 'warning');
		return;
	}
	tool.requestUpload('image/*', function(uploadError, uploadedFile) {
		if (uploadError) {
			if (tool.notify) tool.notify('Image upload failed: ' + uploadError, 'error');
			return;
		}
		if (!uploadedFile || !uploadedFile.url) {
			if (tool.notify) tool.notify('No image selected.', 'warning');
			return;
		}
		if (uploadedFile.size && uploadedFile.size > BRAND_IMAGE_MAX_BYTES) {
			if (tool.notify) tool.notify('The image must be 5 MB or smaller.', 'warning');
			return;
		}
		if (!isAllowedBrandImage(uploadedFile)) {
			if (tool.notify) tool.notify('Use a PNG, JPG, SVG or WebP image.', 'warning');
			return;
		}
		collectBrandAssetFields();
		brandAssetDraft.item.url = uploadedFile.url;
		if (!String(brandAssetDraft.item.name || '').trim()) {
			brandAssetDraft.item.name = String(uploadedFile.name || '').replace(/\.[^.]+$/, '');
		}
		renderBrandAssets();
		if (tool.notify) tool.notify('Image added - save the card to keep it.', 'success');
	});
}

function handleBrandAction(button) {
	var action = button.getAttribute('data-brand-action');
	var index = parseInt(button.getAttribute('data-brand-index'), 10);
	if (action === 'edit') editBrandAsset(index);
	else if (action === 'upload') uploadBrandAssetImage();
	else if (action === 'save') saveBrandAsset();
	else if (action === 'cancel') cancelBrandAsset();
	else if (action === 'remove') requestRemoveBrandAsset(button);
}


/* ── Company research ──
   Reads the company website through the CMS file relay, extracts its text and
   image candidates, then asks the platform AI for a structured company brief.
   The brief is stored with the record, can be applied to the profile and is
   reused when the brand texts are generated. */
var RESEARCH_PROMPT = [
	'COMPANY_RESEARCH',
	'You are a company research analyst. Read the supplied company sources (homepage, about, contact, product and service pages, social profiles) and return ONE JSON object only, no markdown, no commentary. Ignore navigation labels, cookie text, login prompts and duplicated menus.',
	'Schema: {"summary":"3-4 factual sentences","industry":"short industry label","subIndustries":"comma separated","productsServices":[{"name":"","description":""}],"differentiators":"what sets the company apart","targetCustomers":"who it serves","keywords":"comma separated search keywords","locations":"cities or regions it is based in or serves","foundedYear":"YYYY or empty","employeeCount":"number or empty","certifications":"comma separated","tone":"brand tone in a few words"}',
	'Use only facts found in the text. Use "" or [] when a fact is unknown. Never invent names, numbers or certifications. Limit productsServices to 8 items.'
].join(' ');

var BRAND_COPY_PROMPT = [
	'BRAND_COPY',
	'You are a brand copywriter. Using the company facts supplied, write the brand texts for the company profile.',
	'If an INSTRUCTION line is present, follow it before anything else - it may ask to fix, shorten or refocus existing text.',
	'Return ONE JSON object only, no markdown, no commentary.',
	'Schema: {"mission":"one or two sentences","vision":"one or two sentences","values":"one value per line","targets":"one measurable goal per line","about":"two short paragraphs"}',
	'Write in the company tone. Use only supplied facts. Do not invent certifications, years, customers or numbers.'
].join(' ');

// Research state is declared with the other top-level state so the first render can read it.

function defaultCompanyResearch() {
	return {
		generatedAt: '',
		sourceUrls: [],
		sourceLabels: [],
		failedSources: [],
		fieldSources: {},
		dismissedImages: [],
		summary: '',
		industry: '',
		subIndustries: '',
		productsServices: [],
		differentiators: '',
		targetCustomers: '',
		keywords: '',
		locations: '',
		foundedYear: '',
		employeeCount: '',
		certifications: '',
		tone: '',
		images: []
	};
}

function ensureCompanyResearch() {
	if (!DB.companyResearch || typeof DB.companyResearch !== 'object') DB.companyResearch = defaultCompanyResearch();
	if (!Array.isArray(DB.companyResearch.sourceUrls)) DB.companyResearch.sourceUrls = [];
	if (!Array.isArray(DB.companyResearch.sourceLabels)) DB.companyResearch.sourceLabels = [];
	if (!Array.isArray(DB.companyResearch.failedSources)) DB.companyResearch.failedSources = [];
	if (!Array.isArray(DB.companyResearch.productsServices)) DB.companyResearch.productsServices = [];
	if (!Array.isArray(DB.companyResearch.images)) DB.companyResearch.images = [];
	if (!DB.companyResearch.fieldSources || typeof DB.companyResearch.fieldSources !== 'object' || Array.isArray(DB.companyResearch.fieldSources)) DB.companyResearch.fieldSources = {};
	normalizeResearchProductSources(DB.companyResearch);
	if (!Array.isArray(DB.companyResearch.dismissedImages)) DB.companyResearch.dismissedImages = [];
	DB.companyResearch.dismissedImages = DB.companyResearch.dismissedImages.map(String).filter(function(imageUrl, index, list) { return !!imageUrl && list.indexOf(imageUrl) === index; });
	var keys = ['generatedAt','summary','industry','subIndustries','differentiators','targetCustomers','keywords','locations','foundedYear','employeeCount','certifications','tone'];
	for (var i = 0; i < keys.length; i++) {
		if (DB.companyResearch[keys[i]] === undefined || DB.companyResearch[keys[i]] === null) DB.companyResearch[keys[i]] = '';
	}
	return DB.companyResearch;
}

/* ── Link research rows ──
   Every saved link can start a research run. Results always land in the one
   research card at the bottom of Weblinks, merged with the other sources. */
var RESEARCH_SOURCE_LIMIT = 5;
var RESEARCH_PRIMARY_TIMEOUT_MS = 30000;
var RESEARCH_OTHER_TIMEOUT_MS = 12000;
var RESEARCH_THIN_TEXT_LENGTH = 700;
var RESEARCH_MIN_PAGE_TEXT_LENGTH = 250;
var RESEARCH_PAGE_LIMIT = 8;           // pages read per website run, homepage included
var RESEARCH_PAGE_ATTEMPT_LIMIT = 14;  // failed and duplicate pages included
var RESEARCH_PAGE_TIMEOUT_MS = 10000;
var RESEARCH_SITEMAP_TIMEOUT_MS = 8000;
var RESEARCH_SOCIAL_LIMIT = 2;
var RESEARCH_CRAWL_DEADLINE_MS = 65000;

function channelResearchRowHtml(iconName, label, value, sourceLabel) {
	var text = String(value || '').trim();
	var isEmail = iconName === 'mail';
	var href = '';
	if (text) href = isEmail ? 'mailto:' + text : (/^https?:\/\//i.test(text) ? text : 'https://' + text);
	return '<div class="cp-link-row">' +
		'<span class="cp-link-icon">' + iconSvg(iconName) + '</span>' +
		'<span class="cp-link-body">' +
			'<span class="cp-link-label">' + esc(label) + '</span>' +
			(text ? '<a class="cp-link-value" href="' + esc(href) + '" target="_blank" rel="noopener">' + esc(text) + '</a>' : '<span class="cp-link-value is-empty">Not set</span>') +
		'</span>' +
		(text && sourceLabel ? '<button type="button" class="cp-btn cp-btn-sm cp-link-research" data-research-link="' + esc(text) + '" title="Research this link">' + iconSvg('spark') + 'Research</button>' : '') +
	'</div>';
}

function recordResearchButtonHtml(url) {
	var text = String(url || '').trim();
	if (!text) return '';
	return '<button type="button" class="cp-btn cp-btn-sm cp-link-research" data-research-link="' + esc(text) + '" title="Research this link">' + iconSvg('spark') + 'Research</button>';
}

function savedWebSources() {
	var list = [];
	function addSource(url, label) {
		var text = String(url || '').trim();
		if (!text || !/^https?:\/\//i.test(text)) return;
		list.push({ url: text, label: label });
	}
	addSource(DB.weblinks.website, 'Website');
	addSource(DB.weblinks.linkedin, 'LinkedIn');
	addSource(DB.weblinks.facebook, 'Facebook');
	addSource(DB.weblinks.instagram, 'Instagram');
	addSource(DB.weblinks.twitter, 'X');
	addSource(DB.weblinks.youtube, 'YouTube');
	addSource(DB.weblinks.tiktok, 'TikTok');
	var otherSocials = DB.weblinks.otherSocials || [];
	for (var i = 0; i < otherSocials.length; i++) addSource(otherSocials[i].url, otherSocials[i].platform || 'Social link');
	var otherWebSources = DB.weblinks.otherWebSources || [];
	for (var j = 0; j < otherWebSources.length; j++) addSource(otherWebSources[j].url, otherWebSources[j].label || 'Web source');
	addSource(DB.headquarters.website, 'Headquarters website');
	return list;
}

function researchSourceKey(url) {
	return String(url || '').trim().replace(/\/+$/, '').toLowerCase();
}

function researchSourceHost(url) {
	try { return new URL(url).hostname.replace(/^www\./, ''); } catch (error) { return 'Link'; }
}

function researchSources(extraSourceUrl) {
	var saved = savedWebSources();
	var extra = String(extraSourceUrl || '').trim();
	if (extra) {
		var extraEntry = null;
		for (var i = 0; i < saved.length; i++) {
			if (researchSourceKey(saved[i].url) === researchSourceKey(extra)) {
				extraEntry = saved[i];
				saved.splice(i, 1);
				break;
			}
		}
		if (!extraEntry) extraEntry = { url: extra, label: researchSourceHost(extra) };
		var insertAt = (saved.length && saved[0].label === 'Website') ? 1 : 0;
		saved.splice(insertAt, 0, extraEntry);
	}
	var unique = [];
	var seen = {};
	for (var j = 0; j < saved.length; j++) {
		var key = researchSourceKey(saved[j].url);
		if (seen[key]) continue;
		seen[key] = true;
		unique.push(saved[j]);
	}
	return unique.slice(0, RESEARCH_SOURCE_LIMIT);
}


function researchSourceRefs(research, key) {
	var sources = research && research.fieldSources ? research.fieldSources[key] : null;
	return Array.isArray(sources) ? sources : [];
}

/* Firestore rejects arrays that directly contain another array. Product sources
   used to be stored as [ [ref], [ref] ]. They are now an object keyed by the
   product index: { "0": [ref], "1": [ref] }. This keeps source attribution
   without a nested array in the saved document. */
function normalizeResearchSourceRefs(value) {
	var list = Array.isArray(value) ? value : (value && Array.isArray(value.sources) ? value.sources : []);
	var refs = [];
	for (var i = 0; i < list.length; i++) {
		var ref = list[i];
		if (!ref || typeof ref !== 'object' || Array.isArray(ref)) continue;
		var label = String(ref.label || '').trim();
		var url = String(ref.url || '').trim();
		if (!label && !url) continue;
		refs.push({ label: label || url, url: url });
	}
	return refs;
}

function normalizeResearchProductSources(research) {
	if (!research || typeof research !== 'object') return;
	if (!research.fieldSources || typeof research.fieldSources !== 'object' || Array.isArray(research.fieldSources)) {
		research.fieldSources = {};
	}
	var productSources = research.fieldSources.productsServices;
	if (Array.isArray(productSources)) {
		var converted = {};
		for (var i = 0; i < productSources.length; i++) {
			converted[String(i)] = normalizeResearchSourceRefs(productSources[i]);
		}
		research.fieldSources.productsServices = converted;
	} else if (!productSources || typeof productSources !== 'object') {
		research.fieldSources.productsServices = {};
	} else {
		Object.keys(productSources).forEach(function (key) {
			productSources[key] = normalizeResearchSourceRefs(productSources[key]);
		});
	}
}

function researchProductSourceRefs(research, productIndex) {
	var productSources = research && research.fieldSources ? research.fieldSources.productsServices : null;
	if (!productSources) return [];
	var value = null;
	if (Array.isArray(productSources)) {
		value = productSources[productIndex];
	} else if (typeof productSources === 'object') {
		value = productSources[String(productIndex)];
	}
	if (Array.isArray(value)) return normalizeResearchSourceRefs(value);
	if (value && Array.isArray(value.sources)) return normalizeResearchSourceRefs(value.sources);
	return [];
}

function uniqueResearchSourceRefs(list) {
	var refs = [];
	var seen = {};
	for (var i = 0; i < (list || []).length; i++) {
		var ref = list[i];
		if (!ref || !ref.label) continue;
		var key = String(ref.label) + '|' + String(ref.url || '');
		if (seen[key]) continue;
		seen[key] = true;
		refs.push({ label: ref.label, url: ref.url || '' });
	}
	return refs;
}

function researchAllProductSourceRefs(research) {
	var all = [];
	var products = research && research.productsServices ? research.productsServices : [];
	for (var i = 0; i < products.length; i++) {
		var refs = researchProductSourceRefs(research, i);
		for (var r = 0; r < refs.length; r++) all.push(refs[r]);
	}
	return uniqueResearchSourceRefs(all);
}

function researchSourceLabelText(research, key) {
	var refs = uniqueResearchSourceRefs(researchSourceRefs(research, key));
	var labels = [];
	for (var i = 0; i < refs.length; i++) labels.push(refs[i].label);
	return labels.join(', ');
}

function researchFieldDisplayValue(research, field) {
	if (field.key === 'productsServices') {
		var names = [];
		for (var i = 0; i < (research.productsServices || []).length; i++) names.push(research.productsServices[i].name);
		return names.join(', ');
	}
	return String((research && research[field.key]) || '').trim();
}

function researchSectionMeta(sectionId) {
	var section = sectionById(sectionId);
	return {
		id: sectionId,
		title: section ? section.title : sectionId,
		active: isSectionVisible(sectionId)
	};
}

function researchSectionBadgeHtml(sectionId) {
	var section = researchSectionMeta(sectionId);
	return '<span class="cp-tag cp-tag-accent">' + esc(section.title) + '</span>' +
		(section.active ? '<span class="cp-tag cp-tag-success">Active</span>' : '<span class="cp-tag cp-tag-warning">Not in your setup</span>');
}

function researchMappingRows(research) {
	var rows = [];
	for (var i = 0; i < RESEARCH_FIELD_MAP.length; i++) {
		var field = RESEARCH_FIELD_MAP[i];
		var value = researchFieldDisplayValue(research, field);
		if (!value) continue;
		var refs = field.records === 'capabilities' ? researchAllProductSourceRefs(research) : researchSourceRefs(research, field.key);
		rows.push({
			key: field.key,
			label: field.label,
			value: value,
			sectionId: field.sectionId,
			targetLabel: field.targetLabel,
			path: field.path || '',
			contextOnly: !!field.contextOnly,
			contextNote: field.contextNote || '',
			records: field.records || '',
			sources: uniqueResearchSourceRefs(refs)
		});
	}
	return rows;
}

function researchJsonSnapshot(research) {
	var snapshot = {
		generatedAt: research.generatedAt || '',
		sources: (research.sourceLabels || []).map(function(label, index) {
			return { label: label, url: (research.sourceUrls || [])[index] || '' };
		}),
		fields: {},
		records: { capabilities: [], certificates: [] }
	};
	var rows = researchMappingRows(research);
	for (var i = 0; i < rows.length; i++) {
		var row = rows[i];
		if (row.records === 'capabilities') continue;
		var targetSection = researchSectionMeta(row.sectionId);
		var entry = {
			value: row.value,
			sources: row.sources.map(function(ref) { return ref.label; }),
			target: {
				section: targetSection.title,
				sectionId: row.sectionId,
				field: row.contextOnly ? 'Context only' : row.targetLabel,
				active: targetSection.active,
				writes: !row.contextOnly
			}
		};
		if (row.contextOnly) entry.target.note = row.contextNote;
		snapshot.fields[row.key] = entry;
	}
	var capabilityMeta = researchSectionMeta('industry');
	for (var p = 0; p < (research.productsServices || []).length; p++) {
		var product = research.productsServices[p];
		var productRefs = researchProductSourceRefs(research, p);
		snapshot.records.capabilities.push({
			name: product.name,
			description: product.description || '',
			sources: productRefs.map(function(ref) { return ref.label; }),
			target: { section: capabilityMeta.title, sectionId: 'industry', field: 'Capabilities list', active: capabilityMeta.active }
		});
	}
	var certificateNames = parseCsv(research.certifications);
	var certificateMeta = researchSectionMeta('documents');
	var certificateRefs = researchSourceRefs(research, 'certifications').map(function(ref) { return ref.label; });
	for (var c = 0; c < certificateNames.length; c++) {
		snapshot.records.certificates.push({
			name: certificateNames[c],
			sources: certificateRefs,
			target: { section: certificateMeta.title, sectionId: 'documents', field: 'Documents & Certificates list', active: certificateMeta.active }
		});
	}
	return JSON.stringify(snapshot, null, 2);
}

function researchMappingDetailsHtml(research) {
	var rows = researchMappingRows(research);
	if (!rows.length) return '';
	var rowHtml = '';
	for (var i = 0; i < rows.length; i++) {
		var row = rows[i];
		var sourceChips = row.sources.length
			? recordChipsHtml(row.sources.map(function(ref) { return { label: ref.label, tone: 'muted' }; }))
			: '<span class="cp-tag cp-tag-warning">Source not recorded</span>';
		rowHtml += '<div class="cp-map-row">' +
			'<div class="cp-map-field">' +
				'<span class="cp-map-label">' + esc(row.label) + '</span>' +
				'<span class="cp-map-value">' + esc(row.value) + '</span>' +
			'</div>' +
			'<div class="cp-map-target">' +
				researchSectionBadgeHtml(row.sectionId) +
				'<span class="cp-map-target-field">' + esc(row.contextOnly ? row.contextNote : row.targetLabel) + '</span>' +
			'</div>' +
			'<div class="cp-map-sources">' + sourceChips + '</div>' +
		'</div>';
	}
	return '<details class="cp-research-details">' +
		'<summary>' + iconSvg('link') + 'Structured data, sources and field mapping' +
			'<span class="cp-tag cp-tag-accent">' + rows.length + ' fields</span>' +
		'</summary>' +
		'<p class="cp-modal-hint">Every value lists the source it came from and the profile field it fills. A value for a section marked Not in your setup is still assigned when you apply; activate that section later to see it.</p>' +
		'<div class="cp-research-map">' + rowHtml + '</div>' +
		'<div class="cp-json-head"><span class="cp-card-fact-label">JSON returned for this profile</span><span class="cp-hint">Values, sources and target fields together</span></div>' +
		'<pre class="cp-json">' + esc(researchJsonSnapshot(research)) + '</pre>' +
	'</details>';
}


function researchReviewRows(research) {
	var rows = [];
	var mappingRows = researchMappingRows(research);
	for (var i = 0; i < mappingRows.length; i++) {
		var row = mappingRows[i];
		if (row.key === 'productsServices' || row.key === 'certifications') continue;
		rows.push({
			label: row.label,
			value: row.value,
			sectionId: row.sectionId,
			sources: row.sources,
			contextOnly: row.contextOnly,
			contextNote: row.contextNote,
			kind: 'field'
		});
	}
	for (var p = 0; p < (research.productsServices || []).length; p++) {
		var product = research.productsServices[p];
		rows.push({
			label: 'Capability',
			value: product.name + (product.description ? ' - ' + product.description : ''),
			sectionId: 'industry',
			sources: uniqueResearchSourceRefs(researchProductSourceRefs(research, p)),
			contextOnly: false,
			contextNote: '',
			kind: 'capability'
		});
	}
	var certificateNames = parseCsv(research.certifications);
	var certificateRefs = uniqueResearchSourceRefs(researchSourceRefs(research, 'certifications'));
	for (var c = 0; c < certificateNames.length; c++) {
		rows.push({
			label: 'Certificate',
			value: certificateNames[c],
			sectionId: 'documents',
			sources: certificateRefs,
			contextOnly: false,
			contextNote: '',
			kind: 'certificate'
		});
	}
	return rows;
}

function researchHiddenSectionSuggestions(rows) {
	var groups = {};
	var order = [];
	for (var i = 0; i < rows.length; i++) {
		var row = rows[i];
		var section = researchSectionMeta(row.sectionId);
		if (section.active) continue;
		if (!groups[row.sectionId]) {
			groups[row.sectionId] = {
				sectionId: row.sectionId,
				title: section.title,
				count: 0,
				configHidden: !!(visibleSections && !visibleSections.has(row.sectionId))
			};
			order.push(row.sectionId);
		}
		groups[row.sectionId].count++;
	}
	var suggestions = [];
	for (var o = 0; o < order.length; o++) suggestions.push(groups[order[o]]);
	return suggestions;
}

function showResearchTargetSection(sectionId) {
	if (!sectionId) return;
	if (isSectionVisible(sectionId)) {
		switchToSection(sectionId);
		return;
	}
	if (isReadOnly) return;
	if (visibleSections && !visibleSections.has(sectionId)) {
		if (tool.notify) tool.notify('This section is hidden by the field configuration, not by the profile setup.', 'warning');
		return;
	}
	if (!Array.isArray(DB.profile.extraSections)) DB.profile.extraSections = [];
	if (DB.profile.extraSections.indexOf(sectionId) === -1) DB.profile.extraSections.push(sectionId);
	DB.profile.updatedAt = new Date().toISOString();
	saveDB();
	buildNav();
	syncSectionVisibility();
	renderProfileSetup();
	updateCompletion();
	switchToSection(sectionId);
	renderResearchDataSection();
	if (tool.notify) tool.notify(sectionTitleById(sectionId) + ' is now shown in the sidebar.', 'success');
}

function renderResearchDataSection() {
	var holder = el('cp-research-table');
	if (!holder) return;
	var research = ensureCompanyResearch();
	if (!research.summary) {
		holder.innerHTML = '<div class="cp-record-empty">' +
			'<span class="cp-record-empty-icon">' + iconSvg('spark') + '</span>' +
			'<div class="cp-record-empty-text"><strong>No research data yet</strong><span>Run Company research in Weblinks &amp; Social, then every value appears here with its source and target section.</span></div>' +
		'</div>';
		return;
	}
	var rows = researchReviewRows(research);
	var suggestions = researchHiddenSectionSuggestions(rows);
	var readSourceCount = (research.sourceLabels || []).length;
	var hiddenValueCount = 0;
	for (var h = 0; h < suggestions.length; h++) hiddenValueCount += suggestions[h].count;
	var summary = '<div class="cp-review-summary">' +
		'<div class="cp-review-summary-text">' +
			'<h3 class="cp-review-title">Everything the research found</h3>' +
			'<p class="cp-review-sub">' + rows.length + (rows.length === 1 ? ' value' : ' values') + ' from ' + readSourceCount + (readSourceCount === 1 ? ' source' : ' sources') + '. Check the target section before applying.</p>' +
		'</div>' +
		'<div class="cp-review-badges">' +
			recordChipsHtml([
				{ label: suggestions.length ? suggestions.length + ' sections not shown' : 'All target sections shown', tone: suggestions.length ? 'warning' : 'success' },
				{ label: hiddenValueCount ? hiddenValueCount + ' values waiting' : 'Nothing hidden', tone: 'muted' }
			]) +
		'</div>' +
	'</div>';
	var suggestionHtml = '';
	if (suggestions.length) {
		suggestionHtml = '<div class="cp-review-suggest">' +
			'<div class="cp-review-suggest-head">' + iconSvg('spark') + '<strong>Sections that have data but are not shown</strong><span>Open one to add it to your sidebar.</span></div>' +
			'<div class="cp-review-suggest-list">';
		for (var s = 0; s < suggestions.length; s++) {
			var suggestion = suggestions[s];
			var suggestionSection = sectionById(suggestion.sectionId);
			var suggestionAction = suggestion.configHidden ? 'Hidden by configuration' : (isReadOnly ? 'Not shown' : 'Show section');
			suggestionHtml += '<button type="button" class="cp-suggest-section" data-research-open-section="' + esc(suggestion.sectionId) + '"' + ((suggestion.configHidden || isReadOnly) ? ' disabled' : '') + '>' +
				'<span class="cp-suggest-icon">' + iconSvg(suggestionSection ? suggestionSection.icon : 'spark') + '</span>' +
				'<span class="cp-suggest-body"><strong>' + esc(suggestion.title) + '</strong><span>' + suggestion.count + (suggestion.count === 1 ? ' value ready' : ' values ready') + '</span></span>' +
				'<span class="cp-suggest-action">' + esc(suggestionAction) + '</span>' +
			'</button>';
		}
		suggestionHtml += '</div></div>';
	} else {
		suggestionHtml = '<p class="cp-review-allshown">' + iconSvg('check') + 'Every section that has research data is already shown in the sidebar.</p>';
	}
	var table = '<div class="cp-research-table-wrap"><table class="cp-research-table">' +
		'<thead><tr><th>Data</th><th>Value</th><th>Source</th><th>Target section</th><th></th></tr></thead><tbody>';
	for (var i = 0; i < rows.length; i++) {
		var row = rows[i];
		var section = researchSectionMeta(row.sectionId);
		var configHidden = !!(visibleSections && !visibleSections.has(row.sectionId));
		var statusChip = section.active
			? '<span class="cp-tag cp-tag-success">Shown</span>'
			: (configHidden ? '<span class="cp-tag cp-tag-muted">Config hidden</span>' : '<span class="cp-tag cp-tag-warning">Not shown</span>');
		var actionHtml = '';
		if (section.active) actionHtml = '<button type="button" class="cp-linkbtn" data-research-open-section="' + esc(row.sectionId) + '">Open</button>';
		else if (!configHidden && !isReadOnly) actionHtml = '<button type="button" class="cp-btn cp-btn-sm cp-btn-primary" data-research-open-section="' + esc(row.sectionId) + '">Show</button>';
		else actionHtml = '<span class="cp-hint">' + (configHidden ? 'Configuration' : 'Read-only') + '</span>';
		var sourceChips = row.sources.length ? recordChipsHtml(row.sources.map(function(ref) { return { label: ref.label, tone: 'muted' }; })) : '<span class="cp-hint">Not recorded</span>';
		table += '<tr>' +
			'<td class="cp-table-data"><span class="cp-table-label">' + esc(row.label) + '</span>' + (row.contextOnly ? '<span class="cp-table-note">Context only</span>' : '') + '</td>' +
			'<td class="cp-table-value">' + esc(row.value) + '</td>' +
			'<td class="cp-table-sources">' + sourceChips + '</td>' +
			'<td class="cp-table-target"><span class="cp-table-target-name">' + esc(section.title) + '</span>' + statusChip + (row.contextOnly && row.contextNote ? '<span class="cp-table-note">' + esc(row.contextNote) + '</span>' : '') + '</td>' +
			'<td class="cp-table-action">' + actionHtml + '</td>' +
		'</tr>';
	}
	table += '</tbody></table></div>';
	holder.innerHTML = summary + suggestionHtml + table;
}

function aiRequestAvailable() {
	return typeof tool.requestAI === 'function' || typeof tool.requestAIStream === 'function';
}

function requestAiWithStreaming(prompt, context, callbacks) {
	var settled = false;
	function finish(text) {
		if (settled) return;
		settled = true;
		callbacks.onComplete(text || '');
	}
	function fail(error) {
		if (settled) return;
		settled = true;
		callbacks.onError(error ? String(error) : 'The AI request failed.');
	}
	if (typeof tool.requestAIStream === 'function') {
		try {
			tool.requestAIStream(prompt, context, {
				onToken: function(token) { if (!settled) callbacks.onToken(String(token || '')); },
				onComplete: function(fullText) { finish(fullText); },
				onError: function(error) { fail(error); }
			});
			return;
		} catch (streamError) {
			// Fall through to the non-streaming call.
		}
	}
	if (typeof tool.requestAI === 'function') {
		tool.requestAI(prompt, context, function(error, text) {
			if (!text) { fail(error); return; }
			finish(text);
		});
		return;
	}
	fail('AI is not enabled for this field (allowAi).');
}

function readableAiStreamPreview(rawText) {
	var raw = String(rawText || '');
	var values = [];
	var pairPattern = /"([a-zA-Z][a-zA-Z0-9]*)"\s*:\s*"((?:[^"\\]|\\.)*)"/g;
	var match;
	while ((match = pairPattern.exec(raw))) {
		var value = match[2].replace(/\\n/g, '\n').replace(/\\"/g, '"').replace(/\\\\/g, '\\').trim();
		if (value) values.push(value);
	}
	var preview = values.join('\n\n');
	if (!preview) preview = raw.replace(/[{}\[\]"]/g, ' ').replace(/\s+/g, ' ').trim();
	return preview.length > 640 ? preview.slice(-640) : preview;
}

function formatActivityElapsed(startedAt) {
	if (!startedAt) return '0s';
	var seconds = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
	if (seconds < 60) return seconds + 's';
	return Math.floor(seconds / 60) + 'm ' + (seconds % 60) + 's';
}

function researchProgressPercent() {
	if (researchAiStartedAt) return Math.min(95, 72 + Math.min(23, Math.round(researchStreamText.length / 30)));
	var planned = Math.max(1, researchPagesPlanned || 8);
	return Math.min(70, Math.round((researchPagesRead / planned) * 70));
}

function researchActivityMessage() {
	var message = researchState.message || 'Reading the saved sources...';
	if (!researchAiStartedAt && researchPagesRead) message += ' ' + researchPagesRead + (researchPagesRead === 1 ? ' page' : ' pages') + ' read.';
	return message;
}

function researchDockRowHtml() {
	return '<div class="cp-activity-row" data-activity-kind="research">' +
		'<span class="cp-activity-spinner" aria-hidden="true"></span>' +
		'<div class="cp-activity-body">' +
			'<div class="cp-activity-head"><strong>Researching the company</strong><span class="cp-activity-elapsed" id="cp-activity-research-elapsed">' + formatActivityElapsed(researchRunStartedAt) + '</span></div>' +
			'<p class="cp-activity-message">' + esc(researchActivityMessage()) + '</p>' +
			'<div class="cp-activity-bar' + (researchAiStartedAt ? ' is-indeterminate' : '') + '"><span data-research-progress style="width:' + researchProgressPercent() + '%"></span></div>' +
			'<pre class="cp-activity-stream' + (researchStreamText ? '' : ' is-waiting') + '" id="cp-activity-research-stream">' + esc(researchStreamText || 'Waiting for the page reads to finish...') + '</pre>' +
			'<button type="button" class="cp-activity-open" data-goto-section="weblinks">Open Weblinks &amp; Social</button>' +
		'</div>' +
	'</div>';
}

function brandCopyDockRowHtml() {
	return '<div class="cp-activity-row" data-activity-kind="copy">' +
		'<span class="cp-activity-spinner" aria-hidden="true"></span>' +
		'<div class="cp-activity-body">' +
			'<div class="cp-activity-head"><strong>AI is writing</strong><span class="cp-activity-elapsed" id="cp-activity-copy-elapsed">' + formatActivityElapsed(brandCopyRunStartedAt) + '</span></div>' +
			'<p class="cp-activity-message">' + esc(brandCopyState.message || 'Working...') + '</p>' +
			'<div class="cp-activity-bar is-indeterminate"><span></span></div>' +
			'<pre class="cp-activity-stream' + (brandCopyStreamText ? '' : ' is-waiting') + '" id="cp-activity-copy-stream">' + esc(brandCopyStreamText || 'Waiting for the first words...') + '</pre>' +
			'<button type="button" class="cp-activity-open" data-goto-section="mission">Open Brand &amp; Positioning</button>' +
		'</div>' +
	'</div>';
}

function renderActivityDock() {
	var dock = el('cp-activity-dock');
	if (!dock) return;
	var rows = '';
	if (researchState.status === 'running') rows += researchDockRowHtml();
	if (brandCopyState.status === 'running') rows += brandCopyDockRowHtml();
	if (!rows) {
		dock.hidden = true;
		dock.innerHTML = '';
		return;
	}
	dock.hidden = false;
	dock.innerHTML = '<div class="cp-activity-dock-head">' + iconSvg('spark') + '<span>Working in background</span></div><div class="cp-activity-dock-list">' + rows + '</div>';
	updateActivityStreams();
}

function setActivityStreamNode(nodeId, text, waiting) {
	var node = el(nodeId);
	if (!node) return;
	node.textContent = text;
	if (waiting) {
		node.classList.add('is-waiting');
	} else {
		node.classList.remove('is-waiting');
		node.scrollTop = node.scrollHeight;
	}
}

function updateActivityStreams() {
	var researchText = researchStreamText || (researchAiStartedAt ? 'Waiting for the first words...' : 'Live AI text appears when the page reads finish.');
	setActivityStreamNode('cp-research-stream', researchText, !researchStreamText);
	setActivityStreamNode('cp-activity-research-stream', researchText, !researchStreamText);
	var copyText = brandCopyStreamText || 'Waiting for the first words...';
	setActivityStreamNode('cp-copy-stream', copyText, !brandCopyStreamText);
	setActivityStreamNode('cp-activity-copy-stream', copyText, !brandCopyStreamText);
}

function startActivityTicker() {
	if (activityTicker) return;
	activityTicker = setInterval(function() {
		var researchRunning = researchState.status === 'running';
		var copyRunning = brandCopyState.status === 'running';
		var elapsedPairs = [
			['cp-activity-research-elapsed', researchRunStartedAt],
			['cp-research-elapsed', researchRunStartedAt],
			['cp-activity-copy-elapsed', brandCopyRunStartedAt],
			['cp-copy-elapsed', brandCopyRunStartedAt]
		];
		for (var i = 0; i < elapsedPairs.length; i++) {
			var node = el(elapsedPairs[i][0]);
			if (node) node.textContent = formatActivityElapsed(elapsedPairs[i][1]);
		}
		var progressWidth = researchProgressPercent() + '%';
		var bars = document.querySelectorAll('[data-research-progress]');
		for (var b = 0; b < bars.length; b++) bars[b].style.width = progressWidth;
		updateActivityStreams();
		if (!researchRunning && !copyRunning) {
			clearInterval(activityTicker);
			activityTicker = null;
		}
	}, 500);
}

function researchInlineActivityHtml() {
	return '<div class="cp-activity-inline" role="status" aria-live="polite">' +
		'<div class="cp-activity-head"><span class="cp-activity-spinner" aria-hidden="true"></span><strong>Working on the company brief</strong><span class="cp-activity-elapsed" id="cp-research-elapsed">' + formatActivityElapsed(researchRunStartedAt) + '</span></div>' +
		'<p class="cp-activity-message">' + esc(researchActivityMessage()) + '</p>' +
		'<div class="cp-activity-bar' + (researchAiStartedAt ? ' is-indeterminate' : '') + '"><span data-research-progress style="width:' + researchProgressPercent() + '%"></span></div>' +
		'<pre class="cp-activity-stream' + (researchStreamText ? '' : ' is-waiting') + '" id="cp-research-stream">' + esc(researchStreamText || 'Live AI text appears when the page reads finish.') + '</pre>' +
	'</div>';
}

function brandCopyInlineActivityHtml() {
	return '<div class="cp-activity-inline cp-activity-ai" role="status" aria-live="polite">' +
		'<div class="cp-activity-head"><span class="cp-activity-spinner" aria-hidden="true"></span><strong>AI is writing the brand texts</strong><span class="cp-activity-elapsed" id="cp-copy-elapsed">' + formatActivityElapsed(brandCopyRunStartedAt) + '</span></div>' +
		'<p class="cp-activity-message">' + esc(brandCopyState.message || 'Working...') + '</p>' +
		'<div class="cp-activity-bar is-indeterminate"><span></span></div>' +
		'<pre class="cp-activity-stream' + (brandCopyStreamText ? '' : ' is-waiting') + '" id="cp-copy-stream">' + esc(brandCopyStreamText || 'Waiting for the first words...') + '</pre>' +
		'<p class="cp-activity-message">You can keep working in other sections. The generated texts open for review when the AI finishes.</p>' +
	'</div>';
}

function renderCompanyResearch() {
	var panel = el('cp-company-research');
	if (!panel) return;
	var research = ensureCompanyResearch();
	var hasResearch = !!research.summary;
	var running = researchState.status === 'running';
	var sourceLabels = (research.sourceLabels || []).filter(function(label, index, list) { return label && list.indexOf(label) === index; });
	var failedLabels = (research.failedSources || []).filter(function(label, index, list) { return label && list.indexOf(label) === index; });
	var title = hasResearch ? 'Research results' : 'Company research';
	var subtitle = running
		? (researchState.message || 'Working...')
		: (hasResearch ? 'One brief merged from the saved links and pasted text.' : 'Add links above or paste text below, then read everything into one brief.');
	var html = '<article class="cp-card cp-card-wide cp-research-card' + (running ? ' is-busy' : '') + '">' +
		'<header class="cp-card-head">' +
			'<span class="cp-card-avatar">' + iconSvg('spark') + '</span>' +
			'<div class="cp-card-titles">' +
				'<h4 class="cp-card-title">' + esc(title) + '</h4>' +
				'<p class="cp-card-sub">' + esc(subtitle) + '</p>' +
			'</div>' +
			(hasResearch ? '<div class="cp-card-tags"><span class="cp-tag cp-tag-success">Brief ready</span></div>' : '') +
			'<button type="button" class="cp-btn cp-btn-sm cp-btn-primary" data-research-action="run"' + (running ? ' disabled' : '') + '>' + (hasResearch ? 'Research again' : 'Research the company') + '</button>' +
		'</header>';
		if (running) html += researchInlineActivityHtml();

	if (researchState.status === 'error' && researchState.message) {
		html += '<p class="cp-research-error">' + esc(researchState.message) + '</p>';
	}

	if (hasResearch) {
		if (sourceLabels.length || failedLabels.length) {
			html += '<div class="cp-research-sources">' +
				recordChipsHtml(sourceLabels.map(function(label) { return { label: label, tone: 'accent' }; })) +
				recordChipsHtml(failedLabels.map(function(label) { return { label: label + ' not read', tone: 'warning' }; })) +
			'</div>';
		}
		html += '<p class="cp-card-note">' + esc(research.summary) + '</p>';
		var summarySourceText = researchSourceLabelText(research, 'summary');
		if (summarySourceText) html += '<p class="cp-card-foot-note">Summary sources: ' + esc(summarySourceText) + '</p>';
		html += recordFactsHtml([
			{ label: 'Industry', value: research.industry, source: researchSourceLabelText(research, 'industry') },
			{ label: 'Founded', value: research.foundedYear, source: researchSourceLabelText(research, 'foundedYear') },
			{ label: 'Employees', value: research.employeeCount, source: researchSourceLabelText(research, 'employeeCount') },
			{ label: 'Locations', value: research.locations, source: researchSourceLabelText(research, 'locations') },
			{ label: 'Certifications', value: research.certifications, source: researchSourceLabelText(research, 'certifications') },
			{ label: 'Tone', value: research.tone, source: researchSourceLabelText(research, 'tone') }
		]);
		if (research.productsServices.length) {
			var productsHtml = '';
			for (var p = 0; p < research.productsServices.length; p++) {
				var product = research.productsServices[p];
				var productRefs = researchProductSourceRefs(research, p);
				var productSourceText = uniqueResearchSourceRefs(productRefs).map(function(ref) { return ref.label; }).join(', ');
				productsHtml += '<div class="cp-card-skill">' +
					'<span class="cp-card-skill-name">' + esc(product.name) + '</span>' +
					(product.description ? '<span class="cp-card-skill-meta">' + esc(product.description) + '</span>' : '') +
					(productSourceText ? '<span class="cp-card-skill-meta">Source: ' + esc(productSourceText) + '</span>' : '') +
				'</div>';
			}
			html += '<div class="cp-card-skills"><span class="cp-card-fact-label">Products and services</span>' + productsHtml + '</div>';
		}
		if (parseCsv(research.keywords).length) {
			html += '<div class="cp-card-tagrow"><span class="cp-card-tagrow-label">Keywords</span><div class="cp-card-tags is-inline">' +
				recordChipsHtml(parseCsv(research.keywords).map(function(keyword) { return { label: keyword, tone: 'neutral' }; })) + '</div></div>';
		}
		html += researchMappingDetailsHtml(research);
		var savedImageUrls = {};
		for (var savedIndex = 0; savedIndex < DB.brandAssets.length; savedIndex++) savedImageUrls[String(DB.brandAssets[savedIndex].url || '')] = true;
		var unsavedImageCount = 0;
		for (var foundIndex = 0; foundIndex < research.images.length; foundIndex++) {
			if (!savedImageUrls[String(research.images[foundIndex].url || '')]) unsavedImageCount++;
		}
		if (unsavedImageCount) {
			html += '<p class="cp-card-foot-note">' + unsavedImageCount + (unsavedImageCount === 1 ? ' image' : ' images') + ' found on the read pages - add them in the Image library.</p>';
		}
		html += '<footer class="cp-card-foot">' +
			'<span class="cp-card-foot-note">' + esc(researchGeneratedLabel(research)) + '</span>' +
			'<button type="button" class="cp-btn cp-btn-sm cp-btn-danger cp-card-remove" data-research-action="clear">Clear</button>' +
			'<button type="button" class="cp-btn cp-btn-sm" data-research-action="apply">Apply to profile</button>' +
		'</footer>';
	}

	html += '<div class="cp-research-notes">' +
		'<label class="cp-label" for="cp-research-notes">Extra source text (optional)</label>' +
		'<textarea class="cp-input cp-textarea" id="cp-research-notes" rows="3" placeholder="Paste website or About-page text here to merge it with the saved links.">' + esc(researchNotesDraft) + '</textarea>' +
		'<span class="cp-field-help">Pasted text is added as one more source. Research reads the saved website, social and web links, then merges everything into this one brief.</span>' +
	'</div>' +
	'</article>';

	panel.innerHTML = html;
	var notes = el('cp-research-notes');
	if (notes) {
		notes.addEventListener('input', function() { researchNotesDraft = notes.value; });
		}
	renderActivityDock();
}

function researchGeneratedLabel(research) {
	if (!research.generatedAt) return 'Not researched yet';
	var dateText = '';
	try {
		dateText = new Date(research.generatedAt).toLocaleDateString();
	} catch (e) {
		dateText = research.generatedAt;
	}
	var count = (research.sourceUrls || []).length;
	return 'Researched ' + dateText + (count ? ' from ' + count + (count === 1 ? ' source' : ' sources') : ' from pasted text');
}

function handleResearchAction(button) {
	var action = button.getAttribute('data-research-action');
	if (action === 'run') runCompanyResearch();
	else if (action === 'apply') openResearchApplyModal();
	else if (action === 'clear') requestClearResearch(button);
}

function requestClearResearch(button) {
	if (button.getAttribute('data-armed') !== '1') {
		button.setAttribute('data-armed', '1');
		button.textContent = 'Click again to clear';
		return;
	}
	DB.companyResearch = defaultCompanyResearch();
	saveDB();
	researchState = { status: 'idle', message: '' };
	renderCompanyResearch();
	buildNav();
	syncSectionVisibility();
	renderResearchDataSection();
	renderBrandCopyPanel();
	renderBrandAssets();
	if (tool.notify) tool.notify('Company research cleared.', 'info');
}

function scrollToCompanyResearch() {
	var panel = el('cp-company-research');
	if (panel && panel.scrollIntoView) panel.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function runCompanyResearch(extraSourceUrl) {
	if (researchState.status === 'running') return;
	if (!aiRequestAvailable()) {
		if (tool.notify) tool.notify('AI is not enabled for this field (allowAi).', 'warning');
		return;
	}
	var notes = String(researchNotesDraft || '').trim();
	var sources = researchSources(extraSourceUrl);
	if (!sources.length && !notes) {
		researchState = { status: 'error', message: 'Add a website or a link first, or paste text in Extra source text.' };
		renderCompanyResearch();
		if (tool.notify) tool.notify('Add a website or a link first, or paste text in Extra source text.', 'warning');
		scrollToCompanyResearch();
		var notesField = el('cp-research-notes');
		if (notesField) notesField.focus({ preventScroll: true });
		return;
	}
	scrollToCompanyResearch();
	researchRunStartedAt = Date.now();
	researchPagesRead = 0;
	researchPagesPlanned = RESEARCH_PAGE_LIMIT;
	researchAiStartedAt = 0;
	researchStreamText = '';
	startActivityTicker();
	if (!sources.length) {
		researchState = { status: 'running', message: 'AI is writing a brief from the pasted text...' };
		renderCompanyResearch();
		finishCompanyResearch([{ url: '', label: 'Pasted text', text: notes, images: [] }], []);
		return;
	}
	researchState = { status: 'running', message: 'Reading ' + sources[0].label + '...' };
	renderCompanyResearch();
	collectResearchSources(sources, function(results, failures) {
		if (notes) results.push({ url: '', label: 'Pasted text', text: notes, images: [] });
		if (!results.length) {
			researchState = { status: 'error', message: 'None of the saved links could be read. Paste the website text below and press Research again.' + (failures.length ? ' ' + failures[0].message : '') };
			renderCompanyResearch();
			if (tool.notify) tool.notify('Research could not read any saved link.', 'warning');
			return;
		}
		researchState = { status: 'running', message: 'AI is merging ' + results.length + (results.length === 1 ? ' source' : ' sources') + ' and writing the brief...' };
		renderCompanyResearch();
		finishCompanyResearch(results, failures);
	});
}

function collectResearchSources(sources, callback) {
	var results = [];
	var failures = [];
	if (!sources.length) { callback(results, failures); return; }
	var primarySource = sources[0];
	var otherSources = sources.slice(1).slice(0, RESEARCH_SOCIAL_LIMIT);
	var attemptedUrls = {};
	var crawlDeadline = Date.now() + RESEARCH_CRAWL_DEADLINE_MS;
	var pageAttempts = 0;
	var pageReads = 0;
	var primaryRetried = false;

	function finishCrawl() { readOtherSource(0); }

	function readOtherSource(index) {
		if (index >= otherSources.length) { callback(results, failures); return; }
		var source = otherSources[index];
		var key = researchSourceKey(source.url);
		if (attemptedUrls[key]) { readOtherSource(index + 1); return; }
		attemptedUrls[key] = true;
		readResearchPage(source.url, source.label, RESEARCH_OTHER_TIMEOUT_MS, function(error, extracted) {
			if (error) {
				failures.push({ label: source.label, url: source.url, message: error });
			} else if (isUnusablePage(extracted)) {
				failures.push({ label: source.label, url: source.url, message: 'The page returned no readable text.' });
			} else if (!isDuplicatePage(extracted, results)) {
					researchPagesRead++;
				results.push({ url: source.url, label: source.label, text: extracted.text, images: extracted.images });
			}
			readOtherSource(index + 1);
		});
	}

	function readNextCandidate(candidates, candidateIndex) {
		if (pageReads >= RESEARCH_PAGE_LIMIT || pageAttempts >= RESEARCH_PAGE_ATTEMPT_LIMIT || Date.now() > crawlDeadline) { finishCrawl(); return; }
		var candidate = null;
		while (candidateIndex < candidates.length) {
			var next = candidates[candidateIndex++];
			var nextKey = researchSourceKey(next.url);
			if (attemptedUrls[nextKey]) continue;
			attemptedUrls[nextKey] = true;
			candidate = next;
			break;
		}
		if (!candidate) { finishCrawl(); return; }
		pageAttempts++;
		readResearchPage(candidate.url, candidate.label, RESEARCH_PAGE_TIMEOUT_MS, function(error, extracted) {
			if (error) {
				failures.push({ label: candidate.label, url: candidate.url, message: error });
			} else if (isUnusablePage(extracted)) {
				if (!candidate.guessed) failures.push({ label: candidate.label, url: candidate.url, message: 'The page returned no readable text.' });
			} else if (isDuplicatePage(extracted, results)) {
				// The same page was already read under another URL.
			} else {
					researchPagesRead++;
				results.push({ url: candidate.url, label: candidate.label, text: extracted.text, images: extracted.images });
				pageReads++;
			}
			readNextCandidate(candidates, candidateIndex);
		});
	}

	function startWebsiteCrawl(extracted) {
		var discovered = extracted.pageCandidates || [];
		var hasAbout = false;
		var hasContact = false;
		for (var i = 0; i < discovered.length; i++) {
			if (discovered[i].priority === 1) hasAbout = true;
			if (discovered[i].priority === 2) hasContact = true;
		}
		function continueWithSitemap(sitemapLinks) {
			var plan = buildResearchCrawlPlan(primarySource.url, extracted, sitemapLinks);
			researchPagesPlanned = Math.min(RESEARCH_PAGE_LIMIT, plan.length + 1);
			readNextCandidate(plan, 0);
		}
		if (discovered.length >= 5 && hasAbout && hasContact) continueWithSitemap([]);
		else fetchSitemapCandidates(primarySource.url, continueWithSitemap);
	}

	function readPrimary() {
		readResearchPage(primarySource.url, primarySource.label, RESEARCH_PRIMARY_TIMEOUT_MS, function handlePrimary(error, extracted) {
			if (error && !primaryRetried && /took too long|could not be read|network|timeout/i.test(error)) {
				primaryRetried = true;
				readResearchPage(primarySource.url, primarySource.label, RESEARCH_PRIMARY_TIMEOUT_MS, handlePrimary);
				return;
			}
			attemptedUrls[researchSourceKey(primarySource.url)] = true;
			if (error) {
				failures.push({ label: primarySource.label, url: primarySource.url, message: error });
			} else if (isUnusablePage(extracted)) {
				failures.push({ label: primarySource.label, url: primarySource.url, message: 'The homepage returned only a navigation shell.' });
			} else {
					researchPagesRead++;
				results.push({ url: primarySource.url, label: primarySource.label, text: extracted.text, images: extracted.images });
				pageReads++;
			}
			if (error) { finishCrawl(); return; }
			startWebsiteCrawl(extracted);
		});
	}
	readPrimary();
}

function readResearchPage(url, label, timeoutMs, callback) {
	researchState = { status: 'running', message: 'Reading ' + label + '...' };
	renderCompanyResearch();
	fetchWebsiteHtml(url, function(error, html) {
		if (error) { callback(error); return; }
		callback(null, extractWebsiteInfo(html, url));
	}, timeoutMs);
}

function mergeResearchText(results) {
	var parts = [];
	for (var i = 0; i < results.length; i++) {
		var result = results[i];
		parts.push('SOURCE ' + (i + 1) + ': ' + result.label + (result.url ? ' (' + result.url + ')' : ''));
		parts.push(String(result.text || '').slice(0, 45000));
		parts.push('');
	}
	return parts.join('\n');
}

function mergeResearchImages(results) {
	var images = [];
	var seen = {};
	for (var i = 0; i < results.length; i++) {
		var list = results[i].images || [];
		for (var j = 0; j < list.length && images.length < 16; j++) {
			var image = list[j];
			if (!image || !image.url || seen[image.url]) continue;
			seen[image.url] = true;
			images.push(image);
		}
	}
	return images;
}

function researchSourceRefsFromAi(rawValue, results) {
	var list = Array.isArray(rawValue) ? rawValue : (rawValue === undefined || rawValue === null || rawValue === '' ? [] : [rawValue]);
	var refs = [];
	var seen = {};
	for (var i = 0; i < list.length; i++) {
		var item = list[i];
		var text = String(item === undefined || item === null ? '' : item).trim();
		if (!text) continue;
		var index = -1;
		var number = parseInt(text, 10);
		if (!isNaN(number) && /^\d+$/.test(text)) {
			index = number - 1;
		} else {
			var wanted = text.toLowerCase();
			for (var exact = 0; exact < results.length; exact++) {
				if (String(results[exact].label || '').trim().toLowerCase() === wanted) { index = exact; break; }
			}
			if (index < 0) {
				for (var partial = 0; partial < results.length; partial++) {
					var partialLabel = String(results[partial].label || '').trim().toLowerCase();
					if (partialLabel && partialLabel.indexOf(wanted) !== -1) { index = partial; break; }
				}
			}
			if (index < 0) {
				var urlMatch = text.match(/https?:\/\/[^\s)]+/i);
				var pathMatch = text.match(/\/[a-z0-9][a-z0-9\-_\/]*/i);
				var wantedPath = urlMatch ? urlMatch[0] : (pathMatch ? pathMatch[0] : '');
				if (wantedPath) {
					var normalizedWantedPath = wantedPath.toLowerCase().replace(/\/+$/, '');
					for (var byPath = 0; byPath < results.length; byPath++) {
						var resultUrl = String(results[byPath].url || '').toLowerCase().replace(/[?#].*$/, '').replace(/\/+$/, '');
						if (resultUrl && resultUrl.indexOf(normalizedWantedPath) !== -1) { index = byPath; break; }
					}
				}
			}
		}
		if (index < 0 || index >= results.length) continue;
		var refKey = index + '|' + (results[index].url || '');
		if (seen[refKey]) continue;
		seen[refKey] = true;
		refs.push({ label: results[index].label || ('Source ' + (index + 1)), url: results[index].url || '' });
	}
	return refs;
}

function researchFieldSourcesFromAi(aiSources, results, productCount) {
	var fieldKeys = ['summary','industry','subIndustries','differentiators','targetCustomers','keywords','locations','foundedYear','employeeCount','certifications','tone'];
	var fieldSources = {};
	var sourceMap = (aiSources && typeof aiSources === 'object' && !Array.isArray(aiSources)) ? aiSources : {};
	for (var i = 0; i < fieldKeys.length; i++) fieldSources[fieldKeys[i]] = researchSourceRefsFromAi(sourceMap[fieldKeys[i]], results);
	/* Store by product index in an object, not [ [refs], [refs] ], because the
	   CMS document store rejects arrays nested directly inside arrays. */
	fieldSources.productsServices = {};
	var productSources = Array.isArray(sourceMap.productsServices) ? sourceMap.productsServices : [];
	for (var p = 0; p < productCount; p++) {
		fieldSources.productsServices[String(p)] = researchSourceRefsFromAi(productSources[p], results);
	}
	return fieldSources;
}

function endResearchRun() {
	researchRunStartedAt = 0;
	researchAiStartedAt = 0;
	researchStreamText = '';
	renderCompanyResearch();
	renderActivityDock();
}

function finishCompanyResearch(results, failures) {
	var mergedText = mergeResearchText(results);
	var readResults = results.filter(function(result) { return !!result.url; });
	var context = buildResearchContext(mergedText, readResults, failures);
	researchAiStartedAt = Date.now();
	researchStreamText = '';
	researchState = { status: 'running', message: 'AI is reading ' + results.length + (results.length === 1 ? ' source' : ' sources') + ' and writing the brief...' };
	renderCompanyResearch();
	renderActivityDock();
	var rawResponse = '';
	requestAiWithStreaming(RESEARCH_PROMPT, context, {
		onToken: function(token) {
			rawResponse += token;
			researchStreamText = readableAiStreamPreview(rawResponse);
		},
		onComplete: function(fullText) {
			rawResponse = fullText || rawResponse;
			var parsed = parseAiJson(rawResponse);
			if (!parsed) {
				researchState = { status: 'error', message: 'The AI answer could not be read. Try again.' };
				endResearchRun();
				if (tool.notify) tool.notify('Research failed: ' + researchState.message, 'error');
				return;
			}
			var research = ensureCompanyResearch();
			research.generatedAt = new Date().toISOString();
			research.sourceUrls = readResults.map(function(result) { return result.url; }).slice(0, 12);
			research.sourceLabels = readResults.map(function(result) { return result.label; }).slice(0, 12);
			research.failedSources = (failures || []).map(function(failure) { return failure.label; }).slice(0, 12);
			research.summary = String(parsed.summary || '').slice(0, 2000);
			research.industry = String(parsed.industry || '').slice(0, 160);
			research.subIndustries = String(parsed.subIndustries || '').slice(0, 400);
			research.differentiators = String(parsed.differentiators || '').slice(0, 1200);
			research.targetCustomers = String(parsed.targetCustomers || '').slice(0, 800);
			research.keywords = String(parsed.keywords || '').slice(0, 500);
			research.locations = String(parsed.locations || '').slice(0, 400);
			research.foundedYear = String(parsed.foundedYear || '').slice(0, 10);
			research.employeeCount = String(parsed.employeeCount || '').slice(0, 20);
			research.certifications = String(parsed.certifications || '').slice(0, 500);
			research.tone = String(parsed.tone || '').slice(0, 120);
			var products = Array.isArray(parsed.productsServices) ? parsed.productsServices : [];
			research.productsServices = [];
			for (var i = 0; i < products.length && research.productsServices.length < 8; i++) {
				var product = products[i];
				if (!product) continue;
				var productName = String(typeof product === 'string' ? product : (product.name || '')).trim();
				if (!productName) continue;
				research.productsServices.push({
					name: productName.slice(0, 120),
					description: String(typeof product === 'string' ? '' : (product.description || '')).slice(0, 300)
				});
			}
			research.fieldSources = researchFieldSourcesFromAi(parsed.fieldSources, results, research.productsServices.length);
			normalizeResearchProductSources(research);
			var images = mergeResearchImages(results);
			var dismissedUrls = {};
			for (var dismissedIndex = 0; dismissedIndex < (research.dismissedImages || []).length; dismissedIndex++) dismissedUrls[research.dismissedImages[dismissedIndex]] = true;
			var keptImages = images.filter(function(image) { return !dismissedUrls[String(image.url || '')]; });
			research.images = keptImages.slice(0, 12);
			saveDB();
			researchState = { status: 'idle', message: '' };
			endResearchRun();
			buildNav();
			syncSectionVisibility();
			renderResearchDataSection();
			renderBrandCopyPanel();
			renderBrandAssets();
			var imageText = research.images.length ? ' and ' + research.images.length + ' images' : '';
			var failureText = failures && failures.length ? ' ' + failures.length + (failures.length === 1 ? ' link was' : ' links were') + ' not readable.' : '';
			if (tool.notify) tool.notify('Company brief ready from ' + readResults.length + (readResults.length === 1 ? ' source' : ' sources') + imageText + '.' + failureText, 'success');
		},
		onError: function(aiError) {
			researchState = { status: 'error', message: aiError ? String(aiError) : 'The AI request failed.' };
			endResearchRun();
			if (tool.notify) tool.notify('Research failed: ' + researchState.message, 'error');
		}
	});
}


function buildResearchContext(mergedText, readResults, failures) {
	var lines = [];
	lines.push('Company name: ' + (DB.basicInfo.legalName || DB.basicInfo.tradeName || '(not set)'));
	lines.push('Trade name: ' + (DB.basicInfo.tradeName || '(not set)'));
	lines.push('Company type: ' + (companyTypeLabel(DB.basicInfo.companyType) || '(not set)'));
	lines.push('Primary industry: ' + (industryLabel(DB.industryOps.primaryIndustry) || '(not set)'));
	var sources = savedWebSources();
	var sourceList = [];
	for (var i = 0; i < sources.length; i++) sourceList.push(sources[i].label + ' ' + sources[i].url);
	lines.push('Saved links: ' + (sourceList.length ? sourceList.join('; ') : '(none)'));
	var readList = [];
	for (var r = 0; r < (readResults || []).length; r++) {
		var result = readResults[r];
		readList.push(result.label + (result.url ? ' (' + result.url + ')' : ''));
	}
	lines.push('Sources read: ' + (readList.length ? readList.join('; ') : '(none)'));
	if (failures && failures.length) {
		var failedLabels = failures.map(function(failure) { return failure.label; });
		lines.push('Sources not readable: ' + failedLabels.join('; '));
	}
	lines.push('');
	lines.push('MERGED SOURCE TEXT:');
	lines.push(String(mergedText || '').slice(0, 120000));
	return lines.join('\n');
}

function fetchWebsiteHtml(url, callback, timeoutMs) {
	if (typeof tool.requestFileBinary !== 'function') {
		callback('Website reading is not enabled for this field (allowFileFetch). Paste the text in Extra source text instead.');
		return;
	}
	if (!/^https?:\/\//i.test(url)) {
		callback('The link must start with http:// or https://. Fix it in the link card.');
		return;
	}
	tool.requestFileBinary({ url: url, maxBytes: 3000000, timeoutMs: timeoutMs || RESEARCH_OTHER_TIMEOUT_MS }, function(errorCode, result) {
		if (errorCode) {
			callback(describeFetchError(errorCode, result));
			return;
		}
		var decoded = '';
		try {
			decoded = new TextDecoder('utf-8').decode(new Uint8Array(result.bytes));
		} catch (decodeError) {
			decoded = '';
		}
		if (!decoded) {
			callback('The page did not return readable text. Paste the text in Extra source text instead.');
			return;
		}
		callback(null, decoded);
	});
}

function describeFetchError(errorCode, result) {
	var messages = {
		not_configured: 'Website reading is not enabled for this field (allowFileFetch).',
		blocked_host: 'This host is not in the allowed hosts list for file reading.',
		invalid_url: 'The link looks invalid.',
		too_large: 'The page is too large to read.',
		http_error: 'The page answered with an error.',
		timeout: 'The page took too long to answer.',
		network: 'The page could not be read (it may block automated reading).',
		cancelled: 'Reading the page was cancelled.'
	};
	var detail = result && result.detail ? ' ' + result.detail : '';
	return (messages[errorCode] || ('The page could not be read (' + errorCode + ').')) + detail;
}

function isSameSiteUrl(url, baseUrl) {
	try {
		var target = new URL(url);
		var base = new URL(baseUrl);
		return target.hostname.replace(/^www\./, '') === base.hostname.replace(/^www\./, '');
	} catch (error) {
		return false;
	}
}

function pageCandidateKey(url) {
	try {
		var parsed = new URL(url);
		return parsed.origin + parsed.pathname.replace(/\/+$/, '');
	} catch (error) {
		return '';
	}
}

function pagePriority(text) {
	var haystack = String(text || '').toLowerCase();
	if (/login|signin|sign-in|signup|sign-up|register|new-company-account|logout|cart|checkout|password/.test(haystack)) return 6;
	if (/about|who-we-are|our-story|company|team|mission/.test(haystack)) return 1;
	if (/contact|get-in-touch|reach-us|support/.test(haystack)) return 2;
	if (/service|solution|product|feature|application|platform|capabilit|what-we-do|offer|pricing|app-store/.test(haystack)) return 3;
	if (/reference|customer|client|portfolio|project|case-stud|industr|testimonial|review/.test(haystack)) return 4;
	return 5;
}

function cleanPageLabel(label, path) {
	var text = String(label || '').replace(/\s+/g, ' ').trim();
	if (text.length >= 2 && text.length <= 60 && !/^https?:/i.test(text)) return text;
	var pathText = String(path || '').replace(/\/+$/, '');
	return 'Website page ' + (pathText || '/');
}

function addPageCandidate(list, baseUrl, url, label, forcedPriority) {
	var text = String(url || '').trim();
	if (!text) return;
	var parsed;
	try { parsed = new URL(text, baseUrl); } catch (error) { return; }
	if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
	if (!isSameSiteUrl(parsed.href, baseUrl)) return;
	parsed.hash = '';
	var key = pageCandidateKey(parsed.href);
	if (!key || key === pageCandidateKey(baseUrl)) return;
	if (/\.(png|jpe?g|svg|webp|gif|pdf|zip|css|js|ico|xml|txt|json|mp4|webm)$/i.test(parsed.pathname)) return;
	var priority = forcedPriority || pagePriority(parsed.pathname + ' ' + (label || ''));
	if (priority >= 6) return;
	for (var i = 0; i < list.length; i++) {
		if (list[i].key === key) return;
	}
	list.push({
		key: key,
		url: key,
		label: cleanPageLabel(label, parsed.pathname),
		priority: priority,
		guessed: !!forcedPriority
	});
}

function collectPageCandidates(doc, baseUrl) {
	var candidates = [];
	var anchors = doc.querySelectorAll('a[href]');
	for (var i = 0; i < anchors.length && candidates.length < 40; i++) {
		var href = anchors[i].getAttribute('href');
		if (!href || href.charAt(0) === '#') continue;
		if (/^(mailto:|tel:|javascript:)/i.test(href)) continue;
		addPageCandidate(candidates, baseUrl, href, String(anchors[i].textContent || '').replace(/\s+/g, ' ').trim(), 0);
	}
	return candidates;
}

function appendGuessedCandidates(plan, baseUrl, paths, label, priority) {
	var origin;
	try { origin = new URL(baseUrl).origin; } catch (error) { return; }
	for (var i = 0; i < paths.length; i++) addPageCandidate(plan, baseUrl, origin + paths[i], label, priority);
}

function buildResearchCrawlPlan(primaryUrl, extracted, sitemapLinks) {
	var plan = [];
	var discovered = extracted.pageCandidates || [];
	for (var d = 0; d < discovered.length; d++) addPageCandidate(plan, primaryUrl, discovered[d].url, discovered[d].label, discovered[d].priority);
	var saved = savedWebSources();
	for (var s = 0; s < saved.length; s++) addPageCandidate(plan, primaryUrl, saved[s].url, saved[s].label, 0);
	for (var m = 0; m < (sitemapLinks || []).length; m++) addPageCandidate(plan, primaryUrl, sitemapLinks[m], '', 0);
	plan.sort(function(a, b) { return a.priority - b.priority; });
	var hasAbout = false;
	var hasContact = false;
	var hasServices = false;
	for (var p = 0; p < plan.length; p++) {
		if (plan[p].priority === 1) hasAbout = true;
		else if (plan[p].priority === 2) hasContact = true;
		else if (plan[p].priority === 3) hasServices = true;
	}
	if (!hasAbout) appendGuessedCandidates(plan, primaryUrl, ['/about-us', '/about', '/company', '/who-we-are'], 'About page', 1);
	if (!hasContact) appendGuessedCandidates(plan, primaryUrl, ['/contact-us', '/contact', '/get-in-touch'], 'Contact page', 2);
	if (!hasServices) appendGuessedCandidates(plan, primaryUrl, ['/services', '/solutions', '/products', '/features', '/applications'], 'Services page', 3);
	plan.sort(function(a, b) { return a.priority - b.priority; });
	return plan;
}

function isUnusablePage(extracted) {
	if (!extracted) return true;
	var text = String(extracted.text || '').replace(/\s+/g, ' ').trim();
	if (!text) return true;
	if (/page not found|404 not found|nothing was found|this page could not be found/i.test(text.slice(0, 2000))) return true;
	return text.length < RESEARCH_MIN_PAGE_TEXT_LENGTH;
}

function pageTextFingerprint(page) {
	return String(page && page.text || '').replace(/\s+/g, ' ').slice(0, 500).toLowerCase();
}

function isDuplicatePage(extracted, results) {
	var fingerprint = pageTextFingerprint(extracted);
	if (!fingerprint) return false;
	for (var i = 0; i < results.length; i++) {
		if (pageTextFingerprint(results[i]) === fingerprint) return true;
	}
	return false;
}

function fetchSitemapCandidates(baseUrl, callback) {
	var origin;
	try { origin = new URL(baseUrl).origin; } catch (error) { callback([]); return; }
	var sitemapUrls = [origin + '/sitemap.xml', origin + '/sitemap_index.xml'];
	var index = 0;
	function finish(links) { callback(links || []); }
	function tryNextSitemap() {
		if (index >= sitemapUrls.length) { finish([]); return; }
		var sitemapUrl = sitemapUrls[index++];
		fetchWebsiteHtml(sitemapUrl, function(error, text) {
			if (error) { tryNextSitemap(); return; }
			var links = parseSitemapLinks(text, sitemapUrl);
			var childSitemaps = links.filter(function(link) { return /\.xml(\?|$)/i.test(link); });
			if (!childSitemaps.length) { finish(links); return; }
			fetchWebsiteHtml(childSitemaps[0], function(childError, childText) {
				if (childError) { finish([]); return; }
				var childLinks = parseSitemapLinks(childText, childSitemaps[0]);
				finish(childLinks.filter(function(link) { return !/\.xml(\?|$)/i.test(link); }));
			}, RESEARCH_SITEMAP_TIMEOUT_MS);
		}, RESEARCH_SITEMAP_TIMEOUT_MS);
	}
	tryNextSitemap();
}

function parseSitemapLinks(text, sitemapUrl) {
	var links = [];
	try {
		var xml = new DOMParser().parseFromString(String(text || ''), 'text/xml');
		var locations = xml.querySelectorAll('loc');
		for (var i = 0; i < locations.length && links.length < 80; i++) {
			var value = String(locations[i].textContent || '').trim();
			if (!value) continue;
			try { value = new URL(value, sitemapUrl).href; } catch (error) { continue; }
			links.push(value);
		}
	} catch (error) { /* an invalid sitemap is simply ignored */ }
	return links;
}

function decodeHtmlEntities(text) {
	return String(text || '')
		.replace(/&nbsp;/gi, ' ')
		.replace(/&amp;/gi, '&')
		.replace(/&lt;/gi, '<')
		.replace(/&gt;/gi, '>')
		.replace(/&quot;/gi, '"')
		.replace(/&#39;/g, "'");
}

function looksLikeHumanText(text) {
	var value = String(text || '').trim();
	if (value.length < 40 || value.length > 4000) return false;
	if (/^https?:\/\//i.test(value) || /^data:/i.test(value)) return false;
	if (/[{}\[\];]/.test(value) && value.indexOf(' ') === -1) return false;
	if (value.split(/\s+/).length < 6) return false;
	return /[a-zA-Z]/.test(value);
}

function uniqueEmbeddedLinks(list) {
	var seen = {};
	var out = [];
	for (var i = 0; i < (list || []).length; i++) {
		var link = list[i];
		var url = String(link && link.url || '');
		if (!url || seen[url]) continue;
		seen[url] = true;
		out.push({ url: url, label: String(link.label || '') });
	}
	return out;
}

function uniqueStrings(list) {
	var seen = {};
	var out = [];
	for (var i = 0; i < (list || []).length; i++) {
		var value = String(list[i] || '');
		if (!value || seen[value]) continue;
		seen[value] = true;
		out.push(value);
	}
	return out;
}

function collectEmbeddedString(value, baseUrl, textParts, links, images, seenText) {
	var text = String(value || '');
	if (!text) return;
	var looksLikeHtml = text.indexOf('<') !== -1 && text.indexOf('>') !== -1;
	if (!looksLikeHtml) {
		if (looksLikeHumanText(text) && !seenText[text]) {
			seenText[text] = true;
			textParts.push(String(text).replace(/\s+/g, ' ').trim());
		}
		return;
	}
	var cleaned = text
		.replace(/<style[\s\S]*?<\/style>/gi, ' ')
		.replace(/<script[\s\S]*?<\/script>/gi, ' ')
		.replace(/<!--[\s\S]*?-->/g, ' ');
	var chunkDoc = null;
	try { chunkDoc = new DOMParser().parseFromString(cleaned, 'text/html'); } catch (error) { chunkDoc = null; }
	var plain = '';
	if (chunkDoc && chunkDoc.body) {
		var anchors = chunkDoc.querySelectorAll('a[href]');
		for (var a = 0; a < anchors.length; a++) {
			var href = String(anchors[a].getAttribute('href') || '').trim();
			if (!href || /^(mailto:|tel:|javascript:|#)/i.test(href)) continue;
			var absoluteHref = resolveUrl(href, baseUrl);
			if (!absoluteHref) continue;
			links.push({ url: absoluteHref, label: String(anchors[a].textContent || '').replace(/\s+/g, ' ').trim() });
		}
		var imageNodes = chunkDoc.querySelectorAll('img[src]');
		for (var im = 0; im < imageNodes.length && images.length < 10; im++) {
			var imageUrl = resolveUrl(imageNodes[im].getAttribute('src'), baseUrl);
			if (!imageUrl || /\.svg(\?|$)/i.test(imageUrl)) continue;
			images.push({ url: imageUrl, kind: 'Other', name: String(imageNodes[im].getAttribute('alt') || '').slice(0, 120) || 'Website image' });
		}
		plain = String(chunkDoc.body.textContent || '').replace(/\s+/g, ' ').trim();
	} else {
		plain = decodeHtmlEntities(cleaned.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
	}
	if (plain.length >= 40 && !seenText[plain]) {
		seenText[plain] = true;
		textParts.push(plain);
	}
}

function walkEmbeddedValue(value, baseUrl, textParts, links, images, seenText) {
	if (typeof value === 'string') {
		collectEmbeddedString(value, baseUrl, textParts, links, images, seenText);
		return;
	}
	if (Array.isArray(value)) {
		for (var i = 0; i < value.length; i++) walkEmbeddedValue(value[i], baseUrl, textParts, links, images, seenText);
		return;
	}
	if (value && typeof value === 'object') {
		var keys = Object.keys(value);
		for (var k = 0; k < keys.length; k++) walkEmbeddedValue(value[keys[k]], baseUrl, textParts, links, images, seenText);
	}
}

function extractEmbeddedAppData(doc, baseUrl) {
	var textParts = [];
	var links = [];
	var images = [];
	var seenText = {};
	var scripts = doc.querySelectorAll('script#__NEXT_DATA__, script#__NUXT_DATA__, script[type="application/json"]');
	for (var i = 0; i < scripts.length; i++) {
		var script = scripts[i];
		if (String(script.getAttribute('type') || '').toLowerCase() === 'application/ld+json') continue;
		var raw = String(script.textContent || '').trim();
		if (!raw || raw.length > 2000000) continue;
		var parsed = null;
		try { parsed = JSON.parse(raw); } catch (error) { continue; }
		walkEmbeddedValue(parsed, baseUrl, textParts, links, images, seenText);
	}
	return {
		text: textParts.join('\n').slice(0, 150000),
		links: uniqueEmbeddedLinks(links).slice(0, 40),
		images: uniqueImages(images).slice(0, 10)
	};
}

function uniqueImages(images) {
	var seen = {};
	var out = [];
	for (var i = 0; i < (images || []).length; i++) {
		var image = images[i];
		if (!image || !image.url || seen[image.url]) continue;
		seen[image.url] = true;
		out.push(image);
	}
	return out;
}

function mergeWebsiteImages(pageImages, embeddedImages) {
	return uniqueImages((pageImages || []).concat(embeddedImages || []));
}

function extractStructuredFacts(doc) {
	var facts = [];
	var nodes = doc.querySelectorAll('script[type="application/ld+json"]');
	for (var i = 0; i < nodes.length && facts.length < 14; i++) {
		var raw = String(nodes[i].textContent || '').trim();
		if (!raw) continue;
		var parsed = null;
		try { parsed = JSON.parse(raw); } catch (error) { continue; }
		var objects = [];
		if (Array.isArray(parsed)) objects = parsed;
		else if (parsed && Array.isArray(parsed['@graph'])) objects = parsed['@graph'];
		else if (parsed) objects = [parsed];
		for (var j = 0; j < objects.length && facts.length < 14; j++) {
			var node = objects[j];
			if (!node || typeof node !== 'object') continue;
			var typeText = JSON.stringify(node['@type'] || '');
			if (typeText.indexOf('Organization') === -1 && typeText.indexOf('LocalBusiness') === -1 && typeText.indexOf('Corporation') === -1) continue;
			if (node.name) facts.push('NAME: ' + node.name);
			if (node.description) facts.push('DESCRIPTION: ' + node.description);
			if (node.foundingDate) facts.push('FOUNDED: ' + node.foundingDate);
			if (node.numberOfEmployees) facts.push('EMPLOYEES: ' + (node.numberOfEmployees.value || node.numberOfEmployees));
			if (node.email) facts.push('EMAIL: ' + node.email);
			if (node.telephone) facts.push('PHONE: ' + node.telephone);
			if (node.address) {
				var addressLine = [node.address.streetAddress, node.address.addressLocality, node.address.addressRegion, node.address.addressCountry].filter(Boolean).join(', ');
				if (addressLine) facts.push('ADDRESS: ' + addressLine);
			}
			if (node.sameAs) facts.push('SOCIAL: ' + (Array.isArray(node.sameAs) ? node.sameAs.join(', ') : node.sameAs));
			if (node.knowsAbout) facts.push('KNOWS ABOUT: ' + (Array.isArray(node.knowsAbout) ? node.knowsAbout.join(', ') : node.knowsAbout));
		}
	}
	return facts;
}

function extractWebsiteInfo(html, url) {
	var doc;
	try {
		doc = new DOMParser().parseFromString(html, 'text/html');
	} catch (parseError) {
		return { title: '', text: String(html || '').slice(0, 60000), images: [], structured: [], pageCandidates: [], thin: false };
	}
	// Structured data, embedded app data and page links are read before scripts are stripped.
	var structured = extractStructuredFacts(doc);
	var embedded = extractEmbeddedAppData(doc, url);
	var pageCandidates = collectPageCandidates(doc, url);
	for (var e = 0; e < embedded.links.length; e++) addPageCandidate(pageCandidates, url, embedded.links[e].url, embedded.links[e].label, 0);

	var blocked = doc.querySelectorAll('script, style, svg, iframe, template');
	for (var b = blocked.length - 1; b >= 0; b--) {
		if (blocked[b].parentNode) blocked[b].parentNode.removeChild(blocked[b]);
	}
	var title = String(doc.title || '').trim();
	var description = '';
	var metaDescription = doc.querySelector('meta[name="description"], meta[property="og:description"]');
	if (metaDescription) description = String(metaDescription.getAttribute('content') || '').trim();
	var keywords = '';
	var metaKeywords = doc.querySelector('meta[name="keywords"]');
	if (metaKeywords) keywords = String(metaKeywords.getAttribute('content') || '').trim();
	var headings = [];
	var headingNodes = doc.querySelectorAll('h1, h2');
	for (var h = 0; h < headingNodes.length && headings.length < 16; h++) {
		var headingText = String(headingNodes[h].textContent || '').replace(/\s+/g, ' ').trim();
		if (headingText) headings.push(headingText);
	}
	var bodyText = '';
	if (doc.body) bodyText = String(doc.body.textContent || '').replace(/\s+/g, ' ').trim();
	var embeddedText = String(embedded.text || '');
	var parts = [];
	if (title) parts.push('TITLE: ' + title);
	if (description) parts.push('DESCRIPTION: ' + description);
	if (keywords) parts.push('KEYWORDS: ' + keywords);
	if (headings.length) parts.push('HEADINGS: ' + headings.join(' | '));
	if (structured.length) parts.push('STRUCTURED DATA:\n' + structured.join('\n'));
	if (bodyText) parts.push('VISIBLE TEXT: ' + bodyText.slice(0, 90000));
	if (embeddedText) parts.push('EMBEDDED PAGE DATA:\n' + embeddedText);
	return {
		title: title,
		description: description,
		text: parts.join('\n'),
		images: mergeWebsiteImages(collectWebsiteImages(doc, url), embedded.images),
		structured: structured,
		thin: (bodyText.length + embeddedText.length) < RESEARCH_THIN_TEXT_LENGTH,
		pageCandidates: pageCandidates
	};
}

function collectWebsiteImages(doc, baseUrl) {
	var found = [];
	var seen = new Set();
	function pushImage(source, kind, name) {
		var absolute = resolveUrl(source, baseUrl);
		if (!absolute || seen.has(absolute)) return;
		seen.add(absolute);
		found.push({ url: absolute, kind: kind, name: String(name || '').slice(0, 120) || 'Website image' });
	}
	var openGraph = doc.querySelector('meta[property="og:image"], meta[property="og:image:secure_url"], meta[name="og:image"]');
	if (openGraph) pushImage(openGraph.getAttribute('content'), 'Hero / banner', 'Social share image');
	var twitterImage = doc.querySelector('meta[name="twitter:image"], meta[property="twitter:image"]');
	if (twitterImage) pushImage(twitterImage.getAttribute('content'), 'Hero / banner', 'Social share image');
	var icons = doc.querySelectorAll('link[rel="apple-touch-icon"], link[rel="icon"], link[rel="shortcut icon"]');
	for (var i = 0; i < icons.length; i++) {
		pushImage(icons[i].getAttribute('href'), 'Icon / favicon', 'Website icon');
	}
	var images = doc.querySelectorAll('img');
	var otherCount = 0;
	for (var j = 0; j < images.length && found.length < 12; j++) {
		var source = images[j].getAttribute('src') || images[j].getAttribute('data-src') || '';
		if (!source) continue;
		var alt = String(images[j].getAttribute('alt') || '').trim();
		var className = String(images[j].getAttribute('class') || '');
		var haystack = (source + ' ' + alt + ' ' + className).toLowerCase();
		if (/logo|brand|wordmark/.test(haystack)) {
			pushImage(source, 'Company logo', alt || 'Logo');
		} else if (otherCount < 4) {
			pushImage(source, 'Other', alt || 'Website image');
			otherCount++;
		}
	}
	return found.slice(0, 12);
}

function resolveUrl(source, baseUrl) {
	var text = String(source || '').trim();
	if (!text || text.indexOf('data:') === 0) return '';
	try {
		return new URL(text, baseUrl).href;
	} catch (error) {
		return '';
	}
}

function parseAiJson(text) {
	var raw = String(text || '').trim();
	if (!raw) return null;
	raw = raw.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();
	var start = raw.indexOf('{');
	var end = raw.lastIndexOf('}');
	if (start === -1 || end <= start) return null;
	try {
		return JSON.parse(raw.slice(start, end + 1));
	} catch (error) {
		return null;
	}
}

/* ── Apply research to the profile ── */
function researchTextProposals(research) {
	var proposals = [];
	function add(key, label, current, proposed, sectionId, targetLabel, sources) {
		if (!String(proposed || '').trim()) return;
		proposals.push({ key: key, label: label, current: current || '', proposed: proposed, sectionId: sectionId, targetLabel: targetLabel, sources: uniqueResearchSourceRefs(sources || []) });
	}
	add('summary', 'Company summary', DB.mission.about, research.summary, 'mission', 'About the company', researchSourceRefs(research, 'summary'));
	add('foundedYear', 'Year established', DB.basicInfo.yearEstablished, research.foundedYear, 'basic', 'Year established', researchSourceRefs(research, 'foundedYear'));
	add('employeeCount', 'Number of employees', DB.basicInfo.numEmployees, research.employeeCount, 'basic', 'Number of employees', researchSourceRefs(research, 'employeeCount'));
	add('subIndustries', 'Sub-industries', DB.industryOps.subIndustries, research.subIndustries, 'industry', 'Sub-industries', researchSourceRefs(research, 'subIndustries'));
	add('differentiators', 'Differentiators', DB.industryOps.specializations, research.differentiators, 'industry', 'Specializations', researchSourceRefs(research, 'differentiators'));
	add('keywords', 'Search keywords', DB.industryOps.otherKeywords, research.keywords, 'industry', 'Search keywords', researchSourceRefs(research, 'keywords'));
	var coverageLines = [];
	var coverageSources = [];
	if (research.locations) {
		coverageLines.push('Locations: ' + research.locations);
		coverageSources = coverageSources.concat(researchSourceRefs(research, 'locations'));
	}
	if (research.targetCustomers) {
		coverageLines.push('Target customers: ' + research.targetCustomers);
		coverageSources = coverageSources.concat(researchSourceRefs(research, 'targetCustomers'));
	}
	add('coverage', 'Coverage notes', DB.geographicCoverage.notes, coverageLines.join('\n'), 'geographic', 'Coverage notes', coverageSources);
	return proposals;
}

function researchSourceChipsHtml(sources) {
	if (!sources || !sources.length) return '<span class="cp-tag cp-tag-warning">Source not recorded</span>';
	return recordChipsHtml(sources.map(function(ref) { return { label: ref.label, tone: 'muted' }; }));
}

function researchProposalRowHtml(proposal) {
	var checked = String(proposal.current || '').trim() ? '' : ' checked';
	return '<div class="cp-apply-row">' +
		'<label class="cp-checkbox-label"><input type="checkbox" data-research-apply="' + proposal.key + '"' + checked + '> ' + esc(proposal.label) + '</label>' +
		'<div class="cp-apply-target">' + researchSectionBadgeHtml(proposal.sectionId) + '<span class="cp-hint">' + esc(proposal.targetLabel) + '</span></div>' +
		'<div class="cp-apply-values">' +
			(proposal.current ? '<span class="cp-apply-current">Current: ' + esc(proposal.current) + '</span>' : '<span class="cp-apply-current">Current: empty</span>') +
			'<span class="cp-apply-new">Suggested: ' + esc(proposal.proposed) + '</span>' +
		'</div>' +
		'<div class="cp-apply-sources">' + researchSourceChipsHtml(proposal.sources) + '</div>' +
	'</div>';
}

function researchRecordRowHtml(inputAttributes, name, detail, exists, sources, sectionId) {
	return '<label class="cp-checkbox-label cp-apply-capability"><input type="checkbox" ' + inputAttributes + (exists ? ' disabled' : ' checked') + '> ' +
		esc(name) + (exists ? ' <span class="cp-hint">already added</span>' : (detail ? ' <span class="cp-hint">' + esc(detail) + '</span>' : '')) +
	'</label>' +
	'<div class="cp-apply-sources">' + researchSectionBadgeHtml(sectionId) + researchSourceChipsHtml(sources) + '</div>';
}

function capabilityExists(name) {
	var wanted = String(name || '').trim().toLowerCase();
	if (!wanted) return true;
	var list = DB.industryOps.capabilities || [];
	for (var i = 0; i < list.length; i++) {
		if (String(list[i].name || '').trim().toLowerCase() === wanted) return true;
	}
	return false;
}

function certificateExists(name) {
	var wanted = String(name || '').trim().toLowerCase();
	if (!wanted) return true;
	var list = (DB.documents && DB.documents.certificates) || [];
	for (var i = 0; i < list.length; i++) {
		if (String(list[i].name || '').trim().toLowerCase() === wanted) return true;
	}
	return false;
}

function openResearchApplyModal() {
	var research = ensureCompanyResearch();
	if (!research.summary) return;
	var proposals = researchTextProposals(research);
	var capabilities = research.productsServices || [];
	var certificates = parseCsv(research.certifications);
	var body = '';
	if (!proposals.length && !capabilities.length && !certificates.length) {
		body = '<p class="cp-modal-hint">The brief has no values that can be written to the profile yet. Add more website text and research again.</p>';
	} else {
		body += '<p class="cp-modal-hint">Choose what to write into the profile. Values marked <strong>Not in your setup</strong> are saved to their section but stay hidden until you activate that section - nothing is lost. Nothing is written until you press Apply selected.</p>';
		if (proposals.length) {
			body += '<div class="cp-apply-group"><span class="cp-label">Profile fields</span>';
			for (var i = 0; i < proposals.length; i++) body += researchProposalRowHtml(proposals[i]);
			body += '</div>';
		}
		if (capabilities.length) {
			body += '<div class="cp-apply-group"><span class="cp-label">Capabilities to add</span>';
			for (var p = 0; p < capabilities.length; p++) {
				var product = capabilities[p];
				var productRefs = researchProductSourceRefs(research, p);
				body += researchRecordRowHtml('data-research-capability="' + p + '"', product.name, product.description, capabilityExists(product.name), productRefs, 'industry');
			}
			body += '</div>';
		}
		if (certificates.length) {
			body += '<div class="cp-apply-group"><span class="cp-label">Certificates to add</span>';
			var certificateRefs = researchSourceRefs(research, 'certifications');
			for (var c = 0; c < certificates.length; c++) {
				body += researchRecordRowHtml('data-research-certificate="' + esc(certificates[c]) + '"', certificates[c], 'Added as an industry certification. Set dates and files later.', certificateExists(certificates[c]), certificateRefs, 'documents');
			}
			body += '</div>';
		}
	}
	el('cp-modal-title').textContent = 'Apply company research';
	el('cp-modal-body').innerHTML = body;
	el('cp-modal-save').textContent = 'Apply selected';
	modalCb = function() {
		applySelectedResearch();
		return true;
	};
	el('cp-modal-overlay').classList.add('open');
}

function applySelectedResearch() {
	var research = ensureCompanyResearch();
	var body = el('cp-modal-body');
	var applied = 0;
	body.querySelectorAll('[data-research-apply]').forEach(function(box) {
		if (!box.checked) return;
		var key = box.getAttribute('data-research-apply');
		if (key === 'summary') {
			if (String(research.summary || '').trim()) { DB.mission.about = research.summary; applied++; }
		} else if (key === 'foundedYear') {
			if (String(research.foundedYear || '').trim()) { DB.basicInfo.yearEstablished = research.foundedYear; applied++; }
		} else if (key === 'employeeCount') {
			if (String(research.employeeCount || '').trim()) { DB.basicInfo.numEmployees = research.employeeCount; applied++; }
		} else if (key === 'subIndustries') {
			if (String(research.subIndustries || '').trim()) { DB.industryOps.subIndustries = research.subIndustries; applied++; }
		} else if (key === 'differentiators') {
			if (String(research.differentiators || '').trim()) { DB.industryOps.specializations = research.differentiators; applied++; }
		} else if (key === 'keywords') {
			if (String(research.keywords || '').trim()) { DB.industryOps.otherKeywords = research.keywords; applied++; }
		} else if (key === 'coverage') {
			var coverageLines = [];
			if (String(research.locations || '').trim()) coverageLines.push('Locations: ' + research.locations);
			if (String(research.targetCustomers || '').trim()) coverageLines.push('Target customers: ' + research.targetCustomers);
			if (coverageLines.length) { DB.geographicCoverage.notes = coverageLines.join('\n'); applied++; }
		}
	});
	var addedCapabilities = 0;
	body.querySelectorAll('[data-research-capability]').forEach(function(box) {
		if (!box.checked || box.disabled) return;
		var index = parseInt(box.getAttribute('data-research-capability'), 10);
		var product = research.productsServices[index];
		if (!product || capabilityExists(product.name)) return;
		DB.industryOps.capabilities = DB.industryOps.capabilities || [];
		DB.industryOps.capabilities.push({
			name: product.name,
			description: product.description || '',
			serviceCategories: '',
			expertiseLevel: '',
			certified: '',
			relatedStandards: '',
			supportingDocs: ''
		});
		addedCapabilities++;
	});
	var addedCertificates = 0;
	body.querySelectorAll('[data-research-certificate]').forEach(function(box) {
		if (!box.checked || box.disabled) return;
		var certificateName = box.getAttribute('data-research-certificate');
		if (!certificateName || certificateExists(certificateName)) return;
		DB.documents.certificates = DB.documents.certificates || [];
		DB.documents.certificates.push({
			name: certificateName,
			type: 'Industry Certification',
			effectiveDate: '',
			expiryDate: '',
			file: '',
			isValid: null,
			description: 'Added from company research.'
		});
		addedCertificates++;
	});
	saveDB();
	renderBasicInfo();
	renderMission();
	renderIndustry();
	renderGeographic();
	renderDocuments();
	renderProfileSetup();
	buildNav();
	updateCompletion();
	var parts = [];
	if (applied) parts.push(applied + (applied === 1 ? ' field' : ' fields'));
	if (addedCapabilities) parts.push(addedCapabilities + (addedCapabilities === 1 ? ' capability' : ' capabilities'));
	if (addedCertificates) parts.push(addedCertificates + (addedCertificates === 1 ? ' certificate' : ' certificates'));
	if (tool.notify) tool.notify(parts.length ? 'Applied ' + parts.join(', ') + '.' : 'Nothing selected.', parts.length ? 'success' : 'info');
}

/* ── Brand texts written by AI ── */
function renderBrandCopyPanel() {
	var panel = el('cp-brand-ai');
	if (!panel) return;
	var research = ensureCompanyResearch();
	var running = brandCopyState.status === 'running';
	var hasResearch = !!research.summary;
	var message = running
		? (brandCopyState.message || 'Writing...')
		: (hasResearch ? 'Uses the company research, your identity and the saved statements.' : 'Run Company research in Weblinks first - the AI writes from facts, not guesses.');
	var html = '<article class="cp-card cp-card-wide cp-ai-card' + (running ? ' is-busy' : '') + '">' +
		'<header class="cp-card-head">' +
			'<span class="cp-card-avatar">' + iconSvg('spark') + '</span>' +
			'<div class="cp-card-titles">' +
				'<h4 class="cp-card-title">Write with AI</h4>' +
				'<p class="cp-card-sub">' + esc(message) + '</p>' +
			'</div>' +
			'<button type="button" class="cp-btn cp-btn-sm cp-btn-primary" data-copy-action="generate"' + (running || !hasResearch ? ' disabled' : '') + '>Generate brand texts</button>' +
		'</header>' +
		(running ? brandCopyInlineActivityHtml() : '') +
		(brandCopyState.status === 'error' && brandCopyState.message ? '<p class="cp-research-error">' + esc(brandCopyState.message) + '</p>' : '') +
		(hasResearch ? '' : '<p class="cp-card-note">Open <button type="button" class="cp-linkbtn" data-goto-section="weblinks">Weblinks &amp; Social</button> and press Research the company to build the brief.</p>') +
	'</article>';
	panel.innerHTML = html;
	renderActivityDock();
}

var BRAND_COPY_LABELS = {
	mission: 'Mission statement',
	vision: 'Vision statement',
	values: 'Core values',
	targets: 'Goals & targets',
	about: 'About the company'
};

function openBrandCopyPromptModal(blockKey) {
	if (!aiRequestAvailable()) {
		if (tool.notify) tool.notify('AI is not enabled for this field (allowAi).', 'warning');
		return;
	}
	if (!ensureCompanyResearch().summary) {
		if (tool.notify) tool.notify('Run Company research in Weblinks first.', 'warning');
		return;
	}
	var blockLabel = blockKey ? (BRAND_COPY_LABELS[blockKey] || 'Brand text') : '';
	var body = '<p class="cp-modal-hint">' + (blockKey
		? 'The AI writes the ' + esc(blockLabel.toLowerCase()) + ' from the saved research, identity and current statements.'
		: 'The AI writes mission, vision, values, goals and about from the saved research, identity and current statements.') +
		' Add an instruction if you want the text written or corrected a certain way.</p>' +
		'<div class="cp-field">' +
			'<label class="cp-label" for="cp-copy-prompt">Your instruction <span class="cp-hint">(optional)</span></label>' +
			'<textarea class="cp-input cp-textarea" id="cp-copy-prompt" rows="4" placeholder="e.g. Keep it under three sentences, emphasize safety and local hiring, fix the tone to be less salesy">' + esc(brandCopyPromptDraft) + '</textarea>' +
			'<span class="cp-field-help">The instruction is added to the AI request. Nothing is saved until you review and apply the result.</span>' +
		'</div>';
	el('cp-modal-title').textContent = blockKey ? 'Generate ' + blockLabel.toLowerCase() : 'Generate brand texts';
	el('cp-modal-body').innerHTML = body;
	el('cp-modal-save').textContent = 'Generate';
	modalCb = function() {
		var promptField = el('cp-copy-prompt');
		brandCopyPromptDraft = promptField ? promptField.value.trim() : '';
		generateBrandCopy(blockKey);
		return true;
	};
	el('cp-modal-overlay').classList.add('open');
	var promptInput = el('cp-copy-prompt');
	if (promptInput) promptInput.focus();
}

function generateBrandCopy(blockKey) {
	if (brandCopyState.status === 'running') return;
	if (!aiRequestAvailable()) {
		if (tool.notify) tool.notify('AI is not enabled for this field (allowAi).', 'warning');
		return;
	}
	var research = ensureCompanyResearch();
	if (!research.summary) {
		if (tool.notify) tool.notify('Run Company research in Weblinks first.', 'warning');
		return;
	}
	var blockLabel = blockKey ? (BRAND_COPY_LABELS[blockKey] || 'brand text') : '';
	brandCopyRunStartedAt = Date.now();
	brandCopyStreamText = '';
	brandCopyState = { status: 'running', message: blockKey ? ('AI is writing the ' + blockLabel.toLowerCase() + '...') : 'AI is writing all five brand texts...' };
	renderBrandCopyPanel();
	renderActivityDock();
	startActivityTicker();
	var rawResponse = '';
	requestAiWithStreaming(BRAND_COPY_PROMPT, buildBrandCopyContext(research, blockKey, brandCopyPromptDraft), {
		onToken: function(token) {
			rawResponse += token;
			brandCopyStreamText = readableAiStreamPreview(rawResponse);
		},
		onComplete: function(fullText) {
			rawResponse = fullText || rawResponse;
			var parsed = parseAiJson(rawResponse);
			var hasText = parsed && (blockKey ? parsed[blockKey] : (parsed.mission || parsed.vision || parsed.values || parsed.targets || parsed.about));
			brandCopyRunStartedAt = 0;
			brandCopyStreamText = '';
			if (!hasText) {
				brandCopyState = { status: 'error', message: 'The AI answer could not be read. Try again.' };
				renderBrandCopyPanel();
				renderActivityDock();
				if (tool.notify) tool.notify('Brand text generation failed: ' + brandCopyState.message, 'error');
				return;
			}
			brandCopyState = { status: 'idle', message: '' };
			renderBrandCopyPanel();
			renderActivityDock();
			openBrandCopyModal(parsed, blockKey);
		},
		onError: function(aiError) {
			brandCopyRunStartedAt = 0;
			brandCopyStreamText = '';
			brandCopyState = { status: 'error', message: aiError ? String(aiError) : 'The AI request failed.' };
			renderBrandCopyPanel();
			renderActivityDock();
			if (tool.notify) tool.notify('Brand text generation failed: ' + brandCopyState.message, 'error');
		}
	});
}


function buildBrandCopyContext(research, blockKey, instruction) {
	var lines = [];
	lines.push('Legal name: ' + (DB.basicInfo.legalName || '(not set)'));
	lines.push('Trade name: ' + (DB.basicInfo.tradeName || '(not set)'));
	lines.push('Company type: ' + (companyTypeLabel(DB.basicInfo.companyType) || '(not set)'));
	lines.push('Industry: ' + (industryLabel(DB.industryOps.primaryIndustry) || research.industry || '(not set)'));
	lines.push('Year established: ' + (DB.basicInfo.yearEstablished || research.foundedYear || '(unknown)'));
	lines.push('Employees: ' + (DB.basicInfo.numEmployees || research.employeeCount || '(unknown)'));
	lines.push('Locations: ' + (research.locations || '(unknown)'));
	lines.push('Summary: ' + research.summary);
	if (research.subIndustries) lines.push('Sub-industries: ' + research.subIndustries);
	if (research.differentiators) lines.push('Differentiators: ' + research.differentiators);
	if (research.targetCustomers) lines.push('Target customers: ' + research.targetCustomers);
	if (research.certifications) lines.push('Certifications: ' + research.certifications);
	if (research.tone) lines.push('Tone: ' + research.tone);
	if (research.productsServices.length) {
		var names = [];
		for (var i = 0; i < research.productsServices.length; i++) names.push(research.productsServices[i].name);
		lines.push('Products and services: ' + names.join(', '));
	}
	lines.push('');
	lines.push('REQUESTED TEXT: ' + (blockKey ? (BRAND_COPY_LABELS[blockKey] || blockKey) : 'All brand texts'));
	lines.push('INSTRUCTION: ' + (String(instruction || '').trim() || '(none)'));
	var existing = [];
	for (var s = 0; s < STATEMENTS.length; s++) {
		var value = (DB.mission && DB.mission[STATEMENTS[s].key]) || '';
		if (value) existing.push(STATEMENTS[s].label + ': ' + value);
	}
	lines.push('');
	lines.push('CURRENT TEXT (keep the voice where it still fits):');
	lines.push(existing.length ? existing.join('\n') : '(none yet)');
	return lines.join('\n');
}

function openBrandCopyModal(copy, blockKey) {
	var items = [
		{ key: 'mission', label: 'Mission statement', rows: 3 },
		{ key: 'vision', label: 'Vision statement', rows: 3 },
		{ key: 'values', label: 'Core values', rows: 4 },
		{ key: 'targets', label: 'Goals & targets', rows: 4 },
		{ key: 'about', label: 'About the company', rows: 6 }
	].filter(function(item) { return !blockKey || item.key === blockKey; });
	var selectableItems = items.filter(function(item) { return !!String(copy[item.key] || '').trim(); });
	var body = '<p class="cp-modal-hint">' + (blockKey
		? 'Review the generated text, edit it if needed, then press Apply selected. Nothing is written before that.'
		: 'Select the texts to keep. You can edit each one before applying - nothing is written to the profile until you press Apply selected.') + '</p>';
	if (selectableItems.length > 1) {
		body += '<div class="cp-copy-selectbar">' +
			'<label class="cp-checkbox-label"><input type="checkbox" id="cp-copy-select-all"> Select all</label>' +
			'<span class="cp-hint" id="cp-copy-selected-count"></span>' +
		'</div>';
	}
	for (var i = 0; i < items.length; i++) {
		var item = items[i];
		var text = String(copy[item.key] || '').trim();
		if (!text) continue;
		var existing = String((DB.mission && DB.mission[item.key]) || '').trim();
		body += '<div class="cp-copy-item">' +
			'<label class="cp-checkbox-label"><input type="checkbox" data-copy-key="' + item.key + '"' + (existing ? '' : ' checked') + '> ' + esc(item.label) +
			(existing ? ' <span class="cp-hint">replaces the saved text</span>' : '') + '</label>' +
			'<textarea class="cp-input cp-textarea" data-copy-text="' + item.key + '" rows="' + item.rows + '">' + esc(text) + '</textarea>' +
		'</div>';
	}
	if (body.indexOf('data-copy-key') === -1) {
		if (tool.notify) tool.notify('The AI did not return usable brand text. Try again.', 'warning');
		return;
	}
	el('cp-modal-title').textContent = blockKey ? ('Generated ' + (BRAND_COPY_LABELS[blockKey] || 'brand text').toLowerCase()) : 'Generated brand texts';
	el('cp-modal-body').innerHTML = body;
	el('cp-modal-save').textContent = 'Apply selected';
	setupBrandCopySelection();
	modalCb = function() {
		applyBrandCopyFromModal();
		return true;
	};
	el('cp-modal-overlay').classList.add('open');
}

function setupBrandCopySelection() {
	var body = el('cp-modal-body');
	if (!body) return;
	var master = body.querySelector('#cp-copy-select-all');
	var boxes = Array.prototype.slice.call(body.querySelectorAll('[data-copy-key]'));
	var countLabel = body.querySelector('#cp-copy-selected-count');
	var saveButton = el('cp-modal-save');
	function refreshSelection() {
		var checkedCount = 0;
		for (var i = 0; i < boxes.length; i++) { if (boxes[i].checked) checkedCount++; }
		if (master) {
			master.checked = checkedCount === boxes.length;
			master.indeterminate = checkedCount > 0 && checkedCount < boxes.length;
		}
		if (countLabel) countLabel.textContent = checkedCount + ' of ' + boxes.length + ' selected';
		if (saveButton) saveButton.textContent = checkedCount ? 'Apply selected (' + checkedCount + ')' : 'Apply selected';
	}
	for (var b = 0; b < boxes.length; b++) boxes[b].addEventListener('change', refreshSelection);
	if (master) master.addEventListener('change', function() {
		for (var m = 0; m < boxes.length; m++) boxes[m].checked = master.checked;
		refreshSelection();
	});
	refreshSelection();
}

function applyBrandCopyFromModal() {
	var body = el('cp-modal-body');
	var applied = 0;
	body.querySelectorAll('[data-copy-key]').forEach(function(box) {
		if (!box.checked) return;
		var key = box.getAttribute('data-copy-key');
		var area = body.querySelector('[data-copy-text="' + key + '"]');
		if (!area) return;
		var text = String(area.value || '').trim();
		if (!text) return;
		DB.mission[key] = text;
		applied++;
	});
	editingStatementKey = null;
	saveDB();
	renderMission();
	updateCompletion();
	if (tool.notify) tool.notify(applied ? 'Applied ' + applied + (applied === 1 ? ' brand text.' : ' brand texts.') : 'Nothing selected.', applied ? 'success' : 'info');
}

/* ── Images found on the website ── */
function renderWebsiteImageCandidates() {
	var holder = el('cp-brand-website');
	if (!holder) return;
	var research = ensureCompanyResearch();
	var images = research.images || [];
	if (!images.length) {
		holder.innerHTML = '';
		return;
	}
	// Images that are already in the shared image library are not offered twice.
	var savedImageUrls = {};
	for (var s = 0; s < DB.brandAssets.length; s++) savedImageUrls[String(DB.brandAssets[s].url || '')] = true;
	var html = '<div class="cp-subsection-head">' +
		'<h3 class="cp-subsection-title">Found on the website</h3>' +
		'<span class="cp-subsection-note">Add the images you want to keep</span>' +
	'</div><div class="cp-brand-grid">';
	for (var i = 0; i < images.length; i++) {
		var image = images[i];
		if (savedImageUrls[String(image.url)]) continue;
		html += '<article class="cp-brand-card cp-brand-candidate">' +
			'<div class="cp-brand-thumb">' +
				'<img src="' + esc(image.url) + '" alt="' + esc(image.name || 'Website image') + '">' +
				'<span class="cp-brand-thumb-fallback">' + iconSvg('spark') + 'Preview unavailable</span>' +
			'</div>' +
			'<div class="cp-brand-body">' +
				(image.kind ? '<span class="cp-tag cp-tag-accent">' + esc(image.kind) + '</span>' : '') +
				'<h4 class="cp-brand-name">' + esc(image.name || 'Website image') + '</h4>' +
			'</div>' +
			'<div class="cp-brand-candidate-actions">' +
				'<button type="button" class="cp-btn cp-btn-sm cp-card-edit" data-website-image-action="add" data-website-image-index="' + i + '">Add</button>' +
				'<button type="button" class="cp-btn cp-btn-sm cp-card-edit cp-brand-candidate-remove" data-website-image-action="remove" data-website-image-index="' + i + '" title="Remove this suggestion">Remove</button>' +
			'</div>' +
		'</article>';
	}
	html += '</div>';
	if (html.indexOf('data-website-image-action') === -1) { holder.innerHTML = ''; return; }
	holder.innerHTML = html;
	attachBrandImageErrorHandlers();
}

function handleWebsiteImageAction(button) {
	var action = button.getAttribute('data-website-image-action');
	var index = parseInt(button.getAttribute('data-website-image-index'), 10);
	if (action === 'add') addWebsiteImage(index);
	else if (action === 'remove') removeWebsiteImage(index);
}

function removeWebsiteImage(index) {
	var research = ensureCompanyResearch();
	var candidate = research.images[index];
	if (!candidate) return;
	if (!Array.isArray(research.dismissedImages)) research.dismissedImages = [];
	if (research.dismissedImages.indexOf(candidate.url) === -1) research.dismissedImages.push(candidate.url);
	research.images.splice(index, 1);
	saveDB();
	renderWebsiteImageCandidates();
	if (tool.notify) tool.notify('Image suggestion removed. It stays out of future research runs.', 'info');
}

function addWebsiteImage(index) {
	var research = ensureCompanyResearch();
	var candidate = research.images[index];
	if (!candidate) return;
	var existingAsset = brandAssetByUrl(candidate.url);
	research.images.splice(index, 1);
	if (existingAsset) {
		saveDB();
		renderBrandAssets();
		if (tool.notify) tool.notify('That image is already in the library.', 'info');
		return;
	}
	ensureBrandAssetForImage(
		candidate.url,
		candidate.name || 'Website image',
		candidate.kind || 'Other',
		'Found on the company website'
	);
	saveDB();
	renderBrandAssets();
	if (tool.notify) tool.notify('Image added to the shared library.', 'success');
}


function statementWordCountLabel(text) {
	var trimmed = String(text || '').trim();
	if (!trimmed) return '0 words';
	var count = trimmed.split(/\s+/).length;
	return count + (count === 1 ? ' word' : ' words');
}

function readMission() {
	// Statements are written straight into DB by the card editor.
}

function openStatementEditor(statementKey) {
	if (editingStatementKey && editingStatementKey !== statementKey) {
		saveStatementEditor(editingStatementKey, true);
	}
	editingStatementKey = statementKey;
	renderMission();
}

function saveStatementEditor(statementKey, silent) {
	var input = el('cp-stmt-input');
	if (!input) { editingStatementKey = null; return; }
	DB.mission[statementKey] = input.value.replace(/\s+$/, '');
	DB.profile.updatedAt = new Date().toISOString();
	editingStatementKey = null;
	renderMission();
	saveDB();
	updateCompletion();
	if (silent !== true && tool.notify) tool.notify('Saved', 'success');
}

function cancelStatementEditor() {
	editingStatementKey = null;
	renderMission();
}

/* ── Starting templates ── */
function renderTemplateChips() {
	var row = el('cp-template-chips');
	if (!row) return;
	var html = '';
	for (var i = 0; i < PROFILE_TEMPLATES.length; i++) {
		var template = PROFILE_TEMPLATES[i];
		html += '<button type="button" class="cp-template-chip' + (DB.profile.templateId === template.id ? ' is-active' : '') + '" data-template="' + template.id + '" title="' + esc(template.desc) + '">' + esc(template.label) + '</button>';
	}
	row.innerHTML = html;
}

function applyTemplate(templateId) {
	var template = null;
	for (var i = 0; i < PROFILE_TEMPLATES.length; i++) {
		if (PROFILE_TEMPLATES[i].id === templateId) template = PROFILE_TEMPLATES[i];
	}
	if (!template) return;
	DB.industryOps.primaryIndustry = template.industry;
	DB.profile.focus = template.focus.slice();
	DB.profile.presetFocus = template.focus.slice();
	DB.profile.templateId = template.id;
	DB.profile.showAllSections = false;
	DB.profile.extraSections = [];
	profileSetupOpenOverride = true;
	DB.profile.initialized = true;
	DB.profile.updatedAt = new Date().toISOString();
	saveDB();
	renderBasicInfo();
	renderIndustry();
	buildNav();
	syncSectionVisibility();
	updateCompletion();
	if (tool.notify) tool.notify('Template applied: ' + template.label, 'success');
}

/* ── Custom fields inside the built-in sections ── */
function renderCustomFieldBlocks() {
	for (var i = 0; i < SECTIONS.length; i++) {
		var section = SECTIONS[i];
		var sectionEl = el('sec-' + section.id);
		if (!sectionEl) continue;
		var body = sectionEl.querySelector('.cp-section-body');
		var blockId = 'cp-custom-block-' + section.id;
		var existing = el(blockId);
		if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
		var fields = (DB.profile.customFields && DB.profile.customFields[section.id]) || [];
		if (!body) continue;
		var block = document.createElement('div');
		block.className = 'cp-custom-block' + (fields.length ? '' : ' is-empty');
		block.id = blockId;
		block.innerHTML = fields.length ? (
			'<div class="cp-custom-head">' +
				'<span class="cp-custom-title">Additional details</span>' +
				'<span class="cp-custom-note">Extra fields for this profile</span>' +
			'</div>' + customFieldRowsHtml(section.id, fields) +
			'<button type="button" class="cp-btn cp-btn-add cp-custom-add" data-custom-add="' + esc(section.id) + '">+ Add another detail</button>'
		) : (
			'<button type="button" class="cp-linkbtn cp-custom-add-link" data-custom-add="' + esc(section.id) + '">+ Add a custom detail</button>'
		);
		var researchSlot = body.querySelector('#cp-company-research');
		if (researchSlot) body.insertBefore(block, researchSlot);
		else body.appendChild(block);
	}
}

function customFieldRowsHtml(owner, fields) {
	var html = '<div class="cp-custom-row cp-custom-row-head" aria-hidden="true">' +
		'<span>Field name</span><span>Type</span><span>Value</span><span></span>' +
		'</div>';
	for (var i = 0; i < fields.length; i++) html += customFieldRowHtml(owner, fields[i]);
	return html;
}

function customFieldRowHtml(owner, field) {
	var typeOptions = '';
	for (var i = 0; i < CUSTOM_FIELD_TYPES.length; i++) {
		var type = CUSTOM_FIELD_TYPES[i];
		typeOptions += '<option value="' + type.id + '"' + (type.id === field.type ? ' selected' : '') + '>' + esc(type.label) + '</option>';
	}
	var fieldAttrs = ' data-custom-owner="' + esc(owner) + '" data-custom-id="' + esc(field.id) + '"';
	var valueControl;
	if (field.type === 'textarea') {
		valueControl = '<textarea class="cp-input cp-textarea cp-custom-value" rows="2"' + fieldAttrs + ' data-custom-prop="value">' + esc(field.value) + '</textarea>';
	} else {
		var inputType = field.type === 'date' ? 'date' : (field.type === 'url' ? 'url' : (field.type === 'email' ? 'email' : 'text'));
		var inputMode = field.type === 'number' ? ' inputmode="decimal"' : '';
		valueControl = '<input type="' + inputType + '"' + inputMode + ' class="cp-input cp-custom-value"' + fieldAttrs + ' data-custom-prop="value" value="' + esc(field.value) + '" placeholder="Value">';
	}
	return '<div class="cp-custom-row">' +
		'<input type="text" class="cp-input cp-custom-label"' + fieldAttrs + ' data-custom-prop="label" value="' + esc(field.label) + '" placeholder="Field name">' +
		'<select class="cp-input cp-select cp-custom-type"' + fieldAttrs + ' data-custom-prop="type">' + typeOptions + '</select>' +
		valueControl +
		'<button type="button" class="cp-btn cp-btn-sm cp-btn-danger cp-custom-remove"' + fieldAttrs + ' data-custom-remove="' + esc(field.id) + '" title="Remove field">✕</button>' +
	'</div>';
}

function renderCustomOwner(owner) {
	if (owner.indexOf('custom:') === 0) {
		var customSection = findCustomSection(owner.slice(7));
		if (customSection) renderOneCustomSection(customSection);
	} else {
		renderCustomFieldBlocks();
	}
	updateCustomSectionStates();
}

function addCustomField(owner) {
	var fields = customFieldListFor(owner);
	var field = { id: newId('cf'), label: '', type: 'text', value: '' };
	fields.push(field);
	DB.profile.updatedAt = new Date().toISOString();
	renderCustomOwner(owner);
	buildNav();
	saveDB();
	var labelInput = document.querySelector('[data-custom-owner="' + owner + '"][data-custom-id="' + field.id + '"][data-custom-prop="label"]');
	if (labelInput) {
		labelInput.focus({ preventScroll: true });
		var addedRow = labelInput.closest('.cp-custom-row');
		if (addedRow && addedRow.scrollIntoView) addedRow.scrollIntoView({ block: 'center', behavior: 'smooth' });
	}
}

function removeCustomField(owner, fieldId) {
	var fields = customFieldListFor(owner);
	for (var i = 0; i < fields.length; i++) {
		if (fields[i].id === fieldId) { fields.splice(i, 1); break; }
	}
	DB.profile.updatedAt = new Date().toISOString();
	renderCustomOwner(owner);
	buildNav();
	saveDB();
	updateCompletion();
}

function updateCustomFieldProp(control) {
	var owner = control.getAttribute('data-custom-owner');
	var fieldId = control.getAttribute('data-custom-id');
	var prop = control.getAttribute('data-custom-prop');
	var fields = customFieldListFor(owner);
	var field = null;
	for (var i = 0; i < fields.length; i++) {
		if (fields[i].id === fieldId) field = fields[i];
	}
	if (!field) return;
	field[prop] = control.value;
	DB.profile.updatedAt = new Date().toISOString();
	saveDB();
	updateCustomSectionStates();
	updateCompletion();
	if (prop === 'type') {
		renderCustomOwner(owner);
		buildNav();
	}
}

/* ── User-defined custom sections ── */
function ensureCustomSectionElements() {
	var main = el('cp-main');
	var pager = el('cp-pager');
	if (!main) return;
	var customSections = (DB.profile && DB.profile.customSections) || [];
	var wanted = {};
	for (var i = 0; i < customSections.length; i++) {
		var elementId = 'sec-custom-' + customSections[i].id;
		wanted[elementId] = true;
		if (!el(elementId)) {
			var sectionEl = document.createElement('section');
			sectionEl.className = 'cp-section';
			sectionEl.id = elementId;
			sectionEl.setAttribute('data-section', 'custom-' + customSections[i].id);
			sectionEl.setAttribute('data-custom-section', customSections[i].id);
			if (pager && pager.parentNode === main) main.insertBefore(sectionEl, pager);
			else main.appendChild(sectionEl);
		}
	}
	var existingSections = document.querySelectorAll('[data-custom-section]');
	for (var j = 0; j < existingSections.length; j++) {
		if (!wanted[existingSections[j].id]) existingSections[j].parentNode.removeChild(existingSections[j]);
	}
}

function renderCustomSections() {
	ensureCustomSectionElements();
	var customSections = (DB.profile && DB.profile.customSections) || [];
	for (var i = 0; i < customSections.length; i++) renderOneCustomSection(customSections[i]);
	updateCustomSectionStates();
}

function renderOneCustomSection(section) {
	var sectionEl = el('sec-custom-' + section.id);
	if (!sectionEl) return;
	var fields = section.fields || [];
	sectionEl.innerHTML =
		'<div class="cp-section-header">' +
			'<div class="cp-section-icon">' + iconSvg('spark') + '</div>' +
			'<div class="cp-section-title-group">' +
				'<h2 class="cp-section-title">' + esc(section.title) + '</h2>' +
				'<p class="cp-section-desc">' + esc(section.description || 'Custom section for this profile') + '</p>' +
			'</div>' +
			'<div class="cp-section-state" id="cp-state-custom-' + esc(section.id) + '"></div>' +
			'<button type="button" class="cp-btn cp-btn-icon cp-section-edit" data-custom-edit="' + esc(section.id) + '" title="Edit this section" aria-label="Edit this section">' + iconSvg('pencil') + '</button>' +
		'</div>' +
		'<div class="cp-section-body">' +
			(fields.length
				? '<div class="cp-custom-rows">' + customFieldRowsHtml('custom:' + section.id, fields) + '</div>'
				: '<div class="cp-array-item-empty">No fields yet. Add the first field, then fill it in.</div>') +
			'<button type="button" class="cp-btn cp-btn-add" data-custom-add="custom:' + esc(section.id) + '">Add field</button>' +
		'</div>';
	updateCustomSectionStates();
}

function updateCustomSectionStates() {
	var customSections = (DB.profile && DB.profile.customSections) || [];
	for (var i = 0; i < customSections.length; i++) {
		var section = customSections[i];
		var fields = section.fields || [];
		var filled = 0;
		for (var j = 0; j < fields.length; j++) {
			if (String(fields[j].value || '').trim()) filled++;
		}
		var stateEl = el('cp-state-custom-' + section.id);
		if (stateEl) {
			stateEl.textContent = fields.length ? (filled + ' of ' + fields.length) : 'Empty';
			stateEl.className = 'cp-section-state' + (fields.length && filled === fields.length ? ' complete' : '');
		}
	}
}

function openCustomSectionModal(sectionId) {
	var section = sectionId ? findCustomSection(sectionId) : null;
	el('cp-modal-title').textContent = section ? 'Edit custom section' : 'New custom section';
	el('cp-modal-body').innerHTML =
		'<div class="cp-field">' +
			'<label class="cp-label" for="cp-custom-title">Section title</label>' +
			'<input class="cp-input" id="cp-custom-title" maxlength="80" placeholder="e.g. Safety statistics" value="' + esc(section ? section.title : '') + '">' +
		'</div>' +
		'<div class="cp-field" style="margin-top:14px">' +
			'<label class="cp-label" for="cp-custom-desc">Short description <span class="cp-hint">(optional)</span></label>' +
			'<input class="cp-input" id="cp-custom-desc" maxlength="300" placeholder="What this section collects" value="' + esc(section ? section.description : '') + '">' +
		'</div>' +
		(section ? '<div class="cp-modal-danger"><button type="button" class="cp-btn cp-btn-sm cp-btn-danger" data-custom-section-delete="' + esc(section.id) + '">Delete this section</button></div>' : '');
	modalCb = function() {
		var title = val('cp-custom-title').trim();
		if (!title) {
			if (tool.notify) tool.notify('Give the section a title', 'warning');
			var titleInput = el('cp-custom-title');
			if (titleInput) titleInput.focus();
			return false;
		}
		var createdSectionId = null;
		if (section) {
			section.title = title.slice(0, 80);
			section.description = val('cp-custom-desc').trim().slice(0, 300);
		} else {
			var newSection = { id: newId('cs'), title: title.slice(0, 80), description: val('cp-custom-desc').trim().slice(0, 300), fields: [] };
			DB.profile.customSections.push(newSection);
			createdSectionId = newSection.id;
		}
		DB.profile.updatedAt = new Date().toISOString();
		saveDB();
		renderCustomSections();
		buildNav();
		renderPager();
		updateCompletion();
		if (createdSectionId) switchToSection('custom-' + createdSectionId);
		return true;
	};
	el('cp-modal-overlay').classList.add('open');
	var titleField = el('cp-custom-title');
	if (titleField) titleField.focus();
}

function deleteCustomSection(sectionId) {
	var customSections = DB.profile.customSections || [];
	for (var i = 0; i < customSections.length; i++) {
		if (customSections[i].id === sectionId) { customSections.splice(i, 1); break; }
	}
	if (currentSection === 'custom-' + sectionId) currentSection = null;
	DB.profile.updatedAt = new Date().toISOString();
	saveDB();
	renderCustomSections();
	buildNav();
	renderPager();
	updateCompletion();
	if (!currentSection || !isSectionVisible(currentSection)) {
		var list = visibleSectionList();
		if (list.length) switchToSection(list[0]);
	}
}

/* ── Tax Definitions ── */
function renderTaxes() {
	renderRecordList('taxes');
}
function addTax() {
	addRecordItem('taxes');
}
function removeTax(idx) {
	removeRecordItem('taxes', idx);
}

/* ── Headquarters ── */
function renderHeadquarters() {
	renderFieldGroup('hq-location');
	renderFieldGroup('hq-channels');
}
function readHeadquarters() {
	// Headquarters is edited through its cards; legacy inputs may still exist.
	if (!el('f-hq-address')) return;
	var h = DB.headquarters;
	h.name = val('f-hq-name');
	h.address = val('f-hq-address');
	h.city = val('f-hq-city');
	h.state = val('f-hq-state');
	h.postal = val('f-hq-postal');
	h.country = val('f-hq-country');
	h.email = val('f-hq-email');
	h.phone = val('f-hq-phone');
	h.website = val('f-hq-website');
}

/* ── Other Offices ── */
function renderOffices() {
	renderRecordList('offices');
}
function addOffice() {
	addRecordItem('offices');
}
function removeOffice(idx) {
	removeRecordItem('offices', idx);
}

/* ── Billing ── */
function renderBilling() {
	renderFieldGroup('billing-address');
}
function readBilling() {
	// Billing is edited through its card; legacy inputs may still exist.
	if (!el('f-billing-same')) return;
	var b = DB.billingAddress;
	b.sameAsHQ = el('f-billing-same').checked;
	b.address = val('f-billing-address');
	b.city = val('f-billing-city');
	b.state = val('f-billing-state');
	b.postal = val('f-billing-postal');
	b.country = val('f-billing-country');
	b.email = val('f-billing-email');
}

/* ── Payment methods ──
   A payment method is a small object with only primitive values. Invoice tools
   read invoicing.paymentMethods, filter enabled === true and sort by
   displayOrder. paymentInstructions stays as the legacy fallback. */
function paymentMethodTypeLabel(type) {
	for (var i = 0; i < PAYMENT_METHOD_TYPES.length; i++) {
		if (PAYMENT_METHOD_TYPES[i].id === type) return PAYMENT_METHOD_TYPES[i].label;
	}
	return 'Other';
}

function paymentMethodIcon(type) {
	if (type === 'interac-e-transfer') return 'mail';
	if (type === 'credit-card-link') return 'card';
	if (type === 'cheque') return 'receipt';
	if (type === 'cash') return 'receipt';
	return 'building';
}

function validPaymentCurrency(value) {
	var code = String(value || '').trim().toUpperCase();
	return /^[A-Z]{3}$/.test(code) ? code : PAYMENT_METHOD_DEFAULT_CURRENCY;
}

function validPaymentBankRegion(value) {
	var regionId = String(value || '').trim();
	for (var i = 0; i < PAYMENT_BANK_REGIONS.length; i++) {
		if (PAYMENT_BANK_REGIONS[i].id === regionId) return regionId;
	}
	return '';
}

function paymentBankRegionLabel(regionId) {
	for (var i = 0; i < PAYMENT_BANK_REGIONS.length; i++) {
		if (PAYMENT_BANK_REGIONS[i].id === regionId) return PAYMENT_BANK_REGIONS[i].label;
	}
	return 'Other international';
}

function inferPaymentBankRegion(raw) {
	var explicitRegion = validPaymentBankRegion(raw.bankRegion);
	if (explicitRegion) return explicitRegion;
	var country = String(raw.bankCountry || raw.bankAccountCountry || '').trim().toLowerCase();
	if (country === 'ca' || country === 'canada') return 'canada';
	if (country === 'us' || country === 'usa' || country === 'united states') return 'united-states';
	if (country === 'gb' || country === 'uk' || country === 'united kingdom') return 'united-kingdom';
	if (country === 'au' || country === 'australia') return 'australia';
	if (country && country !== 'other') return 'other';
	if (String(raw.iban || '').trim()) return 'europe';
	if (String(raw.transitNumber || '').trim() || String(raw.institutionNumber || '').trim() || String(raw.designationNumber || '').trim()) return 'canada';
	if (String(raw.routingNumber || '').trim()) return 'united-states';
	if (String(raw.sortCode || '').trim()) return 'united-kingdom';
	if (String(raw.bsb || '').trim()) return 'australia';
	if (String(raw.currency || '').trim().toUpperCase() === 'CAD') return 'canada';
	return 'other';
}

function normalizePaymentAttachments(value) {
	if (!Array.isArray(value)) return [];
	var attachments = [];
	var seenIds = {};
	for (var i = 0; i < value.length; i++) {
		var raw = value[i];
		if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
		var attachment = {};
		Object.keys(raw).forEach(function (key) { attachment[key] = raw[key]; });
		attachment.url = String(raw.url || '').trim().slice(0, 1000);
		if (!attachment.url) continue;
		attachment.id = String(raw.id || '').trim();
		if (!attachment.id || seenIds[attachment.id]) attachment.id = newId('pa');
		seenIds[attachment.id] = true;
		attachment.name = String(raw.name || '').trim().slice(0, 180) || 'Attachment';
		attachment.type = String(raw.type || '').trim().toLowerCase().slice(0, 120);
		var bytes = Number(raw.size);
		attachment.size = isFinite(bytes) && bytes > 0 ? Math.round(bytes) : 0;
		attachment.uploadedAt = String(raw.uploadedAt || '').trim().slice(0, 40);
		attachments.push(attachment);
	}
	return attachments;
}

function paymentMethodDefaults() {
	return {
		id: newId('pm'),
		type: 'bank-transfer',
		label: 'Bank transfer',
		enabled: true,
		isDefault: false,
		currency: PAYMENT_METHOD_DEFAULT_CURRENCY,
		displayOrder: 0,
		payeeName: '',
		bankName: '',
		bankRegion: PAYMENT_BANK_REGION_DEFAULT,
		accountHolder: '',
		accountNumber: '',
		transitNumber: '',
		institutionNumber: '',
		designationNumber: '',
		routingNumber: '',
		iban: '',
		swift: '',
		sortCode: '',
		bsb: '',
		branchAddress: '',
		interacEmail: '',
		interacPhone: '',
		paymentUrl: '',
		chequePayableTo: '',
		instructions: '',
		notes: '',
		attachments: [],
		updatedAt: ''
	};
}

/* Normalizes every stored method and preserves unknown keys. It never writes
   updatedAt, so loading an old record does not silently change it. */
function normalizePaymentMethods(value) {
	if (!Array.isArray(value)) return [];
	var methods = [];
	var seenIds = {};
	for (var i = 0; i < value.length; i++) {
		var raw = value[i];
		if (!raw || typeof raw !== 'object' || Array.isArray(raw)) continue;
		var method = {};
		Object.keys(raw).forEach(function (key) { method[key] = raw[key]; });
		method.id = String(raw.id || '').trim();
		if (!method.id || seenIds[method.id]) method.id = newId('pm');
		seenIds[method.id] = true;
		var validType = false;
		for (var t = 0; t < PAYMENT_METHOD_TYPES.length; t++) {
			if (PAYMENT_METHOD_TYPES[t].id === raw.type) validType = true;
		}
		method.type = validType ? raw.type : 'other';
		method.label = String(raw.label || '').trim() || paymentMethodTypeLabel(method.type);
		method.enabled = !(raw.enabled === false || raw.enabled === 'false');
		method.isDefault = raw.isDefault === true || raw.isDefault === 'true';
		method.currency = validPaymentCurrency(raw.currency);
		var order = Number(raw.displayOrder);
		method.displayOrder = isFinite(order) ? order : methods.length;
		for (var s = 0; s < PAYMENT_METHOD_STRING_FIELDS.length; s++) {
			var key = PAYMENT_METHOD_STRING_FIELDS[s];
			method[key] = String(raw[key] === undefined || raw[key] === null ? '' : raw[key]).trim();
		}
		if (method.type === 'bank-transfer') method.bankRegion = inferPaymentBankRegion(raw);
		method.attachments = normalizePaymentAttachments(raw.attachments);
		methods.push(method);
	}
	methods.sort(function (a, b) { return a.displayOrder - b.displayOrder; });
	methods.forEach(function (method, index) { method.displayOrder = index; });
	methods.forEach(function (method) {
		if (method.isDefault && !method.enabled) method.isDefault = false;
	});
	var enabledMethods = methods.filter(function (method) { return method.enabled; });
	var defaultMethods = enabledMethods.filter(function (method) { return method.isDefault; });
	if (defaultMethods.length > 1) {
		for (var d = 1; d < defaultMethods.length; d++) defaultMethods[d].isDefault = false;
	}
	// Enabled methods always keep one default; disabling or removing the
	// current default promotes the first enabled method in display order.
	if (enabledMethods.length && !defaultMethods.length) enabledMethods[0].isDefault = true;
	return methods;
}

function paymentMethods() {
	if (!DB.invoicing) {
		DB.invoicing = { paymentInstructions: '', invoiceFooterNote: '', logoUrl: '', logoName: '', paymentMethods: [] };
	}
	if (!Array.isArray(DB.invoicing.paymentMethods)) DB.invoicing.paymentMethods = [];
	return DB.invoicing.paymentMethods;
}

function findPaymentMethod(methodId) {
	var methods = paymentMethods();
	for (var i = 0; i < methods.length; i++) {
		if (methods[i].id === methodId) return methods[i];
	}
	return null;
}

function maskPaymentValue(value) {
	var text = String(value || '').replace(/\s+/g, ' ').trim();
	if (!text) return '';
	if (text.length <= 4) return '••••';
	return '•••• ' + text.slice(-4);
}

function safePaymentAttachmentUrl(value) {
	var url = String(value || '').trim();
	return /^(https?:\/\/|blob:|\/)/i.test(url) ? url : '';
}

function formatPaymentAttachmentSize(bytes) {
	var size = Number(bytes);
	if (!isFinite(size) || size <= 0) return '';
	if (size < 1024) return Math.round(size) + ' B';
	if (size < 1024 * 1024) return Math.round(size / 1024) + ' KB';
	return (size / (1024 * 1024)).toFixed(1) + ' MB';
}

function paymentAttachmentTypeLabel(attachment) {
	var type = String((attachment && attachment.type) || '').toLowerCase();
	if (type === 'application/pdf') return 'PDF';
	if (type === 'image/png') return 'PNG';
	if (type === 'image/jpeg') return 'JPG';
	if (type === 'image/webp') return 'WebP';
	var name = String((attachment && attachment.name) || '');
	var match = name.match(/\.([a-z0-9]+)$/i);
	return match ? match[1].toUpperCase() : 'File';
}

function paymentAttachmentMeta(attachment) {
	var parts = [];
	var typeLabel = paymentAttachmentTypeLabel(attachment);
	if (typeLabel) parts.push(typeLabel);
	var sizeLabel = formatPaymentAttachmentSize(attachment && attachment.size);
	if (sizeLabel) parts.push(sizeLabel);
	return parts.join(' · ');
}

function paymentAttachmentLinksHtml(attachments) {
	var items = normalizePaymentAttachments(attachments);
	if (!items.length) return '';
	var links = '';
	for (var i = 0; i < items.length; i++) {
		var attachment = items[i];
		var href = safePaymentAttachmentUrl(attachment.url);
		var body = iconSvg('file') + '<span>' + esc(attachment.name) + '</span>';
		links += href
			? '<a class="cp-payment-attachment-link" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + body + '</a>'
			: '<span class="cp-payment-attachment-link">' + body + '</span>';
	}
	return '<div class="cp-payment-attachments-read"><span class="cp-payment-attachments-label">Attachments</span><div class="cp-payment-attachment-links">' + links + '</div></div>';
}

function paymentMethodFacts(method) {
	var facts = [];
	function add(label, value) {
		if (String(value || '').trim()) facts.push({ label: label, value: value });
	}
	if (method.type === 'bank-transfer') {
		var region = method.bankRegion || PAYMENT_BANK_REGION_DEFAULT;
		add('Region', paymentBankRegionLabel(region));
		add('Payee', method.payeeName);
		add('Bank', method.bankName);
		add('Account holder', method.accountHolder);
		if (region === 'canada') {
			add('Account', maskPaymentValue(method.accountNumber));
			add('Transit', method.transitNumber);
			add('Institution', method.institutionNumber);
			add('Designation number', method.designationNumber);
		} else if (region === 'united-states') {
			add('Account', maskPaymentValue(method.accountNumber));
			add('Routing', maskPaymentValue(method.routingNumber));
		} else if (region === 'europe') {
			add('IBAN', maskPaymentValue(method.iban));
			add('SWIFT / BIC', method.swift);
		} else if (region === 'united-kingdom') {
			add('Sort code', method.sortCode);
			add('Account', maskPaymentValue(method.accountNumber));
			add('IBAN', maskPaymentValue(method.iban));
		} else if (region === 'australia') {
			add('BSB', method.bsb);
			add('Account', maskPaymentValue(method.accountNumber));
		} else {
			add('Account', maskPaymentValue(method.accountNumber));
			add('IBAN', maskPaymentValue(method.iban));
			add('SWIFT / BIC', method.swift);
		}
		add('Branch', method.branchAddress);
	} else if (method.type === 'interac-e-transfer') {
		add('Payee', method.payeeName);
		add('Email', method.interacEmail);
		add('Phone', method.interacPhone);
	} else if (method.type === 'credit-card-link') {
		add('Payment link', method.paymentUrl);
	} else if (method.type === 'cheque') {
		add('Payable to', method.chequePayableTo);
	}
	return facts;
}

function paymentMethodCardHtml(method, index, total) {
	var badges = method.enabled
		? '<span class="cp-tag cp-tag-success">Enabled</span>'
		: '<span class="cp-tag">Disabled</span>';
	if (method.isDefault) badges += '<span class="cp-tag cp-tag-accent">Default</span>';
	var actions = '';
	if (!isReadOnly) {
		actions = '<div class="cp-payment-actions">' +
			'<button type="button" class="cp-btn cp-btn-sm" data-payment-action="edit" data-payment-id="' + esc(method.id) + '">' + iconSvg('pencil') + 'Edit</button>' +
			(method.enabled && !method.isDefault ? '<button type="button" class="cp-btn cp-btn-sm" data-payment-action="default" data-payment-id="' + esc(method.id) + '">' + iconSvg('check') + 'Set default</button>' : '') +
			'<button type="button" class="cp-btn cp-btn-sm" data-payment-action="toggle" data-payment-id="' + esc(method.id) + '">' + (method.enabled ? 'Disable' : 'Enable') + '</button>' +
			'<button type="button" class="cp-btn cp-btn-sm" data-payment-action="up" data-payment-id="' + esc(method.id) + '"' + (index === 0 ? ' disabled' : '') + ' title="Move up" aria-label="Move up">↑</button>' +
			'<button type="button" class="cp-btn cp-btn-sm" data-payment-action="down" data-payment-id="' + esc(method.id) + '"' + (index === total - 1 ? ' disabled' : '') + ' title="Move down" aria-label="Move down">↓</button>' +
			'<button type="button" class="cp-btn cp-btn-sm cp-btn-danger" data-payment-action="delete" data-payment-id="' + esc(method.id) + '">Delete</button>' +
		'</div>';
	}
	var noteParts = [];
	if (method.instructions) noteParts.push(method.instructions);
	if (method.notes) noteParts.push(method.notes);
	var note = noteParts.length ? '<p class="cp-card-note">' + esc(noteParts.join('\n')) + '</p>' : '';
	return '<article class="cp-card cp-payment-card">' +
		'<header class="cp-card-head">' +
			'<span class="cp-card-avatar">' + iconSvg(paymentMethodIcon(method.type)) + '</span>' +
			'<div class="cp-card-titles">' +
				'<h4 class="cp-card-title">' + esc(method.label) + '</h4>' +
				'<p class="cp-card-sub">' + esc(paymentMethodTypeLabel(method.type)) + ' · ' + esc(method.currency) + '</p>' +
			'</div>' +
			'<div class="cp-card-tags">' + badges + '</div>' +
			actions +
		'</header>' +
		recordFactsHtml(paymentMethodFacts(method)) +
		note +
		paymentAttachmentLinksHtml(method.attachments) +
	'</article>';
}

function renderPaymentMethods() {
	var container = el('cp-payment-methods');
	if (!container) return;
	var methods = paymentMethods().slice().sort(function (a, b) { return a.displayOrder - b.displayOrder; });
	var enabledMethods = methods.filter(function (method) { return method.enabled; });
	var html = '';
	if (!methods.length) {
		html = '<div class="cp-record-empty cp-payment-empty">' +
			'<span class="cp-record-empty-icon">' + iconSvg('card') + '</span>' +
			'<div class="cp-record-empty-text"><strong>No payment methods yet</strong>' +
			'<span>Add bank transfer, Interac or another way clients can pay.</span></div>' +
		'</div>';
	} else {
		html = '<div class="cp-payment-list">';
		for (var i = 0; i < methods.length; i++) html += paymentMethodCardHtml(methods[i], i, methods.length);
		html += '</div>';
	}
	if (!enabledMethods.length) {
		var fallback = String((DB.invoicing && DB.invoicing.paymentInstructions) || '').trim();
		html += '<p class="cp-payment-fallback">' + (fallback
			? 'No enabled payment method yet. Invoice tools will use the fallback payment instructions below.'
			: 'No enabled payment method yet. Add and enable one so invoices can show how to pay.') + '</p>';
	}
	container.innerHTML = html;
	var addButton = el('cp-payment-add');
	if (addButton) addButton.style.display = isReadOnly ? 'none' : '';
}

function commitPaymentMethods(message) {
	if (!DB.invoicing) paymentMethods();
	DB.invoicing.paymentMethods = normalizePaymentMethods(paymentMethods());
	saveDB();
	renderPaymentMethods();
	if (message && tool.notify) tool.notify(message, 'success');
}

function handlePaymentAction(button) {
	if (isReadOnly) return;
	var action = button.getAttribute('data-payment-action');
	if (action === 'add') {
		openPaymentMethodModal(null);
		return;
	}
	var methodId = button.getAttribute('data-payment-id');
	var methods = paymentMethods();
	var index = -1;
	for (var i = 0; i < methods.length; i++) {
		if (methods[i].id === methodId) { index = i; break; }
	}
	if (index === -1) return;
	var method = methods[index];
	if (action === 'edit') {
		openPaymentMethodModal(methodId);
		return;
	}
	if (action === 'toggle') {
		method.enabled = !method.enabled;
		if (!method.enabled) method.isDefault = false;
		if (method.enabled) {
			var hasDefault = methods.some(function (candidate) { return candidate.enabled && candidate.isDefault; });
			if (!hasDefault) method.isDefault = true;
		}
		commitPaymentMethods(method.enabled ? 'Payment method enabled.' : 'Payment method disabled.');
		return;
	}
	if (action === 'default') {
		if (!method.enabled) return;
		methods.forEach(function (candidate) { candidate.isDefault = false; });
		method.isDefault = true;
		commitPaymentMethods('Default payment method updated.');
		return;
	}
	if (action === 'up' || action === 'down') {
		var targetIndex = action === 'up' ? index - 1 : index + 1;
		if (targetIndex < 0 || targetIndex >= methods.length) return;
		var targetOrder = methods[targetIndex].displayOrder;
		methods[targetIndex].displayOrder = method.displayOrder;
		method.displayOrder = targetOrder;
		commitPaymentMethods('Payment method order updated.');
		return;
	}
	if (action === 'delete') {
		if (button.getAttribute('data-armed') !== '1') {
			button.setAttribute('data-armed', '1');
			button.textContent = 'Confirm delete';
			return;
		}
		methods.splice(index, 1);
		DB.invoicing.paymentMethods = normalizePaymentMethods(methods);
		saveDB();
		renderPaymentMethods();
		if (tool.notify) tool.notify('Payment method removed.', 'info');
	}
}

function paymentFieldHtml(key, label, options) {
	options = options || {};
	var value = paymentMethodDraft && paymentMethodDraft.method ? paymentMethodDraft.method[key] : '';
	var required = options.required ? ' <span class="cp-required">*</span>' : '';
	var help = options.help ? '<span class="cp-field-help">' + esc(options.help) + '</span>' : '';
	var control = '';
	if (options.textarea) {
		control = '<textarea class="cp-input cp-textarea" id="pm-' + key + '" data-payment-field="' + key + '" rows="' + (options.rows || 3) + '" placeholder="' + esc(options.placeholder || '') + '">' + esc(value) + '</textarea>';
	} else if (options.options) {
		var optionHtml = '';
		for (var i = 0; i < options.options.length; i++) {
			var option = options.options[i];
			var optionValue = typeof option === 'object' ? option.id : option;
			var optionLabel = typeof option === 'object' ? option.label : option;
			optionHtml += '<option value="' + esc(optionValue) + '"' + (optionValue === value ? ' selected' : '') + '>' + esc(optionLabel) + '</option>';
		}
		control = '<select class="cp-input cp-select" id="pm-' + key + '" data-payment-field="' + key + '">' + optionHtml + '</select>';
	} else {
		control = '<input type="' + (options.type || 'text') + '" class="cp-input" id="pm-' + key + '" data-payment-field="' + key + '" value="' + esc(value) + '"' +
			(options.placeholder ? ' placeholder="' + esc(options.placeholder) + '"' : '') +
			(options.maxlength ? ' maxlength="' + options.maxlength + '"' : '') +
			(options.list ? ' list="' + esc(options.list) + '"' : '') + '>';
	}
	return '<div class="cp-field' + (options.full || options.textarea ? ' cp-field-full' : '') + '">' +
		'<label class="cp-label" for="pm-' + key + '">' + esc(label) + required + '</label>' +
		control + help +
		'<span class="cp-field-error" data-payment-error="' + key + '"></span>' +
	'</div>';
}

function paymentAttachmentListHtml(method) {
	var attachments = normalizePaymentAttachments(method.attachments);
	if (!attachments.length) return '';
	var html = '<div class="cp-payment-attachment-list">';
	for (var i = 0; i < attachments.length; i++) {
		var attachment = attachments[i];
		var href = safePaymentAttachmentUrl(attachment.url);
		var name = esc(attachment.name);
		var fileBody = '<span class="cp-payment-attachment-icon">' + iconSvg('file') + '</span>' +
			'<span class="cp-payment-attachment-body"><span class="cp-payment-attachment-name">' +
			(href ? '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + name + '</a>' : name) +
			'</span><span class="cp-payment-attachment-meta">' + esc(paymentAttachmentMeta(attachment)) + '</span></span>';
		html += '<div class="cp-payment-attachment" data-payment-attachment-id="' + esc(attachment.id) + '">' +
			fileBody +
			'<button type="button" class="cp-btn cp-btn-sm cp-btn-danger" data-payment-attachment-remove="' + esc(attachment.id) + '">Remove</button>' +
		'</div>';
	}
	return html + '</div>';
}

function paymentAttachmentSectionHtml(method) {
	var attachments = normalizePaymentAttachments(method.attachments);
	// Keep generated ids stable for the remove buttons and for the saved draft.
	method.attachments = attachments;
	var canUpload = typeof tool.requestUpload === 'function';
	var html = '<div class="cp-field cp-field-full cp-payment-attachments-field">' +
		'<span class="cp-label">Attachments</span>' +
		'<span class="cp-field-help">Optional files such as a direct deposit form or void cheque. PDF, PNG, JPG or WebP, up to 10 MB each.</span>' +
		paymentAttachmentListHtml(method);
	if (canUpload) {
		html += '<div class="cp-payment-attachment-actions">' +
			'<button type="button" class="cp-btn cp-btn-sm" id="cp-payment-attachment-upload"' + (attachments.length >= PAYMENT_ATTACHMENT_LIMIT ? ' disabled' : '') + '>' + iconSvg('file') + 'Add attachment</button>' +
			'<span class="cp-payment-attachment-count">' + attachments.length + ' of ' + PAYMENT_ATTACHMENT_LIMIT + '</span>' +
		'</div>';
	} else {
		html += '<p class="cp-payment-upload-note">File uploads are not available in this tool. Enable the upload permission to add a direct deposit form.</p>';
	}
	return html + '</div>';
}

function paymentMethodFormHtml(method) {
	var type = method.type;
	var typeFields = '';
	if (type === 'bank-transfer') {
		var bankRegion = method.bankRegion || PAYMENT_BANK_REGION_DEFAULT;
		typeFields += '<div class="cp-field-row">' +
			paymentFieldHtml('bankRegion', 'Banking region', { required: true, options: PAYMENT_BANK_REGIONS, help: 'Choose this first. It decides which bank details are asked for.' }) +
			paymentFieldHtml('payeeName', 'Payee name', { required: true, placeholder: 'Name shown on the account' }) +
		'</div>' +
		'<div class="cp-field-row">' +
			paymentFieldHtml('bankName', 'Bank name', { placeholder: 'e.g. Royal Bank of Canada' }) +
			paymentFieldHtml('accountHolder', 'Account holder', { placeholder: 'Legal account holder' }) +
		'</div>';
		if (bankRegion === 'canada') {
			typeFields += '<div class="cp-field-row">' +
				paymentFieldHtml('accountNumber', 'Account number', { required: true, placeholder: 'Business account number' }) +
				paymentFieldHtml('transitNumber', 'Transit number', { required: true, placeholder: '5 digits, e.g. 00123', maxlength: 5 }) +
			'</div>' +
			'<div class="cp-field-row">' +
				paymentFieldHtml('institutionNumber', 'Institution number', { required: true, placeholder: '3 digits, e.g. 003', maxlength: 3 }) +
				paymentFieldHtml('designationNumber', 'Designation number', { placeholder: 'Optional', maxlength: 20, help: 'Some direct deposit forms call this the designation number.' }) +
			'</div>';
		} else if (bankRegion === 'united-states') {
			typeFields += '<div class="cp-field-row">' +
				paymentFieldHtml('accountNumber', 'Account number', { required: true, placeholder: 'Business account number' }) +
				paymentFieldHtml('routingNumber', 'Routing number (ABA)', { required: true, placeholder: '9 digits', maxlength: 9 }) +
			'</div>';
		} else if (bankRegion === 'europe') {
			typeFields += '<div class="cp-field-row">' +
				paymentFieldHtml('iban', 'IBAN', { required: true, placeholder: 'e.g. DE89 3704 0044 0532 0130 00', help: 'The account number used in most European countries.' }) +
				paymentFieldHtml('swift', 'SWIFT / BIC', { placeholder: 'e.g. COBADEFFXXX', help: 'Optional for some SEPA transfers; required for international wires.' }) +
			'</div>';
		} else if (bankRegion === 'united-kingdom') {
			typeFields += '<div class="cp-field-row">' +
				paymentFieldHtml('sortCode', 'Sort code', { required: true, placeholder: '6 digits, e.g. 12-34-56', maxlength: 8 }) +
				paymentFieldHtml('accountNumber', 'Account number', { required: true, placeholder: '8 digits', maxlength: 8 }) +
			'</div>' +
			paymentFieldHtml('iban', 'IBAN (optional)', { full: true, placeholder: 'For international transfers', help: 'Leave blank if clients only pay by UK domestic transfer.' });
		} else if (bankRegion === 'australia') {
			typeFields += '<div class="cp-field-row">' +
				paymentFieldHtml('bsb', 'BSB', { required: true, placeholder: '6 digits, e.g. 062-000', maxlength: 7 }) +
				paymentFieldHtml('accountNumber', 'Account number', { required: true, placeholder: 'Business account number' }) +
			'</div>';
		} else {
			typeFields += '<div class="cp-field-row">' +
				paymentFieldHtml('accountNumber', 'Account number', { placeholder: 'Business account number' }) +
				paymentFieldHtml('iban', 'IBAN (if used)', { placeholder: 'International bank account number' }) +
			'</div>' +
			paymentFieldHtml('swift', 'SWIFT / BIC', { full: true, placeholder: 'e.g. ROYCCAT2', help: 'Use this for international wires.' });
		}
		typeFields += paymentFieldHtml('branchAddress', 'Bank branch address', { full: true, placeholder: 'Street, city, state or province, postal code, country' });
	} else if (type === 'interac-e-transfer') {
		typeFields += '<div class="cp-field-row">' +
			paymentFieldHtml('payeeName', 'Payee name', { required: true, placeholder: 'Account holder name' }) +
			paymentFieldHtml('interacEmail', 'Interac email', { type: 'email', placeholder: 'billing@company.com' }) +
		'</div>' +
		'<div class="cp-field-row">' +
			paymentFieldHtml('interacPhone', 'Interac phone', { type: 'tel', placeholder: 'Phone registered with Interac' }) +
		'</div>';
	} else if (type === 'credit-card-link') {
		typeFields += paymentFieldHtml('paymentUrl', 'HTTPS payment link', {
			required: true, type: 'url', full: true, placeholder: 'https://pay.example.com/company',
			help: 'Use a public HTTPS payment page. Never store card numbers or CVV.'
		});
	} else if (type === 'cheque') {
		typeFields += paymentFieldHtml('chequePayableTo', 'Cheque payable to', { required: true, full: true, placeholder: 'Legal company name' });
	}
	typeFields += '<div class="cp-field-row">' +
		paymentFieldHtml('instructions', 'Payment instructions', { textarea: true, rows: 3, full: true, placeholder: 'How the client should pay, reference to include, and anything else they need.' }) +
		paymentFieldHtml('notes', 'Notes (optional)', { textarea: true, rows: 2, full: true, placeholder: 'Optional note shown with this payment method on invoices.' }) +
	'</div>';
	return '<div class="cp-payment-form-error" id="cp-payment-form-error" hidden></div>' +
		'<div class="cp-field-row">' +
			paymentFieldHtml('label', 'Method label', { required: true, placeholder: 'e.g. Bank transfer' }) +
			paymentFieldHtml('type', 'Method type', { required: true, options: PAYMENT_METHOD_TYPES }) +
		'</div>' +
		'<div class="cp-field-row">' +
			paymentFieldHtml('currency', 'Currency', { placeholder: 'CAD', maxlength: 3, list: 'pm-currency-list', help: 'Three-letter ISO code, e.g. CAD or USD.' }) +
			'<div class="cp-field"><label class="cp-label">Availability</label><div class="cp-payment-checkrow">' +
				'<label class="cp-checkbox-label"><input type="checkbox" data-payment-field="enabled" id="pm-enabled"' + (method.enabled ? ' checked' : '') + '> Enabled</label>' +
				'<label class="cp-checkbox-label"><input type="checkbox" data-payment-field="isDefault" id="pm-isDefault"' + (method.isDefault ? ' checked' : '') + '> Default</label>' +
			'</div><span class="cp-field-error" data-payment-error="isDefault"></span></div>' +
		'</div>' +
		typeFields +
		paymentAttachmentSectionHtml(method) +
		'<div class="cp-note cp-payment-security-note">Never store card numbers, CVV codes, online-banking passwords or Interac security answers. Only save the company\'s own payment details and instructions. Only attach documents you are authorized to keep.</div>' +
		'<datalist id="pm-currency-list"><option value="CAD"></option><option value="USD"></option><option value="EUR"></option><option value="GBP"></option><option value="AUD"></option><option value="NZD"></option><option value="CHF"></option><option value="JPY"></option><option value="INR"></option><option value="TRY"></option></datalist>';
}

function collectPaymentMethodModalFields() {
	if (!paymentMethodDraft) return;
	var body = el('cp-modal-body');
	if (!body) return;
	body.querySelectorAll('[data-payment-field]').forEach(function (input) {
		var key = input.getAttribute('data-payment-field');
		paymentMethodDraft.method[key] = input.type === 'checkbox' ? input.checked : input.value;
	});
}

function isAllowedPaymentAttachment(uploadedFile) {
	var fileType = String(uploadedFile.type || '').toLowerCase();
	if (fileType) {
		return fileType === 'application/pdf' || fileType === 'image/png' || fileType === 'image/jpeg' || fileType === 'image/webp';
	}
	return /\.(pdf|png|jpe?g|webp)$/i.test(String(uploadedFile.name || '').toLowerCase());
}

function uploadPaymentAttachment() {
	if (isReadOnly || !paymentMethodDraft) return;
	if (typeof tool.requestUpload !== 'function') {
		if (tool.notify) tool.notify('Uploads are not enabled - set allowUpload: yes in the field settings.', 'warning');
		return;
	}
	var currentAttachments = normalizePaymentAttachments(paymentMethodDraft.method.attachments);
	if (currentAttachments.length >= PAYMENT_ATTACHMENT_LIMIT) {
		if (tool.notify) tool.notify('You can attach up to ' + PAYMENT_ATTACHMENT_LIMIT + ' files.', 'warning');
		return;
	}
	var uploadDraft = paymentMethodDraft;
	tool.requestUpload('.pdf,.png,.jpg,.jpeg,.webp', function(uploadError, uploadedFile) {
		if (uploadError) {
			if (tool.notify) tool.notify('Attachment upload failed: ' + uploadError, 'error');
			return;
		}
		if (!uploadedFile || !uploadedFile.url) {
			if (tool.notify) tool.notify('No attachment file selected.', 'warning');
			return;
		}
		if (paymentMethodDraft !== uploadDraft || !el('cp-modal-overlay') || !el('cp-modal-overlay').classList.contains('open')) return;
		if (uploadedFile.size && uploadedFile.size > PAYMENT_ATTACHMENT_MAX_BYTES) {
			if (tool.notify) tool.notify('Each attachment must be 10 MB or smaller.', 'warning');
			return;
		}
		if (!isAllowedPaymentAttachment(uploadedFile)) {
			if (tool.notify) tool.notify('Use a PDF, PNG, JPG or WebP file.', 'warning');
			return;
		}
		collectPaymentMethodModalFields();
		paymentMethodDraft.method.attachments = normalizePaymentAttachments(paymentMethodDraft.method.attachments);
		paymentMethodDraft.method.attachments.push({
			id: newId('pa'),
			name: String(uploadedFile.name || '').trim().slice(0, 180) || 'Attachment',
			url: String(uploadedFile.url || '').trim(),
			type: String(uploadedFile.type || '').toLowerCase(),
			size: Number(uploadedFile.size) || 0,
			uploadedAt: new Date().toISOString()
		});
		renderPaymentMethodForm();
		if (tool.notify) tool.notify('Attachment added - save the payment method to keep it.', 'success');
	});
}

function removePaymentAttachment(attachmentId) {
	if (isReadOnly || !paymentMethodDraft) return;
	collectPaymentMethodModalFields();
	var attachments = normalizePaymentAttachments(paymentMethodDraft.method.attachments);
	paymentMethodDraft.method.attachments = attachments.filter(function (attachment) { return attachment.id !== attachmentId; });
	renderPaymentMethodForm();
	if (tool.notify) tool.notify('Attachment removed - save the payment method to keep the change.', 'info');
}

function renderPaymentMethodForm() {
	var body = el('cp-modal-body');
	if (!body || !paymentMethodDraft) return;
	body.innerHTML = paymentMethodFormHtml(paymentMethodDraft.method);
	var typeSelect = el('pm-type');
	if (typeSelect) {
		typeSelect.addEventListener('change', function () {
			var previousType = paymentMethodDraft.method.type;
			var previousLabel = paymentMethodDraft.method.label;
			collectPaymentMethodModalFields();
			paymentMethodDraft.method.type = this.value;
			if (!previousLabel || previousLabel === paymentMethodTypeLabel(previousType)) {
				paymentMethodDraft.method.label = paymentMethodTypeLabel(this.value);
			}
			renderPaymentMethodForm();
		});
	}
	var enabled = el('pm-enabled');
	if (enabled) {
		enabled.addEventListener('change', function () {
			var defaultBox = el('pm-isDefault');
			if (!this.checked && defaultBox) defaultBox.checked = false;
		});
	}
	var currency = el('pm-currency');
	if (currency) {
		currency.addEventListener('input', function () {
			this.value = this.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3);
		});
	}
	var bankRegionSelect = el('pm-bankRegion');
	if (bankRegionSelect) {
		bankRegionSelect.addEventListener('change', function () {
			collectPaymentMethodModalFields();
			paymentMethodDraft.method.bankRegion = this.value;
			renderPaymentMethodForm();
		});
	}
	var attachmentUpload = el('cp-payment-attachment-upload');
	if (attachmentUpload) attachmentUpload.addEventListener('click', uploadPaymentAttachment);
	body.querySelectorAll('[data-payment-attachment-remove]').forEach(function (button) {
		button.addEventListener('click', function () {
			removePaymentAttachment(this.getAttribute('data-payment-attachment-remove'));
		});
	});
	var labelInput = el('pm-label');
	if (labelInput) labelInput.focus();
}

function openPaymentMethodModal(methodId) {
	var existing = methodId ? findPaymentMethod(methodId) : null;
	paymentMethodDraft = {
		isNew: !existing,
		method: existing ? Object.assign({}, existing) : paymentMethodDefaults()
	};
	if (!existing) {
		paymentMethodDraft.method.displayOrder = paymentMethods().length;
		paymentMethodDraft.method.enabled = true;
		paymentMethodDraft.method.isDefault = paymentMethods().filter(function (method) { return method.enabled; }).length === 0;
	}
	el('cp-modal-title').textContent = existing ? 'Edit payment method' : 'Add payment method';
	el('cp-modal-save').textContent = existing ? 'Save method' : 'Add method';
	renderPaymentMethodForm();
	modalCb = function () { return savePaymentMethodFromModal(); };
	el('cp-modal-overlay').classList.add('open');
}

function isValidEmail(value) {
	return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function isValidHttpsUrl(value) {
	try {
		var url = new URL(String(value || '').trim());
		return url.protocol === 'https:';
	} catch (error) {
		return false;
	}
}

function isValidIban(value) {
	var iban = String(value || '').replace(/[\s-]/g, '').toUpperCase();
	if (!/^[A-Z]{2}[0-9A-Z]{13,32}$/.test(iban)) return false;
	var rearranged = iban.slice(4) + iban.slice(0, 4);
	var remainder = 0;
	for (var i = 0; i < rearranged.length; i++) {
		var code = rearranged.charCodeAt(i);
		var numeric = code >= 65 ? code - 55 : code - 48;
		if (numeric < 0 || numeric > 35) return false;
		var digits = String(numeric);
		for (var d = 0; d < digits.length; d++) remainder = (remainder * 10 + Number(digits.charAt(d))) % 97;
	}
	return remainder === 1;
}

function isValidSwift(value) {
	return /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test(String(value || '').trim().toUpperCase());
}

function paymentDigits(value) {
	return String(value || '').replace(/[\s-]/g, '');
}

function hasPaymentDigits(value, length) {
	return new RegExp('^\\d{' + length + '}$').test(paymentDigits(value));
}

function isValidUsRoutingNumber(value) {
	var digits = paymentDigits(value);
	if (!/^\d{9}$/.test(digits)) return false;
	var sum = 3 * (Number(digits.charAt(0)) + Number(digits.charAt(3)) + Number(digits.charAt(6))) +
		7 * (Number(digits.charAt(1)) + Number(digits.charAt(4)) + Number(digits.charAt(7))) +
		(Number(digits.charAt(2)) + Number(digits.charAt(5)) + Number(digits.charAt(8)));
	return sum % 10 === 0;
}

function paymentMethodValidationErrors(method) {
	var errors = {};
	var label = String(method.label || '').trim();
	if (!label) errors.label = 'Enter a label for this payment method.';
	var validType = false;
	for (var i = 0; i < PAYMENT_METHOD_TYPES.length; i++) {
		if (PAYMENT_METHOD_TYPES[i].id === method.type) validType = true;
	}
	if (!validType) errors.type = 'Choose a payment method type.';
	if (!/^[A-Z]{3}$/.test(String(method.currency || '').trim().toUpperCase())) {
		errors.currency = 'Use a three-letter currency code such as CAD.';
	}
	if (method.type === 'interac-e-transfer' && String(method.interacEmail || '').trim() && !isValidEmail(method.interacEmail)) {
		errors.interacEmail = 'Enter a valid email address.';
	}
	if (method.type === 'credit-card-link' && String(method.paymentUrl || '').trim() && !isValidHttpsUrl(method.paymentUrl)) {
		errors.paymentUrl = 'Use a full HTTPS payment link, for example https://pay.example.com/company.';
	}
	var bankRegion = validPaymentBankRegion(method.bankRegion);
	if (method.type === 'bank-transfer') {
		if (!bankRegion) {
			errors.bankRegion = 'Choose the banking region for this account.';
		} else {
			if ((bankRegion === 'europe' || bankRegion === 'united-kingdom' || bankRegion === 'other') && String(method.iban || '').trim() && !isValidIban(method.iban)) {
				errors.iban = 'Enter a valid IBAN.';
			}
			if ((bankRegion === 'europe' || bankRegion === 'other') && String(method.swift || '').trim() && !isValidSwift(method.swift)) {
				errors.swift = 'Enter a valid SWIFT / BIC code.';
			}
			if (bankRegion === 'united-states' && String(method.routingNumber || '').trim() && !isValidUsRoutingNumber(method.routingNumber)) {
				errors.routingNumber = 'Enter a valid 9-digit ABA routing number.';
			}
			if (bankRegion === 'canada' && String(method.transitNumber || '').trim() && !hasPaymentDigits(method.transitNumber, 5)) {
				errors.transitNumber = 'Enter the 5-digit transit number.';
			}
			if (bankRegion === 'canada' && String(method.institutionNumber || '').trim() && !hasPaymentDigits(method.institutionNumber, 3)) {
				errors.institutionNumber = 'Enter the 3-digit institution number.';
			}
			if (bankRegion === 'united-kingdom' && String(method.sortCode || '').trim() && !hasPaymentDigits(method.sortCode, 6)) {
				errors.sortCode = 'Enter the 6-digit sort code.';
			}
			if (bankRegion === 'australia' && String(method.bsb || '').trim() && !hasPaymentDigits(method.bsb, 6)) {
				errors.bsb = 'Enter the 6-digit BSB.';
			}
		}
	}
	if (method.enabled) {
		if (method.type === 'bank-transfer') {
			if (!String(method.payeeName || '').trim()) errors.payeeName = 'Enter the payee name.';
			if (!bankRegion) {
				// The region error above explains what to fix.
			} else if (bankRegion === 'canada') {
				if (!String(method.accountNumber || '').trim()) errors.accountNumber = 'Enter the account number.';
				if (!String(method.transitNumber || '').trim()) errors.transitNumber = 'Enter the 5-digit transit number.';
				if (!String(method.institutionNumber || '').trim()) errors.institutionNumber = 'Enter the 3-digit institution number.';
			} else if (bankRegion === 'united-states') {
				if (!String(method.accountNumber || '').trim()) errors.accountNumber = 'Enter the account number.';
				if (!String(method.routingNumber || '').trim()) errors.routingNumber = 'Enter the 9-digit ABA routing number.';
			} else if (bankRegion === 'europe') {
				if (!String(method.iban || '').trim()) errors.iban = 'Enter the IBAN.';
			} else if (bankRegion === 'united-kingdom') {
				if (!String(method.sortCode || '').trim()) errors.sortCode = 'Enter the 6-digit sort code.';
				if (!String(method.accountNumber || '').trim()) errors.accountNumber = 'Enter the account number.';
			} else if (bankRegion === 'australia') {
				if (!String(method.bsb || '').trim()) errors.bsb = 'Enter the 6-digit BSB.';
				if (!String(method.accountNumber || '').trim()) errors.accountNumber = 'Enter the account number.';
			} else if (!String(method.accountNumber || '').trim() && !String(method.iban || '').trim()) {
				errors.accountNumber = 'Enter an account number or an IBAN.';
			}
		} else if (method.type === 'interac-e-transfer') {
			if (!String(method.payeeName || '').trim()) errors.payeeName = 'Enter the Interac payee name.';
			if (!String(method.interacEmail || '').trim() && !String(method.interacPhone || '').trim()) {
				errors.interacEmail = 'Enter an Interac email or phone number.';
			}
		} else if (method.type === 'credit-card-link') {
			if (!String(method.paymentUrl || '').trim()) errors.paymentUrl = 'Enter the HTTPS payment link.';
		} else if (method.type === 'cheque') {
			if (!String(method.chequePayableTo || '').trim()) errors.chequePayableTo = 'Enter who the cheque is payable to.';
		} else if (!String(method.instructions || '').trim()) {
			errors.instructions = 'Add payment instructions.';
		}
	}
	if (method.isDefault && !method.enabled) errors.isDefault = 'A default method must be enabled.';
	return errors;
}

function showPaymentMethodErrors(errors) {
	var body = el('cp-modal-body');
	if (!body) return;
	body.querySelectorAll('[data-payment-field]').forEach(function (input) { input.classList.remove('is-invalid'); });
	body.querySelectorAll('[data-payment-error]').forEach(function (span) { span.textContent = ''; });
	var keys = Object.keys(errors);
	var summary = el('cp-payment-form-error');
	if (summary) {
		summary.hidden = !keys.length;
		summary.textContent = keys.length ? 'Fix the highlighted fields before saving.' : '';
	}
	keys.forEach(function (key) {
		var input = body.querySelector('[data-payment-field="' + key + '"]');
		if (input) input.classList.add('is-invalid');
		var errorNode = body.querySelector('[data-payment-error="' + key + '"]');
		if (errorNode) errorNode.textContent = errors[key];
	});
	var firstInvalid = body.querySelector('.is-invalid');
	if (firstInvalid) firstInvalid.focus();
}

function savePaymentMethodFromModal() {
	if (!paymentMethodDraft) return false;
	if (isReadOnly) return false;
	collectPaymentMethodModalFields();
	var method = paymentMethodDraft.method;
	var errors = paymentMethodValidationErrors(method);
	if (Object.keys(errors).length) {
		showPaymentMethodErrors(errors);
		return false;
	}
	for (var i = 0; i < PAYMENT_METHOD_STRING_FIELDS.length; i++) {
		var key = PAYMENT_METHOD_STRING_FIELDS[i];
		method[key] = String(method[key] === undefined || method[key] === null ? '' : method[key]).trim();
	}
	method.label = String(method.label || '').trim() || paymentMethodTypeLabel(method.type);
	method.currency = validPaymentCurrency(method.currency);
	if (method.type === 'bank-transfer') method.bankRegion = inferPaymentBankRegion(method);
	method.attachments = normalizePaymentAttachments(method.attachments);
	method.enabled = !!method.enabled;
	method.isDefault = !!method.isDefault;
	method.updatedAt = new Date().toISOString();
	var methods = paymentMethods();
	if (paymentMethodDraft.isNew) {
		method.displayOrder = methods.length;
		methods.push(method);
	} else {
		for (var m = 0; m < methods.length; m++) {
			if (methods[m].id === method.id) { methods[m] = method; break; }
		}
	}
	// The method the user just marked as default wins over any earlier default.
	if (method.enabled && method.isDefault) {
		methods.forEach(function (candidate) {
			if (candidate.id !== method.id) candidate.isDefault = false;
		});
	}
	DB.invoicing.paymentMethods = normalizePaymentMethods(methods);
	saveDB();
	renderPaymentMethods();
	if (tool.notify) tool.notify('Payment method saved.', 'success');
	return true;
}

/* ── Invoicing ── */
function renderInvoicing() {
	if (!DB.invoicing) DB.invoicing = { paymentInstructions: '', invoiceFooterNote: '', logoUrl: '', logoName: '', paymentMethods: [] };
	renderInvoiceSummary();
	renderPaymentMethods();
	renderFieldGroup('invoice-payment');
	renderFieldGroup('invoice-footer');
	renderInvoiceLogoField();
}

function readInvoicing() {
	// Invoicing is edited through its cards; legacy inputs may still exist.
	if (!el('f-invoice-payment')) return;
	if (!DB.invoicing) DB.invoicing = { paymentInstructions: '', invoiceFooterNote: '', logoUrl: '', logoName: '', paymentMethods: [] };
	DB.invoicing.paymentInstructions = val('f-invoice-payment');
	DB.invoicing.invoiceFooterNote = val('f-invoice-footer').slice(0, 160);
}

function renderInvoiceSummary() {
	var container = el('cp-invoice-summary');
	if (!container) return;
	var legalName = DB.basicInfo.legalName || '';
	var billingEmail = DB.billingAddress.email || '';
	var emailTarget = 'billing';
	if (!billingEmail && DB.headquarters.email) {
		billingEmail = DB.headquarters.email;
		emailTarget = 'headquarters';
	}
	var taxParts = [];
	for (var i = 0; i < (DB.salesTaxDefinitions || []).length; i++) {
		var tax = DB.salesTaxDefinitions[i];
		if (!tax || (!tax.name && !tax.taxNumber)) continue;
		taxParts.push((tax.name || 'Tax') + (tax.taxNumber ? ' ' + tax.taxNumber : ''));
	}
	var rows = [
		{ label: 'Legal name', value: legalName, target: 'basic' },
		{ label: 'Billing email', value: billingEmail, target: emailTarget },
		{ label: 'Tax numbers', value: taxParts.join(', '), target: 'taxes' }
	];
	var html = '<div class="cp-invoice-summary-head">' + iconSvg('receipt') + '<span>What invoices use</span></div>';
	for (var r = 0; r < rows.length; r++) {
		html += '<div class="cp-invoice-summary-row">' +
			'<span class="cp-invoice-summary-label">' + esc(rows[r].label) + '</span>' +
			'<span class="cp-invoice-summary-value' + (rows[r].value ? '' : ' is-empty') + '">' + esc(rows[r].value || 'Not set') + '</span>' +
			'<button type="button" class="cp-linkbtn" data-goto-section="' + rows[r].target + '">Open</button>' +
			'</div>';
	}
	html += '<p class="cp-invoice-summary-note">Read from Basic Information, Billing Address and Sales Tax. Nothing is copied.</p>';
	container.innerHTML = html;
}

function renderInvoiceLogoField() {
	var field = el('cp-invoice-logo-field');
	if (!field) return;
	var assets = Array.isArray(DB.brandAssets) ? DB.brandAssets : [];
	var logoAsset = invoiceLogoAsset();
	var html = '';
	if (logoAsset) {
		html += '<div class="cp-logo-preview" id="cp-invoice-logo-preview">' +
			'<img id="cp-invoice-logo-img" src="' + esc(logoAsset.url) + '" alt="Invoice image preview">' +
			'<span class="cp-logo-fallback">Preview unavailable - the image link did not load.</span>' +
			'<span class="cp-logo-meta"><strong>' + esc(logoAsset.name || 'Invoice image') + '</strong>' +
			'<span class="cp-logo-note">' + esc(logoAsset.kind || 'Shared library image') + ' - printed on invoices</span></span>' +
			'</div>';
	} else {
		html += '<div class="cp-logo-preview cp-invoice-logo-empty" id="cp-invoice-logo-preview">' +
			'<span class="cp-logo-empty-icon">' + iconSvg('receipt') + '</span>' +
			'<span class="cp-logo-meta"><strong>No invoice image</strong><span class="cp-logo-note">Choose an image from the shared library.</span></span>' +
			'</div>';
	}
	if (assets.length) {
		html += '<div class="cp-invoice-logo-picker">' +
			'<label class="cp-label" for="f-invoice-logo-asset">Library image</label>' +
			'<select class="cp-input cp-select" id="f-invoice-logo-asset"' + (isReadOnly ? ' disabled' : '') + '>' +
				'<option value="__none__"' + (!logoAsset ? ' selected' : '') + '>No invoice image</option>' +
				assets.map(function(asset) {
					var optionLabel = (asset.name || 'Untitled image') + (asset.kind ? ' - ' + asset.kind : '');
					return '<option value="' + esc(asset.id) + '"' + (logoAsset && String(logoAsset.id) === String(asset.id) ? ' selected' : '') + '>' + esc(optionLabel) + '</option>';
				}).join('') +
			'</select>' +
			'<button type="button" class="cp-btn cp-btn-sm" data-goto-section="mission">Manage library</button>' +
		'</div>';
	} else {
		html += '<div class="cp-logo-actions"><button type="button" class="cp-btn cp-btn-sm" data-goto-section="mission">Add an image in Brand &amp; Positioning</button></div>';
	}
	html += '<span class="cp-field-help">' + (assets.length
		? 'One image from the shared library. Extra invoice images and placements are managed by the invoice tool.'
		: 'The shared image library is empty. Add the company logo first.') + '</span>';
	field.innerHTML = html;
	var logoImage = el('cp-invoice-logo-img');
	if (logoImage) {
		logoImage.addEventListener('error', function() {
			var preview = el('cp-invoice-logo-preview');
			if (preview) preview.classList.add('is-broken');
		});
	}
}

function setInvoiceLogoAsset(assetId) {
	if (!DB.invoicing) DB.invoicing = { paymentInstructions: '', invoiceFooterNote: '', logoUrl: '', logoName: '', paymentMethods: [] };
	if (assetId === '__none__' || !assetId) {
		DB.invoicing.logos = [];
		DB.invoicing.logoUrl = '';
		DB.invoicing.logoName = '';
		saveDB();
		renderBrandAssets();
		renderInvoiceLogoField();
		if (tool.notify) tool.notify('Invoice image removed.', 'info');
		return;
	}
	var brandAsset = brandAssetById(assetId);
	if (!brandAsset) {
		if (tool.notify) tool.notify('That image is not in the library anymore.', 'warning');
		return;
	}
	if (!Array.isArray(DB.invoicing.logos)) DB.invoicing.logos = [];
	var primaryIndex = invoicePrimaryLogoIndex();
	if (primaryIndex === -1 && DB.invoicing.logos.length) primaryIndex = 0;
	if (primaryIndex === -1) {
		DB.invoicing.logos.push(updateInvoiceLogoEntryFromAsset({}, brandAsset, true));
	} else {
		if (!DB.invoicing.logos[primaryIndex] || typeof DB.invoicing.logos[primaryIndex] !== 'object') {
			DB.invoicing.logos[primaryIndex] = {};
		}
		updateInvoiceLogoEntryFromAsset(DB.invoicing.logos[primaryIndex], brandAsset, true);
		DB.invoicing.logos[primaryIndex].enabled = true;
	}
	syncInvoiceLogoCompatibility();
	saveDB();
	renderBrandAssets();
	renderInvoiceLogoField();
	if (tool.notify) tool.notify('Invoice image saved.', 'success');
}

/* ── Geographic Coverage ── */
function renderGeographic() {
	var g = DB.geographicCoverage;
	renderFieldGroup('geographic-coverage');
	setVal('f-geo-countries', g.countries);
	setVal('f-geo-states', g.states);
	setVal('f-geo-cities', g.cities);
	setVal('f-geo-excluded', g.excluded);
	setVal('f-geo-notes', g.notes);
}
function readGeographic() {
	if (!el('f-geo-countries')) return;
	var g = DB.geographicCoverage;
	g.countries = val('f-geo-countries');
	g.states = val('f-geo-states');
	g.cities = val('f-geo-cities');
	g.excluded = val('f-geo-excluded');
	g.notes = val('f-geo-notes');
}

/* ── Contacts ── */
function renderContacts() {
	renderFieldGroup('primary-contact');
	renderRecordList('contacts');
}
function readPrimaryContact() {
	var p = DB.contacts.primary;
	if (!el('f-primary-name')) return;
	p.name = val('f-primary-name');
	p.title = val('f-primary-title');
	p.email = val('f-primary-email');
	p.phone = val('f-primary-phone');
	p.linkedin = val('f-primary-linkedin');
}
function addContact() {
	addRecordItem('contacts');
}
function removeContact(idx) {
	removeRecordItem('contacts', idx);
}

/* ── Weblinks ── */
function renderWeblinks() {
	renderFieldGroup('weblink-channels');
	renderFieldGroup('weblink-social');
	renderRecordList('othersocial');
	renderRecordList('otherweb');
	renderCompanyResearch();
}
function readWeblinks() {
	// Weblinks are edited through their cards; legacy inputs may still exist.
	if (!el('f-wl-website')) return;
	var w = DB.weblinks;
	w.website = val('f-wl-website');
	w.email = val('f-wl-email');
	w.linkedin = val('f-wl-linkedin');
	w.facebook = val('f-wl-facebook');
	w.instagram = val('f-wl-instagram');
	w.twitter = val('f-wl-twitter');
	w.youtube = val('f-wl-youtube');
	w.tiktok = val('f-wl-tiktok');
	w.whatsapp = val('f-wl-whatsapp');
}
function addOtherSocial() {
	addRecordItem('othersocial');
}
function removeOtherSocial(idx) {
	removeRecordItem('othersocial', idx);
}
function addOtherWeb() {
	addRecordItem('otherweb');
}
function removeOtherWeb(idx) {
	removeRecordItem('otherweb', idx);
}

/* ── Industry ── */
function renderIndustry() {
	renderFieldGroup('industry-classification');
	renderFieldGroup('industry-codes');
	updateIndustryReadout();
	renderRecordList('capabilities');
}
function readIndustry() {
	var o = DB.industryOps;
	if (el('f-industry-sub')) o.subIndustries = val('f-industry-sub');
	if (el('f-industry-specializations')) o.specializations = val('f-industry-specializations');
	if (el('f-unspsc')) o.unscspCodes = val('f-unspsc');
	if (el('f-naics')) o.naicsCodes = val('f-naics');
	if (el('f-otherkeywords')) o.otherKeywords = val('f-otherkeywords');
}

function renderCapabilities() {
	renderRecordList('capabilities');
}
function addCapability() {
	addRecordItem('capabilities');
}
function removeCapability(idx) {
	removeRecordItem('capabilities', idx);
}

/* ── Documents / Certificates ── */
function renderDocuments() {
	renderRecordList('certs');
}
function addCert() {
	addRecordItem('certs');
}
function removeCert(idx) {
	removeRecordItem('certs', idx);
}

/* ── Reference Letters ── */
function renderRefLetters() {
	renderRecordList('refletters');
}
function addRefLetter() {
	addRecordItem('refletters');
}
function removeRefLetter(idx) {
	removeRecordItem('refletters', idx);
}

/* ── Assets: Owned ── */
function renderAssetsOwned() {
	renderRecordList('assets-owned');
}
function addAssetOwned() {
	addRecordItem('assets-owned');
}
function removeAssetOwned(idx) {
	removeRecordItem('assets-owned', idx);
}

/* ── Assets: Partner ── */
function renderAssetsPartner() {
	renderRecordList('assets-partner');
}
function addAssetPartner() {
	addRecordItem('assets-partner');
}
function removeAssetPartner(idx) {
	removeRecordItem('assets-partner', idx);
}

/* ── Human Resources ── */
function renderHR() {
	renderRecordList('hr');
}
function addHR() {
	addRecordItem('hr');
}
function removeHR(idx) {
	removeRecordItem('hr', idx);
}
function addSkill(hrIdx) {
	// Skills are edited inside the staff card; this keeps the old action harmless.
	openRecordEditor('hr', hrIdx);
	addRecordSkill();
}
function removeSkill(hrIdx, skillIdx) {
	openRecordEditor('hr', hrIdx);
	removeRecordSkill(skillIdx);
}

/* ── Financials ── */
function renderFinancials() {
	renderRecordList('revenues');
	renderFieldGroup('financial-position');
}
function readFinancialsSummary() {
	if (!el('f-currentAssets')) return;
	DB.financials.currentAssets = val('f-currentAssets');
	DB.financials.currentLiabilities = val('f-currentLiabilities');
	DB.financials.workingCapital = val('f-workingCapital');
}
function addRevenue() {
	addRecordItem('revenues');
}
function removeRevenue(idx) {
	removeRecordItem('revenues', idx);
}

/* ── Reference Projects ── */
function renderProjects() {
	renderRecordList('projects');
}
function addProject() {
	addRecordItem('projects');
}
function removeProject(idx) {
	removeRecordItem('projects', idx);
}

/* ── Progress ── */
function sectionProgress(sectionId) {
	var done = 0;
	var total = 0;
	function need(value) { total++; if (value && String(value).trim()) done++; }
	function needList(list) { total++; if (list && list.length > 0) done++; }

	switch (sectionId) {
		case 'basic':
			need(DB.basicInfo.legalName);
			need(DB.industryOps.primaryIndustry);
			need(DB.basicInfo.companyType);
			break;
		case 'mission':
			need(DB.mission.mission);
			need(DB.mission.about);
			break;
		case 'industry':
			need(DB.industryOps.subIndustries);
			needList(DB.industryOps.capabilities);
			break;
		case 'headquarters':
			need(DB.headquarters.address);
			need(DB.headquarters.city);
			need(DB.headquarters.country);
			need(DB.headquarters.email);
			break;
		case 'offices':
			needList(DB.otherOffices);
			break;
		case 'billing':
			if (DB.billingAddress.sameAsHQ !== false) {
				need(DB.headquarters.address || DB.headquarters.email);
			} else {
				need(DB.billingAddress.address);
				need(DB.billingAddress.email);
			}
			break;
		case 'geographic':
			need(DB.geographicCoverage.countries);
			need(DB.geographicCoverage.cities);
			break;
		case 'contacts':
			need(DB.contacts.primary.name);
			need(DB.contacts.primary.email);
			break;
		case 'weblinks':
			need(DB.weblinks.website);
			need(DB.weblinks.email);
			break;
		case 'taxes':
			needList(DB.salesTaxDefinitions);
			break;
		case 'invoicing':
			// Optional section: it never blocks profile completeness.
			break;
		case 'financials':
			needList(DB.financials.annualRevenues);
			need(DB.financials.currentAssets);
			break;
		case 'documents':
			needList(DB.documents.certificates);
			break;
		case 'refletters':
			needList(DB.referenceLetters);
			break;
		case 'assets-owned':
			needList(DB.assets.owned);
			break;
		case 'assets-partner':
			needList(DB.assets.partnerAccessible);
			break;
		case 'hr':
			needList(DB.humanResources.staffCapabilities);
			break;
		case 'projects':
			needList(DB.referenceProjects);
			break;
	}
	return { done: done, total: total, complete: total > 0 && done === total };
}

function updateCompletion() {
	var totalSections = 0;
	var completeSections = 0;
	for (var i = 0; i < SECTIONS.length; i++) {
		var section = SECTIONS[i];
		var progress = sectionProgress(section.id);
		var stateEl = el('cp-state-' + section.id);
		if (section.id === 'research') {
			if (stateEl) { stateEl.textContent = 'Research data'; stateEl.className = 'cp-section-state'; }
			continue;
		}
		if (stateEl) {
			if (progress.total === 0) {
				stateEl.textContent = 'Optional';
				stateEl.className = 'cp-section-state optional';
			} else {
				stateEl.textContent = progress.complete ? 'Complete' : (progress.done + ' of ' + progress.total);
				stateEl.className = 'cp-section-state' + (progress.complete ? ' complete' : '');
			}
		}
		if (!isSectionVisible(section.id)) continue;
		if (progress.total === 0) continue;
		totalSections++;
		if (progress.complete) completeSections++;
	}
	var customSections = (DB.profile && DB.profile.customSections) || [];
	for (var c = 0; c < customSections.length; c++) {
		var customSection = customSections[c];
		var customFields = customSection.fields || [];
		var filledFields = 0;
		for (var f = 0; f < customFields.length; f++) {
			if (String(customFields[f].value || '').trim()) filledFields++;
		}
		totalSections++;
		if (customFields.length && filledFields === customFields.length) completeSections++;
	}
	var pct = totalSections ? Math.round((completeSections / totalSections) * 100) : 0;
	var ring = el('cp-completion-ring');
	if (ring) ring.style.background = 'conic-gradient(var(--cp-accent) ' + pct + '%, var(--cp-line) ' + pct + '%)';
	var pctEl = el('cp-completion-pct');
	if (pctEl) pctEl.textContent = pct + '%';
	var countEl = el('cp-completion-count');
	if (countEl) countEl.textContent = completeSections + ' of ' + totalSections;
}

function updateHeaderName() {
	var nameEl = el('cp-org-name-display');
	var name = DB.basicInfo.legalName || DB.basicInfo.tradeName || 'Untitled company';
	if (nameEl) nameEl.textContent = name;
}

function updateBadges() {
	var counts = {
		'taxes': DB.salesTaxDefinitions.length,
		'offices': DB.otherOffices.length,
		'documents': (DB.documents.certificates || []).length,
		'refletters': (DB.referenceLetters || []).length,
		'assets-owned': (DB.assets.owned || []).length,
		'assets-partner': (DB.assets.partnerAccessible || []).length,
		'hr': (DB.humanResources.staffCapabilities || []).length,
		'projects': (DB.referenceProjects || []).length,
		'capabilities': (DB.industryOps.capabilities || []).length,
		'contacts': (DB.contacts.others || []).length,
		'revenues': (DB.financials.annualRevenues || []).length,
		'othersocial': (DB.weblinks.otherSocials || []).length,
		'otherweb': (DB.weblinks.otherWebSources || []).length
	};
	Object.keys(counts).forEach(function(key) {
		var countEl = document.getElementById('cp-' + key + '-count');
		if (countEl) countEl.textContent = counts[key] ? counts[key] + (counts[key] === 1 ? ' item' : ' items') : '';
	});
	buildNav();
	updateCompletion();
}

/* ── Global Event Delegation ── */
document.getElementById('app').addEventListener('click', function(e) {
	var researchLinkButton = e.target.closest('[data-research-link]');
	if (researchLinkButton) {
		if (!isReadOnly) runCompanyResearch(researchLinkButton.getAttribute('data-research-link'));
		return;
	}
	var researchButton = e.target.closest('[data-research-action]');
	if (researchButton) {
		if (!isReadOnly) handleResearchAction(researchButton);
		return;
	}
	var copyButton = e.target.closest('[data-copy-action]');
	if (copyButton) {
		if (!isReadOnly) {
			var copyAction = copyButton.getAttribute('data-copy-action');
			if (copyAction === 'generate') openBrandCopyPromptModal('');
			else if (copyAction === 'generate-block') openBrandCopyPromptModal(copyButton.getAttribute('data-copy-block'));
		}
		return;
	}
	var websiteImageButton = e.target.closest('[data-website-image-action]');
	if (websiteImageButton) {
		if (!isReadOnly) handleWebsiteImageAction(websiteImageButton);
		return;
	}
	var brandButton = e.target.closest('[data-brand-action]');
	if (brandButton) {
		if (!isReadOnly) handleBrandAction(brandButton);
		return;
	}
	var recordButton = e.target.closest('[data-record-action]');
	if (recordButton) {
		if (!isReadOnly) handleRecordAction(recordButton);
		return;
	}
	var identityLogoButton = e.target.closest('[data-identity-logo-action]');
	if (identityLogoButton) {
		if (!isReadOnly) handleIdentityLogoAction(identityLogoButton);
		return;
	}
	var groupButton = e.target.closest('[data-group-action]');
	if (groupButton) {
		if (!isReadOnly) handleGroupAction(groupButton);
		return;
	}
	if (isReadOnly) return;

	var target = e.target;
	var actionBtn = target.closest('[data-action]');
	var action = target.getAttribute('data-action') || (actionBtn ? actionBtn.getAttribute('data-action') : null);
	if (!action) return;

	var btn = target.closest('[data-action]');
	var idx = parseInt(btn ? btn.getAttribute('data-idx') : '', 10);
	var hrIdx = parseInt(btn ? btn.getAttribute('data-hr-idx') : '', 10);
	var skillIdx = parseInt(btn ? btn.getAttribute('data-skill-idx') : '', 10);

	switch (action) {
		case 'add-tax': addTax(); break;
		case 'remove-tax': removeTax(idx); break;
		case 'add-office': addOffice(); break;
		case 'remove-office': removeOffice(idx); break;
		case 'add-contact': addContact(); break;
		case 'remove-contact': removeContact(idx); break;
		case 'add-othersocial': addOtherSocial(); break;
		case 'remove-othersocial': removeOtherSocial(idx); break;
		case 'add-otherweb': addOtherWeb(); break;
		case 'remove-otherweb': removeOtherWeb(idx); break;
		case 'add-capability': addCapability(); break;
		case 'remove-capability': removeCapability(idx); break;
		case 'add-cert': addCert(); break;
		case 'remove-cert': removeCert(idx); break;
		case 'add-refletter': addRefLetter(); break;
		case 'remove-refletter': removeRefLetter(idx); break;
		case 'add-asset-owned': addAssetOwned(); break;
		case 'remove-asset-owned': removeAssetOwned(idx); break;
		case 'add-asset-partner': addAssetPartner(); break;
		case 'remove-asset-partner': removeAssetPartner(idx); break;
		case 'add-hr': addHR(); break;
		case 'remove-hr': removeHR(idx); break;
		case 'add-skill': addSkill(hrIdx); break;
		case 'remove-skill': removeSkill(hrIdx, skillIdx); break;
		case 'add-revenue': addRevenue(); break;
		case 'remove-revenue': removeRevenue(idx); break;
		case 'add-project': addProject(); break;
	case 'add-brand-asset': addBrandAsset(); break;
		case 'remove-project': removeProject(idx); break;
	}
});

/* ── Global Input Change Handler (auto-save) ── */
document.getElementById('app').addEventListener('input', function(e) {
	if (isReadOnly) return;
	var target = e.target;
	if (!target.closest('.cp-input')) return;
	if (target.closest('[data-record-editor], [data-group-editor], [data-brand-editor], #cp-research-notes, #cp-modal-body')) return;

	// Debounced save
	clearTimeout(saveTimeout);
	var indicator = el('cp-save-indicator');
	if (indicator) indicator.className = 'cp-save-indicator saving';

	saveTimeout = setTimeout(function() {
		readAllFromDOM();
		saveDB();
		if (indicator) indicator.className = 'cp-save-indicator';
		updateBadges();
	}, 600);
});

document.getElementById('app').addEventListener('change', function(e) {
	if (isReadOnly) return;
	var target = e.target;
	if (!target.closest('.cp-input, .cp-select')) return;
	if (target.closest('[data-record-editor], [data-group-editor], [data-brand-editor], #cp-research-notes, #cp-modal-body')) return;

	if (target.id === 'f-invoice-logo-asset') {
		setInvoiceLogoAsset(target.value);
		return;
	}

	// Billing same-as-HQ toggle
	if (target.id === 'f-billing-same') {
		var fieldsDiv = el('cp-billing-fields');
		fieldsDiv.style.display = target.checked ? 'none' : '';
		readBilling();
		saveDB();
		return;
	}

	// Industry change re-applies the suggested section set when untouched
	if (target.id === 'f-profile-industry') {
		profileSetupOpenOverride = true;
		var previousIndustry = DB.industryOps.primaryIndustry;
		readAllFromDOM();
		DB.profile.templateId = '';
		DB.profile.updatedAt = new Date().toISOString();
		if (previousIndustry !== DB.industryOps.primaryIndustry) {
			var applied = applyIndustryPreset(false);
			if (applied && tool.notify) {
				tool.notify('Sections suggested for ' + industryLabel(DB.industryOps.primaryIndustry), 'info');
			}
		}
		saveDB();
		renderProfileSetup();
		buildNav();
		syncSectionVisibility();
		updateCompletion();
		return;
	}

	// Non-profit and charity profiles usually work with grants
	if (target.id === 'f-companyType') {
		var previousType = DB.basicInfo.companyType;
		readAllFromDOM();
		var newType = DB.basicInfo.companyType;
		if (previousType !== newType && (newType === 'nonprofit' || newType === 'registered-charity')) {
			var currentFocus = profileFocusSet();
			if (!currentFocus.has('grants')) {
				currentFocus.add('grants');
				DB.profile.focus = focusToList(currentFocus);
				renderProfileSetup();
				buildNav();
				syncSectionVisibility();
			}
		}
		saveDB();
		updateCompletion();
		return;
	}

	// Immediate save on select/date changes
	readAllFromDOM();
	saveDB();
	updateBadges();
});

/* ── Read All Data From DOM ── */
function readAllFromDOM() {
	readBasicInfo();
	readMission();
	readHeadquarters();
	readBilling();
	readInvoicing();
	// Sync billing from HQ if sameAsHQ is checked
	if (DB.billingAddress.sameAsHQ !== false) {
		var hq = DB.headquarters;
		DB.billingAddress.address = hq.address;
		DB.billingAddress.city = hq.city;
		DB.billingAddress.state = hq.state;
		DB.billingAddress.postal = hq.postal;
		DB.billingAddress.country = hq.country;
	}
	readGeographic();
	readPrimaryContact();
	readWeblinks();
	readIndustry();
	readFinancialsSummary();

	// Read all data-field array items
	readArrayFields('taxes', DB.salesTaxDefinitions, ['name','rate','taxNumber','notes']);
	readArrayFields('offices', DB.otherOffices, ['name','type','address','city','state','postal','country','email','phone']);
	readArrayFields('contacts', DB.contacts.others, ['name','title','email','phone','linkedin']);
	readArrayFields('othersocial', DB.weblinks.otherSocials || [], ['platform','url']);
	readArrayFields('otherweb', DB.weblinks.otherWebSources || [], ['label','url']);
	readArrayFields('capabilities', DB.industryOps.capabilities || [], ['name','description','serviceCategories','expertiseLevel','certified','relatedStandards','supportingDocs']);
	readArrayFields('certs', DB.documents.certificates || [], ['name','type','effectiveDate','expiryDate','file','isValid','description']);
	readArrayFields('refletters', DB.referenceLetters || [], ['title','file','issuedBy','issueDate','summary','associatedProjects']);
	readArrayFields('assets-owned', DB.assets.owned || [], ['name','type','quantity','description','ownership','readiness','technicalSpecs','certifications']);
	readArrayFields('assets-partner', DB.assets.partnerAccessible || [], ['name','type','quantity','description','reliability','readiness','technicalSpecs','certifications']);
	readArrayFields('hr', DB.humanResources.staffCapabilities || [], ['name','role','experience','educationLevel']);
	readArrayFields('revenues', DB.financials.annualRevenues || [], ['year','revenue','netIncome']);
	readArrayFields('projects', DB.referenceProjects || [], ['name','clientName','contractValue','location','description','startDate','endDate']);

	// Read HR skills
	readHRSkillsFromDOM();
}

function readArrayFields(section, arr, fields) {
	var allInputs = document.querySelectorAll('[data-section="' + section + '"]');
	allInputs.forEach(function(input) {
		var idx = parseInt(input.getAttribute('data-idx'), 10);
		var field = input.getAttribute('data-field');
		if (isNaN(idx) || !field || idx >= arr.length) return;
		if (input.type === 'checkbox') {
			arr[idx][field] = input.checked;
		} else if (input.tagName === 'SELECT') {
			var selVal = input.value;
			// Handle boolean stored as string
			if (field === 'isValid') {
				arr[idx][field] = selVal === 'true' ? true : (selVal === 'false' ? false : null);
			} else {
				arr[idx][field] = selVal;
			}
		} else {
			arr[idx][field] = input.value;
		}
	});
}

function readHRSkillsFromDOM() {
	var staff = DB.humanResources.staffCapabilities || [];
	for (var i = 0; i < staff.length; i++) {
		if (!staff[i].skills) staff[i].skills = [];
		var skillInputs = document.querySelectorAll('[data-hr-idx="' + i + '"]');
		skillInputs.forEach(function(input) {
			var skillIdx = parseInt(input.getAttribute('data-skill-idx'), 10);
			var field = input.getAttribute('data-skill-field');
			if (isNaN(skillIdx) || !field || skillIdx >= staff[i].skills.length) return;
			staff[i].skills[skillIdx][field] = input.value;
		});
	}
}

/* ── Previous / Next Section ── */
function navigateSection(direction) {
	var visible = visibleSectionList();
	if (visible.length === 0) return;
	var index = visible.indexOf(currentSection);
	if (index === -1) index = 0;
	var newIndex = index + direction;
	if (newIndex < 0) newIndex = visible.length - 1;
	if (newIndex >= visible.length) newIndex = 0;
	switchToSection(visible[newIndex]);
}

/* ── Declare Output Schema ── */
tool.declareOutput({
	type: 'object',
	description: 'Comprehensive company profile data',
	properties: {
		schemaVersion: { type: 'number' },
		basicInfo: { type: 'object' },
		mission: { type: 'object' },
		salesTaxDefinitions: { type: 'array' },
		headquarters: { type: 'object' },
		otherOffices: { type: 'array' },
		billingAddress: { type: 'object' },
		invoicing: { type: 'object' },
		geographicCoverage: { type: 'object' },
		contacts: { type: 'object' },
		weblinks: { type: 'object' },
		industryOps: { type: 'object' },
		documents: { type: 'object' },
		referenceLetters: { type: 'array' },
		assets: { type: 'object' },
		humanResources: { type: 'object' },
		financials: { type: 'object' },
		referenceProjects: { type: 'array' },
		brandAssets: { type: 'array' },
		companyResearch: { type: 'object' },
		profile: { type: 'object' }
	}
});

tool.declareParams([
	{ name: 'visibleSections', label: 'Visible Sections', type: 'text', default: 'all', hint: 'Comma-separated section IDs, or "all". Sections can also be narrowed by the profile setup (industry and coverage areas). Options: basic,mission,industry,headquarters,offices,billing,geographic,contacts,weblinks,taxes,financials,documents,refletters,assets-owned,assets-partner,hr,projects' }
]);

/* ── Keyboard shortcuts ── */
document.addEventListener('keydown', function(e) {
	if (e.key === 'Escape') {
		if (brandAssetDraft) { closeBrandAssetEditor(); return; }
		if (researchState.status === 'running') { researchState = { status: 'idle', message: '' }; renderCompanyResearch(); return; }
		if (recordEditorDraft) { closeRecordEditor(); return; }
		if (openFieldGroupId) { cancelFieldGroup(openFieldGroupId); return; }
	}
	if (e.ctrlKey && e.shiftKey && e.key === 'E') {
		e.preventDefault();
		navigateSection(1);
	}
});

tool.resize();

/* ── Modal handlers ── */
function closeModal() {
	el('cp-modal-overlay').classList.remove('open');
	modalCb = null;
	el('cp-modal-save').textContent = 'Save';
}
el('cp-modal-close').addEventListener('click', closeModal);
el('cp-modal-cancel').addEventListener('click', closeModal);
el('cp-modal-overlay').addEventListener('click', function(e) {
	if (e.target === el('cp-modal-overlay')) closeModal();
});
el('cp-modal-save').addEventListener('click', function() {
	if (!modalCb) return;
	var saveResult = modalCb();
	if (saveResult === false) return;
	closeModal();
});
