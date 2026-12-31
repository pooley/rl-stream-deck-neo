<p align="center">
  <img src="com.pooley.rl-stream-deck-neo.sdPlugin/imgs/plugin@2x.png" width="112" height="112" alt="Logo du plugin">
</p>

<h1 align="center">RL for Stream Deck Neo</h1>

<p align="center">
  <strong>Votre MMR Rocket League sur l'Infobar du Stream Deck Neo</strong>
</p>

<p align="center">
  <strong>Français</strong> • <a href="README.en.md">English</a>
</p>

<p align="center">
  Rang, division, MMR et courbe de la session, d'un coup d'œil pendant que vous jouez.
  <br>Et, si vous en avez envie, des touches en plus : soundboard, micro et requêtes.
</p>

<p align="center">
  <a href="https://github.com/pooley/rl-stream-deck-neo/releases/latest"><img src="https://img.shields.io/github/v/release/pooley/rl-stream-deck-neo?label=version&labelColor=1C1C22&color=2FD07A" alt="Dernière version"></a>
  <a href="https://github.com/pooley/rl-stream-deck-neo/releases"><img src="https://img.shields.io/github/downloads/pooley/rl-stream-deck-neo/total?label=t%C3%A9l%C3%A9chargements&labelColor=1C1C22&color=2FD07A" alt="Téléchargements"></a>
  <a href="#ce-quil-faut"><img src="https://img.shields.io/badge/Windows-test%C3%A9-2FD07A?labelColor=1C1C22" alt="Windows : testé"></a>
  <a href="#ce-quil-faut"><img src="https://img.shields.io/badge/macOS-pas%20test%C3%A9-FFB224?labelColor=1C1C22" alt="macOS : pas encore testé"></a>
  <a href="#ce-quil-faut"><img src="https://img.shields.io/badge/Stream%20Deck-7.6%2B-2FD07A?labelColor=1C1C22" alt="Stream Deck 7.6 ou plus récent"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-2FD07A?labelColor=1C1C22" alt="Licence MIT"></a>
  <a href="https://streamelements.com/pooley45/tip"><img src="https://img.shields.io/badge/%E2%99%A5-soutenir%20le%20projet-2FD07A?labelColor=1C1C22" alt="Soutenir le projet"></a>
</p>

<p align="center">
  <a href="../../releases/latest"><strong>Télécharger</strong></a> •
  <a href="#installer">Installer</a> •
  <a href="#linfobar">L'Infobar</a> •
  <a href="#touches-facultatives">Touches facultatives</a> •
  <a href="#brancher-vos-données">Brancher vos données</a> •
  <a href="../../issues/new">Signaler un bug</a>
</p>

<p align="center">
  <img src="docs/images/infobar-pages.png" width="720" alt="Les deux pages de l'Infobar, le MMR puis la session, agrandies quatre fois">
</p>

- **Tout le classement en un regard** : rang, division, MMR, dernier match, victoires, défaites et courbe de la session.
- **Deux affichages** : étalé sur deux pages, ou condensé sur une seule.
- **Des alertes de stream** et des effets minutés, qui prennent la place du MMR le temps qu'il faut.
- **Vos images** : emblèmes de rang et intro de démarrage.
- **En option, trois types de touches** : un soundboard qui tire ses sons au hasard, la coupure du micro et une requête vers
  votre programme. L'Infobar n'en a pas besoin.

*Aperçus dessinés avec des données inventées et l'emblème de secours. Sur l'appareil, la police des noms et de l'affichage condensé
est un peu différente.*

<p align="center">
  <a href="https://youtu.be/PlFMiTQ6EvM"><img src="docs/images/video.jpg" width="560" alt="Vidéo de démonstration sur YouTube"></a>
  <br><a href="https://youtu.be/PlFMiTQ6EvM">Voir le plugin en vidéo sur un vrai Neo, avec ma configuration de stream (2 min)</a>
</p>

> [!IMPORTANT]
> Le plugin affiche votre MMR, il ne va pas le chercher. Il lui faut un fournisseur : un programme à vous qui envoie les
> données, dans n'importe quel langage. Pour essayer sans rien d'autre, un bouton des réglages lance une démo.

## Ce qu'il faut

