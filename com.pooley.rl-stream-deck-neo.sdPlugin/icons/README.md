# Icon pack

Matching key icons for Stream Deck. Every key is black when it is off and one flat colour when it is on, so you can tell what is active at a glance.

## What is inside

| Folder | Content |
| --- | --- |
| `labeled/` | Icon and English name, drawn in the image |
| `no-label/` | Same icons, same position, no name. Use the Title field in Stream Deck to write your own |
| `blank/` | Empty keys, black and in each colour |
| `template.svg` | Starting point for your own icons |

Icons are grouped by use: `scenes`, `stream`, `mic`, `devices`, `media`, `voices` and `sounds`.

Each image is an SVG. In the panel of a key of this plugin, enter its path from the folder of the plugin, such as `icons/no-label/sounds/cheer-off.svg`. Files end in `-off` or `-on`. The microphone has three images instead: `mic-on`, `mic-muted` and `no-mic`.

If you use a `labeled` image, leave the Title field empty, or the two names will overlap.

## Draw your own

Coordinates are on a 96 × 96 key.

**Icon**
- Draw on a 24 × 24 grid with a 2 px stroke, round caps and round joins.
- Leave 1 px free around the edge, and about 2 px between strokes.
- Use one colour. No transparency, no gradients, no shadows.
- Place it with `translate(27.7 22.1) scale(1.69)`.

**Name**
- Montserrat Bold, capitals, 8.2 px, letter spacing 0.6 px.
- Centred on x = 48.3, baseline at y = 76, 84 px wide at most.
- Convert it to outlines, so the font does not need to be installed.

**States**

| | Background | Icon and name | Name opacity |
| --- | --- | --- | --- |
| Off | `#000000` | `#E4E4EA` | 72% |
| On | One colour below | `#0B0B0F` | 88% |

**Colours**

| Colour | Value | Used for |
| --- | --- | --- |
| Violet | `#A78BFA` | Scenes and stream tools |
| Red | `#FF6166` | On air, muted, hidden |
| Amber | `#FFB224` | Breaks, chat, alerts, timer, light |
| Green | `#3DDC84` | Microphone, camera or screen is on |
| Cyan | `#2DD4E8` | Audio, media controls and voice effects |
| Pink | `#FF7AC8` | Sounds and reactions |

Keep the key square: Stream Deck rounds the corners itself.

## Licence

The pictograms are based on [Tabler Icons](https://tabler.io/icons), under the MIT License. See `THIRD-PARTY-NOTICES.txt`, and keep that file if you share the pack.
