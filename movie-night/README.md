# 🎬 Movie Night

A voting screen for a movie night, run from your PC and projector:

1. **Your movies, from your PC.** Point the app at your movies folder. Every movie in it shows up with its poster and synopsis, found online automatically.
2. **Trailers when you ask.** A trailer only plays when you click **Watch trailer**. It streams from YouTube, and the app only uses full trailers (no teasers, reactions or reviews).
3. **The room votes from their phones.** A QR code goes up on the projector. Everyone ranks their **top 3**, and the results become the **watch order** for the night.
4. **▶ Play movie** opens the winning file in **VLC**, full screen.

## Quick start

You need [Node.js](https://nodejs.org) 18 or newer, and [VLC](https://www.videolan.org) is recommended.

```bash
cd movie-night
npm install
npm start
```

Open **http://localhost:3000/host** on your PC and put that window on the projector. The first time, a setup screen asks you three things:

1. **How people connect**: see the next section.
2. **Your movies folder**: browse to it, or paste its path, like `D:\Movies`.
3. **How people vote**: ranked top 3, or simple (one vote each).

You can change all of these later in **⚙ Settings** (press **S**).

## How people connect

| Option | Use it when | What guests do |
|---|---|---|
| 📶 **Same Wi-Fi as this PC** | At home or at a venue: any router, any number of people | Join the same Wi-Fi, then scan the QR code |
| 🔥 **This PC's hotspot** | There's no other Wi-Fi around | Join your PC's hotspot, then scan the QR code (about 8 phones max on Windows) |
| 🌍 **Over the internet** | People are on mobile data, or the Wi-Fi blocks devices from seeing each other | Just scan the QR code, from any network |

- **Wi-Fi QR code:** with the first two options, you can enter the Wi-Fi name and password once. The vote screen then shows a second QR code that joins phones to the Wi-Fi without anyone typing the password. The password is saved only on your PC, in `data/settings.json`.
- **Turning on the hotspot (Windows):** go to *Settings → Network & internet → Mobile hotspot* and switch it on.
- **Over the internet:** the app creates a free, secure link through Cloudflare. No account is needed, and the first time it downloads Cloudflare's small tunnel program. A 4-letter **room code** is built into the QR code, so only people in the room can vote. Your PC must stay online while voting is open.

> On Windows, the first time you run the app, click **Allow** when the firewall asks about Node.js, and tick *Private networks*.

## Your movies folder

The app scans the folder and its sub-folders for video files (.mp4, .mkv, .avi, .mov and others). It skips samples and extras, and turns file names into movie titles:

```
Dune.Part.Two.2024.1080p.WEB-DL.x264-YTS.mkv  →  Dune Part Two (2024)
Inception (2010)/movie.mkv                    →  Inception (2010)
```

- **New files** you add to the folder show up within 30 seconds. Your files are never moved or changed.
- **Settings → Lineup** has these controls:
  - Untick movies to leave them out of tonight's vote.
  - Use **Fix name** if a movie gets the wrong poster or synopsis. Adding the year usually fixes it, e.g. `Dune (1984)`.
  - Use **Trailer** to choose a specific YouTube trailer.
  - Add a movie by name if it isn't in your folder. It won't have a Play button.
- **Play movie** opens the file in VLC. If VLC isn't installed, it opens in your default video player.

## Voting

- **Ranked (top 3), the default:** everyone taps their 1st, 2nd and 3rd choice.
  - A 1st choice is worth **3 points**, a 2nd **2** and a 3rd **1**.
  - Movies are ordered by points. If two movies have the same points, the one with more 1st choices goes ahead.
- **Simple:** everyone picks one movie, and the order is most votes to fewest.

People can change their ballot until you close voting. Phones don't see the scores until you click **Reveal results**. If there's a tie at the top, click **Re-vote between these** to run a second round between just the tied movies.

## Keyboard

| Key | What it does |
|---|---|
| **1 / 2 / 3** | Lineup / Vote (QR code) / Results |
| **← →** or **Space** | Previous / next movie |
| **P** | Play the movie on screen in VLC |
| **T** | Watch its trailer |
| **N** | Try a different trailer |
| **F** | Full screen |
| **S** | Settings |
| **Esc** | Close |

## Better movie info (optional)

The app works without a key, using Wikipedia and YouTube search. For ratings, runtimes, genres, sharper posters and official trailers, get a free key at <https://www.themoviedb.org/settings/api> and start the app like this:

```bash
# Windows PowerShell
$env:TMDB_API_KEY="your_key"; npm start
# macOS / Linux
TMDB_API_KEY=your_key npm start
```

## Troubleshooting

- **Phones can't open the page:**
  - Check they're on the same Wi-Fi as the PC, not a guest network.
  - Check the firewall allows Node.js.
  - Or switch to **🌍 Over the internet**.
- **VLC isn't found:** if VLC is installed somewhere unusual, tell the app where with `VLC_PATH="C:\path\to\vlc.exe" npm start`.
- **A trailer won't play here:** some studios block playing their trailers outside YouTube. The player skips to the next one on its own. You can also press **N**, or click **Open on YouTube**.
- **Votes reset when the app restarts.** Your lineup and settings are kept.

## Tests

```bash
npm test
```
