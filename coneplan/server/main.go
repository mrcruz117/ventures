// ConePlan server: serves the static app and sells clean PDFs through Stripe Checkout.
// With no STRIPE_SECRET_KEY set it runs in free mode: no watermark, no checkout.
package main

import (
	"bytes"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"time"
)

type config struct {
	StripeKey  string
	StripeAPI  string
	PriceCents int
	BaseURL    string
	Secret     []byte
	WebDir     string
}

type server struct {
	cfg    config
	client *http.Client
}

func main() {
	cfg := config{
		StripeKey:  os.Getenv("STRIPE_SECRET_KEY"),
		StripeAPI:  envOr("STRIPE_API", "https://api.stripe.com"),
		PriceCents: 2900,
		BaseURL:    strings.TrimRight(envOr("BASE_URL", "http://localhost:8080"), "/"),
		Secret:     []byte(os.Getenv("TOKEN_SECRET")),
		WebDir:     envOr("WEB_DIR", "web"),
	}
	if len(cfg.Secret) == 0 {
		b := make([]byte, 32)
		_, _ = rand.Read(b)
		cfg.Secret = b
		if cfg.StripeKey != "" {
			log.Print("warning: TOKEN_SECRET unset; unlock tokens will not survive a restart")
		}
	}
	addr := ":" + envOr("PORT", "8080")
	log.Printf("coneplan on %s (paid mode: %v)", addr, cfg.StripeKey != "")
	log.Fatal(http.ListenAndServe(addr, newServer(cfg).routes()))
}

func envOr(k, d string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return d
}

func newServer(cfg config) *server {
	return &server{cfg: cfg, client: &http.Client{Timeout: 15 * time.Second}}
}

func (s *server) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/config", s.handleConfig)
	mux.HandleFunc("POST /api/checkout", s.handleCheckout)
	mux.HandleFunc("GET /api/unlock", s.handleUnlock)
	mux.HandleFunc("GET /api/verify", s.handleVerify)
	mux.HandleFunc("GET /robots.txt", s.handleRobots)
	mux.HandleFunc("GET /sitemap.xml", s.handleSitemap)
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) { w.Write([]byte("ok")) })
	mux.HandleFunc("/", s.handleStatic)
	return securityHeaders(mux)
}

func securityHeaders(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		h.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func (s *server) paid() bool { return s.cfg.StripeKey != "" }

func (s *server) handleConfig(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, 200, map[string]any{"paid": s.paid(), "priceCents": s.cfg.PriceCents})
}

// planKey identifies a plan by its engineering answers only, so editing the title block
// after paying does not lose the unlock.
func validPlanKey(k string) bool {
	if len(k) == 0 || len(k) > 300 {
		return false
	}
	for _, c := range k {
		if !(c >= 'a' && c <= 'z' || c >= '0' && c <= '9' || c == '-' || c == '.' || c == '_' || c == '~') {
			return false
		}
	}
	return true
}

func (s *server) handleCheckout(w http.ResponseWriter, r *http.Request) {
	if !s.paid() {
		writeJSON(w, 400, map[string]string{"error": "payments are not enabled"})
		return
	}
	var body struct {
		PlanKey string `json:"planKey"`
		Hash    string `json:"hash"`
	}
	if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&body); err != nil || !validPlanKey(body.PlanKey) || len(body.Hash) > 2000 {
		writeJSON(w, 400, map[string]string{"error": "bad request"})
		return
	}
	hash := strings.TrimPrefix(body.Hash, "#")
	form := url.Values{
		"mode":                                          {"payment"},
		"line_items[0][quantity]":                       {"1"},
		"line_items[0][price_data][currency]":           {"usd"},
		"line_items[0][price_data][unit_amount]":        {fmt.Sprint(s.cfg.PriceCents)},
		"line_items[0][price_data][product_data][name]": {"ConePlan traffic control plan (PDF)"},
		"metadata[plan_key]":                            {body.PlanKey},
		"success_url":                                   {s.cfg.BaseURL + "/?paid={CHECKOUT_SESSION_ID}#" + hash},
		"cancel_url":                                    {s.cfg.BaseURL + "/#" + hash},
		"allow_promotion_codes":                         {"true"},
	}
	var out struct {
		URL string `json:"url"`
	}
	if err := s.stripe("POST", "/v1/checkout/sessions", form, &out); err != nil {
		log.Printf("checkout: %v", err)
		writeJSON(w, 502, map[string]string{"error": "could not start checkout"})
		return
	}
	writeJSON(w, 200, map[string]string{"url": out.URL})
}

