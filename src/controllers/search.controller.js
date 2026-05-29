'use strict';
const { client: es, INDICES } = require('../config/elastic');
const { success, error } = require('../utils/response');

async function searchArticles(req, res, next) {
  try {
    const { q, category, language, status } = req.query;
    if (!q?.trim()) return error(res, 'q is required.', 400);

    const must = [
      {
        multi_match: {
          query: q.trim(),
          fields: ['title^3', 'summary^2', 'content'],
          type: 'best_fields',
          fuzziness: 'AUTO',
        },
      },
    ];

    const filter = [{ term: { status: status || 'published' } }];
    if (category) filter.push({ term: { categories: category } });
    if (language) filter.push({ term: { language } });

    const result = await es.search({
      index: INDICES.ARTICLES,
      body: {
        query: { bool: { must, filter } },
        highlight: {
          fields: {
            title:   { number_of_fragments: 0 },
            summary: { number_of_fragments: 1, fragment_size: 200 },
            content: { number_of_fragments: 3, fragment_size: 300 },
          },
          pre_tags:  ['<mark>'],
          post_tags: ['</mark>'],
        },
        _source: ['title', 'summary', 'categories', 'tags', 'language', 'status', 'view_count', 'updated_at'],
        size: 20,
      },
    });

    const hits = result.hits.hits.map(h => ({
      id: h._id,
      score: h._score,
      ...h._source,
      highlights: h.highlight || {},
    }));

    return success(res, { total: result.hits.total.value, hits }, 'Search results.');
  } catch (err) { next(err); }
}

async function suggest(req, res, next) {
  try {
    const { q } = req.query;
    if (!q?.trim() || q.trim().length < 2) return error(res, 'q must be at least 2 characters.', 400);

    const result = await es.search({
      index: INDICES.ARTICLES,
      body: {
        suggest: {
          title_suggest: {
            prefix: q.trim(),
            completion: { field: 'title', size: 8, skip_duplicates: true },
          },
        },
        _source: false,
        size: 0,
      },
    });

    const options = result.suggest?.title_suggest?.[0]?.options || [];
    const suggestions = options.map(o => ({ id: o._id, title: o.text, score: o._score }));
    return success(res, suggestions, 'Suggestions.');
  } catch (err) { next(err); }
}

async function moreLikeThis(req, res, next) {
  try {
    const result = await es.search({
      index: INDICES.ARTICLES,
      body: {
        query: {
          more_like_this: {
            fields: ['title', 'content', 'categories'],
            like: [{ _index: INDICES.ARTICLES, _id: req.params.articleId }],
            min_term_freq: 1,
            min_doc_freq: 1,
            max_query_terms: 12,
          },
        },
        _source: ['title', 'summary', 'categories', 'view_count'],
        size: 6,
      },
    });

    const hits = result.hits.hits.map(h => ({ id: h._id, score: h._score, ...h._source }));
    return success(res, hits, 'Related articles.');
  } catch (err) { next(err); }
}

module.exports = { searchArticles, suggest, moreLikeThis };
