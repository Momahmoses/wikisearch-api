-- WikiSearch API Schema

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username      VARCHAR(50)  UNIQUE NOT NULL,
  email         VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT         NOT NULL,
  display_name  VARCHAR(100) NOT NULL DEFAULT '',
  role          VARCHAR(20)  NOT NULL DEFAULT 'editor' CHECK (role IN ('editor','admin')),
  edit_count    INT          NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug          VARCHAR(200) UNIQUE NOT NULL,
  name          VARCHAR(200) NOT NULL,
  description   TEXT         NOT NULL DEFAULT '',
  parent_id     UUID         REFERENCES categories(id) ON DELETE SET NULL,
  article_count INT          NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS articles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug        VARCHAR(300) UNIQUE NOT NULL,
  title       TEXT         NOT NULL,
  content     TEXT         NOT NULL,
  summary     TEXT         NOT NULL DEFAULT '',
  categories  TEXT[]       NOT NULL DEFAULT '{}',
  tags        TEXT[]       NOT NULL DEFAULT '{}',
  language    VARCHAR(10)  NOT NULL DEFAULT 'en',
  status      VARCHAR(20)  NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','archived')),
  author_id   UUID         NOT NULL REFERENCES users(id),
  view_count  INT          NOT NULL DEFAULT 0,
  edit_count  INT          NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS article_revisions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id      UUID        NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  editor_id       UUID        NOT NULL REFERENCES users(id),
  content         TEXT        NOT NULL,
  summary         TEXT        NOT NULL DEFAULT '',
  revision_number INT         NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(article_id, revision_number)
);

CREATE TABLE IF NOT EXISTS article_talks (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID        NOT NULL REFERENCES articles(id) ON DELETE CASCADE,
  author_id  UUID        NOT NULL REFERENCES users(id),
  body       TEXT        NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_articles_status     ON articles(status);
CREATE INDEX IF NOT EXISTS idx_articles_categories ON articles USING GIN(categories);
CREATE INDEX IF NOT EXISTS idx_articles_tags       ON articles USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_articles_language   ON articles(language);
CREATE INDEX IF NOT EXISTS idx_articles_author     ON articles(author_id);
CREATE INDEX IF NOT EXISTS idx_revisions_article   ON article_revisions(article_id, revision_number DESC);

-- Elasticsearch index (managed by src/config/elastic.js on startup):
--   wiki_articles → title, content, summary, categories[], tags[], language, status, view_count, updated_at
--   Analyzer: english (stemming + stopword removal)
--   Boost:    title^3, summary^2, content^1
--   Features: fuzziness AUTO, BM25 scoring, highlight with <mark> tags
