/* js build 2026-12-30-5 */
/* ── TaskCompass · personal task command center ────────────────────────────
   One panel for five kinds of work:
     quick wins  - small personal tasks to do while waiting or in a gap
     requests    - custom work people ask you for
     apps        - software projects you are building
     delegated   - tasks you gave to other people, with a handoff + follow-up
     marketing   - websites, content and selling what you build

   The Focus view answers "what should I do now?" with a rule-based ranking
   and an optional AI plan. Boring tasks can be split into small steps and
   done one at a time.

   Storage: tasks live in the shared platform type tasks-uniconbaseapps as
   monthly bucket documents (one document holds many task items; a bucket
   splits into numbered parts when it grows) listed in a small index document,
   so boot reads 1 index + the active month bucket(s) instead of one document
   per task. The record value keeps only light state. When object access is
   not enabled the tool falls back to the original record-value task list.
─────────────────────────────────────────────────────────────────────────── */

var TOOL_BUILD = '2026-12-30-5';
console.log('[TOOL:BOOT] build ' + TOOL_BUILD + ' ...');

/* ── Constants ─────────────────────────────────────────────────────────── */

var SCHEMA_VERSION = 1;

/* Built-in categories. The live list lives in DB.areas and can be edited in
   Settings (rename, add, remove) - these five are the starting defaults. */
var BUILTIN_AREAS = [
	{ id: 'quick', label: 'Quick wins', icon: 'bolt',
	  hint: 'Small personal tasks - knock them out while waiting or when a short gap opens.',
	  personLabel: 'Person (optional)', projectLabel: 'Project (optional)',
	  placeholder: 'Quick win - e.g. Call the dentist !10' },
	{ id: 'requests', label: 'Requests', icon: 'inbox',
	  hint: 'Work other people asked you for. Add who asked so you can follow up.',
	  personLabel: 'Who asked', projectLabel: 'Related app / project',
	  placeholder: 'Request - e.g. Fix the dropdown for Sarah @Sarah' },
	{ id: 'apps', label: 'Apps', icon: 'code',
	  hint: 'Software projects and apps you are building. Use #project to group tasks.',
	  personLabel: 'Person (optional)', projectLabel: 'App / project',
	  placeholder: 'App task - e.g. Add CSV export #InvoiceApp' },
	{ id: 'delegated', label: 'Delegated', icon: 'users',
	  hint: 'Tasks you gave to other people. Track the handoff and the follow-up.',
	  personLabel: 'Assigned to', projectLabel: 'Related app / project',
	  placeholder: 'Delegated task - e.g. Prepare launch posts @Mina' },
	{ id: 'marketing', label: 'Marketing', icon: 'megaphone',
	  hint: 'Websites, content and promoting what you build.',
	  personLabel: 'Person (optional)', projectLabel: 'What to promote',
	  placeholder: 'Marketing task - e.g. Write the landing page headline' }
];
var AREA_LIMIT = 20;

function defaultAreas() {
	return BUILTIN_AREAS.map(function (area) {
		return {
			id: area.id,
			label: area.label,
			icon: area.icon,
			hint: area.hint,
			placeholder: area.placeholder,
			personLabel: area.personLabel,
			projectLabel: area.projectLabel
		};
	});
}

var TIME_OPTIONS = [
	{ value: 0, label: 'Any time' },
	{ value: 5, label: '5 min' },
	{ value: 15, label: '15 min' },
	{ value: 30, label: '30 min' },
	{ value: 60, label: '1 hour' }
];
var ENERGY_OPTIONS = [
	{ value: 'normal', label: 'Normal' },
	{ value: 'low', label: 'Low - keep it easy' }
];
var ESTIMATE_OPTIONS = [0, 5, 10, 15, 30, 60, 120, 240];
var PRIORITY_OPTIONS = [
	{ value: 'low', label: 'Low' },
	{ value: 'normal', label: 'Normal' },
	{ value: 'high', label: 'High' }
];
var SORT_OPTIONS = ['smart', 'due', 'new', 'alpha'];

/* Shared task store (platform helper type, monthly bucket documents) */
var DEFAULT_TASKS_OBJECT_TYPE = 'tasks-uniconbaseapps';
var BUCKET_SCHEMA_VERSION = 2;
var BUCKET_SAFE_BYTES = 480 * 1024;
var BUCKET_SAFE_TASKS = 400;
var TASK_SYNC_DEBOUNCE_MS = 900;

/* Task images (URLs only in task items - never binary data, to protect the bucket document cap) */
var TASK_IMAGE_LIMIT = 8;
var IMAGE_MAX_DIMENSION = 1600;
var IMAGE_JPEG_QUALITY = 0.82;
var IMAGE_MAX_FILE_BYTES = 25 * 1024 * 1024;

var ICON_PATHS = {
	compass: '<circle cx="12" cy="12" r="9.2"/><path d="m15.4 8.6-1.7 4.6-4.6 1.7 1.7-4.6 4.6-1.7Z"/>',
	bolt: '<path d="M13 3 5.5 13.2h5.3L10 21l7.5-10.2h-5.3L13 3Z"/>',
	inbox: '<path d="M4 13.5 6.4 5h11.2L20 13.5v4.9a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 18.4v-4.9Z"/><path d="M4 13.5h4.6l1.2 2.4h4.4l1.2-2.4H20"/>',
	code: '<path d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4M13.5 5.5l-3 13"/>',
	users: '<circle cx="9" cy="8" r="3.2"/><path d="M3.2 20a5.8 5.8 0 0 1 11.6 0"/><path d="M15.8 5.2a3.2 3.2 0 0 1 0 5.6M17.4 14.4a5.8 5.8 0 0 1 3.4 5.6"/>',
	megaphone: '<path d="M4 10.5v3a1.5 1.5 0 0 0 1.5 1.5H8l7 4V5.5l-7 4H5.5A1.5 1.5 0 0 0 4 10.5Z"/><path d="M18 9.5a4 4 0 0 1 0 5M8 15v4.5"/>',
	list: '<path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11"/><circle cx="4.5" cy="6.5" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="17.5" r="1"/>',
	check: '<path d="m5 12.5 4.5 4.5L19 7"/>',
	settings: '<circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.9-2.9l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.9-2.9l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.9 2.9l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
	spark: '<path d="M12 3.5 13.8 9l5.5 1.8-5.5 1.8L12 18l-1.8-5.4L4.7 10.8 10.2 9 12 3.5Z"/>',
	clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3 1.8"/>',
	flag: '<path d="M5.5 21V4.5M5.5 5c4-2 7 2 11 0v8.5c-4 2-7-2-11 0"/>'
};

function iconSvg(name) {
	var body = ICON_PATHS[name];
	if (!body) return '';
	return '<svg class="tc-ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + body + '</svg>';
}

/* ── Module state ──────────────────────────────────────────────────────── */

var DB = null;
var isReadOnly = false;
var _user = null;
var _noIdentity = false;
var _lastStagedJson = '';
var _saveTimer = null;
var _warnedAutosave = false;
var _openTaskId = '';
var _addPanelOpen = false;
var _aiBusy = false;
var _captureArea = 'quick';
var _captureStatusTimer = null;
var _marketingSuggestions = [];
var _marketingNote = '';
var _marketingTip = '';
var _imageUploadBusy = false;
var _ssotPending = null;
var _settingsPending = null;
var _appSuggestionOpen = false;
var _appSuggestionItems = [];
var _appSuggestionIndex = -1;
var _appSuggestionContext = null;
var _settingsTab = 'general';

/* Shared store runtime state (see the Shared task store section below) */
var _store = {
	mode: 'record',
	available: false,
	loading: false,
	ready: false,
	error: '',
	indexObjectId: '',
	index: null,
	indexSnapshot: '',
	periodBuckets: {},
	taskPeriod: {},
	writing: false,
	writeQueued: false,
	writeTimer: null,
	lastSyncedAt: '',
	lastError: '',
	errorNotified: false
};

/* ── Small helpers ─────────────────────────────────────────────────────── */

function esc(value) {
	return String(value === undefined || value === null ? '' : value)
		.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function el(id) { return document.getElementById(id); }
function nowIso() { return new Date().toISOString(); }
function pad2(number) { return number < 10 ? '0' + number : String(number); }
function newId(prefix) {
	return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
}
function notify(message, severity) {
	if (typeof tool.notify === 'function') tool.notify(message, severity || 'info');
}
function cleanText(value, maxLength) {
	if (value === undefined || value === null) return '';
	var text = String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
	if (maxLength && text.length > maxLength) text = text.slice(0, maxLength);
	return text;
}
function normText(value) {
	return String(value === undefined || value === null ? '' : value).toLowerCase().replace(/\s+/g, ' ').trim();
}
function clampMinutes(value) {
	var minutes = Number(value);
	if (!isFinite(minutes) || minutes <= 0) return 0;
	return Math.min(600, Math.round(minutes));
}

/* ── Dates (all local calendar dates, YYYY-MM-DD) ──────────────────────── */

function toIsoDate(dateObject) {
	return dateObject.getFullYear() + '-' + pad2(dateObject.getMonth() + 1) + '-' + pad2(dateObject.getDate());
}
function todayIso() { return toIsoDate(new Date()); }
function parseIsoDate(isoDate) {
	var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || ''));
	if (!match) return null;
	return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}
function validIsoDate(isoDate) {
	var parsed = parseIsoDate(isoDate);
	if (!parsed || isNaN(parsed.getTime())) return false;
	return toIsoDate(parsed) === String(isoDate);
}
function addDaysIso(isoDate, days) {
	var parsed = parseIsoDate(isoDate) || new Date();
	parsed.setDate(parsed.getDate() + Number(days || 0));
	return toIsoDate(parsed);
}
function daysUntil(isoDate) {
	var parsed = parseIsoDate(isoDate);
	if (!parsed) return null;
	var today = parseIsoDate(todayIso());
	return Math.round((parsed.getTime() - today.getTime()) / 86400000);
}
function daysSinceTimestamp(isoTimestamp) {
	if (!isoTimestamp) return 0;
	var parsed = new Date(isoTimestamp);
	if (isNaN(parsed.getTime())) return 0;
	var today = parseIsoDate(todayIso());
	var then = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
	return Math.max(0, Math.round((today.getTime() - then.getTime()) / 86400000));
}
function shortDate(isoDate) {
	var parsed = parseIsoDate(isoDate);
	if (!parsed) return String(isoDate || '');
	return parsed.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
}
function fullShortDate(isoDate) {
	var parsed = parseIsoDate(isoDate);
	if (!parsed) return String(isoDate || '');
	return parsed.toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' });
}
function formatDateTime(isoTimestamp) {
	var parsed = new Date(isoTimestamp);
	if (isNaN(parsed.getTime())) return '';
	return parsed.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }) + ' ' + parsed.toLocaleTimeString('en-CA', { hour: '2-digit', minute: '2-digit' });
}
function formatMinutes(minutes) {
	var value = Number(minutes) || 0;
	if (value <= 0) return '';
	if (value < 60) return value + ' min';
	var hours = Math.floor(value / 60);
	var remainder = value % 60;
	return remainder === 0 ? hours + ' h' : hours + ' h ' + remainder + ' min';
}

/* ── Database shape ────────────────────────────────────────────────────── */

function emptyDB() {
	return {
		schemaVersion: SCHEMA_VERSION,
		profile: { displayName: '' },
		areas: defaultAreas(),
		tasks: [],
		appGroups: [],
		projects: [],
		people: [],
		ui: { view: 'focus', timeBudget: 0, energy: 'normal', search: '', projectFilter: '', groupFilter: '', doneArea: '', sort: 'smart', showDone: false },
		guide: null,
		storage: { mode: 'record', indexObjectId: '', activePeriod: '' },
		updatedAt: ''
	};
}

function normalizeSteps(rawSteps) {
	var steps = [];
	if (!Array.isArray(rawSteps)) return steps;
	rawSteps.forEach(function (entry) {
		if (steps.length >= 30) return;
		if (typeof entry === 'string') {
			var textOnly = cleanText(entry, 300);
			if (textOnly) steps.push({ id: newId('stp'), text: textOnly, done: false, minutes: 0 });
			return;
		}
		if (!entry || typeof entry !== 'object') return;
		var text = cleanText(entry.text, 300);
		if (!text) return;
		steps.push({
			id: cleanText(entry.id, 60) || newId('stp'),
			text: text,
			done: !!entry.done,
			minutes: clampMinutes(entry.minutes)
		});
	});
	return steps;
}

function appGroupIdExists(database, groupId) {
	if (!groupId) return false;
	for (var i = 0; i < database.appGroups.length; i++) if (database.appGroups[i].id === groupId) return true;
	return false;
}
function projectIdExists(database, projectId) {
	for (var i = 0; i < database.projects.length; i++) if (database.projects[i].id === projectId) return true;
	return false;
}
function personIdExists(database, personId) {
	for (var i = 0; i < database.people.length; i++) if (database.people[i].id === personId) return true;
	return false;
}
function projectAreaFallbackIdFor(database) {
	if (database && Array.isArray(database.areas) && database.areas.length) {
		for (var i = 0; i < database.areas.length; i++) if (database.areas[i].id === 'apps') return 'apps';
		return database.areas[0].id;
	}
	return 'apps';
}
function projectAreaIdIn(database, areaId) {
	if (areaId && areaIdExists(database, areaId)) return areaId;
	return projectAreaFallbackIdFor(database);
}
/* Apps and app groups belong to one category, and names are unique inside a
   category: Marketing can keep its own "Website" app while Apps keeps its own. */
function ensureProject(database, rawName, areaId) {
	var name = cleanText(rawName, 80).replace(/\s+/g, ' ');
	if (!name) return '';
	var area = projectAreaIdIn(database, areaId);
	var lowered = name.toLowerCase();
	for (var i = 0; i < database.projects.length; i++) {
		var existingProject = database.projects[i];
		if (existingProject.name.toLowerCase() !== lowered) continue;
		var existingArea = existingProject.areaId ? projectAreaIdIn(database, existingProject.areaId) : projectAreaFallbackIdFor(database);
		if (existingArea === area) return existingProject.id;
	}
	var record = { id: newId('prj'), name: name, groupId: '', areaId: area };
	database.projects.push(record);
	return record.id;
}
function ensureAppGroup(database, rawName, areaId) {
	var name = cleanText(rawName, 60).replace(/\s+/g, ' ');
	if (!name) return '';
	var area = projectAreaIdIn(database, areaId);
	var lowered = name.toLowerCase();
	for (var i = 0; i < database.appGroups.length; i++) {
		var existingGroup = database.appGroups[i];
		if (existingGroup.name.toLowerCase() !== lowered) continue;
		var existingArea = existingGroup.areaId ? projectAreaIdIn(database, existingGroup.areaId) : projectAreaFallbackIdFor(database);
		if (existingArea === area) return existingGroup.id;
	}
	if (database.appGroups.length >= 40) return '';
	var record = { id: newId('grp'), name: name, areaId: area };
	database.appGroups.push(record);
	return record.id;
}
function ensurePerson(database, rawName) {
	var name = cleanText(rawName, 80).replace(/\s+/g, ' ');
	if (!name) return '';
	var lowered = name.toLowerCase();
	for (var i = 0; i < database.people.length; i++) {
		if (database.people[i].name.toLowerCase() === lowered) return database.people[i].id;
	}
	var record = { id: newId('per'), name: name };
	database.people.push(record);
	return record.id;
}

function normalizeTaskLinks(rawLinks) {
	var links = [];
	if (!Array.isArray(rawLinks)) return links;
	rawLinks.forEach(function (entry) {
		if (links.length >= 12 || !entry || typeof entry !== 'object') return;
		var objectType = cleanText(entry.objectType, 120);
		var objectId = cleanText(entry.objectId, 120);
		if (!objectType || !objectId) return;
		links.push({ objectType: objectType, objectId: objectId, role: cleanText(entry.role, 60) });
	});
	return links;
}
function validImageUrl(rawUrl) {
	var rawText = String(rawUrl === undefined || rawUrl === null ? '' : rawUrl).trim();
	if (!rawText) return '';
	if (/^https?:\/\/[^\s]+$/i.test(rawText)) return cleanText(rawText, 8000);
	if (/^data:image\/[a-z0-9.+-]+;base64,/i.test(rawText)) return rawText.length <= 8000 ? rawText : '';
	return '';
}
function normalizeTaskImages(rawImages) {
	var images = [];
	if (!Array.isArray(rawImages)) return images;
	rawImages.forEach(function (entry) {
		if (images.length >= TASK_IMAGE_LIMIT || !entry || typeof entry !== 'object') return;
		var url = validImageUrl(entry.url);
		if (!url) return;
		images.push({
			id: cleanText(entry.id, 60) || newId('img'),
			name: cleanText(entry.name, 120) || 'Image',
			url: url,
			size: Math.max(0, Math.min(Math.round(Number(entry.size) || 0), 50 * 1024 * 1024)),
			type: cleanText(entry.type, 60),
			addedAt: cleanText(entry.addedAt, 40) || nowIso()
		});
	});
	return images;
}

function normalizeTask(entry, database) {
	if (!entry || typeof entry !== 'object') return null;
	var title = cleanText(entry.title, 300);
	if (!title) return null;
	var fallbackAreaId = (database && database.areas && database.areas[0]) ? database.areas[0].id : 'quick';
	var area = areaIdExists(database, entry.area) ? entry.area : fallbackAreaId;
	var status = (entry.status === 'waiting' || entry.status === 'done') ? entry.status : 'open';
	var projectId = '';
	if (typeof entry.projectId === 'string' && projectIdExists(database, entry.projectId)) projectId = entry.projectId;
	else if (typeof entry.projectName === 'string' && entry.projectName.trim()) projectId = ensureProject(database, entry.projectName, area);
	var personId = '';
	if (typeof entry.personId === 'string' && personIdExists(database, entry.personId)) personId = entry.personId;
	else if (typeof entry.personName === 'string' && entry.personName.trim()) personId = ensurePerson(database, entry.personName);
	return {
		id: cleanText(entry.id, 60) || newId('tsk'),
		title: title,
		notes: cleanText(entry.notes, 8000),
		area: area,
		projectId: projectId,
		personId: personId,
		status: status,
		priority: (entry.priority === 'high' || entry.priority === 'low') ? entry.priority : 'normal',
		dueDate: validIsoDate(entry.dueDate) ? entry.dueDate : '',
		followUpDate: validIsoDate(entry.followUpDate) ? entry.followUpDate : '',
		estimateMinutes: clampMinutes(entry.estimateMinutes),
		lowEnergy: !!entry.lowEnergy,
		deliverable: cleanText(entry.deliverable, 300),
		delegateMessage: cleanText(entry.delegateMessage, 2000),
		steps: normalizeSteps(entry.steps),
		createdAt: cleanText(entry.createdAt, 40) || nowIso(),
		updatedAt: cleanText(entry.updatedAt, 40) || nowIso(),
		completedAt: cleanText(entry.completedAt, 40),
		source: (entry.source === 'ai' || entry.source === 'example') ? entry.source : 'manual',
		sourceApp: cleanText(entry.sourceApp, 60) || 'taskcompass',
		workspaceId: cleanText(entry.workspaceId, 120),
		parentTaskId: cleanText(entry.parentTaskId, 60),
		links: normalizeTaskLinks(entry.links),
		images: normalizeTaskImages(entry.images),
		schemaVersion: 2
	};
}

function normalizeGuide(raw) {
	if (!raw || typeof raw !== 'object' || !raw.generatedAt) return null;
	var guide = {
		generatedAt: cleanText(raw.generatedAt, 40),
		intro: cleanText(raw.intro, 300),
		picks: [],
		later: [],
		tip: cleanText(raw.tip, 300),
		timeBudget: clampMinutes(raw.timeBudget),
		energy: raw.energy === 'low' ? 'low' : 'normal',
		invalid: !!raw.invalid,
		rawText: cleanText(raw.rawText, 4000)
	};
	(Array.isArray(raw.picks) ? raw.picks : []).forEach(function (pick) {
		if (!pick || typeof pick !== 'object' || guide.picks.length >= 6) return;
		var taskId = cleanText(pick.taskId, 60);
		if (!taskId) return;
		guide.picks.push({
			taskId: taskId,
			reason: cleanText(pick.reason, 140),
			nextAction: cleanText(pick.nextAction, 160),
			minutes: clampMinutes(pick.minutes)
		});
	});
	(Array.isArray(raw.later) ? raw.later : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || guide.later.length >= 6) return;
		var taskId = cleanText(entry.taskId, 60);
		if (!taskId) return;
		guide.later.push({ taskId: taskId, reason: cleanText(entry.reason, 120) });
	});
	return guide;
}

function normalizeDB(value) {
	var raw = (value && typeof value === 'object') ? value : {};
	var database = emptyDB();
	database.profile.displayName = cleanText(raw.profile && raw.profile.displayName, 80);

	var normalizedAreas = [];
	var seenAreaIds = {};
	var seenAreaLabels = {};
	(Array.isArray(raw.areas) ? raw.areas : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object') return;
		if (normalizedAreas.length >= AREA_LIMIT) return;
		var areaTitle = cleanText(entry.label, 40).replace(/\s+/g, ' ');
		if (!areaTitle) return;
		var areaLabelKey = areaTitle.toLowerCase();
		if (seenAreaLabels[areaLabelKey]) return;
		seenAreaLabels[areaLabelKey] = true;
		var areaId = cleanText(entry.id, 40);
		if (!areaId || seenAreaIds[areaId]) areaId = newId('area');
		seenAreaIds[areaId] = true;
		normalizedAreas.push({
			id: areaId,
			label: areaTitle,
			icon: cleanText(entry.icon, 30) || 'flag',
			hint: cleanText(entry.hint, 200),
			placeholder: cleanText(entry.placeholder, 160),
			personLabel: cleanText(entry.personLabel, 60) || 'Person (optional)',
			projectLabel: cleanText(entry.projectLabel, 60) || 'Project (optional)'
		});
	});
	if (normalizedAreas.length) database.areas = normalizedAreas;

	var normalizedFallbackAreaId = projectAreaFallbackIdFor(database);
	var seenAppGroups = {};
	(Array.isArray(raw.appGroups) ? raw.appGroups : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object') return;
		if (database.appGroups.length >= 40) return;
		var groupName = cleanText(entry.name, 60).replace(/\s+/g, ' ');
		if (!groupName) return;
		var groupAreaId = areaIdExists(database, entry.areaId) ? entry.areaId : normalizedFallbackAreaId;
		var groupKey = groupAreaId + '|' + groupName.toLowerCase();
		if (seenAppGroups[groupKey]) return;
		seenAppGroups[groupKey] = true;
		database.appGroups.push({ id: cleanText(entry.id, 60) || newId('grp'), name: groupName, areaId: groupAreaId });
	});

	var seenProjects = {};
	(Array.isArray(raw.projects) ? raw.projects : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object') return;
		var name = cleanText(entry.name, 80);
		if (!name) return;
		var projectAreaId = areaIdExists(database, entry.areaId) ? entry.areaId : normalizedFallbackAreaId;
		var key = projectAreaId + '|' + name.toLowerCase();
		if (seenProjects[key]) return;
		seenProjects[key] = true;
		var projectGroupId = '';
		if (entry.groupId) {
			for (var groupIndex = 0; groupIndex < database.appGroups.length; groupIndex++) {
				var candidateGroup = database.appGroups[groupIndex];
				if (candidateGroup.id === entry.groupId && candidateGroup.areaId === projectAreaId) projectGroupId = candidateGroup.id;
			}
		}
		database.projects.push({
			id: cleanText(entry.id, 60) || newId('prj'),
			name: name,
			groupId: projectGroupId,
			areaId: projectAreaId
		});
	});

	var seenPeople = {};
	(Array.isArray(raw.people) ? raw.people : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object') return;
		var name = cleanText(entry.name, 80);
		if (!name) return;
		var key = name.toLowerCase();
		if (seenPeople[key]) return;
		seenPeople[key] = true;
		database.people.push({ id: cleanText(entry.id, 60) || newId('per'), name: name });
	});

	(Array.isArray(raw.tasks) ? raw.tasks : []).forEach(function (entry) {
		var task = normalizeTask(entry, database);
		if (task) database.tasks.push(task);
	});

	var rawUi = (raw.ui && typeof raw.ui === 'object') ? raw.ui : {};
	var viewIsArea = false;
	database.areas.forEach(function (area) { if (area.id === rawUi.view) viewIsArea = true; });
	database.ui.view = (rawUi.view === 'focus' || rawUi.view === 'all' || rawUi.view === 'done' || rawUi.view === 'settings' || viewIsArea) ? rawUi.view : 'focus';
	var budgetValue = Number(rawUi.timeBudget);
	var budgetValid = false;
	TIME_OPTIONS.forEach(function (option) { if (option.value === budgetValue) budgetValid = true; });
	database.ui.timeBudget = budgetValid ? budgetValue : 0;
	database.ui.energy = rawUi.energy === 'low' ? 'low' : 'normal';
	database.ui.search = '';
	database.ui.projectFilter = typeof rawUi.projectFilter === 'string' ? rawUi.projectFilter : '';
	var rawGroupFilter = typeof rawUi.groupFilter === 'string' ? rawUi.groupFilter : '';
	database.ui.groupFilter = (rawGroupFilter === '__none__' || appGroupIdExists(database, rawGroupFilter)) ? rawGroupFilter : '';
	database.ui.doneArea = areaIdExists(database, rawUi.doneArea) ? rawUi.doneArea : '';
	database.ui.sort = SORT_OPTIONS.indexOf(rawUi.sort) !== -1 ? rawUi.sort : 'smart';
	database.ui.showDone = !!rawUi.showDone;

	database.guide = normalizeGuide(raw.guide);
	var rawStorage = (raw.storage && typeof raw.storage === 'object') ? raw.storage : {};
	database.storage.mode = rawStorage.mode === 'objects' ? 'objects' : 'record';
	database.storage.indexObjectId = cleanText(rawStorage.indexObjectId, 120);
	database.storage.activePeriod = cleanText(rawStorage.activePeriod, 20);
	database.updatedAt = typeof raw.updatedAt === 'string' ? raw.updatedAt : '';
	return database;
}

/* ── Lookups ───────────────────────────────────────────────────────────── */

function taskById(taskId) {
	if (!DB || !taskId) return null;
	for (var i = 0; i < DB.tasks.length; i++) if (DB.tasks[i].id === taskId) return DB.tasks[i];
	return null;
}
function openTasks() {
	return DB.tasks.filter(function (task) { return task.status !== 'done'; });
}
function doneTasks() {
	return DB.tasks.filter(function (task) { return task.status === 'done'; });
}
function projectById(projectId) {
	if (!projectId) return null;
	for (var i = 0; i < DB.projects.length; i++) if (DB.projects[i].id === projectId) return DB.projects[i];
	return null;
}
function personById(personId) {
	if (!personId) return null;
	for (var i = 0; i < DB.people.length; i++) if (DB.people[i].id === personId) return DB.people[i];
	return null;
}
function projectNameOf(projectId) {
	var project = projectById(projectId);
	return project ? project.name : '';
}
function appGroupById(groupId) {
	if (!groupId) return null;
	for (var i = 0; i < DB.appGroups.length; i++) if (DB.appGroups[i].id === groupId) return DB.appGroups[i];
	return null;
}
function personNameOf(personId) {
	var person = personById(personId);
	return person ? person.name : '';
}
function currentAreas() {
	return (DB && Array.isArray(DB.areas) && DB.areas.length) ? DB.areas : BUILTIN_AREAS;
}
function areaIdExists(database, areaId) {
	if (!database || !Array.isArray(database.areas) || !areaId) return false;
	for (var i = 0; i < database.areas.length; i++) if (database.areas[i].id === areaId) return true;
	return false;
}
function areaDef(areaId) {
	var list = currentAreas();
	for (var i = 0; i < list.length; i++) if (list[i].id === areaId) return list[i];
	return list[0];
}
function areaLabel(areaId) { return areaDef(areaId).label; }
function isAreaId(areaId) {
	var list = currentAreas();
	for (var i = 0; i < list.length; i++) if (list[i].id === areaId) return true;
	return false;
}
function firstAreaId() { return areaDef('').id; }
function areaHintText(area) { return area.hint || ('Tasks in ' + area.label + '.'); }
function areaPlaceholderText(area) { return area.placeholder || ('What needs doing in ' + area.label + '?'); }
function isViewId(view) {
	if (view === 'focus' || view === 'all' || view === 'done' || view === 'settings') return true;
	return isAreaId(view);
}
function findOrCreateProject(rawName, areaId) { return ensureProject(DB, rawName, areaId); }
function findOrCreatePerson(rawName) { return ensurePerson(DB, rawName); }

/* ── App groups - folders for the apps (projects) inside one category ── */

function projectAreaIdOf(project) {
	if (!project) return '';
	return project.areaId ? projectAreaIdIn(DB, project.areaId) : projectAreaFallbackIdFor(DB);
}
function groupAreaIdOf(group) {
	if (!group) return '';
	return group.areaId ? projectAreaIdIn(DB, group.areaId) : projectAreaFallbackIdFor(DB);
}
function appGroupInArea(groupId, areaId) {
	var group = appGroupById(groupId);
	return (group && groupAreaIdOf(group) === areaId) ? group : null;
}
function appGroupsForArea(areaId) {
	return DB.appGroups.filter(function (group) { return groupAreaIdOf(group) === areaId; });
}
function projectsInArea(areaId) {
	return DB.projects.filter(function (project) { return projectAreaIdOf(project) === areaId; });
}
function projectsInGroup(groupId, areaId) {
	if (!groupId) return [];
	return DB.projects.filter(function (project) {
		if (project.groupId !== groupId) return false;
		return areaId ? projectAreaIdOf(project) === areaId : true;
	});
}
/* Tree order: the category's groups in their stored order, each with its apps
   in order, then the ungrouped apps of the category. */
function orderedProjectsForArea(areaId) {
	var ordered = [];
	appGroupsForArea(areaId).forEach(function (group) {
		projectsInGroup(group.id, areaId).forEach(function (project) { ordered.push(project); });
	});
	projectsInArea(areaId).forEach(function (project) {
		if (!project.groupId) ordered.push(project);
	});
	return ordered;
}
function projectsInAppGroup(groupFilter, areaId) {
	var pool = areaId ? projectsInArea(areaId) : DB.projects.slice();
	if (!groupFilter) return pool;
	if (groupFilter === '__none__') return pool.filter(function (project) { return !project.groupId; });
	return pool.filter(function (project) { return project.groupId === groupFilter; });
}
function appCountForGroup(groupFilter, areaId) {
	return projectsInAppGroup(groupFilter, areaId).length;
}
function projectTaskSummary(projectId) {
	var openCount = 0;
	var overdueCount = 0;
	var today = todayIso();
	DB.tasks.forEach(function (task) {
		if (task.projectId !== projectId || task.status === 'done') return;
		openCount++;
		if (task.dueDate && task.dueDate < today) overdueCount++;
	});
	return { open: openCount, overdue: overdueCount };
}
function findStep(task, stepId) {
	if (!task || !stepId) return null;
	for (var i = 0; i < task.steps.length; i++) if (task.steps[i].id === stepId) return task.steps[i];
	return null;
}

/* ── Task logic ────────────────────────────────────────────────────────── */

function nextOpenStep(task) {
	if (!task.steps || !task.steps.length) return null;
	for (var i = 0; i < task.steps.length; i++) {
		if (!task.steps[i].done) return task.steps[i];
	}
	return null;
}
function stepProgress(task) {
	var total = task.steps ? task.steps.length : 0;
	var done = 0;
	if (task.steps) task.steps.forEach(function (step) { if (step.done) done++; });
	return { done: done, total: total };
}
function effectiveMinutes(task) {
	var next = nextOpenStep(task);
	if (next && next.minutes > 0) return next.minutes;
	return task.estimateMinutes || 0;
}

function dueInfo(task) {
	if (!task.dueDate) return null;
	var days = daysUntil(task.dueDate);
	if (days === null) return null;
	if (task.status === 'done') return { tone: 'done', label: 'Was due ' + shortDate(task.dueDate), days: days };
	if (days < 0) return { tone: 'overdue', label: days === -1 ? 'Overdue 1 day' : 'Overdue ' + (-days) + ' days', days: days };
	if (days === 0) return { tone: 'today', label: 'Due today', days: days };
	if (days === 1) return { tone: 'soon', label: 'Due tomorrow', days: days };
	if (days <= 7) return { tone: 'soon', label: 'Due in ' + days + ' days', days: days };
	return { tone: 'future', label: 'Due ' + shortDate(task.dueDate), days: days };
}

function followUpInfo(task) {
	if (!task.followUpDate) return null;
	var days = daysUntil(task.followUpDate);
	if (days === null) return null;
	if (days < 0) return { tone: 'overdue', label: days === -1 ? 'Follow-up overdue 1 day' : 'Follow-up overdue ' + (-days) + ' days', days: days };
	if (days === 0) return { tone: 'today', label: 'Follow-up due today', days: days };
	if (days === 1) return { tone: 'soon', label: 'Follow-up tomorrow', days: days };
	return { tone: 'future', label: 'Follow-up ' + shortDate(task.followUpDate), days: days };
}

/* Rule-based next-action score. Returns { score, reasons }.
   Waiting tasks only surface when their follow-up date is due. */
