// Converts the budget workbook "Butce sabit giderler.xlsx" into a CompanyBudgetBuilder JSON backup.
// Every name, amount, detail and note is read from the workbook itself (built-in zip and sheet XML
// parsing, no dependencies). The bundled workbook also seeds the test harness sample block.
//
// Usage: node sample_data/build-budget-json.cjs [workbook.xlsx] [--out=file.json] [--year=2026] [--currency=USD] [--company="..."] [--no-harness]
//   - Default input: Butce sabit giderler.xlsx in this folder.
//   - Default output: butce-sabit-giderler-budget.json in this folder for the bundled workbook,
//     <workbook-slug>-budget.json next to any other workbook.
//   - Import the JSON in the tool with Export > Import JSON (or Import JSON on the empty state).
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const sampleDir = __dirname;
const toolDir = path.resolve(sampleDir, '..');
const defaultXlsx = path.join(sampleDir, 'Butce sabit giderler.xlsx');
const defaultJson = path.join(sampleDir, 'butce-sabit-giderler-budget.json');
const harnessPath = path.join(toolDir, 'app', 'test-harness.html');

// ── command line ──
const options = { xlsx: '', out: '', year: '', currency: '', company: '', harness: true };
process.argv.slice(2).forEach(function (arg) {
  if (arg === '--no-harness') options.harness = false;
  else if (arg.indexOf('--out=') === 0) options.out = arg.slice(6);
  else if (arg.indexOf('--year=') === 0) options.year = arg.slice(7);
  else if (arg.indexOf('--currency=') === 0) options.currency = arg.slice(11);
  else if (arg.indexOf('--company=') === 0) options.company = arg.slice(10);
  else if (arg.indexOf('--') === 0) fail('Unknown option: ' + arg);
  else if (!options.xlsx) options.xlsx = arg;
  else fail('Unexpected argument: ' + arg);
});
const xlsxPath = path.resolve(options.xlsx || defaultXlsx);
const isBundled = xlsxPath.toLowerCase() === path.resolve(defaultXlsx).toLowerCase();
const fileLabel = path.basename(xlsxPath);
const fileBase = fileLabel.replace(/\.[^.]+$/, '');
const jsonPath = path.resolve(options.out || (isBundled ? defaultJson : path.join(path.dirname(xlsxPath), slugifyAscii(fileBase) + '-budget.json')));

function fail(message) {
  console.error('ERROR: ' + message);
  process.exit(1);
}

// ── small helpers ──
function round2(value) { return Math.round((value + Number.EPSILON) * 100) / 100; }
function fmt(value) {
  const rounded = round2(Number(value) || 0);
  const parts = String(Math.abs(rounded)).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (rounded < 0 ? '-' : '') + parts.join('.');
}
function slugifyAscii(text) {
  const folded = String(text == null ? '' : text)
    .replace(/[\u0130\u0131]/g, 'i').replace(/[\u015e\u015f]/g, 's').replace(/[\u011e\u011f]/g, 'g')
    .replace(/[\u00dc\u00fc]/g, 'u').replace(/[\u00d6\u00f6]/g, 'o').replace(/[\u00c7\u00e7]/g, 'c')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return folded || 'row';
}
function nameKey(text) { return String(text == null ? '' : text).trim().replace(/\s+/g, ' ').toLowerCase(); }

function item(id, name, detail, quantity, unit, unitCost, frequency, funding, direction) {
  return {
    id: id,
    name: name,
    detail: detail || '',
    quantity: quantity,
    unit: unit || '',
    unitCost: unitCost,
    frequency: frequency,
    customTimes: 1,
    funding: funding || 'mandatory',
    direction: direction || 'expense'
  };
}
function category(id, name, items) { return { id: id, name: name, items: items }; }
function department(id, name, notes, categories) { return { id: id, name: name, manager: '', notes: notes || '', target: 0, categories: categories }; }

