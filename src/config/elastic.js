'use strict';
const { Client } = require('@elastic/elasticsearch');

const client = new Client({
  node: process.env.ELASTICSEARCH_URL || 'http://localhost:9200',
  ...(process.env.ELASTICSEARCH_API_KEY && {
    auth: { apiKey: process.env.ELASTICSEARCH_API_KEY },
  }),
});

const INDICES = {
  ARTICLES: 'wiki_articles',
};

async function ensureIndices() {
  const exists = await client.indices.exists({ index: INDICES.ARTICLES });
  if (!exists) {
    await client.indices.create({
      index: INDICES.ARTICLES,
      mappings: {
        properties: {
          title:      { type: 'text', analyzer: 'english' },
          content:    { type: 'text', analyzer: 'english' },
          summary:    { type: 'text', analyzer: 'english' },
          categories: { type: 'keyword' },
          tags:       { type: 'keyword' },
          language:   { type: 'keyword' },
          status:     { type: 'keyword' },
          view_count: { type: 'integer' },
          updated_at: { type: 'date' },
        },
      },
    });
  }
}

module.exports = { client, INDICES, ensureIndices };
