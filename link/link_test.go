package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type clock struct{ t time.Time }

func (c *clock) now() time.Time { return c.t }

func newTestGame(t *testing.T) (*Game, *[]Event, *clock) {
	t.Helper()
	ops := LoadOps(t.TempDir())
	var got []Event
	c := &clock{t: time.Date(2026, 12, 10, 18, 0, 0, 0, time.UTC)}
	g := NewGame(ops.Get, func(e Event) { got = append(got, e) })
	g.Now = c.now
	return g, &got, c
}

func op(g *Game, name string) uint16 { return g.Ops().byName[name] }

func TestBuiltInOperations(t *testing.T) {
	tab, err := ParseOps(builtinOps)
	if err != nil {
		t.Fatal(err)
	}
	if tab.byName["opUnused"] != 0 || tab.byName["opPing"] != 1 || tab.byName["opJoin"] != 2 {
		t.Fatalf("first numbers wrong: %v %v %v", tab.byName["opUnused"], tab.byName["opPing"], tab.byName["opJoin"])
	}
	for _, n := range neededOps {
		if _, ok := tab.byName[n]; !ok {
			t.Fatalf("missing %s", n)
		}
	}
	mail := tab.byName["opReadMail"]
	if tab.Normalize(mail<<8|mail>>8) != mail || tab.Normalize(mail) != mail {
		t.Fatal("swapped numbers not read")
	}
	for _, bad := range []string{"", "const (\n\topA\n)", "const (\n\topUnused OperationType = iota\n\topA = 5\n)", strings.Replace(builtinOps, "opReadMail", "opReadMale", 1)} {
		if _, err := ParseOps(bad); err == nil {
			t.Fatalf("accepted a bad list: %.40q", bad)
		}
	}
}

func TestOperationsUpdate(t *testing.T) {
	dir := t.TempDir()
	ops := LoadOps(dir)
	moved := strings.Replace(builtinOps, "\topPing\n", "\topPing\n\topSomethingNew\n", 1)
	body := "bad"
	ts := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { _, _ = w.Write([]byte(body)) }))
	defer ts.Close()
	old := opsURLForTest(ts.URL)
	defer opsURLForTest(old)
	if err := ops.Update(dir, ts.Client()); err == nil || ops.Get().Source != "built in" {
		t.Fatal("a bad list replaced the good one")
	}
	join := ops.Get().byName["opJoin"]
	body = moved
	if err := ops.Update(dir, ts.Client()); err != nil {
		t.Fatal(err)
	}
	if ops.Get().byName["opJoin"] != join+1 {
		t.Fatal("the new list isn't used")
	}
	if again := LoadOps(dir); again.Get().Source != "saved copy" || again.Get().byName["opJoin"] != join+1 {
		t.Fatal("the saved copy isn't read at the next start")
	}
}

func TestDemoTrades(t *testing.T) {
	g, got, c := newTestGame(t)
	for _, step := range DemoSteps(g, 1000, c.t) {
		step()
	}
	want := []Event{
		{Type: "buy", How: "now", Item: "T4_METALBAR", Qty: 32, Price: 141, City: "Martlock"},
		{Type: "buy", How: "now", Item: "T4_LEATHER", Qty: 16, Price: 179, City: "Martlock"},
		{Type: "sell", How: "now", Item: "T4_MAIN_SWORD", Qty: 1, Price: 9800, City: "Martlock"},
		{Type: "sell", How: "listed", Item: "T4_MAIN_SWORD", Qty: 2, Price: 11500, City: "Martlock"},
		{Type: "buy", How: "order", Item: "T4_LEATHER", Qty: 8, Price: 171, City: "Martlock"},
		{Type: "sell", How: "order", Item: "T4_MAIN_SWORD", Qty: 1, Price: 11500, City: "Martlock"},
	}
	if len(*got) != len(want) {
		t.Fatalf("got %d events: %+v", len(*got), *got)
	}
	for i, w := range want {
		e := (*got)[i]
		if e.Type != w.Type || e.How != w.How || e.Item != w.Item || e.Qty != w.Qty || e.Price != w.Price || e.City != w.City || e.Char != "DemoCrafter" || e.UID == "" || e.At <= 0 {
			t.Fatalf("event %d: got %+v, want %+v", i, e, w)
		}
	}
	if (*got)[4].At != c.t.UnixMilli() {
		t.Fatalf("mail time not read: %d", (*got)[4].At)
	}
	if s := g.Status(); s.Char != "DemoCrafter" || s.City != "Martlock" || !s.MarketSeen {
		t.Fatalf("status %+v", s)
	}
}

