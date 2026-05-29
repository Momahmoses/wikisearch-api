# WikiSearch API

A production-grade **Collaborative Knowledge Base API** inspired by Wikipedia, built with **Node.js**, **Express**, **PostgreSQL**, and **Elasticsearch**. Solves the core engineering challenges of an open encyclopedia: immutable edit history with sequential revision numbering, category-based article organisation, full-text search with BM25 ranking and highlight fragments, autocomplete suggestions, and "More Like This" related article discovery.

## Problem Statement

A knowledge base requires two layers of persistence with different access patterns: PostgreSQL for structured entities (articles, revisions, categories, users) where transactional integrity prevents lost edits; and Elasticsearch for relevance-ranked search where BM25 scoring, the `english` analyser (stemming + stopwords), and per-field boosting surface the most relevant results. Every article write syncs to both stores — PostgreSQL is the source of truth, Elasticsearch is the read-optimised search replica.

## Features

- **Revision History** — Every edit creates an immutable `article_revisions` row; sequential numbering per article; full content stored so any version is retrievable
- **Category Tree** — Hierarchical categories (`parent_id` self-reference); articles belong to multiple categories via GIN-indexed `TEXT[]`
- **Draft / Published / Archived** — Status gate prevents draft articles from appearing in search or category listings
- **Full-Text Search** — BM25 with `english` analyser; field boost `title^3 > summary^2 > content`; fuzzy matching with `AUTO` edit distance
- **Highlighted Snippets** — `<mark>` tags wrap matched terms in title, summary, and content fragments
- **Autocomplete** — Prefix-based title suggestions via Elasticsearch completion suggester
- **Related Articles** — Elasticsearch `more_like_this` query across title, content, and categories
- **View Count Sync** — Incremented in PostgreSQL and reflected in Elasticsearch on every article read
- **Kubernetes-Ready** — SIGTERM graceful shutdown, `/health` and `/ready` probes

## Tech Stack

| Layer     | Technology       |
|-----------|------------------|
| Runtime   | Node.js 18+      |
| Framework | Express 4        |
| Database  | PostgreSQL 15+   |
| Search    | Elasticsearch 8+ |
| Auth      | JWT              |
| Logging   | Winston          |

## Getting Started

```bash
git clone https://github.com/Momahmoses/wikisearch-api.git
cd wikisearch-api
npm install
cp .env.example .env

createdb wikisearch_db
psql -U postgres -d wikisearch_db -f database/schema.sql

# Requires Elasticsearch running on localhost:9200
npm run dev
```

Server starts on `http://localhost:5019`.

## API Reference

### Auth
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/v1/auth/register` | Create account | |
| POST | `/api/v1/auth/login` | Login | |
| GET | `/api/v1/auth/me` | My profile | Auth |

### Articles
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/v1/articles` | Create article (draft) | Auth |
| GET | `/api/v1/articles/:slug` | Get article + view++ | Auth |
| PATCH | `/api/v1/articles/:slug` | Edit article + new revision | Auth |
| GET | `/api/v1/articles/:slug/revisions` | List all revisions | Auth |
| GET | `/api/v1/articles/:slug/revisions/:n` | Get revision N | Auth |

### Categories
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/v1/categories` | Create category | Auth |
| GET | `/api/v1/categories` | List all categories | Auth |
| GET | `/api/v1/categories/:slug/articles` | Articles in category | Auth |

### Search
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/v1/search?q=&category=&language=` | Full-text search | Auth |
| GET | `/api/v1/search/suggest?q=` | Title autocomplete | Auth |
| GET | `/api/v1/search/related/:articleId` | More like this | Auth |

## Search Architecture

```
Write path:
  POST /articles → PostgreSQL (source of truth)
                 → Elasticsearch.index() (search replica)

Read path:
  GET /search → Elasticsearch BM25 query
                → bool: { must: [multi_match], filter: [status, category, language] }
                → highlight: title, summary, content (3 fragments × 300 chars)
                → Returns: hits[] with id, score, highlights{}
```

## Revision Model

```
Article created  → revision_number = 1, content = full text
Article edited   → revision_number = MAX(existing) + 1, content = new full text
GET /revisions   → ordered DESC by revision_number (most recent first)
GET /revisions/1 → original creation snapshot
```

## Architecture

```
src/
├── config/      # pg Pool + Elasticsearch client with typed mapping
├── controllers/ # auth, article (+ revision tracking), category, search
├── middleware/  # JWT auth, error handler
├── routes/      # auth, article, category, search routes
└── utils/       # Winston logger, response helpers
database/
└── schema.sql   # PostgreSQL DDL with GIN indexes on categories[] and tags[]
```

## License

MIT — MOMAH MOSES .C.
