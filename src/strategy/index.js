/**
 * Strategy Engine — Self-learning optimization brain
 *
 * Tracks post performance, learns optimal patterns, and adapts
 * the agent's behavior over time:
 *   - Engagement scoring (simulated + real when available)
 *   - Posting time optimization
 *   - Content type performance (text/image/PDF)
 *   - Style preference tracking
 *   - Trending hashtag analysis
 *   - Source quality ranking
 */
const fs = require('fs');
const path = require('path');
const logger = require('../../utils/logger');

const STRATEGY_FILE = path.join(__dirname, '..', '..', 'data', 'strategy.json');

// ─── Default Strategy State ────────────────────────────────

function defaultStrategy() {
  return {
    version: 2,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    totalPosts: 0,

    // Posting time performance (hour → simulated engagement score)
    hourlyPerformance: {},

    // Content type performance
    contentTypeStats: {
      textOnly: { count: 0, totalScore: 0, avgScore: 0 },
      withImage: { count: 0, totalScore: 0, avgScore: 0 },
      withPdf: { count: 0, totalScore: 0, avgScore: 0 },
      withBoth: { count: 0, totalScore: 0, avgScore: 0 },
    },

    // Source quality ranking
    sourceRanking: {},

    // Style performance (which style elements correlate with high scores)
    styleCorrelation: {
      highEmoji: { count: 0, totalScore: 0 },   // 6+ emojis
      highSlang: { count: 0, totalScore: 0 },   // 3+ slang
      highHumor: { count: 0, totalScore: 0 },   // 2+ humor
      highAdvice: { count: 0, totalScore: 0 },  // 3+ advice
    },

    // Trending hashtags (tracked over time)
    hashtagHistory: {},

    // Recent post history (last 50 for pattern analysis)
    recentPosts: [],

    // Learned preferences
    learned: {
      bestPostingHour: 9,
      bestContentType: 'withImage',
      bestStyleMix: 'balanced',
      avgEngagementScore: 0,
      topSources: [],
      topHashtags: [],
    },
  };
}

// ─── Strategy Store ────────────────────────────────────────

class StrategyEngine {
  constructor() {
    this.data = this._load();
  }

  _load() {
    try {
      if (fs.existsSync(STRATEGY_FILE)) {
        const raw = fs.readFileSync(STRATEGY_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed.version === 2) return parsed;
      }
    } catch (err) {
      logger.warn(`Strategy load failed, starting fresh: ${err.message}`);
    }
    return defaultStrategy();
  }