func listOrders(g *Game, s ...string) { g.OnResponse(0, 0, map[byte]interface{}{0: s}) }

func TestBuyNowAnswers(t *testing.T) {
	g, got, c := newTestGame(t)
	g.OnResponse(0, 0, map[byte]interface{}{253: op(g, "opJoin"), 2: "Me", 8: "1002"})
	listOrders(g, demoOrder(5, "offer", "T5_PLANKS_LEVEL1@1", 900, 100), demoOrder(6, "offer", "T5_CLOTH", 700, 10))
	buy := func(id int64, qty int32) {
		g.OnRequest(0, map[byte]interface{}{253: op(g, "opAuctionBuyOffer"), 0: int64(3), 1: qty, 2: id})
	}
	// Refused (not enough silver, say): nothing recorded
	buy(5, 10)
	g.OnResponse(0, 1, map[byte]interface{}{253: op(g, "opAuctionBuyOffer")})
	// No answer seen: recorded after 15 seconds
	buy(6, 99)
	c.t = c.t.Add(10 * time.Second)
	g.Tick()
	if len(*got) != 0 {
		t.Fatalf("recorded too early: %+v", *got)
	}
	c.t = c.t.Add(6 * time.Second)
	g.Tick()
	if len(*got) != 1 || (*got)[0].Item != "T5_CLOTH" || (*got)[0].Qty != 10 || (*got)[0].City != "Lymhurst" {
		t.Fatalf("got %+v", *got)
	}
	// Your own sell order bought back isn't a purchase; an order nobody listed isn't either
	listOrders(g, strings.Replace(demoOrder(7, "offer", "T4_HIDE", 50, 5), `"Someone"`, `"Me"`, 1))
	buy(7, 1)
	buy(8, 1)
	c.t = c.t.Add(time.Minute)
	g.Tick()
	if len(*got) != 2 || (*got)[1].How != "listed" {
		t.Fatalf("got %+v", *got)
	}
	// The order's id at another place in the request is still found
	g.OnRequest(0, map[byte]interface{}{253: op(g, "opAuctionBuyOffer"), 0: int64(3), 1: int32(2), 9: int64(5)})
	g.OnResponse(0, 0, map[byte]interface{}{253: op(g, "opAuctionBuyOffer")})
	if len(*got) != 3 || (*got)[2].Item != "T5_PLANKS_LEVEL1@1" || (*got)[2].Qty != 2 || (*got)[2].Price != 900 {
		t.Fatalf("got %+v", *got)
	}
}

