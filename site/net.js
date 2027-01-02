import { maskPostmark } from './challenges/fairground.js'

let loading;
const hiddenChoices = new Set(["conduit", "orbitals", "mirror"]);

function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = new URL("./vendor/peerjs.min.js", import.meta.url);
    script.onload = () => resolve(window.Peer);
    script.onerror = () => {
      loading = undefined;
      reject();
    };
    document.head.append(script);
  });
  return loading;
}

function randomCode() {
  const letters = crypto.getRandomValues(new Uint32Array(4));
  return Array.from(letters, n => String.fromCharCode(65 + n % 26)).join("");
}

// Restore the recipient's own ballot so their on-screen choice stays locked.
function ownBallot(state, masked, locks) {
  return seat => {
    const players = masked.slice();
    players[seat] = state.players[seat];
    const event = locks ? { ...state.event, locked: locks.map((locked, i) => i === seat && locked) } : state.event;
    return { ...state, event, players };
  };
}

// The host has already dealt the round. Until the countdown, send only
// the briefing and public assignments. Echo and several classic games
// store their answers on the party itself, outside the event object.
function briefView({ id, round, leg, phase, voyageId, remaining, readySeats, humans, players, it, event = {} }) {
  const { sentry, sleeper, solo, gardener, carrier, teams } = event;
  const view = {
    id, round, leg, phase, voyageId, remaining, readySeats, humans,
    players: players.map(({ role, partner, sender, drill, crew, flank, slot }) =>
      ({ role, partner, sender, drill, crew, flank, slot })),
    event: { sentry, sleeper, solo, gardener, carrier }
  };
  if (id === "tag") view.it = it;
  if (teams) {
    view.event.phase = event.phase;
    view.event.teams = teams.map(({ seats, owner, next, phase, wave, done }) =>
      ({ seats, owner, next, phase, wave, done }));
  }
  return view;
}

// Keep the simulation seed off the wire from the first board frame. Private
// event data can include later waves' answers even during a public reveal.
function guestView({ seed, ...state }) {
  if (state.phase === "brief") {
    const view = briefView(state);
    return () => view;
  }
  if (state.circuit) {
    const { secret, ...circuit } = state.circuit;
    state.circuit = circuit;
  }
  if (!state.event) return () => state;
  if (state.players.some(p => p.lapses)) {
    state.players = state.players.map(({ lapses, ...player }) => player);
  }
  const { private: plans, ...event } = state.event;
  state.event = event;
  if (state.id === "postmark" && event.phase !== "reveal") {
    return ownBallot(state, state.players.map(maskPostmark));
  }
  if (state.id === "hem") {
    // Only the local wheel draws stitches. Eight full seams can exceed
    // PeerJS's JSON limit even after the game ends, during standings.
    return ownBallot(state, state.players.map(p => ({ ...p, seam: [] })));
  }
  if (state.id === "suds") {
    // A full rink can carry 136 wake points. Compact only the displayed
    // coordinates. Keep the warning timestamps and host collision data exact.
    const coord = n => Math.round(n * 1e5) / 1e5;
    state.players = state.players.map(p => ({
      ...p, trail: p.trail.map(([x, z, time]) => [coord(x), coord(z), time])
    }));
  }
  if (state.id === "spritz" && event.phase !== "reveal") {
    // A locked nozzle would give away a rival's hit before the trial ends.
    return ownBallot(state, state.players.map(p => ({ ...p, aim: { x: 0, z: 0 } })));
  }
  if (state.id === "bluff") delete event.picks;
  if (state.id === "copper") {
    // The opposing shutter is public. Only the striker can see the puck's
    // final aim and whether the shot has been committed before the bell.
    return seat => ({
      ...state,
      event: {
        ...event,
        teams: event.teams.map(team => team.phase === "shoot" && team.seats[0] !== seat
          ? { ...team, aim: team.puck, fired: false, shot: null }
          : team)
      }
    });
  }
  if (event.phase !== "play") return () => state;

  if (state.id === "choir") {
    return ownBallot(state, state.players.map(p => ({ ...p, fans: [] })));
  }
  if (state.id === "luggage") {
    return ownBallot(state, state.players.map(p => ({ ...p, aim: -1 })));
  }
  if (state.id === "nap") {
    // Freeze the clocks at lights-out. Only the recipient's acknowledgement
    // changes until the host reveals everyone's intervals and scores.
    state.remaining = 12;
    event.time = 2;
    event.age = 0;
    state.players = state.players.map(({ lengths, ...p }) => ({ ...p, score: 0 }));
    return ownBallot(state, state.players.map(p => ({ ...p, taps: 0 })));
  }
  if (state.id === "fault") {
    // A visible lock at a battery would identify the pilot's probe.
    return ownBallot(state, state.players.map(p => ({ ...p, near: -1 })), event.locked);
  }
  if (state.id === "census" || state.id === "decoder") {
    const { answer, count, order, streak, ...question } = event;
    state.event = question;
    return ownBallot(state, state.players.map(player => ({
      ...player, choice: -1, value: 0, target: -1
    })));
  }
  const privateChoice = state.id === "freight" || state.id === "gobble";
  if (privateChoice || hiddenChoices.has(state.id)) {
    const masked = state.players.map(({ choice, ...player }) => ({
      ...player, choice: choice === -1 ? -1 : -2
    }));
    if (privateChoice) return ownBallot(state, masked);
    const { answer, points, streak, ...puzzle } = event;
    state.event = puzzle;
    state.players = masked;
  }
  return () => state;
}

