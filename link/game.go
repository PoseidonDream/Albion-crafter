package main

// What the Link takes from the game: your own market buys and sales, nothing else.
//
//   - Buy now / sell now: the game first lists the market's orders (each one a JSON text with its id, item and
//     price), then you buy from one or sell into one. The Link remembers the listed orders, and when you buy or
//     sell it looks the order up and waits for the game to say it went through.
//   - Sell orders you put up: the game lists your own orders (in the market's list, or under My orders) with your
//     name as the seller. Each one is sent once as "listed", so the Tracker can show it as waiting to sell.
//   - Buy orders and sell orders that fill (or expire part-filled) come as market mails. The mail list says which
//     kind each mail is and where; opening a mail gives its numbers.
//
// The game's numbers for silver are 10,000 times the silver amount. Which parameter holds what has moved between
// game updates, so the mail list and the order list are recognised by what they contain, not by position.

import (
	"encoding/json"
	"fmt"
	"math"
	"reflect"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Event is one buy or sale, as the Tracker reads it.
type Event struct {
	N       int64   `json:"n"`
	UID     string  `json:"uid"`
	At      int64   `json:"at"`   // unix milliseconds
	Type    string  `json:"type"` // "buy" or "sell"
	How     string  `json:"how"`  // "now" (bought or sold on the spot), "order" (an order filled) or "listed" (a sell order you put up)
	Item    string  `json:"item"` // the game's item id, like T5_PLANKS_LEVEL1@1
	Quality int     `json:"quality,omitempty"`
	Qty     int64   `json:"qty"`
	Price   float64 `json:"price"` // silver each, before sales tax and order fees
	City    string  `json:"city,omitempty"`
	Loc     string  `json:"loc,omitempty"` // the game's id for the market
	Char    string  `json:"char,omitempty"`
	Note    string  `json:"note,omitempty"`
	Demo    bool    `json:"demo,omitempty"`
}

const (
	silverScale   = 10000
	maxOrders     = 5000
	maxMails      = 3000
	pendingWait   = 15 * time.Second
	ticksUnixZero = 621355968000000000 // .NET ticks at 1970-01-01
)

type order struct {
	id      int64
	item    string
	quality int
	unit    int64 // silver x 10,000 each
	fee     int64 // distance fee each, silver x 10,000
	amount  int64
	kind    string // "offer" (someone sells: you buy now) or "request" (someone buys: you sell now)
	seller  string
}

type mailInfo struct {
	kind string
	loc  string
	at   int64 // unix ms, 0 if unknown
	read bool  // already turned into an event
}

type pending struct {
	typ  string // "buy" or "sell"
	o    order
	qty  int64
	at   time.Time
	loc  string
	char string
}

// Game turns the game's requests and responses into Events. Safe to call from several capture goroutines.
type Game struct {
	Ops  func() *OpTable
	Now  func() time.Time
	Emit func(Event)

	mu         sync.Mutex
	loc, char  string
	orders     map[int64]order
	orderFIFO  []int64
	mails      map[int64]mailInfo
	mailFIFO   []int64
	pend       []pending
	lastGame   time.Time
	marketSeen bool
	encrypted  bool
	listedSent map[int64]bool // your own sell orders already sent as "listed"
}

func NewGame(ops func() *OpTable, emit func(Event)) *Game {
	return &Game{Ops: ops, Now: time.Now, Emit: emit, orders: map[int64]order{}, mails: map[int64]mailInfo{}, listedSent: map[int64]bool{}}
}

// Status is what /status shows about the game.
type GameStatus struct {
	LastGame   int64  `json:"lastGame"` // unix ms of the last game message, 0 if none yet
	Char       string `json:"char"`
	City       string `json:"city"`
	MarketSeen bool   `json:"marketSeen"`
	Encrypted  bool   `json:"encrypted"`
}

func (g *Game) Status() GameStatus {
	g.mu.Lock()
	defer g.mu.Unlock()
	s := GameStatus{Char: g.char, City: CityOf(g.loc), MarketSeen: g.marketSeen, Encrypted: g.encrypted}
	if !g.lastGame.IsZero() {
		s.LastGame = g.lastGame.UnixMilli()
	}
	return s
}

func (g *Game) OnEncrypted() {
	g.mu.Lock()
	g.encrypted = true
	g.mu.Unlock()
}

func (g *Game) OnEvent(code byte, params map[byte]interface{}) {
	g.mu.Lock()
	g.lastGame = g.Now()
	g.mu.Unlock()
}

func (g *Game) opCode(code byte, params map[byte]interface{}) (uint16, bool) {
	if v, ok := params[253]; ok {
		if n, ok := toInt(v); ok && n >= 0 && n <= math.MaxUint16 {
			return g.Ops().Normalize(uint16(n)), true
		}
		return 0, false
	}
	return g.Ops().Normalize(uint16(code)), true
}

func (g *Game) OnRequest(code byte, params map[byte]interface{}) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.lastGame = g.Now()
	op, ok := g.opCode(code, params)
	if !ok {
		return
	}
	t := g.Ops()
	switch {
	case t.Is(op, "opGetGameServerByCluster"):
		if s, ok := params[0].(string); ok {
			if l := NormalizeLoc(s); l != "" {
				g.loc = l
			}
		}
	case t.Is(op, "opAuctionBuyOffer"):
		// 1: how many, 2: the order's id (as the Statistics Analysis Tool reads it)
		id, _ := toInt(params[2])
		qty, _ := toInt(params[1])
		o, found := g.orders[id]
		if !found || o.kind != "offer" {
			// The order's id is whichever number matches an order the game listed
			o, found = g.findOrder(params, "offer")
		}
		if !found || (g.char != "" && o.seller == g.char) {
			return
		}
		if qty <= 0 || qty > o.amount {
			qty = o.amount
		}
		g.pend = append(g.pend, pending{typ: "buy", o: o, qty: qty, at: g.Now(), loc: g.loc, char: g.char})
	case t.Is(op, "opAuctionSellSpecificItemRequest"):
		// 1: the buy order's id, 4: how many
		id, _ := toInt(params[1])
		qty, _ := toInt(params[4])
		o, found := g.orders[id]
		if !found || o.kind != "request" {
			o, found = g.findOrder(params, "request")
		}
		if !found {
			return
		}
		if qty <= 0 || qty > o.amount {
			qty = o.amount
		}
		g.pend = append(g.pend, pending{typ: "sell", o: o, qty: qty, at: g.Now(), loc: g.loc, char: g.char})
	}
}

