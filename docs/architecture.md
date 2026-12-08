# HC.Clip web MVP architecture

## Stack

- React 18 for the interactive interface
- Vite for local development and production bundling
- Lucide React for interface icons
- Plain CSS for responsive visual styling

## Current modules

- `src/main.jsx`: application bootstrap
- `src/App.jsx`: navigation, discovery catalog, search, favorites, and player modal
- `src/data/catalog.js`: demo catalog data (replaceable by an API later)
- `src/styles.css`: Netflix-inspired dark responsive design

## MVP features

- Responsive home page and featured title hero
- Genre filters and title search
- Save/remove favorites in current session
- Video player modal using a public sample clip
- Empty states and mobile navigation

## Next architecture steps

1. Add a backend API and database for catalog, users, favorites, and watch progress.
2. Add secure media ingestion and playback using authorized video sources only.
3. Add authentication, profiles, parental controls, and moderation.
4. Add object storage/CDN and signed playback URLs for owned or licensed media.
5. Add automated tests, accessibility checks, and deployment pipeline.

## Important

The current catalog and video URL are demonstration data only. No third-party site's video files or protected media are scraped or embedded. Production playback must use media the operator owns or is licensed to distribute.