// ── zip reader (central directory + stored/deflate entries) ──
function readZip(buffer) {
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd === -1) fail('Not an xlsx file: zip end of central directory not found in ' + fileLabel);
  const total = buffer.readUInt16LE(eocd + 10);
  const cdOffset = buffer.readUInt32LE(eocd + 16);
  const entries = {};
  let p = cdOffset;
  for (let n = 0; n < total; n++) {
    if (buffer.readUInt32LE(p) !== 0x02014b50) fail('Corrupt xlsx: bad central directory entry at byte ' + p);
    const method = buffer.readUInt16LE(p + 10);
    const compSize = buffer.readUInt32LE(p + 20);
    const nameLen = buffer.readUInt16LE(p + 28);
    const extraLen = buffer.readUInt16LE(p + 30);
    const commentLen = buffer.readUInt16LE(p + 32);
    const localOffset = buffer.readUInt32LE(p + 42);
    const name = buffer.slice(p + 46, p + 46 + nameLen).toString('utf8');
    p += 46 + nameLen + extraLen + commentLen;
    const lNameLen = buffer.readUInt16LE(localOffset + 26);
    const lExtraLen = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const raw = buffer.slice(dataStart, dataStart + compSize);
    if (method === 0) entries[name] = raw;
    else if (method === 8) entries[name] = zlib.inflateRawSync(raw);
    else fail('Unsupported zip compression method ' + method + ' for ' + name);
  }
  return entries;
}

// ── sheet XML reader ──
function unescapeXml(text) {
  return String(text)
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, function (m, hex) { return String.fromCodePoint(parseInt(hex, 16)); })
    .replace(/&#(\d+);/g, function (m, dec) { return String.fromCodePoint(parseInt(dec, 10)); })
    .replace(/&amp;/g, '&');
}
function parseSharedStrings(xml) {
  const strings = [];
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  let m;
  while ((m = siRe.exec(xml))) {
    const inner = m[1].replace(/<rPh\b[\s\S]*?<\/rPh>/g, '');
    let text = '';
    const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
    let tm;
    while ((tm = tRe.exec(inner))) text += unescapeXml(tm[1]);
    strings.push(text);
  }
  return strings;
}
function colToIndex(col) {
  let n = 0;
  for (let i = 0; i < col.length; i++) n = n * 26 + (col.charCodeAt(i) - 64);
  return n;
}
function parseSheet(xml, shared) {
  const rows = {};
  const cellRe = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
  let m;
  while ((m = cellRe.exec(xml))) {
    const attrs = m[1];
    const body = m[2] || '';
    const refMatch = /\br="([A-Z]+)(\d+)"/.exec(attrs);
    if (!refMatch) continue;
    const tMatch = /\bt="([^"]+)"/.exec(attrs);
    const type = tMatch ? tMatch[1] : 'n';
    let value = '';
    if (type === 'inlineStr') {
      const isMatch = /<is\b[^>]*>([\s\S]*?)<\/is>/.exec(body);
      if (isMatch) {
        const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tm;
        while ((tm = tRe.exec(isMatch[1]))) value += unescapeXml(tm[1]);
      }
    } else {
      const vMatch = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body);
      if (vMatch) {
        const raw = unescapeXml(vMatch[1]);
        value = type === 's' ? shared[Number(raw)] : raw;
      }
    }
    if (!rows[refMatch[2]]) rows[refMatch[2]] = {};
    rows[refMatch[2]][refMatch[1]] = { v: value, t: type };
  }
  return rows;
}
function loadWorkbook(buffer) {
  const zip = readZip(buffer);
  if (!zip['xl/workbook.xml']) fail('Not an xlsx workbook: xl/workbook.xml is missing in ' + fileLabel);
  const shared = zip['xl/sharedStrings.xml'] ? parseSharedStrings(zip['xl/sharedStrings.xml'].toString('utf8')) : [];
  const workbookXml = zip['xl/workbook.xml'].toString('utf8');
  const relsXml = zip['xl/_rels/workbook.xml.rels'] ? zip['xl/_rels/workbook.xml.rels'].toString('utf8') : '';
  const relTargets = {};
  const relRe = /<Relationship\b([^>]*)\/>/g;
  let rm;
  while ((rm = relRe.exec(relsXml))) {
    const id = /\bId="([^"]+)"/.exec(rm[1]);
    const target = /\bTarget="([^"]+)"/.exec(rm[1]);
    if (id && target) relTargets[id[1]] = target[1];
  }
  const sheets = {};
  const names = [];
  const sheetRe = /<sheet\b([^>]*)\/>/g;
  let sm;
  while ((sm = sheetRe.exec(workbookXml))) {
    const nameMatch = /\bname="([^"]+)"/.exec(sm[1]);
    const ridMatch = /\br:id="([^"]+)"/.exec(sm[1]);
    if (!nameMatch) continue;
    const sheetName = unescapeXml(nameMatch[1]);
    names.push(sheetName);
    let target = ridMatch && relTargets[ridMatch[1]] ? relTargets[ridMatch[1]] : '';
    if (!target) continue;
    target = target.replace(/^\/+/, '');
    if (target.indexOf('xl/') !== 0) target = 'xl/' + target.replace(/^xl\//, '');
    if (!zip[target]) continue;
    const rows = parseSheet(zip[target].toString('utf8'), shared);
    sheets[sheetName] = {
      name: sheetName,
      rows: rows,
      text: function (row, col) {
        const cell = rows[row] && rows[row][col];
        return cell ? String(cell.v) : '';
      },
      num: function (row, col) {
        const cell = rows[row] && rows[row][col];
        if (!cell) return null;
        const raw = String(cell.v).trim();
        if (!raw) return null;
        const number = Number(raw.replace(/,/g, ''));
        return isFinite(number) ? number : null;
      },
      rowNumbers: function () {
        return Object.keys(rows).map(Number).sort(function (a, b) { return a - b; });
      }
    };
  }
  return { sheets: sheets, names: names };
}
function requireSheet(workbook, name) {
  if (workbook.sheets[name]) return workbook.sheets[name];
  fail('Sheet "' + name + '" not found in ' + fileLabel + '. Sheets: ' + workbook.names.join(', '));
}

