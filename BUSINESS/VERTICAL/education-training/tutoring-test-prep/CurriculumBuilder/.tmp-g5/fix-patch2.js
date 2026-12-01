/* Repair the broken block in patch.js: one emoji was mangled by the editor,
   so that anchor never matches. Replace it with a range-based patch. */
const fs = require('fs');
const path = require('path');

const PATCH_FILE = path.join(__dirname, 'patch.js');
const CRLF = String.fromCharCode(13) + String.fromCharCode(10);
const LF = String.fromCharCode(10);
const DASH = String.fromCharCode(0x2500);

let patchText = fs.readFileSync(PATCH_FILE, 'utf8');
const fileEnd = patchText.indexOf(CRLF) !== -1 ? CRLF : LF;

const startMarker = "applyJs('referenceDocDisplayLabel', ";
const endMarker = '/* ' + DASH.repeat(25) + ' 9. HTML';

const startIndex = patchText.indexOf(startMarker);
if (startIndex === -1) throw new Error('the broken block start was not found');
const endIndex = patchText.indexOf(endMarker, startIndex);
if (endIndex === -1) throw new Error('the broken block end was not found');

const replacementLines = [
  "/* " + DASH.repeat(25) + " 8. shared source label " + DASH.repeat(22) + " */",
  "applyJsRange('referenceDocDisplayLabel',",
  "  'function referenceDocDisplayLabel(referenceEntry) {',",
  "  \"return displayLabel + (referenceEntry.name || 'Reference extract');\" + CRLF + '}',",
  "  `function referenceDocDisplayLabel(referenceEntry) {",
  "  var sourceLabel = referenceEntrySourceLabel(referenceEntry);",
  "  var partName = referenceEntry.name || 'Reference extract';",
  "  return (sourceLabel ? sourceLabel + ' \\u00b7 ' : '\\uD83D\\uDCCE ') + partName;",
  "}",
  "",
  "/** \"\\uD83D\\uDCCE Manual 2026 \\u00b7 Part #2\" - the library document and part behind a",
  " *  lesson reference entry ('' when that library document is gone) */",
  "function referenceEntrySourceLabel(referenceEntry) {",
  "  if (!referenceEntry) return '';",
  "  var libraryEntry = referenceEntry.libraryId ? findMainDocumentById(referenceEntry.libraryId) : null;",
  "  var sourcePieces = [];",
  "  var partNumber = 0;",
  "  if (libraryEntry) {",
  "    if (libraryEntry.name) sourcePieces.push(libraryEntry.name);",
  "    var numberByPartId = referencePartNumberMap(libraryEntry);",
  "    if (referenceEntry.partId && numberByPartId[referenceEntry.partId]) partNumber = numberByPartId[referenceEntry.partId];",
  "    if (!partNumber && referenceEntry.url) {",
  "      var orderedParts = referenceOrderedParts(libraryEntry);",
  "      for (var partIndex = 0; partIndex < orderedParts.length; partIndex++) {",
  "        if (orderedParts[partIndex] && orderedParts[partIndex].url === referenceEntry.url) { partNumber = partIndex + 1; break; }",
  "      }",
  "    }",
  "  }",
  "  if (partNumber) sourcePieces.push('Part #' + partNumber);",
  "  if (!sourcePieces.length) return '';",
  "  return '\\uD83D\\uDCCE ' + sourcePieces.join(' \\u00b7 ');",
  "}`);",
  "",
  ""
];

patchText = patchText.slice(0, startIndex) + replacementLines.join(fileEnd) + patchText.slice(endIndex);

/* replaceRange must tolerate CRLF / LF anchors end-to-end. */
const bodyPattern = /  const endIndex = sourceText\.indexOf\(endText, startIndex\);\r?\n  if \(endIndex === -1\) throw new Error\('\[\' \+ patchName \+ '\] the end anchor was not found'\);|  const endIndex = sourceText\.indexOf\(endText, startIndex\);\r?\n  if \(endIndex === -1\) throw new Error\('\[' \+ patchName \+ '\] the end anchor was not found'\);/;
const newBodyLines = [
  "  let endIndex = -1;",
  "  let endLength = 0;",
  "  const endCandidates = [endText, endText.split(LF).join(CRLF), endText.split(CRLF).join(LF)];",
  "  for (const endCandidate of endCandidates) {",
  "    const candidateIndex = sourceText.indexOf(endCandidate, startIndex);",
  "    if (candidateIndex !== -1) { endIndex = candidateIndex; endLength = endCandidate.length; break; }",
  "  }",
  "  if (endIndex === -1) throw new Error('[' + patchName + '] the end anchor was not found');"
];
const foundBody = patchText.match(bodyPattern);
if (!foundBody) throw new Error('the replaceRange body was not found');
patchText = patchText.replace(bodyPattern, function() { return newBodyLines.join(fileEnd); });

const oldTailLine = '  return sourceText.slice(0, startIndex) + replacement + sourceText.slice(endIndex + endText.length);';
if (patchText.indexOf(oldTailLine) === -1) throw new Error('the replaceRange tail was not found');
patchText = patchText.replace(oldTailLine, '  return sourceText.slice(0, startIndex) + replacement + sourceText.slice(endIndex + endLength);');

fs.writeFileSync(PATCH_FILE, patchText, 'utf8');
console.log('patch.js repaired');
