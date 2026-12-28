![Seven cartoon faces, each put together from three strips of different characters](assets/header.png)

# Medley

English | [Deutsch](README.de.md)

Medley is a streaming extension for [Seanime](https://github.com/5rahim/seanime). It searches 45 sources for each episode and plays it in the language you want. If nobody has that language, you get your next choice.

Dubs come in 22 languages, subtitles in 54. [Full lists](DETAILS.md)

## Install

You need one address, for computer and phone:

```
https://raw.githubusercontent.com/Lampe332/seanime-medley/main/klangspur.json
```

**On a computer:** open **Extensions > Add extensions** in Seanime. Paste the address under **Install from URL**, then click **Find** and **Install**.

**On your phone:** you need Seanime Mobile 4.5.0 or newer. Open **More > Extensions** and tap the **+** at the top. Paste the address under **From a link**, then tap **Find extension** and **Install**.

To save episodes for offline, tap the download arrow next to **Sub** and **Dub** on the anime's page. The subtitles are saved with them. Medley saves the language shown under **Server**. Pick yours there once and the app remembers it.

## Pick your languages

Medley starts in Japanese with German subtitles. To change that, click the slider icon on the Medley card, choose your languages and click **Save**.

<img src="assets/preferences.png" width="320" alt="Medley preferences with French, English and Japanese as 1st, 2nd and 3rd choice and French subtitles">

Then open an anime, go to **Online streaming** and select **Medley**.

## Switch while watching

- **Headphones icon:** change the language.
- **Film icon:** change the resolution. Without [Medley Player](#medley-player-optional), the languages are here too.
- **On your phone:** open **Subtitles & audio** in the player. Older versions of the app list the languages under **Server**.

## Will it have my language?

<img src="assets/dub-coverage.png" width="560" alt="Dubs found for episode 1 of 25 series: English 25, Spanish 25, French 22, German 21, Portuguese 20, Arabic 10, Thai 8, Ukrainian 5, Polish 3">

One block is one series, tested on 23 December 2026. New episodes often don't have a dub yet.

## Medley Player (optional)

A small add-on for computers. Medley works without it, and your phone doesn't need it. With it, episodes start sooner and long shows like One Piece don't freeze the window.

Install it the same way with this address, then click **Grant**:

```
https://raw.githubusercontent.com/Lampe332/seanime-medley/main/medley-player.json
```

It asks for three permissions: controlling the player, talking to your own Seanime, and running [a short script](player/medley-player.js) for long episode lists.

## If something goes wrong

- **Nothing loads:** click **Cache > Empty stream cache** on the anime's page and add a 2nd or 3rd choice.
- **The dub starts in Japanese:** pick your language with the headphones icon, or install [Medley Player](#medley-player-optional).
- **No Online streaming tab:** turn it on under **Settings > Online Streaming**.
- **Wrong language label:** labels come from the sources, and some are wrong.
- **Update:** **Extensions > Check for updates > Update all**. Your languages stay saved.

## Good to know

Medley doesn't host any videos, it only passes on streams from other websites. Whether you may use them depends on the law where you live. Medley isn't made by the Seanime team.

Made by Lampe, [GPL-3.0](LICENSE). Eight sources build on MIT-licensed work by aquaryuo, Rafou376, jabifx, yerasuu, Pal and kRYstall9. [Credits](DETAILS.md#adapters-based-on-other-peoples-extensions)

To build it yourself: `npm install`, `npm run build`, `npm test`.
