/* Temporary harness for the simplified crop form and word-level selection. */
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
    open: false,
    className: '',
    style: {},
    children: [],
    classList: makeClassList(),
    tagName: 'INPUT',
    width: 1,
    height: 1,
    getAttribute() { return null; },
    setAttribute() {},
    addEventListener() {},
    focus() {},
    select() {},
    setSelectionRange() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    insertBefore(node) { this.children.push(node); },
    appendChild() {},
    remove() {},
    getContext() { return { fillRect() {}, drawImage() {} }; }
  };
}

const elementIds = [
  'sd-crop-stage', 'sd-crop-text-highlight-layer', 'sd-crop-text-drag',
  'sd-crop-text-controls', 'sd-crop-text-card', 'sd-crop-selected-text', 'sd-crop-selected-meta',
  'sd-crop-add-selected', 'sd-crop-text-mode-target', 'sd-crop-text-mode-placement',
  'sd-crop-text-mode-placement-field', 'sd-crop-text-mode-clear', 'sd-crop-text-mode-hint',
  'sd-crop-text-mode-status', 'sd-crop-content-editor', 'sd-crop-edit-above',
  'sd-crop-edit-inside', 'sd-crop-edit-caption', 'sd-crop-edit-caption-placement',
  'sd-crop-edit-below', 'sd-crop-related-text-list', 'sd-crop-read-text',
  'sd-crop-read-status', 'sd-crop-status', 'sd-crop-preview', 'sd-crop-save', 'sd-crop-info',
  'sd-crop-flow-grid', 'sd-crop-flow-above', 'sd-crop-flow-below', 'sd-crop-flow-meta',
  'sd-crop-flow-inside', 'sd-crop-flow-page-chip', 'sd-crop-form-card', 'sd-crop-editor-title'
];
const elements = {};
for (const id of elementIds) elements[id] = makeElement(id);

// Document-flow stubs: the preview reads these nodes like the real DOM.
const flowAboveText = makeElement('flow-above-text');
elements['sd-crop-flow-above'].querySelector = (selector) =>
  (selector === '.sd-crop-flow-prose-text' ? flowAboveText : null);
const flowBelowText = makeElement('flow-below-text');
elements['sd-crop-flow-below'].querySelector = (selector) =>
  (selector === '.sd-crop-flow-prose-text' ? flowBelowText : null);
const flowImageCell = makeElement('flow-image-cell');
const flowGrid = elements['sd-crop-flow-grid'];
// The preview removes stale cells through parentNode.removeChild.
flowGrid.insertBefore = function(node) {
  node.parentNode = {
    removeChild(child) {
      const childIndex = flowGrid.children.indexOf(child);
      if (childIndex >= 0) flowGrid.children.splice(childIndex, 1);
    }
  };
  flowGrid.children.push(node);
};
flowGrid.querySelector = (selector) => (selector === '.sd-image-compose-image' ? flowImageCell : null);
flowGrid.querySelectorAll = (selector) =>
  (selector === '.sd-image-compose-cell' ? flowGrid.children.slice() : []
  node.parentNode = {
    removeChild(child) {
      const childIndex = flowGrid.children.indexOf(child);
      if (childIndex >= 0) flowGrid.children.splice(childIndex, 1);
    }
  };
  flowGrid.children.push(node);
};
flowGrid.querySelector = (selector) => (selector === '.sd-image-compose-image' ? flowImageCell : null);
flowGrid.querySelectorAll = (selector) =>
  (selector === '.sd-image-compose-cell' ? flowGrid.children.slice() : []
  node.parentNode = {
    removeChild(child) {
      const childIndex = flowGrid.children.indexOf(child);
      if (childIndex >= 0) flowGrid.children.splice(childIndex, 1);
    }
  };
  flowGrid.children.push(node);
};
flowGrid.querySelector = (selector) => (selector === '.sd-image-compose-image' ? flowImageCell : null);
flowGrid.querySelectorAll = (selector) =>
  (selector === '.sd-image-compose-cell' ? flowGrid.children.slice() : []
  node.parentNode = {
    removeChild(child) {
      const childIndex = flowGrid.children.indexOf(child);
      if (childIndex >= 0) flowGrid.children.splice(childIndex, 1);
    }
  };
  flowGrid.children.push(node);
};
flowGrid.querySelector = (selector) =>
  (selector === '.sd-image-compose-image' ? flowImageCell : null);