function scoreTask(task, energy) {
	var reasons = [];
	if (task.status === 'done') return { score: -1000, reasons: reasons };

	if (task.status === 'waiting') {
		var followDays = task.followUpDate ? daysUntil(task.followUpDate) : null;
		if (followDays === null || followDays > 0) return { score: -1, reasons: reasons };
		var followScore = 60;
		if (followDays < 0) {
			followScore += Math.min(-followDays, 7);
			reasons.push(followDays === -1 ? 'Follow-up overdue 1 day' : 'Follow-up overdue ' + (-followDays) + ' days');
		} else {
			reasons.push('Follow-up due today');
		}
		reasons.push('Check in with ' + (personNameOf(task.personId) || 'the person'));
		return { score: followScore, reasons: reasons };
	}

	var score = 0;
	if (task.dueDate) {
		var dueDays = daysUntil(task.dueDate);
		if (dueDays !== null) {
			if (dueDays < 0) {
				score += 90 + Math.min(-dueDays, 14) * 2;
				reasons.push(dueDays === -1 ? 'Overdue 1 day' : 'Overdue ' + (-dueDays) + ' days');
			} else if (dueDays === 0) {
				score += 65;
				reasons.push('Due today');
			} else if (dueDays === 1) {
				score += 40;
				reasons.push('Due tomorrow');
			} else if (dueDays <= 7) {
				score += 28 - dueDays;
				reasons.push('Due in ' + dueDays + ' days');
			} else {
				score += 5;
			}
		}
	}
	if (task.priority === 'high') { score += 25; reasons.push('High priority'); }
	else if (task.priority === 'low') { score -= 8; }

	var ageDays = daysSinceTimestamp(task.createdAt);
	if (ageDays > 0) score += Math.min(ageDays, 10);

	var minutes = effectiveMinutes(task);
	if (minutes > 0 && minutes <= 10) score += 4;

	if (energy === 'low') {
		if (nextOpenStep(task)) score += 12;
		if (task.lowEnergy) score += 8;
	} else if (task.lowEnergy) {
		score += 2;
	}
	return { score: score, reasons: reasons };
}

function rankedOpenEntries(energy) {
	var entries = [];
	DB.tasks.forEach(function (task) {
		if (task.status === 'done') return;
		var result = scoreTask(task, energy);
		if (result.score <= 0) return;
		entries.push({ task: task, score: result.score, reasons: result.reasons });
	});
	entries.sort(function (left, right) {
		if (right.score !== left.score) return right.score - left.score;
		var leftDue = left.task.dueDate || '9999-12-31';
		var rightDue = right.task.dueDate || '9999-12-31';
		if (leftDue !== rightDue) return leftDue < rightDue ? -1 : 1;
		return String(left.task.createdAt) < String(right.task.createdAt) ? -1 : 1;
	});
	return entries;
}

function fitsBudget(task, budget) {
	if (!budget) return true;
	var minutes = effectiveMinutes(task);
	return minutes === 0 || minutes <= budget;
}

function buildCounts() {
	var counts = { open: 0, done: 0, overdue: 0, dueToday: 0, followUpsDue: 0, waiting: 0, quickOpen: 0, area: {} };
	currentAreas().forEach(function (area) { counts.area[area.id] = 0; });
	DB.tasks.forEach(function (task) {
		if (task.status === 'done') { counts.done++; return; }
		counts.open++;
		counts.area[task.area] = (counts.area[task.area] || 0) + 1;
		if (task.area === 'quick') counts.quickOpen++;
		if (task.status === 'waiting') {
			counts.waiting++;
			if (task.followUpDate) {
				var followDays = daysUntil(task.followUpDate);
				if (followDays !== null && followDays <= 0) counts.followUpsDue++;
			}
			return;
		}
		if (task.dueDate) {
			var dueDays = daysUntil(task.dueDate);
			if (dueDays !== null && dueDays < 0) counts.overdue++;
			if (dueDays === 0) counts.dueToday++;
		}
	});
	return counts;
}

/* ── Task creation ─────────────────────────────────────────────────────── */

function createTaskFromInput(raw) {
	if (!raw || typeof raw !== 'object') return null;
	var title = cleanText(raw.title, 300);
	if (!title) return null;
	var area = isAreaId(raw.area) ? raw.area : firstAreaId();
	var status = raw.status === 'waiting' ? 'waiting' : (raw.status === 'done' ? 'done' : 'open');
	var projectId = '';
	if (typeof raw.projectId === 'string' && raw.projectId) projectId = raw.projectId;
	else if (typeof raw.projectName === 'string' && raw.projectName.trim()) projectId = findOrCreateProject(raw.projectName, area);
	var personId = '';
	if (typeof raw.personId === 'string' && raw.personId) personId = raw.personId;
	else if (typeof raw.personName === 'string' && raw.personName.trim()) personId = findOrCreatePerson(raw.personName);
	var task = {
		id: newId('tsk'),
		title: title,
		notes: cleanText(raw.notes, 8000),
		area: area,
		projectId: projectId,
		personId: personId,
		status: status,
		priority: (raw.priority === 'high' || raw.priority === 'low') ? raw.priority : 'normal',
		dueDate: validIsoDate(raw.dueDate) ? raw.dueDate : '',
		followUpDate: validIsoDate(raw.followUpDate) ? raw.followUpDate : '',
		estimateMinutes: clampMinutes(raw.estimateMinutes),
		lowEnergy: !!raw.lowEnergy,
		deliverable: cleanText(raw.deliverable, 300),
		delegateMessage: cleanText(raw.delegateMessage, 2000),
		steps: normalizeSteps(raw.steps),
		createdAt: raw.createdAt || nowIso(),
		updatedAt: nowIso(),
		completedAt: status === 'done' ? (raw.completedAt || nowIso()) : '',
		source: (raw.source === 'ai' || raw.source === 'example') ? raw.source : 'manual',
		sourceApp: cleanText(raw.sourceApp, 60) || 'taskcompass',
		workspaceId: cleanText(raw.workspaceId, 120),
		parentTaskId: cleanText(raw.parentTaskId, 60),
		links: normalizeTaskLinks(raw.links),
		images: normalizeTaskImages(raw.images),
		schemaVersion: 2
	};
	if (task.status === 'waiting' && task.area !== 'delegated' && isAreaId('delegated')) task.area = 'delegated';
	return task;
}

/* Parse quick-capture text:
     "Call the dentist !10"        -> estimate 10 minutes
     "Fix the form #InvoiceApp"    -> project Invoice App (compact name match)
     "Fix the form #Invoice App"   -> project Invoice App (picked whole name with spaces)
     "Prepare posts @Mina"         -> person Mina
   Tokens must start with a letter and stand alone, so "issue #45" stays text. */
function escapeRegExpText(value) {
	return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function parseCaptureText(rawText, areaId) {
	var text = ' ' + String(rawText || '').replace(/\s+/g, ' ').trim() + ' ';
	var estimateMinutes = 0;
	var projectToken = '';
	var personToken = '';

	text = text.replace(/(^|\s)!(\d{1,3})(?=\s)/, function (whole, lead, digits) {
		if (estimateMinutes) return whole;
		estimateMinutes = clampMinutes(Number(digits));
		return lead;
	});
	/* 1) A known app name written whole after # (names may contain spaces). Longest name wins.
	   Only apps of the task's category take part, because names are unique per category. */
	var areaProjects = areaId ? projectsInArea(areaId) : ((DB && Array.isArray(DB.projects)) ? DB.projects : []);
	if (areaProjects.length) {
		var knownProjectNames = areaProjects.map(function (project) { return project.name; })
			.filter(function (name) { return !!name; })
			.sort(function (left, right) { return right.length - left.length; });
		for (var nameIndex = 0; nameIndex < knownProjectNames.length; nameIndex++) {
			var knownName = knownProjectNames[nameIndex];
			var knownPattern = new RegExp('(^|\\s)#' + escapeRegExpText(knownName) + '(?=\\s)', 'i');
			if (knownPattern.test(text)) {
				projectToken = knownName;
				text = text.replace(knownPattern, '$1');
				break;
			}
		}
	}
	/* 2) A single word after # (#Invoice, #InvoiceApp) - resolved by full, compact or first-word name. */
	if (!projectToken) {
		text = text.replace(/(^|\s)#([A-Za-z][A-Za-z0-9_-]{0,39})(?=\s)/, function (whole, lead, token) {
			if (projectToken) return whole;
			projectToken = token;
			return lead;
		});
	}
	text = text.replace(/(^|\s)@([A-Za-z][A-Za-z0-9_-]{0,39})(?=\s)/, function (whole, lead, token) {
		if (personToken) return whole;
		personToken = token;
		return lead;
	});

	var title = text.replace(/\s+/g, ' ').trim();
	if (!title) title = cleanText(rawText, 300);
	return {
		title: title,
		area: isAreaId(areaId) ? areaId : firstAreaId(),
		estimateMinutes: estimateMinutes,
		projectName: projectToken ? resolveProjectToken(projectToken, areaId) : '',
		personName: personToken
	};
}

