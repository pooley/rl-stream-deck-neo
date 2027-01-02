# Intro

When your program starts, the provider of your MMR or the one that sends your [alerts](alerts.md), the keys of the plugin can appear one row after the other. The Infobar then shows an image of your own, before the usual display fades in.

It is off by default. Open the settings of the **MMR** action, check **Play an intro when your program starts**, then use **Play now** to try it.

## When it plays

At the first valid message after the provider was missing for at least 5 seconds. Starting the Stream Deck app while the provider already runs plays nothing. A provider on the same computer is noticed within a few seconds, depending on **Read every** for an HTTP address.

An HTTP provider counts as missing after three failed readings: a restart faster than that plays nothing.

## Infobar image

The Infobar stays black until the keys are there. Without an image, the usual display follows at once.

- **One image** (PNG, JPEG or SVG, 232 × 50 pixels) fades in, stays about a second, then fades out.
- **A folder of images** is an animation, played as it is at 10 images per second. The images are sorted by the numbers in their names, and limited to 100. Put the fades you want in the images themselves, and end on black.

## Keys that take part

The keys of this plugin, on the page that is open. Stream Deck does not let a plugin draw on the keys of other plugins, nor on a key whose image was chosen in the app: both stay as they are. Set the images of your keys in the panel of each key instead.
