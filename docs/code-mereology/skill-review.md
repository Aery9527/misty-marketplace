# code-mereology skill 審查

- 審查對象是 commit `a99b13f` 的 [SKILL.md][skill]、四份 phase reference、[CODE-MEREOLOGY.md][overview] 與 [scripts][scripts] 目錄。
- 行號指英文檔。每項修改必須同步套用到對應的 `_ch` 檔。
- 本文件只列出發現與建議，沒有修改 skill 的任何檔案。

## 目錄

- [結論](#結論)
- [驗證方式](#驗證方式)
- [腳本實際保證的範圍](#腳本實際保證的範圍)
- [自洽性問題](#自洽性問題)
- [完備性缺口](#完備性缺口)
- [精簡建議](#精簡建議)
    - [內容歸屬原則](#內容歸屬原則)
    - [合併時必須保留的條件](#合併時必須保留的條件)
    - [可合併的重複內容](#可合併的重複內容)
    - [可移出常駐內容的段落](#可移出常駐內容的段落)
    - [結構與用詞](#結構與用詞)
- [維護者的決定](#維護者的決定)
    - [C3 連結與標記之間的空白](#c3-連結與標記之間的空白)
    - [C5 可以放 bd 的 docs 目錄](#c5-可以放-bd-的-docs-目錄)
    - [G1 確認的證據](#g1-確認的證據)
    - [G5 scope 的判定準則](#g5-scope-的判定準則)
    - [G8 沒有 sd 可依附的紀錄](#g8-沒有-sd-可依附的紀錄)
    - [G9 plan 搜尋與 exclude](#g9-plan-搜尋與-exclude)
- [執行順序](#執行順序)

## 結論

- [SKILL.md][skill] 與 [phase1-design.md][p1] 中關於腳本行為的陳述與腳本邏輯沒有矛盾。核對的小節見 [驗證方式](#驗證方式)。
- [CODE-MEREOLOGY.md][overview] 有四句與腳本行為或 [SKILL.md][skill] 的規則不一致，見 C9、C10、C11。
- 自洽性問題有 11 項。最主要的兩項是延後項目的入口階段有兩種讀法，以及「design document」的規則字面上不約束 `bd`。
- 完備性缺口有 9 項。最主要的兩項是 cold load 時無法判定「已確認」狀態，以及 Phase 1 以外修改文件後沒有驗證要求。
- 精簡空間集中在同一條規則寫在多處。重複的副本已有內容不同的情況，見 C3。
    - [SKILL.md][skill] 以 `wc -w` 計算共 4371 個英文詞。可減少的詞數沒有估計，因為合併後的寫法尚未起草。
    - 已量得的段落大小：角色關係三個小節共 427 詞，採用與遷移流程共 294 詞。
- 有 7 項需要維護者判斷，都已決定。決定與驗收範例見 [維護者的決定](#維護者的決定)。

[回到目錄](#目錄)

---

## 驗證方式

- 完整讀取六份英文文件與九支腳本。
- 以腳本邏輯核對 [SKILL.md][skill] 的 Content Rules、Document Attributes、Query and Adoption、planned 連結規則，以及 [phase1-design.md][p1] 的 Line Counting 中關於腳本行為的陳述。
- 英文檔與 `_ch` 檔的標題數、項目數與編號步驟數全部相同。逐句內容沒有比對。
- 在暫存 repository 實測下列輸入，結果寫在 [腳本實際保證的範圍](#腳本實際保證的範圍)：
    - 301 行的文件交給 [count-lines.mjs][count]。
    - 帶標記而目標已存在的連結，以及沒有標記而目標不存在的連結，交給 [list-planned.mjs][planned]。
    - 連結與 `(planned)` 之間有三個空格。
    - 正文以 reference-style link 指向另一份設計文件。
    - leaf 的正文連結指向不存在的程式碼檔。
    - partial 標記只有前綴，沒有列出涵蓋的能力。
    - 規劃中的目標檔已建立，來源標頭仍帶 `(planned)`。
    - `exclude` 排除的目錄內有 plan 檔。
- 對本 repository 根目錄執行 [list-relations.mjs][rel] 的無選項檢查，exit code 為 `0`。
- 沒有驗證的項目：規則在實際任務中是否造成 agent 誤判。這需要以 eval 測量，本次只做靜態審查。

[回到目錄](#目錄)

---

## 腳本實際保證的範圍

- 這張表是後續建議的依據。文件要求執行腳本時，必須同時寫明要看輸出還是 exit code。

| 腳本 | 實測或由程式確認的行為 | 不檢查的事 |
|------|------------------------|------------|
| [count-lines.mjs][count] | 輸出計入的行數與路徑。301 行的文件輸出 `301`，exit code 為 `0`。Mermaid fence 沒有關閉時 exit code 為 `1`。 | 不比對 300 行上限。 |
| [list-planned.mjs][planned] | 列出後面帶 `(planned)` 的 inline link。連結與標記之間的空白數量不限。 | 不檢查目標是否存在。目標已存在的連結仍會列出。目標不存在而沒有標記的連結不會列出。 |
| [list-relations.mjs][rel] | 驗證標頭格式、角色與 `parts` 的對應、`depends` 兩端的種類、環、唯一上層、可達性、tag、forest 資料夾，以及正文中指向其他設計文件的 inline link 與斜體。目標檔已建立而標頭仍帶 `(planned)` 時回報 `planned target already exists`。 | 不檢查 scope、上下層之間的 `depends`、正文的 reference-style link、正文程式碼連結的目標是否存在。partial 標記只辨識前綴，不檢查內容。 |
| [list-plans.mjs][plans] | 列出路徑之下所有 `sd-*-plan.md`。 | 不套用 [code-mereology.json][config] 的 `exclude`。被排除目錄內的 plan 檔仍會列出。 |

[回到目錄](#目錄)

---

## 自洽性問題

| 編號 | 嚴重度 | 位置 | 問題 | 建議 |
|------|--------|------|------|------|
| C1 | 高 | [SKILL.md][skill] L20、L22、L25、L150 | L20 要求延後項目「match the phase rules below」。首次執行時，旁邊的 leaf 已確認且沒有失敗測試，字面上符合 L22 的 Phase 2 條件。L150 卻要求必須先由 Phase 1 更新並確認設計文件。 | L20 改成依該項目已確認的產物選擇入口，並刪除與 L150 重複的句子。設計變更尚未確認時進 Phase 1，舊 leaf 的確認不算。設計已確認而失敗測試尚未確認時進 Phase 2。兩者都已確認時進 Phase 3。嚴禁一律指定 Phase 1：L150 要求條目保留到實作完成，中斷後的續作不可被送回 Phase 1。 |
| C2 | 高 | [SKILL.md][skill] L36、L176、L177、L180、L187 | L36 定義 design document 等於 `sd`。L176、L177、L187 的規則因此字面上不約束 `bd`。[phase1-design.md][p1] 的組裝文件撰寫規則也沒有禁止程式碼的條文。`bd` 可以含程式碼區塊是否為本意，文件沒有說明。 | 維護者已決定：這三條同時約束 `bd` 與 `sd`。L176、L177、L187 的主詞改成同時涵蓋兩種文件。L180 的行數上限維持只適用 `sd`。在 [phase1-design.md][p1] 的組裝文件撰寫規則加上「除 Mermaid 外不含程式碼區塊」，與 leaf 的 L82 一致。本 repository 現有的一份 `bd` 與兩份 `sd` 只含 Mermaid 區塊，不需要修改。 |
| C3 | 中 | [SKILL.md][skill] L177、L182；[phase1-design.md][p1] L83、L119 | 同一條規則的兩份副本內容不同。L83 位於 leaf 的撰寫規則，比 L177 多了「implementation constraint」與「MUST link to it」，無法判定是刻意只對 leaf 加嚴還是遺漏同步。L182 只寫標記「immediately after」連結，L119 寫成最多一個空格，腳本接受任意數量的空白。 | 每條規則只留一份，見 S4 與 S7。維護者已決定空格規則：作者寫零個或一個半形空格，腳本維持現況。 |
| C4 | 中 | [SKILL.md][skill] L70、L120；[phase1-design.md][p1] L112 | L120 列出腳本驗證的項目，並說其餘由 Phase 1 驗證。清單漏列腳本已做的可達性檢查與 partial leaf 的入邊檢查。L70 與 L112 另外要求 Phase 1 驗證可達性，讀者無法得知無選項檢查已經涵蓋。 | 把兩項檢查補進 L120 的清單，並把 L70 與 L112 的驗證要求改成引用無選項檢查。 |
| C5 | 中 | [phase1-design.md][p1] L33 | 「`docs/` MUST NOT exist at any level in between」字面上禁止任何中間層有 `docs/` 目錄，包括與本 skill 無關的 `docs/`。 | 維護者已決定：任何層級的 `docs/` 目錄都可以存在，只有 scope 根目錄的 `docs/` 可以放 `bd`。L33 改成「MUST NOT place a `bd` in any `docs/` other than the one at a scope root」。 |
| C6 | 低 | [phase1-design.md][p1] L13、L174–177 | L13 要求寫作前先決定角色。L174 的第 7 步卻以寫完後的結果宣告「That node is a leaf」。第 8 到 10 步是全程適用的規則，不是依序執行的步驟。 | 第 7 步保留為遞迴的停止條件，改寫成「leaf 描述具體行為且在行數上限內時停止下降」。第 8 到 10 步改成清單後的規則項目。 |
| C7 | 低 | [phase4-benchmark.md][p4] L19、L24、L32 | L19 與 L32 要求每筆量測各帶目標。L24 要求紀錄先寫目標，再寫量測。檔頭目標與逐筆目標的關係沒有說明。 | 寫明檔頭是目前的目標，每筆量測保留量測當時的目標。L19 禁止改寫保留的紀錄，所以逐筆目標不可刪除。 |
| C8 | 低 | [phase4-benchmark.md][p4] L16；[SKILL.md][skill] L26；[phase3-tdd.md][p3] L58 | Phase 4 的第 1 步詢問是否需要量測。使用者已明確要求量測，或已在 Phase 3 結束時回答時，這一步重複詢問。 | 第 1 步改成：使用者已要求量測時只確認量測類型與目標。保留「使用者不需要量測時立即結束」的出口。 |
| C9 | 中 | [CODE-MEREOLOGY.md][overview] L210、L211 | L210 說 [count-lines.mjs][count]「checks the line limit」，腳本只輸出行數。L211 說 [list-planned.mjs][planned]「finds links to targets that do not exist yet」，腳本只找標記，不檢查目標。 | L210 改成「counts the lines the limit applies to」。L211 改成「lists the links marked `(planned)`」。 |
| C10 | 中 | [CODE-MEREOLOGY.md][overview] L3；[SKILL.md][skill] L15 | [CODE-MEREOLOGY.md][overview] 說設計文件是唯一的「specification document」。[SKILL.md][skill] 說測試是 specification 的唯一歸屬。兩句用同一個詞指不同的東西。 | 兩句分開用詞：leaf 寫行為契約，具體的輸入與輸出範例只凍結在測試。 |
| C11 | 中 | [CODE-MEREOLOGY.md][overview] L185；[SKILL.md][skill] L150–151 | L185 說 Phase 2 把範例寫成失敗測試後，條目「is then deleted」。L150–151 要求條目保留到實作交付、測試通過且受影響文件核對完成。 | L185 改成條目在交付並核對後刪除，與同一份文件的 L186 一致。 |

[回到目錄](#目錄)

---

## 完備性缺口

| 編號 | 嚴重度 | 位置 | 缺口 | 建議 |
|------|--------|------|------|------|
| G1 | 高 | [SKILL.md][skill] L22、L25；[phase2-sbe.md][p2] L18、L30；[phase3-tdd.md][p3] L14、L18–22 | 路由與兩個階段的前置條件都依賴「使用者已確認」。沒有條文說明確認記錄在哪裡。Phase 2 第 2 步的測試基準也只要求記下，沒有要求保存。中斷後重跑測試只能看到現在哪些通過，無法還原當時的基準，也無法證明哪組測試已獲確認。 | 在 Cross-Phase Rules 加一條：先從目前對話或使用者提供的紀錄找確認與基準的證據，缺哪一項就向使用者確認哪一項。嚴禁從檔案存在或 commit 推定已確認。維護者已決定不新增可保存的確認紀錄。 |
| G2 | 高 | [SKILL.md][skill] L151、L193；[phase2-sbe.md][p2] L35；[phase3-tdd.md][p3] L34–39、L48 | Phase 2、Phase 3、階段外維護與延後項目交付都會修改 `bd` 或 `sd`。只有 [phase1-design.md][p1] L133 與 L185 要求修改後計算行數並通過無選項檢查。 | 在 Cross-Phase Rules 加一條，分開寫兩項驗收條件。Phase 1 的 L133 改為引用這一條。L185 是階段產出，保留並註明它就是這一條要求的檢查。第一，修改 `sd` 後比較 [count-lines.mjs][count] 輸出的行數是否不超過 300，嚴禁以 exit code 判定。第二，無選項檢查必須在同一批修改的最後一步之後執行，且 exit code 為 `0`。建立規劃中的目標與移除 `(planned)` 是兩步，兩步之間檢查必然失敗。 |
| G3 | 中 | [SKILL.md][skill] L28；[phase1-design.md][p1] L8–9、L181–185 | Fallback 讓 Phase 1「check or establish」設計。Phase 1 的目的與產出只描述建立與修訂。檢查後發現已確認的文件已描述所需行為時，例如修正不符合設計的 bug，沒有條文說明下一步。 | 在 Phase 1 的 Exit Artifacts 加一項：文件不需要修改時不產出新文件，以該 leaf 回到 Phase Routing 重新比對。已有確認的失敗測試時進 Phase 3，沒有時進 Phase 2。 |
| G4 | 中 | [SKILL.md][skill] L27–28、L192 | 階段外維護只在程式碼「its folder」尋找 `sd`。`sd` 放在模組根目錄而程式碼在子目錄時會找不到：[sd-leaf-session-transfer.md][transfer] 位於 [codex-plugin][cp]，它連結的程式碼位於 [codex-plugin/scripts/lib][cplib]。找不到 `sd` 時的處理也沒有寫。 | 改成由程式碼所在目錄逐層向上尋找 `sd`，並搜尋連結該檔案的 `sd`。這兩種方式只能得到候選文件：[sd-leaf-session-transfer.md][transfer] 與 [sd-leaf-broker-session-lifecycle.md][broker] 都連到 [claude-companion.mjs][companion]。必須再以此次修改的行為、各 leaf 的職責與既有測試的歸屬選出負責文件。沒有候選時仍依 L27–28 判斷：不改變模組邊界與可觀察行為時直接修改，否則進 Phase 1。 |
| G5 | 中 | [SKILL.md][skill] L48、L115–118；[phase1-design.md][p1] L32–33 | 跨 scope 規則全部依賴「scope」與「submodule」，兩個詞只有舉例，沒有定義。腳本不檢查 scope。本 repository 沒有 `.gitmodules`，[bd-tree-bridge-runtime.md][bridge] 卻放在 plugin 目錄的 `docs/`，可見 submodule 不是指 git submodule。 | 維護者已決定判定準則。在 Document Model 加一條定義：scope 是 repository 根目錄，或是套件、plugin、git submodule 這類自成發布或建置單元的根目錄。同步或建置後成為這種根目錄的來源目錄也算。 |
| G6 | 中 | [phase1-design.md][p1] L148–150、L159；[SKILL.md][skill] L136 | Role Change 說 Promotion Lifecycle 決定每個測試檔移到哪個 leaf。Promotion Lifecycle 只說必須重新指向，沒有判定方法。判定準則只寫在採用流程的第 2 步，而且結果只有「停止並回報」。 | 在 Promotion Lifecycle 寫明兩種情況。無法確認行為由哪個 leaf 擁有時，停止並回報。已確認同一個測試檔的案例分屬兩個子 leaf 時，依職責拆檔、保留案例與斷言、更新檔頭並重跑測試。同時寫明拆檔不屬於 L149–150 禁止的改寫。 |
| G7 | 低 | [SKILL.md][skill] L91；[phase1-design.md][p1] L46 | L46 要求審查時檢查 reference-style links 與組裝文件的抽象層級，沒有說明原因。前者的原因是腳本只辨識正文的 inline link。 | 在 L91 的規則旁寫明腳本只檢查 inline link，其他連結形式必須人工檢查。L46 保留抽象層級的檢查。 |
| G8 | 低 | [SKILL.md][skill] L144；[phase4-benchmark.md][p4] L19 | plan 檔與 perf 紀錄都必須放在既有 `sd` 旁。對象沒有 `sd` 時沒有處理方式，例如跨模組的端到端量測。 | 維護者已決定：停止並回報使用者。在 L144 與 [phase4-benchmark.md][p4] L19 寫明 plan 檔與 perf 紀錄只能放在既有 `sd` 旁，嚴禁只為安放紀錄而新增 `sd`。 |
| G9 | 中 | [SKILL.md][skill] L93、L132、L148 | L132 要求以 `exclude` 排除重複來源的產生副本。L148 要求對 repository 根目錄執行 [list-plans.mjs][plans]，腳本卻不套用 `exclude`。來源與副本內的 plan 檔會各列出一次。 | 維護者已決定腳本不變。現有測試明確斷言被排除目錄內的 plan 檔仍會列出，這是刻意的行為：多列出副本看得見，漏列看不見。在 L148 寫明腳本不套用 `exclude`，審查時必須辨識來源與副本。 |

[回到目錄](#目錄)

---

## 精簡建議

### 內容歸屬原則

- 目前同一條規則同時寫在 [SKILL.md][skill] 與 phase reference。建議每種內容只有一個歸屬：
    - [SKILL.md][skill] 寫文件必須滿足的不變條件，以及每個階段都會用到的腳本用法。
    - Phase reference 寫該階段的步驟，並以連結引用不變條件。
    - [CODE-MEREOLOGY.md][overview] 寫給人看的設計理由。

```mermaid
flowchart TD
    accTitle: Proposed home for each kind of content
    accDescr: SKILL.md holds invariants and routes to references that hold procedures. A new adoption reference is loaded only when validation reports unmigrated files. The overview holds rationale only.
    Skill["SKILL.md<br/>invariants and script usage<br/>always loaded"]
    subgraph OnDemand["Loaded on demand"]
        Phases["phase1 to phase4 references<br/>procedure of one phase"]
        Adoption["adoption reference, new<br/>migration of an existing repository"]
    end
    Overview["CODE-MEREOLOGY.md<br/>rationale for human readers"]

    Skill -->|"routes by task"| Phases
    Skill -.->|"routes only when validation reports unmigrated files"| Adoption
    Phases -->|"cite an invariant by link, never restate it"| Skill
    Overview -.->|"explains why, holds no rule"| Skill

    classDef always stroke:#1f6feb,stroke-width:2px
    classDef demand stroke:#2ea043,stroke-width:2px
    classDef human stroke:#797979,stroke-width:2px,stroke-dasharray:4 2
    class Skill always
    class Phases,Adoption demand
    class Overview human
```

### 合併時必須保留的條件

- 每個引用必須是直接指向 [SKILL.md][skill] 小節的連結。驗收方式是只開啟單一 reference，確認每條被移走的規則都能沿連結找到。
- 每個 reference 的前置條件必須留在該 reference。
- 只適用一種角色的規則嚴禁併入全域規則。例如 [phase1-design.md][p1] L83 屬於 leaf 的撰寫規則，併入 [SKILL.md][skill] L177 會把它擴及 bough。
- 各階段不同的條件必須保留。例如 Phase 1 查詢直接關係與祖先鏈，Phase 3 與階段外維護查詢祖先鏈與直接依賴者。
- [SKILL.md][skill] 與 phase reference 是 agent 文件。[ai-agent-docs.md][agentdocs] L14 禁止 agent 文件使用 Markdown 表格，合併後的內容必須用清單。

### 可合併的重複內容

| 編號 | 主題 | 目前出現處 | 建議的唯一出處 |
|------|------|------------|----------------|
| S1 | 各角色的 `parts` 與 `depends` 可連到什麼 | [SKILL.md][skill] L52–56、L64–66、L101–112；[phase1-design.md][p1] L16–24、L81、L90–91 | 以 [SKILL.md][skill] L101–112 的每角色清單為唯一出處，每項依序寫 `parts`、`depends` 與 `parts` 可否為空。Roles 小節只留每個角色的用途。[phase1-design.md][p1] 的 Role Determination 只留判定順序。 |
| S2 | `<skill-root>` 的解析方式與腳本用法 | [SKILL.md][skill] L128、L168；[phase1-design.md][p1] L120、L127；[phase2-sbe.md][p2] L63 | [SKILL.md][skill] 加一份腳本清單，每支腳本一項，清單前用一條規則說明 `<skill-root>`。每項寫明輸入、exit code 的意義與腳本不檢查的事，內容見 [腳本實際保證的範圍](#腳本實際保證的範圍)。其他四處只留指令。 |
| S3 | 行數上限、計算方式與 Mermaid fence 形式 | [SKILL.md][skill] L57、L72、L73、L179–181；[phase1-design.md][p1] L58、L124–125、L139 | 上限、計算公式、fence 形式與「只能拆分」留在 [SKILL.md][skill] L179–181。「旁檔不受上限」在 L72、L73、L180 各寫一次，只留 L180。[phase1-design.md][p1] 的 Line Counting 只留腳本呼叫與哪些行會計入。L73 的「perf 不屬於關係圖」是另一條規則，必須保留。 |
| S4 | 連結的固定形式與 `(planned)` 標記 | [SKILL.md][skill] L88–89、L182；[phase1-design.md][p1] L119 | 在 Content Rules 定義一次「單行 inline link、無 title、label 無方括號、目標無空白與括號」，以及標記與連結之間允許的空白。標頭關係連結與 planned 連結都引用這個定義。 |
| S5 | 祖先查詢與依賴者查詢的指令 | [SKILL.md][skill] L192；[phase1-design.md][p1] L45、L64；[phase3-tdd.md][p3] L22、L39 | 在 Query and Adoption 為 `-f p -d a` 與 `-f u` 各取一個名稱。其他位置以名稱引用，並保留各自要執行哪幾項查詢。 |
| S6 | partial leaf 的轉換 | [SKILL.md][skill] L67–70、L112；[phase1-design.md][p1] L107、L110、L112 | 轉換步驟是 Phase 1 的程序，只留在 [phase1-design.md][p1]。目前 L112 重述規則後又連回 [SKILL.md][skill] L70，形成互相引用。[SKILL.md][skill] 只留標記、上層數量與空的 `parts` 及 `depends`。 |
| S7 | 設計文件不寫程式碼與實作細節 | [SKILL.md][skill] L176–177；[phase1-design.md][p1] L80、L82–83 | 共通的規則留在 [SKILL.md][skill]。[phase1-design.md][p1] 的 leaf 規則只留 leaf 專屬的條件，不再重述共通部分。 |
| S8 | 延後計畫的性質與入口 | [SKILL.md][skill] L20、L72、L147–150 | 「可不被連結」「由搜尋而非關係圖發現」「只把該項目當成需求」各寫了兩次。全部留在 Deferred Change Plans，L20 與 L72 只留連結與 C1 的入口條件。 |
| S9 | forest 資料夾、群組間依賴、`parts` 的層級 | [SKILL.md][skill] L49–51、L108、L113、L119；[phase1-design.md][p1] L34、L39、L54、L91 | 留在 [SKILL.md][skill]。[phase1-design.md][p1] L35 關於巢狀 forest 的規則只出現在 phase 1，移到 [SKILL.md][skill] L49–51 之下。 |
| S10 | SBE 不寫進文件 | [SKILL.md][skill] L15；[phase2-sbe.md][p2] L22–25、L44 | [phase2-sbe.md][p2] L23–24 的「Writing the SBE into a document would restate...」與 L44 重複，刪除該句。同一節關於未實作骨架與確認時點的句子必須保留。L45 禁止保存討論內容，是另一條規則，必須保留。 |

### 可移出常駐內容的段落

- [SKILL.md][skill] L132–139 的採用與遷移流程只在既有 repository 第一次採用或升級舊版命名時使用。
    - 建議移到新的 `references/adoption.md`。
    - Query and Adoption 必須保留入口：無選項檢查回報缺少標頭、檔名沒有角色或多個 `parts` 上層時，載入該 reference。
    - 其中 `bd-atlas-`、`bd-map-`、`sd-branch-` 的舊名對照屬於過渡內容，不適合放在每次都載入的文件。
- [SKILL.md][skill] L183 說明空白字元包含哪些 Unicode 範圍，以及 `U+FEFF` 在目標內屬於路徑。
    - 這是腳本的比對細節。[list-planned.mjs][planned] 的註解只寫了空白的範圍，沒有寫 `U+FEFF`。
    - 建議把 L183 移到腳本註解並補上 `U+FEFF`。[SKILL.md][skill] 只留「目標不含空白」。
- [phase1-design.md][p1] L96–101 的 Partial Leaf 前言與 [SKILL.md][skill] L68 重複，其餘是設計理由，[CODE-MEREOLOGY.md][overview] L191 已有相同說明。建議刪除。

### 結構與用詞

- [SKILL.md][skill] L29 的後半句「MUST NOT load a phase reference it does not」與前半句同義，刪除後半句。
- [SKILL.md][skill] L65 與 L66 分別說 bough 不是 Phase 2 的輸入、只有 leaf 是 Phase 2 的輸入，留 L66 即可。
- [SKILL.md][skill] L178 與 L187 都要求以 Mermaid 呈現。合併成一條，並保留 L187 的「讀者是人」。
- [SKILL.md][skill] 的 Deferred Change Plans 把 `sd-<role>-<feature-name>-plan.md` 寫了 4 次、`sd-<role>-<feature-name>.md` 寫了 3 次。在該節第一項定義「plan 檔」與「對應的設計文件」，之後用這兩個詞。
- 六份英文文件的佔位符有兩種寫法：`<feature>` 出現 8 次、`<feature-name>` 出現 13 次，`<topic>` 出現 3 次、`<topic-name>` 出現 2 次。統一成一種。
- `sd` 有「design document」「module document」兩個別名，`bd` 有「assembly document」「topic」兩個別名，另有「component」與「node」。建議每種文件只留一個別名。
- [phase1-design.md][p1] 的 Location Decision 有 12 步，其中第 5 到 11 步決定擁有者、依賴與環，不是位置。該節開頭也說它規劃的是關係圖，建議改名為 Graph Planning。
- [phase1-design.md][p1] L45 與 L46 接在 Location Decision 的編號清單之後，內容卻是修改既有文件前的查詢，以及三種文件共用的撰寫規則。建議分別移到該節開頭與 Writing Rules 之前。
- [phase3-tdd.md][p3] L58 的「詢問是否執行 Phase 4」是動作，不是產出，建議從 Exit Artifacts 移到 Workflow 的最後一步。

[回到目錄](#目錄)

---

## 維護者的決定

- 下表七項都已由維護者決定。各小節的範例是修改 skill 時的驗收案例。
- 範例中標示「實測」的腳本結果都在暫存 repository 執行過。

| 編號 | 決定 |
|------|------|
| C2 | 禁止程式碼、只寫行為、讀者是人這三條規則同時約束 `bd` 與 `sd`。行數上限維持只適用 `sd`。 |
| C3 | 作者規則是連結與 `(planned)` 之間有零個或一個半形空格。腳本維持現況，接受的範圍比規則寬。 |
| C5 | 任何層級的 `docs/` 目錄都可以存在。只有 scope 根目錄的 `docs/` 可以放 `bd`。 |
| G1 | 不新增確認紀錄。證據只來自目前對話與使用者提供的資訊，缺少時詢問。 |
| G5 | scope 是 repository 根目錄，或是自成發布或建置單元的根目錄。 |
| G8 | 對象沒有 `sd` 時停止，由使用者決定下一步。plan 檔與 perf 紀錄只能放在既有 `sd` 旁。 |
| G9 | [list-plans.mjs][plans] 維持不套用 `exclude`。文件寫明這個行為與審查時的處理方式。 |

### C3 連結與標記之間的空白

| 連結與 `(planned)` 之間 | [list-planned.mjs][planned] 實測 | 依作者規則 |
|------|------|------|
| 沒有字元 | 列出 | 合規 |
| 一個半形空格 | 列出 | 合規 |
| 三個半形空格 | 列出 | 違規，但標記仍有效 |
| 一個 tab | 列出 | 違規，但標記仍有效 |
| 一個 `U+0085` | 列出 | 違規，但標記仍有效 |
| 一個 `U+FEFF` | 不列出 | 違規，標記失效 |
| 換行 | 不列出 | 違規，標記失效 |
| 文字，例如 `is` | 不列出 | 不是標記 |

### C5 可以放 bd 的 docs 目錄

- 下表假設 repository 根目錄與 `packages/pay` 是兩個 scope 根目錄。

| 路徑 | 結果 |
|------|------|
| `docs/bd-forest-shop.md` | 合規，位於 scope 根目錄的 `docs/` |
| `packages/pay/docs/bd-tree-pay.md` | 合規，位於 scope 根目錄的 `docs/` |
| `packages/docs/guide.md` | 合規，`docs/` 目錄可以存在 |
| `packages/docs/bd-tree-shared.md` | 違規，這個 `docs/` 不在 scope 根目錄 |
| `packages/pay/src/api/docs/openapi.md` | 合規，`docs/` 目錄可以存在 |
| `packages/pay/src/api/docs/bd-tree-api.md` | 違規，這個 `docs/` 不在 scope 根目錄 |

- 這條規則只能靠 Phase 1 人工檢查。實測把 `bd` 放在 `src/deep/` 與 `packages/docs/`，[list-relations.mjs][rel] 的 exit code 仍為 `0`。

### G1 確認的證據

| 情境 | 預期行為 |
|------|------|
| 同一段對話。使用者先前說過設計可以，現在要求寫測試。 | 對話內有證據，進 Phase 2。 |
| 新對話。`sd-leaf-refund.md` 與 5 個失敗測試都已提交。使用者說「繼續實作 refund」。 | 找不到證據，詢問一次：設計文件與這 5 個測試是否都已確認。使用者答是，進 Phase 3。 |
| 新對話。設計已提交，測試檔存在但尚未確認。使用者說「繼續 refund」。 | 詢問後得知只有設計已確認，回到 Phase 2 呈現測試。 |
| 設計確認之後，文件又被修改。 | 新對話一律詢問，使用者依現在的內容回答。 |
| Phase 2 中斷後續作，需要知道哪些測試原本就通過。 | 基準無法還原，詢問使用者。 |

### G5 scope 的判定準則

- scope 是 repository 根目錄，或是套件、plugin、git submodule 這類自成發布或建置單元的根目錄。
- 同步或建置後成為這種根目錄的來源目錄也算 scope 根目錄。

| 目錄 | 事實 | 結果 |
|------|------|------|
| 本 repository 根目錄 | 無 | 是 scope |
| [codex-plugin][cp] | `docs/` 內有 [bd-tree-bridge-runtime.md][bridge]。同步後成為 Codex 套件 `misty-claude` 的根目錄。 | 是 scope，屬於來源目錄 |
| [skills/code-mereology][cm] | 一個 skill，隨 bundle 發布，不單獨發布。 | 不是 scope |
| 假設的 `packages/pay` | 有自己的 `package.json`，獨立建置並發布為套件。 | 是 scope |
| 假設的 `packages/pay/src/api` | 一般的原始碼目錄。 | 不是 scope |

### G8 沒有 sd 可依附的紀錄

| 情境 | 預期行為 |
|------|------|
| 量測 checkout 的端到端延遲。路徑經過 `sd-leaf-cart.md` 與 `sd-leaf-charge.md`，兩者的共同上層是 `bd-forest-checkout.md`。 | 停止。詢問改為逐模組量測，或把紀錄記在 skill 之外。 |
| 量測範圍的共同上層是 `sd-bough-payment.md`。 | 寫入 `sd-bough-payment-perf.md`。現行規則已允許。 |
| 延後「新增 coupon 模組」。模組還沒有 `sd`。 | 停止。詢問先由 Phase 1 建立設計，或記在 skill 之外。 |
| 延後修改一個已有程式碼但沒有 `sd` 的模組。 | 停止，處理方式同上一列。 |

### G9 plan 搜尋與 exclude

- 腳本維持現況。[code-mereology-scripts.test.mjs][tests] 斷言被排除目錄內的 plan 檔仍會列出。`.git`、`.hg`、`.svn`、`.worktree` 這四種目錄照常略過。
- 套用 `exclude` 會讓被排除目錄內不是副本的 plan 檔不再列出，而且沒有任何提示。
- 下表假設 `exclude` 列有 `codex-plugins` 與 `legacy`，前者是產生的副本，後者不是。

| 列出的路徑 | 審查時的處理 |
|------|------|
| `skills/claude/codex-plugin/sd-leaf-x-plan.md` | 來源，列為一件待辦。 |
| `codex-plugins/misty-claude/sd-leaf-x-plan.md` | 產生的副本，與來源視為同一件待辦。 |
| `legacy/sd-leaf-old-plan.md` | 不是副本，自成一件待辦。 |

[回到目錄](#目錄)

---

## 執行順序

- 修改分成五個里程碑。每個里程碑完成後先審查，通過後提交，再進下一個。
- 每次修改 [skills][skills-dir] 之下的檔案後，依 [LORE.md][lore] 執行 Codex 套件同步。

1. 修正與腳本或規則不符的陳述：C4、C9、C10、C11。
2. 寫入維護者的決定：C2、C3、C5、G1、G5、G8、G9。
3. 修正流程：C1、C6、C7、C8、G2、G3、G4、G6、G7。
4. 依 [內容歸屬原則](#內容歸屬原則) 合併 S1 到 S10，一次處理一個主題。每次合併後依 [合併時必須保留的條件](#合併時必須保留的條件) 驗收。
5. 移出採用與遷移流程，再處理 [結構與用詞](#結構與用詞)。

[回到目錄](#目錄)

[skill]: ../../skills/code-mereology/SKILL.md
[overview]: ../../skills/code-mereology/CODE-MEREOLOGY.md
[p1]: ../../skills/code-mereology/references/phase1-design.md
[p2]: ../../skills/code-mereology/references/phase2-sbe.md
[p3]: ../../skills/code-mereology/references/phase3-tdd.md
[p4]: ../../skills/code-mereology/references/phase4-benchmark.md
[scripts]: ../../skills/code-mereology/scripts
[rel]: ../../skills/code-mereology/scripts/list-relations.mjs
[planned]: ../../skills/code-mereology/scripts/list-planned.mjs
[count]: ../../skills/code-mereology/scripts/count-lines.mjs
[plans]: ../../skills/code-mereology/scripts/list-plans.mjs
[tests]: ../../scripts/tests/code-mereology-scripts.test.mjs
[config]: ../code-mereology.json
[transfer]: ../../skills/claude/codex-plugin/sd-leaf-session-transfer.md
[broker]: ../../skills/claude/codex-plugin/sd-leaf-broker-session-lifecycle.md
[companion]: ../../skills/claude/codex-plugin/scripts/claude-companion.mjs
[bridge]: ../../skills/claude/codex-plugin/docs/bd-tree-bridge-runtime.md
[cp]: ../../skills/claude/codex-plugin
[cplib]: ../../skills/claude/codex-plugin/scripts/lib
[cm]: ../../skills/code-mereology
[agentdocs]: ../../skills/write-md/references/ai-agent-docs.md
[skills-dir]: ../../skills
[lore]: ../../LORE.md
