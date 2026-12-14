package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"
)

type Stripe struct {
	Key  string
	Base string
	HTTP *http.Client
}

type stripeError struct {
	Error struct {
		Message string `json:"message"`
	} `json:"error"`
}

func (s *Stripe) call(method, path string, form url.Values, out any) error {
	var body io.Reader
	target := s.Base + path
	if method == http.MethodGet && form != nil {
		target += "?" + form.Encode()
	} else if form != nil {
		body = strings.NewReader(form.Encode())
	}
	req, err := http.NewRequest(method, target, body)
	if err != nil {
		return err
	}
	req.SetBasicAuth(s.Key, "")
	if body != nil {
		req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	}
	res, err := s.HTTP.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	raw, err := io.ReadAll(io.LimitReader(res.Body, 1<<20))
	if err != nil {
		return err
	}
	if res.StatusCode >= 300 {
		var se stripeError
		_ = json.Unmarshal(raw, &se)
		return fmt.Errorf("stripe %s %s: %d %s", method, path, res.StatusCode, se.Error.Message)
	}
	return json.Unmarshal(raw, out)
}

type CheckoutSession struct {
	ID            string `json:"id"`
	URL           string `json:"url"`
	Status        string `json:"status"`
	PaymentStatus string `json:"payment_status"`
	Customer      string `json:"customer"`
	Details       struct {
		Email string `json:"email"`
	} `json:"customer_details"`
	Subscription *Subscription `json:"subscription"`
}

type Subscription struct {
	ID               string `json:"id"`
	Customer         string `json:"customer"`
	Status           string `json:"status"`
	CurrentPeriodEnd int64  `json:"current_period_end"`
	Items            struct {
		Data []struct {
			CurrentPeriodEnd int64 `json:"current_period_end"`
		} `json:"data"`
	} `json:"items"`
}

func (s Subscription) PeriodEnd() int64 {
	if s.CurrentPeriodEnd != 0 {
		return s.CurrentPeriodEnd
	}
	if len(s.Items.Data) > 0 {
		return s.Items.Data[0].CurrentPeriodEnd
	}
	return 0
}

func (s *Stripe) CreateCheckout(price, successURL, cancelURL string) (CheckoutSession, error) {
	var cs CheckoutSession
	f := url.Values{}
	f.Set("mode", "subscription")
	f.Set("line_items[0][price]", price)
	f.Set("line_items[0][quantity]", "1")
	f.Set("success_url", successURL)
	f.Set("cancel_url", cancelURL)
	f.Set("allow_promotion_codes", "true")
	err := s.call(http.MethodPost, "/v1/checkout/sessions", f, &cs)
	return cs, err
}

func (s *Stripe) GetCheckout(id string) (CheckoutSession, error) {
	var cs CheckoutSession
	f := url.Values{}
	f.Set("expand[]", "subscription")
	err := s.call(http.MethodGet, "/v1/checkout/sessions/"+url.PathEscape(id), f, &cs)
	return cs, err
}

func (s *Stripe) LatestSubscription(customer string) (*Subscription, error) {
	var list struct {
		Data []Subscription `json:"data"`
	}
	f := url.Values{}
	f.Set("customer", customer)
	f.Set("status", "all")
	f.Set("limit", "1")
	if err := s.call(http.MethodGet, "/v1/subscriptions", f, &list); err != nil {
		return nil, err
	}
	if len(list.Data) == 0 {
		return nil, nil
	}
	return &list.Data[0], nil
}

func (s *Stripe) PortalURL(customer, returnURL string) (string, error) {
	var out struct {
		URL string `json:"url"`
	}
	f := url.Values{}
	f.Set("customer", customer)
	f.Set("return_url", returnURL)
	err := s.call(http.MethodPost, "/v1/billing_portal/sessions", f, &out)
	return out.URL, err
}

var errBadSignature = errors.New("bad stripe signature")

func VerifyWebhook(payload []byte, header, secret string, now time.Time, tolerance time.Duration) error {
	var ts string
	var sigs []string
	for _, part := range strings.Split(header, ",") {
		k, v, ok := strings.Cut(strings.TrimSpace(part), "=")
		if !ok {
			continue
		}
		switch k {
		case "t":
			ts = v
		case "v1":
			sigs = append(sigs, v)
		}
	}
	sec, err := strconv.ParseInt(ts, 10, 64)
	if err != nil || len(sigs) == 0 {
		return errBadSignature
	}
	if d := now.Sub(time.Unix(sec, 0)); d > tolerance || d < -tolerance {
		return errBadSignature
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(ts + "."))
	mac.Write(payload)
	want := mac.Sum(nil)
	for _, s := range sigs {
		got, err := hex.DecodeString(s)
		if err == nil && hmac.Equal(got, want) {
			return nil
		}
	}
	return errBadSignature
}