function compactProjectKey(value) {
	return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

/* Resolve a # token to an existing app inside one category (areaId): exact name,
   compact name (spaces and punctuation removed - #InvoiceApp finds Invoice App)
   or first word (#Invoice). Anything else is returned unchanged so it becomes a
   new app in that category on add. */
function resolveProjectToken(token, areaId) {
	if (!token) return '';
	var lowered = String(token).toLowerCase();
	var compactToken = compactProjectKey(token);
	var exactName = '';
	var compactName = '';
	var firstWordNames = [];
	var candidateProjects = areaId ? projectsInArea(areaId) : DB.projects;
	candidateProjects.forEach(function (project) {
		var projectLower = project.name.toLowerCase();
		if (projectLower === lowered && !exactName) exactName = project.name;
		if (compactToken && !compactName && compactProjectKey(project.name) === compactToken) compactName = project.name;
		if (projectLower.split(/\s+/)[0] === lowered) firstWordNames.push(project.name);
	});
	if (exactName) return exactName;
	if (compactName) return compactName;
	if (firstWordNames.length) return firstWordNames[0];
	return token;
}

function addTask(raw) {
	var task = createTaskFromInput(raw);
	if (!task) return null;
	DB.tasks.unshift(task);
	return task;
}

function addFromCapture() {
	if (isReadOnly) return;
	if (!isAreaId(_captureArea)) _captureArea = firstAreaId();
	var input = el('tc-capture-input');
	if (!input) return;
	var rawText = input.value;
	if (!String(rawText || '').trim()) { input.focus(); return; }
	var parsed = parseCaptureText(rawText, _captureArea);
	if (!parsed.title) { input.focus(); return; }
	var descInput = el('tc-capture-desc');
	var projectInput = el('tc-capture-project');
	var personInput = el('tc-capture-person');
	var dueInput = el('tc-capture-due');
	var estimateSelect = el('tc-capture-estimate');
	var prioritySelect = el('tc-capture-priority');
	var lowEnergyBox = el('tc-capture-low-energy');
	var explicitProject = projectInput ? String(projectInput.value || '').trim() : '';
	var explicitPerson = personInput ? String(personInput.value || '').trim() : '';
	var explicitEstimate = estimateSelect ? clampMinutes(Number(estimateSelect.value)) : 0;
	var explicitPriority = prioritySelect ? String(prioritySelect.value || 'normal') : 'normal';
	var projectCountBefore = DB.projects.length;
	var task = addTask({
		title: parsed.title,
		notes: descInput ? String(descInput.value || '') : '',
		area: _captureArea,
		projectName: explicitProject || parsed.projectName,
		personName: explicitPerson || parsed.personName,
		dueDate: dueInput && validIsoDate(dueInput.value) ? dueInput.value : '',
		estimateMinutes: explicitEstimate || parsed.estimateMinutes,
		priority: explicitPriority,
		lowEnergy: !!(lowEnergyBox && lowEnergyBox.checked)
	});
	if (!task) return;
	var newProjectName = (task.projectId && DB.projects.length > projectCountBefore) ? projectNameOf(task.projectId) : '';
	input.value = '';
	if (descInput) descInput.value = '';
	if (projectInput) projectInput.value = '';
	if (personInput) personInput.value = '';
	if (dueInput) dueInput.value = '';
	if (estimateSelect) estimateSelect.value = '0';
	if (prioritySelect) prioritySelect.value = 'normal';
	if (lowEnergyBox) lowEnergyBox.checked = false;
	closeAppSuggestions();
	persist();
	renderAll();
	setCaptureStatus('Added to ' + areaLabel(task.area) + (newProjectName ? ' - new app: ' + newProjectName : ''));
	if (newProjectName) notify('New app added: ' + newProjectName + ' - rename it in Settings if you like', 'info');
	input.focus();
}

function setCaptureStatus(message) {
	var node = el('tc-capture-status');
	if (!node) return;
	node.textContent = message || '';
	if (_captureStatusTimer) clearTimeout(_captureStatusTimer);
	if (message) {
		_captureStatusTimer = setTimeout(function () {
			var fresh = el('tc-capture-status');
			if (fresh) fresh.textContent = '';
		}, 2600);
	}
}

function openAddPanel() {
	if (isReadOnly) return;
	if (_openTaskId) closeDrawer(true);
	_addPanelOpen = true;
	var panel = el('tc-add-panel');
	var overlay = el('tc-add-overlay');
	var opener = el('tc-add-open');
	if (panel) { panel.classList.add('is-open'); panel.setAttribute('aria-hidden', 'false'); }
	if (overlay) overlay.classList.add('is-open');
	if (opener) opener.setAttribute('aria-expanded', 'true');
	renderCapture();
	closeAppSuggestions();
	var input = el('tc-capture-input');
	if (input) input.focus();
}

function closeAddPanel(silent) {
	var wasOpen = _addPanelOpen;
	_addPanelOpen = false;
	closeAppSuggestions();
	var panel = el('tc-add-panel');
	var overlay = el('tc-add-overlay');
	var opener = el('tc-add-open');
	if (panel) { panel.classList.remove('is-open'); panel.setAttribute('aria-hidden', 'true'); }
	if (overlay) overlay.classList.remove('is-open');
	if (opener) opener.setAttribute('aria-expanded', 'false');
	if (wasOpen && !silent && opener && opener.focus) opener.focus();
}

/* ── Smart # app suggestions in the Add task title ─────────────────────── */

function hashTokenContext(input) {
	if (!input) return null;
	var value = String(input.value || '');
	var caret = (typeof input.selectionStart === 'number') ? input.selectionStart : value.length;
	var before = value.slice(0, caret);
	var hashIndex = before.lastIndexOf('#');
	if (hashIndex === -1) return null;
	if (hashIndex > 0 && !/\s/.test(before.charAt(hashIndex - 1))) return null;
	var fragment = before.slice(hashIndex + 1);
	if (fragment && !/^[A-Za-z][A-Za-z0-9_-]*$/.test(fragment)) return null;
	return { start: hashIndex, end: caret, query: fragment };
}
function closeAppSuggestions() {
	_appSuggestionOpen = false;
	_appSuggestionItems = [];
	_appSuggestionIndex = -1;
	_appSuggestionContext = null;
	var host = el('tc-capture-app-suggestions');
	if (host) { host.hidden = true; host.innerHTML = ''; }
	var input = el('tc-capture-input');
	if (input && input.setAttribute) input.setAttribute('aria-expanded', 'false');
}
function appSuggestionRank(project, queryLower, queryKey) {
	if (!queryKey) return 0;
	var projectKey = compactProjectKey(project.name);
	var projectLower = String(project.name || '').toLowerCase();
	if (projectKey.indexOf(queryKey) === 0) return 0;
	if (projectLower.indexOf(queryLower) === 0) return 1;
	var words = projectLower.split(/\s+/);
	for (var i = 0; i < words.length; i++) if (words[i].indexOf(queryLower) === 0) return 2;
	if (projectLower.indexOf(queryLower) !== -1) return 3;
	return -1;
}
function appSuggestionRowHtml(project, index) {
	var group = appGroupById(project.groupId);
	return '<button type="button" class="tc-suggest-item' + (index === _appSuggestionIndex ? ' is-active' : '') + '" role="option" aria-selected="' + (index === _appSuggestionIndex ? 'true' : 'false') + '" data-action="pick-app-suggestion" data-project-id="' + esc(project.id) + '">'
		+ '<span class="tc-suggest-name">#' + esc(project.name) + '</span>'
		+ '<span class="tc-suggest-meta">' + esc(group ? group.name : 'No group') + '</span>'
		+ '</button>';
}
function refreshAppSuggestions() {
	var input = el('tc-capture-input');
	var host = el('tc-capture-app-suggestions');
	if (!input || !host) return;
	var context = hashTokenContext(input);
	if (!context || isReadOnly || !_addPanelOpen) { closeAppSuggestions(); return; }
	var query = context.query || '';
	var queryLower = query.toLowerCase();
	var queryKey = compactProjectKey(query);
	var matches = [];
	projectsInArea(_captureArea).forEach(function (project) {
		var rank = appSuggestionRank(project, queryLower, queryKey);
		if (rank >= 0) matches.push({ project: project, rank: rank });
	});
	matches.sort(function (left, right) {
		if (left.rank !== right.rank) return left.rank - right.rank;
		var leftName = left.project.name.toLowerCase();
		var rightName = right.project.name.toLowerCase();
		return leftName < rightName ? -1 : (leftName > rightName ? 1 : 0);
	});
	var visibleProjects = matches.slice(0, 8).map(function (entry) { return entry.project; });
	_appSuggestionOpen = true;
	_appSuggestionItems = visibleProjects;
	_appSuggestionIndex = visibleProjects.length ? 0 : -1;
	_appSuggestionContext = context;
	host.hidden = false;
	if (input.setAttribute) input.setAttribute('aria-expanded', 'true');
	if (!visibleProjects.length) {
		var emptyListHint = _captureArea === 'apps'
			? 'No apps yet - type a name like <strong>#InvoiceApp</strong>; it becomes a new app when the task is added.'
			: 'No apps in ' + esc(areaLabel(_captureArea)) + ' yet - type a name like <strong>#InvoiceApp</strong>; it becomes a new app when the task is added.';
		host.innerHTML = query
			? '<div class="tc-suggest-empty">No app matches <strong>#' + esc(query) + '</strong> - a new app will be added when the task is added.</div>'
			: '<div class="tc-suggest-empty">' + emptyListHint + '</div>';
		return;
	}
	var html = visibleProjects.map(function (project, index) { return appSuggestionRowHtml(project, index); }).join('');
	if (matches.length > visibleProjects.length) {
		var hiddenCount = matches.length - visibleProjects.length;
		html += '<div class="tc-suggest-more">' + hiddenCount + ' more app' + (hiddenCount === 1 ? '' : 's') + ' - keep typing to narrow</div>';
	}
	host.innerHTML = html;
}
function moveAppSuggestion(delta) {
	if (!_appSuggestionOpen || !_appSuggestionItems.length) return;
	var count = _appSuggestionItems.length;
	_appSuggestionIndex = ((_appSuggestionIndex + delta) % count + count) % count;
	var host = el('tc-capture-app-suggestions');
	if (!host) return;
	var rows = host.querySelectorAll('.tc-suggest-item');
	for (var index = 0; index < rows.length; index++) {
		var isActive = index === _appSuggestionIndex;
		rows[index].className = 'tc-suggest-item' + (isActive ? ' is-active' : '');
		rows[index].setAttribute('aria-selected', isActive ? 'true' : 'false');
	}
}
function pickAppSuggestion(projectId) {
	var project = null;
	_appSuggestionItems.forEach(function (entry) { if (entry.id === projectId) project = entry; });
	if (!project) project = projectById(projectId);
	var context = _appSuggestionContext;
	var input = el('tc-capture-input');
	if (!project || !context || !input) { closeAppSuggestions(); return; }
	var value = String(input.value || '');
	var insertion = '#' + project.name + ' ';
	input.value = value.slice(0, context.start) + insertion + value.slice(context.end);
	var caret = context.start + insertion.length;
	try { input.setSelectionRange(caret, caret); } catch (error) { /* ignore */ }
	closeAppSuggestions();
	input.focus();
}
function handleCaptureInputKeydown(event) {
	if (event.key === 'ArrowDown' && _appSuggestionOpen && _appSuggestionItems.length) {
		event.preventDefault();
		event.stopPropagation();
		moveAppSuggestion(1);
		return;
	}
	if (event.key === 'ArrowUp' && _appSuggestionOpen && _appSuggestionItems.length) {
		event.preventDefault();
		event.stopPropagation();
		moveAppSuggestion(-1);
		return;
	}
	if (event.key === 'Escape' && _appSuggestionOpen) {
		event.preventDefault();
		if (event.stopPropagation) event.stopPropagation();
		closeAppSuggestions();
		return;
	}
	if ((event.key === 'Enter' || event.key === 'Tab') && !event.shiftKey) {
		if (_appSuggestionOpen && _appSuggestionItems.length && _appSuggestionIndex >= 0) {
			event.preventDefault();
			if (event.stopPropagation) event.stopPropagation();
			pickAppSuggestion(_appSuggestionItems[_appSuggestionIndex].id);
			return;
		}
		if (event.key === 'Enter') { event.preventDefault(); addFromCapture(); }
	}
}


/* ── Task mutations ────────────────────────────────────────────────────── */

function completeTask(taskId) {
	if (isReadOnly) return;
	var task = taskById(taskId);
	if (!task || task.status === 'done') return;
	task.status = 'done';
	task.completedAt = nowIso();
	task.updatedAt = nowIso();
	persist();
	renderAll();
	notify('Done: ' + task.title.slice(0, 60), 'success');
}

function reopenTask(taskId) {
	if (isReadOnly) return;
	var task = taskById(taskId);
	if (!task) return;
	task.status = 'open';
	task.completedAt = '';
	task.updatedAt = nowIso();
	persist();
	renderAll();
}

function completeNextStep(taskId) {
	if (isReadOnly) return;
	var task = taskById(taskId);
	if (!task) return;
	if (task.status === 'done') return;
	var next = nextOpenStep(task);
	if (!next) { completeTask(taskId); return; }
	next.done = true;
	task.updatedAt = nowIso();
	var finishedAll = true;
	task.steps.forEach(function (step) { if (!step.done) finishedAll = false; });
	if (finishedAll) {
		task.status = 'done';
		task.completedAt = nowIso();
		notify('Last step done - task completed: ' + task.title.slice(0, 50), 'success');
	} else {
		notify('Step done: ' + next.text.slice(0, 60), 'success');
	}
	persist();
	renderAll();
}

function toggleStep(taskId, stepId) {
	if (isReadOnly) return;
	var task = taskById(taskId);
	if (!task) return;
	var step = findStep(task, stepId);
	if (!step) return;
	step.done = !step.done;
	task.updatedAt = nowIso();
	var allDone = task.steps.length > 0;
	task.steps.forEach(function (entry) { if (!entry.done) allDone = false; });
	if (allDone && task.status !== 'done') {
		task.status = 'done';
		task.completedAt = nowIso();
		notify('All steps done - task completed', 'success');
	} else if (!step.done && task.status === 'done') {
		task.status = 'open';
		task.completedAt = '';
	}
	persist();
	renderAll();
}

function removeStep(taskId, stepId) {
	if (isReadOnly) return;
	var task = taskById(taskId);
	if (!task) return;
	task.steps = task.steps.filter(function (step) { return step.id !== stepId; });
	task.updatedAt = nowIso();
	persist();
	renderDrawer();
}

function addStepFromInput() {
	if (isReadOnly) return;
	var input = el('tc-step-new');
	if (!input) return;
	var text = cleanText(input.value, 300);
	if (!text) { input.focus(); return; }
	var task = taskById(_openTaskId);
	if (!task) return;
	if (task.steps.length >= 30) { notify('A task can have at most 30 steps', 'info'); return; }
	task.steps.push({ id: newId('stp'), text: text, done: false, minutes: 0 });
	task.updatedAt = nowIso();
	persist();
	renderDrawer();
	var freshInput = el('tc-step-new');
	if (freshInput) freshInput.focus();
}

function deleteTask(taskId) {
	if (isReadOnly) return;
	var index = -1;
	for (var i = 0; i < DB.tasks.length; i++) if (DB.tasks[i].id === taskId) { index = i; break; }
	if (index === -1) return;
	var removed = DB.tasks.splice(index, 1)[0];
	if (_openTaskId === taskId) closeDrawer(true);
	persist(true);
	renderAll();
	notify('Deleted: ' + (removed ? removed.title.slice(0, 50) : 'task'), 'info');
}

function focusDrawerTitle() {
	try {
		var input = document.querySelector('.tc-drawer-title');
		if (input) { input.focus(); if (input.select) input.select(); }
	} catch (error) { /* focus unavailable */ }
}

/* Duplicate a task as a fresh, editable copy: new task and step/image ids,
   status open, steps unticked, the " (copy)" title selected in the editor. */
function duplicateTask(taskId) {
	if (isReadOnly) return;
	var original = taskById(taskId);
	if (!original) return;
	var suffix = ' (copy)';
	var baseTitle = String(original.title || 'Task');
	var copyTitle = (baseTitle.length + suffix.length <= 300) ? baseTitle + suffix : baseTitle.slice(0, 300 - suffix.length) + suffix;
	var copiedSteps = (original.steps || []).map(function (step) {
		return { id: newId('stp'), text: step.text, done: false, minutes: step.minutes || 0 };
	});
	var copiedLinks = (original.links || []).map(function (link) {
		return { objectType: link.objectType, objectId: link.objectId, role: link.role };
	});
	var copiedImages = (original.images || []).map(function (image) {
		return { id: newId('img'), name: image.name, url: image.url, size: image.size, type: image.type, addedAt: nowIso() };
	});
	var copy = createTaskFromInput({
		title: copyTitle,
		notes: original.notes,
		area: original.area,
		projectId: original.projectId,
		personId: original.personId,
		status: 'open',
		priority: original.priority,
		dueDate: original.dueDate,
		followUpDate: original.followUpDate,
		estimateMinutes: original.estimateMinutes,
		lowEnergy: original.lowEnergy,
		deliverable: original.deliverable,
		delegateMessage: original.delegateMessage,
		steps: copiedSteps,
		links: copiedLinks,
		images: copiedImages,
		sourceApp: original.sourceApp,
		workspaceId: original.workspaceId
	});
	if (!copy) return;
	DB.tasks.unshift(copy);
	persist();
	renderAll();
	openTask(copy.id);
	focusDrawerTitle();
	notify('Task duplicated - edit the copy', 'success');
}

function twoStepConfirm(button, armedLabel, onConfirm) {
	if (!button) return;
	if (button.getAttribute('data-armed') === '1') {
		button.removeAttribute('data-armed');
		onConfirm();
		return;
	}
	button.setAttribute('data-armed', '1');
	var originalHtml = button.innerHTML;
	button.textContent = armedLabel;
	setTimeout(function () {
		if (button.getAttribute('data-armed') === '1') {
			button.removeAttribute('data-armed');
			button.innerHTML = originalHtml;
		}
	}, 4000);
}

/* ── Example data ──────────────────────────────────────────────────────── */

function buildExampleTasks() {
	var today = todayIso();
	var now = Date.now();
	function createdAt(daysAgo) { return new Date(now - daysAgo * 86400000).toISOString(); }
	return [
		{ title: 'Buy a new laptop charger', area: 'quick', estimateMinutes: 5, priority: 'normal', createdAt: createdAt(2), source: 'example' },
		{ title: 'Call the dentist to book a check-up', area: 'quick', estimateMinutes: 10, priority: 'normal', dueDate: addDaysIso(today, 2), createdAt: createdAt(1), source: 'example' },
		{ title: 'Reply to the school email about the trip form', area: 'quick', estimateMinutes: 10, priority: 'normal', dueDate: today, createdAt: createdAt(1), source: 'example' },
		{ title: 'Back up the phone photos to cloud storage', area: 'quick', estimateMinutes: 15, priority: 'low', createdAt: createdAt(5), source: 'example' },
		{ title: 'Fix the booking form dropdown for Sarah', area: 'requests', personName: 'Sarah', dueDate: today, estimateMinutes: 60, priority: 'high', createdAt: createdAt(3), source: 'example',
		  notes: 'The dropdown closes before a value can be picked. Sarah needs it working for tomorrow morning.',
		  steps: ['Reproduce the bug on the booking page', 'Find the change that broke the dropdown', 'Fix the dropdown and test on mobile', 'Tell Sarah it is fixed'] },
		{ title: 'Export the March invoices for the accountant', area: 'requests', personName: 'Daniel', dueDate: addDaysIso(today, 2), estimateMinutes: 30, createdAt: createdAt(2), source: 'example',
		  steps: ['Check every March invoice is marked paid', 'Export the PDF bundle', 'Send the bundle to Daniel'] },
		{ title: 'Add CSV export to the invoices list', area: 'apps', projectName: 'Invoice App', dueDate: today, estimateMinutes: 120, priority: 'high', createdAt: createdAt(4), source: 'example',
		  steps: ['Add the export button to the toolbar', 'Build the CSV rows from the invoice list', 'Download the file with the right name', 'Test with 50 invoices and an empty list'] },
		{ title: 'Check the layout on a 390px phone screen', area: 'apps', projectName: 'Task Compass', estimateMinutes: 45, lowEnergy: true, createdAt: createdAt(1), source: 'example',
		  steps: ['Open the app at 390px wide', 'Fix anything that overflows', 'Check the Add task panel and the task editor again'] },
		{ title: 'Prepare 3 social posts for the launch', area: 'delegated', personName: 'Mina', status: 'waiting', followUpDate: today, estimateMinutes: 30, createdAt: createdAt(2), source: 'example',
		  steps: ['Pick 3 screenshots from the app', 'Write a short caption for each post', 'Schedule the posts for next week'],
		  delegateMessage: 'Hi Mina,\n\nCould you prepare 3 short social posts for the launch?\n\nSteps:\n1. Pick 3 screenshots from the app\n2. Write a short caption for each post\n3. Schedule the posts for next week\n\nFriendly, simple tone please. Thanks!' },
		{ title: 'Write the landing page headline and benefits', area: 'marketing', projectName: 'Website', estimateMinutes: 30, lowEnergy: true, createdAt: createdAt(2), source: 'example',
		  steps: ['Write 3 headline options', 'List the 3 strongest benefits', 'Pick one headline and tighten the copy'] },
		{ title: 'Record a 60-second demo video of the app', area: 'marketing', projectName: 'Demo videos', estimateMinutes: 60, createdAt: createdAt(3), source: 'example',
		  steps: ['Write the 4 lines of the script', 'Record the screen while following the script', 'Trim the start and the end'] }
	];
}

function loadExampleData() {
	if (isReadOnly) return;
	var examples = buildExampleTasks();
	var added = 0;
	examples.forEach(function (raw) { if (addTask(raw)) added++; });
	/* Sample groups in two categories show the Category > group > app tree. */
	if (isAreaId('apps')) {
		var exampleGroupId = ensureAppGroup(DB, 'My apps', 'apps');
		if (exampleGroupId) {
			DB.projects.forEach(function (project) {
				if (!project.groupId && projectAreaIdOf(project) === 'apps' && (project.name === 'Invoice App' || project.name === 'Task Compass')) project.groupId = exampleGroupId;
			});
		}
	}
	if (isAreaId('marketing')) {
		var launchGroupId = ensureAppGroup(DB, 'Launch', 'marketing');
		if (launchGroupId) {
			DB.projects.forEach(function (project) {
				if (!project.groupId && projectAreaIdOf(project) === 'marketing' && (project.name === 'Website' || project.name === 'Demo videos')) project.groupId = launchGroupId;
			});
		}
	}
	DB.ui.view = 'focus';
	persist(true);
	renderAll();
	notify(added + ' example tasks added - explore the Focus view', 'success');
}

/* ── Rendering · header, capture, nav ──────────────────────────────────── */

function aiReady() {
	if (typeof tool.requestAI !== 'function') return false;
	return tool.param('allowAi', '') === 'yes';
}
function notifyAiOff() {
	notify('AI is off for this field. Set the "Enable AI Prompt Relay" parameter (allowAi) to yes to use the AI guide.', 'warning');
}

function getUserSafe() {
	try { return typeof tool.getUser === 'function' ? tool.getUser() : null; } catch (error) { return null; }
}
function userDisplayName() {
	if (DB && DB.profile && DB.profile.displayName) return DB.profile.displayName;
	if (_user) {
		if (_user.name) return String(_user.name);
		var combined = ((_user.firstName || '') + ' ' + (_user.lastName || '')).trim();
		if (combined) return combined;
	}
	return '';
}
function greetingText() {
	var hour = new Date().getHours();
	var part = hour < 12 ? 'Good morning' : (hour < 18 ? 'Good afternoon' : 'Good evening');
	var name = userDisplayName().split(' ')[0];
	return part + (name ? ', ' + name : '');
}

function renderHeader() {
	var aiPill = el('tc-ai-pill');
	if (aiPill) {
		if (_aiBusy) { aiPill.textContent = 'AI working…'; aiPill.className = 'tc-ai-pill is-busy'; aiPill.title = 'Waiting for the AI reply'; }
		else if (aiReady()) { aiPill.textContent = 'AI ready'; aiPill.className = 'tc-ai-pill is-ready'; aiPill.title = 'The AI guide is available (allowAi = yes)'; }
		else { aiPill.textContent = 'AI off'; aiPill.className = 'tc-ai-pill is-off'; aiPill.title = 'Set the field parameter "Enable AI Prompt Relay" (allowAi) to yes to use the AI guide.'; }
	}
	var chip = el('tc-user-chip');
	if (chip) {
		var display = userDisplayName();
		chip.textContent = display || (_noIdentity ? 'CMS session' : '');
		chip.title = display ? 'Signed in' : '';
	}
}

function capturePlaceholderFor(areaId) {
	return areaPlaceholderText(areaDef(areaId));
}

function renderCapture() {
	var input = el('tc-capture-input');
	if (!isAreaId(_captureArea)) _captureArea = firstAreaId();
	if (input) input.placeholder = capturePlaceholderFor(_captureArea);
	var currentArea = areaDef(_captureArea);
	var areaHint = el('tc-capture-area-hint');
	if (areaHint) areaHint.textContent = areaHintText(currentArea);
	var projectLabel = el('tc-capture-project-label');
	if (projectLabel) projectLabel.textContent = currentArea.projectLabel;
	var personLabel = el('tc-capture-person-label');
	if (personLabel) personLabel.textContent = currentArea.personLabel;
	var pillsHost = el('tc-capture-areas');
	if (pillsHost) {
		pillsHost.innerHTML = currentAreas().map(function (area) {
			var active = area.id === _captureArea;
			return '<button type="button" class="tc-pill' + (active ? ' is-active' : '') + '" data-action="capture-area" data-area="' + area.id + '" aria-pressed="' + (active ? 'true' : 'false') + '">' + esc(area.label) + '</button>';
		}).join('');
	}
	var estimateSelect = el('tc-capture-estimate');
	if (estimateSelect && !estimateSelect.innerHTML) {
		estimateSelect.innerHTML = ESTIMATE_OPTIONS.map(function (minutes) {
			return '<option value="' + minutes + '">' + esc(minutes ? formatMinutes(minutes) : 'Not set') + '</option>';
		}).join('');
		estimateSelect.value = '0';
	}
	var prioritySelect = el('tc-capture-priority');
	if (prioritySelect && !prioritySelect.innerHTML) {
		prioritySelect.innerHTML = PRIORITY_OPTIONS.map(function (option) {
			return '<option value="' + option.value + '">' + esc(option.label) + '</option>';
		}).join('');
		prioritySelect.value = 'normal';
	}
	if (DB && Array.isArray(DB.projects)) {
		var projectList = el('tc-add-project-options');
		if (projectList) projectList.innerHTML = orderedProjectsForArea(_captureArea).map(function (project) { return '<option value="' + esc(project.name) + '"></option>'; }).join('');
	}
	if (DB && Array.isArray(DB.people)) {
		var personList = el('tc-add-person-options');
		if (personList) personList.innerHTML = DB.people.map(function (person) { return '<option value="' + esc(person.name) + '"></option>'; }).join('');
	}
}

function navItemHtml(viewId, label, icon, count, activeView) {
	return '<button type="button" class="tc-nav-item' + (viewId === activeView ? ' is-active' : '') + '" data-action="nav" data-view="' + viewId + '">'
		+ '<span class="tc-nav-ico">' + iconSvg(icon) + '</span>'
		+ '<span class="tc-nav-label">' + esc(label) + '</span>'
		+ (count ? '<span class="tc-nav-count">' + count + '</span>' : '')
		+ '</button>';
}

function navGroupItemHtml(group, activeGroupId) {
	return '<button type="button" class="tc-nav-subitem' + (group.id === activeGroupId ? ' is-active' : '') + '" data-action="nav-group" data-group-id="' + esc(group.id) + '">'
		+ '<span class="tc-nav-sublabel">' + esc(group.name) + '</span>'
		+ '<span class="tc-nav-subcount">' + appCountForGroup(group.id) + '</span>'
		+ '</button>';
}

function renderNav() {
	var host = el('tc-nav');
	if (!host) return;
	var counts = buildCounts();
	var activeView = DB.ui.view;
	var activeGroupId = (isAreaId(activeView) && DB.ui.groupFilter && DB.ui.groupFilter !== '__none__') ? DB.ui.groupFilter : '';
	var html = '';
	html += navItemHtml('focus', 'Focus', 'compass', 0, activeView);
	html += '<div class="tc-nav-group">Categories</div>';
	currentAreas().forEach(function (area) {
		html += navItemHtml(area.id, area.label, area.icon, counts.area[area.id] || 0, activeView);
		/* Left menu shows categories and their app groups only - apps are reached from the category board. */
		appGroupsForArea(area.id).forEach(function (group) {
			html += navGroupItemHtml(group, activeGroupId);
		});
	});
	html += '<div class="tc-nav-group">More</div>';
	html += navItemHtml('all', 'All tasks', 'list', counts.open, activeView);
	html += navItemHtml('done', 'Done', 'check', counts.done, activeView);
	html += navItemHtml('settings', 'Settings', 'settings', 0, activeView);
	host.innerHTML = html;
}

function renderViews() {
	var view = DB.ui.view;
	try { document.body.classList.toggle('tc-viewing-apps', view === 'apps'); } catch (error) { /* ignore */ }
	var focusView = el('tc-view-focus');
	var tasksView = el('tc-view-tasks');
	var doneView = el('tc-view-done');
	var settingsView = el('tc-view-settings');
	if (focusView) focusView.hidden = view !== 'focus';
	if (tasksView) tasksView.hidden = !(view === 'all' || isAreaId(view));
	if (doneView) doneView.hidden = view !== 'done';
	if (settingsView) settingsView.hidden = view !== 'settings';

	if (view === 'focus') renderFocusView();
	else if (view === 'all' || isAreaId(view)) renderTasksView(view);
	else if (view === 'done') renderDoneView();
	else if (view === 'settings') renderSettingsView();
}

function renderAll() {
	if (!DB) return;
	renderHeader();
	renderStoreState();
	renderCapture();
	renderNav();
	renderViews();
	renderDrawer();
	try { if (typeof tool.resize === 'function') tool.resize(); } catch (error) { /* not available */ }
}

/* ── Focus view ────────────────────────────────────────────────────────── */

function renderFocusView() {
	var counts = buildCounts();
	var greeting = el('tc-greeting');
	if (greeting) greeting.textContent = greetingText();
	var sub = new Date().toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' });
	if (counts.open) sub += ' · ' + counts.open + ' open task' + (counts.open === 1 ? '' : 's') + ' across your areas';
	else if (counts.done) sub += ' · nothing open right now';
	var subNode = el('tc-focus-sub');
	if (subNode) subNode.textContent = sub;
	var loadingTasks = _store.mode === 'objects' && _store.loading;
	var isEmpty = DB.tasks.length === 0 && !loadingTasks;
	var welcome = el('tc-welcome');
	var focusBody = el('tc-focus-body');
	if (welcome) welcome.hidden = !isEmpty;
	if (focusBody) focusBody.hidden = isEmpty || loadingTasks;
	if (isEmpty || loadingTasks) return;

	renderStats(counts);
	renderTimeChips();
	renderEnergyChips();
	updateGuideButton();
	renderGuideResult();
	renderDoNow();
	renderQuickWins();
	renderWaiting(counts);
}

function renderStats(counts) {
	var host = el('tc-focus-stats');
	if (!host) return;
	var items = [
		{ label: 'Overdue', value: counts.overdue, tone: counts.overdue ? 'is-danger' : '' },
		{ label: 'Due today', value: counts.dueToday, tone: counts.dueToday ? 'is-warn' : '' },
		{ label: 'Follow-ups due', value: counts.followUpsDue, tone: counts.followUpsDue ? 'is-warn' : '' },
		{ label: 'Open tasks', value: counts.open, tone: counts.open ? 'is-info' : '' }
	];
	host.innerHTML = items.map(function (item) {
		return '<div class="tc-stat ' + item.tone + '"><div class="tc-stat-value">' + item.value + '</div><div class="tc-stat-label">' + esc(item.label) + '</div></div>';
	}).join('');
}

function renderTimeChips() {
	var host = el('tc-time-chips');
	if (!host) return;
	var current = Number(DB.ui.timeBudget) || 0;
	host.innerHTML = TIME_OPTIONS.map(function (option) {
		return '<button type="button" class="tc-chip-btn' + (option.value === current ? ' is-active' : '') + '" data-action="time-budget" data-minutes="' + option.value + '">' + esc(option.label) + '</button>';
	}).join('');
}

function renderEnergyChips() {
	var host = el('tc-energy-chips');
	if (!host) return;
	var current = DB.ui.energy === 'low' ? 'low' : 'normal';
	host.innerHTML = ENERGY_OPTIONS.map(function (option) {
		return '<button type="button" class="tc-chip-btn' + (option.value === current ? ' is-active' : '') + '" data-action="energy" data-energy="' + option.value + '">' + esc(option.label) + '</button>';
	}).join('');
}

function updateGuideButton() {
	var button = el('tc-guide-run');
	if (!button) return;
	button.disabled = _aiBusy || isReadOnly;
	button.textContent = _aiBusy ? 'Thinking…' : 'Guide me';
}

function renderGuideResult() {
	var host = el('tc-guide-result');
	if (!host) return;
	if (_aiBusy) {
		host.innerHTML = '<div class="tc-guide-thinking"><span class="tc-spinner"></span> Looking at everything on your plate…</div>';
		return;
	}
	var guide = DB.guide;
	if (!guide || !guide.generatedAt) { host.innerHTML = ''; return; }

	var html = '<div class="tc-guide-block">';
	if (guide.invalid) {
		html += '<p class="tc-guide-invalid">The AI reply could not be read as a plan. Try again, or read the raw reply:</p><pre class="tc-guide-raw">' + esc(guide.rawText || '') + '</pre></div>';
		host.innerHTML = html;
		return;
	}
	html += '<div class="tc-guide-meta">Plan from ' + esc(formatDateTime(guide.generatedAt))
		+ (guide.timeBudget ? ' · ' + esc(formatMinutes(guide.timeBudget)) + ' available' : '')
		+ (guide.energy === 'low' ? ' · low energy' : '') + '</div>';
	if (guide.intro) html += '<p class="tc-guide-intro">' + esc(guide.intro) + '</p>';

	var rendered = 0;
	if (guide.picks && guide.picks.length) {
		var picksHtml = '';
		guide.picks.forEach(function (pick, index) {
			var task = taskById(pick.taskId);
			if (!task) return;
			rendered++;
			picksHtml += '<div class="tc-guide-pick">'
				+ '<span class="tc-guide-pick-num">' + (index + 1) + '</span>'
				+ '<div class="tc-guide-pick-body">'
				+ '<div class="tc-guide-pick-title">' + esc(task.title) + '</div>'
				+ (pick.nextAction ? '<div class="tc-guide-pick-action">' + esc(pick.nextAction) + '</div>' : '')
				+ '<div class="tc-guide-pick-why">' + esc(pick.reason || '') + (pick.minutes ? (pick.reason ? ' · ' : '') + 'about ' + esc(formatMinutes(pick.minutes)) : '') + '</div>'
				+ '</div>'
				+ '<div class="tc-guide-pick-actions">'
				+ '<button type="button" class="tc-btn tc-btn-sm" data-action="open-task" data-task-id="' + esc(task.id) + '">Open</button>'
				+ (task.status === 'done' ? '' : '<button type="button" class="tc-btn tc-btn-sm tc-btn-ok" data-action="complete-task" data-task-id="' + esc(task.id) + '">Done</button>')
				+ '</div></div>';
		});
		if (picksHtml) html += '<div class="tc-guide-picks">' + picksHtml + '</div>';
	}
	if (!rendered) html += '<p class="tc-empty">The picked tasks are no longer on your list. Run "Guide me" again.</p>';

	if (guide.later && guide.later.length) {
		var laterParts = [];
		guide.later.forEach(function (entry) {
			var laterTask = taskById(entry.taskId);
			if (!laterTask) return;
			laterParts.push(esc(laterTask.title) + (entry.reason ? ' (' + esc(entry.reason) + ')' : ''));
		});
		if (laterParts.length) html += '<div class="tc-guide-later"><strong>Not now:</strong> ' + laterParts.join(' · ') + '</div>';
	}
	if (guide.tip) html += '<p class="tc-guide-tip">Tip: ' + esc(guide.tip) + '</p>';
	html += '</div>';
	host.innerHTML = html;
}

function actionCardHtml(entry) {
	var task = entry.task;
	var next = nextOpenStep(task);
	var due = dueInfo(task);
	var minutes = effectiveMinutes(task);
	var reasons = entry.reasons.slice(0, 2).join(' · ');
	var html = '<div class="tc-action" data-task-id="' + esc(task.id) + '">';
	html += '<div class="tc-action-top">'
		+ '<span class="tc-area-badge tc-area-' + esc(task.area) + '">' + esc(areaLabel(task.area)) + '</span>'
		+ (task.priority === 'high' ? '<span class="tc-chip tc-chip-high">High</span>' : '')
		+ (task.lowEnergy ? '<span class="tc-chip tc-chip-low">Low energy</span>' : '')
		+ (due ? '<span class="tc-chip tc-chip-' + due.tone + '">' + esc(due.label) + '</span>' : '')
		+ (minutes ? '<span class="tc-chip">' + esc(formatMinutes(minutes)) + '</span>' : '')
		+ '</div>';
	html += '<button type="button" class="tc-action-title" data-action="open-task" data-task-id="' + esc(task.id) + '">' + esc(task.title) + '</button>';
	if (next) {
		html += '<div class="tc-action-next"><span class="tc-next-label">Next step:</span> ' + esc(next.text)
			+ ' <span class="tc-muted">(' + stepProgress(task).done + '/' + task.steps.length + ')</span></div>';
	}
	if (reasons) html += '<div class="tc-action-why">' + esc(reasons) + '</div>';
	html += '<div class="tc-action-buttons">';
	if (next) html += '<button type="button" class="tc-btn tc-btn-primary tc-btn-sm" data-action="complete-next-step" data-task-id="' + esc(task.id) + '">Done, next step</button>';
	html += '<button type="button" class="tc-btn tc-btn-sm" data-action="complete-task" data-task-id="' + esc(task.id) + '">' + (next ? 'Finish task' : 'Mark done') + '</button>';
	html += '</div></div>';
	return html;
}

function renderDoNow() {
	var host = el('tc-do-now');
	var subNode = el('tc-do-now-sub');
	if (!host) return;
	var budget = Number(DB.ui.timeBudget) || 0;
	var energy = DB.ui.energy === 'low' ? 'low' : 'normal';
	var entries = rankedOpenEntries(energy).filter(function (entry) { return fitsBudget(entry.task, budget); });
	var sub = budget ? 'Best actions that fit in ' + formatMinutes(budget) : 'The best next actions across everything on your plate';
	if (energy === 'low') sub += ' · low-energy picks first';
	if (subNode) subNode.textContent = sub;
	if (!entries.length) {
		host.innerHTML = budget
			? '<p class="tc-empty">Nothing fits in ' + esc(formatMinutes(budget)) + '. Pick "Any time", or add a small quick task.</p>'
			: '<p class="tc-empty">Nothing is open right now. Add a task to get started.</p>';
		return;
	}
	host.innerHTML = entries.slice(0, 5).map(actionCardHtml).join('');
}

function renderQuickWins() {
	var host = el('tc-quickwins-list');
	var subNode = el('tc-quickwins-sub');
	if (!host) return;
	var quick = DB.tasks.filter(function (task) { return task.area === 'quick' && task.status !== 'done'; });
	quick.sort(function (left, right) {
		var leftMinutes = effectiveMinutes(left) || 9999;
		var rightMinutes = effectiveMinutes(right) || 9999;
		if (leftMinutes !== rightMinutes) return leftMinutes - rightMinutes;
		return scoreTask(right, 'normal').score - scoreTask(left, 'normal').score;
	});
	if (subNode) subNode.textContent = quick.length ? quick.length + ' small task' + (quick.length === 1 ? '' : 's') + ' to do in a gap' : 'No quick wins yet';
	host.innerHTML = quick.length
		? quick.slice(0, 5).map(function (task) { return taskRowHtml(task, { hideArea: true }); }).join('')
		: '<p class="tc-empty">Small personal tasks land here so you can do them while waiting.</p>';
}

function waitingItemHtml(task) {
	var person = personNameOf(task.personId) || 'Unassigned';
	var follow = followUpInfo(task);
	var html = '<div class="tc-waiting-item">';
	html += '<div class="tc-waiting-main">';
	html += '<div class="tc-waiting-title">' + esc(task.title) + '</div>';
	html += '<div class="tc-waiting-meta"><span>For ' + esc(person) + '</span>'
		+ (follow ? '<span class="tc-chip tc-chip-' + follow.tone + '">' + esc(follow.label) + '</span>' : '<span class="tc-chip">No follow-up date</span>')
		+ '</div></div>';
	html += '<button type="button" class="tc-btn tc-btn-sm" data-action="open-task" data-task-id="' + esc(task.id) + '">Open</button>';
	html += '</div>';
	return html;
}

function renderWaiting(counts) {
	var host = el('tc-waiting-list');
	var subNode = el('tc-waiting-sub');
	if (!host) return;
	var waiting = DB.tasks.filter(function (task) {
		return task.status !== 'done' && (task.status === 'waiting' || task.area === 'delegated');
	});
	waiting.sort(function (left, right) {
		var leftDate = left.followUpDate || '9999-12-31';
		var rightDate = right.followUpDate || '9999-12-31';
		if (leftDate !== rightDate) return leftDate < rightDate ? -1 : 1;
		return String(left.createdAt) < String(right.createdAt) ? -1 : 1;
	});
	var dueCount = (counts && counts.followUpsDue) || 0;
	if (subNode) subNode.textContent = waiting.length
		? waiting.length + ' waiting' + (dueCount ? ' · ' + dueCount + ' follow-up' + (dueCount === 1 ? '' : 's') + ' due' : '')
		: 'No delegated tasks waiting';
	host.innerHTML = waiting.length
		? waiting.slice(0, 6).map(waitingItemHtml).join('')
		: '<p class="tc-empty">When you give work to someone, it waits here until it is done or you follow up.</p>';
}

/* ── Task rows (list views) ────────────────────────────────────────────── */

function taskRowHtml(task, options) {
	options = options || {};
	var next = nextOpenStep(task);
	var due = dueInfo(task);
	var follow = followUpInfo(task);
	var projectName = projectNameOf(task.projectId);
	var personName = personNameOf(task.personId);
	var progress = stepProgress(task);
	var minutes = effectiveMinutes(task);
	var done = task.status === 'done';

	var html = '<div class="tc-task' + (done ? ' is-done' : '') + '" data-task-id="' + esc(task.id) + '">';
	html += '<button type="button" class="tc-check' + (done ? ' is-checked' : '') + '" data-action="' + (done ? 'reopen-task' : 'complete-task') + '" data-task-id="' + esc(task.id) + '" aria-label="' + (done ? 'Reopen task' : 'Mark task done') + '"></button>';
	html += '<div class="tc-task-body">';
	html += '<button type="button" class="tc-task-title" data-action="open-task" data-task-id="' + esc(task.id) + '">' + esc(task.title) + '</button>';

	var chips = [];
	if (!options.hideArea) chips.push('<span class="tc-area-badge tc-area-' + esc(task.area) + '">' + esc(areaLabel(task.area)) + '</span>');
	if (projectName) chips.push('<span class="tc-chip">' + esc(projectName) + '</span>');
	if (personName) {
		var personPrefix = task.area === 'delegated' ? 'To ' : (task.area === 'requests' ? 'From ' : '');
		chips.push('<span class="tc-chip">' + esc(personPrefix + personName) + '</span>');
	}
	if (task.status === 'waiting') chips.push('<span class="tc-chip tc-chip-follow">Waiting</span>');
	if (task.priority === 'high') chips.push('<span class="tc-chip tc-chip-high">High</span>');
	if (task.lowEnergy) chips.push('<span class="tc-chip tc-chip-low">Low energy</span>');
	if (due) chips.push('<span class="tc-chip tc-chip-' + due.tone + '">' + esc(due.label) + '</span>');
	if (task.status === 'waiting' && follow) chips.push('<span class="tc-chip tc-chip-' + follow.tone + '">' + esc(follow.label) + '</span>');
	if (minutes) chips.push('<span class="tc-chip">' + esc(formatMinutes(minutes)) + '</span>');
	if (progress.total) chips.push('<span class="tc-chip">' + progress.done + '/' + progress.total + ' steps</span>');
	if (task.images && task.images.length) chips.push('<span class="tc-chip">' + task.images.length + ' image' + (task.images.length === 1 ? '' : 's') + '</span>');
	html += '<div class="tc-task-chips">' + chips.join('') + '</div>';

	if (!done && next) html += '<div class="tc-task-next"><span class="tc-next-label">Next:</span> ' + esc(next.text) + '</div>';
	if (done && task.completedAt) html += '<div class="tc-task-next">Completed ' + esc(formatDateTime(task.completedAt)) + '</div>';
	html += '</div>';
	if (options.showDelete) html += '<button type="button" class="tc-task-delete" data-action="delete-task" data-task-id="' + esc(task.id) + '">Delete</button>';
	html += '</div>';
	return html;
}

/* ── Task list view (all + per-area) ───────────────────────────────────── */

function tasksForList(view) {
	var search = normText(DB.ui.search);
	var filterProjectId = DB.ui.projectFilter || '';
	var groupFilter = isAreaId(view) ? (DB.ui.groupFilter || '') : '';
	var tasks = DB.tasks.filter(function (task) {
		if (isAreaId(view) && task.area !== view) return false;
		if (task.status === 'done' && !DB.ui.showDone) return false;
		if (search) {
			var haystack = normText(task.title + ' ' + task.notes + ' ' + projectNameOf(task.projectId) + ' ' + personNameOf(task.personId));
			if (haystack.indexOf(search) === -1) return false;
		}
		if (groupFilter) {
			var taskProject = projectById(task.projectId);
			if (!taskProject) return false;
			if (groupFilter === '__none__') { if (taskProject.groupId) return false; }
			else if (taskProject.groupId !== groupFilter) return false;
		}
		if (filterProjectId === '__none__') { if (task.projectId) return false; }
		else if (filterProjectId && task.projectId !== filterProjectId) return false;
		return true;
	});
	var sort = DB.ui.sort || 'smart';
	var energy = DB.ui.energy === 'low' ? 'low' : 'normal';
	tasks.sort(function (left, right) {
		var leftDone = left.status === 'done';
		var rightDone = right.status === 'done';
		if (leftDone !== rightDone) return leftDone ? 1 : -1;
		if (leftDone && rightDone) return String(right.completedAt || '') < String(left.completedAt || '') ? -1 : 1;
		if (sort === 'due') {
			var leftDue = left.dueDate || '9999-12-31';
			var rightDue = right.dueDate || '9999-12-31';
			if (leftDue !== rightDue) return leftDue < rightDue ? -1 : 1;
			return scoreTask(right, energy).score - scoreTask(left, energy).score;
		}
		if (sort === 'new') return String(right.createdAt || '') < String(left.createdAt || '') ? -1 : 1;
		if (sort === 'alpha') {
			var leftTitle = left.title.toLowerCase();
			var rightTitle = right.title.toLowerCase();
			return leftTitle < rightTitle ? -1 : (leftTitle > rightTitle ? 1 : 0);
		}
		return scoreTask(right, energy).score - scoreTask(left, energy).score;
	});
	return tasks;
}

/* Projects that can be picked in the toolbar of one view: the active category's
   apps in tree order, plus any app from another category that a task in this
   category still references (older records and imports). */
function projectFilterProjectsForView(view) {
	if (!isAreaId(view)) return DB.projects.slice();
	var areaProjects = orderedProjectsForArea(view);
	var knownIds = {};
	areaProjects.forEach(function (project) { knownIds[project.id] = true; });
	DB.tasks.forEach(function (task) {
		if (task.area !== view || !task.projectId || knownIds[task.projectId]) return;
		var project = projectById(task.projectId);
		if (!project) return;
		knownIds[project.id] = true;
		areaProjects.push(project);
	});
	return areaProjects;
}

function renderTaskToolbar(view) {
	if (!view) view = DB.ui.view;
	var search = el('tc-search');
	if (search && search.value !== DB.ui.search) search.value = DB.ui.search || '';
	var sortSelect = el('tc-sort');
	if (sortSelect) sortSelect.value = DB.ui.sort;
	var showDone = el('tc-show-done');
	if (showDone) showDone.checked = !!DB.ui.showDone;
	var projectFilter = el('tc-project-filter');
	if (projectFilter) {
		var filterProjects = projectFilterProjectsForView(view);
		var optionsHtml = '<option value="">All projects</option>';
		filterProjects.forEach(function (project) {
			optionsHtml += '<option value="' + esc(project.id) + '">' + esc(project.name) + '</option>';
		});
		optionsHtml += '<option value="__none__">No project</option>';
		projectFilter.innerHTML = optionsHtml;
		var known = DB.ui.projectFilter === '' || DB.ui.projectFilter === '__none__';
		if (!known) filterProjects.forEach(function (project) { if (project.id === DB.ui.projectFilter) known = true; });
		if (!known) DB.ui.projectFilter = '';
		projectFilter.value = DB.ui.projectFilter;
	}
}

function renderTaskList() {
	var host = el('tc-task-list');
	if (!host) return;
	var view = DB.ui.view;
	var list = tasksForList(view);
	if (!list.length) {
		var hasFilters = !!(DB.ui.search || DB.ui.projectFilter || (isAreaId(view) && DB.ui.groupFilter));
		var message;
		if (_store.mode === 'objects' && _store.loading) message = 'Loading tasks from the shared store…';
		else if (hasFilters) message = 'No tasks match these filters.';
		else if (isAreaId(view)) message = 'No tasks in this category yet. Click Add task to add one.';
		else message = 'No tasks yet. Click Add task to add one.';
		host.innerHTML = '<p class="tc-empty">' + esc(message) + '</p>';
		return;
	}
	host.innerHTML = list.map(function (task) { return taskRowHtml(task, {}); }).join('');
}

function appsBoardChipHtml(groupId, label, count, activeGroupFilter) {
	var isActive = (groupId === activeGroupFilter);
	return '<button type="button" class="tc-chip-btn' + (isActive ? ' is-active' : '') + '" data-action="group-filter" data-group-id="' + esc(groupId) + '">'
		+ esc(label) + ' <span class="tc-chip-count">' + count + '</span></button>';
}

function renderAppsBoard(view) {
	var board = el('tc-apps-board');
	if (!board) return;
	if (!isAreaId(view)) { board.hidden = true; return; }
	var areaGroups = appGroupsForArea(view);
	var areaProjects = projectsInArea(view);
	/* Every category with groups or apps shows its own board; Apps always does. */
	if (!areaGroups.length && !areaProjects.length && view !== 'apps') { board.hidden = true; return; }
	board.hidden = false;
	var area = areaDef(view);
	var isAppsArea = view === 'apps';
	var titleNode = el('tc-apps-board-title');
	if (titleNode) titleNode.textContent = isAppsArea ? 'Apps' : 'Projects';
	var subNode = el('tc-apps-board-sub');
	if (subNode) {
		subNode.textContent = isAppsArea
			? 'Group your apps, then click one to see its tasks. Create groups and apps in Settings.'
			: 'Sub projects for ' + area.label + ', folded into groups - click one to see its tasks. Create groups and projects in Settings.';
	}
	var groupFilter = DB.ui.groupFilter || '';
	if (groupFilter && groupFilter !== '__none__' && !appGroupInArea(groupFilter, view)) {
		groupFilter = '';
		DB.ui.groupFilter = '';
	}
	if (groupFilter === '__none__' && !projectsInAppGroup('__none__', view).length) {
		groupFilter = '';
		DB.ui.groupFilter = '';
	}
	var chipsHost = el('tc-apps-group-chips');
	if (chipsHost) {
		var chipsHtml = appsBoardChipHtml('', isAppsArea ? 'All apps' : 'All projects', areaProjects.length, groupFilter);
		areaGroups.forEach(function (group) {
			chipsHtml += appsBoardChipHtml(group.id, group.name, appCountForGroup(group.id), groupFilter);
		});
		var ungroupedCount = appCountForGroup('__none__', view);
		if (ungroupedCount) chipsHtml += appsBoardChipHtml('__none__', 'Ungrouped', ungroupedCount, groupFilter);
		chipsHost.innerHTML = chipsHtml;
	}
	var gridHost = el('tc-apps-grid');
	if (!gridHost) return;
	if (!areaProjects.length) {
		gridHost.innerHTML = isAppsArea
			? '<p class="tc-empty">No apps yet. Add your apps in Settings - then you can group them and see them here.</p>'
			: '<p class="tc-empty">No projects in this category yet. Add them in Settings - then you can group them and see them here.</p>';
		return;
	}
	var visibleProjects = groupFilter ? projectsInAppGroup(groupFilter, view) : orderedProjectsForArea(view);
	if (!visibleProjects.length) {
		gridHost.innerHTML = isAppsArea
			? '<p class="tc-empty">No apps in this group yet. Assign apps to it in Settings.</p>'
			: '<p class="tc-empty">No projects in this group yet. Assign projects to it in Settings.</p>';
		return;
	}
	var activeProjectId = DB.ui.projectFilter || '';
	gridHost.innerHTML = visibleProjects.map(function (project) {
		var summary = projectTaskSummary(project.id);
		var meta = summary.open + ' open';
		if (summary.overdue) meta += ' - ' + summary.overdue + ' overdue';
		return '<button type="button" class="tc-app-tile' + (project.id === activeProjectId ? ' is-active' : '') + '" data-action="app-filter" data-project-id="' + esc(project.id) + '">'
			+ '<span class="tc-app-tile-name">' + esc(project.name) + '</span>'
			+ '<span class="tc-app-tile-meta">' + esc(meta) + '</span>'
			+ '</button>';
	}).join('');
}

function renderTasksView(view) {
	var area = isAreaId(view) ? areaDef(view) : null;
	var title = el('tc-list-title');
	var sub = el('tc-list-sub');
	if (title) title.textContent = area ? area.label : 'All tasks';
	if (sub) sub.textContent = area ? areaHintText(area) : 'Every task from every category in one list. Use the filters to narrow it down.';
	var marketingPanel = el('tc-marketing-panel');
	if (marketingPanel) marketingPanel.hidden = view !== 'marketing';
	renderAppsBoard(view);
	renderTaskToolbar(view);
	renderTaskList();
	renderMarketingResult();
}

/* ── Done view ─────────────────────────────────────────────────────────── */

function doneAreaChipHtml(areaId, label, count, activeDoneArea) {
	var isActive = (areaId === activeDoneArea);
	return '<button type="button" class="tc-chip-btn' + (isActive ? ' is-active' : '') + '" data-action="done-area" data-area-id="' + esc(areaId) + '" aria-pressed="' + (isActive ? 'true' : 'false') + '">'
		+ esc(label) + ' <span class="tc-chip-count">' + count + '</span></button>';
}

function setDoneAreaFilter(areaId) {
	if (!DB) return;
	var nextId = (areaId && isAreaId(areaId)) ? areaId : '';
	if ((DB.ui.doneArea || '') === nextId) return;
	DB.ui.doneArea = nextId;
	persist();
	renderDoneView();
}

function renderDoneView() {
	var listHost = el('tc-done-list');
	var subNode = el('tc-done-sub');
	var clearButton = el('tc-done-clear');
	var chipsHost = el('tc-done-area-chips');
	if (!listHost) return;
	var done = doneTasks().slice();
	done.sort(function (left, right) { return String(right.completedAt || '') < String(left.completedAt || '') ? -1 : 1; });
	var activeDoneArea = (DB.ui.doneArea && isAreaId(DB.ui.doneArea)) ? DB.ui.doneArea : '';
	if ((DB.ui.doneArea || '') !== activeDoneArea) DB.ui.doneArea = activeDoneArea;
	if (subNode) subNode.textContent = done.length ? done.length + ' completed task' + (done.length === 1 ? '' : 's') + ' - reopen any task that is not really finished' : 'Completed tasks appear here.';
	if (clearButton) {
		clearButton.disabled = done.length === 0;
		clearButton.title = 'Removes the completed tasks loaded here (earlier months stay in the shared store)';
	}
	if (chipsHost) {
		if (!done.length) {
			chipsHost.innerHTML = '';
			chipsHost.hidden = true;
		} else {
			chipsHost.hidden = false;
			var chips = doneAreaChipHtml('', 'All categories', done.length, activeDoneArea);
			currentAreas().forEach(function (area) {
				var count = 0;
				done.forEach(function (task) { if (task.area === area.id) count++; });
				chips += doneAreaChipHtml(area.id, area.label, count, activeDoneArea);
			});
			chipsHost.innerHTML = chips;
		}
	}
	if (!done.length) {
		listHost.innerHTML = '<p class="tc-empty">Nothing completed yet. Tick a task when it is done and it shows up here.</p>';
		renderDoneHistory();
		return;
	}
	var groups = [];
	currentAreas().forEach(function (area) {
		if (activeDoneArea && area.id !== activeDoneArea) return;
		var tasks = done.filter(function (task) { return task.area === area.id; });
		if (tasks.length) groups.push({ area: area, tasks: tasks });
	});
	if (!groups.length) {
		listHost.innerHTML = '<p class="tc-empty">Nothing completed in this category yet.</p>';
		renderDoneHistory();
		return;
	}
	listHost.innerHTML = groups.map(function (group) {
		return '<section class="tc-done-group" data-area-id="' + esc(group.area.id) + '">'
			+ '<div class="tc-done-group-head">'
			+ '<span class="tc-area-badge tc-area-' + esc(group.area.id) + '">' + esc(group.area.label) + '</span>'
			+ '<span class="tc-muted">' + group.tasks.length + ' done</span>'
			+ '</div>'
			+ group.tasks.map(function (task) { return taskRowHtml(task, { showDelete: true, hideArea: true }); }).join('')
			+ '</section>';
	}).join('');
	renderDoneHistory();
}

/* ── Settings view ─────────────────────────────────────────────────────── */

function countTasksByProject(projectId) {
	var count = 0;
	DB.tasks.forEach(function (task) { if (task.projectId === projectId) count++; });
	return count;
}
function countTasksByPerson(personId) {
	var count = 0;
	DB.tasks.forEach(function (task) { if (task.personId === personId) count++; });
	return count;
}
function countTasksByArea(areaId) {
	var count = 0;
	DB.tasks.forEach(function (task) { if (task.area === areaId) count++; });
	return count;
}

function treeAppRowHtml(project, areaGroups, siblingIndex, siblingCount) {
	var taskCount = countTasksByProject(project.id);
	var groupOptions = '<option value="">No group</option>' + areaGroups.map(function (group) {
		return '<option value="' + esc(group.id) + '"' + (project.groupId === group.id ? ' selected' : '') + '>' + esc(group.name) + '</option>';
	}).join('');
	return '<div class="tc-manage-row tc-tree-app" data-project-row="' + esc(project.id) + '">'
		+ '<span class="tc-tree-kind">App</span>'
		+ '<input type="text" class="tc-input tc-manage-input" data-project-label="' + esc(project.id) + '" maxlength="80" value="' + esc(project.name) + '" aria-label="App name"' + (isReadOnly ? ' readonly' : '') + '>'
		+ '<span class="tc-manage-count">' + taskCount + ' task' + (taskCount === 1 ? '' : 's') + '</span>'
		+ '<label class="tc-tree-group-pick"><span class="tc-tree-group-pick-label">Group</span>'
		+ '<select class="tc-input tc-select tc-manage-select" data-project-group="' + esc(project.id) + '" aria-label="Move ' + esc(project.name) + ' to another group" title="Move this app to another group of this category">' + groupOptions + '</select></label>'
		+ '<span class="tc-tree-moves">'
		+ '<button type="button" class="tc-tree-move" data-action="tree-app-up" data-project-id="' + esc(project.id) + '" aria-label="Move ' + esc(project.name) + ' up" title="Move up"' + (siblingIndex === 0 ? ' disabled' : '') + '>&#8593;</button>'
		+ '<button type="button" class="tc-tree-move" data-action="tree-app-down" data-project-id="' + esc(project.id) + '" aria-label="Move ' + esc(project.name) + ' down" title="Move down"' + (siblingIndex >= siblingCount - 1 ? ' disabled' : '') + '>&#8595;</button>'
		+ '</span>'
		+ '<button type="button" data-action="project-remove" data-project-id="' + esc(project.id) + '">Remove</button>'
		+ '</div>';
}
function treeGroupRowHtml(group, groupIndex, groupCount) {
	var appCount = appCountForGroup(group.id);
	return '<div class="tc-manage-row tc-tree-group-row" data-group-row="' + esc(group.id) + '">'
		+ '<span class="tc-tree-kind">Group</span>'
		+ '<input type="text" class="tc-input tc-manage-input" data-group-label="' + esc(group.id) + '" maxlength="60" value="' + esc(group.name) + '" aria-label="App group name"' + (isReadOnly ? ' readonly' : '') + '>'
		+ '<span class="tc-manage-count">' + appCount + ' app' + (appCount === 1 ? '' : 's') + '</span>'
		+ '<span class="tc-tree-moves">'
		+ '<button type="button" class="tc-tree-move" data-action="tree-group-up" data-group-id="' + esc(group.id) + '" aria-label="Move group up" title="Move up"' + (groupIndex === 0 ? ' disabled' : '') + '>&#8593;</button>'
		+ '<button type="button" class="tc-tree-move" data-action="tree-group-down" data-group-id="' + esc(group.id) + '" aria-label="Move group down" title="Move down"' + (groupIndex >= groupCount - 1 ? ' disabled' : '') + '>&#8595;</button>'
		+ '</span>'
		+ '<button type="button" data-action="group-remove" data-group-id="' + esc(group.id) + '">Remove</button>'
		+ '</div>';
}
function renderProjectsTree() {
	var host = el('tc-projects-tree');
	if (!host) return;
	var html = '';
	DB.areas.forEach(function (area) {
		var areaGroups = appGroupsForArea(area.id);
		var areaProjects = projectsInArea(area.id);
		html += '<section class="tc-tree-cat" data-area-id="' + esc(area.id) + '">';
		html += '<div class="tc-tree-cat-head">'
			+ '<span class="tc-tree-cat-name"><span class="tc-area-badge tc-area-' + esc(area.id) + '">' + esc(area.label) + '</span></span>'
			+ '<span class="tc-manage-count">' + areaGroups.length + ' group' + (areaGroups.length === 1 ? '' : 's') + ' - ' + areaProjects.length + ' app' + (areaProjects.length === 1 ? '' : 's') + '</span>'
			+ (isReadOnly ? '' : '<button type="button" class="tc-tree-sort" data-action="tree-sort-area" data-area-id="' + esc(area.id) + '">Sort A-Z</button>')
			+ '</div>';
		if (!areaGroups.length && !areaProjects.length) {
			html += '<p class="tc-tree-empty">No groups or apps in this category yet - add them below.</p>';
		}
		areaGroups.forEach(function (group, groupIndex) {
			var groupProjects = projectsInGroup(group.id, area.id);
			html += '<div class="tc-tree-group" data-group-block="' + esc(group.id) + '">';
			html += treeGroupRowHtml(group, groupIndex, areaGroups.length);
			html += '<div class="tc-tree-apps">';
			if (groupProjects.length) {
				html += groupProjects.map(function (project, projectIndex) {
					return treeAppRowHtml(project, areaGroups, projectIndex, groupProjects.length);
				}).join('');
			} else {
				html += '<p class="tc-tree-empty">No apps in this group yet - add one below.</p>';
			}
			html += '</div>';
			if (!isReadOnly) {
				html += '<div class="tc-tree-add tc-tree-add-inline">'
					+ '<input type="text" class="tc-input" data-tree-group-app-input="' + esc(group.id) + '" maxlength="80" placeholder="New app in ' + esc(group.name) + '">'
					+ '<button type="button" class="tc-btn tc-btn-sm" data-action="tree-group-app-add" data-group-id="' + esc(group.id) + '">Add app</button>'
					+ '</div>';
			}
			html += '</div>';
		});
		var ungroupedProjects = projectsInAppGroup('__none__', area.id);
		if (ungroupedProjects.length) {
			html += '<div class="tc-tree-ungrouped">';
			if (areaGroups.length) html += '<div class="tc-tree-subhead">Ungrouped apps</div>';
			html += ungroupedProjects.map(function (project, projectIndex) {
				return treeAppRowHtml(project, areaGroups, projectIndex, ungroupedProjects.length);
			}).join('');
			html += '</div>';
		}
		if (!isReadOnly) {
			html += '<div class="tc-tree-add">'
				+ '<div class="tc-tree-add-pair">'
				+ '<input type="text" class="tc-input" data-tree-group-input="' + esc(area.id) + '" maxlength="60" placeholder="New group in ' + esc(area.label) + '">'
				+ '<button type="button" class="tc-btn" data-action="tree-group-add" data-area-id="' + esc(area.id) + '">Add group</button>'
				+ '</div>'
				+ '<div class="tc-tree-add-pair">'
				+ '<input type="text" class="tc-input" data-tree-project-input="' + esc(area.id) + '" maxlength="80" placeholder="New app in ' + esc(area.label) + '">'
				+ '<button type="button" class="tc-btn" data-action="tree-project-add" data-area-id="' + esc(area.id) + '">Add app</button>'
				+ '</div>'
				+ '</div>';
		}
		html += '</section>';
	});
	host.innerHTML = html;
}

function renderSettingsLists() {
	var areasHost = el('tc-areas-list');
	if (areasHost) {
		areasHost.innerHTML = DB.areas.map(function (area) {
			var areaTaskCount = countTasksByArea(area.id);
			return '<div class="tc-manage-row">'
				+ '<input type="text" class="tc-input tc-manage-input" data-area-label="' + esc(area.id) + '" maxlength="40" value="' + esc(area.label) + '" aria-label="Category name"' + (isReadOnly ? ' readonly' : '') + '>'
				+ '<span class="tc-manage-count">' + areaTaskCount + ' task' + (areaTaskCount === 1 ? '' : 's') + '</span>'
				+ '<button type="button" data-action="area-remove" data-area-id="' + esc(area.id) + '">Remove</button>'
				+ '</div>';
		}).join('');
	}
	renderProjectsTree();
	var peopleHost = el('tc-people-list');
	if (peopleHost) {
		peopleHost.innerHTML = DB.people.length
			? DB.people.map(function (person) {
				var count = countTasksByPerson(person.id);
				return '<div class="tc-manage-row"><span class="tc-manage-name">' + esc(person.name) + '</span>'
					+ '<span class="tc-manage-count">' + count + ' task' + (count === 1 ? '' : 's') + '</span>'
					+ '<button type="button" data-action="person-remove" data-person-id="' + esc(person.id) + '">Remove</button></div>';
			}).join('')
			: '<p class="tc-empty">No people yet. Add the people who ask you for work or help you get it done.</p>';
	}
}

var SETTINGS_TABS = [
	{ id: 'general', label: 'General' },
	{ id: 'projects', label: 'Projects & groups' },
	{ id: 'people', label: 'People' },
	{ id: 'data', label: 'Data' },
	{ id: 'help', label: 'Help' }
];
var SETTINGS_PANEL_IDS = {
	general: 'tc-settings-panel-general',
	projects: 'tc-settings-panel-projects',
	people: 'tc-settings-panel-people',
	data: 'tc-settings-panel-data',
	help: 'tc-settings-panel-help'
};
function currentSettingsTabId() {
	for (var i = 0; i < SETTINGS_TABS.length; i++) if (SETTINGS_TABS[i].id === _settingsTab) return _settingsTab;
	return 'general';
}
function renderSettingsTabs() {
	var activeTab = currentSettingsTabId();
	var tabsHost = el('tc-settings-tabs');
	if (tabsHost) {
		tabsHost.innerHTML = SETTINGS_TABS.map(function (tab) {
			var isActive = tab.id === activeTab;
			return '<button type="button" class="tc-settings-tab' + (isActive ? ' is-active' : '') + '" role="tab" aria-selected="' + (isActive ? 'true' : 'false') + '" data-action="settings-tab" data-settings-tab="' + tab.id + '">' + esc(tab.label) + '</button>';
		}).join('');
	}
	SETTINGS_TABS.forEach(function (tab) {
		var panel = el(SETTINGS_PANEL_IDS[tab.id]);
		if (panel) panel.hidden = tab.id !== activeTab;
	});
}
function setSettingsTab(tabId) {
	var knownTab = false;
	SETTINGS_TABS.forEach(function (tab) { if (tab.id === tabId) knownTab = true; });
	if (!knownTab || tabId === _settingsTab) return;
	_settingsTab = tabId;
	renderSettingsTabs();
}

function renderSettingsView() {
	var nameInput = el('tc-settings-name');
	if (nameInput && document.activeElement !== nameInput) nameInput.value = DB.profile.displayName || '';
	renderSettingsLists();
	renderSettingsTabs();
}

/* ── Task drawer ───────────────────────────────────────────────────────── */

function composeDelegateMessage(task) {
	var person = personNameOf(task.personId);
	var firstName = person ? person.split(' ')[0] : '';
	var lines = [];
	lines.push('Hi' + (firstName ? ' ' + firstName : '') + ',');
	lines.push('');
	lines.push('Could you help me with this: ' + task.title);
	if (task.deliverable) lines.push('What done looks like: ' + task.deliverable);
	var steps = task.steps || [];
	if (steps.length) {
		lines.push('');
		lines.push('Steps:');
		steps.forEach(function (step, index) {
			lines.push((index + 1) + '. ' + step.text + (step.minutes ? ' (' + formatMinutes(step.minutes) + ')' : ''));
		});
	}
	if (task.dueDate) {
		lines.push('');
		lines.push('Due: ' + fullShortDate(task.dueDate));
	}
	lines.push('');
	lines.push('Tell me if anything is unclear. Thanks!');
	return lines.join('\n');
}

function projectOptionsForTask(task) {
	var options = orderedProjectsForArea(task.area);
	var currentProject = projectById(task.projectId);
	if (currentProject && options.indexOf(currentProject) === -1) options = options.concat([currentProject]);
	return options;
}

function renderDrawer() {
	var body = el('tc-drawer-body');
	if (!body) return;
	if (!_openTaskId) { body.innerHTML = ''; return; }
	var task = taskById(_openTaskId);
	if (!task) { _openTaskId = ''; body.innerHTML = ''; return; }
	var area = areaDef(task.area);
	var done = task.status === 'done';
	var disabledAttr = isReadOnly ? ' disabled' : '';
	var readonlyAttr = isReadOnly ? ' readonly' : '';
	var html = '';

	html += '<div class="tc-drawer-top">'
		+ '<div class="tc-drawer-badges">'
		+ '<span class="tc-area-badge tc-area-' + esc(task.area) + '">' + esc(area.label) + '</span>'
		+ (task.status === 'waiting' ? '<span class="tc-drawer-status tc-drawer-status-waiting">Waiting</span>' : '')
		+ (done ? '<span class="tc-drawer-status tc-drawer-status-done">Done</span>' : '')
		+ '</div>'
		+ '<button type="button" class="tc-drawer-close" data-action="close-drawer" aria-label="Close task details">&#10005;</button>'
		+ '</div>';
	html += '<input type="text" class="tc-drawer-title" data-task-field="title" maxlength="300" value="' + esc(task.title) + '" placeholder="Task name"' + readonlyAttr + ' aria-label="Task name">';
	html += '<div class="tc-drawer-actions">';
	if (done) html += '<button type="button" class="tc-btn" data-action="reopen-task" data-task-id="' + esc(task.id) + '">Reopen task</button>';
	else html += '<button type="button" class="tc-btn tc-btn-primary" data-action="complete-task" data-task-id="' + esc(task.id) + '">Mark done</button>';
	html += '<button type="button" class="tc-btn" data-action="duplicate-task" data-task-id="' + esc(task.id) + '">Duplicate</button>';
	html += '<button type="button" class="tc-btn tc-btn-danger-ghost" data-action="drawer-delete" data-task-id="' + esc(task.id) + '">Delete</button>';
	html += '</div>';

	/* Description */
	html += '<div class="tc-drawer-block">';
	html += '<div class="tc-drawer-block-head"><span class="tc-drawer-block-label">Description</span></div>';
	html += '<textarea class="tc-input tc-drawer-description" data-task-field="notes" rows="6" maxlength="8000" placeholder="What is this task about? Add context, links or what done looks like."' + readonlyAttr + '>' + esc(task.notes) + '</textarea>';
	html += '</div>';

	/* Images */
	html += renderDrawerImagesHtml(task);

	/* Details */
	html += '<div class="tc-drawer-section">';
	html += '<div class="tc-drawer-section-title">Details</div>';
	html += '<div class="tc-form-grid">';
	html += '<label class="tc-field"><span class="tc-field-label">Category</span><select class="tc-input" data-task-field="area"' + disabledAttr + '>'
		+ currentAreas().map(function (option) { return '<option value="' + option.id + '"' + (option.id === task.area ? ' selected' : '') + '>' + esc(option.label) + '</option>'; }).join('')
		+ '</select></label>';
	html += '<label class="tc-field"><span class="tc-field-label">' + esc(area.projectLabel) + '</span>'
		+ '<input type="text" class="tc-input" data-task-field="projectName" list="tc-project-options" maxlength="80" value="' + esc(projectNameOf(task.projectId)) + '" placeholder="Type or pick"' + readonlyAttr + '></label>';
	html += '<label class="tc-field"><span class="tc-field-label">' + esc(area.personLabel) + '</span>'
		+ '<input type="text" class="tc-input" data-task-field="personName" list="tc-person-options" maxlength="80" value="' + esc(personNameOf(task.personId)) + '" placeholder="Name"' + readonlyAttr + '></label>';
	html += '<label class="tc-field"><span class="tc-field-label">Due date</span>'
		+ '<input type="date" class="tc-input" data-task-field="dueDate" value="' + esc(task.dueDate) + '"' + disabledAttr + '></label>';
	if (task.area === 'delegated' || task.status === 'waiting') {
		html += '<label class="tc-field"><span class="tc-field-label">Follow-up date</span>'
			+ '<input type="date" class="tc-input" data-task-field="followUpDate" value="' + esc(task.followUpDate) + '"' + disabledAttr + '></label>';
	}
	html += '<label class="tc-field"><span class="tc-field-label">Estimate</span><select class="tc-input" data-task-field="estimateMinutes"' + disabledAttr + '>'
		+ ESTIMATE_OPTIONS.map(function (minutes) {
			return '<option value="' + minutes + '"' + (Number(task.estimateMinutes) === minutes ? ' selected' : '') + '>' + esc(minutes ? formatMinutes(minutes) : 'Not set') + '</option>';
		}).join('')
		+ '</select></label>';
	html += '<label class="tc-field"><span class="tc-field-label">Priority</span><select class="tc-input" data-task-field="priority"' + disabledAttr + '>'
		+ PRIORITY_OPTIONS.map(function (option) {
			return '<option value="' + option.value + '"' + (option.value === task.priority ? ' selected' : '') + '>' + esc(option.label) + '</option>';
		}).join('')
		+ '</select></label>';
	html += '</div>';
	html += '<label class="tc-check-line"><input type="checkbox" data-task-field="lowEnergy"' + (task.lowEnergy ? ' checked' : '') + disabledAttr + '> <span>Boring or low-energy task - help me do it in small steps</span></label>';
	html += '<datalist id="tc-project-options">' + projectOptionsForTask(task).map(function (project) { return '<option value="' + esc(project.name) + '"></option>'; }).join('') + '</datalist>';
	html += '<datalist id="tc-person-options">' + DB.people.map(function (person) { return '<option value="' + esc(person.name) + '"></option>'; }).join('') + '</datalist>';
	html += '</div>';

	/* Steps */
	var progress = stepProgress(task);
	var next = nextOpenStep(task);
	html += '<div class="tc-drawer-section">';
	html += '<div class="tc-drawer-section-title">Steps '
		+ (progress.total ? '<span class="tc-muted">(' + progress.done + ' of ' + progress.total + ' done - one at a time)</span>' : '<span class="tc-muted">(one small step at a time)</span>')
		+ '</div>';
	if (next) {
		html += '<div class="tc-next-banner"><span class="tc-next-banner-text">Next step: ' + esc(next.text) + (next.minutes ? ' · ' + esc(formatMinutes(next.minutes)) : '') + '</span>'
			+ (task.status !== 'done' && !isReadOnly
				? '<button type="button" class="tc-btn tc-btn-primary tc-btn-sm" data-action="complete-next-step" data-task-id="' + esc(task.id) + '">Done, next step</button>'
				: '')
			+ '</div>';
	}
	if (progress.total) {
		html += '<div class="tc-steps">';
		task.steps.forEach(function (step) {
			html += '<div class="tc-step' + (step.done ? ' is-done' : '') + '">'
				+ '<input type="checkbox" class="tc-step-check" data-action="step-toggle" data-task-id="' + esc(task.id) + '" data-step-id="' + esc(step.id) + '"' + (step.done ? ' checked' : '') + disabledAttr + ' aria-label="Toggle step">'
				+ '<input type="text" class="tc-step-text" data-step-field="text" data-step-id="' + esc(step.id) + '" maxlength="300" value="' + esc(step.text) + '"' + readonlyAttr + ' aria-label="Step text">'
				+ (step.minutes ? '<span class="tc-step-min">' + esc(formatMinutes(step.minutes)) + '</span>' : '')
				+ '<button type="button" class="tc-step-remove" data-action="step-remove" data-task-id="' + esc(task.id) + '" data-step-id="' + esc(step.id) + '" aria-label="Remove step">&#10005;</button>'
				+ '</div>';
		});
		html += '</div>';
	} else {
		html += '<p class="tc-empty">No steps yet. Break a big or boring task into small steps and the Focus view will offer only the next one.</p>';
	}
	if (!isReadOnly) {
		html += '<div class="tc-step-add-row"><input type="text" class="tc-input" id="tc-step-new" maxlength="300" placeholder="Add a small step and press Enter"><button type="button" class="tc-btn tc-btn-sm" data-action="step-add">Add step</button></div>';
		html += '<div class="tc-ai-row"><button type="button" class="tc-btn tc-btn-ai tc-btn-sm" data-action="ai-breakdown" data-task-id="' + esc(task.id) + '"' + (_aiBusy ? ' disabled' : '') + '>' + (_aiBusy ? 'Thinking…' : 'Break into small steps (AI)') + '</button></div>';
		html += '<p class="tc-hint">AI suggestions are a starting point - edit or remove any step.</p>';
	}
	html += '</div>';

	/* Handoff (delegated area only) */
	if (task.area === 'delegated') {
		var personName = personNameOf(task.personId);
		html += '<div class="tc-drawer-section">';
		html += '<div class="tc-drawer-section-title">Handoff to ' + esc(personName || 'someone') + '</div>';
		html += '<p class="tc-hint tc-hint-tight">The steps above are the plan you give them. Write or generate a ready-to-send message.</p>';
		var messageText = task.delegateMessage || composeDelegateMessage(task);
		html += '<textarea class="tc-input" data-task-field="delegateMessage" rows="4" maxlength="2000" placeholder="Message to send with the steps"' + readonlyAttr + '>' + esc(messageText) + '</textarea>';
		html += '<div class="tc-handoff-actions">';
		html += '<button type="button" class="tc-btn tc-btn-sm" data-action="copy-delegate-message" data-task-id="' + esc(task.id) + '">Copy message</button>';
		if (!isReadOnly) html += '<button type="button" class="tc-btn tc-btn-ai tc-btn-sm" data-action="ai-delegate" data-task-id="' + esc(task.id) + '"' + (_aiBusy ? ' disabled' : '') + '>' + (_aiBusy ? 'Thinking…' : 'Plan this handoff (AI)') + '</button>';
		html += '</div></div>';
	}

	body.innerHTML = html;
}

function openTask(taskId) {
	var task = taskById(taskId);
	if (!task) return;
	if (_addPanelOpen) closeAddPanel(true);
	_openTaskId = taskId;
	renderDrawer();
	var drawer = el('tc-drawer');
	var overlay = el('tc-drawer-overlay');
	if (drawer) { drawer.classList.add('is-open'); drawer.setAttribute('aria-hidden', 'false'); }
	if (overlay) overlay.classList.add('is-open');
}

function closeDrawer(silent) {
	var wasOpen = !!_openTaskId;
	_openTaskId = '';
	var drawer = el('tc-drawer');
	var overlay = el('tc-drawer-overlay');
	if (drawer) { drawer.classList.remove('is-open'); drawer.setAttribute('aria-hidden', 'true'); }
	if (overlay) overlay.classList.remove('is-open');
	if (wasOpen && !silent) renderAll();
}

/* ── Task images (gallery + upload pipeline in the task editor) ─────────────── */

function renderDrawerImagesHtml(task) {
	var images = task.images || [];
	var canBinaryUpload = typeof tool.requestUploadBinary === 'function';
	var canSingleUpload = typeof tool.requestUpload === 'function';
	var showUploadButton = !isReadOnly && images.length < TASK_IMAGE_LIMIT && (canBinaryUpload || canSingleUpload);
	var html = '<div class="tc-drawer-block">';
	html += '<div class="tc-drawer-block-head">'
		+ '<span class="tc-drawer-block-label">Images <span class="tc-muted">' + images.length + ' of ' + TASK_IMAGE_LIMIT + '</span></span>'
		+ (showUploadButton
			? '<div class="tc-image-actions"><button type="button" class="tc-btn tc-btn-primary tc-btn-sm" data-action="image-add" data-task-id="' + esc(task.id) + '"' + (_imageUploadBusy ? ' disabled' : '') + '>' + (_imageUploadBusy ? 'Uploading…' : 'Add images') + '</button></div>'
			: '')
		+ '</div>';
	if (images.length) {
		html += '<div class="tc-image-grid">';
		images.forEach(function (image) {
			html += '<figure class="tc-image-tile">'
				+ '<button type="button" class="tc-image-open" data-action="image-open" data-task-id="' + esc(task.id) + '" data-image-id="' + esc(image.id) + '" aria-label="Open ' + esc(image.name) + '">'
				+ '<img class="tc-image-thumb" src="' + esc(image.url) + '" alt="' + esc(image.name) + '" loading="lazy">'
				+ '</button>'
				+ (isReadOnly ? '' : '<button type="button" class="tc-image-remove" data-action="image-remove" data-task-id="' + esc(task.id) + '" data-image-id="' + esc(image.id) + '" aria-label="Remove image">&#10005;</button>')
				+ '</figure>';
		});
		html += '</div>';
	} else {
		html += '<p class="tc-empty tc-image-empty">' + (isReadOnly ? 'No images on this task.' : 'No images yet - add screenshots, sketches or references.') + '</p>';
	}
	if (!isReadOnly) {
		html += '<div class="tc-image-link-row">'
			+ '<input type="url" class="tc-input" id="tc-image-url" maxlength="1000" placeholder="Or paste an image link (https://...)">'
			+ '<button type="button" class="tc-btn tc-btn-sm" data-action="image-url-add" data-task-id="' + esc(task.id) + '">Add link</button>'
			+ '</div>';
		if (canBinaryUpload) html += '<input type="file" id="tc-image-file" accept="image/*" multiple hidden>';
		html += '<p class="tc-hint">' + (canBinaryUpload
			? 'Up to ' + TASK_IMAGE_LIMIT + ' images per task. Large photos are resized before upload.'
			: (canSingleUpload
				? 'Up to ' + TASK_IMAGE_LIMIT + ' images per task - one image per pick.'
				: 'Image upload is off on this field - paste an image link, or turn on the upload settings (allowBinaryUpload / allowUpload).')) + '</p>';
	}
	html += '</div>';
	return html;
}

function pushTaskImage(task, rawImage) {
	if (!task || !rawImage) return false;
	var url = validImageUrl(rawImage.url);
	if (!url) return false;
	task.images = task.images || [];
	if (task.images.length >= TASK_IMAGE_LIMIT) return false;
	task.images.push({
		id: newId('img'),
		name: cleanText(rawImage.name, 120) || 'Image',
		url: url,
		size: Math.max(0, Math.min(Math.round(Number(rawImage.size) || 0), 50 * 1024 * 1024)),
		type: cleanText(rawImage.type, 60),
		addedAt: nowIso()
	});
	task.updatedAt = nowIso();
	return true;
}

function startTaskImagePick(taskId) {
	if (isReadOnly) return;
	var task = taskById(taskId || _openTaskId);
	if (!task) return;
	if ((task.images || []).length >= TASK_IMAGE_LIMIT) {
		notify('A task can hold up to ' + TASK_IMAGE_LIMIT + ' images - remove one first.', 'info');
		return;
	}
	if (typeof tool.requestUploadBinary === 'function') {
		var input = el('tc-image-file');
		if (input) { input.value = ''; input.click(); return; }
	}
	if (typeof tool.requestUpload === 'function') { uploadSingleTaskImage(task.id); return; }
	notify('Image upload is not available on this host. Use "Add link" to paste an image URL.', 'warning');
}

function uploadSingleTaskImage(taskId) {
	_imageUploadBusy = true;
	renderDrawer();
	tool.requestUpload('image/*', function (error, file) {
		_imageUploadBusy = false;
		var task = taskById(taskId);
		if (error || !file || !file.url) {
			notify('Image upload failed: ' + (error || 'no file returned'), 'error');
			renderDrawer();
			return;
		}
		if (task && pushTaskImage(task, { name: file.name, url: file.url, size: file.size, type: file.type })) {
			persist();
			renderAll();
			notify('Image added', 'success');
		} else {
			renderDrawer();
			notify('The image could not be added.', 'warning');
		}
	});
}

function readImageFileAsDataUrl(file, callback) {
	try {
		var reader = new FileReader();
		reader.onload = function () { callback(null, String(reader.result || '')); };
		reader.onerror = function () { callback('Could not read ' + ((file && file.name) || 'the image') + '.', null); };
		reader.readAsDataURL(file);
	} catch (error) {
		callback('Could not read the image.', null);
	}
}

function compressImageDataUrl(dataUrl, keepOriginal, callback) {
	if (keepOriginal) { callback(null, dataUrl, 'image/svg+xml'); return; }
	if (typeof Image !== 'function') { callback('resize-unavailable', dataUrl, 'image/jpeg'); return; }
	try {
		var image = new Image();
		image.onload = function () {
			try {
				var naturalWidth = image.naturalWidth || image.width || 1;
				var naturalHeight = image.naturalHeight || image.height || 1;
				var scale = Math.min(1, IMAGE_MAX_DIMENSION / Math.max(naturalWidth, naturalHeight));
				var canvas = document.createElement('canvas');
				canvas.width = Math.max(1, Math.round(naturalWidth * scale));
				canvas.height = Math.max(1, Math.round(naturalHeight * scale));
				var context = canvas.getContext && canvas.getContext('2d');
				if (!context || !canvas.toDataURL) { callback('resize-unavailable', dataUrl, 'image/jpeg'); return; }
				context.fillStyle = '#ffffff';
				context.fillRect(0, 0, canvas.width, canvas.height);
				context.drawImage(image, 0, 0, canvas.width, canvas.height);
				callback(null, String(canvas.toDataURL('image/jpeg', IMAGE_JPEG_QUALITY)), 'image/jpeg');
			} catch (error) {
				callback('resize-failed', dataUrl, 'image/jpeg');
			}
		};
		image.onerror = function () { callback('image-load-failed', dataUrl, 'image/jpeg'); };
		image.src = dataUrl;
	} catch (error) {
		callback('resize-failed', dataUrl, 'image/jpeg');
	}
}

function handleImageFileSelection(fileList) {
	if (isReadOnly) return;
	var task = taskById(_openTaskId);
	if (!task) return;
	var files = Array.prototype.slice.call(fileList || []);
	if (!files.length) return;
	var room = TASK_IMAGE_LIMIT - (task.images || []).length;
	if (room <= 0) { notify('A task can hold up to ' + TASK_IMAGE_LIMIT + ' images - remove one first.', 'info'); return; }
	var batch = files.slice(0, room);
	var skippedCount = files.length - batch.length;
	var taskId = task.id;
	_imageUploadBusy = true;
	renderDrawer();
	var addedCount = 0;
	var failedCount = 0;
	var firstError = '';
	var index = 0;
	function finish() {
		_imageUploadBusy = false;
		var currentTask = taskById(taskId);
		if (currentTask && addedCount) { currentTask.updatedAt = nowIso(); persist(); }
		renderAll();
		var message = addedCount + ' image' + (addedCount === 1 ? '' : 's') + ' added';
		if (failedCount) message += ' - ' + failedCount + ' failed' + (firstError ? ' (' + firstError + ')' : '');
		if (skippedCount) message += ' - ' + skippedCount + ' skipped (limit ' + TASK_IMAGE_LIMIT + ')';
		notify(message, failedCount ? 'warning' : 'success');
	}
	function next() {
		if (index >= batch.length) { finish(); return; }
		var file = batch[index++];
		if (!file || !/^image\//i.test(String(file.type || ''))) { failedCount++; firstError = firstError || 'not an image file'; next(); return; }
		if (Number(file.size) > IMAGE_MAX_FILE_BYTES) { failedCount++; firstError = firstError || 'file too large'; next(); return; }
		readImageFileAsDataUrl(file, function (readError, dataUrl) {
			if (readError) { failedCount++; firstError = firstError || readError; next(); return; }
			var keepOriginal = String(file.type || '').toLowerCase() === 'image/svg+xml';
			compressImageDataUrl(dataUrl, keepOriginal, function (shrinkError, uploadDataUrl, uploadType) {
				if (!uploadDataUrl) { failedCount++; firstError = firstError || shrinkError || 'could not process image'; next(); return; }
				tool.requestUploadBinary({ dataUrl: uploadDataUrl, name: file.name || 'image', contentType: uploadType }, function (uploadError, result) {
					if (uploadError || !result || !result.url) {
						failedCount++;
						firstError = firstError || String(uploadError || 'upload failed');
						next();
						return;
					}
					var currentTask = taskById(taskId);
					if (currentTask && pushTaskImage(currentTask, {
						name: result.name || file.name,
						url: result.url,
						size: Math.round((Number(result.sizeKb) || 0) * 1024) || Number(file.size) || 0,
						type: uploadType
					})) {
						addedCount++;
						renderDrawer();
					}
					next();
				});
			});
		});
	}
	next();
}

function addImageFromLink(taskId) {
	if (isReadOnly) return;
	var task = taskById(taskId || _openTaskId);
	if (!task) return;
	var input = el('tc-image-url');
	var url = validImageUrl(input ? input.value : '');
	if (!url) {
		notify('Enter a valid image link (https://...) or upload an image file.', 'warning');
		if (input) input.focus();
		return;
	}
	if ((task.images || []).length >= TASK_IMAGE_LIMIT) {
		notify('A task can hold up to ' + TASK_IMAGE_LIMIT + ' images - remove one first.', 'info');
		return;
	}
	var name = 'Image';
	if (url.indexOf('data:') !== 0) {
		try {
			var match = /([^/?#]+)(?:[?#].*)?$/.exec(url);
			if (match && match[1]) name = cleanText(decodeURIComponent(match[1]).replace(/\.[a-z0-9]{1,6}$/i, ''), 120) || 'Image';
		} catch (error) { name = 'Image'; }
	}
	if (pushTaskImage(task, { name: name, url: url, size: 0, type: '' })) {
		persist();
		renderAll();
		notify('Image link added', 'success');
	}
}

function removeTaskImage(taskId, imageId) {
	if (isReadOnly || !imageId) return;
	var task = taskById(taskId || _openTaskId);
	if (!task || !task.images) return;
	var before = task.images.length;
	task.images = task.images.filter(function (image) { return image.id !== imageId; });
	if (task.images.length === before) return;
	task.updatedAt = nowIso();
	persist();
	renderAll();
	notify('Image removed', 'info');
}

function openTaskImage(taskId, imageId) {
	if (!imageId) return;
	var task = taskById(taskId || _openTaskId);
	if (!task) return;
	var image = null;
	(task.images || []).forEach(function (entry) { if (entry.id === imageId) image = entry; });
	if (!image) return;
	openModal('<h2 class="tc-modal-title">' + esc(image.name) + '</h2>'
		+ '<img class="tc-modal-image" src="' + esc(image.url) + '" alt="' + esc(image.name) + '">'
		+ '<div class="tc-modal-actions">'
		+ '<button type="button" class="tc-btn" data-action="modal-close">Close</button>'
		+ '<button type="button" class="tc-btn tc-btn-primary" data-action="image-open-url" data-image-url="' + esc(image.url) + '">Open original</button>'
		+ '</div>');
}

/* ── Navigation ────────────────────────────────────────────────────────── */

function navTo(view) {
	if (!DB) return;
	if (!isViewId(view)) view = 'focus';
	DB.ui.view = view;
	if (isAreaId(view)) {
		_captureArea = view;
		/* Drop filters that do not belong to this category so no stale filter hides the list. */
		if (DB.ui.groupFilter && DB.ui.groupFilter !== '__none__') {
			var filterGroup = appGroupById(DB.ui.groupFilter);
			if (!filterGroup || groupAreaIdOf(filterGroup) !== view) DB.ui.groupFilter = '';
		}
		if (DB.ui.projectFilter && DB.ui.projectFilter !== '__none__') {
			var filterKnown = false;
			projectFilterProjectsForView(view).forEach(function (project) { if (project.id === DB.ui.projectFilter) filterKnown = true; });
			if (!filterKnown) DB.ui.projectFilter = '';
		}
	} else {
		DB.ui.groupFilter = '';
	}
	closeDrawer(true);
	closeAddPanel(true);
	persist();
	renderAll();
	try { window.scrollTo(0, 0); } catch (error) { /* ignore */ }
}

function navToAppGroup(groupId) {
	if (!DB) return;
	var group = (groupId && groupId !== '__none__') ? appGroupById(groupId) : null;
	var targetAreaId;
	if (group) {
		targetAreaId = groupAreaIdOf(group);
		DB.ui.groupFilter = group.id;
	} else if (groupId === '__none__') {
		targetAreaId = isAreaId(DB.ui.view) ? DB.ui.view : (isAreaId('apps') ? 'apps' : firstAreaId());
		DB.ui.groupFilter = '__none__';
	} else {
		targetAreaId = isAreaId('apps') ? 'apps' : firstAreaId();
		DB.ui.groupFilter = '';
	}
	DB.ui.view = targetAreaId;
	DB.ui.projectFilter = '';
	_captureArea = targetAreaId;
	closeDrawer(true);
	closeAddPanel(true);
	persist();
	renderAll();
	try { window.scrollTo(0, 0); } catch (error) { /* ignore */ }
}

function setAppGroupFilter(groupId) {
	if (!DB) return;
	var nextGroupId = (groupId === '__none__' || appGroupById(groupId)) ? groupId : '';
	if ((DB.ui.groupFilter || '') === nextGroupId && !DB.ui.projectFilter) return;
	DB.ui.groupFilter = nextGroupId;
	DB.ui.projectFilter = '';
	persist();
	renderAll();
}

function toggleAppFilter(projectId) {
	if (!DB || !projectId) return;
	DB.ui.projectFilter = (DB.ui.projectFilter === projectId) ? '' : projectId;
	persist();
	renderAll();
}

/* ── AI guide, breakdown, handoff, marketing ───────────────────────────── */

function parseAiJson(text) {
	if (!text) return null;
	var raw = String(text);
	raw = raw.replace(/^\s*```[A-Za-z]*\s*/, '').replace(/\s*```\s*$/, '');
	var start = raw.indexOf('{');
	var end = raw.lastIndexOf('}');
	if (start === -1 || end === -1 || end <= start) return null;
	var body = raw.slice(start, end + 1);
	var attempts = [body, body.replace(/,\s*([}\]])/g, '$1')];
	for (var i = 0; i < attempts.length; i++) {
		try {
			var parsed = JSON.parse(attempts[i]);
			if (parsed && typeof parsed === 'object') return parsed;
		} catch (error) { /* try next attempt */ }
	}
	return null;
}

function aiTaskPayload(task) {
	var next = nextOpenStep(task);
	var progress = stepProgress(task);
	return {
		id: task.id,
		title: task.title,
		notes: String(task.notes || '').slice(0, 1200),
		area: task.area,
		project: projectNameOf(task.projectId) || '',
		person: personNameOf(task.personId) || '',
		status: task.status,
		priority: task.priority,
		dueDate: task.dueDate || '',
		estimateMinutes: task.estimateMinutes || 0,
		lowEnergy: !!task.lowEnergy,
		deliverable: task.deliverable || '',
		steps: task.steps.map(function (step) { return { text: step.text, done: !!step.done, minutes: step.minutes || 0 }; }),
		nextStep: next ? next.text : '',
		stepsDone: progress.done,
		stepsTotal: progress.total
	};
}

function tasksForAi(maxCount) {
	var open = DB.tasks.filter(function (task) { return task.status !== 'done'; });
	open.sort(function (left, right) { return scoreTask(right, 'normal').score - scoreTask(left, 'normal').score; });
	return open.slice(0, maxCount).map(function (task) {
		var next = nextOpenStep(task);
		var progress = stepProgress(task);
		return {
			id: task.id,
			title: task.title.slice(0, 160),
			area: task.area,
			areaLabel: areaLabel(task.area),
			project: projectNameOf(task.projectId) || undefined,
			person: personNameOf(task.personId) || undefined,
			status: task.status,
			priority: task.priority,
			dueDate: task.dueDate || undefined,
			dueInDays: task.dueDate ? daysUntil(task.dueDate) : undefined,
			followUpDate: task.followUpDate || undefined,
			followUpInDays: task.followUpDate ? daysUntil(task.followUpDate) : undefined,
			estimateMinutes: task.estimateMinutes || undefined,
			lowEnergy: task.lowEnergy || undefined,
			stepsDone: progress.done,
			stepsTotal: progress.total,
			nextStep: next ? next.text.slice(0, 120) : undefined,
			nextStepMinutes: (next && next.minutes) ? next.minutes : undefined,
			ageDays: daysSinceTimestamp(task.createdAt) || undefined
		};
	});
}

function buildGuideContext(budget, energy) {
	var counts = buildCounts();
	return {
		today: todayIso(),
		weekday: new Date().toLocaleDateString('en-CA', { weekday: 'long' }),
		timeBudgetMinutes: budget,
		energy: energy,
		categories: currentAreas().map(function (area) { return { id: area.id, label: area.label }; }),
		counts: { open: counts.open, overdue: counts.overdue, dueToday: counts.dueToday, followUpsDue: counts.followUpsDue, waiting: counts.waiting },
		tasks: tasksForAi(60)
	};
}

function buildGuidePrompt(budget, energy) {
	var lines = [];
	lines.push('TASKCOMPASS_PLAN');
	lines.push('You are TaskCompass, a calm planning assistant for one busy solo software developer. The task categories are listed in context.categories (defaults include quick personal wins, requests from other people, app projects, delegated work and marketing).');
	lines.push('Read the JSON context and choose the best next actions for right now.');
	lines.push('Return ONLY strict JSON, no markdown, with this exact shape:');
	lines.push('{"intro":"one short sentence","picks":[{"taskId":"existing id","reason":"why now, max 90 chars","nextAction":"the single concrete next step, max 120 chars","minutes":15}],"later":[{"taskId":"existing id","reason":"why not now, max 80 chars"}],"tip":"one short efficiency tip"}');
	lines.push('Rules:');
	lines.push('- Use ONLY task ids that exist in the context.');
	lines.push('- Pick at most ' + ((budget > 0 && budget <= 15) ? 3 : 5) + ' tasks.');
	lines.push('- Strongly prefer overdue tasks, tasks due today, follow-ups that are due, and high priority items.');
	lines.push('- When timeBudgetMinutes is above 0, only pick tasks whose next action fits inside that many minutes; favour tasks with a small next step.');
	lines.push('- When energy is "low", prefer tasks with small next steps (5-15 minutes), tasks flagged lowEnergy, and quick personal wins - one step at a time.');
	lines.push('- Aim for variety across the categories when priorities are similar.');
	lines.push('- Do not invent tasks, deadlines or people. Keep the language simple and direct.');
	return lines.join('\n');
}

function runGuidePlan() {
	if (isReadOnly) return;
	if (_aiBusy) return;
	if (!aiReady()) { notifyAiOff(); return; }
	var budget = Number(DB.ui.timeBudget) || 0;
	var energy = DB.ui.energy === 'low' ? 'low' : 'normal';
	var contextJson = JSON.stringify(buildGuideContext(budget, energy));
	_aiBusy = true;
	renderHeader();
	updateGuideButton();
	renderGuideResult();
	tool.requestAI(buildGuidePrompt(budget, energy), contextJson, function (error, response) {
		_aiBusy = false;
		handleGuideResponse(error, response, budget, energy);
	});
}

function handleGuideResponse(error, response, budget, energy) {
	if (error && !response) { notify('AI error: ' + error, 'error'); renderHeader(); updateGuideButton(); renderGuideResult(); return; }
	if (error && response) notify(String(error), 'warning');
	var parsed = parseAiJson(response);
	if (!parsed || !Array.isArray(parsed.picks)) {
		DB.guide = {
			generatedAt: nowIso(), invalid: true, rawText: String(response || '').slice(0, 4000),
			timeBudget: budget, energy: energy, intro: '', picks: [], later: [], tip: ''
		};
		persist();
		renderHeader(); updateGuideButton(); renderGuideResult();
		notify('The AI reply could not be read as a plan - the raw reply is shown below.', 'warning');
		return;
	}
	var known = {};
	DB.tasks.forEach(function (task) { known[task.id] = true; });
	var picks = [];
	(parsed.picks || []).forEach(function (pick) {
		if (!pick || typeof pick !== 'object' || picks.length >= 5) return;
		var taskId = String(pick.taskId || '');
		if (!known[taskId]) return;
		picks.push({
			taskId: taskId,
			reason: cleanText(pick.reason, 140),
			nextAction: cleanText(pick.nextAction, 160),
			minutes: clampMinutes(pick.minutes)
		});
	});
	var later = [];
	(parsed.later || []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || later.length >= 5) return;
		var taskId = String(entry.taskId || '');
		if (!known[taskId]) return;
		later.push({ taskId: taskId, reason: cleanText(entry.reason, 120) });
	});
	DB.guide = {
		generatedAt: nowIso(), intro: cleanText(parsed.intro, 300), picks: picks, later: later,
		tip: cleanText(parsed.tip, 300), timeBudget: budget, energy: energy, invalid: false, rawText: ''
	};
	persist();
	renderHeader(); updateGuideButton(); renderGuideResult();
}

