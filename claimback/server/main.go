package main

import (
	"encoding/json"
	"errors"
	"io"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

type Config struct {
	StripeKey     string
	StripeBase    string
	Price         string
	WebhookSecret string
	TokenSecret   string
	PublicURL     string
	AllowOrigin   string
	DataDir       string
	StaticDir     string
}

func configFromEnv() Config {
	env := func(k, d string) string {
		if v := os.Getenv(k); v != "" {
			return v
		}
		return d
	}
	return Config{
		StripeKey:     os.Getenv("STRIPE_SECRET_KEY"),
		StripeBase:    env("STRIPE_API_BASE", "https://api.stripe.com"),
		Price:         os.Getenv("STRIPE_PRICE_ID"),
		WebhookSecret: os.Getenv("STRIPE_WEBHOOK_SECRET"),
		TokenSecret:   os.Getenv("TOKEN_SECRET"),
		PublicURL:     strings.TrimRight(env("PUBLIC_URL", "http://localhost:8080"), "/"),
		AllowOrigin:   os.Getenv("ALLOW_ORIGIN"),
		DataDir:       env("DATA_DIR", "./data"),
		StaticDir:     os.Getenv("STATIC_DIR"),
	}
}

type App struct {
	cfg    Config
	stripe *Stripe
	store  *Store
	tokens Tokens
	now    func() time.Time
}

func NewApp(cfg Config) (*App, error) {
	st, err := OpenStore(filepath.Join(cfg.DataDir, "customers.json"))
	if err != nil {
		return nil, err
	}
	return &App{
		cfg:    cfg,
		stripe: &Stripe{Key: cfg.StripeKey, Base: cfg.StripeBase, HTTP: &http.Client{Timeout: 20 * time.Second}},
		store:  st,
		tokens: Tokens{Secret: []byte(cfg.TokenSecret), TTL: 400 * 24 * time.Hour},
		now:    time.Now,
	}, nil
}

func (a *App) payments() bool {
	return a.cfg.StripeKey != "" && a.cfg.Price != "" && a.cfg.TokenSecret != ""
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

func fail(w http.ResponseWriter, code int, msg string) {
	writeJSON(w, code, map[string]string{"error": msg})
}

func (a *App) Routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", a.health)
	mux.HandleFunc("POST /api/checkout", a.checkout)
	mux.HandleFunc("POST /api/claim", a.claim)
	mux.HandleFunc("GET /api/me", a.me)
	mux.HandleFunc("POST /api/portal", a.portal)
	mux.HandleFunc("POST /api/webhook", a.webhook)
	if a.cfg.StaticDir != "" {
		mux.Handle("GET /", http.FileServer(http.Dir(a.cfg.StaticDir)))
	}
	return a.cors(mux)
}

func (a *App) cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if o := a.cfg.AllowOrigin; o != "" && r.Header.Get("Origin") == o {
			w.Header().Set("Access-Control-Allow-Origin", o)
			w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type")
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST")
			w.Header().Set("Vary", "Origin")
			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

func (a *App) health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true, "payments": a.payments()})
}

