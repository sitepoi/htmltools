// ── TASKCOMPASS SENDER (npm run taskcompass:send -- <tool folder or name>) ──
// Reads a tool's docs/ssot.html directly and copies the same
// "taskcompass-incoming" envelope that the SSOT Tasks tab button
// ("Copy SSOT for TaskCompass") writes to the clipboard, so the tool
// docs never have to be opened in a browser.
//
// Paste the result in TaskCompass: Settings - Sync project SSOT (or Sync SSOT
// on the project row).
//
// Usage:
//   npm run taskcompass:send -- TaskCompass
//   npm run taskcompass:send -- PERSONAL/GENERAL/productivity/todo-habits/TaskCompass
//   node scripts/taskcompass-send.js TaskCompass --print   (print the JSON only)
//   node scripts/taskcompass-send.js --list                (list tools with an SSOT)
//
// The file attribute data-task-status is the source of truth here: done and
// ignored tasks are skipped. Checkboxes ticked only in the browser
// (localStorage) are respected by the SSOT Tasks tab button, not by this script.
// Keep the envelope shape in sync with _docs/assets/ssot.js and
// app/TaskCompass.js (kind taskcompass-incoming, schemaVersion 2).

const { existsSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } = require('fs')
const { spawnSync } = require('child_process')
const { isAbsolute, join, relative, sep } = require('path')
const { tmpdir } = require('os')

const ROOT = join(__dirname, '..')
const SKIP_DIRECTORIES = new Set(['node_modules', '.git', 'ship-out', '.vscode', 'selftest-output'])
const ENVELOPE_KIND = 'taskcompass-incoming'
const ENVELOPE_VERSION = 2