// findOrder: the listed order whose id is one of the request's numbers.
func (g *Game) findOrder(params map[byte]interface{}, kind string) (order, bool) {
	for _, v := range params {
		if n, ok := toInt(v); ok && n > 0 {
			if o, ok := g.orders[n]; ok && o.kind == kind {
				return o, true
			}
		}
	}
	return order{}, false
}

func (g *Game) OnResponse(code byte, rc int16, params map[byte]interface{}) {
	g.mu.Lock()
	defer g.mu.Unlock()
	g.lastGame = g.Now()
	op, ok := g.opCode(code, params)
	t := g.Ops()
	// The market's order lists come as a list of JSON texts (where other responses have their message). Under
	// My orders, and in the answer to putting up a sell order, every order listed is your own.
	mine := ok && (t.Is(op, "opAuctionGetMyOpenOffers") || t.Is(op, "opAuctionCreateOffer"))
	if list := orderList(params, mine); list != nil {
		g.addOrders(list, mine)
		return
	}
	if !ok {
		return
	}
	switch {
	case t.Is(op, "opJoin"):
		if s, ok := params[2].(string); ok && s != "" && len(s) <= 40 {
			g.char = s
		}
		if s, ok := params[8].(string); ok {
			if l := NormalizeLoc(s); l != "" {
				g.loc = l
			}
		}
	case t.Is(op, "opAuctionBuyOffer"):
		g.settle("buy", rc == 0)
	case t.Is(op, "opAuctionSellSpecificItemRequest"):
		g.settle("sell", rc == 0)
	case t.Is(op, "opGetMailInfos"):
		g.addMailInfos(params)
	case t.Is(op, "opReadMail"):
		g.readMail(params)
	default:
		// A mail can also be recognised by what it holds: a known mail's id and a text with | in it
		g.readMail(params)
	}
}

