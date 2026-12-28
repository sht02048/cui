# CUI brand

An agent shows three dots while it types. In the CUI mark, the third dot has grown into an orange pill, the shape of a button: the agent is typing, and what arrives is UI.

## Files

| File                                     | Use                                                        |
| ---------------------------------------- | ---------------------------------------------------------- |
| [`mark.svg`](mark.svg)                   | The mark on a light background                             |
| [`mark-dark.svg`](mark-dark.svg)         | The mark on a dark background                              |
| [`app-icon.svg`](app-icon.svg)           | The mark in Ink on Orange, for app and home screen icons   |
| [`wordmark.svg`](wordmark.svg)           | The name on a light background                             |
| [`wordmark-dark.svg`](wordmark-dark.svg) | The name on a dark background                              |
| [`lockup.svg`](lockup.svg)               | The mark and the name in one line, on a light background   |
| [`lockup-dark.svg`](lockup-dark.svg)     | The mark and the name in one line, on a dark background    |
| [`OFL.txt`](OFL.txt)                     | The license of Outfit, the font the wordmark is drawn from |

The wordmark is lowercase `cui` in Outfit 700, converted to paths, so it needs no font file.

The site uses these files. Its logo is `lockup.svg`. When you change `mark.svg` or `app-icon.svg`, update the copies in `apps/site/public` too: `favicon.svg` is the mark with a rule that turns the dots to Paper in dark mode, and `apple-touch-icon.png` is the app icon at 180 × 180 pixels without transparency.

## Colors

| Name   | Value     | Use                                                                    |
| ------ | --------- | ---------------------------------------------------------------------- |
| Ink    | `#171717` | Dots and letters on a light background, or all on Orange               |
| Paper  | `#fcfcfc` | Dots and letters on a dark background                                  |
| Orange | `#ff5800` | The pill on every other background, and the background of the app icon |

The app icon is the one place where the pill is not orange: on an Orange background, the whole mark is Ink.

## Lockup

- The mark is as tall as the x-height of the letters.
- The bottom of the mark sits on the baseline of the letters.
- The gap between the mark and the letters is 0.28em.

## Minimum size

- Mark: 16px, measured on the square canvas of the file.
- Lockup: 16px tall.

## Do not

- Add a shadow, a gradient, or motion.
- Change the color of the pill.
- Change the number of dots.
- Set the wordmark again in another font.