func TestYourSellOrders(t *testing.T) {
	g, got, _ := newTestGame(t)
	mine := func(id int64, item string, price, amount int64) string {
		return strings.Replace(demoOrder(id, "offer", item, price, amount), `"Someone"`, `"Me"`, 1)
	}
	// The Link started after you logged in: the name isn't known yet, so a market list shows no order as yours
	g.OnRequest(0, map[byte]interface{}{253: op(g, "opGetGameServerByCluster"), 0: "4002"})
	listOrders(g, mine(20, "T6_BAG", 4000, 3))
	if len(*got) != 0 {
		t.Fatalf("got %+v", *got)
	}
	// My orders: every one is yours, and gives your name
	g.OnResponse(0, 0, map[byte]interface{}{253: op(g, "opAuctionGetMyOpenOffers"), 0: []string{mine(20, "T6_BAG", 4000, 3), mine(21, "T5_CAPE", 2500, 1)}})
	if len(*got) != 2 || (*got)[0].UID != "listed-20" || (*got)[0].Type != "sell" || (*got)[0].How != "listed" || (*got)[0].Qty != 3 ||
		(*got)[0].Price != 4000 || (*got)[0].City != "Fort Sterling" || (*got)[1].Item != "T5_CAPE" || g.Status().Char != "Me" {
		t.Fatalf("got %+v", *got)
	}
	// Seen again (the list opened again, or in the market's list): not sent twice
	listOrders(g, mine(20, "T6_BAG", 4000, 2), demoOrder(22, "offer", "T6_BAG", 3900, 9))
	if len(*got) != 2 {
		t.Fatalf("sent twice: %+v", *got)
	}
	// A new sell order shows in the market's list with your name; another seller's doesn't count
	listOrders(g, mine(23, "T6_BAG", 3950, 5), demoOrder(24, "offer", "T6_BAG", 3900, 9))
	if len(*got) != 3 || (*got)[2].UID != "listed-23" || (*got)[2].Qty != 5 {
		t.Fatalf("got %+v", *got)
	}
	// The answer to putting up a sell order, with the order as one text at another place
	g.OnResponse(0, 0, map[byte]interface{}{253: op(g, "opAuctionCreateOffer"), 1: mine(25, "T4_BAG", 900, 1)})
	if len(*got) != 4 || (*got)[3].UID != "listed-25" {
		t.Fatalf("got %+v", *got)
	}
	// Buy orders of yours aren't sell orders
	g.OnResponse(0, 0, map[byte]interface{}{253: op(g, "opAuctionGetMyOpenOffers"), 0: []string{strings.Replace(demoOrder(26, "request", "T4_BAG", 900, 1), `"Someone"`, `"Me"`, 1)}})
	if len(*got) != 4 {
		t.Fatalf("got %+v", *got)
	}
}

func TestOrderListsAreChecked(t *testing.T) {
	g, _, _ := newTestGame(t)
	bad := []string{
		strings.Replace(demoOrder(1, "offer", "X", 10, 1), `"X"`, `"<img src=x onerror=alert(1)>"`, 1),
		demoOrder(2, "offer", "T4_BAG", -5, 1),
		demoOrder(3, "auction", "T4_BAG", 5, 1),
		"not json UnitPriceSilver",
		demoOrder(4, "offer", "T4_BAG", 5, 0),
	}
	listOrders(g, bad...)
	if len(g.orders) != 0 {
		t.Fatalf("kept %d bad orders", len(g.orders))
	}
	listOrders(g, demoOrder(9, "offer", "T4_BAG", 5, 1))
	if len(g.orders) != 1 {
		t.Fatal("good order not kept")
	}
	// Enchantment written apart from the id
	listOrders(g, strings.Replace(demoOrder(10, "offer", "T6_ORE", 5, 1), `"EnchantmentLevel":0`, `"EnchantmentLevel":2`, 1))
	if g.orders[10].item != "T6_ORE@2" {
		t.Fatalf("got %q", g.orders[10].item)
	}
}

func TestMailLayouts(t *testing.T) {
	ticks := int64(639010000000000000)
	layouts := map[string]map[byte]interface{}{
		// as the Albion Data client reads it: ids 3, places 6, kinds 10, times 11
		"data client": {3: []int64{71, 72}, 6: []string{"3005", "BLACKBANK-0101"}, 10: []string{"MARKETPLACE_SELLORDER_FINISHED_SUMMARY", "MARKETPLACE_BUYORDER_EXPIRED_SUMMARY"}, 11: []int64{ticks, ticks}},
		// as the Statistics Analysis Tool reads it: ids 3, places 7, kinds 11, times 12, with int32 ids
		"stats tool": {0: "guid", 3: []int32{71, 72}, 7: []string{"3005", "BLACKBANK-0101"}, 11: []string{"MARKETPLACE_SELLORDER_FINISHED_SUMMARY", "MARKETPLACE_BUYORDER_EXPIRED_SUMMARY"}, 12: []int64{ticks, ticks}},
	}
	for name, infos := range layouts {
		g, got, _ := newTestGame(t)
		infos[253] = op(g, "opGetMailInfos")
		g.OnResponse(0, 0, infos)
		read := func(id int64, body string) {
			g.OnResponse(0, 0, map[byte]interface{}{253: op(g, "opReadMail"), 0: id, 1: body})
		}
		read(71, "3|T6_2H_BOW@1|1500000000|500000000")
		read(71, "3|T6_2H_BOW@1|1500000000|500000000") // opened again
		read(72, "4|10|60000000|T5_FIBER|0")
		read(73, "1|T4_BAG|10000|10000") // not in the list
		if len(*got) != 2 {
			t.Fatalf("%s: got %+v", name, *got)
		}
		s, b := (*got)[0], (*got)[1]
		if s.Type != "sell" || s.How != "order" || s.Item != "T6_2H_BOW@1" || s.Qty != 3 || s.Price != 50000 || s.City != "Caerleon" || s.UID != "mail-71" {
			t.Fatalf("%s: sale %+v", name, s)
		}
		if b.Type != "buy" || b.Qty != 4 || b.Price != 1000 || b.City != "Hideout" || b.At != (ticks-ticksUnixZero)/10000 {
			t.Fatalf("%s: buy %+v", name, b)
		}
	}
}

