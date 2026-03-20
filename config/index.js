require('dotenv').config();

const config = {
  mode: (process.env.MODE || 'development').toLowerCase(),
  linkedin: {
    email: process.env.LINKEDIN_EMAIL,
    password: process.env.LINKEDIN_PASSWORD,
    accessToken: process.env.LINKEDIN_ACCESS_TOKEN,
  },
  schedule: {
    frequency: (process.env.POST_FREQUENCY || 'daily').toLowerCase(),
    dailyHour: parseInt(process.env.DAILY_POST_HOUR || '9', 10),
  },
  ai: {
    summarizationModel: process.env.SUMMARIZATION_MODEL || 'Xenova/distilbart-cnn-6-6',
  },
  content: {
    maxLength: parseInt(process.env.MAX_POST_LENGTH || '300', 10),
    minLength: parseInt(process.env.MIN_POST_LENGTH || '100', 10),
  },
  logging: {
    level: process.env.LOG_LEVEL || 'info',
  },
  port: parseInt(process.env.PORT || '3000', 10),

  rssFeeds: [
    'https://news.ycombinator.com/rss',
    'https://feeds.feedburner.com/TechCrunch/',
    'https://www.artificialintelligence-news.com/feed/',
    'https://machinelearningmastery.com/feed/',
    'https://blog.google/technology/ai/rss/',
    'https://www.technologyreview.com/feed/',
    'https://towardsdatascience.com/feed',
    'https://venturebeat.com/category/ai/feed/',
  ],

  scrapeSites: [
    {
      url: 'https://news.ycombinator.com/',
      selector: '.titleline > a',
      name: 'Hacker News',
    },
  ],
};

module.exports = config;
