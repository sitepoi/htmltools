const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', 'PERSONAL', 'GENERAL', 'personal-finance', 'tax-preparation', 'TaxPreparation');
const jsPath = path.join(root, 'app', 'TaxPreparation.js');
const cssPath = path.join(root, 'app', 'TaxPreparation.css');
const htmlPath = path.join(root, 'app', 'TaxPreparation.html');
const harnessPath = path.join(root, 'app', 'test-harness.html');
const OLD_BUILD = '2026-12-18-3';
const NEW_BUILD = '2026-12-18-4';

function read(filePath) { return fs.readFileSync(filePath, 'utf8'); }
function write(filePath, content) { fs.writeFileSync(filePath, content, 'utf8'); }
function replaceOnce(text, marker, replacement, label) {
	const first = text.indexOf(marker);
	if (first < 0) throw new Error('Missing marker for ' + label);
	if (text.indexOf(marker, first + marker.length) >= 0) throw new Error('Duplicate marker for ' + label);
	return text.slice(0, first) + replacement + text.slice(first + marker.length);
}
function replaceRange(text, startMarker, endMarker, replacement, label) {
	const start = text.indexOf(startMarker);
	if (start < 0) throw new Error('Missing start marker for ' + label);
	const end = text.indexOf(endMarker, start + startMarker.length);
	if (end < 0) throw new Error('Missing end marker for ' + label);
	return text.slice(0, start) + replacement + text.slice(end);
}

/* ── 1. JS ── */
let js = read(jsPath);
const jsEol = js.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
js = js.replace(/\r\n/g, '\n');
if (js.indexOf('/* js build ' + OLD_BUILD + ' */') < 0) throw new Error('JS build stamp not found');
if (js.indexOf("var TOOL_BUILD = '" + OLD_BUILD + "';") < 0) throw new Error('TOOL_BUILD not found');
js = js.replace('/* js build ' + OLD_BUILD + ' */', '/* js build ' + NEW_BUILD + ' */');
js = js.replace("var TOOL_BUILD = '" + OLD_BUILD + "';", "var TOOL_BUILD = '" + NEW_BUILD + "';");

const helpers = `function transactionMatchInfo(transaction) {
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
			? 'openTxModal(\\'' + transaction.id + '\\',{acceptPending:true})'
			: 'openTxModal(\\'' + transaction.id + '\\')';
		return '<div class="tx-match-cell">' +
			'<div class="tx-match-primary"><span class="badge warn">⚠ Not matched</span><span class="tx-match-note">' + stateDetail + '</span></div>' +
			'<div class="tx-match-actions">' +
				'<button type="button" class="btn btn-outline btn-sm tx-match-btn" title="Find the matching document using amount, date, name or AI" onclick="openTransactionMatchModal(\\'' + transaction.id + '\\')">🔍 ' + locateLabel + '</button>' +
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
	if (invoicePayment) html += '<div class="tx-match-note">Payment settlement - not extra revenue</div>';
	if (hasWarning) html += '<div class="tx-match-warnings">' + warningBadges + '</div>';
	html += '<div class="tx-evidence-links">' + matchInfo.docSummaries.map(function (item) {
		var openText = item.summary.amountKnown && item.summary.open > 0.02 ? ' · ' + money(item.summary.open) + ' open' : '';
		return '<button type="button" class="evidence-file-link" title="Open document preview" onclick="openDocViewer(\\'' + item.doc.id + '\\')">📄 ' + esc(item.doc.name) + openText + '</button>';
	}).join('') + '</div>';
	html += '<div class="tx-match-actions">' +
		'<button type="button" class="btn ' + (matchInfo.isPartial ? 'btn-outline' : 'btn-ghost') + ' btn-sm tx-split-btn" title="Split or adjust invoice and payment allocations" onclick="openAllocationModal(\\'transaction\\',\\'' + transaction.id + '\\')">⚖️ Split / allocations</button>' +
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
`;
js = replaceOnce(js, 'function renderEvidenceDocumentsCard() {', helpers + 'function renderEvidenceDocumentsCard() {', 'transaction match helpers');

const newRenderTransactions = `function renderTransactions() {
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
			'<td class="tx-select-cell"><input type="checkbox" class="tx-row-select" data-tx-id="' + t.id + '"' + (isSelectedRow ? ' checked' : '') + ' aria-label="Select transaction" onchange="toggleTransactionSelection(\\'' + t.id + '\\', this.checked)"></td>' +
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
`;
js = replaceRange(js, 'function renderTransactions() {', 'function transactionSourceLabel(transaction) {', newRenderTransactions, 'renderTransactions');

/* Selection summary shows visible filtered count without changing the unfiltered wording. */
const oldSummary = `	var totalCount = DB.transactions.length;
	var selectedCount = selectedTransactionCount();
	var summary = el('tx-bulk-summary');
	if (summary) {
		summary.textContent = totalCount
			? (selectedCount ? selectedCount + ' of ' + totalCount + ' transaction' + (totalCount === 1 ? '' : 's') + ' selected' : totalCount + ' transaction' + (totalCount === 1 ? '' : 's') + ' - none selected')
			: 'No transactions loaded';
	}`;
