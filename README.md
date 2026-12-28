# meeutate

A game for sparking whimsical, potentially lasting connections between people. You grow a tree of animated flowers, and solve small puzzles with friends to grow new ones that join both your trees.

**Play it:** <https://ameliadangood.github.io/meeutate/garden/>

It's an early experiment. An older version, with creatures instead of flowers, is at <https://ameliadangood.github.io/meeutate/>.

## Garden

`web/garden/` is the current game: a tree of animated flowers, saved on the phone. The newest flower is the biggest. Older ones shrink and fade a little with each new flower, and leave the tree.

- **Look closer:** tap a flower to see its family. Each flower sits above its two parents, yours and a friend's. Flowers you grew alone are small beads in between. Flowers that have left the tree still show up here, and yours can grow again.
- **Grow alone:** once a day, choose one of three offspring of any of your flowers.
- **Grow with a friend:** send one of your flowers as a link. When your friend opens it, the game picks a target flower, and the two of you take turns growing it on a small tree you share. The flower that matches joins both your trees. An optional nickname travels inside the links, with no accounts or server.

**How a puzzle goes:** the target's outline, petals, color and inside come from two to four flowers across both trees, so it takes both of you, and the right first pick can win in one try. Your friend starts by choosing one of theirs to mate with yours. After that, a turn is one of two things:

- **Mate** the flower your friend put forward with another on the shared tree, keep one of six offspring, and put one forward.
- **Graft** a flower from your own tree, which puts it forward.

The shared tree holds nine flowers, so then you prune one. Any difference you can spot means it isn't a match, except that from seven petals up, two more or fewer is fine. Your own tree doesn't change until you win.

In a puzzle, each of the four traits comes whole from one parent, and about one offspring in five has a surprise in one of them. Growing alone changes a flower a little at a time. Genes are everything a flower could be, and complexity is how much of that has unfolded.

- `web/garden/genes.js`: a flower's genes, and how they change and mix
- `web/garden/rules.js`: how flowers mix in a puzzle, what counts as a match, and how targets are picked
- `web/garden/puzzle.js`: a puzzle's shared tree and turns
- `web/garden/play.js`: the puzzle's screen
- `web/garden/layout.js`: where each flower on the shared tree goes
- `web/garden/state.js`: what a phone remembers, the growing rules, and the link format
- `web/garden/view.js`: draws the tree, a flower's family, and two flowers making another
- `web/garden/flower.js`: draws a flower with WebGL, or plain petals without it
- `web/garden/picture.js`: the pictures you can send or post
- `web/garden/garden.js`: the screens
- `web/garden/sample.js`: made-up trees and friends, for testing

Without a server, every turn is a link to send, and links can be faked. Each phone remembers the puzzle, so a link only carries that turn. "Test: grow again today" skips the daily limit; remove it before real use. `/garden/?test=50` (or 1, 5, 10, 25, 100) opens made-up trees of that size, where you play both sides and can show hints. It never touches the saved tree.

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
