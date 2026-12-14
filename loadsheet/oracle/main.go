// Independent check of the Loadsheet engine: recomputes each case's total from the code text
// and compares it with the total the TypeScript engine wrote to cases.json.
package main

import (
	"encoding/json"
	"fmt"
	"math"
	"os"
	"sort"
)

type load struct {
	Name string  `json:"name"`
	VA   float64 `json:"va"`
}

type input struct {
	NEC        string   `json:"nec"`
	Method     string   `json:"method"`
	Volts      float64  `json:"volts"`
	Sqft       float64  `json:"sqft"`
	SAC        float64  `json:"sac"`
	Laundry    float64  `json:"laundry"`
	Appliances []load   `json:"appliances"`
	ExistHeat  float64  `json:"existHeat"`
	ExistCool  float64  `json:"existCool"`
	NewHeat    *float64 `json:"newHeat"`
	NewHP      float64  `json:"newHP"`
	NewRes     float64  `json:"newRes"`
	NewCool    float64  `json:"newCool"`
	NewOther   []load   `json:"newOther"`
	EV         struct {
		Amps   float64 `json:"amps"`
		Mode   string  `json:"mode"`
		LimitA float64 `json:"limitA"`
	} `json:"ev"`
	Rules struct {
		EV      string `json:"ev"`
		HVAC100 bool   `json:"hvac100"`
	} `json:"rules"`
	P87 struct {
		Source  string  `json:"source"`
		KW      float64 `json:"kw"`
		HVACAdd float64 `json:"hvacAdd"`
	} `json:"p87"`
}

type testCase struct {
	O     input   `json:"o"`
	Total float64 `json:"total"`
}

func sum(ls []load) float64 {
	t := 0.0
	for _, l := range ls {
		t += l.VA
	}
	return t
}

// evVA: 220.57 (2020, 2023) has a 7,200 VA floor unless a load manager limits it; 2026 120.57 uses nameplate.
func evVA(o input, amps float64) float64 {
	if amps == 0 {
		return 0
	}
	a, ems := amps, false
	if o.EV.Mode == "setting" && o.EV.LimitA < amps {
		a = o.EV.LimitA
	}
	if o.EV.Mode == "ems" && o.EV.LimitA < amps {
		a, ems = o.EV.LimitA, true
	}
	va := a * o.Volts
	if (o.NEC == "2020" || o.NEC == "2023") && !ems {
		va = math.Max(va, 7200)
	}
	return va
}

// t2026: Table 120.83. First 8 kVA of existing+new at 100%, existing remainder 40%,
// new EVSE and resistance heat 80%, other new load 50%.
func t2026(o input, ev float64) float64 {
	e := 2*o.Sqft + 1500*(o.SAC+o.Laundry) + sum(o.Appliances) + math.Max(o.ExistHeat, o.ExistCool)
	type part struct{ va, f float64 }
	parts := []part{{ev, 0.8}}
	if 0.5*o.NewHP+0.8*o.NewRes >= 0.5*o.NewCool {
		parts = append(parts, part{o.NewHP, 0.5}, part{o.NewRes, 0.8})
	} else {
		parts = append(parts, part{o.NewCool, 0.5})
	}
	for _, x := range o.NewOther {
		parts = append(parts, part{x.VA, 0.5})
	}
	sort.SliceStable(parts, func(i, j int) bool { return parts[i].f < parts[j].f })
	room := math.Max(8000-e, 0)
	t := math.Min(e, 8000) + 0.4*math.Max(e-8000, 0)
	for _, p := range parts {
		a := math.Min(room, p.va)
		room -= a
		t += a + (p.va-a)*p.f
	}
	return t
}

func total(o input) float64 {
	newHeat := o.NewHP + o.NewRes
	if o.NewHeat != nil {
		newHeat = *o.NewHeat
	}
	if o.NEC == "2026" {
		return t2026(o, evVA(o, o.EV.Amps))
	}
	f := 1.0
	if o.Rules.EV == "125" {
		f = 1.25
	}
	ev := evVA(o, o.EV.Amps)
	if o.Method == "87" {
		t := 1.25 * o.P87.KW * 1000 // 220.87(2)
		if o.P87.Source == "30day" {
			t += o.P87.HVACAdd // 220.87 Exc.: larger of heating or cooling
		}
		return t + ev*f + math.Max(newHeat, o.NewCool) + sum(o.NewOther)
	}
	addingHVAC := newHeat > 0 || o.NewCool > 0 // 220.83(A) vs (B)
	other := 3*o.Sqft + 1500*(o.SAC+o.Laundry) + sum(o.Appliances) + sum(o.NewOther)
	at100 := 0.0
	switch {
	case addingHVAC:
		at100 += math.Max(o.ExistHeat+newHeat, o.ExistCool+o.NewCool)
	case o.Rules.HVAC100:
		at100 += math.Max(o.ExistHeat, o.ExistCool)
	default:
		other += math.Max(o.ExistHeat, o.ExistCool)
	}
	if o.Rules.EV == "pool" {
		other += ev
	} else {
		at100 += ev * f
	}
	return math.Min(other, 8000) + 0.4*math.Max(other-8000, 0) + at100
}

func main() {
	if len(os.Args) < 2 {
		fmt.Fprintln(os.Stderr, "usage: oracle cases.json")
		os.Exit(2)
	}
	raw, err := os.ReadFile(os.Args[1])
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(2)
	}
	var cases []testCase
	if err := json.Unmarshal(raw, &cases); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(2)
	}
	bad := 0
	for _, c := range cases {
		got := total(c.O)
		if math.Abs(got-c.Total) > 1e-6 {
			if bad < 5 {
				fmt.Printf("disagree: engine %.4f, oracle %.4f, input %+v\n", c.Total, got, c.O)
			}
			bad++
		}
	}
	fmt.Printf("%d cases, %d disagreements\n", len(cases), bad)
	if bad > 0 {
		os.Exit(1)
	}
}
