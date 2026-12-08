# HC.Clip

**HC.Clip** is a Netflix-inspired video discovery and playback web MVP built with React and Vite.

## Run locally

```bash
npm install
npm run dev
```

Create a production build:

```bash
npm run build
npm run preview
```

## MVP features

- Responsive dark streaming-style home page
- Featured title hero and genre filters
- Search by title
- Favorites list (session state)
- Demo video player modal
- Mobile navigation

## Project structure

- `src/App.jsx` — app shell, navigation, catalog interactions, player
- `src/data/catalog.js` — demo catalog data
- `src/styles.css` — responsive design system
- `docs/architecture.md` — architecture and production roadmap
- `docs/metadata-collection.md` — separate public metadata research notes

## Important

All displayed titles and the sample playback clip are demo content. Production playback must use video sources the operator owns or is authorized to distribute. The metadata research dataset is separate from the app catalog and is not used to surface or play explicit media.

## License

See [LICENSE](LICENSE).