func TestMailEvent(t *testing.T) {
	cases := []struct {
		kind, body string
		ok         bool
		typ        string
		qty        int64
		price      float64
	}{
		{"MARKETPLACE_BUYORDER_FINISHED_SUMMARY", "100|T4_PLANKS|120000000|1200000|500000", true, "buy", 100, 120.5},
		{"MARKETPLACE_SELLORDER_FINISHED_SUMMARY", "2|T5_MAIN_AXE@3|900000000|450000000", true, "sell", 2, 45000},
		{"MARKETPLACE_SELLORDER_EXPIRED_SUMMARY", "3|5|300000|T4_BAG", true, "sell", 3, 10},
		{"BLACKMARKET_SELLORDER_EXPIRED_SUMMARY", "0|5|0|T4_BAG", false, "", 0, 0},
		{"MARKETPLACE_BUYORDER_EXPIRED_SUMMARY", "0|10|1000000|T4_ORE|0", false, "", 0, 0},
		{"MARKETPLACE_BUYORDER_FINISHED_SUMMARY", "-1|T4_PLANKS|1200000|12000", false, "", 0, 0},
		{"MARKETPLACE_BUYORDER_FINISHED_SUMMARY", "5|<b>hi</b>|1200000|12000", false, "", 0, 0},
		{"MARKETPLACE_BUYORDER_FINISHED_SUMMARY", "5|T4_PLANKS|lots|12000", false, "", 0, 0},
		{"SOME_OTHER_MAIL", "1|2|3|4", false, "", 0, 0},
		{"MARKETPLACE_SELLORDER_FINISHED_SUMMARY", "1|T4_BAG", false, "", 0, 0},
	}
	for _, c := range cases {
		e, ok := MailEvent(c.kind, c.body)
		if ok != c.ok || (ok && (e.Type != c.typ || e.Qty != c.qty || e.Price != c.price)) {
			t.Fatalf("%s %q: got %+v %v", c.kind, c.body, e, ok)
		}
	}
}

func TestPlaces(t *testing.T) {
	for in, want := range map[string]string{"3005": "Caerleon", "7": "Thetford", "0007": "Thetford", "4002-Auction2": "Fort Sterling", "3003": "Black Market",
		"BLACKBANK-2311": "Hideout", "5003": "Brecilien", "1234": "", "@ISLAND@0123abcd-0123-0123-0123-0123456789ab": "", "hello": "", "": ""} {
		if got := CityOf(NormalizeLoc(in)); got != want {
			t.Fatalf("%q: got %q want %q", in, got, want)
		}
	}
}

func TestStore(t *testing.T) {
	dir := t.TempDir()
	s, err := OpenStore(dir)
	if err != nil {
		t.Fatal(err)
	}
	if !s.Add(Event{UID: "a", Type: "buy"}) || s.Add(Event{UID: "a", Type: "buy"}) || !s.Add(Event{UID: "b", Type: "sell", At: 5}) {
		t.Fatal("adding")
	}
	if s.Last() != 2 || len(s.Since(1, 10)) != 1 || s.Since(1, 10)[0].UID != "b" || s.Since(0, 1)[0].UID != "a" {
		t.Fatalf("since: %+v", s.Since(0, 10))
	}
	again, _ := OpenStore(dir)
	if again.ID != s.ID || again.Last() != 2 || again.Add(Event{UID: "a"}) {
		t.Fatal("not read back")
	}
	if !again.Add(Event{UID: "c"}) || again.Last() != 3 {
		t.Fatal("numbering after a restart")
	}
	os.Remove(filepath.Join(dir, "events.jsonl"))
	fresh, _ := OpenStore(dir)
	if fresh.ID == s.ID || fresh.Last() != 0 {
		t.Fatal("an emptied folder keeps its id, so the Tracker would wait for numbers that never come")
	}
}