// ── stable ids for the known workbook rows (new rows fall back to a slug of the row name) ──
const BIRIM_KEYS = {
  'veritas - erkek rehberlik': 'veritas',
  'lumina - kiz rehberlik': 'lumina',
  'executive - yonetimsel': 'executive',
  'aurora - bayan yetiskinler': 'aurora',
  'polaris circle - erkek yetiskinler': 'polaris',
  'victoria': 'victoria',
  'civic engagement - dialog': 'civic',
  'corporate development': 'corpdev',
  'pacific youth - erkek gencler': 'pacific',
  'hearts in harmony - bayan gencler': 'hearts',
  'future bridge academy': 'futurebridge',
  'interfaith - mth': 'interfaith',
  'golden bridge - nhsp': 'goldenbridge',
  'bookkeeping - accounting': 'bookkeeping',
  'horizon weekend school': 'horizon',
  'tr': 'tr',
  'summer job': 'summerjob',
  'facility': 'facility',
  'digital engagement': 'digital',
  'family guidance': 'family'
};
const STANDARD_FIXED_KEYS = {
  'tr': 'tr',
  'merkezi': 'merkezi',
  'muhasebeci': 'muhasebeci',
  'victoria kira': 'victoria_kira',
  'bina ve kira giderlerimiz - tax': 'bina_tax',
  'ev destekleri (kiz)': 'ev_kiz',
  'ev destekleri (erkek)': 'ev_erkek',
  'fonlar (kiz rehberlik)': 'fon_kiz_rehberlik',
  'fonlar (erkek rehberlik)': 'fon_erkek_rehberlik',
  'fonlar (executive)': 'fon_executive',
  'fonlar (erkek gencler)': 'fon_erkek_gencler',
  'fonler (bayan gencler)': 'fon_bayan_gencler',
  'fonlar (weekend school)': 'fon_weekend_school',
  'fonlar (mth)': 'fon_mth',
  'burslar - rehberlik': 'burslar_rehberlik',
  'victoria rehberlik ve genel': 'victoria_rehberlik',
  'diyalog butce': 'diyalog_butce'
};
const STANDARD_CAMP_KEYS = {
  'yaz kampi': 'yaz_kampi',
  'kis kampi': 'kis_kampi',
  'bahar yetiskin kamplari': 'bahar_kamplari',
  'summer job': 'summer_job',
  'bayramlar ve kandiller (+kiralamalar)': 'bayramlar',
  'rehberlik kiz kamplar': 'rehberlik_kiz_kamplar',
  'rehberlik erkek kamplar': 'rehberlik_erkek_kamplar'
};
const BINA_ITEM_KEYS = {
  'gelen kira': 'rent_income',
  'gelen utilities + tax': 'utilities_income',
  'mortgage': 'mortgage',
  'elektrik': 'elektrik',
  'su': 'su',
  'gas': 'gas',
  'tax - aylik pay': 'tax',
  'cop tenekeleri': 'cop',
  'asansor bakim': 'asansor',
  'internet - telefon': 'internet',
  'duzensiz giderler (landscpae, pest, hvac)': 'irregular'
};
const BINA_ITEM_DETAILS = {
  'gelen kira': 'Incoming rent',
  'gelen utilities + tax': 'Incoming utilities and tax share'
};

