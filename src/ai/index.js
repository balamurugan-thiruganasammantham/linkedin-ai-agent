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

// ─── Gen Z Style Engine ────────────────────────────────────────────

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
  'funding': '#VentureCapital',
  'productivity': '#Productivity',
  'career': '#CareerGrowth',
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

  if (tags.size < maxTags) tags.add('#AI');
  if (tags.size < maxTags) tags.add('#TechTwitter');
  if (tags.size < maxTags) tags.add('#FutureOfWork');

  return [...tags].slice(0, maxTags);
}

// Hook lines — Gen Z opener energy
const HOOKS = [
  // Sarcastic/funny
  `okay so nobody's gonna talk about this?? 🤯`,
  `me: "i'll go to bed early tonight"\nalso me at 2am reading about this: 👀`,
  `not me refreshing my feed and finding THIS absolute banger 💀`,
  `bro the tech world is moving so fast i need a seatbelt fr fr 🏎️`,
  `the way this just broke the internet and nobody noticed 😭`,
  `pov: you open linkedin and actually find something interesting for once`,
  `okay but can we talk about how insane this is?? 🔥`,
  `i literally gasped when i read this ngl`,
  `if you're not paying attention to this, bestie you're falling behind 📉`,
  `the algorithm really said "here, have an existential crisis" 💀`,
  // Advice-flavored
  `ngl this is the kind of stuff that separates "i know AI" from actually knowing AI 🧠`,
  `hot take: if you're not keeping up with this stuff, your resume is already outdated 📋`,
  `friendly reminder that the tech landscape is built different now ✨`,
  `real talk — your future self will thank you for reading this 🫡`,
  `unpopular opinion: most people will scroll past this. don't be most people 👇`,
];

// Commentary style — sarcastic analysis with hidden wisdom
const COMMENTARY_TEMPLATES = [
  (summary, title) =>
    `so basically — ${summary}\n\nlet that sink in for a sec. 🚿\n\nthe way everyone's arguing about whether AI will "take our jobs" while actual builders are out here making moves 💀 the gap between "talking about tech" and "building with tech" has literally never been wider.\n\nyou can either watch from the sidelines or get in the game. no pressure tho 😌`,

  (summary, title) =>
    `here's the tldr because i know y'all don't click links:\n\n${summary}\n\nnow here's what nobody's saying — this isn't just another headline. this is the kind of shift that quietly changes entire industries while we're busy doom-scrolling.\n\nmy unsolicited advice? 🎯 start learning about this NOW. not tomorrow. not "when you have time." NOW. future you will send a thank you card fr 💌`,

  (summary, title) =>
    `${summary}\n\nand honestly? this hit different. 😤\n\nthe way we're literally living in the future and most people don't even realize it 💀\n\nthe biggest flex isn't your job title — it's how fast you can learn and adapt. the people winning rn aren't the smartest in the room. they're the ones who refused to stop being curious.\n\nstay hungry, stay humble, stay building 🔨`,

  (summary, title) =>
    `${summary}\n\ni'm not gonna lie, when i first saw "${title}" i almost scrolled past it. glad i didn't 😅\n\nhere's my take: we're at this crazy inflection point where knowing about this stuff isn't optional anymore — it's survival. not trying to be dramatic but also... kinda am.\n\nthe best time to start learning was yesterday. second best time? rn. literally right now. go. 🚀`,

  (summary, title) =>
    `let me break this down real quick ⬇️\n\n${summary}\n\nokay so why should you care? because every single week there's a new development that makes last week's "breakthrough" look like a science fair project 💀\n\nthe move right now is simple:\n• stay curious 🧠\n• build stuff even if it's mid 🔧\n• share what you learn (yes on linkedin, don't be shy)\n\ntrust the process besties 🫶`,

  (summary, title) =>
    `${summary}\n\nno but fr — can we normalize being excited about tech without being called a "nerd"?? 🤓\n\nthe irony is that the same people who make fun of us for geeking out about this stuff will be asking us to explain it to them in 6 months. tale as old as time.\n\nanyway, moral of the story: keep being unapologetically curious. it's literally your superpower 💪`,

  (summary, title) =>
    `another day another "the future is here" moment 🤖\n\n${summary}\n\nnot me literally reading research papers on linkedin at 2am but here we are 💀\n\nbut real talk — behind every headline like this, there are thousands of engineers, researchers, and builders who didn't sleep so the rest of us could tweet about it.\n\nso before you scroll:\n1. appreciate the builders 👏\n2. ask yourself what YOU'RE building\n3. if the answer is "nothing yet" — that's okay. start today.\n\nno gatekeeping, no judgment. just growth 🌱`,
];

