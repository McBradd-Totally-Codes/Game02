let loading;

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

export function openRoom({ code = "", onCode, onReady, onMessage, onClose }) {
  code = code.trim().toUpperCase();
  const host = !code;
  let peer;
  let wire;
  let ready = false;
  let closed = false;
  let disconnectTimer;
  let attempts = 0;
  const timeout = () => fail("Connection timed out. Try again.");
  let setupTimer = setTimeout(timeout, 15000);

  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(setupTimer);
    clearTimeout(disconnectTimer);
    window.removeEventListener("pagehide", close);
    peer?.destroy();
  }

  function fail(reason) {
    if (closed) return;
    close();
    onClose(reason);
  }

  function send(data) {
    if (closed || !ready || !wire.open) return false;
    wire.send(data);
    return true;
  }

  function attach(connection) {
    if (closed || wire) {
      connection.on("error", () => connection.close());
      connection.on("open", () => {
        connection.send("full");
        connection.close();
      });
      return;
    }

    wire = connection;
    clearTimeout(setupTimer);
    setupTimer = setTimeout(timeout, 15000);
    const departed = () => fail("The other player left the room.");
    wire.on("close", departed);
    wire.on("error", () => fail("Connection lost. Try again."));
    wire.on("iceStateChanged", state => {
      clearTimeout(disconnectTimer);
      if (state === "disconnected") disconnectTimer = setTimeout(departed, 4000);
      if (state === "failed" || state === "closed") departed();
    });
    wire.on("open", () => {
      if (!closed && host) wire.send("welcome");
    });
    // The guest acknowledges its seat before either player sends game data.
    wire.on("data", data => {
      if (closed) return;
      if (ready) {
        if (data && typeof data === "object") onMessage(data);
        return;
      }
      if (!host && data === "full") return fail("Room full. Try another code.");
      if (data !== (host ? "accepted" : "welcome")) return;
      clearTimeout(setupTimer);
      ready = true;
      if (!host) wire.send("accepted");
      if (!closed) onReady();
    });
  }

  function connect(Peer) {
    if (closed) return;
    if (host) code = randomCode();
    const address = "game02-party-v1-" + code;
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
      if (current === peer && !ready) fail("Connection lost. Try again.");
    });
    if (host) current.on("connection", attach);
    current.on("open", () => {
      if (closed || current !== peer) return;
      if (host) {
        clearTimeout(setupTimer);
        onCode(code);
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
  return { send, close };
}
