# Allometric models in FORA

Every model takes tree height (h, m) and, for two species, crown diameter
(CD, m), and returns diameter at breast height (d, cm). Height–diameter
equations published in the h = f(d) direction are inverted numerically by
bisection, so no closed-form rearrangement is required.

Sections 1–7 describe FORA's own Turkish DBH models (`src/species.js`), used
since v1. Since v2.0 they are one group in a choice of DBH models per species;
the models from outside Türkiye are described at the end of this file. Biomass
models (135 above-ground, 45 root) are described in [BIOMASS_MODELS.md](BIOMASS_MODELS.md).

The *Pinus pinea* model is flagged `[BETA]` in the interface (not validated
outside its plantation) and should not be used for quantitative inventory. The
*Fagus orientalis* model needs the stand's dominant diameter, entered by the
user (section 5). The *Quercus cerris* model (section 7) is no longer offered
since v2.0.

---

## 1. Pinus sylvestris

Multiple linear regression on height and crown diameter:

```
d = -5.22 + 1.65 h + 2.35 CD
```

Valid over the calibration range of the source data, h ~ 4-35 m.

Source: Gencal B. (2025) Meşcere parametrelerinin insansız hava araçları (İHA)
ile tahmin edilmesi. PhD thesis, Bursa Technical University, Bursa.
Developed, as a separate model for each species, from the 2,956 field-measured
trees of Scots pine and Uludağ fir that were matched with trees detected in UAV
laser scans (the number covers both species).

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

Schnute height–diameter function generalised with the stand's dominant height
and dominant diameter (Ercanlı 2015, function 9 of Table 2, with the fixed
effects of the mixed model):

```
h = [1.3^b0 + (Hdom^b0 - 1.3^b0) (1 - exp(-b1 d)) / (1 - exp(-b1 Ddom))]^(1/b0)
```

