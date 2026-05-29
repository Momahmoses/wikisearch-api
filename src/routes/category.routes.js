'use strict';
const router = require('express').Router();
const { createCategory, listCategories, getCategoryArticles } = require('../controllers/category.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.post('/', authenticate, createCategory);
router.get('/', authenticate, listCategories);
router.get('/:slug/articles', authenticate, getCategoryArticles);

module.exports = router;
