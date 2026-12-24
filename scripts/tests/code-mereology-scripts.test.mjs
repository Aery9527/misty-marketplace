// 驗證 code-mereology 隨附的腳本。執行 `node --test "scripts/tests/*.test.mjs"`。

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { count } from '../../skills/code-mereology/scripts/count-lines.mjs';
import { find as findPlanned } from '../../skills/code-mereology/scripts/list-planned.mjs';
import { find as findPlans } from '../../skills/code-mereology/scripts/list-plans.mjs';

// Directory that holds the scripts under test.
const SCRIPTS_DIR = fileURLToPath(new URL('../../skills/code-mereology/scripts/', import.meta.url));

/**
 * Runs a test body against a new temporary directory, and removes the directory afterward.
 *
 * @param {(directory: string) => void} body Test body; it receives the directory.
 */
function withDirectory(body) {
  const directory = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'code-mereology-')));
  try {
    body(directory);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

/**
 * Writes a file, creating its parent directories.
 *
 * @param {string} directory Base directory.
 * @param {string} relativePath File path relative to the base directory, with forward slashes.
 * @param {string | Uint8Array} content File content, as text or as bytes.
 * @returns {string} Path of the written file.
 */
function write(directory, relativePath, content) {
  const target = path.join(directory, relativePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
  return target;
}

/**
 * Counts the lines of a document with the given content.
 *
 * @param {string} content Document content.
 * @returns {number} Counted lines.
 */
function countOf(content) {
  let counted;
  withDirectory((directory) => {
    counted = count(write(directory, 'sd-doc.md', content));
  });
  return counted;
}

/**
 * Finds the planned link targets of a document with the given content.
 *
 * @param {string} content Document content.
 * @returns {{line: number, target: string}[]} Planned links.
 */
function plannedOf(content) {
  let found;
  withDirectory((directory) => {
    found = findPlanned(write(directory, 'sd-doc.md', content));
  });
  return found;
}

/**
 * Runs one script as a command.
 *
 * @param {string} script File name of the script, e.g. "count-lines.mjs".
 * @param {string[]} args Command-line arguments.
 * @param {string} cwd Working directory of the command.
 * @returns {{status: number, stdout: string, stderr: string}} Exit code and output.
 */
function run(script, args, cwd) {
  const result = spawnSync(process.execPath, [path.join(SCRIPTS_DIR, script), ...args], { cwd, encoding: 'utf8' });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

test('count-lines counts every line of a document without fences', () => {
  assert.equal(countOf('a\nb\n'), 2);
  assert.equal(countOf('a\nb'), 2);
  assert.equal(countOf(''), 0);
});

test('count-lines leaves out a Mermaid block, including its fences', () => {
  assert.equal(countOf('a\n```mermaid\ngraph TD\n```\nb\n'), 2);
});

test('count-lines counts a fenced block that is not Mermaid', () => {
  assert.equal(countOf('```bash\nls\n```\n'), 3);
  assert.equal(countOf('~~~\nx\n~~~\n'), 3);
  assert.equal(countOf('```Mermaid\nx\n```\n'), 3);
  assert.equal(countOf('~~~mermaid\nx\n~~~\n'), 3);
});

test('count-lines reads a Mermaid fence inside a longer fence as content', () => {
  assert.equal(countOf('````\n```mermaid\nx\n```\n````\n'), 5);
});

test('count-lines counts an indented Mermaid fence as ordinary text', () => {
  assert.equal(countOf(' ```mermaid\nx\n ```\n'), 3);
  assert.equal(countOf('    ```mermaid\ntext\n'), 2);
});

test('count-lines does not close a block on a fence that carries an info string', () => {
  assert.equal(countOf('```mermaid\nx\n```js\n```\nafter\n'), 1);
});

test('count-lines drops a byte order mark and accepts CRLF line endings', () => {
  assert.equal(countOf('﻿a\r\n```mermaid\r\nx\r\n```\r\n'), 1);
});

test('count-lines fails on a Mermaid block that is never closed', () => {
  assert.throws(() => countOf('a\n```mermaid\nx\n'), /unclosed mermaid fence/);
  assert.equal(countOf('```bash\nls\n'), 2);
});

test('count-lines prints the count and the path, and reports a file that fails', () => {
  withDirectory((directory) => {
    write(directory, 'sd-a.md', 'a\nb\n');

    const counted = run('count-lines.mjs', ['sd-a.md', 'missing.md'], directory);

    assert.equal(counted.stdout, '2\tsd-a.md\n');
    assert.match(counted.stderr, /^ERROR missing\.md: /);
    assert.equal(counted.status, 1);
    assert.equal(run('count-lines.mjs', [], directory).status, 2);
  });
});

test('count-lines and list-planned end a line at a lone carriage return', () => {
  assert.equal(countOf('a\rb\r'), 2);
  assert.equal(countOf('\n\r\n\r'), 3);
  assert.deepEqual(plannedOf('text\r[A](a.md) (planned)\r'), [{ line: 2, target: 'a.md' }]);
});

test('count-lines and list-planned report a file that is not UTF-8 and go on to the next file', () => {
  withDirectory((directory) => {
    write(directory, 'bad.md', Buffer.from([0xff, 0xfe, 0x0a]));
    write(directory, 'sd-a.md', '[A](a.md) (planned)\n');

    const counted = run('count-lines.mjs', ['bad.md', 'sd-a.md'], directory);
    const listed = run('list-planned.mjs', ['bad.md', 'sd-a.md'], directory);

    assert.equal(counted.stdout, '1\tsd-a.md\n');
    assert.match(counted.stderr, /^ERROR bad\.md: /);
    assert.equal(counted.status, 1);
    assert.equal(listed.stdout, 'sd-a.md:1\ta.md\n');
    assert.match(listed.stderr, /^ERROR bad\.md: /);
    assert.equal(listed.status, 1);
  });
});

test('list-planned reports a marker that follows an inline link', () => {
  assert.deepEqual(plannedOf('text\n\n[A](a.md) (planned) and [B](src/b.ts)(planned)\n'), [
    { line: 3, target: 'a.md' },
    { line: 3, target: 'src/b.ts' },
  ]);
});

test('list-planned ignores the marker in prose, an image, and a link outside the canonical form', () => {
  assert.deepEqual(plannedOf('this is (planned)\n'), []);
  assert.deepEqual(plannedOf('![A](a.png) (planned)\n'), []);
  assert.deepEqual(plannedOf('[A](a.md "title") (planned)\n'), []);
  assert.deepEqual(plannedOf('[A [x]](a.md) (planned)\n'), []);
});

test('list-planned 保留路徑中的 U+FEFF 並排除含空白的路徑', () => {
  const content = [
    '[A](a\uFEFFb.md) (planned)',
    '[B](a\u0085b.md) (planned)',
    '[C](a\u001Cb.md) (planned)',
    '[D](a\u00A0b.md) (planned)',
  ].join('\n');

  assert.deepEqual(plannedOf(content), [{ line: 1, target: 'a\uFEFFb.md' }]);
});

test('list-planned 以相同空白字元集辨識標記前的間隔', () => {
  const content = '[A](a.md)\u0085(planned)\n[B](b.md)\uFEFF(planned)\n';

  assert.deepEqual(plannedOf(content), [{ line: 1, target: 'a.md' }]);
});

test('list-planned prints the file, the line, and the target', () => {
  withDirectory((directory) => {
    write(directory, 'sd-a.md', '[A](a.md) (planned)\n');

    const listed = run('list-planned.mjs', ['sd-a.md', 'missing.md'], directory);

    assert.equal(listed.stdout, 'sd-a.md:1\ta.md\n');
    assert.match(listed.stderr, /^ERROR missing\.md: /);
    assert.equal(listed.status, 1);
    assert.equal(run('list-planned.mjs', [], directory).status, 2);
  });
});

test('list-planned rejects a directory by name and goes on to the next file', () => {
  withDirectory((directory) => {
    write(directory, 'sd-a.md', '[A](a.md) (planned)\n');

    const listed = run('list-planned.mjs', ['.', 'sd-a.md'], directory);

    assert.equal(listed.stdout, 'sd-a.md:1\ta.md\n');
    assert.equal(listed.stderr, 'ERROR .: expected a document file, got a directory\n');
    assert.equal(listed.status, 1);
  });
});

test('list-plans finds the plans below a directory, ordered without regard to case', () => {
  withDirectory((directory) => {
    write(directory, 'sd-B-plan.md', '');
    write(directory, 'docs/sd-a-plan.md', '');
    write(directory, 'docs/sd-plan.md', '');
    write(directory, 'docs/notes.md', '');
    write(directory, '.git/sd-x-plan.md', '');

    const prefix = directory.replaceAll('\\', '/');
    assert.deepEqual(findPlans(directory), [`${prefix}/docs/sd-a-plan.md`, `${prefix}/sd-B-plan.md`]);
  });
});

test('list-plans reports a file only when its name is a plan name', () => {
  withDirectory((directory) => {
    const plan = write(directory, 'sd-a-plan.md', '');
    const other = write(directory, 'notes.md', '');

    assert.deepEqual(findPlans(plan), [plan.replaceAll('\\', '/')]);
    assert.deepEqual(findPlans(other), []);
    assert.throws(() => findPlans(path.join(directory, 'missing')), /path does not exist/);
  });
});

test('list-plans searches the current directory by default and prints each plan once', () => {
  withDirectory((directory) => {
    write(directory, 'sd-B-plan.md', '');
    write(directory, 'docs/sd-a-plan.md', '');

    assert.equal(run('list-plans.mjs', [], directory).stdout, 'docs/sd-a-plan.md\nsd-B-plan.md\n');

    const repeated = run('list-plans.mjs', ['.', 'docs', 'missing'], directory);
    assert.equal(repeated.stdout, 'docs/sd-a-plan.md\nsd-B-plan.md\n');
    assert.match(repeated.stderr, /^ERROR missing: /);
    assert.equal(repeated.status, 1);
  });
});

// Tree 必須有 parts 或 depends；不檢驗關係的測試用這條規劃中的組成當作最小內容。
const PLANNED_PART = '[模組](sd-leaf-module.md) (planned): 規劃中';

/**
 * 建立有固定鍵順序的關係文件。
 *
 * @param {object} fields 關係、tag、partial 標記與正文。關係項目已包含 Markdown 連結及說明。
 * @returns {string} UTF-8 測試文件的文字。
 */
function relationDocument({ title = '文件', parts = [], depends = [], tags = [], partial = false, body = '' } = {}) {
  return [
    '# ' + title,
    ...(partial ? ['> `code-mereology-partial`: 涵蓋既有能力。'] : []),
    '',
    '- `parts`:',
    ...parts.map(item => '    - ' + item),
    '- `depends`:',
    ...depends.map(item => '    - ' + item),
    '- `tags`:' + (tags.length ? ' ' + tags.map(tag => '`' + tag + '`').join(', ') : ''),
    ...(body ? ['', '## 說明', '', body] : []),
    '',
  ].join('\n');
}

/**
 * 從測試目錄呼叫實際 CLI。
 *
 * @param {string} root 測試目錄。
 * @param {string[]} args 查詢選項與選用的 root。
 * @returns {{status: number, stdout: string, stderr: string}} 程序回傳值。
 */
function relations(root, args = []) {
  return run('list-relations.mjs', args, root);
}

/** 寫出與計畫逐字範例相同的六個輸入檔，並回傳檔名到內容的對應。 */
function relationExample(directory) {
  const files = {
    'docs/code-mereology.json': '{"tags": {"backend": "後端服務層", "persistence": "資料存取", "search": "查詢功能"}}\n',
    'docs/bd-tree-backend-layers.md': relationDocument({
      title: '後端服務層',
      parts: ['[資料表](../service/table/sd-bough-table.md): 保存資料列與資料表結構', '[查詢](../service/query/sd-leaf-query.md): 依條件查出資料列'],
      tags: ['backend'],
    }),
    'service/table/sd-bough-table.md': relationDocument({
      title: '資料表',
      parts: ['[資料列讀寫](rows/sd-leaf-table-rows.md): 讀寫資料列', '[資料表結構](schema/sd-leaf-table-schema.md): 定義欄位與型別'],
      tags: ['persistence'],
    }),
    'service/table/rows/sd-leaf-table-rows.md': relationDocument({
      title: '資料列讀寫',
      depends: ['[資料表結構](../schema/sd-leaf-table-schema.md): 寫入前依結構驗證每一列的欄位', '[列快取](../cache/sd-leaf-row-cache.md) (planned): 讀取時先查快取'],
    }),
    'service/table/schema/sd-leaf-table-schema.md': relationDocument({ title: '資料表結構' }),
    'service/query/sd-leaf-query.md': relationDocument({
      title: '查詢', depends: ['[資料表結構](../table/schema/sd-leaf-table-schema.md): 依結構解析查詢條件中的欄位'], tags: ['search'],
    }),
  };
  for (const [file, content] of Object.entries(files)) write(directory, file, content);
  return files;
}

test('list-relations 逐字輸出全庫、直接關係、全部上層與 tag 候選', () => {
  withDirectory(directory => {
    const files = relationExample(directory);
    const topic = 'docs/bd-tree-backend-layers.md';
    const query = 'service/query/sd-leaf-query.md';
    const rows = 'service/table/rows/sd-leaf-table-rows.md';
    const schema = 'service/table/schema/sd-leaf-table-schema.md';
    const table = 'service/table/sd-bough-table.md';
    const topicTable = topic + '\tparts\t' + table + '\t保存資料列與資料表結構\n';
    const usesSchema = query + '\tdepends\t' + schema + '\t依結構解析查詢條件中的欄位\n'
      + rows + '\tdepends\t' + schema + '\t寫入前依結構驗證每一列的欄位\n';
    const tagOfSchema = schema + '\ttag\tbackend\tinherited\n' + schema + '\ttag\tpersistence\tinherited\n';
    const tableSchema = table + '\tparts\t' + schema + '\t定義欄位與型別\n';
    const cases = [
      [[], topicTable
        + topic + '\tparts\t' + query + '\t依條件查出資料列\n' + topic + '\ttag\tbackend\n'
        + query + '\tdepends\t' + schema + '\t依結構解析查詢條件中的欄位\n' + query + '\ttag\tsearch\n'
        + rows + '\tdepends\t' + schema + '\t寫入前依結構驗證每一列的欄位\n'
        + rows + '\tdepends\tservice/table/cache/sd-leaf-row-cache.md\t讀取時先查快取\tplanned\n'
        + table + '\tparts\t' + rows + '\t讀寫資料列\n' + tableSchema + table + '\ttag\tpersistence\n'],
      [['-a', schema], usesSchema + tagOfSchema + tableSchema],
      [['-a', schema, '-f', 'p', '-d', 'a'], topicTable + tagOfSchema + tableSchema],
      [['-t', 'persistence'], rows + '\ttag\tpersistence\tinherited\n'
        + schema + '\ttag\tpersistence\tinherited\n' + table + '\ttag\tpersistence\n'],
    ];
    for (const [args, stdout] of cases) assert.deepEqual(relations(directory, args), { status: 0, stdout, stderr: '' });

    for (const [file, content] of Object.entries(files)) {
      write(directory, file, '\uFEFF' + content.replaceAll('\n', '\r\n'));
    }
    assert.deepEqual(relations(directory, cases[1][0]), { status: 0, stdout: cases[1][1], stderr: '' });
    assert.deepEqual(relations(path.join(directory, 'service'), ['-a', 'table/schema/sd-leaf-table-schema.md', '..']),
      { status: 0, stdout: cases[1][1], stderr: '' });
  });
});

test('list-relations 掃描名稱以 plan 或 perf 結尾的組裝文件，並略過模組旁檔', () => {
  withDirectory(directory => {
    const forest = 'docs/bd-forest-company-plan.md';
    const tree = 'docs/bd-tree-release-perf.md';
    const leaf = 'service/sd-leaf-release.md';
    write(directory, forest, relationDocument({ parts: ['[發布](bd-tree-release-perf.md): 發布主題'] }));
    write(directory, tree, relationDocument({ parts: ['[發布模組](../service/sd-leaf-release.md): 執行發布'] }));
    write(directory, leaf, relationDocument({
      body: '[延後工作](sd-leaf-release-plan.md)\n\n[量測紀錄](sd-leaf-release-perf.md)',
    }));
    write(directory, 'service/sd-leaf-release-plan.md', '延後工作\n');
    write(directory, 'service/sd-leaf-release-perf.md', '量測紀錄\n');

    const stdout = forest + '\tparts\t' + tree + '\t發布主題\n'
      + tree + '\tparts\t' + leaf + '\t執行發布\n';
    assert.deepEqual(relations(directory), { status: 0, stdout, stderr: '' });
    assert.deepEqual(relations(directory, ['-a', tree]), { status: 0, stdout, stderr: '' });

    write(directory, leaf, relationDocument({ body: '[發布](../docs/bd-tree-release-perf.md)' }));
    const result = relations(directory);
    assert.equal(result.status, 1);
    assert.equal(result.stderr, 'ERROR ' + leaf + ':9: design document link belongs in the relation header\n');
  });
});

test('list-relations 拒絕兩個直接上層，搬移後保留本地 tag 並重新計算繼承', () => {
  withDirectory(directory => {
    const files = relationExample(directory);
    const rows = 'service/table/rows/sd-leaf-table-rows.md';
    write(directory, rows, files[rows].replace('- `tags`:', '- `tags`: `backend`'));
    let result = relations(directory, ['-a', rows, '-f', 'u']);
    assert.deepEqual(result, { status: 0, stderr: '', stdout: rows + '\ttag\tbackend\n' + rows + '\ttag\tpersistence\tinherited\n' });
    assert.ok(relations(directory, ['-t', 'backend']).stdout.split('\n').includes(rows + '\ttag\tbackend'));
    write(directory, 'docs/bd-tree-orders.md', relationDocument({
      parts: ['[資料列](../' + rows + '): 讀寫訂單資料'], tags: ['search'],
    }));
    const table = 'service/table/sd-bough-table.md';
    result = relations(directory);
    assert.equal(result.status, 1);
    assert.equal(result.stderr, 'ERROR ' + rows + ': multiple parts parents: docs/bd-tree-orders.md, ' + table + '\n');
    write(directory, table, files[table].split('\n').filter(line => !line.includes('rows/sd-leaf-table-rows.md')).join('\n'));
    assert.deepEqual(relations(directory, ['-a', rows, '-f', 'u']), {
      status: 0, stderr: '', stdout: rows + '\ttag\tbackend\n' + rows + '\ttag\tsearch\tinherited\n',
    });
    write(directory, table, files[table]);
    fs.unlinkSync(path.join(directory, 'docs/bd-tree-orders.md'));
    const query = 'service/query/sd-leaf-query.md';
    write(directory, query, files[query].replace('- `tags`: `search`', '- `tags`:'));
    assert.equal(relations(directory).stderr, 'ERROR docs/code-mereology.json: tag "search" is not declared by any document\n');
  });
});

test('list-relations 依正規化路徑驗證尚未建立的組件只有一個上層', () => {
  withDirectory(directory => {
    const target = 'modules/sd-leaf-risk.md';
    for (const name of ['a', 'b', 'c']) {
      write(directory, 'docs/bd-tree-' + name + '.md', relationDocument({
        parts: ['[風控](../' + (name === 'b' ? './' : '') + target + ') (planned): 交付風險判定'],
      }));
    }
    const result = relations(directory);
    assert.equal(result.status, 1);
    assert.equal(result.stderr, 'ERROR ' + target + ': multiple parts parents: docs/bd-tree-a.md, docs/bd-tree-b.md, docs/bd-tree-c.md\n');
  });
});

test('list-relations 驗證普通文件的組成路徑及 partial leaf 的例外與轉換', () => {
  withDirectory(directory => {
    const files = relationExample(directory);
    const table = 'service/table/sd-bough-table.md';
    const rows = 'service/table/rows/sd-leaf-table-rows.md';
    const query = 'service/query/sd-leaf-query.md';
    write(directory, rows, relationDocument({ partial: true }));
    assert.equal(relations(directory).status, 0);
    write(directory, rows, files[rows]);
    const converted = relations(directory, ['-a', rows, '-f', 'p']);
    assert.equal(converted.status, 0);
    assert.ok(converted.stdout.includes(table + '\tparts\t' + rows + '\t'));
    write(directory, table, files[table].split('\n').filter(line => !line.includes('rows/sd-leaf-table-rows.md')).join('\n'));
    assert.match(relations(directory).stderr, /sd-leaf-table-rows\.md: .*not reachable/);
    write(directory, query, relationDocument({ depends: ['[資料列](../table/rows/sd-leaf-table-rows.md): 提供資料'], tags: ['search'] }));
    assert.match(relations(directory).stderr, /sd-leaf-table-rows\.md: .*not reachable/);
    write(directory, rows, relationDocument({ partial: true }));
    assert.equal(relations(directory).status, 0);
    write(directory, rows, relationDocument());
    assert.equal(relations(directory).status, 1);
    write(directory, 'service/table/docs/bd-tree-rows.md', relationDocument({ parts: ['[資料列](../rows/sd-leaf-table-rows.md): 提供資料'] }));
    assert.equal(relations(directory).status, 0);
    const promoted = 'service/table/rows/sd-bough-table-rows.md';
    fs.renameSync(path.join(directory, rows), path.join(directory, promoted));
    write(directory, promoted, relationDocument({ parts: ['[實作](sd-leaf-reader.md): 讀取'] }));
    write(directory, 'service/table/rows/sd-leaf-reader.md', relationDocument());
    write(directory, 'service/table/docs/bd-tree-rows.md', relationDocument({ parts: ['[資料列](../rows/sd-bough-table-rows.md): 提供資料'] }));
    write(directory, query, relationDocument({ depends: ['[資料列](../table/rows/sd-bough-table-rows.md): 提供資料'], tags: ['search'] }));
    assert.match(relations(directory).stderr, /sd-leaf-query\.md:.*leaves only/);
    write(directory, query, relationDocument({ depends: ['[讀取](../table/rows/sd-leaf-reader.md): 提供資料'], tags: ['search'] }));
    assert.equal(relations(directory).status, 0);
  });
  withDirectory(directory => {
    relationExample(directory);
    fs.unlinkSync(path.join(directory, 'docs/bd-tree-backend-layers.md'));
    const { status, stderr } = relations(directory);
    assert.equal(status, 1);
    assert.equal((stderr.match(/not reachable/g) ?? []).length, 4);
    assert.match(stderr, /tag "backend" is not declared/);
  });
});

test('list-relations 驗證全庫、遷移後回溯上層，並排除封裝副本', () => {
  withDirectory(directory => {
    const top = 'docs/bd-tree-topic.md';
    const leaf = 'service/sd-leaf-leaf.md';
    write(directory, leaf, relationDocument());
    write(directory, top, '# 主題\n\n## 說明\n\n[Leaf](../service/sd-leaf-leaf.md)\n');
    let result = relations(directory, ['-a', leaf, '-f', 'p']);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /docs\/bd-tree-topic\.md:.*header/);
    const source = relationDocument({ parts: ['[Leaf](../service/sd-leaf-leaf.md): 提供能力'] });
    write(directory, top, source);
    const expected = { status: 0, stdout: top + '\tparts\t' + leaf + '\t提供能力\n', stderr: '' };
    assert.deepEqual(relations(directory, ['-a', leaf, '-f', 'p']), expected);
    write(directory, 'copies/' + top, source);
    write(directory, 'copies/' + leaf, relationDocument());
    write(directory, 'copies/sd-leaf-kept-plan.md', '');
    write(directory, 'docs/code-mereology.json', '{"exclude":["copies"]}');
    assert.deepEqual(relations(directory), expected);
    assert.equal(relations(directory, ['-a', 'copies/' + leaf]).status, 2);
    assert.equal(run('list-plans.mjs', [], directory).stdout, 'copies/sd-leaf-kept-plan.md\n');
    write(directory, top, relationDocument({ parts: ['[副本](../copies/service/sd-leaf-leaf.md): 排除項'] }));
    assert.match(relations(directory).stderr, /excluded/);
  });
});

test('list-relations 固定錯誤優先序與參數規則', () => {
  withDirectory(directory => {
    const configuration = 'docs/code-mereology.json';
    write(directory, 'docs/bd-tree-topic.md', relationDocument());
    write(directory, configuration, '{');
    const invalidOptions = [
      ['--about'], ['-a'], ['-a', 'docs/bd-tree-topic.md', '-t', 'sample'], ['-f', 'p'],
      ['-d', '2'], ['-a', 'docs/bd-tree-topic.md', '-f', 'px'], ['-a', 'docs/bd-tree-topic.md', '-f', 'pp'],
      ['-a', 'docs/bd-tree-topic.md', '-d', '0'], ['-a', 'docs/bd-tree-topic.md', '-d', '1.5'],
      ['missing-root'], ['docs/bd-tree-topic.md'],
    ];
    for (const args of invalidOptions) {
      const { status, stdout, stderr } = relations(directory, args);
      assert.equal(status, 2, args.join(' '));
      assert.equal(stdout, '');
      assert.doesNotMatch(stderr, /code-mereology\.json/);
    }
    for (const args of [['-t', 'missing'], ['-t', 'Backend'], ['-a', 'sd-leaf-missing.md']]) {
      const { status, stdout, stderr } = relations(directory, args);
      assert.equal(status, 1);
      assert.equal(stdout, '');
      assert.match(stderr, /code-mereology\.json/);
    }
    write(directory, configuration, '{}');
    for (const args of [
      ['-t', 'missing'], ['-t', 'Backend'], ['-a', 'sd-leaf-missing.md'], ['-a', 'Docs/bd-tree-topic.md'],
      ['-a', 'docs/bd-tree-topic.MD'], ['-a', 'docs'], ['-a', '../sd-leaf-outside.md'],
    ]) {
      const { status, stdout } = relations(directory, args);
      assert.equal(status, 2);
      assert.equal(stdout, '');
    }
  });
});

test('list-relations 驗證設定結構與排除路徑', () => {
  withDirectory(directory => {
    const invalid = [
      '[]', '{"unknown":true}', '{"tags":[]}', '{"tags":{"backend":1}}', '{"tags":{"Backend":"x"}}',
      '{"tags":{"a-b-c-d":"x"}}', '{"exclude":"copies"}', '{"exclude":[1]}', '{"exclude":["."]}',
      '{"exclude":["../outside"]}', '{"exclude":["/outside"]}', '{"exclude":["Copies"]}', '{"exclude":["Copies/missing"]}',
      '{"exclude":["docs/bd-tree-topic.md"]}', '{"exclude":["docs/bd-tree-topic.md/missing"]}', Buffer.from([0xff, 0xfe]),
    ];
    write(directory, 'copies/marker.txt', '');
    write(directory, 'docs/bd-tree-topic.md', relationDocument());
    for (const config of invalid) {
      write(directory, 'docs/code-mereology.json', config);
      const { status, stdout, stderr } = relations(directory);
      assert.equal(status, 1, String(config));
      assert.equal(stdout, '');
      assert.match(stderr, /^ERROR docs\/code-mereology\.json:/);
    }
  });
});

test('list-relations 接受不存在的排除目錄，並在目錄出現後略過它', () => {
  withDirectory(directory => {
    const configuration = 'docs/code-mereology.json';
    write(directory, 'docs/bd-tree-topic.md', relationDocument({ parts: [PLANNED_PART] }));
    write(directory, configuration, '{}');
    const expected = relations(directory);
    assert.equal(expected.status, 0);
    for (const folder of ['output', 'output/', 'missing/middle/output', 'docs/output']) {
      write(directory, configuration, JSON.stringify({ exclude: [folder] }));
      assert.deepEqual(relations(directory), expected, folder);
    }
    write(directory, 'output/review/sd-leaf-copy.md', '沒有區塊');
    write(directory, configuration, '{}');
    assert.equal(relations(directory).status, 1);
    write(directory, configuration, '{"exclude":["output"]}');
    assert.deepEqual(relations(directory), expected);
  });
});

test('list-relations 略過目錄連結及版本控制與暫存工作目錄', context => {
  withDirectory(directory => {
    write(directory, 'real/bd-tree-topic.md', relationDocument({ parts: [PLANNED_PART] }));
    for (const folder of ['.git', '.hg', '.svn', '.worktree']) write(directory, folder + '/bd-tree-bad.md', '沒有區塊');
    const alias = path.join(directory, 'directory-link');
    try {
      fs.symlinkSync(path.join(directory, 'real'), alias, process.platform === 'win32' ? 'junction' : 'dir');
    } catch (error) {
      if (!['EACCES', 'EPERM', 'ENOSYS', 'ENOTSUP'].includes(error.code)) throw error;
      context.skip('無法建立目錄連結：' + error.message);
      return;
    }
    assert.deepEqual(relations(directory), {
      status: 0, stdout: 'real/bd-tree-topic.md\tparts\treal/sd-leaf-module.md\t規劃中\tplanned\n', stderr: '',
    });
    assert.equal(relations(directory, ['-a', 'directory-link/bd-tree-topic.md']).status, 2);
    for (const folder of ['directory-link', 'directory-link/missing']) {
      write(directory, 'docs/code-mereology.json', JSON.stringify({ exclude: [folder] }));
      assert.equal(relations(directory).status, 1, folder);
    }
  });
});

test('list-relations 回報依賴環與組成環，依最短距離走訪且每條邊只列一次', () => {
  withDirectory(directory => {
    write(directory, 'bd-tree-topic.md', relationDocument({
      parts: ['a', 'b', 'c', 'd'].map(name => '[' + name + '](sd-leaf-' + name + '.md): 組成'),
    }));
    for (const [name, dependencies] of Object.entries({ a: ['b'], b: ['a'], c: [], d: [] })) {
      write(directory, 'sd-leaf-' + name + '.md', relationDocument({
        depends: dependencies.map(target => '[' + target + '](sd-leaf-' + target + '.md): 依賴'),
      }));
    }
    const cycle = relations(directory, ['-a', 'sd-leaf-a.md', '-f', 'd', '-d', 'a']);
    assert.deepEqual(cycle, {
      status: 1,
      stderr: 'ERROR sd-leaf-a.md:5: depends cycle: sd-leaf-a.md -> sd-leaf-b.md -> sd-leaf-a.md\n',
      stdout: 'sd-leaf-a.md\tdepends\tsd-leaf-b.md\t依賴\nsd-leaf-b.md\tdepends\tsd-leaf-a.md\t依賴\n',
    });
    const ring = { b: ['c'], c: ['d'], d: ['b'] };
    for (const [name, dependencies] of Object.entries({ a: ['b'], ...ring })) {
      write(directory, 'sd-leaf-' + name + '.md', relationDocument({
        depends: dependencies.map(target => '[' + target + '](sd-leaf-' + target + '.md): 依賴'),
      }));
    }
    assert.equal(relations(directory).stderr, 'ERROR sd-leaf-b.md:5: depends cycle: sd-leaf-b.md -> sd-leaf-c.md -> sd-leaf-d.md -> sd-leaf-b.md\n');
    for (const [name, dependencies] of Object.entries({ a: ['b', 'c'], b: ['d'], c: ['b'], d: [] })) {
      write(directory, 'sd-leaf-' + name + '.md', relationDocument({
        depends: dependencies.map(target => '[' + target + '](sd-leaf-' + target + '.md): 依賴'),
      }));
    }
    const merged = relations(directory, ['-a', 'sd-leaf-a.md', '-f', 'd', '-d', '2']);
    assert.deepEqual(merged, { status: 0, stderr: '', stdout: [
      'sd-leaf-a.md\tdepends\tsd-leaf-b.md\t依賴\n', 'sd-leaf-a.md\tdepends\tsd-leaf-c.md\t依賴\n',
      'sd-leaf-b.md\tdepends\tsd-leaf-d.md\t依賴\n', 'sd-leaf-c.md\tdepends\tsd-leaf-b.md\t依賴\n',
    ].join('') });
  });
  withDirectory(directory => {
    write(directory, 'docs/bd-forest-system.md', relationDocument({ parts: ['[前端](bd-tree-web.md): 一組', '[後端](bd-tree-api.md): 一組'] }));
    write(directory, 'docs/bd-tree-web.md', relationDocument({ depends: ['[後端](bd-tree-api.md): 提供 API'] }));
    write(directory, 'docs/bd-tree-api.md', relationDocument({ depends: ['[前端](bd-tree-web.md): 提供頁面'] }));
    const result = relations(directory);
    assert.equal(result.status, 1);
    assert.equal(result.stderr, 'ERROR docs/bd-tree-api.md:5: depends cycle: docs/bd-tree-api.md -> docs/bd-tree-web.md -> docs/bd-tree-api.md\n');
  });
  withDirectory(directory => {
    write(directory, 'docs/code-mereology.json', '{"tags":{"cyclic":"環","healthy":"獨立分支"}}');
    write(directory, 'docs/bd-tree-cycle.md', relationDocument({ parts: ['[A](../modules/sd-bough-a.md): 組成'] }));
    write(directory, 'docs/bd-tree-healthy.md', relationDocument({ parts: ['[E](../modules/sd-leaf-e.md): 組成'], tags: ['healthy'] }));
    write(directory, 'modules/sd-bough-a.md', relationDocument({ parts: ['[B](sd-bough-b.md): 組成', '[C](sd-leaf-c.md): 組成'], tags: ['cyclic'] }));
    write(directory, 'modules/sd-bough-b.md', relationDocument({ parts: ['[A](sd-bough-a.md): 組成'] }));
    for (const name of ['c', 'e']) write(directory, 'modules/sd-leaf-' + name + '.md', relationDocument());
    const stderr = 'ERROR modules/sd-bough-a.md: multiple parts parents: docs/bd-tree-cycle.md, modules/sd-bough-b.md\n'
      + 'ERROR modules/sd-bough-a.md:3: parts cycle: modules/sd-bough-a.md -> modules/sd-bough-b.md -> modules/sd-bough-a.md\n';
    for (const [name, stdout] of Object.entries({
      'leaf-c': '', 'leaf-e': 'modules/sd-leaf-e.md\ttag\thealthy\tinherited\n', 'bough-a': 'modules/sd-bough-a.md\ttag\tcyclic\n',
    })) {
      assert.deepEqual(relations(directory, ['-a', 'modules/sd-' + name + '.md', '-f', 'u']), { status: 1, stdout, stderr });
    }
  });
});

test('list-relations 拒絕無法解析的區塊、錯誤的依賴，以及正文中的設計文件連結', () => {
  withDirectory(directory => {
    const parsed = relationDocument({ depends: ['[能力](sd-leaf-target.md): 提供能力'], body: '依 *能力* 處理。' });
    write(directory, 'bd-tree-topic.md', relationDocument({ parts: ['[來源](sd-leaf-source.md): 組成', '[目標](sd-leaf-target.md): 組成'] }));
    write(directory, 'sd-leaf-target.md', relationDocument());
    const cases = [
      [parsed.replace('- `parts`:', '導言\n- `parts`:'), /header/],
      [parsed.replace('- `parts`:\n', ''), /header/],
      [parsed.replace('- `parts`:', '- `parts`:\n- `parts`:'), /header/],
      [parsed.replace('- `parts`:', '- `parts`: value'), /header/],
      [parsed.replace('- `tags`:', '- `tags`: `first`、`second`'), /tags/],
      [parsed.replace('[能力](sd-leaf-target.md)', '[能力][ref]'), /relation item/],
      [parsed.replace('提供能力', '附\t註'), /description/],
      [parsed.replace('提供能力', ''), /description/],
      [parsed.replace('提供能力', '還有 [另一筆](sd-leaf-target.md)'), /relation item/],
      [parsed.replace('sd-leaf-target.md', 'sd-leaf-missing.md'), /target does not exist/],
      [parsed.replace('): 提供能力', ') (planned): 提供能力'), /planned target already exists/],
      [parsed.replace('sd-leaf-target.md', 'sd-leaf-target.md#section'), /relation path/],
      [parsed.replace('sd-leaf-target.md', 'SD-leaf-target.md'), /case/],
      [parsed.replace('sd-leaf-target.md', 'bd-tree-topic.md'), /same kind/],
      [parsed.replace('sd-leaf-target.md', 'sd-leaf-target-plan.md'), /design document/],
      [parsed.replace('sd-leaf-target.md', '../sd-leaf-outside.md'), /outside/],
      [parsed.replace('sd-leaf-target.md', '/sd-leaf-target.md'), /relation path/],
      [parsed.replace('依 *能力* 處理。', '*不存在*'), /unknown label/],
      [parsed.replace('依 *能力* 處理。', '***能力***'), /emphasis/],
      [parsed.replace('依 *能力* 處理。', '_能力_'), /emphasis/],
      [parsed.replace('依 *能力* 處理。', '[能力](sd-leaf-target.md#heading)'), /design document link/],
      [parsed.replace('- `tags`:', '- `tags`: `missing`'), /unknown tag/],
      [parsed.replace('    - [能力](sd-leaf-target.md): 提供能力', '    - [能力](sd-leaf-target.md): 提供能力\n    - [能力](sd-leaf-target.md): 重複'), /duplicate label/],
      [parsed.replace('    - [能力](sd-leaf-target.md): 提供能力', '    - [能力](sd-leaf-target.md): 提供能力\n    - [別名](./sd-leaf-target.md): 重複'), /duplicate relation/],
      [Buffer.from([0xff, 0xfe]), /sd-leaf-source\.md:/],
    ];
    for (const [document, diagnostic] of cases) {
      write(directory, 'sd-leaf-source.md', document);
      const result = relations(directory);
      assert.equal(result.status, 1, String(document));
      assert.match(result.stderr, diagnostic);
    }
    write(directory, 'sd-leaf-source.md', parsed.replace('# 文件', '---\ntitle: test\n---\n# 文件')
      .replace('依 *能力* 處理。', '依 *能力* 處理。`*示例*` **重點** [程式](code.mjs) [本節](#說明) [本文件](sd-leaf-source.md#說明)\n\n~~~markdown\n[忽略](sd-leaf-target.md) *任意*\n~~~'));
    assert.equal(relations(directory).status, 0);
    write(directory, 'sd-leaf-source.md', '# 無區塊\n');
    const result = relations(directory, ['-a', 'sd-leaf-source.md']);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
  });
});

test('list-relations 依實際 Markdown 語法檢查正文連結與斜體', () => {
  withDirectory(directory => {
    write(directory, 'bd-tree-topic.md', relationDocument({
      parts: ['[來源](sd-leaf-source.md): 組成', '[目標](sd-leaf-target.md): 組成'],
    }));
    write(directory, 'sd-leaf-target.md', relationDocument());
    const invalid = [
      ['[目標](sd-leaf-target.md#section(a))', 'design document link'],
      ['[目標](sd-leaf-target.md#section\\(a\\))', 'design document link'],
      ['[目標 [API]](sd-leaf-target.md)', 'design document link'],
      ['[目標](\nsd-leaf-target.md\n)', 'design document link'],
      ['[目標\n文件](sd-leaf-target.md)', 'design document link'],
      ['> [目標](\n> sd-leaf-target.md)', 'design document link'],
      ['> [目標](\nsd-leaf-target.md)', 'design document link'],
      ['- [目標](\nsd-leaf-target.md)', 'design document link'],
      ['- > [目標](\n  > sd-leaf-target.md)', 'design document link'],
      ['> - [目標](\n>   sd-leaf-target.md)', 'design document link'],
      ['[目標](sd-leaf-target.md "含反引號 `") 之後 `字面', 'design document link'],
      ['[目標](sd-leaf-target&#46;md)', 'design document link'],
      ['[目標](sd-leaf-target&#x2e;md)', 'design document link'],
      ['[目標](sd-leaf-target&period;md)', 'design document link'],
      ['[目標](<sd-leaf-target.md> "title")', 'design document link'],
      ['[目標](dir(a(b))/sd-leaf-target.md)', 'design document link'],
      ['*unknown\nlabel*', 'unknown label "unknown label" in body emphasis; name a document absent from the header in plain text, and use bold for other emphasis\n'],
      ['_unknown_label_', 'unsupported emphasis'],
      ['**有粗體的 *目標* 在這裡**', 'unsupported emphasis'],
    ];
    for (const [body, diagnostic] of invalid) {
      const document = relationDocument({ depends: ['[目標](sd-leaf-target.md): 提供能力'], body });
      write(directory, 'sd-leaf-source.md', document);
      const result = relations(directory);
      assert.equal(result.status, 1, body);
      assert.match(result.stderr, new RegExp('^ERROR sd-leaf-source\\.md:10: ' + diagnostic), body);
    }

    const body = [
      '依 *目標* 處理。**重點**。__其他重點__。a_b_c。',
      '[程式 [API]](code(a).mjs#has_underscores)',
      '`[目標](sd-leaf-target.md#section(a))` 及 \\[目標](sd-leaf-target.md)。',
      '![圖片](sd-leaf-target.md) 與 [外部](https://example.org/sd-leaf-target.md#section(a))。',
      '[同檔](sd-leaf-source.md&#35;說明) 與 [程式](sd-leaf-target\\&#46;md)。',
      '*[source*](code.mjs) 與 [*目標*](code.mjs)。',
      '<!-- [目標](sd-leaf-target.md)', '*未宣告* -->', '',
      '文字中的 <!-- [目標](sd-leaf-target.md) -->。',
      '外部 <https://example.org/[目標](sd-leaf-target.md)>。',
      '- > ~~~markdown', '  > [目標](sd-leaf-target.md)', '  > ~~~',
      '[跨行假連結](', '', 'sd-leaf-target.md)',
      '--', '*未閉合斜體', '', '下一段的星號*',
      '', '*小標題', '---', '普通文字*',
      '', '*分隔線之前', '***', '分隔線之後*',
      '', '---', '    [縮排程式碼](sd-leaf-target.md)',
      '', '[目標](<sd-leaf-target.md>"title")',
      '', '[外層 [內層](code.mjs)](sd-leaf-target.md)',
      '', '*標題內的星號', '===', '標題後的星號*',
      '', 'a**b*c',
    ].join('\n');
    write(directory, 'sd-leaf-source.md', relationDocument({ depends: ['[目標](sd-leaf-target.md): 提供能力'], body }));
    const result = relations(directory);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, '');
  });
});

/**
 * 逐筆檢查正文案例的診斷行號與種類。
 *
 * @param {Array<[string, number?, string?]>} cases 正文、診斷行號與訊息開頭。只有正文時，預期檢查通過。
 */
function assertBodyCases(cases) {
  withDirectory(directory => {
    write(directory, 'bd-tree-topic.md', relationDocument({
      parts: ['[來源](sd-leaf-source.md): 組成', '[目標](sd-leaf-target.md): 組成'],
    }));
    write(directory, 'sd-leaf-target.md', relationDocument());
    for (const [body, line, diagnostic] of cases) {
      write(directory, 'sd-leaf-source.md', relationDocument({ depends: ['[目標](sd-leaf-target.md): 提供能力'], body }));
      const { status, stderr } = relations(directory);
      assert.equal(status, Number(line !== undefined), body + '\n' + stderr);
      if (line === undefined) assert.equal(stderr, '', body);
      else assert.match(stderr, new RegExp('^ERROR sd-leaf-source\\.md:' + line + ': ' + diagnostic + '[^\\n]*\\n$'), body);
    }
  });
}

test('list-relations 逐格檢查表格', () => {
  const link = 'design document link';
  const label = 'unknown label';
  assertBodyCases([
    ['| 排程 | 用途 |\n|---|---|\n| */5 | a |\n| 0/* | b |'],
    ['排程 | 用途\n--- | ---\n*/5 | a\n0/* | b'],
    ['| a | b |\n|---|---|\n| *目標 | 目標* |'],
    ['| *a | b* |\n|:-:|--:|'],
    ['- 項目\n\n  | a |\n  |---|\n  | */5 |\n  | 0/* |'],
    ['> | a |\n> |---|\n> | */5 |\n> | 0/* |'],
    ['> | a |\n> |---|\n*文字\n> 引文*'],
    ['| a |\n|---|\n| *目標* |'],
    ['| a |\n|---|\n| x | [目標](sd-leaf-target.md) |'],
    ['| a |\n|---|\nx\\\\|[目標](sd-leaf-target.md)', 12, link],
    ['| a |\n|---|\n| `[目標](sd-leaf-target.md) \\| ` |'],
    ['| a |\n|---|\n| *x |\n\n文字*'],
    ['| a |\n|---|\n| *x |\n# 標題*'],
    ['| a |\n|---|\n| *x* |', 12, label],
    ['| *x* |\n|---|\n| a |', 10, label],
    ['| a |\n|---|\n| [目標](sd-leaf-target.md) |', 12, link],
    ['| a |\n|---|\n| 5` |\n| [目標](sd-leaf-target.md) |\n| 6` |', 13, link],
    ['文字 *x*\n| a |\n|---|\n| b |', 10, label],
    ['| a |\n|---|\n| b |\n\n[目標](sd-leaf-target.md)', 14, link],
    ['| a | b |\n|---|\n| *x | y* |', 12, label],
    ['| a |\n|---|\nx\\|[目標](sd-leaf-target.md)', 12, link],
    ['|\n|---|\nx | [目標](sd-leaf-target.md)', 12, link],
    ['| a |\n    |---|\nx | [目標](sd-leaf-target.md)', 12, link],
    ['| a |\n|\u00a0---|\nx | [目標](sd-leaf-target.md)', 12, link],
    ['a\n    :---\nx | [目標](sd-leaf-target.md)', 12, link],
    ['z\n    a\n|---|\nx | [目標](sd-leaf-target.md)'],
    ['z\n   a\n   |---|\nx | [目標](sd-leaf-target.md)'],
    ['| a |\n|---|\n\u00a0\nx | [目標](sd-leaf-target.md)'],
    ['> | a |\n|---|\n> x | [目標](sd-leaf-target.md)', 12, link],
    ['> | a |\n> |---|\nx | [目標](sd-leaf-target.md)', 12, link],
    ['- | a |\n  |---|\n- x | [目標](sd-leaf-target.md)', 12, link],
    ['| a |\n|---|\n- x | [目標](sd-leaf-target.md)', 12, link],
    ['| a |\n|---|\n# x | [目標](sd-leaf-target.md)', 12, link],
    ['| a |\n|---|\n| b |\n    | *x* |'],
    ['| a |\n|---|\n    x\nb | c\n--- | ---\nx | [目標](sd-leaf-target.md)', 15, link],
    ['> x\n| a |\n> |---|\n> x | [目標](sd-leaf-target.md)'],
  ]);
});

test('list-relations 依實際欄位處理 tab 與空列表項', () => {
  const link = 'design document link';
  assertBodyCases([
    ['-\t [目標](sd-leaf-target.md)', 10, link],
    ['-\ta\n\n\t[目標](sd-leaf-target.md)', 12, link],
    ['-\ta\n\t-\tb\n\n\t\t[目標](sd-leaf-target.md)', 13, link],
    ['> \t[目標](sd-leaf-target.md)', 10, link],
    ['>\t-\ta\n>\n>\t\t[目標](sd-leaf-target.md)', 12, link],
    ['-\t\u00a0>     [目標](sd-leaf-target.md)', 10, link],
    ['- a\n\n  [目標](sd-leaf-target.md)', 12, link],
    ['-\t  [目標](sd-leaf-target.md)'],
    ['>\t  [目標](sd-leaf-target.md)'],
    ['1.\t\n\n\t[目標](sd-leaf-target.md)'],
    ['> -\n>\n>       [目標](sd-leaf-target.md)'],
    ['- a\n\n  > -\n\n    [目標](sd-leaf-target.md)', 14, link],
    ['-\n  [目標](sd-leaf-target.md)', 11, link],
    ['1.\n   [目標](sd-leaf-target.md)', 11, link],
    ['-   \n      [目標](sd-leaf-target.md)'],
    ['-\n  \u00a0\n\t[目標](sd-leaf-target.md)', 12, link],
    ['- \u00a0\n\n\t[目標](sd-leaf-target.md)', 12, link],
    ['1. a\n\n   [目標](sd-leaf-target.md)', 12, link],
    ['-\n  a\n\n  [目標](sd-leaf-target.md)', 13, link],
  ]);
});

test('list-relations 只讓可中斷段落的列表標記切開段落', () => {
  const link = 'design document link';
  const label = 'unknown label';
  assertBodyCases([
    ['[a\n2. b](sd-leaf-target.md)', 10, link],
    ['[a\n0) b](sd-leaf-target.md)', 10, link],
    ['*a\n2. b*', 10, label],
    ['> [a\n> 2. b](sd-leaf-target.md)', 10, link],
    ['- [a\n  2. b](sd-leaf-target.md)', 10, link],
    ['*a\n+\nb*', 10, label],
    ['x\t\n*\t\n\t\t[目標](sd-leaf-target.md)', 12, link],
    ['x\n2. a\n\n    [目標](sd-leaf-target.md)'],
    ['x\n\n2. [目標](sd-leaf-target.md)', 12, link],
    ['[a\n1. b](sd-leaf-target.md)'],
    ['[a\n- b](sd-leaf-target.md)'],
    ['1. [a\n2. b](sd-leaf-target.md)'],
    ['- *a\n-\n- b*'],
    ['> [a\n2. b](sd-leaf-target.md)'],
    ['# *a\n2. b*'],
    ['*a\n-\nb*'],
  ]);
});

test('list-relations 依 GFM 的標點定義判斷強調符號的兩側', () => {
  const label = 'unknown label';
  assertBodyCases([
    ['\u{10100}*?word*', 10, label],
    ['*word?*\u{10100}', 10, label],
    ['。*?word*', 10, label],
    ['a*🚀*b', 10, label],
    ['a*→x*b', 10, label],
    ['a*＋x*b', 10, label],
    ['🚀*?*'],
    ['→*?*'],
    ['a*$x*b'],
    ['a*「x」*b'],
    ['\u{20000}*?word*'],
    ['文*?word*'],
  ]);
});

test('list-relations 略過行內 HTML 標籤的屬性', () => {
  const link = 'design document link';
  assertBodyCases([
    ['x <span title="[a [b]](sd-leaf-target.md)">y</span>'],
    ["x <span title='*a*'>y</span>"],
    ['x <a id="*x*"></a>'],
    ['x <br title="跨行\n*a*" />'],
    ['x <b z=a\u00a0! title="[目標](sd-leaf-target.md)">'],
    ['x <kbd>*目標*</kbd>'],
    ['x <b>[目標](sd-leaf-target.md)</b>', 10, link],
    ['x < b [目標](sd-leaf-target.md) >', 10, link],
    ['x <b\u00a0title="[目標](sd-leaf-target.md)">', 10, link],
  ]);
  withDirectory(directory => {
    write(directory, 'sd-leaf-target.md', relationDocument());
    const description = '<span title="[a [b]](notes.md)">';
    write(directory, 'bd-tree-topic.md', relationDocument({ parts: ['[目標](sd-leaf-target.md): ' + description] }));
    assert.deepEqual(relations(directory), {
      status: 0, stderr: '', stdout: 'bd-tree-topic.md\tparts\tsd-leaf-target.md\t' + description + '\n',
    });
  });
});

test('list-relations 只將標頭說明中的實際連結算成第二個連結', () => {
  withDirectory(directory => {
    write(directory, 'sd-leaf-target.md', relationDocument());
    const cases = [
      ['詳見 [文件 [API]](notes.md)', true],
      ['詳見 [文件](notes.md#section(a))', true],
      ['語法為 `[文件](notes.md)`', false],
      ['顯示 \\[文件](notes.md)', false],
      ['文字 <!-- [文件](notes.md) -->', false],
    ];
    for (const [description, invalid] of cases) {
      write(directory, 'bd-tree-topic.md', relationDocument({ parts: ['[目標](sd-leaf-target.md): ' + description] }));
      const result = relations(directory);
      assert.equal(result.status, Number(invalid), description);
      if (invalid) assert.match(result.stderr, /^ERROR bd-tree-topic\.md:4: .*second link/);
      else assert.equal(result.stderr, '');
    }
  });
});

test('list-relations 拒絕沒有入邊的 partial leaf', () => {
  withDirectory(directory => {
    write(directory, 'sd-leaf-orphan.md', relationDocument({ partial: true }));
    const result = relations(directory);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, 'ERROR sd-leaf-orphan.md: partial leaf has no incoming relation\n');
  });
});

