package main

// The feed the Tracker reads: http://127.0.0.1:47811, on this computer only. Two read-only addresses:
//   /status              is the Link running, has it seen the game, who and where you are
//   /events?after=N      the buys and sales numbered after N
// Only the Albion Crafter site (and the same site run on this computer while developing) may read it: other
// web pages are turned away, and so is a request that reaches it under another host name.

import (
	"encoding/json"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"time"
)

const (
	DefaultPort = 47811
	SiteOrigin  = "https://poseidondream.github.io"
	AppOrigin   = "app://albion-crafter" // the desktop app (desktop/), which shows its own copy of the pages
)

type Server struct {
	Port      int
	Store     *Store
	Game      *Game
	Ops       *Ops
	Version   string
	Demo      bool
	Capture   func() (open int, err string)
	Origins   map[string]bool // more sites allowed to read the feed
	StartedAt time.Time
}

func (s *Server) originOK(o string) bool {
	if o == SiteOrigin || o == AppOrigin || s.Origins[o] {
		return true
	}
	u, err := url.Parse(o)
	if err != nil || u.Path != "" || u.RawQuery != "" {
		return false
	}
	h := u.Hostname()
	return (u.Scheme == "http" || u.Scheme == "https") && (h == "localhost" || h == "127.0.0.1")
}

func (s *Server) hostOK(host string) bool {
	h, p, err := net.SplitHostPort(host)
	if err != nil {
		return false
	}
	return (h == "127.0.0.1" || h == "localhost") && p == strconv.Itoa(s.Port)
}

func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	hd := w.Header()
	hd.Set("Cache-Control", "no-store")
	hd.Set("X-Content-Type-Options", "nosniff")
	hd.Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
	// A page on another site that points a made-up name at this computer still can't read it
	if !s.hostOK(r.Host) {
		http.Error(w, "wrong host", http.StatusForbidden)
		return
	}
	if o := r.Header.Get("Origin"); o != "" {
		if !s.originOK(o) {
			http.Error(w, "this site may not read the Link", http.StatusForbidden)
			return
		}
		hd.Set("Access-Control-Allow-Origin", o)
		hd.Add("Vary", "Origin")
	}
	if r.Method == http.MethodOptions {
		hd.Set("Access-Control-Allow-Methods", "GET")
		hd.Set("Access-Control-Allow-Private-Network", "true")
		hd.Set("Access-Control-Max-Age", "600")
		w.WriteHeader(http.StatusNoContent)
		return
	}
	if r.Method != http.MethodGet {
		http.Error(w, "read only", http.StatusMethodNotAllowed)
		return
	}
	switch r.URL.Path {
	case "/status":
		s.writeJSON(w, s.status())
	case "/events":
		after, _ := strconv.ParseInt(r.URL.Query().Get("after"), 10, 64)
		limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
		if limit <= 0 || limit > 500 {
			limit = 200
		}
		s.writeJSON(w, map[string]interface{}{"store": s.Store.ID, "last": s.Store.Last(), "events": s.Store.Since(after, limit)})
	case "/":
		hd.Set("Content-Type", "text/plain; charset=utf-8")
		_, _ = w.Write([]byte("Albion Crafter Link is running. Open the Tracker: " + SiteOrigin + "/Albion-crafter/tracker.html\n"))
	default:
		http.NotFound(w, r)
	}
}

type status struct {
	App        string `json:"app"`
	Version    string `json:"version"`
	Store      string `json:"store"`
	Last       int64  `json:"last"`
	Demo       bool   `json:"demo"`
	Interfaces int    `json:"interfaces"`
	CaptureErr string `json:"captureError,omitempty"`
	Ops        string `json:"ops"`
	Started    int64  `json:"started"`
	Now        int64  `json:"now"`
	GameStatus
}

func (s *Server) status() status {
	st := status{App: "albion-crafter-link", Version: s.Version, Store: s.Store.ID, Last: s.Store.Last(), Demo: s.Demo,
		Ops: s.Ops.Get().Source, Started: s.StartedAt.UnixMilli(), Now: time.Now().UnixMilli(), GameStatus: s.Game.Status()}
	if s.Capture != nil {
		st.Interfaces, st.CaptureErr = s.Capture()
	}
	return st
}

func (s *Server) writeJSON(w http.ResponseWriter, v interface{}) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	b, err := json.Marshal(v)
	if err != nil {
		http.Error(w, "error", http.StatusInternalServerError)
		return
	}
	_, _ = w.Write(b) // json.Marshal writes < > & and line separators as \u escapes
}
