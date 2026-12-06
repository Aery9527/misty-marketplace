# code-mereology

- 一套開發流程：設計文件定義模組邊界與行為，測試保存規格，也就是已確認的具體範例。
- 長期產出是測試、實作程式碼與選配的效能紀錄。
- 名字取自 mereology（部分整體論），即研究「部分與整體關係」的學問。「一個模組是某物的一部分」與「它只是依賴某物」之間的區別，貫穿整個文件模型。

## 快速導覽

- [它解決什麼問題](#它解決什麼問題)
- [四個階段](#四個階段)
- [文件模型](#文件模型)
- [檔名規則](#檔名規則)
- [值得知道的決策](#值得知道的決策)
- [規則放在哪裡](#規則放在哪裡)

---

## 它解決什麼問題

- 設計文件會腐爛：它描述某個東西怎麼運作，程式碼往前走了，一年後沒有人信任那份文件到願意打開它。
- 這個 skill 的解法是讓文件可能寫錯的東西變少：
    - 設計文件說明一個模組做什麼、擁有什麼職責、有哪些要注意的地方，但從不說明它怎麼做到。
    - 介面是指向真實程式碼的 Markdown link，而不是它的複本。
    - 行為由測試釘住，而不是由散文描述。
    - 留在文件裡的，是變動最慢的那一部分。
- 這裡沒有長期保存的實作計畫或獨立 SBE 文件：
    - 暫存的 `sd-*-plan.md` 可以用個別條目保留一個以上延後中的提案，但沒有一筆是現行設計或已確認規格。每筆條目在自己交付後個別刪除。
    - 凍結後的範例只活在失敗測試裡。測試無法在不變紅的情況下與程式碼脫節。

[返回開頭](#快速導覽)

---

## 四個階段

- 每個階段各自獨立載入。
- 每個階段都寫明動手之前需要什麼、自己會產出什麼，因此任一階段都能在沒有前置脈絡的情況下接手。

```mermaid
flowchart TD
    Plan["延後變更計畫<br/>階段之外的暫存意圖"]
    Design["Phase 1<br/>模組化設計<br/>文件與模組邊界"]
    subgraph PerLeaf["每個 leaf 模組各跑一輪"]
        Spec["Phase 2<br/>SBE 落成失敗測試<br/>範例變成紅燈測試"]
        Build["Phase 3<br/>實作<br/>一次讓一個測試轉綠"]
    end
    Measure["Phase 4<br/>效能驗證<br/>選用，之後隨時可做"]

    Plan -.->|"使用者選擇執行"| Design
    Design -->|"使用者確認每一份文件"| PerLeaf
    Spec -->|"使用者確認失敗測試"| Build
    Build -.->|"值得量測時"| Measure

    classDef gated stroke:#1f6feb,stroke-width:2px
    classDef optional stroke:#797979,stroke-width:2px,stroke-dasharray:4 2
    class Design,Spec,Build gated
    class Measure,Plan optional
```

- 兩條實線箭頭是使用者的 gate，agent 嚴禁靠自己的判斷跨過它們：
    - 使用者必須確認每一份文件，才能往下打開它的模組。
    - 使用者必須確認那組失敗的測試，才能寫下第一行實作。
- Phase 2 與 Phase 3 是每個 leaf 模組各跑一輪。
- 延後條目從 Phase 1 開始。中斷後續作時，依使用者已為該條目確認的產物重新進入：設計變更尚未確認時進 Phase 1，設計已確認而失敗測試尚未確認時進 Phase 2，兩者都已確認時進 Phase 3。

[返回開頭](#快速導覽)

---

## 文件模型

- 文件分兩層下降：
    - 主題層說明「組裝起來的整體交付什麼」。
    - 模組層說明「單一組件做什麼、邊界在哪」。
- 讀者從主題進入，再往下走到組件。

```mermaid
---
config:
  layout: dagre
  flowchart:
    wrappingWidth: 320
---
flowchart TD
    accTitle: 文件模型
    accDescr: 四種角色的文件之間可以有的 parts 與 depends 關係，以及 leaf 連到程式碼的介面連結。
    subgraph TopicLayer["主題層 — 放在 docs/"]
        Forest["bd-forest-checkout.md"]
        TreePayment["bd-tree-payment.md"]
        TreeOrder["bd-tree-order.md"]
        TreeMember["bd-tree-member.md"]
    end

    subgraph ModuleLayer["模組層 — 放在程式旁邊"]
        BoughOrder["sd-bough-order.md"]
        BoughPayment["sd-bough-payment.md"]
        Cart["sd-leaf-cart.md"]
        Charge["sd-leaf-charge.md"]
        Refund["sd-leaf-refund.md"]
        Risk["sd-leaf-risk.md"]
        Ledger["sd-leaf-ledger.md<br/>partial leaf"]
        Code["charge.go"]
    end

    Forest -->|"parts"| TreePayment
    Forest -->|"parts"| TreeOrder
    Forest -.->|"depends"| TreeMember
    TreeOrder -.->|"depends"| TreePayment
    TreeOrder --->|"parts"| BoughOrder
    TreePayment -.->|"depends"| TreeMember
    TreePayment -->|"parts"| BoughPayment
    TreeMember -->|"parts"| Risk
    BoughOrder -.->|"depends"| BoughPayment
    BoughOrder -->|"parts"| Cart
    BoughPayment -->|"parts"| Charge
    BoughPayment -->|"parts"| Refund
    BoughPayment -.->|"depends"| Risk
    Refund -.->|"depends"| Charge
    Charge -.->|"depends"| Ledger
    Charge ==>|"介面連結"| Code

    classDef topic stroke:#1f6feb,stroke-width:2px
    classDef module stroke:#2ea043,stroke-width:2px
    classDef partial stroke:#2ea043,stroke-width:2px,stroke-dasharray:6 3
    classDef code stroke:#797979,stroke-width:2px,stroke-dasharray:4 2
    class Forest,TreeOrder,TreePayment,TreeMember topic
    class BoughOrder,Cart,BoughPayment,Charge,Refund,Risk module
    class Ledger partial
    class Code code
```

- 粗箭頭是 leaf 正文中連到程式碼的介面連結，不屬於文件關係。
- `parts` 跟 `depends` 差異：
    - 實線箭頭是 `parts`，虛線箭頭是 `depends`，兩者都宣告在文件的標頭。
    - `parts` 是「我由誰組成」，`depends` 是「我需要誰幫忙」，例如：我家由客廳和臥室組成（`parts`），買房需要銀行貸款（`depends`）。
    - `parts` 會傳遞 tag，`depends` 不會傳遞。
    - 每個組件最多只有一個直接上層。關係由來源描述；組件只寫自己交付的能力，不記載誰擁有或依賴自己。
- 下表列出每種角色可以有的關係，例子取自圖中：

| 角色 | `parts` 連到 | `depends` 連到 | 圖中的例子 |
|------|--------------|----------------|------------|
| forest | `bd` | `bd` | `bd-forest-checkout.md` 由付款與訂單兩個主題組成，並需要會員主題交付的結果 |
| tree | `sd` | `bd` | 付款主題組裝付款 bough，並需要會員主題提供風險判定結果 |
| bough | `sd` | `sd` | `sd-bough-payment.md` 由扣款與退款組成，並需要風險檢查；`sd-bough-order.md` 需要整個付款概念 |
| leaf | 禁止 | leaf | `sd-leaf-refund.md` 需要扣款的能力 |
| partial leaf | 禁止 | 禁止 | `sd-leaf-ledger.md` 因為 `sd-leaf-charge.md` 依賴它而進場，還沒有 tree 連到它 |

- 圖中由會員主題交付風險檢查。若風控成為獨立主題，將會員 tree 的風控 `parts` 移到風控 tree，付款 tree 改為依賴風控 tree。若會員仍需要風險判定，也在自己的 `depends` 指向風控 tree。只要路徑與契約相同，風控 leaf 與使用它的付款 bough 都不必修改。
- `parts` 與 `depends` 都沒有循環相依。
- Tag 是文件的分類標籤，例如 `frontend`、`backend`，寫在標頭的 `tags` 行，用來找出與某個主題相關的文件：
    - 可用的 tag 與它的描述登記在 repository 根目錄的 `docs/code-mereology.json`。
    - [list-relations.mjs](scripts/list-relations.mjs) 用 `-t <tag>` 列出帶有該 tag 的文件，包含沿 `parts` 繼承來的。同一 tag 同時來自本地與祖先時只列一次，以本地宣告為準。搬移節點只改變繼承的部分。
- [list-relations.mjs](scripts/list-relations.mjs) 走訪標頭中的文件連結。Phase 3 用它反向找出受影響的上層與依賴者。

[返回開頭](#快速導覽)

---

## 檔名規則

| 檔名 | 位置 | 主題 |
|------|------|------|
| `bd-forest-<主題>.md` | scope 根目錄下的 `docs/`，或其中以父層 forest 命名的資料夾 | 由其他組裝文件組成的組裝：它們之間的關係，以及它們之間成立的事 |
| `bd-tree-<主題>.md` | scope 根目錄下的 `docs/`，或其中以所屬 forest 命名的資料夾 | 由模組組成的組裝：組裝起來的整體交付什麼，例如一項業務需求、一段架構說明、一條端到端的 data flow |
| `sd-bough-<功能>.md` | 與它所描述的程式碼放在一起 | 由子模組組成的抽象概念：子模組如何組裝成它 |
| `sd-leaf-<功能>.md` | 與它所描述的程式碼放在一起 | 單一模組：它的職責、邊界與注意事項 |
| `sd-bough-<功能>-plan.md`<br/>`sd-leaf-<功能>-plan.md` | 與去掉 `-plan` 後同名的設計文件放在一起 | 預計日後執行的暫存工作，每份檔案可有多筆以 `---` 分隔的條目；不在文件圖中，各筆條目交付後個別刪除 |
| `sd-bough-<功能>-perf.md`<br/>`sd-leaf-<功能>-perf.md` | 與它所量測的程式碼放在一起，也就是去掉 `-perf` 後同名的設計文件旁邊 | 最近三次的效能量測結果，每筆釘在一個 commit 上 |
| `docs/code-mereology.json` | Repository 根目錄的 `docs/` | 全庫共用的 code-mereology 設定。目前支援 `tags`（tag 表）與 `exclude`（文件掃描排除目錄）。見[內容規則](SKILL_ch.md#內容規則)。 |

- `bd-` 或 `sd-` 檔名的第二段是文件的角色，所以從檔案清單就看得出每份文件裝的是什麼。角色由文件的組成決定，檔名與組成不符時 [list-relations.mjs](scripts/list-relations.mjs) 會報錯。
- monorepo 採用同一模型的巢狀結構：
    - repository 根目錄 `docs/` 中的 forest 說明各 submodule 如何組裝。若根目錄主題只使用各 submodule 提供的結果，可用 tree，將 `parts` 留空，在 `depends` 列出提供結果的主題。
    - 每個 submodule 根目錄的 `docs/` 說明自己的內部。
- 同一個 `docs/` 之內也可以巢狀：forest 把模組分組，每組寫成一份子組裝文件，例如每層一份。
    - Forest 說明各組之間的關係。
    - 每份子層說明自己那一組的內部。
    - `docs/bd-forest-web.md` 的子層可以放進 `docs/bd-forest-web/`。該資料夾只放 forest 的 `parts` 直接連到的 `bd`，不含子資料夾。沒有被任何 forest 連到的 tree 直接放在 `docs/`。

[返回開頭](#快速導覽)

---

## 值得知道的決策

- **凍結後的範例只存在於測試。** 延後的條目可以先帶著提案用的暫時範例，但 Phase 2 必須重新驗證，並把確認後的案例寫成失敗測試。該筆條目保留到工作交付、必要測試全綠，且受影響的文件核對完成，之後在同一次變更刪除，不會留下第二個真相來源。
- **延後 plan 是意圖，不是規格。** 它可以不被任何文件連結，等到使用者選擇執行。執行時仍必須通過正常的設計與測試 gate；工作與設計文件一致後，該筆條目就刪除。
- **plan 的每筆條目先寫為什麼，才寫要做什麼。** 設計文件交付後仍會不斷收到新的變更需求，因此一份 plan 檔案可能裝著好幾筆在不同時間點記下、以 `---` 分隔的條目。每筆條目開頭都要寫促成它的需求——單看 delta，等到當時的情境被遺忘後，後續讀者無從判斷它是否還值得執行。
- **設計文件上限 300 行，圖不計入。** 超過就代表這個模組職責過重，唯一處理方式是切分更小的模組，嚴禁為了符合上限而壓縮模組資訊。
- **由使用者刪減測試，而不是勾選清單。** 判斷具體的 input 與 output 比判斷對它們的抽象描述更容易，因此拿來檢視的是測試本身，而不是一份逐項打勾的案例清單。
- **每個測試檔都在檔頭註解寫出自己所屬的設計文件。** 若沒有這行註解時，同個資料夾有第二份設計文件就會無法判斷所屬的設計模組。
- **既有模組是一次補一個能力面。** 新功能依賴沒有設計文件的既有模組時，先寫一份只涵蓋所需能力的 `partial leaf`，並以標記列出已寫的能力。Phase 2 只能為已寫進文件的能力寫測試；需要其他能力時，先回到 Phase 1 把它補進文件。模組的所有能力都寫完後，移除標記，它就成為一般的 leaf，可從 tree 沿 `parts` 直接或經 bough 到達它。
- **檔名寫出角色。** 每份文件是 forest、tree、bough 或 leaf，檔名寫明是哪一種。角色改變時，例如 leaf 被切分成 bough，必須改檔名，並在同一次變更中更新每一處對舊檔名的引用。
- **文件關係宣告在標頭。** `parts` 記錄文件的主題由哪些模組組成。`depends` 記錄需要外部提供什麼功能。每個連結附上理由，幫助讀者判斷要開啟哪些文件。
- **文件關係沒有循環相依。** `parts` 與 `depends` 都嚴禁成環。出現環代表有一份共用契約該被抽出來，或某項職責放錯了邊界，[list-relations.mjs](scripts/list-relations.mjs) 會把環報成錯誤。
- **Tag 沿組成傳遞。** 主題宣告的 tag 會透過繼承傳遞給下層，每個模組就可省略重複的 tag 宣告。透過查詢就能一次找到所有相關模組。

[返回開頭](#快速導覽)

---

## 規則放在哪裡

- 本檔案是概覽。
- agent 實際遵循的規則在 [SKILL_ch.md](SKILL_ch.md) 以及它路由過去的各階段 reference：
    - [Phase 1 — 模組化設計](references/phase1-design_ch.md)
    - [Phase 2 — SBE 落成失敗測試](references/phase2-sbe_ch.md)
    - [Phase 3 — 實作](references/phase3-tdd_ch.md)
    - [Phase 4 — 效能驗證](references/phase4-benchmark_ch.md)
- [採用與遷移](references/adoption_ch.md)收錄遷移步驟。何時載入見 [SKILL_ch.md](SKILL_ch.md#查詢與啟用)。
- 隨附的腳本：
    - [count-lines.mjs](scripts/count-lines.mjs) 計算受行數上限約束的行數。
    - [list-planned.mjs](scripts/list-planned.mjs) 列出標有 `(planned)` 的連結。
    - [list-plans.mjs](scripts/list-plans.mjs) 找出延後變更計畫。
    - [list-relations.mjs](scripts/list-relations.mjs) 驗證文件關係圖，並查詢關係與 tag。

[返回開頭](#快速導覽)
