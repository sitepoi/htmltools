// ── TASKCOMPASS SENDER (npm run taskcompass:send -- <tool folder or name>) ──
// Reads a tool's docs/ssot.html directly and copies the same
// "taskcompass-incoming" envelope that the SSOT Tasks tab button
// ("Copy open tasks for TaskCompass") writes to the clipboard, so the tool
// docs never have to be opened in a browser.
//
// Paste the result in TaskCompass: Settings - Paste tasks from a tool SSOT.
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
// app/TaskCompass.js (kind taskcompass-incoming, schemaVersion 1).

const { existsSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } = require('fs')
const { spawnSync } = require('child_process')
const { isAbsolute, join, relative, sep } = require('path')
const { tmpdir } = require('os')

const ROOT = join(__dirname, '..')
const SKIP_DIRECTORIES = new Set(['node_modules', '.git', 'ship-out', '.vscode', 'selftest-output'])
const ENVELOPE_KIND = 'taskcompass-incoming'
const ENVELOPE_VERSION = 1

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
    'TaskCompass sender - copy open SSOT tasks for TaskCompass',
    '',
    'Usage:',
    '  npm run taskcompass:send -- <tool folder name or path>',
    '  node scripts/taskcompass-send.js <tool folder name or path> [--print]',
    '  node scripts/taskcompass-send.js --list',
    '',
    'The open tasks of the tool SSOT (data-task-status not done/ignored) are put',
    'on the clipboard as a taskcompass-incoming envelope. Paste it in TaskCompass:',
    'Settings - Paste tasks from a tool SSOT.',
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
  if (!envelope.tasks.length) {
    console.log('No open tasks in ' + envelope.toolName + ' SSOT - every task is done or ignored.')
    return
  }
  const envelopeJson = JSON.stringify(envelope)
  if (!printOnly) {
    const copied = copyToClipboard(envelopeJson)
    if (copied) {
      console.log('Copied ' + envelope.tasks.length + ' open task' + (envelope.tasks.length === 1 ? '' : 's') + ' from ' + envelope.toolName + ' (' + envelope.toolPath + ') for TaskCompass.')
      console.log('Paste them in TaskCompass: Settings - Paste tasks from a tool SSOT.')
      return
    }
    console.log('Clipboard copy failed on this machine - printing the JSON instead. Select it and copy it manually.')
  }
  console.log(envelopeJson)
}

if (require.main === module) {
  main()
}

module.exports = { buildEnvelope, collectOpenTasks, extractToolName, listSsotToolDirectories, resolveTool }