// ── Sheet BIRIMLER: one department per row, one "Budget sources" category holding the four funding columns ──
function parseBirimler(sheet) {
  const headerRow = sheet.rows[1] || {};
  const nameCol = headerRow.A ? 'A' : Object.keys(headerRow).sort(function (a, b) { return colToIndex(a) - colToIndex(b); })[0];
  const cols = { mandatory: '', additional: '', grant: '', own: '' };
  const details = { mandatory: 'Butceden Zorunlu', additional: 'Ek Butce', grant: 'Grant', own: 'Kendi Gelirleri' };
  const headerCols = Object.keys(headerRow).sort(function (a, b) { return colToIndex(a) - colToIndex(b); }).filter(function (col) { return col !== nameCol; });
  headerCols.forEach(function (col) {
    const label = String(headerRow[col].v || '').trim();
    let key = '';
    if (/zorunlu|mandatory/i.test(label)) key = 'mandatory';
    else if (/ek\s*butce|ek\s*bütçe|additional/i.test(label)) key = 'additional';
    else if (/grant/i.test(label)) key = 'grant';
    else if (/kendi\s*geli|own/i.test(label)) key = 'own';
    if (key && !cols[key]) { cols[key] = col; details[key] = label; }
  });
  ['mandatory', 'additional', 'grant', 'own'].forEach(function (key) {
    if (!cols[key]) cols[key] = { mandatory: 'B', additional: 'C', grant: 'D', own: 'E' }[key];
  });
  const rows = [];
  let totals = null;
  let totalRowNumber = 0;
  sheet.rowNumbers().forEach(function (rowNumber) {
    if (rowNumber === 1) return;
    const name = sheet.text(rowNumber, nameCol).trim();
    if (!name) return;
    if (/^toplam/i.test(name)) {
      totalRowNumber = rowNumber;
      totals = {
        mandatory: sheet.num(rowNumber, cols.mandatory) || 0,
        additional: sheet.num(rowNumber, cols.additional) || 0,
        grant: sheet.num(rowNumber, cols.grant) || 0,
        own: sheet.num(rowNumber, cols.own) || 0,
        total: sheet.num(rowNumber, 'F') || 0
      };
      return;
    }
    const key = BIRIM_KEYS[nameKey(name)] || slugifyAscii(name);
    const row = {
      key: key,
      name: name,
      rowNumber: rowNumber,
      mandatory: round2(sheet.num(rowNumber, cols.mandatory) || 0),
      additional: round2(sheet.num(rowNumber, cols.additional) || 0),
      grant: round2(sheet.num(rowNumber, cols.grant) || 0),
      own: round2(sheet.num(rowNumber, cols.own) || 0)
    };
    row.total = round2(row.mandatory + row.additional + row.grant + row.own);
    rows.push(row);
  });
  const fundingLabel = { mandatory: 'Mandatory budget', additional: 'Additional budget', grant: 'Grant', own: 'Own revenue' };
  const departments = rows.map(function (row) {
    const items = [];
    ['mandatory', 'additional', 'grant', 'own'].forEach(function (key) {
      if (row[key] > 0) items.push(item('itm_' + row.key + '_' + key, fundingLabel[key], details[key], 1, 'year', row[key], 'annual', key));
    });
    return department('dep_birim_' + row.key, row.name, '', [category('cat_birim_' + row.key, 'Budget sources', items)]);
  });
  return { departments: departments, rows: rows, totals: totals, totalRowNumber: totalRowNumber };
}

