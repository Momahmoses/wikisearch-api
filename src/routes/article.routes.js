'use strict';
const router = require('express').Router();
const { createArticle, getArticle, updateArticle, getRevisions, getRevision } = require('../controllers/article.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.post('/', authenticate, createArticle);
router.get('/:slug', authenticate, getArticle);
router.patch('/:slug', authenticate, updateArticle);
router.get('/:slug/revisions', authenticate, getRevisions);
router.get('/:slug/revisions/:revision', authenticate, getRevision);

module.exports = router;
