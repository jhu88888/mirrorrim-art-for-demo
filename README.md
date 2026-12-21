# Canvas Journal

A local image studio and Markdown journal built with React, Vite and Node.js. The demo runs on your computer without a login, Docker, cloud services or API keys.

## Quick start

Use Node.js 22.12 or later and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [the local demo](http://127.0.0.1:5173). One command starts both the UI and the API. After the dependencies are installed, the app works offline. If port 5173 is busy, check whether the demo is already running.

## Explore the demo

- **Home** — Choose a gallery image to bring its prompt into Art Room.
- **Art Room** — Enter a prompt or upload a PNG, JPEG or WebP image up to 5 MB. Choose a style and aspect ratio, then generate a preview. Revisit recent images, download an SVG or delete a history entry.
- **Journal** — Read the sample articles or select **Manage posts** to write, edit, publish and delete Markdown posts.
- **Profile** — Select the credit balance in the header to edit your profile, browse saved work and try a simulated checkout.

Text to image uses the prompt to select one of six local illustrations. Image to image crops and filters your reference photo. The demo uses no AI model and cannot apply edits described in natural language.

You start with 500 demo credits. Each preview costs 5 credits. A successful simulated checkout adds credits. Failed or canceled payments leave the balance unchanged. No money changes hands.

## Local storage

The first launch copies `data/seed.json` to `data/db.json`. The server saves edits and transaction history in that database. Uploaded images and generated SVGs live in `data/media/`. Both locations are ignored by Git. Back them up together to preserve a session.

Run only one server per database. Stop the server before editing the JSON files. Updating the seed file leaves existing sessions intact.

To restore the sample data, stop the server and run the following command. **This discards local changes, uploads, creations and payment history.**

```sh
npm run db:reset -- --yes
```

## Test and run a production build

```sh
npm test
npm run build
npm start
```

Tests use temporary databases. The built app and its API run at [http://127.0.0.1:4173](http://127.0.0.1:4173). Use `PORT=4180 npm start` to choose another port. The server binds to the loopback address and is intended for a single local user.

See the [API reference](docs/API.md) for request and response formats.