function buildBreakdownPrompt() {
	return [
		'TASKCOMPASS_BREAKDOWN',
		'You break one task into the smallest useful steps so a busy person can finish it one step at a time.',
		'Each step must be a clear, concrete action of 5-20 minutes that can be started without extra planning.',
		'Return ONLY strict JSON with this exact shape:',
		'{"steps":[{"text":"a concrete action","minutes":10}]}',
		'Rules:',
		'- Between 3 and 7 steps. Order them the way they should be done.',
		'- Put the easiest first step first, so starting feels light.',
		'- Steps must be specific to the task. Do not add advice or extra text.',
		'- Keep each step under 90 characters. Keep minutes between 5 and 30.'
	].join('\n');
}

function runBreakdown(taskId) {
	if (isReadOnly) return;
	if (_aiBusy) return;
	if (!aiReady()) { notifyAiOff(); return; }
	var task = taskById(taskId);
	if (!task) return;
	var contextJson = JSON.stringify({ today: todayIso(), task: aiTaskPayload(task) });
	_aiBusy = true;
	renderHeader();
	renderDrawer();
	tool.requestAI(buildBreakdownPrompt(), contextJson, function (error, response) {
		_aiBusy = false;
		if (error && !response) { notify('AI error: ' + error, 'error'); renderHeader(); renderDrawer(); return; }
		if (error && response) notify(String(error), 'warning');
		var parsed = parseAiJson(response);
		var rawSteps = (parsed && Array.isArray(parsed.steps)) ? parsed.steps : [];
		var current = taskById(taskId);
		if (!current) { renderHeader(); renderDrawer(); return; }
		var knownText = {};
		current.steps.forEach(function (step) { knownText[normText(step.text)] = true; });
		var added = 0;
		rawSteps.forEach(function (entry) {
			if (added >= 8) return;
			var text = cleanText(typeof entry === 'string' ? entry : (entry && entry.text), 300);
			if (!text) return;
			var key = normText(text);
			if (knownText[key]) return;
			knownText[key] = true;
			current.steps.push({ id: newId('stp'), text: text, done: false, minutes: clampMinutes(entry && entry.minutes) });
			added++;
		});
		renderHeader();
		if (!added) { renderDrawer(); notify('No new steps came back. Try again or add steps by hand.', 'info'); return; }
		current.updatedAt = nowIso();
		persist();
		renderAll();
		notify(added + ' small step' + (added === 1 ? '' : 's') + ' added', 'success');
	});
}

