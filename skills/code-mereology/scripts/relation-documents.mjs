// 讀取設計文件的必要標頭與可由腳本辨識的正文語法。

import path from 'node:path';

import { scanInlineMarkdown } from './markdown-inline.mjs';
import { readLines } from './read-lines.mjs';

// plan 與 perf 旁檔只用在模組文件，組裝主題可以用這些字詞結尾。
export const DESIGN_NAME = /^(?:bd-.+|sd-(?!.*-(?:plan|perf)\.md$).+)\.md$/;

// 三個鍵必須各出現一次，並依其宣告順序排列。
const HEADER_KEY = /^- `(parts|depends|tags)`:(.*)$/;
const HEADER_ORDER = ['parts', 'depends', 'tags'];

// 關係使用單行 inline link。planned 標記沿用 list-planned 對空白的判定。
const RELATION_ITEM = /^ {2,}- \[([^\][\r\n]+)\]\(([^()\p{White_Space}\u001c-\u001f]+)\)([\p{White_Space}\u001c-\u001f]*\(planned\))?:(?: (.*))?$/u;

// 檔名的第二段寫出文件的角色。
const ROLE_NAME = /^(?:bd-(forest|tree)|sd-(bough|leaf))-.+\.md$/;

/** 判斷一個實際檔名是否屬於文件關係圖。 */
export function isDesignFile(name) {
  return DESIGN_NAME.test(name);
}

/**
 * 從檔名取出文件的角色。
 *
 * @param {string} name 不含目錄的檔名，例如 `sd-leaf-reader.md`。
 * @returns {'forest'|'tree'|'bough'|'leaf'|undefined} 檔名沒有寫出角色時是 undefined。
 */
export function roleOf(name) {
  const matched = ROLE_NAME.exec(name);
  return matched?.[1] ?? matched?.[2];
}

/** 找出 H1 後的第一行，略過空行與開頭的選用 frontmatter。 */
function headerStart(lines) {
  let index = lines.findIndex(line => line.trim() !== '');
  if (lines[index] === '---') {
    const end = lines.findIndex((line, number) => number > index && /^(?:---|\.\.\.)[ \t]*$/.test(line));
    if (end < 0) return -1;
    index = lines.findIndex((line, number) => number > end && line.trim() !== '');
  }
  return /^# +\S/.test(lines[index] ?? '') ? index + 1 : -1;
}

