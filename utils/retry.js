const logger = require('./logger');

async function retry(fn, { maxAttempts = 3, delayMs = 2000, label = 'operation' } = {}) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === maxAttempts) {
        logger.error(`${label} failed after ${maxAttempts} attempts: ${err.message}`);
        throw err;
      }
      const waitTime = delayMs * attempt;
      logger.warn(`${label} attempt ${attempt}/${maxAttempts} failed: ${err.message}. Retrying in ${waitTime}ms...`);
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
  }
}

module.exports = retry;
