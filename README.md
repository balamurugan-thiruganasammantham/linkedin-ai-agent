<div align="center">

```
 ██╗     ██╗███╗   ██╗██╗  ██╗███████╗██████╗ ██╗███╗   ██╗
 ██║     ██║████╗  ██║██║ ██╔╝██╔════╝██╔══██╗██║████╗  ██║
 ██║     ██║██╔██╗ ██║█████╔╝ █████╗  ██║  ██║██║██╔██╗ ██║
 ██║     ██║██║╚██╗██║██╔═██╗ ██╔══╝  ██║  ██║██║██║╚██╗██║
 ███████╗██║██║ ╚████║██║  ██╗███████╗██████╔╝██║██║ ╚████║
 ╚══════╝╚═╝╚═╝  ╚═══╝╚═╝  ╚═╝╚══════╝╚═════╝ ╚═╝╚═╝  ╚═══╝
           █████╗ ██╗     █████╗  ██████╗ ███████╗███╗   ██╗████████╗
          ██╔══██╗██║    ██╔══██╗██╔════╝ ██╔════╝████╗  ██║╚══██╔══╝
          ███████║██║    ███████║██║  ███╗█████╗  ██╔██╗ ██║   ██║
          ██╔══██║██║    ██╔══██║██║   ██║██╔══╝  ██║╚██╗██║   ██║
          ██║  ██║██║    ██║  ██║╚██████╔╝███████╗██║ ╚████║   ██║
          ╚═╝  ╚═╝╚═╝    ╚═╝  ╚═╝ ╚═════╝ ╚══════╝╚═╝  ╚═══╝   ╚═╝
```

# 🤖 LinkedIn AI Agent

### Autonomous AI-Powered LinkedIn Content Engine

