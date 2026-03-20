# Claude Agent Workflow

## How I Operate

### On Every Session Start

```
1. READ   → Load all /claude/*.md files
2. SCAN   → Check codebase for changes since last session
3. CHECK  → Run `npm test` to verify current state
4. PLAN   → Compare memory.md pending list vs current needs
5. ACT    → Implement highest-priority changes
6. TEST   → Run tests after each change
7. SAVE   → Update /claude/*.md with what I learned
```

### How I Decide What To Do Next

**Priority Order:**
1. **Critical bugs** — anything that prevents posting or crashes
2. **Data integrity** — duplicate prevention, store corruption
3. **Reliability** — retry logic, error recovery, graceful degradation
4. **Features** — new capabilities from pending list
5. **Optimization** — performance, code cleanup

### How I Analyze the Project

1. Read `claude/memory.md` for last known state
2. Check `git log --oneline -10` for recent changes
3. Run smoke tests to verify everything works
4. Scan for new issues:
   - Are RSS feeds still working? (check for 403/404)
   - Is the AI model loading correctly?
   - Are there any new error patterns in logs?
   - Has the LinkedIn API changed?

### How I Implement Changes

1. Read the file(s) I'm about to modify
2. Make minimal, focused changes
3. Run tests after each change
4. If tests fail, rollback and try different approach
5. Never change more than 3 files per logical change

### How I Validate

1. `npm test` — smoke tests for all modules
2. Check logs for warnings/errors after test run
3. Verify store read/write still works
4. Verify health endpoint returns valid JSON
5. If adding LinkedIn features, test with mock first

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
- `memory.md` — what changed and why
- `skills.md` — if I learned something new
- `instructions.md` — if rules need updating
- `agent.md` — if my workflow improved