  _save() {
    try {
      const dir = path.dirname(STRATEGY_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      this.data.updatedAt = new Date().toISOString();
      fs.writeFileSync(STRATEGY_FILE, JSON.stringify(this.data, null, 2));
    } catch (err) {
      logger.error(`Strategy save failed: ${err.message}`);
    }
  }

  // ─── Engagement Scoring ────────────────────────────────

  /**
   * Score a post's predicted engagement based on content signals.
   * Returns 0-100 score. Used both for ranking and for self-training.
   */
  scoreEngagement(article, postText, styleScores, media) {
    let score = 0;

    // 1. Content freshness (max 25 points)
    if (article.publishedAt) {
      const ageHours = (Date.now() - new Date(article.publishedAt).getTime()) / (1000 * 60 * 60);
      if (ageHours < 3) score += 25;
      else if (ageHours < 6) score += 20;
      else if (ageHours < 12) score += 15;
      else if (ageHours < 24) score += 10;
      else if (ageHours < 48) score += 5;
    } else {
      score += 8; // Unknown age, give moderate score
    }

    // 2. Source quality (max 15 points)
    const sourceData = this.data.sourceRanking[article.source];
    if (sourceData && sourceData.avgScore > 0) {
      score += Math.min(15, Math.round(sourceData.avgScore / 5));
    } else {
      score += 8; // New source, give fair score
    }

    // 3. Style quality (max 20 points)
    if (styleScores) {
      score += styleScores.totalScore * 3; // Max 18
      if (styleScores.grade === 'A') score += 2;
    }

    // 4. Media richness (max 15 points)
    if (media) {
      if (media.imagePath && media.pdfPath) score += 15;
      else if (media.pdfPath) score += 12;
      else if (media.imagePath) score += 10;
      else score += 3; // Text-only
    }

    // 5. Post length sweetspot (max 10 points)
    if (postText) {
      const words = postText.split(/\s+/).length;
      if (words >= 80 && words <= 200) score += 10;       // Sweet spot
      else if (words >= 50 && words <= 250) score += 7;
      else score += 3;
    }

    // 6. Viral keywords in title (max 10 points)
    const viralWords = ['breaking', 'million', 'billion', 'first-ever', 'revolutionary', 'raises'];
    const titleLower = (article.title || '').toLowerCase();
    const viralHits = viralWords.filter(w => titleLower.includes(w)).length;
    score += Math.min(10, viralHits * 4);

    // 7. Posting time alignment (max 5 points)
    const currentHour = new Date().getUTCHours();
    if (currentHour === this.data.learned.bestPostingHour) score += 5;
    else if (Math.abs(currentHour - this.data.learned.bestPostingHour) <= 2) score += 3;

    return Math.min(100, Math.max(0, score));
  }

  // ─── Learning from Post Results ─────────────────────────

  /**
   * Record a completed post and learn from it.
   * Called after each successful pipeline run.
   */
  recordPost({ article, postText, styleScores, media, engagementScore }) {
    const hour = new Date().getUTCHours();
    const source = article.source || 'unknown';

    // Track total
    this.data.totalPosts++;

    // Track hourly performance
    if (!this.data.hourlyPerformance[hour]) {
      this.data.hourlyPerformance[hour] = { count: 0, totalScore: 0 };
    }
    this.data.hourlyPerformance[hour].count++;
    this.data.hourlyPerformance[hour].totalScore += engagementScore;

    // Track content type
    const hasImage = !!(media && media.imagePath);
    const hasPdf = !!(media && media.pdfPath);
    const typeKey = hasImage && hasPdf ? 'withBoth'
      : hasPdf ? 'withPdf'
      : hasImage ? 'withImage'
      : 'textOnly';
    this.data.contentTypeStats[typeKey].count++;
    this.data.contentTypeStats[typeKey].totalScore += engagementScore;
    this.data.contentTypeStats[typeKey].avgScore =
      Math.round(this.data.contentTypeStats[typeKey].totalScore / this.data.contentTypeStats[typeKey].count);

    // Track source quality
    if (!this.data.sourceRanking[source]) {
      this.data.sourceRanking[source] = { count: 0, totalScore: 0, avgScore: 0 };
    }
    this.data.sourceRanking[source].count++;
    this.data.sourceRanking[source].totalScore += engagementScore;
    this.data.sourceRanking[source].avgScore =
      Math.round(this.data.sourceRanking[source].totalScore / this.data.sourceRanking[source].count);

    // Track style correlation
    if (styleScores) {
      if (styleScores.emojiCount >= 6) {
        this.data.styleCorrelation.highEmoji.count++;
        this.data.styleCorrelation.highEmoji.totalScore += engagementScore;
      }
      if (styleScores.slangCount >= 3) {
        this.data.styleCorrelation.highSlang.count++;
        this.data.styleCorrelation.highSlang.totalScore += engagementScore;
      }
      if (styleScores.humorCount >= 2) {
        this.data.styleCorrelation.highHumor.count++;
        this.data.styleCorrelation.highHumor.totalScore += engagementScore;
      }
      if (styleScores.adviceCount >= 3) {
        this.data.styleCorrelation.highAdvice.count++;
        this.data.styleCorrelation.highAdvice.totalScore += engagementScore;
      }
    }

    // Track hashtags
    const hashtags = (postText || '').match(/#\w+/g) || [];
    for (const tag of hashtags) {
      if (!this.data.hashtagHistory[tag]) {
        this.data.hashtagHistory[tag] = { count: 0, totalScore: 0 };
      }
      this.data.hashtagHistory[tag].count++;
      this.data.hashtagHistory[tag].totalScore += engagementScore;
    }

    // Add to recent posts (keep 50)
    this.data.recentPosts.push({
      timestamp: new Date().toISOString(),
      title: article.title,
      source,
      engagementScore,
      styleGrade: styleScores?.grade || '?',
      contentType: typeKey,
      hour,
    });
    if (this.data.recentPosts.length > 50) {
      this.data.recentPosts = this.data.recentPosts.slice(-50);
    }

    // Re-learn optimal patterns
    this._updateLearnedPreferences();

    this._save();

    logger.info(`Strategy updated: post #${this.data.totalPosts}, engagement: ${engagementScore}/100, best hour: ${this.data.learned.bestPostingHour}`);
  }

  // ─── Pattern Learning ──────────────────────────────────

  _updateLearnedPreferences() {
    const d = this.data;

    // Best posting hour
    let bestHour = 9, bestHourAvg = 0;
    for (const [hour, stats] of Object.entries(d.hourlyPerformance)) {
      const avg = stats.totalScore / stats.count;
      if (avg > bestHourAvg) {
        bestHourAvg = avg;
        bestHour = parseInt(hour);
      }
    }
    d.learned.bestPostingHour = bestHour;

    // Best content type
    let bestType = 'withImage', bestTypeAvg = 0;
    for (const [type, stats] of Object.entries(d.contentTypeStats)) {
      if (stats.count > 0 && stats.avgScore > bestTypeAvg) {
        bestTypeAvg = stats.avgScore;
        bestType = type;
      }
    }
    d.learned.bestContentType = bestType;

    // Best style mix
    const styleAvgs = {};
    for (const [key, stats] of Object.entries(d.styleCorrelation)) {
      styleAvgs[key] = stats.count > 0 ? stats.totalScore / stats.count : 0;
    }
    const sorted = Object.entries(styleAvgs).sort((a, b) => b[1] - a[1]);
    d.learned.bestStyleMix = sorted.length > 0 ? sorted[0][0] : 'balanced';

    // Top sources
    d.learned.topSources = Object.entries(d.sourceRanking)
      .sort((a, b) => b[1].avgScore - a[1].avgScore)
      .slice(0, 5)
      .map(([name, stats]) => ({ name, avgScore: stats.avgScore, count: stats.count }));

    // Top hashtags
    d.learned.topHashtags = Object.entries(d.hashtagHistory)
      .filter(([_, s]) => s.count >= 2)
      .sort((a, b) => (b[1].totalScore / b[1].count) - (a[1].totalScore / a[1].count))
      .slice(0, 10)
      .map(([tag]) => tag);

    // Overall avg engagement
    if (d.recentPosts.length > 0) {
      d.learned.avgEngagementScore = Math.round(
        d.recentPosts.reduce((s, p) => s + p.engagementScore, 0) / d.recentPosts.length
      );
    }
  }

  // ─── Strategy Recommendations ──────────────────────────

  /**
   * Get current strategy recommendations for the pipeline.
   */
  getRecommendations() {
    const d = this.data;
    return {
      bestPostingHour: d.learned.bestPostingHour,
      bestContentType: d.learned.bestContentType,
      bestStyleMix: d.learned.bestStyleMix,
      avgEngagement: d.learned.avgEngagementScore,
      topSources: d.learned.topSources,
      topHashtags: d.learned.topHashtags,
      totalPostsAnalyzed: d.totalPosts,
      improvementTrend: this._calcTrend(),
    };
  }

  _calcTrend() {
    const posts = this.data.recentPosts;
    if (posts.length < 6) return 'insufficient_data';

    const half = Math.floor(posts.length / 2);
    const firstHalf = posts.slice(0, half);
    const secondHalf = posts.slice(half);

    const avgFirst = firstHalf.reduce((s, p) => s + p.engagementScore, 0) / firstHalf.length;
    const avgSecond = secondHalf.reduce((s, p) => s + p.engagementScore, 0) / secondHalf.length;

    if (avgSecond > avgFirst + 3) return 'improving';
    if (avgSecond < avgFirst - 3) return 'declining';
    return 'stable';
  }

  /**
   * Generate a human-readable strategy summary for logging/memory updates.
   */
  getSummary() {
    const r = this.getRecommendations();
    const lines = [
      `Strategy Summary (${this.data.totalPosts} posts analyzed):`,
      `  Best hour: ${r.bestPostingHour}:00 UTC`,
      `  Best content: ${r.bestContentType}`,
      `  Best style: ${r.bestStyleMix}`,
      `  Avg engagement: ${r.avgEngagement}/100`,
      `  Trend: ${r.improvementTrend}`,
      `  Top sources: ${r.topSources.map(s => s.name).join(', ') || 'learning...'}`,
      `  Top hashtags: ${r.topHashtags.join(', ') || 'learning...'}`,
    ];
    return lines.join('\n');
  }

  /** Reset strategy data (useful for testing) */
  reset() {
    this.data = defaultStrategy();
    this._save();
  }
}

module.exports = new StrategyEngine();
