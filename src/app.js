'use strict';
const express = require('express');
const { errorHandler } = require('./middleware/error.middleware');

const app = express();
app.use(express.json());

app.get('/health', (_, res) => res.json({ status: 'ok' }));
app.get('/ready', (_, res) => res.json({ status: 'ready' }));

app.use('/api/v1/auth',       require('./routes/auth.routes'));
app.use('/api/v1/articles',   require('./routes/article.routes'));
app.use('/api/v1/categories', require('./routes/category.routes'));
app.use('/api/v1/search',     require('./routes/search.routes'));

app.use(errorHandler);
module.exports = app;