function buildDelegatePrompt() {
	return [
		'TASKCOMPASS_DELEGATE',
		'You help a busy solo developer hand a task to another person. Turn the task into a clear, self-contained handoff.',
		'Return ONLY strict JSON with this exact shape:',
		'{"title":"a clear task title","deliverable":"one sentence describing what done looks like","steps":[{"text":"a concrete step the person can do","minutes":15}],"message":"a ready-to-send message to the person","followUpInDays":3}',
		'Rules:',
		'- The message must be friendly and short (under 700 characters): explain the goal, list the steps, say what done looks like and give the due date if one exists.',
		'- Use the person name from the context. Never invent deadlines, budgets or facts that are not in the context.',
		'- 3 to 6 steps, each 10-60 minutes. followUpInDays is between 1 and 30.'
	].join('\n');
}

function runDelegatePlan(taskId) {
	if (isReadOnly) return;
	if (_aiBusy) return;
	if (!aiReady()) { notifyAiOff(); return; }
	var task = taskById(taskId);
	if (!task) return;
	var person = personNameOf(task.personId);
	if (!person) {
		notify('Add who this is for first - type the name in the person field, then run the handoff planner.', 'warning');
		var personInput = document.querySelector('[data-task-field="personName"]');
		if (personInput) personInput.focus();
		return;
	}
	var contextJson = JSON.stringify({ today: todayIso(), person: person, task: aiTaskPayload(task) });
	_aiBusy = true;
	renderHeader();
	renderDrawer();
	tool.requestAI(buildDelegatePrompt(), contextJson, function (error, response) {
		_aiBusy = false;
		if (error && !response) { notify('AI error: ' + error, 'error'); renderHeader(); renderDrawer(); return; }
		if (error && response) notify(String(error), 'warning');
		var parsed = parseAiJson(response);
		if (!parsed) { renderHeader(); renderDrawer(); notify('The AI reply could not be read. Try again.', 'warning'); return; }
		var current = taskById(taskId);
		if (!current) { renderHeader(); renderDrawer(); return; }
		if (typeof parsed.title === 'string' && parsed.title.trim()) current.title = cleanText(parsed.title, 300);
		if (typeof parsed.deliverable === 'string') current.deliverable = cleanText(parsed.deliverable, 300);
		if (Array.isArray(parsed.steps) && parsed.steps.length) {
			var steps = [];
			parsed.steps.slice(0, 8).forEach(function (entry) {
				var text = cleanText(typeof entry === 'string' ? entry : (entry && entry.text), 300);
				if (!text) return;
				steps.push({ id: newId('stp'), text: text, done: false, minutes: clampMinutes(entry && entry.minutes) });
			});
			if (steps.length) current.steps = steps;
		}
		if (typeof parsed.message === 'string' && parsed.message.trim()) current.delegateMessage = cleanText(parsed.message, 2000);
		var followDays = Number(parsed.followUpInDays);
		if (!isFinite(followDays) || followDays < 1) followDays = 3;
		followDays = Math.min(60, Math.round(followDays));
		if (isAreaId('delegated')) current.area = 'delegated';
		current.status = 'waiting';
		current.followUpDate = addDaysIso(todayIso(), followDays);
		current.updatedAt = nowIso();
		persist();
		renderAll();
		notify('Handoff plan ready - copy the message and send it to ' + person, 'success');
	});
}

function buildMarketingPrompt() {
	return [
		'TASKCOMPASS_MARKETING',
		'You help a solo developer market the apps they build: simple websites, content and outreach that lead to paying users.',
		'Return ONLY strict JSON with this exact shape:',
		'{"intro":"one short sentence","tasks":[{"title":"a concrete marketing task","why":"why this helps in one line","estimateMinutes":30,"projectName":"which app or empty","steps":[{"text":"a small step","minutes":15}]}],"tip":"one short marketing tip"}',
		'Rules:',
		'- Suggest 3 to 6 practical tasks that can be done in under 2 hours each.',
		'- Prefer finishing what already exists (landing page, demo video, screenshots, posts, pricing page, emails) over vague advice.',
		'- Only use project names that appear in the context. Do not invent facts about the apps.',
		'- Use a simple, direct tone. No hype.'
	].join('\n');
}

function runMarketingPlan() {
	if (isReadOnly) return;
	if (_aiBusy) return;
	if (!aiReady()) { notifyAiOff(); return; }
	var open = DB.tasks.filter(function (task) { return task.status !== 'done'; });
	var contextJson = JSON.stringify({
		today: todayIso(),
		projects: (isAreaId('marketing') ? orderedProjectsForArea('marketing') : []).map(function (project) { return project.name; }),
		marketingTasks: open.filter(function (task) { return task.area === 'marketing'; }).map(function (task) { return task.title; }),
		openTaskTitles: open.slice(0, 40).map(function (task) { return task.title; }),
		doneTaskTitles: doneTasks().slice(0, 20).map(function (task) { return task.title; })
	});
	_aiBusy = true;
	renderHeader();
	renderMarketingResult();
	tool.requestAI(buildMarketingPrompt(), contextJson, function (error, response) {
		_aiBusy = false;
		if (error && !response) { notify('AI error: ' + error, 'error'); renderHeader(); renderMarketingResult(); return; }
		if (error && response) notify(String(error), 'warning');
		var parsed = parseAiJson(response);
		if (!parsed || !Array.isArray(parsed.tasks)) {
			_marketingSuggestions = []; _marketingNote = ''; _marketingTip = '';
			renderHeader(); renderMarketingResult();
			notify('The AI reply could not be read. Try again.', 'warning');
			return;
		}
		_marketingNote = cleanText(parsed.intro, 300);
		_marketingTip = cleanText(parsed.tip, 300);
		_marketingSuggestions = [];
		parsed.tasks.slice(0, 8).forEach(function (entry) {
			if (!entry || typeof entry !== 'object') return;
			var title = cleanText(entry.title, 200);
			if (!title) return;
			var steps = [];
			(Array.isArray(entry.steps) ? entry.steps : []).slice(0, 6).forEach(function (step) {
				var text = cleanText(typeof step === 'string' ? step : (step && step.text), 300);
				if (text) steps.push({ id: newId('stp'), text: text, done: false, minutes: clampMinutes(step && step.minutes) });
			});
			_marketingSuggestions.push({
				title: title,
				why: cleanText(entry.why, 160),
				estimateMinutes: clampMinutes(entry.estimateMinutes),
				projectName: cleanText(entry.projectName, 80),
				steps: steps
			});
		});
		renderHeader();
		renderMarketingResult();
	});
}

function renderMarketingResult() {
	var host = el('tc-marketing-result');
	if (!host) return;
	var button = el('tc-marketing-ai-btn');
	if (button) {
		button.disabled = _aiBusy || isReadOnly;
		button.textContent = _aiBusy ? 'Thinking…' : 'Suggest marketing actions';
	}
	if (_aiBusy) {
		host.innerHTML = '<div class="tc-guide-thinking"><span class="tc-spinner"></span> Looking for the next marketing steps…</div>';
		return;
	}
	if (!_marketingSuggestions.length && !_marketingNote) {
		host.innerHTML = '<p class="tc-empty">No suggestions yet. Click "Suggest marketing actions" when you want fresh ideas for promoting your apps.</p>';
		return;
	}
	var html = '';
	if (_marketingNote) html += '<p class="tc-marketing-intro">' + esc(_marketingNote) + '</p>';
	if (_marketingSuggestions.length) {
		html += '<div class="tc-marketing-suggestions">';
		_marketingSuggestions.forEach(function (suggestion, index) {
			html += '<div class="tc-marketing-suggestion">'
				+ '<div class="tc-marketing-suggestion-body">'
				+ '<div class="tc-marketing-suggestion-title">' + esc(suggestion.title) + '</div>'
				+ '<div class="tc-marketing-suggestion-why">' + esc(suggestion.why || '')
				+ (suggestion.estimateMinutes ? ' · ' + esc(formatMinutes(suggestion.estimateMinutes)) : '')
				+ (suggestion.projectName ? ' · ' + esc(suggestion.projectName) : '') + '</div>'
				+ '</div>'
				+ '<button type="button" class="tc-btn tc-btn-sm" data-action="marketing-add" data-index="' + index + '">Add task</button>'
				+ '</div>';
		});
		html += '</div>';
		html += '<div class="tc-marketing-actions"><button type="button" class="tc-btn tc-btn-primary tc-btn-sm" data-action="marketing-add-all">Add all ' + _marketingSuggestions.length + '</button></div>';
	}
	if (_marketingTip) html += '<p class="tc-marketing-tip">Tip: ' + esc(_marketingTip) + '</p>';
	host.innerHTML = html;
}

function addMarketingSuggestion(index) {
	if (isReadOnly) return;
	var suggestion = _marketingSuggestions[index];
	if (!suggestion) return;
	var duplicate = false;
	DB.tasks.forEach(function (task) { if (normText(task.title) === normText(suggestion.title)) duplicate = true; });
	if (duplicate) {
		notify('That task is already on your list', 'info');
		return;
	}
	var task = addTask({
		title: suggestion.title,
		notes: suggestion.why,
		area: 'marketing',
		projectName: suggestion.projectName,
		estimateMinutes: suggestion.estimateMinutes,
		steps: suggestion.steps,
		source: 'ai'
	});
	if (!task) return;
	_marketingSuggestions.splice(index, 1);
	persist();
	renderAll();
	notify('Added: ' + task.title.slice(0, 60), 'success');
}

function addAllMarketingSuggestions() {
	if (isReadOnly) return;
	var added = 0;
	var remaining = [];
	_marketingSuggestions.forEach(function (suggestion) {
		var duplicate = false;
		DB.tasks.forEach(function (task) { if (normText(task.title) === normText(suggestion.title)) duplicate = true; });
		if (duplicate) { remaining.push(suggestion); return; }
		var task = addTask({
			title: suggestion.title,
			notes: suggestion.why,
			area: 'marketing',
			projectName: suggestion.projectName,
			estimateMinutes: suggestion.estimateMinutes,
			steps: suggestion.steps,
			source: 'ai'
		});
		if (task) added++; else remaining.push(suggestion);
	});
	_marketingSuggestions = remaining;
	persist();
	renderAll();
	notify(added + ' marketing task' + (added === 1 ? '' : 's') + ' added', 'success');
}

/* ── Settings actions ──────────────────────────────────────────────────── */

function addAreaFromInput() {
	if (isReadOnly) return;
	var input = el('tc-area-new');
	if (!input) return;
	var name = cleanText(input.value, 40).replace(/\s+/g, ' ');
	if (!name) { input.focus(); return; }
	var exists = false;
	DB.areas.forEach(function (area) { if (area.label.toLowerCase() === name.toLowerCase()) exists = true; });
	if (exists) { notify('A category with that name already exists', 'info'); return; }
	if (DB.areas.length >= AREA_LIMIT) { notify('You already have ' + AREA_LIMIT + ' categories - remove one first.', 'warning'); return; }
	DB.areas.push({
		id: newId('area'),
		label: name,
		icon: 'flag',
		hint: '',
		placeholder: '',
		personLabel: 'Person (optional)',
		projectLabel: 'Project (optional)'
	});
	input.value = '';
	persist();
	renderAll();
	notify('Category added', 'success');
}

function renameArea(areaId, rawLabel, inputNode) {
	if (isReadOnly) return;
	var area = null;
	DB.areas.forEach(function (entry) { if (entry.id === areaId) area = entry; });
	if (!area) return;
	var name = cleanText(rawLabel, 40).replace(/\s+/g, ' ');
	if (!name) { if (inputNode) inputNode.value = area.label; return; }
	var duplicate = false;
	DB.areas.forEach(function (entry) { if (entry.id !== areaId && entry.label.toLowerCase() === name.toLowerCase()) duplicate = true; });
	if (duplicate) {
		notify('Another category already uses that name', 'info');
		if (inputNode) inputNode.value = area.label;
		return;
	}
	if (area.label === name) return;
	area.label = name;
	persist();
	renderAll();
}

function renameProject(projectId, rawName, inputNode) {
	if (isReadOnly) return;
	var project = projectById(projectId);
	if (!project) return;
	var name = cleanText(rawName, 80).replace(/\s+/g, ' ');
	if (!name) { if (inputNode) inputNode.value = project.name; return; }
	var projectAreaId = projectAreaIdOf(project);
	var duplicate = false;
	DB.projects.forEach(function (entry) {
		if (entry.id !== projectId && projectAreaIdOf(entry) === projectAreaId && entry.name.toLowerCase() === name.toLowerCase()) duplicate = true;
	});
	if (duplicate) {
		notify('Another app already uses that name', 'info');
		if (inputNode) inputNode.value = project.name;
		return;
	}
	if (project.name === name) return;
	project.name = name;
	persist();
	renderAll();
}

function renameAppGroup(groupId, rawName, inputNode) {
	if (isReadOnly) return;
	var group = appGroupById(groupId);
	if (!group) return;
	var name = cleanText(rawName, 60).replace(/\s+/g, ' ');
	if (!name) { if (inputNode) inputNode.value = group.name; return; }
	var groupAreaId = groupAreaIdOf(group);
	var duplicate = false;
	DB.appGroups.forEach(function (entry) {
		if (entry.id !== groupId && groupAreaIdOf(entry) === groupAreaId && entry.name.toLowerCase() === name.toLowerCase()) duplicate = true;
	});
	if (duplicate) {
		notify('Another app group already uses that name', 'info');
		if (inputNode) inputNode.value = group.name;
		return;
	}
	if (group.name === name) return;
	group.name = name;
	persist();
	renderAll();
}

function removeArea(areaId) {
	if (isReadOnly) return;
	var index = -1;
	for (var i = 0; i < DB.areas.length; i++) if (DB.areas[i].id === areaId) { index = i; break; }
	if (index === -1) return;
	if (DB.areas.length <= 1) { notify('Keep at least one category', 'info'); return; }
	var fallback = DB.areas[index === 0 ? 1 : 0];
	/* Move the category's groups and apps to the fallback category while areaId still exists.
	   A group or app whose name is already in the fallback merges into the existing one. */
	var groupMergeMap = {};
	var mergedGroupIds = {};
	DB.appGroups.forEach(function (group) {
		if (groupAreaIdOf(group) !== areaId) return;
		var sameNameGroup = null;
		DB.appGroups.forEach(function (entry) {
			if (entry.id === group.id || groupAreaIdOf(entry) !== fallback.id) return;
			if (entry.name.toLowerCase() === group.name.toLowerCase()) sameNameGroup = entry;
		});
		if (sameNameGroup) {
			groupMergeMap[group.id] = sameNameGroup.id;
			mergedGroupIds[group.id] = true;
		} else {
			group.areaId = fallback.id;
			groupMergeMap[group.id] = group.id;
		}
	});
	DB.appGroups = DB.appGroups.filter(function (group) { return !mergedGroupIds[group.id]; });
	var projectMergeMap = {};
	var mergedProjectIds = {};
	var movedAppCount = 0;
	DB.projects.forEach(function (project) {
		if (projectAreaIdOf(project) !== areaId) return;
		var sameNameProject = null;
		DB.projects.forEach(function (entry) {
			if (entry.id === project.id || projectAreaIdOf(entry) !== fallback.id) return;
			if (entry.name.toLowerCase() === project.name.toLowerCase()) sameNameProject = entry;
		});
		if (sameNameProject) {
			mergedProjectIds[project.id] = true;
			projectMergeMap[project.id] = sameNameProject.id;
		} else {
			project.areaId = fallback.id;
			project.groupId = project.groupId ? (groupMergeMap[project.groupId] || '') : '';
			movedAppCount++;
		}
	});
	if (Object.keys(mergedProjectIds).length) {
		DB.tasks.forEach(function (task) { if (mergedProjectIds[task.projectId]) task.projectId = projectMergeMap[task.projectId]; });
		DB.projects = DB.projects.filter(function (project) { return !mergedProjectIds[project.id]; });
	}
	DB.areas.splice(index, 1);
	var movedTaskCount = 0;
	DB.tasks.forEach(function (task) {
		if (task.area === areaId) { task.area = fallback.id; task.updatedAt = nowIso(); movedTaskCount++; }
	});
	if (DB.ui.groupFilter && groupMergeMap[DB.ui.groupFilter]) DB.ui.groupFilter = groupMergeMap[DB.ui.groupFilter];
	if (DB.ui.projectFilter && projectMergeMap[DB.ui.projectFilter]) DB.ui.projectFilter = projectMergeMap[DB.ui.projectFilter];
	if (DB.ui.groupFilter && DB.ui.groupFilter !== '__none__' && !appGroupById(DB.ui.groupFilter)) DB.ui.groupFilter = '';
	if (DB.ui.projectFilter && DB.ui.projectFilter !== '__none__' && !projectById(DB.ui.projectFilter)) DB.ui.projectFilter = '';
	if (_captureArea === areaId) _captureArea = fallback.id;
	if (DB.ui.doneArea === areaId) DB.ui.doneArea = '';
	if (DB.ui.view === areaId) { DB.ui.view = 'all'; DB.ui.groupFilter = ''; }
	persist();
	renderAll();
	notify('Category removed' + (movedTaskCount ? ' - ' + movedTaskCount + ' task' + (movedTaskCount === 1 ? '' : 's') + ' moved to ' + fallback.label : '') + (movedAppCount ? ' - ' + movedAppCount + ' app' + (movedAppCount === 1 ? '' : 's') + ' moved to ' + fallback.label : ''), 'info');
}

function addProjectToArea(areaId, rawName, groupId) {
	if (isReadOnly || !isAreaId(areaId)) return '';
	var name = cleanText(rawName, 80).replace(/\s+/g, ' ');
	if (!name) return '';
	var lowered = name.toLowerCase();
	var exists = false;
	DB.projects.forEach(function (project) {
		if (projectAreaIdOf(project) === areaId && project.name.toLowerCase() === lowered) exists = true;
	});
	if (exists) { notify('An app with that name already exists in ' + areaLabel(areaId), 'info'); return ''; }
	var targetGroup = groupId ? appGroupInArea(groupId, areaId) : null;
	var project = { id: newId('prj'), name: name, groupId: targetGroup ? targetGroup.id : '', areaId: areaId };
	DB.projects.push(project);
	persist();
	renderAll();
	notify('App added to ' + areaLabel(areaId) + (targetGroup ? ' (' + targetGroup.name + ')' : ''), 'success');
	return project.id;
}

function addAppToGroup(groupId, rawName) {
	if (isReadOnly) return '';
	var group = appGroupById(groupId);
	if (!group) return '';
	return addProjectToArea(groupAreaIdOf(group), rawName, group.id);
}

