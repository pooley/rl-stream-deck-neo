<p align="center">
  <img src="com.pooley.rl-stream-deck-neo.sdPlugin/imgs/plugin@2x.png" width="112" height="112" alt="Logo du plugin">
</p>

<h1 align="center">RL MMR Infobar &amp; Stream Tools</h1>

<p align="center">
  <strong>Votre MMR Rocket League sur l'Infobar du Stream Deck Neo</strong>
</p>

<p align="center">
  <strong>Français</strong> • <a href="README.en.md">English</a>
</p>

<p align="center">
  <a href="https://github.com/pooley/rl-stream-deck-neo/releases/latest"><img src="https://img.shields.io/github/v/release/pooley/rl-stream-deck-neo?label=version&labelColor=1C1C22&color=2FD07A" alt="Dernière version"></a>
  <a href="https://github.com/pooley/rl-stream-deck-neo/releases"><img src="https://img.shields.io/github/downloads/pooley/rl-stream-deck-neo/total?label=t%C3%A9l%C3%A9chargements&labelColor=1C1C22&color=2FD07A" alt="Téléchargements"></a>
  <a href="#installer"><img src="https://img.shields.io/badge/Windows-test%C3%A9-2FD07A?labelColor=1C1C22" alt="Windows : testé"></a>
  <a href="#installer"><img src="https://img.shields.io/badge/Stream%20Deck-7.6%2B-2FD07A?labelColor=1C1C22" alt="Stream Deck 7.6 ou plus récent"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-2FD07A?labelColor=1C1C22" alt="Licence MIT"></a>
  <a href="https://streamelements.com/pooley45/tip"><img src="https://img.shields.io/badge/%E2%99%A5-soutenir%20le%20projet-2FD07A?labelColor=1C1C22" alt="Soutenir le projet"></a>
</p>

<p align="center">
  <a href="../../releases/latest"><strong>Télécharger</strong></a> •
  <a href="#installer">Installer</a> •
  <a href="#ce-quil-fait">Ce qu'il fait</a> •
  <a href="#doù-vient-le-mmr">D'où vient le MMR</a> •
  <a href="../../issues/new">Signaler un bug</a>
</p>

<p align="center">
  <img src="docs/images/infobar-pages.png" width="720" alt="Les deux pages de l'Infobar, le MMR puis la session">
</p>

Le plugin affiche votre MMR sur l'Infobar du Neo pendant que vous jouez, puis la courbe de votre session après chaque match.
Il lit le MMR que Rocket League écrit sur votre PC : ni compte, ni site web, rien de changé dans le jeu.
Si vous streamez, il peut aussi montrer vos alertes et ajouter quelques touches.

## Installer

Il faut un Stream Deck Neo, Windows 10 ou plus récent et l'application Stream Deck 7.6 ou plus récente.

1. Téléchargez `com.pooley.rl-stream-deck-neo.streamDeckPlugin` depuis la page [Releases](../../releases/latest).
2. Ouvrez-le : l'application Stream Deck installe le plugin.
3. Glissez l'action **MMR** sur l'Infobar.
4. Lancez une recherche classée : votre MMR s'affiche après quelques secondes, parfois plus d'une minute.

Pour voir ce que ça donne sans jouer, cliquez sur **Voir la démo** dans les réglages de l'action.

<p align="center">
  <a href="https://youtu.be/PlFMiTQ6EvM"><img src="https://i.ytimg.com/vi/PlFMiTQ6EvM/maxresdefault.jpg" width="560" alt="Vidéo de démonstration sur YouTube"></a>
  <br><a href="https://youtu.be/PlFMiTQ6EvM">Le plugin sur un vrai Neo, avec ma configuration de stream (2 min)</a>
</p>

## Ce qu'il fait

Tout est déjà dans le plugin, mais certaines fonctions ont besoin d'un programme à vous. Sans lui, elles ne font rien.

