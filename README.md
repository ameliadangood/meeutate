# meeutate

A game for sparking whimsical, potentially lasting connections between people in the real world. You grow a tree of animated flowers, and meeting someone in person lets you graft theirs onto yours.

**Play it:** <https://ameliadangood.github.io/meeutate/garden/>

It's an early experiment. An older version, with creatures instead of flowers, is at <https://ameliadangood.github.io/meeutate/>.

## Garden

`web/garden/` is the current game: a branching tree of animated flowers, saved on the phone. Everything happens on the tree.

- **Look closer:** tap a flower and the view moves in. What it grew from is below it, and what grew from it is above: tap one, or drag along the stem, to go there. Tap away, or pinch out, to go back.
- **Grow:** once a day, three possible offspring sprout from the flower you're looking at. Pick one. Alone, you can only make a branch longer.
- **Share:** one button sends whatever you're looking at. A flower goes as a picture with a link, a tree as a picture. Some apps drop the link when there's a picture, so a flower can also go as just a link. An optional nickname travels inside the link, with no accounts or server.
- **Graft:** opening someone's link brings their flower to your tree. Every ring opens so you can compare your flowers. Tap one to see it next to theirs and where the new branch would grow, then graft. Each gene has a small chance of being swapped for theirs.
- **Cut:** once a week, press and hold a branch to plant it as its own tree. Pinch all the way out to see the orchard.

Genes are everything a flower could be, and vitality is how much of that has unfolded: other people's flowers raise it, and quiet weeks slowly lower it. Vitality is a ceiling, not a target. A new flower is about as complex as the one it grew from, with an occasional leap, so a branch can stay simple or run wild. Alone, one of the day's three leans simpler, one stays about the same and one leans fuller. Flowers never change once grown. It runs at `/garden/` next to the creature test.

- `web/garden/genes.js`: a flower's genes, and how they change and mix
- `web/garden/state.js`: what a phone remembers, the growing rules, and the code format
- `web/garden/picture.js`: the pictures you can send or post
- `web/garden/flower.js`: draws a flower with WebGL, or plain petals without it
- `web/garden/tree.js`: lays out and draws the tree
- `web/garden/garden.js`: the screens

Buttons that start with "Test:" skip the daily and weekly limits, or bring a made-up stranger's flower. Remove them before real use. `/garden/?test=50` (or 5, 10, 25, 100, 400) opens a made-up tree of that size without touching the saved one.

## Two-phone test

`web/` is a small web app for trying a real meeting: one person scans another's creature, asks a question out loud, and chooses from a litter of three. Everything runs on each phone, with no server or accounts.

Run it on a computer with `npm start`, then open <http://localhost:8000>. There is no build step. Each push to `main` runs the unit tests, then puts `web/` live on GitHub Pages.

**How a meeting goes:** one person scans the other's code, either with "Scan a creature" or, if they're new, with their phone's camera. Only the scanner's phone changes. It shows one question to ask out loud, from a trait the app picks at random. After 10 seconds they can reveal three creatures, each their own plus one trait from the other creature, and keep one. To swap roles, the other person scans.

**What this doesn't test**
- Finding people. There are no "someone's nearby" pings.
- The invited person's vitality boost. Without a server, their phone can't tell it was scanned.
- Proof that a meeting was real. Codes don't expire, so a photo or link of one works from anywhere, and codes can be faked.
- Moving between browsers. A creature lives in one browser, and clearing its data or using a private window starts a new one. Some scanner apps open links in their own browser, which would also show a different creature. Use the phone's built-in camera.
- The final prompts. They're still being refined.

Each code carries the creature and a random ID, which is how the app spots repeat meetings. It has no name or location.

**Adding an emoji:** add one entry to its list in `web/features.js` and its drawing at the same position in `web/creature.js`, then raise that trait's count in `web/genome.js`. Add to the end of a list, or saved creatures will change. A new body also needs its outline sampled into `web/outlines.js`.

**Code**
- `web/genome.js`: genes, breeding, vitality and the code format, with no drawing
- `web/features.js`: every emoji, its name and its icebreaker, plus the shareable emoji code
- `web/colors.js`: the 12 colors and which ones can go together
- `web/creature.js`: draws a genome, one small entry per emoji
- `web/outlines.js`: generated points along each body, for fur and spikes
- `web/state.js`: what a phone remembers, and the meeting rules
- `web/scanner.js`: reads codes with the camera; frames stay on the phone
- `web/app.js`: the screens
- `web/vendor/`: libraries for making (MIT) and reading (Apache 2.0) QR codes

**Tests:** run `npm install`, then `npm test` for the rules, and `npm run e2e` for simulated phones scanning each other. The second needs Playwright and Chromium installed.
