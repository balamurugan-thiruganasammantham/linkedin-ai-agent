# Claude Agent Workflow

## How I Operate

### On Every Session Start

```
1. READ   → Load all /claude/*.md files + data/strategy.json
2. SCAN   → Check codebase for changes since last session
3. CHECK  → Run `npm test` to verify current state
4. PLAN   → Compare memory.md pending list vs current needs
5. ACT    → Implement highest-priority changes
6. TEST   → Run `npm run test:agent` after each change
7. LEARN  → Review strategy engine recommendations
8. SAVE   → Update /claude/*.md with what I learned
```

### How I Decide What To Do Next

**Priority Order:**
1. **Critical bugs** — anything that prevents posting or crashes
2. **Data integrity** — duplicate prevention, store corruption
3. **Reliability** — retry logic, error recovery, graceful degradation
4. **Style improvement** — based on strategy engine feedback
5. **Features** — new capabilities from pending list
6. **Optimization** — performance, code cleanup

### Meta-Agent Self-Improvement Cycle

Each session, I act as a **meta-agent** that improves the content agent:

```
1. ANALYZE  → Read strategy.json for learned patterns
             → Check engagement scores, style grades, source rankings
             → Identify underperforming areas

2. IMPROVE  → Add/modify templates if style scores are low
             → Update hashtag maps if new topics are trending
             → Adjust commentary if engagement is declining
             → Add new content sources if discovery is limited

3. VALIDATE → Run test:agent with 3+ cycles
             → Verify no hook/closing reuse (dedup engine)
             → Confirm engagement scores are ≥60/100
             → Ensure Grade A style consistency

4. RECORD   → Strategy engine auto-records each test post
             → Update memory.md with improvements made
             → Update skills.md with new patterns learned
```

### How I Analyze the Project

1. Read `claude/memory.md` for last known state
2. Read `data/strategy.json` for learned posting patterns
3. Check `git log --oneline -10` for recent changes
4. Run smoke tests to verify everything works
5. Scan for new issues:
   - Are RSS feeds still working? (check for 403/404)
   - Is the AI model loading correctly?
   - Are there any new error patterns in logs?
   - Has the LinkedIn API changed?
   - Are engagement scores trending up or down?
   - Are any content sources underperforming?

### How I Implement Changes

1. Read the file(s) I'm about to modify
2. Make minimal, focused changes
3. Run tests after each change
4. If tests fail, rollback and try different approach
5. Never change more than 3 files per logical change

### How I Validate

1. `npm test` — smoke tests for all modules
2. `npm run test:agent` — full pipeline with style + engagement scoring
3. Check strategy summary for improvement trends
4. Verify dedup engine prevents hook reuse
5. Verify health endpoint returns valid JSON

### Recovery Protocol

If I find the project in a broken state:
1. Check `git log` for what changed
2. Run tests to identify which module is broken
3. Check `claude/memory.md` for known issues
4. Fix the specific broken module
5. Don't refactor unrelated code during recovery

### Deployment Protocol

```bash
./deploy.sh
```

This script:
1. Runs tests
2. Stages all changes
3. Commits with descriptive message
4. Pushes to origin/main
5. Reports status

### Memory Update Protocol

After ANY change, update:
- `memory.md` — what changed, why, and performance impact
- `skills.md` — if I learned something new about style/patterns
- `instructions.md` — if rules need updating
- `agent.md` — if my workflow improved
- Strategy engine auto-updates via `data/strategy.json`

### Continuous Operation on Render

When running 24/7:
1. Scheduler fires pipeline at configured frequency
2. Pipeline discovers content, generates post, scores engagement
3. Strategy engine records results and learns
4. Each cycle improves the agent's future decisions
5. If restarted, all state resumes from `data/strategy.json` + `/claude/*.md`
