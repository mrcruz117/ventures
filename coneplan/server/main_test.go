package main

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func fakeStripe(t *testing.T, paid string) *httptest.Server {
	return httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if u, _, ok := r.BasicAuth(); !ok || u != "sk_test_x" {
			t.Errorf("missing auth")
		}
		switch {
		case r.Method == "POST" && r.URL.Path == "/v1/checkout/sessions":
			r.ParseForm()
			if r.Form.Get("metadata[plan_key]") != "35-urban-low-multilane-lane-right-12-8-100" {
				t.Errorf("plan key not passed: %v", r.Form)
			}
			if !strings.Contains(r.Form.Get("success_url"), "{CHECKOUT_SESSION_ID}") {
				t.Errorf("success url: %s", r.Form.Get("success_url"))
			}
			json.NewEncoder(w).Encode(map[string]string{"url": "https://checkout.stripe.test/x"})
		case r.Method == "GET" && r.URL.Path == "/v1/checkout/sessions/cs_test_1":
			json.NewEncoder(w).Encode(map[string]any{"payment_status": paid, "metadata": map[string]string{"plan_key": "35-urban-low-multilane-lane-right-12-8-100"}})
		default:
			w.WriteHeader(404)
		}
	}))
}

func srv(stripeURL string) *httptest.Server {
	return httptest.NewServer(newServer(config{StripeKey: "sk_test_x", StripeAPI: stripeURL, PriceCents: 2900, BaseURL: "https://coneplan.test", Secret: []byte("s"), WebDir: "../web"}).routes())
}

func TestCheckoutUnlockVerify(t *testing.T) {
	st := fakeStripe(t, "paid")
	defer st.Close()
	s := srv(st.URL)
	defer s.Close()

	res, _ := http.Post(s.URL+"/api/checkout", "application/json", strings.NewReader(`{"planKey":"35-urban-low-multilane-lane-right-12-8-100","hash":"#a=1"}`))
	var co map[string]string
	json.NewDecoder(res.Body).Decode(&co)
	if res.StatusCode != 200 || co["url"] == "" {
		t.Fatalf("checkout %d %v", res.StatusCode, co)
	}

	res, _ = http.Get(s.URL + "/api/unlock?session_id=cs_test_1")
	var un map[string]string
	json.NewDecoder(res.Body).Decode(&un)
	if res.StatusCode != 200 || un["token"] == "" {
		t.Fatalf("unlock %d %v", res.StatusCode, un)
	}

	res, _ = http.Get(s.URL + "/api/verify?token=" + un["token"] + "&plan_key=" + un["planKey"])
	var v map[string]bool
	json.NewDecoder(res.Body).Decode(&v)
	if !v["ok"] {
		t.Fatal("token should verify for its plan")
	}
	res, _ = http.Get(s.URL + "/api/verify?token=" + un["token"] + "&plan_key=45-rural-two-lane-lane-right-12-8-100")
	json.NewDecoder(res.Body).Decode(&v)
	if v["ok"] {
		t.Fatal("token must not verify for a different plan")
	}
}

func TestUnpaidSessionIsRefused(t *testing.T) {
	st := fakeStripe(t, "unpaid")
	defer st.Close()
	s := srv(st.URL)
	defer s.Close()
	res, _ := http.Get(s.URL + "/api/unlock?session_id=cs_test_1")
	if res.StatusCode != 402 {
		t.Fatalf("want 402, got %d", res.StatusCode)
	}
}

func TestFreeModeAndBadInput(t *testing.T) {
	s := httptest.NewServer(newServer(config{WebDir: "../web", Secret: []byte("s")}).routes())
	defer s.Close()
	res, _ := http.Get(s.URL + "/api/config")
	var c map[string]any
	json.NewDecoder(res.Body).Decode(&c)
	if c["paid"] != false {
		t.Fatal("no key should mean free mode")
	}
	res, _ = http.Post(s.URL+"/api/checkout", "application/json", strings.NewReader(`{}`))
	if res.StatusCode != 400 {
		t.Fatalf("checkout in free mode: %d", res.StatusCode)
	}
	if validPlanKey("a b") || validPlanKey("<x>") || !validPlanKey("35-rural-x") {
		t.Fatal("plan key validation")
	}
	res, _ = http.Get(s.URL + "/")
	if res.StatusCode != 200 {
		t.Fatalf("static: %d", res.StatusCode)
	}
}

func TestRobotsAndSitemap(t *testing.T) {
	s := httptest.NewServer(newServer(config{WebDir: "../web", Secret: []byte("s"), BaseURL: "https://coneplan.test"}).routes())
	defer s.Close()
	for _, c := range []struct{ path, want string }{
		{"/robots.txt", "Sitemap: https://coneplan.test/sitemap.xml"},
		{"/sitemap.xml", "<loc>https://coneplan.test/sidewalk-closure-plan.html</loc>"},
		{"/sitemap.xml", "<loc>https://coneplan.test/traffic-control-plan-los-angeles.html</loc>"},
		{"/", `<meta property="og:image" content="https://coneplan.test/og.png">`},
		{"/cone-spacing-calculator.html", `content="https://coneplan.test/og.png"`},
	} {
		res, _ := http.Get(s.URL + c.path)
		b, _ := io.ReadAll(res.Body)
		if !strings.Contains(string(b), c.want) {
			t.Fatalf("%s: missing %q in %s", c.path, c.want, b)
		}
	}
	for _, p := range newServer(config{WebDir: "../web"}).sitemapPages() {
		res, _ := http.Get(s.URL + p)
		if res.StatusCode != 200 {
			t.Fatalf("sitemap page %s: %d", p, res.StatusCode)
		}
	}
}

func TestStaticRefusesTraversal(t *testing.T) {
	s := httptest.NewServer(newServer(config{WebDir: "../web", Secret: []byte("s")}).routes())
	defer s.Close()
	for _, p := range []string{"/../server/main.go", "/%2e%2e/PLAN.html", "/nope.html"} {
		res, _ := http.Get(s.URL + p)
		if res.StatusCode == 200 {
			t.Fatalf("%s served", p)
		}
	}
}
