package main

// The Link keeps every buy and sale it saw in events.jsonl (one JSON line each) in its folder, so trades made
// while the Tracker is closed are still there when you open it. Each one has a number; the Tracker asks for the
// ones after the last number it has. The folder's id changes if the file is deleted, so the Tracker starts over.

import (
	"bufio"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const keepEvents = 5000

type Store struct {
	mu     sync.Mutex
	path   string
	ID     string
	events []Event
	uids   map[string]bool
	last   int64
	now    func() time.Time
	OnAdd  func(Event)
}

// OpenStore reads dir/events.jsonl (dir "" keeps everything in memory only).
func OpenStore(dir string) (*Store, error) {
	s := &Store{uids: map[string]bool{}, now: time.Now}
	if dir == "" {
		s.ID = randomID()
		return s, nil
	}
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return nil, err
	}
	s.path = filepath.Join(dir, "events.jsonl")
	idPath := filepath.Join(dir, "store-id.txt")
	if b, err := os.ReadFile(idPath); err == nil && len(strings.TrimSpace(string(b))) == 16 {
		s.ID = strings.TrimSpace(string(b))
	}
	f, err := os.Open(s.path)
	if err == nil {
		sc := bufio.NewScanner(f)
		sc.Buffer(make([]byte, 64*1024), 64*1024)
		for sc.Scan() {
			var e Event
			if json.Unmarshal(sc.Bytes(), &e) != nil || e.N <= 0 || e.UID == "" {
				continue
			}
			s.events = append(s.events, e)
			s.uids[e.UID] = true
			if e.N > s.last {
				s.last = e.N
			}
		}
		f.Close()
		if len(s.events) > keepEvents {
			s.events = s.events[len(s.events)-keepEvents:]
		}
	}
	if s.ID == "" || (err != nil && s.last == 0) {
		// A new or emptied folder: a new id, so the Tracker doesn't wait for numbers it already has
		s.ID = randomID()
		if err := os.WriteFile(idPath, []byte(s.ID+"\n"), 0o644); err != nil {
			return nil, err
		}
	}
	return s, nil
}

func randomID() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// Add numbers and keeps an event; one seen before (same uid, like a mail opened twice) is skipped.
func (s *Store) Add(e Event) bool {
	s.mu.Lock()
	if e.UID == "" || s.uids[e.UID] {
		s.mu.Unlock()
		return false
	}
	s.last++
	e.N = s.last
	if e.At <= 0 {
		e.At = s.now().UnixMilli()
	}
	s.uids[e.UID] = true
	s.events = append(s.events, e)
	if len(s.events) > keepEvents {
		s.events = s.events[len(s.events)-keepEvents:]
	}
	if s.path != "" {
		if f, err := os.OpenFile(s.path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644); err == nil {
			b, _ := json.Marshal(e)
			_, _ = f.Write(append(b, '\n'))
			f.Close()
		}
	}
	cb := s.OnAdd
	s.mu.Unlock()
	if cb != nil {
		cb(e)
	}
	return true
}

// Since: the events numbered after n, oldest first, at most limit.
func (s *Store) Since(n int64, limit int) []Event {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []Event{}
	for _, e := range s.events {
		if e.N > n {
			out = append(out, e)
			if len(out) >= limit {
				break
			}
		}
	}
	return out
}

func (s *Store) Last() int64 {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.last
}
