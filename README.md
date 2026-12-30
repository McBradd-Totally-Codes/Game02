# Game02

[Game site](https://mcbradd.github.io/Game02/) · [Sprint 01](https://github.com/mcbradd/Game02/milestone/1) · [Backlog](https://github.com/mcbradd/Game02/issues)

Race to deliver a newspaper to the red mailbox in 30 seconds. P1 wears cyan and P2 wears coral. Play solo against a bot or choose Host and share the four-letter code with a friend. They choose Join and enter the code.

## First playable (#3)

- Hold right to run and jump over pits using the keyboard or touch controls.
- Type SPRING to launch a rider, BRIDGE to fill the next pit or ROCKET to dash. Watch the course change and use either player's tools.
- Reach the mailbox first to win. Check the result when your rival wins or time runs out, then retry on desktop and phone.

For a 30-second test, start solo, run right, jump the first pit and type BRIDGE before the next one. Race the bot to the mailbox, then retry and let the clock run down.

This sprint covers one course and one delivery. Additional levels, custom characters and persistent rankings are out of scope.

## Development

Run `python -m http.server 8000 --directory site` and open http://localhost:8000/. Replace the placeholder in site/ with the browser build. Use relative URLs so assets work under /Game02/.

## Sprint routine

1. Capture ideas and feedback in Issues. Leave unscheduled items outside a milestone.
2. Pick a small sprint goal, add acceptance criteria and assign issues to the milestone. Start with the lowest numbered ready task in the title.
3. Assign yourself one issue and open a draft PR. Link the issue and document how to test it.
4. Check the preview and merge after checks pass. Main publishes site/ to Pages. Confirm the Pages run and test the live behavior before closing the issue.
5. Review the playable build, record what to keep or change in the milestone, then prioritize the next sprint.

Everything committed here is public. Keep unpublished sources outside the repo.