test('list-relations 在 leaf 升格時查到重新接線，接受 bough 宣告的依賴，並拒絕 leaf 依賴 bough', () => {
  withDirectory(directory => {
    write(directory, 'bd-tree-topic.md', relationDocument({ parts: [
      '[UI](sd-leaf-ui.md): 組成', '[Processor](sd-bough-processor.md): 組成', '[Format](sd-leaf-format.md): 組成',
      '[Report](sd-bough-report.md): 組成',
    ] }));
    write(directory, 'sd-bough-report.md', relationDocument({ parts: ['[Export](sd-leaf-export.md): 組成'] }));
    write(directory, 'sd-leaf-export.md', relationDocument());
    const parts = ['[Convert](sd-leaf-convert.md): 組成'];
    const depends = ['[Format](sd-leaf-format.md): 提供格式'];
    write(directory, 'sd-bough-processor.md', relationDocument({ parts }));
    write(directory, 'sd-leaf-ui.md', relationDocument({ depends: ['[Convert](sd-leaf-convert.md): 提供轉換'] }));
    write(directory, 'sd-leaf-convert.md', relationDocument({ depends }));
    write(directory, 'sd-leaf-format.md', relationDocument());
    assert.deepEqual(relations(directory, ['-a', 'sd-leaf-convert.md', '-f', 'du']), {
      status: 0, stderr: '', stdout: 'sd-leaf-convert.md\tdepends\tsd-leaf-format.md\t提供格式\nsd-leaf-ui.md\tdepends\tsd-leaf-convert.md\t提供轉換\n',
    });
    write(directory, 'sd-bough-processor.md', relationDocument({ parts, depends }));
    assert.deepEqual(relations(directory, ['-a', 'sd-bough-processor.md', '-f', 'd']), {
      status: 0, stderr: '', stdout: 'sd-bough-processor.md\tdepends\tsd-leaf-format.md\t提供格式\n',
    });
    write(directory, 'sd-bough-report.md', relationDocument({
      parts: ['[Export](sd-leaf-export.md): 組成'], depends: ['[Processor](sd-bough-processor.md): 提供轉換'],
    }));
    assert.deepEqual(relations(directory, ['-a', 'sd-bough-processor.md', '-f', 'u']), {
      status: 0, stderr: '', stdout: 'sd-bough-report.md\tdepends\tsd-bough-processor.md\t提供轉換\n',
    });
    write(directory, 'sd-leaf-ui.md', relationDocument({ depends: ['[Processor](sd-bough-processor.md): 提供轉換'] }));
    const result = relations(directory);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /^ERROR sd-leaf-ui\.md:\d+: a leaf depends on leaves only$/m);
  });
});