// ── Sheet Standard Giderler: salary block (x2 monthly in column C), monthly fixed rows (column B) and one-time rows (column C only) ──
function parseStandard(sheet) {
  const salaries = [];
  const fixed = [];
  const camps = [];
  const notes = [];
  const summary = { monthlySalaryTotal: null, annualSalaryTotal: null, grandTotal: null, grandTotalRow: 0 };
  let inSalaryBlock = true;
  sheet.rowNumbers().forEach(function (rowNumber) {
    const name = sheet.text(rowNumber, 'A').trim();
    const noteCell = sheet.text(rowNumber, 'G').trim();
    if (noteCell) notes.push(noteCell);
    if (!name) return;
    if (/^aylik toplam/i.test(name)) {
      summary.monthlySalaryTotal = sheet.num(rowNumber, 'C');
      inSalaryBlock = false;
      return;
    }
    if (/^yillik toplam/i.test(name)) {
      summary.annualSalaryTotal = sheet.num(rowNumber, 'C');
      inSalaryBlock = false;
      return;
    }
    if (/^toplam/i.test(name)) {
      summary.grandTotal = sheet.num(rowNumber, 'C');
      summary.grandTotalRow = rowNumber;
      inSalaryBlock = false;
      return;
    }
    const valueB = sheet.num(rowNumber, 'B');
    const valueC = sheet.num(rowNumber, 'C');
    const valueD = sheet.num(rowNumber, 'D');
    const allocation = sheet.text(rowNumber, 'E').trim();
    if (inSalaryBlock) {
      if (valueB !== null && valueB > 0) {
        salaries.push({
          row: rowNumber,
          key: slugifyAscii(name),
          name: name,
          base: round2(valueB),
          doubled: valueC !== null ? round2(valueC) : round2(valueB * 2),
          annual: valueD !== null ? round2(valueD) : round2(valueB * 2 * 12),
          allocation: allocation
        });
      }
      return;
    }
    if (valueB !== null && valueB > 0) {
      fixed.push({ row: rowNumber, key: STANDARD_FIXED_KEYS[nameKey(name)] || slugifyAscii(name), name: name, monthly: round2(valueB), allocation: allocation });
    } else if (valueC !== null && valueC > 0) {
      camps.push({ row: rowNumber, key: STANDARD_CAMP_KEYS[nameKey(name)] || slugifyAscii(name), name: name, amount: round2(valueC), allocation: allocation });
    }
  });

  const salaryItems = salaries.map(function (row) {
    return item('itm_std_sal_' + row.key, row.name, row.allocation, 2, 'payment', row.base, 'monthly', 'mandatory');
  });
  const fixedItems = fixed.map(function (row) {
    return item('itm_std_fix_' + row.key, row.name, row.allocation, 1, 'month', row.monthly, 'monthly', 'mandatory');
  });
  const campItems = camps.map(function (row) {
    return item('itm_std_camp_' + row.key, row.name, row.allocation, 1, 'event', row.amount, 'oneTime', 'mandatory');
  });

  const salaryTotal = round2(salaries.reduce(function (sum, row) { return sum + row.annual; }, 0));
  const fixedTotal = round2(fixed.reduce(function (sum, row) { return sum + row.monthly * 12; }, 0));
  const campTotal = round2(camps.reduce(function (sum, row) { return sum + row.amount; }, 0));
  const inducedTotal = round2(salaryTotal + fixedTotal + campTotal);

  // notes: explain the salary multiplier, the workbook total cell when it disagrees with the rows, and the sheet notes column
  let note = '';
  if (salaries.length) {
    const first = salaries[0];
    note += 'Imported from the workbook sheet ' + sheet.name + '. Salaries keep the x2 monthly multiplier from column C (' +
      first.name + ': 2 x ' + fmt(first.base) + ' = ' + fmt(first.doubled) + ' per month, ' + fmt(first.annual) + ' per year). ';
  } else {
    note += 'Imported from the workbook sheet ' + sheet.name + '. ';
  }
  if (summary.grandTotal !== null && summary.grandTotal !== undefined && round2(summary.grandTotal) !== inducedTotal) {
    const gap = round2(inducedTotal - summary.grandTotal);
    let cut = -1;
    let running = 0;
    for (let i = camps.length - 1; i >= 0; i--) {
      running = round2(running + camps[i].amount);
      if (running === gap) { cut = i; break; }
    }
    const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
    if (cut > 0) {
      const omitted = camps.slice(cut);
      note += 'The workbook total cell C' + summary.grandTotalRow + ' (' + fmt(summary.grandTotal) + ') stops at row ' + (omitted[0].row - 1) +
        ' and leaves out the last ' + (words[omitted.length] || omitted.length) + ' camp rows (' +
        omitted.map(function (row) { return fmt(row.amount); }).join(' + ') + ' = ' + fmt(gap) + '); the induced total of every row is ' + fmt(inducedTotal) + '. ';
    } else {
      note += 'The workbook total cell C' + summary.grandTotalRow + ' (' + fmt(summary.grandTotal) + ') differs from the induced total of every row (' + fmt(inducedTotal) + '). ';
    }
  } else if (summary.grandTotal !== null && summary.grandTotal !== undefined) {
    note += 'The workbook total cell C' + summary.grandTotalRow + ' matches the induced total of every row (' + fmt(inducedTotal) + '). ';
  }
  if (notes.length) note += 'Sheet notes: ' + notes.join('; ') + '.';
  note = note.trim();

  const categories = [];
  if (salaryItems.length) categories.push(category('cat_std_salaries', 'Maaslar', salaryItems));
  if (fixedItems.length) categories.push(category('cat_std_fixed', 'Sabit odemeler', fixedItems));
  if (campItems.length) categories.push(category('cat_std_camps', 'Kamplar ve etkinlikler', campItems));
  const depart = department('dep_standard', sheet.name, note, categories);
  return { department: depart, summary: summary, inducedTotal: inducedTotal, monthlySalaryTotal: round2(salaries.reduce(function (sum, row) { return sum + row.doubled; }, 0)) };
}

