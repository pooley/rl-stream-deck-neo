const TEXTS = {
  en: {
    address: "Provider address",
    poll: "Read every (seconds, 2 at least)",
    token: "Token (optional)",
    folder: "Emblem folder",
    pick: "Pick an emblem…",
    reload: "Reload",
    pickHelp: "Pick any emblem of the folder, or paste the path of the folder.",
    test: "Test the connection",
    testing: "Testing…",
    tested: "It works: ",
    noMmr: "no MMR yet",
    tests: {
      "bad-address": "Enter an address that starts with ws://, wss://, http:// or https://",
      unreachable: "Nothing answers at this address. Is your provider running, on this port?",
      refused: "The provider answered with an error. Check the end of the address, and the token.",
      silent: "Nothing received in 5 seconds. The provider must send a message as soon as the plugin connects.",
      invalid: "The provider answers, but its message cannot be used: ",
    },
    demoStart: "See the demo",
    demoStop: "Stop the demo",
    demoHelp: "The demo shows an invented MMR in the Infobar, with alerts. It needs no provider, and stops with the Stream Deck app.",
    link: {
      demo: "Demo in progress: this MMR is invented.",
      unreachable: "Nothing answers at this address, trying again…",
      refused: "The provider answers with an error, trying again…",
      none: "No address yet",
      "bad-address": "The address must start with ws://, wss://, http:// or https://",
      connecting: "Connecting…",
      connected: "Connected",
      lost: "Connection lost, trying again…",
    },
    problem: "Last message refused: ",
    graphHidden: "Graph hidden: the last history value is not the current MMR.",
    folderErrors: {
      "not-found": "This folder does not exist.",
      "not-a-folder": "This path is not a folder.",
      "not-readable": "This folder cannot be read.",
    },
    view: "Display",
    viewSpread: "Spread out (two pages)",
    viewCondensed: "Condensed (one page)",
    viewHelp: "Spread out: the MMR, then the graph of the session for a moment after each match. Condensed: everything on one page.",
    session: "Show the session for (seconds, 3 at least)",
    streamerName: "Your streamer name (optional)",
    pointsName: "Name of your channel points (optional)",
    namesHelp: "For the voice effects in the Infobar. Leave them empty to keep the names your provider sends.",
    intro: "Play an intro when the provider starts",
    introHelp: "The keys of this plugin appear one row after the other. Keys whose image was chosen in the Stream Deck app stay as they are.",
    introPicture: "Infobar image during the intro (optional)",
    introPick: "Pick an image…",
    introPlay: "Play now",
    introPictureHelp: "232 × 50 pixels. For an animation, paste the path of a folder of numbered images: 10 per second, 100 at most.",
    pictureErrors: {
      "not-found": "This image or folder does not exist.",
      unreadable: "This image cannot be used: PNG, JPEG or SVG only.",
      "no-image": "This folder has no usable image.",
    },
    missing: "missing",
    unreadable: "cannot be used",
  },
  fr: {
    address: "Adresse du fournisseur",
    poll: "Lire toutes les (secondes, 2 au minimum)",
    token: "Jeton (facultatif)",
    folder: "Dossier d’emblèmes",
    pick: "Choisir un emblème…",
    reload: "Recharger",
    pickHelp: "Choisis n’importe quel emblème du dossier, ou colle le chemin du dossier.",
    test: "Tester la connexion",
    testing: "Test en cours…",
    tested: "Tout marche : ",
    noMmr: "pas encore de MMR",
    tests: {
      "bad-address": "Entre une adresse qui commence par ws://, wss://, http:// ou https://",
      unreachable: "Rien ne répond à cette adresse. Ton fournisseur est-il lancé, sur ce port ?",
      refused: "Le fournisseur répond par une erreur. Vérifie la fin de l’adresse et le jeton.",
      silent: "Rien reçu en 5 secondes. Le fournisseur doit envoyer un message dès que le plugin se connecte.",
      invalid: "Le fournisseur répond, mais son message est inutilisable : ",
    },
    demoStart: "Voir la démo",
    demoStop: "Arrêter la démo",
    demoHelp: "La démo affiche un MMR inventé sur l’Infobar, avec des alertes. Elle marche sans fournisseur et s’arrête avec l’application Stream Deck.",
    link: {
      demo: "Démo en cours : ce MMR est inventé.",
      unreachable: "Rien ne répond à cette adresse, nouvel essai…",
      refused: "Le fournisseur répond par une erreur, nouvel essai…",
      none: "Aucune adresse",
      "bad-address": "L’adresse doit commencer par ws://, wss://, http:// ou https://",
      connecting: "Connexion…",
      connected: "Connecté",
      lost: "Connexion perdue, nouvel essai…",
    },
    problem: "Dernier message refusé : ",
    graphHidden: "Graphique masqué : la dernière valeur de l’historique n’est pas le MMR actuel.",
    folderErrors: {
      "not-found": "Ce dossier n’existe pas.",
      "not-a-folder": "Ce chemin n’est pas un dossier.",
      "not-readable": "Ce dossier est illisible.",
    },
    view: "Affichage",
    viewSpread: "Étalé (deux pages)",
    viewCondensed: "Condensé (une page)",
    viewHelp: "Étalé : le MMR, puis la courbe de la session un moment après chaque match. Condensé : tout sur une page.",
    session: "Afficher la session pendant (secondes, 3 au minimum)",
    streamerName: "Ton nom de streamer (facultatif)",
    pointsName: "Nom de tes points de chaîne (facultatif)",
    namesHelp: "Pour les effets de voix sur l’Infobar. Laisse vide pour garder les noms envoyés par ton fournisseur.",
    intro: "Jouer une intro au démarrage du fournisseur",
    introHelp: "Les touches de ce plugin apparaissent rangée par rangée. Celles dont l’image a été choisie dans l’application Stream Deck restent telles quelles.",
    introPicture: "Image de l’Infobar pendant l’intro (facultatif)",
    introPick: "Choisir une image…",
    introPlay: "Jouer maintenant",
    introPictureHelp: "232 × 50 pixels. Pour une animation, colle le chemin d’un dossier d’images numérotées : 10 par seconde, 100 au maximum.",
    pictureErrors: {
      "not-found": "Cette image ou ce dossier n’existe pas.",
      unreadable: "Cette image est inutilisable : PNG, JPEG ou SVG uniquement.",
      "no-image": "Ce dossier ne contient aucune image utilisable.",
    },
    missing: "absent",
    unreadable: "inutilisable",
  },
};

