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
    played: "Last press: sound played",
    problems: {
      "no-folder": "Last press: no folder chosen.",
      "bad-folder": "Last press: this folder cannot be read.",
      "empty-folder": "Last press: no sound in this folder.",
      "bad-address": "Last press: the OBS address must start with ws:// or wss://",
      unreachable: "Last press: no answer from OBS. Is it open, with its WebSocket server enabled?",
      password: "Last press: OBS refused the password.",
      "no-source": "Last press: OBS has no source with this name.",
      "not-in-scene": "Last press: the source is not in the current scene of OBS.",
      refused: "Last press: OBS refused. Is this source a media source?",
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
    played: "Dernier appui : son joué",
    problems: {
      "no-folder": "Dernier appui : aucun dossier choisi.",
      "bad-folder": "Dernier appui : ce dossier est illisible.",
      "empty-folder": "Dernier appui : aucun son dans ce dossier.",
      "bad-address": "Dernier appui : l’adresse d’OBS doit commencer par ws:// ou wss://",
      unreachable: "Dernier appui : aucune réponse d’OBS. Est-il ouvert, avec son serveur WebSocket activé ?",
      password: "Dernier appui : OBS refuse le mot de passe.",
      "no-source": "Dernier appui : aucune source de ce nom dans OBS.",
      "not-in-scene": "Dernier appui : la source n’est pas dans la scène en cours d’OBS.",
      refused: "Dernier appui : refusé par OBS. Est-ce bien une source multimédia ?",
    },
  },
};

const $ = (id) => document.getElementById(id);
const KEY_FIELDS = ["folder", "offImage", "onImage"];
const OBS_FIELDS = ["source", "address", "password"];
let text = TEXTS.en;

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
  const saveObs = () => {
    if (!shared) return;
    const obs = {};
    for (const id of OBS_FIELDS) {
      const value = id === "password" ? $(id).value : $(id).value.trim();
      if (value) obs[id] = value;
    }
    shared = { ...shared, obs };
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
      $("outcome").textContent = payload.problem ? text.problems[payload.problem] : text.played;
      $("outcome").classList.toggle("warning", Boolean(payload.problem));
    }
  });
  for (const id of KEY_FIELDS) $(id).addEventListener("change", saveKey);
  for (const id of OBS_FIELDS) $(id).addEventListener("change", saveObs);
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
