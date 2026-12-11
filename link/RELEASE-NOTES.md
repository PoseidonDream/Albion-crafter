Albion Crafter Link reads your own market buys and sales from Albion Online while you play and fills in the
[Albion Crafter Tracker](https://poseidondream.github.io/Albion-crafter/tracker.html), so you don't type them in.

**Download:** Windows: `AlbionCrafterLink-windows.zip` (needs [Npcap](https://npcap.com)). macOS: `AlbionCrafterLink-macos.zip`. Linux: `AlbionCrafterLink-linux.tar.gz`.
How to set it up: `HOW-TO-USE.txt` in the download, or the [download page](https://poseidondream.github.io/Albion-crafter/app.html#link).

It only listens to the game's traffic on your computer (it never sends anything to the game or changes it) and
uploads nothing. Built from [`link/`](https://github.com/PoseidonDream/Albion-crafter/tree/main/link) by GitHub
Actions; `SHA256SUMS.txt` lists each file's checksum.

**New in 1.1:** the [Albion Crafter desktop app](https://poseidondream.github.io/Albion-crafter/app.html) can read the Link too, as well as the site.

**New in 1.2:** the Albion Crafter desktop app has the Link built in and starts it itself; `-exit-with <pid>` stops the Link when that program ends.

**New in 1.3:** sell orders you put up are sent to the Tracker as still listed (from the market's list, where your name shows as the seller, or from My orders), and they shrink as their mails say they sold.