// settle: the game answered a buy or sell; the oldest one waiting is done (ok) or failed.
func (g *Game) settle(typ string, ok bool) {
	for i, p := range g.pend {
		if p.typ != typ {
			continue
		}
		g.pend = append(g.pend[:i], g.pend[i+1:]...)
		if ok {
			g.emitTrade(p)
		}
		return
	}
}

// Tick sends trades whose answer never came (the answer may have been missed): a buy the game refused
// is answered at once, so one with no answer most likely went through.
func (g *Game) Tick() {
	g.mu.Lock()
	defer g.mu.Unlock()
	now := g.Now()
	kept := g.pend[:0]
	for _, p := range g.pend {
		if now.Sub(p.at) >= pendingWait {
			g.emitTrade(p)
		} else {
			kept = append(kept, p)
		}
	}
	g.pend = kept
}

func (g *Game) emitTrade(p pending) {
	price := float64(p.o.unit) / silverScale
	if p.typ == "buy" {
		price = float64(p.o.unit+p.o.fee) / silverScale
	}
	g.Emit(Event{
		UID: fmt.Sprintf("%s-%d-%d", p.typ, p.o.id, p.at.UnixMilli()), At: p.at.UnixMilli(), Type: p.typ, How: "now",
		Item: p.o.item, Quality: p.o.quality, Qty: p.qty, Price: round2(price), City: CityOf(p.loc), Loc: p.loc, Char: p.char,
	})
}

type auctionEntry struct {
	Id               int64  `json:"Id"`
	UnitPriceSilver  int64  `json:"UnitPriceSilver"`
	TotalDistanceFee int64  `json:"TotalDistanceFee"`
	Amount           int64  `json:"Amount"`
	AuctionType      string `json:"AuctionType"`
	SellerName       string `json:"SellerName"`
	ItemTypeId       string `json:"ItemTypeId"`
	EnchantmentLevel int    `json:"EnchantmentLevel"`
	QualityLevel     int    `json:"QualityLevel"`
}

var itemID = regexp.MustCompile(`^[A-Z0-9_]{2,70}(@[0-9])?$`)

// orderList: the order list in a response: a list of JSON texts at parameter 0, or (mine) at any parameter,
// where a single text counts as a list of one.
func orderList(params map[byte]interface{}, mine bool) []string {
	is := func(v interface{}) []string {
		switch x := v.(type) {
		case []string:
			if len(x) > 0 && strings.Contains(x[0], "UnitPriceSilver") {
				return x
			}
		case string:
			if mine && strings.Contains(x, "UnitPriceSilver") {
				return []string{x}
			}
		}
		return nil
	}
	if l := is(params[0]); l != nil {
		return l
	}
	if mine {
		for _, v := range params {
			if l := is(v); l != nil {
				return l
			}
		}
	}
	return nil
}

