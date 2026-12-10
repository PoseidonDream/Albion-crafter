//go:build !nopcap

package main

// Reading the game's traffic. It only listens (like the Albion Data client and the Statistics Analysis Tool):
// it never sends anything to the game or changes what the game sends. On Windows this needs Npcap; on macOS
// and Linux it needs permission to capture (run it with sudo, or give it the capture permission).

import (
	"fmt"
	"log"
	"strings"
	"sync"
	"time"

	"github.com/PoseidonDream/Albion-crafter/link/photon"
	"github.com/google/gopacket"
	"github.com/google/gopacket/layers"
	"github.com/google/gopacket/pcap"
)

const (
	gamePort   = 5056 // the game server's port
	snapLen    = 262144
	rescanTime = 30 * time.Second
)

type Capture struct {
	game *Game
	mu   sync.Mutex
	open map[string]bool
	err  string
}

func NewCapture(g *Game) *Capture { return &Capture{game: g, open: map[string]bool{}} }

// Start listens on every network connection now and checks for new ones (a VPN, Wi-Fi) every 30 seconds.
func (c *Capture) Start() {
	c.scan(true)
	go func() {
		for range time.Tick(rescanTime) {
			c.scan(false)
		}
	}()
}

func (c *Capture) Status() (int, string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	return len(c.open), c.err
}

func (c *Capture) scan(first bool) {
	devs, err := pcap.FindAllDevs()
	if err != nil {
		c.setErr(captureHint(err))
		return
	}
	var failed []string
	for _, d := range devs {
		c.mu.Lock()
		have := c.open[d.Name]
		c.mu.Unlock()
		if have || len(d.Addresses) == 0 || d.Flags&0x1 != 0 { // 0x1: loopback
			continue
		}
		h, err := pcap.OpenLive(d.Name, snapLen, false, pcap.BlockForever)
		if err != nil {
			failed = append(failed, err.Error())
			continue
		}
		if err := h.SetBPFFilter(fmt.Sprintf("udp port %d or tcp port %d", gamePort, gamePort)); err != nil {
			h.Close()
			continue
		}
		c.mu.Lock()
		c.open[d.Name] = true
		c.err = ""
		c.mu.Unlock()
		name := d.Description
		if name == "" {
			name = d.Name
		}
		log.Printf("Listening on %s", name)
		go c.run(d.Name, h)
	}
	n, _ := c.Status()
	if n == 0 {
		if len(failed) > 0 {
			c.setErr(captureHint(fmt.Errorf("%s", failed[0])))
		} else if first {
			c.setErr("No network connection to listen on was found.")
		}
	}
}

func (c *Capture) setErr(s string) {
	c.mu.Lock()
	changed := c.err != s
	c.err = s
	c.mu.Unlock()
	if changed {
		log.Print(s)
	}
}

func captureHint(err error) string {
	s := err.Error()
	l := strings.ToLower(s)
	switch {
	case strings.Contains(l, "wpcap") || strings.Contains(l, "packet.dll") || strings.Contains(l, "couldn't load") || strings.Contains(l, "the specified module could not be found"):
		return "Npcap isn't installed. Install it from https://npcap.com (the default options are fine), then start the Link again."
	case strings.Contains(l, "permission") || strings.Contains(l, "operation not permitted"):
		return "No permission to read network traffic. Start the Link with sudo (macOS, Linux), or as administrator. (" + s + ")"
	}
	return "Can't read network traffic: " + s
}

func (c *Capture) run(dev string, h *pcap.Handle) {
	defer func() {
		h.Close()
		c.mu.Lock()
		delete(c.open, dev)
		c.mu.Unlock()
	}()
	p := photon.NewPhotonParser(c.game.OnRequest, func(op byte, rc int16, _ string, params map[byte]interface{}) { c.game.OnResponse(op, rc, params) }, c.game.OnEvent)
	p.OnEncrypted = c.game.OnEncrypted
	src := gopacket.NewPacketSource(h, h.LinkType())
	for pkt := range src.Packets() {
		var payload []byte
		if u := pkt.Layer(layers.LayerTypeUDP); u != nil {
			payload = u.(*layers.UDP).Payload
		} else if t := pkt.Layer(layers.LayerTypeTCP); t != nil {
			payload = t.(*layers.TCP).Payload
		}
		if len(payload) > 0 {
			receive(p, payload)
		}
	}
}

// receive: one bad packet must not stop the Link
func receive(p *photon.PhotonParser, payload []byte) {
	defer func() {
		if r := recover(); r != nil {
			log.Printf("Skipped a packet that couldn't be read: %v", r)
		}
	}()
	p.ReceivePacket(payload)
}
