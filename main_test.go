package main

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"time"
)

func testStore(t *testing.T) *store {
	t.Helper()
	return newStore(filepath.Join(t.TempDir(), "data.json"))
}

func post(t *testing.T, h http.HandlerFunc, body string) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest("POST", "/", bytes.NewBufferString(body))
	rec := httptest.NewRecorder()
	h(rec, req)
	return rec
}

func TestGuidePublishAndState(t *testing.T) {
	s := testStore(t)
	rec := post(t, s.postGuide, `{"author_id":"pilot-1234","author_name":"oz","title":"the striped ones","body":"six legs. grazes."}`)
	if rec.Code != 201 {
		t.Fatalf("guide post: %d %s", rec.Code, rec.Body)
	}
	rec = httptest.NewRecorder()
	s.state(rec, httptest.NewRequest("GET", "/api/state", nil))
	var out struct {
		Guide []GuideEntry `json:"guide"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil || len(out.Guide) != 1 {
		t.Fatalf("state guide: %v %+v", err, out)
	}
	// persisted across store reload
	s2 := newStore(s.path)
	if len(s2.Guide) != 1 || s2.Guide[0].Title != "the striped ones" {
		t.Fatalf("reload lost guide: %+v", s2.Guide)
	}
}

func TestGuideValidationAndCooldown(t *testing.T) {
	s := testStore(t)
	if rec := post(t, s.postGuide, `{"author_id":"pilot-1234","title":"","body":"x"}`); rec.Code != 400 {
		t.Fatalf("empty title accepted: %d", rec.Code)
	}
	if rec := post(t, s.postGuide, `{"author_id":"pilot-1234","title":"a","body":"b"}`); rec.Code != 201 {
		t.Fatalf("first post: %d", rec.Code)
	}
	if rec := post(t, s.postGuide, `{"author_id":"pilot-1234","title":"a","body":"b"}`); rec.Code != 429 {
		t.Fatalf("cooldown not enforced: %d", rec.Code)
	}
}

func TestTransmissionDelayed(t *testing.T) {
	s := testStore(t)
	rec := post(t, s.postTransmission, `{"from_id":"pilot-1234","from_name":"oz","system_id":"s1","body":"anyone out there"}`)
	if rec.Code != 202 {
		t.Fatalf("transmission: %d %s", rec.Code, rec.Body)
	}
	rec = httptest.NewRecorder()
	s.state(rec, httptest.NewRequest("GET", "/api/state", nil))
	var out struct {
		Transmissions []Transmission `json:"transmissions"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	if len(out.Transmissions) != 0 {
		t.Fatalf("transmission delivered instantly; sub-etha is slow")
	}
	s.mu.Lock()
	s.Transmissions[0].DeliverAt = time.Now().Add(-time.Second).Unix()
	s.mu.Unlock()
	rec = httptest.NewRecorder()
	s.state(rec, httptest.NewRequest("GET", "/api/state", nil))
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	if len(out.Transmissions) != 1 {
		t.Fatalf("transmission never delivered")
	}
}

func TestMemorialAndPresence(t *testing.T) {
	s := testStore(t)
	if rec := post(t, s.postMemorial, `{"builder_id":"pilot-1234","planet_id":"s1p0","x":0.5,"y":0.7,"inscription":"someone was here"}`); rec.Code != 201 {
		t.Fatalf("memorial: %d %s", rec.Code, rec.Body)
	}
	if rec := post(t, s.postMemorial, `{"builder_id":"pilot-9999","planet_id":"s1p0","x":2,"y":0.7}`); rec.Code != 400 {
		t.Fatalf("out of bounds memorial accepted: %d", rec.Code)
	}
	if rec := post(t, s.postPresence, `{"pilot_id":"pilot-1234","self_name":"oz","system_id":"s1","planet_id":"s1p0"}`); rec.Code != 200 {
		t.Fatalf("presence: %d", rec.Code)
	}
	rec := httptest.NewRecorder()
	s.state(rec, httptest.NewRequest("GET", "/api/state", nil))
	var out struct {
		Memorials []Memorial `json:"memorials"`
		Presence  []Presence `json:"presence"`
	}
	_ = json.Unmarshal(rec.Body.Bytes(), &out)
	if len(out.Memorials) != 1 || len(out.Presence) != 1 {
		t.Fatalf("state: %+v", out)
	}
}
