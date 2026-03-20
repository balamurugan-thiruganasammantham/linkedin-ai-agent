const config = require('../../config');
const logger = require('../../utils/logger');

let summarizer = null;

async function initModel() {
  if (summarizer) return;
  logger.info(`Loading AI model: ${config.ai.summarizationModel}...`);
  const { pipeline } = await import('@xenova/transformers');
  summarizer = await pipeline('summarization', config.ai.summarizationModel);
  logger.info('AI model loaded successfully');
}

const HASHTAG_MAP = {
  'artificial intelligence': '#ArtificialIntelligence',
  'machine learning': '#MachineLearning',
  'deep learning': '#DeepLearning',
  'neural network': '#NeuralNetworks',
  'natural language': '#NLP',
  'computer vision': '#ComputerVision',
  'large language model': '#LLM',
  'generative ai': '#GenerativeAI',
  'open source': '#OpenSource',
  'data science': '#DataScience',
  'cloud computing': '#CloudComputing',
  'cybersecurity': '#Cybersecurity',
  'blockchain': '#Blockchain',
  'robotics': '#Robotics',
  'automation': '#Automation',
  'startup': '#Startups',
  'tech': '#Technology',
  'software': '#SoftwareDevelopment',
  'api': '#API',
  'python': '#Python',
  'javascript': '#JavaScript',
  'research': '#Research',
  'innovation': '#Innovation',
};

function generateHashtags(text, maxTags = 5) {
  const lower = text.toLowerCase();
  const tags = new Set();

  for (const [keyword, tag] of Object.entries(HASHTAG_MAP)) {
    if (lower.includes(keyword)) {
      tags.add(tag);
    }
    if (tags.size >= maxTags) break;
  }

  // Always include base tags
  if (tags.size < maxTags) tags.add('#AI');
  if (tags.size < maxTags) tags.add('#Technology');
  if (tags.size < maxTags) tags.add('#Innovation');

  return [...tags].slice(0, maxTags);
}

function buildPostTemplate(title, summary, source, hashtags) {
  const hooks = [
    `The future of tech is unfolding right now.`,
    `This caught my attention today.`,
    `Exciting developments in the AI space.`,
    `Here's something worth paying attention to.`,
    `The pace of innovation keeps accelerating.`,
    `Another milestone in technology.`,
    `This is why I love working in tech.`,
    `Sharing something interesting I came across.`,
  ];

  const hook = hooks[Math.floor(Math.random() * hooks.length)];

  const closings = [
    `What are your thoughts on this?`,
    `I'd love to hear your perspective.`,
    `How do you see this impacting the industry?`,
    `What opportunities do you see here?`,
    `Curious to know what you think.`,
  ];

  const closing = closings[Math.floor(Math.random() * closings.length)];

  const post = [
    hook,
    '',
    `${title}`,
    '',
    summary,
    '',
    `Source: ${source}`,
    '',
    closing,
    '',
    hashtags.join(' '),
  ].join('\n');

  return post;
}

async function generatePost(article) {
  logger.info('Generating LinkedIn post...');

  await initModel();

  let summary = '';

  const inputText = article.fullText || article.summary || article.title;

  if (inputText.length > 100) {
    try {
      const result = await summarizer(inputText.substring(0, 3000), {
        max_length: 150,
        min_length: 40,
        do_sample: false,
      });
      summary = result[0]?.summary_text || '';
      logger.debug(`AI summary generated: ${summary.substring(0, 100)}...`);
    } catch (err) {
      logger.warn(`AI summarization failed, using fallback: ${err.message}`);
    }
  }

  // Fallback: use article summary or title
  if (!summary) {
    summary = article.summary
      ? article.summary.substring(0, 300)
      : `Check out this interesting article about ${article.title}.`;
  }

  const hashtags = generateHashtags(`${article.title} ${summary}`);
  const post = buildPostTemplate(article.title, summary, article.source, hashtags);

  // Enforce length constraints
  if (post.length > 3000) {
    logger.warn('Post exceeds LinkedIn character limit, truncating summary');
    const truncatedSummary = summary.substring(0, 200) + '...';
    return buildPostTemplate(article.title, truncatedSummary, article.source, hashtags);
  }

  logger.info(`Post generated (${post.length} chars)`);
  return post;
}

module.exports = { generatePost, initModel };
