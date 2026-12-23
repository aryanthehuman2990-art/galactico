# Galactico

A football auction party game for the browser. Bid for real players, pick a formation, then watch your teams play a league, a Champions League league phase and a World Cup.

- **Pass and play** on one device, or **online** with a five-letter room code. 1 to 8 managers, with optional easy, medium or hard bots.
- **Pools:** Premier League, La Liga, all current players, best current form, icons.
- **No server.** Online rooms use free public MQTT relays plus a direct WebRTC link. Messages are encrypted with a key made from the room code. One phone hosts; if it drops out, another takes over.
- **Same match everywhere.** Results come from a seeded simulation, so every phone replays the same game.

## Run it

```
npm install
npm run dev      # local
npm test         # engine balance and rules
npm run build    # static site in dist/
```

## Host it

Pushing to `main` publishes to GitHub Pages. For Render, `render.yaml` describes the free static site:

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/aryanthehuman2990-art/galactico)

## Tests

`e2e/` holds the Playwright runs: `full.py` plays a whole night on one device, `online.py` plays a real room between separate browsers. Set `BASE` to test a deployed copy.

## Where the data comes from

- Overall ratings and attributes of current players follow the FC 27 launch ratings, via the public dataset [FC27_player_ratings_analysis](https://github.com/lukaflegar/FC27_player_ratings_analysis).
- Form comes from 2026-27 statistics: [pl-catalogue](https://github.com/oladeeayo/pl-catalogue), [XLALIGA](https://github.com/RShiri/XLALIGA) and ESPN's public statistics.
- Icon ratings are our own, in `tools/icons.txt`.
- Photos are from Wikimedia Commons, cropped. Author and licence for each one are in `public/data/credits.json` and in the game under "Data and photo credits". They keep their own licences.
- Sounds are cut from Wikimedia Commons recordings by `tools/4b_sounds.py`: crowd by Kj1595 (CC BY-SA 4.0, edit under the same licence), applause by Sandermotions, whistle by SpliceSound, wood knocks by stephan and Asud12 (public domain or CC0).
- Flags are from flagcdn.com.

Unofficial fan project, not affiliated with any club, league, player or publisher.
