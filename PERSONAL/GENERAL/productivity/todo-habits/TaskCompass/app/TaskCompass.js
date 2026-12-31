/* js build 2026-12-31-1 */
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

var TOOL_BUILD = '2026-12-31-1';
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
	  hint: 'Work other people asked you for. Add who requested it so the requester shows on every list row.',
	  personLabel: 'Requested by', projectLabel: 'Project (optional)',
	  placeholder: 'Request - e.g. Fix the dropdown for Sarah @Sarah' },
	{ id: 'apps', label: 'Apps', icon: 'code',
	  hint: 'Software projects you are building. Use #project to group tasks.',
	  personLabel: 'Person (optional)', projectLabel: 'Project (optional)',
	  placeholder: 'Project task - e.g. Add CSV export #InvoiceApp' },
	{ id: 'delegated', label: 'Delegated', icon: 'users',
	  hint: 'Tasks you gave to other people. Track the handoff and the follow-up.',
	  personLabel: 'Assigned to', projectLabel: 'Project (optional)',
	  placeholder: 'Delegated task - e.g. Prepare launch posts @Mina' },
	{ id: 'marketing', label: 'Marketing', icon: 'megaphone',
	  hint: 'Websites, content and promoting what you build.',
	  personLabel: 'Person (optional)', projectLabel: 'Project (optional)',
	  placeholder: 'Marketing task - e.g. Write the landing page headline' }
];
var AREA_LIMIT = 20;

/* Year and month plan limits (stored in the record light state, not in task buckets). */
var PLAN_TARGETS_PER_YEAR_LIMIT = 12;
var PLAN_TARGETS_TOTAL_LIMIT = 60;
var PLAN_MILESTONES_PER_TARGET_LIMIT = 12;
var PLAN_TARGET_TITLE_MAX = 120;
var PLAN_TARGET_WHY_MAX = 240;
var PLAN_MILESTONE_TITLE_MAX = 100;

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
	{ value: 'low', label: 'Boring / low energy - small subtasks' }
];
var AI_WAIT_OPTIONS = [5, 10];
var AI_PARALLEL_TOOL_OPTIONS = [2, 3, 4];
var AI_WAIT_DEFAULT_MINUTES = 10;
var AI_PARALLEL_TOOLS_DEFAULT = 4;
var MINUTES_PER_WORKDAY = 480;
var ESTIMATE_MAX_MINUTES = 4800;
var ESTIMATE_OPTIONS = [0, 5, 10, 15, 30, 60, 120, 240, 480, 960, 1440, 1920, 2400, 4800];
var PRIORITY_OPTIONS = [
	{ value: 'low', label: 'Low' },
	{ value: 'normal', label: 'Normal' },
	{ value: 'high', label: 'High' }
];
var SORT_OPTIONS = ['smart', 'due', 'new', 'alpha'];

/* AI chat task capture (chat turns live in record light state). */
var AI_CHAT_HISTORY_LIMIT = 24;
var AI_CHAT_CONTEXT_TURNS = 10;
var AI_CHAT_MESSAGE_MAX = 1200;
var AI_CHAT_TASK_LIMIT = 6;
var AI_CHAT_OPEN_TASK_CONTEXT_LIMIT = 45;
var AI_CHAT_PROJECT_CONTEXT_LIMIT = 120;

/* Shared task store (platform helper type, monthly bucket documents) */
var DEFAULT_TASKS_OBJECT_TYPE = 'tasks-uniconbaseapps';
var BUCKET_SCHEMA_VERSION = 3;
var BUCKET_SAFE_BYTES = 480 * 1024;
var BUCKET_SAFE_TASKS = 400;
var TASK_SYNC_DEBOUNCE_MS = 900;

/* Task images (URLs only in task items - never binary data, to protect the bucket document cap) */
var TASK_IMAGE_LIMIT = 8;
var IMAGE_MAX_DIMENSION = 1600;
var IMAGE_JPEG_QUALITY = 0.82;
var IMAGE_MAX_FILE_BYTES = 25 * 1024 * 1024;

/* Ideas and Notes live in the record light state as simple text entries */
var IDEA_ENTRY_LIMIT = 200;
var IDEA_TEXT_MAX = 8000;
var NOTE_ENTRY_LIMIT = 200;
var NOTE_TEXT_MAX = 8000;
var IDEA_NOTE_SECTIONS = {
	ideas: { key: 'ideas', idPrefix: 'ide', inputId: 'tc-idea-input', listId: 'tc-ideas-list', limit: IDEA_ENTRY_LIMIT, textMax: IDEA_TEXT_MAX, noun: 'idea' },
	notes: { key: 'notes', idPrefix: 'not', inputId: 'tc-note-input', listId: 'tc-notes-list', limit: NOTE_ENTRY_LIMIT, textMax: NOTE_TEXT_MAX, noun: 'note' }
};
/* Habits live in the record light state (definitions + compact daily log).
   A habit is a daily push layer, not a task row - check-ins never touch task buckets. */
var HABIT_LIMIT = 12;
var HABIT_TITLE_MAX = 100;
var HABIT_WHY_MAX = 300;
var HABIT_MINIMUM_MAX = 240;
var HABIT_CUE_MAX = 120;
var HABIT_NOTE_MAX = 140;
var HABIT_LOG_DAY_LIMIT = 400;
var HABIT_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
var HABIT_DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
var HABIT_STATUS_VALUES = ['done', 'minimum', 'skipped', 'rest'];
var HABIT_STATUS_LABELS = { done: 'Done', minimum: 'Minimum only', skipped: 'Skipped', rest: 'Rest day' };
var HABIT_DAY_CLASSES = { done: 'tc-habit-day-done', minimum: 'tc-habit-day-minimum', skipped: 'tc-habit-day-skipped', rest: 'tc-habit-day-rest', none: 'tc-habit-day-none', off: 'tc-habit-day-off' };
var HABIT_STARTERS = {
	'marketing-minimum': {
		id: 'marketing-minimum',
		title: 'Daily marketing minimum - 10 minutes',
		why: 'Keep marketing moving even when software work is busy.',
		minimumAction: 'One marketing atom: one post idea or sentence, one outreach message, one comment, or one screenshot.',
		cue: 'Before opening code or right after coffee',
		scheduleDays: [0, 1, 2, 3, 4, 5, 6],
		areaId: 'marketing'
	},
	'marketing-outreach': {
		id: 'marketing-outreach',
		title: 'Publish or outreach - 20 minutes, 3 days a week',
		why: 'A steady weekly rhythm turns small marketing actions into reach.',
		minimumAction: 'Publish one small piece or send one outreach message.',
		cue: 'After lunch',
		scheduleDays: [1, 3, 5],
		areaId: 'marketing'
	}
};
var PROJECT_SSOT_PATH_MAX_LENGTH = 300;
var PROJECT_SSOT_VERSION_MAX_LENGTH = 30;
var PROJECT_SSOT_BUILD_MAX_LENGTH = 40;
var PROJECT_SSOT_DATE_MAX_LENGTH = 40;
var PROJECT_SSOT_PURPOSE_MAX_LENGTH = 500;
var PROJECT_SSOT_CAPABILITIES_LIMIT = 60;
var PROJECT_SSOT_CAPABILITY_ID_MAX_LENGTH = 30;
var PROJECT_SSOT_CAPABILITY_TITLE_MAX_LENGTH = 140;
var PROJECT_SSOT_CAPABILITY_SUMMARY_MAX_LENGTH = 360;
var PROJECT_NEXT_STEPS_LIMIT = 5;

var MAIN_TABS = [
	{ id: 'tasks', label: 'Tasks' },
	{ id: 'habits', label: 'Habits' },
	{ id: 'plan', label: 'Plan' },
	{ id: 'ideas', label: 'Ideas' },
	{ id: 'notes', label: 'Notes' },
	{ id: 'settings', label: 'Settings' }
];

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
	play: '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 6 3.5-6 3.5v-7Z"/>',
	chevron: '<path d="m6 9 6 6 6-6"/>',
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
var _addPanelMode = 'manual';
var _aiChatDraft = null;
var _aiChatError = '';
var _aiChatSending = false;
var _aiChatPendingUserMessageId = '';
var _aiBusy = false;
var _captureArea = 'quick';
var _captureGroupId = '';
var _captureStatusTimer = null;
var _marketingSuggestions = [];
var _marketingNote = '';
var _marketingTip = '';
var _imageUploadBusy = false;
var _ssotPending = null;
var _ssotPreferredProjectId = '';
var _projectNextSteps = null;
var _taskAutomation = null;
var _voiceRecognition = null;
var _voicePendingStart = null;
var _voiceState = { active: false, targetId: '', statusId: '', button: null, recognition: null, prefix: '', suffix: '', finalText: '', interimText: '', errorMessage: '' };
var _settingsPending = null;
var _appSuggestionOpen = false;
var _appSuggestionItems = [];
var _appSuggestionIndex = -1;
var _appSuggestionContext = null;
var _editingTextEntryKind = '';
var _editingTextEntryId = '';
var _planYearDraft = null;
var _planMonthDraft = null;
var _planMilestoneDraft = null;
var _planNewTarget = null;
var _planFocusNote = '';
var _planStarterPicks = {};
var _planStarterSelection = {};
var _planYearFailure = null;
var _planMonthFailure = null;
var _planMilestoneFailure = null;
var _planAiBusyAction = '';
var _habitFormOpen = false;
var _habitEditingId = '';
var _habitDraft = null;
var _openHabitMonitor = {};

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
function clampEstimateMinutes(value) {
	var minutes = Number(value);
	if (!isFinite(minutes) || minutes <= 0) return 0;
	return Math.min(ESTIMATE_MAX_MINUTES, Math.round(minutes));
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
function formatHourMinuteText(value) {
	if (value < 60) return value + ' min';
	var hours = Math.floor(value / 60);
	var remainder = value % 60;
	return remainder === 0 ? hours + ' h' : hours + ' h ' + remainder + ' min';
}
function formatEstimateOptionLabel(minutes) {
	var value = Number(minutes) || 0;
	if (value <= 0) return 'Not set';
	if (value >= MINUTES_PER_WORKDAY && value % MINUTES_PER_WORKDAY === 0) {
		var days = value / MINUTES_PER_WORKDAY;
		return days + (days === 1 ? ' day' : ' days') + ' (' + (days * 8) + ' h)';
	}
	return formatMinutes(value);
}
function formatMinutes(minutes) {
	var value = Number(minutes) || 0;
	if (value <= 0) return '';
	if (value < 60) return value + ' min';
	if (value >= MINUTES_PER_WORKDAY) {
		var days = Math.floor(value / MINUTES_PER_WORKDAY);
		var dayRemainder = value % MINUTES_PER_WORKDAY;
		var dayText = days + (days === 1 ? ' day' : ' days');
		return dayRemainder === 0 ? dayText : dayText + ' ' + formatHourMinuteText(dayRemainder);
	}
	return formatHourMinuteText(value);
}

/* ── Database shape ────────────────────────────────────────────────────── */

function emptyDB() {
	return {
		schemaVersion: SCHEMA_VERSION,
		profile: { displayName: '' },
		areas: defaultAreas(),
		tasks: [],
		ideas: [],
		notes: [],
		appGroups: [],
		projects: [],
		people: [],
		ui: { view: 'focus', lastTaskView: 'focus', timeBudget: 0, energy: 'normal', aiDevMode: true, aiWaitMinutes: AI_WAIT_DEFAULT_MINUTES, aiParallelTools: AI_PARALLEL_TOOLS_DEFAULT, collapsedAreas: [], search: '', projectFilter: '', groupFilter: '', doneArea: '', sort: 'smart', showDone: false, planTab: 'year', planYear: new Date().getFullYear(), planMonth: periodKeyFor(new Date()), planInviteDismissed: false, habitFirstMode: false, habitBannerDismissedDate: '', settingsTab: 'general' },
		plan: { targets: [] },
		habits: [],
		habitLog: {},
		aiChat: [],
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
			minutes: clampEstimateMinutes(entry.minutes)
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
function emptyProjectSsot() {
	return { path: '', version: '', build: '', lastUpdated: '', syncedAt: '', purpose: '', capabilities: [] };
}
function normalizeProjectSsotPath(rawPath) {
	var pathText = cleanText(rawPath, PROJECT_SSOT_PATH_MAX_LENGTH).replace(/\\/g, '/').replace(/\/+/g, '/').replace(/^\/+|\/+$/g, '');
	if (!pathText) return '';
	var segments = pathText.split('/');
	var cleanedSegments = [];
	for (var i = 0; i < segments.length; i++) {
		var segment = segments[i].trim();
		if (!segment || segment === '.' || segment === '..') return '';
		if (/[<>:"|?*\u0000-\u001f]/.test(segment)) return '';
		cleanedSegments.push(segment);
	}
	return cleanText(cleanedSegments.join('/'), PROJECT_SSOT_PATH_MAX_LENGTH);
}
function normalizeProjectSsotCapabilities(rawCapabilities) {
	var list = [];
	if (!Array.isArray(rawCapabilities)) return list;
	rawCapabilities.forEach(function (rawCapability, index) {
		if (!rawCapability || typeof rawCapability !== 'object') return;
		var capabilityId = cleanText(rawCapability.id, PROJECT_SSOT_CAPABILITY_ID_MAX_LENGTH) || ('C-' + (index + 1));
		var capabilityTitle = cleanText(rawCapability.title, PROJECT_SSOT_CAPABILITY_TITLE_MAX_LENGTH);
		var capabilitySummary = cleanText(rawCapability.summary, PROJECT_SSOT_CAPABILITY_SUMMARY_MAX_LENGTH);
		if (!capabilityTitle) capabilityTitle = cleanText(capabilitySummary, PROJECT_SSOT_CAPABILITY_TITLE_MAX_LENGTH);
		if (!capabilitySummary) capabilitySummary = capabilityTitle;
		if (!capabilityTitle && !capabilitySummary) return;
		list.push({ id: capabilityId, title: capabilityTitle, summary: capabilitySummary });
	});
	if (list.length > PROJECT_SSOT_CAPABILITIES_LIMIT) list = list.slice(list.length - PROJECT_SSOT_CAPABILITIES_LIMIT);
	return list;
}
function normalizeProjectSsot(rawSsot) {
	var ssot = emptyProjectSsot();
	if (!rawSsot || typeof rawSsot !== 'object' || Array.isArray(rawSsot)) return ssot;
	ssot.path = normalizeProjectSsotPath(rawSsot.path);
	ssot.version = cleanText(rawSsot.version, PROJECT_SSOT_VERSION_MAX_LENGTH);
	ssot.build = cleanText(rawSsot.build, PROJECT_SSOT_BUILD_MAX_LENGTH);
	ssot.lastUpdated = cleanText(rawSsot.lastUpdated, PROJECT_SSOT_DATE_MAX_LENGTH);
	ssot.syncedAt = cleanText(rawSsot.syncedAt, 40);
	ssot.purpose = cleanText(rawSsot.purpose, PROJECT_SSOT_PURPOSE_MAX_LENGTH);
	ssot.capabilities = normalizeProjectSsotCapabilities(rawSsot.capabilities);
	return ssot;
}
function projectSsotOf(project) {
	if (project && project.ssot && typeof project.ssot === 'object' && !Array.isArray(project.ssot)) return project.ssot;
	return emptyProjectSsot();
}
function projectSsotHasSnapshot(project) {
	var ssot = projectSsotOf(project);
	return !!(ssot.path || ssot.version || ssot.build || ssot.lastUpdated || ssot.syncedAt || ssot.purpose || (ssot.capabilities && ssot.capabilities.length));
}
function projectSsotStatusText(project) {
	var ssot = projectSsotOf(project);
	if (!projectSsotHasSnapshot(project)) return 'No SSOT synced yet';
	var parts = [];
	if (ssot.version) parts.push('v' + ssot.version);
	if (ssot.build) parts.push('build ' + ssot.build);
	if (ssot.lastUpdated) parts.push('updated ' + ssot.lastUpdated);
	if (ssot.capabilities && ssot.capabilities.length) parts.push(ssot.capabilities.length + ' capabilit' + (ssot.capabilities.length === 1 ? 'y' : 'ies'));
	var status = parts.length ? parts.join(' · ') : 'SSOT linked';
	if (ssot.syncedAt) {
		var syncedLabel = formatDateTime(ssot.syncedAt);
		if (syncedLabel) status += ' · synced ' + syncedLabel;
	}
	return status;
}
function projectNameMatchesSsotTool(project, toolPath, toolName) {
	if (!project) return false;
	var projectName = normText(project.name);
	var cleanedToolName = normText(toolName);
	if (projectName && cleanedToolName && projectName === cleanedToolName) return true;
	var slug = normText(ssotToolSlug(toolPath, toolName));
	var pathSegments = normalizeProjectSsotPath(toolPath).split('/').filter(function (segment) { return !!segment; });
	var folderName = normText(pathSegments.length ? pathSegments[pathSegments.length - 1] : '');
	return !!(projectName && ((slug && projectName === slug) || (folderName && projectName === folderName)));
}
function findProjectForSsotEnvelope(envelope, preferredProjectId) {
	var projects = Array.isArray(DB.projects) ? DB.projects : [];
	var envelopePath = normalizeProjectSsotPath(envelope.toolPath);
	var envelopePathLower = envelopePath.toLowerCase();
	if (envelopePathLower) {
		for (var pathIndex = 0; pathIndex < projects.length; pathIndex++) {
			var pathProject = projects[pathIndex];
			if (normalizeProjectSsotPath(projectSsotOf(pathProject).path).toLowerCase() === envelopePathLower) return pathProject;
		}
	}
	if (preferredProjectId) {
		var preferredProject = projectById(preferredProjectId);
		if (preferredProject) {
			var preferredPath = normalizeProjectSsotPath(projectSsotOf(preferredProject).path);
			if (envelopePathLower && preferredPath.toLowerCase() === envelopePathLower) return preferredProject;
			if (!preferredPath && projectNameMatchesSsotTool(preferredProject, envelope.toolPath, envelope.toolName)) return preferredProject;
		}
	}
	var firstMatch = null;
	for (var nameIndex = 0; nameIndex < projects.length; nameIndex++) {
		var candidateProject = projects[nameIndex];
		if (!projectNameMatchesSsotTool(candidateProject, envelope.toolPath, envelope.toolName)) continue;
		if (projectAreaIdOf(candidateProject) === 'apps') return candidateProject;
		if (!firstMatch) firstMatch = candidateProject;
	}
	return firstMatch;
}
function setProjectSsotPath(projectId, rawPath) {
	if (isReadOnly) return;
	var project = projectById(projectId);
	if (!project) return;
	var previousSsot = normalizeProjectSsot(project.ssot);
	var nextPath = normalizeProjectSsotPath(rawPath);
	if (nextPath === previousSsot.path) {
		project.ssot = previousSsot;
		renderAll();
		return;
	}
	var nextSsot = emptyProjectSsot();
	nextSsot.path = nextPath;
	/* A different path belongs to a different tool SSOT, so the old snapshot is cleared until it is synced again. */
	project.ssot = nextSsot;
	persist();
	renderAll();
}
function normalizeSsotProjectContext(rawContext) {
	if (!rawContext || typeof rawContext !== 'object' || Array.isArray(rawContext)) return null;
	return {
		version: cleanText(rawContext.version, PROJECT_SSOT_VERSION_MAX_LENGTH),
		build: cleanText(rawContext.build, PROJECT_SSOT_BUILD_MAX_LENGTH),
		lastUpdated: cleanText(rawContext.lastUpdated, PROJECT_SSOT_DATE_MAX_LENGTH),
		purpose: cleanText(rawContext.purpose, PROJECT_SSOT_PURPOSE_MAX_LENGTH),
		capabilities: normalizeProjectSsotCapabilities(rawContext.capabilities)
	};
}
function applyProjectSsotFromEnvelope(project, envelope) {
	if (!project || !envelope || !envelope.projectContext) return;
	var context = normalizeSsotProjectContext(envelope.projectContext) || { version: '', build: '', lastUpdated: '', purpose: '', capabilities: [] };
	var ssot = normalizeProjectSsot(project.ssot);
	var envelopePath = normalizeProjectSsotPath(envelope.toolPath);
	if (envelopePath) ssot.path = envelopePath;
	ssot.version = context.version;
	ssot.build = context.build;
	ssot.lastUpdated = context.lastUpdated;
	ssot.purpose = context.purpose;
	ssot.capabilities = context.capabilities;
	ssot.syncedAt = nowIso();
	project.ssot = normalizeProjectSsot(ssot);
}

/* Projects and project groups belong to one category, and names are unique inside a
   category: Marketing can keep its own "Website" project while Apps keeps its own. */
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
	var record = { id: newId('prj'), name: name, groupId: '', areaId: area, ssot: emptyProjectSsot() };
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
	var groupId = '';
	if (!projectId && typeof entry.groupId === 'string' && entry.groupId && Array.isArray(database.appGroups)) {
		for (var groupIndex = 0; groupIndex < database.appGroups.length; groupIndex++) {
			var candidateGroup = database.appGroups[groupIndex];
			var candidateGroupAreaId = candidateGroup.areaId || projectAreaFallbackIdFor(database);
			if (candidateGroup.id === entry.groupId && candidateGroupAreaId === area) { groupId = candidateGroup.id; break; }
		}
	}
	var personId = '';
	if (typeof entry.personId === 'string' && personIdExists(database, entry.personId)) personId = entry.personId;
	else if (typeof entry.personName === 'string' && entry.personName.trim()) personId = ensurePerson(database, entry.personName);
	return {
		id: cleanText(entry.id, 60) || newId('tsk'),
		title: title,
		notes: cleanText(entry.notes, 8000),
		area: area,
		projectId: projectId,
		groupId: groupId,
		personId: personId,
		status: status,
		priority: (entry.priority === 'high' || entry.priority === 'low') ? entry.priority : 'normal',
		dueDate: validIsoDate(entry.dueDate) ? entry.dueDate : '',
		followUpDate: validIsoDate(entry.followUpDate) ? entry.followUpDate : '',
		estimateMinutes: clampEstimateMinutes(entry.estimateMinutes),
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
		schemaVersion: 3
	};
}

function normalizeGuide(raw) {
	if (!raw || typeof raw !== 'object' || !raw.generatedAt) return null;
	var guide = {
		generatedAt: cleanText(raw.generatedAt, 40),
		intro: cleanText(raw.intro, 300),
		picks: [],
		batches: [],
		waitFillers: [],
		parallelMoves: [],
		later: [],
		tip: cleanText(raw.tip, 300),
		timeBudget: clampMinutes(raw.timeBudget),
		energy: raw.energy === 'low' ? 'low' : 'normal',
		aiDevMode: raw.aiDevMode !== false,
		aiWaitMinutes: AI_WAIT_OPTIONS.indexOf(Number(raw.aiWaitMinutes)) !== -1 ? Number(raw.aiWaitMinutes) : AI_WAIT_DEFAULT_MINUTES,
		aiParallelTools: AI_PARALLEL_TOOL_OPTIONS.indexOf(Number(raw.aiParallelTools)) !== -1 ? Number(raw.aiParallelTools) : AI_PARALLEL_TOOLS_DEFAULT,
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
	(Array.isArray(raw.batches) ? raw.batches : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || guide.batches.length >= 4) return;
		var batchIds = [];
		(Array.isArray(entry.taskIds) ? entry.taskIds : []).forEach(function (rawTaskId) {
			var batchTaskId = cleanText(rawTaskId, 60);
			if (batchTaskId && batchIds.indexOf(batchTaskId) === -1 && batchIds.length < 5) batchIds.push(batchTaskId);
		});
		if (batchIds.length < 2) return;
		guide.batches.push({
			label: cleanText(entry.label, 80),
			why: cleanText(entry.why, 160),
			taskIds: batchIds
		});
	});
	(Array.isArray(raw.waitFillers) ? raw.waitFillers : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || guide.waitFillers.length >= 4) return;
		var fillerTaskId = cleanText(entry.taskId, 60);
		if (!fillerTaskId || guide.waitFillers.some(function (filler) { return filler.taskId === fillerTaskId; })) return;
		guide.waitFillers.push({
			taskId: fillerTaskId,
			reason: cleanText(entry.reason, 140),
			minutes: clampMinutes(entry.minutes)
		});
	});
	(Array.isArray(raw.parallelMoves) ? raw.parallelMoves : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || guide.parallelMoves.length >= 4) return;
		var moveTaskId = cleanText(entry.taskId, 60);
		if (!moveTaskId || guide.parallelMoves.some(function (move) { return move.taskId === moveTaskId; })) return;
		guide.parallelMoves.push({
			taskId: moveTaskId,
			project: cleanText(entry.project, 80),
			move: cleanText(entry.move, 160),
			minutes: clampMinutes(entry.minutes),
			why: cleanText(entry.why, 140)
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

function validPlanMonthKey(monthKey) {
	return /^\d{4}-(0[1-9]|1[0-2])$/.test(String(monthKey || ''));
}
function currentPlanYearNumber() { return new Date().getFullYear(); }
function currentPlanMonthKey() { return periodKeyFor(new Date()); }

/* Year plan targets are light state: each target has a title, optional why,
   optional category/app link, the target year, a status and up to 12
   milestones with a YYYY-MM month. Older records without a plan normalize to
   an empty plan; bad links fall back or are cleared instead of breaking. */
function normalizePlan(rawPlan, database) {
	var plan = { targets: [] };
	if (!rawPlan || typeof rawPlan !== 'object' || !Array.isArray(rawPlan.targets)) return plan;
	var fallbackAreaId = projectAreaFallbackIdFor(database);
	var seenTargetIds = {};
	var seenMilestoneIds = {};
	var perYearCounts = {};
	rawPlan.targets.forEach(function (entry) {
		if (!entry || typeof entry !== 'object') return;
		if (plan.targets.length >= PLAN_TARGETS_TOTAL_LIMIT) return;
		var title = cleanText(entry.title, PLAN_TARGET_TITLE_MAX).replace(/\s+/g, ' ');
		if (!title) return;
		var yearNumber = Number(entry.targetYear);
		if (!isFinite(yearNumber) || yearNumber < 2000 || yearNumber > 2100) yearNumber = currentPlanYearNumber();
		yearNumber = Math.round(yearNumber);
		perYearCounts[yearNumber] = perYearCounts[yearNumber] || 0;
		if (perYearCounts[yearNumber] >= PLAN_TARGETS_PER_YEAR_LIMIT) return;
		perYearCounts[yearNumber]++;
		var targetScope = planResolveScope(entry, database, fallbackAreaId);
		var areaId = targetScope.areaId;
		var groupId = targetScope.groupId;
		var projectId = targetScope.projectId;
		var targetId = cleanText(entry.id, 60);
		if (!targetId || seenTargetIds[targetId]) targetId = newId('tgt');
		seenTargetIds[targetId] = true;
		var status = (entry.status === 'done' || entry.status === 'dropped') ? entry.status : 'active';
		var milestones = [];
		(Array.isArray(entry.milestones) ? entry.milestones : []).forEach(function (milestoneEntry) {
			if (!milestoneEntry || typeof milestoneEntry !== 'object' || milestones.length >= PLAN_MILESTONES_PER_TARGET_LIMIT) return;
			var milestoneTitle = cleanText(milestoneEntry.title, PLAN_MILESTONE_TITLE_MAX).replace(/\s+/g, ' ');
			if (!milestoneTitle) return;
			var milestoneMonth = validPlanMonthKey(milestoneEntry.targetMonth) ? milestoneEntry.targetMonth : (yearNumber + '-01');
			var milestoneId = cleanText(milestoneEntry.id, 60);
			if (!milestoneId || seenMilestoneIds[milestoneId]) milestoneId = newId('mst');
			seenMilestoneIds[milestoneId] = true;
			var milestoneDone = !!milestoneEntry.done;
			var milestoneHasScope = !!(milestoneEntry.areaId || milestoneEntry.groupId || milestoneEntry.projectId || milestoneEntry.areaName || milestoneEntry.groupName || milestoneEntry.projectName);
			var milestoneScope = milestoneHasScope ? planResolveScope(milestoneEntry, database, '') : { areaId: '', groupId: '', projectId: '' };
			if (!milestoneScope.areaId) milestoneScope = { areaId: '', groupId: '', projectId: '' };
			milestones.push({
				id: milestoneId,
				title: milestoneTitle,
				targetMonth: milestoneMonth,
				done: milestoneDone,
				doneAt: milestoneDone ? (cleanText(milestoneEntry.doneAt, 40) || nowIso()) : '',
				areaId: milestoneScope.areaId,
				groupId: milestoneScope.groupId,
				projectId: milestoneScope.projectId
			});
		});
		plan.targets.push({
			id: targetId,
			title: title,
			why: cleanText(entry.why, PLAN_TARGET_WHY_MAX),
			areaId: areaId,
			groupId: groupId,
			projectId: projectId,
			targetYear: yearNumber,
			status: status,
			milestones: milestones,
			createdAt: cleanText(entry.createdAt, 40) || nowIso(),
			updatedAt: cleanText(entry.updatedAt, 40) || nowIso()
		});
	});
	return plan;
}

function normalizeTextEntries(rawEntries, idPrefix, limit, maxTextLength) {
	var entries = [];
	if (!Array.isArray(rawEntries)) return entries;
	var seenIds = {};
	rawEntries.forEach(function (rawEntry) {
		if (entries.length >= limit) return;
		var entryText = '';
		var entryId = '';
		var entryCreatedAt = '';
		var entryUpdatedAt = '';
		if (typeof rawEntry === 'string') {
			entryText = cleanText(rawEntry, maxTextLength);
		} else if (rawEntry && typeof rawEntry === 'object') {
			entryText = cleanText(rawEntry.text, maxTextLength);
			entryId = cleanText(rawEntry.id, 60);
			entryCreatedAt = cleanText(rawEntry.createdAt, 40);
			entryUpdatedAt = cleanText(rawEntry.updatedAt, 40);
		}
		if (!entryText) return;
		if (!entryId || seenIds[entryId]) entryId = newId(idPrefix);
		while (seenIds[entryId]) entryId = newId(idPrefix);
		seenIds[entryId] = true;
		var timestamp = nowIso();
		entries.push({
			id: entryId,
			text: entryText,
			createdAt: entryCreatedAt || timestamp,
			updatedAt: entryUpdatedAt || entryCreatedAt || timestamp
		});
	});
	return entries;
}

function normalizeAiChat(rawEntries) {
	var entries = [];
	(Array.isArray(rawEntries) ? rawEntries : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object') return;
		var role = entry.role === 'assistant' ? 'assistant' : (entry.role === 'user' ? 'user' : '');
		if (!role) return;
		var text = cleanText(entry.text, AI_CHAT_MESSAGE_MAX);
		if (!text) return;
		entries.push({
			id: cleanText(entry.id, 60) || newId('chm'),
			role: role,
			text: text,
			createdAt: cleanText(entry.createdAt, 40) || nowIso()
		});
	});
	if (entries.length > AI_CHAT_HISTORY_LIMIT) entries = entries.slice(entries.length - AI_CHAT_HISTORY_LIMIT);
	return entries;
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
			areaId: projectAreaId,
			ssot: normalizeProjectSsot(entry.ssot)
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

	database.plan = normalizePlan(raw.plan, database);
	database.ideas = normalizeTextEntries(raw.ideas, 'ide', IDEA_ENTRY_LIMIT, IDEA_TEXT_MAX);
	database.notes = normalizeTextEntries(raw.notes, 'not', NOTE_ENTRY_LIMIT, NOTE_TEXT_MAX);
	database.habits = normalizeHabits(raw.habits, database);
	database.habitLog = normalizeHabitLog(raw.habitLog, database);
	database.aiChat = normalizeAiChat(raw.aiChat);

	var rawUi = (raw.ui && typeof raw.ui === 'object') ? raw.ui : {};
	var viewIsArea = false;
	database.areas.forEach(function (area) { if (area.id === rawUi.view) viewIsArea = true; });
	var rawViewIsKnown = rawUi.view === 'focus' || rawUi.view === 'start' || rawUi.view === 'all' || rawUi.view === 'done' || rawUi.view === 'settings' || rawUi.view === 'plan' || rawUi.view === 'ideas' || rawUi.view === 'notes' || rawUi.view === 'habits' || viewIsArea;
	database.ui.view = rawViewIsKnown ? rawUi.view : 'focus';
	var rawLastTaskView = rawUi.lastTaskView;
	var lastTaskViewIsArea = false;
	database.areas.forEach(function (area) { if (area.id === rawLastTaskView) lastTaskViewIsArea = true; });
	var lastTaskViewIsKnown = rawLastTaskView === 'focus' || rawLastTaskView === 'start' || rawLastTaskView === 'all' || rawLastTaskView === 'done' || lastTaskViewIsArea;
	if (lastTaskViewIsKnown) database.ui.lastTaskView = rawLastTaskView;
	else if (viewIsArea) database.ui.lastTaskView = rawUi.view;
	else if (rawUi.view === 'focus' || rawUi.view === 'start' || rawUi.view === 'all' || rawUi.view === 'done') database.ui.lastTaskView = rawUi.view;
	var budgetValue = Number(rawUi.timeBudget);
	var budgetValid = false;
	TIME_OPTIONS.forEach(function (option) { if (option.value === budgetValue) budgetValid = true; });
	database.ui.timeBudget = budgetValid ? budgetValue : 0;
	database.ui.energy = rawUi.energy === 'low' ? 'low' : 'normal';
	database.ui.aiDevMode = rawUi.aiDevMode !== false;
	var aiWaitValue = Number(rawUi.aiWaitMinutes);
	database.ui.aiWaitMinutes = AI_WAIT_OPTIONS.indexOf(aiWaitValue) !== -1 ? aiWaitValue : AI_WAIT_DEFAULT_MINUTES;
	var aiToolValue = Number(rawUi.aiParallelTools);
	database.ui.aiParallelTools = AI_PARALLEL_TOOL_OPTIONS.indexOf(aiToolValue) !== -1 ? aiToolValue : AI_PARALLEL_TOOLS_DEFAULT;
	var collapsedAreas = [];
	(Array.isArray(rawUi.collapsedAreas) ? rawUi.collapsedAreas : []).forEach(function (areaId) {
		if (typeof areaId === 'string' && areaIdExists(database, areaId) && collapsedAreas.indexOf(areaId) === -1) collapsedAreas.push(areaId);
	});
	database.ui.collapsedAreas = collapsedAreas;
	database.ui.search = '';
	database.ui.projectFilter = typeof rawUi.projectFilter === 'string' ? rawUi.projectFilter : '';
	var rawGroupFilter = typeof rawUi.groupFilter === 'string' ? rawUi.groupFilter : '';
	database.ui.groupFilter = (rawGroupFilter === '__none__' || appGroupIdExists(database, rawGroupFilter)) ? rawGroupFilter : '';
	database.ui.doneArea = areaIdExists(database, rawUi.doneArea) ? rawUi.doneArea : '';
	database.ui.sort = SORT_OPTIONS.indexOf(rawUi.sort) !== -1 ? rawUi.sort : 'smart';
	database.ui.showDone = !!rawUi.showDone;
	var planYearValue = Number(rawUi.planYear);
	database.ui.planYear = (isFinite(planYearValue) && planYearValue >= 2000 && planYearValue <= 2100) ? Math.round(planYearValue) : currentPlanYearNumber();
	database.ui.planMonth = validPlanMonthKey(rawUi.planMonth) ? rawUi.planMonth : currentPlanMonthKey();
	database.ui.planTab = rawUi.planTab === 'month' ? 'month' : 'year';
database.ui.settingsTab = settingsTabIdIsKnown(rawUi.settingsTab) ? rawUi.settingsTab : 'general';
	database.ui.planInviteDismissed = !!rawUi.planInviteDismissed;
	database.ui.habitFirstMode = !!rawUi.habitFirstMode;
	database.ui.habitBannerDismissedDate = validIsoDate(rawUi.habitBannerDismissedDate) ? rawUi.habitBannerDismissedDate : '';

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
	if (view === 'focus' || view === 'start' || view === 'all' || view === 'done' || view === 'settings' || view === 'plan' || view === 'ideas' || view === 'notes' || view === 'habits') return true;
	return isAreaId(view);
}
function isTaskViewId(view) {
	return view === 'focus' || view === 'start' || view === 'all' || view === 'done' || isAreaId(view);
}
function findOrCreateProject(rawName, areaId) { return ensureProject(DB, rawName, areaId); }
function findOrCreatePerson(rawName) { return ensurePerson(DB, rawName); }

/* ── Project groups - folders for the projects inside one category ── */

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
/* A task's effective project group: the linked project's group when a project is set,
   otherwise the task's own optional direct group when it still exists in its category. */
function projectGroupIdForTask(task) {
	if (!task) return '';
	var linkedProject = task.projectId ? projectById(task.projectId) : null;
	if (linkedProject) return linkedProject.groupId || '';
	var directGroup = task.groupId ? appGroupInArea(task.groupId, task.area) : null;
	return directGroup ? directGroup.id : '';
}
function projectGroupNameForTask(task) {
	var group = appGroupById(projectGroupIdForTask(task));
	return group ? group.name : '';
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
/* Open tasks inside the apps of one app group in its category (same open-count
   rule as the category and All tasks items in the left menu). */
function openTaskCountForGroup(groupId, areaId) {
	if (!groupId) return 0;
	var groupAreaId = areaId || (appGroupById(groupId) ? groupAreaIdOf(appGroupById(groupId)) : '');
	if (!groupAreaId) return 0;
	var count = 0;
	DB.tasks.forEach(function (task) {
		if (task.status === 'done' || task.area !== groupAreaId) return;
		if (projectGroupIdForTask(task) === groupId) count++;
	});
	return count;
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
	return clampEstimateMinutes(task.estimateMinutes);
}
function stepMinutesRollup(task) {
	var totalMinutes = 0;
	var timedStepCount = 0;
	if (task && Array.isArray(task.steps)) {
		task.steps.forEach(function (step) {
			var minutes = clampEstimateMinutes(step.minutes);
			if (minutes > 0) { totalMinutes += minutes; timedStepCount++; }
		});
	}
	return { totalMinutes: totalMinutes, timedStepCount: timedStepCount, totalSteps: task && Array.isArray(task.steps) ? task.steps.length : 0 };
}
function taskTotalTimeInfo(task) {
	var rollup = stepMinutesRollup(task);
	var ownMinutes = clampEstimateMinutes(task && task.estimateMinutes);
	if (rollup.timedStepCount > 0) {
		return { totalMinutes: rollup.totalMinutes, ownMinutes: ownMinutes, fromSteps: true, stepCount: rollup.totalSteps, timedStepCount: rollup.timedStepCount };
	}
	return { totalMinutes: ownMinutes, ownMinutes: ownMinutes, fromSteps: false, stepCount: rollup.totalSteps, timedStepCount: 0 };
}
function taskTotalMinutes(task) {
	return taskTotalTimeInfo(task).totalMinutes;
}
function taskScopeShowPersonField() {
	return !!(DB && Array.isArray(DB.people) && DB.people.length >= 2);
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
	var groupId = '';
	if (!projectId && typeof raw.groupId === 'string' && raw.groupId) {
		var directGroup = appGroupInArea(raw.groupId, area);
		if (directGroup) groupId = directGroup.id;
	}
	var personId = '';
	if (typeof raw.personId === 'string' && raw.personId) personId = raw.personId;
	else if (typeof raw.personName === 'string' && raw.personName.trim()) personId = findOrCreatePerson(raw.personName);
	var task = {
		id: newId('tsk'),
		title: title,
		notes: cleanText(raw.notes, 8000),
		area: area,
		projectId: projectId,
		groupId: groupId,
		personId: personId,
		status: status,
		priority: (raw.priority === 'high' || raw.priority === 'low') ? raw.priority : 'normal',
		dueDate: validIsoDate(raw.dueDate) ? raw.dueDate : '',
		followUpDate: validIsoDate(raw.followUpDate) ? raw.followUpDate : '',
		estimateMinutes: clampEstimateMinutes(raw.estimateMinutes),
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
		schemaVersion: 3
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

	text = text.replace(/(^|\s)!(\d{1,4})(?=\s)/, function (whole, lead, digits) {
		if (estimateMinutes) return whole;
		estimateMinutes = clampEstimateMinutes(Number(digits));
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
	cancelVoiceIfTargetIn(['tc-capture-input', 'tc-capture-desc']);
	var rawText = input.value;
	if (!String(rawText || '').trim()) { input.focus(); return; }
	var parsed = parseCaptureText(rawText, _captureArea);
	if (!parsed.title) { input.focus(); return; }
	var descInput = el('tc-capture-desc');
	var projectSelect = el('tc-capture-project');
	var groupSelect = el('tc-capture-group');
	var personInput = el('tc-capture-person');
	var dueInput = el('tc-capture-due');
	var estimateSelect = el('tc-capture-estimate');
	var prioritySelect = el('tc-capture-priority');
	var lowEnergyBox = el('tc-capture-low-energy');
	var projectAutoPicked = !!(projectSelect && projectSelect.getAttribute && projectSelect.getAttribute('data-auto-picked') === '1');
	var selectedProjectValue = projectSelect ? String(projectSelect.value || '').trim() : '';
	var selectedProject = selectedProjectValue ? (projectById(selectedProjectValue) || findProjectByNameInArea(selectedProjectValue, _captureArea)) : null;
	if (selectedProject && projectAreaIdOf(selectedProject) !== _captureArea) selectedProject = null;
	var selectedGroup = appGroupInArea(groupSelect && groupSelect.value ? groupSelect.value : _captureGroupId, _captureArea);
	var chosenProjectId = '';
	var chosenProjectName = '';
	if (projectAutoPicked && parsed.projectName) {
		chosenProjectName = parsed.projectName;
	} else if (selectedProject) {
		chosenProjectId = selectedProject.id;
	} else if (selectedProjectValue && !/^prj_/i.test(selectedProjectValue)) {
		chosenProjectName = cleanText(selectedProjectValue, 80).replace(/\s+/g, ' ');
	} else if (parsed.projectName) {
		chosenProjectName = parsed.projectName;
	}
	/* Project group and Project are both optional: a group selected without a project
	   keeps the task in that group through its direct groupId. */
	var chosenGroupId = (!chosenProjectId && !chosenProjectName && selectedGroup) ? selectedGroup.id : '';
	var showPersonField = taskScopeShowPersonField();
	var explicitPerson = (showPersonField && personInput) ? String(personInput.value || '').trim() : '';
	var explicitEstimate = estimateSelect ? clampEstimateMinutes(Number(estimateSelect.value)) : 0;
	var explicitPriority = prioritySelect ? String(prioritySelect.value || 'normal') : 'normal';
	var projectCountBefore = DB.projects.length;
	var task = addTask({
		title: parsed.title,
		notes: descInput ? String(descInput.value || '') : '',
		area: _captureArea,
		projectId: chosenProjectId,
		projectName: chosenProjectName,
		groupId: chosenGroupId,
		personName: explicitPerson || parsed.personName,
		dueDate: dueInput && validIsoDate(dueInput.value) ? dueInput.value : '',
		estimateMinutes: explicitEstimate || parsed.estimateMinutes,
		priority: explicitPriority,
		lowEnergy: !!(lowEnergyBox && lowEnergyBox.checked)
	});
	if (!task) return;
	var createdNewProject = !!(task.projectId && DB.projects.length > projectCountBefore);
	var newProjectName = createdNewProject ? projectNameOf(task.projectId) : '';
	var directGroupName = task.groupId ? projectGroupNameForTask(task) : '';
	if (createdNewProject && selectedGroup) {
		var createdProject = projectById(task.projectId);
		if (createdProject && !createdProject.groupId && appGroupInArea(selectedGroup.id, _captureArea)) createdProject.groupId = selectedGroup.id;
	}
	input.value = '';
	if (descInput) descInput.value = '';
	if (projectSelect) { projectSelect.value = ''; if (projectSelect.removeAttribute) projectSelect.removeAttribute('data-auto-picked'); }
	if (groupSelect) groupSelect.value = '';
	_captureGroupId = '';
	if (personInput) personInput.value = '';
	if (dueInput) dueInput.value = '';
	if (estimateSelect) estimateSelect.value = '0';
	if (prioritySelect) prioritySelect.value = 'normal';
	if (lowEnergyBox) lowEnergyBox.checked = false;
	closeAppSuggestions();
	autoGrowCaptureTitle();
	persist();
	renderAll();
	setCaptureStatus('Added to ' + areaLabel(task.area) + (newProjectName ? ' - new project: ' + newProjectName : (directGroupName ? ' - group: ' + directGroupName : '')));
	if (newProjectName) notify('New project added: ' + newProjectName + ' - rename it in Settings if you like', 'info');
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
	autoGrowCaptureTitle();
	closeAppSuggestions();
	setAddPanelMode(_addPanelMode);
}

function closeAddPanel(silent) {
	cancelVoiceIfTargetIn(['tc-capture-input', 'tc-capture-desc', 'tc-ai-chat-input']);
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
		+ '<span class="tc-suggest-meta">' + esc(group ? group.name : 'No project group') + '</span>'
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
			? 'No projects yet - type a name like <strong>#InvoiceApp</strong>; it becomes a new project when the task is added.'
			: 'No projects in ' + esc(areaLabel(_captureArea)) + ' yet - type a name like <strong>#InvoiceApp</strong>; it becomes a new project when the task is added.';
		host.innerHTML = query
			? '<div class="tc-suggest-empty">No project matches <strong>#' + esc(query) + '</strong> - a new project will be added when the task is added.</div>'
			: '<div class="tc-suggest-empty">' + emptyListHint + '</div>';
		return;
	}
	var html = visibleProjects.map(function (project, index) { return appSuggestionRowHtml(project, index); }).join('');
	if (matches.length > visibleProjects.length) {
		var hiddenCount = matches.length - visibleProjects.length;
		html += '<div class="tc-suggest-more">' + hiddenCount + ' more project' + (hiddenCount === 1 ? '' : 's') + ' - keep typing to narrow</div>';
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
	_captureGroupId = project.groupId ? captureGroupIdForArea(project.groupId, _captureArea) : '';
	renderCapture();
	var captureProjectSelect = el('tc-capture-project');
	if (captureProjectSelect) { captureProjectSelect.value = project.id; if (captureProjectSelect.removeAttribute) captureProjectSelect.removeAttribute('data-auto-picked'); }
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
	var minutesSelect = el('tc-step-new-minutes');
	var stepMinutes = minutesSelect ? clampEstimateMinutes(Number(minutesSelect.value)) : 0;
	task.steps.push({ id: newId('stp'), text: text, done: false, minutes: stepMinutes });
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
		autoGrowDrawerTitle();
	} catch (error) { /* focus unavailable */ }
}
/* The drawer title stays uncontrolled while typing: the DOM owns the value until
   the field loses focus (change/blur) or the drawer closes, so one save is sent
   for the final name instead of one per keystroke. */
function saveDrawerTitleEdit(task, titleNode) {
	if (!task || !titleNode || isReadOnly) return;
	var nextTitle = String(titleNode.value || '').slice(0, 300);
	if (!nextTitle.trim()) nextTitle = 'Untitled task';
	if (nextTitle === task.title) {
		if (String(titleNode.value || '') !== task.title) titleNode.value = task.title;
		return;
	}
	task.title = nextTitle;
	task.updatedAt = nowIso();
	titleNode.value = nextTitle;
	persist();
}
function commitDrawerTitleEdit() {
	if (isReadOnly || !_openTaskId) return;
	var titleNode = document.querySelector('.tc-drawer-title');
	var task = taskById(_openTaskId);
	if (titleNode && task) saveDrawerTitleEdit(task, titleNode);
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
		groupId: original.projectId ? '' : (original.groupId || ''),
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
	DB.ui.lastTaskView = 'focus';
	persist(true);
	renderAll();
	notify(added + ' example tasks added - explore the Dashboard', 'success');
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

function autoGrowCaptureTitle() {
	var input = el('tc-capture-input');
	if (!input || !input.style || typeof input.scrollHeight !== 'number') return;
	input.style.height = 'auto';
	var titleMaxHeight = 154;
	var titleScrollHeight = input.scrollHeight;
	var nextHeight = Math.min(Math.max(titleScrollHeight + 2, 48), titleMaxHeight);
	input.style.height = nextHeight + 'px';
	input.style.overflowY = titleScrollHeight > titleMaxHeight - 2 ? 'auto' : 'hidden';
}
function autoGrowDrawerTitle() {
	try {
		var titleInput = document.querySelector('.tc-drawer-title');
		if (!titleInput || !titleInput.style || typeof titleInput.scrollHeight !== 'number') return;
		titleInput.style.height = 'auto';
		titleInput.style.height = Math.max(titleInput.scrollHeight + 2, 48) + 'px';
		titleInput.style.overflowY = 'hidden';
	} catch (error) { /* auto-grow unavailable */ }
}
function captureGroupIdForArea(groupId, areaId) {
	var group = appGroupInArea(groupId, areaId);
	return group ? group.id : '';
}
function captureProjectsForGroup(areaId, groupId) {
	var areaProjects = orderedProjectsForArea(areaId);
	if (!groupId) return areaProjects;
	return areaProjects.filter(function (project) { return project.groupId === groupId; });
}

function renderCapture() {
	if (!isAreaId(_captureArea)) _captureArea = firstAreaId();
	_captureGroupId = captureGroupIdForArea(_captureGroupId, _captureArea);
	var input = el('tc-capture-input');
	if (input) input.placeholder = capturePlaceholderFor(_captureArea);
	var currentArea = areaDef(_captureArea);
	var areaHint = el('tc-capture-area-hint');
	if (areaHint) areaHint.textContent = areaHintText(currentArea);
	var projectLabel = el('tc-capture-project-label');
	if (projectLabel) projectLabel.textContent = 'Project (optional)';
	var showPersonField = taskScopeShowPersonField();
	var personField = el('tc-capture-person-field');
	if (personField) personField.hidden = !showPersonField;
	var personLabel = el('tc-capture-person-label');
	if (personLabel) personLabel.textContent = currentArea.personLabel;
	var personInput = el('tc-capture-person');
	if (personInput) {
		personInput.placeholder = taskScopePersonPlaceholder(_captureArea);
		if (!showPersonField) personInput.value = '';
	}
	var areaSelect = el('tc-capture-area');
	if (areaSelect) {
		areaSelect.innerHTML = taskScopeAreaOptionsHtml(_captureArea, false);
		areaSelect.value = _captureArea;
	}
	var groupSelect = el('tc-capture-group');
	if (groupSelect) {
		groupSelect.innerHTML = taskScopeGroupOptionsHtml(_captureArea, _captureGroupId);
		groupSelect.value = _captureGroupId;
	}
	var projectSelect = el('tc-capture-project');
	if (projectSelect) {
		var previousProjectValue = String(projectSelect.value || '').trim();
		var previousAutoPicked = !!(projectSelect.getAttribute && projectSelect.getAttribute('data-auto-picked') === '1');
		var captureProjects = captureProjectsForGroup(_captureArea, _captureGroupId);
		var keptProject = null;
		if (previousProjectValue) {
			captureProjects.forEach(function (project) {
				if (!keptProject && (project.id === previousProjectValue || project.name.toLowerCase() === previousProjectValue.toLowerCase())) keptProject = project;
			});
		}
		if (projectSelect.removeAttribute) projectSelect.removeAttribute('data-auto-picked');
		var nextProjectId = keptProject ? keptProject.id : '';
		var autoPickedNext = false;
		if (!keptProject && _captureGroupId && captureProjects.length === 1) {
			nextProjectId = captureProjects[0].id;
			autoPickedNext = true;
		} else if (keptProject && previousAutoPicked && previousProjectValue) {
			autoPickedNext = true;
		}
		projectSelect.innerHTML = taskScopeProjectSelectOptionsHtml(_captureArea, _captureGroupId, nextProjectId);
		projectSelect.value = nextProjectId;
		if (autoPickedNext && projectSelect.setAttribute) projectSelect.setAttribute('data-auto-picked', '1');
	}
	var estimateSelect = el('tc-capture-estimate');
	if (estimateSelect) {
		var currentEstimate = clampEstimateMinutes(estimateSelect.value || 0);
		estimateSelect.innerHTML = taskScopeEstimateOptionsHtml(currentEstimate);
		estimateSelect.value = String(currentEstimate);
	}
	var prioritySelect = el('tc-capture-priority');
	if (prioritySelect) {
		var currentPriority = (prioritySelect.value === 'high' || prioritySelect.value === 'low') ? prioritySelect.value : 'normal';
		prioritySelect.innerHTML = taskScopePriorityOptionsHtml(currentPriority);
		prioritySelect.value = currentPriority;
	}
	var personList = el('tc-add-person-options');
	if (personList && DB && Array.isArray(DB.people)) personList.innerHTML = DB.people.map(function (person) { return '<option value="' + esc(person.name) + '"></option>'; }).join('');
	autoGrowCaptureTitle();
	renderAiChatPanel();
}

/* ── AI chat task capture ─────────────────────────────────────────────── */

function appendAiChatMessage(role, text) {
	if (!DB || !Array.isArray(DB.aiChat)) return null;
	var messageText = cleanText(text, AI_CHAT_MESSAGE_MAX);
	if (!messageText) return null;
	var entry = {
		id: newId('chm'),
		role: role === 'assistant' ? 'assistant' : 'user',
		text: messageText,
		createdAt: nowIso()
	};
	DB.aiChat.push(entry);
	if (DB.aiChat.length > AI_CHAT_HISTORY_LIMIT) DB.aiChat = DB.aiChat.slice(DB.aiChat.length - AI_CHAT_HISTORY_LIMIT);
	return entry;
}

function removeAiChatMessageById(messageId) {
	if (!DB || !Array.isArray(DB.aiChat) || !messageId) return;
	DB.aiChat = DB.aiChat.filter(function (entry) { return entry.id !== messageId; });
}

function findExistingPersonByName(rawName) {
	var wanted = normText(rawName);
	if (!wanted) return null;
	var compactWanted = wanted.replace(/[^a-z0-9]+/g, '');
	var people = (DB && Array.isArray(DB.people)) ? DB.people : [];
	var compactMatch = null;
	var tokenMatches = [];
	for (var index = 0; index < people.length; index++) {
		var person = people[index];
		var personNorm = normText(person.name);
		if (personNorm === wanted) return person;
		if (!compactMatch && compactWanted && personNorm.replace(/[^a-z0-9]+/g, '') === compactWanted) compactMatch = person;
		if (personNorm.split(' ').indexOf(wanted) !== -1) tokenMatches.push(person);
	}
	if (compactMatch) return compactMatch;
	if (tokenMatches.length === 1) return tokenMatches[0];
	return null;
}

function aiChatResolveDueDate(rawDueDate, messageText) {
	if (validIsoDate(rawDueDate)) return rawDueDate;
	var rawPhrase = normText(rawDueDate || '');
	var messageNorm = normText(messageText || '');
	var source = rawPhrase || messageNorm;
	if (!source) return '';
	var today = todayIso();
	if (rawPhrase) {
		if (rawPhrase === 'today') return today;
		if (rawPhrase === 'tomorrow') return addDaysIso(today, 1);
		if (rawPhrase === 'next week') return addDaysIso(today, 7);
	} else {
		if (/\btoday\b/.test(messageNorm)) return today;
		if (/\btomorrow\b/.test(messageNorm)) return addDaysIso(today, 1);
		if (/\bnext week\b/.test(messageNorm)) return addDaysIso(today, 7);
	}
	var weekdayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
	var weekdayMatch = /\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/.exec(source);
	if (weekdayMatch && (rawPhrase || /\b(by|on|due|before|until|next|this)\s+/.test(messageNorm))) {
		var targetDay = weekdayNames.indexOf(weekdayMatch[1]);
		var currentDay = new Date(today + 'T00:00:00').getDay();
		if (targetDay !== -1) {
			var dayDiff = (targetDay - currentDay + 7) % 7;
			if (dayDiff === 0) dayDiff = 7;
			return addDaysIso(today, dayDiff);
		}
	}
	return '';
}

function aiChatDetectPriority(messageText) {
	var text = normText(messageText || '');
	if (/\b(urgent|asap|immediately|critical|high priority|top priority|emergency|blocker|blocking|overdue)\b/.test(text)) return 'high';
	if (/\b(low priority|someday|optional|backburner|when i have time|nice to have|minor)\b/.test(text)) return 'low';
	return 'normal';
}

function buildAiChatPrompt() {
	return [
		'TASKCOMPASS_AI_CHAT_CAPTURE',
		'You are the TaskCompass task capture assistant. Turn the user message into concrete tasks and place each one using ONLY the existing TaskCompass data in the JSON context.',
		'Return ONLY strict JSON with this exact shape (no markdown, no prose outside the JSON):',
		'{"reply":"short confirmation of what you understood (max 240 chars)","tasks":[{"title":"action-oriented task title","notes":"optional details or empty string","areaName":"existing category label","groupName":"existing project group name or empty string","projectName":"existing project name or empty string","personName":"existing person name or empty string","dueDate":"YYYY-MM-DD or empty string","estimateMinutes":0,"priority":"high|normal|low","lowEnergy":false,"reason":"short reason for the chosen place and priority"}]}',
		'Rules:',
		'- Return 1 to 6 tasks. Split the message when it clearly contains multiple distinct actions; keep one task when it is one piece of work.',
		'- Use only the categories, projectGroups, projects and people in the context. Match names by meaning and wording, including partial names; never invent a category, group, project or person. Use the closest existing category. Leave groupName, projectName or personName empty when no existing entry matches confidently.',
		'- For placement, prefer a project when the task wording matches a project name. When a project is chosen, groupName should be that project\'s group when it has one. If no project matches, set groupName only when the task clearly belongs to a project group, otherwise leave it empty.',
		'- Priority: "high" for urgent, ASAP, important, overdue, today, blocking or explicit high priority; "low" for someday, optional, minor, backburner or explicit low priority; otherwise "normal". Follow the highPriorityExamples and lowPriorityExamples conventions in context when similar. Always respect an explicit priority in the message.',
		'- dueDate: resolve relative dates from context.today (today, tomorrow, next Monday, next week, end of week). Return YYYY-MM-DD or "" when no deadline is stated; never invent deadlines.',
		'- estimateMinutes: 0 when unknown, otherwise a realistic number from context.estimateOptions (1 workday = 480 minutes); use multi-day values for clearly large work.',
		'- personName: only when the user names an existing person or clearly assigns the task to someone in context.people; otherwise empty.',
		'- lowEnergy: true only for boring, tiring, draining or explicitly low-energy work.',
		'- title max 160 characters, action-oriented; notes max 600 characters with useful details from the message; reason max 180 characters stating why the category/group/project and priority fit.',
		'- Do not duplicate an existing open task in openTasks unless the user clearly asks to add it again.',
		'- If the message is not actionable, return tasks: [] and reply asking for the task in one short sentence.',
		'- Use recentChat turns for follow-ups, corrections and context. Reply in the user\'s language when the user writes in another language.',
		'- Never invent private tools, links, budgets or facts.'
	].join('\n');
}

function buildAiChatContext(messageText) {
	var areaLabelById = {};
	DB.areas.forEach(function (area) { areaLabelById[area.id] = area.label; });
	var categories = DB.areas.map(function (area) {
		return { label: area.label, hint: cleanText(area.hint, 160) };
	});
	var projectGroups = DB.appGroups.map(function (group) {
		return { name: group.name, category: areaLabelById[groupAreaIdOf(group)] || '' };
	});
	var projects = DB.projects.slice(0, AI_CHAT_PROJECT_CONTEXT_LIMIT).map(function (project) {
		var projectGroup = project.groupId ? appGroupById(project.groupId) : null;
		return {
			name: project.name,
			group: projectGroup ? projectGroup.name : '',
			category: areaLabelById[projectAreaIdOf(project)] || ''
		};
	});
	var openTasks = [];
	var highPriorityExamples = [];
	var lowPriorityExamples = [];
	DB.tasks.forEach(function (task) {
		if (task.status === 'done') return;
		var project = task.projectId ? projectById(task.projectId) : null;
		var taskGroupId = projectGroupIdForTask(task);
		var taskGroup = taskGroupId ? appGroupById(taskGroupId) : null;
		var person = task.personId ? personById(task.personId) : null;
		var areaName = areaLabelById[task.area] || '';
		var example = {
			title: cleanText(task.title, 120),
			category: areaName,
			group: taskGroup ? taskGroup.name : '',
			project: project ? project.name : '',
			priority: task.priority || 'normal',
			dueDate: task.dueDate || '',
			status: task.status || 'open',
			person: person ? person.name : ''
		};
		if (task.priority === 'high' && highPriorityExamples.length < 8) highPriorityExamples.push({ title: example.title, category: areaName, project: example.project, dueDate: example.dueDate });
		if (task.priority === 'low' && lowPriorityExamples.length < 5) lowPriorityExamples.push({ title: example.title, category: areaName, project: example.project });
		if (openTasks.length < AI_CHAT_OPEN_TASK_CONTEXT_LIMIT) openTasks.push(example);
	});
	var weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
	return {
		today: todayIso(),
		weekday: weekdays[new Date().getDay()],
		userName: cleanText(DB.profile.displayName, 80),
		message: cleanText(messageText, AI_CHAT_MESSAGE_MAX),
		categories: categories,
		projectGroups: projectGroups,
		projects: projects,
		people: DB.people.map(function (person) { return person.name; }),
		estimateOptions: ESTIMATE_OPTIONS.map(function (minutes) { return { minutes: minutes, label: formatEstimateOptionLabel(minutes) }; }),
		openTasks: openTasks,
		highPriorityExamples: highPriorityExamples,
		lowPriorityExamples: lowPriorityExamples,
		recentChat: DB.aiChat.slice(-AI_CHAT_CONTEXT_TURNS).map(function (entry) {
			return { role: entry.role, text: cleanText(entry.text, AI_CHAT_MESSAGE_MAX) };
		})
	};
}

function normalizeAiChatReply(parsed, userMessageText) {
	var raw = (parsed && typeof parsed === 'object') ? parsed : {};
	var reply = cleanText(raw.reply, 240);
	var tasks = [];
	var rawTasks = Array.isArray(raw.tasks) ? raw.tasks : [];
	var fallbackAreaId = firstAreaId();
	var messageText = String(userMessageText || '');
	rawTasks.forEach(function (entry) {
		if (tasks.length >= AI_CHAT_TASK_LIMIT || !entry || typeof entry !== 'object') return;
		var title = cleanText(entry.title, 160).replace(/\s+/g, ' ');
		if (!title) return;
		var duplicateInDraft = false;
		for (var index = 0; index < tasks.length; index++) {
			if (normText(tasks[index].title) === normText(title)) duplicateInDraft = true;
		}
		if (duplicateInDraft) return;
		var rawScope = {
			areaId: cleanText(entry.areaId, 60),
			areaName: cleanText(entry.areaName, 80),
			groupId: cleanText(entry.groupId, 60),
			groupName: cleanText(entry.groupName, 80),
			projectId: cleanText(entry.projectId, 60),
			projectName: cleanText(entry.projectName, 120)
		};
		var resolved = planResolveScope(rawScope, DB, fallbackAreaId);
		if (!resolved.projectId && rawScope.projectName) {
			var projectRetry = planResolveScope({ areaId: resolved.areaId, projectName: rawScope.projectName }, DB, fallbackAreaId);
			if (projectRetry.projectId) resolved = projectRetry;
		}
		if (!resolved.areaId || !isAreaId(resolved.areaId)) resolved = { areaId: fallbackAreaId, groupId: '', projectId: '' };
		var project = resolved.projectId ? projectById(resolved.projectId) : null;
		var group = resolved.groupId ? appGroupById(resolved.groupId) : null;
		if (!group && project && project.groupId) group = appGroupById(project.groupId);
		if (group && groupAreaIdOf(group) !== resolved.areaId) group = null;
		var person = findExistingPersonByName(entry.personName);
		var rawPriority = normText(entry.priority || '');
		var priority = (rawPriority === 'high' || rawPriority === 'low' || rawPriority === 'normal') ? rawPriority : aiChatDetectPriority(messageText);
		var dueDate = aiChatResolveDueDate(entry.dueDate, messageText);
		var estimateMinutes = clampEstimateMinutes(entry.estimateMinutes);
		var lowEnergy = entry.lowEnergy === true;
		var duplicateOfOpen = false;
		DB.tasks.forEach(function (task) {
			if (duplicateOfOpen || task.status === 'done' || task.area !== resolved.areaId) return;
			if (resolved.projectId && task.projectId !== resolved.projectId) return;
			if (normText(task.title) === normText(title)) duplicateOfOpen = true;
		});
		var reason = cleanText(entry.reason, 180);
		if (!reason) {
			var placeLabel = planAreaLabelIn(DB, resolved.areaId) || 'Quick wins';
			if (group) placeLabel += ' > ' + group.name;
			if (project) placeLabel += ' > ' + project.name;
			reason = 'Placed in ' + placeLabel + ' with ' + priority + ' priority.';
		}
		tasks.push({
			id: newId('aid'),
			title: title,
			notes: cleanText(entry.notes, 600),
			areaId: resolved.areaId,
			groupId: group ? group.id : '',
			projectId: resolved.projectId || '',
			personId: person ? person.id : '',
			personName: person ? person.name : '',
			dueDate: dueDate,
			estimateMinutes: estimateMinutes,
			priority: priority,
			lowEnergy: lowEnergy,
			reason: reason,
			duplicateOfOpen: duplicateOfOpen
		});
	});
	return { reply: reply, tasks: tasks };
}

function aiChatTaskChipsHtml(task) {
	var areaLabel = planAreaLabelIn(DB, task.areaId) || 'Quick wins';
	var project = task.projectId ? projectById(task.projectId) : null;
	var group = task.groupId ? appGroupById(task.groupId) : null;
	var scopeText = areaLabel;
	if (group) scopeText += ' > ' + group.name;
	if (project) scopeText += ' > ' + project.name;
	var priorityLabel = task.priority === 'high' ? 'High priority' : (task.priority === 'low' ? 'Low priority' : 'Normal priority');
	var priorityClass = task.priority === 'high' ? 'tc-ai-chip-priority-high' : (task.priority === 'low' ? 'tc-ai-chip-priority-low' : 'tc-ai-chip-priority-normal');
	var html = '<span class="tc-ai-chip tc-ai-chip-scope">' + esc(scopeText) + '</span>';
	html += '<span class="tc-ai-chip ' + priorityClass + '">' + esc(priorityLabel) + '</span>';
	if (task.dueDate) html += '<span class="tc-ai-chip tc-ai-chip-due">Due ' + esc(task.dueDate) + '</span>';
	if (task.estimateMinutes > 0) html += '<span class="tc-ai-chip">' + esc(formatMinutes(task.estimateMinutes)) + '</span>';
	if (task.personName) html += '<span class="tc-ai-chip">Person: ' + esc(task.personName) + '</span>';
	if (task.lowEnergy) html += '<span class="tc-ai-chip tc-ai-chip-energy">Low energy</span>';
	if (task.duplicateOfOpen) html += '<span class="tc-ai-chip tc-ai-chip-duplicate">Already open</span>';
	return html;
}

function selectedAiChatDraftIndexes() {
	var indexes = [];
	var nodes = document.querySelectorAll('[data-ai-chat-task-index]');
	for (var index = 0; index < nodes.length; index++) {
		if (nodes[index].checked) indexes.push(Number(nodes[index].getAttribute('data-ai-chat-task-index')));
	}
	return indexes;
}

function updateAiChatAddButton() {
	var button = el('tc-ai-chat-add-selected');
	if (!button) return;
	var selectedCount = selectedAiChatDraftIndexes().filter(function (value) { return isFinite(value); }).length;
	if (!selectedCount) {
		button.textContent = 'Select a task to add';
		button.disabled = true;
		return;
	}
	button.disabled = isReadOnly;
	button.textContent = 'Add ' + selectedCount + ' selected task' + (selectedCount === 1 ? '' : 's');
}

function renderAiChatThread() {
	var thread = el('tc-ai-chat-thread');
	if (!thread) return;
	var entries = (DB && Array.isArray(DB.aiChat)) ? DB.aiChat : [];
	var html = '';
	if (!entries.length && !_aiChatSending) {
		html = '<p class="tc-ai-chat-empty">No messages yet. Describe one or more tasks like you would tell a colleague - include a project or a date if you know it.</p>';
	} else {
		entries.forEach(function (entry) {
			var roleLabel = entry.role === 'assistant' ? 'TaskCompass AI' : 'You';
			var roleClass = entry.role === 'assistant' ? 'tc-ai-chat-msg-assistant' : 'tc-ai-chat-msg-user';
			html += '<div class="tc-ai-chat-msg ' + roleClass + '">'
				+ '<span class="tc-ai-chat-role">' + esc(roleLabel) + '</span>'
				+ '<div class="tc-ai-chat-bubble">' + esc(entry.text) + '</div>'
				+ '</div>';
		});
		if (_aiChatSending) {
			html += '<div class="tc-ai-chat-msg tc-ai-chat-msg-assistant">'
				+ '<span class="tc-ai-chat-role">TaskCompass AI</span>'
				+ '<div class="tc-ai-chat-bubble tc-ai-chat-bubble-thinking">Understanding your message...</div>'
				+ '</div>';
		}
	}
	thread.innerHTML = html;
	if (_addPanelOpen && _addPanelMode === 'ai') {
		try { thread.scrollTop = thread.scrollHeight; } catch (error) { /* ignore */ }
	}
}

function renderAiChatDraft() {
	var host = el('tc-ai-chat-draft');
	if (!host) return;
	if (!_aiChatDraft || !Array.isArray(_aiChatDraft.tasks) || !_aiChatDraft.tasks.length) {
		host.innerHTML = '';
		host.hidden = true;
		return;
	}
	host.hidden = false;
	var html = '<div class="tc-ai-chat-draft-head">'
		+ '<div class="tc-ai-chat-draft-title">Review before adding</div>'
		+ '<p class="tc-ai-chat-draft-sub">Check the tasks you want. Placement, priority and dates are resolved from your existing setup - you can edit any task after adding.</p>'
		+ '</div><div class="tc-ai-chat-draft-list">';
	_aiChatDraft.tasks.forEach(function (task, index) {
		var checkboxChecked = task.duplicateOfOpen ? '' : ' checked';
		html += '<label class="tc-ai-chat-card">'
			+ '<div class="tc-ai-chat-card-top">'
			+ '<input type="checkbox" data-ai-chat-task-index="' + index + '"' + checkboxChecked + ' aria-label="Include task ' + esc(task.title) + '">'
			+ '<div class="tc-ai-chat-card-main">'
			+ '<div class="tc-ai-chat-card-title">' + esc(task.title) + '</div>'
			+ '<div class="tc-ai-chat-card-tags">' + aiChatTaskChipsHtml(task) + '</div>'
			+ '</div></div>';
		if (task.notes) html += '<p class="tc-ai-chat-card-notes">' + esc(task.notes) + '</p>';
		if (task.reason) html += '<p class="tc-ai-chat-card-reason">Why: ' + esc(task.reason) + '</p>';
		html += '</label>';
	});
	html += '</div><div class="tc-ai-chat-draft-actions">'
		+ '<button type="button" class="tc-btn tc-btn-sm" data-action="ai-chat-draft-clear">Dismiss draft</button>'
		+ '<button type="button" class="tc-btn tc-btn-primary" id="tc-ai-chat-add-selected" data-action="ai-chat-add-selected">Add selected tasks</button>'
		+ '</div>';
	host.innerHTML = html;
	updateAiChatAddButton();
}

function renderAiChatPanel() {
	renderAiChatThread();
	var errorHost = el('tc-ai-chat-error');
	if (errorHost) {
		errorHost.textContent = _aiChatError || '';
		errorHost.hidden = !_aiChatError;
	}
	var sendButton = el('tc-ai-chat-send');
	if (sendButton) {
		sendButton.disabled = isReadOnly || _aiChatSending;
		sendButton.textContent = _aiChatSending ? 'Thinking...' : 'Send';
	}
	var clearButton = el('tc-ai-chat-clear');
	if (clearButton) clearButton.disabled = isReadOnly || _aiChatSending || (!(DB && DB.aiChat && DB.aiChat.length) && !_aiChatDraft && !_aiChatError);
	var input = el('tc-ai-chat-input');
	if (input) input.disabled = isReadOnly;
	renderAiChatDraft();
}

function setAddPanelMode(mode) {
	_addPanelMode = mode === 'ai' ? 'ai' : 'manual';
	var manualHost = el('tc-add-manual');
	if (manualHost) manualHost.hidden = _addPanelMode === 'ai';
	var chatHost = el('tc-add-ai-chat');
	if (chatHost) chatHost.hidden = _addPanelMode !== 'ai';
	var manualTab = el('tc-add-mode-manual');
	if (manualTab) {
		manualTab.classList.toggle('is-active', _addPanelMode === 'manual');
		manualTab.setAttribute('aria-selected', _addPanelMode === 'manual' ? 'true' : 'false');
	}
	var aiTab = el('tc-add-mode-ai');
	if (aiTab) {
		aiTab.classList.toggle('is-active', _addPanelMode === 'ai');
		aiTab.setAttribute('aria-selected', _addPanelMode === 'ai' ? 'true' : 'false');
	}
	if (_addPanelMode !== 'ai') closeAppSuggestions();
	renderAiChatPanel();
	if (!_addPanelOpen) return;
	if (_addPanelMode === 'ai') {
		var chatInput = el('tc-ai-chat-input');
		if (chatInput) { try { chatInput.focus(); } catch (error) { /* ignore */ } }
	} else {
		var captureInput = el('tc-capture-input');
		if (captureInput) { try { captureInput.focus(); } catch (error) { /* ignore */ } }
	}
}

function autoGrowAiChatInput() {
	var input = el('tc-ai-chat-input');
	if (!input) return;
	try {
		input.style.height = 'auto';
		input.style.height = Math.min(200, Math.max(76, input.scrollHeight || 76)) + 'px';
	} catch (error) { /* ignore */ }
}

function sendAiChatMessage() {
	if (isReadOnly) return;
	if (_aiChatSending || _aiBusy) {
		notify('The AI is still working on the last request - wait a moment.', 'info');
		return;
	}
	var input = el('tc-ai-chat-input');
	if (!input) return;
	var messageText = cleanText(input.value, AI_CHAT_MESSAGE_MAX);
	if (!messageText) { input.focus(); return; }
	if (!aiReady()) { notifyAiOff(); return; }
	cancelVoiceIfTargetIn(['tc-ai-chat-input']);
	_aiChatError = '';
	_aiChatDraft = null;
	var pending = appendAiChatMessage('user', messageText);
	_aiChatPendingUserMessageId = pending ? pending.id : '';
	_aiChatSending = true;
	input.value = '';
	autoGrowAiChatInput();
	persist();
	renderAiChatPanel();
	var context = buildAiChatContext(messageText);
	requestAiJson(buildAiChatPrompt(), JSON.stringify(context), function (result) {
		_aiChatSending = false;
		if (result.kind === 'ok') {
			var normalized = null;
			try {
				normalized = normalizeAiChatReply(result.parsed, messageText);
			} catch (error) {
				result = { kind: 'error', message: 'The AI reply could not be read. Try again.' };
			}
			if (normalized) {
				_aiChatPendingUserMessageId = '';
				var replyText = normalized.reply || (normalized.tasks.length
					? 'I drafted ' + normalized.tasks.length + ' task' + (normalized.tasks.length === 1 ? '' : 's') + ' - review and add the ones you want.'
					: 'I could not find a clear task in that message. Tell me what needs doing.');
				appendAiChatMessage('assistant', replyText);
				_aiChatDraft = normalized.tasks.length ? normalized : null;
				_aiChatError = '';
				persist();
				renderAiChatPanel();
				notify(normalized.tasks.length ? ('AI drafted ' + normalized.tasks.length + ' task' + (normalized.tasks.length === 1 ? '' : 's') + ' - review before adding') : 'No clear task found in that message', 'info');
				return;
			}
		}
		if (_aiChatPendingUserMessageId) {
			removeAiChatMessageById(_aiChatPendingUserMessageId);
			_aiChatPendingUserMessageId = '';
		}
		var freshInput = el('tc-ai-chat-input');
		if (freshInput && !freshInput.value) {
			freshInput.value = messageText;
			autoGrowAiChatInput();
		}
		_aiChatError = result.kind === 'off'
			? 'AI is off for this field. Turn AI on to use the chat box.'
			: (result.message || 'The AI reply could not be read. Try again.');
		persist();
		renderAiChatPanel();
		if (result.kind === 'error' || result.kind === 'empty' || result.kind === 'unreadable' || result.kind === 'readonly') notify(_aiChatError, 'warning');
	});
}

function clearAiChat() {
	if (isReadOnly || _aiChatSending) return;
	DB.aiChat = [];
	_aiChatDraft = null;
	_aiChatError = '';
	_aiChatPendingUserMessageId = '';
	var input = el('tc-ai-chat-input');
	if (input) input.value = '';
	autoGrowAiChatInput();
	persist();
	renderAiChatPanel();
	notify('AI chat cleared', 'info');
}

function dismissAiChatDraft() {
	_aiChatDraft = null;
	renderAiChatPanel();
}

function addSelectedAiChatDraft() {
	if (isReadOnly) return;
	if (!_aiChatDraft || !Array.isArray(_aiChatDraft.tasks) || !_aiChatDraft.tasks.length) return;
	var indexes = selectedAiChatDraftIndexes();
	if (!indexes.length) { notify('Select at least one task to add', 'info'); return; }
	var addedCount = 0;
	indexes.forEach(function (index) {
		var draftTask = _aiChatDraft.tasks[index];
		if (!draftTask) return;
		var created = addTask({
			title: draftTask.title,
			notes: draftTask.notes,
			area: draftTask.areaId,
			projectId: draftTask.projectId,
			groupId: draftTask.projectId ? '' : draftTask.groupId,
			personId: draftTask.personId,
			dueDate: draftTask.dueDate,
			estimateMinutes: draftTask.estimateMinutes,
			priority: draftTask.priority,
			lowEnergy: draftTask.lowEnergy,
			source: 'ai'
		});
		if (created) addedCount++;
	});
	if (!addedCount) { notify('No task could be added', 'warning'); return; }
	_aiChatDraft = null;
	_aiChatError = '';
	appendAiChatMessage('assistant', 'Added ' + addedCount + ' task' + (addedCount === 1 ? '' : 's') + ' to your list.');
	persist();
	renderAll();
	notify(addedCount + ' task' + (addedCount === 1 ? '' : 's') + ' added to your list', 'success');
}

function navItemHtml(viewId, label, icon, count, activeView) {
	return '<button type="button" class="tc-nav-item' + (viewId === activeView ? ' is-active' : '') + '" data-action="nav" data-view="' + viewId + '">'
		+ '<span class="tc-nav-ico">' + iconSvg(icon) + '</span>'
		+ '<span class="tc-nav-label">' + esc(label) + '</span>'
		+ (count ? '<span class="tc-nav-count">' + count + '</span>' : '')
		+ '</button>';
}

function navGroupItemHtml(group, activeGroupId) {
	var taskCount = openTaskCountForGroup(group.id, groupAreaIdOf(group));
	return '<button type="button" class="tc-nav-subitem' + (group.id === activeGroupId ? ' is-active' : '') + '" data-action="nav-group" data-group-id="' + esc(group.id) + '">'
		+ '<span class="tc-nav-sublabel">' + esc(group.name) + '</span>'
		+ (taskCount ? '<span class="tc-nav-subcount" title="' + taskCount + ' open task' + (taskCount === 1 ? '' : 's') + ' in this group">' + taskCount + '</span>' : '')
		+ '</button>';
}

function activeMainTabForView(view) {
	if (view === 'habits' || view === 'plan' || view === 'ideas' || view === 'notes' || view === 'settings') return view;
	return 'tasks';
}
function lastTaskViewFromState() {
	if (isTaskViewId(DB.ui.lastTaskView)) return DB.ui.lastTaskView;
	if (isTaskViewId(DB.ui.view)) return DB.ui.view;
	return 'focus';
}
function switchMainTab(tabId) {
	if (!DB) return;
	var targetView = '';
	if (tabId === 'tasks') targetView = lastTaskViewFromState();
	else if (tabId === 'habits' || tabId === 'plan' || tabId === 'ideas' || tabId === 'notes' || tabId === 'settings') targetView = tabId;
	if (!targetView) return;
	if (DB.ui.view !== targetView) navTo(targetView);
}
function renderMainTabs() {
	var host = el('tc-main-tabs');
	if (!host) return;
	var activeTab = activeMainTabForView(DB.ui.view);
	var pendingHabitCount = pendingHabitsForDate(todayIso()).length;
	host.innerHTML = MAIN_TABS.map(function (tab) {
		var isActive = tab.id === activeTab;
		var badge = (tab.id === 'habits' && pendingHabitCount) ? '<span class="tc-main-tab-badge" title="' + pendingHabitCount + ' habit' + (pendingHabitCount === 1 ? '' : 's') + ' still open today">' + pendingHabitCount + '</span>' : '';
		return '<button type="button" class="tc-main-tab' + (isActive ? ' is-active' : '') + '" role="tab" aria-selected="' + (isActive ? 'true' : 'false') + '" data-action="main-tab" data-tab="' + tab.id + '" data-view="' + tab.id + '">' + esc(tab.label) + badge + '</button>';
	}).join('');
}

function navAreaIsCollapsed(areaId) {
	return !!(DB && DB.ui && Array.isArray(DB.ui.collapsedAreas) && DB.ui.collapsedAreas.indexOf(areaId) !== -1);
}

function setAreaNavCollapsed(areaId, collapsed) {
	if (!DB || !DB.ui || !isAreaId(areaId)) return;
	var list = Array.isArray(DB.ui.collapsedAreas) ? DB.ui.collapsedAreas.slice() : [];
	var index = list.indexOf(areaId);
	if (collapsed && index === -1) list.push(areaId);
	else if (!collapsed && index !== -1) list.splice(index, 1);
	DB.ui.collapsedAreas = list;
	persistNavigationState();
	renderNav();
}

function toggleAreaNav(areaId) {
	if (!areaId) return;
	setAreaNavCollapsed(areaId, !navAreaIsCollapsed(areaId));
}

function toggleAllAreaNav() {
	if (!DB || !DB.ui) return;
	var collapsibleAreaIds = currentAreas().filter(function (area) { return appGroupsForArea(area.id).length > 0; }).map(function (area) { return area.id; });
	var allCollapsed = collapsibleAreaIds.length > 0 && collapsibleAreaIds.every(function (areaId) { return navAreaIsCollapsed(areaId); });
	DB.ui.collapsedAreas = allCollapsed ? [] : collapsibleAreaIds;
	persistNavigationState();
	renderNav();
}

function renderNav() {
	var host = el('tc-nav');
	if (!host) return;
	var counts = buildCounts();
	var activeView = DB.ui.view;
	var activeGroupId = (isAreaId(activeView) && DB.ui.groupFilter && DB.ui.groupFilter !== '__none__') ? DB.ui.groupFilter : '';
	var collapsibleAreas = currentAreas().filter(function (area) { return appGroupsForArea(area.id).length > 0; });
	var allCollapsed = collapsibleAreas.length > 0 && collapsibleAreas.every(function (area) { return navAreaIsCollapsed(area.id); });
	var html = '';
	html += navItemHtml('focus', 'Dashboard', 'compass', 0, activeView);
	html += navItemHtml('start', 'Where do I start?', 'play', 0, activeView);
	html += navItemHtml('all', 'All tasks', 'list', counts.open, activeView);
	html += '<div class="tc-nav-group tc-nav-group-row"><span class="tc-nav-group-label">Categories</span>'
		+ (collapsibleAreas.length ? '<button type="button" class="tc-nav-collapse-all" data-action="toggle-all-area-nav" aria-label="' + (allCollapsed ? 'Expand all category project groups' : 'Collapse all category project groups') + '" title="' + (allCollapsed ? 'Expand all project groups' : 'Collapse all project groups') + '">' + (allCollapsed ? 'Expand all' : 'Collapse all') + '</button>' : '')
		+ '</div>';
	currentAreas().forEach(function (area) {
		var groups = appGroupsForArea(area.id);
		var collapsed = groups.length > 0 && navAreaIsCollapsed(area.id);
		html += '<div class="tc-nav-cat' + (collapsed ? ' is-collapsed' : '') + '" data-nav-area="' + esc(area.id) + '">';
		if (groups.length) {
			html += '<div class="tc-nav-cat-row">'
				+ navItemHtml(area.id, area.label, area.icon, counts.area[area.id] || 0, activeView)
				+ '<button type="button" class="tc-nav-toggle" data-action="toggle-area-nav" data-area-id="' + esc(area.id) + '" aria-expanded="' + (collapsed ? 'false' : 'true') + '" aria-label="' + (collapsed ? 'Expand ' : 'Collapse ') + esc(area.label) + ' project groups" title="' + (collapsed ? 'Show project groups' : 'Hide project groups') + '">' + iconSvg('chevron') + '</button>'
				+ '</div>';
			if (!collapsed) {
				html += '<div class="tc-nav-children">';
				groups.forEach(function (group) { html += navGroupItemHtml(group, activeGroupId); });
				html += '</div>';
			}
		} else {
			html += navItemHtml(area.id, area.label, area.icon, counts.area[area.id] || 0, activeView);
		}
		html += '</div>';
	});
	html += navItemHtml('done', 'Done', 'check', counts.done, activeView);
	host.innerHTML = html;
}

function renderViews() {
	var view = DB.ui.view;
	try { document.body.classList.toggle('tc-viewing-apps', view === 'apps'); } catch (error) { /* ignore */ }
	var focusView = el('tc-view-focus');
	var startView = el('tc-view-start');
	var tasksView = el('tc-view-tasks');
	var doneView = el('tc-view-done');
	var planView = el('tc-view-plan');
	var ideasView = el('tc-view-ideas');
	var notesView = el('tc-view-notes');
	var settingsView = el('tc-view-settings');
	var habitsView = el('tc-view-habits');
	if (focusView) focusView.hidden = view !== 'focus';
	if (startView) startView.hidden = view !== 'start';
	if (tasksView) tasksView.hidden = !(view === 'all' || isAreaId(view));
	if (doneView) doneView.hidden = view !== 'done';
	if (planView) planView.hidden = view !== 'plan';
	if (ideasView) ideasView.hidden = view !== 'ideas';
	if (notesView) notesView.hidden = view !== 'notes';
	if (settingsView) settingsView.hidden = view !== 'settings';
	if (habitsView) habitsView.hidden = view !== 'habits';

	var activeTab = activeMainTabForView(view);
	var sidebar = el('tc-sidebar');
	if (sidebar) sidebar.hidden = activeTab !== 'tasks';
	var layout = el('tc-layout');
	if (layout && layout.classList) layout.classList.toggle('is-single', activeTab !== 'tasks');

	if (view === 'focus') renderFocusView();
	else if (view === 'start') renderStartView();
	else if (view === 'all' || isAreaId(view)) renderTasksView(view);
	else if (view === 'done') renderDoneView();
	else if (view === 'plan') renderPlanView();
	else if (view === 'ideas') renderIdeasView();
	else if (view === 'notes') renderNotesView();
	else if (view === 'habits') renderHabitsView();
	else if (view === 'settings') renderSettingsView();
}

function syncSidebarHeightCap() {
	try {
		var app = document.getElementById('app');
		var layout = el('tc-layout');
		if (!app || !layout || !layout.getBoundingClientRect || !app.style || typeof app.style.setProperty !== 'function') return;
		if (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 980px)').matches) {
			app.style.removeProperty('--tc-sidebar-top-offset');
			return;
		}
		var scrollTop = (typeof window !== 'undefined' && (window.pageYOffset || window.scrollY)) || 0;
		var layoutRect = layout.getBoundingClientRect();
		var layoutStyle = (typeof getComputedStyle === 'function') ? getComputedStyle(layout) : null;
		var layoutPaddingTop = layoutStyle ? (parseFloat(layoutStyle.paddingTop) || 0) : 16;
		var topOffset = Math.round((layoutRect.top + scrollTop + layoutPaddingTop) * 100) / 100;
		if (topOffset > 0) app.style.setProperty('--tc-sidebar-top-offset', topOffset + 'px');
		else app.style.removeProperty('--tc-sidebar-top-offset');
	} catch (error) { /* layout unavailable */ }
}

function renderAll() {
	if (!DB) return;
	renderHeader();
	renderStoreState();
	renderCapture();
	renderNav();
	renderMainTabs();
	renderViews();
	renderHabitBanner();
	renderDrawer();
	syncSidebarHeightCap();
	try { if (typeof tool.resize === 'function') tool.resize(); } catch (error) { /* not available */ }
}

/* ── Ideas and Notes ───────────────────────────────────────────────────── */

function textEntryConfig(kind) {
	return Object.prototype.hasOwnProperty.call(IDEA_NOTE_SECTIONS, kind) ? IDEA_NOTE_SECTIONS[kind] : null;
}
function textEntryById(kind, entryId) {
	var config = textEntryConfig(kind);
	if (!config || !DB || !Array.isArray(DB[config.key]) || !entryId) return null;
	for (var i = 0; i < DB[config.key].length; i++) if (DB[config.key][i].id === entryId) return DB[config.key][i];
	return null;
}
function textEntryDateLabel(isoTimestamp) {
	var parsed = new Date(isoTimestamp);
	if (!isoTimestamp || isNaN(parsed.getTime())) return '';
	return parsed.toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' });
}
function renderTextEntryList(kind) {
	var config = textEntryConfig(kind);
	if (!config || !DB) return;
	var listHost = el(config.listId);
	if (!listHost) return;
	if (_editingTextEntryKind === kind && _editingTextEntryId && !textEntryById(kind, _editingTextEntryId)) {
		_editingTextEntryKind = '';
		_editingTextEntryId = '';
	}
	var entries = Array.isArray(DB[config.key]) ? DB[config.key] : [];
	var canModify = !isReadOnly;
	var html = '';
	entries.forEach(function (entry) {
		var dateLabel = textEntryDateLabel(entry.createdAt);
		var isEditing = canModify && _editingTextEntryKind === kind && _editingTextEntryId === entry.id;
		if (isEditing) {
			html += '<article class="tc-memo-card is-editing">'
				+ '<textarea class="tc-input tc-memo-edit" id="tc-memo-edit-input" rows="4" maxlength="' + config.textMax + '">' + esc(entry.text) + '</textarea>'
				+ '<div class="tc-memo-card-foot">'
				+ (dateLabel ? '<span class="tc-memo-date">' + esc(dateLabel) + '</span>' : '')
				+ '<div class="tc-memo-card-actions">'
				+ '<button type="button" class="tc-btn tc-btn-primary tc-btn-sm" data-action="text-entry-save" data-entry-kind="' + kind + '" data-entry-id="' + esc(entry.id) + '">Save</button>'
				+ '<button type="button" class="tc-btn tc-btn-sm" data-action="text-entry-cancel" data-entry-kind="' + kind + '">Cancel</button>'
				+ '</div></div></article>';
			return;
		}
		html += '<article class="tc-memo-card">'
			+ '<div class="tc-memo-text">' + esc(entry.text) + '</div>'
			+ '<div class="tc-memo-card-foot">'
			+ (dateLabel ? '<span class="tc-memo-date">' + esc(dateLabel) + '</span>' : '')
			+ (canModify
				? '<div class="tc-memo-card-actions">'
					+ '<button type="button" class="tc-btn tc-btn-sm" data-action="text-entry-edit" data-entry-kind="' + kind + '" data-entry-id="' + esc(entry.id) + '">Edit</button>'
					+ '<button type="button" class="tc-btn tc-btn-sm tc-btn-danger-ghost" data-action="text-entry-delete" data-entry-kind="' + kind + '" data-entry-id="' + esc(entry.id) + '">Delete</button>'
					+ '</div>'
				: '')
			+ '</div></article>';
	});
	listHost.innerHTML = html;
}
function renderIdeasView() { renderTextEntryList('ideas'); }
function renderNotesView() { renderTextEntryList('notes'); }
function addTextEntryFromInput(kind) {
	if (isReadOnly) return;
	var config = textEntryConfig(kind);
	if (!config || !DB) return;
	var input = el(config.inputId);
	if (!input) return;
	cancelVoiceIfTargetIn([config.inputId]);
	var text = cleanText(input.value, config.textMax);
	if (!text) { if (input.focus) input.focus(); return; }
	if (!Array.isArray(DB[config.key])) DB[config.key] = [];
	if (DB[config.key].length >= config.limit) {
		notify('Only ' + config.limit + ' ' + config.noun + 's can be saved here - delete one first.', 'info');
		return;
	}
	var timestamp = nowIso();
	DB[config.key].unshift({ id: newId(config.idPrefix), text: text, createdAt: timestamp, updatedAt: timestamp });
	input.value = '';
	_editingTextEntryKind = '';
	_editingTextEntryId = '';
	persist();
	renderAll();
	var refreshedInput = el(config.inputId);
	if (refreshedInput && refreshedInput.focus) refreshedInput.focus();
}
function startTextEntryEdit(kind, entryId) {
	if (isReadOnly) return;
	var entry = textEntryById(kind, entryId);
	if (!entry) return;
	_editingTextEntryKind = kind;
	_editingTextEntryId = entryId;
	renderTextEntryList(kind);
	var editInput = el('tc-memo-edit-input');
	if (editInput && editInput.focus) editInput.focus();
}
function saveTextEntryEdit(kind, entryId) {
	if (isReadOnly) return;
	var config = textEntryConfig(kind);
	var entry = textEntryById(kind, entryId);
	if (!config || !entry) return;
	var editInput = el('tc-memo-edit-input');
	if (!editInput) return;
	var text = cleanText(editInput.value, config.textMax);
	if (!text) { if (editInput.focus) editInput.focus(); return; }
	entry.text = text;
	entry.updatedAt = nowIso();
	_editingTextEntryKind = '';
	_editingTextEntryId = '';
	persist();
	renderAll();
}
function cancelTextEntryEdit(kind) {
	if (!textEntryConfig(kind)) return;
	_editingTextEntryKind = '';
	_editingTextEntryId = '';
	renderTextEntryList(kind);
}
function deleteTextEntry(kind, entryId) {
	if (isReadOnly) return;
	var config = textEntryConfig(kind);
	if (!config || !DB) return;
	var entries = Array.isArray(DB[config.key]) ? DB[config.key] : [];
	var nextEntries = entries.filter(function (entry) { return entry.id !== entryId; });
	if (nextEntries.length === entries.length) return;
	DB[config.key] = nextEntries;
	if (_editingTextEntryKind === kind && _editingTextEntryId === entryId) {
		_editingTextEntryKind = '';
		_editingTextEntryId = '';
	}
	persist();
	renderAll();
	notify(config.noun.charAt(0).toUpperCase() + config.noun.slice(1) + ' deleted', 'info');
}

/* ── Habits - daily push and consistency monitor ──────────────────────── */

function habitIdExistsIn(database, habitId) {
	if (!habitId) return false;
	for (var i = 0; i < database.habits.length; i++) if (database.habits[i].id === habitId) return true;
	return false;
}
function normalizeHabit(rawHabit, database) {
	if (!rawHabit || typeof rawHabit !== 'object') return null;
	var title = cleanText(rawHabit.title, HABIT_TITLE_MAX).replace(/\s+/g, ' ');
	if (!title) return null;
	var areaId = areaIdExists(database, rawHabit.areaId) ? rawHabit.areaId : '';
	var groupId = '';
	if (areaId && rawHabit.groupId) {
		for (var i = 0; i < database.appGroups.length; i++) {
			var group = database.appGroups[i];
			if (group.id === rawHabit.groupId && group.areaId === areaId) groupId = group.id;
		}
	}
	var projectId = '';
	if (rawHabit.projectId) {
		for (var j = 0; j < database.projects.length; j++) {
			var project = database.projects[j];
			if (project.id === rawHabit.projectId && project.areaId === areaId) projectId = project.id;
		}
	}
	if (projectId) groupId = '';
	var scheduleDays = [];
	(Array.isArray(rawHabit.scheduleDays) ? rawHabit.scheduleDays : [0, 1, 2, 3, 4, 5, 6]).forEach(function (day) {
		var dayNumber = Number(day);
		if (dayNumber >= 0 && dayNumber <= 6 && Math.round(dayNumber) === dayNumber && scheduleDays.indexOf(dayNumber) === -1) scheduleDays.push(dayNumber);
	});
	if (!scheduleDays.length) scheduleDays = [0, 1, 2, 3, 4, 5, 6];
	scheduleDays.sort(function (a, b) { return a - b; });
	var isArchived = rawHabit.active === false || rawHabit.archived === true || !!rawHabit.archivedAt;
	var archivedAt = isArchived ? (cleanText(rawHabit.archivedAt, 40) || nowIso()) : '';
	var createdAt = cleanText(rawHabit.createdAt, 40) || nowIso();
	return {
		id: cleanText(rawHabit.id, 60) || newId('hab'),
		title: title,
		why: cleanText(rawHabit.why, HABIT_WHY_MAX).replace(/\s+/g, ' '),
		minimumAction: cleanText(rawHabit.minimumAction, HABIT_MINIMUM_MAX).replace(/\s+/g, ' '),
		cue: cleanText(rawHabit.cue, HABIT_CUE_MAX).replace(/\s+/g, ' '),
		areaId: areaId,
		groupId: groupId,
		projectId: projectId,
		scheduleDays: scheduleDays,
		active: !isArchived,
		archivedAt: archivedAt,
		createdAt: createdAt,
		updatedAt: cleanText(rawHabit.updatedAt, 40) || createdAt
	};
}
function normalizeHabits(rawHabits, database) {
	var habits = [];
	var seenIds = {};
	(Array.isArray(rawHabits) ? rawHabits : []).forEach(function (entry) {
		if (habits.length >= HABIT_LIMIT) return;
		var habit = normalizeHabit(entry, database);
		if (!habit) return;
		if (seenIds[habit.id]) habit.id = newId('hab');
		seenIds[habit.id] = true;
		habits.push(habit);
	});
	return habits;
}
function normalizeHabitLog(rawLog, database) {
	var result = {};
	if (!rawLog || typeof rawLog !== 'object' || Array.isArray(rawLog)) return result;
	database.habits.forEach(function (habit) {
		var rawMap = rawLog[habit.id];
		if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return;
		var dates = Object.keys(rawMap).filter(function (date) { return validIsoDate(date); }).sort().reverse();
		var map = {};
		dates.forEach(function (date) {
			if (Object.keys(map).length >= HABIT_LOG_DAY_LIMIT) return;
			var entry = rawMap[date];
			if (!entry || typeof entry !== 'object') return;
			var status = HABIT_STATUS_VALUES.indexOf(entry.status) !== -1 ? entry.status : '';
			if (!status) return;
			map[date] = { status: status, note: cleanText(entry.note, HABIT_NOTE_MAX).replace(/\s+/g, ' ') };
		});
		if (Object.keys(map).length) result[habit.id] = map;
	});
	return result;
}
function habitById(habitId) {
	if (!DB || !Array.isArray(DB.habits) || !habitId) return null;
	for (var i = 0; i < DB.habits.length; i++) if (DB.habits[i].id === habitId) return DB.habits[i];
	return null;
}
function habitLogFor(habitId) {
	if (!DB.habitLog || typeof DB.habitLog !== 'object' || Array.isArray(DB.habitLog)) DB.habitLog = {};
	if (!DB.habitLog[habitId] || typeof DB.habitLog[habitId] !== 'object' || Array.isArray(DB.habitLog[habitId])) DB.habitLog[habitId] = {};
	return DB.habitLog[habitId];
}
function habitLogEntryFor(habitId, isoDate) {
	if (!DB || !DB.habitLog || !habitId || !validIsoDate(isoDate)) return null;
	var map = DB.habitLog[habitId];
	if (!map || typeof map !== 'object') return null;
	var entry = map[isoDate];
	if (!entry || typeof entry !== 'object' || HABIT_STATUS_VALUES.indexOf(entry.status) === -1) return null;
	return entry;
}
function habitWeekdayForIsoDate(isoDate) {
	var parsed = parseIsoDate(isoDate);
	return parsed ? parsed.getDay() : -1;
}
function habitScheduledOnDate(habit, isoDate) {
	if (!habit || !Array.isArray(habit.scheduleDays)) return false;
	var day = habitWeekdayForIsoDate(isoDate);
	return day >= 0 && habit.scheduleDays.indexOf(day) !== -1;
}
function habitCreatedIsoDate(habit) {
	if (!habit || !habit.createdAt) return '';
	var parsed = new Date(habit.createdAt);
	if (isNaN(parsed.getTime())) return '';
	return toIsoDate(parsed);
}
function habitScheduleLabel(habit) {
	var days = (habit && Array.isArray(habit.scheduleDays)) ? habit.scheduleDays.slice().sort(function (a, b) { return a - b; }) : [];
	if (days.length === 7) return 'Every day';
	if (days.join(',') === '1,2,3,4,5') return 'Weekdays';
	if (days.join(',') === '0,6') return 'Weekends';
	var labels = [];
	HABIT_DAY_ORDER.forEach(function (day) { if (days.indexOf(day) !== -1) labels.push(HABIT_DAY_NAMES[day]); });
	return labels.length ? labels.join(', ') : 'No days';
}
function projectGroupIdForHabit(habit) {
	if (!habit) return '';
	var project = habit.projectId ? projectById(habit.projectId) : null;
	if (project && projectAreaIdOf(project) === habit.areaId) return project.groupId || '';
	var group = (habit.areaId && habit.groupId) ? appGroupInArea(habit.groupId, habit.areaId) : null;
	return group ? group.id : '';
}
function habitScopeChipsHtml(habit) {
	if (!habit || !habit.areaId || !isAreaId(habit.areaId)) return '';
	var html = '<span class="tc-area-badge tc-area-' + esc(habit.areaId) + '">' + esc(areaLabel(habit.areaId)) + '</span>';
	var projectName = habit.projectId ? projectNameOf(habit.projectId) : '';
	if (projectName) {
		html += '<span class="tc-chip" title="Project">' + esc(projectName) + '</span>';
	} else if (habit.groupId) {
		var group = appGroupInArea(habit.groupId, habit.areaId);
		if (group) html += '<span class="tc-chip" title="Project group">' + esc(group.name) + '</span>';
	}
	return html;
}
function habitStatsFor(habit, endDate) {
	var today = validIsoDate(endDate) ? endDate : todayIso();
	var log = (DB && DB.habitLog && DB.habitLog[habit.id] && typeof DB.habitLog[habit.id] === 'object') ? DB.habitLog[habit.id] : {};
	var createdDate = habitCreatedIsoDate(habit);
	var earliest = addDaysIso(today, -(HABIT_LOG_DAY_LIMIT - 1));
	var startDate = (createdDate && createdDate > earliest) ? createdDate : earliest;
	if (startDate > today) startDate = today;
	var currentStreak = 0;
	var cursor = today;
	var guard = 0;
	while (guard++ < HABIT_LOG_DAY_LIMIT && cursor >= startDate) {
		if (habitScheduledOnDate(habit, cursor)) {
			var currentEntry = log[cursor];
			if (!currentEntry) {
				if (cursor !== today) break;
			} else if (currentEntry.status === 'done' || currentEntry.status === 'minimum') {
				currentStreak++;
			} else if (currentEntry.status === 'rest') {
				/* Rest days are excused and do not break the streak. */
			} else {
				break;
			}
		}
		cursor = addDaysIso(cursor, -1);
	}
	var bestStreak = 0;
	var runningStreak = 0;
	var scheduled30 = 0;
	var maintained30 = 0;
	var done30 = 0;
	var minimum30 = 0;
	var skipped30 = 0;
	var rest30 = 0;
	var cutoff30 = addDaysIso(today, -29);
	var scanDate = startDate;
	var scanGuard = 0;
	while (scanDate <= today && scanGuard++ < HABIT_LOG_DAY_LIMIT) {
		if (habitScheduledOnDate(habit, scanDate)) {
			var scanEntry = log[scanDate];
			if (scanEntry && (scanEntry.status === 'done' || scanEntry.status === 'minimum')) {
				runningStreak++;
				if (runningStreak > bestStreak) bestStreak = runningStreak;
			} else if (scanEntry && scanEntry.status === 'rest') {
				/* Excused. */
			} else {
				runningStreak = 0;
			}
			if (scanDate >= cutoff30) {
				scheduled30++;
				if (scanEntry && (scanEntry.status === 'done' || scanEntry.status === 'minimum')) maintained30++;
			}
		}
		scanDate = addDaysIso(scanDate, 1);
	}
	Object.keys(log).forEach(function (date) {
		if (date < cutoff30 || date > today) return;
		var entry = log[date];
		if (!entry || HABIT_STATUS_VALUES.indexOf(entry.status) === -1) return;
		if (entry.status === 'done') done30++;
		else if (entry.status === 'minimum') minimum30++;
		else if (entry.status === 'skipped') skipped30++;
		else if (entry.status === 'rest') rest30++;
	});
	return {
		currentStreak: currentStreak,
		bestStreak: bestStreak,
		scheduled30: scheduled30,
		maintained30: maintained30,
		rate30: scheduled30 ? Math.round((maintained30 / scheduled30) * 100) : 0,
		done30: done30,
		minimum30: minimum30,
		skipped30: skipped30,
		rest30: rest30
	};
}
function scheduledHabitsForDate(isoDate) {
	if (!DB || !Array.isArray(DB.habits)) return [];
	return DB.habits.filter(function (habit) { return habit.active && habitScheduledOnDate(habit, isoDate); });
}
function pendingHabitsForDate(isoDate) {
	return scheduledHabitsForDate(isoDate).filter(function (habit) {
		var entry = habitLogEntryFor(habit.id, isoDate);
		return !entry || HABIT_STATUS_VALUES.indexOf(entry.status) === -1;
	});
}
function cleanupEmptyHabitLog(habitId) {
	if (!DB || !DB.habitLog || !DB.habitLog[habitId]) return;
	if (!Object.keys(DB.habitLog[habitId]).length) delete DB.habitLog[habitId];
}
function setHabitCheckinStatus(habitId, isoDate, status) {
	if (isReadOnly) return;
	var habit = habitById(habitId);
	if (!habit || !validIsoDate(isoDate)) return;
	if (status && HABIT_STATUS_VALUES.indexOf(status) === -1) return;
	var log = habitLogFor(habitId);
	var existing = log[isoDate];
	if (!status) {
		if (existing) delete log[isoDate];
		cleanupEmptyHabitLog(habitId);
	} else if (existing) {
		existing.status = status;
		if (typeof existing.note !== 'string') existing.note = '';
	} else {
		log[isoDate] = { status: status, note: '' };
	}
	habit.updatedAt = nowIso();
	persist();
	renderAll();
}
function setHabitCheckinNote(habitId, isoDate, rawNote) {
	if (isReadOnly) return;
	var habit = habitById(habitId);
	if (!habit || !validIsoDate(isoDate)) return;
	var log = DB && DB.habitLog ? DB.habitLog[habitId] : null;
	if (!log || !log[isoDate]) return;
	var nextNote = cleanText(rawNote, HABIT_NOTE_MAX).replace(/\s+/g, ' ');
	if ((log[isoDate].note || '') === nextNote) return;
	log[isoDate].note = nextNote;
	habit.updatedAt = nowIso();
	persist();
}
function emptyHabitDraft() {
	return { title: '', why: '', minimumAction: '', cue: '', areaId: '', groupId: '', projectName: '', scheduleDays: [0, 1, 2, 3, 4, 5, 6] };
}
function habitDraftFromHabit(habit) {
	var scheduleDays = Array.isArray(habit.scheduleDays) ? habit.scheduleDays.slice() : [0, 1, 2, 3, 4, 5, 6];
	return {
		title: habit.title || '',
		why: habit.why || '',
		minimumAction: habit.minimumAction || '',
		cue: habit.cue || '',
		areaId: habit.areaId || '',
		groupId: projectGroupIdForHabit(habit),
		projectName: habit.projectId ? projectNameOf(habit.projectId) : '',
		scheduleDays: scheduleDays
	};
}
function startHabitForm(habitId) {
	if (isReadOnly) return;
	var habit = habitId ? habitById(habitId) : null;
	_habitEditingId = habit ? habit.id : '';
	_habitDraft = habit ? habitDraftFromHabit(habit) : emptyHabitDraft();
	_habitFormOpen = true;
	renderHabitsView();
	try { window.scrollTo(0, 0); } catch (error) { /* ignore */ }
}
function cancelHabitForm() {
	_habitFormOpen = false;
	_habitEditingId = '';
	_habitDraft = null;
	renderHabitsView();
}
function saveHabitFromForm() {
	if (isReadOnly || !_habitFormOpen || !_habitDraft) return;
	var title = cleanText(_habitDraft.title, HABIT_TITLE_MAX).replace(/\s+/g, ' ');
	if (!title) { notify('Give the habit a name', 'warning'); return; }
	var why = cleanText(_habitDraft.why, HABIT_WHY_MAX).replace(/\s+/g, ' ');
	var minimumAction = cleanText(_habitDraft.minimumAction, HABIT_MINIMUM_MAX).replace(/\s+/g, ' ');
	var cue = cleanText(_habitDraft.cue, HABIT_CUE_MAX).replace(/\s+/g, ' ');
	var scheduleDays = [];
	(_habitDraft.scheduleDays || []).forEach(function (day) {
		var dayNumber = Number(day);
		if (dayNumber >= 0 && dayNumber <= 6 && Math.round(dayNumber) === dayNumber && scheduleDays.indexOf(dayNumber) === -1) scheduleDays.push(dayNumber);
	});
	scheduleDays.sort(function (a, b) { return a - b; });
	if (!scheduleDays.length) { notify('Pick at least one day for this habit', 'warning'); return; }
	var areaId = isAreaId(_habitDraft.areaId) ? _habitDraft.areaId : '';
	var typedProjectName = cleanText(_habitDraft.projectName, 80).replace(/\s+/g, ' ');
	if (typedProjectName && !areaId) { notify('Choose a category before adding a project', 'warning'); return; }
	var projectId = '';
	var groupId = '';
	if (areaId && typedProjectName) {
		var existingProject = findProjectByNameInArea(typedProjectName, areaId);
		if (existingProject) {
			projectId = existingProject.id;
		} else {
			var projectCountBefore = DB.projects.length;
			projectId = findOrCreateProject(typedProjectName, areaId);
			var createdProject = DB.projects.length > projectCountBefore ? projectById(projectId) : null;
			var desiredGroup = _habitDraft.groupId ? appGroupInArea(_habitDraft.groupId, areaId) : null;
			if (createdProject && desiredGroup && !createdProject.groupId) createdProject.groupId = desiredGroup.id;
		}
		groupId = '';
	} else if (areaId && _habitDraft.groupId) {
		var chosenGroup = appGroupInArea(_habitDraft.groupId, areaId);
		groupId = chosenGroup ? chosenGroup.id : '';
	}
	if (_habitEditingId) {
		var existingHabit = habitById(_habitEditingId);
		if (!existingHabit) { notify('That habit no longer exists', 'warning'); cancelHabitForm(); return; }
		existingHabit.title = title;
		existingHabit.why = why;
		existingHabit.minimumAction = minimumAction;
		existingHabit.cue = cue;
		existingHabit.areaId = areaId;
		existingHabit.groupId = groupId;
		existingHabit.projectId = projectId;
		existingHabit.scheduleDays = scheduleDays;
		existingHabit.updatedAt = nowIso();
		notify('Habit saved', 'success');
	} else {
		if (DB.habits.length >= HABIT_LIMIT) { notify('You can keep up to ' + HABIT_LIMIT + ' habits. Archive one to add another.', 'warning'); return; }
		DB.habits.push({
			id: newId('hab'),
			title: title,
			why: why,
			minimumAction: minimumAction,
			cue: cue,
			areaId: areaId,
			groupId: groupId,
			projectId: projectId,
			scheduleDays: scheduleDays,
			active: true,
			archivedAt: '',
			createdAt: nowIso(),
			updatedAt: nowIso()
		});
		notify('Habit added', 'success');
	}
	_habitFormOpen = false;
	_habitEditingId = '';
	_habitDraft = null;
	persist();
	renderAll();
}
function toggleHabitArchived(habitId, shouldArchive) {
	if (isReadOnly) return;
	var habit = habitById(habitId);
	if (!habit) return;
	habit.active = !shouldArchive;
	habit.archivedAt = shouldArchive ? nowIso() : '';
	habit.updatedAt = nowIso();
	if (shouldArchive && _habitEditingId === habitId) {
		_habitFormOpen = false;
		_habitEditingId = '';
		_habitDraft = null;
	}
	persist();
	renderAll();
	notify(shouldArchive ? 'Habit archived - history stays here' : 'Habit restored', 'success');
}
function deleteHabit(habitId) {
	if (isReadOnly) return;
	var habit = habitById(habitId);
	if (!habit) return;
	DB.habits = DB.habits.filter(function (entry) { return entry.id !== habitId; });
	if (DB.habitLog) delete DB.habitLog[habitId];
	if (_habitEditingId === habitId) {
		_habitFormOpen = false;
		_habitEditingId = '';
		_habitDraft = null;
	}
	persist();
	renderAll();
	notify('Habit deleted', 'info');
}
function dismissHabitBanner() {
	if (!DB) return;
	DB.ui.habitBannerDismissedDate = todayIso();
	persistNavigationState();
	renderHabitBanner();
	renderMainTabs();
}
function addHabitStarter(starterKey) {
	if (isReadOnly) return;
	var starter = Object.prototype.hasOwnProperty.call(HABIT_STARTERS, starterKey) ? HABIT_STARTERS[starterKey] : null;
	if (!starter) return;
	if (DB.habits.length >= HABIT_LIMIT) { notify('You can keep up to ' + HABIT_LIMIT + ' habits. Archive one to add another.', 'warning'); return; }
	var titleKey = starter.title.toLowerCase();
	var alreadyExists = DB.habits.some(function (habit) { return habit.title.toLowerCase() === titleKey; });
	if (alreadyExists) { notify('That starter habit is already in your list', 'info'); return; }
	DB.habits.push({
		id: newId('hab'),
		title: starter.title,
		why: starter.why,
		minimumAction: starter.minimumAction,
		cue: starter.cue,
		areaId: isAreaId(starter.areaId) ? starter.areaId : '',
		groupId: '',
		projectId: '',
		scheduleDays: starter.scheduleDays.slice(),
		active: true,
		archivedAt: '',
		createdAt: nowIso(),
		updatedAt: nowIso()
	});
	persist();
	renderAll();
	notify('Starter habit added - edit it if you like', 'success');
}
function renderHabitFormHtml() {
	if (!_habitFormOpen || !_habitDraft) return '';
	var draft = _habitDraft;
	var scopeState = {
		fieldAttr: 'data-habit-scope-field',
		areaId: draft.areaId,
		groupId: draft.groupId,
		projectName: draft.projectName,
		allowEmptyArea: true,
		projectListId: 'tc-habit-project-options',
		personListId: ''
	};
	var dayCheckboxes = HABIT_DAY_ORDER.map(function (day) {
		return '<label class="tc-check-line tc-habit-day-check"><input type="checkbox" data-habit-day="' + day + '"' + (draft.scheduleDays.indexOf(day) !== -1 ? ' checked' : '') + '> <span>' + HABIT_DAY_NAMES[day] + '</span></label>';
	}).join('');
	return '<section class="tc-card tc-habit-form">'
		+ '<div class="tc-card-head"><h2 class="tc-card-title">' + (_habitEditingId ? 'Edit habit' : 'New habit') + '</h2></div>'
		+ '<div class="tc-habit-form-grid">'
		+ '<label class="tc-field"><span class="tc-field-label">Habit name</span><input type="text" class="tc-input" data-habit-field="title" maxlength="' + HABIT_TITLE_MAX + '" value="' + esc(draft.title) + '" placeholder="e.g. Daily marketing minimum"></label>'
		+ '<label class="tc-field"><span class="tc-field-label">Why (optional)</span><input type="text" class="tc-input" data-habit-field="why" maxlength="' + HABIT_WHY_MAX + '" value="' + esc(draft.why) + '" placeholder="Why this matters"></label>'
		+ '<label class="tc-field"><span class="tc-field-label">Minimum action (optional)</span><input type="text" class="tc-input" data-habit-field="minimumAction" maxlength="' + HABIT_MINIMUM_MAX + '" value="' + esc(draft.minimumAction) + '" placeholder="The smallest version that still counts"></label>'
		+ '<label class="tc-field"><span class="tc-field-label">Cue (optional)</span><input type="text" class="tc-input" data-habit-field="cue" maxlength="' + HABIT_CUE_MAX + '" value="' + esc(draft.cue) + '" placeholder="When or where you will do it"></label>'
		+ '</div>'
		+ '<div class="tc-habit-form-section"><div class="tc-habit-form-section-title">Scope (optional)</div><div class="tc-habit-scope-grid">' + renderTaskScopeFieldsHtml(['area', 'groupId', 'projectName'], scopeState) + '</div>' + renderTaskScopeDatalistsHtml(scopeState) + '</div>'
		+ '<div class="tc-habit-form-section"><div class="tc-habit-form-section-title">Days</div><div class="tc-habit-days">' + dayCheckboxes + '</div></div>'
		+ '<div class="tc-habit-form-actions"><button type="button" class="tc-btn tc-btn-primary" data-action="habit-save">' + (_habitEditingId ? 'Save habit' : 'Add habit') + '</button><button type="button" class="tc-btn" data-action="habit-cancel">Cancel</button></div>'
		+ '</section>';
}
function habitTodayNoteHtml(habit, date, entry) {
	if (isReadOnly) return entry && entry.note ? '<div class="tc-habit-note-text">' + esc(entry.note) + '</div>' : '';
	return '<input type="text" class="tc-input tc-habit-today-note" data-habit-today-note="1" data-habit-id="' + esc(habit.id) + '" data-habit-date="' + esc(date) + '" maxlength="' + HABIT_NOTE_MAX + '" value="' + esc(entry ? entry.note || '' : '') + '" placeholder="' + (entry ? 'One-line note (optional)' : 'Pick a status first to add a note') + '"' + (entry ? '' : ' disabled') + '>';
}
function renderHabitTodayRowHtml(habit, isoDate) {
	var date = validIsoDate(isoDate) ? isoDate : todayIso();
	var entry = habitLogEntryFor(habit.id, date);
	var status = entry ? entry.status : '';
	var stats = habitStatsFor(habit, date);
	var actions = '';
	if (isReadOnly) {
		actions = '<span class="tc-habit-status-label">' + esc(status ? HABIT_STATUS_LABELS[status] : 'Open') + '</span>';
	} else {
		actions = HABIT_STATUS_VALUES.map(function (value) {
			return '<button type="button" class="tc-btn tc-btn-sm tc-habit-action' + (status === value ? ' is-active' : '') + '" data-action="habit-checkin" data-habit-id="' + esc(habit.id) + '" data-habit-date="' + esc(date) + '" data-status="' + value + '" aria-pressed="' + (status === value ? 'true' : 'false') + '">' + esc(HABIT_STATUS_LABELS[value]) + '</button>';
		}).join('');
	}
	return '<div class="tc-habit-row' + (status ? ' is-' + status : '') + '" data-habit-row="' + esc(habit.id) + '">'
		+ '<div class="tc-habit-row-main">'
		+ '<div class="tc-habit-row-title-line"><span class="tc-habit-streak-pill" title="Current streak">' + stats.currentStreak + '-day streak</span><strong class="tc-habit-row-title">' + esc(habit.title) + '</strong>' + habitScopeChipsHtml(habit) + '</div>'
		+ (habit.minimumAction ? '<div class="tc-habit-row-minimum"><span class="tc-habit-mini-label">Minimum</span> ' + esc(habit.minimumAction) + '</div>' : '')
		+ (habit.cue ? '<div class="tc-habit-row-cue"><span class="tc-habit-mini-label">Cue</span> ' + esc(habit.cue) + '</div>' : '')
		+ '<div class="tc-habit-row-meta">' + esc(habitScheduleLabel(habit)) + ' · ' + (entry ? 'Logged ' + esc(HABIT_STATUS_LABELS[status]) : 'Not logged yet') + '</div>'
		+ '</div>'
		+ '<div class="tc-habit-row-actions">' + actions + '</div>'
		+ '<div class="tc-habit-row-note">' + habitTodayNoteHtml(habit, date, entry) + '</div>'
		+ '</div>';
}
function renderHabitTodayCardHtml(scheduledHabits, options) {
	if (!scheduledHabits || !scheduledHabits.length) return '';
	options = options || {};
	var date = todayIso();
	var doneCount = 0;
	scheduledHabits.forEach(function (habit) {
		var entry = habitLogEntryFor(habit.id, date);
		if (entry && (entry.status === 'done' || entry.status === 'minimum')) doneCount++;
	});
	var pendingCount = scheduledHabits.filter(function (habit) {
		var entry = habitLogEntryFor(habit.id, date);
		return !entry || HABIT_STATUS_VALUES.indexOf(entry.status) === -1;
	}).length;
	var rows = scheduledHabits.map(function (habit) { return renderHabitTodayRowHtml(habit, date); }).join('');
	return '<section class="tc-card tc-habits-today-card' + (DB.ui.habitFirstMode ? ' is-first' : '') + (options.compact ? ' is-compact' : '') + '">'
		+ '<div class="tc-card-head tc-habits-today-head"><div><h2 class="tc-card-title">Today\'s habits</h2>'
		+ '<p class="tc-habits-today-sub">' + doneCount + ' of ' + scheduledHabits.length + ' done · ' + (pendingCount ? pendingCount + ' open' : 'all clear') + '</p></div>'
		+ (DB.ui.habitFirstMode ? '<span class="tc-chip tc-habit-first-chip">Habit-first</span>' : '')
		+ '</div>'
		+ '<div class="tc-habit-rows">' + rows + '</div>'
		+ '</section>';
}
function habitStripStatusForDate(habit, date, log) {
	var entry = log[date];
	if (entry && HABIT_STATUS_VALUES.indexOf(entry.status) !== -1) return entry.status;
	return habitScheduledOnDate(habit, date) ? 'none' : 'off';
}
function renderHabitStripHtml(habit, dayCount, statsLog) {
	var today = todayIso();
	var log = statsLog || ((DB && DB.habitLog && DB.habitLog[habit.id]) ? DB.habitLog[habit.id] : {});
	var stripCountClass = dayCount === 30 ? 'tc-habit-strip-30' : 'tc-habit-strip-7';
	var html = '<div class="tc-habit-strip ' + stripCountClass + '" aria-label="Last ' + dayCount + ' days">';
	for (var offset = dayCount - 1; offset >= 0; offset--) {
		var date = addDaysIso(today, -offset);
		var statusKey = habitStripStatusForDate(habit, date, log);
		var dayClass = HABIT_DAY_CLASSES[statusKey] || HABIT_DAY_CLASSES.none;
		var statusLabel = statusKey === 'off' ? 'Off day' : (statusKey === 'none' ? 'Not logged' : HABIT_STATUS_LABELS[statusKey]);
		html += '<span class="tc-habit-day ' + dayClass + '" title="' + esc(shortDate(date) + ' - ' + statusLabel) + '"></span>';
	}
	html += '</div>';
	return html;
}
function renderHabitHistoryRowsHtml(habit) {
	var today = todayIso();
	var html = '<div class="tc-habit-history-list">';
	for (var offset = 0; offset < 7; offset++) {
		var date = addDaysIso(today, -offset);
		var entry = habitLogEntryFor(habit.id, date);
		var scheduled = habitScheduledOnDate(habit, date);
		var statusValue = entry ? entry.status : '';
		var selectOptions = '<option value="">Not logged</option>' + HABIT_STATUS_VALUES.map(function (value) {
			return '<option value="' + value + '"' + (statusValue === value ? ' selected' : '') + '>' + esc(HABIT_STATUS_LABELS[value]) + '</option>';
		}).join('');
		html += '<div class="tc-habit-history-row">'
			+ '<div class="tc-habit-history-date"><span class="tc-habit-history-day">' + esc(fullShortDate(date)) + '</span>' + (scheduled ? '' : '<span class="tc-habit-off-tag">Off day</span>') + '</div>'
			+ '<select class="tc-input tc-habit-history-select" data-habit-history-status="1" data-habit-id="' + esc(habit.id) + '" data-habit-date="' + esc(date) + '"' + (isReadOnly ? ' disabled' : '') + '>' + selectOptions + '</select>'
			+ '<input type="text" class="tc-input tc-habit-history-note" data-habit-history-note="1" data-habit-id="' + esc(habit.id) + '" data-habit-date="' + esc(date) + '" maxlength="' + HABIT_NOTE_MAX + '" value="' + esc(entry ? entry.note || '' : '') + '" placeholder="One-line note"' + (isReadOnly || !entry ? ' disabled' : '') + '>'
			+ '</div>';
	}
	html += '</div>';
	return html;
}
function renderHabitMonitorCardHtml(habit) {
	var stats = habitStatsFor(habit, todayIso());
	var log = (DB && DB.habitLog && DB.habitLog[habit.id]) ? DB.habitLog[habit.id] : {};
	var rateText = stats.scheduled30 ? stats.maintained30 + '/' + stats.scheduled30 + ' (' + stats.rate30 + '%)' : 'No scheduled days yet';
	var detailsOpen = !!_openHabitMonitor[habit.id];
	return '<section class="tc-card tc-habit-card" data-habit-card="' + esc(habit.id) + '">'
		+ '<div class="tc-habit-card-head">'
		+ '<div class="tc-habit-card-title-wrap"><h3 class="tc-habit-card-title">' + esc(habit.title) + '</h3>'
		+ '<div class="tc-habit-card-meta">' + habitScopeChipsHtml(habit) + '<span class="tc-habit-meta-text">' + esc(habitScheduleLabel(habit)) + '</span></div></div>'
		+ '<div class="tc-habit-card-actions">'
		+ (isReadOnly ? '' : '<button type="button" class="tc-btn tc-btn-sm" data-action="habit-edit" data-habit-id="' + esc(habit.id) + '">Edit</button>')
		+ (isReadOnly ? '' : '<button type="button" class="tc-btn tc-btn-sm" data-action="habit-archive" data-habit-id="' + esc(habit.id) + '">Archive</button>')
		+ (isReadOnly ? '' : '<button type="button" class="tc-btn tc-btn-sm" data-action="habit-delete" data-habit-id="' + esc(habit.id) + '">Delete</button>')
		+ '</div></div>'
		+ '<div class="tc-habit-stats-line"><span class="tc-habit-stat-strong">' + stats.currentStreak + '-day streak</span><span class="tc-habit-stat-item">Best ' + stats.bestStreak + '</span><span class="tc-habit-stat-item">Last 30 days ' + esc(rateText) + '</span><span class="tc-habit-stat-item">Done ' + stats.done30 + '</span><span class="tc-habit-stat-item">Minimum ' + stats.minimum30 + '</span><span class="tc-habit-stat-item">Skipped ' + stats.skipped30 + '</span><span class="tc-habit-stat-item">Rest ' + stats.rest30 + '</span></div>'
		+ '<div class="tc-habit-strip-block"><div class="tc-habit-strip-label">Last 7 days</div>' + renderHabitStripHtml(habit, 7, log) + '</div>'
		+ '<div class="tc-habit-strip-block"><div class="tc-habit-strip-label">Last 30 days</div>' + renderHabitStripHtml(habit, 30, log) + '</div>'
		+ (habit.why ? '<p class="tc-habit-why">' + esc(habit.why) + '</p>' : '')
		+ '<details class="tc-habit-history" data-habit-details="' + esc(habit.id) + '"' + (detailsOpen ? ' open' : '') + '><summary class="tc-habit-history-summary">History - last 7 days</summary>' + renderHabitHistoryRowsHtml(habit) + '</details>'
		+ '</section>';
}
function renderHabitArchivedCardHtml(habit) {
	return '<section class="tc-card tc-habit-card is-archived" data-habit-card="' + esc(habit.id) + '">'
		+ '<div class="tc-habit-card-head">'
		+ '<div class="tc-habit-card-title-wrap"><h3 class="tc-habit-card-title">' + esc(habit.title) + '</h3><div class="tc-habit-card-meta">' + habitScopeChipsHtml(habit) + '<span class="tc-habit-meta-text">' + esc(habitScheduleLabel(habit)) + ' · Archived - history stays here</span></div></div>'
		+ '<div class="tc-habit-card-actions">'
		+ (isReadOnly ? '' : '<button type="button" class="tc-btn tc-btn-sm" data-action="habit-unarchive" data-habit-id="' + esc(habit.id) + '">Restore</button>')
		+ (isReadOnly ? '' : '<button type="button" class="tc-btn tc-btn-sm" data-action="habit-delete" data-habit-id="' + esc(habit.id) + '">Delete</button>')
		+ '</div></div>'
		+ '</section>';
}
function renderTodayHabitsCard() {
	var host = el('tc-today-habits');
	if (!host) return;
	var scheduled = scheduledHabitsForDate(todayIso());
	if (!scheduled.length) {
		host.hidden = true;
		host.innerHTML = '';
		return;
	}
	host.hidden = false;
	host.innerHTML = renderHabitTodayCardHtml(scheduled, { compact: true });
}
function renderHabitBanner() {
	var host = el('tc-habit-first-banner');
	if (!host || !DB) return;
	var todayDate = todayIso();
	if (isReadOnly || DB.ui.view === 'habits') {
		host.hidden = true;
		host.innerHTML = '';
		syncSidebarHeightCap();
		return;
	}
	if (DB.ui.habitBannerDismissedDate === todayDate) {
		host.hidden = true;
		host.innerHTML = '';
		syncSidebarHeightCap();
		return;
	}
	var pending = pendingHabitsForDate(todayDate);
	if (!pending.length) {
		host.hidden = true;
		host.innerHTML = '';
		syncSidebarHeightCap();
		return;
	}
	var pendingNames = pending.slice(0, 2).map(function (habit) { return habit.title; }).join(', ');
	if (pending.length > 2) pendingNames += ' and ' + (pending.length - 2) + ' more';
	var message = DB.ui.habitFirstMode
		? 'Habit-first: ' + pending.length + ' habit' + (pending.length === 1 ? '' : 's') + ' still open today - ' + pendingNames + '.'
		: 'Today\'s habits still open (' + pending.length + '): ' + pendingNames + '.';
	host.hidden = false;
	host.innerHTML = '<div class="tc-habit-banner">'
		+ '<span class="tc-habit-banner-text">' + esc(message) + '</span>'
		+ '<span class="tc-habit-banner-actions">'
		+ '<button type="button" class="tc-btn tc-btn-sm tc-btn-primary" data-action="habit-banner-open">Open habits</button>'
		+ '<button type="button" class="tc-btn tc-btn-sm" data-action="habit-banner-dismiss">Dismiss today</button>'
		+ '</span></div>';
	syncSidebarHeightCap();
}
function renderHabitsView() {
	if (!DB) return;
	var sub = el('tc-habits-sub');
	var activeHabits = DB.habits.filter(function (habit) { return habit.active; });
	var archivedHabits = DB.habits.filter(function (habit) { return !habit.active; });
	if (sub) {
		sub.textContent = DB.habits.length
			? activeHabits.length + ' active habit' + (activeHabits.length === 1 ? '' : 's') + ' · ' + pendingHabitsForDate(todayIso()).length + ' open today'
			: 'Daily push and consistency monitor - small daily habits that keep important work moving.';
	}
	var newButton = el('tc-habit-new');
	if (newButton) newButton.hidden = isReadOnly;
	var firstToggle = el('tc-habit-first-mode');
	if (firstToggle) {
		firstToggle.checked = !!DB.ui.habitFirstMode;
		firstToggle.disabled = isReadOnly;
	}
	var firstToggleLabel = el('tc-habit-first-toggle');
	if (firstToggleLabel) firstToggleLabel.hidden = isReadOnly;
	var formHost = el('tc-habit-form-host');
	if (formHost) formHost.innerHTML = renderHabitFormHtml();
	var todayHost = el('tc-habits-today');
	if (todayHost) {
		var scheduledToday = scheduledHabitsForDate(todayIso());
		if (!DB.habits.length) {
			todayHost.innerHTML = '<section class="tc-card tc-habits-empty"><h2 class="tc-card-title">Today\'s habits</h2><p class="tc-hint">No habits yet. Add a habit or pick a starter below to start a daily push.</p></section>';
		} else if (!scheduledToday.length) {
			todayHost.innerHTML = '<section class="tc-card tc-habits-empty"><h2 class="tc-card-title">Today\'s habits</h2><p class="tc-hint">Nothing scheduled today. Rest is part of the plan.</p></section>';
		} else {
			todayHost.innerHTML = renderHabitTodayCardHtml(scheduledToday, { compact: false });
		}
	}
	var monitorHost = el('tc-habits-monitor');
	if (monitorHost) {
		var monitorHtml = '';
		if (activeHabits.length) {
			monitorHtml = '<div class="tc-habits-monitor-head"><h2 class="tc-habits-monitor-title">Monitor</h2><p class="tc-hint">Streaks, last 30 days rate, and a 7-day history you can correct.</p></div>'
				+ activeHabits.map(renderHabitMonitorCardHtml).join('');
		}
		monitorHost.innerHTML = monitorHtml;
	}
	var archivedHost = el('tc-habits-archived');
	if (archivedHost) {
		archivedHost.innerHTML = archivedHabits.length
			? '<div class="tc-habits-monitor-head"><h2 class="tc-habits-monitor-title">Archived habits</h2><p class="tc-hint">History stays here if you restore a habit.</p></div>' + archivedHabits.map(renderHabitArchivedCardHtml).join('')
			: '';
	}
	var startersHost = el('tc-habit-starters');
	if (startersHost) {
		if (isReadOnly) {
			startersHost.innerHTML = '';
		} else {
			var existingTitles = {};
			DB.habits.forEach(function (habit) { existingTitles[habit.title.toLowerCase()] = true; });
			var availableStarters = Object.keys(HABIT_STARTERS).filter(function (key) {
				return !existingTitles[HABIT_STARTERS[key].title.toLowerCase()];
			});
			if (!availableStarters.length) {
				startersHost.innerHTML = '';
			} else {
				startersHost.innerHTML = '<section class="tc-card tc-habit-starters-card"><div class="tc-card-head"><h2 class="tc-card-title">Starter habits</h2></div>'
					+ '<p class="tc-hint">One click adds a marketing habit you can edit, archive or delete.</p>'
					+ '<div class="tc-habit-starter-list">'
					+ availableStarters.map(function (key) {
						var starter = HABIT_STARTERS[key];
						return '<div class="tc-habit-starter"><div class="tc-habit-starter-main"><div class="tc-habit-starter-title">' + esc(starter.title) + '</div>'
							+ '<div class="tc-habit-starter-meta">' + esc(habitScheduleLabel(starter)) + ' · ' + esc(starter.minimumAction) + '</div></div>'
							+ '<button type="button" class="tc-btn tc-btn-sm" data-action="habit-starter-add" data-starter-id="' + esc(key) + '">Add starter</button></div>';
					}).join('')
					+ '</div></section>';
			}
		}
	}
}
function maybeOpenHabitsFirstOnBoot() {
	if (!DB || !DB.ui.habitFirstMode) return;
	var todayDate = todayIso();
	if (DB.ui.habitBannerDismissedDate === todayDate) return;
	if (!pendingHabitsForDate(todayDate).length) return;
	if (DB.ui.view === 'habits') return;
	DB.ui.view = 'habits';
	renderAll();
	persistNavigationState();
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
	renderFocusPlanStrip();
	renderTodayHabitsCard();
	var loadingTasks = _store.mode === 'objects' && _store.loading;
	var isEmpty = DB.tasks.length === 0 && !loadingTasks;
	var welcome = el('tc-welcome');
	var focusBody = el('tc-focus-body');
	if (welcome) welcome.hidden = !isEmpty;
	if (focusBody) focusBody.hidden = isEmpty || loadingTasks;
	if (isEmpty || loadingTasks) return;

	renderStats(counts);
	renderDoNow();
	renderQuickWins();
	renderWaiting(counts);
}

/* ── Where do I start? page ─────────────────────────────────────────── */

function renderStartView() {
	var counts = buildCounts();
	var sub = el('tc-start-sub');
	if (sub) {
		var subText = counts.open
			? counts.open + ' open task' + (counts.open === 1 ? '' : 's') + ' - ordered for right now'
			: 'Nothing is open right now. Add a task to get an order.';
		sub.textContent = subText;
	}
	renderTimeChips();
	renderEnergyChips();
	renderAiDevControls();
	updateGuideButton();
	renderGuideResult();
	renderStartInstantPlan();
}

function renderAiDevControls() {
	var enabled = !DB || DB.ui.aiDevMode !== false;
	var toggle = el('tc-start-ai-dev-mode');
	if (toggle) toggle.checked = enabled;
	var controls = el('tc-start-ai-controls');
	if (controls) controls.hidden = !enabled;
	var waitMinutes = AI_WAIT_OPTIONS.indexOf(Number(DB.ui.aiWaitMinutes)) !== -1 ? Number(DB.ui.aiWaitMinutes) : AI_WAIT_DEFAULT_MINUTES;
	var waitHost = el('tc-start-ai-wait-chips');
	if (waitHost) {
		waitHost.innerHTML = AI_WAIT_OPTIONS.map(function (minutes) {
			return '<button type="button" class="tc-chip-btn' + (minutes === waitMinutes ? ' is-active' : '') + '" data-action="ai-wait-minutes" data-minutes="' + minutes + '">' + esc(minutes + ' min') + '</button>';
		}).join('');
	}
	var parallelTools = AI_PARALLEL_TOOL_OPTIONS.indexOf(Number(DB.ui.aiParallelTools)) !== -1 ? Number(DB.ui.aiParallelTools) : AI_PARALLEL_TOOLS_DEFAULT;
	var toolsHost = el('tc-start-ai-tools-chips');
	if (toolsHost) {
		toolsHost.innerHTML = AI_PARALLEL_TOOL_OPTIONS.map(function (count) {
			return '<button type="button" class="tc-chip-btn' + (count === parallelTools ? ' is-active' : '') + '" data-action="ai-parallel-tools" data-count="' + count + '">' + esc(count + ' tool' + (count === 1 ? '' : 's')) + '</button>';
		}).join('');
	}
}

function setAiWaitMinutes(minutes) {
	if (!DB || !DB.ui) return;
	var nextMinutes = Number(minutes);
	if (AI_WAIT_OPTIONS.indexOf(nextMinutes) === -1) return;
	DB.ui.aiWaitMinutes = nextMinutes;
	persist();
	renderAiDevControls();
	renderGuideResult();
	if (DB.ui.view === 'start') renderStartInstantPlan();
}

function setAiParallelTools(count) {
	if (!DB || !DB.ui) return;
	var nextCount = Number(count);
	if (AI_PARALLEL_TOOL_OPTIONS.indexOf(nextCount) === -1) return;
	DB.ui.aiParallelTools = nextCount;
	persist();
	renderAiDevControls();
	renderGuideResult();
	if (DB.ui.view === 'start') renderStartInstantPlan();
}

function startTaskIsSmallStep(task) {
	if (!task) return false;
	var next = nextOpenStep(task);
	if (next && next.minutes > 0 && next.minutes <= 15) return true;
	if (next && !next.minutes && task.estimateMinutes > 0 && task.estimateMinutes <= 15) return true;
	if (!next && task.estimateMinutes > 0 && task.estimateMinutes <= 15) return true;
	return !!task.lowEnergy;
}

function startTaskNextMinutes(task) {
	var next = nextOpenStep(task);
	if (next && next.minutes > 0) return next.minutes;
	return clampEstimateMinutes(task.estimateMinutes);
}

function startOrderEntries() {
	var budget = Number(DB.ui.timeBudget) || 0;
	var energy = DB.ui.energy === 'low' ? 'low' : 'normal';
	var entries = rankedOpenEntries(energy).filter(function (entry) { return fitsBudget(entry.task, budget); });
	if (energy === 'low') {
		entries.sort(function (left, right) {
			var leftSmall = startTaskIsSmallStep(left.task) ? 1 : 0;
			var rightSmall = startTaskIsSmallStep(right.task) ? 1 : 0;
			if (leftSmall !== rightSmall) return rightSmall - leftSmall;
			if (right.score !== left.score) return right.score - left.score;
			return String(left.task.dueDate || '9999-12-31') < String(right.task.dueDate || '9999-12-31') ? -1 : 1;
		});
	}
	return entries;
}

function startTaskChipsHtml(task, minutes) {
	var html = '<span class="tc-chip">' + esc(areaLabel(task.area)) + '</span>';
	var project = task.projectId ? projectById(task.projectId) : null;
	if (project) html += '<span class="tc-chip">' + esc(project.name) + '</span>';
	if (task.priority === 'high') html += '<span class="tc-chip tc-chip-high">High priority</span>';
	else if (task.priority === 'low') html += '<span class="tc-chip tc-chip-low">Low priority</span>';
	var due = dueInfo(task);
	if (due) html += '<span class="tc-chip tc-chip-' + due.tone + '">' + esc(due.label) + '</span>';
	if (minutes > 0) html += '<span class="tc-chip">' + esc(formatMinutes(minutes)) + '</span>';
	if (task.lowEnergy) html += '<span class="tc-chip tc-chip-low">Low energy</span>';
	return html;
}

function startActionButtonsHtml(task) {
	var html = '<div class="tc-guide-pick-actions">'
		+ '<button type="button" class="tc-btn tc-btn-sm" data-action="open-task" data-task-id="' + esc(task.id) + '">Open</button>';
	if (!isReadOnly && task.status !== 'done') html += '<button type="button" class="tc-btn tc-btn-sm tc-btn-ok" data-action="complete-task" data-task-id="' + esc(task.id) + '">Done</button>';
	html += '</div>';
	return html;
}

function startBatchesForEntries(entries, budget) {
	var groups = {};
	var order = [];
	(entries || []).forEach(function (entry) {
		var task = entry && entry.task;
		if (!task) return;
		var key = task.projectId ? 'project:' + task.projectId : 'area:' + task.area;
		if (!groups[key]) {
			groups[key] = {
				key: key,
				projectId: task.projectId || '',
				areaId: task.area,
				taskIds: [],
				totalMinutes: 0
			};
			order.push(groups[key]);
		}
		if (groups[key].taskIds.indexOf(task.id) === -1) {
			groups[key].taskIds.push(task.id);
			groups[key].totalMinutes += startTaskNextMinutes(task);
		}
	});
	var batches = [];
	order.forEach(function (group) {
		if (group.taskIds.length < 2 || batches.length >= 3) return;
		var label = '';
		var why = '';
		if (group.projectId) {
			var project = projectById(group.projectId);
			label = (project ? project.name : 'Project') + ' batch';
			why = 'Same project - stay in the same context and pay setup once while you are there.';
		} else {
			label = areaLabel(group.areaId) + ' batch';
			why = 'Same category - combine these while you are already in that context.';
		}
		if (budget > 0 && group.totalMinutes > budget) return;
		batches.push({ label: label, why: why, taskIds: group.taskIds, totalMinutes: group.totalMinutes });
	});
	return batches;
}

function buildStartWaitFillers(topEntries) {
	if (!DB || DB.ui.aiDevMode === false) return [];
	var waitMinutes = AI_WAIT_OPTIONS.indexOf(Number(DB.ui.aiWaitMinutes)) !== -1 ? Number(DB.ui.aiWaitMinutes) : AI_WAIT_DEFAULT_MINUTES;
	var topIds = {};
	var topContext = {};
	(topEntries || []).slice(0, 5).forEach(function (entry) {
		if (!entry || !entry.task) return;
		topIds[entry.task.id] = true;
		topContext[entry.task.projectId ? 'project:' + entry.task.projectId : 'area:' + entry.task.area] = true;
	});
	var candidates = rankedOpenEntries('normal').filter(function (entry) {
		var task = entry.task;
		if (!task || task.status === 'done' || task.status === 'waiting') return false;
		var minutes = effectiveMinutes(task);
		return minutes > 0 && minutes <= waitMinutes;
	});
	candidates.sort(function (left, right) {
		var leftTop = topIds[left.task.id] ? 1 : 0;
		var rightTop = topIds[right.task.id] ? 1 : 0;
		if (leftTop !== rightTop) return leftTop - rightTop;
		var leftKey = left.task.projectId ? 'project:' + left.task.projectId : 'area:' + left.task.area;
		var rightKey = right.task.projectId ? 'project:' + right.task.projectId : 'area:' + right.task.area;
		var leftSame = topContext[leftKey] ? 1 : 0;
		var rightSame = topContext[rightKey] ? 1 : 0;
		if (leftSame !== rightSame) return leftSame - rightSame;
		if (!!left.task.lowEnergy !== !!right.task.lowEnergy) return left.task.lowEnergy ? -1 : 1;
		return right.score - left.score;
	});
	var fillers = [];
	candidates.forEach(function (entry) {
		if (fillers.length >= 3 || topIds[entry.task.id]) return;
		var task = entry.task;
		var next = nextOpenStep(task);
		fillers.push({
			taskId: task.id,
			reason: 'Fits a ' + waitMinutes + '-min AI prompt wait',
			minutes: effectiveMinutes(task),
			nextStep: next ? next.text.slice(0, 120) : ''
		});
	});
	return fillers;
}

function startParallelMoveText(task) {
	if (!task) return '';
	var textParts = [task.title || '', task.notes || ''];
	(task.steps || []).forEach(function (step) { if (!step.done) textParts.push(step.text || ''); });
	var combined = textParts.join(' ').toLowerCase();
	var next = nextOpenStep(task);
	if (/\bmerge\b/.test(combined)) return 'Merge the finished change';
	if (/\b(test|verify|check|qa|review)\b/.test(combined)) return 'Test the ready tool';
	if (/\b(prompt|plan|next step|spec|design)\b/.test(combined)) return 'Write the next prompt';
	if (next && next.text) return next.text.slice(0, 120);
	return 'Move this tool forward while another AI runs';
}

function buildStartParallelMoves() {
	if (!DB || DB.ui.aiDevMode === false) return [];
	var parallelTools = AI_PARALLEL_TOOL_OPTIONS.indexOf(Number(DB.ui.aiParallelTools)) !== -1 ? Number(DB.ui.aiParallelTools) : AI_PARALLEL_TOOLS_DEFAULT;
	var entries = rankedOpenEntries('normal').filter(function (entry) {
		return entry.task && entry.task.status !== 'done' && entry.task.status !== 'waiting' && entry.task.projectId;
	});
	var groups = {};
	entries.forEach(function (entry) {
		var project = projectById(entry.task.projectId);
		if (!project) return;
		if (!groups[project.id]) groups[project.id] = { projectId: project.id, projectName: project.name, best: entry, count: 0 };
		groups[project.id].count++;
	});
	var moves = Object.keys(groups).map(function (projectId) { return groups[projectId]; });
	moves.sort(function (left, right) {
		var leftScore = left.best.score || 0;
		var rightScore = right.best.score || 0;
		if (rightScore !== leftScore) return rightScore - leftScore;
		return right.count - left.count;
	});
	return moves.slice(0, parallelTools).map(function (group) {
		var task = group.best.task;
		return {
			taskId: task.id,
			project: group.projectName,
			move: startParallelMoveText(task),
			minutes: effectiveMinutes(task),
			why: 'Keep up to ' + parallelTools + ' tools moving - advance this one while another AI prompt runs.'
		};
	});
}

function renderWaitFillersListHtml(fillers, waitMinutes) {
	var itemsHtml = '';
	(fillers || []).forEach(function (filler) {
		var task = filler && filler.taskId ? taskById(filler.taskId) : null;
		if (!task || task.status === 'done') return;
		var next = nextOpenStep(task);
		var actionText = filler.nextStep || (next ? next.text : '');
		var minutes = Number(filler.minutes) || effectiveMinutes(task);
		itemsHtml += '<div class="tc-guide-lane-item">'
			+ '<div class="tc-guide-lane-body">'
			+ '<div class="tc-guide-pick-title">' + esc(task.title) + '</div>'
			+ '<div class="tc-guide-pick-action">' + esc(actionText ? 'Next subtask: ' + actionText : 'Small task - do it in one go') + '</div>'
			+ '<div class="tc-guide-pick-why">' + esc(filler.reason || ('Fits a ' + waitMinutes + '-min AI wait')) + (minutes ? ' · about ' + esc(formatMinutes(minutes)) : '') + '</div>'
			+ '</div>' + startActionButtonsHtml(task) + '</div>';
	});
	if (!itemsHtml) return '';
	return '<div class="tc-guide-lane tc-guide-wait-fillers">'
		+ '<div class="tc-guide-lane-head"><div>'
		+ '<div class="tc-guide-lane-title">While AI works (' + esc(waitMinutes + ' min)') + '</div>'
		+ '<p class="tc-guide-lane-sub">Small things that fit between prompts - different from your top picks.</p>'
		+ '</div></div><div class="tc-guide-lane-list">' + itemsHtml + '</div></div>';
}

function renderParallelMovesListHtml(moves, parallelTools) {
	var itemsHtml = '';
	(moves || []).forEach(function (move) {
		var task = move && move.taskId ? taskById(move.taskId) : null;
		if (!task || task.status === 'done') return;
		var projectName = cleanText(move.project, 80) || projectNameOf(task.projectId) || areaLabel(task.area);
		var moveText = cleanText(move.move, 160) || startParallelMoveText(task);
		var minutes = Number(move.minutes) || effectiveMinutes(task);
		itemsHtml += '<div class="tc-guide-lane-item">'
			+ '<div class="tc-guide-lane-body">'
			+ '<div class="tc-guide-lane-meta"><span class="tc-chip tc-chip-soon">' + esc(projectName) + '</span>' + (minutes ? '<span class="tc-chip">' + esc(formatMinutes(minutes)) + '</span>' : '') + '</div>'
			+ '<div class="tc-guide-pick-title">' + esc(task.title) + '</div>'
			+ '<div class="tc-guide-pick-action">' + esc(moveText) + '</div>'
			+ (move.why ? '<div class="tc-guide-pick-why">' + esc(move.why) + '</div>' : '')
			+ '</div>' + startActionButtonsHtml(task) + '</div>';
	});
	if (!itemsHtml) return '';
	return '<div class="tc-guide-lane tc-guide-parallel-moves">'
		+ '<div class="tc-guide-lane-head"><div>'
		+ '<div class="tc-guide-lane-title">Parallel tools (' + esc(parallelTools) + ' in progress)</div>'
		+ '<p class="tc-guide-lane-sub">While one tool waits for AI: test a ready tool, write its next prompt or merge.</p>'
		+ '</div></div><div class="tc-guide-lane-list">' + itemsHtml + '</div></div>';
}

function renderBatchesListHtml(batches) {
	var itemsHtml = '';
	(batches || []).forEach(function (batch) {
		var titles = [];
		(batch.taskIds || []).forEach(function (taskId) {
			var task = taskById(taskId);
			if (task) titles.push(task.title);
		});
		if (titles.length < 2) return;
		itemsHtml += '<div class="tc-guide-batch">'
			+ '<div class="tc-guide-batch-head"><strong>' + esc(batch.label || 'Focus batch') + '</strong>'
			+ (batch.totalMinutes ? '<span class="tc-chip">' + esc(formatMinutes(batch.totalMinutes)) + '</span>' : '')
			+ '</div>'
			+ (batch.why ? '<p class="tc-guide-batch-why">' + esc(batch.why) + '</p>' : '')
			+ '<div class="tc-guide-batch-tasks">' + titles.map(function (title, index) { return '<span>' + (index + 1) + '. ' + esc(title) + '</span>'; }).join('') + '</div>'
			+ '</div>';
	});
	if (!itemsHtml) return '';
	return '<div class="tc-guide-lane tc-guide-batches">'
		+ '<div class="tc-guide-lane-head"><div>'
		+ '<div class="tc-guide-lane-title">Work in one stretch</div>'
		+ '<p class="tc-guide-lane-sub">Same tool or context - stay in the flow instead of paying setup twice.</p>'
		+ '</div></div><div class="tc-guide-batch-list">' + itemsHtml + '</div></div>';
}

function startOrderItemHtml(entry, index) {
	var task = entry.task;
	var next = nextOpenStep(task);
	var minutes = startTaskNextMinutes(task);
	var reasons = (entry.reasons || []).slice(0, 3).join(' · ');
	var actionText = next
		? 'Next subtask: ' + next.text + (next.minutes ? ' · ' + formatMinutes(next.minutes) : '')
		: (task.lowEnergy ? 'Boring / low-energy task - take one small step' : 'Direct task - no subtasks yet');
	return '<div class="tc-guide-pick">'
		+ '<span class="tc-guide-pick-num">' + (index + 1) + '</span>'
		+ '<div class="tc-guide-pick-body">'
		+ '<div class="tc-guide-pick-title">' + esc(task.title) + '</div>'
		+ '<div class="tc-start-order-chips">' + startTaskChipsHtml(task, minutes) + '</div>'
		+ '<div class="tc-guide-pick-action">' + esc(actionText) + '</div>'
		+ (reasons ? '<div class="tc-guide-pick-why">' + esc(reasons) + '</div>' : '')
		+ '</div>' + startActionButtonsHtml(task) + '</div>';
}

function renderStartInstantPlan() {
	var host = el('tc-start-now');
	if (!host) return;
	var budget = Number(DB.ui.timeBudget) || 0;
	var energy = DB.ui.energy === 'low' ? 'low' : 'normal';
	var waitMinutes = AI_WAIT_OPTIONS.indexOf(Number(DB.ui.aiWaitMinutes)) !== -1 ? Number(DB.ui.aiWaitMinutes) : AI_WAIT_DEFAULT_MINUTES;
	var parallelTools = AI_PARALLEL_TOOL_OPTIONS.indexOf(Number(DB.ui.aiParallelTools)) !== -1 ? Number(DB.ui.aiParallelTools) : AI_PARALLEL_TOOLS_DEFAULT;
	var topEntries = startOrderEntries().slice(0, 5);
	var html = '<section class="tc-card tc-start-instant">'
		+ '<div class="tc-card-head"><div>'
		+ '<h2 class="tc-card-title">Ordered for right now</h2>'
		+ '<p class="tc-card-sub">Instant order from your tasks - ' + (budget ? 'fits ' + esc(formatMinutes(budget)) : 'any time')
		+ (energy === 'low' ? ' · small subtasks and low-energy work first' : ' · priority and deadline first') + '</p>'
		+ '</div></div>';
	if (!topEntries.length) {
		html += '<p class="tc-empty">' + (budget ? 'Nothing fits in ' + esc(formatMinutes(budget)) + ' right now. Choose a longer time or add a small task.' : 'Nothing is open right now. Add a task to get an order.') + '</p>';
	} else {
		html += '<div class="tc-start-order-list">' + topEntries.map(startOrderItemHtml).join('') + '</div>';
		var batches = startBatchesForEntries(topEntries, budget);
		if (batches.length) html += renderBatchesListHtml(batches);
	}
	if (DB.ui.aiDevMode !== false) {
		var waitHtml = renderWaitFillersListHtml(buildStartWaitFillers(topEntries), waitMinutes);
		html += waitHtml || '<p class="tc-start-lane-hint">While AI works: no other small task fits in ' + esc(formatMinutes(waitMinutes)) + ' yet. Add a quick win or a small subtask.</p>';
		html += renderParallelMovesListHtml(buildStartParallelMoves(), parallelTools);
	}
	html += '</section>';
	host.innerHTML = html;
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

function guideBatchesForDisplay(guide) {
	var pickIds = {};
	(guide && Array.isArray(guide.picks) ? guide.picks : []).forEach(function (pick) {
		if (pick && taskById(pick.taskId)) pickIds[pick.taskId] = true;
	});
	var batches = [];
	var usedTaskIds = {};
	(guide && Array.isArray(guide.batches) ? guide.batches : []).forEach(function (batch) {
		if (!batch || batches.length >= 4) return;
		var ids = [];
		(batch.taskIds || []).forEach(function (taskId) {
			if (pickIds[taskId] && !usedTaskIds[taskId] && ids.indexOf(taskId) === -1 && ids.length < 5) ids.push(taskId);
		});
		if (ids.length < 2) return;
		ids.forEach(function (taskId) { usedTaskIds[taskId] = true; });
		var totalMinutes = 0;
		ids.forEach(function (taskId) {
			var task = taskById(taskId);
			if (task) totalMinutes += startTaskNextMinutes(task);
		});
		var label = cleanText(batch.label, 80);
		if (!label) {
			var firstTask = taskById(ids[0]);
			var firstProject = firstTask && firstTask.projectId ? projectById(firstTask.projectId) : null;
			label = firstProject ? firstProject.name + ' batch' : ((firstTask ? areaLabel(firstTask.area) : 'Focus') + ' batch');
		}
		batches.push({ label: label, why: cleanText(batch.why, 160), taskIds: ids, totalMinutes: totalMinutes });
	});
	if (batches.length) return batches;
	var entries = [];
	(guide && Array.isArray(guide.picks) ? guide.picks : []).forEach(function (pick) {
		var task = pick ? taskById(pick.taskId) : null;
		if (task) entries.push({ task: task });
	});
	return startBatchesForEntries(entries, 0);
}

function guideWaitFillersForDisplay(guide) {
	if (guide && Array.isArray(guide.waitFillers) && guide.waitFillers.length) {
		var explicitFillers = [];
		guide.waitFillers.forEach(function (filler) {
			if (explicitFillers.length >= 3) return;
			var task = filler ? taskById(filler.taskId) : null;
			if (!task || task.status === 'done') return;
			explicitFillers.push({
				taskId: task.id,
				reason: filler.reason || 'Fits an AI prompt wait',
				minutes: filler.minutes || effectiveMinutes(task)
			});
		});
		if (explicitFillers.length) return explicitFillers;
	}
	return buildStartWaitFillers(startOrderEntries().slice(0, 5));
}

function guideParallelMovesForDisplay(guide) {
	var parallelTools = AI_PARALLEL_TOOL_OPTIONS.indexOf(Number(DB.ui.aiParallelTools)) !== -1 ? Number(DB.ui.aiParallelTools) : AI_PARALLEL_TOOLS_DEFAULT;
	if (guide && Array.isArray(guide.parallelMoves) && guide.parallelMoves.length) {
		var explicitMoves = [];
		guide.parallelMoves.forEach(function (move) {
			if (explicitMoves.length >= parallelTools) return;
			var task = move ? taskById(move.taskId) : null;
			if (!task || task.status === 'done') return;
			explicitMoves.push({
				taskId: task.id,
				project: move.project || projectNameOf(task.projectId) || areaLabel(task.area),
				move: move.move || startParallelMoveText(task),
				minutes: move.minutes || effectiveMinutes(task),
				why: move.why || 'Advance this tool while another AI prompt runs.'
			});
		});
		if (explicitMoves.length) return explicitMoves;
	}
	return buildStartParallelMoves();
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
		html += '<p class="tc-guide-invalid">The AI reply could not be read as a plan. Try again' + (guide.rawText ? ', or read the raw reply:' : '.') + '</p>' + (guide.rawText ? '<pre class="tc-guide-raw">' + esc(guide.rawText) + '</pre>' : '') + '</div>';
		host.innerHTML = html;
		return;
	}
	var aiDevEnabled = DB.ui.aiDevMode !== false;
	var waitMinutes = AI_WAIT_OPTIONS.indexOf(Number(DB.ui.aiWaitMinutes)) !== -1 ? Number(DB.ui.aiWaitMinutes) : AI_WAIT_DEFAULT_MINUTES;
	var parallelTools = AI_PARALLEL_TOOL_OPTIONS.indexOf(Number(DB.ui.aiParallelTools)) !== -1 ? Number(DB.ui.aiParallelTools) : AI_PARALLEL_TOOLS_DEFAULT;
	html += '<div class="tc-guide-meta">Plan from ' + esc(formatDateTime(guide.generatedAt))
		+ (guide.timeBudget ? ' · ' + esc(formatMinutes(guide.timeBudget)) + ' available' : '')
		+ (guide.energy === 'low' ? ' · low energy' : '')
		+ (aiDevEnabled ? ' · AI dev mode · ' + esc(waitMinutes + ' min waits') + ' · ' + esc(parallelTools + ' tools') : '') + '</div>';
	if (guide.intro) html += '<p class="tc-guide-intro">' + esc(guide.intro) + '</p>';

	var batchesForPicks = guideBatchesForDisplay(guide);
	var rendered = 0;
	if (guide.picks && guide.picks.length) {
		var picksHtml = '';
		guide.picks.forEach(function (pick, index) {
			var task = taskById(pick.taskId);
			if (!task) return;
			rendered++;
			var next = nextOpenStep(task);
			var pickMinutes = pick.minutes || effectiveMinutes(task);
			var batchLabel = '';
			batchesForPicks.forEach(function (batch) {
				if (batch.taskIds.indexOf(task.id) !== -1) batchLabel = batch.label;
			});
			var showSubtask = !!(next && next.text && normText(pick.nextAction) !== normText(next.text));
			picksHtml += '<div class="tc-guide-pick">'
				+ '<span class="tc-guide-pick-num">' + (index + 1) + '</span>'
				+ '<div class="tc-guide-pick-body">'
				+ '<div class="tc-guide-pick-title">' + esc(task.title) + '</div>'
				+ '<div class="tc-start-order-chips">' + startTaskChipsHtml(task, pickMinutes) + (batchLabel ? '<span class="tc-chip tc-chip-soon">' + esc(batchLabel) + '</span>' : '') + '</div>'
				+ (pick.nextAction ? '<div class="tc-guide-pick-action">' + esc(pick.nextAction) + '</div>' : '')
				+ (showSubtask ? '<div class="tc-guide-pick-subtask">Next subtask: ' + esc(next.text) + (next.minutes ? ' · ' + esc(formatMinutes(next.minutes)) : '') + '</div>' : '')
				+ '<div class="tc-guide-pick-why">' + esc(pick.reason || '') + (pick.minutes ? (pick.reason ? ' · ' : '') + 'about ' + esc(formatMinutes(pick.minutes)) : '') + '</div>'
				+ '</div>'
				+ startActionButtonsHtml(task)
				+ '</div>';
		});
		if (picksHtml) html += '<div class="tc-guide-picks">' + picksHtml + '</div>';
	}
	if (!rendered) html += '<p class="tc-empty">The picked tasks are no longer on your list. Run "Guide me" again.</p>';

	if (batchesForPicks.length) html += renderBatchesListHtml(batchesForPicks);
	if (aiDevEnabled) {
		html += renderWaitFillersListHtml(guideWaitFillersForDisplay(guide), waitMinutes);
		html += renderParallelMovesListHtml(guideParallelMovesForDisplay(guide), parallelTools);
	}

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
	var actionTotalTimeInfo = taskTotalTimeInfo(task);
	var minutes = actionTotalTimeInfo.totalMinutes;
	var reasons = entry.reasons.slice(0, 2).join(' · ');
	var requesterName = task.area === 'requests' ? personNameOf(task.personId) : '';
	var html = '<div class="tc-action" data-task-id="' + esc(task.id) + '">';
	html += '<div class="tc-action-top">'
		+ '<span class="tc-area-badge tc-area-' + esc(task.area) + '">' + esc(areaLabel(task.area)) + '</span>'
		+ (requesterName ? '<span class="tc-chip tc-chip-requester">Requested by ' + esc(requesterName) + '</span>' : '')
		+ (task.priority === 'high' ? '<span class="tc-chip tc-chip-high">High</span>' : '')
		+ (task.lowEnergy ? '<span class="tc-chip tc-chip-low">Low energy</span>' : '')
		+ (due ? '<span class="tc-chip tc-chip-' + due.tone + '">' + esc(due.label) + '</span>' : '')
		+ (minutes ? '<span class="tc-chip" title="' + esc(actionTotalTimeInfo.fromSteps ? 'Total time from subtasks' : 'Task estimate') + '">' + esc(formatMinutes(minutes)) + '</span>' : '')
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
	var directGroupName = projectName ? '' : projectGroupNameForTask(task);
	var personName = personNameOf(task.personId);
	var progress = stepProgress(task);
	var totalTimeInfo = taskTotalTimeInfo(task);
	var minutes = totalTimeInfo.totalMinutes;
	var done = task.status === 'done';

	var html = '<div class="tc-task' + (done ? ' is-done' : '') + '" data-task-id="' + esc(task.id) + '">';
	html += '<button type="button" class="tc-check' + (done ? ' is-checked' : '') + '" data-action="' + (done ? 'reopen-task' : 'complete-task') + '" data-task-id="' + esc(task.id) + '" aria-label="' + (done ? 'Reopen task' : 'Mark task done') + '"></button>';
	html += '<div class="tc-task-body">';
	html += '<button type="button" class="tc-task-title" data-action="open-task" data-task-id="' + esc(task.id) + '">' + esc(task.title) + '</button>';

	var chips = [];
	if (!options.hideArea) chips.push('<span class="tc-area-badge tc-area-' + esc(task.area) + '">' + esc(areaLabel(task.area)) + '</span>');
	if (projectName) chips.push('<span class="tc-chip">' + esc(projectName) + '</span>');
	else if (directGroupName) chips.push('<span class="tc-chip" title="Project group">' + esc(directGroupName) + '</span>');
	if (personName) {
		if (task.area === 'requests') chips.push('<span class="tc-chip tc-chip-requester">Requested by ' + esc(personName) + '</span>');
		else if (task.area === 'delegated') chips.push('<span class="tc-chip">To ' + esc(personName) + '</span>');
		else chips.push('<span class="tc-chip">' + esc(personName) + '</span>');
	}
	if (task.status === 'waiting') chips.push('<span class="tc-chip tc-chip-follow">Waiting</span>');
	if (task.priority === 'high') chips.push('<span class="tc-chip tc-chip-high">High</span>');
	if (task.lowEnergy) chips.push('<span class="tc-chip tc-chip-low">Low energy</span>');
	if (due) chips.push('<span class="tc-chip tc-chip-' + due.tone + '">' + esc(due.label) + '</span>');
	if (task.status === 'waiting' && follow) chips.push('<span class="tc-chip tc-chip-' + follow.tone + '">' + esc(follow.label) + '</span>');
	if (minutes) chips.push('<span class="tc-chip" title="' + esc(totalTimeInfo.fromSteps ? 'Total time from subtasks' : 'Task estimate') + '">' + esc(formatMinutes(minutes)) + '</span>');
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
			var taskGroupId = projectGroupIdForTask(task);
			if (groupFilter === '__none__') { if (taskGroupId) return false; }
			else if (taskGroupId !== groupFilter) return false;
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
   projects in tree order, plus any project from another category that a task in
   this category still references (older records and imports). */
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
	var groupFilter = el('tc-group-filter');
	if (groupFilter) {
		if (!isAreaId(view)) {
			groupFilter.hidden = true;
			groupFilter.innerHTML = '';
			groupFilter.value = '';
		} else {
			groupFilter.hidden = false;
			var activeGroupFilter = DB.ui.groupFilter || '';
			if (activeGroupFilter && activeGroupFilter !== '__none__' && !appGroupInArea(activeGroupFilter, view)) activeGroupFilter = '';
			var areaGroups = appGroupsForArea(view);
			var ungroupedProjects = projectsInAppGroup('__none__', view);
			var groupOptionsHtml = '<option value="">All project groups</option>';
			areaGroups.forEach(function (group) {
				groupOptionsHtml += '<option value="' + esc(group.id) + '">' + esc(group.name) + '</option>';
			});
			if (ungroupedProjects.length) groupOptionsHtml += '<option value="__none__">No project group</option>';
			if (activeGroupFilter === '__none__' && !ungroupedProjects.length) activeGroupFilter = '';
			DB.ui.groupFilter = activeGroupFilter;
			groupFilter.innerHTML = groupOptionsHtml;
			groupFilter.value = activeGroupFilter;
		}
	}
	var projectFilter = el('tc-project-filter');
	if (projectFilter) {
		var filterProjects = projectFilterProjectsForView(view);
		if (isAreaId(view) && DB.ui.groupFilter) {
			var activeGroupForProjects = DB.ui.groupFilter;
			filterProjects = filterProjects.filter(function (project) {
				if (activeGroupForProjects === '__none__') return !project.groupId;
				return project.groupId === activeGroupForProjects;
			});
		}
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

function renderTasksView(view) {
	var area = isAreaId(view) ? areaDef(view) : null;
	var title = el('tc-list-title');
	var sub = el('tc-list-sub');
	if (title) title.textContent = area ? area.label : 'All tasks';
	if (sub) { sub.textContent = ''; sub.hidden = true; }
	var marketingPanel = el('tc-marketing-panel');
	if (marketingPanel) marketingPanel.hidden = view !== 'marketing';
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

function projectSsotRowHtml(project) {
	var ssot = normalizeProjectSsot(project.ssot);
	var hasSnapshot = projectSsotHasSnapshot(project);
	var status = projectSsotStatusText(project);
	var latestCapability = ssot.capabilities.length ? ssot.capabilities[ssot.capabilities.length - 1] : null;
	var preview = latestCapability
		? ssot.capabilities.length + ' capabilit' + (ssot.capabilities.length === 1 ? 'y' : 'ies') + ' - latest: ' + latestCapability.title
		: (ssot.purpose ? 'Purpose: ' + ssot.purpose : 'Paste the tool SSOT copy to capture its version, build and capabilities.');
	return '<div class="tc-tree-ssot-row" data-project-ssot-row="' + esc(project.id) + '">'
		+ '<span class="tc-tree-kind tc-tree-kind-ssot">SSOT</span>'
		+ '<input type="text" class="tc-input tc-manage-input tc-tree-ssot-path" data-project-ssot-path="' + esc(project.id) + '" maxlength="' + PROJECT_SSOT_PATH_MAX_LENGTH + '" value="' + esc(ssot.path) + '" placeholder="Tool folder path, e.g. PERSONAL/.../ToolFolder" aria-label="SSOT path for ' + esc(project.name) + '">'
		+ '<span class="tc-tree-ssot-status' + (hasSnapshot ? ' is-linked' : '') + '" data-project-ssot-status="' + esc(project.id) + '">' + esc(status) + '</span>'
		+ '<span class="tc-tree-ssot-actions">'
		+ '<button type="button" class="tc-btn tc-btn-sm" data-action="project-ssot-sync" data-project-id="' + esc(project.id) + '">Sync SSOT</button>'
		+ '<button type="button" class="tc-btn tc-btn-sm tc-btn-primary" data-action="project-next-steps" data-project-id="' + esc(project.id) + '"' + (_aiBusy ? ' disabled' : '') + '>Next steps (AI)</button>'
		+ '</span>'
		+ '<span class="tc-tree-ssot-caps-preview">' + esc(preview) + '</span>'
		+ '</div>';
}
function treeAppRowHtml(project, areaGroups, siblingIndex, siblingCount) {
	var taskCount = countTasksByProject(project.id);
	var groupOptions = '<option value="">No project group</option>' + areaGroups.map(function (group) {
		return '<option value="' + esc(group.id) + '"' + (project.groupId === group.id ? ' selected' : '') + '>' + esc(group.name) + '</option>';
	}).join('');
	return '<div class="tc-manage-row tc-tree-app" data-project-row="' + esc(project.id) + '">'
		+ '<span class="tc-tree-kind">Project</span>'
		+ '<input type="text" class="tc-input tc-manage-input" data-project-label="' + esc(project.id) + '" maxlength="80" value="' + esc(project.name) + '" aria-label="Project name"' + (isReadOnly ? ' readonly' : '') + '>'
		+ '<span class="tc-manage-count">' + taskCount + ' task' + (taskCount === 1 ? '' : 's') + '</span>'
		+ '<label class="tc-tree-group-pick"><span class="tc-tree-group-pick-label">Project group</span>'
		+ '<select class="tc-input tc-select tc-manage-select" data-project-group="' + esc(project.id) + '" aria-label="Move ' + esc(project.name) + ' to another project group" title="Move this project to another project group of this category">' + groupOptions + '</select></label>'
		+ '<span class="tc-tree-moves">'
		+ '<button type="button" class="tc-tree-move" data-action="tree-app-up" data-project-id="' + esc(project.id) + '" aria-label="Move ' + esc(project.name) + ' up" title="Move up"' + (siblingIndex === 0 ? ' disabled' : '') + '>&#8593;</button>'
		+ '<button type="button" class="tc-tree-move" data-action="tree-app-down" data-project-id="' + esc(project.id) + '" aria-label="Move ' + esc(project.name) + ' down" title="Move down"' + (siblingIndex >= siblingCount - 1 ? ' disabled' : '') + '>&#8595;</button>'
		+ '</span>'
		+ '<button type="button" data-action="project-remove" data-project-id="' + esc(project.id) + '">Remove</button>'
		+ '</div>'
		+ projectSsotRowHtml(project);
}
function treeGroupRowHtml(group, groupIndex, groupCount) {
	var projectCount = appCountForGroup(group.id);
	return '<div class="tc-manage-row tc-tree-group-row" data-group-row="' + esc(group.id) + '">'
		+ '<span class="tc-tree-kind">Project group</span>'
		+ '<input type="text" class="tc-input tc-manage-input" data-group-label="' + esc(group.id) + '" maxlength="60" value="' + esc(group.name) + '" aria-label="Project group name"' + (isReadOnly ? ' readonly' : '') + '>'
		+ '<span class="tc-manage-count">' + projectCount + ' project' + (projectCount === 1 ? '' : 's') + '</span>'
		+ '<span class="tc-tree-moves">'
		+ '<button type="button" class="tc-tree-move" data-action="tree-group-up" data-group-id="' + esc(group.id) + '" aria-label="Move project group up" title="Move up"' + (groupIndex === 0 ? ' disabled' : '') + '>&#8593;</button>'
		+ '<button type="button" class="tc-tree-move" data-action="tree-group-down" data-group-id="' + esc(group.id) + '" aria-label="Move project group down" title="Move down"' + (groupIndex >= groupCount - 1 ? ' disabled' : '') + '>&#8595;</button>'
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
			+ '<span class="tc-manage-count">' + areaGroups.length + ' project group' + (areaGroups.length === 1 ? '' : 's') + ' - ' + areaProjects.length + ' project' + (areaProjects.length === 1 ? '' : 's') + '</span>'
			+ (isReadOnly ? '' : '<button type="button" class="tc-tree-sort" data-action="tree-sort-area" data-area-id="' + esc(area.id) + '">Sort A-Z</button>')
			+ '</div>';
		if (!areaGroups.length && !areaProjects.length) {
			html += '<p class="tc-tree-empty">No project groups or projects in this category yet - add them below.</p>';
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
				html += '<p class="tc-tree-empty">No projects in this project group yet - add one below.</p>';
			}
			html += '</div>';
			if (!isReadOnly) {
				html += '<div class="tc-tree-add tc-tree-add-inline">'
					+ '<input type="text" class="tc-input" data-tree-group-app-input="' + esc(group.id) + '" maxlength="80" placeholder="New project">'
					+ '<button type="button" class="tc-btn tc-btn-sm" data-action="tree-group-app-add" data-group-id="' + esc(group.id) + '">Add project</button>'
					+ '</div>';
			}
			html += '</div>';
		});
		var ungroupedProjects = projectsInAppGroup('__none__', area.id);
		if (ungroupedProjects.length) {
			html += '<div class="tc-tree-ungrouped">';
			if (areaGroups.length) html += '<div class="tc-tree-subhead">Ungrouped projects</div>';
			html += ungroupedProjects.map(function (project, projectIndex) {
				return treeAppRowHtml(project, areaGroups, projectIndex, ungroupedProjects.length);
			}).join('');
			html += '</div>';
		}
		if (!isReadOnly) {
			html += '<div class="tc-tree-add">'
				+ '<div class="tc-tree-add-pair">'
				+ '<input type="text" class="tc-input" data-tree-group-input="' + esc(area.id) + '" maxlength="60" placeholder="New project group">'
				+ '<button type="button" class="tc-btn" data-action="tree-group-add" data-area-id="' + esc(area.id) + '">Add project group</button>'
				+ '</div>'
				+ '<div class="tc-tree-add-pair">'
				+ '<input type="text" class="tc-input" data-tree-project-input="' + esc(area.id) + '" maxlength="80" placeholder="New project">'
				+ '<button type="button" class="tc-btn" data-action="tree-project-add" data-area-id="' + esc(area.id) + '">Add project</button>'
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
		peopleHost.innerHTML = DB.people.map(function (person) {
			var count = countTasksByPerson(person.id);
			return '<div class="tc-manage-row"><span class="tc-manage-name">' + esc(person.name) + '</span>'
				+ '<span class="tc-manage-count">' + count + ' task' + (count === 1 ? '' : 's') + '</span>'
				+ '<button type="button" data-action="person-remove" data-person-id="' + esc(person.id) + '">Remove</button></div>';
		}).join('');
	}
}

var SETTINGS_TABS = [
	{ id: 'general', label: 'General' },
	{ id: 'projects', label: 'Project groups & projects' },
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
function settingsTabIdIsKnown(tabId) {
	for (var i = 0; i < SETTINGS_TABS.length; i++) if (SETTINGS_TABS[i].id === tabId) return true;
	return false;
}
function currentSettingsTabId() {
	var activeTab = (DB && DB.ui) ? DB.ui.settingsTab : '';
	return settingsTabIdIsKnown(activeTab) ? activeTab : 'general';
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
	if (!DB || !DB.ui || !settingsTabIdIsKnown(tabId) || tabId === currentSettingsTabId()) return;
	DB.ui.settingsTab = tabId;
	persistNavigationState();
	renderSettingsTabs();
}

function renderSettingsView() {
	var nameInput = el('tc-settings-name');
	if (nameInput && document.activeElement !== nameInput) nameInput.value = DB.profile.displayName || '';
	renderSettingsLists();
	renderSettingsTabs();
}

/* ── Task drawer ───────────────────────────────────────────────────────── */

/* ── Voice input (browser SpeechRecognition) ───────────────────────────────
   Dictates into the Add task title, task editor title/description and the
   Ideas / Notes composers. SpeechRecognition is provided by the browser, so
   the mic permission and availability depend on the host and browser; when it
   is missing the button explains that clearly. No audio is stored by the tool. */

function speechRecognitionCtor() {
	if (typeof window === 'undefined') return null;
	return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}
function setVoiceStatus(statusId, message, isListening) {
	if (!statusId) return;
	var node = el(statusId);
	if (!node) return;
	node.textContent = message || '';
	if (node.classList) node.classList.toggle('is-listening', !!isListening);
}
function dispatchElementEvent(target, eventName) {
	if (!target || typeof target.dispatchEvent !== 'function') return;
	try { target.dispatchEvent(new Event(eventName, { bubbles: true })); } catch (error) { /* Event unavailable */ }
}
function resetVoiceButton(button) {
	if (!button) return;
	if (button.classList) button.classList.remove('is-listening');
	if (button.getAttribute) button.setAttribute('aria-pressed', 'false');
	button.textContent = 'Speak';
}
function clearVoiceState() {
	_voiceRecognition = null;
	_voiceState = { active: false, targetId: '', statusId: '', button: null, recognition: null, prefix: '', suffix: '', finalText: '', interimText: '', errorMessage: '' };
}
function cancelVoiceInput() {
	var cancelledState = _voiceState;
	if (!cancelledState || !cancelledState.active) return;
	clearVoiceState();
	try { if (cancelledState.recognition) cancelledState.recognition.abort(); } catch (error) {
		try { if (cancelledState.recognition) cancelledState.recognition.stop(); } catch (stopError) { /* ignore */ }
	}
	resetVoiceButton(cancelledState.button);
	if (cancelledState.statusId) setVoiceStatus(cancelledState.statusId, '', false);
}
function cancelVoiceIfTargetIn(targetIds) {
	if (!_voiceState.active) return;
	if ((targetIds || []).indexOf(_voiceState.targetId) === -1) return;
	cancelVoiceInput();
}
function applyVoiceTranscriptToTarget() {
	if (!_voiceState.active) return;
	var target = el(_voiceState.targetId);
	if (!target) return;
	var spokenText = _voiceState.finalText || '';
	if (_voiceState.interimText) spokenText += (spokenText ? ' ' : '') + _voiceState.interimText;
	target.value = _voiceState.prefix + spokenText + _voiceState.suffix;
	dispatchElementEvent(target, 'input');
}
function finishVoiceState(errorMessage) {
	var finishedState = _voiceState;
	clearVoiceState();
	resetVoiceButton(finishedState.button);
	var statusMessage = errorMessage || (finishedState.finalText ? 'Voice text added.' : 'Voice input stopped.');
	if (finishedState.statusId) setVoiceStatus(finishedState.statusId, statusMessage, false);
	var pendingStart = _voicePendingStart;
	_voicePendingStart = null;
	if (pendingStart) startVoiceInput(pendingStart.targetId, pendingStart.button, pendingStart.statusId);
}
function startVoiceInput(targetId, button, statusId) {
	var target = el(targetId);
	if (!target) return;
	var Recognition = speechRecognitionCtor();
	if (!Recognition) {
		var unsupportedMessage = 'Voice input is not supported in this browser. Use Chrome on Android or Chrome/Edge on desktop, or type instead.';
		setVoiceStatus(statusId, unsupportedMessage, false);
		notify('Voice input is not supported in this browser.', 'info');
		return;
	}
	if (_voiceState.active) cancelVoiceInput();
	var originalValue = String(target.value || '');
	var insertionStart = originalValue.length;
	var insertionEnd = originalValue.length;
	if (document.activeElement === target && typeof target.selectionStart === 'number') {
		insertionStart = target.selectionStart;
		insertionEnd = typeof target.selectionEnd === 'number' ? target.selectionEnd : insertionStart;
		if (insertionEnd < insertionStart) insertionEnd = insertionStart;
	}
	var prefix = originalValue.slice(0, insertionStart);
	var suffix = originalValue.slice(insertionEnd);
	if (prefix && !/\s$/.test(prefix)) prefix += ' ';
	if (suffix && !/^\s/.test(suffix)) suffix = ' ' + suffix;
	var recognition = new Recognition();
	_voiceState = {
		active: true, targetId: targetId, statusId: statusId, button: button, recognition: recognition,
		prefix: prefix, suffix: suffix, finalText: '', interimText: '', errorMessage: ''
	};
	_voiceRecognition = recognition;
	var pageLanguage = (document.documentElement && document.documentElement.getAttribute('lang')) || (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
	recognition.lang = pageLanguage;
	recognition.interimResults = true;
	recognition.continuous = true;
	try { recognition.maxAlternatives = 1; } catch (error) { /* optional */ }
	if (button && button.classList) button.classList.add('is-listening');
	if (button && button.getAttribute) button.setAttribute('aria-pressed', 'true');
	if (button) button.textContent = 'Stop';
	setVoiceStatus(statusId, 'Listening… speak now.', true);
	recognition.onresult = function (event) {
		if (!_voiceState.active || _voiceState.recognition !== recognition) return;
		var interimText = '';
		var finalAddition = '';
		var results = event && event.results ? event.results : [];
		for (var i = event.resultIndex || 0; i < results.length; i++) {
			var result = results[i];
			var transcript = result && result[0] && result[0].transcript ? String(result[0].transcript) : '';
			if (!transcript) continue;
			if (result.isFinal) finalAddition += transcript;
			else interimText += transcript;
		}
		if (finalAddition && finalAddition.trim()) {
			_voiceState.finalText = (_voiceState.finalText ? _voiceState.finalText + ' ' : '') + finalAddition.trim();
		}
		_voiceState.interimText = interimText.trim();
		applyVoiceTranscriptToTarget();
	};
	recognition.onerror = function (event) {
		if (_voiceState.recognition !== recognition) return;
		var errorCode = event && event.error ? String(event.error) : '';
		if (errorCode === 'aborted') return;
		if (errorCode === 'not-allowed' || errorCode === 'service-not-allowed') _voiceState.errorMessage = 'Microphone permission was blocked. Allow microphone access and try again.';
		else if (errorCode === 'no-speech') _voiceState.errorMessage = 'No speech was heard. Tap Speak and try again.';
		else if (errorCode === 'audio-capture') _voiceState.errorMessage = 'No microphone was found on this device.';
		else if (errorCode === 'network') _voiceState.errorMessage = 'Voice recognition needs a network connection from the browser.';
		else _voiceState.errorMessage = 'Voice input stopped with an error' + (errorCode ? ' (' + errorCode + ')' : '') + '.';
	};
	recognition.onend = function () {
		if (_voiceState.recognition !== recognition) return;
		var errorMessage = _voiceState.errorMessage || '';
		_voiceState.interimText = '';
		applyVoiceTranscriptToTarget();
		var targetNode = el(targetId);
		if (targetNode && targetNode.getAttribute && targetNode.getAttribute('data-task-field') === 'title') dispatchElementEvent(targetNode, 'change');
		finishVoiceState(errorMessage);
		if (errorMessage) notify(errorMessage, 'warning');
	};
	try { recognition.start(); } catch (error) {
		clearVoiceState();
		resetVoiceButton(button);
		var startMessage = 'Voice input could not start' + (error && error.message ? ': ' + error.message : '.');
		setVoiceStatus(statusId, startMessage, false);
		notify(startMessage, 'warning');
	}
}
function stopVoiceInput() {
	if (!_voiceState.active || !_voiceState.recognition) return;
	try { _voiceState.recognition.stop(); } catch (error) { finishVoiceState(''); }
}
function toggleVoiceInput(button) {
	if (isReadOnly) return;
	if (!button || !button.getAttribute) return;
	var targetId = button.getAttribute('data-voice-target') || '';
	var statusId = button.getAttribute('data-voice-status') || '';
	if (!targetId) return;
	if (_voiceState.active) {
		if (_voiceState.targetId === targetId) { stopVoiceInput(); return; }
		_voicePendingStart = { targetId: targetId, button: button, statusId: statusId };
		stopVoiceInput();
		return;
	}
	startVoiceInput(targetId, button, statusId);
}

/* ── Task automation discussion (AI) ─────────────────────────────────────── */

function buildTaskAutomationPrompt() {
	return [
		'TASKCOMPASS_TASK_AUTOMATION',
		'You help a busy person rethink one task so it needs less effort now and can be automated or simplified over time.',
		'Read the task, its steps, its notes, its project and any synced SSOT snapshot and related tasks.',
		'Return ONLY strict JSON with this exact shape:',
		'{"summary":"one sentence diagnosis of why this task takes effort and the biggest opportunity","bestNextMove":"the single next move to try first","suggestions":[{"title":"short approach name","method":"2-3 sentences describing a genuinely different way to achieve the outcome","creativeAngle":"the non-obvious shortcut or insight","automationPotential":"high|medium|low","effortSaved":"brief expected effort saved","automationIdea":"concrete automation or trigger/input/output that reduces future effort","firstStep":"one small concrete action to try this approach","steps":["optional 2-4 short subtasks"]}],"tip":"one short rule for reducing effort on similar work"}',
		'Rules:',
		'- Give 3 to 5 suggestions, ordered from the lowest-effort/highest-leverage option first.',
		'- Explore different angles: one simpler method, one creative shortcut, one delegation/template/batching idea and at least one automation idea (script, AI prompt, rule, integration or recurring workflow).',
		'- If the task can be mostly automated, set automationPotential to high and describe the trigger, input and output.',
		'- If the task is already small, say so and suggest batching, templating or a quick win instead of over-engineering it.',
		'- Never invent private tools, accounts, budgets or facts; phrase optional tools as examples only.',
		'- Avoid generic productivity advice and do not merely restate the existing steps.',
		'- Keep titles under 80 characters, methods under 500 characters, first steps under 180 characters and each subtask under 120 characters.'
	].join('\n');
}
function buildTaskAutomationContext(task) {
	var project = task.projectId ? projectById(task.projectId) : null;
	var projectContext = null;
	if (project) {
		var projectSsot = normalizeProjectSsot(project.ssot);
		var ssotSnapshot = projectSsotHasSnapshot(project) ? {
			path: projectSsot.path,
			version: projectSsot.version,
			build: projectSsot.build,
			lastUpdated: projectSsot.lastUpdated,
			purpose: projectSsot.purpose,
			capabilities: projectSsot.capabilities.slice(-20)
		} : null;
		projectContext = {
			name: project.name,
			area: projectAreaIdOf(project),
			group: project.groupId && appGroupById(project.groupId) ? appGroupById(project.groupId).name : '',
			ssot: ssotSnapshot
		};
	}
	var relatedTasks = DB.tasks.filter(function (otherTask) {
		if (otherTask.id === task.id) return false;
		if (project) return otherTask.projectId === project.id;
		return otherTask.area === task.area;
	}).slice(0, 12).map(function (otherTask) {
		var next = nextOpenStep(otherTask);
		return {
			title: otherTask.title,
			status: otherTask.status,
			priority: otherTask.priority,
			nextStep: next ? next.text : ''
		};
	});
	return {
		today: todayIso(),
		task: aiTaskPayload(task),
		taskNotes: String(task.notes || '').slice(0, 3000),
		person: personNameOf(task.personId) || '',
		project: projectContext,
		relatedTasks: relatedTasks,
		context: {
			openTaskCount: DB.tasks.filter(function (otherTask) { return otherTask.status !== 'done'; }).length,
			userName: DB.profile && DB.profile.displayName ? DB.profile.displayName : ''
		}
	};
}
function normalizeTaskAutomationSuggestion(rawSuggestion, index) {
	if (!rawSuggestion || typeof rawSuggestion !== 'object' || Array.isArray(rawSuggestion)) return null;
	var title = cleanText(rawSuggestion.title, 120);
	if (!title) return null;
	var method = cleanText(rawSuggestion.method, 600);
	var creativeAngle = cleanText(rawSuggestion.creativeAngle, 360);
	var automationIdea = cleanText(rawSuggestion.automationIdea, 600);
	var firstStep = cleanText(rawSuggestion.firstStep, 240);
	if (!method && !creativeAngle && !automationIdea && !firstStep) return null;
	var potentialText = normText(rawSuggestion.automationPotential);
	var automationPotential = potentialText.indexOf('high') !== -1 ? 'high' : (potentialText.indexOf('low') !== -1 ? 'low' : 'medium');
	var rawSteps = Array.isArray(rawSuggestion.steps) ? rawSuggestion.steps : [];
	var steps = [];
	rawSteps.forEach(function (rawStep) {
		if (steps.length >= 5) return;
		var stepText = cleanText(typeof rawStep === 'string' ? rawStep : (rawStep && rawStep.text), 180);
		if (!stepText) return;
		if (steps.indexOf(stepText) !== -1) return;
		steps.push(stepText);
	});
	return {
		id: 'auto-' + index,
		title: title,
		method: method,
		creativeAngle: creativeAngle,
		automationPotential: automationPotential,
		effortSaved: cleanText(rawSuggestion.effortSaved, 200),
		automationIdea: automationIdea,
		firstStep: firstStep,
		steps: steps
	};
}
function normalizeTaskAutomationResult(parsed) {
	if (!parsed || typeof parsed !== 'object') return null;
	var suggestions = [];
	var rawSuggestions = Array.isArray(parsed.suggestions) ? parsed.suggestions : [];
	rawSuggestions.forEach(function (rawSuggestion, index) {
		if (suggestions.length >= 5) return;
		var suggestion = normalizeTaskAutomationSuggestion(rawSuggestion, index);
		if (suggestion) suggestions.push(suggestion);
	});
	if (!suggestions.length) return null;
	return {
		summary: cleanText(parsed.summary, 600),
		bestNextMove: cleanText(parsed.bestNextMove, 300),
		tip: cleanText(parsed.tip, 300),
		suggestions: suggestions
	};
}
function taskAutomationPotentialClass(potential) {
	if (potential === 'high') return 'is-high';
	if (potential === 'low') return 'is-low';
	return 'is-medium';
}
function renderTaskAutomationModalHtml() {
	if (!_taskAutomation) return '';
	var task = taskById(_taskAutomation.taskId);
	if (!_taskAutomation.taskId || !task) {
		return '<h2 class="tc-modal-title">Task not found</h2>'
			+ '<div class="tc-modal-actions"><button type="button" class="tc-btn" data-action="modal-close">Close</button></div>';
	}
	var html = '<h2 class="tc-modal-title">Smarter ways to do this</h2>'
		+ '<p class="tc-modal-text"><strong>Task:</strong> ' + esc(String(task.title || 'Untitled task').slice(0, 160)) + '</p>';
	if (_taskAutomation.status === 'loading') {
		html += '<p class="tc-modal-text">Reading the task, its steps and project context to find simpler, more creative and automated ways…</p>'
			+ '<div class="tc-modal-actions"><button type="button" class="tc-btn" data-action="modal-close">Cancel</button></div>';
		return html;
	}
	if (_taskAutomation.status === 'error') {
		html += '<div class="tc-modal-error">' + esc(_taskAutomation.error || 'The AI could not suggest alternatives.') + '</div>'
			+ '<div class="tc-modal-actions">'
			+ '<button type="button" class="tc-btn" data-action="modal-close">Close</button>'
			+ '<button type="button" class="tc-btn tc-btn-primary" data-action="task-automation-retry" data-task-id="' + esc(task.id) + '">Try again</button>'
			+ '</div>';
		return html;
	}
	if (_taskAutomation.summary) html += '<p class="tc-project-ai-summary">' + esc(_taskAutomation.summary) + '</p>';
	if (_taskAutomation.bestNextMove) html += '<div class="tc-automation-best"><strong>Try first:</strong> ' + esc(_taskAutomation.bestNextMove) + '</div>';
	html += '<div class="tc-automation-list">';
	_taskAutomation.suggestions.forEach(function (suggestion, index) {
		html += '<div class="tc-automation-card">'
			+ '<label class="tc-automation-head"><input type="checkbox" data-task-automation-index="' + index + '" checked>'
			+ '<span class="tc-automation-title">' + esc(suggestion.title) + '</span></label>'
			+ '<div class="tc-automation-meta">'
			+ '<span class="tc-automation-badge ' + taskAutomationPotentialClass(suggestion.automationPotential) + '">Automation: ' + esc(suggestion.automationPotential) + '</span>'
			+ (suggestion.effortSaved ? '<span class="tc-automation-meta-text">' + esc(suggestion.effortSaved) + '</span>' : '')
			+ '</div>';
		if (suggestion.method) html += '<p class="tc-automation-method">' + esc(suggestion.method) + '</p>';
		if (suggestion.creativeAngle) html += '<p class="tc-automation-line"><strong>Creative angle:</strong> ' + esc(suggestion.creativeAngle) + '</p>';
		if (suggestion.automationIdea) html += '<p class="tc-automation-line tc-automation-idea"><strong>Automation idea:</strong> ' + esc(suggestion.automationIdea) + '</p>';
		if (suggestion.firstStep) html += '<p class="tc-automation-line"><strong>First step:</strong> ' + esc(suggestion.firstStep) + '</p>';
		if (suggestion.steps.length) {
			html += '<ul class="tc-automation-steps">' + suggestion.steps.map(function (stepText) {
				return '<li>' + esc(stepText) + '</li>';
			}).join('') + '</ul>';
		}
		html += '</div>';
	});
	html += '</div>';
	if (_taskAutomation.tip) html += '<p class="tc-hint">' + esc(_taskAutomation.tip) + '</p>';
	html += '<p class="tc-hint">Adds each selected suggestion\'s step(s) as task steps and saves its automation idea in the task Description.</p>';
	html += '<div class="tc-modal-actions">'
		+ '<button type="button" class="tc-btn" data-action="modal-close">Close</button>'
		+ '<button type="button" class="tc-btn" data-action="task-automation-retry" data-task-id="' + esc(task.id) + '">Ask again</button>'
		+ '<button type="button" class="tc-btn tc-btn-primary" data-action="task-automation-add">Add selected to task</button>'
		+ '</div>';
	return html;
}
function updateTaskAutomationAddButton() {
	var boxes = document.querySelectorAll('[data-task-automation-index]');
	var selectedCount = 0;
	for (var i = 0; i < boxes.length; i++) if (boxes[i].checked) selectedCount++;
	var button = document.querySelector('[data-action="task-automation-add"]');
	if (!button) return;
	button.disabled = selectedCount === 0;
	button.textContent = selectedCount
		? 'Add ' + selectedCount + ' to task'
		: 'Add selected to task';
}
function runTaskAutomation(taskId) {
	if (isReadOnly || _aiBusy) return;
	if (!aiReady()) { notifyAiOff(); return; }
	var task = taskById(taskId);
	if (!task) return;
	_taskAutomation = { taskId: task.id, status: 'loading', summary: '', bestNextMove: '', tip: '', suggestions: [], error: '' };
	openModal(renderTaskAutomationModalHtml());
	requestAiJson(buildTaskAutomationPrompt(), JSON.stringify(buildTaskAutomationContext(task)), function (result) {
		if (!_taskAutomation || _taskAutomation.taskId !== task.id) return;
		if (result.kind !== 'ok') {
			_taskAutomation = { taskId: task.id, status: 'error', summary: '', bestNextMove: '', tip: '', suggestions: [], error: result.message || 'The AI could not suggest alternatives.' };
			openModal(renderTaskAutomationModalHtml());
			return;
		}
		if (result.warning) notify(String(result.warning), 'warning');
		var draft = normalizeTaskAutomationResult(result.parsed);
		if (!draft) {
			_taskAutomation = { taskId: task.id, status: 'error', summary: '', bestNextMove: '', tip: '', suggestions: [], error: 'The AI reply could not be read as suggestions. Try again.' };
			openModal(renderTaskAutomationModalHtml());
			return;
		}
		_taskAutomation = { taskId: task.id, status: 'ready', summary: draft.summary, bestNextMove: draft.bestNextMove, tip: draft.tip, suggestions: draft.suggestions, error: '' };
		openModal(renderTaskAutomationModalHtml());
		updateTaskAutomationAddButton();
	});
}
function addSelectedTaskAutomationSteps() {
	if (isReadOnly || !_taskAutomation || _taskAutomation.status !== 'ready') return;
	var task = taskById(_taskAutomation.taskId);
	if (!task) return;
	var boxes = document.querySelectorAll('[data-task-automation-index]');
	var selectedSuggestions = [];
	for (var i = 0; i < boxes.length; i++) {
		if (!boxes[i].checked) continue;
		var index = Number(boxes[i].getAttribute('data-task-automation-index'));
		if (_taskAutomation.suggestions[index]) selectedSuggestions.push(_taskAutomation.suggestions[index]);
	}
	if (!selectedSuggestions.length) { notify('Select at least one suggestion to add.', 'info'); return; }
	var knownStepTexts = {};
	task.steps.forEach(function (existingStep) { knownStepTexts[normText(existingStep.text)] = true; });
	var addedSteps = 0;
	selectedSuggestions.forEach(function (suggestion) {
		var stepTexts = suggestion.steps.length ? suggestion.steps.slice() : [];
		if (!stepTexts.length && suggestion.firstStep) stepTexts.push(suggestion.firstStep);
		if (!stepTexts.length && suggestion.title) stepTexts.push(suggestion.title);
		stepTexts.forEach(function (rawStepText) {
			if (task.steps.length >= 30) return;
			var stepText = cleanText(rawStepText, 300);
			if (!stepText) return;
			var key = normText(stepText);
			if (knownStepTexts[key]) return;
			knownStepTexts[key] = true;
			task.steps.push({ id: newId('stp'), text: stepText, done: false, minutes: 0 });
			addedSteps++;
		});
	});
	var noteLines = selectedSuggestions.map(function (suggestion) {
		var line = '- ' + suggestion.title;
		if (suggestion.automationIdea) line += ' - Automation: ' + suggestion.automationIdea;
		else if (suggestion.creativeAngle) line += ' - Idea: ' + suggestion.creativeAngle;
		else if (suggestion.method) line += ' - ' + suggestion.method;
		return line;
	});
	var existingNotes = String(task.notes || '').replace(/\s+$/, '');
	var notesAddition = 'AI automation options (' + todayIso() + '):\n' + noteLines.join('\n');
	task.notes = cleanText(existingNotes ? existingNotes + '\n\n' + notesAddition : notesAddition, 8000);
	task.updatedAt = nowIso();
	_taskAutomation = null;
	closeModal();
	persist();
	renderAll();
	notify(addedSteps
		? addedSteps + ' step' + (addedSteps === 1 ? '' : 's') + ' added and ideas saved in Description'
		: 'Those steps already exist - ideas saved in Description', addedSteps ? 'success' : 'info');
}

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

/* ── Shared task scope fields (Add task, task editor and habit scope) ───── */
function findProjectByNameInArea(rawName, areaId) {
	var wanted = cleanText(rawName, 80).replace(/\s+/g, ' ');
	if (!wanted || !isAreaId(areaId)) return null;
	var wantedLower = wanted.toLowerCase();
	var compactWanted = compactProjectKey(wanted);
	var compactMatch = null;
	var areaProjects = projectsInArea(areaId);
	for (var i = 0; i < areaProjects.length; i++) {
		var project = areaProjects[i];
		if (project.name.toLowerCase() === wantedLower) return project;
		if (compactWanted && !compactMatch && compactProjectKey(project.name) === compactWanted) compactMatch = project;
	}
	return compactMatch;
}
function taskScopeAreaOptionsHtml(selectedAreaId, allowEmpty) {
	var html = allowEmpty ? '<option value="">No category</option>' : '';
	currentAreas().forEach(function (area) {
		html += '<option value="' + esc(area.id) + '"' + (area.id === selectedAreaId ? ' selected' : '') + '>' + esc(area.label) + '</option>';
	});
	return html;
}
function taskScopeGroupOptionsHtml(areaId, selectedGroupId) {
	var html = '<option value="">No project group</option>';
	if (isAreaId(areaId)) {
		appGroupsForArea(areaId).forEach(function (group) {
			html += '<option value="' + esc(group.id) + '"' + (group.id === selectedGroupId ? ' selected' : '') + '>' + esc(group.name) + '</option>';
		});
	}
	return html;
}
function taskScopeProjectNamesFor(areaId, groupId, extraProjectId) {
	if (!isAreaId(areaId)) return [];
	var list = orderedProjectsForArea(areaId);
	if (groupId) list = list.filter(function (project) { return project.groupId === groupId; });
	var currentProject = extraProjectId ? projectById(extraProjectId) : null;
	if (currentProject && projectAreaIdOf(currentProject) === areaId && list.indexOf(currentProject) === -1 && (!groupId || currentProject.groupId === groupId)) list = list.concat([currentProject]);
	return list;
}
function taskScopeProjectDatalistOptionsHtml(areaId, groupId, extraProjectId) {
	return taskScopeProjectNamesFor(areaId, groupId, extraProjectId).map(function (project) {
		return '<option value="' + esc(project.name) + '"></option>';
	}).join('');
}
function taskScopeProjectSelectOptionsHtml(areaId, groupId, selectedProjectId, selectedProjectName) {
	var selectedId = '';
	var selectedProject = selectedProjectId ? projectById(selectedProjectId) : null;
	if (selectedProject && projectAreaIdOf(selectedProject) === areaId && (!groupId || (selectedProject.groupId || '') === groupId)) selectedId = selectedProject.id;
	if (!selectedId && selectedProjectName) {
		var byName = findProjectByNameInArea(selectedProjectName, areaId);
		if (byName && (!groupId || (byName.groupId || '') === groupId)) selectedId = byName.id;
	}
	var html = '<option value="">No project</option>';
	taskScopeProjectNamesFor(areaId, groupId, selectedId).forEach(function (project) {
		html += '<option value="' + esc(project.id) + '"' + (project.id === selectedId ? ' selected' : '') + '>' + esc(project.name) + '</option>';
	});
	return html;
}
function taskScopeEstimateOptionsHtml(selectedMinutes) {
	var selected = clampEstimateMinutes(selectedMinutes);
	var options = ESTIMATE_OPTIONS.slice();
	if (selected > 0 && options.indexOf(selected) === -1) {
		options.push(selected);
		options.sort(function (left, right) { return left - right; });
	}
	return options.map(function (minutes) {
		return '<option value="' + minutes + '"' + (minutes === selected ? ' selected' : '') + '>' + esc(formatEstimateOptionLabel(minutes)) + '</option>';
	}).join('');
}
function taskScopePriorityOptionsHtml(selectedPriority) {
	var selected = (selectedPriority === 'high' || selectedPriority === 'low') ? selectedPriority : 'normal';
	return PRIORITY_OPTIONS.map(function (option) {
		return '<option value="' + esc(option.value) + '"' + (option.value === selected ? ' selected' : '') + '>' + esc(option.label) + '</option>';
	}).join('');
}
function taskScopePersonPlaceholder(areaId) {
	if (areaId === 'requests') return 'Who requested it? e.g. Sarah';
	if (areaId === 'delegated') return 'Who is doing it? e.g. Mina';
	return 'Name';
}
function renderTaskScopeFieldHtml(fieldName, state) {
	state = state || {};
	var attrName = state.fieldAttr || 'data-task-field';
	var attr = ' ' + attrName + '="' + fieldName + '"';
	var disabledAttr = state.disabled ? ' disabled' : '';
	var readonlyAttr = state.readOnly ? ' readonly' : '';
	if (fieldName === 'lowEnergy') {
		return '<label class="tc-check-line"><input type="checkbox"' + attr + (state.lowEnergy ? ' checked' : '') + disabledAttr + '> <span>Boring or low-energy task - help me do it in small steps</span></label>';
	}
	if (fieldName === 'area') {
		return '<label class="tc-field"><span class="tc-field-label">Category</span><select class="tc-input"' + attr + disabledAttr + '>' + taskScopeAreaOptionsHtml(state.areaId || '', !!state.allowEmptyArea) + '</select></label>';
	}
	if (fieldName === 'groupId') {
		return '<label class="tc-field"><span class="tc-field-label">Project group (optional)</span><select class="tc-input"' + attr + disabledAttr + '>' + taskScopeGroupOptionsHtml(state.areaId || '', state.groupId || '') + '</select></label>';
	}
	if (fieldName === 'projectName') {
		return '<label class="tc-field tc-field-project"><span class="tc-field-label">Project (optional)</span><select class="tc-input tc-select"' + attr + disabledAttr + '>' + taskScopeProjectSelectOptionsHtml(state.areaId || '', state.groupId || '', state.projectId || '', state.projectName || '') + '</select></label>';
	}
	if (fieldName === 'personName') {
		return '<label class="tc-field"><span class="tc-field-label">' + esc(state.personLabel || 'Person (optional)') + '</span><input type="text" class="tc-input"' + attr + ' list="' + esc(state.personListId || 'tc-person-options') + '" maxlength="80" value="' + esc(state.personName || '') + '" placeholder="' + esc(taskScopePersonPlaceholder(state.areaId || '')) + '" autocomplete="off"' + readonlyAttr + '></label>';
	}
	if (fieldName === 'dueDate') {
		return '<label class="tc-field"><span class="tc-field-label">Due date</span><input type="date" class="tc-input"' + attr + ' value="' + esc(state.dueDate || '') + '"' + disabledAttr + '></label>';
	}
	if (fieldName === 'followUpDate') {
		return '<label class="tc-field"><span class="tc-field-label">Follow-up date</span><input type="date" class="tc-input"' + attr + ' value="' + esc(state.followUpDate || '') + '"' + disabledAttr + '></label>';
	}
	if (fieldName === 'estimateMinutes') {
		return '<label class="tc-field"><span class="tc-field-label">Estimate</span><select class="tc-input"' + attr + disabledAttr + '>' + taskScopeEstimateOptionsHtml(state.estimateMinutes || 0) + '</select></label>';
	}
	if (fieldName === 'priority') {
		return '<label class="tc-field"><span class="tc-field-label">Priority</span><select class="tc-input"' + attr + disabledAttr + '>' + taskScopePriorityOptionsHtml(state.priority || 'normal') + '</select></label>';
	}
	return '';
}
function renderTaskScopeFieldsHtml(fieldNames, state) {
	return (fieldNames || []).map(function (fieldName) { return renderTaskScopeFieldHtml(fieldName, state); }).join('');
}
function renderTaskScopeDatalistsHtml(state) {
	state = state || {};
	var html = '';
	if (state.personListId !== '') html += '<datalist id="' + esc(state.personListId || 'tc-person-options') + '">' + (DB && Array.isArray(DB.people) ? DB.people.map(function (person) { return '<option value="' + esc(person.name) + '"></option>'; }).join('') : '') + '</datalist>';
	return html;
}
function applyTaskAreaChange(task, nextAreaId) {
	if (!task) return;
	task.area = isAreaId(nextAreaId) ? nextAreaId : firstAreaId();
	if (task.projectId) {
		var linkedProject = projectById(task.projectId);
		if (!linkedProject || projectAreaIdOf(linkedProject) !== task.area) task.projectId = '';
	}
	if (task.groupId && !appGroupInArea(task.groupId, task.area)) task.groupId = '';
	if (task.area !== 'delegated' && task.status === 'waiting') task.status = 'open';
}
function applyTaskGroupSelection(task, rawGroupId) {
	if (!task) return;
	var group = rawGroupId ? appGroupInArea(rawGroupId, task.area) : null;
	var nextGroupId = group ? group.id : '';
	var project = task.projectId ? projectById(task.projectId) : null;
	if (project) {
		if ((project.groupId || '') !== nextGroupId) {
			task.projectId = '';
			task.groupId = nextGroupId;
		}
	} else {
		task.groupId = nextGroupId;
	}
}
function applyTaskProjectSelection(task, rawValue, selectedGroupId) {
	if (!task) return;
	var value = cleanText(rawValue, 80).replace(/\s+/g, ' ');
	var selectedGroup = selectedGroupId && appGroupInArea(selectedGroupId, task.area) ? appGroupInArea(selectedGroupId, task.area) : null;
	if (!value) {
		task.projectId = '';
		task.groupId = selectedGroup ? selectedGroup.id : '';
		return;
	}
	var existingProject = projectById(value) || findProjectByNameInArea(value, task.area);
	if (existingProject && projectAreaIdOf(existingProject) !== task.area) existingProject = null;
	if (existingProject) {
		task.projectId = existingProject.id;
		task.groupId = '';
		return;
	}
	if (/^prj_/i.test(value)) {
		task.projectId = '';
		task.groupId = selectedGroup ? selectedGroup.id : '';
		return;
	}
	var projectCountBefore = DB.projects.length;
	var nextProjectId = findOrCreateProject(value, task.area);
	if (DB.projects.length > projectCountBefore && selectedGroup) {
		var createdProject = projectById(nextProjectId);
		if (createdProject && !createdProject.groupId && appGroupInArea(selectedGroup.id, task.area)) createdProject.groupId = selectedGroup.id;
	}
	task.projectId = nextProjectId;
	task.groupId = '';
}
function applyTaskProjectNameChange(task, rawName, selectedGroupId) {
	if (!task) return;
	var typedName = cleanText(rawName, 80).replace(/\s+/g, ' ');
	var currentProject = task.projectId ? projectById(task.projectId) : null;
	var effectiveGroupId = projectGroupIdForTask(task);
	var fallbackGroupId = selectedGroupId && appGroupInArea(selectedGroupId, task.area) ? selectedGroupId : (effectiveGroupId && appGroupInArea(effectiveGroupId, task.area) ? effectiveGroupId : '');
	if (!typedName) {
		task.projectId = '';
		task.groupId = fallbackGroupId;
		return;
	}
	var existingProject = findProjectByNameInArea(typedName, task.area);
	if (existingProject) {
		task.projectId = existingProject.id;
		task.groupId = '';
		return;
	}
	var projectCountBefore = DB.projects.length;
	var nextProjectId = findOrCreateProject(typedName, task.area);
	if (DB.projects.length > projectCountBefore && fallbackGroupId) {
		var createdProject = projectById(nextProjectId);
		if (createdProject && !createdProject.groupId && appGroupInArea(fallbackGroupId, task.area)) createdProject.groupId = fallbackGroupId;
	}
	task.projectId = nextProjectId;
	task.groupId = '';
}

function renderDrawer() {
	cancelVoiceIfTargetIn(['tc-drawer-title', 'tc-drawer-description']);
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
	html += '<div class="tc-drawer-title-row">';
	html += '<textarea class="tc-drawer-title" id="tc-drawer-title" data-task-field="title" rows="1" maxlength="300" placeholder="Task name" autocomplete="off"' + readonlyAttr + ' aria-label="Task name">' + esc(task.title) + '</textarea>';
	if (!isReadOnly) html += '<button type="button" class="tc-btn tc-btn-sm tc-voice-btn" data-action="voice-toggle" data-voice-target="tc-drawer-title" data-voice-status="tc-drawer-title-voice-status" aria-pressed="false">Speak</button>';
	html += '</div>';
	html += '<div class="tc-voice-status" id="tc-drawer-title-voice-status" role="status" aria-live="polite"></div>';
	html += '<div class="tc-drawer-actions">';
	if (done) html += '<button type="button" class="tc-btn" data-action="reopen-task" data-task-id="' + esc(task.id) + '">Reopen task</button>';
	else html += '<button type="button" class="tc-btn tc-btn-primary" data-action="complete-task" data-task-id="' + esc(task.id) + '">Mark done</button>';
	html += '<button type="button" class="tc-btn" data-action="duplicate-task" data-task-id="' + esc(task.id) + '">Duplicate</button>';
	html += '<button type="button" class="tc-btn tc-btn-danger-ghost" data-action="drawer-delete" data-task-id="' + esc(task.id) + '">Delete</button>';
	html += '</div>';

	/* Description */
	html += '<div class="tc-drawer-block">';
	html += '<div class="tc-drawer-block-head"><span class="tc-drawer-block-label">Description</span>'
		+ (!isReadOnly ? '<button type="button" class="tc-btn tc-btn-sm tc-voice-btn" data-action="voice-toggle" data-voice-target="tc-drawer-description" data-voice-status="tc-drawer-description-voice-status" aria-pressed="false">Speak</button>' : '')
		+ '</div>';
	html += '<textarea id="tc-drawer-description" class="tc-input tc-drawer-description" data-task-field="notes" rows="6" maxlength="8000" placeholder="What is this task about? Add context, links or what done looks like."' + readonlyAttr + '>' + esc(task.notes) + '</textarea>';
	html += '<div class="tc-voice-status" id="tc-drawer-description-voice-status" role="status" aria-live="polite"></div>';
	html += '</div>';

	/* Smarter ways (AI) */
	if (!isReadOnly) {
		html += '<div class="tc-drawer-section">';
		html += '<div class="tc-drawer-section-title">Ways to do this <span class="tc-muted">(AI)</span></div>';
		html += '<p class="tc-hint tc-hint-tight">Want a different method, a creative shortcut or a way to automate this? Ask for alternatives that need less effort.</p>';
		html += '<div class="tc-ai-row"><button type="button" class="tc-btn tc-btn-ai tc-btn-sm" data-action="task-automation" data-task-id="' + esc(task.id) + '"' + (_aiBusy ? ' disabled' : '') + '>' + (_aiBusy ? 'Thinking…' : 'Suggest smarter ways (AI)') + '</button></div>';
		html += '</div>';
	}

	/* Images */
	html += renderDrawerImagesHtml(task);

	/* Details */
	html += '<div class="tc-drawer-section">';
	html += '<div class="tc-drawer-section-title">Details</div>';
	var drawerScopeState = {
		fieldAttr: 'data-task-field',
		areaId: task.area,
		groupId: projectGroupIdForTask(task),
		projectId: task.projectId,
		projectName: projectNameOf(task.projectId),
		personName: personNameOf(task.personId),
		personLabel: area.personLabel,
		dueDate: task.dueDate,
		followUpDate: task.followUpDate,
		estimateMinutes: task.estimateMinutes,
		priority: task.priority,
		lowEnergy: task.lowEnergy,
		disabled: isReadOnly,
		readOnly: isReadOnly,
		projectListId: 'tc-project-options',
		personListId: 'tc-person-options'
	};
	var drawerScopeFields = ['area', 'groupId', 'projectName'];
	if (taskScopeShowPersonField()) drawerScopeFields.push('personName');
	drawerScopeFields.push('dueDate');
	if (task.area === 'delegated' || task.status === 'waiting') drawerScopeFields.push('followUpDate');
	drawerScopeFields.push('estimateMinutes', 'priority');
	var drawerTimeInfo = taskTotalTimeInfo(task);
	html += '<div class="tc-form-grid">' + renderTaskScopeFieldsHtml(drawerScopeFields, drawerScopeState) + renderTaskScopeFieldHtml('lowEnergy', drawerScopeState) + renderTaskScopeDatalistsHtml(drawerScopeState) + '</div>';
	if (drawerTimeInfo.totalMinutes) {
		var drawerTimeSource = drawerTimeInfo.fromSteps
			? ' (from ' + drawerTimeInfo.timedStepCount + (drawerTimeInfo.timedStepCount !== drawerTimeInfo.stepCount ? ' of ' + drawerTimeInfo.stepCount : '') + ' subtask' + (drawerTimeInfo.stepCount === 1 ? '' : 's') + ')' + (drawerTimeInfo.ownMinutes && drawerTimeInfo.ownMinutes !== drawerTimeInfo.totalMinutes ? ' - task estimate: ' + formatMinutes(drawerTimeInfo.ownMinutes) : '')
			: ' (task estimate)';
		html += '<p class="tc-estimate-total" data-task-total-minutes="' + drawerTimeInfo.totalMinutes + '">Total time: <strong>' + esc(formatMinutes(drawerTimeInfo.totalMinutes)) + '</strong><span class="tc-muted">' + esc(drawerTimeSource) + '</span></p>';
	}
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
			var stepMinutesHtml = isReadOnly
				? (step.minutes ? '<span class="tc-step-min">' + esc(formatMinutes(step.minutes)) + '</span>' : '')
				: '<select class="tc-input tc-select tc-step-min" data-step-field="minutes" data-step-id="' + esc(step.id) + '" aria-label="Time for this step">' + taskScopeEstimateOptionsHtml(step.minutes || 0) + '</select>';
			html += '<div class="tc-step' + (step.done ? ' is-done' : '') + '">'
				+ '<input type="checkbox" class="tc-step-check" data-action="step-toggle" data-task-id="' + esc(task.id) + '" data-step-id="' + esc(step.id) + '"' + (step.done ? ' checked' : '') + disabledAttr + ' aria-label="Toggle step">'
				+ '<input type="text" class="tc-step-text" data-step-field="text" data-step-id="' + esc(step.id) + '" maxlength="300" value="' + esc(step.text) + '"' + readonlyAttr + ' aria-label="Step text">'
				+ stepMinutesHtml
				+ '<button type="button" class="tc-step-remove" data-action="step-remove" data-task-id="' + esc(task.id) + '" data-step-id="' + esc(step.id) + '" aria-label="Remove step">&#10005;</button>'
				+ '</div>';
		});
		html += '</div>';
	} else {
		html += '<p class="tc-empty">No steps yet. Break a big or boring task into steps (subtasks) and the Dashboard will offer only the next one. Each step can have its own time and the task total adds them up.</p>';
	}
	if (!isReadOnly) {
		html += '<div class="tc-step-add-row"><input type="text" class="tc-input" id="tc-step-new" maxlength="300" placeholder="Add a step (subtask) and press Enter"><select class="tc-input tc-select tc-step-new-minutes" id="tc-step-new-minutes" aria-label="Time for the new step">' + taskScopeEstimateOptionsHtml(0) + '</select><button type="button" class="tc-btn tc-btn-sm" data-action="step-add">Add step</button></div>';
		html += '<div class="tc-ai-row"><button type="button" class="tc-btn tc-btn-ai tc-btn-sm" data-action="ai-breakdown" data-task-id="' + esc(task.id) + '"' + (_aiBusy ? ' disabled' : '') + '>' + (_aiBusy ? 'Thinking…' : 'Break into small steps (AI)') + '</button></div>';
		html += '<p class="tc-hint">Steps are subtasks - set a time on each step and the total combines them. AI suggestions are a starting point - edit or remove any step.</p>';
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
	autoGrowDrawerTitle();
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
	autoGrowDrawerTitle();
}

function closeDrawer(silent) {
	cancelVoiceIfTargetIn(['tc-drawer-title', 'tc-drawer-description']);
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
	if (isTaskViewId(view)) DB.ui.lastTaskView = view;
	_editingTextEntryKind = '';
	_editingTextEntryId = '';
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
	} else if (isTaskViewId(view)) {
		/* Dashboard, All tasks and Done clear the project group filter; non-Tasks main tabs keep it so the Tasks menu restores when you return. */
		DB.ui.groupFilter = '';
	}
	closeDrawer(true);
	closeAddPanel(true);
	persistNavigationState();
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
	DB.ui.lastTaskView = targetAreaId;
	DB.ui.projectFilter = '';
	_captureArea = targetAreaId;
	_editingTextEntryKind = '';
	_editingTextEntryId = '';
	closeDrawer(true);
	closeAddPanel(true);
	persistNavigationState();
	renderAll();
	try { window.scrollTo(0, 0); } catch (error) { /* ignore */ }
}

function setAppGroupFilter(groupId) {
	if (!DB) return;
	var nextGroupId = (groupId === '__none__' || appGroupById(groupId)) ? groupId : '';
	if ((DB.ui.groupFilter || '') === nextGroupId && !DB.ui.projectFilter) return;
	DB.ui.groupFilter = nextGroupId;
	DB.ui.projectFilter = '';
	persistNavigationState();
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
			projectId: task.projectId || undefined,
			project: projectNameOf(task.projectId) || undefined,
			person: personNameOf(task.personId) || undefined,
			status: task.status,
			priority: task.priority,
			dueDate: task.dueDate || undefined,
			dueInDays: task.dueDate ? daysUntil(task.dueDate) : undefined,
			followUpDate: task.followUpDate || undefined,
			followUpInDays: task.followUpDate ? daysUntil(task.followUpDate) : undefined,
			estimateMinutes: task.estimateMinutes || undefined,
			totalMinutes: taskTotalMinutes(task) || undefined,
			lowEnergy: task.lowEnergy || undefined,
			stepsDone: progress.done,
			stepsTotal: progress.total,
			openSteps: (task.steps || []).filter(function (step) { return !step.done; }).slice(0, 5).map(function (step) { return { text: step.text.slice(0, 120), minutes: step.minutes || 0 }; }),
			nextStep: next ? next.text.slice(0, 120) : undefined,
			nextStepMinutes: (next && next.minutes) ? next.minutes : undefined,
			ageDays: daysSinceTimestamp(task.createdAt) || undefined
		};
	});
}

function activeAiDevProjectsForGuide() {
	var byProject = {};
	DB.tasks.forEach(function (task) {
		if (task.status === 'done' || !task.projectId) return;
		var project = projectById(task.projectId);
		if (!project) return;
		if (!byProject[project.id]) {
			byProject[project.id] = {
				id: project.id,
				name: project.name,
				category: areaLabel(projectAreaIdOf(project)),
				openCount: 0,
				highPriorityCount: 0,
				earliestDue: '',
				nextTasks: []
			};
		}
		var entry = byProject[project.id];
		entry.openCount++;
		if (task.priority === 'high') entry.highPriorityCount++;
		if (task.dueDate && (!entry.earliestDue || task.dueDate < entry.earliestDue)) entry.earliestDue = task.dueDate;
		if (entry.nextTasks.length < 4) {
			var next = nextOpenStep(task);
			entry.nextTasks.push({
				taskId: task.id,
				title: task.title.slice(0, 120),
				nextStep: next ? next.text.slice(0, 120) : '',
				nextStepMinutes: (next && next.minutes) ? next.minutes : undefined,
				estimateMinutes: task.estimateMinutes || undefined,
				priority: task.priority || 'normal',
				dueDate: task.dueDate || undefined,
				status: task.status
			});
		}
	});
	var list = Object.keys(byProject).map(function (id) { return byProject[id]; });
	list.sort(function (left, right) {
		if (right.highPriorityCount !== left.highPriorityCount) return right.highPriorityCount - left.highPriorityCount;
		if (left.earliestDue && right.earliestDue && left.earliestDue !== right.earliestDue) return left.earliestDue < right.earliestDue ? -1 : 1;
		if (left.earliestDue && !right.earliestDue) return -1;
		if (!left.earliestDue && right.earliestDue) return 1;
		return right.openCount - left.openCount;
	});
	return list.slice(0, 8);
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
		aiDevelopment: {
			enabled: DB.ui.aiDevMode !== false,
			promptWaitMinutes: AI_WAIT_OPTIONS.indexOf(Number(DB.ui.aiWaitMinutes)) !== -1 ? Number(DB.ui.aiWaitMinutes) : AI_WAIT_DEFAULT_MINUTES,
			promptWaitRangeMinutes: [5, 10],
			parallelTools: AI_PARALLEL_TOOL_OPTIONS.indexOf(Number(DB.ui.aiParallelTools)) !== -1 ? Number(DB.ui.aiParallelTools) : AI_PARALLEL_TOOLS_DEFAULT,
			activeProjects: activeAiDevProjectsForGuide()
		},
		tasks: tasksForAi(60)
	};
}

function buildGuidePrompt(budget, energy) {
	var lines = [];
	lines.push('TASKCOMPASS_PLAN');
	lines.push('You are TaskCompass, a calm planning assistant for one busy solo software developer. The task categories are listed in context.categories (defaults include quick personal wins, requests from other people, project work, delegated work and marketing).');
	lines.push('Read the JSON context and choose the best next actions for right now, in order.');
	lines.push('Return ONLY strict JSON, no markdown, with this exact shape:');
	lines.push('{"intro":"one short sentence","picks":[{"taskId":"existing id","reason":"why now, max 90 chars","nextAction":"the single concrete next step, max 120 chars","minutes":15}],"batches":[{"label":"short batch name","taskIds":["existing pick ids"],"why":"why doing these in one stretch is more effective"}],"waitFillers":[{"taskId":"existing id","reason":"why this fits a 5-10 min AI wait","minutes":5}],"parallelMoves":[{"taskId":"existing id","project":"existing project name","move":"test the ready tool / write the next prompt / merge","minutes":10,"why":"why this tool can move while another AI runs"}],"later":[{"taskId":"existing id","reason":"why not now, max 80 chars"}],"tip":"one short efficiency tip"}');
	lines.push('Rules:');
	lines.push('- Use ONLY task ids that exist in context.tasks; never invent tasks, tools, deadlines or people.');
	lines.push('- Pick at most ' + ((budget > 0 && budget <= 15) ? 3 : 5) + ' tasks, ordered best first.');
	lines.push('- Order picks by priority first (overdue, due today, follow-ups, high priority), then by how well the next action fits timeBudgetMinutes and the current energy.');
	lines.push('- When timeBudgetMinutes is above 0, only pick tasks whose next action fits inside that many minutes; favour tasks with a small next step.');
	lines.push('- When energy is "low" (boring or low energy), prefer one small open subtask (nextStepMinutes 5-15) or lowEnergy tasks and quick personal wins; put that concrete subtask in nextAction and never push a large block.');
	lines.push('- When two or more picks share the same project, project group or category, or switching setup is expensive, add a batches entry with those pick task ids so the user can stay in one stretch; label it clearly and explain why batching is more effective.');
	lines.push('- When aiDevelopment.enabled is true, the user develops up to aiDevelopment.parallelTools tools at the same time and each AI coding prompt takes about aiDevelopment.promptWaitMinutes minutes (5-10). Use context.aiDevelopment.activeProjects and the tasks/steps to suggest:');
	lines.push('  * waitFillers: 1 to 3 existing open tasks or small next subtasks that fit inside aiDevelopment.promptWaitMinutes (5-10 minutes), preferably from a different tool or quick personal wins, so an AI prompt wait is never dead time.');
	lines.push('  * parallelMoves: 1 to aiDevelopment.parallelTools existing tasks across the active projects that can move while another tool runs - testing a ready tool, writing the next prompt for another tool, reviewing or merging a finished change. Put the concrete move in move and the tool name in project; use only existing activeProjects names and task ids.');
	lines.push('- Aim for variety across categories when priorities are similar, but keep same-tool work together when batching is clearly better.');
	lines.push('- Keep the language simple and direct.');
	return lines.join('\n');
}

function runGuidePlan() {
	if (isReadOnly) return;
	if (_aiBusy) return;
	if (!aiReady()) { notifyAiOff(); return; }
	var budget = Number(DB.ui.timeBudget) || 0;
	var energy = DB.ui.energy === 'low' ? 'low' : 'normal';
	requestAiJson(buildGuidePrompt(budget, energy), JSON.stringify(buildGuideContext(budget, energy)), function (result) {
		handleGuideResponse(result, budget, energy);
	});
	updateGuideButton();
	renderGuideResult();
}

function handleGuideResponse(result, budget, energy) {
	if (!result || result.kind !== 'ok') {
		if (result && result.kind === 'unreadable' && result.rawText) {
			DB.guide = {
				generatedAt: nowIso(), invalid: true, rawText: String(result.rawText || '').slice(0, 4000),
				timeBudget: budget, energy: energy, intro: '', picks: [], later: [], tip: ''
			};
			persist();
			renderHeader(); updateGuideButton(); renderGuideResult();
			notify('The AI reply could not be read as a plan - the raw reply is shown below.', 'warning');
			return;
		}
		if (result && result.kind !== 'off' && result.kind !== 'busy' && result.kind !== 'readonly') {
			notify(result.message || 'The AI sent an empty reply - nothing changed. Try again.', result.kind === 'error' ? 'error' : 'warning');
		}
		renderHeader(); updateGuideButton(); renderGuideResult();
		return;
	}
	if (result.warning) notify(String(result.warning), 'warning');
	var parsed = result.parsed;
	if (!parsed || !Array.isArray(parsed.picks)) {
		DB.guide = {
			generatedAt: nowIso(), invalid: true, rawText: String(result.rawText || '').slice(0, 4000),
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
	var pickIds = {};
	picks.forEach(function (pick) { pickIds[pick.taskId] = true; });
	var batches = [];
	(Array.isArray(parsed.batches) ? parsed.batches : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || batches.length >= 4) return;
		var batchIds = [];
		(Array.isArray(entry.taskIds) ? entry.taskIds : []).forEach(function (rawTaskId) {
			var batchTaskId = String(rawTaskId || '');
			if (batchTaskId && pickIds[batchTaskId] && batchIds.indexOf(batchTaskId) === -1 && batchIds.length < 5) batchIds.push(batchTaskId);
		});
		if (batchIds.length < 2) return;
		batches.push({ label: cleanText(entry.label, 80), why: cleanText(entry.why, 160), taskIds: batchIds });
	});
	var waitFillers = [];
	(Array.isArray(parsed.waitFillers) ? parsed.waitFillers : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || waitFillers.length >= 4) return;
		var fillerTaskId = String(entry.taskId || '');
		if (!known[fillerTaskId]) return;
		var fillerTask = taskById(fillerTaskId);
		if (!fillerTask || fillerTask.status === 'done') return;
		if (waitFillers.some(function (filler) { return filler.taskId === fillerTaskId; })) return;
		waitFillers.push({
			taskId: fillerTaskId,
			reason: cleanText(entry.reason, 140),
			minutes: clampMinutes(entry.minutes) || (AI_WAIT_OPTIONS.indexOf(Number(DB.ui.aiWaitMinutes)) !== -1 ? Number(DB.ui.aiWaitMinutes) : AI_WAIT_DEFAULT_MINUTES)
		});
	});
	var parallelMoves = [];
	(Array.isArray(parsed.parallelMoves) ? parsed.parallelMoves : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || parallelMoves.length >= 4) return;
		var moveTaskId = String(entry.taskId || '');
		if (!known[moveTaskId]) return;
		var moveTask = taskById(moveTaskId);
		if (!moveTask || moveTask.status === 'done') return;
		if (parallelMoves.some(function (move) { return move.taskId === moveTaskId; })) return;
		parallelMoves.push({
			taskId: moveTaskId,
			project: cleanText(entry.project, 80) || projectNameOf(moveTask.projectId) || areaLabel(moveTask.area),
			move: cleanText(entry.move, 160) || (nextOpenStep(moveTask) ? nextOpenStep(moveTask).text : 'Move this tool forward while another AI runs'),
			minutes: clampMinutes(entry.minutes),
			why: cleanText(entry.why, 140)
		});
	});
	DB.guide = {
		generatedAt: nowIso(), intro: cleanText(parsed.intro, 300), picks: picks, batches: batches,
		waitFillers: waitFillers, parallelMoves: parallelMoves, later: later,
		tip: cleanText(parsed.tip, 300), timeBudget: budget, energy: energy,
		aiDevMode: DB.ui.aiDevMode !== false,
		aiWaitMinutes: AI_WAIT_OPTIONS.indexOf(Number(DB.ui.aiWaitMinutes)) !== -1 ? Number(DB.ui.aiWaitMinutes) : AI_WAIT_DEFAULT_MINUTES,
		aiParallelTools: AI_PARALLEL_TOOL_OPTIONS.indexOf(Number(DB.ui.aiParallelTools)) !== -1 ? Number(DB.ui.aiParallelTools) : AI_PARALLEL_TOOLS_DEFAULT,
		invalid: false, rawText: ''
	};
	persist();
	renderHeader(); updateGuideButton(); renderGuideResult();
}

function buildBreakdownPrompt() {
	return [
		'TASKCOMPASS_BREAKDOWN',
		'You break one task into concrete subtasks (steps) with realistic time estimates so a busy person can finish it one step at a time.',
		'Return ONLY strict JSON with this exact shape:',
		'{"steps":[{"text":"a concrete action","minutes":10}]}',
		'Rules:',
		'- Between 3 and 10 steps. Order them the way they should be done.',
		'- Put the easiest first step first, so starting feels light.',
		'- When task.estimateMinutes is more than 0, the step minutes should add up close to that estimate. When it is 0, choose realistic times.',
		'- Each step can take 5 to 480 minutes (up to one 8-hour workday). For multi-day tasks, split the work into day-sized steps.',
		'- Steps must be specific to the task. Do not add advice or extra text.',
		'- Keep each step text under 90 characters.'
	].join('\n');
}

function runBreakdown(taskId) {
	if (isReadOnly) return;
	if (_aiBusy) return;
	if (!aiReady()) { notifyAiOff(); return; }
	var task = taskById(taskId);
	if (!task) return;
	requestAiJson(buildBreakdownPrompt(), JSON.stringify({ today: todayIso(), task: aiTaskPayload(task) }), function (result) {
		if (result.kind !== 'ok') {
			if (result.kind !== 'off' && result.kind !== 'busy' && result.kind !== 'readonly') notify(result.message, result.kind === 'error' ? 'error' : 'warning');
			renderDrawer();
			return;
		}
		if (result.warning) notify(String(result.warning), 'warning');
		var parsed = result.parsed;
		var rawSteps = (parsed && Array.isArray(parsed.steps)) ? parsed.steps : [];
		var current = taskById(taskId);
		if (!current) { renderDrawer(); return; }
		var knownText = {};
		current.steps.forEach(function (step) { knownText[normText(step.text)] = true; });
		var added = 0;
		rawSteps.forEach(function (entry) {
			if (added >= 10) return;
			var text = cleanText(typeof entry === 'string' ? entry : (entry && entry.text), 300);
			if (!text) return;
			var key = normText(text);
			if (knownText[key]) return;
			knownText[key] = true;
			current.steps.push({ id: newId('stp'), text: text, done: false, minutes: clampEstimateMinutes(entry && entry.minutes) });
			added++;
		});
		if (!added) { renderDrawer(); notify('No new steps came back. Try again or add steps by hand.', 'info'); return; }
		current.updatedAt = nowIso();
		persist();
		renderAll();
		notify(added + ' small step' + (added === 1 ? '' : 's') + ' added', 'success');
	});
	renderDrawer();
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
		notify('Add who this is for first - list at least two people in Settings > People so the Assigned to field appears, or type @Name in the task title, then run the handoff planner.', 'warning');
		var personInput = document.querySelector('[data-task-field="personName"]');
		if (personInput) personInput.focus();
		return;
	}
	var contextJson = JSON.stringify({ today: todayIso(), person: person, task: aiTaskPayload(task) });
	requestAiJson(buildDelegatePrompt(), contextJson, function (result) {
		if (result.kind !== 'ok') {
			if (result.kind !== 'off' && result.kind !== 'busy' && result.kind !== 'readonly') notify(result.message, result.kind === 'error' ? 'error' : 'warning');
			renderDrawer();
			return;
		}
		if (result.warning) notify(String(result.warning), 'warning');
		var parsed = result.parsed;
		if (!parsed || typeof parsed !== 'object') { renderDrawer(); notify('The AI reply could not be read. Try again.', 'warning'); return; }
		var current = taskById(taskId);
		if (!current) { renderDrawer(); return; }
		if (typeof parsed.title === 'string' && parsed.title.trim()) current.title = cleanText(parsed.title, 300);
		if (typeof parsed.deliverable === 'string') current.deliverable = cleanText(parsed.deliverable, 300);
		if (Array.isArray(parsed.steps) && parsed.steps.length) {
			var steps = [];
			parsed.steps.slice(0, 8).forEach(function (entry) {
				var text = cleanText(typeof entry === 'string' ? entry : (entry && entry.text), 300);
				if (!text) return;
				steps.push({ id: newId('stp'), text: text, done: false, minutes: clampEstimateMinutes(entry && entry.minutes) });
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
	renderDrawer();
}

function buildMarketingPrompt() {
	return [
		'TASKCOMPASS_MARKETING',
		'You help a solo developer market the projects they build: simple websites, content and outreach that lead to paying users.',
		'Return ONLY strict JSON with this exact shape:',
		'{"intro":"one short sentence","tasks":[{"title":"a concrete marketing task","why":"why this helps in one line","estimateMinutes":30,"projectName":"which project or empty","steps":[{"text":"a small step","minutes":15}]}],"tip":"one short marketing tip"}',
		'Rules:',
		'- Suggest 3 to 6 practical tasks that can be done in under 2 hours each.',
		'- Prefer finishing what already exists (landing page, demo video, screenshots, posts, pricing page, emails) over vague advice.',
		'- Only use project names that appear in the context. Do not invent facts about the projects.',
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
	requestAiJson(buildMarketingPrompt(), contextJson, function (result) {
		if (result.kind !== 'ok') {
			if (result.kind !== 'off' && result.kind !== 'busy' && result.kind !== 'readonly') notify(result.message, result.kind === 'error' ? 'error' : 'warning');
			renderMarketingResult();
			return;
		}
		if (result.warning) notify(String(result.warning), 'warning');
		var parsed = result.parsed;
		if (!parsed || !Array.isArray(parsed.tasks)) {
			renderMarketingResult();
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
				if (text) steps.push({ id: newId('stp'), text: text, done: false, minutes: clampEstimateMinutes(step && step.minutes) });
			});
			_marketingSuggestions.push({
				title: title,
				why: cleanText(entry.why, 160),
				estimateMinutes: clampEstimateMinutes(entry.estimateMinutes),
				projectName: cleanText(entry.projectName, 80),
				steps: steps
			});
		});
		renderMarketingResult();
	});
	renderMarketingResult();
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
		host.innerHTML = '';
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

/* ── Year and month plan: targets, milestones, guided UI and AI ───────────
   The plan is a thin layer on top of tasks: a few yearly targets, each with
   a handful of checkable milestones that carry a month (YYYY-MM). The plan
   view guides the user (starter picks, templates, AI drafts that only save
   when confirmed), the Focus view shows a small this-month strip, and AI
   helpers always validate ids, names and dates against the real data. ──── */

var PLAN_TABS = [{ id: 'year', label: 'Year' }, { id: 'month', label: 'Month' }];

function planSelectedYear() {
	var yearNumber = Number(DB.ui.planYear);
	if (!isFinite(yearNumber) || yearNumber < 2000 || yearNumber > 2100) yearNumber = currentPlanYearNumber();
	return Math.round(yearNumber);
}
function planSelectedMonth() {
	return validPlanMonthKey(DB.ui.planMonth) ? DB.ui.planMonth : currentPlanMonthKey();
}
function planYearOfMonth(monthKey) {
	var yearNumber = Number(String(monthKey || '').slice(0, 4));
	return (isFinite(yearNumber) && yearNumber >= 2000 && yearNumber <= 2100) ? yearNumber : currentPlanYearNumber();
}
function planMonthLabel(monthKey) {
	if (!validPlanMonthKey(monthKey)) return String(monthKey || '');
	var parts = monthKey.split('-');
	return new Date(Number(parts[0]), Number(parts[1]) - 1, 1).toLocaleDateString('en-CA', { month: 'long', year: 'numeric' });
}
function planMonthShortLabel(monthKey) {
	if (!validPlanMonthKey(monthKey)) return String(monthKey || '');
	var parts = monthKey.split('-');
	return new Date(Number(parts[0]), Number(parts[1]) - 1, 1).toLocaleDateString('en-CA', { month: 'short', year: 'numeric' });
}
function planDaysInMonth(monthKey) {
	if (!validPlanMonthKey(monthKey)) return 30;
	var parts = monthKey.split('-');
	return new Date(Number(parts[0]), Number(parts[1]), 0).getDate();
}
function planClampDateToMonth(dateStr, monthKey) {
	if (!validPlanMonthKey(monthKey)) return '';
	var maxDay = planDaysInMonth(monthKey);
	var day = 15;
	var dayMatch = /^\d{4}-\d{2}-(\d{2})/.exec(String(dateStr || ''));
	if (dayMatch) day = Number(dayMatch[1]);
	if (!isFinite(day) || day < 1) day = 15;
	if (day > maxDay) day = maxDay;
	return monthKey + '-' + pad2(day);
}
function planSuggestedMonths(yearNumber, count) {
	var targetYear = Number(yearNumber) || currentPlanYearNumber();
	var startMonth = targetYear === currentPlanYearNumber() ? (new Date().getMonth() + 1) : 1;
	var remainingMonths = 12 - startMonth + 1;
	var months = [];
	var wanted = Math.max(1, Number(count) || 1);
	for (var index = 0; index < wanted; index++) {
		var fraction = (index + 1) / (wanted + 1);
		var offset = Math.floor((remainingMonths - 1) * fraction + 0.5);
		var monthNumber = Math.min(12, startMonth + offset);
		months.push(targetYear + '-' + pad2(monthNumber));
	}
	return months;
}
function planClampMonthToYear(monthStr, yearNumber) {
	var targetYear = Number(yearNumber) || currentPlanYearNumber();
	if (validPlanMonthKey(monthStr)) return targetYear + '-' + String(monthStr).slice(5, 7);
	return planSuggestedMonths(targetYear, 1)[0];
}
function planClampEstimate(minutes) {
	var value = clampMinutes(minutes);
	if (!value) return 30;
	if (value < 15) return 15;
	if (value > 60) return 60;
	return value;
}
function planTargetById(targetId) {
	if (!DB || !DB.plan || !targetId) return null;
	for (var index = 0; index < DB.plan.targets.length; index++) {
		if (DB.plan.targets[index].id === targetId) return DB.plan.targets[index];
	}
	return null;
}
function planMilestoneInTarget(target, milestoneId) {
	if (!target || !milestoneId) return null;
	for (var index = 0; index < target.milestones.length; index++) {
		if (target.milestones[index].id === milestoneId) return target.milestones[index];
	}
	return null;
}
function planTargetsForYear(yearNumber) {
	if (!DB || !DB.plan) return [];
	var wantedYear = Number(yearNumber);
	return DB.plan.targets.filter(function (target) { return target.targetYear === wantedYear; });
}
function planTargetProgress(target) {
	var total = target && target.milestones ? target.milestones.length : 0;
	var done = 0;
	if (target && target.milestones) target.milestones.forEach(function (milestone) { if (milestone.done) done++; });
	return {
		done: done,
		total: total,
		percent: total ? Math.round((done / total) * 100) : 0,
		allDone: total > 0 && done === total
	};
}
function planMilestonesForMonth(monthKey) {
	var list = [];
	if (!DB || !DB.plan) return list;
	DB.plan.targets.forEach(function (target) {
		if (target.status !== 'active') return;
		target.milestones.forEach(function (milestone) {
			if (milestone.targetMonth === monthKey) list.push({ target: target, milestone: milestone });
		});
	});
	return list;
}
function planOverdueMilestones() {
	var currentMonth = currentPlanMonthKey();
	var list = [];
	if (!DB || !DB.plan) return list;
	DB.plan.targets.forEach(function (target) {
		if (target.status !== 'active') return;
		target.milestones.forEach(function (milestone) {
			if (!milestone.done && milestone.targetMonth < currentMonth) list.push({ target: target, milestone: milestone });
		});
	});
	return list;
}
function planOpenMilestonesDueThisMonthCount() {
	var currentMonth = currentPlanMonthKey();
	var count = 0;
	if (!DB || !DB.plan) return count;
	DB.plan.targets.forEach(function (target) {
		if (target.status !== 'active') return;
		target.milestones.forEach(function (milestone) {
			if (!milestone.done && milestone.targetMonth === currentMonth) count++;
		});
	});
	return count;
}
function planDefaultMilestoneMonth(target) {
	if (!target) return currentPlanMonthKey();
	if (target.targetYear === currentPlanYearNumber()) return currentPlanMonthKey();
	return planSuggestedMonths(target.targetYear, 1)[0];
}
function planMilestoneMonthOptionsHtml(yearNumber, selectedMonth) {
	var options = '';
	for (var monthNumber = 1; monthNumber <= 12; monthNumber++) {
		var monthKey = yearNumber + '-' + pad2(monthNumber);
		var monthLabelText = new Date(yearNumber, monthNumber - 1, 1).toLocaleDateString('en-CA', { month: 'long', year: 'numeric' });
		options += '<option value="' + monthKey + '"' + (monthKey === selectedMonth ? ' selected' : '') + '>' + esc(monthLabelText) + '</option>';
	}
	return options;
}
/* ── Plan scope: targets and milestones always carry a category (area),
   optionally a project group and an app inside it. AI task creation reads
   this resolved scope so generated tasks land in the right category. ── */

function planGroupAreaIdIn(database, group) {
	if (!group) return '';
	return group.areaId && areaIdExists(database, group.areaId) ? group.areaId : projectAreaFallbackIdFor(database);
}
function planProjectAreaIdIn(database, project) {
	if (!project) return '';
	return project.areaId && areaIdExists(database, project.areaId) ? project.areaId : projectAreaFallbackIdFor(database);
}
function planFindAreaIdByNameIn(database, rawName) {
	var wanted = normText(rawName);
	if (!wanted) return '';
	var list = (database && Array.isArray(database.areas)) ? database.areas : [];
	for (var index = 0; index < list.length; index++) {
		if (normText(list[index].label) === wanted) return list[index].id;
	}
	return '';
}
function planAreaLabelIn(database, areaId) {
	if (!areaId) return '';
	var list = (database && Array.isArray(database.areas)) ? database.areas : [];
	for (var index = 0; index < list.length; index++) {
		if (list[index].id === areaId) return list[index].label;
	}
	return '';
}
function planFindGroupInDatabase(database, groupId, areaId, rawName) {
	var groups = (database && Array.isArray(database.appGroups)) ? database.appGroups : [];
	if (groupId) {
		for (var index = 0; index < groups.length; index++) {
			if (groups[index].id === groupId) {
				if (areaId && planGroupAreaIdIn(database, groups[index]) !== areaId) return null;
				return groups[index];
			}
		}
		return null;
	}
	var wanted = normText(rawName);
	if (!wanted) return null;
	var compactWanted = compactProjectKey(rawName);
	var exactMatch = null;
	var compactMatch = null;
	for (var groupIndex = 0; groupIndex < groups.length; groupIndex++) {
		var candidate = groups[groupIndex];
		if (areaId && planGroupAreaIdIn(database, candidate) !== areaId) continue;
		if (!exactMatch && normText(candidate.name) === wanted) exactMatch = candidate;
		if (!compactMatch && compactWanted && compactProjectKey(candidate.name) === compactWanted) compactMatch = candidate;
	}
	return exactMatch || compactMatch;
}
function planFindProjectInDatabase(database, projectId, areaId, groupId, rawName) {
	var projects = (database && Array.isArray(database.projects)) ? database.projects : [];
	if (projectId) {
		for (var index = 0; index < projects.length; index++) {
			if (projects[index].id === projectId) {
				if (areaId && planProjectAreaIdIn(database, projects[index]) !== areaId) return null;
				if (groupId && projects[index].groupId !== groupId) return null;
				return projects[index];
			}
		}
		return null;
	}
	var wanted = normText(rawName);
	if (!wanted) return null;
	var compactWanted = compactProjectKey(rawName);
	var exactMatch = null;
	var compactMatch = null;
	for (var projectIndex = 0; projectIndex < projects.length; projectIndex++) {
		var candidate = projects[projectIndex];
		if (areaId && planProjectAreaIdIn(database, candidate) !== areaId) continue;
		if (groupId && candidate.groupId !== groupId) continue;
		if (!exactMatch && normText(candidate.name) === wanted) exactMatch = candidate;
		if (!compactMatch && compactWanted && compactProjectKey(candidate.name) === compactWanted) compactMatch = candidate;
	}
	return exactMatch || compactMatch;
}
/* Resolve a plan scope from ids or names (AI drafts and settings copies use names).
   A group or app only sticks when it belongs to the chosen category; when no
   category resolves, fallbackAreaId (when given) keeps the scope valid. */
function planResolveScope(rawScope, database, fallbackAreaId) {
	var raw = rawScope || {};
	var data = database || DB;
	var areaId = '';
	if (raw.areaId && areaIdExists(data, raw.areaId)) areaId = raw.areaId;
	else if (raw.areaName) areaId = planFindAreaIdByNameIn(data, raw.areaName);
	var group = planFindGroupInDatabase(data, raw.groupId || '', areaId, raw.groupName || '');
	if (group && !areaId) areaId = planGroupAreaIdIn(data, group);
	if (group && areaId && planGroupAreaIdIn(data, group) !== areaId) group = null;
	var project = planFindProjectInDatabase(data, raw.projectId || '', areaId, group ? group.id : '', raw.projectName || '');
	if (project) {
		var projectAreaId = planProjectAreaIdIn(data, project);
		if (!areaId) areaId = projectAreaId;
		if (!group && project.groupId) {
			var linkedGroup = planFindGroupInDatabase(data, project.groupId, areaId, '');
			if (linkedGroup) group = linkedGroup;
		}
	}
	if (!areaId && fallbackAreaId) areaId = fallbackAreaId;
	return { areaId: areaId, groupId: group ? group.id : '', projectId: project ? project.id : '' };
}
function planScopeNames(scope, database) {
	var data = database || DB;
	var areaId = scope && scope.areaId ? scope.areaId : '';
	var group = scope && scope.groupId ? planFindGroupInDatabase(data, scope.groupId, '', '') : null;
	var project = scope && scope.projectId ? planFindProjectInDatabase(data, scope.projectId, '', '', '') : null;
	return {
		areaName: planAreaLabelIn(data, areaId),
		groupName: group ? group.name : '',
		projectName: project ? project.name : ''
	};
}
function planTargetScope(target) {
	if (!target) return { areaId: '', groupId: '', projectId: '' };
	return planResolveScope({ areaId: target.areaId, groupId: target.groupId, projectId: target.projectId }, DB, projectAreaFallbackIdFor(DB));
}
/* A milestone inherits the target scope unless it carries its own valid
   category override (normalizePlan stores the whole override trio). */
function planMilestoneScope(target, milestone) {
	if (milestone && (milestone.areaId || milestone.groupId || milestone.projectId)) {
		var resolved = planResolveScope({ areaId: milestone.areaId, groupId: milestone.groupId, projectId: milestone.projectId }, DB, '');
		if (resolved.areaId) return resolved;
	}
	return planTargetScope(target);
}
function planProjectsForScope(scope) {
	if (!scope || !scope.areaId) return [];
	if (scope.projectId) {
		var linkedProject = projectById(scope.projectId);
		return linkedProject ? [linkedProject] : [];
	}
	if (scope.groupId) return projectsInGroup(scope.groupId, scope.areaId);
	return projectsInArea(scope.areaId);
}
/* Keep an AI chosen app only when it lives inside the base scope; never let a
   generated task escape the category or group it belongs to. */
function planNarrowScopeForTask(baseScope, source) {
	var allowedProjects = planProjectsForScope(baseScope);
	var chosenProject = null;
	if (baseScope && baseScope.projectId) {
		chosenProject = projectById(baseScope.projectId);
	} else if (source) {
		if (source.projectId) chosenProject = projectById(source.projectId);
		else if (source.projectName) chosenProject = planFindProjectInDatabase(DB, '', baseScope.areaId, baseScope.groupId || '', source.projectName);
		if (chosenProject && !allowedProjects.some(function (project) { return project.id === chosenProject.id; })) chosenProject = null;
	}
	return { areaId: baseScope.areaId, groupId: baseScope.groupId || (chosenProject && chosenProject.groupId ? chosenProject.groupId : ''), projectId: chosenProject ? chosenProject.id : '' };
}
function planScopeChipsHtml(scope) {
	if (!scope || !scope.areaId || !isAreaId(scope.areaId)) return '';
	var html = '<span class="tc-area-badge">' + esc(areaLabel(scope.areaId)) + '</span>';
	if (scope.groupId) {
		var group = appGroupById(scope.groupId);
		if (group) html += '<span class="tc-chip" title="Project group">' + esc(group.name) + '</span>';
	}
	if (scope.projectId) {
		var projectName = projectNameOf(scope.projectId);
		if (projectName) html += '<span class="tc-chip">' + esc(projectName) + '</span>';
	}
	return html;
}
function planScopePlainText(scope) {
	var parts = [];
	if (scope && scope.areaId && isAreaId(scope.areaId)) parts.push(areaLabel(scope.areaId));
	if (scope && scope.groupId) {
		var group = appGroupById(scope.groupId);
		if (group) parts.push(group.name);
	}
	if (scope && scope.projectId) {
		var projectName = projectNameOf(scope.projectId);
		if (projectName) parts.push(projectName);
	}
	return esc(parts.join(' · '));
}
function planResolveAreaByName(rawName) {
	var wanted = normText(rawName);
	if (!wanted) return '';
	var list = currentAreas();
	for (var index = 0; index < list.length; index++) {
		if (normText(list[index].label) === wanted) return list[index].id;
	}
	return projectAreaFallbackIdFor(DB);
}
function planResolveProjectId(areaId, rawName, rawProjectId) {
	if (!areaId) return '';
	if (rawProjectId) {
		var byId = projectById(rawProjectId);
		if (byId && projectAreaIdOf(byId) === areaId) return byId.id;
	}
	var project = planFindProjectByNameInArea(areaId, rawName);
	return project ? project.id : '';
}
function planFindProjectByNameInArea(areaId, rawName) {
	if (!areaId || !normText(rawName)) return null;
	var lowered = normText(rawName);
	var compact = compactProjectKey(rawName);
	var exactProject = null;
	var compactProject = null;
	projectsInArea(areaId).forEach(function (project) {
		if (!exactProject && normText(project.name) === lowered) exactProject = project;
		if (!compactProject && compact && compactProjectKey(project.name) === compact) compactProject = project;
	});
	return exactProject || compactProject;
}
function planTargetsPerYearCount(yearNumber, ignoreTargetId) {
	var count = 0;
	DB.plan.targets.forEach(function (target) {
		if (ignoreTargetId && target.id === ignoreTargetId) return;
		if (target.targetYear === yearNumber) count++;
	});
	return count;
}
function planTargetFromInput(raw) {
	if (!raw || typeof raw !== 'object') return null;
	var title = cleanText(raw.title, PLAN_TARGET_TITLE_MAX).replace(/\s+/g, ' ');
	if (!title) return null;
	var yearNumber = Number(raw.targetYear);
	if (!isFinite(yearNumber) || yearNumber < 2000 || yearNumber > 2100) yearNumber = currentPlanYearNumber();
	yearNumber = Math.round(yearNumber);
	var targetScope = planResolveScope(raw, DB, projectAreaFallbackIdFor(DB));
	var target = {
		id: newId('tgt'),
		title: title,
		why: cleanText(raw.why, PLAN_TARGET_WHY_MAX),
		areaId: targetScope.areaId,
		groupId: targetScope.groupId,
		projectId: targetScope.projectId,
		targetYear: yearNumber,
		status: 'active',
		milestones: [],
		createdAt: nowIso(),
		updatedAt: nowIso()
	};
	(Array.isArray(raw.milestones) ? raw.milestones : []).forEach(function (entry) {
		if (!entry || target.milestones.length >= PLAN_MILESTONES_PER_TARGET_LIMIT) return;
		var milestoneTitle = cleanText(typeof entry === 'string' ? entry : entry.title, PLAN_MILESTONE_TITLE_MAX).replace(/\s+/g, ' ');
		if (!milestoneTitle) return;
		var milestoneMonth = planClampMonthToYear(entry && typeof entry === 'object' ? entry.targetMonth : '', yearNumber);
		target.milestones.push({ id: newId('mst'), title: milestoneTitle, targetMonth: milestoneMonth, done: false, doneAt: '', areaId: '', groupId: '', projectId: '' });
	});
	return target;
}
function addPlanTarget(raw) {
	if (isReadOnly) return '';
	var yearNumber = Number(raw && raw.targetYear);
	if (!isFinite(yearNumber) || yearNumber < 2000 || yearNumber > 2100) yearNumber = planSelectedYear();
	yearNumber = Math.round(yearNumber);
	var title = cleanText(raw && raw.title, PLAN_TARGET_TITLE_MAX).replace(/\s+/g, ' ');
	if (!title) return '';
	if (planTargetsPerYearCount(yearNumber) >= PLAN_TARGETS_PER_YEAR_LIMIT) { notify('A year can hold up to ' + PLAN_TARGETS_PER_YEAR_LIMIT + ' targets - mark one done or remove one first.', 'info'); return ''; }
	if (DB.plan.targets.length >= PLAN_TARGETS_TOTAL_LIMIT) { notify('The plan already holds ' + PLAN_TARGETS_TOTAL_LIMIT + ' targets - remove one first.', 'info'); return ''; }
	var loweredTitle = title.toLowerCase();
	var duplicate = false;
	DB.plan.targets.forEach(function (target) {
		if (target.targetYear === yearNumber && target.title.toLowerCase() === loweredTitle) duplicate = true;
	});
	if (duplicate) { notify('A target with that name already exists in ' + yearNumber + '.', 'info'); return ''; }
	var input = {};
	Object.keys(raw || {}).forEach(function (key) { input[key] = raw[key]; });
	input.title = title;
	input.targetYear = yearNumber;
	var target = planTargetFromInput(input);
	if (!target) return '';
	DB.plan.targets.push(target);
	persist();
	renderAll();
	notify('Target added to ' + yearNumber, 'success');
	return target.id;
}
function updatePlanTarget(targetId, raw) {
	if (isReadOnly || !raw) return false;
	var target = planTargetById(targetId);
	if (!target) return false;
	var title = cleanText(raw.title, PLAN_TARGET_TITLE_MAX).replace(/\s+/g, ' ');
	if (!title) return false;
	var loweredTitle = title.toLowerCase();
	var duplicate = false;
	DB.plan.targets.forEach(function (entry) {
		if (entry.id !== targetId && entry.targetYear === target.targetYear && entry.title.toLowerCase() === loweredTitle) duplicate = true;
	});
	if (duplicate) { notify('Another target in ' + target.targetYear + ' already uses that name.', 'info'); return false; }
	target.title = title;
	target.why = cleanText(raw.why, PLAN_TARGET_WHY_MAX);
	var hasGroupField = Object.prototype.hasOwnProperty.call(raw, 'groupId');
	var hasProjectField = Object.prototype.hasOwnProperty.call(raw, 'projectId');
	var updateScope = planResolveScope({
		areaId: raw.areaId, areaName: raw.areaName,
		groupId: hasGroupField ? raw.groupId : (target.groupId || ''), groupName: raw.groupName,
		projectId: hasProjectField ? raw.projectId : (target.projectId || ''), projectName: raw.projectName
	}, DB, projectAreaFallbackIdFor(DB));
	target.areaId = updateScope.areaId;
	target.groupId = updateScope.groupId;
	target.projectId = updateScope.projectId;
	if (Array.isArray(raw.milestones)) {
		var existingById = {};
		target.milestones.forEach(function (milestone) { existingById[milestone.id] = milestone; });
		var nextMilestones = [];
		raw.milestones.forEach(function (entry) {
			if (!entry || nextMilestones.length >= PLAN_MILESTONES_PER_TARGET_LIMIT) return;
			var milestoneTitle = cleanText(entry.title, PLAN_MILESTONE_TITLE_MAX).replace(/\s+/g, ' ');
			if (!milestoneTitle) return;
			var milestoneMonth = planClampMonthToYear(entry.targetMonth, target.targetYear);
			var existingMilestone = entry.id ? existingById[entry.id] : null;
			if (existingMilestone) {
				existingMilestone.title = milestoneTitle;
				existingMilestone.targetMonth = milestoneMonth;
				nextMilestones.push(existingMilestone);
			} else {
				nextMilestones.push({ id: newId('mst'), title: milestoneTitle, targetMonth: milestoneMonth, done: false, doneAt: '', areaId: '', groupId: '', projectId: '' });
			}
		});
		target.milestones = nextMilestones;
	}
	target.updatedAt = nowIso();
	persist();
	renderAll();
	notify('Target saved', 'success');
	return true;
}
function setPlanTargetStatus(targetId, status) {
	if (isReadOnly) return;
	var target = planTargetById(targetId);
	if (!target) return;
	var nextStatus = (status === 'done' || status === 'dropped' || status === 'active') ? status : 'active';
	if (target.status === nextStatus) return;
	target.status = nextStatus;
	target.updatedAt = nowIso();
	persist();
	renderAll();
	notify(nextStatus === 'done' ? 'Target marked done' : (nextStatus === 'dropped' ? 'Target moved to dropped' : 'Target reopened'), 'info');
}
function removePlanTarget(targetId) {
	if (isReadOnly) return;
	var before = DB.plan.targets.length;
	DB.plan.targets = DB.plan.targets.filter(function (target) { return target.id !== targetId; });
	if (DB.plan.targets.length === before) return;
	if (_planMilestoneDraft && _planMilestoneDraft.targetId === targetId) _planMilestoneDraft = null;
	if (_planNewTarget && _planNewTarget.editingTargetId === targetId) _planNewTarget = null;
	persist();
	renderAll();
	notify('Target removed', 'info');
}
function addPlanMilestone(targetId, rawTitle, rawMonth) {
	if (isReadOnly) return '';
	var target = planTargetById(targetId);
	if (!target) return '';
	var title = cleanText(rawTitle, PLAN_MILESTONE_TITLE_MAX).replace(/\s+/g, ' ');
	if (!title) return '';
	if (target.milestones.length >= PLAN_MILESTONES_PER_TARGET_LIMIT) { notify('A target can hold up to ' + PLAN_MILESTONES_PER_TARGET_LIMIT + ' milestones.', 'info'); return ''; }
	var monthKey = validPlanMonthKey(rawMonth) ? planClampMonthToYear(rawMonth, target.targetYear) : planDefaultMilestoneMonth(target);
	var loweredTitle = title.toLowerCase();
	var duplicate = target.milestones.some(function (milestone) {
		return milestone.title.toLowerCase() === loweredTitle && milestone.targetMonth === monthKey;
	});
	if (duplicate) { notify('That milestone is already on the target for ' + planMonthLabel(monthKey) + '.', 'info'); return ''; }
	var milestone = { id: newId('mst'), title: title, targetMonth: monthKey, done: false, doneAt: '', areaId: '', groupId: '', projectId: '' };
	target.milestones.push(milestone);
	target.updatedAt = nowIso();
	persist();
	renderAll();
	notify('Milestone added', 'success');
	return milestone.id;
}
function updatePlanMilestone(targetId, milestoneId, raw) {
	if (isReadOnly || !raw) return;
	var target = planTargetById(targetId);
	var milestone = target ? planMilestoneInTarget(target, milestoneId) : null;
	if (!target || !milestone) return;
	var title = cleanText(raw.title, PLAN_MILESTONE_TITLE_MAX).replace(/\s+/g, ' ');
	if (!title) return;
	milestone.title = title;
	if (raw.targetMonth) milestone.targetMonth = planClampMonthToYear(raw.targetMonth, target.targetYear);
	target.updatedAt = nowIso();
	persist();
	renderAll();
}

/* Give one milestone its own category/group/app (empty category means inherit target). */
function setPlanMilestoneScope(targetId, milestoneId, fieldName, rawValue) {
	if (isReadOnly) return;
	var target = planTargetById(targetId);
	var milestone = target ? planMilestoneInTarget(target, milestoneId) : null;
	if (!target || !milestone) return;
	var targetScope = planTargetScope(target);
	if (fieldName === 'areaId') {
		var nextAreaId = (rawValue && isAreaId(rawValue)) ? rawValue : '';
		if (!nextAreaId) {
			milestone.areaId = '';
			milestone.groupId = '';
			milestone.projectId = '';
		} else {
			milestone.areaId = nextAreaId;
			milestone.groupId = targetScope.areaId === nextAreaId ? (targetScope.groupId || '') : '';
			milestone.projectId = targetScope.areaId === nextAreaId ? (targetScope.projectId || '') : '';
		}
	} else {
		if (!milestone.areaId) {
			milestone.areaId = targetScope.areaId;
			milestone.groupId = targetScope.groupId || '';
			milestone.projectId = targetScope.projectId || '';
		}
		if (fieldName === 'groupId') {
			var chosenGroup = rawValue ? appGroupInArea(rawValue, milestone.areaId) : null;
			milestone.groupId = chosenGroup ? chosenGroup.id : '';
			if (milestone.projectId) {
				var existingProject = projectById(milestone.projectId);
				if (!existingProject || existingProject.groupId !== milestone.groupId) milestone.projectId = '';
			}
		} else if (fieldName === 'projectId') {
			var chosenProject = rawValue ? projectById(rawValue) : null;
			if (chosenProject && projectAreaIdOf(chosenProject) !== milestone.areaId) chosenProject = null;
			if (chosenProject && milestone.groupId && chosenProject.groupId !== milestone.groupId) chosenProject = null;
			milestone.projectId = chosenProject ? chosenProject.id : '';
			if (chosenProject && chosenProject.groupId) milestone.groupId = chosenProject.groupId;
		}
	}
	if (milestone.areaId === targetScope.areaId && (milestone.groupId || '') === (targetScope.groupId || '') && (milestone.projectId || '') === (targetScope.projectId || '')) {
		milestone.areaId = '';
		milestone.groupId = '';
		milestone.projectId = '';
	}
	target.updatedAt = nowIso();
	persist();
	renderAll();
}
function removePlanMilestone(targetId, milestoneId) {
	if (isReadOnly) return;
	var target = planTargetById(targetId);
	if (!target) return;
	var before = target.milestones.length;
	target.milestones = target.milestones.filter(function (milestone) { return milestone.id !== milestoneId; });
	if (target.milestones.length === before) return;
	if (_planMilestoneDraft && _planMilestoneDraft.targetId === targetId && _planMilestoneDraft.milestoneId === milestoneId) _planMilestoneDraft = null;
	target.updatedAt = nowIso();
	persist();
	renderAll();
	notify('Milestone removed', 'info');
}
function togglePlanMilestone(targetId, milestoneId) {
	if (isReadOnly) return;
	var target = planTargetById(targetId);
	var milestone = target ? planMilestoneInTarget(target, milestoneId) : null;
	if (!target || !milestone) return;
	milestone.done = !milestone.done;
	milestone.doneAt = milestone.done ? nowIso() : '';
	target.updatedAt = nowIso();
	persist();
	renderAll();
	var progress = planTargetProgress(target);
	if (milestone.done && progress.allDone && target.status === 'active') {
		notify('All milestones done - mark the target done when you are ready.', 'info');
	}
}
function planCarryoverCandidates(yearNumber) {
	var previousYear = Number(yearNumber) - 1;
	return DB.plan.targets.filter(function (target) {
		if (target.targetYear !== previousYear || target.status === 'dropped') return false;
		return target.milestones.some(function (milestone) { return !milestone.done; });
	});
}
function carryOverOpenMilestones(toYear) {
	if (isReadOnly) return 0;
	var yearNumber = Number(toYear);
	if (!isFinite(yearNumber) || yearNumber < 2000 || yearNumber > 2100) return 0;
	var candidates = planCarryoverCandidates(yearNumber);
	if (!candidates.length) return 0;
	var addedCount = 0;
	candidates.forEach(function (sourceTarget) {
		var destination = null;
		DB.plan.targets.forEach(function (target) {
			if (!destination && target.targetYear === yearNumber && target.title.toLowerCase() === sourceTarget.title.toLowerCase()) destination = target;
		});
		if (!destination) {
			if (planTargetsPerYearCount(yearNumber) >= PLAN_TARGETS_PER_YEAR_LIMIT || DB.plan.targets.length >= PLAN_TARGETS_TOTAL_LIMIT) return;
			destination = {
				id: newId('tgt'),
				title: sourceTarget.title,
				why: sourceTarget.why,
				areaId: sourceTarget.areaId,
				groupId: sourceTarget.groupId || '',
				projectId: sourceTarget.projectId,
				targetYear: yearNumber,
				status: 'active',
				milestones: [],
				createdAt: nowIso(),
				updatedAt: nowIso()
			};
			DB.plan.targets.push(destination);
		}
		sourceTarget.milestones.forEach(function (milestone) {
			if (milestone.done) return;
			if (destination.milestones.length >= PLAN_MILESTONES_PER_TARGET_LIMIT) return;
			var monthNumber = String(milestone.targetMonth || '').slice(5, 7);
			var carriedMonth = yearNumber + '-' + (validPlanMonthKey(yearNumber + '-' + monthNumber) ? monthNumber : '01');
			var duplicate = destination.milestones.some(function (entry) {
				return entry.title.toLowerCase() === milestone.title.toLowerCase() && entry.targetMonth === carriedMonth;
			});
			if (duplicate) return;
			destination.milestones.push({ id: newId('mst'), title: milestone.title, targetMonth: carriedMonth, done: false, doneAt: '', areaId: milestone.areaId || '', groupId: milestone.groupId || '', projectId: milestone.projectId || '' });
			addedCount++;
		});
		destination.updatedAt = nowIso();
	});
	if (!addedCount) { notify('Nothing new to carry over.', 'info'); return 0; }
	persist();
	renderAll();
	notify(addedCount + ' milestone' + (addedCount === 1 ? '' : 's') + ' carried over to ' + yearNumber, 'success');
	return addedCount;
}

/* ── Plan view period controls ─────────────────────────────────────────── */

function setPlanTab(tabId) {
	var nextTab = tabId === 'month' ? 'month' : 'year';
	if (DB.ui.planTab === nextTab) return;
	DB.ui.planTab = nextTab;
	persistNavigationState();
	renderPlanTabs();
}
function openPlanView(tabId) {
	DB.ui.planTab = tabId === 'month' ? 'month' : 'year';
	if (DB.ui.planTab === 'month') {
		DB.ui.planMonth = currentPlanMonthKey();
		DB.ui.planYear = currentPlanYearNumber();
	}
	navTo('plan');
}
function planStepYear(yearNumber, delta) {
	var nextYear = Number(yearNumber) + Number(delta || 0);
	if (!isFinite(nextYear) || nextYear < 2000 || nextYear > 2100) return;
	DB.ui.planYear = Math.round(nextYear);
	persist();
	renderAll();
}
function planStepMonth(monthKey, delta) {
	var safeMonth = validPlanMonthKey(monthKey) ? monthKey : currentPlanMonthKey();
	var parts = safeMonth.split('-');
	var nextDate = new Date(Number(parts[0]), Number(parts[1]) - 1 + Number(delta || 0), 1);
	var nextMonthKey = periodKeyFor(nextDate);
	DB.ui.planMonth = nextMonthKey;
	DB.ui.planYear = planYearOfMonth(nextMonthKey);
	persist();
	renderAll();
}

/* ── Plan target form (manual add and edit) ────────────────────────────── */

function planNewTargetFormState() {
	var months = planSuggestedMonths(planSelectedYear(), 2);
	return {
		editingTargetId: '', title: '', why: '', areaId: projectAreaFallbackIdFor(DB), groupId: '', projectId: '',
		milestones: [
			{ id: '', title: '', targetMonth: months[0] },
			{ id: '', title: '', targetMonth: months[1] }
		]
	};
}
function planOpenTargetForm(targetId) {
	if (isReadOnly) return;
	if (targetId) {
		var target = planTargetById(targetId);
		if (!target) return;
		_planNewTarget = {
			editingTargetId: target.id,
			title: target.title,
			why: target.why,
			areaId: target.areaId || projectAreaFallbackIdFor(DB),
			groupId: target.groupId || '',
			projectId: target.projectId || '',
			milestones: target.milestones.map(function (milestone) {
				return { id: milestone.id, title: milestone.title, targetMonth: milestone.targetMonth };
			})
		};
	} else {
		_planNewTarget = planNewTargetFormState();
	}
	renderPlanView();
}
function planStartFromTemplate(template) {
	if (isReadOnly) return;
	var months = planSuggestedMonths(planSelectedYear(), 2);
	_planNewTarget = {
		editingTargetId: '',
		title: template ? template + ' ' : '',
		why: '', areaId: projectAreaFallbackIdFor(DB), groupId: '', projectId: '',
		milestones: [
			{ id: '', title: '', targetMonth: months[0] },
			{ id: '', title: '', targetMonth: months[1] }
		]
	};
	_planStarterPicks = {};
	_planStarterSelection = {};
	renderPlanView();
}
function planFormAddMilestone() {
	if (isReadOnly || !_planNewTarget) return;
	if (_planNewTarget.milestones.length >= PLAN_MILESTONES_PER_TARGET_LIMIT) {
		notify('A target can hold up to ' + PLAN_MILESTONES_PER_TARGET_LIMIT + ' milestones.', 'info');
		return;
	}
	var months = planSuggestedMonths(planSelectedYear(), _planNewTarget.milestones.length + 1);
	_planNewTarget.milestones.push({ id: '', title: '', targetMonth: months[months.length - 1] || currentPlanMonthKey() });
	renderPlanView();
}
function planFormRemoveMilestone(index) {
	if (isReadOnly || !_planNewTarget) return;
	if (index < 0 || index >= _planNewTarget.milestones.length) return;
	_planNewTarget.milestones.splice(index, 1);
	renderPlanView();
}
function planSaveTargetForm() {
	if (isReadOnly || !_planNewTarget) return;
	var form = _planNewTarget;
	if (!isAreaId(form.areaId)) { notify('Pick a category for the target so its tasks land in the right area.', 'info'); return; }
	var payload = {
		title: form.title,
		why: form.why,
		areaId: form.areaId,
		groupId: form.groupId || '',
		projectId: form.projectId,
		targetYear: planSelectedYear(),
		milestones: form.milestones.map(function (milestone) {
			return { id: milestone.id, title: milestone.title, targetMonth: milestone.targetMonth };
		})
	};
	if (form.editingTargetId) {
		if (updatePlanTarget(form.editingTargetId, payload)) {
			_planNewTarget = null;
			renderPlanView();
		}
		return;
	}
	if (addPlanTarget(payload)) {
		_planNewTarget = null;
		renderPlanView();
	}
}
function planAddMilestoneFromRow(targetId) {
	if (isReadOnly || !targetId) return;
	var titleInput = document.querySelector('[data-plan-ms-new-title="' + targetId + '"]');
	var monthSelect = document.querySelector('[data-plan-ms-new-month="' + targetId + '"]');
	if (!titleInput) return;
	if (addPlanMilestone(targetId, titleInput.value, monthSelect ? monthSelect.value : '')) titleInput.value = '';
}
function planAddMilestoneFromMonth() {
	if (isReadOnly) return;
	var panel = el('tc-plan-month-panel');
	if (!panel || !panel.querySelector) return;
	var targetSelect = panel.querySelector('[data-plan-month-target]');
	var titleInput = panel.querySelector('[data-plan-month-milestone-title]');
	if (!targetSelect || !titleInput) return;
	if (!targetSelect.value) { notify('Pick a target first.', 'info'); return; }
	if (addPlanMilestone(targetSelect.value, titleInput.value, planSelectedMonth())) titleInput.value = '';
}
function planMoveMilestoneToSelectedMonth() {
	if (isReadOnly) return;
	var panel = el('tc-plan-month-panel');
	if (!panel || !panel.querySelector) return;
	var select = panel.querySelector('[data-plan-move-milestone]');
	if (!select || !select.value) { notify('Pick a milestone first.', 'info'); return; }
	var parts = String(select.value).split('|');
	var target = planTargetById(parts[0]);
	var milestone = target ? planMilestoneInTarget(target, parts[1]) : null;
	if (!target || !milestone) return;
	milestone.targetMonth = planSelectedMonth();
	target.updatedAt = nowIso();
	persist();
	renderAll();
	notify('Milestone moved to ' + planMonthLabel(milestone.targetMonth), 'success');
}

/* ── Plan view rendering ───────────────────────────────────────────────── */

function renderPlanView() {
	renderPlanTabs();
	renderPlanYearView();
	renderPlanMonthView();
}
function renderPlanTabs() {
	var host = el('tc-plan-tabs');
	if (!host) return;
	var activeTab = DB.ui.planTab === 'month' ? 'month' : 'year';
	host.innerHTML = PLAN_TABS.map(function (tab) {
		var isActive = tab.id === activeTab;
		return '<button type="button" class="tc-plan-tab' + (isActive ? ' is-active' : '') + '" role="tab" aria-selected="' + (isActive ? 'true' : 'false') + '" data-action="plan-tab" data-plan-tab="' + tab.id + '">' + esc(tab.label) + '</button>';
	}).join('');
	var yearPanel = el('tc-plan-year-panel');
	var monthPanel = el('tc-plan-month-panel');
	if (yearPanel) yearPanel.hidden = activeTab !== 'year';
	if (monthPanel) monthPanel.hidden = activeTab !== 'month';
}
function planFailureHtml(scope, failure) {
	if (!failure) return '';
	var html = '<div class="tc-plan-failure" role="status"><p>' + esc(failure.message || 'The AI reply could not be read. Try again.') + '</p>';
	if (failure.rawText) html += '<details class="tc-plan-raw"><summary>Raw reply</summary><pre>' + esc(failure.rawText) + '</pre></details>';
	if (!isReadOnly) html += '<button type="button" class="tc-btn tc-btn-sm" data-action="plan-dismiss-failure" data-failure-scope="' + esc(scope) + '">Dismiss</button>';
	html += '</div>';
	return html;
}
function comparePlanMilestones(left, right) {
	var leftMonth = String(left.targetMonth || '');
	var rightMonth = String(right.targetMonth || '');
	if (leftMonth !== rightMonth) return leftMonth < rightMonth ? -1 : 1;
	var leftTitle = left.title.toLowerCase();
	var rightTitle = right.title.toLowerCase();
	return leftTitle < rightTitle ? -1 : (leftTitle > rightTitle ? 1 : 0);
}
function planYearSummaryText(yearNumber) {
	var activeTargets = planTargetsForYear(yearNumber).filter(function (target) { return target.status === 'active'; });
	if (!activeTargets.length) return 'No active targets for ' + yearNumber + ' yet.';
	var total = 0;
	var done = 0;
	activeTargets.forEach(function (target) {
		var progress = planTargetProgress(target);
		total += progress.total;
		done += progress.done;
	});
	return activeTargets.length + ' target' + (activeTargets.length === 1 ? '' : 's') + ' - ' + done + ' of ' + total + ' milestone' + (total === 1 ? '' : 's') + ' done';
}
function planStarterOptions() {
	var openByArea = {};
	var openByProject = {};
	DB.tasks.forEach(function (task) {
		if (task.status === 'done') return;
		openByArea[task.area] = (openByArea[task.area] || 0) + 1;
		if (task.projectId) openByProject[task.projectId] = (openByProject[task.projectId] || 0) + 1;
	});
	var options = [];
	var appOptions = 0;
	DB.projects.forEach(function (project) {
		if (appOptions >= 4) return;
		var openCount = openByProject[project.id] || 0;
		if (!openCount) return;
		appOptions++;
		var projectAreaId = projectAreaIdOf(project);
		var projectGroup = project.groupId ? appGroupById(project.groupId) : null;
		options.push({
			key: 'app:' + project.id, type: 'app', label: project.name,
			meta: openCount + ' open task' + (openCount === 1 ? '' : 's'),
			areaId: projectAreaId, groupId: projectGroup ? projectGroup.id : '', projectId: project.id, openCount: openCount
		});
	});
	var groupOptions = 0;
	DB.appGroups.forEach(function (group) {
		if (groupOptions >= 4) return;
		var groupAreaId = groupAreaIdOf(group);
		var openCount = openTaskCountForGroup(group.id, groupAreaId);
		if (!openCount) return;
		groupOptions++;
		options.push({
			key: 'group:' + group.id, type: 'group', label: group.name,
			meta: openCount + ' open task' + (openCount === 1 ? '' : 's') + ' · ' + areaLabel(groupAreaId),
			areaId: groupAreaId, groupId: group.id, projectId: '', openCount: openCount
		});
	});
	currentAreas().forEach(function (area) {
		if (options.length >= 12) return;
		var openCount = openByArea[area.id] || 0;
		options.push({
			key: 'area:' + area.id, type: 'area', label: area.label,
			meta: openCount ? openCount + ' open task' + (openCount === 1 ? '' : 's') : 'category',
			areaId: area.id, groupId: '', projectId: '', openCount: openCount
		});
	});
	return options;
}
function planStarterSuggestions(yearNumber) {
	var suggestions = [];
	var months = planSuggestedMonths(yearNumber, 3);
	planStarterOptions().forEach(function (option) {
		if (!_planStarterPicks[option.key]) return;
		if (option.type === 'app') {
			suggestions.push({
				title: 'Ship ' + option.label + ' v1',
				why: 'Get the first finished version of ' + option.label + ' out.',
				areaId: option.areaId, groupId: option.groupId || '', projectId: option.projectId,
				milestones: [
					{ title: 'Core flow works end to end', targetMonth: months[0] },
					{ title: option.label + ' tested on real work', targetMonth: months[1] },
					{ title: 'First version shared', targetMonth: months[2] }
				]
			});
			if (option.openCount > 0) {
				suggestions.push({
					title: 'Finish the open ' + option.label + ' work',
					why: 'There ' + (option.openCount === 1 ? 'is' : 'are') + ' ' + option.openCount + ' open task' + (option.openCount === 1 ? '' : 's') + ' for ' + option.label + '.',
					areaId: option.areaId, groupId: option.groupId || '', projectId: option.projectId,
					milestones: [
						{ title: 'Half of the open tasks cleared', targetMonth: months[0] },
						{ title: 'Open ' + option.label + ' tasks cleared', targetMonth: months[1] }
					]
				});
			}
			suggestions.push({
				title: 'Get the first 5 paying users for ' + option.label,
				why: 'Turn ' + option.label + ' into something people pay for.',
				areaId: option.areaId, groupId: option.groupId || '', projectId: option.projectId,
				milestones: [
					{ title: 'Pricing and offer written down', targetMonth: months[1] },
					{ title: 'First 5 paying users', targetMonth: months[2] }
				]
			});
			return;
		}
		if (option.type === 'group') {
			if (option.openCount > 0) {
				suggestions.push({
					title: 'Clear the open ' + option.label + ' tasks',
					why: option.openCount + ' open task' + (option.openCount === 1 ? '' : 's') + ' in the ' + option.label + ' group right now.',
					areaId: option.areaId, groupId: option.groupId, projectId: '',
					milestones: [
						{ title: 'Half of the ' + option.label + ' tasks cleared', targetMonth: months[0] },
						{ title: option.label + ' open tasks cleared', targetMonth: months[1] }
					]
				});
			}
			suggestions.push({
				title: 'Move ' + option.label + ' forward this year',
				why: 'Pick one clear result for the ' + option.label + ' group and a couple of checkpoints.',
				areaId: option.areaId, groupId: option.groupId, projectId: '',
				milestones: [
					{ title: 'First result for ' + option.label + ' done', targetMonth: months[0] },
					{ title: 'Second result for ' + option.label + ' done', targetMonth: months[1] }
				]
			});
			return;
		}
		if (option.openCount > 0) {
			suggestions.push({
				title: 'Clear the open ' + option.label + ' tasks',
				why: option.openCount + ' open task' + (option.openCount === 1 ? '' : 's') + ' in ' + option.label + ' right now.',
				areaId: option.areaId, groupId: '', projectId: '',
				milestones: [
					{ title: 'Half of the open tasks cleared', targetMonth: months[0] },
					{ title: option.label + ' inbox at zero', targetMonth: months[1] }
				]
			});
		}
		suggestions.push({
			title: 'Move ' + option.label + ' forward this year',
			why: 'Pick one clear result for ' + option.label + ' and a couple of checkpoints.',
			areaId: option.areaId, groupId: '', projectId: '',
			milestones: [
				{ title: 'First result for ' + option.label + ' done', targetMonth: months[0] },
				{ title: 'Second result for ' + option.label + ' done', targetMonth: months[1] }
			]
		});
	});
	var seenTitles = {};
	var unique = [];
	suggestions.forEach(function (suggestion) {
		var key = suggestion.title.toLowerCase();
		if (seenTitles[key] || unique.length >= 8) return;
		seenTitles[key] = true;
		unique.push(suggestion);
	});
	return unique;
}
function planStarterAddSelected() {
	if (isReadOnly) return 0;
	var yearNumber = planSelectedYear();
	var suggestions = planStarterSuggestions(yearNumber);
	var added = 0;
	suggestions.forEach(function (suggestion, index) {
		if (_planStarterSelection[index] === false) return;
		if (planTargetsPerYearCount(yearNumber) >= PLAN_TARGETS_PER_YEAR_LIMIT || DB.plan.targets.length >= PLAN_TARGETS_TOTAL_LIMIT) return;
		var loweredTitle = suggestion.title.toLowerCase();
		if (DB.plan.targets.some(function (target) { return target.targetYear === yearNumber && target.title.toLowerCase() === loweredTitle; })) return;
		var target = planTargetFromInput({
			title: suggestion.title, why: suggestion.why, areaId: suggestion.areaId, groupId: suggestion.groupId || '', projectId: suggestion.projectId,
			targetYear: yearNumber, milestones: suggestion.milestones
		});
		if (!target) return;
		DB.plan.targets.push(target);
		added++;
	});
	if (added) {
		_planStarterPicks = {};
		_planStarterSelection = {};
		persist();
		renderAll();
		notify('Added ' + added + ' target' + (added === 1 ? '' : 's') + ' to ' + yearNumber, 'success');
	} else {
		notify('Nothing new to add - pick something first or those targets already exist.', 'info');
	}
	return added;
}
function renderPlanTargetFormHtml() {
	var form = _planNewTarget;
	var yearNumber = planSelectedYear();
	var formAreaId = (form.areaId && isAreaId(form.areaId)) ? form.areaId : projectAreaFallbackIdFor(DB);
	var areaOptions = currentAreas().map(function (area) {
		return '<option value="' + esc(area.id) + '"' + (formAreaId === area.id ? ' selected' : '') + '>' + esc(area.label) + '</option>';
	}).join('');
	var groupList = appGroupsForArea(formAreaId);
	var groupOptions = '<option value="">No project group</option>' + groupList.map(function (group) {
		return '<option value="' + esc(group.id) + '"' + (form.groupId === group.id ? ' selected' : '') + '>' + esc(group.name) + '</option>';
	}).join('');
	var projectList = projectsInArea(formAreaId).filter(function (project) { return !form.groupId || project.groupId === form.groupId; });
	var projectOptions = '<option value="">No project</option>' + projectList.map(function (project) {
		return '<option value="' + esc(project.id) + '"' + (form.projectId === project.id ? ' selected' : '') + '>' + esc(project.name) + '</option>';
	}).join('');
	var html = '<section class="tc-plan-form" aria-label="Target editor">';
	html += '<h2 class="tc-plan-section-title">' + (form.editingTargetId ? 'Edit target' : 'New target for ' + esc(String(yearNumber))) + '</h2>';
	html += '<label class="tc-plan-field"><span class="tc-plan-field-label">Target</span><input type="text" class="tc-input" id="tc-plan-target-title" data-plan-target-field="title" maxlength="' + PLAN_TARGET_TITLE_MAX + '" value="' + esc(form.title) + '" placeholder="What should be true? e.g. Ship Invoice App v1"></label>';
	html += '<label class="tc-plan-field"><span class="tc-plan-field-label">Why it matters (optional)</span><input type="text" class="tc-input" data-plan-target-field="why" maxlength="' + PLAN_TARGET_WHY_MAX + '" value="' + esc(form.why) + '" placeholder="One short line - e.g. get the first paying users"></label>';
	html += '<div class="tc-plan-field-row">'
		+ '<label class="tc-plan-field"><span class="tc-plan-field-label">Category</span><select class="tc-input tc-select" data-plan-target-field="areaId">' + areaOptions + '</select></label>'
		+ '<label class="tc-plan-field"><span class="tc-plan-field-label">Project group (optional)</span><select class="tc-input tc-select" data-plan-target-field="groupId">' + groupOptions + '</select></label>'
		+ '</div>';
	html += '<label class="tc-plan-field"><span class="tc-plan-field-label">Project (optional)</span><select class="tc-input tc-select" data-plan-target-field="projectId">' + projectOptions + '</select></label>';
	html += '<p class="tc-plan-hint">The category, project group and project tell TaskCompass - and the AI task suggestions - where the tasks for this target belong. Pick a project group or project only when the target belongs to one.</p>';
	html += '<div class="tc-plan-form-ms-head"><span class="tc-plan-field-label">Milestones</span><span class="tc-plan-hint">2-4 is plenty. A milestone is a result you can tick.</span></div>';
	html += '<div class="tc-plan-form-ms-list">';
	form.milestones.forEach(function (milestone, index) {
		html += '<div class="tc-plan-form-ms-row">'
			+ '<input type="text" class="tc-input" data-plan-target-milestone-title="' + index + '" maxlength="' + PLAN_MILESTONE_TITLE_MAX + '" value="' + esc(milestone.title) + '" placeholder="Milestone - e.g. Invoice PDF export live">'
			+ '<select class="tc-input tc-select" data-plan-target-milestone-month="' + index + '" aria-label="Milestone month">' + planMilestoneMonthOptionsHtml(yearNumber, planClampMonthToYear(milestone.targetMonth, yearNumber)) + '</select>'
			+ '<button type="button" class="tc-btn tc-btn-sm" data-action="plan-target-milestone-remove" data-milestone-index="' + index + '">Remove</button>'
			+ '</div>';
	});
	html += '</div>';
	html += '<div class="tc-plan-actions"><button type="button" class="tc-btn tc-btn-sm" data-action="plan-target-milestone-add">Add milestone</button></div>';
	html += '<div class="tc-plan-actions tc-plan-form-actions"><button type="button" class="tc-btn tc-btn-primary" data-action="plan-target-save">' + (form.editingTargetId ? 'Save target' : 'Add target') + '</button><button type="button" class="tc-btn" data-action="plan-target-cancel">Cancel</button></div>';
	html += '</section>';
	return html;
}
function renderPlanStarterHtml(yearNumber, show) {
	if (!show) return '';
	var html = '<section class="tc-plan-starter">';
	html += '<h2 class="tc-plan-section-title">Plan ' + esc(String(yearNumber)) + ' in a few steps</h2>';
	if (isReadOnly) {
		html += '<p class="tc-plan-hint">No targets for ' + esc(String(yearNumber)) + ' yet. Switch to edit mode to add targets and milestones.</p></section>';
		return html;
	}
	html += '<p class="tc-plan-hint">Pick what you already work on - TaskCompass suggests a few targets from your own categories, projects and open tasks. Or write your own.</p>';
	html += '<div class="tc-plan-starter-block"><span class="tc-plan-step-label">1. Where is the work right now?</span><div class="tc-chip-row">';
	planStarterOptions().forEach(function (option) {
		var isActive = !!_planStarterPicks[option.key];
		html += '<button type="button" class="tc-chip-btn' + (isActive ? ' is-active' : '') + '" data-action="plan-starter-pick" data-pick-key="' + esc(option.key) + '" aria-pressed="' + (isActive ? 'true' : 'false') + '">' + esc(option.label) + ' <span class="tc-chip-count">' + esc(option.meta) + '</span></button>';
	});
	html += '</div></div>';
	html += '<div class="tc-plan-starter-block"><span class="tc-plan-step-label">Or start from a plain template:</span><div class="tc-chip-row">';
	['Ship', 'Finish', 'Get first users', 'Fix'].forEach(function (template) {
		html += '<button type="button" class="tc-chip-btn" data-action="plan-template" data-template="' + esc(template) + '">' + esc(template) + ' ...</button>';
	});
	html += '</div></div>';
	var suggestions = planStarterSuggestions(yearNumber);
	if (suggestions.length) {
		html += '<div class="tc-plan-starter-block"><span class="tc-plan-step-label">2. Pick the targets that sound right:</span><ul class="tc-plan-suggestions">';
		suggestions.forEach(function (suggestion, index) {
			if (_planStarterSelection[index] === undefined) _planStarterSelection[index] = true;
			html += '<li class="tc-plan-suggestion">'
				+ '<label class="tc-plan-suggestion-main"><input type="checkbox" data-plan-starter-index="' + index + '"' + (_planStarterSelection[index] ? ' checked' : '') + '> <span><strong>' + esc(suggestion.title) + '</strong><span class="tc-plan-suggestion-why">' + esc(suggestion.why) + '</span></span></label>'
				+ '<div class="tc-plan-suggestion-ms">' + suggestion.milestones.map(function (milestone) {
					return '<span class="tc-chip">' + esc(milestone.title) + ' <span class="tc-plan-chip-month">' + esc(planMonthShortLabel(milestone.targetMonth)) + '</span></span>';
				}).join('') + '</div>'
				+ '</li>';
		});
		html += '</ul><div class="tc-plan-actions"><button type="button" class="tc-btn tc-btn-primary" data-action="plan-starter-add">Add selected targets</button><button type="button" class="tc-btn" data-action="plan-target-new">Write my own</button></div></div>';
	} else {
		html += '<div class="tc-plan-actions"><button type="button" class="tc-btn tc-btn-primary" data-action="plan-target-new">Write my own target</button></div>';
	}
	html += '</section>';
	return html;
}
function renderPlanYearDraftHtml() {
	var draft = _planYearDraft;
	if (!draft) return '';
	var html = '<section class="tc-plan-draft">';
	html += '<div class="tc-plan-draft-head"><h2 class="tc-plan-section-title">Suggested targets for ' + esc(String(draft.year)) + '</h2><span class="tc-plan-hint">Drafts only - nothing is saved until you add them. Edit anything first.</span></div>';
	if (draft.intro) html += '<p class="tc-plan-draft-intro">' + esc(draft.intro) + '</p>';
	if (!draft.targets.length) {
		html += '<p class="tc-plan-hint">No usable targets came back. Try again or add one yourself.</p>';
	} else {
		html += '<div class="tc-plan-draft-list">';
		draft.targets.forEach(function (item, index) {
			var isEditing = draft.editingIndex === index;
			var draftScopeHtml = planScopeChipsHtml({ areaId: item.areaId, groupId: item.groupId || '', projectId: item.projectId || '' });
			html += '<article class="tc-plan-draft-card">';
			if (!isEditing) {
				html += '<div class="tc-plan-draft-top"><label class="tc-plan-draft-check"><input type="checkbox" data-plan-draft-index="' + index + '"' + (item.selected ? ' checked' : '') + '> <span class="tc-plan-draft-title">' + esc(item.title) + '</span></label>';
				if (!isReadOnly) html += '<button type="button" class="tc-btn tc-btn-sm" data-action="plan-draft-edit-year" data-draft-index="' + index + '">Edit</button>';
				html += '</div>';
				if (item.why) html += '<p class="tc-plan-draft-why">' + esc(item.why) + '</p>';
				if (draftScopeHtml) html += '<div class="tc-plan-target-meta">' + draftScopeHtml + '</div>';
				if (item.milestones.length) html += '<ul class="tc-plan-draft-ms">' + item.milestones.map(function (milestone) {
					return '<li><span class="tc-chip">' + esc(planMonthShortLabel(milestone.targetMonth)) + '</span> ' + esc(milestone.title) + '</li>';
				}).join('') + '</ul>';
			} else {
				html += '<div class="tc-plan-draft-edit">';
				html += '<label class="tc-plan-field"><span class="tc-plan-field-label">Target</span><input type="text" class="tc-input" data-plan-draft-field="title" data-draft-index="' + index + '" maxlength="' + PLAN_TARGET_TITLE_MAX + '" value="' + esc(item.title) + '"></label>';
				html += '<label class="tc-plan-field"><span class="tc-plan-field-label">Why</span><input type="text" class="tc-input" data-plan-draft-field="why" data-draft-index="' + index + '" maxlength="' + PLAN_TARGET_WHY_MAX + '" value="' + esc(item.why) + '"></label>';
				var draftAreaId = (item.areaId && isAreaId(item.areaId)) ? item.areaId : projectAreaFallbackIdFor(DB);
				var draftGroupId = (item.groupId && appGroupInArea(item.groupId, draftAreaId)) ? item.groupId : '';
				html += '<div class="tc-plan-field-row">'
					+ '<label class="tc-plan-field"><span class="tc-plan-field-label">Category</span><select class="tc-input tc-select" data-plan-draft-field="areaId" data-draft-index="' + index + '">' + currentAreas().map(function (area) { return '<option value="' + esc(area.id) + '"' + (draftAreaId === area.id ? ' selected' : '') + '>' + esc(area.label) + '</option>'; }).join('') + '</select></label>'
					+ '<label class="tc-plan-field"><span class="tc-plan-field-label">Project group (optional)</span><select class="tc-input tc-select" data-plan-draft-field="groupId" data-draft-index="' + index + '"><option value="">No project group</option>' + appGroupsForArea(draftAreaId).map(function (group) { return '<option value="' + esc(group.id) + '"' + (draftGroupId === group.id ? ' selected' : '') + '>' + esc(group.name) + '</option>'; }).join('') + '</select></label>'
					+ '</div>';
				var draftProjectList = projectsInArea(draftAreaId).filter(function (project) { return !draftGroupId || project.groupId === draftGroupId; });
				html += '<label class="tc-plan-field"><span class="tc-plan-field-label">Project (optional)</span><select class="tc-input tc-select" data-plan-draft-field="projectId" data-draft-index="' + index + '"><option value="">No project</option>' + draftProjectList.map(function (project) { return '<option value="' + esc(project.id) + '"' + (item.projectId === project.id ? ' selected' : '') + '>' + esc(project.name) + '</option>'; }).join('') + '</select></label>';
				item.milestones.forEach(function (milestone, milestoneIndex) {
					html += '<div class="tc-plan-form-ms-row"><input type="text" class="tc-input" data-plan-draft-milestone-title="' + index + '-' + milestoneIndex + '" maxlength="' + PLAN_MILESTONE_TITLE_MAX + '" value="' + esc(milestone.title) + '"><select class="tc-input tc-select" data-plan-draft-milestone-month="' + index + '-' + milestoneIndex + '" aria-label="Milestone month">' + planMilestoneMonthOptionsHtml(draft.year, planClampMonthToYear(milestone.targetMonth, draft.year)) + '</select></div>';
				});
				html += '<div class="tc-plan-actions"><button type="button" class="tc-btn tc-btn-primary tc-btn-sm" data-action="plan-draft-edit-year" data-draft-index="' + index + '">Done editing</button></div></div>';
			}
			html += '</article>';
		});
		html += '</div>';
		if (!isReadOnly) {
			html += '<div class="tc-plan-actions"><button type="button" class="tc-btn tc-btn-primary" data-action="plan-draft-add-selected">Add selected</button>'
				+ '<button type="button" class="tc-btn" data-action="plan-draft-add-all">Add all</button>'
				+ '<button type="button" class="tc-btn tc-btn-ai" data-action="plan-ai-year"' + (_aiBusy ? ' disabled' : '') + '>Regenerate</button>'
				+ '<button type="button" class="tc-btn" data-action="plan-draft-discard">Discard</button></div>';
		}
	}
	if (draft.tip) html += '<p class="tc-plan-draft-tip">Tip: ' + esc(draft.tip) + '</p>';
	html += '</section>';
	return html;
}
function addYearDraftTargets(addAll) {
	if (isReadOnly || !_planYearDraft) return 0;
	var draft = _planYearDraft;
	var yearNumber = draft.year;
	var added = 0;
	draft.targets.forEach(function (item) {
		if (!addAll && !item.selected) return;
		var title = cleanText(item.title, PLAN_TARGET_TITLE_MAX).replace(/\s+/g, ' ');
		if (!title) return;
		if (planTargetsPerYearCount(yearNumber) >= PLAN_TARGETS_PER_YEAR_LIMIT || DB.plan.targets.length >= PLAN_TARGETS_TOTAL_LIMIT) return;
		var loweredTitle = title.toLowerCase();
		if (DB.plan.targets.some(function (target) { return target.targetYear === yearNumber && target.title.toLowerCase() === loweredTitle; })) return;
		var target = planTargetFromInput({
			title: title, why: item.why, areaId: item.areaId, groupId: item.groupId || '', projectId: item.projectId,
			targetYear: yearNumber, milestones: item.milestones
		});
		if (!target) return;
		DB.plan.targets.push(target);
		added++;
	});
	if (added) {
		_planYearDraft = null;
		persist();
		renderAll();
		notify('Added ' + added + ' target' + (added === 1 ? '' : 's') + ' to ' + yearNumber, 'success');
	} else {
		notify('Nothing to add - the selected targets already exist or the limit is reached.', 'info');
	}
	return added;
}
function renderPlanMilestoneDraftHtml() {
	var draft = _planMilestoneDraft;
	if (!draft) return '';
	var html = '<div class="tc-plan-draft tc-plan-draft-inline">';
	html += '<div class="tc-plan-draft-head"><strong>Suggested tasks for this milestone</strong><span class="tc-plan-hint">Nothing is added until you confirm.</span></div>';
	if (draft.tasks.length) {
		html += '<div class="tc-plan-draft-list">';
		draft.tasks.forEach(function (taskItem, index) {
			html += '<label class="tc-plan-draft-task"><input type="checkbox" data-plan-milestone-draft-index="' + index + '"' + (taskItem.selected ? ' checked' : '') + '>'
				+ '<span><strong>' + esc(taskItem.title) + '</strong>'
				+ (taskItem.why ? '<span class="tc-plan-draft-why">' + esc(taskItem.why) + '</span>' : '')
				+ '<span class="tc-plan-draft-meta">' + (planScopeChipsHtml({ areaId: taskItem.areaId, groupId: taskItem.groupId || '', projectId: taskItem.projectId || '' }) || '') + (taskItem.dueDate ? ' · Due ' + esc(shortDate(taskItem.dueDate)) : '') + ' · ' + esc(formatMinutes(taskItem.estimateMinutes)) + (taskItem.steps && taskItem.steps.length ? ' · ' + taskItem.steps.length + ' step' + (taskItem.steps.length === 1 ? '' : 's') : '') + '</span></span></label>';
		});
		html += '</div>';
	} else {
		html += '<p class="tc-plan-hint">No usable tasks came back - try again or add a task yourself.</p>';
	}
	if (!isReadOnly && draft.tasks.length) {
		html += '<div class="tc-plan-actions"><button type="button" class="tc-btn tc-btn-primary tc-btn-sm" data-action="plan-milestone-draft-add">Add selected tasks</button><button type="button" class="tc-btn tc-btn-sm" data-action="plan-milestone-draft-discard">Discard</button></div>';
	}
	if (draft.tip) html += '<p class="tc-plan-draft-tip">Tip: ' + esc(draft.tip) + '</p>';
	html += '</div>';
	return html;
}
function renderMilestoneScopeDetailsHtml(target, milestone) {
	var overrideActive = !!(milestone.areaId && isAreaId(milestone.areaId));
	var effectiveScope = planMilestoneScope(target, milestone);
	if (!effectiveScope.areaId) return '';
	var wrapperTag = isReadOnly ? 'div' : 'details';
	var summaryTag = isReadOnly ? 'div' : 'summary';
	var html = '<' + wrapperTag + ' class="tc-plan-ms-scope">';
	html += '<' + summaryTag + ' class="tc-plan-scope-summary' + (isReadOnly ? ' tc-plan-scope-static' : '') + '"><span class="tc-plan-scope-caption">' + (overrideActive ? 'Milestone area' : 'Same as target') + '</span>' + planScopeChipsHtml(effectiveScope) + '</' + summaryTag + '>';
	if (!isReadOnly) {
		var overrideAreaId = overrideActive ? milestone.areaId : '';
		var effectiveAreaId = overrideAreaId || target.areaId || effectiveScope.areaId;
		var groupList = appGroupsForArea(effectiveAreaId);
		var selectedGroupId = overrideActive ? (milestone.groupId || '') : (effectiveScope.groupId || '');
		var projectPool = projectsInArea(effectiveAreaId);
		if (selectedGroupId) projectPool = projectPool.filter(function (project) { return project.groupId === selectedGroupId; });
		var selectedProjectId = overrideActive ? (milestone.projectId || '') : (effectiveScope.projectId || '');
		html += '<div class="tc-plan-scope-grid">';
		html += '<label class="tc-plan-field"><span class="tc-plan-field-label">Category</span><select class="tc-input tc-select" data-milestone-scope-field="areaId" data-target-id="' + esc(target.id) + '" data-milestone-id="' + esc(milestone.id) + '">'
			+ '<option value="">Same as target (' + esc(areaLabel(target.areaId)) + ')</option>'
			+ currentAreas().map(function (area) { return '<option value="' + esc(area.id) + '"' + (overrideAreaId === area.id ? ' selected' : '') + '>' + esc(area.label) + '</option>'; }).join('')
			+ '</select></label>';
		html += '<label class="tc-plan-field"><span class="tc-plan-field-label">Project group</span><select class="tc-input tc-select" data-milestone-scope-field="groupId" data-target-id="' + esc(target.id) + '" data-milestone-id="' + esc(milestone.id) + '">'
			+ '<option value="">No project group</option>'
			+ groupList.map(function (group) { return '<option value="' + esc(group.id) + '"' + (selectedGroupId === group.id ? ' selected' : '') + '>' + esc(group.name) + '</option>'; }).join('')
			+ '</select></label>';
		html += '<label class="tc-plan-field"><span class="tc-plan-field-label">Project</span><select class="tc-input tc-select" data-milestone-scope-field="projectId" data-target-id="' + esc(target.id) + '" data-milestone-id="' + esc(milestone.id) + '">'
			+ '<option value="">No project</option>'
			+ projectPool.map(function (project) { return '<option value="' + esc(project.id) + '"' + (selectedProjectId === project.id ? ' selected' : '') + '>' + esc(project.name) + '</option>'; }).join('')
			+ '</select></label>';
		html += '</div>';
		if (!overrideActive) html += '<p class="tc-plan-hint">Pick a different category, project group or project to give this milestone its own scope. Leave the category on "Same as target" to keep using the target scope.</p>';
		else html += '<p class="tc-plan-hint">This milestone has its own scope. Choose "Same as target" in Category to inherit the target again.</p>';
	}
	html += '</' + wrapperTag + '>';
	return html;
}
function renderPlanTargetCardHtml(target) {
	var progress = planTargetProgress(target);
	var targetScopeHtml = planScopeChipsHtml(planTargetScope(target));
	var html = '<article class="tc-plan-card tc-plan-target" data-plan-target-id="' + esc(target.id) + '">';
	html += '<div class="tc-plan-target-head"><h3 class="tc-plan-target-title">' + esc(target.title) + '</h3>'
		+ (progress.allDone ? '<span class="tc-chip tc-chip-ok">Ready to finish</span>' : '')
		+ (isReadOnly ? '' : '<div class="tc-plan-target-actions">'
			+ '<button type="button" class="tc-btn tc-btn-sm" data-action="plan-target-edit" data-target-id="' + esc(target.id) + '">Edit</button>'
			+ (progress.allDone ? '<button type="button" class="tc-btn tc-btn-primary tc-btn-sm" data-action="plan-target-complete" data-target-id="' + esc(target.id) + '">Mark target done</button>' : '')
			+ '<button type="button" class="tc-btn tc-btn-sm tc-btn-danger-ghost" data-action="plan-target-remove" data-target-id="' + esc(target.id) + '">Delete</button></div>')
		+ '</div>';
	if (targetScopeHtml) {
		html += '<div class="tc-plan-target-meta">' + targetScopeHtml + '</div>';
	}
	if (target.why) html += '<p class="tc-plan-why">' + esc(target.why) + '</p>';
	html += '<div class="tc-plan-progress"><div class="tc-plan-progress-bar"><div class="tc-plan-progress-fill" style="width: ' + progress.percent + '%"></div></div>'
		+ '<span class="tc-plan-progress-label">' + progress.done + ' of ' + progress.total + ' milestone' + (progress.total === 1 ? '' : 's') + ' done</span></div>';
	if (target.milestones.length) {
		html += '<div class="tc-plan-milestones">';
		target.milestones.slice().sort(comparePlanMilestones).forEach(function (milestone) {
			var isOverdue = !milestone.done && milestone.targetMonth < currentPlanMonthKey();
			html += '<div class="tc-plan-milestone-row' + (milestone.done ? ' is-done' : '') + '" data-plan-milestone-id="' + esc(milestone.id) + '">'
				+ '<button type="button" class="tc-plan-check' + (milestone.done ? ' is-checked' : '') + '" data-action="plan-milestone-toggle" data-target-id="' + esc(target.id) + '" data-milestone-id="' + esc(milestone.id) + '" role="checkbox" aria-checked="' + (milestone.done ? 'true' : 'false') + '" aria-label="' + (milestone.done ? 'Mark milestone not done' : 'Mark milestone done') + '"' + (isReadOnly ? ' disabled' : '') + '></button>'
				+ '<span class="tc-plan-month-chip' + (isOverdue ? ' is-overdue' : '') + '">' + esc(planMonthShortLabel(milestone.targetMonth)) + '</span>'
				+ '<span class="tc-plan-milestone-title">' + esc(milestone.title) + '</span>'
				+ (isOverdue ? '<span class="tc-plan-overdue-note">from an earlier month</span>' : '')
				+ (isReadOnly ? '' : '<span class="tc-plan-ms-actions">'
					+ '<button type="button" class="tc-btn tc-btn-sm tc-btn-ai" data-action="plan-ai-milestone" data-target-id="' + esc(target.id) + '" data-milestone-id="' + esc(milestone.id) + '"' + (_aiBusy ? ' disabled' : '') + '>' + (_planAiBusyAction === 'milestone:' + milestone.id ? 'Thinking…' : 'Break into tasks (AI)') + '</button>'
					+ '<button type="button" class="tc-btn tc-btn-sm" data-action="plan-milestone-remove" data-target-id="' + esc(target.id) + '" data-milestone-id="' + esc(milestone.id) + '" aria-label="Remove milestone">Remove</button></span>')
				+ '</div>';
			html += renderMilestoneScopeDetailsHtml(target, milestone);
			if (_planMilestoneFailure && _planMilestoneFailure.targetId === target.id && _planMilestoneFailure.milestoneId === milestone.id) html += planFailureHtml('milestone', _planMilestoneFailure);
			if (_planMilestoneDraft && _planMilestoneDraft.targetId === target.id && _planMilestoneDraft.milestoneId === milestone.id) html += renderPlanMilestoneDraftHtml();
		});
		html += '</div>';
	} else {
		html += '<p class="tc-plan-hint">No milestones yet - add one below.</p>';
	}
	if (!isReadOnly) {
		html += '<div class="tc-plan-ms-add"><input type="text" class="tc-input" data-plan-ms-new-title="' + esc(target.id) + '" maxlength="' + PLAN_MILESTONE_TITLE_MAX + '" placeholder="New milestone - a result you can tick"><select class="tc-input tc-select" data-plan-ms-new-month="' + esc(target.id) + '" aria-label="Milestone month">' + planMilestoneMonthOptionsHtml(target.targetYear, planDefaultMilestoneMonth(target)) + '</select><button type="button" class="tc-btn tc-btn-sm" data-action="plan-milestone-add" data-target-id="' + esc(target.id) + '">Add milestone</button></div>';
	}
	html += '</article>';
	return html;
}
function renderPlanQuietTargetHtml(target) {
	var progress = planTargetProgress(target);
	var statusText = target.status === 'done' ? 'Done' : 'Dropped';
	var html = '<div class="tc-plan-quiet-row"><span class="tc-chip' + (target.status === 'done' ? ' tc-chip-ok' : '') + '">' + statusText + '</span><span class="tc-plan-quiet-title">' + esc(target.title) + '</span><span class="tc-plan-progress-label">' + progress.done + ' of ' + progress.total + ' done</span>';
	if (!isReadOnly) {
		html += '<span class="tc-plan-quiet-actions"><button type="button" class="tc-btn tc-btn-sm" data-action="plan-target-reopen" data-target-id="' + esc(target.id) + '">Reopen</button><button type="button" class="tc-btn tc-btn-sm tc-btn-danger-ghost" data-action="plan-target-remove" data-target-id="' + esc(target.id) + '">Delete</button></span>';
	}
	html += '</div>';
	return html;
}
function renderPlanYearView() {
	var host = el('tc-plan-year-panel');
	if (!host) return;
	var yearNumber = planSelectedYear();
	var allTargets = planTargetsForYear(yearNumber);
	var activeTargets = allTargets.filter(function (target) { return target.status === 'active'; });
	var quietTargets = allTargets.filter(function (target) { return target.status !== 'active'; });
	var html = '';
	html += '<div class="tc-plan-toolbar">'
		+ '<div class="tc-plan-period">'
		+ '<button type="button" class="tc-plan-nav-btn" data-action="plan-year-step" data-direction="-1" aria-label="Previous year">&#8592;</button>'
		+ '<span class="tc-plan-period-label">' + esc(String(yearNumber)) + '</span>'
		+ '<button type="button" class="tc-plan-nav-btn" data-action="plan-year-step" data-direction="1" aria-label="Next year">&#8594;</button>'
		+ (yearNumber !== currentPlanYearNumber() ? '<button type="button" class="tc-btn tc-btn-sm" data-action="plan-year-now">This year</button>' : '')
		+ '</div>'
		+ (isReadOnly ? '' : '<div class="tc-plan-actions">'
			+ '<button type="button" class="tc-btn tc-btn-ai" data-action="plan-ai-year"' + (_aiBusy ? ' disabled' : '') + '>' + (_planAiBusyAction === 'year' ? 'Thinking…' : 'Suggest targets &amp; milestones') + '</button>'
			+ '<button type="button" class="tc-btn tc-btn-primary" data-action="plan-target-new">Add target</button>'
			+ '</div>')
		+ '</div>';
	html += '<p class="tc-plan-summary">' + esc(planYearSummaryText(yearNumber)) + '</p>';
	if (!isReadOnly) {
		html += '<div class="tc-plan-note-row"><label class="tc-plan-note-label" for="tc-plan-focus-note">Optional focus note for the AI</label>'
			+ '<input type="text" class="tc-input" id="tc-plan-focus-note" maxlength="200" placeholder="e.g. finish Invoice App v1 and get the first paying users" value="' + esc(_planFocusNote) + '"></div>';
	}
	html += planFailureHtml('year', _planYearFailure);
	if (_planNewTarget) html += renderPlanTargetFormHtml();
	if (_planYearDraft && _planYearDraft.year === yearNumber) html += renderPlanYearDraftHtml();
	html += renderPlanStarterHtml(yearNumber, allTargets.length === 0 && !_planNewTarget);
	if (activeTargets.length) {
		html += '<div class="tc-plan-list">' + activeTargets.map(renderPlanTargetCardHtml).join('') + '</div>';
	} else if (allTargets.length && !_planNewTarget) {
		html += '<p class="tc-plan-hint">No active targets for ' + esc(String(yearNumber)) + ' - reopen one below or add a target.</p>';
	}
	if (quietTargets.length) {
		html += '<details class="tc-plan-quiet"><summary>Finished and dropped targets (' + quietTargets.length + ')</summary><div class="tc-plan-quiet-list">'
			+ quietTargets.map(renderPlanQuietTargetHtml).join('') + '</div></details>';
	}
	if (!allTargets.length && !isReadOnly) {
		var carryCandidates = planCarryoverCandidates(yearNumber);
		if (carryCandidates.length) {
			var openCount = 0;
			carryCandidates.forEach(function (target) {
				target.milestones.forEach(function (milestone) { if (!milestone.done) openCount++; });
			});
			html += '<div class="tc-plan-carry"><p><strong>Carry over open milestones from ' + esc(String(yearNumber - 1)) + '?</strong> ' + openCount + ' unfinished milestone' + (openCount === 1 ? '' : 's') + ' from ' + esc(String(yearNumber - 1)) + ' can move to the same months of ' + esc(String(yearNumber)) + '.</p>'
				+ '<button type="button" class="tc-btn tc-btn-primary tc-btn-sm" data-action="plan-carryover" data-year="' + yearNumber + '">Carry over open milestones</button></div>';
		}
	}
	host.innerHTML = html;
}
function planMovableMilestones(monthKey) {
	var currentMonth = currentPlanMonthKey();
	var list = [];
	DB.plan.targets.forEach(function (target) {
		if (target.status !== 'active') return;
		target.milestones.forEach(function (milestone) {
			if (milestone.done) return;
			if (milestone.targetMonth === monthKey) return;
			if (milestone.targetMonth < currentMonth) return;
			list.push({ target: target, milestone: milestone });
		});
	});
	return list.slice(0, 40);
}
function planTasksSummaryForMonth(monthKey) {
	var dueCount = 0;
	var openDueCount = 0;
	var doneInMonth = 0;
	var areaDue = {};
	DB.tasks.forEach(function (task) {
		if (task.dueDate && task.dueDate.indexOf(monthKey) === 0) {
			dueCount++;
			if (task.status !== 'done') openDueCount++;
			areaDue[task.area] = (areaDue[task.area] || 0) + 1;
		}
		if (task.completedAt && task.completedAt.indexOf(monthKey) === 0) doneInMonth++;
	});
	return { dueCount: dueCount, openDueCount: openDueCount, doneInMonth: doneInMonth, areaDue: areaDue };
}
function renderPlanMonthDraftHtml() {
	var draft = _planMonthDraft;
	if (!draft) return '';
	var html = '<section class="tc-plan-draft">';
	html += '<div class="tc-plan-draft-head"><h2 class="tc-plan-section-title">Suggested plan for ' + esc(planMonthLabel(draft.monthKey)) + '</h2><span class="tc-plan-hint">Drafts only - tasks are added only when you confirm.</span></div>';
	if (draft.intro) html += '<p class="tc-plan-draft-intro">' + esc(draft.intro) + '</p>';
	if (draft.focus.length) {
		html += '<div class="tc-plan-draft-block"><span class="tc-plan-step-label">Suggested focus</span><ul class="tc-plan-focus-list">'
			+ draft.focus.map(function (item) {
				return '<li><strong>' + esc(item.milestoneTitle) + '</strong> <span class="tc-plan-target-ref">' + esc(item.targetTitle) + '</span>' + (item.reason ? '<span class="tc-plan-draft-why">' + esc(item.reason) + '</span>' : '') + '</li>';
			}).join('') + '</ul></div>';
	}
	if (draft.tasks.length) {
		html += '<div class="tc-plan-draft-block"><span class="tc-plan-step-label">Suggested tasks</span><div class="tc-plan-draft-list">'
			+ draft.tasks.map(function (taskItem, index) {
				return '<label class="tc-plan-draft-task"><input type="checkbox" data-plan-month-draft-index="' + index + '"' + (taskItem.selected ? ' checked' : '') + '><span><strong>' + esc(taskItem.title) + '</strong>'
					+ (taskItem.why ? '<span class="tc-plan-draft-why">' + esc(taskItem.why) + '</span>' : '')
					+ '<span class="tc-plan-draft-meta">' + planScopePlainText({ areaId: taskItem.areaId, groupId: taskItem.groupId || '', projectId: taskItem.projectId || '' }) + ' · Due ' + esc(shortDate(taskItem.dueDate)) + ' · ' + esc(formatMinutes(taskItem.estimateMinutes)) + '</span></span></label>';
			}).join('') + '</div></div>';
	}
	if (draft.deferNote) html += '<p class="tc-plan-draft-note"><strong>Can wait:</strong> ' + esc(draft.deferNote) + '</p>';
	if (draft.tip) html += '<p class="tc-plan-draft-tip">Tip: ' + esc(draft.tip) + '</p>';
	if (!isReadOnly && draft.tasks.length) {
		html += '<div class="tc-plan-actions"><button type="button" class="tc-btn tc-btn-primary tc-btn-sm" data-action="plan-month-draft-add">Add selected tasks</button><button type="button" class="tc-btn tc-btn-sm" data-action="plan-month-draft-discard">Discard</button></div>';
	}
	html += '</section>';
	return html;
}
function renderPlanMonthView() {
	var host = el('tc-plan-month-panel');
	if (!host) return;
	var monthKey = planSelectedMonth();
	var monthLabelText = planMonthLabel(monthKey);
	var monthItems = planMilestonesForMonth(monthKey);
	var overdueItems = planOverdueMilestones();
	var doneHere = 0;
	monthItems.forEach(function (item) { if (item.milestone.done) doneHere++; });
	var html = '';
	html += '<div class="tc-plan-toolbar">'
		+ '<div class="tc-plan-period">'
		+ '<button type="button" class="tc-plan-nav-btn" data-action="plan-month-step" data-direction="-1" aria-label="Previous month">&#8592;</button>'
		+ '<span class="tc-plan-period-label">' + esc(monthLabelText) + '</span>'
		+ '<button type="button" class="tc-plan-nav-btn" data-action="plan-month-step" data-direction="1" aria-label="Next month">&#8594;</button>'
		+ (monthKey !== currentPlanMonthKey() ? '<button type="button" class="tc-btn tc-btn-sm" data-action="plan-month-now">This month</button>' : '')
		+ '</div>'
		+ (isReadOnly ? '' : '<div class="tc-plan-actions"><button type="button" class="tc-btn tc-btn-ai" data-action="plan-ai-month"' + (_aiBusy ? ' disabled' : '') + '>' + (_planAiBusyAction === 'month' ? 'Thinking…' : 'Shape ' + esc(monthLabelText.split(' ')[0]) + ' with AI') + '</button></div>')
		+ '</div>';
	var summary = monthItems.length
		? doneHere + ' of ' + monthItems.length + ' milestone' + (monthItems.length === 1 ? '' : 's') + ' done this month'
		: 'No milestones planned for ' + monthLabelText + ' yet';
	if (overdueItems.length) summary += ' - ' + overdueItems.length + ' from an earlier month still open';
	html += '<p class="tc-plan-summary">' + esc(summary) + '</p>';
	html += planFailureHtml('month', _planMonthFailure);
	if (_planMonthDraft && _planMonthDraft.monthKey === monthKey) html += renderPlanMonthDraftHtml();
	html += '<section class="tc-plan-card"><h2 class="tc-plan-section-title">Milestones in ' + esc(monthLabelText) + '</h2>';
	if (monthItems.length) {
		html += '<div class="tc-plan-milestones">' + monthItems.map(function (item) {
			return '<div class="tc-plan-milestone-row' + (item.milestone.done ? ' is-done' : '') + '">'
				+ '<button type="button" class="tc-plan-check' + (item.milestone.done ? ' is-checked' : '') + '" data-action="plan-milestone-toggle" data-target-id="' + esc(item.target.id) + '" data-milestone-id="' + esc(item.milestone.id) + '" role="checkbox" aria-checked="' + (item.milestone.done ? 'true' : 'false') + '" aria-label="' + (item.milestone.done ? 'Mark milestone not done' : 'Mark milestone done') + '"' + (isReadOnly ? ' disabled' : '') + '></button>'
				+ '<span class="tc-plan-milestone-title">' + esc(item.milestone.title) + '</span>'
				+ planScopeChipsHtml(planMilestoneScope(item.target, item.milestone))
				+ '<span class="tc-plan-target-ref">' + esc(item.target.title) + '</span></div>';
		}).join('') + '</div>';
	} else {
		html += '<p class="tc-plan-hint">Nothing planned for this month yet. Use the AI button above, add a milestone below, or move an upcoming milestone here.</p>';
	}
	html += '</section>';
	if (overdueItems.length) {
		html += '<section class="tc-plan-card tc-plan-overdue-card"><h2 class="tc-plan-section-title">Still open from earlier months</h2><div class="tc-plan-milestones">'
			+ overdueItems.map(function (item) {
				return '<div class="tc-plan-milestone-row"><button type="button" class="tc-plan-check" data-action="plan-milestone-toggle" data-target-id="' + esc(item.target.id) + '" data-milestone-id="' + esc(item.milestone.id) + '" role="checkbox" aria-checked="false" aria-label="Mark milestone done"' + (isReadOnly ? ' disabled' : '') + '></button>'
					+ '<span class="tc-plan-month-chip is-overdue">' + esc(planMonthShortLabel(item.milestone.targetMonth)) + '</span>'
					+ '<span class="tc-plan-milestone-title">' + esc(item.milestone.title) + '</span>'
					+ planScopeChipsHtml(planMilestoneScope(item.target, item.milestone))
					+ '<span class="tc-plan-target-ref">' + esc(item.target.title) + '</span></div>';
			}).join('') + '</div></section>';
	}
	if (!isReadOnly) {
		var activeTargets = DB.plan.targets.filter(function (target) { return target.status === 'active'; });
		if (activeTargets.length) {
			html += '<section class="tc-plan-card"><h2 class="tc-plan-section-title">Add a milestone in ' + esc(monthLabelText) + '</h2>'
				+ '<div class="tc-plan-inline-form">'
				+ '<select class="tc-input tc-select" data-plan-month-target aria-label="Target"><option value="">Pick a target</option>' + activeTargets.map(function (target) {
					return '<option value="' + esc(target.id) + '">' + esc(target.title) + ' (' + esc(String(target.targetYear)) + ')</option>';
				}).join('') + '</select>'
				+ '<input type="text" class="tc-input" data-plan-month-milestone-title maxlength="' + PLAN_MILESTONE_TITLE_MAX + '" placeholder="Milestone - a result you can tick">'
				+ '<button type="button" class="tc-btn tc-btn-sm" data-action="plan-month-add-milestone">Add milestone</button>'
				+ '</div></section>';
		}
		var movable = planMovableMilestones(monthKey);
		if (movable.length) {
			html += '<section class="tc-plan-card"><h2 class="tc-plan-section-title">Move a milestone here</h2>'
				+ '<div class="tc-plan-inline-form"><select class="tc-input tc-select" data-plan-move-milestone aria-label="Milestone to move">'
				+ '<option value="">Pick an upcoming milestone</option>'
				+ movable.map(function (item) {
					return '<option value="' + esc(item.target.id + '|' + item.milestone.id) + '">' + esc(item.milestone.title) + ' - ' + esc(item.target.title) + ' (' + esc(planMonthShortLabel(item.milestone.targetMonth)) + ')</option>';
				}).join('')
				+ '</select><button type="button" class="tc-btn tc-btn-sm" data-action="plan-month-move-milestone">Move here</button></div></section>';
		}
	}
	var taskSummary = planTasksSummaryForMonth(monthKey);
	html += '<section class="tc-plan-card"><h2 class="tc-plan-section-title">Tasks in ' + esc(monthLabelText) + '</h2>';
	if (taskSummary.dueCount || taskSummary.doneInMonth) {
		html += '<p class="tc-plan-month-tasks-summary">' + taskSummary.dueCount + ' task' + (taskSummary.dueCount === 1 ? '' : 's') + ' due this month (' + taskSummary.openDueCount + ' open) - ' + taskSummary.doneInMonth + ' completed this month.</p>';
		var areasHtml = '';
		currentAreas().forEach(function (area) {
			var count = taskSummary.areaDue[area.id] || 0;
			if (count) areasHtml += '<span class="tc-chip">' + esc(area.label) + ' ' + count + ' due</span>';
		});
		if (areasHtml) html += '<div class="tc-chip-row">' + areasHtml + '</div>';
	} else {
		html += '<p class="tc-plan-hint">No tasks due or completed in ' + esc(monthLabelText) + ' yet.</p>';
	}
	html += '</section>';
	host.innerHTML = html;
}

/* ── Focus view month strip ────────────────────────────────────────────── */

function renderFocusPlanStrip() {
	var host = el('tc-focus-plan');
	if (!host) return;
	if (!DB || !DB.plan) { host.innerHTML = ''; return; }
	var currentYearNumber = currentPlanYearNumber();
	var currentMonthKey = currentPlanMonthKey();
	var activeYearTargets = planTargetsForYear(currentYearNumber).filter(function (target) { return target.status === 'active'; });
	if (!activeYearTargets.length) {
		if (DB.ui.planInviteDismissed || isReadOnly) { host.innerHTML = ''; return; }
		host.innerHTML = '<section class="tc-plan-focus-card tc-plan-invite"><div class="tc-plan-focus-head"><div><h2 class="tc-card-title">Plan ' + esc(String(currentYearNumber)) + '</h2><p class="tc-card-sub">Let the guide suggest 3 targets from your projects and open tasks - it takes a minute.</p></div><div class="tc-plan-invite-actions"><button type="button" class="tc-btn tc-btn-primary tc-btn-sm" data-action="plan-open" data-plan-tab="year">Open plan</button><button type="button" class="tc-btn tc-btn-sm" data-action="plan-invite-dismiss" aria-label="Dismiss plan invitation">Dismiss</button></div></div></section>';
		return;
	}
	var monthItems = planMilestonesForMonth(currentMonthKey);
	var doneCount = 0;
	monthItems.forEach(function (item) { if (item.milestone.done) doneCount++; });
	var rows = monthItems.slice(0, 3).map(function (item) {
		return '<div class="tc-plan-focus-row' + (item.milestone.done ? ' is-done' : '') + '">'
			+ '<button type="button" class="tc-plan-check' + (item.milestone.done ? ' is-checked' : '') + '" data-action="plan-milestone-toggle" data-target-id="' + esc(item.target.id) + '" data-milestone-id="' + esc(item.milestone.id) + '" role="checkbox" aria-checked="' + (item.milestone.done ? 'true' : 'false') + '" aria-label="' + (item.milestone.done ? 'Mark milestone not done' : 'Mark milestone done') + '"' + (isReadOnly ? ' disabled' : '') + '></button>'
			+ '<span class="tc-plan-focus-ms">' + esc(item.milestone.title) + '</span><span class="tc-plan-target-ref">' + esc(item.target.title) + '</span></div>';
	}).join('');
	var summary = monthItems.length
		? doneCount + ' of ' + monthItems.length + ' milestone' + (monthItems.length === 1 ? '' : 's') + ' done this month'
		: 'No milestones due in ' + planMonthLabel(currentMonthKey);
	host.innerHTML = '<section class="tc-plan-focus-card"><div class="tc-plan-focus-head"><div><h2 class="tc-card-title">This month plan</h2><p class="tc-card-sub">' + esc(summary) + '</p></div><button type="button" class="tc-btn tc-btn-sm" data-action="plan-open" data-plan-tab="month">Open plan</button></div>'
		+ (rows ? '<div class="tc-plan-focus-rows">' + rows + '</div>' : '') + '</section>';
}

/* ── Plan AI: context, prompts, validation of AI drafts and confirm ─────── */

function planAiCategoriesContext() {
	return currentAreas().map(function (area) { return { id: area.id, label: area.label }; });
}
function planAiAppsContext() {
	var openByProject = {};
	DB.tasks.forEach(function (task) {
		if (task.status !== 'done' && task.projectId) openByProject[task.projectId] = (openByProject[task.projectId] || 0) + 1;
	});
	return DB.projects.map(function (project) {
		var group = project.groupId ? appGroupById(project.groupId) : null;
		return {
			name: project.name,
			areaName: areaLabel(projectAreaIdOf(project)),
			groupName: group ? group.name : '',
			openTasks: openByProject[project.id] || 0
		};
	});
}
function planAiOpenCountsByArea() {
	var openByArea = {};
	currentAreas().forEach(function (area) { openByArea[area.id] = 0; });
	DB.tasks.forEach(function (task) { if (task.status !== 'done' && openByArea[task.area] !== undefined) openByArea[task.area]++; });
	return currentAreas().map(function (area) { return { areaName: area.label, openTasks: openByArea[area.id] || 0 }; });
}
function planAiRecentDoneTitles() {
	return doneTasks().slice(0, 10).map(function (task) { return task.title.slice(0, 120); });
}
function planAiGroupsContext() {
	return DB.appGroups.map(function (group) {
		var areaId = groupAreaIdOf(group);
		return {
			name: group.name,
			areaName: areaId && isAreaId(areaId) ? areaLabel(areaId) : '',
			openTasks: openTaskCountForGroup(group.id, areaId)
		};
	});
}
function buildYearPlanPrompt(yearNumber) {
	return [
		'TASKCOMPASS_YEAR_PLAN',
		'You are TaskCompass, a calm yearly planning coach for one busy solo developer. Read the JSON context and suggest a small, realistic set of targets for the year.',
		'Return ONLY strict JSON, no markdown, with this exact shape:',
		'{"intro":"one short sentence","targets":[{"title":"result to be true by the end of the year","why":"one short reason, max 90 chars","areaName":"existing category name","groupName":"existing project group name or empty","projectName":"existing project name or empty","milestones":[{"title":"a checkable result","month":"YYYY-MM"}]}],"tip":"one short planning tip"}',
		'Rules:',
		'- Suggest 3 to 5 targets, not more.',
		'- Every target has 2 to 4 milestones that are results you can tick, spread through ' + yearNumber + '.',
		'- Every milestone month must be a real month inside ' + yearNumber + ' (format YYYY-MM).',
		'- Every target must choose one areaName from context.categories. groupName must be an existing project group from context.groups in that same category (or empty); projectName must be an existing project from context.apps in that category and group (or empty).',
		'- Never invent categories, project groups or projects. When unsure about the project group or project, leave them empty but still choose the category so AI-created tasks land in the right area.',
		'- Match what the owner already works on: open tasks, recent done work, project names and project groups; focusNote is their own wish for the year.',
		'- Keep titles short and concrete (under 80 chars), no hype, no fluff.',
		'- Do not repeat existing targets or milestones already listed in the context.'
	].join('\n');
}
function buildYearPlanContext(yearNumber) {
	return {
		today: todayIso(),
		year: yearNumber,
		focusNote: cleanText(_planFocusNote, 200),
		categories: planAiCategoriesContext(),
		groups: planAiGroupsContext(),
		apps: planAiAppsContext().slice(0, 60),
		openTasksByArea: planAiOpenCountsByArea(),
		recentDoneTitles: planAiRecentDoneTitles(),
		existingTargets: planTargetsForYear(yearNumber).map(function (target) {
			var targetScope = planScopeNames(planTargetScope(target));
			return {
				title: target.title,
				why: target.why,
				areaName: targetScope.areaName,
				groupName: targetScope.groupName,
				projectName: targetScope.projectName,
				milestones: target.milestones.map(function (milestone) {
					var milestoneScope = planScopeNames(planMilestoneScope(target, milestone));
					return { title: milestone.title, month: milestone.targetMonth, areaName: milestoneScope.areaName, groupName: milestoneScope.groupName, projectName: milestoneScope.projectName };
				})
			};
		})
	};
}
function buildYearPlanDraft(parsed, yearNumber) {
	if (!parsed || !Array.isArray(parsed.targets)) return null;
	var existingTitles = {};
	planTargetsForYear(yearNumber).forEach(function (target) { existingTitles[target.title.toLowerCase()] = true; });
	var draftTargets = [];
	parsed.targets.forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || draftTargets.length >= 5) return;
		var title = cleanText(entry.title, PLAN_TARGET_TITLE_MAX).replace(/\s+/g, ' ');
		if (!title) return;
		if (existingTitles[title.toLowerCase()]) return;
		existingTitles[title.toLowerCase()] = true;
		var scope = planResolveScope({ areaName: entry.areaName, groupName: entry.groupName, projectName: entry.projectName }, DB, projectAreaFallbackIdFor(DB));
		var milestones = [];
		(Array.isArray(entry.milestones) ? entry.milestones : []).forEach(function (milestoneEntry) {
			if (!milestoneEntry || typeof milestoneEntry !== 'object' || milestones.length >= 4) return;
			var milestoneTitle = cleanText(milestoneEntry.title, PLAN_MILESTONE_TITLE_MAX).replace(/\s+/g, ' ');
			if (!milestoneTitle) return;
			milestones.push({ title: milestoneTitle, targetMonth: planClampMonthToYear(milestoneEntry.month, yearNumber) });
		});
		draftTargets.push({
			title: title,
			why: cleanText(entry.why, PLAN_TARGET_WHY_MAX),
			areaId: scope.areaId,
			groupId: scope.groupId,
			projectId: scope.projectId,
			milestones: milestones,
			selected: true
		});
	});
	return {
		year: yearNumber,
		intro: cleanText(parsed.intro, 300),
		tip: cleanText(parsed.tip, 300),
		targets: draftTargets,
		editingIndex: -1
	};
}
function runYearPlanAi() {
	if (isReadOnly) return;
	if (_aiBusy) { notify('The AI is still working on the last request - wait a moment.', 'info'); return; }
	if (!aiReady()) { notifyAiOff(); return; }
	var yearNumber = planSelectedYear();
	_planAiBusyAction = 'year';
	_planYearFailure = null;
	requestAiJson(buildYearPlanPrompt(yearNumber), JSON.stringify(buildYearPlanContext(yearNumber)), function (result) {
		_planAiBusyAction = '';
		if (result.kind === 'ok') {
			if (result.warning) notify(String(result.warning), 'warning');
			var draft = buildYearPlanDraft(result.parsed, yearNumber);
			if (draft && draft.targets.length) {
				_planYearDraft = draft;
				_planYearFailure = null;
			} else {
				_planYearDraft = null;
				_planYearFailure = { scope: 'year', message: 'The AI did not suggest any new targets. Try again or add one yourself.', rawText: '' };
				notify('The AI did not suggest new targets - try again or add your own.', 'info');
			}
		} else if (result.kind === 'unreadable' || result.kind === 'empty' || result.kind === 'error') {
			_planYearFailure = { scope: 'year', message: result.message, rawText: result.rawText || '' };
			notify(result.message, result.kind === 'error' ? 'error' : 'warning');
		}
		if (DB.ui.view === 'plan') renderPlanView(); else renderAll();
	});
	renderPlanView();
}
function buildMonthPlanPrompt(monthKey) {
	return [
		'TASKCOMPASS_MONTH_PLAN',
		'You are TaskCompass, a calm monthly planning coach for one busy solo developer. Read the JSON context and shape a small, realistic plan for the selected month.',
		'Return ONLY strict JSON, no markdown, with this exact shape:',
		'{"intro":"one short sentence","focus":[{"targetId":"existing target id","milestoneId":"existing milestone id","reason":"why this matters this month, max 90 chars"}],"tasks":[{"title":"one concrete task","why":"why it helps, max 90 chars","areaName":"existing category name","groupName":"existing project group name or empty","projectName":"existing project name or empty","dueDate":"YYYY-MM-DD","estimateMinutes":30}],"deferNote":"what can wait, one short line","tip":"one short tip"}',
		'Rules:',
		'- Pick at most 3 focus milestones from context.targets (use their real targetId and milestoneId, prefer due or overdue ones).',
		'- Suggest 3 to 6 concrete tasks that move those milestones forward, each doable in 15-60 minutes.',
		'- Every dueDate must be a real date inside ' + monthKey + ' (format YYYY-MM-DD).',
		'- Every task must use areaName from context.categories and groupName from context.groups (same category) or empty; projectName only from context.apps as an existing project in that category and group (or empty).',
		'- When a task moves a focus milestone, copy the milestone areaName, groupName and projectName from context.targets so the task lands in the correct category area.',
		'- Never invent projects, project groups or categories; put tasks in an existing category.',
		'- Do not repeat tasks already listed in context.tasksDueThisMonth or your own list.',
		'- Keep titles short and direct; no fluff or hype.'
	].join('\n');
}
function buildMonthPlanContext(monthKey) {
	return {
		today: todayIso(),
		month: monthKey,
		monthLabel: planMonthLabel(monthKey),
		timeBudgetMinutes: Number(DB.ui.timeBudget) || 0,
		energy: DB.ui.energy === 'low' ? 'low' : 'normal',
		categories: planAiCategoriesContext(),
		groups: planAiGroupsContext(),
		apps: planAiAppsContext().slice(0, 60),
		openTasksByArea: planAiOpenCountsByArea(),
		targets: DB.plan.targets.filter(function (target) { return target.status === 'active'; }).map(function (target) {
			var targetScope = planScopeNames(planTargetScope(target));
			return {
				targetId: target.id,
				title: target.title,
				areaName: targetScope.areaName,
				groupName: targetScope.groupName,
				projectName: targetScope.projectName,
				milestones: target.milestones.map(function (milestone) {
					var milestoneScope = planScopeNames(planMilestoneScope(target, milestone));
					return {
						milestoneId: milestone.id,
						title: milestone.title,
						month: milestone.targetMonth,
						done: milestone.done,
						overdue: !milestone.done && milestone.targetMonth < currentPlanMonthKey(),
						areaName: milestoneScope.areaName,
						groupName: milestoneScope.groupName,
						projectName: milestoneScope.projectName
					};
				})
			};
		}),
		tasksDueThisMonth: DB.tasks.filter(function (task) {
			return task.dueDate && task.dueDate.indexOf(monthKey) === 0;
		}).slice(0, 30).map(function (task) {
			return { title: task.title.slice(0, 120), areaName: areaLabel(task.area), groupName: projectGroupNameForTask(task), projectName: projectNameOf(task.projectId), done: task.status === 'done' };
		})
	};
}
function buildMonthPlanDraft(parsed, monthKey) {
	if (!parsed) return null;
	var focus = [];
	(Array.isArray(parsed.focus) ? parsed.focus : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || focus.length >= 3) return;
		var target = planTargetById(String(entry.targetId || ''));
		if (!target || target.status !== 'active') return;
		var milestone = planMilestoneInTarget(target, String(entry.milestoneId || ''));
		if (!milestone) return;
		var alreadyAdded = focus.some(function (item) { return item.milestoneId === milestone.id; });
		if (alreadyAdded) return;
		var focusScope = planMilestoneScope(target, milestone);
		focus.push({
			targetId: target.id,
			milestoneId: milestone.id,
			targetTitle: target.title,
			milestoneTitle: milestone.title,
			areaId: focusScope.areaId,
			groupId: focusScope.groupId,
			projectId: focusScope.projectId,
			reason: cleanText(entry.reason, 160)
		});
	});
	var existingTitles = {};
	DB.tasks.forEach(function (task) { existingTitles[normText(task.title)] = true; });
	var tasks = [];
	(Array.isArray(parsed.tasks) ? parsed.tasks : []).forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || tasks.length >= 6) return;
		var title = cleanText(entry.title, 200).replace(/\s+/g, ' ');
		if (!title) return;
		var titleKey = normText(title);
		if (existingTitles[titleKey]) return;
		existingTitles[titleKey] = true;
		var scope = planResolveScope({ areaName: entry.areaName, groupName: entry.groupName, projectName: entry.projectName }, DB, projectAreaFallbackIdFor(DB));
		tasks.push({
			title: title,
			why: cleanText(entry.why, 200),
			areaId: scope.areaId,
			groupId: scope.groupId,
			projectId: scope.projectId,
			dueDate: planClampDateToMonth(entry.dueDate, monthKey),
			estimateMinutes: planClampEstimate(entry.estimateMinutes),
			selected: true
		});
	});
	return {
		monthKey: monthKey,
		intro: cleanText(parsed.intro, 300),
		focus: focus,
		tasks: tasks,
		deferNote: cleanText(parsed.deferNote, 300),
		tip: cleanText(parsed.tip, 300)
	};
}
function runMonthPlanAi() {
	if (isReadOnly) return;
	if (_aiBusy) { notify('The AI is still working on the last request - wait a moment.', 'info'); return; }
	if (!aiReady()) { notifyAiOff(); return; }
	var monthKey = planSelectedMonth();
	_planAiBusyAction = 'month';
	_planMonthFailure = null;
	requestAiJson(buildMonthPlanPrompt(monthKey), JSON.stringify(buildMonthPlanContext(monthKey)), function (result) {
		_planAiBusyAction = '';
		if (result.kind === 'ok') {
			if (result.warning) notify(String(result.warning), 'warning');
			var draft = buildMonthPlanDraft(result.parsed, monthKey);
			if (draft && (draft.tasks.length || draft.focus.length)) {
				_planMonthDraft = draft;
				_planMonthFailure = null;
			} else {
				_planMonthDraft = null;
				_planMonthFailure = { scope: 'month', message: 'The AI did not suggest any usable tasks for this month. Try again or add a task yourself.', rawText: '' };
				notify('The AI did not suggest usable tasks - try again or add one yourself.', 'info');
			}
		} else if (result.kind === 'unreadable' || result.kind === 'empty' || result.kind === 'error') {
			_planMonthFailure = { scope: 'month', message: result.message, rawText: result.rawText || '' };
			notify(result.message, result.kind === 'error' ? 'error' : 'warning');
		}
		if (DB.ui.view === 'plan') renderPlanView(); else renderAll();
	});
	renderPlanView();
}
function addMonthDraftTasks() {
	if (isReadOnly || !_planMonthDraft) return 0;
	var draft = _planMonthDraft;
	var added = 0;
	draft.tasks.forEach(function (item) {
		if (!item.selected) return;
		var title = cleanText(item.title, 300).replace(/\s+/g, ' ');
		if (!title) return;
		if (DB.tasks.some(function (task) { return normText(task.title) === normText(title); })) return;
		var task = addTask({
			title: title,
			notes: item.why,
			area: item.areaId,
			projectId: item.projectId || '',
			groupId: item.projectId ? '' : (item.groupId || ''),
			dueDate: item.dueDate,
			estimateMinutes: item.estimateMinutes,
			source: 'ai'
		});
		if (!task) return;
		added++;
	});
	if (added) {
		_planMonthDraft = null;
		persist();
		renderAll();
		notify('Added ' + added + ' task' + (added === 1 ? '' : 's') + ' for ' + planMonthLabel(draft.monthKey), 'success');
	} else {
		notify('Nothing to add - those tasks already exist.', 'info');
	}
	return added;
}
function buildMilestonePlanPrompt() {
	return [
		'TASKCOMPASS_MILESTONE_TASKS',
		'You are TaskCompass, a calm planning coach for one busy solo developer. Break the given milestone into a few small concrete tasks.',
		'Return ONLY strict JSON, no markdown, with this exact shape:',
		'{"tasks":[{"title":"one concrete task","why":"why it helps, max 90 chars","areaName":"copy context.milestone.scope.areaName","groupName":"copy context.milestone.scope.groupName or empty","projectName":"a project from context.milestone.scope.apps or empty","estimateMinutes":30,"dueDate":"YYYY-MM-DD","steps":["a small step"]}],"tip":"one short tip"}',
		'Rules:',
		'- Suggest 2 to 5 concrete tasks that lead to the milestone, each doable in 15-60 minutes.',
		'- Keep every task in the milestone category: areaName must equal context.milestone.scope.areaName and groupName must equal context.milestone.scope.groupName (or empty). Never move a task to another category.',
		'- Pick projectName only from context.milestone.scope.apps (or empty). When there is exactly one project, use it.',
		'- Use the milestone month for due dates when it is the current or a future month; otherwise leave dueDate empty.',
		'- Add 2 to 4 short steps only when the task benefits from them; otherwise return an empty steps array.',
		'- Do not repeat the open tasks listed in context.openTasks, and do not invent facts.'
	].join('\n');
}
function buildMilestonePlanContext(target, milestone) {
	var milestoneScope = planMilestoneScope(target, milestone);
	var milestoneNames = planScopeNames(milestoneScope);
	var targetNames = planScopeNames(planTargetScope(target));
	var scopeApps = planProjectsForScope(milestoneScope).map(function (project) { return project.name; });
	return {
		today: todayIso(),
		target: {
			title: target.title,
			why: target.why,
			areaName: targetNames.areaName,
			groupName: targetNames.groupName,
			projectName: targetNames.projectName
		},
		milestone: {
			title: milestone.title,
			month: milestone.targetMonth,
			monthLabel: planMonthLabel(milestone.targetMonth),
			scope: {
				areaName: milestoneNames.areaName,
				groupName: milestoneNames.groupName,
				projectName: milestoneNames.projectName,
				apps: scopeApps
			}
		},
		openTasks: DB.tasks.filter(function (task) {
			if (task.status === 'done') return false;
			if (milestoneScope.areaId && task.area !== milestoneScope.areaId) return false;
			if (milestoneScope.projectId) return task.projectId === milestoneScope.projectId;
			if (milestoneScope.groupId) return projectGroupIdForTask(task) === milestoneScope.groupId;
			return true;
		}).slice(0, 20).map(function (task) { return task.title.slice(0, 120); })
	};
}
function buildMilestonePlanDraft(parsed, target, milestone) {
	if (!parsed || !Array.isArray(parsed.tasks)) return null;
	var monthKey = milestone.targetMonth;
	var monthIsFuture = monthKey >= currentPlanMonthKey();
	var baseScope = planMilestoneScope(target, milestone);
	var existingTitles = {};
	DB.tasks.forEach(function (task) { existingTitles[normText(task.title)] = true; });
	var tasks = [];
	parsed.tasks.forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || tasks.length >= 5) return;
		var title = cleanText(entry.title, 200).replace(/\s+/g, ' ');
		if (!title) return;
		var titleKey = normText(title);
		if (existingTitles[titleKey]) return;
		existingTitles[titleKey] = true;
		var steps = [];
		(Array.isArray(entry.steps) ? entry.steps : []).forEach(function (stepEntry) {
			if (steps.length >= 4) return;
			var stepText = cleanText(typeof stepEntry === 'string' ? stepEntry : (stepEntry && stepEntry.text), 300);
			if (!stepText) return;
			var stepKey = normText(stepText);
			var stepSeen = steps.some(function (existing) { return normText(existing) === stepKey; });
			if (!stepSeen) steps.push(stepText);
		});
		var taskScope = planNarrowScopeForTask(baseScope, { projectId: entry.projectId || '', projectName: entry.projectName || '' });
		tasks.push({
			title: title,
			why: cleanText(entry.why, 200),
			areaId: taskScope.areaId,
			groupId: taskScope.groupId,
			projectId: taskScope.projectId,
			estimateMinutes: planClampEstimate(entry.estimateMinutes),
			dueDate: monthIsFuture ? planClampDateToMonth(entry.dueDate || '', monthKey) : '',
			steps: steps,
			selected: true
		});
	});
	return { targetId: target.id, milestoneId: milestone.id, tasks: tasks, tip: cleanText(parsed.tip, 300) };
}
function runMilestonePlanAi(targetId, milestoneId) {
	if (isReadOnly) return;
	if (_aiBusy) { notify('The AI is still working on the last request - wait a moment.', 'info'); return; }
	if (!aiReady()) { notifyAiOff(); return; }
	var target = planTargetById(targetId);
	var milestone = target ? planMilestoneInTarget(target, milestoneId) : null;
	if (!target || !milestone) return;
	_planAiBusyAction = 'milestone:' + milestone.id;
	_planMilestoneFailure = null;
	requestAiJson(buildMilestonePlanPrompt(), JSON.stringify(buildMilestonePlanContext(target, milestone)), function (result) {
		_planAiBusyAction = '';
		if (result.kind === 'ok') {
			if (result.warning) notify(String(result.warning), 'warning');
			var currentTarget = planTargetById(targetId);
			var currentMilestone = currentTarget ? planMilestoneInTarget(currentTarget, milestoneId) : null;
			var draft = currentTarget && currentMilestone ? buildMilestonePlanDraft(result.parsed, currentTarget, currentMilestone) : null;
			if (draft && draft.tasks.length) {
				_planMilestoneDraft = draft;
				_planMilestoneFailure = null;
			} else {
				_planMilestoneDraft = null;
				_planMilestoneFailure = { scope: 'milestone', targetId: targetId, milestoneId: milestoneId, message: 'The AI did not suggest any new tasks for this milestone. Try again or add a task yourself.', rawText: '' };
				notify('The AI did not suggest new tasks - try again or add your own.', 'info');
			}
		} else if (result.kind === 'unreadable' || result.kind === 'empty' || result.kind === 'error') {
			_planMilestoneFailure = { scope: 'milestone', targetId: targetId, milestoneId: milestoneId, message: result.message, rawText: result.rawText || '' };
			notify(result.message, result.kind === 'error' ? 'error' : 'warning');
		}
		if (DB.ui.view === 'plan') renderPlanView(); else renderAll();
	});
	renderPlanView();
}
function addMilestoneDraftTasks() {
	if (isReadOnly || !_planMilestoneDraft) return 0;
	var draft = _planMilestoneDraft;
	var target = planTargetById(draft.targetId);
	if (!target) { _planMilestoneDraft = null; renderPlanView(); return 0; }
	var milestoneForScope = planMilestoneInTarget(target, draft.milestoneId);
	var baseScope = planMilestoneScope(target, milestoneForScope);
	var added = 0;
	draft.tasks.forEach(function (item) {
		if (!item.selected) return;
		var title = cleanText(item.title, 300).replace(/\s+/g, ' ');
		if (!title) return;
		if (DB.tasks.some(function (task) { return normText(task.title) === normText(title); })) return;
		var taskScope = planNarrowScopeForTask(baseScope, { projectId: item.projectId || '', projectName: item.projectName || '' });
		var task = addTask({
			title: title,
			notes: item.why,
			area: taskScope.areaId,
			projectId: taskScope.projectId,
			groupId: taskScope.projectId ? '' : (taskScope.groupId || ''),
			dueDate: item.dueDate,
			estimateMinutes: item.estimateMinutes,
			steps: item.steps || [],
			source: 'ai'
		});
		if (!task) return;
		added++;
	});
	if (added) {
		var milestone = planMilestoneInTarget(target, draft.milestoneId);
		var milestoneName = milestone ? milestone.title : 'milestone';
		_planMilestoneDraft = null;
		persist();
		renderAll();
		notify('Added ' + added + ' task' + (added === 1 ? '' : 's') + ' for "' + milestoneName.slice(0, 50) + '"', 'success');
	} else {
		notify('Nothing to add - those tasks already exist.', 'info');
	}
	return added;
}

/* ── Shared AI reply handling ──────────────────────────────────────────────
   tool.requestAI can return an empty string, whitespace or a quote-only
   reply (the relay occasionally returns an empty completion). Every AI
   action goes through requestAiJson: one immediate retry on a blank reply,
   then a clear outcome (ok / empty / error / unreadable) so callers never
   save a broken plan or show the old misleading "could not be read" note
   for a reply that never arrived. */

function isBlankAiResponse(response) {
	if (response === null || response === undefined) return true;
	var text = String(response).trim();
	if (!text) return true;
	return /^["'`\s]+$/.test(text);
}
function requestAiJson(prompt, contextJson, callback) {
	if (isReadOnly) { callback({ kind: 'readonly', message: 'Read-only mode - AI actions are disabled.', rawText: '', parsed: null, warning: '' }); return; }
	if (_aiBusy) { notify('The AI is still working on the last request - wait a moment.', 'info'); callback({ kind: 'busy', message: 'The AI is still working on the last request.', rawText: '', parsed: null, warning: '' }); return; }
	if (!aiReady()) { notifyAiOff(); callback({ kind: 'off', message: 'AI is off for this field.', rawText: '', parsed: null, warning: '' }); return; }
	var attempt = 0;
	var finished = false;
	_aiBusy = true;
	renderHeader();
	function finish(result) {
		if (finished) return;
		finished = true;
		_aiBusy = false;
		renderHeader();
		callback(result);
	}
	function handleReply(error, response) {
		if (finished) return;
		var errorText = error ? String(error) : '';
		if (isBlankAiResponse(response)) {
			if (errorText) {
				finish({ kind: 'error', message: 'AI error: ' + errorText, rawText: '', parsed: null, warning: '' });
				return;
			}
			if (attempt === 0) {
				attempt = 1;
				sendRequest();
				return;
			}
			finish({ kind: 'empty', message: 'The AI sent an empty reply - nothing changed. Try again.', rawText: '', parsed: null, warning: '' });
			return;
		}
		var rawText = String(response);
		var parsed = parseAiJson(rawText);
		var warning = errorText || '';
		if (!parsed) {
			finish({ kind: 'unreadable', message: 'The AI reply could not be read. Try again.', rawText: rawText.slice(0, 4000), parsed: null, warning: warning });
			return;
		}
		finish({ kind: 'ok', message: '', rawText: rawText.slice(0, 4000), parsed: parsed, warning: warning });
	}
	function sendRequest() {
		try {
			tool.requestAI(prompt, contextJson, function (error, response) { handleReply(error, response); });
		} catch (error) {
			finish({ kind: 'error', message: 'AI error: ' + String((error && error.message) || error), rawText: '', parsed: null, warning: '' });
		}
	}
	sendRequest();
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
		notify('Another project already uses that name', 'info');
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
		notify('Another project group already uses that name', 'info');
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
		if (task.area === areaId) {
			task.area = fallback.id;
			if (task.projectId) task.groupId = '';
			else if (task.groupId) task.groupId = groupMergeMap[task.groupId] || '';
			if (task.groupId && !appGroupInArea(task.groupId, task.area)) task.groupId = '';
			task.updatedAt = nowIso();
			movedTaskCount++;
		}
	});
	if (DB.ui.groupFilter && groupMergeMap[DB.ui.groupFilter]) DB.ui.groupFilter = groupMergeMap[DB.ui.groupFilter];
	if (DB.ui.projectFilter && projectMergeMap[DB.ui.projectFilter]) DB.ui.projectFilter = projectMergeMap[DB.ui.projectFilter];
	if (DB.ui.groupFilter && DB.ui.groupFilter !== '__none__' && !appGroupById(DB.ui.groupFilter)) DB.ui.groupFilter = '';
	if (DB.ui.projectFilter && DB.ui.projectFilter !== '__none__' && !projectById(DB.ui.projectFilter)) DB.ui.projectFilter = '';
	if (_captureArea === areaId) _captureArea = fallback.id;
	if (DB.ui.doneArea === areaId) DB.ui.doneArea = '';
	if (DB.ui.view === areaId) { DB.ui.view = 'all'; DB.ui.groupFilter = ''; }
	if (DB.ui.lastTaskView === areaId) DB.ui.lastTaskView = 'all';
	DB.plan.targets.forEach(function (target) {
		if (target.areaId === areaId) target.areaId = fallback.id;
		if (target.groupId && groupMergeMap[target.groupId]) target.groupId = groupMergeMap[target.groupId];
		if (target.groupId) {
			var targetGroup = appGroupById(target.groupId);
			if (!targetGroup || groupAreaIdOf(targetGroup) !== target.areaId) target.groupId = '';
		}
		if (target.projectId && projectMergeMap[target.projectId]) target.projectId = projectMergeMap[target.projectId];
		if (target.projectId && !projectById(target.projectId)) target.projectId = '';
		if (target.projectId && target.areaId) {
			var linkedProject = projectById(target.projectId);
			if (linkedProject && projectAreaIdOf(linkedProject) !== target.areaId) target.projectId = '';
		}
		target.milestones.forEach(function (milestone) {
			if (!milestone.areaId) return;
			if (milestone.areaId === areaId) milestone.areaId = fallback.id;
			if (milestone.groupId && groupMergeMap[milestone.groupId]) milestone.groupId = groupMergeMap[milestone.groupId];
			if (milestone.groupId) {
				var milestoneGroup = appGroupById(milestone.groupId);
				if (!milestoneGroup || groupAreaIdOf(milestoneGroup) !== milestone.areaId) milestone.groupId = '';
			}
			if (milestone.projectId && projectMergeMap[milestone.projectId]) milestone.projectId = projectMergeMap[milestone.projectId];
			if (milestone.projectId && !projectById(milestone.projectId)) milestone.projectId = '';
			if (milestone.projectId) {
				var milestoneProject = projectById(milestone.projectId);
				if (milestoneProject && (projectAreaIdOf(milestoneProject) !== milestone.areaId || (milestone.groupId && milestoneProject.groupId !== milestone.groupId))) milestone.projectId = '';
			}
		});
	});
	persist();
	renderAll();
	notify('Category removed' + (movedTaskCount ? ' - ' + movedTaskCount + ' task' + (movedTaskCount === 1 ? '' : 's') + ' moved to ' + fallback.label : '') + (movedAppCount ? ' - ' + movedAppCount + ' project' + (movedAppCount === 1 ? '' : 's') + ' moved to ' + fallback.label : ''), 'info');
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
	if (exists) { notify('A project with that name already exists in ' + areaLabel(areaId), 'info'); return ''; }
	var targetGroup = groupId ? appGroupInArea(groupId, areaId) : null;
	var project = { id: newId('prj'), name: name, groupId: targetGroup ? targetGroup.id : '', areaId: areaId, ssot: emptyProjectSsot() };
	DB.projects.push(project);
	persist();
	renderAll();
	notify('Project added to ' + areaLabel(areaId) + (targetGroup ? ' (' + targetGroup.name + ')' : ''), 'success');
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
	if (exists) { notify('A project group with that name already exists in ' + areaLabel(areaId), 'info'); return ''; }
	if (DB.appGroups.length >= 40) { notify('You already have 40 project groups - remove one first.', 'warning'); return ''; }
	var group = { id: newId('grp'), name: name, areaId: areaId };
	DB.appGroups.push(group);
	persist();
	renderAll();
	notify('Project group added to ' + areaLabel(areaId), 'success');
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
	DB.tasks.forEach(function (task) { if (task.groupId === groupId) task.groupId = ''; });
	DB.plan.targets.forEach(function (target) {
		if (target.groupId === groupId) target.groupId = '';
		target.milestones.forEach(function (milestone) { if (milestone.groupId === groupId) milestone.groupId = ''; });
	});
	DB.appGroups = DB.appGroups.filter(function (entry) { return entry.id !== groupId; });
	if (DB.ui.groupFilter === groupId) DB.ui.groupFilter = '';
	persist();
	renderAll();
	notify('Project group removed - its projects are still here', 'info');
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
	var removedProject = projectById(projectId);
	DB.tasks.forEach(function (task) {
		if (task.projectId !== projectId) return;
		task.projectId = '';
		task.groupId = removedProject && removedProject.groupId && appGroupInArea(removedProject.groupId, task.area) ? removedProject.groupId : '';
	});
	DB.plan.targets.forEach(function (target) {
		if (target.projectId === projectId) target.projectId = '';
		target.milestones.forEach(function (milestone) { if (milestone.projectId === projectId) milestone.projectId = ''; });
	});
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
		DB.ideas = [];
		DB.notes = [];
		DB.areas = defaultAreas();
		DB.projects = [];
		DB.appGroups = [];
		DB.people = [];
		DB.plan = { targets: [] };
		DB.habits = [];
		DB.habitLog = {};
		DB.aiChat = [];
		_aiChatDraft = null;
		_aiChatError = '';
		_aiChatPendingUserMessageId = '';
		DB.ui.aiDevMode = true;
		DB.ui.aiWaitMinutes = AI_WAIT_DEFAULT_MINUTES;
		DB.ui.aiParallelTools = AI_PARALLEL_TOOLS_DEFAULT;
		DB.ui.collapsedAreas = [];
		DB.guide = null;
		_editingTextEntryKind = '';
		_editingTextEntryId = '';
		_habitFormOpen = false;
		_habitEditingId = '';
		_habitDraft = null;
		_openHabitMonitor = {};
		DB.ui.view = 'focus';
		DB.ui.lastTaskView = 'focus';
		DB.ui.groupFilter = '';
		DB.ui.doneArea = '';
		DB.ui.planTab = 'year';
		DB.ui.planYear = currentPlanYearNumber();
		DB.ui.planMonth = currentPlanMonthKey();
		DB.ui.planInviteDismissed = false;
		DB.ui.habitFirstMode = false;
		DB.ui.habitBannerDismissedDate = '';
		DB.ui.settingsTab = 'general';
		persist(true);
		renderAll();
		notify('All data deleted', 'info');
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
		plan: DB.plan,
		tasks: DB.tasks,
		ideas: DB.ideas,
		notes: DB.notes,
		habits: DB.habits,
		habitLog: DB.habitLog,
		aiChat: DB.aiChat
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
		+ '<p class="tc-modal-text">Paste a TaskCompass export below. This replaces the tasks, projects, people, ideas and notes in this record.</p>'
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
	next.ui.lastTaskView = 'focus';
	next.ui.habitFirstMode = false;
	next.ui.habitBannerDismissedDate = '';
	next.ui.settingsTab = 'general';
	_habitFormOpen = false;
	_habitEditingId = '';
	_habitDraft = null;
	_openHabitMonitor = {};
	_aiChatDraft = null;
	_aiChatError = '';
	_aiChatPendingUserMessageId = '';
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
	_ssotPreferredProjectId = '';
	_projectNextSteps = null;
	_taskAutomation = null;
}

/* ── Tool SSOT bridge (taskcompass-incoming envelope) ─────────────────────
   The shared SSOT asset (_docs/assets/ssot.js, Tasks tab) and
   scripts/taskcompass-send.js both produce the same JSON envelope. Version 2
   adds projectContext { version, build, lastUpdated, purpose, capabilities[] }
   so a project stores the latest SSOT snapshot and AI next-step suggestions
   can use it. Version 1 copies (tasks only) still import. Pasting validates
   the copy, previews the result, updates or creates the matching project by
   SSOT path / tool name, adds new open SSOT tasks under that project and
   skips duplicates through parentTaskId (ssot:<toolSlug>:<ssotTaskId>). */

var SSOT_ENVELOPE_KIND = 'taskcompass-incoming';
var SSOT_ENVELOPE_VERSION = 2;
var SSOT_ENVELOPE_VERSIONS_READ = [1, 2];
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
	if (parsed.kind !== SSOT_ENVELOPE_KIND) return { error: 'This is not a TaskCompass SSOT copy. In the tool\'s SSOT Tasks tab click "Copy SSOT for TaskCompass" and paste the result here.' };
	var versionNumber = Number(parsed.schemaVersion);
	if (SSOT_ENVELOPE_VERSIONS_READ.indexOf(versionNumber) === -1) return { error: 'Unsupported SSOT copy version: ' + String(parsed.schemaVersion) + '. This tool reads versions ' + SSOT_ENVELOPE_VERSIONS_READ.join(' and ') + '.' };
	if (parsed.tasks !== undefined && !Array.isArray(parsed.tasks)) return { error: 'The tasks field in the SSOT copy is not an array.' };
	var hasTasks = Array.isArray(parsed.tasks);
	var rawProjectContext = parsed.projectContext && typeof parsed.projectContext === 'object' && !Array.isArray(parsed.projectContext) ? parsed.projectContext : null;
	if (!hasTasks && !rawProjectContext) return { error: 'No tasks array found in the SSOT copy.' };
	var envelope = {
		kind: SSOT_ENVELOPE_KIND,
		schemaVersion: versionNumber,
		source: cleanText(parsed.source, 40) || 'ssot',
		toolName: cleanText(parsed.toolName, 80) || 'Unknown tool',
		toolPath: cleanText(parsed.toolPath, PROJECT_SSOT_PATH_MAX_LENGTH),
		generatedAt: cleanText(parsed.generatedAt, 40),
		projectContext: rawProjectContext ? normalizeSsotProjectContext(rawProjectContext) : null,
		tasks: []
	};
	var invalidEntries = 0;
	if (hasTasks) {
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
	}
	return { envelope: envelope, invalidEntries: invalidEntries };
}
function buildSsotImportPlan(envelope) {
	var existingParentIds = {};
	DB.tasks.forEach(function (task) { if (task.parentTaskId) existingParentIds[task.parentTaskId] = true; });
	var seenParentIds = {};
	var targetProject = findProjectForSsotEnvelope(envelope, _ssotPreferredProjectId);
	var plan = {
		toolName: envelope.toolName,
		toolPath: envelope.toolPath,
		targetProject: targetProject ? { id: targetProject.id, name: targetProject.name, areaId: projectAreaIdOf(targetProject) } : null,
		createProjectName: targetProject ? '' : (cleanText(envelope.toolName, 80) || 'Unknown tool'),
		add: [],
		duplicates: []
	};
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
function buildTaskFromSsotEntry(entry, parentTaskId, toolSlug, toolName, targetProject) {
	var targetAreaId = targetProject ? projectAreaIdOf(targetProject) : (isAreaId('apps') ? 'apps' : firstAreaId());
	var targetProjectId = targetProject ? targetProject.id : ensureProject(DB, toolName, targetAreaId);
	return createTaskFromInput({
		title: entry.title,
		notes: buildSsotTaskNotes(entry, toolName),
		area: targetAreaId,
		projectId: targetProjectId,
		status: 'open',
		priority: ssotPriorityToTaskPriority(entry.priority),
		parentTaskId: parentTaskId,
		links: [{ objectType: 'html-tool', objectId: toolSlug, role: 'ssot' }]
	});
}
function setSsotAddButton(label, enabled) {
	var addButton = el('tc-ssot-add');
	if (!addButton) return;
	addButton.disabled = !enabled;
	addButton.textContent = label || 'Add tasks & sync SSOT';
}
function openSsotPasteModal(preferredProjectId) {
	if (isReadOnly) return;
	_ssotPending = null;
	_ssotPreferredProjectId = typeof preferredProjectId === 'string' ? cleanText(preferredProjectId, 60) : '';
	var preferredProject = _ssotPreferredProjectId ? projectById(_ssotPreferredProjectId) : null;
	if (_ssotPreferredProjectId && !preferredProject) _ssotPreferredProjectId = '';
	var modalTitle = preferredProject ? 'Sync project SSOT - ' + preferredProject.name : 'Sync a project SSOT';
	var intro = preferredProject
		? 'In this project\'s tool SSOT document open the Tasks tab and click <strong>Copy SSOT for TaskCompass</strong> (or run the VS Code task that runs scripts/taskcompass-send.js). Paste the copied text below and click Preview to update the stored version, build, purpose and capabilities. New open SSOT tasks are added to this project and duplicates are skipped.'
		: 'In a tool\'s SSOT document open the Tasks tab and click <strong>Copy SSOT for TaskCompass</strong> (or run the VS Code task that runs scripts/taskcompass-send.js). Paste the copied text below and click Preview. TaskCompass matches the project by SSOT path or tool name, stores the latest SSOT version, build and capabilities, and adds new open SSOT tasks to that project.';
	openModal('<h2 class="tc-modal-title">' + esc(modalTitle) + '</h2>'
		+ '<p class="tc-modal-text">' + intro + '</p>'
		+ '<textarea class="tc-modal-textarea" id="tc-ssot-text" rows="8" placeholder=\'{"kind":"taskcompass-incoming","schemaVersion":2,...}\'></textarea>'
		+ '<div class="tc-modal-error" id="tc-ssot-error" hidden></div>'
		+ '<div class="tc-ssot-preview" id="tc-ssot-preview" hidden></div>'
		+ '<div class="tc-modal-actions">'
		+ '<button type="button" class="tc-btn" data-action="modal-close">Cancel</button>'
		+ '<button type="button" class="tc-btn" data-action="ssot-read-clipboard">Paste from clipboard</button>'
		+ '<button type="button" class="tc-btn" data-action="ssot-preview">Preview</button>'
		+ '<button type="button" class="tc-btn tc-btn-primary" data-action="ssot-add" id="tc-ssot-add" disabled>Add tasks &amp; sync SSOT</button>'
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
	setSsotAddButton('Add tasks & sync SSOT', false);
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
function ssotContextPreviewHtml(envelope, plan) {
	var context = envelope.projectContext;
	if (!context) return '';
	var metaBits = [];
	if (context.version) metaBits.push('v' + context.version);
	if (context.build) metaBits.push('build ' + context.build);
	if (context.lastUpdated) metaBits.push('updated ' + context.lastUpdated);
	if (context.capabilities.length) metaBits.push(context.capabilities.length + ' capabilit' + (context.capabilities.length === 1 ? 'y' : 'ies'));
	var html = '<div class="tc-project-ai-context">'
		+ '<div class="tc-project-ai-project"><span class="tc-tree-kind tc-tree-kind-ssot">SSOT</span><strong>' + esc(envelope.toolName) + '</strong>'
		+ (envelope.toolPath ? ' <span class="tc-muted">' + esc(envelope.toolPath) + '</span>' : '') + '</div>';
	if (metaBits.length) html += '<p class="tc-project-ai-ssot">' + esc(metaBits.join(' · ')) + '</p>';
	if (context.purpose) html += '<p class="tc-project-ai-purpose">' + esc(context.purpose) + '</p>';
	if (context.capabilities.length) {
		var capabilityItems = context.capabilities.slice(-12).map(function (capability) {
			return '<li><strong>' + esc(capability.id) + '</strong> ' + esc(capability.title) + '</li>';
		}).join('');
		html += '<details class="tc-project-ai-caps"><summary>' + context.capabilities.length + ' capabilities captured'
			+ (context.capabilities.length > 12 ? ' (latest 12 shown)' : '') + '</summary><ul>' + capabilityItems + '</ul></details>';
	}
	html += '</div>';
	return html;
}
function previewSsotPaste() {
	showSsotError('');
	var textarea = el('tc-ssot-text');
	var preview = el('tc-ssot-preview');
	_ssotPending = null;
	if (!textarea) return;
	var parsed = parseSsotEnvelope(textarea.value);
	if (parsed.error) {
		if (preview) { preview.hidden = true; preview.innerHTML = ''; }
		setSsotAddButton('Add tasks & sync SSOT', false);
		showSsotError(parsed.error);
		return;
	}
	var envelope = parsed.envelope;
	var plan = buildSsotImportPlan(envelope);
	_ssotPending = { envelope: envelope, plan: plan, invalidEntries: parsed.invalidEntries };
	var hasContext = !!envelope.projectContext;
	var targetProject = plan.targetProject ? projectById(plan.targetProject.id) : null;
	var targetName = targetProject ? targetProject.name : plan.createProjectName;
	var summary = '';
	if (hasContext) {
		var context = envelope.projectContext;
		var contextBits = [];
		if (context.version) contextBits.push('v' + context.version);
		if (context.build) contextBits.push('build ' + context.build);
		if (context.lastUpdated) contextBits.push('updated ' + context.lastUpdated);
		if (context.capabilities.length) contextBits.push(context.capabilities.length + ' capabilities');
		summary = targetProject
			? 'Updates project "' + targetProject.name + '" SSOT' + (contextBits.length ? ' (' + contextBits.join(', ') + ')' : '') + '.'
			: 'Creates project "' + plan.createProjectName + '" with its SSOT' + (contextBits.length ? ' (' + contextBits.join(', ') + ')' : '') + '.';
		if (plan.add.length) summary += ' Adds ' + plan.add.length + ' task' + (plan.add.length === 1 ? '' : 's') + '.';
		if (plan.duplicates.length) summary += ' Skips ' + plan.duplicates.length + ' duplicate' + (plan.duplicates.length === 1 ? '' : 's') + '.';
	} else {
		summary = 'Adds ' + plan.add.length + ' task' + (plan.add.length === 1 ? '' : 's') + ' to project "' + targetName + '"'
			+ ', skips ' + plan.duplicates.length + ' duplicate' + (plan.duplicates.length === 1 ? '' : 's') + '.';
	}
	if (parsed.invalidEntries) summary += ' ' + parsed.invalidEntries + ' invalid entr' + (parsed.invalidEntries === 1 ? 'y was' : 'ies were') + ' ignored.';
	var html = '<p class="tc-ssot-summary">' + esc(summary) + '</p>' + ssotContextPreviewHtml(envelope, plan);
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
	var canApply = hasContext || plan.add.length > 0;
	var buttonLabel = hasContext
		? (plan.add.length ? 'Sync SSOT + add ' + plan.add.length + ' task' + (plan.add.length === 1 ? '' : 's') : 'Sync project SSOT')
		: (plan.add.length ? 'Add ' + plan.add.length + ' task' + (plan.add.length === 1 ? '' : 's') : 'Add tasks');
	setSsotAddButton(buttonLabel, canApply);
}
function confirmSsotPaste() {
	if (isReadOnly) return;
	if (!_ssotPending) { showSsotError('Click Preview first so the copy is checked.'); return; }
	var envelope = _ssotPending.envelope;
	var plan = _ssotPending.plan;
	var hasContext = !!envelope.projectContext;
	if (!plan.add.length && !hasContext) { showSsotError('Nothing to add - every task in this copy is already in TaskCompass.'); return; }
	var toolSlug = ssotToolSlug(envelope.toolPath, envelope.toolName);
	var targetProject = plan.targetProject ? projectById(plan.targetProject.id) : null;
	if (!targetProject) {
		var targetAreaId = isAreaId('apps') ? 'apps' : firstAreaId();
		var createdProjectId = ensureProject(DB, plan.createProjectName || envelope.toolName, targetAreaId);
		targetProject = createdProjectId ? projectById(createdProjectId) : null;
	}
	var createdTasks = [];
	plan.add.forEach(function (item) {
		var task = buildTaskFromSsotEntry(item.entry, item.parentTaskId, toolSlug, envelope.toolName, targetProject);
		if (task) createdTasks.push(task);
	});
	if (plan.add.length && !createdTasks.length) { showSsotError('None of the pasted tasks could be created.'); return; }
	var syncedContext = false;
	if (hasContext && targetProject) {
		applyProjectSsotFromEnvelope(targetProject, envelope);
		syncedContext = true;
	}
	if (createdTasks.length) DB.tasks = createdTasks.concat(DB.tasks);
	_ssotPending = null;
	closeModal();
	closeDrawer(true);
	closeAddPanel(true);
	if (createdTasks.length && targetProject) {
		var viewAreaId = projectAreaIdOf(targetProject);
		if (isAreaId(viewAreaId)) {
			DB.ui.view = viewAreaId;
			DB.ui.lastTaskView = viewAreaId;
			DB.ui.projectFilter = targetProject.id;
			DB.ui.groupFilter = '';
			_captureArea = viewAreaId;
		}
	}
	persist();
	renderAll();
	if (createdTasks.length) { try { window.scrollTo(0, 0); } catch (error) { /* ignore */ } }
	var notifyParts = [];
	if (syncedContext) {
		var versionLabel = envelope.projectContext.version ? ' v' + envelope.projectContext.version : '';
		notifyParts.push('Synced ' + envelope.toolName + ' SSOT' + versionLabel + ' to ' + (targetProject ? targetProject.name : 'project'));
	}
	if (createdTasks.length) notifyParts.push('added ' + createdTasks.length + ' task' + (createdTasks.length === 1 ? '' : 's'));
	if (plan.duplicates.length) notifyParts.push('skipped ' + plan.duplicates.length + ' duplicate' + (plan.duplicates.length === 1 ? '' : 's'));
	notify(notifyParts.length ? notifyParts.join(' - ') : 'Project SSOT updated', 'success');
}

/* ── Copy settings / Paste settings ──────────────────────────────────────
   Moves the setup (name, categories, app groups, apps with their groups,
   people and view preferences; never tasks) from one TaskCompass record to
   another - for example the record for a new month. Pasting merges: matching
   categories and apps are updated by id or name, missing ones are added, and
   items only in this record stay untouched. Tasks are never changed. */

/* ── AI next steps for a project (uses the stored SSOT snapshot) ─────────── */

function projectNextStepEstimate(rawMinutes) {
	var minutes = Math.round(Number(rawMinutes) || 0);
	if (!minutes || minutes <= 0) return 0;
	var best = 0;
	var bestDistance = Infinity;
	for (var i = 0; i < ESTIMATE_OPTIONS.length; i++) {
		var option = ESTIMATE_OPTIONS[i];
		if (!option) continue;
		var distance = Math.abs(option - minutes);
		if (distance < bestDistance) { best = option; bestDistance = distance; }
	}
	return best;
}
function buildProjectNextStepsPrompt() {
	return [
		'TASKCOMPASS_PROJECT_NEXT_STEPS',
		'You are a practical product and delivery coach. Suggest the next tasks for one project using its latest tool SSOT snapshot, its open tasks and recent progress.',
		'Return ONLY strict JSON with this exact shape:',
		'{"summary":"one sentence about where the project stands and what matters next","steps":[{"title":"short task title","reason":"why this is the next step","details":"what to do, with enough context to start","priority":"high|normal|low","estimateMinutes":30}],"tip":"one short suggestion"}',
		'Rules:',
		'- Give 3 to 5 concrete tasks ordered by impact and logical sequence.',
		'- Use the SSOT capabilities, version, build and open gaps; connect each task to a capability, risk or unfinished area.',
		'- Never repeat a task that already exists (check existingTitles and openTasks).',
		'- Prefer small finishable tasks that move the project forward; do not suggest vague chores.',
		'- Titles under 120 characters; reasons under 160 characters; details under 700 characters.',
		'- estimateMinutes must be one of ' + ESTIMATE_OPTIONS.join(', ') + '.',
		'- Never invent features or facts the SSOT and tasks do not support. If no SSOT snapshot is synced, say so in the summary and base the steps on the project name and existing tasks.'
	].join('\n');
}
function buildProjectNextStepsContext(project) {
	var ssot = normalizeProjectSsot(project.ssot);
	var areaId = projectAreaIdOf(project);
	var projectTasks = DB.tasks.filter(function (task) { return task.projectId === project.id; });
	var openTasks = projectTasks.filter(function (task) { return task.status !== 'done'; }).map(function (task) {
		var next = nextOpenStep(task);
		var progress = stepProgress(task);
		return {
			title: task.title,
			status: task.status,
			priority: task.priority,
			estimateMinutes: task.estimateMinutes || 0,
			notes: String(task.notes || '').slice(0, 360),
			nextStep: next ? next.text : '',
			stepsDone: progress.done,
			stepsTotal: progress.total,
			lowEnergy: !!task.lowEnergy
		};
	}).slice(0, 25);
	var recentlyDone = projectTasks.filter(function (task) { return task.status === 'done'; })
		.sort(function (left, right) { return String(right.completedAt || '').localeCompare(String(left.completedAt || '')); })
		.slice(0, 10)
		.map(function (task) { return { title: task.title, completedAt: task.completedAt || '' }; });
	return {
		today: todayIso(),
		project: {
			name: project.name,
			area: areaId,
			areaLabel: areaLabel(areaId),
			group: project.groupId && appGroupById(project.groupId) ? appGroupById(project.groupId).name : '',
			openTaskCount: openTasks.length,
			doneTaskCount: projectTasks.length - openTasks.length
		},
		ssot: {
			path: ssot.path,
			version: ssot.version,
			build: ssot.build,
			lastUpdated: ssot.lastUpdated,
			syncedAt: ssot.syncedAt,
			purpose: ssot.purpose,
			capabilities: ssot.capabilities
		},
		openTasks: openTasks,
		recentlyDone: recentlyDone,
		existingTitles: projectTasks.map(function (task) { return task.title; }).slice(0, 200)
	};
}
function buildProjectNextStepsDraft(parsed, project) {
	if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.steps)) return null;
	var existingTitles = {};
	DB.tasks.forEach(function (task) { existingTitles[normText(task.title)] = true; });
	var steps = [];
	parsed.steps.forEach(function (entry) {
		if (steps.length >= PROJECT_NEXT_STEPS_LIMIT) return;
		if (!entry || typeof entry !== 'object') return;
		var title = cleanText(entry.title, 180);
		if (!title) return;
		var titleKey = normText(title);
		if (existingTitles[titleKey]) return;
		var reason = cleanText(entry.reason, 180);
		var details = cleanText(entry.details, 1200);
		if (!details && reason) details = reason;
		if (!details) return;
		var priority = normText(entry.priority);
		if (priority !== 'high' && priority !== 'low') priority = 'normal';
		existingTitles[titleKey] = true;
		steps.push({
			id: 'pns-' + steps.length,
			title: title,
			reason: reason,
			details: details,
			priority: priority,
			estimateMinutes: projectNextStepEstimate(entry.estimateMinutes),
			selected: true
		});
	});
	if (!steps.length) return null;
	return {
		summary: cleanText(parsed.summary, 500),
		tip: cleanText(parsed.tip, 300),
		steps: steps
	};
}
function projectNextStepsContextHtml(project) {
	var ssot = normalizeProjectSsot(project.ssot);
	var areaId = projectAreaIdOf(project);
	var openCount = DB.tasks.filter(function (task) { return task.projectId === project.id && task.status !== 'done'; }).length;
	var group = project.groupId && appGroupById(project.groupId) ? appGroupById(project.groupId) : null;
	var scopeBits = [areaLabel(areaId)];
	if (group) scopeBits.push(group.name);
	scopeBits.push(openCount + ' open task' + (openCount === 1 ? '' : 's'));
	var html = '<div class="tc-project-ai-context">'
		+ '<div class="tc-project-ai-project"><span class="tc-tree-kind tc-tree-kind-ssot">Project</span><strong>' + esc(project.name) + '</strong></div>'
		+ '<p class="tc-project-ai-ssot">' + esc(scopeBits.join(' · ')) + '</p>';
	if (projectSsotHasSnapshot(project)) {
		var ssotBits = [];
		if (ssot.version) ssotBits.push('v' + ssot.version);
		if (ssot.build) ssotBits.push('build ' + ssot.build);
		if (ssot.lastUpdated) ssotBits.push('updated ' + ssot.lastUpdated);
		if (ssot.capabilities.length) ssotBits.push(ssot.capabilities.length + ' capabilities');
		html += '<p class="tc-project-ai-ssot"><strong>SSOT:</strong> ' + esc(ssotBits.join(' · ') || 'snapshot stored') + '</p>';
		if (ssot.purpose) html += '<p class="tc-project-ai-purpose">' + esc(ssot.purpose) + '</p>';
		if (ssot.capabilities.length) {
			var capabilityItems = ssot.capabilities.slice(-10).map(function (capability) {
				return '<li><strong>' + esc(capability.id) + '</strong> ' + esc(capability.title) + '</li>';
			}).join('');
			html += '<details class="tc-project-ai-caps"><summary>' + ssot.capabilities.length + ' capabilities captured'
				+ (ssot.capabilities.length > 10 ? ' (latest 10 shown)' : '') + '</summary><ul>' + capabilityItems + '</ul></details>';
		}
	} else {
		html += '<p class="tc-project-ai-purpose">No SSOT snapshot is synced yet. Sync SSOT on this project first so AI can use its version and capabilities, or let AI work from the open tasks alone.</p>';
	}
	html += '</div>';
	return html;
}
function projectNextStepsModalHtml() {
	if (!_projectNextSteps) return '';
	var project = projectById(_projectNextSteps.projectId);
	if (!project) return '<h2 class="tc-modal-title">Project not found</h2><div class="tc-modal-actions"><button type="button" class="tc-btn" data-action="modal-close">Close</button></div>';
	var html = '<h2 class="tc-modal-title">Next steps for ' + esc(project.name) + '</h2>';
	html += projectNextStepsContextHtml(project);
	if (_projectNextSteps.status === 'loading') {
		html += '<p class="tc-modal-text">Reading the SSOT snapshot, open tasks and recent progress…</p>';
		html += '<div class="tc-modal-actions"><button type="button" class="tc-btn" data-action="modal-close">Cancel</button></div>';
		return html;
	}
	if (_projectNextSteps.status === 'error') {
		html += '<div class="tc-modal-error">' + esc(_projectNextSteps.error || 'The AI could not suggest next steps.') + '</div>';
		html += '<div class="tc-modal-actions">'
			+ '<button type="button" class="tc-btn" data-action="modal-close">Close</button>'
			+ '<button type="button" class="tc-btn tc-btn-primary" data-action="project-next-steps-retry" data-project-id="' + esc(project.id) + '">Try again</button>'
			+ '</div>';
		return html;
	}
	if (_projectNextSteps.summary) html += '<p class="tc-project-ai-summary">' + esc(_projectNextSteps.summary) + '</p>';
	html += '<div class="tc-project-ai-steps">';
	_projectNextSteps.steps.forEach(function (step, index) {
		var meta = [];
		if (step.priority && step.priority !== 'normal') meta.push(step.priority + ' priority');
		if (step.estimateMinutes) meta.push(formatMinutes(step.estimateMinutes));
		html += '<label class="tc-project-ai-step">'
			+ '<input type="checkbox" data-project-next-step-index="' + index + '"' + (step.selected ? ' checked' : '') + '>'
			+ '<span class="tc-project-ai-step-body">'
			+ '<span class="tc-project-ai-step-title">' + esc(step.title) + '</span>'
			+ (step.reason ? '<span class="tc-project-ai-step-reason">' + esc(step.reason) + '</span>' : '')
			+ '<span class="tc-project-ai-step-details">' + esc(step.details) + '</span>'
			+ (meta.length ? '<span class="tc-project-ai-step-meta">' + esc(meta.join(' · ')) + '</span>' : '')
			+ '</span>'
			+ '</label>';
	});
	html += '</div>';
	if (_projectNextSteps.tip) html += '<p class="tc-hint">' + esc(_projectNextSteps.tip) + '</p>';
	html += '<div class="tc-modal-actions">'
		+ '<button type="button" class="tc-btn" data-action="modal-close">Close</button>'
		+ '<button type="button" class="tc-btn" data-action="project-next-steps-retry" data-project-id="' + esc(project.id) + '">Ask again</button>'
		+ '<button type="button" class="tc-btn tc-btn-primary" data-action="project-next-steps-add">Add selected as tasks</button>'
		+ '</div>';
	return html;
}
function updateProjectNextStepsAddButton() {
	var boxes = document.querySelectorAll('[data-project-next-step-index]');
	var selectedCount = 0;
	for (var i = 0; i < boxes.length; i++) if (boxes[i].checked) selectedCount++;
	var button = document.querySelector('[data-action="project-next-steps-add"]');
	if (!button) return;
	button.disabled = selectedCount === 0;
	button.textContent = selectedCount
		? 'Add ' + selectedCount + ' task' + (selectedCount === 1 ? '' : 's')
		: 'Add selected tasks';
}
function renderProjectNextStepsModal() {
	if (!_projectNextSteps) return;
	openModal(projectNextStepsModalHtml());
	updateProjectNextStepsAddButton();
}
function runProjectNextStepsAi(projectId) {
	if (isReadOnly || _aiBusy) return;
	if (!aiReady()) { notifyAiOff(); return; }
	var project = projectById(projectId);
	if (!project) return;
	_projectNextSteps = { projectId: project.id, status: 'loading', summary: '', tip: '', steps: [], error: '' };
	openModal(projectNextStepsModalHtml());
	requestAiJson(buildProjectNextStepsPrompt(), JSON.stringify(buildProjectNextStepsContext(project)), function (result) {
		if (!_projectNextSteps || _projectNextSteps.projectId !== project.id) return;
		if (result.kind !== 'ok') {
			_projectNextSteps = { projectId: project.id, status: 'error', summary: '', tip: '', steps: [], error: result.message || 'The AI could not suggest next steps.' };
			renderProjectNextStepsModal();
			return;
		}
		if (result.warning) notify(String(result.warning), 'warning');
		var draft = buildProjectNextStepsDraft(result.parsed, project);
		if (!draft) {
			_projectNextSteps = { projectId: project.id, status: 'error', summary: '', tip: '', steps: [], error: 'No new next steps came back. Try again or add tasks by hand.' };
			renderProjectNextStepsModal();
			return;
		}
		_projectNextSteps = { projectId: project.id, status: 'ready', summary: draft.summary, tip: draft.tip, steps: draft.steps, error: '' };
		renderProjectNextStepsModal();
	});
}
function openProjectNextStepsModal(projectId) {
	runProjectNextStepsAi(projectId);
}
function buildProjectNextStepNotes(step, project, ssot) {
	var lines = [];
	if (step.reason) lines.push('Why now: ' + step.reason);
	if (step.details) { if (lines.length) lines.push(''); lines.push(step.details); }
	var ssotBits = [];
	if (ssot && ssot.version) ssotBits.push('v' + ssot.version);
	if (ssot && ssot.build) ssotBits.push('build ' + ssot.build);
	lines.push('', 'Suggested from the ' + project.name + ' project SSOT' + (ssotBits.length ? ' (' + ssotBits.join(', ') + ')' : '') + '.');
	return cleanText(lines.join('\n'), 4000);
}
function addSelectedProjectNextSteps() {
	if (isReadOnly || !_projectNextSteps || _projectNextSteps.status !== 'ready') return;
	var project = projectById(_projectNextSteps.projectId);
	if (!project) return;
	var boxes = document.querySelectorAll('[data-project-next-step-index]');
	var selectedSteps = [];
	for (var i = 0; i < boxes.length; i++) {
		if (!boxes[i].checked) continue;
		var index = Number(boxes[i].getAttribute('data-project-next-step-index'));
		if (_projectNextSteps.steps[index]) selectedSteps.push(_projectNextSteps.steps[index]);
	}
	if (!selectedSteps.length) { notify('Select at least one next step to add.', 'info'); return; }
	var ssot = normalizeProjectSsot(project.ssot);
	var toolSlug = ssot.path ? ssotToolSlug(ssot.path, project.name) : '';
	var createdTasks = [];
	selectedSteps.forEach(function (step) {
		if (DB.tasks.some(function (task) { return normText(task.title) === normText(step.title); })) return;
		var links = toolSlug ? [{ objectType: 'html-tool', objectId: toolSlug, role: 'ssot' }] : [];
		var task = createTaskFromInput({
			title: step.title,
			notes: buildProjectNextStepNotes(step, project, ssot),
			area: projectAreaIdOf(project),
			projectId: project.id,
			status: 'open',
			priority: step.priority,
			estimateMinutes: step.estimateMinutes,
			source: 'ai',
			links: links
		});
		if (task) createdTasks.push(task);
	});
	if (!createdTasks.length) { notify('Nothing to add - those tasks already exist.', 'info'); return; }
	DB.tasks = createdTasks.concat(DB.tasks);
	_projectNextSteps = null;
	closeModal();
	closeDrawer(true);
	closeAddPanel(true);
	var targetAreaId = projectAreaIdOf(project);
	if (isAreaId(targetAreaId)) {
		DB.ui.view = targetAreaId;
		DB.ui.lastTaskView = targetAreaId;
		DB.ui.projectFilter = project.id;
		DB.ui.groupFilter = '';
		_captureArea = targetAreaId;
	}
	persist();
	renderAll();
	try { window.scrollTo(0, 0); } catch (error) { /* ignore */ }
	notify('Added ' + createdTasks.length + ' next step' + (createdTasks.length === 1 ? '' : 's') + ' to ' + project.name, 'success');
}

var SETTINGS_ENVELOPE_KIND = 'taskcompass-settings';
var SETTINGS_ENVELOPE_VERSION = 4;
/* Version 1 copies (build 2026-12-30-2 and older) had no areaName on groups and
   apps; they still import and land in the Apps category (or the first one).
   Version 2 copies had no plan; version 3 added plan targets and milestones;
   version 4 adds project groups on targets and milestone category/group/app
   overrides so pasted plans keep the exact AI task placement. */
var SETTINGS_ENVELOPE_VERSIONS_READ = [1, 2, 3, 4];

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
		plan: {
			targets: DB.plan.targets.map(function (target) {
				var linkedProject = target.projectId ? projectById(target.projectId) : null;
				var linkedGroup = target.groupId ? appGroupById(target.groupId) : null;
				return {
					title: target.title,
					why: target.why,
					areaName: target.areaId && isAreaId(target.areaId) ? areaLabel(target.areaId) : '',
					groupName: linkedGroup ? linkedGroup.name : '',
					projectName: linkedProject ? linkedProject.name : '',
					targetYear: target.targetYear,
					status: target.status,
					milestones: target.milestones.map(function (milestone) {
						var overrideNames = milestone.areaId ? planScopeNames(planMilestoneScope(target, milestone)) : { areaName: '', groupName: '', projectName: '' };
						return { title: milestone.title, targetMonth: milestone.targetMonth, done: !!milestone.done, areaName: overrideNames.areaName, groupName: overrideNames.groupName, projectName: overrideNames.projectName };
					})
				};
			})
		},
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
	if (SETTINGS_ENVELOPE_VERSIONS_READ.indexOf(Number(parsed.schemaVersion)) === -1) return { error: 'Unsupported settings copy version: ' + String(parsed.schemaVersion) + '. This tool reads versions 1, 2, 3 and 4.' };
	var envelope = {
		kind: SETTINGS_ENVELOPE_KIND,
		schemaVersion: SETTINGS_ENVELOPE_VERSION,
		profile: { displayName: parsed.profile && typeof parsed.profile === 'object' ? cleanText(parsed.profile.displayName, 80) : '' },
		areas: [],
		appGroups: [],
		projects: [],
		people: [],
		plan: { targets: [] },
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
	var rawPlan = (parsed.plan && typeof parsed.plan === 'object' && Array.isArray(parsed.plan.targets)) ? parsed.plan.targets : [];
	rawPlan.forEach(function (entry) {
		if (!entry || typeof entry !== 'object' || envelope.plan.targets.length >= PLAN_TARGETS_TOTAL_LIMIT) return;
		var targetTitle = cleanText(entry.title, PLAN_TARGET_TITLE_MAX).replace(/\s+/g, ' ');
		if (!targetTitle) return;
		var targetYearValue = Number(entry.targetYear);
		if (!isFinite(targetYearValue) || targetYearValue < 2000 || targetYearValue > 2100) return;
		targetYearValue = Math.round(targetYearValue);
		var milestones = [];
		(Array.isArray(entry.milestones) ? entry.milestones : []).forEach(function (milestoneEntry) {
			if (!milestoneEntry || typeof milestoneEntry !== 'object' || milestones.length >= PLAN_MILESTONES_PER_TARGET_LIMIT) return;
			var milestoneTitle = cleanText(milestoneEntry.title, PLAN_MILESTONE_TITLE_MAX).replace(/\s+/g, ' ');
			if (!milestoneTitle) return;
			milestones.push({
				title: milestoneTitle,
				targetMonth: planClampMonthToYear(milestoneEntry.targetMonth, targetYearValue),
				done: !!milestoneEntry.done,
				areaName: cleanText(milestoneEntry.areaName, 40).replace(/\s+/g, ' '),
				groupName: cleanText(milestoneEntry.groupName, 60).replace(/\s+/g, ' '),
				projectName: cleanText(milestoneEntry.projectName, 80).replace(/\s+/g, ' ')
			});
		});
		envelope.plan.targets.push({
			title: targetTitle,
			why: cleanText(entry.why, PLAN_TARGET_WHY_MAX),
			areaName: cleanText(entry.areaName, 40).replace(/\s+/g, ' '),
			groupName: cleanText(entry.groupName, 60).replace(/\s+/g, ' '),
			projectName: cleanText(entry.projectName, 80).replace(/\s+/g, ' '),
			targetYear: targetYearValue,
			status: (entry.status === 'done' || entry.status === 'dropped') ? entry.status : 'active',
			milestones: milestones
		});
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
		addPlanTargets: [], addPlanMilestones: [],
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

	var existingPlanTargetsByKey = {};
	var plannedPlanTargetsPerYear = {};
	DB.plan.targets.forEach(function (target) {
		existingPlanTargetsByKey[target.targetYear + '|' + target.title.toLowerCase()] = target;
		plannedPlanTargetsPerYear[target.targetYear] = (plannedPlanTargetsPerYear[target.targetYear] || 0) + 1;
	});
	var plannedPlanTargetKeys = {};
	envelope.plan.targets.forEach(function (sourceTarget) {
		var targetKey = sourceTarget.targetYear + '|' + sourceTarget.title.toLowerCase();
		var existingTarget = existingPlanTargetsByKey[targetKey] || null;
		if (existingTarget) {
			sourceTarget.milestones.forEach(function (sourceMilestone) {
				var duplicateMilestone = existingTarget.milestones.some(function (milestone) {
					return milestone.title.toLowerCase() === sourceMilestone.title.toLowerCase() && milestone.targetMonth === sourceMilestone.targetMonth;
				});
				if (duplicateMilestone) return;
				var alreadyPlanned = plan.addPlanMilestones.some(function (entry) {
					return entry.targetId === existingTarget.id && entry.milestone.title.toLowerCase() === sourceMilestone.title.toLowerCase() && entry.milestone.targetMonth === sourceMilestone.targetMonth;
				});
				if (alreadyPlanned) return;
				plan.addPlanMilestones.push({ targetId: existingTarget.id, targetTitle: existingTarget.title, milestone: sourceMilestone });
			});
			return;
		}
		if (plannedPlanTargetKeys[targetKey]) return;
		if ((plannedPlanTargetsPerYear[sourceTarget.targetYear] || 0) >= PLAN_TARGETS_PER_YEAR_LIMIT || DB.plan.targets.length + plan.addPlanTargets.length >= PLAN_TARGETS_TOTAL_LIMIT) {
			plan.skippedOverLimit++;
			return;
		}
		plannedPlanTargetKeys[targetKey] = true;
		plannedPlanTargetsPerYear[sourceTarget.targetYear] = (plannedPlanTargetsPerYear[sourceTarget.targetYear] || 0) + 1;
		plan.addPlanTargets.push(sourceTarget);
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
	return !!(plan.addAreas.length || plan.updateAreas.length || plan.addGroups.length || plan.addProjects.length || plan.updateProjects.length || plan.addPeople.length || plan.addPlanTargets.length || plan.addPlanMilestones.length || plan.nameChange || plan.uiChange || plan.skippedOverLimit);
}
function settingsPlanSummary(plan) {
	if (!settingsPlanHasChanges(plan)) return 'Everything from this settings copy is already in this record.';
	var summary = 'Adds ' + plan.addAreas.length + ' categor' + (plan.addAreas.length === 1 ? 'y' : 'ies') + ', '
		+ plan.addGroups.length + ' project group' + (plan.addGroups.length === 1 ? '' : 's') + ', '
		+ plan.addProjects.length + ' project' + (plan.addProjects.length === 1 ? '' : 's') + ' and '
		+ plan.addPeople.length + ' ' + (plan.addPeople.length === 1 ? 'person' : 'people') + '.';
	if (plan.updateAreas.length || plan.updateProjects.length) {
		summary += ' Updates ' + plan.updateAreas.length + ' categor' + (plan.updateAreas.length === 1 ? 'y' : 'ies') + ' and '
			+ plan.updateProjects.length + ' project' + (plan.updateProjects.length === 1 ? '' : 's') + '.';
	}
	if (plan.nameChange) summary += ' Your name becomes ' + plan.nameChange + '.';
	if (plan.uiChange) summary += ' View preferences are updated.';
	if (plan.addPlanTargets.length || plan.addPlanMilestones.length) {
		summary += ' Adds ' + plan.addPlanTargets.length + ' plan target' + (plan.addPlanTargets.length === 1 ? '' : 's') + ' and '
			+ plan.addPlanMilestones.length + ' milestone' + (plan.addPlanMilestones.length === 1 ? '' : 's') + '.';
	}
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
	addLine('Project groups to add:', plan.addGroups.map(function (group) {
		return (group.areaName ? group.areaName + ' > ' : '') + group.name;
	}));
	addLine('Projects to add:', plan.addProjects.map(function (project) {
		return (project.areaName ? project.areaName + ' > ' : '') + (project.groupName ? project.groupName + ' > ' : '') + project.name;
	}));
	addLine('Projects moved to a project group:', plan.updateProjects.map(function (change) {
		return (change.areaName ? change.areaName + ' > ' : '') + change.name + ' -> ' + change.groupName;
	}));
	addLine('People to add:', plan.addPeople);
	addLine('Plan targets to add:', plan.addPlanTargets.map(function (target) { return target.title + ' (' + target.targetYear + ')'; }));
	addLine('Plan milestones to add:', plan.addPlanMilestones.map(function (entry) { return entry.targetTitle + ': ' + entry.milestone.title; }));
	if (plan.nameChange) lines.push('<li><strong>Your name:</strong> ' + esc(plan.nameChange) + '</li>');
	if (plan.uiChange) lines.push('<li><strong>View preferences:</strong> time budget, energy, sort and the completed toggle are updated</li>');
	return lines.length ? '<ul class="tc-ssot-list">' + lines.join('') + '</ul>' : '';
}
function openPasteSettingsModal() {
	if (isReadOnly) return;
	_settingsPending = null;
	openModal('<h2 class="tc-modal-title">Paste settings</h2>'
		+ '<p class="tc-modal-text">Copy settings from another TaskCompass (Settings - Copy settings) and paste the text below. This adds the categories, project groups, projects and people of that copy to this record and updates matching ones by name; tasks are not touched and items only in this record stay.</p>'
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
		DB.projects.push({ id: newId('prj'), name: entry.name, groupId: targetGroupId, areaId: targetAreaId, ssot: emptyProjectSsot() });
	});
	/* 4) Plan targets and milestones: targets match by year + title, missing milestones are added to existing targets.
	   Plan links only reuse categories and apps that exist - pasting never creates apps. */
	plan.addPlanTargets.forEach(function (entry) {
		var targetYearValue = Number(entry.targetYear);
		if (!isFinite(targetYearValue) || targetYearValue < 2000 || targetYearValue > 2100) return;
		targetYearValue = Math.round(targetYearValue);
		if (planTargetsPerYearCount(targetYearValue) >= PLAN_TARGETS_PER_YEAR_LIMIT || DB.plan.targets.length >= PLAN_TARGETS_TOTAL_LIMIT) return;
		var loweredTitle = entry.title.toLowerCase();
		var existsInYear = DB.plan.targets.some(function (target) { return target.targetYear === targetYearValue && target.title.toLowerCase() === loweredTitle; });
		if (existsInYear) return;
		var targetScope = planResolveScope({ areaName: entry.areaName, groupName: entry.groupName, projectName: entry.projectName }, DB, fallbackSettingsAreaId);
		var targetMilestones = [];
		entry.milestones.forEach(function (milestoneEntry) {
			if (targetMilestones.length >= PLAN_MILESTONES_PER_TARGET_LIMIT) return;
			var milestoneScope = planResolveScope({ areaName: milestoneEntry.areaName, groupName: milestoneEntry.groupName, projectName: milestoneEntry.projectName }, DB, '');
			if (!milestoneScope.areaId) milestoneScope = { areaId: '', groupId: '', projectId: '' };
			targetMilestones.push({
				id: newId('mst'), title: milestoneEntry.title,
				targetMonth: planClampMonthToYear(milestoneEntry.targetMonth, targetYearValue),
				done: !!milestoneEntry.done, doneAt: milestoneEntry.done ? nowIso() : '',
				areaId: milestoneScope.areaId, groupId: milestoneScope.groupId, projectId: milestoneScope.projectId
			});
		});
		DB.plan.targets.push({
			id: newId('tgt'), title: entry.title, why: entry.why,
			areaId: targetScope.areaId, groupId: targetScope.groupId, projectId: targetScope.projectId,
			targetYear: targetYearValue, status: entry.status || 'active', milestones: targetMilestones,
			createdAt: nowIso(), updatedAt: nowIso()
		});
	});
	plan.addPlanMilestones.forEach(function (entry) {
		var planTarget = planTargetById(entry.targetId);
		if (!planTarget || planTarget.milestones.length >= PLAN_MILESTONES_PER_TARGET_LIMIT) return;
		var duplicateMilestone = planTarget.milestones.some(function (milestone) {
			return milestone.title.toLowerCase() === entry.milestone.title.toLowerCase() && milestone.targetMonth === entry.milestone.targetMonth;
		});
		if (duplicateMilestone) return;
		var pastedMilestoneScope = planResolveScope({ areaName: entry.milestone.areaName, groupName: entry.milestone.groupName, projectName: entry.milestone.projectName }, DB, '');
		if (!pastedMilestoneScope.areaId) pastedMilestoneScope = { areaId: '', groupId: '', projectId: '' };
		planTarget.milestones.push({
			id: newId('mst'), title: entry.milestone.title,
			targetMonth: planClampMonthToYear(entry.milestone.targetMonth, planTarget.targetYear),
			done: !!entry.milestone.done, doneAt: entry.milestone.done ? nowIso() : '',
			areaId: pastedMilestoneScope.areaId, groupId: pastedMilestoneScope.groupId, projectId: pastedMilestoneScope.projectId
		});
		planTarget.updatedAt = nowIso();
	});
	/* 5) People, name and view preferences. */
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
   projects, people, plan, ideas, notes, ui, guide, storage). Tasks live in the shared bucket documents. */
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
		plan: DB.plan,
		ideas: DB.ideas,
		notes: DB.notes,
		habits: DB.habits,
		habitLog: DB.habitLog,
		aiChat: DB.aiChat,
		ui: DB.ui,
		guide: DB.guide,
		storage: DB.storage,
		updatedAt: DB.updatedAt
	};
}

function persist(immediate) { persistInternal(immediate, true); }

/* Navigation changes save the light record right away so a refresh restores the same main tab and menu. */
function persistNavigationState() { persistInternal(true, false); }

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
	if (isReadOnly) {
		_editingTextEntryKind = '';
		_editingTextEntryId = '';
		_habitFormOpen = false;
		_habitEditingId = '';
		_habitDraft = null;
		closeModal();
		if (_addPanelOpen) closeAddPanel(true);
	}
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
	if (action === 'add-mode') { setAddPanelMode(actionNode.getAttribute('data-add-mode') || 'manual'); return; }
	if (action === 'ai-chat-send') { sendAiChatMessage(); return; }
	if (action === 'ai-chat-clear') { clearAiChat(); return; }
	if (action === 'ai-chat-draft-clear') { dismissAiChatDraft(); return; }
	if (action === 'ai-chat-add-selected') { addSelectedAiChatDraft(); return; }
	if (action === 'nav') { navTo(actionNode.getAttribute('data-view')); return; }
	if (action === 'main-tab') { switchMainTab(actionNode.getAttribute('data-tab') || ''); return; }
	if (action === 'habit-new') { startHabitForm(''); return; }
	if (action === 'habit-edit') { startHabitForm(actionNode.getAttribute('data-habit-id') || ''); return; }
	if (action === 'habit-cancel') { cancelHabitForm(); return; }
	if (action === 'habit-save') { saveHabitFromForm(); return; }
	if (action === 'habit-starter-add') { addHabitStarter(actionNode.getAttribute('data-starter-id') || ''); return; }
	if (action === 'habit-checkin') {
		setHabitCheckinStatus(actionNode.getAttribute('data-habit-id') || '', actionNode.getAttribute('data-habit-date') || '', actionNode.getAttribute('data-status') || '');
		return;
	}
	if (action === 'habit-banner-open') { navTo('habits'); return; }
	if (action === 'habit-banner-dismiss') { dismissHabitBanner(); return; }
	if (action === 'habit-archive') { toggleHabitArchived(actionNode.getAttribute('data-habit-id') || '', true); return; }
	if (action === 'habit-unarchive') { toggleHabitArchived(actionNode.getAttribute('data-habit-id') || '', false); return; }
	if (action === 'habit-delete') {
		if (isReadOnly) return;
		var deleteHabitId = actionNode.getAttribute('data-habit-id') || '';
		twoStepConfirm(actionNode, 'Click again to delete', function () { deleteHabit(deleteHabitId); });
		return;
	}
	if (action === 'text-entry-add') { addTextEntryFromInput(actionNode.getAttribute('data-entry-kind') || ''); return; }
	if (action === 'text-entry-edit') { startTextEntryEdit(actionNode.getAttribute('data-entry-kind') || '', actionNode.getAttribute('data-entry-id') || ''); return; }
	if (action === 'text-entry-save') { saveTextEntryEdit(actionNode.getAttribute('data-entry-kind') || '', actionNode.getAttribute('data-entry-id') || ''); return; }
	if (action === 'text-entry-cancel') { cancelTextEntryEdit(actionNode.getAttribute('data-entry-kind') || ''); return; }
	if (action === 'text-entry-delete') {
		if (isReadOnly) return;
		var deleteEntryKind = actionNode.getAttribute('data-entry-kind') || '';
		var deleteEntryId = actionNode.getAttribute('data-entry-id') || '';
		twoStepConfirm(actionNode, 'Click again to delete', function () { deleteTextEntry(deleteEntryKind, deleteEntryId); });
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
	if (action === 'task-automation') { runTaskAutomation(taskId); return; }
	if (action === 'task-automation-retry') { runTaskAutomation(_taskAutomation ? _taskAutomation.taskId : taskId); return; }
	if (action === 'task-automation-add') { addSelectedTaskAutomationSteps(); return; }
	if (action === 'voice-toggle') { toggleVoiceInput(actionNode); return; }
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
		renderGuideResult();
		if (DB.ui.view === 'start') renderStartInstantPlan();
		return;
	}
	if (action === 'energy') {
		var energy = actionNode.getAttribute('data-energy') === 'low' ? 'low' : 'normal';
		DB.ui.energy = energy;
		persist();
		renderEnergyChips();
		renderDoNow();
		renderGuideResult();
		if (DB.ui.view === 'start') renderStartInstantPlan();
		return;
	}
	if (action === 'ai-wait-minutes') { setAiWaitMinutes(actionNode.getAttribute('data-minutes')); return; }
	if (action === 'ai-parallel-tools') { setAiParallelTools(actionNode.getAttribute('data-count')); return; }
	if (action === 'toggle-area-nav') { toggleAreaNav(actionNode.getAttribute('data-area-id') || ''); return; }
	if (action === 'toggle-all-area-nav') { toggleAllAreaNav(); return; }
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
	if (action === 'project-ssot-sync') { openSsotPasteModal(actionNode.getAttribute('data-project-id') || ''); return; }
	if (action === 'project-next-steps') { openProjectNextStepsModal(actionNode.getAttribute('data-project-id') || ''); return; }
	if (action === 'project-next-steps-retry') { runProjectNextStepsAi(_projectNextSteps ? _projectNextSteps.projectId : (actionNode.getAttribute('data-project-id') || '')); return; }
	if (action === 'project-next-steps-add') { addSelectedProjectNextSteps(); return; }
	if (action === 'person-remove') { removePerson(actionNode.getAttribute('data-person-id')); return; }
	if (action === 'modal-close') { closeModal(); return; }
	if (action === 'import-confirm') { confirmImport(); return; }
	if (action === 'ssot-preview') { previewSsotPaste(); return; }
	if (action === 'ssot-add') { confirmSsotPaste(); return; }
	if (action === 'ssot-read-clipboard') { readSsotClipboard(); return; }
	if (action === 'settings-preview') { previewSettingsPaste(); return; }
	if (action === 'settings-paste') { confirmSettingsPaste(); return; }
	if (action === 'settings-read-clipboard') { readSettingsClipboard(); return; }
	if (action === 'plan-tab') { setPlanTab(actionNode.getAttribute('data-plan-tab') || ''); return; }
	if (action === 'plan-open') { openPlanView(actionNode.getAttribute('data-plan-tab') || 'year'); return; }
	if (action === 'plan-invite-dismiss') {
		if (isReadOnly) return;
		DB.ui.planInviteDismissed = true;
		persist();
		renderFocusPlanStrip();
		return;
	}
	if (action === 'plan-year-step') { planStepYear(planSelectedYear(), Number(actionNode.getAttribute('data-direction')) || 0); return; }
	if (action === 'plan-year-now') { DB.ui.planYear = currentPlanYearNumber(); persist(); renderAll(); return; }
	if (action === 'plan-month-step') { planStepMonth(planSelectedMonth(), Number(actionNode.getAttribute('data-direction')) || 0); return; }
	if (action === 'plan-month-now') { DB.ui.planMonth = currentPlanMonthKey(); DB.ui.planYear = currentPlanYearNumber(); persist(); renderAll(); return; }
	if (action === 'plan-ai-year') { runYearPlanAi(); return; }
	if (action === 'plan-ai-month') { runMonthPlanAi(); return; }
	if (action === 'plan-ai-milestone') { runMilestonePlanAi(actionNode.getAttribute('data-target-id') || '', actionNode.getAttribute('data-milestone-id') || ''); return; }
	if (action === 'plan-target-new') { planOpenTargetForm(''); return; }
	if (action === 'plan-target-edit') { planOpenTargetForm(actionNode.getAttribute('data-target-id') || ''); return; }
	if (action === 'plan-target-cancel') { _planNewTarget = null; renderPlanView(); return; }
	if (action === 'plan-target-save') { planSaveTargetForm(); return; }
	if (action === 'plan-target-milestone-add') { planFormAddMilestone(); return; }
	if (action === 'plan-target-milestone-remove') { planFormRemoveMilestone(Number(actionNode.getAttribute('data-milestone-index')) || 0); return; }
	if (action === 'plan-target-complete') { setPlanTargetStatus(actionNode.getAttribute('data-target-id') || '', 'done'); return; }
	if (action === 'plan-target-reopen') { setPlanTargetStatus(actionNode.getAttribute('data-target-id') || '', 'active'); return; }
	if (action === 'plan-target-remove') {
		if (isReadOnly) return;
		twoStepConfirm(actionNode, 'Click again to delete', function () { removePlanTarget(actionNode.getAttribute('data-target-id') || ''); });
		return;
	}
	if (action === 'plan-milestone-add') { planAddMilestoneFromRow(actionNode.getAttribute('data-target-id') || ''); return; }
	if (action === 'plan-milestone-toggle') { togglePlanMilestone(actionNode.getAttribute('data-target-id') || '', actionNode.getAttribute('data-milestone-id') || ''); return; }
	if (action === 'plan-milestone-remove') { removePlanMilestone(actionNode.getAttribute('data-target-id') || '', actionNode.getAttribute('data-milestone-id') || ''); return; }
	if (action === 'plan-carryover') { carryOverOpenMilestones(Number(actionNode.getAttribute('data-year')) || 0); return; }
	if (action === 'plan-starter-pick') {
		if (isReadOnly) return;
		var pickKey = actionNode.getAttribute('data-pick-key') || '';
		if (_planStarterPicks[pickKey]) delete _planStarterPicks[pickKey];
		else _planStarterPicks[pickKey] = true;
		_planStarterSelection = {};
		renderPlanView();
		return;
	}
	if (action === 'plan-template') { planStartFromTemplate(actionNode.getAttribute('data-template') || ''); return; }
	if (action === 'plan-starter-add') { planStarterAddSelected(); return; }
	if (action === 'plan-draft-edit-year') {
		if (!isReadOnly && _planYearDraft) {
			var editIndex = Number(actionNode.getAttribute('data-draft-index'));
			_planYearDraft.editingIndex = (_planYearDraft.editingIndex === editIndex) ? -1 : editIndex;
			renderPlanView();
		}
		return;
	}
	if (action === 'plan-draft-add-selected') { addYearDraftTargets(false); return; }
	if (action === 'plan-draft-add-all') { addYearDraftTargets(true); return; }
	if (action === 'plan-draft-discard') { _planYearDraft = null; renderPlanView(); return; }
	if (action === 'plan-month-add-milestone') { planAddMilestoneFromMonth(); return; }
	if (action === 'plan-month-move-milestone') { planMoveMilestoneToSelectedMonth(); return; }
	if (action === 'plan-month-draft-add') { addMonthDraftTasks(); return; }
	if (action === 'plan-month-draft-discard') { _planMonthDraft = null; renderPlanView(); return; }
	if (action === 'plan-milestone-draft-add') { addMilestoneDraftTasks(); return; }
	if (action === 'plan-milestone-draft-discard') { _planMilestoneDraft = null; _planMilestoneFailure = null; renderPlanView(); return; }
	if (action === 'plan-dismiss-failure') {
		var failureScope = actionNode.getAttribute('data-failure-scope') || '';
		if (failureScope === 'year') _planYearFailure = null;
		else if (failureScope === 'month') _planMonthFailure = null;
		else if (failureScope === 'milestone') _planMilestoneFailure = null;
		renderPlanView();
		return;
	}
}

function handleInput(event) {
	var target = event.target;
	if (!target || !target.getAttribute) return;
	if (target.id === 'tc-search') {
		DB.ui.search = target.value || '';
		renderTaskList();
		return;
	}
	if (target.id === 'tc-capture-input') { autoGrowCaptureTitle(); return; }
	if (target.id === 'tc-capture-project') { if (target.removeAttribute) target.removeAttribute('data-auto-picked'); return; }
	if (target.id === 'tc-settings-name') {
		if (isReadOnly) return;
		DB.profile.displayName = String(target.value || '').slice(0, 80);
		persist();
		return;
	}
	if (target.id === 'tc-ssot-text') { invalidateSsotPreview(); return; }
	if (target.id === 'tc-settings-paste-text') { invalidateSettingsPastePreview(); return; }
	if (target.id === 'tc-plan-focus-note') { _planFocusNote = String(target.value || '').slice(0, 200); return; }
	if (isReadOnly) return;
	var habitField = target.getAttribute('data-habit-field');
	if (habitField && _habitFormOpen && _habitDraft) {
		var habitFieldLimits = { title: HABIT_TITLE_MAX, why: HABIT_WHY_MAX, minimumAction: HABIT_MINIMUM_MAX, cue: HABIT_CUE_MAX };
		if (Object.prototype.hasOwnProperty.call(habitFieldLimits, habitField)) _habitDraft[habitField] = String(target.value || '').slice(0, habitFieldLimits[habitField]);
		return;
	}
	var habitScopeInputField = target.getAttribute('data-habit-scope-field');
	if (habitScopeInputField && _habitFormOpen && _habitDraft) {
		if (habitScopeInputField === 'projectName') {
			var typedHabitProject = projectById(target.value) || findProjectByNameInArea(target.value, _habitDraft.areaId);
			_habitDraft.projectName = typedHabitProject ? typedHabitProject.name : String(target.value || '').slice(0, 80);
		}
		return;
	}
	if (target.getAttribute('data-plan-target-field')) {
		var planFormField = target.getAttribute('data-plan-target-field');
		if (_planNewTarget && (planFormField === 'title' || planFormField === 'why')) _planNewTarget[planFormField] = target.value;
		return;
	}
	var planFormMilestoneTitle = target.getAttribute('data-plan-target-milestone-title');
	if (planFormMilestoneTitle !== null) {
		var planFormMilestoneIndex = Number(planFormMilestoneTitle);
		if (_planNewTarget && _planNewTarget.milestones[planFormMilestoneIndex]) _planNewTarget.milestones[planFormMilestoneIndex].title = target.value;
		return;
	}
	if (target.getAttribute('data-plan-draft-field')) {
		var draftField = target.getAttribute('data-plan-draft-field');
		var draftFieldIndex = Number(target.getAttribute('data-draft-index'));
		if (_planYearDraft && _planYearDraft.targets[draftFieldIndex] && (draftField === 'title' || draftField === 'why')) _planYearDraft.targets[draftFieldIndex][draftField] = target.value;
		return;
	}
	var draftMilestoneTitleRef = target.getAttribute('data-plan-draft-milestone-title');
	if (draftMilestoneTitleRef !== null) {
		var draftMilestoneParts = String(draftMilestoneTitleRef).split('-');
		var draftTargetIndex = Number(draftMilestoneParts[0]);
		var draftMilestoneIndex = Number(draftMilestoneParts[1]);
		if (_planYearDraft && _planYearDraft.targets[draftTargetIndex] && _planYearDraft.targets[draftTargetIndex].milestones[draftMilestoneIndex]) {
			_planYearDraft.targets[draftTargetIndex].milestones[draftMilestoneIndex].title = target.value;
		}
		return;
	}
	var taskField = target.getAttribute('data-task-field');
	if (taskField === 'title') {
		/* Keep the title input uncontrolled while typing; save on change/blur. */
		autoGrowDrawerTitle();
		return;
	}
	if (taskField === 'notes' || taskField === 'delegateMessage') {
		var task = taskById(_openTaskId);
		if (!task) return;
		if (taskField === 'notes') task.notes = String(target.value || '').slice(0, 8000);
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
	if (target.id === 'tc-start-ai-dev-mode') {
		if (!DB || !DB.ui) return;
		DB.ui.aiDevMode = !!target.checked;
		persist();
		renderAiDevControls();
		renderGuideResult();
		if (DB.ui.view === 'start') renderStartInstantPlan();
		return;
	}
	if (target.getAttribute('data-ai-chat-task-index') !== null) { updateAiChatAddButton(); return; }
	if (target.getAttribute('data-step-field') === 'minutes') {
		if (isReadOnly) return;
		var stepMinutesOwner = taskById(_openTaskId);
		var editedStep = findStep(stepMinutesOwner, target.getAttribute('data-step-id'));
		if (!editedStep) return;
		editedStep.minutes = clampEstimateMinutes(Number(target.value));
		if (stepMinutesOwner) stepMinutesOwner.updatedAt = nowIso();
		persist();
		renderDrawer();
		return;
	}
	if (target.id === 'tc-group-filter') {
		if (isAreaId(DB.ui.view)) setAppGroupFilter(target.value || '');
		return;
	}
	if (target.id === 'tc-project-filter') {
		DB.ui.projectFilter = target.value || '';
		if (isAreaId(DB.ui.view) && DB.ui.groupFilter && DB.ui.groupFilter !== '__none__' && DB.ui.projectFilter) {
			var chosenProject = projectById(DB.ui.projectFilter);
			if (!chosenProject || chosenProject.groupId !== DB.ui.groupFilter) DB.ui.groupFilter = '';
		}
		persistNavigationState();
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
	if (target.id === 'tc-habit-first-mode') {
		DB.ui.habitFirstMode = !!target.checked;
		persistNavigationState();
		renderAll();
		return;
	}
	var habitFormField = target.getAttribute('data-habit-field');
	if (habitFormField && _habitFormOpen && _habitDraft) {
		if (habitFormField === 'title' || habitFormField === 'why' || habitFormField === 'minimumAction' || habitFormField === 'cue') {
			_habitDraft[habitFormField] = String(target.value || '').slice(0, habitFormField === 'title' ? HABIT_TITLE_MAX : (habitFormField === 'why' ? HABIT_WHY_MAX : (habitFormField === 'minimumAction' ? HABIT_MINIMUM_MAX : HABIT_CUE_MAX)));
		}
		return;
	}
	var habitScopeField = target.getAttribute('data-habit-scope-field');
	if (habitScopeField && _habitFormOpen && _habitDraft) {
		if (habitScopeField === 'area') {
			_habitDraft.areaId = isAreaId(target.value) ? target.value : '';
			_habitDraft.groupId = '';
			_habitDraft.projectName = '';
			renderHabitsView();
		} else if (habitScopeField === 'groupId') {
			var selectedHabitGroup = target.value && _habitDraft.areaId ? appGroupInArea(target.value, _habitDraft.areaId) : null;
			_habitDraft.groupId = selectedHabitGroup ? selectedHabitGroup.id : '';
			if (_habitDraft.projectName) {
				var habitProjectInGroup = findProjectByNameInArea(_habitDraft.projectName, _habitDraft.areaId);
				if (!habitProjectInGroup || (habitProjectInGroup.groupId || '') !== _habitDraft.groupId) _habitDraft.projectName = '';
			}
			renderHabitsView();
		} else if (habitScopeField === 'projectName') {
			var chosenHabitProject = target.value ? (projectById(target.value) || findProjectByNameInArea(target.value, _habitDraft.areaId)) : null;
			if (chosenHabitProject && _habitDraft.groupId && (chosenHabitProject.groupId || '') !== _habitDraft.groupId) chosenHabitProject = null;
			_habitDraft.projectName = chosenHabitProject ? chosenHabitProject.name : '';
		}
		return;
	}
	var habitDayValue = target.getAttribute('data-habit-day');
	if (habitDayValue !== null && _habitFormOpen && _habitDraft) {
		var habitDayNumber = Number(habitDayValue);
		if (habitDayNumber >= 0 && habitDayNumber <= 6 && Math.round(habitDayNumber) === habitDayNumber) {
			var habitDayIndex = _habitDraft.scheduleDays.indexOf(habitDayNumber);
			if (target.checked && habitDayIndex === -1) _habitDraft.scheduleDays.push(habitDayNumber);
			else if (!target.checked && habitDayIndex !== -1) _habitDraft.scheduleDays.splice(habitDayIndex, 1);
		}
		return;
	}
	var habitHistoryStatus = target.getAttribute('data-habit-history-status');
	if (habitHistoryStatus) {
		setHabitCheckinStatus(target.getAttribute('data-habit-id') || '', target.getAttribute('data-habit-date') || '', target.value || '');
		return;
	}
	var habitHistoryNote = target.getAttribute('data-habit-history-note');
	if (habitHistoryNote) {
		setHabitCheckinNote(target.getAttribute('data-habit-id') || '', target.getAttribute('data-habit-date') || '', target.value || '');
		return;
	}
	var habitTodayNote = target.getAttribute('data-habit-today-note');
	if (habitTodayNote) {
		setHabitCheckinNote(target.getAttribute('data-habit-id') || '', target.getAttribute('data-habit-date') || '', target.value || '');
		return;
	}
	if (target.id === 'tc-capture-area') {
		if (isAreaId(target.value)) { _captureArea = target.value; _captureGroupId = ''; renderCapture(); }
		return;
	}
	if (target.id === 'tc-capture-group') {
		var captureGroup = appGroupInArea(target.value, _captureArea);
		_captureGroupId = captureGroup ? captureGroup.id : '';
		renderCapture();
		return;
	}
	if (target.id === 'tc-capture-project') {
		if (target.removeAttribute) target.removeAttribute('data-auto-picked');
		var captureProject = target.value ? (projectById(target.value) || findProjectByNameInArea(target.value, _captureArea)) : null;
		if (captureProject && projectAreaIdOf(captureProject) !== _captureArea) captureProject = null;
		if (captureProject && captureProject.groupId && captureProject.groupId !== _captureGroupId) {
			_captureGroupId = captureProject.groupId;
			renderCapture();
			var captureProjectSelectNode = el('tc-capture-project');
			if (captureProjectSelectNode) {
				captureProjectSelectNode.value = captureProject.id;
				if (captureProjectSelectNode.removeAttribute) captureProjectSelectNode.removeAttribute('data-auto-picked');
			}
		}
		return;
	}
	var milestoneScopeField = target.getAttribute('data-milestone-scope-field');
	if (milestoneScopeField) {
		setPlanMilestoneScope(target.getAttribute('data-target-id') || '', target.getAttribute('data-milestone-id') || '', milestoneScopeField, target.value);
		return;
	}
	var planTargetSelectField = target.getAttribute('data-plan-target-field');
	if (planTargetSelectField && _planNewTarget) {
		if (planTargetSelectField === 'areaId') {
			_planNewTarget.areaId = isAreaId(target.value) ? target.value : projectAreaFallbackIdFor(DB);
			_planNewTarget.groupId = '';
			_planNewTarget.projectId = '';
		} else if (planTargetSelectField === 'groupId') {
			var targetGroupChoice = target.value ? appGroupInArea(target.value, _planNewTarget.areaId) : null;
			_planNewTarget.groupId = targetGroupChoice ? targetGroupChoice.id : '';
			if (_planNewTarget.projectId) {
				var currentProjectChoice = projectById(_planNewTarget.projectId);
				if (!currentProjectChoice || (_planNewTarget.groupId && currentProjectChoice.groupId !== _planNewTarget.groupId)) _planNewTarget.projectId = '';
			}
		} else if (planTargetSelectField === 'projectId') {
			var projectChoice = target.value ? projectById(target.value) : null;
			if (projectChoice && projectAreaIdOf(projectChoice) !== _planNewTarget.areaId) projectChoice = null;
			if (projectChoice && _planNewTarget.groupId && projectChoice.groupId !== _planNewTarget.groupId) projectChoice = null;
			_planNewTarget.projectId = projectChoice ? projectChoice.id : '';
			if (projectChoice && !_planNewTarget.groupId && projectChoice.groupId) _planNewTarget.groupId = projectChoice.groupId;
		}
		renderPlanView();
		return;
	}
	var planDraftScopeField = target.getAttribute('data-plan-draft-field');
	if (planDraftScopeField && _planYearDraft) {
		var planDraftScopeIndex = Number(target.getAttribute('data-draft-index'));
		var planDraftScopeItem = _planYearDraft.targets[planDraftScopeIndex];
		if (planDraftScopeItem) {
			if (planDraftScopeField === 'areaId') {
				planDraftScopeItem.areaId = isAreaId(target.value) ? target.value : projectAreaFallbackIdFor(DB);
				planDraftScopeItem.groupId = '';
				planDraftScopeItem.projectId = '';
			} else if (planDraftScopeField === 'groupId') {
				var draftGroupChoice = target.value ? appGroupInArea(target.value, planDraftScopeItem.areaId) : null;
				planDraftScopeItem.groupId = draftGroupChoice ? draftGroupChoice.id : '';
				if (planDraftScopeItem.projectId) {
					var draftCurrentProject = projectById(planDraftScopeItem.projectId);
					if (!draftCurrentProject || (planDraftScopeItem.groupId && draftCurrentProject.groupId !== planDraftScopeItem.groupId)) planDraftScopeItem.projectId = '';
				}
			} else if (planDraftScopeField === 'projectId') {
				var draftProjectChoice = target.value ? projectById(target.value) : null;
				if (draftProjectChoice && projectAreaIdOf(draftProjectChoice) !== planDraftScopeItem.areaId) draftProjectChoice = null;
				if (draftProjectChoice && planDraftScopeItem.groupId && draftProjectChoice.groupId !== planDraftScopeItem.groupId) draftProjectChoice = null;
				planDraftScopeItem.projectId = draftProjectChoice ? draftProjectChoice.id : '';
				if (draftProjectChoice && draftProjectChoice.groupId) planDraftScopeItem.groupId = draftProjectChoice.groupId;
			}
			renderPlanView();
		}
		return;
	}
	var planFormMilestoneMonth = target.getAttribute('data-plan-target-milestone-month');
	if (planFormMilestoneMonth !== null && _planNewTarget) {
		var planFormMonthIndex = Number(planFormMilestoneMonth);
		if (_planNewTarget.milestones[planFormMonthIndex] && validPlanMonthKey(target.value)) _planNewTarget.milestones[planFormMonthIndex].targetMonth = target.value;
		return;
	}
	if (target.getAttribute('data-plan-starter-index') !== null) {
		_planStarterSelection[Number(target.getAttribute('data-plan-starter-index'))] = !!target.checked;
		return;
	}
	if (target.getAttribute('data-plan-draft-index') !== null && _planYearDraft) {
		var draftCheckboxIndex = Number(target.getAttribute('data-plan-draft-index'));
		if (_planYearDraft.targets[draftCheckboxIndex]) _planYearDraft.targets[draftCheckboxIndex].selected = !!target.checked;
		return;
	}
	var planDraftMilestoneMonth = target.getAttribute('data-plan-draft-milestone-month');
	if (planDraftMilestoneMonth !== null && _planYearDraft) {
		var planDraftParts = String(planDraftMilestoneMonth).split('-');
		var planDraftTargetIndex = Number(planDraftParts[0]);
		var planDraftMilestoneIndex = Number(planDraftParts[1]);
		if (_planYearDraft.targets[planDraftTargetIndex] && _planYearDraft.targets[planDraftTargetIndex].milestones[planDraftMilestoneIndex]) {
			_planYearDraft.targets[planDraftTargetIndex].milestones[planDraftMilestoneIndex].targetMonth = planClampMonthToYear(target.value, _planYearDraft.year);
		}
		return;
	}
	if (target.getAttribute('data-plan-month-draft-index') !== null && _planMonthDraft) {
		var monthDraftIndex = Number(target.getAttribute('data-plan-month-draft-index'));
		if (_planMonthDraft.tasks[monthDraftIndex]) _planMonthDraft.tasks[monthDraftIndex].selected = !!target.checked;
		return;
	}
	if (target.getAttribute('data-plan-milestone-draft-index') !== null && _planMilestoneDraft) {
		var milestoneDraftIndex = Number(target.getAttribute('data-plan-milestone-draft-index'));
		if (_planMilestoneDraft.tasks[milestoneDraftIndex]) _planMilestoneDraft.tasks[milestoneDraftIndex].selected = !!target.checked;
		return;
	}
	var projectSsotPathId = target.getAttribute('data-project-ssot-path');
	if (projectSsotPathId) { setProjectSsotPath(projectSsotPathId, target.value); return; }
	if (target.getAttribute('data-project-next-step-index') !== null) { updateProjectNextStepsAddButton(); return; }
	if (target.getAttribute('data-task-automation-index') !== null) { updateTaskAutomationAddButton(); return; }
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
		applyTaskAreaChange(task, target.value);
		task.updatedAt = nowIso();
		persist();
		renderDrawer();
		renderNav();
		return;
	}
	if (field === 'projectName') {
		var drawerGroupNode = null;
		try { drawerGroupNode = document.querySelector('[data-task-field="groupId"]'); } catch (error) { drawerGroupNode = null; }
		var selectedGroupForProject = drawerGroupNode && drawerGroupNode.value ? drawerGroupNode.value : (task.projectId ? projectGroupIdForTask(task) : (task.groupId || ''));
		applyTaskProjectSelection(task, target.value, selectedGroupForProject);
		task.updatedAt = nowIso();
		persist();
		renderDrawer();
		return;
	}
	if (field === 'groupId') {
		applyTaskGroupSelection(task, target.value);
		task.updatedAt = nowIso();
		persist();
		renderDrawer();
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
		task.estimateMinutes = clampEstimateMinutes(Number(target.value));
		task.updatedAt = nowIso();
		persist();
		renderDrawer();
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
		saveDrawerTitleEdit(task, target);
	}
}

function handleKeydown(event) {
	var target = event.target;
	if (event.key === 'Enter' && !event.shiftKey && target && target.id === 'tc-ai-chat-input' && !event.isComposing) {
		event.preventDefault();
		sendAiChatMessage();
		return;
	}
	if (event.key === 'Enter' && target && (target.id === 'tc-step-new' || target.id === 'tc-step-new-minutes')) {
		event.preventDefault();
		addStepFromInput();
		return;
	}
	if (event.key === 'Enter' && target && target.id === 'tc-image-url') {
		event.preventDefault();
		addImageFromLink(_openTaskId);
		return;
	}
	if (event.key === 'Enter' && target && target.getAttribute && target.getAttribute('data-task-field') === 'title' && !event.shiftKey) {
		event.preventDefault();
		if (typeof target.blur === 'function') target.blur();
		return;
	}
	if (event.key === 'Enter' && target && target.getAttribute) {
		if (target.id === 'tc-plan-target-title') {
			event.preventDefault();
			planSaveTargetForm();
			return;
		}
		if (target.id === 'tc-plan-focus-note') {
			event.preventDefault();
			runYearPlanAi();
			return;
		}
		var planMsNewTargetId = target.getAttribute('data-plan-ms-new-title');
		if (planMsNewTargetId) {
			event.preventDefault();
			planAddMilestoneFromRow(planMsNewTargetId);
			return;
		}
		if (target.getAttribute('data-plan-month-milestone-title') !== null) {
			event.preventDefault();
			planAddMilestoneFromMonth();
			return;
		}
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
	if (event.key === 'Enter' && target && target.getAttribute && (target.getAttribute('data-area-label') || target.getAttribute('data-project-label') || target.getAttribute('data-project-ssot-path') || target.getAttribute('data-group-label'))) {
		event.preventDefault();
		if (typeof target.blur === 'function') target.blur();
		return;
	}
	if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && target && target.id === 'tc-capture-desc') {
		event.preventDefault();
		addFromCapture();
		return;
	}
	if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && target && target.id === 'tc-idea-input') {
		event.preventDefault();
		addTextEntryFromInput('ideas');
		return;
	}
	if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && target && target.id === 'tc-note-input') {
		event.preventDefault();
		addTextEntryFromInput('notes');
		return;
	}
	if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && target && target.id === 'tc-memo-edit-input') {
		event.preventDefault();
		if (_editingTextEntryKind && _editingTextEntryId) saveTextEntryEdit(_editingTextEntryKind, _editingTextEntryId);
		return;
	}
	if (event.key === 'Escape') {
		var overlay = el('tc-modal-overlay');
		if (overlay && overlay.classList.contains('is-open')) { closeModal(); return; }
		if (_addPanelOpen) { closeAddPanel(); return; }
		if (_openTaskId) { commitDrawerTitleEdit(); closeDrawer(); return; }
		if (_habitFormOpen) { cancelHabitForm(); return; }
	}
}

function bindStaticControls() {
	var appRoot = document.getElementById('app');
	if (appRoot && appRoot.addEventListener) {
		appRoot.addEventListener('click', handleClick);
		appRoot.addEventListener('input', handleInput);
		appRoot.addEventListener('change', handleChange);
		appRoot.addEventListener('keydown', handleKeydown);
		appRoot.addEventListener('toggle', function (event) {
			var toggleTarget = event && event.target;
			if (!toggleTarget || !toggleTarget.getAttribute) return;
			var habitDetailsId = toggleTarget.getAttribute('data-habit-details');
			if (habitDetailsId) _openHabitMonitor[habitDetailsId] = !!toggleTarget.open;
		}, true);
	}
	var captureButton = el('tc-capture-add');
	if (captureButton) captureButton.addEventListener('click', addFromCapture);
	var aiChatInput = el('tc-ai-chat-input');
	if (aiChatInput) aiChatInput.addEventListener('input', autoGrowAiChatInput);
	var captureInput = el('tc-capture-input');
	if (captureInput) {
		captureInput.addEventListener('keydown', handleCaptureInputKeydown);
		captureInput.addEventListener('input', refreshAppSuggestions);
		captureInput.addEventListener('input', autoGrowCaptureTitle);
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
	if (ssotPasteButton) ssotPasteButton.addEventListener('click', function () { openSsotPasteModal(''); });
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
		window.addEventListener('pagehide', function () { commitDrawerTitleEdit(); flushPendingSave(); });
		window.addEventListener('resize', syncSidebarHeightCap);
		document.addEventListener('visibilitychange', function () {
			if (document.visibilityState === 'hidden') { commitDrawerTitleEdit(); flushPendingSave(); }
		});
	} catch (error) { /* listeners unavailable */ }
}

/* ── Declarations and boot ─────────────────────────────────────────────── */

tool.declareOutput({
	type: 'object',
	description: 'TaskCompass personal task command center: tasks across configurable categories (defaults: quick wins, requests, apps, delegated, marketing), projects, people, the year and month plan (targets and milestones), ideas and notes text entries, habits with their compact daily check-in log, AI chat capture history, UI state, the storage pointer to the shared tasks-uniconbaseapps bucket store and the last AI plan',
	properties: {
		schemaVersion: { type: 'number' },
		profile: { type: 'object' },
		areas: { type: 'array' },
		tasks: { type: 'array' },
		ideas: { type: 'array' },
		notes: { type: 'array' },
		projects: { type: 'array' },
		people: { type: 'array' },
		plan: { type: 'object' },
		habits: { type: 'array' },
		habitLog: { type: 'object' },
		aiChat: { type: 'array' },
		ui: { type: 'object' },
		guide: { type: 'object' },
		storage: { type: 'object' },
		updatedAt: { type: 'string' }
	}
});

tool.declareParams([
	{ name: 'allowAi', label: 'Enable AI Prompt Relay', type: 'toggle', default: 'yes', severity: 'mandatory', hint: 'Required for the AI guide, AI chat task capture, year and month plan suggestions, milestone task breakdown, handoff planner and marketing ideas. Without it the rest of the tool still works.' },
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
			hint: 'Set to "yes" to enable the AI guide, plan suggestions, step breakdown, handoff planner and marketing ideas.',
			reason: 'The AI guidance features call tool.requestAI.'
		});
	}
	if (missing.length) {
		tool.reportMissingParams(missing, 'TaskCompass works without AI, but "Guide me", plan suggestions and the AI step breakdown need the AI relay.');
	}

	var badge = el('tc-build-badge');
	if (badge) badge.textContent = 'tool build ' + TOOL_BUILD;

	bindStaticControls();
	applyReadOnlyState(tool.isReadOnly());
	startUserPolling();
	renderAll();
	maybeOpenHabitsFirstOnBoot();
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
