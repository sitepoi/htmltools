/* Smoke harness for the auto-save + Our Documents changes (build 134 + G5).
   Runs the real app script in a VM with a fake DOM and a fake CMS SDK. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const APP_DIR = path.join(__dirname, '..', 'app');
const source = fs.readFileSync(path.join(APP_DIR, 'CurriculumBuilder.js'), 'utf8');

const failures = [];
let checks = 0;
function assert(condition, message) {
  checks++;
  if (!condition) failures.push(message);
}
function assertEqual(actual, expected, message) {
  assert(actual === expected, message + ' (expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual) + ')');
}
function assertContains(haystack, needle, message) {
  assert(String(haystack).indexOf(needle) !== -1, message + ' (missing ' + JSON.stringify(needle) + ')');
}
function assertMissing(haystack, needle, message) {
  assert(String(haystack).indexOf(needle) === -1, message + ' (unexpected ' + JSON.stringify(needle) + ')');
}

/* ── Fake DOM ─────────────────────────────────────────────────────────── */
function makeElement(elementId) {
  const listeners = {};
  const classNames = new Set();
  const element = {
    id: elementId || '',
    tagName: 'DIV',
    textContent: '',
    value: '',
    checked: false,
    hidden: false,
    disabled: false,
    className: '',
    title: '',
    style: {},
    dataset: {},
    children: [],
    _innerHTML: '',
    classList: {
      add(name) { classNames.add(name); },
      remove(name) { classNames.delete(name); },
      contains(name) { return classNames.has(name); },
      toggle(name) {
        if (classNames.has(name)) { classNames.delete(name); return false; }
        classNames.add(name);
        return true;
      }
    },
    addEventListener(eventName, handler) {
      if (!listeners[eventName]) listeners[eventName] = [];
      listeners[eventName].push(handler);
    },
    removeEventListener() {},
    dispatch(eventName, event) {
      (listeners[eventName] || []).forEach(function(handler) { handler(event || { target: element }); });
    },
    appendChild(child) { element.children.push(child); return child; },
    removeChild(child) {
      const index = element.children.indexOf(child);
      if (index !== -1) element.children.splice(index, 1);
      return child;
    },
    remove() {},
    insertBefore(child) { element.children.push(child); return child; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    getAttribute() { return null; },
    setAttribute() {},
    hasAttribute() { return false; },
    focus() {},
    blur() {},
    click() {},
    scrollIntoView() {},
    getBoundingClientRect() { return { width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0 }; }
  };
  Object.defineProperty(element, 'innerHTML', {
    get() { return element._innerHTML; },
    set(rawHtml) { element._innerHTML = String(rawHtml); element.children.length = 0; }
  });
  Object.defineProperty(element, 'outerHTML', {
    get() { return element._innerHTML; }
  });
  return element;
}

const elementsById = {};
const documentStub = {
  getElementById(idToFind) {
    if (!elementsById[idToFind]) elementsById[idToFind] = makeElement(idToFind);
    return elementsById[idToFind];
  },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement(tagName) { return makeElement(''); },
  createTextNode() { return makeElement(''); },
  addEventListener() {},
  removeEventListener() {},
  body: makeElement('body'),
  documentElement: makeElement('html')
};
function elementById(idToFind) { return documentStub.getElementById(idToFind); }
function resetElement(idToClear) { delete elementsById[idToClear]; }

/* ── Fake CMS SDK ─────────────────────────────────────────────────────── */
const cmsState = {
  readOnly: false,
  requestSaveBehaviour: 'accept',   // 'accept' | 'deny' | 'missing' | 'throw'
  storedValue: null,
  setValueCount: 0,
  requestSaveCount: 0,
  notifications: [],
  loggedWarnings: []
};

const toolStub = {
  param(name, fallback) { return fallback; },
  isReadOnly() { return cmsState.readOnly; },
  getUser() { return { id: 'u1', name: 'Test Author', roles: ['admin'] }; },
  getFields() { return {}; },
  notify(message, severity) { cmsState.notifications.push({ message: message, severity: severity }); },
  reportValid() {},
  resize() {},
  setValue(value) { cmsState.storedValue = value; cmsState.setValueCount++; },
  getValue() { return cmsState.storedValue; },
  onReady() {},
  onValueChange() {},
  onReadonlyChange() {},
  openUrl() {},
  requestSave(callback) {
    cmsState.requestSaveCount++;
    if (cmsState.requestSaveBehaviour === 'throw') throw new Error('requestSave exploded');
    if (typeof callback !== 'function') return;
    if (cmsState.requestSaveBehaviour === 'accept') callback(null, true);
    else if (cmsState.requestSaveBehaviour === 'deny') callback('allowRequestSave is not enabled', false);
  }
};

const sandbox = {
  console: {
    log() {},
    warn() { },
    error() { }
  },
  document: documentStub,
  navigator: { clipboard: { writeText() { return Promise.resolve(); } } },
  setTimeout() { return 0; },
  clearTimeout() {},
  setInterval() { return 0; },
  clearInterval() {},
  Date: Date,
  JSON: JSON,
  Math: Math,
  Promise: Promise,
  tool: toolStub
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.window.addEventListener = function() {};
sandbox.window.removeEventListener = function() {};
sandbox.window.scrollTo = function() {};
sandbox.confirm = function() { return true; };

vm.createContext(sandbox);
vm.runInContext(source, sandbox, { filename: 'CurriculumBuilder.js' });

/* ── Fixtures ─────────────────────────────────────────────────────────── */
function seedCurriculum() {
  sandbox.sections = [{
    id: 'sec1',
    number: '1',
    title: 'Biology Basics',
    order: 1,
    lessons: [{ id: 'les1', title: 'Cells', order: 1, estimatedMinutes: 20, lessonDocId: null }]
  }];
  sandbox.curriculumLoadCompleted = true;
  sandbox.curriculumHadSectionsThisSession = true;
  sandbox.editingDirectSection = sandbox.sections[0];
  sandbox.editingSectionIdx = null;
  sandbox.editingLessonIdx = 0;
  sandbox.editingLessonLegacyContent = '';
  sandbox.editingYoutubeUrls = [];
  sandbox.editingPresentationPdfUrls = [];
  sandbox.editingStudyDocPdfUrls = [];
  sandbox.editingWorksheetPdfUrls = [];
  sandbox.editingAnswerKeyPdfUrls = [];
  sandbox.editingHtmlDocUrls = [];
  sandbox.editingHiddenDocUrls = [];
  sandbox.editingReferenceDocs = [];
  sandbox.editingQuizQuestions = [];
  sandbox.editingFlashcards = [];
  sandbox.editingSourceLinks = [];
  sandbox.editingHiddenSections = [];
  sandbox.editingHtmlCode = '';
  sandbox.editingStudyHtmlData = null;
  sandbox.editingStudyDocImages = [];
  sandbox.editingStudyDocSources = [];
  sandbox.editingStudyDocImagesMap = {};
  sandbox.editingStudyDocOriginMap = {};
  sandbox.editingStudyDocGeneratedHtmlMap = {};
  sandbox.editingPresentationHtml = '';
  sandbox.mainDocuments = [{
    id: 'lib1',
    name: 'driver-full.pdf',
    url: 'https://cms.example/files/driver-full.pdf',
    parts: [
      {
        partId: 'p1',
        name: 'driver-full',
        url: 'https://cms.example/files/driver-full-part-1.pdf',
        fromPage: 1,
        toPage: 9,
        sizeKb: 90
      },
      {
        partId: 'p2',
        name: 'driver-full',
        url: 'https://cms.example/files/driver-full-part-2.pdf',
        fromPage: 23,
        toPage: 29,
        sizeKb: 120,
        generatedHtml: '<section><h2>OUR REWRITTEN BODY</h2><p>Rewritten text for the generators.</p></section>'
      }
    ]
  }];
  sandbox.referenceLibraryLoadCompleted = true;
  elementById('edit-lesson-title').value = 'Cells and their parts';
  elementById('edit-lesson-minutes').value = '35';
  resetElement('lesson-autosave-status');
}

function lessonEntryOf(index) {
  return {
    id: 'ref-entry-' + index,
    libraryId: 'lib1',
    partId: 'p2',
    name: 'driver-full - part 2',
    fromPage: 23,
    toPage: 29,
    url: 'https://cms.example/files/driver-full-part-2.pdf',
    sizeKb: 120,
    useInGeneration: index === 0
  };
}

function resetCmsState() {
  cmsState.readOnly = false;
  cmsState.requestSaveBehaviour = 'accept';
  cmsState.storedValue = null;
  cmsState.setValueCount = 0;
  cmsState.requestSaveCount = 0;
  cmsState.notifications = [];
}

/* ═════════════════ 1. requestParentSave reports the commit ═════════════ */
resetCmsState();
let saveResult = null;
sandbox.requestParentSave(function(errorMessage) { saveResult = errorMessage; });
assertEqual(saveResult, '', 'requestParentSave reports success as an empty message');
assertEqual(cmsState.requestSaveCount, 1, 'requestParentSave asks the CMS once');

resetCmsState();
cmsState.requestSaveBehaviour = 'deny';
saveResult = null;
sandbox.requestParentSave(function(errorMessage) { saveResult = errorMessage; });
assertContains(saveResult, 'allowRequestSave', 'requestParentSave reports a denied commit');

resetCmsState();
cmsState.requestSaveBehaviour = 'throw';
saveResult = null;
sandbox.requestParentSave(function(errorMessage) { saveResult = errorMessage; });
assertContains(saveResult, 'requestSave exploded', 'requestParentSave survives a throwing CMS');

/* ═════════════════ 2. Save Lesson commits the CMS object ══════════════ */
resetCmsState();
seedCurriculum();
resetElement('lesson-autosave-status');
sandbox.saveLessonFromEditor();
assertEqual(cmsState.setValueCount, 1, 'Save Lesson writes the curriculum value once');
assertEqual(cmsState.requestSaveCount, 1, 'Save Lesson asks the CMS object to auto-save');
const savedCurriculum = cmsState.storedValue;
assert(savedCurriculum && Array.isArray(savedCurriculum.sections), 'the saved value carries the sections');
const savedLesson = savedCurriculum.sections[0].lessons[0];
assertEqual(savedLesson.title, 'Cells and their parts', 'Save Lesson stores the typed title');
assertContains(cmsState.notifications.map(function(n) { return n.message; }).join(' | '),
  'The CMS object was saved too.', 'Save Lesson tells the author the CMS object was saved');
assertContains(elementById('lesson-autosave-status').className, 'is-saved',
  'the drawer shows a saved status after Save Lesson');

resetCmsState();
cmsState.requestSaveBehaviour = 'deny';
seedCurriculum();
sandbox.saveLessonFromEditor();
assertContains(cmsState.notifications.map(function(n) { return n.message; }).join(' | '),
  'Click the CMS Save button to keep it.', 'Save Lesson warns when the CMS refuses the auto-save');
assertContains(elementById('lesson-autosave-status').className, 'is-warning',
  'the drawer warns when the CMS object was not auto-saved');

/* ═════════════════ 3. autoSaveEditingLesson on major events ═══════════ */
resetCmsState();
seedCurriculum();
sandbox.editingReferenceDocs = [lessonEntryOf(0)];
const autoSaveAccepted = sandbox.autoSaveEditingLesson('reference part added');
assertEqual(autoSaveAccepted, true, 'autoSaveEditingLesson runs while the editor is open');
assertEqual(cmsState.setValueCount, 1, 'autoSaveEditingLesson writes the curriculum value');
assertEqual(cmsState.requestSaveCount, 1, 'autoSaveEditingLesson asks the CMS object to auto-save');
assertEqual(sandbox.sections[0].lessons[0].referenceDocs[0].partId, 'p2',
  'autoSaveEditingLesson stores the related reference part');
assertEqual(sandbox.sections[0].lessons[0].title, 'Cells and their parts',
  'autoSaveEditingLesson keeps the typed title');
assertEqual(sandbox.sections[0].lessons[0].estimatedMinutes, 35,
  'autoSaveEditingLesson keeps the typed duration');
assertContains(elementById('lesson-autosave-status').textContent, 'Saved reference part added',
  'the footer says what was auto-saved');
assertContains(elementById('lesson-autosave-status').className, 'is-saved', 'the footer status is green');

resetCmsState();
cmsState.readOnly = true;
assertEqual(sandbox.autoSaveEditingLesson('document change'), false, 'read-only mode never auto-saves');
assertEqual(cmsState.requestSaveCount, 0, 'read-only mode does not call the CMS');

resetCmsState();
cmsState.readOnly = false;
sandbox.editingDirectSection = null;
sandbox.editingSectionIdx = null;
assertEqual(sandbox.autoSaveEditingLesson('document change'), false, 'no open lesson means no auto-save');
assertEqual(cmsState.requestSaveCount, 0, 'no open lesson means the CMS is untouched');

/* ═════════════════ 4. Our Documents rows ══════════════════════════════ */
resetCmsState();
seedCurriculum();
sandbox.editingReferenceDocs = [lessonEntryOf(0), lessonEntryOf(1)];
const generatedList = elementById('generated-docs-list');
sandbox.renderGeneratedDocumentsList();
const generatedHtml = generatedList.innerHTML;
assertContains(generatedHtml, 'driver-full - part 2', 'the row title is OUR document name');
assertContains(generatedHtml, 'from 📎 driver-full.pdf · Part #2', 'the meta line names the source part');
assertContains(generatedHtml, 'pages 23-29', 'the meta line keeps the page range');
assertContains(generatedHtml, 'read by the content generators', 'the meta line says the generators read it');
assertContains(generatedHtml, 'data-generated-view="0"', 'a rewritten document offers the 👁 view button');
assertContains(generatedHtml, 'View our document', 'the 👁 button explains it opens our document');
assertContains(generatedHtml, 'data-generated-source=', 'the source PDF has its own 📄 button');
assertContains(generatedHtml, 'data-generated-use="0" checked', 'the AI switch is on for a generated document');
assertMissing(generatedHtml, 'data-generated-use="1" checked', 'the AI switch is off for the excluded document');
assertContains(generatedHtml, 'doc-generated-item is-ai-off', 'an excluded document is dimmed');
assertContains(generatedHtml, 'not used for generation', 'an excluded document says so');
assertContains(generatedHtml, 'data-generated-rewrite=', 'the rewrite action is still reachable');
assertContains(elementById('generated-docs-count').textContent, '1 used for generation',
  'the count states how many documents feed the generators');

resetCmsState();
seedCurriculum();
sandbox.editingReferenceDocs = [lessonEntryOf(0)];
sandbox.mainDocuments[0].parts[1].generatedHtml = '';
sandbox.renderGeneratedDocumentsList();
const rawRowHtml = elementById('generated-docs-list').innerHTML;
assertContains(rawRowHtml, 'Raw - rewrite first', 'a raw part shows the rewrite state');
assertContains(rawRowHtml, 'not readable by the generators yet', 'a raw part says the generators cannot read it');
assertMissing(rawRowHtml, 'data-generated-view', 'a raw part has no 👁 button');

/* ═════════════════ 5. 👁 shows OUR generated document ═════════════════ */
resetCmsState();
seedCurriculum();
sandbox.mainDocuments[0].parts[1].generatedHtml = '<section><h2>OUR REWRITTEN BODY</h2><p>Rewritten text for the generators.</p></section>';
const modalCalls = [];
const originalOpenStudioModal = sandbox.openStudioModal;
sandbox.openStudioModal = function(title, bodyHtml, extraClass) {
  modalCalls.push({ title: title, bodyHtml: bodyHtml, extraClass: extraClass });
};
sandbox.openGeneratedDocumentPreview(lessonEntryOf(0));
assertEqual(modalCalls.length, 1, 'the 👁 button opens one popup');
assertEqual(modalCalls[0].title, '📄 driver-full - part 2', 'the popup is titled with OUR document');
assertContains(modalCalls[0].bodyHtml, 'generated-doc-preview-frame', 'the popup carries the preview frame');
assertContains(modalCalls[0].bodyHtml, 'from 📎 driver-full.pdf · Part #2', 'the popup shows where the document came from');
const previewFrame = elementById('generated-doc-preview-frame');
assertContains(previewFrame.srcdoc, 'OUR REWRITTEN BODY', 'the preview frame shows the generated HTML');
assertContains(previewFrame.srcdoc, '<!DOCTYPE html>', 'the preview frame gets a standalone document');

resetCmsState();
seedCurriculum();
sandbox.mainDocuments[0].parts[1].generatedHtml = '';
modalCalls.length = 0;
cmsState.notifications = [];
sandbox.openGeneratedDocumentPreview(lessonEntryOf(0));
assertEqual(modalCalls.length, 0, 'a raw part opens no preview');
assertContains(cmsState.notifications.map(function(n) { return n.message; }).join(' | '),
  'has not been rewritten yet', 'a raw part explains why there is nothing to show');
sandbox.openStudioModal = originalOpenStudioModal;

/* ═════════════════ 6. Labels ══════════════════════════════════════════ */
seedCurriculum();
assertEqual(sandbox.referenceEntrySourceLabel(lessonEntryOf(0)), '📎 driver-full.pdf · Part #2',
  'the source label names the library document and part');
assertEqual(sandbox.referenceDocDisplayLabel(lessonEntryOf(0)), '📎 driver-full.pdf · Part #2 · driver-full - part 2',
  'the full display label keeps the old shape');
assertEqual(sandbox.referenceEntrySourceLabel({ libraryId: 'missing' }), '',
  'a missing library entry produces no source label');

/* ═════════════════ 6. Save Lesson with lesson docs ════════════════════ */
resetCmsState();
seedCurriculum();
let lessonDocCreateCount = 0;
toolStub.requestObjects = function(action, payload, callback) {
  if (action === 'create') {
    lessonDocCreateCount++;
    if (callback) callback(null, { object: { id: 'lesson-doc-1' } });
    return;
  }
  if (callback) callback(null, { objects: [{}] });
};
sandbox.saveLessonFromEditor();
assert(lessonDocCreateCount >= 1, 'Save Lesson writes the lesson document');
assertEqual(cmsState.setValueCount, 1, 'Save Lesson with lesson docs writes the curriculum value');
assertEqual(cmsState.requestSaveCount, 1, 'Save Lesson with lesson docs asks the CMS object to auto-save');
assertEqual(cmsState.storedValue.sections[0].lessons[0].lessonDocId, 'lesson-doc-1',
  'the saved lesson keeps the lesson document id');
assertContains(cmsState.notifications.map(function(n) { return n.message; }).join(' | '),
  'The CMS object was saved too.', 'Save Lesson with lesson docs reports the CMS commit');
delete toolStub.requestObjects;

/* ═════════════════ 7. Preview document wrapper ════════════════════════ */
assertContains(sandbox.buildGeneratedDocumentPreviewDocument('<p>Hello</p>'), '<!DOCTYPE html>',
  'a fragment gets a standalone preview document');
assertContains(sandbox.buildGeneratedDocumentPreviewDocument('<p>Hello</p>'), '<p>Hello</p>',
  'the fragment body is kept');
assertEqual(sandbox.buildGeneratedDocumentPreviewDocument('<html><body>x</body></html>'),
  '<html><body>x</body></html>', 'a full document is not wrapped twice');

/* ═════════════════ 8. Empty state ═════════════════════════════════════ */
resetCmsState();
seedCurriculum();
sandbox.editingReferenceDocs = [];
sandbox.renderGeneratedDocumentsList();
assertContains(elementById('generated-docs-list').innerHTML, 'No generated documents yet',
  'an empty lesson explains how to get a generated document');
assertEqual(elementById('generated-docs-count').textContent, '0 generated document(s)',
  'the count is zero for an empty lesson');

/* ── Report ───────────────────────────────────────────────────────────── */
if (failures.length) {
  console.log('FAILED ' + failures.length + ' of ' + checks + ' checks');
  failures.forEach(function(failure) { console.log('  ✗ ' + failure); });
  process.exitCode = 1;
} else {
  console.log('ALL PASS - ' + checks + ' checks');
}
