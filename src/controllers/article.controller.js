'use strict';
const { query, getClient } = require('../config/database');
const { client: es, INDICES } = require('../config/elastic');
const { success, created, error, paginated } = require('../utils/response');

async function syncToElastic(article) {
  await es.index({
    index: INDICES.ARTICLES,
    id: article.id,
    document: {
      title:      article.title,
      content:    article.content,
      summary:    article.summary,
      categories: article.categories,
      tags:       article.tags,
      language:   article.language,
      status:     article.status,
      view_count: article.view_count,
      updated_at: article.updated_at || article.created_at,
    },
  });
}

async function createArticle(req, res, next) {
  try {
    const { title, content, summary, categories, tags, language } = req.body;
    if (!title?.trim() || !content?.trim()) return error(res, 'title and content are required.', 400);

    const slugBase = title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const existing = await query('SELECT id FROM articles WHERE slug=$1', [slugBase]);
    const slug = existing.rows.length ? `${slugBase}-${Date.now()}` : slugBase;

    const db = await getClient();
    try {
      await db.query('BEGIN');
      const result = await db.query(
        `INSERT INTO articles (slug, title, content, summary, categories, tags, language, status, author_id, view_count, edit_count, created_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'draft',$8,0,1,NOW()) RETURNING *`,
        [slug, title.trim(), content.trim(), summary || '', categories || [], tags || [], language || 'en', req.user.id]
      );
      const article = result.rows[0];
      await db.query(
        `INSERT INTO article_revisions (article_id, editor_id, content, summary, revision_number, created_at)
         VALUES ($1,$2,$3,'Initial version',1,NOW())`,
        [article.id, req.user.id, content.trim()]
      );
      await db.query('UPDATE users SET edit_count = edit_count + 1 WHERE id=$1', [req.user.id]);
      await db.query('COMMIT');
      await syncToElastic(article);
      return created(res, article, 'Article created.');
    } catch (e) { await db.query('ROLLBACK'); throw e; }
    finally { db.release(); }
  } catch (err) { next(err); }
}

async function getArticle(req, res, next) {
  try {
    const result = await query(
      `SELECT a.*, u.username AS author_username FROM articles a JOIN users u ON a.author_id=u.id WHERE a.slug=$1`,
      [req.params.slug]
    );
    if (!result.rows.length) return error(res, 'Article not found.', 404);
    const article = result.rows[0];
    if (article.status === 'draft' && article.author_id !== req.user?.id) return error(res, 'Article not found.', 404);

    await query('UPDATE articles SET view_count = view_count + 1 WHERE id=$1', [article.id]);
    await es.update({ index: INDICES.ARTICLES, id: article.id, doc: { view_count: article.view_count + 1 } }).catch(() => {});
    return success(res, { ...article, view_count: article.view_count + 1 });
  } catch (err) { next(err); }
}

async function updateArticle(req, res, next) {
  try {
    const article = await query('SELECT * FROM articles WHERE slug=$1', [req.params.slug]);
    if (!article.rows.length) return error(res, 'Article not found.', 404);
    const cur = article.rows[0];
    if (cur.author_id !== req.user.id && req.user.role !== 'admin') return error(res, 'Permission denied.', 403);

    const { title, content, summary, categories, tags, status } = req.body;
    const ALLOWED_STATUSES = ['draft', 'published', 'archived'];
    if (status && !ALLOWED_STATUSES.includes(status)) return error(res, `status must be one of: ${ALLOWED_STATUSES.join(', ')}.`, 400);

    const db = await getClient();
    try {
      await db.query('BEGIN');
      const result = await db.query(
        `UPDATE articles SET
           title=$1, content=$2, summary=$3, categories=$4, tags=$5, status=$6,
           edit_count=edit_count+1, updated_at=NOW()
         WHERE id=$7 RETURNING *`,
        [
          title ?? cur.title, content ?? cur.content, summary ?? cur.summary,
          categories ?? cur.categories, tags ?? cur.tags, status ?? cur.status,
          cur.id,
        ]
      );
      const updated = result.rows[0];
      const revNum = await db.query('SELECT COUNT(*)+1 AS next FROM article_revisions WHERE article_id=$1', [cur.id]);
      await db.query(
        `INSERT INTO article_revisions (article_id, editor_id, content, summary, revision_number, created_at)
         VALUES ($1,$2,$3,$4,$5,NOW())`,
        [cur.id, req.user.id, content ?? cur.content, summary || 'Updated', revNum.rows[0].next]
      );
      await db.query('UPDATE users SET edit_count = edit_count + 1 WHERE id=$1', [req.user.id]);
      await db.query('COMMIT');
      await syncToElastic(updated);
      return success(res, updated, 'Article updated.');
    } catch (e) { await db.query('ROLLBACK'); throw e; }
    finally { db.release(); }
  } catch (err) { next(err); }
}

async function getRevisions(req, res, next) {
  try {
    const article = await query('SELECT id FROM articles WHERE slug=$1', [req.params.slug]);
    if (!article.rows.length) return error(res, 'Article not found.', 404);

    const page = parseInt(req.query.page) || 1;
    const limit = 20;
    const offset = (page - 1) * limit;

    const result = await query(
      `SELECT r.*, u.username AS editor_username FROM article_revisions r JOIN users u ON r.editor_id=u.id
       WHERE r.article_id=$1 ORDER BY r.revision_number DESC LIMIT $2 OFFSET $3`,
      [article.rows[0].id, limit, offset]
    );
    return paginated(res, result.rows, { page, limit });
  } catch (err) { next(err); }
}

async function getRevision(req, res, next) {
  try {
    const article = await query('SELECT id FROM articles WHERE slug=$1', [req.params.slug]);
    if (!article.rows.length) return error(res, 'Article not found.', 404);

    const result = await query(
      `SELECT r.*, u.username AS editor_username FROM article_revisions r JOIN users u ON r.editor_id=u.id
       WHERE r.article_id=$1 AND r.revision_number=$2`,
      [article.rows[0].id, req.params.revision]
    );
    if (!result.rows.length) return error(res, 'Revision not found.', 404);
    return success(res, result.rows[0]);
  } catch (err) { next(err); }
}

module.exports = { createArticle, getArticle, updateArticle, getRevisions, getRevision };