/** 解析標頭的 tag 清單，保留每個 tag 的宣告行號。 */
function readTags(value, line, report) {
  if (!/^ *(?:`[^`]+`(?:, *`[^`]+`)*)? *$/.test(value)) {
    report('invalid tags list', line);
    return [];
  }
  return [...value.matchAll(/`([^`]+)`/g)].map(match => ({ name: match[1], line }));
}

/** 解析一筆組成或依賴，並在格式、說明或 label 有誤時拒絕該項。 */
function readRelation(text, { kind, line, labels }, report) {
  const matched = RELATION_ITEM.exec(text);
  if (!matched) {
    report('invalid relation item', line);
    return null;
  }
  const [, label, target, planned, description] = matched;
  if (!description?.trim() || description.includes('\t')) {
    report('invalid relation description', line);
    return null;
  }
  if (scanInlineMarkdown(description).links.length > 0) {
    report('invalid relation item: description contains a second link', line);
    return null;
  }
  if (labels.has(label)) {
    report('duplicate label "' + label + '"', line);
    return null;
  }
  labels.add(label);
  return { kind, line, target, planned: Boolean(planned), description };
}

/** 解析三鍵區塊，並保留正文起點、可識別的關係與驗證用資訊。 */
function readHeader(lines, report) {
  const start = headerStart(lines);
  if (start < 0) {
    report('missing relation header: expected an H1 heading');
    return null;
  }
  const partial = lines[start]?.startsWith('> `code-mereology-partial`:') ?? false;
  const result = { partial, labels: new Set(), relations: [], tags: [], partsLine: 0, hasParts: false, hasDepends: false, bodyStart: lines.length };
  let position = 0;
  let valid = true;
  for (let index = start + Number(partial); index < lines.length; index++) {
    const text = lines[index];
    if (text.startsWith('## ')) {
      result.bodyStart = index;
      break;
    }
    if (!text.trim()) continue;
    const line = index + 1;
    const key = HEADER_KEY.exec(text);
    if (key) {
      const [, kind, value] = key;
      if (kind !== HEADER_ORDER[position] || (kind !== 'tags' && value.trim())) {
        report('invalid relation header: expected parts, depends, tags in order', line);
        return null;
      }
      position++;
      if (kind === 'parts') result.partsLine = line;
      if (kind === 'tags') result.tags = readTags(value, line, report);
      continue;
    }
    if (/^ {2,}- /.test(text) && position > 0 && position < 3) {
      const kind = HEADER_ORDER[position - 1];
      if (kind === 'parts') result.hasParts = true;
      if (kind === 'depends') result.hasDepends = true;
      const entry = readRelation(text, { kind, line, labels: result.labels }, report);
      if (entry) result.relations.push(entry);
      continue;
    }
    report('invalid content in relation header', line);
    valid = false;
  }
  if (position !== HEADER_ORDER.length) {
    report('missing relation header keys: expected parts, depends, tags', start + 1);
    valid = false;
  }
  return valid ? result : null;
}

/** 將行首縮排與容器標記間的 tab 展開至整行的四欄邊界。 */
function expandPrefix(line) {
  return line.replace(/^(?:[ \t>]|[-+*](?=[ \t])|\d{1,9}[.)](?=[ \t]))*/, prefix => {
    let expanded = '';
    for (const char of prefix) expanded += char === '\t' ? ' '.repeat(4 - expanded.length % 4) : char;
    return expanded;
  });
}

/** 找出相對於目前容器的 fence 字元、長度與後綴。 */
function fenceOf(content) {
  return /^ {0,3}((?:`{3,}|~{3,}))(.*)$/.exec(content);
}

// Markdown 的空行只含空格與 tab。
const BLANK = /^[ \t]*$/;

// Markdown 的區塊起點優先於一併檢查相鄰文字行。
const HEADING = /^ {0,3}#{1,6}(?:[ \t]|$)/;
const UNDERLINE = /^ {0,3}(?:=+|-+)[ \t]*$/;
const THEMATIC_BREAK = /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const LIST_ITEM = /^ {0,3}(?:[-+*]|\d{1,9}[.)])(?=[ \t]|$)/;
const QUOTE = /^ {0,3}>[ \t]?/;
const HTML_COMMENT = /^ {0,3}<!--/;
const INDENTED = /^ {4}/;
const TABLE_DELIMITER = /^[ \t]*\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;

/** 無標記的續行只有在段落仍開啟、該行未開新區塊時才屬於原容器。 */
function canContinue(text) {
  return !BLANK.test(text) && !HEADING.test(text) && !UNDERLINE.test(text)
    && !THEMATIC_BREAK.test(text) && !LIST_ITEM.test(text) && !QUOTE.test(text) && !HTML_COMMENT.test(text) && !fenceOf(text);
}

/** 取出已開啟容器後的文字，並回報段落續行是否省略了容器標記。 */
function continueContainers(line, state) {
  let text = expandPrefix(line);
  for (const [index, container] of state.containers.entries()) {
    const prefix = container === 'quote' ? QUOTE.exec(text)?.[0] : ' '.repeat(container);
    if (prefix && (text.startsWith(prefix) || (container !== 'quote' && BLANK.test(text)))) {
      text = text.slice(prefix.length);
      continue;
    }
    if (state.paragraph && canContinue(text)) return { text, lazy: true };
    state.containers.length = index;
    state.paragraph = false;
    state.columns = 0;
    state.literal = null;
    break;
  }
  return { text, lazy: false };
}

/** 判斷列表標記可否中斷段落。空列表項及起始編號不是 1 的項目不可中斷。 */
function canInterruptParagraph(marker, remainder) {
  const [number = '1'] = /\d+/.exec(marker) ?? [];
  return !BLANK.test(remainder) && Number(number) === 1;
}

