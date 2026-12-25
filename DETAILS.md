# Medley: details

[Back to the README](README.md) | [Deutsch](DETAILS.de.md)

## All 54 subtitle languages

Albanian, Arabic, Basque, Bengali, Bosnian, Bulgarian, Catalan, Chinese, Croatian, Czech, Danish, Dutch, English, Estonian, Filipino/Tagalog, Finnish, French, Galician, Georgian, German, Greek, Hebrew, Hindi, Hungarian, Icelandic, Indonesian, Italian, Japanese, Korean, Latvian, Lithuanian, Macedonian, Malay, Malayalam, Mongolian, Norwegian, Persian, Polish, Portuguese, Romanian, Russian, Serbian, Sinhala, Slovak, Slovenian, Spanish, Swedish, Tamil, Telugu, Thai, Turkish, Ukrainian, Urdu, Vietnamese.

## Dub sources for each language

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

## Subtitle sources for each language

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

## All test results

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

## Adapters based on other people's extensions

8 of the 45 adapters are based on Seanime extensions by other authors. Medley changes some of them, for example so that a dub request never returns a subtitled episode. The other 37 were written for Medley.

These have an MIT license:

- Anikoto by aquaryuo (Aqua), [aquaryuo/seanime](https://github.com/aquaryuo/seanime)
- Anime-Sama by Rafou376, [rafou376/seanime-pl](https://github.com/rafou376/seanime-pl)
- AnimeAV1 by jabifx & yerasuu, [Pal-droid/Seanime-Providers](https://github.com/Pal-droid/Seanime-Providers)
- AnimeGG, AniTube by Pal, [Pal-droid/Seanime-Providers](https://github.com/Pal-droid/Seanime-Providers)
- AnimeUnion by Pal, [Seanime-contributions/Seanime-Providers](https://github.com/Seanime-contributions/Seanime-Providers)
- AnimeUnity, AnimeSaturn by kRYstall9, [kRYstall9/Seanime-streaming-providers](https://github.com/kRYstall9/Seanime-streaming-providers)

The MIT license texts are included in klangspur.json. Chinese titles come from [bangumi-data](https://github.com/bangumi-data/bangumi-data) (CC BY).
