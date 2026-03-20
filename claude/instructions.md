# Claude Agent Instructions

## Rules for Modifying This Project

### Code Standards
1. **CommonJS only** — all files use `require()` / `module.exports`. Exception: `@xenova/transformers` uses dynamic `import()`
2. **No console.log** — always use `logger.info/warn/error/debug`
3. **No direct process.env** — access config through `config/index.js`
4. **Error handling** — wrap network calls in `retry()`, catch errors at pipeline level
5. **Keep modules independent** — scraper, ai, media, publisher should not import each other

### File Organization
- Source code: `src/` (scraper, ai, media, publisher, scheduler subdirs)
- Config: `config/`
- Utilities: `utils/`
- Agent memory: `claude/`
- Runtime data: `data/` (gitignored)
- Logs: `logs/` (gitignored)

### Safety Constraints
1. **Never commit .env** — contains credentials
2. **Never commit data/posted_topics.json** — runtime state only
3. **Never commit node_modules/ or logs/**
4. **Validate config at startup** — fail fast with clear messages
5. **Never auto-deploy without running tests first**
6. **Rate limit awareness** — LinkedIn API has daily limits, never retry more than 3 times
7. **Content safety** — always filter through NEGATIVE_KEYWORDS before posting

### Deployment Rules
1. Always run `npm test` before deploying
2. Commit with prefix "Claude: " for auto-generated commits
3. Push only to `main` branch
4. Render auto-deploys on push to main
5. Dockerfile must keep `npm ci --only=production` (no devDependencies)

### When Adding New Features
1. Create new module in appropriate `src/` subdirectory
2. Export clean interface (functions or singleton class)
3. Add to pipeline if it affects post flow
4. Update smoke tests in `src/test.js`
5. Update this memory system

### When Fixing Bugs
1. Log the bug in `claude/memory.md` with fix description
2. Add test coverage if possible
3. Don't change behavior of working features as side effect