const newSummary = `	var totalCount = DB.transactions.length;
	var selectedCount = selectedTransactionCount();
	var filteredVisibleCount = visibleIds.length;
	var visibleSuffix = totalCount && filteredVisibleCount !== totalCount ? ' · ' + filteredVisibleCount + ' visible' : '';
	var summary = el('tx-bulk-summary');
	if (summary) {
		summary.textContent = totalCount
			? (selectedCount ? selectedCount + ' of ' + totalCount + ' transaction' + (totalCount === 1 ? '' : 's') + ' selected' + visibleSuffix : totalCount + ' transaction' + (totalCount === 1 ? '' : 's') + ' - none selected' + visibleSuffix)
			: 'No transactions loaded';
	}`;
js = replaceOnce(js, oldSummary, newSummary, 'selection summary');

/* Event bindings */
js = replaceOnce(js,
	`	el('tx-search').oninput = function () { renderTransactions(); };
	el('btn-reclassify-ai').onclick = reclassifyAI;`,
	`	el('tx-search').oninput = function () { renderTransactions(); };
	if (el('tx-match-filter')) el('tx-match-filter').onchange = function () { renderTransactions(); };
	if (el('tx-sort')) el('tx-sort').onchange = function () { renderTransactions(); };
	if (el('btn-tx-clear-filters')) el('btn-tx-clear-filters').onclick = clearTransactionFilters;
	el('btn-reclassify-ai').onclick = reclassifyAI;`,
	'transaction filter event bindings');

if (jsEol === '\r\n') js = js.replace(/\n/g, '\r\n');
write(jsPath, js);

/* ── 2. CSS ── */
let css = read(cssPath);
const cssEol = css.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
css = css.replace(/\r\n/g, '\n');
if (css.indexOf('/* css build ' + OLD_BUILD + ' */') < 0) throw new Error('CSS build stamp not found');
css = css.replace('/* css build ' + OLD_BUILD + ' */', '/* css build ' + NEW_BUILD + ' */');
const cssBlock = `
/* ── Transaction ledger filters & list optimization (build 19) ── */
.tx-filter-bar {
	display: flex; align-items: flex-end; gap: 10px 12px; flex-wrap: wrap;
	background: var(--bg2); border: 1px solid var(--border); border-radius: 12px;
	padding: 10px 12px; margin-bottom: 12px; box-shadow: var(--shadow);
}
.tx-filter-field { display: flex; flex-direction: column; gap: 4px; min-width: 130px; flex: 1 1 130px; min-width: 0; }
.tx-filter-field > span { font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: .35px; color: var(--muted); }
.tx-filter-field .form-input { font-size: 14px; padding: 7px 9px; width: 100%; min-width: 0; }
.tx-filter-field.tx-filter-match { flex: 1.4 1 190px; }
.tx-filter-field.tx-filter-match .form-input { font-weight: 700; }
.tx-clear-filters { align-self: flex-end; margin-bottom: 1px; }
.tx-filter-summary { flex: 1 1 100%; font-size: 12.5px; color: var(--muted); font-weight: 600; line-height: 1.4; }
.tx-table { min-width: 1080px; }
.tx-table th { padding: 10px 10px; }
.tx-table td { padding: 12px 10px; vertical-align: top; }
.tx-date { font-size: 13.5px; font-weight: 700; color: var(--text); white-space: nowrap; }
.tx-desc { font-size: 14.5px; font-weight: 700; line-height: 1.35; color: var(--text); overflow-wrap: anywhere; }
.tx-amount-value { font-size: 15.5px; font-weight: 800; line-height: 1.25; }
.tx-tax { font-size: 11.5px; font-weight: 500; color: var(--muted); margin-top: 2px; white-space: nowrap; }
.tx-match-cell { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-width: 190px; max-width: 310px; }
.tx-match-primary { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.tx-match-detail { font-size: 12.5px; font-weight: 700; color: var(--text); line-height: 1.35; }
.tx-match-note { font-size: 11.5px; color: var(--muted); line-height: 1.35; }
.tx-match-warnings { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; }
.tx-evidence-links { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
.tx-table .evidence-file-link { font-size: 11.5px; max-width: 240px; }
.tx-match-actions { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-top: 2px; }
.tx-actions-cell { min-width: 190px; }
.tx-table .tx-actions { align-items: flex-start; gap: 4px; }
.tx-table .tx-classify-group { gap: 3px; }
.tx-table .tx-classify-btn { padding: 4px 6px; font-size: 12.5px; }
.tx-row-partial td:first-child { box-shadow: inset 3px 0 0 var(--amber); }
.tx-row-partial .tx-match-detail { color: var(--amber); }
@media (max-width: 640px) {
	.tx-filter-field { flex: 1 1 140px; }
	.tx-filter-field.tx-filter-match { flex: 1 1 100%; }
	.tx-filter-summary { flex-basis: 100%; }
	.tx-clear-filters { margin-bottom: 0; }
}
`;
if (css.indexOf('Transaction ledger filters & list optimization (build 19)') >= 0) throw new Error('Build 19 CSS block already exists');
css = css.trimEnd() + '\n' + cssBlock;
if (cssEol === '\r\n') css = css.replace(/\n/g, '\r\n');
write(cssPath, css);

