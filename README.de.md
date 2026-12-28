![Sieben Comic-Gesichter, jedes aus drei Streifen verschiedener Figuren zusammengesetzt](assets/header.png)

# Medley

[English](README.md) | Deutsch

Medley ist eine Streaming-Erweiterung für [Seanime](https://github.com/5rahim/seanime). Sie sucht jede Folge in 45 Quellen und spielt sie in deiner Wunschsprache. Hat keine Quelle diese Sprache, kommt deine nächste Wahl.

Synchros gibt es in 22 Sprachen, Untertitel in 54. [Ganze Listen](DETAILS.de.md)

## Installieren

Du brauchst nur eine Adresse, am PC und am Handy dieselbe:

```
https://raw.githubusercontent.com/Lampe332/seanime-medley/main/klangspur.json
```

**Am PC:** Öffne in Seanime **Extensions > Add extensions**. Füge die Adresse unter **Install from URL** ein und klicke auf **Find**, dann auf **Install**.

**Am Handy:** Du brauchst Seanime Mobile ab 4.5.0. Öffne **Mehr > Erweiterungen** und tippe oben auf das **+**. Füge die Adresse unter **Über einen Link** ein, tippe auf **Erweiterung suchen** und dann auf **Installieren**.

Willst du Folgen offline schauen, tippe auf der Seite des Anime neben **Sub** und **Dub** auf den Download-Pfeil. Die Untertitel werden mitgespeichert. Gespeichert wird die Sprache, die unter **Server** steht. Wähl deine dort einmal aus, die App merkt sie sich.

## Sprachen einstellen

Medley startet auf Japanisch mit deutschen Untertiteln. Willst du Deutsch hören, klicke in der Medley-Karte auf das Regler-Symbol, wähle deine Sprachen und klicke auf **Save**.

<img src="assets/settings.png" width="360" alt="Einstellungen von Medley ab Werk: 1. Wahl Japanisch, 2. Wahl Englisch, 3. Wahl Japanisch, Untertitel Deutsch">

Öffne dann einen Anime, geh auf **Online streaming** und wähle **Medley**.

## Beim Schauen wechseln

- **Kopfhörer-Symbol:** Sprache wechseln.
- **Film-Symbol:** Auflösung wechseln. Ohne [Medley Player](#medley-player-freiwillig) stehen hier auch die Sprachen.
- **Am Handy:** Im Player **Untertitel & Ton** öffnen. Ältere Versionen der App zeigen die Sprachen unter **Server**.

## Gibt es meine Sprache?

<img src="assets/dub-coverage.de.png" width="560" alt="Synchro gefunden bei Folge 1 von 25 Serien: Englisch 25, Spanisch 25, Französisch 22, Deutsch 21, Portugiesisch 20, Arabisch 10, Thai 8, Ukrainisch 5, Polnisch 3">

Ein Kästchen ist eine Serie, getestet am 23. Dezember 2026. Neue Folgen haben oft noch keine Synchro.

## Medley Player (freiwillig)

Ein kleiner Zusatz für den PC. Medley läuft auch ohne ihn, und am Handy brauchst du ihn nicht. Mit ihm starten Folgen früher, und das Fenster friert bei langen Serien wie One Piece nicht ein.

Installiere ihn genauso mit dieser Adresse und klicke danach auf **Grant**:

```
https://raw.githubusercontent.com/Lampe332/seanime-medley/main/medley-player.json
```

Er fragt nach drei Erlaubnissen: den Player steuern, mit deinem eigenen Seanime reden und [ein kurzes Skript](player/medley-player.js) für lange Folgenlisten ausführen.

## Wenn etwas nicht klappt

- **Es lädt nichts:** Klicke beim Anime auf **Cache > Empty stream cache** und stell eine 2. oder 3. Wahl ein.
- **Die Synchro startet auf Japanisch:** Wähle deine Sprache beim Kopfhörer-Symbol oder installiere [Medley Player](#medley-player-freiwillig).
- **Der Reiter Online streaming fehlt:** Schalte ihn unter **Settings > Online Streaming** ein.
- **Die Sprache ist falsch beschriftet:** Die Angaben kommen von den Quellen, manche stimmen nicht.
- **Aktualisieren:** **Extensions > Check for updates > Update all**. Deine Sprachen bleiben gespeichert.

## Gut zu wissen

Medley hostet keine Videos, es gibt nur Streams von anderen Webseiten weiter. Ob du sie nutzen darfst, hängt vom Recht in deinem Land ab. Medley ist kein Projekt des Seanime-Teams.

Von Lampe, [GPL-3.0](LICENSE). Acht Quellen beruhen auf MIT-lizenzierter Arbeit von aquaryuo, Rafou376, jabifx, yerasuu, Pal und kRYstall9. [Danksagung](DETAILS.de.md#adapter-aus-erweiterungen-anderer-autoren)

Selbst bauen: `npm install`, `npm run build`, `npm test`.