// ---------- HTML text helpers ----------
function decodeEntities(text) {
  return String(text || '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (whole, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (whole, hex) => String.fromCharCode(parseInt(hex, 16)))
}

function stripTags(html) {
  return decodeEntities(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}

function parseTaskDetails(detailsHtml) {
  const paragraphs = []
  const paragraphPattern = /<p\b[^>]*>([\s\S]*?)<\/p>/gi
  let match = paragraphPattern.exec(detailsHtml)
  while (match) {
    const inner = match[1]
    const strongMatch = /^\s*<strong>([\s\S]*?)<\/strong>([\s\S]*)$/i.exec(inner)
    if (strongMatch) {
      const labelText = stripTags(strongMatch[1])
      const restText = stripTags(strongMatch[2])
      paragraphs.push(labelText + (restText ? ' ' + restText : ''))
    } else {
      const paragraphText = stripTags(inner)
      if (paragraphText) { paragraphs.push(paragraphText) }
    }
    match = paragraphPattern.exec(detailsHtml)
  }
  if (!paragraphs.length) { return stripTags(detailsHtml) }
  return paragraphs.filter(Boolean).join('\n')
}

function cleanSsotText(text) {
  return String(text || '').replace(/\s+/g, ' ').trim()
}
function documentPlainText(html) {
  return stripTags(String(html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' '))
}
function extractMetaValue(ssotHtml, label) {
  const wanted = String(label || '').toLowerCase()
  const rowPattern = /<tr[^>]*>\s*<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<\/tr>/gi
  let match = rowPattern.exec(ssotHtml)
  while (match) {
    if (stripTags(match[1]).toLowerCase() === wanted) { return stripTags(match[2]) }
    match = rowPattern.exec(ssotHtml)
  }
  return ''
}
function compareBuildLabels(left, right) {
  const leftParts = String(left || '').split('-').map(Number)
  const rightParts = String(right || '').split('-').map(Number)
  const count = Math.max(leftParts.length, rightParts.length)
  for (let i = 0; i < count; i++) {
    const leftValue = leftParts[i] || 0
    const rightValue = rightParts[i] || 0
    if (leftValue !== rightValue) { return leftValue - rightValue }
  }
  return 0
}
function extractLatestBuild(text) {
  const pattern = /build\s+(\d{4}-\d{2}-\d{2}-\d+)/gi
  let latest = ''
  let match = pattern.exec(String(text || ''))
  while (match) {
    if (!latest || compareBuildLabels(match[1], latest) > 0) { latest = match[1] }
    match = pattern.exec(String(text || ''))
  }
  return latest
}
function findSectionHtmlById(ssotHtml, sectionId, fallbackNeedle) {
  const idPattern = new RegExp('<h2[^>]*id="' + sectionId + '"[^>]*>[\\s\\S]*?<\\/h2>', 'i')
  const idMatch = idPattern.exec(ssotHtml)
  let start = idMatch ? idMatch.index + idMatch[0].length : -1
  if (start === -1 && fallbackNeedle) {
    const headingPattern = /<h2\b[^>]*>[\s\S]*?<\/h2>/gi
    let headingMatch = headingPattern.exec(ssotHtml)
    while (headingMatch) {
      if (stripTags(headingMatch[0]).toLowerCase().indexOf(fallbackNeedle) !== -1) {
        start = headingMatch.index + headingMatch[0].length
        break
      }
      headingMatch = headingPattern.exec(ssotHtml)
    }
  }
  if (start === -1) { return '' }
  const rest = ssotHtml.slice(start)
  const nextHeading = /<h2\b/i.exec(rest)
  return nextHeading ? rest.slice(0, nextHeading.index) : rest
}
function extractPurpose(ssotHtml) {
  const section = findSectionHtmlById(ssotHtml, 'sec-purpose', 'purpose')
  if (!section) { return '' }
  const paragraphMatch = /<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(section)
  return paragraphMatch ? stripTags(paragraphMatch[1]).slice(0, 500) : ''
}
function capabilityTitle(id, rawText) {
  const text = cleanSsotText(rawText)
  if (!text) { return id }
  const colonIndex = text.indexOf(':')
  if (colonIndex > 0 && colonIndex <= 100) { return text.slice(0, colonIndex).trim() || text.slice(0, 140) }
  if (text.length <= 140) { return text }
  const sentenceEnd = text.search(/[.!?](\s|$)/)
  if (sentenceEnd > 0 && sentenceEnd <= 140) { return text.slice(0, sentenceEnd).trim() }
  let cut = text.slice(0, 140)
  const lastSpace = cut.lastIndexOf(' ')
  if (lastSpace > 80) { cut = cut.slice(0, lastSpace) }
  return cut.trim()
}
function extractCapabilities(ssotHtml) {
  const section = findSectionHtmlById(ssotHtml, 'sec-capabilities', 'capabilities')
  if (!section) { return [] }
  let capabilities = []
  const rowPattern = /<tr[^>]*>\s*<td[^>]*>([\s\S]*?)<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>[\s\S]*?<\/tr>/gi
  let match = rowPattern.exec(section)
  while (match) {
    const capabilityId = cleanSsotText(stripTags(match[1]))
    if (/^C-[A-Za-z0-9_-]+$/.test(capabilityId)) {
      const rawText = cleanSsotText(stripTags(match[2]))
      if (rawText) {
        capabilities.push({
          id: capabilityId,
          title: capabilityTitle(capabilityId, rawText),
          summary: rawText.length > 360 ? rawText.slice(0, 359) + '…' : rawText,
        })
      }
    }
    match = rowPattern.exec(section)
  }
  if (capabilities.length > 60) { capabilities = capabilities.slice(capabilities.length - 60) }
  return capabilities
}
function buildProjectContext(ssotHtml) {
  const build = extractLatestBuild(documentPlainText(ssotHtml))
  return {
    version: extractMetaValue(ssotHtml, 'Document version').slice(0, 30),
    build: build.slice(0, 40),
    lastUpdated: extractMetaValue(ssotHtml, 'Last updated').slice(0, 40),
    purpose: extractPurpose(ssotHtml),
    capabilities: extractCapabilities(ssotHtml),
  }
}

// ---------- SSOT task parsing ----------
function parseTaskChunk(chunk, groupName) {
  const headerMatch = /^[^>]*>/.exec(chunk)
  const headerText = headerMatch ? headerMatch[0] : chunk.slice(0, 400)
  const idMatch = /data-task-id="([^"]*)"/.exec(headerText)
  if (!idMatch) { return null }
  const statusMatch = /data-task-status="([^"]*)"/.exec(headerText)
  const titleMatch = /<span class="task-title">([\s\S]*?)<\/span>/i.exec(chunk)
  const title = titleMatch ? stripTags(titleMatch[1]) : ''
  if (!title) { return null }
  const priorityMatch = /<span class="task-priority[^"]*">([\s\S]*?)<\/span>/i.exec(chunk)
  const detailsStart = chunk.indexOf('<div class="task-details">')
  const detailsEnd = chunk.lastIndexOf('</details>')
  let detailsText = ''
  if (detailsStart !== -1 && detailsEnd > detailsStart) {
    let detailsHtml = chunk.slice(detailsStart + '<div class="task-details">'.length, detailsEnd)
    const lastDivClose = detailsHtml.lastIndexOf('</div>')
    if (lastDivClose !== -1) { detailsHtml = detailsHtml.slice(0, lastDivClose) }
    detailsText = parseTaskDetails(detailsHtml)
  }
  return {
    ssotTaskId: decodeEntities(idMatch[1]).trim(),
    title,
    group: groupName,
    priority: priorityMatch ? stripTags(priorityMatch[1]) : '',
    status: statusMatch ? decodeEntities(statusMatch[1]).trim() : 'not-started',
    details: detailsText,
  }
}

