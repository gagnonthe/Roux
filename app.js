const PUZZLES = [
  { category: "VOYAGE", phrase: "LE GRAND VOYAGE" },
  { category: "NATURE", phrase: "AU BORD DE LA MER" },
  { category: "EXPRESSION", phrase: "APRES LA PLUIE LE BEAU TEMPS" },
  { category: "CUISINE", phrase: "UNE TARTE AUX POMMES" },
  { category: "LOISIRS", phrase: "SOIREE JEUX ENTRE AMIS" },
  { category: "ANIMAUX", phrase: "LE RENARD DES BOIS" },
  { category: "MUSIQUE", phrase: "CHANTER SOUS LA PLUIE" }
];

const WHEEL = [100, 150, 200, 250, 300, 400, 500, "PASSER"];
const VOWELS = new Set(["A", "E", "I", "O", "U", "Y"]);
const ROOM_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const elements = {
  home: document.querySelector("#home"),
  game: document.querySelector("#game"),
  notice: document.querySelector("#notice"),
  createForm: document.querySelector("#create-form"),
  joinForm: document.querySelector("#join-form"),
  playerName: document.querySelector("#player-name"),
  roomInput: document.querySelector("#room-code"),
  leaveButton: document.querySelector("#leave-button"),
  displayRoomCode: document.querySelector("#display-room-code"),
  roomStatus: document.querySelector("#room-status"),
  category: document.querySelector("#category"),
  roundStatus: document.querySelector("#round-status"),
  puzzle: document.querySelector("#puzzle"),
  currentPlayer: document.querySelector("#current-player"),
  lastResult: document.querySelector("#last-result"),
  gameMessage: document.querySelector("#game-message"),
  hostControls: document.querySelector("#host-controls"),
  startButton: document.querySelector("#start-button"),
  restartButton: document.querySelector("#restart-button"),
  hostHint: document.querySelector("#host-hint"),
  playerCount: document.querySelector("#player-count"),
  playersList: document.querySelector("#players-list"),
  controller: document.querySelector("#controller"),
  controllerHint: document.querySelector("#controller-hint"),
  spinButton: document.querySelector("#spin-button"),
  letterForm: document.querySelector("#letter-form"),
  letterInput: document.querySelector("#letter-input"),
  solveForm: document.querySelector("#solve-form"),
  solveInput: document.querySelector("#solve-input")
};

let supabaseClient;
let channel;
let isHost = false;
let localPlayerId;
let gameState;
let joinTimeout;

function normalize(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function showNotice(message) {
  elements.notice.textContent = message;
  elements.notice.hidden = !message;
}

function showError(error) {
  const message = error instanceof Error ? error.message : String(error);
  const notice = `Oups, une erreur est survenue : ${message}`;
  if (elements.game.hidden) {
    showNotice(notice);
  } else {
    elements.gameMessage.textContent = notice;
  }
}

async function getSupabaseClient() {
  const config = window.APP_CONFIG || {};
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    throw new Error("La connexion multijoueur doit d'abord être configurée dans config.js. Consulte le README.");
  }

  if (!supabaseClient) {
    const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2");
    supabaseClient = createClient(config.supabaseUrl, config.supabaseAnonKey);
  }
  return supabaseClient;
}

function makeRoomCode() {
  const values = new Uint32Array(5);
  crypto.getRandomValues(values);
  return Array.from(values, value => ROOM_ALPHABET[value % ROOM_ALPHABET.length]).join("");
}

function makePlayerId() {
  return crypto.randomUUID();
}

function subscribeToRoom(roomCode) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timeout = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error("La connexion à la salle prend trop de temps. Vérifie ta connexion internet."));
    }, 12000);

    channel = supabaseClient.channel(`la-grande-roue-${roomCode}`, {
      config: { broadcast: { self: false } }
    });

    channel
      .on("broadcast", { event: "join" }, ({ payload }) => {
        if (isHost) void handleJoinedPlayer(payload).catch(showError);
      })
      .on("broadcast", { event: "action" }, ({ payload }) => {
        if (isHost) void handleAction(payload).catch(showError);
      })
      .on("broadcast", { event: "state" }, ({ payload }) => {
        if (!isHost && payload?.roomCode === gameState?.roomCode) {
          gameState = payload;
          if (gameState.players?.some(player => player.id === localPlayerId)) {
            window.clearTimeout(joinTimeout);
            joinTimeout = undefined;
          }
          renderGame();
        }
      })
      .subscribe(status => {
        if (status === "SUBSCRIBED" && !settled) {
          settled = true;
          window.clearTimeout(timeout);
          resolve();
        } else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status) && !settled) {
          settled = true;
          window.clearTimeout(timeout);
          reject(new Error(`Connexion à la salle impossible (${status}). Réessaie.`));
        }
      });
  });
}