function addAppGroupToArea(areaId, rawName) {
	if (isReadOnly || !isAreaId(areaId)) return '';
	var name = cleanText(rawName, 60).replace(/\s+/g, ' ');
	if (!name) return '';
	var lowered = name.toLowerCase();
	var exists = false;
	DB.appGroups.forEach(function (group) {
		if (groupAreaIdOf(group) === areaId && group.name.toLowerCase() === lowered) exists = true;
	});
	if (exists) { notify('A group with that name already exists in ' + areaLabel(areaId), 'info'); return ''; }
	if (DB.appGroups.length >= 40) { notify('You already have 40 app groups - remove one first.', 'warning'); return ''; }
	var group = { id: newId('grp'), name: name, areaId: areaId };
	DB.appGroups.push(group);
	persist();
	renderAll();
	notify('Group added to ' + areaLabel(areaId), 'success');
	return group.id;
}

function addTreeInputValue(kind, areaId, inputNode) {
	var createdId = kind === 'group'
		? addAppGroupToArea(areaId, inputNode ? inputNode.value : '')
		: addProjectToArea(areaId, inputNode ? inputNode.value : '');
	if (createdId && inputNode) inputNode.value = '';
	return createdId;
}

/* Swaps one item with its sibling inside the full stored array, so array order
   stays the single source of display order for the tree, the board and the nav. */
function swapStoredOrder(list, firstItem, secondItem) {
	var firstIndex = list.indexOf(firstItem);
	var secondIndex = list.indexOf(secondItem);
	if (firstIndex === -1 || secondIndex === -1) return false;
	list[firstIndex] = secondItem;
	list[secondIndex] = firstItem;
	return true;
}

function moveAppGroup(groupId, direction) {
	if (isReadOnly) return;
	var group = appGroupById(groupId);
	if (!group) return;
	var siblings = appGroupsForArea(groupAreaIdOf(group));
	var index = siblings.indexOf(group);
	var swapIndex = index + direction;
	if (index === -1 || swapIndex < 0 || swapIndex >= siblings.length) return;
	if (!swapStoredOrder(DB.appGroups, group, siblings[swapIndex])) return;
	persist();
	renderAll();
}

function moveProject(projectId, direction) {
	if (isReadOnly) return;
	var project = projectById(projectId);
	if (!project) return;
	var areaId = projectAreaIdOf(project);
	var containerGroupId = project.groupId || '';
	var siblings = projectsInArea(areaId).filter(function (entry) { return (entry.groupId || '') === containerGroupId; });
	var index = siblings.indexOf(project);
	var swapIndex = index + direction;
	if (index === -1 || swapIndex < 0 || swapIndex >= siblings.length) return;
	if (!swapStoredOrder(DB.projects, project, siblings[swapIndex])) return;
	persist();
	renderAll();
}

function compareAppNames(left, right) {
	var leftName = String(left.name || '').toLowerCase();
	var rightName = String(right.name || '').toLowerCase();
	return leftName < rightName ? -1 : (leftName > rightName ? 1 : 0);
}

/* One-click A to Z inside one category: groups sorted by name, then the apps of
   every group and the ungrouped apps sorted by name. */
function sortAreaByName(areaId) {
	if (isReadOnly || !isAreaId(areaId)) return;
	var sortedGroups = appGroupsForArea(areaId).slice().sort(compareAppNames);
	var groupSlots = [];
	DB.appGroups.forEach(function (group, index) {
		if (groupAreaIdOf(group) === areaId) groupSlots.push(index);
	});
	groupSlots.forEach(function (slotIndex, position) { DB.appGroups[slotIndex] = sortedGroups[position]; });
	var containerGroupIds = [''].concat(sortedGroups.map(function (group) { return group.id; }));
	containerGroupIds.forEach(function (containerGroupId) {
		var containerProjects = projectsInArea(areaId).filter(function (project) { return (project.groupId || '') === containerGroupId; });
		if (containerProjects.length < 2) return;
		var sortedProjects = containerProjects.slice().sort(compareAppNames);
		var projectSlots = [];
		DB.projects.forEach(function (project, index) {
			if (projectAreaIdOf(project) === areaId && (project.groupId || '') === containerGroupId) projectSlots.push(index);
		});
		projectSlots.forEach(function (slotIndex, position) { DB.projects[slotIndex] = sortedProjects[position]; });
	});
	persist();
	renderAll();
	notify('Sorted ' + areaLabel(areaId) + ' A to Z', 'info');
}

function assignProjectGroup(projectId, groupId) {
	if (isReadOnly) return;
	var project = projectById(projectId);
	if (!project) return;
	var group = groupId ? appGroupById(groupId) : null;
	var nextGroupId = (group && groupAreaIdOf(group) === projectAreaIdOf(project)) ? group.id : '';
	if ((project.groupId || '') === nextGroupId) return;
	project.groupId = nextGroupId;
	persist();
	renderAll();
}

function removeAppGroup(groupId) {
	if (isReadOnly) return;
	var group = appGroupById(groupId);
	if (!group) return;
	DB.projects.forEach(function (project) { if (project.groupId === groupId) project.groupId = ''; });
	DB.appGroups = DB.appGroups.filter(function (entry) { return entry.id !== groupId; });
	if (DB.ui.groupFilter === groupId) DB.ui.groupFilter = '';
	persist();
	renderAll();
	notify('Group removed - its apps are still here', 'info');
}

function addPersonFromInput() {
	if (isReadOnly) return;
	var input = el('tc-person-new');
	if (!input) return;
	var name = cleanText(input.value, 80).replace(/\s+/g, ' ');
	if (!name) { input.focus(); return; }
	var exists = false;
	DB.people.forEach(function (person) { if (person.name.toLowerCase() === name.toLowerCase()) exists = true; });
	if (exists) { notify('A person with that name already exists', 'info'); return; }
	DB.people.push({ id: newId('per'), name: name });
	input.value = '';
	persist();
	renderAll();
	notify('Person added', 'success');
}

function removeProject(projectId) {
	if (isReadOnly) return;
	DB.tasks.forEach(function (task) { if (task.projectId === projectId) task.projectId = ''; });
	DB.projects = DB.projects.filter(function (project) { return project.id !== projectId; });
	if (DB.ui.projectFilter === projectId) DB.ui.projectFilter = '';
	persist();
	renderAll();
	notify('Project removed - its tasks are still here', 'info');
}

function removePerson(personId) {
	if (isReadOnly) return;
	DB.tasks.forEach(function (task) { if (task.personId === personId) task.personId = ''; });
	DB.people = DB.people.filter(function (person) { return person.id !== personId; });
	persist();
	renderAll();
	notify('Person removed - its tasks are still here', 'info');
}

function clearDoneTasks() {
	if (isReadOnly) return;
	var before = DB.tasks.length;
	DB.tasks = DB.tasks.filter(function (task) { return task.status !== 'done'; });
	var removed = before - DB.tasks.length;
	persist(true);
	renderAll();
	notify(removed + ' completed task' + (removed === 1 ? '' : 's') + ' removed', 'info');
}

function wipeAllTasks() {
	if (isReadOnly) return;
	var finishWipe = function () {
		DB.tasks = [];
		DB.areas = defaultAreas();
		DB.projects = [];
		DB.appGroups = [];
		DB.people = [];
		DB.guide = null;
		DB.ui.view = 'focus';
		DB.ui.groupFilter = '';
		DB.ui.doneArea = '';
		persist(true);
		renderAll();
		notify('All tasks deleted', 'info');
	};
	if (_store.mode === 'objects' && _store.ready) {
		wipeAllTaskBuckets(function (error) {
			if (error) { notify('Could not delete the task buckets: ' + error, 'error'); return; }
			finishWipe();
		});
		return;
	}
	finishWipe();
}

function exportData() {
	var payload = {
		app: 'TaskCompass',
		exportedAt: nowIso(),
		profile: DB.profile,
		areas: DB.areas,
		appGroups: DB.appGroups,
		projects: DB.projects,
		people: DB.people,
		tasks: DB.tasks
	};
	var text = JSON.stringify(payload, null, 2);
	var filename = 'taskcompass-' + todayIso() + '.json';
	try {
		var blob = new Blob([text], { type: 'application/json' });
		var url = URL.createObjectURL(blob);
		var link = document.createElement('a');
		link.href = url;
		link.download = filename;
		document.body.appendChild(link);
		link.click();
		setTimeout(function () {
			try { document.body.removeChild(link); URL.revokeObjectURL(url); } catch (error) { /* ignore */ }
		}, 500);
		notify('Export file created: ' + filename, 'success');
	} catch (error) {
		openExportModal(text);
	}
}

function openExportModal(text) {
	openModal('<h2 class="tc-modal-title">Export JSON</h2>'
		+ '<p class="tc-modal-text">The download did not start here. Select the text below and copy it to a file.</p>'
		+ '<textarea class="tc-modal-textarea" id="tc-import-text" rows="11" readonly>' + esc(text) + '</textarea>'
		+ '<div class="tc-modal-actions"><button type="button" class="tc-btn tc-btn-primary" data-action="modal-close">Close</button></div>');
}

function openImportModal() {
	openModal('<h2 class="tc-modal-title">Import tasks</h2>'
		+ '<p class="tc-modal-text">Paste a TaskCompass export below. This replaces the tasks, projects and people in this record.</p>'
		+ '<textarea class="tc-modal-textarea" id="tc-import-text" rows="11" placeholder=\'{"tasks":[ ... ]}\'></textarea>'
		+ '<div class="tc-modal-error" id="tc-import-error" hidden></div>'
		+ '<div class="tc-modal-actions">'
		+ '<button type="button" class="tc-btn" data-action="modal-close">Cancel</button>'
		+ '<button type="button" class="tc-btn tc-btn-primary" data-action="import-confirm">Replace all with this import</button>'
		+ '</div>');
}

function showImportError(message) {
	var node = el('tc-import-error');
	if (!node) return;
	node.textContent = message;
	node.hidden = !message;
}

function confirmImport() {
	var textarea = el('tc-import-text');
	if (!textarea) return;
	var text = textarea.value;
	if (!String(text || '').trim()) { showImportError('Paste the export JSON first.'); return; }
	var parsed = null;
	try { parsed = JSON.parse(text); } catch (error) { showImportError('That is not valid JSON: ' + error.message); return; }
	var source = parsed && parsed.data ? parsed.data : parsed;
	if (!source || !Array.isArray(source.tasks)) { showImportError('No tasks array found in the JSON.'); return; }
	var next = normalizeDB(source);
	next.ui.view = 'focus';
	var announceImport = function () {
		closeModal();
		renderAll();
		notify('Imported ' + DB.tasks.length + ' task' + (DB.tasks.length === 1 ? '' : 's'), 'success');
	};
	if (_store.mode === 'objects' && _store.ready) {
		next.storage = { mode: DB.storage.mode, indexObjectId: DB.storage.indexObjectId, activePeriod: DB.storage.activePeriod };
		next.tasks.forEach(function (task) { task.sourceApp = task.sourceApp || 'taskcompass'; });
		wipeAllTaskBuckets(function (error) {
			if (error) { showImportError('Could not clear the task buckets: ' + error); return; }
			DB = next;
			var activeNow = currentPeriodKey();
			_store.taskPeriod = {};
			DB.tasks.forEach(function (task) { _store.taskPeriod[task.id] = activeNow; });
			persist(true);
			announceImport();
		});
		return;
	}
	DB = next;
	_lastStagedJson = '';
	persist(true);
	announceImport();
}

/* ── Modal ─────────────────────────────────────────────────────────────── */

function openModal(innerHtml) {
	var overlay = el('tc-modal-overlay');
	var box = el('tc-modal-box');
	if (!overlay || !box) return;
	box.innerHTML = innerHtml;
	overlay.classList.add('is-open');
}

function closeModal() {
	var overlay = el('tc-modal-overlay');
	var box = el('tc-modal-box');
	if (overlay) overlay.classList.remove('is-open');
	if (box) box.innerHTML = '';
}

/* ── Paste tasks from a tool SSOT (taskcompass-incoming envelope) ─────────
   The shared SSOT asset (_docs/assets/ssot.js, Tasks tab) and
   scripts/taskcompass-send.js both produce the same JSON envelope of open
   SSOT tasks. Pasting it here validates the envelope, previews the result
   ("Adds N tasks to <tool>, skips M duplicates") and adds the tasks to Apps
   under the tool's project. Dedupe is stable through parentTaskId
   (ssot:<toolSlug>:<ssotTaskId>, within the 60-char field cap) and every
   task keeps a link { objectType: 'html-tool', objectId: <toolSlug>, role: 'ssot' }. */

var SSOT_ENVELOPE_KIND = 'taskcompass-incoming';
var SSOT_ENVELOPE_VERSION = 1;
var SSOT_PARENT_ID_MAX_LENGTH = 60;
var SSOT_PARENT_ID_SLUG_LENGTH = 42;

function ssotToolSlug(toolPath, toolName) {
	var pathSegments = String(toolPath || '').split('/').filter(function (segment) { return !!segment; });
	var folderName = pathSegments.length ? pathSegments[pathSegments.length - 1] : '';
	var cleanedFolder = folderName.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
	if (cleanedFolder) return cleanedFolder;
	var cleanedName = String(toolName || '').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
	return cleanedName || 'tool';
}
function ssotTextHash(text) {
	/* FNV-1a 32-bit in base 36 - stable short hash for over-long tool folder names */
	var hash = 2166136261;
	for (var i = 0; i < text.length; i++) {
		hash ^= text.charCodeAt(i);
		hash = (hash * 16777619) >>> 0;
	}
	return hash.toString(36);
}
function ssotParentTaskId(toolPath, toolName, ssotTaskId) {
	var slug = ssotToolSlug(toolPath, toolName);
	var slugPart = slug.length > SSOT_PARENT_ID_SLUG_LENGTH
		? slug.slice(0, SSOT_PARENT_ID_SLUG_LENGTH - 8) + '#' + ssotTextHash(slug).slice(0, 7)
		: slug;
	var prefix = 'ssot:' + slugPart + ':';
	var maxIdLength = Math.max(1, SSOT_PARENT_ID_MAX_LENGTH - prefix.length);
	return prefix + cleanText(ssotTaskId, maxIdLength);
}
function ssotPriorityToTaskPriority(rawPriority) {
	var lowered = normText(rawPriority);
	if (lowered.indexOf('mandatory') !== -1) return 'high';
	if (lowered.indexOf('optional') !== -1) return 'low';
	return 'normal';
}
function parseSsotEnvelope(rawText) {
	var text = String(rawText || '').trim();
	if (!text) return { error: 'Paste the copied SSOT text first.' };
	var parsed = null;
	try { parsed = JSON.parse(text); } catch (error) { return { error: 'That is not valid JSON: ' + error.message }; }
	if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { error: 'That is not a TaskCompass SSOT copy.' };
	if (parsed.kind !== SSOT_ENVELOPE_KIND) return { error: 'This is not a TaskCompass SSOT copy. In the tool\'s SSOT Tasks tab click "Copy open tasks for TaskCompass" and paste the result here.' };
	if (Number(parsed.schemaVersion) !== SSOT_ENVELOPE_VERSION) return { error: 'Unsupported SSOT copy version: ' + String(parsed.schemaVersion) + '. This tool reads version ' + SSOT_ENVELOPE_VERSION + '.' };
	if (!Array.isArray(parsed.tasks)) return { error: 'No tasks array found in the SSOT copy.' };
	var envelope = {
		kind: SSOT_ENVELOPE_KIND,
		schemaVersion: SSOT_ENVELOPE_VERSION,
		source: cleanText(parsed.source, 40) || 'ssot',
		toolName: cleanText(parsed.toolName, 80) || 'Unknown tool',
		toolPath: cleanText(parsed.toolPath, 300),
		generatedAt: cleanText(parsed.generatedAt, 40),
		tasks: []
	};
	var invalidEntries = 0;
	parsed.tasks.forEach(function (entry) {
		if (!entry || typeof entry !== 'object') { invalidEntries++; return; }
		var ssotTaskId = cleanText(entry.ssotTaskId, 30);
		var title = cleanText(entry.title, 300);
		if (!ssotTaskId || !title) { invalidEntries++; return; }
		envelope.tasks.push({
			ssotTaskId: ssotTaskId,
			title: title,
			group: cleanText(entry.group, 120),
			priority: cleanText(entry.priority, 40),
			status: cleanText(entry.status, 20) || 'not-started',
			details: cleanText(entry.details, 7500)
		});
	});
	return { envelope: envelope, invalidEntries: invalidEntries };
}
function buildSsotImportPlan(envelope) {
	var existingParentIds = {};
	DB.tasks.forEach(function (task) { if (task.parentTaskId) existingParentIds[task.parentTaskId] = true; });
	var seenParentIds = {};
	var plan = { toolName: envelope.toolName, toolPath: envelope.toolPath, add: [], duplicates: [] };
	envelope.tasks.forEach(function (entry) {
		var parentTaskId = ssotParentTaskId(envelope.toolPath, envelope.toolName, entry.ssotTaskId);
		if (existingParentIds[parentTaskId] || seenParentIds[parentTaskId]) {
			plan.duplicates.push({ ssotTaskId: entry.ssotTaskId, title: entry.title });
			return;
		}
		seenParentIds[parentTaskId] = true;
		plan.add.push({ entry: entry, parentTaskId: parentTaskId });
	});
	return plan;
}
function buildSsotTaskNotes(entry, toolName) {
	var lines = ['From ' + toolName + ' SSOT - ' + entry.ssotTaskId + (entry.group ? ' (' + entry.group + ')' : '')];
	if (entry.details) lines.push('', entry.details);
	return cleanText(lines.join('\n'), 8000);
}
function buildTaskFromSsotEntry(entry, parentTaskId, toolSlug, toolName) {
	return createTaskFromInput({
		title: entry.title,
		notes: buildSsotTaskNotes(entry, toolName),
		area: isAreaId('apps') ? 'apps' : firstAreaId(),
		projectName: toolName,
		status: 'open',
		priority: ssotPriorityToTaskPriority(entry.priority),
		parentTaskId: parentTaskId,
		links: [{ objectType: 'html-tool', objectId: toolSlug, role: 'ssot' }]
	});
}
function openSsotPasteModal() {
	if (isReadOnly) return;
	_ssotPending = null;
	openModal('<h2 class="tc-modal-title">Paste tasks from a tool SSOT</h2>'
		+ '<p class="tc-modal-text">In a tool\'s SSOT document open the Tasks tab and click <strong>Copy open tasks for TaskCompass</strong> (or run the VS Code task "TaskCompass: copy open SSOT tasks"), then paste the copied text below. Tasks are added to Apps under the tool\'s project, keep a link to the SSOT, and are skipped when the same SSOT task is pasted again.</p>'
		+ '<textarea class="tc-modal-textarea" id="tc-ssot-text" rows="8" placeholder=\'{"kind":"taskcompass-incoming", ...}\'></textarea>'
		+ '<div class="tc-modal-error" id="tc-ssot-error" hidden></div>'
		+ '<div class="tc-ssot-preview" id="tc-ssot-preview" hidden></div>'
		+ '<div class="tc-modal-actions">'
		+ '<button type="button" class="tc-btn" data-action="modal-close">Cancel</button>'
		+ '<button type="button" class="tc-btn" data-action="ssot-read-clipboard">Paste from clipboard</button>'
		+ '<button type="button" class="tc-btn" data-action="ssot-preview">Preview</button>'
		+ '<button type="button" class="tc-btn tc-btn-primary" data-action="ssot-add" id="tc-ssot-add" disabled>Add tasks</button>'
		+ '</div>');
	var textarea = el('tc-ssot-text');
	if (textarea) textarea.focus();
}
function showSsotError(message) {
	var node = el('tc-ssot-error');
	if (!node) return;
	node.textContent = message;
	node.hidden = !message;
}
function invalidateSsotPreview() {
	_ssotPending = null;
	var preview = el('tc-ssot-preview');
	if (preview) { preview.hidden = true; preview.innerHTML = ''; }
	var addButton = el('tc-ssot-add');
	if (addButton) { addButton.disabled = true; addButton.textContent = 'Add tasks'; }
	showSsotError('');
}
function readSsotClipboard() {
	showSsotError('');
	if (typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
		showSsotError('Clipboard reading is not available here - click the text box and press Ctrl+V.');
		return;
	}
	navigator.clipboard.readText().then(function (clipboardText) {
		var textarea = el('tc-ssot-text');
		if (!textarea) return;
		textarea.value = clipboardText || '';
		previewSsotPaste();
	}, function () {
		showSsotError('Clipboard access was blocked - click the text box and press Ctrl+V.');
	});
}
function previewSsotPaste() {
	showSsotError('');
	var textarea = el('tc-ssot-text');
	var preview = el('tc-ssot-preview');
	var addButton = el('tc-ssot-add');
	_ssotPending = null;
	if (!textarea) return;
	var parsed = parseSsotEnvelope(textarea.value);
	if (parsed.error) {
		if (preview) { preview.hidden = true; preview.innerHTML = ''; }
		if (addButton) { addButton.disabled = true; addButton.textContent = 'Add tasks'; }
		showSsotError(parsed.error);
		return;
	}
	var envelope = parsed.envelope;
	var plan = buildSsotImportPlan(envelope);
	_ssotPending = { envelope: envelope, plan: plan, invalidEntries: parsed.invalidEntries };
	var summary = 'Adds ' + plan.add.length + ' task' + (plan.add.length === 1 ? '' : 's') + ' to ' + envelope.toolName
		+ ', skips ' + plan.duplicates.length + ' duplicate' + (plan.duplicates.length === 1 ? '' : 's') + '.';
	if (parsed.invalidEntries) summary += ' ' + parsed.invalidEntries + ' invalid entr' + (parsed.invalidEntries === 1 ? 'y was' : 'ies were') + ' ignored.';
	var html = '<p class="tc-ssot-summary">' + esc(summary) + '</p>';
	if (plan.add.length) {
		html += '<ul class="tc-ssot-list">' + plan.add.map(function (item) {
			var meta = [];
			if (item.entry.group) meta.push(item.entry.group);
			if (item.entry.priority) meta.push(item.entry.priority);
			return '<li><strong>' + esc(item.entry.ssotTaskId) + '</strong> - ' + esc(item.entry.title)
				+ (meta.length ? ' <span class="tc-muted">(' + esc(meta.join(' - ')) + ')</span>' : '') + '</li>';
		}).join('') + '</ul>';
	}
	if (plan.duplicates.length) {
		html += '<p class="tc-ssot-skipped-label">Skipped - already in TaskCompass:</p>'
			+ '<ul class="tc-ssot-list">' + plan.duplicates.map(function (item) {
				return '<li><strong>' + esc(item.ssotTaskId) + '</strong> - ' + esc(item.title) + '</li>';
			}).join('') + '</ul>';
	}
	if (preview) { preview.innerHTML = html; preview.hidden = false; }
	if (addButton) {
		addButton.disabled = plan.add.length === 0;
		addButton.textContent = plan.add.length
			? 'Add ' + plan.add.length + ' task' + (plan.add.length === 1 ? '' : 's')
			: 'Add tasks';
	}
}
function confirmSsotPaste() {
	if (isReadOnly) return;
	if (!_ssotPending) { showSsotError('Click Preview first so the copy is checked.'); return; }
	var envelope = _ssotPending.envelope;
	var plan = _ssotPending.plan;
	if (!plan.add.length) { showSsotError('Nothing to add - every task in this copy is already in TaskCompass.'); return; }
	var toolSlug = ssotToolSlug(envelope.toolPath, envelope.toolName);
	var createdTasks = [];
	plan.add.forEach(function (item) {
		var task = buildTaskFromSsotEntry(item.entry, item.parentTaskId, toolSlug, envelope.toolName);
		if (task) createdTasks.push(task);
	});
	if (!createdTasks.length) { showSsotError('None of the pasted tasks could be created.'); return; }
	DB.tasks = createdTasks.concat(DB.tasks);
	_ssotPending = null;
	closeModal();
	closeDrawer(true);
	closeAddPanel(true);
	if (isAreaId('apps')) {
		DB.ui.view = 'apps';
		DB.ui.projectFilter = '';
		DB.ui.groupFilter = '';
		_captureArea = 'apps';
	}
	persist();
	renderAll();
	try { window.scrollTo(0, 0); } catch (error) { /* ignore */ }
	notify('Added ' + createdTasks.length + ' task' + (createdTasks.length === 1 ? '' : 's') + ' from ' + envelope.toolName + ' SSOT'
		+ (plan.duplicates.length ? ' - skipped ' + plan.duplicates.length + ' duplicate' + (plan.duplicates.length === 1 ? '' : 's') : ''), 'success');
}

/* ── Copy settings / Paste settings ──────────────────────────────────────
   Moves the setup (name, categories, app groups, apps with their groups,
   people and view preferences; never tasks) from one TaskCompass record to
   another - for example the record for a new month. Pasting merges: matching
   categories and apps are updated by id or name, missing ones are added, and
   items only in this record stay untouched. Tasks are never changed. */

var SETTINGS_ENVELOPE_KIND = 'taskcompass-settings';
var SETTINGS_ENVELOPE_VERSION = 2;
/* Version 1 copies (build 2026-12-30-2 and older) had no areaName on groups and
   apps; they still import and land in the Apps category (or the first one). */
var SETTINGS_ENVELOPE_VERSIONS_READ = [1, 2];

