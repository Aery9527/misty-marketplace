// 辨識單個 Markdown 文字區塊中的行內連結與強調，保留診斷用的字元位置。

// CommonMark 允許以反斜線跳脫 ASCII 標點。
const LINK_CHARACTER = /\\([!-/:-@[-`{-~])|&#(?:x([0-9a-f]{1,6})|([0-9]{1,7}));|&([a-z][a-z0-9]*);/gi;
// 只有可改變檔名辨識或 URI 結構的命名字元需要還原。
const PATH_ENTITIES = new Map([
  ['period', '.'], ['sol', '/'], ['bsol', '\\'], ['colon', ':'], ['num', '#'],
  ['quest', '?'], ['percnt', '%'], ['lpar', '('], ['rpar', ')'], ['amp', '&'], ['AMP', '&'],
  ['Tab', '\t'], ['NewLine', '\n'],
]);
const LINK_SPACE = /[ \t\n]/;
// GFM 的標點是 ASCII 標點與 Unicode P 類，不含 emoji 等 S 類符號。
const PUNCTUATION = /[!-/:-@[-`{-~\p{P}]/u;
// 開始與結束標籤。語法空白只含空格、tab 與換行。
const HTML_TAG = /<\/[a-z][a-z0-9-]*[ \t\n]*>|<[a-z][a-z0-9-]*(?:[ \t\n]+[a-z_:][a-z0-9_.:-]*(?:[ \t\n]*=[ \t\n]*(?:[^ \t\n"'=<>`]+|'[^']*'|"[^"]*"))?)*[ \t\n]*\/?>/;
// 反斜線跳脫、code span、HTML 註解、autolink 與一般連結共用同一個掃描位置。
const MARKDOWN_TOKEN = /\\[!-/:-@[-`{-~]|`+|<!--(?:>|->|[\s\S]*?-->)|<[a-z][a-z0-9+.-]{1,31}:[^<>\x00-\x20]*>|<[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?>|[\[\]]/;
// 各種行內語法與 HTML 標籤由左至右擇一辨識。
const INLINE_TOKEN = new RegExp(MARKDOWN_TOKEN.source + '|' + HTML_TAG.source, 'gi');

/** 在切分 URI 前還原 Markdown 跳脫和字元參照。 */
function decodeLinkTarget(target) {
  return target.replace(LINK_CHARACTER, (raw, escaped, hex, decimal, name) => {
    if (escaped !== undefined) return escaped;
    if (name !== undefined) return PATH_ENTITIES.get(name) ?? raw;
    const code = hex === undefined ? Number(decimal) : Number.parseInt(hex, 16);
    if (!code || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return '\ufffd';
    return String.fromCodePoint(code);
  });
}

/** 找出同長度的下一段反引號，以配對 code span。 */
function nextBackticks(runs, minimum) {
  let left = 0;
  let right = runs.length;
  while (left < right) {
    const middle = Math.floor((left + right) / 2);
    if (runs[middle] < minimum) left = middle + 1;
    else right = middle;
  }
  return runs[left];
}

/** 依長度索引 code span 的反引號位置。 */
function codeDelimiters(text) {
  const delimiters = new Map();
  for (const { 0: run, index } of text.matchAll(/`+/g)) {
    if (!delimiters.has(run.length)) delimiters.set(run.length, []);
    delimiters.get(run.length).push(index);
  }
  return delimiters;
}

/** 前進至下一個連結欄位或右括號。 */
function skipLinkSpace(text, start) {
  while (start < text.length && LINK_SPACE.test(text[start])) start++;
  return start;
}

/** 讀取角括號中的目標或內含成對括號的目標。 */
function destinationRange(text, start) {
  if (text[start] === '<') {
    const end = text.indexOf('>', start + 1);
    if (end < 0 || /[<\n]/.test(text.slice(start + 1, end))) return null;
    return { start: start + 1, end, after: end + 1 };
  }
  let end = start;
  let depth = 0;
  for (; end < text.length; end++) {
    const char = text[end];
    if (/[\x00-\x20\x7f]/.test(char) || (char === ')' && depth === 0)) break;
    if (char === '(') depth++;
    if (char === ')') depth--;
  }
  return depth === 0 ? { start, end, after: end } : null;
}

/** 確認目標與選用 title 後有對應的右括號。 */
function linkEnd(text, afterDestination) {
  const start = skipLinkSpace(text, afterDestination);
  if (text[start] === ')') return start + 1;
  if (start === afterDestination) return null;
  const opening = text[start];
  if (opening !== '"' && opening !== "'" && opening !== '(') return null;
  const close = text.indexOf(opening === '(' ? ')' : opening, start + 1);
  if (close < 0 || (opening === '(' && text.slice(start + 1, close).includes('('))) return null;
  const end = skipLinkSpace(text, close + 1);
  return text[end] === ')' ? end + 1 : null;
}

/** 從連結文字後讀取目標與 title。這兩個欄位不使用 code span 語法。 */
function readLink(text, escaped, afterLabel) {
  if (escaped[afterLabel] !== '(') return null;
  const destination = destinationRange(escaped, skipLinkSpace(escaped, afterLabel + 1));
  const end = destination && linkEnd(escaped, destination.after);
  if (end === null) return null;
  return { target: decodeLinkTarget(text.slice(destination.start, destination.end)), afterLabel, end };
}

/** 讀取字面範圍的終點。未配對的反引號仍是正文文字。 */
function literalEnd(token, delimiters, after) {
  if (!token.startsWith('`')) return after;
  const close = nextBackticks(delimiters.get(token.length) ?? [], after);
  return close === undefined ? null : close + token.length;
}

/** 同步辨識連結與字面範圍，讓後續斜體檢查能略過非文字語法。 */
function inlineSpans(text) {
  const tokens = new RegExp(INLINE_TOKEN);
  const escaped = text.replace(/\\[!-/:-@[-`{-~]/g, ';;');
  const delimiters = codeDelimiters(text);
  const open = [];
  const links = [];
  const hidden = [];
  for (let token; (token = tokens.exec(text));) {
    const { 0: marker, index } = token;
    if (marker === '[') {
      open.push({ start: index, image: escaped[index - 1] === '!', active: true });
      continue;
    }
    if (marker !== ']') {
      const end = literalEnd(marker, delimiters, tokens.lastIndex);
      if (end === null) continue;
      hidden.push({ start: index, end });
      tokens.lastIndex = end;
      continue;
    }
    const bracket = open.pop();
    const link = bracket?.active && readLink(text, escaped, index + 1);
    if (!link) continue;
    links.push({ ...bracket, ...link });
    hidden.push({ start: link.afterLabel, end: link.end });
    tokens.lastIndex = link.end;
    if (!bracket.image) for (const parent of open) parent.active = parent.image;
  }
  return { links, hidden };
}

/** 遮蔽已解析的非文字範圍，維持字元偏移和換行。 */
function maskSyntax(text, hidden) {
  const chunks = [];
  let start = 0;
  for (const range of hidden) {
    const { start: from, end } = range;
    chunks.push(text.slice(start, from), text.slice(from, end).replace(/[^\n]/g, ';'));
    start = end;
  }
  return chunks.join('') + text.slice(start);
}

/** 依標點、空白與標記種類判斷強調符號可開啟或關閉哪一側。 */
function emphasisDelimiter(text, marker, start) {
  const end = start + marker.length;
  const before = [...text.slice(Math.max(0, start - 2), start)].at(-1) ?? '\n';
  const [after = '\n'] = text.slice(end, end + 2);
  const beforeSpace = /\s/u.test(before);
  const afterSpace = /\s/u.test(after);
  const beforePunctuation = PUNCTUATION.test(before);
  const afterPunctuation = PUNCTUATION.test(after);
  const left = !afterSpace && (!afterPunctuation || beforeSpace || beforePunctuation);
  const right = !beforeSpace && (!beforePunctuation || afterSpace || afterPunctuation);
  const asterisk = marker[0] === '*';
  return {
    start, end, char: marker[0], width: marker.length, remaining: marker.length,
    opens: left && (asterisk || !right || beforePunctuation),
    closes: right && (asterisk || !left || afterPunctuation),
  };
}

/** 排除不能構成強調的符號配對，包括兩側可雙向配對時的三倍數限制。 */
function canPair(open, close) {
  if (open.char !== close.char || open.label !== close.label) return false;
  if (!open.closes && !close.opens) return true;
  return (open.width + close.width) % 3 !== 0 || (open.width % 3 === 0 && close.width % 3 === 0);
}

/** 取出此關閉符號形成的斜體或粗體範圍。 */
function closeEmphasis(open, close, spans) {
  while (close.remaining > 0) {
    const index = open.findLastIndex(candidate => canPair(candidate, close));
    if (index < 0) return;
    const match = open[index];
    const width = match.remaining >= 2 && close.remaining >= 2 ? 2 : 1;
    const start = match.start + match.remaining - width;
    const end = close.end - close.remaining;
    spans.push({ start, end: end + width, width, char: match.char });
    match.remaining -= width;
    close.remaining -= width;
    open.length = index + Number(match.remaining > 0);
  }
}

/** 辨識實際成對的斜體與粗體標記，區分一般粗體與疊用的斜體。 */
function emphasisSpans(text, links) {
  const open = [];
  const spans = [];
  // 內部的 delimiter 只能配對同一個連結或圖片的文字範圍。
  const linkLabels = links.slice().sort((left, right) => left.start - right.start);
  for (const { 0: marker, index } of text.matchAll(/\*+|_+/g)) {
    const delimiter = emphasisDelimiter(text, marker, index);
    delimiter.label = linkLabels.findLast(link => link.start < index && index < link.afterLabel - 1);
    if (delimiter.closes) closeEmphasis(open, delimiter, spans);
    if (delimiter.opens && delimiter.remaining) {
      delimiter.start = delimiter.end - delimiter.remaining;
      open.push(delimiter);
    }
  }
  const bold = spans.filter(span => span.width === 2);
  return spans.filter(span => span.width === 1).map(span => ({
    ...span,
    combined: bold.some(strong => strong.start < span.end && strong.end > span.start),
  }));
}

/** 讀取單個 Markdown 文字區塊的行內連結與斜體。 */
export function scanInlineMarkdown(text) {
  const { links, hidden } = inlineSpans(text);
  return {
    links: links.filter(link => !link.image),
    emphasis: emphasisSpans(maskSyntax(text, hidden), links),
  };
}