const $ = (id) => document.getElementById(id);
const FIELDS = ["url", "token", "pollSeconds", "emblemFolder", "sessionSeconds", "streamerName", "pointsName"];
let text = TEXTS.en;
let sendToPlugin = () => {};
let demo = false;

function showWarning(id, message) {
  $(id).textContent = message ?? "";
  $(id).hidden = !message;
}

function showTest(message, failed = false) {
  $("testResult").textContent = message;
  $("testResult").hidden = !message;
  $("testResult").classList.toggle("warning", failed);
}

function showDependent() {
  $("poll").hidden = !/^https?:/i.test($("url").value.trim());
  $("session").hidden = $("view").value === "condensed";
}

function readFields() {
  const settings = {};
  for (const id of FIELDS) {
    const value = $(id).value.trim();
    if (value) settings[id] = id.endsWith("Seconds") ? Number(value) : value;
  }
  return settings;
}

function save() {
  const settings = readFields();
  const picture = $("introPicture").value.trim();
  settings.view = $("view").value;
  settings.intro = { enabled: $("introEnabled").checked, ...(picture && { picture }) };
  showDependent();
  showTest("");
  sendToPlugin({ type: "save", settings });
}

const receive = {
  settings({ settings }) {
    for (const id of FIELDS) $(id).value = settings[id] ?? "";
    $("view").value = settings.view ?? "spread";
    $("introEnabled").checked = Boolean(settings.intro?.enabled);
    $("introPicture").value = settings.intro?.picture ?? "";
    showDependent();
  },
  status({ link, problem, graphHidden }) {
    $("status").textContent = text.link[link];
    $("status").classList.toggle("warning", ["lost", "bad-address", "unreachable", "refused"].includes(link));
    demo = link === "demo";
    $("demo").textContent = demo ? text.demoStop : text.demoStart;
    showWarning("problem", problem ? text.problem + problem : graphHidden ? text.graphHidden : null);
  },
  test({ result }) {
    $("test").disabled = false;
    if (result.ok) {
      showTest(`${text.tested}${result.account} ${result.playlist}, ${result.mmr ?? text.noMmr}`);
      return;
    }
    const { reason, detail } = result;
    showTest(text.tests[reason] + (detail ? (reason === "invalid" ? detail : ` (${detail})`) : ""), true);
  },
  picture({ error }) {
    showWarning("pictureError", error && text.pictureErrors[error]);
  },
  emblems({ error, emblems }) {
    showWarning("folderError", error && text.folderErrors[error]);
    $("emblems").replaceChildren(
      ...emblems.map(({ name, status, file, image }) => {
        const item = document.createElement("div");
        const picture = document.createElement("div");
        item.className = `emblem ${status}`;
        item.title = [file, text[status]].filter(Boolean).join(" : ");
        picture.className = "picture";
        if (image) {
          const img = document.createElement("img");
          img.src = image;
          img.alt = "";
          picture.append(img);
        } else {
          picture.textContent = status === "missing" ? "–" : "!";
        }
        item.append(picture, name);
        return item;
      }),
    );
  },
};

