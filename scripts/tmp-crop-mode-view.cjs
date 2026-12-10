/* Temporary visual fixture generator for the crop tool's text-selection mode. */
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
  .replace('id="sd-crop-text-mode" hidden', 'id="sd-crop-text-mode"')
  .replace('<option value="extra">Extra text around the image</option>', '<option value="extra" selected>Extra text around the image</option>')
  .replace('id="sd-crop-text-mode-placement-field" for="sd-crop-text-mode-placement" hidden', 'id="sd-crop-text-mode-placement-field" for="sd-crop-text-mode-placement"')
  .replace('data-crop-mode="image" aria-pressed="true"', 'data-crop-mode="image" aria-pressed="false"')
  .replace('class="sd-crop-mode-btn is-active" data-crop-mode="image"', 'class="sd-crop-mode-btn" data-crop-mode="image"')
  .replace('class="sd-crop-mode-btn" data-crop-mode="text" aria-pressed="false"', 'class="sd-crop-mode-btn is-active" data-crop-mode="text" aria-pressed="true"')
  .replace('id="sd-crop-text-mode-hint">Select the picture area first, then drag over the words you want to attach.', 'id="sd-crop-text-mode-hint">Drag over the words on the page. They will be added to Extra text around the image (Right).')
  .replace('id="sd-crop-text-mode-status"></div>', 'id="sd-crop-text-mode-status">✅ Added 3 lines to Extra text around the image (Right).</div>')
  .replace('id="sd-crop-text-mode-clear" disabled', 'id="sd-crop-text-mode-clear"');

const pageMarkup = `
<div class="sd-crop-stage is-text-mode" id="sd-crop-stage" style="width:640px;height:780px;">
  <div class="sd-crop-page" style="width:640px;height:780px;box-sizing:border-box;padding:42px 52px;background:#fff;font-family:Georgia,serif;color:#111;position:relative;">
    <div style="font-size:12px;letter-spacing:.12em;color:#64748b;">CHAPTER 4 · FRACTIONS</div>
    <h2 style="font-size:28px;line-height:1.2;margin:10px 0 16px;">Comparing fractions with the same denominator</h2>
    <p style="font-size:16px;line-height:1.55;margin:0 0 12px;">When two fractions have the same denominator, the numerator tells you how many equal parts are taken.</p>
    <p style="font-size:16px;line-height:1.55;margin:0 0 22px;">The fraction with the larger numerator is the larger fraction.</p>
    <div style="height:230px;border:1px solid #cbd5e1;border-radius:10px;background:linear-gradient(135deg,#eff6ff,#e0f2fe);display:flex;align-items:center;justify-content:center;font-family:system-ui;font-size:18px;color:#1d4ed8;">picture area &nbsp;3/4 &gt; 1/4</div>
    <p style="font-size:16px;line-height:1.55;margin:24px 0 0;">So 3/4 is greater than 1/4 because both fractions refer to the same whole.</p>
    <p style="font-size:14px;line-height:1.5;margin:10px 0 0;color:#475569;">Figure 4.2 - Shade the same number of parts, then compare the numerators.</p>
  </div>
  <div class="sd-crop-selection" style="left:10%;top:33%;width:80%;height:32%;"></div>
  <div class="sd-crop-text-highlight-layer" id="sd-crop-text-highlight-layer">
    <div class="sd-crop-text-line-highlight" style="left:10%;top:7%;width:78%;height:4.2%"></div>
    <div class="sd-crop-text-line-highlight" style="left:10%;top:18%;width:72%;height:2.8%"></div>
    <div class="sd-crop-text-line-highlight" style="left:10%;top:74%;width:76%;height:2.8%"></div>
  </div>
  <div class="sd-crop-text-drag" id="sd-crop-text-drag" style="left:8%;top:5%;width:82%;height:11%;"></div>
</div>`;

cropHtml = cropHtml.replace('<div class="sd-crop-stage" id="sd-crop-stage"><div class="sd-crop-empty" id="sd-crop-empty">Reading the document…</div></div>', pageMarkup);

const fixture = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Crop tool text mode fixture</title>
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
  function box(selector) {
    var element = document.querySelector(selector);
    if (!element) return null;
    var rect = element.getBoundingClientRect();
    return { left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width), clientWidth: element.clientWidth, scrollWidth: element.scrollWidth };
  }
  document.body.setAttribute('data-debug', JSON.stringify({
    innerWidth: window.innerWidth,
    documentScrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    modal: box('.sd-crop-modal'),
    root: box('#sd-crop-root'),
    toolbar: box('.sd-crop-toolbar'),
    modeGroup: box('.sd-crop-mode-group'),
    modeSwitch: box('.sd-crop-mode-switch'),
    modeBar: box('#sd-crop-text-mode'),
    targetLabel: box('label[for="sd-crop-text-mode-target"]'),
    targetSelect: box('#sd-crop-text-mode-target'),
    main: box('.sd-crop-main'),
    stageWrap: box('.sd-crop-stage-wrap'),
    stage: box('#sd-crop-stage'),
    side: box('.sd-crop-side')
  }));
}, 200);
</script>
</body>
</html>`;

const outputPath = path.join(toolRoot, 'app', 'tmp-crop-mode-view.html');
fs.writeFileSync(outputPath, fixture, 'utf8');
console.log(outputPath);