// addOrders keeps the listed orders, and sends your own sell orders (mine: all of them are yours) as "listed".
func (g *Game) addOrders(list []string, mine bool) {
	for _, s := range list {
		if len(s) > 4000 {
			continue
		}
		var a auctionEntry
		if json.Unmarshal([]byte(s), &a) != nil || a.Id <= 0 || a.UnitPriceSilver <= 0 || a.Amount <= 0 {
			continue
		}
		item := a.ItemTypeId
		if a.EnchantmentLevel > 0 && a.EnchantmentLevel < 10 && !strings.Contains(item, "@") {
			item += "@" + strconv.Itoa(a.EnchantmentLevel)
		}
		kind := strings.ToLower(a.AuctionType)
		if !itemID.MatchString(item) || (kind != "offer" && kind != "request") {
			continue
		}
		g.marketSeen = true
		if _, ok := g.orders[a.Id]; !ok {
			g.orderFIFO = append(g.orderFIFO, a.Id)
		}
		g.orders[a.Id] = order{id: a.Id, item: item, quality: a.QualityLevel, unit: a.UnitPriceSilver, fee: max64(a.TotalDistanceFee, 0),
			amount: a.Amount, kind: kind, seller: a.SellerName}
		if kind == "offer" && (mine || (g.char != "" && a.SellerName == g.char)) {
			if g.char == "" && a.SellerName != "" && len(a.SellerName) <= 40 {
				g.char = a.SellerName // the Link started after you logged in
			}
			g.emitListed(g.orders[a.Id])
		}
		for len(g.orderFIFO) > maxOrders {
			delete(g.orders, g.orderFIFO[0])
			g.orderFIFO = g.orderFIFO[1:]
		}
	}
}

// emitListed sends one of your sell orders as "listed", once: the amount still on it and its price each.
func (g *Game) emitListed(o order) {
	if g.listedSent[o.id] {
		return
	}
	if len(g.listedSent) >= maxOrders {
		g.listedSent = map[int64]bool{}
	}
	g.listedSent[o.id] = true
	now := g.Now()
	g.Emit(Event{
		UID: fmt.Sprintf("listed-%d", o.id), At: now.UnixMilli(), Type: "sell", How: "listed",
		Item: o.item, Quality: o.quality, Qty: o.amount, Price: round2(float64(o.unit) / silverScale),
		City: CityOf(g.loc), Loc: g.loc, Char: g.char, Note: "sell order listed",
	})
}

var mailKinds = map[string]bool{
	"MARKETPLACE_BUYORDER_FINISHED_SUMMARY": true, "MARKETPLACE_SELLORDER_FINISHED_SUMMARY": true,
	"MARKETPLACE_SELLORDER_EXPIRED_SUMMARY": true, "BLACKMARKET_SELLORDER_EXPIRED_SUMMARY": true,
	"MARKETPLACE_BUYORDER_EXPIRED_SUMMARY": true,
}

// addMailInfos reads the mail list: a list of mail ids (parameter 3), a list of kinds (texts ending in
// _SUMMARY), a list of market ids and a list of times, all the same length.
func (g *Game) addMailInfos(params map[byte]interface{}) {
	var kinds []string
	kindKey := -1
	for k, v := range params {
		if s, ok := v.([]string); ok {
			for _, x := range s {
				if strings.HasSuffix(x, "_SUMMARY") || mailKinds[x] {
					kinds, kindKey = s, int(k)
					break
				}
			}
		}
	}
	n := len(kinds)
	if n == 0 {
		return
	}
	ids := intSlice(params[3])
	if len(ids) != n {
		ids = nil
		for k, v := range params {
			if s := intSlice(v); len(s) == n && int(k) < kindKey && allBelow(s, 1<<53) {
				ids = s
				break
			}
		}
	}
	if ids == nil {
		return
	}
	// Market ids: the other list of texts that reads as places
	var locs []string
	best := 0
	for k, v := range params {
		s, ok := v.([]string)
		if !ok || len(s) != n || int(k) == kindKey {
			continue
		}
		c := 0
		for _, x := range s {
			if NormalizeLoc(x) != "" {
				c++
			}
		}
		if c > best {
			best, locs = c, s
		}
	}
	// Times: a list of numbers that read as .NET ticks between 2015 and 2100
	var times []int64
	for _, v := range params {
		if s := intSlice(v); len(s) == n && n > 0 && s[0] > 635000000000000000 && s[0] < 693000000000000000 {
			times = s
			break
		}
	}
	for i := 0; i < n; i++ {
		if !mailKinds[kinds[i]] {
			continue
		}
		m := mailInfo{kind: kinds[i]}
		if locs != nil {
			m.loc = NormalizeLoc(locs[i])
		}
		if times != nil {
			m.at = (times[i] - ticksUnixZero) / 10000
		}
		if old, ok := g.mails[ids[i]]; !ok {
			g.mailFIFO = append(g.mailFIFO, ids[i])
		} else {
			m.read = old.read
		}
		g.mails[ids[i]] = m
	}
	for len(g.mailFIFO) > maxMails {
		delete(g.mails, g.mailFIFO[0])
		g.mailFIFO = g.mailFIFO[1:]
	}
}