/** 開啟新的引文與列表容器，保留容器內的原始縮排。 */
function openContainers(content, state) {
  let text = content;
  while (!THEMATIC_BREAK.test(text)) {
    const quote = QUOTE.exec(text)?.[0];
    const item = quote ? undefined : LIST_ITEM.exec(text)?.[0];
    if (!quote && !item) break;
    if (item && state.paragraph && !canInterruptParagraph(item, text.slice(item.length))) break;
    state.paragraph = false;
    state.columns = 0;
    if (quote) {
      state.containers.push('quote');
      text = text.slice(quote.length);
      continue;
    }
    const remainder = text.slice(item.length);
    const padding = /^ */.exec(remainder)[0].length;
    const inner = !BLANK.test(remainder) && padding <= 4 ? padding : 1;
    state.containers.push(item.length + inner);
    text = remainder.slice(inner);
    state.emptyItem = BLANK.test(text) ? state.containers.length : 0;
  }
  return text;
}

/** 標記行沒有內容，且下一行是空行時，關閉該列表項。 */
function closeEmptyItem(text, state) {
  if (BLANK.test(text) && state.emptyItem === state.containers.length) state.containers.pop();
  state.emptyItem = 0;
}

/** 略過已開啟的程式碼或 HTML 註解，直到各自的區塊終點。 */
function consumeLiteral(text, state) {
  if (state.literal === 'comment') {
    if (text.includes('-->')) state.literal = null;
    return true;
  }
  if (state.literal === 'indent') {
    if (BLANK.test(text) || INDENTED.test(text)) return true;
    state.literal = null;
    return false;
  }
  const fence = state.literal;
  if (!fence) return false;
  const close = fenceOf(text);
  if (close?.[1][0] === fence[0] && close[1].length >= fence.length && BLANK.test(close[2])) state.literal = null;
  return true;
}

/** 只讓非空文字區塊進入行內語法檢查。 */
function bodyLine(line, state) {
  const { text: content, lazy } = continueContainers(line, state);
  if (state.emptyItem) closeEmptyItem(content, state);
  if (consumeLiteral(content, state)) return null;
  const text = openContainers(content, state);
  const fence = fenceOf(text);
  const opensComment = HTML_COMMENT.test(text);
  if (fence && (fence[1][0] !== '`' || !fence[2].includes('`'))) state.literal = fence[1];
  else if (!state.paragraph && INDENTED.test(text)) state.literal = 'indent';
  else if (opensComment && !text.includes('-->')) state.literal = 'comment';
  if (state.literal || opensComment || BLANK.test(text) || THEMATIC_BREAK.test(text) || (state.paragraph && UNDERLINE.test(text))) {
    state.paragraph = false;
    state.columns = 0;
    return null;
  }
  const heading = HEADING.test(text);
  if (heading) state.columns = 0;
  const continuesParagraph = state.paragraph;
  state.paragraph = !heading && !state.columns;
  return { text, startsBlock: !continuesParagraph || !state.paragraph, lazy, columns: state.columns };
}

/** 依前面沒有反斜線的直線切分表格的一列，略過兩端的外框。 */
function tableCells(row) {
  const text = row.replace(/^[ \t]+|[ \t]+$/g, '');
  const cells = text.split(/(?<!\\)\|/);
  if (text.startsWith('|')) cells.shift();
  if (/(?<!\\)\|$/.test(text)) cells.pop();
  return cells;
}

/** 計算分隔列宣告的欄數。未與上一行的表頭構成表格時回傳 0。 */
function tableColumns(line, header) {
  if (!line || line.startsBlock || line.lazy || header === undefined || !TABLE_DELIMITER.test(line.text)) return 0;
  if (INDENTED.test(line.text)) return 0;
  const { length } = tableCells(line.text);
  return length === tableCells(header).length ? length : 0;
}

/** 將表格的一列分成各自檢查的格，略過超出表頭欄數的格。 */
function* rowBlocks(row, columns, firstLine) {
  for (const text of tableCells(row).slice(0, columns)) yield { text, firstLine };
}