// ── Sheet Bina: income lines ("Gelen ...") and expense lines grouped into Utilities & tax, Rent & mortgage and Irregular expenses ──
function parseBina(sheet) {
  const groups = { utilities: [], rent: [], irregular: [] };
  const rows = [];
  let monthlyNet = null;
  sheet.rowNumbers().forEach(function (rowNumber) {
    const name = sheet.text(rowNumber, 'A').trim();
    if (!name) return;
    if (/^aylik/i.test(name)) {
      const value = sheet.num(rowNumber, 'C');
      if (value !== null) monthlyNet = round2(value);
      return;
    }
    const amount = sheet.num(rowNumber, 'C');
    if (amount === null || amount <= 0) return;
    const lower = name.toLowerCase();
    const income = /^gelen\b/i.test(name);
    let group = 'utilities';
    if (/duzensiz|düzensiz|irregular/.test(lower)) group = 'irregular';
    else if (/kira|mortgage|\brent\b/.test(lower)) group = 'rent';
    const key = BINA_ITEM_KEYS[nameKey(name)] || slugifyAscii(name);
    const entry = {
      row: rowNumber,
      key: key,
      group: group,
      income: income,
      item: item('itm_bina_' + key, name, BINA_ITEM_DETAILS[nameKey(name)] || '', 1, 'month', round2(amount), 'monthly', 'mandatory', income ? 'income' : 'expense')
    };
    groups[group].push(entry);
    rows.push(entry);
  });

  const groupIds = {
    utilities: { id: 'cat_bina_utilities', name: 'Utilities & tax' },
    rent: { id: 'cat_bina_rent', name: 'Rent & mortgage' },
    irregular: { id: 'cat_bina_irregular', name: 'Irregular expenses' }
  };
  const categories = [];
  ['utilities', 'rent', 'irregular'].forEach(function (group) {
    if (groups[group].length) categories.push(category(groupIds[group].id, groupIds[group].name, groups[group].map(function (entry) { return entry.item; })));
  });

  const totals = { rentIncome: 0, utilitiesIncome: 0, utilitiesExpense: 0, mortgage: 0, irregular: 0 };
  rows.forEach(function (entry) {
    const amount = entry.item.unitCost;
    if (entry.group === 'rent') {
      if (entry.income) totals.rentIncome += amount; else totals.mortgage += amount;
    } else if (entry.group === 'utilities') {
      if (entry.income) totals.utilitiesIncome += amount; else totals.utilitiesExpense += amount;
    } else {
      totals.irregular += amount;
    }
  });
  const incomeTotal = round2(totals.rentIncome + totals.utilitiesIncome);
  const expenseTotal = round2(totals.mortgage + totals.utilitiesExpense + totals.irregular);
  const net = round2(incomeTotal - expenseTotal);
  const utilitiesNet = round2(totals.utilitiesIncome - totals.utilitiesExpense);

  const note = 'Imported from the workbook sheet ' + sheet.name + '. Income is ' + fmt(totals.rentIncome) + ' rent + ' + fmt(totals.utilitiesIncome) +
    ' utilities and tax = ' + fmt(incomeTotal) + ' per month. Expenses are ' + fmt(totals.mortgage) + ' mortgage + ' + fmt(totals.utilitiesExpense) +
    ' utilities and tax + ' + fmt(totals.irregular) + ' irregular = ' + fmt(expenseTotal) + ' per month. Monthly net: ' + fmt(net) +
    ' (' + fmt(net * 12) + ' per year); the Utilities & tax group alone is ' + fmt(utilitiesNet) + ' per month.';
  const depart = department('dep_bina', sheet.name, note, categories);
  return { department: depart, incomeTotal: incomeTotal, expenseTotal: expenseTotal, net: net, monthlyNet: monthlyNet };
}

