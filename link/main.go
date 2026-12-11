// Albion Crafter Link: reads your own market buys and sales from Albion Online while you play and hands them to
// the Albion Crafter Tracker in your browser, so you don't type them in. It listens to the game's traffic on
// this computer (it never sends anything to the game or changes it), keeps what it saw in its own folder, and
// serves it on http://127.0.0.1:47811 to the Albion Crafter site only. Nothing is uploaded anywhere.
package main

import (
	"bufio"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

var version = "dev" // set when built: -ldflags "-X main.version=1.0.0"

func defaultDir() string {
	if d, err := os.UserConfigDir(); err == nil {
		return filepath.Join(d, "AlbionCrafterLink")
	}
	if exe, err := os.Executable(); err == nil {
		return filepath.Join(filepath.Dir(exe), "AlbionCrafterLink-data")
	}
	return "AlbionCrafterLink-data"
}

// fail prints why the Link stopped. On Windows the window would close at once, so it waits for Enter.
func fail(msg string) {
	fmt.Fprintln(os.Stderr, "\n"+msg)
	if runtime.GOOS == "windows" {
		fmt.Fprintln(os.Stderr, "\nPress Enter to close this window.")
		_, _ = bufio.NewReader(os.Stdin).ReadString('\n')
	}
	os.Exit(1)
}

func describe(e Event) string {
	what := map[string]string{"buy now": "Bought", "buy order": "Bought (buy order)", "sell now": "Sold", "sell order": "Sold (sell order)", "sell listed": "Put on a sell order:"}[e.Type+" "+e.How]
	s := fmt.Sprintf("%s %s × %s at %s each", what, fmtNum(float64(e.Qty)), e.Item, fmtNum(e.Price))
	if e.City != "" {
		s += " in " + e.City
	}
	if e.Note != "" && !strings.HasSuffix(e.Note, "filled") && e.How != "listed" {
		s += " (" + e.Note + ")"
	}
	if e.Demo {
		s = "[demo] " + s
	}
	return s
}

func fmtNum(x float64) string {
	if x != float64(int64(x)) {
		return fmt.Sprintf("%.2f", x)
	}
	s := fmt.Sprintf("%d", int64(x))
	for i := len(s) - 3; i > 0 && s[i-1] != '-'; i -= 3 {
		s = s[:i] + "," + s[i:]
	}
	return s
}

func main() {
	port := flag.Int("port", DefaultPort, "port for the Tracker to read from (on this computer only)")
	dir := flag.String("data", defaultDir(), "folder for what the Link saw")
	demo := flag.Bool("demo", false, "send made-up trades instead of reading the game, to try the Tracker")
	noUpdate := flag.Bool("no-update", false, "don't fetch the newest list of the game's operations at start")
	allow := flag.String("allow-origin", "", "more sites allowed to read the Link, comma separated (for developing)")
	parent := flag.Int("exit-with", 0, "stop when the process with this id ends (the desktop app passes its own)")
	flag.Parse()
	if *parent > 0 {
		exitWith(*parent)
	}
	log.SetFlags(log.Ltime)

	fmt.Printf("Albion Crafter Link %s\n", version)
	fmt.Println("Reads your own market buys and sales from Albion Online for the Albion Crafter Tracker.")
	fmt.Println("Leave this window open while you play. Close it to stop.")
	fmt.Println()

	store, err := OpenStore(*dir)
	if err != nil {
		fail("Can't use the folder " + *dir + ": " + err.Error())
	}
	ops := LoadOps(*dir)
	game := NewGame(ops.Get, func(e Event) {
		if *demo {
			e.Demo = true
		}
		store.Add(e)
	})
	store.OnAdd = func(e Event) { log.Print(describe(e)) }

	ln, err := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", *port))
	if err != nil {
		fail(fmt.Sprintf("Port %d is busy: the Link is probably running already (look for its other window).\n(%v)", *port, err))
	}
	srv := &Server{Port: *port, Store: store, Game: game, Ops: ops, Version: version, Demo: *demo, Origins: map[string]bool{}, StartedAt: time.Now()}
	for _, o := range strings.Split(*allow, ",") {
		if o = strings.TrimRight(strings.TrimSpace(o), "/"); o != "" {
			srv.Origins[o] = true
		}
	}
	go func() {
		hs := &http.Server{Handler: srv, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 10 * time.Second, WriteTimeout: 10 * time.Second}
		if err := hs.Serve(ln); err != nil {
			fail("The Link's feed stopped: " + err.Error())
		}
	}()

	if *demo {
		log.Print("Demo mode: made-up trades in a few seconds, nothing is read from the game.")
		go runDemo(game, 4*time.Second)
	} else {
		if !*noUpdate {
			go func() {
				if err := ops.Update(*dir, &http.Client{Timeout: 15 * time.Second}); err != nil {
					log.Printf("Couldn't fetch the newest list of the game's operations (%v); using the %s one.", err, ops.Get().Source)
				}
			}()
		}
		c := NewCapture(game)
		c.Start()
		srv.Capture = c.Status
		if n, _ := c.Status(); n > 0 {
			log.Print("Waiting for the game. Buys and sales show up here as you make them.")
		}
	}
	log.Printf("Feed for the Tracker: http://127.0.0.1:%d  (saved in %s)", *port, *dir)
	log.Printf("Open the Tracker: %s/Albion-crafter/tracker.html", SiteOrigin)

	go func() {
		for range time.Tick(time.Second) {
			game.Tick()
		}
	}()
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt)
	<-stop
	game.Tick()
	log.Print("Stopped.")
}
