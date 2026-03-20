# Claude Agent Memory

## Project: LinkedIn AI Agent
**Last updated**: 2026-03-20
**Status**: v1.5.0 — Meta-agent improvements: dedup, office templates, strategy hashtags

---

## What Has Been Built

### Core Modules
| Module | Path | Status |
|--------|------|--------|
| Scraper (RSS + Web) | `src/scraper/index.js` | ✅ Working — 8 RSS feeds + HN scraping |
| AI Post Generator | `src/ai/index.js` | ✅ Gen Z style — 20 hooks, 14 commentary templates, dedup engine |
| Style Analyzer | `src/ai/index.js` → `analyzeStyle()` | ✅ 6-point scoring: emoji, slang, humor, advice, anti-corporate, hashtags |
| Media Handler | `src/media/index.js` | ✅ Original + processed image downloads, PDF support |
| LinkedIn Publisher | `src/publisher/index.js` | ✅ UGC API with media upload |
| Scheduler | `src/scheduler/index.js` | ✅ cron (daily/hourly) |
| Pipeline | `src/pipeline.js` | ✅ MODE-aware (dev skips LinkedIn) |
| Health Server | `src/index.js` | ✅ /health with pipeline metrics |
| Config Validator | `config/validate.js` | ✅ Startup validation |
| Strategy Engine | `src/strategy/index.js` | ✅ Self-learning: engagement scoring, optimal timing, style correlation |
| Trend Discovery | `src/scraper/trends.js` | ✅ Autonomous: HN API trending + GitHub trending |
| Test Agent | `src/test-agent/index.js` | ✅ Multi-cycle runner with style + engagement scoring |
| Test Logger | `src/test-agent/test-logger.js` | ✅ Outputs to test-output/ with style-report.json |

### Infrastructure
- **Dockerfile**: node:20-slim with libvips
- **render.yaml**: Worker service config
- **deploy.sh**: Auto commit + push + deploy
- **MODE env var**: `development` (no posting) vs `production` (real posting)
- **Store**: JSON-based duplicate prevention (500 entry cap)
- **Logger**: Winston with file rotation (5MB, 3 files)
- **Retry**: Exponential backoff utility

---

## Key Architectural Decisions

1. **CommonJS over ESM**: Project uses `require()` — `@xenova/transformers` loaded via dynamic `import()`
2. **cheerio pinned to 1.0.0-rc.12**: v1.x requires Node 20+, our minimum is Node 18
3. **Local AI model**: Xenova/distilbart-cnn-6-6 — CPU, ~2s load (cached), ~18s per summary
4. **JSON store over database**: File-based persistence, sufficient for single-instance
5. **Health check server**: HTTP on PORT for Render monitoring + pipeline status
6. **Gen Z style post-processing**: AI model generates summary, then template engine wraps it with personality
7. **Original image archival**: `downloadOriginalImage()` saves uncompressed bytes, `downloadImage()` resizes for LinkedIn
8. **Self-training reports**: `style-report.json` tracks scores across cycles for improvement analysis

---

## Bugs Found & Fixed

| Version | Bug | Fix |
|---------|-----|-----|
| v1.1.0 | OpenAI RSS feed returns 403 | Replaced with MIT Tech Review |
| v1.1.0 | No startup validation | Added `config/validate.js` |
| v1.1.0 | Race-prone boolean pipeline lock | Timestamp-based lock with 10min timeout |
| v1.1.0 | Health check missing error state | Added pipeline metrics to /health |
| v1.1.0 | Logs dir race condition | Logger creates directory defensively |
| v1.2.0 | Posts sounded corporate/robotic | Replaced with Gen Z style engine |
| v1.2.0 | Images always compressed | Added `downloadOriginalImage()` for raw preservation |
| v1.2.0 | Humor threshold too strict | Changed from 2+ to 1+ markers |
| v1.3.0 | Old 2023 articles slipping through | Added MAX_AGE_HOURS filter (default 72h) |
| v1.3.0 | No PDF sources in feeds | Added arXiv CS.AI, CS.CL, CS.LG RSS feeds |
| v1.3.0 | Basic viral scoring | Added VIRAL_KEYWORDS (+3), aggressive recency bias (+8 for <6h) |
| v1.3.0 | Some templates missed humor markers | Added 💀 and "literally" to advice-heavy templates |
| v1.4.0 | No engagement prediction | Strategy engine scores 0-100 based on 7 factors |
| v1.4.0 | No self-learning loop | Strategy records every post, learns optimal patterns |
| v1.4.0 | Only fixed RSS sources | Trend discovery scans HN API + GitHub trending |
| v1.5.0 | Hook/closing reuse in same run | Dedup engine tracks used indices, resets per run |
| v1.5.0 | Only 7 commentary templates | Added 7 office/career templates (total 14) |
| v1.5.0 | No office slang detection | Added OOO, ASAP, FYI, WFH, standup, PTO, 1:1, slack |
| v1.5.0 | Static hashtags only | Strategy-driven hashtag injection from learned top tags |

---

## Style Engine Stats (latest test run — v1.3.0)

- **Average style score**: 6.0/6 (perfect)
- **Avg emojis/post**: 6.7
- **Avg slang/post**: 3.0
- **Avg humor markers**: 3.3
- **Avg advice markers**: 3.7
- **Corporate words**: 0 (zero — never)
- **Grade distribution**: A×3
- **Slang vocabulary used**: fr, ngl, lit, rn, bro, bestie, bet
- **PDFs per run**: 3/3 (all from arXiv, real research papers)
- **Content freshness**: All articles <8h old

---

## Strategy Engine Stats (latest test run — v1.5.0)

- **Posts analyzed**: 6 (trend detection active)
- **Avg engagement score**: 72/100
- **Best posting hour**: 12:00 UTC (learned)
- **Best content type**: withBoth (image + PDF)
- **Best style mix**: highSlang
- **Top sources**: cs.AI arXiv (73), cs.CL arXiv (73), MIT Tech Review (71)
- **Trend**: stable
- **Office slang used**: ooo, standup (new in v1.5.0)
- **Dedup**: 0 hook/closing reuse across 3 cycles

---

## Pending Improvements (Future Sessions)

- [ ] Add more commentary templates for variety (currently 7, target 15+)
- [ ] Add sentiment analysis to avoid generating sarcasm about sensitive topics
- [ ] Rate limiting for LinkedIn API (avoid 429s)
- [ ] LinkedIn carousel posts (multi-image)
- [ ] Slack/webhook notifications on post success/failure
- [ ] A/B testing: compare Gen Z style vs professional style engagement
- [ ] Prometheus metrics endpoint
- [ ] RSS feed health monitoring (auto-remove dead feeds)
- [ ] Multi-language post generation
