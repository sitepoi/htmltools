/* js build 2026-11-30-3 */
/* ── Activity Record ────────────────────────────────────────────────
   One CMS record holds one activity of a company or non-profit:
   basic details, schedule, location, people, budget, outcomes,
   an image gallery and free-form details.
   Value shape:
     { schemaVersion, activity{...}, meta{updatedAt} }
   Built for the UniconHub CMS html-tool system.
──────────────────────────────────────────────────────────────────── */
(function () {
	'use strict';

	var TOOL_BUILD = '2026-11-30-3';
	console.log('[TOOL:BOOT] build ' + TOOL_BUILD + ' ActivityRecord starting...');

	/* ── SDK handle + fallback shim ──────────────────────────────── */
	var tool = (typeof window !== 'undefined' && window.tool) ? window.tool : null;
	if (!tool) {
		var fallbackValue = null;
		tool = {
			onReady: function (cb) { cb(fallbackValue, {}); },
			getValue: function () { return fallbackValue; },
			setValue: function (value) { fallbackValue = value; },
			onValueChange: function () { },
			getFields: function () { return {}; },
			setField: function () { },
			setFields: function () { },
			watchField: function () { },
			onFieldsChange: function () { },
			param: function (name, fallback) { return fallback; },
			isReadOnly: function () { return false; },
			onReadonlyChange: function () { },
			getUser: function () { return null; },
			onUserChange: function () { },
			reportValid: function () { },
			notify: function (message) { try { console.log('notify: ' + message); } catch (e) { } },
			resize: function () { },
			openUrl: function (url) { try { window.open(url, '_blank'); } catch (e) { } },
			declareOutput: function () { },
			declareParams: function () { },
			reportMissingParams: function () { }
		};
	}

	/* ── Constants ───────────────────────────────────────────────── */
	var DEFAULT_TYPES = ['Program', 'Event', 'Workshop', 'Training', 'Campaign', 'Fundraiser', 'Volunteer activity', 'Community service', 'Outreach', 'Meeting', 'Other'];
	var STATUS_META = {
		'planned': { label: 'Planned', tone: 'info' },
		'in-progress': { label: 'In progress', tone: 'warn' },
		'completed': { label: 'Completed', tone: 'ok' },
		'postponed': { label: 'Postponed', tone: 'muted' },
		'cancelled': { label: 'Cancelled', tone: 'danger' }
	};
	var FORMAT_LABELS = { 'in-person': 'In person', 'online': 'Online', 'hybrid': 'Hybrid' };
	var SECTIONS = [
		{ id: 'overview', label: 'Basic information', icon: 'info' },
		{ id: 'schedule', label: 'Schedule', icon: 'calendar' },
		{ id: 'location', label: 'Location', icon: 'pin' },
		{ id: 'people', label: 'People & partners', icon: 'users' },
		{ id: 'budget', label: 'Budget & funding', icon: 'wallet' },
		{ id: 'outcomes', label: 'Outcomes', icon: 'chart' },
		{ id: 'gallery', label: 'Images', icon: 'image' },
		{ id: 'links', label: 'Links', icon: 'link' },
		{ id: 'extra', label: 'Other details', icon: 'list' }
	];
	var CORE_SECTIONS = ['overview', 'schedule', 'location', 'people', 'budget', 'outcomes', 'gallery'];
	var ICONS = {
		info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11.2v5.2M12 8.1h.01"/>',
		calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.4"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
		pin: '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
		users: '<circle cx="9" cy="8" r="3.3"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M15.8 5.2a3.2 3.2 0 0 1 0 5.6M17.4 14.4A5.8 5.8 0 0 1 21 20"/>',
		wallet: '<rect x="3" y="6" width="18" height="13" rx="2.4"/><path d="M3 10h18M16.5 15h1.5"/><path d="M6.5 6V4.5h11V6"/>',
		chart: '<path d="M4 19.5V12M10 19.5V6.5M16 19.5v-8M21 19.5V3.5"/><path d="M2.5 19.5h20"/>',
		image: '<rect x="3" y="4.5" width="18" height="15" rx="2.4"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5"/>',
		link: '<path d="M9.6 14.4a4.6 4.6 0 0 0 6.5 0l2.6-2.6a4.6 4.6 0 0 0-6.5-6.5L10.6 7"/><path d="M14.4 9.6a4.6 4.6 0 0 0-6.5 0l-2.6 2.6a4.6 4.6 0 0 0 6.5 6.5l1.6-1.6"/>',
		list: '<path d="M4 7h16M4 12h16M4 17h10"/><circle cx="19.5" cy="17" r="1.4"/>'
	};

	/* ── State ───────────────────────────────────────────────────── */
	var DB = null;
	var root = null;
	var readOnly = false;
	var activeSection = 'overview';
	var saveTimer = null;
	var uploadQueue = [];
	var lastStagedJson = '';
	var confirmCallback = null;
	var pendingImport = null;
	var importPreviewTimer = null;

	/* ── Helpers ─────────────────────────────────────────────────── */
	function $(selector, scope) { return (scope || document).querySelector(selector); }
	function $$(selector, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(selector)); }
	function isObject(value) { return !!value && typeof value === 'object' && !Array.isArray(value); }
	function trim(value) { return typeof value === 'string' ? value.trim() : ''; }
	function esc(value) {
		return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
			if (character === '&') return '&amp;';
			if (character === '<') return '&lt;';
			if (character === '>') return '&gt;';
			if (character === '"') return '&quot;';
			return '&#39;';
		});
	}
	function uid(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7); }
	function nowISO() { return new Date().toISOString(); }
	function setText(selector, text) { var el = $(selector); if (el) el.textContent = text; }
	function notify(message, severity) { try { tool.notify(message, severity || 'info'); } catch (error) { } }
	function resize() { try { tool.resize(); } catch (error) { } }
	function safeIsReadOnly() { try { return !!tool.isReadOnly(); } catch (error) { return false; } }
	function iconSvg(name) {
		var body = ICONS[name] || ICONS.info;
		return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
	}
	function parseISODate(value) {
		var match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
		if (!match) return null;
		var date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
		return isNaN(date.getTime()) ? null : date;
	}
	function formatShortDate(value) {
		var date = parseISODate(value);
		if (!date) return '';
		try { return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }); }
		catch (error) { return value; }
	}
	function timeMinutes(value) {
		var match = /^(\d{1,2}):(\d{2})/.exec(String(value || ''));
		if (!match) return null;
		return Number(match[1]) * 60 + Number(match[2]);
	}
	function formatDuration(totalMinutes) {
		var hours = Math.floor(totalMinutes / 60);
		var minutes = totalMinutes % 60;
		if (hours && minutes) return hours + 'h ' + minutes + 'm';
		if (hours) return hours + 'h';
		return minutes + 'm';
	}
	function formatNumber(value) {
		var number = Number(value);
		if (!isFinite(number)) return '';
		try { return number.toLocaleString(undefined, { maximumFractionDigits: 2 }); }
		catch (error) { return String(number); }
	}
	function parseCount(value) {
		if (value === '' || value == null) return null;
		var number = Number(value);
		return isFinite(number) ? number : null;
	}
	function normalizeUrl(value) {
		var url = trim(value);
		if (!url) return '';
		if (/^(https?:\/\/|mailto:|tel:)/i.test(url)) return url;
		if (/^data:image\//i.test(url)) return url;
		if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return '';
		if (/^[\w.-]+\.[a-z]{2,}([\/:?#]|$)/i.test(url)) return 'https://' + url;
		return '';
	}

	/* ── Data model ──────────────────────────────────────────────── */
	function blankActivity() {
		return {
			name: '', type: '', status: 'planned', summary: '', description: '', tags: [],
			startDate: '', endDate: '', startTime: '', endTime: '', registrationDeadline: '', recurrence: '', programFlow: '', implementationPlan: '',
			format: 'in-person', venue: '', address: '', city: '', region: '', country: '', onlineUrl: '', accessibility: '',
			organizer: '', lead: '', contactEmail: '', contactPhone: '', audience: '', ageGroup: '', partners: [],
			registeredCount: '', attendedCount: '', volunteerCount: '', staffCount: '',
			currency: 'CAD', budget: '', spent: '', fundingSource: '', inKind: '', costNotes: '',
			objectives: '', outcomesSummary: '', highlights: '', challenges: '', lessons: '', followUps: '',
			images: [], links: [], details: [], notes: '',
			createdAt: '', updatedAt: ''
		};
	}

	function normalizeStringList(list) {
		if (!Array.isArray(list)) return [];
		var seen = {};
		var output = [];
		list.forEach(function (item) {
			var value = trim(typeof item === 'string' ? item : '');
			if (!value) return;
			var key = value.toLowerCase();
			if (seen[key]) return;
			seen[key] = true;
			output.push(value);
		});
		return output;
	}

	function normalizeImages(list) {
		if (!Array.isArray(list)) return [];
		return list.filter(function (item) { return isObject(item) && trim(item.url); }).map(function (item) {
			return {
				id: item.id || uid('img'),
				url: String(item.url),
				name: trim(item.name),
				caption: trim(item.caption),
				credit: trim(item.credit),
				addedAt: item.addedAt || nowISO()
			};
		});
	}

	function normalizeLinks(list) {
		if (!Array.isArray(list)) return [];
		return list.filter(function (item) { return isObject(item) && (trim(item.url) || trim(item.label)); }).map(function (item) {
			return { id: item.id || uid('lnk'), label: trim(item.label), url: String(item.url || '') };
		});
	}

	function normalizeDetails(list) {
		if (!Array.isArray(list)) return [];
		return list.filter(function (item) { return isObject(item); }).map(function (item) {
			return { id: item.id || uid('det'), label: trim(item.label), value: trim(item.value) };
		});
	}

	function normalizeActivity(source) {
		var output = blankActivity();
		if (isObject(source)) {
			Object.keys(output).forEach(function (key) {
				if (source[key] !== undefined && source[key] !== null) output[key] = source[key];
			});
		}
		output.name = trim(output.name);
		output.type = trim(output.type);
		output.summary = trim(output.summary);
		output.description = String(output.description || '');
		output.notes = String(output.notes || '');
		if (!STATUS_META[output.status]) output.status = 'planned';
		if (!FORMAT_LABELS[output.format]) output.format = 'in-person';
		output.tags = normalizeStringList(output.tags);
		output.partners = normalizeStringList(output.partners);
		output.images = normalizeImages(output.images);
		output.links = normalizeLinks(output.links);
		output.details = normalizeDetails(output.details);
		['registeredCount', 'attendedCount', 'volunteerCount', 'staffCount', 'budget', 'spent'].forEach(function (key) {
			if (output[key] !== '' && output[key] != null) output[key] = String(output[key]);
		});
		output.currency = trim(output.currency) || 'CAD';
		return output;
	}

	function hydrate(value) {
		var activity = null;
		if (isObject(value) && isObject(value.activity)) activity = value.activity;
		else if (isObject(value) && (value.name !== undefined || value.startDate !== undefined || value.images !== undefined)) activity = value;
		DB = {
			schemaVersion: 1,
			activity: normalizeActivity(activity),
			meta: (isObject(value) && isObject(value.meta)) ? value.meta : {}
		};
		if (!DB.activity.createdAt) DB.activity.createdAt = nowISO();
	}

	function buildSnapshot() {
		DB.activity.updatedAt = nowISO();
		var meta = isObject(DB.meta) ? Object.assign({}, DB.meta) : {};
		meta.updatedAt = DB.activity.updatedAt;
		return {
			schemaVersion: 1,
			activity: DB.activity,
			meta: meta
		};
	}

	/* ── Parameters ──────────────────────────────────────────────── */
	function getTypes() {
		var raw = tool.param('activityTypes', '');
		var list = typeof raw === 'string' ? raw.split(/[,\n;]+/) : [];
		list = list.map(function (item) { return trim(item); }).filter(Boolean);
		return list.length ? list : DEFAULT_TYPES.slice();
	}
	function defaultCurrency() { return trim(tool.param('currency', 'CAD')) || 'CAD'; }
	function linkedNameField() { return trim(tool.param('activityNameField', '')); }

	function syncLinkedName(fields) {
		var field = linkedNameField();
		if (!field) return false;
		var all = fields;
		if (!all) { try { all = (typeof tool.getFields === 'function') ? tool.getFields() : {}; } catch (error) { all = {}; } }
		if (!all || all[field] == null) return false;
		var value = trim(String(all[field]));
		if (!value || value === DB.activity.name) return false;
		DB.activity.name = value;
		var input = $('#ar-f-name');
		if (input) input.value = value;
		return true;
	}

	function declareParamsSafely() {
		try {
			tool.declareParams([
				{ name: 'activityTypes', label: 'Activity type suggestions', type: 'text', default: DEFAULT_TYPES.join(', '), severity: 'optional', hint: 'Comma-separated list used for the Activity type suggestions.' },
				{ name: 'currency', label: 'Default currency', type: 'text', default: 'CAD', severity: 'optional', hint: 'Currency code used when a new activity record starts.' },
				{ name: 'activityNameField', label: 'Linked name field ID (optional)', type: 'text', default: '', severity: 'optional', hint: 'If set, the activity name is read from this sibling form field.' }
			]);
		} catch (error) { }
	}

	function reportMissingParamsSafely() {
		/* Every parameter has a working default, so none is mandatory here.
		   Keep the call path in place for future mandatory settings. */
		var missing = [];
		if (missing.length && typeof tool.reportMissingParams === 'function') {
			try { tool.reportMissingParams(missing, 'Some activity parameters are missing.'); } catch (error) { }
		}
	}

	function declareOutputSafely() {
		try {
			tool.declareOutput({
				type: 'object',
				properties: {
					schemaVersion: { type: 'number' },
					activity: { type: 'object' },
					meta: { type: 'object' }
				}
			});
		} catch (error) { }
	}

	/* ── Persistence ─────────────────────────────────────────────── */
	function setSaveState(state) {
		var indicator = $('#ar-save-indicator');
		var text = $('#ar-save-text');
		if (!indicator || !text) return;
		indicator.classList.remove('saving', 'error');
		if (state === 'saving') {
			indicator.classList.add('saving');
			text.textContent = 'Saving…';
		} else if (state === 'error') {
			indicator.classList.add('error');
			text.textContent = 'Save failed';
		} else {
			text.textContent = 'All changes saved';
		}
	}

	function persistNow() {
		if (readOnly) { setSaveState('saved'); return; }
		var snapshot = buildSnapshot();
		var json;
		try { json = JSON.stringify(snapshot); } catch (error) { json = ''; }
		lastStagedJson = json;
		setSaveState('saving');
		try {
			tool.setValue(snapshot);
			window.setTimeout(function () {
				if (!saveTimer) setSaveState('saved');
			}, 240);
		} catch (error) {
			setSaveState('error');
			notify('Changes could not be saved: ' + (error && error.message ? error.message : error), 'error');
		}
		renderMetaLine();
	}

	function persistDebounced() {
		if (readOnly) return;
		setSaveState('saving');
		if (saveTimer) window.clearTimeout(saveTimer);
		saveTimer = window.setTimeout(function () {
			saveTimer = null;
			persistNow();
		}, 450);
	}

	/* ── Rendering ───────────────────────────────────────────────── */
	function renderAll() {
		renderNav();
		renderHeader();
		renderSectionStates();
		renderCompletion();
		renderHints();
		renderGallery();
		renderHero();
		renderLinks();
		renderDetails();
		renderMetaLine();
		applyFieldValues();
		applyFormatVisibility();
		applyReadonly();
		resize();
	}

	function applyFieldValues() {
		if (!root) return;
		$$('[data-field]', root).forEach(function (input) {
			var field = input.getAttribute('data-field');
			var value = DB.activity[field];
			if (input.tagName === 'SELECT') input.value = value || '';
			else input.value = (value == null) ? '' : String(value);
		});
		renderChips('tags');
		renderChips('partners');
	}

	function renderNav() {
		var nav = $('#ar-nav');
		if (!nav) return;
		nav.innerHTML = SECTIONS.map(function (section) {
			var done = sectionDone(section.id);
			var hasContent = sectionHasContent(section.id);
			var markClass = done ? ' done' : (hasContent ? ' has-content' : '');
			return '<button type="button" class="ar-nav-item' + (section.id === activeSection ? ' active' : '') + '" data-nav="' + section.id + '" role="tab" aria-selected="' + (section.id === activeSection ? 'true' : 'false') + '">' +
				'<span class="ar-nav-ico">' + iconSvg(section.icon) + '</span>' +
				'<span class="ar-nav-label">' + esc(section.label) + '</span>' +
				'<span class="ar-nav-mark' + markClass + '"></span>' +
				'</button>';
		}).join('');
	}

	function renderHeader() {
		var activity = DB.activity;
		var name = trim(activity.name) || 'Untitled activity';
		setText('#ar-name-display', name);
		setText('#ar-chip-name', name);
		var meta = [];
		if (activity.startDate) {
			var span = formatShortDate(activity.startDate);
			if (activity.endDate && activity.endDate !== activity.startDate) span += ' – ' + formatShortDate(activity.endDate);
			meta.push(span);
		} else {
			meta.push('No date set');
		}
		var formatLabel = FORMAT_LABELS[activity.format];
		if (formatLabel) meta.push(formatLabel);
		setText('#ar-chip-meta', meta.join(' · '));
		renderStatus();
		renderHero();
	}

	function renderHero() {
		var activity = DB.activity;
		var cover = activity.images.length ? activity.images[0] : null;
		var hero = $('#ar-hero');
		var img = $('#ar-hero-img');
		var placeholder = $('#ar-hero-placeholder');
		var openButton = $('#ar-hero-open');
		var coverThumb = $('#ar-cover-thumb');
		var coverThumbEmpty = $('#ar-cover-thumb-empty');
		var coverLabel = $('#ar-cover-label');
		var name = trim(activity.name) || 'Untitled activity';
		var meta = [];

		setText('#ar-hero-title', name);
		if (activity.startDate) {
			var span = formatShortDate(activity.startDate);
			if (activity.endDate && activity.endDate !== activity.startDate) span += ' – ' + formatShortDate(activity.endDate);
			meta.push(span);
		} else {
			meta.push('No date set');
		}
		var place = trim(activity.venue) || trim(activity.city);
		if (place) meta.push(place);
		if (FORMAT_LABELS[activity.format]) meta.push(FORMAT_LABELS[activity.format]);
		setText('#ar-hero-meta', meta.join(' · '));

		var hasCover = !!(cover && cover.url);
		if (hero) hero.classList.toggle('no-cover', !hasCover);
		if (img) {
			if (hasCover) {
				if (img.getAttribute('src') !== cover.url) img.src = cover.url;
				img.alt = cover.caption || cover.name || 'Activity cover';
				img.hidden = false;
			} else {
				img.removeAttribute('src');
				img.hidden = true;
			}
		}
		if (placeholder) placeholder.hidden = hasCover;
		if (openButton) openButton.hidden = !hasCover;
		if (coverThumb) {
			if (hasCover) {
				if (coverThumb.getAttribute('src') !== cover.url) coverThumb.src = cover.url;
				coverThumb.hidden = false;
			} else {
				coverThumb.removeAttribute('src');
				coverThumb.hidden = true;
			}
		}
		if (coverThumbEmpty) coverThumbEmpty.hidden = hasCover;
		if (coverLabel) coverLabel.textContent = hasCover ? (cover.caption || cover.name || 'First image in the gallery') : 'Add an image to use as the cover.';
	}

	function renderFormatButtons() {
		if (!root) return;
		$$('[data-format-value]', root).forEach(function (button) {
			var active = button.getAttribute('data-format-value') === DB.activity.format;
			button.classList.toggle('active', active);
			button.setAttribute('aria-pressed', active ? 'true' : 'false');
			button.disabled = readOnly;
		});
	}

	function renderStatus() {
		var pill = $('#ar-status-pill');
		if (!pill) return;
		var meta = STATUS_META[DB.activity.status] || STATUS_META.planned;
		pill.textContent = meta.label;
		pill.setAttribute('data-tone', meta.tone);
	}

	function sectionDone(id) {
		var activity = DB.activity;
		switch (id) {
			case 'overview': return !!trim(activity.name) && !!trim(activity.summary);
			case 'schedule': return !!activity.startDate;
			case 'location': return activity.format === 'online' ? !!trim(activity.onlineUrl) : !!(trim(activity.venue) || trim(activity.onlineUrl));
			case 'people': return (!!trim(activity.organizer) || !!trim(activity.lead)) && !!trim(activity.audience);
			case 'budget': return !!trim(activity.budget) || !!trim(activity.spent);
			case 'outcomes': return !!trim(activity.outcomesSummary);
			case 'gallery': return activity.images.length > 0;
			case 'links': return activity.links.length > 0;
			case 'extra': return activity.details.length > 0 || !!trim(activity.notes);
		}
		return false;
	}

	function sectionHasContent(id) {
		var activity = DB.activity;
		switch (id) {
			case 'overview': return !!(trim(activity.name) || trim(activity.summary) || trim(activity.description) || activity.tags.length);
			case 'schedule': return !!(activity.startDate || activity.endDate || activity.startTime || activity.endTime || activity.recurrence || trim(activity.programFlow) || trim(activity.implementationPlan));
			case 'location': return !!(trim(activity.venue) || trim(activity.address) || trim(activity.city) || trim(activity.onlineUrl));
			case 'people': return !!(trim(activity.organizer) || trim(activity.lead) || trim(activity.audience) || activity.partners.length || trim(activity.registeredCount) || trim(activity.attendedCount));
			case 'budget': return !!(trim(activity.budget) || trim(activity.spent) || trim(activity.fundingSource));
			case 'outcomes': return !!(trim(activity.objectives) || trim(activity.outcomesSummary) || trim(activity.highlights));
			case 'gallery': return activity.images.length > 0;
			case 'links': return activity.links.length > 0;
			case 'extra': return activity.details.length > 0 || !!trim(activity.notes);
		}
		return false;
	}

	function renderSectionStates() {
		SECTIONS.forEach(function (section) {
			var done = sectionDone(section.id);
			var optional = CORE_SECTIONS.indexOf(section.id) === -1 && sectionHasContent(section.id);
			var element = document.getElementById('ar-state-' + section.id);
			if (element) {
				element.classList.toggle('done', done);
				element.classList.toggle('optional', !done && optional);
				element.setAttribute('title', done ? 'Section complete' : (optional ? 'Optional content added' : 'Not complete'));
			}
			var mark = root ? root.querySelector('.ar-nav-item[data-nav="' + section.id + '"] .ar-nav-mark') : null;
			if (mark) {
				mark.classList.toggle('done', done);
				mark.classList.toggle('has-content', !done && sectionHasContent(section.id));
			}
		});
	}

	function renderCompletion() {
		var done = 0;
		CORE_SECTIONS.forEach(function (id) { if (sectionDone(id)) done += 1; });
		var percent = Math.round((done / CORE_SECTIONS.length) * 100);
		var ring = $('#ar-completion-ring');
		if (ring) ring.style.setProperty('--pct', String(percent));
		setText('#ar-completion-pct', percent + '%');
		setText('#ar-completion-count', done + ' of ' + CORE_SECTIONS.length);
	}

	function renderMetaLine() {
		var activity = DB.activity;
		var parts = [];
		if (activity.createdAt) parts.push('Created ' + formatShortDate(activity.createdAt));
		if (activity.updatedAt) {
			var saved = new Date(activity.updatedAt);
			if (!isNaN(saved.getTime())) {
				try { parts.push('Last saved ' + saved.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })); }
				catch (error) { parts.push('Last saved ' + activity.updatedAt); }
			}
		}
		setText('#ar-meta-line', parts.join(' · '));
	}

	function renderHints() {
		var activity = DB.activity;
		var durationParts = [];
		var startDate = parseISODate(activity.startDate);
		var endDate = parseISODate(activity.endDate) || startDate;
		if (startDate && endDate) {
			var days = Math.round((endDate - startDate) / 86400000) + 1;
			if (days >= 1) durationParts.push(days === 1 ? 'Single-day activity' : 'Spans ' + days + ' days');
			if (endDate < startDate) durationParts.push('End date is before the start date');
		}
		var startMinutes = timeMinutes(activity.startTime);
		var endMinutes = timeMinutes(activity.endTime);
		if (startMinutes != null && endMinutes != null) {
			var duration = endMinutes - startMinutes;
			if (duration > 0) durationParts.push('Duration: ' + formatDuration(duration));
			else if (duration < 0) durationParts.push('End time is before the start time');
		}
		if (trim(activity.recurrence)) durationParts.push('Repeats: ' + trim(activity.recurrence));
		setText('#ar-duration-hint', durationParts.join(' · '));

		var registered = parseCount(activity.registeredCount);
		var attended = parseCount(activity.attendedCount);
		var attendanceParts = [];
		if (registered != null && attended != null && registered > 0) {
			attendanceParts.push('Attendance: ' + formatNumber(attended) + ' of ' + formatNumber(registered) + ' registered (' + Math.round((attended / registered) * 100) + '%)');
		} else if (registered != null) {
			attendanceParts.push(formatNumber(registered) + ' registered');
		} else if (attended != null) {
			attendanceParts.push(formatNumber(attended) + ' attended');
		}
		var volunteers = parseCount(activity.volunteerCount);
		if (volunteers) attendanceParts.push(formatNumber(volunteers) + ' volunteers');
		setText('#ar-attendance-hint', attendanceParts.join(' · '));

		var planned = parseCount(activity.budget);
		var spent = parseCount(activity.spent);
		var currency = trim(activity.currency);
		var budgetParts = [];
		if (planned != null || spent != null) {
			if (planned != null && spent != null) {
				var remaining = planned - spent;
				budgetParts.push(formatNumber(spent) + ' of ' + formatNumber(planned) + ' ' + currency + ' spent');
				budgetParts.push(remaining >= 0 ? formatNumber(remaining) + ' ' + currency + ' remaining' : formatNumber(Math.abs(remaining)) + ' ' + currency + ' over budget');
			} else if (planned != null) {
				budgetParts.push('Planned budget: ' + formatNumber(planned) + ' ' + currency);
			} else {
				budgetParts.push('Spent: ' + formatNumber(spent) + ' ' + currency);
			}
		}
		setText('#ar-budget-hint', budgetParts.join(' · '));
		setText('#ar-currency-label', currency || 'CAD');
		var budgetFill = $('#ar-budget-fill');
		if (budgetFill) {
			var percent = (planned != null && planned > 0 && spent != null) ? Math.min(100, Math.round((spent / planned) * 100)) : 0;
			budgetFill.style.width = percent + '%';
			budgetFill.classList.toggle('over', planned != null && planned > 0 && spent != null && spent > planned);
		}
	}

	function renderChips(listName) {
		var container = document.getElementById(listName === 'tags' ? 'ar-tags-chips' : 'ar-partners-chips');
		if (!container) return;
		var values = DB.activity[listName] || [];
		container.innerHTML = values.map(function (value, index) {
			return '<span class="ar-chip"><span>' + esc(value) + '</span>' +
				'<button type="button" class="ar-chip-x ar-write" data-chip-remove="' + listName + '" data-chip-index="' + index + '" aria-label="Remove ' + esc(value) + '">×</button></span>';
		}).join('');
	}

	function renderGallery() {
		var gallery = $('#ar-gallery');
		var empty = $('#ar-gallery-empty');
		if (!gallery) return;
		var images = DB.activity.images;
		gallery.innerHTML = images.map(function (image, index) {
			var caption = image.caption || '';
			var alt = caption || image.name || 'Activity image';
			return '<figure class="ar-img-card" data-img-card="' + esc(image.id) + '">' +
				'<button type="button" class="ar-img-open" data-img-open="' + esc(image.id) + '" title="Open image">' +
				'<img src="' + esc(image.url) + '" alt="' + esc(alt) + '" loading="lazy">' +
				'<span class="ar-img-broken">Image could not be loaded</span>' +
				(index === 0 ? '<span class="ar-cover-badge">Cover</span>' : '') +
				'</button>' +
				'<div class="ar-img-body">' +
				'<input class="ar-input ar-input-sm" type="text" data-img-id="' + esc(image.id) + '" data-img-field="caption" placeholder="Caption" value="' + esc(caption) + '">' +
				'<input class="ar-input ar-input-sm" type="text" data-img-id="' + esc(image.id) + '" data-img-field="credit" placeholder="Photo credit" value="' + esc(image.credit || '') + '">' +
				'<div class="ar-img-actions">' +
				(index === 0 ? '' : '<button type="button" class="ar-mini ar-write" data-img-cover="' + esc(image.id) + '">Make cover</button>') +
				'<button type="button" class="ar-mini ar-danger ar-write" data-img-remove="' + esc(image.id) + '">Remove</button>' +
				'</div>' +
				'</div>' +
				'</figure>';
		}).join('');
		if (empty) empty.hidden = images.length > 0;
		$$('.ar-img-open img', gallery).forEach(function (img) {
			img.addEventListener('error', function () {
				var card = img.closest('.ar-img-card');
				if (card) card.classList.add('broken');
			});
		});
	}

	function renderCoverGrid() {
		var grid = $('#ar-cover-grid');
		var empty = $('#ar-cover-empty');
		if (!grid) return;
		var images = DB.activity.images;
		grid.innerHTML = images.map(function (image, index) {
			return '<button type="button" class="ar-cover-option' + (index === 0 ? ' active' : '') + '" data-cover-pick="' + esc(image.id) + '">' +
				'<img src="' + esc(image.url) + '" alt="' + esc(image.caption || image.name || 'Activity image') + '">' +
				(index === 0 ? '<span>Cover</span>' : '') +
				'</button>';
		}).join('');
		grid.hidden = images.length === 0;
		if (empty) empty.hidden = images.length > 0;
		$$('.ar-cover-option img', grid).forEach(function (img) {
			img.addEventListener('error', function () {
				var option = img.closest('.ar-cover-option');
				if (option) option.classList.add('broken');
			});
		});
	}

	function openCoverPicker() {
		if (readOnly) {
			notify('Read-only mode — the cover cannot be changed.', 'warning');
			return;
		}
		var box = $('#ar-cover');
		if (!box) return;
		renderCoverGrid();
		box.hidden = false;
		resize();
	}

	function closeCoverPicker() {
		var box = $('#ar-cover');
		if (box) box.hidden = true;
		resize();
	}

	function chooseCover(id) {
		if (readOnly) return;
		var index = DB.activity.images.findIndex(function (image) { return image.id === id; });
		if (index < 0) return;
		if (index > 0) {
			var image = DB.activity.images.splice(index, 1)[0];
			DB.activity.images.unshift(image);
			persistNow();
			renderGallery();
			renderHero();
			notify('Cover image updated', 'success');
		}
		closeCoverPicker();
	}

	function renderLinks() {
		var container = $('#ar-links');
		if (!container) return;
		var links = DB.activity.links;
		if (!links.length) {
			container.innerHTML = '<div class="ar-list-empty">No links yet. Add a registration page, report or post.</div>';
			return;
		}
		container.innerHTML = links.map(function (link) {
			return '<div class="ar-link-row">' +
				'<input class="ar-input ar-input-sm" type="text" data-link-id="' + esc(link.id) + '" data-link-field="label" placeholder="Label" value="' + esc(link.label) + '">' +
				'<input class="ar-input ar-input-sm" type="url" data-link-id="' + esc(link.id) + '" data-link-field="url" placeholder="https://…" value="' + esc(link.url) + '">' +
				'<button type="button" class="ar-btn ar-btn-ghost ar-btn-sm" data-link-open="' + esc(link.id) + '">Open</button>' +
				'<button type="button" class="ar-mini ar-danger ar-write" data-link-remove="' + esc(link.id) + '">Remove</button>' +
				'</div>';
		}).join('');
	}

	function renderDetails() {
		var container = $('#ar-details');
		if (!container) return;
		var details = DB.activity.details;
		if (!details.length) {
			container.innerHTML = '<div class="ar-list-empty">No custom fields yet. Add one for anything this activity needs beyond the standard sections.</div>';
			return;
		}
		container.innerHTML = details.map(function (detail) {
			return '<div class="ar-detail-row">' +
				'<input class="ar-input ar-input-sm" type="text" data-detail-id="' + esc(detail.id) + '" data-detail-field="label" placeholder="Field name" value="' + esc(detail.label) + '">' +
				'<input class="ar-input ar-input-sm" type="text" data-detail-id="' + esc(detail.id) + '" data-detail-field="value" placeholder="Value" value="' + esc(detail.value) + '">' +
				'<button type="button" class="ar-mini ar-danger ar-write" data-detail-remove="' + esc(detail.id) + '">Remove</button>' +
				'</div>';
		}).join('');
	}

	/* ── Lookups ─────────────────────────────────────────────────── */
	function findImage(id) { return DB.activity.images.filter(function (image) { return image.id === id; })[0] || null; }
	function findLink(id) { return DB.activity.links.filter(function (link) { return link.id === id; })[0] || null; }
	function findDetail(id) { return DB.activity.details.filter(function (detail) { return detail.id === id; })[0] || null; }

	/* ── Mutations ───────────────────────────────────────────────── */
	function updateField(field, value) {
		if (readOnly) return;
		DB.activity[field] = value;
		if (field === 'name') renderHeader();
		if (field === 'status') renderStatus();
		if (field === 'format') applyFormatVisibility();
		if (field === 'startDate' || field === 'endDate' || field === 'venue' || field === 'city' || field === 'format') renderHero();
		if (field === 'startDate' || field === 'endDate' || field === 'startTime' || field === 'endTime' ||
			field === 'registeredCount' || field === 'attendedCount' || field === 'volunteerCount' ||
			field === 'budget' || field === 'spent' || field === 'currency' || field === 'recurrence') {
			renderHints();
		}
		renderCompletion();
		renderSectionStates();
		validate();
		persistDebounced();
	}

	function addChip(listName, value) {
		var text = trim(value);
		if (!text) return;
		var list = DB.activity[listName];
		var exists = list.some(function (item) { return item.toLowerCase() === text.toLowerCase(); });
		if (!exists) {
			list.push(text);
			persistNow();
		}
		renderChips(listName);
		renderSectionStates();
		renderCompletion();
	}

	function removeChip(listName, index) {
		if (readOnly) return;
		var list = DB.activity[listName];
		if (index < 0 || index >= list.length) return;
		list.splice(index, 1);
		renderChips(listName);
		renderSectionStates();
		renderCompletion();
		persistNow();
	}

	function addImage(url, name) {
		var source = normalizeUrl(url);
		if (!source || !/^(https?:\/\/|data:image\/)/i.test(source)) {
			notify('Use an http(s) image URL or upload an image file.', 'warning');
			return;
		}
		DB.activity.images.push({
			id: uid('img'),
			url: source,
			name: trim(name),
			caption: '',
			credit: '',
			addedAt: nowISO()
		});
		persistNow();
		renderGallery();
		renderHero();
		renderSectionStates();
		renderCompletion();
		notify('Image added', 'success');
		resize();
	}

	function removeImage(id) {
		var image = findImage(id);
		if (!image) return;
		askConfirm('Remove this image from the activity record?', 'Remove image', function () {
			DB.activity.images = DB.activity.images.filter(function (item) { return item.id !== id; });
			persistNow();
			renderGallery();
			renderHero();
			renderSectionStates();
			renderCompletion();
			notify('Image removed', 'info');
			resize();
		});
	}

	function makeCover(id) {
		if (readOnly) return;
		var index = DB.activity.images.findIndex(function (image) { return image.id === id; });
		if (index < 1) return;
		var image = DB.activity.images.splice(index, 1)[0];
		DB.activity.images.unshift(image);
		persistNow();
		renderGallery();
		renderHero();
		resize();
	}

	function addLink() {
		if (readOnly) return;
		var labelInput = $('#ar-link-label');
		var urlInput = $('#ar-link-url');
		var url = normalizeUrl(urlInput ? urlInput.value : '');
		if (!url) {
			notify('Add a link address first.', 'warning');
			if (urlInput) urlInput.focus();
			return;
		}
		var label = trim(labelInput ? labelInput.value : '');
		DB.activity.links.push({ id: uid('lnk'), label: label || url, url: url });
		if (labelInput) labelInput.value = '';
		if (urlInput) urlInput.value = '';
		persistNow();
		renderLinks();
		renderSectionStates();
		renderCompletion();
		notify('Link added', 'success');
		resize();
	}

	function removeLink(id) {
		if (readOnly) return;
		DB.activity.links = DB.activity.links.filter(function (link) { return link.id !== id; });
		persistNow();
		renderLinks();
		renderSectionStates();
		renderCompletion();
		resize();
	}

	function addDetail() {
		if (readOnly) return;
		var detail = { id: uid('det'), label: '', value: '' };
		DB.activity.details.push(detail);
		persistNow();
		renderDetails();
		renderSectionStates();
		renderCompletion();
		resize();
		var input = $('[data-detail-id="' + detail.id + '"]');
		if (input) { try { input.focus(); } catch (error) { } }
	}

	function removeDetail(id) {
		if (readOnly) return;
		DB.activity.details = DB.activity.details.filter(function (detail) { return detail.id !== id; });
		persistNow();
		renderDetails();
		renderSectionStates();
		renderCompletion();
		resize();
	}

	/* ── Validation ──────────────────────────────────────────────── */
	function validate() {
		if (readOnly) {
			try { tool.reportValid(true, ''); } catch (error) { }
			return true;
		}
		var activity = DB.activity;
		var errors = [];
		if (!trim(activity.name)) errors.push('Add an activity name.');
		if (activity.startDate && activity.endDate && activity.endDate < activity.startDate) errors.push('The end date is before the start date.');
		if (activity.startTime && activity.endTime && timeMinutes(activity.endTime) < timeMinutes(activity.startTime)) errors.push('The end time is before the start time.');
		var ok = errors.length === 0;
		try { tool.reportValid(ok, errors.join(' ')); } catch (error) { }
		return ok;
	}

	/* ── Images / uploads ────────────────────────────────────────── */
	function compressImage(file, maxDimension, quality, callback) {
		var reader = new FileReader();
		reader.onload = function () {
			var source = String(reader.result || '');
			if (!source) { callback(''); return; }
			var image = new Image();
			image.onload = function () {
				try {
					var scale = Math.min(1, maxDimension / Math.max(image.width || 1, image.height || 1));
					var canvas = document.createElement('canvas');
					canvas.width = Math.max(1, Math.round((image.width || 1) * scale));
					canvas.height = Math.max(1, Math.round((image.height || 1) * scale));
					var context = canvas.getContext('2d');
					context.fillStyle = '#ffffff';
					context.fillRect(0, 0, canvas.width, canvas.height);
					context.drawImage(image, 0, 0, canvas.width, canvas.height);
					callback(canvas.toDataURL('image/jpeg', quality));
				} catch (error) {
					callback(source);
				}
			};
			image.onerror = function () { callback(source); };
			image.src = source;
		};
		reader.onerror = function () { callback(''); };
		reader.readAsDataURL(file);
	}

	function processUploadQueue() {
		if (!uploadQueue.length) { setSaveState('saved'); return; }
		if (typeof tool.requestUploadBinary !== 'function') {
			uploadQueue = [];
			notify('Direct image upload is not available on this field. Use the image URL option instead.', 'warning');
			return;
		}
		var file = uploadQueue.shift();
		setSaveState('saving');
		compressImage(file, 1600, 0.85, function (dataUrl) {
			if (!dataUrl) {
				notify('Could not read ' + (file.name || 'the image') + '.', 'error');
				processUploadQueue();
				return;
			}
			var name = trim(file.name) || ('activity-' + Date.now() + '.jpg');
			tool.requestUploadBinary({ dataUrl: dataUrl, name: name, contentType: 'image/jpeg' }, function (error, result) {
				if (error) notify('Upload failed: ' + error, 'error');
				else if (result && result.url) addImage(result.url, result.name || name);
				processUploadQueue();
			});
		});
	}

	function queueLocalImages(fileList) {
		var files = Array.prototype.slice.call(fileList || []).filter(function (file) { return /^image\//.test(file.type || ''); });
		if (!files.length) return;
		uploadQueue = uploadQueue.concat(files);
		processUploadQueue();
	}

	function pickLocalImages() {
		if (readOnly) return;
		if (typeof tool.requestUploadBinary === 'function') {
			var input = $('#ar-image-file');
			if (input) input.click();
			return;
		}
		if (typeof tool.requestUpload === 'function') {
			tool.requestUpload('image/*', function (error, file) {
				if (error) { notify('Upload failed: ' + error, 'error'); return; }
				if (file && file.url) addImage(file.url, file.name || '');
			});
			return;
		}
		notify('Image upload is not enabled on this field. Paste an image URL instead.', 'warning');
		var urlInput = $('#ar-image-url');
		if (urlInput) urlInput.focus();
	}

	function takePhoto() {
		if (readOnly) return;
		if (typeof tool.requestUploadBinary !== 'function') {
			notify('Direct photo upload is not available on this field. Use Upload image instead.', 'warning');
			return;
		}
		var input = $('#ar-camera-file');
		if (input) input.click();
	}

	function addImageFromUrl() {
		if (readOnly) return;
		var input = $('#ar-image-url');
		if (!input) return;
		var url = normalizeUrl(input.value);
		if (!url) { notify('Paste an image URL first.', 'warning'); input.focus(); return; }
		addImage(url, '');
		input.value = '';
	}

	/* ── Legacy import ───────────────────────────────────────────── */
	function legacyString(value) {
		if (value == null) return '';
		if (typeof value === 'string') return value.trim();
		if (typeof value === 'number') return String(value);
		return '';
	}

	function legacyText(value) {
		if (typeof value === 'string') return value.trim();
		if (Array.isArray(value)) {
			return value.map(function (item) {
				if (isObject(item)) return legacyText(item.description);
				return legacyText(item);
			}).filter(Boolean).join('\n\n');
		}
		if (isObject(value)) {
			if (value.description != null) return legacyText(value.description);
			if (value.text != null) return legacyText(value.text);
			if (value.value != null) return legacyText(value.value);
		}
		return '';
	}

	function firstSummary(text, maxLength) {
		var source = String(text || '').replace(/\r/g, '');
		var paragraph = source.split(/\n\s*\n/)[0] || source;
		paragraph = paragraph.replace(/[*_#>`]+/g, '').replace(/\s+/g, ' ').trim();
		if (paragraph.length <= maxLength) return paragraph;
		var cut = paragraph.slice(0, maxLength);
		var lastSpace = cut.lastIndexOf(' ');
		if (lastSpace > maxLength * 0.6) cut = cut.slice(0, lastSpace);
		return cut.replace(/[\s,;:.]+$/, '') + '…';
	}

	function legacyTimestamp(value) {
		if (!isObject(value)) return '';
		var seconds = Number(value.seconds);
		if (!isFinite(seconds)) return '';
		var date = new Date(seconds * 1000);
		return isNaN(date.getTime()) ? '' : date.toISOString();
	}

	function legacyCalendarDate(value) {
		if (!isObject(value)) return '';
		var seconds = Number(value.seconds);
		if (!isFinite(seconds)) return '';
		var date = new Date(seconds * 1000);
		if (isNaN(date.getTime())) return '';
		return date.getUTCFullYear() + '-' + String(date.getUTCMonth() + 1).padStart(2, '0') + '-' + String(date.getUTCDate()).padStart(2, '0');
	}

	function isImageAsset(url, fileName) {
		var source = String(fileName || '') + ' ' + String(url || '');
		return /\.(webp|jpe?g|png|gif|avif|bmp|svg)([?#\s]|$)/i.test(source) || /^data:image\//i.test(String(url || ''));
	}

	function fileNameFromUrl(url) {
		var match = /([^\/\\?#]+)(?:[?#]|$)/.exec(String(url || ''));
		return match ? match[1] : '';
	}

	function legacyPhotoEntries(activityPhotos) {
		var entries = [];
		(Array.isArray(activityPhotos) ? activityPhotos : []).forEach(function (item) {
			if (!isObject(item)) return;
			var caption = legacyString(item.imageDescription);
			var photos = Array.isArray(item.photo) ? item.photo : (isObject(item.photo) ? [item.photo] : []);
			photos.forEach(function (photo) {
				if (!isObject(photo)) return;
				var url = legacyString(photo.url);
				if (!url) return;
				entries.push({ url: url, name: legacyString(photo.fileName), caption: caption });
			});
		});
		return entries;
	}

	function buildLegacyImport(outer, data) {
		var activity = {};
		var details = [];
		var warnings = [];
		var outerName = legacyString(outer.name);
		var innerName = legacyString(data.name);
		var legacyId = legacyString(outer._id) || legacyString(outer.id);

		if (outerName || innerName) activity.name = outerName || innerName;
		if (innerName) {
			activity.type = innerName;
			activity.tags = [innerName];
		}

		var description = legacyText(data.projectDescription);
		if (description) {
			activity.description = description;
			var summary = firstSummary(description, 220);
			if (summary) activity.summary = summary;
		}

		var startDate = legacyCalendarDate(data.date);
		if (startDate) activity.startDate = startDate;
		else if (data.date) warnings.push('The legacy date object could not be converted.');

		var locationText = legacyString(data.text);
		if (locationText) {
			var commaIndex = locationText.indexOf(',');
			if (commaIndex > 0 && commaIndex < locationText.length - 3) {
				activity.venue = locationText.slice(0, commaIndex).trim();
				activity.address = locationText.slice(commaIndex + 1).trim();
			} else {
				activity.venue = locationText;
			}
			activity.format = 'in-person';
		}

		var programFlow = legacyText(data.programFlow);
		if (programFlow) activity.programFlow = programFlow;
		var implementationPlan = legacyText(data.implementationPlan);
		if (implementationPlan) activity.implementationPlan = implementationPlan;

		var objectives = legacyText(data.highLevelRequirements);
		if (objectives) activity.objectives = objectives;

		var measures = legacyText(data.measurableSuccess);
		var conclusion = legacyText(data.conclusion);
		var outcomes = [measures, conclusion].filter(Boolean).join('\n\n');
		if (outcomes) activity.outcomesSummary = outcomes;

		var highlights = legacyText(data.keyTakeaways);
		if (highlights) activity.highlights = highlights;
		var lessons = legacyText(data.recommendationForFuture);
		if (lessons) activity.lessons = lessons;

		var budget = legacyString(data.targetTotalBudget);
		if (budget) activity.budget = budget;
		var realBudget = legacyString(data.realTotalBudget);
		if (realBudget) activity.spent = realBudget;

		var costItems = Array.isArray(data.costItems) ? data.costItems : [];
		var costLines = costItems.map(function (item) {
			if (!isObject(item)) return '';
			var line = legacyText(item.description);
			var amount = legacyString(item.amount);
			if (line && amount && line.indexOf(amount) === -1) line += '\nAmount: ' + amount;
			else if (!line && amount) line = 'Amount: ' + amount;
			return line;
		}).filter(Boolean);
		if (costLines.length) activity.costNotes = costLines.join('\n\n');

		var targetCount = legacyString(data.targetAudienceCount);
		if (targetCount) activity.registeredCount = targetCount;
		var attendantCount = legacyString(data.attendantCount);
		if (attendantCount) {
			var registeredNumber = Number(targetCount);
			var attendantNumber = Number(attendantCount);
			var saneAttendant = !targetCount || !isFinite(registeredNumber) || !isFinite(attendantNumber) || attendantNumber <= registeredNumber * 3;
			if (saneAttendant) activity.attendedCount = attendantCount;
			else details.push({ label: 'Reported attendant count (legacy)', value: attendantCount });
		}

		(Array.isArray(data.approvalAuthorityList) ? data.approvalAuthorityList : []).forEach(function (approval) {
			if (!isObject(approval)) return;
			var title = legacyString(approval.title);
			var person = legacyString(approval.name);
			if (!title && !person) return;
			var approvedOn = legacyCalendarDate(approval.Date) || legacyCalendarDate(approval.date);
			details.push({
				label: 'Approval: ' + (title || 'Authority'),
				value: [person, approvedOn].filter(Boolean).join(' · ')
			});
		});

		if (legacyString(data.activityId)) details.push({ label: 'Legacy activity ID', value: legacyString(data.activityId) });
		if (legacyString(data.activityType)) details.push({ label: 'Legacy activity type ID', value: legacyString(data.activityType) });
		if (legacyString(outer.slug)) details.push({ label: 'Legacy slug', value: legacyString(outer.slug) });
		if (legacyId) details.push({ label: 'Legacy record ID', value: legacyId });
		if (outer.created && legacyCalendarDate(outer.created)) activity.createdAt = legacyTimestamp(outer.created);

		var images = [];
		var links = [];
		var photoEntries = legacyPhotoEntries(data.activityPhotos);
		photoEntries.forEach(function (photo) {
			if (isImageAsset(photo.url, photo.name)) {
				images.push({ url: photo.url, name: photo.name, caption: photo.caption, credit: '' });
			} else {
				links.push({ label: photo.name || fileNameFromUrl(photo.url) || 'Legacy file', url: photo.url });
			}
		});

		var legacyMeta = {
			importedAt: nowISO(),
			id: legacyId,
			slug: legacyString(outer.slug),
			cmsObjectType: legacyString(outer.cmsObjectType),
			typeId: legacyString(outer.typeId),
			tenantId: legacyString(outer.tenantId),
			source: legacyString(outer.source),
			activityId: legacyString(data.activityId),
			activityType: legacyString(data.activityType),
			createdAt: legacyTimestamp(outer.created),
			updatedAt: legacyTimestamp(outer.lastUpdated)
		};

		if (!activity.name) warnings.push('No activity name was found. Add one before saving.');
		if (!photoEntries.length) warnings.push('No legacy photos were found.');

		return {
			kind: 'legacy',
			activity: Object.assign(activity, { images: images, links: links, details: details }),
			meta: { legacy: legacyMeta },
			warnings: warnings,
			sourceLabel: outerName || innerName || 'Legacy activity',
			sourceSub: [legacyString(outer.cmsObjectType), legacyId].filter(Boolean).join(' · ')
		};
	}

	function parseImportPayload(raw) {
		var text = String(raw == null ? '' : raw).trim();
		if (!text) return { error: 'Paste a record JSON first.' };
		var parsed;
		try {
			parsed = JSON.parse(text);
		} catch (error) {
			return { error: 'This is not valid JSON. ' + (error && error.message ? error.message : 'Check the pasted text.') };
		}
		if (!isObject(parsed)) return { error: 'The JSON root must be an object.' };
		if (isObject(parsed.activity)) {
			return {
				kind: 'native',
				activity: parsed.activity,
				meta: isObject(parsed.meta) ? parsed.meta : {},
				warnings: [],
				sourceLabel: trim(parsed.activity.name) || 'Activity JSON',
				sourceSub: 'Activity Record export'
			};
		}
		var legacy = null;
		if (isObject(parsed.productData) && isObject(parsed.productData.data_categoriesBased)) legacy = parsed.productData.data_categoriesBased;
		else if (isObject(parsed.data_categoriesBased)) legacy = parsed.data_categoriesBased;
		if (!legacy) {
			return { error: 'No productData.data_categoriesBased object was found. Paste a full CMS record export or the data_categoriesBased object.' };
		}
		return buildLegacyImport(parsed, legacy);
	}

	function importedSections(activity) {
		var labels = [];
		function has(keys) {
			return keys.some(function (key) {
				var value = activity[key];
				return value !== '' && value != null;
			});
		}
		if (has(['name', 'type', 'status', 'summary', 'description']) || (Array.isArray(activity.tags) && activity.tags.length)) labels.push('Basic information');
		if (has(['startDate', 'endDate', 'startTime', 'endTime', 'registrationDeadline', 'recurrence', 'programFlow', 'implementationPlan'])) labels.push('Schedule');
		if (has(['format', 'venue', 'address', 'city', 'region', 'country', 'onlineUrl', 'accessibility'])) labels.push('Location');
		if (has(['organizer', 'lead', 'contactEmail', 'contactPhone', 'audience', 'ageGroup', 'registeredCount', 'attendedCount', 'volunteerCount', 'staffCount']) || (Array.isArray(activity.partners) && activity.partners.length)) labels.push('People & partners');
		if (has(['currency', 'budget', 'spent', 'fundingSource', 'inKind', 'costNotes'])) labels.push('Budget & funding');
		if (has(['objectives', 'outcomesSummary', 'highlights', 'challenges', 'lessons', 'followUps'])) labels.push('Outcomes');
		if (Array.isArray(activity.images) && activity.images.length) labels.push('Images');
		if (Array.isArray(activity.links) && activity.links.length) labels.push('Links');
		if (Array.isArray(activity.details) && activity.details.length) labels.push('Other details');
		return labels;
	}

	function importCounts(result) {
		var activity = result.activity || {};
		var fieldCount = Object.keys(activity).filter(function (key) {
			if (key === 'images' || key === 'links' || key === 'details' || key === 'tags' || key === 'partners') return false;
			var value = activity[key];
			return value !== '' && value != null;
		}).length;
		return {
			fields: fieldCount,
			images: Array.isArray(activity.images) ? activity.images.length : 0,
			links: Array.isArray(activity.links) ? activity.links.length : 0,
			details: Array.isArray(activity.details) ? activity.details.length : 0,
			sections: importedSections(activity)
		};
	}

	function renderImportPreview(result) {
		var preview = $('#ar-import-preview');
		if (!preview) return;
		var counts = importCounts(result);
		var html = '<div class="ar-import-source"><strong>' + esc(result.sourceLabel || 'Pasted record') + '</strong>' +
			(result.sourceSub ? '<span>' + esc(result.sourceSub) + '</span>' : '') + '</div>' +
			'<div class="ar-import-counts">' +
			'<span class="ar-import-count">' + counts.fields + ' fields</span>' +
			'<span class="ar-import-count">' + counts.images + ' images</span>' +
			'<span class="ar-import-count">' + counts.links + ' files / links</span>' +
			'<span class="ar-import-count">' + counts.details + ' custom fields</span>' +
			'</div>' +
			'<p class="ar-import-sections">Sections: ' + (counts.sections.length ? esc(counts.sections.join(' · ')) : 'no mapped sections') + '</p>';
		if (result.warnings && result.warnings.length) {
			html += '<ul class="ar-import-warnings">' + result.warnings.map(function (warning) {
				return '<li>' + esc(warning) + '</li>';
			}).join('') + '</ul>';
		}
		preview.innerHTML = html;
	}

	function updateImportPreview() {
		var input = $('#ar-import-json');
		var preview = $('#ar-import-preview');
		var runButton = $('#ar-import-run');
		if (!input || !preview || !runButton) return;
		var raw = input.value;
		if (!trim(raw)) {
			pendingImport = null;
			runButton.disabled = true;
			preview.innerHTML = '<p class="ar-import-empty">Paste a record JSON to preview what will be imported.</p>';
			return;
		}
		var result = parseImportPayload(raw);
		if (result.error) {
			pendingImport = null;
			runButton.disabled = true;
			preview.innerHTML = '<p class="ar-import-error">' + esc(result.error) + '</p>';
			return;
		}
		pendingImport = result;
		runButton.disabled = false;
		renderImportPreview(result);
	}

	function scheduleImportPreview() {
		/* The pasted text changed, so any previous parse is stale immediately -
		   never leave an enabled Import button pointing at older JSON. */
		pendingImport = null;
		var runButton = $('#ar-import-run');
		if (runButton) runButton.disabled = true;
		if (importPreviewTimer) window.clearTimeout(importPreviewTimer);
		importPreviewTimer = window.setTimeout(function () {
			importPreviewTimer = null;
			updateImportPreview();
		}, 220);
	}

	function mergeStringList(target, values) {
		(Array.isArray(values) ? values : []).forEach(function (value) {
			var text = legacyString(value);
			if (!text) return;
			var exists = target.some(function (item) { return item.toLowerCase() === text.toLowerCase(); });
			if (!exists) target.push(text);
		});
	}

	function mergeImportImages(images) {
		var seen = {};
		DB.activity.images.forEach(function (image) { seen[image.url] = true; });
		(Array.isArray(images) ? images : []).forEach(function (item) {
			var url = isObject(item) ? legacyString(item.url) : '';
			if (!url || seen[url] || !/^(https?:\/\/|data:image\/)/i.test(url)) return;
			seen[url] = true;
			DB.activity.images.push({
				id: uid('img'),
				url: url,
				name: legacyString(item.name),
				caption: legacyString(item.caption),
				credit: legacyString(item.credit),
				addedAt: legacyString(item.addedAt) || nowISO()
			});
		});
	}

	function mergeImportLinks(links) {
		var seen = {};
		DB.activity.links.forEach(function (link) { seen[link.url] = true; });
		(Array.isArray(links) ? links : []).forEach(function (item) {
			if (!isObject(item)) return;
			var url = legacyString(item.url);
			if (!url || seen[url]) return;
			seen[url] = true;
			DB.activity.links.push({ id: uid('lnk'), label: legacyString(item.label) || url, url: url });
		});
	}

	function mergeImportDetails(details) {
		var seen = {};
		DB.activity.details.forEach(function (detail) { seen[(detail.label + '\n' + detail.value).toLowerCase()] = true; });
		(Array.isArray(details) ? details : []).forEach(function (item) {
			if (!isObject(item)) return;
			var label = legacyString(item.label);
			var value = legacyString(item.value);
			if (!label && !value) return;
			var key = (label + '\n' + value).toLowerCase();
			if (seen[key]) return;
			seen[key] = true;
			DB.activity.details.push({ id: uid('det'), label: label, value: value });
		});
	}

	function applyParsedImport(result) {
		if (!result || !isObject(result.activity)) {
			notify('Nothing to import.', 'warning');
			return;
		}
		var source = result.activity;
		Object.keys(source).forEach(function (key) {
			if (key === 'images') { mergeImportImages(source.images); return; }
			if (key === 'links') { mergeImportLinks(source.links); return; }
			if (key === 'details') { mergeImportDetails(source.details); return; }
			if (key === 'tags' || key === 'partners') { mergeStringList(DB.activity[key], source[key]); return; }
			if (key === 'createdAt' || key === 'updatedAt') return;
			var value = source[key];
			if (value === '' || value == null) return;
			if (typeof value === 'string' || typeof value === 'number') DB.activity[key] = String(value);
		});
		if (typeof source.createdAt === 'string' && source.createdAt) DB.activity.createdAt = source.createdAt;
		DB.activity = normalizeActivity(DB.activity);
		DB.meta = isObject(DB.meta) ? DB.meta : {};
		if (isObject(result.meta) && isObject(result.meta.legacy)) {
			DB.meta.legacy = Object.assign({}, isObject(DB.meta.legacy) ? DB.meta.legacy : {}, result.meta.legacy);
		}
		var counts = importCounts(result);
		persistNow();
		renderAll();
		validate();
		switchSection('overview');
		closeImport();
		notify('Imported ' + counts.fields + ' fields, ' + counts.images + ' images and ' + counts.details + ' custom fields.', 'success');
	}

	function openImport() {
		if (readOnly) {
			notify('Read-only mode — import is disabled.', 'warning');
			return;
		}
		var box = $('#ar-import');
		if (!box) return;
		box.hidden = false;
		updateImportPreview();
		resize();
		var input = $('#ar-import-json');
		if (input) window.setTimeout(function () { try { input.focus(); } catch (error) { } }, 60);
	}

	function closeImport() {
		var box = $('#ar-import');
		if (box) box.hidden = true;
		pendingImport = null;
		resize();
	}

	function runImport() {
		if (!pendingImport) {
			notify('Paste a valid record JSON first.', 'warning');
			return;
		}
		applyParsedImport(pendingImport);
	}

	/* ── Overlays ────────────────────────────────────────────────── */
	function openLightbox(id) {
		var image = findImage(id);
		if (!image) return;
		var box = $('#ar-lightbox');
		var img = $('#ar-lightbox-img');
		if (!box || !img) return;
		img.src = image.url;
		img.alt = image.caption || image.name || 'Activity image';
		setText('#ar-lightbox-caption', image.caption || image.name || '');
		box.hidden = false;
		resize();
	}

	function closeLightbox() {
		var box = $('#ar-lightbox');
		if (!box) return;
		box.hidden = true;
		var img = $('#ar-lightbox-img');
		if (img) img.removeAttribute('src');
		resize();
	}

	function askConfirm(message, label, onOk) {
		var box = $('#ar-confirm');
		if (!box) { if (onOk) onOk(); return; }
		setText('#ar-confirm-text', message);
		setText('#ar-confirm-ok', label || 'Remove');
		confirmCallback = onOk || null;
		box.hidden = false;
		resize();
	}

	function closeConfirm() {
		var box = $('#ar-confirm');
		if (box) box.hidden = true;
		confirmCallback = null;
		resize();
	}

	/* ── Navigation / mode ──────────────────────────────────────── */
	function switchSection(id) {
		activeSection = id;
		$$('.ar-section', root).forEach(function (section) {
			section.classList.toggle('active', section.getAttribute('data-section') === id);
		});
		$$('.ar-nav-item', root).forEach(function (button) {
			var active = button.getAttribute('data-nav') === id;
			button.classList.toggle('active', active);
			button.setAttribute('aria-selected', active ? 'true' : 'false');
		});
		resize();
	}

	function applyFormatVisibility() {
		var wrap = $('#ar-online-wrap');
		var format = DB.activity.format;
		if (wrap) wrap.hidden = !(format === 'online' || format === 'hybrid');
		renderFormatButtons();
	}

	function applyReadonly() {
		if (!root) return;
		root.classList.toggle('readonly', readOnly);
		$$('.ar-input', root).forEach(function (input) { input.disabled = readOnly; });
		['#ar-tags-input', '#ar-partners-input'].forEach(function (selector) {
			var input = $(selector);
			if (input) input.disabled = readOnly;
		});
		var banner = $('#ar-ro-banner');
		if (banner) banner.hidden = !readOnly;
		renderFormatButtons();
		var coverBox = $('#ar-cover');
		if (readOnly && coverBox && !coverBox.hidden) closeCoverPicker();
		if (readOnly && saveTimer) {
			window.clearTimeout(saveTimer);
			saveTimer = null;
			setSaveState('saved');
		}
	}

	/* ── Events ──────────────────────────────────────────────────── */
	function handleAction(action) {
		switch (action) {
			case 'upload-image': pickLocalImages(); break;
			case 'camera-image': takePhoto(); break;
			case 'add-image-url': addImageFromUrl(); break;
			case 'add-link': addLink(); break;
			case 'add-detail': addDetail(); break;
			case 'export-json': exportJson(); break;
			case 'open-import': openImport(); break;
			case 'add-cover': switchSection('gallery'); pickLocalImages(); break;
			case 'change-cover': openCoverPicker(); break;
			case 'open-cover': if (DB.activity.images.length) openLightbox(DB.activity.images[0].id); break;
		}
	}

	function onClick(event) {
		var target = event.target;
		if (!target || !target.closest) return;

		var navButton = target.closest('[data-nav]');
		if (navButton) { switchSection(navButton.getAttribute('data-nav')); return; }

		var formatButton = target.closest('[data-format-value]');
		if (formatButton) {
			if (!readOnly) updateField('format', formatButton.getAttribute('data-format-value'));
			return;
		}

		var coverPick = target.closest('[data-cover-pick]');
		if (coverPick) { chooseCover(coverPick.getAttribute('data-cover-pick')); return; }

		var chipButton = target.closest('[data-chip-remove]');
		if (chipButton) {
			removeChip(chipButton.getAttribute('data-chip-remove'), parseInt(chipButton.getAttribute('data-chip-index'), 10));
			return;
		}

		var imageOpen = target.closest('[data-img-open]');
		if (imageOpen) { openLightbox(imageOpen.getAttribute('data-img-open')); return; }

		var imageCover = target.closest('[data-img-cover]');
		if (imageCover) { makeCover(imageCover.getAttribute('data-img-cover')); return; }

		var imageRemove = target.closest('[data-img-remove]');
		if (imageRemove) { removeImage(imageRemove.getAttribute('data-img-remove')); return; }

		var linkOpen = target.closest('[data-link-open]');
		if (linkOpen) {
			var link = findLink(linkOpen.getAttribute('data-link-open'));
			if (link && link.url) {
				var url = normalizeUrl(link.url);
				if (typeof tool.openUrl === 'function') tool.openUrl(url);
				else window.open(url, '_blank');
			} else {
				notify('This link has no address yet.', 'warning');
			}
			return;
		}

		var linkRemove = target.closest('[data-link-remove]');
		if (linkRemove) { removeLink(linkRemove.getAttribute('data-link-remove')); return; }

		var detailRemove = target.closest('[data-detail-remove]');
		if (detailRemove) { removeDetail(detailRemove.getAttribute('data-detail-remove')); return; }

		var actionButton = target.closest('[data-action]');
		if (actionButton) { handleAction(actionButton.getAttribute('data-action')); return; }
	}

	function onInputEvent(event) {
		var target = event.target;
		if (!target || !target.getAttribute) return;

		var field = target.getAttribute('data-field');
		if (field) { updateField(field, target.value); return; }

		var imageId = target.getAttribute('data-img-id');
		if (imageId) {
			if (readOnly) return;
			var image = findImage(imageId);
			if (!image) return;
			var imageField = target.getAttribute('data-img-field');
			if (imageField === 'caption' || imageField === 'credit') {
				image[imageField] = target.value;
				persistDebounced();
			}
			return;
		}

		var linkId = target.getAttribute('data-link-id');
		if (linkId) {
			if (readOnly) return;
			var link = findLink(linkId);
			if (!link) return;
			var linkField = target.getAttribute('data-link-field');
			if (linkField === 'label' || linkField === 'url') {
				link[linkField] = target.value;
				persistDebounced();
			}
			return;
		}

		var detailId = target.getAttribute('data-detail-id');
		if (detailId) {
			if (readOnly) return;
			var detail = findDetail(detailId);
			if (!detail) return;
			var detailField = target.getAttribute('data-detail-field');
			if (detailField === 'label' || detailField === 'value') {
				detail[detailField] = target.value;
				persistDebounced();
			}
		}
	}

	function exportJson() {
		var snapshot = buildSnapshot();
		var name = trim(DB.activity.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'activity';
		try {
			var blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
			var url = URL.createObjectURL(blob);
			var anchor = document.createElement('a');
			anchor.href = url;
			anchor.download = name + '.json';
			document.body.appendChild(anchor);
			anchor.click();
			window.setTimeout(function () {
				if (anchor.parentNode) anchor.parentNode.removeChild(anchor);
				URL.revokeObjectURL(url);
			}, 150);
			notify('Record downloaded', 'success');
		} catch (error) {
			notify('The record could not be downloaded.', 'error');
		}
	}

	function bind() {
		if (!root) return;

		root.addEventListener('click', onClick);
		root.addEventListener('input', onInputEvent);
		root.addEventListener('change', onInputEvent);

		['ar-tags-input', 'ar-partners-input'].forEach(function (inputId) {
			var input = document.getElementById(inputId);
			if (!input) return;
			var listName = inputId === 'ar-tags-input' ? 'tags' : 'partners';
			input.addEventListener('keydown', function (event) {
				if (event.key === 'Enter' || event.key === ',') {
					event.preventDefault();
					addChip(listName, input.value);
					input.value = '';
				} else if (event.key === 'Backspace' && !input.value) {
					var list = DB.activity[listName];
					if (list.length) removeChip(listName, list.length - 1);
				}
			});
			input.addEventListener('blur', function () {
				if (trim(input.value)) {
					addChip(listName, input.value);
					input.value = '';
				}
			});
		});

		var imageInput = $('#ar-image-file');
		if (imageInput) imageInput.addEventListener('change', function () {
			queueLocalImages(imageInput.files);
			imageInput.value = '';
		});

		var cameraInput = $('#ar-camera-file');
		if (cameraInput) cameraInput.addEventListener('change', function () {
			queueLocalImages(cameraInput.files);
			cameraInput.value = '';
		});

		var imageUrl = $('#ar-image-url');
		if (imageUrl) imageUrl.addEventListener('keydown', function (event) {
			if (event.key === 'Enter') { event.preventDefault(); addImageFromUrl(); }
		});

		var linkUrl = $('#ar-link-url');
		if (linkUrl) linkUrl.addEventListener('keydown', function (event) {
			if (event.key === 'Enter') { event.preventDefault(); addLink(); }
		});

		var lightbox = $('#ar-lightbox');
		if (lightbox) lightbox.addEventListener('click', function (event) {
			if (event.target === lightbox) closeLightbox();
		});
		var lightboxClose = $('#ar-lightbox-close');
		if (lightboxClose) lightboxClose.onclick = closeLightbox;

		var confirmCancel = $('#ar-confirm-cancel');
		if (confirmCancel) confirmCancel.onclick = closeConfirm;
		var confirmOk = $('#ar-confirm-ok');
		if (confirmOk) confirmOk.onclick = function () {
			var callback = confirmCallback;
			closeConfirm();
			if (callback) callback();
		};
		var confirmBox = $('#ar-confirm');
		if (confirmBox) confirmBox.addEventListener('click', function (event) {
			if (event.target === confirmBox) closeConfirm();
		});

		var importClose = $('#ar-import-close');
		if (importClose) importClose.onclick = closeImport;
		var importCancel = $('#ar-import-cancel');
		if (importCancel) importCancel.onclick = closeImport;
		var importRun = $('#ar-import-run');
		if (importRun) importRun.onclick = runImport;
		var importInput = $('#ar-import-json');
		if (importInput) importInput.addEventListener('input', scheduleImportPreview);
		var importBox = $('#ar-import');
		if (importBox) importBox.addEventListener('click', function (event) {
			if (event.target === importBox) closeImport();
		});

		var coverClose = $('#ar-cover-close');
		if (coverClose) coverClose.onclick = closeCoverPicker;
		var coverManage = $('#ar-cover-manage');
		if (coverManage) coverManage.onclick = function () {
			closeCoverPicker();
			switchSection('gallery');
		};
		var coverAdd = $('#ar-cover-add');
		if (coverAdd) coverAdd.onclick = function () {
			closeCoverPicker();
			switchSection('gallery');
			pickLocalImages();
		};
		var coverBoxElement = $('#ar-cover');
		if (coverBoxElement) coverBoxElement.addEventListener('click', function (event) {
			if (event.target === coverBoxElement) closeCoverPicker();
		});

		var heroImage = $('#ar-hero-img');
		if (heroImage) heroImage.addEventListener('error', function () {
			heroImage.hidden = true;
			var hero = $('#ar-hero');
			if (hero) hero.classList.add('no-cover');
			var placeholder = $('#ar-hero-placeholder');
			if (placeholder) placeholder.hidden = false;
			var openButton = $('#ar-hero-open');
			if (openButton) openButton.hidden = true;
		});

		document.addEventListener('keydown', function (event) {
			if (event.key !== 'Escape') return;
			var confirmElement = $('#ar-confirm');
			var importElement = $('#ar-import');
			var coverElement = $('#ar-cover');
			var lightboxElement = $('#ar-lightbox');
			if (confirmElement && !confirmElement.hidden) { closeConfirm(); return; }
			if (importElement && !importElement.hidden) { closeImport(); return; }
			if (coverElement && !coverElement.hidden) { closeCoverPicker(); return; }
			if (lightboxElement && !lightboxElement.hidden) closeLightbox();
		});
	}

	/* ── Boot ────────────────────────────────────────────────────── */
	tool.onReady(function (value, fields) {
		root = document.getElementById('ar-app') || document.querySelector('.ar-app');
		if (!root) return;
		root.setAttribute('data-tool-build', TOOL_BUILD);

		setText('#ar-build-badge', 'tool build ' + TOOL_BUILD);
		declareParamsSafely();
		declareOutputSafely();
		reportMissingParamsSafely();

		var isNewRecord = !(isObject(value) && (isObject(value.activity) || value.name !== undefined || value.startDate !== undefined));
		hydrate(value);
		if (isNewRecord || !trim(DB.activity.currency)) DB.activity.currency = defaultCurrency();
		if (!DB.activity.name) syncLinkedName(fields);

		var typeList = $('#ar-type-options');
		if (typeList) {
			typeList.innerHTML = getTypes().map(function (type) { return '<option value="' + esc(type) + '"></option>'; }).join('');
		}
		var nameField = $('#ar-f-name');
		if (nameField) {
			nameField.setAttribute('maxlength', '160');
		}
		var hint = $('#ar-name-hint');
		if (hint && linkedNameField()) {
			hint.hidden = false;
			hint.textContent = 'Synced from form field “' + linkedNameField() + '”.';
		}

		readOnly = safeIsReadOnly();
		bind();
		renderAll();
		validate();
		setSaveState('saved');

		tool.onValueChange(function (nextValue) {
			if (!isObject(nextValue)) return;
			var json = '';
			try { json = JSON.stringify(nextValue); } catch (error) { json = ''; }
			if (!json || json === lastStagedJson) return;
			hydrate(nextValue);
			renderAll();
			validate();
			notify('This activity was updated by another user.', 'info');
		});

		tool.onReadonlyChange(function (nextReadOnly) {
			readOnly = !!nextReadOnly;
			applyReadonly();
			resize();
		});

		tool.onFieldsChange(function (allFields) {
			if (readOnly) return;
			if (syncLinkedName(allFields)) {
				renderHeader();
				renderSectionStates();
				renderCompletion();
				validate();
				persistDebounced();
			}
		});

		resize();
	});
})();
