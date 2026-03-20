const fs = require('fs');
const path = require('path');
const logger = require('./logger');

const STORE_PATH = path.join(__dirname, '..', 'data', 'posted_topics.json');

class Store {
  constructor() {
    this.data = { postedTopics: [], lastPostTime: null };
    this._load();
  }

  _load() {
    try {
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf-8');
        this.data = JSON.parse(raw);
      } else {
        this._save();
      }
    } catch (err) {
      logger.warn(`Failed to load store, starting fresh: ${err.message}`);
      this._save();
    }
  }

  _save() {
    try {
      const dir = path.dirname(STORE_PATH);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(STORE_PATH, JSON.stringify(this.data, null, 2));
    } catch (err) {
      logger.error(`Failed to save store: ${err.message}`);
    }
  }

  hasBeenPosted(topicKey) {
    return this.data.postedTopics.includes(topicKey);
  }

  markPosted(topicKey) {
    if (!this.data.postedTopics.includes(topicKey)) {
      this.data.postedTopics.push(topicKey);
      // Keep only last 500 entries to prevent unbounded growth
      if (this.data.postedTopics.length > 500) {
        this.data.postedTopics = this.data.postedTopics.slice(-500);
      }
      this.data.lastPostTime = new Date().toISOString();
      this._save();
    }
  }

  getLastPostTime() {
    return this.data.lastPostTime ? new Date(this.data.lastPostTime) : null;
  }
}

module.exports = new Store();
