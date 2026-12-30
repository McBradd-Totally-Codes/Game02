# Chibinauts! Party Patrol

[Play](https://mcbradd.github.io/Game02/) · [Sprint 01](https://github.com/mcbradd/Game02/milestone/1) · [Backlog](https://github.com/mcbradd/Game02/issues)

Cat, Rabbit, Fox and Bear travel between three islands to relight the beacons. Work together to complete the mission while competing for Mission VIP. Play solo with three bots or host a game and share the four-letter code with a friend. They choose Join and enter the code. Two bots fill the remaining seats.

## Missions

Select a mission on the title screen. The host chooses for both players. Choose a drop zone on the board. If both players pick different islands, the captain's initiative roll decides. Roll to move the ship three spaces. In each game, move with WASD or the arrow keys and press Space to dash or jump. For alternating taps, use Space for right and Enter for left. On phones, drag on the left to steer and tap the action buttons.

### Classic

- **Star Scramble** awards one point per gold star. Dash into rivals to bump them away. Collect 68 stars in solo or 46 with a friend.
- **Laser Leap** awards one point per successful jump over the sweeping beam. A hit briefly stuns you. Clear 16 passes in solo or 11 with a friend.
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

Four missions share one board, 11 games and four characters. Campaigns, four-human multiplayer and persistent rewards are outside the sprint.

## Development

Run `python -m http.server 8000 --directory site` and open http://localhost:8000/. Use relative URLs so assets work under /Game02/.

Run `node tests/games.mjs` to check each game and mission with solo and two-player inputs.

With Playwright and Chromium installed, run `node tests/play.mjs http://localhost:8000/` to test multiplayer in desktop and mobile browser contexts. Pass a deployed URL to check that build. Add a mission number after the URL to test Splash (1), Disco (2) or Turbo (3). The default is Classic (0). PeerJS signaling requires internet access.

## Sprint routine

1. Capture ideas and feedback in Issues. Leave unscheduled items outside a milestone.
2. Pick a small sprint goal, add acceptance criteria and assign issues to the milestone. Start with the lowest numbered ready task in the title.
3. Assign yourself one issue and open a draft PR. Link the issue and document how to test it.
4. Check the preview and merge after checks pass. Main publishes site/ to Pages. Confirm the Pages run and test the live behavior before closing the issue.
5. Review the playable build, record what to keep or change in the milestone, then prioritize the next sprint.

Everything committed here is public. Keep unpublished sources outside the repo.