flowGrid.querySelectorAll = (selector) =>
  (selector === '.sd-image-compose-cell' ? flowGrid.children.slice() : []
  node.parentNode = {
    removeChild(child) {
      const childIndex = flowGrid.children.indexOf(child);
      if (childIndex >= 0) flowGrid.children.splice(childIndex, 1);
    }
  };
  flowGrid.children.push(node);
};
flowGrid.querySelector = (selector) =>
  (selector === '.sd-image-compose-image' ? flowImageCell : null);
flowGrid.querySelectorAll = (selector) =>
  (selector === '.sd-image-compose-cell' ? flowGrid.children.slice() : []);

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
  window: { addEventListener() {}, removeEventListener() {} },
  tool: { getValue() { return null; }, onReady() {}, onValueChange() {}, notify() {} },
  setInterval() { return 0; },
  clearInterval() {},
  setTimeout(fn) { fn(); return 0; },
  clearTimeout() {}
};
vm.createContext(context);
vm.runInContext(source, context);

const pageWords = [
  { text: 'Above', left: 100, right: 200, top: 100, bottom: 120, height: 20 },
  { text: 'Bottom', left: 100, right: 180, top: 700, bottom: 720, height: 20 },
  { text: 'left', left: 190, right: 230, top: 700, bottom: 720, height: 20 },
  { text: 'caption', left: 240, right: 330, top: 700, bottom: 720, height: 20 },
  { text: 'Bottom', left: 600, right: 680, top: 700, bottom: 720, height: 20 },
  { text: 'right', left: 690, right: 730, top: 700, bottom: 720, height: 20 },
  { text: 'caption', left: 740, right: 830, top: 700, bottom: 720, height: 20 }
];

