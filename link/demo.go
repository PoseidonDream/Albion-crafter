package main

// -demo: made-up trades for trying the Tracker without the game. They go through the same reading code as the
// game's own messages (join, a market list, buy now, sell now, your sell orders, the mail list, two opened mails), so this also
// tests that path. Every one is marked as a demo, and the Tracker files them in a run called "Link demo".

import (
	"encoding/json"
	"fmt"
	"log"
	"strings"
	"time"
)

func demoOrder(id int64, kind, item string, priceEach, amount int64) string {
	b, _ := json.Marshal(map[string]interface{}{
		"Id": id, "UnitPriceSilver": priceEach * silverScale, "TotalPriceSilver": priceEach * silverScale * amount, "Amount": amount,
		"Tier": 4, "IsFinished": false, "AuctionType": kind, "HasBuyerFetched": false, "HasSellerFetched": false,
		"SellerCharacterId": "", "SellerName": "Someone", "ItemTypeId": item, "ItemGroupTypeId": item,
		"EnchantmentLevel": 0, "QualityLevel": 1, "Expires": "2030-01-01T00:00:00", "ReferenceId": "",
	})
	return string(b)
}

// DemoSteps: the game's messages for a small batch of broadswords, as functions to call one after another.
func DemoSteps(g *Game, base int64, now time.Time) []func() {
	op := func(name string) uint16 { return g.Ops().byName[name] }
	req := func(name string, p map[byte]interface{}) func() {
		return func() { p[253] = op(name); g.OnRequest(0, p) }
	}
	res := func(name string, rc int16, p map[byte]interface{}) func() {
		return func() {
			if name != "" {
				p[253] = op(name)
			}
			g.OnResponse(0, rc, p)
		}
	}
	bars, leather, buyOrder, sellOrder := base+1, base+2, base+3, base+4
	mailBought, mailSold := base+11, base+12
	ticks := now.UnixMilli()*10000 + ticksUnixZero
	return []func(){
		res("opJoin", 0, map[byte]interface{}{2: "DemoCrafter", 8: "3008"}),
		// The market in Martlock lists metal bars and leather; you buy 32 bars and 16 leather now
		res("", 0, map[byte]interface{}{0: []string{demoOrder(bars, "offer", "T4_METALBAR", 141, 500), demoOrder(leather, "offer", "T4_LEATHER", 179, 300)}}),
		req("opAuctionBuyOffer", map[byte]interface{}{0: int64(1), 1: int32(32), 2: bars}),
		res("opAuctionBuyOffer", 0, map[byte]interface{}{}),
		req("opAuctionBuyOffer", map[byte]interface{}{0: int64(1), 1: int32(16), 2: leather}),
		res("opAuctionBuyOffer", 0, map[byte]interface{}{}),
		// Someone wants broadswords: you sell one into their buy order
		res("", 0, map[byte]interface{}{0: []string{demoOrder(buyOrder, "request", "T4_MAIN_SWORD", 9800, 5)}}),
		req("opAuctionSellSpecificItemRequest", map[byte]interface{}{0: int64(1), 1: buyOrder, 2: int32(1234), 4: int32(1)}),
		res("opAuctionSellSpecificItemRequest", 0, map[byte]interface{}{}),
		// You put two broadswords on a sell order; My orders lists it
		res("opAuctionGetMyOpenOffers", 0, map[byte]interface{}{0: []string{strings.Replace(demoOrder(sellOrder, "offer", "T4_MAIN_SWORD", 11500, 2), `"Someone"`, `"DemoCrafter"`, 1)}}),
		// The mail list: a filled buy order for leather and a filled sell order for a broadsword
		res("opGetMailInfos", 0, map[byte]interface{}{
			3:  []int64{mailBought, mailSold},
			7:  []string{"3008", "3008"},
			11: []string{"MARKETPLACE_BUYORDER_FINISHED_SUMMARY", "MARKETPLACE_SELLORDER_FINISHED_SUMMARY"},
			12: []int64{ticks, ticks},
		}),
		res("opReadMail", 0, map[byte]interface{}{0: mailBought, 1: fmt.Sprintf("8|T4_LEATHER|%d|%d|0", 8*171*silverScale, 171*silverScale)}),
		res("opReadMail", 0, map[byte]interface{}{0: mailSold, 1: fmt.Sprintf("1|T4_MAIN_SWORD|%d|%d", 11500*silverScale, 11500*silverScale)}),
	}
}

func runDemo(g *Game, every time.Duration) {
	base := time.Now().Unix() % 1000000 * 100
	time.Sleep(every)
	log.Print("Demo: sending made-up trades")
	for _, step := range DemoSteps(g, base, time.Now()) {
		step()
		time.Sleep(every / 4)
	}
}
