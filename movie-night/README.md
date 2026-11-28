# 🎬 Movie Night

Run a movie night from your PC and projector:

1. **Show the lineup.** Type in movie names and it finds each one's poster and synopsis by itself.
2. **Play trailers.** They stream from YouTube, so you don't need any files on your PC.
3. **Let the room vote.** A QR code goes up on the projector, everyone scans it with their phone and taps a movie, and the votes appear on screen as they come in.
4. **Reveal the winner** on the projector and on everyone's phones.

## Quick start

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
cd movie-night
npm install
npm start
```

The terminal then shows two addresses:

```
Projector screen (open on this PC):  http://localhost:3000/host
Voting page (phones, via QR code):   http://192.168.1.42:3000/vote
```

Open the **projector screen** link in a browser on your PC, put it on the projector and press **F** to go full screen.

> **Phones must be on the same Wi-Fi as your PC.** The first time you run it on Windows, click **Allow** when the firewall asks about Node.js. Tick *Private networks*.

## Adding your movies

You can add movies in either of two ways:

- **On screen:** press **M** (or click ⚙) and type a name. You can paste several at once if you separate them with commas.
- **In the file:** edit `movies.txt` with one movie per line, then restart.

```
Inception
Dune (2021)                                   ← add the year if the wrong film shows up
Spirited Away | https://youtu.be/ByXuk9QqQkk  ← optional: pick the exact trailer
```

Movie details are saved in `data/cache.json`, so each movie is only looked up once. If a movie came out wrong, click **↻** next to it in the Manage panel to look it up again.

### Where the info comes from

| | Without a key (default) | With a free TMDB key |
|---|---|---|
| Synopsis | Wikipedia | TMDB |
| Poster | Wikipedia | TMDB (and a full-screen backdrop) |
| Rating, runtime, genres | — | ✓ |
| Trailer | First matches from a YouTube search | Official trailers |

It works without a key. For better info, get a free key at <https://www.themoviedb.org/settings/api> and start the app like this:

```bash
# macOS / Linux
TMDB_API_KEY=your_key npm start
# Windows PowerShell
$env:TMDB_API_KEY="your_key"; npm start
```

## Running the night

| Key | What it does |
|---|---|
| **1 / 2 / 3** | Lineup / Vote (QR code) / Results |
| **← →** or **Space** | Previous / next movie in the spotlight view |
| **T** | Play the trailer for the movie on screen |
| **N** | Try a different trailer |
| **F** | Full screen |
| **M** | Manage the lineup and votes |
| **Esc** | Close |

How a typical night goes:

1. **Lineup (1):** click the first movie, then use **→** to go through each one, reading the synopsis and pressing **T** for the trailer.
2. **Vote (2):** click **Open voting**. People scan the QR code and vote. Each phone gets one vote, and people can change it until voting closes. The bars update live, but phones don't see the counts.
3. Click **Reveal winner →**. The Results screen (3) shows the winner, and so does every phone.
4. If there's a tie, click **Re-vote between these**.

Only the PC running the app can open or close voting, reveal the result, or change the lineup. Phones can only vote.

## Troubleshooting

- **Phones can't open the page:** make sure they're on the same Wi-Fi network, not mobile data or a guest network. Check that the firewall allows Node.js. If the address in the QR code is wrong (for example because a VPN is running), set it yourself: `PUBLIC_URL=http://192.168.1.42:3000 npm start`.
- **A trailer says it can't be embedded:** some studios block playback on other sites. The player skips to the next match on its own. You can also press **N**, or click **Open on YouTube**.
- **Wrong movie found:** add the year, like `Dune (2021)`, or use a TMDB key.
- **Different port:** `PORT=8080 npm start`.

## Tests

```bash
npm test
```
