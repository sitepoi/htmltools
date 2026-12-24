/* js build 2026-12-24-1 */
/* ── Tax Preparation · Canada ──
   Unified Canadian tax preparation workbench for:
   personal (T1), sole proprietor (T1 + T2125), corporation (T2 prep) and
   non-profit (T1044 / T3010 prep).
   Collects invoices, receipts and bank statements, extracts income & expenses
   with AI, computes tax/sales-tax estimates, finds missed deductions and
   prepares handoff summaries. Built for the UniconHub CMS html-tool system.
   Architecture: COUNTRY_CONFIGS -> jurisdiction + mode rule packs, so more
   countries can be added later without changing the shared workbench.
────────────────────────────────────────── */

var TOOL_BUILD = '2026-12-24-1';
console.log('[TOOL:BOOT] build ' + TOOL_BUILD + ' ...');

/* ══ Constants ══ */
var SESSION_TYPE = 'ai-chat-sessions-uniconbaseapps';
var EXTRACT_CAP = 120000;          // chars of document text stored per file
var CHUNK_SIZE = 50000;            // chars per AI analysis prompt
var DEFAULT_TAX_YEAR = 2026;
var SUPPORTED_TAX_YEARS = [2025, 2026];
var TAX_YEAR_OPTION_YEARS_BACK = 10;      // option list includes the last 10 years
var TAX_YEAR_OPTION_YEARS_FORWARD = 1;    // plus the next year
var WORKBOOK_MAX_SHEETS = 40;
var WORKBOOK_MAX_ROWS_PER_SHEET = 15000;
var WORKBOOK_MAX_COLUMNS_PER_ROW = 80;

/* ── Countries & jurisdictions (add a new country object + rule pack here) ── */
var COUNTRIES = {
	CA: {
		code: 'CA',
		name: 'Canada',
		currency: 'CAD',
		locale: 'en-CA',
		defaultProvince: 'BC',
		provinces: [
			{ code: 'AB', name: 'Alberta' },
			{ code: 'BC', name: 'British Columbia' },
			{ code: 'MB', name: 'Manitoba' },
			{ code: 'NB', name: 'New Brunswick' },
			{ code: 'NL', name: 'Newfoundland and Labrador' },
			{ code: 'NS', name: 'Nova Scotia' },
			{ code: 'NT', name: 'Northwest Territories' },
			{ code: 'NU', name: 'Nunavut' },
			{ code: 'ON', name: 'Ontario' },
			{ code: 'PE', name: 'Prince Edward Island' },
			{ code: 'QC', name: 'Quebec' },
			{ code: 'SK', name: 'Saskatchewan' },
			{ code: 'YT', name: 'Yukon' }
		]
	}
};
var COUNTRY_CODES = ['CA'];

/* ── Filing types (modes) ── */
var ENTITY_TYPES = {
	personal: {
		id: 'personal', label: 'Personal (T1)', short: 'Personal', fileLabel: 'T1 return',
		icon: '👤', hasGst: false, hasSaver: true, hasCca: false, hasPayroll: false,
		description: 'Employment, investments, credits and personal deductions.'
	},
	soleProp: {
		id: 'soleProp', label: 'Sole proprietor (T1 + T2125)', short: 'Sole proprietor', fileLabel: 'T1 + T2125',
		icon: '🧑‍💼', hasGst: true, hasSaver: true, hasCca: true, hasPayroll: true,
		description: 'Unincorporated business income, expenses, GST/HST and CCA.'
	},
	corporation: {
		id: 'corporation', label: 'Corporation (T2 prep)', short: 'Corporation', fileLabel: 'T2 corporate',
		icon: '🏢', hasGst: true, hasSaver: false, hasCca: true, hasPayroll: true,
		description: 'Corporate tax estimate, owner pay, payroll, retained earnings.'
	},
	nonprofit: {
		id: 'nonprofit', label: 'Non-profit (T1044 / T3010 prep)', short: 'Non-profit', fileLabel: 'T1044 / T3010',
		icon: '🤝', hasGst: true, hasSaver: false, hasCca: true, hasPayroll: true,
		description: 'Donations, grants, program spending, allocation and GST/HST rebate.'
	}
};
var ENTITY_TYPE_IDS = ['personal', 'soleProp', 'corporation', 'nonprofit'];

/* ── Categories (each declares the modes where it is offered) ── */
var BUSINESS_MODES = ['soleProp', 'corporation', 'nonprofit'];
var ALL_MODES = ['personal', 'soleProp', 'corporation', 'nonprofit'];
var PERSONAL_MODES = ['personal', 'soleProp'];

var INCOME_CATEGORIES = [
	{ id: 'sales', label: 'Sales / Revenue', modes: ['soleProp', 'corporation', 'nonprofit'] },
	{ id: 'services', label: 'Services Rendered', modes: ['soleProp', 'corporation', 'nonprofit'] },
	{ id: 'employmentIncome', label: 'Employment Income (T4)', modes: ['personal', 'soleProp'] },
	{ id: 'interestIncome', label: 'Interest & Investment', modes: ['personal', 'soleProp', 'corporation'] },
	{ id: 'otherIncome', label: 'Other Income', modes: ALL_MODES },
	{ id: 'donationsReceived', label: 'Donations received', modes: ['nonprofit'] },
	{ id: 'grantsReceived', label: 'Grants & funding', modes: ['nonprofit'] },
	{ id: 'programRevenue', label: 'Program / service revenue', modes: ['nonprofit'] },
	{ id: 'fundraisingRevenue', label: 'Fundraising revenue', modes: ['nonprofit'] }
];
var EXPENSE_CATEGORIES = [
	{ id: 'advertising', label: 'Advertising & Marketing', modes: BUSINESS_MODES },
	{ id: 'meals', label: 'Meals & Entertainment (50%)', modes: ['soleProp', 'corporation', 'nonprofit'] },
	{ id: 'officeSupplies', label: 'Office Supplies', modes: BUSINESS_MODES },
	{ id: 'phoneInternet', label: 'Phone & Internet', modes: BUSINESS_MODES },
	{ id: 'rent', label: 'Rent', modes: BUSINESS_MODES },
	{ id: 'utilities', label: 'Utilities', modes: BUSINESS_MODES },
	{ id: 'vehicle', label: 'Vehicle & Fuel', modes: BUSINESS_MODES },
	{ id: 'travel', label: 'Travel', modes: BUSINESS_MODES },
	{ id: 'insurance', label: 'Insurance', modes: BUSINESS_MODES },
	{ id: 'bankFees', label: 'Bank & Merchant Fees', modes: BUSINESS_MODES },
	{ id: 'professionalFees', label: 'Professional & Legal Fees', modes: BUSINESS_MODES },
	{ id: 'subcontractors', label: 'Subcontractors & Labour', modes: BUSINESS_MODES },
	{ id: 'software', label: 'Software & Subscriptions', modes: BUSINESS_MODES },
	{ id: 'equipment', label: 'Equipment & Tools', modes: BUSINESS_MODES },
	{ id: 'homeOffice', label: 'Home Office', modes: ['soleProp'] },
	{ id: 'interest', label: 'Interest on Debt', modes: BUSINESS_MODES },
	{ id: 'training', label: 'Training & Education', modes: BUSINESS_MODES },
	{ id: 'memberships', label: 'Memberships & Licences', modes: BUSINESS_MODES },
	{ id: 'salaries', label: 'Salaries & Wages', modes: BUSINESS_MODES },
	{ id: 'programCosts', label: 'Program / charitable activities', modes: ['nonprofit'] },
	{ id: 'adminCosts', label: 'Administration & operations', modes: ['nonprofit'] },
	{ id: 'fundraisingCosts', label: 'Fundraising costs', modes: ['nonprofit'] },
	{ id: 'rrspContribution', label: 'RRSP contribution (deduction)', modes: PERSONAL_MODES },
	{ id: 'fhsaContribution', label: 'FHSA contribution (deduction)', modes: PERSONAL_MODES },
	{ id: 'childCare', label: 'Child care expenses', modes: PERSONAL_MODES },
	{ id: 'employmentExpenses', label: 'Employment expenses', modes: PERSONAL_MODES },
	{ id: 'unionDues', label: 'Union / professional dues', modes: PERSONAL_MODES },
	{ id: 'medicalExpenses', label: 'Medical expenses', modes: PERSONAL_MODES },
	{ id: 'charitableDonations', label: 'Charitable donations', modes: ['personal', 'soleProp', 'corporation'] },
	{ id: 'otherDeduction', label: 'Other personal deduction', modes: PERSONAL_MODES },
	{ id: 'otherExpense', label: 'Other Expense', modes: ALL_MODES }
];
var PERSONAL_DEDUCTION_IDS = ['rrspContribution', 'fhsaContribution', 'childCare', 'employmentExpenses', 'unionDues', 'medicalExpenses', 'charitableDonations', 'otherDeduction'];
var PERSONAL_INCOME_IDS = ['employmentIncome', 'interestIncome', 'otherIncome'];
var NPO_ALLOCATIONS = { program: 'Program / charitable activities', admin: 'Administration & operations', fundraising: 'Fundraising' };

/* ── Document kinds (mode-aware tabs) ── */
var DOC_KINDS = {
	bankStatement: { id: 'bank-statement', label: 'Bank statement', icon: '🏦', badgeClass: 'badge-bank', countId: 'bank', plural: 'Bank statements', addLabel: '+ Add bank statement', guidance: 'Every monthly, multi-month or full-year bank and credit-card statement. Excel workbooks can map each sheet to a month and skip unrelated sheets. The tool turns them into income and expense transactions.', modes: ALL_MODES },
	invoicePaid: { id: 'invoice-paid', label: 'Invoice paid', icon: '🧾', badgeClass: 'badge-paid', countId: 'paid', plural: 'Invoices paid', addLabel: '+ Add invoice you paid', guidance: 'Vendor bills and invoices you paid - your expense side. Use Bulk upload to add many bills and review them later; matching them to bank transactions is optional bookkeeping verification that uses amount, date and name, with AI suggestions when details differ.', modes: BUSINESS_MODES },
	invoiceSent: { id: 'invoice-sent', label: 'Invoice sent', icon: '📄', badgeClass: 'badge-sent', countId: 'sent', plural: 'Invoices sent', addLabel: '+ Add invoice you sent', guidance: 'The sales invoices you issued - your income side. Use Bulk upload to add all invoices now and review them later: AI extracts the client, date, invoice number, regular amount, GST/HST and total for you to confirm. Each reviewed invoice counts once as revenue. Matching a bank deposit is optional bookkeeping verification - a matched payment is recorded as settlement and never added to revenue again; a difference shows a warning.', modes: BUSINESS_MODES },
	receipt: { id: 'receipt', label: 'Receipt', icon: '🧮', badgeClass: 'badge-paid', countId: 'receipt', plural: 'Receipts', addLabel: '+ Add receipt', guidance: 'Receipts for purchases - meals, supplies, fuel, medical or donations. PDF or CSV files are read automatically; photos must be entered by hand.', modes: ALL_MODES },
	t4: { id: 't4', label: 'Tax slip', icon: '📋', badgeClass: 'badge-sent', countId: 't4', plural: 'Tax slips & notices', addLabel: '+ Add tax slip / notice', guidance: 'T4, T4A, T5 slips, notices of assessment, T2 schedules, T3010/T1044 notices and other tax forms.', modes: ALL_MODES },
	donationReceipt: { id: 'donation-receipt', label: 'Donation receipt', icon: '🎗️', badgeClass: 'badge-sent', countId: 'donation', plural: 'Donation receipts', addLabel: '+ Add donation receipt', guidance: 'Official donation receipts, grant letters, funding agreements and fundraising records.', modes: ['nonprofit'] },
	payroll: { id: 'payroll', label: 'Payroll record', icon: '👥', badgeClass: 'badge-bank', countId: 'payroll', plural: 'Payroll records', addLabel: '+ Add payroll record', guidance: 'Payroll summaries, T4 drafts, remittance confirmations and employee records.', modes: ['soleProp', 'corporation', 'nonprofit'] },
	other: { id: 'other', label: 'Other document', icon: '📁', badgeClass: 'badge-other', countId: 'other', plural: 'Other documents', addLabel: '+ Add other document', guidance: 'Contracts, loan agreements, prior-year returns, home-office details - anything else that supports your file.', modes: ALL_MODES }
};
var BANK_NAMES = ['RBC Royal Bank', 'TD Canada Trust', 'Scotiabank', 'BMO', 'CIBC', 'Vancity', 'Coast Capital', 'Simplii Financial', 'Tangerine', 'KOHO', 'Other'];
var MONTHS_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
var MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function docKindInfo(kindId) {
	var match = null;
	Object.keys(DOC_KINDS).forEach(function (key) { if (DOC_KINDS[key].id === kindId) match = DOC_KINDS[key]; });
	return match || DOC_KINDS.other;
}
function normalizeDocKind(kindId) {
	if (kindId === 'bank-statement' || kindId === 'invoice-paid' || kindId === 'invoice-sent' || kindId === 'receipt' || kindId === 't4' || kindId === 'donation-receipt' || kindId === 'payroll' || kindId === 'other') return kindId;
	if (kindId === 'csv') return 'bank-statement';
	return 'other';
}
function docKindVisibleInMode(kindId, mode) {
	var info = docKindInfo(kindId);
	return !info.modes || info.modes.indexOf(mode) > -1;
}

/* ══ Transaction review & supporting evidence ══
   Bank statements import transactions as PENDING review. Only ACCEPTED
   transactions count in totals, GST and reports. Invoices, bills, receipts
   and donation receipts are supporting evidence documents: they never create
   ledger transactions, so the same income or expense cannot be counted twice. */
var EVIDENCE_ONLY_DOC_KINDS = ['invoice-paid', 'invoice-sent', 'receipt', 'donation-receipt'];
var EVIDENCE_KINDS_BY_DIRECTION = {
	income: ['invoice-sent', 'donation-receipt', 'receipt', 'other'],
	expense: ['invoice-paid', 'receipt', 'other']
};
function isEvidenceOnlyDocKind(kind) {
	return EVIDENCE_ONLY_DOC_KINDS.indexOf(normalizeDocKind(kind)) > -1;
}
function isEvidenceDocumentQueued(doc) {
	return !!(doc && isEvidenceOnlyDocKind(doc.kind) && doc.queuedForReview);
}
function evidenceDocumentNouns(kind) {
	var normalizedKind = normalizeDocKind(kind);
	if (normalizedKind === 'invoice-sent') return { singular: 'invoice', plural: 'invoices' };
	if (normalizedKind === 'invoice-paid') return { singular: 'bill', plural: 'bills' };
	if (normalizedKind === 'donation-receipt') return { singular: 'donation receipt', plural: 'donation receipts' };
	if (normalizedKind === 'receipt') return { singular: 'receipt', plural: 'receipts' };
	return { singular: 'document', plural: 'documents' };
}
function normalizeReviewStatus(status) {
	if (status === 'pending' || status === 'accepted' || status === 'ignored') return status;
	return 'accepted';
}
function transactionReviewStatus(transaction) {
	return normalizeReviewStatus(transaction && transaction.reviewStatus);
}
function isAcceptedTransaction(transaction) {
	return transactionReviewStatus(transaction) === 'accepted';
}
function activeTransactions() {
	return DB.transactions.filter(isAcceptedTransaction);
}
function pendingTransactions() {
	return DB.transactions.filter(function (transaction) { return transactionReviewStatus(transaction) === 'pending'; });
}
function ignoredTransactions() {
	return DB.transactions.filter(function (transaction) { return transactionReviewStatus(transaction) === 'ignored'; });
}
function evidenceDocIdsForTransaction(transaction) {
	if (!transaction) return [];
	ensureEvidenceLinkData();
	var docIds = [];
	(DB.evidenceLinks || []).forEach(function (link) {
		if (link.transactionId === transaction.id && docIds.indexOf(link.docId) < 0) docIds.push(link.docId);
	});
	return docIds;
}
function legacyDefaultEvidenceLinkAmount(doc, transaction) {
	var docAmount = evidenceDocAmount(doc);
	var transactionAmount = Math.abs(num(transaction && transaction.amount));
	if (docAmount > 0 && transactionAmount > 0) return round2(Math.min(docAmount, transactionAmount));
	if (docAmount > 0) return round2(docAmount);
	if (transactionAmount > 0) return round2(transactionAmount);
	return 0;
}
function ensureEvidenceLinkData() {
	if (!DB) return;
	if (!Array.isArray(DB.evidenceLinks)) DB.evidenceLinks = [];
	var existingPairs = {};
	DB.evidenceLinks.forEach(function (link) {
		if (link && link.transactionId && link.docId) existingPairs[link.transactionId + '|' + link.docId] = true;
	});
	DB.transactions.forEach(function (transaction) {
		if (!transaction || !Array.isArray(transaction.evidenceDocIds)) return;
		transaction.evidenceDocIds.forEach(function (docId) {
			if (!docId || existingPairs[transaction.id + '|' + docId]) return;
			var doc = DB.docs.find(function (item) { return item.id === docId; });
			if (!doc) return;
			DB.evidenceLinks.push({
				id: genId(), transactionId: transaction.id, docId: docId,
				amountApplied: legacyDefaultEvidenceLinkAmount(doc, transaction), amountSource: 'default',
				createdAt: nowIso(), updatedAt: nowIso()
			});
			existingPairs[transaction.id + '|' + docId] = true;
		});
	});
}
function syncEvidenceDocIdsForTransaction(transactionId) {
	if (!DB || !Array.isArray(DB.evidenceLinks)) return;
	var transaction = DB.transactions.find(function (item) { return item.id === transactionId; });
	if (!transaction) return;
	var ids = [];
	DB.evidenceLinks.forEach(function (link) {
		if (link.transactionId === transactionId && ids.indexOf(link.docId) < 0) ids.push(link.docId);
	});
	transaction.evidenceDocIds = ids;
}
function syncAllEvidenceDocIds() {
	if (!DB || !Array.isArray(DB.evidenceLinks)) return;
	DB.transactions.forEach(function (transaction) { syncEvidenceDocIdsForTransaction(transaction.id); });
}
function evidenceLinkBetween(transactionId, docId) {
	if (!DB || !Array.isArray(DB.evidenceLinks)) return null;
	return DB.evidenceLinks.find(function (link) {
		return link.transactionId === transactionId && link.docId === docId;
	}) || null;
}
function evidenceLinksForTransaction(transaction) {
	if (!transaction) return [];
	ensureEvidenceLinkData();
	return (DB.evidenceLinks || []).filter(function (link) { return link.transactionId === transaction.id; });
}
function evidenceLinksForDocument(doc) {
	if (!doc) return [];
	ensureEvidenceLinkData();
	return (DB.evidenceLinks || []).filter(function (link) { return link.docId === doc.id; });
}
function evidenceDocumentPaidAmount(doc) {
	ensureEvidenceLinkData();
	var paid = 0;
	(DB.evidenceLinks || []).forEach(function (link) { if (doc && link.docId === doc.id) paid += num(link.amountApplied); });
	return round2(paid);
}
function evidenceDocumentOutstandingAmount(doc) {
	var total = evidenceDocAmount(doc);
	if (total <= 0) return 0;
	return Math.max(0, round2(total - evidenceDocumentPaidAmount(doc)));
}
function transactionAllocatedAmount(transaction) {
	ensureEvidenceLinkData();
	var allocated = 0;
	(DB.evidenceLinks || []).forEach(function (link) { if (transaction && link.transactionId === transaction.id) allocated += num(link.amountApplied); });
	return round2(allocated);
}
function transactionAvailableAmount(transaction) {
	var total = Math.abs(num(transaction && transaction.amount));
	if (total <= 0) return 0;
	return Math.max(0, round2(total - transactionAllocatedAmount(transaction)));
}
function transactionAllocationSummary(transaction) {
	ensureEvidenceLinkData();
	var total = Math.abs(num(transaction && transaction.amount));
	var links = evidenceLinksForTransaction(transaction);
	var allocated = round2(links.reduce(function (sum, link) { return sum + num(link.amountApplied); }, 0));
	var available = total > 0 ? Math.max(0, round2(total - allocated)) : 0;
	return {
		total: total, allocated: allocated, available: available, links: links, linkCount: links.length,
		hasLinks: links.length > 0, amountKnown: total > 0,
		isPartial: links.length > 0 && total > 0 && available > 0.02,
		isFullyAllocated: links.length > 0 && total > 0 && available <= 0.02
	};
}
function evidenceDocumentAllocationSummary(doc) {
	ensureEvidenceLinkData();
	var total = evidenceDocAmount(doc);
	var links = evidenceLinksForDocument(doc);
	var paid = round2(links.reduce(function (sum, link) { return sum + num(link.amountApplied); }, 0));
	var open = total > 0 ? Math.max(0, round2(total - paid)) : 0;
	return {
		total: total, paid: paid, open: open, links: links, linkCount: links.length,
		hasLinks: links.length > 0, amountKnown: total > 0,
		isPartial: links.length > 0 && total > 0 && open > 0.02,
		isFullyPaid: links.length > 0 && total > 0 && open <= 0.02
	};
}
function isInvoiceRevenueDocument(doc) {
	return !!doc && normalizeDocKind(doc.kind) === 'invoice-sent' && evidenceDocAmount(doc) > 0 && !isEvidenceDocumentQueued(doc);
}
function invoiceRevenueDocuments() {
	return (DB.docs || []).filter(isInvoiceRevenueDocument);
}
function invoiceRevenueTotal() {
	return round2(invoiceRevenueDocuments().reduce(function (sum, doc) { return sum + evidenceDocAmount(doc); }, 0));
}
function invoiceDocumentGstAmount(doc) {
	if (DB.profile.gstRegistered !== 'yes') return 0;
	var evidence = doc && doc.evidence || {};
	var explicitGst = numOrNull(evidence.gstAmount);
	if (explicitGst != null) return round2(Math.abs(explicitGst));
	if (evidence.gstIncluded === true) {
		var st = salesTaxConfig();
		return round2(evidenceDocAmount(doc) * st.taxRate / (1 + st.taxRate));
	}
	return 0;
}
function transactionIsInvoicePayment(transaction) {
	if (!transaction || transaction.type !== 'income') return false;
	ensureEvidenceLinkData();
	var links = evidenceLinksForTransaction(transaction);
	for (var i = 0; i < links.length; i++) {
		var linkedDocId = links[i].docId;
		var linkedDoc = DB.docs.find(function (item) { return item.id === linkedDocId; });
		if (isInvoiceRevenueDocument(linkedDoc)) return true;
	}
	return false;
}
function transactionPaymentVarianceWarning(transaction) {
	if (!transaction) return null;
	var summary = transactionAllocationSummary(transaction);
	if (!summary.hasLinks || !summary.amountKnown || summary.available <= 0.02) return null;
	var linkedDocs = [];
	evidenceLinksForTransaction(transaction).forEach(function (link) {
		var doc = DB.docs.find(function (item) { return item.id === link.docId; });
		if (doc) linkedDocs.push(doc);
	});
	var hasInvoiceDoc = linkedDocs.some(isInvoiceRevenueDocument);
	var documentLabel = hasInvoiceDoc ? 'invoice' : (transaction.type === 'income' ? 'invoice' : 'bill');
	var pluralSuffix = linkedDocs.length === 1 ? '' : 's';
	return {
		direction: 'over', amount: summary.available,
		badge: money(summary.available) + ' over matched ' + documentLabel + pluralSuffix,
		message: 'Payment is ' + money(summary.available) + ' more than the matched ' + documentLabel + pluralSuffix + ' - the remainder stays unapplied.'
	};
}
function evidenceDocumentVarianceWarning(doc) {
	if (!isInvoiceRevenueDocument(doc)) return null;
	var summary = evidenceDocumentAllocationSummary(doc);
	if (!summary.hasLinks || !summary.amountKnown) return null;
	if (summary.open > 0.02) {
		return {
			direction: 'short', amount: summary.open,
			badge: 'Short ' + money(summary.open),
			message: 'Payments are ' + money(summary.open) + ' less than this invoice total - ' + money(summary.open) + ' remains open.'
		};
	}
	var linkedUnapplied = 0;
	transactionsLinkedToDoc(doc.id).forEach(function (transaction) {
		var transactionSummary = transactionAllocationSummary(transaction);
		if (transactionSummary.amountKnown && transactionSummary.available > 0.02) linkedUnapplied += transactionSummary.available;
	});
	linkedUnapplied = round2(linkedUnapplied);
	if (linkedUnapplied > 0.02) {
		return {
			direction: 'over', amount: linkedUnapplied,
			badge: 'Payment over by ' + money(linkedUnapplied),
			message: 'Linked payment is ' + money(linkedUnapplied) + ' more than this invoice - the remainder stays unapplied.'
		};
	}
	return null;
}
function paymentVarianceWarnings() {
	var warnings = [];
	activeTransactions().forEach(function (transaction) {
		var warning = transactionPaymentVarianceWarning(transaction);
		if (warning) warnings.push({ source: 'transaction', id: transaction.id, message: warning.message, badge: warning.badge, direction: warning.direction, amount: warning.amount });
	});
	(DB.docs || []).forEach(function (doc) {
		if (!isInvoiceRevenueDocument(doc)) return;
		var summary = evidenceDocumentAllocationSummary(doc);
		if (!summary.hasLinks || !summary.amountKnown || summary.open <= 0.02) return;
		var warning = evidenceDocumentVarianceWarning(doc);
		if (warning) warnings.push({ source: 'document', id: doc.id, message: warning.message, badge: warning.badge, direction: warning.direction, amount: warning.amount });
	});
	return warnings;
}
function businessIncomeSourceCountLabel() {
	var incomeTransactionCount = activeTransactions().filter(function (transaction) {
		return transaction.type === 'income' && !transactionIsInvoicePayment(transaction) && !isPersonalIncomeCategory(transaction.category);
	}).length;
	var invoiceCount = invoiceRevenueDocuments().length;
	return incomeTransactionCount + ' income tx' + (invoiceCount ? ' + ' + invoiceCount + ' invoice' + (invoiceCount === 1 ? '' : 's') : '');
}
function transactionCanTakeMoreAllocation(transaction) {
	if (!transaction || transactionReviewStatus(transaction) === 'ignored') return false;
	var total = Math.abs(num(transaction.amount));
	if (total <= 0) return !transactionHasEvidence(transaction);
	return transactionAvailableAmount(transaction) > 0.02;
}
function documentCanTakeMorePayment(doc) {
	if (!doc || !isEvidenceOnlyDocKind(doc.kind)) return false;
	var total = evidenceDocAmount(doc);
	if (total <= 0) return transactionsLinkedToDoc(doc.id).length === 0;
	return evidenceDocumentOutstandingAmount(doc) > 0.02;
}
function defaultEvidenceLinkAmount(doc, transaction) {
	ensureEvidenceLinkData();
	var docTotal = evidenceDocAmount(doc);
	var transactionTotal = Math.abs(num(transaction && transaction.amount));
	var docOpen = docTotal > 0 ? Math.max(0, round2(docTotal - evidenceDocumentPaidAmount(doc))) : 0;
	var txAvailable = transactionTotal > 0 ? Math.max(0, round2(transactionTotal - transactionAllocatedAmount(transaction))) : 0;
	if (docTotal > 0 && transactionTotal > 0) return round2(Math.min(docOpen, txAvailable));
	if (docTotal > 0) return docOpen;
	if (transactionTotal > 0) return txAvailable;
	return 0;
}
function removeEvidenceLinkById(linkId) {
	ensureEvidenceLinkData();
	var link = (DB.evidenceLinks || []).find(function (item) { return item.id === linkId; });
	if (!link) return false;
	DB.evidenceLinks = DB.evidenceLinks.filter(function (item) { return item.id !== linkId; });
	syncEvidenceDocIdsForTransaction(link.transactionId);
	return true;
}
function removeDocumentEvidenceLinks(docId) {
	ensureEvidenceLinkData();
	var beforeCount = (DB.evidenceLinks || []).length;
	var affectedTransactionIds = {};
	DB.evidenceLinks = (DB.evidenceLinks || []).filter(function (link) {
		if (link.docId === docId) { affectedTransactionIds[link.transactionId] = true; return false; }
		return true;
	});
	Object.keys(affectedTransactionIds).forEach(function (transactionId) { syncEvidenceDocIdsForTransaction(transactionId); });
	return beforeCount - (DB.evidenceLinks || []).length;
}
function removeEvidenceLinksNotMatching(transactionId, predicate) {
	ensureEvidenceLinkData();
	var removedCount = 0;
	DB.evidenceLinks = (DB.evidenceLinks || []).filter(function (link) {
		if (link.transactionId !== transactionId) return true;
		if (predicate(link)) return true;
		removedCount++;
		return false;
	});
	syncEvidenceDocIdsForTransaction(transactionId);
	return removedCount;
}
function reconcileDefaultEvidenceLinkAmountsForDocument(doc) {
	if (!doc || evidenceDocAmount(doc) <= 0) return;
	ensureEvidenceLinkData();
	var docLinks = evidenceLinksForDocument(doc).filter(function (link) { return link.amountSource !== 'manual'; });
	if (!docLinks.length) return;
	var docRemaining = evidenceDocAmount(doc);
	var manualPaid = 0;
	evidenceLinksForDocument(doc).forEach(function (link) { if (link.amountSource === 'manual') manualPaid += num(link.amountApplied); });
	docRemaining = Math.max(0, round2(docRemaining - manualPaid));
	docLinks.forEach(function (link) {
		var transaction = DB.transactions.find(function (item) { return item.id === link.transactionId; });
		if (!transaction) return;
		var transactionTotal = Math.abs(num(transaction.amount));
		var otherAllocated = 0;
		evidenceLinksForTransaction(transaction).forEach(function (otherLink) {
			if (otherLink.id !== link.id) otherAllocated += num(otherLink.amountApplied);
		});
		var transactionAvailable = transactionTotal > 0 ? Math.max(0, round2(transactionTotal - otherAllocated)) : 0;
		var nextAmount = transactionTotal > 0 ? round2(Math.min(docRemaining, transactionAvailable)) : docRemaining;
		link.amountApplied = nextAmount;
		link.updatedAt = nowIso();
		docRemaining = Math.max(0, round2(docRemaining - nextAmount));
	});
}
function evidenceDocKindMatchesDirection(kind, direction) {
	var allowedKinds = EVIDENCE_KINDS_BY_DIRECTION[direction === 'income' ? 'income' : 'expense'] || [];
	return allowedKinds.indexOf(normalizeDocKind(kind)) > -1;
}
function evidenceDirectionForDoc(doc) {
	if (!doc) return '';
	var normalizedKind = normalizeDocKind(doc.kind);
	if (normalizedKind === 'invoice-sent' || normalizedKind === 'donation-receipt') return 'income';
	if (normalizedKind === 'invoice-paid' || normalizedKind === 'receipt') return 'expense';
	var evidence = doc.evidence || {};
	if (evidence.direction === 'income' || evidence.direction === 'expense') return evidence.direction;
	return '';
}
function evidenceDocAmount(doc) {
	if (!doc) return 0;
	if (doc.evidence && doc.evidence.amount != null && doc.evidence.amount !== '') {
		var evidenceAmount = Math.abs(num(doc.evidence.amount));
		if (evidenceAmount > 0) return evidenceAmount;
	}
	if (doc.meta && doc.meta.amount != null && doc.meta.amount !== '') {
		var metaAmount = Math.abs(num(doc.meta.amount));
		if (metaAmount > 0) return metaAmount;
	}
	return 0;
}
function evidenceDocDate(doc) {
	if (!doc) return '';
	if (doc.evidence && doc.evidence.date) return String(doc.evidence.date).slice(0, 10);
	if (doc.meta && doc.meta.date) return String(doc.meta.date).slice(0, 10);
	return '';
}
function evidenceDocVendor(doc) {
	if (!doc) return '';
	var evidence = doc.evidence || {};
	var meta = doc.meta || {};
	var direction = evidenceDirectionForDoc(doc);
	var candidates = direction === 'income'
		? [evidence.counterpartyName, evidence.vendor, evidence.customerName, evidence.vendorName, evidence.description, meta.vendor, doc.name]
		: [evidence.counterpartyName, evidence.vendor, evidence.vendorName, evidence.issuerName, evidence.customerName, evidence.description, meta.vendor, doc.name];
	for (var i = 0; i < candidates.length; i++) {
		var value = String(candidates[i] == null ? '' : candidates[i]).trim();
		if (value) return value.slice(0, 160);
	}
	return '';
}
function evidenceListPartyName(doc) {
	if (!doc) return '';
	var evidence = doc.evidence || {};
	var meta = doc.meta || {};
	var direction = evidenceDirectionForDoc(doc);
	var candidates = direction === 'income'
		? [evidence.counterpartyName, evidence.customerName, evidence.vendor, evidence.vendorName, evidence.description, meta.vendor]
		: [evidence.counterpartyName, evidence.vendor, evidence.vendorName, evidence.issuerName, evidence.customerName, evidence.description, meta.vendor];
	for (var i = 0; i < candidates.length; i++) {
		var value = String(candidates[i] == null ? '' : candidates[i]).trim();
		if (value) return value.slice(0, 160);
	}
	return '';
}
function evidenceDocumentTaxInfo(doc) {
	var evidence = doc && doc.evidence || {};
	var st = salesTaxConfig();
	var parts = [];
	var seenLabels = {};
	function addPart(label, amount) {
		var numericAmount = numOrNull(amount);
		if (numericAmount == null) return;
		numericAmount = round2(Math.abs(numericAmount));
		if (!(numericAmount > 0)) return;
		var cleanLabel = String(label || 'Tax').trim() || 'Tax';
		var labelKey = cleanLabel.toLowerCase();
		if (seenLabels[labelKey]) return;
		seenLabels[labelKey] = true;
		parts.push({ label: cleanLabel, amount: numericAmount });
	}
	if (Array.isArray(evidence.taxes)) {
		evidence.taxes.forEach(function (tax) {
			if (!tax) return;
			addPart(tax.label || 'Tax', tax.amount);
		});
	}
	if (!parts.length && evidence.gstAmount != null && evidence.gstAmount !== '') addPart(st.taxLabel || 'GST/HST', evidence.gstAmount);
	if (!parts.length && evidence.pstAmount != null && evidence.pstAmount !== '') addPart(st.provRate ? (st.provLabel || 'PST') : 'PST', evidence.pstAmount);
	if (!parts.length && evidence.taxTotal != null && evidence.taxTotal !== '') addPart('Tax', evidence.taxTotal);
	var taxTotal = round2(parts.reduce(function (sum, part) { return sum + part.amount; }, 0));
	return { hasTax: parts.length > 0 && taxTotal > 0, total: taxTotal, parts: parts };
}
function evidenceDocumentTaxCellHtml(doc) {
	var taxInfo = evidenceDocumentTaxInfo(doc);
	if (!taxInfo.hasTax) return '<span class="muted">—</span>';
	if (taxInfo.parts.length > 1) {
		var breakdown = taxInfo.parts.map(function (part) { return esc(part.label) + ' ' + money(part.amount); }).join(' · ');
		return '<div class="doc-fin-amount">' + money(taxInfo.total) + '</div><div class="doc-fin-sub">' + breakdown + '</div>';
	}
	var singlePart = taxInfo.parts[0];
	return '<div class="doc-fin-amount">' + money(singlePart.amount) + '</div><div class="doc-fin-sub">' + esc(singlePart.label) + '</div>';
}
function evidenceDocMatchText(doc) {
	if (!doc) return '';
	var evidence = doc.evidence || {};
	var direction = evidenceDirectionForDoc(doc);
	var parts = [evidenceDocVendor(doc), evidence.counterpartyName, evidence.customerName, evidence.vendorName, evidence.invoiceNumber, evidence.description];
	if (direction === 'expense') parts.push(evidence.issuerName);
	(evidence.lineItems || []).slice(0, 8).forEach(function (item) {
		if (item && item.description) parts.push(item.description);
	});
	return parts.filter(function (part) { return part != null && String(part).trim(); }).join(' ');
}
function evidenceDocMetaLabel(doc) {
	if (!doc) return '';
	var parts = [];
	var evidenceDate = evidenceDocDate(doc);
	var evidenceAmount = evidenceDocAmount(doc);
	var evidenceVendor = evidenceDocVendor(doc);
	if (evidenceDate) parts.push(fmtDate(evidenceDate));
	if (evidenceAmount > 0) parts.push(money(evidenceAmount));
	if (evidenceVendor && evidenceVendor !== doc.name) parts.push(evidenceVendor);
	if (doc.evidence && doc.evidence.invoiceNumber) parts.push('#' + doc.evidence.invoiceNumber);
	return parts.length ? parts.join(' · ') : docMetaLine(doc);
}
function linkedEvidenceDocsForTransaction(transaction) {
	if (!transaction) return [];
	var evidenceIds = evidenceDocIdsForTransaction(transaction);
	if (!evidenceIds.length) return [];
	var direction = transaction.type === 'income' ? 'income' : 'expense';
	return DB.docs.filter(function (doc) {
		return evidenceIds.indexOf(doc.id) > -1 && evidenceDocKindMatchesDirection(doc.kind, direction);
	});
}
function transactionHasEvidence(transaction) {
	return linkedEvidenceDocsForTransaction(transaction).length > 0;
}
function transactionNeedsEvidence(transaction) {
	return transactionReviewStatus(transaction) === 'accepted' && !transactionHasEvidence(transaction);
}
function transactionEvidenceLabel(transaction) {
	var isIncome = transaction && transaction.type === 'income';
	if (transactionHasEvidence(transaction)) return isIncome ? 'Invoice loaded' : 'Bill loaded';
	return isIncome ? 'Needs invoice' : 'Needs bill';
}
function transactionsLinkedToDoc(docId) {
	return DB.transactions.filter(function (transaction) {
		return evidenceDocIdsForTransaction(transaction).indexOf(docId) > -1;
	});
}
function transactionAttentionCount() {
	return DB.transactions.filter(function (transaction) {
		var status = transactionReviewStatus(transaction);
		return status === 'pending' || (status === 'accepted' && !transactionHasEvidence(transaction));
	}).length;
}
function transactionSummaryCounts() {
	var accepted = activeTransactions();
	return {
		accepted: accepted.length,
		pending: pendingTransactions().length,
		ignored: ignoredTransactions().length,
		needsEvidence: accepted.filter(transactionNeedsEvidence).length,
		withEvidence: accepted.filter(transactionHasEvidence).length
	};
}
function defaultCategoryForDirection(direction) {
	return direction === 'income' ? 'sales' : 'otherExpense';
}
function allEvidenceDocumentsForDirection(direction) {
	return DB.docs.filter(function (doc) {
		return evidenceDocKindMatchesDirection(doc.kind, direction) || (doc.kind === 'other' && doc.evidence && doc.evidence.direction === direction);
	});
}
function normalizeComparableText(value) {
	return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}
function matchingWordCount(leftText, rightText) {
	var ignoredWords = ['the', 'and', 'for', 'from', 'with', 'inc', 'ltd', 'llc', 'corp', 'payment', 'invoice', 'bill', 'receipt', 'client'];
	var leftWords = normalizeComparableText(leftText).split(/\s+/).filter(function (word) { return word.length >= 3 && ignoredWords.indexOf(word) < 0; });
	var rightWords = normalizeComparableText(rightText).split(/\s+/).filter(function (word) { return word.length >= 3 && ignoredWords.indexOf(word) < 0; });
	var sharedWords = {};
	leftWords.forEach(function (word) { if (rightWords.indexOf(word) > -1) sharedWords[word] = 1; });
	return Object.keys(sharedWords).length;
}
function evidenceMatchScore(doc, transaction) {
	if (!doc || !transaction) return -1;
	if (transactionReviewStatus(transaction) === 'ignored') return -1;
	var docDirection = evidenceDirectionForDoc(doc);
	if (docDirection && docDirection !== transaction.type) return -1;
	var score = 0;
	var docTotal = evidenceDocAmount(doc);
	var transactionTotal = Math.abs(num(transaction.amount));
	var docAmount = docTotal > 0 ? evidenceDocumentOutstandingAmount(doc) : 0;
	var transactionAmount = transactionTotal > 0 ? transactionAvailableAmount(transaction) : 0;
	if (docTotal > 0 && docAmount <= 0.02) return -1;
	if (transactionTotal > 0 && transactionAmount <= 0.02) return -1;
	if (docAmount > 0) {
		var tolerance = Math.max(0.02, docAmount * 0.01);
		var amountDifference = Math.abs(docAmount - transactionAmount);
		if (amountDifference > tolerance) return -1;
		score += amountDifference <= 0.02 ? 40 : 24;
	}
	var docDate = evidenceDocDate(doc);
	if (docDate && transaction.date) {
		var docTime = new Date(docDate + 'T00:00:00').getTime();
		var transactionTime = new Date(transaction.date + 'T00:00:00').getTime();
		if (!isNaN(docTime) && !isNaN(transactionTime)) {
			var dayDifference = Math.round(Math.abs(docTime - transactionTime) / 86400000);
			if (dayDifference > 60) return -1;
			score += dayDifference <= 3 ? 30 : dayDifference <= 10 ? 20 : dayDifference <= 30 ? 10 : 4;
		}
	}
	var sharedWords = matchingWordCount(transaction.description, evidenceDocMatchText(doc));
	score += Math.min(3, sharedWords) * 8;
	if (docTotal <= 0 && sharedWords === 0) return -1;
	if (transactionHasEvidence(transaction)) score -= 12;
	return score;
}
function findEvidenceMatchCandidates(doc, limit) {
	var scoredCandidates = DB.transactions.map(function (transaction) {
		return { transaction: transaction, score: evidenceMatchScore(doc, transaction) };
	}).filter(function (candidate) { return candidate.score >= 25; })
		.sort(function (left, right) { return right.score - left.score; });
	return scoredCandidates.slice(0, limit || 5);
}
function linkEvidenceDocToTransaction(transactionId, docId, options) {
	ensureEvidenceLinkData();
	var transaction = DB.transactions.find(function (item) { return item.id === transactionId; });
	var doc = DB.docs.find(function (item) { return item.id === docId; });
	if (!transaction || !doc) return false;
	var docDirection = evidenceDirectionForDoc(doc);
	if (docDirection && docDirection !== transaction.type) {
		if (!options || !options.silent) notify('This document is for ' + docDirection + ' and cannot support a ' + transaction.type + ' transaction.', 'warning');
		return false;
	}
	var existingLink = evidenceLinkBetween(transactionId, docId);
	if (existingLink) {
		if (options && options.amountApplied != null) {
			existingLink.amountApplied = round2(Math.max(0, num(options.amountApplied)));
			existingLink.amountSource = 'manual';
			existingLink.updatedAt = nowIso();
		}
		syncEvidenceDocIdsForTransaction(transactionId);
		return existingLink;
	}
	var hasExplicitAmount = !!(options && options.amountApplied != null);
	var amountApplied = hasExplicitAmount ? round2(Math.max(0, num(options.amountApplied))) : defaultEvidenceLinkAmount(doc, transaction);
	var docSummary = evidenceDocumentAllocationSummary(doc);
	var transactionSummary = transactionAllocationSummary(transaction);
	if (hasExplicitAmount) {
		if (docSummary.amountKnown && amountApplied > docSummary.open + 0.02) {
			if (!options || !options.silent) notify('The applied amount cannot exceed the open balance on this ' + evidenceDocumentAmountNoun(doc) + ' (' + money(docSummary.open) + ').', 'warning');
			return false;
		}
		if (transactionSummary.amountKnown && amountApplied > transactionSummary.available + 0.02) {
			if (!options || !options.silent) notify('The applied amount cannot exceed the unapplied balance on this payment (' + money(transactionSummary.available) + ').', 'warning');
			return false;
		}
	}
	if (docSummary.amountKnown && transactionSummary.amountKnown && amountApplied <= 0.02) {
		if (!options || !options.silent) {
			if (docSummary.open <= 0.02) notify('This ' + evidenceDocumentAmountNoun(doc) + ' is already fully paid.', 'warning');
			else notify('This payment has no unapplied balance left. Open Split / allocations to adjust existing links first.', 'warning');
		}
		return false;
	}
	var link = {
		id: genId(), transactionId: transactionId, docId: docId, amountApplied: amountApplied,
		amountSource: hasExplicitAmount ? 'manual' : 'default', createdAt: nowIso(), updatedAt: nowIso()
	};
	DB.evidenceLinks.push(link);
	syncEvidenceDocIdsForTransaction(transactionId);
	if (!options || !options.silent) {
		pushActivity('evidence', '📎 Linked ' + doc.name + ' to ' + transaction.description + (amountApplied > 0 ? ' (' + money(amountApplied) + ' applied)' : ''));
	}
	return link;
}
function unlinkEvidenceDocFromTransaction(transactionId, docId) {
	ensureEvidenceLinkData();
	if (!DB || !Array.isArray(DB.evidenceLinks)) return false;
	var beforeCount = DB.evidenceLinks.length;
	DB.evidenceLinks = DB.evidenceLinks.filter(function (link) {
		return !(link.transactionId === transactionId && link.docId === docId);
	});
	syncEvidenceDocIdsForTransaction(transactionId);
	return DB.evidenceLinks.length !== beforeCount;
}
function isConfidentInvoicePaymentMatch(doc, candidate, candidates) {
	if (!doc || !candidate || !candidate.transaction) return false;
	if (evidenceDirectionForDoc(doc) !== 'income') return false;
	if (candidate.score < 60) return false;
	if ((candidates || []).length > 1 && candidate.score - candidates[1].score < 15) return false;
	var docAmount = evidenceDocumentOutstandingAmount(doc);
	var transactionAmount = transactionAvailableAmount(candidate.transaction);
	if (docAmount <= 0 || Math.abs(docAmount - transactionAmount) > 0.02) return false;
	return transactionReviewStatus(candidate.transaction) === 'pending' && transactionCanTakeMoreAllocation(candidate.transaction);
}
function findInvoiceMatchCandidatesForDocument(doc, limit) {
	if (!doc) return [];
	var direction = evidenceDirectionForDoc(doc);
	if (!direction) return [];
	if (!documentCanTakeMorePayment(doc)) return [];
	return DB.transactions.filter(function (transaction) {
		if (transactionReviewStatus(transaction) === 'ignored') return false;
		if (transactionHasEvidence(transaction)) return false;
		if (transaction.type !== direction) return false;
		return transactionCanTakeMoreAllocation(transaction);
	}).map(function (transaction) {
		return { transaction: transaction, score: evidenceMatchScore(doc, transaction) };
	}).filter(function (candidate) { return candidate.score >= 25; })
		.sort(function (left, right) { return right.score - left.score; })
		.slice(0, limit || 5);
}
function evidenceDocumentAmountNoun(doc) {
	var kind = normalizeDocKind(doc && doc.kind);
	if (kind === 'invoice-sent') return 'invoice';
	if (kind === 'invoice-paid') return 'bill';
	if (kind === 'receipt') return 'receipt';
	if (kind === 'donation-receipt') return 'donation receipt';
	return 'document';
}
function paymentAmountDifference(doc, transaction) {
	var docTotal = evidenceDocAmount(doc);
	var transactionTotal = Math.abs(num(transaction && transaction.amount));
	if (docTotal <= 0 || transactionTotal <= 0) return null;
	var docAmount = evidenceDocumentOutstandingAmount(doc);
	var transactionAmount = transactionAvailableAmount(transaction);
	if (docAmount <= 0 && transactionAmount <= 0) return null;
	return round2(transactionAmount - docAmount);
}
function isHigherAmountCandidate(doc, transaction) {
	var difference = paymentAmountDifference(doc, transaction);
	if (difference === null) return false;
	var docReference = evidenceDocAmount(doc) > 0 ? evidenceDocumentOutstandingAmount(doc) : 0;
	var tolerance = Math.max(0.02, docReference * 0.01);
	return difference > tolerance;
}
function paymentAmountRelationHtml(doc, transaction, perspective) {
	var difference = paymentAmountDifference(doc, transaction);
	if (difference === null) return '';
	var docTotal = evidenceDocAmount(doc);
	var transactionTotal = Math.abs(num(transaction && transaction.amount));
	var docOpen = evidenceDocumentOutstandingAmount(doc);
	var txAvailable = transactionAvailableAmount(transaction);
	var tolerance = Math.max(0.02, (docOpen > 0 ? docOpen : docTotal) * 0.01);
	if (Math.abs(difference) <= tolerance) return '';
	var noun = evidenceDocumentAmountNoun(doc);
	var absoluteDifference = Math.abs(difference);
	var docPartial = docTotal > 0 && evidenceDocumentPaidAmount(doc) > 0.02 && docOpen > 0.02;
	var txPartial = transactionTotal > 0 && transactionAllocatedAmount(transaction) > 0.02 && txAvailable > 0.02;
	var docLabel = docPartial ? 'open ' + noun + ' balance' : noun;
	if (difference > 0) {
		var higherText = perspective === 'transaction'
			? (txPartial ? 'Available payment is ' : 'Payment is ') + money(absoluteDifference) + ' more than this ' + docLabel + ' - possible bulk payment or customer balance'
			: money(absoluteDifference) + ' more than this ' + docLabel + (txPartial ? ' (payment has ' + money(txAvailable) + ' available)' : '') + ' - possible bulk payment or customer balance';
		return '<div class="match-relation is-higher">' + esc(higherText) + '</div>';
	}
	var lowerText = perspective === 'transaction'
		? (docPartial ? 'Open ' + noun + ' balance is ' : 'This ' + noun + ' is ') + money(absoluteDifference) + ' more than the ' + (txPartial ? 'available payment' : 'payment')
		: money(absoluteDifference) + ' less than this ' + docLabel;
	return '<div class="match-relation is-lower">' + esc(lowerText) + '</div>';
}
function evidenceDocumentMatchSummaryHtml(doc) {
	var direction = evidenceDirectionForDoc(doc) || 'expense';
	var isIncome = direction === 'income';
	var kindInfo = docKindInfo(doc.kind);
	var evidence = doc.evidence || {};
	var meta = doc.meta || {};
	var customerName = String(evidence.vendor || evidence.description || meta.vendor || '').trim();
	var invoiceNumber = evidence.invoiceNumber ? String(evidence.invoiceNumber) : '';
	var docDate = evidenceDocDate(doc);
	var docAmount = evidenceDocAmount(doc);
	var kind = normalizeDocKind(doc.kind);
	var customerLabel = isIncome ? 'Customer' : (kind === 'receipt' ? 'Vendor / store' : 'Vendor');
	var amountLabel = isIncome ? 'Invoice amount' : (kind === 'receipt' ? 'Receipt amount' : 'Bill amount');
	var fileText = '📄 ' + doc.name + ' · ' + kindInfo.label + (invoiceNumber ? ' · #' + invoiceNumber : '');
	var documentSummary = evidenceDocumentAllocationSummary(doc);
	var allocationHtml = '';
	if (documentSummary.hasLinks) {
		allocationHtml = '<div class="invoice-match-allocation-note">Paid so far: <strong>' + money(documentSummary.paid) + '</strong>' +
			(documentSummary.open > 0.02 ? ' · Open balance: <strong>' + money(documentSummary.open) + '</strong>' : ' · Fully paid') + '</div>';
	}
	return '<div class="invoice-match-details">' +
		'<div class="invoice-match-detail"><span class="invoice-match-detail-label">Date</span><span class="invoice-match-detail-value">' + (docDate ? esc(fmtDate(docDate)) : '—') + '</span></div>' +
		'<div class="invoice-match-detail invoice-match-detail-customer"><span class="invoice-match-detail-label">' + esc(customerLabel) + '</span><span class="invoice-match-detail-value">' + esc(customerName || 'Not captured') + '</span></div>' +
		'<div class="invoice-match-detail is-amount"><span class="invoice-match-detail-label">' + esc(amountLabel) + '</span><span class="invoice-match-detail-value">' + (docAmount > 0 ? money(docAmount) : '—') + '</span></div>' +
	'</div>' +
	'<div class="invoice-match-file">' + esc(fileText) + '</div>' +
	allocationHtml;
}
function findInvoiceMatchOptionsForDocument(doc, limit) {
	if (!doc) return [];
	var direction = evidenceDirectionForDoc(doc);
	if (!direction) return [];
	if (!documentCanTakeMorePayment(doc)) return [];
	var options = DB.transactions.filter(function (transaction) {
		if (transactionReviewStatus(transaction) === 'ignored') return false;
		if (!transactionCanTakeMoreAllocation(transaction)) return false;
		if (direction && transaction.type !== direction) return false;
		return true;
	}).map(function (transaction) {
		return { transaction: transaction, score: evidenceMatchScore(doc, transaction) };
	});
	options.sort(function (left, right) {
		var leftStrong = left.score >= 25 ? 1 : 0;
		var rightStrong = right.score >= 25 ? 1 : 0;
		if (leftStrong !== rightStrong) return rightStrong - leftStrong;
		var leftBulk = isHigherAmountCandidate(doc, left.transaction) ? 1 : 0;
		var rightBulk = isHigherAmountCandidate(doc, right.transaction) ? 1 : 0;
		if (leftBulk !== rightBulk) return rightBulk - leftBulk;
		var leftWords = matchingWordCount(left.transaction.description, evidenceDocMatchText(doc));
		var rightWords = matchingWordCount(right.transaction.description, evidenceDocMatchText(doc));
		if (leftWords !== rightWords) return rightWords - leftWords;
		if (right.score !== left.score) return right.score - left.score;
		return String(right.transaction.date) > String(left.transaction.date) ? 1 : -1;
	});
	return options.slice(0, limit || 20);
}
function evidenceMatchReasonText(doc, transaction) {
	if (!doc || !transaction) return '';
	var reasons = [];
	var docAmount = evidenceDocAmount(doc);
	var transactionAmount = Math.abs(num(transaction.amount));
	if (docAmount > 0 && transactionAmount > 0) {
		var amountDifference = Math.abs(docAmount - transactionAmount);
		var tolerance = Math.max(0.02, docAmount * 0.01);
		if (amountDifference <= 0.02) reasons.push('amount matches');
		else if (amountDifference <= tolerance) reasons.push('amount close');
	}
	var docDate = evidenceDocDate(doc);
	if (docDate && transaction.date) {
		var docDateValue = new Date(docDate + 'T00:00:00').getTime();
		var transactionDateValue = new Date(transaction.date + 'T00:00:00').getTime();
		if (!isNaN(docDateValue) && !isNaN(transactionDateValue)) {
			var dayDifference = Math.round(Math.abs(docDateValue - transactionDateValue) / 86400000);
			if (dayDifference === 0) reasons.push('same date');
			else if (dayDifference <= 30) reasons.push('date ' + dayDifference + ' day' + (dayDifference === 1 ? '' : 's') + ' apart');
			else if (dayDifference <= 60) reasons.push('date ' + dayDifference + ' days apart');
		}
	}
	var sharedWords = matchingWordCount(transaction.description, evidenceDocMatchText(doc));
	if (sharedWords > 0) reasons.push(sharedWords === 1 ? 'name word matches' : sharedWords + ' name words match');
	return reasons.join(' · ');
}
function evidenceDocumentsAvailableForTransaction(transaction) {
	if (!transaction) return [];
	ensureEvidenceLinkData();
	var direction = transaction.type === 'income' ? 'income' : 'expense';
	return DB.docs.filter(function (doc) {
		if (!isEvidenceOnlyDocKind(doc.kind)) return false;
		if (evidenceDirectionForDoc(doc) !== direction) return false;
		if (evidenceLinkBetween(transaction.id, doc.id)) return false;
		return documentCanTakeMorePayment(doc);
	});
}
function findEvidenceMatchCandidatesForTransaction(transaction, limit) {
	if (!transaction) return [];
	return evidenceDocumentsAvailableForTransaction(transaction).map(function (doc) {
		return { doc: doc, score: evidenceMatchScore(doc, transaction) };
	}).filter(function (candidate) { return candidate.score >= 25; })
		.sort(function (left, right) { return right.score - left.score; })
		.slice(0, limit || 5);
}
function findEvidenceMatchOptionsForTransaction(transaction, limit) {
	if (!transaction) return [];
	var options = evidenceDocumentsAvailableForTransaction(transaction).map(function (doc) {
		return { doc: doc, score: evidenceMatchScore(doc, transaction) };
	});
	options.sort(function (left, right) {
		var leftStrong = left.score >= 25 ? 1 : 0;
		var rightStrong = right.score >= 25 ? 1 : 0;
		if (leftStrong !== rightStrong) return rightStrong - leftStrong;
		var leftWords = matchingWordCount(transaction.description, evidenceDocMatchText(left.doc));
		var rightWords = matchingWordCount(transaction.description, evidenceDocMatchText(right.doc));
		if (leftWords !== rightWords) return rightWords - leftWords;
		var leftBulk = isHigherAmountCandidate(left.doc, transaction) ? 1 : 0;
		var rightBulk = isHigherAmountCandidate(right.doc, transaction) ? 1 : 0;
		if (leftBulk !== rightBulk) return rightBulk - leftBulk;
		if (right.score !== left.score) return right.score - left.score;
		return String(evidenceDocDate(right.doc)) > String(evidenceDocDate(left.doc)) ? 1 : -1;
	});
	return options.slice(0, limit || 20);
}
function aiSuggestionMap(aiSuggestions) {
	var map = {};
	(aiSuggestions || []).forEach(function (suggestion) {
		if (suggestion && suggestion.id) map[suggestion.id] = suggestion;
	});
	return map;
}
function orderMatchCandidatesWithAi(candidates, getCandidateId, aiSuggestions) {
	var candidateById = {};
	(candidates || []).forEach(function (candidate) {
		var candidateId = getCandidateId(candidate);
		if (candidateId) candidateById[candidateId] = candidate;
	});
	var ordered = [];
	var used = {};
	(aiSuggestions || []).forEach(function (suggestion) {
		if (!suggestion || !suggestion.id || used[suggestion.id]) return;
		if (candidateById[suggestion.id]) {
			ordered.push(candidateById[suggestion.id]);
			used[suggestion.id] = true;
		}
	});
	(candidates || []).forEach(function (candidate) {
		var candidateId = getCandidateId(candidate);
		if (!used[candidateId]) ordered.push(candidate);
	});
	return ordered;
}
function buildAiMatchPrompt(sourceType, source, candidates) {
	var sourceIsEvidence = sourceType === 'evidence';
	var sourcePayload = sourceIsEvidence ? {
		id: source.id,
		name: source.name,
		kind: normalizeDocKind(source.kind),
		date: evidenceDocDate(source),
		amount: evidenceDocAmount(source),
		paidAmount: evidenceDocumentPaidAmount(source),
		openBalance: evidenceDocumentOutstandingAmount(source),
		vendor: evidenceDocVendor(source),
		issuerName: source.evidence && source.evidence.issuerName ? source.evidence.issuerName : '',
		customerName: source.evidence && source.evidence.customerName ? source.evidence.customerName : '',
		description: source.evidence && source.evidence.description ? source.evidence.description : '',
		currency: source.evidence && source.evidence.currency ? source.evidence.currency : '',
		lineItems: source.evidence && Array.isArray(source.evidence.lineItems)
			? source.evidence.lineItems.slice(0, 12).map(function (item) { return { description: item.description || '', amount: item.amount }; })
			: [],
		invoiceNumber: source.evidence && source.evidence.invoiceNumber ? source.evidence.invoiceNumber : '',
		direction: evidenceDirectionForDoc(source) || ''
	} : {
		id: source.id,
		date: source.date,
		description: source.description,
		amount: Math.abs(num(source.amount)),
		allocatedAmount: transactionAllocatedAmount(source),
		availableAmount: transactionAvailableAmount(source),
		type: source.type,
		status: transactionReviewStatus(source)
	};
	var candidatePayload = (candidates || []).map(function (candidate) {
		if (sourceIsEvidence) {
			var transaction = candidate.transaction;
			return {
				id: transaction.id, date: transaction.date, description: transaction.description,
				amount: Math.abs(num(transaction.amount)), allocatedAmount: transactionAllocatedAmount(transaction),
				availableAmount: transactionAvailableAmount(transaction), type: transaction.type, status: transactionReviewStatus(transaction)
			};
		}
		var doc = candidate.doc;
		return {
			id: doc.id, name: doc.name, kind: normalizeDocKind(doc.kind), date: evidenceDocDate(doc),
			amount: evidenceDocAmount(doc), paidAmount: evidenceDocumentPaidAmount(doc), openBalance: evidenceDocumentOutstandingAmount(doc),
			vendor: evidenceDocVendor(doc),
			issuerName: doc.evidence && doc.evidence.issuerName ? doc.evidence.issuerName : '',
			customerName: doc.evidence && doc.evidence.customerName ? doc.evidence.customerName : '',
			description: doc.evidence && doc.evidence.description ? doc.evidence.description : '',
			currency: doc.evidence && doc.evidence.currency ? doc.evidence.currency : '',
			lineItems: doc.evidence && Array.isArray(doc.evidence.lineItems)
				? doc.evidence.lineItems.slice(0, 12).map(function (item) { return { description: item.description || '', amount: item.amount }; })
				: [],
			invoiceNumber: doc.evidence && doc.evidence.invoiceNumber ? doc.evidence.invoiceNumber : '',
			direction: evidenceDirectionForDoc(doc) || ''
		};
	});
	return [
		'You are a Canadian bookkeeping assistant matching supporting documents to bank transactions.',
		'Start from the ' + (sourceIsEvidence ? 'supporting document (invoice, bill or receipt)' : 'bank transaction') + ' below and choose the best matching candidate(s) from the candidates list.',
		'Use amount (grand total), date proximity, counterparty names (customer/client for sales invoices, vendor/supplier for bills), invoice numbers, descriptions and line items. Compare open balances and available payment amounts so partial payments and bulk payments covering several invoices can be suggested correctly. It is fine to return no matches. Do not invent ids and only use candidate ids from MATCH_CANDIDATES_JSON.',
		'Return ONLY valid JSON: {"matches":[{"id":"candidate id","confidence":"high|medium|low","reason":"short reason"}]} - no explanations outside JSON.',
		'MATCH_SOURCE_TYPE: ' + sourceType,
		'MATCH_SOURCE_JSON: ' + JSON.stringify(sourcePayload),
		'MATCH_CANDIDATES_JSON: ' + JSON.stringify(candidatePayload)
	].join('\n');
}
function validateAiMatchSuggestions(parsed, candidateIds) {
	var rawList = parsed && Array.isArray(parsed.matches) ? parsed.matches : (parsed && Array.isArray(parsed.results) ? parsed.results : []);
	var allowed = {};
	(candidateIds || []).forEach(function (id) { allowed[String(id)] = true; });
	var seen = {};
	var suggestions = [];
	rawList.forEach(function (raw) {
		if (!raw || typeof raw !== 'object') return;
		var rawId = raw.id != null ? raw.id : (raw.candidateId != null ? raw.candidateId : (raw.transactionId != null ? raw.transactionId : raw.documentId));
		var candidateId = String(rawId == null ? '' : rawId);
		if (!candidateId || !allowed[candidateId] || seen[candidateId]) return;
		seen[candidateId] = true;
		var confidence = raw.confidence === 'high' || raw.confidence === 'low' ? raw.confidence : 'medium';
		suggestions.push({ id: candidateId, confidence: confidence, reason: String(raw.reason || 'AI suggested this candidate.').slice(0, 220) });
	});
	var confidenceRank = { high: 3, medium: 2, low: 1 };
	suggestions.sort(function (left, right) { return confidenceRank[right.confidence] - confidenceRank[left.confidence]; });
	return suggestions.slice(0, 6);
}
function invoiceMatchAiReasonHtml(aiSuggestion) {
	if (!aiSuggestion) return '';
	return '<div class="invoice-match-ai-reason">🤖 AI ' + esc(aiSuggestion.confidence) + ' confidence - ' + esc(aiSuggestion.reason) + '</div>';
}
function matchAiControlsHtml(sourceType, sourceId, options, hasCandidates) {
	options = options || {};
	var aiMessage = options.aiMessage ? String(options.aiMessage) : '';
	var buttonLabel = options.aiRan ? '🤖 Ask AI again' : '🤖 Ask AI to match';
	return '<div class="invoice-match-toolbar">' +
		'<span class="invoice-match-toolbar-hint">Standard matches use amount, date and name. Pick any manual row below or let AI compare the available candidates - nothing is applied until you choose it.</span>' +
		'<span class="invoice-match-toolbar-actions">' +
			'<button type="button" class="btn btn-outline btn-sm" id="match-ai-btn" onclick="requestAiMatchSuggestions(\'' + sourceType + '\',\'' + sourceId + '\')"' + (hasCandidates ? '' : ' disabled') + '>' + buttonLabel + '</button>' +
			'<span class="toolbar-status" id="match-ai-status"></span>' +
		'</span>' +
	'</div>' +
	(aiMessage ? '<div class="invoice-match-ai-summary">' + esc(aiMessage) + '</div>' : '');
}

function autoLinkEvidenceDoc(doc, options) {
	if (!doc || !isEvidenceOnlyDocKind(doc.kind)) return null;
	if (transactionsLinkedToDoc(doc.id).length) return null;
	if (!evidenceDocAmount(doc)) return null;
	var candidates = findInvoiceMatchCandidatesForDocument(doc, 3);
	if (!candidates.length) return null;
	var topCandidate = candidates[0];
	if (topCandidate.score < 60) return null;
	if (candidates.length > 1 && topCandidate.score - candidates[1].score < 15) return null;
	if (!linkEvidenceDocToTransaction(topCandidate.transaction.id, doc.id, { silent: true })) return null;
	var accepted = false;
	if (isConfidentInvoicePaymentMatch(doc, topCandidate, candidates)) {
		accepted = applyTransactionReviewStatus(topCandidate.transaction, 'accepted');
	}
	if (!options || !options.silent || accepted) {
		pushActivity('evidence', (accepted ? '✅ Matched invoice and accepted payment: ' : '📎 Auto-linked ') + doc.name + ' → ' + topCandidate.transaction.description);
	}
	return { transaction: topCandidate.transaction, accepted: accepted };
}
function autoMatchEvidenceDocuments() {
	var linkedCount = 0;
	DB.docs.forEach(function (doc) {
		if (!isEvidenceOnlyDocKind(doc.kind)) return;
		if (transactionsLinkedToDoc(doc.id).length) return;
		if (autoLinkEvidenceDoc(doc, { silent: true })) linkedCount++;
	});
	return linkedCount;
}
function matchEvidenceDocumentToTransaction(documentId, transactionId, options) {
	if (isReadOnly) return false;
	ensureEvidenceLinkData();
	var doc = DB.docs.find(function (item) { return item.id === documentId; });
	var transaction = DB.transactions.find(function (item) { return item.id === transactionId; });
	if (!doc || !transaction) return false;
	var docDirection = evidenceDirectionForDoc(doc);
	if (docDirection && docDirection !== transaction.type) {
		notify('This document is for ' + docDirection + ' and cannot be matched to a ' + transaction.type + ' transaction.', 'warning');
		return false;
	}
	if (transactionReviewStatus(transaction) === 'ignored') {
		notify('A rejected transaction cannot be matched. Move it to review or accept it first.', 'warning');
		return false;
	}
	var existingLink = evidenceLinkBetween(transactionId, documentId);
	if (existingLink) {
		notify('This ' + evidenceDocumentAmountNoun(doc) + ' is already linked to this transaction. Use Split / allocations to adjust the applied amount.', 'info');
		return false;
	}
	var documentSummary = evidenceDocumentAllocationSummary(doc);
	if (!documentCanTakeMorePayment(doc)) {
		notify(documentSummary.amountKnown
			? 'This ' + evidenceDocumentAmountNoun(doc) + ' is already fully paid. Open Split / allocations to adjust existing payments first.'
			: 'This document already has a linked payment. Open Split / allocations to adjust it.', 'warning');
		return false;
	}
	var transactionSummary = transactionAllocationSummary(transaction);
	if (!transactionCanTakeMoreAllocation(transaction)) {
		notify(transactionSummary.amountKnown
			? 'This payment is fully allocated. Open Split / allocations to adjust existing links first.'
			: 'This transaction already has supporting evidence linked. Open it to unlink the existing document first.', 'warning');
		return false;
	}
	var explicitAmount = options && options.amountApplied != null ? options.amountApplied : null;
	var linkResult = linkEvidenceDocToTransaction(transactionId, documentId, { silent: true, amountApplied: explicitAmount });
	if (!linkResult) return false;
	var accepted = false;
	if (transactionReviewStatus(transaction) === 'pending') {
		accepted = applyTransactionReviewStatus(transaction, 'accepted');
	}
	if (!options || !options.silent) {
		var isIncomeDocument = evidenceDirectionForDoc(doc) === 'income';
		var isIncomeInvoice = isInvoiceRevenueDocument(doc);
		var documentNoun = isIncomeDocument ? 'Invoice' : 'Supporting document';
		var updatedTransactionSummary = transactionAllocationSummary(transaction);
		var updatedDocumentSummary = evidenceDocumentAllocationSummary(doc);
		var appliedText = linkResult.amountApplied > 0 ? ' Applied ' + money(linkResult.amountApplied) + '.' : '';
		var balanceParts = [];
		if (updatedTransactionSummary.amountKnown && updatedTransactionSummary.available > 0.02) balanceParts.push(money(updatedTransactionSummary.available) + ' unapplied on payment');
		if (updatedDocumentSummary.amountKnown && updatedDocumentSummary.open > 0.02) balanceParts.push(money(updatedDocumentSummary.open) + ' still open on ' + evidenceDocumentAmountNoun(doc));
		var balanceText = balanceParts.length ? ' ' + balanceParts.join(' · ') + '.' : '';
		var varianceText = '';
		if (updatedDocumentSummary.amountKnown && updatedDocumentSummary.open > 0.02) {
			varianceText = ' ⚠ Payment is ' + money(updatedDocumentSummary.open) + ' less than this invoice.';
		} else if (isIncomeInvoice && updatedTransactionSummary.amountKnown && updatedTransactionSummary.available > 0.02) {
			varianceText = ' ⚠ Payment is ' + money(updatedTransactionSummary.available) + ' more than this invoice - the remainder stays unapplied.';
		}
		var successMessage;
		if (isIncomeInvoice) {
			successMessage = (accepted ? 'Invoice matched and bank payment recorded as settlement. ' : 'Invoice linked to payment. ') +
				'Invoice revenue counted once (' + money(evidenceDocAmount(doc)) + '); the payment is not added to revenue again.';
		} else {
			successMessage = accepted ? documentNoun + ' matched, payment accepted, and transaction counted in totals.' : documentNoun + ' linked to transaction.';
		}
		pushActivity('evidence', (accepted ? '✅ Matched ' + doc.name + ' and accepted payment: ' : '📎 Linked ' + doc.name + ' to ') + transaction.description + appliedText + balanceText + varianceText);
		persist(); refreshAll();
		notify(successMessage + appliedText + balanceText + varianceText, varianceText ? 'warning' : 'success');
	}
	return { transaction: transaction, accepted: accepted, link: linkResult };
}
/* ── Common CRA capital cost allowance classes (first-year estimate) ── */
var CCA_CLASSES = [
	{ id: 'class8', label: 'Class 8 — Furniture, equipment & tools', rate: 0.20, halfYear: true },
	{ id: 'class10', label: 'Class 10 — Motor vehicles', rate: 0.30, halfYear: true },
	{ id: 'class10_1', label: 'Class 10.1 — Passenger vehicle over the capital cost limit', rate: 0.30, halfYear: true },
	{ id: 'class12', label: 'Class 12 — System software & small tools under $500', rate: 1.00, halfYear: false },
	{ id: 'class50', label: 'Class 50 — Computer hardware & software', rate: 0.55, halfYear: true },
	{ id: 'class53', label: 'Class 53 — Manufacturing & processing equipment', rate: 0.50, halfYear: true },
	{ id: 'class14_1', label: 'Class 14.1 — Intangible assets (licences, goodwill)', rate: 0.05, halfYear: true }
];
function ccaClassById(classId) {
	var found = null;
	CCA_CLASSES.forEach(function (c) { if (c.id === classId) found = c; });
	return found;
}

/* ── Keyword-based pre-classification (AI/CSV first pass) ── */
var KEYWORD_MAP = [
	{ pat: /rent|lease|property tax/i, cat: 'rent' },
	{ pat: /hydro|electric|fortis|bc hydro|utilit|gas bill|heating/i, cat: 'utilities' },
	{ pat: /internet|phone|telus|rogers|shaw|bell|mobile|cell|voip/i, cat: 'phoneInternet' },
	{ pat: /insurance|icbc/i, cat: 'insurance' },
	{ pat: /petro|shell|chevron|esso|fuel|gas station|husky|co-op/i, cat: 'vehicle' },
	{ pat: /mechanic|oil change|tire|auto repair|car wash/i, cat: 'vehicle' },
	{ pat: /uber|lyft|taxi|hotel|flight|air canada|westjet|airbnb|booking|ferry/i, cat: 'travel' },
	{ pat: /restaurant|coffee|starbucks|tim hortons|mcdonald|dinner|lunch|cater|pizza|sushi/i, cat: 'meals' },
	{ pat: /advertis|facebook ads|google ads|marketing|promo|flyer|sponsor/i, cat: 'advertising' },
	{ pat: /office depot|staples|grand.?toy|printer|paper|stationery/i, cat: 'officeSupplies' },
	{ pat: /accountant|lawyer|legal|bookkeep|notary|professional fee/i, cat: 'professionalFees' },
	{ pat: /bank fee|service charge|interac|monthly fee|account fee/i, cat: 'bankFees' },
	{ pat: /microsoft|adobe|dropbox|github|slack|zoom|subscription|domain|hosting|workspace|canva|quickbooks|xero/i, cat: 'software' },
	{ pat: /subcontract|contractor|freelance|labour|labor|payroll|salary|wage/i, cat: 'subcontractors' },
	{ pat: /training|course|udemy|coursera|conference|workshop|seminar|tuition/i, cat: 'training' },
	{ pat: /membership|license|licence|dues|chamber|registration fee/i, cat: 'memberships' },
	{ pat: /interest charge|loan interest/i, cat: 'interest' },
	{ pat: /computer|monitor|laptop|keyboard|tool|hardware|equipment/i, cat: 'equipment' },
	{ pat: /grant|funding|subsidy/i, cat: 'grantsReceived' }
];

/* ── Standard deductions & common credits (offered by mode) ── */
var FLAT_DEDUCTIONS = [
	{ id: 'homeOfficeShare', icon: '🏠', name: 'Home office & shared home bills — business-use share', fits: 'You work from home, including a shared home where you only pay part of the rent, utilities, internet or home insurance.', treatment: 'Enter your share of yearly home costs (rent, utilities, property tax, home insurance, maintenance — not mortgage principal) × the business-use %. In a shared home, count only your share of each bill. Keep receipts and a floor plan.', category: 'homeOffice', unit: 'homeShare', defaultAmount: 0, placeholder: 'Your share of yearly home costs (CAD)', modes: ['soleProp'] },
	{ id: 'professionalFeesFlat', icon: '🧾', name: 'Accounting, bookkeeping & tax preparation', fits: 'You pay an accountant, bookkeeper, lawyer or tax preparer for the business.', treatment: 'Professional fees paid for the business are generally fully deductible. Keep the invoices.', category: 'professionalFees', unit: 'cad', defaultAmount: 0, placeholder: 'Yearly total (CAD)', modes: BUSINESS_MODES },
	{ id: 'officeSuppliesFlat', icon: '📎', name: 'Office supplies, postage & small tools', fits: 'You buy stationery, printer ink, postage, small tools or minor supplies for the business.', treatment: 'Fully deductible if used for the business. Larger equipment goes under Capital assets (CCA).', category: 'officeSupplies', unit: 'cad', defaultAmount: 0, placeholder: 'Yearly total (CAD)', modes: BUSINESS_MODES },
	{ id: 'subcontractorsFlat', icon: '🤝', name: 'Subcontractors & casual labour', fits: 'You pay contractors, freelancers or casual helpers (not employees on payroll).', treatment: 'Deductible business labour cost. Keep invoices and payment records; use Payroll for employees.', category: 'subcontractors', unit: 'cad', defaultAmount: 0, placeholder: 'Yearly total (CAD)', modes: BUSINESS_MODES },
	{ id: 'vehicleKm', icon: '🚗', name: 'Vehicle — kilometre method', fits: 'You used your personal vehicle for business trips.', treatment: 'CRA prescribed kilometre rate for the tax year (Federal + territories use a slightly higher rate). Covers fuel, insurance & maintenance — keep a km log.', category: 'vehicle', unit: 'km', defaultAmount: 0, placeholder: 'e.g. 3000 — business km', modes: ['soleProp'] },
	{ id: 'phonePortion', icon: '📱', name: 'Phone & internet — business portion', fits: 'You use your own phone and internet for the business or organization.', treatment: 'A reasonable business-use share of your yearly bills is deductible (e.g. 30–50% if used mostly for business).', category: 'phoneInternet', unit: 'cad', defaultAmount: 360, placeholder: 'Yearly business portion (CAD)', modes: BUSINESS_MODES },
	{ id: 'softwareSubs', icon: '💻', name: 'Software & subscriptions', fits: 'Bookkeeping, design, hosting, cloud or AI tools you pay for.', treatment: 'Fully deductible.', category: 'software', unit: 'cad', defaultAmount: 240, placeholder: 'Yearly total (CAD)', modes: BUSINESS_MODES },
	{ id: 'bankFeesFlat', icon: '🏦', name: 'Bank & merchant fees', fits: 'You have a business account or accept card payments.', treatment: 'Fully deductible.', category: 'bankFees', unit: 'cad', defaultAmount: 180, placeholder: 'Yearly total (CAD)', modes: BUSINESS_MODES },
	{ id: 'insuranceFlat', icon: '🛡️', name: 'Business insurance & licences', fits: 'Business liability insurance or business licences.', treatment: 'Fully deductible.', category: 'insurance', unit: 'cad', defaultAmount: 600, placeholder: 'Yearly total (CAD)', modes: BUSINESS_MODES },
	{ id: 'duesFlat', icon: '🎓', name: 'Professional dues & memberships', fits: 'You belong to a professional body or chamber of commerce.', treatment: 'Deductible if required to keep your professional status.', category: 'memberships', unit: 'cad', defaultAmount: 300, placeholder: 'Yearly total (CAD)', modes: BUSINESS_MODES },
	{ id: 'advertisingFlat', icon: '📣', name: 'Advertising & website', fits: 'Ads, domain, hosting, business cards, marketing.', treatment: 'Fully deductible.', category: 'advertising', unit: 'cad', defaultAmount: 300, placeholder: 'Yearly total (CAD)', modes: BUSINESS_MODES },
	{ id: 'trainingFlat', icon: '📚', name: 'Training & courses', fits: 'Courses that keep your professional skills current.', treatment: 'Fully deductible if related to your business or organization.', category: 'training', unit: 'cad', defaultAmount: 400, placeholder: 'Yearly total (CAD)', modes: BUSINESS_MODES },
	{ id: 'mealsFlat', icon: '🍽️', name: 'Meals with clients', fits: 'Business meals with clients or prospects.', treatment: '50% deductible — enter the full amount; the tool deducts half automatically.', category: 'meals', unit: 'cad', defaultAmount: 600, placeholder: 'Yearly total paid (CAD)', modes: ['soleProp', 'corporation'] },
	{ id: 'rrspExtra', icon: '🏦', name: 'RRSP contribution (receipt)', fits: 'You contributed to an RRSP for the tax year.', treatment: 'Deducted from taxable income. The annual limit is 18% of earned income, up to the CRA cap for the year.', category: 'rrspContribution', unit: 'cad', defaultAmount: 0, placeholder: 'Yearly contribution (CAD)', modes: PERSONAL_MODES },
	{ id: 'fhsaExtra', icon: '🏡', name: 'FHSA contribution (first home)', fits: 'You contributed to a First Home Savings Account and have a receipt.', treatment: 'Fully deductible up to the annual FHSA limit. Keep the contribution receipt.', category: 'fhsaContribution', unit: 'cad', defaultAmount: 0, placeholder: 'Yearly contribution (CAD)', modes: PERSONAL_MODES },
	{ id: 'medicalExtra', icon: '🏥', name: 'Medical expenses (receipts)', fits: 'You paid medical, dental, prescription or therapy costs not covered by insurance.', treatment: 'Non-refundable credit on eligible medical expenses above the threshold (federal threshold or 3% of net income).', category: 'medicalExpenses', unit: 'cad', defaultAmount: 0, placeholder: 'Yearly eligible total (CAD)', modes: PERSONAL_MODES },
	{ id: 'donationExtra', icon: '🎗️', name: 'Charitable donations (receipts)', fits: 'You donated to registered Canadian charities.', treatment: 'Non-refundable credit: lower rate on the first $200, higher rate above that. Keep official receipts.', category: 'charitableDonations', unit: 'cad', defaultAmount: 0, placeholder: 'Yearly donations (CAD)', modes: PERSONAL_MODES },
	{ id: 'childCareExtra', icon: '🧒', name: 'Child care expenses', fits: 'You paid for daycare, day camp or a caregiver so you could work or study.', treatment: 'Deduction for eligible child care expenses. Keep receipts and the child-care provider details.', category: 'childCare', unit: 'cad', defaultAmount: 0, placeholder: 'Yearly total (CAD)', modes: PERSONAL_MODES },
	{ id: 'employmentExpExtra', icon: '💼', name: 'Employment expenses (T2200)', fits: 'Your employer signed a T2200 for required work-from-home or travel costs.', treatment: 'Deductible employment expenses supported by a completed T2200 and receipts.', category: 'employmentExpenses', unit: 'cad', defaultAmount: 0, placeholder: 'Yearly total (CAD)', modes: PERSONAL_MODES },
	{ id: 'unionDuesExtra', icon: '🛠️', name: 'Union or professional dues', fits: 'You paid union dues or professional association fees required for your job.', treatment: 'Deductible from employment income. Keep the receipt or pay stub.', category: 'unionDues', unit: 'cad', defaultAmount: 0, placeholder: 'Yearly total (CAD)', modes: PERSONAL_MODES }
];

/* ── Built-in expense opportunity checks (deterministic, offered by mode) ── */
var BUILT_IN_EXPENSE_OPPORTUNITIES = {
	'builtin-homeOfficeShare': {
		id: 'builtin-homeOfficeShare', flatId: 'homeOfficeShare', category: 'homeOffice',
		name: 'Home office & shared home bills — business-use share',
		reason: 'If you work from home, your share of rent, utilities, property tax, home insurance and maintenance (not mortgage principal) can be claimed in proportion to business use. In a shared home, count only your share of each bill.',
		evidenceNeeded: 'Lease or household bills, floor plan and business-use percentage',
		skipWhenCategories: ['homeOffice']
	},
	'builtin-phonePortion': {
		id: 'builtin-phonePortion', flatId: 'phonePortion', category: 'phoneInternet',
		name: 'Phone & internet — business portion',
		reason: 'A reasonable business-use share of your personal phone and internet bills is usually deductible.',
		evidenceNeeded: 'Yearly phone/internet bills and a short usage explanation',
		skipWhenCategories: ['phoneInternet']
	},
	'builtin-vehicleKm': {
		id: 'builtin-vehicleKm', flatId: 'vehicleKm', category: 'vehicle',
		name: 'Vehicle — business kilometres',
		reason: 'If you drive for business, the CRA kilometre rate can cover fuel, insurance and maintenance; keep a logbook.',
		evidenceNeeded: 'Mileage logbook and vehicle expense records',
		skipWhenCategories: ['vehicle']
	},
	'builtin-professionalFeesFlat': {
		id: 'builtin-professionalFeesFlat', flatId: 'professionalFeesFlat', category: 'professionalFees',
		name: 'Accounting, bookkeeping & tax preparation',
		reason: 'Fees paid to accountants, bookkeepers, lawyers or tax preparers for the business are generally deductible.',
		evidenceNeeded: 'Invoices or receipts for professional services',
		skipWhenCategories: ['professionalFees']
	},
	'builtin-softwareSubs': {
		id: 'builtin-softwareSubs', flatId: 'softwareSubs', category: 'software',
		name: 'Software & subscriptions',
		reason: 'Business software, hosting, cloud storage and AI tools are generally fully deductible.',
		evidenceNeeded: 'Subscription receipts or annual statement',
		skipWhenCategories: ['software']
	},
	'builtin-bankFeesFlat': {
		id: 'builtin-bankFeesFlat', flatId: 'bankFeesFlat', category: 'bankFees',
		name: 'Bank & merchant fees',
		reason: 'Monthly account fees, transaction charges and card processing fees for the business account are deductible.',
		evidenceNeeded: 'Bank fee summary or statement',
		skipWhenCategories: ['bankFees']
	},
	'builtin-insuranceFlat': {
		id: 'builtin-insuranceFlat', flatId: 'insuranceFlat', category: 'insurance',
		name: 'Business insurance & licences',
		reason: 'Business liability insurance, professional insurance and licences are generally deductible.',
		evidenceNeeded: 'Insurance policy or licence receipt',
		skipWhenCategories: ['insurance']
	},
	'builtin-officeSuppliesFlat': {
		id: 'builtin-officeSuppliesFlat', flatId: 'officeSuppliesFlat', category: 'officeSupplies',
		name: 'Office supplies, postage & small tools',
		reason: 'Stationery, ink, postage and minor tools used for the business are generally deductible.',
		evidenceNeeded: 'Store receipts',
		skipWhenCategories: ['officeSupplies']
	},
	'builtin-subcontractorsFlat': {
		id: 'builtin-subcontractorsFlat', flatId: 'subcontractorsFlat', category: 'subcontractors',
		name: 'Subcontractors & casual labour',
		reason: 'Payments to contractors or casual helpers are deductible business costs; employees belong in Payroll.',
		evidenceNeeded: 'Contractor invoices and payment records',
		skipWhenCategories: ['subcontractors', 'salaries']
	},
	'builtin-mealsFlat': {
		id: 'builtin-mealsFlat', flatId: 'mealsFlat', category: 'meals',
		name: 'Meals with clients',
		reason: 'Business meals with clients are 50% deductible; keep the receipt and note who attended and the business purpose.',
		evidenceNeeded: 'Restaurant receipts and business purpose/attendees',
		skipWhenCategories: ['meals']
	},
	'builtin-advertisingFlat': {
		id: 'builtin-advertisingFlat', flatId: 'advertisingFlat', category: 'advertising',
		name: 'Advertising, website & marketing',
		reason: 'Ads, domains, hosting, business cards and marketing costs are generally deductible.',
		evidenceNeeded: 'Ads invoices and domain/hosting receipts',
		skipWhenCategories: ['advertising']
	},
	'builtin-trainingFlat': {
		id: 'builtin-trainingFlat', flatId: 'trainingFlat', category: 'training',
		name: 'Training & courses',
		reason: 'Courses that maintain or improve skills for the business are generally deductible.',
		evidenceNeeded: 'Course receipts and description',
		skipWhenCategories: ['training']
	},
	'builtin-duesFlat': {
		id: 'builtin-duesFlat', flatId: 'duesFlat', category: 'memberships',
		name: 'Professional dues & memberships',
		reason: 'Professional association or chamber dues paid for the business are generally deductible.',
		evidenceNeeded: 'Membership receipt',
		skipWhenCategories: ['memberships']
	},
	'builtin-rrspExtra': {
		id: 'builtin-rrspExtra', flatId: 'rrspExtra', category: 'rrspContribution',
		name: 'RRSP contribution',
		reason: 'RRSP contributions reduce taxable income within your available deduction room.',
		evidenceNeeded: 'RRSP contribution receipt',
		skipWhenCategories: ['rrspContribution']
	},
	'builtin-fhsaExtra': {
		id: 'builtin-fhsaExtra', flatId: 'fhsaExtra', category: 'fhsaContribution',
		name: 'FHSA contribution',
		reason: 'First Home Savings Account contributions are deductible within the annual limit if you are a qualifying first-time home buyer.',
		evidenceNeeded: 'FHSA contribution receipt',
		skipWhenCategories: ['fhsaContribution']
	},
	'builtin-medicalExtra': {
		id: 'builtin-medicalExtra', flatId: 'medicalExtra', category: 'medicalExpenses',
		name: 'Medical expenses',
		reason: 'Eligible medical, dental, prescription and therapy costs may produce a non-refundable credit above the threshold.',
		evidenceNeeded: 'Medical receipts and insurance summary',
		skipWhenCategories: ['medicalExpenses']
	},
	'builtin-donationExtra': {
		id: 'builtin-donationExtra', flatId: 'donationExtra', category: 'charitableDonations',
		name: 'Charitable donations',
		reason: 'Donations to registered Canadian charities produce a non-refundable credit; keep official receipts.',
		evidenceNeeded: 'Official donation receipts',
		skipWhenCategories: ['charitableDonations']
	},
	'builtin-childCareExtra': {
		id: 'builtin-childCareExtra', flatId: 'childCareExtra', category: 'childCare',
		name: 'Child care expenses',
		reason: 'Daycare, day camp or caregiver costs may be deductible if you worked or studied.',
		evidenceNeeded: 'Child care receipts and provider details',
		skipWhenCategories: ['childCare']
	},
	'builtin-employmentExpExtra': {
		id: 'builtin-employmentExpExtra', flatId: 'employmentExpExtra', category: 'employmentExpenses',
		name: 'Employment expenses (T2200)',
		reason: 'If your employer required work-from-home or travel costs, a signed T2200 can support a deduction.',
		evidenceNeeded: 'Signed T2200 and receipts',
		skipWhenCategories: ['employmentExpenses']
	},
	'builtin-unionDuesExtra': {
		id: 'builtin-unionDuesExtra', flatId: 'unionDuesExtra', category: 'unionDues',
		name: 'Union or professional dues',
		reason: 'Union dues or mandatory professional association fees for your job may be deductible.',
		evidenceNeeded: 'Pay stub or dues receipt',
		skipWhenCategories: ['unionDues']
	}
};
var BUILT_IN_EXPENSE_ORDER_BY_MODE = {
	soleProp: ['builtin-homeOfficeShare', 'builtin-phonePortion', 'builtin-vehicleKm', 'builtin-professionalFeesFlat', 'builtin-softwareSubs', 'builtin-bankFeesFlat', 'builtin-insuranceFlat', 'builtin-officeSuppliesFlat'],
	corporation: ['builtin-phonePortion', 'builtin-professionalFeesFlat', 'builtin-softwareSubs', 'builtin-bankFeesFlat', 'builtin-insuranceFlat', 'builtin-subcontractorsFlat', 'builtin-mealsFlat', 'builtin-officeSuppliesFlat'],
	nonprofit: ['builtin-phonePortion', 'builtin-softwareSubs', 'builtin-bankFeesFlat', 'builtin-insuranceFlat', 'builtin-officeSuppliesFlat', 'builtin-advertisingFlat', 'builtin-trainingFlat', 'builtin-subcontractorsFlat'],
	personal: ['builtin-rrspExtra', 'builtin-fhsaExtra', 'builtin-medicalExtra', 'builtin-donationExtra', 'builtin-childCareExtra', 'builtin-employmentExpExtra', 'builtin-unionDuesExtra']
};
function ledgerHasNonIgnoredCategory(category) {
	return DB.transactions.some(function (transaction) {
		return transaction.category === category && transactionReviewStatus(transaction) !== 'ignored';
	});
}
function builtInExpenseCandidatesForMode(mode) {
	var ids = BUILT_IN_EXPENSE_ORDER_BY_MODE[mode] || [];
	return ids.map(function (id) { return BUILT_IN_EXPENSE_OPPORTUNITIES[id]; }).filter(Boolean);
}
function builtInExpenseCandidateApplicable(candidate) {
	if (!candidate) return false;
	if (!candidate.skipWhenCategories || !candidate.skipWhenCategories.length) return true;
	return !candidate.skipWhenCategories.some(ledgerHasNonIgnoredCategory);
}
function ensureBuiltInSuggestions() {
	if (!DB || !DB.profile || !Array.isArray(DB.suggestions)) return;
	var mode = currentMode();
	var existingIds = {};
	DB.suggestions.forEach(function (suggestion) { existingIds[suggestion.id] = true; });
	builtInExpenseCandidatesForMode(mode).forEach(function (candidate) {
		if (existingIds[candidate.id]) return;
		if (!builtInExpenseCandidateApplicable(candidate)) return;
		DB.suggestions.push({
			id: candidate.id, name: candidate.name, category: validCat(candidate.category, 'expense'),
			amount: 0, reason: candidate.reason, evidenceNeeded: candidate.evidenceNeeded,
			confidence: 'medium', status: 'pending', builtIn: true, mode: mode, flatId: candidate.flatId || ''
		});
	});
}
function suggestionMatchesCurrentMode(suggestion) {
	if (!suggestion) return false;
	if (suggestion.status === 'dismissed') return false;
	if (suggestion.builtIn) {
		if (suggestion.mode && suggestion.mode !== currentMode()) return false;
		var candidate = BUILT_IN_EXPENSE_OPPORTUNITIES[suggestion.id];
		if (candidate && !builtInExpenseCandidateApplicable(candidate)) return false;
	}
	return true;
}
function visibleSuggestionsForMode() {
	if (!DB || !Array.isArray(DB.suggestions)) return [];
	return DB.suggestions.filter(suggestionMatchesCurrentMode);
}
function pendingVisibleSuggestions() {
	return visibleSuggestionsForMode().filter(function (suggestion) { return suggestion.status === 'pending'; });
}
function pendingBuiltInOpportunityCount() {
	if (!DB || !DB.profile) return 0;
	return builtInExpenseCandidatesForMode(currentMode()).filter(builtInExpenseCandidateApplicable).filter(function (candidate) {
		var existing = DB.suggestions.find(function (suggestion) { return suggestion.id === candidate.id; });
		return !existing || existing.status === 'pending';
	}).length;
}

/* ══ State ══ */
var DB = null;
var CHAT = { messages: [], activeSessionId: '' };
var _sessions = [];
var _sessionsError = false;
var _sessionsLoaded = false;
var _activeSessionId = '';
var isReadOnly = false;
var aiBusy = false;
var _lastRendered = '';
var _lastPersistAt = 0;
var _docsTab = 'bank-statement';
var _currentPage = 'dashboard';
var _selectedTransactionIds = {};
var _visibleTransactionIds = [];
var _activeMatchModalContext = null;
var _matchModalToken = 0;
var _pdfPreviewRequestId = 0;
var PDF_PREVIEW_PAGE_LIMIT = 30;
var _pendingAiClassificationProposals = [];

/* ══ Helpers ══ */
function el(id) { return document.getElementById(id); }
function qsa(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function nowIso() { return new Date().toISOString(); }
function round2(n) { return Math.round((num(n) + Number.EPSILON) * 100) / 100; }
function money(n) {
	try { return new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' }).format(n || 0); }
	catch (e) { return '$' + (n || 0).toFixed(2); }
}
function num(v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; }
function numOrNull(v) { var n = parseFloat(v); return isNaN(n) ? null : n; }
function clamp(v, lo, hi) { var n = num(v); return Math.max(lo, Math.min(hi, n)); }
function yearOf(d) { var y = parseInt(String(d || '').slice(0, 4), 10); return isNaN(y) ? 0 : y; }
function fmtDate(d) {
	if (!d) return '—';
	var dt = new Date(d.length === 10 ? d + 'T00:00:00' : d);
	if (isNaN(dt.getTime())) return String(d);
	return dt.toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' });
}
function fmtBytes(b) {
	if (!b && b !== 0) return '—';
	if (b < 1024) return b + ' B';
	if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
	return (b / 1048576).toFixed(1) + ' MB';
}
/* CRA program accounts: 9-digit Business Number + 2-letter program code (RT for GST/HST, RR for charities) + 4-digit account (usually 0001). */
function digitsOnly(value, maxLength) {
	var digits = String(value == null ? '' : value).replace(/\D/g, '');
	return maxLength ? digits.slice(0, maxLength) : digits;
}
function parseBusinessAccountNumber(value, programCode) {
	var code = programCode || 'RT';
	var compact = String(value == null ? '' : value).toUpperCase().replace(/[^A-Z0-9]/g, '');
	var match = compact.match(new RegExp('^(\\d{9})' + code + '(\\d{1,4})$'));
	if (match) return { businessNumber: match[1], programCode: code, accountNumber: match[2].padStart(4, '0') };
	if (/^\d{9}$/.test(compact)) return { businessNumber: compact, programCode: code, accountNumber: '0001' };
	var digits = compact.replace(/\D/g, '');
	if (digits.length >= 13) return { businessNumber: digits.slice(0, 9), programCode: code, accountNumber: digits.slice(9, 13) };
	if (digits.length > 9) return { businessNumber: digits.slice(0, 9), programCode: code, accountNumber: digits.slice(9).padStart(4, '0') };
	if (digits.length === 9) return { businessNumber: digits, programCode: code, accountNumber: '0001' };
	return { businessNumber: digits.slice(0, 9), programCode: code, accountNumber: '' };
}
function buildBusinessAccountNumber(businessNumber, accountNumber, programCode) {
	var bn = digitsOnly(businessNumber, 9);
	var code = programCode || 'RT';
	var account = digitsOnly(accountNumber, 4);
	if (bn.length !== 9) return '';
	if (!account) account = '0001';
	return bn + code + account.padStart(4, '0');
}
function formatBusinessAccountNumber(value, programCode) {
	var parts = parseBusinessAccountNumber(value, programCode);
	if (parts.businessNumber.length !== 9) return String(value == null ? '' : value);
	return parts.businessNumber + ' ' + parts.programCode + ' ' + (parts.accountNumber || '0001');
}
function updateBusinessAccountPreview(bnId, accId, previewId, programCode, fieldLabel) {
	var bnNode = el(bnId);
	var accNode = el(accId);
	var preview = el(previewId);
	if (!bnNode || !accNode || !preview) return;
	var bn = digitsOnly(bnNode.value, 9);
	var account = digitsOnly(accNode.value, 4);
	if (!bn && !account) { preview.textContent = ''; return; }
	if (bn.length === 9) {
		var normalizedAccount = (account || '0001').padStart(4, '0');
		preview.textContent = fieldLabel + ': ' + bn + ' ' + (programCode || 'RT') + ' ' + normalizedAccount;
	} else {
		preview.textContent = 'Business Number: ' + bn.length + ' of 9 digits entered.';
	}
}
function normalizeAccountInput(bnNode, accNode) {
	var bn = digitsOnly(bnNode.value, 9);
	var account = digitsOnly(accNode.value, 4);
	if (bn.length === 9 && account.length > 0 && account.length < 4) {
		account = account.padStart(4, '0');
		accNode.value = account;
	} else if (bn.length === 9 && !account) {
		accNode.value = '0001';
	}
}
function bindBusinessAccountInputs(bnId, accId, previewId, programCode, fieldLabel) {
	var bnNode = el(bnId);
	var accNode = el(accId);
	if (!bnNode || !accNode) return;
	function refreshPreview() { updateBusinessAccountPreview(bnId, accId, previewId, programCode, fieldLabel); }
	bnNode.addEventListener('input', function () {
		this.value = digitsOnly(this.value, 9);
		refreshPreview();
	});
	bnNode.addEventListener('blur', function () {
		this.value = digitsOnly(this.value, 9);
		normalizeAccountInput(bnNode, accNode);
		refreshPreview();
	});
	bnNode.addEventListener('paste', function (event) {
		var pastedText = '';
		try { pastedText = (event.clipboardData || window.clipboardData).getData('text') || ''; } catch (e) { pastedText = ''; }
		if (!pastedText) return;
		var parts = parseBusinessAccountNumber(pastedText, programCode);
		if (parts.businessNumber.length === 9) {
			event.preventDefault();
			bnNode.value = parts.businessNumber;
			accNode.value = parts.accountNumber || '0001';
			refreshPreview();
		}
	});
	accNode.addEventListener('input', function () {
		this.value = digitsOnly(this.value, 4);
		refreshPreview();
	});
	accNode.addEventListener('blur', function () {
		this.value = digitsOnly(this.value, 4);
		normalizeAccountInput(bnNode, accNode);
		refreshPreview();
	});
}
function relTime(iso) {
	if (!iso) return '';
	var diff = Date.now() - new Date(iso).getTime();
	var m = Math.floor(diff / 60000);
	if (m < 1) return 'just now';
	if (m < 60) return m + 'm ago';
	var h = Math.floor(m / 60);
	if (h < 24) return h + 'h ago';
	var d = Math.floor(h / 24);
	if (d < 30) return d + 'd ago';
	return new Date(iso).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
}
function pctText(rate) { return (Math.round(num(rate) * 1000) / 10) + '%'; }

function currentCountry() { return COUNTRIES[DB && DB.profile && DB.profile.country] || COUNTRIES.CA; }
function countryNameOf(code) { return (COUNTRIES[code] || COUNTRIES.CA).name; }
function currentMode() {
	if (!DB || !DB.profile) return 'soleProp';
	return ENTITY_TYPES[DB.profile.entityType] ? DB.profile.entityType : 'soleProp';
}
function modeInfo() { return ENTITY_TYPES[currentMode()] || ENTITY_TYPES.soleProp; }
function currentProvince() {
	var country = currentCountry();
	var prov = DB && DB.profile && DB.profile.province ? DB.profile.province : '';
	var found = country.provinces.some(function (p) { return p.code === prov; });
	return found ? prov : country.defaultProvince;
}
function provinceNameOf(code, countryCode) {
	var country = COUNTRIES[countryCode || (DB && DB.profile && DB.profile.country) || 'CA'] || COUNTRIES.CA;
	var found = country.provinces.find(function (p) { return p.code === code; });
	return found ? found.name : code;
}
function entityLabelOf(entityType) {
	var info = ENTITY_TYPES[entityType] || ENTITY_TYPES.soleProp;
	return info.label;
}
function modeShortLabel(entityType) {
	var info = ENTITY_TYPES[entityType] || ENTITY_TYPES.soleProp;
	return info.short;
}
function allCategories(type) { return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES; }
function categoriesFor(type, mode) {
	var m = mode || currentMode();
	var list = allCategories(type).filter(function (c) { return !c.modes || c.modes.indexOf(m) > -1; });
	return list.length ? list : allCategories(type).slice();
}
function categoryById(id) {
	var c = INCOME_CATEGORIES.concat(EXPENSE_CATEGORIES).find(function (x) { return x.id === id; });
	return c || null;
}
function catLabel(id) {
	var c = categoryById(id);
	return c ? c.label : id;
}
function validCat(id, type) {
	var list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
	if (list.some(function (c) { return c.id === id; })) return id;
	return type === 'income' ? 'otherIncome' : 'otherExpense';
}
function isPersonalDeductionCategory(id) { return PERSONAL_DEDUCTION_IDS.indexOf(id) > -1; }
function isPersonalIncomeCategory(id) { return PERSONAL_INCOME_IDS.indexOf(id) > -1; }
function isNpoAllocationValid(v) { return v === 'program' || v === 'admin' || v === 'fundraising'; }
function defaultAllocationForCategory(catId) {
	if (catId === 'programCosts') return 'program';
	if (catId === 'fundraisingCosts' || catId === 'advertising') return 'fundraising';
	if (catId === 'adminCosts') return 'admin';
	if (catId === 'rent' || catId === 'utilities' || catId === 'phoneInternet' || catId === 'insurance' || catId === 'bankFees' || catId === 'professionalFees' || catId === 'salaries' || catId === 'officeSupplies' || catId === 'otherExpense') return 'admin';
	return 'program';
}
function classifyKeywords(desc) {
	var d = String(desc || '');
	for (var i = 0; i < KEYWORD_MAP.length; i++) {
		if (KEYWORD_MAP[i].pat.test(d)) return KEYWORD_MAP[i].cat;
	}
	return '';
}
function parseJsonAI(text) {
	if (!text) return null;
	var t = String(text).trim();
	var m = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
	if (m) t = m[1].trim();
	var s = t.indexOf('{');
	var e = t.lastIndexOf('}');
	if (s > -1 && e > s) t = t.slice(s, e + 1);
	try { return JSON.parse(t); } catch (err) { return null; }
}
function chunkText(text, size) {
	var lines = String(text || '').split(/\r?\n/);
	var chunks = [];
	var cur = '';
	for (var i = 0; i < lines.length; i++) {
		if (cur.length + lines[i].length + 1 > size && cur) { chunks.push(cur); cur = ''; }
		cur += lines[i] + '\n';
	}
	if (cur.trim()) chunks.push(cur);
	return chunks.length ? chunks : [''];
}
function toast(message, severity) {
	severity = severity || 'info';
	var c = el('toast-container');
	if (!c) return;
	var t = document.createElement('div');
	t.className = 'toast ' + severity;
	t.textContent = message;
	c.appendChild(t);
	setTimeout(function () { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 300); }, 3200);
}
function notify(msg, sev) {
	toast(msg, sev);
	if (typeof tool.notify === 'function') { try { tool.notify(msg, sev); } catch (e) {} }
}
function setStatus(id, text) { var n = el(id); if (n) n.textContent = text || ''; }
function showUpdateBanner() { /* reserved for a future update notice inside the tool */ }

/* ══ Canadian tax rules by year (planning estimates only) ══
   Personal: federal + 13 provincial/territorial brackets, basic personal
   amounts and major credits/surtaxes. Corporate: federal + provincial
   general and small-business rates and business limits. CPP/QPP and EI
   rates/maximums. Sources checked 2026-12-16: CRA current/previous-year
   tax rates pages, CRA CPP/CPP2 and EI maximums, CRA GST/HST rates by
   province, and TaxTips.ca provincial rate tables (2025 & 2026) and
   corporate rate tables (2025, 2026). Major credits not listed are not
   modeled; every result is a planning estimate, not a filing figure. */
var TAX_YEARS = {
	2025: {
		federal: {
			brackets: [
				{ upTo: 57375, rate: 0.145 },
				{ upTo: 114750, rate: 0.205 },
				{ upTo: 177882, rate: 0.26 },
				{ upTo: 253414, rate: 0.29 },
				{ upTo: Infinity, rate: 0.33 }
			],
			bpaMax: 16129, bpaMin: 14538, bpaPhaseStart: 177882, bpaPhaseEnd: 253414,
			employmentAmount: 1471
		},
		provinces: {
			AB: { code: 'AB', name: 'Alberta', bpa: 22323, brackets: [
				{ upTo: 60000, rate: 0.08 }, { upTo: 151234, rate: 0.10 }, { upTo: 181481, rate: 0.12 },
				{ upTo: 241974, rate: 0.13 }, { upTo: 362961, rate: 0.14 }, { upTo: Infinity, rate: 0.15 }
			] },
			BC: { code: 'BC', name: 'British Columbia', bpa: 12932, taxReduction: { max: 562, threshold: 25020, rate: 0.0356 }, brackets: [
				{ upTo: 49279, rate: 0.0506 }, { upTo: 98560, rate: 0.077 }, { upTo: 113158, rate: 0.105 },
				{ upTo: 137407, rate: 0.1229 }, { upTo: 186306, rate: 0.147 }, { upTo: 259829, rate: 0.168 }, { upTo: Infinity, rate: 0.205 }
			] },
			MB: { code: 'MB', name: 'Manitoba', bpa: 15780, bpaPhaseOut: { start: 200000, end: 400000 }, brackets: [
				{ upTo: 47000, rate: 0.108 }, { upTo: 100000, rate: 0.1275 }, { upTo: Infinity, rate: 0.174 }
			] },
			NB: { code: 'NB', name: 'New Brunswick', bpa: 13396, brackets: [
				{ upTo: 51306, rate: 0.094 }, { upTo: 102614, rate: 0.14 }, { upTo: 190060, rate: 0.16 }, { upTo: Infinity, rate: 0.195 }
			] },
			NL: { code: 'NL', name: 'Newfoundland and Labrador', bpa: 11067, brackets: [
				{ upTo: 44192, rate: 0.087 }, { upTo: 88382, rate: 0.145 }, { upTo: 157792, rate: 0.158 },
				{ upTo: 220910, rate: 0.178 }, { upTo: 282214, rate: 0.198 }, { upTo: 564429, rate: 0.208 },
				{ upTo: 1128858, rate: 0.213 }, { upTo: Infinity, rate: 0.218 }
			] },
			NS: { code: 'NS', name: 'Nova Scotia', bpa: 11744, brackets: [
				{ upTo: 30507, rate: 0.0879 }, { upTo: 61015, rate: 0.1495 }, { upTo: 95883, rate: 0.1667 },
				{ upTo: 154650, rate: 0.175 }, { upTo: Infinity, rate: 0.21 }
			] },
			NT: { code: 'NT', name: 'Northwest Territories', bpa: 17842, brackets: [
				{ upTo: 51964, rate: 0.059 }, { upTo: 103930, rate: 0.086 }, { upTo: 168967, rate: 0.122 }, { upTo: Infinity, rate: 0.1405 }
			] },
			NU: { code: 'NU', name: 'Nunavut', bpa: 19274, brackets: [
				{ upTo: 54707, rate: 0.04 }, { upTo: 109413, rate: 0.07 }, { upTo: 177881, rate: 0.09 }, { upTo: Infinity, rate: 0.115 }
			] },
			ON: { code: 'ON', name: 'Ontario', bpa: 12747, surtax: { threshold1: 5710, rate1: 0.20, threshold2: 7307, rate2: 0.36 }, brackets: [
				{ upTo: 52886, rate: 0.0505 }, { upTo: 105775, rate: 0.0915 }, { upTo: 150000, rate: 0.1116 },
				{ upTo: 220000, rate: 0.1216 }, { upTo: Infinity, rate: 0.1316 }
			] },
			PE: { code: 'PE', name: 'Prince Edward Island', bpa: 14650, brackets: [
				{ upTo: 33328, rate: 0.095 }, { upTo: 64656, rate: 0.1347 }, { upTo: 105000, rate: 0.166 },
				{ upTo: 140000, rate: 0.1762 }, { upTo: Infinity, rate: 0.19 }
			] },
			QC: { code: 'QC', name: 'Quebec', bpa: 18571, federalAbatement: 0.165, brackets: [
				{ upTo: 53255, rate: 0.14 }, { upTo: 106495, rate: 0.19 }, { upTo: 129590, rate: 0.24 }, { upTo: Infinity, rate: 0.2575 }
			] },
			SK: { code: 'SK', name: 'Saskatchewan', bpa: 19491, brackets: [
				{ upTo: 53463, rate: 0.105 }, { upTo: 152750, rate: 0.125 }, { upTo: Infinity, rate: 0.145 }
			] },
			YT: { code: 'YT', name: 'Yukon', bpaMax: 16129, bpaMin: 14538, bpaPhaseStart: 177882, bpaPhaseEnd: 253414, bpa: 16129, brackets: [
				{ upTo: 57375, rate: 0.064 }, { upTo: 114750, rate: 0.09 }, { upTo: 177882, rate: 0.109 },
				{ upTo: 253414, rate: 0.1293 }, { upTo: 500000, rate: 0.128 }, { upTo: Infinity, rate: 0.15 }
			] }
		},
		cpp: { ympe: 71300, exemption: 3500, employeeRate: 0.0595, employerRate: 0.0595, selfRate: 0.119, cpp2Yampe: 81200, cpp2EmployeeRate: 0.04, cpp2EmployerRate: 0.04, cpp2SelfRate: 0.08 },
		qpp: { ympe: 71300, exemption: 3500, employeeRate: 0.064, employerRate: 0.064, selfRate: 0.128, cpp2Yampe: 81200, cpp2EmployeeRate: 0.04, cpp2EmployerRate: 0.04, cpp2SelfRate: 0.08 },
		ei: { maxInsurable: 65700, federalEmployeeRate: 0.0164, quebecEmployeeRate: 0.0131, employerMultiplier: 1.4 },
		rrspLimit: 32490,
		fhsaAnnual: 8000,
		tfsaLimit: 7000,
		medicalThresholdFederal: 2834,
		dividendGrossUp: 0.15,
		federalDtcNonEligible: 0.090301,
		dtcNonEligible: { AB: 0.0218, BC: 0.0196, MB: 0.007835, NB: 0.0275, NL: 0.032, NS: 0.015, NT: 0.06, NU: 0.0261, ON: 0.029863, PE: 0.013, QC: 0.0342, SK: 0.02519, YT: 0.0067 },
		mileage: { first: 0.72, after: 0.66, territoryFirst: 0.76, territoryAfter: 0.70 },
		corp: {
			federal: { general: 0.15, sbd: 0.09, limit: 500000 },
			provinces: {
				AB: { general: 0.08, sbd: 0.02, sbdLimit: 500000 },
				BC: { general: 0.12, sbd: 0.02, sbdLimit: 500000 },
				MB: { general: 0.12, sbd: 0, sbdLimit: 500000 },
				NB: { general: 0.14, sbd: 0.025, sbdLimit: 500000 },
				NL: { general: 0.15, sbd: 0.025, sbdLimit: 500000 },
				NS: { general: 0.14, sbd: 0.015, sbdLimit: 700000 },
				NT: { general: 0.115, sbd: 0.02, sbdLimit: 500000 },
				NU: { general: 0.12, sbd: 0.03, sbdLimit: 500000 },
				ON: { general: 0.115, sbd: 0.032, sbdLimit: 500000 },
				PE: { general: 0.15, sbd: 0.01, sbdLimit: 600000 },
				QC: { general: 0.115, sbd: 0.032, sbdLimit: 500000 },
				SK: { general: 0.12, sbd: 0.01, sbdLimit: 600000 },
				YT: { general: 0.12, sbd: 0, sbdLimit: 500000 }
			}
		}
	},
	2026: {
		federal: {
			brackets: [
				{ upTo: 58523, rate: 0.14 },
				{ upTo: 117045, rate: 0.205 },
				{ upTo: 181440, rate: 0.26 },
				{ upTo: 258482, rate: 0.29 },
				{ upTo: Infinity, rate: 0.33 }
			],
			bpaMax: 16452, bpaMin: 14829, bpaPhaseStart: 181440, bpaPhaseEnd: 258482,
			employmentAmount: 1501
		},
		provinces: {
			AB: { code: 'AB', name: 'Alberta', bpa: 22769, brackets: [
				{ upTo: 61200, rate: 0.08 }, { upTo: 154259, rate: 0.10 }, { upTo: 185111, rate: 0.12 },
				{ upTo: 246813, rate: 0.13 }, { upTo: 370220, rate: 0.14 }, { upTo: Infinity, rate: 0.15 }
			] },
			BC: { code: 'BC', name: 'British Columbia', bpa: 13216, taxReduction: { max: 690, threshold: 25570, rate: 0.0356 }, brackets: [
				{ upTo: 50363, rate: 0.056 }, { upTo: 100728, rate: 0.077 }, { upTo: 115648, rate: 0.105 },
				{ upTo: 140430, rate: 0.1229 }, { upTo: 190405, rate: 0.147 }, { upTo: 265545, rate: 0.168 }, { upTo: Infinity, rate: 0.205 }
			] },
			MB: { code: 'MB', name: 'Manitoba', bpa: 15780, bpaPhaseOut: { start: 200000, end: 400000 }, brackets: [
				{ upTo: 47000, rate: 0.108 }, { upTo: 100000, rate: 0.1275 }, { upTo: Infinity, rate: 0.174 }
			] },
			NB: { code: 'NB', name: 'New Brunswick', bpa: 13664, brackets: [
				{ upTo: 52333, rate: 0.094 }, { upTo: 104666, rate: 0.14 }, { upTo: 193861, rate: 0.16 }, { upTo: Infinity, rate: 0.195 }
			] },
			NL: { code: 'NL', name: 'Newfoundland and Labrador', bpa: 13094, brackets: [
				{ upTo: 44678, rate: 0.087 }, { upTo: 89354, rate: 0.145 }, { upTo: 159528, rate: 0.158 },
				{ upTo: 223340, rate: 0.178 }, { upTo: 285319, rate: 0.198 }, { upTo: 570638, rate: 0.208 },
				{ upTo: 1141275, rate: 0.213 }, { upTo: Infinity, rate: 0.218 }
			] },
			NS: { code: 'NS', name: 'Nova Scotia', bpa: 11932, brackets: [
				{ upTo: 30995, rate: 0.0879 }, { upTo: 61991, rate: 0.1495 }, { upTo: 97417, rate: 0.1667 },
				{ upTo: 157124, rate: 0.175 }, { upTo: Infinity, rate: 0.21 }
			] },
			NT: { code: 'NT', name: 'Northwest Territories', bpa: 18198, brackets: [
				{ upTo: 53003, rate: 0.059 }, { upTo: 106009, rate: 0.086 }, { upTo: 172346, rate: 0.122 }, { upTo: Infinity, rate: 0.1405 }
			] },
			NU: { code: 'NU', name: 'Nunavut', bpa: 19659, brackets: [
				{ upTo: 55801, rate: 0.04 }, { upTo: 111602, rate: 0.07 }, { upTo: 181439, rate: 0.09 }, { upTo: Infinity, rate: 0.115 }
			] },
			ON: { code: 'ON', name: 'Ontario', bpa: 12989, surtax: { threshold1: 5818, rate1: 0.20, threshold2: 7446, rate2: 0.36 }, brackets: [
				{ upTo: 53891, rate: 0.0505 }, { upTo: 107785, rate: 0.0915 }, { upTo: 150000, rate: 0.1116 },
				{ upTo: 220000, rate: 0.1216 }, { upTo: Infinity, rate: 0.1316 }
			] },
			PE: { code: 'PE', name: 'Prince Edward Island', bpa: 15000, brackets: [
				{ upTo: 33928, rate: 0.095 }, { upTo: 65820, rate: 0.1347 }, { upTo: 106890, rate: 0.166 },
				{ upTo: 142520, rate: 0.1762 }, { upTo: 200000, rate: 0.19 }, { upTo: Infinity, rate: 0.20 }
			] },
			QC: { code: 'QC', name: 'Quebec', bpa: 18952, federalAbatement: 0.165, brackets: [
				{ upTo: 54345, rate: 0.14 }, { upTo: 108680, rate: 0.19 }, { upTo: 132245, rate: 0.24 }, { upTo: Infinity, rate: 0.2575 }
			] },
			SK: { code: 'SK', name: 'Saskatchewan', bpa: 20381, brackets: [
				{ upTo: 54532, rate: 0.105 }, { upTo: 155805, rate: 0.125 }, { upTo: Infinity, rate: 0.145 }
			] },
			YT: { code: 'YT', name: 'Yukon', bpaMax: 16452, bpaMin: 14829, bpaPhaseStart: 181440, bpaPhaseEnd: 258482, bpa: 16452, brackets: [
				{ upTo: 58523, rate: 0.064 }, { upTo: 117045, rate: 0.09 }, { upTo: 181440, rate: 0.109 },
				{ upTo: 258482, rate: 0.1293 }, { upTo: 500000, rate: 0.128 }, { upTo: Infinity, rate: 0.15 }
			] }
		},
		cpp: { ympe: 74600, exemption: 3500, employeeRate: 0.0595, employerRate: 0.0595, selfRate: 0.119, cpp2Yampe: 85000, cpp2EmployeeRate: 0.04, cpp2EmployerRate: 0.04, cpp2SelfRate: 0.08 },
		qpp: { ympe: 74600, exemption: 3500, employeeRate: 0.063, employerRate: 0.063, selfRate: 0.126, cpp2Yampe: 85000, cpp2EmployeeRate: 0.04, cpp2EmployerRate: 0.04, cpp2SelfRate: 0.08 },
		ei: { maxInsurable: 68900, federalEmployeeRate: 0.0163, quebecEmployeeRate: 0.0130, employerMultiplier: 1.4 },
		rrspLimit: 33810,
		fhsaAnnual: 8000,
		tfsaLimit: 7000,
		medicalThresholdFederal: 2890,
		dividendGrossUp: 0.15,
		federalDtcNonEligible: 0.090301,
		dtcNonEligible: { AB: 0.0218, BC: 0.0196, MB: 0.007835, NB: 0.0275, NL: 0.032, NS: 0.015, NT: 0.06, NU: 0.0261, ON: 0.029863, PE: 0.013, QC: 0.0342, SK: 0.02519, YT: 0.0067 },
		mileage: { first: 0.73, after: 0.67, territoryFirst: 0.77, territoryAfter: 0.71 },
		corp: {
			federal: { general: 0.15, sbd: 0.09, limit: 500000 },
			provinces: {
				AB: { general: 0.08, sbd: 0.02, sbdLimit: 500000 },
				BC: { general: 0.12, sbd: 0.02, sbdLimit: 500000 },
				MB: { general: 0.12, sbd: 0, sbdLimit: 500000 },
				NB: { general: 0.14, sbd: 0.025, sbdLimit: 500000 },
				NL: { general: 0.15, sbd: 0.02, sbdLimit: 500000 },
				NS: { general: 0.14, sbd: 0.015, sbdLimit: 700000 },
				NT: { general: 0.115, sbd: 0.02, sbdLimit: 500000 },
				NU: { general: 0.12, sbd: 0.03, sbdLimit: 500000 },
				ON: { general: 0.115, sbd: 0.022, sbdLimit: 500000 },
				PE: { general: 0.15, sbd: 0.01, sbdLimit: 600000 },
				QC: { general: 0.115, sbd: 0.022, sbdLimit: 500000 },
				SK: { general: 0.12, sbd: 0.01, sbdLimit: 600000 },
				YT: { general: 0.12, sbd: 0, sbdLimit: 500000 }
			}
		}
	}
};

/* Sales tax rates by province (GST/HST + provincial sales tax) */
var SALES_TAX_BY_PROVINCE = {
	AB: { taxLabel: 'GST', taxRate: 0.05, hst: false, provLabel: 'PST', provRate: 0, provName: 'No provincial sales tax' },
	BC: { taxLabel: 'GST', taxRate: 0.05, hst: false, provLabel: 'PST', provRate: 0.07, provName: 'BC PST 7%' },
	MB: { taxLabel: 'GST', taxRate: 0.05, hst: false, provLabel: 'RST', provRate: 0.07, provName: 'Manitoba RST 7%' },
	NB: { taxLabel: 'HST', taxRate: 0.15, hst: true, provLabel: '', provRate: 0, provName: 'HST includes the provincial part' },
	NL: { taxLabel: 'HST', taxRate: 0.15, hst: true, provLabel: '', provRate: 0, provName: 'HST includes the provincial part' },
	NS: { taxLabel: 'HST', taxRate: 0.14, hst: true, provLabel: '', provRate: 0, provName: 'Nova Scotia HST 14% (from April 1, 2025)' },
	NT: { taxLabel: 'GST', taxRate: 0.05, hst: false, provLabel: 'PST', provRate: 0, provName: 'No provincial sales tax' },
	NU: { taxLabel: 'GST', taxRate: 0.05, hst: false, provLabel: 'PST', provRate: 0, provName: 'No provincial sales tax' },
	ON: { taxLabel: 'HST', taxRate: 0.13, hst: true, provLabel: '', provRate: 0, provName: 'HST includes the provincial part' },
	PE: { taxLabel: 'HST', taxRate: 0.15, hst: true, provLabel: '', provRate: 0, provName: 'HST includes the provincial part' },
	QC: { taxLabel: 'GST', taxRate: 0.05, hst: false, provLabel: 'QST', provRate: 0.09975, provName: 'Quebec QST 9.975%' },
	SK: { taxLabel: 'GST', taxRate: 0.05, hst: false, provLabel: 'PST', provRate: 0.06, provName: 'Saskatchewan PST 6%' },
	YT: { taxLabel: 'GST', taxRate: 0.05, hst: false, provLabel: 'PST', provRate: 0, provName: 'No provincial sales tax' }
};

function salesTaxConfig(provinceCode) {
	return SALES_TAX_BY_PROVINCE[provinceCode || currentProvince()] || SALES_TAX_BY_PROVINCE.BC;
}
function taxConfigFor(year) {
	var requestedYear = parseInt(year, 10) || DEFAULT_TAX_YEAR;
	if (TAX_YEARS[requestedYear]) return { config: TAX_YEARS[requestedYear], year: requestedYear, exact: true };
	var knownYears = Object.keys(TAX_YEARS).map(Number).sort(function (a, b) { return a - b; });
	var nearestYear = knownYears[0];
	for (var i = 0; i < knownYears.length; i++) {
		if (requestedYear >= knownYears[i]) nearestYear = knownYears[i];
	}
	return { config: TAX_YEARS[nearestYear], year: nearestYear, exact: false };
}
function provinceConfigFor(yearInfo, provinceCode) {
	var cfg = yearInfo.config;
	return (cfg.provinces && cfg.provinces[provinceCode]) || cfg.provinces.BC;
}
function cppPlanConfig(config, provinceCode) {
	return provinceCode === 'QC' ? config.qpp : config.cpp;
}
function mileageRatesFor(year, provinceCode) {
	var y = taxConfigFor(year);
	var rates = y.config.mileage || { first: 0.73, after: 0.67, territoryFirst: 0.77, territoryAfter: 0.71 };
	var isTerritory = provinceCode === 'NT' || provinceCode === 'NU' || provinceCode === 'YT';
	return { first: isTerritory ? rates.territoryFirst : rates.first, after: isTerritory ? rates.territoryAfter : rates.after };
}

/* ── Personal income tax ── */
function bracketTax(taxable, brackets) {
	var tax = 0, previousLimit = 0;
	brackets.forEach(function (bracket) {
		if (taxable > previousLimit) {
			tax += (Math.min(taxable, bracket.upTo) - previousLimit) * bracket.rate;
			previousLimit = bracket.upTo;
		}
	});
	return tax;
}
function bpaAmountForPhaseOut(taxable, cfg) {
	var bpa = cfg.bpaMax != null ? cfg.bpaMax : cfg.bpa;
	if (cfg.bpaPhaseOut) {
		var po = cfg.bpaPhaseOut;
		if (taxable > po.start) {
			var frac = Math.min(1, (taxable - po.start) / Math.max(1, po.end - po.start));
			bpa = bpa * (1 - frac);
		}
	}
	if (cfg.bpaPhaseStart != null && cfg.bpaPhaseEnd != null && taxable > cfg.bpaPhaseStart) {
		var span = cfg.bpaPhaseEnd - cfg.bpaPhaseStart;
		var fraction = span > 0 ? Math.min(1, (taxable - cfg.bpaPhaseStart) / span) : 1;
		var maxBpa = cfg.bpaMax != null ? cfg.bpaMax : cfg.bpa;
		var minBpa = cfg.bpaMin != null ? cfg.bpaMin : maxBpa;
		bpa = maxBpa - (maxBpa - minBpa) * fraction;
	}
	return bpa;
}
function federalTaxOn(taxable, config, employmentIncome, provinceCode) {
	var gross = bracketTax(taxable, config.federal.brackets);
	var lowestRate = config.federal.brackets[0].rate;
	var bpa = bpaAmountForPhaseOut(taxable, config.federal);
	var credits = bpa * lowestRate;
	if (num(employmentIncome) > 0) credits += config.federal.employmentAmount * lowestRate;
	var net = Math.max(0, gross - credits);
	var provCfg = provinceConfigFor({ config: config }, provinceCode);
	if (provCfg.federalAbatement) net *= (1 - provCfg.federalAbatement);
	return Math.max(0, net);
}
function provinceTaxOn(taxable, provCfg, config) {
	var gross = bracketTax(taxable, provCfg.brackets);
	var bpaAmount = bpaAmountForPhaseOut(taxable, provCfg);
	var tax = Math.max(0, gross - bpaAmount * provCfg.brackets[0].rate);
	if (provCfg.surtax) {
		var st = provCfg.surtax;
		tax += Math.max(0, tax - st.threshold1) * st.rate1;
		tax += Math.max(0, tax - st.threshold2) * st.rate2;
	}
	if (provCfg.taxReduction) {
		var tr = provCfg.taxReduction;
		var reduction = tr.max;
		if (taxable > tr.threshold) reduction = Math.max(0, reduction - (taxable - tr.threshold) * tr.rate);
		tax = Math.max(0, tax - reduction);
	}
	return Math.max(0, tax);
}
function personalTaxBreakdown(taxable, year, employmentIncome, provinceCode) {
	var yearInfo = taxConfigFor(year);
	var income = Math.max(0, num(taxable));
	var provCode = provinceCode || currentProvince();
	var provCfg = provinceConfigFor(yearInfo, provCode);
	var federal = federalTaxOn(income, yearInfo.config, employmentIncome, provCode);
	var provincial = provinceTaxOn(income, provCfg, yearInfo.config);
	return {
		federal: federal, provincial: provincial, provinceTax: provincial, bc: provincial,
		provinceCode: provCode, provinceName: provCfg.name,
		total: federal + provincial, config: yearInfo.config, year: yearInfo.year, exact: yearInfo.exact
	};
}
function personalTaxOn(taxable, year, employmentIncome, provinceCode) {
	return personalTaxBreakdown(taxable, year, employmentIncome, provinceCode).total;
}
function lowestCombinedRate(config, provCfgOrCode) {
	var provCfg = typeof provCfgOrCode === 'string'
		? provinceConfigFor({ config: config }, provCfgOrCode)
		: (provCfgOrCode || config.provinces.BC);
	return config.federal.brackets[0].rate + provCfg.brackets[0].rate;
}
function topCombinedRate(config, provCfg) {
	var fedTop = config.federal.brackets[config.federal.brackets.length - 1].rate;
	var provTop = provCfg.brackets[provCfg.brackets.length - 1].rate;
	return fedTop + provTop;
}
function selfEmployedCpp(netBusinessIncome, config, provinceCode) {
	var plan = cppPlanConfig(config, provinceCode);
	var income = Math.max(0, num(netBusinessIncome));
	var baseEarnings = Math.max(0, Math.min(plan.ympe, income) - plan.exemption);
	var cpp1 = baseEarnings * plan.selfRate;
	var cpp2Earnings = Math.max(0, Math.min(plan.cpp2Yampe, income) - plan.ympe);
	var cpp2 = cpp2Earnings * plan.cpp2SelfRate;
	return cpp1 + cpp2;
}
function employeeCppOnSalary(salary, config, provinceCode) {
	var plan = cppPlanConfig(config, provinceCode);
	var earnings = Math.max(0, num(salary));
	var base = Math.max(0, Math.min(plan.ympe, earnings) - plan.exemption) * plan.employeeRate;
	var extra = Math.max(0, Math.min(plan.cpp2Yampe, earnings) - plan.ympe) * plan.cpp2EmployeeRate;
	return round2(base + extra);
}
function payrollEstimatesFor(gross, config, provinceCode) {
	var plan = cppPlanConfig(config, provinceCode);
	var earnings = Math.max(0, num(gross));
	var cppEmp = Math.max(0, Math.min(plan.ympe, earnings) - plan.exemption) * plan.employeeRate +
		Math.max(0, Math.min(plan.cpp2Yampe, earnings) - plan.ympe) * plan.cpp2EmployeeRate;
	var cppEr = cppEmp * (plan.employerRate / Math.max(plan.employeeRate, 0.0001));
	var eiRate = provinceCode === 'QC' ? config.ei.quebecEmployeeRate : config.ei.federalEmployeeRate;
	var eiEmp = Math.min(config.ei.maxInsurable, earnings) * eiRate;
	var eiEr = eiEmp * config.ei.employerMultiplier;
	return { cppEmployee: round2(cppEmp), cppEmployer: round2(cppEr), eiEmployee: round2(eiEmp), eiEmployer: round2(eiEr) };
}
function donationCredit(donations, taxableIncome, config, provCfg) {
	var d = Math.max(0, num(donations));
	if (!d) return 0;
	var lowRate = 0.15 + provCfg.brackets[0].rate;
	var fedHigh = 0.29 + (taxableIncome > config.federal.brackets[config.federal.brackets.length - 2].upTo ? 0.04 : 0);
	var highRate = fedHigh + provCfg.brackets[provCfg.brackets.length - 1].rate;
	return Math.min(d, 200) * lowRate + Math.max(0, d - 200) * highRate;
}
function medicalCredit(medical, taxableIncome, config, provCfg) {
	var m = Math.max(0, num(medical));
	if (!m) return 0;
	var threshold = Math.max(config.medicalThresholdFederal, Math.max(0, num(taxableIncome)) * 0.03);
	var rate = 0.15 + provCfg.brackets[0].rate;
	return Math.max(0, m - threshold) * rate;
}

/* ── Personal / sole-prop tax estimate ── */
function computePersonalTaxEstimate() {
	var totals = ledgerTotals();
	var mode = currentMode();
	var yearInfo = taxConfigFor(DB.profile.taxYear);
	var provCode = currentProvince();
	var provCfg = provinceConfigFor(yearInfo, provCode);
	var cfg = yearInfo.config;
	var empFromTx = txCategorySum('income', ['employmentIncome']);
	var otherFromTx = txCategorySum('income', ['otherIncome']);
	var interestFromTx = txCategorySum('income', ['interestIncome']);
	var empIncome = Math.max(num(DB.profile.employmentIncome), empFromTx);
	var otherInc = Math.max(num(DB.profile.otherIncome), otherFromTx + interestFromTx);
	var businessNet = mode === 'soleProp' ? Math.max(0, totals.bizNet) : 0;
	var personalDeductions = txCategorySum('expense', ['rrspContribution', 'fhsaContribution', 'childCare', 'employmentExpenses', 'unionDues', 'otherDeduction']);
	var taxableIncome = Math.max(0, businessNet + empIncome + otherInc - personalDeductions);
	var breakdown = personalTaxBreakdown(taxableIncome, yearInfo.year, empIncome, provCode);
	var cpp = mode === 'soleProp' ? selfEmployedCpp(businessNet, cfg, provCode) : 0;
	var donations = txCategorySum('expense', ['charitableDonations']);
	var medical = txCategorySum('expense', ['medicalExpenses']);
	var credits = Math.min(breakdown.total, donationCredit(donations, taxableIncome, cfg, provCfg) + medicalCredit(medical, taxableIncome, cfg, provCfg));
	var finalIncomeTax = Math.max(0, breakdown.total - credits);
	var planLabel = provCode === 'QC' ? 'QPP' : 'CPP';
	var out = {
		amount: finalIncomeTax,
		incomeTaxBeforeCredits: breakdown.total,
		credits: credits,
		cpp: cpp,
		federal: breakdown.federal,
		provincial: breakdown.provincial,
		provinceCode: provCode,
		provinceName: provCfg.name,
		taxableIncome: taxableIncome,
		taxYearUsed: yearInfo.year,
		exactYear: yearInfo.exact,
		label: 'Personal income tax (federal + ' + provCfg.name + ' estimate)',
		note: 'Planning estimate only — not a filing figure. Uses ' + yearInfo.year + ' federal + ' + provCfg.name + ' rates' + (yearInfo.exact ? '' : ' (no ' + DB.profile.taxYear + ' rate table; nearest supported year ' + yearInfo.year + ' shown)') + '. Major credits/surtaxes only; verify with an accountant.',
		breakdown: [
			{ label: 'Business net income (T2125)', amount: businessNet },
			{ label: 'Employment + other income', amount: empIncome + otherInc },
			{ label: 'Personal deductions (RRSP, FHSA, child care, etc.)', amount: -personalDeductions },
			{ label: 'Federal tax (after basic credit)', amount: breakdown.federal },
			{ label: provCfg.name + ' tax (after basic credit & major credits)', amount: breakdown.provincial },
			{ label: 'Donation + medical credits', amount: -credits },
			{ label: planLabel + ' (self-employed, on business net income)', amount: cpp }
		]
	};
	return out;
}

/* ── Corporate tax estimate ── */
function computeCorporateTaxOn(income, options) {
	var yearInfo = taxConfigFor((options && options.year) || DB.profile.taxYear);
	var provCode = (options && options.province) || currentProvince();
	var cfg = yearInfo.config;
	var corpCfg = cfg.corp;
	var provCorp = corpCfg.provinces[provCode] || corpCfg.provinces.BC;
	var isCcpc = options && options.isCcpc != null ? !!options.isCcpc : (DB.corp.isCcpc === 'yes');
	var sbdEligible = options && options.sbdEligible != null ? !!options.sbdEligible : (isCcpc && DB.corp.sbdEligible === 'yes');
	var businessLimit = Math.max(0, num(options && options.businessLimit != null ? options.businessLimit : DB.corp.businessLimit) || 500000);
	var activeIncome = Math.max(0, num(income));
	var fedLimit = Math.min(corpCfg.federal.limit, businessLimit);
	var provLimit = Math.min(provCorp.sbdLimit, businessLimit);
	var fedSbdIncome = sbdEligible ? Math.min(activeIncome, fedLimit) : 0;
	var provSbdIncome = sbdEligible ? Math.min(activeIncome, provLimit) : 0;
	var fedTax = fedSbdIncome * corpCfg.federal.sbd + (activeIncome - fedSbdIncome) * corpCfg.federal.general;
	var provTax = provSbdIncome * provCorp.sbd + (activeIncome - provSbdIncome) * provCorp.general;
	return {
		federal: round2(fedTax), provincial: round2(provTax), total: round2(fedTax + provTax),
		fedSbdIncome: fedSbdIncome, provSbdIncome: provSbdIncome,
		fedLimit: fedLimit, provLimit: provLimit,
		federalGeneral: corpCfg.federal.general, federalSbd: corpCfg.federal.sbd,
		provGeneral: provCorp.general, provSbd: provCorp.sbd,
		provinceCode: provCode, provinceName: provCorp.name || provinceNameOf(provCode),
		year: yearInfo.year, exact: yearInfo.exact, isCcpc: isCcpc, sbdEligible: sbdEligible
	};
}
function computeCorporateTaxEstimate() {
	var totals = ledgerTotals();
	var yearInfo = taxConfigFor(DB.profile.taxYear);
	var provCode = currentProvince();
	var provCfg = provinceConfigFor(yearInfo, provCode);
	var activeIncome = Math.max(0, totals.bizNet);
	var investmentIncome = Math.max(0, num(DB.corp.investmentIncome));
	var taxable = activeIncome + investmentIncome;
	var est = computeCorporateTaxOn(taxable, { year: yearInfo.year, province: provCode, isCcpc: DB.corp.isCcpc === 'yes', sbdEligible: DB.corp.isCcpc === 'yes' && DB.corp.sbdEligible === 'yes', businessLimit: num(DB.corp.businessLimit) || 500000 });
	var afterTax = Math.max(0, taxable - est.total);
	var openingRe = num(DB.corp.openingRetainedEarnings);
	var dividendsPaid = num(DB.corp.dividendsPaid);
	var closingRe = openingRe + afterTax - dividendsPaid;
	var instalments = num(DB.corp.instalments);
	var balanceOwing = Math.max(0, est.total - instalments);
	var effectiveRate = taxable > 0 ? est.total / taxable : 0;
	return {
		amount: est.total, federal: est.federal, provincial: est.provincial,
		activeIncome: activeIncome, investmentIncome: investmentIncome, taxable: taxable,
		afterTax: afterTax, effectiveRate: effectiveRate, closingRetainedEarnings: closingRe,
		instalments: instalments, balanceOwing: balanceOwing,
		estimatedTax: est, taxYearUsed: yearInfo.year, exactYear: yearInfo.exact,
		provinceCode: provCode, provinceName: provCfg.name,
		label: 'Corporate income tax (federal + ' + provCfg.name + ' estimate)',
		note: 'Planning estimate only — not a T2 filing figure. Uses ' + yearInfo.year + ' federal + ' + provCfg.name + ' corporate rates and the small business deduction assuming a CCPC with eligible active business income.' + (yearInfo.exact ? '' : ' No ' + DB.profile.taxYear + ' table; nearest year ' + yearInfo.year + ' shown.') + ' Refundable taxes, SBD grind, provincial credits and mid-year rate changes are not modeled; verify with an accountant.',
		breakdown: [
			{ label: 'Active business income (ledger net)', amount: activeIncome },
			{ label: 'Investment / passive income', amount: investmentIncome },
			{ label: 'Federal corporate tax', amount: est.federal },
			{ label: provCfg.name + ' corporate tax', amount: est.provincial },
			{ label: 'After-tax income', amount: afterTax }
		]
	};
}
function computeOwnerCompPlanner() {
	var yearInfo = taxConfigFor(DB.profile.taxYear);
	var provCode = currentProvince();
	var cfg = yearInfo.config;
	var provCfg = provinceConfigFor(yearInfo, provCode);
	var pretax = Math.max(0, num(DB.planner.income));
	if (!pretax) {
		// default to active business income when the planner input is empty
		pretax = Math.max(0, ledgerTotals().bizNet);
	}
	var sal = Math.max(0, num(DB.planner.income) || pretax);
	// Salary route: solve salary + employer CPP/QPP = pre-tax income
	var salary = sal;
	for (var i = 0; i < 30; i++) {
		var erCpp = employeeCppOnSalary(salary, cfg, provCode);
		var next = Math.max(0, sal - erCpp);
		if (Math.abs(next - salary) < 0.01) { salary = next; break; }
		salary = next;
	}
	var employeeCpp = employeeCppOnSalary(salary, cfg, provCode);
	var employerCpp = employeeCppOnSalary(salary, cfg, provCode);
	var salaryPersonalTax = personalTaxBreakdown(salary, yearInfo.year, salary, provCode);
	var salaryPersonalTaxTotal = Math.max(0, salaryPersonalTax.total - donationCredit(0, salary, cfg, provCfg) - medicalCredit(0, salary, cfg, provCfg));
	var salaryNetCash = Math.max(0, salary - employeeCpp - salaryPersonalTaxTotal);
	var salaryTotalTax = sal - salaryNetCash;

	// Dividend route: corporate tax on pre-tax income, then non-eligible dividend
	var corp = computeCorporateTaxOn(sal, { year: yearInfo.year, province: provCode, isCcpc: true, sbdEligible: true, businessLimit: num(DB.corp.businessLimit) || 500000 });
	var dividend = Math.max(0, sal - corp.total);
	var grossedUp = dividend * (1 + cfg.dividendGrossUp);
	var fedDivTax = federalTaxOn(grossedUp, cfg, 0, provCode);
	var fedDtc = Math.min(fedDivTax, grossedUp * cfg.federalDtcNonEligible);
	var provDivTax = provinceTaxOn(grossedUp, provCfg, cfg);
	var provDtcRate = (cfg.dtcNonEligible && cfg.dtcNonEligible[provCode]) || 0;
	var provDtc = Math.min(provDivTax, grossedUp * provDtcRate);
	var divPersonalTax = Math.max(0, fedDivTax - fedDtc) + Math.max(0, provDivTax - provDtc);
	var divNetCash = Math.max(0, dividend - divPersonalTax);
	var divTotalTax = sal - divNetCash;
	return {
		pretax: sal, salary: salary, employerCpp: employerCpp, employeeCpp: employeeCpp,
		salaryPersonalTax: salaryPersonalTaxTotal, salaryNetCash: salaryNetCash, salaryTotalTax: salaryTotalTax,
		corporateTaxOnDividendRoute: corp.total, dividend: dividend, grossedUp: grossedUp,
		fedDivTax: fedDivTax, provDivTax: provDivTax, fedDtc: fedDtc, provDtc: provDtc,
		divPersonalTax: divPersonalTax, divNetCash: divNetCash, divTotalTax: divTotalTax,
		provinceCode: provCode, provinceName: provCfg.name, taxYearUsed: yearInfo.year, exactYear: yearInfo.exact,
		planLabel: provCode === 'QC' ? 'QPP' : 'CPP'
	};
}

/* ── Non-profit summary ── */
function computeNpoSummary() {
	var totals = ledgerTotals();
	var yearInfo = taxConfigFor(DB.profile.taxYear);
	var st = salesTaxConfig();
	var revenue = totals.inc;
	var donations = txCategorySum('income', ['donationsReceived']);
	var grants = txCategorySum('income', ['grantsReceived']);
	var programRevenue = txCategorySum('income', ['programRevenue']);
	var fundraisingRevenue = txCategorySum('income', ['fundraisingRevenue']);
	var otherRevenue = txCategorySum('income', ['sales', 'services', 'interestIncome', 'otherIncome']);
	var expenses = totals.exp;
	var surplus = revenue - expenses;
	var allocation = { program: 0, admin: 0, fundraising: 0 };
	activeTransactions().forEach(function (t) {
		if (t.type !== 'expense' || !isInTaxYear(t.date)) return;
		var bucket = isNpoAllocationValid(t.allocation) ? t.allocation : defaultAllocationForCategory(t.category);
		allocation[bucket] += num(t.amount);
	});
	var allocationTotal = allocation.program + allocation.admin + allocation.fundraising;
	// Federal portion of GST/HST paid on eligible expenses
	var federalGstPaid = 0;
	activeTransactions().forEach(function (t) {
		if (t.type !== 'expense' || !isInTaxYear(t.date)) return;
		if (isPersonalDeductionCategory(t.category)) return;
		var g = txGst(t);
		if (g) {
			if (st.hst) federalGstPaid += g * (0.05 / st.taxRate);
			else federalGstPaid += g;
		}
	});
	var orgType = DB.npo.orgType || 'npo';
	var rebateRate = orgType === 'charity' ? 0.5 : 0;
	var rebate = federalGstPaid * rebateRate;
	return {
		revenue: revenue, donations: donations, grants: grants, programRevenue: programRevenue,
		fundraisingRevenue: fundraisingRevenue, otherRevenue: otherRevenue,
		expenses: expenses, surplus: surplus, allocation: allocation, allocationTotal: allocationTotal,
		federalGstPaid: federalGstPaid, rebateRate: rebateRate, rebate: rebate,
		orgType: orgType, taxYearUsed: yearInfo.year, exactYear: yearInfo.exact,
		provinceCode: currentProvince(), provinceName: provinceConfigFor(yearInfo, currentProvince()).name,
		taxLabel: st.taxLabel, provName: st.provName
	};
}
function primaryTaxSummary() {
	var mode = currentMode();
	if (mode === 'corporation') return computeCorporateTaxEstimate();
	if (mode === 'nonprofit') return computeNpoSummary();
	return computePersonalTaxEstimate();
}

/* ══ DB lifecycle ══ */
function freshDB() {
	var ty = parseInt(tool.param('taxYear', String(DEFAULT_TAX_YEAR)), 10);
	if (isNaN(ty) || !TAX_YEARS[ty]) ty = DEFAULT_TAX_YEAR;
	return {
		version: '2.0.0',
		_instanceId: '',
		_parentRecordId: '',
		profile: {
			country: 'CA', province: 'BC', entityType: 'soleProp', taxYear: ty, setupComplete: false,
			businessName: '', gstRegistered: 'yes', gstNumber: '', gstFrequency: 'annual',
			pstRegistered: 'no', industry: 'consulting', employmentIncome: 0, otherIncome: 0
		},
		corp: {
			isCcpc: 'yes', sbdEligible: 'yes', businessLimit: 500000, investmentIncome: 0,
			openingRetainedEarnings: 0, dividendsPaid: 0, instalments: 0
		},
		npo: { orgType: 'npo', regNumber: '' },
		planner: { income: 100000 },
		docs: [], transactions: [], evidenceLinks: [], assets: [], payroll: [],
		checklist: [], suggestions: [], questions: [], activity: [],
		gstAdj: { debits: 0, credits: 0 },
		saver: { available: 0, rrsp: 0, fhsa: 0, tfsa: 0, donations: 0, medical: 0, aiSuggestions: '' },
		chatMessages: [], activeSessionId: '',
		_theme: 'light'
	};
}
function normalizeDB(val) {
	var d = val && typeof val === 'object' ? val : {};
	var fresh = freshDB();
	var db = fresh;
	if (d.version) db.version = '2.0.0';
	if (d._instanceId) db._instanceId = d._instanceId;
	if (d._parentRecordId) db._parentRecordId = d._parentRecordId;
	db.profile = Object.assign({}, fresh.profile, d.profile || {});
	var countryCode = COUNTRIES[db.profile.country] ? db.profile.country : 'CA';
	db.profile.country = countryCode;
	var country = COUNTRIES[countryCode];
	var provinceValid = country.provinces.some(function (p) { return p.code === db.profile.province; });
	if (!provinceValid) db.profile.province = country.defaultProvince;
	var legacyEntity = db.profile.entityType;
	if (!ENTITY_TYPES[legacyEntity]) db.profile.entityType = legacyEntity === 'personal' ? 'personal' : 'soleProp';
	db.profile.taxYear = parseInt(db.profile.taxYear, 10) || fresh.profile.taxYear;
	if (d.profile && typeof d.profile.setupComplete === 'boolean') db.profile.setupComplete = d.profile.setupComplete;
	else if (d && (d.version || (d.profile && (d.profile.businessName || d.profile.entityType)))) db.profile.setupComplete = true;
	delete db.profile.fiscalYearEnd;
	db.corp = Object.assign({}, fresh.corp, d.corp || {});
	db.npo = Object.assign({}, fresh.npo, d.npo || {});
	db.planner = Object.assign({}, fresh.planner, d.planner || {});
	db.gstAdj = Object.assign({}, fresh.gstAdj, d.gstAdj || {});
	db.saver = Object.assign({}, fresh.saver, d.saver || {});
	db.docs = Array.isArray(d.docs) ? d.docs : [];
	db.docs.forEach(function (doc) { doc.kind = normalizeDocKind(doc.kind); });
        db.transactions = Array.isArray(d.transactions) ? d.transactions : [];
        db.transactions.forEach(function (transaction) {
                transaction.reviewStatus = normalizeReviewStatus(transaction.reviewStatus);
                if (!Array.isArray(transaction.evidenceDocIds)) transaction.evidenceDocIds = [];
        });
        db.evidenceLinks = Array.isArray(d.evidenceLinks) ? d.evidenceLinks : [];
        var validTransactionIds = {};
        db.transactions.forEach(function (transaction) { validTransactionIds[transaction.id] = true; });
        var validDocumentIds = {};
        db.docs.forEach(function (doc) { validDocumentIds[doc.id] = true; });
        var seenEvidencePairs = {};
        var cleanEvidenceLinks = [];
        db.evidenceLinks.forEach(function (link) {
                if (!link || !link.transactionId || !link.docId) return;
                if (!validTransactionIds[link.transactionId] || !validDocumentIds[link.docId]) return;
                var pairKey = link.transactionId + '|' + link.docId;
                if (seenEvidencePairs[pairKey]) return;
                seenEvidencePairs[pairKey] = true;
                cleanEvidenceLinks.push({
                        id: link.id || genId(),
                        transactionId: String(link.transactionId),
                        docId: String(link.docId),
                        amountApplied: round2(Math.max(0, num(link.amountApplied))),
                        amountSource: link.amountSource === 'manual' ? 'manual' : 'default',
                        createdAt: link.createdAt || nowIso(),
                        updatedAt: link.updatedAt || nowIso()
                });
        });
        db.evidenceLinks = cleanEvidenceLinks;
        db.transactions.forEach(function (transaction) {
                transaction.evidenceDocIds.forEach(function (docId) {
                        if (!docId || seenEvidencePairs[transaction.id + '|' + docId]) return;
                        var legacyDoc = db.docs.find(function (doc) { return doc.id === docId; });
                        if (!legacyDoc) return;
                        seenEvidencePairs[transaction.id + '|' + docId] = true;
                        db.evidenceLinks.push({
                                id: genId(), transactionId: transaction.id, docId: docId,
                                amountApplied: legacyDefaultEvidenceLinkAmount(legacyDoc, transaction), amountSource: 'default',
                                createdAt: nowIso(), updatedAt: nowIso()
                        });
                });
        });
        db.transactions.forEach(function (transaction) {
                var mirroredDocIds = [];
                db.evidenceLinks.forEach(function (link) {
                        if (link.transactionId === transaction.id && mirroredDocIds.indexOf(link.docId) < 0) mirroredDocIds.push(link.docId);
                });
                transaction.evidenceDocIds = mirroredDocIds;
        });
	db.assets = Array.isArray(d.assets) ? d.assets : [];
	db.payroll = Array.isArray(d.payroll) ? d.payroll : [];
	db.checklist = Array.isArray(d.checklist) ? d.checklist : [];
	db.suggestions = Array.isArray(d.suggestions) ? d.suggestions : [];
	db.questions = Array.isArray(d.questions) ? d.questions : [];
	db.activity = Array.isArray(d.activity) ? d.activity : [];
	db.chatMessages = Array.isArray(d.chatMessages) ? d.chatMessages : [];
	db.activeSessionId = d.activeSessionId || '';
	db._theme = d._theme || 'light';
	return db;
}
function persist() {
	DB._lastSavedAt = Date.now();
	try { tool.setValue(DB); } catch (e) {}
	_lastRendered = JSON.stringify(DB);
	var s = el('topbar-save');
	if (s) { s.textContent = '✓ Saved ' + new Date().toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit' }); }
	try { tool.resize(); } catch (e) {}
}
function pushActivity(type, text) {
	DB.activity.unshift({ t: nowIso(), type: type || 'info', text: text });
	if (DB.activity.length > 60) DB.activity.length = 60;
}

/* ══ Checklist (mode-aware) ══ */
function defaultChecklist(mode) {
	mode = mode || currentMode();
	var items = [
		{ id: 'ck-bank', label: 'All 12 months of bank & credit-card statements', done: false, source: 'system' },
		{ id: 'ck-receipts', label: 'Expense receipts & supporting documents', done: false, source: 'system' }
	];
	if (mode === 'personal') {
		items.push(
			{ id: 'ck-t4', label: 'T4 / T4A / T5 and other tax slips', done: false, source: 'system' },
			{ id: 'ck-rrsp', label: 'RRSP / FHSA contribution receipts', done: false, source: 'system' },
			{ id: 'ck-medical', label: 'Medical expense receipts', done: false, source: 'system' },
			{ id: 'ck-donations', label: 'Charitable donation receipts', done: false, source: 'system' },
			{ id: 'ck-prior', label: 'Prior-year notice of assessment', done: false, source: 'system' }
		);
	} else if (mode === 'soleProp') {
		items.push(
			{ id: 'ck-invoices', label: 'All sales invoices issued during the year', done: false, source: 'system' },
			{ id: 'ck-t4', label: 'T4 / T4A / T5 slips (personal income)', done: false, source: 'system' },
			{ id: 'ck-gst-prior', label: 'Prior-year GST/HST return + notice of assessment', done: false, source: 'system' },
			{ id: 'ck-assets', label: 'List of equipment & asset purchases (CCA)', done: false, source: 'system' },
			{ id: 'ck-vehicle', label: 'Vehicle logbook — business km', done: false, source: 'system' },
			{ id: 'ck-homeoffice', label: 'Home-office details (area & expenses)', done: false, source: 'system' },
			{ id: 'ck-payroll', label: 'Payroll records & remittance confirmations (if you have staff)', done: false, source: 'system' }
		);
	} else if (mode === 'corporation') {
		items.push(
			{ id: 'ck-financials', label: 'Year-end financial statements (balance sheet + income statement)', done: false, source: 'system' },
			{ id: 'ck-t2', label: 'T2 return schedule + GIFI data', done: false, source: 'system' },
			{ id: 'ck-instalments', label: 'Corporate tax instalment confirmations', done: false, source: 'system' },
			{ id: 'ck-payroll', label: 'Payroll summary, T4/T5 drafts and remittances', done: false, source: 'system' },
			{ id: 'ck-gst', label: 'GST/HST returns for all filing periods', done: false, source: 'system' },
			{ id: 'ck-shareholder', label: 'Shareholder loan, dividends and retained earnings details', done: false, source: 'system' },
			{ id: 'ck-assets', label: 'CCA schedule for equipment, vehicles and computers', done: false, source: 'system' },
			{ id: 'ck-prov', label: 'Provincial corporate filing / annual return', done: false, source: 'system' }
		);
	} else if (mode === 'nonprofit') {
		items.push(
			{ id: 'ck-registration', label: 'Registration documents (charity / NPO / T1044 / T3010)', done: false, source: 'system' },
			{ id: 'ck-donation-receipts', label: 'Official donation receipts and sequential numbering', done: false, source: 'system' },
			{ id: 'ck-grants', label: 'Grant agreements and funding reports', done: false, source: 'system' },
			{ id: 'ck-board', label: 'Board-approved financial statements and minutes', done: false, source: 'system' },
			{ id: 'ck-allocation', label: 'Allocation of expenses (program / admin / fundraising)', done: false, source: 'system' },
			{ id: 'ck-gst-rebate', label: 'GST/HST rebate claim (charities) and sales tax records', done: false, source: 'system' },
			{ id: 'ck-payroll', label: 'Payroll records, T4s and remittances', done: false, source: 'system' }
		);
	}
	items.push(
		{ id: 'ck-review', label: 'Review every AI-classified transaction', done: false, source: 'system' },
		{ id: 'ck-accountant', label: 'Send package to accountant / verify figures', done: false, source: 'system' }
	);
	return items;
}
function ensureChecklist() {
	var defaults = defaultChecklist(currentMode());
	if (!DB.checklist.length) DB.checklist = defaults;
	else {
		defaults.forEach(function (c) {
			if (!DB.checklist.some(function (x) { return x.id === c.id || x.label === c.label; })) DB.checklist.push(c);
		});
	}
}
function resetChecklistForMode() {
	var defaults = defaultChecklist(currentMode());
	var defaultIds = {};
	defaults.forEach(function (c) { defaultIds[c.id] = 1; });
	DB.checklist = DB.checklist.filter(function (c) {
		if (c.source === 'system') return !!defaultIds[c.id];
		return true;
	});
	ensureChecklist();
}
function addChecklistItem(item) {
	var label = String(item.label || '').slice(0, 160);
	if (!label) return;
	if (DB.checklist.some(function (c) { return c.label === label; })) return;
	DB.checklist.push({ id: genId(), label: label, done: false, source: item.source || 'ai' });
}
function toggleChecklist(id) {
	if (isReadOnly) return;
	var c = DB.checklist.find(function (x) { return x.id === id; });
	if (!c) return;
	c.done = !c.done;
	if (c.done) pushActivity('check', '✓ ' + c.label);
	persist(); refreshAll();
}

/* ══ Instance ID (session isolation) ══ */
function resolveInstanceId() {
	if (DB._instanceId && DB._instanceId.length > 20) return DB._instanceId;
	var parentRecordId = '';
	try {
		var q = window.location.search || '';
		var m = q.match(/[?&](objectId|recordId)=([^&?#]+)/);
		if (m) parentRecordId = decodeURIComponent(m[2]);
	} catch (e) {}
	if (!parentRecordId) {
		try { parentRecordId = String(tool.param('objectId', '') || tool.param('recordId', '')); } catch (e) {}
	}
	if (!parentRecordId) {
		try {
			var fields = tool.getFields();
			if (fields && (fields._id || fields.id)) parentRecordId = String(fields._id || fields.id);
		} catch (e) {}
	}
	var suffix = Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
	DB._instanceId = parentRecordId ? 'rec_' + parentRecordId + '_' + suffix : 'inst_' + suffix;
	return DB._instanceId;
}

/* ══ AI chat session CRUD ══ */
function loadSessions(cb) {
	if (typeof tool.requestObjects !== 'function') { _sessionsError = true; _sessionsLoaded = true; if (cb) cb([]); return; }
	tool.requestObjects('query', { mainObjectType: SESSION_TYPE }, function (err, result) {
		if (err) {
			_sessionsError = true; _sessionsLoaded = true;
			if (cb) cb([]);
			return;
		}
		var all = (result && result.objects) ? result.objects : [];
		var myId = resolveInstanceId();
		_sessions = [];
		all.forEach(function (obj) {
			var dcb = ((obj.productData || {}).data_categoriesBased || {});
			if (dcb._toolInstanceId === myId) _sessions.push(obj);
			else if (!dcb._toolInstanceId && obj._parentObjectId === DB._parentRecordId) {
				_sessions.push(obj);
				if (typeof tool.requestObjects === 'function') {
					tool.requestObjects('update', {
						mainObjectType: SESSION_TYPE, objectId: obj.id,
						productData: { data_categoriesBased: { _toolInstanceId: myId } }
					}, function () {});
				}
			}
		});
		_sessions.sort(function (a, b) { return String(b.updated || '') > String(a.updated || '') ? 1 : -1; });
		_sessionsLoaded = true;
		if (cb) cb(_sessions);
	});
}
function createSession(cb) {
	if (_sessionsError) { if (cb) cb(null); return; }
	var user = tool.getUser() || {};
	tool.requestObjects('create', {
		mainObjectType: SESSION_TYPE,
		name: 'New Chat',
		productData: {
			data_categoriesBased: {
				messages: [],
				createdAt: nowIso(),
				updatedAt: nowIso(),
				createdBy: { userId: user.id || 'anon', userName: user.name || 'Anonymous' },
				_toolInstanceId: resolveInstanceId()
			}
		}
	}, function (err, result) {
		if (err) { _sessionsError = true; if (cb) cb(null); return; }
		var session = result.object;
		if (session._parentObjectId && !DB._parentRecordId) DB._parentRecordId = session._parentObjectId;
		_sessions.unshift(session);
		if (cb) cb(session);
	});
}
function saveCurrentSession() {
	if (!_activeSessionId || _sessionsError) return;
	if (typeof tool.requestObjects !== 'function') return;
	tool.requestObjects('update', {
		mainObjectType: SESSION_TYPE,
		objectId: _activeSessionId,
		productData: { data_categoriesBased: { messages: CHAT.messages, updatedAt: nowIso() } }
	}, function (err) { if (err) console.warn('[TaxPreparation] session save error:', err); });
}
function autoTitleSession() {
	if (!_activeSessionId || _sessionsError) return;
	var session = _sessions.find(function (s) { return s.id === _activeSessionId; });
	if (!session || (session.name && session.name !== 'New Chat')) return;
	var first = CHAT.messages.find(function (m) { return m.role === 'user' && m.text; });
	if (!first) return;
	var title = first.text.replace(/\s+/g, ' ').trim().slice(0, 60);
	tool.requestObjects('update', { mainObjectType: SESSION_TYPE, objectId: _activeSessionId, name: title }, function () {
		session.name = title;
		renderSessionList();
	});
}
function ensureChatSession(cb) {
	if (_activeSessionId) { cb(); return; }
	if (_sessionsError || typeof tool.requestObjects !== 'function') { _sessionsError = true; cb(); return; }
	createSession(function (session) {
		if (!session) { _sessionsError = true; cb(); return; }
		_activeSessionId = session.id;
		DB.activeSessionId = session.id;
		persist();
		saveCurrentSession();
		cb();
	});
}
function deleteChatSession(id) {
	if (_activeSessionId === id) {
		_activeSessionId = '';
		DB.activeSessionId = '';
		CHAT.messages = [];
		DB.chatMessages = [];
	}
	var i = _sessions.findIndex(function (s) { return s.id === id; });
	if (i > -1) _sessions.splice(i, 1);
	if (typeof tool.requestObjects === 'function') {
		tool.requestObjects('delete', { mainObjectType: SESSION_TYPE, objectId: id }, function (err) {
			if (err) notify('Delete failed: ' + err, 'error');
		});
	}
	persist();
	renderSessionList();
	renderChatMessages();
}
function chatSessionClick(id) {
	if (id === _activeSessionId) return;
	if (_activeSessionId) saveCurrentSession();
	var session = _sessions.find(function (s) { return s.id === id; });
	if (!session) return;
	_activeSessionId = id;
	DB.activeSessionId = id;
	var dcb = ((session.productData || {}).data_categoriesBased || {});
	CHAT.messages = dcb.messages || [];
	DB.chatMessages = CHAT.messages;
	persist();
	renderSessionList();
	renderChatMessages();
}

/* ══ Ledger math ══ */
function isInTaxYear(d) { return yearOf(d) === parseInt(DB.profile.taxYear, 10); }
function gstExemptIncomeCategory(cat) {
	if (cat === 'employmentIncome' || cat === 'interestIncome' || cat === 'otherIncome') return true;
	if (currentMode() === 'nonprofit' && (cat === 'donationsReceived' || cat === 'grantsReceived')) return true;
	return false;
}
function txGst(tx) {
	var st = salesTaxConfig();
	if (tx.type === 'income') {
		if (gstExemptIncomeCategory(tx.category) || DB.profile.gstRegistered !== 'yes') return 0;
		if (tx.gstAmount != null) return num(tx.gstAmount);
		return tx.gstIncluded ? num(tx.amount) * st.taxRate / (1 + st.taxRate) : num(tx.amount) * st.taxRate;
	}
	if (isPersonalDeductionCategory(tx.category)) return 0;
	if (tx.gstAmount != null) return num(tx.gstAmount);
	return tx.gstIncluded ? num(tx.amount) * st.taxRate / (1 + st.taxRate) : 0;
}
function txPst(tx) {
	var st = salesTaxConfig();
	if (tx.type !== 'expense' || !st.provRate) return 0;
	if (isPersonalDeductionCategory(tx.category)) return 0;
	if (tx.pstAmount != null) return num(tx.pstAmount);
	return 0;
}
function txDeductible(tx) {
	if (tx.type !== 'expense') return 0;
	if (isPersonalDeductionCategory(tx.category)) return 0;
	return tx.category === 'meals' ? num(tx.amount) * 0.5 : num(tx.amount);
}
function ledgerTotals() {
	var inc = 0, exp = 0, bizInc = 0, bizExp = 0, personal = 0, personalDed = 0, deductible = 0;
	var mode = currentMode();
	var isPersonalMode = mode === 'personal' || mode === 'soleProp';
	var invoiceRevenue = invoiceRevenueTotal();
	activeTransactions().forEach(function (t) {
		var amount = num(t.amount);
		if (t.type === 'income') {
			if (transactionIsInvoicePayment(t)) return;
			inc += amount;
			if (isPersonalMode && isPersonalIncomeCategory(t.category)) personal += amount;
			else bizInc += amount;
		} else {
			exp += amount;
			if (isPersonalMode && isPersonalDeductionCategory(t.category)) personalDed += amount;
			else bizExp += amount;
			deductible += txDeductible(t);
		}
	});
	if (invoiceRevenue > 0) {
		inc += invoiceRevenue;
		bizInc += invoiceRevenue;
	}
	return { inc: inc, exp: exp, bizInc: bizInc, bizExp: bizExp, bizNet: bizInc - bizExp, personal: personal, personalDed: personalDed, deductible: deductible };
}
function txCategorySum(type, cats) {
	var categoryTotal = activeTransactions().reduce(function (sum, transaction) {
		if (transaction.type !== type) return sum;
		if (type === 'income' && transactionIsInvoicePayment(transaction)) return sum;
		if (cats.indexOf(transaction.category) > -1) return sum + num(transaction.amount);
		return sum;
	}, 0);
	if (type === 'income' && cats.indexOf('sales') > -1) categoryTotal += invoiceRevenueTotal();
	return round2(categoryTotal);
}
function byCategory(type) {
	var map = {};
	activeTransactions().forEach(function (transaction) {
		if (transaction.type !== type) return;
		if (type === 'income' && transactionIsInvoicePayment(transaction)) return;
		map[transaction.category] = (map[transaction.category] || 0) + num(transaction.amount);
	});
	if (type === 'income') map.sales = (map.sales || 0) + invoiceRevenueTotal();
	return allCategories(type).map(function (category) { return { id: category.id, label: category.label, amount: map[category.id] || 0 }; })
		.filter(function (row) { return row.amount > 0; });
}
function gstTotals() {
	var collected = 0, itc = 0, pstPaid = 0, revenue = 0;
	var monthly = {};
	for (var m = 1; m <= 12; m++) monthly[m] = { rev: 0, col: 0, itc: 0 };
	activeTransactions().forEach(function (t) {
		if (!t.date || !isInTaxYear(t.date)) return;
		var monthNumber = parseInt(String(t.date).slice(5, 7), 10);
		if (!monthly[monthNumber]) return;
		if (t.type === 'income') {
			if (transactionIsInvoicePayment(t)) return;
			if (gstExemptIncomeCategory(t.category)) return;
			monthly[monthNumber].rev += num(t.amount);
			var g = txGst(t);
			monthly[monthNumber].col += g;
			collected += g;
			revenue += num(t.amount);
		} else {
			var it = DB.profile.gstRegistered === 'yes' ? txGst(t) : 0;
			monthly[monthNumber].itc += it;
			itc += it;
			pstPaid += txPst(t);
		}
	});
	invoiceRevenueDocuments().forEach(function (doc) {
		var invoiceDate = evidenceDocDate(doc);
		if (!invoiceDate || !isInTaxYear(invoiceDate)) return;
		var monthNumber = parseInt(String(invoiceDate).slice(5, 7), 10);
		if (!monthly[monthNumber]) return;
		var invoiceAmount = evidenceDocAmount(doc);
		monthly[monthNumber].rev += invoiceAmount;
		revenue += invoiceAmount;
		if (DB.profile.gstRegistered === 'yes') {
			var invoiceGst = invoiceDocumentGstAmount(doc);
			monthly[monthNumber].col += invoiceGst;
			collected += invoiceGst;
		}
	});
	var adj = DB.gstAdj || { debits: 0, credits: 0 };
	var net = collected - itc + num(adj.debits) - num(adj.credits);
	return { collected: collected, itc: itc, net: net, pstPaid: pstPaid, revenue: revenue, monthly: monthly };
}
function filingPeriods() {
	var freq = DB.profile.gstFrequency || 'annual';
	if (freq === 'monthly') {
		var out = [];
		for (var m = 1; m <= 12; m++) out.push([m, m]);
		return out;
	}
	if (freq === 'quarterly') return [[1, 3], [4, 6], [7, 9], [10, 12]];
	return [[1, 12]];
}

/* ══ Transactions (add/dedupe) ══ */
function txKey(t) {
	return (t.date || '') + '|' + Math.round(num(t.amount) * 100) + '|' + String(t.description || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 30);
}
function defaultEntity() {
	return currentMode() === 'personal' ? 'personal' : 'company';
}
function addTransactions(list, source, docId, options) {
	var keys = {};
	DB.transactions.forEach(function (t) { keys[txKey(t)] = 1; });
	var added = 0;
	var mode = currentMode();
	var reviewStatus = normalizeReviewStatus(options && options.reviewStatus || 'pending');
	(list || []).forEach(function (t) {
		var amount = Math.abs(num(t.amount));
		var type = t.direction === 'income' ? 'income' : 'expense';
		var category = validCat(t.category, type);
		var allocation = '';
		if (mode === 'nonprofit') allocation = isNpoAllocationValid(t.allocation) ? t.allocation : defaultAllocationForCategory(category);
		var tx = {
			id: genId(),
			date: t.date || '',
			description: String(t.description || t.desc || '').slice(0, 160),
			amount: amount,
			type: type,
			category: category,
			allocation: allocation,
			entity: defaultEntity(),
			gstIncluded: !!t.gstIncluded,
			gstAmount: numOrNull(t.gstAmount),
			pstAmount: numOrNull(t.pstAmount),
			source: source,
			sourceDocId: docId || '',
			confidence: t.confidence || 'medium',
			estimated: source === 'ai' && t.confidence === 'low',
			reviewStatus: reviewStatus,
			evidenceDocIds: [],
			reviewedAt: reviewStatus === 'accepted' ? nowIso() : '',
			verified: reviewStatus === 'accepted',
			notes: ''
		};
		if (!tx.date || !amount) return;
		if (keys[txKey(tx)]) return;
		keys[txKey(tx)] = 1;
		DB.transactions.push(tx);
		added++;
	});
	return added;
}

/* ══ CSV parsing ══ */
function parseCsvRows(text) {
	var lines = String(text || '').split(/\r?\n/).filter(function (l) { return l.trim(); });
	if (!lines.length) return { headers: [], rows: [] };
	var delim = lines[0].indexOf('\t') > -1 ? '\t' : (lines[0].split(',').length >= 2 ? ',' : ';');
	function split(line) {
		return line.split(delim).map(function (c) { return c.replace(/^"|"$/g, '').trim(); });
	}
	var headers = split(lines[0]);
	var rows = [];
	for (var i = 1; i < lines.length; i++) {
		var cells = split(lines[i]);
		if (cells.some(function (c) { return c; })) rows.push(cells);
	}
	return { headers: headers, rows: rows };
}
function isDateLike(v) {
	return /^\d{1,4}[-\/.]\d{1,2}[-\/.]\d{1,2}/.test(v) || /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(v);
}
function monthNumberFromName(text) {
	var lower = String(text || '').toLowerCase();
	var monthNames = [['jan', 'january'], ['feb', 'february'], ['mar', 'march'], ['apr', 'april'], ['may'], ['jun', 'june'], ['jul', 'july'], ['aug', 'august'], ['sep', 'sept', 'september'], ['oct', 'october'], ['nov', 'november'], ['dec', 'december']];
	for (var i = 0; i < monthNames.length; i++) {
		for (var j = 0; j < monthNames[i].length; j++) {
			if (new RegExp('\\b' + monthNames[i][j] + '\\b', 'i').test(lower)) return i + 1;
		}
	}
	return 0;
}
function excelSerialToIsoDate(serial, date1904) {
	var numericSerial = Number(serial);
	if (!isFinite(numericSerial) || numericSerial <= 0) return '';
	var wholeDays = Math.floor(numericSerial);
	if (wholeDays < 1 || wholeDays > 2958465) return '';
	var epochMs = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
	var date = new Date(epochMs + wholeDays * 86400000);
	if (isNaN(date.getTime())) return '';
	return date.getUTCFullYear() + '-' + String(date.getUTCMonth() + 1).padStart(2, '0') + '-' + String(date.getUTCDate()).padStart(2, '0');
}
function normDate(v, fallbackYear, mappedMonth) {
	var s = String(v || '').trim();
	if (!s) return '';
	var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
	if (m) return m[1] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[3]).padStart(2, '0');
	m = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/);
	if (m) return m[3] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0');
	m = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{2})$/);
	if (m) return '20' + m[3] + '-' + String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0');
	if (fallbackYear) {
		m = s.match(/^(\d{1,2})[\/-](\d{1,2})$/);
		if (m) {
			var firstNumber = parseInt(m[1], 10);
			var secondNumber = parseInt(m[2], 10);
			var monthNumber = 0;
			var dayNumber = 0;
			if (mappedMonth >= 1 && mappedMonth <= 12) {
				if (firstNumber === mappedMonth) { monthNumber = firstNumber; dayNumber = secondNumber; }
				else if (secondNumber === mappedMonth) { monthNumber = secondNumber; dayNumber = firstNumber; }
			}
			if (!monthNumber) {
				if (firstNumber > 12) { dayNumber = firstNumber; monthNumber = secondNumber; }
				else { monthNumber = firstNumber; dayNumber = secondNumber; }
			}
			if (monthNumber >= 1 && monthNumber <= 12 && dayNumber >= 1 && dayNumber <= 31) {
				return String(fallbackYear) + '-' + String(monthNumber).padStart(2, '0') + '-' + String(dayNumber).padStart(2, '0');
			}
		}
		m = s.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,9})$/);
		if (m) {
			var monthFromDayFirst = monthNumberFromName(m[2]);
			var dayFromDayFirst = parseInt(m[1], 10);
			if (monthFromDayFirst && dayFromDayFirst >= 1 && dayFromDayFirst <= 31) return String(fallbackYear) + '-' + String(monthFromDayFirst).padStart(2, '0') + '-' + String(dayFromDayFirst).padStart(2, '0');
		}
		m = s.match(/^([A-Za-z]{3,9})[\s-]+(\d{1,2})$/);
		if (m) {
			var monthFromMonthFirst = monthNumberFromName(m[1]);
			var dayFromMonthFirst = parseInt(m[2], 10);
			if (monthFromMonthFirst && dayFromMonthFirst >= 1 && dayFromMonthFirst <= 31) return String(fallbackYear) + '-' + String(monthFromMonthFirst).padStart(2, '0') + '-' + String(dayFromMonthFirst).padStart(2, '0');
		}
	}
	var dt = new Date(s);
	if (!isNaN(dt.getTime())) {
		return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
	}
	return '';
}
function normalizeStatementDate(value, options) {
	var raw = String(value == null ? '' : value).trim();
	if (!raw) return '';
	if (/^\d{5}(\.\d+)?$/.test(raw)) {
		var serialNumber = parseFloat(raw);
		if (serialNumber >= 20000 && serialNumber <= 80000) {
			var isoFromSerial = excelSerialToIsoDate(serialNumber, options && options.date1904);
			if (isoFromSerial) return isoFromSerial;
		}
	}
	return normDate(raw, options && options.fallbackYear, options && options.mappedMonth);
}
function parseMoney(v) {
	var s = String(v || '').replace(/[$,\s]/g, '');
	var neg = /^\(.*\)$/.test(s) || /^-/.test(s);
	s = s.replace(/[()\-]/g, '');
	var n = parseFloat(s);
	if (isNaN(n)) return 0;
	return neg ? -n : n;
}
function findStatementColumns(headers, rows) {
	var h = (headers || []).map(function (x) { return String(x == null ? '' : x).toLowerCase().trim(); });
	var idx = { date: -1, desc: -1, debit: -1, credit: -1, amount: -1, balance: -1, type: -1 };
	h.forEach(function (x, i) {
		if (!x) return;
		if (idx.date < 0 && /date|posted|posting/.test(x)) { idx.date = i; return; }
		if (idx.balance < 0 && /balance|running bal/.test(x)) { idx.balance = i; return; }
		if (idx.type < 0 && /^(type|dr\/cr|debit\/credit|direction|transaction type)$/.test(x)) { idx.type = i; return; }
		if (idx.debit < 0 && /debit|withdraw|money out|paid out/.test(x)) { idx.debit = i; return; }
		if (idx.credit < 0 && /credit|deposit|money in|paid in/.test(x)) { idx.credit = i; return; }
		if (idx.amount < 0 && /amount|amt|value/.test(x) && !/balance/.test(x)) { idx.amount = i; return; }
		if (idx.desc < 0 && /desc|detail|narr|memo|payee|merchant|particular|transaction/.test(x)) { idx.desc = i; return; }
	});
	if (idx.date < 0) {
		for (var r = 0; r < Math.min(20, rows.length); r++) {
			var scanRow = rows[r] || [];
			for (var c = 0; c < scanRow.length; c++) {
				if (isDateLike(scanRow[c])) { idx.date = c; break; }
			}
			if (idx.date > -1) break;
		}
	}
	if (idx.debit > -1 && idx.credit > -1) {
		idx.amount = -1;
	} else if (idx.debit < 0 && idx.credit < 0 && idx.amount < 0) {
		var numericColumns = [];
		h.forEach(function (x, i) {
			if (i === idx.date || i === idx.desc || i === idx.balance || i === idx.type) return;
			if (/debit|credit|amount|value|withdraw|deposit/.test(x)) numericColumns.push(i);
		});
		if (!numericColumns.length) {
			for (var rowIndex = 0; rowIndex < Math.min(30, rows.length); rowIndex++) {
				var rowCells = rows[rowIndex] || [];
				for (var cellIndex = 0; cellIndex < rowCells.length; cellIndex++) {
					if (cellIndex === idx.date || cellIndex === idx.desc || cellIndex === idx.balance || cellIndex === idx.type) continue;
					if (parseMoney(rowCells[cellIndex]) !== 0 && numericColumns.indexOf(cellIndex) < 0) numericColumns.push(cellIndex);
				}
			}
		}
		if (numericColumns.length === 1) idx.amount = numericColumns[0];
		else if (numericColumns.length >= 2) {
			var debitColumn = numericColumns.find(function (i) { return /debit|withdraw|out/i.test(h[i] || ''); });
			var creditColumn = numericColumns.find(function (i) { return /credit|deposit|in/i.test(h[i] || ''); });
			if (debitColumn !== undefined || creditColumn !== undefined) {
				idx.debit = debitColumn !== undefined ? debitColumn : -1;
				idx.credit = creditColumn !== undefined ? creditColumn : -1;
			} else {
				idx.amount = numericColumns[0];
			}
		}
	}
	return idx;
}
function headerKeywordScore(cells) {
	var lowerCells = (cells || []).map(function (x) { return String(x == null ? '' : x).toLowerCase().trim(); });
	var score = 0;
	if (lowerCells.some(function (x) { return /date|posted|posting/.test(x); })) score += 3;
	if (lowerCells.some(function (x) { return /desc|detail|narr|memo|payee|merchant|particular|transaction/.test(x); })) score += 2;
	if (lowerCells.some(function (x) { return /debit|withdraw|money out|paid out|credit|deposit|money in|paid in|amount|amt|value|balance/.test(x); })) score += 2;
	if (lowerCells.some(function (x) { return /^(type|dr\/cr|debit\/credit|direction)$/.test(x); })) score += 1;
	return score;
}
function detectTableHeaderRow(rows) {
	var bestIndex = 0;
	var bestScore = -1;
	var scanLimit = Math.min((rows || []).length, 30);
	for (var i = 0; i < scanLimit; i++) {
		var score = headerKeywordScore(rows[i]);
		if (score > bestScore) { bestScore = score; bestIndex = i; }
	}
	if (bestScore >= 4) return { headerIndex: bestIndex, headers: rows[bestIndex] };
	for (var j = 0; j < Math.min((rows || []).length, 15); j++) {
		var nonEmptyCells = (rows[j] || []).filter(function (cell) { return String(cell == null ? '' : cell).trim() !== ''; });
		if (nonEmptyCells.length >= 2) return { headerIndex: j, headers: rows[j] };
	}
	return { headerIndex: (rows && rows.length) ? 0 : -1, headers: (rows && rows[0]) || [] };
}
function parseTableTransactions(headers, rows, options) {
	var idx = findStatementColumns(headers, rows);
	var statementRows = (rows || []).filter(function (cells) {
		return cells && cells.some(function (cell) { return String(cell == null ? '' : cell).trim() !== ''; });
	});
	var creditCardAccount = options && options.accountType === 'Credit card';
	var list = [];
	statementRows.forEach(function (cells) {
		var date = idx.date > -1 ? normalizeStatementDate(cells[idx.date], options) : '';
		if (!date) return;
		var desc = idx.desc > -1 ? String(cells[idx.desc] == null ? '' : cells[idx.desc]).trim() : '';
		if (!desc) {
			desc = cells.filter(function (cell, cellIndex) {
				if (cellIndex === idx.date || cellIndex === idx.debit || cellIndex === idx.credit || cellIndex === idx.amount || cellIndex === idx.balance || cellIndex === idx.type) return false;
				var text = String(cell == null ? '' : cell).trim();
				return text && !isDateLike(text) && parseMoney(text) === 0;
			}).join(' ').trim();
		}
		var amount = 0;
		var direction = '';
		if (idx.debit > -1 || idx.credit > -1) {
			var debitAmount = idx.debit > -1 ? parseMoney(cells[idx.debit]) : 0;
			var creditAmount = idx.credit > -1 ? parseMoney(cells[idx.credit]) : 0;
			if (debitAmount > 0) { amount = debitAmount; direction = 'expense'; }
			else if (creditAmount > 0) { amount = creditAmount; direction = 'income'; }
			else if (debitAmount < 0) { amount = -debitAmount; direction = 'income'; }
			else if (creditAmount < 0) { amount = -creditAmount; direction = 'expense'; }
		} else if (idx.amount > -1) {
			var rawAmount = parseMoney(cells[idx.amount]);
			if (rawAmount !== 0) {
				var typeText = idx.type > -1 ? String(cells[idx.type] == null ? '' : cells[idx.type]).toLowerCase() : '';
				if (/debit|withdraw|dr\b|purchase|charge|money out/.test(typeText)) { amount = Math.abs(rawAmount); direction = 'expense'; }
				else if (/credit|deposit|cr\b|refund|money in/.test(typeText)) { amount = Math.abs(rawAmount); direction = 'income'; }
				else if (rawAmount < 0) { amount = -rawAmount; direction = creditCardAccount ? 'income' : 'expense'; }
				else { amount = rawAmount; direction = creditCardAccount ? 'expense' : 'income'; }
			}
		}
		if (!date || !amount || !direction) return;
		var description = desc || 'Bank transaction';
		list.push({
			date: date, description: description.slice(0, 160), amount: amount,
			direction: direction, category: classifyKeywords(description) || (direction === 'income' ? 'sales' : 'otherExpense'),
			confidence: 'high', gstIncluded: false
		});
	});
	return list;
}
function parseCsvDoc(docId) {
	var doc = DB.docs.find(function (d) { return d.id === docId; });
	if (!doc) return;
	if (!doc.extracted) { extractDoc(docId, function (extractErr) { if (!extractErr) parseCsvDoc(docId); }); return; }
	setStatus('doc-status', 'Parsing ' + doc.name + '…');
	var parsed = parseCsvRows(doc.extracted);
	if (!parsed.rows.length) {
		doc.status = 'error';
		doc.notes = 'No data rows found in CSV.';
		persist(); refreshAll(); setStatus('doc-status', '');
		return;
	}
	var meta = doc.meta || {};
	var mappedMonth = meta.periodMonth || (meta.periodMonths && meta.periodMonths.length === 1 ? meta.periodMonths[0] : 0);
	var list = parseTableTransactions(parsed.headers, parsed.rows, {
		fallbackYear: meta.periodYear, mappedMonth: mappedMonth || 0, accountType: meta.accountType
	});
	var added = addTransactions(list, 'csv', docId);
	doc.txCount = added;
	autoMatchEvidenceDocuments();
	doc.status = 'analyzed';
	doc.analyzedAt = nowIso();
	doc.notes = 'Parsed ' + parsed.rows.length + ' rows · ' + added + ' new transaction' + (added === 1 ? '' : 's') + ' staged for review. Accept each line as income or expense and attach the invoice or bill.';
	pushActivity('csv', 'Parsed ' + doc.name + ' → ' + added + ' transaction(s) pending review');
	persist(); refreshAll();
	setStatus('doc-status', '');
	notify(doc.name + ': ' + added + ' transaction(s) staged for review', 'success');
}

/* ══ Excel workbooks (sheet-aware bank statements) ══ */
var _pendingWorkbookUpload = null;
function isXlsxFile(nameOrDoc) {
	var fileName = typeof nameOrDoc === 'string' ? nameOrDoc : ((nameOrDoc && nameOrDoc.name) || '');
	return /\.xlsx$/i.test(fileName);
}
function isLegacyXlsFile(name) { return /\.xls$/i.test(String(name || '')); }
function decodeUtf8Bytes(bytes) {
	if (typeof TextDecoder !== 'undefined') {
		try { return new TextDecoder('utf-8').decode(bytes); } catch (error) { /* fall back below */ }
	}
	var text = '';
	for (var index = 0; index < bytes.length; index++) text += String.fromCharCode(bytes[index]);
	return text;
}
function base64BytesToUint8(base64Text) {
	var cleanText = String(base64Text || '').replace(/\s+/g, '');
	var binaryText = '';
	if (typeof atob === 'function') binaryText = atob(cleanText);
	else if (typeof Buffer !== 'undefined') binaryText = Buffer.from(cleanText, 'base64').toString('binary');
	else throw new Error('Base64 decoding is not available in this browser.');
	var resultBytes = new Uint8Array(binaryText.length);
	for (var index = 0; index < binaryText.length; index++) resultBytes[index] = binaryText.charCodeAt(index);
	return resultBytes;
}
function bytesFromBinaryResult(result) {
	if (!result) return null;
	try {
		if (result.encoding === 'base64' && result.base64) return base64BytesToUint8(result.base64);
		if (result.bytes) {
			if (typeof result.bytes === 'string') return base64BytesToUint8(result.bytes);
			if (result.bytes instanceof Uint8Array) return result.bytes;
			if (typeof result.bytes.byteLength === 'number') return new Uint8Array(result.bytes);
		}
		if (result.dataUrl) {
			var commaIndex = String(result.dataUrl).indexOf(',');
			if (commaIndex !== -1) return base64BytesToUint8(String(result.dataUrl).slice(commaIndex + 1));
		}
	} catch (error) { /* unreadable payload */ }
	return null;
}
function readZipEntries(arrayBuffer) {
	var bytes = new Uint8Array(arrayBuffer);
	if (bytes.length < 22) throw new Error('The file is too small to be an Excel workbook.');
	var view = new DataView(arrayBuffer);
	var endOffset = -1;
	var searchStart = Math.max(0, bytes.length - 65558);
	for (var scan = bytes.length - 22; scan >= searchStart; scan--) {
		if (view.getUint32(scan, true) === 0x06054b50) { endOffset = scan; break; }
	}
	if (endOffset === -1) throw new Error('The workbook is not a valid .xlsx zip archive.');
	var totalEntries = view.getUint16(endOffset + 10, true);
	var centralSize = view.getUint32(endOffset + 12, true);
	var centralOffset = view.getUint32(endOffset + 16, true);
	if (totalEntries === 0xffff || centralOffset === 0xffffffff || centralSize === 0xffffffff) throw new Error('Zip64 workbooks are not supported.');
	var entries = [];
	var position = centralOffset;
	for (var index = 0; index < totalEntries && position + 46 <= bytes.length; index++) {
		if (view.getUint32(position, true) !== 0x02014b50) break;
		var flags = view.getUint16(position + 8, true);
		var method = view.getUint16(position + 10, true);
		var compressedSize = view.getUint32(position + 20, true);
		var uncompressedSize = view.getUint32(position + 24, true);
		var nameLength = view.getUint16(position + 28, true);
		var extraLength = view.getUint16(position + 30, true);
		var commentLength = view.getUint16(position + 32, true);
		var localOffset = view.getUint32(position + 42, true);
		var entryName = decodeUtf8Bytes(bytes.subarray(position + 46, position + 46 + nameLength)).replace(/\\/g, '/');
		entries.push({
			name: entryName, method: method, compressedSize: compressedSize, uncompressedSize: uncompressedSize,
			localOffset: localOffset, encrypted: !!(flags & 0x1), isDirectory: /\/$/.test(entryName)
		});
		position += 46 + nameLength + extraLength + commentLength;
	}
	if (!entries.length) throw new Error('The Excel workbook zip has no readable entries.');
	return entries;
}
function inflateRawBytes(compressedBytes) {
	return new Promise(function (resolve, reject) {
		if (typeof DecompressionStream === 'undefined') { reject(new Error('This browser cannot decompress .xlsx entries.')); return; }
		var stream;
		try { stream = new DecompressionStream('deflate-raw'); } catch (error) { reject(error); return; }
		var writer = stream.writable.getWriter();
		writer.write(compressedBytes).then(function () { return writer.close(); }).catch(function () { /* reader reports the error */ });
		var reader = stream.readable.getReader();
		var chunks = [];
		var totalLength = 0;
		function pump() {
			reader.read().then(function (step) {
				if (step.done) {
					var outputBytes = new Uint8Array(totalLength);
					var offset = 0;
					chunks.forEach(function (chunk) { outputBytes.set(chunk, offset); offset += chunk.length; });
					resolve(outputBytes);
					return;
				}
				chunks.push(step.value);
				totalLength += step.value.length;
				pump();
			}, function (error) { reject(error); });
		}
		pump();
	});
}
function extractZipEntryBytes(arrayBuffer, entry) {
	var view = new DataView(arrayBuffer);
	var bytes = new Uint8Array(arrayBuffer);
	if (entry.localOffset + 30 > bytes.length || view.getUint32(entry.localOffset, true) !== 0x04034b50) return Promise.reject(new Error('Bad zip local header.'));
	var nameLength = view.getUint16(entry.localOffset + 26, true);
	var extraLength = view.getUint16(entry.localOffset + 28, true);
	var dataStart = entry.localOffset + 30 + nameLength + extraLength;
	var compressed = bytes.subarray(dataStart, dataStart + entry.compressedSize);
	if (entry.method === 0) return Promise.resolve(new Uint8Array(compressed));
	if (entry.method === 8) return inflateRawBytes(new Uint8Array(compressed));
	return Promise.reject(new Error('Unsupported zip compression method ' + entry.method + '.'));
}
function xmlElementsByLocalName(root, localName) {
	if (!root) return [];
	if (root.getElementsByTagNameNS) {
		var namespaced = root.getElementsByTagNameNS('*', localName);
		if (namespaced && namespaced.length) return namespaced;
	}
	return root.getElementsByTagName ? root.getElementsByTagName(localName) : [];
}
function columnIndexFromCellReference(reference) {
	var match = String(reference || '').match(/^([A-Z]+)/i);
	if (!match) return -1;
	var letters = match[1].toUpperCase();
	var index = 0;
	for (var letterIndex = 0; letterIndex < letters.length; letterIndex++) index = index * 26 + (letters.charCodeAt(letterIndex) - 64);
	return index - 1;
}
function normalizeZipTargetPath(target) {
	var value = String(target || '').replace(/\\/g, '/');
	if (value.charAt(0) === '/') return value.slice(1);
	if (value.indexOf('xl/') === 0) return value;
	return 'xl/' + value.replace(/^\.\//, '');
}
function isBuiltInExcelDateFormatId(formatId) {
	return (formatId >= 14 && formatId <= 22) || (formatId >= 27 && formatId <= 36) || (formatId >= 45 && formatId <= 47) || (formatId >= 50 && formatId <= 58);
}
function isExcelDateFormatCode(formatCode) {
	var cleaned = String(formatCode || '').replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').replace(/\\./g, '').trim().toLowerCase();
	if (!cleaned || cleaned === 'general') return false;
	return /[ymd]/.test(cleaned);
}
function parseXlsxDateStyles(stylesXml) {
	var styleInfo = { xfIsDate: [] };
	if (!stylesXml) return styleInfo;
	try {
		var stylesDoc = new DOMParser().parseFromString(stylesXml, 'text/xml');
		var customDateFormats = {};
		var numFmtNodes = xmlElementsByLocalName(stylesDoc, 'numFmt');
		for (var numFmtIndex = 0; numFmtIndex < numFmtNodes.length; numFmtIndex++) {
			var formatId = parseInt(numFmtNodes[numFmtIndex].getAttribute('numFmtId') || '', 10);
			if (!isNaN(formatId)) customDateFormats[formatId] = isExcelDateFormatCode(numFmtNodes[numFmtIndex].getAttribute('formatCode') || '');
		}
		var cellXfsContainers = xmlElementsByLocalName(stylesDoc, 'cellXfs');
		var xfNodes = cellXfsContainers.length ? xmlElementsByLocalName(cellXfsContainers[0], 'xf') : [];
		for (var index = 0; index < xfNodes.length; index++) {
			var numFmtId = parseInt(xfNodes[index].getAttribute('numFmtId') || '0', 10);
			styleInfo.xfIsDate.push(isBuiltInExcelDateFormatId(numFmtId) || customDateFormats[numFmtId] === true);
		}
	} catch (error) { /* styles are optional */ }
	return styleInfo;
}
function parseXlsxSheetRows(sheetXml, sharedStrings, styleInfo, date1904) {
	if (!sheetXml) return [];
	var sheetDoc = new DOMParser().parseFromString(sheetXml, 'text/xml');
	var rowNodes = xmlElementsByLocalName(sheetDoc, 'row');
	var rows = [];
	for (var rowIndex = 0; rowIndex < rowNodes.length && rows.length < WORKBOOK_MAX_ROWS_PER_SHEET; rowIndex++) {
		var rowNode = rowNodes[rowIndex];
		var cells = [];
		var sequentialColumn = 0;
		var cellNodes = xmlElementsByLocalName(rowNode, 'c');
		for (var cellIndex = 0; cellIndex < cellNodes.length && cells.length < WORKBOOK_MAX_COLUMNS_PER_ROW; cellIndex++) {
			var cellNode = cellNodes[cellIndex];
			var reference = cellNode.getAttribute('r') || '';
			var columnIndex = columnIndexFromCellReference(reference);
			if (columnIndex < 0) columnIndex = sequentialColumn;
			sequentialColumn = columnIndex + 1;
			var cellType = cellNode.getAttribute('t') || '';
			var styleIndex = parseInt(cellNode.getAttribute('s') || '-1', 10);
			var valueText = '';
			if (cellType === 's') {
				var sharedValueNode = xmlElementsByLocalName(cellNode, 'v')[0];
				var sharedIndex = sharedValueNode ? parseInt(sharedValueNode.textContent, 10) : -1;
				valueText = sharedIndex >= 0 && sharedIndex < sharedStrings.length ? sharedStrings[sharedIndex] : '';
			} else if (cellType === 'inlineStr') {
				var inlineTextNodes = xmlElementsByLocalName(cellNode, 't');
				for (var inlineIndex = 0; inlineIndex < inlineTextNodes.length; inlineIndex++) valueText += inlineTextNodes[inlineIndex].textContent || '';
			} else {
				var valueNode = xmlElementsByLocalName(cellNode, 'v')[0];
				valueText = valueNode ? (valueNode.textContent || '') : '';
				if (cellType === 'b') valueText = valueText === '1' ? 'TRUE' : 'FALSE';
				else if (valueText !== '' && (cellType === '' || cellType === 'n') && styleIndex >= 0 && styleInfo.xfIsDate[styleIndex] === true) {
					var serialValue = parseFloat(valueText);
					if (!isNaN(serialValue)) {
						var isoDate = excelSerialToIsoDate(serialValue, date1904);
						if (isoDate) valueText = isoDate;
					}
				}
			}
			while (cells.length <= columnIndex) cells.push('');
			cells[columnIndex] = valueText;
		}
		while (cells.length && String(cells[cells.length - 1] == null ? '' : cells[cells.length - 1]).trim() === '') cells.pop();
		if (cells.length) rows.push(cells);
	}
	return rows;
}
function parseXlsxWorkbookSheets(arrayBuffer) {
	if (typeof DOMParser === 'undefined') return Promise.reject(new Error('This browser cannot parse Excel workbooks.'));
	var entries;
	try { entries = readZipEntries(arrayBuffer); } catch (error) { return Promise.reject(error); }
	var entryByName = {};
	entries.forEach(function (entry) { entryByName[entry.name] = entry; });
	function readEntryText(entryPath) {
		var entry = entryByName[entryPath];
		if (!entry) return Promise.resolve('');
		return extractZipEntryBytes(arrayBuffer, entry).then(function (bytes) { return decodeUtf8Bytes(bytes); });
	}
	return Promise.all([
		readEntryText('xl/workbook.xml'),
		readEntryText('xl/_rels/workbook.xml.rels'),
		readEntryText('xl/sharedStrings.xml'),
		readEntryText('xl/styles.xml')
	]).then(function (parts) {
		var workbookXml = parts[0];
		var relationshipsXml = parts[1];
		var sharedStringsXml = parts[2];
		var stylesXml = parts[3];
		var sharedStrings = [];
		if (sharedStringsXml) {
			var sharedDoc = new DOMParser().parseFromString(sharedStringsXml, 'text/xml');
			var sharedNodes = xmlElementsByLocalName(sharedDoc, 'si');
			for (var sharedIndex = 0; sharedIndex < sharedNodes.length; sharedIndex++) {
				var textNodes = xmlElementsByLocalName(sharedNodes[sharedIndex], 't');
				var joinedText = '';
				for (var textIndex = 0; textIndex < textNodes.length; textIndex++) joinedText += textNodes[textIndex].textContent || '';
				sharedStrings.push(joinedText);
			}
		}
		var relationshipTargets = {};
		if (relationshipsXml) {
			var relationshipsDoc = new DOMParser().parseFromString(relationshipsXml, 'text/xml');
			var relationshipNodes = xmlElementsByLocalName(relationshipsDoc, 'Relationship');
			for (var relIndex = 0; relIndex < relationshipNodes.length; relIndex++) {
				var relId = relationshipNodes[relIndex].getAttribute('Id') || relationshipNodes[relIndex].getAttribute('id') || '';
				var target = relationshipNodes[relIndex].getAttribute('Target') || '';
				if (relId && target) relationshipTargets[relId] = normalizeZipTargetPath(target);
			}
		}
		var date1904 = false;
		var sheetDefinitions = [];
		if (workbookXml) {
			var workbookDoc = new DOMParser().parseFromString(workbookXml, 'text/xml');
			var workbookProperties = xmlElementsByLocalName(workbookDoc, 'workbookPr');
			if (workbookProperties.length && /^(1|true)$/i.test(workbookProperties[0].getAttribute('date1904') || '')) date1904 = true;
			var sheetNodes = xmlElementsByLocalName(workbookDoc, 'sheet');
			for (var sheetIndex = 0; sheetIndex < sheetNodes.length && sheetDefinitions.length < WORKBOOK_MAX_SHEETS; sheetIndex++) {
				var sheetNode = sheetNodes[sheetIndex];
				var sheetName = sheetNode.getAttribute('name') || ('Sheet ' + (sheetIndex + 1));
				var relationshipId = sheetNode.getAttribute('r:id') || sheetNode.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || sheetNode.getAttribute('id') || '';
				var sheetPath = relationshipTargets[relationshipId] || '';
				if (!sheetPath) continue;
				sheetDefinitions.push({ name: sheetName, path: sheetPath, hidden: /hidden/i.test(sheetNode.getAttribute('state') || '') });
			}
		}
		if (!sheetDefinitions.length) {
			entries.filter(function (entry) { return /^xl\/worksheets\/sheet\d+\.xml$/i.test(entry.name); })
				.sort(function (left, right) { return left.name.localeCompare(right.name); })
				.slice(0, WORKBOOK_MAX_SHEETS)
				.forEach(function (entry, index) { sheetDefinitions.push({ name: 'Sheet ' + (index + 1), path: entry.name, hidden: false }); });
		}
		if (!sheetDefinitions.length) return [];
		var styleInfo = parseXlsxDateStyles(stylesXml);
		return Promise.all(sheetDefinitions.map(function (definition) {
			return readEntryText(definition.path).then(function (sheetXml) {
				var rows = parseXlsxSheetRows(sheetXml, sharedStrings, styleInfo, date1904);
				return { name: definition.name, path: definition.path, hidden: definition.hidden, rows: rows, rowCount: rows.length, date1904: date1904 };
			});
		}));
	});
}
function workbookReadErrorMessage(errorCode, result) {
	var detail = result && result.detail ? ' ' + result.detail : '';
	var messages = {
		not_configured: 'Large-file download (allowFileFetch) is not enabled.',
		blocked_host: 'The file host is not allowed for large-file download.',
		invalid_url: 'The file URL is invalid.',
		too_large: 'The Excel workbook is too large to read.',
		http_error: 'The file download failed.',
		timeout: 'The workbook download timed out.',
		network: 'The browser could not download the workbook (the host may be unreachable or missing CORS).',
		cancelled: 'The workbook download was cancelled.'
	};
	return (messages[errorCode] || ('Excel workbook could not be read (' + (errorCode || 'unknown') + ').')) + detail;
}
function readXlsxWorkbookFromFile(file, callback) {
	if (typeof tool.requestFileBinary !== 'function') {
		callback('Large-file download (allowFileFetch) is not enabled.');
		return;
	}
	var requestHandle = tool.requestFileBinary({ url: file.url, maxBytes: 25 * 1024 * 1024, timeoutMs: 60000 }, function (errorCode, result) {
		if (errorCode || !result) { callback(workbookReadErrorMessage(errorCode, result)); return; }
		var bytes = bytesFromBinaryResult(result);
		if (!bytes) { callback('The Excel download returned no bytes.'); return; }
		var buffer = bytes.buffer.slice(bytes.byteOffset || 0, (bytes.byteOffset || 0) + bytes.byteLength);
		parseXlsxWorkbookSheets(buffer).then(function (sheets) {
			if (!sheets || !sheets.length) { callback('No sheets were found in the Excel workbook.'); return; }
			callback(null, sheets);
		}, function (parseError) {
			callback('Excel workbook not readable: ' + (parseError && parseError.message ? parseError.message : 'invalid .xlsx') + '.');
		});
	});
	return requestHandle;
}
function detectMonthInSheetName(sheetName) {
	var text = String(sheetName || '').trim();
	var namedMonth = monthNumberFromName(text);
	if (namedMonth) return namedMonth;
	var compactMonthYearMatch = text.match(/^(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*[\s._-]*(?:20)?\d{2}$/i);
	if (compactMonthYearMatch) return monthNumberFromName(compactMonthYearMatch[1]);
	var yearMonthMatch = text.match(/\b(20\d{2})[-_.\/](0?[1-9]|1[0-2])\b/);
	if (yearMonthMatch) return parseInt(yearMonthMatch[2], 10);
	var monthYearMatch = text.match(/\b(0?[1-9]|1[0-2])[-_.\/](20\d{2})\b/);
	if (monthYearMatch) return parseInt(monthYearMatch[1], 10);
	if (/^(0?[1-9]|1[0-2])$/.test(text)) return parseInt(text, 10);
	return 0;
}
function detectSheetMonthsFromRows(rows) {
	var monthsFound = {};
	var rowLimit = Math.min((rows || []).length, 300);
	for (var rowIndex = 0; rowIndex < rowLimit; rowIndex++) {
		var cells = rows[rowIndex] || [];
		for (var cellIndex = 0; cellIndex < Math.min(cells.length, WORKBOOK_MAX_COLUMNS_PER_ROW); cellIndex++) {
			var value = String(cells[cellIndex] == null ? '' : cells[cellIndex]).trim();
			if (!value) continue;
			if (/^\d{4}-\d{2}-\d{2}/.test(value)) {
				var isoMonth = parseInt(value.slice(5, 7), 10);
				if (isoMonth >= 1 && isoMonth <= 12) monthsFound[isoMonth] = true;
			} else if (isDateLike(value)) {
				var normalized = normDate(value);
				if (normalized) {
					var normalizedMonth = parseInt(normalized.slice(5, 7), 10);
					if (normalizedMonth >= 1 && normalizedMonth <= 12) monthsFound[normalizedMonth] = true;
				}
			}
		}
	}
	return Object.keys(monthsFound).map(Number).sort(function (left, right) { return left - right; });
}
function sheetNameLooksUnrelated(sheetName) {
	var name = String(sheetName || '').trim();
	if (!name) return true;
	if (/^(summary|notes?|instructions?|readme|help|about|cover|index|toc|contents|lookup|categories|category|merchants|settings|config|template|example|sample|test|hidden|balance|totals?|dashboard|overview)\b/i.test(name)) return true;
	return /(^|[\s_-])(summary|notes?|instructions?|readme|lookup|categories)([\s_-]|$)/i.test(name);
}
function sheetHasTableLikeRows(rows) {
	var nonEmptyRowCount = 0;
	var dataCellCount = 0;
	var rowLimit = Math.min((rows || []).length, 200);
	for (var rowIndex = 0; rowIndex < rowLimit; rowIndex++) {
		var cells = rows[rowIndex] || [];
		var rowHasValue = false;
		for (var cellIndex = 0; cellIndex < cells.length; cellIndex++) {
			var text = String(cells[cellIndex] == null ? '' : cells[cellIndex]).trim();
			if (!text) continue;
			rowHasValue = true;
			if (/^\d{4}-\d{2}-\d{2}/.test(text) || isDateLike(text) || parseMoney(text) !== 0) dataCellCount++;
		}
		if (rowHasValue) nonEmptyRowCount++;
	}
	return nonEmptyRowCount >= 2 && dataCellCount >= 1;
}
function sheetPreviewText(rows) {
	var fallback = '';
	var rowLimit = Math.min((rows || []).length, 20);
	for (var rowIndex = 0; rowIndex < rowLimit; rowIndex++) {
		var cells = (rows[rowIndex] || []).map(function (cell) { return String(cell == null ? '' : cell).trim(); }).filter(Boolean);
		if (cells.length >= 2) return cells.slice(0, 5).join(' · ').slice(0, 120);
		if (!fallback && cells.length) fallback = cells.join(' · ').slice(0, 120);
	}
	return fallback || 'Empty sheet';
}
function previewRowsFromText(text) {
	var normalizedText = String(text || '').replace(/\r\n/g, '\n');
	if (!normalizedText.trim()) return [];
	var firstLine = normalizedText.split('\n').filter(function (line) { return line.trim(); })[0] || '';
	var hasDelimiter = firstLine.indexOf('\t') > -1 || firstLine.split(',').length >= 2 || firstLine.split(';').length >= 2;
	if (hasDelimiter) {
		var parsed = parseCsvRows(normalizedText);
		return [parsed.headers].concat(parsed.rows).filter(function (row) {
			return row && row.some(function (cell) { return String(cell == null ? '' : cell).trim() !== ''; });
		});
	}
	return normalizedText.split('\n').map(function (line) {
		if (!line.trim()) return [];
		return line.trim().split(/\t| {2,}/).map(function (cell) { return cell.trim(); });
	}).filter(function (row) { return row.some(function (cell) { return cell; }); });
}
function buildPreviewTableForRows(rows) {
	var normalizedRows = (rows || []).map(function (row) {
		return (row || []).map(function (cell) { return String(cell == null ? '' : cell).replace(/\s+/g, ' ').trim(); });
	}).filter(function (row) { return row.some(function (cell) { return cell; }); });
	if (!normalizedRows.length) return null;
	var headerInfo = detectTableHeaderRow(normalizedRows);
	var headerIndex = headerInfo && headerInfo.headerIndex >= 0 ? Math.min(headerInfo.headerIndex, normalizedRows.length - 1) : 0;
	var headers = (normalizedRows[headerIndex] || []).slice();
	var width = headers.length;
	normalizedRows.forEach(function (row) { if (row.length > width) width = row.length; });
	if (!width) return null;
	for (var headerPadIndex = headers.length; headerPadIndex < width; headerPadIndex++) headers.push('');
	var dataRows = normalizedRows.slice(headerIndex + 1).map(function (row) {
		var padded = row.slice();
		for (var padIndex = padded.length; padIndex < width; padIndex++) padded.push('');
		return padded;
	});
	return { headers: headers, rows: dataRows };
}
function parsePreviewStatementSections(extractedText) {
	var lines = String(extractedText || '').replace(/\r\n/g, '\n').split('\n');
	var sections = [];
	var current = null;
	var sheetPattern = /^### SHEET:\s*(.*?)\s*\(mapped to (.*?)\)\s*$/;
	lines.forEach(function (line) {
		var match = line.match(sheetPattern);
		if (match) {
			if (current) sections.push(current);
			current = { title: match[1], mappedTo: match[2], lines: [] };
			return;
		}
		if (!current) current = { title: 'Statement table', mappedTo: '', lines: [] };
		current.lines.push(line);
	});
	if (current) sections.push(current);
	return sections.map(function (section) {
		var table = buildPreviewTableForRows(previewRowsFromText(section.lines.join('\n')));
		if (!table) return null;
		return { title: section.title, mappedTo: section.mappedTo, headers: table.headers, rows: table.rows };
	}).filter(Boolean);
}
function renderPreviewTableHtml(headers, rows, maxRows) {
	var displayLimit = maxRows || 300;
	var visibleRows = (rows || []).slice(0, displayLimit);
	var headerHtml = (headers || []).map(function (header, index) {
		var headerText = String(header == null ? '' : header).trim();
		if (!headerText) headerText = 'Column ' + (index + 1);
		return '<th>' + esc(headerText) + '</th>';
	}).join('');
	var bodyHtml = visibleRows.map(function (row) {
		return '<tr>' + (row || []).map(function (cell) {
			var cellText = String(cell == null ? '' : cell);
			var trimmed = cellText.trim();
			var isNumericCell = trimmed !== '' && /^[−\-]?\(?\$?[\d,]+(\.\d+)?\)?$/.test(trimmed) && parseMoney(trimmed) !== 0;
			return '<td' + (isNumericCell ? ' class="num"' : '') + '>' + (cellText ? esc(cellText) : '<span class="muted">—</span>') + '</td>';
		}).join('') + '</tr>';
	}).join('');
	var truncatedHtml = (rows || []).length > displayLimit
		? '<div class="doc-preview-truncated">Showing the first ' + displayLimit + ' of ' + rows.length + ' rows. All rows remain available for analysis and import.</div>'
		: '';
	return '<div class="preview-table-wrap"><table class="data-table preview-table"><thead><tr>' + headerHtml + '</tr></thead><tbody>' + bodyHtml + '</tbody></table></div>' + truncatedHtml;
}
function sheetMiniPreviewHtml(rows) {
	var table = buildPreviewTableForRows(rows || []);
	if (!table) return '<div class="sheet-preview-empty">' + esc(sheetPreviewText(rows)) + '</div>';
	var columnLimit = Math.min(table.headers.length, 6);
	var headersHtml = table.headers.slice(0, columnLimit).map(function (header, index) {
		var headerText = String(header == null ? '' : header).trim();
		return '<th>' + esc(headerText || 'Column ' + (index + 1)) + '</th>';
	}).join('');
	var rowsHtml = table.rows.slice(0, 2).map(function (row) {
		return '<tr>' + row.slice(0, columnLimit).map(function (cell) {
			return '<td>' + esc(String(cell == null ? '' : cell)) + '</td>';
		}).join('') + '</tr>';
	}).join('');
	var moreHtml = table.headers.length > columnLimit ? '<div class="sheet-preview-more">+' + (table.headers.length - columnLimit) + ' more column(s)</div>' : '';
	return '<div class="sheet-mini-wrap"><table class="sheet-mini-table"><thead><tr>' + headersHtml + '</tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' + moreHtml;
}
function buildStatementPreviewData(doc) {
	var sections = parsePreviewStatementSections(doc && doc.extracted ? doc.extracted : '');
	var totalRows = 0;
	var panelsHtml = sections.map(function (section) {
		totalRows += section.rows.length;
		return '<div class="doc-preview-sheet">' +
			'<div class="doc-preview-sheet-head">' +
			'<div><span class="doc-preview-sheet-name">' + esc(section.title) + '</span>' +
			(section.mappedTo ? ' <span class="badge badge-bank">' + esc(section.mappedTo) + '</span>' : '') +
			'</div>' +
			'<span class="muted doc-preview-row-count">' + section.rows.length + ' data row' + (section.rows.length === 1 ? '' : 's') + '</span>' +
			'</div>' +
			renderPreviewTableHtml(section.headers, section.rows, 300) +
			'</div>';
	}).join('');
	return { sheetCount: sections.length, totalRows: totalRows, html: panelsHtml };
}
function switchDocPreviewTab(tabName) {
	var panels = {
		pdf: el('doc-preview-pdf-panel'),
		table: el('doc-preview-table-panel'),
		raw: el('doc-preview-raw-panel')
	};
	Object.keys(panels).forEach(function (key) {
		if (panels[key]) panels[key].style.display = key === tabName ? '' : 'none';
	});
	var tabs = {
		pdf: el('doc-preview-tab-pdf'),
		table: el('doc-preview-tab-table'),
		raw: el('doc-preview-tab-raw')
	};
	Object.keys(tabs).forEach(function (key) {
		if (tabs[key]) tabs[key].classList.toggle('active', key === tabName);
	});
}
function analyzeWorkbookSheetsForMapping(sheets) {
	return (sheets || []).map(function (sheet, index) {
		var sheetName = sheet.name || ('Sheet ' + (index + 1));
		var detectedFromName = detectMonthInSheetName(sheetName);
		var monthsInRows = detectSheetMonthsFromRows(sheet.rows);
		var detectedMonth = detectedFromName || (monthsInRows.length === 1 ? monthsInRows[0] : 0);
		var hidden = !!sheet.hidden;
		var unrelatedByName = sheetNameLooksUnrelated(sheetName);
		var hasTableData = sheetHasTableLikeRows(sheet.rows);
		var include = !hidden && !unrelatedByName && hasTableData;
		var reasonParts = [];
		if (hidden) reasonParts.push('hidden sheet');
		else if (unrelatedByName) reasonParts.push('looks unrelated');
		if (!hasTableData) reasonParts.push('no table data');
		if (detectedFromName) reasonParts.push('month from sheet name: ' + MONTHS_FULL[detectedFromName - 1]);
		else if (detectedMonth) reasonParts.push('month from dates: ' + MONTHS_FULL[detectedMonth - 1]);
		else if (monthsInRows.length > 1) reasonParts.push('dates span multiple months');
		else reasonParts.push('no month detected');
		return {
			name: sheetName, index: index, rows: sheet.rows, rowCount: sheet.rowCount != null ? sheet.rowCount : sheet.rows.length,
			date1904: !!sheet.date1904, hidden: hidden, include: include, month: include ? detectedMonth : 0,
			detectedMonth: detectedMonth, monthsInRows: monthsInRows, preview: sheetPreviewText(sheet.rows),
			reason: reasonParts.join(' · ')
		};
	});
}
function sheetMonthOptionsHtml(selectedMonth) {
	var html = '<option value="0"' + (!selectedMonth ? ' selected' : '') + '>All months / full year</option>';
	MONTHS_FULL.forEach(function (monthName, index) {
		html += '<option value="' + (index + 1) + '"' + (selectedMonth === index + 1 ? ' selected' : '') + '>' + esc(monthName) + '</option>';
	});
	return html;
}
function updateSheetMapSummary() {
	var summaryNode = el('sheet-map-summary');
	if (!summaryNode) return;
	var checkboxes = qsa('.sheet-map-include');
	var selectedCount = 0;
	var mappedMonths = {};
	var includesAllMonths = false;
	checkboxes.forEach(function (checkbox) {
		if (!checkbox.checked) return;
		selectedCount++;
		var sheetIndex = checkbox.getAttribute('data-sheet-index');
		var monthSelect = document.querySelector('.sheet-map-month[data-sheet-index="' + sheetIndex + '"]');
		var monthValue = monthSelect ? (parseInt(monthSelect.value, 10) || 0) : 0;
		if (monthValue) mappedMonths[monthValue] = true;
		else includesAllMonths = true;
	});
	var monthNumbers = Object.keys(mappedMonths).map(Number).sort(function (left, right) { return left - right; });
	var summaryText = selectedCount + ' of ' + checkboxes.length + ' sheets selected';
	if (selectedCount) {
		if (includesAllMonths && !monthNumbers.length) summaryText += ' · full year';
		else if (monthNumbers.length) summaryText += ' · ' + monthListLabel(monthNumbers) + (includesAllMonths ? ' + all months' : '');
	}
	summaryNode.textContent = summaryText;
}
function openSheetMappingModal(pending, analyzedSheets) {
	_pendingWorkbookUpload = pending;
	pending.analyzedSheets = analyzedSheets;
	var rowsHtml = analyzedSheets.map(function (sheet) {
		return '<div class="sheet-map-row' + (sheet.include ? '' : ' is-ignored') + '">' +
			'<div class="sheet-map-main">' +
				'<label class="sheet-map-check"><input type="checkbox" class="sheet-map-include" data-sheet-index="' + sheet.index + '"' + (sheet.include ? ' checked' : '') + '><span>' + esc(sheet.name) + '</span></label>' +
				'<div class="sheet-map-meta">' + sheet.rowCount + ' row' + (sheet.rowCount === 1 ? '' : 's') + ' · ' + esc(sheet.reason) + '</div>' +
				'<div class="sheet-map-preview">' + sheetMiniPreviewHtml(sheet.rows) + '</div>' +
			'</div>' +
			'<label class="sheet-map-month-wrap"><span>Belongs to</span><select class="form-input sheet-map-month" data-sheet-index="' + sheet.index + '"' + (sheet.include ? '' : ' disabled') + '>' + sheetMonthOptionsHtml(sheet.month) + '</select></label>' +
			'</div>';
	}).join('');
	openModal('<div class="modal-title">📊 Map Excel sheets to months</div>' +
		'<p class="sheet-map-intro">Choose which sheets belong to this bank statement and which month each sheet covers. Unrelated sheets (notes, summaries, lookup lists) stay unselected and are <strong>not</strong> imported or sent to the AI.</p>' +
		'<div class="sheet-map-toolbar"><span id="sheet-map-summary"></span><span class="sheet-map-toolbar-actions"><button class="btn btn-ghost btn-sm" type="button" id="sheet-map-select-all">Use all sheets</button><button class="btn btn-ghost btn-sm" type="button" id="sheet-map-clear-all">Ignore all</button></span></div>' +
		'<div class="sheet-map-list" id="sheet-map-list">' + rowsHtml + '</div>' +
		'<div class="modal-actions"><button class="btn" type="button" id="sheet-map-cancel">Cancel</button><button class="btn btn-primary" type="button" id="sheet-map-confirm">Import selected sheets</button></div>');
	function refreshRowState(checkbox) {
		var row = checkbox.closest('.sheet-map-row');
		var monthSelect = row ? row.querySelector('.sheet-map-month') : null;
		if (row) row.classList.toggle('is-ignored', !checkbox.checked);
		if (monthSelect) monthSelect.disabled = !checkbox.checked;
	}
	qsa('.sheet-map-include').forEach(function (checkbox) {
		checkbox.onchange = function () { refreshRowState(this); updateSheetMapSummary(); };
	});
	qsa('.sheet-map-month').forEach(function (selectNode) {
		selectNode.onchange = updateSheetMapSummary;
	});
	if (el('sheet-map-select-all')) el('sheet-map-select-all').onclick = function () {
		qsa('.sheet-map-include').forEach(function (checkbox) { checkbox.checked = true; refreshRowState(checkbox); });
		updateSheetMapSummary();
	};
	if (el('sheet-map-clear-all')) el('sheet-map-clear-all').onclick = function () {
		qsa('.sheet-map-include').forEach(function (checkbox) { checkbox.checked = false; refreshRowState(checkbox); });
		updateSheetMapSummary();
	};
	if (el('sheet-map-cancel')) el('sheet-map-cancel').onclick = function () {
		_pendingWorkbookUpload = null;
		closeModal();
	};
	if (el('sheet-map-confirm')) el('sheet-map-confirm').onclick = function () {
		var mappings = analyzedSheets.map(function (sheet) {
			var checkbox = document.querySelector('.sheet-map-include[data-sheet-index="' + sheet.index + '"]');
			var monthSelect = document.querySelector('.sheet-map-month[data-sheet-index="' + sheet.index + '"]');
			var included = !!(checkbox && checkbox.checked);
			return { sheetIndex: sheet.index, name: sheet.name, include: included, month: included && monthSelect ? (parseInt(monthSelect.value, 10) || 0) : 0 };
		});
		var selectedMappings = mappings.filter(function (mapping) { return mapping.include; });
		if (!selectedMappings.length) { notify('Select at least one sheet to import, or press Cancel.', 'warning'); return; }
		var activePending = _pendingWorkbookUpload;
		_pendingWorkbookUpload = null;
		closeModal();
		if (activePending) finishWorkbookUpload(activePending, mappings);
	};
	updateSheetMapSummary();
}
function sheetRowsToTsv(rows, maxRows) {
	var limit = Math.min((rows || []).length, maxRows || WORKBOOK_MAX_ROWS_PER_SHEET);
	var lines = [];
	for (var rowIndex = 0; rowIndex < limit; rowIndex++) {
		var cells = rows[rowIndex] || [];
		lines.push(cells.map(function (cell) {
			var text = String(cell == null ? '' : cell).replace(/\s+/g, ' ').trim();
			return /[\t\n"]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
		}).join('\t'));
	}
	return lines.join('\n');
}
function buildSelectedWorkbookSheetsExtractedText(analyzedSheets, mappings, meta) {
	var mappingByIndex = {};
	mappings.forEach(function (mapping) { mappingByIndex[mapping.sheetIndex] = mapping; });
	var sections = [];
	analyzedSheets.forEach(function (sheet) {
		var mapping = mappingByIndex[sheet.index];
		if (!mapping || !mapping.include) return;
		var periodLabel = mapping.month ? MONTHS_FULL[mapping.month - 1] + ' ' + meta.periodYear : 'All months ' + meta.periodYear;
		sections.push('### SHEET: ' + sheet.name + ' (mapped to ' + periodLabel + ')\n' + sheetRowsToTsv(sheet.rows, WORKBOOK_MAX_ROWS_PER_SHEET));
	});
	return sections.join('\n\n');
}
function deriveWorkbookPeriodMeta(mappings) {
	var selectedMappings = mappings.filter(function (mapping) { return mapping.include; });
	var monthsFound = {};
	var includesAllMonths = false;
	selectedMappings.forEach(function (mapping) {
		if (mapping.month >= 1 && mapping.month <= 12) monthsFound[mapping.month] = true;
		else includesAllMonths = true;
	});
	var monthNumbers = Object.keys(monthsFound).map(Number).sort(function (left, right) { return left - right; });
	var periodType = 'fullYear';
	if (!includesAllMonths && monthNumbers.length > 0 && monthNumbers.length < 12) periodType = monthNumbers.length === 1 ? 'singleMonth' : 'multiMonth';
	else monthNumbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
	return {
		periodType: periodType,
		periodMonths: monthNumbers,
		periodMonth: periodType === 'singleMonth' ? monthNumbers[0] : 0
	};
}
function finishWorkbookUpload(pending, mappings) {
	var analyzedSheets = pending.analyzedSheets || [];
	var baseMeta = pending.baseMeta || {};
	var mappingByIndex = {};
	mappings.forEach(function (mapping) { mappingByIndex[mapping.sheetIndex] = mapping; });
	var selectedSheets = analyzedSheets.filter(function (sheet) {
		var mapping = mappingByIndex[sheet.index];
		return mapping && mapping.include;
	});
	var periodMeta = deriveWorkbookPeriodMeta(mappings);
	var meta = Object.assign({}, baseMeta, {
		periodType: periodMeta.periodType,
		periodMonths: periodMeta.periodMonths,
		periodMonth: periodMeta.periodMonth,
		periodYear: baseMeta.periodYear || DB.profile.taxYear,
		sheetMonthMappings: mappings,
		workbookSheetCount: analyzedSheets.length,
		workbookSelectedSheetCount: selectedSheets.length
	});
	var file = pending.file;
	var doc = {
		id: genId(), name: file.name, url: file.url, size: file.size, type: file.type,
		kind: 'bank-statement', meta: meta, status: 'extracted', extracted: '', analyzedAt: null, txCount: 0, notes: ''
	};
	doc.extracted = buildSelectedWorkbookSheetsExtractedText(analyzedSheets, mappings, meta).slice(0, EXTRACT_CAP);
	DB.docs.push(doc);
	pushActivity('doc', '📄 Uploaded ' + file.name + ' (Bank statement · ' + selectedSheets.length + ' of ' + analyzedSheets.length + ' sheets)');
	persist(); refreshAll(); setStatus('doc-status', '');
	var allTransactions = [];
	selectedSheets.forEach(function (sheet) {
		var mapping = mappingByIndex[sheet.index];
		var headerInfo = detectTableHeaderRow(sheet.rows);
		if (headerInfo.headerIndex < 0 || !headerInfo.headers.length) return;
		var dataRows = sheet.rows.slice(headerInfo.headerIndex + 1);
		var sheetTransactions = parseTableTransactions(headerInfo.headers, dataRows, {
			fallbackYear: meta.periodYear,
			mappedMonth: mapping.month || 0,
			accountType: meta.accountType,
			date1904: sheet.date1904
		});
		allTransactions = allTransactions.concat(sheetTransactions);
	});
	var detectedTransactionCount = allTransactions.length;
	var added = allTransactions.length ? addTransactions(allTransactions, 'xlsx', doc.id) : 0;
	autoMatchEvidenceDocuments();
	doc.txCount = added;
	if (detectedTransactionCount > 0) {
		doc.status = 'analyzed';
		doc.analyzedAt = nowIso();
		doc.notes = 'Mapped ' + selectedSheets.length + ' of ' + analyzedSheets.length + ' sheet(s) · ' + added + ' new transaction' + (added === 1 ? '' : 's') + ' staged for review' + (detectedTransactionCount > added ? ' (' + (detectedTransactionCount - added) + ' already in the ledger)' : '') + '. Accept each line and attach its invoice or bill.';
		pushActivity('xlsx', 'Parsed ' + file.name + ' → ' + added + ' transaction(s) pending review');
		persist(); refreshAll();
		notify(file.name + ': ' + added + ' new transaction(s) staged for review from ' + selectedSheets.length + ' sheet(s)', 'success');
		return;
	}
	doc.status = 'extracted';
	doc.notes = 'Mapped ' + selectedSheets.length + ' of ' + analyzedSheets.length + ' sheet(s). No standard table rows were detected automatically' + (typeof tool.requestAI === 'function' ? ' — running AI analysis.' : '. Open the document to review the selected sheet text or add transactions manually.');
	persist(); refreshAll();
	if (typeof tool.requestAI === 'function') {
		analyzeDoc(doc.id);
	} else {
		notify(file.name + ': selected ' + selectedSheets.length + ' sheet(s), but no table rows were detected.', 'warning');
	}
}
function uploadXlsxBankStatement(kind, meta, file) {
	setStatus('doc-status', 'Reading Excel sheets from ' + file.name + '…');
	readXlsxWorkbookFromFile(file, function (errorMessage, sheets) {
		setStatus('doc-status', '');
		if (errorMessage || !sheets || !sheets.length) {
			var reason = errorMessage || 'no sheets were found';
			notify('Sheet mapping unavailable: ' + reason + ' — importing as plain text.', 'warning');
			saveUploadedDocument(kind, meta || {}, file, { notePrefix: 'Sheet mapping unavailable: ' + reason + '. ' });
			return;
		}
		var analyzedSheets = analyzeWorkbookSheetsForMapping(sheets);
		if (meta && meta.periodType === 'singleMonth' && meta.periodMonth >= 1 && meta.periodMonth <= 12) {
			analyzedSheets.forEach(function (sheet) {
				if (sheet.include && !sheet.month) sheet.month = meta.periodMonth;
			});
		}
		openSheetMappingModal({ file: file, kind: kind, baseMeta: meta || {}, sheets: sheets, analyzedSheets: analyzedSheets }, analyzedSheets);
	});
}

/* ══ Documents ══ */
function kindOf(name) { return /\.csv$/i.test(name || '') ? 'bank-statement' : 'other'; }
function isCsvFile(doc) { return /\.csv$/i.test(doc.name || ''); }
function monthListLabel(months) {
	var validMonths = (months || []).map(function (monthValue) { return parseInt(monthValue, 10); })
		.filter(function (monthValue) { return monthValue >= 1 && monthValue <= 12; })
		.sort(function (left, right) { return left - right; })
		.filter(function (monthValue, index, list) { return list.indexOf(monthValue) === index; });
	if (!validMonths.length) return '';
	if (validMonths.length === 12) return 'Full year';
	var ranges = [];
	var rangeStart = validMonths[0];
	var rangePrevious = validMonths[0];
	for (var index = 1; index <= validMonths.length; index++) {
		var currentMonth = validMonths[index];
		if (currentMonth === rangePrevious + 1) { rangePrevious = currentMonth; continue; }
		if (rangeStart === rangePrevious) ranges.push(MONTHS_SHORT[rangeStart - 1]);
		else ranges.push(MONTHS_SHORT[rangeStart - 1] + '-' + MONTHS_SHORT[rangePrevious - 1]);
		rangeStart = currentMonth;
		rangePrevious = currentMonth;
	}
	return ranges.join(', ');
}
function statementPeriodLabel(meta) {
	var m = meta || {};
	var statementYear = parseInt(m.periodYear, 10) || 0;
	if (!m.periodType) {
		if (m.periodMonth >= 1 && m.periodMonth <= 12) return MONTHS_FULL[m.periodMonth - 1] + (statementYear ? ' ' + statementYear : '');
		return statementYear ? String(statementYear) : '';
	}
	if (m.periodType === 'fullYear') return 'Full year' + (statementYear ? ' ' + statementYear : '');
	if (m.periodType === 'singleMonth') {
		var monthNumber = parseInt(m.periodMonth, 10) || (m.periodMonths && m.periodMonths.length === 1 ? parseInt(m.periodMonths[0], 10) : 0);
		if (monthNumber >= 1 && monthNumber <= 12) return MONTHS_FULL[monthNumber - 1] + (statementYear ? ' ' + statementYear : '');
		return statementYear ? String(statementYear) : '';
	}
	if (m.periodType === 'multiMonth') {
		var periodLabel = monthListLabel(m.periodMonths || []);
		if (!periodLabel) return statementYear ? String(statementYear) : '';
		return periodLabel + (statementYear ? ' ' + statementYear : '');
	}
	return statementYear ? String(statementYear) : '';
}
function bindUploadPeriodFields(kind) {
	if (kind !== 'bank-statement') return;
	var periodSelect = el('uf-period');
	if (!periodSelect) return;
	function refreshPeriodFields() {
		var singleMonthField = el('uf-month-field');
		var multiMonthField = el('uf-months-field');
		if (singleMonthField) singleMonthField.style.display = periodSelect.value === 'singleMonth' ? '' : 'none';
		if (multiMonthField) multiMonthField.style.display = periodSelect.value === 'multiMonth' ? '' : 'none';
	}
	periodSelect.onchange = refreshPeriodFields;
	refreshPeriodFields();
}
function openUploadDocModal(kind) {
	if (isReadOnly) return;
	kind = normalizeDocKind(kind || 'other');
	var ki = docKindInfo(kind);
	if (isEvidenceOnlyDocKind(kind)) {
		var uploadNoun = (kind === 'invoice-sent' || kind === 'invoice-paid') ? 'invoice' : (kind === 'receipt' ? 'receipt' : 'donation receipt');
		var partyLabel = evidenceReviewPartyLabel(kind);
		var taxLabel = salesTaxConfig().taxLabel;
		var evidenceHtml = '<div class="modal-title">' + ki.icon + ' ' + ki.addLabel.replace(/^\+ /, '') + '</div>' +
			'<div class="invoice-match-summary">' +
				'<div class="invoice-match-doc-name">Choose the ' + esc(uploadNoun) + ' file</div>' +
				'<div class="invoice-match-hint">AI will read the ' + esc(uploadNoun) + ' and extract the ' + esc(partyLabel.toLowerCase()) + ', date, invoice or reference number, regular amount before tax, ' + esc(taxLabel) + ' amount and total. After loading you can review the extracted values, fix anything wrong and fill any missing fields before saving - no details are required before choosing the file.</div>' +
				'<div class="invoice-match-hint">Have many files? Use <strong>Bulk upload — review later</strong> to queue them all first and process them one by one when you are ready. Payment matching is optional for tax preparation.</div>' +
			'</div>' +
			'<div class="modal-actions"><button class="btn" onclick="closeModal()">Cancel</button>' +
			'<button class="btn btn-outline" id="uf-bulk">📚 Bulk upload — review later</button>' +
			'<button class="btn btn-primary" id="uf-pick">📄 Choose ' + esc(uploadNoun) + ' &amp; extract</button></div>';
		openModal(evidenceHtml);
		var pickEvidence = el('uf-pick');
		if (pickEvidence) pickEvidence.onclick = function () {
			closeModal();
			uploadDocWithMeta(kind, {});
		};
		var bulkEvidence = el('uf-bulk');
		if (bulkEvidence) bulkEvidence.onclick = function () {
			closeModal();
			openBulkEvidenceUploadModal(kind);
		};
		return;
	}
	var html = '<div class="modal-title">' + ki.icon + ' ' + ki.addLabel.replace(/^\+ /, '') + '</div>' + uploadFieldsFor(kind) +
		'<div class="modal-actions"><button class="btn" onclick="closeModal()">Cancel</button>' +
		'<button class="btn btn-primary" id="uf-pick">📄 Choose file &amp; upload</button></div>';
	openModal(html);
	bindUploadPeriodFields(kind);
	var pick = el('uf-pick');
	if (pick) pick.onclick = function () {
		var meta = collectUploadMeta(kind);
		if (!validateUploadMeta(kind, meta)) return;
		closeModal();
		uploadDocWithMeta(kind, meta);
	};
}
function uploadFieldsFor(kind) {
	var yr = DB.profile.taxYear;
	var bankOptions = BANK_NAMES.map(function (b) { return '<option value="' + esc(b) + '">' + esc(b) + '</option>'; }).join('');
	if (kind === 'bank-statement') {
		var currentMonthNumber = new Date().getMonth() + 1;
		var monthOptions = MONTHS_FULL.map(function (monthName, index) {
			return '<option value="' + (index + 1) + '"' + (index + 1 === currentMonthNumber ? ' selected' : '') + '>' + esc(monthName) + '</option>';
		}).join('');
		var monthCheckboxes = MONTHS_SHORT.map(function (monthName, index) {
			return '<label class="month-check"><input type="checkbox" class="uf-month-check" value="' + (index + 1) + '"><span>' + esc(monthName) + '</span></label>';
		}).join('');
		return '<div class="form-grid">' +
			'<label class="field"><span>Bank</span><select class="form-input" id="uf-bank"><option value="">Select bank…</option>' + bankOptions + '</select></label>' +
			'<label class="field"><span>Account type</span><select class="form-input" id="uf-acct"><option value="Chequing">Chequing</option><option value="Savings">Savings</option><option value="Credit card">Credit card</option></select></label>' +
			'<label class="field"><span>Statement covers</span><select class="form-input" id="uf-period"><option value="fullYear" selected>Full year - all 12 months</option><option value="singleMonth">One month</option><option value="multiMonth">Several months</option></select></label>' +
			'<label class="field"><span>Statement year</span><input type="number" min="2000" max="2100" class="form-input" id="uf-year" value="' + yr + '"></label>' +
			'<label class="field" id="uf-month-field" style="display:none"><span>Statement month</span><select class="form-input" id="uf-month">' + monthOptions + '</select></label>' +
			'<div class="field full" id="uf-months-field" style="display:none"><span>Months covered</span><div class="month-check-grid">' + monthCheckboxes + '</div></div>' +
			'</div>' +
			'<p class="muted" style="margin-top:10px;font-size:12.5px">Pick <strong>Full year</strong> for one annual statement. For Excel files, after you choose the file you can select which sheets belong to the statement and map each sheet to a month — unrelated sheets are skipped.</p>';
	}
	if (kind === 'invoice-paid' || kind === 'invoice-sent' || kind === 'receipt' || kind === 'donation-receipt') {
		var vendorLabel = kind === 'invoice-paid' ? 'Vendor / supplier' : kind === 'invoice-sent' ? 'Client / customer' : kind === 'donation-receipt' ? 'Donor / grantor' : 'Merchant';
		return '<div class="form-grid">' +
			'<label class="field"><span>' + vendorLabel + '</span><input type="text" class="form-input" id="uf-vendor" placeholder="' + vendorLabel + ' name"></label>' +
			'<label class="field"><span>Date</span><input type="date" class="form-input" id="uf-date"></label>' +
			'<label class="field"><span>Total amount (CAD)</span><input type="number" step="0.01" min="0" class="form-input" id="uf-amount" placeholder="e.g. 86.50"></label>' +
			'<label class="field"><span>Invoice / reference number (optional)</span><input type="text" class="form-input" id="uf-ref" placeholder="e.g. INV-1042"></label>' +
			'</div>' +
			'<p class="muted" style="margin-top:10px;font-size:12.5px">This is a supporting document. It does not create a ledger entry — it is linked to the matching bank transaction as invoice or bill evidence.</p>';
	}
	if (kind === 't4') {
		return '<div class="form-grid">' +
			'<label class="field"><span>Issuer / employer</span><input type="text" class="form-input" id="uf-vendor" placeholder="Issuer name"></label>' +
			'<label class="field"><span>Tax year</span><input type="number" class="form-input" id="uf-year2" value="' + yr + '"></label>' +
			'</div>';
	}
	if (kind === 'payroll') {
		return '<div class="form-grid">' +
			'<label class="field"><span>Employee / payroll period</span><input type="text" class="form-input" id="uf-vendor" placeholder="e.g. March 2026 payroll"></label>' +
			'<label class="field"><span>Date</span><input type="date" class="form-input" id="uf-date"></label>' +
			'</div>';
	}
	return '<div class="form-grid">' +
		'<label class="field full"><span>Label (optional)</span><input type="text" class="form-input" id="uf-vendor" placeholder="e.g. Notice of assessment, contract…"></label>' +
		'</div>';
}
function validateUploadMeta(kind, meta) {
	if (kind === 'bank-statement') {
		if (!meta.periodYear || meta.periodYear < 2000 || meta.periodYear > 2100) {
			notify('Enter a valid statement year (e.g. 2026).', 'warning');
			return false;
		}
		if (meta.periodType === 'singleMonth' && !(meta.periodMonth >= 1 && meta.periodMonth <= 12)) {
			notify('Choose the statement month, or switch Statement covers to Full year.', 'warning');
			return false;
		}
		if (meta.periodType === 'multiMonth' && (!meta.periodMonths || !meta.periodMonths.length)) {
			notify('Tick at least one month, or switch Statement covers to Full year.', 'warning');
			return false;
		}
	}
	return true;
}
function collectUploadMeta(kind) {
	var meta = {};
	function v(id) { var n = el(id); return n ? String(n.value || '').trim() : ''; }
	if (kind === 'bank-statement') {
		meta.bankName = v('uf-bank');
		meta.accountType = v('uf-acct');
		meta.periodType = v('uf-period') || 'fullYear';
		meta.periodYear = parseInt(v('uf-year'), 10) || DB.profile.taxYear;
		if (meta.periodType === 'singleMonth') {
			meta.periodMonth = parseInt(v('uf-month'), 10) || 0;
			meta.periodMonths = meta.periodMonth ? [meta.periodMonth] : [];
		} else if (meta.periodType === 'multiMonth') {
			meta.periodMonth = 0;
			meta.periodMonths = qsa('.uf-month-check:checked').map(function (checkbox) { return parseInt(checkbox.value, 10); })
				.filter(function (monthNumber) { return monthNumber >= 1 && monthNumber <= 12; })
				.sort(function (left, right) { return left - right; });
		} else {
			meta.periodMonth = 0;
			meta.periodMonths = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
		}
	} else if (kind === 'invoice-paid' || kind === 'invoice-sent' || kind === 'receipt' || kind === 'donation-receipt' || kind === 'payroll') {
		meta.vendor = v('uf-vendor');
		meta.date = v('uf-date');
		if (kind !== 'payroll') {
			var amountInput = v('uf-amount');
			if (amountInput) meta.amount = num(amountInput);
			meta.reference = v('uf-ref');
		}
	} else if (kind === 't4') {
		meta.vendor = v('uf-vendor');
		meta.taxYear = parseInt(v('uf-year2'), 10) || DB.profile.taxYear;
	} else {
		meta.label = v('uf-vendor');
	}
	return meta;
}
function saveUploadedDocument(kind, meta, file, options) {
	var doc = {
		id: genId(), name: file.name, url: file.url, size: file.size, type: file.type,
		kind: normalizeDocKind(kind || kindOf(file.name)), meta: meta || {}, status: 'uploaded', extracted: '', analyzedAt: null, txCount: 0, notes: ''
	};
	if (options && options.notePrefix) doc.notes = options.notePrefix;
	if (isEvidenceOnlyDocKind(doc.kind) && !(options && options.skipReview)) doc.pendingEvidenceReview = true;
	DB.docs.push(doc);
	var autoMatchedPayment = null;
	if (options && options.linkToTransactionId) {
		linkEvidenceDocToTransaction(options.linkToTransactionId, doc.id, { silent: false });
	} else if (isEvidenceOnlyDocKind(doc.kind)) {
		autoMatchedPayment = autoLinkEvidenceDoc(doc, { silent: true });
	}
	persist(); refreshAll();
	pushActivity('doc', '📄 Uploaded ' + file.name + ' (' + docKindInfo(doc.kind).label + ')');
	notify('Uploaded: ' + file.name + (docMetaLine(doc) ? ' — ' + docMetaLine(doc) : '') + (autoMatchedPayment ? (autoMatchedPayment.accepted ? ' · matched to payment and accepted' : ' · matched to a bank transaction') : ''), 'success');
	if (isCsvFile(doc) && normalizeDocKind(doc.kind) === 'bank-statement') {
		extractDoc(doc.id, function (extractErr) { if (!extractErr) parseCsvDoc(doc.id); });
	} else {
		extractDoc(doc.id, function (extractErr) {
			if (!extractErr) analyzeDoc(doc.id);
			else if (isEvidenceOnlyDocKind(doc.kind) && doc.pendingEvidenceReview) {
				openPendingEvidenceReview(doc.id, { message: 'Automatic extraction could not read this file. Fill in the ' + evidenceDocumentAmountNoun(doc) + ' details below.' });
			}
		});
	}
}
function uploadDocWithMeta(kind, meta) {
	setStatus('doc-status', 'Opening file picker…');
	tool.requestUpload('.pdf,.docx,.xlsx,.csv,.txt,.jpg,.jpeg,.png,.heic', function (err, file) {
		if (err) { setStatus('doc-status', ''); notify('Upload failed: ' + err, 'error'); return; }
		var normalizedKind = normalizeDocKind(kind || kindOf(file.name));
		if (normalizedKind === 'bank-statement' && isXlsxFile(file.name)) {
			uploadXlsxBankStatement(normalizedKind, meta || {}, file);
			return;
		}
		var notePrefix = '';
		if (normalizedKind === 'bank-statement' && isLegacyXlsFile(file.name)) {
			notePrefix = 'Legacy .xls files cannot be read sheet by sheet — save the workbook as .xlsx to map sheets to months. ';
		}
		saveUploadedDocument(normalizedKind, meta || {}, file, notePrefix ? { notePrefix: notePrefix } : null);
	});
}
function queueEvidenceDocumentForReview(kind, file) {
	var normalizedKind = normalizeDocKind(kind || kindOf(file.name));
	var doc = {
		id: genId(), name: file.name, url: file.url, size: file.size, type: file.type,
		kind: normalizedKind, meta: {}, status: 'uploaded', extracted: '', analyzedAt: null, txCount: 0, notes: '',
		queuedForReview: true, queuedAt: nowIso(), pendingEvidenceReview: false
	};
	DB.docs.push(doc);
	persist(); refreshAll();
	pushActivity('doc', '📥 Queued ' + file.name + ' (' + docKindInfo(doc.kind).label + ') for later review');
	return doc;
}
var BULK_UPLOAD_BINARY_LIMIT_BYTES = 5 * 1024 * 1024;
function contentTypeForUploadFile(file) {
	if (file && file.type) return file.type;
	var fileName = String(file && file.name || '').toLowerCase();
	if (/\.pdf$/.test(fileName)) return 'application/pdf';
	if (/\.(jpg|jpeg)$/.test(fileName)) return 'image/jpeg';
	if (/\.png$/.test(fileName)) return 'image/png';
	if (/\.heic$/.test(fileName) || /\.heif$/.test(fileName)) return 'image/heic';
	if (/\.csv$/.test(fileName)) return 'text/csv';
	if (/\.txt$/.test(fileName)) return 'text/plain';
	if (/\.docx$/.test(fileName)) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
	if (/\.xlsx$/.test(fileName)) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
	return 'application/octet-stream';
}
function readFileAsDataUrl(file, callback) {
	var reader = new FileReader();
	reader.onload = function () { callback(null, String(reader.result || '')); };
	reader.onerror = function () { callback('Could not read ' + (file && file.name || 'the selected file') + '.', null); };
	reader.readAsDataURL(file);
}
function bulkUploadItemBadge(item) {
	if (item.status === 'analyzed') return item.needsDetails ? '<span class="badge warn">⚠ Needs details</span>' : '<span class="badge ok">✓ AI analyzed</span>';
	if (item.status === 'error') return '<span class="badge warn">⚠ Failed</span>';
	if (item.status === 'uploading') return '<span class="badge src-ai">⬆ Uploading</span>';
	if (item.status === 'analyzing') return '<span class="badge src-ai">🤖 AI analyzing</span>';
	if (item.status === 'waiting') return '<span class="badge">Waiting</span>';
	return '<span class="badge warn">Queued</span>';
}
function bulkUploadItemIcon(item) {
	if (item.status === 'error') return '⚠';
	if (item.status === 'analyzing') return '🤖';
	if (item.status === 'uploading') return '⬆';
	if (item.status === 'waiting') return '…';
	return '✓';
}
function openBulkEvidenceUploadModal(kind) {
	if (isReadOnly) return;
	kind = normalizeDocKind(kind || 'invoice-sent');
	if (!isEvidenceOnlyDocKind(kind)) {
		notify('Bulk upload is available for invoices, receipts and donation receipts.', 'info');
		return;
	}
	var nouns = evidenceDocumentNouns(kind);
	var canMultiSelect = typeof tool.requestUploadBinary === 'function';
	var state = { kind: kind, files: [], message: '', processing: false, rendered: false };
	function queuedCount() { return state.files.filter(function (item) { return !!item.docId; }).length; }
	function renderBulkModal(force) {
		if (!force && state.rendered && !el('uf-bulk-done')) return;
		var count = queuedCount();
		var processingCount = state.files.filter(function (item) { return item.status === 'uploading' || item.status === 'analyzing'; }).length;
		var filesHtml = state.files.length
			? '<div class="bulk-upload-list">' + state.files.map(function (item) {
				return '<div class="bulk-upload-item is-' + item.status + '"><span class="bulk-upload-check">' + bulkUploadItemIcon(item) + '</span>' +
					'<div class="bulk-upload-item-main"><span class="bulk-upload-name">' + esc(item.name) + '</span>' +
					(item.message ? '<span class="bulk-upload-item-msg">' + esc(item.message) + '</span>' : '') + '</div>' +
					bulkUploadItemBadge(item) + '</div>';
			}).join('') + '</div>'
			: '<div class="bulk-upload-empty">No ' + esc(nouns.plural) + ' selected yet. Click <strong>Select multiple files &amp; analyze</strong> to choose several ' + esc(nouns.plural) + ' at once.</div>';
		var html = '<div class="modal-title">📚 Bulk upload ' + esc(nouns.plural) + ' — select multiple, review later</div>' +
			'<div class="invoice-match-summary">' +
				'<div class="invoice-match-doc-name">Select all ' + esc(nouns.plural) + ' at once, then work on them later</div>' +
				'<div class="invoice-match-hint"><strong>Select multiple files</strong> opens one file dialog where you can pick many ' + esc(nouns.plural) + ' together. Every selected file is uploaded to CMS storage and processed one by one with AI extraction and analysis — customer/vendor, date, reference, regular amount, tax and total — with no review popup interrupting the batch.</div>' +
				'<div class="invoice-match-hint"><strong>Tax prep shortcut:</strong> payment matching is optional. Processed files stay in the review queue and do not count as revenue until you click Review and save each one.</div>' +
				(canMultiSelect
					? '<div class="invoice-match-hint">Multi-upload accepts files up to 5 MB each. For a larger file, use <strong>Add one file</strong>.</div>'
					: '<div class="invoice-match-hint"><strong>Multi-select is not enabled on this host.</strong> Enable the allowBinaryUpload field setting, or use <strong>Add one file</strong> below.</div>') +
			'</div>' +
			(state.message ? '<div class="bulk-upload-message">' + esc(state.message) + '</div>' : '') +
			'<div class="bulk-upload-count"><span class="badge ' + (count ? 'ok' : '') + '">' + count + ' ' + esc(count === 1 ? nouns.singular : nouns.plural) + ' queued</span>' +
				(processingCount ? ' <span class="badge src-ai">🤖 Processing ' + processingCount + ' file' + (processingCount === 1 ? '' : 's') + '…</span>' : '') + '</div>' +
			filesHtml +
			'<input type="file" id="uf-bulk-file-input" accept=".pdf,.docx,.xlsx,.csv,.txt,.jpg,.jpeg,.png,.heic" multiple style="display:none"' + (state.processing ? ' disabled' : '') + '>' +
			'<div class="modal-actions">' +
				'<button type="button" class="btn" id="uf-bulk-done"' + (state.processing ? ' disabled' : '') + '>Done</button>' +
				'<button type="button" class="btn btn-ghost btn-sm" id="uf-bulk-pick"' + (state.processing ? ' disabled' : '') + '>＋ Add one file</button>' +
				(canMultiSelect ? '<button type="button" class="btn btn-primary" id="uf-bulk-multi-pick"' + (state.processing ? ' disabled' : '') + '>📂 Select multiple files &amp; analyze</button>' : '') +
			'</div>';
		openModal(html);
		state.rendered = true;
		var multiPick = el('uf-bulk-multi-pick');
		var fileInput = el('uf-bulk-file-input');
		if (multiPick && fileInput) {
			multiPick.onclick = function () {
				if (state.processing) return;
				fileInput.value = '';
				fileInput.click();
			};
			fileInput.onchange = function () {
				var selectedFiles = Array.prototype.slice.call(fileInput.files || []);
				if (!selectedFiles.length) return;
				processSelectedFiles(selectedFiles);
			};
		}
		var pick = el('uf-bulk-pick');
		if (pick) pick.onclick = function () {
			if (state.processing) return;
			setStatus('doc-status', 'Opening file picker for bulk upload…');
			tool.requestUpload('.pdf,.docx,.xlsx,.csv,.txt,.jpg,.jpeg,.png,.heic', function (err, file) {
				setStatus('doc-status', '');
				if (err) {
					if (!/no file selected/i.test(String(err))) state.message = 'Upload failed: ' + err;
					renderBulkModal();
					return;
				}
				var doc = queueEvidenceDocumentForReview(kind, file);
				state.files.push({ key: genId(), name: doc.name, status: 'queued', docId: doc.id, message: 'Queued — click Review when ready.' });
				state.message = 'Queued: ' + file.name + ' — add more or click Done.';
				renderBulkModal();
			});
		};
		var done = el('uf-bulk-done');
		if (done) done.onclick = function () {
			if (state.processing) return;
			closeModal();
			var count = queuedCount();
			if (count) notify(count + ' ' + nouns.plural + ' queued for review. Use Review next when ready.', 'success');
			else notify('No files were queued.', 'info');
		};
	}
	function processSelectedFiles(selectedFiles) {
		state.processing = true;
		var batch = selectedFiles.map(function (file) {
			var item = { key: genId(), name: file.name, status: 'waiting', docId: '', message: 'Waiting to upload…', needsDetails: false };
			state.files.push(item);
			return { file: file, item: item };
		});
		state.message = 'Uploading and analyzing ' + batch.length + ' file' + (batch.length === 1 ? '' : 's') + '…';
		renderBulkModal();
		var index = 0;
		function finishBatch() {
			state.processing = false;
			var uploadedCount = batch.filter(function (entry) { return !!entry.item.docId; }).length;
			var analyzedCount = batch.filter(function (entry) { return entry.item.status === 'analyzed' && !entry.item.needsDetails; }).length;
			var failedCount = batch.filter(function (entry) { return entry.item.status === 'error'; }).length;
			state.message = uploadedCount + ' of ' + batch.length + ' file' + (batch.length === 1 ? '' : 's') + ' uploaded — ' + analyzedCount + ' analyzed with AI' + (failedCount ? ', ' + failedCount + ' failed' : '') + '. They stay in the review queue until you save each review.';
			renderBulkModal();
			if (uploadedCount) notify(uploadedCount + ' ' + nouns.plural + ' uploaded' + (analyzedCount ? ' and analyzed' : '') + ' — ready for review.', failedCount ? 'warning' : 'success');
		}
		function step() {
			if (index >= batch.length) { finishBatch(); return; }
			var entry = batch[index++];
			var file = entry.file;
			var item = entry.item;
			if (file.size > BULK_UPLOAD_BINARY_LIMIT_BYTES) {
				item.status = 'error';
				item.message = 'File is larger than 5 MB — close this window and use Add one file for this ' + nouns.singular + '.';
				renderBulkModal();
				step();
				return;
			}
			item.status = 'uploading';
			item.message = 'Uploading to CMS storage…';
			renderBulkModal();
			readFileAsDataUrl(file, function (readErr, dataUrl) {
				if (readErr) {
					item.status = 'error'; item.message = readErr; renderBulkModal(); step(); return;
				}
				tool.requestUploadBinary({ dataUrl: dataUrl, name: file.name, contentType: contentTypeForUploadFile(file) }, function (uploadErr, result) {
					if (uploadErr || !result || !result.url) {
						item.status = 'error';
						item.message = 'Upload failed: ' + (uploadErr || 'no file URL returned');
						renderBulkModal();
						step();
						return;
					}
					var doc = queueEvidenceDocumentForReview(kind, {
						name: result.name || file.name, url: result.url, size: file.size, type: contentTypeForUploadFile(file)
					});
					item.docId = doc.id;
					item.status = 'analyzing';
					item.message = 'Uploaded — running AI extraction and analysis…';
					renderBulkModal();
					extractDoc(doc.id, function (extractErr) {
						if (extractErr) {
							item.status = 'error';
							item.message = doc.notes || 'Extraction failed — click Review to fill details manually.';
							renderBulkModal();
							step();
							return;
						}
						analyzeDoc(doc.id, function (analyzeErr) {
							if (analyzeErr) {
								item.status = 'error';
								item.message = doc.notes || 'AI analysis failed — click Review to fill details manually.';
							} else if (hasExtractedEvidenceDetails(doc)) {
								item.status = 'analyzed';
								item.message = 'AI analyzed — ready to review and confirm the tax fields.';
							} else {
								item.status = 'analyzed';
								item.needsDetails = true;
								item.message = 'AI finished but details were incomplete — click Review to fill them in.';
							}
							renderBulkModal();
							step();
						});
					});
				});
			});
		}
		step();
	}
	renderBulkModal(true);
}
function hasExtractedEvidenceDetails(doc) {
	if (!doc) return false;
	var evidence = doc.evidence || {};
	return !!(evidenceDocAmount(doc) > 0 || evidence.vendor || evidence.counterpartyName || evidence.customerName || evidence.vendorName || evidence.date || evidence.invoiceNumber || evidence.subtotal != null || evidence.gstAmount != null || evidence.pstAmount != null || evidence.taxTotal != null || evidence.total != null);
}
function reviewQueuedEvidenceDocument(docId) {
	if (isReadOnly) return;
	var doc = DB.docs.find(function (item) { return item.id === docId; });
	if (!doc || !isEvidenceOnlyDocKind(doc.kind)) return;
	closeModal();
	doc.pendingEvidenceReview = true;
	persist(); refreshAll();
	if (doc.status === 'analyzed' && hasExtractedEvidenceDetails(doc)) {
		openPendingEvidenceReview(doc.id, { message: 'This queued file is ready. Review or fix the extracted details, then save.' });
		return;
	}
	if (!doc.extracted) {
		extractDoc(doc.id, function (extractErr) {
			if (!extractErr) analyzeDoc(doc.id);
			else if (doc.pendingEvidenceReview) openPendingEvidenceReview(doc.id, { message: 'Automatic extraction could not read this file. Fill in the ' + evidenceDocumentAmountNoun(doc) + ' details below.' });
		});
	} else {
		analyzeDoc(doc.id);
	}
}
function reviewNextQueuedEvidenceDocument(kind) {
	var normalizedKind = normalizeDocKind(kind);
	var queuedDocs = DB.docs.filter(function (doc) { return normalizeDocKind(doc.kind) === normalizedKind && isEvidenceDocumentQueued(doc); });
	if (!queuedDocs.length) { notify('No queued files left in this tab.', 'info'); return; }
	reviewQueuedEvidenceDocument(queuedDocs[0].id);
}
function evidenceReviewPartyLabel(kind) {
	var normalizedKind = normalizeDocKind(kind);
	if (normalizedKind === 'invoice-paid') return 'Vendor / supplier';
	if (normalizedKind === 'invoice-sent') return 'Client / customer';
	if (normalizedKind === 'donation-receipt') return 'Donor / grantor';
	if (normalizedKind === 'receipt') return 'Merchant / store';
	return 'Name';
}
function evidenceFormAmountValue(value) {
	return round2(num(value)).toFixed(2);
}
function evidenceReviewPrefill(doc) {
	var evidence = doc && doc.evidence || {};
	var meta = doc && doc.meta || {};
	var gstAmount = evidence.gstAmount != null && evidence.gstAmount !== '' ? evidence.gstAmount : null;
	if (gstAmount == null && Array.isArray(evidence.taxes)) {
		evidence.taxes.forEach(function (tax) {
			if (gstAmount == null && /gst|hst|tps/i.test(String(tax && tax.label || ''))) gstAmount = tax.amount != null ? tax.amount : null;
		});
	}
	var pstAmount = evidence.pstAmount != null && evidence.pstAmount !== '' ? evidence.pstAmount : null;
	if (pstAmount == null && Array.isArray(evidence.taxes)) {
		evidence.taxes.forEach(function (tax) {
			if (pstAmount == null && /pst|rst|qst|tvq/i.test(String(tax && tax.label || ''))) pstAmount = tax.amount != null ? tax.amount : null;
		});
	}
	var totalAmount = evidenceDocAmount(doc);
	if (!(totalAmount > 0) && meta.amount) totalAmount = Math.abs(num(meta.amount));
	var subtotal = evidence.subtotal != null && evidence.subtotal !== '' ? num(evidence.subtotal) : null;
	if (subtotal == null && totalAmount > 0 && (gstAmount != null || pstAmount != null)) {
		subtotal = round2(totalAmount - (gstAmount != null ? Math.abs(num(gstAmount)) : 0) - (pstAmount != null ? Math.abs(num(pstAmount)) : 0));
		if (subtotal < 0) subtotal = 0;
	}
	var rawDate = evidence.date || meta.date || '';
	var dateValue = rawDate ? normalizeStatementDate(rawDate, { fallbackYear: DB.profile.taxYear }) : '';
	if (!dateValue && rawDate) dateValue = String(rawDate).slice(0, 10);
	return {
		vendor: evidence.vendor || evidence.counterpartyName || evidence.customerName || evidence.vendorName || meta.vendor || '',
		date: dateValue,
		reference: evidence.invoiceNumber || meta.reference || '',
		subtotal: subtotal != null ? evidenceFormAmountValue(subtotal) : '',
		gst: gstAmount != null ? evidenceFormAmountValue(gstAmount) : '',
		pst: pstAmount != null ? evidenceFormAmountValue(pstAmount) : '',
		total: totalAmount > 0 ? evidenceFormAmountValue(totalAmount) : '',
		gstIncluded: evidence.gstIncluded != null ? !!evidence.gstIncluded : (gstAmount != null && num(gstAmount) > 0)
	};
}
function syncEvidenceReviewTotal() {
	var subtotalInput = el('evf-subtotal');
	var gstInput = el('evf-gst');
	var pstInput = el('evf-pst');
	var totalInput = el('evf-total');
	if (!totalInput) return;
	var hasSubtotal = subtotalInput && String(subtotalInput.value).trim() !== '';
	var hasGst = gstInput && String(gstInput.value).trim() !== '';
	var hasPst = pstInput && String(pstInput.value).trim() !== '';
	if (!hasSubtotal && !hasGst && !hasPst) return;
	var computedTotal = round2(num(hasSubtotal ? subtotalInput.value : 0) + num(hasGst ? gstInput.value : 0) + num(hasPst ? pstInput.value : 0));
	if (computedTotal > 0) totalInput.value = computedTotal.toFixed(2);
	var gstIncludedInput = el('evf-gstinc');
	if (gstIncludedInput && hasGst && num(gstInput.value) > 0) gstIncludedInput.checked = true;
}
function openPendingEvidenceReview(docId, options) {
	var doc = DB.docs.find(function (item) { return item.id === docId; });
	if (!doc) return;
	doc.pendingEvidenceReview = false;
	persist(); refreshAll();
	openEvidenceDetailsModal(docId, options || {});
}
function openEvidenceDetailsModal(docId, options) {
	var doc = DB.docs.find(function (item) { return item.id === docId; });
	if (!doc || !isEvidenceOnlyDocKind(doc.kind)) return;
	options = options || {};
	var st = salesTaxConfig();
	var kindInfo = docKindInfo(doc.kind);
	var normalizedKind = normalizeDocKind(doc.kind);
	var partyLabel = evidenceReviewPartyLabel(doc.kind);
	var prefill = evidenceReviewPrefill(doc);
	var hasExtractedFields = !!(prefill.vendor || prefill.date || prefill.reference || prefill.subtotal || prefill.gst || prefill.total);
	var statusMessage = options.message || (hasExtractedFields
		? 'Extracted details are filled in below. Review or correct anything that is wrong, fill any missing fields, then save.'
		: 'Extraction did not return enough details. Fill in the fields below, then save.');
	var titleVerb = (normalizedKind === 'invoice-sent' || normalizedKind === 'invoice-paid') ? 'Review invoice details' : 'Review ' + kindInfo.label.toLowerCase() + ' details';
	var pstFieldHtml = st.provRate
		? '<label class="field"><span>' + esc(st.provLabel) + ' amount</span><input type="number" step="0.01" min="0" class="form-input" id="evf-pst" value="' + esc(prefill.pst) + '" placeholder="0.00" oninput="syncEvidenceReviewTotal()"></label>'
		: '';
	var html = '<div class="modal-title">' + kindInfo.icon + ' ' + esc(titleVerb) + '</div>' +
		'<div class="invoice-match-summary">' +
			'<div class="invoice-match-doc-name">' + esc(doc.name) + '</div>' +
			'<div class="invoice-match-hint">' + esc(statusMessage) + '</div>' +
			'<div class="invoice-match-hint"><span class="badge ' + (hasExtractedFields ? 'ok' : 'warn') + '">' + (hasExtractedFields ? '✓ Extracted from file' : '⚠ Needs details') + '</span></div>' +
		'</div>' +
		'<div class="form-grid">' +
			'<label class="field"><span>' + esc(partyLabel) + '</span><input type="text" class="form-input" id="evf-vendor" value="' + esc(prefill.vendor) + '" placeholder="' + esc(partyLabel) + ' name"></label>' +
			'<label class="field"><span>Invoice / document date</span><input type="date" class="form-input" id="evf-date" value="' + esc(prefill.date) + '"></label>' +
			'<label class="field"><span>Invoice / reference number</span><input type="text" class="form-input" id="evf-ref" value="' + esc(prefill.reference) + '" placeholder="e.g. INV-1042"></label>' +
			'<label class="field"><span>Regular amount (before tax)</span><input type="number" step="0.01" min="0" class="form-input" id="evf-subtotal" value="' + esc(prefill.subtotal) + '" placeholder="e.g. 7500.00" oninput="syncEvidenceReviewTotal()"></label>' +
			'<label class="field"><span>' + esc(st.taxLabel) + ' amount</span><input type="number" step="0.01" min="0" class="form-input" id="evf-gst" value="' + esc(prefill.gst) + '" placeholder="e.g. 375.00" oninput="syncEvidenceReviewTotal()"></label>' +
			pstFieldHtml +
			'<label class="field"><span>Total amount (grand total)</span><input type="number" step="0.01" min="0" class="form-input" id="evf-total" value="' + esc(prefill.total) + '" placeholder="e.g. 7875.00"></label>' +
			'<label class="inline-check full" style="grid-column:1/-1"><input type="checkbox" id="evf-gstinc"' + (prefill.gstIncluded ? ' checked' : '') + '><span>Total includes ' + esc(st.taxLabel) + '</span></label>' +
		'</div>' +
		'<div class="invoice-match-hint">Regular amount + ' + esc(st.taxLabel) + (st.provRate ? ' + ' + esc(st.provLabel) : '') + ' = total. Saving updates revenue and matching for this ' + esc(evidenceDocumentAmountNoun(doc)) + '.</div>' +
		'<div class="modal-actions"><button type="button" class="btn" onclick="closeModal()">Cancel</button>' +
		'<button type="button" class="btn btn-primary" id="evf-save" onclick="saveEvidenceDetails(\'' + doc.id + '\')">💾 Save details</button></div>';
	openModal(html, 'modal-wide');
}
function saveEvidenceDetails(docId) {
	if (isReadOnly) return;
	var doc = DB.docs.find(function (item) { return item.id === docId; });
	if (!doc || !isEvidenceOnlyDocKind(doc.kind)) return;
	function inputValue(id) { var node = el(id); return node ? String(node.value || '').trim() : ''; }
	var vendorValue = inputValue('evf-vendor');
	var dateValue = inputValue('evf-date');
	var referenceValue = inputValue('evf-ref');
	var subtotalRaw = inputValue('evf-subtotal');
	var gstRaw = inputValue('evf-gst');
	var pstRaw = inputValue('evf-pst');
	var totalRaw = inputValue('evf-total');
	var subtotalValue = subtotalRaw !== '' ? round2(Math.max(0, num(subtotalRaw))) : null;
	var gstValue = gstRaw !== '' ? round2(Math.max(0, num(gstRaw))) : null;
	var pstValue = pstRaw !== '' ? round2(Math.max(0, num(pstRaw))) : null;
	var totalValue = totalRaw !== '' ? round2(Math.max(0, num(totalRaw))) : 0;
	if (!totalValue && (subtotalValue != null || gstValue != null || pstValue != null)) {
		totalValue = round2((subtotalValue || 0) + (gstValue || 0) + (pstValue || 0));
	}
	if (!(totalValue > 0)) {
		notify('Enter the total amount (or the regular amount and taxes so the total can be calculated).', 'warning');
		return;
	}
	var st = salesTaxConfig();
	var evidence = doc.evidence || {};
	var normalizedKind = normalizeDocKind(doc.kind);
	var incomeInvoice = normalizedKind === 'invoice-sent';
	var wasError = doc.status === 'error' || !doc.analyzedAt;
	var taxLines = [];
	if (gstValue != null) taxLines.push({ label: st.taxLabel || 'GST/HST', rate: st.taxRate ? Math.round(st.taxRate * 10000) / 100 : null, amount: gstValue });
	if (pstValue != null) taxLines.push({ label: st.provRate ? (st.provLabel || 'PST') : 'PST', rate: st.provRate ? Math.round(st.provRate * 10000) / 100 : null, amount: pstValue });
	var taxTotal = (gstValue != null || pstValue != null) ? round2((gstValue || 0) + (pstValue || 0)) : null;
	evidence.issuerName = evidence.issuerName || '';
	evidence.customerName = incomeInvoice ? vendorValue : (evidence.customerName || '');
	evidence.vendorName = incomeInvoice ? (evidence.vendorName || '') : vendorValue;
	evidence.counterpartyName = vendorValue;
	evidence.vendor = vendorValue;
	evidence.date = dateValue;
	evidence.invoiceNumber = referenceValue;
	evidence.subtotal = subtotalValue;
	evidence.gstAmount = gstValue;
	evidence.pstAmount = pstValue;
	evidence.taxTotal = taxTotal;
	evidence.taxes = taxLines;
	evidence.total = totalValue;
	evidence.amount = totalValue;
	evidence.amountDue = totalValue;
	evidence.gstIncluded = !!(el('evf-gstinc') && el('evf-gstinc').checked);
	evidence.direction = evidence.direction || evidenceDirectionForDoc(doc) || 'expense';
	if (!evidence.description) evidence.description = vendorValue || doc.name;
	doc.evidence = evidence;
	doc.meta = doc.meta || {};
	doc.meta.vendor = vendorValue;
	doc.meta.date = dateValue;
	doc.meta.amount = totalValue;
	doc.meta.reference = referenceValue;
	doc.status = 'analyzed';
	doc.analyzedAt = doc.analyzedAt || nowIso();
	doc.pendingEvidenceReview = false;
	doc.queuedForReview = false;
	doc.queuedAt = '';
	if (wasError || !doc.notes) doc.notes = 'Details reviewed manually.';
	reconcileDefaultEvidenceLinkAmountsForDocument(doc);
	syncAllEvidenceDocIds();
	var autoLinked = autoLinkEvidenceDoc(doc, { silent: true });
	pushActivity('doc', '✏️ Updated ' + doc.name + ' details: ' + (vendorValue || 'no name') + ' · ' + money(totalValue));
	persist(); refreshAll();
	closeModal();
	notify('Details saved for ' + doc.name + (autoLinked ? (autoLinked.accepted ? ' · matched to payment and accepted' : ' · linked to payment') : '') + '.', 'success');
}
function docMetaLine(d) {
	var m = d.meta || {};
	if (d.kind === 'bank-statement') {
		var parts = [];
		if (m.bankName && m.bankName !== 'Other') parts.push(m.bankName);
		if (m.accountType) parts.push(m.accountType);
		var periodText = statementPeriodLabel(m);
		if (periodText) parts.push(periodText);
		if (m.workbookSheetCount) parts.push(m.workbookSelectedSheetCount + ' of ' + m.workbookSheetCount + ' sheets');
		return parts.join(' · ');
	}
	if (d.kind === 't4' && m.taxYear) return 'Tax year ' + m.taxYear + (m.vendor ? ' · ' + m.vendor : '');
	if (isEvidenceOnlyDocKind(d.kind)) {
		var evidenceParts = [];
		var evidenceInfo = d.evidence || {};
		var evidenceDateValue = evidenceInfo.date || m.date;
		var evidenceVendorValue = evidenceInfo.vendor || m.vendor;
		var evidenceAmountValue = evidenceInfo.amount != null && evidenceInfo.amount !== '' ? evidenceInfo.amount : m.amount;
		var evidenceReferenceValue = evidenceInfo.invoiceNumber || m.reference;
		if (evidenceDateValue) evidenceParts.push(fmtDate(evidenceDateValue));
		if (evidenceVendorValue) evidenceParts.push(evidenceVendorValue);
		if (evidenceAmountValue) evidenceParts.push(money(evidenceAmountValue));
		if (evidenceReferenceValue) evidenceParts.push('#' + evidenceReferenceValue);
		if (evidenceParts.length) return evidenceParts.join(' · ');
	}
	if (m.date) return fmtDate(m.date) + (m.vendor ? ' · ' + m.vendor : '');
	return m.vendor || m.label || '';
}
function docContextLine(d) {
	var contextParts = [];
	var metaLine = docMetaLine(d);
	if (metaLine) contextParts.push('Document details: ' + metaLine + '.');
	var mappings = d.meta && d.meta.sheetMonthMappings;
	if (mappings && mappings.length) {
		var selectedSheets = mappings.filter(function (mapping) { return mapping.include; }).map(function (mapping) {
			return mapping.name + ' (' + (mapping.month ? MONTHS_FULL[mapping.month - 1] : 'all months') + ')';
		});
		var ignoredSheets = mappings.filter(function (mapping) { return !mapping.include; }).map(function (mapping) { return mapping.name; });
		if (selectedSheets.length) contextParts.push('Selected Excel sheets: ' + selectedSheets.join(', ') + '.');
		if (ignoredSheets.length) contextParts.push('Ignored Excel sheets (not part of this statement): ' + ignoredSheets.join(', ') + '.');
	}
	return contextParts.join(' ');
}
function isPdfDocument(doc) {
	if (!doc) return false;
	return /\.pdf$/i.test(doc.name || '') || /^application\/pdf$/i.test(doc.type || '');
}
function pdfToolsAvailable() {
	return !!(typeof tool !== 'undefined' && tool && tool.pdf && typeof tool.pdf.available === 'function' && tool.pdf.available() && typeof tool.pdf.renderRange === 'function');
}
function pdfSourceForCall(source) {
	if (!source) return source;
	if (source.binary) {
		var bytes = source.binary;
		if (bytes && typeof bytes.slice === 'function') return { binary: bytes.slice(0) };
		return { binary: bytes };
	}
	if (source.url) return { url: source.url };
	return source;
}
function loadPdfSource(doc, callback) {
	function fallbackSource(fallbackReason) {
		if (doc && doc.url) { callback(null, { url: doc.url, fallbackReason: fallbackReason || '' }); return; }
		callback(fallbackReason || 'binary_unavailable');
	}
	if (typeof tool.requestFileBinary !== 'function') { fallbackSource('binary_unavailable'); return; }
	try {
		tool.requestFileBinary({ url: doc.url, maxBytes: 80 * 1024 * 1024, timeoutMs: 60000 }, function (errorCode, result) {
			if (errorCode || !result) { fallbackSource(errorCode || 'binary_error'); return; }
			var bytes = bytesFromBinaryResult(result);
			if (!bytes || !bytes.byteLength) { fallbackSource('empty_binary'); return; }
			callback(null, { binary: bytes });
		});
	} catch (error) { fallbackSource('binary_error'); }
}
function normalizeAccountingExtractionText(text) {
	var lines = String(text || '').replace(/\u00a0/g, ' ').replace(/\r\n?/g, '\n').split('\n');
	var normalizedLines = [];
	lines.forEach(function (line) {
		var preparedLine = line.replace(/[ \t]{2,}/g, '\u0001').replace(/\t/g, ' ').replace(/ +/g, ' ');
		preparedLine = preparedLine.replace(/\b([A-Z])(?: ([A-Z])){2,}\b/g, function (spacedWord) { return spacedWord.replace(/ /g, ''); });
		var cleanedLine = preparedLine.replace(/\u0001+/g, ' ').replace(/\$\s+(?=\d)/g, '$').replace(/\s+([,.;:])/g, '$1').trim();
		if (!cleanedLine) {
			if (normalizedLines.length && normalizedLines[normalizedLines.length - 1] !== '') normalizedLines.push('');
			return;
		}
		normalizedLines.push(cleanedLine);
	});
	return normalizedLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
function aiVisionEnabled() {
	return typeof tool !== 'undefined' && tool && typeof tool.requestAIVision === 'function' && pdfToolsAvailable() && !(typeof tool.param === 'function' && tool.param('allowAiVision', 'yes') === 'no');
}
function renderPdfPagesForVision(doc, maxPages, callback) {
	if (!isPdfDocument(doc) || !pdfToolsAvailable()) { callback(null, null); return; }
	loadPdfSource(doc, function (loadError, source) {
		if (loadError || !source) { callback(null, null); return; }
		function failRender() { callback(null, null); }
		try {
			tool.pdf.pageCount(pdfSourceForCall(source), function (countError, pageCount) {
				if (countError || !pageCount) { failRender(); return; }
				var pageLimit = Math.min(pageCount, maxPages || 8);
				if (typeof tool.pdf.renderRange === 'function') {
					var renderedPages = [];
					try {
						tool.pdf.renderRange(pdfSourceForCall(source), { first: 1, last: pageLimit }, { scale: 1.6, format: 'jpeg', quality: 0.85 }, function (pageInfo) {
							if (pageInfo && pageInfo.dataUrl) renderedPages.push({ dataUrl: pageInfo.dataUrl, pageNumber: num(pageInfo.pageNumber) || (renderedPages.length + 1) });
						}, function (renderError) {
							if (renderError || !renderedPages.length) { failRender(); return; }
							renderedPages.sort(function (left, right) { return left.pageNumber - right.pageNumber; });
							callback(null, { pages: renderedPages, pageCount: pageCount, renderedCount: renderedPages.length });
						});
					} catch (error) { failRender(); }
					return;
				}
				if (typeof tool.pdf.renderPage !== 'function') { failRender(); return; }
				var renderedByPage = [];
				var nextPageNumber = 1;
				function renderNextPage() {
					if (nextPageNumber > pageLimit) {
						renderedByPage.sort(function (left, right) { return left.pageNumber - right.pageNumber; });
						callback(null, { pages: renderedByPage, pageCount: pageCount, renderedCount: renderedByPage.length });
						return;
					}
					var currentPageNumber = nextPageNumber++;
					tool.pdf.renderPage(pdfSourceForCall(source), currentPageNumber, { scale: 1.6, format: 'jpeg', quality: 0.85 }, function (renderError, pageInfo) {
						if (renderError || !pageInfo || !pageInfo.dataUrl) { failRender(); return; }
						renderedByPage.push({ dataUrl: pageInfo.dataUrl, pageNumber: currentPageNumber });
						renderNextPage();
					});
				}
				try { renderNextPage(); } catch (error) { failRender(); }
			});
		} catch (error) { failRender(); }
	});
}
function transcribePdfWithAiVision(doc, callback) {
	if (!isEvidenceOnlyDocKind(doc.kind) || !aiVisionEnabled()) { callback(null, null); return; }
	renderPdfPagesForVision(doc, 8, function (renderError, rendered) {
		if (renderError || !rendered || !rendered.pages.length) { callback(null, null); return; }
		var visionPages = rendered.pages.map(function (page) {
			return { dataUrl: page.dataUrl, pageIndex: page.pageNumber, isScan: true, hasTextLayer: false };
		});
		var transcriptionInstruction = 'Read this invoice or bill page completely and transcribe every printed line in natural reading order. Keep each label with its value on the same line. Include issuer/seller name and address, customer/bill-to name and address, invoice number, invoice date, due date, each line item (description, quantity, unit price, amount), subtotal, each tax label and amount, grand total / amount due, currency, payment terms and tax registration numbers. Do not summarize and do not omit the customer name, invoice number or grand total. Do not output JSON or markdown tables. Use labels such as "Invoice number: ...", "Date: ...", "Bill to: ...", "Line item: ... | Qty: ... | Unit price: ... | Amount: ...", "Subtotal: ...", "GST (5%): ...", "Grand total: ...".';
		try {
			tool.requestAIVision({ instruction: transcriptionInstruction, pages: visionPages, options: { detail: 'high', returnRegions: false, returnText: true, language: 'auto' } }, function (visionError, result) {
				if (visionError || !result) { callback(null, null); return; }
				var resultPages = Array.isArray(result.pages) ? result.pages : [];
				var pageTexts = [];
				resultPages.forEach(function (page, index) {
					if (!page) return;
					var pageText = '';
					if (typeof page.text === 'string' && page.text.trim()) pageText = page.text;
					else if (Array.isArray(page.regions)) pageText = page.regions.map(function (region) { return region && region.text ? region.text : ''; }).filter(Boolean).join('\n');
					if (!pageText.trim()) return;
					var pageLabel = page.pageIndex != null ? page.pageIndex : (index + 1);
					pageTexts.push('--- Page ' + pageLabel + ' ---\n' + pageText.trim());
				});
				var combinedText = pageTexts.join('\n\n').trim();
				if (!combinedText) { callback(null, null); return; }
				callback(null, { text: combinedText, pageCount: rendered.pageCount, renderedCount: rendered.pages.length });
			});
		} catch (error) { callback(null, null); }
	});
}
function extractPdfTextLayer(doc, callback) {
	if (!isPdfDocument(doc) || !pdfToolsAvailable() || typeof tool.pdf.extractText !== 'function') { callback(null, null); return; }
	loadPdfSource(doc, function (loadError, source) {
		if (loadError || !source) { callback(null, null); return; }
		try {
			tool.pdf.extractText(pdfSourceForCall(source), null, function (extractError, result) {
				if (extractError || !result || !Array.isArray(result.pages)) { callback(null, null); return; }
				var pieces = [];
				var textPageCount = 0;
				result.pages.forEach(function (page) {
					var pageText = String(page && page.text || '').trim();
					if (pageText) { textPageCount++; pieces.push(pageText); }
				});
				callback(null, {
					text: pieces.join('\n\n'),
					pageCount: result.pageCount || result.pages.length,
					textPageCount: textPageCount,
					hasTextLayer: textPageCount > 0
				});
			});
		} catch (error) { callback(null, null); }
	});
}
function finishDocumentExtraction(doc, extractedText, cb) {
	var textValue = String(extractedText || '');
	if (isEvidenceOnlyDocKind(doc.kind)) textValue = normalizeAccountingExtractionText(textValue);
	if (!textValue.trim()) {
		var isImageFile = /^image\//i.test(doc.type || '') || /\.(jpe?g|png|heic|heif|webp|gif)$/i.test(doc.name || '');
		doc.extracted = '';
		doc.status = 'error';
		doc.notes = isImageFile
			? 'Image receipt — text cannot be read automatically. Add the expense with "+ Add Transaction" or enter the yearly total in the standard deductions panel.'
			: (isPdfDocument(doc)
				? 'No text layer found in this PDF. Use PDF preview to read the pages and enter the details, or try Analyze with AI.'
				: 'No readable text found in this file. Try a text-based PDF, CSV or manual entry.');
		persist(); refreshAll(); setStatus('doc-status', '');
		if (cb) cb('empty');
		return;
	}
	var truncated = textValue.length > EXTRACT_CAP;
	doc.extracted = textValue.slice(0, EXTRACT_CAP);
	doc.status = 'extracted';
	if (truncated) doc.notes = 'Long file — text truncated for AI. Consider splitting multi-month statements.';
	persist(); refreshAll(); setStatus('doc-status', '');
	if (cb) cb(null);
}
function extractDoc(docId, cb) {
	var doc = DB.docs.find(function (d) { return d.id === docId; });
	if (!doc) { if (cb) cb('missing'); return; }
	if (doc.extracted) { if (cb) cb(null); return; }
	setStatus('doc-status', 'Extracting text from ' + doc.name + '…');
	function readWithFileContent() {
		tool.requestFileContent(doc.url, function (err, text) {
			if (err) {
				doc.status = 'error';
				doc.notes = 'Text extraction failed: ' + err;
				persist(); refreshAll(); setStatus('doc-status', '');
				if (cb) cb(err);
				return;
			}
			if (isPdfDocument(doc) && doc.extractionMode === 'pdf-scanned') {
				doc.extractionMode = 'pdf-ocr-fallback';
				doc.notes = 'PDF has no selectable text layer; text came from the fallback extractor.';
			}
			finishDocumentExtraction(doc, text, cb);
		});
	}
	function tryPdfTextLayer() {
		if (isPdfDocument(doc) && pdfToolsAvailable() && typeof tool.pdf.extractText === 'function' && typeof tool.requestFileBinary === 'function') {
			setStatus('doc-status', 'Reading PDF text layer from ' + doc.name + '…');
			extractPdfTextLayer(doc, function (layerError, layerResult) {
				if (!layerError && layerResult) {
					if (layerResult.pageCount) doc.pageCount = layerResult.pageCount;
					if (layerResult.hasTextLayer && layerResult.text && layerResult.text.trim()) {
						doc.extractionMode = 'pdf-text-layer';
						finishDocumentExtraction(doc, layerResult.text, cb);
						return;
					}
					doc.extractionMode = 'pdf-scanned';
				}
				readWithFileContent();
			});
			return;
		}
		readWithFileContent();
	}
	if (isPdfDocument(doc) && isEvidenceOnlyDocKind(doc.kind) && aiVisionEnabled()) {
		setStatus('doc-status', '🤖 Reading PDF pages with AI vision from ' + doc.name + '…');
		transcribePdfWithAiVision(doc, function (visionError, visionResult) {
			if (!visionError && visionResult && visionResult.text) {
				if (visionResult.pageCount) doc.pageCount = visionResult.pageCount;
				doc.extractionMode = 'pdf-ai-vision';
				doc.visionPageCount = visionResult.renderedCount || visionResult.pageCount || 0;
				if (doc.pageCount && doc.visionPageCount && doc.pageCount > doc.visionPageCount) {
					doc.notes = 'AI vision read the first ' + doc.visionPageCount + ' of ' + doc.pageCount + ' pages.';
				}
				finishDocumentExtraction(doc, visionResult.text, cb);
				return;
			}
			tryPdfTextLayer();
		});
		return;
	}
	tryPdfTextLayer();
}
function buildExtractPrompt(chunk, docName, docKindLabel, metaLine, docKindId) {
	var mode = currentMode();
	var info = modeInfo();
	var provName = provinceNameOf(currentProvince());
	var st = salesTaxConfig();
	var incIds = categoriesFor('income', mode).map(function (c) { return c.id; }).join(', ');
	var expIds = categoriesFor('expense', mode).map(function (c) { return c.id; }).join(', ');
	if (isEvidenceOnlyDocKind(docKindId)) {
		var evidenceDirection = evidenceDirectionForDoc({ kind: docKindId }) || 'expense';
		var supportingLabel = docKindId === 'invoice-sent' ? 'sales invoice (income support)' : docKindId === 'invoice-paid' ? 'vendor bill / invoice (expense support)' : docKindId === 'donation-receipt' ? 'donation receipt (income support)' : 'receipt (expense support)';
		var counterpartyRole = evidenceDirection === 'income'
			? 'the billed customer/client who pays this sales invoice (never the issuer/your own business)'
			: 'the vendor/supplier being paid (the business that issued the bill)';
		var supportLines = [
			'You are a Canadian bookkeeping AI helping prepare a ' + info.label + ' file for Canada (' + provName + ', tax year ' + DB.profile.taxYear + ').',
			'This upload is a SUPPORTING DOCUMENT - ' + supportingLabel + '.',
			'Do NOT return ledger transactions. A bank statement line will be accepted separately and linked to this document as invoice or bill evidence.',
			'Document kind: ' + (docKindLabel || 'other') + '.',
			(metaLine || ''),
			'The input text may come from a PDF text layer with imperfect line order, broken spacing or columns mixed together. Reconstruct the invoice logically from labels, amounts and totals before extracting JSON.',
			'Critical extraction rules:',
			'1. Separate the issuer (the business that issued the invoice) from the customer/bill-to party. Put the issuer in issuerName.',
			'2. vendor and counterpartyName must be ' + counterpartyRole + '. For a sales invoice, do not use the issuer name as the customer.',
			'3. amount, total and amountDue must be the final GRAND TOTAL / amount due after taxes - never a line item, subtotal, tax amount or payment amount. Check that subtotal + taxes = grand total. Example: subtotal 7500 + GST 375 = grand total 7875 -> amount 7875, not 7500 or 375.',
			'4. Parse every line item into lineItems with description, quantity, unitPrice and amount. Join wrapped description lines that belong to the same item.',
			'5. Use YYYY-MM-DD for date (invoice date) and dueDate; invoiceNumber is the exact invoice number; currency is a 3-letter code such as CAD.',
			'6. taxes is an array of every tax line {label, rate, amount}; taxTotal is the sum of taxes; extract gstAmount and pstAmount when present; gstIncluded is true when the grand total includes tax.',
			'6b. subtotal is the regular amount before taxes (the line item total before tax); gstAmount is the GST/HST part; pstAmount is the provincial tax part; total and amountDue are subtotal plus taxes.',
			'7. Keep issuerName, issuerAddress, customerName, customerAddress, vendorName, contactEmail, contactPhone and gstNumber when visible. Ignore redacted placeholder values for matching.',
			'8. description is a short summary of the goods/services; combine line item descriptions when useful (for example "Project management - February and March 2024").',
			'Return ONLY valid JSON with this exact structure:',
			'{"evidence":{"documentType":"sales_invoice|bill|receipt|donation_receipt|other","issuerName":"","issuerAddress":"","customerName":"","customerAddress":"","vendorName":"","counterpartyName":"","date":"YYYY-MM-DD","dueDate":"","invoiceNumber":"","currency":"CAD","lineItems":[{"description":"","quantity":1,"unitPrice":0,"amount":0}],"subtotal":0,"taxes":[{"label":"GST","rate":5,"amount":0}],"taxTotal":0,"total":0,"amountDue":0,"vendor":"","description":"","amount":0,"direction":"' + evidenceDirection + '","gstAmount":null,"pstAmount":null,"gstIncluded":true},"missingDocs":[],"notes":"one-sentence summary"}',
			'Rules for the JSON values: vendor and counterpartyName must contain the same counterparty name; amount, total and amountDue must be the same grand total; use null for unknown tax amounts and [] for no line items. Do not include any text outside the JSON.',
			'Document: ' + docName,
			'--- START ---',
			chunk,
			'--- END ---'
		];
		return supportLines.join('\n');
	}
	var modeFocus = mode === 'personal'
		? 'Focus on employment income (T4), investment income, RRSP/FHSA contributions, medical expenses, charitable donations, child care, employment expenses and other personal deductions.'
		: mode === 'soleProp'
			? 'Focus on business revenue, deductible business expenses, home-office, vehicle and equipment costs, plus personal income slips mixed into the same documents.'
			: mode === 'corporation'
				? 'Focus on corporate revenue, deductible business expenses, shareholder wages/dividends, CCA assets, payroll costs and GST/HST paid or collected.'
				: 'Focus on donations received, grants and funding, program/service revenue, fundraising revenue, program costs, administration costs and fundraising costs.';
	var lines = [
		'You are a Canadian bookkeeping AI helping prepare a ' + info.label + ' file for Canada (' + provName + ', tax year ' + DB.profile.taxYear + ').',
		'Extract income and expense transactions from this document chunk.',
		'Document kind: ' + (docKindLabel || 'other') + '.',
		(metaLine || ''),
		/\.xlsx\b/i.test(String(docName || '')) ? 'This is an Excel bank statement. Only the selected sheets are included, each marked "### SHEET: name (mapped to month year)". Use the row dates for transaction dates; if a date has no year, use the mapped month and statement year.' : '',
		docKindId === 'bank-statement' ? 'Every transaction line you return is staged as PENDING review. The user accepts or ignores each line before it counts in totals or reports; return every income and expense line without silently dropping rows.' : '',
		'Kind expectations: bank statements hold BOTH income and expense transactions; tax slips are income or credit support; donation receipts and grant letters support non-profit revenue or donation claims; payroll records support wages and remittances. Match each direction to the document kind. Invoices, bills and receipts are supporting evidence documents and never create ledger transactions.',
		modeFocus,
		'Income categories: ' + incIds + '.',
		'Expense categories: ' + expIds + '.',
		'Sales tax context: ' + st.taxLabel + ' ' + pctText(st.taxRate) + (st.provRate ? ' + ' + st.provLabel + ' ' + pctText(st.provRate) : '') + ' (' + provName + ').',
		'For each transaction return exactly these fields:',
		'  date: "YYYY-MM-DD"',
		'  description: short merchant/vendor name',
		'  amount: positive number (before tax)',
		'  direction: "income" or "expense"',
		'  category: one of the category ids above',
		'  gstAmount: ' + st.taxLabel + ' portion if visible, else null',
		(st.provRate ? '  pstAmount: ' + st.provLabel + ' portion if visible, else null' : '  pstAmount: null'),
		'  gstIncluded: true if the amount includes ' + st.taxLabel,
		'  confidence: "high" | "medium" | "low"'
	];
	if (mode === 'nonprofit') lines.push('  allocation: "program" | "admin" | "fundraising" (for expenses)');
	lines.push(
		'Also return:',
		'  missingDocs: array of document types that appear to be missing for a complete Canadian ' + info.fileLabel + ' file (short strings)',
		'  notes: one-sentence summary of what this document contains',
		'Respond with ONLY valid JSON: {"transactions":[...],"missingDocs":[...],"notes":"..."}',
		'Document: ' + docName,
		'--- START ---',
		chunk,
		'--- END ---'
	);
	return lines.join('\n');
}
function normalizeEvidenceDirection(value, fallback) {
	if (value === 'income' || value === 'expense') return value;
	if (fallback === 'income' || fallback === 'expense') return fallback;
	return 'expense';
}
function cleanEvidenceText(value, maxLength) {
	return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, maxLength || 160);
}
function evidenceNumberOrNull(value) {
	if (value == null || value === '') return null;
	var cleanedValue = typeof value === 'number' ? value : String(value).replace(/[^0-9.\-]/g, '');
	var parsedValue = parseFloat(cleanedValue);
	if (isNaN(parsedValue)) return null;
	return round2(Math.abs(parsedValue));
}
function firstEvidenceNumber(values) {
	for (var i = 0; i < values.length; i++) {
		var parsedValue = evidenceNumberOrNull(values[i]);
		if (parsedValue != null && parsedValue > 0) return parsedValue;
	}
	return null;
}
function extractEvidenceFromAI(json, doc) {
	var source = json && json.evidence;
	if ((!source || typeof source !== 'object') && json && Array.isArray(json.transactions) && json.transactions.length) source = json.transactions[0];
	if (!source || typeof source !== 'object') {
		if (doc && doc.meta && (doc.meta.amount || doc.meta.date || doc.meta.vendor)) {
			source = { date: doc.meta.date, vendor: doc.meta.vendor, amount: doc.meta.amount, invoiceNumber: doc.meta.reference };
		} else {
			return null;
		}
	}
	var fallbackDirection = evidenceDirectionForDoc(doc);
	var directionValue = normalizeEvidenceDirection(source.direction, fallbackDirection);
	var rawDate = source.date || source.issueDate || source.invoiceDate || source.billDate || (doc && doc.meta && doc.meta.date) || '';
	var dateValue = rawDate ? normalizeStatementDate(rawDate, { fallbackYear: DB.profile.taxYear }) : '';
	if (!dateValue && rawDate) dateValue = String(rawDate).slice(0, 10);
	var rawDueDate = source.dueDate || source.paymentDueDate || '';
	var dueDateValue = rawDueDate ? normalizeStatementDate(rawDueDate, { fallbackYear: DB.profile.taxYear }) : '';
	if (!dueDateValue && rawDueDate) dueDateValue = String(rawDueDate).slice(0, 10);
	var lineItems = [];
	var rawLineItems = source.lineItems || source.items || source.lines || [];
	if (Array.isArray(rawLineItems)) {
		rawLineItems.slice(0, 80).forEach(function (item) {
			if (!item) return;
			if (typeof item === 'string') {
				var stringDescription = cleanEvidenceText(item, 240);
				if (stringDescription) lineItems.push({ description: stringDescription, quantity: null, unitPrice: null, amount: null });
				return;
			}
			var itemDescription = cleanEvidenceText(item.description || item.item || item.name || item.particulars || '', 240);
			var itemQuantity = evidenceNumberOrNull(item.quantity != null ? item.quantity : item.qty);
			var itemUnitPrice = evidenceNumberOrNull(item.unitPrice != null ? item.unitPrice : (item.price != null ? item.price : item.rate));
			var itemAmount = evidenceNumberOrNull(item.amount != null ? item.amount : (item.total != null ? item.total : item.totalPrice));
			if (!itemDescription && itemAmount == null) return;
			lineItems.push({ description: itemDescription, quantity: itemQuantity, unitPrice: itemUnitPrice, amount: itemAmount });
		});
	}
	var taxes = [];
	var rawTaxes = source.taxes || source.taxLines || source.taxBreakdown || [];
	if (Array.isArray(rawTaxes)) {
		rawTaxes.forEach(function (tax) {
			if (!tax) return;
			if (typeof tax === 'number') { taxes.push({ label: 'Tax', rate: null, amount: round2(tax) }); return; }
			var taxLabel = cleanEvidenceText(tax.label || tax.name || tax.type || 'Tax', 40);
			var taxRate = evidenceNumberOrNull(tax.rate != null ? tax.rate : tax.percent);
			var taxAmount = evidenceNumberOrNull(tax.amount != null ? tax.amount : tax.total);
			if (taxLabel || taxAmount != null) taxes.push({ label: taxLabel || 'Tax', rate: taxRate, amount: taxAmount });
		});
	}
	var subtotal = evidenceNumberOrNull(source.subtotal != null ? source.subtotal : source.subTotal);
	var taxTotal = evidenceNumberOrNull(source.taxTotal != null ? source.taxTotal : source.totalTax);
	if (taxTotal == null && taxes.length) {
		var summedTaxAmount = 0;
		var hasTaxAmount = false;
		taxes.forEach(function (tax) {
			if (tax.amount != null) { summedTaxAmount += tax.amount; hasTaxAmount = true; }
		});
		if (hasTaxAmount) taxTotal = round2(summedTaxAmount);
	}
	if (taxTotal == null) taxTotal = evidenceNumberOrNull(source.gstAmount);
	var explicitAmount = firstEvidenceNumber([source.amount, source.total, source.grandTotal, source.grand_total, source.amountDue, source.balanceDue]);
	var amountValue = explicitAmount || (doc && doc.meta ? Math.abs(num(doc.meta.amount)) : 0);
	if (!amountValue && subtotal != null) amountValue = round2(subtotal + (taxTotal || 0));
	var issuerName = cleanEvidenceText(source.issuerName || source.issuer || source.sellerName || source.fromName || source.companyName || '', 160);
	var vendorNameRaw = cleanEvidenceText(source.vendorName || source.vendor || source.supplierName || source.supplier || '', 160);
	var customerNameRaw = cleanEvidenceText(source.customerName || source.customer || source.clientName || source.client || source.billToName || source.billTo || source.recipientName || '', 160);
	var explicitCounterparty = cleanEvidenceText(source.counterpartyName || source.counterparty || '', 160);
	var counterpartyName = directionValue === 'income'
		? (customerNameRaw || explicitCounterparty || vendorNameRaw || '')
		: (vendorNameRaw || explicitCounterparty || issuerName || customerNameRaw || '');
	if (!counterpartyName && doc && doc.meta && doc.meta.vendor) counterpartyName = cleanEvidenceText(doc.meta.vendor, 160);
	var descriptionValue = cleanEvidenceText(source.description || source.summary || source.servicesDescription || lineItems.map(function (item) { return item.description; }).filter(Boolean).join('; ') || '', 240);
	var invoiceNumberValue = cleanEvidenceText(source.invoiceNumber || source.invoiceNo || source.invoice_no || source.reference || source.number || (doc && doc.meta && doc.meta.reference) || '', 80);
	function taxAmountByLabel(labelPattern, directValue) {
		var directAmount = evidenceNumberOrNull(directValue);
		if (directAmount != null) return directAmount;
		for (var i = 0; i < taxes.length; i++) {
			if (labelPattern.test(taxes[i].label || '')) return taxes[i].amount != null ? taxes[i].amount : null;
		}
		return null;
	}
	var gstAmountValue = taxAmountByLabel(/gst|hst|tps/i, source.gstAmount);
	var pstAmountValue = taxAmountByLabel(/pst|rst|qst|tvq/i, source.pstAmount);
	var gstIncludedValue = source.gstIncluded != null ? !!source.gstIncluded : (gstAmountValue != null && gstAmountValue > 0 && (subtotal == null || amountValue >= subtotal + (taxTotal || 0) - 0.02));
	var currencyValue = cleanEvidenceText(source.currency || source.currencyCode || '', 8).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 3) || 'CAD';
	var confidenceValue = ['high', 'medium', 'low'].indexOf(source.confidence) > -1 ? source.confidence : '';
	var amountDueValue = evidenceNumberOrNull(source.amountDue);
	if (amountDueValue == null) amountDueValue = amountValue;
	return {
		documentType: cleanEvidenceText(source.documentType || source.type || '', 40),
		issuerName: issuerName,
		issuerAddress: cleanEvidenceText(source.issuerAddress || '', 240),
		customerName: directionValue === 'income' ? cleanEvidenceText(counterpartyName, 160) : customerNameRaw,
		customerAddress: cleanEvidenceText(source.customerAddress || source.billToAddress || '', 240),
		vendorName: directionValue === 'expense' ? cleanEvidenceText(counterpartyName, 160) : vendorNameRaw,
		counterpartyName: cleanEvidenceText(counterpartyName, 160),
		date: dateValue,
		dueDate: dueDateValue,
		vendor: cleanEvidenceText(counterpartyName, 160),
		description: descriptionValue,
		amount: amountValue,
		direction: directionValue,
		invoiceNumber: invoiceNumberValue,
		currency: currencyValue,
		lineItems: lineItems,
		subtotal: subtotal,
		taxes: taxes,
		taxTotal: taxTotal,
		total: amountValue,
		amountDue: amountDueValue,
		gstAmount: gstAmountValue,
		pstAmount: pstAmountValue,
		gstIncluded: gstIncludedValue,
		contactEmail: cleanEvidenceText(source.contactEmail || source.email || '', 160),
		contactPhone: cleanEvidenceText(source.contactPhone || source.phone || '', 60),
		gstNumber: cleanEvidenceText(source.gstNumber || source.businessNumber || '', 60),
		confidence: confidenceValue,
		notes: cleanEvidenceText(source.notes || '', 240)
	};
}
function analyzeDoc(docId, onComplete) {
	var doc = DB.docs.find(function (d) { return d.id === docId; });
	function finishAnalysis(error) { if (typeof onComplete === 'function') onComplete(error || null, doc); }
	if (!doc) { finishAnalysis('missing'); return; }
	if (doc.status === 'error' && !doc.extracted) {
		notify(doc.notes || 'This document has no readable text.', 'warning');
		if (isEvidenceOnlyDocKind(doc.kind) && doc.pendingEvidenceReview) openPendingEvidenceReview(docId, { message: 'No readable text was found. Fill in the ' + evidenceDocumentAmountNoun(doc) + ' details below.' });
		finishAnalysis('no-text');
		return;
	}
	if (!doc.extracted) {
		extractDoc(docId, function (extractErr) {
			if (!extractErr) analyzeDoc(docId, onComplete);
			else {
				if (isEvidenceOnlyDocKind(doc.kind) && doc.pendingEvidenceReview) openPendingEvidenceReview(docId, { message: 'Automatic extraction could not read this file. Fill in the ' + evidenceDocumentAmountNoun(doc) + ' details below.' });
				finishAnalysis(extractErr || 'extract-error');
			}
		});
		return;
	}
	setStatus('doc-status', '🤖 AI analyzing ' + doc.name + '…');
	if (isEvidenceOnlyDocKind(doc.kind)) {
		var normalizedEvidenceText = normalizeAccountingExtractionText(doc.extracted);
		if (normalizedEvidenceText && normalizedEvidenceText !== doc.extracted) doc.extracted = normalizedEvidenceText;
	}
	var chunks = chunkText(doc.extracted, CHUNK_SIZE);
	var i = 0;
	function next() {
		if (i >= chunks.length) {
			doc.status = 'analyzed';
			doc.analyzedAt = nowIso();
			doc.txCount = DB.transactions.filter(function (t) { return t.sourceDocId === docId; }).length;
			pushActivity('ai', '🤖 Analyzed ' + doc.name + ' (' + doc.txCount + ' tx)');
			persist(); refreshAll(); setStatus('doc-status', '');
			notify('Analysis complete: ' + doc.name, 'success');
			if (isEvidenceOnlyDocKind(doc.kind) && doc.pendingEvidenceReview) {
				var extractedAny = !!(doc.evidence && (evidenceDocAmount(doc) > 0 || doc.evidence.vendor || doc.evidence.customerName || doc.evidence.vendorName || doc.evidence.date || doc.evidence.invoiceNumber || doc.evidence.subtotal != null || doc.evidence.gstAmount != null));
				openPendingEvidenceReview(docId, { message: extractedAny
					? 'Extracted details from the document. Review or fix the fields below, fill any missing fields, then save.'
					: 'The document was analyzed but details could not be extracted automatically. Fill in the fields below.' });
			}
			finishAnalysis(null);
			return;
		}
		var part = chunks[i]; i++;
		tool.requestAI(buildExtractPrompt(part, doc.name + ' (part ' + i + '/' + chunks.length + ')', docKindInfo(doc.kind).label, docContextLine(doc), doc.kind), '', function (err, resp) {
			if (err && !resp) {
				doc.status = 'error';
				doc.notes = 'AI analysis error: ' + err;
				persist(); refreshAll(); setStatus('doc-status', '');
				if (isEvidenceOnlyDocKind(doc.kind) && doc.pendingEvidenceReview) openPendingEvidenceReview(docId, { message: 'AI analysis failed (' + err + '). Fill in the ' + evidenceDocumentAmountNoun(doc) + ' details below.' });
				finishAnalysis(err || 'ai-error');
				return;
			}
			var json = parseJsonAI(resp);
			if (json) {
				if (isEvidenceOnlyDocKind(doc.kind)) {
					var evidenceData = extractEvidenceFromAI(json, doc);
					if (evidenceData) {
						doc.evidence = evidenceData;
						reconcileDefaultEvidenceLinkAmountsForDocument(doc);
						syncAllEvidenceDocIds();
						autoLinkEvidenceDoc(doc, { silent: true });
					}
				} else {
					addTransactions(json.transactions || [], 'ai', docId);
					autoMatchEvidenceDocuments();
				}
				(json.missingDocs || []).forEach(function (m) {
					addChecklistItem({ label: typeof m === 'string' ? m : (m.label || m) });
				});
				if (json.notes) doc.notes = ((doc.notes ? doc.notes + ' ' : '') + json.notes).slice(0, 400);
			}
			next();
		});
	}
	next();
}
function reprocessDocument(docId) {
	if (isReadOnly) return;
	var doc = DB.docs.find(function (item) { return item.id === docId; });
	if (!doc) return;
	closeModal();
	doc.extracted = '';
	doc.status = 'uploaded';
	doc.notes = '';
	doc.extractionMode = '';
	doc.pageCount = 0;
	doc.visionPageCount = 0;
	doc.analyzedAt = null;
	if (isEvidenceOnlyDocKind(doc.kind)) doc.pendingEvidenceReview = true;
	persist(); refreshAll(); setStatus('doc-status', '');
	extractDoc(docId, function (extractErr) { if (!extractErr) analyzeDoc(docId); });
}
function analyzeAll() {
	var queue = DB.docs.filter(function (d) { return d.status !== 'analyzed' && d.status !== 'error'; });
	if (!queue.length) { notify('All documents are already analyzed.', 'info'); return; }
	var i = 0;
	function step() {
		if (i >= queue.length) { notify('Finished analyzing ' + queue.length + ' document(s).', 'success'); return; }
		var d = queue[i++];
		if (isCsvFile(d) && normalizeDocKind(d.kind) === 'bank-statement') extractDoc(d.id, function (extractErr) { if (!extractErr) parseCsvDoc(d.id); step(); });
		else extractDoc(d.id, function (extractErr) { if (!extractErr) analyzeDoc(d.id); step(); });
	}
	notify('Analyzing ' + queue.length + ' document(s) with AI…', 'info');
	step();
}
function buildAiClassificationPrompt(batch, categoryIds, infoLabel, provinceName) {
	var payload = batch.map(function (transaction) {
		return {
			id: transaction.id, date: transaction.date, description: transaction.description, amount: transaction.amount,
			currentType: transaction.type, currentCategory: transaction.category
		};
	});
	return [
		'You are a Canadian bookkeeper. Propose type and category changes for a ' + infoLabel + ' file (' + provinceName + ').',
		'Categories: ' + categoryIds,
		'Return ONLY valid JSON: {"results":[{"id":"...","type":"income|expense","category":"catId","confidence":"high|medium|low","reason":"short reason"}]} - only include rows where type or category should change. Do not include explanations outside JSON.',
		'TRANSACTIONS_JSON: ' + JSON.stringify(payload)
	].join('\n');
}
function validateAiClassificationProposal(rawResult) {
	if (!rawResult || !rawResult.id) return null;
	var transaction = DB.transactions.find(function (item) { return item.id === rawResult.id; });
	if (!transaction || transactionReviewStatus(transaction) === 'ignored') return null;
	var proposedType = rawResult.type === 'income' || rawResult.type === 'expense' ? rawResult.type : transaction.type;
	var proposedCategory = String(rawResult.category || '').trim();
	var allowedCategories = categoriesFor(proposedType, currentMode());
	if (!allowedCategories.some(function (category) { return category.id === proposedCategory; })) return null;
	if (proposedType === transaction.type && proposedCategory === transaction.category) return null;
	var confidence = rawResult.confidence === 'high' || rawResult.confidence === 'low' ? rawResult.confidence : 'medium';
	return {
		transactionId: transaction.id,
		proposedType: proposedType,
		proposedCategory: proposedCategory,
		proposedAllocation: currentMode() === 'nonprofit' && proposedType === 'expense' ? defaultAllocationForCategory(proposedCategory) : '',
		confidence: confidence,
		reason: String(rawResult.reason || 'No reason provided').slice(0, 220)
	};
}
function reclassifyAI() {
	if (!finderEnabled()) { notify('AI is not enabled.', 'warning'); return; }
	var selectedOnly = selectedTransactionCount() > 0;
	var transactions = DB.transactions.filter(function (transaction) {
		if (transactionReviewStatus(transaction) === 'ignored') return false;
		if (selectedOnly && !_selectedTransactionIds[transaction.id]) return false;
		return true;
	}).sort(function (a, b) { return String(a.date) > String(b.date) ? -1 : 1; });
	if (!transactions.length) {
		notify(selectedOnly ? 'Select at least one transaction that is not rejected.' : 'No transactions to classify.', 'info');
		return;
	}
	setStatus('tx-ai-status', '🤖 Asking AI for proposals…');
	var info = modeInfo();
	var categoryIds = categoriesFor('expense', currentMode()).concat(categoriesFor('income', currentMode())).map(function (category) { return category.id; }).join(', ');
	var chunks = [];
	for (var index = 0; index < transactions.length; index += 300) chunks.push(transactions.slice(index, index + 300));
	var chunkIndex = 0;
	var proposalMap = {};
	var failedBatches = 0;
	function finish() {
		setStatus('tx-ai-status', '');
		var proposals = Object.keys(proposalMap).map(function (id) { return proposalMap[id]; });
		if (!proposals.length) {
			notify('AI returned no classification changes to propose.' + (failedBatches ? ' ' + failedBatches + ' batch(es) could not be read.' : ''), 'info');
			return;
		}
		openAiClassificationReview(proposals, selectedOnly ? 'selected transactions' : 'all active transactions');
		if (failedBatches) notify(failedBatches + ' AI batch(es) could not be read and were skipped.', 'warning');
	}
	function processNextChunk() {
		if (chunkIndex >= chunks.length) { finish(); return; }
		var batch = chunks[chunkIndex++];
		var prompt = buildAiClassificationPrompt(batch, categoryIds, info.label, provinceNameOf(currentProvince()));
		tool.requestAI(prompt, '', function (err, response) {
			if (err) { failedBatches++; processNextChunk(); return; }
			var parsed = parseJsonAI(response);
			if (!parsed || !Array.isArray(parsed.results)) { failedBatches++; processNextChunk(); return; }
			parsed.results.forEach(function (rawResult) {
				var proposal = validateAiClassificationProposal(rawResult);
				if (proposal) proposalMap[proposal.transactionId] = proposal;
			});
			processNextChunk();
		});
	}
	processNextChunk();
}
function updateAiProposalSummary() {
	var checkboxes = qsa('.ai-proposal-check');
	var selectedCount = checkboxes.filter(function (checkbox) { return checkbox.checked; }).length;
	checkboxes.forEach(function (checkbox) {
		var row = checkbox.closest('.ai-proposal-row');
		if (row) row.classList.toggle('is-unchecked', !checkbox.checked);
	});
	var summary = el('ai-proposal-summary');
	if (summary) summary.textContent = selectedCount + ' of ' + checkboxes.length + ' proposal' + (checkboxes.length === 1 ? '' : 's') + ' selected';
	var applyButton = el('ai-proposal-apply');
	if (applyButton) applyButton.disabled = selectedCount === 0;
}
function openAiClassificationReview(proposals, scopeLabel) {
	var validProposals = (proposals || []).filter(function (proposal) {
		return DB.transactions.some(function (transaction) { return transaction.id === proposal.transactionId; });
	});
	if (!validProposals.length) { notify('No AI classification proposals could be applied.', 'info'); return; }
	_pendingAiClassificationProposals = validProposals;
	var rowsHtml = validProposals.map(function (proposal, index) {
		var transaction = DB.transactions.find(function (item) { return item.id === proposal.transactionId; });
		if (!transaction) return '';
		var checked = proposal.confidence !== 'low';
		var typeChanged = proposal.proposedType !== transaction.type;
		var confidenceClass = proposal.confidence === 'high' ? 'ok' : (proposal.confidence === 'low' ? 'warn' : 'src-flat');
		return '<label class="ai-proposal-row' + (checked ? '' : ' is-unchecked') + '">' +
			'<input type="checkbox" class="ai-proposal-check" data-proposal-index="' + index + '"' + (checked ? ' checked' : '') + ' aria-label="Select proposal for ' + esc(transaction.description) + '">' +
			'<div class="ai-proposal-main">' +
				'<div class="ai-proposal-desc">' + esc(transaction.description) + '</div>' +
				'<div class="ai-proposal-meta">' + fmtDate(transaction.date) + ' · ' + money(transaction.amount) + '</div>' +
				'<div class="ai-proposal-reason">' + esc(proposal.reason) + '</div>' +
			'</div>' +
			'<div class="ai-proposal-change">' +
				'<div class="ai-proposal-from">Current: ' + esc(transaction.type) + ' / ' + esc(catLabel(transaction.category)) + '</div>' +
				'<div class="ai-proposal-to">Proposed: ' + esc(proposal.proposedType) + ' / ' + esc(catLabel(proposal.proposedCategory)) + '</div>' +
				(typeChanged ? '<div class="ai-proposal-warning">Type changes - linked evidence that does not match the new type will be unlinked.</div>' : '') +
			'</div>' +
			'<div class="ai-proposal-side"><span class="badge ' + confidenceClass + '">' + esc(proposal.confidence) + ' confidence</span></div>' +
		'</label>';
	}).join('');
	var html = '<div class="modal-title">🤖 AI classification proposals</div>' +
		'<p class="ai-proposal-intro">Scope: ' + esc(scopeLabel) + '. Nothing has been changed yet. Review each proposed type and category below, untick anything you do not want, then apply the selected proposals. Low-confidence proposals start unticked. Review status (Accept / Review / Reject) is not changed here.</p>' +
		'<div class="ai-proposal-toolbar"><span id="ai-proposal-summary"></span><span class="ai-proposal-toolbar-actions"><button type="button" class="btn btn-ghost btn-sm" id="ai-proposal-select-all">Select all</button><button type="button" class="btn btn-ghost btn-sm" id="ai-proposal-clear-all">Clear all</button></span></div>' +
		'<div class="ai-proposal-list" id="ai-proposal-list">' + rowsHtml + '</div>' +
		'<div class="modal-actions"><button type="button" class="btn" id="ai-proposal-cancel">Cancel</button><button type="button" class="btn btn-primary" id="ai-proposal-apply">Apply selected</button></div>';
	openModal(html, 'modal-wide');
	qsa('.ai-proposal-check').forEach(function (checkbox) { checkbox.onchange = updateAiProposalSummary; });
	if (el('ai-proposal-select-all')) el('ai-proposal-select-all').onclick = function () {
		qsa('.ai-proposal-check').forEach(function (checkbox) { checkbox.checked = true; });
		updateAiProposalSummary();
	};
	if (el('ai-proposal-clear-all')) el('ai-proposal-clear-all').onclick = function () {
		qsa('.ai-proposal-check').forEach(function (checkbox) { checkbox.checked = false; });
		updateAiProposalSummary();
	};
	if (el('ai-proposal-cancel')) el('ai-proposal-cancel').onclick = closeModal;
	if (el('ai-proposal-apply')) el('ai-proposal-apply').onclick = applySelectedAiClassificationProposals;
	updateAiProposalSummary();
}
function applySelectedAiClassificationProposals() {
	if (isReadOnly) return;
	var proposals = (_pendingAiClassificationProposals || []).slice();
	var selectedIndexes = {};
	qsa('.ai-proposal-check').forEach(function (checkbox) {
		if (checkbox.checked) selectedIndexes[checkbox.getAttribute('data-proposal-index')] = true;
	});
	var appliedCount = 0;
	var unlinkedEvidenceCount = 0;
	proposals.forEach(function (proposal, index) {
		if (!selectedIndexes[String(index)]) return;
		var transaction = DB.transactions.find(function (item) { return item.id === proposal.transactionId; });
		if (!transaction) return;
		var allowedCategories = categoriesFor(proposal.proposedType, currentMode());
		if (!allowedCategories.some(function (category) { return category.id === proposal.proposedCategory; })) return;
		var previousType = transaction.type;
		var changed = false;
		if (transaction.type !== proposal.proposedType) { transaction.type = proposal.proposedType; changed = true; }
		if (transaction.category !== proposal.proposedCategory) { transaction.category = proposal.proposedCategory; changed = true; }
		if (!changed) return;
		if (currentMode() === 'nonprofit' && transaction.type === 'expense') {
			transaction.allocation = proposal.proposedAllocation || defaultAllocationForCategory(transaction.category);
		} else if (transaction.type !== 'expense') {
			transaction.allocation = '';
		}
		if (previousType !== transaction.type) {
			unlinkedEvidenceCount += removeEvidenceLinksNotMatching(transaction.id, function (link) {
				var doc = DB.docs.find(function (item) { return item.id === link.docId; });
				if (!doc) return false;
				var direction = evidenceDirectionForDoc(doc);
				return !direction || direction === transaction.type;
			});
		}
		transaction.confidence = proposal.confidence;
		appliedCount++;
	});
	_pendingAiClassificationProposals = [];
	closeModal();
	if (!appliedCount) { notify('No selected AI proposals could be applied.', 'warning'); return; }
	pushActivity('ai', '🤖 Applied ' + appliedCount + ' AI classification proposal(s)');
	persist(); refreshAll();
	notify(appliedCount + ' AI classification proposal(s) applied' + (unlinkedEvidenceCount ? '; ' + unlinkedEvidenceCount + ' evidence link(s) removed after a type change.' : '.'), 'success');
}

/* ══ Tax context for AI ══ */
function buildTaxContext() {
	var mode = currentMode();
	var info = modeInfo();
	var provName = provinceNameOf(currentProvince());
	var gst = gstTotals();
	var totals = ledgerTotals();
	var summary = primaryTaxSummary();
	var payrollTotals = computePayrollTotals();
	var transactionCounts = transactionSummaryCounts();
	var ctx = {
		tool: 'Tax Preparation (Canada)',
		taxYear: DB.profile.taxYear,
		country: countryNameOf(DB.profile.country),
		province: provName + ' (' + provinceLabelForContext() + ')',
		entityType: info.label,
		mode: mode,
		profile: DB.profile,
		ledger: {
			income: money(totals.inc),
			expenses: money(totals.exp),
			businessIncome: money(totals.bizInc),
			businessExpenses: money(totals.bizExp),
			net: money(totals.bizNet),
			personalIncome: money(totals.personal),
			personalDeductions: money(totals.personalDed),
			deductible: money(totals.deductible),
			byIncomeCategory: byCategory('income'),
			byExpenseCategory: byCategory('expense')
		},
		gst: {
			registered: DB.profile.gstRegistered,
			label: salesTaxConfig().taxLabel,
			collected: money(gst.collected),
			itcs: money(gst.itc),
			net: money(gst.net),
			provincialPaid: money(gst.pstPaid)
		},
		ledgerReview: { accepted: transactionCounts.accepted, pendingReview: transactionCounts.pending, missingEvidence: transactionCounts.needsEvidence, evidenceLoaded: transactionCounts.withEvidence },
		documents: DB.docs.map(function (d) {
			var documentInfo = { name: d.name, kind: d.kind, status: d.status, tx: d.txCount || 0 };
			if (isEvidenceOnlyDocKind(d.kind)) {
				documentInfo.evidenceAmount = evidenceDocAmount(d);
				documentInfo.evidenceDate = evidenceDocDate(d);
				documentInfo.linkedTransactions = transactionsLinkedToDoc(d.id).length;
			}
			return documentInfo;
		}),
		checklistPending: DB.checklist.filter(function (c) { return !c.done; }).map(function (c) { return c.label; }),
		pendingSuggestions: pendingVisibleSuggestions(),
		questions: DB.questions
	};
	if (mode === 'corporation') {
		ctx.corporateTaxEstimate = {
			incomeTax: money(summary.amount), federal: money(summary.federal), provincial: money(summary.provincial),
			afterTax: money(summary.afterTax), effectiveRate: pctText(summary.effectiveRate),
			activeIncome: money(summary.activeIncome), investmentIncome: money(summary.investmentIncome),
			closingRetainedEarnings: money(summary.closingRetainedEarnings), balanceOwing: money(summary.balanceOwing),
			ratesUsed: summary.taxYearUsed, exactYear: summary.exactYear
		};
		ctx.corp = DB.corp;
	} else if (mode === 'nonprofit') {
		ctx.nonprofitSummary = {
			revenue: money(summary.revenue), donations: money(summary.donations), grants: money(summary.grants),
			expenses: money(summary.expenses), surplus: money(summary.surplus),
			allocation: { program: money(summary.allocation.program), admin: money(summary.allocation.admin), fundraising: money(summary.allocation.fundraising) },
			federalGstPaid: money(summary.federalGstPaid), gstRebate: money(summary.rebate), orgType: summary.orgType
		};
		ctx.npo = DB.npo;
	} else {
		ctx.taxEstimate = {
			incomeTax: money(summary.amount), cpp: money(summary.cpp), federal: money(summary.federal),
			provincial: money(summary.provincial), province: summary.provinceName,
			taxableIncome: money(summary.taxableIncome), ratesUsed: summary.taxYearUsed, exactYear: summary.exactYear
		};
	}
	if (payrollTotals.records) {
		ctx.payroll = { employees: payrollTotals.records, gross: money(payrollTotals.gross), totalRemittance: money(payrollTotals.totalRemittance) };
	}
	return JSON.stringify(ctx, null, 1);
}
function provinceLabelForContext() {
	var p = currentProvince();
	if (p === 'QC') return 'federal abatement + QPP + QST';
	if (salesTaxConfig(p).hst) return 'HST province';
	return 'GST + provincial sales tax';
}
function chatSystemText() {
	var mode = currentMode();
	var info = modeInfo();
	var provName = provinceNameOf(currentProvince());
	var st = salesTaxConfig();
	var scope = mode === 'personal'
		? 'personal Canadian returns (T1): employment, investment income, RRSP/FHSA/TFSA, medical, donations, child care and other credits.'
		: mode === 'soleProp'
			? 'sole proprietor Canadian returns (T1 + T2125): business revenue, expenses, home office, vehicle, CCA, self-employed CPP/QPP and GST/HST.'
			: mode === 'corporation'
				? 'corporate tax preparation (T2): corporate income tax, small business deduction, owner salary vs dividends, payroll/remittances, retained earnings, CCA and GST/HST.'
				: 'non-profit and charity preparation (T1044 / T3010): donations, grants, program allocation, GST/HST rebate and charity receipting.';
	return 'You are "Tax Assistant", a Canadian tax preparation assistant (tax year ' + DB.profile.taxYear + ', ' + provName + ', ' + info.label + '). ' +
		'Help with ' + scope + ' ' +
		'Use the sales tax context: ' + st.taxLabel + ' ' + pctText(st.taxRate) + (st.provRate ? ' plus ' + st.provLabel + ' ' + pctText(st.provRate) : '') + '. ' +
		'Be practical and specific. Cite CRA line numbers or forms where useful. Always remind the user that estimates are planning aids and final numbers should be verified with an accountant. ' +
		'If the user asks about missing files, list exactly which documents to upload next.';
}

/* ══ Expense / credit finder prompts ══ */
function finderEnabled() { return typeof tool.requestAI === 'function'; }
function finderFocusText() {
	var mode = currentMode();
	if (mode === 'personal') return 'RRSP, FHSA, TFSA, medical expenses, charitable donations, child care, employment expenses (T2200), union dues, moving expenses, disability/home-access credits and missing tax slips (T4/T5/T4A).';
	if (mode === 'soleProp') return 'home office, vehicle, phone/internet, travel, meals, equipment, family members helping, subcontractors, subscriptions, professional fees, interest, CCA and GST/HST registrations.';
	if (mode === 'corporation') return 'business expenses, CCA assets, owner compensation (salary vs dividends), payroll/remittances, GST/HST, shareholder loans, retained earnings, instalments and corporate filing requirements.';
	return 'donation receipting, grant compliance, program vs admin vs fundraising allocation, GST/HST rebate, T1044/T3010 filing requirements, board approvals and payroll for staff.';
}
function buildQuestionsPrompt() {
	var mode = currentMode();
	var info = modeInfo();
	return [
		'You are a Canadian tax preparer helping a taxpayer with a ' + info.label + ' file (tax year ' + DB.profile.taxYear + ', ' + provinceNameOf(currentProvince()) + ', filing profile: ' + DB.profile.entityType + ').',
		'Based on the profile, ledger and documents in the context, ask the taxpayer up to 6 SHORT questions whose answers will reveal additional deductible expenses, credits or missing documents.',
		'Focus on: ' + finderFocusText(),
		'Respond with ONLY valid JSON: {"questions":[{"id":"q1","question":"...","hint":"why this matters"}]}'
	].join('\n');
}
function buildSuggestionsPrompt(withAnswers) {
	var mode = currentMode();
	var info = modeInfo();
	var expIds = categoriesFor('expense', mode).map(function (c) { return c.id; }).join(', ');
	var p = [
		'You are a Canadian tax preparer for a ' + info.label + ' file (tax year ' + DB.profile.taxYear + ', ' + provinceNameOf(currentProvince()) + ', filing profile: ' + DB.profile.entityType + ').',
		'Suggest specific deductions, credits or expenses that appear to be MISSING from the ledger, based on profile + ledger + documents.',
		'Return ONLY valid JSON: {"suggestions":[{"name":"short name","category":"one of: ' + expIds + '","amount":estimatedCAD,"reason":"why it is likely deductible or creditable","evidenceNeeded":"what document/receipt to find","confidence":"high|medium|low"}]}',
		'Only suggest realistic, CRA-compliant items for this filing type. Include at most 8 suggestions.'
	];
	if (withAnswers) p.push('The taxpayer answered these interview questions (use the answers to personalize suggestions):');
	return p.join('\n');
}

/* ══ Payroll & remittances ══ */
function computePayrollTotals() {
	var gross = 0, taxWithheld = 0, cppEmployee = 0, cppEmployer = 0, eiEmployee = 0, eiEmployer = 0;
	(DB.payroll || []).forEach(function (p) {
		gross += num(p.gross);
		taxWithheld += num(p.taxWithheld);
		cppEmployee += num(p.cppEmployee);
		cppEmployer += num(p.cppEmployer);
		eiEmployee += num(p.eiEmployee);
		eiEmployer += num(p.eiEmployer);
	});
	return {
		records: (DB.payroll || []).length, gross: gross, taxWithheld: taxWithheld,
		cppEmployee: cppEmployee, cppEmployer: cppEmployer,
		eiEmployee: eiEmployee, eiEmployer: eiEmployer,
		totalRemittance: taxWithheld + cppEmployee + cppEmployer + eiEmployee + eiEmployer
	};
}
function estimatePayrollFromInputs() {
	var gross = num(el('pay-gross') ? el('pay-gross').value : 0);
	if (gross <= 0) { notify('Enter gross wages first.', 'warning'); return; }
	var yearInfo = taxConfigFor(DB.profile.taxYear);
	var est = payrollEstimatesFor(gross, yearInfo.config, currentProvince());
	if (el('pay-cppEmp')) el('pay-cppEmp').value = est.cppEmployee;
	if (el('pay-cppEr')) el('pay-cppEr').value = est.cppEmployer;
	if (el('pay-eiEmp')) el('pay-eiEmp').value = est.eiEmployee;
	if (el('pay-eiEr')) el('pay-eiEr').value = est.eiEmployer;
	notify('Estimated CPP/QPP and EI for ' + provinceNameOf(currentProvince()) + ' (' + yearInfo.year + ').', 'info');
}
function addPayrollRecord() {
	if (isReadOnly) return;
	var employee = el('pay-employee') ? el('pay-employee').value.trim() : '';
	var gross = num(el('pay-gross') ? el('pay-gross').value : 0);
	if (!employee) { notify('Enter the employee name.', 'warning'); return; }
	if (gross <= 0) { notify('Enter gross wages greater than zero.', 'warning'); return; }
	var yearInfo = taxConfigFor(DB.profile.taxYear);
	var est = payrollEstimatesFor(gross, yearInfo.config, currentProvince());
	function fieldValue(id, fallback) {
		var node = el(id);
		if (!node || String(node.value).trim() === '') return fallback;
		return num(node.value);
	}
	DB.payroll.push({
		id: genId(), employee: employee.slice(0, 80), gross: round2(gross),
		taxWithheld: round2(num(el('pay-tax') ? el('pay-tax').value : 0)),
		cppEmployee: round2(fieldValue('pay-cppEmp', est.cppEmployee)),
		cppEmployer: round2(fieldValue('pay-cppEr', est.cppEmployer)),
		eiEmployee: round2(fieldValue('pay-eiEmp', est.eiEmployee)),
		eiEmployer: round2(fieldValue('pay-eiEr', est.eiEmployer))
	});
	['pay-employee', 'pay-gross', 'pay-tax', 'pay-cppEmp', 'pay-cppEr', 'pay-eiEmp', 'pay-eiEr'].forEach(function (id) {
		var node = el(id); if (node) node.value = '';
	});
	pushActivity('payroll', '👥 Added payroll record for ' + employee.slice(0, 80));
	persist(); refreshAll();
	notify('Payroll record added.', 'success');
}
function removePayrollRecord(id) {
	if (isReadOnly) return;
	var rec = DB.payroll.find(function (p) { return p.id === id; });
	if (!rec) return;
	modalConfirm('Remove payroll record?', '"' + rec.employee + '" (' + money(rec.gross) + ' gross) will be removed.', function () {
		DB.payroll = DB.payroll.filter(function (p) { return p.id !== id; });
		persist(); refreshAll();
	});
}
function renderPayroll() {
	var stats = el('payroll-stats');
	if (stats) {
		var t = computePayrollTotals();
		var yearInfo = taxConfigFor(DB.profile.taxYear);
		var planLabel = currentProvince() === 'QC' ? 'QPP' : 'CPP';
		stats.innerHTML =
			statCard('Employees', t.records, 'payroll records', '') +
			statCard('Gross wages', money(t.gross), 'expense in the ledger', 'exp') +
			statCard('Tax withheld', money(t.taxWithheld), 'remit to CRA', '') +
			statCard(planLabel + ' (employee + employer)', money(t.cppEmployee + t.cppEmployer), 'employee + employer portions', '') +
			statCard('EI (employee + employer)', money(t.eiEmployee + t.eiEmployer), 'employee + 1.4× employer', '') +
			statCard('Total remittance', money(t.totalRemittance), 'withheld + employer portions', 'net');
	}
	var tbody = el('payroll-tbody');
	if (tbody) {
		tbody.innerHTML = DB.payroll.length ? DB.payroll.map(function (p) {
			var total = num(p.taxWithheld) + num(p.cppEmployee) + num(p.cppEmployer) + num(p.eiEmployee) + num(p.eiEmployer);
			return '<tr>' +
				'<td><strong>' + esc(p.employee) + '</strong></td>' +
				'<td class="num">' + money(p.gross) + '</td>' +
				'<td class="num">' + money(p.taxWithheld) + '</td>' +
				'<td class="num">' + money(p.cppEmployee) + '</td>' +
				'<td class="num">' + money(p.cppEmployer) + '</td>' +
				'<td class="num">' + money(p.eiEmployee) + '</td>' +
				'<td class="num">' + money(p.eiEmployer) + '</td>' +
				'<td class="num"><strong>' + money(total) + '</strong></td>' +
				'<td><button class="icon-btn danger" title="Remove payroll record" onclick="removePayrollRecord(\'' + p.id + '\')">✕</button></td>' +
				'</tr>';
		}).join('') : '<tr class="empty-row"><td colspan="9">No payroll records yet. Add annual totals per employee to build the T4 and remittance summary.</td></tr>';
	}
}

/* ══ Capital cost allowance (CCA) — first-year estimate ══ */
function firstYearCcaAmount(classItem, cost) {
	if (!classItem) return 0;
	var rawCost = Math.max(0, num(cost));
	var amount = rawCost * classItem.rate * (classItem.halfYear ? 0.5 : 1);
	return Math.round(amount * 100) / 100;
}
function renderCcaList() {
	var box = el('cca-list');
	if (!box) return;
	if (!DB.assets || !DB.assets.length) {
		box.innerHTML = '<div class="muted" style="font-size:13px">No capital assets added yet. Add equipment, tools, computers or a vehicle to estimate the first-year CCA deduction.</div>';
		return;
	}
	box.innerHTML = DB.assets.map(function (asset) {
		var classItem = ccaClassById(asset.classId);
		return '<div class="cca-item">' +
			'<div class="cca-item-main"><span class="cca-item-name">' + esc(asset.description) + '</span>' +
			'<span class="cca-item-meta">' + esc(classItem ? classItem.label : asset.classId) + ' · cost ' + money(asset.cost) + (asset.date ? ' · ' + fmtDate(asset.date) : '') + '</span></div>' +
			'<div class="cca-item-amount">' + money(asset.ccaAmount) + '</div>' +
			'<button class="icon-btn danger" title="Remove CCA estimate" onclick="removeCcaAsset(\'' + asset.id + '\')">✕</button>' +
			'</div>';
	}).join('');
}
function addCcaAsset() {
	if (isReadOnly) return;
	var classItem = ccaClassById(el('cca-class') ? el('cca-class').value : '');
	var description = el('cca-desc') ? el('cca-desc').value.trim() : '';
	var cost = num(el('cca-cost') ? el('cca-cost').value : 0);
	var purchaseDate = el('cca-date') ? el('cca-date').value : '';
	if (!classItem) { notify('Choose a CCA class.', 'warning'); return; }
	if (!description) { notify('Describe the asset first.', 'warning'); return; }
	if (cost <= 0) { notify('Enter the asset cost.', 'warning'); return; }
	var ccaAmount = firstYearCcaAmount(classItem, cost);
	if (ccaAmount <= 0) { notify('The CCA amount is zero — check the cost.', 'warning'); return; }
	var assetId = genId();
	var transactionId = genId();
	DB.assets.push({
		id: assetId, classId: classItem.id, description: description.slice(0, 120),
		cost: cost, date: purchaseDate || (DB.profile.taxYear + '-12-31'),
		ccaAmount: ccaAmount, txId: transactionId, createdAt: nowIso()
	});
	DB.transactions.push({
		id: transactionId, date: purchaseDate || (DB.profile.taxYear + '-12-31'),
		description: 'CCA — ' + description.slice(0, 120), amount: ccaAmount, type: 'expense',
		category: 'equipment', allocation: currentMode() === 'nonprofit' ? 'program' : '',
		entity: defaultEntity(), gstIncluded: false,
		gstAmount: null, pstAmount: null, source: 'cca', confidence: 'medium',
		estimated: true, verified: false,
		notes: classItem.label + ' @ ' + Math.round(classItem.rate * 100) + '%' + (classItem.halfYear ? ' · half-year rule' : '') + ' · cost ' + money(cost)
	});
	if (el('cca-desc')) el('cca-desc').value = '';
	if (el('cca-cost')) el('cca-cost').value = '';
	if (el('cca-date')) el('cca-date').value = '';
	pushActivity('expense', '🏗️ Added CCA estimate: ' + description + ' (' + money(ccaAmount) + ')');
	persist(); refreshAll();
	notify('CCA deduction added: ' + money(ccaAmount), 'success');
}
function removeCcaAsset(id) {
	if (isReadOnly) return;
	var asset = DB.assets.find(function (a) { return a.id === id; });
	if (!asset) return;
	modalConfirm('Remove CCA estimate?', '"' + asset.description + '" and its ' + money(asset.ccaAmount) + ' ledger entry will be removed.', function () {
		DB.assets = DB.assets.filter(function (a) { return a.id !== id; });
		if (asset.txId) DB.transactions = DB.transactions.filter(function (t) { return t.id !== asset.txId; });
		pushActivity('expense', '🗑 Removed CCA estimate: ' + asset.description);
		persist(); refreshAll();
	});
}

/* ══ Tax Saver (RRSP / FHSA / TFSA / donations / medical simulator) ══ */
function saverBase() {
	var totals = ledgerTotals();
	var yearInfo = taxConfigFor(DB.profile.taxYear);
	var provCode = currentProvince();
	var provCfg = provinceConfigFor(yearInfo, provCode);
	var cfg = yearInfo.config;
	var mode = currentMode();
	var empFromTx = txCategorySum('income', ['employmentIncome']);
	var otherFromTx = txCategorySum('income', ['otherIncome']);
	var interestFromTx = txCategorySum('income', ['interestIncome']);
	var empIncome = Math.max(num(DB.profile.employmentIncome), empFromTx);
	var otherInc = Math.max(num(DB.profile.otherIncome), otherFromTx + interestFromTx);
	var businessNet = mode === 'soleProp' ? Math.max(0, totals.bizNet) : 0;
	var personalDeductions = txCategorySum('expense', ['rrspContribution', 'fhsaContribution', 'childCare', 'employmentExpenses', 'unionDues', 'otherDeduction']);
	var personalTaxable = Math.max(0, businessNet + empIncome + otherInc - personalDeductions);
	var taxBreakdown = personalTaxBreakdown(personalTaxable, yearInfo.year, empIncome, provCode);
	var cpp = mode === 'soleProp' ? selfEmployedCpp(businessNet, cfg, provCode) : 0;
	return {
		bizNet: totals.bizNet, empIncome: empIncome, otherInc: otherInc, personalDeductions: personalDeductions,
		personalTaxable: personalTaxable, personalTax: taxBreakdown.total,
		federalTax: taxBreakdown.federal, provincialTax: taxBreakdown.provincial,
		provinceCode: provCode, provinceName: provCfg.name, provinceCfg: provCfg,
		cpp: cpp, totalTax: taxBreakdown.total + cpp,
		config: cfg, taxYearUsed: yearInfo.year, exactYear: yearInfo.exact,
		employmentIncome: empIncome, planLabel: provCode === 'QC' ? 'QPP' : 'CPP'
	};
}
function computeSaver() {
	var base = saverBase();
	var cfg = base.config;
	var s = DB.saver || {};
	var rrsp = Math.min(Math.max(0, num(s.rrsp)), cfg.rrspLimit);
	var fhsa = Math.min(Math.max(0, num(s.fhsa)), cfg.fhsaAnnual);
	var tfsa = Math.max(0, num(s.tfsa));
	var donations = Math.max(0, num(s.donations));
	var medical = Math.max(0, num(s.medical));
	var newTaxable = Math.max(0, base.personalTaxable - rrsp - fhsa);
	var newTax = personalTaxOn(newTaxable, base.taxYearUsed, base.employmentIncome, base.provinceCode);
	var donCredit = donationCredit(donations, newTaxable, cfg, base.provinceCfg);
	var medCredit = medicalCredit(medical, newTaxable, cfg, base.provinceCfg);
	var creditsTotal = Math.min(newTax, donCredit + medCredit);
	var finalTax = newTax - creditsTotal;
	var personalSavings = base.personalTax - finalTax;
	var invested = rrsp + fhsa + tfsa + donations + medical;
	return {
		base: base, config: cfg, taxYearUsed: base.taxYearUsed, exactYear: base.exactYear,
		provinceCode: base.provinceCode, provinceName: base.provinceName, planLabel: base.planLabel,
		rrsp: rrsp, fhsa: fhsa, tfsa: tfsa, donations: donations, medical: medical,
		newTaxable: newTaxable, newTax: newTax, creditsTotal: creditsTotal, finalTax: finalTax,
		personalSavings: personalSavings, invested: invested,
		totalTaxBefore: base.totalTax, totalTaxAfter: base.cpp + finalTax,
		netSaving: personalSavings
	};
}
function saverInputRow(key, icon, name, hint, maxNote, placeholder) {
	var s = DB.saver || {};
	return '<div class="saver-input-row">' +
		'<span class="si-icon">' + icon + '</span>' +
		'<div class="si-info"><div class="si-name">' + name + '</div><div class="si-hint">' + hint + '</div></div>' +
		'<input type="number" min="0" step="50" class="form-input" id="saver-' + key + '" value="' + (s[key] ? s[key] : '') + '"' + (maxNote ? ' max="' + maxNote + '"' : '') + ' placeholder="' + (placeholder || '0') + '">' +
		'</div>';
}
function ensureSaverInputs() {
	var box = el('saver-inputs');
	if (!box) return;
	var yearInfo = taxConfigFor(DB.profile.taxYear);
	var cfg = yearInfo.config;
	var provCode = currentProvince();
	var provCfg = provinceConfigFor(yearInfo, provCode);
	var yearKey = String(DB.profile.taxYear) + '|' + provCode;
	var currentKey = typeof box.getAttribute === 'function' ? box.getAttribute('data-tax-year') : '';
	if (box.childElementCount && currentKey === yearKey) return;
	if (typeof box.setAttribute === 'function') box.setAttribute('data-tax-year', yearKey);
	var lowPct = pctText(0.15 + provCfg.brackets[0].rate);
	var provTop = provCfg.brackets[provCfg.brackets.length - 1].rate;
	var highPct = pctText(0.29 + provTop);
	box.innerHTML =
		saverInputRow('rrsp', '🏦', 'RRSP contribution', 'Deducted from taxable income. Room: 18% of earned income, max ' + money(cfg.rrspLimit) + ' for ' + yearInfo.year + '.', cfg.rrspLimit) +
		saverInputRow('fhsa', '🏡', 'FHSA contribution (first home)', 'Fully deductible, up to ' + money(cfg.fhsaAnnual) + '/year — for first-time home buyers.', cfg.fhsaAnnual) +
		saverInputRow('tfsa', '🌱', 'TFSA contribution', 'Does NOT reduce this year\'s tax — annual limit ' + money(cfg.tfsaLimit) + '; growth and withdrawals are tax-free.', '') +
		saverInputRow('donations', '🎗️', 'Charitable donations', 'Non-refundable credit: ~' + lowPct + ' on the first $200, higher rate above that (' + provCfg.name + ' + federal).', '') +
		saverInputRow('medical', '🏥', 'Medical expenses', 'Credit ~' + lowPct + ' on eligible costs above ' + money(cfg.medicalThresholdFederal) + ' or 3% of net income.', '');
	bindSaverInputs();
}
function bindSaverInputs() {
	var avail = el('saver-available');
	if (avail) avail.oninput = function () { DB.saver.available = num(this.value); persist(); };
	['rrsp', 'fhsa', 'tfsa', 'donations', 'medical'].forEach(function (key) {
		var n = el('saver-' + key);
		if (n) n.oninput = function () { DB.saver[key] = num(this.value); persist(); renderSaverDynamic(); };
	});
}
function saverTilesHtml(r) {
	return '<div class="saver-tile"><div class="st-label">Taxable income (personal)</div><div class="st-value">' + money(r.base.personalTaxable) + '</div></div>' +
		'<div class="saver-tile tax"><div class="st-label">Income tax today</div><div class="st-value">' + money(r.base.personalTax) + '</div></div>' +
		'<div class="saver-tile"><div class="st-label">' + r.planLabel + ' (self-employed)</div><div class="st-value">' + money(r.base.cpp) + '</div></div>' +
		'<div class="saver-tile tax"><div class="st-label">Total tax today</div><div class="st-value">' + money(r.base.totalTax) + '</div></div>';
}
function saverResultsHtml(r) {
	function row(label, before, after, cls) {
		return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label + '</td><td class="num">' + before + '</td><td class="num">' + after + '</td></tr>';
	}
	var perDollar = r.invested > 0 ? (r.personalSavings / r.invested) : 0;
	var html = '<div class="table-wrap"><table class="data-table saver-results-table">' +
		'<thead><tr><th></th><th class="num">Today</th><th class="num">With your plan</th></tr></thead>' +
		'<tbody>' +
		row('Taxable income', money(r.base.personalTaxable), money(r.newTaxable)) +
		row('Personal income tax', money(r.base.personalTax), money(r.finalTax)) +
		row('Tax credits used (donations + medical)', money(0), '−' + money(r.creditsTotal)) +
		row(r.planLabel + ' (unchanged)', money(r.base.cpp), money(r.base.cpp)) +
		row('<strong>Total tax</strong>', '<strong>' + money(r.totalTaxBefore) + '</strong>', '<strong>' + money(r.totalTaxAfter) + '</strong>', 'saver-highlight') +
		'</tbody></table></div>';
	html += '<div class="saver-result-line">💚 <strong>You save ' + money(r.personalSavings) + ' in tax</strong> by setting aside ' + money(r.invested) + (r.invested > 0 ? ' (≈ ' + (perDollar * 100).toFixed(0) + '¢ back per $1 set aside)' : '') + '.</div>';
	html += '<div class="saver-result-line muted">Planning estimates using ' + r.taxYearUsed + ' federal + ' + esc(r.provinceName) + ' rates' + (r.exactYear ? '' : ' (nearest supported year ' + r.taxYearUsed + ')') + '. TFSA gives no deduction this year but grows tax-free. Confirm limits and rules with an accountant.</div>';
	return html;
}
function renderSaverDynamic() {
	var r = computeSaver();
	var base = el('saver-base');
	if (base) base.innerHTML = saverTilesHtml(r);
	var res = el('saver-results');
	if (res) res.innerHTML = saverResultsHtml(r);
}
function renderSaver() {
	if (!ENTITY_TYPES[currentMode()].hasSaver) return;
	ensureSaverInputs();
	var avail = el('saver-available');
	if (avail && document.activeElement !== avail) avail.value = DB.saver.available ? DB.saver.available : '';
	var s = DB.saver || {};
	['rrsp', 'fhsa', 'tfsa', 'donations', 'medical'].forEach(function (key) {
		var n = el('saver-' + key);
		if (n && document.activeElement !== n) n.value = s[key] ? s[key] : '';
	});
	renderSaverDynamic();
	var ai = el('saver-ai-results');
	if (ai) {
		if (DB.saver.aiSuggestions) ai.innerHTML = '<div class="ai-plan-text">' + esc(DB.saver.aiSuggestions) + '</div>';
		else if (!ai.childElementCount) ai.innerHTML = '<div class="muted">Click "🤖 Ask AI for a savings plan" to get a personalized plan using RRSP, FHSA, TFSA, donations and medical expenses.</div>';
	}
}
function resetSaver() {
	if (isReadOnly) return;
	DB.saver = { available: 0, rrsp: 0, fhsa: 0, tfsa: 0, donations: 0, medical: 0, aiSuggestions: '' };
	var box = el('saver-inputs');
	if (box) box.innerHTML = '';
	persist();
	renderSaver();
	notify('Savings plan reset.', 'info');
}
function askSaverAI() {
	if (typeof tool.requestAI !== 'function') { notify('AI is not enabled for this tool.', 'warning'); return; }
	setStatus('saver-status', '🤖 Building your savings plan…');
	var r = computeSaver();
	var prompt = 'You are a Canadian personal tax planning assistant (federal + ' + r.provinceName + ' rates, tax year ' + r.taxYearUsed + '). ' +
		'SAVER CONTEXT JSON: ' + JSON.stringify({
			entityType: DB.profile.entityType,
			province: r.provinceName,
			taxableIncome: Math.round(r.base.personalTaxable),
			personalTax: Math.round(r.base.personalTax),
			cpp: Math.round(r.base.cpp),
			availableCash: num(DB.saver.available),
			netProfit: Math.round(r.base.bizNet),
			rrspLimitUsed: r.config.rrspLimit,
			fhsaLimitUsed: r.config.fhsaAnnual
		}) + '\n' +
		'Suggest a practical plan to reduce tax using RRSP, FHSA, TFSA, charitable donations and medical expenses. ' +
		'For each suggestion give: what to do, how much to put in, and roughly how much tax it saves. ' +
		'Keep it under 250 words, as a short bulleted plan. Remind the user to confirm limits with an accountant.';
	tool.requestAI(prompt, buildTaxContext(), function (err, resp) {
		setStatus('saver-status', '');
		if (resp) {
			DB.saver.aiSuggestions = resp;
			persist();
			renderSaver();
			notify('Your AI savings plan is ready.', 'success');
		} else {
			notify('AI error: ' + (err || 'no response'), 'warning');
		}
	});
}

/* ══ Expense / credit finder logic ══ */
function startInterview() {
	if (!finderEnabled()) { notify('AI is not enabled for this tool.', 'warning'); return; }
	setStatus('finder-status', '🤖 Building interview questions…');
	tool.requestAI(buildQuestionsPrompt(), buildTaxContext(), function (err, resp) {
		setStatus('finder-status', '');
		var json = parseJsonAI(resp);
		if (json && json.questions && json.questions.length) {
			DB.questions = json.questions.map(function (q, i) {
				return { id: q.id || ('q' + (i + 1)), q: q.question || '', hint: q.hint || '', a: '' };
			});
			pushActivity('ai', '💡 AI interview started (' + DB.questions.length + ' questions)');
			persist(); refreshAll();
			notify('The AI wants to ask ' + DB.questions.length + ' questions.', 'info');
		} else {
			notify('AI returned no questions — try Quick Scan.', 'warning');
			refreshAll();
		}
	});
}
function submitAnswers() {
	var answered = DB.questions.filter(function (q) { return String(q.a || '').trim(); });
	if (!answered.length) { notify('Answer at least one question first.', 'warning'); return; }
	setStatus('finder-status', '🤖 Analyzing your answers…');
	var ctx = buildTaxContext() + '\n\nINTERVIEW ANSWERS:\n' + JSON.stringify(DB.questions, null, 1);
	tool.requestAI(buildSuggestionsPrompt(true), ctx, function (err, resp) {
		setStatus('finder-status', '');
		var json = parseJsonAI(resp);
		if (json && json.suggestions && json.suggestions.length) {
			json.suggestions.forEach(function (s) { pushSuggestion(s); });
			pushActivity('ai', '💡 AI suggested ' + json.suggestions.length + ' possible items');
			persist(); refreshAll();
			notify(json.suggestions.length + ' new suggestion(s) ready.', 'success');
		} else {
			notify('No new suggestions found. Your file looks thorough!', 'info');
			refreshAll();
		}
	});
}
function pushSuggestion(s) {
	DB.suggestions.push({
		id: genId(), name: String(s.name || '').slice(0, 120),
		category: validCat(s.category, 'expense'),
		amount: num(s.amount), reason: String(s.reason || '').slice(0, 300),
		evidenceNeeded: String(s.evidenceNeeded || '').slice(0, 200),
		confidence: s.confidence || 'medium', status: 'pending'
	});
}
function quickScan() {
	if (!finderEnabled()) { notify('AI is not enabled for this tool.', 'warning'); return; }
	setStatus('finder-status', '🤖 Scanning for missed items…');
	tool.requestAI(buildSuggestionsPrompt(false), buildTaxContext(), function (err, resp) {
		setStatus('finder-status', '');
		var json = parseJsonAI(resp);
		if (json && json.suggestions && json.suggestions.length) {
			json.suggestions.forEach(function (s) { pushSuggestion(s); });
			pushActivity('ai', '⚡ Quick scan found ' + json.suggestions.length + ' possible item(s)');
			persist(); refreshAll();
			notify(json.suggestions.length + ' new suggestion(s) ready.', 'success');
		} else {
			notify('No new suggestions found.', 'info');
		}
	});
}
function acceptSuggestion(id) {
	if (isReadOnly) return;
	var s = DB.suggestions.find(function (x) { return x.id === id; });
	if (!s || s.status === 'accepted') return;
	if (s.builtIn) {
		s.status = 'accepted';
		if (s.evidenceNeeded) addChecklistItem({ label: 'Collect evidence for: ' + s.name + ' — ' + s.evidenceNeeded });
		pushActivity('expense', '✅ Reviewed expense opportunity: ' + s.name);
		persist(); refreshAll();
		if (s.flatId) {
			var flatInput = el('flat-amt-' + s.flatId);
			if (flatInput && flatInput.closest) {
				var flatCard = flatInput.closest('.flat-card');
				if (flatCard && flatCard.scrollIntoView) flatCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
			}
			if (flatInput) setTimeout(function () { try { flatInput.focus(); } catch (e) {} }, 60);
			notify('Review the calculator card below and enter your amount.', 'success');
		} else {
			notify('Expense opportunity marked as reviewed.', 'success');
		}
		return;
	}
	s.status = 'accepted';
	if (s.amount > 0) {
		var lastDay = DB.profile.taxYear + '-12-31';
		DB.transactions.push({
			id: genId(), date: lastDay, description: s.name, amount: s.amount, type: 'expense',
			category: s.category, allocation: currentMode() === 'nonprofit' ? defaultAllocationForCategory(s.category) : '',
			entity: defaultEntity(), gstIncluded: false,
			gstAmount: null, pstAmount: null, source: 'ai', confidence: s.confidence,
			estimated: true, verified: false, notes: 'AI-suggested: ' + s.reason
		});
	}
	addChecklistItem({ label: 'Collect evidence for: ' + s.name + (s.evidenceNeeded ? ' — ' + s.evidenceNeeded : '') });
	pushActivity('expense', '✅ Accepted suggestion: ' + s.name);
	persist(); refreshAll();
	notify('Added to ledger: ' + s.name, 'success');
}
function dismissSuggestion(id) {
	if (isReadOnly) return;
	var s = DB.suggestions.find(function (x) { return x.id === id; });
	if (!s) return;
	s.status = 'dismissed';
	persist(); refreshAll();
}
function collectAnswers() {
	qsa('[data-qid]').forEach(function (input) {
		var q = DB.questions.find(function (x) { return x.id === input.getAttribute('data-qid'); });
		if (q) q.a = input.value;
	});
	persist();
}

/* ══ Standard deductions ══ */
function flatDeductionAmount(item, raw) {
	if (item.unit === 'km') {
		var km = Math.max(0, raw);
		var rates = mileageRatesFor(DB.profile.taxYear, currentProvince());
		return km <= 5000 ? km * rates.first : 5000 * rates.first + (km - 5000) * rates.after;
	}
	return raw;
}
function homeOfficeShareAmount(yearlyHomeCosts, businessUsePercent) {
	var costs = Math.max(0, num(yearlyHomeCosts));
	var pct = Math.max(0, Math.min(100, num(businessUsePercent)));
	return Math.round(costs * pct / 100 * 100) / 100;
}
function addFlatDeduction(id) {
	if (isReadOnly) return;
	var item = null;
	FLAT_DEDUCTIONS.forEach(function (f) { if (f.id === id) item = f; });
	if (!item) return;
	var input = el('flat-amt-' + item.id);
	var raw = input ? parseFloat(input.value) : NaN;
	var amount = 0;
	var note = '';
	if (item.unit === 'homeShare') {
		var pctInput = el('flat-pct-' + item.id);
		var businessPct = pctInput ? parseFloat(pctInput.value) : NaN;
		if (isNaN(raw) || raw <= 0) { notify('Enter your yearly home costs first.', 'warning'); return; }
		if (isNaN(businessPct) || businessPct <= 0 || businessPct > 100) { notify('Enter a business-use percentage between 1 and 100.', 'warning'); return; }
		amount = homeOfficeShareAmount(raw, businessPct);
		note = money(raw) + ' yearly home costs (your share) × ' + businessPct + '% business use';
	} else if (item.unit === 'km') {
		if (isNaN(raw) || raw <= 0) { notify('Enter business kilometres first.', 'warning'); return; }
		var rates = mileageRatesFor(DB.profile.taxYear, currentProvince());
		amount = flatDeductionAmount(item, raw);
		note = raw + ' km × CRA kilometre rate (' + Math.round(rates.first * 100) + '¢ first 5,000 / ' + Math.round(rates.after * 100) + '¢ after)';
	} else {
		if (isNaN(raw)) raw = item.defaultAmount || 0;
		amount = flatDeductionAmount(item, raw);
		if (!amount || amount <= 0) { notify('Enter a value first — e.g. km or a yearly amount.', 'warning'); return; }
		note = item.treatment;
	}
	amount = Math.round(amount * 100) / 100;
	DB.transactions.push({
		id: genId(), date: DB.profile.taxYear + '-12-31', description: item.name, amount: amount, type: 'expense',
		category: item.category, allocation: currentMode() === 'nonprofit' ? defaultAllocationForCategory(item.category) : '',
		entity: defaultEntity(), gstIncluded: false, gstAmount: null, pstAmount: null,
		source: 'flat', confidence: 'medium', estimated: true, verified: false, notes: note
	});
	pushActivity('expense', '➕ Added standard deduction: ' + item.name + ' (' + money(amount) + ')');
	persist(); refreshAll();
	notify('Added to ledger: ' + item.name + ' — ' + money(amount), 'success');
}

/* ══ Chat ══ */
function chatUser() { var u = tool.getUser() || {}; return { userId: u.id || 'anon', userName: u.name || 'Anonymous' }; }
function appendChatMsg(msg) {
	var u = chatUser();
	var full = {
		role: msg.role,
		text: String(msg.text || ''),
		time: nowIso(),
		userId: msg.role === 'user' ? u.userId : 'ai',
		userName: msg.role === 'user' ? u.userName : 'AI Assistant'
	};
	if (msg.isError) full.isError = true;
	CHAT.messages.push(full);
	rotateChatIfNeeded();
	DB.chatMessages = CHAT.messages;
	persist();
	renderChatMessages();
	if (msg.role === 'user') {
		ensureChatSession(function () {
			saveCurrentSession();
			autoTitleSession();
		});
	} else {
		saveCurrentSession();
	}
}
function sendChat(text) {
	text = String(text || '').trim();
	if (!text) return;
	if (isReadOnly) { notify('Read-only mode — chat is disabled.', 'warning'); return; }
	if (aiBusy) { notify('AI is still answering…', 'warning'); return; }
	aiBusy = true;
	appendChatMsg({ role: 'user', text: text });
	setChatStatus('🤖 AI is thinking…');
	el('chat-send').disabled = true;
	var prompt = chatSystemText() + '\n\nUser question: ' + text;
	var ctx = buildTaxContext();
	if (typeof tool.requestAIStream === 'function') {
		var bubble = addStreamBubble();
		tool.requestAIStream(prompt, ctx, {
			onToken: function (token) { bubble.textContent += token; el('chat-messages').scrollTop = el('chat-messages').scrollHeight; },
			onComplete: function (fullText) {
				bubble.classList.remove('typing-dots');
				appendChatMsg({ role: 'ai', text: fullText });
				finishChatTurn();
			},
			onError: function (err) {
				if (bubble.parentNode) bubble.parentNode.removeChild(bubble);
				appendChatMsg({ role: 'ai', text: '⚠️ ' + err, isError: true });
				finishChatTurn();
			}
		});
	} else {
		tool.requestAI(prompt, ctx, function (err, resp) {
			if (resp) appendChatMsg({ role: 'ai', text: resp });
			else if (err) appendChatMsg({ role: 'ai', text: '⚠️ ' + err, isError: true });
			else appendChatMsg({ role: 'ai', text: '⚠️ No response from AI service.', isError: true });
			finishChatTurn();
		});
	}
}
function finishChatTurn() {
	aiBusy = false;
	setChatStatus('');
	var b = el('chat-send'); if (b) b.disabled = false;
	pushActivity('chat', '💬 Assistant question answered');
	persist();
}
function addStreamBubble() {
	var box = el('chat-messages');
	var div = document.createElement('div');
	div.className = 'chat-msg ai';
	div.innerHTML = '<div class="chat-bubble typing-dots"></div><div class="chat-meta">AI Assistant</div>';
	box.appendChild(div);
	box.scrollTop = box.scrollHeight;
	return div.querySelector('.chat-bubble');
}
function setChatStatus(t) { var s = el('chat-status'); if (s) s.textContent = t || ''; }
function rotateChatIfNeeded() {
	if (CHAT.messages.length <= 450) return;
	if (_activeSessionId) saveCurrentSession();
	var carry = CHAT.messages.slice(-8);
	_activeSessionId = '';
	DB.activeSessionId = '';
	CHAT.messages = carry;
	notify('Started a fresh chat session (the previous one was getting long).', 'info');
}
function msgHtml(m) {
	var cls = m.role === 'user' ? 'user' : 'ai';
	var body = esc(m.text);
	if (m.isError) body = '<span style="color:var(--red)">' + body + '</span>';
	return '<div class="chat-msg ' + cls + '"><div class="chat-bubble">' + body + '</div>' +
		'<div class="chat-meta">' + esc(m.userName) + ' · ' + relTime(m.time) + '</div></div>';
}
function chatGreeting() {
	var mode = currentMode();
	var what = mode === 'personal' ? 'personal tax file' : mode === 'soleProp' ? 'sole proprietor file' : mode === 'corporation' ? 'corporate tax file' : 'non-profit file';
	return '👋 Hi! I\'m your tax assistant for this ' + what + '. I can see your documents, ledger and estimates — ask me about missing documents, deductions, GST/HST, payroll or what to do next.<br><br>Tip: upload your statements and invoices first, then ask me <i>"What documents am I still missing?"</i>';
}
function renderChatMessages() {
	var box = el('chat-messages');
	if (!box) return;
	box.innerHTML = CHAT.messages.length
		? CHAT.messages.map(msgHtml).join('')
		: '<div class="chat-msg ai"><div class="chat-bubble">' + chatGreeting() + '</div><div class="chat-meta">AI Assistant</div></div>';
	box.scrollTop = box.scrollHeight;
}
function renderSessionList() {
	var list = el('chat-sessions-list');
	if (!list) return;
	if (_sessionsError) {
		list.innerHTML = '<div class="muted" style="padding:10px;font-size:12px">Chat history is stored locally (CRUD not configured).</div>';
		return;
	}
	list.innerHTML = _sessions.length
		? _sessions.map(function (s) {
			var dcb = ((s.productData || {}).data_categoriesBased || {});
			var n = (dcb.messages || []).length;
			return '<div class="chat-session' + (s.id === _activeSessionId ? ' active' : '') + '" onclick="chatSessionClick(\'' + s.id + '\')">' +
				'<span>' + esc(s.name || 'New Chat') + '</span>' +
				'<span class="muted" style="font-size:11px">' + n + '</span>' +
				'<button class="icon-btn danger cs-del" onclick="event.stopPropagation();deleteChatSession(\'' + s.id + '\')" title="Delete chat">✕</button>' +
				'</div>';
		}).join('')
		: '<div class="muted" style="padding:10px;font-size:12px">No chats yet — start one below.</div>';
}
function newChat() {
	if (_activeSessionId) saveCurrentSession();
	_activeSessionId = '';
	DB.activeSessionId = '';
	CHAT.messages = [];
	DB.chatMessages = [];
	persist();
	renderSessionList();
	renderChatMessages();
	setChatStatus('New chat started.');
}

/* ══ Transaction modal ══ */
function categoryOptionsHtml(type, currentId) {
	var mode = currentMode();
	var list = categoriesFor(type, mode).slice();
	var current = categoryById(currentId);
	if (current && !list.some(function (c) { return c.id === current.id; })) list.push(current);
	return list.map(function (c) {
		return '<option value="' + c.id + '"' + (c.id === currentId ? ' selected' : '') + '>' + esc(c.label) + '</option>';
	}).join('');
}
function evidenceKindOptionsForDirection(direction) {
	if (direction === 'income') return [
		{ value: 'invoice-sent', label: 'Sales invoice (income)' },
		{ value: 'donation-receipt', label: 'Donation receipt (income)' },
		{ value: 'receipt', label: 'Receipt (income support)' }
	];
	return [
		{ value: 'invoice-paid', label: 'Vendor bill / invoice paid (expense)' },
		{ value: 'receipt', label: 'Receipt / expense bill' }
	];
}
function txEvidenceSectionHtml(transaction, direction) {
	var isIncomeDirection = direction === 'income';
	var linkedDocs = linkedEvidenceDocsForTransaction(transaction);
	var linkedIds = evidenceDocIdsForTransaction(transaction);
	var transactionSummary = transactionAllocationSummary(transaction);
	var paymentVarianceWarning = transactionPaymentVarianceWarning(transaction);
	var invoicePaymentNote = transactionIsInvoicePayment(transaction) ? '<div class="invoice-match-hint">Sales invoice revenue is counted once. This matched bank payment is recorded as its settlement and is not added to revenue again.</div>' : '';
	var candidateDocs = allEvidenceDocumentsForDirection(direction).filter(function (doc) {
		if (linkedIds.indexOf(doc.id) > -1) return false;
		return documentCanTakeMorePayment(doc);
	});
	var kindOptions = evidenceKindOptionsForDirection(direction).map(function (option) {
		return '<option value="' + esc(option.value) + '">' + esc(option.label) + '</option>';
	}).join('');
	var linkedHtml = linkedDocs.length
		? '<div class="invoice-match-allocation-note">Payment total: <strong>' + money(transactionSummary.total) + '</strong> · Allocated: <strong>' + money(transactionSummary.allocated) + '</strong> · Unapplied: <strong>' + money(transactionSummary.available) + '</strong></div>' +
			'<div class="modal-evidence-linked">' + linkedDocs.map(function (doc) {
				var link = evidenceLinkBetween(transaction.id, doc.id);
				var docSummary = evidenceDocumentAllocationSummary(doc);
				var appliedAmount = link ? num(link.amountApplied) : 0;
				var docVarianceWarning = evidenceDocumentVarianceWarning(doc);
				var balanceText = docSummary.amountKnown ? ' · ' + money(appliedAmount) + ' applied · ' + (docSummary.open > 0.02 ? money(docSummary.open) + ' open' : 'fully paid') : '';
				return '<div class="modal-evidence-linked-item"><span>📄 ' + esc(doc.name) + (docSummary.amountKnown ? ' <span class="muted">· ' + money(docSummary.total) + ' total' + balanceText + '</span>' : '') + (docVarianceWarning ? ' <span class="badge warn">⚠ ' + esc(docVarianceWarning.badge) + '</span>' : '') + '</span>' +
					'<button type="button" class="icon-btn danger" title="Remove allocation" onclick="unlinkEvidenceFromTxModal(\'' + transaction.id + '\',\'' + doc.id + '\')">✕</button></div>';
			}).join('') + '</div>'
		: '<div class="evidence-empty">' + (isIncomeDirection ? 'No invoice linked yet — this transaction stays flagged Needs invoice until you link one.' : 'No bill or receipt linked yet — this transaction stays flagged Needs bill until you link one.') + '</div>';
	var existingHtml = candidateDocs.length
		? '<div class="modal-evidence-row">' +
			'<select class="form-input" id="tx-ev-existing"><option value="">Choose an open ' + (isIncomeDirection ? 'invoice' : 'bill or receipt') + '…</option>' +
			candidateDocs.map(function (doc) {
				var docSummary = evidenceDocumentAllocationSummary(doc);
				var suffixParts = [];
				if (evidenceDocMetaLabel(doc)) suffixParts.push(evidenceDocMetaLabel(doc));
				if (docSummary.amountKnown && docSummary.hasLinks) suffixParts.push(money(docSummary.open) + ' open');
				return '<option value="' + esc(doc.id) + '">' + esc(doc.name + (suffixParts.length ? ' — ' + suffixParts.join(' · ') : '')) + '</option>';
			}).join('') + '</select>' +
			'<button type="button" class="btn btn-sm" id="tx-ev-link">🔗 Link existing</button>' +
			'</div>'
		: '<div class="evidence-empty" style="margin-top:8px">No open ' + (isIncomeDirection ? 'sales invoices or income documents' : 'bills, paid invoices or receipts') + ' available — upload one below.</div>';
	var splitHtml = transactionSummary.hasLinks || transactionSummary.available > 0.02
		? '<div class="modal-evidence-row"><button type="button" class="btn btn-outline btn-sm" id="tx-ev-split">⚖️ Split / allocations</button><span class="muted" style="font-size:12.5px">Adjust applied amounts, split a bulk payment or add another invoice.</span></div>'
		: '';
	return '<div class="modal-evidence-title">📎 Supporting ' + (isIncomeDirection ? 'invoice' : 'bill / receipt') + '</div>' +
		'<div class="modal-evidence-hint">Link the invoice for income or the bill/receipt for expenses so the row changes from Needs evidence to loaded. Sales invoice totals count once as revenue; matched bank payments are settlements and are not added to revenue again. Differences between a payment and an invoice show a warning. A payment can cover several documents and one document can have several partial payments.</div>' +
		linkedHtml + (paymentVarianceWarning ? '<div class="invoice-match-allocation-note">⚠ ' + esc(paymentVarianceWarning.message) + '</div>' : '') + invoicePaymentNote + splitHtml + existingHtml +
		'<div class="modal-evidence-row">' +
		'<select class="form-input" id="tx-ev-kind">' + kindOptions + '</select>' +
		'<button type="button" class="btn btn-sm btn-primary" id="tx-ev-upload">⬆ Upload &amp; link</button>' +
		'</div>' +
		'<div class="modal-evidence-hint" style="margin:8px 0 0">The upload starts with this transaction\'s date, vendor and amount. Save any type or amount change before uploading.</div>';
}
function bindTxEvidenceSectionControls(transaction) {
	if (!transaction) return;
	var splitButton = el('tx-ev-split');
	if (splitButton) splitButton.onclick = function () {
		openAllocationModal('transaction', transaction.id);
	};
	var linkButton = el('tx-ev-link');
	if (linkButton) linkButton.onclick = function () {
		if (isReadOnly) return;
		var select = el('tx-ev-existing');
		var docId = select ? select.value : '';
		if (!docId) { notify('Choose a document to link first.', 'warning'); return; }
		var linkResult = linkEvidenceDocToTransaction(transaction.id, docId, { silent: true });
		if (linkResult) {
			var accepted = false;
			if (transactionReviewStatus(transaction) === 'pending') accepted = applyTransactionReviewStatus(transaction, 'accepted');
			pushActivity('evidence', '📎 Linked ' + (DB.docs.find(function (item) { return item.id === docId; }) || {}).name + ' to ' + transaction.description + (linkResult.amountApplied > 0 ? ' (' + money(linkResult.amountApplied) + ' applied)' : ''));
			persist(); refreshAll(); refreshTxModalEvidence(transaction.id);
			notify('Supporting document linked' + (linkResult.amountApplied > 0 ? ' · ' + money(linkResult.amountApplied) + ' applied' : '') + (accepted ? ' · transaction accepted' : '') + '.', 'success');
		}
	};
	var uploadButton = el('tx-ev-upload');
	if (uploadButton) uploadButton.onclick = function () {
		if (isReadOnly) return;
		var kindSelect = el('tx-ev-kind');
		var docKind = kindSelect ? kindSelect.value : (transaction.type === 'income' ? 'invoice-sent' : 'invoice-paid');
		var uploadMeta = {
			date: el('tx-f-date') ? el('tx-f-date').value : transaction.date,
			vendor: el('tx-f-desc') ? el('tx-f-desc').value.trim() : transaction.description,
			amount: el('tx-f-amount') ? num(el('tx-f-amount').value) : num(transaction.amount),
			reference: ''
		};
		tool.requestUpload('.pdf,.docx,.csv,.txt,.jpg,.jpeg,.png,.heic', function (err, file) {
			if (err) { notify('Upload failed: ' + err, 'error'); return; }
			saveUploadedDocument(docKind, uploadMeta, file, { linkToTransactionId: transaction.id });
			refreshTxModalEvidence(transaction.id);
		});
	};
}
function refreshTxModalEvidence(transactionId) {
	var section = el('tx-evidence-section');
	if (!section) return;
	var transaction = DB.transactions.find(function (item) { return item.id === transactionId; });
	if (!transaction) return;
	var direction = el('tx-f-type') ? el('tx-f-type').value : transaction.type;
	section.innerHTML = txEvidenceSectionHtml(transaction, direction);
	bindTxEvidenceSectionControls(transaction);
}
function unlinkEvidenceFromTxModal(transactionId, docId) {
	if (isReadOnly) return;
	if (!unlinkEvidenceDocFromTransaction(transactionId, docId)) return;
	pushActivity('evidence', '📎 Unlinked supporting document');
	persist(); refreshAll(); refreshTxModalEvidence(transactionId);
	notify('Supporting document unlinked.', 'info');
}
function invoiceMatchCandidateHtml(doc, candidate, aiSuggestion) {
	var transaction = candidate.transaction;
	var status = transactionReviewStatus(transaction);
	var isStrong = candidate.score >= 25;
	var statusBadge = status === 'pending'
		? '<span class="badge warn">⏳ Pending review</span>'
		: (status === 'accepted' ? '<span class="badge ok">✓ Accepted</span>' : '<span class="badge other">🚫 Rejected</span>');
	var actionLabel = status === 'pending' ? '✓ Match &amp; accept' : '🔗 Link document';
	var matchReason = evidenceMatchReasonText(doc, transaction);
	var scoreText = isStrong ? 'Match score ' + candidate.score : 'Amount or date differs - manual pick';
	if (matchReason) scoreText += ' · ' + matchReason;
	var transactionSummary = transactionAllocationSummary(transaction);
	var allocationHtml = transactionSummary.hasLinks && transactionSummary.amountKnown
		? '<div class="match-candidate-allocation">Payment ' + money(transactionSummary.total) + ' · allocated ' + money(transactionSummary.allocated) + ' · <strong>' + money(transactionSummary.available) + ' available</strong></div>'
		: '';
	var relationHtml = paymentAmountRelationHtml(doc, transaction, 'evidence');
	var amountDisplay = (transaction.type === 'income' ? '+' : '−') + money(transaction.amount);
	return '<div class="invoice-match-row' + (isStrong ? '' : ' is-manual') + (aiSuggestion ? ' is-ai' : '') + '">' +
		'<div class="invoice-match-main">' +
			'<div class="match-candidate-amounts"><span class="match-candidate-amount">' + esc(amountDisplay) + '</span><span class="match-candidate-date">' + esc(fmtDate(transaction.date)) + '</span></div>' +
			'<div class="match-candidate-desc">' + esc(transaction.description) + '</div>' +
			allocationHtml +
			relationHtml +
			'<div class="match-candidate-meta">' + esc(scoreText) + '</div>' +
			invoiceMatchAiReasonHtml(aiSuggestion) +
		'</div>' +
		'<div class="invoice-match-status">' + statusBadge + '</div>' +
		'<div class="invoice-match-actions"><button type="button" class="btn btn-primary btn-sm" onclick="matchInvoiceFromModal(\'' + doc.id + '\',\'' + transaction.id + '\')">' + actionLabel + '</button></div>' +
	'</div>';
}
function transactionMatchCandidateHtml(transaction, candidate, aiSuggestion) {
	var doc = candidate.doc;
	var isStrong = candidate.score >= 25;
	var kindInfo = docKindInfo(doc.kind);
	var evidence = doc.evidence || {};
	var meta = doc.meta || {};
	var vendorName = String(evidence.vendor || evidence.description || meta.vendor || '').trim();
	var invoiceNumber = evidence.invoiceNumber ? String(evidence.invoiceNumber) : '';
	var docDate = evidenceDocDate(doc);
	var docAmount = evidenceDocAmount(doc);
	var matchReason = evidenceMatchReasonText(doc, transaction);
	var scoreText = isStrong ? 'Match score ' + candidate.score : 'Amount or date differs - manual pick';
	if (matchReason) scoreText += ' · ' + matchReason;
	var documentSummary = evidenceDocumentAllocationSummary(doc);
	var allocationHtml = documentSummary.hasLinks
		? '<div class="match-candidate-allocation">' + (documentSummary.amountKnown ? evidenceDocumentAmountNoun(doc).charAt(0).toUpperCase() + evidenceDocumentAmountNoun(doc).slice(1) + ' ' + money(documentSummary.total) + ' · paid ' + money(documentSummary.paid) + ' · <strong>' + money(documentSummary.open) + ' open</strong>' : 'Paid ' + money(documentSummary.paid)) + '</div>'
		: '';
	var relationHtml = paymentAmountRelationHtml(doc, transaction, 'transaction');
	var actionLabel = transactionReviewStatus(transaction) === 'pending' ? '✓ Match &amp; accept' : '🔗 Link document';
	var amountHtml = docAmount > 0 ? money(docAmount) : 'No amount';
	return '<div class="invoice-match-row' + (isStrong ? '' : ' is-manual') + (aiSuggestion ? ' is-ai' : '') + '">' +
		'<div class="invoice-match-main">' +
			'<div class="match-candidate-amounts"><span class="match-candidate-amount' + (docAmount > 0 ? '' : ' is-missing') + '">' + esc(amountHtml) + '</span><span class="match-candidate-date">' + (docDate ? esc(fmtDate(docDate)) : '—') + '</span></div>' +
			'<div class="match-candidate-desc">' + esc(vendorName || 'Supporting document') + '</div>' +
			allocationHtml +
			relationHtml +
			'<div class="match-candidate-file">📄 ' + esc(doc.name) + (invoiceNumber ? ' · #' + esc(invoiceNumber) : '') + '</div>' +
			'<div class="match-candidate-meta">' + esc(scoreText) + '</div>' +
			invoiceMatchAiReasonHtml(aiSuggestion) +
		'</div>' +
		'<div class="invoice-match-status"><span class="badge ' + kindInfo.badgeClass + '">' + esc(kindInfo.label) + '</span></div>' +
		'<div class="invoice-match-actions"><button type="button" class="btn btn-primary btn-sm" onclick="matchTransactionFromModal(\'' + transaction.id + '\',\'' + doc.id + '\')">' + actionLabel + '</button></div>' +
	'</div>';
}
function openInvoiceMatchModal(documentId, options) {
	var doc = DB.docs.find(function (item) { return item.id === documentId; });
	if (!doc || !isEvidenceOnlyDocKind(doc.kind)) return;
	var docSummary = evidenceDocumentAllocationSummary(doc);
	var documentNoun = evidenceDocumentAmountNoun(doc);
	if (!documentCanTakeMorePayment(doc)) {
		notify(docSummary.amountKnown
			? 'This ' + documentNoun + ' is already fully paid. Open Split / allocations to adjust existing payments.'
			: 'This document already has a linked payment. Open Split / allocations to adjust it.', 'info');
		return;
	}
	options = options || {};
	_activeMatchModalContext = { sourceType: 'evidence', sourceId: documentId, token: ++_matchModalToken };
	var candidates = findInvoiceMatchOptionsForDocument(doc, 20);
	var aiSuggestions = options.aiSuggestions || [];
	var aiById = aiSuggestionMap(aiSuggestions);
	var orderedCandidates = orderMatchCandidatesWithAi(candidates, function (candidate) { return candidate.transaction.id; }, aiSuggestions);
	var direction = evidenceDirectionForDoc(doc) || 'expense';
	var isIncome = direction === 'income';
	var kindInfo = docKindInfo(doc.kind);
	var intro = isIncome
		? 'Choose the bank payment for this invoice, or ask AI to compare the candidates. Matching counts the invoice once as revenue and records the bank payment as its settlement - the payment is not added to revenue again. A payment more or less than the invoice shows a warning.'
		: 'Choose the matching bank transaction for this bill or receipt, or ask AI to compare the candidates. Matching links the document and accepts a pending transaction so it counts once in totals.';
	if (docSummary.hasLinks && docSummary.amountKnown) intro += ' This ' + documentNoun + ' has ' + money(docSummary.open) + ' open - matching applies up to the available payment balance.';
	var hasHigherCandidate = orderedCandidates.some(function (candidate) { return isHigherAmountCandidate(doc, candidate.transaction); });
	if (hasHigherCandidate) intro += ' Payments larger than this ' + documentNoun + ' are flagged as possible bulk payments or customer balances.';
	var rowsHtml = orderedCandidates.length
		? '<div class="invoice-match-list">' + orderedCandidates.map(function (candidate) { return invoiceMatchCandidateHtml(doc, candidate, aiById[candidate.transaction.id]); }).join('') + '</div>'
		: '<div class="invoice-match-empty">No ' + (isIncome ? 'income payments' : 'expense transactions') + ' with available balance are available to match yet. Import the bank statement or add a transaction, then try again.</div>';
	var actionsHtml = '<div class="modal-actions">' +
		(docSummary.hasLinks ? '<button type="button" class="btn btn-outline" onclick="closeModal();openAllocationModal(\'document\',\'' + doc.id + '\')">⚖️ Split / allocations</button>' : '') +
		'<button type="button" class="btn" onclick="closeModal()">Close</button></div>';
	var html = '<div class="modal-title">' + kindInfo.icon + ' Match ' + (isIncome ? 'invoice to payment' : 'document to transaction') + '</div>' +
		'<div class="invoice-match-summary">' +
			evidenceDocumentMatchSummaryHtml(doc) +
			'<div class="invoice-match-hint">' + esc(intro) + '</div>' +
		'</div>' +
		matchAiControlsHtml('evidence', doc.id, options, candidates.length > 0) +
		rowsHtml +
		actionsHtml;
	openModal(html, 'modal-wide');
}
function openTransactionMatchModal(transactionId, options) {
	var transaction = DB.transactions.find(function (item) { return item.id === transactionId; });
	if (!transaction) return;
	if (transactionReviewStatus(transaction) === 'ignored') {
		notify('A rejected transaction cannot be matched. Move it to review or accept it first.', 'warning');
		return;
	}
	var transactionSummary = transactionAllocationSummary(transaction);
	if (!transactionCanTakeMoreAllocation(transaction)) {
		notify(transactionSummary.amountKnown
			? 'This payment is fully allocated. Open Split / allocations to adjust existing links first.'
			: 'This transaction already has supporting evidence linked. Open it to unlink the existing document first.', 'info');
		return;
	}
	options = options || {};
	_activeMatchModalContext = { sourceType: 'transaction', sourceId: transactionId, token: ++_matchModalToken };
	var candidates = findEvidenceMatchOptionsForTransaction(transaction, 20);
	var aiSuggestions = options.aiSuggestions || [];
	var aiById = aiSuggestionMap(aiSuggestions);
	var orderedCandidates = orderMatchCandidatesWithAi(candidates, function (candidate) { return candidate.doc.id; }, aiSuggestions);
	var isIncome = transaction.type === 'income';
	var isPending = transactionReviewStatus(transaction) === 'pending';
	var title = '🔍 Match transaction to ' + (isIncome ? 'invoice' : 'bill or receipt');
	var intro = isIncome
		? (isPending
			? 'Choose the matching invoice, or ask AI to compare the candidates. Matching counts the invoice once as revenue and records this bank payment as its settlement, not extra revenue. Pending payments are accepted for review.'
			: 'Choose the matching invoice, or ask AI to compare the candidates. Matching counts the invoice once as revenue and records this bank payment as its settlement, not extra revenue.')
		: (isPending
			? 'Choose the matching document, or ask AI to compare the candidates. Matching links it and accepts this pending transaction so it counts once in totals.'
			: 'Choose the matching document, or ask AI to compare the candidates. Matching links it to this accepted transaction so its income or expense is supported.');
	intro += ' Standard matches use amount, date and name; manual rows and AI can help when details differ.';
	if (isIncome) intro += ' A payment more or less than the invoice shows a warning.';
	if (transactionSummary.hasLinks && transactionSummary.amountKnown) intro += ' This payment has ' + money(transactionSummary.available) + ' available to apply.';
	var hasBulkInvoiceCandidate = orderedCandidates.some(function (candidate) { return isHigherAmountCandidate(candidate.doc, transaction); });
	if (hasBulkInvoiceCandidate) intro += ' Documents smaller than this payment are flagged as possible bulk-payment items.';
	var statusBadgeHtml = isPending ? '<span class="badge warn">⏳ Pending review</span>' : '<span class="badge ok">✓ Accepted</span>';
	var emptyLabel = isIncome ? 'sales invoices or income documents' : 'vendor bills, paid invoices or receipts';
	var rowsHtml = orderedCandidates.length
		? '<div class="invoice-match-list">' + orderedCandidates.map(function (candidate) { return transactionMatchCandidateHtml(transaction, candidate, aiById[candidate.doc.id]); }).join('') + '</div>'
		: '<div class="invoice-match-empty">No open ' + emptyLabel + ' are available to match yet. Upload one in Documents or from this transaction\'s edit modal, then try again.</div>';
	var transactionAmountDisplay = (isIncome ? '+' : '−') + money(transaction.amount);
	var allocationNoteHtml = transactionSummary.hasLinks && transactionSummary.amountKnown
		? '<div class="invoice-match-allocation-note">Allocated: <strong>' + money(transactionSummary.allocated) + '</strong> · Available to apply: <strong>' + money(transactionSummary.available) + '</strong></div>'
		: '';
	var actionsHtml = '<div class="modal-actions">' +
		(transactionSummary.hasLinks ? '<button type="button" class="btn btn-outline" onclick="closeModal();openAllocationModal(\'transaction\',\'' + transaction.id + '\')">⚖️ Split / allocations</button>' : '') +
		'<button type="button" class="btn" onclick="closeModal()">Close</button></div>';
	var html = '<div class="modal-title">' + title + '</div>' +
		'<div class="invoice-match-summary">' +
			'<div class="match-candidate-amounts">' +
				'<span class="match-candidate-amount">' + esc(transactionAmountDisplay) + '</span>' +
				'<span class="match-candidate-date">' + fmtDate(transaction.date) + '</span>' +
				statusBadgeHtml +
				'<span class="badge ' + (isIncome ? 'inc' : 'exp') + '">' + (isIncome ? 'Income' : 'Expense') + '</span>' +
			'</div>' +
			'<div class="match-candidate-desc">' + esc(transaction.description) + '</div>' +
			allocationNoteHtml +
			'<div class="invoice-match-hint">' + esc(intro) + '</div>' +
		'</div>' +
		matchAiControlsHtml('transaction', transaction.id, options, candidates.length > 0) +
		rowsHtml +
		actionsHtml;
	openModal(html, 'modal-wide');
}
function requestAiMatchSuggestions(sourceType, sourceId) {
	if (sourceType !== 'evidence' && sourceType !== 'transaction') return;
	if (!finderEnabled()) { notify('AI is not enabled for this tool.', 'warning'); return; }
	var source = null;
	var candidates = [];
	if (sourceType === 'evidence') {
		source = DB.docs.find(function (item) { return item.id === sourceId; });
		if (!source || !isEvidenceOnlyDocKind(source.kind)) return;
		if (!documentCanTakeMorePayment(source)) { notify('This document has no open balance left to match.', 'info'); return; }
		candidates = findInvoiceMatchOptionsForDocument(source, 100);
	} else {
		source = DB.transactions.find(function (item) { return item.id === sourceId; });
		if (!source) return;
		if (transactionReviewStatus(source) === 'ignored') { notify('A rejected transaction cannot be matched.', 'warning'); return; }
		if (!transactionCanTakeMoreAllocation(source)) { notify('This payment has no available balance left to allocate.', 'info'); return; }
		candidates = findEvidenceMatchOptionsForTransaction(source, 100);
	}
	if (!candidates.length) {
		notify('No unmatched ' + (sourceType === 'evidence' ? 'transactions' : 'documents') + ' are available for AI to compare.', 'info');
		return;
	}
	var candidateIds = candidates.map(function (candidate) { return sourceType === 'evidence' ? candidate.transaction.id : candidate.doc.id; });
	var modalContext = _activeMatchModalContext;
	var prompt = buildAiMatchPrompt(sourceType, source, candidates);
	var button = el('match-ai-btn');
	if (button) button.disabled = true;
	setStatus('match-ai-status', '🤖 Asking AI to compare candidates…');
	tool.requestAI(prompt, '', function (err, response) {
		if (modalContext && _activeMatchModalContext !== modalContext) return;
		var aiOptions = { aiRan: true };
		if (err) {
			aiOptions.aiMessage = 'AI matching failed: ' + err;
			notify('AI matching failed: ' + err, 'error');
		} else {
			var parsed = parseJsonAI(response);
			var suggestions = parsed ? validateAiMatchSuggestions(parsed, candidateIds) : [];
			if (!parsed) {
				aiOptions.aiMessage = 'AI could not read a match suggestion. You can still choose a row manually.';
				notify('AI could not read a match suggestion.', 'warning');
			} else if (suggestions.length) {
				aiOptions.aiSuggestions = suggestions;
				aiOptions.aiMessage = '🤖 AI suggested ' + suggestions.length + ' possible match' + (suggestions.length === 1 ? '' : 'es') + '. Review the AI rows below and choose what to apply - nothing is applied automatically.';
			} else {
				aiOptions.aiMessage = '🤖 AI found no plausible match among the available candidates. You can still choose a row manually.';
			}
		}
		if (sourceType === 'evidence') openInvoiceMatchModal(sourceId, aiOptions);
		else openTransactionMatchModal(sourceId, aiOptions);
	});
}
function matchInvoiceFromModal(documentId, transactionId) {
	var result = matchEvidenceDocumentToTransaction(documentId, transactionId);
	if (result) closeModal();
}
function matchTransactionFromModal(transactionId, documentId) {
	var result = matchEvidenceDocumentToTransaction(documentId, transactionId);
	if (result) closeModal();
}
function linkEvidenceFromCard(docId, transactionId) {
	if (isReadOnly) return;
	matchEvidenceDocumentToTransaction(docId, transactionId);
}
function allocationNumberInputValue(value) {
	return round2(num(value)).toFixed(2);
}
function openAllocationModal(contextType, contextId) {
	if (contextType === 'transaction') renderTransactionAllocationModal(contextId);
	else if (contextType === 'document') renderDocumentAllocationModal(contextId);
}
function renderTransactionAllocationModal(transactionId) {
	var transaction = DB.transactions.find(function (item) { return item.id === transactionId; });
	if (!transaction) return;
	var summary = transactionAllocationSummary(transaction);
	var isIncome = transaction.type === 'income';
	var noun = isIncome ? 'invoice' : 'bill';
	var statusBadge = transactionReviewStatus(transaction) === 'pending' ? '<span class="badge warn">⏳ Pending review</span>' : '<span class="badge ok">✓ Accepted</span>';
	var paymentVarianceWarning = transactionPaymentVarianceWarning(transaction);
	var invoicePaymentNote = transactionIsInvoicePayment(transaction) ? 'This bank payment is recorded as a settlement for invoice revenue and is not counted as additional revenue.' : '';
	var linkedRowsHtml = summary.links.map(function (link) {
		var doc = DB.docs.find(function (item) { return item.id === link.docId; });
		if (!doc) return '';
		var docSummary = evidenceDocumentAllocationSummary(doc);
		var vendorName = String((doc.evidence && (doc.evidence.vendor || doc.evidence.description)) || (doc.meta && doc.meta.vendor) || doc.name).trim();
		var docNoun = evidenceDocumentAmountNoun(doc);
		return '<div class="alloc-row">' +
			'<div class="alloc-main">' +
				'<div class="match-candidate-desc">' + esc(vendorName) + '</div>' +
				'<div class="match-candidate-file">📄 ' + esc(doc.name) + (evidenceDocMetaLabel(doc) ? ' · ' + esc(evidenceDocMetaLabel(doc)) : '') + '</div>' +
				(docSummary.amountKnown
					? '<div class="match-candidate-allocation">' + esc(docNoun.charAt(0).toUpperCase() + docNoun.slice(1)) + ' total ' + money(docSummary.total) + ' · paid ' + money(docSummary.paid) + ' · <strong>' + money(docSummary.open) + ' open</strong></div>'
					: '<div class="match-candidate-allocation">Amount not captured on this document</div>') +
			'</div>' +
			'<label class="alloc-amount-field"><span>Applied amount</span><input type="number" min="0" step="0.01" class="form-input alloc-amount-input" data-link-id="' + link.id + '" value="' + allocationNumberInputValue(link.amountApplied) + '"></label>' +
			'<button type="button" class="icon-btn danger" title="Remove allocation" onclick="removeAllocationLink(\'' + link.id + '\',\'transaction\',\'' + transaction.id + '\')">✕</button>' +
		'</div>';
	}).join('');
	var candidateDocs = allEvidenceDocumentsForDirection(transaction.type).filter(function (doc) {
		return !evidenceLinkBetween(transaction.id, doc.id) && documentCanTakeMorePayment(doc);
	});
	var addHtml = '';
	if (summary.amountKnown && summary.available <= 0.02) {
		addHtml = '<div class="evidence-empty">This payment has no unapplied balance left. Reduce an applied amount or remove an allocation to free balance for another ' + noun + '.</div>';
	} else if (candidateDocs.length) {
		addHtml = '<div class="modal-evidence-row"><select class="form-input" id="alloc-add-doc"><option value="">Choose an open ' + noun + '…</option>' +
			candidateDocs.map(function (doc) {
				var docSummary = evidenceDocumentAllocationSummary(doc);
				var label = evidenceDocVendor(doc) + (docSummary.amountKnown ? ' · ' + money(docSummary.open) + ' open of ' + money(docSummary.total) : '');
				return '<option value="' + esc(doc.id) + '">' + esc(label) + '</option>';
			}).join('') +
			'</select><button type="button" class="btn btn-sm" id="alloc-add-btn" onclick="addAllocationFromModal(\'transaction\',\'' + transaction.id + '\')">+ Add ' + noun + '</button></div>';
	} else {
		addHtml = '<div class="evidence-empty">No open ' + (isIncome ? 'sales invoices or income documents' : 'bills, paid invoices or receipts') + ' available. Upload one in Documents first.</div>';
	}
	var html = '<div class="modal-title">⚖️ Split ' + (isIncome ? 'payment across invoices' : 'bill payment across bills') + '</div>' +
		'<div class="invoice-match-summary">' +
			'<div class="match-candidate-amounts"><span class="match-candidate-amount">' + esc((isIncome ? '+' : '−') + money(transaction.amount)) + '</span><span class="match-candidate-date">' + esc(fmtDate(transaction.date)) + '</span>' + statusBadge + '</div>' +
			'<div class="match-candidate-desc">' + esc(transaction.description) + '</div>' +
			'<div class="invoice-match-details">' +
				'<div class="invoice-match-detail"><span class="invoice-match-detail-label">Payment total</span><span class="invoice-match-detail-value">' + money(summary.total) + '</span></div>' +
				'<div class="invoice-match-detail"><span class="invoice-match-detail-label">Allocated</span><span class="invoice-match-detail-value">' + money(summary.allocated) + '</span></div>' +
				'<div class="invoice-match-detail is-amount"><span class="invoice-match-detail-label">Unapplied balance</span><span class="invoice-match-detail-value">' + money(summary.available) + '</span></div>' +
			'</div>' +
			'<div class="invoice-match-hint">Applied amounts cannot exceed the ' + noun + ' total. A larger payment keeps its remainder in Unapplied balance for other ' + noun + 's.</div>' +
			(paymentVarianceWarning ? '<div class="invoice-match-allocation-note">⚠ ' + esc(paymentVarianceWarning.message) + '</div>' : '') +
			(invoicePaymentNote ? '<div class="invoice-match-hint">' + esc(invoicePaymentNote) + '</div>' : '') +
		'</div>' +
		'<div class="alloc-section-title">Allocated ' + noun + 's</div>' +
		'<div class="alloc-list">' + (linkedRowsHtml || '<div class="invoice-match-empty">Nothing allocated yet. Add an open ' + noun + ' below.</div>') + '</div>' +
		'<div class="alloc-section-title">Add another ' + noun + '</div>' + addHtml +
		'<div class="modal-actions"><button type="button" class="btn" onclick="closeModal()">Close</button>' +
		(summary.links.length ? '<button type="button" class="btn btn-primary" id="alloc-save-btn" onclick="saveAllocationInputs(\'transaction\',\'' + transaction.id + '\')">💾 Save allocations</button>' : '') + '</div>';
	openModal(html, 'modal-wide');
}
function renderDocumentAllocationModal(docId) {
	var doc = DB.docs.find(function (item) { return item.id === docId; });
	if (!doc || !isEvidenceOnlyDocKind(doc.kind)) return;
	var summary = evidenceDocumentAllocationSummary(doc);
	var direction = evidenceDirectionForDoc(doc) || 'expense';
	var noun = evidenceDocumentAmountNoun(doc);
	var documentVarianceWarning = evidenceDocumentVarianceWarning(doc);
	var invoiceRevenueNote = isInvoiceRevenueDocument(doc) ? 'This invoice total counts once as revenue; linked payments are settlements and are not added to revenue again.' : '';
	var linkedRowsHtml = summary.links.map(function (link) {
		var transaction = DB.transactions.find(function (item) { return item.id === link.transactionId; });
		if (!transaction) return '';
		var transactionSummary = transactionAllocationSummary(transaction);
		return '<div class="alloc-row">' +
			'<div class="alloc-main">' +
				'<div class="match-candidate-amounts"><span class="match-candidate-amount">' + esc((transaction.type === 'income' ? '+' : '−') + money(transaction.amount)) + '</span><span class="match-candidate-date">' + esc(fmtDate(transaction.date)) + '</span></div>' +
				'<div class="match-candidate-desc">' + esc(transaction.description) + '</div>' +
				'<div class="match-candidate-allocation">Payment total ' + money(transactionSummary.total) + ' · allocated ' + money(transactionSummary.allocated) + ' · <strong>' + money(transactionSummary.available) + ' available</strong></div>' +
			'</div>' +
			'<label class="alloc-amount-field"><span>Applied to this ' + noun + '</span><input type="number" min="0" step="0.01" class="form-input alloc-amount-input" data-link-id="' + link.id + '" value="' + allocationNumberInputValue(link.amountApplied) + '"></label>' +
			'<button type="button" class="icon-btn danger" title="Remove allocation" onclick="removeAllocationLink(\'' + link.id + '\',\'document\',\'' + doc.id + '\')">✕</button>' +
		'</div>';
	}).join('');
	var candidateTransactions = DB.transactions.filter(function (transaction) {
		if (transaction.type !== direction) return false;
		if (transactionReviewStatus(transaction) === 'ignored') return false;
		if (evidenceLinkBetween(transaction.id, doc.id)) return false;
		return transactionCanTakeMoreAllocation(transaction);
	});
	var addHtml = '';
	if (summary.amountKnown && summary.open <= 0.02) {
		addHtml = '<div class="evidence-empty">This ' + noun + ' is fully paid. Reduce an applied amount or remove a payment to free open balance for another payment.</div>';
	} else if (candidateTransactions.length) {
		addHtml = '<div class="modal-evidence-row"><select class="form-input" id="alloc-add-tx"><option value="">Choose an open payment…</option>' +
			candidateTransactions.map(function (transaction) {
				var transactionSummary = transactionAllocationSummary(transaction);
				var label = fmtDate(transaction.date) + ' · ' + transaction.description + ' · ' + money(transaction.amount) +
					(transactionSummary.hasLinks && transactionSummary.amountKnown ? ' · ' + money(transactionSummary.available) + ' available' : '');
				return '<option value="' + esc(transaction.id) + '">' + esc(label) + '</option>';
			}).join('') +
			'</select><button type="button" class="btn btn-sm" id="alloc-add-btn" onclick="addAllocationFromModal(\'document\',\'' + doc.id + '\')">+ Add payment</button></div>';
	} else {
		addHtml = '<div class="evidence-empty">No open ' + (direction === 'income' ? 'income payments' : 'expense transactions') + ' with available balance. Add or import a transaction first.</div>';
	}
	var detailsHtml = '<div class="invoice-match-details">' +
		'<div class="invoice-match-detail"><span class="invoice-match-detail-label">' + esc(noun.charAt(0).toUpperCase() + noun.slice(1)) + ' total</span><span class="invoice-match-detail-value">' + (summary.amountKnown ? money(summary.total) : '—') + '</span></div>' +
		'<div class="invoice-match-detail"><span class="invoice-match-detail-label">Paid so far</span><span class="invoice-match-detail-value">' + money(summary.paid) + '</span></div>' +
		'<div class="invoice-match-detail is-amount"><span class="invoice-match-detail-label">Open balance</span><span class="invoice-match-detail-value">' + (summary.amountKnown ? money(summary.open) : '—') + '</span></div>' +
	'</div>' +
	'<div class="invoice-match-hint">The paid total cannot exceed this ' + noun + ' total. A larger payment keeps its remainder available for other invoices or bills.</div>';
	var html = '<div class="modal-title">⚖️ Split ' + noun + ' across payments</div>' +
		'<div class="invoice-match-summary">' +
			evidenceDocumentMatchSummaryHtml(doc) +
			detailsHtml +
			(documentVarianceWarning ? '<div class="invoice-match-allocation-note">⚠ ' + esc(documentVarianceWarning.message) + '</div>' : '') +
			(invoiceRevenueNote ? '<div class="invoice-match-hint">' + esc(invoiceRevenueNote) + '</div>' : '') +
		'</div>' +
		'<div class="alloc-section-title">Linked payments</div>' +
		'<div class="alloc-list">' + (linkedRowsHtml || '<div class="invoice-match-empty">No payments linked yet. Add a payment below.</div>') + '</div>' +
		'<div class="alloc-section-title">Add another payment</div>' + addHtml +
		'<div class="modal-actions"><button type="button" class="btn" onclick="closeModal()">Close</button>' +
		(summary.links.length ? '<button type="button" class="btn btn-primary" id="alloc-save-btn" onclick="saveAllocationInputs(\'document\',\'' + doc.id + '\')">💾 Save allocations</button>' : '') + '</div>';
	openModal(html, 'modal-wide');
}
function collectAllocationEditsFromModal() {
	var edits = {};
	qsa('.alloc-amount-input').forEach(function (input) {
		var linkId = input.getAttribute('data-link-id');
		if (linkId) edits[linkId] = round2(num(input.value));
	});
	return edits;
}
function applyAllocationEdits(edits) {
	ensureEvidenceLinkData();
	var hasInvalid = false;
	Object.keys(edits).forEach(function (linkId) {
		var link = DB.evidenceLinks.find(function (item) { return item.id === linkId; });
		if (!link || edits[linkId] < 0) hasInvalid = true;
	});
	if (hasInvalid) { notify('Enter valid non-negative amounts for every allocation.', 'warning'); return false; }
	var transactionTotals = {};
	var documentTotals = {};
	DB.evidenceLinks.forEach(function (link) {
		var amount = edits.hasOwnProperty(link.id) ? edits[link.id] : num(link.amountApplied);
		transactionTotals[link.transactionId] = round2((transactionTotals[link.transactionId] || 0) + amount);
		documentTotals[link.docId] = round2((documentTotals[link.docId] || 0) + amount);
	});
	var errorMessage = '';
	Object.keys(transactionTotals).forEach(function (transactionId) {
		if (errorMessage) return;
		var transaction = DB.transactions.find(function (item) { return item.id === transactionId; });
		var transactionTotal = Math.abs(num(transaction && transaction.amount));
		if (transactionTotal > 0 && transactionTotals[transactionId] > transactionTotal + 0.02) {
			errorMessage = 'Allocated amounts for "' + (transaction ? transaction.description : transactionId) + '" exceed the payment total of ' + money(transactionTotal) + '.';
		}
	});
	Object.keys(documentTotals).forEach(function (docId) {
		if (errorMessage) return;
		var doc = DB.docs.find(function (item) { return item.id === docId; });
		var documentTotal = evidenceDocAmount(doc);
		if (documentTotal > 0 && documentTotals[docId] > documentTotal + 0.02) {
			errorMessage = 'Applied amounts for "' + evidenceDocVendor(doc) + '" exceed the document total of ' + money(documentTotal) + '.';
		}
	});
	if (errorMessage) { notify(errorMessage, 'warning'); return false; }
	var changedCount = 0;
	Object.keys(edits).forEach(function (linkId) {
		var link = DB.evidenceLinks.find(function (item) { return item.id === linkId; });
		if (!link) return;
		var nextAmount = round2(edits[linkId]);
		if (Math.abs(num(link.amountApplied) - nextAmount) > 0.001) {
			link.amountApplied = nextAmount;
			link.amountSource = 'manual';
			link.updatedAt = nowIso();
			changedCount++;
		}
	});
	syncAllEvidenceDocIds();
	return changedCount;
}
function allocationSaveStatusText(contextType, contextId) {
	if (contextType === 'transaction') {
		var transaction = DB.transactions.find(function (item) { return item.id === contextId; });
		if (!transaction) return 'Allocations are already saved.';
		var summary = transactionAllocationSummary(transaction);
		var noun = transaction.type === 'income' ? 'invoice' : 'bill';
		var appliedText = summary.allocated > 0 ? money(summary.allocated) + ' is already allocated' : 'Nothing is allocated yet';
		if (summary.available > 0.02) return appliedText + ' - ' + money(summary.available) + ' stays unapplied and available for other ' + noun + 's.';
		if (summary.amountKnown) return appliedText + ' - the full payment is allocated.';
		return appliedText + '.';
	}
	if (contextType === 'document') {
		var doc = DB.docs.find(function (item) { return item.id === contextId; });
		if (!doc) return 'Allocations are already saved.';
		var docSummary = evidenceDocumentAllocationSummary(doc);
		var docNoun = evidenceDocumentAmountNoun(doc);
		if (docSummary.open > 0.02) return money(docSummary.paid) + ' is already paid on this ' + docNoun + ' - ' + money(docSummary.open) + ' remains open.';
		if (docSummary.amountKnown) return money(docSummary.paid) + ' is already paid on this ' + docNoun + ' - it is fully paid.';
		return money(docSummary.paid) + ' is already applied to this ' + docNoun + '.';
	}
	return 'Allocations are already saved.';
}
function saveAllocationInputs(contextType, contextId) {
	if (isReadOnly) return;
	var changedCount = applyAllocationEdits(collectAllocationEditsFromModal());
	if (changedCount === false) return;
	if (!changedCount) {
		var pendingSelect = el(contextType === 'transaction' ? 'alloc-add-doc' : 'alloc-add-tx');
		if (pendingSelect && pendingSelect.value) {
			addAllocationFromModal(contextType, contextId);
			return;
		}
		notify('Allocations are already saved. ' + allocationSaveStatusText(contextType, contextId), 'info');
		return;
	}
	pushActivity('evidence', '⚖️ Updated split allocations');
	persist(); refreshAll();
	openAllocationModal(contextType, contextId);
	notify(changedCount + ' allocation amount' + (changedCount === 1 ? '' : 's') + ' updated.', 'success');
}
function removeAllocationLink(linkId, contextType, contextId) {
	if (isReadOnly) return;
	ensureEvidenceLinkData();
	var link = DB.evidenceLinks.find(function (item) { return item.id === linkId; });
	if (!link) return;
	var doc = DB.docs.find(function (item) { return item.id === link.docId; });
	var transaction = DB.transactions.find(function (item) { return item.id === link.transactionId; });
	removeEvidenceLinkById(linkId);
	pushActivity('evidence', '⚖️ Removed allocation: ' + (doc ? doc.name : 'document') + ' → ' + (transaction ? transaction.description : 'transaction'));
	persist(); refreshAll();
	openAllocationModal(contextType, contextId);
	notify('Allocation removed - invoice and payment balances updated.', 'info');
}
function addAllocationFromModal(contextType, contextId) {
	if (isReadOnly) return;
	var transactionId = '';
	var docId = '';
	if (contextType === 'transaction') {
		var docSelect = el('alloc-add-doc');
		docId = docSelect ? docSelect.value : '';
		if (!docId) { notify('Choose an open invoice or document to allocate first.', 'warning'); return; }
		transactionId = contextId;
	} else {
		var txSelect = el('alloc-add-tx');
		transactionId = txSelect ? txSelect.value : '';
		if (!transactionId) { notify('Choose a payment to allocate first.', 'warning'); return; }
		docId = contextId;
	}
	var linkResult = linkEvidenceDocToTransaction(transactionId, docId, { silent: true });
	if (!linkResult) return;
	var transaction = DB.transactions.find(function (item) { return item.id === transactionId; });
	var accepted = false;
	if (transaction && transactionReviewStatus(transaction) === 'pending') accepted = applyTransactionReviewStatus(transaction, 'accepted');
	var doc = DB.docs.find(function (item) { return item.id === docId; });
	var txSummary = transactionAllocationSummary(transaction);
	var docSummary = evidenceDocumentAllocationSummary(doc);
	var balanceText = '';
	if (txSummary.amountKnown && txSummary.available > 0.02) balanceText += ' · ' + money(txSummary.available) + ' still available on the payment';
	if (docSummary.amountKnown && docSummary.open > 0.02) balanceText += ' · ' + money(docSummary.open) + ' still open on the ' + evidenceDocumentAmountNoun(doc);
	var varianceWarning = transactionPaymentVarianceWarning(transaction) || evidenceDocumentVarianceWarning(doc);
	var varianceText = varianceWarning ? ' ⚠ ' + varianceWarning.message : '';
	pushActivity('evidence', '⚖️ Allocated ' + money(linkResult.amountApplied) + ' of ' + (doc ? doc.name : 'document') + ' to ' + (transaction ? transaction.description : 'transaction') + varianceText);
	persist(); refreshAll();
	openAllocationModal(contextType, contextId);
	notify('Allocated ' + money(linkResult.amountApplied) + (accepted ? ' · payment accepted' : '') + balanceText + '.' + varianceText, varianceText ? 'warning' : 'success');
}
function acceptTransaction(id, directionOverride) {
	if (isReadOnly) return;
	var transaction = DB.transactions.find(function (item) { return item.id === id; });
	if (!transaction) return;
	if (directionOverride === 'income' || directionOverride === 'expense') {
		if (transaction.type !== directionOverride) {
			transaction.type = directionOverride;
			transaction.category = defaultCategoryForDirection(directionOverride);
			transaction.allocation = (currentMode() === 'nonprofit' && transaction.type === 'expense') ? defaultAllocationForCategory(transaction.category) : '';
			removeEvidenceLinksNotMatching(transaction.id, function (link) {
				var doc = DB.docs.find(function (item) { return item.id === link.docId; });
				if (!doc) return false;
				var docDirection = evidenceDirectionForDoc(doc);
				return !docDirection || docDirection === transaction.type;
			});
		}
	}
	transaction.reviewStatus = 'accepted';
	transaction.reviewedAt = nowIso();
	transaction.verified = true;
	pushActivity('tx', '✅ Accepted: ' + transaction.description + ' (' + money(transaction.amount) + ')');
	persist(); refreshAll();
	notify('Transaction accepted as ' + transaction.type + '. Attach its ' + (transaction.type === 'income' ? 'invoice' : 'bill or receipt') + ' if available.', 'success');
}
function openTxModal(id, options) {
	if (isReadOnly) return;
	options = options || {};
	var tx = id ? DB.transactions.find(function (t) { return t.id === id; }) : null;
	var mode = currentMode();
	var showEntity = mode === 'soleProp';
	var showAllocation = mode === 'nonprofit';
	var st = salesTaxConfig();
	var incOpts = categoryOptionsHtml('income', tx ? tx.category : '');
	var expOpts = categoryOptionsHtml('expense', tx ? tx.category : '');
	var initialType = tx ? tx.type : 'expense';
	var initialCat = tx ? tx.category : 'otherExpense';
	var catOptions = initialType === 'income' ? incOpts : expOpts;
	var allocationValue = tx && isNpoAllocationValid(tx.allocation) ? tx.allocation : defaultAllocationForCategory(initialCat);
	var initialStatus = tx ? transactionReviewStatus(tx) : 'accepted';
	if (tx && options.acceptPending && initialStatus === 'pending') initialStatus = 'accepted';
	var isAcceptingPending = !!(tx && options.acceptPending && transactionReviewStatus(tx) === 'pending' && initialStatus === 'accepted');
	var allocationField = showAllocation
		? '<label class="field" id="tx-f-allocation-field"' + (initialType === 'expense' ? '' : ' style="display:none"') + '><span>Non-profit allocation</span><select class="form-input" id="tx-f-allocation">' +
			'<option value="program"' + (allocationValue === 'program' ? ' selected' : '') + '>Program / charitable activities</option>' +
			'<option value="admin"' + (allocationValue === 'admin' ? ' selected' : '') + '>Administration &amp; operations</option>' +
			'<option value="fundraising"' + (allocationValue === 'fundraising' ? ' selected' : '') + '>Fundraising</option>' +
			'</select></label>'
		: '';
	var pstField = st.provRate
		? '<label class="field"><span>' + st.provLabel + ' portion (if known)</span><input type="number" step="0.01" min="0" class="form-input" id="tx-f-pst" value="' + (tx && tx.pstAmount != null ? tx.pstAmount : '') + '"></label>'
		: '';
	var evidenceSection = tx
		? '<div class="modal-evidence-box" id="tx-evidence-section">' + txEvidenceSectionHtml(tx, initialType) + '</div>'
		: '<p class="muted" style="margin-top:12px;font-size:12.5px">Save this transaction first to attach an invoice or bill. Manual entries are accepted immediately and stay flagged until evidence is added.</p>';
	var html = '<div class="modal-title">' + (tx ? (isAcceptingPending ? '✅ Review &amp; accept transaction' : '✏️ Edit Transaction') : '➕ Add Transaction') + '</div>' +
		'<div class="form-grid">' +
		'<label class="field"><span>Date</span><input type="date" class="form-input" id="tx-f-date" value="' + esc(tx ? tx.date : '') + '"></label>' +
		'<label class="field"><span>Type</span><select class="form-input" id="tx-f-type"><option value="expense"' + (initialType === 'expense' ? ' selected' : '') + '>Expense</option><option value="income"' + (initialType === 'income' ? ' selected' : '') + '>Income</option></select></label>' +
		'<label class="field full"><span>Description</span><input type="text" class="form-input" id="tx-f-desc" value="' + esc(tx ? tx.description : '') + '" placeholder="Vendor / client name"></label>' +
		'<label class="field"><span>Amount (CAD)</span><input type="number" step="0.01" min="0" class="form-input" id="tx-f-amount" value="' + (tx ? tx.amount : '') + '"></label>' +
		'<label class="field"><span>Category</span><select class="form-input" id="tx-f-cat">' + catOptions + '</select></label>' +
		(showEntity ? '<label class="field"><span>Entity</span><select class="form-input" id="tx-f-entity"><option value="company"' + (tx && tx.entity === 'personal' ? '' : ' selected') + '>Business</option><option value="personal"' + (tx && tx.entity === 'personal' ? ' selected' : '') + '>Personal</option></select></label>' : '') +
		allocationField +
		'<label class="field"><span>' + st.taxLabel + ' portion (if known)</span><input type="number" step="0.01" min="0" class="form-input" id="tx-f-gst" value="' + (tx && tx.gstAmount != null ? tx.gstAmount : '') + '"></label>' +
		pstField +
		'<label class="field full"><span class="inline-check"><input type="checkbox" id="tx-f-gstinc"' + (tx && tx.gstIncluded ? ' checked' : '') + '> Amount includes ' + st.taxLabel + '</span></label>' +
		'<label class="field full"><span class="inline-check"><input type="checkbox" id="tx-f-est"' + (tx && tx.estimated ? ' checked' : '') + '> This is an estimate (no receipt yet)</span></label>' +
		'<label class="field full"><span>Review status</span><select class="form-input" id="tx-f-status">' +
			'<option value="pending"' + (initialStatus === 'pending' ? ' selected' : '') + '>⏳ Pending review — not counted in totals yet</option>' +
			'<option value="accepted"' + (initialStatus === 'accepted' ? ' selected' : '') + '>✓ Accepted — counts in totals and reports</option>' +
			'<option value="ignored"' + (initialStatus === 'ignored' ? ' selected' : '') + '>🚫 Rejected — excluded from totals</option>' +
			'</select><span class="field-hint">Bank statement lines start as Pending review. Accepted income expects an invoice; accepted expenses expect a bill or receipt; Rejected rows are excluded from totals.</span></label>' +
		'</div>' +
		txSourceSectionHtml(tx) +
		evidenceSection +
		'<div class="modal-actions">' +
		(tx ? '<button class="btn btn-danger-ghost" id="tx-f-delete">🗑 Delete</button>' : '') +
		'<button class="btn" onclick="closeModal()">Cancel</button>' +
		'<button class="btn btn-primary" id="tx-f-save">' + (isAcceptingPending ? '✓ Accept &amp; save' : '💾 Save') + '</button>' +
		'</div>';
	openModal(html);
	el('tx-f-type').addEventListener('change', function () {
		var selectedType = el('tx-f-type').value;
		var catSel = el('tx-f-cat');
		catSel.innerHTML = selectedType === 'income' ? categoryOptionsHtml('income', '') : categoryOptionsHtml('expense', '');
		if (el('tx-f-allocation-field')) el('tx-f-allocation-field').style.display = selectedType === 'expense' ? '' : 'none';
		if (tx) refreshTxModalEvidence(tx.id);
	});
	if (tx) bindTxEvidenceSectionControls(tx);
	el('tx-f-save').addEventListener('click', function () {
		var date = el('tx-f-date').value;
		var amount = num(el('tx-f-amount').value);
		var desc = el('tx-f-desc').value.trim();
		var type = el('tx-f-type').value;
		var reviewStatus = normalizeReviewStatus(el('tx-f-status').value);
		if (!date) { notify('Date is required.', 'warning'); return; }
		if (amount <= 0) { notify('Amount must be greater than zero.', 'warning'); return; }
		if (!desc) { notify('Description is required.', 'warning'); return; }
		var category = validCat(el('tx-f-cat').value, type);
		var obj = {
			date: date, description: desc.slice(0, 160), amount: amount, type: type,
			category: category,
			allocation: showAllocation && type === 'expense' ? (el('tx-f-allocation') ? el('tx-f-allocation').value : defaultAllocationForCategory(category)) : '',
			entity: showEntity ? el('tx-f-entity').value : defaultEntity(),
			gstIncluded: el('tx-f-gstinc').checked,
			gstAmount: el('tx-f-gst').value ? num(el('tx-f-gst').value) : null,
			pstAmount: el('tx-f-pst') && el('tx-f-pst').value ? num(el('tx-f-pst').value) : null,
			estimated: el('tx-f-est').checked,
			reviewStatus: reviewStatus,
			reviewedAt: reviewStatus === 'accepted' ? nowIso() : '',
			verified: reviewStatus === 'accepted'
		};
		if (tx) {
			var previousReviewStatus = transactionReviewStatus(tx);
			var previousType = tx.type;
			Object.assign(tx, obj);
			if (previousType !== type) {
				removeEvidenceLinksNotMatching(tx.id, function (link) {
					var doc = DB.docs.find(function (item) { return item.id === link.docId; });
					if (!doc) return false;
					var docDirection = evidenceDirectionForDoc(doc);
					return !docDirection || docDirection === type;
				});
			}
			pushActivity('tx', (reviewStatus === 'accepted' && previousReviewStatus !== 'accepted' ? '✅ Accepted: ' : '✏️ Edited: ') + desc);
		} else {
			DB.transactions.push(Object.assign({ id: genId(), source: 'manual', sourceDocId: '', confidence: 'high', notes: '', evidenceDocIds: [] }, obj));
			pushActivity('tx', '➕ Added: ' + desc);
		}
		closeModal();
		persist(); refreshAll();
		notify(reviewStatus === 'accepted' ? 'Transaction saved and accepted.' : 'Transaction saved.', 'success');
	});
	if (tx) {
		el('tx-f-delete').addEventListener('click', function () {
			closeModal();
			modalConfirm('Delete transaction?', 'This removes "' + tx.description + '" (' + money(tx.amount) + ') permanently.', function () {
				removeTransactionsByIds([tx.id]);
				pushActivity('tx', '🗑 Deleted: ' + tx.description);
				persist(); refreshAll();
			});
		});
	}
}
function pruneTransactionSelection() {
	var validIds = {};
	DB.transactions.forEach(function (transaction) { validIds[transaction.id] = true; });
	Object.keys(_selectedTransactionIds).forEach(function (id) {
		if (!validIds[id]) delete _selectedTransactionIds[id];
	});
}
function selectedTransactionCount() {
	return Object.keys(_selectedTransactionIds).length;
}
function updateTransactionSelectionUI() {
	if (!DB) return;
	pruneTransactionSelection();
	var visibleIds = _visibleTransactionIds || [];
	var selectedVisibleCount = visibleIds.filter(function (id) { return !!_selectedTransactionIds[id]; }).length;
	var selectAll = el('tx-select-all');
	if (selectAll) {
		selectAll.checked = visibleIds.length > 0 && selectedVisibleCount === visibleIds.length;
		selectAll.indeterminate = selectedVisibleCount > 0 && selectedVisibleCount < visibleIds.length;
		selectAll.disabled = visibleIds.length === 0 || isReadOnly;
	}
	qsa('.tx-row-select').forEach(function (checkbox) {
		var id = checkbox.getAttribute('data-tx-id');
		var checked = !!_selectedTransactionIds[id];
		checkbox.checked = checked;
		var row = checkbox.closest('tr');
		if (row) row.classList.toggle('is-selected', checked);
	});
	var totalCount = DB.transactions.length;
	var selectedCount = selectedTransactionCount();
	var filteredVisibleCount = visibleIds.length;
	var visibleSuffix = totalCount && filteredVisibleCount !== totalCount ? ' · ' + filteredVisibleCount + ' visible' : '';
	var summary = el('tx-bulk-summary');
	if (summary) {
		summary.textContent = totalCount
			? (selectedCount ? selectedCount + ' of ' + totalCount + ' transaction' + (totalCount === 1 ? '' : 's') + ' selected' + visibleSuffix : totalCount + ' transaction' + (totalCount === 1 ? '' : 's') + ' - none selected' + visibleSuffix)
			: 'No transactions loaded';
	}
	var deleteSelectedButton = el('btn-delete-selected');
	if (deleteSelectedButton) {
		deleteSelectedButton.disabled = selectedCount === 0 || isReadOnly;
		deleteSelectedButton.textContent = selectedCount ? '🗑 Delete selected (' + selectedCount + ')' : '🗑 Delete selected';
	}
	var deleteAllButton = el('btn-delete-all-tx');
	if (deleteAllButton) deleteAllButton.disabled = totalCount === 0 || isReadOnly;
	['btn-classify-accept', 'btn-classify-review', 'btn-classify-reject'].forEach(function (buttonId) {
		var classifyButton = el(buttonId);
		if (classifyButton) classifyButton.disabled = selectedCount === 0 || isReadOnly;
	});
}
function toggleTransactionSelection(transactionId, checked) {
	if (isReadOnly) return;
	if (checked) _selectedTransactionIds[transactionId] = true;
	else delete _selectedTransactionIds[transactionId];
	updateTransactionSelectionUI();
}
function toggleAllVisibleTransactions(checked) {
	if (isReadOnly) return;
	(_visibleTransactionIds || []).forEach(function (id) {
		if (checked) _selectedTransactionIds[id] = true;
		else delete _selectedTransactionIds[id];
	});
	updateTransactionSelectionUI();
}
function removeTransactionsByIds(transactionIds) {
	var removalMap = {};
	(transactionIds || []).forEach(function (id) { removalMap[id] = true; });
	var beforeCount = DB.transactions.length;
	DB.transactions = DB.transactions.filter(function (transaction) { return !removalMap[transaction.id]; });
	if (Array.isArray(DB.assets)) {
		DB.assets = DB.assets.filter(function (asset) { return !(asset.txId && removalMap[asset.txId]); });
	}
	if (Array.isArray(DB.evidenceLinks)) {
		DB.evidenceLinks = DB.evidenceLinks.filter(function (link) { return !removalMap[link.transactionId]; });
	}
	Object.keys(removalMap).forEach(function (id) { delete _selectedTransactionIds[id]; });
	return beforeCount - DB.transactions.length;
}
function deleteSelectedTransactions() {
	if (isReadOnly) return;
	pruneTransactionSelection();
	var selectedIds = Object.keys(_selectedTransactionIds);
	if (!selectedIds.length) { notify('Select at least one transaction first.', 'warning'); return; }
	modalConfirm('Delete selected transactions?', 'Delete ' + selectedIds.length + ' selected transaction(s)? This cannot be undone. Documents and invoices stay in the file.', function () {
		var deletedCount = removeTransactionsByIds(selectedIds);
		_selectedTransactionIds = {};
		pushActivity('tx', '🗑 Deleted ' + deletedCount + ' selected transaction(s)');
		persist(); refreshAll();
		notify(deletedCount + ' transaction(s) deleted.', 'success');
	});
}
function deleteAllTransactions() {
	if (isReadOnly) return;
	var allIds = DB.transactions.map(function (transaction) { return transaction.id; });
	if (!allIds.length) { notify('There are no transactions to delete.', 'info'); return; }
	modalConfirm('Delete all transactions?', 'Delete all ' + allIds.length + ' transaction(s) - pending, accepted and ignored? Documents, invoices and bills stay in the file so you can import your bank statement again. This cannot be undone.', function () {
		var deletedCount = removeTransactionsByIds(allIds);
		_selectedTransactionIds = {};
		pushActivity('tx', '🗑 Deleted all ' + deletedCount + ' transactions');
		persist(); refreshAll();
		notify('All ' + deletedCount + ' transaction(s) deleted. You can import your statement again.', 'success');
	});
}
function deleteTx(id) {
	if (isReadOnly) return;
	var tx = DB.transactions.find(function (t) { return t.id === id; });
	if (!tx) return;
	modalConfirm('Delete transaction?', 'Remove "' + tx.description + '" (' + money(tx.amount) + ')?', function () {
		removeTransactionsByIds([id]);
		pushActivity('tx', '🗑 Deleted: ' + tx.description);
		persist(); refreshAll();
	});
}
function transactionStatusActionText(nextStatus) {
	if (nextStatus === 'accepted') return { activity: '✅ Accepted: ', notice: 'Transaction accepted and counted in totals.' };
	if (nextStatus === 'pending') return { activity: '⏳ Moved to review: ', notice: 'Transaction moved to review - excluded from totals until accepted.' };
	return { activity: '🚫 Rejected: ', notice: 'Transaction rejected - excluded from totals.' };
}
function applyTransactionReviewStatus(transaction, nextStatus) {
	var normalizedStatus = normalizeReviewStatus(nextStatus);
	if (transactionReviewStatus(transaction) === normalizedStatus) return false;
	transaction.reviewStatus = normalizedStatus;
	transaction.reviewedAt = normalizedStatus === 'accepted' ? nowIso() : '';
	transaction.verified = normalizedStatus === 'accepted';
	return true;
}
function setTransactionReviewStatus(transactionId, nextStatus) {
	if (isReadOnly) return;
	var transaction = DB.transactions.find(function (item) { return item.id === transactionId; });
	if (!transaction) return;
	var normalizedStatus = normalizeReviewStatus(nextStatus);
	if (!applyTransactionReviewStatus(transaction, normalizedStatus)) return;
	var actionText = transactionStatusActionText(normalizedStatus);
	pushActivity('tx', actionText.activity + transaction.description);
	persist(); refreshAll();
	notify(actionText.notice, normalizedStatus === 'accepted' ? 'success' : 'info');
}
function setSelectedTransactionsReviewStatus(nextStatus) {
	if (isReadOnly) return;
	pruneTransactionSelection();
	var selectedIds = Object.keys(_selectedTransactionIds);
	if (!selectedIds.length) { notify('Select at least one transaction first.', 'warning'); return; }
	var normalizedStatus = normalizeReviewStatus(nextStatus);
	var changedCount = 0;
	selectedIds.forEach(function (id) {
		var transaction = DB.transactions.find(function (item) { return item.id === id; });
		if (transaction && applyTransactionReviewStatus(transaction, normalizedStatus)) changedCount++;
	});
	if (!changedCount) { notify('Selected transactions already have that status.', 'info'); return; }
	var actionText = transactionStatusActionText(normalizedStatus);
	pushActivity('tx', actionText.activity + changedCount + ' selected transaction(s)');
	persist(); refreshAll();
	notify(changedCount + ' transaction(s) ' + (normalizedStatus === 'accepted' ? 'accepted.' : normalizedStatus === 'pending' ? 'moved to review.' : 'rejected.'), normalizedStatus === 'accepted' ? 'success' : 'info');
}
function transactionRowActionsHtml(transaction, status) {
	var isAccepted = status === 'accepted';
	var isPending = status === 'pending';
	var isRejected = status === 'ignored';
	return '<div class="tx-actions">' +
		'<div class="tx-classify-group" role="group" aria-label="Classify transaction">' +
			'<button type="button" class="tx-classify-btn accept' + (isAccepted ? ' is-active' : '') + '" aria-pressed="' + (isAccepted ? 'true' : 'false') + '" title="Accept - count in totals and reports" onclick="setTransactionReviewStatus(\'' + transaction.id + '\',\'accepted\')">✓ Accept</button>' +
			'<button type="button" class="tx-classify-btn review' + (isPending ? ' is-active' : '') + '" aria-pressed="' + (isPending ? 'true' : 'false') + '" title="Put into review - exclude from totals until accepted" onclick="setTransactionReviewStatus(\'' + transaction.id + '\',\'pending\')">⏳ Review</button>' +
			'<button type="button" class="tx-classify-btn reject' + (isRejected ? ' is-active' : '') + '" aria-pressed="' + (isRejected ? 'true' : 'false') + '" title="Reject - exclude from totals" onclick="setTransactionReviewStatus(\'' + transaction.id + '\',\'ignored\')">🚫 Reject</button>' +
		'</div>' +
		'<div class="tx-row-tools">' +
			'<button type="button" class="icon-btn" title="Edit details" aria-label="Edit details" onclick="openTxModal(\'' + transaction.id + '\')">✏️</button>' +
			'<button type="button" class="icon-btn danger tx-delete-btn" title="Delete transaction" aria-label="Delete transaction" onclick="deleteTx(\'' + transaction.id + '\')">🗑</button>' +
		'</div>' +
	'</div>';
}

function toggleVerify(id) {
	if (isReadOnly) return;
	var tx = DB.transactions.find(function (t) { return t.id === id; });
	if (!tx) return;
	if (transactionReviewStatus(tx) === 'accepted') {
		tx.reviewStatus = 'pending';
		tx.reviewedAt = '';
		tx.verified = false;
	} else {
		tx.reviewStatus = 'accepted';
		tx.reviewedAt = nowIso();
		tx.verified = true;
	}
	persist(); refreshAll();
}

/* ══ Setup wizard & mode-aware UI ══ */
var _setupWizardOpen = false;

function fillSelectOptions(selectId, options, value) {
	var sel = el(selectId);
	if (!sel) return;
	sel.innerHTML = options.map(function (o) {
		return '<option value="' + esc(o.value) + '"' + (String(o.value) === String(value) ? ' selected' : '') + '>' + esc(o.label) + '</option>';
	}).join('');
}
function populateCountrySelect(selectId, value) {
	fillSelectOptions(selectId, COUNTRY_CODES.map(function (code) { return { value: code, label: COUNTRIES[code].name }; }), value || 'CA');
}
function populateProvinceSelect(selectId, countryCode, value) {
	var country = COUNTRIES[countryCode] || COUNTRIES.CA;
	fillSelectOptions(selectId, country.provinces.map(function (p) { return { value: p.code, label: p.name }; }), value || country.defaultProvince);
}
function taxYearOptions(selectedYear) {
	var currentYear = new Date().getFullYear();
	var lowestYear = currentYear - TAX_YEAR_OPTION_YEARS_BACK;
	var highestYear = currentYear + TAX_YEAR_OPTION_YEARS_FORWARD;
	var selected = parseInt(selectedYear, 10);
	if (!isNaN(selected)) {
		if (selected < lowestYear) lowestYear = selected;
		if (selected > highestYear) highestYear = selected;
	}
	var options = [];
	for (var year = highestYear; year >= lowestYear; year--) {
		var label = String(year);
		if (year === currentYear + 1) label += ' (next year)';
		else if (year === currentYear) label += ' (current year)';
		else if (year === currentYear - 1) label += ' (last year)';
		options.push({ value: String(year), label: label });
	}
	return options;
}
function populateYearSelect(selectId, value) {
	fillSelectOptions(selectId, taxYearOptions(value), value || DEFAULT_TAX_YEAR);
}
function fillSetupForm() {
	populateCountrySelect('setup-country', DB.profile.country);
	populateProvinceSelect('setup-province', DB.profile.country, DB.profile.province);
	populateYearSelect('setup-taxYear', DB.profile.taxYear);
	if (el('setup-name') && document.activeElement !== el('setup-name')) el('setup-name').value = DB.profile.businessName || '';
	qsa('input[name="setup-entityType"]').forEach(function (r) { r.checked = r.value === DB.profile.entityType; });
}
function openSetupWizard() {
	_setupWizardOpen = true;
	document.body.classList.add('setup-mode');
	qsa('.section').forEach(function (s) { s.classList.remove('active'); });
	var sec = el('sec-setup');
	if (sec) sec.classList.add('active');
	fillSetupForm();
	try { tool.resize(); } catch (e) {}
}
function closeSetupWizard() {
	_setupWizardOpen = false;
	document.body.classList.remove('setup-mode');
}
function completeSetup() {
	var countryCode = el('setup-country') ? el('setup-country').value : 'CA';
	if (!COUNTRIES[countryCode]) countryCode = 'CA';
	var country = COUNTRIES[countryCode];
	var provinceCode = el('setup-province') ? el('setup-province').value : country.defaultProvince;
	if (!country.provinces.some(function (p) { return p.code === provinceCode; })) provinceCode = country.defaultProvince;
	var year = parseInt(el('setup-taxYear') ? el('setup-taxYear').value : DEFAULT_TAX_YEAR, 10);
	if (isNaN(year)) year = DEFAULT_TAX_YEAR;
	var radio = qsa('input[name="setup-entityType"]').find(function (r) { return r.checked; });
	if (!radio) { notify('Choose the type of tax file you are preparing.', 'warning'); return; }
	var entityType = radio.value;
	if (!ENTITY_TYPES[entityType]) entityType = 'personal';
	var oldMode = currentMode();
	var wasSetup = DB.profile.setupComplete;
	DB.profile.country = countryCode;
	DB.profile.province = provinceCode;
	DB.profile.taxYear = year;
	DB.profile.entityType = entityType;
	DB.profile.businessName = el('setup-name') ? el('setup-name').value.trim().slice(0, 120) : (DB.profile.businessName || '');
	DB.profile.setupComplete = true;
	if (wasSetup && oldMode !== entityType) resetChecklistForMode();
	else ensureChecklist();
	if (entityType === 'personal' && DB.docs.length === 0 && DB.transactions.length === 0 && DB.profile.gstRegistered === 'yes') DB.profile.gstRegistered = 'no';
	closeSetupWizard();
	pushActivity('setup', '✓ Setup complete — ' + country.name + ' · ' + provinceNameOf(provinceCode) + ' · ' + ENTITY_TYPES[entityType].label);
	persist();
	updateModeUI();
	refreshAll();
	navigate('dashboard');
	notify('Setup saved. Your tailored workspace is ready.', 'success');
}
function applyModeVisibility() {
	var mode = currentMode();
	qsa('[data-modes]').forEach(function (node) {
		var modes = String(node.getAttribute('data-modes') || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
		if (!modes.length) return;
		if (modes.indexOf(mode) > -1) node.classList.remove('mode-hidden');
		else node.classList.add('mode-hidden');
	});
}
function updateModeUI() {
	var mode = currentMode();
	var info = modeInfo();
	var provName = provinceNameOf(currentProvince());
	var st = salesTaxConfig();
	document.body.setAttribute('data-mode', mode);
	applyModeVisibility();
	if (el('brand-sub')) el('brand-sub').textContent = 'Canada · ' + info.short;
	if (el('sidebar-tax-year')) el('sidebar-tax-year').textContent = DB.profile.taxYear;
	if (el('sidebar-country')) el('sidebar-country').textContent = countryNameOf(DB.profile.country);
	if (el('sidebar-jurisdiction')) el('sidebar-jurisdiction').textContent = currentProvince() + ' · ' + provName;
	if (el('sidebar-tax-type')) el('sidebar-tax-type').textContent = info.label;
	if (el('sidebar-gst-status')) {
		el('sidebar-gst-status').textContent = info.hasGst
			? (st.taxLabel + ': ' + (DB.profile.gstRegistered === 'yes' ? 'Registered' : 'Not registered'))
			: 'Personal tax file';
	}
	if (el('dash-title')) el('dash-title').textContent = '🍁 Tax Dashboard';
	if (el('dash-sub')) el('dash-sub').textContent = 'Tax year ' + DB.profile.taxYear + ' · Canada · ' + provName + ' · ' + info.label;
	if (el('dash-glance-title')) el('dash-glance-title').textContent = mode === 'corporation' ? '💵 Corporate tax at a glance' : mode === 'nonprofit' ? '💵 Non-profit snapshot' : '💵 What you\'ll pay — tax at a glance';
	if (el('nav-finder-label')) el('nav-finder-label').textContent = mode === 'personal' ? 'Deductions & credits' : mode === 'soleProp' ? 'Expense finder' : mode === 'corporation' ? 'Tax planning' : 'Compliance & funding';
	if (el('finder-title')) el('finder-title').textContent = mode === 'personal' ? '💡 Credits & Deduction Finder' : mode === 'soleProp' ? '💡 Expense Finder' : mode === 'corporation' ? '💼 Expense & Tax Planning' : '🤝 Compliance & Funding Finder';
	if (el('finder-sub')) el('finder-sub').textContent = mode === 'personal'
		? 'The AI interviews you, spots missing credits/deductions and asks for the right receipts.'
		: mode === 'soleProp'
			? 'The AI interviews you, spots missing deductible expenses and asks for the right documents.'
			: mode === 'corporation'
				? 'Find missed business expenses, CCA assets, payroll costs and owner-compensation questions.'
				: 'Check receipting, grant reporting, allocation and GST/HST rebate opportunities.';
	if (el('btn-finder-interview')) el('btn-finder-interview').textContent = mode === 'personal' ? '🎙 Start Credit Interview' : mode === 'corporation' ? '🎙 Start Planning Interview' : mode === 'nonprofit' ? '🎙 Start Compliance Interview' : '🎙 Start Expense Interview';
	if (el('btn-finder-scan')) el('btn-finder-scan').textContent = '⚡ Quick Scan (no questions)';
	if (el('finder-interview-title')) el('finder-interview-title').textContent = mode === 'personal' ? '🎙 AI credit interview' : mode === 'corporation' ? '🎙 AI planning interview' : mode === 'nonprofit' ? '🎙 AI compliance interview' : '🎙 AI interview';
	if (el('finder-suggestions-title')) el('finder-suggestions-title').textContent = '✨ Expense & deduction opportunities';
	if (el('finder-flat-title')) el('finder-flat-title').textContent = mode === 'personal' || mode === 'soleProp' ? '📋 Standard deductions & credits — no receipt needed' : '📋 Common business expenses — estimates';
	if (el('finder-flat-sub')) el('finder-flat-sub').textContent = 'Pick what fits — added to the ledger as estimates; shared home bills use only your share';
	if (el('gst-title')) el('gst-title').textContent = '🧾 ' + st.taxLabel + (st.provRate ? ' & ' + st.provLabel : '') + ' — ' + currentProvince();
	if (el('gst-sub')) el('gst-sub').textContent = provinceNameOf(currentProvince()) + ' · ' + st.taxLabel + ' ' + pctText(st.taxRate) + (st.provRate ? ' + ' + st.provName : ' · ' + st.provName) + ' — numbers built from your ledger.';
	if (el('gst-monthly-label')) el('gst-monthly-label').textContent = st.taxLabel + ' collected';
	if (el('saver-sub')) el('saver-sub').textContent = 'Simulate RRSP, FHSA, TFSA, donations and medical expenses using ' + DB.profile.taxYear + ' federal + ' + provName + ' rates.';
	if (el('payroll-sub')) el('payroll-sub').textContent = 'Record employee wages, withheld tax and employer contributions for ' + provName + ' (' + DB.profile.taxYear + ' CPP/QPP and EI rates).';
	if (el('reports-sub')) el('reports-sub').textContent = 'Everything your accountant or tax software needs for this ' + info.fileLabel + ' file, in one package.';
	if (el('assistant-sub')) el('assistant-sub').textContent = 'Ask anything about this ' + info.short.toLowerCase() + ' file, deductions, GST/HST and CRA filing — it sees everything you\'ve loaded.';
	if (el('set-employmentIncome') && el('set-employmentIncome').closest) {
		var empField = el('set-employmentIncome').closest('.field');
		if (empField) empField.classList.toggle('mode-hidden', !(mode === 'personal' || mode === 'soleProp'));
	}
	if (el('set-otherIncome') && el('set-otherIncome').closest) {
		var otherField = el('set-otherIncome').closest('.field');
		if (otherField) otherField.classList.toggle('mode-hidden', !(mode === 'personal' || mode === 'soleProp'));
	}
	if (!_setupWizardOpen && _currentPage && _currentPage !== 'setup') {
		var activeSection = el('sec-' + _currentPage);
		if (!activeSection || activeSection.classList.contains('mode-hidden')) navigate('dashboard');
	}
}

/* ══ Topbar / badges ══ */
function estimatedTaxPayableSummary() {
	if (!DB || !DB.profile) return { totalPayable: 0, rows: [], basisText: '', tooltip: '' };
	var mode = currentMode();
	var info = modeInfo();
	var summary = primaryTaxSummary();
	var gst = gstTotals();
	var st = salesTaxConfig();
	var counts = transactionSummaryCounts();
	var rows = [];
	var totalPayable = 0;
	if (mode === 'nonprofit') {
		rows.push({ label: 'Income tax', amount: 0 });
		rows.push({ label: 'GST/HST rebate (est.)', amount: -num(summary.rebate) });
		totalPayable = 0;
	} else if (mode === 'corporation') {
		var corporateTax = num(summary.amount);
		var corporateGstRegistered = info.hasGst && DB.profile.gstRegistered === 'yes';
		var corporateGstNet = corporateGstRegistered ? num(gst.net) : 0;
		totalPayable = corporateTax + Math.max(0, corporateGstNet);
		rows.push({ label: 'Corporate income tax (est.)', amount: corporateTax });
		if (corporateGstRegistered) rows.push({ label: st.taxLabel + (corporateGstNet >= 0 ? ' payable (est.)' : ' refund (est.)'), amount: corporateGstNet });
	} else {
		var incomeTax = num(summary.amount);
		var cppAmount = num(summary.cpp);
		var personalGstRegistered = info.hasGst && DB.profile.gstRegistered === 'yes';
		var personalGstNet = personalGstRegistered ? num(gst.net) : 0;
		totalPayable = incomeTax + cppAmount + Math.max(0, personalGstNet);
		rows.push({ label: 'Income tax (est.)', amount: incomeTax });
		if (cppAmount > 0) rows.push({ label: (summary.provinceCode === 'QC' ? 'QPP' : 'CPP') + ' - self-employed (est.)', amount: cppAmount });
		if (personalGstRegistered) rows.push({ label: st.taxLabel + (personalGstNet >= 0 ? ' payable (est.)' : ' refund (est.)'), amount: personalGstNet });
	}
	var basisParts = [];
	basisParts.push(counts.accepted ? 'profile data + ' + counts.accepted + ' accepted transaction' + (counts.accepted === 1 ? '' : 's') : 'profile data only - no accepted transactions yet');
	if (counts.pending) basisParts.push(counts.pending + ' pending review not included');
	if (summary.taxYearUsed) basisParts.push(String(summary.taxYearUsed) + ' rates');
	basisParts.push('planning estimate only');
	var tooltipParts = rows.map(function (row) {
		return row.label + ': ' + (row.amount < 0 ? '−' : '') + money(Math.abs(row.amount));
	});
	return {
		totalPayable: round2(totalPayable),
		rows: rows,
		basisText: basisParts.join(' · '),
		tooltip: tooltipParts.concat(['Estimated tax to pay: ' + money(totalPayable)]).join(' | ')
	};
}
function taxPayableBannerHtml() {
	var payable = estimatedTaxPayableSummary();
	var breakdownHtml = payable.rows.map(function (row) {
		return '<div class="tp-row"><span class="tp-row-label">' + esc(row.label) + '</span><span class="tp-row-value' + (row.amount < 0 ? ' tp-refund' : '') + '">' + (row.amount < 0 ? '−' : '') + money(Math.abs(row.amount)) + '</span></div>';
	}).join('');
	return '<div class="tp-main">' +
		'<div class="tp-label">💵 Estimated tax to pay</div>' +
		'<div class="tp-value" id="dash-tax-payable-value">' + money(payable.totalPayable) + '</div>' +
		'<div class="tp-basis" id="dash-tax-payable-basis">' + esc(payable.basisText) + '</div>' +
		'</div>' +
		'<div class="tp-breakdown">' + breakdownHtml + '</div>' +
		'<button class="btn btn-ghost btn-sm tp-detail-btn" onclick="openTaxDetail()">Full breakdown</button>';
}
function renderTopbar() {
	var u = tool.getUser();
	var chip = el('user-chip');
	if (chip) chip.textContent = u ? u.name || u.email || '' : '';
	var pill = el('ai-pill');
	if (pill) {
		if (typeof tool.requestAI === 'function') { pill.textContent = 'AI: connected'; pill.className = 'ai-pill ok'; }
		else { pill.textContent = 'AI: unavailable'; pill.className = 'ai-pill off'; }
	}
	var badge = el('build-badge');
	if (badge) badge.textContent = 'tool build ' + TOOL_BUILD;
	if (el('sidebar-tax-year')) el('sidebar-tax-year').textContent = DB.profile.taxYear;
	var taxPill = el('topbar-tax-payable');
	if (taxPill) {
		var payableSummary = estimatedTaxPayableSummary();
		taxPill.textContent = 'Tax to pay ≈ ' + money(payableSummary.totalPayable);
		taxPill.title = payableSummary.tooltip;
		taxPill.className = 'tax-pill' + (payableSummary.totalPayable > 0 ? ' has-tax' : ' is-zero');
	}
}
function updateNavBadges() {
	var d = el('nav-docs-count'); if (d) d.textContent = DB.docs.length || '';
	var t = el('nav-tx-count');
	if (t) {
		var attentionCount = transactionAttentionCount();
		t.textContent = attentionCount || '';
		t.title = attentionCount ? attentionCount + ' transaction(s) need review or evidence' : '';
	}
	var f = el('nav-finder-count');
	if (f) {
		var n = pendingVisibleSuggestions().length;
		f.textContent = n || '';
	}
}

/* ══ Dashboard ══ */
function statCard(label, value, sub, cls) {
	return '<div class="stat-card ' + (cls || '') + '"><div class="stat-label">' + esc(label) + '</div><div class="stat-value">' + esc(value) + '</div><div class="stat-sub">' + esc(sub) + '</div></div>';
}
function actionBtn(icon, label, target) {
	return '<button class="action-btn" onclick="navAction(\'' + target + '\')"><span class="ab-icon">' + icon + '</span>' + esc(label) + '</button>';
}
function navAction(a) {
	if (a === 'analyze') { navigate('documents'); analyzeAll(); }
	else if (a === 'export') { exportPackage(); }
	else { navigate(a); }
}
function dashboardStatsHtml() {
	var mode = currentMode();
	var totals = ledgerTotals();
	var gst = gstTotals();
	var summary = primaryTaxSummary();
	var st = salesTaxConfig();
	var acceptedTransactions = activeTransactions();
	var transactionCounts = transactionSummaryCounts();
	var transactionSub = transactionCounts.accepted + ' accepted' + (transactionCounts.pending ? ' · ' + transactionCounts.pending + ' pending review' : '');
	var acceptedSuggestionCount = visibleSuggestionsForMode().filter(function (s) { return s.status === 'accepted'; }).length;
	if (mode === 'personal') {
		return statCard('Total income', money(totals.inc), 'employment + investment + other', 'inc') +
			statCard('Deductions & expenses', money(totals.exp), money(totals.personalDed) + ' personal deductions', 'exp') +
			statCard('Taxable income', money(summary.taxableIncome), 'after deductions', 'net') +
			statCard('Income tax (est.)', money(summary.amount), summary.provinceName + ' + federal ' + summary.taxYearUsed, 'exp') +
			statCard('Documents', DB.docs.length, transactionSub, '') +
			statCard('Items found', acceptedSuggestionCount, 'accepted suggestions', '');
	}
	if (mode === 'corporation') {
		return statCard('Revenue', money(totals.bizInc), businessIncomeSourceCountLabel(), 'inc') +
			statCard('Expenses', money(totals.bizExp), acceptedTransactions.filter(function (t) { return t.type === 'expense'; }).length + ' expense tx', 'exp') +
			statCard('Net income', money(totals.bizNet), 'accounting profit', 'net') +
			statCard('Corporate tax (est.)', money(summary.amount), 'effective ' + pctText(summary.effectiveRate), 'exp') +
			statCard(st.taxLabel + ' net', money(gst.net), gst.net >= 0 ? 'you remit to CRA' : 'refund due back', gst.net >= 0 ? 'exp' : 'inc') +
			statCard('Documents', DB.docs.length, transactionSub, '');
	}
	if (mode === 'nonprofit') {
		return statCard('Revenue', money(totals.inc), money(summary.donations) + ' donations · ' + money(summary.grants) + ' grants', 'inc') +
			statCard('Expenses', money(totals.exp), acceptedTransactions.filter(function (t) { return t.type === 'expense'; }).length + ' expense tx', 'exp') +
			statCard(summary.surplus >= 0 ? 'Surplus' : 'Deficit', money(Math.abs(summary.surplus)), 'revenue − expenses', 'net') +
			statCard('GST/HST rebate (est.)', money(summary.rebate), summary.orgType === 'charity' ? '50% of federal part paid' : 'not eligible unless charity', '') +
			statCard('Documents', DB.docs.length, transactionSub, '') +
			statCard('Payroll records', DB.payroll.length, 'employee remittance summary', '');
	}
	// sole prop / default
	return statCard('Revenue', money(totals.bizInc), businessIncomeSourceCountLabel(), 'inc') +
		statCard('Expenses', money(totals.bizExp), acceptedTransactions.filter(function (t) { return t.type === 'expense'; }).length + ' expense tx', 'exp') +
		statCard('Net profit', money(totals.bizNet), summary.label + ': ' + money(summary.amount + (summary.cpp || 0)), 'net') +
		statCard((st.hst ? 'HST' : 'GST') + ' net', money(gst.net), gst.net >= 0 ? 'you remit to CRA' : 'refund due back', gst.net >= 0 ? 'exp' : 'inc') +
		statCard('Documents', DB.docs.length, transactionSub, '') +
		statCard('Deductions found', acceptedSuggestionCount, money(totals.deductible) + ' deductible', '');
}
function taxGlanceHtml() {
	var mode = currentMode();
	var totals = ledgerTotals();
	var gst = gstTotals();
	var st = salesTaxConfig();
	var summary = primaryTaxSummary();
	if (mode === 'corporation') {
		return '<div class="tax-tile"><div class="tt-label">Active business income</div><div class="tt-value">' + money(summary.activeIncome) + '</div><div class="tt-sub">from ledger</div></div>' +
			'<div class="tax-tile"><div class="tt-label">Taxable income</div><div class="tt-value">' + money(summary.taxable) + '</div><div class="tt-sub">incl. ' + money(summary.investmentIncome) + ' investment</div></div>' +
			'<div class="tax-tile tax"><div class="tt-label">Corporate tax (est.)</div><div class="tt-value">' + money(summary.amount) + '</div><div class="tt-sub">federal + ' + summary.provinceName + ' ' + summary.taxYearUsed + '</div></div>' +
			'<div class="tax-tile"><div class="tt-label">After-tax income</div><div class="tt-value">' + money(summary.afterTax) + '</div><div class="tt-sub">effective rate ' + pctText(summary.effectiveRate) + '</div></div>' +
			'<div class="tax-tile"><div class="tt-label">Retained earnings</div><div class="tt-value">' + money(summary.closingRetainedEarnings) + '</div><div class="tt-sub">closing estimate</div></div>' +
			'<div class="tax-tile tax"><div class="tt-label">Balance owing (est.)</div><div class="tt-value">' + money(summary.balanceOwing) + '</div><div class="tt-sub">after ' + money(summary.instalments) + ' instalments</div></div>' +
			'<div class="tax-glance-foot">Corporate tax estimate on ' + money(summary.taxable) + ' of income: <strong>' + money(summary.amount) + '</strong> · after tax: <strong>' + money(summary.afterTax) + '</strong> · planning estimate only</div>';
	}
	if (mode === 'nonprofit') {
		var pctProgram = summary.allocationTotal > 0 ? Math.round(summary.allocation.program / summary.allocationTotal * 100) : 0;
		return '<div class="tax-tile"><div class="tt-label">Revenue</div><div class="tt-value">' + money(summary.revenue) + '</div><div class="tt-sub">donations ' + money(summary.donations) + ' + grants ' + money(summary.grants) + '</div></div>' +
			'<div class="tax-tile"><div class="tt-label">Expenses</div><div class="tt-value">' + money(summary.expenses) + '</div><div class="tt-sub">program ' + pctProgram + '%</div></div>' +
			'<div class="tax-tile"><div class="tt-label">' + (summary.surplus >= 0 ? 'Surplus' : 'Deficit') + '</div><div class="tt-value">' + money(Math.abs(summary.surplus)) + '</div><div class="tt-sub">revenue − expenses</div></div>' +
			'<div class="tax-tile"><div class="tt-label">Federal ' + summary.taxLabel + ' paid</div><div class="tt-value">' + money(summary.federalGstPaid) + '</div><div class="tt-sub">on eligible expenses</div></div>' +
			'<div class="tax-tile tax"><div class="tt-label">GST/HST rebate (est.)</div><div class="tt-value">' + money(summary.rebate) + '</div><div class="tt-sub">' + (summary.orgType === 'charity' ? '50% charity rebate' : 'NPO — generally not eligible') + '</div></div>' +
			'<div class="tax-glance-foot">Income tax: non-profit organizations and registered charities are generally exempt on non-profit activities; file the applicable information return (T1044 / T3010). Planning estimate only.</div>';
	}
	// personal / sole prop
	var planLabel = summary.provinceCode === 'QC' ? 'QPP' : 'CPP';
	var taxTotal = summary.amount + (summary.cpp || 0);
	var toCra = taxTotal + Math.max(0, gst.net);
	var after = (mode === 'soleProp' ? totals.bizNet + summary.taxableIncome - (mode === 'soleProp' ? totals.bizNet : 0) : totals.personal - totals.personalDed) - taxTotal - gst.net;
	after = summary.taxableIncome - taxTotal - gst.net;
	var gstTile = ENTITY_TYPES[mode].hasGst
		? '<div class="tax-tile tax"><div class="tt-label">' + st.taxLabel + '</div><div class="tt-value">' + money(Math.abs(gst.net)) + '</div><div class="tt-sub">' + (gst.net >= 0 ? 'payable to CRA' : 'refund due back') + '</div></div>' +
			(st.provRate ? '<div class="tax-tile"><div class="tt-label">' + st.provLabel + ' paid</div><div class="tt-value">' + money(gst.pstPaid) + '</div><div class="tt-sub">expense — generally not recoverable</div></div>' : '')
		: '';
	return '<div class="tax-tile"><div class="tt-label">Total income</div><div class="tt-value">' + money(totals.inc) + '</div><div class="tt-sub">personal income + business revenue</div></div>' +
		'<div class="tax-tile"><div class="tt-label">Taxable income</div><div class="tt-value">' + money(summary.taxableIncome) + '</div><div class="tt-sub">after deductions</div></div>' +
		'<div class="tax-tile tax"><div class="tt-label">Income tax (est.)</div><div class="tt-value">' + money(taxTotal) + '</div><div class="tt-sub">' + (summary.cpp ? 'incl. ~' + planLabel + ' ' + money(summary.cpp) + ' · ' : '') + 'federal + ' + summary.provinceName + ' ' + summary.taxYearUsed + '</div></div>' +
		gstTile +
		'<div class="tax-glance-foot">Estimated total to CRA this year: <strong>' + money(toCra) + '</strong> · after tax &amp; ' + st.taxLabel + ': <strong>' + money(after) + '</strong> · planning estimate only</div>';
}
function taxDetailHtml() {
	var mode = currentMode();
	var summary = primaryTaxSummary();
	var gst = gstTotals();
	var st = salesTaxConfig();
	var payableSummary = estimatedTaxPayableSummary();
	var rows = '';
	if (mode === 'corporation') {
		rows = summary.breakdown.map(function (b) {
			return '<tr><td>' + esc(b.label) + '</td><td class="num">' + money(b.amount) + '</td></tr>';
		}).join('') +
			'<tr><td>Small business deduction income (federal / provincial)</td><td class="num">' + money(summary.estimatedTax.fedSbdIncome) + ' / ' + money(summary.estimatedTax.provSbdIncome) + '</td></tr>' +
			'<tr><td>Instalments paid</td><td class="num">−' + money(summary.instalments) + '</td></tr>' +
			'<tr><td><strong>Estimated balance owing</strong></td><td class="num"><strong>' + money(summary.balanceOwing) + '</strong></td></tr>' +
			'<tr><td>Closing retained earnings (est.)</td><td class="num">' + money(summary.closingRetainedEarnings) + '</td></tr>' +
			'<tr><td>' + esc(st.taxLabel) + ' collected / ITCs / net</td><td class="num">' + money(gst.collected) + ' / ' + money(gst.itc) + ' / ' + money(gst.net) + '</td></tr>';
	} else if (mode === 'nonprofit') {
		rows =
			'<tr><td>Revenue</td><td class="num">' + money(summary.revenue) + '</td></tr>' +
			'<tr><td>Donations received</td><td class="num">' + money(summary.donations) + '</td></tr>' +
			'<tr><td>Grants & funding</td><td class="num">' + money(summary.grants) + '</td></tr>' +
			'<tr><td>Expenses</td><td class="num">' + money(summary.expenses) + '</td></tr>' +
			'<tr><td>Program / administration / fundraising</td><td class="num">' + money(summary.allocation.program) + ' / ' + money(summary.allocation.admin) + ' / ' + money(summary.allocation.fundraising) + '</td></tr>' +
			'<tr><td>' + (summary.surplus >= 0 ? 'Surplus' : 'Deficit') + '</td><td class="num">' + money(summary.surplus) + '</td></tr>' +
			'<tr><td>Federal ' + summary.taxLabel + ' paid on expenses (est.)</td><td class="num">' + money(summary.federalGstPaid) + '</td></tr>' +
			'<tr><td><strong>GST/HST rebate estimate (' + (summary.orgType === 'charity' ? '50%' : 'NPO') + ')</strong></td><td class="num"><strong>' + money(summary.rebate) + '</strong></td></tr>';
	} else {
		rows = summary.breakdown.map(function (b) {
			return '<tr><td>' + esc(b.label) + '</td><td class="num">' + money(b.amount) + '</td></tr>';
		}).join('') +
			'<tr><td>GST/HST collected</td><td class="num">' + money(gst.collected) + '</td></tr>' +
			'<tr><td>GST/HST input tax credits</td><td class="num">−' + money(gst.itc) + '</td></tr>' +
			'<tr><td><strong>Net ' + st.taxLabel + ' ' + (gst.net >= 0 ? 'payable' : 'refund') + '</strong></td><td class="num"><strong>' + money(Math.abs(gst.net)) + '</strong></td></tr>' +
			(st.provRate ? '<tr><td>' + st.provName + ' paid (expense)</td><td class="num">' + money(gst.pstPaid) + '</td></tr>' : '');
	}
	return '<div class="modal-title">💵 Tax &amp; ' + esc(st.taxLabel) + ' breakdown — ' + esc(DB.profile.taxYear) + '</div>' +
		'<div class="tax-detail-total"><div><div class="tdt-label">Estimated tax to pay</div><div class="tdt-sub">' + esc(payableSummary.basisText) + '</div></div><div class="tdt-value">' + money(payableSummary.totalPayable) + '</div></div>' +
		'<div class="table-wrap"><table class="data-table"><tr><th>Item</th><th class="num">Amount</th></tr>' + rows + '</table></div>' +
		'<p class="muted" style="margin-top:12px">' + esc(summary.note || 'Planning estimate only — verify with an accountant.') + '</p>' +
		'<div class="modal-actions"><button class="btn" onclick="closeModal()">Close</button></div>';
}
function openTaxDetail() {
	openModal(taxDetailHtml());
}
function taxYearOfDocument(doc) {
	var meta = (doc && doc.meta) || {};
	return parseInt(meta.periodYear, 10) || parseInt(meta.taxYear, 10) || 0;
}
function statementDocMatchesTaxYear(doc, taxYear) {
	var documentYear = taxYearOfDocument(doc);
	return !documentYear || documentYear === parseInt(taxYear, 10);
}
function statementCoveredMonths(doc) {
	var meta = (doc && doc.meta) || {};
	var covered = {};
	function markMonth(monthValue) {
		var month = parseInt(monthValue, 10);
		if (month >= 1 && month <= 12) covered[month] = true;
	}
	if (meta.periodType === 'fullYear') {
		for (var month = 1; month <= 12; month++) markMonth(month);
	} else if (meta.periodType === 'multiMonth') {
		(meta.periodMonths || []).forEach(markMonth);
	} else if (meta.periodType === 'singleMonth') {
		markMonth(meta.periodMonth);
		if (!Object.keys(covered).length && Array.isArray(meta.periodMonths) && meta.periodMonths.length) markMonth(meta.periodMonths[0]);
	} else if (Array.isArray(meta.periodMonths) && meta.periodMonths.length) {
		meta.periodMonths.forEach(markMonth);
	} else if (meta.periodMonth) {
		markMonth(meta.periodMonth);
	} else if (Array.isArray(meta.sheetMonthMappings) && meta.sheetMonthMappings.length) {
		var includesAllMonths = false;
		meta.sheetMonthMappings.forEach(function (mapping) {
			if (!mapping || !mapping.include) return;
			if (mapping.month >= 1 && mapping.month <= 12) markMonth(mapping.month);
			else includesAllMonths = true;
		});
		if (includesAllMonths) for (var allMonth = 1; allMonth <= 12; allMonth++) markMonth(allMonth);
	}
	return Object.keys(covered).map(Number).sort(function (left, right) { return left - right; });
}
function bankStatementCoverage() {
	var taxYear = parseInt(DB.profile.taxYear, 10) || new Date().getFullYear();
	var allBankDocuments = DB.docs.filter(function (doc) { return normalizeDocKind(doc.kind) === 'bank-statement'; });
	var relevantDocuments = allBankDocuments.filter(function (doc) { return statementDocMatchesTaxYear(doc, taxYear); });
	var coveredMap = {};
	relevantDocuments.forEach(function (doc) {
		statementCoveredMonths(doc).forEach(function (month) { coveredMap[month] = true; });
	});
	var months = Object.keys(coveredMap).map(Number).sort(function (left, right) { return left - right; });
	return {
		taxYear: taxYear,
		documentCount: relevantDocuments.length,
		totalBankDocuments: allBankDocuments.length,
		months: months,
		coveredCount: months.length,
		coveragePercent: Math.min(100, Math.round(months.length / 12 * 100)),
		fullYear: months.length >= 12
	};
}
function transactionReviewProgress() {
	var total = DB.transactions.length;
	var pending = pendingTransactions().length;
	var reviewed = total - pending;
	return {
		total: total, pending: pending, reviewed: reviewed,
		ratio: total ? reviewed / total : 0,
		done: total > 0 && pending === 0,
		detail: total === 0 ? 'No transactions imported yet' : (pending > 0 ? pending + ' of ' + total + ' transaction' + (total === 1 ? '' : 's') + ' still pending review' : total + ' transaction' + (total === 1 ? '' : 's') + ' reviewed (accepted or ignored)')
	};
}
function acceptedIncomeEvidenceProgress(mode) {
	var acceptedIncome = activeTransactions().filter(function (transaction) { return transaction.type === 'income'; });
	var pendingCount = pendingTransactions().length;
	var taxYear = parseInt(DB.profile.taxYear, 10);
	var taxSlipDocuments = DB.docs.filter(function (doc) {
		return normalizeDocKind(doc.kind) === 't4' && (!taxYearOfDocument(doc) || taxYearOfDocument(doc) === taxYear);
	});
	if (!acceptedIncome.length) {
		if (pendingCount > 0) return { total: 0, supported: 0, ratio: 0, done: false, detail: 'Review pending transactions before checking income evidence' };
		if (DB.transactions.length > 0) return { total: 0, supported: 0, ratio: 1, done: true, detail: 'No accepted income transactions' };
		return { total: 0, supported: 0, ratio: 0, done: false, detail: 'No transactions imported yet' };
	}
	var supportedCount = acceptedIncome.filter(function (transaction) {
		return transactionHasEvidence(transaction) || (mode === 'personal' && taxSlipDocuments.length > 0);
	}).length;
	return {
		total: acceptedIncome.length, supported: supportedCount,
		ratio: supportedCount / acceptedIncome.length,
		done: supportedCount === acceptedIncome.length,
		detail: supportedCount + ' of ' + acceptedIncome.length + ' accepted income transaction' + (acceptedIncome.length === 1 ? ' has ' : ' have ') + (mode === 'personal' ? 'slips or evidence' : 'invoice / evidence') + (supportedCount < acceptedIncome.length ? ' — attach evidence to the rest' : '')
	};
}
function acceptedExpenseEvidenceProgress() {
	var acceptedExpenses = activeTransactions().filter(function (transaction) { return transaction.type === 'expense'; });
	if (!acceptedExpenses.length) return { total: 0, withEvidence: 0, ratio: 0, percent: 0, done: false, detail: 'No accepted expense transactions yet' };
	var withEvidence = acceptedExpenses.filter(transactionHasEvidence).length;
	var percent = Math.round(withEvidence / acceptedExpenses.length * 100);
	return {
		total: acceptedExpenses.length, withEvidence: withEvidence,
		ratio: withEvidence / acceptedExpenses.length, percent: percent,
		done: withEvidence === acceptedExpenses.length,
		detail: withEvidence + ' of ' + acceptedExpenses.length + ' accepted expense transaction' + (acceptedExpenses.length === 1 ? ' has' : ' have') + ' a bill or receipt (' + percent + '%)' + (withEvidence < acceptedExpenses.length ? ' — optional, does not block readiness' : '')
	};
}
function requiredTaxDocumentsProgress(mode) {
	var taxYear = parseInt(DB.profile.taxYear, 10);
	var requirements = [];
	var taxSlipDocuments = DB.docs.filter(function (doc) {
		return normalizeDocKind(doc.kind) === 't4' && (!taxYearOfDocument(doc) || taxYearOfDocument(doc) === taxYear);
	});
	var annualIncomeFromProfile = num(DB.profile.employmentIncome) + num(DB.profile.otherIncome);
	var employmentOrInvestmentTransactions = activeTransactions().filter(function (transaction) {
		return transaction.type === 'income' && ['employmentIncome', 'interestIncome', 'otherIncome'].indexOf(transaction.category) > -1;
	}).length;
	if ((mode === 'personal' || mode === 'soleProp') && (annualIncomeFromProfile > 0 || employmentOrInvestmentTransactions > 0)) {
		requirements.push({
			label: 'T4 / T5 tax slips',
			done: taxSlipDocuments.length > 0,
			detail: taxSlipDocuments.length ? taxSlipDocuments.length + ' tax slip document' + (taxSlipDocuments.length === 1 ? '' : 's') + ' uploaded' : 'Upload T4/T5 slips in the Tax slips & notices tab'
		});
	}
	if (mode === 'nonprofit') {
		var donationTransactions = activeTransactions().filter(function (transaction) { return transaction.type === 'income' && transaction.category === 'donationsReceived'; }).length;
		if (donationTransactions > 0) {
			var donationReceipts = DB.docs.filter(function (doc) { return normalizeDocKind(doc.kind) === 'donation-receipt'; }).length;
			requirements.push({
				label: 'Official donation receipts',
				done: donationReceipts > 0,
				detail: donationReceipts ? donationReceipts + ' donation receipt' + (donationReceipts === 1 ? '' : 's') + ' uploaded' : 'Upload donation receipts in the Donation receipts tab'
			});
		}
	}
	if (mode === 'corporation') {
		requirements.push({
			label: 'Corporate filing profile',
			done: !!(DB.corp && DB.corp.isCcpc && DB.corp.sbdEligible && DB.profile.industry),
			detail: 'CCPC / SBD eligibility and industry set in Corporate tax'
		});
	}
	if (!requirements.length) return { requirements: [], done: true, ratio: 1, detail: 'No extra tax slips detected from loaded data' };
	var missingRequirements = requirements.filter(function (requirement) { return !requirement.done; });
	var doneCount = requirements.length - missingRequirements.length;
	return {
		requirements: requirements,
		done: missingRequirements.length === 0,
		ratio: doneCount / requirements.length,
		detail: missingRequirements.length
			? 'Needs: ' + missingRequirements.map(function (requirement) { return requirement.label + ' (' + requirement.detail + ')'; }).join(' · ') + ' — ' + doneCount + ' of ' + requirements.length + ' ready'
			: requirements.map(function (requirement) { return requirement.label + ' (' + requirement.detail + ')'; }).join(' · ')
	};
}
function profileReadinessProgress() {
	var info = modeInfo();
	var profileComplete = !!(DB.profile.setupComplete && DB.profile.country && DB.profile.province && DB.profile.entityType && DB.profile.taxYear);
	var gstFieldValid = !info.hasGst || DB.profile.gstRegistered === 'yes' || DB.profile.gstRegistered === 'no';
	var done = profileComplete && gstFieldValid;
	return {
		done: done,
		ratio: done ? 1 : 0,
		detail: done
			? 'Country, province, tax year, filing type' + (info.hasGst ? ' and GST/HST registration' : '') + ' saved'
			: 'Complete the setup details in Settings'
	};
}
function expenseOpportunityReviewProgress(mode) {
	var applicableCandidates = builtInExpenseCandidatesForMode(mode).filter(builtInExpenseCandidateApplicable);
	var pendingCount = applicableCandidates.filter(function (candidate) {
		var existing = DB.suggestions.find(function (suggestion) { return suggestion.id === candidate.id; });
		return !existing || existing.status === 'pending';
	}).length;
	var reviewedCount = applicableCandidates.length - pendingCount;
	if (!applicableCandidates.length) return { total: 0, pending: 0, reviewed: 0, ratio: 1, done: true, detail: 'No common expense gaps detected' };
	return {
		total: applicableCandidates.length, pending: pendingCount, reviewed: reviewedCount,
		ratio: reviewedCount / applicableCandidates.length,
		done: pendingCount === 0,
		detail: pendingCount
			? pendingCount + ' suggested expense opportunit' + (pendingCount === 1 ? 'y' : 'ies') + ' to review or mark not applicable'
			: 'All ' + applicableCandidates.length + ' suggested expense opportunities reviewed'
	};
}
function readiness() {
	ensureBuiltInSuggestions();
	var mode = currentMode();
	var coverage = bankStatementCoverage();
	var transactionReview = transactionReviewProgress();
	var incomeEvidence = acceptedIncomeEvidenceProgress(mode);
	var requiredTaxDocuments = requiredTaxDocumentsProgress(mode);
	var profileProgress = profileReadinessProgress();
	var opportunityReview = expenseOpportunityReviewProgress(mode);
	var expenseEvidence = acceptedExpenseEvidenceProgress();
	var blocked = coverage.documentCount === 0;
	var items = [
		{
			id: 'bank-coverage', label: 'Full-year bank statement coverage', weight: 25,
			done: coverage.fullYear && coverage.documentCount > 0,
			ratio: coverage.documentCount > 0 ? Math.min(1, coverage.coveredCount / 12) : 0,
			detail: coverage.documentCount === 0
				? (coverage.totalBankDocuments ? 'No bank statement for ' + coverage.taxYear + ' — upload this year\'s statement' : 'Upload at least one full-year bank statement (or monthly statements covering all 12 months)')
				: coverage.coveredCount + ' of 12 months covered (' + coverage.documentCount + ' bank statement' + (coverage.documentCount === 1 ? '' : 's') + ')' + (coverage.fullYear ? '' : ' — upload the remaining months')
		},
		{ id: 'transaction-review', label: 'All transactions reviewed', weight: 20, done: transactionReview.done, ratio: transactionReview.ratio, detail: transactionReview.detail },
		{ id: 'income-evidence', label: 'Accepted income has invoices / evidence', weight: 25, done: incomeEvidence.done, ratio: incomeEvidence.ratio, detail: incomeEvidence.detail },
		{ id: 'required-documents', label: 'Required tax slips & documents', weight: 15, done: requiredTaxDocuments.done, ratio: requiredTaxDocuments.ratio, detail: requiredTaxDocuments.detail },
		{ id: 'profile', label: 'Profile & filing details complete', weight: 10, done: profileProgress.done, ratio: profileProgress.ratio, detail: profileProgress.detail },
		{ id: 'expense-opportunities', label: 'Expense & deduction opportunities reviewed', weight: 5, done: opportunityReview.done, ratio: opportunityReview.ratio, detail: opportunityReview.detail }
	];
	var optionalItems = [{
		label: 'Accepted expenses with bills/receipts',
		detail: expenseEvidence.detail,
		percent: expenseEvidence.percent,
		done: expenseEvidence.done
	}];
	var totalEarned = 0;
	items.forEach(function (item) {
		if (item.id !== 'bank-coverage' && blocked) item.waiting = true;
		totalEarned += item.weight * Math.max(0, Math.min(1, item.ratio));
	});
	var allRequiredDone = items.every(function (item) { return item.done; });
	var percent = blocked ? 0 : Math.max(0, Math.min(allRequiredDone ? 100 : 99, Math.round(totalEarned)));
	var message = blocked
		? 'Readiness is 0% until a bank statement is loaded. Start here: upload a full-year bank statement (or monthly statements covering all 12 months).'
		: (allRequiredDone ? 'All required readiness checks are complete. Optional expense bills and receipts do not block readiness.' : 'Required items are weighted to 100%. Missing expense bills are optional and do not reduce this percentage.');
	return { pct: percent, items: items, optionalItems: optionalItems, blocked: blocked, message: message, totalEarned: totalEarned };
}function dashboardActionsHtml() {
	var mode = currentMode();
	var actions = actionBtn('1️⃣', 'Set up your profile, province & GST', 'settings');
	actions += actionBtn('2️⃣', 'Add documents — statements & invoices', 'documents');
	actions += actionBtn('3️⃣', 'Review the transaction ledger', 'transactions');
	if (mode === 'corporation') {
		actions += actionBtn('4️⃣', 'Corporate tax & owner compensation', 'corporate');
		actions += actionBtn('5️⃣', 'Payroll & remittances', 'payroll');
		actions += actionBtn('🧾', 'GST / HST and reports', 'gst');
	} else if (mode === 'nonprofit') {
		actions += actionBtn('4️⃣', 'Non-profit summary & allocation', 'nonprofit');
		actions += actionBtn('5️⃣', 'Compliance finder & checklist', 'finder');
		actions += actionBtn('🧾', 'GST / HST rebate & reports', 'gst');
	} else {
		actions += actionBtn('4️⃣', mode === 'personal' ? 'Find more credits & deductions' : 'Find more deductions', 'finder');
		actions += actionBtn('5️⃣', mode === 'personal' ? 'Tax Saver simulator' : 'GST / HST and reports', mode === 'personal' ? 'saver' : 'gst');
		if (mode === 'soleProp') actions += actionBtn('👥', 'Payroll & remittances', 'payroll');
	}
	actions += actionBtn('🤖', 'Ask the Tax Assistant anything', 'assistant');
	return actions;
}
function renderDashboard() {
	var totals = ledgerTotals();
	var summary = primaryTaxSummary();
	var stats = el('dash-stats');
	if (stats) stats.innerHTML = dashboardStatsHtml();
	var payableBox = el('dash-tax-payable');
	if (payableBox) payableBox.innerHTML = taxPayableBannerHtml();
	var tg = el('dash-tax-glance');
	if (tg) tg.innerHTML = taxGlanceHtml();
	var r = readiness();
	var pct = el('dash-readiness-pct'); if (pct) pct.textContent = r.pct + '%';
	var bar = el('dash-readiness-bar'); if (bar) bar.style.width = r.pct + '%';
	var ri = el('dash-readiness-items');
	if (ri) {
		var readinessHtml = r.message ? '<div class="' + (r.blocked ? 'readiness-gate' : 'readiness-note') + '">' + esc(r.message) + '</div>' : '';
		readinessHtml += r.items.map(function (item) {
			var itemClass = 'readiness-item' + (item.done ? ' done' : (item.ratio > 0 ? ' partial' : '')) + (item.waiting ? ' waiting' : '');
			var icon = item.done && !item.waiting ? '✔' : (item.waiting ? '⏸' : (item.ratio > 0 ? '◐' : '◌'));
			return '<div class="' + itemClass + '">' +
				'<span class="ri-icon">' + icon + '</span>' +
				'<div class="ri-body">' +
					'<div class="ri-label"><span>' + esc(item.label) + '</span><span class="ri-weight">' + item.weight + '%</span></div>' +
					'<div class="ri-detail">' + esc(item.detail) + '</div>' +
				'</div>' +
			'</div>';
		}).join('');
		if (r.optionalItems && r.optionalItems.length) {
			readinessHtml += '<div class="readiness-optional-head">Optional - not included in the readiness %</div>' +
				r.optionalItems.map(function (item) {
					return '<div class="readiness-item optional' + (item.done ? ' done' : '') + '">' +
						'<span class="ri-icon">' + (item.done ? '✔' : '○') + '</span>' +
						'<div class="ri-body">' +
							'<div class="ri-label"><span>' + esc(item.label) + '</span><span class="ri-weight">' + (item.percent || 0) + '%</span></div>' +
							'<div class="ri-detail">' + esc(item.detail) + '</div>' +
						'</div>' +
					'</div>';
				}).join('');
		}
		ri.innerHTML = readinessHtml;
	}
	var cl = el('dash-checklist');
	if (cl) {
		var items = DB.checklist.slice(0, 10);
		cl.innerHTML = items.length
			? items.map(function (c) {
				return '<div class="checklist-row' + (c.done ? ' done' : '') + '" onclick="toggleChecklist(\'' + c.id + '\')">' +
					'<span class="ri-icon">' + (c.done ? '✅' : '⬜') + '</span><span class="ck-text">' + esc(c.label) + '</span></div>';
			}).join('')
			: '<div class="muted">No checklist items yet.</div>';
	}
	var ac = el('dash-actions');
	if (ac) ac.innerHTML = dashboardActionsHtml();
	var act = el('dash-activity');
	if (act) {
		act.innerHTML = DB.activity.length
			? DB.activity.slice(0, 12).map(function (a) {
				return '<div class="activity-item"><span class="at-time">' + relTime(a.t) + '</span><span>' + esc(a.text) + '</span></div>';
			}).join('')
			: '<div class="muted">No activity yet — start by uploading your first bank statement.</div>';
	}
	var fa = el('dash-finder-alert');
	if (fa) {
		var n = pendingVisibleSuggestions().length;
		fa.style.display = n ? '' : 'none';
		var fn = el('dash-finder-alert-n'); if (fn) fn.textContent = n;
	}
}

/* ══ Documents renderer ══ */
function renderDocuments() {
	var tbody = el('docs-tbody');
	if (!tbody) return;
	var mode = currentMode();
	// Hide tabs that don't belong to this mode and keep the active tab valid
	var visibleKinds = Object.keys(DOC_KINDS).filter(function (key) { return docKindVisibleInMode(DOC_KINDS[key].id, mode); });
	qsa('.docs-tab').forEach(function (tab) {
		var kind = normalizeDocKind(tab.getAttribute('data-kind'));
		var visible = docKindVisibleInMode(kind, mode);
		tab.classList.toggle('mode-hidden', !visible);
	});
	_docsTab = normalizeDocKind(_docsTab);
	if (!docKindVisibleInMode(_docsTab, mode)) {
		_docsTab = visibleKinds.length ? DOC_KINDS[visibleKinds[0]].id : 'other';
	}
	var ki = docKindInfo(_docsTab);
	qsa('.docs-tab').forEach(function (t) { t.classList.toggle('active', normalizeDocKind(t.getAttribute('data-kind')) === _docsTab); });
	var title = el('docs-tab-title');
	if (title) title.textContent = ki.icon + ' ' + ki.plural;
	var sub = el('docs-tab-sub');
	if (sub) sub.textContent = ki.guidance;
	var addBtn = el('btn-upload-tab');
	if (addBtn) addBtn.textContent = ki.addLabel;
	var dzSub = el('doc-dropzone-sub');
	if (dzSub) dzSub.textContent = 'Dropped files are added to ' + ki.plural.toLowerCase();
	updateDocTabCounts();
	var isEvidenceTab = isEvidenceOnlyDocKind(_docsTab);
	var bulkUploadButton = el('btn-bulk-upload');
	if (bulkUploadButton) {
		bulkUploadButton.style.display = isEvidenceTab ? '' : 'none';
		if (isEvidenceTab) bulkUploadButton.textContent = '📚 Bulk upload ' + evidenceDocumentNouns(_docsTab).plural;
	}
	var docsTaxGuide = el('docs-tax-guide');
	if (docsTaxGuide) docsTaxGuide.style.display = _docsTab === 'invoice-sent' ? 'flex' : 'none';
	var docsTable = el('docs-table');
	if (docsTable) docsTable.className = 'data-table' + (isEvidenceTab ? ' docs-finance-table' : '');
	var docsHead = el('docs-thead');
	if (docsHead) {
		if (isEvidenceTab) {
			var dateHeader = (_docsTab === 'invoice-sent' || _docsTab === 'invoice-paid') ? 'Invoice date' : (_docsTab === 'receipt' ? 'Receipt date' : (_docsTab === 'donation-receipt' ? 'Donation date' : 'Document date'));
			docsHead.innerHTML = '<tr>' +
				'<th>' + esc(dateHeader) + '</th>' +
				'<th>' + esc(evidenceReviewPartyLabel(_docsTab)) + '</th>' +
				'<th class="num">Regular (before tax)</th>' +
				'<th class="num">Tax</th>' +
				'<th class="num">Grand total</th>' +
				'<th>Status</th>' +
				'<th>Actions</th>' +
			'</tr>';
		} else {
			docsHead.innerHTML = '<tr>' +
				'<th>' + (normalizeDocKind(_docsTab) === 'bank-statement' ? 'Statement' : 'Document') + '</th>' +
				'<th>Status</th>' +
				'<th class="num">Tx / link</th>' +
				'<th>Actions</th>' +
			'</tr>';
		}
	}
	var rows = DB.docs.filter(function (d) { return normalizeDocKind(d.kind) === _docsTab; });
	var hasRows = rows.length > 0;
	var queuedRows = isEvidenceTab ? rows.filter(isEvidenceDocumentQueued) : [];
	var queueBar = el('docs-queue-bar');
	if (queueBar) {
		if (isEvidenceTab && queuedRows.length) {
			var queueNouns = evidenceDocumentNouns(_docsTab);
			queueBar.style.display = 'flex';
			queueBar.innerHTML = '<div class="docs-queue-text"><strong>📥 ' + queuedRows.length + ' ' + esc(queuedRows.length === 1 ? queueNouns.singular : queueNouns.plural) + ' queued — review later</strong>' +
				'<span>Files are saved but not counted yet. Click Review to confirm the tax fields (AI pre-fills them when available). Matching a bank payment is optional for tax preparation.</span></div>' +
				'<div class="docs-queue-actions"><button type="button" class="btn btn-primary btn-sm" onclick="reviewNextQueuedEvidenceDocument(\'' + esc(_docsTab) + '\')">▶ Review next</button></div>';
		} else {
			queueBar.style.display = 'none';
			queueBar.innerHTML = '';
		}
	}
	var dropzoneNode = el('doc-dropzone');
	if (dropzoneNode) dropzoneNode.style.display = hasRows ? 'none' : '';
	var compactUploadNode = el('docs-compact-upload');
	if (compactUploadNode) compactUploadNode.style.display = hasRows ? 'flex' : 'none';
	if (el('docs-compact-title')) el('docs-compact-title').textContent = 'Add another ' + ki.label.toLowerCase();
	if (el('docs-compact-sub')) el('docs-compact-sub').textContent = hasRows ? ki.plural + ' loaded below - add another file without the large upload area.' : '';
	if (el('btn-upload-compact')) el('btn-upload-compact').textContent = ki.addLabel;
	tbody.innerHTML = rows.length ? rows.map(function (d) {
		var statusBadge = docStatusBadge(d);
		var isEvidenceDoc = isEvidenceOnlyDocKind(d.kind);
		var linkedTransactions = isEvidenceDoc ? transactionsLinkedToDoc(d.id) : [];
		var docSummary = isEvidenceDoc ? evidenceDocumentAllocationSummary(d) : null;
		var varianceWarning = isEvidenceDoc ? evidenceDocumentVarianceWarning(d) : null;
		var evidenceStatus = '';
		if (isEvidenceDoc) {
			if (isEvidenceDocumentQueued(d)) {
				evidenceStatus = '';
			} else if (!linkedTransactions.length) {
				evidenceStatus = normalizeDocKind(d.kind) === 'invoice-sent'
					? '<span class="badge">Payment match optional</span>'
					: '<span class="badge warn">Awaiting match</span>';
			} else if (docSummary.isPartial) {
				evidenceStatus = '<span class="badge warn">◐ Partial' + (docSummary.amountKnown ? ' · ' + money(docSummary.open) + ' open' : '') + '</span>';
			} else {
				evidenceStatus = '<span class="badge ok">🔗 Matched</span>';
			}
			if (varianceWarning) evidenceStatus += ' <span class="badge warn">⚠ ' + esc(varianceWarning.badge) + '</span>';
			if (isInvoiceRevenueDocument(d)) evidenceStatus += ' <span class="badge ok" title="Counted once as revenue; matched payments are settlements and are not added again.">💰 Revenue counted</span>';
		}
		var actionsHtml = '';
		if (isEvidenceDoc) {
			if (isEvidenceDocumentQueued(d)) {
				actionsHtml += '<button class="btn btn-outline btn-sm" title="Extract AI details and open the review form" onclick="reviewQueuedEvidenceDocument(\'' + d.id + '\')">▶ Review</button>';
				actionsHtml += '<button class="btn btn-ghost btn-sm" title="Enter or fix details manually" onclick="openEvidenceDetailsModal(\'' + d.id + '\')">✏️ Edit</button>';
			} else {
				if (!linkedTransactions.length) {
					var optionalInvoiceMatch = normalizeDocKind(d.kind) === 'invoice-sent';
					actionsHtml += '<button class="btn ' + (optionalInvoiceMatch ? 'btn-ghost' : 'btn-outline') + ' btn-sm doc-match-btn" title="' + (optionalInvoiceMatch ? 'Optional bookkeeping verification - invoice revenue already counts once after review' : 'Find the matching bank transaction') + '" onclick="openInvoiceMatchModal(\'' + d.id + '\')">🔍 Find match</button>';
				}
				if (linkedTransactions.length && docSummary.isPartial) actionsHtml += '<button class="btn btn-outline btn-sm doc-match-btn" title="Add another partial payment to this open balance" onclick="openInvoiceMatchModal(\'' + d.id + '\')">➕ Add payment</button>';
				if (linkedTransactions.length) actionsHtml += '<button class="btn btn-ghost btn-sm" title="Split or adjust invoice and payment allocations" onclick="openAllocationModal(\'document\',\'' + d.id + '\')">⚖️ Split</button>';
				actionsHtml += '<button class="btn btn-ghost btn-sm" title="Review or fix extracted invoice details" onclick="openEvidenceDetailsModal(\'' + d.id + '\')">✏️ Edit</button>';
			}
		}
		if (normalizeDocKind(d.kind) === 'bank-statement' && d.extracted) actionsHtml += '<button class="btn btn-ghost btn-sm doc-preview-btn" title="Preview statement as a table" onclick="openDocViewer(\'' + d.id + '\')">📊 Preview</button>';
		else if (d.extracted || /\.pdf$/i.test(d.name || '') || /application\/pdf/i.test(d.type || '')) actionsHtml += '<button class="icon-btn" title="View document" onclick="openDocViewer(\'' + d.id + '\')">👁</button>';
		if (!isEvidenceDocumentQueued(d) && d.status !== 'analyzed') actionsHtml += '<button class="icon-btn" title="Analyze with AI" onclick="analyzeDoc(\'' + d.id + '\')">🤖</button>';
		actionsHtml += '<button class="icon-btn danger" title="Remove" onclick="removeDoc(\'' + d.id + '\')">✕</button>';
		if (isEvidenceDoc) {
			var evidence = d.evidence || {};
			var docDate = evidenceDocDate(d);
			var partyName = evidenceListPartyName(d);
			var partyLabel = evidenceReviewPartyLabel(d.kind);
			var reference = evidence.invoiceNumber || (d.meta && d.meta.reference) || '';
			var amountTotal = evidenceDocAmount(d);
			var taxInfo = evidenceDocumentTaxInfo(d);
			var subtotalValue = evidence.subtotal != null && evidence.subtotal !== '' ? numOrNull(evidence.subtotal) : null;
			if (subtotalValue == null && amountTotal > 0) subtotalValue = taxInfo.hasTax ? Math.max(0, round2(amountTotal - taxInfo.total)) : amountTotal;
			var paymentSub = '';
			if (!isEvidenceDocumentQueued(d)) {
				if (docSummary && docSummary.hasLinks && docSummary.amountKnown) {
					paymentSub = docSummary.isPartial ? money(docSummary.open) + ' open · ' + money(docSummary.paid) + ' paid' : 'Fully paid · ' + money(docSummary.paid) + ' paid';
				} else if (!linkedTransactions.length) {
					paymentSub = normalizeDocKind(d.kind) === 'invoice-sent' ? 'Matching optional for tax prep' : 'No payment matched yet';
				}
			}
			var partyMetaParts = [];
			if (reference) partyMetaParts.push('#' + esc(reference));
			partyMetaParts.push('<span class="doc-fin-file">📄 ' + esc(d.name) + '</span>');
			var evidenceStatusHtml = isEvidenceDocumentQueued(d)
				? statusBadge
				: ((d.status !== 'analyzed' ? statusBadge + ' ' : '') + evidenceStatus);
			return '<tr>' +
				'<td class="doc-fin-date-cell"><div class="doc-fin-date">' + (docDate ? esc(fmtDate(docDate)) : '<span class="muted">—</span>') + '</div>' + (!docDate && !isEvidenceDocumentQueued(d) ? '<div class="doc-fin-warn">Date missing</div>' : '') + '</td>' +
				'<td class="doc-fin-party-cell"><div class="doc-fin-party">' + (partyName ? esc(partyName) : (isEvidenceDocumentQueued(d) ? '<span class="muted">Not reviewed yet</span>' : '<span class="muted">' + esc(partyLabel) + ' not captured</span>')) + '</div>' +
					'<div class="doc-fin-sub">' + partyMetaParts.join(' · ') + '</div>' +
					(d.notes ? '<div class="doc-fin-note">' + esc(d.notes) + '</div>' : '') + '</td>' +
				'<td class="num doc-fin-money-cell"><div class="doc-fin-amount">' + (subtotalValue != null ? money(subtotalValue) : '<span class="muted">—</span>') + '</div></td>' +
				'<td class="num doc-fin-money-cell">' + evidenceDocumentTaxCellHtml(d) + '</td>' +
				'<td class="num doc-fin-total-cell"><div class="doc-fin-total">' + (amountTotal > 0 ? money(amountTotal) : '<span class="muted">—</span>') + '</div>' + (paymentSub ? '<div class="doc-fin-sub">' + esc(paymentSub) + '</div>' : '') + '</td>' +
				'<td class="doc-fin-status-cell">' + evidenceStatusHtml + '</td>' +
				'<td><div class="doc-actions">' + actionsHtml + '</div></td>' +
			'</tr>';
		}
		var docMetaText = docMetaLine(d);
		var documentPrimary = docMetaText || d.name;
		return '<tr>' +
			'<td><div class="doc-fin-party">' + esc(documentPrimary) + '</div>' +
				(docMetaText ? '<div class="doc-fin-sub"><span class="doc-fin-file">📄 ' + esc(d.name) + '</span></div>' : '') +
				(d.notes ? '<div class="doc-fin-note">' + esc(d.notes) + '</div>' : '') + '</td>' +
			'<td>' + statusBadge + '</td>' +
			'<td class="num">' + (d.txCount || 0) + '</td>' +
			'<td><div class="doc-actions">' + actionsHtml + '</div></td>' +
		'</tr>';
	}).join('') : '<tr class="empty-row"><td colspan="' + (isEvidenceTab ? 7 : 4) + '">No ' + ki.plural.toLowerCase() + ' yet — click "' + ki.addLabel + '" to add your first file.</td></tr>';
}
function updateDocTabCounts() {
	Object.keys(DOC_KINDS).forEach(function (key) {
		var info = DOC_KINDS[key];
		var countElement = el('dt-count-' + info.countId);
		if (countElement) {
			countElement.textContent = DB.docs.filter(function (d) { return normalizeDocKind(d.kind) === info.id; }).length;
		}
	});
}
function docStatusBadge(d) {
	if (isEvidenceDocumentQueued(d)) {
		if (d.status === 'error') return '<span class="badge warn">⚠ ' + esc((d.notes || 'error').slice(0, 40)) + '</span>';
		if (d.status === 'analyzed') return '<span class="badge warn">📥 Review pending</span>';
		return '<span class="badge warn">📥 Queued — review later</span>';
	}
	if (d.status === 'analyzed') return '<span class="badge ok">✓ Analyzed</span>';
	if (d.status === 'error') return '<span class="badge warn">⚠ ' + esc((d.notes || 'error').slice(0, 40)) + '</span>';
	if (d.status === 'extracted') return '<span class="badge src-ai">Extracted — ready</span>';
	return '<span class="badge">Uploaded</span>';
}
function openDocInNewTab(docId) {
	var doc = DB.docs.find(function (item) { return item.id === docId; });
	if (!doc || !doc.url) { notify('The original file link is not available.', 'info'); return; }
	if (typeof tool.openUrl === 'function') tool.openUrl(doc.url);
	else notify('Opening external files is not enabled for this field.', 'warning');
}
function renderDocPdfPreview(docId) {
	var doc = DB.docs.find(function (item) { return item.id === docId; });
	var pagesContainer = el('pdf-preview-pages');
	var statusNode = el('pdf-preview-status');
	if (!doc || !pagesContainer) return;
	var token = ++_pdfPreviewRequestId;
	function showFallback(message) {
		if (token !== _pdfPreviewRequestId) return;
		if (statusNode) statusNode.textContent = 'PDF preview unavailable';
		if (pagesContainer) {
			pagesContainer.innerHTML = '<div class="pdf-preview-fallback">' + esc(message) +
				'<br><button type="button" class="btn btn-outline btn-sm" onclick="openDocInNewTab(\'' + doc.id + '\')">↗ Open PDF in new tab</button></div>';
		}
	}
	if (!pdfToolsAvailable()) {
		showFallback('PDF preview is not available in this field. Turn on the browser-side PDF tools setting, or open the PDF in a new tab.');
		return;
	}
	pagesContainer.innerHTML = '<div class="pdf-preview-loading">Loading PDF preview…</div>';
	if (statusNode) statusNode.textContent = 'Loading PDF…';
	loadPdfSource(doc, function (loadError, source) {
		if (token !== _pdfPreviewRequestId) return;
		if (loadError || !source) { showFallback('The PDF file could not be loaded for preview.'); return; }
		try {
			tool.pdf.pageCount(pdfSourceForCall(source), function (countError, pageCount) {
				if (token !== _pdfPreviewRequestId) return;
				if (countError || !pageCount) { showFallback('This PDF could not be read for preview.'); return; }
				var maxPages = Math.min(pageCount, PDF_PREVIEW_PAGE_LIMIT);
				if (statusNode) statusNode.textContent = 'Rendering ' + (maxPages === 1 ? 'page 1' : 'pages 1-' + maxPages) + ' of ' + pageCount + '…';
				var renderedPages = [];
				function finishRendered() {
					if (token !== _pdfPreviewRequestId) return;
					if (!renderedPages.length) { showFallback('This PDF could not be rendered for preview.'); return; }
					renderedPages.sort(function (left, right) { return num(left.pageNumber) - num(right.pageNumber); });
					var pagesHtml = renderedPages.map(function (pageInfo) {
						var pageNumber = num(pageInfo.pageNumber);
						return '<div class="pdf-preview-page-wrap">' +
							'<img class="pdf-preview-page-img" src="' + esc(pageInfo.dataUrl || '') + '" alt="PDF page ' + pageNumber + '">' +
							'<div class="pdf-preview-page-label">Page ' + pageNumber + ' of ' + pageCount + '</div>' +
							'</div>';
					}).join('');
					if (pageCount > maxPages) pagesHtml += '<div class="pdf-preview-loading">Showing the first ' + maxPages + ' of ' + pageCount + ' pages. Open the PDF for the rest.</div>';
					pagesContainer.innerHTML = pagesHtml;
					if (statusNode) statusNode.textContent = pageCount + ' page' + (pageCount === 1 ? '' : 's') + ' · ' + renderedPages.length + ' rendered' + (pageCount > maxPages ? ' (first ' + maxPages + ')' : '');
				}
				if (typeof tool.pdf.renderRange === 'function') {
					tool.pdf.renderRange(pdfSourceForCall(source), { first: 1, last: maxPages }, { scale: 1.5, format: 'jpeg', quality: 0.9 }, function (pageInfo) {
						if (token !== _pdfPreviewRequestId) return;
						if (pageInfo) renderedPages.push(pageInfo);
					}, function (renderError) {
						if (token !== _pdfPreviewRequestId) return;
						if (renderError) { showFallback('This PDF could not be rendered for preview.'); return; }
						finishRendered();
					});
				} else if (typeof tool.pdf.renderPage === 'function') {
					var nextPageNumber = 1;
					function renderNextPage() {
						if (token !== _pdfPreviewRequestId) return;
						if (nextPageNumber > maxPages) { finishRendered(); return; }
						tool.pdf.renderPage(pdfSourceForCall(source), nextPageNumber, { scale: 1.5, format: 'jpeg', quality: 0.9 }, function (pageError, pageInfo) {
							if (token !== _pdfPreviewRequestId) return;
							if (pageError || !pageInfo) { showFallback('This PDF could not be rendered for preview.'); return; }
							renderedPages.push(pageInfo);
							nextPageNumber++;
							renderNextPage();
						});
					}
					renderNextPage();
				} else {
					showFallback('PDF preview rendering is not enabled for this field.');
				}
			});
		} catch (error) { showFallback('This PDF could not be read for preview.'); }
	});
}
function openDocViewer(id) {
	var doc = DB.docs.find(function (item) { return item.id === id; });
	if (!doc) return;
	var kindInfo = docKindInfo(doc.kind);
	var kind = normalizeDocKind(doc.kind);
	var isStatement = kind === 'bank-statement';
	var isEvidenceDoc = isEvidenceOnlyDocKind(doc.kind);
	var isPdf = isPdfDocument(doc);
	var hasPdfTools = pdfToolsAvailable();
	var previewData = isStatement ? buildStatementPreviewData(doc) : null;
	var rawTextHtml = '<div class="doc-viewer">' + esc(doc.extracted || '(No extracted text available for this file type.)') + '</div>';
	var summaryParts = ['<span class="badge ' + kindInfo.badgeClass + '">' + kindInfo.icon + ' ' + esc(kindInfo.label) + '</span>'];
	if (isPdf) summaryParts.push('<span class="badge">📄 PDF</span>');
	if (doc.pageCount) summaryParts.push('<span class="badge">' + doc.pageCount + ' page' + (doc.pageCount === 1 ? '' : 's') + '</span>');
	if (doc.extractionMode === 'pdf-ai-vision') summaryParts.push('<span class="badge ok">AI vision read</span>');
	else if (doc.extractionMode === 'pdf-text-layer') summaryParts.push('<span class="badge ok">Text layer — no OCR</span>');
	else if (doc.extractionMode === 'pdf-scanned' || doc.extractionMode === 'pdf-ocr-fallback') summaryParts.push('<span class="badge warn">No text layer</span>');
	if (isStatement) {
		var docTransactions = DB.transactions.filter(function (transaction) { return transaction.sourceDocId === doc.id; });
		var pendingCount = docTransactions.filter(function (transaction) { return transactionReviewStatus(transaction) === 'pending'; }).length;
		var metaText = docMetaLine(doc);
		if (metaText) summaryParts.push('<span class="doc-preview-meta">' + esc(metaText) + '</span>');
		if (previewData && previewData.sheetCount) summaryParts.push('<span class="badge src-csv">' + previewData.sheetCount + ' table' + (previewData.sheetCount === 1 ? '' : 's') + '</span>');
		if (previewData && previewData.totalRows) summaryParts.push('<span class="badge ok">' + previewData.totalRows + ' row' + (previewData.totalRows === 1 ? '' : 's') + '</span>');
		summaryParts.push(docTransactions.length
			? '<span class="badge">' + docTransactions.length + ' transaction' + (docTransactions.length === 1 ? '' : 's') + (pendingCount ? ' · ' + pendingCount + ' pending' : '') + '</span>'
			: '<span class="badge">No transactions staged yet</span>');
	} else {
		var evidenceMeta = isEvidenceDoc ? evidenceDocMetaLabel(doc) : docMetaLine(doc);
		if (evidenceMeta) summaryParts.push('<span class="doc-preview-meta">' + esc(evidenceMeta) + '</span>');
		if (isEvidenceDoc) {
			var allocationSummary = evidenceDocumentAllocationSummary(doc);
			if (allocationSummary.hasLinks && allocationSummary.amountKnown) {
				summaryParts.push('<span class="badge ' + (allocationSummary.isPartial ? 'warn' : 'ok') + '">' + money(allocationSummary.paid) + ' paid · ' + money(allocationSummary.open) + ' open</span>');
			}
		}
	}
	var summaryHtml = '<div class="doc-preview-summary">' + summaryParts.join('') + '</div>';
	var structuredJsonHtml = '';
	if (isEvidenceDoc && doc.evidence) {
		structuredJsonHtml = '<details class="doc-structured-box">' +
			'<summary>🧾 AI-extracted invoice JSON (fields used for matching)</summary>' +
			'<pre class="doc-structured-json">' + esc(JSON.stringify(doc.evidence, null, 2)) + '</pre>' +
		'</details>';
	}
	var tablePanelHtml = '';
	if (!isPdf) {
		tablePanelHtml = '<div id="doc-preview-table-panel">' + (isStatement && previewData && previewData.html ? previewData.html : rawTextHtml) + '</div>';
	} else if (isStatement && previewData && previewData.html) {
		tablePanelHtml = '<div id="doc-preview-table-panel" style="display:none">' + previewData.html + '</div>';
	}
	var rawPanelHtml = '<div id="doc-preview-raw-panel" style="display:none">' + rawTextHtml + '</div>';
	var pdfPanelHtml = '';
	if (isPdf) {
		pdfPanelHtml = '<div id="doc-preview-pdf-panel">' +
			'<div class="pdf-preview-toolbar">' +
				'<span class="pdf-preview-status" id="pdf-preview-status">' + (hasPdfTools ? 'Loading PDF preview…' : 'PDF preview tools are not enabled for this field.') + '</span>' +
				'<span class="pdf-preview-toolbar-actions"><button type="button" class="btn btn-outline btn-sm" onclick="openDocInNewTab(\'' + doc.id + '\')">↗ Open PDF in new tab</button></span>' +
			'</div>' +
			'<div class="pdf-preview-pages" id="pdf-preview-pages">' +
				(hasPdfTools ? '<div class="pdf-preview-loading">Loading PDF preview…</div>' : '<div class="pdf-preview-fallback">PDF preview is not available in this field. Turn on the browser-side PDF tools setting, or open the PDF in a new tab and use the Extracted text tab.</div>') +
			'</div>' +
		'</div>';
	}
	var tabsHtml = '';
	if (isPdf) tabsHtml += '<button type="button" class="docs-tab active" id="doc-preview-tab-pdf" onclick="switchDocPreviewTab(\'pdf\')">📄 PDF preview</button>';
	if (!isPdf) tabsHtml += '<button type="button" class="docs-tab active" id="doc-preview-tab-table" onclick="switchDocPreviewTab(\'table\')">📊 ' + (isStatement ? 'Table preview' : 'Document preview') + '</button>';
	if (isPdf && isStatement && previewData && previewData.html) tabsHtml += '<button type="button" class="docs-tab" id="doc-preview-tab-table" onclick="switchDocPreviewTab(\'table\')">📊 Table preview</button>';
	tabsHtml += '<button type="button" class="docs-tab" id="doc-preview-tab-raw" onclick="switchDocPreviewTab(\'raw\')">📝 ' + (isPdf ? 'Extracted text' : 'Raw text') + '</button>';
	var hintText = isPdf
		? (hasPdfTools ? 'Pages render in your browser from the PDF file. Invoice/bill PDFs use AI vision reading when enabled; other text PDFs use the selectable text layer.' : 'PDF preview is off for this field; use Open PDF or Extracted text.')
		: (isStatement ? 'Parsed rows from the imported workbook or CSV - switch to raw text for the original extraction.' : 'Extracted document content');
	var html = '<div class="modal-title">' + kindInfo.icon + ' ' + esc(doc.name) + '</div>' +
		summaryHtml +
		structuredJsonHtml +
		'<div class="doc-preview-toolbar">' +
			'<div class="doc-preview-tabs">' + tabsHtml + '</div>' +
			'<span class="muted doc-preview-hint">' + esc(hintText) + '</span>' +
		'</div>' +
		pdfPanelHtml + tablePanelHtml + rawPanelHtml +
		'<div class="modal-actions">' +
			(isStatement ? '<button class="btn btn-outline" onclick="closeModal();navigate(\'transactions\')">Review transactions</button>' : '') +
			(isEvidenceDoc ? '<button class="btn btn-outline" onclick="closeModal();openAllocationModal(\'document\',\'' + doc.id + '\')">⚖️ Split / allocations</button>' : '') +
			(isEvidenceDoc ? '<button class="btn btn-outline" onclick="closeModal();openEvidenceDetailsModal(\'' + doc.id + '\')">✏️ Edit details</button>' : '') +
			(isPdf ? '<button class="btn btn-outline" onclick="reprocessDocument(\'' + doc.id + '\')">🔄 Re-read PDF &amp; analyze</button>' : '') +
			'<button class="btn" onclick="closeModal()">Close</button>' +
			'<button class="btn btn-primary" onclick="closeModal();analyzeDoc(\'' + doc.id + '\')">🤖 Analyze with AI</button>' +
		'</div>';
	openModal(html, 'modal-wide');
	if (isPdf && hasPdfTools) renderDocPdfPreview(doc.id);
}
function removeDoc(id) {
	if (isReadOnly) return;
	var d = DB.docs.find(function (x) { return x.id === id; });
	if (!d) return;
	modalConfirm('Remove document?', '"' + d.name + '" will be removed. Transactions already extracted are kept, and any transaction linked to this document will need new evidence.', function () {
		DB.docs = DB.docs.filter(function (x) { return x.id !== id; });
		removeDocumentEvidenceLinks(id);
		pushActivity('doc', '🗑 Removed document: ' + d.name);
		persist(); refreshAll();
	});
}

/* ══ Transactions renderer ══ */
function matchesTransactionStatusFilter(transaction, statusFilter) {
	var status = transactionReviewStatus(transaction);
	if (statusFilter === 'pending') return status === 'pending';
	if (statusFilter === 'accepted') return status === 'accepted';
	if (statusFilter === 'ignored') return status === 'ignored';
	if (statusFilter === 'accepted-missing') return status === 'accepted' && !transactionHasEvidence(transaction);
	if (statusFilter === 'accepted-evidence') return status === 'accepted' && transactionHasEvidence(transaction);
	return true;
}
function transactionMatchInfo(transaction) {
	var linkedDocs = linkedEvidenceDocsForTransaction(transaction);
	var docSummaries = linkedDocs.map(function (doc) {
		return { doc: doc, summary: evidenceDocumentAllocationSummary(doc) };
	});
	var allocation = transactionAllocationSummary(transaction);
	var hasLinks = linkedDocs.length > 0;
	var hasUnappliedPayment = hasLinks && allocation.amountKnown && allocation.available > 0.02;
	var openDocs = docSummaries.filter(function (item) { return item.summary.amountKnown && item.summary.open > 0.02; });
	var hasOpenDocument = openDocs.length > 0;
	var openDocumentTotal = round2(openDocs.reduce(function (sum, item) { return sum + item.summary.open; }, 0));
	var isPartial = hasLinks && (hasUnappliedPayment || hasOpenDocument);
	var state = !hasLinks ? 'unmatched' : (isPartial ? 'partial' : 'matched');
	return {
		state: state, linkedDocs: linkedDocs, docSummaries: docSummaries, allocation: allocation,
		hasLinks: hasLinks, hasUnappliedPayment: hasUnappliedPayment, hasOpenDocument: hasOpenDocument,
		openDocs: openDocs, openDocumentTotal: openDocumentTotal,
		isPartial: isPartial, isMatched: state === 'matched'
	};
}
function matchesTransactionMatchFilter(transaction, matchFilter, matchInfo) {
	if (!matchFilter || matchFilter === 'all') return true;
	var info = matchInfo || transactionMatchInfo(transaction);
	return info.state === matchFilter;
}
function transactionEvidenceCellHtml(transaction, matchInfo, status, isIncome) {
	if (status === 'ignored') return '<span class="muted">—</span>';
	var locateLabel = isIncome ? 'Find invoice' : 'Find bill';
	var attachLabel = isIncome ? 'Attach invoice' : 'Attach bill';
	if (!matchInfo.hasLinks) {
		var stateDetail = status === 'pending' ? 'Review first' : (isIncome ? 'Needs invoice' : 'Needs bill');
		var attachCall = status === 'pending'
			? 'openTxModal(\'' + transaction.id + '\',{acceptPending:true})'
			: 'openTxModal(\'' + transaction.id + '\')';
		return '<div class="tx-match-cell">' +
			'<div class="tx-match-primary"><span class="badge warn">⚠ Not matched</span><span class="tx-match-note">' + stateDetail + '</span></div>' +
			'<div class="tx-match-actions">' +
				'<button type="button" class="btn btn-outline btn-sm tx-match-btn" title="Find the matching document using amount, date, name or AI" onclick="openTransactionMatchModal(\'' + transaction.id + '\')">🔍 ' + locateLabel + '</button>' +
				'<button type="button" class="evidence-file-link" onclick="' + attachCall + '">📎 ' + attachLabel + '</button>' +
			'</div>' +
		'</div>';
	}
	var transactionSummary = matchInfo.allocation;
	var invoicePayment = transactionIsInvoicePayment(transaction);
	var transactionWarning = transactionPaymentVarianceWarning(transaction);
	var documentWarnings = matchInfo.docSummaries.map(function (item) { return evidenceDocumentVarianceWarning(item.doc); }).filter(function (warning) { return warning && (!transactionWarning || warning.direction !== 'over'); });
	var warningBadges = '';
	if (transactionWarning) warningBadges += '<span class="badge warn">⚠ ' + esc(transactionWarning.badge) + '</span>';
	documentWarnings.forEach(function (warning) { warningBadges += '<span class="badge warn">⚠ ' + esc(warning.badge) + '</span>'; });
	var hasWarning = !!(transactionWarning || documentWarnings.length);
	var detailText = '';
	var openDocumentNoun = matchInfo.openDocs.length === 1
		? (invoicePayment ? 'invoice' : 'document')
		: (invoicePayment ? 'invoices' : 'documents');
	if (matchInfo.isPartial) {
		var partialParts = [];
		if (matchInfo.hasUnappliedPayment) partialParts.push(money(transactionSummary.available) + ' available to split');
		if (matchInfo.openDocumentTotal > 0.02) partialParts.push(money(matchInfo.openDocumentTotal) + ' open on linked ' + openDocumentNoun);
		detailText = partialParts.join(' · ');
	} else {
		detailText = invoicePayment ? 'Invoice loaded · revenue counted' : (isIncome ? 'Invoice loaded' : 'Bill loaded');
	}
	var badgeClass = (matchInfo.isPartial || hasWarning) ? 'warn' : 'ok';
	var badgeLabel = matchInfo.isPartial ? '◐ Semi-matched' : '✓ Matched';
	var html = '<div class="tx-match-cell">' +
		'<div class="tx-match-primary"><span class="badge ' + badgeClass + '">' + badgeLabel + '</span>' +
			(detailText ? '<span class="tx-match-detail">' + esc(detailText) + '</span>' : '') +
		'</div>';
	if (invoicePayment) html += '<div class="tx-match-note">Invoice loaded · Payment settlement - not extra revenue</div>';
	else if (matchInfo.isPartial) html += '<div class="tx-match-note">' + (isIncome ? 'Invoice loaded' : 'Bill loaded') + '</div>';
	if (hasWarning) html += '<div class="tx-match-warnings">' + warningBadges + '</div>';
	html += '<div class="tx-evidence-links">' + matchInfo.docSummaries.map(function (item) {
		var openText = item.summary.amountKnown && item.summary.open > 0.02 ? ' · ' + money(item.summary.open) + ' open' : '';
		return '<button type="button" class="evidence-file-link" title="Open document preview" onclick="openDocViewer(\'' + item.doc.id + '\')">📄 ' + esc(item.doc.name) + openText + '</button>';
	}).join('') + '</div>';
	html += '<div class="tx-match-actions">' +
		'<button type="button" class="btn ' + (matchInfo.isPartial ? 'btn-outline' : 'btn-ghost') + ' btn-sm tx-split-btn" title="Split or adjust invoice and payment allocations" onclick="openAllocationModal(\'transaction\',\'' + transaction.id + '\')">⚖️ Split / allocations</button>' +
	'</div>';
	return html + '</div>';
}
function clearTransactionFilters() {
	['tx-type-filter', 'tx-status-filter', 'tx-match-filter', 'tx-cat-filter', 'tx-entity-filter'].forEach(function (id) {
		var node = el(id);
		if (node) node.value = 'all';
	});
	var sortNode = el('tx-sort');
	if (sortNode) sortNode.value = 'date-desc';
	var searchNode = el('tx-search');
	if (searchNode) searchNode.value = '';
	renderTransactions();
}
function renderEvidenceDocumentsCard() {
	var evidenceBody = el('tx-evidence-body');
	if (!evidenceBody) return;
	var evidenceDocs = DB.docs.filter(function (doc) { return isEvidenceOnlyDocKind(doc.kind); });
	var linkedCount = 0;
	var partialCount = 0;
	var awaitingCount = 0;
	var queuedCount = 0;
	var rowsHtml = evidenceDocs.map(function (doc) {
		var linkedTransactions = transactionsLinkedToDoc(doc.id);
		var isLinked = linkedTransactions.length > 0;
		var docSummary = evidenceDocumentAllocationSummary(doc);
		var direction = evidenceDirectionForDoc(doc) || 'expense';
		var isIncome = direction === 'income';
		var kindInfo = docKindInfo(doc.kind);
		var metaLabel = evidenceDocMetaLabel(doc);
		var varianceWarning = evidenceDocumentVarianceWarning(doc);
		var statusHtml;
		var actionsHtml;
		var paymentsMeta = '';
		if (isEvidenceDocumentQueued(doc)) {
			queuedCount++;
			metaLabel = 'Saved in the review queue — details not extracted yet.';
			statusHtml = '<span class="badge warn">📥 Queued — review later</span>';
			actionsHtml = '<button class="btn btn-primary btn-sm" onclick="reviewQueuedEvidenceDocument(\'' + doc.id + '\')">▶ Review</button>' +
				'<button class="btn btn-ghost btn-sm" onclick="openEvidenceDetailsModal(\'' + doc.id + '\')">✏️ Edit</button>' +
				'<button class="btn btn-ghost btn-sm" onclick="openDocViewer(\'' + doc.id + '\')">👁 View</button>';
		} else {
			if (isLinked) { linkedCount++; if (docSummary.isPartial) partialCount++; } else awaitingCount++;
			if (isLinked) {
				var allAccepted = linkedTransactions.every(function (transaction) { return transactionReviewStatus(transaction) === 'accepted'; });
				if (docSummary.isPartial) {
					statusHtml = '<span class="badge warn">◐ Partial' + (docSummary.amountKnown ? ' · ' + money(docSummary.open) + ' open' : '') + '</span>';
				} else {
					statusHtml = '<span class="badge ' + (allAccepted ? 'ok' : 'warn') + '">' + (allAccepted ? '✓ Matched & accepted' : '⏳ Linked - pending acceptance') + '</span>';
				}
				if (varianceWarning) statusHtml += ' <span class="badge warn">⚠ ' + esc(varianceWarning.badge) + '</span>';
				paymentsMeta = ' · Payments: ' + linkedTransactions.map(function (transaction) {
					var link = evidenceLinkBetween(transaction.id, doc.id);
					return esc(transaction.description) + ' (' + money(link ? link.amountApplied : 0) + ')';
				}).join(' + ');
				actionsHtml = '<button class="btn btn-outline btn-sm" onclick="openAllocationModal(\'document\',\'' + doc.id + '\')">⚖️ Split / allocations</button>' +
					(docSummary.isPartial ? '<button class="btn btn-outline btn-sm" onclick="openInvoiceMatchModal(\'' + doc.id + '\')">➕ Add payment</button>' : '') +
					'<button class="btn btn-ghost btn-sm" onclick="openTxModal(\'' + linkedTransactions[0].id + '\')">Open payment</button>' +
					'<button class="btn btn-ghost btn-sm" onclick="openEvidenceDetailsModal(\'' + doc.id + '\')">✏️ Edit</button>' +
					'<button class="btn btn-ghost btn-sm" onclick="openDocViewer(\'' + doc.id + '\')">👁 View</button>';
			} else {
				if (normalizeDocKind(doc.kind) === 'invoice-sent' && isInvoiceRevenueDocument(doc)) {
					statusHtml = '<span class="badge ok">💰 Revenue counted</span> <span class="badge">Payment match optional</span>';
				} else {
					statusHtml = '<span class="badge warn">⚠ Awaiting match</span>';
				}
				var candidates = findInvoiceMatchCandidatesForDocument(doc, 3);
				var suggestionHtml = candidates.length
					? candidates.map(function (candidate) {
						var candidateTransaction = candidate.transaction;
						var isPending = transactionReviewStatus(candidateTransaction) === 'pending';
						return '<button class="btn btn-outline btn-sm" title="' + (isPending ? 'Match this document to the payment and accept the transaction' : 'Link this document to the transaction') + '" onclick="linkEvidenceFromCard(\'' + doc.id + '\',\'' + candidateTransaction.id + '\')">' + (isPending ? '✓ Match & accept: ' : '🔗 Link: ') + fmtDate(candidateTransaction.date) + ' · ' + esc(candidateTransaction.description) + ' · ' + money(candidateTransaction.amount) + '</button>';
					}).join('')
					: '<span class="muted" style="font-size:12px">No matching ' + (isIncome ? 'income payment' : 'expense transaction') + ' yet.</span>';
				actionsHtml = suggestionHtml + '<button class="btn btn-outline btn-sm" onclick="openInvoiceMatchModal(\'' + doc.id + '\')">🔍 Find match</button>' +
					'<button class="btn btn-ghost btn-sm" onclick="openEvidenceDetailsModal(\'' + doc.id + '\')">✏️ Edit</button>' +
					'<button class="btn btn-ghost btn-sm" onclick="openDocViewer(\'' + doc.id + '\')">👁 View</button>';
			}
		}
		return '<div class="evidence-row' + (isLinked && !isEvidenceDocumentQueued(doc) ? ' is-linked' : '') + '">' +
			'<div class="evidence-row-main">' +
			'<div class="evidence-row-title"><span class="badge ' + kindInfo.badgeClass + '">' + kindInfo.icon + ' ' + esc(kindInfo.label) + '</span><span class="evidence-row-name">' + esc(doc.name) + '</span>' + statusHtml + '</div>' +
			'<div class="evidence-row-meta">' + (metaLabel ? esc(metaLabel) : 'No date or amount captured — open the document or re-analyze it.') + paymentsMeta + '</div>' +
			'</div>' +
			'<div class="evidence-row-actions">' + actionsHtml + '</div>' +
			'</div>';
	}).join('');
	var varianceWarningCount = paymentVarianceWarnings().length;
	var sub = el('tx-evidence-sub');
	if (sub) sub.textContent = evidenceDocs.length
		? (linkedCount + ' with payments' + (partialCount ? ' · ' + partialCount + ' partial' : '') + (queuedCount ? ' · ' + queuedCount + ' queued for review' : '') + ' · ' + awaitingCount + ' awaiting match' + (varianceWarningCount ? ' · ⚠ ' + varianceWarningCount + ' payment/invoice difference' + (varianceWarningCount === 1 ? '' : 's') : ''))
		: 'Supporting documents only — invoices count once as revenue; matched payments are settlements';
	evidenceBody.innerHTML = evidenceDocs.length
		? '<div class="evidence-list">' + rowsHtml + '</div>'
		: '<div class="evidence-empty">Upload or import either side - bank transactions or supporting documents. Sales invoices can be bulk-uploaded and reviewed later; once reviewed, the invoice counts once as revenue and payment matching is optional bookkeeping verification. Matched bank payments are recorded as settlements and do not add revenue again. Differences between a payment and an invoice show a warning. Each unmatched invoice, bill or receipt can find its bank transaction by amount, date and name, or ask AI for suggestions. You can also start from a transaction and click Find invoice / Find bill in the Evidence column. One payment can cover several invoices and one invoice can have several partial payments; any remaining balance stays visible for later matching.</div>';
}
function renderTransactions() {
	var tbody = el('tx-tbody');
	if (!tbody) return;
	pruneTransactionSelection();
	var mode = currentMode();
	var st = salesTaxConfig();
	var typeF = el('tx-type-filter') ? el('tx-type-filter').value : 'all';
	var statusF = el('tx-status-filter') ? el('tx-status-filter').value : 'all';
	var matchF = el('tx-match-filter') ? el('tx-match-filter').value : 'all';
	var catF = el('tx-cat-filter') ? el('tx-cat-filter').value : 'all';
	var sortF = el('tx-sort') ? el('tx-sort').value : 'date-desc';
	if (['date-desc', 'date-asc', 'amount-desc', 'amount-asc'].indexOf(sortF) < 0) sortF = 'date-desc';
	var entF = mode === 'soleProp' && el('tx-entity-filter') ? el('tx-entity-filter').value : 'all';
	var entFilter = el('tx-entity-filter');
	if (entFilter) entFilter.classList.toggle('mode-hidden', mode !== 'soleProp');
	var entField = el('tx-entity-filter-wrap');
	if (entField) entField.classList.toggle('mode-hidden', mode !== 'soleProp');
	var search = el('tx-search') ? el('tx-search').value.trim().toLowerCase() : '';
	var catSel = el('tx-cat-filter');
	if (catSel) {
		var catList = categoriesFor('income', mode).concat(categoriesFor('expense', mode));
		DB.transactions.forEach(function (t) {
			if (!catList.some(function (c) { return c.id === t.category; })) catList.push({ id: t.category, label: catLabel(t.category) });
		});
		var seen = {};
		var categoryOptions = '<option value="all">All categories</option>';
		catList.forEach(function (c) {
			if (seen[c.id]) return;
			seen[c.id] = 1;
			categoryOptions += '<option value="' + c.id + '">' + esc(c.label) + '</option>';
		});
		catSel.innerHTML = categoryOptions;
		if (catList.some(function (c) { return c.id === catF; })) catSel.value = catF;
		else { catSel.value = 'all'; catF = 'all'; }
	}
	var matchInfoById = {};
	(DB.transactions || []).forEach(function (transaction) { matchInfoById[transaction.id] = transactionMatchInfo(transaction); });
	var baseRows = DB.transactions.filter(function (t) {
		if (typeF !== 'all' && t.type !== typeF) return false;
		if (catF !== 'all' && t.category !== catF) return false;
		if (entF !== 'all' && t.entity !== entF) return false;
		if (!matchesTransactionStatusFilter(t, statusF)) return false;
		if (search) {
			var searchableText = [
				t.description || '', catLabel(t.category), fmtDate(t.date), t.date || '',
				String(t.amount == null ? '' : t.amount), money(num(t.amount)), t.notes || ''
			].join(' ').toLowerCase();
			if (searchableText.indexOf(search) < 0) return false;
		}
		return true;
	});
	var matchCounts = { matched: 0, partial: 0, unmatched: 0 };
	baseRows.forEach(function (t) {
		var info = matchInfoById[t.id];
		if (info && Object.prototype.hasOwnProperty.call(matchCounts, info.state)) matchCounts[info.state]++;
	});
	if (['all', 'matched', 'partial', 'unmatched'].indexOf(matchF) < 0) matchF = 'all';
	var matchSelect = el('tx-match-filter');
	if (matchSelect) {
		matchSelect.innerHTML =
			'<option value="all">All match states (' + baseRows.length + ')</option>' +
			'<option value="matched">✓ Matched (' + matchCounts.matched + ')</option>' +
			'<option value="partial">◐ Semi-matched / split (' + matchCounts.partial + ')</option>' +
			'<option value="unmatched">⚠ Not matched (' + matchCounts.unmatched + ')</option>';
		matchSelect.value = matchF;
	}
	var rows = baseRows.filter(function (t) { return matchesTransactionMatchFilter(t, matchF, matchInfoById[t.id]); });
	rows.sort(function (a, b) {
		var aDate = String(a.date || '');
		var bDate = String(b.date || '');
		var aAmount = Math.abs(num(a.amount));
		var bAmount = Math.abs(num(b.amount));
		if (sortF === 'date-asc') {
			var ascendingDate = aDate.localeCompare(bDate);
			return ascendingDate || (aAmount - bAmount);
		}
		if (sortF === 'amount-desc') return (bAmount - aAmount) || bDate.localeCompare(aDate);
		if (sortF === 'amount-asc') return (aAmount - bAmount) || bDate.localeCompare(aDate);
		return bDate.localeCompare(aDate) || (bAmount - aAmount);
	});
	_visibleTransactionIds = rows.map(function (transaction) { return transaction.id; });
	var filtersActive = typeF !== 'all' || statusF !== 'all' || matchF !== 'all' || catF !== 'all' || entF !== 'all' || !!search;
	var sortChanged = sortF !== 'date-desc';
	var summaryNode = el('tx-filter-summary');
	if (summaryNode) {
		var visibleMatchCounts = { matched: 0, partial: 0, unmatched: 0 };
		rows.forEach(function (t) {
			var info = matchInfoById[t.id];
			if (info && Object.prototype.hasOwnProperty.call(visibleMatchCounts, info.state)) visibleMatchCounts[info.state]++;
		});
		var summaryText = 'Showing ' + rows.length + ' of ' + DB.transactions.length + ' transaction' + (DB.transactions.length === 1 ? '' : 's');
		if (rows.length) summaryText += ' · ' + visibleMatchCounts.matched + ' matched · ' + visibleMatchCounts.partial + ' semi-matched · ' + visibleMatchCounts.unmatched + ' not matched';
		summaryNode.textContent = summaryText;
	}
	var clearFiltersButton = el('btn-tx-clear-filters');
	if (clearFiltersButton) clearFiltersButton.style.display = (filtersActive || sortChanged) ? '' : 'none';
	var totals = ledgerTotals();
	var counts = transactionSummaryCounts();
	var chips = el('tx-chips');
	if (chips) {
		var financialChips = '';
		if (mode === 'personal') {
			financialChips =
				'<div class="chip-stat inc"><span>Income</span>' + money(totals.inc) + '</div>' +
				'<div class="chip-stat exp"><span>Expenses</span>' + money(totals.exp) + '</div>' +
				'<div class="chip-stat net"><span>Net</span>' + money(totals.inc - totals.exp) + '</div>' +
				'<div class="chip-stat"><span>Personal deductions</span>' + money(totals.personalDed) + '</div>';
		} else if (mode === 'nonprofit') {
			var npo = computeNpoSummary();
			var progPct = npo.allocationTotal > 0 ? Math.round(npo.allocation.program / npo.allocationTotal * 100) : 0;
			financialChips =
				'<div class="chip-stat inc"><span>Revenue</span>' + money(totals.inc) + '</div>' +
				'<div class="chip-stat exp"><span>Expenses</span>' + money(totals.exp) + '</div>' +
				'<div class="chip-stat net"><span>Surplus</span>' + money(totals.inc - totals.exp) + '</div>' +
				'<div class="chip-stat"><span>Program share</span>' + progPct + '%</div>';
		} else {
			financialChips =
				'<div class="chip-stat inc"><span>Income</span>' + money(totals.bizInc) + '</div>' +
				'<div class="chip-stat exp"><span>Expenses</span>' + money(totals.bizExp) + '</div>' +
				'<div class="chip-stat net"><span>Net</span>' + money(totals.bizNet) + '</div>' +
				'<div class="chip-stat"><span>Deductible</span>' + money(totals.deductible) + '</div>';
		}
		chips.innerHTML = financialChips +
			'<div class="chip-stat"><span>Accepted</span>' + counts.accepted + '</div>' +
			'<div class="chip-stat warn"><span>Pending review</span>' + counts.pending + '</div>' +
			'<div class="chip-stat ok"><span>Evidence loaded</span>' + counts.withEvidence + '</div>' +
			'<div class="chip-stat warn"><span>Needs evidence</span>' + counts.needsEvidence + '</div>';
	}
	var emptyMessage = DB.transactions.length
		? 'No transactions match these filters. <button type="button" class="btn btn-outline btn-sm" onclick="clearTransactionFilters()">Clear filters</button>'
		: 'No transactions yet — upload a bank statement or add one manually.';
	tbody.innerHTML = rows.length ? rows.map(function (t) {
		var status = transactionReviewStatus(t);
		var isIncome = t.type === 'income';
		var matchInfo = matchInfoById[t.id] || transactionMatchInfo(t);
		var gstTxt = '';
		if (t.type === 'expense' || DB.profile.gstRegistered === 'yes') {
			var g = txGst(t);
			var p = txPst(t);
			if (g || p) gstTxt = (g ? st.taxLabel + ' ' + money(g) : '') + (p ? (g ? ' · ' : '') + st.provLabel + ' ' + money(p) : '');
		}
		var allocationBadge = mode === 'nonprofit' && t.type === 'expense'
			? ' <span class="badge">' + esc(NPO_ALLOCATIONS[isNpoAllocationValid(t.allocation) ? t.allocation : defaultAllocationForCategory(t.category)] || '') + '</span>'
			: '';
		var entityBadge = (mode === 'soleProp' || t.entity === 'personal')
			? (t.entity === 'personal' ? '<span class="badge entity-personal">Personal</span>' : '<span class="badge entity-company">Business</span>')
			: '';
		var reviewBadge = status === 'pending'
			? '<span class="badge warn">⏳ Pending review</span>'
			: status === 'accepted' ? '<span class="badge ok">✓ Accepted</span>' : '<span class="badge other">🚫 Rejected</span>';
		var evidenceCell = transactionEvidenceCellHtml(t, matchInfo, status, isIncome);
		var actionButtons = transactionRowActionsHtml(t, status);
		var isSelectedRow = !!_selectedTransactionIds[t.id];
		var rowClasses = ['tx-row', 'tx-row-' + matchInfo.state];
		if (isSelectedRow) rowClasses.push('is-selected');
		return '<tr class="' + rowClasses.join(' ') + '" data-match-state="' + matchInfo.state + '">' +
			'<td class="tx-select-cell"><input type="checkbox" class="tx-row-select" data-tx-id="' + t.id + '"' + (isSelectedRow ? ' checked' : '') + ' aria-label="Select transaction" onchange="toggleTransactionSelection(\'' + t.id + '\', this.checked)"></td>' +
			'<td><div class="tx-date">' + fmtDate(t.date) + '</div></td>' +
			'<td><div class="tx-desc">' + esc(t.description) + '</div>' +
			(entityBadge ? '<div class="tx-inline-meta">' + entityBadge + '</div>' : '') + '</td>' +
			'<td><span class="badge ' + (isIncome ? 'inc' : 'exp') + '">' + esc(catLabel(t.category)) + '</span>' + allocationBadge + '</td>' +
			'<td><div class="evidence-cell">' + evidenceCell + '</div></td>' +
			'<td class="num ' + (isIncome ? 'amt-in' : 'amt-out') + '"><div class="tx-amount-value">' + (isIncome ? '+' : '−') + money(t.amount) + '</div>' +
			(gstTxt ? '<div class="tx-tax">' + gstTxt + '</div>' : '') + '</td>' +
			'<td>' + reviewBadge + '</td>' +
			'<td class="tx-actions-cell">' + actionButtons + '</td>' +
		'</tr>';
	}).join('') : '<tr class="empty-row"><td colspan="8">' + emptyMessage + '</td></tr>';
	updateTransactionSelectionUI();
	renderEvidenceDocumentsCard();
}
function transactionSourceLabel(transaction) {
	var source = transaction ? transaction.source : '';
	if (source === 'xlsx') return 'Imported from Excel bank statement';
	if (source === 'csv') return 'Imported from CSV bank statement';
	if (source === 'ai') return 'Extracted or suggested by AI';
	if (source === 'flat') return 'Added from a standard deduction calculator';
	if (source === 'cca') return 'Added from the capital cost allowance (CCA) estimator';
	if (source === 'manual') return 'Manual entry';
	return 'Manual or other entry';
}
function txSourceSectionHtml(transaction) {
	if (!transaction) return '';
	var sourceDoc = transaction.sourceDocId ? DB.docs.find(function (doc) { return doc.id === transaction.sourceDocId; }) : null;
	var html = '<div class="modal-source-box" id="tx-source-section">' +
		'<div class="modal-source-title">Source details</div>' +
		'<div class="modal-source-row">' +
			'<span class="modal-source-label">' + esc(transactionSourceLabel(transaction)) + '</span>' +
			(sourceDoc ? '<button type="button" class="btn btn-ghost btn-sm" id="tx-source-open" onclick="closeModal();openDocViewer(\'' + sourceDoc.id + '\')">📄 Open source document</button>' : '') +
		'</div>';
	if (sourceDoc) html += '<div class="modal-source-meta">' + esc(sourceDoc.name) + (docMetaLine(sourceDoc) ? ' · ' + esc(docMetaLine(sourceDoc)) : '') + '</div>';
	else if (transaction.sourceDocId) html += '<div class="modal-source-meta">The original source document is no longer in the file.</div>';
	if (transaction.notes) html += '<div class="modal-source-note">' + esc(transaction.notes) + '</div>';
	if (transaction.estimated) html += '<div class="modal-source-note">Flagged as an estimate - confirm with a receipt.</div>';
	return html + '</div>';
}

/* ══ Finder renderer ══ */
function renderFinder() {
	ensureBuiltInSuggestions();
	var iv = el('finder-interview');
	if (iv) {
		if (!DB.questions.length) {
			iv.innerHTML = '<div class="muted">No interview yet. Click "' + esc(el('btn-finder-interview') ? el('btn-finder-interview').textContent : 'Start interview') + '" and answer the AI\'s questions — it will suggest items you may have missed.</div>';
		} else {
			iv.innerHTML = DB.questions.map(function (q, i) {
				return '<div class="question-card">' +
					'<div class="qc-q">' + (i + 1) + '. ' + esc(q.q) + '</div>' +
					(q.hint ? '<div class="qc-hint">💭 ' + esc(q.hint) + '</div>' : '') +
					'<input type="text" class="form-input" data-qid="' + esc(q.id) + '" placeholder="Your answer…" value="' + esc(q.a || '') + '">' +
					'</div>';
			}).join('') +
				'<button class="btn btn-primary" id="btn-finder-submit">💡 Get my suggestions</button>';
			var sb = el('btn-finder-submit');
			if (sb) sb.onclick = function () { collectAnswers(); submitAnswers(); };
		}
	}
	var sug = el('finder-suggestions');
	if (sug) {
		var activeSuggestions = visibleSuggestionsForMode().slice().sort(function (left, right) {
			return (right.builtIn ? 1 : 0) - (left.builtIn ? 1 : 0);
		});
		sug.innerHTML = activeSuggestions.length ? activeSuggestions.map(function (s) {
			var isBuiltIn = !!s.builtIn;
			var metaHtml = '<span class="badge exp">' + esc(catLabel(s.category)) + '</span>' +
				(isBuiltIn
					? '<span class="badge src-flat">Common expense check</span>'
					: '<strong>' + money(s.amount) + '</strong><span class="badge">' + esc(s.confidence || 'medium') + ' confidence</span>') +
				(s.status === 'accepted' ? '<span class="badge ok">' + (isBuiltIn ? '✓ reviewed' : '✓ added') + '</span>' : '');
			var actionHtml = s.status === 'pending'
				? '<div class="sc-actions"><button class="btn btn-primary btn-sm" onclick="acceptSuggestion(\'' + s.id + '\')">' + (isBuiltIn ? (s.flatId ? 'Open calculator' : 'Mark reviewed') : '✓ Add to ledger') + '</button><button class="btn btn-ghost btn-sm" onclick="dismissSuggestion(\'' + s.id + '\')">' + (isBuiltIn ? 'Not applicable' : 'Dismiss') + '</button></div>'
				: '';
			return '<div class="suggestion-card' + (s.status === 'accepted' ? ' accepted' : '') + (isBuiltIn ? ' built-in' : '') + '">' +
				'<div class="sc-name">' + esc(s.name) + '</div>' +
				'<div class="sc-meta">' + metaHtml + '</div>' +
				(s.reason ? '<div class="sc-reason">' + esc(s.reason) + '</div>' : '') +
				(s.evidenceNeeded ? '<div class="sc-evidence">📄 Evidence: ' + esc(s.evidenceNeeded) + '</div>' : '') +
				actionHtml +
				'</div>';
		}).join('') : '<div class="muted">No common expense gaps detected. Run the interview or quick scan for AI suggestions.</div>';
	}
	var ff = el('finder-flat');
	if (ff) {
		var mode = currentMode();
		var cards = FLAT_DEDUCTIONS.filter(function (f) { return !f.modes || f.modes.indexOf(mode) > -1; });
		ff.innerHTML = cards.map(function (f) {
			var rowHtml = f.unit === 'homeShare'
				? '<div class="fc-row">' +
					'<input type="number" min="0" step="1" class="form-input" id="flat-amt-' + f.id + '" placeholder="' + esc(f.placeholder) + '">' +
					'<input type="number" min="1" max="100" step="1" class="form-input" id="flat-pct-' + f.id + '" placeholder="Business use %">' +
					'<button class="btn btn-primary btn-sm" onclick="addFlatDeduction(\'' + f.id + '\')">+ Add</button>' +
					'</div>'
				: '<div class="fc-row">' +
					'<input type="number" min="0" step="1" class="form-input" id="flat-amt-' + f.id + '" value="' + (f.defaultAmount ? f.defaultAmount : '') + '" placeholder="' + esc(f.placeholder) + '">' +
					'<button class="btn btn-primary btn-sm" onclick="addFlatDeduction(\'' + f.id + '\')">+ Add</button>' +
					'</div>';
			return '<div class="flat-card">' +
				'<div class="fc-head"><span class="fc-icon">' + f.icon + '</span><span class="fc-name">' + esc(f.name) + '</span></div>' +
				'<div class="fc-fits">✔ Fits you if: ' + esc(f.fits) + '</div>' +
				'<div class="fc-treatment">' + esc(f.treatment) + '</div>' +
				rowHtml + '</div>';
		}).join('');
	}
	renderCcaList();
}

/* ══ GST / HST renderer ══ */
function renderGst() {
	var st = salesTaxConfig();
	var gst = gstTotals();
	var card = el('gst-reg-card');
	if (card) {
		card.innerHTML = '<div class="card-header"><span class="card-title">🧾 Registration status</span>' +
			'<button class="btn btn-ghost btn-sm" onclick="navigate(\'settings\')">Edit in Settings</button></div>' +
			'<div class="card-body">' +
			'<div style="display:flex;gap:18px;flex-wrap:wrap;font-size:14px">' +
			'<span><strong>' + st.taxLabel + ':</strong> ' + (DB.profile.gstRegistered === 'yes' ? 'Registered ✓' : 'Not registered') + (DB.profile.gstNumber ? ' · BN ' + esc(formatBusinessAccountNumber(DB.profile.gstNumber, 'RT')) : '') + '</span>' +
			'<span><strong>Filing:</strong> ' + esc(DB.profile.gstFrequency) + '</span>' +
			(st.provRate ? '<span><strong>' + esc(st.provName) + ':</strong> ' + (DB.profile.pstRegistered === 'yes' ? 'Registered' : 'Not registered') + '</span>' : '') +
			'<span class="muted">' + st.taxLabel + ' ' + pctText(st.taxRate) + (st.provRate ? ' · ' + st.provLabel + ' ' + pctText(st.provRate) : '') + ' (' + currentProvince() + ')</span>' +
			'</div></div>';
	}
	var stats = el('gst-stats');
	if (stats) {
		stats.innerHTML =
			statCard('Sales (year)', money(gst.revenue), 'before adjustments', '') +
			statCard(st.taxLabel + ' collected', money(gst.collected), 'box 103', 'inc') +
			statCard('Input tax credits', money(gst.itc), 'box 108', 'exp') +
			statCard('Net ' + st.taxLabel + ' ' + (gst.net >= 0 ? 'payable' : 'refund'), money(Math.abs(gst.net)), gst.net >= 0 ? 'remit to CRA' : 'CRA owes you', 'net') +
			(st.provRate
				? statCard(st.provName, money(gst.pstPaid), 'generally not recoverable — expense', '')
				: statCard(st.provLabel || 'Provincial sales tax', money(0), st.provName, ''));
	}
	var mt = el('gst-monthly-tbody');
	if (mt) {
		mt.innerHTML = MONTHS_SHORT.map(function (n, i) {
			var m = gst.monthly[i + 1];
			return '<tr><td>' + n + ' ' + DB.profile.taxYear + '</td>' +
				'<td class="num">' + money(m.rev) + '</td>' +
				'<td class="num">' + money(m.col) + '</td>' +
				'<td class="num">' + money(m.itc) + '</td>' +
				'<td class="num" style="font-weight:700">' + money(m.col - m.itc) + '</td></tr>';
		}).join('');
	}
	var pb = el('gst-periods-body');
	if (pb) {
		pb.innerHTML = filingPeriods().map(function (p) {
			var col = 0, itc = 0;
			for (var m = p[0]; m <= p[1]; m++) { col += gst.monthly[m].col; itc += gst.monthly[m].itc; }
			return '<tr><td>' + MONTHS_SHORT[p[0] - 1] + ' – ' + MONTHS_SHORT[p[1] - 1] + ' ' + DB.profile.taxYear + '</td>' +
				'<td class="num">' + money(col) + '</td>' +
				'<td class="num">' + money(itc) + '</td>' +
				'<td class="num" style="font-weight:700">' + money(col - itc) + '</td></tr>';
		}).join('');
	}
	var adjD = el('gst-adj-debits');
	if (adjD && document.activeElement !== adjD) adjD.value = num(DB.gstAdj.debits) || '';
	var adjC = el('gst-adj-credits');
	if (adjC && document.activeElement !== adjC) adjC.value = num(DB.gstAdj.credits) || '';
}

/* ══ Corporate tab ══ */
function renderCorporateOutputs() {
	var summary = computeCorporateTaxEstimate();
	var st = salesTaxConfig();
	var gst = gstTotals();
	if (el('corp-tax-sub')) el('corp-tax-sub').textContent = DB.profile.taxYear + ' · ' + summary.provinceName + (summary.estimatedTax.isCcpc ? ' · CCPC' : ' · general corporation');
	var glance = el('corp-tax-glance');
	if (glance) {
		glance.innerHTML =
			'<div class="tax-tile"><div class="tt-label">Active business income</div><div class="tt-value">' + money(summary.activeIncome) + '</div><div class="tt-sub">from ledger net</div></div>' +
			'<div class="tax-tile"><div class="tt-label">Taxable income</div><div class="tt-value">' + money(summary.taxable) + '</div><div class="tt-sub">active + investment</div></div>' +
			'<div class="tax-tile tax"><div class="tt-label">Federal corporate tax</div><div class="tt-value">' + money(summary.federal) + '</div><div class="tt-sub">' + (summary.estimatedTax.sbdEligible ? 'SBD ' + pctText(summary.estimatedTax.federalSbd) + ' on ' + money(summary.estimatedTax.fedSbdIncome) : 'general rate ' + pctText(summary.estimatedTax.federalGeneral)) + '</div></div>' +
			'<div class="tax-tile tax"><div class="tt-label">' + esc(summary.provinceName) + ' corporate tax</div><div class="tt-value">' + money(summary.provincial) + '</div><div class="tt-sub">' + (summary.estimatedTax.sbdEligible ? 'SBD ' + pctText(summary.estimatedTax.provSbd) + ' on ' + money(summary.estimatedTax.provSbdIncome) : 'general rate ' + pctText(summary.estimatedTax.provGeneral)) + '</div></div>' +
			'<div class="tax-tile tax"><div class="tt-label">Total corporate tax (est.)</div><div class="tt-value">' + money(summary.amount) + '</div><div class="tt-sub">effective rate ' + pctText(summary.effectiveRate) + '</div></div>' +
			'<div class="tax-tile"><div class="tt-label">After-tax income</div><div class="tt-value">' + money(summary.afterTax) + '</div><div class="tt-sub">available for dividends / retention</div></div>' +
			'<div class="tax-tile"><div class="tt-label">Closing retained earnings</div><div class="tt-value">' + money(summary.closingRetainedEarnings) + '</div><div class="tt-sub">opening + after-tax − dividends</div></div>' +
			'<div class="tax-tile"><div class="tt-label">Balance owing after instalments</div><div class="tt-value">' + money(summary.balanceOwing) + '</div><div class="tt-sub">' + money(summary.instalments) + ' paid</div></div>' +
			'<div class="tax-tile"><div class="tt-label">' + st.taxLabel + ' net</div><div class="tt-value">' + money(gst.net) + '</div><div class="tt-sub">' + (gst.net >= 0 ? 'payable' : 'refund') + '</div></div>';
	}
	var planner = computeOwnerCompPlanner();
	var tbody = el('planner-tbody');
	if (tbody) {
		tbody.innerHTML =
			'<tr><td><strong>Salary</strong><div class="muted" style="font-size:12px">Gross salary ' + money(planner.salary) + ' + employer ' + planner.planLabel + '</div></td>' +
			'<td class="num">' + money(0) + '</td>' +
			'<td class="num">' + money(planner.employeeCpp + planner.employerCpp) + '</td>' +
			'<td class="num">' + money(planner.salaryPersonalTax) + '</td>' +
			'<td class="num"><strong>' + money(planner.salaryNetCash) + '</strong></td></tr>' +
			'<tr><td><strong>Non-eligible dividend</strong><div class="muted" style="font-size:12px">Dividend ' + money(planner.dividend) + ' · grossed-up ' + money(planner.grossedUp) + '</div></td>' +
			'<td class="num">' + money(planner.corporateTaxOnDividendRoute) + '</td>' +
			'<td class="num">' + money(0) + '</td>' +
			'<td class="num">' + money(planner.divPersonalTax) + '</td>' +
			'<td class="num"><strong>' + money(planner.divNetCash) + '</strong></td></tr>';
	}
	var note = el('planner-note');
	if (note) {
		var diff = planner.salaryNetCash - planner.divNetCash;
		note.innerHTML = 'On ' + money(planner.pretax) + ' of pre-tax corporate income, the salary route leaves ' + money(planner.salaryNetCash) + ' and the dividend route leaves ' + money(planner.divNetCash) + ' (' + (diff >= 0 ? 'salary ahead by ' : 'dividend ahead by ') + money(Math.abs(diff)) + '). Assumes a CCPC eligible for the SBD, non-eligible dividends (15% gross-up + dividend tax credits), no other personal income, owner EI-exempt, ' + planner.provinceName + ' ' + planner.taxYearUsed + ' rates. Salary builds RRSP room; dividends avoid payroll administration. Planning estimate only — confirm with an accountant.';
	}
}
function renderCorporate() {
	var c = DB.corp || {};
	var setVal = function (id, val) { var n = el(id); if (n && document.activeElement !== n) n.value = val; };
	setVal('corp-ccpc', c.isCcpc || 'yes');
	setVal('corp-sbd', c.sbdEligible || 'yes');
	setVal('corp-limit', c.businessLimit != null ? c.businessLimit : 500000);
	setVal('corp-investmentIncome', c.investmentIncome ? c.investmentIncome : '');
	setVal('corp-openingRE', c.openingRetainedEarnings ? c.openingRetainedEarnings : '');
	setVal('corp-dividendsPaid', c.dividendsPaid ? c.dividendsPaid : '');
	setVal('corp-instalments', c.instalments ? c.instalments : '');
	var plannerInput = el('planner-income');
	if (plannerInput && document.activeElement !== plannerInput) plannerInput.value = DB.planner && DB.planner.income ? DB.planner.income : '';
	renderCorporateOutputs();
}
function saveCorpSettings() {
	if (isReadOnly) return;
	DB.corp.isCcpc = el('corp-ccpc') ? el('corp-ccpc').value : 'yes';
	DB.corp.sbdEligible = el('corp-sbd') ? el('corp-sbd').value : 'yes';
	DB.corp.businessLimit = Math.max(0, num(el('corp-limit') ? el('corp-limit').value : 500000)) || 500000;
	DB.corp.investmentIncome = num(el('corp-investmentIncome') ? el('corp-investmentIncome').value : 0);
	DB.corp.openingRetainedEarnings = num(el('corp-openingRE') ? el('corp-openingRE').value : 0);
	DB.corp.dividendsPaid = num(el('corp-dividendsPaid') ? el('corp-dividendsPaid').value : 0);
	DB.corp.instalments = num(el('corp-instalments') ? el('corp-instalments').value : 0);
	if (!DB.planner) DB.planner = { income: 100000 };
	DB.planner.income = num(el('planner-income') ? el('planner-income').value : 0);
	pushActivity('settings', '🏢 Corporate settings saved');
	persist();
	renderCorporate();
	renderDashboard();
	notify('Corporate settings saved.', 'success');
}

/* ══ Non-profit tab ══ */
function renderNonprofitOutputs() {
	var s = computeNpoSummary();
	var stats = el('npo-stats');
	if (stats) {
		var pctProgram = s.allocationTotal > 0 ? Math.round(s.allocation.program / s.allocationTotal * 100) : 0;
		stats.innerHTML =
			statCard('Revenue', money(s.revenue), 'donations + grants + program + other', 'inc') +
			statCard('Expenses', money(s.expenses), activeTransactions().filter(function (t) { return t.type === 'expense'; }).length + ' expense tx', 'exp') +
			statCard(s.surplus >= 0 ? 'Surplus' : 'Deficit', money(Math.abs(s.surplus)), 'revenue − expenses', 'net') +
			statCard('Program share', pctProgram + '%', 'of allocated expenses', '') +
			statCard('Federal ' + s.taxLabel + ' paid', money(s.federalGstPaid), 'on eligible expenses', '') +
			statCard('GST/HST rebate (est.)', money(s.rebate), s.orgType === 'charity' ? '50% of federal portion' : 'NPO — not eligible', '');
	}
	var rev = el('npo-revenue');
	if (rev) {
		var rows = [
			['Donations received', s.donations], ['Grants & funding', s.grants], ['Program / service revenue', s.programRevenue],
			['Fundraising revenue', s.fundraisingRevenue], ['Other revenue', s.otherRevenue]
		];
		rev.innerHTML = '<div class="table-wrap"><table class="data-table"><tbody>' + rows.map(function (r) {
			return '<tr><td>' + esc(r[0]) + '</td><td class="num">' + money(r[1]) + '</td></tr>';
		}).join('') + '<tr><td><strong>Total revenue</strong></td><td class="num"><strong>' + money(s.revenue) + '</strong></td></tr></tbody></table></div>';
	}
	var alloc = el('npo-allocation');
	if (alloc) {
		var rows2 = [['Program / charitable activities', s.allocation.program], ['Administration & operations', s.allocation.admin], ['Fundraising', s.allocation.fundraising]];
		alloc.innerHTML = '<div class="table-wrap"><table class="data-table"><tbody>' + rows2.map(function (r) {
			var pct = s.allocationTotal > 0 ? Math.round(r[1] / s.allocationTotal * 100) : 0;
			return '<tr><td>' + esc(r[0]) + '</td><td class="num">' + money(r[1]) + '</td><td class="num">' + pct + '%</td></tr>';
		}).join('') + '<tr><td><strong>Total expenses</strong></td><td class="num"><strong>' + money(s.allocationTotal) + '</strong></td><td class="num">100%</td></tr></tbody></table></div>' +
			'<p class="muted" style="margin-top:10px;font-size:12.5px">Each expense transaction has an allocation field (defaults by category) that you can edit from the transaction ledger.</p>';
	}
	var rebate = el('npo-rebate');
	if (rebate) {
		var note = s.orgType === 'charity'
			? 'Registered charities can claim a 50% rebate of the federal portion of GST/HST paid on eligible purchases (use Form GST66 for the federal part; HST provinces may have a separate rebate form). Keep receipts and confirm eligibility with an accountant.'
			: s.orgType === 'npo'
				? 'Non-profit organizations are generally not eligible for the charity GST/HST rebate. If the organization is not registered for GST/HST, it still pays GST/HST on purchases and should record it as an expense.'
				: 'Informal groups cannot claim the charity GST/HST rebate. Track donations, expenses and allocation for your own records.';
		rebate.innerHTML = '<div class="tax-glance">' +
			'<div class="tax-tile"><div class="tt-label">Federal ' + s.taxLabel + ' paid on expenses</div><div class="tt-value">' + money(s.federalGstPaid) + '</div><div class="tt-sub">estimated from ledger</div></div>' +
			'<div class="tax-tile"><div class="tt-label">Rebate rate</div><div class="tt-value">' + (s.rebateRate ? Math.round(s.rebateRate * 100) + '%' : '0%') + '</div><div class="tt-sub">' + (s.orgType === 'charity' ? 'registered charity' : 'not eligible') + '</div></div>' +
			'<div class="tax-tile tax"><div class="tt-label">Estimated GST/HST rebate</div><div class="tt-value">' + money(s.rebate) + '</div><div class="tt-sub">planning estimate</div></div>' +
			'</div><p class="muted" style="margin-top:12px">' + esc(note) + '</p>';
	}
}
function renderNonprofit() {
	var n = DB.npo || {};
	if (el('npo-orgType') && document.activeElement !== el('npo-orgType')) el('npo-orgType').value = n.orgType || 'npo';
	var regParts = parseBusinessAccountNumber(n.regNumber || '', 'RR');
	if (el('npo-regBn') && document.activeElement !== el('npo-regBn')) el('npo-regBn').value = regParts.businessNumber || '';
	if (el('npo-regAcc') && document.activeElement !== el('npo-regAcc')) el('npo-regAcc').value = regParts.accountNumber || (regParts.businessNumber.length === 9 ? '0001' : '');
	updateBusinessAccountPreview('npo-regBn', 'npo-regAcc', 'npo-regNumber-preview', 'RR', 'Charity registration number');
	renderNonprofitOutputs();
}
function saveNpoSettings() {
	if (isReadOnly) return;
	var regBn = el('npo-regBn') ? digitsOnly(el('npo-regBn').value, 9) : '';
	var regAcc = el('npo-regAcc') ? digitsOnly(el('npo-regAcc').value, 4) : '';
	if (regBn && regBn.length !== 9) { notify('Charity registration number needs the full 9-digit Business Number (example: 123456789 RR 0001).', 'warning'); return; }
	if (!regBn && regAcc) { notify('Enter the 9-digit Business Number first, then the 4-digit charity account (usually 0001).', 'warning'); return; }
	DB.npo.orgType = el('npo-orgType') ? el('npo-orgType').value : 'npo';
	DB.npo.regNumber = regBn ? buildBusinessAccountNumber(regBn, regAcc || '0001', 'RR') : '';
	pushActivity('settings', '🤝 Non-profit settings saved');
	persist();
	renderNonprofit();
	renderDashboard();
	notify('Non-profit settings saved.', 'success');
}

/* ══ Settings ══ */
function renderSettings() {
	var pr = DB.profile;
	populateCountrySelect('set-country', pr.country);
	populateProvinceSelect('set-province', pr.country, pr.province);
	populateYearSelect('set-taxYear', pr.taxYear);
	qsa('input[name="set-entityType"]').forEach(function (r) { r.checked = r.value === pr.entityType; });
	var set = function (id, val) { var n = el(id); if (n && document.activeElement !== n) n.value = val; };
	set('set-businessName', pr.businessName || '');
	set('set-gstRegistered', pr.gstRegistered);
	var gstParts = parseBusinessAccountNumber(pr.gstNumber || '', 'RT');
	set('set-gstBn', gstParts.businessNumber || '');
	set('set-gstAcc', gstParts.accountNumber || (gstParts.businessNumber.length === 9 ? '0001' : ''));
	updateBusinessAccountPreview('set-gstBn', 'set-gstAcc', 'set-gstNumber-preview', 'RT', 'GST/HST number');
	set('set-gstFrequency', pr.gstFrequency);
	set('set-pstRegistered', pr.pstRegistered);
	set('set-industry', pr.industry);
	set('set-employmentIncome', pr.employmentIncome ? num(pr.employmentIncome) : '');
	set('set-otherIncome', pr.otherIncome ? num(pr.otherIncome) : '');
}
function saveSettings() {
	if (isReadOnly) return;
	var countryCode = el('set-country') ? el('set-country').value : 'CA';
	if (!COUNTRIES[countryCode]) countryCode = 'CA';
	var country = COUNTRIES[countryCode];
	var provinceCode = el('set-province') ? el('set-province').value : country.defaultProvince;
	if (!country.provinces.some(function (p) { return p.code === provinceCode; })) provinceCode = country.defaultProvince;
	var ty = parseInt(el('set-taxYear') ? el('set-taxYear').value : '', 10);
	if (!ty || ty < 2015 || ty > 2035) { notify('Enter a valid tax year (e.g. 2026).', 'warning'); return; }
	var radio = qsa('input[name="set-entityType"]').find(function (r) { return r.checked; });
	var chosenEntity = radio ? radio.value : currentMode();
	if (!ENTITY_TYPES[chosenEntity]) chosenEntity = 'soleProp';
	var gstBn = el('set-gstBn') ? digitsOnly(el('set-gstBn').value, 9) : '';
	var gstAcc = el('set-gstAcc') ? digitsOnly(el('set-gstAcc').value, 4) : '';
	if (gstBn && gstBn.length !== 9) { notify('GST/HST Business Number must be exactly 9 digits (example: 123456789 RT 0001).', 'warning'); return; }
	if (!gstBn && gstAcc) { notify('Enter the 9-digit Business Number first, then the 4-digit GST/HST account (usually 0001).', 'warning'); return; }
	var oldMode = currentMode();
	DB.profile.country = countryCode;
	DB.profile.province = provinceCode;
	DB.profile.entityType = chosenEntity;
	DB.profile.taxYear = ty;
	DB.profile.businessName = el('set-businessName') ? el('set-businessName').value.trim().slice(0, 120) : '';
	DB.profile.gstRegistered = el('set-gstRegistered') ? el('set-gstRegistered').value : 'no';
	DB.profile.gstNumber = gstBn ? buildBusinessAccountNumber(gstBn, gstAcc || '0001', 'RT') : '';
	DB.profile.gstFrequency = el('set-gstFrequency') ? el('set-gstFrequency').value : 'annual';
	DB.profile.pstRegistered = el('set-pstRegistered') ? el('set-pstRegistered').value : 'no';
	DB.profile.industry = el('set-industry') ? el('set-industry').value : 'other';
	DB.profile.employmentIncome = el('set-employmentIncome') ? num(el('set-employmentIncome').value) : 0;
	DB.profile.otherIncome = el('set-otherIncome') ? num(el('set-otherIncome').value) : 0;
	DB.profile.setupComplete = true;
	if (oldMode !== chosenEntity) resetChecklistForMode();
	else ensureChecklist();
	pushActivity('settings', '⚙ Profile updated (' + ENTITY_TYPES[chosenEntity].short + ', ' + provinceCode + ', ' + ty + ')');
	persist();
	updateModeUI();
	refreshAll();
	notify('Settings saved.', 'success');
}
function saveGstAdj() {
	if (isReadOnly) return;
	DB.gstAdj.debits = num(el('gst-adj-debits').value);
	DB.gstAdj.credits = num(el('gst-adj-credits').value);
	persist(); refreshAll();
	notify('GST/HST adjustments saved.', 'success');
}
function resetTool() {
	if (isReadOnly) return;
	modalConfirm('Reset everything?', 'This permanently deletes ALL documents, transactions, payroll, checklist and chat data for this record. This cannot be undone.', function () {
		DB = normalizeDB(null);
		DB.checklist = [];
		CHAT.messages = [];
		_activeSessionId = '';
		_sessions = [];
		persist();
		refreshAll();
		openSetupWizard();
		notify('Tool reset complete — choose your setup again.', 'info');
	});
}

/* ══ Reports ══ */
function buildPackageHtml() {
	var mode = currentMode();
	var info = modeInfo();
	var t = ledgerTotals();
	var gst = gstTotals();
	var summary = primaryTaxSummary();
	var st = salesTaxConfig();
	var provName = provinceNameOf(currentProvince());
	var incCats = byCategory('income');
	var expCats = byCategory('expense');
	function catTable(list) {
		if (!list.length) return '<p style="font-size:12.5px;color:#6b7280">No transactions in this section.</p>';
		return '<table style="width:100%;border-collapse:collapse;font-size:12.5px">' +
			list.map(function (c) {
				return '<tr><td style="padding:4px 6px;border-bottom:1px solid #e5e7eb">' + esc(c.label) + '</td><td style="text-align:right;padding:4px 6px;border-bottom:1px solid #e5e7eb">' + money(c.amount) + '</td></tr>';
			}).join('') + '</table>';
	}
		function txTable() {
		var transactionRows = activeTransactions().map(function (transaction) {
			return {
				rowType: 'transaction', date: transaction.date, description: transaction.description, category: catLabel(transaction.category),
				amount: num(transaction.amount), type: transaction.type, gstAmount: txGst(transaction), isInvoicePayment: transactionIsInvoicePayment(transaction)
			};
		});
		var invoiceRows = invoiceRevenueDocuments().map(function (doc) {
			var invoiceNumber = doc.evidence && doc.evidence.invoiceNumber ? ' #' + doc.evidence.invoiceNumber : '';
			return {
				rowType: 'invoice', date: evidenceDocDate(doc), description: 'Invoice revenue - ' + (evidenceDocVendor(doc) || doc.name) + invoiceNumber,
				category: catLabel('sales'), amount: evidenceDocAmount(doc), type: 'income', gstAmount: invoiceDocumentGstAmount(doc), isInvoicePayment: false
			};
		});
		var rows = transactionRows.concat(invoiceRows).sort(function (left, right) { return String(right.date) > String(left.date) ? 1 : -1; });
		if (!rows.length) return '<p style="font-size:12.5px;color:#6b7280">No accepted transactions or invoice revenue loaded.</p>';
		return '<table style="width:100%;border-collapse:collapse;font-size:11px">' +
			'<tr style="background:#f3f4f6"><th style="text-align:left;padding:4px 6px">Date</th><th style="text-align:left;padding:4px 6px">Description</th><th style="text-align:left;padding:4px 6px">Category</th><th style="text-align:right;padding:4px 6px">' + st.taxLabel + '</th><th style="text-align:right;padding:4px 6px">Amount</th></tr>' +
			rows.map(function (row) {
				var descriptionText = esc(row.description) + (row.isInvoicePayment ? ' <span style="color:#b45309;font-weight:600">(payment settlement - excluded from revenue)</span>' : '') + (row.rowType === 'invoice' ? ' <span style="color:#166534;font-weight:600">(revenue)</span>' : '');
				var gstText = row.isInvoicePayment ? '' : (row.gstAmount ? money(row.gstAmount) : '');
				var amountPrefix = row.isInvoicePayment ? '' : (row.type === 'income' ? '+' : '−');
				return '<tr><td style="padding:3px 6px;border-bottom:1px solid #f0f1f4">' + (row.date ? fmtDate(row.date) : '—') + '</td>' +
					'<td style="padding:3px 6px;border-bottom:1px solid #f0f1f4">' + descriptionText + '</td>' +
					'<td style="padding:3px 6px;border-bottom:1px solid #f0f1f4">' + esc(row.category) + '</td>' +
					'<td style="text-align:right;padding:3px 6px;border-bottom:1px solid #f0f1f4">' + gstText + '</td>' +
					'<td style="text-align:right;padding:3px 6px;border-bottom:1px solid #f0f1f4">' + amountPrefix + money(row.amount) + '</td></tr>';
			}).join('') + '</table>';
	}
function summaryRows() {
		var rows = [];
		if (mode === 'corporation') {
			rows = [
				['Revenue', money(t.bizInc)], ['Expenses', money(t.bizExp)], ['Net income', money(t.bizNet)],
				['Corporate tax estimate', money(summary.amount)], ['After-tax income', money(summary.afterTax)],
				['Closing retained earnings (est.)', money(summary.closingRetainedEarnings)],
				['' + st.taxLabel + ' collected / ITCs / net', money(gst.collected) + ' / ' + money(gst.itc) + ' / ' + money(gst.net)]
			];
		} else if (mode === 'nonprofit') {
			rows = [
				['Revenue', money(summary.revenue)], ['— Donations received', money(summary.donations)], ['— Grants & funding', money(summary.grants)],
				['Expenses', money(summary.expenses)], [summary.surplus >= 0 ? 'Surplus' : 'Deficit', money(summary.surplus)],
				['Program / admin / fundraising', money(summary.allocation.program) + ' / ' + money(summary.allocation.admin) + ' / ' + money(summary.allocation.fundraising)],
				['GST/HST rebate estimate', money(summary.rebate)]
			];
		} else {
			rows = [
				['Business revenue', money(t.bizInc)], ['Employment + other personal income', money(t.personal)],
				['Expenses', money(t.exp)], ['Net business income', money(t.bizNet)],
				[st.taxLabel + ' collected / ITCs / net', money(gst.collected) + ' / ' + money(gst.itc) + ' / ' + money(gst.net)],
				['Personal income tax + ' + (summary.provinceCode === 'QC' ? 'QPP' : 'CPP') + ' (est.)', money(summary.amount + (summary.cpp || 0))]
			];
		}
		return rows.map(function (r) {
			return '<tr><td style="padding:4px 0">' + esc(r[0]) + '</td><td style="text-align:right;font-weight:700">' + r[1] + '</td></tr>';
		}).join('');
	}
	var excludedTransactionCount = pendingTransactions().length + ignoredTransactions().length;
	var pendingTransactionsNote = excludedTransactionCount
		? '<p style="font-size:12.5px;color:#a94a08;margin:6px 0 10px">' + excludedTransactionCount + ' transaction(s) are still pending review or ignored and are not included in the totals or table above.</p>'
		: '';
	var checklistHtml = DB.checklist.map(function (c) {
		return '<li>' + (c.done ? '✅' : '⬜') + ' ' + esc(c.label) + '</li>';
	}).join('');
	var docsHtml = DB.docs.map(function (d) {
		var evidenceLinkNote = '';
		if (isEvidenceOnlyDocKind(d.kind)) {
			evidenceLinkNote = transactionsLinkedToDoc(d.id).length ? ' — linked as evidence' : ' — not linked yet';
		}
		return '<li>' + esc(d.name) + ' — ' + esc(docKindInfo(d.kind).label) + evidenceLinkNote + ' — <a href="' + esc(d.url) + '">open source</a></li>';
	}).join('') || '<li>No documents loaded.</li>';
	var ccaHtml = (DB.assets || []).length
		? '<h2 style="font-size:16px;border-bottom:2px solid #0f766e;padding-bottom:4px;margin-top:18px">Capital assets (CCA estimate)</h2><ul style="font-size:12.5px">' +
			DB.assets.map(function (a) { return '<li>' + esc(a.description) + ' — ' + money(a.cost) + ' · first-year CCA ' + money(a.ccaAmount) + '</li>'; }).join('') + '</ul>'
		: '';
	var payrollHtml = (DB.payroll || []).length
		? '<h2 style="font-size:16px;border-bottom:2px solid #0f766e;padding-bottom:4px;margin-top:18px">Payroll summary</h2>' +
			'<table style="width:100%;border-collapse:collapse;font-size:12px"><tr style="background:#f3f4f6"><th style="text-align:left;padding:4px 6px">Employee</th><th style="text-align:right;padding:4px 6px">Gross</th><th style="text-align:right;padding:4px 6px">Tax withheld</th><th style="text-align:right;padding:4px 6px">CPP/QPP</th><th style="text-align:right;padding:4px 6px">EI</th></tr>' +
			DB.payroll.map(function (p) { return '<tr><td style="padding:3px 6px;border-bottom:1px solid #f0f1f4">' + esc(p.employee) + '</td><td style="text-align:right;padding:3px 6px;border-bottom:1px solid #f0f1f4">' + money(p.gross) + '</td><td style="text-align:right;padding:3px 6px;border-bottom:1px solid #f0f1f4">' + money(p.taxWithheld) + '</td><td style="text-align:right;padding:3px 6px;border-bottom:1px solid #f0f1f4">' + money(num(p.cppEmployee) + num(p.cppEmployer)) + '</td><td style="text-align:right;padding:3px 6px;border-bottom:1px solid #f0f1f4">' + money(num(p.eiEmployee) + num(p.eiEmployer)) + '</td></tr>'; }).join('') + '</table>'
		: '';
	var subtitle = (DB.profile.businessName || 'Taxpayer') + ' · Canada · ' + provName + ' · ' + info.label + (info.hasGst ? ' · ' + st.taxLabel + ' ' + (DB.profile.gstRegistered === 'yes' ? 'registered' : 'not registered') : '');
	return '<div style="font-family:Arial,Helvetica,sans-serif;color:#111827;max-width:820px;margin:0 auto;padding:28px">' +
		'<h1 style="font-size:24px;margin:0 0 4px">🍁 Tax Preparation Package — ' + esc(DB.profile.taxYear) + '</h1>' +
		'<div style="color:#6b7280;font-size:13px;margin-bottom:20px">' + esc(subtitle) + '</div>' +
		'<h2 style="font-size:16px;border-bottom:2px solid #0f766e;padding-bottom:4px">Summary</h2>' +
		'<table style="width:100%;font-size:13px;margin-bottom:18px">' + summaryRows() + '</table>' +
		'<h2 style="font-size:16px;border-bottom:2px solid #0f766e;padding-bottom:4px">Income by category</h2>' + catTable(incCats) +
		'<h2 style="font-size:16px;border-bottom:2px solid #0f766e;padding-bottom:4px;margin-top:18px">Expenses by category</h2>' + catTable(expCats) +
		'<h2 style="font-size:16px;border-bottom:2px solid #0f766e;padding-bottom:4px;margin-top:18px">Transaction ledger (accepted)</h2>' + pendingTransactionsNote + txTable() +
		ccaHtml + payrollHtml +
		'<h2 style="font-size:16px;border-bottom:2px solid #0f766e;padding-bottom:4px;margin-top:18px">' + esc(st.taxLabel) + ' summary</h2>' +
		'<p style="font-size:12.5px">' + esc(st.taxLabel) + ' collected (box 103): <strong>' + money(gst.collected) + '</strong> · ITCs (box 108): <strong>' + money(gst.itc) + '</strong> · Net (box 109): <strong>' + money(gst.net) + '</strong>' + (st.provRate ? ' · ' + esc(st.provName) + ' paid: <strong>' + money(gst.pstPaid) + '</strong>' : '') + '</p>' +
		'<h2 style="font-size:16px;border-bottom:2px solid #0f766e;padding-bottom:4px;margin-top:18px">Document register</h2><ul style="font-size:12.5px">' + docsHtml + '</ul>' +
		'<h2 style="font-size:16px;border-bottom:2px solid #0f766e;padding-bottom:4px;margin-top:18px">Checklist &amp; open items</h2><ul style="font-size:12.5px">' + checklistHtml + '</ul>' +
		'<p style="color:#9ca3af;font-size:11px;margin-top:24px;border-top:1px solid #e5e7eb;padding-top:10px">Prepared with Tax Preparation (AI-assisted) on ' + new Date().toLocaleDateString('en-CA') + '. Figures are derived from loaded documents and AI classification — review against source documents and confirm with an accountant before filing with the CRA. Tax estimates are planning aids only.</p>' +
		'</div>';
}
function buildGstHtml() {
	var gst = gstTotals();
	var st = salesTaxConfig();
	var provName = provinceNameOf(currentProvince());
	return '<div style="font-family:Arial,Helvetica,sans-serif;color:#111827;max-width:820px;margin:0 auto;padding:28px">' +
		'<h1 style="font-size:22px;margin:0 0 4px">🧾 ' + esc(st.taxLabel) + ' Summary — ' + esc(DB.profile.taxYear) + '</h1>' +
		'<div style="color:#6b7280;font-size:13px;margin-bottom:18px">' + esc(DB.profile.businessName || 'Taxpayer') + ' · ' + esc(provName) + ' · ' + esc(st.taxLabel) + ' ' + pctText(st.taxRate) + (st.provRate ? ' + ' + esc(st.provLabel) + ' ' + pctText(st.provRate) : '') + ' · Filing: ' + esc(DB.profile.gstFrequency) + '</div>' +
		'<table style="width:100%;font-size:13px;margin-bottom:18px">' +
		'<tr><td style="padding:5px 0">' + esc(st.taxLabel) + ' collected on sales (box 103)</td><td style="text-align:right;font-weight:700">' + money(gst.collected) + '</td></tr>' +
		'<tr><td style="padding:5px 0">Input tax credits (box 108)</td><td style="text-align:right;font-weight:700">' + money(gst.itc) + '</td></tr>' +
		'<tr><td style="padding:5px 0">Other adjustments (box 104/107)</td><td style="text-align:right;font-weight:700">' + money(num(DB.gstAdj.debits) - num(DB.gstAdj.credits)) + '</td></tr>' +
		'<tr style="font-size:15px"><td style="padding:8px 0;border-top:2px solid #111827"><strong>Net ' + esc(st.taxLabel) + ' (box 109)</strong></td><td style="text-align:right;font-weight:800;border-top:2px solid #111827">' + money(gst.net) + (gst.net >= 0 ? ' payable' : ' refund') + '</td></tr>' +
		'</table>' +
		'<h2 style="font-size:15px">Monthly detail</h2>' +
		'<table style="width:100%;border-collapse:collapse;font-size:12px">' +
		'<tr style="background:#f3f4f6"><th style="text-align:left;padding:4px 6px">Month</th><th style="text-align:right;padding:4px 6px">Collected</th><th style="text-align:right;padding:4px 6px">ITCs</th><th style="text-align:right;padding:4px 6px">Net</th></tr>' +
		MONTHS_SHORT.map(function (n, i) {
			var m = gst.monthly[i + 1];
			return '<tr><td style="padding:3px 6px;border-bottom:1px solid #f0f1f4">' + n + '</td>' +
				'<td style="text-align:right;padding:3px 6px;border-bottom:1px solid #f0f1f4">' + money(m.col) + '</td>' +
				'<td style="text-align:right;padding:3px 6px;border-bottom:1px solid #f0f1f4">' + money(m.itc) + '</td>' +
				'<td style="text-align:right;padding:3px 6px;border-bottom:1px solid #f0f1f4">' + money(m.col - m.itc) + '</td></tr>';
		}).join('') + '</table>' +
		(st.provRate ? '<p style="color:#6b7280;font-size:12px;margin-top:20px">' + esc(st.provName) + ' paid on purchases (' + money(gst.pstPaid) + ') is generally not recoverable for most businesses — record it as an expense. Verify with an accountant.</p>' : '') +
		'</div>';
}
function exportPdf(html, filename) {
	tool.requestExportPdf({ html: html, filename: filename }, function (err, file) {
		if (err) { notify('Export failed: ' + err, 'error'); return; }
		notify('Export ready: ' + file.name, 'success');
		tool.openUrl(file.url);
	});
}
function exportPackage() { exportPdf(buildPackageHtml(), 'tax-preparation-package-' + DB.profile.taxYear); }
function exportGst() { exportPdf(buildGstHtml(), 'gst-hst-summary-' + DB.profile.taxYear); }

/* ══ Modal ══ */
function openModal(html, extraClass) {
	var ov = el('modal-overlay');
	var box = el('modal-box');
	if (!ov || !box) return;
	box.className = 'modal' + (extraClass ? ' ' + extraClass : '');
	box.innerHTML = html;
	box.scrollTop = 0;
	ov.style.display = 'flex';
}function closeModal() {
	var ov = el('modal-overlay');
	if (ov) ov.style.display = 'none';
	var modalBox = el('modal-box');
	if (modalBox) modalBox.innerHTML = '';
	_pendingWorkbookUpload = null;
	_pendingAiClassificationProposals = [];
	_activeMatchModalContext = null;
}function modalConfirm(title, message, onYes) {
	openModal('<div class="modal-title">' + esc(title) + '</div>' +
		'<p class="muted">' + esc(message) + '</p>' +
		'<div class="modal-actions"><button class="btn" onclick="closeModal()">Cancel</button>' +
		'<button class="btn btn-danger-ghost" id="m-yes">Yes, continue</button></div>');
	var b = el('m-yes');
	if (b) b.onclick = function () { closeModal(); onYes(); };
}

/* ══ Navigation / theme / readonly ══ */
function navigate(page) {
	var sec = el('sec-' + page);
	if (!sec) page = 'dashboard';
	if (sec && sec.classList.contains('mode-hidden')) page = 'dashboard';
	if (el('sec-' + page)) {
		qsa('.nav-item').forEach(function (n) { n.classList.toggle('active', n.getAttribute('data-page') === page); });
		qsa('.section').forEach(function (s) { s.classList.remove('active'); });
		el('sec-' + page).classList.add('active');
		_currentPage = page;
	}
	try { tool.resize(); } catch (e) {}
}
function applyTheme(t) {
	document.documentElement.setAttribute('data-theme', t);
	var i = el('theme-icon');
	if (i) i.textContent = t === 'dark' ? '☀️' : '🌙';
}
function toggleTheme() {
	DB._theme = DB._theme === 'dark' ? 'light' : 'dark';
	applyTheme(DB._theme);
	persist();
}
function lockUI(ro) {
	isReadOnly = !!ro;
	document.body.classList.toggle('is-ro', isReadOnly);
}

/* ══ Refresh all ══ */
function refreshAll() {
	if (!DB) return;
	ensureBuiltInSuggestions();
	renderTopbar();
	updateModeUI();
	renderDashboard();
	renderDocuments();
	renderTransactions();
	renderFinder();
	renderPayroll();
	renderCorporate();
	renderNonprofit();
	renderGst();
	renderSaver();
	renderSettings();
	renderChatMessages();
	renderSessionList();
	updateNavBadges();
	applyTheme(DB._theme || 'light');
}

/* ══ Event binding ══ */
function bindEvents() {
	qsa('.nav-item').forEach(function (n) {
		n.onclick = function () { navigate(this.getAttribute('data-page')); };
	});
	el('theme-toggle').onclick = toggleTheme;
	var genericUploadButton = el('btn-upload-docs2');
	if (genericUploadButton) genericUploadButton.onclick = function (e) { if (e) e.stopPropagation(); openUploadDocModal(_docsTab); };
	var dropzoneElement = el('doc-dropzone');
	if (dropzoneElement) dropzoneElement.onclick = function () { openUploadDocModal(_docsTab); };
	var tabUploadButton = el('btn-upload-tab');
	if (tabUploadButton) tabUploadButton.onclick = function () { openUploadDocModal(_docsTab); };
	if (el('btn-upload-compact')) el('btn-upload-compact').onclick = function (e) { if (e) e.stopPropagation(); openUploadDocModal(_docsTab); };
	if (el('btn-bulk-upload')) el('btn-bulk-upload').onclick = function () { openBulkEvidenceUploadModal(_docsTab); };
	if (el('tx-select-all')) el('tx-select-all').onchange = function () { toggleAllVisibleTransactions(this.checked); };
	if (el('btn-delete-selected')) el('btn-delete-selected').onclick = deleteSelectedTransactions;
	if (el('btn-delete-all-tx')) el('btn-delete-all-tx').onclick = deleteAllTransactions;
	if (el('btn-classify-accept')) el('btn-classify-accept').onclick = function () { setSelectedTransactionsReviewStatus('accepted'); };
	if (el('btn-classify-review')) el('btn-classify-review').onclick = function () { setSelectedTransactionsReviewStatus('pending'); };
	if (el('btn-classify-reject')) el('btn-classify-reject').onclick = function () { setSelectedTransactionsReviewStatus('ignored'); };
	qsa('.docs-tab').forEach(function (tab) {
		tab.onclick = function () { _docsTab = normalizeDocKind(this.getAttribute('data-kind')); renderDocuments(); };
	});
	el('btn-analyze-all').onclick = analyzeAll;
	el('btn-add-tx').onclick = function () { openTxModal(null); };
	el('tx-type-filter').onchange = function () { renderTransactions(); };
	if (el('tx-status-filter')) el('tx-status-filter').onchange = function () { renderTransactions(); };
	el('tx-cat-filter').onchange = function () { renderTransactions(); };
	if (el('tx-entity-filter')) el('tx-entity-filter').onchange = function () { renderTransactions(); };
	el('tx-search').oninput = function () { renderTransactions(); };
	if (el('tx-match-filter')) el('tx-match-filter').onchange = function () { renderTransactions(); };
	if (el('tx-sort')) el('tx-sort').onchange = function () { renderTransactions(); };
	if (el('btn-tx-clear-filters')) el('btn-tx-clear-filters').onclick = clearTransactionFilters;
	el('btn-reclassify-ai').onclick = reclassifyAI;
	el('btn-finder-interview').onclick = startInterview;
	el('btn-finder-scan').onclick = quickScan;
	if (el('btn-add-cca')) el('btn-add-cca').onclick = addCcaAsset;
	el('btn-save-gst-adj').onclick = saveGstAdj;
	el('btn-saver-ai').onclick = askSaverAI;
	el('btn-save-settings').onclick = saveSettings;
	if (el('btn-open-setup')) el('btn-open-setup').onclick = openSetupWizard;
	el('btn-reset-tool').onclick = resetTool;
	el('btn-export-package').onclick = exportPackage;
	el('btn-export-gst').onclick = exportGst;
	el('btn-new-chat').onclick = newChat;
	el('chat-send').onclick = function () { sendChat(el('chat-input').value); };
	el('chat-input').addEventListener('keydown', function (e) {
		if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(el('chat-input').value); }
	});
	el('chat-input').addEventListener('input', function () {
		this.style.height = 'auto';
		this.style.height = Math.min(this.scrollHeight, 120) + 'px';
	});
	qsa('#chat-quick-chips .chip').forEach(function (c) {
		c.onclick = function () { sendChat(this.getAttribute('data-q')); };
	});
	qsa('[data-nav]').forEach(function (b) {
		b.onclick = function () { navigate(this.getAttribute('data-nav')); };
	});
	// Setup wizard
	if (el('btn-setup-start')) el('btn-setup-start').onclick = completeSetup;
	if (el('setup-country')) el('setup-country').onchange = function () {
		populateProvinceSelect('setup-province', this.value, null);
	};
	if (el('setup-province')) el('setup-province').onchange = function () {
		// keep selection; no recalculation needed until save
	};
	// Settings selects
	if (el('set-country')) el('set-country').onchange = function () {
		populateProvinceSelect('set-province', this.value, null);
		if (el('set-pstRegistered')) el('set-pstRegistered').value = 'no';
	};
	// Formatted CRA program account fields: 9-digit Business Number + RT/RR + 4-digit account
	bindBusinessAccountInputs('set-gstBn', 'set-gstAcc', 'set-gstNumber-preview', 'RT', 'GST/HST number');
	bindBusinessAccountInputs('npo-regBn', 'npo-regAcc', 'npo-regNumber-preview', 'RR', 'Charity registration number');
	// New mode tabs
	if (el('btn-save-corp')) el('btn-save-corp').onclick = saveCorpSettings;
	if (el('planner-income')) el('planner-income').onchange = function () {
		if (!DB.planner) DB.planner = { income: 0 };
		DB.planner.income = num(this.value);
		persist();
		renderCorporateOutputs();
		renderDashboard();
	};
	if (el('btn-pay-estimate')) el('btn-pay-estimate').onclick = estimatePayrollFromInputs;
	if (el('btn-add-payroll')) el('btn-add-payroll').onclick = addPayrollRecord;
	if (el('btn-save-npo')) el('btn-save-npo').onclick = saveNpoSettings;
	if (el('npo-orgType')) el('npo-orgType').onchange = function () {
		DB.npo.orgType = this.value;
		persist();
		renderNonprofitOutputs();
		renderDashboard();
	};
	el('modal-overlay').addEventListener('click', function (e) { if (e.target === this) closeModal(); });
	document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
}

/* ══ Boot ══ */
tool.onReady(function (val) {
	DB = normalizeDB(val);
	ensureChecklist();
	CHAT.messages = DB.chatMessages || [];
	_activeSessionId = DB.activeSessionId || '';

	tool.declareOutput({
		type: 'object',
		description: 'Tax Preparation — Canadian personal, sole proprietor, corporate and non-profit profile, documents, ledger, assets, payroll, GST and AI suggestions',
		properties: {
			profile: { type: 'object' },
			corp: { type: 'object' },
			npo: { type: 'object' },
			planner: { type: 'object' },
			docs: { type: 'array' },
			transactions: { type: 'array' },
			assets: { type: 'array' },
			payroll: { type: 'array' },
			checklist: { type: 'array' },
			suggestions: { type: 'array' }
		}
	});
	tool.declareParams([
		{ name: 'allowAi', label: 'Enable AI Prompt Relay', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Required for document analysis, expense/credit finder and the tax assistant chat.' },
		{ name: 'allowUpload', label: 'Enable File Upload', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Required to load invoices, receipts and bank statements.' },
		{ name: 'allowBinaryUpload', label: 'Enable Multi-file Upload', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Lets the bulk upload dialog accept multiple files at once and send each to CMS storage with tool.requestUploadBinary. Requires the field setting allowBinaryUpload; without it, Add one file still works.' },
		{ name: 'allowFileFetch', label: 'Enable Large-file Download', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Reads Excel (.xlsx) bank statements sheet by sheet so each sheet can be mapped to a month. Requires the field setting allowFileFetch; without it, Excel files fall back to plain extracted text.' },
		{ name: 'allowFileContent', label: 'Enable File Content Extraction', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Extracts text from PDF/DOCX/XLSX/CSV files for AI analysis. Text-based PDFs use their text layer when browser-side PDF tools are enabled.' },
		{ name: 'allowAiVision', label: 'Enable AI Vision for Invoice PDFs', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Reads rendered PDF invoice/bill pages with tool.requestAIVision so customer, line items and grand total keep their layout context. Falls back to PDF text-layer extraction when off or unavailable.' },
		{ name: 'allowObjectCRUD', label: 'Enable CMS Object CRUD', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Stores AI chat history in ai-chat-sessions-uniconbaseapps. Also add that type to allowedObjectTypes (role editor, scope instance).' },
		{ name: 'allowExportPdf', label: 'Enable PDF Export', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Enables the Tax Preparation Package and GST/HST summary PDF export.' },
		{ name: 'taxYear', label: 'Default Tax Year', type: 'text', default: '2026', severity: 'optional', hint: 'Default tax year for the setup wizard. Rate tables: 2025 and 2026.' },
		{ name: 'docstab', label: 'Initial Documents Tab', type: 'text', default: '', severity: 'optional', hint: 'Optional document kind id to open on load (bank-statement, invoice-paid, invoice-sent, receipt, t4, donation-receipt, payroll, other).' }
	]);

	var missing = [];
	if (tool.param('allowAi', '') !== 'yes') missing.push({ name: 'allowAi', label: 'Enable AI Prompt Relay', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Set to "yes" to enable AI document analysis and chat.', reason: 'Document analysis, finder and chat all need tool.requestAI.' });
	if (tool.param('allowUpload', '') !== 'yes') missing.push({ name: 'allowUpload', label: 'Enable File Upload', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Set to "yes" to let users load invoices and statements.', reason: 'Cannot load invoices, receipts or bank statements without uploads.' });
	if (tool.param('allowFileContent', '') !== 'yes') missing.push({ name: 'allowFileContent', label: 'Enable File Content Extraction', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Set to "yes" to extract text from uploaded files.', reason: 'The AI needs extracted file text to find income and expenses.' });
	if (tool.param('allowObjectCRUD', '') !== 'yes') missing.push({ name: 'allowObjectCRUD', label: 'Enable CMS Object CRUD', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Set to "yes" and add ai-chat-sessions-uniconbaseapps (editor, instance) to allowedObjectTypes.', reason: 'AI chat history is stored in ai-chat-sessions-uniconbaseapps.' });
	if (missing.length) {
		tool.reportMissingParams(missing, 'This tax tool needs AI, upload and storage capabilities configured before it can analyze documents and keep chat history.');
	}

	var docTabParam = tool.param('docstab', '');
	if (docTabParam) _docsTab = normalizeDocKind(docTabParam);
	refreshAll();
	lockUI(tool.isReadOnly());
	bindEvents();
	resolveInstanceId();

	loadSessions(function (sessions) {
		var active = sessions.find(function (s) { return s.id === DB.activeSessionId; });
		if (active) {
			_activeSessionId = active.id;
			var dcb = ((active.productData || {}).data_categoriesBased || {});
			CHAT.messages = dcb.messages || [];
			DB.chatMessages = CHAT.messages;
		} else if (DB.chatMessages && DB.chatMessages.length) {
			var legacy = DB.chatMessages.slice();
			DB.chatMessages = [];
			persist();
			createSession(function (session) {
				if (!session) { CHAT.messages = legacy; DB.chatMessages = legacy; persist(); renderChatMessages(); return; }
				_activeSessionId = session.id;
				DB.activeSessionId = session.id;
				CHAT.messages = legacy;
				saveCurrentSession();
				autoTitleSession();
				persist();
				renderSessionList();
				renderChatMessages();
			});
		} else if (!DB.activeSessionId && !CHAT.messages.length) {
			_activeSessionId = '';
		}
		renderSessionList();
		renderChatMessages();
	});

	try { tool.reportValid(true); } catch (e) {}
	if (!DB.activity.length) pushActivity('setup', '👋 Welcome! Pick your country, province and filing type to begin.');
	if (!DB.profile.setupComplete) openSetupWizard();
	else closeSetupWizard();
	persist();
});

tool.onValueChange(function (v) {
	var snap = JSON.stringify(v || null);
	if (snap !== _lastRendered) {
		_lastRendered = snap;
		var wasSetupOpen = _setupWizardOpen;
		DB = normalizeDB(v);
		ensureChecklist();
		if (DB.profile.setupComplete) {
			closeSetupWizard();
			refreshAll();
			if (wasSetupOpen) navigate('dashboard');
		} else {
			refreshAll();
			openSetupWizard();
		}
	}
});
tool.onReadonlyChange(function (ro) { lockUI(ro); });
tool.onUserChange(function () { renderTopbar(); });
