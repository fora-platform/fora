# Allometric models in FORA

Every model takes tree height (h, m) and, for two species, crown diameter
(CD, m), and returns diameter at breast height (d, cm). Height–diameter
equations published in the h = f(d) direction are inverted numerically by
bisection, so no closed-form rearrangement is required.

Two species are shipped as experimental proxies and are flagged `[BETA]` in
the interface: *Pinus pinea* and *Quercus cerris*. They should not be used for
quantitative inventory.

---

## 1. Pinus sylvestris

Multiple linear regression on height and crown diameter:

```
d = -5.22 + 1.65 h + 2.35 CD
```

Valid over the calibration range of the source data, h ~ 4-35 m.

Source: Gencal B. (2025) Meşcere parametrelerinin insansız hava araçları (İHA)
ile tahmin edilmesi. PhD thesis, Bursa Technical University, Bursa.
n = 2,956 trees, UAV-LiDAR paired with ground measurements.

---

## 2. Abies bornmuelleriana

```
d = -6.27 + 1.80 h + 2.06 CD
```

Source: Gencal (2025), same dataset as *P. sylvestris*.

---

## 3. Pinus brutia, three ecoregions

Gompertz height–diameter function:

```
h = 1.3 + a exp(-b exp(-c d))
```

Defined only for 1.3 m < h < a + 1.3 m, where a is the asymptote listed below.
Heights outside this interval return no estimate.

| Ecoregion | a | b | c |
|---|---|---|---|
| Mediterranean coastal | 22.527 | 1.823 | 0.062 |
| Inland eastern | 25.911 | 2.004 | 0.045 |
| Lake district | 24.207 | 1.465 | 0.038 |

Source: Özçelik R, Yavuz H, Karatepe Y, et al. (2014) Development of
ecoregion-based height-diameter models for 3 economically important tree
species of southern Turkey. Turkish Journal of Agriculture and Forestry
38:399-412. https://doi.org/10.3906/tar-1304-115

---

## 4. Pinus nigra

Same Gompertz form, Mediterranean coastal ecoregion:

```
h = 1.3 + 23.494 exp(-2.397 exp(-0.067 d))
```

Source: Özçelik et al. (2014), as above.

---

## 5. Fagus orientalis

Schnute generalized height–diameter function:

```
h = [1.3^b0 + (Hdom^b0 - 1.3^b0) (1 - exp(-b1 d)) / (1 - exp(-b1 Ddom))]^(1/b0)
```

Fixed-effect coefficients: b0 = 1.659, b1 = 0.051.

The published model is stand-conditional. FORA has no stand inventory, so it
substitutes Hdom = max(h + 1, 10) m and Ddom = 35 cm as representative values
for the source region and solves for d by bisection. Estimates are therefore
approximate for stands that differ markedly from the calibration stands.

With these substitutions DBH₁ changes little with height: FORA returns 24.1 cm
for a tree of 10 m, 28.6 cm for 20 m and 30.4 cm for 30 m (computed from the
program on 2026-12-08). Every tree of 9 m or more is taken to stand 1 m below
the dominant height of a stand whose dominant diameter is 35 cm, so its
diameter comes out a little below 35 cm whatever its height. Using the stand's
own dominant height and diameter, or another model, is to be decided for v2.0
(see ROADMAP).

Source: Ercanlı İ. (2015) Nonlinear mixed effect models for predicting
relationships between total height and diameter of oriental beech trees in
Kestel, Turkey. Revista Chapingo Serie Ciencias Forestales y del Ambiente
21(2):185-202. https://doi.org/10.5154/r.rchscfa.2015.02.006
(Versions of this file up to 1.11.0 gave the pages as 221-232; the DOI was
correct.)
Reported fit: R² = 0.906, RMSE = 1.48 m, 124 plots, Kestel-Bursa.
Height range of the fitting data: 2.5–30.0 m (Table 1). FORA counts the trees
outside this range in the Metrics tab; their DBH₁ is an extrapolation.

---

## 6. Pinus pinea  [BETA]

Prodan (1968) rational form, model m8 of the source:

```
h = 1.30 + d² / (a + b d + c d²)
```

Coefficients a = -8.922602, b = 3.254666, c = 0.025050 (Çizelge 4), inverted by
bisection. Checked against the paper on 2026-12-08: the three coefficients
match.

Source: Carus S, Akguş Y. (2018) Development of diameter-height models for
stone pine (Pinus pinea L.) stands in Tarsus region [in Turkish]. Turkish
Journal of Forestry 19(1):1-8. https://doi.org/10.18182/tjf.338311
(Versions of this file up to 1.11.0 gave the volume and pages as
19(3):293-299; the DOI was correct.)

Data: 5,885 trees in 259 sample plots of the Karabucak plantation near Tarsus,
planted in 1980. The coefficients of Çizelge 4 were fitted on the
model-development part, 4,742 trees in 208 plots, with d 6.0–60.0 cm (mean
25.7) and h 2.0–19.7 m (mean 8.4) (Çizelge 1); the other 1,143 trees were kept
for testing.