/** Stream Deck gives the full path of the file, URL-encoded, after the usual fake prefix. */
function pickedPath(input) {
  const path = decodeURIComponent(input.value.replace(/^C:\\fakepath\\/i, ""));
  input.value = "";
  return path;
}

for (const id of [...FIELDS, "view", "introEnabled", "introPicture"]) $(id).addEventListener("change", save);
$("demo").addEventListener("click", () => sendToPlugin({ type: "demo", on: !demo }));
$("test").addEventListener("click", () => {
  $("test").disabled = true;
  showTest(text.testing);
  sendToPlugin({ type: "test-provider", settings: readFields() });
});
$("playIntro").addEventListener("click", () => sendToPlugin({ type: "play-intro" }));
$("introFile").addEventListener("change", ({ target }) => {
  const path = pickedPath(target);
  if (!path) return;
  $("introPicture").value = path;
  save();
});
$("reload").addEventListener("click", () => sendToPlugin({ type: "reload-emblems" }));
$("emblemFile").addEventListener("change", ({ target }) => {
  const path = pickedPath(target);
  const folder = path.replace(/[\\/][^\\/]*$/, "");
  if (!folder || folder === path) return;
  $("emblemFolder").value = folder;
  save();
});

/** Called by the Stream Deck app when the panel opens. */
window.connectElgatoStreamDeckSocket = (port, uuid, registerEvent, info, actionInfo) => {
  const { language } = JSON.parse(info).application;
  const { action } = JSON.parse(actionInfo);
  text = TEXTS[language] ?? TEXTS.en;
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll("[data-text]")) {
    element.textContent = text[element.dataset.text];
  }

  const socket = new WebSocket(`ws://127.0.0.1:${port}`);
  sendToPlugin = (payload) =>
    socket.send(JSON.stringify({ event: "sendToPlugin", action, context: uuid, payload }));
  socket.addEventListener("open", () => {
    socket.send(JSON.stringify({ event: registerEvent, uuid }));
    sendToPlugin({ type: "ready" });
  });
  socket.addEventListener("message", ({ data }) => {
    const { event, payload } = JSON.parse(data);
    if (event === "sendToPropertyInspector") receive[payload.type]?.(payload);
  });
};
