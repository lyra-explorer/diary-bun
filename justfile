# Diary Bun - AI日記ビューア & メトリクス

# テスト環境準備
test-setup:
    echo "Bun test ready"

# テスト実行
test:
    bun test

# 開発サーバー起動
dev:
    bun run --watch src/index.ts

# 本番サーバー起動
start:
    bun run src/index.ts

# 通知
notify LEVEL "MESSAGE":
    #!/usr/bin/env bash
    case "{{LEVEL}}" in
        success) ICON="✅" ;;
        warn) ICON="⚠️" ;;
        error) ICON="❌" ;;
        *) ICON="ℹ️" ;;
    esac
    notify-send -u normal "Diary Bun" "${ICON} {{MESSAGE}}"
