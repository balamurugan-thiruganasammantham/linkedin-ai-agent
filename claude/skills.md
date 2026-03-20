# Claude Agent Skills

## What I've Learned About This Project

### Project Patterns
- **Module pattern**: Each module exports via `module.exports` — either a singleton class instance (store, publisher) or function bag (scraper, ai, media)
- **Error handling**: Use `retry()` wrapper for network calls, catch at pipeline level for orchestration
- **Config access**: Always through `require('../../config')`, never direct `process.env`
- **Logging**: Always through `require('../../utils/logger')`, never `console.log`

### Node.js / Runtime
- **ESM in CJS**: `@xenova/transformers` is ESM-only — must use `await import()` not `require()`
- **cheerio versions**: 1.x needs Node 20+, use `1.0.0-rc.12` for Node 18 compat
- **sharp**: Requires `libvips-dev` system dependency in Docker
- **ONNX Runtime warnings**: onnxruntime logs "Removing initializer" warnings — these are harmless, not errors

### Content Discovery
- RSS feeds vary in reliability — some block bots (OpenAI returns 403)
- Hacker News front page provides good trending tech content
- arXiv RSS feeds (cs.AI, cs.CL, cs.LG) provide fresh papers with PDFs daily
- Scoring system: +2 positive, -5 negative, +3 viral keywords, +1-8 recency
- Freshness filter: MAX_AGE_HOURS=72 rejects stale content at discovery time
- arXiv papers always have PDF links (format: arxiv.org/pdf/XXXX.XXXXX)
- Parallel RSS fetching (Promise.all per feed) is faster than sequential
- Typical run: 100+ articles from 10 feeds, arXiv dominates fresh content
- PDF link extraction: check <a href> for .pdf or /pdf/ in both RSS content and article pages

### AI Summarization
- Model load takes ~24 seconds on first run (cold start), ~2s if cached
- Subsequent summaries take ~18 seconds each
- Input should be truncated to 3000 chars (model context limit)
- Output: 40-150 tokens, produces clean summaries
- Fallback: use article snippet if model fails

### Gen Z Style Engine
- Post structure: hook → title → AI summary wrapped in commentary → closing → hashtags
- 20 hook templates: sarcastic (10), advice (5), office culture (5)
- 14 commentary templates: original (7) + office/career/workplace (7)
- 11 closing templates: engagement (8) + workplace-specific (3)
- Dedup engine: tracks used hook/commentary/closing indices per session, resets via `resetDedup()`
- Style scoring: 6-point scale (emoji, slang, humor, advice, anti-corporate, hashtags)
- All test cycles scored Grade A (6/6) across multiple runs — style is production-ready
- Slang vocabulary: fr, ngl, bro, bestie, mid, rn, bet, lit, idc, tldr + office: ooo, asap, fyi, wfh, standup, pto, 1:1, slack
- Humor markers: 💀, 😭, 😅, "literally", "not me", "the way", "couldn't be me", "but here we are"
- Advice markers: learn, build, start, grow, career, promoted, pro tip + original set
- Dedup prevents hook/closing reuse: `pickUnique()` tracks used indices in Sets, `resetDedup()` clears per run
- Strategy-driven hashtags: `generateHashtags()` injects learned top hashtags from strategy engine after keyword-based tags
- Key insight: humor score of 1+ is fine because some templates are advice-heavy by design — variety is good

### Media Handling
- `downloadOriginalImage()`: saves raw bytes with native extension (.webp, .png, .jpg)
- `downloadImage()`: resizes to 1200x627 JPEG for LinkedIn posting
- Both run in parallel via `Promise.all` for speed
- Original images are 1.5-3x larger than processed — important for quality archival
- `detectImageExt()`: determines format from content-type header, falls back to URL extension

### LinkedIn API
- Uses UGC Posts endpoint (`/v2/ugcPosts`)
- Image upload: register → upload binary → reference asset in post
- Document upload: same flow but different recipe
- Person URN obtained via `/v2/userinfo` (sub field)
- OAuth2 access tokens expire — user must refresh manually

### Strategy Engine (Self-Learning)
- Engagement scoring: 7-factor system (freshness, source quality, style, media, length, viral keywords, timing)
- Score range: 0-100, good is 40+, high is 60+
- Learns from every post: tracks hourly performance, content types, source rankings, style correlations
- Persists to `data/strategy.json` (auto-saved after each post, auto-loaded on restart)
- Pattern detection: calculates best posting hour, best content type, best style mix from historical data
- Trend detection: compares first half vs second half of recent posts to detect improving/declining/stable
- Top sources and hashtags tracked for prioritization
- Recent posts buffer: keeps last 50 posts for analysis (FIFO)
- Self-improving: the more posts it processes, the better its recommendations get

### Trend Discovery
- HN Firebase API: fetches top story IDs, then individual story details in parallel
- Filters HN stories to 50+ points (proven engagement)
- GitHub Trending: daily trending repos via HTML scraping
- Both sources run in parallel via Promise.all (non-blocking)
- Falls back gracefully if either source fails
- Trend results merged into main article pool with viralityScore field
- HN virality = score/5 (capped at 100), GitHub = baseline 40

### Deployment (Render)
- Use "Background Worker" type, not "Web Service"
- Health check HTTP server still needed for monitoring
- Worker type doesn't auto-assign a port — we expose one anyway for health
- `render.yaml` auto-detected from repo root

### Optimizations Discovered
- Parallel Promise.all for RSS + web scraping saves ~5 seconds
- Sharp resize with `withoutEnlargement: true` prevents upscaling small images
- Store cap at 500 entries prevents unbounded JSON growth
- Winston file rotation (5MB, 3 files) prevents disk fill
