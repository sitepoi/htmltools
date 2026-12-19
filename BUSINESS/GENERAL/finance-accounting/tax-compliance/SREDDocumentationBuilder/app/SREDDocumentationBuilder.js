/* js build 2026-12-18-19 */
/*
  SREDDocumentationBuilder
  One CMS record = one SR&ED project claim file.

  Load the task export (any JSON layout, Excel/CSV sheet with AI column
  mapping for unfamiliar headers, or AI-extracted from an arbitrary document layout) and optionally a reference
  narrative. When no
  human-written narrative exists, the AI draft builds lines 242, 244 and 246
  from the task list plus code evidence: a zipped source folder or a
  public GitHub/GitLab repository for the claim period.
  The tool profiles the task data, checks the narrative against the rules,
  scores filing readiness and task relatedness, and builds the five SR&ED
  documents following the T661 preparation rulebook.

  Everything is saved with tool.setValue(). No CMS object reads, no direct
  network calls, no browser storage. External file bytes and repository data
  arrive only through the parent CMS (requestUpload, requestFileContent,
  requestFileBinary, requestAI, requestConnections and requestConnection).
*/

(function () {
  'use strict';

  var TOOL_BUILD = '2026-12-18-19';
  var SCHEMA = 'uniconhub-sred-documentation';
  var VALUE_VERSION = 1;
  var SAVE_DEBOUNCE_MS = 600;
  var SIZE_WARN_CHARS = 850000;

  var LINE_KEYS = ['242', '244', '246'];
  var LINE_LIMITS = { '242': 350, '244': 700, '246': 350 };
  var LINE_QUESTIONS = {
    '242': 'What scientific or technological uncertainty did you attempt to overcome?',
    '244': 'What work did you perform to overcome the uncertainty?',
    '246': 'What advancement did you achieve or attempt to achieve?'
  };
  var NARRATIVE_MODES = ['original', 'cited', 'pasteable'];
  var EVIDENCE_LINES = ['271', '273', '274', '272', '276', '277'];
  var EVIDENCE_LABELS = {
    '271': 'Time sheets',
    '272': 'Design of experiments',
    '273': 'Project records',
    '274': 'Source code',
    '276': 'Progress reports and minutes',
    '277': 'Test protocols and test data'
  };
  var DEFAULT_COMPLETED_STATUSES = ['closed', 'done', 'complete', 'completed', 'ready for deployment', 'ready to deploy', 'deployed', 'resolved', 'fixed', 'verified', 'released', 'shipped', 'archived', 'merged'];

  var STEP_ORDER = ['project', 'tasks', 'evidence', 'narrative', 'scoring', 'documents'];
  var STEP_NAMES = {
    project: 'Project & claim',
    tasks: 'Task list',
    evidence: 'Code & repository',
    narrative: 'Narrative',
    scoring: 'Themes & scoring',
    documents: 'Documents'
  };

  var EVIDENCE_KIND_LABELS = {
    zip: 'ZIP folder',
    github: 'GitHub',
    gitlab: 'GitLab'
  };

  var CODE_LANGUAGE_EXTENSIONS = {
    '.js': 'JavaScript', '.jsx': 'JavaScript', '.mjs': 'JavaScript', '.cjs': 'JavaScript',
    '.ts': 'TypeScript', '.tsx': 'TypeScript', '.vue': 'Vue', '.svelte': 'Svelte',
    '.py': 'Python', '.rb': 'Ruby', '.php': 'PHP', '.cs': 'C#', '.java': 'Java',
    '.kt': 'Kotlin', '.go': 'Go', '.rs': 'Rust', '.swift': 'Swift', '.c': 'C', '.h': 'C',
    '.cpp': 'C++', '.hpp': 'C++', '.sql': 'SQL', '.sh': 'Shell', '.ps1': 'PowerShell',
    '.html': 'HTML', '.htm': 'HTML', '.css': 'CSS', '.scss': 'CSS', '.less': 'CSS',
    '.json': 'JSON', '.yml': 'YAML', '.yaml': 'YAML', '.xml': 'XML', '.md': 'Markdown',
    '.txt': 'Text', '.toml': 'TOML', '.ini': 'Config', '.cfg': 'Config'
  };
  var TEXT_ONLY_EXTENSIONS = { '.md': true, '.txt': true, '.rst': true };
  var EVIDENCE_SKIP_DIR_PATTERN = /(^|\/)(node_modules|\.git|dist|build|out|vendor|bower_components|coverage|\.next|\.nuxt|__pycache__|\.idea|\.vscode|\.cache|tmp|temp|__MACOSX)\//i;
  var EVIDENCE_SKIP_FILE_PATTERN = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|composer\.lock|\.ds_store)$|(^|\/)\.env|\.(pem|key|p12|pfx|keystore)$/i;
  var EVIDENCE_MAX_ZIP_BYTES = 40 * 1024 * 1024;
  var EVIDENCE_MAX_FILES = 3000;
  var EVIDENCE_MAX_TEXT_FILE_BYTES = 400000;
  var EVIDENCE_MAX_TOTAL_TEXT_BYTES = 24 * 1024 * 1024;
  var EVIDENCE_MAX_EXCERPT_FILES = 12;
  var EVIDENCE_MAX_REPO_FILE_FETCHES = 12;
  var EVIDENCE_MAX_DIGEST_CHARS = 20000;
  var EVIDENCE_MAX_COMMITS_STORED = 300;
  var EVIDENCE_MAX_PROMPT_CHARS = 26000;

  var DEFAULT_THEMES = [
    { name: 'Calculations and data model', weight: 25, keywords: ['calculation', 'calculate', 'recalculate', 'budget', 'total', 'hours', 'utilization', 'forecast', 'balance', 'formula', 'discrepancy'] },
    { name: 'Budgets and rates', weight: 20, keywords: ['budget', 'rate', 'rates', 'hourly', 'currency', 'cost', 'price', 'spending', 'company type'] },
    { name: 'Holidays and dates', weight: 10, keywords: ['holiday', 'holidays', 'vacation', 'timezone', 'calendar', 'leave', 'availability'] },
    { name: 'Permissions and access', weight: 15, keywords: ['permission', 'permissions', 'role', 'roles', 'readonly', 'access', 'license', 'licence', 'activation', 'member'] },
    { name: 'Billing and payments', weight: 15, keywords: ['billing', 'invoice', 'invoices', 'payment', 'payments', 'refund', 'subscription', 'stripe', 'subscription'] },
    { name: 'AI assistance', weight: 15, keywords: ['ai', 'vector', 'openai', 'rag', 'embedding', 'embeddings', 'recommendation', 'recommendations', 'prompt', 'llm'] }
  ];

  var READINESS_CRITERIA = [
    { id: 'wordLimits', label: 'Within T661 word limits', max: 25 },
    { id: 'sectionsComplete', label: 'All three sections complete', max: 5 },
    { id: 'uncertaintyTechnical', label: 'Uncertainty framed technologically', max: 10 },
    { id: 'baseStateContrast', label: 'Base state and standard-practice contrast', max: 10 },
    { id: 'investigationStructure', label: 'Systematic investigation structure', max: 15 },
    { id: 'advancementTechnical', label: 'Advancements technological, not business', max: 10 },
    { id: 'noUnsupportedClaims', label: 'No unsupported claims', max: 15 },
    { id: 'taxYearDates', label: 'Tax-year dates and scoping', max: 5 },
    { id: 'vocabularyClean', label: 'Vocabulary clean', max: 5 }
  ];

  var RELATEDNESS_COMPONENTS = [
    { id: 'claimsSupported', label: 'Claims supported by the task log', weight: 0.4 },
    { id: 'traceability', label: 'Traceability (claim to record)', weight: 0.4 },
    { id: 'consistency', label: 'Consistency with records', weight: 0.2 }
  ];

  var BUSINESS_TERMS = ['profitability', 'profitable', 'profit margin', 'revenue', 'cost savings', 'market share', 'roi'];

  var VOCABULARY_RULES = [
    { id: 'trigger-debug', pattern: /\bdebug(ging|ged|ger|s)?\b/i, label: 'Trigger word: debugging', suggestion: 'Frame the same work as investigation of inconsistencies.', counts: true },
    { id: 'trigger-bug-fix', pattern: /\bbug[- ]?fix(ing|es|ed)?\b/i, label: 'Trigger word: bug fixing', suggestion: 'Frame the work as a technical investigation and revision.', counts: true },
    { id: 'trigger-routine', pattern: /\broutine(ly)?\b/i, label: 'Trigger word: routine', suggestion: 'Show why the work was not routine.', counts: true },
    { id: 'business-outcome', pattern: /\b(profitability|profitable|profit margin|revenue|cost savings|market share|roi)\b/i, label: 'Business outcome wording', suggestion: 'Describe the technical capability instead of a business or financial outcome.', counts: false },
    { id: 'hypothesis', pattern: /\b(hypothesis|treated each [a-z0-9 ]+ as a hypothesis)\b/i, label: 'Hypothesis framing', suggestion: 'Use a failure-driven account of the recurring technical work.', counts: true },
    { id: 'enumeration', pattern: /\b(A second uncertainty|A third uncertainty|A fourth uncertainty|Another uncertainty was|Finally, we)\b/i, label: 'Enumeration scaffolding', suggestion: 'Start paragraphs from the concrete problem instead of numbered transitions.', counts: true },
    { id: 'parallel-triad', pattern: /\bEach observation was analyzed, the model was revised, and the outputs were re-validated\b/i, label: 'Parallel triad', suggestion: 'Describe the specific failure, the rule that caused it, and the check that followed.', counts: true },
    { id: 'metaphor', pattern: /\bserved as validation checkpoints\b/i, label: 'Metaphor', suggestion: 'Replace the metaphor with the concrete failure that guided the next refinement.', counts: true },
    { id: 'closing-triad', pattern: /\bScalability, consistency, and reliability\b/i, label: 'Symmetric closing triad', suggestion: 'State the open questions directly instead of a symmetric triad.', counts: true },
    { id: 'generated-jargon', pattern: /\bpropagates consistently\b/i, label: 'Generated-sounding jargon', suggestion: 'Use plain wording such as "updates consistently".', counts: true },
    { id: 'meta-reference', pattern: /\b(work is recorded in \d+ tasks|recorded in \d+ tasks across \d+ sprints|\d+ tasks across \d+ sprints)\b/i, label: 'Meta-reference to the task system', suggestion: 'Keep task and sprint counts in the annex only.', counts: true },
    { id: 'em-dash', pattern: /\u2014/, label: 'Em dash', suggestion: 'Use a hyphen instead (house document style).', counts: false },
    { id: 'emoji', pattern: /[\uD83C-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF]/, label: 'Emoji in document text', suggestion: 'Remove emojis from SR&ED documents.', counts: false }
  ];

  var INVESTIGATION_SIGNAL_PATTERN = /\b(test|tested|testing|validat|observ|compar|experiment|evidence|check|checked|fix|fixed|bug|error|issue|fail|revis|verif)/i;
  var INVESTIGATION_VERB_PATTERN = /\b(investigat|test|tested|testing|revis|validat|examin|compar|measur|trace|refin|evaluat|experiment|prototyp|check|verif)/gi;
  var OVERCLAIM_PATTERNS = [/demonstrated the potential/i, /fully automated/i, /eliminated all/i, /guaranteed/i, /completely solved/i];

  console.log('[TOOL:BOOT] build ' + TOOL_BUILD + ' - ' + SCHEMA);

  var tool = window.tool;
  if (!tool) {
    console.error('[TOOL:BOOT] window.tool is missing - this tool must run inside the CMS.');
    return;
  }

  var state = createEmptyState();
  var ui = {
    booted: false,
    readOnly: false,
    dirty: false,
    saveTimer: null,
    saveSeq: 0,
    lastStagedSignature: '',
    pendingExternal: null,
    warnedStaged: false,
    warnedSize: false,
    activeTab: 'project',
    narrativeMode: 'cited',
    narrativeLine: '242',
    referenceLine: '242',
    previewDocKey: '',
    analysisCache: null,
    analysisDirty: true,
    clearTasksArmed: false,
    clearTasksTimer: null,
    aiBusy: false,
    aiBlocked: false,
    uploadBusy: false,
    evidenceBusy: false,
    lastDownloaded: '',
    wired: false,
    refreshTimer: null,
    summaryTimer: null,
    themeEditor: null,
    taskDetailId: '',
    documentKeydownWired: false
  };

  /* ── Small helpers ───────────────────────────────── */

  function byId(id) {
    return document.getElementById(id);
  }

  function pad2(value) {
    return (value < 10 ? '0' : '') + value;
  }

  function todayIsoDate() {
    var now = new Date();
    return now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeRegExp(text) {
    return String(text || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function wordCountOf(text) {
    var matches = String(text || '').trim().match(/\S+/g);
    return matches ? matches.length : 0;
  }

  function formatNumber(value) {
    return String(Math.round(Number(value) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function slugify(text) {
    var value = String(text || '');
    if (value.normalize) {
      value = value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    }
    value = value
      .replace(/\u0131/g, 'i')
      .replace(/\u0130/g, 'i')
      .replace(/\u015f/g, 's')
      .replace(/\u011f/g, 'g')
      .replace(/\u00e7/g, 'c')
      .replace(/\u00f6/g, 'o')
      .replace(/\u00fc/g, 'u');
    return value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }

  function upperCodeOf(text) {
    var code = String(text || '').toUpperCase().replace(/[^A-Z0-9]+/g, '');
    return code || 'PROJECT';
  }

  function truncate(text, length) {
    var value = String(text || '');
    if (value.length <= length) return value;
    return value.slice(0, Math.max(0, length - 3)) + '...';
  }

  function uniqueStrings(list) {
    var seen = {};
    var result = [];
    (list || []).forEach(function (item) {
      var value = String(item == null ? '' : item).trim();
      if (!value || seen[value]) return;
      seen[value] = true;
      result.push(value);
    });
    return result;
  }

  function parseTimeSpentToMinutes(text) {
    if (!text) return 0;
    var matches = String(text).match(/(\d+(?:\.\d+)?)\s*([hms])/gi);
    if (!matches) return 0;
    var minutes = 0;
    matches.forEach(function (part) {
      var unit = part.charAt(part.length - 1).toLowerCase();
      var amount = parseFloat(part);
      if (isNaN(amount)) return;
      if (unit === 'h') minutes += amount * 60;
      else if (unit === 'm') minutes += amount;
      else if (unit === 's') minutes += amount / 60;
    });
    return minutes;
  }

  function formatDurationMinutes(totalMinutes) {
    var rounded = Math.max(0, Math.round(Number(totalMinutes) || 0));
    var hours = Math.floor(rounded / 60);
    var minutes = rounded % 60;
    return formatNumber(hours) + 'h ' + pad2(minutes) + 'm';
  }

  function isoDateOnly(value) {
    var text = String(value == null ? '' : value).trim();
    var match = text.match(/^(\d{4}-\d{2}-\d{2})/);
    return match ? match[1] : '';
  }

  function validIsoDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
    var parts = value.split('-');
    var year = Number(parts[0]);
    var month = Number(parts[1]);
    var day = Number(parts[2]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return false;
    var probe = new Date(year, month - 1, day);
    return probe.getFullYear() === year && probe.getMonth() === month - 1 && probe.getDate() === day;
  }

  function formatDisplayDate(iso) {
    if (!validIsoDate(iso)) return 'not set';
    var parts = iso.split('-');
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return Number(parts[2]) + ' ' + months[Number(parts[1]) - 1] + ' ' + parts[0];
  }

  function textToParagraphs(text) {
    return String(text == null ? '' : text)
      .split(/\n\s*\n/)
      .map(function (part) {
        return part.replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim();
      })
      .filter(function (part) { return !!part; });
  }

  function paragraphsToText(paragraphs) {
    return (paragraphs || []).join('\n\n');
  }

  function joinParagraphs(paragraphs) {
    return (paragraphs || []).join('\n\n');
  }

  /* ── State ───────────────────────────────────────── */

  function createEmptyState() {
    return {
      schema: SCHEMA,
      version: VALUE_VERSION,
      project: {
        title: '',
        fiscalYearStart: '',
        fiscalYearEnd: '',
        narrativeSourceName: '',
        repoProvider: 'github',
        repoUrl: '',
        repoBranch: ''
      },
      tasks: null,
      narrative: {
        original: { line242: [], line244: [], line246: [] },
        cited: { line242: [], line244: [], line246: [] },
        pasteable: { line242: [], line244: [], line246: [] }
      },
      themes: [],
      themesSeeded: false,
      scoring: {
        overrides: {
          readinessOriginal: {},
          readinessPasteable: {},
          relatednessOriginal: {},
          relatednessPasteable: {},
          investigationQuality: null
        }
      },
      report: {
        unsupported: '',
        unclaimed: '',
        risks: '',
        recommendations: '',
        contradictions: []
      },
      evidence: {},
      evidenceSources: [],
      updatedAt: ''
    };
  }

  function normalizeEvidenceSources(list) {
    var result = [];
    (list || []).forEach(function (rawSource, index) {
      if (!rawSource || typeof rawSource !== 'object') return;
      var kind = String(rawSource.kind || 'zip');
      if (kind === 'git-log') return;
      if (!EVIDENCE_KIND_LABELS[kind]) kind = 'zip';
      var commits = [];
      if (Array.isArray(rawSource.commits)) {
        rawSource.commits.slice(0, EVIDENCE_MAX_COMMITS_STORED).forEach(function (commit) {
          if (!commit || typeof commit !== 'object') return;
          commits.push({
            sha: String(commit.sha || ''),
            date: String(commit.date || ''),
            author: String(commit.author || ''),
            subject: String(commit.subject || ''),
            files: Array.isArray(commit.files) ? commit.files.slice(0, 12).map(function (file) { return String(file || ''); }) : []
          });
        });
      }
      var languages = {};
      if (rawSource.languages && typeof rawSource.languages === 'object') {
        Object.keys(rawSource.languages).slice(0, 24).forEach(function (ext) {
          languages[ext] = Number(rawSource.languages[ext]) || 0;
        });
      }
      result.push({
        id: String(rawSource.id || ('source-' + (index + 1))),
        kind: kind,
        name: String(rawSource.name || '(unnamed source)'),
        addedAt: String(rawSource.addedAt || ''),
        fileCount: Number(rawSource.fileCount) || 0,
        codeFileCount: Number(rawSource.codeFileCount) || 0,
        filesInPeriod: Number(rawSource.filesInPeriod) || 0,
        totalBytes: Number(rawSource.totalBytes) || 0,
        languages: languages,
        firstDate: String(rawSource.firstDate || ''),
        lastDate: String(rawSource.lastDate || ''),
        dateNote: String(rawSource.dateNote || ''),
        commitCount: Number(rawSource.commitCount) || 0,
        commitsInPeriod: Number(rawSource.commitsInPeriod) || 0,
        authors: Array.isArray(rawSource.authors) ? rawSource.authors.slice(0, 40).map(function (author) { return String(author || ''); }) : [],
        commits: commits,
        digest: String(rawSource.digest || '').slice(0, EVIDENCE_MAX_DIGEST_CHARS),
        notes: String(rawSource.notes || '').slice(0, 600)
      });
    });
    return result;
  }

  function normalizeParagraphArray(list) {
    if (!Array.isArray(list)) return [];
    return list.map(function (item) { return String(item == null ? '' : item).trim(); }).filter(function (item) { return !!item; });
  }

  function normalizeNarrativeLines(raw) {
    var result = { line242: [], line244: [], line246: [] };
    if (!raw || typeof raw !== 'object') return result;
    ['line242', 'line244', 'line246'].forEach(function (key) {
      result[key] = normalizeParagraphArray(raw[key]);
    });
    return result;
  }

  function normalizeTaskExtraFields(rawExtraFields) {
    var extraFields = [];
    var totalChars = 0;
    (Array.isArray(rawExtraFields) ? rawExtraFields : []).forEach(function (entry) {
      if (!entry || typeof entry !== 'object') return;
      if (extraFields.length >= TASK_EXTRA_FIELD_MAX_COUNT || totalChars >= TASK_EXTRA_FIELD_TOTAL_CHARS) return;
      var label = truncate(String(entry.label == null ? '' : entry.label).trim(), 120);
      var value = truncate(String(entry.value == null ? '' : entry.value).trim(), TASK_EXTRA_FIELD_VALUE_CHARS);
      if (!label || !value) return;
      var remainingChars = TASK_EXTRA_FIELD_TOTAL_CHARS - totalChars;
      if (value.length > remainingChars) value = truncate(value, remainingChars);
      if (!value) return;
      extraFields.push({ label: label, value: value });
      totalChars += label.length + value.length;
    });
    return extraFields;
  }

  var TASK_HTML_ENTITY_MAP = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    ndash: '-', mdash: '-', hellip: '...', bull: '-', middot: '-',
    lsquo: "'", rsquo: "'", ldquo: '"', rdquo: '"', copy: '(c)', reg: '(R)', trade: 'TM'
  };

  function taskCodePointToText(codePoint) {
    if (codePoint <= 0xffff) return String.fromCharCode(codePoint);
    var adjusted = codePoint - 0x10000;
    return String.fromCharCode(0xd800 + (adjusted >> 10), 0xdc00 + (adjusted & 0x3ff));
  }

  function decodeTaskHtmlEntities(rawText) {
    return String(rawText == null ? '' : rawText).replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, function (match, entity) {
      if (entity.charAt(0) === '#') {
        var isHex = entity.charAt(1).toLowerCase() === 'x';
        var codePoint = parseInt(isHex ? entity.slice(2) : entity.slice(1), isHex ? 16 : 10);
        if (isFinite(codePoint) && codePoint > 0 && codePoint <= 0x10ffff) return taskCodePointToText(codePoint);
        return match;
      }
      var key = entity.toLowerCase();
      return Object.prototype.hasOwnProperty.call(TASK_HTML_ENTITY_MAP, key) ? TASK_HTML_ENTITY_MAP[key] : match;
    });
  }

  function looksLikeHtmlTaskText(rawText) {
    var text = String(rawText || '');
    if (!text) return false;
    if (/<\/[a-z][a-z0-9]*\s*>/i.test(text)) return true;
    return /<(p|div|br|hr|ul|ol|li|strong|em|span|table|thead|tbody|tfoot|tr|td|th|h[1-6]|a|img|section|article|header|footer|blockquote|pre|code|style|script)\b[^>]*>/i.test(text);
  }

  function cleanTaskDescription(rawDescription) {
    var original = String(rawDescription == null ? '' : rawDescription).trim();
    if (!original) return '';
    var decodedText = decodeTaskHtmlEntities(original);
    var containsEncodedHtml = decodedText !== original && looksLikeHtmlTaskText(decodedText);
    if (!looksLikeHtmlTaskText(original) && !containsEncodedHtml) return original;
    var text = containsEncodedHtml ? decodedText : original;
    text = text.replace(/<!--[\s\S]*?-->/g, ' ');
    text = text.replace(/<(script|style|noscript|head|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
    text = text.replace(/<(script|style|noscript|head|title)\b[^>]*\/?>/gi, ' ');
    text = text.replace(/<br\s*\/?>/gi, '\n');
    text = text.replace(/<hr\s*\/?>/gi, '\n');
    text = text.replace(/<li\b[^>]*>/gi, '\n- ');
    text = text.replace(/<\/li\s*>/gi, '\n');
    text = text.replace(/<\/?(p|div|section|article|header|footer|h[1-6]|blockquote|pre|ul|ol|table|thead|tbody|tfoot|tr|dl|dt|dd)\b[^>]*>/gi, '\n');
    text = text.replace(/<\/?(td|th)\b[^>]*>/gi, ' ');
    text = text.replace(/<[^>]*>/g, '');
    text = decodeTaskHtmlEntities(text);
    text = text.replace(/\u00a0/g, ' ');
    text = text.replace(/\r\n?/g, '\n');
    text = text.replace(/[ \t]+\n/g, '\n');
    text = text.replace(/\n[ \t]+/g, '\n');
    text = text.replace(/[ \t]{2,}/g, ' ');
    text = text.replace(/\n- \n/g, '\n');
    text = text.replace(/\n{3,}/g, '\n\n');
    text = text.replace(/\n\n(?=- )/g, '\n');
    text = text.replace(/\n{2,}$/g, '\n');
    return text.trim();
  }

  function normalizeTaskRow(raw) {
    var assignees = [];
    if (Array.isArray(raw.assignees)) {
      assignees = uniqueStrings(raw.assignees.map(function (entry) {
        if (entry && typeof entry === 'object') return entry.name || entry.username || entry.email || '';
        return entry;
      }));
    }
    var tags = Array.isArray(raw.tags) ? uniqueStrings(raw.tags.map(function (tag) {
      return tag && typeof tag === 'object' ? (tag.name || '') : tag;
    })) : [];
    var rawTime = raw.timeSpent != null ? raw.timeSpent : raw.time_spent;
    return {
      id: String(raw.id != null ? raw.id : (raw.taskId != null ? raw.taskId : '')).trim(),
      name: String(raw.name != null ? raw.name : (raw.title || '')).trim(),
      status: String(raw.status == null ? '' : raw.status).trim(),
      description: cleanTaskDescription(raw.description == null ? '' : raw.description),
      assignees: assignees,
      created: isoDateOnly(raw.created != null ? raw.created : raw.date_created),
      done: isoDateOnly(raw.done != null ? raw.done : raw.date_done),
      priority: raw.priority == null ? '' : String(raw.priority),
      tags: tags,
      timeSpent: rawTime == null ? '' : String(rawTime).trim(),
      sprint: raw.sprint == null ? '' : String(raw.sprint),
      parent: raw.parent == null ? '' : String(raw.parent),
      extraFields: normalizeTaskExtraFields(raw.extraFields)
    };
  }

  function normalizeStoredTasks(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var tasks = Array.isArray(raw.tasks) ? raw.tasks.map(normalizeTaskRow).filter(function (task) { return !!task.id; }) : [];
    var sprints = Array.isArray(raw.sprints) ? raw.sprints.map(function (sprint) { return { name: String(sprint && sprint.name ? sprint.name : '') }; }) : [];
    return {
      loadedAt: String(raw.loadedAt || ''),
      sourceName: String(raw.sourceName || ''),
      project: String(raw.project || ''),
      reportDate: String(raw.reportDate || ''),
      sprintRange: String(raw.sprintRange || ''),
      totalTasksField: Number(raw.totalTasksField) || 0,
      sprints: sprints,
      tasks: tasks
    };
  }

  function normalizeOverrides(raw) {
    var result = {};
    if (!raw || typeof raw !== 'object') return result;
    Object.keys(raw).forEach(function (key) {
      var value = raw[key];
      if (value === null || value === undefined || value === '') return;
      var number = Number(value);
      if (!isNaN(number)) result[key] = number;
    });
    return result;
  }

  function normalizeState(raw) {
    var base = createEmptyState();
    if (!raw || typeof raw !== 'object') return base;

    if (raw.project && typeof raw.project === 'object') {
      Object.keys(base.project).forEach(function (key) {
        if (typeof raw.project[key] === 'string') base.project[key] = raw.project[key];
      });
    }

    base.tasks = normalizeStoredTasks(raw.tasks);

    if (raw.narrative && typeof raw.narrative === 'object') {
      NARRATIVE_MODES.forEach(function (mode) {
        base.narrative[mode] = normalizeNarrativeLines(raw.narrative[mode]);
      });
    }

    if (Array.isArray(raw.themes)) {
      base.themes = raw.themes.map(function (theme, index) {
        var keywords = [];
        if (Array.isArray(theme.keywords)) keywords = uniqueStrings(theme.keywords);
        else if (typeof theme.keywords === 'string') keywords = uniqueStrings(theme.keywords.split(','));
        return {
          id: String(theme.id || ('theme-' + (index + 1))),
          name: String(theme.name || ('Theme ' + (index + 1))),
          weight: Math.max(0, Math.min(100, Number(theme.weight) || 0)),
          keywords: keywords,
          score: theme.score === null || theme.score === undefined || theme.score === '' || isNaN(Number(theme.score)) ? null : Math.max(0, Math.min(10, Number(theme.score)))
        };
      });
    }
    base.themesSeeded = !!raw.themesSeeded;

    if (raw.scoring && raw.scoring.overrides && typeof raw.scoring.overrides === 'object') {
      var ov = raw.scoring.overrides;
      base.scoring.overrides.readinessOriginal = normalizeOverrides(ov.readinessOriginal);
      base.scoring.overrides.readinessPasteable = normalizeOverrides(ov.readinessPasteable);
      base.scoring.overrides.relatednessOriginal = normalizeOverrides(ov.relatednessOriginal);
      base.scoring.overrides.relatednessPasteable = normalizeOverrides(ov.relatednessPasteable);
      var iq = ov.investigationQuality;
      base.scoring.overrides.investigationQuality = iq === null || iq === undefined || iq === '' || isNaN(Number(iq)) ? null : Math.max(0, Math.min(100, Number(iq)));
    }

    if (raw.report && typeof raw.report === 'object') {
      ['unsupported', 'unclaimed', 'risks', 'recommendations'].forEach(function (key) {
        if (typeof raw.report[key] === 'string') base.report[key] = raw.report[key];
      });
      if (Array.isArray(raw.report.contradictions)) {
        base.report.contradictions = raw.report.contradictions.map(function (row) {
          return {
            location: String(row && row.location ? row.location : ''),
            says: String(row && row.says ? row.says : ''),
            checked: String(row && row.checked ? row.checked : ''),
            sourceShows: String(row && row.sourceShows ? row.sourceShows : ''),
            status: String(row && row.status ? row.status : '')
          };
        }).filter(function (row) { return row.location || row.says || row.sourceShows || row.status; });
      }
    }

    if (raw.evidence && typeof raw.evidence === 'object') {
      EVIDENCE_LINES.forEach(function (line) {
        if (typeof raw.evidence[line] === 'string') base.evidence[line] = raw.evidence[line];
      });
    }

    if (Array.isArray(raw.evidenceSources)) {
      base.evidenceSources = normalizeEvidenceSources(raw.evidenceSources);
    }

    if (typeof raw.updatedAt === 'string') base.updatedAt = raw.updatedAt;
    return base;
  }

  function signatureOf(value) {
    try {
      return JSON.stringify(value == null ? null : value);
    } catch (error) {
      return '';
    }
  }

  function buildSaveValue() {
    var payload = {
      schema: SCHEMA,
      version: VALUE_VERSION,
      project: {},
      tasks: state.tasks,
      narrative: state.narrative,
      themes: state.themes,
      themesSeeded: state.themesSeeded,
      scoring: { overrides: state.scoring.overrides },
      report: state.report,
      evidence: state.evidence,
      evidenceSources: state.evidenceSources,
      updatedAt: new Date().toISOString()
    };
    Object.keys(state.project).forEach(function (key) {
      payload.project[key] = state.project[key];
    });
    return payload;
  }

  /* ── Task export parsing ─────────────────────────── */

  function normalizeSprintBucket(rawTask, sprintName, parentId) {
    var task = normalizeTaskRow(rawTask);
    if (!task.sprint) task.sprint = sprintName || '';
    if (!task.parent && parentId) task.parent = parentId;
    return task;
  }

  function parseTaskExport(text) {
    var trimmed = String(text == null ? '' : text).trim();
    if (!trimmed) throw new Error('The task export is empty.');
    var raw;
    try {
      raw = JSON.parse(trimmed);
    } catch (error) {
      throw new Error('The task export is not valid JSON. ' + (error && error.message ? error.message : ''));
    }

    var buckets = [];
    var source = { project: '', reportDate: '', sprintRange: '', totalTasksField: 0 };

    if (Array.isArray(raw)) {
      buckets.push({ name: 'Tasks', tasks: raw });
    } else if (raw && Array.isArray(raw.sprints)) {
      source.project = raw.project ? String(raw.project) : '';
      source.reportDate = raw.report_date ? String(raw.report_date) : '';
      source.sprintRange = raw.sprint_range ? String(raw.sprint_range) : '';
      source.totalTasksField = Number(raw.total_tasks) || 0;
      raw.sprints.forEach(function (sprint) {
        buckets.push({
          name: sprint && sprint.name ? String(sprint.name) : '',
          tasks: sprint && Array.isArray(sprint.tasks) ? sprint.tasks : []
        });
      });
    } else if (raw && Array.isArray(raw.tasks)) {
      source.project = raw.project ? String(raw.project) : '';
      source.reportDate = raw.report_date ? String(raw.report_date) : '';
      source.sprintRange = raw.sprint_range ? String(raw.sprint_range) : '';
      source.totalTasksField = Number(raw.total_tasks) || raw.tasks.length;
      var grouped = {};
      var groupOrder = [];
      raw.tasks.forEach(function (task) {
        var sprintName = task && task.sprint ? String(task.sprint) : 'Tasks';
        if (!grouped[sprintName]) {
          grouped[sprintName] = [];
          groupOrder.push(sprintName);
        }
        grouped[sprintName].push(task);
      });
      groupOrder.forEach(function (sprintName) {
        buckets.push({ name: sprintName, tasks: grouped[sprintName] });
      });
    } else {
      throw new Error('Unrecognised task export. Use the sprint export JSON (sprints with tasks) or a flat task array.');
    }

    var seen = {};
    var flatTasks = [];
    var sprintMeta = [];

    buckets.forEach(function (bucket) {
      sprintMeta.push({ name: bucket.name });
      bucket.tasks.forEach(function (rawTask) {
        if (!rawTask || typeof rawTask !== 'object') return;
        var task = normalizeSprintBucket(rawTask, bucket.name, '');
        if (!task.id) return;
        if (!seen[task.id]) {
          seen[task.id] = true;
          flatTasks.push(task);
        }
        if (Array.isArray(rawTask.subtasks)) {
          rawTask.subtasks.forEach(function (rawSubtask) {
            if (!rawSubtask || typeof rawSubtask !== 'object') return;
            var subtask = normalizeSprintBucket(rawSubtask, bucket.name, task.id);
            if (!subtask.id || seen[subtask.id]) return;
            seen[subtask.id] = true;
            flatTasks.push(subtask);
          });
        }
      });
    });

    if (!flatTasks.length) {
      throw new Error('No tasks were found in the export.');
    }

    return {
      loadedAt: new Date().toISOString(),
      sourceName: '',
      project: source.project,
      reportDate: source.reportDate,
      sprintRange: source.sprintRange,
      totalTasksField: source.totalTasksField,
      sprints: sprintMeta,
      tasks: flatTasks
    };
  }

  /* ── Flexible task import: any JSON, Excel or CSV ── */

  var TASK_IMPORT_MAX_ROWS = 5000;
  var TASK_AI_MAX_INPUT_CHARS = 36000;
  var TASK_EXTRA_FIELD_MAX_COUNT = 20;
  var TASK_EXTRA_FIELD_VALUE_CHARS = 1000;
  var TASK_EXTRA_FIELD_TOTAL_CHARS = 3000;
  var TASK_AI_COLUMN_PREVIEW_ROWS = 26;
  var TASK_AI_COLUMN_PREVIEW_COLUMNS = 50;
  var TASK_AI_COLUMN_PREVIEW_CHARS = 28000;
  var TASK_AI_COLUMN_CELL_CHARS = 90;
  var TASK_AI_COLUMN_FIELD_ALIASES = {
    id: 'id', taskid: 'id', key: 'id', issuekey: 'id', ticket: 'id', ticketid: 'id', ref: 'id', reference: 'id', code: 'id', number: 'id', itemid: 'id',
    name: 'name', title: 'name', task: 'name', taskname: 'name', summary: 'name', subject: 'name', workitem: 'name', activity: 'name', activitytitle: 'name', deliverable: 'name',
    status: 'status', state: 'status', stage: 'status', workflowstatus: 'status', progress: 'status', completionstatus: 'status',
    description: 'description', detail: 'description', details: 'description', notes: 'description', note: 'description', body: 'description', comment: 'description', comments: 'description', workdetails: 'description', longnote: 'description',
    assignees: 'assignees', assignee: 'assignees', assignedto: 'assignees', owner: 'assignees', owners: 'assignees', developer: 'assignees', developers: 'assignees', resources: 'assignees', member: 'assignees', members: 'assignees', user: 'assignees', users: 'assignees', leadperson: 'assignees',
    created: 'created', createdat: 'created', createdon: 'created', date: 'created', taskdate: 'created', datacreated: 'created', datecreated: 'created', createddate: 'created', creationdate: 'created', start: 'created', starton: 'created', startdate: 'created', started: 'created', startedon: 'created', starteddate: 'created', opened: 'created', openedat: 'created', openedon: 'created', openeddate: 'created', opendate: 'created', dateopened: 'created', begin: 'created', begindate: 'created', introduceddate: 'created', reporteddate: 'created',
    done: 'done', datedone: 'done', completed: 'done', completedon: 'done', completedat: 'done', datecompleted: 'done', completeddate: 'done', completiondate: 'done', finished: 'done', finishedon: 'done', finishedat: 'done', finisheddate: 'done', datefinished: 'done', finishdate: 'done', closed: 'done', closedon: 'done', closedat: 'done', closeddate: 'done', dateclosed: 'done', closeon: 'done', end: 'done', endon: 'done', endedon: 'done', enddate: 'done', resolutiondate: 'done', resolveddate: 'done', resolvedon: 'done', due: 'done', duedate: 'done',
    timespent: 'timeSpent', time: 'timeSpent', hours: 'timeSpent', hourslogged: 'timeSpent', duration: 'timeSpent', effort: 'timeSpent', trackedtime: 'timeSpent', timetracked: 'timeSpent', timeestimate: 'timeSpent',
    sprint: 'sprint', sprintname: 'sprint', group: 'sprint', list: 'sprint', listname: 'sprint', epic: 'sprint', iteration: 'sprint', cycle: 'sprint', cyclelabel: 'sprint', milestone: 'sprint', project: 'sprint', phase: 'sprint', release: 'sprint', category: 'sprint', component: 'sprint', board: 'sprint',
    priority: 'priority', urgency: 'priority', importance: 'priority',
    tags: 'tags', tag: 'tags', labels: 'tags', label: 'tags',
    parent: 'parent', parentid: 'parent', parenttask: 'parent', parentkey: 'parent'
  };

  var TASK_FIELD_KEYS = {
    id: ['id', 'task id', 'taskid', 'key', 'issue key', 'issuekey', 'ticket', 'ticket id', 'ticketid', 'number', 'no', 'ref', 'reference', 'uid', 'code', 'item id', 'itemid'],
    name: ['name', 'title', 'task', 'task name', 'taskname', 'summary', 'subject', 'issue', 'issue title', 'issue summary', 'work item', 'activity', 'item', 'item name', 'deliverable'],
    status: ['status', 'state', 'stage', 'column', 'status name', 'statusname', 'workflow status', 'progress', 'completion status'],
    description: ['description', 'details', 'notes', 'note', 'body', 'content', 'comment', 'comments', 'description text', 'work details', 'details of work', 'task description', 'task details', 'work description', 'desc'],
    assignees: ['assignees', 'assignee', 'assigned to', 'assignedto', 'owner', 'owners', 'responsible', 'developer', 'developers', 'resources', 'team member', 'team members', 'member', 'members', 'user', 'users', 'assignee name', 'assigneename'],
    created: ['created', 'created at', 'createdat', 'date created', 'datecreated', 'start date', 'startdate', 'start', 'opened', 'opened at', 'openedat', 'created date', 'creation date', 'date'],
    done: ['done', 'completed', 'completed at', 'completedat', 'date done', 'datedone', 'closed', 'closed at', 'closedat', 'date completed', 'completion date', 'finished', 'finished at', 'finishedat', 'end date', 'enddate', 'resolution date', 'resolutiondate', 'resolved', 'resolved at', 'resolvedat', 'due date', 'duedate', 'date closed', 'dateclosed'],
    timeSpent: ['time spent', 'timespent', 'time tracked', 'timetracked', 'tracked time', 'trackedtime', 'hours', 'duration', 'effort', 'time estimate', 'timeestimate', 'time', 'spent time', 'total time', 'billable hours', 'billablehours'],
    sprint: ['sprint', 'sprint name', 'sprintname', 'list', 'list name', 'listname', 'project', 'project name', 'projectname', 'epic', 'epic name', 'milestone', 'iteration', 'cycle', 'group', 'category', 'phase', 'release', 'component', 'board', 'board name', 'boardname'],
    priority: ['priority', 'priority name', 'priorityname', 'urgency', 'importance'],
    tags: ['tags', 'labels', 'label', 'tag', 'tag names', 'tagnames'],
    parent: ['parent', 'parent id', 'parentid', 'parent task', 'parenttask', 'parent key'],
    subtasks: ['subtasks', 'sub tasks', 'subtasks list', 'children', 'child tasks', 'childtasks', 'child task', 'sub issues', 'subissues']
  };

  var TASK_SKIP_RECURSE_KEYS = /^(tags|labels|assignees|watchers|waiters|voters|votes|reactions|comments|attachments|members|users|subscribers|followers|participants|statuses|custom_fields|customfields|permissions|columns|spaces|folders|checklists|subtasks|sub_tasks)$/i;
  var TASK_CONTAINER_PATH_KEYS = /^(lists|sprints|boards|projects|folders|groups|milestones|epics|iterations|cycles|statuses)$/i;
  var TASK_COLUMN_ALIAS_LOOKUP = null;

  function mergedTaskSource(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return raw;
    if (!raw.fields || typeof raw.fields !== 'object' || Array.isArray(raw.fields)) return raw;
    var merged = {};
    Object.keys(raw).forEach(function (key) { merged[key] = raw[key]; });
    Object.keys(raw.fields).forEach(function (key) { if (merged[key] === undefined) merged[key] = raw.fields[key]; });
    return merged;
  }

  function normalizeObjectKey(key) {
    return String(key || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
  }

  function lowerKeyMap(object) {
    var map = {};
    if (!object || typeof object !== 'object') return map;
    Object.keys(object).forEach(function (key) {
      var normalized = normalizeObjectKey(key);
      if (map[normalized] === undefined) map[normalized] = key;
    });
    return map;
  }

  function valueByKeys(object, keyMap, candidateKeys) {
    if (!object || typeof object !== 'object') return '';
    var map = keyMap || lowerKeyMap(object);
    for (var index = 0; index < candidateKeys.length; index += 1) {
      var actualKey = map[normalizeObjectKey(candidateKeys[index])];
      if (actualKey === undefined) continue;
      var value = object[actualKey];
      if (value !== undefined && value !== null && value !== '') return value;
    }
    return '';
  }

  function scalarText(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value.trim();
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    if (typeof value === 'object') {
      var nested = value.name || value.title || value.value || value.label || value.text || value.status || value.summary || '';
      return typeof nested === 'string' || typeof nested === 'number' ? String(nested).trim() : '';
    }
    return '';
  }

  function normalizeColumnKey(value) {
    return String(value || '').toLowerCase().replace(/[_-]+/g, ' ').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function assigneeNamesFromValue(value) {
    if (value === null || value === undefined || value === '') return [];
    var rawList;
    if (Array.isArray(value)) rawList = value;
    else if (typeof value === 'object') rawList = [value];
    else rawList = String(value).split(/[;,]/);
    var names = [];
    rawList.forEach(function (entry) {
      var name = '';
      if (typeof entry === 'string') name = entry.trim();
      else if (entry && typeof entry === 'object') {
        name = String(entry.displayName || entry.display_name || entry.name || entry.username || entry.userName || entry.emailAddress || entry.email || (entry.user && (entry.user.name || entry.user.username)) || '').trim();
      }
      if (name) names.push(name);
    });
    return uniqueStrings(names);
  }

  function tagValuesFromValue(value) {
    if (value === null || value === undefined || value === '') return [];
    var rawList = Array.isArray(value) ? value : (typeof value === 'string' ? value.split(/[;,]/) : [value]);
    var tags = [];
    rawList.forEach(function (entry) {
      var tag = '';
      if (typeof entry === 'string') tag = entry.trim();
      else if (entry && typeof entry === 'object') tag = scalarText(entry.name || entry.label || entry.value || '');
      else if (entry !== null && entry !== undefined) tag = String(entry).trim();
      if (tag) tags.push(tag);
    });
    return uniqueStrings(tags).slice(0, 20);
  }

  function excelSerialToIso(serial) {
    var days = Math.floor(Number(serial));
    if (!isFinite(days) || days < 61) return '';
    var utcMs = Math.round((days - 25569) * 86400 * 1000);
    var date = new Date(utcMs);
    if (isNaN(date.getTime())) return '';
    return date.getUTCFullYear() + '-' + pad2(date.getUTCMonth() + 1) + '-' + pad2(date.getUTCDate());
  }

  var DATE_MONTH_NAME_NUMBERS = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6,
    jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9, oct: 10, october: 10,
    nov: 11, november: 11, dec: 12, december: 12,
    ocak: 1, oca: 1, subat: 2, sub: 2, mart: 3, nisan: 4, nis: 4, mayis: 5, haziran: 6, haz: 6,
    temmuz: 7, tem: 7, agustos: 8, agu: 8, eylul: 9, eyl: 9, ekim: 10, eki: 10, kasim: 11, kas: 11, aralik: 12, ara: 12
  };

  function normalizeMonthName(rawName) {
    var key = String(rawName || '').toLowerCase().replace(/\./g, '').trim();
    key = key
      .replace(/\u0131/g, 'i')
      .replace(/\u0130/g, 'i')
      .replace(/\u015f/g, 's')
      .replace(/\u011f/g, 'g')
      .replace(/\u00fc/g, 'u')
      .replace(/\u00f6/g, 'o')
      .replace(/\u00e7/g, 'c');
    if (key.normalize) key = key.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
    return key;
  }

  function monthNumberFromName(rawName) {
    var key = normalizeMonthName(rawName);
    return DATE_MONTH_NAME_NUMBERS[key] || 0;
  }

  function normalizeShortYear(yearValue) {
    var year = Number(yearValue);
    if (!isFinite(year)) return 0;
    if (year < 100) year += year < 70 ? 2000 : 1900;
    return year;
  }

  function buildValidatedDateIso(yearValue, monthValue, dayValue) {
    var year = normalizeShortYear(yearValue);
    var month = Number(monthValue);
    var day = Number(dayValue);
    if (!year || !month || !day || month < 1 || month > 12 || day < 1 || day > 31) return '';
    var iso = ('0000' + year).slice(-4) + '-' + pad2(month) + '-' + pad2(day);
    return validIsoDate(iso) ? iso : '';
  }

  function resolveDayMonthDateIso(firstValue, secondValue, yearValue, preferredDateOrder) {
    var first = Number(firstValue);
    var second = Number(secondValue);
    var year = normalizeShortYear(yearValue);
    var dayFirstIso = buildValidatedDateIso(year, second, first);
    var monthFirstIso = buildValidatedDateIso(year, first, second);
    if (!dayFirstIso && !monthFirstIso) return '';
    if (!monthFirstIso) return dayFirstIso;
    if (!dayFirstIso) return monthFirstIso;
    if (preferredDateOrder === 'dmy') return dayFirstIso;
    if (preferredDateOrder === 'mdy') return monthFirstIso;
    var period = claimPeriodInfo();
    if (period.configured) {
      var dayFirstInside = dayFirstIso >= period.start && dayFirstIso <= period.end;
      var monthFirstInside = monthFirstIso >= period.start && monthFirstIso <= period.end;
      if (dayFirstInside && !monthFirstInside) return dayFirstIso;
      if (monthFirstInside && !dayFirstInside) return monthFirstIso;
    }
    return monthFirstIso;
  }

  function inferDateOrderFromColumnValues(rawValues) {
    var dayFirstSignals = 0;
    var monthFirstSignals = 0;
    var ambiguousDates = [];
    (rawValues || []).slice(0, 400).forEach(function (value) {
      if (value === null || value === undefined || value === '') return;
      if (typeof value === 'number') return;
      var text = String(value).trim();
      var numericMatch = text.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})(?:[T\s].*)?$/);
      if (!numericMatch) return;
      var first = Number(numericMatch[1]);
      var second = Number(numericMatch[2]);
      var year = normalizeShortYear(numericMatch[3]);
      var dayFirstIso = buildValidatedDateIso(year, second, first);
      var monthFirstIso = buildValidatedDateIso(year, first, second);
      if (dayFirstIso && !monthFirstIso) dayFirstSignals += 1;
      else if (monthFirstIso && !dayFirstIso) monthFirstSignals += 1;
      else if (dayFirstIso && monthFirstIso) ambiguousDates.push({ dayFirstIso: dayFirstIso, monthFirstIso: monthFirstIso });
    });
    if (dayFirstSignals && !monthFirstSignals) return 'dmy';
    if (monthFirstSignals && !dayFirstSignals) return 'mdy';
    if (ambiguousDates.length) {
      var period = claimPeriodInfo();
      if (period.configured) {
        var dayFirstInside = 0;
        var monthFirstInside = 0;
        ambiguousDates.forEach(function (pair) {
          if (pair.dayFirstIso >= period.start && pair.dayFirstIso <= period.end) dayFirstInside += 1;
          if (pair.monthFirstIso >= period.start && pair.monthFirstIso <= period.end) monthFirstInside += 1;
        });
        if (dayFirstInside > monthFirstInside) return 'dmy';
        if (monthFirstInside > dayFirstInside) return 'mdy';
      }
    }
    return '';
  }

  function dateFieldToIso(value, preferredDateOrder) {
    if (value === null || value === undefined || value === '') return '';
    if (typeof value === 'number' && isFinite(value)) {
      if (value >= 20000 && value <= 80000) {
        var serialIso = excelSerialToIso(value);
        if (serialIso) return serialIso;
      }
      var epochMs = value > 100000000000 ? value : value * 1000;
      var epochDate = new Date(epochMs);
      if (!isNaN(epochDate.getTime())) return epochDate.getUTCFullYear() + '-' + pad2(epochDate.getUTCMonth() + 1) + '-' + pad2(epochDate.getUTCDate());
      return '';
    }
    if (Object.prototype.toString.call(value) === '[object Date]') {
      return isNaN(value.getTime()) ? '' : isoDateFromDate(value);
    }
    if (typeof value === 'object') {
      var nestedValue = value.date || value.iso || value.timestamp || value.value || value.created_at || value.date_done || '';
      return nestedValue ? dateFieldToIso(nestedValue, preferredDateOrder) : '';
    }
    var text = String(value).trim().replace(/^["']|["']$/g, '');
    if (!text) return '';
    if (/^\d{10,13}$/.test(text)) return dateFieldToIso(Number(text), preferredDateOrder);
    if (/^\d{4,5}(?:[.,]\d+)?$/.test(text)) {
      var serialCandidate = Number(text.replace(',', '.'));
      if (serialCandidate >= 20000 && serialCandidate <= 80000) return excelSerialToIso(serialCandidate);
    }
    var compactIsoMatch = text.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (compactIsoMatch) return buildValidatedDateIso(compactIsoMatch[1], compactIsoMatch[2], compactIsoMatch[3]);
    var yearFirstMatch = text.match(/^(\d{4})[\/.\-](\d{1,2})[\/.\-](\d{1,2})(?:[T\s].*)?$/);
    if (yearFirstMatch) return buildValidatedDateIso(yearFirstMatch[1], yearFirstMatch[2], yearFirstMatch[3]);
    var embeddedIsoMatch = text.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (embeddedIsoMatch && validIsoDate(embeddedIsoMatch[0])) return embeddedIsoMatch[0];
    var dayMonthFirstMatch = text.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})(?:[T\s].*)?$/);
    if (dayMonthFirstMatch) return resolveDayMonthDateIso(dayMonthFirstMatch[1], dayMonthFirstMatch[2], dayMonthFirstMatch[3], preferredDateOrder);
    var monthDayNameMatch = text.match(/^([A-Za-z\u00C0-\u024F]+)\.?[\s./\-]+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+|[./\-]+)(\d{2,4})(?:\s+.*)?$/);
    if (monthDayNameMatch) {
      var monthDayNameMonth = monthNumberFromName(monthDayNameMatch[1]);
      if (monthDayNameMonth) return buildValidatedDateIso(monthDayNameMatch[3], monthDayNameMonth, monthDayNameMatch[2]);
    }
    var dayMonthNameMatch = text.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s.\/\-]+([A-Za-z\u00C0-\u024F]+)\.?[\s,\/\-]+(\d{2,4})(?:\s+.*)?$/);
    if (dayMonthNameMatch) {
      var dayNameMonth = monthNumberFromName(dayMonthNameMatch[2]);
      if (dayNameMonth) return buildValidatedDateIso(dayMonthNameMatch[3], dayNameMonth, dayMonthNameMatch[1]);
    }
    var yearMonthNameMatch = text.match(/^(\d{4})[\/.\-\s]+([A-Za-z\u00C0-\u024F]+)\.?[\/.\-\s]+(\d{1,2})(?:\s+.*)?$/);
    if (yearMonthNameMatch) {
      var yearNameMonth = monthNumberFromName(yearMonthNameMatch[2]);
      if (yearNameMonth) return buildValidatedDateIso(yearMonthNameMatch[1], yearNameMonth, yearMonthNameMatch[3]);
    }
    if (text.length > 5) {
      var parsedDate = new Date(text);
      if (!isNaN(parsedDate.getTime())) return isoDateFromDate(parsedDate);
    }
    return '';
  }

  function timeSpentValueToText(value) {
    if (value === null || value === undefined || value === '') return '';
    if (typeof value === 'string') {
      var trimmed = value.trim();
      if (/^\d+(\.\d+)?$/.test(trimmed)) return timeSpentValueToText(Number(trimmed));
      return trimmed.slice(0, 40);
    }
    if (typeof value === 'number' && isFinite(value)) {
      if (value <= 0) return '';
      if (value >= 60000) return formatDurationMinutes(Math.round(value / 60000));
      if (value < 1) return (Math.round(value * 24 * 100) / 100) + 'h';
      if (value < 24) return (Math.round(value * 100) / 100) + 'h';
      return Math.round(value) + 'm';
    }
    if (typeof value === 'object') {
      var nestedValue = value.value !== undefined ? value.value : (value.total !== undefined ? value.total : (value.spent !== undefined ? value.spent : (value.minutes !== undefined ? value.minutes : '')));
      return nestedValue === '' ? '' : timeSpentValueToText(nestedValue);
    }
    return '';
  }

  function taskObjectSignalScore(raw) {
    var source = mergedTaskSource(raw);
    if (!source || typeof source !== 'object' || Array.isArray(source)) return 0;
    var keyMap = lowerKeyMap(source);
    if (!valueByKeys(source, keyMap, TASK_FIELD_KEYS.name)) return 0;
    var score = 1;
    if (valueByKeys(source, keyMap, TASK_FIELD_KEYS.id)) score += 1;
    if (valueByKeys(source, keyMap, TASK_FIELD_KEYS.status)) score += 3;
    if (valueByKeys(source, keyMap, TASK_FIELD_KEYS.created)) score += 2;
    if (valueByKeys(source, keyMap, TASK_FIELD_KEYS.done)) score += 2;
    if (valueByKeys(source, keyMap, TASK_FIELD_KEYS.assignees)) score += 2;
    if (valueByKeys(source, keyMap, TASK_FIELD_KEYS.sprint)) score += 2;
    if (valueByKeys(source, keyMap, TASK_FIELD_KEYS.description)) score += 2;
    if (valueByKeys(source, keyMap, TASK_FIELD_KEYS.timeSpent)) score += 1;
    if (valueByKeys(source, keyMap, TASK_FIELD_KEYS.tags)) score += 1;
    if (valueByKeys(source, keyMap, TASK_FIELD_KEYS.subtasks)) score += 1;
    if (keyMap['email'] !== undefined || keyMap['emailaddress'] !== undefined || keyMap['email address'] !== undefined || keyMap['avatar'] !== undefined || keyMap['avatarurl'] !== undefined || keyMap['avatar url'] !== undefined) score -= 5;
    return score;
  }

  function containerNameOf(object) {
    if (!object || typeof object !== 'object' || Array.isArray(object)) return '';
    var keyMap = lowerKeyMap(object);
    return scalarText(valueByKeys(object, keyMap, ['name', 'title', 'list name', 'listname', 'sprint name', 'sprintname', 'board name', 'boardname', 'project name', 'projectname']));
  }

  function hasNestedContainerValue(object) {
    if (!object || typeof object !== 'object') return false;
    var keys = Object.keys(object);
    for (var index = 0; index < keys.length; index += 1) {
      var value = object[keys[index]];
      if (value && typeof value === 'object') return true;
    }
    return false;
  }

  function draftFromGenericObject(raw, fallbackSprint, depth) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    var source = mergedTaskSource(raw);
    var keyMap = lowerKeyMap(source);
    var nameValue = scalarText(valueByKeys(source, keyMap, TASK_FIELD_KEYS.name));
    var descriptionValue = cleanTaskDescription(scalarText(valueByKeys(source, keyMap, TASK_FIELD_KEYS.description)));
    if (!nameValue && descriptionValue) nameValue = truncate(descriptionValue.split('\n')[0].trim(), 120);
    if (!nameValue) return null;
    var idValue = scalarText(valueByKeys(source, keyMap, TASK_FIELD_KEYS.id));
    var statusValue = scalarText(valueByKeys(source, keyMap, TASK_FIELD_KEYS.status));
    var assigneesValue = valueByKeys(source, keyMap, TASK_FIELD_KEYS.assignees);
    var createdValue = valueByKeys(source, keyMap, TASK_FIELD_KEYS.created);
    var doneValue = valueByKeys(source, keyMap, TASK_FIELD_KEYS.done);
    var timeValue = valueByKeys(source, keyMap, TASK_FIELD_KEYS.timeSpent);
    var sprintValue = scalarText(valueByKeys(source, keyMap, TASK_FIELD_KEYS.sprint));
    var priorityValue = scalarText(valueByKeys(source, keyMap, TASK_FIELD_KEYS.priority));
    var tagsValue = valueByKeys(source, keyMap, TASK_FIELD_KEYS.tags);
    var parentValue = valueByKeys(source, keyMap, TASK_FIELD_KEYS.parent);
    var parentId = '';
    if (parentValue && typeof parentValue === 'object') parentId = scalarText(parentValue.id || parentValue.taskId || parentValue.key || parentValue.name || '');
    else parentId = scalarText(parentValue);
    var sprintName = (sprintValue || fallbackSprint || 'Tasks').replace(/\s+/g, ' ').trim() || 'Tasks';
    var draft = {
      id: idValue,
      name: nameValue.replace(/\s+/g, ' ').trim(),
      status: statusValue,
      description: descriptionValue.slice(0, 4000),
      assignees: assigneeNamesFromValue(assigneesValue),
      created: dateFieldToIso(createdValue),
      done: dateFieldToIso(doneValue),
      priority: priorityValue,
      tags: tagValuesFromValue(tagsValue),
      timeSpent: timeSpentValueToText(timeValue),
      sprint: sprintName,
      parent: parentId,
      subtasks: []
    };
    if ((depth || 0) < 4) {
      var rawSubtasks = valueByKeys(source, keyMap, TASK_FIELD_KEYS.subtasks);
      if (Array.isArray(rawSubtasks)) {
        rawSubtasks.forEach(function (subtask) {
          var subtaskDraft = draftFromGenericObject(subtask, sprintName, (depth || 0) + 1);
          if (subtaskDraft) draft.subtasks.push(subtaskDraft);
        });
      }
    }
    return draft;
  }

  function collectTaskArrayCandidates(root, found) {
    var nodeBudget = 30000;
    function visit(node, containerName, depth, allowNameOnly, pathKey) {
      if (!node || typeof node !== 'object' || depth > 14 || nodeBudget <= 0) return;
      nodeBudget -= 1;
      if (Array.isArray(node)) {
        var allowCandidate = !TASK_CONTAINER_PATH_KEYS.test(String(pathKey || ''));
        if (allowCandidate) {
          var qualified = [];
          node.forEach(function (item) {
            if (!item || typeof item !== 'object' || Array.isArray(item)) return;
            var source = mergedTaskSource(item);
            var hasName = !!valueByKeys(source, lowerKeyMap(source), TASK_FIELD_KEYS.name);
            if (!hasName) return;
            var score = taskObjectSignalScore(item);
            if (score >= 3) qualified.push({ item: item, score: score });
            else if (allowNameOnly && score >= 1 && !hasNestedContainerValue(item)) qualified.push({ item: item, score: score });
          });
          if (qualified.length && qualified.length >= Math.max(1, Math.ceil(node.length * 0.6))) {
            var totalScore = qualified.reduce(function (sum, entry) { return sum + entry.score; }, 0);
            found.push({
              items: qualified.map(function (entry) { return entry.item; }),
              containerName: containerName || '',
              avgScore: totalScore / qualified.length,
              count: qualified.length,
              allowNameOnly: !!allowNameOnly
            });
          }
        }
        node.forEach(function (item) {
          if (!item || typeof item !== 'object' || nodeBudget <= 0) return;
          if (Array.isArray(item)) { visit(item, containerName, depth + 1, false, pathKey); return; }
          visitObject(item, containerNameOf(item) || containerName, depth + 1);
        });
        return;
      }
      visitObject(node, containerName, depth);
    }
    function visitObject(object, containerName, depth) {
      if (!object || typeof object !== 'object' || Array.isArray(object) || depth > 14 || nodeBudget <= 0) return;
      nodeBudget -= 1;
      var nextContainer = containerNameOf(object) || containerName;
      Object.keys(object).forEach(function (key) {
        if (nodeBudget <= 0 || TASK_SKIP_RECURSE_KEYS.test(key)) return;
        var child = object[key];
        if (!child || typeof child !== 'object') return;
        if (Array.isArray(child)) visit(child, nextContainer, depth + 1, false, key);
        else visitObject(child, nextContainer, depth + 1);
      });
    }
    if (Array.isArray(root)) visit(root, '', 0, true, '');
    else visitObject(root, '', 0);
  }

  function finalizeImportedDrafts(drafts, options) {
    var opts = options || {};
    var maxTasks = opts.maxTasks || TASK_IMPORT_MAX_ROWS;
    var usedIds = {};
    var generatedIdCount = 0;
    var nextGeneratedId = 1;
    function reserveIds(list) {
      (list || []).forEach(function (draft) {
        if (!draft || !draft.id) return;
        usedIds[String(draft.id)] = true;
        if (draft.subtasks && draft.subtasks.length) reserveIds(draft.subtasks);
      });
    }
    function assignMissingIds(list) {
      (list || []).forEach(function (draft) {
        if (!draft) return;
        if (!draft.id) {
          while (usedIds[String(nextGeneratedId)]) nextGeneratedId += 1;
          draft.id = String(nextGeneratedId);
          usedIds[draft.id] = true;
          nextGeneratedId += 1;
          generatedIdCount += 1;
        }
        if (draft.subtasks && draft.subtasks.length) assignMissingIds(draft.subtasks);
      });
    }
    reserveIds(drafts);
    assignMissingIds(drafts);
    var seenIds = {};
    var flatTasks = [];
    var sprintSeen = {};
    var sprints = [];
    function addSprint(name) {
      var value = String(name || '').trim();
      if (!value || sprintSeen[value]) return;
      sprintSeen[value] = true;
      sprints.push({ name: value });
    }
    function flatten(list, parentId) {
      (list || []).forEach(function (draft) {
        if (!draft || flatTasks.length >= maxTasks) return;
        var normalized = normalizeTaskRow({
          id: draft.id,
          name: draft.name,
          status: draft.status,
          description: draft.description,
          assignees: draft.assignees,
          created: draft.created,
          done: draft.done,
          priority: draft.priority,
          tags: draft.tags,
          timeSpent: draft.timeSpent,
          sprint: draft.sprint || 'Tasks',
          parent: parentId || draft.parent || '',
          extraFields: draft.extraFields
        });
        if (!normalized.id || !normalized.name) return;
        if (seenIds[normalized.id]) return;
        seenIds[normalized.id] = true;
        addSprint(normalized.sprint);
        flatTasks.push(normalized);
        if (draft.subtasks && draft.subtasks.length) flatten(draft.subtasks, normalized.id);
      });
    }
    flatten(drafts, '');
    if (!flatTasks.length) return null;
    return {
      parsed: {
        loadedAt: new Date().toISOString(),
        sourceName: '',
        project: opts.project || '',
        reportDate: opts.reportDate && validIsoDate(opts.reportDate) ? opts.reportDate : '',
        sprintRange: opts.sprintRange || '',
        totalTasksField: Number(opts.totalTasksField) || 0,
        sprints: sprints,
        tasks: flatTasks
      },
      generatedIdCount: generatedIdCount
    };
  }

  function parseGenericJsonTaskList(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var candidates = [];
    collectTaskArrayCandidates(raw, candidates);
    if (!candidates.length) return null;
    candidates.sort(function (left, right) { return (right.avgScore - left.avgScore) || (right.count - left.count); });
    var best = candidates[0];
    if (best.avgScore < 3 && !best.allowNameOnly) return null;
    var chosen = candidates.filter(function (candidate) {
      if (best.allowNameOnly) return !!candidate.allowNameOnly;
      return !candidate.allowNameOnly && candidate.avgScore >= Math.max(3, best.avgScore * 0.85);
    });
    var drafts = [];
    chosen.forEach(function (candidate) {
      candidate.items.forEach(function (item) {
        if (drafts.length >= TASK_IMPORT_MAX_ROWS) return;
        var draft = draftFromGenericObject(item, candidate.containerName || 'Tasks', 0);
        if (draft) drafts.push(draft);
      });
    });
    if (!drafts.length) return null;
    var rootObject = Array.isArray(raw) ? null : raw;
    var sourceProject = '';
    var totalField = 0;
    if (rootObject) {
      var rootMap = lowerKeyMap(rootObject);
      sourceProject = scalarText(valueByKeys(rootObject, rootMap, ['project', 'project name', 'projectname', 'board', 'board name', 'boardname', 'workspace', 'workspace name', 'title']));
      totalField = Number(valueByKeys(rootObject, rootMap, ['total tasks', 'total_tasks', 'totaltasks', 'total'])) || 0;
    }
    var finalized = finalizeImportedDrafts(drafts, { project: sourceProject, totalTasksField: totalField });
    return finalized;
  }

  /* ── Task import from Excel, CSV and TSV text ────── */

  function taskFieldAliasLookup() {
    if (TASK_COLUMN_ALIAS_LOOKUP) return TASK_COLUMN_ALIAS_LOOKUP;
    var lookup = {};
    Object.keys(TASK_FIELD_KEYS).forEach(function (field) {
      if (field === 'subtasks') return;
      TASK_FIELD_KEYS[field].forEach(function (alias) {
        var key = normalizeColumnKey(alias);
        if (key && !lookup[key]) lookup[key] = field;
      });
    });
    lookup['row'] = 'id';
    lookup['row number'] = 'id';
    lookup['task number'] = 'id';
    TASK_COLUMN_ALIAS_LOOKUP = lookup;
    return lookup;
  }

  function countDelimitedCellsInLine(lineText, delimiter) {
    var inQuotes = false;
    var fieldHasContent = false;
    var cellCount = 1;
    for (var charIndex = 0; charIndex < lineText.length; charIndex += 1) {
      var lineCharacter = lineText.charAt(charIndex);
      if (inQuotes) {
        if (lineCharacter === '"') {
          if (lineText.charAt(charIndex + 1) === '"') { charIndex += 1; fieldHasContent = true; }
          else inQuotes = false;
        } else {
          fieldHasContent = true;
        }
      } else if (lineCharacter === '"' && !fieldHasContent) {
        inQuotes = true;
      } else if (lineCharacter === delimiter) {
        cellCount += 1;
        fieldHasContent = false;
      } else {
        fieldHasContent = true;
      }
    }
    return cellCount;
  }

  function detectTableDelimiter(text) {
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').filter(function (line) {
      return line.trim() !== '';
    }).slice(0, 12);
    if (!lines.length) return '\t';
    var candidates = ['\t', ',', ';'];
    var bestCandidate = null;
    candidates.forEach(function (delimiter) {
      var cellCounts = lines.map(function (line) { return countDelimitedCellsInLine(line, delimiter); });
      var countFrequency = {};
      cellCounts.forEach(function (cellCount) { countFrequency[cellCount] = (countFrequency[cellCount] || 0) + 1; });
      var dominantCellCount = 0;
      var dominantLineCount = 0;
      Object.keys(countFrequency).forEach(function (cellCountKey) {
        var lineCount = countFrequency[cellCountKey];
        if (lineCount > dominantLineCount) {
          dominantLineCount = lineCount;
          dominantCellCount = Number(cellCountKey);
        }
      });
      var candidate = {
        delimiter: delimiter,
        dominantCellCount: dominantCellCount,
        dominantLineCount: dominantLineCount,
        headerMatches: cellCounts[0] === dominantCellCount,
        consistent: dominantCellCount >= 2 && dominantLineCount >= Math.max(2, Math.ceil(lines.length * 0.7))
      };
      if (!bestCandidate ||
          (candidate.consistent && !bestCandidate.consistent) ||
          (candidate.consistent === bestCandidate.consistent && candidate.headerMatches && !bestCandidate.headerMatches) ||
          (candidate.consistent === bestCandidate.consistent && candidate.headerMatches === bestCandidate.headerMatches && candidate.dominantLineCount > bestCandidate.dominantLineCount)) {
        bestCandidate = candidate;
      }
    });
    if (bestCandidate && bestCandidate.consistent) return bestCandidate.delimiter;
    var tabs = 0;
    var commas = 0;
    var semicolons = 0;
    lines.forEach(function (line) {
      for (var index = 0; index < line.length; index += 1) {
        var character = line.charAt(index);
        if (character === '\t') tabs += 1;
        else if (character === ',') commas += 1;
        else if (character === ';') semicolons += 1;
      }
    });
    if (tabs > 0 && tabs >= commas && tabs >= semicolons) return '\t';
    if (commas >= semicolons && commas > 0) return ',';
    if (semicolons > 0) return ';';
    return '\t';
  }

  function parseDelimitedText(text, delimiter) {
    var source = String(text || '').replace(/\r\n?/g, '\n');
    var separator = delimiter || detectTableDelimiter(source);
    var rows = [];
    var row = [];
    var fieldText = '';
    var inQuotes = false;
    function pushRow() {
      if (row.some(function (cell) { return String(cell).trim() !== ''; })) rows.push(row);
      row = [];
    }
    for (var index = 0; index < source.length; index += 1) {
      var character = source.charAt(index);
      if (inQuotes) {
        if (character === '"') {
          if (source.charAt(index + 1) === '"') { fieldText += '"'; index += 1; }
          else inQuotes = false;
        } else {
          fieldText += character;
        }
      } else if (character === '"' && fieldText === '') {
        inQuotes = true;
      } else if (character === separator) {
        row.push(fieldText);
        fieldText = '';
      } else if (character === '\n') {
        row.push(fieldText);
        fieldText = '';
        pushRow();
      } else {
        fieldText += character;
      }
    }
    if (fieldText !== '' || row.length) {
      row.push(fieldText);
      pushRow();
    }
    return rows;
  }

  function mapTableHeader(row) {
    var lookup = taskFieldAliasLookup();
    var columns = {};
    var matched = 0;
    (row || []).forEach(function (cell, columnIndex) {
      var key = normalizeColumnKey(cell);
      if (!key) return;
      var field = lookup[key];
      if (!field || columns[field] !== undefined) return;
      columns[field] = columnIndex;
      matched += 1;
    });
    return { columns: columns, matchCount: matched, hasName: columns.name !== undefined };
  }

  function extractTaskListFromTableRows(rows, fallbackSprint, sheetName) {
    if (!rows || !rows.length) return null;
    var bestHeader = null;
    var bestHeaderIndex = -1;
    var inspectionLimit = Math.min(rows.length, 15);
    for (var rowIndex = 0; rowIndex < inspectionLimit; rowIndex += 1) {
      var mapping = mapTableHeader(rows[rowIndex]);
      if (!mapping.hasName) continue;
      if (mapping.matchCount < 2 && rows.length <= rowIndex + 1) continue;
      if (!bestHeader || mapping.matchCount > bestHeader.matchCount) {
        bestHeader = mapping;
        bestHeaderIndex = rowIndex;
      }
    }
    if (!bestHeader) return null;
    var columns = bestHeader.columns;
    var headerNameKey = normalizeColumnKey(rows[bestHeaderIndex][columns.name]);
    var drafts = [];
    var truncated = false;
    var createdRawValues = [];
    var doneRawValues = [];
    if (columns.created !== undefined || columns.done !== undefined) {
      for (var dateScanIndex = bestHeaderIndex + 1; dateScanIndex < rows.length; dateScanIndex += 1) {
        var dateScanRow = rows[dateScanIndex] || [];
        if (columns.created !== undefined) createdRawValues.push(dateScanRow[columns.created]);
        if (columns.done !== undefined) doneRawValues.push(dateScanRow[columns.done]);
      }
    }
    var createdDateOrder = inferDateOrderFromColumnValues(createdRawValues);
    var doneDateOrder = inferDateOrderFromColumnValues(doneRawValues);
    for (var dataIndex = bestHeaderIndex + 1; dataIndex < rows.length; dataIndex += 1) {
      if (drafts.length >= TASK_IMPORT_MAX_ROWS) { truncated = true; break; }
      var row = rows[dataIndex] || [];
      var values = {};
      Object.keys(columns).forEach(function (field) { values[field] = row[columns[field]]; });
      var name = scalarText(values.name);
      if (!name) continue;
      if (normalizeColumnKey(name) === headerNameKey) continue;
      if (/^(total|totals|grand total|subtotal|sum|average|avg)\b/i.test(name)) continue;
      drafts.push({
        id: scalarText(values.id).replace(/^#\s*/, ''),
        name: name.replace(/\s+/g, ' ').trim(),
        status: scalarText(values.status),
        description: cleanTaskDescription(scalarText(values.description)).slice(0, 4000),
        assignees: assigneeNamesFromValue(values.assignees),
        created: dateFieldToIso(values.created, createdDateOrder),
        done: dateFieldToIso(values.done, doneDateOrder),
        priority: scalarText(values.priority),
        tags: tagValuesFromValue(values.tags),
        timeSpent: timeSpentValueToText(values.timeSpent),
        sprint: scalarText(values.sprint) || fallbackSprint || 'Tasks',
        parent: scalarText(values.parent),
        extraFields: collectUnmappedTaskRowFields(row, rows[bestHeaderIndex], columns),
        subtasks: []
      });
    }
    if (!drafts.length) return null;
    var finalized = finalizeImportedDrafts(drafts, {});
    if (!finalized) return null;
    return {
      parsed: finalized.parsed,
      generatedIdCount: finalized.generatedIdCount,
      truncated: truncated,
      sheetName: sheetName || '',
      headerRowIndex: bestHeaderIndex
    };
  }

  function extractTaskListFromTableText(text, fallbackSprint) {
    var source = String(text || '').replace(/\r\n?/g, '\n').trim();
    if (!source) return null;
    var rows = parseDelimitedText(source);
    if (!rows.length) return null;
    return extractTaskListFromTableRows(rows, fallbackSprint || 'Tasks', '');
  }

  /* ── Task import from .xlsx workbooks (browser reader) ── */

  function rowsToPlainText(rows, maxRows) {
    var limit = Math.min((rows || []).length, maxRows || 400);
    var lines = [];
    for (var rowIndex = 0; rowIndex < limit; rowIndex += 1) {
      lines.push((rows[rowIndex] || []).map(function (cell) {
        var text = String(cell == null ? '' : cell).replace(/\s+/g, ' ').trim();
        return /[\t\n"]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
      }).join('\t'));
    }
    return lines.join('\n');
  }

  function workbookSheetsToText(sheets) {
    return (sheets || []).slice(0, 6).map(function (sheet) {
      return '### SHEET: ' + (sheet.name || 'Sheet') + '\n' + rowsToPlainText(sheet.rows, 400);
    }).join('\n\n');
  }

  function columnIndexFromCellReference(reference) {
    var match = String(reference || '').match(/^([A-Z]+)/i);
    if (!match) return -1;
    var letters = match[1].toUpperCase();
    var index = 0;
    for (var letterIndex = 0; letterIndex < letters.length; letterIndex += 1) index = index * 26 + (letters.charCodeAt(letterIndex) - 64);
    return index - 1;
  }

  function xmlElementsByLocalName(root, localName) {
    if (!root) return [];
    if (root.getElementsByTagNameNS) {
      var namespaced = root.getElementsByTagNameNS('*', localName);
      if (namespaced && namespaced.length) return namespaced;
    }
    return root.getElementsByTagName ? root.getElementsByTagName(localName) : [];
  }

  function normalizeZipTargetPath(target) {
    var value = String(target || '').replace(/\\/g, '/');
    if (value.charAt(0) === '/') return value.slice(1);
    if (value.indexOf('xl/') === 0) return value;
    return 'xl/' + value.replace(/^\.\//, '');
  }

  function parseXlsxSheetRows(sheetXml, sharedStrings) {
    if (!sheetXml) return [];
    var doc = new DOMParser().parseFromString(sheetXml, 'text/xml');
    var rowNodes = xmlElementsByLocalName(doc, 'row');
    var rows = [];
    for (var rowIndex = 0; rowIndex < rowNodes.length && rows.length < TASK_IMPORT_MAX_ROWS; rowIndex += 1) {
      var rowNode = rowNodes[rowIndex];
      var cells = [];
      var sequentialColumn = 0;
      var cellNodes = xmlElementsByLocalName(rowNode, 'c');
      for (var cellIndex = 0; cellIndex < cellNodes.length && cells.length < 120; cellIndex += 1) {
        var cellNode = cellNodes[cellIndex];
        var reference = cellNode.getAttribute('r') || '';
        var columnIndex = columnIndexFromCellReference(reference);
        if (columnIndex < 0) columnIndex = sequentialColumn;
        sequentialColumn = columnIndex + 1;
        var cellType = cellNode.getAttribute('t') || '';
        var valueText = '';
        if (cellType === 's') {
          var sharedValueNode = xmlElementsByLocalName(cellNode, 'v')[0];
          var sharedIndex = sharedValueNode ? parseInt(sharedValueNode.textContent, 10) : -1;
          valueText = sharedIndex >= 0 && sharedIndex < sharedStrings.length ? sharedStrings[sharedIndex] : '';
        } else if (cellType === 'inlineStr') {
          var inlineNodes = xmlElementsByLocalName(cellNode, 't');
          for (var inlineIndex = 0; inlineIndex < inlineNodes.length; inlineIndex += 1) valueText += inlineNodes[inlineIndex].textContent || '';
        } else {
          var rawValueNode = xmlElementsByLocalName(cellNode, 'v')[0];
          valueText = rawValueNode ? (rawValueNode.textContent || '') : '';
          if (cellType === 'b') valueText = valueText === '1' ? 'TRUE' : 'FALSE';
        }
        while (cells.length <= columnIndex) cells.push('');
        cells[columnIndex] = valueText;
      }
      if (cells.length) rows.push(cells);
    }
    return rows;
  }

  function parseXlsxWorkbookSheets(arrayBuffer) {
    if (typeof DOMParser === 'undefined') return Promise.reject(new Error('This browser cannot parse the Excel workbook.'));
    var entries = readZipEntries(arrayBuffer);
    var entryByName = {};
    entries.forEach(function (entry) { entryByName[entry.name] = entry; });
    function readEntryText(entryName) {
      var entry = entryByName[entryName];
      if (!entry) return Promise.resolve('');
      return extractZipEntryBytes(arrayBuffer, entry).then(function (bytes) { return decodeUtf8Bytes(bytes); });
    }
    return Promise.all([
      readEntryText('xl/workbook.xml'),
      readEntryText('xl/_rels/workbook.xml.rels'),
      readEntryText('xl/sharedStrings.xml')
    ]).then(function (parts) {
      var workbookXml = parts[0];
      var relsXml = parts[1];
      var sharedXml = parts[2];
      var sharedStrings = [];
      if (sharedXml) {
        var sharedDoc = new DOMParser().parseFromString(sharedXml, 'text/xml');
        var sharedNodes = xmlElementsByLocalName(sharedDoc, 'si');
        for (var sharedIndex = 0; sharedIndex < sharedNodes.length; sharedIndex += 1) {
          var textNodes = xmlElementsByLocalName(sharedNodes[sharedIndex], 't');
          var joinedText = '';
          for (var textIndex = 0; textIndex < textNodes.length; textIndex += 1) joinedText += textNodes[textIndex].textContent || '';
          sharedStrings.push(joinedText);
        }
      }
      var relTargets = {};
      if (relsXml) {
        var relsDoc = new DOMParser().parseFromString(relsXml, 'text/xml');
        var relNodes = xmlElementsByLocalName(relsDoc, 'Relationship');
        for (var relIndex = 0; relIndex < relNodes.length; relIndex += 1) {
          var relId = relNodes[relIndex].getAttribute('Id') || relNodes[relIndex].getAttribute('id') || '';
          var target = relNodes[relIndex].getAttribute('Target') || '';
          if (relId && target) relTargets[relId] = normalizeZipTargetPath(target);
        }
      }
      var sheetDefinitions = [];
      if (workbookXml) {
        var workbookDoc = new DOMParser().parseFromString(workbookXml, 'text/xml');
        var sheetNodes = xmlElementsByLocalName(workbookDoc, 'sheet');
        for (var sheetIndex = 0; sheetIndex < sheetNodes.length; sheetIndex += 1) {
          var sheetNode = sheetNodes[sheetIndex];
          var sheetName = sheetNode.getAttribute('name') || ('Sheet ' + (sheetIndex + 1));
          var relationshipId = sheetNode.getAttribute('r:id') || sheetNode.getAttribute('id') || '';
          var sheetPath = relTargets[relationshipId] || '';
          if (!sheetPath) continue;
          sheetDefinitions.push({ name: sheetName, path: sheetPath });
        }
      }
      if (!sheetDefinitions.length) {
        entries.filter(function (entry) { return /^xl\/worksheets\/sheet\d+\.xml$/i.test(entry.name); })
          .sort(function (left, right) { return left.name.localeCompare(right.name); })
          .forEach(function (entry, index) { sheetDefinitions.push({ name: 'Sheet ' + (index + 1), path: entry.name }); });
      }
      sheetDefinitions = sheetDefinitions.slice(0, 8);
      return Promise.all(sheetDefinitions.map(function (definition) {
        return readEntryText(definition.path).then(function (sheetXml) {
          return { name: definition.name, rows: parseXlsxSheetRows(sheetXml, sharedStrings) };
        });
      }));
    });
  }

  function extractTaskListFromWorkbookSheets(sheets) {
    var best = null;
    (sheets || []).forEach(function (sheet) {
      var result = extractTaskListFromTableRows(sheet.rows, sheet.name || 'Tasks', sheet.name || '');
      if (!result) return;
      if (!best || result.parsed.tasks.length > best.parsed.tasks.length) best = result;
    });
    return best;
  }

  function taskTableFilledCellCount(row) {
    var filledCount = 0;
    (row || []).forEach(function (cell) {
      if (String(cell == null ? '' : cell).trim() !== '') filledCount += 1;
    });
    return filledCount;
  }

  function likelyDelimitedTaskTableRows(rows) {
    if (!rows || rows.length < 2) return null;
    var sampleRows = rows.slice(0, 12);
    var countFrequency = {};
    var multiColumnRowCount = 0;
    sampleRows.forEach(function (row) {
      var filledCells = taskTableFilledCellCount(row);
      if (filledCells < 2) return;
      multiColumnRowCount += 1;
      countFrequency[filledCells] = (countFrequency[filledCells] || 0) + 1;
    });
    if (multiColumnRowCount < 2) return null;
    var dominantCount = 0;
    Object.keys(countFrequency).forEach(function (countKey) {
      if (countFrequency[countKey] > dominantCount) dominantCount = countFrequency[countKey];
    });
    if (dominantCount < 2 || dominantCount / multiColumnRowCount < 0.7) return null;
    return rows;
  }

  function normalizeAiTaskFieldName(rawFieldName) {
    var fieldKey = String(rawFieldName || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
    return TASK_AI_COLUMN_FIELD_ALIASES[fieldKey] || '';
  }

  function taskSheetPreviewText(sheet, sheetIndex, remainingChars) {
    var rows = sheet && Array.isArray(sheet.rows) ? sheet.rows : [];
    var maximumColumns = 0;
    rows.forEach(function (row) {
      if (Array.isArray(row) && row.length > maximumColumns) maximumColumns = row.length;
    });
    maximumColumns = Math.min(maximumColumns, TASK_AI_COLUMN_PREVIEW_COLUMNS);
    var sheetName = String(sheet && sheet.name ? sheet.name : ('Sheet ' + (sheetIndex + 1)));
    var lines = ['SHEET ' + (sheetIndex + 1) + ': "' + sheetName + '" (rows ' + rows.length + ', columns ' + maximumColumns + ')'];
    var usedChars = lines[0].length;
    var rowLimit = Math.min(rows.length, TASK_AI_COLUMN_PREVIEW_ROWS);
    for (var rowIndex = 0; rowIndex < rowLimit; rowIndex += 1) {
      var row = Array.isArray(rows[rowIndex]) ? rows[rowIndex] : [];
      var cellParts = [];
      for (var columnIndex = 0; columnIndex < maximumColumns; columnIndex += 1) {
        var rawCell = String(row[columnIndex] == null ? '' : row[columnIndex]).replace(/\s+/g, ' ').trim();
        cellParts.push('[' + (columnIndex + 1) + '] ' + (rawCell ? truncate(rawCell, TASK_AI_COLUMN_CELL_CHARS) : '""'));
      }
      var line = 'Row ' + (rowIndex + 1) + ': ' + cellParts.join(' | ');
      if (line.length > 1400) line = line.slice(0, 1400) + '...';
      if (usedChars + line.length + 1 > remainingChars) {
        lines.push('... (preview truncated)');
        break;
      }
      lines.push(line);
      usedChars += line.length + 1;
    }
    if (rows.length > rowLimit && usedChars + 40 <= remainingChars) {
      lines.push('... (' + (rows.length - rowLimit) + ' more rows not shown)');
    }
    return { text: lines.join('\n'), usedChars: usedChars + lines.length };
  }

  function buildTaskColumnMappingPrompt(sheets, sourceName, formatLabel) {
    var previewBlocks = [];
    var usedChars = 0;
    (sheets || []).slice(0, 8).forEach(function (sheet, sheetIndex) {
      if (usedChars >= TASK_AI_COLUMN_PREVIEW_CHARS) return;
      var preview = taskSheetPreviewText(sheet, sheetIndex, TASK_AI_COLUMN_PREVIEW_CHARS - usedChars);
      previewBlocks.push(preview.text);
      usedChars += preview.usedChars + 2;
    });
    var previewText = previewBlocks.join('\n\n') || '(no sheet rows)';
    return [
      'You are a spreadsheet column analyst for an SR&ED claim preparation tool.',
      'The uploaded ' + (formatLabel || 'file') + ' (' + (sourceName || 'upload') + ') lists project work, but its column headers do not match the tool aliases.',
      'Identify the task table or tables and explain which column holds each task field. Do not extract the task rows; return only the column mapping.',
      'Return ONLY a JSON object with this exact shape: {"tables":[{"sheet":"Sheet name","headerRow":2,"columns":{"id":1,"name":2,"status":3,"description":4,"assignees":5,"created":6,"done":7,"timeSpent":8,"sprint":9,"priority":10,"tags":11,"parent":12}}]}',
      '',
      'RULES:',
      '- sheet is the exact sheet name or 1-based sheet number.',
      '- headerRow is the 1-based row number that contains the column headers.',
      '- Column numbers are 1-based (column A = 1, column B = 2). Use null when a field has no column.',
      '- name is required: map it to the column that holds the task or work-item title, not the longer description.',
      '- description is the longer detail column. status, assignees, created, done, timeSpent, sprint, id, priority, tags and parent map the matching columns.',
      '- created is the start, opened or created date column; done is the completed, finished, closed or end date column. Dates may be Excel serial numbers or text dates in day/month/year, month/day/year, ISO or month-name formats; return only the column mapping.',
      '- Include one table per sheet that lists real tasks. Ignore cover, instructions, summary or metrics sheets.',
      '- Never invent a sheet or column that is not visible in the preview below.',
      '- When metadata rows appear above the table, set headerRow to the row with the real column labels.',
      '',
      'SHEET PREVIEWS (each cell shows [column number] value):',
      previewText
    ].join('\n');
  }

  function requestTaskColumnMapping(sheets, sourceName, formatLabel) {
    return new Promise(function (resolve, reject) {
      if (!aiAvailable()) { reject(new Error('AI is not enabled for this field (allowAi).')); return; }
      var prompt = buildTaskColumnMappingPrompt(sheets, sourceName, formatLabel);
      tool.requestAI(prompt, '', function (error, response) {
        if (error && !response) {
          if (/allow|not enabled|permission|not configured/i.test(String(error))) ui.aiBlocked = true;
          reject(new Error(String(error)));
          return;
        }
        var parsed = parseAiJsonTolerant(response);
        var mappings = normalizeAiTaskTableMappings(parsed, sheets);
        if (!mappings.length) { reject(new Error('The AI response had no usable column mapping.')); return; }
        resolve(mappings);
      });
    });
  }

  function resolveTaskAiMappingSheet(sheetReference, sheets) {
    var sheetList = sheets || [];
    if (typeof sheetReference === 'number' && isFinite(sheetReference)) {
      var oneBasedIndex = Math.floor(sheetReference);
      return oneBasedIndex >= 1 && oneBasedIndex <= sheetList.length ? sheetList[oneBasedIndex - 1] : null;
    }
    var sheetText = String(sheetReference == null ? '' : sheetReference).trim().replace(/^['"]|['"]$/g, '');
    if (!sheetText) return sheetList.length === 1 ? sheetList[0] : null;
    if (/^\d+$/.test(sheetText)) {
      var numericIndex = parseInt(sheetText, 10);
      return numericIndex >= 1 && numericIndex <= sheetList.length ? sheetList[numericIndex - 1] : null;
    }
    var lowerTarget = sheetText.toLowerCase();
    for (var exactIndex = 0; exactIndex < sheetList.length; exactIndex += 1) {
      if (String(sheetList[exactIndex] && sheetList[exactIndex].name || '').trim().toLowerCase() === lowerTarget) return sheetList[exactIndex];
    }
    for (var partialIndex = 0; partialIndex < sheetList.length; partialIndex += 1) {
      var candidateName = String(sheetList[partialIndex] && sheetList[partialIndex].name || '').trim().toLowerCase();
      if (candidateName && (candidateName.indexOf(lowerTarget) !== -1 || lowerTarget.indexOf(candidateName) !== -1)) return sheetList[partialIndex];
    }
    return null;
  }

  function taskAiMappingPositiveInteger(value) {
    if (typeof value === 'number' && isFinite(value) && Math.floor(value) >= 1) return Math.floor(value);
    var valueMatch = String(value == null ? '' : value).match(/\d+/);
    if (!valueMatch) return 0;
    var parsedValue = parseInt(valueMatch[0], 10);
    return parsedValue >= 1 ? parsedValue : 0;
  }

  function taskColumnIndexFromAiValue(value, headerRowValues) {
    if (typeof value === 'number' && isFinite(value)) {
      var numericColumn = Math.floor(value);
      return numericColumn >= 1 && numericColumn <= 200 ? numericColumn - 1 : -1;
    }
    var text = String(value == null ? '' : value).trim();
    if (!text) return -1;
    var columnNumberMatch = text.match(/^(?:column\s*)?(\d+)$/i);
    if (columnNumberMatch) {
      var parsedColumn = parseInt(columnNumberMatch[1], 10);
      return parsedColumn >= 1 && parsedColumn <= 200 ? parsedColumn - 1 : -1;
    }
    if (/^[A-Za-z]{1,2}$/.test(text)) {
      var letterColumn = columnIndexFromCellReference(text.toUpperCase() + '1');
      return letterColumn >= 0 && letterColumn <= 200 ? letterColumn : -1;
    }
    var normalizedTarget = normalizeColumnKey(text);
    for (var headerIndex = 0; headerIndex < (headerRowValues || []).length; headerIndex += 1) {
      if (normalizeColumnKey(headerRowValues[headerIndex]) === normalizedTarget) return headerIndex;
    }
    return -1;
  }

  function normalizeAiTaskTableMapping(rawMapping, sheets) {
    if (!rawMapping || typeof rawMapping !== 'object') return null;
    var sheet = resolveTaskAiMappingSheet(rawMapping.sheet != null ? rawMapping.sheet : rawMapping.sheetName, sheets);
    if (!sheet || !Array.isArray(sheet.rows)) return null;
    var headerRowNumber = taskAiMappingPositiveInteger(rawMapping.headerRow != null ? rawMapping.headerRow : rawMapping.header_row);
    if (!headerRowNumber || headerRowNumber > sheet.rows.length) return null;
    var headerRowIndex = headerRowNumber - 1;
    var headerRowValues = sheet.rows[headerRowIndex] || [];
    if (taskTableFilledCellCount(headerRowValues) < 2) return null;
    var rawColumns = rawMapping.columns && typeof rawMapping.columns === 'object' ? rawMapping.columns : rawMapping;
    var columns = {};
    Object.keys(rawColumns).forEach(function (rawFieldName) {
      if (rawFieldName === 'sheet' || rawFieldName === 'sheetName' || rawFieldName === 'headerRow' || rawFieldName === 'header_row') return;
      var canonicalField = normalizeAiTaskFieldName(rawFieldName);
      if (!canonicalField || columns[canonicalField] !== undefined) return;
      var columnIndex = taskColumnIndexFromAiValue(rawColumns[rawFieldName], headerRowValues);
      if (columnIndex >= 0 && columnIndex <= 200) columns[canonicalField] = columnIndex;
    });
    if (columns.name === undefined) return null;
    return {
      sheet: sheet,
      sheetName: String(sheet.name || ''),
      headerRowIndex: headerRowIndex,
      columns: columns
    };
  }

  function normalizeAiTaskTableMappings(parsed, sheets) {
    if (!parsed || typeof parsed !== 'object') return [];
    var rawTables = [];
    if (Array.isArray(parsed)) rawTables = parsed;
    else if (Array.isArray(parsed.tables)) rawTables = parsed.tables;
    else if (parsed.tables && typeof parsed.tables === 'object') rawTables = [parsed.tables];
    else if (parsed.columns || parsed.sheet || parsed.sheetName) rawTables = [parsed];
    var mappings = [];
    var seenMappings = {};
    rawTables.forEach(function (rawTable) {
      var mapping = normalizeAiTaskTableMapping(rawTable, sheets);
      if (!mapping) return;
      var mappingKey = mapping.sheetName + '|' + mapping.headerRowIndex + '|' + signatureOf(mapping.columns);
      if (seenMappings[mappingKey]) return;
      seenMappings[mappingKey] = true;
      mappings.push(mapping);
    });
    return mappings;
  }

  function collectUnmappedTaskRowFields(row, headerRowValues, mappedColumns) {
    var mappedIndexes = {};
    Object.keys(mappedColumns || {}).forEach(function (fieldName) {
      var mappedIndex = mappedColumns[fieldName];
      if (typeof mappedIndex === 'number' && mappedIndex >= 0) mappedIndexes[mappedIndex] = true;
    });
    var rowCells = row || [];
    var headerCells = headerRowValues || [];
    var columnCount = Math.max(headerCells.length, rowCells.length);
    var extraFields = [];
    for (var columnIndex = 0; columnIndex < columnCount && extraFields.length < TASK_EXTRA_FIELD_MAX_COUNT; columnIndex += 1) {
      if (mappedIndexes[columnIndex]) continue;
      var value = scalarText(rowCells[columnIndex]);
      if (!value) continue;
      var label = scalarText(headerCells[columnIndex]) || ('Column ' + (columnIndex + 1));
      extraFields.push({ label: truncate(label, 120), value: truncate(value, TASK_EXTRA_FIELD_VALUE_CHARS) });
    }
    return normalizeTaskExtraFields(extraFields);
  }

  function draftsFromAiMappedTable(mapping) {
    var rows = mapping.sheet && Array.isArray(mapping.sheet.rows) ? mapping.sheet.rows : [];
    var columns = mapping.columns || {};
    var headerRowValues = rows[mapping.headerRowIndex] || [];
    var headerNameKey = columns.name !== undefined ? normalizeColumnKey(headerRowValues[columns.name]) : '';
    var drafts = [];
    var truncated = false;
    var createdRawValues = [];
    var doneRawValues = [];
    for (var dateScanIndex = mapping.headerRowIndex + 1; dateScanIndex < rows.length; dateScanIndex += 1) {
      var dateScanRow = rows[dateScanIndex] || [];
      if (columns.created !== undefined) createdRawValues.push(dateScanRow[columns.created]);
      if (columns.done !== undefined) doneRawValues.push(dateScanRow[columns.done]);
    }
    var createdDateOrder = inferDateOrderFromColumnValues(createdRawValues);
    var doneDateOrder = inferDateOrderFromColumnValues(doneRawValues);
    for (var rowIndex = mapping.headerRowIndex + 1; rowIndex < rows.length; rowIndex += 1) {
      if (drafts.length >= TASK_IMPORT_MAX_ROWS) { truncated = true; break; }
      var row = rows[rowIndex] || [];
      var values = {};
      Object.keys(columns).forEach(function (fieldName) { values[fieldName] = row[columns[fieldName]]; });
      var name = scalarText(values.name);
      var description = cleanTaskDescription(scalarText(values.description));
      if (!name && description) name = truncate(description.split(/\r?\n/)[0].trim(), 120);
      if (!name) continue;
      if (headerNameKey && normalizeColumnKey(name) === headerNameKey) continue;
      if (/^(total|totals|grand total|subtotal|sum|average|avg)\b/i.test(name)) continue;
      drafts.push({
        id: scalarText(values.id).replace(/^#\s*/, ''),
        name: name.replace(/\s+/g, ' ').trim(),
        status: scalarText(values.status),
        description: description.slice(0, 4000),
        assignees: assigneeNamesFromValue(values.assignees),
        created: dateFieldToIso(values.created, createdDateOrder),
        done: dateFieldToIso(values.done, doneDateOrder),
        priority: scalarText(values.priority),
        tags: tagValuesFromValue(values.tags),
        timeSpent: timeSpentValueToText(values.timeSpent),
        sprint: scalarText(values.sprint) || mapping.sheetName || 'Tasks',
        parent: scalarText(values.parent),
        extraFields: collectUnmappedTaskRowFields(row, headerRowValues, columns),
        subtasks: []
      });
    }
    return { drafts: drafts, truncated: truncated, sheetName: String(mapping.sheetName || '') };
  }

  function extractTaskListFromAiMappedTables(mappings) {
    var drafts = [];
    var truncated = false;
    var sheetNames = [];
    (mappings || []).forEach(function (mapping) {
      var mappedTable = draftsFromAiMappedTable(mapping);
      if (!mappedTable.drafts.length) return;
      if (mappedTable.truncated || drafts.length + mappedTable.drafts.length > TASK_IMPORT_MAX_ROWS) truncated = true;
      var remainingRoom = Math.max(0, TASK_IMPORT_MAX_ROWS - drafts.length);
      mappedTable.drafts.slice(0, remainingRoom).forEach(function (draft) { drafts.push(draft); });
      if (mappedTable.sheetName && sheetNames.indexOf(mappedTable.sheetName) === -1) sheetNames.push(mappedTable.sheetName);
    });
    if (!drafts.length) return null;
    var finalized = finalizeImportedDrafts(drafts, {});
    if (!finalized) return null;
    return {
      parsed: finalized.parsed,
      generatedIdCount: finalized.generatedIdCount,
      truncated: truncated,
      sheetName: sheetNames.join(', ')
    };
  }

  function extractTasksWithAiColumnMapping(sheets, sourceName, formatLabel) {
    return requestTaskColumnMapping(sheets, sourceName, formatLabel).then(function (mappings) {
      var mappedResult = extractTaskListFromAiMappedTables(mappings);
      if (!mappedResult) throw new Error('The AI column mapping did not match any task rows.');
      return mappedResult;
    });
  }

  /* ── Task import with AI for arbitrary document layouts ── */

  function buildTaskAiPrompt(documentText, fileName, formatLabel) {
    var sample = String(documentText || '');
    var truncated = sample.length > TASK_AI_MAX_INPUT_CHARS;
    if (truncated) sample = sample.slice(0, TASK_AI_MAX_INPUT_CHARS);
    return [
      'You are a data extraction assistant for an SR&ED claim preparation tool.',
      'The user uploaded a project task document (' + (formatLabel || 'file') + ', file name: ' + (fileName || 'upload') + ') that is not in the standard task export shape.',
      'Read the document content below and extract every real task or work item into a clean task list.',
      'Return ONLY a JSON object with this exact shape: {"tasks":[{"id":"","name":"","status":"","description":"","assignees":[],"created":"","done":"","timeSpent":"","sprint":"","tags":[],"parent":""}]}',
      '',
      'RULES:',
      '- Extract only tasks and work items that actually exist in the document. Never invent tasks, dates, people or IDs.',
      '- Use the real task ID or key when the document gives one (for example 370 or ABC-12). If there is no ID, return an empty string for id.',
      '- Dates must be YYYY-MM-DD. Leave a date empty when it is missing or unclear; never guess.',
      '- assignees is an array of person names. tags is an array of words.',
      '- Map every row of a sheet or every record of the JSON to one task object. Keep titles verbatim (trimmed); put longer detail in description.',
      '- Put the sheet name, list name, epic, project or sprint in sprint when present.',
      '- Limit to the first ' + TASK_IMPORT_MAX_ROWS + ' tasks. If the document was truncated, extract from the available part.',
      '',
      'DOCUMENT CONTENT' + (truncated ? ' (truncated at ' + TASK_AI_MAX_INPUT_CHARS + ' characters)' : '') + ':',
      sample
    ].join('\n');
  }

  function draftsFromAiTaskList(list) {
    var drafts = [];
    list.slice(0, TASK_IMPORT_MAX_ROWS).forEach(function (item) {
      var draft = draftFromGenericObject(item, 'Tasks', 0);
      if (draft) drafts.push(draft);
    });
    return drafts;
  }

  function extractTasksWithAi(documentText, sourceName, formatLabel) {
    return new Promise(function (resolve, reject) {
      if (!aiAvailable()) { reject(new Error('AI is not enabled for this field (allowAi).')); return; }
      var prompt = buildTaskAiPrompt(documentText, sourceName, formatLabel);
      tool.requestAI(prompt, '', function (error, response) {
        if (error && !response) {
          if (/allow|not enabled|permission|not configured/i.test(String(error))) ui.aiBlocked = true;
          reject(new Error(String(error)));
          return;
        }
        var parsed = parseAiJsonTolerant(response);
        var list = null;
        if (Array.isArray(parsed)) list = parsed;
        else if (parsed && Array.isArray(parsed.tasks)) list = parsed.tasks;
        else if (parsed && typeof parsed === 'object') {
          var keys = Object.keys(parsed);
          for (var index = 0; index < keys.length; index += 1) {
            if (Array.isArray(parsed[keys[index]])) { list = parsed[keys[index]]; break; }
          }
        }
        if (!list || !list.length) { reject(new Error('The AI response had no task list.')); return; }
        var drafts = draftsFromAiTaskList(list);
        if (!drafts.length) { reject(new Error('The AI response tasks had no task names.')); return; }
        var finalized = finalizeImportedDrafts(drafts, { totalTasksField: list.length });
        if (!finalized || !finalized.parsed.tasks.length) { reject(new Error('The AI response tasks had no usable task rows.')); return; }
        resolve({ parsed: finalized.parsed, generatedIdCount: finalized.generatedIdCount });
      });
    });
  }

  function taskImportFormatHint() {
    return 'Supported inputs: ClickUp sprint JSON or any JSON array of task objects; an Excel/CSV sheet with a Task, Title or Summary column plus optional ID, Status, Assignee, Created, Done, Time spent and Sprint. Enable AI on this field (allowAi) to match unknown spreadsheet columns and read the rows, or extract tasks from other layouts.';
  }

  function taskImportSummary(parsed, info) {
    var details = info || {};
    var parts = ['Loaded ' + formatNumber(parsed.tasks.length) + ' task(s) from ' + (details.sourceName || parsed.sourceName || 'the file')];
    if (details.method === 'standard-json') parts.push('standard task export');
    else if (details.method === 'generic-json') parts.push('mapped from the JSON structure');
    else if (details.method === 'table') parts.push('mapped from ' + (details.formatLabel || 'the sheet') + (details.sheetName ? ' sheet "' + details.sheetName + '"' : '') + ' column headers');
    else if (details.method === 'ai-columns') parts.push('AI matched the task columns' + (details.sheetName ? ' in sheet "' + details.sheetName + '"' : '') + ' and read the rows');
    else if (details.method === 'ai') parts.push('AI extracted from ' + (details.formatLabel || 'the document') + (details.sheetName ? ' sheet "' + details.sheetName + '"' : ''));
    if (details.generatedIdCount) parts.push(formatNumber(details.generatedIdCount) + ' task ID(s) assigned because the file had none');
    if (details.truncated) parts.push('only the first ' + formatNumber(parsed.tasks.length) + ' rows were loaded');
    return parts.join(' - ') + '.';
  }

  function extractTasksFromInputText(rawText, options, callback) {
    var text = String(rawText == null ? '' : rawText).trim();
    if (!text) { callback('The content is empty.'); return; }
    var settings = options || {};
    var sourceName = settings.sourceName || 'imported document';
    var formatLabel = settings.formatLabel || 'document';
    var looksJson = text.charAt(0) === '{' || text.charAt(0) === '[';
    if (looksJson) {
      var rawJson = null;
      try { rawJson = JSON.parse(text); } catch (jsonError) { rawJson = null; }
      var isSprintShape = rawJson !== null && typeof rawJson === 'object' && !Array.isArray(rawJson) && Array.isArray(rawJson.sprints);
      var isFlatExportShape = rawJson !== null && typeof rawJson === 'object' && !Array.isArray(rawJson) && Array.isArray(rawJson.tasks) && (rawJson.project !== undefined || rawJson.report_date !== undefined || rawJson.sprint_range !== undefined || rawJson.total_tasks !== undefined);
      var isStandardShape = rawJson !== null && (Array.isArray(rawJson) || isSprintShape || isFlatExportShape);
      if (isStandardShape) {
        try {
          var standardParsed = parseTaskExport(text);
          callback(null, standardParsed, { method: 'standard-json', sourceName: sourceName, formatLabel: formatLabel });
          return;
        } catch (standardError) { /* try the generic JSON reader next */ }
      }
      if (rawJson !== null) {
        var genericResult = parseGenericJsonTaskList(rawJson);
        if (genericResult && genericResult.parsed.tasks.length) {
          callback(null, genericResult.parsed, {
            method: 'generic-json',
            sourceName: sourceName,
            formatLabel: formatLabel,
            generatedIdCount: genericResult.generatedIdCount
          });
          return;
        }
      }
      if (rawJson !== null && !isStandardShape) {
        try {
          var flatParsed = parseTaskExport(text);
          callback(null, flatParsed, { method: 'standard-json', sourceName: sourceName, formatLabel: formatLabel });
          return;
        } catch (flatError) { /* fall through to table and AI readers */ }
      }
    }
    var tableResult = extractTaskListFromTableText(text, 'Tasks');
    if (tableResult && tableResult.parsed.tasks.length) {
      callback(null, tableResult.parsed, {
        method: 'table',
        sourceName: sourceName,
        formatLabel: formatLabel,
        generatedIdCount: tableResult.generatedIdCount,
        truncated: tableResult.truncated,
        sheetName: tableResult.sheetName
      });
      return;
    }
    function runGenericDocumentAi(mappingError) {
      extractTasksWithAi(text, sourceName, formatLabel).then(function (aiResult) {
        if (!aiResult || !aiResult.parsed.tasks.length) {
          callback('No tasks were recognised. ' + taskImportFormatHint());
          return;
        }
        callback(null, aiResult.parsed, {
          method: 'ai',
          sourceName: sourceName,
          formatLabel: formatLabel,
          generatedIdCount: aiResult.generatedIdCount
        });
      }, function (aiError) {
        var mappingNote = mappingError ? ' (AI column mapping: ' + (mappingError.message || 'no mapping') + ')' : '';
        callback('AI could not read the document: ' + (aiError && aiError.message ? aiError.message : 'unknown error') + mappingNote + '. ' + taskImportFormatHint());
      });
    }
    if (aiAvailable() && text.length >= 8) {
      var tableRows = likelyDelimitedTaskTableRows(parseDelimitedText(text));
      if (tableRows) {
        extractTasksWithAiColumnMapping([{ name: sourceName, rows: tableRows }], sourceName, formatLabel).then(function (mappedResult) {
          callback(null, mappedResult.parsed, {
            method: 'ai-columns',
            sourceName: sourceName,
            formatLabel: formatLabel,
            generatedIdCount: mappedResult.generatedIdCount,
            truncated: mappedResult.truncated,
            sheetName: ''
          });
        }, function (mappingError) {
          runGenericDocumentAi(mappingError);
        });
        return;
      }
      runGenericDocumentAi(null);
      return;
    }
    callback('No tasks were recognised. ' + taskImportFormatHint());
  }

  /* ── Task import file readers (CMS upload channels) ── */

  function readTextTaskUpload(file, extension, callback) {
    function tryBinary(lastError) {
      if (typeof tool.requestFileBinary !== 'function') {
        callback(lastError || 'File content extraction is not enabled on this field (allowFileContent).');
        return;
      }
      tool.requestFileBinary({ url: file.url, maxBytes: 25 * 1024 * 1024, timeoutMs: 60000 }, function (binaryError, result) {
        if (binaryError || !result) {
          callback(lastError || describeEvidenceFetchError(binaryError, result));
          return;
        }
        var bytes = bytesFromBinaryResult(result);
        if (!bytes) { callback(lastError || 'The file download returned no bytes.'); return; }
        var text = decodeUtf8Bytes(bytes);
        if (!text || !text.trim()) { callback(lastError || 'The file content is empty.'); return; }
        if (extension === '.xls' && text.indexOf('\u0000') !== -1) {
          callback('Legacy .xls files cannot be read in the browser. Open the file in Excel and save it as .xlsx or .csv, then upload again.');
          return;
        }
        callback(null, text);
      });
    }
    if (typeof tool.requestFileContent !== 'function') {
      tryBinary('File content extraction is not enabled on this field (allowFileContent).');
      return;
    }
    tool.requestFileContent(file.url, function (contentError, content) {
      if (!contentError && typeof content === 'string' && content.trim()) {
        var cleaned = content.replace(/\u0000/g, '');
        if (cleaned.trim()) { callback(null, cleaned); return; }
      }
      tryBinary(contentError ? ('Could not read the file: ' + contentError) : 'The file content is empty.');
    });
  }

  function readXlsxWorkbookBinary(file, callback) {
    if (typeof tool.requestFileBinary !== 'function') {
      callback('Reading an Excel workbook in the browser needs the CMS large-file download channel (allowFileFetch). Ask the admin to enable it, or save the sheet as .csv and upload it.');
      return;
    }
    tool.requestFileBinary({ url: file.url, maxBytes: 30 * 1024 * 1024, timeoutMs: 60000 }, function (binaryError, result) {
      if (binaryError || !result) {
        callback(describeEvidenceFetchError(binaryError, result) + ' Ask the admin to enable Large-file download (allowFileFetch) for this field, or save the sheet as .csv and upload it.');
        return;
      }
      var bytes = bytesFromBinaryResult(result);
      if (!bytes) { callback('The Excel download returned no bytes.'); return; }
      var buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      parseXlsxWorkbookSheets(buffer).then(function (sheets) {
        if (!sheets || !sheets.length) { callback('No sheets were found in the Excel workbook.'); return; }
        callback(null, sheets);
      }, function (parseError) {
        callback('Excel workbook not readable: ' + (parseError && parseError.message ? parseError.message : 'invalid xlsx') + '. Save the sheet as .csv and upload it.');
      });
    });
  }

  function processWorkbookTaskImport(sheets, fileName, formatLabel, done) {
    var tableResult = extractTaskListFromWorkbookSheets(sheets);
    if (tableResult) {
      done(null, tableResult.parsed, {
        method: 'table',
        sourceName: fileName,
        formatLabel: formatLabel,
        generatedIdCount: tableResult.generatedIdCount,
        truncated: tableResult.truncated,
        sheetName: tableResult.sheetName
      });
      return;
    }
    var workbookText = workbookSheetsToText(sheets);
    function extractWorkbookWithDocumentAi(mappingError) {
      if (!aiAvailable() || !workbookText.trim()) {
        var mappingNote = mappingError ? (mappingError.message || 'no usable mapping') : 'no readable rows';
        done('AI could not map the workbook columns: ' + mappingNote + '. ' + taskImportFormatHint());
        return;
      }
      extractTasksWithAi(workbookText, fileName, formatLabel + ' workbook').then(function (aiResult) {
        done(null, aiResult.parsed, {
          method: 'ai',
          sourceName: fileName,
          formatLabel: formatLabel,
          generatedIdCount: aiResult.generatedIdCount
        });
      }, function (aiError) {
        var mappingNote = mappingError ? ' (AI column mapping: ' + (mappingError.message || 'no mapping') + ')' : '';
        done('AI could not map the workbook columns or read the rows: ' + (aiError && aiError.message ? aiError.message : 'unknown error') + mappingNote + '. ' + taskImportFormatHint());
      });
    }
    if (aiAvailable() && (sheets || []).length) {
      extractTasksWithAiColumnMapping(sheets, fileName, formatLabel + ' workbook').then(function (mappedResult) {
        done(null, mappedResult.parsed, {
          method: 'ai-columns',
          sourceName: fileName,
          formatLabel: formatLabel,
          generatedIdCount: mappedResult.generatedIdCount,
          truncated: mappedResult.truncated,
          sheetName: mappedResult.sheetName
        });
      }, function (mappingError) {
        extractWorkbookWithDocumentAi(mappingError);
      });
      return;
    }
    done('No task table was recognised in the workbook. ' + taskImportFormatHint());
  }

  /* ── Narrative derivation helpers ────────────────── */

  function stripCitationsFromText(text) {
    return String(text || '')
      .replace(/\s*\(\s*(?:tasks?|subtasks?)\s+\d[^()]*\)/gi, '')
      .replace(/\s+([.,;:])/g, '$1')
      .replace(/[ \t]{2,}/g, ' ')
      .trim();
  }

  function stripMetaReferenceSentences(text) {
    var sentences = String(text || '').match(/[^.!?]+[.!?]+(\s+|$)|[^.!?]+$/g);
    if (!sentences) return String(text || '').trim();
    var kept = sentences.filter(function (sentence) {
      return !/\b(work is recorded in|recorded in)\s+\d+\s+tasks?\b/i.test(sentence) && !/\b\d+\s+tasks?\s+across\s+\d+\s+sprints?\b/i.test(sentence);
    });
    return kept.join('').replace(/\s+/g, ' ').trim();
  }

  function derivePasteableLines(citedLines) {
    var result = { line242: [], line244: [], line246: [] };
    ['line242', 'line244', 'line246'].forEach(function (key) {
      result[key] = (citedLines[key] || []).map(function (paragraph) {
        var cleaned = stripCitationsFromText(paragraph);
        cleaned = stripMetaReferenceSentences(cleaned);
        cleaned = cleaned.replace(/\s+([.,;:])/g, '$1').replace(/[ \t]{2,}/g, ' ').trim();
        return cleaned;
      }).filter(function (paragraph) { return !!paragraph; });
    });
    return result;
  }

  function effectivePasteableLines() {
    var pasteable = state.narrative.pasteable;
    var hasPasteable = LINE_KEYS.some(function (key) { return (pasteable['line' + key] || []).length > 0; });
    if (hasPasteable) return pasteable;
    var hasCited = LINE_KEYS.some(function (key) { return (state.narrative.cited['line' + key] || []).length > 0; });
    if (hasCited) return derivePasteableLines(state.narrative.cited);
    return pasteable;
  }

  /* ── Citation extraction and verification ────────── */

  function pushIdRange(ids, start, end) {
    var from = Number(start);
    var to = end == null || end === '' ? from : Number(end);
    if (isNaN(from)) return;
    if (isNaN(to) || to < from) to = from;
    if (to - from > 200) {
      ids.push(String(from));
      ids.push(String(to));
      return;
    }
    for (var value = from; value <= to; value += 1) {
      ids.push(String(value));
    }
  }

  function parseCitationGroup(groupContent) {
    var ids = [];
    var segments = String(groupContent || '').split(',');
    var listOpen = false;
    segments.forEach(function (rawSegment) {
      var segment = String(rawSegment || '').trim();
      if (!segment) {
        listOpen = false;
        return;
      }
      var keywordMatch = segment.match(/^(tasks?|subtasks?)\s+(\d+)(?:\s+to\s+(\d+))?(.*)$/i);
      if (keywordMatch) {
        if (/^tasks?$/i.test(keywordMatch[1])) {
          // A fresh "task" keyword starts a new list; "subtasks" continues the same citation group.
          listOpen = true;
        } else {
          listOpen = true;
        }
        pushIdRange(ids, keywordMatch[2], keywordMatch[3]);
        var remainder = String(keywordMatch[4] || '').trim();
        if (remainder) {
          // Something like "45 hours 54 minutes" or "January 2025" follows the id: list is closed.
          listOpen = false;
        }
        return;
      }
      if (listOpen) {
        var bareMatch = segment.match(/^(\d+)(?:\s+to\s+(\d+))?$/);
        if (bareMatch) {
          pushIdRange(ids, bareMatch[1], bareMatch[2]);
          return;
        }
      }
      listOpen = false;
    });
    return ids;
  }

  function extractCitationsFromText(text) {
    var ids = [];
    var groupCount = 0;
    var groupPattern = /\(([^()]*)\)/g;
    var match;
    while ((match = groupPattern.exec(String(text || ''))) !== null) {
      var content = match[1];
      if (!/\b(tasks?|subtasks?)\b/i.test(content)) continue;
      groupCount += 1;
      parseCitationGroup(content).forEach(function (id) {
        if (ids.indexOf(id) === -1) ids.push(id);
      });
    }
    return { ids: ids, groupCount: groupCount };
  }

  function citationReportForLines(lines) {
    var exportIds = {};
    getTaskList().forEach(function (task) { exportIds[task.id] = true; });
    var allIds = [];
    var paragraphsWithCitations = 0;
    var paragraphCount = 0;
    var perParagraph = [];
    LINE_KEYS.forEach(function (key) {
      (lines['line' + key] || []).forEach(function (paragraph) {
        paragraphCount += 1;
        var extraction = extractCitationsFromText(paragraph);
        if (extraction.ids.length) paragraphsWithCitations += 1;
        extraction.ids.forEach(function (id) {
          if (allIds.indexOf(id) === -1) allIds.push(id);
        });
        perParagraph.push({ line: key, ids: extraction.ids, groups: extraction.groupCount });
      });
    });
    var missing = allIds.filter(function (id) { return !exportIds[id]; });
    return {
      ids: allIds,
      missing: missing,
      groupCount: perParagraph.reduce(function (sum, item) { return sum + item.groups; }, 0),
      paragraphCount: paragraphCount,
      paragraphsWithCitations: paragraphsWithCitations,
      perParagraph: perParagraph,
      hasTaskExport: getTaskList().length > 0
    };
  }

  /* ── Vocabulary scanning ─────────────────────────── */

  function scanVocabularyInLines(lines) {
    var hits = [];
    LINE_KEYS.forEach(function (key) {
      (lines['line' + key] || []).forEach(function (paragraph, paragraphIndex) {
        VOCABULARY_RULES.forEach(function (rule) {
          rule.pattern.lastIndex = 0;
          var match = rule.pattern.exec(paragraph);
          if (!match) return;
          hits.push({
            ruleId: rule.id,
            label: rule.label,
            suggestion: rule.suggestion,
            counts: !!rule.counts,
            line: key,
            paragraphIndex: paragraphIndex,
            matchText: match[0]
          });
        });
      });
    });
    return hits;
  }

  /* ── Date mentions and claim-year checks ─────────── */

  function extractDateMentions(text) {
    var mentions = [];
    var monthPosition = {
      january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
      july: 7, august: 8, september: 9, october: 10, november: 11, december: 12
    };
    var monthPattern = /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})\b/g;
    var usedSpans = [];
    var match;
    while ((match = monthPattern.exec(String(text || ''))) !== null) {
      usedSpans.push([match.index, match.index + match[0].length]);
      mentions.push({
        label: match[0],
        year: Number(match[2]),
        month: monthPosition[match[1].toLowerCase()] || 0
      });
    }
    var yearPattern = /\b(20\d{2})\b/g;
    while ((match = yearPattern.exec(String(text || ''))) !== null) {
      var insideUsed = usedSpans.some(function (span) { return match.index >= span[0] && match.index < span[1]; });
      if (insideUsed) continue;
      mentions.push({ label: match[0], year: Number(match[1]), month: 0 });
    }
    return mentions;
  }

  function claimPeriodInfo() {
    var start = state.project.fiscalYearStart;
    var end = state.project.fiscalYearEnd;
    var configured = validIsoDate(start) && validIsoDate(end) && start <= end;
    return { start: start, end: end, configured: configured };
  }

  function dateMentionInsideClaim(mention, period) {
    if (!period.configured) return false;
    var startYear = Number(period.start.slice(0, 4));
    var endYear = Number(period.end.slice(0, 4));
    if (mention.month > 0) {
      var key = mention.year + '-' + pad2(mention.month);
      var startKey = period.start.slice(0, 7);
      var endKey = period.end.slice(0, 7);
      return key >= startKey && key <= endKey;
    }
    return mention.year >= startYear && mention.year <= endYear;
  }

  function lineTextFor(lines, key) {
    return joinParagraphs(lines['line' + key] || []);
  }

  function allLinesText(lines) {
    return LINE_KEYS.map(function (key) { return lineTextFor(lines, key); }).join('\n\n');
  }

  function taskInClaimPeriod(task, period) {
    if (!period.configured) return { inYear: false, dated: !!(task.created || task.done), completedInsideFromBefore: false };
    var doneInside = !!task.done && task.done >= period.start && task.done <= period.end;
    var createdInside = !!task.created && task.created >= period.start && task.created <= period.end;
    var inYear = doneInside || createdInside;
    var beforeAndCompletedInside = !!task.created && task.created < period.start && doneInside;
    return { inYear: inYear, dated: !!(task.created || task.done), completedInsideFromBefore: beforeAndCompletedInside };
  }

  /* ── Task profile ────────────────────────────────── */

  function getTaskList() {
    return state.tasks && Array.isArray(state.tasks.tasks) ? state.tasks.tasks : [];
  }

  function statusLooksCompleted(status) {
    var lower = String(status || '').toLowerCase().trim();
    if (!lower) return false;
    for (var index = 0; index < DEFAULT_COMPLETED_STATUSES.length; index += 1) {
      if (lower === DEFAULT_COMPLETED_STATUSES[index]) return true;
      if (lower.indexOf(DEFAULT_COMPLETED_STATUSES[index]) !== -1) return true;
    }
    return false;
  }

  function computeTaskProfile() {
    var tasks = getTaskList();
    var period = claimPeriodInfo();
    var sprintNames = state.tasks && Array.isArray(state.tasks.sprints) ? state.tasks.sprints.map(function (sprint) { return sprint.name; }) : [];
    var usedSprintNames = {};
    var statusCounts = {};
    var completedCount = 0;
    var totalTrackedMinutes = 0;
    var tasksWithTime = 0;
    var tasksWithDescription = 0;
    var minCreated = '';
    var maxCreated = '';
    var minDone = '';
    var maxDone = '';
    var inYearCount = 0;
    var outOfYear = [];
    var reviewTasks = [];
    var undatedCount = 0;
    var completedInsideFromBefore = 0;
    var peopleMap = {};
    var peopleOrder = [];

    tasks.forEach(function (task) {
      if (task.sprint) usedSprintNames[task.sprint] = true;
      var statusKey = task.status || '(no status)';
      statusCounts[statusKey] = (statusCounts[statusKey] || 0) + 1;
      if (statusLooksCompleted(task.status)) completedCount += 1;

      var minutes = parseTimeSpentToMinutes(task.timeSpent);
      if (minutes > 0) {
        totalTrackedMinutes += minutes;
        tasksWithTime += 1;
      }
      if (task.description && task.description.trim()) tasksWithDescription += 1;

      if (task.created) {
        if (!minCreated || task.created < minCreated) minCreated = task.created;
        if (!maxCreated || task.created > maxCreated) maxCreated = task.created;
      }
      if (task.done) {
        if (!minDone || task.done < minDone) minDone = task.done;
        if (!maxDone || task.done > maxDone) maxDone = task.done;
      }

      var periodCheck = taskInClaimPeriod(task, period);
      if (period.configured) {
        if (periodCheck.inYear) inYearCount += 1;
        else if (periodCheck.dated) {
          var entry = { id: task.id, name: task.name, created: task.created, done: task.done };
          if (task.done) outOfYear.push(entry);
          else reviewTasks.push(entry);
        }
        if (periodCheck.completedInsideFromBefore) completedInsideFromBefore += 1;
      }
      if (!task.created && !task.done) undatedCount += 1;

      (task.assignees || []).forEach(function (person) {
        if (!peopleMap[person]) {
          peopleMap[person] = { name: person, taskCount: 0, trackedMinutes: 0 };
          peopleOrder.push(person);
        }
        peopleMap[person].taskCount += 1;
        peopleMap[person].trackedMinutes += minutes;
      });
    });

    var statusBreakdown = Object.keys(statusCounts).map(function (status) {
      return {
        status: status,
        count: statusCounts[status],
        share: tasks.length ? Math.round((statusCounts[status] / tasks.length) * 100) : 0,
        completed: statusLooksCompleted(status)
      };
    }).sort(function (left, right) { return right.count - left.count || left.status.localeCompare(right.status); });

    var emptySprints = sprintNames.filter(function (name) { return !usedSprintNames[name]; });
    var people = peopleOrder.map(function (name) { return peopleMap[name]; }).sort(function (left, right) {
      return right.trackedMinutes - left.trackedMinutes || left.name.localeCompare(right.name);
    });

    return {
      taskCount: tasks.length,
      sprintSlots: sprintNames.length,
      nonEmptySprints: sprintNames.length - emptySprints.length,
      emptySprints: emptySprints,
      statusBreakdown: statusBreakdown,
      completedCount: completedCount,
      openCount: tasks.length - completedCount,
      totalTrackedMinutes: totalTrackedMinutes,
      tasksWithTime: tasksWithTime,
      tasksWithDescription: tasksWithDescription,
      minCreated: minCreated,
      maxCreated: maxCreated,
      minDone: minDone,
      maxDone: maxDone,
      dateRangeText: buildDateRangeText(minCreated, maxDone),
      inYearCount: inYearCount,
      outOfYear: outOfYear,
      reviewTasks: reviewTasks,
      undatedCount: undatedCount,
      completedInsideFromBefore: completedInsideFromBefore,
      claimPeriodConfigured: period.configured,
      people: people,
      sourceName: state.tasks ? state.tasks.sourceName : '',
      exportProject: state.tasks ? state.tasks.project : '',
      exportReportDate: state.tasks ? state.tasks.reportDate : '',
      exportSprintRange: state.tasks ? state.tasks.sprintRange : '',
      exportTotalTasksField: state.tasks ? state.tasks.totalTasksField : 0
    };
  }

  function buildDateRangeText(minCreated, maxDone) {
    if (!minCreated && !maxDone) return 'No dated tasks in the export';
    var startText = minCreated ? formatDisplayDate(minCreated) : 'unknown start';
    var endText = maxDone ? formatDisplayDate(maxDone) : 'unknown end';
    return startText + ' to ' + endText;
  }

  /* ── Themes ──────────────────────────────────────── */

  function defaultThemesForNewProject() {
    return DEFAULT_THEMES.map(function (definition, index) {
      return {
        id: 'theme-' + (index + 1),
        name: definition.name,
        weight: definition.weight,
        keywords: definition.keywords.slice(),
        score: null
      };
    });
  }

  function buildThemeRegex(theme) {
    var parts = [];
    (theme.keywords || []).forEach(function (rawKeyword) {
      var keyword = String(rawKeyword || '').trim().toLowerCase();
      if (!keyword) return;
      var tokens = keyword.split(/\s+/).map(escapeRegExp).join('\\s+');
      var pattern = tokens;
      if (keyword.length <= 3 && /^[a-z0-9]/.test(keyword) && /[a-z0-9]$/.test(keyword)) {
        pattern = '\\b' + tokens + '\\b';
      } else if (/^[a-z0-9]/.test(keyword)) {
        pattern = '\\b' + tokens;
      }
      if (/[a-z0-9]$/.test(keyword) && keyword.length > 3) {
        // allow simple plural and gerund endings on longer keywords
        pattern = pattern + '(?:s|es|ing|ed)?';
      }
      parts.push(pattern);
    });
    if (!parts.length) return null;
    try {
      return new RegExp('(' + parts.join('|') + ')', 'i');
    } catch (error) {
      return null;
    }
  }

  function themeKeywordsText(keywords) {
    return (keywords || []).join(', ');
  }

  function parseKeywordsText(text) {
    return uniqueStrings(String(text || '').split(',').map(function (part) { return part.trim(); }).filter(function (part) { return !!part; }));
  }

  function taskSearchText(task) {
    var extraText = (task.extraFields || []).map(function (field) { return field.label + ' ' + field.value; }).join(' ');
    return [task.name, task.description, (task.tags || []).join(' '), task.sprint, task.status, extraText].join(' ').toLowerCase();
  }

  function suggestedThemeScore(matchedTasks) {
    var count = matchedTasks.length;
    var score = count >= 8 ? 6 : (count >= 4 ? 4 : (count >= 1 ? 2 : 0));
    if (count > 0) {
      var months = {};
      var withDescription = 0;
      var withTime = 0;
      matchedTasks.forEach(function (task) {
        if (task.description && task.description.trim()) withDescription += 1;
        if (parseTimeSpentToMinutes(task.timeSpent) > 0) withTime += 1;
        var date = task.done || task.created || '';
        if (date) months[date.slice(0, 7)] = true;
      });
      if (Object.keys(months).length >= 2) score += 2;
      if (withDescription > 0) score += 1;
      if (withTime > 0) score += 1;
    }
    return Math.max(0, Math.min(10, score));
  }

  function computeThemeAnalysis() {
    var tasks = getTaskList();
    var themes = state.themes || [];
    var analyzed = themes.map(function (theme) {
      var regex = buildThemeRegex(theme);
      var matchedTasks = [];
      if (regex) {
        tasks.forEach(function (task) {
          regex.lastIndex = 0;
          if (regex.test(taskSearchText(task))) matchedTasks.push(task);
        });
      }
      var trackedMinutes = 0;
      var months = {};
      matchedTasks.forEach(function (task) {
        trackedMinutes += parseTimeSpentToMinutes(task.timeSpent);
        var date = task.done || task.created || '';
        if (date) months[date.slice(0, 7)] = true;
      });
      var suggestion = suggestedThemeScore(matchedTasks);
      var hasOverride = theme.score !== null && theme.score !== undefined && theme.score !== '';
      var effectiveScore = hasOverride ? Math.max(0, Math.min(10, Number(theme.score))) : suggestion;
      return {
        id: theme.id,
        name: theme.name,
        weight: Number(theme.weight) || 0,
        keywords: theme.keywords || [],
        matchedTasks: matchedTasks,
        matchedIds: matchedTasks.map(function (task) { return task.id; }),
        matchedCount: matchedTasks.length,
        trackedMinutes: trackedMinutes,
        monthCount: Object.keys(months).length,
        suggestion: suggestion,
        hasOverride: hasOverride,
        effectiveScore: effectiveScore
      };
    });

    var weightTotal = analyzed.reduce(function (sum, theme) { return sum + theme.weight; }, 0);
    var weightedSum = analyzed.reduce(function (sum, theme) { return sum + theme.weight * theme.effectiveScore; }, 0);
    var themeEvidencePercent = weightTotal > 0 ? Math.round((weightedSum / weightTotal) * 10) : 0;
    return {
      themes: analyzed,
      weightTotal: weightTotal,
      themeEvidencePercent: themeEvidencePercent
    };
  }

  function themesWithMatches() {
    var themes = state.themes || [];
    return themes.filter(function (theme) {
      var regex = buildThemeRegex(theme);
      if (!regex) return false;
      return getTaskList().some(function (task) {
        regex.lastIndex = 0;
        return regex.test(taskSearchText(task));
      });
    });
  }

  function anyThemeKeywordMatches(text) {
    var byText = String(text || '').toLowerCase();
    if (!byText) return false;
    var themes = themesWithMatches();
    for (var index = 0; index < themes.length; index += 1) {
      var regex = buildThemeRegex(themes[index]);
      if (!regex) continue;
      regex.lastIndex = 0;
      if (regex.test(byText)) return true;
    }
    return false;
  }

  /* ── Investigation quality ───────────────────────── */

  function computeInvestigationQuality(themeAnalysis) {
    var tasks = getTaskList();
    var matchedIdSet = {};
    (themeAnalysis.themes || []).forEach(function (theme) {
      (theme.matchedIds || []).forEach(function (id) { matchedIdSet[id] = true; });
    });
    var targetTasks = tasks.filter(function (task) { return matchedIdSet[task.id]; });
    if (!targetTasks.length) targetTasks = tasks;

    var breakdown = [
      { id: 'descriptions', label: 'Task descriptions recorded', max: 20, points: 0, note: 'Matched tasks with a description' },
      { id: 'timeTracking', label: 'Time tracked on tasks', max: 20, points: 0, note: 'Matched tasks with a time entry' },
      { id: 'completion', label: 'Tasks completed', max: 20, points: 0, note: 'Matched tasks with a completed status' },
      { id: 'datedCompletion', label: 'Completion dates recorded', max: 15, points: 0, note: 'Matched tasks with a completed date' },
      { id: 'resultEvidence', label: 'Test or result evidence in records', max: 15, points: 0, note: 'Task text mentions tests, results, revisions or observed failures' },
      { id: 'recordRichness', label: 'Record detail', max: 10, points: 0, note: 'Descriptions of 40 characters or more' }
    ];
    if (!targetTasks.length) {
      return { auto: 0, breakdown: breakdown, targetCount: 0, note: 'Load a task list to compute investigation quality.' };
    }

    var counts = { descriptions: 0, timeTracking: 0, completion: 0, datedCompletion: 0, resultEvidence: 0, recordRichness: 0 };
    targetTasks.forEach(function (task) {
      if (task.description && task.description.trim()) counts.descriptions += 1;
      if (parseTimeSpentToMinutes(task.timeSpent) > 0) counts.timeTracking += 1;
      if (statusLooksCompleted(task.status)) counts.completion += 1;
      if (task.done) counts.datedCompletion += 1;
      if (INVESTIGATION_SIGNAL_PATTERN.test(task.name + ' ' + task.description)) counts.resultEvidence += 1;
      if (task.description && task.description.trim().length >= 40) counts.recordRichness += 1;
    });

    var total = 0;
    breakdown.forEach(function (item) {
      var ratio = targetTasks.length ? counts[item.id] / targetTasks.length : 0;
      item.points = Math.round(ratio * item.max);
      item.ratio = Math.round(ratio * 100);
      total += item.points;
    });
    return {
      auto: Math.max(0, Math.min(100, total)),
      breakdown: breakdown,
      targetCount: targetTasks.length,
      note: 'Auto estimate from ' + targetTasks.length + ' theme-matched tasks (or all tasks when no theme matches).'
    };
  }

  /* ── Readiness scoring ───────────────────────────── */

  function clampNumber(value, min, max) {
    var number = Number(value);
    if (isNaN(number)) return min;
    return Math.max(min, Math.min(max, number));
  }

  function countDistinctMatches(pattern, text) {
    var matches = String(text || '').match(pattern);
    if (!matches) return 0;
    var seen = {};
    var count = 0;
    matches.forEach(function (item) {
      var key = String(item).toLowerCase();
      if (seen[key]) return;
      seen[key] = true;
      count += 1;
    });
    return count;
  }

  function businessTermHits(text) {
    var hits = [];
    var lower = String(text || '').toLowerCase();
    BUSINESS_TERMS.forEach(function (term) {
      if (lower.indexOf(term) !== -1) hits.push(term);
    });
    return hits;
  }

  function computeReadinessFor(lines, versionKey) {
    var text242 = lineTextFor(lines, '242');
    var text244 = lineTextFor(lines, '244');
    var text246 = lineTextFor(lines, '246');
    var allText = text242 + '\n\n' + text244 + '\n\n' + text246;
    var words242 = wordCountOf(text242);
    var words244 = wordCountOf(text244);
    var words246 = wordCountOf(text246);
    var period = claimPeriodInfo();
    var vocabHits = scanVocabularyInLines(lines).filter(function (hit) { return hit.counts; });
    var dateMentions = extractDateMentions(allText);
    var outsideMentions = dateMentions.filter(function (mention) { return !dateMentionInsideClaim(mention, period); });
    var criteria = [];
    var overrides = versionKey === 'original' ? state.scoring.overrides.readinessOriginal : state.scoring.overrides.readinessPasteable;

    /* 1. Word limits (25) */
    var limitScore = 0;
    var limitNotes = [];
    LINE_KEYS.forEach(function (key) {
      var words = key === '242' ? words242 : (key === '244' ? words244 : words246);
      var limit = LINE_LIMITS[key];
      limitScore += Math.min(1, words / limit) * (25 / 3);
      limitNotes.push(key + ': ' + words + '/' + limit);
    });
    criteria.push({ id: 'wordLimits', auto: Math.round(limitScore), note: limitNotes.join(', ') });

    /* 2. Sections complete (5) */
    var sectionScore = 0;
    [words242, words244, words246].forEach(function (words) {
      if (words >= 30) sectionScore += 1;
      else if (words > 0) sectionScore += 0.5;
    });
    criteria.push({ id: 'sectionsComplete', auto: Math.round((sectionScore / 3) * 5), note: sectionScore === 3 ? 'All three lines have substantive text.' : 'Some lines are empty or very short.' });

    /* 3. Uncertainty framed technologically (10) */
    var uncertaintyScore = 4;
    if (words242 >= 20) uncertaintyScore += 1;
    if (/\b(whether|uncertain|could not tell|unknown|unclear|determine whether)\b/i.test(text242)) uncertaintyScore += 2;
    if (/\b(model|calculation|algorithm|system|data|architecture|integration|state machine|permission|workflow|recalculate)\b/i.test(text242)) uncertaintyScore += 2;
    var uncertaintyBusiness = businessTermHits(text242);
    if (uncertaintyBusiness.length) uncertaintyScore -= 3 * uncertaintyBusiness.length;
    if (words242 < 20) uncertaintyScore = Math.min(uncertaintyScore, 3);
    criteria.push({ id: 'uncertaintyTechnical', auto: clampNumber(Math.round(uncertaintyScore), 0, 10), note: uncertaintyBusiness.length ? 'Business wording found: ' + uncertaintyBusiness.join(', ') : 'Looks technological.' });

    /* 4. Base state and standard-practice contrast (10) */
    var baseScore = 0;
    if (/\b(existing|at the start|prior|manual effort|initial state|was an existing|started from)\b/i.test(allText)) baseScore += 4;
    if (/\b(standard|off-the-shelf|available tool|available solution|libraries|commercial)\b/i.test(allText)) baseScore += 4;
    if (/\b(cannot|can not|could not|do not|does not|not able|insufficient|required manual)\b/i.test(allText)) baseScore += 2;
    criteria.push({ id: 'baseStateContrast', auto: clampNumber(baseScore, 0, 10), note: baseScore >= 8 ? 'Base state and standard-practice limit described.' : 'Describe the starting state and why standard tools could not do it.' });

    /* 5. Systematic investigation structure (15) */
    var investigationScore = 0;
    var verbCount = countDistinctMatches(INVESTIGATION_VERB_PATTERN, text244);
    if (verbCount >= 6) investigationScore += 6;
    else if (verbCount >= 4) investigationScore += 4;
    else if (verbCount >= 2) investigationScore += 2;
    var dateCount244 = extractDateMentions(text244).length;
    if (dateCount244 >= 2) investigationScore += 4;
    else if (dateCount244 >= 1) investigationScore += 2;
    var failureHits = countDistinctMatches(/\b(inconsisten\w*|failure\w*|error\w*|wrong|conflict\w*|discrepanc\w*|mismatch\w*|doubled|unexpected)\b/gi, text244);
    investigationScore += Math.min(3, failureHits);
    if (/\b(repeated|again|cycle|iteration\w*|series of|each failure|each one)\b/i.test(text244)) investigationScore += 2;
    criteria.push({ id: 'investigationStructure', auto: clampNumber(investigationScore, 0, 15), note: verbCount + ' investigation verbs, ' + dateCount244 + ' date mentions, ' + failureHits + ' failure references in line 244.' });

    /* 6. Advancements technological, not business (10) */
    var advancementScore = 0;
    var technicalTerms = countDistinctMatches(/\b(framework|model|workflow|control function|state machine|prototype|pipeline|integration|resolution|synchroniz\w*|algorithm|architecture|module|engine|recalculation|permission)\b/gi, text246);
    if (technicalTerms >= 4) advancementScore += 6;
    else if (technicalTerms >= 2) advancementScore += 4;
    else if (technicalTerms >= 1) advancementScore += 2;
    if (/\b(remain in development|no .{0,40} completed|still under investigation|open questions remain|remain open|not completed)\b/i.test(text246)) advancementScore += 2;
    var advancementBusiness = businessTermHits(text246);
    if (advancementBusiness.length) advancementScore = Math.min(advancementScore, 5);
    criteria.push({ id: 'advancementTechnical', auto: clampNumber(advancementScore, 0, 10), note: technicalTerms + ' technical capability terms' + (advancementBusiness.length ? '; business wording: ' + advancementBusiness.join(', ') : '') + '.' });

    /* 7. No unsupported claims (15) */
    var paragraphsForSupport = [];
    LINE_KEYS.forEach(function (key) { (lines['line' + key] || []).forEach(function (paragraph) { paragraphsForSupport.push(paragraph); }); });
    var supportedParagraphs = paragraphsForSupport.filter(function (paragraph) { return anyThemeKeywordMatches(paragraph); }).length;
    var supportRatio = paragraphsForSupport.length ? supportedParagraphs / paragraphsForSupport.length : 0;
    var unsupportedScore = Math.round(supportRatio * 9);
    var overclaimCount = OVERCLAIM_PATTERNS.filter(function (pattern) { return pattern.test(allText); }).length;
    if (!overclaimCount) unsupportedScore += 3;
    if (dateMentions.length > 0 || /\b\d+\b/.test(text244)) unsupportedScore += 3;
    var claimBusiness = businessTermHits(allText);
    if (claimBusiness.length) unsupportedScore -= 3 * claimBusiness.length;
    criteria.push({ id: 'noUnsupportedClaims', auto: clampNumber(unsupportedScore, 0, 15), note: supportedParagraphs + ' of ' + paragraphsForSupport.length + ' paragraphs match theme keywords' + (claimBusiness.length ? '; business wording found: ' + claimBusiness.join(', ') : '') + '.' });

    /* 8. Tax-year dates and scoping (5) */
    var taxYearScore = 0;
    var taxNote = 'No dates in the narrative.';
    if (period.configured) {
      if (outsideMentions.length) {
        taxYearScore = 2;
        taxNote = 'Dates outside the claim year: ' + outsideMentions.map(function (mention) { return mention.label; }).join(', ') + '.';
      } else if (dateMentions.length) {
        taxYearScore = 5;
        taxNote = dateMentions.length + ' date mention(s), all inside the claim year.';
      }
    } else {
      taxNote = 'Set the claim year start and end to check dates.';
    }
    criteria.push({ id: 'taxYearDates', auto: taxYearScore, note: taxNote });

    /* 9. Vocabulary clean (5) */
    var vocabularyScore = Math.max(0, 5 - vocabHits.length);
    criteria.push({ id: 'vocabularyClean', auto: vocabularyScore, note: vocabHits.length ? vocabHits.length + ' flagged vocabulary hit(s): ' + uniqueStrings(vocabHits.map(function (hit) { return hit.label; })).join('; ') : 'No flagged vocabulary.' });

    var rows = READINESS_CRITERIA.map(function (definition) {
      var found = null;
      criteria.forEach(function (criterion) { if (criterion.id === definition.id) found = criterion; });
      var autoValue = found ? clampNumber(found.auto, 0, definition.max) : 0;
      var overrideValue = overrides[definition.id];
      var hasOverride = overrideValue !== undefined && overrideValue !== null && overrideValue !== '';
      var effective = hasOverride ? clampNumber(overrideValue, 0, definition.max) : autoValue;
      return {
        id: definition.id,
        label: definition.label,
        max: definition.max,
        auto: autoValue,
        note: found ? found.note : '',
        hasOverride: hasOverride,
        effective: effective
      };
    });
    var total = rows.reduce(function (sum, row) { return sum + row.effective; }, 0);
    return { criteria: rows, total: total, wordCounts: { '242': words242, '244': words244, '246': words246 } };
  }

  /* ── Task relatedness scoring ────────────────────── */

  function computeRelatednessFor(lines, citedLines, versionKey) {
    var paragraphs = [];
    LINE_KEYS.forEach(function (key) { (lines['line' + key] || []).forEach(function (paragraph) { paragraphs.push(paragraph); }); });
    var supported = paragraphs.filter(function (paragraph) { return anyThemeKeywordMatches(paragraph); }).length;
    var claimsSupported = paragraphs.length ? Math.round((supported / paragraphs.length) * 100) : 0;

    var citationInfo = citationReportForLines(citedLines || lines);
    var traceability = citationInfo.paragraphCount ? Math.round((citationInfo.paragraphsWithCitations / citationInfo.paragraphCount) * 100) : 0;

    var period = claimPeriodInfo();
    var textAll = allLinesText(lines);
    var mentions = extractDateMentions(textAll);
    var outsideMentions = mentions.filter(function (mention) { return !dateMentionInsideClaim(mention, period); });
    var verifiedRatio = 0;
    if (citationInfo.ids.length) {
      var verifiedCount = citationInfo.ids.length - citationInfo.missing.length;
      verifiedRatio = verifiedCount / citationInfo.ids.length;
    }
    var consistency = Math.round(verifiedRatio * 60);
    if (period.configured) {
      if (mentions.length && !outsideMentions.length) consistency += 25;
    }
    var withinLimits = LINE_KEYS.every(function (key) {
      var words = wordCountOf(lineTextFor(lines, key));
      return words > 0 && words <= LINE_LIMITS[key];
    });
    if (withinLimits) consistency += 15;
    consistency = clampNumber(consistency, 0, 100);

    var overrides = versionKey === 'original' ? state.scoring.overrides.relatednessOriginal : state.scoring.overrides.relatednessPasteable;
    var values = { claimsSupported: claimsSupported, traceability: traceability, consistency: consistency };
    var rows = RELATEDNESS_COMPONENTS.map(function (component) {
      var autoValue = clampNumber(values[component.id], 0, 100);
      var overrideValue = overrides[component.id];
      var hasOverride = overrideValue !== undefined && overrideValue !== null && overrideValue !== '';
      var effective = hasOverride ? clampNumber(overrideValue, 0, 100) : autoValue;
      return {
        id: component.id,
        label: component.label,
        weight: component.weight,
        auto: autoValue,
        hasOverride: hasOverride,
        effective: effective
      };
    });
    var total = Math.round(rows.reduce(function (sum, row) { return sum + row.effective * row.weight; }, 0));
    return {
      components: rows,
      total: total,
      citationCount: citationInfo.ids.length,
      missingCount: citationInfo.missing.length,
      paragraphCount: paragraphs.length,
      supportedParagraphs: supported
    };
  }

  /* ── Verdict and roadmap ─────────────────────────── */

  function verdictForScore(score) {
    if (score >= 85) return { label: 'Strong relatedness', tone: 'is-strong' };
    if (score >= 70) return { label: 'Good relatedness', tone: 'is-good' };
    if (score >= 55) return { label: 'Moderate relatedness', tone: '' };
    return { label: 'Weak relatedness', tone: 'is-bad' };
  }

  function computeRoadmap(themeAnalysis, investigationQuality, overallScore) {
    var investigationItems = [];
    (investigationQuality.breakdown || []).forEach(function (item) {
      if (item.points >= item.max) return;
      var action = '';
      if (item.id === 'descriptions') action = 'Add a Result comment to matched tasks without a description: the observed inconsistency, the calculation rule or logic that caused it, and the revision made.';
      else if (item.id === 'timeTracking') action = 'Add time entries to the matched tasks that have no tracked time.';
      else if (item.id === 'completion') action = 'Update the open matched tasks to their real final status (Closed, or abandoned with a reason).';
      else if (item.id === 'datedCompletion') action = 'Fill in the completed date on matched tasks that are finished.';
      else if (item.id === 'resultEvidence') action = 'Record what was tested and observed in the task text: the test performed, the result found and the conclusion.';
      else if (item.id === 'recordRichness') action = 'Expand short task descriptions so each record shows the problem, the approach tried and the outcome.';
      var share = item.max ? (item.max - item.points) : 0;
      investigationItems.push({
        focus: item.label,
        action: action,
        effectPoints: Math.round(share * 0.3 * 10) / 10,
        gapPoints: share
      });
    });

    var themeItems = [];
    (themeAnalysis.themes || []).forEach(function (theme) {
      if (theme.effectiveScore >= 9.5) return;
      var targetScore = Math.min(10, Math.max(9.5, theme.effectiveScore + 0.5));
      var weightShare = themeAnalysis.weightTotal > 0 ? theme.weight / themeAnalysis.weightTotal : 0;
      var gain = Math.round((targetScore - theme.effectiveScore) * 10 * weightShare * 0.7 * 10) / 10;
      var sampleIds = theme.matchedIds.slice(0, 8).join(', ');
      themeItems.push({
        themeName: theme.name,
        currentScore: theme.effectiveScore,
        targetScore: targetScore,
        action: theme.matchedCount
          ? 'Record specific results for tasks ' + (sampleIds || '(none matched)') + ' and add one model-comparison task per discrepancy.'
          : 'No task matches this theme yet. Add keyword coverage or remove the theme from the claim.',
        effectPoints: gain
      });
    });

    var overallSteps = [];
    var investigationTarget = 90;
    var themeTarget = 90;
    var targetOverall = Math.round(0.7 * themeTarget + 0.3 * investigationTarget);
    overallSteps.push('Complete the investigation quality items above to move it from ' + investigationQuality.effective + ' toward 90.');
    overallSteps.push('Complete the theme evidence items above to move theme evidence from ' + themeAnalysis.themeEvidencePercent + ' toward 90 or more.');
    overallSteps.push('With theme evidence at 90+ and investigation quality at 90+, the overall relatedness score reaches about ' + targetOverall + ' (70 percent theme evidence + 30 percent investigation quality).');
    overallSteps.push('Re-export the task board JSON and reload it here to refresh the profile, the scores and the documents. Keep the narrative inside the T661 word limits (350 / 700 / 350).');

    return {
      investigationItems: investigationItems,
      themeItems: themeItems,
      overallSteps: overallSteps,
      currentOverall: overallScore
    };
  }

  /* ── Automatic report text and contradictions ───── */

  function buildAutoReportTexts(profile, themeAnalysis, citationInfo, pasteableLines, citedLines, contradictions) {
    var period = claimPeriodInfo();
    var pasteableText = allLinesText(pasteableLines);
    var citedText = allLinesText(citedLines);

    var unsupported = [];
    LINE_KEYS.forEach(function (key) {
      (pasteableLines['line' + key] || []).forEach(function (paragraph, index) {
        if (!anyThemeKeywordMatches(paragraph)) {
          unsupported.push('Line ' + key + ' paragraph ' + (index + 1) + ': no matching task record was found for this paragraph.');
        }
      });
    });
    var businessHits = uniqueStrings(businessTermHits(pasteableText + '\n' + citedText));
    businessHits.forEach(function (term) {
      unsupported.push('Business wording "' + term + '": the task log does not support a financial or business outcome claim.');
    });
    if (citationInfo.missing.length) {
      unsupported.push('Citations to task IDs missing from the export: ' + citationInfo.missing.join(', ') + '.');
    }
    if (!unsupported.length) unsupported.push('No unsupported claims were detected by the automatic check. Review the narrative manually before filing.');

    var unclaimed = [];
    (themeAnalysis.themes || []).forEach(function (theme) {
      if (!theme.matchedCount) return;
      var regex = buildThemeRegex({ keywords: theme.keywords });
      if (!regex) return;
      regex.lastIndex = 0;
      if (!regex.test(pasteableText + '\n' + citedText)) {
        var sample = theme.matchedIds.slice(0, 10).join(', ');
        unclaimed.push('Theme "' + theme.name + '": ' + theme.matchedCount + ' task(s) in the log are not mentioned in the narrative (for example tasks ' + sample + ').');
      }
    });
    if (!unclaimed.length) unclaimed.push('No unclaimed theme was detected. The narrative covers the main theme areas found in the task log.');

    var risks = [];
    var bugNamed = getTaskList().filter(function (task) {
      return /(^|\b)(bug|fix|error|issue|broken|wrong)\b/i.test(task.name);
    });
    if (bugNamed.length) {
      var bugSample = bugNamed.slice(0, 5).map(function (task) { return task.id; }).join(', ');
      risks.push('Bug-flavoured titles: ' + bugNamed.length + ' task titles read as routine bug fixing (for example tasks ' + bugSample + '). Present them as experimental observations, not routine debugging.');
    }
    var openRefTasks = (themeAnalysis.themes || []).reduce(function (sum, theme) {
      return sum + theme.matchedTasks.filter(function (task) { return !statusLooksCompleted(task.status); }).length;
    }, 0);
    if (openRefTasks) risks.push(openRefTasks + ' theme-matched task(s) are still open, in review or in development. Unfinished work can only be claimed as an investigation.');
    if (!extractDateMentions(pasteableText).length) risks.push('No dates in the narrative. Without periods the tax-year scoping is weak.');
    if (period.configured && profile.outOfYear.length) risks.push(profile.outOfYear.length + ' task(s) fall outside the claim year (' + period.start + ' to ' + period.end + ').');
    if (period.configured && profile.reviewTasks.length) risks.push(profile.reviewTasks.length + ' task(s) were created before the claim year with no completion date (IDs ' + profile.reviewTasks.slice(0, 10).map(function (task) { return task.id; }).join(', ') + '). Confirm their work dates before filing.');
    if (profile.tasksWithDescription === 0 && profile.taskCount > 0) risks.push('The task records have no descriptions. The investigation quality score stays low without recorded reasoning and results.');
    if (!profile.tasksWithTime && profile.taskCount > 0) risks.push('No time is tracked on the task export. Time sheets support the claimed investigation effort.');
    if (!risks.length) risks.push('No major record risk was detected by the automatic check.');

    var recommendations = [];
    if (profile.taskCount) {
      recommendations.push('Keep the AI and other unfinished areas framed as investigations; state clearly what no completed capability exists for.');
      recommendations.push('Add dates and task IDs to every work paragraph in the cited master, and keep the pasteable text free of citations.');
    }
    recommendations.push('Reframe calculation and bug records as experimental observations: which rule failed, what changed and what was re-tested.');
    if (businessHits.length) recommendations.push('Remove business outcome wording (' + businessHits.join(', ') + ') and describe the technical capability instead.');
    recommendations.push('Enrich the task records with result comments, test outcomes and completion statuses before re-running the scores.');
    if (period.configured) recommendations.push('Confirm every task date falls inside ' + period.start + ' to ' + period.end + ' and record that confirmation in the task export notes.');
    if (!recommendations.length) recommendations.push('Review the narrative against the rulebook before filing.');

    return {
      unsupported: unsupported,
      unclaimed: unclaimed,
      risks: risks,
      recommendations: recommendations,
      contradictions: contradictions
    };
  }

  function buildAutoContradictions(profile, themeAnalysis, citationInfo, readinessPasteable, pasteableLines) {
    var rows = [];
    var period = claimPeriodInfo();

    if (citationInfo.missing.length) {
      citationInfo.missing.forEach(function (id) {
        rows.push({ location: 'Cited narrative', says: 'Cites task ' + id + '.', checkedAgainst: 'Task export', sourceShows: 'Task ' + id + ' is not present in the task export.', status: 'Needs fix' });
      });
    } else if (citationInfo.ids.length) {
      rows.push({ location: 'Cited narrative', says: 'Task citations in the working master.', checkedAgainst: 'Task export', sourceShows: 'All ' + citationInfo.ids.length + ' cited task IDs exist in the export.', status: 'Verified' });
    }

    LINE_KEYS.forEach(function (key) {
      var words = wordCountOf(lineTextFor(pasteableLines, key));
      if (words > LINE_LIMITS[key]) {
        rows.push({ location: 'Line ' + key, says: 'Pasteable text has ' + words + ' words.', checkedAgainst: 'T661 word limit', sourceShows: 'The limit is ' + LINE_LIMITS[key] + ' words.', status: 'Needs fix' });
      }
    });

    var pasteableHits = scanVocabularyInLines(pasteableLines).filter(function (hit) { return hit.counts; });
    pasteableHits.forEach(function (hit) {
      rows.push({ location: 'Line ' + hit.line, says: 'Pasteable text contains "' + hit.matchText + '".', checkedAgainst: 'Vocabulary rule', sourceShows: hit.suggestion, status: 'To decide' });
    });

    var metaInPasteable = scanVocabularyInLines(pasteableLines).filter(function (hit) { return hit.ruleId === 'meta-reference'; });
    metaInPasteable.forEach(function (hit) {
      rows.push({ location: 'Line ' + hit.line + ' pasteable text', says: 'Task or sprint count appears in the form text.', checkedAgainst: 'Citation rules', sourceShows: 'Meta-references belong in the annex only.', status: 'To decide' });
    });

    if (period.configured) {
      if (profile.outOfYear.length) {
        rows.push({ location: 'Task export', says: profile.outOfYear.length + ' task(s) fall outside the claim year.', checkedAgainst: 'Claim year ' + period.start + ' to ' + period.end, sourceShows: 'Out-of-year task IDs: ' + profile.outOfYear.slice(0, 12).map(function (task) { return task.id; }).join(', ') + '.', status: 'Needs fix' });
      } else if (profile.taskCount) {
        var reviewNote = profile.reviewTasks.length
          ? ' ' + profile.reviewTasks.length + ' task(s) need review: created before the start with no completion date (IDs ' + profile.reviewTasks.slice(0, 12).map(function (task) { return task.id; }).join(', ') + ').'
          : '';
        var undatedNote = profile.undatedCount
          ? ' ' + profile.undatedCount + ' task(s) have no readable created or completed date.'
          : '';
        var taskDateStatus = profile.inYearCount === 0 ? 'Needs fix' : ((profile.reviewTasks.length || profile.undatedCount) ? 'To confirm' : 'Verified');
        rows.push({ location: 'Task export', says: profile.inYearCount === 0 ? 'Task dates were not read for ' + profile.taskCount + ' task(s).' : 'All ' + profile.taskCount + ' tasks are described as in-year work.', checkedAgainst: 'Claim year ' + period.start + ' to ' + period.end, sourceShows: profile.inYearCount + ' of ' + profile.taskCount + ' task(s) have a date inside the claim year' + (profile.completedInsideFromBefore ? ' (' + profile.completedInsideFromBefore + ' created before the start and completed inside).' : '.') + reviewNote + undatedNote, status: taskDateStatus });
      }
    } else {
      rows.push({ location: 'Project setup', says: 'Claim year dates are not set.', checkedAgainst: 'Project settings', sourceShows: 'Set the claim year start and end so dates and tasks can be checked.', status: 'To decide' });
    }

    var pasteableText = allLinesText(pasteableLines);
    var mentions = extractDateMentions(pasteableText);
    if (period.configured) {
      mentions.forEach(function (mention) {
        if (!dateMentionInsideClaim(mention, period)) {
          rows.push({ location: 'Pasteable narrative', says: 'Date "' + mention.label + '" is mentioned.', checkedAgainst: 'Claim year', sourceShows: 'The date falls outside ' + period.start + ' to ' + period.end + '.', status: 'Needs fix' });
        }
      });
    }

    var businessHits = uniqueStrings(businessTermHits(pasteableText));
    businessHits.forEach(function (term) {
      rows.push({ location: 'Narrative', says: 'Business outcome wording "' + term + '" is claimed.', checkedAgainst: 'Task export and rulebook', sourceShows: 'Business and financial outcomes do not belong in the technological narrative.', status: 'To confirm' });
    });

    (themeAnalysis.themes || []).forEach(function (theme) {
      if (!theme.matchedCount) return;
      var regex = buildThemeRegex({ keywords: theme.keywords });
      if (!regex) return;
      regex.lastIndex = 0;
      if (!regex.test(pasteableText)) {
        rows.push({ location: 'Task export', says: 'Theme "' + theme.name + '" has ' + theme.matchedCount + ' matching task(s).', checkedAgainst: 'Narrative', sourceShows: 'The narrative does not mention this theme (sample tasks ' + theme.matchedIds.slice(0, 6).join(', ') + ').', status: 'Optional - can be added' });
      }
    });

    return rows;
  }

  /* ── Narrative baseline and code evidence ────────── */

  function hasReferenceNarrative() {
    return LINE_KEYS.some(function (key) { return (state.narrative.original['line' + key] || []).length > 0; });
  }

  function evidenceKindLabel(kind) {
    return EVIDENCE_KIND_LABELS[kind] || 'Evidence';
  }

  function formatBytesLabel(bytes) {
    var value = Number(bytes) || 0;
    if (value < 1024) return value + ' B';
    if (value < 1024 * 1024) return (value / 1024).toFixed(value < 10240 ? 1 : 0) + ' KB';
    return (value / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function pathExtension(pathValue) {
    var match = String(pathValue || '').toLowerCase().match(/(\.[a-z0-9]{1,8})$/);
    return match ? match[1] : '';
  }

  function firstLines(text, maxLines, maxChars) {
    var lines = String(text || '').split(/\r?\n/).slice(0, maxLines || 40);
    var joined = lines.join('\n');
    if (joined.length > (maxChars || 1500)) joined = joined.slice(0, (maxChars || 1500) - 3) + '...';
    return joined;
  }

  function capDigestText(text, maxChars) {
    var value = String(text || '');
    var limit = maxChars || EVIDENCE_MAX_DIGEST_CHARS;
    if (value.length <= limit) return value;
    return value.slice(0, Math.max(0, limit - 24)) + '\n[digest truncated]';
  }

  function base64BytesToUint8(base64Text) {
    var clean = String(base64Text || '').replace(/\s+/g, '');
    var binary;
    if (typeof atob === 'function') binary = atob(clean);
    else if (typeof Buffer !== 'undefined') binary = Buffer.from(clean, 'base64').toString('binary');
    else throw new Error('Base64 decoding is not available in this browser.');
    var bytes = new Uint8Array(binary.length);
    for (var index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
    return bytes;
  }

  function decodeUtf8Bytes(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      try { return new TextDecoder('utf-8').decode(bytes); } catch (error) { /* fallback below */ }
    }
    var out = '';
    for (var index = 0; index < bytes.length; index += 1) out += String.fromCharCode(bytes[index]);
    return out;
  }

  function bytesFromBinaryResult(result) {
    if (!result) return null;
    try {
      if (result.encoding === 'base64' && result.base64) return base64BytesToUint8(result.base64);
      if (result.bytes) {
        if (typeof result.bytes === 'string') return base64BytesToUint8(result.bytes);
        if (typeof result.bytes.byteLength === 'number' && typeof result.bytes !== 'string') {
          return result.bytes instanceof Uint8Array ? result.bytes : new Uint8Array(result.bytes);
        }
      }
      if (result.dataUrl) {
        var commaIndex = String(result.dataUrl).indexOf(',');
        if (commaIndex !== -1) return base64BytesToUint8(String(result.dataUrl).slice(commaIndex + 1));
      }
    } catch (error) { /* ignore unreadable payloads */ }
    return null;
  }

  function topCountsText(counts, limit) {
    return Object.keys(counts || {}).sort(function (left, right) { return (counts[right] || 0) - (counts[left] || 0); })
      .slice(0, limit || 8)
      .map(function (key) { return key + ' ' + counts[key]; })
      .join(', ');
  }

  function topLanguages(languages, limit) {
    var result = {};
    Object.keys(languages || {}).sort(function (left, right) { return (languages[right] || 0) - (languages[left] || 0); })
      .slice(0, limit || 12)
      .forEach(function (ext) { result[ext] = languages[ext]; });
    return result;
  }

  function languageNamesSummary(languages) {
    var byName = {};
    Object.keys(languages || {}).forEach(function (ext) {
      var name = CODE_LANGUAGE_EXTENSIONS[ext] || ext;
      byName[name] = (byName[name] || 0) + Number(languages[ext] || 0);
    });
    return topCountsText(byName, 8);
  }

  function evidenceSummaryStats() {
    var sources = state.evidenceSources || [];
    var stats = {
      sourceCount: sources.length,
      fileCount: 0,
      codeFileCount: 0,
      filesInPeriod: 0,
      totalBytes: 0,
      commitCount: 0,
      commitsInPeriod: 0,
      kindCount: {},
      authors: [],
      firstDate: '',
      lastDate: ''
    };
    sources.forEach(function (source) {
      stats.fileCount += Number(source.fileCount) || 0;
      stats.codeFileCount += Number(source.codeFileCount) || 0;
      stats.filesInPeriod += Number(source.filesInPeriod) || 0;
      stats.totalBytes += Number(source.totalBytes) || 0;
      stats.commitCount += Number(source.commitCount) || 0;
      stats.commitsInPeriod += Number(source.commitsInPeriod) || 0;
      stats.kindCount[source.kind] = (stats.kindCount[source.kind] || 0) + 1;
      (source.authors || []).forEach(function (author) {
        if (author && stats.authors.indexOf(author) === -1) stats.authors.push(author);
      });
      if (source.firstDate && (!stats.firstDate || source.firstDate < stats.firstDate)) stats.firstDate = source.firstDate;
      if (source.lastDate && (!stats.lastDate || source.lastDate > stats.lastDate)) stats.lastDate = source.lastDate;
    });
    return stats;
  }

  function describeEvidenceStats(stats) {
    var data = stats || evidenceSummaryStats();
    if (!data.sourceCount) return '';
    var sourceKinds = [];
    Object.keys(data.kindCount).forEach(function (kind) {
      sourceKinds.push(data.kindCount[kind] + ' ' + evidenceKindLabel(kind).toLowerCase() + (data.kindCount[kind] === 1 ? '' : ' sources'));
    });
    var parts = [data.sourceCount + ' source(s): ' + sourceKinds.join(', ')];
    if (data.fileCount) parts.push(formatNumber(data.fileCount) + ' file(s)');
    if (data.codeFileCount) parts.push(formatNumber(data.codeFileCount) + ' code/text file(s)');
    if (data.commitCount) parts.push(formatNumber(data.commitCount) + ' commit(s)' + (data.commitsInPeriod ? ' (' + formatNumber(data.commitsInPeriod) + ' inside the claim year)' : ''));
    if (data.filesInPeriod) parts.push(formatNumber(data.filesInPeriod) + ' file(s) dated inside the claim year');
    if (data.authors.length) parts.push(data.authors.length + ' author(s)');
    return parts.join('; ');
  }

  function aggregateEvidenceLanguages() {
    var totals = {};
    (state.evidenceSources || []).forEach(function (source) {
      Object.keys(source.languages || {}).forEach(function (ext) {
        totals[ext] = (totals[ext] || 0) + Number(source.languages[ext] || 0);
      });
    });
    return totals;
  }

  function evidenceFocusKeywords() {
    var keywords = [];
    (state.themes || []).forEach(function (theme) {
      (theme.keywords || []).forEach(function (word) {
        var value = String(word || '').toLowerCase().trim();
        if (value && keywords.indexOf(value) === -1) keywords.push(value);
      });
    });
    return keywords;
  }

  function frequentTaskWords() {
    var stopWords = {
      about: true, after: true, before: true, should: true, there: true, their: true, these: true, those: true,
      which: true, while: true, where: true, would: true, could: true, every: true, other: true, using: true,
      when: true, with: true, from: true, into: true, that: true, this: true, have: true, need: true, needs: true,
      make: true, more: true, only: true, some: true, than: true, then: true, also: true, been: true, were: true,
      will: true, must: true, does: true, what: true
    };
    var counts = {};
    getTaskList().forEach(function (task) {
      (String(task.name || '').toLowerCase().match(/[a-z][a-z0-9]{4,}/g) || []).forEach(function (word) {
        if (stopWords[word]) return;
        counts[word] = (counts[word] || 0) + 1;
      });
    });
    return Object.keys(counts).sort(function (left, right) { return counts[right] - counts[left]; }).slice(0, 25);
  }

  function evidenceFileScore(file, themeKeywords, taskWords) {
    var lowerName = String(file.name || '').toLowerCase();
    var base = lowerName.split('/').pop();
    var score = 0;
    if (base.indexOf('readme') === 0) score += 60;
    if (base === 'package.json' || base === 'composer.json' || base === 'pyproject.toml' || base === 'go.mod' || base === 'cargo.toml' || base === 'requirements.txt') score += 55;
    if (/\.(js|jsx|ts|tsx|py|php|cs|java|kt|go|rb|rs|swift|vue|svelte|sql|sh|html|css)$/.test(lowerName)) score += 6;
    if (/(^|\/)(src|app|lib|server|api|functions|core|calc|components|services)\//.test(lowerName)) score += 5;
    if (/(^|\/)(test|tests|spec|__tests__|migrations|docs|fixtures)\//.test(lowerName)) score -= 2;
    if (file.size < 600 || file.size > 180000) score -= 4;
    var haystack = (file.name + ' ' + String(file.text || '').slice(0, 4000)).toLowerCase();
    var keywordHits = 0;
    themeKeywords.forEach(function (keyword) { if (keyword && haystack.indexOf(keyword) !== -1) keywordHits += 1; });
    score += Math.min(10, keywordHits) * 2;
    var wordHits = 0;
    taskWords.forEach(function (word) { if (word.length > 4 && haystack.indexOf(word) !== -1) wordHits += 1; });
    score += Math.min(8, wordHits);
    return score;
  }

  function pickEvidenceExcerptFiles(files) {
    var themeKeywords = evidenceFocusKeywords();
    var taskWords = frequentTaskWords();
    var ranked = (files || []).map(function (file) {
      return { file: file, score: evidenceFileScore(file, themeKeywords, taskWords) };
    }).sort(function (left, right) { return right.score - left.score; });
    var excerptFiles = [];
    var readmeIncluded = false;
    ranked.forEach(function (item) {
      if (excerptFiles.length >= EVIDENCE_MAX_EXCERPT_FILES) return;
      var base = item.file.name.split('/').pop().toLowerCase();
      if (base.indexOf('readme') === 0) {
        if (readmeIncluded) return;
        readmeIncluded = true;
      }
      excerptFiles.push(item.file);
    });
    return excerptFiles;
  }

  function collectEvidenceCodeNotes(files) {
    var notes = [];
    (files || []).forEach(function (file) {
      if (notes.length >= 24) return;
      var lines = String(file.text || '').split(/\r?\n/);
      for (var lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
        var noteLine = lines[lineIndex].trim();
        if (/^(TODO|FIXME|HACK|XXX|NOTE)\b|experimental|prototype|workaround/i.test(noteLine)) {
          notes.push('- ' + file.name + ': ' + truncate(noteLine, 180));
          break;
        }
      }
    });
    return notes;
  }

  function buildEvidencePromptText(maxChars) {
    var sources = state.evidenceSources || [];
    if (!sources.length) return '';
    var limit = maxChars || EVIDENCE_MAX_PROMPT_CHARS;
    var blocks = [];
    var used = 0;
    sources.forEach(function (source, index) {
      var digest = String(source.digest || '').trim();
      if (!digest) return;
      var header = '[' + (index + 1) + '] ' + evidenceKindLabel(source.kind) + ': ' + source.name + '\n';
      var block = header + digest;
      if (used + block.length > limit) {
        var remaining = limit - used - header.length;
        if (remaining > 500) block = header + digest.slice(0, remaining) + '\n[truncated]';
        else return;
      }
      blocks.push(block);
      used += block.length + 2;
    });
    return blocks.join('\n\n');
  }

  /* ── ZIP archive reader (no external libraries) ──── */

  function zipDateIso(modDate, modTime) {
    var year = 1980 + ((modDate >> 9) & 0x7f);
    var month = (modDate >> 5) & 0x0f;
    var day = modDate & 0x1f;
    if (year < 2000 || month < 1 || month > 12 || day < 1 || day > 31) return '';
    return year + '-' + pad2(month) + '-' + pad2(day);
  }

  function readZipEntries(arrayBuffer) {
    var bytes = new Uint8Array(arrayBuffer);
    if (bytes.length < 22) throw new Error('The file is too small to be a zip archive.');
    var view = new DataView(arrayBuffer);
    var eocdOffset = -1;
    var searchStart = Math.max(0, bytes.length - 65558);
    for (var scan = bytes.length - 22; scan >= searchStart; scan -= 1) {
      if (view.getUint32(scan, true) === 0x06054b50) { eocdOffset = scan; break; }
    }
    if (eocdOffset === -1) throw new Error('The file is not a valid zip archive (end record not found).');
    var totalEntries = view.getUint16(eocdOffset + 10, true);
    var centralSize = view.getUint32(eocdOffset + 12, true);
    var centralOffset = view.getUint32(eocdOffset + 16, true);
    if (totalEntries === 0xffff || centralOffset === 0xffffffff || centralSize === 0xffffffff) throw new Error('Zip64 archives are not supported. Upload a standard zip archive.');
    var entries = [];
    var position = centralOffset;
    for (var index = 0; index < totalEntries && position + 46 <= bytes.length; index += 1) {
      if (view.getUint32(position, true) !== 0x02014b50) break;
      var flags = view.getUint16(position + 8, true);
      var method = view.getUint16(position + 10, true);
      var modTime = view.getUint16(position + 12, true);
      var modDate = view.getUint16(position + 14, true);
      var compressedSize = view.getUint32(position + 20, true);
      var uncompressedSize = view.getUint32(position + 24, true);
      var nameLength = view.getUint16(position + 28, true);
      var extraLength = view.getUint16(position + 30, true);
      var commentLength = view.getUint16(position + 32, true);
      var localOffset = view.getUint32(position + 42, true);
      var name = decodeUtf8Bytes(bytes.subarray(position + 46, position + 46 + nameLength)).replace(/\\/g, '/');
      entries.push({
        name: name,
        method: method,
        modTime: modTime,
        modDate: modDate,
        compressedSize: compressedSize,
        uncompressedSize: uncompressedSize,
        localOffset: localOffset,
        encrypted: !!(flags & 0x1),
        isDirectory: /\/$/.test(name)
      });
      position += 46 + nameLength + extraLength + commentLength;
    }
    if (!entries.length) throw new Error('The zip archive has no readable entries.');
    return entries;
  }

  function inflateRawBytes(compressedBytes) {
    return new Promise(function (resolve, reject) {
      if (typeof DecompressionStream === 'undefined') {
        reject(new Error('This browser cannot decompress deflated zip entries. Upload an uncompressed zip or fetch a repository through the CMS connection instead.'));
        return;
      }
      var stream;
      try { stream = new DecompressionStream('deflate-raw'); } catch (error) { reject(error); return; }
      var writer = stream.writable.getWriter();
      writer.write(compressedBytes).then(function () { return writer.close(); }).catch(function () { /* reader surfaces the error */ });
      var reader = stream.readable.getReader();
      var chunks = [];
      var total = 0;
      function pump() {
        reader.read().then(function (step) {
          if (step.done) {
            var output = new Uint8Array(total);
            var offset = 0;
            chunks.forEach(function (chunk) { output.set(chunk, offset); offset += chunk.length; });
            resolve(output);
            return;
          }
          chunks.push(step.value);
          total += step.value.length;
          pump();
        }, function (error) { reject(error); });
      }
      pump();
    });
  }

  function extractZipEntryBytes(arrayBuffer, entry) {
    var view = new DataView(arrayBuffer);
    var bytes = new Uint8Array(arrayBuffer);
    if (entry.localOffset + 30 > bytes.length || view.getUint32(entry.localOffset, true) !== 0x04034b50) {
      return Promise.reject(new Error('bad local header'));
    }
    var nameLength = view.getUint16(entry.localOffset + 26, true);
    var extraLength = view.getUint16(entry.localOffset + 28, true);
    var dataStart = entry.localOffset + 30 + nameLength + extraLength;
    var compressed = bytes.subarray(dataStart, dataStart + entry.compressedSize);
    if (entry.method === 0) return Promise.resolve(new Uint8Array(compressed));
    if (entry.method === 8) return inflateRawBytes(new Uint8Array(compressed));
    return Promise.reject(new Error('unsupported compression method ' + entry.method));
  }

  function analyzeZipBuffer(arrayBuffer, fileName) {
    return new Promise(function (resolve, reject) {
      var entries;
      try { entries = readZipEntries(arrayBuffer); } catch (error) { reject(error); return; }
      var warnings = [];
      var period = claimPeriodInfo();
      var fileEntries = entries.filter(function (entry) {
        if (entry.isDirectory) return false;
        if (EVIDENCE_SKIP_DIR_PATTERN.test(entry.name)) return false;
        if (EVIDENCE_SKIP_FILE_PATTERN.test(entry.name)) return false;
        return true;
      });
      var skippedNoise = entries.filter(function (entry) { return !entry.isDirectory; }).length - fileEntries.length;
      if (fileEntries.length > EVIDENCE_MAX_FILES) warnings.push('Only the first ' + EVIDENCE_MAX_FILES + ' files were considered.');
      var considered = fileEntries.slice(0, EVIDENCE_MAX_FILES);
      var firstDate = '';
      var lastDate = '';
      var filesInPeriod = 0;
      var languages = {};
      var candidates = [];
      considered.forEach(function (entry) {
        var ext = pathExtension(entry.name);
        var dateIso = zipDateIso(entry.modDate, entry.modTime);
        if (dateIso) {
          if (!firstDate || dateIso < firstDate) firstDate = dateIso;
          if (!lastDate || dateIso > lastDate) lastDate = dateIso;
          if (period.configured && dateIso >= period.start && dateIso <= period.end) filesInPeriod += 1;
        }
        var baseName = entry.name.split('/').pop().toLowerCase();
        var textLike = !!(ext && (CODE_LANGUAGE_EXTENSIONS[ext] || TEXT_ONLY_EXTENSIONS[ext]));
        if (!textLike && (baseName.indexOf('readme') === 0 || baseName === 'dockerfile' || baseName === 'makefile' || baseName === 'license')) textLike = true;
        if (!textLike || !ext) return;
        if (entry.encrypted) { warnings.push('Skipped encrypted file ' + entry.name + '.'); return; }
        if (entry.uncompressedSize > EVIDENCE_MAX_TEXT_FILE_BYTES) { warnings.push('Skipped large file ' + entry.name + '.'); return; }
        languages[ext] = (languages[ext] || 0) + 1;
        candidates.push({ entry: entry, ext: ext, dateIso: dateIso });
      });
      var codeFileCount = candidates.length;
      var files = [];
      var bytesBudget = EVIDENCE_MAX_TOTAL_TEXT_BYTES;
      var chain = Promise.resolve();
      candidates.forEach(function (candidate) {
        chain = chain.then(function () {
          if (bytesBudget <= 0 || files.length >= 160) return null;
          return extractZipEntryBytes(arrayBuffer, candidate.entry).then(function (bytes) {
            if (!bytes || !bytes.length || bytes.length > EVIDENCE_MAX_TEXT_FILE_BYTES) return;
            bytesBudget -= bytes.length;
            var text = decodeUtf8Bytes(bytes);
            if (text.indexOf('\u0000') !== -1) return;
            files.push({
              name: candidate.entry.name,
              ext: candidate.ext,
              dateIso: candidate.dateIso,
              size: bytes.length,
              lines: text.split(/\r?\n/).length,
              text: text
            });
          }).catch(function (error) {
            if (warnings.length < 8) warnings.push('Could not read ' + candidate.entry.name + ' (' + (error && error.message ? error.message : 'zip error') + ').');
          });
        });
      });
      var fileCount = fileEntries.length;
      chain.then(function () {
        try {
          resolve(buildZipEvidenceSource(fileName, arrayBuffer.byteLength, fileCount, codeFileCount, languages, files, {
            period: period,
            firstDate: firstDate,
            lastDate: lastDate,
            filesInPeriod: filesInPeriod,
            skippedNoise: skippedNoise,
            warnings: warnings
          }));
        } catch (error) { reject(error); }
      }).catch(reject);
    });
  }

  function buildZipEvidenceSource(fileName, bufferBytes, fileCount, codeFileCount, languages, files, meta) {
    var period = meta.period;
    var manifestText = '';
    var readmeFile = null;
    files.forEach(function (file) {
      var base = file.name.split('/').pop().toLowerCase();
      if (!readmeFile && base.indexOf('readme') === 0 && file.name.indexOf('/') === -1) readmeFile = file;
      if (base === 'package.json' && file.size < 120000 && !manifestText) {
        try {
          var manifest = JSON.parse(file.text);
          var parts = [];
          if (manifest.name) parts.push('name=' + manifest.name);
          if (manifest.description) parts.push('description=' + truncate(String(manifest.description).replace(/\s+/g, ' '), 240));
          var depNames = manifest.dependencies ? Object.keys(manifest.dependencies).slice(0, 12) : [];
          if (depNames.length) parts.push('dependencies=' + depNames.join(', '));
          if (parts.length) manifestText = parts.join('; ');
        } catch (error) { /* ignore invalid manifest */ }
      } else if (base === 'composer.json' && file.size < 120000 && !manifestText) {
        try {
          var composer = JSON.parse(file.text);
          var composerParts = [];
          if (composer.name) composerParts.push('name=' + composer.name);
          if (composer.description) composerParts.push('description=' + truncate(String(composer.description).replace(/\s+/g, ' '), 240));
          if (composerParts.length) manifestText = composerParts.join('; ');
        } catch (error2) { /* ignore invalid manifest */ }
      }
    });
    var excerptFiles = pickEvidenceExcerptFiles(files);
    var digestLines = [];
    digestLines.push('ZIP SOURCE: ' + fileName + ' (' + formatBytesLabel(bufferBytes) + ')');
    digestLines.push('File inventory: ' + formatNumber(fileCount) + ' file(s); ' + formatNumber(codeFileCount) + ' readable code/text file(s)' + (meta.skippedNoise ? '; ' + formatNumber(meta.skippedNoise) + ' noise, binary or secret entries skipped' : ''));
    var extText = topCountsText(languages, 10);
    if (extText) digestLines.push('Extensions (file count): ' + extText);
    if (meta.firstDate && meta.lastDate) {
      digestLines.push('File dates in zip entries: ' + meta.firstDate + ' to ' + meta.lastDate + (period.configured ? '; ' + meta.filesInPeriod + ' file(s) dated inside ' + claimYearLabel() + ' (entry timestamps; zip archives may stamp all files with the archive time)' : ' (entry timestamps only)'));
    }
    if (manifestText) digestLines.push('Project metadata: ' + manifestText);
    digestLines.push('');
    digestLines.push('KEY FILE EXCERPTS (path | entry date | line count):');
    excerptFiles.forEach(function (file) {
      var base = file.name.split('/').pop().toLowerCase();
      digestLines.push('--- ' + file.name + ' | ' + (file.dateIso || 'undated') + ' | ' + file.lines + ' lines ---');
      digestLines.push(firstLines(file.text, base.indexOf('readme') === 0 ? 35 : 45, 1500));
    });
    if (!excerptFiles.length) digestLines.push('(no readable code or text files were found in the archive)');
    var codeNotes = collectEvidenceCodeNotes(files);
    if (codeNotes.length) {
      digestLines.push('', 'CODE NOTES (TODO, FIXME and prototype markers):');
      codeNotes.forEach(function (noteLine) { digestLines.push(noteLine); });
    }
    var allWarnings = (meta.warnings || []).slice(0, 6);
    if (allWarnings.length) digestLines.push('', 'NOTES: ' + allWarnings.join(' '));
    return {
      id: '',
      kind: 'zip',
      name: fileName,
      addedAt: new Date().toISOString(),
      fileCount: fileCount,
      codeFileCount: codeFileCount,
      filesInPeriod: meta.filesInPeriod || 0,
      totalBytes: bufferBytes,
      languages: topLanguages(languages, 12),
      firstDate: meta.firstDate || '',
      lastDate: meta.lastDate || '',
      dateNote: 'zip entry timestamps',
      commitCount: 0,
      commitsInPeriod: 0,
      authors: [],
      commits: [],
      digest: capDigestText(digestLines.join('\n')),
      notes: (codeFileCount ? formatNumber(codeFileCount) + ' code/text file(s) read from the zip. ' : '') + (allWarnings[0] || '')
    };
  }

  function isoDateFromDate(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  /* ── GitHub / GitLab repository fetch and CMS OAuth connections ── */

  function describeEvidenceFetchError(errorCode, result) {
    var detail = result && result.detail ? ' ' + result.detail : '';
    var messages = {
      not_configured: 'Large-file download is not enabled on this field (allowFileFetch).',
      blocked_host: 'This host is not in the allowed hosts list for the field.',
      invalid_url: 'The file link is invalid.',
      too_large: 'The file is larger than the allowed limit.',
      http_error: 'The host answered with an error' + (result && result.status ? ' (HTTP ' + result.status + ')' : '') + '.',
      timeout: 'The download did not finish in time.',
      network: 'The file could not be downloaded. The host may be unreachable or may not allow browser downloads (CORS).',
      cancelled: 'The download was cancelled.'
    };
    return (messages[errorCode] || ('The file could not be downloaded (' + errorCode + ').')) + detail;
  }

  function describeRepoFetchBlock(errorCode, url) {
    var host = 'the repository host';
    try { host = new URL(url).hostname; } catch (error) { /* keep generic host text */ }
    return 'The CMS field is not allowed to read ' + host + ' (' + (errorCode === 'blocked_host' ? 'this host is blocked' : 'large-file download is not enabled') + '). Ask the CMS admin to turn on Large-file download (allowFileFetch) and add ' + host + ' to the allowed hosts, or upload a source zip instead.';
  }

  function parseRepositoryInput(rawValue, providerChoice) {
    var raw = String(rawValue || '').trim();
    if (!raw) throw new Error('Enter a repository such as owner/repo or https://github.com/owner/repo.');
    var provider = providerChoice === 'gitlab' ? 'gitlab' : 'github';
    var cleaned = raw.replace(/^git@([^:]+):/i, 'https://$1/').replace(/\.git$/i, '').replace(/\/+$/, '');
    var pathValue = cleaned;
    var hostMatch = cleaned.match(/^https?:\/\/([^/]+)\/(.+)$/i);
    if (hostMatch) {
      var host = hostMatch[1].toLowerCase();
      pathValue = hostMatch[2];
      if (host.indexOf('gitlab') !== -1) provider = 'gitlab';
      else if (host.indexOf('github') !== -1) provider = 'github';
    }
    var segments = pathValue.replace(/^\/+/, '').split('/').filter(function (segment) { return !!segment; });
    var branch = '';
    var treeIndex = -1;
    for (var index = 2; index < segments.length; index += 1) {
      if (segments[index] === 'tree') { treeIndex = index; break; }
    }
    if (treeIndex !== -1) {
      branch = decodeURIComponent(segments[treeIndex + 1] || '');
      segments = segments.slice(0, treeIndex);
      if (segments.length && segments[segments.length - 1] === '-') segments = segments.slice(0, segments.length - 1);
    }
    if (segments.length < 2) throw new Error('The repository address is not recognized. Use owner/repo or a full GitHub or GitLab URL.');
    if (provider === 'github' && segments.length !== 2) throw new Error('GitHub repositories use the owner/repo form. For a self-hosted or nested host, upload a source zip instead.');
    var projectPath = segments.join('/');
    return {
      provider: provider,
      projectPath: projectPath,
      branch: branch,
      webUrl: (provider === 'gitlab' ? 'https://gitlab.com/' : 'https://github.com/') + projectPath
    };
  }

  function fetchTextViaCms(url) {
    return new Promise(function (resolve, reject) {
      function tryFileContent(lastError) {
        if (typeof tool.requestFileContent !== 'function') {
          reject(lastError || new Error('The CMS does not provide requestFileBinary or requestFileContent on this field.'));
          return;
        }
        tool.requestFileContent(url, function (contentError, content) {
          if (!contentError && typeof content === 'string' && content.trim()) { resolve(content); return; }
          reject(lastError || new Error(contentError || ('The CMS could not read ' + url)));
        });
      }
      if (typeof tool.requestFileBinary !== 'function') { tryFileContent(null); return; }
      try {
        tool.requestFileBinary({ url: url, maxBytes: 8 * 1024 * 1024, timeoutMs: 30000 }, function (errorCode, result) {
          if (!errorCode && result) {
            var text = '';
            var bytes = bytesFromBinaryResult(result);
            if (bytes) text = decodeUtf8Bytes(bytes);
            if (text.trim()) { resolve(text); return; }
            reject(new Error('The response from ' + url + ' was empty.'));
            return;
          }
          if (errorCode === 'http_error') {
            var status = result && result.status ? ' (HTTP ' + result.status + ')' : '';
            reject(new Error('The repository host answered with an error' + status + '. Check that the repository exists, the name and branch are correct, and that any private repository is accessible through the CMS external connection. You can also upload a source zip.'));
            return;
          }
          if (errorCode === 'not_configured' || errorCode === 'blocked_host') {
            tryFileContent(new Error(describeRepoFetchBlock(errorCode, url)));
            return;
          }
          reject(new Error(describeEvidenceFetchError(errorCode, result)));
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  function fetchJsonViaCms(url) {
    return fetchTextViaCms(url).then(function (text) {
      try { return JSON.parse(text); } catch (error) {
        throw new Error('The response from ' + url + ' was not valid JSON. If the host returned an HTML page, the repository is private or the host blocked the request. For a private repository, connect it through CMS external connections or upload a source zip.');
      }
    });
  }

  function repositoryCodeCandidates(treeRaw, isGitLab) {
    var candidates = [];
    (treeRaw || []).forEach(function (entry) {
      if (!entry || typeof entry !== 'object') return;
      if (entry.type && entry.type !== 'blob') return;
      var entryPath = String(entry.path || entry.name || '');
      if (!entryPath) return;
      if (EVIDENCE_SKIP_DIR_PATTERN.test(entryPath) || EVIDENCE_SKIP_FILE_PATTERN.test(entryPath)) return;
      var ext = pathExtension(entryPath);
      var baseName = entryPath.split('/').pop().toLowerCase();
      var textLike = !!(ext && (CODE_LANGUAGE_EXTENSIONS[ext] || TEXT_ONLY_EXTENSIONS[ext]));
      if (!textLike && (baseName.indexOf('readme') === 0 || baseName === 'dockerfile' || baseName === 'makefile')) textLike = true;
      if (!textLike || !ext) return;
      if (baseName.indexOf('readme') === 0) return;
      var entrySize = Number(entry.size) || 0;
      if (entrySize && entrySize > EVIDENCE_MAX_TEXT_FILE_BYTES) return;
      candidates.push({ name: entryPath, sha: String(entry.sha || entry.id || ''), size: entrySize, text: '' });
    });
    var themeKeywords = evidenceFocusKeywords();
    var taskWords = frequentTaskWords();
    candidates.forEach(function (candidate) {
      candidate.score = evidenceFileScore(candidate, themeKeywords, taskWords);
    });
    candidates.sort(function (left, right) { return right.score - left.score; });
    return candidates.slice(0, EVIDENCE_MAX_REPO_FILE_FETCHES);
  }

  function fetchRepositoryCodeFiles(repoApiUrl, resolvedBranch, treeRaw, isGitLab, warnings) {
    var candidates = repositoryCodeCandidates(treeRaw, isGitLab);
    var files = [];
    var bytesBudget = EVIDENCE_MAX_TOTAL_TEXT_BYTES;
    var chain = Promise.resolve();
    candidates.forEach(function (candidate) {
      chain = chain.then(function () {
        if (bytesBudget <= 0 || files.length >= EVIDENCE_MAX_REPO_FILE_FETCHES) return null;
        var fileUrl = '';
        if (isGitLab) {
          fileUrl = repoApiUrl + '/repository/files/' + encodeURIComponent(candidate.name) + '/raw?ref=' + encodeURIComponent(resolvedBranch);
        } else {
          if (!candidate.sha) return null;
          fileUrl = repoApiUrl + '/git/blobs/' + encodeURIComponent(candidate.sha);
        }
        return fetchTextViaCms(fileUrl).then(function (text) {
          var content = text;
          if (!isGitLab) {
            try {
              var blob = JSON.parse(text);
              content = blob && blob.content ? decodeUtf8Bytes(base64BytesToUint8(blob.content)) : '';
            } catch (error) { content = ''; }
          }
          if (!content || !content.trim()) return;
          if (content.length > EVIDENCE_MAX_TEXT_FILE_BYTES) return;
          if (content.indexOf('\u0000') !== -1) return;
          bytesBudget -= content.length;
          files.push({
            name: candidate.name,
            ext: pathExtension(candidate.name),
            dateIso: '',
            size: content.length,
            lines: content.split(/\r?\n/).length,
            text: content
          });
        }).catch(function (error) {
          if (warnings.length < 8) warnings.push('Could not read ' + candidate.name + ' (' + (error && error.message ? error.message : 'file error') + ').');
        });
      });
    });
    return chain.then(function () { return files; });
  }

  function fetchRepositoryEvidenceViaPublicChannel(parsed, branchChoice) {
    var isGitLab = parsed.provider === 'gitlab';
    var repoApiUrl = isGitLab
      ? 'https://gitlab.com/api/v4/projects/' + encodeURIComponent(parsed.projectPath)
      : 'https://api.github.com/repos/' + parsed.projectPath.split('/').map(encodeURIComponent).join('/');
    var period = claimPeriodInfo();
    var repoInfo = {};
    var resolvedBranch = branchChoice || parsed.branch || '';
    var commitsRaw = [];
    var treeRaw = [];
    var readmeText = '';
    var codeWarnings = [];
    return fetchJsonViaCms(repoApiUrl).then(function (info) {
      repoInfo = info || {};
      if (!resolvedBranch) resolvedBranch = repoInfo.default_branch || 'main';
      var commitsUrl = isGitLab
        ? repoApiUrl + '/repository/commits?per_page=100'
        : repoApiUrl + '/commits?per_page=100';
      if (period.configured) {
        commitsUrl += '&since=' + encodeURIComponent(period.start + 'T00:00:00Z') + '&until=' + encodeURIComponent(period.end + 'T23:59:59Z');
      }
      return fetchJsonViaCms(commitsUrl);
    }).then(function (commits) {
      commitsRaw = Array.isArray(commits) ? commits : [];
      var treeUrl = isGitLab
        ? repoApiUrl + '/repository/tree?recursive=true&per_page=100&ref=' + encodeURIComponent(resolvedBranch)
        : repoApiUrl + '/git/trees/' + encodeURIComponent(resolvedBranch) + '?recursive=1';
      return fetchJsonViaCms(treeUrl);
    }).then(function (tree) {
      if (isGitLab) treeRaw = Array.isArray(tree) ? tree : [];
      else treeRaw = tree && Array.isArray(tree.tree) ? tree.tree : [];
      var readmeUrl = '';
      if (isGitLab) {
        var readmeEntry = '';
        treeRaw.forEach(function (entry) {
          var entryPath = String(entry && entry.path ? entry.path : '');
          if (/^readme(\.[a-z0-9]+)?$/i.test(entryPath)) readmeEntry = entryPath;
        });
        if (readmeEntry) readmeUrl = repoApiUrl + '/repository/files/' + encodeURIComponent(readmeEntry) + '/raw?ref=' + encodeURIComponent(resolvedBranch);
      } else {
        readmeUrl = repoApiUrl + '/readme';
      }
      if (!readmeUrl) return '';
      return fetchTextViaCms(readmeUrl).then(function (text) {
        if (isGitLab) return text;
        try {
          var parsedReadme = JSON.parse(text);
          if (parsedReadme && parsedReadme.content) return decodeUtf8Bytes(base64BytesToUint8(parsedReadme.content));
        } catch (error) { /* fall through */ }
        return '';
      }, function () { return ''; });
    }).then(function (readmeResult) {
      readmeText = readmeResult || '';
      return fetchRepositoryCodeFiles(repoApiUrl, resolvedBranch, treeRaw, isGitLab, codeWarnings).then(function (files) {
        return buildRepoEvidenceSource(parsed, resolvedBranch, repoInfo, commitsRaw, treeRaw, readmeText, isGitLab, files, codeWarnings);
      });
    });
  }

  function connectionProviderDisplayName(provider) {
    if (provider === 'gitlab') return 'GitLab';
    if (provider === 'github') return 'GitHub';
    return provider ? String(provider) : 'the repository host';
  }

  function describeConnectionError(errorCode, result, provider) {
    var providerName = connectionProviderDisplayName(provider);
    var code = String(errorCode || 'internal_error');
    var detail = result && result.detail ? ' ' + truncate(String(result.detail).replace(/\s+/g, ' '), 180) : '';
    if (code === 'not_configured') return 'External connections are not enabled on this field. Ask the CMS admin to turn on Allow external connections and connect ' + providerName + ' in Settings -> External Connections, or upload a source zip. Public repositories can still be read through the CMS file channel.';
    if (code === 'not_connected') return providerName + ' is not connected in the CMS. Connect it in Settings -> External Connections, or upload a source zip. (' + code + ')';
    if (code === 'reauthorization_required') return providerName + ' needs reauthorization. Reconnect ' + providerName + ' in Settings -> External Connections, then try again, or upload a source zip. (' + code + ')';
    if (code === 'forbidden_scope') return 'The ' + providerName + ' connection or field permissions do not cover repository reading. Ask the admin to review the connection scopes and Allow external connections in Settings -> External Connections, or upload a source zip. (' + code + ')';
    if (code === 'repository_private') return 'This repository is private or was not found for the ' + providerName + ' connection. Connect or reconnect ' + providerName + ' in Settings -> External Connections with access to this repository, or upload a source zip. (' + code + ')';
    if (code === 'not_found') return 'Repository or branch not found in ' + providerName + '. Check the owner/repo and branch, or upload a source zip. (' + code + ')';
    if (code === 'rate_limited') {
      var retryNote = result && result.retryAfterSeconds ? ' Try again in ' + result.retryAfterSeconds + ' second(s).' : ' Try again later.';
      return providerName + ' rate limit reached.' + retryNote + ' Or upload a source zip. (' + code + ')';
    }
    if (code === 'too_large') return 'The ' + providerName + ' repository response exceeded the CMS size limit. Upload a source zip instead. (' + code + ')';
    if (code === 'timeout') return 'The ' + providerName + ' request through the CMS connection timed out. Try again or upload a source zip. (' + code + ')';
    if (code === 'unsupported') return 'This provider does not support repository reading through CMS external connections. Upload a source zip instead. (' + code + ')';
    if (code === 'invalid_input') return 'The repository address or branch is not valid for the ' + providerName + ' connection. Check owner/repo and the branch name.' + detail + ' (' + code + ')';
    if (code === 'unauthorized') return 'Your CMS session is not authorized to use the ' + providerName + ' connection. Sign in again and retry. (' + code + ')';
    if (code === 'blocked_host') return 'The ' + providerName + ' host is blocked by the CMS connection settings. Ask the admin to review the connection in Settings -> External Connections. (' + code + ')';
    return 'The ' + providerName + ' connection failed (' + code + '). Try again later or upload a source zip.' + detail;
  }

  function connectionFetchError(errorCode, result, provider) {
    var code = errorCode || 'internal_error';
    var error = new Error(describeConnectionError(code, result, provider));
    error.code = code;
    error.result = result || null;
    return error;
  }

  function canFallbackToPublicRepositoryChannel(error) {
    var code = error && error.code ? String(error.code) : '';
    return code === 'not_configured' || code === 'not_connected' || code === 'reauthorization_required' || code === 'forbidden_scope' || code === 'unauthorized';
  }

  function buildConnectionRepositorySource(parsed, branchChoice, result) {
    var repository = result && result.repository && typeof result.repository === 'object' ? result.repository : {};
    var provider = String(result && result.provider ? result.provider : parsed.provider).toLowerCase();
    if (provider !== 'gitlab' && provider !== 'github') provider = parsed.provider;
    var fullName = String(repository.fullName || parsed.projectPath || '');
    var defaultBranch = String(repository.defaultBranch || '');
    var resolvedBranch = String(result && result.branch || branchChoice || parsed.branch || defaultBranch || 'main');
    var resolvedParsed = {
      provider: provider,
      projectPath: fullName,
      branch: parsed.branch || '',
      webUrl: String(repository.url || parsed.webUrl || '')
    };
    var repoInfo = {
      full_name: fullName,
      description: repository.description || '',
      default_branch: defaultBranch || resolvedBranch,
      language: repository.language || '',
      private: repository.private === true,
      visibilityKnown: typeof repository.private === 'boolean'
    };
    var commitsRaw = (result && Array.isArray(result.commits) ? result.commits : []).map(function (commit) {
      if (!commit || typeof commit !== 'object') return null;
      var sha = String(commit.sha || '');
      var dateText = String(commit.date || '');
      var authorName = String(commit.author || '');
      var message = String(commit.message || '');
      if (provider === 'gitlab') {
        return {
          short_id: sha.slice(0, 7),
          created_at: dateText,
          author_name: authorName,
          title: message.split('\n')[0].trim(),
          message: message
        };
      }
      return {
        sha: sha,
        author: { login: authorName },
        commit: {
          author: { name: authorName, date: dateText },
          message: message
        }
      };
    }).filter(function (commit) { return !!commit; });
    var treeRaw = result && Array.isArray(result.tree) ? result.tree : [];
    var readmeText = result && result.readme && typeof result.readme.text === 'string' ? result.readme.text : '';
    var files = [];
    var truncatedFileCount = 0;
    (result && Array.isArray(result.files) ? result.files : []).forEach(function (file) {
      if (!file || typeof file !== 'object') return;
      if (file.truncated) truncatedFileCount += 1;
      var filePath = String(file.path || '');
      var content = String(file.text == null ? '' : file.text);
      if (!filePath || !content.trim() || content.indexOf('\u0000') !== -1) return;
      files.push({
        name: filePath,
        ext: pathExtension(filePath),
        dateIso: '',
        size: Number(file.size) || content.length,
        lines: content.split(/\r?\n/).length,
        text: content
      });
    });
    var warnings = (result && Array.isArray(result.warnings) ? result.warnings : []).map(function (warning) { return String(warning || ''); }).filter(Boolean);
    if (truncatedFileCount) warnings.push(truncatedFileCount + ' source file(s) were truncated by the CMS connection size limit.');
    if (result && result.truncated) warnings.push('The CMS connection reported a truncated repository response.');
    return buildRepoEvidenceSource(resolvedParsed, resolvedBranch, repoInfo, commitsRaw, treeRaw, readmeText, provider === 'gitlab', files, warnings);
  }

  function fetchRepositoryEvidenceViaConnection(parsed, branchChoice) {
    return new Promise(function (resolve, reject) {
      if (typeof tool.requestConnection !== 'function') {
        reject(connectionFetchError('not_configured', null, parsed.provider));
        return;
      }
      var period = claimPeriodInfo();
      var options = {
        provider: parsed.provider,
        action: 'repositoryEvidence',
        repository: parsed.projectPath,
        includeFiles: true,
        maxFiles: EVIDENCE_MAX_REPO_FILE_FETCHES,
        maxBytesPerFile: EVIDENCE_MAX_TEXT_FILE_BYTES
      };
      var wantedBranch = branchChoice || parsed.branch || '';
      if (wantedBranch) options.branch = wantedBranch;
      if (period.configured) {
        options.since = period.start;
        options.until = period.end;
      }
      try {
        tool.requestConnection(options, function (errorCode, result) {
          if (errorCode || !result) {
            reject(connectionFetchError(errorCode || 'internal_error', result, parsed.provider));
            return;
          }
          try {
            resolve(buildConnectionRepositorySource(parsed, branchChoice, result));
          } catch (error) {
            reject(error);
          }
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  function fetchRepositoryEvidence(parsed, branchChoice) {
    if (typeof tool.requestConnection !== 'function') {
      return fetchRepositoryEvidenceViaPublicChannel(parsed, branchChoice);
    }
    return fetchRepositoryEvidenceViaConnection(parsed, branchChoice).catch(function (connectionError) {
      if (!canFallbackToPublicRepositoryChannel(connectionError)) throw connectionError;
      return fetchRepositoryEvidenceViaPublicChannel(parsed, branchChoice).catch(function (publicError) {
        if (publicError && publicError.message) connectionError.message += ' Public file channel: ' + publicError.message;
        throw connectionError;
      });
    });
  }

  function connectionStatusText(connection) {
    var providerName = connectionProviderDisplayName(connection.provider);
    var label = connection.label || providerName;
    var account = connection.accountName ? ' (' + connection.accountName + ')' : '';
    var status = connection.status ? ' - ' + connection.status : '';
    return providerName + ': ' + label + account + status;
  }

  function renderRepositoryConnectionStatus(errorCode, connections) {
    var note = byId('sred-repo-connection-note');
    if (!note) return;
    note.hidden = false;
    if (errorCode) {
      if (errorCode === 'not_configured') note.textContent = 'External connections are not enabled on this field yet. Ask the CMS admin to turn on Allow external connections; public repositories can use the CMS file channel and private repositories can use a source zip.';
      else if (errorCode === 'unauthorized') note.textContent = 'Sign in to the CMS again to check GitHub and GitLab connections.';
      else note.textContent = 'Could not read the CMS external connections (' + errorCode + '). Private repositories need a connection or a source zip.';
      return;
    }
    var repoConnections = (connections || []).filter(function (connection) {
      var provider = String(connection && connection.provider || '').toLowerCase();
      return provider === 'github' || provider === 'gitlab';
    });
    if (!repoConnections.length) {
      note.textContent = 'No GitHub or GitLab connection is available for this field. Ask the admin to connect one in Settings -> External Connections, or upload a source zip for private repositories.';
      return;
    }
    note.textContent = 'CMS repository connections: ' + repoConnections.map(connectionStatusText).join('; ') + '. Private repositories use this OAuth connection; reconnect in Settings -> External Connections if authorization expires.';
  }

  function refreshRepositoryConnectionStatus() {
    var note = byId('sred-repo-connection-note');
    if (!note) return;
    if (typeof tool.requestConnections !== 'function') {
      note.hidden = false;
      note.textContent = 'External connections are not available on this host. Public repositories use the CMS file channel; upload a source zip for private repositories.';
      return;
    }
    note.hidden = false;
    note.textContent = 'Checking GitHub and GitLab connections...';
    try {
      tool.requestConnections(function (errorCode, connections) {
        renderRepositoryConnectionStatus(errorCode, connections);
      });
    } catch (error) {
      renderRepositoryConnectionStatus('internal_error', []);
    }
  }

  function buildRepoEvidenceSource(parsed, resolvedBranch, repoInfo, commitsRaw, treeRaw, readmeText, isGitLab, files, warnings) {
    var period = claimPeriodInfo();
    var commits = commitsRaw.map(function (rawCommit) {
      if (!rawCommit || typeof rawCommit !== 'object') return null;
      if (isGitLab) {
        return {
          sha: String(rawCommit.short_id || String(rawCommit.id || '').slice(0, 7)),
          date: String(rawCommit.created_at || rawCommit.committed_date || '').slice(0, 10),
          author: String(rawCommit.author_name || rawCommit.committer_name || ''),
          subject: String(rawCommit.title || String(rawCommit.message || '').split('\n')[0] || '').trim(),
          files: []
        };
      }
      var commitInfo = rawCommit.commit || {};
      var authorInfo = commitInfo.author || {};
      return {
        sha: String(rawCommit.sha || '').slice(0, 7),
        date: String(authorInfo.date || '').slice(0, 10),
        author: String(authorInfo.name || (rawCommit.author && rawCommit.author.login) || ''),
        subject: String(commitInfo.message || '').split('\n')[0].trim(),
        files: []
      };
    }).filter(function (commit) { return !!commit && !!commit.sha; });
    var inPeriod = [];
    var outsideCount = 0;
    commits.forEach(function (commit) {
      if (!period.configured) { inPeriod.push(commit); return; }
      if (commit.date && commit.date >= period.start && commit.date <= period.end) inPeriod.push(commit);
      else outsideCount += 1;
    });
    var blobEntries = [];
    var languages = {};
    var topFolders = {};
    var codeFileCount = 0;
    var totalBytes = 0;
    treeRaw.forEach(function (entry) {
      if (!entry || typeof entry !== 'object') return;
      if (entry.type && entry.type !== 'blob') return;
      var entryPath = String(entry.path || entry.name || '');
      if (!entryPath) return;
      if (EVIDENCE_SKIP_DIR_PATTERN.test(entryPath) || EVIDENCE_SKIP_FILE_PATTERN.test(entryPath)) return;
      blobEntries.push(entryPath);
      totalBytes += Number(entry.size) || 0;
      var ext = pathExtension(entryPath);
      if (ext && CODE_LANGUAGE_EXTENSIONS[ext]) { languages[ext] = (languages[ext] || 0) + 1; codeFileCount += 1; }
      var folder = entryPath.indexOf('/') !== -1 ? entryPath.split('/')[0] : '(root)';
      topFolders[folder] = (topFolders[folder] || 0) + 1;
    });
    var authors = [];
    commits.forEach(function (commit) {
      if (commit.author && authors.indexOf(commit.author) === -1) authors.push(commit.author);
    });
    var dates = commits.map(function (commit) { return commit.date; }).filter(function (date) { return validIsoDate(date); }).sort();
    var sortedInPeriod = inPeriod.slice().sort(function (left, right) { return String(right.date).localeCompare(String(left.date)); });
    var siteLabel = isGitLab ? 'GITLAB' : 'GITHUB';
    var digestLines = [];
    digestLines.push(siteLabel + ' REPOSITORY: ' + parsed.projectPath + ' (branch ' + resolvedBranch + ')');
    if (repoInfo.description) digestLines.push('Description: ' + truncate(String(repoInfo.description).replace(/\s+/g, ' '), 400));
    if (repoInfo.language) digestLines.push('Primary language (host estimate): ' + repoInfo.language);
    if (repoInfo.default_branch) digestLines.push('Default branch: ' + repoInfo.default_branch);
    if (repoInfo.private === true) digestLines.push('Visibility: private repository (read through the CMS OAuth connection)');
    digestLines.push('Commits returned by the host API: ' + commits.length + ' (newest first, up to 100)' + (period.configured ? '; inside ' + claimYearLabel() + ': ' + inPeriod.length + '; outside or undated: ' + outsideCount : '; claim year not set'));
    if (dates.length) digestLines.push('Commit date range: ' + dates[0] + ' to ' + dates[dates.length - 1]);
    digestLines.push('File tree entries considered: ' + blobEntries.length + ' file(s); ' + codeFileCount + ' code/text file(s)');
    var folderText = topCountsText(topFolders, 8);
    if (folderText) digestLines.push('Top folders (file count): ' + folderText);
    var extText = languageNamesSummary(languages);
    if (extText) digestLines.push('Languages (file count): ' + extText);
    digestLines.push('');
    digestLines.push('COMMITS INSIDE THE CLAIM PERIOD (date | sha | author | subject):');
    sortedInPeriod.slice(0, 160).forEach(function (commit) {
      digestLines.push((commit.date || 'undated') + ' | ' + commit.sha + ' | ' + (commit.author || 'unknown') + ' | ' + commit.subject);
    });
    if (!inPeriod.length) digestLines.push('(no commits inside the claim period returned)');
    if (readmeText && readmeText.trim()) {
      digestLines.push('');
      digestLines.push('README EXCERPT:');
      digestLines.push(firstLines(readmeText, 30, 1400));
    }
    var codeFiles = files || [];
    if (codeFiles.length) {
      digestLines.push('');
      digestLines.push('KEY SOURCE FILES READ (' + codeFiles.length + ' file(s) from the repository tree):');
      pickEvidenceExcerptFiles(codeFiles).forEach(function (file) {
        digestLines.push('--- ' + file.name + ' | ' + file.lines + ' lines ---');
        digestLines.push(firstLines(file.text, 45, 1500));
      });
      var repoNotes = collectEvidenceCodeNotes(codeFiles);
      if (repoNotes.length) {
        digestLines.push('', 'CODE NOTES (TODO, FIXME and prototype markers):');
        repoNotes.forEach(function (noteLine) { digestLines.push(noteLine); });
      }
    }
    var repoWarnings = (warnings || []).slice(0, 6);
    if (repoWarnings.length) digestLines.push('', 'NOTES: ' + repoWarnings.join(' '));
    var storedCommits = sortedInPeriod.concat(commits.filter(function (commit) { return inPeriod.indexOf(commit) === -1; })).slice(0, EVIDENCE_MAX_COMMITS_STORED).map(function (commit) {
      return { sha: commit.sha, date: commit.date, author: commit.author, subject: commit.subject, files: [] };
    });
    var notesList = ['Latest ' + commits.length + ' commit(s) returned by the host API (up to 100 per request).'];
    if (repoInfo.private === true) notesList.push('Private repository read through the CMS OAuth connection.');
    if (isGitLab && blobEntries.length >= 100) notesList.push('File tree shows the first 100 entries from the GitLab API.');
    if (codeFiles.length) notesList.push(codeFiles.length + ' key source file(s) read from the repository tree.');
    if (repoWarnings.length) notesList.push(repoWarnings[0]);
    if (period.configured && outsideCount) notesList.push(outsideCount + ' fetched commit(s) fall outside the claim year and are excluded from the draft.');
    return {
      id: '',
      kind: parsed.provider,
      name: parsed.projectPath + '@' + resolvedBranch,
      addedAt: new Date().toISOString(),
      fileCount: blobEntries.length,
      codeFileCount: codeFileCount,
      filesInPeriod: 0,
      totalBytes: totalBytes,
      languages: topLanguages(languages, 12),
      firstDate: dates.length ? dates[0] : '',
      lastDate: dates.length ? dates[dates.length - 1] : '',
      dateNote: 'commit dates',
      commitCount: commits.length,
      commitsInPeriod: inPeriod.length,
      authors: authors,
      commits: storedCommits,
      digest: capDigestText(digestLines.join('\n')),
      notes: notesList.join(' ')
    };
  }

  /* ── Code evidence actions ───────────────────────── */

  function setEvidenceStatus(text) {
    setText(byId('sred-evidence-status'), text || '');
  }

  function updateEvidenceButtons() {
    var busy = ui.evidenceBusy;
    ['sred-code-zip-upload', 'sred-repo-fetch'].forEach(function (id) {
      var button = byId(id);
      if (button) button.setAttribute('data-unavailable', busy ? '1' : '0');
    });
  }

  function addEvidenceSource(source) {
    if (!source) return;
    source.id = 'src-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 10000).toString(36);
    state.evidenceSources.push(source);
    invalidateAnalysis();
    markDirty();
    if (ui.activeTab === 'evidence') renderEvidenceTab();
    renderStepUi();
    applyReadOnly(ui.readOnly);
    updateAiUi();
  }

  function removeEvidenceSource(sourceId) {
    if (ui.readOnly || !sourceId) return;
    var before = (state.evidenceSources || []).length;
    state.evidenceSources = (state.evidenceSources || []).filter(function (source) { return source.id !== sourceId; });
    if (state.evidenceSources.length === before) return;
    invalidateAnalysis();
    markDirty();
    renderEvidenceTab();
    renderStepUi();
    applyReadOnly(ui.readOnly);
    updateAiUi();
    notify('Evidence source removed. The AI draft no longer uses it.', 'info');
  }

  function runCodeZipUpload() {
    if (ui.readOnly || ui.evidenceBusy) return;
    if (typeof tool.requestUpload !== 'function') {
      notify('File upload is not enabled on this field (allowUpload).', 'warning');
      return;
    }
    ui.evidenceBusy = true;
    updateEvidenceButtons();
    applyReadOnly(ui.readOnly);
    setEvidenceStatus('Opening the file picker...');
    tool.requestUpload('.zip', function (error, file) {
      if (error || !file) {
        ui.evidenceBusy = false;
        updateEvidenceButtons();
        applyReadOnly(ui.readOnly);
        setEvidenceStatus('');
        notify('Upload failed: ' + (error || 'no file selected'), 'error');
        return;
      }
      if (typeof tool.requestFileBinary !== 'function') {
        ui.evidenceBusy = false;
        updateEvidenceButtons();
        applyReadOnly(ui.readOnly);
        setEvidenceStatus('');
        notify('Reading a zip needs the CMS large-file download channel (allowFileFetch). Fetch a repository through the CMS connection instead, or ask the CMS admin to enable large-file download.', 'warning');
        return;
      }
      setEvidenceStatus('Downloading ' + file.name + ' (' + formatBytesLabel(file.size) + ')...');
      tool.requestFileBinary({ url: file.url, maxBytes: EVIDENCE_MAX_ZIP_BYTES, timeoutMs: 60000 }, function (fetchError, result) {
        if (fetchError || !result) {
          ui.evidenceBusy = false;
          updateEvidenceButtons();
          applyReadOnly(ui.readOnly);
          setEvidenceStatus('');
          notify('Could not download the zip: ' + describeEvidenceFetchError(fetchError, result), 'error');
          return;
        }
        var bytes = bytesFromBinaryResult(result);
        if (!bytes) {
          ui.evidenceBusy = false;
          updateEvidenceButtons();
          applyReadOnly(ui.readOnly);
          setEvidenceStatus('');
          notify('The zip download returned no bytes.', 'error');
          return;
        }
        var buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
        setEvidenceStatus('Reading the file list from ' + file.name + '...');
        analyzeZipBuffer(buffer, file.name).then(function (source) {
          ui.evidenceBusy = false;
          updateEvidenceButtons();
          setEvidenceStatus('');
          addEvidenceSource(source);
          notify('Code evidence added from ' + file.name + ': ' + formatNumber(source.codeFileCount) + ' code/text file(s).', 'success');
        }, function (analyzeError) {
          ui.evidenceBusy = false;
          updateEvidenceButtons();
          applyReadOnly(ui.readOnly);
          setEvidenceStatus('');
          notify('Zip not loaded: ' + (analyzeError && analyzeError.message ? analyzeError.message : 'invalid archive'), 'error');
        });
      });
    });
  }

  function runRepoFetch() {
    if (ui.readOnly || ui.evidenceBusy) return;
    var providerSelect = byId('sred-repo-provider');
    var urlInput = byId('sred-repo-url');
    var branchInput = byId('sred-repo-branch');
    var providerChoice = providerSelect ? providerSelect.value : 'github';
    var rawUrl = urlInput ? String(urlInput.value || '').trim() : '';
    var branchChoice = branchInput ? String(branchInput.value || '').trim() : '';
    var parsed;
    try {
      parsed = parseRepositoryInput(rawUrl, providerChoice);
    } catch (error) {
      setEvidenceStatus('');
      notify(error && error.message ? error.message : 'Enter a repository address.', 'warning');
      return;
    }
    ui.evidenceBusy = true;
    updateEvidenceButtons();
    applyReadOnly(ui.readOnly);
    setEvidenceStatus('Reading ' + parsed.projectPath + ' from ' + evidenceKindLabel(parsed.provider) + '...');
    fetchRepositoryEvidence(parsed, branchChoice).then(function (source) {
      ui.evidenceBusy = false;
      updateEvidenceButtons();
      setEvidenceStatus('');
      addEvidenceSource(source);
      notify('Repository evidence added: ' + formatNumber(source.fileCount) + ' file(s), ' + formatNumber(source.commitsInPeriod) + ' commit(s) inside the claim year.', 'success');
    }, function (error) {
      ui.evidenceBusy = false;
      updateEvidenceButtons();
      applyReadOnly(ui.readOnly);
      var message = error && error.message ? error.message : 'The repository could not be read.';
      setEvidenceStatus(message);
      refreshRepositoryConnectionStatus();
      notify('Repository fetch failed: ' + message, 'error');
    });
  }

  /* ── Code evidence rendering ─────────────────────── */

  function renderEvidenceTab() {
    updateEvidenceButtons();
    refreshRepositoryConnectionStatus();
    renderSourceList();
    renderSourceSummary();
    renderCommitTable();
    renderEvidencePromptNote();
    applyReadOnly(ui.readOnly);
  }

  function renderSourceList() {
    var container = byId('sred-source-list');
    if (!container) return;
    var sources = state.evidenceSources || [];
    if (!sources.length) {
      container.innerHTML = '<p class="sred-empty">No code or repository evidence added yet. This step is optional when the task list descriptions already carry the technical detail.</p>';
      return;
    }
    var html = '<div class="sred-source-list">' + sources.map(function (source) {
      var metaParts = [];
      if (source.fileCount) metaParts.push(formatNumber(source.fileCount) + ' file(s)' + (source.codeFileCount ? ' (' + formatNumber(source.codeFileCount) + ' code/text)' : ''));
      if (source.commitCount) metaParts.push(formatNumber(source.commitCount) + ' commit(s)' + (source.commitsInPeriod ? ' (' + formatNumber(source.commitsInPeriod) + ' inside the claim year)' : ''));
      if (source.filesInPeriod) metaParts.push(formatNumber(source.filesInPeriod) + ' file(s) dated inside the claim year');
      if (source.totalBytes) metaParts.push(formatBytesLabel(source.totalBytes));
      if (source.firstDate && source.lastDate) metaParts.push('dates ' + source.firstDate + ' to ' + source.lastDate);
      return '<div class="sred-source-card" data-source-id="' + escapeHtml(source.id) + '">' +
        '<div class="sred-source-info">' +
          '<span class="sred-badge sred-badge-info">' + escapeHtml(evidenceKindLabel(source.kind)) + '</span>' +
          '<h3 class="sred-source-name">' + escapeHtml(source.name) + '</h3>' +
          '<p class="sred-source-meta">' + escapeHtml(metaParts.join(' | ') || 'Evidence digest ready.') + '</p>' +
          (source.notes ? '<p class="sred-source-meta">' + escapeHtml(source.notes) + '</p>' : '') +
        '</div>' +
        '<div class="sred-source-actions">' +
          '<button type="button" class="sred-btn sred-btn-small sred-btn-danger" data-action="remove-source" data-source-id="' + escapeHtml(source.id) + '" data-edit>Remove</button>' +
        '</div>' +
      '</div>';
    }).join('') + '</div>';
    container.innerHTML = html;
  }

  function renderSourceSummary() {
    var container = byId('sred-source-summary');
    if (!container) return;
    var stats = evidenceSummaryStats();
    if (!stats.sourceCount) {
      container.innerHTML = '<p class="sred-empty">Load evidence to see file, language and commit totals.</p>';
      return;
    }
    var kindLabels = Object.keys(stats.kindCount).map(function (kind) { return stats.kindCount[kind] + ' ' + evidenceKindLabel(kind); }).join(', ');
    var languages = languageNamesSummary(aggregateEvidenceLanguages());
    var html = '<div class="sred-stat-grid">' +
      statCardHtml('Sources', String(stats.sourceCount), kindLabels) +
      statCardHtml('Code/text files', formatNumber(stats.codeFileCount), formatNumber(stats.fileCount) + ' total file(s)') +
      statCardHtml('Commits', formatNumber(stats.commitCount), formatNumber(stats.commitsInPeriod) + ' inside the claim year') +
      statCardHtml('Authors', String(stats.authors.length), stats.authors.slice(0, 4).join(', ') || 'Not named') +
      '</div>';
    if (languages) html += '<p class="sred-field-hint">Languages: ' + escapeHtml(languages) + '</p>';
    if (stats.firstDate && stats.lastDate) html += '<p class="sred-field-hint">Dates found: ' + escapeHtml(stats.firstDate + ' to ' + stats.lastDate) + '</p>';
    container.innerHTML = html;
  }

  function renderCommitTable() {
    var container = byId('sred-commit-table');
    if (!container) return;
    var period = claimPeriodInfo();
    var rows = [];
    (state.evidenceSources || []).forEach(function (source) {
      (source.commits || []).forEach(function (commit) { rows.push({ commit: commit, source: source }); });
    });
    if (period.configured) {
      rows = rows.filter(function (row) { return row.commit.date && row.commit.date >= period.start && row.commit.date <= period.end; });
    }
    if (!rows.length) {
      container.innerHTML = '<p class="sred-empty">No commit history yet. Fetch a repository to see its commits.</p>';
      return;
    }
    rows.sort(function (left, right) { return String(right.commit.date).localeCompare(String(left.commit.date)); });
    var shown = rows.slice(0, 200);
    var tableRows = shown.map(function (row) {
      var commit = row.commit;
      var summaryHtml = escapeHtml(commit.subject || '') + (commit.files && commit.files.length ? '<span class="sred-auto-note">' + escapeHtml(commit.files.join(', ')) + '</span>' : '');
      return '<tr><td>' + escapeHtml(commit.date || '-') + '</td><td>' + escapeHtml(commit.author || '-') + '</td><td>' + escapeHtml(commit.sha || '-') + '</td><td>' + summaryHtml + '</td><td>' + escapeHtml(row.source.name) + '</td></tr>';
    }).join('');
    container.innerHTML = '<table class="sred-table"><thead><tr><th>Date</th><th>Author</th><th>Commit</th><th>Summary</th><th>Source</th></tr></thead><tbody>' + tableRows + '</tbody></table>' +
      (rows.length > shown.length ? '<p class="sred-field-hint">Showing the newest ' + shown.length + ' of ' + rows.length + ' commit(s) inside the claim period. The AI digest is capped too.</p>' : '');
  }

  function renderEvidencePromptNote() {
    var container = byId('sred-evidence-prompt-note');
    if (!container) return;
    var stats = evidenceSummaryStats();
    var taskCount = getTaskList().length;
    var parts = [];
    parts.push('<ul class="sred-list-plain">');
    parts.push('<li><strong>Task records:</strong> ' + (taskCount ? formatNumber(taskCount) + ' task(s) loaded from ' + escapeHtml((state.tasks && state.tasks.sourceName) || 'task export') : 'none yet - load the task list in step 2') + '.</li>');
    parts.push('<li><strong>Code evidence:</strong> ' + (stats.sourceCount ? formatNumber(stats.codeFileCount) + ' code/text file(s) and ' + formatNumber(stats.commitCount) + ' commit(s) (' + formatNumber(stats.commitsInPeriod) + ' inside the claim year) from ' + stats.sourceCount + ' source(s)' : 'none yet - this step is optional') + '.</li>');
    parts.push('<li><strong>Draft rules:</strong> citations may only use task IDs from the task list. Commit messages, file paths and counts are context only and never appear in the narrative text.</li>');
    parts.push('</ul>');
    if (!aiAvailable()) parts.push('<div class="sred-check-box is-warn"><p><strong>AI drafting is not enabled on this field.</strong> Use the evidence as notes and write the narrative manually in step 4.</p></div>');
    else if (!taskCount) parts.push('<div class="sred-check-box is-warn"><p><strong>Load the task list first.</strong> The AI draft always cites task IDs from the task export.</p></div>');
    container.innerHTML = parts.join('');
  }

  /* ── Step sidebar progress and navigation ────────── */

  function computeStepStates() {
    var states = {};
    var period = claimPeriodInfo();
    var projectTitle = state.project.title && state.project.title.trim();
    if (projectTitle && period.configured) states.project = { flag: 'Done', tone: 'good', done: true };
    else states.project = { flag: projectTitle ? 'Review' : 'To do', tone: projectTitle ? 'warn' : '', done: false };

    var taskCount = getTaskList().length;
    states.tasks = taskCount ? { flag: formatNumber(taskCount) + ' loaded', tone: 'good', done: true } : { flag: 'To do', tone: '', done: false };

    var stats = evidenceSummaryStats();
    states.evidence = stats.sourceCount
      ? { flag: stats.sourceCount + ' source' + (stats.sourceCount === 1 ? '' : 's'), tone: 'good', done: true }
      : { flag: 'Optional', tone: '', done: false };

    var hasCited = LINE_KEYS.every(function (key) { return (state.narrative.cited['line' + key] || []).length > 0; });
    var hasPasteable = LINE_KEYS.every(function (key) { return (state.narrative.pasteable['line' + key] || []).length > 0; });
    var hasAnyNarrative = LINE_KEYS.some(function (key) { return (state.narrative.cited['line' + key] || []).length > 0 || (state.narrative.pasteable['line' + key] || []).length > 0; });
    if (hasCited && hasPasteable) states.narrative = { flag: 'Done', tone: 'good', done: true };
    else if (hasAnyNarrative) states.narrative = { flag: 'In progress', tone: 'warn', done: false };
    else states.narrative = { flag: 'To do', tone: '', done: false };

    var themeTotal = (state.themes || []).reduce(function (sum, theme) { return sum + (Number(theme.weight) || 0); }, 0);
    if (taskCount > 0 && (state.themes || []).length > 0 && themeTotal === 100) states.scoring = { flag: 'Done', tone: 'good', done: true };
    else states.scoring = { flag: (state.themes || []).length ? 'Review' : 'To do', tone: (state.themes || []).length ? 'warn' : '', done: false };

    states.documents = hasPasteable ? { flag: 'Ready', tone: 'good', done: true } : { flag: 'To do', tone: '', done: false };
    return states;
  }

  function syncStepNavButtons() {
    var app = byId('sred-app');
    if (!app || !app.querySelectorAll) return;
    var index = STEP_ORDER.indexOf(ui.activeTab);
    var backLabel = index > 0 ? 'Back: ' + STEP_NAMES[STEP_ORDER[index - 1]] : '';
    var nextLabel = index < STEP_ORDER.length - 1 ? 'Next: ' + STEP_NAMES[STEP_ORDER[index + 1]] : '';
    Array.prototype.forEach.call(app.querySelectorAll('.sred-step-back'), function (button) {
      button.hidden = index <= 0;
      if (index > 0) button.textContent = backLabel;
    });
    Array.prototype.forEach.call(app.querySelectorAll('.sred-step-next'), function (button) {
      button.hidden = index >= STEP_ORDER.length - 1;
      if (index < STEP_ORDER.length - 1) button.textContent = nextLabel;
    });
  }

  function renderStepUi() {
    var states = computeStepStates();
    STEP_ORDER.forEach(function (key) {
      var button = byId('sred-tab-' + key);
      var flag = byId('sred-step-flag-' + key);
      var info = states[key] || { flag: '', tone: '', done: false };
      if (button) button.classList.toggle('is-done', !!info.done);
      if (flag) {
        flag.textContent = info.flag || '';
        flag.className = 'sred-step-flag' + (info.tone ? ' is-' + info.tone : '');
      }
    });
    var index = STEP_ORDER.indexOf(ui.activeTab);
    var progress = byId('sred-step-progress');
    if (progress) progress.textContent = 'Step ' + (index + 1) + ' of ' + STEP_ORDER.length;
    var fill = byId('sred-step-progress-fill');
    if (fill && fill.style) fill.style.width = Math.round(((index + 1) / STEP_ORDER.length) * 100) + '%';
    syncStepNavButtons();
  }

  /* ── Full analysis object ────────────────────────── */

  function analyzeAll() {
    var profile = computeTaskProfile();
    var themeAnalysis = computeThemeAnalysis();
    var pasteableLines = effectivePasteableLines();
    var citedLines = state.narrative.cited;
    var originalLines = state.narrative.original;
    var hasReference = hasReferenceNarrative();
    var baselineLines = hasReference ? originalLines : citedLines;

    var originalCitationInfo = citationReportForLines(baselineLines);
    var citedCitationInfo = citationReportForLines(citedLines);
    var pasteableCitationInfo = citationReportForLines(pasteableLines);

    var investigationBreakdown = computeInvestigationQuality(themeAnalysis);
    var iqOverride = state.scoring.overrides.investigationQuality;
    var investigationQuality = {
      auto: investigationBreakdown.auto,
      breakdown: investigationBreakdown.breakdown,
      note: investigationBreakdown.note,
      targetCount: investigationBreakdown.targetCount,
      hasOverride: iqOverride !== null && iqOverride !== undefined && iqOverride !== '',
      effective: iqOverride !== null && iqOverride !== undefined && iqOverride !== '' ? clampNumber(iqOverride, 0, 100) : investigationBreakdown.auto
    };

    var overallRelatedness = Math.round(0.7 * themeAnalysis.themeEvidencePercent + 0.3 * investigationQuality.effective);
    var readinessOriginal = computeReadinessFor(baselineLines, 'original');
    var readinessPasteable = computeReadinessFor(pasteableLines, 'pasteable');
    var relatednessOriginal = computeRelatednessFor(baselineLines, baselineLines, 'original');
    var relatednessPasteable = computeRelatednessFor(pasteableLines, citedLines, 'pasteable');

    var contradictionsAuto = buildAutoContradictions(profile, themeAnalysis, citedCitationInfo, readinessPasteable, pasteableLines);
    var autoReport = buildAutoReportTexts(profile, themeAnalysis, citedCitationInfo, pasteableLines, citedLines, contradictionsAuto);
    var roadmap = computeRoadmap(themeAnalysis, investigationQuality, overallRelatedness);

    return {
      profile: profile,
      themes: themeAnalysis.themes,
      themeEvidencePercent: themeAnalysis.themeEvidencePercent,
      weightTotal: themeAnalysis.weightTotal,
      investigationQuality: investigationQuality,
      overallRelatedness: overallRelatedness,
      verdict: verdictForScore(overallRelatedness),
      hasReferenceNarrative: hasReference,
      readinessOriginal: readinessOriginal,
      readinessPasteable: readinessPasteable,
      relatednessOriginal: relatednessOriginal,
      relatednessPasteable: relatednessPasteable,
      originalCitations: originalCitationInfo,
      citedCitations: citedCitationInfo,
      pasteableCitations: pasteableCitationInfo,
      vocabulary: {
        original: scanVocabularyInLines(baselineLines),
        cited: scanVocabularyInLines(citedLines),
        pasteable: scanVocabularyInLines(pasteableLines)
      },
      dateMentions: extractDateMentions(allLinesText(pasteableLines)),
      contradictionsAuto: contradictionsAuto,
      autoReport: autoReport,
      roadmap: roadmap,
      pasteableLines: pasteableLines
    };
  }

  function getAnalysis() {
    if (!ui.analysisDirty && ui.analysisCache) return ui.analysisCache;
    ui.analysisCache = analyzeAll();
    ui.analysisDirty = false;
    return ui.analysisCache;
  }

  function invalidateAnalysis() {
    ui.analysisDirty = true;
  }

  /* ── Document naming and shared document style ───── */

  var SCRIPT_OPEN = '<scr' + 'ipt>';
  var SCRIPT_CLOSE = '<' + '/' + 'scr' + 'ipt>';

  function orgLine() {
    var configured = typeof tool.param === 'function' ? tool.param('documentOrgLine', '') : '';
    return configured && String(configured).trim() ? String(configured).trim() : 'PKF SR&ED Claim Preparation';
  }

  function claimTag() {
    var start = state.project.fiscalYearStart;
    var end = state.project.fiscalYearEnd;
    var startYear = validIsoDate(start) ? start.slice(2, 4) : '';
    var endYear = validIsoDate(end) ? end.slice(2, 4) : '';
    if (startYear && endYear) return startYear + '-' + endYear;
    return 'YY-YY';
  }

  function projectTitleToken() {
    var title = String(state.project.title || 'Project').trim() || 'Project';
    return title.replace(/\s+/g, '-').replace(/[\\/:*?"<>|]+/g, '');
  }

  function projectShortName() {
    return slugify(state.project.title || 'project') || 'project';
  }

  function claimYearLabel() {
    var period = claimPeriodInfo();
    if (period.configured) return formatDisplayDate(period.start) + ' to ' + formatDisplayDate(period.end);
    return '[To be completed]';
  }

  function fileNames() {
    var tag = claimTag();
    var titleToken = projectTitleToken();
    var short = projectShortName();
    return {
      t661: 'SRED-' + tag + '-' + titleToken + '-T661-Prep.html',
      working: 'SRED-' + tag + '-' + titleToken + '-V2-Working.html',
      original: 'SRED-' + tag + '-' + titleToken + '.html',
      report: short + '-sred-relatedness-report.html',
      annex: short + '-tasks-annex.js'
    };
  }

  function annexVarName() {
    var code = upperCodeOf(projectShortName());
    if (/^[0-9]/.test(code)) code = 'P' + code;
    return code + '_TASKS';
  }

  var DOC_STYLE = [
    ':root { --ink: #1a2433; --muted: #5a6675; --accent: #0f5c8a; --accent-soft: #eaf2f8; --line: #d8dee6; --paper: #ffffff; --good: #216e39; --good-soft: #eaf5ec; --bad: #b3261e; --bad-soft: #fdecea; --warn: #b45309; --warn-soft: #fdf3e7; }',
    '* { box-sizing: border-box; margin: 0; padding: 0; }',
    'body { font-family: "Segoe UI", "Helvetica Neue", Arial, sans-serif; color: var(--ink); background: #eef1f5; line-height: 1.55; font-size: 14px; -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
    '.page { max-width: 860px; margin: 24px auto; background: var(--paper); border: 1px solid var(--line); border-radius: 4px; box-shadow: 0 2px 12px rgba(20, 35, 55, 0.08); padding: 52px 60px 60px; }',
    '.doc-header { text-align: center; border-bottom: 3px solid var(--accent); padding-bottom: 20px; margin-bottom: 26px; }',
    '.org-name { font-size: 12px; letter-spacing: 2.4px; text-transform: uppercase; color: var(--muted); margin-bottom: 8px; }',
    '.doc-title { font-size: 26px; font-weight: 700; letter-spacing: 0.3px; color: var(--ink); line-height: 1.25; }',
    '.doc-subtitle { font-size: 15px; color: var(--accent); font-weight: 600; margin-top: 7px; }',
    '.doc-meta { margin-top: 12px; font-size: 12.5px; color: var(--muted); }',
    '.doc-meta span { margin: 0 7px; }',
    'section { margin-bottom: 28px; }',
    'h2 { font-size: 15px; text-transform: uppercase; letter-spacing: 1.3px; color: var(--accent); display: flex; align-items: center; gap: 10px; margin-bottom: 13px; }',
    'h2::after { content: ""; flex: 1; height: 1px; background: var(--line); }',
    'h3 { font-size: 14.5px; color: var(--ink); margin: 16px 0 7px; }',
    'p { font-size: 14px; margin-bottom: 10px; }',
    'ul, ol { margin: 0 0 12px 22px; font-size: 14px; }',
    'li { margin-bottom: 5px; }',
    '.doc-placeholder { color: var(--muted); font-style: italic; }',
    '.part-banner, .rule-box { background: var(--accent-soft); border-left: 4px solid var(--accent); padding: 11px 15px; border-radius: 0 4px 4px 0; font-size: 13.5px; margin-bottom: 15px; }',
    '.part-banner strong, .rule-box strong { color: var(--accent); }',
    '.line-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: 16px 0 8px; }',
    '.line-head h3 { margin: 0; flex: 1 1 320px; }',
    '.word-count { font-size: 11.5px; font-weight: 700; letter-spacing: 0.4px; border-radius: 10px; padding: 2px 10px; background: #eef1f5; color: var(--muted); }',
    '.copy-btn { font-family: inherit; font-size: 12px; padding: 4px 11px; border: 1px solid var(--line); background: var(--paper); color: var(--accent); border-radius: 4px; cursor: pointer; }',
    '.copy-btn:hover { background: var(--accent-soft); border-color: var(--accent); }',
    '.divider { border: none; border-top: 2px dashed var(--line); margin: 30px 0; }',
    'table.plain-table, table.report-table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin: 8px 0 15px; }',
    'table.plain-table th, table.report-table th { background: #f5f8fb; color: var(--accent); text-align: left; font-size: 11.5px; letter-spacing: 0.6px; text-transform: uppercase; padding: 7px 10px; border: 1px solid var(--line); }',
    'table.plain-table td, table.report-table td { padding: 8px 10px; border: 1px solid var(--line); vertical-align: top; }',
    'table.report-table td.score-cell { white-space: nowrap; font-weight: 700; text-align: center; width: 70px; }',
    'table.report-table td.weight-cell { white-space: nowrap; text-align: center; width: 64px; }',
    '.task-ids { font-size: 11.5px; color: var(--muted); line-height: 1.45; margin-top: 4px; }',
    '.score-row { display: flex; gap: 14px; margin-bottom: 14px; flex-wrap: wrap; }',
    '.score-card { flex: 1; min-width: 150px; border: 1px solid var(--line); border-radius: 4px; padding: 16px 14px; text-align: center; background: #fbfdff; }',
    '.score-card.overall { border-color: var(--accent); background: var(--accent-soft); }',
    '.score-num { font-size: 40px; font-weight: 700; color: var(--accent); line-height: 1.1; }',
    '.score-card.overall .score-num { color: var(--ink); }',
    '.score-den { font-size: 15px; color: var(--muted); font-weight: 600; }',
    '.score-label { font-size: 11.5px; letter-spacing: 0.9px; text-transform: uppercase; color: var(--muted); margin-top: 5px; }',
    '.score-formula { font-size: 12.5px; color: var(--muted); text-align: center; margin-bottom: 11px; }',
    '.verdict-band { display: inline-block; padding: 3px 12px; border-radius: 12px; font-weight: 700; font-size: 12px; letter-spacing: 0.5px; text-transform: uppercase; background: var(--warn-soft); color: var(--warn); }',
    '.verdict-band.is-good, .verdict-band.is-strong { background: var(--good-soft); color: var(--good); }',
    '.verdict-band.is-bad { background: var(--bad-soft); color: var(--bad); }',
    '.highlight-box { background: var(--accent-soft); border-left: 4px solid var(--accent); padding: 12px 16px; border-radius: 0 4px 4px 0; font-size: 13.5px; margin-bottom: 14px; }',
    '.warn-box { background: var(--warn-soft); border-left: 4px solid var(--warn); padding: 12px 16px; border-radius: 0 4px 4px 0; font-size: 13.5px; margin-bottom: 14px; }',
    '.bad-box { background: var(--bad-soft); border-left: 4px solid var(--bad); padding: 12px 16px; border-radius: 0 4px 4px 0; font-size: 13.5px; margin-bottom: 14px; }',
    '.good-box { background: var(--good-soft); border-left: 4px solid var(--good); padding: 12px 16px; border-radius: 0 4px 4px 0; font-size: 13.5px; margin-bottom: 14px; }',
    '.doc-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }',
    '.doc-toolbar button { font-family: inherit; font-size: 12.5px; padding: 6px 12px; border: 1px solid var(--line); background: var(--paper); color: var(--accent); border-radius: 4px; cursor: pointer; }',
    '.doc-toolbar button:hover { background: var(--accent-soft); border-color: var(--accent); }',
    '.edit-hint { font-size: 12.5px; color: var(--muted); border: 1px dashed var(--line); border-radius: 4px; padding: 8px 12px; margin-bottom: 22px; }',
    'p[contenteditable="true"]:hover { outline: 1px dashed var(--line); outline-offset: 4px; border-radius: 2px; }',
    'p[contenteditable="true"]:focus { outline: 1px solid var(--accent); outline-offset: 4px; border-radius: 2px; background: #fbfdff; }',
    '.progress-tracker { margin-top: 34px; border-top: 3px solid var(--accent); padding-top: 22px; }',
    '.progress-tracker h2::after { display: none; }',
    '.tracker-note { font-size: 12.5px; color: var(--muted); font-style: italic; margin-bottom: 12px; }',
    '.roadmap-table td:last-child { white-space: nowrap; font-weight: 700; }',
    '@media print {',
    '  body { background: #fff; }',
    '  .page { margin: 0; border: none; box-shadow: none; border-radius: 0; max-width: none; padding: 0; }',
    '  .copy-btn, .divider, .doc-toolbar, .edit-hint, .progress-tracker, .screen-only { display: none !important; }',
    '  h2, h3, p, .part-banner, .rule-box, .line-head, .score-card, .highlight-box, .warn-box, .good-box, .bad-box { break-inside: avoid; }',
    '  h2, h3, .line-head { break-after: avoid; }',
    '  .citations, .comparison, .audit-package, .task-annex, .report-part { break-before: page; }',
    '  .task-annex thead { display: table-header-group; }',
    '  .task-annex tr, table.plain-table tr, table.report-table tr { break-inside: avoid; }',
    '  p[contenteditable="true"]:hover, p[contenteditable="true"]:focus { outline: none; background: transparent; }',
    '  .doc-header { border-bottom-color: #000; }',
    '  h2 { color: #000; }',
    '}'
  ].join('\n');

  function docHeaderHtml(title, subtitle, metaItems) {
    var meta = (metaItems || []).filter(function (item) { return !!item; }).map(escapeHtml).join(' <span>|</span> ');
    return '<header class="doc-header">' +
      '<div class="org-name">' + escapeHtml(orgLine()) + '</div>' +
      '<div class="doc-title">' + escapeHtml(title) + '</div>' +
      '<div class="doc-subtitle">' + escapeHtml(subtitle) + '</div>' +
      (meta ? '<div class="doc-meta">' + meta + '</div>' : '') +
      '</header>';
  }

  function buildDocumentShell(options) {
    return '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
      '<title>' + escapeHtml(options.title) + '</title>\n' +
      '<style>\n' + DOC_STYLE + (options.extraStyle ? '\n' + options.extraStyle : '') + '\n</style>\n' +
      '</head>\n<body>\n<div class="page">\n' + options.bodyHtml + '\n</div>\n' +
      (options.script ? SCRIPT_OPEN + '\n' + options.script + '\n' + SCRIPT_CLOSE + '\n' : '') +
      '</body>\n</html>';
  }

  function paragraphsToDocHtml(paragraphs) {
    if (!paragraphs || !paragraphs.length) {
      return '<p class="doc-placeholder">[To be completed]</p>';
    }
    return paragraphs.map(function (paragraph) { return '<p>' + escapeHtml(paragraph) + '</p>'; }).join('\n');
  }

  function effectiveEvidenceText(lineKey, analysis) {
    var stored = state.evidence[lineKey];
    if (stored && stored.trim()) return stored.trim();
    var profile = analysis.profile;
    if (lineKey === '271') {
      if (!profile.taskCount) return 'Time sheets: no task export loaded yet.';
      if (!profile.tasksWithTime) return 'Task list records; no tracked time found in the export.';
      return 'Task list time tracking (' + formatDurationMinutes(profile.totalTrackedMinutes) + ' tracked across ' + profile.tasksWithTime + ' tasks)';
    }
    if (lineKey === '272') return 'To be created - the hypothesis and result log';
    if (lineKey === '273') return 'Task export (' + (profile.sourceName || 'task export') + ', Annex A below)';
    if (lineKey === '274') {
      var evidenceStats = evidenceSummaryStats();
      if (evidenceStats.sourceCount) return 'Source code evidence: ' + describeEvidenceStats(evidenceStats);
      return 'Code repositories or source files to be attached';
    }
    if (lineKey === '276') return 'Task comments and meeting records';
    if (lineKey === '277') return 'Task log with dated results; attachments where available';
    return '';
  }

  function personnelRows(analysis) {
    return (analysis.profile.people || []).map(function (person) {
      return {
        name: person.name,
        taskCount: person.taskCount,
        trackedMinutes: person.trackedMinutes,
        trackedText: person.trackedMinutes > 0 ? formatDurationMinutes(person.trackedMinutes) : 'none tracked'
      };
    });
  }

  /* ── Document 1: T661 preparation ────────────────── */

  function buildT661PrepHtml(analysis) {
    var names = fileNames();
    var pasteable = analysis.pasteableLines;
    var cited = state.narrative.cited;
    var hasReference = analysis.hasReferenceNarrative;
    var baselineColumn = hasReference ? 'Original version' : 'Draft baseline';
    var projectTitle = state.project.title || 'Project';

    var parts = [];
    parts.push(docHeaderHtml(
      projectTitle + ' - T661 Part 2 Preparation',
      'Lines 242, 244, and 246 in two versions',
      ['Tax year: ' + claimYearLabel(), 'Source: ' + (state.tasks && state.tasks.sourceName ? state.tasks.sourceName : '[task export]')]
    ));

    parts.push('<section class="pasteable">');
    parts.push('<h2>Part 1 - Directly Pasteable Version (T661 Form Text)</h2>');
    parts.push('<div class="part-banner">This part contains clean narrative text with no task citations, ready to paste into the T661 form fields. The word counter under each heading updates automatically. Green means within the form limit, red means over. Only this part goes into the form.</div>');
    LINE_KEYS.forEach(function (key) {
      parts.push('<div class="line-head"><h3>Line ' + key + ' - ' + escapeHtml(LINE_QUESTIONS[key]) + '</h3>' +
        '<span class="word-count" data-word-count="' + key + '">counting...</span>' +
        '<button type="button" class="copy-btn" onclick="copyLineText(\'' + key + '\')">Copy text</button></div>');
      parts.push('<div data-line-body="' + key + '">\n' + paragraphsToDocHtml(pasteable['line' + key]) + '\n</div>');
    });
    parts.push('</section>');

    parts.push('<hr class="divider">');

    parts.push('<section class="citations">');
    parts.push('<h2>Part 2 - Evidence Citation Version (Technical Annex)</h2>');
    parts.push('<div class="part-banner">This part is the same text with task-ID citations from the task list. It is the supporting annex used for scoring and for CRA technical reviews; it is not pasted into the form.</div>');
    LINE_KEYS.forEach(function (key) {
      var citedKey = 'c' + key;
      parts.push('<div class="line-head"><h3>Line ' + key + ' - ' + escapeHtml(LINE_QUESTIONS[key]) + ' (with citations)</h3>' +
        '<span class="word-count" data-word-count="' + citedKey + '">counting...</span>' +
        '<button type="button" class="copy-btn" onclick="copyLineText(\'' + citedKey + '\')">Copy text</button></div>');
      parts.push('<div data-line-body="' + citedKey + '">\n' + paragraphsToDocHtml(cited['line' + key]) + '\n</div>');
    });
    parts.push('</section>');

    /* Version comparison */
    parts.push('<section class="comparison">');
    parts.push('<h2>Version Comparison - Filing Readiness and Task Relatedness</h2>');
    parts.push('<p>The ' + (hasReference ? 'original version' : 'draft baseline') + ' and the pasteable version were scored with the same rubric. Readiness measures how close each text is to being filed on the T661. Task relatedness measures how directly each text maps to the task records.</p>');
    parts.push('<h3>Filing readiness (out of 100)</h3>');
    parts.push('<table class="plain-table"><tr><th>Criterion</th><th>' + baselineColumn + '</th><th>Pasteable version</th></tr>');
    READINESS_CRITERIA.forEach(function (criterion) {
      var originalRow = findCriterion(analysis.readinessOriginal.criteria, criterion.id);
      var pasteableRow = findCriterion(analysis.readinessPasteable.criteria, criterion.id);
      parts.push('<tr><td>' + escapeHtml(criterion.label) + '</td><td>' + originalRow.effective + ' / ' + criterion.max + '</td><td>' + pasteableRow.effective + ' / ' + criterion.max + '</td></tr>');
    });
    parts.push('<tr><td><strong>Total</strong></td><td><strong>' + analysis.readinessOriginal.total + ' / 100</strong></td><td><strong>' + analysis.readinessPasteable.total + ' / 100</strong></td></tr>');
    parts.push('</table>');
    parts.push('<h3>Task relatedness (out of 100)</h3>');
    parts.push('<table class="plain-table"><tr><th>Component</th><th>' + baselineColumn + '</th><th>Pasteable version</th></tr>');
    RELATEDNESS_COMPONENTS.forEach(function (component) {
      var originalComponent = findCriterion(analysis.relatednessOriginal.components, component.id);
      var pasteableComponent = findCriterion(analysis.relatednessPasteable.components, component.id);
      parts.push('<tr><td>' + escapeHtml(component.label) + '</td><td>' + originalComponent.effective + ' / 100</td><td>' + pasteableComponent.effective + ' / 100</td></tr>');
    });
    parts.push('<tr><td><strong>Total</strong></td><td><strong>' + analysis.relatednessOriginal.total + ' / 100</strong></td><td><strong>' + analysis.relatednessPasteable.total + ' / 100</strong></td></tr>');
    parts.push('</table>');
    parts.push('<p>' + (hasReference
      ? 'The pasteable version is the corrected, dated, evidence-verified text. The original human version remains the source of truth and is never modified.'
      : 'The pasteable version is the corrected, dated, evidence-verified text. The draft baseline is the cited master drafted from the task list and code evidence; no human-written reference narrative was provided.') + '</p>');
    parts.push('</section>');

    /* Audit package */
    parts.push('<section class="audit-package">');
    parts.push('<h2>Audit Package - For a CRA Technical Review</h2>');
    parts.push('<p>In addition to the two narrative versions and the annex task list, a CRA technical review will look for the following. Placeholders must be completed before sending.</p>');
    parts.push('<h3>Evidence checklist (T661 lines 270-282)</h3>');
    parts.push('<table class="plain-table">');
    parts.push('<tr><th>T661 line</th><th>Evidence type</th><th>What we hold</th></tr>');
    EVIDENCE_LINES.forEach(function (line) {
      parts.push('<tr><td>' + line + '</td><td>' + escapeHtml(EVIDENCE_LABELS[line]) + '</td><td>' + escapeHtml(effectiveEvidenceText(line, analysis)) + '</td></tr>');
    });
    parts.push('</table>');

    parts.push('<h3>People named on tasks</h3>');
    var people = personnelRows(analysis);
    if (!people.length) {
      parts.push('<p class="doc-placeholder">No people named on tasks in the task export.</p>');
    } else {
      parts.push('<table class="plain-table">');
      parts.push('<tr><th>Name</th><th>Tasks</th><th>Tracked hours</th></tr>');
      people.forEach(function (person) {
        parts.push('<tr><td>' + escapeHtml(person.name) + '</td><td>' + person.taskCount + '</td><td>' + escapeHtml(person.trackedText) + '</td></tr>');
      });
      parts.push('</table>');
    }
    parts.push('</section>');

    /* Annex A */
    var tasks = getTaskList();
    parts.push('<section class="task-annex">');
    parts.push('<h2>Annex A - Full Task List</h2>');
    parts.push('<div class="part-banner">The complete task list maps the evidence-citation version to the task records. It is rendered from the exported task data (' + escapeHtml((state.tasks && state.tasks.sourceName) || 'task export') + '). The companion file ' + escapeHtml(names.annex) + ' travels with this document. <span id="annexTaskCount">' + tasks.length + ' tasks listed</span></div>');
    parts.push('<table class="plain-table">');
    parts.push('<thead><tr><th>ID</th><th>Task</th><th>Group</th><th>Status</th><th>Completed</th><th>Time tracked</th></tr></thead>');
    parts.push('<tbody id="annexTaskListBody">');
    if (!tasks.length) {
      parts.push('<tr><td colspan="6">No task export loaded yet.</td></tr>');
    } else {
      tasks.forEach(function (task) {
        parts.push('<tr><td>' + escapeHtml(task.id) + '</td><td>' + escapeHtml(task.name) + '</td><td>' + escapeHtml(task.sprint) + '</td><td>' + escapeHtml(task.status) + '</td><td>' + escapeHtml(task.done) + '</td><td>' + escapeHtml(task.timeSpent) + '</td></tr>');
      });
    }
    parts.push('</tbody></table>');
    parts.push('</section>');

    return buildDocumentShell({
      title: projectTitle + ' - T661 Part 2 Preparation',
      bodyHtml: parts.join('\n'),
      script: buildT661RuntimeScript()
    });
  }

  function findCriterion(list, id) {
    for (var index = 0; index < (list || []).length; index += 1) {
      if (list[index].id === id) return list[index];
    }
    return { id: id, label: id, max: 0, auto: 0, effective: 0, hasOverride: false, note: '' };
  }

  function buildT661RuntimeScript() {
    return [
      '(function () {',
      '  var limits = { \'242\': 350, \'244\': 700, \'246\': 350, \'c242\': null, \'c244\': null, \'c246\': null };',
      '  function countWords(text) {',
      '    var matches = String(text || \'\').trim().match(/\\S+/g);',
      '    return matches ? matches.length : 0;',
      '  }',
      '  function updateCounters() {',
      '    var counters = document.querySelectorAll(\'[data-word-count]\');',
      '    for (var index = 0; index < counters.length; index += 1) {',
      '      var counter = counters[index];',
      '      var key = counter.getAttribute(\'data-word-count\');',
      '      var body = document.querySelector(\'[data-line-body="\' + key + \'"]\');',
      '      if (!body) { continue; }',
      '      var words = countWords(body.textContent);',
      '      var limit = limits[key];',
      '      counter.textContent = limit ? (words + \' of \' + limit + \' words\') : (words + \' words (annex, no limit)\');',
      '      if (limit) {',
      '        counter.style.background = words <= limit ? \'#eaf5ec\' : \'#fdecea\';',
      '        counter.style.color = words <= limit ? \'#216e39\' : \'#b3261e\';',
      '      }',
      '    }',
      '  }',
      '  window.copyLineText = function (key) {',
      '    var body = document.querySelector(\'[data-line-body="\' + key + \'"]\');',
      '    if (!body) { return; }',
      '    var text = body.textContent.trim();',
      '    function fallbackCopy() {',
      '      var area = document.createElement(\'textarea\');',
      '      area.value = text;',
      '      document.body.appendChild(area);',
      '      area.select();',
      '      try { document.execCommand(\'copy\'); } catch (error) { }',
      '      document.body.removeChild(area);',
      '    }',
      '    if (navigator.clipboard && navigator.clipboard.writeText) {',
      '      navigator.clipboard.writeText(text).then(function () { }, function () { fallbackCopy(); });',
      '    } else {',
      '      fallbackCopy();',
      '    }',
      '  };',
      '  updateCounters();',
      '})();'
    ].join('\n');
  }

  /* ── Document 2: relatedness report ──────────────── */

  function effectiveReportItems(fieldKey, analysis) {
    var raw = state.report[fieldKey];
    if (raw && String(raw).trim()) {
      return String(raw).split(/\n+/).map(function (item) { return item.replace(/^\s*[-*]\s*/, '').trim(); }).filter(function (item) { return !!item; });
    }
    return analysis.autoReport[fieldKey] || [];
  }

  function listHtmlOrPlaceholder(items) {
    if (!items || !items.length) return '<p class="doc-placeholder">Nothing recorded.</p>';
    return '<ul>' + items.map(function (item) { return '<li>' + escapeHtml(item) + '</li>'; }).join('') + '</ul>';
  }

  function buildRelatednessReportHtml(analysis) {
    var names = fileNames();
    var profile = analysis.profile;
    var projectTitle = state.project.title || 'Project';
    var period = claimPeriodInfo();
    var hasReference = analysis.hasReferenceNarrative;
    var parts = [];

    parts.push(docHeaderHtml(
      projectTitle + ' - SR&ED Task Relatedness Report',
      'How well the ' + projectTitle + ' narrative is supported by the task list',
      ['Narrative reviewed: ' + (hasReference ? names.original : names.working), 'Task source: ' + ((state.tasks && state.tasks.sourceName) || '[task export]'), 'Version 1.0']
    ));

    /* 1. Purpose and Method */
    parts.push('<section class="report-part">');
    parts.push('<h2>1. Purpose and Method</h2>');
    parts.push('<p>This report compares the ' + escapeHtml(projectTitle) + ' SR&amp;ED technical narrative (T661 lines 242, 244, and 246) against the task list and scores how closely the narrative reflects the actual development work recorded in the task records.</p>');
    parts.push('<p>Method: every one of the ' + profile.taskCount + ' exported tasks was reviewed. Each claim made by the narrative was matched against supporting tasks by theme keywords and by manual reading of task titles. Supporting task IDs are cited in Section 4. The score combines theme-level evidence with the quality of the task records as proof of a systematic investigation.</p>');
    parts.push('<p>Fiscal year: ' + escapeHtml(claimYearLabel()) + '. Task IDs come from the loaded task list.</p>');
    parts.push('</section>');

    /* 2. Task Data Profile */
    parts.push('<section>');
    parts.push('<h2>2. Task Data Profile</h2>');
    parts.push('<table class="report-table">');
    parts.push('<tr><th>Item</th><th>Value</th></tr>');
    parts.push('<tr><td>Total tasks exported</td><td>' + profile.taskCount + '</td></tr>');
    parts.push('<tr><td>Date range of tasks</td><td>Created ' + escapeHtml(profile.minCreated || 'none') + ' to ' + escapeHtml(profile.maxCreated || 'none') + '; completed ' + escapeHtml(profile.minDone || 'none') + ' to ' + escapeHtml(profile.maxDone || 'none') + '</td></tr>');
    parts.push('<tr><td>Completion state</td><td>' + profile.completedCount + ' completed; ' + profile.openCount + ' still open or in progress</td></tr>');
    var dominant = profile.statusBreakdown[0];
    parts.push('<tr><td>Dominant status</td><td>' + (dominant ? '"' + escapeHtml(dominant.status) + '" on ' + dominant.count + ' task(s) (' + dominant.share + ' percent)' : 'No status data') + '</td></tr>');
    parts.push('<tr><td>Technical staff named</td><td>' + (profile.people.length ? escapeHtml(profile.people.map(function (person) { return person.name; }).join(', ')) : 'None named on tasks') + '</td></tr>');
    parts.push('<tr><td>Time tracking</td><td>' + (profile.tasksWithTime ? formatDurationMinutes(profile.totalTrackedMinutes) + ' tracked across ' + profile.tasksWithTime + ' task(s)' : 'No tracked time in the export') + '</td></tr>');
    parts.push('<tr><td>Record detail</td><td>' + profile.tasksWithDescription + ' of ' + profile.taskCount + ' task(s) have a description</td></tr>');
    var reportEvidenceStats = evidenceSummaryStats();
    parts.push('<tr><td>Code and repository evidence</td><td>' + (reportEvidenceStats.sourceCount ? escapeHtml(describeEvidenceStats(reportEvidenceStats)) : 'None added') + '</td></tr>');
    parts.push('<tr><td>Fiscal year</td><td>' + escapeHtml(claimYearLabel()) + (period.configured ? (profile.outOfYear.length ? ' (' + profile.outOfYear.length + ' task(s) outside the claim year)' : (profile.reviewTasks.length ? ' (' + profile.inYearCount + ' of ' + profile.taskCount + ' tasks dated inside the claim year; ' + profile.reviewTasks.length + ' need review)' : (profile.inYearCount === 0 ? ' (no task dates could be read)' : (profile.undatedCount ? ' (' + profile.inYearCount + ' of ' + profile.taskCount + ' task(s) have a date inside the claim year; ' + profile.undatedCount + ' have no readable date)' : ' (all ' + profile.taskCount + ' tasks fall inside the claim year)')))) : ' (not configured)') + '</td></tr>');
    var gapParts = [];
    if (profile.undatedCount) gapParts.push(profile.undatedCount + ' task(s) have no created or completed date');
    var missingDescriptionsInReport = profile.taskCount - profile.tasksWithDescription;
    if (missingDescriptionsInReport) gapParts.push(missingDescriptionsInReport + ' task(s) have no description');
    parts.push('<tr><td>Data gaps</td><td>' + (gapParts.length ? escapeHtml(gapParts.join('; ')) : 'No date or description gaps detected') + '</td></tr>');
    parts.push('</table>');
    if (period.configured) {
      if (profile.outOfYear.length) {
        parts.push('<div class="bad-box">' + profile.outOfYear.length + ' task(s) fall outside the claim year. Review task IDs ' + escapeHtml(profile.outOfYear.slice(0, 15).map(function (task) { return task.id; }).join(', ')) + ' before filing.</div>');
      } else if (profile.reviewTasks.length) {
        parts.push('<div class="warn-box">' + profile.reviewTasks.length + ' task(s) were created before the claim year with no completion date: ' + escapeHtml(profile.reviewTasks.slice(0, 15).map(function (task) { return '#' + task.id; }).join(', ')) + '. Confirm their work dates before filing.' + (profile.completedInsideFromBefore ? ' ' + profile.completedInsideFromBefore + ' other task(s) were created before the start and completed inside the year.' : '') + '</div>');
      } else if (profile.inYearCount === 0 && profile.undatedCount) {
        parts.push('<div class="warn-box">No task dates could be read for these ' + profile.taskCount + ' task(s). Check the workbook date columns and date formats before relying on the claim-year check.</div>');
      } else if (profile.undatedCount) {
        parts.push('<div class="warn-box">' + profile.inYearCount + ' of ' + profile.taskCount + ' task(s) have a date inside the claim year (' + escapeHtml(claimYearLabel()) + '); ' + profile.undatedCount + ' task(s) have no readable date.</div>');
      } else {
        parts.push('<div class="good-box">All ' + profile.taskCount + ' tasks fall inside the claim year (' + escapeHtml(claimYearLabel()) + ')' + (profile.completedInsideFromBefore ? '; ' + profile.completedInsideFromBefore + ' task(s) were created before the start and completed inside the year.' : '.') + '</div>');
      }
    }
    parts.push('</section>');

    /* 3. Overall Relatedness Score */
    parts.push('<section>');
    parts.push('<h2>3. Overall Relatedness Score</h2>');
    parts.push('<div class="score-row">' +
      '<div class="score-card overall"><div class="score-num">' + analysis.overallRelatedness + '<span class="score-den">/100</span></div><div class="score-label">Overall relatedness</div></div>' +
      '<div class="score-card"><div class="score-num">' + analysis.themeEvidencePercent + '<span class="score-den">/100</span></div><div class="score-label">Theme evidence</div></div>' +
      '<div class="score-card"><div class="score-num">' + analysis.investigationQuality.effective + '<span class="score-den">/100</span></div><div class="score-label">Investigation quality</div></div>' +
      '</div>');
    parts.push('<p class="score-formula">Overall = 70 percent x theme evidence (' + analysis.themeEvidencePercent + ') + 30 percent x investigation quality (' + analysis.investigationQuality.effective + ') = ' + analysis.overallRelatedness + '.</p>');
    parts.push('<p>Verdict: <span class="verdict-band ' + analysis.verdict.tone + '">' + escapeHtml(analysis.verdict.label) + '</span></p>');
    parts.push('<div class="highlight-box">Theme evidence comes from the ' + analysis.themes.length + ' theme(s) below and investigation quality from the task records themselves (descriptions, time tracking, completion, dates and recorded results). A theme scoring below full marks gets a roadmap item in Section 10.</div>');
    parts.push('<h3>' + (hasReference ? 'Comparison: human-written version vs corrected pasteable version' : 'Comparison: drafted baseline vs corrected pasteable version') + '</h3>');
    parts.push('<table class="report-table"><tr><th>Score</th><th>' + (hasReference ? 'Human-written version' : 'Draft baseline') + '</th><th>Corrected version</th><th>Gained</th></tr>');
    parts.push('<tr><td>Task relatedness</td><td>' + analysis.relatednessOriginal.total + '/100</td><td>' + analysis.relatednessPasteable.total + '/100</td><td>' + (analysis.relatednessPasteable.total - analysis.relatednessOriginal.total) + '</td></tr>');
    parts.push('<tr><td>Overall relatedness</td><td>' + analysis.overallRelatedness + '/100</td><td>' + analysis.overallRelatedness + '/100</td><td>0</td></tr>');
    parts.push('</table>');
    parts.push('<p>' + (hasReference
      ? 'The corrected version keeps the original wording aligned sentence for sentence and adds dated, verified task citations in the working master. Investigation quality measures the task records, which only the Section 10 roadmap can improve.'
      : 'The corrected version keeps the drafted wording aligned sentence for sentence and adds dated, verified task citations in the working master. The draft baseline is the cited master built from the task records and the code evidence; no human-written reference narrative was provided. Investigation quality measures the task records, which only the Section 10 roadmap can improve.') + '</p>');
    parts.push('</section>');

    /* 4. Theme-by-Theme Evidence */
    parts.push('<section>');
    parts.push('<h2>4. Theme-by-Theme Evidence</h2>');
    parts.push('<table class="report-table">');
    parts.push('<tr><th>Score</th><th>Weight</th><th>Narrative theme</th><th>Evidence in the task log</th></tr>');
    analysis.themes.forEach(function (theme) {
      var ids = theme.matchedIds.slice(0, 60).join(', ');
      var evidenceText;
      if (theme.matchedCount) {
        evidenceText = theme.matchedCount + ' matching task(s)' + (theme.monthCount ? ' across ' + theme.monthCount + ' month(s)' : '') + (theme.trackedMinutes > 0 ? ' with ' + formatDurationMinutes(theme.trackedMinutes) + ' tracked' : '') + '.' +
          (ids ? '<div class="task-ids">Tasks ' + escapeHtml(ids) + (theme.matchedIds.length > 60 ? ' and more' : '') + '</div>' : '');
      } else {
        evidenceText = 'No task matches the theme keywords yet.';
      }
      parts.push('<tr><td class="score-cell">' + theme.effectiveScore + '/10</td><td class="weight-cell">' + theme.weight + '%</td><td>' + escapeHtml(theme.name) + '</td><td>' + evidenceText + '</td></tr>');
    });
    parts.push('</table>');
    parts.push('</section>');

    /* 5-8 report text */
    parts.push('<section class="report-part">');
    parts.push('<h2>5. What the Task Log Does Not Support</h2>');
    parts.push(listHtmlOrPlaceholder(effectiveReportItems('unsupported', analysis)));
    parts.push('<h2>6. Work in the Task Log That the Narrative Does Not Claim</h2>');
    parts.push('<p>These areas are in the task list but not in the narrative. That is acceptable for a claim, but it shows the narrative is selective, and it matters if the CRA asks for a full task list.</p>');
    parts.push(listHtmlOrPlaceholder(effectiveReportItems('unclaimed', analysis)));
    parts.push('<h2>7. Risks If the CRA Reviews These Records</h2>');
    parts.push(listHtmlOrPlaceholder(effectiveReportItems('risks', analysis)));
    parts.push('<h2>8. Recommendations to Raise the Score</h2>');
    parts.push(listHtmlOrPlaceholder(effectiveReportItems('recommendations', analysis)));
    parts.push('</section>');

    /* 9. Related Documents */
    parts.push('<section>');
    parts.push('<h2>9. Related Documents</h2>');
    if (hasReference) {
      parts.push('<p>The human-written narrative is <strong>' + escapeHtml(names.original) + '</strong>. The active working draft with citations is <strong>' + escapeHtml(names.working) + '</strong> in the claim folder.</p>');
      parts.push('<p>File roles: the human-written file is the original text and is never modified. The working draft is the evidence-backed master with task-ID citations, used as the technical annex and for scoring. The T661 form fields (lines 242, 244, 246) are prepared in <strong>' + escapeHtml(names.t661) + '</strong>, which contains both the clean pasteable text and the cited annex version. The full task list is <strong>' + escapeHtml(names.annex) + '</strong> and Annex A of the preparation document.</p>');
    } else {
      parts.push('<p>No human-written reference narrative was provided. The draft transcript is <strong>' + escapeHtml(names.original) + '</strong> and the active working draft with citations is <strong>' + escapeHtml(names.working) + '</strong> in the claim folder.</p>');
      parts.push('<p>File roles: the draft transcript holds the starting baseline built from the task list and code evidence. The working draft is the evidence-backed master with task-ID citations, used as the technical annex and for scoring. The T661 form fields (lines 242, 244, 246) are prepared in <strong>' + escapeHtml(names.t661) + '</strong>, which contains both the clean pasteable text and the cited annex version. The full task list is <strong>' + escapeHtml(names.annex) + '</strong> and Annex A of the preparation document.</p>');
    }
    parts.push('<div class="warn-box"><strong>Note:</strong> this analysis is based on the exported task names, statuses, dates and descriptions and the added code evidence digest. It does not verify the underlying code, tests or documentation line by line, which should be reviewed before the claim is finalized.</div>');
    parts.push('</section>');

    /* 10. Roadmap */
    parts.push('<section class="report-part">');
    parts.push('<h2>10. Roadmap to 90+ - Task List</h2>');
    parts.push('<p>The two scores move together: overall = 70 percent theme evidence + 30 percent investigation quality, so both components must pass 90 for the overall score to pass 90. Theme evidence is capped by the task records themselves, so the biggest gains come from enriching the task data, not from rewording the narrative.</p>');
    parts.push('<div class="warn-box">Honesty note: the CRA values contemporaneous records. Add new comments, results and statuses with their real dates, and keep the original task titles unchanged. Do not rewrite history.</div>');
    parts.push('<h3>Investigation quality: ' + analysis.investigationQuality.effective + ' to 90+ (30 percent of the overall score)</h3>');
    if (analysis.roadmap.investigationItems.length) {
      parts.push('<table class="report-table roadmap-table"><tr><th>No.</th><th>Task</th><th>Effect</th></tr>');
      analysis.roadmap.investigationItems.forEach(function (item, index) {
        parts.push('<tr><td>' + (index + 1) + '</td><td><strong>' + escapeHtml(item.focus) + ':</strong> ' + escapeHtml(item.action) + '</td><td>+' + item.effectPoints + '</td></tr>');
      });
      parts.push('</table>');
    } else {
      parts.push('<p class="doc-placeholder">Investigation quality is already at full marks on the automatic checks.</p>');
    }
    parts.push('<h3>Theme evidence: ' + analysis.themeEvidencePercent + ' to 90+ (70 percent of the overall score)</h3>');
    if (analysis.roadmap.themeItems.length) {
      parts.push('<table class="report-table roadmap-table"><tr><th>No.</th><th>Theme (current)</th><th>Task</th><th>Effect</th></tr>');
      analysis.roadmap.themeItems.forEach(function (item, index) {
        parts.push('<tr><td>' + (index + 1) + '</td><td>' + escapeHtml(item.themeName) + ' (' + item.currentScore + '/10)</td><td>' + escapeHtml(item.action) + ' Target ' + item.targetScore + '/10.</td><td>+' + item.effectPoints + '</td></tr>');
      });
      parts.push('</table>');
    } else {
      parts.push('<p class="doc-placeholder">Theme evidence is already at 90 or more.</p>');
    }
    parts.push('<h3>Overall: ' + analysis.overallRelatedness + ' to 90+</h3>');
    parts.push('<ol>' + analysis.roadmap.overallSteps.map(function (step) { return '<li>' + escapeHtml(step) + '</li>'; }).join('') + '</ol>');
    parts.push('</section>');

    /* 11. Contradiction check */
    parts.push('<section class="report-part">');
    parts.push('<h2>11. Contradiction Check - Working Draft vs Sources</h2>');
    parts.push('<p>This section compares the working draft (' + escapeHtml(names.working) + ') against ' + (hasReference ? 'the human-written version' : 'the drafted baseline') + ' and the task export, and lists every contradiction found so they can be resolved one by one. Task IDs exist only in the working draft; ' + (hasReference ? 'the human-written version contains no citations.' : 'the task export is the citation authority.') + '</p>');
    var manualRows = state.report.contradictions || [];
    var allRows = analysis.contradictionsAuto.concat(manualRows);
    if (!allRows.length) {
      parts.push('<p class="doc-placeholder">No contradictions found by the automatic check.</p>');
    } else {
      parts.push('<table class="report-table">');
      parts.push('<tr><th>No.</th><th>Location in draft</th><th>What the draft says</th><th>Checked against</th><th>What the sources show</th><th>Status</th></tr>');
      allRows.forEach(function (row, index) {
        parts.push('<tr><td>' + (index + 1) + '</td><td>' + escapeHtml(row.location) + '</td><td>' + escapeHtml(row.says) + '</td><td>' + escapeHtml(row.checked) + '</td><td>' + escapeHtml(row.sourceShows) + '</td><td>' + escapeHtml(row.status) + '</td></tr>');
      });
      parts.push('</table>');
    }
    parts.push('</section>');

    return buildDocumentShell({
      title: projectTitle + ' - SR&ED Task Relatedness Report',
      bodyHtml: parts.join('\n')
    });
  }

  /* ── Document 3: working master ──────────────────── */

  function buildSupportingRecordsParagraphs(analysis) {
    var profile = analysis.profile;
    var tasks = getTaskList();
    var timeExamples = tasks.slice().filter(function (task) { return parseTimeSpentToMinutes(task.timeSpent) > 0; })
      .sort(function (left, right) { return parseTimeSpentToMinutes(right.timeSpent) - parseTimeSpentToMinutes(left.timeSpent); })
      .slice(0, 2)
      .map(function (task) { return formatDurationMinutes(parseTimeSpentToMinutes(task.timeSpent)) + ' on task ' + task.id; });
    var peopleNames = personnelRows(analysis).map(function (person) { return person.name; });
    var firstParagraph = 'Contemporaneous supporting records for this project include: the task list (' + profile.taskCount + ' tasks' + (profile.minCreated || profile.maxDone ? ', ' + buildDateRangeText(profile.minCreated, profile.maxDone) : '') + ', including the task IDs cited above)' +
      (timeExamples.length ? ', tracked time entries (for example ' + timeExamples.join(' and ') + ')' : '') +
      ', testing and production-update records, and the source code repositories.';
    var secondParagraph = 'The work was performed by ' + (peopleNames.length ? peopleNames.join(', ') : 'the technical team') + '. Time spent on individual tasks is tracked in the task list. The task log spans ' + buildDateRangeText(profile.minCreated, profile.maxDone) + (profile.claimPeriodConfigured ? ' and the claim year is ' + claimYearLabel() + '.' : '.');
    return [firstParagraph, secondParagraph];
  }

  function buildWorkingMasterHtml(analysis) {
    var names = fileNames();
    var projectTitle = state.project.title || 'Project';
    var cited = state.narrative.cited;
    var hasReference = analysis.hasReferenceNarrative;
    var parts = [];
    parts.push(docHeaderHtml(
      projectTitle,
      'Tax year ' + claimTag() + ' - T661 Part 2 - Working master with citations',
      ['Built from: ' + (hasReference ? 'original narrative' : 'drafted narrative (task list and code evidence)') + ' + relatedness report + task data', 'Version 1.0', hasReference ? 'Human version unchanged' : 'No reference narrative']
    ));
    parts.push('<div class="part-banner">' + (hasReference
      ? 'Working master: the corrected narrative with task-ID citations. The original human version (' + escapeHtml(names.original) + ') is the source of truth and is never modified. The pasteable T661 text is in ' + escapeHtml(names.t661) + '.'
      : 'Working master: the corrected narrative with task-ID citations, drafted from the task records and code evidence. No human-written reference narrative was provided; the draft transcript is ' + escapeHtml(names.original) + '. The pasteable T661 text is in ' + escapeHtml(names.t661) + '.') + '</div>');
    LINE_KEYS.forEach(function (key) {
      parts.push('<section>');
      parts.push('<h2>' + key + ' - ' + escapeHtml(LINE_QUESTIONS[key]) + '</h2>');
      parts.push(paragraphsToDocHtml(cited['line' + key]));
      parts.push('</section>');
    });
    parts.push('<section>');
    parts.push('<h2>Supporting Records and Personnel</h2>');
    buildSupportingRecordsParagraphs(analysis).forEach(function (paragraph) {
      parts.push('<p>' + escapeHtml(paragraph) + '</p>');
    });
    parts.push('</section>');

    /* Progress tracker (screen only) */
    var fixedItems = [];
    if (claimPeriodInfo().configured) fixedItems.push('Claim year confirmed as ' + claimYearLabel() + '.');
    if (analysis.profile.taskCount) {
      if (claimPeriodInfo().configured && !analysis.profile.outOfYear.length && !analysis.profile.reviewTasks.length) {
        if (analysis.profile.inYearCount === 0 && analysis.profile.undatedCount) fixedItems.push('No task dates could be read for ' + analysis.profile.taskCount + ' task(s); check the workbook date columns.');
        else if (analysis.profile.undatedCount) fixedItems.push(analysis.profile.inYearCount + ' of ' + analysis.profile.taskCount + ' tasks fall inside the claim year; ' + analysis.profile.undatedCount + ' have no readable date.');
        else fixedItems.push('All ' + analysis.profile.taskCount + ' tasks fall inside the claim year.');
      }
      else if (analysis.profile.outOfYear.length) fixedItems.push(analysis.profile.outOfYear.length + ' task(s) fall outside the claim year and need review.');
      else if (analysis.profile.reviewTasks.length) fixedItems.push(analysis.profile.reviewTasks.length + ' task(s) were created before the claim year with no completion date and need confirmation.');
    }
    if (analysis.citedCitations.ids.length) {
      fixedItems.push('Task citations in the cited master: ' + (analysis.citedCitations.ids.length - analysis.citedCitations.missing.length) + ' verified, ' + analysis.citedCitations.missing.length + ' missing.');
    }
    LINE_KEYS.forEach(function (key) {
      var words = wordCountOf(lineTextFor(analysis.pasteableLines, key));
      fixedItems.push('Line ' + key + ' pasteable text: ' + words + ' of ' + LINE_LIMITS[key] + ' words.');
    });
    parts.push('<section class="progress-tracker screen-only">');
    parts.push('<h2>Progress Tracker - Relatedness Score and Next Steps</h2>');
    parts.push('<p class="tracker-note">Working note: this section is not part of the T661 narrative and is hidden when printing. Overall relatedness: ' + analysis.overallRelatedness + '/100.</p>');
    parts.push('<h3>What this draft already fixed</h3>');
    parts.push('<ul>' + fixedItems.map(function (item) { return '<li>' + escapeHtml(item) + '</li>'; }).join('') + '</ul>');
    parts.push('<h3>What to do next</h3>');
    parts.push('<ol>' + analysis.roadmap.overallSteps.map(function (step) { return '<li>' + escapeHtml(step) + '</li>'; }).join('') + '</ol>');
    parts.push('</section>');

    return buildDocumentShell({
      title: projectTitle + ' - SR&ED Technical Narrative (Working Master)',
      bodyHtml: parts.join('\n')
    });
  }

  /* ── Document 4: human version transcript ────────── */

  function buildOriginalNarrativeHtml(analysis) {
    var projectTitle = state.project.title || 'Project';
    var hasReference = hasReferenceNarrative();
    var original = hasReference ? state.narrative.original : state.narrative.cited;
    var parts = [];
    parts.push(docHeaderHtml(
      projectTitle,
      'Tax year ' + claimTag() + ' - T661 Part 2',
      [hasReference ? 'Transcribed from: ' + (state.project.narrativeSourceName || 'the original human-written narrative') : 'Draft baseline: no human-written reference narrative was provided', 'Version 1.0']
    ));
    parts.push('<div class="doc-toolbar">' +
      '<span id="editStatusLabel" style="font-size:12.5px;color:#5a6675;margin-right:auto;">Changes stay in this browser tab until you download the file</span>' +
      '<button type="button" id="resetButton">Reset to original</button>' +
      '<button type="button" id="downloadButton">Download updated file</button>' +
      '<button type="button" id="printButton">Print / PDF</button>' +
      '</div>');
    parts.push('<div class="edit-hint">' + (hasReference
      ? 'Click any paragraph to edit it. The original Word document is unchanged; this file is the editable working copy. Download the file to keep your edits.'
      : 'Click any paragraph to edit it. This file is the editable transcript of the drafted baseline (the cited master) used when no human-written narrative exists. Download the file to keep your edits.') + '</div>');
    LINE_KEYS.forEach(function (key) {
      parts.push('<section><h2>' + key + ' - ' + escapeHtml(LINE_QUESTIONS[key]) + '</h2>' +
        paragraphsToDocHtml(original['line' + key]).replace(/<p>/g, '<p contenteditable="true">') + '</section>');
    });
    var script = [
      '(function () {',
      '  var downloadButton = document.getElementById(\'downloadButton\');',
      '  var resetButton = document.getElementById(\'resetButton\');',
      '  var printButton = document.getElementById(\'printButton\');',
      '  if (downloadButton) {',
      '    downloadButton.addEventListener(\'click\', function () {',
      '      var markup = \'<!DOCTYPE html>\\n\' + document.documentElement.outerHTML;',
      '      var blob = new Blob([markup], { type: \'text/html\' });',
      '      var link = document.createElement(\'a\');',
      '      link.href = URL.createObjectURL(blob);',
      '      link.download = \'' + fileNames().original.replace(/'/g, '') + '\';',
      '      document.body.appendChild(link);',
      '      link.click();',
      '      document.body.removeChild(link);',
      '      setTimeout(function () { URL.revokeObjectURL(link.href); }, 2000);',
      '    });',
      '  }',
      '  if (resetButton) { resetButton.addEventListener(\'click\', function () { window.location.reload(); }); }',
      '  if (printButton) { printButton.addEventListener(\'click\', function () { window.print(); }); }',
      '})();'
    ].join('\n');
    return buildDocumentShell({
      title: projectTitle + ' - SR&ED Technical Narrative (' + (hasReference ? 'Original' : 'Draft Baseline') + ')',
      bodyHtml: parts.join('\n'),
      script: script
    });
  }

  /* ── Document 5: task annex data file ────────────── */

  function buildTaskAnnexJs(analysis) {
    var varName = annexVarName();
    var tasks = getTaskList();
    var lines = [];
    lines.push('/* ' + (state.project.title || 'Project') + ' task annex - generated ' + todayIsoDate() + ' - ' + tasks.length + ' tasks. Companion file for the T661 preparation document (Annex A). */');
    if (!tasks.length) {
      lines.push('var ' + varName + ' = [];');
      return lines.join('\n') + '\n';
    }
    var rows = tasks.map(function (task) {
      return '[' + [task.id, task.name, task.sprint, task.status, task.done, task.timeSpent].map(function (value) { return JSON.stringify(value == null ? '' : String(value)); }).join(', ') + ']';
    });
    lines.push('var ' + varName + ' = [');
    lines.push(rows.join(',\n'));
    lines.push('];');
    return lines.join('\n') + '\n';
  }

  /* ── Document registry ───────────────────────────── */

  function documentList() {
    var names = fileNames();
    var hasReference = hasReferenceNarrative();
    return [
      {
        key: 't661',
        title: 'T661 Preparation Document',
        fileName: names.t661,
        kind: 'html',
        description: 'Part 1 pasteable form text with live word counters, Part 2 evidence citation version, version comparison, audit package and Annex A full task list.'
      },
      {
        key: 'report',
        title: 'Task Relatedness Report',
        fileName: names.report,
        kind: 'html',
        description: 'Purpose and method, data profile, relatedness scores, theme-by-theme evidence, unsupported claims, risks, recommendations, roadmap to 90+ and contradiction check.'
      },
      {
        key: 'working',
        title: 'Working Master (Cited Narrative)',
        fileName: names.working,
        kind: 'html',
        description: 'Corrected narrative with task-ID citations, supporting records and personnel, plus the screen-only progress tracker.'
      },
      {
        key: 'original',
        title: hasReference ? 'Human Version Transcript' : 'Draft Baseline Transcript',
        fileName: names.original,
        kind: 'html',
        description: hasReference ? 'Editable transcript of the original human-written narrative, preserved as the source of truth.' : 'Editable transcript of the drafted baseline (cited master) used when no human-written narrative exists.'
      },
      {
        key: 'annex',
        title: 'Task Annex Data File',
        fileName: names.annex,
        kind: 'js',
        description: 'Companion JavaScript file with every task row: ID, task, group, status, completed date and time tracked.'
      }
    ];
  }

  function buildDocumentContent(key) {
    var analysis = getAnalysis();
    if (key === 't661') return buildT661PrepHtml(analysis);
    if (key === 'report') return buildRelatednessReportHtml(analysis);
    if (key === 'working') return buildWorkingMasterHtml(analysis);
    if (key === 'original') return buildOriginalNarrativeHtml(analysis);
    if (key === 'annex') return buildTaskAnnexJs(analysis);
    return '';
  }

  /* ── Persistence and save state ──────────────────── */

  function notify(message, severity) {
    if (typeof tool.notify === 'function') tool.notify(message, severity || 'info');
  }

  function setSaveState(kind) {
    var element = byId('sred-save-state');
    if (!element) return;
    var states = {
      idle: ['Not saved yet', 'is-idle'],
      unsaved: ['Unsaved changes', 'is-unsaved'],
      saving: ['Saving...', 'is-saving'],
      saved: ['Saved', 'is-saved'],
      staged: ['Draft - use CMS Save', 'is-staged'],
      error: ['Could not save', 'is-error']
    };
    var picked = states[kind] || states.idle;
    element.textContent = picked[0];
    element.className = 'sred-save ' + picked[1];
  }

  function warnOnceStaged() {
    if (ui.warnedStaged) return;
    ui.warnedStaged = true;
    notify('Your changes are kept in this form. Click Save in the CMS to store them.', 'info');
  }

  function requestParentSave() {
    if (typeof tool.requestSave !== 'function') {
      setSaveState('staged');
      warnOnceStaged();
      return;
    }
    var sequence = ++ui.saveSeq;
    try {
      tool.requestSave(function (error, ok) {
        if (sequence !== ui.saveSeq) return;
        if (error || !ok) {
          setSaveState('staged');
          warnOnceStaged();
        } else {
          setSaveState('saved');
        }
      });
    } catch (error) {
      setSaveState('staged');
      warnOnceStaged();
    }
  }

  function saveNow() {
    if (ui.saveTimer) {
      clearTimeout(ui.saveTimer);
      ui.saveTimer = null;
    }
    if (ui.readOnly || !ui.booted) return;
    var value = buildSaveValue();
    var signature = signatureOf(value);
    if (!signature) {
      setSaveState('error');
      return;
    }
    if (signature === ui.lastStagedSignature) {
      ui.dirty = false;
      setSaveState('saved');
      return;
    }
    var json = safeJsonString(value);
    if (json.length > SIZE_WARN_CHARS && !ui.warnedSize) {
      ui.warnedSize = true;
      notify('This SR&ED record is getting large. Consider removing tasks not in the claim period.', 'warning');
    }
    ui.lastStagedSignature = signature;
    ui.dirty = false;
    try {
      tool.setValue(value);
    } catch (error) {
      ui.dirty = true;
      setSaveState('error');
      return;
    }
    setSaveState('saving');
    requestParentSave();
  }

  function safeJsonString(value) {
    try {
      return JSON.stringify(value);
    } catch (error) {
      return '';
    }
  }

  function markDirty() {
    state.updatedAt = new Date().toISOString();
    invalidateAnalysis();
    if (ui.readOnly || !ui.booted) return;
    ui.dirty = true;
    ui.saveSeq += 1;
    setSaveState('unsaved');
    if (ui.saveTimer) clearTimeout(ui.saveTimer);
    ui.saveTimer = setTimeout(saveNow, SAVE_DEBOUNCE_MS);
  }

  function showExternalBanner(show) {
    var banner = byId('sred-external-banner');
    if (banner) banner.hidden = !show;
  }

  function applyValue(rawValue) {
    state = normalizeState(rawValue);
    if (!state.themes.length && getTaskList().length) {
      state.themes = defaultThemesForNewProject();
      state.themesSeeded = true;
    }
    ui.lastStagedSignature = signatureOf(rawValue);
    ui.dirty = false;
    ui.pendingExternal = null;
    ui.themeEditor = null;
    ui.clearTasksArmed = false;
    if (ui.clearTasksTimer) { clearTimeout(ui.clearTasksTimer); ui.clearTasksTimer = null; }
    closeTaskDetailDrawer();
    closePreview();
    showExternalBanner(false);
    invalidateAnalysis();
    syncProjectFields();
    renderHeader();
    renderActiveTab();
    setSaveState(rawValue == null ? 'idle' : 'saved');
  }

  function handleIncomingValue(rawValue) {
    var signature = signatureOf(rawValue);
    if (signature === ui.lastStagedSignature) return;
    if (ui.dirty) {
      ui.pendingExternal = rawValue;
      showExternalBanner(true);
      return;
    }
    applyValue(rawValue);
  }

  function loadExternalValue() {
    if (ui.pendingExternal !== null && ui.pendingExternal !== undefined) {
      var value = ui.pendingExternal;
      ui.pendingExternal = null;
      applyValue(value);
      notify('Latest version loaded.', 'info');
    }
  }

  /* ── Read-only and parameter helpers ─────────────── */

  function readOnlyNow() {
    try {
      return typeof tool.isReadOnly === 'function' ? !!tool.isReadOnly() : false;
    } catch (error) {
      return false;
    }
  }

  function paramFlag(name, fallback) {
    var raw = typeof tool.param === 'function' ? tool.param(name, '') : '';
    if (raw === null || raw === undefined || raw === '') return fallback;
    var lower = String(raw).toLowerCase();
    return lower === 'yes' || lower === 'true' || lower === '1' || lower === 'on';
  }

  function aiAvailable() {
    if (ui.aiBlocked) return false;
    if (!paramFlag('allowAi', true)) return false;
    return typeof tool.requestAI === 'function';
  }

  function pdfExportAllowed() {
    return paramFlag('allowExportPdf', false) && typeof tool.requestExportPdf === 'function';
  }

  function applyReadOnly(readOnly) {
    ui.readOnly = !!readOnly;
    var app = byId('sred-app');
    if (!app) return;
    app.classList.toggle('is-readonly', ui.readOnly);
    var banner = byId('sred-readonly-banner');
    if (banner) banner.hidden = !ui.readOnly;
    var controls = app.querySelectorAll('input, textarea, select');
    Array.prototype.forEach.call(controls, function (control) {
      if (control.hasAttribute('data-view-control')) {
        control.disabled = false;
        return;
      }
      control.disabled = ui.readOnly;
    });
    var editButtons = app.querySelectorAll('[data-edit]');
    Array.prototype.forEach.call(editButtons, function (button) {
      button.disabled = ui.readOnly || button.getAttribute('data-unavailable') === '1';
    });
    var nonEditButtons = app.querySelectorAll('button:not([data-edit])');
    Array.prototype.forEach.call(nonEditButtons, function (button) {
      button.disabled = button.getAttribute('data-unavailable') === '1';
    });
  }

  /* ── DOM helpers ─────────────────────────────────── */

  function setText(element, text) {
    if (element) element.textContent = text;
  }

  function setHtml(element, html) {
    if (element) element.innerHTML = html;
  }

  function setValueIfNotFocused(element, value) {
    if (!element) return;
    if (document.activeElement === element) return;
    element.value = value == null ? '' : String(value);
  }

  var PROJECT_INPUT_MAP = {
    'sred-project-title': 'title',
    'sred-fy-start': 'fiscalYearStart',
    'sred-fy-end': 'fiscalYearEnd',
    'sred-repo-provider': 'repoProvider',
    'sred-repo-url': 'repoUrl',
    'sred-repo-branch': 'repoBranch'
  };

  var ORIGINAL_NARRATIVE_MAP = {
    'sred-original-242': 'line242',
    'sred-original-244': 'line244',
    'sred-original-246': 'line246'
  };

  var REPORT_FIELD_BY_ID = {
    'sred-report-unsupported': 'unsupported',
    'sred-report-unclaimed': 'unclaimed',
    'sred-report-risks': 'risks',
    'sred-report-recommendations': 'recommendations'
  };

  var EDIT_ACTIONS = {
    'upload-tasks': true,
    'parse-tasks': true,
    'clear-tasks': true,
    'upload-narrative': true,
    'build-pasteable': true,
    'ai-draft': true,
    'add-theme': true,
    'edit-theme': true,
    'save-theme': true,
    'cancel-theme': true,
    'remove-theme': true,
    'reset-theme-scores': true,
    'use-suggested-iq': true,
    'reset-readiness': true,
    'reset-relatedness': true,
    'add-contradiction': true,
    'remove-contradiction': true,
    'upload-code-zip': true,
    'fetch-repo': true,
    'remove-source': true
  };

  /* ── CRA filing deadline info ────────────────────── */

  function corporationDeadlineFromTaxYearEnd(taxYearEndIso) {
    if (!validIsoDate(taxYearEndIso)) return '';
    var taxYearEndParts = taxYearEndIso.split('-');
    var taxYearEndYear = Number(taxYearEndParts[0]);
    var taxYearEndMonth = Number(taxYearEndParts[1]);
    var taxYearEndDay = Number(taxYearEndParts[2]);
    var taxYearEndMonthLastDay = new Date(Date.UTC(taxYearEndYear, taxYearEndMonth, 0)).getUTCDate();
    var taxYearEndIsMonthEnd = taxYearEndDay === taxYearEndMonthLastDay;
    var deadlineMonthIndex = (taxYearEndMonth - 1) + 18;
    var deadlineYear = taxYearEndYear + Math.floor(deadlineMonthIndex / 12);
    var deadlineMonth = (deadlineMonthIndex % 12) + 1;
    var deadlineMonthLastDay = new Date(Date.UTC(deadlineYear, deadlineMonth, 0)).getUTCDate();
    var deadlineDay = taxYearEndIsMonthEnd ? deadlineMonthLastDay : Math.min(taxYearEndDay, deadlineMonthLastDay);
    return deadlineYear + '-' + pad2(deadlineMonth) + '-' + pad2(deadlineDay);
  }

  function renderCraDeadlineInfo() {
    var container = byId('sred-cra-deadline');
    if (!container) return;
    var taxYearEndIso = state.project.fiscalYearEnd;
    if (!validIsoDate(taxYearEndIso)) {
      container.innerHTML = '<p><strong>Set the claim year end to see the CRA SR&amp;ED reporting deadline.</strong></p>' +
        '<p>Information only: the standard corporation deadline is 18 months after the tax year end; other taxpayer types may differ.</p>';
      return;
    }
    var deadlineIso = corporationDeadlineFromTaxYearEnd(taxYearEndIso);
    container.innerHTML = '<p><strong>CRA SR&amp;ED reporting deadline (corporation): ' + escapeHtml(formatDisplayDate(deadlineIso)) + '</strong></p>' +
      '<p>18 months after the claim year end (' + escapeHtml(formatDisplayDate(taxYearEndIso)) + '). For a corporation, the T2 return is due 6 months after the year end and the SR&amp;ED reporting deadline is 12 months after that. If the deadline falls on a weekend or CRA-recognized holiday, the next business day applies. Information only - confirm the deadline with your tax advisor; other taxpayer types have different rules.</p>';
  }

  /* ── Project tab rendering ───────────────────────── */

  function syncProjectFields() {
    Object.keys(PROJECT_INPUT_MAP).forEach(function (id) {
      var element = byId(id);
      if (element) setValueIfNotFocused(element, state.project[PROJECT_INPUT_MAP[id]] || '');
    });
    Object.keys(ORIGINAL_NARRATIVE_MAP).forEach(function (id) {
      var element = byId(id);
      if (element) setValueIfNotFocused(element, paragraphsToText(state.narrative.original[ORIGINAL_NARRATIVE_MAP[id]]));
    });
    LINE_KEYS.forEach(function (key) {
      autoSizeNarrativeTextarea(byId('sred-original-' + key));
    });
    renderCraDeadlineInfo();
  }

  function renderHeader() {
    var line = byId('sred-project-line');
    if (line) {
      var extras = [];
      if (state.project.title && state.project.title.trim()) {
        if (getTaskList().length) extras.push(getTaskList().length + ' tasks');
        if (claimPeriodInfo().configured) extras.push(claimYearLabel());
        line.textContent = state.project.title.trim() + (extras.length ? ' - ' + extras.join(' - ') : '');
      } else if (getTaskList().length) {
        line.textContent = getTaskList().length + ' tasks loaded - add the project title in step 1';
      } else {
        line.textContent = 'No project loaded yet';
      }
    }
    var badge = byId('sred-build');
    if (badge) badge.textContent = 'tool build ' + TOOL_BUILD;
  }

  /* ── Tasks tab rendering ─────────────────────────── */

  function statCardHtml(label, value, note, tone) {
    return '<div class="sred-stat' + (tone ? ' is-' + tone : '') + '">' +
      '<p class="sred-stat-label">' + escapeHtml(label) + '</p>' +
      '<p class="sred-stat-value">' + escapeHtml(value) + '</p>' +
      (note ? '<p class="sred-stat-note">' + escapeHtml(note) + '</p>' : '') +
      '</div>';
  }

  function setTasksStatus(text) {
    setText(byId('sred-tasks-status'), text || '');
  }

  function updateClearTasksButton() {
    var button = byId('sred-tasks-clear');
    if (!button) return;
    var taskCount = getTaskList().length;
    button.hidden = !state.tasks || !taskCount;
    if (ui.clearTasksArmed) button.textContent = 'Click again to remove all ' + formatNumber(taskCount) + ' tasks';
    else button.textContent = taskCount ? 'Remove all tasks (' + formatNumber(taskCount) + ')' : 'Remove all tasks';
  }

  function renderTasksTab() {
    var analysis = getAnalysis();
    var profile = analysis.profile;

    updateClearTasksButton();
    var source = byId('sred-tasks-source');
    if (source) {
      source.textContent = state.tasks
        ? 'Loaded ' + profile.taskCount + ' tasks from ' + (state.tasks.sourceName || 'task export') + '.'
        : 'No task export loaded.';
    }

    var cards = byId('sred-profile-cards');
    if (cards) {
      if (!profile.taskCount) {
        cards.innerHTML = '<p class="sred-empty">Load a task export to build the profile.</p>';
      } else {
        var exportNote = profile.exportTotalTasksField && profile.exportTotalTasksField !== profile.taskCount
          ? 'Export header says ' + profile.exportTotalTasksField + ' tasks'
          : 'Source: ' + (profile.sourceName || 'task export');
        var taskDateValues = [profile.minCreated, profile.maxCreated, profile.minDone, profile.maxDone].filter(validIsoDate).sort();
        var taskDateValue = taskDateValues.length ? formatDisplayDate(taskDateValues[taskDateValues.length - 1]) : 'No dates';
        var taskDateNote = taskDateValues.length
          ? 'Earliest ' + formatDisplayDate(taskDateValues[0]) + (profile.undatedCount ? '; ' + profile.undatedCount + ' undated' : '')
          : 'No created or completed dates in the export';
        var missingDescriptions = profile.taskCount - profile.tasksWithDescription;
        cards.innerHTML = [
          statCardHtml('Total tasks', formatNumber(profile.taskCount), exportNote),
          statCardHtml('In claim year', profile.claimPeriodConfigured ? formatNumber(profile.inYearCount) + ' of ' + formatNumber(profile.taskCount) : 'Not set', profile.claimPeriodConfigured ? (profile.outOfYear.length ? profile.outOfYear.length + ' outside the claim year' : (profile.reviewTasks.length ? profile.reviewTasks.length + ' task(s) need review' : claimYearLabel() + (profile.undatedCount ? '; ' + profile.undatedCount + ' undated' : ''))) : 'Set the claim year in step 1', !profile.claimPeriodConfigured ? 'warn' : (profile.outOfYear.length ? 'bad' : (profile.reviewTasks.length ? 'warn' : 'good'))),
          statCardHtml('Completed', formatNumber(profile.completedCount), profile.openCount + ' open or in progress'),
          statCardHtml('Descriptions', profile.tasksWithDescription + ' of ' + profile.taskCount, missingDescriptions ? missingDescriptions + ' task(s) have no description' : 'All tasks have a description'),
          statCardHtml('Tracked time', formatDurationMinutes(profile.totalTrackedMinutes), profile.tasksWithTime + ' task(s) with time'),
          statCardHtml('People', String(profile.people.length), 'Named on tasks'),
          statCardHtml('Task dates', taskDateValue, taskDateNote)
        ].join('');
      }
    }

    renderYearCheck(analysis);
    renderStatusTable(profile);
    renderPeopleTable(profile);
    renderTaskPreview();
  }

  function renderYearCheck(analysis) {
    var container = byId('sred-year-check');
    if (!container) return;
    var profile = analysis.profile;
    if (!profile.taskCount) {
      container.innerHTML = '<p class="sred-empty">Load the task export to run the claim-year check.</p>';
      return;
    }
    if (!profile.claimPeriodConfigured) {
      container.innerHTML = '<div class="sred-check-box is-warn"><p><strong>Claim year not set.</strong> Enter the claim year start and end in step 1 so task dates and narrative dates can be checked.</p></div>';
      return;
    }
    if (profile.outOfYear.length) {
      var list = profile.outOfYear.slice(0, 20).map(function (task) {
        return '#' + task.id + ' ' + truncate(task.name, 60) + ' (' + (task.done || task.created || 'undated') + ')';
      }).join('; ');
      container.innerHTML = '<div class="sred-check-box is-bad"><p><strong>' + profile.outOfYear.length + ' task(s) fall outside the claim year (' + escapeHtml(claimYearLabel()) + ').</strong></p>' +
        '<p>' + escapeHtml(list) + (profile.outOfYear.length > 20 ? '; and ' + (profile.outOfYear.length - 20) + ' more' : '') + '</p>' +
        '<p>Only work performed inside the claim year can be described as performed in-year.</p></div>';
      return;
    }
    if (profile.reviewTasks.length) {
      var reviewList = profile.reviewTasks.slice(0, 20).map(function (task) {
        return '#' + task.id + ' ' + truncate(task.name, 60) + ' (created ' + (task.created || 'unknown') + ')';
      }).join('; ');
      container.innerHTML = '<div class="sred-check-box is-warn"><p><strong>' + profile.inYearCount + ' of ' + profile.taskCount + ' tasks have a date inside the claim year (' + escapeHtml(claimYearLabel()) + ').</strong></p>' +
        '<p>' + profile.reviewTasks.length + ' task(s) were created before the claim year with no completion date: ' + escapeHtml(reviewList) + (profile.reviewTasks.length > 20 ? '; and more' : '') + '.</p>' +
        '<p>Confirm their work dates or completion status before filing.</p></div>';
      return;
    }
    if (profile.undatedCount >= profile.taskCount) {
      container.innerHTML = '<div class="sred-check-box is-warn"><p><strong>No task dates could be read for these ' + profile.taskCount + ' task(s).</strong></p><p>Check the workbook date columns and date formats. The claim-year check needs at least one readable created or completed date on each task.</p></div>';
      return;
    }
    if (profile.undatedCount > 0) {
      container.innerHTML = '<div class="sred-check-box is-warn"><p><strong>' + profile.inYearCount + ' of ' + profile.taskCount + ' tasks have a date inside the claim year (' + escapeHtml(claimYearLabel()) + ').</strong></p><p>' + profile.undatedCount + ' task(s) have no created or completed date.</p></div>';
      return;
    }
    var extra = profile.completedInsideFromBefore
      ? ' ' + profile.completedInsideFromBefore + ' task(s) were created before the start and completed inside the year.'
      : '';
    container.innerHTML = '<div class="sred-check-box is-good"><p><strong>All ' + profile.taskCount + ' tasks fall inside the claim year (' + escapeHtml(claimYearLabel()) + ').</strong>' + escapeHtml(extra) + '</p></div>';
  }

  function renderStatusTable(profile) {
    var container = byId('sred-status-table');
    if (!container) return;
    if (!profile.statusBreakdown.length) {
      container.innerHTML = '<p class="sred-empty">No status data yet.</p>';
      return;
    }
    var rows = profile.statusBreakdown.map(function (row) {
      return '<tr><td>' + escapeHtml(row.status) + '</td><td class="sred-cell-num">' + formatNumber(row.count) + '</td><td class="sred-cell-num">' + row.share + '%</td><td>' + (row.completed ? '<span class="sred-badge sred-badge-good">Completed</span>' : '<span class="sred-badge">Open</span>') + '</td></tr>';
    }).join('');
    container.innerHTML = '<table class="sred-table"><thead><tr><th>Status</th><th>Tasks</th><th>Share</th><th>Counted as</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  function renderPeopleTable(profile) {
    var container = byId('sred-people-table');
    if (!container) return;
    if (!profile.people.length) {
      container.innerHTML = '<p class="sred-empty">No people named on the task records.</p>';
      return;
    }
    var rows = profile.people.map(function (person) {
      return '<tr><td>' + escapeHtml(person.name) + '</td><td class="sred-cell-num">' + formatNumber(person.taskCount) + '</td><td class="sred-cell-num">' + (person.trackedMinutes > 0 ? formatDurationMinutes(person.trackedMinutes) : 'none tracked') + '</td></tr>';
    }).join('');
    container.innerHTML = '<table class="sred-table"><thead><tr><th>Name</th><th>Tasks</th><th>Tracked time</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  function renderTaskPreview() {
    var container = byId('sred-task-table');
    var countLabel = byId('sred-task-list-count');
    if (!container) return;
    var tasks = getTaskList();
    if (!tasks.length) {
      container.innerHTML = '<p class="sred-empty">No tasks loaded.</p>';
      if (countLabel) countLabel.textContent = '';
      return;
    }
    var searchInput = byId('sred-task-search');
    var query = searchInput ? String(searchInput.value || '').trim().toLowerCase() : '';
    var filtered = query
      ? tasks.filter(function (task) { return taskSearchText(task).indexOf(query) !== -1 || String(task.id).toLowerCase().indexOf(query) !== -1; })
      : tasks;
    if (countLabel) {
      countLabel.textContent = query
        ? 'Showing ' + Math.min(filtered.length, 400) + ' of ' + filtered.length + ' matching task(s)'
        : 'Showing ' + Math.min(filtered.length, 400) + ' of ' + filtered.length + ' task(s)';
    }
    if (!filtered.length) {
      container.innerHTML = '<p class="sred-empty">No task matches the search.</p>';
      return;
    }
    var shown = filtered.slice(0, 400);
    var rows = shown.map(function (task) {
      var descriptionPreview = task.description ? truncate(cleanTaskDescription(task.description).replace(/\s+/g, ' ').trim(), 110) : '';
      return '<tr class="sred-task-row" data-action="open-task-detail" data-task-id="' + escapeHtml(task.id) + '" tabindex="0">' +
        '<td>' + escapeHtml(task.id) + '</td>' +
        '<td class="sred-task-name"><span class="sred-task-name-text">' + escapeHtml(task.name) + '</span>' + (descriptionPreview ? '<span class="sred-task-row-note">' + escapeHtml(descriptionPreview) + '</span>' : '') + '</td>' +
        '<td>' + escapeHtml(task.sprint) + '</td><td>' + escapeHtml(task.status) + '</td><td>' + escapeHtml(task.done) + '</td><td>' + escapeHtml(task.timeSpent) + '</td>' +
        '<td class="sred-task-open-cell">View details</td></tr>';
    }).join('');
    container.innerHTML = '<table class="sred-table sred-task-table"><thead><tr><th>ID</th><th>Task</th><th>Group</th><th>Status</th><th>Completed</th><th>Time tracked</th><th>Details</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }

  function findTaskById(taskId) {
    var targetId = String(taskId == null ? '' : taskId);
    var tasks = getTaskList();
    for (var index = 0; index < tasks.length; index += 1) {
      if (String(tasks[index].id) === targetId) return tasks[index];
    }
    return null;
  }

  function taskDateDetailText(iso) {
    if (!iso) return 'Not set';
    return validIsoDate(iso) ? formatDisplayDate(iso) + ' (' + iso + ')' : String(iso);
  }

  function renderTaskDetailDrawer() {
    var body = byId('sred-task-drawer-body');
    if (!body) return;
    var task = findTaskById(ui.taskDetailId);
    if (!task) { closeTaskDetailDrawer(); return; }
    var title = byId('sred-task-drawer-title');
    var subtitle = byId('sred-task-drawer-subtitle');
    if (title) title.textContent = task.name || ('Task ' + task.id);
    if (subtitle) subtitle.textContent = 'Task ' + (task.id || '(no ID)') + (task.sprint ? ' - ' + task.sprint : '');
    var description = cleanTaskDescription(task.description || '').trim();
    var status = String(task.status || '').trim();
    var statusHtml = status
      ? '<span class="sred-badge ' + (statusLooksCompleted(status) ? 'sred-badge-good' : 'sred-badge-info') + '">' + escapeHtml(status) + '</span>'
      : 'Not set';
    var fields = [
      { label: 'Task ID', value: task.id || 'Not set' },
      { label: 'Status', html: statusHtml },
      { label: 'Assignees', value: task.assignees && task.assignees.length ? task.assignees.join(', ') : 'Not assigned' },
      { label: 'Created', value: taskDateDetailText(task.created) },
      { label: 'Completed', value: taskDateDetailText(task.done) },
      { label: 'Time tracked', value: task.timeSpent || 'Not set' },
      { label: 'Sprint / group', value: task.sprint || 'Not set' },
      { label: 'Priority', value: task.priority || 'Not set' },
      { label: 'Tags', value: task.tags && task.tags.length ? task.tags.join(', ') : 'None' },
      { label: 'Parent task', value: task.parent || 'None' }
    ];
    var html = '';
    html += '<section class="sred-drawer-section"><h4 class="sred-drawer-section-title">Description</h4>';
    if (description) html += '<p class="sred-drawer-description">' + escapeHtml(description) + '</p>';
    else html += '<p class="sred-empty">No description is stored for this task row.</p>';
    html += '</section>';
    html += '<section class="sred-drawer-section"><h4 class="sred-drawer-section-title">Task fields</h4><dl class="sred-drawer-fields">';
    fields.forEach(function (field) {
      html += '<div class="sred-drawer-field"><dt>' + escapeHtml(field.label) + '</dt><dd>' + (field.html != null ? field.html : escapeHtml(field.value)) + '</dd></div>';
    });
    html += '</dl></section>';
    var extraFields = task.extraFields || [];
    if (extraFields.length) {
      html += '<section class="sred-drawer-section"><h4 class="sred-drawer-section-title">Imported row fields</h4><dl class="sred-drawer-fields">';
      extraFields.forEach(function (field) {
        html += '<div class="sred-drawer-field"><dt>' + escapeHtml(field.label) + '</dt><dd>' + escapeHtml(field.value) + '</dd></div>';
      });
      html += '</dl></section>';
    }
    body.innerHTML = html;
  }

  function openTaskDetailDrawer(taskId) {
    var task = findTaskById(taskId);
    if (!task) return;
    ui.taskDetailId = String(task.id);
    renderTaskDetailDrawer();
    var backdrop = byId('sred-task-drawer-backdrop');
    var drawer = byId('sred-task-drawer');
    if (backdrop) backdrop.hidden = false;
    if (drawer) {
      drawer.hidden = false;
      drawer.setAttribute('aria-hidden', 'false');
    }
    var closeButton = byId('sred-task-drawer-close');
    if (closeButton && typeof closeButton.focus === 'function') {
      try { closeButton.focus(); } catch (error) { /* ignore focus on old engines */ }
    }
  }

  function closeTaskDetailDrawer() {
    ui.taskDetailId = '';
    var backdrop = byId('sred-task-drawer-backdrop');
    var drawer = byId('sred-task-drawer');
    if (backdrop) backdrop.hidden = true;
    if (drawer) {
      drawer.hidden = true;
      drawer.setAttribute('aria-hidden', 'true');
    }
  }

  /* ── Narrative tab rendering ─────────────────────── */

  function syncNarrativeModeButtons() {
    var citedButton = byId('sred-mode-cited');
    var pasteableButton = byId('sred-mode-pasteable');
    if (citedButton) {
      citedButton.classList.toggle('is-active', ui.narrativeMode === 'cited');
      citedButton.setAttribute('aria-pressed', ui.narrativeMode === 'cited' ? 'true' : 'false');
    }
    if (pasteableButton) {
      pasteableButton.classList.toggle('is-active', ui.narrativeMode === 'pasteable');
      pasteableButton.setAttribute('aria-pressed', ui.narrativeMode === 'pasteable' ? 'true' : 'false');
    }
    var note = byId('sred-narrative-mode-note');
    if (note) {
      note.textContent = ui.narrativeMode === 'cited'
        ? 'Cited master: the corrected narrative with task IDs in parentheses. This is the supporting technical annex, not the form text.'
        : 'Pasteable form text: clean narrative with no task citations, ready to paste into T661 lines 242, 244 and 246.';
    }
  }

  function getTaskExportIdSet() {
    var set = {};
    getTaskList().forEach(function (task) { set[task.id] = true; });
    return set;
  }

  function updateNarrativeFeedbackForLine(key, analysis) {
    var lines = state.narrative[ui.narrativeMode]['line' + key] || [];
    var text = joinParagraphs(lines);
    var words = wordCountOf(text);
    var limit = LINE_LIMITS[key];
    var pill = byId('sred-wc-' + key);
    if (pill) {
      pill.textContent = words + ' of ' + limit + ' words';
      pill.className = 'sred-wc ' + (words > limit ? 'is-bad' : (words > 0 ? 'is-good' : ''));
    }
    var flags = [];
    if (words > limit) {
      flags.push({ tone: 'bad', html: '<strong>Over the limit:</strong> ' + words + ' words, limit ' + limit + '. Trim ' + (words - limit) + ' word(s).' });
    }
    if (!words) {
      flags.push({ tone: 'info', html: '<strong>Empty.</strong> Paste or draft line ' + key + ' text.' });
    }
    if (words) {
      if (ui.narrativeMode === 'cited') {
        var citationInfo = extractCitationsFromText(text);
        if (citationInfo.ids.length) {
          var exportIds = getTaskExportIdSet();
          var missing = citationInfo.ids.filter(function (id) { return !exportIds[id]; });
          if (!getTaskList().length) {
            flags.push({ tone: 'warn', html: '<strong>' + citationInfo.ids.length + ' task ID(s) cited</strong> - load the task export to verify them.' });
          } else if (missing.length) {
            flags.push({ tone: 'bad', html: '<strong>Unknown task ID(s):</strong> ' + escapeHtml(missing.join(', ')) + ' not found in the task export.' });
          } else {
            flags.push({ tone: 'good', html: '<strong>' + citationInfo.ids.length + ' task ID(s) cited</strong> and found in the task export.' });
          }
        } else {
          flags.push({ tone: 'warn', html: '<strong>No task citation</strong> in this line yet. Add task IDs in parentheses, for example (task 370) or (tasks 66 to 69).' });
        }
      } else {
        var stray = extractCitationsFromText(text);
        if (stray.ids.length) {
          flags.push({ tone: 'bad', html: '<strong>Citations in the pasteable text:</strong> remove ' + escapeHtml(stray.ids.join(', ')) + ' before pasting into the form.' });
        }
      }
      var lineBox = {};
      lineBox['line' + key] = lines;
      scanVocabularyInLines(lineBox).slice(0, 4).forEach(function (hit) {
        flags.push({ tone: 'warn', html: '<strong>' + escapeHtml(hit.label) + ':</strong> "' + escapeHtml(hit.matchText) + '". ' + escapeHtml(hit.suggestion) });
      });
    }
    var flagsElement = byId('sred-flags-' + key);
    if (flagsElement) {
      flagsElement.innerHTML = flags.map(function (flag) {
        var toneClass = flag.tone === 'bad' ? 'is-bad' : (flag.tone === 'good' ? 'is-good' : (flag.tone === 'info' ? 'is-info' : ''));
        return '<div class="sred-flag ' + toneClass + '">' + flag.html + '</div>';
      }).join('');
    }
  }

  function updateAiUi() {
    var button = byId('sred-ai-draft');
    var note = byId('sred-ai-note');
    if (!button) return;
    var stats = evidenceSummaryStats();
    var taskCount = getTaskList().length;
    var hasEvidence = stats.sourceCount > 0;
    var unavailable = !aiAvailable() || !taskCount || ui.aiBusy;
    button.setAttribute('data-unavailable', unavailable ? '1' : '0');
    button.disabled = ui.readOnly || unavailable;
    button.textContent = ui.aiBusy ? 'Drafting...' : (hasEvidence ? 'AI draft from tasks + code' : 'AI draft from tasks');
    if (note) {
      if (ui.aiBusy) note.textContent = hasEvidence ? 'Asking the AI to draft from the task records and the code evidence...' : 'Asking the AI to draft lines 242, 244 and 246...';
      else if (!aiAvailable()) note.textContent = 'AI is not enabled for this field (allowAi). Paste the narrative manually.';
      else if (!taskCount) note.textContent = 'Load the task list first: the draft needs task records and task IDs for citations.';
      else if (hasEvidence) note.textContent = 'Uses ' + formatNumber(taskCount) + ' task(s) plus ' + stats.sourceCount + ' evidence source(s) (' + formatNumber(stats.codeFileCount) + ' file(s), ' + formatNumber(stats.commitsInPeriod) + ' commit(s) in the claim year). No reference narrative is needed.';
      else note.textContent = 'Uses the ' + formatNumber(taskCount) + ' task record(s). Add code evidence in step 3 for more technical detail, or draft now.';
    }
  }

  function renderCitationSummary(analysis) {
    var container = byId('sred-citation-summary');
    if (!container) return;
    var info = analysis.citedCitations;
    var boxes = [];
    if (!info.ids.length && !info.paragraphCount) {
      boxes.push('<div class="sred-check-box"><p><strong>No cited narrative yet.</strong> Paste the corrected text with task citations in the Cited master, or use AI draft from tasks.</p></div>');
    } else if (!info.hasTaskExport) {
      boxes.push('<div class="sred-check-box is-warn"><p><strong>Task export not loaded.</strong> Load the task export to verify the ' + info.ids.length + ' cited task ID(s).</p></div>');
    } else if (info.missing.length) {
      boxes.push('<div class="sred-check-box is-bad"><p><strong>' + info.missing.length + ' cited task ID(s) are not in the task export:</strong> ' + escapeHtml(info.missing.join(', ')) + '.</p><p>Replace or remove these citations before filing.</p></div>');
    } else {
      boxes.push('<div class="sred-check-box is-good"><p><strong>All ' + info.ids.length + ' cited task ID(s) exist in the task export</strong> across ' + info.paragraphsWithCitations + ' of ' + info.paragraphCount + ' paragraph(s).</p></div>');
    }
    if (analysis.pasteableCitations.ids.length) {
      boxes.push('<div class="sred-check-box is-bad"><p><strong>Pasteable text still contains task citations:</strong> ' + escapeHtml(analysis.pasteableCitations.ids.join(', ')) + '. Run "Build pasteable from cited" or remove them before pasting into the form.</p></div>');
    }
    var perLine = LINE_KEYS.map(function (key) {
      var citedText = lineTextFor(state.narrative.cited, key);
      var extraction = extractCitationsFromText(citedText);
      return '<li>Line ' + key + ': ' + extraction.ids.length + ' task ID(s) in ' + extraction.groupCount + ' citation group(s)</li>';
    }).join('');
    boxes.push('<ul class="sred-list-plain">' + perLine + '</ul>');
    container.innerHTML = boxes.join('');
  }

  function vocabHitsListHtml(hits, limit) {
    if (!hits.length) return '<p class="sred-empty">No flagged phrasing.</p>';
    var shown = hits.slice(0, limit || 12);
    return '<div class="sred-flags">' + shown.map(function (hit) {
      return '<div class="sred-flag"><strong>' + escapeHtml(hit.label) + ' (line ' + hit.line + '):</strong> "' + escapeHtml(hit.matchText) + '". ' + escapeHtml(hit.suggestion) + '</div>';
    }).join('') + (hits.length > shown.length ? '<p class="sred-empty">+ ' + (hits.length - shown.length) + ' more hit(s).</p>' : '') + '</div>';
  }

  function renderVocabSummary(analysis) {
    var container = byId('sred-vocab-summary');
    if (!container) return;
    var pasteableHits = analysis.vocabulary.pasteable;
    var citedHits = analysis.vocabulary.cited;
    var originalHits = analysis.vocabulary.original;
    var hasReference = analysis.hasReferenceNarrative;
    var baselineHeading = hasReference ? 'Original human version' : 'Draft baseline (cited master)';
    var html = '<h3 class="sred-subhead">' + baselineHeading + '</h3>';
    if (!hasReference) html += '<p class="sred-field-hint">No human-written reference narrative was provided. The cited master is the starting baseline.</p>';
    html += originalHits.length
      ? '<div class="sred-check-box is-warn"><p><strong>' + originalHits.length + ' flagged phrasing hit(s)</strong> in the ' + (hasReference ? 'original' : 'draft baseline') + ' text.</p></div>' + vocabHitsListHtml(originalHits, 12)
      : '<div class="sred-check-box is-good"><p><strong>Clean.</strong> No flagged phrasing was found in the ' + (hasReference ? 'original' : 'draft baseline') + ' text.</p></div>';
    html += '<h3 class="sred-subhead">Pasteable form text</h3>';
    html += pasteableHits.length
      ? '<div class="sred-check-box is-warn"><p><strong>' + pasteableHits.length + ' flagged phrasing hit(s)</strong> in the pasteable text.</p></div>' + vocabHitsListHtml(pasteableHits, 12)
      : '<div class="sred-check-box is-good"><p><strong>Clean.</strong> No trigger vocabulary or generated-sounding phrasing was found in the pasteable text.</p></div>';
    html += '<h3 class="sred-subhead">Cited master</h3>';
    html += citedHits.length
      ? '<div class="sred-check-box is-warn"><p><strong>' + citedHits.length + ' flagged phrasing hit(s)</strong> in the cited master.</p></div>' + vocabHitsListHtml(citedHits, 12)
      : '<div class="sred-check-box is-good"><p><strong>Clean.</strong> No flagged phrasing was found in the cited master.</p></div>';
    container.innerHTML = html;
  }

  function renderNarrativeSummaries(analysis) {
    renderCitationSummary(analysis);
    renderVocabSummary(analysis);
  }

  function renderNarrativeSourceSummary(analysis) {
    var container = byId('sred-narrative-source-summary');
    if (!container) return;
    var stats = evidenceSummaryStats();
    var taskCount = getTaskList().length;
    var hasReference = analysis ? analysis.hasReferenceNarrative : hasReferenceNarrative();
    var chips = [];
    chips.push('<span class="sred-chip' + (taskCount ? ' is-good' : ' is-warn') + '"><strong>Task list:</strong> ' + (taskCount ? formatNumber(taskCount) + ' task' + (taskCount === 1 ? '' : 's') + ' loaded' : 'not loaded yet (step 2)') + '</span>');
    if (stats.sourceCount) {
      chips.push('<span class="sred-chip is-good"><strong>Code evidence:</strong> ' + stats.sourceCount + ' source' + (stats.sourceCount === 1 ? '' : 's') + ', ' + formatNumber(stats.codeFileCount) + ' file(s), ' + formatNumber(stats.commitsInPeriod) + ' commit(s) in claim year</span>');
    } else {
      chips.push('<span class="sred-chip"><strong>Code evidence:</strong> none (optional, step 3)</span>');
    }
    chips.push('<span class="sred-chip' + (hasReference ? ' is-good' : '') + '"><strong>Reference narrative:</strong> ' + (hasReference ? 'provided' : 'not provided - drafting from tasks and code') + '</span>');
    container.innerHTML = chips.join('');
  }

  function syncNarrativeLineTabs() {
    if (LINE_KEYS.indexOf(ui.narrativeLine) === -1) ui.narrativeLine = '242';
    LINE_KEYS.forEach(function (key) {
      var tab = byId('sred-line-tab-' + key);
      var panel = byId('sred-line-card-' + key);
      var active = key === ui.narrativeLine;
      if (tab) {
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      if (panel) panel.hidden = !active;
    });
  }

  function syncReferenceLineTabs() {
    if (LINE_KEYS.indexOf(ui.referenceLine) === -1) ui.referenceLine = '242';
    LINE_KEYS.forEach(function (key) {
      var tab = byId('sred-original-tab-' + key);
      var panel = byId('sred-original-panel-' + key);
      var active = key === ui.referenceLine;
      if (tab) {
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      if (panel) panel.hidden = !active;
    });
  }

  function autoSizeNarrativeTextarea(textarea) {
    if (!textarea || !textarea.style || typeof textarea.scrollHeight !== 'number') return;
    if (textarea.offsetParent === null) return;
    textarea.style.height = 'auto';
    var contentHeight = textarea.scrollHeight;
    if (contentHeight > 0) textarea.style.height = (contentHeight + 2) + 'px';
  }

  function renderNarrativeTab() {
    var analysis = getAnalysis();
    syncNarrativeModeButtons();
    syncNarrativeLineTabs();
    syncReferenceLineTabs();
    LINE_KEYS.forEach(function (key) {
      var textarea = byId('sred-line-' + key);
      var lines = state.narrative[ui.narrativeMode]['line' + key] || [];
      if (textarea) {
        setValueIfNotFocused(textarea, paragraphsToText(lines));
        autoSizeNarrativeTextarea(textarea);
      }
      autoSizeNarrativeTextarea(byId('sred-original-' + key));
      updateNarrativeFeedbackForLine(key, analysis);
    });
    renderNarrativeSummaries(analysis);
    renderNarrativeSourceSummary(analysis);
    updateAiUi();
  }

  /* ── Scoring tab rendering ───────────────────────── */

  function scoreCellHtml(scope, id, row, max, label) {
    return '<td><input type="number" class="sred-input sred-score-input" data-score-scope="' + scope + '" data-score-id="' + id + '" min="0" max="' + max + '" step="1" value="' + row.effective + '" aria-label="' + escapeHtml(label) + '">' +
      '<span class="sred-auto-note">auto ' + row.auto + (row.hasOverride ? ' - manual' : '') + '</span></td>';
  }

  function renderScoreCards(analysis) {
    var container = byId('sred-score-cards');
    if (container) {
      container.innerHTML =
        '<div class="sred-score-card is-overall"><p class="sred-score-num">' + analysis.overallRelatedness + '<span class="sred-score-den">/100</span></p><p class="sred-score-label">Overall relatedness</p></div>' +
        '<div class="sred-score-card"><p class="sred-score-num">' + analysis.themeEvidencePercent + '<span class="sred-score-den">/100</span></p><p class="sred-score-label">Theme evidence</p></div>' +
        '<div class="sred-score-card"><p class="sred-score-num">' + analysis.investigationQuality.effective + '<span class="sred-score-den">/100</span></p><p class="sred-score-label">Investigation quality</p></div>';
    }
    var formula = byId('sred-score-formula');
    if (formula) {
      formula.innerHTML = 'Overall = 70 percent x theme evidence (' + analysis.themeEvidencePercent + ') + 30 percent x investigation quality (' + analysis.investigationQuality.effective + ') = ' + analysis.overallRelatedness +
        ' &nbsp; <span class="sred-verdict ' + analysis.verdict.tone + '">' + escapeHtml(analysis.verdict.label) + '</span>';
    }
  }

  function themeDraftFromStored(theme) {
    return {
      name: theme.name || '',
      weight: Number(theme.weight) || 0,
      keywords: (theme.keywords || []).slice(),
      score: theme.score === undefined ? null : theme.score
    };
  }

  function focusThemeEditorField(fieldId) {
    var field = byId('sred-theme-name-' + fieldId);
    if (field && typeof field.focus === 'function') {
      try { field.focus(); } catch (error) { /* ignore */ }
    }
    var editor = byId('sred-theme-editor');
    if (editor && typeof editor.scrollIntoView === 'function') {
      try { editor.scrollIntoView({ block: 'nearest' }); } catch (error) { /* ignore */ }
    }
  }

  function openThemeEditor(mode, themeIndex) {
    if (mode === 'edit') {
      if (isNaN(themeIndex) || themeIndex < 0 || !state.themes[themeIndex]) return;
      ui.themeEditor = { mode: 'edit', index: themeIndex, draft: themeDraftFromStored(state.themes[themeIndex]) };
    } else {
      ui.themeEditor = { mode: 'add', index: null, draft: { name: 'New theme', weight: 0, keywords: [], score: null } };
    }
    renderScoringTab();
    applyReadOnly(ui.readOnly);
    focusThemeEditorField(mode === 'add' ? 'new' : String(themeIndex));
  }

  function applyThemeEditorDraft() {
    var editor = ui.themeEditor;
    if (!editor || !editor.draft) return false;
    var draft = editor.draft;
    var themeName = String(draft.name == null ? '' : draft.name).trim() || 'New theme';
    var themeKeywords = (draft.keywords || []).slice();
    var themeScore = draft.score === '' || draft.score === undefined || draft.score === null ? null : draft.score;
    if (editor.mode === 'add') {
      state.themes.push({
        id: 'theme-' + Date.now(),
        name: themeName,
        weight: Math.max(0, Math.min(100, Number(draft.weight) || 0)),
        keywords: themeKeywords,
        score: themeScore
      });
      return true;
    }
    if (!state.themes[editor.index]) return false;
    state.themes[editor.index].name = themeName;
    state.themes[editor.index].weight = Math.max(0, Math.min(100, Number(draft.weight) || 0));
    state.themes[editor.index].keywords = themeKeywords;
    state.themes[editor.index].score = themeScore;
    return true;
  }

  function renderThemeEditorHtml(editor, analysis) {
    var fieldId = editor.mode === 'add' ? 'new' : String(editor.index);
    var analyzedTheme = editor.mode === 'edit' ? (analysis.themes || [])[editor.index] : null;
    var suggestion = analyzedTheme ? analyzedTheme.suggestion : 0;
    var scoreValue = editor.draft.score === null || editor.draft.score === undefined || editor.draft.score === '' ? '' : String(editor.draft.score);
    var title = editor.mode === 'add' ? 'Add theme' : 'Edit theme ' + (editor.index + 1);
    return '<section class="sred-theme-editor" id="sred-theme-editor" data-theme-editor="' + escapeHtml(editor.mode) + '">' +
      '<div class="sred-theme-editor-head">' +
        '<h3 class="sred-subhead">' + escapeHtml(title) + '</h3>' +
        '<span class="sred-inline-note">This form is only shown while adding or editing.</span>' +
      '</div>' +
      '<label class="sred-field">' +
        '<span class="sred-field-label">Theme name</span>' +
        '<textarea class="sred-textarea sred-theme-name" id="sred-theme-name-' + fieldId + '" data-theme-field="name" rows="2">' + escapeHtml(editor.draft.name) + '</textarea>' +
      '</label>' +
      '<div class="sred-theme-metrics">' +
        '<label class="sred-field">' +
          '<span class="sred-field-label">Weight %</span>' +
          '<input type="number" class="sred-input" id="sred-theme-weight-' + fieldId + '" data-theme-field="weight" min="0" max="100" step="1" value="' + editor.draft.weight + '">' +
        '</label>' +
        '<label class="sred-field">' +
          '<span class="sred-field-label">Evidence score / 10</span>' +
          '<input type="number" class="sred-input" id="sred-theme-score-' + fieldId + '" data-theme-field="score" min="0" max="10" step="0.5" value="' + escapeHtml(scoreValue) + '" placeholder="' + suggestion + '">' +
          '<span class="sred-field-hint">Suggested ' + suggestion + ' / 10. Clear the box to use the suggested score.</span>' +
        '</label>' +
      '</div>' +
      '<label class="sred-field">' +
        '<span class="sred-field-label">Keywords (comma separated)</span>' +
        '<textarea class="sred-textarea sred-theme-keywords" id="sred-theme-keywords-' + fieldId + '" data-theme-field="keywords" rows="3">' + escapeHtml(themeKeywordsText(editor.draft.keywords)) + '</textarea>' +
      '</label>' +
      '<div class="sred-action-row">' +
        '<button type="button" class="sred-btn sred-btn-primary" id="sred-theme-save" data-action="save-theme" data-edit>Save theme</button>' +
        '<button type="button" class="sred-btn" id="sred-theme-cancel" data-action="cancel-theme" data-edit>Cancel</button>' +
      '</div>' +
    '</section>';
  }

  function renderThemeList(analysis) {
    var container = byId('sred-theme-list');
    if (!container) return;
    var themes = analysis.themes || [];
    var editor = ui.themeEditor;
    if (editor && editor.mode === 'edit' && (isNaN(Number(editor.index)) || !state.themes[editor.index])) {
      ui.themeEditor = null;
      editor = null;
    }
    var html = '';
    if (editor && editor.draft) html += renderThemeEditorHtml(editor, analysis);
    if (!themes.length) {
      html += '<p class="sred-empty">No themes yet. Load the task list to seed the default themes, or use Add theme.</p>';
    } else {
      var rows = themes.map(function (theme, index) {
        var idsText = theme.matchedIds.length
          ? theme.matchedIds.slice(0, 14).join(', ') + (theme.matchedIds.length > 14 ? ', ...' : '')
          : 'none';
        var scoreNote = theme.hasOverride ? 'manual (suggested ' + theme.suggestion + ')' : 'suggested';
        var isEditingTheme = editor && editor.mode === 'edit' && editor.index === index;
        return '<tr data-theme-row="' + index + '"' + (isEditingTheme ? ' class="is-editing"' : '') + '>' +
          '<td class="sred-theme-readonly-name">' + escapeHtml(theme.name) + '</td>' +
          '<td class="sred-cell-num">' + theme.weight + '</td>' +
          '<td class="sred-theme-readonly-keywords">' + (theme.keywords.length ? escapeHtml(themeKeywordsText(theme.keywords)) : '<span class="sred-inline-note">No keywords</span>') + '</td>' +
          '<td class="sred-theme-readonly-matches"><strong>' + theme.matchedCount + '</strong> matching task(s)' + (theme.trackedMinutes > 0 ? '<br>' + escapeHtml(formatDurationMinutes(theme.trackedMinutes)) + ' tracked' : '') + '<br>IDs: ' + escapeHtml(idsText) + '</td>' +
          '<td class="sred-theme-readonly-score"><strong>' + theme.effectiveScore + ' / 10</strong><span class="sred-auto-note">' + escapeHtml(scoreNote) + '</span></td>' +
          '<td class="sred-theme-readonly-actions">' +
            '<button type="button" class="sred-btn sred-btn-small" data-action="edit-theme" data-theme-index="' + index + '" data-edit aria-label="Edit theme ' + (index + 1) + '">Edit</button>' +
            '<button type="button" class="sred-btn sred-btn-small sred-btn-danger" data-action="remove-theme" data-theme-index="' + index + '" data-edit aria-label="Remove theme ' + (index + 1) + '">Remove</button>' +
          '</td>' +
        '</tr>';
      }).join('');
      html += '<div class="sred-table-wrap"><table class="sred-table sred-theme-table"><thead><tr><th>Theme</th><th>Weight %</th><th>Keywords</th><th>Task matches</th><th>Score / 10</th><th>Actions</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    }
    container.innerHTML = html;
    var weightElement = byId('sred-weight-total');
    if (weightElement) {
      var total = analysis.weightTotal;
      weightElement.innerHTML = 'Total weight: ' + total + '% ' + (total === 100
        ? '<span class="sred-badge sred-badge-good">OK</span>'
        : '<span class="sred-badge sred-badge-warn">should be 100</span>');
    }
  }
  function updateWeightTotalLabel() {
    var element = byId('sred-weight-total');
    if (!element) return;
    var total = (state.themes || []).reduce(function (sum, theme) { return sum + (Number(theme.weight) || 0); }, 0);
    element.innerHTML = 'Total weight: ' + total + '% ' + (total === 100
      ? '<span class="sred-badge sred-badge-good">OK</span>'
      : '<span class="sred-badge sred-badge-warn">should be 100</span>');
  }

  function renderInvestigationSection(analysis) {
    var quality = analysis.investigationQuality;
    var input = byId('sred-iq-input');
    if (input) setValueIfNotFocused(input, String(quality.effective));
    var autoNote = byId('sred-iq-auto');
    if (autoNote) {
      autoNote.textContent = 'Auto estimate: ' + quality.auto + ' / 100' + (quality.hasOverride ? ' (manual value in use)' : '') + '. ' + quality.note;
    }
    var container = byId('sred-iq-breakdown');
    if (!container) return;
    if (!quality.breakdown || !quality.breakdown.length) {
      container.innerHTML = '';
      return;
    }
    var rows = quality.breakdown.map(function (item) {
      var share = item.max ? Math.round((item.points / item.max) * 100) : 0;
      return '<tr><td>' + escapeHtml(item.label) + '<span class="sred-auto-note">' + escapeHtml(item.note) + '</span></td><td class="sred-cell-num">' + item.points + ' / ' + item.max + '</td><td class="sred-cell-num">' + (typeof item.ratio === 'number' ? item.ratio + '%' : share + '%') + '</td></tr>';
    }).join('');
    container.innerHTML = '<div class="sred-table-wrap"><table class="sred-table"><thead><tr><th>Indicator</th><th>Points</th><th>Recorded</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function renderReadinessTable(analysis) {
    var container = byId('sred-readiness-table');
    if (!container) return;
    var baselineLabel = analysis.hasReferenceNarrative ? 'Original version' : 'Draft baseline';
    var baselineWord = analysis.hasReferenceNarrative ? 'original' : 'baseline';
    var rows = READINESS_CRITERIA.map(function (definition) {
      var originalRow = findCriterion(analysis.readinessOriginal.criteria, definition.id);
      var pasteableRow = findCriterion(analysis.readinessPasteable.criteria, definition.id);
      return '<tr><td><strong>' + escapeHtml(definition.label) + '</strong><span class="sred-auto-note">' + escapeHtml(originalRow.note) + '</span></td>' +
        scoreCellHtml('readinessOriginal', definition.id, originalRow, definition.max, definition.label + ' ' + baselineWord + ' score') +
        scoreCellHtml('readinessPasteable', definition.id, pasteableRow, definition.max, definition.label + ' pasteable score') +
        '</tr>';
    }).join('');
    container.innerHTML = '<table class="sred-table"><thead><tr><th>Criterion</th><th>' + baselineLabel + '</th><th>Pasteable version</th></tr></thead><tbody>' + rows +
      '<tr><td><strong>Total</strong></td><td><strong>' + analysis.readinessOriginal.total + ' / 100</strong></td><td><strong>' + analysis.readinessPasteable.total + ' / 100</strong></td></tr></tbody></table>';
  }

  function renderRelatednessTable(analysis) {
    var container = byId('sred-relatedness-table');
    if (!container) return;
    var baselineLabel = analysis.hasReferenceNarrative ? 'Original version' : 'Draft baseline';
    var baselineWord = analysis.hasReferenceNarrative ? 'original' : 'baseline';
    var rows = RELATEDNESS_COMPONENTS.map(function (component) {
      var originalRow = findCriterion(analysis.relatednessOriginal.components, component.id);
      var pasteableRow = findCriterion(analysis.relatednessPasteable.components, component.id);
      return '<tr><td><strong>' + escapeHtml(component.label) + '</strong><span class="sred-auto-note">Weight ' + Math.round(component.weight * 100) + '%</span></td>' +
        scoreCellHtml('relatednessOriginal', component.id, originalRow, 100, component.label + ' ' + baselineWord) +
        scoreCellHtml('relatednessPasteable', component.id, pasteableRow, 100, component.label + ' pasteable') +
        '</tr>';
    }).join('');
    container.innerHTML = '<table class="sred-table"><thead><tr><th>Component</th><th>' + baselineLabel + '</th><th>Pasteable version</th></tr></thead><tbody>' + rows +
      '<tr><td><strong>Total</strong></td><td><strong>' + analysis.relatednessOriginal.total + ' / 100</strong></td><td><strong>' + analysis.relatednessPasteable.total + ' / 100</strong></td></tr></tbody></table>';
  }

  function renderReportNotes(analysis) {
    var auto = analysis.autoReport;
    var fields = [
      { id: 'sred-report-unsupported', key: 'unsupported' },
      { id: 'sred-report-unclaimed', key: 'unclaimed' },
      { id: 'sred-report-risks', key: 'risks' },
      { id: 'sred-report-recommendations', key: 'recommendations' }
    ];
    fields.forEach(function (field) {
      var element = byId(field.id);
      if (!element) return;
      setValueIfNotFocused(element, state.report[field.key] || '');
      element.placeholder = (auto[field.key] || []).join('\n');
    });
  }

  function statusBadgeHtml(status) {
    var lower = String(status || '').toLowerCase();
    var tone = '';
    if (lower.indexOf('verified') === 0 || lower.indexOf('fixed') === 0) tone = ' sred-badge-good';
    else if (lower.indexOf('needs fix') === 0) tone = ' sred-badge-bad';
    else if (lower.indexOf('to') === 0 || lower.indexOf('optional') === 0) tone = ' sred-badge-warn';
    return '<span class="sred-badge' + tone + '">' + escapeHtml(status || '-') + '</span>';
  }

  function renderContradictions(analysis) {
    var autoContainer = byId('sred-contradiction-auto');
    if (autoContainer) {
      var autoRows = analysis.contradictionsAuto || [];
      if (!autoRows.length) {
        autoContainer.innerHTML = '<p class="sred-empty">No automatic contradiction checks to report.</p>';
      } else {
        var autoHtml = autoRows.map(function (row, index) {
          return '<tr><td>' + (index + 1) + '</td><td>' + escapeHtml(row.location) + '</td><td>' + escapeHtml(row.says) + '</td><td>' + escapeHtml(row.checked) + '</td><td>' + escapeHtml(row.sourceShows) + '</td><td>' + statusBadgeHtml(row.status) + '</td></tr>';
        }).join('');
        autoContainer.innerHTML = '<table class="sred-table"><thead><tr><th>No.</th><th>Location</th><th>Draft says</th><th>Checked against</th><th>Sources show</th><th>Status</th></tr></thead><tbody>' + autoHtml + '</tbody></table>';
      }
    }
    var manualContainer = byId('sred-contradiction-manual');
    if (manualContainer) {
      var rows = state.report.contradictions || [];
      if (!rows.length) {
        manualContainer.innerHTML = '<p class="sred-empty">No manual rows yet.</p>';
      } else {
        var manualHtml = rows.map(function (row, index) {
          return '<tr><td>' + (index + 1) + '</td><td>' + escapeHtml(row.location) + '</td><td>' + escapeHtml(row.says) + '</td><td>' + escapeHtml(row.checked) + '</td><td>' + escapeHtml(row.sourceShows) + '</td><td>' + escapeHtml(row.status) + '</td><td><button type="button" class="sred-btn sred-btn-small sred-btn-danger" data-action="remove-contradiction" data-index="' + index + '" data-edit>Remove</button></td></tr>';
        }).join('');
        manualContainer.innerHTML = '<table class="sred-table"><thead><tr><th>No.</th><th>Location</th><th>Draft says</th><th>Checked against</th><th>Sources show</th><th>Status</th><th></th></tr></thead><tbody>' + manualHtml + '</tbody></table>';
      }
    }
  }

  function renderScoringTab() {
    var analysis = getAnalysis();
    renderScoreCards(analysis);
    renderThemeList(analysis);
    renderInvestigationSection(analysis);
    renderReadinessTable(analysis);
    renderRelatednessTable(analysis);
    renderReportNotes(analysis);
    renderContradictions(analysis);
  }

  /* ── Documents tab rendering ─────────────────────── */

  function renderDocumentCards() {
    var container = byId('sred-doc-list');
    if (!container) return;
    var pdfAllowed = pdfExportAllowed();
    var docs = documentList();
    container.innerHTML = docs.map(function (doc) {
      return '<div class="sred-doc-card" data-doc-card="' + doc.key + '">' +
        '<div class="sred-doc-info">' +
          '<h3 class="sred-doc-title">' + escapeHtml(doc.title) + '</h3>' +
          '<p class="sred-doc-file">' + escapeHtml(doc.fileName) + '</p>' +
          '<p class="sred-doc-desc">' + escapeHtml(doc.description) + '</p>' +
        '</div>' +
        '<div class="sred-doc-actions">' +
          '<button type="button" class="sred-btn sred-btn-small" data-action="preview-doc" data-doc-key="' + doc.key + '">Preview</button>' +
          '<button type="button" class="sred-btn sred-btn-small" data-action="download-doc" data-doc-key="' + doc.key + '">Download</button>' +
          '<button type="button" class="sred-btn sred-btn-small" data-action="copy-doc" data-doc-key="' + doc.key + '">Copy</button>' +
          (doc.kind === 'html' && pdfAllowed ? '<button type="button" class="sred-btn sred-btn-small" data-action="pdf-doc" data-doc-key="' + doc.key + '">Print / PDF</button>' : '') +
        '</div>' +
      '</div>';
    }).join('');
  }

  function auditChecklistRows(analysis) {
    var profile = analysis.profile;
    var period = claimPeriodInfo();
    var rows = [];
    var hasReferenceNarrativeNow = hasReferenceNarrative();
    rows.push({ label: 'Narrative source', status: hasReferenceNarrativeNow ? 'Reference narrative' : (LINE_KEYS.some(function (key) { return (state.narrative.cited['line' + key] || []).length > 0; }) ? 'Drafted from tasks and code' : 'Not started'), tone: hasReferenceNarrativeNow || LINE_KEYS.some(function (key) { return (state.narrative.cited['line' + key] || []).length > 0; }) ? 'good' : 'warn', note: hasReferenceNarrativeNow ? 'A human-written reference narrative is loaded and preserved.' : 'No human-written reference narrative. The cited master is the drafted baseline built from the task list' + (evidenceSummaryStats().sourceCount ? ' and code evidence.' : '; add code evidence in step 3 for more technical detail.') });
    rows.push({ label: 'Time sheets (line 271)', status: profile.tasksWithTime ? 'Held' : 'Missing', tone: profile.tasksWithTime ? 'good' : 'bad', note: profile.tasksWithTime ? formatDurationMinutes(profile.totalTrackedMinutes) + ' tracked across ' + profile.tasksWithTime + ' task(s).' : 'No tracked time in the task export.' });
    rows.push({ label: 'Design of experiments (line 272)', status: 'Usually the biggest gap', tone: 'warn', note: 'Create a hypothesis-and-result log from the task records before filing.' });
    rows.push({ label: 'Project records (line 273)', status: profile.taskCount ? 'Held' : 'Missing', tone: profile.taskCount ? 'good' : 'bad', note: profile.taskCount ? profile.taskCount + ' tasks in the export; Annex A and the companion task file are generated.' : 'Load the task export.' });
    var evidenceStats = evidenceSummaryStats();
    if (evidenceStats.sourceCount) {
      rows.push({ label: 'Source code (line 274)', status: 'Held', tone: 'good', note: describeEvidenceStats(evidenceStats) + '.' });
    } else {
      rows.push({ label: 'Source code (line 274)', status: 'To attach', tone: 'warn', note: 'Repository access; add a code zip or connect a GitHub/GitLab repository in step 3.' });
    }
    rows.push({ label: 'Progress reports and minutes (line 276)', status: profile.tasksWithDescription ? 'Held' : 'Thin', tone: profile.tasksWithDescription ? 'good' : 'warn', note: profile.tasksWithDescription ? profile.tasksWithDescription + ' task(s) carry descriptions and comments.' : 'The task records have no descriptions yet.' });
    rows.push({ label: 'Test protocols and test data (line 277)', status: 'To review', tone: 'warn', note: 'Task log with dated results; attachments on calculation and billing tasks.' });
    var missingCitations = analysis.citedCitations.missing.length;
    rows.push({
      label: 'Citation verification',
      status: missingCitations ? 'Needs fix' : (analysis.citedCitations.ids.length ? 'Verified' : 'No citations yet'),
      tone: missingCitations ? 'bad' : (analysis.citedCitations.ids.length ? 'good' : 'warn'),
      note: missingCitations ? missingCitations + ' cited task ID(s) are not in the export.' : (analysis.citedCitations.ids.length ? analysis.citedCitations.ids.length + ' cited task ID(s) verified.' : 'Build the cited master and verify the task IDs.')
    });
    var overLimits = LINE_KEYS.filter(function (key) { return wordCountOf(lineTextFor(analysis.pasteableLines, key)) > LINE_LIMITS[key]; });
    rows.push({ label: 'Word limits', status: overLimits.length ? 'Over limit' : 'Within limits', tone: overLimits.length ? 'bad' : 'good', note: LINE_KEYS.map(function (key) { return key + ': ' + wordCountOf(lineTextFor(analysis.pasteableLines, key)) + '/' + LINE_LIMITS[key]; }).join(', ') });
    rows.push({
      label: 'Claim year check',
      status: !period.configured ? 'Not set' : (profile.outOfYear.length ? 'Outside tasks' : (profile.reviewTasks.length ? 'Needs review' : 'All in year')),
      tone: !period.configured ? 'warn' : (profile.outOfYear.length ? 'bad' : (profile.reviewTasks.length ? 'warn' : 'good')),
      note: !period.configured ? 'Set the claim year start and end.' : (profile.outOfYear.length ? profile.outOfYear.length + ' task(s) fall outside the claim year.' : (profile.reviewTasks.length ? profile.inYearCount + ' of ' + profile.taskCount + ' tasks dated inside; ' + profile.reviewTasks.length + ' need review.' : 'All ' + profile.taskCount + ' task(s) inside ' + claimYearLabel() + '.'))
    });
    return rows;
  }

  function renderAuditChecklist(analysis) {
    var container = byId('sred-audit-checklist');
    if (!container) return;
    var rows = auditChecklistRows(analysis).map(function (row) {
      var badgeTone = row.tone === 'good' ? ' sred-badge-good' : (row.tone === 'bad' ? ' sred-badge-bad' : ' sred-badge-warn');
      return '<tr><td><strong>' + escapeHtml(row.label) + '</strong><span class="sred-auto-note">' + escapeHtml(row.note) + '</span></td><td><span class="sred-badge' + badgeTone + '">' + escapeHtml(row.status) + '</span></td></tr>';
    }).join('');
    container.innerHTML = '<div class="sred-table-wrap"><table class="sred-table"><thead><tr><th>Item</th><th>Status</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }

  function renderEvidenceEditor(analysis) {
    var container = byId('sred-evidence-editor');
    if (!container) return;
    var html = EVIDENCE_LINES.map(function (line) {
      var inputId = 'sred-evidence-' + line;
      return '<div class="sred-evidence-row">' +
        '<label class="sred-evidence-label" for="' + inputId + '">' + line + ' - ' + escapeHtml(EVIDENCE_LABELS[line]) + '</label>' +
        '<input type="text" class="sred-input" id="' + inputId + '" data-evidence-line="' + line + '" value="' + escapeHtml(state.evidence[line] || '') + '" placeholder="' + escapeHtml(effectiveEvidenceText(line, analysis)) + '">' +
        '</div>';
    }).join('');
    container.innerHTML = html;
  }

  function renderDocumentsTab() {
    var analysis = getAnalysis();
    renderDocumentCards();
    renderAuditChecklist(analysis);
    renderEvidenceEditor(analysis);
    if (ui.previewDocKey) openPreview(ui.previewDocKey);
  }

  function openPreview(key) {
    var docs = documentList();
    var doc = null;
    docs.forEach(function (item) { if (item.key === key) doc = item; });
    if (!doc) return;
    var frame = byId('sred-preview-frame');
    if (!frame) return;
    var content = buildDocumentContent(key);
    ui.previewDocKey = key;
    var title = byId('sred-preview-title');
    if (title) title.textContent = doc.title + ' - ' + doc.fileName;
    if (doc.kind === 'js') {
      frame.srcdoc = '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>body{margin:0;padding:18px;font-family:Consolas,"Courier New",monospace;font-size:13px;background:#fff;color:#1a2433;white-space:pre-wrap;line-height:1.5;}.meta{font-family:"Segoe UI",Arial,sans-serif;font-size:13px;color:#5a6675;margin-bottom:12px;}</style></head><body><div class="meta">' + escapeHtml(doc.fileName) + ' - JavaScript data file</div>' + escapeHtml(content) + '</body></html>';
    } else {
      frame.srcdoc = content;
    }
    frame.hidden = false;
    var empty = byId('sred-preview-empty');
    if (empty) empty.hidden = true;
    var card = byId('sred-preview-card');
    if (card && typeof card.scrollIntoView === 'function') {
      try { card.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (error) { /* older engines */ }
    }
  }

  function closePreview() {
    ui.previewDocKey = '';
    var frame = byId('sred-preview-frame');
    if (frame) {
      frame.hidden = true;
      frame.srcdoc = '';
    }
    var empty = byId('sred-preview-empty');
    if (empty) empty.hidden = false;
    var title = byId('sred-preview-title');
    if (title) title.textContent = 'Document preview';
  }

  function triggerDownload(fileName, content, mimeType) {
    try {
      var blob = new Blob([content], { type: mimeType || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
      ui.lastDownloaded = fileName;
      notify('Downloaded ' + fileName, 'success');
    } catch (error) {
      notify('Download failed: ' + (error && error.message ? error.message : 'unknown error'), 'error');
    }
  }

  function fallbackCopyText(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', 'readonly');
    area.style.position = 'fixed';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    try { document.execCommand('copy'); } catch (error) { /* ignore */ }
    document.body.removeChild(area);
  }

  function copyTextWithMessage(text, message) {
    var value = String(text == null ? '' : text);
    function done() { notify(message, 'success'); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).then(done, function () { fallbackCopyText(value); done(); });
    } else {
      fallbackCopyText(value);
      done();
    }
  }

  /* ── Tab switching ───────────────────────────────── */

  var TAB_NAMES = ['project', 'tasks', 'evidence', 'narrative', 'scoring', 'documents'];

  function switchTab(tab) {
    if (TAB_NAMES.indexOf(tab) === -1) tab = 'project';
    closeTaskDetailDrawer();
    ui.activeTab = tab;
    TAB_NAMES.forEach(function (name) {
      var button = byId('sred-tab-' + name);
      var view = byId('sred-view-' + name);
      var active = name === tab;
      if (button) {
        button.classList.toggle('is-active', active);
        button.setAttribute('aria-selected', active ? 'true' : 'false');
      }
      if (view) view.hidden = !active;
    });
    renderActiveTab();
    if (typeof tool.resize === 'function') {
      try { tool.resize(); } catch (error) { /* ignore */ }
    }
  }

  function renderActiveTab() {
    if (ui.activeTab === 'project') {
      syncProjectFields();
    } else if (ui.activeTab === 'tasks') {
      renderTasksTab();
    } else if (ui.activeTab === 'evidence') {
      renderEvidenceTab();
    } else if (ui.activeTab === 'narrative') {
      renderNarrativeTab();
    } else if (ui.activeTab === 'scoring') {
      renderScoringTab();
    } else if (ui.activeTab === 'documents') {
      renderDocumentsTab();
    }
    applyReadOnly(ui.readOnly);
    renderStepUi();
  }

  /* ── Task load / narrative load actions ──────────── */

  function applyLoadedTaskCollection(parsed, sourceName, statusText, notifyText) {
    parsed.sourceName = sourceName || parsed.sourceName || 'imported tasks';
    if (ui.clearTasksTimer) {
      clearTimeout(ui.clearTasksTimer);
      ui.clearTasksTimer = null;
    }
    ui.clearTasksArmed = false;
    closeTaskDetailDrawer();
    state.tasks = parsed;
    if (!state.themes.length) {
      state.themes = defaultThemesForNewProject();
      state.themesSeeded = true;
    }
    invalidateAnalysis();
    markDirty();
    setTasksStatus(statusText || ('Loaded ' + formatNumber(parsed.tasks.length) + ' tasks from ' + parsed.sourceName + '.'));
    renderHeader();
    syncProjectFields();
    if (ui.activeTab === 'tasks') renderTasksTab();
    updateClearTasksButton();
    applyReadOnly(ui.readOnly);
    renderStepUi();
    notify(notifyText || statusText || ('Loaded ' + formatNumber(parsed.tasks.length) + ' tasks from ' + parsed.sourceName + '.'), 'success');
  }

  function loadTaskExportText(text, sourceName) {
    var parsed = parseTaskExport(text);
    parsed.sourceName = sourceName || 'pasted JSON';
    applyLoadedTaskCollection(parsed, parsed.sourceName, 'Loaded ' + formatNumber(parsed.tasks.length) + ' tasks from ' + parsed.sourceName + '.');
  }

  function finishTaskUpload(errorMessage, parsed, info) {
    ui.uploadBusy = false;
    if (errorMessage || !parsed) {
      setTasksStatus('');
      notify('Task list not loaded: ' + (errorMessage || 'unreadable content'), 'error');
      return;
    }
    var summary = taskImportSummary(parsed, info);
    var sourceName = (info && info.sourceName) || parsed.sourceName || 'imported tasks';
    var notifyText = info && info.method === 'ai'
      ? 'AI extracted ' + formatNumber(parsed.tasks.length) + ' task(s) from ' + sourceName + '. Review the list before citing.'
      : (info && info.method === 'ai-columns'
        ? 'AI matched the spreadsheet columns and loaded ' + formatNumber(parsed.tasks.length) + ' task(s) from ' + sourceName + '. Review the list before citing.'
        : summary);
    applyLoadedTaskCollection(parsed, sourceName, summary, notifyText);
  }

  function continueTaskUploadWithText(text, fileName, formatLabel, extension) {
    extractTasksFromInputText(text, { sourceName: fileName, formatLabel: formatLabel }, function (errorMessage, parsed, info) {
      if (errorMessage || !parsed) {
        var extra = extension === '.xls' ? ' If this is a legacy .xls file, save it as .xlsx or .csv and upload again.' : '';
        finishTaskUpload((errorMessage || 'No tasks were recognised.') + extra);
        return;
      }
      finishTaskUpload(null, parsed, info);
    });
  }

  function runTaskUpload() {
    if (ui.readOnly || ui.uploadBusy) return;
    if (typeof tool.requestUpload !== 'function') {
      notify('File upload is not enabled on this field (allowUpload). Paste the task content instead.', 'warning');
      return;
    }
    ui.uploadBusy = true;
    setTasksStatus('Opening the file picker...');
    tool.requestUpload('.json,.xlsx,.xls,.csv,.tsv,.txt', function (error, file) {
      if (error || !file) {
        ui.uploadBusy = false;
        setTasksStatus('');
        notify('Upload failed: ' + (error || 'no file selected'), 'error');
        return;
      }
      var fileName = file.name || 'task file';
      var extension = pathExtension(fileName);
      var formatLabel = extension === '.xlsx' || extension === '.xls' ? 'Excel file' : (extension === '.csv' || extension === '.tsv' ? 'CSV/TSV sheet' : (extension === '.json' ? 'JSON file' : 'text file'));
      setTasksStatus('Reading ' + fileName + '...');
      if (extension === '.xlsx') {
        function readFromExtractedSheetText(binaryFailureMessage) {
          if (typeof tool.requestFileContent !== 'function') {
            finishTaskUpload(binaryFailureMessage || 'File content extraction is not enabled on this field (allowFileContent).');
            return;
          }
          setTasksStatus('Reading the extracted sheet content from ' + fileName + '...');
          tool.requestFileContent(file.url, function (contentError, content) {
            var cleanedContent = !contentError && typeof content === 'string' ? content.replace(/\u0000/g, '') : '';
            if (!cleanedContent.trim()) {
              var contentFailure = contentError ? ('Could not read the Excel file: ' + contentError) : 'The Excel content was empty.';
              finishTaskUpload(binaryFailureMessage ? (binaryFailureMessage + ' ' + contentFailure) : contentFailure);
              return;
            }
            setTasksStatus('Reading the sheet content from ' + fileName + '...');
            extractTasksFromInputText(cleanedContent, { sourceName: fileName, formatLabel: formatLabel }, function (textError, parsed, info) {
              if (!textError && parsed) { finishTaskUpload(null, parsed, info); return; }
              var textFailure = textError || 'No tasks were recognised.';
              finishTaskUpload(binaryFailureMessage ? (binaryFailureMessage + ' ' + textFailure) : textFailure);
            });
          });
        }
        function readFromWorkbookBinary() {
          if (typeof tool.requestFileBinary !== 'function') {
            readFromExtractedSheetText('Reading an Excel workbook in the browser needs the CMS large-file download channel (allowFileFetch).');
            return;
          }
          readXlsxWorkbookBinary(file, function (binaryError, sheets) {
            if (binaryError || !sheets) {
              readFromExtractedSheetText(binaryError || 'The Excel workbook could not be read.');
              return;
            }
            setTasksStatus('Reading the workbook sheets from ' + fileName + '...');
            processWorkbookTaskImport(sheets, fileName, formatLabel, finishTaskUpload);
          });
        }
        readFromWorkbookBinary();
        return;
      }
      readTextTaskUpload(file, extension, function (readError, text) {
        if (readError || !text) { finishTaskUpload(readError || 'The file content is empty.'); return; }
        continueTaskUploadWithText(text, fileName, formatLabel, extension);
      });
    });
  }

  function parsePastedTasks() {
    if (ui.readOnly || ui.uploadBusy) return;
    var textarea = byId('sred-tasks-paste');
    var text = textarea ? String(textarea.value || '').trim() : '';
    if (!text) {
      notify('Paste the task JSON or sheet rows into the box first.', 'warning');
      return;
    }
    ui.uploadBusy = true;
    setTasksStatus('Reading the pasted content...');
    var looksJson = text.charAt(0) === '{' || text.charAt(0) === '[';
    var sourceName = looksJson ? 'pasted JSON' : 'pasted table';
    extractTasksFromInputText(text, { sourceName: sourceName, formatLabel: looksJson ? 'pasted JSON' : 'pasted rows' }, function (errorMessage, parsed, info) {
      ui.uploadBusy = false;
      if (errorMessage || !parsed) {
        setTasksStatus('');
        notify('Task list not loaded: ' + (errorMessage || 'unreadable content'), 'error');
        return;
      }
      var summary = taskImportSummary(parsed, info);
      applyLoadedTaskCollection(parsed, info.sourceName || sourceName, summary);
    });
  }

  function handleClearTasks() {
    if (ui.readOnly || !state.tasks) return;
    if (!ui.clearTasksArmed) {
      ui.clearTasksArmed = true;
      updateClearTasksButton();
      ui.clearTasksTimer = setTimeout(function () {
        ui.clearTasksTimer = null;
        ui.clearTasksArmed = false;
        updateClearTasksButton();
      }, 4000);
      return;
    }
    if (ui.clearTasksTimer) clearTimeout(ui.clearTasksTimer);
    ui.clearTasksTimer = null;
    ui.clearTasksArmed = false;
    var removedCount = getTaskList().length;
    state.tasks = null;
    var searchInput = byId('sred-task-search');
    if (searchInput) searchInput.value = '';
    closeTaskDetailDrawer();
    invalidateAnalysis();
    markDirty();
    setTasksStatus('All ' + formatNumber(removedCount) + ' tasks removed. Load a task list when ready.');
    renderHeader();
    if (ui.activeTab === 'tasks') renderTasksTab();
    updateClearTasksButton();
    applyReadOnly(ui.readOnly);
    notify('Removed all ' + formatNumber(removedCount) + ' tasks. The task list is empty and ready for a new import.', 'success');
  }

  function htmlToStructuredText(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var blocks = doc.querySelectorAll('h1, h2, h3, h4, p, li');
    var lines = [];
    Array.prototype.forEach.call(blocks, function (block) {
      var tag = block.tagName.toLowerCase();
      var text = (block.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      if (/^h[1-4]$/.test(tag)) lines.push('## ' + text);
      else lines.push(text + '\n');
    });
    return lines.join('\n');
  }

  function parseNarrativeText(rawText) {
    var text = String(rawText == null ? '' : rawText);
    var result = { line242: [], line244: [], line246: [], hasAny: false };
    if (/<(h1|h2|h3|h4|p|li|section|div)\b/i.test(text)) {
      try {
        text = htmlToStructuredText(text);
      } catch (error) {
        // keep raw text if parsing fails
      }
    }
    var headingPattern = /^(?:#+\s*)?(?:line\s+)?(\d{3})\s*(?:[-:.)\u2013\u2014]\s*|$)/i;
    var currentKey = '';
    var buffer = [];
    function flush() {
      if (!currentKey || !buffer.length) { buffer = []; return; }
      var joined = buffer.join('\n');
      var paragraphs = joined.split(/\n\s*\n/).map(function (part) {
        return part.replace(/\s*\n\s*/g, ' ').replace(/\s+/g, ' ').trim();
      }).filter(function (part) { return !!part; });
      if (paragraphs.length && LINE_KEYS.indexOf(currentKey) !== -1) {
        result['line' + currentKey] = (result['line' + currentKey] || []).concat(paragraphs);
        result.hasAny = true;
      }
      buffer = [];
    }
    String(text).split(/\r?\n/).forEach(function (rawLine) {
      var line = rawLine.trim();
      var headingMatch = line.match(headingPattern);
      if (headingMatch) {
        flush();
        currentKey = headingMatch[1];
        return;
      }
      if (line) buffer.push(line);
      else buffer.push('');
    });
    flush();
    return result;
  }

  function runNarrativeUpload() {
    if (ui.readOnly || ui.uploadBusy) return;
    if (typeof tool.requestUpload !== 'function') {
      notify('File upload is not enabled on this field (allowUpload). Paste the text into the line boxes instead.', 'warning');
      return;
    }
    ui.uploadBusy = true;
    var note = byId('sred-narrative-upload-note');
    if (note) note.textContent = 'Opening the file picker...';
    tool.requestUpload('.docx,.pdf,.txt,.html,.htm,.md', function (error, file) {
      if (error || !file) {
        ui.uploadBusy = false;
        if (note) note.textContent = 'Accepts .docx, .pdf, .txt, .html or .md';
        notify('Upload failed: ' + (error || 'no file selected'), 'error');
        return;
      }
      if (typeof tool.requestFileContent !== 'function') {
        ui.uploadBusy = false;
        if (note) note.textContent = 'Accepts .docx, .pdf, .txt, .html or .md';
        notify('File content extraction is not enabled on this field (allowFileContent). Paste the text instead.', 'warning');
        return;
      }
      if (note) note.textContent = 'Reading ' + file.name + '...';
      tool.requestFileContent(file.url, function (contentError, content) {
        ui.uploadBusy = false;
        if (note) note.textContent = 'Accepts .docx, .pdf, .txt, .html or .md';
        if (contentError || !content) {
          notify('Could not read the narrative file: ' + (contentError || 'empty content'), 'error');
          return;
        }
        var parsed = parseNarrativeText(content);
        if (!parsed.hasAny) {
          notify('No 242, 244 or 246 headings were found in the file. Paste the text into the line boxes instead.', 'warning');
          return;
        }
        LINE_KEYS.forEach(function (key) {
          if (parsed['line' + key].length) state.narrative.original['line' + key] = parsed['line' + key];
        });
        state.project.narrativeSourceName = file.name;
        invalidateAnalysis();
        markDirty();
        syncProjectFields();
        if (ui.activeTab === 'narrative') renderNarrativeTab();
        notify('Narrative loaded from ' + file.name + '.', 'success');
      });
    });
  }

  /* ── Narrative actions ───────────────────────────── */

  function handleBuildPasteable() {
    if (ui.readOnly) return;
    var cited = state.narrative.cited;
    var hasCited = LINE_KEYS.some(function (key) { return (cited['line' + key] || []).length > 0; });
    if (!hasCited) {
      notify('Add the cited narrative in the Cited master first.', 'warning');
      return;
    }
    state.narrative.pasteable = derivePasteableLines(cited);
    ui.narrativeMode = 'pasteable';
    invalidateAnalysis();
    markDirty();
    renderNarrativeTab();
    applyReadOnly(ui.readOnly);
    notify('Pasteable form text built from the cited master: citations and task-count sentences removed.', 'success');
  }

  function parseAiJsonTolerant(text) {
    var cleaned = String(text == null ? '' : text).trim();
    cleaned = cleaned.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '');
    var start = cleaned.indexOf('{');
    var end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) cleaned = cleaned.slice(start, end + 1);
    try { return JSON.parse(cleaned); } catch (error) { /* try repair */ }
    try { return JSON.parse(cleaned.replace(/,\s*([}\]])/g, '$1')); } catch (error2) { return null; }
  }

  function buildAiDraftPrompt() {
    var analysis = getAnalysis();
    var themeLines = (analysis.themes || []).map(function (theme) {
      return '- ' + theme.name + ': score ' + theme.effectiveScore + '/10, weight ' + theme.weight + '%, matched tasks: ' + (theme.matchedIds.slice(0, 12).join(', ') || 'none');
    });
    var preferredIds = [];
    (analysis.themes || []).forEach(function (theme) {
      (theme.matchedIds || []).forEach(function (id) { if (preferredIds.indexOf(id) === -1) preferredIds.push(id); });
    });
    var tasks = getTaskList();
    var byId = {};
    tasks.forEach(function (task) { byId[task.id] = task; });
    var ordered = [];
    preferredIds.forEach(function (id) { if (byId[id]) ordered.push(byId[id]); });
    tasks.forEach(function (task) { if (ordered.indexOf(task) === -1) ordered.push(task); });
    var evidenceText = buildEvidencePromptText(EVIDENCE_MAX_PROMPT_CHARS);
    var taskCharBudget = evidenceText ? 38000 : 42000;
    var taskLines = [];
    var charCount = 0;
    for (var index = 0; index < ordered.length && taskLines.length < 240; index += 1) {
      var task = ordered[index];
      var row = task.id + ' | ' + task.name + ' | ' + (task.status || '-') + ' | ' + (task.done || task.created || '-') + ' | ' + (task.sprint || '-') + ' | ' + (task.timeSpent || '-');
      if (task.description && task.description.trim()) row += ' | ' + truncate(task.description.replace(/\s+/g, ' '), 160);
      if (charCount + row.length > taskCharBudget) break;
      charCount += row.length + 1;
      taskLines.push(row);
    }
    var instructions = [
      'You are an SR&ED technical writer preparing the T661 narrative lines 242, 244 and 246.',
      'Return ONLY a JSON object with this exact shape: {"line242":["paragraph",...],"line244":["paragraph",...],"line246":["paragraph",...]}',
      '',
      'RULES YOU MUST FOLLOW:',
      '- Line 242 (maximum 350 words): the scientific or technological uncertainty. Start from the base state (an existing application with remaining manual effort) and why standard tools could not do it. Frame the uncertainty about models, calculations, permissions, workflows or integrations, never business outcomes.',
      '- Line 244 (maximum 700 words): the work performed as a systematic investigation. Start paragraphs from the concrete failure or observation. Give dates inside the claim year and say what was tested, which rule was revised and what was checked again. Cite task records in parentheses exactly like (task 370), (tasks 66 to 69) or (task 358, subtasks 359 to 366). Use only task IDs from the list below; never invent an ID.',
      '- Line 246 (maximum 350 words): the advancement achieved or attempted. Technical capabilities only. State honestly when work remains in development or when no capability was completed. Open questions may close the line.',
      '- Never claim business outcomes: no profitability, revenue, cost savings, market share or ROI.',
      '- External services and payment providers are inputs to the system, never the technical advancement.',
      '- Humanization: vary sentence length, use plain transitions, start from concrete failures. Do NOT use enumeration scaffolding (A second uncertainty, A third uncertainty, Finally), parallel triads, hypothesis framing, metaphors, symmetric closing triads, generated-sounding jargon, em dashes or emojis.',
      '- Never mention task counts, group counts, file counts or commit counts in the narrative text; that belongs to the annex only.',
      '- Code and repository evidence is context for technical detail (modules, files, commits, dates). Never cite commit hashes or file paths in the narrative; citations use task IDs from the TASK RECORDS list only, in the exact forms (task 370), (tasks 66 to 69) or (task 358, subtasks 359 to 366).',
      '- Only describe code activity dated inside the claim year as in-year work. Exclude commits and files outside the claim year.',
      '',
      'PROJECT: ' + (state.project.title || '[project title]') + ' | Claim year: ' + claimYearLabel(),
      'THEMES:',
      themeLines.join('\n') || '- none',
      '',
      'TASK RECORDS (id | name | status | completed | group | time | description):',
      taskLines.join('\n') || '(no tasks loaded)',
      '',
      'CODE AND REPOSITORY EVIDENCE (context only; never cite commit hashes or file paths as task IDs):',
      evidenceText || '(no code or repository evidence loaded)'
    ];
    if (!hasReferenceNarrative()) {
      instructions.splice(4, 0, '- There is no human-written reference narrative. Build the complete narrative from the task records and the code or repository evidence below, staying strictly within facts they support.');
    }
    return instructions.join('\n');
  }

  function runAiDraft() {
    if (ui.readOnly || ui.aiBusy) return;
    if (!aiAvailable()) {
      notify('AI is not enabled for this field (allowAi). Paste the narrative manually.', 'warning');
      return;
    }
    if (!getTaskList().length) {
      notify('Load the task list before drafting the narrative.', 'warning');
      return;
    }
    ui.aiBusy = true;
    updateAiUi();
    applyReadOnly(ui.readOnly);
    var prompt = buildAiDraftPrompt();
    tool.requestAI(prompt, '', function (error, response) {
      ui.aiBusy = false;
      if (error && !response) {
        if (/allow|not enabled|permission|not configured/i.test(String(error))) ui.aiBlocked = true;
        updateAiUi();
        applyReadOnly(ui.readOnly);
        console.warn('[SRED:AI] draft failed: ' + error);
        notify('AI draft failed: ' + error, 'error');
        return;
      }
      var parsed = parseAiJsonTolerant(response);
      if (!parsed) {
        updateAiUi();
        applyReadOnly(ui.readOnly);
        notify('The AI response was not valid JSON. Nothing was changed.', 'warning');
        return;
      }
      var lines = { line242: [], line244: [], line246: [] };
      var hasAny = false;
      LINE_KEYS.forEach(function (key) {
        var value = parsed['line' + key];
        if (typeof value === 'string') value = value.split(/\n\s*\n/);
        if (!Array.isArray(value)) return;
        lines['line' + key] = value.map(function (paragraph) {
          return String(paragraph == null ? '' : paragraph).replace(/\s+/g, ' ').trim();
        }).filter(function (paragraph) { return !!paragraph; });
        if (lines['line' + key].length) hasAny = true;
      });
      if (!hasAny) {
        updateAiUi();
        applyReadOnly(ui.readOnly);
        notify('The AI response had no 242, 244 or 246 text. Nothing was changed.', 'warning');
        return;
      }
      state.narrative.cited = lines;
      state.narrative.pasteable = derivePasteableLines(lines);
      ui.narrativeMode = 'cited';
      invalidateAnalysis();
      markDirty();
      if (ui.activeTab === 'narrative') renderNarrativeTab();
      else renderActiveTab();
      notify('AI draft loaded into the cited master and the pasteable text was derived. Review every sentence.', 'success');
    });
  }

  function copyCurrentLine(lineKey) {
    var lines = state.narrative[ui.narrativeMode]['line' + lineKey] || [];
    var text = joinParagraphs(lines);
    if (!text.trim()) {
      notify('Line ' + lineKey + ' is empty.', 'warning');
      return;
    }
    copyTextWithMessage(text, 'Line ' + lineKey + ' copied.');
  }

  /* ── Document actions ────────────────────────────── */

  function findDocument(key) {
    var docs = documentList();
    var found = null;
    docs.forEach(function (doc) { if (doc.key === key) found = doc; });
    return found;
  }

  function handleDownloadDoc(key) {
    var doc = findDocument(key);
    if (!doc) return;
    var content = buildDocumentContent(key);
    triggerDownload(doc.fileName, content, doc.kind === 'html' ? 'text/html;charset=utf-8' : 'text/javascript;charset=utf-8');
  }

  function handleCopyDoc(key) {
    var doc = findDocument(key);
    if (!doc) return;
    var content = buildDocumentContent(key);
    copyTextWithMessage(content, doc.fileName + ' copied.');
  }

  function handlePdfDoc(key) {
    var doc = findDocument(key);
    if (!doc) return;
    if (!pdfExportAllowed()) {
      notify('PDF export is not enabled on this field (allowExportPdf). Use Download and print the file instead.', 'warning');
      return;
    }
    var content = buildDocumentContent(key);
    var baseName = doc.fileName.replace(/\.html$/i, '');
    notify('Preparing print-ready copy...', 'info');
    tool.requestExportPdf({ html: content, filename: baseName, landscape: false }, function (error, file) {
      if (error || !file) {
        notify('PDF export failed: ' + (error || 'unknown error'), 'error');
        return;
      }
      if (file.url && typeof tool.openUrl === 'function') tool.openUrl(file.url);
      notify('Print-ready copy opened. Use Print and choose Save as PDF.', 'success');
    });
  }

  /* ── Event handling ──────────────────────────────── */

  function handleAppClick(event) {
    var target = event.target;
    if (!target || typeof target.closest !== 'function') return;
    var actionElement = target.closest('[data-action]');
    if (!actionElement) return;
    var action = actionElement.getAttribute('data-action');
    if (action === 'switch-tab') {
      switchTab(actionElement.getAttribute('data-tab'));
      return;
    }
    if (action === 'step-nav') {
      var direction = actionElement.getAttribute('data-direction');
      var currentIndex = STEP_ORDER.indexOf(ui.activeTab);
      var targetTab = direction === 'next' ? STEP_ORDER[currentIndex + 1] : STEP_ORDER[currentIndex - 1];
      if (targetTab) switchTab(targetTab);
      return;
    }
    if (action === 'load-external') {
      loadExternalValue();
      return;
    }
    if (action === 'open-task-detail') { openTaskDetailDrawer(actionElement.getAttribute('data-task-id')); return; }
    if (action === 'close-task-detail') { closeTaskDetailDrawer(); return; }
    if (actionElement.disabled) return;
    if (ui.readOnly && EDIT_ACTIONS[action]) return;

    if (action === 'upload-tasks') { runTaskUpload(); return; }
    if (action === 'parse-tasks') { parsePastedTasks(); return; }
    if (action === 'clear-tasks') { handleClearTasks(); return; }
    if (action === 'upload-narrative') { runNarrativeUpload(); return; }
    if (action === 'upload-code-zip') { runCodeZipUpload(); return; }
    if (action === 'fetch-repo') { runRepoFetch(); return; }
    if (action === 'remove-source') { removeEvidenceSource(actionElement.getAttribute('data-source-id')); return; }
    if (action === 'build-pasteable') { handleBuildPasteable(); return; }
    if (action === 'ai-draft') { runAiDraft(); return; }
    if (action === 'copy-line') { copyCurrentLine(actionElement.getAttribute('data-line')); return; }
    if (action === 'narrative-mode') {
      var mode = actionElement.getAttribute('data-mode');
      if (mode === 'cited' || mode === 'pasteable') {
        ui.narrativeMode = mode;
        renderNarrativeTab();
        applyReadOnly(ui.readOnly);
      }
      return;
    }
    if (action === 'narrative-line') {
      var narrativeLine = actionElement.getAttribute('data-line');
      if (LINE_KEYS.indexOf(narrativeLine) !== -1) {
        ui.narrativeLine = narrativeLine;
        renderNarrativeTab();
        applyReadOnly(ui.readOnly);
      }
      return;
    }
    if (action === 'reference-line') {
      var referenceLine = actionElement.getAttribute('data-line');
      if (LINE_KEYS.indexOf(referenceLine) !== -1) {
        ui.referenceLine = referenceLine;
        renderNarrativeTab();
        applyReadOnly(ui.readOnly);
      }
      return;
    }
    if (action === 'add-theme') {
      openThemeEditor('add', -1);
      return;
    }
    if (action === 'edit-theme') {
      openThemeEditor('edit', Number(actionElement.getAttribute('data-theme-index')));
      return;
    }
    if (action === 'save-theme') {
      if (!ui.themeEditor || !ui.themeEditor.draft) return;
      var themeSaved = applyThemeEditorDraft();
      ui.themeEditor = null;
      if (themeSaved) {
        invalidateAnalysis();
        markDirty();
      }
      renderScoringTab();
      applyReadOnly(ui.readOnly);
      return;
    }
    if (action === 'cancel-theme') {
      ui.themeEditor = null;
      renderScoringTab();
      applyReadOnly(ui.readOnly);
      return;
    }
    if (action === 'remove-theme') {
      var themeIndex = Number(actionElement.getAttribute('data-theme-index'));
      if (!isNaN(themeIndex) && themeIndex >= 0 && themeIndex < state.themes.length) {
        state.themes.splice(themeIndex, 1);
        if (ui.themeEditor && ui.themeEditor.mode === 'edit') {
          if (ui.themeEditor.index === themeIndex) ui.themeEditor = null;
          else if (ui.themeEditor.index > themeIndex) ui.themeEditor.index -= 1;
        }
        invalidateAnalysis();
        markDirty();
        renderScoringTab();
        applyReadOnly(ui.readOnly);
      }
      return;
    }
    if (action === 'reset-theme-scores') {
      ui.themeEditor = null;
      (state.themes || []).forEach(function (theme) { theme.score = null; });
      invalidateAnalysis();
      markDirty();
      renderScoringTab();
      applyReadOnly(ui.readOnly);
      notify('Theme scores reset to the suggested values.', 'info');
      return;
    }
    if (action === 'use-suggested-iq') {
      state.scoring.overrides.investigationQuality = null;
      invalidateAnalysis();
      markDirty();
      renderScoringTab();
      applyReadOnly(ui.readOnly);
      return;
    }
    if (action === 'reset-readiness') {
      state.scoring.overrides.readinessOriginal = {};
      state.scoring.overrides.readinessPasteable = {};
      invalidateAnalysis();
      markDirty();
      renderScoringTab();
      applyReadOnly(ui.readOnly);
      notify('Filing readiness scores reset to auto.', 'info');
      return;
    }
    if (action === 'reset-relatedness') {
      state.scoring.overrides.relatednessOriginal = {};
      state.scoring.overrides.relatednessPasteable = {};
      invalidateAnalysis();
      markDirty();
      renderScoringTab();
      applyReadOnly(ui.readOnly);
      notify('Task relatedness scores reset to auto.', 'info');
      return;
    }
    if (action === 'add-contradiction') {
      addContradictionRow();
      return;
    }
    if (action === 'remove-contradiction') {
      var rowIndex = Number(actionElement.getAttribute('data-index'));
      if (!isNaN(rowIndex) && rowIndex >= 0 && rowIndex < state.report.contradictions.length) {
        state.report.contradictions.splice(rowIndex, 1);
        invalidateAnalysis();
        markDirty();
        renderContradictions(getAnalysis());
        applyReadOnly(ui.readOnly);
      }
      return;
    }
    if (action === 'preview-doc') { openPreview(actionElement.getAttribute('data-doc-key')); return; }
    if (action === 'download-doc') { handleDownloadDoc(actionElement.getAttribute('data-doc-key')); return; }
    if (action === 'copy-doc') { handleCopyDoc(actionElement.getAttribute('data-doc-key')); return; }
    if (action === 'pdf-doc') { handlePdfDoc(actionElement.getAttribute('data-doc-key')); return; }
    if (action === 'close-preview') { closePreview(); return; }
  }

  function handleAppInput(event) {
    var element = event.target;
    if (!element || !element.getAttribute) return;
    var id = element.id || '';

    if (PROJECT_INPUT_MAP[id]) {
      state.project[PROJECT_INPUT_MAP[id]] = element.value;
      markDirty();
      renderHeader();
      if (id === 'sred-fy-end') renderCraDeadlineInfo();
      return;
    }
    if (ORIGINAL_NARRATIVE_MAP[id]) {
      state.narrative.original[ORIGINAL_NARRATIVE_MAP[id]] = textToParagraphs(element.value);
      autoSizeNarrativeTextarea(element);
      markDirty();
      return;
    }
    if (id.indexOf('sred-line-') === 0) {
      var lineKey = id.slice('sred-line-'.length);
      if (LINE_KEYS.indexOf(lineKey) !== -1) {
        state.narrative[ui.narrativeMode]['line' + lineKey] = textToParagraphs(element.value);
        autoSizeNarrativeTextarea(element);
        markDirty();
        updateNarrativeFeedbackForLine(lineKey);
        scheduleNarrativeSummaryRefresh();
      }
      return;
    }
    if (id === 'sred-task-search') {
      renderTaskPreview();
      return;
    }
    if (element.getAttribute('data-evidence-line')) {
      state.evidence[element.getAttribute('data-evidence-line')] = element.value;
      markDirty();
      return;
    }
    if (element.getAttribute('data-theme-field')) {
      var themeField = element.getAttribute('data-theme-field');
      if (ui.themeEditor && ui.themeEditor.draft) {
        if (themeField === 'name') ui.themeEditor.draft.name = element.value;
        else if (themeField === 'weight') ui.themeEditor.draft.weight = Math.max(0, Math.min(100, Number(element.value) || 0));
        else if (themeField === 'keywords') ui.themeEditor.draft.keywords = parseKeywordsText(element.value);
        else if (themeField === 'score') {
          var draftScore = Number(element.value);
          ui.themeEditor.draft.score = element.value === '' || isNaN(draftScore) ? null : Math.max(0, Math.min(10, draftScore));
        }
        return;
      }
      var themeIdx = Number(element.getAttribute('data-theme-index'));
      if (isNaN(themeIdx) || !state.themes[themeIdx]) return;
      if (themeField === 'name') state.themes[themeIdx].name = element.value;
      else if (themeField === 'weight') state.themes[themeIdx].weight = Math.max(0, Math.min(100, Number(element.value) || 0));
      else if (themeField === 'keywords') state.themes[themeIdx].keywords = parseKeywordsText(element.value);
      else if (themeField === 'score') {
        var storedScore = Number(element.value);
        state.themes[themeIdx].score = element.value === '' || isNaN(storedScore) ? null : Math.max(0, Math.min(10, storedScore));
      }
      invalidateAnalysis();
      markDirty();
      if (themeField === 'weight') updateWeightTotalLabel();
      return;
    }
    if (element.getAttribute('data-score-scope')) {
      var scope = element.getAttribute('data-score-scope');
      var scoreId = element.getAttribute('data-score-id');
      var overrides = state.scoring.overrides[scope];
      if (!overrides) return;
      if (element.value === '') delete overrides[scoreId];
      else {
        var number = Number(element.value);
        if (!isNaN(number)) overrides[scoreId] = number;
      }
      invalidateAnalysis();
      markDirty();
      return;
    }
    if (id === 'sred-iq-input') {
      if (element.value === '') state.scoring.overrides.investigationQuality = null;
      else {
        var iqValue = Number(element.value);
        if (!isNaN(iqValue)) state.scoring.overrides.investigationQuality = Math.max(0, Math.min(100, iqValue));
      }
      invalidateAnalysis();
      markDirty();
      return;
    }
    if (REPORT_FIELD_BY_ID[id]) {
      state.report[REPORT_FIELD_BY_ID[id]] = element.value;
      markDirty();
      return;
    }
  }

  function scheduleTabRefresh() {
    if (ui.refreshTimer) clearTimeout(ui.refreshTimer);
    ui.refreshTimer = setTimeout(function () {
      ui.refreshTimer = null;
      invalidateAnalysis();
      renderHeader();
      renderActiveTab();
    }, 250);
  }

  function scheduleNarrativeSummaryRefresh() {
    if (ui.summaryTimer) clearTimeout(ui.summaryTimer);
    ui.summaryTimer = setTimeout(function () {
      ui.summaryTimer = null;
      if (ui.activeTab !== 'narrative') return;
      renderNarrativeSummaries(getAnalysis());
    }, 300);
  }

  function handleAppChange(event) {
    var element = event.target;
    if (!element || !element.getAttribute) return;
    var id = element.id || '';
    if (PROJECT_INPUT_MAP[id]) {
      state.project[PROJECT_INPUT_MAP[id]] = element.value;
      markDirty();
    }
    var isThemeEditorField = !!element.getAttribute('data-theme-field') && !!ui.themeEditor && !!ui.themeEditor.draft;
    var stateBearing = !isThemeEditorField && (PROJECT_INPUT_MAP[id] || ORIGINAL_NARRATIVE_MAP[id] || id.indexOf('sred-line-') === 0 ||
      id === 'sred-iq-input' || id.indexOf('sred-report-') === 0 || element.getAttribute('data-theme-field') ||
      element.getAttribute('data-score-scope') || element.getAttribute('data-evidence-line'));
    if (stateBearing) scheduleTabRefresh();
  }

  function addContradictionRow() {
    if (ui.readOnly) return;
    var location = byId('sred-contra-location');
    var says = byId('sred-contra-says');
    var checked = byId('sred-contra-checked');
    var source = byId('sred-contra-source');
    var status = byId('sred-contra-status');
    var row = {
      location: location ? location.value.trim() : '',
      says: says ? says.value.trim() : '',
      checked: checked ? checked.value.trim() : '',
      sourceShows: source ? source.value.trim() : '',
      status: status ? status.value.trim() : ''
    };
    if (!row.location && !row.says && !row.sourceShows) {
      notify('Fill at least the location, what the draft says, or what the sources show.', 'warning');
      return;
    }
    state.report.contradictions.push(row);
    if (location) location.value = '';
    if (says) says.value = '';
    if (checked) checked.value = '';
    if (source) source.value = '';
    if (status) status.value = '';
    invalidateAnalysis();
    markDirty();
    renderContradictions(getAnalysis());
    applyReadOnly(ui.readOnly);
  }

  /* ── Wiring and boot ─────────────────────────────── */

  function handleTaskDocumentKeydown(event) {
    if (!event) return;
    if (event.key === 'Escape' && ui.taskDetailId) {
      closeTaskDetailDrawer();
      return;
    }
    if ((event.key === 'Enter' || event.key === ' ') && event.target && typeof event.target.closest === 'function') {
      var taskRow = event.target.closest('[data-action="open-task-detail"]');
      if (taskRow) {
        event.preventDefault();
        openTaskDetailDrawer(taskRow.getAttribute('data-task-id'));
      }
    }
  }

  function wireEvents() {
    if (ui.wired) return;
    var app = byId('sred-app');
    if (!app || !app.addEventListener) return;
    app.addEventListener('click', handleAppClick);
    app.addEventListener('input', handleAppInput);
    app.addEventListener('change', handleAppChange);
    if (!ui.documentKeydownWired && typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      document.addEventListener('keydown', handleTaskDocumentKeydown);
      ui.documentKeydownWired = true;
    }
    var referenceDetails = byId('sred-reference-details');
    if (referenceDetails && referenceDetails.addEventListener) {
      referenceDetails.addEventListener('toggle', function () {
        if (!referenceDetails.open) return;
        syncReferenceLineTabs();
        LINE_KEYS.forEach(function (key) {
          autoSizeNarrativeTextarea(byId('sred-original-' + key));
        });
      });
    }
    ui.wired = true;
  }

  function missingMandatoryParams() {
    return [];
  }

  function boot(rawValue, fields) {
    state = normalizeState(rawValue);
    if (!state.themes.length && getTaskList().length) {
      state.themes = defaultThemesForNewProject();
      state.themesSeeded = true;
    }
    ui.lastStagedSignature = signatureOf(rawValue);
    ui.readOnly = readOnlyNow();
    ui.booted = false;
    ui.wired = false;
    var badge = byId('sred-build');
    if (badge) badge.textContent = 'tool build ' + TOOL_BUILD;
    wireEvents();
    syncProjectFields();
    renderHeader();
    renderActiveTab();
    updateClearTasksButton();
    closeTaskDetailDrawer();
    ui.booted = true;
    setSaveState(rawValue == null ? 'idle' : 'saved');

    if (typeof tool.onValueChange === 'function') {
      tool.onValueChange(function (value) { handleIncomingValue(value); });
    }
    if (typeof tool.onReadonlyChange === 'function') {
      tool.onReadonlyChange(function (flag) { applyReadOnly(!!flag); });
    }
    if (typeof tool.onFieldsChange === 'function') {
      tool.onFieldsChange(function () { renderHeader(); });
    }

    var missing = missingMandatoryParams();
    if (missing.length && typeof tool.reportMissingParams === 'function') {
      tool.reportMissingParams(missing, 'Configure the SR&ED Documentation Builder parameters.');
    }
    console.log('[TOOL:BOOT] ready: tasks=' + getTaskList().length + ' themes=' + (state.themes || []).length);
  }

  if (typeof tool.declareParams === 'function') {
    tool.declareParams([
      {
        name: 'allowAi',
        label: 'Allow AI narrative drafting',
        type: 'toggle',
        default: 'yes',
        severity: 'goodToHave',
        hint: 'Turns on the AI draft from tasks button. The field settings must also allow AI (allowAi).'
      },
      {
        name: 'allowExportPdf',
        label: 'Allow PDF export',
        type: 'toggle',
        default: 'no',
        severity: 'goodToHave',
        hint: 'Adds the Print / PDF button on the HTML documents. Requires allowExportPdf in the field settings.'
      },
      {
        name: 'documentOrgLine',
        label: 'Document organisation line',
        type: 'text',
        default: 'PKF SR&ED Claim Preparation',
        severity: 'optional',
        hint: 'Small uppercase line at the top of every generated SR&ED document.'
      }
    ]);
  }

  if (typeof tool.declareOutput === 'function') {
    tool.declareOutput({
      type: 'object',
      description: 'One SR&ED claim documentation file: project details, task export with HTML stripped from task descriptions, narrative lines 242/244/246 in original, cited and pasteable versions, themes, scores, report notes and evidence text.',
      properties: {
        schema: { type: 'string' },
        version: { type: 'number' },
        project: { type: 'object', description: 'Project title, claim year and repository input settings.' },
        tasks: { type: 'object', description: 'Normalised task export: sprints and unique tasks with id, name, status, dates, assignees, time, sprint and extra imported row fields.' },
        narrative: { type: 'object', description: 'Original, cited and pasteable paragraphs for lines 242, 244 and 246.' },
        themes: { type: 'array', description: 'Theme list with weight, keywords and optional evidence score override.' },
        scoring: { type: 'object', description: 'Manual score overrides for filing readiness, task relatedness and investigation quality.' },
        report: { type: 'object', description: 'Report analysis notes and manual contradiction-check rows.' },
        evidence: { type: 'object', description: 'Custom evidence checklist text for T661 lines 271 to 277.' },
        evidenceSources: { type: 'array', description: 'Code and repository evidence digests: zipped source folder or GitHub/GitLab repository read through CMS external connections.' },
        updatedAt: { type: 'string' }
      }
    });
  }

  tool.onReady(function (rawValue, fields) {
    boot(rawValue, fields);
  });

})();
