# Dice Derby

A cartoon dice-racing party game for the browser. Up to eight buggies race around a track; each round every driver throws five 3D dice, keeps the good ones, and pushes their luck for poker-style combos. Items, track events, a 4-race cup, and online rooms with codes.

This repo is a single Cloudflare Worker that does two jobs:

- serves the game page (`public/index.html`)
- runs the multiplayer rooms (`src/worker.js`): one Durable Object per room code that relays each player's state over WebSockets

No accounts, no database. Rooms disappear when everyone leaves.

## Deploy (Cloudflare dashboard, no terminal needed)

1. Sign in to the Cloudflare dashboard and open **Workers & Pages**.
2. Choose **Create** → **Import a repository**, connect GitHub if asked, and pick this repo.
3. Keep the defaults (the build reads `wrangler.toml`; the deploy command is `npx wrangler deploy`). Deploy.
4. Your game is live at `https://dice-derby.<your-subdomain>.workers.dev`. The subdomain is the one you chose for your Cloudflare account, so pick something anonymous if you haven't set it yet.

From then on, every push to `main` redeploys automatically.

The free Workers plan is enough for casual games. Durable Objects on the free plan must use the SQLite storage backend, which is what `wrangler.toml` declares (the game itself stores nothing).

## Deploy from a terminal instead

```sh
npm install
npx wrangler login
npx wrangler deploy
```

## Run it locally

```sh
npm install
npx wrangler dev
```

Then open http://localhost:8787 in two browser windows to test a room.

## Play

1. Open the site, type a name, pick a buggy.
2. **Create a room** and send the 4-character code to your friends (or send the link with `#CODE` at the end).
3. Friends type their name and the code, then **Join room**.
4. The room creator is the host and presses **Start cup**. Up to 8 people race; with fewer than 4, bots fill the empty seats. A ninth player onwards spectates.

## Optional settings

- **Lock rooms to your own site.** In `wrangler.toml`, uncomment `[vars]` and set `ALLOWED_ORIGINS` to your site's address, so other websites can't open rooms on your Worker.
- **Host the page somewhere else** (for example GitHub Pages) and keep the rooms on the Worker: add this line to `index.html` before the game script, with your Worker's address:

  ```html
  <script>window.DR_SERVER = 'wss://dice-derby.<your-subdomain>.workers.dev';</script>
  ```

## Privacy notes

- The site address only shows your Cloudflare subdomain, not your GitHub or Cloudflare account.
- Players are identified only by the name they type and a random per-tab id.
- The page loads three.js and cannon.js from cdnjs and fonts from Google Fonts, so those services see visitors' IP addresses, as with any site using them.
