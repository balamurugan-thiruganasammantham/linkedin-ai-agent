# Claude Agent Memory

## Project: LinkedIn AI Agent
**Last updated**: 2026-03-20
**Status**: v1.1.0 — Production-ready with fixes applied

---

## What Has Been Built

### Core Modules
| Module | Path | Status |
|--------|------|--------|
| Scraper (RSS + Web) | `src/scraper/index.js` | ✅ Working — 8 RSS feeds + HN scraping |
| AI Summarizer | `src/ai/index.js` | ✅ Working — distilbart-cnn-6-6 via ONNX |
| Media Handler | `src/media/index.js` | ✅ Working — image resize + PDF download |
| LinkedIn Publisher | `src/publisher/index.js` | ✅ Working — UGC API with media upload |
| Scheduler | `src/scheduler/index.js` | ✅ Working — cron (daily/hourly) |
| Pipeline | `src/pipeline.js` | ✅ Working — full orchestration |
| Health Server | `src/index.js` | ✅ Working — /health endpoint with metrics |
| Config Validator | `config/validate.js` | ✅ Added — startup validation |

### Infrastructure
- **Dockerfile**: node:20-slim with libvips
- **render.yaml**: Worker service config
- **deploy.sh**: Auto commit + push + deploy
- **Store**: JSON-based duplicate prevention (500 entry cap)
- **Logger**: Winston with file rotation (5MB, 3 files)
- **Retry**: Exponential backoff utility

---

## Key Architectural Decisions

1. **CommonJS over ESM**: Project uses `require()` — `@xenova/transformers` loaded via dynamic `import()` since it's ESM-only
2. **cheerio pinned to 1.0.0-rc.12**: v1.x requires Node 20+, our minimum is Node 18
3. **Local AI model**: Using Xenova/distilbart-cnn-6-6 — runs on CPU, ~24s initial load, ~14s per summary
4. **JSON store over database**: Simple file-based persistence, sufficient for single-instance deployment
5. **Health check server**: HTTP server on PORT for Render health monitoring + pipeline status

---

## Bugs Found & Fixed (v1.1.0)

| # | Bug | Fix |
|---|-----|-----|
| 1 | OpenAI RSS feed returns 403 | Removed from feed list, added MIT Tech Review |
| 2 | No startup validation — silent failures if .env missing | Added `config/validate.js` with clear error messages |
| 3 | Pipeline `isRunning` flag is a race-prone boolean | Added timestamp-based lock with 10min timeout |
| 4 | Health check returns no error state info | Added `lastRun`, `lastError`, `postsToday` to /health |
| 5 | Fragile error message string matching in pipeline | Used typed error class `ConfigError` |
| 6 | Logs directory race condition on first startup | Logger now creates directory defensively |

---

## Pending Improvements (Future Sessions)

- [ ] Add rate limiting for LinkedIn API (avoid 429s)
- [ ] Add content quality scoring with sentiment analysis model
- [ ] Support LinkedIn carousel posts (multi-image)
- [ ] Add Slack/webhook notifications on post success/failure
- [ ] Implement A/B testing for post templates
- [ ] Add metrics dashboard (Prometheus/Grafana compatible)
- [ ] Support multiple LinkedIn accounts
- [ ] Add RSS feed health monitoring (auto-remove dead feeds)