// Closing lines — engagement bait but make it genuine
const CLOSINGS = [
  `\ndrop a 🔥 if this blew your mind too\nand share it with that one friend who needs to see this`,
  `\nwhat's your hot take? wrong answers also welcome 👇😂`,
  `\nagree or disagree? either way drop a comment, i read every single one 💬`,
  `\ntag someone who needs this reality check 🏷️`,
  `\nif this resonated, hit that repost button. let's make this go viral for the right reasons 🚀`,
  `\nbookmark this. screenshot this. tattoo this on your arm idc — just don't forget it 📌`,
  `\nwhat would YOU do with this kind of tech? genuinely curious 🤔`,
  `\nfollowing for more unhinged tech takes? don't worry i got you 😎`,
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function buildGenZPost(title, summary, source, hashtags) {
  const hook = pick(HOOKS);
  const commentaryFn = pick(COMMENTARY_TEMPLATES);
  const commentary = commentaryFn(summary, title);
  const closing = pick(CLOSINGS);

  const post = [
    hook,
    '',
    `📰 ${title}`,
    '',
    commentary,
    '',
    `(source: ${source})`,
    closing,
    '',
    hashtags.join(' '),
  ].join('\n');

  return post;
}

// ─── Style Scoring (for self-training feedback) ─────────────────

function analyzeStyle(postText) {
  const scores = {};

  // Emoji density (target: 5-15 emojis per post)
  const emojis = postText.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}]/gu) || [];
  scores.emojiCount = emojis.length;
  scores.emojiScore = emojis.length >= 4 && emojis.length <= 18 ? 1 : 0;

  // Slang markers
  const slangWords = ['fr', 'ngl', 'bruh', 'bro', 'bestie', 'vibe', 'lowkey', 'highkey',
    'bussin', 'slay', 'lit', 'based', 'mid', 'sus', 'bet', 'imo', 'tbh',
    'idk', 'nah', 'fam', 'deadass', 'goated', 'rn', 'pov', 'tldr', 'idc'];
  const postLower = postText.toLowerCase();
  const foundSlang = slangWords.filter(w => postLower.includes(w));
  scores.slangCount = foundSlang.length;
  scores.slangScore = foundSlang.length >= 2 ? 1 : 0;
  scores.slangUsed = foundSlang;

  // Sarcasm/humor indicators
  const humorMarkers = ['💀', '😭', '😂', '😅', '🤡', 'lmao', 'lol', 'imagine',
    'literally', 'not me', 'nobody:', 'pov:', 'the way', 'i mean', 'apparently'];
  const foundHumor = humorMarkers.filter(m => postLower.includes(m.toLowerCase()));
  scores.humorCount = foundHumor.length;
  scores.humorScore = foundHumor.length >= 1 ? 1 : 0;

  // Advice presence
  const adviceMarkers = ['learn', 'build', 'start', 'grow', 'stay curious', 'adapt',
    'don\'t stop', 'keep', 'invest in yourself', 'future', 'skill', 'advice',
    'reminder', 'tip', 'moral', 'lesson'];
  const foundAdvice = adviceMarkers.filter(m => postLower.includes(m));
  scores.adviceCount = foundAdvice.length;
  scores.adviceScore = foundAdvice.length >= 1 ? 1 : 0;

  // Anti-corporate check (should NOT sound like a press release)
  const corporateWords = ['synergy', 'leverage', 'circle back', 'touch base',
    'move the needle', 'low-hanging fruit', 'paradigm shift', 'disruptive',
    'thought leader', 'value proposition', 'core competency'];
  const foundCorporate = corporateWords.filter(w => postLower.includes(w));
  scores.corporateCount = foundCorporate.length;
  scores.antiCorporateScore = foundCorporate.length === 0 ? 1 : 0;

  // Hashtag check
  const hashtags = postText.match(/#\w+/g) || [];
  scores.hashtagCount = hashtags.length;
  scores.hashtagScore = hashtags.length >= 3 && hashtags.length <= 6 ? 1 : 0;

  // Overall style score (0-6)
  scores.totalScore = scores.emojiScore + scores.slangScore + scores.humorScore +
    scores.adviceScore + scores.antiCorporateScore + scores.hashtagScore;
  scores.maxScore = 6;
  scores.grade = scores.totalScore >= 5 ? 'A' :
    scores.totalScore >= 4 ? 'B' :
    scores.totalScore >= 3 ? 'C' : 'D';

  return scores;
}

// ─── Main Generation Function ───────────────────────────────────

async function generatePost(article) {
  logger.info('Generating LinkedIn post (Gen Z style)...');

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

  // Fallback
  if (!summary) {
    summary = article.summary
      ? article.summary.substring(0, 300)
      : `some wild new developments around ${article.title} just dropped`;
  }

  const hashtags = generateHashtags(`${article.title} ${summary}`);
  const post = buildGenZPost(article.title, summary, article.source, hashtags);

  // Enforce LinkedIn's 3000 char limit
  if (post.length > 3000) {
    logger.warn('Post exceeds LinkedIn character limit, regenerating with shorter summary');
    const truncatedSummary = summary.substring(0, 150) + '...';
    return buildGenZPost(article.title, truncatedSummary, article.source, hashtags);
  }

  const style = analyzeStyle(post);
  logger.info(`Post generated (${post.length} chars) — style grade: ${style.grade} (${style.totalScore}/${style.maxScore})`);
  logger.debug(`Style breakdown: emojis=${style.emojiCount}, slang=${style.slangCount}, humor=${style.humorCount}, advice=${style.adviceCount}`);

  return post;
}

module.exports = { generatePost, initModel, analyzeStyle };
