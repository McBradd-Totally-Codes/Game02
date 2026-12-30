# Chibinauts! Party Patrol

[Play](https://mcbradd-totally-codes.github.io/Game02/) · [Sprint 03](https://github.com/McBradd-Totally-Codes/Game02/milestone/3) · [Backlog](https://github.com/McBradd-Totally-Codes/Game02/issues)

Cat, Rabbit, Fox and Bear travel between three islands to relight the beacons. Work together to complete the mission while competing for Mission VIP. Choose one of four missions on the title screen.

- **Play solo** with three bots.
- **Same device** lets two people share one keyboard. Bots play the other two characters.
- **Host** an online room and share its four-letter code with up to three friends. They choose **Join** and enter the code. The host picks the mission and presses **Start** once everyone has joined. Bots fill any vacant seats. If someone leaves during a mission, create a new room to play again.

## How to play

Pick an island with the buttons or number keys 1 to 3. Online, the most votes win. Among tied routes, the highest initiative roll from a voter for those routes decides. Equal rolls use seat order, with first priority rotating each leg. After eight seconds the game counts the votes received. If nobody votes, the ship heads to the first unvisited island. Players sharing a keyboard choose a route together.

Anyone can press **Roll** or Space to move the ship one to three spaces. An automatic roll follows five seconds of inactivity. Reach the third space to start the game.

| Mode | Move or steer | Primary action | Alternate action |
| --- | --- | --- | --- |
| Solo or online | WASD or arrows | Space | Enter |
| Same device P1 (Cat) | WASD | Space | F |
| Same device P2 (Rabbit) | Arrows | Enter | Shift |
| Phone | Drag on the left | Right button | Left button |

Follow the prompts to alternate actions in Balloon Blast and Moon Groove. Orbit Rally and Star Sketch move automatically. Steer toward the highlighted target. On a shared keyboard, cyan marks Cat's next target, coral marks Rabbit's and gold means both are aiming for the same spot.

## Missions

### Classic

- **Star Scramble** awards one point per gold star. Dash into rivals to bump them away. The team target scales with the number of human players.
- **Laser Leap** awards one point per successful jump over the sweeping beam. A hit briefly stuns you.
- **Bumper Bash** awards one point per rival you knock off the shrinking platform. Falling on your own costs one point, down to zero. You respawn after a short delay. Score one knockout as a team.

### Splash

- **Reef Rush** lets you swim up to a fish and tap to catch it.
- **Signal Sprint** rewards quick taps under a green signal. Stop on red to avoid a penalty.
- **Balloon Blast** rewards alternating taps. Inflate the biggest balloon.

### Disco

- **Comet Tag** lets the chasing player tag a nearby rival with a tap. The tagged player becomes the chaser.
- **Hurdle Hop** sends hurdles down four lanes. Tap to jump over each one.
- **Moon Groove** asks you to alternate taps as the beat lands.

### Turbo

- **Orbit Rally** moves your cart automatically. Steer through the highlighted gates in order.
- **Star Sketch** lets you steer a moving pencil through each point of a star.
- **Bumper Bash** returns for a showdown on the shrinking platform.

Each game lasts 14 seconds. Meeting the team target lights its beacon. Finish first for three VIP points, second for two, third for one or fourth for zero. Tied players get the same points. The highest total earns Mission VIP. Tied leaders share the award and wear a badge on the next mission.

For a 30-second test, start solo, pick Star Scramble and roll until you land. Steer toward a star and dash past a rival. Watch the score rise and try to light the beacon. Check the standings and pick your next island. Finish the mission and retry on both desktop and phone.

To test shared play, choose **Splash** and **Same device**, press 3 and roll to Balloon Blast. Alternate Space and F for Cat while Rabbit alternates Enter and Shift. Each balloon should grow independently.

## Development

Run `python -m http.server 8000 --directory site` and open http://localhost:8000/. Use relative URLs so assets work under /Game02/.

Run `node tests/games.mjs` to simulate all four crew sizes, voting, timeouts, bot fill and mission progress.

With Playwright and Chromium installed, run `node tests/play.mjs http://localhost:8000/` to test multiplayer in desktop and mobile browser contexts. Pass a deployed URL to check that build. Add a mission number after the URL to test Splash (1), Disco (2) or Turbo (3). The default is Classic (0). Run `node tests/crew.mjs http://localhost:8000/` to exercise an online mission with four humans across desktop and touch contexts. PeerJS signaling requires internet access.

## Sprint routine

1. Capture ideas and feedback in Issues. Leave unscheduled items outside a milestone.
2. Pick a small sprint goal, add acceptance criteria and assign issues to the milestone. Start with the lowest numbered ready task in the title.
3. Assign yourself one issue and open a draft PR. Link the issue and document how to test it.
4. Check the preview and merge after checks pass. Main publishes site/ to Pages. Confirm the Pages run and test the live behavior before closing the issue.
5. Review the playable build, record what to keep or change in the milestone, then prioritize the next sprint.

Everything committed here is public. Keep unpublished sources outside the repo.
