package main

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"
)

type fakeStripe struct {
	t        *testing.T
	lastForm url.Values
	session  map[string]any
}

func (f *fakeStripe) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if u, _, ok := r.BasicAuth(); !ok || u != "sk_test_x" {
		w.WriteHeader(http.StatusUnauthorized)
		return
	}
	_ = r.ParseForm()
	f.lastForm = r.Form
	w.Header().Set("Content-Type", "application/json")
	switch {
	case r.Method == http.MethodPost && r.URL.Path == "/v1/checkout/sessions":
		_ = json.NewEncoder(w).Encode(map[string]string{"id": "cs_test_1", "url": "https://checkout.stripe.test/c/cs_test_1"})
	case r.Method == http.MethodGet && strings.HasPrefix(r.URL.Path, "/v1/checkout/sessions/"):
		_ = json.NewEncoder(w).Encode(f.session)
	case r.Method == http.MethodGet && r.URL.Path == "/v1/subscriptions":
		_ = json.NewEncoder(w).Encode(map[string]any{"data": []map[string]any{{"id": "sub_9", "customer": r.Form.Get("customer"), "status": "active"}}})
	case r.Method == http.MethodPost && r.URL.Path == "/v1/billing_portal/sessions":
		_ = json.NewEncoder(w).Encode(map[string]string{"url": "https://billing.stripe.test/p/" + r.Form.Get("customer")})
	default:
		w.WriteHeader(http.StatusNotFound)
		_, _ = io.WriteString(w, `{"error":{"message":"no route"}}`)
	}
}

func setup(t *testing.T) (*App, *fakeStripe, *httptest.Server) {
	t.Helper()
	fs := &fakeStripe{t: t}
	stripeSrv := httptest.NewServer(fs)
	t.Cleanup(stripeSrv.Close)
	app, err := NewApp(Config{
		StripeKey: "sk_test_x", StripeBase: stripeSrv.URL, Price: "price_123", WebhookSecret: "whsec_x",
		TokenSecret: "tok_secret", PublicURL: "https://claimback.test", DataDir: t.TempDir(),
	})
	if err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(app.Routes())
	t.Cleanup(srv.Close)
	return app, fs, srv
}

