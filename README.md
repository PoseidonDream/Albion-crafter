# Albion Crafting Profits

**▶ Open the site: [poseidondream.github.io/Albion-crafter](https://poseidondream.github.io/Albion-crafter/)**
· [Refining planner](https://poseidondream.github.io/Albion-crafter/refining.html)
· [Trade between cities](https://poseidondream.github.io/Albion-crafter/trade.html)
· [Laborers](https://poseidondream.github.io/Albion-crafter/laborers.html)
· [Tracker](https://poseidondream.github.io/Albion-crafter/tracker.html)

**⬇ [Download the app](https://poseidondream.github.io/Albion-crafter/app.html)** for Windows and Linux: a program
of its own, apart from the site, with its own records, and it works without a connection. On a phone, add the site to
your home screen.

**⬇ [Albion Crafter Link](https://poseidondream.github.io/Albion-crafter/app.html#link)** fills the Tracker in from the
game while you play: what you pay for materials and what your crafts sell for, with no typing.

<a href="https://poseidondream.github.io/Albion-crafter/app.html"><img src="img/shot-wide-tracker.jpg" width="640" alt="The Tracker in the Albion Crafter app"></a>

A crafting profit calculator for Albion Online that covers everything you can craft or refine:
weapons, armor, off-hands, bags, capes, tools, gatherer gear, potions, food, cooking ingredients,
butchering, refining, mounts and furniture. Every tier (T1–T8) and enchantment (.0–.4) is included,
about 7,500 recipes in total.

For each item it shows whether it's **profitable without focus**, **profitable only with focus**, or a **loss**,
with profit per craft, margin, silver per focus point, and how many sell per day.

Prices load **live from the [Albion Online Data Project](https://www.albion-online-data.com/)** in your browser,
for the Americas, Europe or Asia server. You don't need to paste anything.

**Sales data counts every quality.** Crafted gear sells as Normal, Good, Outstanding, Excellent or Masterpiece, and
Normal is only about a third of sales (Good alone sells more). *Sold per day* counts all of them; the average sale price
uses Normal to Outstanding, which sell for about the same. Both cover the last 7 days, or the last 4 weeks when nothing
sold in the last 7 (marked "last 4 weeks"). On real Europe data (December 2026) this gave a sell price to 6% → 48% of T5–T6 spears in
Fort Sterling, and sales data to 0% → 71%.

**Sales data stops where the last player looked.** A city's sales history only reaches the last time someone with the
data client opened that item's history, often days ago, and the days since are missing, not days without sales. So for
an item that sold on at least 4 of the 7 days up to its last day of data, *sold per day* and the average price use those
7 days, and the item panel says how old they are ("data 6 days old"). Items that sell less often keep the rule above, so
a single old sale isn't stretched into a daily pace. On the December 2026 data, 2,016 of 2,481 steady sellers' history
ended 2 or more days back, and counting the missing days as zero had put their pace at a median of half the real one
(a fifth for 1 in 10). With *Sell within 7 days*, that capped 140 of 645 crafts by sales instead of 86, and the list's
total profit read 49M instead of 67M.

**Track what really happened.** The [Tracker](#tracker-what-a-craft-really-made) records what you actually paid and
sold for (materials, station fees, transport, journals, taxes) and compares it with the estimate. The site also
has a [desktop app of its own](#use-it-as-an-app) for Windows and Linux that works without a connection.

**Filling the gaps.** The data only exists where a player running the
[Albion Data Client](https://github.com/ao-data/albiondata-client) has looked at the market. If an item you care about
has no price, run the client, open that item in the city's market in game, then press **Refresh prices** here.

## Using it

The crafting page has two halves.

**Left: best crafts for this trip.** Pick a category, tiers and enchantments, then say how far you'll go:
*Cities to buy in, besides where you craft*: none, 1, 2 or anywhere. Type the **Silver to spend** and every item gets
as many crafts as that silver buys (materials, station fees and empty journals included), so the list is ranked by what
your silver earns on each. Each row shows how many crafts that is, its route (for example *Thetford → Martlock →
Lymhurst*), whether it pays with or only with focus, and how many sell a day. Items where one craft costs more than your
silver go to the end, priced for one craft. Leave the box empty to compare one craft of each. Each item is crafted in its bonus city unless you pick another under *More settings*.
Items with the same bonus in every city (city and artifact capes, furniture, mounts) are crafted in whichever city
makes that trip the most, and the item panel compares buying routes in that city. On real Europe data (December 2026,
the 14 city and artifact capes, T4–T8 .0–.3, 1M silver, 7 days) that makes 208 of them profitable instead of 165,
earning 72.3M instead of 47.0M, against always crafting in Caerleon.
**Sell within (days)** caps each item at what its sell city sells in that many days at the last 7 days' pace, so the
list ranks what you can actually sell in time instead of cheap items that would take weeks. Items with no sales there,
or fewer than one craft's worth, go to the end. With the silver box empty, each item gets all that sells in those days.
It starts at **7 days** (on the Refining page too). Clear the box for no limit; settings saved before the 7-day
default with the box empty were set to 7 once, and clearing it again sticks. Without a limit, 1M silver of an item
that sells less than one a day ranks by profits that would take a year to sell: on real Europe data (December 2026,
spears, cloth armor, plate helmets, bags, leather shoes and bows, T4–T8 .0–.2, 1M silver each), 13 of the top 20 took
over 30 days to sell and 5 had no sales at all where they were sold. With 7 days, none of the top 20 does.
Batches that would take more than 3 days (or the days you set) to sell at the current pace are marked *slow*. Click ☆ to add an item to
**★ Favorites** (in the category list) for a quick daily check, and **Download CSV** saves the list as a spreadsheet.

**Only what my levels craft** (next to the tiers) hides what your Destiny Board levels can't craft yet, once you've
entered levels on *Your levels* (until then everything shows, with a note pointing there). T2 and T3 need nothing; T4
needs the mastery at level 1, T5 at 10, T6 at 30, T7 at 60 and T8 at 100 (off-hands T8 at 76). A specialization level
counts as at least that much mastery, so a mastery box left blank hides nothing you've levelled. Refining tiers are
their own nodes: T4 is open, and a higher tier shows once you have its node, or the node below it at 100. City and
Avalonian capes, a few artifact items and furniture need no node: the game unlocks them for everyone. The list
counts what it hides (*16 beyond your levels*); turn the switch off to see everything, and an item you open anyway
says what its tier needs, with 🔒 on the locked tiers in its grid. The game files don't carry the unlock levels: they
come from community guides ([Albion wiki: Mastery](https://wiki.albiononline.com/wiki/Mastery),
[albionfreemarket.com](https://albionfreemarket.com/articles/view/how-much-fame-to-reach-level-100-in-albion-online-the-destiny-board-explained),
[albioncodex.com](https://www.albioncodex.com/guides/albion-online-destiny-board-planning)); where they disagree the
lower level counts, so nothing you can craft is hidden. Favorites always show.

**Craft for: Fame** crafts the same number of every item: type it in **Crafts to make**. Each item then says what to
buy for those crafts, after the return rate gives part of each craft's materials back (*To craft 25, buy 381 × Runite
Steel Bar, 229 × Hardened Leather, 25 × Master's Cursed Blades*), the fame they give and **silver per fame**: what the
batch loses after you sell it, per point of fame (+ when it makes silver as well). The list sorts by the cheapest fame.
Fame per craft is the crafting fame the game files give each craft for laborer journals (by tier, times the item's
fame factor for artifacts: 1,200 at T4, doubling each tier); Premium and other fame bonuses aren't added. Items no
journal takes (city capes, food, potions, mounts, refining) have no fame figure and go to the end.

**Find an item** matches every word you type, in any order: *adept claymore*, *claymore adept* and *t6 bag* all work.
Capitals, accents, apostrophes and Turkish letters don't matter, so *kilic*, *KILIÇ* and *kılıç* find the same swords
and *adepts* finds *Adept's*. In Turkish the English names and item IDs still work (*broadsword* finds *Ehil Geniş
Kılıcı*). Before, a Turkish name could only be found by typing its exact letters, though 7,022 of the 7,478 have a
Turkish letter, and two words found nothing unless they stood together in the name.

**Capes** has every cape type: the plain Cape and the city and artifact capes (Bridgewatch, Fort Sterling, Lymhurst,
Martlock, Thetford, Caerleon, Brecilien, Avalonian, Smuggler, Heretic, Undead, Keeper, Morgana and Demon). A city or
artifact cape is made from a plain cape of the same tier and enchantment, its crest, and faction hearts (1 at T4 and
T5, 3 at T6, 5 at T7, 10 at T8), Avalonian Energy for the Avalonian cape or Faerie Fire for the Brecilien cape. It
takes no focus, nothing is returned, and it keeps the plain cape's quality. Every part is bought at its market price,
hearts included: they trade on the market (about 24,000 to 42,000 silver each in Europe in December 2026), and a heart
you got for faction points could be sold there instead. The game's decorative capes aren't listed: they never reach
the market.

**Buy the base item or craft it** (in the item panel of a city or artifact cape, and of food made from flour, meat or
alcohol) shows both: buying the plain cape, or crafting it first in its own bonus city with its own return rate,
station fee and route, with the profit each way. A base item your levels can't craft says what it needs and is bought.
**Craft base items myself when that pays more** (there, or under *More settings*) makes the whole list do the same:
each item uses whichever way pays more, rows that craft theirs say *base item crafted*, and the trip gets a *Craft
first* stop. On real Europe data (December 2026, the city and artifact capes, T4–T8 .0–.3, 1M silver, 7 days, Capes
mastery 100) crafting the base cape paid more for 89 of them: 231 profitable instead of 229, earning 105.3M instead of
97.5M.

**From raw resources** (in the item panel): buy the raw resources, refine them in their bonus city, then craft. It
works backwards through the return rates at every step: the crafting returns set how many refined materials you need, and
the refining returns set how much raw resource to buy for them, so you buy less than the recipes add up to. Choose whether
the lower tier material each refining step needs (a T5 bar for a T6 bar) is bought refined or refined from raw too, all
the way down. **Use focus to refine** spends the focus your crafting leaves over, highest tier first. Type **Silver to
spend** (the silver set at the top, unless you type another amount here) and it finds the most crafts that silver pays for, raw resources, other materials and fees included, and shows
what to buy for them. It ends with what you spend, the profit, and how that compares with buying the refined materials.

**Today's plan** (above the list) is refining: unless your crafting levels are high, focus earns more there. It takes
every refined material (T2–T8, all enchantments), refined in its bonus city with the buy and sell choices saved on the
Refining page, and finds the best mix for your focus and the silver you set: focus goes to the most silver per focus
point first, then your silver to what pays best without focus, and no item beyond what its sell city sells in the days
you choose. Refining prices load when you open it. Click a row to open that material on the Refining page. Tick
**Include crafting** if your crafting levels are high, and the crafts in view join the plan too.

Sort the list by **Best return on silver** (profit for the silver you put in, per day it takes to sell; a 5% margin
that sells out in a day can beat 30% that takes a week) or by **Silver per hour** (set how long one trip takes you
under *More settings*).

**Right: the item you clicked.** On a phone or tablet (narrower than 1,180 px) the item sits below the list, so
tapping an item in the list or in *Today's plan* scrolls down to it, and **↑ Back to the list** at its top returns
to the row you tapped. (The scroll was meant to happen before but never did: the list redrew before the page checked
where the tap came from, so on a phone the item opened about 5,000 px below, out of sight.)

- **Every tier and enchantment** of that item with its profit per craft, so you can see which version pays best.
- **Your trip** as numbered stops: what to buy (or which buy orders to place) in each city, where to craft, where to sell,
  empty and full journals, what you spend and get, how many days the batch takes to sell, the return on your silver,
  silver per hour, and how much buying on the way earns compared with buying everything in the craft city. Orders show
  the price to post at (1 silver above the top buy order, 1 below the cheapest listing). A buy bigger than a day of that
  city's trading says how many days of trading it is: past 3 days a buy order may fill slowly, and buying now likely
  won't all be at that price, since the cheapest listing is often only a few. A material nobody bought there in the
  last 4 weeks is marked too. What's left over after the batch (the last craft's
  returns and rounding up) is listed and counted at its price. Below it, the same trip with fewer or more stops.
- **Make the materials yourself**: for each refined material (bars, planks, cloth, leather, blocks), what it costs to
  refine it yourself in its bonus city, with and without focus, against buying it, and the profit of the whole chain.
- **Enchant it yourself**: for .1 to .3, crafting the plain item and upgrading it with runes, souls and relics (the
  exact counts from the game files) against crafting it with enchanted materials, and which is cheaper. Both are
  bought the way the trip buys, in as many cities as *Cities to buy in* allows, and crafted where the trip crafts.
  (It used to buy only in the craft city, which left no cost for 168 of 870 enchanted gear and cape items the trip
  could price.)
- **Buy everything in one city**: what all the materials cost if you buy them in a single market, for every city,
  with the profit that gives and which cities are missing a material. Click a city to plan the trip with it. It uses
  the trip's order: a city where nobody is selling a material right now prices it at its recent average, marked ≈ and
  named, and comes after the cities with live prices, even when it's cheaper. Before, such a city was marked cheapest
  while the trip (rightly) bought elsewhere.
- **Carry it: which mount**: how much the materials weigh and the cheapest mount that carries them in one trip, plus
  the Elder's Transport Ox (T8, 3,200 kg) with its price and the trips it needs, for comparison (the Transport Mammoth
  carries 22,520 kg but costs the most). Every hauling mount is listed with its carry weight, cheapest price, silver per
  kg and trips needed.
  Type another weight to plan a bigger haul.
- **Prices in every city**: for each material, its **Buy now** price (cheapest seller) and **Buy order** price
  (highest bid); for the item, its **Sell order**, **Sell now** and recent **Sold for** prices, and for both, how many
  **sold per day** in each city (every quality). Green is the best in each row and ✓ marks the kind of price being used. Click any price
  to buy or sell there; the trip and profit update.
  *What do these prices mean?* under the table explains each term. Type a price in *your own price* for materials you
  gathered yourself.
- **Quality**: what the item sells for at each quality and the average over the chance of crafting it (Normal 68.9%,
  Good 25%, Outstanding 5%, Excellent 1%, Masterpiece 0.1%, from the game files), so better rolls are counted.
- **Price trend**: the last 30 days of average price and sales in each city, and the last week against the month.
- **Your levels**: mastery and specialization levels for focus cost, or the focus cost the game shows, to match it exactly.
  **Quick fill** sets a whole mastery (or every mastery in a group, such as all Weapons) to one level in one click.
  **Which level to raise next** shows what 10 more levels in the mastery, this item's specialization or another one
  save in focus, and the extra crafts and silver a day that gives with 10,000 focus a day.

**Türkçe / English**: the TR button at the top right switches the site to Turkish, item names included (the game's own
Turkish names); EN switches back. Specializations on *Your levels* and in an item's level boxes use the names the
Turkish game gives its Destiny Board nodes (Broadsword is *Geniş Kılıcı*, a Lumberjack's Cap *Oduncu Kepi*, Stew
*Yahniler*), taken from the game's localization file, so you can find each one on the board. Before, all 303 stayed
in English. The masteries the site had named its own way now match the game too (*Kürkçü*, *Odun Doğrayıcı*, *Lif
Dokumacı*, *Deri Yüzücü*, *Taş Ocağı İşçisi*, *İz Sürme Alet Seti*).
Text that still showed in English in Turkish is translated too: the category choices (*Tüm silahlar*), the price
rows' labels and help, each price's age and skipped-city note, the sales chart, the refining notes, tier buttons and
level boxes, the chain and quality notes, and the *Your levels* counters, plus the labels screen readers announce.
Half-translated mixes are gone as well (*Highest alış emri: post yours…* is now *En yüksek alış emri: kendininkini bu
fiyattan ver ve bekle*).
The Tracker, the app download page and Albion Crafter Link stay in English in Turkish too: the Tracker page, its menu
link and *Track this craft* on the crafting page, whose runs get the English item names.

**Light / dark**: the site is dark by default; the ☀ Light / ☾ Dark button at the top right switches it. The choice is
saved in your browser and every page and open tab follows it.

**Missing prices.** Enchanted gear often has no sell order up in a city. With **Estimate missing prices from recent
sales** (More settings, on by default), a city with no current price uses what the item sold for there on average over
the last 7 days (or 4 weeks if none sold in 7), or else the last price seen; those profits are marked **≈ estimate** and the item panel says which
price was estimated. A real price always beats an estimate, and the Trade page never uses them.

With **When the sell city has no price, sell elsewhere** (More settings, on by default), an item with no sell order and
no recent sales in your sell city sells now to a buy order there if one is up, or else in the best city that has a
price. The row then reads *sell Lymhurst (no price in Fort Sterling)* and the item panel says why. On real Europe data
(December 2026) this took T5–T6 spears sold in Fort Sterling from 23 of 48 items priced to 45.

**Buying on a trip.** With *Shop for materials in* set to +1 or +2 cities, the trip leaves the fewest materials without
a price, then uses the fewest estimated prices, then costs the least. Before, a material with a real price only in a
city the trip couldn't add was left unpriced even when the craft city had an estimate for it; this prices 4 more of the
645 crafts above at .0–.2 and 12 more of 430 at .3–.4.

**Where it sells.** When the site picks the city to sell in (*Sell in: Best city*, or the fallback above), a city where
the item sold in the last 4 weeks beats one with no sales record, then a real price beats an estimate, then the most
silver wins. Selling to a buy order (the Black Market, or *Sell now*) is instant, so it always counts as selling. Without
this, a high sell order in a city where nobody had bought one in a month won over a lower price where it sells every day.

**Check listings against recent sales** (More settings, on by default, every page) catches hopeful listings: when the
cheapest sell order is more than 1.5 times what the item sold for in that city over the last 7 days (4 weeks if none
sold in 7; at least 3 sold), the profit uses that average instead. The row is tagged **listed high**, and the item panel, the Refining page
and the Trade table show the listing next to it. On the December 2026 data, the median listing was 1.04 times the
week's average sale price and 1 in 12 was above 1.5 times; three of the top 20 crafts rested on a listing more than
twice what the item sold for (77,000 listed against 29,000 sold, for example).
When only Excellent and Masterpiece sold there in the last 4 weeks (true of 2,242 of 15,897 item and city pairs with
sales on that data), the listing is checked against what they sold for instead. They sell for more (a median 1.35
times Normal to Outstanding), so this only catches listings far above anything that sold. Before, those listings
went unchecked: the top weapon craft (all weapons, T4–T8 .0–.2, 1M silver, 7 days) was a Master's Flamewalker Staff
6.1 at +5.9M, from one Normal listed at 7,000,000 in Thetford where Excellent ones had sold for about 836,000. Only
2 or 3 listings across 4,377 items change, but the weapons list's total went from 141M to 134M.

**Price jumped**: selling to a buy order (the Black Market, or *Sell now*) that pays more than 1.5 times what the
item sold for there lately is tagged *price jumped*, and the item panel says by how much. That price is real, so the
profit keeps it, but it may fall back before you sell. On the December 2026 data the Black Market's price for a
few T4 items had jumped two to three times in two days (an Adept's Morning Star 4.1 sold there for about 13,800 a day
until December 4, then 23,000 to 40,000), and two of the top three weapon crafts (T4–T6 .0–.1) sold to those orders
(the Morning Star at 29,704 against a 7-day average of 17,217).

Items with no price at all stay in the list, at the end, with what's missing (for example "no sell price in
Bridgewatch"); click one to type your own price. **Copy missing list** (next to Download CSV) copies them city by city,
what to sell and what to buy, so you can open each one in that city's market in game with the
[Albion Data Client](https://github.com/ao-data/albiondata-client) running, then press Refresh prices.

**Don't sell in Caerleon** and **Don't buy in Caerleon** (next to *Sell in*, on every page) are for players who don't
want to go through the red zones. They're saved for every page.

- **Don't sell:** keeps Caerleon and its Black Market out of the best place to sell. An item crafted in Caerleon (food,
  tools, gatherer gear, knuckles, shapeshifter staffs) then sells in the best other city.
- **Don't buy:** Caerleon is never where materials or mounts are bought: not on your trip, not as the cheapest city, not
  in *Buy everything in one city*. An item crafted in Caerleon gets its materials from the cheapest other city. With
  *Craft city only*, that's the one city that has them all for the least; *+1 city* adds another.
- **Craft city:** items with the same bonus everywhere (city and artifact capes, furniture, mounts) are crafted in the
  best other city with either box ticked, not in Caerleon.
- **Your own pick:** clicking a Caerleon price in *Prices in every city* still buys or sells there.

**Avoid Brecilien** (on every page, next to the Caerleon boxes) leaves Brecilien out entirely: it's never picked as the
city to buy, sell or craft in (potions, bags and capes then go to their next best city), nor on a buying route, in the
one-city totals, for mount prices or in trades, so nothing has to be carried through the mists. Picking Brecilien
yourself still works. The setting is shared by all pages.

*More settings* has the craft city, buy orders vs instant buy, sell order vs instant sell vs 7-day average, the daily bonus,
station fee, your focus, the maximum price age and Premium. Everything is saved in your browser.

**Prices not loading?** at the bottom gives the direct API links and a box to paste their output, in case your network
blocks the API.

**Calculator**: a calculator sits on the right of every page (on smaller screens, behind the Calculator button).
Type or tap a sum: `1250 × 48`, `1.5m / 3`, `250k + 10%`, or `48000 − 6.5%` to take a percentage off. The −4%, −6.5%
and −10.5% buttons take off the market tax and fees (sell now, sell order with Premium, sell order without).
It keeps your last results.

## Your levels

**Your levels** (`profile.html`) lists every crafting and refining mastery with all its specializations on one page,
grouped like the game (Weapons, Armor, Off-hands, Bags & Capes, Gathering, Potions & Food, Refining, Mounts & Furniture).
Under each box it shows how much less focus that item costs with your levels. Quick fill sets one mastery, a whole
group or everything at once, and the search box finds a mastery or specialization by name the same way as on the
crafting page (every word in any order, Turkish letters folded). In Turkish it finds a specialization by its Turkish
or English name: *geniş kılıç* and *broadsword* both light up Geniş Kılıcı. The first time someone opens the
site, it starts here with a short welcome; after that it opens on the crafting page.

The masteries and specializations follow the game's Destiny Board, checked against the game's own text file:
gathering tools and gear sit under one mastery per gathering type (for example *Lumberjack Crafter*: the axe plus
Cap, Garb and Workboots), refining has only its Adept (T4) to Elder (T8) nodes, capes have one specialization,
mounts have a mastery with no specializations, alcohol is the Alchemist's *Bootlegger* specialization, and
furniture has no node at all.

## Saved in your browser

Everything you enter (levels, focus, settings, your own prices) is saved in your browser as you type, so it's
still there next time you open the site. A small **✓ Saved** appears at the top when it's stored. Nothing is sent
to a server and there's no login.

Tracker records are saved the same way, in this browser only: download a backup file now and then (see
[Tracker](#tracker-what-a-craft-really-made)).

Pick or add your character at the top (next to the server) and your levels and focus are kept per character, so
alts with different specs each keep their own.

Levels can also come in a link, such as
`profile.html#char=Name&set=refine_ore.T4:100,potion.m:100,potion.HEAL:38` (`m` is the mastery level).
Opening it asks first, then fills those masteries in for that character in your browser and leaves the rest alone.

## Refining planner

`refining.html` (the **Refining** link at the top) is a page just for refining:

- One tab per resource, each refined in its +40% city (Thetford bars, Fort Sterling planks, Lymhurst cloth,
  Martlock leather, Bridgewatch stone).
- A tier × enchantment grid with what to do with each one today: **No focus** (profitable as is),
  **+10% / +20% day** (only on a daily bonus day, so stockpile it), **Focus** (only with focus) or **Skip**.
  **For your silver** shows, for each tier, the profit from as many refines as your **Silver to spend** buys.
- **Best use of your focus** ranks every refine across all five resources by silver per focus point.
- Picking a cell in the grid, or a row in *Best use of your focus*, scrolls to its details below when they're out
  of sight (always on a phone), and **↑ Back to the grid** returns to the cell.
- For the selected tier: every city's price for the raw resource, the previous tier's refined resource and the product,
  profit with and without focus and on bonus days, and a batch plan that says which buy orders to place in which city.
  The batch is as many refines as your **Silver to spend** (at the top) buys, materials and station fees included;
  leave it empty for 1,000. **Sell within (days)** caps the batch, and the *For your silver* grid, at what the sell
  city sells in that many days. **As many as my focus allows** sets the silver to what your focus covers.
- **Buy everything in one city** and **Carry it: which mount**, as on the crafting page; clicking a city sets
  *Buy in* to that city only.
- How many of each material and product sold per day in every city.
- **Best use of your focus**: ranks refines (or refines and crafts together, for items whose prices the crafting page
  has loaded) by silver per focus point, and with Premium shows when your focus is full again (10,000 a day, up to 30,000).
- Defaults follow the usual refining routine: buy with buy orders, station fee 400 per 100 nutrition.

## Trade between cities

`trade.html` (**Trade** at the top) finds what to buy in one city and sell in another: refined or raw resources or any
crafted category, by tier and enchantment. For each item it picks the best pair of cities and shows the profit each,
the margin, how many sell a day in the destination and where you buy, and how many you can take on one trip: as many
as your mount carries, your **Silver to spend** buys, the destination sells and the market you buy in sells in the days
you set, whichever is fewest. The last one matters because the cheapest listing is often only a few: on real Europe data
(December 2026; spears, cloth armor, plate helmets, bags, leather shoes and bows, T4–T8 .0–.2, 3 days), 14 of the top
20 trades bought more than the buy city sells in 3 days, such as 250 helmets where 25 sell a day or 50 T8 helmets where
1.5 do. Now none do. A city with no sales record counts as having none to buy, as the destination does for selling.
Refined resources barely change, since those markets trade tens of thousands a day. **You
spend** shows what that costs and how much of your silver it is; items you can't buy even one of with your silver go
to the end. Leave the silver empty for no limit. **Don't buy in Caerleon** and **Don't sell in Caerleon** leave Caerleon (and,
for selling, the Black Market) out of either side of a trade. They replace the single *Avoid Caerleon* box, so if you
had ticked it, tick *Don't buy* again to keep Caerleon out of buying too.

**Best trips** (above *Best trades*) fills one trip with several items: for every pair of cities, the items to buy in
one and sell in the other that make the most within your mount's carry weight and your silver, each no more than
sells in the days you set. Items go in by what they make for the weight and silver they take, and a trip never makes
less than the best single item between those two cities. The top five are listed; click one to see what to buy, how
many and what each makes. At the page's defaults (refined T4–T6 .0–.1, 3,200 kg, 5M silver, 3 days) on December
2026 Europe data, the best single item made 1.75M a trip and the best trip 2.90M (Thetford → Caerleon: 1,702
Uncommon Titanium Steel Bars, which is all that sells in 3 days, and 3,738 Uncommon Steel Bars to fill the ox).
For gear (six categories, T4–T8 .0–.2) it was 4.25M → 4.66M, or 4.26M → 5.02M with 1,500 kg and 7 days. When one
item already takes all your silver, the two are about the same.

## Laborers

`laborers.html` (**Laborers** at the top) compares, for every journal and tier, giving the full journal to a laborer
with selling it. A laborer brings back the journal's item count from the game files × their happiness (50% to 150%),
each item drawn with its chance from the journal's loot list (mercenaries bring silver); the page values that loot at
market prices after tax and shows which pays more, and what each choice makes over the empty journal's price.
**Buy full for a laborer** is what a laborer brings back minus the cheapest full journal on the market, for
when you'd rather buy full journals than fill them with fame. On Europe prices in December 2026 at 150% happiness, it
came out ahead for 46 of the 62 journals with prices (an Elder Blacksmith's Journal: 162,000 in Lymhurst, about
206,000 back).
Like the other pages, it fetches each item's sales history and counts a listing far above what the item sold for
lately as that average sale price (**Check listings against recent sales**; a full journal's price says *listed …*
when this happens). Before, the page skipped this: on those Europe prices it changed 52 of 119 laborer values, some by
half or more (an Elder Cropper's Journal brought back 1.17M on hopeful listings, 636,000 at recent sales), and which
choice pays more for 3 journals.
A listing with no sales behind it can't be checked, so when more than half a laborer's value is loot that hasn't sold
where it sells in the last 4 weeks, or no full journal sold where the page sells it, that price says **no sales in 4
weeks** and what's built on it shows grey instead of green. On those prices that was 12 laborer values, all trophy
journals (an Elder Gamekeeper's Trophy Journal valued at 8.41M on one trophy listing), and 16 of 66 full journal
prices. With **Sell now** nothing is flagged: selling to a buy order sells at once.
Type **Silver to spend** and a **For your silver** column shows how many empty journals that buys and what they make
together (you still fill each with fame first); leave it empty to hide the column.

## Laborer journals

Crafting gear fills Blacksmith's, Fletcher's, Imbuer's and Tinker's journals. Each craft adds a fixed amount of fame
(from the game files; artifact and crystal items fill faster), so the crafting page adds
share of a journal × (full journal price after tax − empty journal price) to the profit. Turn it off under
*Count laborer journals*. Refining, potions and food don't fill any journal in the game files, so they get none.
When a full journal sells for less after tax than an empty one costs (common for T4: 3,500 empty against 3,110 full
in Lymhurst in December 2026, about 30% of the journals priced), filling them loses silver, so they're left out: no
journal profit or loss, no empty journals to buy, and the item panel says why.

## Tracker: what a craft really made

The calculator says what a craft *should* make. The **Tracker** page records what it really cost and earned, so you see
your real profit and how far it was from the estimate.

- **Runs.** A run is one batch you craft. Press **Track this craft** in *Your trip* on the crafting page and a run
  starts with the trip's buys filled in (marked *from the plan*), plus the planned sell price, station fee, journals,
  focus and estimated profit. Change each line to what you really paid, and add the rest as it happens with the quick
  buttons (*+ Sold what you crafted*, *+ Transport*, …). **New run** starts an empty one.
- **Every kind of cost and income.** Bought materials, empty journals, station fees, transport (mount, travel, hauling),
  things lost on the road, repairs, other costs and focus used; sales of what you crafted, full journals, leftover
  materials and other income.
- **Market tax and fees are worked out for you.** Pick how each market line went: a sale pays the 4% tax (8% without
  Premium), and a *sell order* also pays the 2.5% setup fee; a *buy order* pays 2.5% on top of the price; *buy now*
  pays nothing extra. Transport, repairs and the like have no fees.
- **Sell orders that haven't sold yet.** Can't sell everything at once? Press **+ Put on a sell order** (or pick
  *Sell order, still listed* under *How*). Listing pays the 2.5% setup fee straight away, so that counts now; the sale
  and its tax count once it sells. The run shows what's on sell orders (after tax) and what the run comes to when they
  sell. Press **Sold** on the line when it sells, or **Some sold** to type how many; the rest stays listed. With the
  Link, sell orders that fill take from what you listed by themselves.
- **Real against the estimate.** A run started from the crafting page lists materials, station fees, journals, sales
  after tax and the rest next to the plan, with what's better or worse. While some items are still unsold it says what
  the run comes to if they sell at the planned price, and with focus recorded it shows silver per focus.
- **Ledger.** Every entry across all runs, plus ones outside a run (a new mount, a repair), with totals per day, item,
  category or run, for today, the last 7 or 30 days, this month or all time. Filter by category, run or text, and
  download it as a spreadsheet (CSV).
- **Edit anything in place.** Every line can be changed where it is; a deleted entry or run can be brought back for a
  few seconds with *Undo*.

**Your records stay on your device.** They're saved in this browser as you type and never sent anywhere. Clearing site
data, a private window or another device starts empty, so **Download backup** saves everything to a file, and
**Restore from a file** reads it back (added to what's there, or replacing it) on this or another device. The page
reminds you when there's no backup from the last 7 days, and asks the browser to keep the records when it clears space.

## Fill the Tracker from the game

**Albion Crafter Link** is a small program for the computer you play on. While you play it reads your own market buys
and sales from the game, and the Tracker puts each one where it belongs, so you don't type them in:

- **Materials you buy**: *Buy now*, and *buy orders* that fill. They go in the newest open run that plans to buy that
  item (its planned line shrinks by what you bought, and goes once it's all bought), or one that already bought it.
- **What your crafts sell for**: *sell orders* that fill (or end part-sold), and *Sell now*. They go in the newest open
  run crafting that item. A sell order that fills takes that many off what you listed of the item in the Tracker (in that
  city), and a sale no run crafts goes to the run that listed it. Full journals go to the run that bought them empty; a material a run bought, as leftovers sold.
- Anything no open run uses goes in the ledger with no run. Each entry is marked *from the game*, the Tracker works out
  the tax and fees as usual, and everything can still be changed by hand. *Undo* takes a batch back out.

Download it from the [download page](https://poseidondream.github.io/Albion-crafter/app.html#link):
[Windows](https://github.com/PoseidonDream/Albion-crafter/releases/latest/download/AlbionCrafterLink-windows.zip) (needs [Npcap](https://npcap.com)),
[macOS](https://github.com/PoseidonDream/Albion-crafter/releases/latest/download/AlbionCrafterLink-macos.zip), [Linux](https://github.com/PoseidonDream/Albion-crafter/releases/latest/download/AlbionCrafterLink-linux.tar.gz). Run it, open the Tracker
and press **Connect to the Link**. Filled orders are read from their market mails, so open them in the game.

It only listens to the game's traffic on your computer, like the Albion Data Client and the Statistics Analysis Tool:
it never sends anything to the game or changes it, and uploads nothing. The Tracker reads it from
`http://127.0.0.1:47811`, and only this site and the desktop app may. For some accounts the game sends market lists encrypted; then
*Buy now* and *Sell now* can't be read, but filled orders still are, and the Tracker says so. How it works:
[link/README.md](link/README.md).

## Use it as an app

**[Download the app](https://poseidondream.github.io/Albion-crafter/app.html)**, or press **Download app** at the top of
any page. The app is a program of its own for **Windows and Linux** (no Mac version), apart from the site: it has its own copy of
every page, keeps its own Tracker records and settings, and opens without a connection. Online it still gets live
prices from the Albion Online Data Project. **Albion Crafter Link is built in**: on Windows the app starts it in the background
by itself (with [Npcap](https://npcap.com) installed), and on Linux it asks for your password at start or from
*App → Read trades from the game*. The Tracker in the app connects to it by itself, and it stops when the app closes.

**Moving your levels and records**: on *Your levels*, **Save to a file** saves your levels, characters, every page's
settings and your Tracker records; **Load a file** on the same page in the app (or on the site, or another browser) reads
them back. Tracker records are added to what's there.

| Computer | File | First start |
|---|---|---|
| Windows 10 or 11 | `AlbionCrafter-windows-setup.exe` | *More info* → *Run anyway*, then *Install* |
| Linux (64-bit) | `AlbionCrafter-linux.AppImage` | make it executable, then open it |

The programs aren't signed by Microsoft, so the computer asks once whether to trust them. **The app updates
itself**: it checks the `app` release when it starts and every 4 hours. The new version downloads in the background and installs
when you restart (or the next time you close it). Records stay. To move Tracker records between the
site and the app, **Download backup** in one and **Restore from a file** in the other.

**On a phone** there's no separate app: put the site on the home screen (Android: *Add to home screen*; iPhone and iPad:
*Share* → *Add to Home Screen*). It opens without a connection like the site.

The app is built by GitHub Actions from [`desktop/`](desktop/) and this site's pages whenever the site's version
(`version.json`) changes, and published to the [`app` release](https://github.com/PoseidonDream/Albion-crafter/releases/tag/app).
To try it locally: `cd desktop && npm install && npm start`.

## How it's worked out

| | |
|---|---|
| Return rate | 1 − 1 ÷ (1 + production bonus) |
| Production bonus | city 18% (refining in rests 15%) + city specialty (+15% crafting, +40% refining) + focus 59% + daily bonus 10/20% |
| Focus cost | base focus × 0.5^(efficiency ÷ 10,000) |
| Focus efficiency | 30 × mastery + 250 × the item's own specialization + 30 (potions: 18) × every specialization level in the same mastery. Refining has no mastery level, only its T4–T8 nodes |
| Station fee | item value × 0.1125 nutrition × fee per 100 nutrition ÷ 100 |
| Market tax | 4% with Premium, 8% without; placing an order adds 2.5% |
| Mount carry weight | load value on the mount's half-mounted buff × mount weight × 1.6537, from the game files (matches the in-game 3,200 kg for the Elder's Transport Ox and 22,521 kg for the Transport Mammoth) |
| Load | item weight from the game files × how many you buy |
| Quality | average sale = Σ chance × price of that quality (a quality with no listing counts at the one below) |
| Enchanting | plain item's cost + runes (.1) + souls (.2) + relics (.3), counts from the game's upgrade requirements |
| Laborer | journal's item count × happiness × Σ chance × sale price after tax |
| Trade per trip | units = fewest of carry weight ÷ item weight, silver ÷ buy price, sold per day × days where you sell and where you buy; profit = units × (sale after tax − buy) |
| Best trip | per pair of cities, items added by profit ÷ (weight ÷ carry weight + price ÷ silver), each up to its sales limit, until the mount or the silver is full; also tried by weight alone, silver alone and most made alone, and the best kept |
| Profit per craft | items × price after tax − resources used after returns − station fee |
| Sale price check | a sell listing above 1.5 × what it sold for there on average (last 7 days, or 4 weeks if none sold in 7; at least 3 sold) counts at that average; with only Excellent and Masterpiece sold, their average. A buy order above 1.5 × that average is tagged *price jumped* |
| Batch | buys what N crafts need when each craft's returns go into the next; the last craft's returns are left over and counted at their price |
| Return per day | profit ÷ silver spent ÷ days to sell (at least 1) |
| Silver per fame | −profit of the batch ÷ (crafts × fame per craft) |
| Crafted base item | its materials on its own route after its return rate, plus its station fee, per item made (with focus when you use focus) |
| Tier unlock | mastery (or any specialization in it) ≥ 1, 10, 30, 60, 100 for T4–T8 (off-hand T8: 76); refining: the tier's node, or the one below at 100 |

Artifacts, hearts, Avalonian energy, capes, crests, rare potion ingredients and farm animals are never returned,
as marked in the game data. Butchering returns extra meat instead of resources. Faction hearts, needed for city and
artifact capes and faction mounts, count at their market price like any other material.

The city bonuses and recipes come straight from the game's data files
([ao-bin-dumps](https://github.com/ao-data/ao-bin-dumps)). The focus efficiency values per level aren't in those files;
if your in-game focus cost differs, use the "Focus per craft shown in game" box in the item view.

## For developers

The site is plain HTML, CSS and JavaScript with no build step. To run it locally, serve the folder
(opening `index.html` directly won't load the data):

```bash
python3 -m http.server 8080
```

Then open http://localhost:8080.

### Files

```
index.html            crafting page
refining.html         refining page
profile.html          your levels: every mastery and specialization
css/v2.css            styles for every page
js/calc.js            all the crafting math (return rates, focus, taxes, journals, routes), no browser code
js/market.js          Albion Online Data Project client, cache, paste fallback
js/app.js             crafting page interface
js/refining.js        refining page interface
js/profile.js         characters saved in the browser
js/levels.js          quick fill for Destiny Board levels, levels links
js/haul.js            buy everything in one city, mount picker
js/calcpad.js         the calculator on the right
js/theme.js           the light / dark switch
js/boot.js            first in every page: the saved theme, and loading a newer version of the site
js/util.js            helpers every page shares: escaping, number formats, saved settings
js/i18n.js            English / Turkish
trade.html, js/trade.js        trade between cities
laborers.html, js/laborers.js  laborers and journals
js/profile-page.js    your levels page
app.html, js/download.js       download the app: install button and steps for each device
tracker.html, js/tracker.js    tracker: runs, ledger, backup file, trades from the Link
js/ledger.js          tracker records: taxes and fees, totals, checking saved and restored data, backup file, CSV,
                      where a trade from the game goes
link/                 Albion Crafter Link, the program that reads your buys and sales from the game (Go, own README)
sw.js                 service worker: keeps the site's files so it opens offline
manifest.webmanifest  app name, icons and shortcuts for installing
icons/                app icons
img/                  screenshots (download page and install dialog) and the download page's QR code
data/items.json       recipes, names, weights, mounts, enchant upgrades, journal loot and city bonuses, generated
data/names-tr.json    Turkish item and specialization names, generated
tools/build-data.mjs  rebuilds data/items.json and data/names-tr.json from the game's data files
tools/test-calc.mjs   tests for the math
tools/test-security.mjs  tests for how outside data is handled (API, pasted data, saved settings, the calculator)
tools/test-tracker.mjs   tests for the tracker's sums, fees, storage, backup files, CSV and trades from the game
.github/workflows/link.yml  tests and builds the Link for Windows, macOS and Linux and publishes the release
```

### After a game patch

Recipes and city bonuses come from the game files. To pick up new items, run:

```bash
node tools/build-data.mjs
```

Or on GitHub, run the **Update recipe data** workflow from the **Actions** tab. It rebuilds `data/items.json` and commits it if anything changed.
The generator stops without writing anything if an id in the game files isn't a plain game id, and strips any markup
from names.

Tests (Node 18 or newer):

```bash
npm test
```

Market data © the Albion Online Data Project contributors. Albion Online is a trademark of Sandbox Interactive GmbH;
this is a fan-made tool and isn't affiliated with them.

## Security

The site is static and has no accounts or server of its own. What it protects against:

- **Content Security Policy** on every page: scripts run only from the site itself (no inline script, no `eval`), data
  is fetched only from the site and the three Albion Online Data Project servers, images only from the site and the
  game's icon server, and no plugins, `<base>` changes or form posts. Script that got into a page some other way
  would not run.
- **No referrer**: other sites (the price API, Google Fonts, the icon server) aren't told which page you were on.
- **Text is escaped**: every name, city and price is escaped before it goes into a page, including names from the game
  files and anything typed or pasted.
- **Outside data is checked**: the price API's answers and data pasted by hand keep only real item ids and the markets
  asked for, and prices must be positive and below a trillion, so a bad answer can't add keys to every object on the
  page (prototype pollution) or show nonsense. Pasted data is limited to 5 million characters. A request that hangs
  is given up after 45 seconds and retried. Requests send no cookies.
- **Saved settings are checked** when read: anything that isn't the expected shape is ignored, and a saved character
  brings back only its own settings. Character names like *constructor* are just names.
- **Tracker records and backup files are checked**: a restored file must be this site's backup, under 10 MB; every
  run and entry is rebuilt from known fields only (kinds, cities and ids from fixed lists, amounts below a trillion),
  with limits of 2,000 runs and 50,000 entries. Names and notes are shown as text. In the CSV download, text that
  starts like a spreadsheet formula (`=`, `+`, `-`, `@`) is kept as plain text.
- **Trades from Albion Crafter Link** are read only after you press *Connect*, only from `127.0.0.1:47811` (the one
  address the policy allows besides the price API), and each one is checked like a restored file: a known kind, a
  real item id, a city from the list, amounts below a trillion; anything else is skipped and shown as text. The Link
  answers only this site (any other page or host name gets *forbidden*), is read only, and keeps what it saw on your
  computer.
- **The service worker** only keeps and serves the site's own files; prices, fonts and icons from other sites go
  straight to the network, and it sends nothing anywhere.
- **The calculator** refuses sums over 200 characters or nested more than 50 deep instead of working them out.
- **The data workflow** runs with no permissions by default, write access only for its one job, a 15-minute limit and
  one run at a time.
  The Link's workflow works the same way: only its release job may write, only to publish the release, and it never
  runs for a pull request.

GitHub Pages can't send headers, so the policy is a `<meta>` tag; framing (`frame-ancestors`) can't be blocked that
way. To check a change, `npm test` runs `tools/test-security.mjs` with the rest.

## Releasing a change

Browsers keep a copy of each page for a while, so every page asks for `version.json` when it opens. If the version
there differs from the one written in the page (`<meta name="site-version">` at the top of each HTML file, read by
`js/boot.js`), the page loads itself again from a fresh address (`?v=N`), so nobody stays on an old copy after an
update. When you change the site, raise the number in `version.json` and in all seven pages together, and bump the `?v=`
of any script you changed (and of the files that import it).

The service worker (`sw.js`) is registered as `sw.js?v=<site version>`, so a new version installs it again: it fetches
every page and the files they load fresh, then replaces the old copies. Online it always asks the network first, so
nobody waits for a new version; the kept copies are only used offline or when the network takes more than a few
seconds. If you add a page, add it to `PAGES` in `sw.js`. Inline scripts and `on…=` attributes won't run (see Security): put code in a file under `js/`.

