'use strict';
const { query } = require('../config/database');
const { success, created, error, paginated } = require('../utils/response');

async function createCategory(req, res, next) {
  try {
    const { name, description, parent_id } = req.body;
    if (!name?.trim()) return error(res, 'name is required.', 400);

    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const exists = await query('SELECT id FROM categories WHERE slug=$1', [slug]);
    if (exists.rows.length) return error(res, 'Category already exists.', 409);

    if (parent_id) {
      const parent = await query('SELECT id FROM categories WHERE id=$1', [parent_id]);
      if (!parent.rows.length) return error(res, 'Parent category not found.', 404);
    }

    const result = await query(
      'INSERT INTO categories (slug, name, description, parent_id, article_count, created_at) VALUES ($1,$2,$3,$4,0,NOW()) RETURNING *',
      [slug, name.trim(), description || '', parent_id || null]
    );
    return created(res, result.rows[0], 'Category created.');
  } catch (err) { next(err); }
}

async function listCategories(req, res, next) {
  try {
    const result = await query(
      'SELECT c.*, p.name AS parent_name FROM categories c LEFT JOIN categories p ON c.parent_id=p.id ORDER BY c.name ASC',
      []
    );
    return success(res, result.rows);
  } catch (err) { next(err); }
}

async function getCategoryArticles(req, res, next) {
  try {
    const cat = await query('SELECT id FROM categories WHERE slug=$1', [req.params.slug]);
    if (!cat.rows.length) return error(res, 'Category not found.', 404);

    const page = parseInt(req.query.page) || 1;
    const limit = 20;
    const offset = (page - 1) * limit;

    const result = await query(
      `SELECT a.id, a.slug, a.title, a.summary, a.view_count, a.edit_count, a.created_at, u.username AS author_username
       FROM articles a JOIN users u ON a.author_id=u.id
       WHERE $1 = ANY(a.categories) AND a.status='published'
       ORDER BY a.view_count DESC LIMIT $2 OFFSET $3`,
      [req.params.slug, limit, offset]
    );
    return paginated(res, result.rows, { page, limit });
  } catch (err) { next(err); }
}

module.exports = { createCategory, listCategories, getCategoryArticles };