- Un Stream Deck Neo, pour l'Infobar.
- Un fournisseur de MMR, ou la démo pour commencer.
- L'application Stream Deck 7.6 ou plus récente.
- Windows 10 ou plus récent. Le plugin est utilisé sur un vrai Neo avec Stream Deck 8.0 sous Windows ; il est prévu pour
  macOS 13, mais n'y a pas encore été essayé.

OBS et un serveur local ne servent qu'à certaines [touches facultatives](#touches-facultatives), qui marchent aussi sur les
autres modèles et sur Stream Deck Mobile.

## Installer

1. Téléchargez `com.pooley.rl-stream-deck-neo.streamDeckPlugin` sur la page [Releases](../../releases/latest).
2. Ouvrez-le : l'application Stream Deck installe le plugin.
3. Glissez l'action **MMR** sur l'Infobar.
4. Dans ses réglages, cliquez sur **Voir la démo**, ou entrez l'adresse de votre fournisseur puis cliquez sur
   **Tester la connexion** : le résultat dit ce qui ne va pas.

Le panneau est en français ou en anglais, selon la langue de l'application. Tous les réglages :
**[docs/configuration.md](docs/configuration.md)**. Les guides détaillés sont en anglais.

### Essayer sans fournisseur

**Voir la démo**, dans les réglages, anime l'Infobar avec un MMR inventé, quelques alertes et un effet de voix. La démo
s'arrête avec l'application : un faux MMR ne reviendra pas tout seul pendant un stream.

## L'Infobar

Deux affichages au choix, dans les réglages de l'action MMR.

**Étalé**, celui de départ : le MMR occupe tout l'écran. Après chaque match, la page de la session le remplace dix secondes :
la courbe et son MMR de départ, le gain et le bilan, avec la série en cours entre parenthèses.

<p align="center">
  <img src="docs/images/infobar.gif" width="720" alt="Le passage du MMR à la page de la session, puis le retour">
</p>

**Condensé** : tout tient sur une page, en plus petit.

<p align="center">
  <img src="docs/images/infobar-condensed.png" width="720" alt="L'affichage condensé dans trois sessions">
</p>

Votre fournisseur peut aussi annoncer des alertes de stream (follow, sub, sub offert, don, bits, raid) et une activité
minutée, comme un effet de voix. Elles s'affichent à la place du MMR, qui revient tout seul. Chaque alerte a sa couleur et
son icône. Votre nom et celui de vos points de chaîne se choisissent dans les réglages.

<p align="center">
  <img src="docs/images/infobar-events.png" width="720" alt="Un effet de voix, un raid, un don et des subs offerts sur l'Infobar">
</p>

Quand les valeurs ne sont plus à jour, l'affichage s'atténue et un cadre de couleur, avec une encoche en haut, dit pourquoi :

- **Nuage barré, « HORS LIGNE »** : votre fournisseur ne répond plus depuis trois secondes. Vérifiez qu'il tourne ; le plugin se reconnecte tout seul.
- **Horloge, « PAS À JOUR »** : votre fournisseur répond, mais prévient que ses valeurs sont anciennes.

Seule l'icône reste quand la place manque : en affichage condensé, ou avec un nom de compte très long.

<p align="center">
  <img src="docs/images/infobar-old.png" width="720" alt="L'affichage atténué avec l'encoche OFFLINE, puis avec l'encoche OUTDATED">
</p>

**Emblèmes de rang.** Le plugin ne contient aucun visuel de Rocket League. Vous choisissez votre dossier, avec un fichier
par rang ; sans lui, un emblème simple est dessiné. Noms des fichiers : **[docs/emblems.md](docs/emblems.md)**.

**Intro.** Au démarrage du fournisseur, les touches peuvent apparaître rangée par rangée, puis votre image s'affiche sur
l'Infobar. Désactivée par défaut : **[docs/intro.md](docs/intro.md)**.

## Touches facultatives

L'Infobar est la raison d'être du plugin. Ces touches sont des ajouts, indépendants les uns des autres : sans elles, il n'y a
rien à régler.

![Les touches telles que le plugin les dessine](docs/images/keys.png)

