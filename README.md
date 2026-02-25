# 🦞 Diary Bun

AI日記ビューア & メトリクス - Elysia + Bun

## 機能

- 📅 日記一覧表示
- 📊 メトリクス（総エントリ数、単語数、月別統計）
- 🎨 ダークテーマUI
- ⚡ 高速（Bun ランタイム）

## セットアップ

```bash
bun install
```

## 実行

```bash
# 開発モード（ホットリロード）
bun dev

# 本番
bun start

# または just
just dev
```

## テスト

```bash
bun test
# または
just test
```

## API

| エンドポイント | 説明 |
|--------------|------|
| `GET /` | 日記一覧ページ |
| `GET /metrics` | メトリクスページ |
| `GET /diary/:date` | 特定日の日記 |
| `GET /api/entries` | 日記JSON一覧 |
| `GET /api/metrics` | メトリクスJSON |

## データソース

`/home/claw/projects/openclaw/リラ日記` のMarkdownファイルを読み込み

## 技術スタック

- **Runtime**: Bun v1.3.9
- **Framework**: Elysia
- **Template**: @elysiajs/html
- **Test**: Bun test (組み込み)