*Discovers trending AI/tech content → Generates professional posts → Publishes to LinkedIn — fully automated, 24/7*

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)](LICENSE)
[![Render Deploy](https://img.shields.io/badge/Deploy-Render-46E3B7?style=for-the-badge&logo=render&logoColor=white)](https://render.com)
[![AI Powered](https://img.shields.io/badge/AI-Local%20ONNX-FF6F00?style=for-the-badge&logo=onnx&logoColor=white)](#-ai-integration)
[![PRs Welcome](https://img.shields.io/badge/PRs-Welcome-brightgreen?style=for-the-badge)](#-contributing)

<br/>

[**Quick Start**](#-quick-start) · [**Features**](#-features) · [**How It Works**](#-how-it-works) · [**Deploy**](#-deployment-on-render) · [**Config**](#%EF%B8%8F-environment-variables)

</div>

---

## ✨ Features

| Feature | Description |
|---------|-------------|
| 🔍 **Smart Content Discovery** | Scrapes 8 RSS feeds + Hacker News for trending AI & tech topics |
| 🧠 **Local AI Summarization** | Runs `distilbart-cnn-6-6` locally via ONNX — no API keys needed |
| 📝 **Professional Post Generation** | Creates engaging 100-300 word LinkedIn posts with hashtags |
| 🖼️ **Media Handling** | Auto-downloads and attaches images & PDFs from source articles |
| 📤 **LinkedIn Auto-Publishing** | Posts via LinkedIn UGC API with proper formatting |
| ⏰ **Flexible Scheduling** | Daily or hourly posting with configurable cron schedule |
| 🛡️ **Duplicate Prevention** | Tracks posted URLs to never repeat content |
| 🔄 **Self-Improving Agent** | Claude memory system learns and improves over time |
| 📊 **Health Monitoring** | HTTP `/health` endpoint with pipeline metrics & memory stats |
| 🚀 **One-Click Deploy** | Dockerfile + render.yaml for instant Render deployment |

---

## 🧠 How It Works

```
┌─────────────────────────────────────────────────────────┐
│                    LINKEDIN AI AGENT                     │
├─────────────────────────────────────────────────────────┤
│                                                         │
│   ┌──────────┐    ┌──────────┐    ┌──────────────────┐  │
│   │ 📡 RSS   │    │ 🌐 Web   │    │ 🏆 Scoring &    │  │
│   │ Feeds    │───▶│ Scraper  │───▶│ Filtering       │  │
│   │ (8 srcs) │    │ (cheerio)│    │ (keywords/time) │  │
│   └──────────┘    └──────────┘    └────────┬─────────┘  │
│                                            │            │
│                                            ▼            │
│   ┌──────────┐    ┌──────────┐    ┌──────────────────┐  │
│   │ 📤 Post  │    │ 🖼️ Media │    │ 🧠 AI Engine    │  │
│   │ LinkedIn │◀───│ Handler  │◀───│ (distilbart)    │  │
│   │ (API)    │    │ (sharp)  │    │ Summarize+Write │  │
│   └──────────┘    └──────────┘    └──────────────────┘  │
│                                                         │
│   ┌──────────────────────────────────────────────────┐  │
│   │ ⏰ Scheduler (cron) │ 📊 Health │ 🔄 Store      │  │
│   └──────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

### Pipeline Flow

1. **🔍 Discover** — Fetches articles from 8 RSS feeds + scrapes Hacker News
2. **🏆 Score & Filter** — Ranks by recency, positive keywords, avoids controversial topics
3. **🧠 Summarize** — AI model generates a concise summary of the best article
4. **✍️ Generate** — Crafts a professional LinkedIn post with hashtags
5. **🖼️ Media** — Downloads relevant images (resized) or PDFs
6. **📤 Publish** — Posts to LinkedIn via UGC API with media attachments
7. **💾 Record** — Marks URL as posted to prevent duplicates

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Runtime** | Node.js 18+ |
| **AI Model** | [Xenova/distilbart-cnn-6-6](https://huggingface.co/Xenova/distilbart-cnn-6-6) via ONNX Runtime |
| **Scraping** | [rss-parser](https://www.npmjs.com/package/rss-parser) + [cheerio](https://www.npmjs.com/package/cheerio) + [axios](https://www.npmjs.com/package/axios) |
| **Image Processing** | [sharp](https://sharp.pixelplumbing.com/) |
| **Scheduling** | [node-cron](https://www.npmjs.com/package/node-cron) |
| **Logging** | [winston](https://www.npmjs.com/package/winston) (file rotation) |
| **Deployment** | Docker + [Render](https://render.com) |
| **LinkedIn** | UGC Posts API (OAuth2) |

---

## 🚀 Quick Start

### Prerequisites

- **Node.js 18+** ([download](https://nodejs.org/))
- **LinkedIn Developer App** with OAuth2 token ([setup guide](#getting-a-linkedin-access-token))

### 1. Clone & Install

```bash
git clone https://github.com/balamurugan-thiruganasammantham/linkedin-ai-agent.git
cd linkedin-ai-agent
npm install
```

### 2. Configure Environment

```bash
cp .env.example .env
```

Edit `.env` with your settings:

```env
# Required for publishing (optional for testing)
LINKEDIN_ACCESS_TOKEN=your_oauth2_token_here

# Posting schedule
POST_FREQUENCY=daily
DAILY_POST_HOUR=9

# Content settings
MIN_POST_LENGTH=100
MAX_POST_LENGTH=300
```

### 3. Run Tests

```bash
npm test
```

Expected output:
```
[PASS] Config loaded
[PASS] Config validation
[PASS] Store read/write
[PASS] Content discovery
[PASS] AI post generation
[PASS] Scheduler cron
[PASS] Retry utility

=== Results: 7 passed, 0 failed ===
```

### 4. Start the Agent

```bash
npm start
```

The agent will:
- Start the health check server on port 3000
- Load the AI model (~24 seconds first run)
- Begin the scheduled posting cycle
- Log all activity to `logs/combined.log`

> 💡 **No LinkedIn token?** The agent runs in **preview mode** — generates posts and logs them without publishing.

---

## ⚙️ Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `LINKEDIN_ACCESS_TOKEN` | For publishing | — | OAuth2 access token from LinkedIn Developer App |
| `LINKEDIN_EMAIL` | No | — | LinkedIn email (for future browser automation) |
| `LINKEDIN_PASSWORD` | No | — | LinkedIn password (for future browser automation) |
| `POST_FREQUENCY` | No | `daily` | Posting frequency: `daily` or `hourly` |
| `DAILY_POST_HOUR` | No | `9` | Hour (0-23 UTC) for daily posts |
| `SUMMARIZATION_MODEL` | No | `Xenova/distilbart-cnn-6-6` | Hugging Face model for summarization |
| `MIN_POST_LENGTH` | No | `100` | Minimum post length in characters |
| `MAX_POST_LENGTH` | No | `300` | Maximum post length in characters |
| `LOG_LEVEL` | No | `info` | Logging level: `debug`, `info`, `warn`, `error` |
| `PORT` | No | `3000` | Health check server port |
| `NODE_ENV` | No | `development` | Environment: `development` or `production` |

---

## 🔑 Getting a LinkedIn Access Token

1. Go to [LinkedIn Developer Portal](https://www.linkedin.com/developers/apps)
2. Create a new app (or select existing)
3. Under **Products**, request access to **Share on LinkedIn** and **Sign In with LinkedIn using OpenID Connect**
4. Go to **Auth** tab → copy your **Client ID** and **Client Secret**
5. Use the [LinkedIn OAuth2 flow](https://learn.microsoft.com/en-us/linkedin/shared/authentication/authorization-code-flow) to get an access token with scopes:
   - `openid`
   - `profile`
   - `w_member_social`
6. Paste the token in your `.env` file

> ⚠️ LinkedIn access tokens expire after 60 days. You'll need to refresh them periodically.

---

## 📁 Project Structure

```
linkedin-ai-agent/
├── 📂 src/
│   ├── 📄 index.js              # Entry point, health server, graceful shutdown
│   ├── 📄 pipeline.js            # Orchestrates the full posting flow
│   ├── 📄 test.js                # 7 smoke tests
│   ├── 📂 scraper/
│   │   └── 📄 index.js           # RSS feed parser + web scraper
│   ├── 📂 ai/
│   │   └── 📄 index.js           # AI summarization & post generation
│   ├── 📂 media/
│   │   └── 📄 index.js           # Image resize (sharp) + PDF download
│   ├── 📂 publisher/
│   │   └── 📄 index.js           # LinkedIn UGC API integration
│   └── 📂 scheduler/
│       └── 📄 index.js           # Cron-based job scheduler
├── 📂 config/
│   ├── 📄 index.js               # Centralized config from .env
│   └── 📄 validate.js            # Startup config validation
├── 📂 utils/
│   ├── 📄 logger.js              # Winston logger with rotation
│   ├── 📄 retry.js               # Exponential backoff retry
│   └── 📄 store.js               # JSON-based duplicate prevention
├── 📂 claude/                     # 🧠 Agent memory system
│   ├── 📄 memory.md              # Build history & pending work
│   ├── 📄 skills.md              # Patterns & lessons learned
│   ├── 📄 instructions.md        # Rules & coding standards
│   └── 📄 agent.md               # Workflow protocol
├── 📄 Dockerfile                  # Production container
├── 📄 render.yaml                 # Render deployment config
├── 📄 deploy.sh                   # One-command deploy script
├── 📄 .env.example                # Environment template
├── 📄 .gitignore
└── 📄 package.json
```

---

## 🚀 Deployment on Render

### Option A: One-Click Deploy

1. Fork this repo
2. Go to [Render Dashboard](https://dashboard.render.com)
3. Click **New** → **Background Worker**
4. Connect your GitHub repo
5. Render auto-detects `render.yaml` — just add your environment variables
6. Deploy!

### Option B: Using deploy.sh

```bash
# First time: add your GitHub remote
git remote add origin https://github.com/YOUR_USER/linkedin-ai-agent.git

# Deploy (runs tests → commits → pushes → Render auto-deploys)
./deploy.sh "your commit message"

# Or with auto-generated message:
./deploy.sh
```

### Option C: Docker

```bash
# Build
docker build -t linkedin-ai-agent .

# Run
docker run -d \
  --name linkedin-agent \
  -p 3000:3000 \
  --env-file .env \
  linkedin-ai-agent
```

### Health Check

Once running, verify at:

```bash
curl http://localhost:3000/health
```

```json
{
  "status": "healthy",
  "uptime": 3600,
  "frequency": "daily",
  "pipeline": {
    "lastRunAt": "2026-03-20T09:00:00.000Z",
    "lastRunStatus": "success",
    "totalRuns": 5,
    "totalErrors": 0
  },
  "memory": {
    "rss": "145MB",
    "heap": "89MB"
  }
}
```

---

## 🧠 Self-Improving Agent System

This project includes a **Claude Agent memory system** in the `/claude/` directory. When maintained by Claude Code, the agent:

- **Remembers** past work, decisions, and bugs across sessions
- **Analyzes** the codebase for issues and improvements
- **Plans** and **implements** fixes autonomously
- **Updates its own memory** after every change

### Memory Files

| File | Purpose |
|------|---------|
| `claude/memory.md` | What's been built, bugs found/fixed, pending work |
| `claude/skills.md` | Patterns, optimizations, and lessons learned |
| `claude/instructions.md` | Rules and coding standards for modifications |
| `claude/agent.md` | Workflow protocol and decision-making process |

> This means the agent gets **smarter over time** — it learns from past mistakes and builds on proven approaches.

---

## 📊 Content Sources

The agent scrapes these sources for trending AI/tech content:

| Source | Type | Focus |
|--------|------|-------|
| Hacker News | RSS + Web | General tech |
| TechCrunch | RSS | Startups & tech |
| AI News | RSS | AI industry |
| Machine Learning Mastery | RSS | ML tutorials |
| Google AI Blog | RSS | Google research |
| MIT Technology Review | RSS | Tech analysis |
| Towards Data Science | RSS | Data science |
| VentureBeat AI | RSS | Enterprise AI |

Articles are scored by:
- ✅ Positive keywords (AI, innovation, breakthrough, etc.)
- ❌ Negative keywords filtered out (controversial topics)
- 🕐 Recency bonus (newer = higher score)

---

## 📈 Future Improvements

- [ ] 🐦 Multi-platform posting (Twitter/X, Bluesky, Mastodon)
- [ ] 📊 Post performance analytics & engagement tracking
- [ ] 🎨 AI-generated images using Stable Diffusion
- [ ] 📱 LinkedIn carousel/document posts
- [ ] 🔔 Slack/Discord notifications on post success/failure
- [ ] 🧪 A/B testing for post templates
- [ ] 📈 Prometheus metrics endpoint
- [ ] 🔐 OAuth token auto-refresh
- [ ] 🌍 Multi-language post generation
- [ ] 👥 Multi-account support

---

## 🤝 Contributing

Contributions are welcome! Here's how:

1. **Fork** the repository
2. **Create** a feature branch: `git checkout -b feature/amazing-feature`
3. **Commit** your changes: `git commit -m "Add amazing feature"`
4. **Push** to the branch: `git push origin feature/amazing-feature`
5. **Open** a Pull Request

Please ensure your code:
- Passes all smoke tests (`npm test`)
- Follows the existing code patterns (CommonJS, Winston logging)
- Doesn't introduce any security vulnerabilities

---

## 📜 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

```
MIT License

Copyright (c) 2026 Balamurugan Thiruganasammantham

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.
```

---

<div align="center">

**Built with 🤖 by an autonomous AI agent system**

*Star ⭐ this repo if you find it useful!*

[![GitHub Stars](https://img.shields.io/github/stars/balamurugan-thiruganasammantham/linkedin-ai-agent?style=social)](https://github.com/balamurugan-thiruganasammantham/linkedin-ai-agent)

</div>