| Touche | Ce qu'elle fait | Ce qu'il lui faut |
|---|---|---|
| [SFX](docs/sfx.md) | un soundboard : une touche joue un son au hasard d'un dossier, dans le stream et dans votre casque | OBS |
| [Microphone](docs/microphone.md) | coupe votre micro et montre toujours son état réel | un serveur local à vous |
| [Request Button](docs/button.md) | envoie une requête HTTP, et une autre en appui long ; peut montrer si c'est allumé et le temps restant | un programme avec une adresse HTTP |

**Pourquoi SFX, alors que l'application a déjà un Soundboard ?** Celui de l'application joue le fichier choisi pour la touche,
avec ses fondus et sa boucle, sans OBS. SFX répond à un autre besoin : une touche, c'est un dossier entier. Chaque appui en
tire un son, jamais deux fois de suite le même, et pour en ajouter un, il suffit de déposer un fichier. Le son passe par une
source d'OBS, avec ses filtres, son volume et ses pistes audio.

Quand une action réussit, la couleur de la touche suffit à le dire. Quand elle échoue, la touche affiche pourquoi pendant
quatre secondes : OBS fermé, serveur éteint, dossier vide… Le contour montre le temps qui reste.

![Quatre touches d'erreur, avec leur contour qui se vide](docs/images/errors.png)

**Pour partir d'une base :** un [profil d'exemple](docs/profile.md) pour le Neo, avec une page de stream et une page de sons, se
télécharge à côté du plugin. Et 67 icônes, éteintes et allumées, avec ou sans nom, sont fournies pour habiller vos touches.

Chaque image peut être remplacée par la vôtre, en SVG, PNG ou JPEG dans les réglages du plugin. Pour un GIF ou un WebP animé,
choisissez-le dans l'application Stream Deck, sur l'icône de la touche. Le plugin ne contient aucun son.

## Brancher vos données

Un fournisseur envoie un message JSON, par WebSocket ou par HTTP :

```json
{
  "protocol": "rl-mmr",
  "version": "1.2",
  "account": "MAIN",
  "playlist": "2s",
  "rank": { "id": "diamond_2", "division": 3 },
  "mmr": 1131,
  "session": { "delta": 7, "lastDelta": 4, "wins": 8, "losses": 7, "history": [1124, 1130, 1127, 1131] }
}
```

- Le format complet : **[docs/protocol.md](docs/protocol.md)**.
- Un fournisseur court, à copier : **[examples/provider.ts](examples/provider.ts)**.
- Un schéma JSON et des exemples pour vérifier vos messages : **[protocol/v1/](protocol/v1/)**.

## Vos retours

Une idée, un bug, un fournisseur à partager, un essai sous macOS ? [Ouvrez une issue](../../issues/new).

## Soutenir le projet

Ce plugin est gratuit. S'il vous est utile, vous pouvez faire un don libre, jamais obligatoire :
**[♥ Soutenir le développement](https://streamelements.com/pooley45/tip)**

## Développement

Avec Node.js 24 ou plus récent :

| Commande | Ce qu'elle fait |
|---|---|
| `npm run check` | vérifie les types, compile, lance les tests et valide le plugin avec l'outil d'Elgato |
| `npm run pack` | crée le fichier à installer dans `dist/` |
| `npm run preview` | dessine tous les états de l'Infobar dans `dist/preview.html` |
| `npm run watch` | recompile et relance le plugin à chaque changement |

L'architecture, le contenu des dossiers et le travail dans l'application sont décrits dans
**[docs/development.md](docs/development.md)**.

## Licence

[MIT](LICENSE). L'icône du micro et les dessins d'erreur sont adaptés de [Tabler Icons](https://tabler.io/icons) (MIT), et les textes de ces touches
sont dessinés avec Montserrat. Ceux de l'affichage étalé et les nombres des alertes le sont avec
[Oxanium](com.pooley.rl-stream-deck-neo.sdPlugin/THIRD-PARTY-NOTICES.txt). Ces deux polices sont sous SIL Open Font License. Les icônes fournies ont leurs propres
[mentions](com.pooley.rl-stream-deck-neo.sdPlugin/icons/THIRD-PARTY-NOTICES.txt).

Projet indépendant, sans lien avec Psyonix, Epic Games ou Elgato.
