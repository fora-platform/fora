// species.js — FORA tree species and their DBH models (height and crown
// diameter -> diameter at breast height). Moved out of App.jsx unchanged in
// v2.0 so the models can be tested directly; see ALLOMETRIC_MODELS.md.

// Species-specific allometric models — published coefficients
// All formulas return DBH in cm given H in m and CD in m
// Inverse-solving used for pure h-d models (Gompertz, Schnute, Prodan)
export const SP=[
  // Gencal (2025) PhD thesis + Karahalil & Karsli (2017,)
  {id:"ps",nameTR:"Sarıçam (P. sylvestris)",nameEN:"Scots pine (P. sylvestris)",ref:"Gencal 2025",fn:(h,cd)=>Math.max(0,-5.22+1.65*h+2.35*cd)},
  {id:"ab",nameTR:"Göknar (A. bornmuelleriana)",nameEN:"Uludağ fir (A. bornmuelleriana)",ref:"Gencal 2025",fn:(h,cd)=>Math.max(0,-6.27+1.80*h+2.06*cd)},
  // Özçelik et al. (2014) DOI:10.3906/TAR-1304-115 — Gompertz, inverse-solved for d
  // Formula: h = 1.3 + a·exp(-b·exp(-c·d))  →  d = -ln(-ln((h-1.3)/a)/b)/c
  {id:"pb_me",nameTR:"Kızılçam-Sahil (P. brutia ME)",nameEN:"Calabrian pine – coastal (P. brutia ME)",ref:"Özçelik 2014",fn:(h,cd)=>{const a=22.527,b=1.823,c=0.062;if(h<=1.3||h>=a+1.3)return NaN;const inner=(h-1.3)/a;if(inner<=0||inner>=1)return NaN;const lni=-Math.log(inner)/b;if(lni<=0)return NaN;return Math.max(0,-Math.log(lni)/c);}},
  {id:"pb_ie",nameTR:"Kızılçam-İç (P. brutia IE)",nameEN:"Calabrian pine – inland (P. brutia IE)",ref:"Özçelik 2014",fn:(h,cd)=>{const a=25.911,b=2.004,c=0.045;if(h<=1.3||h>=a+1.3)return NaN;const inner=(h-1.3)/a;if(inner<=0||inner>=1)return NaN;const lni=-Math.log(inner)/b;if(lni<=0)return NaN;return Math.max(0,-Math.log(lni)/c);}},
  {id:"pb_le",nameTR:"Kızılçam-Göl (P. brutia LE)",nameEN:"Calabrian pine – lake district (P. brutia LE)",ref:"Özçelik 2014",fn:(h,cd)=>{const a=24.207,b=1.465,c=0.038;if(h<=1.3||h>=a+1.3)return NaN;const inner=(h-1.3)/a;if(inner<=0||inner>=1)return NaN;const lni=-Math.log(inner)/b;if(lni<=0)return NaN;return Math.max(0,-Math.log(lni)/c);}},
  // Özçelik et al. (2014) — Pinus nigra Gompertz (Akdeniz sahil)
  {id:"pn",nameTR:"Karaçam (P. nigra)",nameEN:"Black pine (P. nigra)",ref:"Özçelik 2014",fn:(h,cd)=>{const a=23.494,b=2.397,c=0.067;if(h<=1.3||h>=a+1.3)return NaN;const inner=(h-1.3)/a;if(inner<=0||inner>=1)return NaN;const lni=-Math.log(inner)/b;if(lni<=0)return NaN;return Math.max(0,-Math.log(lni)/c);}},
  // Ercanli (2015) DOI:10.5154/r.rchscfa.2015.02.006, Revista Chapingo Serie Ciencias Forestales y del
  // Ambiente 21(2):185–202 — Schnute model generalised with the stand's dominant height (Hdom, m) and
  // dominant diameter (Ddom, cm): the mean height and diameter of the 100 tallest dominant and
  // co-dominant trees per ha (four trees in a 0.04 ha plot). Fixed effects of the mixed model (Table 5):
  // b0 = 1.659, b1 = 0.051. Fitting data (Table 1): d 8–72 cm, h 2.5–30 m, Ddom 10–71 cm, Hdom 5–30 m.
  // h = [1.3^b0 + (Hdom^b0 − 1.3^b0)·(1 − exp(−b1·d))/(1 − exp(−b1·Ddom))]^(1/b0), inverted exactly.
  // The curve passes through (Ddom, Hdom), so DBH cannot be estimated without Ddom: st = {hdom, ddom}
  // is required (no result without it). Up to v1.12 FORA substituted Hdom = max(h + 1, 10) m and
  // Ddom = 35 cm, which gave every tree of 9 m or more a diameter a little below 35 cm.
  // hr: height range of the fitting data (Table 1: 2.5–30.0 m); trees outside it are counted
  {id:"fo",nameTR:"Kayın (F. orientalis)",nameEN:"Oriental beech (F. orientalis)",ref:"Ercanli 2015 (Kestel-Bursa)",hr:[2.5,30],stand:true,fn:(h,cd,st)=>{
    const H0=st?.hdom,D0=st?.ddom;
    if(!(h>1.3)||!(H0>1.3)||!(D0>0))return NaN;
    const a=1.659,b=0.051,A=Math.pow(1.3,a),B=Math.pow(H0,a)-A,E=1-Math.exp(-b*D0);
    const q=(Math.pow(h,a)-A)*E/B;
    if(!(q>0)||q>=1)return NaN;
    return -Math.log(1-q)/b;
  }},
  // Carus & Akguş (2018) DOI:10.18182/tjf.338311, Turkish Journal of Forestry 19(1):1–8 — model m13
  // (Prodan 1965 parabola), ranked first of 20 in the paper: h = a + b·d + c·d², coefficients of
  // Çizelge 4 (fitted on 4,742 trees of the Karabucak plantation, Tarsus; d 6–60 cm, h 2.0–19.7 m).
  // Inverted exactly; no solution below h = a (2.83 m) or above the vertex (d 150.8 cm, h 21.1 m).
  // hr: heights the curve covers over the diameters of the data (6–60 cm); trees outside are counted.
  // Up to v1.12 FORA used m8 (h = 1.30 + d²/(a + b·d + c·d²)), which returns 2.7 cm for every tree
  // shorter than 4.41 m; changed after the source check of 2026-12-08.
  {id:"pp",nameTR:"Fıstıkçamı (P. pinea)",nameEN:"Stone pine (P. pinea)",ref:"Carus & Akguş 2018 (Tarsus)",hr:[4.3,14.5],fn:(h,cd)=>{
    const a=2.827273,b=0.242166,c=-0.000803;
    const disc=b*b-4*c*(a-h);
    if(!(h>a)||disc<0)return NaN;
    const d=(-b+Math.sqrt(disc))/(2*c);
    return d>0?d:NaN;
  }},
  // Cimini & Salvati (2011) L'Italia Forestale e Montana 66(5):395–400, DOI:10.4129/ifm.2011.5.03
  // Generalised h–d model [2] for Q. cerris in Sicily (Table 4: b1 = −0.046, b2 = 0.650).
  // h = Hdom · [(1-exp(b1·d))^b2 / (1-exp(b1·Ddom))^b2], with FORA's fixed stand values Hdom = 25 m,
  // Ddom = 40 cm, which are not from the paper (its stands: Hdom 5.8–19.5 m, Ddom 10.3–58.7 cm).
  // Kept for reference only: since v2.0 it is not offered; Turkey oak uses the Turkish models
  // (dbhChoice.js, GEN19-QCE-DH recommended). See ALLOMETRIC_MODELS.md, section 7.
  {id:"qc",nameTR:"Meşe (Q. cerris) [BETA]",nameEN:"Turkey oak (Q. cerris) [BETA]",ref:"Cimini & Salvati 2011 (proxy)",experimental:true,fn:(h,cd)=>{
    if(h<=1.3)return NaN;
    const b1=-0.046,b2=0.650,Hdom=25,Ddom=40;
    const den=Math.pow(1-Math.exp(b1*Ddom),b2);
    // Find d such that Hdom · (1-exp(b1·d))^b2 / den = h
    let lo=0.5,hi=150;
    for(let i=0;i<60;i++){
      const d=(lo+hi)/2;
      const term=1-Math.exp(b1*d);
      if(term<=0){lo=d;continue;}
      const hPred=Hdom*Math.pow(term,b2)/den;
      if(isNaN(hPred)||hPred<h)lo=d;else hi=d;
    }
    return Math.max(0,(lo+hi)/2);
  }}
];


// The seven species offered in the interface (v2.0). Calabrian pine's three
// regional models in SP are DBH model choices of one species (dbhChoice.js).
export const SPECIES=[
  {id:"ps",nameTR:"Sarıçam (P. sylvestris)",nameEN:"Scots pine (P. sylvestris)"},
  {id:"ab",nameTR:"Uludağ göknarı (A. bornmuelleriana)",nameEN:"Uludağ fir (A. bornmuelleriana)"},
  {id:"pb",nameTR:"Kızılçam (P. brutia)",nameEN:"Calabrian pine (P. brutia)"},
  {id:"pn",nameTR:"Karaçam (P. nigra)",nameEN:"Black pine (P. nigra)"},
  {id:"fo",nameTR:"Doğu kayını (F. orientalis)",nameEN:"Oriental beech (F. orientalis)"},
  {id:"pp",nameTR:"Fıstıkçamı (P. pinea)",nameEN:"Stone pine (P. pinea)"},
  {id:"qc",nameTR:"Saçlı meşe (Q. cerris)",nameEN:"Turkey oak (Q. cerris)"},
];

// species display name in the current UI language
export const spName=(s,L)=>s?(L?s.nameTR:s.nameEN):"";
