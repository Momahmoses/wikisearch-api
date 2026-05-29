'use strict';
const router = require('express').Router();
const { searchArticles, suggest, moreLikeThis } = require('../controllers/search.controller');
const { authenticate } = require('../middleware/auth.middleware');

router.get('/', authenticate, searchArticles);
router.get('/suggest', authenticate, suggest);
router.get('/related/:articleId', authenticate, moreLikeThis);

module.exports = router;