// ── build the importable backup ──
if (!fs.existsSync(xlsxPath)) fail('Workbook not found: ' + xlsxPath);
const workbook = loadWorkbook(fs.readFileSync(xlsxPath));
const birimler = parseBirimler(requireSheet(workbook, 'BIRIMLER'));
const standard = parseStandard(requireSheet(workbook, 'Standard Giderler'));
const bina = parseBina(requireSheet(workbook, 'Bina'));

const facilityRow = birimler.rows.filter(function (row) { return row.key === 'facility'; })[0];
const companyNotes = 'Workbook baseline from "' + fileLabel + '". Sheet BIRIMLER became ' + birimler.rows.length +
  ' departments with funding items (Mandatory, Additional, Grant, Own revenue); sheet Standard Giderler became fixed expenses split into Maaslar, Sabit odemeler and Kamplar ve etkinlikler; sheet Bina became the building cash flow with income and expense lines. Facility appears both as a BIRIMLER row (' +
  fmt(facilityRow ? facilityRow.mandatory : 0) + ' mandatory + ' + fmt(facilityRow ? facilityRow.own : 0) + ' own revenue) and as the Bina sheet (' +
  fmt(bina.expenseTotal * 12) + ' expenses, ' + fmt(bina.incomeTotal * 12) + ' income, ' + fmt(bina.net * 12) + ' net) because the workbook keeps them apart; merge or edit as needed.';

const data = {
  schema: 'company-budget-builder',
  version: 2,
  company: {
    name: options.company || ('Budget - ' + fileBase),
    fiscalYear: String(options.year || new Date().getFullYear()),
    currency: options.currency || 'USD',
    preparedBy: 'Workbook baseline',
    notes: companyNotes
  },
  departments: birimler.departments.concat([standard.department, bina.department]),
  updatedAt: new Date().toISOString()
};

// ── verification: recompute every total with the same induction rule as the tool ──
function factorOf(entry) {
  if (entry.frequency === 'monthly') return 12;
  if (entry.frequency === 'quarterly') return 4;
  if (entry.frequency === 'semiAnnual') return 2;
  if (entry.frequency === 'custom') return entry.customTimes;
  return 1;
}
function amountOf(entry) { return round2(entry.quantity * entry.unitCost * factorOf(entry)); }
function computeDepartment(dep) {
  let expense = 0, income = 0, items = 0;
  const funding = { mandatory: 0, additional: 0, grant: 0, own: 0 };
  dep.categories.forEach(function (cat) {
    cat.items.forEach(function (entry) {
      items += 1;
      const amount = amountOf(entry);
      if (entry.direction === 'income') { income += amount; return; }
      expense += amount;
      funding[entry.funding] += amount;
    });
  });
  return { expense: round2(expense), income: round2(income), net: round2(income - expense), items: items, funding: funding };
}

const totals = { expense: 0, income: 0, mandatory: 0, additional: 0, grant: 0, own: 0, categories: 0, items: 0 };
const byId = {};
data.departments.forEach(function (dep) {
  const sum = computeDepartment(dep);
  byId[dep.id] = sum;
  totals.expense += sum.expense;
  totals.income += sum.income;
  totals.mandatory += sum.funding.mandatory;
  totals.additional += sum.funding.additional;
  totals.grant += sum.funding.grant;
  totals.own += sum.funding.own;
  totals.categories += dep.categories.length;
  totals.items += sum.items;
});
Object.keys(totals).forEach(function (key) { totals[key] = round2(totals[key]); });