function collectOpenTasks(ssotHtml) {
  const openTasks = []
  const groupPattern = /<section class="task-group"[^>]*>([\s\S]*?)<\/section>/g
  let groupMatch = groupPattern.exec(ssotHtml)
  while (groupMatch) {
    const groupHtml = groupMatch[1]
    const groupNameMatch = /<span class="task-group-name">([\s\S]*?)<\/span>/i.exec(groupHtml)
    const groupName = groupNameMatch ? stripTags(groupNameMatch[1]) : ''
    groupHtml.split('<div class="task-item"').slice(1).forEach((chunk) => {
      const task = parseTaskChunk(chunk, groupName)
      if (!task) { return }
      if (task.status === 'done' || task.status === 'ignored') { return }
      openTasks.push({
        ssotTaskId: task.ssotTaskId,
        title: task.title,
        group: task.group,
        priority: task.priority,
        status: task.status,
        details: task.details,
      })
    })
    groupMatch = groupPattern.exec(ssotHtml)
  }
  return openTasks
}

function extractToolName(ssotHtml, toolPath) {
  const headingMatch = /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(ssotHtml)
  const headingText = headingMatch ? stripTags(headingMatch[1]) : ''
  if (headingText) { return headingText }
  const titleMatch = /<title>([\s\S]*?)<\/title>/i.exec(ssotHtml)
  const titleText = titleMatch ? stripTags(titleMatch[1]).replace(/\s+-\s+Technical Source of Truth.*$/i, '') : ''
  if (titleText) { return titleText }
  return toolPath.split('/').pop() || 'Unknown tool'
}

function buildEnvelope(ssotHtml, toolDirectory) {
  const toolPath = relative(ROOT, toolDirectory).split(sep).join('/')
  return {
    kind: ENVELOPE_KIND,
    schemaVersion: ENVELOPE_VERSION,
    source: 'ssot',
    toolName: extractToolName(ssotHtml, toolPath),
    toolPath,
    generatedAt: new Date().toISOString(),
    projectContext: buildProjectContext(ssotHtml),
    tasks: collectOpenTasks(ssotHtml),
  }
}

// ---------- tool lookup ----------
function listSsotToolDirectories() {
  const toolDirectories = []
  function walk(directory) {
    const entries = readdirSync(directory, { withFileTypes: true })
    entries.forEach((entry) => {
      if (!entry.isDirectory() || SKIP_DIRECTORIES.has(entry.name)) { return }
      const fullPath = join(directory, entry.name)
      if (existsSync(join(fullPath, 'docs', 'ssot.html'))) { toolDirectories.push(fullPath) }
      walk(fullPath)
    })
  }
  walk(ROOT)
  return toolDirectories.sort()
}

function resolveTool(argument) {
  const directPath = isAbsolute(argument) ? argument : join(ROOT, argument)
  if (existsSync(directPath)) {
    if (statSync(directPath).isFile()) {
      if (directPath.endsWith(sep + 'ssot.html')) {
        return { toolDirectory: join(directPath, '..', '..'), ssotPath: directPath }
      }
      throw new Error('That file is not a docs/ssot.html: ' + argument)
    }
    const ssotPath = join(directPath, 'docs', 'ssot.html')
    if (existsSync(ssotPath)) { return { toolDirectory: directPath, ssotPath } }
    throw new Error('No docs/ssot.html inside ' + argument)
  }
  const lowered = String(argument || '').toLowerCase()
  const matches = listSsotToolDirectories().filter((directory) => {
    const folderName = directory.split(sep).pop().toLowerCase()
    return folderName === lowered
  })
  if (matches.length === 1) {
    return { toolDirectory: matches[0], ssotPath: join(matches[0], 'docs', 'ssot.html') }
  }
  if (matches.length > 1) {
    throw new Error('Several tools match "' + argument + '":\n  ' + matches.map((directory) => relative(ROOT, directory).split(sep).join('/')).join('\n  '))
  }
  throw new Error('No tool folder named "' + argument + '" with docs/ssot.html was found. Pass a folder path or run --list.')
}