async function sendEvent(event, payload) {
  if (!channel) throw new Error("Tu n'es pas connecté à une salle.");
  const status = await channel.send({ type: "broadcast", event, payload });
  if (status !== "ok") {
    throw new Error("Le message n'a pas été envoyé. Vérifie ta connexion et réessaie.");
  }
}

async function publishState() {
  await sendEvent("state", gameState);
  renderGame();
}

async function handleJoinedPlayer(payload) {
  if (!payload || typeof payload.id !== "string" || typeof payload.name !== "string") return;
  const name = payload.name.trim().slice(0, 20);
  if (!name) return;

  const existing = gameState.players.find(player => player.id === payload.id);
  if (!existing) {
    gameState.players.push({ id: payload.id, name, score: 0 });
    gameState.message = `${name} a rejoint la partie.`;
  }
  await publishState();
}

function activePlayer() {
  if (!gameState?.players.length || gameState.currentPlayerIndex < 0) return null;
  return gameState.players[gameState.currentPlayerIndex] || null;
}

function nextTurn(message) {
  gameState.spinValue = null;
  gameState.currentPlayerIndex = (gameState.currentPlayerIndex + 1) % gameState.players.length;
  gameState.message = message;
}

function finishRound(player, message) {
  player.score += 1000;
  gameState.status = "finished";
  gameState.spinValue = null;
  gameState.winner = player.id;
  gameState.message = `${player.name} a trouvé la réponse et gagne 1 000 points bonus !`;
  gameState.lastResult = message;
}

async function handleAction(payload) {
  if (!payload || payload.roomCode !== gameState.roomCode || gameState.status !== "playing") return;
  const player = gameState.players.find(item => item.id === payload.playerId);
  if (!player || activePlayer()?.id !== player.id) return;

  if (payload.type === "spin" && gameState.spinValue === null) {
    const result = WHEEL[Math.floor(Math.random() * WHEEL.length)];
    gameState.lastResult = result === "PASSER" ? "La roue indique : PASSER" : `La roue indique ${result} points`;
    if (result === "PASSER") {
      nextTurn(`${player.name} passe son tour.`);
    } else {
      gameState.spinValue = result;
      gameState.lastSpin = result;
      gameState.message = `${player.name}, choisis une lettre ou propose la réponse.`;
    }
    await publishState();
    return;
  }

  if (payload.type === "letter" && gameState.spinValue !== null) {
    const letter = normalize(typeof payload.letter === "string" ? payload.letter : "");
    if (!/^[A-Z]$/.test(letter)) return;
    if (gameState.revealed.includes(letter)) {
      gameState.message = `La lettre ${letter} a déjà été jouée.`;
      await publishState();
      return;
    }

    if (VOWELS.has(letter) && player.score < 250) {
      gameState.message = `${player.name}, il faut 250 points pour acheter une voyelle.`;
      await publishState();
      return;
    }

    if (VOWELS.has(letter)) player.score -= 250;
    const phrase = normalize(gameState.phrase);
    const hits = [...phrase].filter(character => character === letter).length;
    gameState.revealed.push(letter);
    gameState.spinValue = null;

    if (hits > 0) {
      if (!VOWELS.has(letter)) player.score += gameState.lastSpin * hits;
      gameState.lastResult = `${letter} apparaît ${hits} fois.`;
      const unrevealed = [...phrase].some(character => /[A-Z]/.test(character) && !gameState.revealed.includes(character));
      if (!unrevealed) {
        finishRound(player, `${player.name} a dévoilé toute la phrase !`);
      } else {
        gameState.message = `${player.name}, bonne lettre ! Tu peux tourner à nouveau ou proposer la réponse.`;
      }
    } else {
      gameState.lastResult = `La lettre ${letter} n'y est pas.`;
      nextTurn("");
      gameState.message = `Au tour de ${activePlayer()?.name || "joueur suivant"}.`;
    }
    await publishState();
    return;
  }

  if (payload.type === "solve") {
    const guess = normalize(typeof payload.guess === "string" ? payload.guess : "");
    if (guess && guess === normalize(gameState.phrase)) {
      finishRound(player, `${player.name} a trouvé la phrase !`);
    } else {
      gameState.lastResult = "Ce n'est pas la bonne réponse.";
      nextTurn("");
      gameState.message = `Au tour de ${activePlayer()?.name || "joueur suivant"}.`;
    }
    await publishState();
  }
}

