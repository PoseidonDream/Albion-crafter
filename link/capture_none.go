//go:build nopcap

package main

// A Link built without network capture (go build -tags nopcap): for trying the Tracker with -demo on a
// computer without libpcap.

type Capture struct{}

func NewCapture(*Game) *Capture          { return &Capture{} }
func (c *Capture) Start()                {}
func (c *Capture) Status() (int, string) { return 0, "This Link was built without network capture." }
