/* Focused QA for invoice readiness and company research. */
'use strict';

const fs = require('fs');
const path = require('path');
const PORT = 9222;
const BUILD = '2026-12-05-1';
const SHOT_DIR = path.join(__dirname, 'qa-shots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

function sleep(ms) { return new Promise(function (resolve) { setTimeout(resolve, ms); }); }
function q(value) { return JSON.stringify(value); }

async function main() {
	const response = await fetch('http://127.0.0.1:' + PORT + '/json');
	const targets = await response.json();
	const page = targets.find(function (target) { return target.type === 'page' && target.url.indexOf('test-harness.html') > -1; }) || targets.find(function (target) { return target.type === 'page' && target.url.indexOf('http://127.0.0.1') === 0; });
	if (!page) throw new Error('No local page target.');
	const socket = new WebSocket(page.webSocketDebuggerUrl);
	const pending = new Map();
	const errors = [];
	let nextId = 1;
	socket.onmessage = function (event) {
		const message = JSON.parse(event.data);
		if (message.id && pending.has(message.id)) {
			const handlers = pending.get(message.id);
			pending.delete(message.id);
			if (message.error) handlers.reject(new Error(message.error.message));
			else handlers.resolve(message.result);
			return;
		}
		if (message.method === 'Runtime.exceptionThrown') errors.push((message.params.exceptionDetails.text || 'Exception') + ' ' + ((message.params.exceptionDetails.exception && message.params.exceptionDetails.exception.description) || ''));
		if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') errors.push(message.params.entry.text);
	};
	await new Promise(function (resolve, reject) { socket.onopen = resolve; socket.onerror = function () { reject(new Error('WebSocket error')); }; });
	function send(method, params) {
		const id = nextId++;
		return new Promise(function (resolve, reject) {
			pending.set(id, { resolve: resolve, reject: reject });
			socket.send(JSON.stringify({ id: id, method: method, params: params || {} }));
		});
	}
	async function evaluate(expression) {
		const result = await send('Runtime.evaluate', { expression: expression, returnByValue: true, awaitPromise: true, userGesture: true });
		if (result.exceptionDetails) throw new Error((result.exceptionDetails.text || 'Eval failed') + ' ' + ((result.exceptionDetails.exception && result.exceptionDetails.exception.description) || ''));
		return result.result ? result.result.value : undefined;
	}
	async function waitFor(expression, label, timeout) {
		const limit = Date.now() + (timeout || 8000);
		let last = null;
		while (Date.now() < limit) {
			try { if (await evaluate(expression)) return; } catch (error) { last = error; }
			await sleep(120);
		}
		throw new Error('Timed out waiting for ' + label + (last ? ' (' + last.message + ')' : ''));
	}
	async function click(selector) {
		await evaluate('(() => { const el = document.querySelector(' + q(selector) + '); if (!el) throw new Error("Missing " + ' + q(selector) + '); el.click(); return true; })()');
	}
	async function setInput(selector, value) {
		await evaluate('(() => { const el = document.querySelector(' + q(selector) + '); if (!el) throw new Error("Missing " + ' + q(selector) + '); el.value = ' + q(value) + '; el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); return true; })()');
	}
	async function screenshot(name) {
		const result = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, fromSurface: true });
		fs.writeFileSync(path.join(SHOT_DIR, name + '.png'), Buffer.from(result.data, 'base64'));
	}
	const results = [];
	function check(name, ok, detail) {
		results.push({ name: name, ok: !!ok, detail: detail === undefined ? '' : String(detail) });
		console.log((ok ? 'ok    ' : 'FAIL  ') + name + (detail && !ok ? ' :: ' + detail : ''));
	}

	await send('Runtime.enable');
	await send('Page.enable');
	await send('Log.enable');
	await send('Network.enable');
	await send('Network.setCacheDisabled', { cacheDisabled: true });
	await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
	await evaluate('localStorage.clear(); true');
	await send('Page.navigate', { url: 'http://127.0.0.1:8765/test-harness.html?sample=company&bare=1' });
	await waitFor('!!document.querySelector("#cp-build-badge") && document.querySelector("#cp-build-badge").textContent.indexOf(' + q(BUILD) + ') > -1 && !!document.querySelector("[data-nav=profile-company-account-billing-invoicing]")', 'company billing boot', 12000);
	await sleep(250);

	await click('[data-nav="profile-company-account-billing-invoicing"]');
	await sleep(200);
	const invoice = await evaluate('(() => {' +
		'const root = document.querySelector("#sec-profile-company-account-billing-invoicing");' +
		'const readiness = root ? root.querySelector(".cp-invoice-readiness") : null;' +
		'return {' +
			'active: (document.querySelector(".cp-section.active") || {}).getAttribute ? document.querySelector(".cp-section.active").getAttribute("data-section-id") : "",' +
			'hasReadiness: !!readiness,' +
			'ready: readiness ? readiness.classList.contains("is-ready") : false,' +
			'score: readiness && readiness.querySelector(".cp-invoice-readiness-score") ? readiness.querySelector(".cp-invoice-readiness-score").textContent.trim() : "",' +
			'checks: readiness ? readiness.querySelectorAll(".cp-invoice-check").length : 0,' +
			'done: readiness ? readiness.querySelectorAll(".cp-invoice-check.is-done").length : 0,' +
			'fields: root ? Array.prototype.slice.call(root.querySelectorAll("[data-field]")).map(function (el) { return el.getAttribute("data-field"); }) : []' +
		'};' +
	'})()');
	check('Billing & invoicing section opens', invoice.active === 'profile-company-account-billing-invoicing', invoice.active);
	check('Invoice readiness card renders', invoice.hasReadiness, invoice.hasReadiness);
	check('Seeded customer is invoice-ready', invoice.ready && invoice.score === '100%', invoice.score);
	check('Invoice readiness checks all pass', invoice.checks === 9 && invoice.done === 9, invoice.done + '/' + invoice.checks);
	check('Invoice fields include billing contact and delivery', invoice.fields.indexOf('billingContactName') > -1 && invoice.fields.indexOf('invoiceDelivery') > -1 && invoice.fields.indexOf('purchaseOrderNumber') > -1, JSON.stringify(invoice.fields));
	await screenshot('invoice-readiness');

	await setInput('[data-field="invoiceDelivery"]', '');
	await sleep(500);
	const missing = await evaluate('(() => { const card = document.querySelector("#sec-profile-company-account-billing-invoicing .cp-invoice-readiness"); return { ready: card ? card.classList.contains("is-ready") : false, score: card && card.querySelector(".cp-invoice-readiness-score") ? card.querySelector(".cp-invoice-readiness-score").textContent.trim() : "", missing: card ? card.querySelectorAll(".cp-invoice-check.is-missing").length : 0 }; })()');
	check('Clearing invoice delivery exposes a gap', !missing.ready && missing.missing > 0, missing.score + ' / ' + missing.missing);
	await setInput('[data-field="invoiceDelivery"]', 'Email');
	await sleep(500);

	await click('[data-nav="research"]');
	await sleep(250);
	const researchInitial = await evaluate('(() => ({ active: (document.querySelector(".cp-section.active") || {}).getAttribute ? document.querySelector(".cp-section.active").getAttribute("data-section-id") : "", hero: !!document.querySelector(".cp-research-hero"), run: !!document.querySelector("[data-research-run]"), url: (document.querySelector("#cp-research-url") || {}).value || "" }))()');
	check('Research section opens', researchInitial.active === 'research', researchInitial.active);
	check('Research hero and action render', researchInitial.hero && researchInitial.run, researchInitial.hero + ' / ' + researchInitial.run);
	check('Research pre-fills the saved website', researchInitial.url === 'https://example.com', researchInitial.url);
	await click('[data-research-run]');
	await waitFor('!!document.querySelector(".cp-research-result") && !!document.querySelector("[data-research-apply]")', 'research result', 12000);
	await sleep(250);
	const research = await evaluate('(() => {' +
		'const result = document.querySelector(".cp-research-result");' +
		'const value = window.tool._getValue();' +
		'return {' +
			'summary: result && result.querySelector(".cp-research-summary") ? result.querySelector(".cp-research-summary").textContent.trim() : "",' +
			'facts: result ? result.querySelectorAll(".cp-research-fact").length : 0,' +
			'products: result ? result.querySelectorAll(".cp-research-product").length : 0,' +
			'sources: result ? result.querySelectorAll(".cp-research-source").length : 0,' +
			'apply: !!document.querySelector("[data-research-apply]"),' +
			'generatedAt: value && value.research ? value.research.generatedAt : "",' +
			'sourceUrl: value && value.research ? value.research.sourceUrl : ""' +
		'};' +
	'})()');
	check('Research renders a summary', research.summary.indexOf('Brightline Studio') > -1, research.summary);
	check('Research renders fact cards', research.facts >= 5, research.facts);
	check('Research renders products', research.products === 2, research.products);
	check('Research renders source links', research.sources >= 1, research.sources);
	check('Research is saved to the record', !!research.generatedAt && research.sourceUrl === 'https://example.com', research.generatedAt + ' / ' + research.sourceUrl);
	await screenshot('company-research-result');

	await click('[data-research-apply]');
	await waitFor('!!document.querySelector("#cp-modal-overlay.open") && document.querySelectorAll("[data-research-apply-key]").length > 0', 'research apply modal');
	await sleep(150);
	const applyModal = await evaluate('(() => ({ rows: document.querySelectorAll("[data-research-apply-key]").length, checked: Array.prototype.slice.call(document.querySelectorAll("[data-research-apply-key]")).filter(function (el) { return el.checked; }).map(function (el) { return el.getAttribute("data-research-apply-key"); }), descriptionChecked: (document.querySelector("[data-research-apply-key=\\"companyDescription\\"]") || {}).checked, differentiatorsChecked: (document.querySelector("[data-research-apply-key=\\"differentiators\\"]") || {}).checked }))()');
	check('Apply modal lists researched fields', applyModal.rows >= 6, applyModal.rows);
	check('Filled fields are protected by default', applyModal.descriptionChecked === false, applyModal.descriptionChecked);
	check('Empty enrichment fields are selected', applyModal.differentiatorsChecked === true, applyModal.differentiatorsChecked);
	await click('[data-research-apply-key="industry"]');
	await click('#cp-research-apply-selected');
	await waitFor('!document.querySelector("#cp-modal-overlay.open")', 'research apply close');
	await sleep(500);
	const applied = await evaluate('(() => { const value = window.tool._getValue(); return { differentiators: value.values.differentiators || "", targetCustomers: value.values.targetCustomers || "", keywords: value.values.keywords || [], tone: value.values.tone || "", certifications: value.values.certifications || "", industryOther: value.values.industryOther || "" }; })()');
	check('Research applies differentiators', applied.differentiators.indexOf('Research-led') > -1, applied.differentiators);
	check('Research applies target customers', applied.targetCustomers.indexOf('Retail') > -1, applied.targetCustomers);
	check('Research applies keyword tags', Array.isArray(applied.keywords) && applied.keywords.indexOf('product design') > -1, JSON.stringify(applied.keywords));
	check('Research applies brand tone', applied.tone === 'Practical and collaborative', applied.tone);
	check('Research applies certifications', applied.certifications === 'ISO 9001', applied.certifications);
	check('Research keeps an unmapped industry label', applied.industryOther === 'Design services', applied.industryOther);
	check('Invoice and research flow has no console errors', errors.length === 0, errors.join(' | '));
	await screenshot('company-research-applied');

	await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 900, deviceScaleFactor: 1, mobile: true });
	await sleep(250);
	const mobileResearch = await evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth');
	check('Research has no horizontal overflow at 390px', mobileResearch <= 1, mobileResearch);
	await click('[data-nav="profile-company-account-billing-invoicing"]');
	await sleep(200);
	const mobileInvoice = await evaluate('document.documentElement.scrollWidth - document.documentElement.clientWidth');
	check('Invoice readiness has no horizontal overflow at 390px', mobileInvoice <= 1, mobileInvoice);
	await screenshot('invoice-research-mobile');
	await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

	const passed = results.filter(function (result) { return result.ok; }).length;
	console.log('\n===== INVOICE + RESEARCH QA =====');
	console.log('Checks: ' + results.length + ' | Passed: ' + passed + ' | Failed: ' + (results.length - passed));
	console.log('Screenshots: ' + SHOT_DIR);
	socket.close();
	if (passed !== results.length) process.exit(1);
}

main().catch(function (error) {
	console.error(error && error.stack ? error.stack : error);
	process.exit(1);
});
