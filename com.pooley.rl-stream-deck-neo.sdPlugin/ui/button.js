const TEXTS = {
  en: {
    address: "Address called when you press the key",
    method: "Method",
    body: "JSON to send (optional)",
    badBody: "This is not valid JSON.",
    statusUrl: "Address that gives the on/off state (optional)",
    statusHelp: "Read every 3 seconds. The key is off when nothing answers.",
    statusField: "Field to read in the answer",
    progressField: "Field that gives the progress (optional)",
    progressHelp: "Expects { startedAt, endsAt } in milliseconds. Not shown if you chose your own icon for the key.",
    offImage: "Image when off (optional)",
    onImage: "Image when on (optional)",
    pickImage: "Choose…",
    imageHelp: "SVG, PNG or JPEG. For the off state, a folder of images is played in a loop. The progress is drawn with the on image. Leave the icons of the key unchanged in the app, or they hide these. The label is the title of the key, above.",
    long: "Long press (optional)",
    longHelp: "A second request, sent when you hold the key for half a second. The short press then leaves when you release the key.",
    longUrl: "Address, if it is not the same",
    longField: "Field of the second state (optional)",
    longFieldHelp: "Read in the same answer. The key shows the image below while it is on.",
    longImage: "Image of the second state (optional)",
    noSecret: "These settings are part of the profiles you export: do not put a password or a token here.",
    sent: "Last press: OK",
    reasons: {
      "bad-address": "Last press: the address must start with http:// or https://",
      "bad-body": "Last press: the JSON is not valid.",
      unreachable: "Last press: no answer from this address.",
      refused: "Last press: refused",
    },
  },
  fr: {
    address: "Adresse appelée quand tu appuies sur la touche",
    method: "Méthode",
    body: "JSON à envoyer (facultatif)",
    badBody: "Ce JSON n’est pas valide.",
    statusUrl: "Adresse qui donne l’état ON/OFF (facultatif)",
    statusHelp: "Lue toutes les 3 secondes. La touche est sur OFF quand rien ne répond.",
    statusField: "Champ à lire dans la réponse",
    progressField: "Champ qui donne la progression (facultatif)",
    progressHelp: "Attend { startedAt, endsAt } en millisecondes. Invisible si tu as choisi ta propre icône pour la touche.",
    offImage: "Image pour l’état OFF (facultatif)",
    onImage: "Image pour l’état ON (facultatif)",
    pickImage: "Choisir…",
    imageHelp: "SVG, PNG ou JPEG. Pour l’état OFF, un dossier d’images est joué en boucle. La progression est dessinée avec l’image ON. Ne choisis pas d’icône dans l’application : elle cacherait celle-ci. Le libellé est le titre de la touche, plus haut.",
    long: "Appui long (facultatif)",
    longHelp: "Une deuxième requête, envoyée quand tu gardes le doigt une demi-seconde. L’appui court part alors quand tu relâches la touche.",
    longUrl: "Adresse, si elle est différente",
    longField: "Champ du deuxième état (facultatif)",
    longFieldHelp: "Lu dans la même réponse. La touche montre l’image ci-dessous tant qu’il est actif.",
    longImage: "Image du deuxième état (facultatif)",
    noSecret: "Ces réglages font partie des profils que tu exportes : n’y mets ni mot de passe ni jeton.",
    sent: "Dernier appui : OK",
    reasons: {
      "bad-address": "Dernier appui : l’adresse doit commencer par http:// ou https://",
      "bad-body": "Dernier appui : le JSON n’est pas valide.",
      unreachable: "Dernier appui : aucune réponse à cette adresse.",
      refused: "Dernier appui : refusé",
    },
  },
};

const $ = (id) => document.getElementById(id);
const FIELDS = ["url", "method", "body", "statusUrl", "statusField", "progressField", "offImage", "onImage", "longUrl", "longBody", "longField", "longImage"];
let text = TEXTS.en;

function isJson(value) {
  try {
    JSON.parse(value);
    return true;
  } catch {
    return false;
  }
}

function refresh() {
  const body = $("body").value.trim();
  const longBody = $("longBody").value.trim();
  $("longBodyField").hidden = $("method").value === "GET";
  $("longBodyError").hidden = !longBody || isJson(longBody);
  $("longStateField").hidden = !$("statusUrl").value.trim();
  $("bodyField").hidden = $("method").value === "GET";
  $("bodyError").hidden = !body || isJson(body);
  $("fieldField").hidden = !$("statusUrl").value.trim();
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
  for (const id of FIELDS) $(id).value = payload.settings[id] ?? (id === "method" ? "POST" : "");
  $("long").open = Boolean(payload.settings.longUrl || payload.settings.longBody);
  refresh();

  const socket = new WebSocket(`ws://127.0.0.1:${port}`);
  socket.addEventListener("open", () => socket.send(JSON.stringify({ event: registerEvent, uuid })));
  socket.addEventListener("message", ({ data }) => {
    const { event, payload } = JSON.parse(data);
    if (event !== "sendToPropertyInspector" || payload.type !== "outcome") return;
    $("outcome").textContent = payload.ok
      ? text.sent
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
      refresh();
      socket.send(JSON.stringify({ event: "setSettings", action, context: uuid, payload: settings }));
    });
  }
};