// handleUnlock exchanges a paid Checkout Session for a signed token bound to its plan.
func (s *server) handleUnlock(w http.ResponseWriter, r *http.Request) {
	id := r.URL.Query().Get("session_id")
	if !s.paid() || !strings.HasPrefix(id, "cs_") || len(id) > 300 {
		writeJSON(w, 400, map[string]string{"error": "bad request"})
		return
	}
	var sess struct {
		PaymentStatus string            `json:"payment_status"`
		Metadata      map[string]string `json:"metadata"`
	}
	if err := s.stripe("GET", "/v1/checkout/sessions/"+url.PathEscape(id), nil, &sess); err != nil {
		log.Printf("unlock: %v", err)
		writeJSON(w, 502, map[string]string{"error": "could not check payment"})
		return
	}
	if sess.PaymentStatus != "paid" {
		writeJSON(w, 402, map[string]string{"error": "not paid"})
		return
	}
	key := sess.Metadata["plan_key"]
	writeJSON(w, 200, map[string]string{"token": s.sign(key), "planKey": key})
}

func (s *server) handleVerify(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	writeJSON(w, 200, map[string]bool{"ok": s.verify(q.Get("token"), q.Get("plan_key"))})
}

func (s *server) sign(planKey string) string {
	m := hmac.New(sha256.New, s.cfg.Secret)
	m.Write([]byte("plan:" + planKey))
	return hex.EncodeToString(m.Sum(nil))
}

func (s *server) verify(token, planKey string) bool {
	if !validPlanKey(planKey) {
		return false
	}
	return hmac.Equal([]byte(token), []byte(s.sign(planKey)))
}

func (s *server) stripe(method, path string, form url.Values, out any) error {
	var body io.Reader
	if form != nil {
		body = strings.NewReader(form.Encode())
	}
	req, err := http.NewRequest(method, s.cfg.StripeAPI+path, body)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Basic "+base64.StdEncoding.EncodeToString([]byte(s.cfg.StripeKey+":")))
	if form != nil {
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	}
	res, err := s.client.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if res.StatusCode >= 300 {
		return errors.New(res.Status + ": " + string(b))
	}
	return json.Unmarshal(b, out)
}

var publicPages = []string{"/", "/taper-length-calculator.html", "/sidewalk-closure-plan.html", "/cone-spacing-calculator.html", "/lane-closure-plan.html", "/flagger-traffic-control-plan.html", "/shoulder-closure-plan.html", "/traffic-control-plan-permit-requirements.html", "/buffer-space-table.html"}

func (s *server) sitemapPages() []string {
	pages := append([]string{}, publicPages...)
	cities, _ := filepath.Glob(filepath.Join(s.cfg.WebDir, "traffic-control-plan-*.html"))
	sort.Strings(cities)
	for _, c := range cities {
		if p := "/" + filepath.Base(c); p != "/traffic-control-plan-permit-requirements.html" {
			pages = append(pages, p)
		}
	}
	return pages
}

func (s *server) handleRobots(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "text/plain; charset=utf-8")
	fmt.Fprintf(w, "User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: %s/sitemap.xml\n", s.cfg.BaseURL)
}

func (s *server) handleSitemap(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/xml; charset=utf-8")
	fmt.Fprint(w, `<?xml version="1.0" encoding="UTF-8"?>`+"\n"+`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`+"\n")
	for _, p := range s.sitemapPages() {
		fmt.Fprintf(w, "  <url><loc>%s%s</loc></url>\n", s.cfg.BaseURL, p)
	}
	fmt.Fprint(w, "</urlset>\n")
}

func (s *server) handleStatic(w http.ResponseWriter, r *http.Request) {
	name := r.URL.Path
	if strings.HasSuffix(name, "/") {
		name += "index.html"
	}
	if !strings.HasSuffix(name, ".html") {
		http.FileServer(http.Dir(s.cfg.WebDir)).ServeHTTP(w, r)
		return
	}
	f, err := http.Dir(s.cfg.WebDir).Open(name)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer f.Close()
	b, err := io.ReadAll(f)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	b = bytes.ReplaceAll(b, []byte(`content="og.png"`), []byte(`content="`+s.cfg.BaseURL+`/og.png"`))
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Write(b)
}