test('list-relations 要求檔名寫出角色，並照常輸出關係', () => {
  withDirectory(directory => {
    write(directory, 'docs/bd-topic.md', relationDocument({ parts: ['[模組](../sd-module.md): 組成'] }));
    write(directory, 'sd-module.md', relationDocument());
    const noRole = 'file name states no role: expected bd-forest-, bd-tree-, sd-bough-, or sd-leaf-\n';
    assert.deepEqual(relations(directory), {
      status: 1,
      stdout: 'docs/bd-topic.md\tparts\tsd-module.md\t組成\n',
      stderr: 'ERROR docs/bd-topic.md: ' + noRole + 'ERROR sd-module.md: ' + noRole,
    });
  });
});

test('list-relations 對舊角色檔名回報現行前綴', () => {
  withDirectory(directory => {
    const oldNames = ['docs/bd-atlas-system.md', 'docs/bd-map-backend.md', 'sd-branch-service.md'];
    for (const file of oldNames) write(directory, file, relationDocument());
    const result = relations(directory);
    assert.equal(result.status, 1);
    for (const file of oldNames) {
      assert.ok(result.stderr.includes(`ERROR ${file}: file name states no role: expected bd-forest-, bd-tree-, sd-bough-, or sd-leaf-\n`));
    }
  });
});

