const TEXTS = {
  en: {
    address: "Address of the server that controls the microphone",
    help: "The key reads the state there every second, and switches the microphone when you press it. NO MIC: no microphone, or no answer.",
    openImage: "Image when on (optional)",
    mutedImage: "Image when muted (optional)",
    unknownImage: "Image without a microphone (optional)",
    pickImage: "Choose…",
    imageHelp: "SVG, PNG or JPEG. Your images replace the animations and the names written on the key: use its title, above, for your own label. Leave the icons of the key unchanged in the app, or they hide these.",
    noSecret: "This address is part of the profiles you export: do not put a password or a token in it.",
    muted: "Last press: microphone muted",
    open: "Last press: microphone on",
    reasons: {
      "bad-address": "Last press: the address must start with http:// or https://",
      unreachable: "Last press: no answer from this address.",
      refused: "Last press: the microphone did not change",
      "bad-answer": "Last press: the answer does not give the state of the microphone.",
    },
  },
  fr: {
    address: "Adresse du serveur qui commande le micro",
    help: "La touche y lit l’état chaque seconde, et inverse le micro quand tu appuies. NO MIC : micro absent, ou aucune réponse.",
    openImage: "Image quand le micro est actif (facultatif)",
    mutedImage: "Image quand le micro est coupé (facultatif)",
    unknownImage: "Image sans micro (facultatif)",
    pickImage: "Choisir…",
    imageHelp: "SVG, PNG ou JPEG. Tes images remplacent les animations et les noms écrits sur la touche : pour ton propre libellé, utilise son titre, plus haut. Ne choisis pas d’icône dans l’application : elle cacherait celle-ci.",
    noSecret: "Cette adresse fait partie des profils que tu exportes : n’y mets ni mot de passe ni jeton.",
    muted: "Dernier appui : micro coupé",
    open: "Dernier appui : micro actif",
    reasons: {
      "bad-address": "Dernier appui : l’adresse doit commencer par http:// ou https://",
      unreachable: "Dernier appui : aucune réponse à cette adresse.",
      refused: "Dernier appui : le micro n’a pas changé",
      "bad-answer": "Dernier appui : la réponse ne donne pas l’état du micro.",
    },
  },
};

const $ = (id) => document.getElementById(id);
const FIELDS = ["url", "openImage", "mutedImage", "unknownImage"];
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
  for (const id of FIELDS) $(id).value = payload.settings[id] ?? "";

  const socket = new WebSocket(`ws://127.0.0.1:${port}`);
  socket.addEventListener("open", () => socket.send(JSON.stringify({ event: registerEvent, uuid })));
  socket.addEventListener("message", ({ data }) => {
    const { event, payload } = JSON.parse(data);
    if (event !== "sendToPropertyInspector" || payload.type !== "outcome") return;
    $("outcome").textContent = payload.ok
      ? text[payload.muted ? "muted" : "open"]
      : text.reasons[payload.reason] + (payload.detail ? ` (${payload.detail})` : "");
    $("outcome").classList.toggle("warning", !payload.ok);
  });
  for (const id of FIELDS) {
    $(id).addEventListener("change", () => {
      const settings = {};
      for (const field of FIELDS) {
        const value = $(field).value.trim();
        if (value) settings[field] = value;
      }
      socket.send(JSON.stringify({ event: "setSettings", action, context: uuid, payload: settings }));
    });
  }
};
