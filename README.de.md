![Sieben Comic-Gesichter, jedes aus drei Streifen verschiedener Figuren zusammengesetzt](assets/header.png)

# Medley

[English](README.md) | Deutsch

Medley ist eine Erweiterung für [Seanime](https://github.com/5rahim/seanime), einen Medienserver für Anime. Sie sucht jede Folge in deiner Wunschsprache und nimmt deine nächste Wahl, wenn keine Quelle sie hat. Du fügst eine Datei hinzu und bekommst 45 Streaming-Quellen als einen einzigen Eintrag.

**Synchro in 22 Sprachen:** Arabisch, Chinesisch (Mandarin), Deutsch, Englisch, Filipino/Tagalog, Französisch, Hindi, Indonesisch, Italienisch, Japanisch, Kannada, Koreanisch, Malayalam, Polnisch, Portugiesisch, Russisch, Spanisch, Tamil, Telugu, Thailändisch, Ukrainisch, Vietnamesisch.

**Untertitel in 54 Sprachen:** alle von oben außer Kannada, dazu 33 weitere.

<details>
<summary>Alle 54 Untertitelsprachen</summary>

Albanisch, Arabisch, Baskisch, Bengalisch, Bosnisch, Bulgarisch, Chinesisch, Dänisch, Deutsch, Englisch, Estnisch, Filipino/Tagalog, Finnisch, Französisch, Galicisch, Georgisch, Griechisch, Hebräisch, Hindi, Indonesisch, Isländisch, Italienisch, Japanisch, Katalanisch, Koreanisch, Kroatisch, Lettisch, Litauisch, Malaiisch, Malayalam, Mazedonisch, Mongolisch, Niederländisch, Norwegisch, Persisch, Polnisch, Portugiesisch, Rumänisch, Russisch, Schwedisch, Serbisch, Singhalesisch, Slowakisch, Slowenisch, Spanisch, Tamil, Telugu, Thailändisch, Tschechisch, Türkisch, Ukrainisch, Ungarisch, Urdu, Vietnamesisch.

</details>

Dass eine Sprache hier steht, heißt nicht, dass es sie bei jeder Serie gibt. [So oft gab es eine Synchro.](#so-oft-gab-es-eine-synchro)

## Installieren

Du brauchst ein laufendes Seanime. Getestet ist Medley mit Version 3.10.5.

1. Öffne in Seanime die Seite **Extensions** und klicke auf **Add extensions**.
2. Füge unter **Install from URL** diese Adresse ein:

   ```
   https://raw.githubusercontent.com/Lampe332/seanime-medley/main/klangspur.json
   ```

3. Klicke auf **Find**, dann auf **Install**.

Medley steht jetzt auf der Seite **Extensions** unter **Online streaming**.

## Sprachen einstellen und losschauen

Ab Werk startet Medley auf Japanisch mit deutschen Untertiteln, danach kommt Englisch. Willst du Deutsch hören, stell das zuerst um:

1. Klicke auf der Seite **Extensions** in der Medley-Karte auf das Regler-Symbol.
2. Wähle deine Sprachen und klicke auf **Save**.
3. Öffne einen Anime, geh auf den Reiter **Online streaming** und wähle **Medley**.
4. Wähle eine Folge. Sie startet in deiner 1. Wahl. Der Knopf **Switch to dub** von Seanime ändert daran am PC nichts.

<img src="assets/settings.png" width="576" alt="Einstellungen von Medley ab Werk: Language 1st choice Japanese, 2nd choice English, 3rd choice Japanese, Subtitle language German">

Die 2. und 3. Wahl darf **None** sein. **Automatic (most languages)** nimmt den Stream mit den meisten Tonspuren. **Fast (first source with several languages)** nimmt den ersten mit mehr als einer und steht nur bei der 1. Wahl.

## Sprache beim Schauen wechseln

Klicke unten rechts im Player auf das Kopfhörer-Symbol und wähle eine Sprache. Das Bild läuft weiter, nur der Ton wechselt. In der Liste steht jede Sprache, die zum laufenden Video passt.

Das Film-Symbol daneben zeigt jede Sprache, die Medley für die Folge gefunden hat, mit Quelle und Auflösung. Eine Auswahl dort lädt diesen Stream und macht an derselben Stelle weiter. Nimm es für eine Sprache, die beim Kopfhörer-Symbol fehlt. Die Auswahl bleibt für die nächsten Folgen. Mit Medley Player gilt sie nur für diese Serie, ohne ihn nimmt Seanime sie auch für andere Anime.

Die Liste beim Kopfhörer-Symbol braucht Seanime auf dem üblichen Port 43211, ohne Server-Passwort und ohne den strengen Sicherheitsmodus. Sonst zeigt nur das Film-Symbol alle Sprachen, und ein Video mit mehreren Tonspuren startet auf Japanisch.

### Am PC empfohlen: Medley Player

Medley läuft auch ohne ihn, mit diesem kleinen Zusatz starten die Folgen aber früher. Deine 1. Wahl startet, sobald eine Quelle sie hat. Die anderen Sprachen kommen ins Menü, während du schaust. Alle Sprachen stehen hinter dem Kopfhörer-Symbol, die Auflösungen hinter dem Film-Symbol.

Er hilft auch bei Serien mit Hunderten Folgen. Seanime fragt jedes Plugin nach jeder Zeile der Folgenliste, One Piece fror dadurch bis zu 30 Sekunden ein. Medley Player fragt einmal für alle Zeilen.

Installiere ihn wie Medley, nur mit dieser Adresse, und klicke danach auf der Seite **Extensions** auf **Grant**:

```
https://raw.githubusercontent.com/Lampe332/seanime-medley/main/medley-player.json
```

Seanime zeigt dir vorher drei Erlaubnisse: den Player steuern, dein eigenes Seanime nach Streams fragen und ein Skript in der App ausführen. Das Skript behebt das Einfrieren bei langen Listen. Es sind ein paar feste Zeilen in [medley-player.js](player/medley-player.js), aus dem Internet lädt es nichts nach.

### Auf dem Handy

Dieselbe Datei läuft in Seanime Mobile ab Version 4.5.0, den Zusatz brauchst du dort nicht. Öffne die Einstellungen im Player und tippe auf **Qualität**, um eine Sprache zu wählen. **Several languages, see Audio** ist ein Video mit mehreren Tonspuren. Seine Sprachen stehen im Fenster für Untertitel und Ton.

Der Schalter für Sub und Dub zählt dort weiterhin. Sub ist Japanisch mit Untertiteln, Dub ist die erste deiner Sprachen, die nicht Japanisch ist.

Auf dem Handy, und am PC ohne Medley Player, sucht Medley etwa vier Sekunden, bevor eine Folge startet. Braucht eine Quelle länger, fehlt ihre Sprache im Menü, auch wenn es die Folge dort gibt.

## So wählt Medley die Sprache

<img src="assets/ranking.de.png" width="560" alt="Beispiel: 1. Deutsch, keine Quelle hat es. 2. Englisch, gefunden, also läuft das. 3. Japanisch, nicht mehr nötig.">

Für jede deiner Synchro-Sprachen fragt Medley die Quellen, die sie führen, und dazu vier, deren Streams oft mehrere Tonspuren haben. Erst wenn keine davon die Folge hat, kommt die nächste Sprache dran.

Bei Untertiteln gibt es eine Wahl statt drei. Medley sucht zuerst Untertitel, die du umschalten und ausschalten kannst, danach ein Video, bei dem deine Sprache fest im Bild steht.

## So oft gab es eine Synchro

<img src="assets/dub-coverage.de.png" width="640" alt="Synchro gefunden bei Folge 1 von 25 Serien: Englisch 25, Spanisch 25, Französisch 22, Deutsch 21, Portugiesisch 20, Arabisch 10, Thai 8, Ukrainisch 5, Polnisch 3.">

Ein Kästchen ist eine Serie. Englisch und Spanisch gab es bei allen, Französisch, Deutsch und Portugiesisch bei den meisten. Steht bei dir Polnisch oder Ukrainisch vorn, hörst du meistens deine 2. Wahl.

Mit Deutsch zuerst liefen alle 25 Videos an. Das war Version 0.20.0, noch ohne Sprachmenü. Seitdem dauert ein Start rund vier Sekunden. Für einige Sprachen fand sich gar keine frei zugängliche Quelle mit Synchro: Katalanisch, Niederländisch, Tschechisch, Türkisch, Ungarisch und die nordischen Sprachen.

Gemessen am 23. Dezember 2026. Die Zahlen für Untertitel und Filme stehen unter [Nachschlagen](#nachschlagen).

## Fragen

### Warum startet meine Synchro auf Japanisch?

Dein Seanime läuft auf einem anderen Port, mit Server-Passwort oder im strengen Sicherheitsmodus. Videos mit mehreren Tonspuren starten dann auf Japanisch. Klicke im Player auf das Kopfhörer-Symbol und wähle deine Sprache, oder installiere Medley Player wie oben beschrieben. Dauerhaft geht es in den Player-Einstellungen bei der bevorzugten Tonsprache. Dort steht ab Werk `jpn,jp,jap,japanese`.

### Warum fehlt eine Folge auf Deutsch?

Entweder gibt es keine Synchro davon, oder keine der 45 Quellen hat sie. Am häufigsten trifft es neue Folgen: Im Test hatten 21 von 25 Serien eine deutsche Synchro bei Folge 1, bei der neuesten Folge waren es nur 17. Medley spielt dann deine nächste Wahl. Angekündigte Folgen, die noch nicht erschienen sind, stehen nicht in der Liste.

### Es lädt nichts. Was kann ich tun?

- War der Anime beim Umstellen der Sprachen schon offen, klicke dort auf **Cache > Empty stream cache**.
- „No source has this episode in your languages“ heißt, dass keine deiner Sprachen gefunden wurde. Stell eine 2. oder 3. Wahl ein.
- Hängt eine Quelle, bricht Medley sie nach wenigen Sekunden ab und fragt die anderen. Eine Quelle, die ohne Ergebnis hängt, bleibt bei dieser Serie zehn Minuten außen vor, ein zweiter Versuch überspringt sie also.
- Fehlt der Reiter **Online streaming**, schalte ihn unter **Settings > Online Streaming** ein.

### Wie aktualisiere ich Medley?

Klicke auf der Seite **Extensions** auf **Check for updates**, dann auf **Update all**. Deine Spracheinstellungen bleiben erhalten.

Hattest du die Datei von Hand in den Ordner `extensions` gelegt, installiere Medley einmal über die Adresse oben.

### Warum passt der Ton nicht zur Angabe?

Die Angaben stammen aus den Streams und von den Quellen. Medley hört den Ton nicht ab, eine Angabe kann also falsch sein.

## Woher die Videos kommen

Medley speichert und hostet keine Videos. Es fragt fremde Webseiten ab und gibt deren Streams an Seanime weiter. Auf das Angebot dieser Seiten hat es keinen Einfluss. Ob du sie nutzen darfst, hängt vom Recht in deinem Land ab. Das zu prüfen ist deine Sache.

Medley ist kein Projekt des Seanime-Teams und wird von ihm nicht unterstützt.

## Nachschlagen

<details>
<summary>Synchro-Quellen je Sprache</summary>

| Sprache | Quellen |
|---|---|
| Deutsch | AniWorld, AniToast. Bei Filmen auch Filmpalast, xCine |
| Englisch | Anikoto, AnimeSalt, Anime-Sama, AnimeGG, AnimeX |
| Japanisch | AnimeSalt |
| Französisch | Anime-Sama, Voiranime, VoiranimeRip |
| Spanisch | AnimeAV1, LatAnime, AnimeJL, JKAnime |
| Italienisch | AnimeUnity, AnimeSaturn, AnimeWorld, AnimeUnion |
| Portugiesisch | AniTube, AnimesOnline, MeusAnimes |
| Russisch | AniLibria, AnimeVost |
| Ukrainisch | UAFIX |
| Arabisch | StarDima |
| Vietnamesisch | PhimAPI |
| Chinesisch (Mandarin) | Zhongwen, nur wenige Titel |
| Thailändisch | Anime108 |
| Hindi, Tamil, Telugu, Kannada, Malayalam | AnimeSalt, WatchAnimeWorld |
| Indonesisch, Koreanisch, Polnisch, Filipino/Tagalog | Nur die vier Quellen im Absatz unter der Tabelle |

Bei jeder Sprache außer Malayalam fragt Medley auch KickAssAnime, Anikoto, AniZone und Anikage. Deren Streams haben oft mehrere Tonspuren.

</details>

<details>
<summary>Untertitel-Quellen je Sprache</summary>

Medley fragt zuerst KickAssAnime, Anikoto, AniZone und Anikage, weil du deren Untertitel umschalten und ausschalten kannst. Hat keine davon deine Sprache, sucht Medley eine Quelle, bei der die Untertitel fest im Bild stehen:

| Sprache | Quellen mit eingebrannten Untertiteln |
|---|---|
| Deutsch | AniWorld, AniToast |
| Italienisch | AnimeUnity, AnimeSaturn, AnimeWorld, AnimeUnion |
| Spanisch | AnimeAV1, TioAnime, AnimeJL, JKAnime |
| Französisch | Voiranime, VoiranimeRip |
| Portugiesisch | AniTube, AnimesOnline, MeusAnimes |
| Russisch | AnimeJoy |
| Ukrainisch | UAFIX |
| Polnisch | AnimeZone, Docchi |
| Serbisch | AnimeBalkan |
| Türkisch | PuffyTR |
| Arabisch | Shahiid, RistoAnime |
| Hebräisch | AnimeIL |
| Indonesisch | Oploverz, Samehadaku, AnimeIndo |
| Vietnamesisch | PhimAPI |
| Thailändisch | Anime108 |
| Chinesisch | Zhongwen |

Bei allen anderen Untertitelsprachen kommt es darauf an, was die vier umschaltbaren Quellen mitbringen. Dazu kommen Spuren aus der Bibliothek OpenSubtitles, aber nur, wenn ihre Zeiten zum Stream passen. Im Player heißen die Spuren zum Beispiel „German“ oder „Spanish (Latin America)“, deine steht an erster Stelle.

</details>

<details>
<summary>Alle Testergebnisse</summary>

Version 0.20.0 mit den Sprachen ab Werk (Deutsch zuerst), 23. Dezember 2026. Jedes Video in diesen Tests lief an und zeigte ein Bild.

| Test | Sprache | Startzeit: Mittel, längste |
|---|---|---|
| Synchro, 25 Serien, Folge 1 | 21 Deutsch, 4 Englisch | 2,5 s, 7,2 s |
| Synchro, 25 Serien, neueste Folge | 17 Deutsch | 3,0 s, 11,2 s |
| Synchro, 7 Filme | 7 Deutsch | 2,3 s, 3,3 s |
| Untertitel, 25 Serien, Folge 1 | 23 mit deutschen Untertiteln, 2 nur Englisch | 3,1 s, 8,5 s |

Andere Sprachen, Folge 1 von 25 Serien, Synchro auf Englisch und Spanisch mit Version 0.20.0, der Rest mit Zwischenständen kurz vor 0.18.0. Die Zahl sagt, bei wie vielen Serien die Sprache gefunden wurde:

| Sprache | Synchro | Untertitel |
|---|---|---|
| Englisch | 25 | nicht getestet |
| Spanisch | 25 | 25 |
| Französisch | 22 | 23 |
| Portugiesisch | 20 | 21 |
| Arabisch | 10 | nicht getestet |
| Thailändisch | 8 | nicht getestet |
| Ukrainisch | 5 | 4 |
| Polnisch | 3 | nicht getestet |
| Türkisch | nicht im Angebot | 21 |
| Indonesisch | nicht getestet | 19 |
| Russisch | nicht getestet | 17 |
| Rumänisch | nicht im Angebot | 6 |
| Ungarisch | nicht im Angebot | 3 |

Die Quellen sind Webseiten, die sich ändern, deine Ergebnisse können also abweichen.

</details>

<details>
<summary>Adapter aus Erweiterungen anderer Autoren</summary>

8 der 45 Adapter beruhen auf Seanime-Erweiterungen anderer Autoren. Einige davon ändert Medley, zum Beispiel damit eine Synchro-Anfrage nie eine Folge mit Untertiteln liefert. Die anderen 37 sind für Medley geschrieben.

Diese stehen unter der MIT-Lizenz:

- Anikoto von aquaryuo (Aqua), [aquaryuo/seanime](https://github.com/aquaryuo/seanime)
- Anime-Sama von Rafou376, [rafou376/seanime-pl](https://github.com/rafou376/seanime-pl)
- AnimeAV1 von jabifx & yerasuu, [Pal-droid/Seanime-Providers](https://github.com/Pal-droid/Seanime-Providers)
- AnimeGG, AniTube von Pal, [Pal-droid/Seanime-Providers](https://github.com/Pal-droid/Seanime-Providers)
- AnimeUnion von Pal, [Seanime-contributions/Seanime-Providers](https://github.com/Seanime-contributions/Seanime-Providers)
- AnimeUnity, AnimeSaturn von kRYstall9, [kRYstall9/Seanime-streaming-providers](https://github.com/kRYstall9/Seanime-streaming-providers)

Die MIT-Lizenztexte stehen in der klangspur.json. Chinesische Titel stammen aus [bangumi-data](https://github.com/bangumi-data/bangumi-data) (CC BY).

</details>

## Selbst bauen

Im Repository liegen der Quelltext und die fertige `klangspur.json`. Mit Node.js (getestet mit Version 24):

```
npm install
npm run build
npm test
```

In `src/providers` liegt eine Datei je Quelle.

## Stand und Lizenz

Diese Seite beschreibt Version 0.24.2 und Medley Player 2.3.0. Auf einem Pixel Tablet mit Seanime Mobile wurde Medley mit einer Handvoll Serien getestet, nicht mit der ganzen Liste.

Medley ist von Lampe und steht unter der [GPL-3.0](LICENSE). Die acht oben genannten Adapter anderer Autoren behalten ihre MIT-Lizenz.