test('list-relations 接受只靠其他主題交付成果的 tree', () => {
  withDirectory(directory => {
    write(directory, 'docs/bd-tree-report.md', relationDocument({ depends: ['[帳務](bd-tree-ledger.md): 提供對帳結果'] }));
    write(directory, 'docs/bd-tree-ledger.md', relationDocument({ parts: ['[分錄](../sd-leaf-entry.md) (planned): 規劃中'] }));
    const result = relations(directory);
    assert.equal(result.stderr, '');
    assert.equal(result.status, 0);
  });
});

test('list-relations 拒絕與組成或 partial 標記不符的角色', () => {
  withDirectory(directory => {
    const valid = {
      'docs/bd-forest-system.md': { parts: ['[後端](bd-tree-backend.md): 一組'] },
      'docs/bd-tree-backend.md': { parts: ['[服務](../sd-bough-service.md): 組成'] },
      'sd-bough-service.md': { parts: ['[讀取](sd-leaf-reader.md): 組成'] },
      'sd-leaf-reader.md': {},
    };
    /** 寫出全部文件，其中一份以指定欄位取代。 */
    function writeWith(changed, fields) {
      for (const [file, original] of Object.entries(valid)) {
        write(directory, file, relationDocument(file === changed ? fields : original));
      }
    }
    writeWith();
    assert.equal(relations(directory).status, 0);
    const cases = [
      ['docs/bd-forest-system.md', { parts: ['[後端](bd-tree-backend.md): 一組', '[讀取](../sd-leaf-reader.md): 越過子層'] },
        /^ERROR docs\/bd-forest-system\.md:5: a forest links to assembly documents only$/m],
      ['docs/bd-forest-system.md', {}, /^ERROR docs\/bd-forest-system\.md:3: a forest must have parts$/m],
      ['docs/bd-tree-backend.md', { parts: ['[服務](../sd-bough-service.md): 組成', '[其他](bd-tree-other.md) (planned): 規劃中'] },
        /^ERROR docs\/bd-tree-backend\.md:5: a tree links to module documents only$/m],
      ['sd-bough-service.md', { parts: ['[讀取](sd-leaf-reader.md): 組成', '[主題](docs/bd-tree-future.md) (planned): 規劃中'] },
        /^ERROR sd-bough-service\.md:5: a bough links to module documents only$/m],
      ['docs/bd-tree-backend.md', {}, /^ERROR docs\/bd-tree-backend\.md:3: a tree must have parts or depends$/m],
      ['sd-bough-service.md', {}, /^ERROR sd-bough-service\.md:3: a bough must have parts$/m],
      ['sd-bough-service.md', { partial: true, parts: ['[讀取](sd-leaf-reader.md): 組成'] },
        /^ERROR sd-bough-service\.md: only a leaf can carry the partial marker$/m],
      ['sd-leaf-reader.md', { parts: ['[子模組](sd-leaf-child.md) (planned): 規劃中'] },
        /^ERROR sd-leaf-reader\.md:4: a leaf cannot have parts$/m],
      ['docs/bd-tree-backend.md', { parts: ['[服務](../sd-bough-service.md): 組成', '[未定](../sd-future.md) (planned): 規劃中'] },
        /^ERROR docs\/bd-tree-backend\.md:5: planned target file name states no role$/m],
      ['sd-leaf-reader.md', { depends: ['[未定](sd-future.md) (planned): 規劃中'] },
        /^ERROR sd-leaf-reader\.md:5: planned target file name states no role$/m],
    ];
    for (const [file, fields, diagnostic] of cases) {
      writeWith(file, fields);
      const result = relations(directory);
      assert.equal(result.status, 1, file);
      assert.match(result.stderr, diagnostic);
    }
  });
});

