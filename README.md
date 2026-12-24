![Seven cartoon faces, each put together from three strips of different characters](assets/header.png)

# Medley

English | [Deutsch](README.de.md)

Medley is an extension for [Seanime](https://github.com/5rahim/seanime), a media server for anime. It looks for each episode in the language you pick, and in your next choice if no source has it. You add one file and get 45 streaming sources as a single entry.

**Dubs in 22 languages:** Arabic, Chinese (Mandarin), English, Filipino/Tagalog, French, German, Hindi, Indonesian, Italian, Japanese, Kannada, Korean, Malayalam, Polish, Portuguese, Russian, Spanish, Tamil, Telugu, Thai, Ukrainian, Vietnamese.

**Subtitles in 54 languages:** all of the above except Kannada, plus 33 more.

<details>
<summary>All 54 subtitle languages</summary>

Albanian, Arabic, Basque, Bengali, Bosnian, Bulgarian, Catalan, Chinese, Croatian, Czech, Danish, Dutch, English, Estonian, Filipino/Tagalog, Finnish, French, Galician, Georgian, German, Greek, Hebrew, Hindi, Hungarian, Icelandic, Indonesian, Italian, Japanese, Korean, Latvian, Lithuanian, Macedonian, Malay, Malayalam, Mongolian, Norwegian, Persian, Polish, Portuguese, Romanian, Russian, Serbian, Sinhala, Slovak, Slovenian, Spanish, Swedish, Tamil, Telugu, Thai, Turkish, Ukrainian, Urdu, Vietnamese.

</details>

Being on the list does not mean every series has it. [See how often a dub was found.](#how-often-a-dub-was-found)

## Install

You need a working Seanime. Medley was tested with version 3.10.5.

1. In Seanime, open the **Extensions** page and click **Add extensions**.
2. Under **Install from URL**, paste this address:

   ```
   https://raw.githubusercontent.com/Lampe332/seanime-medley/main/klangspur.json
   ```

3. Click **Find**, then **Install**.

Medley is now on the **Extensions** page, under **Online streaming**.

## Set your languages first

Medley comes set to German, then English, then Japanese, with German subtitles. If you want anything else, change that before you watch:

1. On the **Extensions** page, click the slider icon on the Medley card.
2. Choose your languages and click **Save**.
3. Open an anime, go to the **Online streaming** tab and select **Medley**.
4. Pick a language from the menu next to **Medley**, or click **Switch to dub** to start in your 1st choice. Otherwise you get Japanese audio with subtitles.

<img src="assets/preferences.png" width="400" alt="Medley preferences, set to French, English and Japanese as 1st, 2nd and 3rd dub choice and to French subtitles. Below each menu Seanime shows the default: German, English, Japanese, German.">

The 2nd and 3rd choice can be **None**. **Automatic (most languages)** picks the stream with the most audio tracks. **Fast (first source with several languages)** takes the first one that has more than one, and is only there for the 1st choice.

## Switch languages while watching

The menu next to **Medley** above the player lists every language Medley found for the episode, dubs and Japanese alike. Pick one and the video carries on at the same spot. It makes no difference whether you are in dub or sub mode.

Seanime remembers your pick and uses it for other anime too. If an episode doesn't have that language, it starts as usual.

**More languages (headphones menu)** is a single stream with several audio tracks. It starts in Japanese, and you change the track with the headphones icon in the player.

Medley spends about four seconds looking before an episode starts. A source that takes longer is missing from the menu, even if it has the episode.

## How Medley picks a language

<img src="assets/ranking.png" width="560" alt="Example: 1. French, no source has it. 2. English, found, so this one plays. 3. Japanese, no longer needed.">

For each of your dub languages, Medley asks the sources that carry it, plus four whose streams often have several audio tracks. It moves on to the next language only if none of them has the episode.

Subtitles have one choice instead of three. Medley first looks for subtitles you can switch off or change, then for a video with your language burned into the picture.

## How often a dub was found

<img src="assets/dub-coverage.png" width="640" alt="Dubs found for episode 1 of 25 series: English 25, Spanish 25, French 22, German 21, Portuguese 20, Arabic 10, Thai 8, Ukrainian 5, Polish 3.">

One block is one series. English and Spanish were there for all of them, French, German and Portuguese for most. If your 1st choice is Polish or Ukrainian, expect to hear your 2nd choice most of the time.

With German first, all 25 videos played. That was version 0.20.0, before the language menu; since then an episode takes about four seconds to start. For some languages no freely accessible source with dubs turned up at all: Catalan, Czech, Dutch, Hungarian, Turkish and the Nordic languages.

Measured on 23 December 2026. The numbers for subtitles and movies are in [Reference](#reference).

## Questions

### Why does my dub start in Japanese?

Some streams have several audio tracks, and Seanime's player starts those in Japanese. Click the headphones icon in the player and pick your language. To make it permanent, change the preferred audio language in the player settings. It is `jpn,jp,jap,japanese` by default.

### Why is an episode missing in my language?

Either there is no dub of it, or none of the 45 sources has it. New episodes are hit most: in the test, 21 of 25 series had a German dub of episode 1, but only 17 had one of the latest episode. Medley then plays your next choice. Episodes that have been announced but not released are not listed.

### Nothing loads. What can I do?

- If you changed your languages while the anime was open, click **Cache > Empty stream cache** there.
- "No source has this episode in your languages" means that none of your choices was found. Add a 2nd or 3rd choice, or click **Switch to subs**.
- If a source hangs, Medley drops it after a few seconds and asks the others. A source that hangs without a result is left out for ten minutes for that series, so a second try skips it.
- If the **Online streaming** tab is missing, turn it on under **Settings > Online Streaming**.

### How do I update Medley?

On the **Extensions** page, click **Check for updates**, then **Update all**. Your language settings stay as they are.

If you had put the file into the `extensions` folder by hand, install it once from the address above.

### Why does the audio not match the label?

Labels come from the streams and the sources. Medley does not listen to the audio, so a label can be wrong.

## Where the videos come from

Medley does not store or host any videos. It asks third-party websites and passes their streams to Seanime. It has no influence on what those sites offer. Whether you may use them depends on the law where you live, and checking that is your responsibility.

Medley is not made or endorsed by the Seanime team.

## Reference

<details>
<summary>Dub sources for each language</summary>

| Language | Sources |
|---|---|
| German | AniWorld, AniToast. Movies also Filmpalast, xCine |
| English | Anikoto, AnimeSalt, Anime-Sama, AnimeGG, AnimeX |
| Japanese | AnimeSalt |
| French | Anime-Sama, Voiranime, VoiranimeRip |
| Spanish | AnimeAV1, LatAnime, AnimeJL, JKAnime |
| Italian | AnimeUnity, AnimeSaturn, AnimeWorld, AnimeUnion |
| Portuguese | AniTube, AnimesOnline, MeusAnimes |
| Russian | AniLibria, AnimeVost |
| Ukrainian | UAFIX |
| Arabic | StarDima |
| Vietnamese | PhimAPI |
| Chinese (Mandarin) | Zhongwen, only a few titles |
| Thai | Anime108 |
| Hindi, Tamil, Telugu, Kannada, Malayalam | AnimeSalt, WatchAnimeWorld |
| Indonesian, Korean, Polish, Filipino/Tagalog | Only the four sources named below |

For every language except Malayalam, Medley also asks KickAssAnime, Anikoto, AniZone and Anikage. Their streams often carry several audio tracks.

</details>

<details>
<summary>Subtitle sources for each language</summary>

Medley asks KickAssAnime, Anikoto, AniZone and Anikage first, because you can switch their subtitles off or to another language. If none of them has yours, it looks for a source with burned-in subtitles:

| Language | Sources with burned-in subtitles |
|---|---|
| German | AniWorld, AniToast |
| Italian | AnimeUnity, AnimeSaturn, AnimeWorld, AnimeUnion |
| Spanish | AnimeAV1, TioAnime, AnimeJL, JKAnime |
| French | Voiranime, VoiranimeRip |
| Portuguese | AniTube, AnimesOnline, MeusAnimes |
| Russian | AnimeJoy |
| Ukrainian | UAFIX |
| Polish | AnimeZone, Docchi |
| Serbian | AnimeBalkan |
| Turkish | PuffyTR |
| Arabic | Shahiid, RistoAnime |
| Hebrew | AnimeIL |
| Indonesian | Oploverz, Samehadaku, AnimeIndo |
| Vietnamese | PhimAPI |
| Thai | Anime108 |
| Chinese | Zhongwen |

All other subtitle languages depend on what the four switchable sources offer, plus tracks from the OpenSubtitles library. Medley only adds a library track if its timing fits the stream. In the player the tracks have names like "German" or "Spanish (Latin America)", and yours comes first.

</details>

<details>
<summary>All test results</summary>

Version 0.20.0 with the default languages (German first), 23 December 2026. Every video in these tests started and showed a picture.

| Test | Language | Start time: average, longest |
|---|---|---|
| Dub, 25 series, episode 1 | 21 German, 4 English | 2.5 s, 7.2 s |
| Dub, 25 series, latest episode | 17 German | 3.0 s, 11.2 s |
| Dub, 7 movies | 7 German | 2.3 s, 3.3 s |
| Sub, 25 series, episode 1 | 23 with German subtitles, 2 English only | 3.1 s, 8.5 s |

Other languages, episode 1 of 25 series, English and Spanish dubs with version 0.20.0, the rest with builds made shortly before 0.18.0. The number says for how many series the language was found:

| Language | Dub | Subtitles |
|---|---|---|
| English | 25 | not tested |
| Spanish | 25 | 25 |
| French | 22 | 23 |
| Portuguese | 20 | 21 |
| Arabic | 10 | not tested |
| Thai | 8 | not tested |
| Ukrainian | 5 | 4 |
| Polish | 3 | not tested |
| Turkish | not offered | 21 |
| Indonesian | not tested | 19 |
| Russian | not tested | 17 |
| Romanian | not offered | 6 |
| Hungarian | not offered | 3 |

The sources are websites that change, so your results can differ.

</details>

<details>
<summary>Adapters based on other people's extensions</summary>

8 of the 45 adapters are based on Seanime extensions by other authors. Medley changes some of them, for example so that a dub request never returns a subtitled episode. The other 37 were written for Medley.

These have an MIT license:

- Anikoto by aquaryuo (Aqua), [aquaryuo/seanime](https://github.com/aquaryuo/seanime)
- Anime-Sama by Rafou376, [rafou376/seanime-pl](https://github.com/rafou376/seanime-pl)
- AnimeAV1 by jabifx & yerasuu, [Pal-droid/Seanime-Providers](https://github.com/Pal-droid/Seanime-Providers)
- AnimeGG, AniTube by Pal, [Pal-droid/Seanime-Providers](https://github.com/Pal-droid/Seanime-Providers)
- AnimeUnion by Pal, [Seanime-contributions/Seanime-Providers](https://github.com/Seanime-contributions/Seanime-Providers)
- AnimeUnity, AnimeSaturn by kRYstall9, [kRYstall9/Seanime-streaming-providers](https://github.com/kRYstall9/Seanime-streaming-providers)

The MIT license texts are included in klangspur.json. Chinese titles come from [bangumi-data](https://github.com/bangumi-data/bangumi-data) (CC BY).

</details>

## Build it yourself

The repository holds the source and the finished `klangspur.json`. With Node.js (tested with version 24):

```
npm install
npm run build
npm test
```

`src/providers` has one file per source.

## Status and license

This page describes version 0.21.0. Medley has not been tested on a device with Seanime Mobile yet.

Medley is made by Lampe and licensed under the [GPL-3.0](LICENSE). The eight adapters by other authors listed above keep their MIT license.
