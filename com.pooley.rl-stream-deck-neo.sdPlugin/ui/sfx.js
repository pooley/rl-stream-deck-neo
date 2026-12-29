const TEXTS = {
  en: {
    folder: "Folder of sounds for this key",
    pick: "Pick a sound…",
    pickHelp: "Pick any sound of the folder, or paste the path of the folder. Each press plays one at random.",
    offImage: "Image at rest (optional)",
    onImage: "Image while the sound plays (optional)",
    pickImage: "Choose…",
    imageHelp: "SVG, PNG or JPEG. Leave the icons of the key unchanged in the app, or they hide these. The label is the title of the key, above.",
    source: "Media source in OBS",
    address: "OBS WebSocket address",
    password: "OBS WebSocket password",
    shared: "These three settings are shared by all the SFX keys, and stay out of the profiles you export.",
    lastPress: "Last press: ",
    played: "sound played",
    test: "Test the connection",
    testing: "Testing…",
    ready: (sounds) => `OBS and the source are ready. Sounds in the folder: ${sounds}.`,
    problems: {
      "no-folder": "No folder chosen.",
      "bad-folder": "This folder cannot be read.",
      "empty-folder": "No sound in this folder.",
      "bad-address": "The OBS address must start with ws:// or wss://",
      unreachable: "No answer from OBS. Is it open, with its WebSocket server enabled?",
      password: "OBS refused the password.",
      "no-source": "OBS has no source with this name.",
      "not-in-scene": "The source is not in the current scene of OBS.",
      "not-media": "This source is not a media source. Add one in OBS, then enter its name here.",
      refused: "OBS refused the request.",
    },
  },
  fr: {
    folder: "Dossier de sons de cette touche",
    pick: "Choisir un son…",
    pickHelp: "Choisis n’importe quel son du dossier, ou colle le chemin du dossier. Chaque appui en joue un au hasard.",
    offImage: "Image au repos (facultatif)",
    onImage: "Image pendant le son (facultatif)",
    pickImage: "Choisir…",
    imageHelp: "SVG, PNG ou JPEG. Ne choisis pas d’icône dans l’application : elle cacherait celle-ci. Le libellé est le titre de la touche, plus haut.",
    source: "Source multimédia dans OBS",
    address: "Adresse WebSocket d’OBS",
    password: "Mot de passe WebSocket d’OBS",
    shared: "Ces trois réglages sont communs à toutes les touches SFX, et absents des profils que tu exportes.",
    lastPress: "Dernier appui : ",
    played: "son joué",
    test: "Tester la connexion",
    testing: "Test en cours…",
    ready: (sounds) => `OBS et la source sont prêts. Sons dans le dossier : ${sounds}.`,
    problems: {
      "no-folder": "Aucun dossier choisi.",
      "bad-folder": "Ce dossier est illisible.",
      "empty-folder": "Aucun son dans ce dossier.",
      "bad-address": "L’adresse d’OBS doit commencer par ws:// ou wss://",
      unreachable: "Aucune réponse d’OBS. Est-il ouvert, avec son serveur WebSocket activé ?",
      password: "OBS refuse le mot de passe.",
      "no-source": "Aucune source de ce nom dans OBS.",
      "not-in-scene": "La source n’est pas dans la scène en cours d’OBS.",
      "not-media": "Cette source n’est pas une source multimédia. Ajoutes-en une dans OBS, puis donne son nom ici.",
      refused: "Demande refusée par OBS.",
    },
  },
};

const $ = (id) => document.getElementById(id);
const KEY_FIELDS = ["folder", "offImage", "onImage"];
const OBS_FIELDS = ["source", "address", "password"];
let text = TEXTS.en;

function showTest(message, failed = false) {
  $("testResult").textContent = message;
  $("testResult").hidden = false;
  $("testResult").classList.toggle("warning", failed);
}

/** Called by the Stream Deck app when the panel opens. */
window.connectElgatoStreamDeckSocket = (port, uuid, registerEvent, info, actionInfo) => {
  const { language } = JSON.parse(info).application;
  const { action, payload } = JSON.parse(actionInfo);
  text = TEXTS[language] ?? TEXTS.en;
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll("[data-text]")) {
    element.textContent = text[element.dataset.text];
  }
  for (const id of KEY_FIELDS) $(id).value = payload.settings[id] ?? "";

  const socket = new WebSocket(`ws://127.0.0.1:${port}`);
  const send = (message) => socket.send(JSON.stringify({ context: uuid, ...message }));
  // Global settings also hold those of the MMR action: they are written back untouched.
  let shared = null;

  const saveKey = () => {
    const settings = {};
    for (const id of KEY_FIELDS) {
      const value = $(id).value.trim();
      if (value) settings[id] = value;
    }
    send({ event: "setSettings", action, payload: settings });
  };
  const readObs = () => {
    const obs = {};
    for (const id of OBS_FIELDS) {
      const value = id === "password" ? $(id).value : $(id).value.trim();
      if (value) obs[id] = value;
    }
    return obs;
  };
  const saveObs = () => {
    if (!shared) return;
    shared = { ...shared, obs: readObs() };
    send({ event: "setGlobalSettings", payload: shared });
  };

  socket.addEventListener("open", () => {
    socket.send(JSON.stringify({ event: registerEvent, uuid }));
    send({ event: "getGlobalSettings" });
  });
  socket.addEventListener("message", ({ data }) => {
    const { event, payload } = JSON.parse(data);
    if (event === "didReceiveGlobalSettings") {
      shared = payload.settings;
      for (const id of OBS_FIELDS) $(id).value = shared.obs?.[id] ?? "";
    } else if (event === "sendToPropertyInspector" && payload.type === "outcome") {
      $("outcome").textContent = text.lastPress + (payload.problem ? text.problems[payload.problem] : text.played);
      $("outcome").classList.toggle("warning", Boolean(payload.problem));
    } else if (event === "sendToPropertyInspector" && payload.type === "test") {
      const { ok, sounds, reason } = payload.result;
      $("test").disabled = false;
      showTest(ok ? text.ready(sounds) : text.problems[reason], !ok);
    }
  });
  for (const id of KEY_FIELDS) $(id).addEventListener("change", saveKey);
  for (const id of OBS_FIELDS) $(id).addEventListener("change", saveObs);
  $("test").addEventListener("click", () => {
    $("test").disabled = true;
    showTest(text.testing);
    send({ event: "sendToPlugin", action, payload: { type: "test-obs", obs: readObs(), folder: $("folder").value.trim() } });
  });
  $("soundFile").addEventListener("change", ({ target }) => {
    // Stream Deck gives the full path of the file, URL-encoded, after the usual fake prefix.
    const path = decodeURIComponent(target.value.replace(/^C:\\fakepath\\/i, ""));
    const folder = path.replace(/[\\/][^\\/]*$/, "");
    target.value = "";
    if (!folder || folder === path) return;
    $("folder").value = folder;
    saveKey();
  });
};