// readMail reads an opened market mail: its id (parameter 0) and its text, numbers split by |.
func (g *Game) readMail(params map[byte]interface{}) {
	var id int64 = -1
	var m mailInfo
	found := false
	if n, ok := toInt(params[0]); ok {
		m, found = g.mails[n]
		id = n
	}
	if !found {
		for _, v := range params {
			if n, ok := toInt(v); ok {
				if x, ok := g.mails[n]; ok {
					m, id, found = x, n, true
					break
				}
			}
		}
	}
	if !found || m.read {
		return
	}
	body, _ := params[1].(string)
	if !strings.Contains(body, "|") {
		body = ""
		for _, v := range params {
			if s, ok := v.(string); ok && strings.Count(s, "|") >= 3 {
				body = s
				break
			}
		}
	}
	if body == "" || len(body) > 2000 {
		return
	}
	e, ok := MailEvent(m.kind, body)
	if !ok {
		return
	}
	e.UID = fmt.Sprintf("mail-%d", id)
	e.At = m.at
	if e.At <= 0 || e.At > g.Now().Add(24*time.Hour).UnixMilli() {
		e.At = g.Now().UnixMilli()
	}
	e.Loc = m.loc
	e.City = CityOf(m.loc)
	e.Char = g.char
	m.read = true
	g.mails[id] = m
	g.Emit(e)
}

// MailEvent turns a market mail's text into an Event (without id, time or place).
//
//	buy order filled:  amount | item | total silver | silver each you offered | distance fee
//	sell order filled: amount | item | total silver | silver each
//	sell order ended:  sold | amount | silver for the ones sold | item
//	buy order ended:   bought | amount | silver given back | item | distance fee
func MailEvent(kind, body string) (Event, bool) {
	f := strings.Split(body, "|")
	if len(f) < 4 {
		return Event{}, false
	}
	num := func(i int) int64 {
		if i >= len(f) {
			return 0
		}
		n, err := strconv.ParseInt(strings.TrimSpace(f[i]), 10, 64)
		if err != nil || n < 0 {
			return -1
		}
		return n
	}
	item := func(i int) string {
		s := strings.TrimSpace(f[i])
		if itemID.MatchString(s) {
			return s
		}
		return ""
	}
	switch kind {
	case "MARKETPLACE_BUYORDER_FINISHED_SUMMARY":
		qty, total, fee, it := num(0), num(2), num(4), item(1)
		if qty <= 0 || total <= 0 || it == "" || fee < 0 {
			return Event{}, false
		}
		return Event{Type: "buy", How: "order", Item: it, Qty: qty, Price: round2(float64(total+fee) / silverScale / float64(qty)), Note: "buy order filled"}, true
	case "MARKETPLACE_SELLORDER_FINISHED_SUMMARY":
		qty, total, it := num(0), num(2), item(1)
		if qty <= 0 || total <= 0 || it == "" {
			return Event{}, false
		}
		return Event{Type: "sell", How: "order", Item: it, Qty: qty, Price: round2(float64(total) / silverScale / float64(qty)), Note: "sell order filled"}, true
	case "MARKETPLACE_SELLORDER_EXPIRED_SUMMARY", "BLACKMARKET_SELLORDER_EXPIRED_SUMMARY":
		sold, of, total, it := num(0), num(1), num(2), item(3)
		if sold <= 0 || total <= 0 || it == "" || of < sold {
			return Event{}, false
		}
		return Event{Type: "sell", How: "order", Item: it, Qty: sold, Price: round2(float64(total) / silverScale / float64(sold)),
			Note: fmt.Sprintf("sell order ended, %d of %d sold", sold, of)}, true
	case "MARKETPLACE_BUYORDER_EXPIRED_SUMMARY":
		got, of, back, it := num(0), num(1), num(2), item(3)
		if got <= 0 || of <= got || back <= 0 || it == "" {
			return Event{}, false
		}
		each := float64(back) / float64(of-got) / silverScale
		return Event{Type: "buy", How: "order", Item: it, Qty: got, Price: round2(each),
			Note: fmt.Sprintf("buy order ended, %d of %d bought", got, of)}, true
	}
	return Event{}, false
}