func (a *App) checkout(w http.ResponseWriter, _ *http.Request) {
	if !a.payments() {
		fail(w, http.StatusServiceUnavailable, "payments not configured")
		return
	}
	cs, err := a.stripe.CreateCheckout(a.cfg.Price, a.cfg.PublicURL+"/?session_id={CHECKOUT_SESSION_ID}", a.cfg.PublicURL+"/")
	if err != nil {
		log.Print(err)
		fail(w, http.StatusBadGateway, "checkout unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"url": cs.URL})
}

func readBody(r *http.Request, v any) error {
	return json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(v)
}

func (a *App) claim(w http.ResponseWriter, r *http.Request) {
	if !a.payments() {
		fail(w, http.StatusServiceUnavailable, "payments not configured")
		return
	}
	var in struct {
		SessionID string `json:"sessionId"`
	}
	if err := readBody(r, &in); err != nil || !strings.HasPrefix(in.SessionID, "cs_") {
		fail(w, http.StatusBadRequest, "bad session")
		return
	}
	cs, err := a.stripe.GetCheckout(in.SessionID)
	if err != nil {
		log.Print(err)
		fail(w, http.StatusBadGateway, "could not confirm payment")
		return
	}
	if cs.Status != "complete" || (cs.PaymentStatus != "paid" && cs.PaymentStatus != "no_payment_required") || cs.Customer == "" {
		fail(w, http.StatusPaymentRequired, "payment not complete")
		return
	}
	c := Customer{ID: cs.Customer, Email: cs.Details.Email, Status: "active"}
	if cs.Subscription != nil {
		c.Status = cs.Subscription.Status
		c.PeriodEnd = cs.Subscription.PeriodEnd()
	}
	if err := a.store.Put(c); err != nil {
		log.Print(err)
	}
	writeJSON(w, http.StatusOK, map[string]any{"token": a.tokens.Issue(c.ID, a.now()), "active": c.Active(a.now())})
}

func (a *App) customerFrom(r *http.Request) (string, error) {
	tok := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	if tok == "" || len(a.tokens.Secret) == 0 {
		return "", errBadToken
	}
	return a.tokens.Verify(tok, a.now())
}

func (a *App) me(w http.ResponseWriter, r *http.Request) {
	id, err := a.customerFrom(r)
	if err != nil {
		fail(w, http.StatusUnauthorized, "sign in again")
		return
	}
	c, ok := a.store.Get(id)
	if !ok && a.payments() {
		if sub, err := a.stripe.LatestSubscription(id); err == nil && sub != nil {
			c = Customer{ID: id, Status: sub.Status, PeriodEnd: sub.PeriodEnd()}
			_ = a.store.Put(c)
			ok = true
		}
	}
	writeJSON(w, http.StatusOK, map[string]bool{"active": ok && c.Active(a.now())})
}

func (a *App) portal(w http.ResponseWriter, r *http.Request) {
	id, err := a.customerFrom(r)
	if err != nil {
		fail(w, http.StatusUnauthorized, "sign in again")
		return
	}
	u, err := a.stripe.PortalURL(id, a.cfg.PublicURL+"/")
	if err != nil {
		log.Print(err)
		fail(w, http.StatusBadGateway, "portal unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"url": u})
}

func (a *App) webhook(w http.ResponseWriter, r *http.Request) {
	payload, err := io.ReadAll(io.LimitReader(r.Body, 1<<20))
	if err != nil {
		fail(w, http.StatusBadRequest, "read failed")
		return
	}
	if a.cfg.WebhookSecret == "" || VerifyWebhook(payload, r.Header.Get("Stripe-Signature"), a.cfg.WebhookSecret, a.now(), 5*time.Minute) != nil {
		fail(w, http.StatusBadRequest, "bad signature")
		return
	}
	var ev struct {
		Type string `json:"type"`
		Data struct {
			Object json.RawMessage `json:"object"`
		} `json:"data"`
	}
	if err := json.Unmarshal(payload, &ev); err != nil {
		fail(w, http.StatusBadRequest, "bad event")
		return
	}
	switch ev.Type {
	case "customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted":
		var sub Subscription
		if err := json.Unmarshal(ev.Data.Object, &sub); err != nil || sub.Customer == "" {
			fail(w, http.StatusBadRequest, "bad subscription")
			return
		}
		if err := a.store.Put(Customer{ID: sub.Customer, Status: sub.Status, PeriodEnd: sub.PeriodEnd()}); err != nil {
			fail(w, http.StatusInternalServerError, "store failed")
			return
		}
	}
	writeJSON(w, http.StatusOK, map[string]bool{"received": true})
}

func main() {
	cfg := configFromEnv()
	app, err := NewApp(cfg)
	if err != nil {
		log.Fatal(err)
	}
	if !app.payments() {
		log.Print("payments not configured: set STRIPE_SECRET_KEY, STRIPE_PRICE_ID and TOKEN_SECRET")
	}
	addr := ":" + func() string {
		if p := os.Getenv("PORT"); p != "" {
			return p
		}
		return "8080"
	}()
	srv := &http.Server{Addr: addr, Handler: app.Routes(), ReadHeaderTimeout: 10 * time.Second}
	log.Printf("claimback listening on %s", addr)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