test('list-relations 略過巢狀程式碼並保留列表、引用和後續正文的診斷', () => {
  withDirectory(directory => {
    const file = 'bd-tree-topic.md';
    const parts = [PLANNED_PART];
    const sample = '[範例](sd-leaf-example.md) *示例*';
    const body = [
      '- 父層', '', '    - 範例', '', '        ~~~text', '        ' + sample, '        ~~~', '',
      '    - 一般列表項目', '',
      '> ```text', '> ' + sample, '> ```', '',
      '\t' + sample, '',
      '正文。',
    ];
    write(directory, file, relationDocument({ parts, body: body.join('\n') }));
    assert.deepEqual(relations(directory), {
      status: 0, stdout: 'bd-tree-topic.md\tparts\tsd-leaf-module.md\t規劃中\tplanned\n', stderr: '',
    });

    const bad = '[禁止](sd-leaf-example.md)';
    body[8] = '    - ' + bad;
    body[17] = bad;
    const withLinks = relationDocument({ parts, body: body.join('\n') });
    write(directory, file, withLinks);
    const actual = relations(directory);
    const expected = withLinks.split('\n').flatMap((line, index) => line.includes(bad)
      ? ['ERROR ' + file + ':' + (index + 1) + ': design document link belongs in the relation header\n'] : []).join('');
    assert.equal(actual.status, 1);
    assert.equal(actual.stderr, expected);

    for (const prefix of [['- 範例', '', '    ~~~text', '    ' + sample], ['> ~~~text', '> ' + sample]]) {
      const content = relationDocument({ parts, body: [...prefix, '', bad].join('\n') });
      write(directory, file, content);
      const result = relations(directory);
      assert.equal(result.status, 1);
      const badLine = content.split('\n').findIndex(line => line === bad) + 1;
      assert.equal(result.stderr, 'ERROR ' + file + ':' + badLine + ': design document link belongs in the relation header\n');
    }
  });
});