| | Ce que vous voyez | Ce qu'il faut brancher |
|---|---|---|
| **MMR et session** | Rang, MMR, victoires, défaites et courbe, sur [deux pages ou une seule](docs/configuration.md#display) | Rien |
| **Emblèmes de rang** | Ceux du plugin, ou les vôtres | Rien, ou [un dossier d'images](docs/emblems.md) |
| **Alertes de stream** | Follows, subs, dons, bits et raids | [Votre bot ou un programme](docs/alerts.md) : le plugin ne se connecte pas à Twitch |
| **Effets minutés** | Un effet de voix et son compte à rebours | [Un programme](docs/protocol.md#activity) |
| **Intro** | Les touches s'allument, puis votre image apparaît | [Votre image](docs/intro.md), et un programme pour la lancer toute seule |
| **Touche SFX** | Un son au hasard dans un dossier | [OBS](docs/sfx.md) et vos sons |
| **Touche Microphone** | L'état réel de votre micro | [Un petit serveur à vous](docs/microphone.md) |
| **Touche Request Button** | Un bouton pour votre programme | [Un programme avec une adresse HTTP](docs/button.md) |

<p align="center">
  <img src="docs/images/infobar-events.png" width="720" alt="Un effet de voix, un raid, un don et des subs offerts sur l'Infobar">
</p>

Les touches sont facultatives, et marchent aussi sur les autres Stream Deck et sur Stream Deck Mobile. Un [profil d'exemple](docs/profile.md) et 67 icônes sont fournis pour partir d'une base.

![Les touches telles que le plugin les dessine](docs/images/keys.png)

## D'où vient le MMR

**Mode automatique**, celui de départ : le plugin lit le journal du jeu. C'est votre vrai MMR, avec quelques limites :

- Le résultat d'un match n'arrive qu'après le début de la recherche suivante. Pour le dernier match, lancez une recherche dans
  la même playlist, puis annulez-la avant qu'une partie soit trouvée.
- En groupe, il se met à jour seulement si vous êtes le chef.
- Cherchez une seule playlist à la fois.
- Il ne marche pas si vous jouez sur console ou sur un autre PC.

**Mode fournisseur** : un programme à vous envoie tout au plugin. Le MMR peut arriver dès la fin du match, avec le rang exact,
mais ce programme n'est pas fourni. Pour l'écrire : [le format des messages](docs/protocol.md) et [un exemple à copier](examples/provider.ts).

La comparaison complète et tous les réglages sont dans [docs/configuration.md](docs/configuration.md#two-modes).

### Deux signes à connaître

<p align="center">
  <img src="docs/images/infobar-signs.png" width="720" alt="Le signe ~ devant le rang et l'horloge orange sur le MMR, en affichage étalé puis condensé">
</p>

- **`~` devant le rang** : le rang et la division sont estimés d'après votre MMR, en 1v1, 2v2 et 3v3.
- **Horloge orange** : le résultat de votre dernier match n'est pas encore compté.

## Ce qui est testé

L'Infobar, les alertes, les touches et le mode automatique en solo (3v3) sont testés sur un vrai Neo, sous Windows. Restent à
confirmer : le mode automatique en 2v2 sur le Neo et en groupe, et le programme d'exemple des alertes avec un vrai bot.

## Aller plus loin

- **Guides**, en anglais : [réglages](docs/configuration.md), [alertes](docs/alerts.md), [SFX](docs/sfx.md), [micro](docs/microphone.md),
  [requêtes](docs/button.md), [emblèmes](docs/emblems.md), [intro](docs/intro.md), [profil d'exemple](docs/profile.md).
- **Développeurs** : [protocole](docs/protocol.md), [schéma JSON](protocol/v1/), [compiler le plugin](docs/development.md).
- **Une idée, un bug ?** [Ouvrez une issue](../../issues/new).
- **Le plugin est gratuit.** S'il vous plaît, vous pouvez [soutenir le projet](https://streamelements.com/pooley45/tip).

## Licence

[MIT](LICENSE). L'icône du micro et les dessins d'erreur sont adaptés de [Tabler Icons](https://tabler.io/icons) (MIT), les textes sont dessinés avec
Montserrat et Oxanium (SIL Open Font License). Détails : [mentions du plugin](com.pooley.rl-stream-deck-neo.sdPlugin/THIRD-PARTY-NOTICES.txt) et
[des icônes](com.pooley.rl-stream-deck-neo.sdPlugin/icons/THIRD-PARTY-NOTICES.txt). Les emblèmes ont été créés avec l'aide d'une IA.

Projet indépendant, sans lien avec Psyonix, Epic Games ou Elgato. Les aperçus utilisent des données inventées.
