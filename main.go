// noctis remix: one small service serving the game and the shared
// traces of the universe — guide entries, memorials, pilot presence,
// and slow sub-etha broadcasts. standard library only; the store is
// a json file written atomically. laziness: this is a tiny always-on
// service by design (presence and propagation delay need a clock),
// capped small in the deploy manifest.
package main

import (
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

//go:embed public
var publicFS embed.FS

type GuideEntry struct {
	ID         string `json:"id"`
	AuthorID   string `json:"author_id"`
	AuthorName string `json:"author_name"` // broadcast name, a claim not a registry
	Title      string `json:"title"`
	Body       string `json:"body"`
	EntityID   string `json:"entity_id,omitempty"`
	CreatedAt  int64  `json:"created_at"`
}

type Memorial struct {
	ID          string  `json:"id"`
	BuilderID   string  `json:"builder_id"`
	BuilderName string  `json:"builder_name"`
	PlanetID    string  `json:"planet_id"`
	X           float64 `json:"x"`
	Y           float64 `json:"y"`
	Inscription string  `json:"inscription"`
	CreatedAt   int64   `json:"created_at"`
}

type Transmission struct {
	ID        string `json:"id"`
	FromID    string `json:"from_id"`
	FromName  string `json:"from_name"`
	SystemID  string `json:"system_id"`
	Body      string `json:"body"`
	SentAt    int64  `json:"sent_at"`
	DeliverAt int64  `json:"deliver_at"`
}

type Presence struct {
	PilotID   string  `json:"pilot_id"`
	SelfName  string  `json:"self_name"`
	SystemID  string  `json:"system_id"`
	PlanetID  string  `json:"planet_id,omitempty"`
	X         float64 `json:"x"`
	Y         float64 `json:"y"`
	UpdatedAt int64   `json:"updated_at"`
}

type store struct {
	mu            sync.Mutex
	path          string
	Guide         []GuideEntry   `json:"guide"`
	Memorials     []Memorial     `json:"memorials"`
	Transmissions []Transmission `json:"transmissions"`
	presence      map[string]Presence
	lastWrite     map[string]time.Time
}

const (
	maxGuide      = 2000
	maxMemorials  = 2000
	maxTrans      = 1000
	presenceTTL   = 90 * time.Second
	transDelay    = 45 * time.Second // sub-etha propagation, slice 1 constant
	writeCooldown = 3 * time.Second
)

func newStore(path string) *store {
	s := &store{path: path, presence: map[string]Presence{}, lastWrite: map[string]time.Time{}}
	if b, err := os.ReadFile(path); err == nil {
		_ = json.Unmarshal(b, s)
	}
	if s.Guide == nil {
		s.Guide = []GuideEntry{}
	}
	if s.Memorials == nil {
		s.Memorials = []Memorial{}
	}
	if s.Transmissions == nil {
		s.Transmissions = []Transmission{}
	}
	return s
}

func (s *store) saveLocked() {
	b, err := json.Marshal(s)
	if err != nil {
		log.Printf("store marshal: %v", err)
		return
	}
	tmp := s.path + ".tmp"
	if err := os.MkdirAll(filepath.Dir(s.path), 0o755); err != nil {
		log.Printf("store mkdir: %v", err)
		return
	}
	if err := os.WriteFile(tmp, b, 0o644); err != nil {
		log.Printf("store write: %v", err)
		return
	}
	if err := os.Rename(tmp, s.path); err != nil {
		log.Printf("store rename: %v", err)
	}
}

func id() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func clean(s string, max int) string {
	s = strings.TrimSpace(s)
	r := []rune(s)
	if len(r) > max {
		r = r[:max]
	}
	return string(r)
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func readJSON(w http.ResponseWriter, r *http.Request, v any) bool {
	r.Body = http.MaxBytesReader(w, r.Body, 32*1024)
	if err := json.NewDecoder(r.Body).Decode(v); err != nil {
		writeJSON(w, 400, map[string]string{"error": "bad json"})
		return false
	}
	return true
}

// rateOK is a small per-pilot write cooldown; the guide is a notebook,
// not a firehose.
func (s *store) rateOK(pilot string) bool {
	now := time.Now()
	if last, ok := s.lastWrite[pilot]; ok && now.Sub(last) < writeCooldown {
		return false
	}
	s.lastWrite[pilot] = now
	return true
}

func validPilot(p string) bool { return len(p) >= 8 && len(p) <= 64 }

func (s *store) state(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now()
	pres := []Presence{}
	for pid, p := range s.presence {
		if now.Sub(time.Unix(p.UpdatedAt, 0)) > presenceTTL {
			delete(s.presence, pid)
			continue
		}
		pres = append(pres, p)
	}
	trans := []Transmission{}
	for _, t := range s.Transmissions {
		if t.DeliverAt <= now.Unix() {
			trans = append(trans, t)
		}
	}
	guide := append([]GuideEntry{}, s.Guide...)
	sort.Slice(guide, func(i, j int) bool { return guide[i].CreatedAt > guide[j].CreatedAt })
	if len(guide) > 200 {
		guide = guide[:200]
	}
	writeJSON(w, 200, map[string]any{
		"guide": guide, "memorials": s.Memorials,
		"transmissions": trans, "presence": pres, "now": now.Unix(),
	})
}

func (s *store) postGuide(w http.ResponseWriter, r *http.Request) {
	var in GuideEntry
	if !readJSON(w, r, &in) {
		return
	}
	in.Title = clean(in.Title, 120)
	in.Body = clean(in.Body, 4000)
	in.AuthorName = clean(in.AuthorName, 60)
	in.EntityID = clean(in.EntityID, 80)
	if !validPilot(in.AuthorID) || in.Title == "" || in.Body == "" {
		writeJSON(w, 400, map[string]string{"error": "title and body required"})
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.rateOK(in.AuthorID) {
		writeJSON(w, 429, map[string]string{"error": "slow down"})
		return
	}
	in.ID = id()
	in.CreatedAt = time.Now().Unix()
	s.Guide = append(s.Guide, in)
	if len(s.Guide) > maxGuide {
		s.Guide = s.Guide[len(s.Guide)-maxGuide:]
	}
	s.saveLocked()
	writeJSON(w, 201, in)
}

func (s *store) postMemorial(w http.ResponseWriter, r *http.Request) {
	var in Memorial
	if !readJSON(w, r, &in) {
		return
	}
	in.Inscription = clean(in.Inscription, 240)
	in.BuilderName = clean(in.BuilderName, 60)
	in.PlanetID = clean(in.PlanetID, 80)
	if !validPilot(in.BuilderID) || in.PlanetID == "" || in.X < 0 || in.X > 1 || in.Y < 0 || in.Y > 1 {
		writeJSON(w, 400, map[string]string{"error": "planet and position required"})
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.rateOK(in.BuilderID) {
		writeJSON(w, 429, map[string]string{"error": "slow down"})
		return
	}
	in.ID = id()
	in.CreatedAt = time.Now().Unix()
	s.Memorials = append(s.Memorials, in)
	if len(s.Memorials) > maxMemorials {
		s.Memorials = s.Memorials[len(s.Memorials)-maxMemorials:]
	}
	s.saveLocked()
	writeJSON(w, 201, in)
}

func (s *store) postTransmission(w http.ResponseWriter, r *http.Request) {
	var in Transmission
	if !readJSON(w, r, &in) {
		return
	}
	in.Body = clean(in.Body, 500)
	in.FromName = clean(in.FromName, 60)
	in.SystemID = clean(in.SystemID, 80)
	if !validPilot(in.FromID) || in.Body == "" {
		writeJSON(w, 400, map[string]string{"error": "body required"})
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	if !s.rateOK(in.FromID) {
		writeJSON(w, 429, map[string]string{"error": "slow down"})
		return
	}
	now := time.Now()
	in.ID = id()
	in.SentAt = now.Unix()
	in.DeliverAt = now.Add(transDelay).Unix()
	s.Transmissions = append(s.Transmissions, in)
	if len(s.Transmissions) > maxTrans {
		s.Transmissions = s.Transmissions[len(s.Transmissions)-maxTrans:]
	}
	s.saveLocked()
	// receipt is never guaranteed; the sender learns only that it left
	writeJSON(w, 202, map[string]any{"id": in.ID, "deliver_at": in.DeliverAt})
}

func (s *store) postPresence(w http.ResponseWriter, r *http.Request) {
	var in Presence
	if !readJSON(w, r, &in) {
		return
	}
	in.SelfName = clean(in.SelfName, 60)
	in.SystemID = clean(in.SystemID, 80)
	in.PlanetID = clean(in.PlanetID, 80)
	if !validPilot(in.PilotID) || in.SystemID == "" {
		writeJSON(w, 400, map[string]string{"error": "system required"})
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	in.UpdatedAt = time.Now().Unix()
	s.presence[in.PilotID] = in
	writeJSON(w, 200, map[string]bool{"ok": true})
}

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8152"
	}
	host := os.Getenv("HOST")
	if host == "" {
		host = "127.0.0.1"
	}
	dataFile := os.Getenv("NOCTIS_DATA_FILE")
	if dataFile == "" {
		dataFile = "data.json"
	}
	tokenFile := os.Getenv("NOCTIS_TOKEN_FILE")
	if tokenFile == "" {
		tokenFile = ".deploy-token"
	}
	s := newStore(dataFile)
	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]any{"ok": true, "service": "noctis-remix"})
	})
	mux.HandleFunc("GET /.deploy-token", func(w http.ResponseWriter, r *http.Request) {
		b, err := os.ReadFile(tokenFile)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", "text/plain")
		_, _ = w.Write(b)
	})
	mux.HandleFunc("GET /api/state", s.state)
	mux.HandleFunc("POST /api/guide", s.postGuide)
	mux.HandleFunc("POST /api/memorial", s.postMemorial)
	mux.HandleFunc("POST /api/transmission", s.postTransmission)
	mux.HandleFunc("POST /api/presence", s.postPresence)
	sub, err := fs.Sub(publicFS, "public")
	if err != nil {
		log.Fatal(err)
	}
	mux.Handle("GET /", http.FileServer(http.FS(sub)))
	// socket activation + idle exit: the box loads nothing it does not
	// need. under systemd the listening socket arrives as fd 3 and the
	// process exits after a quiet spell; presence is heartbeat-based
	// and sub-etha delivery is computed from timestamps, so neither
	// needs a resident clock.
	var lastActivity atomic.Int64
	lastActivity.Store(time.Now().Unix())
	handler := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		lastActivity.Store(time.Now().Unix())
		mux.ServeHTTP(w, r)
	})
	if idle := os.Getenv("NOCTIS_IDLE_EXIT_SECONDS"); idle != "" {
		if secs, err := strconv.Atoi(idle); err == nil && secs > 0 {
			go func() {
				for range time.Tick(20 * time.Second) {
					if time.Now().Unix()-lastActivity.Load() > int64(secs) {
						log.Printf("idle %ds, exiting", secs)
						os.Exit(0)
					}
				}
			}()
		}
	}
	var ln net.Listener
	if os.Getenv("LISTEN_FDS") != "" {
		ln, err = net.FileListener(os.NewFile(3, "systemd-socket"))
	} else {
		ln, err = net.Listen("tcp", fmt.Sprintf("%s:%s", host, port))
	}
	if err != nil {
		log.Fatal(err)
	}
	log.Printf("noctis-remix listening on %s", ln.Addr())
	srv := &http.Server{Handler: handler, ReadHeaderTimeout: 10 * time.Second}
	log.Fatal(srv.Serve(ln))
}