test('list-relations 驗證 forest 資料夾中的文件都是該 forest 的組成', () => {
  withDirectory(directory => {
    const stray = 'a document in a forest folder must be an assembly that is a part of ';
    const forest = 'docs/bd-forest-system.md';
    write(directory, forest, relationDocument({ parts: ['[後端](bd-forest-system/bd-tree-backend.md): 一組'] }));
    write(directory, 'docs/bd-forest-system/bd-tree-backend.md', relationDocument({ parts: ['[讀取](../../sd-leaf-reader.md): 組成'] }));
    write(directory, 'docs/bd-tree-other.md', relationDocument({ parts: ['[快取](../packages/bd-forest-cache/sd-leaf-cache.md): 組成'] }));
    write(directory, 'sd-leaf-reader.md', relationDocument());
    write(directory, 'packages/bd-forest-cache/sd-leaf-cache.md', relationDocument());
    assert.deepEqual(relations(directory, ['-a', 'docs/bd-forest-system.md', '-f', 'c']), {
      status: 0, stderr: '', stdout: 'docs/bd-forest-system.md\tparts\tdocs/bd-forest-system/bd-tree-backend.md\t一組\n',
    });
    const cases = {
      'docs/bd-forest-system/bd-tree-stray.md': forest,
      'docs/bd-forest-missing/bd-tree-lost.md': 'docs/bd-forest-missing.md',
    };
    for (const [file, owner] of Object.entries(cases)) {
      const target = write(directory, file, relationDocument({ parts: [PLANNED_PART] }));
      const result = relations(directory);
      assert.equal(result.status, 1, file);
      assert.equal(result.stderr, 'ERROR ' + file + ': ' + stray + owner + '\n');
      fs.unlinkSync(target);
    }

    const misplaced = 'docs/bd-forest-system/sd-leaf-misplaced.md';
    write(directory, misplaced, relationDocument());
    write(directory, 'docs/bd-tree-other.md', relationDocument({ parts: [
      '[快取](../packages/bd-forest-cache/sd-leaf-cache.md): 組成', '[誤放](bd-forest-system/sd-leaf-misplaced.md): 組成',
    ] }));
    assert.equal(relations(directory).stderr, 'ERROR ' + misplaced + ': ' + stray + forest + '\n');
  });
});

