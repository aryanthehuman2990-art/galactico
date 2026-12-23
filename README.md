# Galactico

A football auction party game for the browser. Bid for real players, pick a formation, then watch your teams play a league, the Champions League and a World Cup.

- **Pass and play** on one device, or **online** with a five-letter room code. 1 to 8 managers, with optional easy, medium or hard bots.
- **Pools:** Premier League, La Liga, all current players, best current form, icons.
- **Round 1** is a league you choose: Premier League, La Liga, Serie A, Bundesliga, Ligue 1, an in-form league or a legends league. Short season (about ten sides, strong to weak) or the full league. **Round 2** is the Champions League: league phase, play-offs, last 16 to final. **Round 3** is a World Cup.
- **Fair fights.** Clubs lose anyone who was bought at the auction, and are moved towards the managers' level.
- **Look anything up.** Teams, tables, every match (with replay), every sale and past games are one tap away on every screen.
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

- **Ratings are our own**, worked out by `tools/0_ratings.py` from match records since 2022 in [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets) (CC0). Every club gets a strength from its results. A player is then scored on the level he plays at, how much he plays, goals and assists for attackers, goals conceded against expectation for defenders and keepers, big-match minutes, caps and age-adjusted market value, and ranked within his position group. Speed and strength are estimates from position, age and height, as nobody publishes them for everyone. Men at promoted clubs with no top-flight record start on 70.
- Player names, clubs, countries and birthdays for 2026-27 come from a public [community list](https://github.com/lukaflegar/FC27_player_ratings_analysis). None of its ratings are used.
- Form comes from 2026-27 statistics: [pl-catalogue](https://github.com/oladeeayo/pl-catalogue), [XLALIGA](https://github.com/RShiri/XLALIGA) and ESPN's public statistics.
- Icon ratings are our own, in `tools/icons.txt`.
- Photos are from Wikimedia Commons, cropped. Author and licence for each one are in `public/data/credits.json` and in the game under "Data and photo credits". They keep their own licences.
- Sounds are cut from Wikimedia Commons recordings by `tools/4b_sounds.py`: crowd by Kj1595 (CC BY-SA 4.0, edit under the same licence), applause by Sandermotions, whistle by SpliceSound, wood knocks by stephan and Asud12 (public domain or CC0).
- Flags are from flagcdn.com.

Unofficial fan project, not affiliated with any club, league, player or publisher.