Fixed-effect coefficients (Table 5): b0 = 1.659, b1 = 0.051. Hdom and Ddom are
the mean height (m) and diameter (cm) of the 100 tallest dominant and
co-dominant trees per hectare (for example the four tallest trees in a 0.04 ha
plot; the paper's circular plots were 400–800 m²): both come from the same
trees, the tallest, not the thickest. The curve passes through (Ddom, Hdom): a
tree of the dominant height gets the dominant diameter. FORA inverts it exactly,
d = -ln(1 - (h^b0 - 1.3^b0)(1 - exp(-b1 Ddom)) / (Hdom^b0 - 1.3^b0)) / b1,
and gives no DBH above the curve's asymptote.

Stand values (since v2.0). Because the curve is anchored at Ddom, DBH cannot be
estimated from heights alone. The user enters Ddom in the Species tab: the
field-measured mean DBH of the 100 tallest trees per hectare; without it the
model gives no DBH. Hdom can be entered as well; left empty, it is the mean
height of the tallest 100 detected trees per hectare, with the area from the
Area tab or, if that has not been calculated, from the bounding box of the
points. Trees are flagged in the Metrics tab when their height is outside
2.5–30 m, their DBH outside 8–72 cm, or the stand values outside the paper's
data (Hdom 5–30 m, Ddom 10–71 cm). The values used are written to the CSV.

Up to v1.12 FORA substituted Hdom = max(h + 1, 10) m and Ddom = 35 cm. Every
tree of 9 m or more was then taken to stand 1 m below the dominant height of a
stand whose dominant diameter is 35 cm, so DBH₁ changed little with height
(24.1 cm for a tree of 10 m, 28.6 cm for 20 m and 30.4 cm for 30 m).

Source: Ercanlı İ. (2015) Nonlinear mixed effect models for predicting
relationships between total height and diameter of oriental beech trees in
Kestel, Turkey. Revista Chapingo Serie Ciencias Forestales y del Ambiente
21(2):185-202. https://doi.org/10.5154/r.rchscfa.2015.02.006
(Versions of this file up to 1.11.0 gave the pages as 221-232; the DOI was
correct.)
Data: 1,057 trees in 124 plots in Kestel (Bursa), of which 907 trees in 104
plots for fitting (Table 1: d 8–72 cm, h 2.5–30 m, Ddom 10–71 cm, Hdom 5–30 m)
and 150 trees in 20 plots for validation. Reported fit of the mixed model: R² =
0.906, RMSE = 1.489 m (Table 5). The paper also calibrates the model for a new
plot from the heights of three to five sample trees; FORA uses the fixed effects
only. Used this way, without sample trees, the model predicted the heights of
the 150 validation trees with an RMSE of 2.06 m; with four randomly chosen trees
per plot the RMSE was 1.30 m (Table 6). Table 3 gives a least-squares fit of the
same function (b0 = 1.796, b1 = 0.047), which FORA does not use. Function 9, its
coefficients and the definitions above were checked against the paper's PDF on
2026-12-15.

---

## 6. Pinus pinea  [BETA]

Parabola of Prodan (1965), model m13 of the source (used since v2.0):

```
h = a + b d + c d²
```

Coefficients a = 2.827273, b = 0.242166, c = -0.000803 (Çizelge 4). The curve
is inverted exactly: d = (-b + sqrt(b² - 4c(a - h))) / (2c). There is no
solution for trees shorter than a = 2.83 m or taller than the vertex of the
parabola (d = 150.8 cm, h = 21.1 m); such trees get no DBH₁.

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

Choice of model. The paper compares 20 models. On the model-development data
m13 ranks first (rank sum 23), followed by m14 (25) and m16 (27); m8, which
FORA used up to v1.12 (h = 1.30 + d² / (a + b d + c d²), a = -8.922602,
b = 3.254666, c = 0.025050, Çizelge 4), shares sixth place with m10 (44). The
differences in fit are small (RMSE 1.531 m for m13, 1.532 m for m8), and
between 4.5 and 14.3 m the two inverted curves differ by at most 1.0 cm. m13
was chosen after the source check of 2026-12-08 because it has no gap at the
lower end (m8 returns 2.7 cm for every tree shorter than 4.41 m) and can be
inverted exactly. The paper's last table (Çizelge 7) gives coefficients
refitted on all data for m5, m13, m14, m16 and m20. As printed they do not
reproduce the data: at the mean diameter of 25.7 cm they give 2.8–11.8 m,
where the mean height is 8.4 m and the coefficients of Çizelge 4 give
8.5–8.6 m; they are therefore not used.

Valid range: 4.3–14.5 m, the heights the m13 curve covers over the diameters
of the data (6–60 cm), instead of the observed heights (2.0–19.7 m) used up to
v1.12. FORA flags the trees outside this range in the Metrics tab; their DBH₁
is an extrapolation. With m13 a tree of 4.0 m gets 4.9 cm, 8.4 m 25.1 cm and
12.0 m 44.4 cm.

Flagged experimental pending calibration against Turkish inventory data
outside the Tarsus region.

---

## 7. Quercus cerris  (not offered since v2.0)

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

This is a non-Turkish proxy. Since v2.0 Turkish models from Bursa are in the
library (next section); they are the default for Turkey oak, and this model is
no longer offered in the interface.

---

## DBH models in the model library (v2.0)

`src/dbhLibrary.js` holds 31 DBH models generated from FORA's model-library
workbook by `tools/build_biomass_library.py`; the test suite checks each against
the workbook value at h = 18 m and nine against coefficients typed from the
papers. `src/dbhChoice.js` lists, for each species, its models by scope
(Europe–Mediterranean, Türkiye, World). The recommended model is the first
Europe–Mediterranean one; a species without one gets its first World model.
Turkey oak is the exception: its recommended model is GEN19-QCE-DH of the
Türkiye group (decided after the source check of 2026-12-08).

| Code | Source | Region | Inputs (crown measure) |
|---|---|---|---|
| VAL | Valbuena Rabadán et al. 2016, Forest Systems 25(1):e046 | Spain, *P. sylvestris*, LiDAR | h + diameter of a circle with the crown's area |
| KT-9.1.x, KT-9.3.x | Kalliovirta & Tokola 2005, Silva Fennica 39(2):227–248 | Finland; pine, spruce, birch, all | h, or h + maximum crown diameter |
| BAL-D3 | Balenović et al. 2015, Forests 6:492–509 | Croatia, *P. nigra* | h + mean crown diameter |
| JUC-D6 | Jucker et al. 2017, Global Change Biology 23:177–190, Eq. 6 | global | (h × mean crown diameter) |
| JUC-S4-…, JUC-S3-… | Jucker et al. 2017, supplementary Tables S3–S4 | Palearctic, by biome and conifer/broadleaf | (h × mean crown diameter) |
| GB-dbh1, GB-dbh2 | Gonzalez-Benecke et al. 2014, J. Forestry Research 25(1):43–52 | USA, *P. palustris* (not mapped to a FORA species) | h, or h + crown area |
| GEN19-QCE-DH | Fitted for FORA on the thesis data of Gencal 2019 (98 plots, 1080 trees): d = −1.80157 + 1.81581·h | Türkiye, Bursa, *Q. cerris* | h |
| GEN19-QCE-H | Gencal 2019, MSc thesis, Bursa Technical University, Eq. 4.10: h = 2.297·d^0.570 | Türkiye, Bursa, *Q. cerris*, 1131 trees | h |
| GEN19-QCE-CD | Gencal 2019, Eq. 4.11; Sönmez & Gencal 2023, Ormancılık Araştırma Dergisi 10:92–104: CD = 1.310 + 0.198·d | as above, 721 trees | mean crown diameter |
| SON23-QCE-H | Sönmez & Gencal 2023: h = exp(3.026 − 8.438/d) | as above | h (no result above 20.6 m) |

The three published Turkey oak models estimate height or crown diameter from
DBH, as published, and FORA solves them for d. Because FORA estimates DBH from
height, GEN19-QCE-DH was fitted on the same thesis data in that direction
(R² 0.652, residual SE 6.27 cm; leaving out one plot at a time, RMSE 6.33 cm
and bias 0.01 cm). On the same data, the regression of height on DBH and that of
DBH on height are different lines; this is not a contradiction but a result of
the direction of prediction. GEN19-QCE-DH is the recommended model of the
Türkiye group and complements the published models, which remain valid for
estimating height and crown diameter from DBH.

Each model receives the crown measure it was fitted with, computed from FORA's
crown outline: the mean of the two bounding-box sides for a mean crown
diameter, the hull's maximum diameter (or the longer bounding-box side) for a
maximum crown diameter, 2·√(CPA/π) for an equal-area diameter. FORA's own
models keep using the crown outline chosen in the Tools tab, as before.

The Jucker regional model follows the biome of the species' main range in
Türkiye (Olson et al. 2001, as used by Jucker et al.): temperate mixed forests
for fir, Scots and black pine, beech and oak; woodlands and savannas, which
include Mediterranean woodlands, for Calabrian and stone pine.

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

Since v2.0 the total is multiplied by exp(0.363²/2) = 1.068, the usual correction
for back-transforming a model fitted on the log scale (the paper gives none); the
components are used as published. This model is one of the 134 above-ground
models of FORA's biomass library; see [BIOMASS_MODELS.md](BIOMASS_MODELS.md).

---

## Symbols

| Symbol | Meaning | Unit |
|---|---|---|
| d | Diameter at breast height | cm |
| h | Total tree height | m |
| CD | Crown diameter | m |
| Hdom | Stand dominant height | m |
| Ddom | Stand dominant diameter | cm |
