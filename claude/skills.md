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
- Scoring system: +2 per positive keyword, -3 per negative keyword, +1-3 for recency
- Typical run discovers 70-82 candidate articles from 8 feeds

### AI Summarization
- Model load takes ~24 seconds on first run (cold start)
- Subsequent summaries take ~14 seconds each
- Input should be truncated to 3000 chars (model context limit)
- Output: 40-150 tokens, produces clean summaries
- Fallback: use article snippet if model fails

### LinkedIn API
- Uses UGC Posts endpoint (`/v2/ugcPosts`)
- Image upload: register → upload binary → reference asset in post
- Document upload: same flow but different recipe
- Person URN obtained via `/v2/userinfo` (sub field)
- OAuth2 access tokens expire — user must refresh manually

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