function buildSettingsEnvelope() {
	return {
		kind: SETTINGS_ENVELOPE_KIND,
		schemaVersion: SETTINGS_ENVELOPE_VERSION,
		source: 'taskcompass',
		exportedAt: nowIso(),
		profile: { displayName: cleanText(DB.profile.displayName, 80) },
		areas: DB.areas.map(function (area) {
			return {
				id: area.id,
				label: area.label,
				icon: area.icon,
				hint: area.hint,
				placeholder: area.placeholder,
				personLabel: area.personLabel,
				projectLabel: area.projectLabel
			};
		}),
		appGroups: DB.appGroups.map(function (group) {
			return { name: group.name, areaName: areaLabel(groupAreaIdOf(group)) };
		}),
		projects: DB.projects.map(function (project) {
			var group = project.groupId ? appGroupById(project.groupId) : null;
			return { name: project.name, groupName: group ? group.name : '', areaName: areaLabel(projectAreaIdOf(project)) };
		}),
		people: DB.people.map(function (person) { return { name: person.name }; }),
		ui: {
			timeBudget: Number(DB.ui.timeBudget) || 0,
			energy: DB.ui.energy === 'low' ? 'low' : 'normal',
			sort: SORT_OPTIONS.indexOf(DB.ui.sort) !== -1 ? DB.ui.sort : 'smart',
			showDone: !!DB.ui.showDone
		}
	};
}
function legacyCopySettingsText(text) {
	try {
		var helper = document.createElement('textarea');
		helper.value = text;
		helper.setAttribute('readonly', 'readonly');
		helper.style.position = 'fixed';
		helper.style.left = '-9999px';
		document.body.appendChild(helper);
		helper.select();
		var copied = document.execCommand('copy');
		document.body.removeChild(helper);
		return copied;
	} catch (error) { return false; }
}
function copySettingsToClipboard() {
	if (isReadOnly) return;
	var envelopeJson = JSON.stringify(buildSettingsEnvelope());
	var finish = function (copied) {
		if (copied) {
			notify('Settings copied - paste them in the other TaskCompass (Settings - Paste settings)', 'success');
			return;
		}
		openModal('<h2 class="tc-modal-title">Copy settings</h2>'
			+ '<p class="tc-modal-text">Clipboard access is blocked here. Select the text below and copy it (Ctrl+C), then paste it in the other TaskCompass: Settings - Paste settings.</p>'
			+ '<textarea class="tc-modal-textarea" id="tc-settings-copy-text" rows="10" readonly>' + esc(envelopeJson) + '</textarea>'
			+ '<div class="tc-modal-actions"><button type="button" class="tc-btn tc-btn-primary" data-action="modal-close">Close</button></div>');
		var textarea = el('tc-settings-copy-text');
		if (textarea) { textarea.focus(); if (textarea.select) textarea.select(); }
	};
	if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
		navigator.clipboard.writeText(envelopeJson).then(function () { finish(true); }, function () { finish(legacyCopySettingsText(envelopeJson)); });
		return;
	}
	finish(legacyCopySettingsText(envelopeJson));
}
function parseSettingsEnvelope(rawText) {
	var text = String(rawText || '').trim();
	if (!text) return { error: 'Paste the copied settings text first.' };
	var parsed = null;
	try { parsed = JSON.parse(text); } catch (error) { return { error: 'That is not valid JSON: ' + error.message }; }
	if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { error: 'That is not a TaskCompass settings copy.' };
	if (parsed.kind !== SETTINGS_ENVELOPE_KIND) return { error: 'This is not a TaskCompass settings copy. In the other TaskCompass click "Copy settings" and paste the result here.' };
	if (SETTINGS_ENVELOPE_VERSIONS_READ.indexOf(Number(parsed.schemaVersion)) === -1) return { error: 'Unsupported settings copy version: ' + String(parsed.schemaVersion) + '. This tool reads versions 1 and 2.' };
	var envelope = {
		kind: SETTINGS_ENVELOPE_KIND,
		schemaVersion: SETTINGS_ENVELOPE_VERSION,
		profile: { displayName: parsed.profile && typeof parsed.profile === 'object' ? cleanText(parsed.profile.displayName, 80) : '' },
		areas: [],
		appGroups: [],
		projects: [],
		people: [],
		ui: { timeBudget: 0, energy: 'normal', sort: 'smart', showDone: false, present: false }
	};
	(Array.isArray(parsed.areas) ? parsed.areas : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || envelope.areas.length >= AREA_LIMIT) return;
		var label = cleanText(entry.label, 40).replace(/\s+/g, ' ');
		if (!label) return;
		envelope.areas.push({
			id: cleanText(entry.id, 40),
			label: label,
			icon: cleanText(entry.icon, 30) || 'flag',
			hint: cleanText(entry.hint, 200),
			placeholder: cleanText(entry.placeholder, 160),
			personLabel: cleanText(entry.personLabel, 60) || 'Person (optional)',
			projectLabel: cleanText(entry.projectLabel, 60) || 'Project (optional)'
		});
	});
	(Array.isArray(parsed.appGroups) ? parsed.appGroups : []).forEach(function (entry) {
		if (envelope.appGroups.length >= 40) return;
		var name = cleanText(typeof entry === 'string' ? entry : (entry && entry.name), 60).replace(/\s+/g, ' ');
		if (!name) return;
		envelope.appGroups.push({ name: name, areaName: cleanText(entry && typeof entry === 'object' ? entry.areaName : '', 40).replace(/\s+/g, ' ') });
	});
	(Array.isArray(parsed.projects) ? parsed.projects : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object') return;
		var name = cleanText(entry.name, 80).replace(/\s+/g, ' ');
		if (!name) return;
		envelope.projects.push({
			name: name,
			groupName: cleanText(entry.groupName, 60).replace(/\s+/g, ' '),
			areaName: cleanText(entry.areaName, 40).replace(/\s+/g, ' ')
		});
	});
	(Array.isArray(parsed.people) ? parsed.people : []).forEach(function (entry) {
		var name = cleanText(typeof entry === 'string' ? entry : (entry && entry.name), 80).replace(/\s+/g, ' ');
		if (name) envelope.people.push(name);
	});
	if (parsed.ui && typeof parsed.ui === 'object') {
		envelope.ui.present = true;
		var budgetValue = Number(parsed.ui.timeBudget);
		var budgetValid = false;
		TIME_OPTIONS.forEach(function (option) { if (option.value === budgetValue) budgetValid = true; });
		envelope.ui.timeBudget = budgetValid ? budgetValue : 0;
		envelope.ui.energy = parsed.ui.energy === 'low' ? 'low' : 'normal';
		envelope.ui.sort = SORT_OPTIONS.indexOf(parsed.ui.sort) !== -1 ? parsed.ui.sort : 'smart';
		envelope.ui.showDone = !!parsed.ui.showDone;
	}
	return { envelope: envelope };
}
function buildSettingsPastePlan(envelope) {
	var plan = {
		addAreas: [], updateAreas: [], addGroups: [], addProjects: [], updateProjects: [], addPeople: [],
		nameChange: '', uiChange: false, skippedOverLimit: 0
	};
	var areaById = {};
	var areaByLabel = {};
	DB.areas.forEach(function (area) { areaById[area.id] = area; areaByLabel[area.label.toLowerCase()] = area; });
	var plannedAreaLabels = {};
	envelope.areas.forEach(function (sourceArea) {
		var existing = (sourceArea.id && areaById[sourceArea.id]) ? areaById[sourceArea.id] : (areaByLabel[sourceArea.label.toLowerCase()] || null);
		if (existing) {
			var fieldsChanged = existing.label !== sourceArea.label
				|| (existing.icon || 'flag') !== (sourceArea.icon || 'flag')
				|| (existing.hint || '') !== (sourceArea.hint || '')
				|| (existing.placeholder || '') !== (sourceArea.placeholder || '')
				|| (existing.personLabel || '') !== (sourceArea.personLabel || '')
				|| (existing.projectLabel || '') !== (sourceArea.projectLabel || '');
			if (!fieldsChanged) return;
			var labelOwner = areaByLabel[sourceArea.label.toLowerCase()];
			if (labelOwner && labelOwner !== existing) return;
			if (plannedAreaLabels[sourceArea.label.toLowerCase()]) return;
			plannedAreaLabels[sourceArea.label.toLowerCase()] = true;
			plan.updateAreas.push({ targetId: existing.id, source: sourceArea });
			return;
		}
		if (DB.areas.length + plan.addAreas.length >= AREA_LIMIT) { plan.skippedOverLimit++; return; }
		if (plannedAreaLabels[sourceArea.label.toLowerCase()]) return;
		plannedAreaLabels[sourceArea.label.toLowerCase()] = true;
		plan.addAreas.push(sourceArea);
		areaByLabel[sourceArea.label.toLowerCase()] = sourceArea;
		if (sourceArea.id) areaById[sourceArea.id] = sourceArea;
	});

	var fallbackSettingsAreaId = projectAreaFallbackIdFor(DB);
	var settingsAreaIdByLabel = {};
	DB.areas.forEach(function (area) { settingsAreaIdByLabel[area.label.toLowerCase()] = area.id; });
	plan.addAreas.forEach(function (sourceArea) {
		var sourceLabelKey = sourceArea.label.toLowerCase();
		if (!settingsAreaIdByLabel[sourceLabelKey]) settingsAreaIdByLabel[sourceLabelKey] = sourceArea.id || ('__new__:' + sourceLabelKey);
	});
	function settingsAreaKeyFor(areaName) {
		var labelKey = String(areaName || '').trim().toLowerCase();
		if (!labelKey) return fallbackSettingsAreaId;
		return settingsAreaIdByLabel[labelKey] || fallbackSettingsAreaId;
	}
	var groupKeys = {};
	DB.appGroups.forEach(function (group) { groupKeys[groupAreaIdOf(group) + '|' + group.name.toLowerCase()] = group.id; });
	var plannedGroupKeys = {};
	function planGroup(groupName, areaName) {
		var cleaned = cleanText(groupName, 60).replace(/\s+/g, ' ');
		if (!cleaned) return '';
		var key = settingsAreaKeyFor(areaName) + '|' + cleaned.toLowerCase();
		if (groupKeys[key] || plannedGroupKeys[key]) return '';
		if (DB.appGroups.length + plan.addGroups.length >= 40) { plan.skippedOverLimit++; return ''; }
		plan.addGroups.push({ name: cleaned, areaName: cleanText(areaName, 40) });
		plannedGroupKeys[key] = true;
		return key;
	}
	envelope.appGroups.forEach(function (sourceGroup) { planGroup(sourceGroup.name, sourceGroup.areaName); });
	envelope.projects.forEach(function (sourceProject) {
		if (sourceProject.groupName) planGroup(sourceProject.groupName, sourceProject.areaName);
	});

	var projectKeys = {};
	DB.projects.forEach(function (project) { projectKeys[projectAreaIdOf(project) + '|' + project.name.toLowerCase()] = project; });
	var plannedProjectKeys = {};
	envelope.projects.forEach(function (sourceProject) {
		var areaKey = settingsAreaKeyFor(sourceProject.areaName);
		var nameKey = areaKey + '|' + sourceProject.name.toLowerCase();
		var existingProject = projectKeys[nameKey] || null;
		var desiredGroupName = sourceProject.groupName || '';
		if (existingProject) {
			if (!desiredGroupName) return;
			var currentGroup = existingProject.groupId ? appGroupById(existingProject.groupId) : null;
			var currentGroupName = currentGroup ? currentGroup.name : '';
			if (currentGroupName.toLowerCase() === desiredGroupName.toLowerCase()) return;
			if (plannedProjectKeys[nameKey]) return;
			plannedProjectKeys[nameKey] = true;
			plan.updateProjects.push({ projectId: existingProject.id, name: existingProject.name, groupName: desiredGroupName, areaName: sourceProject.areaName });
			return;
		}
		if (plannedProjectKeys[nameKey]) return;
		plannedProjectKeys[nameKey] = true;
		plan.addProjects.push({ name: sourceProject.name, groupName: desiredGroupName, areaName: sourceProject.areaName });
	});

	var personNamesByKey = {};
	DB.people.forEach(function (person) { personNamesByKey[person.name.toLowerCase()] = true; });
	var plannedPeople = {};
	envelope.people.forEach(function (personName) {
		var key = personName.toLowerCase();
		if (personNamesByKey[key] || plannedPeople[key]) return;
		plannedPeople[key] = true;
		plan.addPeople.push(personName);
	});

	if (envelope.profile.displayName && envelope.profile.displayName !== (DB.profile.displayName || '')) plan.nameChange = envelope.profile.displayName;
	if (envelope.ui.present && (Number(DB.ui.timeBudget) !== envelope.ui.timeBudget
		|| (DB.ui.energy === 'low') !== (envelope.ui.energy === 'low')
		|| DB.ui.sort !== envelope.ui.sort
		|| (!!DB.ui.showDone) !== envelope.ui.showDone)) {
		plan.uiChange = true;
	}
	return plan;
}
function settingsPlanHasChanges(plan) {
	return !!(plan.addAreas.length || plan.updateAreas.length || plan.addGroups.length || plan.addProjects.length || plan.updateProjects.length || plan.addPeople.length || plan.nameChange || plan.uiChange || plan.skippedOverLimit);
}
function settingsPlanSummary(plan) {
	if (!settingsPlanHasChanges(plan)) return 'Everything from this settings copy is already in this record.';
	var summary = 'Adds ' + plan.addAreas.length + ' categor' + (plan.addAreas.length === 1 ? 'y' : 'ies') + ', '
		+ plan.addGroups.length + ' app group' + (plan.addGroups.length === 1 ? '' : 's') + ', '
		+ plan.addProjects.length + ' app' + (plan.addProjects.length === 1 ? '' : 's') + ' and '
		+ plan.addPeople.length + ' ' + (plan.addPeople.length === 1 ? 'person' : 'people') + '.';
	if (plan.updateAreas.length || plan.updateProjects.length) {
		summary += ' Updates ' + plan.updateAreas.length + ' categor' + (plan.updateAreas.length === 1 ? 'y' : 'ies') + ' and '
			+ plan.updateProjects.length + ' app' + (plan.updateProjects.length === 1 ? '' : 's') + '.';
	}
	if (plan.nameChange) summary += ' Your name becomes ' + plan.nameChange + '.';
	if (plan.uiChange) summary += ' View preferences are updated.';
	if (plan.skippedOverLimit) summary += ' ' + plan.skippedOverLimit + ' item' + (plan.skippedOverLimit === 1 ? ' was' : 's were') + ' skipped because a limit is reached.';
	return summary;
}
function settingsPlanListHtml(plan) {
	var lines = [];
	function addLine(label, values) {
		if (!values.length) return;
		lines.push('<li><strong>' + esc(label) + '</strong> ' + esc(values.join(', ')) + '</li>');
	}
	addLine('Categories to add:', plan.addAreas.map(function (area) { return area.label; }));
	addLine('Categories to update:', plan.updateAreas.map(function (change) { return change.source.label; }));
	addLine('App groups to add:', plan.addGroups.map(function (group) {
		return (group.areaName ? group.areaName + ' > ' : '') + group.name;
	}));
	addLine('Apps to add:', plan.addProjects.map(function (project) {
		return (project.areaName ? project.areaName + ' > ' : '') + (project.groupName ? project.groupName + ' > ' : '') + project.name;
	}));
	addLine('Apps moved to a group:', plan.updateProjects.map(function (change) {
		return (change.areaName ? change.areaName + ' > ' : '') + change.name + ' -> ' + change.groupName;
	}));
	addLine('People to add:', plan.addPeople);
	if (plan.nameChange) lines.push('<li><strong>Your name:</strong> ' + esc(plan.nameChange) + '</li>');
	if (plan.uiChange) lines.push('<li><strong>View preferences:</strong> time budget, energy, sort and the completed toggle are updated</li>');
	return lines.length ? '<ul class="tc-ssot-list">' + lines.join('') + '</ul>' : '';
}
function openPasteSettingsModal() {
	if (isReadOnly) return;
	_settingsPending = null;
	openModal('<h2 class="tc-modal-title">Paste settings</h2>'
		+ '<p class="tc-modal-text">Copy settings from another TaskCompass (Settings - Copy settings) and paste the text below. This adds the categories, app groups, apps and people of that copy to this record and updates matching ones by name; tasks are not touched and items only in this record stay.</p>'
		+ '<textarea class="tc-modal-textarea" id="tc-settings-paste-text" rows="8" placeholder=\'{"kind":"taskcompass-settings", ...}\'></textarea>'
		+ '<div class="tc-modal-error" id="tc-settings-paste-error" hidden></div>'
		+ '<div class="tc-ssot-preview" id="tc-settings-paste-preview" hidden></div>'
		+ '<div class="tc-modal-actions">'
		+ '<button type="button" class="tc-btn" data-action="modal-close">Cancel</button>'
		+ '<button type="button" class="tc-btn" data-action="settings-read-clipboard">Paste from clipboard</button>'
		+ '<button type="button" class="tc-btn" data-action="settings-preview">Preview</button>'
		+ '<button type="button" class="tc-btn tc-btn-primary" data-action="settings-paste" id="tc-settings-apply" disabled>Apply settings</button>'
		+ '</div>');
	var textarea = el('tc-settings-paste-text');
	if (textarea) textarea.focus();
}
function showSettingsPasteError(message) {
	var node = el('tc-settings-paste-error');
	if (!node) return;
	node.textContent = message;
	node.hidden = !message;
}
function invalidateSettingsPastePreview() {
	_settingsPending = null;
	var preview = el('tc-settings-paste-preview');
	if (preview) { preview.hidden = true; preview.innerHTML = ''; }
	var applyButton = el('tc-settings-apply');
	if (applyButton) applyButton.disabled = true;
	showSettingsPasteError('');
}
function readSettingsClipboard() {
	showSettingsPasteError('');
	if (typeof navigator === 'undefined' || !navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
		showSettingsPasteError('Clipboard reading is not available here - click the text box and press Ctrl+V.');
		return;
	}
	navigator.clipboard.readText().then(function (clipboardText) {
		var textarea = el('tc-settings-paste-text');
		if (!textarea) return;
		textarea.value = clipboardText || '';
		previewSettingsPaste();
	}, function () {
		showSettingsPasteError('Clipboard access was blocked - click the text box and press Ctrl+V.');
	});
}
function previewSettingsPaste() {
	showSettingsPasteError('');
	var textarea = el('tc-settings-paste-text');
	var preview = el('tc-settings-paste-preview');
	var applyButton = el('tc-settings-apply');
	_settingsPending = null;
	if (!textarea) return;
	var parsed = parseSettingsEnvelope(textarea.value);
	if (parsed.error) {
		if (preview) { preview.hidden = true; preview.innerHTML = ''; }
		if (applyButton) applyButton.disabled = true;
		showSettingsPasteError(parsed.error);
		return;
	}
	var envelope = parsed.envelope;
	var plan = buildSettingsPastePlan(envelope);
	_settingsPending = { envelope: envelope, plan: plan };
	var html = '<p class="tc-ssot-summary">' + esc(settingsPlanSummary(plan)) + '</p>' + settingsPlanListHtml(plan);
	if (preview) { preview.innerHTML = html; preview.hidden = false; }
	if (applyButton) applyButton.disabled = !settingsPlanHasChanges(plan);
}
function confirmSettingsPaste() {
	if (isReadOnly) return;
	if (!_settingsPending) { showSettingsPasteError('Click Preview first so the copy is checked.'); return; }
	var envelope = _settingsPending.envelope;
	var plan = _settingsPending.plan;
	if (!settingsPlanHasChanges(plan)) { showSettingsPasteError('Nothing to apply - everything from this settings copy is already in this record.'); return; }
	/* 1) Categories first, so app groups and apps can resolve their category by name. */
	plan.updateAreas.forEach(function (change) {
		var targetArea = null;
		DB.areas.forEach(function (area) { if (area.id === change.targetId) targetArea = area; });
		if (!targetArea) return;
		var labelConflict = false;
		DB.areas.forEach(function (area) {
			if (area.id !== change.targetId && area.label.toLowerCase() === change.source.label.toLowerCase()) labelConflict = true;
		});
		if (!labelConflict) targetArea.label = change.source.label;
		targetArea.icon = change.source.icon || 'flag';
		targetArea.hint = change.source.hint;
		targetArea.placeholder = change.source.placeholder;
		targetArea.personLabel = change.source.personLabel;
		targetArea.projectLabel = change.source.projectLabel;
	});
	plan.addAreas.forEach(function (sourceArea) {
		if (DB.areas.length >= AREA_LIMIT) return;
		var existsByLabel = DB.areas.some(function (area) { return area.label.toLowerCase() === sourceArea.label.toLowerCase(); });
		if (existsByLabel) return;
		var usableId = (sourceArea.id && !areaIdExists(DB, sourceArea.id)) ? sourceArea.id : newId('area');
		DB.areas.push({
			id: usableId,
			label: sourceArea.label,
			icon: sourceArea.icon || 'flag',
			hint: sourceArea.hint || '',
			placeholder: sourceArea.placeholder || '',
			personLabel: sourceArea.personLabel || 'Person (optional)',
			projectLabel: sourceArea.projectLabel || 'Project (optional)'
		});
	});
	var fallbackSettingsAreaId = projectAreaFallbackIdFor(DB);
	var areaIdsByLabel = {};
	DB.areas.forEach(function (area) { areaIdsByLabel[area.label.toLowerCase()] = area.id; });
	function areaIdForSettingsName(areaName) {
		return areaIdsByLabel[String(areaName || '').toLowerCase()] || fallbackSettingsAreaId;
	}
	/* 2) App groups inside their category. */
	var groupIdsByKey = {};
	DB.appGroups.forEach(function (group) { groupIdsByKey[groupAreaIdOf(group) + '|' + group.name.toLowerCase()] = group.id; });
	plan.addGroups.forEach(function (entry) {
		var targetAreaId = areaIdForSettingsName(entry.areaName);
		var key = targetAreaId + '|' + entry.name.toLowerCase();
		if (groupIdsByKey[key]) return;
		var group = { id: newId('grp'), name: entry.name, areaId: targetAreaId };
		DB.appGroups.push(group);
		groupIdsByKey[key] = group.id;
	});
	/* 3) Apps: move existing ones into the copy's group, add the missing ones. */
	plan.updateProjects.forEach(function (change) {
		var project = projectById(change.projectId);
		if (!project) return;
		var targetAreaId = projectAreaIdOf(project);
		var targetGroupId = groupIdsByKey[targetAreaId + '|' + String(change.groupName || '').toLowerCase()];
		if (targetGroupId) project.groupId = targetGroupId;
	});
	plan.addProjects.forEach(function (entry) {
		var targetAreaId = areaIdForSettingsName(entry.areaName);
		var existsInArea = DB.projects.some(function (project) { return projectAreaIdOf(project) === targetAreaId && project.name.toLowerCase() === entry.name.toLowerCase(); });
		if (existsInArea) return;
		var targetGroupId = entry.groupName ? (groupIdsByKey[targetAreaId + '|' + entry.groupName.toLowerCase()] || '') : '';
		DB.projects.push({ id: newId('prj'), name: entry.name, groupId: targetGroupId, areaId: targetAreaId });
	});
	/* 4) People, name and view preferences. */
	plan.addPeople.forEach(function (personName) {
		var existsByName = DB.people.some(function (person) { return person.name.toLowerCase() === personName.toLowerCase(); });
		if (!existsByName) DB.people.push({ id: newId('per'), name: personName });
	});
	if (plan.nameChange) DB.profile.displayName = plan.nameChange;
	if (plan.uiChange && envelope.ui.present) {
		DB.ui.timeBudget = envelope.ui.timeBudget;
		DB.ui.energy = envelope.ui.energy;
		DB.ui.sort = envelope.ui.sort;
		DB.ui.showDone = envelope.ui.showDone;
	}
	_settingsPending = null;
	closeModal();
	persist();
	renderAll();
	notify('Settings applied - ' + settingsPlanSummary(plan), 'success');
}

/* ── Shared task store: tasks-uniconbaseapps bucket documents ───────────────
   Firestore bills per document read and caps a document at 1 MiB. Tasks are
   therefore stored in monthly bucket documents (one document holds many task
   items; a large month splits into numbered parts) listed in a small index
   document of the same type:
     index  { kind: 'index',  schemaVersion, activePeriod, buckets: [{ objectId, period, part }] }
     bucket { kind: 'bucket', schemaVersion, period, part, tasks: [...], taskCount, openCount }
   Boot reads the index (1 read) and only the active month's buckets (1+ reads);
   older months load on demand. On the first open of a new month the open and
   waiting tasks roll over into the new month. Only changed parts are written
   and the index is rewritten only when the bucket list or active period changes.
   When object access is not enabled the tool keeps the original record-value
   task list (storage.mode = 'record'). ─────────────────────────────────────── */

function tasksObjectType() {
	var value = cleanText(tool.param('tasksObjectType', DEFAULT_TASKS_OBJECT_TYPE), 120);
	return value || DEFAULT_TASKS_OBJECT_TYPE;
}

function objectCrudAvailable() {
	if (typeof tool.requestObjects !== 'function') return false;
	return tool.param('allowObjectCRUD', '') === 'yes';
}

function periodKeyFor(dateObject) {
	return dateObject.getFullYear() + '-' + pad2(dateObject.getMonth() + 1);
}
function currentPeriodKey() { return periodKeyFor(new Date()); }
function periodLabel(periodKey) {
	var match = /^(\d{4})-(\d{2})$/.exec(String(periodKey || ''));
	if (!match) return String(periodKey || '');
	var date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
	return date.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' });
}

function readObjectData(object) {
	if (!object) return {};
	var productData = object.productData || {};
	var data = productData.data_categoriesBased;
	if (!data && object.data_categoriesBased) data = object.data_categoriesBased;
	return (data && typeof data === 'object') ? data : {};
}
function objectIsTaskIndex(object) { return readObjectData(object).kind === 'index'; }
function objectIsTaskBucket(object) { return readObjectData(object).kind === 'bucket'; }

function cmsGetObject(objectType, objectId, callback) {
	try {
		tool.requestObjects('get', { mainObjectType: objectType, objectId: objectId }, function (error, result) {
			callback(error || null, (result && result.object) || null);
		});
	} catch (error) { callback(String((error && error.message) || error), null); }
}
function cmsQueryObjects(objectType, callback) {
	try {
		tool.requestObjects('query', { mainObjectType: objectType }, function (error, result) {
			callback(error || null, (result && result.objects) || []);
		});
	} catch (error) { callback(String((error && error.message) || error), []); }
}
function cmsCreateObject(objectType, name, data, callback) {
	try {
		tool.requestObjects('create', { mainObjectType: objectType, name: name, productData: { data_categoriesBased: data } }, function (error, result) {
			callback(error || null, (result && result.object) || null);
		});
	} catch (error) { callback(String((error && error.message) || error), null); }
}
function cmsUpdateObject(objectType, objectId, data, callback) {
	try {
		tool.requestObjects('update', { mainObjectType: objectType, objectId: objectId, productData: { data_categoriesBased: data } }, function (error, result) {
			callback(error || null, result || null);
		});
	} catch (error) { callback(String((error && error.message) || error), null); }
}
function cmsDeleteObject(objectType, objectId, callback) {
	try {
		tool.requestObjects('delete', { mainObjectType: objectType, objectId: objectId }, function (error, result) {
			callback(error || null, result || null);
		});
	} catch (error) { callback(String((error && error.message) || error), null); }
}
function isVersionConflict(error) {
	var text = String(error || '').toLowerCase();
	return text.indexOf('version') !== -1 || text.indexOf('load the object') !== -1 || text.indexOf('conflict') !== -1;
}

/* ── bucket partitioning ── */

function taskItemBytes(task) {
	return JSON.stringify(task).length + 1;
}

function partitionTasks(tasks) {
	if (!tasks.length) return [];
	var ordered = tasks.slice().sort(function (left, right) {
		var leftCreated = String(left.createdAt || '');
		var rightCreated = String(right.createdAt || '');
		if (leftCreated !== rightCreated) return leftCreated < rightCreated ? -1 : 1;
		return String(left.id) < String(right.id) ? -1 : 1;
	});
	var parts = [];
	var currentPart = [];
	var currentBytes = 0;
	ordered.forEach(function (task) {
		var bytes = taskItemBytes(task);
		var overCount = currentPart.length >= BUCKET_SAFE_TASKS;
		var overBytes = currentPart.length > 0 && (currentBytes + bytes) > BUCKET_SAFE_BYTES;
		if (overCount || overBytes) {
			parts.push(currentPart);
			currentPart = [];
			currentBytes = 0;
		}
		currentPart.push(task);
		currentBytes += bytes;
	});
	if (currentPart.length) parts.push(currentPart);
	return parts;
}

function bucketName(period, partNumber) {
	return 'Tasks ' + period + (partNumber > 1 ? ' part ' + partNumber : '');
}
function bucketPayload(period, partNumber, tasks) {
	var openCount = 0;
	tasks.forEach(function (task) { if (task.status !== 'done') openCount++; });
	return {
		kind: 'bucket',
		schemaVersion: BUCKET_SCHEMA_VERSION,
		period: period,
		part: partNumber,
		tasks: tasks,
		taskCount: tasks.length,
		openCount: openCount,
		updatedAt: nowIso()
	};
}

/* ── index doc + bucket loading ── */

function normalizeIndexObject(object) {
	var data = readObjectData(object);
	var buckets = [];
	(Array.isArray(data.buckets) ? data.buckets : []).forEach(function (entry) {
		if (!entry || !entry.objectId) return;
		buckets.push({
			objectId: String(entry.objectId),
			period: cleanText(entry.period, 20),
			part: Number(entry.part) || 1
		});
	});
	return {
		objectId: object.id,
		activePeriod: cleanText(data.activePeriod, 20),
		buckets: buckets
	};
}

function indexBucketsForPeriod(index, period) {
	if (!index) return [];
	return index.buckets.filter(function (entry) { return entry.period === period; })
		.sort(function (left, right) { return left.part - right.part; });
}

function loadTaskIndex(objectType, callback) {
	var cachedId = DB.storage.indexObjectId || '';
	if (cachedId) {
		cmsGetObject(objectType, cachedId, function (error, object) {
			if (!error && object && objectIsTaskIndex(object)) { callback(null, object); return; }
			discoverTaskIndex(objectType, callback);
		});
		return;
	}
	discoverTaskIndex(objectType, callback);
}

function discoverTaskIndex(objectType, callback) {
	cmsQueryObjects(objectType, function (error, objects) {
		if (error) { callback(error, null); return; }
		var found = null;
		objects.forEach(function (object) {
			if (!objectIsTaskIndex(object)) return;
			if (!found || String(object.created || '') < String(found.created || '')) found = object;
		});
		if (found) { callback(null, found); return; }
		cmsCreateObject(objectType, 'Task store index', {
			kind: 'index',
			schemaVersion: BUCKET_SCHEMA_VERSION,
			activePeriod: '',
			buckets: [],
			updatedAt: nowIso()
		}, function (createError, created) {
			if (createError || !created) { callback(createError || 'The task store index could not be created.', null); return; }
			callback(null, created);
		});
	});
}

function loadPeriodBuckets(objectType, periods, callback) {
	var queue = [];
	var tasksByPeriod = {};
	var snapshotsByPeriod = {};
	periods.forEach(function (period) {
		tasksByPeriod[period] = [];
		snapshotsByPeriod[period] = [];
		indexBucketsForPeriod(_store.index, period).forEach(function (entry) {
			queue.push({ period: period, entry: entry });
		});
	});
	var position = 0;
	function next() {
		if (position >= queue.length) {
			periods.forEach(function (period) { _store.periodBuckets[period] = snapshotsByPeriod[period]; });
			callback(null, tasksByPeriod);
			return;
		}
		var item = queue[position++];
		cmsGetObject(objectType, item.entry.objectId, function (error, object) {
			if (error) { callback(error, null); return; }
			if (object) {
				var bucketTasks = [];
				var data = readObjectData(object);
				(Array.isArray(data.tasks) ? data.tasks : []).forEach(function (rawTask) {
					var task = normalizeTask(rawTask, DB);
					if (task) bucketTasks.push(task);
				});
				bucketTasks.forEach(function (task) { tasksByPeriod[item.period].push(task); });
				snapshotsByPeriod[item.period].push({
					objectId: item.entry.objectId,
					part: item.entry.part,
					snapshot: JSON.stringify(bucketTasks)
				});
			}
			next();
		});
	}
	next();
}

/* ── boot: load index + active (and rolling-over) month ── */

function initTaskStore() {
	_store.available = objectCrudAvailable();
	if (!_store.available) {
		_store.mode = 'record';
		_store.error = DB.storage.mode === 'objects'
			? 'Shared task objects are not accessible on this field right now. Enable "Allow object CRUD" and allow ' + tasksObjectType() + ' in allowedObjectTypes, then reload.'
			: '';
		renderAll();
		return;
	}
	_store.mode = 'objects';
	_store.loading = true;
	_store.error = '';
	renderAll();
	var objectType = tasksObjectType();
	loadTaskIndex(objectType, function (error, indexObject) {
		if (error || !indexObject) {
			failTaskStore(error || 'The task store index could not be loaded.');
			return;
		}
		_store.indexObjectId = indexObject.id;
		_store.index = normalizeIndexObject(indexObject);
		DB.storage.indexObjectId = indexObject.id;
		continueTaskStoreBoot(objectType);
	});
}

function failTaskStore(message) {
	_store.loading = false;
	_store.ready = false;
	_store.mode = 'record';
	_store.error = String(message || 'Unknown error');
	_store.lastError = _store.error;
	renderAll();
}

function continueTaskStoreBoot(objectType) {
	var activeNow = currentPeriodKey();
	var index = _store.index;
	var savedActive = index.activePeriod || '';
	var periodsToLoad = [activeNow];
	if (savedActive && savedActive !== activeNow && indexBucketsForPeriod(index, savedActive).length) periodsToLoad.push(savedActive);

	loadPeriodBuckets(objectType, periodsToLoad, function (loadError, tasksByPeriod) {
		if (loadError) { failTaskStore(loadError); return; }

		var recordTasks = DB.tasks.slice();
		var collected = [];
		var taskPeriod = {};
		periodsToLoad.forEach(function (period) {
			(tasksByPeriod[period] || []).forEach(function (task) {
				if (taskPeriod[task.id] !== undefined) return;
				taskPeriod[task.id] = period;
				collected.push(task);
			});
		});
		if (recordTasks.length) {
			recordTasks.forEach(function (task) {
				if (taskPeriod[task.id] !== undefined) return;
				taskPeriod[task.id] = activeNow;
				collected.push(task);
			});
		}
		DB.tasks = collected;
		_store.taskPeriod = taskPeriod;

		var rolledOver = 0;
		if (savedActive && savedActive !== activeNow) {
			DB.tasks.forEach(function (task) {
				if (task.status !== 'done' && _store.taskPeriod[task.id] === savedActive) {
					_store.taskPeriod[task.id] = activeNow;
					rolledOver++;
				}
			});
		}
		normalizeTaskPeriodAssignments();

		_store.loading = false;
		_store.ready = true;
		_store.error = '';
		_store.indexSnapshot = JSON.stringify({ activePeriod: savedActive, buckets: index.buckets });
		DB.storage.indexObjectId = _store.indexObjectId;
		DB.storage.activePeriod = activeNow;
		renderAll();

		if (recordTasks.length) notify(recordTasks.length + ' task' + (recordTasks.length === 1 ? '' : 's') + ' moved into the shared ' + objectType + ' store', 'success');
		if (rolledOver) notify(rolledOver + ' open task' + (rolledOver === 1 ? '' : 's') + ' rolled over to ' + periodLabel(activeNow), 'info');
		runTaskStoreSync();
	});
}

/* ── diff sync: write only changed parts, index only on structure change ── */

function normalizeTaskPeriodAssignments() {
	var activeNow = currentPeriodKey();
	DB.tasks.forEach(function (task) {
		if (task.status !== 'done') { _store.taskPeriod[task.id] = activeNow; return; }
		if (!_store.taskPeriod[task.id]) _store.taskPeriod[task.id] = activeNow;
	});
}

function computePeriodPlan(period) {
	var tasks = [];
	DB.tasks.forEach(function (task) { if (_store.taskPeriod[task.id] === period) tasks.push(task); });
	var parts = partitionTasks(tasks);
	var existing = (_store.periodBuckets[period] || []).slice().sort(function (left, right) { return left.part - right.part; });
	var partCount = Math.max(parts.length, existing.length);
	var changed = false;
	for (var position = 0; position < partCount; position++) {
		var plannedTasks = parts[position];
		var existingBucket = existing[position];
		if (plannedTasks && existingBucket) {
			if (JSON.stringify(plannedTasks) !== existingBucket.snapshot) changed = true;
		} else if (plannedTasks || existingBucket) {
			changed = true;
		}
	}
	return { period: period, parts: parts, existing: existing, needsWrite: changed };
}

function scheduleTaskStoreSync(immediate) {
	if (_store.mode !== 'objects' || !_store.ready) return;
	if (_store.writeTimer) { clearTimeout(_store.writeTimer); _store.writeTimer = null; }
	if (immediate) { runTaskStoreSync(); return; }
	_store.writeTimer = setTimeout(function () {
		_store.writeTimer = null;
		runTaskStoreSync();
	}, TASK_SYNC_DEBOUNCE_MS);
}

function runTaskStoreSync() {
	if (_store.mode !== 'objects' || !_store.ready) return;
	if (_store.writing) { _store.writeQueued = true; return; }
	normalizeTaskPeriodAssignments();
	var activeNow = currentPeriodKey();
	var periods = Object.keys(_store.periodBuckets);
	if (periods.indexOf(activeNow) === -1) periods.push(activeNow);
	var plans = [];
	periods.forEach(function (period) {
		var plan = computePeriodPlan(period);
		if (plan.needsWrite) plans.push(plan);
	});
	var indexNeedsWrite = !_store.indexSnapshot || _store.indexSnapshot !== JSON.stringify({ activePeriod: activeNow, buckets: _store.index.buckets });
	if (!plans.length && !indexNeedsWrite) {
		_store.lastSyncedAt = nowIso();
		_store.lastError = '';
		renderStoreState();
		return;
	}
	_store.writing = true;
	_store.lastError = '';
	renderStoreState();
	var planIndex = 0;
	function nextPlan() {
		if (planIndex >= plans.length) { writeIndexAndFinish(); return; }
		applyPeriodPlan(plans[planIndex], function (error) {
			if (error) { finishStoreSyncError(error); return; }
			planIndex++;
			nextPlan();
		});
	}
	nextPlan();
}

function applyPeriodPlan(plan, callback) {
	var objectType = tasksObjectType();
	var period = plan.period;
	var parts = plan.parts;
	var existing = plan.existing;
	var partCount = Math.max(parts.length, existing.length);
	var newBuckets = [];
	var position = 0;

	function finish(error) {
		if (error) { callback(error); return; }
		_store.periodBuckets[period] = newBuckets;
		_store.index.buckets = _store.index.buckets.filter(function (entry) { return entry.period !== period; })
			.concat(newBuckets.map(function (bucket) { return { objectId: bucket.objectId, period: period, part: bucket.part }; }));
		callback(null);
	}

	function step() {
		if (position >= partCount) { finish(null); return; }
		var partNumber = position + 1;
		var plannedTasks = parts[position];
		var existingBucket = existing[position];
		position++;
		if (plannedTasks && existingBucket) {
			var plannedSnapshot = JSON.stringify(plannedTasks);
			if (plannedSnapshot === existingBucket.snapshot) {
				newBuckets.push({ objectId: existingBucket.objectId, part: partNumber, snapshot: plannedSnapshot });
				step();
				return;
			}
			updateBucketWithRetry(objectType, existingBucket.objectId, period, partNumber, plannedTasks, function (error) {
				if (error) { finish(error); return; }
				newBuckets.push({ objectId: existingBucket.objectId, part: partNumber, snapshot: plannedSnapshot });
				step();
			});
			return;
		}
		if (plannedTasks) {
			var createSnapshot = JSON.stringify(plannedTasks);
			cmsCreateObject(objectType, bucketName(period, partNumber), bucketPayload(period, partNumber, plannedTasks), function (error, created) {
				if (error || !created || !created.id) { finish(error || 'The task bucket could not be created.'); return; }
				newBuckets.push({ objectId: created.id, part: partNumber, snapshot: createSnapshot });
				step();
			});
			return;
		}
		cmsDeleteObject(objectType, existingBucket.objectId, function (error) {
			if (error) { finish(error); return; }
			step();
		});
	}
	step();
}

function updateBucketWithRetry(objectType, objectId, period, partNumber, tasks, callback) {
	var payload = bucketPayload(period, partNumber, tasks);
	cmsUpdateObject(objectType, objectId, payload, function (error) {
		if (!error) { callback(null); return; }
		if (!isVersionConflict(error)) { callback(error); return; }
		cmsGetObject(objectType, objectId, function (getError, object) {
			if (getError || !object) { callback(getError || 'The task bucket could not be reloaded.'); return; }
			cmsUpdateObject(objectType, objectId, payload, function (retryError) { callback(retryError || null); });
		});
	});
}