Valid range. FORA counts the trees outside 2.0–19.7 m, the heights observed in
those data, in the Metrics tab. For a height–diameter curve that is inverted
this range is too wide: over the diameters of the data (6–60 cm) the fitted
curve covers heights of 4.4–14.3 m only. The curve has its lowest point at
d = 5.5 cm (h = 4.41 m), so for a shorter tree the inversion has no solution
and FORA returns 2.7 cm; a tree of 19.7 m gets 108 cm, and from 22.9 m upward
the result is 150 cm, the limit of the search. DBH₁ of stone pine should be
relied on between about 4.4 and 14.3 m only. Narrowing the range in the
program is planned for v2.0 (see ROADMAP).

Choice of model. The paper compares 20 models. On the model-development data
the parabola m13 (Prodan 1965), h = a + b d + c d², ranks first (rank sum 23),
followed by m14 (25) and m16 (27); m8 shares sixth place with m10 (44). The
differences in fit are small (RMSE 1.531 m for m13, 1.532 m for m8), and
between 4.5 and 14.3 m the two inverted curves differ by at most 1.0 cm. The
paper's last table (Çizelge 7) gives coefficients refitted on all data for m5,
m13, m14, m16 and m20. As printed they do not reproduce the data: at the mean
diameter of 25.7 cm they give 2.8–11.8 m, where the mean height is 8.4 m and
the coefficients of Çizelge 4 give 8.5–8.6 m; they are therefore not used.
Whether FORA switches to m13 with the coefficients of Çizelge 4 is to be
decided for v2.0 (see ROADMAP).

Flagged experimental pending calibration against Turkish inventory data
outside the Tarsus region.

---

## 7. Quercus cerris  [BETA]

Chapman–Richards height–diameter curve generalised with the stand's dominant
height and dominant diameter (model [2] of the source):

```
h = Hdom (1 - exp(b1 d))^b2 / (1 - exp(b1 Ddom))^b2
```

Coefficients b1 = -0.046, b2 = 0.650, applied with fixed stand values
Hdom = 25 m and Ddom = 40 cm, inverted by bisection.

Source: Cimini D, Salvati R. (2011) Comparison of generalized nonlinear
height-diameter models for Pinus halepensis Mill. and Quercus cerris L. in
Sicily (Southern Italy). L'Italia Forestale e Montana 66(5):395-400.
https://doi.org/10.4129/ifm.2011.5.03
(Versions of FORA up to 1.9.3 gave this reference with a wrong title, journal
and region; the DOI was correct. Versions of this file up to 1.11.0 gave the
title of the paper's Italian summary and called the model a GADA site-index
form.)

Checked against the paper on 2026-12-08. The two coefficients match Table 4
(Quercus cerris, model [2]; standard error of estimate 1.705 m). The data come
from the forest inventory of the Sicily Region: 235 trees for calibration
(h 4.80–20.50 m, d 8–80 cm, Hdom 5.77–19.53 m, Ddom 10.33–58.67 cm; Table 2)
and 117 for validation. Ddom is the mean diameter of the three largest trees of
a 530 m² plot and Hdom their mean height.

The fixed stand values are FORA's, not the paper's, and Hdom = 25 m lies above
every stand in the paper's data. They decide the result: for a tree of 12.16 m,
the mean height of the calibration data, FORA returns 7.1 cm, while the same
model with the mean stand values of those data (Hdom 13.07 m, Ddom 30.50 cm)
gives 24.4 cm (their mean diameter is 24.90 cm). With the fixed values the
curve levels off at 27.97 m; a tree of 28 m or more gets 150 cm, the limit of
the search.
DBH₁ of Turkey oak is therefore not a usable estimate unless the stand's
dominant height is close to 25 m and its dominant diameter close to 40 cm. No
valid height range is applied and the model stays experimental. The paper
itself notes that model [2] overestimates height in the lowest diameter class
and says the models should be evaluated, and recalibrated if necessary, before
they are applied in other regions.

This is a non-Turkish proxy. Turkish models for *Q. cerris* come with v2.0
(see ROADMAP).

---

## Aboveground biomass, Pinus brutia

Five dry-mass components in kilograms, from d (cm) and h (m).

Branches and bark:

```
ln(y) = b0 + b1 ln(d) + b2 ln(h)
```

| Component | b0 | b1 | b2 | R² |
|---|---|---|---|---|
| Branches | -2.611 | 1.069 | 0.950 | 0.82 |
| Bark | -3.254 | 1.314 | 0.878 | 0.90 |

Stem, needles and total:

```
ln(y) = b0 + b1 [d / (d + b2)] + b3 h
```

| Component | b0 | b1 | b2 | b3 | R² |
|---|---|---|---|---|---|
| Stem | -3.107 | 9.480 | 9.499 | 0.070 | 0.95 |
| Needles | -1.152 | 6.483 | 25.940 | -0.017 | 0.65 |
| Total | -0.770 | 7.829 | 12.843 | 0.056 | 0.96 |

Source: Sönmez T, Kahriman A, Şahin A, Yavuz M. (2016) Biomass equations for
Calabrian pine in the Mediterranean Region of Turkey. Šumarski List
140(11-12):567-576. https://doi.org/10.31298/sl.140.11-12.4
(Versions of this file up to 1.11.0 gave the pages as 569-577; the DOI was
correct.)
Destructive sampling of 292 trees.

---

## Symbols

| Symbol | Meaning | Unit |
|---|---|---|
| d | Diameter at breast height | cm |
| h | Total tree height | m |
| CD | Crown diameter | m |
| Hdom | Stand dominant height | m |
| Ddom | Stand dominant diameter | cm |
