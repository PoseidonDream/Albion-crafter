package main

// The game numbers its operations (join, buy from an order, read a mail...) in one long list, and a game update
// can insert new ones and move the rest. The Albion Data Project keeps that list current in their client's
// operations.go; the Link ships a copy and fetches the newest one when it starts.

import (
	_ "embed"
	"errors"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync/atomic"
	"time"
)

//go:embed operations.txt
var builtinOps string

var opsURL = "https://raw.githubusercontent.com/ao-data/albiondata-client/master/client/operations.go"

// The operations the Link reads; a list without them all isn't used.
var neededOps = []string{"opJoin", "opGetGameServerByCluster", "opAuctionBuyOffer", "opAuctionSellSpecificItemRequest", "opGetMailInfos", "opReadMail"}

type OpTable struct {
	byName map[string]uint16
	known  map[uint16]bool
	Source string // "built in", "saved copy" or "updated"
}

var opName = regexp.MustCompile(`^op[A-Za-z0-9_]+$`)

// ParseOps reads the const ( ... ) block of operations.go: the first name is 0 (= iota), each next name one more.
func ParseOps(src string) (*OpTable, error) {
	i := strings.Index(src, "const (")
	if i < 0 {
		return nil, errors.New("no const block")
	}
	t := &OpTable{byName: map[string]uint16{}, known: map[uint16]bool{}}
	n := -1
	for _, line := range strings.Split(src[i+len("const ("):], "\n") {
		if c := strings.Index(line, "//"); c >= 0 {
			line = line[:c]
		}
		line = strings.TrimSpace(line)
		if line == "" {
			continue
		}
		if line == ")" {
			break
		}
		f := strings.Fields(line)
		if n < 0 {
			// opUnused OperationType = iota
			if len(f) != 4 || f[2] != "=" || f[3] != "iota" || !opName.MatchString(f[0]) {
				return nil, errors.New("the list doesn't start with = iota")
			}
		} else if len(f) != 1 || !opName.MatchString(f[0]) {
			return nil, errors.New("unexpected line: " + line)
		}
		n++
		if n > 65535 {
			return nil, errors.New("too long")
		}
		t.byName[f[0]] = uint16(n)
		t.known[uint16(n)] = true
	}
	if n < 300 {
		return nil, errors.New("too short")
	}
	for _, name := range neededOps {
		if _, ok := t.byName[name]; !ok {
			return nil, errors.New("missing " + name)
		}
	}
	return t, nil
}

func (t *OpTable) Is(code uint16, name string) bool {
	n, ok := t.byName[name]
	return ok && n == code
}

// Normalize: some game versions send the number with its two bytes swapped (as the Albion Data client handles it).
func (t *OpTable) Normalize(code uint16) uint16 {
	if t.known[code] {
		return code
	}
	if s := code<<8 | code>>8; t.known[s] {
		return s
	}
	if code > 0x00FF && code&0x00FF == 0 {
		return code >> 8
	}
	return code
}

// Ops holds the table in use; Update swaps in a newer one while the Link runs.
type Ops struct{ p atomic.Pointer[OpTable] }

func (o *Ops) Get() *OpTable { return o.p.Load() }

// LoadOps: the copy saved by an earlier update if it reads, else the built-in one.
func LoadOps(dir string) *Ops {
	o := &Ops{}
	t, err := ParseOps(builtinOps)
	if err != nil {
		panic("built-in operation list: " + err.Error())
	}
	t.Source = "built in"
	if b, err := os.ReadFile(filepath.Join(dir, "operations.go.txt")); err == nil {
		if s, err := ParseOps(string(b)); err == nil {
			s.Source = "saved copy"
			t = s
		}
	}
	o.p.Store(t)
	return o
}

// Update fetches the newest list. It keeps the one in use if the fetch or the list is bad.
func (o *Ops) Update(dir string, client *http.Client) error {
	resp, err := client.Get(opsURL)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return errors.New(resp.Status)
	}
	b, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return err
	}
	t, err := ParseOps(string(b))
	if err != nil {
		return err
	}
	t.Source = "updated " + time.Now().Format("2 Jan 2006")
	o.p.Store(t)
	if dir != "" {
		_ = os.WriteFile(filepath.Join(dir, "operations.go.txt"), b, 0o644)
	}
	return nil
}