function writeIndexAndFinish() {
	var activeNow = currentPeriodKey();
	var desiredSnapshot = JSON.stringify({ activePeriod: activeNow, buckets: _store.index.buckets });
	if (_store.indexSnapshot === desiredSnapshot) { finishStoreSyncSuccess(); return; }
	cmsUpdateObject(tasksObjectType(), _store.indexObjectId, {
		kind: 'index',
		schemaVersion: BUCKET_SCHEMA_VERSION,
		activePeriod: activeNow,
		buckets: _store.index.buckets,
		updatedAt: nowIso()
	}, function (error) {
		if (error) { finishStoreSyncError(error); return; }
		_store.index.activePeriod = activeNow;
		_store.indexSnapshot = desiredSnapshot;
		finishStoreSyncSuccess();
	});
}

function finishStoreSyncSuccess() {
	_store.writing = false;
	_store.lastSyncedAt = nowIso();
	_store.lastError = '';
	_store.errorNotified = false;
	var needsMigrationPersist = DB.storage.mode !== 'objects';
	DB.storage.mode = 'objects';
	DB.storage.indexObjectId = _store.indexObjectId;
	DB.storage.activePeriod = currentPeriodKey();
	if (needsMigrationPersist) persistInternal(true, false);
	renderStoreState();
	if (_store.writeQueued) {
		_store.writeQueued = false;
		runTaskStoreSync();
	}
}

function finishStoreSyncError(error) {
	_store.writing = false;
	_store.lastError = String(error || 'Task sync failed');
	if (!_store.errorNotified) {
		_store.errorNotified = true;
		notify('Task sync failed: ' + _store.lastError, 'error');
	}
	renderStoreState();
}

/* ── store UI + history loading ── */

function renderStoreState() {
	var banner = el('tc-store-banner');
	if (banner) {
		var message = '';
		if (_store.mode === 'objects' && _store.loading) message = 'Loading tasks from ' + tasksObjectType() + '…';
		else if (_store.error) message = 'Shared task store unavailable: ' + _store.error;
		else if (_store.mode === 'objects' && _store.lastError) message = 'Task sync failed: ' + _store.lastError + ' - open Settings and retry the sync.';
		banner.textContent = message;
		banner.hidden = !message;
	}
	var status = el('tc-store-status');
	if (status) {
		var html = '';
		if (_store.mode === 'objects' && _store.ready) {
			var bucketCount = 0;
			Object.keys(_store.periodBuckets).forEach(function (period) { bucketCount += (_store.periodBuckets[period] || []).length; });
			html = '<strong>Shared task store</strong> · <code>' + esc(tasksObjectType()) + '</code> · ' + bucketCount + ' bucket document' + (bucketCount === 1 ? '' : 's') + ' loaded'
				+ (_store.lastSyncedAt ? ' · synced ' + esc(formatDateTime(_store.lastSyncedAt)) : '')
				+ (_store.lastError ? ' · <span class="tc-store-error">last sync failed</span>' : '');
		} else if (_store.error) {
			html = '<strong>Shared task store unavailable</strong> · ' + esc(_store.error);
		} else {
			html = '<strong>This record</strong> · tasks live in the record value. Enable Allow object CRUD and allow <code>' + esc(tasksObjectType()) + '</code> in allowedObjectTypes to use the shared bucket store.';
		}
		status.innerHTML = html;
	}
	var retry = el('tc-store-retry');
	if (retry) {
		retry.hidden = !(_store.mode === 'objects' && !!_store.lastError);
		retry.disabled = _store.writing || _store.loading;
	}
}

function renderDoneHistory() {
	var host = el('tc-done-history');
	if (!host) return;
	if (_store.mode !== 'objects' || !_store.ready || !_store.index) { host.innerHTML = ''; return; }
	var knownPeriods = {};
	Object.keys(_store.periodBuckets).forEach(function (period) { knownPeriods[period] = true; });
	var periods = [];
	_store.index.buckets.forEach(function (entry) {
		if (!entry.period || knownPeriods[entry.period]) return;
		if (periods.indexOf(entry.period) === -1) periods.push(entry.period);
	});
	periods.sort().reverse();
	if (!periods.length) { host.innerHTML = ''; return; }
	var html = '<div class="tc-history-block"><h3 class="tc-history-title">Earlier months</h3>'
		+ '<p class="tc-history-sub">Older buckets stay in the store and are read only when you open them (one read per month part).</p><div class="tc-history-list">';
	periods.forEach(function (period) {
		html += '<button type="button" class="tc-btn tc-history-btn" data-action="load-period" data-period="' + esc(period) + '">Load ' + esc(periodLabel(period)) + '</button>';
	});
	html += '</div></div>';
	host.innerHTML = html;
}

function loadHistoryPeriod(period) {
	if (_store.mode !== 'objects' || !_store.ready || !period) return;
	if (_store.periodBuckets[period]) return;
	if (_store.error) { notify('The shared task store is not available: ' + _store.error, 'warning'); return; }
	loadPeriodBuckets(tasksObjectType(), [period], function (error, tasksByPeriod) {
		if (error) { notify('Could not load ' + periodLabel(period) + ': ' + error, 'error'); return; }
		var added = 0;
		(tasksByPeriod[period] || []).forEach(function (task) {
			if (taskById(task.id)) return;
			DB.tasks.push(task);
			_store.taskPeriod[task.id] = period;
			added++;
		});
		renderAll();
		notify(added + ' task' + (added === 1 ? '' : 's') + ' loaded from ' + periodLabel(period), 'success');
	});
}

function wipeAllTaskBuckets(callback) {
	var objectType = tasksObjectType();
	var deleteIndexedBuckets = function (index) {
		var entries = (index && Array.isArray(index.buckets)) ? index.buckets.slice() : [];
		var position = 0;
		function next() {
			if (position >= entries.length) {
				if (_store.index) _store.index.buckets = [];
				_store.periodBuckets = {};
				_store.taskPeriod = {};
				callback(null);
				return;
			}
			var entry = entries[position++];
			cmsDeleteObject(objectType, entry.objectId, function (error) {
				if (error) { callback(error); return; }
				next();
			});
		}
		next();
	};
	/* Reload the index first so bucket documents created by another tab or app
	   after this session opened are wiped too; fall back to the loaded index. */
	if (!_store.indexObjectId) { deleteIndexedBuckets(_store.index); return; }
	cmsGetObject(objectType, _store.indexObjectId, function (error, object) {
		if (!error && object && objectIsTaskIndex(object)) {
			_store.index = normalizeIndexObject(object);
			deleteIndexedBuckets(_store.index);
			return;
		}
		deleteIndexedBuckets(_store.index);
	});
}

/* ── Persistence ───────────────────────────────────────────────────────── */

function setSaveState(state) {
	var node = el('tc-save-state');
	if (!node) return;
	if (state === 'saved') { node.textContent = 'Saved'; node.className = 'tc-save-state is-saved'; node.title = 'Your changes are stored in this record'; }
	else if (state === 'saving') { node.textContent = 'Saving…'; node.className = 'tc-save-state is-saving'; node.title = 'Staging your change'; }
	else { node.textContent = 'Staged - press Save'; node.className = 'tc-save-state is-staged'; node.title = 'The change is staged in the form. Press Save in the CMS form to store it, or enable Request save on the field for automatic saving.'; }
}

function requestParentSaveNow() {
	_saveTimer = null;
	var finish = function (saved) {
		if (saved) { setSaveState('saved'); return; }
		setSaveState('staged');
		if (!_warnedAutosave) {
			_warnedAutosave = true;
			notify('Changes are staged in the form. Press Save in the CMS form to store them (enable "Request save" on the field to save automatically).', 'info');
		}
	};
	try {
		if (!isReadOnly && typeof tool.requestSave === 'function') {
			tool.requestSave(function (error, ok) { finish(!error && !!ok); });
		} else {
			finish(false);
		}
	} catch (error) {
		finish(false);
	}
}

/* In objects mode the record keeps only light state (profile, categories,
   projects, people, ui, guide, storage). Tasks live in the shared bucket documents. */
function recordValueForStorage() {
	if (DB.storage.mode !== 'objects') return DB;
	return {
		schemaVersion: DB.schemaVersion,
		profile: DB.profile,
		tasks: [],
		areas: DB.areas,
		appGroups: DB.appGroups,
		projects: DB.projects,
		people: DB.people,
		ui: DB.ui,
		guide: DB.guide,
		storage: DB.storage,
		updatedAt: DB.updatedAt
	};
}

function persist(immediate) { persistInternal(immediate, true); }

function persistInternal(immediate, syncTaskStore) {
	if (!DB) return;
	DB.updatedAt = nowIso();
	var staged = recordValueForStorage();
	_lastStagedJson = JSON.stringify(staged);
	try { tool.setValue(staged); } catch (error) { /* host unavailable */ }
	setSaveState('saving');
	if (_saveTimer) { clearTimeout(_saveTimer); _saveTimer = null; }
	if (immediate) requestParentSaveNow();
	else _saveTimer = setTimeout(requestParentSaveNow, 500);
	if (syncTaskStore) scheduleTaskStoreSync(immediate);
}

function flushPendingSave() {
	if (_saveTimer) {
		clearTimeout(_saveTimer);
		_saveTimer = null;
		requestParentSaveNow();
	}
	if (_store.writeTimer) {
		clearTimeout(_store.writeTimer);
		_store.writeTimer = null;
		runTaskStoreSync();
	}
}

/* ── Read-only and user identity ───────────────────────────────────────── */

function applyReadOnlyState(readOnlyValue) {
	isReadOnly = !!readOnlyValue;
	try { document.body.classList.toggle('is-ro', isReadOnly); } catch (error) { /* ignore */ }
	var banner = el('tc-readonly-banner');
	if (banner) banner.hidden = !isReadOnly;
	if (isReadOnly) { closeModal(); if (_addPanelOpen) closeAddPanel(true); }
}

function startUserPolling() {
	_user = getUserSafe();
	if (_user) { renderHeader(); return; }
	if (typeof tool.getUser !== 'function') { _noIdentity = true; renderHeader(); return; }
	var delays = [400, 1200, 2600, 5000];
	delays.forEach(function (delay) {
		setTimeout(function () {
			if (_user) return;
			_user = getUserSafe();
			if (_user) { renderHeader(); return; }
			if (delay === 5000) { _noIdentity = true; renderHeader(); }
		}, delay);
	});
}

/* ── Copy helper ───────────────────────────────────────────────────────── */

function copyText(text, successMessage) {
	if (!text) return;
	var fallback = function () {
		try {
			var area = document.createElement('textarea');
			area.value = text;
			area.setAttribute('readonly', '');
			area.className = 'tc-hidden-copy';
			document.body.appendChild(area);
			area.select();
			var ok = false;
			try { ok = document.execCommand('copy'); } catch (error) { ok = false; }
			document.body.removeChild(area);
			notify(ok ? (successMessage || 'Copied') : 'Copy did not work here - select the text and copy it by hand.', ok ? 'success' : 'warning');
		} catch (error) {
			notify('Copy did not work here.', 'warning');
		}
	};
	try {
		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(text).then(function () { notify(successMessage || 'Copied', 'success'); }, fallback);
			return;
		}
	} catch (error) { /* fall through */ }
	fallback();
}

/* ── Event handling ────────────────────────────────────────────────────── */

function handleClick(event) {
	var target = event.target;
	if (!target || !target.closest) return;
	if (_appSuggestionOpen && target !== el('tc-capture-input') && !target.closest('#tc-capture-app-suggestions')) {
		closeAppSuggestions();
	}
	var actionNode = target.closest('[data-action]');
	if (!actionNode) return;
	var action = actionNode.getAttribute('data-action');
	var taskId = actionNode.getAttribute('data-task-id') || '';

	if (action === 'pick-app-suggestion') { pickAppSuggestion(actionNode.getAttribute('data-project-id') || ''); return; }
	if (action === 'close-drawer') { closeDrawer(); return; }
	if (action === 'open-add') { openAddPanel(); return; }
	if (action === 'close-add') { closeAddPanel(); return; }
	if (action === 'nav') { navTo(actionNode.getAttribute('data-view')); return; }
	if (action === 'capture-area') {
		var area = actionNode.getAttribute('data-area');
		if (isAreaId(area)) { _captureArea = area; renderCapture(); }
		return;
	}
	if (action === 'open-task') { openTask(taskId); return; }
	if (action === 'complete-task') { completeTask(taskId); return; }
	if (action === 'reopen-task') { reopenTask(taskId); return; }
	if (action === 'duplicate-task') { duplicateTask(taskId); return; }
	if (action === 'complete-next-step') { completeNextStep(taskId); return; }
	if (action === 'delete-task') {
		if (isReadOnly) return;
		twoStepConfirm(actionNode, 'Click again to delete', function () { deleteTask(taskId); });
		return;
	}
	if (action === 'drawer-delete') {
		if (isReadOnly) return;
		twoStepConfirm(actionNode, 'Click again to delete', function () { deleteTask(taskId); });
		return;
	}
	if (action === 'step-remove') {
		removeStep(taskId, actionNode.getAttribute('data-step-id'));
		return;
	}
	if (action === 'step-add') { addStepFromInput(); return; }
	if (action === 'ai-breakdown') { runBreakdown(taskId); return; }
	if (action === 'ai-delegate') { runDelegatePlan(taskId); return; }
	if (action === 'copy-delegate-message') {
		var copyTask = taskById(taskId);
		if (!copyTask) return;
		copyText(copyTask.delegateMessage || composeDelegateMessage(copyTask), 'Message copied - paste it in a chat or email');
		return;
	}
	if (action === 'time-budget') {
		var budget = Number(actionNode.getAttribute('data-minutes')) || 0;
		DB.ui.timeBudget = budget;
		persist();
		renderTimeChips();
		renderDoNow();
		return;
	}
	if (action === 'energy') {
		var energy = actionNode.getAttribute('data-energy') === 'low' ? 'low' : 'normal';
		DB.ui.energy = energy;
		persist();
		renderEnergyChips();
		renderDoNow();
		return;
	}
	if (action === 'marketing-add') {
		addMarketingSuggestion(Number(actionNode.getAttribute('data-index')) || 0);
		return;
	}
	if (action === 'load-period') { loadHistoryPeriod(actionNode.getAttribute('data-period')); return; }
	if (action === 'nav-group') { navToAppGroup(actionNode.getAttribute('data-group-id') || ''); return; }
	if (action === 'settings-tab') { setSettingsTab(actionNode.getAttribute('data-settings-tab') || ''); return; }
	if (action === 'tree-group-add') {
		var groupAddAreaId = actionNode.getAttribute('data-area-id') || '';
		var groupAddCategory = actionNode.closest ? actionNode.closest('.tc-tree-cat') : null;
		var groupAddInput = (groupAddCategory && groupAddCategory.querySelector) ? groupAddCategory.querySelector('[data-tree-group-input]') : null;
		addTreeInputValue('group', groupAddAreaId, groupAddInput);
		return;
	}
	if (action === 'tree-project-add') {
		var projectAddAreaId = actionNode.getAttribute('data-area-id') || '';
		var projectAddCategory = actionNode.closest ? actionNode.closest('.tc-tree-cat') : null;
		var projectAddInput = (projectAddCategory && projectAddCategory.querySelector) ? projectAddCategory.querySelector('[data-tree-project-input]') : null;
		addTreeInputValue('project', projectAddAreaId, projectAddInput);
		return;
	}
	if (action === 'tree-group-app-add') {
		var groupAppId = actionNode.getAttribute('data-group-id') || '';
		var groupAppBox = actionNode.closest ? actionNode.closest('.tc-tree-add') : null;
		var groupAppInput = (groupAppBox && groupAppBox.querySelector) ? groupAppBox.querySelector('[data-tree-group-app-input]') : null;
		var createdGroupAppId = addAppToGroup(groupAppId, groupAppInput ? groupAppInput.value : '');
		if (createdGroupAppId && groupAppInput) groupAppInput.value = '';
		return;
	}
	if (action === 'tree-group-up') { moveAppGroup(actionNode.getAttribute('data-group-id') || '', -1); return; }
	if (action === 'tree-group-down') { moveAppGroup(actionNode.getAttribute('data-group-id') || '', 1); return; }
	if (action === 'tree-app-up') { moveProject(actionNode.getAttribute('data-project-id') || '', -1); return; }
	if (action === 'tree-app-down') { moveProject(actionNode.getAttribute('data-project-id') || '', 1); return; }
	if (action === 'tree-sort-area') { sortAreaByName(actionNode.getAttribute('data-area-id') || ''); return; }
	if (action === 'group-filter') { setAppGroupFilter(actionNode.getAttribute('data-group-id') || ''); return; }
	if (action === 'app-filter') { toggleAppFilter(actionNode.getAttribute('data-project-id') || ''); return; }
	if (action === 'group-remove') { removeAppGroup(actionNode.getAttribute('data-group-id') || ''); return; }
	if (action === 'done-area') { setDoneAreaFilter(actionNode.getAttribute('data-area-id') || ''); return; }
	if (action === 'area-remove') { removeArea(actionNode.getAttribute('data-area-id') || ''); return; }
	if (action === 'image-add') { startTaskImagePick(actionNode.getAttribute('data-task-id') || _openTaskId); return; }
	if (action === 'image-remove') { removeTaskImage(actionNode.getAttribute('data-task-id') || _openTaskId, actionNode.getAttribute('data-image-id') || ''); return; }
	if (action === 'image-open') { openTaskImage(actionNode.getAttribute('data-task-id') || _openTaskId, actionNode.getAttribute('data-image-id') || ''); return; }
	if (action === 'image-url-add') { addImageFromLink(actionNode.getAttribute('data-task-id') || _openTaskId); return; }
	if (action === 'image-open-url') {
		var imageUrl = actionNode.getAttribute('data-image-url') || '';
		if (imageUrl && typeof tool.openUrl === 'function') { try { tool.openUrl(imageUrl); } catch (error) { /* ignore */ } }
		return;
	}
	if (action === 'marketing-add-all') { addAllMarketingSuggestions(); return; }
	if (action === 'project-remove') { removeProject(actionNode.getAttribute('data-project-id')); return; }
	if (action === 'person-remove') { removePerson(actionNode.getAttribute('data-person-id')); return; }
	if (action === 'modal-close') { closeModal(); return; }
	if (action === 'import-confirm') { confirmImport(); return; }
	if (action === 'ssot-preview') { previewSsotPaste(); return; }
	if (action === 'ssot-add') { confirmSsotPaste(); return; }
	if (action === 'ssot-read-clipboard') { readSsotClipboard(); return; }
	if (action === 'settings-preview') { previewSettingsPaste(); return; }
	if (action === 'settings-paste') { confirmSettingsPaste(); return; }
	if (action === 'settings-read-clipboard') { readSettingsClipboard(); return; }
}

function handleInput(event) {
	var target = event.target;
	if (!target || !target.getAttribute) return;
	if (target.id === 'tc-search') {
		DB.ui.search = target.value || '';
		renderTaskList();
		return;
	}
	if (target.id === 'tc-settings-name') {
		if (isReadOnly) return;
		DB.profile.displayName = String(target.value || '').slice(0, 80);
		persist();
		return;
	}
	if (target.id === 'tc-ssot-text') { invalidateSsotPreview(); return; }
	if (target.id === 'tc-settings-paste-text') { invalidateSettingsPastePreview(); return; }
	if (isReadOnly) return;
	var taskField = target.getAttribute('data-task-field');
	if (taskField === 'title' || taskField === 'notes' || taskField === 'delegateMessage') {
		var task = taskById(_openTaskId);
		if (!task) return;
		if (taskField === 'title') task.title = String(target.value || '').slice(0, 300);
		else if (taskField === 'notes') task.notes = String(target.value || '').slice(0, 8000);
		else task.delegateMessage = String(target.value || '').slice(0, 2000);
		task.updatedAt = nowIso();
		persist();
		return;
	}
	if (target.getAttribute('data-step-field') === 'text') {
		var owner = taskById(_openTaskId);
		var step = findStep(owner, target.getAttribute('data-step-id'));
		if (!step) return;
		step.text = String(target.value || '').slice(0, 300);
		if (owner) owner.updatedAt = nowIso();
		persist();
	}
}

function handleChange(event) {
	var target = event.target;
	if (!target || !target.getAttribute) return;
	if (target.id === 'tc-project-filter') {
		DB.ui.projectFilter = target.value || '';
		if (isAreaId(DB.ui.view) && DB.ui.groupFilter && DB.ui.groupFilter !== '__none__' && DB.ui.projectFilter) {
			var chosenProject = projectById(DB.ui.projectFilter);
			if (!chosenProject || chosenProject.groupId !== DB.ui.groupFilter) DB.ui.groupFilter = '';
		}
		renderTasksView(DB.ui.view);
		return;
	}
	if (target.id === 'tc-sort') {
		DB.ui.sort = SORT_OPTIONS.indexOf(target.value) !== -1 ? target.value : 'smart';
		renderTaskList();
		return;
	}
	if (target.id === 'tc-show-done') {
		DB.ui.showDone = !!target.checked;
		renderTaskList();
		return;
	}
	if (target.id === 'tc-image-file') {
		if (!isReadOnly) handleImageFileSelection(target.files);
		return;
	}
	if (isReadOnly) return;
	var areaLabelId = target.getAttribute('data-area-label');
	if (areaLabelId) { renameArea(areaLabelId, target.value, target); return; }
	var projectLabelId = target.getAttribute('data-project-label');
	if (projectLabelId) { renameProject(projectLabelId, target.value, target); return; }
	var groupLabelId = target.getAttribute('data-group-label');
	if (groupLabelId) { renameAppGroup(groupLabelId, target.value, target); return; }
	var groupSelectProjectId = target.getAttribute('data-project-group');
	if (groupSelectProjectId) { assignProjectGroup(groupSelectProjectId, target.value); return; }
	if (target.getAttribute('data-action') === 'step-toggle') {
		toggleStep(target.getAttribute('data-task-id'), target.getAttribute('data-step-id'));
		return;
	}
	var field = target.getAttribute('data-task-field');
	if (!field) return;
	var task = taskById(_openTaskId);
	if (!task) return;

	if (field === 'area') {
		task.area = isAreaId(target.value) ? target.value : firstAreaId();
		if (task.area !== 'delegated' && task.status === 'waiting') task.status = 'open';
		task.updatedAt = nowIso();
		persist();
		renderDrawer();
		renderNav();
		return;
	}
	if (field === 'projectName') {
		task.projectId = findOrCreateProject(target.value, task.area);
		task.updatedAt = nowIso();
		persist();
		return;
	}
	if (field === 'personName') {
		task.personId = findOrCreatePerson(target.value);
		task.updatedAt = nowIso();
		persist();
		return;
	}
	if (field === 'dueDate') {
		task.dueDate = validIsoDate(target.value) ? target.value : '';
		task.updatedAt = nowIso();
		persist();
		return;
	}
	if (field === 'followUpDate') {
		task.followUpDate = validIsoDate(target.value) ? target.value : '';
		task.updatedAt = nowIso();
		persist();
		return;
	}
	if (field === 'estimateMinutes') {
		task.estimateMinutes = clampMinutes(Number(target.value));
		task.updatedAt = nowIso();
		persist();
		return;
	}
	if (field === 'priority') {
		task.priority = (target.value === 'high' || target.value === 'low') ? target.value : 'normal';
		task.updatedAt = nowIso();
		persist();
		return;
	}
	if (field === 'lowEnergy') {
		task.lowEnergy = !!target.checked;
		task.updatedAt = nowIso();
		persist();
		return;
	}
	if (field === 'title') {
		if (!String(task.title || '').trim()) {
			task.title = 'Untitled task';
			target.value = task.title;
			task.updatedAt = nowIso();
			persist();
		}
	}
}

function handleKeydown(event) {
	var target = event.target;
	if (event.key === 'Enter' && target && target.id === 'tc-step-new') {
		event.preventDefault();
		addStepFromInput();
		return;
	}
	if (event.key === 'Enter' && target && target.id === 'tc-image-url') {
		event.preventDefault();
		addImageFromLink(_openTaskId);
		return;
	}
	if (event.key === 'Enter' && target && target.getAttribute) {
		var treeGroupAreaId = target.getAttribute('data-tree-group-input');
		if (treeGroupAreaId) {
			event.preventDefault();
			addTreeInputValue('group', treeGroupAreaId, target);
			return;
		}
		var treeProjectAreaId = target.getAttribute('data-tree-project-input');
		if (treeProjectAreaId) {
			event.preventDefault();
			addTreeInputValue('project', treeProjectAreaId, target);
			return;
		}
		var treeGroupAppGroupId = target.getAttribute('data-tree-group-app-input');
		if (treeGroupAppGroupId) {
			event.preventDefault();
			if (addAppToGroup(treeGroupAppGroupId, target.value)) target.value = '';
			return;
		}
	}
	if (event.key === 'Enter' && target && target.getAttribute && (target.getAttribute('data-area-label') || target.getAttribute('data-project-label') || target.getAttribute('data-group-label'))) {
		event.preventDefault();
		if (typeof target.blur === 'function') target.blur();
		return;
	}
	if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && target && target.id === 'tc-capture-desc') {
		event.preventDefault();
		addFromCapture();
		return;
	}
	if (event.key === 'Escape') {
		var overlay = el('tc-modal-overlay');
		if (overlay && overlay.classList.contains('is-open')) { closeModal(); return; }
		if (_addPanelOpen) { closeAddPanel(); return; }
		if (_openTaskId) closeDrawer();
	}
}

function bindStaticControls() {
	var appRoot = document.getElementById('app');
	if (appRoot && appRoot.addEventListener) {
		appRoot.addEventListener('click', handleClick);
		appRoot.addEventListener('input', handleInput);
		appRoot.addEventListener('change', handleChange);
		appRoot.addEventListener('keydown', handleKeydown);
	}
	var captureButton = el('tc-capture-add');
	if (captureButton) captureButton.addEventListener('click', addFromCapture);
	var captureInput = el('tc-capture-input');
	if (captureInput) {
		captureInput.addEventListener('keydown', handleCaptureInputKeydown);
		captureInput.addEventListener('input', refreshAppSuggestions);
		captureInput.addEventListener('focus', refreshAppSuggestions);
		captureInput.addEventListener('click', refreshAppSuggestions);
		captureInput.addEventListener('blur', function () {
			setTimeout(function () {
				if (document.activeElement !== captureInput) closeAppSuggestions();
			}, 120);
		});
	}
	var appSuggestionHost = el('tc-capture-app-suggestions');
	if (appSuggestionHost) appSuggestionHost.addEventListener('mousedown', function (event) { event.preventDefault(); });
	var areaAdd = el('tc-area-add');
	if (areaAdd) areaAdd.addEventListener('click', addAreaFromInput);
	var areaNew = el('tc-area-new');
	if (areaNew) areaNew.addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); addAreaFromInput(); } });
	var guideButton = el('tc-guide-run');
	if (guideButton) guideButton.addEventListener('click', runGuidePlan);
	var welcomeAdd = el('tc-welcome-add');
	if (welcomeAdd) welcomeAdd.addEventListener('click', openAddPanel);
	var welcomeExample = el('tc-welcome-example');
	if (welcomeExample) welcomeExample.addEventListener('click', loadExampleData);
	var marketingButton = el('tc-marketing-ai-btn');
	if (marketingButton) marketingButton.addEventListener('click', runMarketingPlan);
	var doneClear = el('tc-done-clear');
	if (doneClear) doneClear.addEventListener('click', function (event) { twoStepConfirm(event.currentTarget, 'Click again to clear', clearDoneTasks); });
	var personAdd = el('tc-person-add');
	if (personAdd) personAdd.addEventListener('click', addPersonFromInput);
	var personNew = el('tc-person-new');
	if (personNew) personNew.addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); addPersonFromInput(); } });
	var exportButton = el('tc-export-btn');
	if (exportButton) exportButton.addEventListener('click', exportData);
	var importButton = el('tc-import-btn');
	if (importButton) importButton.addEventListener('click', openImportModal);
	var ssotPasteButton = el('tc-ssot-paste-btn');
	if (ssotPasteButton) ssotPasteButton.addEventListener('click', openSsotPasteModal);
	var copySettingsButton = el('tc-copy-settings-btn');
	if (copySettingsButton) copySettingsButton.addEventListener('click', copySettingsToClipboard);
	var pasteSettingsButton = el('tc-paste-settings-btn');
	if (pasteSettingsButton) pasteSettingsButton.addEventListener('click', openPasteSettingsModal);
	var wipeButton = el('tc-wipe-btn');
	var storeRetry = el('tc-store-retry');
	if (storeRetry) storeRetry.addEventListener('click', function () {
		if (_store.mode === 'objects' && _store.ready) runTaskStoreSync();
		else initTaskStore();
	});
	if (wipeButton) wipeButton.addEventListener('click', function (event) { twoStepConfirm(event.currentTarget, 'Click again to delete all', wipeAllTasks); });
	var modalOverlay = el('tc-modal-overlay');
	if (modalOverlay) modalOverlay.addEventListener('click', function (event) { if (event.target === modalOverlay) closeModal(); });

	try {
		window.addEventListener('pagehide', flushPendingSave);
		document.addEventListener('visibilitychange', function () {
			if (document.visibilityState === 'hidden') flushPendingSave();
		});
	} catch (error) { /* listeners unavailable */ }
}

/* ── Declarations and boot ─────────────────────────────────────────────── */

tool.declareOutput({
	type: 'object',
	description: 'TaskCompass personal task command center: tasks across configurable categories (defaults: quick wins, requests, apps, delegated, marketing), projects, people, UI state, the storage pointer to the shared tasks-uniconbaseapps bucket store and the last AI plan',
	properties: {
		schemaVersion: { type: 'number' },
		profile: { type: 'object' },
		areas: { type: 'array' },
		tasks: { type: 'array' },
		projects: { type: 'array' },
		people: { type: 'array' },
		ui: { type: 'object' },
		guide: { type: 'object' },
		storage: { type: 'object' },
		updatedAt: { type: 'string' }
	}
});

tool.declareParams([
	{ name: 'allowAi', label: 'Enable AI Prompt Relay', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Required for the AI guide, step breakdown, handoff planner and marketing ideas. Without it the rest of the tool still works.' },
	{ name: 'allowObjectCRUD', label: 'Enable CMS Object CRUD', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Stores tasks in the shared platform type tasks-uniconbaseapps as monthly bucket documents (one document holds many tasks; large months split into numbered parts) so the record stays small and reads stay low. The field must also allow allowedObjectTypes: [{"mainObjectType":"tasks-uniconbaseapps","role":"editor","scope":"shared","targetCollection":"private"}]. When off, tasks stay in this record (old mode).' },
	{ name: 'tasksObjectType', label: 'Shared task object type', type: 'text', default: 'tasks-uniconbaseapps', severity: 'goodToHave', hint: 'Platform helper type id of the shared task store, declared in the platform helper application (ids always end -uniconbaseapps). Leave the default unless the platform declares a different id.' },
	{ name: 'allowUpload', label: 'Enable single image upload', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Lets "Add images" use the host file picker one image at a time (tool.requestUpload) when multi-image upload is not available. Also flip the field upload switch. Without any upload permission images can still be added by link.' },
	{ name: 'allowBinaryUpload', label: 'Enable multi-image upload', type: 'toggle', default: 'yes', severity: 'goodToHave', hint: 'Lets "Add images" pick several images at once and send each to CMS storage with tool.requestUploadBinary (images are resized to 1600 px JPEG first). Needs the allowBinaryUpload field setting; without it images can still be added one at a time or by link.' }
]);

tool.onReady(function (value) {
	DB = normalizeDB(value);
	if (!isAreaId(_captureArea)) _captureArea = firstAreaId();
	_lastStagedJson = JSON.stringify(value || null);

	var missing = [];
	if (tool.param('allowAi', '') !== 'yes') {
		missing.push({
			name: 'allowAi', label: 'Enable AI Prompt Relay', type: 'toggle', default: 'yes', severity: 'mandatory',
			hint: 'Set to "yes" to enable the AI guide, step breakdown, handoff planner and marketing ideas.',
			reason: 'The AI guidance features call tool.requestAI.'
		});
	}
	if (missing.length) {
		tool.reportMissingParams(missing, 'TaskCompass works without AI, but "Guide me" and the AI step breakdown need the AI relay.');
	}

	var badge = el('tc-build-badge');
	if (badge) badge.textContent = 'tool build ' + TOOL_BUILD;

	bindStaticControls();
	applyReadOnlyState(tool.isReadOnly());
	startUserPolling();
	renderAll();
	setSaveState('saved');
	try { tool.reportValid(true); } catch (error) { /* reportValid unavailable */ }
	initTaskStore();
});

if (typeof tool.onValueChange === 'function') {
	tool.onValueChange(function (nextValue) {
		var snap = JSON.stringify(nextValue || null);
		if (snap === _lastStagedJson) return;
		var runtimeTasks = _store.mode === 'objects' ? DB.tasks : null;
		var nextDB = normalizeDB(nextValue);
		if (runtimeTasks) nextDB.tasks = runtimeTasks;
		DB = nextDB;
		if (!isAreaId(_captureArea)) _captureArea = firstAreaId();
		_lastStagedJson = snap;
		renderAll();
	});
}
if (typeof tool.onReadonlyChange === 'function') {
	tool.onReadonlyChange(function (readOnlyValue) {
		applyReadOnlyState(readOnlyValue);
		renderAll();
	});
}
if (typeof tool.onUserChange === 'function') {
	tool.onUserChange(function (nextUser) {
		_user = nextUser || getUserSafe();
		renderHeader();
	});
}
