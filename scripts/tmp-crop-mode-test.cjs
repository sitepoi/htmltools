/* Temporary harness: checks the crop tool's page-text selection logic. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const toolRoot = path.join(__dirname, '..', 'BUSINESS', 'VERTICAL', 'education-training', 'tutoring-test-prep', 'CurriculumBuilder');
const source = fs.readFileSync(path.join(toolRoot, 'app', 'CurriculumBuilder.js'), 'utf8');

function makeClassList() {
  const values = new Set();
  return {
    add: (name) => values.add(name),
    remove: (name) => values.delete(name),
    contains: (name) => values.has(name),
    toggle: (name, force) => {
      if (force === undefined) {
        if (values.has(name)) { values.delete(name); return false; }
        values.add(name); return true;
      }
      if (force) values.add(name); else values.delete(name);
      return !!force;
    }
  };
}

function makeElement(id) {
  return {
    id: id || '',
    value: '',
    textContent: '',
    innerHTML: '',
    hidden: false,
    disabled: false,
    className: '',
    style: {},
    classList: makeClassList(),
    tagName: 'INPUT',
    getAttribute() { return null; },
    setAttribute() {},
    addEventListener() {},
    focus() {},
    select() {},
    setSelectionRange() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    appendChild() {},
    remove() {}
  };
}

const elementIds = [
  'sd-crop-stage', 'sd-crop-text-highlight-layer', 'sd-crop-text-drag',
  'sd-crop-text-mode', 'sd-crop-text-mode-target', 'sd-crop-text-mode-placement',
  'sd-crop-text-mode-placement-field', 'sd-crop-text-mode-clear',
  'sd-crop-text-mode-hint', 'sd-crop-text-mode-status', 'sd-crop-text-target',
  'sd-crop-content-editor', 'sd-crop-edit-inside', 'sd-crop-edit-caption',
  'sd-crop-edit-caption-placement', 'sd-crop-edit-above', 'sd-crop-edit-below',
  'sd-crop-related-text-list', 'sd-crop-related-groups', 'sd-crop-text-lines',
  'sd-crop-status', 'sd-crop-read-status', 'sd-crop-preview', 'sd-crop-save'
];
const elements = {};
for (const id of elementIds) elements[id] = makeElement(id);
elements['sd-crop-content-editor'].hidden = true;

const imageModeButton = makeElement('image-mode-button');
imageModeButton.getAttribute = (name) => (name === 'data-crop-mode' ? 'image' : null);
const textModeButton = makeElement('text-mode-button');
textModeButton.getAttribute = (name) => (name === 'data-crop-mode' ? 'text' : null);
const modeButtons = [imageModeButton, textModeButton];

const documentStub = {
  getElementById(id) { return elements[id] || null; },
  querySelectorAll(selector) {
    if (selector === '[data-crop-mode]' || selector === '#sd-crop-root [data-crop-mode]') return modeButtons;
    return [];
  },
  createElement() { return makeElement(''); },
  addEventListener() {}
};

const context = {
  console,
  document: documentStub,
  window: {
    addEventListener() {},
    removeEventListener() {}
  },
  tool: {
    getValue() { return null; },
    onReady() {},
    onValueChange() {},
    notify() {}
  },
  setInterval() { return 0; },
  clearInterval() {},
  setTimeout(fn) { fn(); return 0; },
  clearTimeout() {}
};
vm.createContext(context);
vm.runInContext(source, context);

context.studioCropState = {
  pageCanvas: { width: 1000, height: 1000 },
  pageLines: [
    { text: 'Alpha line', left: 100, right: 300, top: 100, bottom: 120, height: 20 },
    { text: 'Beta line', left: 100, right: 280, top: 130, bottom: 150, height: 20 },
    { text: 'Gamma line', left: 600, right: 800, top: 500, bottom: 520, height: 20 },
    { text: 'Inside line', left: 150, right: 250, top: 450, bottom: 470, height: 20 }
  ],
  selection: { x: 0.1, y: 0.4, width: 0.2, height: 0.2 },
  selectionMode: 'image',
  textSelectionRect: null,
  textSelectedLineIndexes: [],
  textTarget: 'above',
  textPlacement: 'auto',
  selectionTextBlocks: [],
  selectionTextSource: '',
  selectionEditedContent: null,
  dragMode: '',
  dragAnchor: null,
  busy: false,
  saving: false,
  pageNumber: 1,
  pageTotal: 1,
  pageRenderSize: 1200,
  zoom: 'fit-width'
};

let failures = 0;
function check(name, actual, expected) {
  const actualJson = JSON.stringify(actual);
  const expectedJson = JSON.stringify(expected);
  if (actualJson !== expectedJson) {
    failures++;
    console.error('FAIL', name, '\n  expected:', expectedJson, '\n  actual:  ', actualJson);
  } else {
    console.log('PASS', name);
  }
}

const rectIndexes = context.studioCropTextLineIndexesInRect({ x: 0.05, y: 0.09, width: 0.3, height: 0.07 });
check('rect selects the two top lines', rectIndexes, [0, 1]);
check('click picks the line under the pointer', context.studioCropTextLineIndexAtPoint({ x: 0.2, y: 0.11 }), 0);
check('selected text is sorted by page position', context.studioCropSelectedTextFromLineIndexes([1, 0]), 'Alpha line Beta line');

context.setStudioCropSelectionMode('text');
check('text mode is active', context.studioCropState.selectionMode, 'text');
check('text mode bar is visible', elements['sd-crop-text-mode'].hidden, false);
check('text mode button is pressed', textModeButton.classList.contains('is-active'), true);
check('text mode stage class is set', elements['sd-crop-stage'].classList.contains('is-text-mode'), true);

context.applyStudioCropSelectedPageText([0, 1]);
check('above field receives the selected text', elements['sd-crop-edit-above'].value, 'Alpha line Beta line');
check('editor state is captured immediately', context.studioCropState.selectionEditedContent.contextBefore, 'Alpha line Beta line');
check('editor source is manual', context.studioCropState.selectionTextSource, 'manual');

elements['sd-crop-edit-above'].value = 'Manual edit on the open editor';
check('capture reads unsaved editor values', context.captureStudioCropContentEditorState(), true);
check('captured unsaved value is stored', context.studioCropState.selectionEditedContent.contextBefore, 'Manual edit on the open editor');

context.studioCropState.textTarget = 'caption';
context.applyStudioCropSelectedPageText([2]);
check('caption field receives text when targeted', elements['sd-crop-edit-caption'].value, 'Gamma line');
check('inside text remains detected', elements['sd-crop-edit-inside'].value, 'Inside line');

context.clearStudioCropTextSelection();
check('clear removes selected line indexes', context.studioCropState.textSelectedLineIndexes, []);
check('clear does not remove appended field values', elements['sd-crop-edit-above'].value, 'Manual edit on the open editor');

context.setStudioCropSelectionMode('image');
check('image mode is active again', context.studioCropState.selectionMode, 'image');
check('text mode bar is hidden', elements['sd-crop-text-mode'].hidden, true);
check('text mode stage class is removed', elements['sd-crop-stage'].classList.contains('is-text-mode'), false);

if (failures) {
  console.error('\n' + failures + ' crop-mode check(s) failed');
  process.exit(1);
}
console.log('\nAll crop-mode checks passed');
