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
  Rang, division, MMR et courbe de la session, d'un coup d'œil pendant que vous jouez. Et des touches pour piloter vos
  propres programmes, votre micro et vos sons.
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
  <a href="#les-touches">Les touches</a> •
  <a href="#brancher-vos-données">Brancher vos données</a> •
  <a href="../../issues/new">Signaler un bug</a>
</p>

<p align="center">
  <img src="docs/images/infobar-preview.png" width="720" alt="Aperçu de l'Infobar dans trois sessions, agrandi quatre fois">
</p>

- **Tout le classement en un regard** : rang, division, MMR, dernier match, victoires, défaites et courbe de la session.
- **Des alertes de stream** et des effets minutés, qui prennent la place du MMR le temps qu'il faut.
- **Trois types de touches** : une requête vers votre programme, la coupure du micro, un son au hasard.
- **Vos images partout** : emblèmes de rang, touches et intro de démarrage.

*Aperçus dessinés avec des données inventées et l'emblème de secours. La police de l'appareil est un peu différente.*

> [!IMPORTANT]
> Le plugin affiche votre MMR, il ne va pas le chercher. Il lui faut un fournisseur : un programme à vous qui envoie les
> données, dans n'importe quel langage. Une démo est incluse pour essayer tout de suite.

## Ce qu'il faut

- Un Stream Deck Neo pour l'Infobar. Les touches marchent aussi sur les autres modèles et sur Stream Deck Mobile.
- L'application Stream Deck 7.6 ou plus récente.
- Windows 10 ou plus récent. Le plugin est utilisé sur un vrai Neo avec Stream Deck 8.0 sous Windows ; il est prévu pour
  macOS 13, mais n'y a pas encore été essayé.

## Installer

1. Téléchargez `com.pooley.rl-stream-deck-neo.streamDeckPlugin` sur la page [Releases](../../releases/latest).
2. Ouvrez-le : l'application Stream Deck installe le plugin.
3. Glissez l'action **MMR** sur l'Infobar, puis entrez l'adresse de votre fournisseur dans ses réglages.

Le panneau est en français ou en anglais, selon la langue de l'application. Tous les réglages :
**[docs/configuration.md](docs/configuration.md)**. Les guides détaillés sont en anglais.

### Essayer sans fournisseur

Avec Node.js 24 ou plus récent, dans le dossier du dépôt :

```sh
npm install
npm run example
```

Entrez ensuite `ws://127.0.0.1:8765` comme adresse. La démo simule une session, avec quelques alertes et un effet de voix.

## L'Infobar

Le MMR reste affiché en permanence. Votre fournisseur peut aussi annoncer des alertes de stream (follow, sub, sub offert,
don, bits, raid) et une activité minutée, comme un effet de voix. Elles s'affichent à la place du MMR, qui revient tout seul.

<p align="center">
  <img src="docs/images/infobar-events.png" width="720" alt="Un effet de voix, un raid, un don et des subs offerts sur l'Infobar">
</p>

Si la connexion se perd, l'affichage s'atténue au lieu de montrer un vieux MMR comme s'il était à jour.

**Emblèmes de rang.** Le plugin ne contient aucun visuel de Rocket League. Vous choisissez votre dossier, avec un fichier
par rang ; sans lui, un emblème simple est dessiné. Noms des fichiers : **[docs/emblems.md](docs/emblems.md)**.

**Intro.** Au démarrage du fournisseur, les touches peuvent apparaître rangée par rangée, puis votre image s'affiche sur
l'Infobar. Désactivée par défaut : **[docs/intro.md](docs/intro.md)**.

## Les touches

![Les touches telles que le plugin les dessine](docs/images/keys.png)

| Touche | Ce qu'elle fait |
|---|---|
| [Request Button](docs/button.md) | envoie une requête HTTP à votre programme ; peut montrer s'il est allumé et le temps restant |
| [Microphone](docs/microphone.md) | coupe votre micro par votre propre serveur, et montre toujours son état réel |
| [SFX](docs/sfx.md) | joue un son au hasard d'un dossier avec OBS, dans le stream et dans votre casque |

Chaque image peut être remplacée par la vôtre. Le plugin ne contient aucun son.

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

[MIT](LICENSE). L'icône du micro est adaptée de [Tabler Icons](https://tabler.io/icons) (MIT), et les noms sur cette touche
sont dessinés avec Montserrat (SIL Open Font License).

Projet indépendant, sans lien avec Psyonix, Epic Games ou Elgato.