function renderPuzzle() {
  elements.puzzle.replaceChildren();
  if (!gameState?.phrase) {
    elements.puzzle.textContent = "La phrase mystère apparaîtra ici.";
    return;
  }

  for (const word of gameState.phrase.split(" ")) {
    const wordElement = document.createElement("span");
    wordElement.className = "puzzle-word";
    for (const character of word) {
      const tile = document.createElement("span");
      const visible = gameState.revealed.includes(normalize(character));
      tile.className = `puzzle-tile${visible ? "" : " hidden-letter"}`;
      tile.textContent = visible ? character : "•";
      wordElement.append(tile);
    }
    elements.puzzle.append(wordElement);
  }
}

function renderPlayers() {
  elements.playersList.replaceChildren();
  for (const [index, player] of (gameState?.players || []).entries()) {
    const item = document.createElement("li");
    if (gameState.status === "playing" && index === gameState.currentPlayerIndex) {
      item.classList.add("is-current");
    }
    const name = document.createElement("span");
    name.textContent = player.name;
    const score = document.createElement("span");
    score.className = "score";
    score.textContent = `${player.score} pts`;
    item.append(name, score);
    elements.playersList.append(item);
  }
  elements.playerCount.textContent = String(gameState?.players.length || 0);
}

function renderGame() {
  if (!gameState) return;
  elements.home.hidden = true;
  elements.game.hidden = false;
  elements.displayRoomCode.textContent = gameState.roomCode;
  elements.category.textContent = gameState.category || "À VENIR";
  elements.roundStatus.textContent = gameState.status === "lobby"
    ? "Salle ouverte"
    : gameState.status === "playing" ? "Partie en cours" : "Partie terminée";
  elements.roomStatus.textContent = gameState.status === "lobby"
    ? `${gameState.players.length} joueur${gameState.players.length === 1 ? "" : "s"} connecté${gameState.players.length === 1 ? "" : "s"}`
    : gameState.status === "playing" ? "À vos téléphones !" : "Bien joué !";
  elements.currentPlayer.textContent = gameState.status === "lobby"
    ? "En attente…"
    : gameState.status === "finished" ? gameState.players.find(player => player.id === gameState.winner)?.name || "Partie terminée"
      : activePlayer()?.name || "En attente…";
  elements.lastResult.textContent = gameState.lastResult || "Les joueurs apparaîtront ici.";
  elements.gameMessage.textContent = gameState.message || "";
  elements.hostControls.hidden = !isHost;
  elements.startButton.hidden = gameState.status !== "lobby";
  elements.startButton.disabled = gameState.players.length === 0;
  elements.restartButton.hidden = gameState.status !== "finished";
  elements.hostHint.textContent = gameState.status === "lobby"
    ? "Les joueurs rejoignent avec le code ci-dessus."
    : gameState.status === "finished" ? "Lancez une nouvelle manche quand vous êtes prêts."
      : "Le plateau est affiché sur cet écran.";

  elements.controller.hidden = isHost;
  if (!isHost) renderController();
  renderPuzzle();
  renderPlayers();
}

function renderController() {
  const player = gameState.players.find(item => item.id === localPlayerId);
  const isCurrent = player && activePlayer()?.id === localPlayerId;
  const playing = gameState.status === "playing";
  const canSpin = playing && isCurrent && gameState.spinValue === null;
  const canGuess = playing && isCurrent && gameState.spinValue !== null;

  elements.controllerHint.textContent = !player
    ? "Tu as rejoint cette salle."
    : !playing ? gameState.status === "finished" ? "La manche est terminée." : "En attente du début de la partie."
      : isCurrent ? gameState.spinValue === null
        ? `C'est ton tour${player.score ? ` — ${player.score} points` : ""} !`
        : `${gameState.lastSpin} points par consonne trouvée.`
        : `Au tour de ${activePlayer()?.name || "un autre joueur"}.`;
  elements.spinButton.hidden = !canSpin;
  elements.spinButton.disabled = !canSpin;
  elements.letterForm.hidden = !canGuess;
  elements.solveForm.hidden = !playing || !isCurrent;
}

async function handleCreate(event) {
  event.preventDefault();
  showNotice("");
  try {
    await getSupabaseClient();
    isHost = true;
    localPlayerId = null;
    const roomCode = makeRoomCode();
    gameState = {
      roomCode,
      players: [],
      status: "lobby",
      currentPlayerIndex: -1,
      phrase: "",
      category: "",
      revealed: [],
      spinValue: null,
      lastSpin: 0,
      lastResult: "",
      message: "Partage le code avec les joueurs."
    };
    await subscribeToRoom(roomCode);
    renderGame();
  } catch (error) {
    isHost = false;
    gameState = null;
    showError(error);
  }
}

