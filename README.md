# Chibinauts! Party Patrol

[Play](https://mcbradd-totally-codes.github.io/Game02/) · [Sprint 07](https://github.com/McBradd-Totally-Codes/Game02/milestone/7) · [Backlog](https://github.com/McBradd-Totally-Codes/Game02/issues)

Explore one planet with up to eight people. Roll your own die, choose a path at each fork and play a different minigame after every turn. Work together to fuel the rocket while racing for Mission VIP.

- **Play solo** with three bots.
- **Same device** lets two people share one keyboard. Bots play the other two characters.
- **Host** an online room and share its four-letter code with up to seven friends. Each friend chooses **Join** on their own device and enters the code. The host can press **Start** once the first guest joins. Wait for everyone you invited before starting because the room locks when the mission begins.

Bots bring smaller groups up to four characters. Cat, Rabbit, Fox and Bear make up the first four seats. Frog, Panda, Wolf and Koala join as players five through eight arrive. After all 17 games, everyone can choose **Rematch** to play again in the same room. If someone leaves during a mission, host a new room.

## Practice

Choose **Practice** from the main menu and select any minigame to see its rules, scoring and controls. Choose **Play** for a 14-second round against three bots. Practice skips the board and keeps scores separate from your voyage. After the round, choose **Replay** to try again or **Practice** to return to the guide.

## How to play

Everyone starts by choosing a drop zone. **A · Palm Bay** leads to a longer path with more fuel. **B · Reef Cut** takes a shortcut with a risk of sliding back. The crew uncovers the map as it travels.

Use the controls shown on screen. In solo, practice and online play, the hints follow the input you use. Choose **Same device** for two players sharing a keyboard.

| Input | Drop or fork | Roll | Move or steer | Primary action | Alternate action |
| --- | --- | --- | --- | --- | --- |
| Keyboard | A / B or 1 / 2 | Space | WASD or arrows | Space | Enter |
| Same device P1 (Cat) | A / B or 1 / 2 | Space | WASD | Space | F |
| Same device P2 (Rabbit) | 8 / 9 | Enter | Arrows | Enter | Shift |
| Mouse | Click a route | Click Roll | Point to move or steer | Left click | Right click |
| Touch | Tap a route | Tap Roll | Drag on the left | Right button | Left button |
| Gamepad | A / B | A | Left stick or D-pad | A | B |

On a keyboard, use the arrows or Tab to navigate menus, Enter to select and Esc to go back. On a gamepad, use the left stick or D-pad, A to select and B to go back. To enter a room code with a gamepad, move up or down to change a letter, left or right to move between letters and press A to join.

Roll one to six spaces each turn. Everyone moves together. At a fork, check your remaining steps and choose a route. The buttons forecast known landings. Others wait while you decide.

Solo and shared-keyboard games wait for your board decisions. Online, the game picks a drop zone or route for you after eight seconds and rolls for you after five seconds.

### Launch the rocket

By the end of turn 17, get at least one pilot to the rocket and fill the team tank. The crew needs 31 fuel for one to four human players, plus three per extra person. Reach each minigame's team target for two fuel.

- Land on a **lightning bolt** for one fuel.
- Land on a **star** for one VIP point. The first pilot to reach that star as a final landing this turn claims it. Higher initiative breaks simultaneous arrivals. Equal rolls use rotating seat priority.
- Land on **green arrows** to jump ahead. A **red cross** sends you back.
- Pass the **rocket** to complete a lap and earn three VIP points.

### Win Mission VIP

All 17 minigames appear once in shuffled order. Each lasts 14 seconds. You earn one VIP point for every rival you outscore. Tied players get the same points. Everyone tied for the highest positive score gets an extra step on the next roll. The highest total across the board and minigames earns Mission VIP. Tied leaders share the award and wear a badge on the next voyage.

Follow the prompts to alternate actions in Balloon Blast and Moon Groove. In Echo Code, the same symbol can appear twice in a row. Orbit Rally and Star Sketch move automatically. Steer toward the highlighted target. On a shared keyboard, cyan marks Cat's next target, coral marks Rabbit's and gold means both are aiming for the same spot.

## Minigames

- **Star Scramble** awards one point per gold star. Dash into rivals to bump them away. The team target scales with the number of human players.
- **Laser Leap** awards one point per successful jump over the sweeping beam. A hit briefly stuns you.
- **Bumper Bash** awards one point per rival you knock off the shrinking platform. Falling on your own costs one point, down to zero. You respawn after a short delay. Score one knockout as a team.
- **Reef Rush** lets you swim up to a fish and tap to catch it.
- **Signal Sprint** rewards quick taps under a green signal. Stop on red to avoid a penalty.
- **Balloon Blast** rewards alternating taps. Inflate the biggest balloon.
- **Comet Tag** lets the chasing player tag a nearby rival with a tap. The tagged player becomes the chaser.
- **Hurdle Hop** gives each pilot a lane. Tap to jump over the approaching hurdles.
- **Moon Groove** asks you to alternate taps as the beat lands.
- **Orbit Rally** moves your cart automatically. Steer through the highlighted gates in order.
- **Star Sketch** lets you steer a moving pencil through each point of a star.
- **Solar Shelter** awards one point per flash you survive inside either shield. Dash to safety before the flash.
- **Fuel Relay** lets you load a cell at the center and drop it at any outer dock. Tap once at each stop to earn one point per delivery.
- **Echo Code** shows a sequence of suns and moons. Once it disappears, enter the sequence in order. Use the primary action for Sun and the alternate for Moon. Each correct symbol earns one point. A wrong answer advances to the next symbol.
- **Meteor Shuffle** awards one point per wave you survive. Dash clear of the red circles before impact.
- **Power Lock** asks you to tap as the needle crosses the bullseye for two points. The outer band earns one point.
- **Color Circuit** lets you paint pads by walking over them. Use Pulse to claim nearby pads. Every two seconds, earn one point per pad in your color.

## Try it out

Choose **Practice** and select Echo Code. Read the rules, then switch from mouse to keyboard and check that the controls change. Play a round and compare your score with the number of symbols you entered correctly. Choose **Replay** and check that the scores reset.

Start solo and choose Palm Bay. Roll, watch your pilot move, then play the first minigame. Check your points and the team's fuel on the standings screen. Confirm the next turn starts from your last landing. Try the same sequence on a phone.

To test a shared keyboard, choose **Same device**. Press A for Cat and 9 for Rabbit. Check that they land at different drop zones. Press Space and Enter to roll their dice separately. When a pilot reaches a fork, choose a path with that pilot's keys.

To test a full room, invite seven guests. Wait for **8/8 players** before starting. Check eight independent rolls, play all 17 games and compare the final fuel and VIP standings across devices. Choose **Rematch** on all eight devices and confirm everyone returns to the drop zones together.

## Development

Run `python -m http.server 8000 --directory site` and open http://localhost:8000/. Use relative URLs so assets work under /Game02/.

Run `node tests/games.mjs` to simulate crew sizes, routes, timeouts, bot fill and voyage progress.

Run `node tests/extras.mjs` to check the six new minigames.

With Playwright and Chromium installed, run `node tests/inputs.mjs http://localhost:8000/` to check practice, input switching and layout on desktop, phone and tablet, including an emulated gamepad.

Run `node tests/play.mjs http://localhost:8000/` to test multiplayer in desktop and mobile browser contexts. Pass a deployed URL to check that build.

Run `node tests/crew.mjs http://localhost:8000/ 8` to test a full online mission and rematch with eight browser players. Omit the final number for four players. PeerJS signaling requires internet access.

## Sprint routine

1. Capture ideas and feedback in Issues. Leave unscheduled items outside a milestone.
2. Pick a small sprint goal, add acceptance criteria and assign issues to the milestone. Start with the lowest numbered ready task in the title.
3. Assign yourself one issue and open a draft PR. Link the issue and document how to test it.
4. Check the preview and merge after checks pass. Main publishes site/ to Pages. Confirm the Pages run and test the live behavior before closing the issue.
5. Review the playable build, record what to keep or change in the milestone, then prioritize the next sprint.

Everything committed here is public. Keep unpublished sources outside the repo.
