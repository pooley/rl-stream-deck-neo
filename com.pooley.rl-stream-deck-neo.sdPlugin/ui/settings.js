const TEXTS = {
  en: {
    address: "Provider address",
    poll: "Read every (seconds, 2 at least)",
    token: "Token (optional)",
    folder: "Emblem folder",
    pick: "Pick an emblem…",
    reload: "Reload",
    pickHelp: "Pick any emblem of the folder, or paste the path of the folder.",
    link: {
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
    link: {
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
    missing: "absent",
    unreadable: "inutilisable",
  },
};

const $ = (id) => document.getElementById(id);
const FIELDS = ["url", "token", "pollSeconds", "emblemFolder"];
let text = TEXTS.en;
let sendToPlugin = () => {};

function showWarning(id, message) {
  $(id).textContent = message ?? "";
  $(id).hidden = !message;
}

function showPoll() {
  $("poll").hidden = !/^https?:/i.test($("url").value.trim());
}

function save() {
  const settings = {};
  for (const id of FIELDS) {
    const value = $(id).value.trim();
    if (value) settings[id] = id === "pollSeconds" ? Number(value) : value;
  }
  showPoll();
  sendToPlugin({ type: "save", settings });
}

const receive = {
  settings({ settings }) {
    for (const id of FIELDS) $(id).value = settings[id] ?? "";
    showPoll();
  },
  status({ link, problem, graphHidden }) {
    $("status").textContent = text.link[link];
    $("status").classList.toggle("warning", link === "lost" || link === "bad-address");
    showWarning("problem", problem ? text.problem + problem : graphHidden ? text.graphHidden : null);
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

for (const id of FIELDS) $(id).addEventListener("change", save);
$("reload").addEventListener("click", () => sendToPlugin({ type: "reload-emblems" }));
$("emblemFile").addEventListener("change", ({ target }) => {
  // Stream Deck gives the full path of the file, URL-encoded, after the usual fake prefix.
  const path = decodeURIComponent(target.value.replace(/^C:\\fakepath\\/i, ""));
  const folder = path.replace(/[\\/][^\\/]*$/, "");
  target.value = "";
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
