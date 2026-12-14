package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type Customer struct {
	ID        string `json:"id"`
	Email     string `json:"email"`
	Status    string `json:"status"`
	PeriodEnd int64  `json:"periodEnd"`
	Updated   int64  `json:"updated"`
}

func (c Customer) Active(now time.Time) bool {
	switch c.Status {
	case "active", "trialing":
		return true
	case "past_due":
		return c.PeriodEnd == 0 || now.Unix() < c.PeriodEnd+3*86400
	}
	return false
}

type Store struct {
	mu   sync.Mutex
	path string
	data map[string]Customer
}

func OpenStore(path string) (*Store, error) {
	s := &Store{path: path, data: map[string]Customer{}}
	raw, err := os.ReadFile(path)
	if errors.Is(err, os.ErrNotExist) {
		return s, nil
	}
	if err != nil {
		return nil, err
	}
	if err := json.Unmarshal(raw, &s.data); err != nil {
		return nil, err
	}
	return s, nil
}

func (s *Store) Get(id string) (Customer, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	c, ok := s.data[id]
	return c, ok
}

func (s *Store) Put(c Customer) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	prev, ok := s.data[c.ID]
	if ok && c.Email == "" {
		c.Email = prev.Email
	}
	c.Updated = time.Now().Unix()
	s.data[c.ID] = c
	raw, err := json.MarshalIndent(s.data, "", "  ")
	if err != nil {
		return err
	}
	if err := os.MkdirAll(filepath.Dir(s.path), 0o700); err != nil {
		return err
	}
	tmp := s.path + ".tmp"
	if err := os.WriteFile(tmp, raw, 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, s.path)
}

type Tokens struct {
	Secret []byte
	TTL    time.Duration
}

type claims struct {
	Customer string `json:"c"`
	Exp      int64  `json:"e"`
}

var errBadToken = errors.New("bad token")

func (t Tokens) sign(body string) string {
	mac := hmac.New(sha256.New, t.Secret)
	mac.Write([]byte(body))
	return base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

func (t Tokens) Issue(customer string, now time.Time) string {
	raw, _ := json.Marshal(claims{Customer: customer, Exp: now.Add(t.TTL).Unix()})
	body := base64.RawURLEncoding.EncodeToString(raw)
	return body + "." + t.sign(body)
}

func (t Tokens) Verify(token string, now time.Time) (string, error) {
	body, sig, ok := strings.Cut(token, ".")
	if !ok || !hmac.Equal([]byte(sig), []byte(t.sign(body))) {
		return "", errBadToken
	}
	raw, err := base64.RawURLEncoding.DecodeString(body)
	if err != nil {
		return "", errBadToken
	}
	var c claims
	if err := json.Unmarshal(raw, &c); err != nil || c.Customer == "" || now.Unix() > c.Exp {
		return "", errBadToken
	}
	return c.Customer, nil
}
