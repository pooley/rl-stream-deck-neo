# Rank emblems

The plugin reads emblems from a folder you choose. It never writes to it, and it includes no Rocket League artwork.

## File names

Each file is named after its rank, with either the standard name or the short name. The standard name wins when both exist.

| Rank | Standard name | Short name |
|---|---|---|
| Unranked | `unranked` | `na` |
| Bronze I to III | `bronze_1` to `bronze_3` | `b1` to `b3` |
| Silver I to III | `silver_1` to `silver_3` | `s1` to `s3` |
| Gold I to III | `gold_1` to `gold_3` | `g1` to `g3` |
| Platinum I to III | `platinum_1` to `platinum_3` | `p1` to `p3` |
| Diamond I to III | `diamond_1` to `diamond_3` | `d1` to `d3` |
| Champion I to III | `champion_1` to `champion_3` | `c1` to `c3` |
| Grand Champion I to III | `grand_champion_1` to `grand_champion_3` | `gc1` to `gc3` |
| Supersonic Legend | `supersonic_legend` | `ssl` |

Upper and lower case are the same, and `_`, `-` and spaces are interchangeable: `Diamond-2.png` works.

## Files

- PNG, SVG or JPEG, 10 MB at most. When a rank has several formats, they are preferred in that order.
- The emblem is a backdrop: drawn 134 × 134 px, cropped to the 50 px of the Infobar, darker under the name of the rank. Use square images with a transparent background, at least 134 px wide, SVG included.
- Subfolders are not searched.

A missing or unusable file does not block anything: the plugin draws a simple emblem in the color of the rank instead.