// ---------- clipboard ----------
function copyToClipboard(text) {
  try {
    if (process.platform === 'win32') {
      const temporaryPath = join(tmpdir(), 'taskcompass-send-' + process.pid + '.json')
      writeFileSync(temporaryPath, text, 'utf8')
      try {
        const escapedPath = temporaryPath.replace(/'/g, "''")
        const result = spawnSync('powershell.exe', ['-NoProfile', '-Command', "Get-Content -Raw -Encoding UTF8 '" + escapedPath + "' | Set-Clipboard"], { encoding: 'utf8' })
        if (result.status === 0) { return true }
      } finally {
        try { unlinkSync(temporaryPath) } catch (error) { /* ignore */ }
      }
      return spawnSync('clip', [], { input: text, encoding: 'utf8' }).status === 0
    }
    if (process.platform === 'darwin') {
      return spawnSync('pbcopy', [], { input: text, encoding: 'utf8' }).status === 0
    }
    const linuxCopiers = [
      ['xclip', ['-selection', 'clipboard']],
      ['xsel', ['--clipboard', '--input']],
      ['wl-copy', []],
    ]
    return linuxCopiers.some(([command, args]) => spawnSync(command, args, { input: text, encoding: 'utf8' }).status === 0)
  } catch (error) {
    return false
  }
}

// ---------- CLI ----------
function printHelp() {
  console.log([
    'TaskCompass sender - copy a tool SSOT snapshot and its open tasks for TaskCompass',
    '',
    'Usage:',
    '  npm run taskcompass:send -- <tool folder name or path>',
    '  node scripts/taskcompass-send.js <tool folder name or path> [--print]',
    '  node scripts/taskcompass-send.js --list',
    '',
    'The tool SSOT context (version, build, purpose, capabilities) and its open',
    'tasks (data-task-status not done/ignored) are put on the clipboard as a',
    'taskcompass-incoming envelope. Paste it in TaskCompass:',
    'Settings - Sync project SSOT (or Sync SSOT on the project row).',
    '',
    '--print   print the JSON envelope instead of copying it',
    '--list    list every tool folder that has a docs/ssot.html',
  ].join('\n'))
}

function main() {
  const args = process.argv.slice(2)
  if (args.includes('--help') || args.includes('-h') || !args.length) {
    printHelp()
    if (!args.length) { process.exitCode = 1 }
    return
  }
  const toolDirectories = listSsotToolDirectories()
  if (args.includes('--list')) {
    toolDirectories.forEach((directory) => {
      const toolPath = relative(ROOT, directory).split(sep).join('/')
      console.log(toolPath)
    })
    console.log(toolDirectories.length + ' tool(s) with a docs/ssot.html')
    return
  }
  const printOnly = args.includes('--print')
  const targetArgument = args.find((value) => !value.startsWith('--'))
  if (!targetArgument) {
    printHelp()
    process.exitCode = 1
    return
  }
  let toolInfo
  try {
    toolInfo = resolveTool(targetArgument)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
    return
  }
  const ssotHtml = readFileSync(toolInfo.ssotPath, 'utf8')
  const envelope = buildEnvelope(ssotHtml, toolInfo.toolDirectory)
  const context = envelope.projectContext || {}
  const hasContext = !!(context.version || context.build || context.lastUpdated || context.purpose || (context.capabilities && context.capabilities.length))
  if (!envelope.tasks.length && !hasContext) {
    console.log('No project context or open tasks in ' + envelope.toolName + ' SSOT.')
    return
  }
  const envelopeJson = JSON.stringify(envelope)
  if (!printOnly) {
    const copied = copyToClipboard(envelopeJson)
    if (copied) {
      const copiedParts = []
      if (hasContext) { copiedParts.push('SSOT' + (context.version ? ' v' + context.version : '') + ' snapshot') }
      if (envelope.tasks.length) { copiedParts.push(envelope.tasks.length + ' open task' + (envelope.tasks.length === 1 ? '' : 's')) }
      console.log('Copied ' + envelope.toolName + ' ' + copiedParts.join(' and ') + ' (' + envelope.toolPath + ') for TaskCompass.')
      console.log('Paste it in TaskCompass: Settings - Sync project SSOT (or Sync SSOT on the project row).')
      return
    }
    console.log('Clipboard copy failed on this machine - printing the JSON instead. Select it and copy it manually.')
  }
  console.log(envelopeJson)
}

if (require.main === module) {
  main()
}

module.exports = { buildEnvelope, buildProjectContext, collectOpenTasks, extractCapabilities, extractLatestBuild, extractMetaValue, extractPurpose, extractToolName, listSsotToolDirectories, resolveTool }
