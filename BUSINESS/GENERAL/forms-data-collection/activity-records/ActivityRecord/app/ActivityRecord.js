/* js build 2026-12-21-5 */
/* ── Activity Record ────────────────────────────────────────────────
   One CMS record holds one activity of a company or non-profit:
   basic details, schedule, location, people, tasks, flyer and
   preparation documents, outcomes, images, videos, links and notes.
   Value shape:
     { schemaVersion, activity{...}, meta{updatedAt} }
   Built for the UniconHub CMS html-tool system.
──────────────────────────────────────────────────────────────────── */
(function () {
	'use strict';

	var TOOL_BUILD = '2026-12-21-5';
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
	var DEFAULT_DEPARTMENTS = ['Administration', 'Programs', 'Operations', 'Communications', 'Fundraising', 'Volunteers', 'Other'];
	var DEPARTMENTS_NAMESPACE = 'departments';
	var DEPARTMENTS_SCHEMA = 1;
	var STATUS_META = {
		'planned': { label: 'Planned', tone: 'info' },
		'in-progress': { label: 'In progress', tone: 'warn' },
		'completed': { label: 'Completed', tone: 'ok' },
		'postponed': { label: 'Postponed', tone: 'muted' },
		'cancelled': { label: 'Cancelled', tone: 'danger' }
	};
	var FORMAT_LABELS = { 'in-person': 'In person', 'online': 'Online', 'hybrid': 'Hybrid' };
	var TASK_CATEGORIES = [
		{ value: 'general', label: 'General' },
		{ value: 'planning', label: 'Planning' },
		{ value: 'flyer', label: 'Flyer design' },
		{ value: 'documents', label: 'Documents' },
		{ value: 'logistics', label: 'Logistics' },
		{ value: 'promotion', label: 'Promotion' },
		{ value: 'team', label: 'Team & volunteers' },
		{ value: 'media', label: 'Media' },
		{ value: 'outcomes', label: 'Outcomes' },
		{ value: 'follow-up', label: 'Follow-up' }
	];
	var TASK_STATUSES = [
		{ value: 'todo', label: 'To do' },
		{ value: 'in-progress', label: 'In progress' },
		{ value: 'waiting', label: 'Waiting' },
		{ value: 'review', label: 'Review' },
		{ value: 'done', label: 'Done' }
	];
	var TASK_PRIORITIES = [
		{ value: 'low', label: 'Low' },
		{ value: 'normal', label: 'Normal' },
		{ value: 'high', label: 'High' }
	];
	var DOC_CATEGORIES = [
		{ value: 'checklist', label: 'Checklist' },
		{ value: 'run-sheet', label: 'Run sheet / program' },
		{ value: 'permit', label: 'Permit / approval' },
		{ value: 'volunteer', label: 'Volunteer brief' },
		{ value: 'participant', label: 'Participant list' },
		{ value: 'supplier', label: 'Venue / supplier' },
		{ value: 'other', label: 'Other' }
	];
	var TASK_CATEGORY_VALUES = TASK_CATEGORIES.map(function (item) { return item.value; });
	var TASK_STATUS_VALUES = TASK_STATUSES.map(function (item) { return item.value; });
	var TASK_PRIORITY_VALUES = TASK_PRIORITIES.map(function (item) { return item.value; });
	var DOC_CATEGORY_VALUES = DOC_CATEGORIES.map(function (item) { return item.value; });
	var STARTER_TASKS = {
		'planned': [
			{ title: 'Define event goal and audience', category: 'planning', priority: 'high' },
			{ title: 'Confirm date, time and venue', category: 'logistics', priority: 'high' },
			{ title: 'Confirm flyer content and deadline', category: 'flyer' },
			{ title: 'Create preparation documents checklist', category: 'documents' },
			{ title: 'Plan promotion and registration', category: 'promotion' }
		],
		'in-progress': [
			{ title: 'Finalize run sheet and program', category: 'documents', priority: 'high' },
			{ title: 'Brief volunteers and staff', category: 'team' },
			{ title: 'Publish event flyer', category: 'flyer' },
			{ title: 'Confirm supplies and equipment', category: 'logistics' },
			{ title: 'Track registrations and attendance list', category: 'promotion' }
		],
		'completed': [
			{ title: 'Record attendance numbers', category: 'outcomes' },
			{ title: 'Write outcomes and highlights', category: 'outcomes' },
			{ title: 'Upload event photos and videos', category: 'media' },
			{ title: 'Send thank-you and follow-up messages', category: 'follow-up' },
			{ title: 'Archive event documents', category: 'documents' }
		],
		'postponed': [
			{ title: 'Notify registered participants', category: 'promotion', priority: 'high' },
			{ title: 'Confirm new date and venue', category: 'logistics', priority: 'high' },
			{ title: 'Update event flyer with new date', category: 'flyer' },
			{ title: 'Reschedule suppliers and speakers', category: 'planning' }
		],
		'cancelled': [
			{ title: 'Notify registered participants', category: 'promotion', priority: 'high' },
			{ title: 'Cancel venue and supplier bookings', category: 'logistics' },
			{ title: 'Record cancellation notes', category: 'follow-up' },
			{ title: 'Archive or remove event flyer', category: 'flyer' }
		]
	};
	var STARTER_HINTS = {
		'planned': 'Planning stage: define the event, confirm logistics and prepare the flyer and documents.',
		'in-progress': 'Preparation and delivery stage: finalize documents, publish the flyer and coordinate the team.',
		'completed': 'Wrap-up stage: record results, collect media and archive documents.',
		'postponed': 'Paused stage: notify participants, reschedule and update the flyer.',
		'cancelled': 'Closed stage: notify participants, cancel bookings and record notes.'
	};
	var SECTIONS = [
		{ id: 'overview', label: 'Basic information', icon: 'info' },
		{ id: 'schedule', label: 'Schedule', icon: 'calendar' },
		{ id: 'location', label: 'Location', icon: 'pin' },
		{ id: 'people', label: 'People & partners', icon: 'users' },
		{ id: 'tasks', label: 'Tasks', icon: 'check' },
		{ id: 'prep', label: 'Flyer & documents', icon: 'file' },
		{ id: 'outcomes', label: 'Outcomes', icon: 'chart' },
		{ id: 'gallery', label: 'Images', icon: 'image' },
		{ id: 'videos', label: 'Videos', icon: 'video' },
		{ id: 'links', label: 'Links', icon: 'link' },
		{ id: 'extra', label: 'Other details', icon: 'list' }
	];
	var CORE_SECTIONS = ['overview', 'schedule', 'location', 'people', 'prep', 'outcomes', 'gallery'];
	var ICONS = {
		info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11.2v5.2M12 8.1h.01"/>',
		calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.4"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
		pin: '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11Z"/><circle cx="12" cy="10" r="2.6"/>',
		users: '<circle cx="9" cy="8" r="3.3"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M15.8 5.2a3.2 3.2 0 0 1 0 5.6M17.4 14.4A5.8 5.8 0 0 1 21 20"/>',
		check: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12.2 2.6 2.6L16 9.4"/>',
		file: '<path d="M7 3.5h7l4 4V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1Z"/><path d="M14 3.5V8h4"/><path d="M9 12h6M9 15.5h5"/>',
		chart: '<path d="M4 19.5V12M10 19.5V6.5M16 19.5v-8M21 19.5V3.5"/><path d="M2.5 19.5h20"/>',
		image: '<rect x="3" y="4.5" width="18" height="15" rx="2.4"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5"/>',
		video: '<rect x="3" y="6" width="12.5" height="12" rx="2.4"/><path d="m15.5 10.5 5.5-3v9l-5.5-3Z"/>',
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
	var videoQueue = [];
	var uploadBatchCount = 0;
	var uploadBatchAdded = 0;
	var docQueue = [];
	var docBatchCount = 0;
	var docBatchAdded = 0;
	var pendingTaskUploadId = '';
	var mobileNavOpen = false;
	var mobileNavReturnFocus = null;
	var mobileNavPreviousOverflow = '';
	var departments = [];
	var departmentsScope = '';
	var sharedDepartmentsApi = false;
	var sharedDepartmentsReady = false;
	var sharedDepartmentsVersion = null;
	var departmentManagerBusy = false;
	var departmentManagerDirty = false;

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
		if (/^data:(image|video|application|text)\//i.test(url)) return url;
		if (/^[a-z][a-z0-9+.-]*:/i.test(url)) return '';
		if (/^[\w.-]+\.[a-z]{2,}([\/:?#]|$)/i.test(url)) return 'https://' + url;
		return '';
	}

	/* ── Data model ──────────────────────────────────────────────── */
	function blankActivity() {
		return {
			name: '', type: '', department: '', status: 'planned', summary: '', description: '', tags: [],
			startDate: '', endDate: '', startTime: '', endTime: '', registrationDeadline: '', recurrence: '', programFlow: '', implementationPlan: '',
			format: 'in-person', venue: '', address: '', city: '', region: '', country: '', onlineUrl: '', accessibility: '',
			organizer: '', lead: '', contactEmail: '', contactPhone: '', audience: '', ageGroup: '', partners: [],
			registeredCount: '', attendedCount: '', volunteerCount: '', staffCount: '',
			flyer: null, documents: [], tasks: [],
			objectives: '', outcomesSummary: '', highlights: '', challenges: '', lessons: '', followUps: '',
			images: [], videos: [], links: [], details: [], notes: '',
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

	function normalizeVideos(list) {
		if (!Array.isArray(list)) return [];
		return list.filter(function (item) { return isObject(item) && trim(item.url); }).map(function (item) {
			return {
				id: item.id || uid('vid'),
				url: String(item.url),
				name: trim(item.name),
				caption: trim(item.caption),
				credit: trim(item.credit),
				addedAt: item.addedAt || nowISO()
			};
		});
	}

	function normalizeStoredFile(item) {
		if (!isObject(item) || !trim(item.url)) return null;
		var name = trim(item.name) || fileNameFromUrl(item.url) || 'File';
		return {
			url: String(item.url),
			name: name,
			kind: trim(item.kind) || fileKind(name, '', item.url),
			addedAt: item.addedAt || nowISO()
		};
	}

	function normalizeFlyer(value) {
		var base = normalizeStoredFile(value);
		if (!base) return null;
		return {
			url: base.url,
			name: base.name,
			kind: base.kind,
			note: trim(value.note),
			addedAt: base.addedAt
		};
	}

	function normalizeDocuments(list) {
		if (!Array.isArray(list)) return [];
		var created = [];
		list.forEach(function (item) {
			var base = normalizeStoredFile(item);
			if (!base) return;
			var category = trim(item.category);
			if (DOC_CATEGORY_VALUES.indexOf(category) === -1) category = 'other';
			created.push({
				id: item.id || uid('doc'),
				url: base.url,
				name: base.name,
				kind: base.kind,
				category: category,
				note: trim(item.note),
				addedAt: base.addedAt
			});
		});
		return created;
	}

	function normalizeDeliverable(value) {
		return normalizeStoredFile(value);
	}

	function normalizeTasks(list) {
		if (!Array.isArray(list)) return [];
		var created = [];
		list.forEach(function (item) {
			if (!isObject(item) || (!trim(item.title) && !item.id)) return;
			var category = trim(item.category);
			if (TASK_CATEGORY_VALUES.indexOf(category) === -1) category = 'general';
			var status = trim(item.status);
			if (TASK_STATUS_VALUES.indexOf(status) === -1) status = 'todo';
			var priority = trim(item.priority);
			if (TASK_PRIORITY_VALUES.indexOf(priority) === -1) priority = 'normal';
			created.push({
				id: item.id || uid('tsk'),
				title: trim(item.title),
				category: category,
				owner: trim(item.owner),
				dueDate: trim(item.dueDate),
				priority: priority,
				status: status,
				notes: String(item.notes || ''),
				deliverable: normalizeDeliverable(item.deliverable),
				requestedAt: item.requestedAt || '',
				completedAt: item.completedAt || '',
				createdAt: item.createdAt || nowISO()
			});
		});
		return created;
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
		output.department = trim(output.department);
		output.summary = trim(output.summary);
		output.description = String(output.description || '');
		output.notes = String(output.notes || '');
		if (!STATUS_META[output.status]) output.status = 'planned';
		if (!FORMAT_LABELS[output.format]) output.format = 'in-person';
		output.tags = normalizeStringList(output.tags);
		output.partners = normalizeStringList(output.partners);
		output.flyer = normalizeFlyer(output.flyer);
		output.documents = normalizeDocuments(output.documents);
		output.tasks = normalizeTasks(output.tasks);
		output.images = normalizeImages(output.images);
		output.videos = normalizeVideos(output.videos);
		output.links = normalizeLinks(output.links);
		output.details = normalizeDetails(output.details);
		['registeredCount', 'attendedCount', 'volunteerCount', 'staffCount'].forEach(function (key) {
			if (output[key] !== '' && output[key] != null) output[key] = String(output[key]);
		});
		return output;
	}

	function hydrate(value) {
		var activity = null;
		if (isObject(value) && isObject(value.activity)) activity = value.activity;
		else if (isObject(value) && (value.name !== undefined || value.startDate !== undefined || value.images !== undefined || value.tasks !== undefined || value.flyer !== undefined)) activity = value;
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

	function readDepartmentsParam() {
		var raw = '';
		try { raw = tool.param('departments', ''); } catch (error) { raw = ''; }
		if (Array.isArray(raw)) {
			var arrayList = normalizeStringList(raw.map(function (item) {
				return typeof item === 'string' ? item : (isObject(item) ? String(item.name || item.label || item.value || '') : String(item));
			}));
			return arrayList.length ? arrayList : DEFAULT_DEPARTMENTS.slice();
		}
		var text = trim(raw);
		if (!text) return DEFAULT_DEPARTMENTS.slice();
		if (text.charAt(0) === '[') {
			try {
				var parsed = JSON.parse(text);
				if (Array.isArray(parsed)) {
					var parsedList = normalizeStringList(parsed.map(function (item) {
						return typeof item === 'string' ? item : (isObject(item) ? String(item.name || item.label || item.value || '') : String(item));
					}));
					if (parsedList.length) return parsedList;
				}
			} catch (error) { return DEFAULT_DEPARTMENTS.slice(); }
		}
		var list = normalizeStringList(text.split(/[\n;,]+/).map(function (item) { return trim(item); }));
		return list.length ? list : DEFAULT_DEPARTMENTS.slice();
	}

	function departmentsScopeParam() {
		var raw = '';
		try { raw = trim(tool.param('departmentsScope', 'application')); } catch (error) { raw = ''; }
		var value = raw.toLowerCase();
		if (value === 'off' || value === 'none' || value === 'local') return '';
		if (value === 'folder') return 'folder';
		return 'application';
	}

	function sharedDepartmentsApiAvailable() {
		try { return typeof tool.requestSharedData === 'function'; } catch (error) { return false; }
	}

	function requestSharedDepartments(action, params, callback) {
		if (!sharedDepartmentsApiAvailable()) { callback('not_available', null); return; }
		try {
			tool.requestSharedData(action, params, function (error, result) {
				if (error) {
					callback(String(error && error.message ? error.message : error), result || null);
					return;
				}
				callback(null, result || {});
			});
		} catch (error) {
			callback((error && error.message) ? error.message : 'shared_data_failed', null);
		}
	}

	function sharedDepartmentNames(raw) {
		var value = raw;
		if (typeof value === 'string') {
			try { value = JSON.parse(value); } catch (error) { value = null; }
		}
		var list = null;
		if (Array.isArray(value)) list = value;
		else if (isObject(value)) list = value.departments || value.items || value.list || value.values || null;
		if (!Array.isArray(list)) return [];
		return normalizeStringList(list.map(function (item) {
			return typeof item === 'string' ? item : (isObject(item) ? String(item.name || item.label || item.value || '') : String(item));
		}));
	}

	function parseSharedDepartmentResult(result) {
		var resultObject = isObject(result) ? result : {};
		var hasData = Object.prototype.hasOwnProperty.call(resultObject, 'data');
		var rawData = hasData ? resultObject.data : null;
		return {
			hasData: hasData,
			names: sharedDepartmentNames(rawData),
			version: resultObject.version !== undefined ? resultObject.version : resultObject._version
		};
	}

	function sharedDepartmentErrorText(error) {
		var code = String(error && error.message ? error.message : (error || ''));
		var lower = code.toLowerCase();
		if (/not_available|not configured|not supported/.test(lower)) return 'CMS shared data is not available on this field.';
		if (/invalid_scope/.test(lower)) return 'The shared department scope is not valid.';
		if (/not_in_scope|outside.*(folder|application)/.test(lower)) return 'This record is not inside a CMS folder or application, so shared data cannot be resolved.';
		if (/forbidden|permission|denied|unauthor/.test(lower)) return 'You do not have permission to change the shared department list.';
		if (/too_large|size|limit/.test(lower)) return 'The department list is larger than the CMS allows.';
		return code || 'Shared department request failed.';
	}

	function renderDepartmentOptions() {
		var select = $('#ar-f-department');
		if (!select) return;
		var current = trim(DB.activity.department);
		var list = normalizeStringList((departments.length ? departments : readDepartmentsParam()).slice());
		var selectedValue = current;
		if (current) {
			var match = list.filter(function (name) { return name.toLowerCase() === current.toLowerCase(); })[0];
			if (!match) { list.push(current); match = current; }
			selectedValue = match;
		}
		select.innerHTML = '<option value="">Select department…</option>' + list.map(function (name) {
			return '<option value="' + esc(name) + '">' + esc(name) + '</option>';
		}).join('');
		select.value = selectedValue;
		if (select.value !== selectedValue) select.value = '';
	}

	function getSharedDepartmentList(callback) {
		if (!departmentsScope || !sharedDepartmentsApi) { callback('not_available', null); return; }
		requestSharedDepartments('get', { scope: departmentsScope, namespace: DEPARTMENTS_NAMESPACE }, function (error, result) {
			if (error) { callback(error, null); return; }
			callback(null, parseSharedDepartmentResult(result));
		});
	}

	function updateDepartmentUi() {
		var manage = $('#ar-department-manage');
		var hint = $('#ar-department-hint');
		var canManage = !readOnly && !!departmentsScope && sharedDepartmentsApi && sharedDepartmentsReady;
		if (manage) manage.hidden = !canManage;
		if (hint) {
			if (canManage) hint.textContent = 'Department that owns or runs this activity. Shared list for this ' + (departmentsScope === 'application' ? 'application' : 'folder') + '.';
			else hint.textContent = 'Department that owns or runs this activity.';
		}
	}

	function initDepartments() {
		departmentsScope = departmentsScopeParam();
		sharedDepartmentsApi = sharedDepartmentsApiAvailable();
		sharedDepartmentsReady = false;
		sharedDepartmentsVersion = null;
		departments = readDepartmentsParam();
		renderDepartmentOptions();
		updateDepartmentUi();
		if (!departmentsScope || !sharedDepartmentsApi) return;
		getSharedDepartmentList(function (error, parsed) {
			if (error || !parsed) return;
			sharedDepartmentsReady = true;
			if (parsed.version !== undefined) sharedDepartmentsVersion = parsed.version;
			if (parsed.names.length) departments = parsed.names;
			renderDepartmentOptions();
			updateDepartmentUi();
		});
	}

	function setDepartmentManagerStatus(message, isError) {
		var status = $('#ar-dept-status');
		if (!status) return;
		status.textContent = message || '';
		status.classList.toggle('is-error', !!isError);
	}

	function fillDepartmentManagerText() {
		var text = $('#ar-dept-text');
		if (!text) return;
		var list = departments.length ? departments : readDepartmentsParam();
		text.value = list.join('\n');
		departmentManagerDirty = false;
	}

	function refreshDepartmentManagerFromShared() {
		if (!departmentsScope || !sharedDepartmentsApi) return;
		getSharedDepartmentList(function (error, parsed) {
			var box = $('#ar-dept-modal');
			if (!box || box.hidden) return;
			var text = $('#ar-dept-text');
			var save = $('#ar-dept-save');
			if (error || !parsed) {
				if (save) save.disabled = true;
				setDepartmentManagerStatus(sharedDepartmentErrorText(error), true);
				return;
			}
			sharedDepartmentsReady = true;
			if (parsed.version !== undefined) sharedDepartmentsVersion = parsed.version;
			if (parsed.names.length) {
				departments = parsed.names;
				if (text && !departmentManagerDirty) text.value = parsed.names.join('\n');
				renderDepartmentOptions();
				updateDepartmentUi();
				setDepartmentManagerStatus('', false);
			} else {
				setDepartmentManagerStatus('No shared department list is saved yet. Saving creates it for this ' + (departmentsScope === 'application' ? 'application' : 'folder') + '.', false);
			}
		});
	}

	function openDepartmentManager() {
		if (readOnly) {
			notify('Read-only mode — the department list cannot be changed.', 'warning');
			return;
		}
		if (!departmentsScope || !sharedDepartmentsApi) {
			notify('Shared department data is not available on this field.', 'warning');
			return;
		}
		var box = $('#ar-dept-modal');
		if (!box) return;
		if (mobileNavOpen) closeMobileNav(false);
		departmentManagerBusy = false;
		var save = $('#ar-dept-save');
		if (save) save.disabled = false;
		setDepartmentManagerStatus('', false);
		var note = $('#ar-dept-scope-note');
		if (note) {
			note.textContent = departmentsScope === 'application'
				? 'Shared with every folder and object in this application.'
				: 'Shared with objects in this folder only.';
		}
		fillDepartmentManagerText();
		box.hidden = false;
		resize();
		var text = $('#ar-dept-text');
		if (text) window.setTimeout(function () { try { text.focus(); } catch (error) { } }, 60);
		refreshDepartmentManagerFromShared();
	}

	function closeDepartmentManager() {
		var box = $('#ar-dept-modal');
		if (box) box.hidden = true;
		departmentManagerBusy = false;
		departmentManagerDirty = false;
		setDepartmentManagerStatus('', false);
		resize();
	}

	function parseDepartmentManagerText() {
		var text = $('#ar-dept-text');
		var raw = text ? text.value : '';
		return normalizeStringList(raw.split(/[\n;,]+/).map(function (item) { return trim(item); }));
	}

	function saveDepartmentManager() {
		if (readOnly || departmentManagerBusy) return;
		if (!departmentsScope || !sharedDepartmentsApi) {
			setDepartmentManagerStatus('Shared department data is not available on this field.', true);
			return;
		}
		var names = parseDepartmentManagerText();
		if (!names.length) {
			setDepartmentManagerStatus('Add at least one department name.', true);
			return;
		}
		departmentManagerBusy = true;
		var save = $('#ar-dept-save');
		if (save) save.disabled = true;
		setDepartmentManagerStatus('Saving shared list…', false);
		var payload = { scope: departmentsScope, namespace: DEPARTMENTS_NAMESPACE, data: { schema: DEPARTMENTS_SCHEMA, departments: names } };
		if (sharedDepartmentsVersion !== undefined && sharedDepartmentsVersion !== null) payload.baseVersion = sharedDepartmentsVersion;
		requestSharedDepartments('update', payload, function (error, result) {
			departmentManagerBusy = false;
			if (save) save.disabled = false;
			if (error) {
				if (/conflict|modified elsewhere|version/i.test(String(error))) {
					getSharedDepartmentList(function (getError, parsed) {
						if (!getError && parsed) {
							sharedDepartmentsVersion = parsed.version !== undefined ? parsed.version : sharedDepartmentsVersion;
							if (parsed.names.length) {
								departments = parsed.names;
								var text = $('#ar-dept-text');
								if (text) text.value = parsed.names.join('\n');
								departmentManagerDirty = false;
								renderDepartmentOptions();
								updateDepartmentUi();
							}
						}
						setDepartmentManagerStatus('The shared list was changed elsewhere. Latest list loaded; review and save again.', true);
					});
					return;
				}
				setDepartmentManagerStatus(sharedDepartmentErrorText(error), true);
				return;
			}
			var parsed = parseSharedDepartmentResult(result);
			if (parsed.version !== undefined) sharedDepartmentsVersion = parsed.version;
			departments = parsed.names.length ? parsed.names : names;
			sharedDepartmentsReady = true;
			renderDepartmentOptions();
			updateDepartmentUi();
			closeDepartmentManager();
			notify('Department list saved for this ' + (departmentsScope === 'application' ? 'application' : 'folder') + '.', 'success');
		});
	}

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
				{ name: 'departments', label: 'Department list (fallback)', type: 'text', default: DEFAULT_DEPARTMENTS.join(', '), severity: 'optional', hint: 'Fallback Department choices when no shared list exists. Accepts comma, semicolon or newline separated names, or a JSON array.' },
				{ name: 'departmentsScope', label: 'Shared department list scope', type: 'text', default: 'application', severity: 'optional', hint: 'application = one department list shared by every folder and object of this application through CMS shared data; folder = shared with objects in this folder only; off = use the fallback Department list/defaults only. Needs no object type and no allowedObjectTypes entry.' },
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
		renderFlyer();
		renderDocuments();
		renderTasks();
		renderStarterTasks();
		renderGallery();
		renderHero();
		renderVideos();
		renderLinks();
		renderDetails();
		renderMetaLine();
		renderDepartmentOptions();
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
		var html = SECTIONS.map(function (section) {
			var done = sectionDone(section.id);
			var hasContent = sectionHasContent(section.id);
			var markClass = done ? ' done' : (hasContent ? ' has-content' : '');
			return '<button type="button" class="ar-nav-item' + (section.id === activeSection ? ' active' : '') + '" data-nav="' + section.id + '" role="tab" aria-selected="' + (section.id === activeSection ? 'true' : 'false') + '">' +
				'<span class="ar-nav-ico">' + iconSvg(section.icon) + '</span>' +
				'<span class="ar-nav-label">' + esc(section.label) + '</span>' +
				'<span class="ar-nav-mark' + markClass + '"></span>' +
				'</button>';
		}).join('');
		var nav = $('#ar-nav');
		if (nav) nav.innerHTML = html;
		var drawerNav = $('#ar-drawer-nav');
		if (drawerNav) drawerNav.innerHTML = html;
	}

	function renderHeader() {
		var activity = DB.activity;
		var name = trim(activity.name) || 'Untitled activity';
		setText('#ar-name-display', name);
		setText('#ar-chip-name', name);
		var meta = [];
		var department = trim(activity.department);
		if (department) meta.push(department);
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
		var statusLabel = (STATUS_META[activity.status] || STATUS_META.planned).label;
		setText('#ar-mobile-drawer-title', name);
		setText('#ar-mobile-drawer-meta', [statusLabel].concat(meta).join(' · '));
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
		var heroDepartment = trim(activity.department);
		if (heroDepartment) meta.push(heroDepartment);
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
			case 'tasks': return activity.tasks.length > 0 && activity.tasks.every(function (task) { return task.status === 'done'; });
			case 'prep': return !!(activity.flyer && activity.flyer.url) && activity.documents.length > 0;
			case 'outcomes': return !!trim(activity.outcomesSummary);
			case 'gallery': return activity.images.length > 0;
			case 'videos': return activity.videos.length > 0;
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
			case 'tasks': return activity.tasks.length > 0;
			case 'prep': return !!(activity.flyer && activity.flyer.url) || activity.documents.length > 0;
			case 'outcomes': return !!(trim(activity.objectives) || trim(activity.outcomesSummary) || trim(activity.highlights));
			case 'gallery': return activity.images.length > 0;
			case 'videos': return activity.videos.length > 0;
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
			if (root) {
				$$('.ar-nav-item[data-nav="' + section.id + '"] .ar-nav-mark', root).forEach(function (mark) {
					mark.classList.toggle('done', done);
					mark.classList.toggle('has-content', !done && sectionHasContent(section.id));
				});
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

	function isDirectVideoUrl(url) {
		var value = String(url || '');
		return /^data:video\//i.test(value) || /\.(mp4|webm|ogg|ogv|mov|m4v)([?#]|$)/i.test(value);
	}

	function videoHostLabel(url) {
		var match = /^https?:\/\/([^\/?#]+)/i.exec(String(url || ''));
		return match ? match[1].replace(/^www\./i, '') : 'Video link';
	}

	function findVideo(id) {
		return DB.activity.videos.filter(function (video) { return video.id === id; })[0] || null;
	}

	function renderVideos() {
		var list = $('#ar-video-list');
		var empty = $('#ar-video-empty');
		if (!list) return;
		var videos = DB.activity.videos || [];
		list.innerHTML = videos.map(function (video) {
			var direct = isDirectVideoUrl(video.url);
			var label = video.caption || video.name || 'Activity video';
			var media = direct
				? '<video class="ar-video-player" controls preload="metadata" src="' + esc(video.url) + '"></video>'
				: '<div class="ar-video-link">' +
					'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="m10 8.5 6 3.5-6 3.5Z"/></svg>' +
					'<span>' + esc(video.name || 'Video link') + '</span>' +
					'<small>' + esc(videoHostLabel(video.url)) + '</small>' +
					'</div>';
			return '<figure class="ar-video-card" data-video-card="' + esc(video.id) + '">' +
				'<div class="ar-video-media" aria-label="' + esc(label) + '">' + media + '</div>' +
				'<div class="ar-video-body">' +
				'<input class="ar-input ar-input-sm" type="text" data-video-id="' + esc(video.id) + '" data-video-field="caption" placeholder="Caption" value="' + esc(video.caption || '') + '">' +
				'<input class="ar-input ar-input-sm" type="text" data-video-id="' + esc(video.id) + '" data-video-field="credit" placeholder="Video credit" value="' + esc(video.credit || '') + '">' +
				'<div class="ar-video-actions">' +
				'<button type="button" class="ar-btn ar-btn-ghost ar-btn-sm" data-video-open="' + esc(video.id) + '">Open</button>' +
				'<button type="button" class="ar-mini ar-danger ar-write" data-video-remove="' + esc(video.id) + '">Remove</button>' +
				'</div>' +
				'</div>' +
				'</figure>';
		}).join('');
		if (empty) empty.hidden = videos.length > 0;
	}

	function addVideo(url, name, silent) {
		var source = normalizeUrl(url);
		if (!source || !/^(https?:\/\/|data:video\/)/i.test(source)) {
			notify('Use an http(s) video link or upload a video file.', 'warning');
			return false;
		}
		DB.activity.videos.push({
			id: uid('vid'),
			url: source,
			name: trim(name),
			caption: '',
			credit: '',
			addedAt: nowISO()
		});
		persistNow();
		renderVideos();
		renderSectionStates();
		renderCompletion();
		if (!silent) notify('Video added', 'success');
		resize();
		return true;
	}

	function removeVideo(id) {
		var video = findVideo(id);
		if (!video) return;
		askConfirm('Remove this video from the activity record?', 'Remove video', function () {
			DB.activity.videos = DB.activity.videos.filter(function (item) { return item.id !== id; });
			persistNow();
			renderVideos();
			renderSectionStates();
			renderCompletion();
			notify('Video removed', 'info');
			resize();
		});
	}

	function openVideo(id) {
		var video = findVideo(id);
		if (!video) return;
		var url = normalizeUrl(video.url);
		if (!url) { notify('This video link has no valid address.', 'warning'); return; }
		if (typeof tool.openUrl === 'function') tool.openUrl(url);
		else window.open(url, '_blank');
	}

	function addVideoFromUrl() {
		if (readOnly) return;
		var input = $('#ar-video-url');
		if (!input) return;
		var raw = trim(input.value);
		if (!raw) { notify('Paste a video link first.', 'warning'); input.focus(); return; }
		var ok = addVideo(raw, '');
		if (ok) input.value = '';
	}

	function processVideoQueue() {
		if (!videoQueue.length) { setSaveState('saved'); return; }
		if (typeof tool.requestUploadBinary !== 'function') {
			videoQueue = [];
			notify('Direct video upload is not available on this field. Paste a video link instead.', 'warning');
			return;
		}
		var file = videoQueue.shift();
		var maxBytes = 4.5 * 1024 * 1024;
		if (file.size && file.size > maxBytes) {
			notify((file.name || 'This video') + ' is too large for direct upload (max 5 MB). Use the CMS upload or a video link.', 'warning');
			processVideoQueue();
			return;
		}
		setSaveState('saving');
		var reader = new FileReader();
		reader.onload = function () {
			var dataUrl = String(reader.result || '');
			if (!dataUrl) {
				notify('Could not read ' + (file.name || 'the video') + '.', 'error');
				processVideoQueue();
				return;
			}
			tool.requestUploadBinary({ dataUrl: dataUrl, name: file.name || ('activity-' + Date.now() + '.mp4'), contentType: file.type || 'video/mp4' }, function (error, result) {
				if (error) notify('Video upload failed: ' + error, 'error');
				else if (result && result.url) addVideo(result.url, result.name || file.name || '', videoQueue.length > 0);
				processVideoQueue();
			});
		};
		reader.onerror = function () {
			notify('Could not read ' + (file.name || 'the video') + '.', 'error');
			processVideoQueue();
		};
		reader.readAsDataURL(file);
	}

	function queueLocalVideos(fileList) {
		var files = Array.prototype.slice.call(fileList || []).filter(function (file) { return /^video\//.test(file.type || ''); });
		if (!files.length) { notify('Choose a video file.', 'warning'); return; }
		videoQueue = videoQueue.concat(files);
		processVideoQueue();
	}

	function pickLocalVideos() {
		if (readOnly) return;
		if (typeof tool.requestUpload === 'function') {
			tool.requestUpload('video/*', function (error, file) {
				if (error) { notify('Video upload failed: ' + error, 'error'); return; }
				if (file && file.url) addVideo(file.url, file.name || '');
			});
			return;
		}
		if (typeof tool.requestUploadBinary === 'function') {
			var input = $('#ar-video-file');
			if (input) input.click();
			return;
		}
		notify('Video upload is not enabled on this field. Paste a video link instead.', 'warning');
		var urlInput = $('#ar-video-url');
		if (urlInput) urlInput.focus();
	}

	function takeVideo() {
		if (readOnly) return;
		if (typeof tool.requestUploadBinary !== 'function') {
			notify('Direct video upload is not available on this field. Use a video link instead.', 'warning');
			return;
		}
		var input = $('#ar-video-camera');
		if (input) input.click();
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

	/* ── Stored files, flyer, documents and tasks ────────────────── */
	function fileKind(name, mime, url) {
		var type = String(mime || '').toLowerCase();
		var source = String(name || '') + ' ' + String(url || '');
		if (type.indexOf('image/') === 0 || /^data:image\//i.test(String(url || '')) || /\.(jpe?g|png|gif|webp|svg|avif|bmp)([?#\s]|$)/i.test(source)) return 'image';
		if (type === 'application/pdf' || /^data:application\/pdf/i.test(String(url || '')) || /\.pdf([?#\s]|$)/i.test(source)) return 'pdf';
		if (type.indexOf('word') !== -1 || /\.(docx?|rtf|odt)([?#\s]|$)/i.test(source)) return 'word';
		if (type.indexOf('excel') !== -1 || type.indexOf('spreadsheet') !== -1 || /\.(xlsx?|csv|ods)([?#\s]|$)/i.test(source)) return 'sheet';
		if (type.indexOf('powerpoint') !== -1 || type.indexOf('presentation') !== -1 || /\.(pptx?|odp)([?#\s]|$)/i.test(source)) return 'slides';
		return 'file';
	}

	function fileKindLabel(kind) {
		if (kind === 'image') return 'Image';
		if (kind === 'pdf') return 'PDF';
		if (kind === 'word') return 'Word document';
		if (kind === 'sheet') return 'Spreadsheet';
		if (kind === 'slides') return 'Presentation';
		return 'File';
	}

	function fileExtLabel(name, url) {
		var source = String(name || '') || fileNameFromUrl(url);
		var match = /\.([a-z0-9]+)(?:[?#]|$)/i.exec(source);
		if (match) return match[1].toUpperCase().slice(0, 6);
		var kind = fileKind(name, '', url);
		if (kind === 'image') return 'IMG';
		if (kind === 'pdf') return 'PDF';
		if (kind === 'word') return 'DOC';
		if (kind === 'sheet') return 'XLS';
		if (kind === 'slides') return 'PPT';
		return 'FILE';
	}

	function normalizeFileUrl(value) {
		var url = normalizeUrl(value);
		if (!url) return '';
		if (/^https?:\/\//i.test(url) || /^data:(image|video|application|text)\//i.test(url)) return url;
		return '';
	}

	function openRawLightbox(url, caption) {
		var box = $('#ar-lightbox');
		var img = $('#ar-lightbox-img');
		if (!box || !img) {
			if (typeof tool.openUrl === 'function') tool.openUrl(url);
			else window.open(url, '_blank');
			return;
		}
		img.src = url;
		img.alt = caption || 'File preview';
		setText('#ar-lightbox-caption', caption || '');
		box.hidden = false;
		resize();
	}

	function openStoredFile(url, name) {
		var safe = normalizeFileUrl(url);
		if (!safe) {
			notify('This file has no valid address.', 'warning');
			return;
		}
		if (fileKind(name || '', '', safe) === 'image') {
			openRawLightbox(safe, name || 'File preview');
			return;
		}
		if (typeof tool.openUrl === 'function') tool.openUrl(safe);
		else window.open(safe, '_blank');
	}

	function optionsHtml(list, selected) {
		return list.map(function (item) {
			return '<option value="' + esc(item.value) + '"' + (item.value === selected ? ' selected' : '') + '>' + esc(item.label) + '</option>';
		}).join('');
	}

	function labelFromList(list, value) {
		var match = list.filter(function (item) { return item.value === value; })[0];
		return match ? match.label : '';
	}

	function taskCategoryLabel(value) { return labelFromList(TASK_CATEGORIES, value) || 'General'; }

	function inferDocCategory(name) {
		var value = String(name || '').toLowerCase();
		if (/run.?sheet|program|agenda|schedule/.test(value)) return 'run-sheet';
		if (/permit|approv|licen[cs]e|insurance/.test(value)) return 'permit';
		if (/volunteer|brief/.test(value)) return 'volunteer';
		if (/checklist|check-list/.test(value)) return 'checklist';
		if (/participant|attendee|roster|registration/.test(value)) return 'participant';
		if (/venue|supplier|vendor|contract/.test(value)) return 'supplier';
		return 'other';
	}

	function uploadLocalFile(file, callback) {
		if (!file) { callback('No file selected.'); return; }
		if (file.size && file.size > 4.5 * 1024 * 1024) {
			callback((file.name || 'This file') + ' is too large for direct upload (max 5 MB). Use the CMS upload or a link instead.');
			return;
		}
		if (typeof tool.requestUploadBinary !== 'function') {
			callback('Direct file upload is not available on this field.');
			return;
		}
		var reader = new FileReader();
		reader.onload = function () {
			var dataUrl = String(reader.result || '');
			if (!dataUrl) {
				callback('Could not read ' + (file.name || 'the file') + '.');
				return;
			}
			tool.requestUploadBinary({
				dataUrl: dataUrl,
				name: file.name || ('file-' + Date.now()),
				contentType: file.type || 'application/octet-stream'
			}, function (error, result) {
				if (error) { callback(error); return; }
				if (!result || !result.url) { callback('Upload failed.'); return; }
				callback(null, { url: result.url, name: result.name || file.name || 'File', type: result.type || file.type || '' });
			});
		};
		reader.onerror = function () { callback('Could not read ' + (file.name || 'the file') + '.'); };
		reader.readAsDataURL(file);
	}

	function shiftISODate(value, days) {
		var date = parseISODate(value);
		if (!date) return '';
		date.setDate(date.getDate() + days);
		return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
	}

	function flyerDueDate() {
		var deadline = trim(DB.activity.registrationDeadline);
		if (deadline) return deadline;
		return DB.activity.startDate ? shiftISODate(DB.activity.startDate, -14) : '';
	}

	/* Flyer ─────────────────────────────────────────────────────── */
	function renderFlyer() {
		var flyer = DB.activity.flyer;
		var preview = $('#ar-flyer-preview');
		var openButton = $('#ar-flyer-open');
		var removeButton = $('#ar-flyer-remove');
		var noteField = $('#ar-flyer-note-field');
		var noteInput = $('#ar-flyer-note');
		if (preview) {
			if (flyer) {
				if (flyer.kind === 'image') {
					preview.innerHTML = '<button type="button" class="ar-flyer-thumb" data-flyer-open title="Open flyer"><img src="' + esc(flyer.url) + '" alt="' + esc(flyer.name || 'Event flyer') + '"></button>';
					var flyerImg = preview.querySelector('img');
					if (flyerImg) {
						flyerImg.addEventListener('error', function () {
							preview.innerHTML = '<div class="ar-file-card ar-file-card-lg"><span class="ar-file-badge">' + esc(fileExtLabel(flyer.name, flyer.url)) + '</span><span class="ar-file-name">' + esc(flyer.name || 'Event flyer') + '</span></div>';
						});
					}
				} else {
					preview.innerHTML = '<div class="ar-file-card ar-file-card-lg"><span class="ar-file-badge">' + esc(fileExtLabel(flyer.name, flyer.url)) + '</span><span class="ar-file-name">' + esc(flyer.name || 'Event flyer') + '</span></div>';
				}
			} else {
				preview.innerHTML = '<div class="ar-flyer-placeholder">' +
					'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="2.4"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 5-4.5 4 3.5 3-2.5 4 3.5"/></svg>' +
					'<strong>No flyer yet</strong><span>Image or PDF</span></div>';
			}
		}
		setText('#ar-flyer-name', flyer ? (flyer.name || 'Event flyer') : 'No flyer uploaded yet');
		var metaText = flyer
			? [fileKindLabel(flyer.kind), flyer.addedAt ? 'Uploaded ' + formatShortDate(flyer.addedAt) : '', DB.activity.startDate ? 'Event ' + formatShortDate(DB.activity.startDate) : ''].filter(Boolean).join(' · ')
			: 'Add an image or PDF flyer so the team can review and share it before the event.';
		setText('#ar-flyer-meta', metaText);
		if (openButton) openButton.hidden = !flyer;
		if (removeButton) removeButton.hidden = !flyer;
		if (noteField) noteField.hidden = !flyer;
		if (noteInput) noteInput.value = flyer ? (flyer.note || '') : '';
	}

	function saveFlyerResult(result, fallbackType) {
		var url = normalizeFileUrl(result && result.url);
		if (!url) {
			notify('The uploaded flyer link is not valid.', 'error');
			return false;
		}
		var name = trim(result && result.name) || fileNameFromUrl(url) || 'Event flyer';
		var existing = DB.activity.flyer;
		DB.activity.flyer = {
			url: url,
			name: name,
			kind: fileKind(name, (result && result.type) || fallbackType || '', url),
			note: existing ? (existing.note || '') : '',
			addedAt: nowISO()
		};
		persistNow();
		renderFlyer();
		renderSectionStates();
		renderCompletion();
		notify('Event flyer uploaded', 'success');
		resize();
		return true;
	}

	function queueLocalFlyer(fileList) {
		if (readOnly) return;
		var file = fileList && fileList[0];
		if (!file) return;
		var looksValid = /^image\//.test(file.type || '') || file.type === 'application/pdf' || /\.(pdf|jpe?g|png|gif|webp|svg)$/i.test(file.name || '');
		if (!looksValid) {
			notify('Choose an image or PDF flyer.', 'warning');
			return;
		}
		setSaveState('saving');
		uploadLocalFile(file, function (error, result) {
			if (error) {
				setSaveState('saved');
				notify('Flyer upload failed: ' + error, 'error');
				return;
			}
			saveFlyerResult(result, file.type || '');
		});
	}

	function pickFlyer() {
		if (readOnly) return;
		if (typeof tool.requestUploadBinary === 'function') {
			var input = $('#ar-flyer-file');
			if (input) input.click();
			return;
		}
		if (typeof tool.requestUpload === 'function') {
			tool.requestUpload('image/*,application/pdf', function (error, file) {
				if (error) { notify('Flyer upload failed: ' + error, 'error'); return; }
				if (file && file.url) saveFlyerResult({ url: file.url, name: file.name || '', type: file.type || '' }, file.type || '');
			});
			return;
		}
		notify('Flyer upload is not enabled on this field.', 'warning');
	}

	function removeFlyer() {
		if (readOnly) return;
		if (!DB.activity.flyer) return;
		askConfirm('Remove the event flyer from this record?', 'Remove flyer', function () {
			DB.activity.flyer = null;
			persistNow();
			renderFlyer();
			renderSectionStates();
			renderCompletion();
			notify('Flyer removed', 'info');
			resize();
		});
	}

	function openFlyer() {
		var flyer = DB.activity.flyer;
		if (!flyer || !flyer.url) {
			notify('Upload a flyer first.', 'warning');
			return;
		}
		openStoredFile(flyer.url, flyer.name || 'Event flyer');
	}

	/* Preparation documents ─────────────────────────────────────── */
	function findDocument(id) { return DB.activity.documents.filter(function (doc) { return doc.id === id; })[0] || null; }

	function renderDocuments() {
		var list = $('#ar-doc-list');
		var empty = $('#ar-doc-empty');
		if (!list) return;
		var docs = DB.activity.documents || [];
		list.innerHTML = docs.map(function (doc) {
			var icon = doc.kind === 'image'
				? '<img src="' + esc(doc.url) + '" alt="">'
				: '<span class="ar-file-badge">' + esc(fileExtLabel(doc.name, doc.url)) + '</span>';
			return '<div class="ar-doc-row" data-doc-row="' + esc(doc.id) + '">' +
				'<div class="ar-doc-icon" aria-hidden="true">' + icon + '</div>' +
				'<div class="ar-doc-main">' +
					'<div class="ar-doc-title-row"><strong class="ar-doc-name">' + esc(doc.name || 'Document') + '</strong><span class="ar-doc-kind">' + esc(fileKindLabel(doc.kind)) + '</span></div>' +
					'<div class="ar-doc-fields">' +
						'<select class="ar-input ar-input-sm ar-select" data-doc-id="' + esc(doc.id) + '" data-doc-field="category" aria-label="Document category">' + optionsHtml(DOC_CATEGORIES, doc.category) + '</select>' +
						'<input class="ar-input ar-input-sm" type="text" data-doc-id="' + esc(doc.id) + '" data-doc-field="note" placeholder="Note (optional)" value="' + esc(doc.note || '') + '">' +
					'</div>' +
				'</div>' +
				'<div class="ar-doc-actions">' +
					'<button type="button" class="ar-btn ar-btn-ghost ar-btn-sm" data-doc-open="' + esc(doc.id) + '">Open</button>' +
					'<button type="button" class="ar-mini ar-danger ar-write" data-doc-remove="' + esc(doc.id) + '">Remove</button>' +
				'</div>' +
			'</div>';
		}).join('');
		if (empty) empty.hidden = docs.length > 0;
	}

	function addDocumentResult(result, silent) {
		var url = normalizeFileUrl(result && result.url);
		if (!url) {
			if (!silent) notify('The uploaded document link is not valid.', 'error');
			return false;
		}
		var name = trim(result && result.name) || fileNameFromUrl(url) || 'Document';
		DB.activity.documents.push({
			id: uid('doc'),
			url: url,
			name: name,
			kind: fileKind(name, (result && result.type) || '', url),
			category: inferDocCategory(name),
			note: '',
			addedAt: nowISO()
		});
		persistNow();
		renderDocuments();
		renderSectionStates();
		renderCompletion();
		if (!silent) notify('Document added', 'success');
		resize();
		return true;
	}

	function processDocQueue() {
		if (!docQueue.length) {
			setSaveState('saved');
			if (docBatchCount > 1 && docBatchAdded > 0) notify(docBatchAdded + ' documents added', 'success');
			docBatchCount = 0;
			docBatchAdded = 0;
			return;
		}
		if (typeof tool.requestUploadBinary !== 'function') {
			docQueue = [];
			docBatchCount = 0;
			docBatchAdded = 0;
			notify('Direct document upload is not available on this field.', 'warning');
			return;
		}
		var file = docQueue.shift();
		var silent = docBatchCount > 1;
		setSaveState('saving');
		uploadLocalFile(file, function (error, result) {
			if (error) notify((file.name || 'Document') + ': ' + error, 'error');
			else if (addDocumentResult(result, silent)) docBatchAdded += 1;
			processDocQueue();
		});
	}

	function queueLocalDocuments(fileList) {
		var files = Array.prototype.slice.call(fileList || []);
		if (!files.length) {
			notify('Choose one or more documents.', 'warning');
			return;
		}
		if (!docQueue.length) {
			docBatchCount = files.length;
			docBatchAdded = 0;
		} else {
			docBatchCount += files.length;
		}
		docQueue = docQueue.concat(files);
		processDocQueue();
	}

	function pickDocuments() {
		if (readOnly) return;
		if (typeof tool.requestUploadBinary === 'function') {
			var input = $('#ar-doc-file');
			if (input) input.click();
			return;
		}
		if (typeof tool.requestUpload === 'function') {
			tool.requestUpload('.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,image/*', function (error, file) {
				if (error) { notify('Document upload failed: ' + error, 'error'); return; }
				if (file && file.url) addDocumentResult({ url: file.url, name: file.name || '', type: file.type || '' }, false);
			});
			return;
		}
		notify('Document upload is not enabled on this field. Add a link in the Links section instead.', 'warning');
	}

	function removeDocument(id) {
		if (readOnly) return;
		var doc = findDocument(id);
		if (!doc) return;
		askConfirm('Remove "' + (doc.name || 'this document') + '" from the record?', 'Remove document', function () {
			DB.activity.documents = DB.activity.documents.filter(function (item) { return item.id !== id; });
			persistNow();
			renderDocuments();
			renderSectionStates();
			renderCompletion();
			notify('Document removed', 'info');
			resize();
		});
	}

	function openDocument(id) {
		var doc = findDocument(id);
		if (!doc) return;
		openStoredFile(doc.url, doc.name || 'Document');
	}

	/* Tasks ─────────────────────────────────────────────────────── */
	function findTask(id) { return DB.activity.tasks.filter(function (task) { return task.id === id; })[0] || null; }

	function renderTaskSummary() {
		var container = $('#ar-task-stats');
		if (!container) return;
		var tasks = DB.activity.tasks || [];
		var done = tasks.filter(function (task) { return task.status === 'done'; }).length;
		var open = tasks.length - done;
		var today = new Date();
		today.setHours(0, 0, 0, 0);
		var overdue = tasks.filter(function (task) {
			if (task.status === 'done' || !task.dueDate) return false;
			var due = parseISODate(task.dueDate);
			return due && due.getTime() < today.getTime();
		}).length;
		var chips = [];
		if (!tasks.length) {
			chips.push('<span class="ar-task-stat">No tasks yet</span>');
		} else {
			chips.push('<span class="ar-task-stat"><strong>' + open + '</strong> open</span>');
			chips.push('<span class="ar-task-stat"><strong>' + done + '</strong> done</span>');
			if (overdue) chips.push('<span class="ar-task-stat is-overdue"><strong>' + overdue + '</strong> overdue</span>');
		}
		container.innerHTML = chips.join('');
	}

	function renderTaskCard(task) {
		var deliverable = task.deliverable;
		var flyerIsThis = !!(deliverable && DB.activity.flyer && DB.activity.flyer.url === deliverable.url);
		var fileMarkup;
		if (deliverable) {
			var thumb = deliverable.kind === 'image'
				? '<img class="ar-task-file-thumb" src="' + esc(deliverable.url) + '" alt="">'
				: '<span class="ar-file-badge">' + esc(fileExtLabel(deliverable.name, deliverable.url)) + '</span>';
			fileMarkup = '<div class="ar-task-file">' +
				'<div class="ar-task-file-info">' + thumb +
					'<div><strong>' + esc(deliverable.name || 'Attached file') + '</strong><span class="ar-hint">' + esc(fileKindLabel(deliverable.kind)) + (flyerIsThis ? ' · Used as event flyer' : '') + '</span></div>' +
				'</div>' +
				'<div class="ar-task-file-actions">' +
					'<button type="button" class="ar-btn ar-btn-ghost ar-btn-sm" data-task-file-open="' + esc(task.id) + '">Open</button>' +
					(flyerIsThis ? '' : '<button type="button" class="ar-btn ar-btn-ghost ar-btn-sm ar-write" data-task-use-flyer="' + esc(task.id) + '">Use as flyer</button>') +
					'<button type="button" class="ar-btn ar-btn-ghost ar-btn-sm ar-write" data-task-upload="' + esc(task.id) + '">Replace file</button>' +
					'<button type="button" class="ar-mini ar-danger ar-write" data-task-file-remove="' + esc(task.id) + '">Remove file</button>' +
				'</div>' +
			'</div>';
		} else {
			fileMarkup = '<div class="ar-task-file ar-task-file-empty">' +
				'<span class="ar-hint">No file attached yet.</span>' +
				'<button type="button" class="ar-btn ar-btn-ghost ar-btn-sm ar-write" data-task-upload="' + esc(task.id) + '">' + (task.category === 'flyer' ? 'Upload flyer file' : 'Attach file') + '</button>' +
			'</div>';
		}
		return '<article class="ar-task-card' + (task.status === 'done' ? ' is-done' : '') + '" data-task-card="' + esc(task.id) + '" data-status="' + esc(task.status) + '">' +
			'<div class="ar-task-top">' +
				'<select class="ar-input ar-input-sm ar-select ar-task-status" data-task-id="' + esc(task.id) + '" data-task-field="status" aria-label="Task status">' + optionsHtml(TASK_STATUSES, task.status) + '</select>' +
				'<input class="ar-input ar-task-title" type="text" data-task-id="' + esc(task.id) + '" data-task-field="title" value="' + esc(task.title || '') + '" placeholder="Task title">' +
				'<button type="button" class="ar-mini ar-danger ar-write" data-task-remove="' + esc(task.id) + '">Remove</button>' +
			'</div>' +
			'<div class="ar-task-meta">' +
				'<label class="ar-field"><span class="ar-label">Category</span><select class="ar-input ar-input-sm ar-select" data-task-id="' + esc(task.id) + '" data-task-field="category">' + optionsHtml(TASK_CATEGORIES, task.category) + '</select></label>' +
				'<label class="ar-field"><span class="ar-label">Owner / assignee</span><input class="ar-input ar-input-sm" type="text" data-task-id="' + esc(task.id) + '" data-task-field="owner" value="' + esc(task.owner || '') + '" placeholder="e.g. Designer name"></label>' +
				'<label class="ar-field"><span class="ar-label">Due date</span><input class="ar-input ar-input-sm" type="date" data-task-id="' + esc(task.id) + '" data-task-field="dueDate" value="' + esc(task.dueDate || '') + '"></label>' +
				'<label class="ar-field"><span class="ar-label">Priority</span><select class="ar-input ar-input-sm ar-select" data-task-id="' + esc(task.id) + '" data-task-field="priority">' + optionsHtml(TASK_PRIORITIES, task.priority) + '</select></label>' +
			'</div>' +
			'<label class="ar-field ar-field-block"><span class="ar-label">Brief / notes</span><textarea class="ar-input ar-textarea" rows="2" data-task-id="' + esc(task.id) + '" data-task-field="notes" placeholder="Requirements, handoff notes or links">' + esc(task.notes || '') + '</textarea></label>' +
			fileMarkup +
			(task.requestedAt && task.category === 'flyer' ? '<div class="ar-task-foot"><span class="ar-hint">Flyer design requested ' + esc(formatShortDate(task.requestedAt)) + '</span></div>' : '') +
		'</article>';
	}

	function renderTasks() {
		var list = $('#ar-task-list');
		var empty = $('#ar-task-empty');
		if (!list) return;
		var tasks = DB.activity.tasks || [];
		list.innerHTML = tasks.map(renderTaskCard).join('');
		if (empty) empty.hidden = tasks.length > 0;
		renderTaskSummary();
	}

	function renderStarterTasks() {
		var status = DB.activity.status;
		var meta = STATUS_META[status] || STATUS_META.planned;
		var starter = STARTER_TASKS[status] || [];
		setText('#ar-task-starter-title', 'Starter tasks for ' + meta.label);
		setText('#ar-task-stage-chip', meta.label);
		setText('#ar-task-starter-hint', STARTER_HINTS[status] || '');
		var existing = {};
		(DB.activity.tasks || []).forEach(function (task) { existing[trim(task.title).toLowerCase()] = true; });
		var missing = starter.filter(function (item) { return !existing[item.title.toLowerCase()]; });
		var list = $('#ar-task-starter-list');
		if (list) {
			list.innerHTML = starter.map(function (item) {
				var added = !!existing[item.title.toLowerCase()];
				return '<div class="ar-starter-item' + (added ? ' is-added' : '') + '">' +
					'<span class="ar-starter-tick" aria-hidden="true">' + (added ? '✓' : '') + '</span>' +
					'<span class="ar-starter-title">' + esc(item.title) + '</span>' +
					'<span class="ar-starter-cat">' + esc(taskCategoryLabel(item.category)) + '</span>' +
				'</div>';
			}).join('');
		}
		var button = $('#ar-task-starter-btn');
		if (button) {
			button.disabled = missing.length === 0;
			button.textContent = missing.length ? ('Add ' + missing.length + ' starter task' + (missing.length === 1 ? '' : 's')) : 'Starter tasks added';
		}
		var count = $('#ar-task-starter-count');
		if (count) {
			count.textContent = !starter.length
				? 'No starter tasks are defined for this status.'
				: (missing.length ? missing.length + ' of ' + starter.length + ' suggested tasks are not on the list yet.' : 'All suggested tasks for this stage are on the list.');
		}
	}

	function addStarterTasks() {
		if (readOnly) return;
		var starter = STARTER_TASKS[DB.activity.status] || [];
		var existing = {};
		(DB.activity.tasks || []).forEach(function (task) { existing[trim(task.title).toLowerCase()] = true; });
		var added = 0;
		starter.forEach(function (item) {
			var key = item.title.toLowerCase();
			if (existing[key]) return;
			existing[key] = true;
			DB.activity.tasks.push({
				id: uid('tsk'),
				title: item.title,
				category: item.category || 'general',
				owner: '',
				dueDate: '',
				priority: item.priority || 'normal',
				status: 'todo',
				notes: item.notes || '',
				deliverable: null,
				requestedAt: '',
				completedAt: '',
				createdAt: nowISO()
			});
			added += 1;
		});
		if (!added) { notify('Starter tasks are already on the list.', 'info'); return; }
		persistNow();
		renderTasks();
		renderStarterTasks();
		renderSectionStates();
		renderCompletion();
		notify(added + ' starter task' + (added === 1 ? '' : 's') + ' added', 'success');
		resize();
	}

	function requestFlyerTask() {
		if (readOnly) return;
		var existing = (DB.activity.tasks || []).filter(function (task) {
			return task.category === 'flyer' && task.status !== 'done' && trim(task.title).toLowerCase() === 'event flyer design';
		})[0];
		if (existing) {
			switchSection('tasks');
			notify('A flyer design task is already open.', 'info');
			var existingCard = root ? root.querySelector('[data-task-card="' + existing.id + '"]') : null;
			if (existingCard && existingCard.scrollIntoView) {
				try { existingCard.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (error) { }
			}
			return;
		}
		var task = {
			id: uid('tsk'),
			title: 'Event flyer design',
			category: 'flyer',
			owner: '',
			dueDate: flyerDueDate(),
			priority: 'high',
			status: 'waiting',
			notes: 'Design the event flyer with the event title, date, time, venue, audience and registration details. Upload the finished file here so it can be used as the event flyer.',
			deliverable: null,
			requestedAt: nowISO(),
			completedAt: '',
			createdAt: nowISO()
		};
		DB.activity.tasks.push(task);
		persistNow();
		renderTasks();
		renderStarterTasks();
		renderSectionStates();
		renderCompletion();
		switchSection('tasks');
		notify('Flyer design requested — assign it to a designer and attach the finished file.', 'success');
		resize();
		window.setTimeout(function () {
			var card = root ? root.querySelector('[data-task-card="' + task.id + '"]') : null;
			if (!card) return;
			if (card.scrollIntoView) { try { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (error) { } }
			var ownerInput = card.querySelector('[data-task-field="owner"]');
			if (ownerInput) { try { ownerInput.focus(); } catch (error) { } }
		}, 60);
	}

	function addTaskFromForm() {
		if (readOnly) return;
		var titleInput = $('#ar-new-task-title');
		var categoryInput = $('#ar-new-task-category');
		var ownerInput = $('#ar-new-task-owner');
		var dueInput = $('#ar-new-task-due');
		var title = trim(titleInput ? titleInput.value : '');
		if (!title) {
			notify('Add a task title first.', 'warning');
			if (titleInput) titleInput.focus();
			return;
		}
		var category = categoryInput ? categoryInput.value : 'general';
		if (TASK_CATEGORY_VALUES.indexOf(category) === -1) category = 'general';
		DB.activity.tasks.push({
			id: uid('tsk'),
			title: title,
			category: category,
			owner: trim(ownerInput ? ownerInput.value : ''),
			dueDate: dueInput ? dueInput.value : '',
			priority: 'normal',
			status: 'todo',
			notes: '',
			deliverable: null,
			requestedAt: '',
			completedAt: '',
			createdAt: nowISO()
		});
		if (titleInput) titleInput.value = '';
		if (ownerInput) ownerInput.value = '';
		if (dueInput) dueInput.value = '';
		persistNow();
		renderTasks();
		renderStarterTasks();
		renderSectionStates();
		renderCompletion();
		notify('Task added', 'success');
		resize();
	}

	function removeTask(id) {
		if (readOnly) return;
		var task = findTask(id);
		if (!task) return;
		askConfirm('Remove the task "' + (task.title || 'Task') + '"? The event flyer and preparation documents stay in their section.', 'Remove task', function () {
			DB.activity.tasks = DB.activity.tasks.filter(function (item) { return item.id !== id; });
			persistNow();
			renderTasks();
			renderStarterTasks();
			renderSectionStates();
			renderCompletion();
			notify('Task removed', 'info');
			resize();
		});
	}

	function chooseTaskFile(taskId) {
		if (readOnly) return;
		if (!findTask(taskId)) return;
		if (typeof tool.requestUploadBinary === 'function') {
			pendingTaskUploadId = taskId;
			var input = $('#ar-task-file');
			if (input) { input.click(); return; }
			pendingTaskUploadId = '';
		}
		if (typeof tool.requestUpload === 'function') {
			tool.requestUpload('image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv', function (error, file) {
				if (error) { notify('File upload failed: ' + error, 'error'); return; }
				if (file && file.url) applyTaskFileResult(taskId, { url: file.url, name: file.name || '', type: file.type || '' }, file.type || '');
			});
			return;
		}
		notify('File upload is not enabled on this field.', 'warning');
	}

	function queueTaskFile(fileList) {
		var file = fileList && fileList[0];
		var taskId = pendingTaskUploadId;
		pendingTaskUploadId = '';
		if (!file || !taskId) return;
		if (!findTask(taskId)) return;
		setSaveState('saving');
		uploadLocalFile(file, function (error, result) {
			if (error) {
				setSaveState('saved');
				notify('File upload failed: ' + error, 'error');
				return;
			}
			applyTaskFileResult(taskId, result, file.type || '');
		});
	}

	function applyTaskFileResult(taskId, result, fallbackType) {
		var task = findTask(taskId);
		if (!task) return;
		var url = normalizeFileUrl(result && result.url);
		if (!url) {
			notify('The uploaded file link is not valid.', 'error');
			return;
		}
		var name = trim(result && result.name) || fileNameFromUrl(url) || 'File';
		var kind = fileKind(name, (result && result.type) || fallbackType || '', url);
		task.deliverable = { url: url, name: name, kind: kind, addedAt: nowISO() };
		if (task.status === 'todo' || task.status === 'waiting') task.status = 'review';
		var linkedAsFlyer = false;
		if (task.category === 'flyer' && !(DB.activity.flyer && DB.activity.flyer.url)) {
			DB.activity.flyer = { url: url, name: name, kind: kind, note: '', addedAt: nowISO() };
			linkedAsFlyer = true;
		}
		persistNow();
		renderTasks();
		renderStarterTasks();
		renderFlyer();
		renderSectionStates();
		renderCompletion();
		notify(linkedAsFlyer ? 'Design file uploaded and set as the event flyer.' : 'File attached to task.', 'success');
		resize();
	}

	function openTaskFile(taskId) {
		var task = findTask(taskId);
		if (!task || !task.deliverable) return;
		openStoredFile(task.deliverable.url, task.deliverable.name || 'Task file');
	}

	function useTaskFileAsFlyer(taskId) {
		if (readOnly) return;
		var task = findTask(taskId);
		if (!task || !task.deliverable) return;
		DB.activity.flyer = {
			url: task.deliverable.url,
			name: task.deliverable.name,
			kind: task.deliverable.kind,
			note: DB.activity.flyer ? (DB.activity.flyer.note || '') : '',
			addedAt: nowISO()
		};
		persistNow();
		renderFlyer();
		renderTasks();
		renderSectionStates();
		renderCompletion();
		notify('Event flyer updated from task file', 'success');
		resize();
	}

	function removeTaskFile(taskId) {
		if (readOnly) return;
		var task = findTask(taskId);
		if (!task || !task.deliverable) return;
		askConfirm('Remove the file attached to this task? The event flyer stays in the Preparation section.', 'Remove file', function () {
			task.deliverable = null;
			persistNow();
			renderTasks();
			renderStarterTasks();
			renderSectionStates();
			renderCompletion();
			notify('Task file removed', 'info');
			resize();
		});
	}

	/* ── Lookups ─────────────────────────────────────────────────── */
	function findImage(id) { return DB.activity.images.filter(function (image) { return image.id === id; })[0] || null; }
	function findLink(id) { return DB.activity.links.filter(function (link) { return link.id === id; })[0] || null; }
	function findDetail(id) { return DB.activity.details.filter(function (detail) { return detail.id === id; })[0] || null; }

	/* ── Mutations ───────────────────────────────────────────────── */
	function updateField(field, value) {
		if (readOnly) return;
		DB.activity[field] = value;
		if (field === 'name' || field === 'department') renderHeader();
		if (field === 'status') { renderStatus(); renderStarterTasks(); }
		if (field === 'format') applyFormatVisibility();
		if (field === 'startDate' || field === 'endDate' || field === 'venue' || field === 'city' || field === 'format') renderHero();
		if (field === 'startDate' || field === 'endDate') renderFlyer();
		if (field === 'startDate' || field === 'endDate' || field === 'startTime' || field === 'endTime' ||
			field === 'registeredCount' || field === 'attendedCount' || field === 'volunteerCount' || field === 'recurrence') {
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

	function addImage(url, name, silent) {
		var source = normalizeUrl(url);
		if (!source || !/^(https?:\/\/|data:image\/)/i.test(source)) {
			notify('Use an http(s) image URL or upload an image file.', 'warning');
			return false;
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
		if (!silent) notify('Image added', 'success');
		resize();
		return true;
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
		if (!uploadQueue.length) {
			setSaveState('saved');
			if (uploadBatchCount > 1 && uploadBatchAdded > 0) notify(uploadBatchAdded + ' images added', 'success');
			uploadBatchCount = 0;
			uploadBatchAdded = 0;
			return;
		}
		if (typeof tool.requestUploadBinary !== 'function') {
			uploadQueue = [];
			uploadBatchCount = 0;
			uploadBatchAdded = 0;
			notify('Direct image upload is not available on this field. Use the image URL option instead.', 'warning');
			return;
		}
		var file = uploadQueue.shift();
		var silent = uploadBatchCount > 1;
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
				else if (result && result.url) {
					if (addImage(result.url, result.name || name, silent)) uploadBatchAdded += 1;
				}
				processUploadQueue();
			});
		});
	}

	function queueLocalImages(fileList) {
		var files = Array.prototype.slice.call(fileList || []).filter(function (file) { return /^image\//.test(file.type || ''); });
		if (!files.length) { notify('Choose one or more image files.', 'warning'); return; }
		if (!uploadQueue.length) {
			uploadBatchCount = files.length;
			uploadBatchAdded = 0;
		} else {
			uploadBatchCount += files.length;
		}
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

	function isVideoAsset(url, fileName) {
		var source = String(fileName || '') + ' ' + String(url || '');
		return /\.(mp4|webm|ogg|ogv|mov|m4v|3gp)([?#\s]|$)/i.test(source) || /^data:video\//i.test(String(url || ''));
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
		var legacyDepartment = legacyString(data.department) || legacyString(data.departmentName) || legacyString(outer.department);
		if (legacyDepartment) activity.department = legacyDepartment;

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
		var videos = [];
		var links = [];
		var photoEntries = legacyPhotoEntries(data.activityPhotos);
		photoEntries.forEach(function (photo) {
			if (isImageAsset(photo.url, photo.name)) {
				images.push({ url: photo.url, name: photo.name, caption: photo.caption, credit: '' });
			} else if (isVideoAsset(photo.url, photo.name)) {
				videos.push({ url: photo.url, name: photo.name, caption: photo.caption, credit: '' });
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
			activity: Object.assign(activity, { images: images, videos: videos, links: links, details: details }),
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
		if (has(['name', 'type', 'department', 'status', 'summary', 'description']) || (Array.isArray(activity.tags) && activity.tags.length)) labels.push('Basic information');
		if (has(['startDate', 'endDate', 'startTime', 'endTime', 'registrationDeadline', 'recurrence', 'programFlow', 'implementationPlan'])) labels.push('Schedule');
		if (has(['format', 'venue', 'address', 'city', 'region', 'country', 'onlineUrl', 'accessibility'])) labels.push('Location');
		if (has(['organizer', 'lead', 'contactEmail', 'contactPhone', 'audience', 'ageGroup', 'registeredCount', 'attendedCount', 'volunteerCount', 'staffCount']) || (Array.isArray(activity.partners) && activity.partners.length)) labels.push('People & partners');
		if (Array.isArray(activity.tasks) && activity.tasks.length) labels.push('Tasks');
		if ((isObject(activity.flyer) && trim(activity.flyer.url)) || (Array.isArray(activity.documents) && activity.documents.length)) labels.push('Flyer & documents');
		if (has(['objectives', 'outcomesSummary', 'highlights', 'challenges', 'lessons', 'followUps'])) labels.push('Outcomes');
		if (Array.isArray(activity.images) && activity.images.length) labels.push('Images');
		if (Array.isArray(activity.videos) && activity.videos.length) labels.push('Videos');
		if (Array.isArray(activity.links) && activity.links.length) labels.push('Links');
		if (Array.isArray(activity.details) && activity.details.length) labels.push('Other details');
		return labels;
	}

	function importCounts(result) {
		var activity = result.activity || {};
		var fieldCount = Object.keys(activity).filter(function (key) {
			if (key === 'flyer' || key === 'documents' || key === 'tasks' || key === 'images' || key === 'videos' || key === 'links' || key === 'details' || key === 'tags' || key === 'partners') return false;
			var value = activity[key];
			return value !== '' && value != null;
		}).length;
		return {
			fields: fieldCount,
			images: Array.isArray(activity.images) ? activity.images.length : 0,
			videos: Array.isArray(activity.videos) ? activity.videos.length : 0,
			documents: Array.isArray(activity.documents) ? activity.documents.length : 0,
			tasks: Array.isArray(activity.tasks) ? activity.tasks.length : 0,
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
			'<span class="ar-import-count">' + counts.videos + ' videos</span>' +
			'<span class="ar-import-count">' + counts.documents + ' documents</span>' +
			'<span class="ar-import-count">' + counts.tasks + ' tasks</span>' +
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

	function mergeImportVideos(videos) {
		var seen = {};
		DB.activity.videos.forEach(function (video) { seen[video.url] = true; });
		(Array.isArray(videos) ? videos : []).forEach(function (item) {
			if (!isObject(item)) return;
			var url = legacyString(item.url);
			if (!url || seen[url] || !/^(https?:\/\/|data:video\/)/i.test(url)) return;
			seen[url] = true;
			DB.activity.videos.push({
				id: uid('vid'),
				url: url,
				name: legacyString(item.name),
				caption: legacyString(item.caption),
				credit: legacyString(item.credit),
				addedAt: legacyString(item.addedAt) || nowISO()
			});
		});
	}

	function mergeImportDocuments(documents) {
		var seen = {};
		DB.activity.documents.forEach(function (doc) { seen[doc.url] = true; });
		(Array.isArray(documents) ? documents : []).forEach(function (item) {
			var base = normalizeStoredFile(item);
			if (!base || seen[base.url]) return;
			var url = normalizeFileUrl(base.url);
			if (!url) return;
			seen[base.url] = true;
			var category = trim(item.category);
			if (DOC_CATEGORY_VALUES.indexOf(category) === -1) category = inferDocCategory(base.name);
			DB.activity.documents.push({
				id: uid('doc'), url: url, name: base.name, kind: base.kind,
				category: category, note: trim(item.note), addedAt: base.addedAt
			});
		});
	}

	function mergeImportTasks(tasks) {
		var seen = {};
		DB.activity.tasks.forEach(function (task) { seen[(trim(task.title) + '\n' + trim(task.dueDate)).toLowerCase()] = true; });
		(Array.isArray(tasks) ? tasks : []).forEach(function (item) {
			if (!isObject(item) || !trim(item.title)) return;
			var key = (trim(item.title) + '\n' + trim(item.dueDate)).toLowerCase();
			if (seen[key]) return;
			seen[key] = true;
			var normalized = normalizeTasks([item])[0];
			if (normalized) DB.activity.tasks.push(normalized);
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
			if (key === 'flyer') {
				var incomingFlyer = normalizeFlyer(source.flyer);
				if (incomingFlyer && !(DB.activity.flyer && DB.activity.flyer.url)) DB.activity.flyer = incomingFlyer;
				return;
			}
			if (key === 'documents') { mergeImportDocuments(source.documents); return; }
			if (key === 'tasks') { mergeImportTasks(source.tasks); return; }
			if (key === 'images') { mergeImportImages(source.images); return; }
			if (key === 'videos') { mergeImportVideos(source.videos); return; }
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
		notify('Imported ' + counts.fields + ' fields, ' + counts.images + ' images, ' + counts.videos + ' videos, ' + counts.documents + ' documents, ' + counts.tasks + ' tasks and ' + counts.details + ' custom fields.', 'success');
	}

	function openImport() {
		if (readOnly) {
			notify('Read-only mode — import is disabled.', 'warning');
			return;
		}
		if (mobileNavOpen) closeMobileNav(false);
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
	function openMobileNav() {
		var layer = $('#ar-drawer-layer');
		if (!layer || mobileNavOpen) return;
		mobileNavReturnFocus = document.activeElement;
		mobileNavOpen = true;
		layer.hidden = false;
		if (document.body) {
			mobileNavPreviousOverflow = document.body.style.overflow || '';
			document.body.style.overflow = 'hidden';
		}
		var trigger = $('#ar-mobile-menu');
		if (trigger) trigger.setAttribute('aria-expanded', 'true');
		window.setTimeout(function () {
			var drawer = $('#ar-mobile-drawer');
			if (!drawer) return;
			var active = drawer.querySelector('.ar-nav-item.active');
			var target = active || drawer;
			if (active && active.scrollIntoView) {
				try { active.scrollIntoView({ block: 'nearest' }); } catch (error) { }
			}
			try { target.focus({ preventScroll: true }); } catch (error) { try { target.focus(); } catch (err) { } }
		}, 40);
		resize();
	}

	function closeMobileNav(restoreFocus) {
		if (!mobileNavOpen) return;
		mobileNavOpen = false;
		var layer = $('#ar-drawer-layer');
		if (layer) layer.hidden = true;
		if (document.body) document.body.style.overflow = mobileNavPreviousOverflow;
		mobileNavPreviousOverflow = '';
		var trigger = $('#ar-mobile-menu');
		if (trigger) trigger.setAttribute('aria-expanded', 'false');
		var target = restoreFocus === false ? null : (mobileNavReturnFocus || trigger);
		mobileNavReturnFocus = null;
		if (target && typeof target.focus === 'function') {
			try { target.focus({ preventScroll: true }); } catch (error) { try { target.focus(); } catch (err) { } }
		}
		resize();
	}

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
		var current = SECTIONS.filter(function (section) { return section.id === id; })[0];
		setText('#ar-mobile-current', current ? current.label : 'Sections');
		if (mobileNavOpen) closeMobileNav(false);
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
		var deptBox = $('#ar-dept-modal');
		if (readOnly && deptBox && !deptBox.hidden) closeDepartmentManager();
		updateDepartmentUi();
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
			case 'upload-video': pickLocalVideos(); break;
			case 'camera-video': takeVideo(); break;
			case 'add-video-url': addVideoFromUrl(); break;
			case 'upload-flyer': pickFlyer(); break;
			case 'upload-doc': pickDocuments(); break;
			case 'request-flyer': requestFlyerTask(); break;
			case 'add-starter-tasks': addStarterTasks(); break;
			case 'add-task': addTaskFromForm(); break;
			case 'add-link': addLink(); break;
			case 'add-detail': addDetail(); break;
			case 'export-json': exportJson(); break;
			case 'open-import': openImport(); break;
			case 'open-department-manager': openDepartmentManager(); break;
			case 'open-mobile-nav': openMobileNav(); break;
			case 'close-mobile-nav': closeMobileNav(true); break;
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

		var videoOpen = target.closest('[data-video-open]');
		if (videoOpen) { openVideo(videoOpen.getAttribute('data-video-open')); return; }

		var videoRemove = target.closest('[data-video-remove]');
		if (videoRemove) { removeVideo(videoRemove.getAttribute('data-video-remove')); return; }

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

		var flyerOpen = target.closest('[data-flyer-open]');
		if (flyerOpen) { openFlyer(); return; }

		var flyerRemove = target.closest('[data-flyer-remove]');
		if (flyerRemove) { removeFlyer(); return; }

		var docOpen = target.closest('[data-doc-open]');
		if (docOpen) { openDocument(docOpen.getAttribute('data-doc-open')); return; }

		var docRemove = target.closest('[data-doc-remove]');
		if (docRemove) { removeDocument(docRemove.getAttribute('data-doc-remove')); return; }

		var taskUpload = target.closest('[data-task-upload]');
		if (taskUpload) { chooseTaskFile(taskUpload.getAttribute('data-task-upload')); return; }

		var taskFileOpen = target.closest('[data-task-file-open]');
		if (taskFileOpen) { openTaskFile(taskFileOpen.getAttribute('data-task-file-open')); return; }

		var taskUseFlyer = target.closest('[data-task-use-flyer]');
		if (taskUseFlyer) { useTaskFileAsFlyer(taskUseFlyer.getAttribute('data-task-use-flyer')); return; }

		var taskFileRemove = target.closest('[data-task-file-remove]');
		if (taskFileRemove) { removeTaskFile(taskFileRemove.getAttribute('data-task-file-remove')); return; }

		var taskRemove = target.closest('[data-task-remove]');
		if (taskRemove) { removeTask(taskRemove.getAttribute('data-task-remove')); return; }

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

		var videoId = target.getAttribute('data-video-id');
		if (videoId) {
			if (readOnly) return;
			var video = findVideo(videoId);
			if (!video) return;
			var videoField = target.getAttribute('data-video-field');
			if (videoField === 'caption' || videoField === 'credit') {
				video[videoField] = target.value;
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
			return;
		}

		var flyerField = target.getAttribute('data-flyer-field');
		if (flyerField) {
			if (readOnly || !DB.activity.flyer) return;
			if (flyerField === 'note') {
				DB.activity.flyer.note = target.value;
				persistDebounced();
			}
			return;
		}

		var docId = target.getAttribute('data-doc-id');
		if (docId) {
			if (readOnly) return;
			var doc = findDocument(docId);
			if (!doc) return;
			var docField = target.getAttribute('data-doc-field');
			if (docField === 'category' && DOC_CATEGORY_VALUES.indexOf(target.value) !== -1) doc.category = target.value;
			else if (docField === 'note') doc.note = target.value;
			persistDebounced();
			return;
		}

		var taskId = target.getAttribute('data-task-id');
		if (taskId) {
			if (readOnly) return;
			var task = findTask(taskId);
			if (!task) return;
			var taskField = target.getAttribute('data-task-field');
			var rerenderTaskList = false;
			if (taskField === 'title') { task.title = target.value; }
			else if (taskField === 'owner') { task.owner = target.value; }
			else if (taskField === 'notes') { task.notes = target.value; }
			else if (taskField === 'dueDate') { task.dueDate = target.value; }
			else if (taskField === 'priority' && TASK_PRIORITY_VALUES.indexOf(target.value) !== -1) { task.priority = target.value; }
			else if (taskField === 'category' && TASK_CATEGORY_VALUES.indexOf(target.value) !== -1) { task.category = target.value; rerenderTaskList = true; }
			else if (taskField === 'status' && TASK_STATUS_VALUES.indexOf(target.value) !== -1) {
				task.status = target.value;
				task.completedAt = task.status === 'done' ? nowISO() : '';
				rerenderTaskList = true;
			}
			if (rerenderTaskList) renderTasks();
			else renderTaskSummary();
			renderStarterTasks();
			renderSectionStates();
			renderCompletion();
			persistDebounced();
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

		var videoInput = $('#ar-video-file');
		if (videoInput) videoInput.addEventListener('change', function () {
			queueLocalVideos(videoInput.files);
			videoInput.value = '';
		});

		var videoCamera = $('#ar-video-camera');
		if (videoCamera) videoCamera.addEventListener('change', function () {
			queueLocalVideos(videoCamera.files);
			videoCamera.value = '';
		});

		var flyerInput = $('#ar-flyer-file');
		if (flyerInput) flyerInput.addEventListener('change', function () {
			queueLocalFlyer(flyerInput.files);
			flyerInput.value = '';
		});

		var docInput = $('#ar-doc-file');
		if (docInput) docInput.addEventListener('change', function () {
			queueLocalDocuments(docInput.files);
			docInput.value = '';
		});

		var taskFileInput = $('#ar-task-file');
		if (taskFileInput) taskFileInput.addEventListener('change', function () {
			queueTaskFile(taskFileInput.files);
			taskFileInput.value = '';
		});

		var newTaskTitle = $('#ar-new-task-title');
		if (newTaskTitle) newTaskTitle.addEventListener('keydown', function (event) {
			if (event.key === 'Enter') { event.preventDefault(); addTaskFromForm(); }
		});

		var videoUrl = $('#ar-video-url');
		if (videoUrl) videoUrl.addEventListener('keydown', function (event) {
			if (event.key === 'Enter') { event.preventDefault(); addVideoFromUrl(); }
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

		var deptClose = $('#ar-dept-close');
		if (deptClose) deptClose.onclick = closeDepartmentManager;
		var deptCancel = $('#ar-dept-cancel');
		if (deptCancel) deptCancel.onclick = closeDepartmentManager;
		var deptSave = $('#ar-dept-save');
		if (deptSave) deptSave.onclick = saveDepartmentManager;
		var deptText = $('#ar-dept-text');
		if (deptText) deptText.addEventListener('input', function () {
			departmentManagerDirty = true;
			if (!departmentManagerBusy) setDepartmentManagerStatus('', false);
		});
		var deptBox = $('#ar-dept-modal');
		if (deptBox) deptBox.addEventListener('click', function (event) {
			if (event.target === deptBox) closeDepartmentManager();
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
			var deptModalElement = $('#ar-dept-modal');
			var importElement = $('#ar-import');
			var coverElement = $('#ar-cover');
			var lightboxElement = $('#ar-lightbox');
			var drawerElement = $('#ar-drawer-layer');
			if (confirmElement && !confirmElement.hidden) { closeConfirm(); return; }
			if (deptModalElement && !deptModalElement.hidden) { closeDepartmentManager(); return; }
			if (importElement && !importElement.hidden) { closeImport(); return; }
			if (coverElement && !coverElement.hidden) { closeCoverPicker(); return; }
			if (lightboxElement && !lightboxElement.hidden) { closeLightbox(); return; }
			if (drawerElement && !drawerElement.hidden) closeMobileNav(true);
		});

		window.addEventListener('resize', function () {
			if (mobileNavOpen && window.innerWidth > 900) closeMobileNav(false);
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

		hydrate(value);
		if (!DB.activity.name) syncLinkedName(fields);
		initDepartments();

		var newTaskCategory = $('#ar-new-task-category');
		if (newTaskCategory) newTaskCategory.innerHTML = optionsHtml(TASK_CATEGORIES, 'general');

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
