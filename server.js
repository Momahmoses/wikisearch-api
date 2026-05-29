'use strict';
const app = require('./src/app');
const { pool } = require('./src/config/database');
const { ensureIndices } = require('./src/config/elastic');
const logger = require('./src/utils/logger');

const PORT = process.env.PORT || 5019;

async function start() {
  await pool.query('SELECT 1');
  logger.info('PostgreSQL connected.');
  await ensureIndices();
  logger.info('Elasticsearch index ready.');

  const server = app.listen(PORT, () => logger.info(`wikisearch-api listening on port ${PORT}`));

  process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down.');
    server.close(async () => {
      await pool.end();
      logger.info('Server closed.');
      process.exit(0);
    });
  });
}

start().catch(err => { logger.error(err); process.exit(1); });