test('list-relations 拒絕 forest 資料夾中的一般檔案與子資料夾', () => {
  withDirectory(directory => {
    const forest = 'docs/bd-forest-system.md';
    const backend = '[後端](bd-forest-system/bd-forest-backend.md): 一組';
    const child = 'docs/bd-forest-system/bd-forest-backend.md';
    const childDesign = relationDocument({ parts: ['[API](../bd-tree-api.md): 一組'] });
    write(directory, forest, relationDocument({ parts: [backend] }));
    write(directory, child, childDesign);
    write(directory, 'docs/bd-tree-api.md', relationDocument({ parts: [PLANNED_PART] }));
    assert.equal(relations(directory).status, 0);

    const cases = {
      'docs/bd-forest-system/notes.md': forest,
      'docs/bd-forest-system/bd-notes.txt': forest,
      'docs/bd-forest-orphan/notes.md': 'docs/bd-forest-orphan.md',
    };
    for (const [file, owner] of Object.entries(cases)) {
      const target = write(directory, file, '# 筆記\n');
      const result = relations(directory);
      assert.equal(result.status, 1, file);
      assert.equal(result.stderr, 'ERROR ' + file + ': a document in a forest folder must be an assembly that is a part of ' + owner + '\n');
      fs.unlinkSync(target);
    }

    write(directory, child, '缺少標題\n');
    const invalidHeader = relations(directory);
    assert.equal(invalidHeader.status, 1);
    assert.equal(invalidHeader.stderr, 'ERROR ' + child + ': missing relation header: expected an H1 heading\n');
    write(directory, child, childDesign);

    const folder = 'docs/bd-forest-system/extra';
    const folderError = 'ERROR ' + folder + ': a forest folder cannot contain subdirectories\n';
    fs.mkdirSync(path.join(directory, folder));
    const empty = relations(directory);
    assert.equal(empty.status, 1);
    assert.equal(empty.stderr, folderError);
    const config = write(directory, 'docs/code-mereology.json', JSON.stringify({ exclude: [folder] }));
    assert.equal(relations(directory).stderr, folderError);
    fs.unlinkSync(config);
    write(directory, folder + '/bd-tree-extra.md', relationDocument({ parts: [PLANNED_PART] }));
    write(directory, forest, relationDocument({ parts: [backend, '[其他](bd-forest-system/extra/bd-tree-extra.md): 另一組'] }));
    const result = relations(directory);
    assert.equal(result.status, 1);
    assert.equal(result.stderr, folderError);
  });
});