export function openRoom({ code = "", onCode, onRoster, onMessage, onClose }) {
  code = code.trim().toUpperCase();
  const host = !code;
  let peer;
  let locked = false;
  let closed = false;
  let attempts = 0;
  const links = new Map();
  const timeout = () => fail("Connection timed out. Try again.");
  const setupTimer = setTimeout(timeout, 15000);

  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(setupTimer);
    window.removeEventListener("pagehide", close);
    for (const [wire, link] of links) {
      clearTimeout(link.setup);
      clearTimeout(link.disconnect);
      if (wire.open) wire.send("left");
    }
    links.clear();
    peer?.destroy();
  }

  function fail(reason) {
    if (closed) return;
    close();
    onClose(reason);
  }

  function send(data) {
    const view = host && data.state && guestView(data.state);
    let sent = false;
    for (const [wire, link] of links) {
      if (link.ready && wire.open) {
        wire.send(view ? { ...data, state: view(link.seat) } : data);
        sent = true;
      }
    }
    return sent;
  }

  function updateRoster() {
    const ready = [...links].filter(([, link]) => link.ready);
    const count = 1 + ready.length;
    ready.forEach(([wire, link], index) => {
      link.seat = index + 1;
      wire.send("roster:" + count + ":" + link.seat);
    });
    if (!closed) onRoster(count, 0);
  }

  function lock() {
    if (!host || closed || locked || ![...links.values()].some(link => link.ready)) return false;
    locked = true;
    for (const [wire, link] of links) {
      if (!link.ready) {
        clearTimeout(link.setup);
        clearTimeout(link.disconnect);
        links.delete(wire);
        if (wire.open) wire.send("started");
        wire.close();
      }
    }
    send("locked");
    return true;
  }

  function attach(wire) {
    if (closed || locked || links.size >= 7) {
      wire.on("error", () => wire.close());
      wire.on("open", () => {
        wire.send(locked ? "started" : "full");
        wire.close();
      });
      return;
    }
    const link = { seat: 0, ready: false };
    links.set(wire, link);
    function departed() {
      if (!links.delete(wire)) return;
      clearTimeout(link.setup);
      clearTimeout(link.disconnect);
      wire.close();
      if (!host || locked) fail(host ? "A player left the room." : "The host closed the room.");
      else if (link.ready) updateRoster();
    }
    link.setup = setTimeout(departed, 15000);
    wire.on("close", departed);
    wire.on("error", departed);
    wire.on("iceStateChanged", state => {
      clearTimeout(link.disconnect);
      if (state === "disconnected") link.disconnect = setTimeout(departed, 4000);
      if (state === "failed" || state === "closed") departed();
    });
    wire.on("open", () => {
      if (host && links.has(wire)) wire.send("welcome");
    });
    wire.on("data", data => {
      if (!links.has(wire)) return;
      if (data === "left") return departed();
      if (!host && data === "full") return fail("Room full. Try another code.");
      if (!host && data === "started") return fail("Game already started. Try another room.");
      if (host && data === "accepted" && !link.ready) {
        clearTimeout(link.setup);
        link.ready = true;
        updateRoster();
      } else if (!host && data === "welcome") {
        wire.send("accepted");
      } else if (!host && typeof data === "string" && /^roster:[2-8]:[1-7]$/.test(data)) {
        const [, count, seat] = data.split(":").map(Number);
        clearTimeout(setupTimer);
        clearTimeout(link.setup);
        link.ready = true;
        onRoster(count, seat);
      } else if (!host && data === "locked") {
        locked = true;
      } else if (link.ready && locked && data && typeof data === "object") {
        onMessage(data, link.seat);
      }
    });
  }
  function connect(Peer) {
    if (closed) return;
    if (host) code = randomCode();
    const address = "game02-party-v20-" + code;
    const current = host ? new Peer(address) : new Peer();
    peer = current;
    current.on("error", error => {
      if (closed || current !== peer) return;
      if (host && error.type === "unavailable-id" && ++attempts < 5) {
        peer = undefined;
        current.destroy();
        connect(Peer);
      } else if (error.type === "peer-unavailable") {
        fail("Room not found. Check the code and try again.");
      } else {
        fail("Could not connect. Try again.");
      }
    });
    current.on("close", () => {
      if (current === peer) fail("Connection closed. Try again.");
    });
    current.on("disconnected", () => {
      if (current === peer && !locked) fail("Connection lost. Try again.");
    });
    if (host) current.on("connection", attach);
    current.on("open", () => {
      if (closed || current !== peer) return;
      if (host) {
        clearTimeout(setupTimer);
        onCode(code);
        if (!closed) updateRoster();
      } else {
        attach(current.connect(address, { reliable: true, serialization: "json" }));
      }
    });
  }

  window.addEventListener("pagehide", close);
  if (!host && !/^[A-Z]{4}$/.test(code)) {
    queueMicrotask(() => fail("Enter a four-letter room code."));
  } else {
    loadPeer().then(connect).catch(() => fail("Could not start multiplayer. Try again."));
  }
  return { send, close, lock };
}