context.studioCropState = {
  pageCanvas: { width: 1000, height: 1000 },
  pageLines: [
    { text: 'Inside line', left: 150, right: 250, top: 450, bottom: 470, height: 20 }
  ],
  pageWords: pageWords,
  selection: { x: 0.1, y: 0.4, width: 0.2, height: 0.2 },
  selectionMode: 'image',
  textSelectionRect: null,
  textSelectedWordIndexes: [],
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

const leftIndexes = context.studioCropTextWordIndexesInRect({ x: 0.09, y: 0.69, width: 0.25, height: 0.04 });
check('left selection picks only the left caption words', leftIndexes, [1, 2, 3]);
const rightIndexes = context.studioCropTextWordIndexesInRect({ x: 0.59, y: 0.69, width: 0.25, height: 0.04 });
check('right selection picks only the right caption words', rightIndexes, [4, 5, 6]);
check('left caption words join correctly', context.studioCropSelectedTextFromWordIndexes(leftIndexes), 'Bottom left caption');
check('right caption words join correctly', context.studioCropSelectedTextFromWordIndexes(rightIndexes), 'Bottom right caption');
check('click picks one word', context.studioCropTextWordIndexAtPoint({ x: 0.15, y: 0.71 }), 1);

context.setStudioCropSelectionMode('text');
check('text mode is active', context.studioCropState.selectionMode, 'text');
check('text controls are visible', elements['sd-crop-text-controls'].hidden, false);
check('text card is highlighted', elements['sd-crop-text-card'].classList.contains('is-active'), true);
check('add button is disabled before selection', elements['sd-crop-add-selected'].disabled, true);

context.studioCropState.textSelectedWordIndexes = leftIndexes;
context.renderStudioCropTextSelection();
check('selected preview shows the exact words', elements['sd-crop-selected-text'].textContent, 'Bottom left caption');
check('selected count shows three words', elements['sd-crop-selected-meta'].textContent, '3 words selected');
check('add button is enabled after selection', elements['sd-crop-add-selected'].disabled, false);
check('clear button is enabled after selection', elements['sd-crop-text-mode-clear'].disabled, false);

const addedMessage = context.applyStudioCropSelectedPageText(leftIndexes);
check('apply returns a confirmation', addedMessage.indexOf('Added 3 words') !== -1, true);
check('above field receives only the left caption', elements['sd-crop-edit-above'].value, 'Bottom left caption');
check('form state is captured', context.studioCropState.selectionEditedContent.contextBefore, 'Bottom left caption');

context.clearStudioCropTextSelection(true);
check('clear removes selected words', context.studioCropState.textSelectedWordIndexes, []);
check('clear keeps appended field text', elements['sd-crop-edit-above'].value, 'Bottom left caption');

context.setStudioCropSelectionMode('image');
check('image mode is active again', context.studioCropState.selectionMode, 'image');
check('text controls are hidden in image mode', elements['sd-crop-text-controls'].hidden, true);
check('text card is not highlighted in image mode', elements['sd-crop-text-card'].classList.contains('is-active'), false);

/* ── Document-flow result preview ── */
check('crop markup builds the document-flow preview', source.indexOf('sd-crop-doc-flow') !== -1, true);
check('crop markup keeps every editor field',
  ['sd-crop-edit-above', 'sd-crop-edit-inside', 'sd-crop-edit-caption', 'sd-crop-edit-below']
    .every((id) => source.indexOf('id="' + id + '"') !== -1), true);
check('flow above block shows the appended text', flowAboveText.textContent, 'Bottom left caption');
check('flow above is not empty after the append', elements['sd-crop-flow-above'].classList.contains('is-empty'), false);
check('flow below keeps its empty hint', flowBelowText.textContent, 'No text below - click to add');
check('flow meta shows the page and crop size',
  elements['sd-crop-flow-meta'].textContent.indexOf('Page 1 · crop 200 × 200 px') === 0, true);
check('flow meta names the edited source',
  elements['sd-crop-flow-meta'].textContent.indexOf('edited by hand') !== -1, true);
check('flow page chip shows the page', elements['sd-crop-flow-page-chip'].textContent, 'Page 1');

// A caption with a manual placement must appear in its real cell.
elements['sd-crop-edit-caption'].value = 'Bottom right caption';
elements['sd-crop-edit-caption-placement'].value = 'bottom-right';
context.captureStudioCropContentEditorState();
check('flow renders one positioned text', elements['sd-crop-flow-grid'].children.length, 1);
check('caption lands in the bottom-right cell',
  elements['sd-crop-flow-grid'].children[0].className.indexOf('is-bottom-right') !== -1, true);
check('caption text is in that cell',
  elements['sd-crop-flow-grid'].children[0].innerHTML.indexOf('Bottom right caption') !== -1, true);
check('caption cell carries its placement label',
  elements['sd-crop-flow-grid'].children[0].innerHTML.indexOf('Bottom right') !== -1, true);

// One extra text placed left-center must get its own cell.
const extraRow = makeElement('extra-row');
const extraText = makeElement('extra-text');
extraText.value = 'or';
const extraPlacement = makeElement('extra-placement');
extraPlacement.value = 'left-center';
extraRow.querySelector = (selector) => {
  if (selector === '[data-sd-related-text]') return extraText;
  if (selector === '[data-sd-related-placement]') return extraPlacement;
  return null;
};
elements['sd-crop-related-text-list'].querySelectorAll = (selector) =>
  (selector === '[data-sd-related-row]' ? [extraRow] : []);
context.captureStudioCropContentEditorState();
check('flow renders caption and extra text', elements['sd-crop-flow-grid'].children.length, 2);
check('extra text lands in the left-center cell',
  elements['sd-crop-flow-grid'].children.some((cell) => cell.className.indexOf('is-left-center') !== -1 &&
    cell.innerHTML.indexOf('>or<') !== -1), true);
check('inside button counts the stored blocks', elements['sd-crop-flow-inside'].textContent, '+ Text inside the picture');

// The real Clear action drops the picture area first, then empties the form.
elements['sd-crop-related-text-list'].querySelectorAll = () => [];
context.studioCropState.selection = null;
context.clearStudioCropContentEditorFields();
check('clearing the area empties the flow', elements['sd-crop-flow-grid'].children.length, 0);
check('clearing the area resets the meta line',
  elements['sd-crop-flow-meta'].textContent, 'Draw the picture area on the page to see the result here.');

if (failures) {
  console.error('\n' + failures + ' crop-form check(s) failed');
  process.exit(1);
}
console.log('\nAll crop-form checks passed');
