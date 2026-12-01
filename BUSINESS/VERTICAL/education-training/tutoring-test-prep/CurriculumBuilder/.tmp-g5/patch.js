/* Patch: auto-save on Save Lesson + major events, and Our Documents rows that
   show OUR generated document (title, 👁 preview of the HTML, AI switch). */
const fs = require('fs');
const path = require('path');

const APP_DIR = path.join(__dirname, '..', 'app');
const JS_FILE = path.join(APP_DIR, 'CurriculumBuilder.js');
const HTML_FILE = path.join(APP_DIR, 'CurriculumBuilder.html');
const CSS_FILE = path.join(APP_DIR, 'CurriculumBuilder.css');

const CRLF = String.fromCharCode(13) + String.fromCharCode(10);
const LF = String.fromCharCode(10);

function readText(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

/** Replace exactly one occurrence; tolerates a CRLF / LF mismatch. */
function replaceOnce(sourceText, patchName, oldText, newText) {
  const candidates = [oldText, oldText.split(LF).join(CRLF), oldText.split(CRLF).join(LF)];
  for (const candidate of candidates) {
    const firstIndex = sourceText.indexOf(candidate);
    if (firstIndex === -1) continue;
    if (sourceText.indexOf(candidate, firstIndex + 1) !== -1) {
      throw new Error('[' + patchName + '] the anchor matches more than once');
    }
    const replacement = newText.split(LF).join(candidate.indexOf(CRLF) !== -1 ? CRLF : LF);
    return sourceText.slice(0, firstIndex) + replacement + sourceText.slice(firstIndex + candidate.length);
  }
  throw new Error('[' + patchName + '] the anchor was not found');
}

let jsSource = readText(JS_FILE);
let htmlSource = readText(HTML_FILE);
let cssSource = readText(CSS_FILE);
const patchLog = [];
function applyJs(patchName, oldText, newText) {
  jsSource = replaceOnce(jsSource, patchName, oldText, newText);
  patchLog.push(patchName);
}

/** Replace everything from startText up to (and including) endText. */
function replaceRange(sourceText, patchName, startText, endText, newText) {
  const lineEnd = sourceText.indexOf(CRLF) !== -1 ? CRLF : LF;
  const startIndex = sourceText.indexOf(startText);
  if (startIndex === -1) throw new Error('[' + patchName + '] the start anchor was not found');
  if (sourceText.indexOf(startText, startIndex + 1) !== -1) throw new Error('[' + patchName + '] the start anchor matches more than once');
  let endIndex = -1;
  let endLength = 0;
  const endCandidates = [endText, endText.split(LF).join(CRLF), endText.split(CRLF).join(LF)];
  for (const endCandidate of endCandidates) {
    const candidateIndex = sourceText.indexOf(endCandidate, startIndex);
    if (candidateIndex !== -1) { endIndex = candidateIndex; endLength = endCandidate.length; break; }
  }
  if (endIndex === -1) throw new Error('[' + patchName + '] the end anchor was not found');
  const replacement = newText.split(LF).join(lineEnd);
  return sourceText.slice(0, startIndex) + replacement + sourceText.slice(endIndex + endLength);
}

function applyJsRange(patchName, startText, endText, newText) {
  jsSource = replaceRange(jsSource, patchName, startText, endText, newText);
  patchLog.push(patchName);
}

/* ───────────────────────── 1. requestParentSave reports the result ────── */
applyJs('requestParentSave', `/** Ask the parent form to commit the record to Firestore now (if the CMS
 *  supports it via the allowRequestSave field setting). Silent otherwise. */
function requestParentSave() {
  try {
    if (typeof tool.requestSave === 'function') {
      tool.requestSave(function(err, ok) {
        if (err || !ok) {
          // One line per page load: the value is still staged and saved by the form.
          if (!window._requestSaveRejectedLogged) {
            window._requestSaveRejectedLogged = true;
            console.warn('[SAVE] the CMS did not accept the immediate save (' + (err || 'denied') +
              ') - allowRequestSave: yes is not enabled, so the staged value is saved with the form. Logged once.');
          }
        }
      });
    }
  } catch(e) {}
}`, `/** Ask the parent form to commit the record to Firestore now (if the CMS
 *  supports it via the allowRequestSave field setting). Silent otherwise.
 *  The optional doneCallback receives '' when the commit was dispatched, or a
 *  short reason when the CMS did not take it - callers that must tell the
 *  author (Save Lesson) pass a callback, everything else keeps the quiet default. */
function requestParentSave(doneCallback) {
  function reportCommitResult(commitErrorMessage) {
    if (typeof doneCallback !== 'function') return;
    try {
      doneCallback(commitErrorMessage || '');
    } catch (callbackError) {
      console.warn('[SAVE] the save-result callback failed:', callbackError);
    }
  }
  try {
    if (typeof tool.requestSave !== 'function') {
      reportCommitResult('this CMS does not expose requestSave');
      return;
    }
    tool.requestSave(function(err, ok) {
      if (err || !ok) {
        // One line per page load: the value is still staged and saved by the form.
        if (!window._requestSaveRejectedLogged) {
          window._requestSaveRejectedLogged = true;
          console.warn('[SAVE] the CMS did not accept the immediate save (' + (err || 'denied') +
            ') - allowRequestSave: yes is not enabled, so the staged value is saved with the form. Logged once.');
        }
        reportCommitResult(String(err || 'allowRequestSave is not enabled for this field'));
        return;
      }
      lastSaveRequestedAt = Date.now();
      reportCommitResult('');
    });
  } catch(e) {
    reportCommitResult(String((e && e.message) ? e.message : e));
  }
}`);

/* ───────────────────────── 2. commit helper after saveCurriculum ──────── */
applyJs('commitCurriculumToCmsNow', `  lastSaveRequestedAt = Date.now();
  requestParentSave();  // immediate Firestore commit when the CMS allows it
  // Re-render immediately (onValueChange may only fire for external changes)
  renderSections();
  if (callback) callback(null);
}`, `  lastSaveRequestedAt = Date.now();
  requestParentSave();  // immediate Firestore commit when the CMS allows it
  // Re-render immediately (onValueChange may only fire for external changes)
  renderSections();
  if (callback) callback(null);
}

/** Save-button path: write the tool value AND ask the CMS object to auto-save
 *  right away, then report the commit result. Closing a drawer must never be
 *  the reason a lesson is lost, so every explicit save uses this. */
function commitCurriculumToCmsNow(saveReason, doneCallback) {
  if (!writeCurriculumValueToCms(saveReason)) {
    if (typeof doneCallback === 'function') doneCallback('the curriculum value could not be written');
    return false;
  }
  lastSaveRequestedAt = Date.now();
  requestParentSave(doneCallback);
  // Re-render immediately (onValueChange may only fire for external changes)
  renderSections();
  return true;
}`);

/* ───────────────────────── 3. Save Lesson commits the CMS object ──────── */
applyJs('saveLessonFromEditor-no-docs', `    if (!canUseLessonDocs()) {
      saveCurriculum();
      tool.notify('⚠️ Lesson doc storage unavailable — lesson content stays in the main document.', 'warning');
      tool.notify(targetSectionId !== savedSectionId ? ('Lesson moved ✅') : 'Lesson saved! ✅', 'success');
      return;
    }`, `    if (!canUseLessonDocs()) {
      tool.notify('⚠️ Lesson doc storage unavailable — lesson content stays in the main document.', 'warning');
      commitCurriculumToCmsNow('lesson saved without lesson docs', function(commitErrorMessage) {
        reportLessonSaveResult(commitErrorMessage, targetSectionId !== savedSectionId, targetSection);
      });
      return;
    }`);

applyJs('saveLessonFromEditor-with-docs', `      saveCurriculum();
      if (targetSectionId !== savedSectionId) {
        tool.notify('Lesson moved to "' + ((targetSection && targetSection.title) || 'Section') + '" ✅', 'success');
      } else {
        tool.notify('Lesson saved! ✅', 'success');
      }
    });
    return;
  }`, `      commitCurriculumToCmsNow('lesson saved', function(commitErrorMessage) {
        reportLessonSaveResult(commitErrorMessage, targetSectionId !== savedSectionId, targetSection);
      });
    });
    return;
  }`);

applyJs('reportLessonSaveResult', `function cancelLessonEditor() {
  hideSubModal('lesson-editor-panel');
  editingDirectSection = null;
}`, `/** One place that says whether "Save Lesson" really reached the CMS object */
function reportLessonSaveResult(commitErrorMessage, lessonWasMoved, targetSection) {
  var savedMessage = lessonWasMoved
    ? 'Lesson moved to "' + ((targetSection && targetSection.title) || 'Section') + '" ✅'
    : 'Lesson saved! ✅';
  if (!commitErrorMessage) {
    showLessonAutoSaveStatus('saved', '💾 ' + savedMessage.replace(' ✅', '') + ' · ' + lessonAutoSaveTimeLabel());
    tool.notify(savedMessage + ' The CMS object was saved too.', 'success');
    return;
  }
  showLessonAutoSaveStatus('warning', '⚠️ Saved in the tool - the CMS object was not auto-saved');
  tool.notify(savedMessage + ' But the CMS object was not auto-saved (' + commitErrorMessage +
    '). Click the CMS Save button to keep it.', 'warning');
}

function cancelLessonEditor() {
  hideSubModal('lesson-editor-panel');
  editingDirectSection = null;
}`);

/* ───────────────────────── 4. autoSaveCurrentLesson reports status ────── */
applyJs('autoSaveCurrentLesson-header', `/** Auto-save the current lesson state to CMS without closing the editor.
 *  Called after AI generation (quiz, flashcards, study content) and flashcard edits.
 *  If this is a new (unsaved) lesson, it creates the lesson first. */
function autoSaveCurrentLesson() {
  if (tool.isReadOnly()) return;`, `/** 💾 One line in the lesson drawer footer: what was saved and when. */
function showLessonAutoSaveStatus(statusKind, messageText) {
  var statusElement = el('lesson-autosave-status');
  if (!statusElement) return;
  statusElement.textContent = messageText || '';
  statusElement.className = 'lesson-autosave-status' + (statusKind ? ' is-' + statusKind : '');
}

/** "14:32" - when the last auto-save was dispatched */
function lessonAutoSaveTimeLabel() {
  var nowTime = new Date();
  return ('0' + nowTime.getHours()).slice(-2) + ':' + ('0' + nowTime.getMinutes()).slice(-2);
}

/** Auto-save the open lesson after a major edit (document added or edited, a
 *  reference part related, a video/quiz question/resource link saved...).
 *  The drawer stays open and nothing is ever thrown away: the typed title and
 *  duration are written as well, so a Cancel cannot lose them.
 *  The optional doneCallback receives '' when the CMS object was asked to save. */
function autoSaveEditingLesson(reasonLabel, doneCallback) {
  if (tool.isReadOnly()) return false;
  if (!editingDirectSection && editingSectionIdx === null) return false;
  var reasonText = reasonLabel || 'lesson edit';
  showLessonAutoSaveStatus('saving', '💾 Saving ' + reasonText + '…');
  autoSaveCurrentLesson(function(commitErrorMessage) {
    if (commitErrorMessage) {
      showLessonAutoSaveStatus('warning', '⚠️ ' + reasonText + ' kept in the tool - the CMS object was not auto-saved (' + commitErrorMessage + ')');
    } else {
      showLessonAutoSaveStatus('saved', '💾 Saved ' + reasonText + ' · ' + lessonAutoSaveTimeLabel());
    }
    if (typeof doneCallback === 'function') doneCallback(commitErrorMessage || '');
  });
  return true;
}

/** Auto-save the current lesson state to CMS without closing the editor.
 *  Called after AI generation (quiz, flashcards, study content), flashcard
 *  edits and every major document / reference / link event.
 *  If this is a new (unsaved) lesson, it creates the lesson first.
 *  The optional doneCallback receives '' when the CMS object was asked to save,
 *  or a short reason when it was not. */
function autoSaveCurrentLesson(doneCallback) {
  function finishAutoSave(writeErrorMessage) {
    if (typeof doneCallback !== 'function') return;
    try {
      doneCallback(writeErrorMessage || '');
    } catch (callbackError) {
      console.warn('[SAVE] the autosave callback failed:', callbackError);
    }
  }
  if (tool.isReadOnly()) { finishAutoSave('the form is read-only'); return; }`);

applyJs('autoSaveCurrentLesson-targets', `  if (editingDirectSection) {
    var foundSec = findSectionById(editingDirectSection.id);
    var sec = foundSec ? foundSec.section : editingDirectSection;
    if (!sec) return;
    if (!sec.lessons) sec.lessons = [];
    targetArray = sec.lessons;
  } else if (editingSectionIdx !== null) {
    targetArray = editingLessons;
  }
  if (!targetArray) return;`, `  if (editingDirectSection) {
    var foundSec = findSectionById(editingDirectSection.id);
    var sec = foundSec ? foundSec.section : editingDirectSection;
    if (!sec) { finishAutoSave('the lesson section is not available'); return; }
    if (!sec.lessons) sec.lessons = [];
    targetArray = sec.lessons;
  } else if (editingSectionIdx !== null) {
    targetArray = editingLessons;
  }
  if (!targetArray) { finishAutoSave('no lesson is open'); return; }`);

applyJs('autoSaveCurrentLesson-lesson', `  targetLesson = targetArray[editingLessonIdx];
  if (!targetLesson) return;

  // Pasted AI component JSON is rendered to HTML before persisting.
  normalizeStudyContentInput(false);
  persistStudioImages();`, `  targetLesson = targetArray[editingLessonIdx];
  if (!targetLesson) { finishAutoSave('no lesson is open'); return; }

  // Pasted AI component JSON is rendered to HTML before persisting.
  normalizeStudyContentInput(false);
  persistStudioImages();

  // The author types a title, then adds a document: the typed title and
  // duration belong to the saved state too. Placement (section + order) stays
  // a Save Lesson decision, so an autosave never moves a lesson silently.
  var typedLessonTitle = el('edit-lesson-title') ? el('edit-lesson-title').value.trim() : '';
  if (typedLessonTitle) targetLesson.title = typedLessonTitle;
  var typedLessonMinutes = el('edit-lesson-minutes') ? parseInt(el('edit-lesson-minutes').value, 10) : 0;
  if (typedLessonMinutes) targetLesson.estimatedMinutes = typedLessonMinutes;`);

applyJs('autoSaveCurrentLesson-end', `  if (!canUseLessonDocs()) {
    if (!writeCurriculumValueToCms('lesson autosave without lesson docs')) { updateAllVisToggles(); return; }
    requestParentSave();
    updateAllVisToggles();
    return;
  }`, `  if (!canUseLessonDocs()) {
    if (!writeCurriculumValueToCms('lesson autosave without lesson docs')) {
      updateAllVisToggles();
      finishAutoSave('the curriculum value was not written');
      return;
    }
    requestParentSave(finishAutoSave);
    updateAllVisToggles();
    return;
  }`);

applyJs('autoSaveCurrentLesson-commit', `    if (writeCurriculumValueToCms('lesson autosave')) requestParentSave();
    updateAllVisToggles();
  });
}`, `    if (!writeCurriculumValueToCms('lesson autosave')) {
      updateAllVisToggles();
      finishAutoSave('the curriculum value was not written');
      return;
    }
    requestParentSave(finishAutoSave);
    updateAllVisToggles();
  });
}`);

applyJs('autoSaveLessonAfterDocumentChange', `/** Documents, links and gallery images are lesson data - persist them at once. */
function autoSaveLessonAfterDocumentChange(reasonLabel) {
  if (tool.isReadOnly()) return;
  autoSaveCurrentLesson();
}`, `/** Documents, links and gallery images are lesson data - persist them at once. */
function autoSaveLessonAfterDocumentChange(reasonLabel) {
  autoSaveEditingLesson(reasonLabel || 'document change');
}`);

/* ───────────────────────── 5. video / quiz / link events ──────────────── */
applyJs('saveQuizQuestion-autosave', `  closeQuizQuestionEditor();
  renderQuizEditorList();
  tool.notify('Question saved!', 'success');
}`, `  closeQuizQuestionEditor();
  renderQuizEditorList();
  tool.notify('Question saved!', 'success');
  autoSaveEditingLesson('quiz question saved');
}`);

applyJs('deleteQuizQuestion-autosave', `        sandboxConfirm('Delete quiz question "' + (delQuizQuestion.length > 60 ? delQuizQuestion.substring(0, 60) + '…' : delQuizQuestion) + '"? Students will no longer answer it.', function() {
          editingQuizQuestions.splice(delQuizIdx, 1);
          renderQuizEditorList();
        }, 'Yes, Delete');`, `        sandboxConfirm('Delete quiz question "' + (delQuizQuestion.length > 60 ? delQuizQuestion.substring(0, 60) + '…' : delQuizQuestion) + '"? Students will no longer answer it.', function() {
          editingQuizQuestions.splice(delQuizIdx, 1);
          renderQuizEditorList();
          autoSaveEditingLesson('quiz question removed');
        }, 'Yes, Delete');`);

applyJs('deleteSourceLink-autosave', `        sandboxConfirm('Delete the resource link "' + delSlLabel + '"? Students will no longer see it.', function() {
          editingSourceLinks.splice(delSlIdx, 1);
          renderSourceLinksEditorList();
        }, 'Yes, Delete');`, `        sandboxConfirm('Delete the resource link "' + delSlLabel + '"? Students will no longer see it.', function() {
          editingSourceLinks.splice(delSlIdx, 1);
          renderSourceLinksEditorList();
          autoSaveEditingLesson('resource link removed');
        }, 'Yes, Delete');`);

applyJs('saveSourceLink-autosave', `  closeSourceLinkEditor();
  renderSourceLinksEditorList();
  tool.notify('Source link saved!', 'success');
}`, `  closeSourceLinkEditor();
  renderSourceLinksEditorList();
  tool.notify('Source link saved!', 'success');
  autoSaveEditingLesson('resource link saved');
}`);

applyJs('deleteYoutube-autosave', `        sandboxConfirm('Delete this video? Students will no longer see it in the study flow: ' + delYtUrl, function() {
          editingYoutubeUrls.splice(delYtIdx, 1);
          renderYoutubeEditorList();
        }, 'Yes, Delete');`, `        sandboxConfirm('Delete this video? Students will no longer see it in the study flow: ' + delYtUrl, function() {
          editingYoutubeUrls.splice(delYtIdx, 1);
          renderYoutubeEditorList();
          autoSaveEditingLesson('video removed');
        }, 'Yes, Delete');`);

applyJs('saveYoutubeUrl-autosave', `  closeYoutubeEditor();
  renderYoutubeEditorList();
  tool.notify('Video saved!', 'success');
}`, `  closeYoutubeEditor();
  renderYoutubeEditorList();
  tool.notify('Video saved!', 'success');
  autoSaveEditingLesson('video saved');
}`);

/* ───────────────────────── 6. reference part events ───────────────────── */
applyJs('confirmLibraryRefSelection-autosave', `  closeLibraryRefDialog();
  renderLessonGenerationState();
  tool.notify('"' + (partEntry.name || 'reference part') + '" added to this lesson ✅', 'success');
}`, `  closeLibraryRefDialog();
  renderLessonGenerationState();
  tool.notify('"' + (partEntry.name || 'reference part') + '" added to this lesson ✅', 'success');
  autoSaveEditingLesson('reference part added');
}`);

applyJs('reference-doc-use-autosave', `      var useIndex = parseInt(useCheckbox, 10);
      if (!editingReferenceDocs[useIndex]) return;
      editingReferenceDocs[useIndex].useInGeneration = !!event.target.checked;
      renderReferenceDocsEditorList();`, `      var useIndex = parseInt(useCheckbox, 10);
      if (!editingReferenceDocs[useIndex]) return;
      editingReferenceDocs[useIndex].useInGeneration = !!event.target.checked;
      renderReferenceDocsEditorList();
      renderLessonGenerationState();
      autoSaveEditingLesson('generated document switched for generation');`);

applyJs('deleteReferenceDoc-autosave', `        sandboxConfirm('Remove the reference extract "' + (deleteEntry.name || '') + '" (pages ' + deleteEntry.fromPage + '-' + deleteEntry.toPage + ') from this lesson?', function() {
          editingReferenceDocs.splice(deleteIndex, 1);
          renderReferenceDocsEditorList();
        }, 'Yes, Remove');`, `        sandboxConfirm('Remove the reference extract "' + (deleteEntry.name || '') + '" (pages ' + deleteEntry.fromPage + '-' + deleteEntry.toPage + ') from this lesson?', function() {
          editingReferenceDocs.splice(deleteIndex, 1);
          renderReferenceDocsEditorList();
          renderLessonGenerationState();
          autoSaveEditingLesson('reference part removed');
        }, 'Yes, Remove');`);

/* ───────────────────────── 7. Our Documents rows ──────────────────────── */
applyJs('renderGeneratedDocumentsList', `function renderGeneratedDocumentsList() {
  var list = el('generated-docs-list');
  var count = el('generated-docs-count');
  if (!list) return;
  var referenceEntries = editingReferenceDocs || [];
  if (count) {
    count.textContent = referenceEntries.length
      ? referenceEntries.length + ' generated document' + (referenceEntries.length === 1 ? '' : 's')
      : '0 generated document(s)';
  }
  if (!referenceEntries.length) {
    list.innerHTML = '<div class="doc-generated-empty">No generated documents yet. Add a part in 📚 Reference Documents and press ✨ Rewrite - the rewritten document appears here and becomes the source for the content generators.</div>';
    return;
  }
  var rowsHtml = '';
  for (var entryIndex = 0; entryIndex < referenceEntries.length; entryIndex++) {
    var referenceEntry = referenceEntries[entryIndex];
    if (!referenceEntry) continue;
    var generatedContent = findReferenceGeneratedContent(referenceEntry);
    var generatedHtml = generatedContent ? generatedContent.html : '';
    var rewriteState = referencePartRewriteState({ generatedHtml: generatedHtml });
    var partUrl = referenceEntryStudioUrl(referenceEntry);
    var pageLabel = referenceEntry.fromPage ? ('pages ' + referenceEntry.fromPage + '-' + referenceEntry.toPage) : '';
    var stateChip = rewriteState === 'rewritten'
      ? '<span class="ref-part-state is-ready">✓ Our document</span>'
      : '<span class="ref-part-state is-raw">Raw - rewrite first</span>';
    var rewriteLabel = rewriteState === 'rewritten' ? '✨ Open rewrite' : '✨ Rewrite';
    var rewriteButton = partUrl
      ? '<button type="button" class="btn btn-sm btn-outline" data-generated-rewrite="' + esc(partUrl) + '" title="Open this part in the Studio - the rewritten document is stored once and reused by every lesson">' + rewriteLabel + '</button>'
      : '';
    var openButton = referenceEntry.url
      ? '<button type="button" class="btn btn-sm btn-outline doc-icon-btn" data-generated-open="' + esc(referenceEntry.url) + '" title="Open the source PDF">👁</button>'
      : '';
    rowsHtml += '<div class="doc-generated-item">' +
      '<div class="doc-generated-info">' +
        '<div class="doc-generated-name">' + esc(referenceDocDisplayLabel(referenceEntry)) + '</div>' +
        '<div class="doc-generated-meta">' + esc(pageLabel) + (pageLabel ? ' · ' : '') +
          (rewriteState === 'rewritten' ? 'read by the content generators' : 'not readable by the generators yet') + '</div>' +
        stateChip +
      '</div>' +
      '<div class="doc-generated-actions">' + openButton + rewriteButton + '</div>' +
    '</div>';
  }
  list.innerHTML = rowsHtml;
  var rewriteButtons = list.querySelectorAll('[data-generated-rewrite]');
  for (var rewriteIndex = 0; rewriteIndex < rewriteButtons.length; rewriteIndex++) {
    rewriteButtons[rewriteIndex].addEventListener('click', function() {
      openStudioDrawerForDoc(this.getAttribute('data-generated-rewrite'));
    });
  }
  var openButtons = list.querySelectorAll('[data-generated-open]');
  for (var openIndex = 0; openIndex < openButtons.length; openIndex++) {
    openButtons[openIndex].addEventListener('click', function() {
      tool.openUrl(this.getAttribute('data-generated-open'));
    });
  }
}`, `function renderGeneratedDocumentsList() {
  var list = el('generated-docs-list');
  var count = el('generated-docs-count');
  if (!list) return;
  var referenceEntries = editingReferenceDocs || [];
  var usedForGenerationCount = 0;
  for (var countIndex = 0; countIndex < referenceEntries.length; countIndex++) {
    if (referenceEntries[countIndex] && referenceEntries[countIndex].useInGeneration !== false) usedForGenerationCount++;
  }
  if (count) {
    count.textContent = referenceEntries.length
      ? referenceEntries.length + ' generated document' + (referenceEntries.length === 1 ? '' : 's') +
        ' · ' + usedForGenerationCount + ' used for generation'
      : '0 generated document(s)';
  }
  if (!referenceEntries.length) {
    list.innerHTML = '<div class="doc-generated-empty">No generated documents yet. Add a part in 📚 Reference Documents and press ✨ Rewrite - the rewritten document appears here and becomes the source for the content generators.</div>';
    return;
  }
  var rowsHtml = '';
  for (var entryIndex = 0; entryIndex < referenceEntries.length; entryIndex++) {
    var referenceEntry = referenceEntries[entryIndex];
    if (!referenceEntry) continue;
    var generatedContent = findReferenceGeneratedContent(referenceEntry);
    var generatedHtml = generatedContent ? generatedContent.html : '';
    var rewriteState = referencePartRewriteState({ generatedHtml: generatedHtml });
    var partUrl = referenceEntryStudioUrl(referenceEntry);
    var usedForGeneration = referenceEntry.useInGeneration !== false;
    // The row title is OUR document. Where it came from (library + part +
    // pages) is the meta line, so nobody mistakes the source for the output.
    var ourDocumentName = referenceEntry.name || referenceDocDisplayLabel(referenceEntry);
    var sourceLabel = referenceEntrySourceLabel(referenceEntry);
    var pageLabel = referenceEntry.fromPage ? ('pages ' + referenceEntry.fromPage + '-' + referenceEntry.toPage) : '';
    var metaPieces = [];
    if (sourceLabel) metaPieces.push('from ' + sourceLabel);
    if (pageLabel) metaPieces.push(pageLabel);
    var stateChip = rewriteState === 'rewritten'
      ? '<span class="ref-part-state is-ready">✓ Our document</span>'
      : '<span class="ref-part-state is-raw">Raw - rewrite first</span>';
    var viewButton = rewriteState === 'rewritten'
      ? '<button type="button" class="btn btn-sm btn-outline doc-icon-btn" data-generated-view="' + entryIndex + '" title="View our document - the rewritten HTML the content generators read">👁</button>'
      : '';
    var sourceButton = referenceEntry.url
      ? '<button type="button" class="btn btn-sm btn-outline doc-icon-btn" data-generated-source="' + esc(referenceEntry.url) + '" title="Open the original source part (PDF) - this is the input, not our document">📄</button>'
      : '';
    var rewriteLabel = rewriteState === 'rewritten' ? '✨ Open rewrite' : '✨ Rewrite';
    var rewriteButton = partUrl
      ? '<button type="button" class="btn btn-sm btn-outline" data-generated-rewrite="' + esc(partUrl) + '" title="Open this part in the Studio - the rewritten document is stored once and reused by every lesson">' + rewriteLabel + '</button>'
      : '';
    var useToggle = '<label class="ref-doc-use" title="Use this document when the Real Training Content generators (Study Content, Presentation, Flashcards, Questions) write content for this lesson.">' +
      '<input type="checkbox" data-generated-use="' + entryIndex + '"' + (usedForGeneration ? ' checked' : '') + '> AI</label>';
    rowsHtml += '<div class="doc-generated-item' + (usedForGeneration ? '' : ' is-ai-off') + '">' +
      '<div class="doc-generated-info">' +
        '<div class="doc-generated-name">' + esc(ourDocumentName) + '</div>' +
        '<div class="doc-generated-meta">' + esc(metaPieces.join(' · ')) +
          (metaPieces.length ? ' · ' : '') +
          (rewriteState === 'rewritten' ? 'read by the content generators' : 'not readable by the generators yet') +
          (usedForGeneration ? '' : ' · 🚫 not used for generation') + '</div>' +
        stateChip +
      '</div>' +
      '<div class="doc-generated-actions">' + useToggle + viewButton + sourceButton + rewriteButton + '</div>' +
    '</div>';
  }
  list.innerHTML = rowsHtml;
  var rewriteButtons = list.querySelectorAll('[data-generated-rewrite]');
  for (var rewriteIndex = 0; rewriteIndex < rewriteButtons.length; rewriteIndex++) {
    rewriteButtons[rewriteIndex].addEventListener('click', function() {
      openStudioDrawerForDoc(this.getAttribute('data-generated-rewrite'));
    });
  }
  var viewButtons = list.querySelectorAll('[data-generated-view]');
  for (var viewIndex = 0; viewIndex < viewButtons.length; viewIndex++) {
    viewButtons[viewIndex].addEventListener('click', function() {
      openGeneratedDocumentPreview(editingReferenceDocs[parseInt(this.getAttribute('data-generated-view'), 10)]);
    });
  }
  var sourceButtons = list.querySelectorAll('[data-generated-source]');
  for (var sourceIndex = 0; sourceIndex < sourceButtons.length; sourceIndex++) {
    sourceButtons[sourceIndex].addEventListener('click', function() {
      tool.openUrl(this.getAttribute('data-generated-source'));
    });
  }
  var useCheckboxes = list.querySelectorAll('[data-generated-use]');
  for (var useIndex = 0; useIndex < useCheckboxes.length; useIndex++) {
    useCheckboxes[useIndex].addEventListener('change', function() {
      var toggleIndex = parseInt(this.getAttribute('data-generated-use'), 10);
      if (!editingReferenceDocs[toggleIndex]) return;
      editingReferenceDocs[toggleIndex].useInGeneration = !!this.checked;
      renderReferenceDocsEditorList();
      renderLessonGenerationState();
      autoSaveEditingLesson(this.checked ? 'document used for generation' : 'document excluded from generation');
    });
  }
}

/** The preview document of one generated document inside an iframe */
function buildGeneratedDocumentPreviewDocument(generatedHtml) {
  var generatedText = String(generatedHtml || '');
  if (/<html[\\s>]/i.test(generatedText)) return generatedText;
  return '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<style>body{margin:0;padding:18px;background:#fff;color:#1e293b;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.65}img{max-width:100%;height:auto}table{max-width:100%}</style>' +
    '</head><body>' + generatedText + '</body></html>';
}

/** 👁 Our Documents: show OUR generated document (the rewritten HTML the
 *  generators read), never the source PDF. The source stays one click away
 *  with the 📄 button on the same row. */
function openGeneratedDocumentPreview(referenceEntry) {
  if (!referenceEntry) return;
  var generatedContent = findReferenceGeneratedContent(referenceEntry);
  var generatedHtml = generatedContent ? generatedContent.html : '';
  var ourDocumentName = referenceEntry.name || 'Our document';
  if (referencePartRewriteState({ generatedHtml: generatedHtml }) !== 'rewritten') {
    tool.notify('"' + ourDocumentName + '" has not been rewritten yet. Press ✨ Rewrite to create our document from this reference part.', 'info');
    return;
  }
  var sourceLabel = referenceEntrySourceLabel(referenceEntry);
  var pageLabel = referenceEntry.fromPage ? ('pages ' + referenceEntry.fromPage + '-' + referenceEntry.toPage) : '';
  var metaPieces = [];
  if (sourceLabel) metaPieces.push('from ' + sourceLabel);
  if (pageLabel) metaPieces.push(pageLabel);
  metaPieces.push('read by the content generators');
  var partUrl = referenceEntryStudioUrl(referenceEntry);
  var bodyHtml =
    '<div class="sd-generated-meta">' +
      '<span>' + esc(metaPieces.join(' · ')) + '</span>' +
      (partUrl ? '<button type="button" class="btn btn-sm btn-outline" data-generated-preview-rewrite="' + esc(partUrl) + '">✨ Open in Studio</button>' : '') +
    '</div>' +
    '<iframe class="sd-write-preview" id="generated-doc-preview-frame" sandbox="allow-scripts allow-same-origin allow-modals" title="Our document"></iframe>';
  openStudioModal('📄 ' + ourDocumentName, bodyHtml, 'sd-generated-preview-modal');
  var previewFrame = el('generated-doc-preview-frame');
  if (previewFrame) previewFrame.srcdoc = buildGeneratedDocumentPreviewDocument(generatedHtml);
  var previewRewriteButton = document.querySelector ? document.querySelector('[data-generated-preview-rewrite]') : null;
  if (previewRewriteButton) {
    previewRewriteButton.addEventListener('click', function() {
      var rewritePartUrl = previewRewriteButton.getAttribute('data-generated-preview-rewrite');
      closeStudioModal();
      openStudioDrawerForDoc(rewritePartUrl);
    });
  }
}`);

/* ───────────────────────── 8. shared source label ─────────────────────── */
/* ───────────────────────── 8. shared source label ────────────────────── */
applyJsRange('referenceDocDisplayLabel',
  'function referenceDocDisplayLabel(referenceEntry) {',
  "return displayLabel + (referenceEntry.name || 'Reference extract');" + CRLF + '}',
  `function referenceDocDisplayLabel(referenceEntry) {
  var sourceLabel = referenceEntrySourceLabel(referenceEntry);
  var partName = referenceEntry.name || 'Reference extract';
  return (sourceLabel ? sourceLabel + ' \u00b7 ' : '\uD83D\uDCCE ') + partName;
}

/** "\uD83D\uDCCE Manual 2026 \u00b7 Part #2" - the library document and part behind a
 *  lesson reference entry ('' when that library document is gone) */
function referenceEntrySourceLabel(referenceEntry) {
  if (!referenceEntry) return '';
  var libraryEntry = referenceEntry.libraryId ? findMainDocumentById(referenceEntry.libraryId) : null;
  var sourcePieces = [];
  var partNumber = 0;
  if (libraryEntry) {
    if (libraryEntry.name) sourcePieces.push(libraryEntry.name);
    var numberByPartId = referencePartNumberMap(libraryEntry);
    if (referenceEntry.partId && numberByPartId[referenceEntry.partId]) partNumber = numberByPartId[referenceEntry.partId];
    if (!partNumber && referenceEntry.url) {
      var orderedParts = referenceOrderedParts(libraryEntry);
      for (var partIndex = 0; partIndex < orderedParts.length; partIndex++) {
        if (orderedParts[partIndex] && orderedParts[partIndex].url === referenceEntry.url) { partNumber = partIndex + 1; break; }
      }
    }
  }
  if (partNumber) sourcePieces.push('Part #' + partNumber);
  if (!sourcePieces.length) return '';
  return '\uD83D\uDCCE ' + sourcePieces.join(' \u00b7 ');
}`);

/* ───────────────────────── 9. HTML: footer status + hints ─────────────── */
htmlSource = replaceOnce(htmlSource, 'lesson-editor-actions', `    <div class="lesson-editor-actions">
      <button class="btn btn-outline" id="btn-lesson-editor-cancel">Cancel</button>
      <button class="btn btn-primary" id="btn-lesson-editor-save">Save Lesson</button>
    </div>`, `    <div class="lesson-editor-actions">
      <span class="lesson-autosave-status" id="lesson-autosave-status" title="Every major edit (documents, reference parts, videos, quiz questions, resource links) is saved into this lesson and into the CMS object as soon as you make it."></span>
      <button class="btn btn-outline" id="btn-lesson-editor-cancel">Cancel</button>
      <button class="btn btn-primary" id="btn-lesson-editor-save">Save Lesson</button>
    </div>`);
patchLog.push('lesson-editor-actions');

htmlSource = replaceOnce(htmlSource, 'generated-docs-hint', `        <span class="form-hint">Each rewritten reference part becomes one generated document for this lesson. A raw part shows ✨ Rewrite - rewrite it once in the Studio and it turns into the document listed here. Nothing is copied: the lesson links to the rewritten document.</span>`, `        <span class="form-hint">Each rewritten reference part becomes one generated document for this lesson - the row title is <strong>our</strong> document, not the source. 👁 shows our document (the rewritten HTML the generators read), 📄 opens the original source part, and ✨ opens the rewrite. The AI switch decides whether this document feeds the Real Training Content generators. A raw part shows ✨ Rewrite first. Nothing is copied: the lesson links to the rewritten document.</span>`);
patchLog.push('generated-docs-hint');

htmlSource = replaceOnce(htmlSource, 'documents-step-note', `        <strong>Step 2 - the documents every content generator reads.</strong>
        Rewritten reference parts and your own files are listed here. Study Content, Presentation, Flashcards and Questions are generated from these documents only.`, `        <strong>Step 2 - the documents every content generator reads.</strong>
        Rewritten reference parts and your own files are listed here. Study Content, Presentation, Flashcards and Questions are generated from these documents only - switch one off with its AI switch when it must not feed the generators.`);
patchLog.push('documents-step-note');

/* ───────────────────────── 10. CSS ────────────────────────────────────── */
cssSource = replaceOnce(cssSource, 'doc-generated-ai-off', `.doc-generated-meta { font-size: 11px; color: var(--text-muted); }
.doc-generated-actions { display: flex; gap: 4px; flex-shrink: 0; align-items: center; }`, `.doc-generated-meta { font-size: 11px; color: var(--text-muted); }
.doc-generated-actions { display: flex; gap: 4px; flex-shrink: 0; align-items: center; }
/* A generated document switched off for generation stays visible but dimmed */
.doc-generated-item.is-ai-off { opacity: 0.72; }
.doc-generated-item.is-ai-off .ref-doc-use { border-color: #e2e8f0; background: #f8fafc; color: #94a3b8; }

/* Preview popup of OUR generated document (👁 in Our Documents) */
.sd-generated-meta {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  font-size: 12px; color: var(--text-muted); margin-bottom: 8px;
}
.sd-generated-meta span { min-width: 0; }`);
patchLog.push('doc-generated-ai-off');

cssSource = replaceOnce(cssSource, 'lesson-autosave-status', `.lesson-editor-actions {
  display: flex; justify-content: flex-end; gap: 8px;
  margin-top: 16px; padding-top: 14px;
  border-top: 1px solid var(--border);
}`, `.lesson-editor-actions {
  display: flex; justify-content: flex-end; gap: 8px;
  margin-top: 16px; padding-top: 14px;
  border-top: 1px solid var(--border);
}
/* Auto-save line: what the tool just saved, so a drawer never hides a loss */
.lesson-autosave-status {
  margin-right: auto;
  align-self: center;
  font-size: 11.5px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lesson-autosave-status.is-saving { color: #475569; }
.lesson-autosave-status.is-saved { color: #047857; }
.lesson-autosave-status.is-warning { color: #b45309; }`);
patchLog.push('lesson-autosave-status');

fs.writeFileSync(JS_FILE, jsSource, 'utf8');
fs.writeFileSync(HTML_FILE, htmlSource, 'utf8');
fs.writeFileSync(CSS_FILE, cssSource, 'utf8');
console.log('patched ' + patchLog.length + ' spots:');
patchLog.forEach(function(name) { console.log('  - ' + name); });