func testServer(t *testing.T) *Server {
	s, _ := OpenStore("")
	s.Add(Event{UID: "x1", Type: "buy", Item: "T4_BAG", Qty: 1, Price: 10})
	s.Add(Event{UID: "x2", Type: "sell", Item: "T4_BAG", Qty: 1, Price: 20})
	g, _, _ := newTestGame(t)
	return &Server{Port: 47811, Store: s, Game: g, Ops: LoadOps(t.TempDir()), Version: "test", Origins: map[string]bool{}, StartedAt: time.Now()}
}

func call(srv *Server, method, path, host, origin string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, "http://"+host+path, nil)
	r.Host = host
	if origin != "" {
		r.Header.Set("Origin", origin)
	}
	w := httptest.NewRecorder()
	srv.ServeHTTP(w, r)
	return w
}

func TestServer(t *testing.T) {
	srv := testServer(t)
	host := "127.0.0.1:47811"
	w := call(srv, "GET", "/events?after=1", host, SiteOrigin)
	if w.Code != 200 || w.Header().Get("Access-Control-Allow-Origin") != SiteOrigin || w.Header().Get("Cache-Control") != "no-store" {
		t.Fatalf("events: %d %v", w.Code, w.Header())
	}
	if w := call(srv, "GET", "/status", host, AppOrigin); w.Code != 200 || w.Header().Get("Access-Control-Allow-Origin") != AppOrigin {
		t.Fatalf("desktop app origin: %d %v", w.Code, w.Header())
	}
	var ev struct {
		Store  string  `json:"store"`
		Last   int64   `json:"last"`
		Events []Event `json:"events"`
	}
	if json.Unmarshal(w.Body.Bytes(), &ev) != nil || ev.Last != 2 || len(ev.Events) != 1 || ev.Events[0].UID != "x2" || ev.Store != srv.Store.ID {
		t.Fatalf("events body: %s", w.Body.String())
	}
	if w := call(srv, "GET", "/events?after=0&limit=1", "localhost:47811", "http://localhost:8080"); w.Code != 200 || !strings.Contains(w.Body.String(), `"x1"`) || strings.Contains(w.Body.String(), `"x2"`) {
		t.Fatalf("limit / local origin: %d %s", w.Code, w.Body.String())
	}
	for _, bad := range []struct{ host, origin string }{
		{"evil.example:47811", ""},     // a made-up name pointed at this computer
		{"127.0.0.1:9999", ""},         // another port
		{host, "https://evil.example"}, // another site
		{host, "https://poseidondream.github.io.evil.example"},
		{host, "app://albion-crafter.evil.example"},
		{host, "app://evil.example"},
		{host, "null"},
	} {
		if w := call(srv, "GET", "/status", bad.host, bad.origin); w.Code != 403 || w.Header().Get("Access-Control-Allow-Origin") != "" {
			t.Fatalf("%+v: %d", bad, w.Code)
		}
	}
	if w := call(srv, "POST", "/events", host, SiteOrigin); w.Code != 405 {
		t.Fatalf("post: %d", w.Code)
	}
	if w := call(srv, "OPTIONS", "/events", host, SiteOrigin); w.Code != 204 || w.Header().Get("Access-Control-Allow-Private-Network") != "true" {
		t.Fatalf("preflight: %d %v", w.Code, w.Header())
	}
	w = call(srv, "GET", "/status", host, "")
	var st map[string]interface{}
	if w.Code != 200 || json.Unmarshal(w.Body.Bytes(), &st) != nil || st["app"] != "albion-crafter-link" || st["store"] != srv.Store.ID {
		t.Fatalf("status: %s", w.Body.String())
	}
	if w := call(srv, "GET", "/nope", host, ""); w.Code != 404 {
		t.Fatalf("404: %d", w.Code)
	}
}

func opsURLForTest(u string) string { old := opsURL; opsURL = u; return old }
