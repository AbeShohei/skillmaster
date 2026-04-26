# SkillMaster

Claude Code のスキル / エージェント / コマンド・タスク履歴・利用トレンド・コストを **完全ローカル** で可視化するダッシュボード。

`~/.claude/` を読み取り専用で索引化し、SQLite に保存。Next.js が描画。外部送信ゼロ。

## 何が見えるか

| ページ | 内容 |
|---|---|
| `/` Overview | 件数サマリ、直近セッション、24h ツール頻度、最近のプロジェクト、トップ サブエージェント |
| `/inventory` | Skill / Agent / Command を検索・フィルタ可能な一覧。詳細で SKILL.md をレンダリング |
| `/projects` | プロジェクト一覧 + セッション数 + 累積コスト |
| `/projects/[id]` | プロジェクト内のセッション一覧 |
| `/projects/[id]/sessions/[sid]` | セッション内のイベントタイムライン (user/assistant/tool/sidechain) |
| `/trends` | 過去30日のトークン (モデル別)、ツール別棒グラフ、サブエージェント呼び出し、活動ヒートマップ |
| `/costs` | モデル別コスト円グラフ、トークン詳細、コスト上位セッション |
| `/logs` | cost-tracker / user history / cost を時系列マージしたログビューア (検索 + 期間 + ソース絞込) |

## データソース

`~/.claude/` 配下を以下の Tier で索引化:

**Tier 1**
- `skills/<name>/SKILL.md`, `agents/<name>.md`, `commands/<name>.md`
- `projects/<encoded-cwd>/<sessionId>.jsonl` + `<sessionId>/subagents/agent-*.jsonl` + `*.meta.json`
- `metrics/costs.jsonl`, `cost-tracker.log`, `bash-commands.log`, `history.jsonl`
- `homunculus/projects.json`

**Tier 2**
- `plans/*.md`, `todos/*.json`, `plugins/installed_plugins.json`

## セットアップ

```bash
npm install
npm run dev          # → http://localhost:3000 (PORT=任意 で変更可)
```

初回起動時に `~/.claude/` を全スキャンし `db/skillmaster.db` を作成 (~3秒)。
chokidar が `~/.claude/` を監視し、追記分を自動取り込み。

## DB再構築

```bash
npm run reindex      # DB を削除 (次回起動で再スキャン)
```

または:

```bash
curl -X POST http://localhost:3000/api/reindex
```

## アーキテクチャ

```
~/.claude/ ──→ parsers (lib/parsers) ──→ SQLite (better-sqlite3)
                       ↑
                 chokidar 監視
                       ↓
        Next.js Server Components が直接クエリ
```

- `instrumentation.ts` で起動フック → `lib/indexer/index.ts` の `bootIndexer()` 呼び出し
- スキャン状態 (オフセット) は `ingest_state` テーブルで永続化、追記専用パース
- WAL モードで読み書き並列性確保

## プライバシー

- 全データはローカルで完結。外部送信なし
- `~/.claude/` への書き込みは行わない (読み取りのみ)
- `db/` は `.gitignore` 済み
- `history.jsonl` や `bash-commands.log` には機密情報が含まれる可能性があるため、サーバを公開してはいけません (デフォルトで localhost のみ)