async function handleJoin(event) {
  event.preventDefault();
  showNotice("");
  const name = elements.playerName.value.trim().slice(0, 20);
  const roomCode = elements.roomInput.value.trim().toUpperCase();
  if (!name || !/^[A-HJ-NP-Z2-9]{5}$/.test(roomCode)) {
    showNotice("Entre un prénom et un code de salle valide (5 caractères).");
    return;
  }

  try {
    await getSupabaseClient();
    isHost = false;
    localPlayerId = makePlayerId();
    gameState = {
      roomCode,
      players: [],
      status: "lobby",
      currentPlayerIndex: -1,
      phrase: "",
      category: "",
      revealed: [],
      spinValue: null,
      lastSpin: 0,
      lastResult: "",
      message: "Connexion à la salle…"
    };
    await subscribeToRoom(roomCode);
    renderGame();
    await sendEvent("join", { id: localPlayerId, name });
    joinTimeout = window.setTimeout(() => {
      if (!gameState || gameState.roomCode !== roomCode) return;
      if (!gameState.players.some(player => player.id === localPlayerId)) {
        gameState.message = "Aucun grand écran ne répond. Vérifie le code de la salle.";
        renderGame();
        elements.roomStatus.textContent = "Salle introuvable";
      }
    }, 8000);
  } catch (error) {
    isHost = false;
    gameState = null;
    showError(error);
  }
}

async function startGame() {
  if (!isHost || !gameState.players.length) return;
  const puzzle = PUZZLES[Math.floor(Math.random() * PUZZLES.length)];
  gameState.status = "playing";
  gameState.phrase = puzzle.phrase.toUpperCase();
  gameState.category = puzzle.category;
  gameState.revealed = [];
  gameState.spinValue = null;
  gameState.lastSpin = 0;
  gameState.currentPlayerIndex = 0;
  gameState.lastResult = "";
  gameState.message = `${activePlayer().name} commence !`;
  await publishState();
}

async function restartGame() {
  if (!isHost || gameState.status !== "finished") return;
  gameState.players = gameState.players.map(player => ({ ...player, score: 0 }));
  gameState.status = "lobby";
  gameState.phrase = "";
  gameState.category = "";
  gameState.revealed = [];
  gameState.currentPlayerIndex = -1;
  gameState.lastResult = "";
  gameState.message = "Nouvelle manche prête. Les scores ont été remis à zéro.";
  await publishState();
}

async function leaveRoom() {
  window.clearTimeout(joinTimeout);
  joinTimeout = undefined;
  if (channel && supabaseClient) {
    await supabaseClient.removeChannel(channel);
  }
  channel = null;
  gameState = null;
  isHost = false;
  localPlayerId = null;
  elements.game.hidden = true;
  elements.home.hidden = false;
  showNotice("");
}

elements.createForm.addEventListener("submit", event => {
  void handleCreate(event);
});
elements.joinForm.addEventListener("submit", event => {
  void handleJoin(event);
});
elements.startButton.addEventListener("click", () => {
  void startGame().catch(showError);
});
elements.restartButton.addEventListener("click", () => {
  void restartGame().catch(showError);
});
elements.leaveButton.addEventListener("click", () => {
  void leaveRoom().catch(showError);
});
elements.spinButton.addEventListener("click", () => {
  void sendEvent("action", { type: "spin", roomCode: gameState.roomCode, playerId: localPlayerId }).catch(showError);
});
elements.letterForm.addEventListener("submit", event => {
  event.preventDefault();
  const letter = elements.letterInput.value.trim();
  if (!letter) return;
  void sendEvent("action", { type: "letter", letter, roomCode: gameState.roomCode, playerId: localPlayerId })
    .then(() => { elements.letterInput.value = ""; })
    .catch(showError);
});
elements.solveForm.addEventListener("submit", event => {
  event.preventDefault();
  const guess = elements.solveInput.value.trim();
  if (!guess) return;
  void sendEvent("action", { type: "solve", guess, roomCode: gameState.roomCode, playerId: localPlayerId })
    .then(() => { elements.solveInput.value = ""; })
    .catch(showError);
});

elements.roomInput.addEventListener("input", () => {
  elements.roomInput.value = elements.roomInput.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "");
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .catch(error => console.error("Échec du service worker :", error));
  });
}

if (!window.APP_CONFIG?.supabaseUrl || !window.APP_CONFIG?.supabaseAnonKey) {
  showNotice("Pour activer le multijoueur, configure Supabase dans config.js. Les étapes sont dans le README.");
}