// structural checks: workbook total rows must agree with the induced items, and every id must be valid and unique
const problems = [];
const warnings = [];
function expectEqual(label, actual, expected) {
  if (round2(actual) !== round2(expected)) problems.push(label + ': got ' + fmt(actual) + ', workbook says ' + fmt(expected));
}
const birimInduced = { mandatory: 0, additional: 0, grant: 0, own: 0, total: 0 };
birimler.rows.forEach(function (row) {
  birimInduced.mandatory += row.mandatory;
  birimInduced.additional += row.additional;
  birimInduced.grant += row.grant;
  birimInduced.own += row.own;
  birimInduced.total += row.total;
});
if (birimler.totals) {
  expectEqual('BIRIMLER total row mandatory', birimInduced.mandatory, birimler.totals.mandatory);
  expectEqual('BIRIMLER total row additional', birimInduced.additional, birimler.totals.additional);
  expectEqual('BIRIMLER total row grant', birimInduced.grant, birimler.totals.grant);
  expectEqual('BIRIMLER total row own revenue', birimInduced.own, birimler.totals.own);
  expectEqual('BIRIMLER total row total', birimInduced.total, birimler.totals.total);
} else {
  warnings.push('BIRIMLER has no TOPLAM row to compare against');
}
if (standard.summary.grandTotal !== null && standard.summary.grandTotal !== undefined && round2(standard.summary.grandTotal) !== standard.inducedTotal) {
  warnings.push('Standard Giderler total cell C' + standard.summary.grandTotalRow + ' shows ' + fmt(standard.summary.grandTotal) + ' but the rows add up to ' + fmt(standard.inducedTotal));
}
if (standard.summary.monthlySalaryTotal !== null && standard.summary.monthlySalaryTotal !== undefined) {
  expectEqual('Standard Giderler monthly salary total', standard.monthlySalaryTotal, standard.summary.monthlySalaryTotal);
}
if (bina.monthlyNet !== null && bina.monthlyNet !== undefined) {
  expectEqual('Bina monthly net', bina.net, bina.monthlyNet);
}

const seen = {};
data.departments.forEach(function (dep) {
  [dep.id].concat(
    dep.categories.map(function (cat) { return cat.id; }),
    dep.categories.reduce(function (all, cat) { return all.concat(cat.items.map(function (entry) { return entry.id; })); }, [])
  ).forEach(function (id) {
    if (!/^[A-Za-z0-9_-]{3,64}$/.test(id) || seen[id]) problems.push('bad or duplicate id: ' + id);
    seen[id] = true;
  });
});
data.departments.forEach(function (dep) {
  dep.categories.forEach(function (cat) {
    cat.items.forEach(function (entry) {
      if (!(entry.unitCost > 0)) problems.push('item ' + entry.id + ' has no positive amount');
      if (['mandatory', 'additional', 'grant', 'own'].indexOf(entry.funding) === -1) problems.push('item ' + entry.id + ' has an unknown funding value');
      if (['expense', 'income'].indexOf(entry.direction) === -1) problems.push('item ' + entry.id + ' has an unknown direction');
    });
  });
});

if (problems.length) {
  problems.forEach(function (line) { console.error('MISMATCH ' + line); });
  process.exit(1);
}
warnings.forEach(function (line) { console.log('NOTE ' + line); });

// ── write the importable backup ──
fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2) + '\n', 'utf8');

// ── seed the test harness sample block when converting the bundled workbook ──
let harnessNote = 'Harness sample not changed';
if (isBundled && options.harness) {
  const harness = fs.readFileSync(harnessPath, 'utf8');
  const startMarker = '/* SAMPLE_DATA_START */';
  const endMarker = '/* SAMPLE_DATA_END */';
  const startIndex = harness.indexOf(startMarker);
  const endIndex = harness.indexOf(endMarker);
  if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) fail('SAMPLE_DATA markers not found in test-harness.html');
  const prettyBlock = '    ' + startMarker + '\n    var data = ' + JSON.stringify(data, null, 2).replace(/\n/g, '\n    ') + ';\n    ' + endMarker;
  fs.writeFileSync(harnessPath, harness.slice(0, startIndex) + prettyBlock + harness.slice(endIndex + endMarker.length), 'utf8');
  harnessNote = 'Injected sample into ' + harnessPath;
}

console.log('OK departments=' + data.departments.length + ' categories=' + totals.categories + ' items=' + totals.items +
  ' expenses=' + fmt(totals.expense) + ' mandatory=' + fmt(totals.mandatory) + ' additional=' + fmt(totals.additional) +
  ' grant=' + fmt(totals.grant) + ' own=' + fmt(totals.own) + ' income=' + fmt(totals.income) + ' net=' + fmt(round2(totals.income - totals.expense)));
console.log('Sheets read: ' + workbook.names.join(', '));
console.log('Wrote ' + jsonPath);
console.log(harnessNote);
