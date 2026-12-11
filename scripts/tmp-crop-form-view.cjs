/* Temporary visual fixture for the simplified crop form. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const toolRoot = path.join(__dirname, '..', 'BUSINESS', 'VERTICAL', 'education-training', 'tutoring-test-prep', 'CurriculumBuilder');
const source = fs.readFileSync(path.join(toolRoot, 'app', 'CurriculumBuilder.js'), 'utf8');
const context = {
  console,
  document: {
    getElementById() { return null; },
    querySelectorAll() { return []; },
    createElement() { return {}; },
    addEventListener() {}
  },
  window: { addEventListener() {}, removeEventListener() {} },
  tool: { getValue() { return null; }, onReady() {}, onValueChange() {}, notify() {} },
  setInterval() { return 0; },
  clearInterval() {},
  setTimeout(fn) { fn(); return 0; },
  clearTimeout() {}
};
vm.createContext(context);
vm.runInContext(source, context);

let cropHtml = context.buildStudioCropToolHtml();
cropHtml = cropHtml
  .replace('id="sd-crop-text-controls" hidden', 'id="sd-crop-text-controls"')
  .replace('class="sd-crop-side-block" id="sd-crop-text-card"', 'class="sd-crop-side-block is-active" id="sd-crop-text-card"')
  .replace('class="sd-crop-selected-text is-empty" id="sd-crop-selected-text">Drag over the exact words on the page.', 'class="sd-crop-selected-text" id="sd-crop-selected-text">Bottom left caption')
  .replace('<div class="sd-crop-selected-meta" id="sd-crop-selected-meta"></div>', '<div class="sd-crop-selected-meta" id="sd-crop-selected-meta">3 words selected</div>')
  .replace('id="sd-crop-add-selected" disabled', 'id="sd-crop-add-selected"')
  .replace('id="sd-crop-text-mode-clear" disabled', 'id="sd-crop-text-mode-clear"')
  .replace('<option value="above">Text above the picture</option>', '<option value="extra" selected>Extra text around the picture</option>')
  .replace('id="sd-crop-text-mode-placement-field" for="sd-crop-text-mode-placement" hidden', 'id="sd-crop-text-mode-placement-field" for="sd-crop-text-mode-placement"')
  .replace('id="sd-crop-edit-above" rows="2"></textarea>', 'id="sd-crop-edit-above" rows="2">The shaded parts show how many equal pieces are taken.</textarea>')
  .replace('id="sd-crop-edit-inside" rows="3" placeholder="First text block&#10;&#10;Second text block"></textarea>', 'id="sd-crop-edit-inside" rows="3" placeholder="First text block&#10;&#10;Second text block">3/4 is greater than 1/4.</textarea>')
  .replace('id="sd-crop-edit-caption" maxlength="300" placeholder="The main line that belongs to the figure">', 'id="sd-crop-edit-caption" maxlength="300" placeholder="The main line that belongs to the figure" value="Figure 4.2 - Compare the numerators.">')
  .replace('id="sd-crop-edit-below" rows="2"></textarea>', 'id="sd-crop-edit-below" rows="2">The same whole is divided into four equal parts.</textarea>')
  .replace('id="sd-crop-save" disabled', 'id="sd-crop-save"');

const pageMarkup = `
<div class="sd-crop-stage is-text-mode" id="sd-crop-stage" style="width:640px;height:780px;">
  <div class="sd-crop-page" style="width:640px;height:780px;box-sizing:border-box;padding:42px 52px;background:#fff;font-family:Georgia,serif;color:#111;position:relative;">
    <div style="font-size:12px;letter-spacing:.12em;color:#64748b;">CHAPTER 4 · FRACTIONS</div>
    <h2 style="font-size:28px;line-height:1.2;margin:10px 0 16px;">Comparing fractions with the same denominator</h2>
    <p style="font-size:16px;line-height:1.55;margin:0 0 12px;">When two fractions have the same denominator, the numerator tells you how many equal parts are taken.</p>
    <p style="font-size:16px;line-height:1.55;margin:0 0 22px;">The fraction with the larger numerator is the larger fraction.</p>
    <div style="height:230px;border:1px solid #cbd5e1;border-radius:10px;background:linear-gradient(135deg,#eff6ff,#e0f2fe);display:flex;align-items:center;justify-content:center;font-family:system-ui;font-size:18px;color:#1d4ed8;">picture area &nbsp;3/4 &gt; 1/4</div>
    <p style="font-size:16px;line-height:1.55;margin:24px 0 0;">So 3/4 is greater than 1/4 because both fractions refer to the same whole.</p>
    <div style="display:flex;justify-content:space-between;gap:30px;margin-top:12px;font-size:14px;color:#475569;">
      <span>Bottom left caption</span>
      <span>Bottom right caption</span>
    </div>
  </div>
  <div class="sd-crop-selection" style="left:10%;top:33%;width:80%;height:32%;"></div>
  <div class="sd-crop-text-highlight-layer" id="sd-crop-text-highlight-layer">
    <div class="sd-crop-text-word-highlight" style="left:6.2%;top:84%;width:12%;height:2.8%"></div>
    <div class="sd-crop-text-word-highlight" style="left:19%;top:84%;width:7%;height:2.8%"></div>
    <div class="sd-crop-text-word-highlight" style="left:27%;top:84%;width:11%;height:2.8%"></div>
  </div>
  <div class="sd-crop-text-drag" id="sd-crop-text-drag" style="left:5.5%;top:82.8%;width:34%;height:5.2%;"></div>
</div>`;

cropHtml = cropHtml.replace('<div class="sd-crop-stage" id="sd-crop-stage"><div class="sd-crop-empty" id="sd-crop-empty">Reading the document…</div></div>', pageMarkup);

const fixture = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Crop form fixture</title>
<link rel="stylesheet" href="CurriculumBuilder.css">
<style>
  html, body { margin: 0; min-height: 100%; background: #dce4ee; }
  .modal-overlay { display: flex; align-items: center; justify-content: center; min-height: 100vh; padding: 16px; box-sizing: border-box; }
  @media (max-width: 860px) { .modal-overlay { padding: 0; } }
</style>
</head>
<body>
<div class="modal-overlay">
  <div class="sd-modal sd-crop-modal">
    <div class="sd-modal-header"><h3>✂️ Crop a picture from the document</h3><button class="btn-icon modal-close" type="button">✕</button></div>
    <div class="sd-modal-body">
      ${cropHtml}
    </div>
  </div>
</div>
<script>
setTimeout(function() {
  var side = document.querySelector('.sd-crop-side');
  if (side) {
    side.scrollTop = 430;
    document.body.setAttribute('data-side', JSON.stringify({
      scrollHeight: side.scrollHeight,
      clientHeight: side.clientHeight,
      scrollTop: side.scrollTop,
      overflowY: getComputedStyle(side).overflowY
    }));
  }
}, 100);
</script>
</body>
</html>`;

const outputPath = path.join(toolRoot, 'app', 'tmp-crop-form-view.html');
fs.writeFileSync(outputPath, fixture, 'utf8');
console.log(outputPath);
