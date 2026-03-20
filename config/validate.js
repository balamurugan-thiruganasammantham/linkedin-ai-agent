const logger = require('../utils/logger');

function validate(config) {
  const warnings = [];
  const errors = [];

  // LinkedIn credentials
  if (!config.linkedin.accessToken) {
    warnings.push(
      'LINKEDIN_ACCESS_TOKEN is not set. Posts will be logged but not published.\n' +
      '  → Get a token at: https://www.linkedin.com/developers/apps'
    );
  }

  // Schedule
  if (!['daily', 'hourly'].includes(config.schedule.frequency)) {
    errors.push(`POST_FREQUENCY must be "daily" or "hourly", got: "${config.schedule.frequency}"`);
  }

  if (config.schedule.frequency === 'daily') {
    const h = config.schedule.dailyHour;
    if (isNaN(h) || h < 0 || h > 23) {
      errors.push(`DAILY_POST_HOUR must be 0-23, got: "${h}"`);
    }
  }

  // Content
  if (config.content.minLength >= config.content.maxLength) {
    errors.push(`MIN_POST_LENGTH (${config.content.minLength}) must be less than MAX_POST_LENGTH (${config.content.maxLength})`);
  }

  // Port
  if (isNaN(config.port) || config.port < 1 || config.port > 65535) {
    errors.push(`PORT must be 1-65535, got: "${config.port}"`);
  }

  // Report
  for (const w of warnings) {
    logger.warn(`Config: ${w}`);
  }

  if (errors.length > 0) {
    for (const e of errors) {
      logger.error(`Config: ${e}`);
    }
    throw new Error(`Configuration invalid:\n  - ${errors.join('\n  - ')}`);
  }

  logger.info('Configuration validated successfully');
}

module.exports = validate;
