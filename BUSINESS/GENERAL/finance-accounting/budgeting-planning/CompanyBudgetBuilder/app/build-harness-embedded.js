// ── BUILD: embedded HTML for the test harness ──────────────────────────────
// test-harness.html carries a copy of CompanyBudgetBuilder.html so the harness
// also works from file:// where fetch() is unavailable. Edit CompanyBudgetBuilder.html,
// then run:  node app/build-harness-embedded.js
const fs = require('fs');
const path = require('path');

const appDirectory = __dirname;
const htmlPath = path.join(appDirectory, 'CompanyBudgetBuilder.html');
const harnessPath = path.join(appDirectory, 'test-harness.html');
const startTag = '<script type="text/template" id="cbb-html-template">';

const html = fs.readFileSync(htmlPath, 'utf8').replace(/\r\n/g, '\n');
let harness = fs.readFileSync(harnessPath, 'utf8');

const startIndex = harness.indexOf(startTag);
if (startIndex === -1) {
  console.error('Embedded HTML start tag not found in test-harness.html');
  process.exit(1);
}
const endIndex = harness.indexOf('</script>', startIndex + startTag.length);
if (endIndex === -1) {
  console.error('Embedded HTML closing tag not found in test-harness.html');
  process.exit(1);
}

const before = harness.slice(0, startIndex + startTag.length);
const after = harness.slice(endIndex);
harness = before + '\n' + html + (html.endsWith('\n') ? '' : '\n') + after;
fs.writeFileSync(harnessPath, harness, 'utf8');
console.log('Embedded HTML refreshed in test-harness.html');