/** 以空行、程式碼、Markdown 容器邊界及表格的格分開正文區塊，保留區塊起始行號。 */
function* bodyBlocks(lines, bodyStart) {
  // - containers 由外到內排列。列表記住續行縮排。
  // - literal 記住程式碼 fence 的標記，或 indent 與 comment 兩種字面區塊。
  // - paragraph 表示段落仍可續行。
  // - columns 是目前表格的欄數，0 表示不在表格內。
  // - emptyItem 是剛開啟的空列表項所在的容器深度，0 表示沒有。
  const state = { containers: [], literal: null, paragraph: false, columns: 0, emptyItem: 0 };
  let block = [];
  let firstLine = bodyStart + 1;
  for (let index = bodyStart; index < lines.length; index++) {
    const line = bodyLine(lines[index], state);
    const columns = tableColumns(line, block.at(-1));
    const header = columns ? block.pop() : undefined;
    if (!line || line.startsBlock || columns) {
      yield { text: block.join('\n'), firstLine };
      block = [];
      firstLine = index + 1;
    }
    if (columns) {
      Object.assign(state, { columns, paragraph: false });
      yield* rowBlocks(header, columns, index);
    } else if (line?.columns) {
      yield* rowBlocks(line.text, line.columns, index + 1);
    } else if (line) {
      block.push(line.text);
    }
  }
  yield { text: block.join('\n'), firstLine };
}

/** 判斷正文連結是否指向 repository 內的另一份設計文件。 */
function isOtherDesignLink(target, file) {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(target)) return false;
  let name = target.split(/[?#]/, 1)[0];
  if (!name) return false;
  try {
    name = decodeURIComponent(name);
  } catch {
    // 路徑含字面的百分比符號時，沿用原始內容。
  }
  const resolved = path.posix.normalize(name.startsWith('/') ? name.slice(1) : path.posix.join(path.posix.dirname(file), name));
  return resolved !== file && resolved !== '..' && !resolved.startsWith('../') && isDesignFile(path.posix.basename(resolved));
}

/** 依符號起點的順序回報正文區塊的違規連結和斜體。 */
function checkBodyBlock({ text, firstLine }, { file, labels }, report) {
  const { links, emphasis } = scanInlineMarkdown(text);
  const errors = [];
  for (const { start, target } of links) {
    if (isOtherDesignLink(target, file)) errors.push({ start, message: 'design document link belongs in the relation header' });
  }
  for (const { start, end, char, combined } of emphasis) {
    const label = text.slice(start + 1, end - 1);
    if (char === '_' || combined) {
      errors.push({ start, message: 'unsupported emphasis; use *label* for design document mentions' });
    } else if (!labels.has(label)) {
      errors.push({ start, message: 'unknown label "' + label.replaceAll('\n', ' ') + '" in body emphasis; name a document absent from the header in plain text, and use bold for other emphasis' });
    }
  }
  for (const { start, message } of errors.sort((left, right) => left.start - right.start)) {
    report(message, firstLine + text.slice(0, start).split('\n').length - 1);
  }
}

/**
 * 讀取文件並驗證可辨識的 Markdown，保留可供關係圖使用的資料。
 *
 * @param {string} root 檔案所在 repository 的實體目錄。
 * @param {string} file 相對於 root 的正斜線路徑。
 * @param {(file: string, message: string, line?: number) => void} report 記錄錯誤。
 * @returns {object|null} 可用標頭，或無法讀取、辨識時的 null。
 */
export function readRelationDocument(root, file, report) {
  const reportHere = (message, line) => report(file, message, line);
  let lines;
  try {
    lines = readLines(path.join(root, file));
  } catch (error) {
    reportHere(error.message);
    return null;
  }
  const header = readHeader(lines, reportHere);
  if (!header) return null;
  const document = { file, ...header };
  for (const block of bodyBlocks(lines, header.bodyStart)) checkBodyBlock(block, document, reportHere);
  return document;
}