func do(t *testing.T, method, u, token string, body []byte, header map[string]string) (int, map[string]any) {
	t.Helper()
	req, _ := http.NewRequest(method, u, bytes.NewReader(body))
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	for k, v := range header {
		req.Header.Set(k, v)
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	out := map[string]any{}
	_ = json.NewDecoder(res.Body).Decode(&out)
	return res.StatusCode, out
}

func sign(payload []byte, secret string, ts int64) string {
	mac := hmac.New(sha256.New, []byte(secret))
	fmt.Fprintf(mac, "%d.", ts)
	mac.Write(payload)
	return fmt.Sprintf("t=%d,v1=%s", ts, hex.EncodeToString(mac.Sum(nil)))
}

func TestCheckoutSendsSubscriptionSession(t *testing.T) {
	_, fs, srv := setup(t)
	code, out := do(t, "POST", srv.URL+"/api/checkout", "", nil, nil)
	if code != 200 || out["url"] != "https://checkout.stripe.test/c/cs_test_1" {
		t.Fatalf("got %d %v", code, out)
	}
	f := fs.lastForm
	if f.Get("mode") != "subscription" || f.Get("line_items[0][price]") != "price_123" || f.Get("success_url") != "https://claimback.test/?session_id={CHECKOUT_SESSION_ID}" {
		t.Fatalf("bad form %v", f)
	}
}

func TestClaimIssuesTokenOnlyForPaidSessions(t *testing.T) {
	_, fs, srv := setup(t)
	fs.session = map[string]any{"id": "cs_test_1", "status": "open", "payment_status": "unpaid", "customer": "cus_1"}
	body := []byte(`{"sessionId":"cs_test_1"}`)
	if code, _ := do(t, "POST", srv.URL+"/api/claim", "", body, nil); code != http.StatusPaymentRequired {
		t.Fatalf("unpaid session got %d", code)
	}
	if code, _ := do(t, "POST", srv.URL+"/api/claim", "", []byte(`{"sessionId":"evil"}`), nil); code != http.StatusBadRequest {
		t.Fatalf("bad id got %d", code)
	}
	fs.session = map[string]any{"id": "cs_test_1", "status": "complete", "payment_status": "paid", "customer": "cus_1",
		"customer_details": map[string]string{"email": "a@b.test"},
		"subscription":     map[string]any{"id": "sub_1", "customer": "cus_1", "status": "active", "items": map[string]any{"data": []map[string]any{{"current_period_end": time.Now().Add(720 * time.Hour).Unix()}}}}}
	code, out := do(t, "POST", srv.URL+"/api/claim", "", body, nil)
	tok, _ := out["token"].(string)
	if code != 200 || tok == "" || out["active"] != true {
		t.Fatalf("paid session got %d %v", code, out)
	}
	if code, out := do(t, "GET", srv.URL+"/api/me", tok, nil, nil); code != 200 || out["active"] != true {
		t.Fatalf("me got %d %v", code, out)
	}
	if code, out := do(t, "POST", srv.URL+"/api/portal", tok, nil, nil); code != 200 || out["url"] != "https://billing.stripe.test/p/cus_1" {
		t.Fatalf("portal got %d %v", code, out)
	}
	if code, _ := do(t, "GET", srv.URL+"/api/me", tok+"x", nil, nil); code != http.StatusUnauthorized {
		t.Fatalf("tampered token got %d", code)
	}
}

func TestWebhookCancelsAndRequiresSignature(t *testing.T) {
	app, _, srv := setup(t)
	if err := app.store.Put(Customer{ID: "cus_2", Status: "active", Email: "x@y.test"}); err != nil {
		t.Fatal(err)
	}
	tok := app.tokens.Issue("cus_2", time.Now())
	payload := []byte(`{"type":"customer.subscription.deleted","data":{"object":{"id":"sub_2","customer":"cus_2","status":"canceled"}}}`)
	if code, _ := do(t, "POST", srv.URL+"/api/webhook", "", payload, map[string]string{"Stripe-Signature": sign(payload, "wrong", time.Now().Unix())}); code != 400 {
		t.Fatalf("unsigned webhook got %d", code)
	}
	if code, _ := do(t, "POST", srv.URL+"/api/webhook", "", payload, map[string]string{"Stripe-Signature": sign(payload, "whsec_x", time.Now().Add(-10*time.Minute).Unix())}); code != 400 {
		t.Fatalf("stale webhook got %d", code)
	}
	if code, _ := do(t, "POST", srv.URL+"/api/webhook", "", payload, map[string]string{"Stripe-Signature": sign(payload, "whsec_x", time.Now().Unix())}); code != 200 {
		t.Fatalf("signed webhook got %d", code)
	}
	if _, out := do(t, "GET", srv.URL+"/api/me", tok, nil, nil); out["active"] != false {
		t.Fatalf("canceled customer still active: %v", out)
	}
	c, _ := app.store.Get("cus_2")
	if c.Email != "x@y.test" {
		t.Fatalf("email lost on update: %+v", c)
	}
}

func TestMeFallsBackToStripeWhenStoreIsEmpty(t *testing.T) {
	app, _, srv := setup(t)
	tok := app.tokens.Issue("cus_new", time.Now())
	if _, out := do(t, "GET", srv.URL+"/api/me", tok, nil, nil); out["active"] != true {
		t.Fatalf("fallback got %v", out)
	}
}

func TestTokensExpire(t *testing.T) {
	tk := Tokens{Secret: []byte("s"), TTL: time.Hour}
	now := time.Now()
	tok := tk.Issue("cus_1", now)
	if id, err := tk.Verify(tok, now.Add(30*time.Minute)); err != nil || id != "cus_1" {
		t.Fatalf("fresh token: %v %v", id, err)
	}
	if _, err := tk.Verify(tok, now.Add(2*time.Hour)); err == nil {
		t.Fatal("expired token accepted")
	}
}

func TestPastDueGraceAndUnconfiguredPayments(t *testing.T) {
	now := time.Now()
	if !(Customer{Status: "past_due", PeriodEnd: now.Add(-24 * time.Hour).Unix()}).Active(now) {
		t.Fatal("past_due inside grace should be active")
	}
	if (Customer{Status: "past_due", PeriodEnd: now.Add(-96 * time.Hour).Unix()}).Active(now) {
		t.Fatal("past_due after grace should not be active")
	}
	app, err := NewApp(Config{DataDir: t.TempDir()})
	if err != nil {
		t.Fatal(err)
	}
	srv := httptest.NewServer(app.Routes())
	defer srv.Close()
	if code, _ := do(t, "POST", srv.URL+"/api/checkout", "", nil, nil); code != http.StatusServiceUnavailable {
		t.Fatalf("unconfigured checkout got %d", code)
	}
	if _, out := do(t, "GET", srv.URL+"/api/health", "", nil, nil); out["payments"] != false {
		t.Fatalf("health got %v", out)
	}
}
