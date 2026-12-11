# Albion Crafter Link

A small program that reads your own market buys and sales from Albion Online while you play and hands them to the
[Tracker](https://poseidondream.github.io/Albion-crafter/tracker.html), so you don't type them in. How to set it up
as a player: [HOW-TO-USE.txt](HOW-TO-USE.txt) or the [download page](https://poseidondream.github.io/Albion-crafter/app.html#link).

## What it reads

It listens to the game's traffic on UDP port 5056 (with Npcap on Windows, libpcap elsewhere). It never sends
anything to the game or changes what the game sends, and it uploads nothing.

| You do in the game | The Link reads | Tracker entry |
|---|---|---|
| Buy now | the market's order list (JSON per order: id, item, price), then your buy of one order and the game's answer | Bought materials (or empty journals), Instant |
| Sell now | the buy orders listed, then your sale into one and the game's answer | Sold what you crafted (or full journals, or leftover materials), Instant |
| A buy order fills | its market mail: the mail list gives the kind and market, opening it gives amount, item and silver | Bought materials, Order |
| You put up a sell order | your own orders in the market's list (your name as the seller), or all of them under My orders; each once | Sold what you crafted, Listed, waiting |
| A sell order fills, or ends part-sold | its market mail | Sold what you crafted, Order |

The game writes silver as 10,000 times the amount. A buy is recorded when the game confirms it (one it refuses is
dropped; one with no answer after 15 seconds is kept). Each mail is recorded once.

The game numbers its operations in one long list that game updates reshuffle. The Link ships a copy of the
[Albion Data Project's list](https://github.com/ao-data/albiondata-client/blob/master/client/operations.go) and
fetches the newest one when it starts (`-no-update` skips that). Which parameter holds what has also moved between
updates, so the order list and the mail list are recognised by what they hold, not by position.

## The feed

`http://127.0.0.1:47811`, on this computer only, read only:

- `GET /status`: `{ app, version, store, last, demo, interfaces, captureError, ops, lastGame, char, city, marketSeen, encrypted }`
- `GET /events?after=N&limit=200`: `{ store, last, events: [{ n, uid, at, type: buy|sell, how: now|order, item, quality, qty, price, city, loc, char, note, demo }] }`

Only `https://poseidondream.github.io`, the desktop app (`app://albion-crafter`) and `localhost` / `127.0.0.1` origins (for developing) may read it; any
other `Origin` and any `Host` but `127.0.0.1:47811` / `localhost:47811` get 403, so another site can't read it
even by pointing a name of its own at this computer. What it saw is kept in `events.jsonl` in its folder
(`-data`, by default `%APPDATA%\AlbionCrafterLink`, `~/Library/Application Support/AlbionCrafterLink` or
`~/.config/AlbionCrafterLink`), up to the last 5,000. `store` changes when that file is deleted, so the Tracker
starts counting again; the Tracker also remembers each trade's `uid`, so nothing is added twice.

## Building and testing

```bash
cd link
go test ./...
```

```bash
go build -o albion-crafter-link .
```

```bash
GOOS=windows GOARCH=amd64 go build -o AlbionCrafterLink.exe .
```

Linux and macOS builds need libpcap (`apt install libpcap-dev`); the Windows build needs nothing extra.
The desktop app (`desktop/`) carries its own build of the Link and starts it with `-data <app folder> -exit-with <app pid>`,
so it stops when the app closes. `go build -tags nopcap` builds one without capture, for trying the Tracker with `-demo` (made-up trades through the
same reading code, filed under a run called "Link demo"). `-allow-origin http://example.test` lets another site read
the feed while developing.

GitHub Actions (`.github/workflows/link.yml`) tests and builds it for all three systems when `link/` changes on
main and publishes a release named after `VERSION`. To ship a new version, raise the number in `VERSION`. On a pull
request it only tests and builds (the builds can be downloaded from the run's page); nothing is published.

`photon/` (reading the game's packets) and `operations.txt` come from the
[Albion Data Client](https://github.com/ao-data/albiondata-client), MIT licence: see `LICENSE-albiondata-client`.