/* ---------- places ---------- */

var cities = map[string]string{
	"0007": "Thetford", "1002": "Lymhurst", "2004": "Bridgewatch", "3005": "Caerleon", "3008": "Martlock", "4002": "Fort Sterling",
	"5003": "Brecilien", "3003": "Black Market",
	"0301": "Thetford", "1301": "Lymhurst", "2301": "Bridgewatch", "3301": "Martlock", "4301": "Fort Sterling",
}

var (
	reDigits = regexp.MustCompile(`^[0-9]{1,6}$`)
	reIsland = regexp.MustCompile(`(?i)@island@[0-9a-f-]{36}`)
)

// NormalizeLoc: the game's id for a place, or "" if the text isn't one.
func NormalizeLoc(v string) string {
	s := strings.TrimSpace(strings.Trim(v, ",."))
	if s == "" || len(s) > 80 {
		return ""
	}
	if m := reIsland.FindString(s); m != "" {
		return "@ISLAND@" + m[len("@island@"):]
	}
	base := strings.TrimSuffix(s, "-Auction2")
	if reDigits.MatchString(base) {
		for len(base) < 4 {
			base = "0" + base
		}
		if base != strings.TrimSuffix(s, "-Auction2") {
			return base
		}
		return s
	}
	if strings.HasPrefix(s, "BLACKBANK-") || strings.HasSuffix(s, "-HellDen") {
		return s
	}
	return ""
}

// CityOf: the Tracker's name for a market, or "" for one it doesn't list.
func CityOf(loc string) string {
	if strings.HasPrefix(loc, "BLACKBANK-") {
		return "Hideout"
	}
	return cities[strings.TrimSuffix(loc, "-Auction2")]
}

/* ---------- numbers ---------- */

func toInt(v interface{}) (int64, bool) {
	switch n := v.(type) {
	case int:
		return int64(n), true
	case int8:
		return int64(n), true
	case int16:
		return int64(n), true
	case int32:
		return int64(n), true
	case int64:
		return n, true
	case uint8:
		return int64(n), true
	case uint16:
		return int64(n), true
	case uint32:
		return int64(n), true
	case uint64:
		if n > math.MaxInt64 {
			return 0, false
		}
		return int64(n), true
	}
	return 0, false
}

// intSlice: a list of whole numbers of any kind, or nil.
func intSlice(v interface{}) []int64 {
	if v == nil {
		return nil
	}
	rv := reflect.ValueOf(v)
	if rv.Kind() != reflect.Slice || rv.Type().Elem().Kind() == reflect.Uint8 && rv.Len() > 64 {
		return nil
	}
	out := make([]int64, rv.Len())
	for i := range out {
		n, ok := toInt(rv.Index(i).Interface())
		if !ok {
			return nil
		}
		out[i] = n
	}
	return out
}

func allBelow(s []int64, lim int64) bool {
	for _, x := range s {
		if x < 0 || x >= lim {
			return false
		}
	}
	return true
}

func round2(x float64) float64 { return math.Round(x*100) / 100 }

func max64(a, b int64) int64 {
	if a > b {
		return a
	}
	return b
}