/* ── 3. HTML + harness ── */
const newToolbar = `				<div class="toolbar">
					<button class="btn btn-primary" id="btn-add-tx">+ Add Transaction</button>
					<input type="text" class="form-input form-inline" id="tx-search" placeholder="Search description, category, amount…" style="width:240px">
					<button class="btn btn-ghost btn-sm" id="btn-reclassify-ai" title="AI proposes type and category changes for your review - nothing is applied automatically">🤖 AI suggest classifications</button>
					<span class="toolbar-status" id="tx-ai-status"></span>
				</div>
				<div class="tx-filter-bar" id="tx-filter-bar" role="group" aria-label="Transaction filters">
					<label class="tx-filter-field tx-filter-match">
						<span>Match</span>
						<select class="form-input" id="tx-match-filter" aria-label="Filter by document match state">
							<option value="all">All match states</option>
							<option value="matched">✓ Matched</option>
							<option value="partial">◐ Semi-matched / split</option>
							<option value="unmatched">⚠ Not matched</option>
						</select>
					</label>
					<label class="tx-filter-field">
						<span>Status</span>
						<select class="form-input" id="tx-status-filter">
							<option value="all">All statuses</option>
							<option value="pending">Pending review</option>
							<option value="accepted-missing">Accepted · needs evidence</option>
							<option value="accepted-evidence">Accepted · evidence loaded</option>
							<option value="accepted">Accepted (all)</option>
							<option value="ignored">Rejected</option>
						</select>
					</label>
					<label class="tx-filter-field">
						<span>Type</span>
						<select class="form-input" id="tx-type-filter">
							<option value="all">All types</option>
							<option value="income">Income</option>
							<option value="expense">Expense</option>
						</select>
					</label>
					<label class="tx-filter-field">
						<span>Category</span>
						<select class="form-input" id="tx-cat-filter"><option value="all">All categories</option></select>
					</label>
					<label class="tx-filter-field" id="tx-entity-filter-wrap">
						<span>Entity</span>
						<select class="form-input" id="tx-entity-filter">
							<option value="all">All entities</option>
							<option value="company">Business</option>
							<option value="personal">Personal</option>
						</select>
					</label>
					<label class="tx-filter-field">
						<span>Sort</span>
						<select class="form-input" id="tx-sort" aria-label="Sort transactions">
							<option value="date-desc">Newest first</option>
							<option value="date-asc">Oldest first</option>
							<option value="amount-desc">Highest amount</option>
							<option value="amount-asc">Lowest amount</option>
						</select>
					</label>
					<button type="button" class="btn btn-ghost btn-sm tx-clear-filters" id="btn-tx-clear-filters">✕ Clear filters</button>
					<span class="tx-filter-summary" id="tx-filter-summary" aria-live="polite"></span>
				</div>`;
const toolbarPattern = /<div class="toolbar">\s*<button class="btn btn-primary" id="btn-add-tx">\+ Add Transaction<\/button>[\s\S]*?<span class="toolbar-status" id="tx-ai-status"><\/span>\s*<\/div>/;
function patchHtml(filePath) {
	let html = read(filePath);
	const eol = html.indexOf('\r\n') >= 0 ? '\r\n' : '\n';
	html = html.replace(/\r\n/g, '\n');
	if (html.indexOf('<!-- html build ' + OLD_BUILD + ' -->') < 0) throw new Error('HTML build stamp not found in ' + filePath);
	html = html.replace('<!-- html build ' + OLD_BUILD + ' -->', '<!-- html build ' + NEW_BUILD + ' -->');
	const toolbarMatch = toolbarPattern.exec(html);
	if (!toolbarMatch) throw new Error('Transaction toolbar not found in ' + filePath);
	html = html.slice(0, toolbarMatch.index) + newToolbar + html.slice(toolbarMatch.index + toolbarMatch[0].length);
	const tablePattern = /(<table class="data-table">)(\s*<thead>\s*<tr>\s*<th class="tx-select-cell")/;
	const tableMatch = tablePattern.exec(html);
	if (!tableMatch) throw new Error('Transaction table not found in ' + filePath);
	html = html.slice(0, tableMatch.index) + '<table class="data-table tx-table">' + tableMatch[2] + html.slice(tableMatch.index + tableMatch[0].length);
	if (eol === '\r\n') html = html.replace(/\n/g, '\r\n');
	write(filePath, html);
}
patchHtml(htmlPath);
patchHtml(harnessPath);
console.log('BUILD19_PATCH_COMPLETE ' + NEW_BUILD);
