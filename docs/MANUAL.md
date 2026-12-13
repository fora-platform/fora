# FORA User Manual (v1.12)

FORA is a free, browser-based tool that turns UAV (drone) LiDAR point clouds into a forest inventory.

- **No installation.** Just open https://fora-platform.github.io/fora
- **Your data never leaves your computer.** Files are not uploaded anywhere; everything is computed in your browser.
- **Opens LAS and LAZ** files (versions 1.2–1.4).

> Türkçe sürüm: [KILAVUZ.md](KILAVUZ.md)

---

## Before you start: 3 rules

### Rule 1 — The order is

```
Load  →  (optional) Clip  →  Segment  →  Species  →  Area  →  Report
```

Each step uses the result of the one before it. Species and Area can be done in either order; both come after Segment. The tabs of the side panel are in this order too.

### Rule 2 — Going back clears what came after

| If you… | …this is cleared | What to do |
|---|---|---|
| Load a new file | Everything | Start again |
| Clip, or undo the clip | Trees, the Metrics table, Area results | Detect the trees again in the Segment tab |
| Change the ground (Auto ↔ External DTM) | Trees, the Metrics table, Area results | Detect the trees again in the Segment tab |
| Detect the trees again | DBH₁, biomass, carbon, Area results | Apply the species again, recalculate Area |

> The **H₂ / CD₂ / DBH₂ field values you typed in are kept**: when the trees are detected again, each one moves to the new tree nearest to its old crown centre (within 1.5 m, or half the crown diameter if that is larger). The status line under the top bar says how many were carried over and how many found no new tree nearby; those are lost, so check them. The values are also kept when you clip or undo a clip, and are carried over the next time the trees are detected; only the values of trees outside the clipped area are lost.

### Rule 3 — Coordinates must be in metres

FORA measures distances, crowns and areas in the file's own units. The file must be in a **projected coordinate system in metres** (for example TUREF / TM or UTM). If the X/Y values are latitude/longitude in degrees, or the units are feet, FORA warns you on loading (see section 1); convert the file first, for example in CloudCompare, PDAL or LAStools.

### And remember: FORA saves nothing

If you close or reload the page, all results are lost. Export your **CSV** and **PDF** when you are done.

---

## Your first result in 5 minutes

1. On the start page, press **Choose a file** and pick your file (or drop the file on the page).
2. Go to the **Segment** tab and press **Detect trees**. FORA detects the trees and opens the **Metrics** tab for you.
3. At the top of the Metrics tab, **pick the species** and press **Apply**. The DBH₁ column fills in.
4. Go to the **Area** tab and press **Calculate**.
5. Back in **Metrics**, press **PDF report**. Your inventory report downloads.

Each step is explained in detail below, in the same order.

---

## The screen

The program uses the colours and the typeface of the start page. Your choice of language and theme is remembered in your browser; on a first visit the interface is Turkish in a Turkish browser and English otherwise.

**Top bar:** the **2D / 3D** switch, the **Colour** menu (colour mode), **Manual** (opens this document), **Light theme / Dark theme**, **EN / TR**, **Undo clip** (only shown after clipping) and **New file** (opens another file).

**Status line, right below it:** the file name, the number of points, the number of trees found and FORA's latest message. Warnings are written in amber.

**Side panel tabs:** **Tools · Clip · Segment · Metrics · Species · Area · Stats · Transect**

The tabs are in the order of the work: the top row from left to right, then the second row. The main button of each step is amber (**Detect trees**, **Apply**, **Calculate**); export buttons are outlined.

---

## 1. Load the file

- FORA opens on its **start page**. Drop your file anywhere on the page, or press **Choose a file**. The 3D scene on the page is a real UAV-LiDAR plot you can rotate, zoom and click; it is only an illustration and has no effect on your own file.
- **No file of your own?** Press **Try with sample data**. FORA downloads a Scots pine plot from the Czech Republic (FOR-instance, Puliti et al. 2023, CC BY 4.0; 1 million points, 7 MB) and opens it. For this dense stand the search radius in the Segment tab is set to 1.5 m. After you detect the trees, the DBH measured in the field for the labelled trees appears in the DBH₂ column of the trees FORA matched to them. FORA's DBH models were fitted in Türkiye and give clearly higher values (DBH₁) than the field measurements in this stand; the Stats tab shows the difference.
- You can pick **LAS** or **LAZ**. LAZ is compressed LAS, and FORA opens it by itself. The screen shows "Decompressing LAZ…"; large files can take a few seconds.
- On load, FORA finds the ground and computes each point's **height above ground**. This is called normalisation.
- **If a file has more than 5 million points**, FORA thins it at regular intervals (every k-th point) and **runs every calculation on the thinned cloud**. Tools → LAS file shows this as "shown / total". To work at full density, split the file into smaller tiles beforehand (for example with LAStools or PDAL).

**Tools → LAS file** shows the file's details:
- version (LAS or LAZ)
- point count and point density
- extent and area (bounding box)
- elevation range
- height above ground (from 0 to the highest point)
- whether RGB is present
- class distribution

- **coordinate system**: the EPSG code and name, read from the file (the GeoKey record of LAS 1.0–1.4 or the WKT record of LAS 1.4)

This block always describes the whole file. After a clip, the clipped area is described in the **Clip** tab.

**If the file does not state its coordinate system**, the panel says "not in the file" and offers a list of common choices for Türkiye and Europe (TUREF / TM, WGS 84 / UTM, ED50 / UTM, ETRS89 / UTM) or a box for any EPSG code. Your choice is written in the PDF report; it does not change any coordinate or calculation.

**Amber warnings on loading:**
- *The coordinates look like latitude/longitude (degrees).* Common in photogrammetry exports: the cloud appears as a thin vertical line in 3D and the extent reads 0 × 0 m. Convert the file to a projected system in metres and load it again.
- *Horizontal units are feet.* FORA assumes metres, so heights, crowns and areas would be wrong.

**If a LAZ will not open**, the start page shows ways to convert it to LAS: CloudCompare, R, LAStools, PDAL.

---

## 2. Ground model (optional)

- **Auto (grid min-Z):** This is the default. The lowest point in each grid cell is taken as ground.
- **External DTM:** Gives a better ground surface under dense understorey. Supported formats: GeoTIFF (.tif), ESRI ASCII (.asc / .txt), XYZ / CSV.

You can choose the ground on the start page before loading the LAS (open **Advanced: ground model** under the drop zone), or later in **Tools → Ground (DTM)**: choose **External DTM** and select the file. The choice is **applied to the loaded file at once**. If you had already detected the trees, the trees, the Metrics table and the Area results are cleared: detect them again in the Segment tab (your field values are carried over, see Rule 2).

If the DTM's elevation differs from the LAS by more than 50 m, FORA does not use it, switches back to auto mode and tells you.

---

## 3. Look: 2D, 3D and colours

- **3D** is shown first when a file is loaded; the graphics card draws it, so it stays light on large files.
- **2D** is the top-down map with a side view. Grid labels are the file's real easting/northing; moving the mouse shows the cursor coordinates at the top right of the map. Opening the **Clip** or **Transect** tab switches to 2D by itself, because clipping and transects are drawn on the map.
- **3D** controls:
  - **Left drag:** rotates.
  - **Right or middle button drag, or Shift + drag:** pans.
  - **Wheel:** zooms toward the point under the cursor.
  - **Touch screen:** one finger rotates, two fingers pan and zoom.
  - Buttons at the top right: **Reset** (initial view), **Top** (from above, north up), **Pan** (left button also pans; for touchpads without a middle button), **Axes** (coordinate grid, easting/northing and height axes, north arrow) and the vertical-axis button (**Above ground** / **Elevation**). A button that is on is filled.
- **Vertical axis** (3D and the 2D side view; also Tools → Display): **Height above ground** is the default; the terrain is flattened so tree heights can be read from the axis. **Elevation** shows the file's real elevation. Points without a ground estimate (outside an external DTM) are not shown in the height-above-ground view.
- **Colour modes:**
  - Height
  - Normalised (height above ground)
  - RGB (if the file has it)
  - Intensity (the colour scale runs over the file's own values, from the 2nd to the 98th percentile, so 8-bit and 16-bit sensors both show detail; the legend gives the values)
  - Classification (ASPRS)
  - **Vegetation layers**
  - Segment (appears after the trees are detected)

**Vegetation layers** splits the points into 4 groups by height above ground:

| Layer | Default range |
|---|---|
| Ground / other | below 0.5 m |
| Low | 0.5 – 2 m |
| Medium | 2 – 5 m |
| High | above 5 m |

When you choose this mode, the Tools tab shows the threshold boxes and each layer's percentage. You can change the thresholds for your site. This mode does not use the file's class field; it only looks at height.

**Tools → Display** has two settings:
- **Point size:** how big the points are on screen.
- **Points shown:** the share of the points drawn on screen. **It only speeds up the display; it does not change any calculation.**

---

## 4. Clip: if the area is large

Clipping speeds things up and lets you focus on the stand you care about. After clipping, every calculation uses only the clipped area.

1. Open the **Clip** tab (the view switches to 2D; clipping does not work in 3D).
2. Choose **Circle** or **Square**.
3. Enter **Radius R (m)**. For a circle it is the radius; for a square it is half the side length (R = 15 → a 30 × 30 m square).
4. Click the centre point on the map. The panel shows the easting/northing of the centre; click again to move it. The centre is set only while the Clip tab is open, and the clip outline is shown only in this tab.
5. Press **Clip to this area**. The panel then sums up the clipped area: shape, area, number of points, elevation range and height above ground. The status line says that the clip was made, that the trees were cleared if there were any, and what happens to the field values.

To undo, press **Undo clip** in the top bar or in the Clip tab. Remember Rule 2: both clipping and undoing clear the trees, the Metrics table and the Area results.

The true area of the clipped circle or square is used for stem density (N/ha) in the Area tab.

---

## 5. Detect trees (Segment)

| Setting | Default | What it does |
|---|---|---|
| **Cell size** | 0.5 m | Resolution of the canopy height model (CHM). Smaller means more detail but slower processing. |
| **Minimum height** | 2 m | Treetops lower than this are not counted as trees. |
| **Search radius** | 3 m | Radius of the window used to find treetops (in Fixed mode). |
| **Window mode** | Fixed | **Fixed:** the same radius everywhere. **VWS:** the window grows with tree height (Popescu & Wynne 2004). |
| **Crown projection** | Bounding box | How crown diameter is measured: Bounding box (compatible with earlier versions), Convex hull, Concave hull. All three are listed in the CSV. |

VWS presets: **Pine / coniferous**, **Deciduous / broadleaved**, **Combined** (mixed forest), **Linear** (boreal) and **Custom**. With Custom, you enter your own coefficients as a linear or quadratic model.

Press **Detect trees**. The Metrics tab opens and the status line shows "trees measured / segments found". A segment needs at least 5 points to be measured as a tree.

> **Which window mode?** **Fixed** works well in even stands where trees are similar in height. If heights vary a lot, try **VWS**.

---

## 6. The tree table (Metrics)

| Column | Meaning | Filled in by |
|---|---|---|
| **#** | Tree ID | FORA |
| **H** | Height (m) | FORA |
| **CD** | Crown diameter (m) | FORA |
| **DBH₁** | Modelled diameter (cm). Fills in once a species is applied. | FORA |
| **DBH₂** | Diameter you measured in the field (cm) | **You** (optional) |
| **H₂** | Height you measured in the field (m) | **You** (optional) |
| **CD₂** | Crown diameter you measured in the field (m) | **You** (optional) |
| **N** | Number of points in the tree | FORA |

In short: **H, CD, DBH₁ = FORA's estimates. H₂, CD₂, DBH₂ = your measurements.** Entering measurements is optional; you only need them if you want to validate the estimates (see section 10). The table header shows the same split: **FORA's estimates** on the left, **Field measurements (optional)** on the right, with the units in the header.

- Hover over a column header to see what it means.
- Click a row to select that tree: it stands out on the map (the other trees are dimmed) and the X, Y of its crown centre is shown above the table. Click the row again to clear the selection.
- While the Metrics tab is open, **click a crown on the 2D map** to select that tree; its row is brought into view. A click where there is no crown clears the selection.
- The table shows **200 trees per page**; use **« ‹ › »** above it to move between pages. If the tree you select on the map is on another page, the table opens that page. The CSV has all trees.
- The table on screen has no X, Y columns; the crown centre coordinates of all trees (in the file's coordinate system) are in the CSV.
- If you detect the trees again, the H₂ / CD₂ / DBH₂ values you typed move to the new tree at the same position (see Rule 2).
- A **"–"** in the DBH₁ column means that tree's height is outside the valid range of the chosen species model (for example, above about 23.8 m for Calabrian pine – coastal). The amber note above the table says how many trees this applies to.

---

## 7. Species → diameter (DBH) and biomass

You can pick the species in two places: at the top of the Metrics tab, or in the **Species** tab. Both are the same setting.

1. Pick the species.
2. Press **Apply**.

| Species | DBH₁ is based on | Biomass |
|---|---|---|
| Scots pine (P. sylvestris) | height + crown diameter | no |
| Uludağ fir (A. bornmuelleriana) | height + crown diameter | no |
| Calabrian pine — coastal / inland / lake district (P. brutia) | height | **yes** (Sönmez et al. 2016) |
| Black pine (P. nigra) | height | no |
| Oriental beech (F. orientalis) | height | no |
| Stone pine (P. pinea) | height | no |
| Turkey oak (Q. cerris) **[BETA]** | height | no |

- The **Species** tab says what the chosen species gives (DBH₁ from height, or from height and crown diameter; whether biomass and carbon are available) and its source, and lists all species in a table; click a row to choose it. After **Apply** it says how many trees got a DBH₁.
- **Oriental beech and stone pine:** an amber note counts the trees whose height lies outside the heights of the trees the model was fitted on (beech 2.5–30 m, stone pine 2.0–19.7 m). Their DBH₁ is still shown but is an extrapolation. Inside these ranges the estimate can still be weak: the stone pine curve covers the diameters of its data (6–60 cm) only between about 4.4 and 14.3 m of height, and beech DBH₁ changes little with height (24–30 cm for trees of 10–30 m). See [ALLOMETRIC_MODELS.md](../ALLOMETRIC_MODELS.md).
- **BETA:** The Turkey oak model comes from Sicily and is applied with a fixed stand dominant height (25 m) and dominant diameter (40 cm); in stands that differ from these values its DBH₁ is not a usable estimate (see [ALLOMETRIC_MODELS.md](../ALLOMETRIC_MODELS.md)). Use the results with care.
- The **"Applied species"** line above the table tells you which species the values come from. If you pick another species from the list but do not press Apply, a "selection changed" warning appears.
- **If you detect the trees again, apply the species again.**

---

## 8. Carbon (Calabrian pine only)

After you apply one of the Calabrian pine species, the **"Carbon estimate (IPCC)"** panel appears in the **Species** tab. It shows:

- the number of trees with biomass (X / Y)
- above-ground biomass (AGB) and below-ground biomass (BGB)
- carbon stock and CO₂ equivalent
- per-hectare values, if Area has been calculated

**Method:**

```
Below-ground (BGB) = Above-ground (AGB) × R
Carbon (C)         = (AGB + BGB) × CF
CO₂e               = C × 44/12
```

- The defaults are **R = 0.29** and **CF = 0.47** (IPCC 2006, Vol. 4). You can change both in the panel's boxes.
- In IPCC, R depends on the stand's above-ground biomass per hectare. Look at the AGB/ha value in the panel and enter the R that fits your site.
- Trees outside the model's height range have no biomass and are not included in the totals, so the true stock may be higher than shown. The panel says how many trees are left out.

> **Important:** These values are **estimates (IPCC methodology) and have not been validated with field measurements.** Formal uses such as carbon credits require field sampling.

---

## 9. Area metrics

In the **Area** tab, press **Calculate**. The results come in two groups:

**From the points (independent of trees):**
- height percentiles (H5–H99)
- mean and maximum height, standard deviation, CV, skewness, kurtosis, IQR
- density ratios (D1–D9)
- canopy cover (CC₁.₃)

**ITC (tree count, max / min / mean height, N/ha):** These need the trees to be detected first. Until then, this part says "No segmentation yet".

Detecting the trees again clears the Area results; press **Calculate** again.

The area value is chosen like this: if you clipped, the true area of the circle or square is used. If you did not clip, the file's bounding box is used.

---

## 10. Stats: validation (optional)

This compares FORA's estimates with your own field measurements.

1. In the Metrics table, type **H₂, CD₂, DBH₂** into the rows of the trees you measured in the field. You need **at least 3 trees**.
2. Open the **Stats** tab. For H, CD and DBH separately you get: **RMSE, Bias, R², paired t-test (t, p).**

- The DBH comparison also needs a species to be applied.
- When a comparison cannot be made, the tab says why: fewer than 3 measurements, or the trees you measured have no DBH₁ (no species applied, or the trees are outside the model's range).
- If you detect the trees again, the values you typed in move to the new tree at the same position, but the tree IDs may change. When matching field trees to FORA trees, go by **position**, not by ID: with the Metrics tab open, click the tree's crown on the map and its row is selected; its coordinates are shown above the table and are in the CSV.

---

## 11. Transect

1. Open the **Transect** tab (the view switches to 2D).
2. Press **Draw transect**.
3. Click the two ends of the line on the map.

A vertical cross-section along that line is drawn below the map, including a 1.3 m reference line. Press **Clear transect** to remove it.

---

## 12. Export

| What | Where | Contents |
|---|---|---|
| **Tree CSV** | Metrics → Download CSV | Every tree: height, crown measures (3 methods), coordinates, DBH, your measurements, species, biomass. Carbon columns at the end. Below the table: area metrics (if calculated) and a carbon-method block. |
| **Area CSV** | Area → Download area CSV | Area metrics |
| **PDF report** | Metrics → PDF report | Summary, statistics, height histogram and the parameters used, including the coordinate system (from the file, chosen by you, or "not given in the file"). Area and stem density if Area was calculated; a carbon page if Calabrian pine was applied. |
| **Image** | Tools → Save image | The map (fora_map.png) in 2D view, or the 3D view (fora_3d.png) in 3D |

**Decimal comma:** Excel with Turkish (and most European) regional settings expects `;` between fields and a comma as the decimal mark, so a standard CSV opens in one column. Tick **Decimal comma** next to the **Download CSV** button (or under **Download area CSV**) and both CSV files are written that way. The setting is remembered in your browser.

The PDF report is in English. Turkish letters are written in simplified form (ı → i, ş → s, ğ → g).

---

## Frequently asked questions

**DBH₁ is empty.**
No species has been applied. Pick a species at the top of the Metrics tab and press Apply.

**DBH₁ shows "–".**
That tree's height is outside the valid range of the chosen species model. This is not an error; the model is simply not defined for that height.

**The carbon panel does not appear.**
Carbon is only computed for Calabrian pine. Apply one of the Calabrian pine species. If the panel still does not appear, all trees may be outside the model's range.

**The Stats tab is empty.**
You need field measurements for at least 3 trees. DBH also needs a species to be applied. The tab says what is missing for each measure.

**The ITC part of the Area tab says "No segmentation yet".**
Detect the trees in the Segment tab first, then press Calculate in Area again.

**The point count under LAS file shows "X / Y".**
Your file has more than 5 million points, so FORA thinned it (see section 1).

**A LAZ will not open.**
Reload the page and try again; the first LAZ needs a small component to be downloaded, which requires an internet connection. If it still fails, convert the file to LAS using one of the options shown on the start page.

**The cloud is a thin vertical line in 3D, or the extent reads 0 × 0 m.**
The X/Y coordinates are latitude/longitude in degrees (see section 1). Convert the file to a projected system in metres, for example UTM or TUREF / TM.

**The CSV opens in a single column in Excel.**
Tick **Decimal comma** next to the **Download CSV** button and export again (see section 12).

**Where does my data go?**
Nowhere. Everything is computed in your browser.

**Are FORA's results validated?**
FORA's estimates are based on published models, but they are not validated for your site. You can check them against your own field measurements in the Stats tab. The carbon and biomass estimates have not been validated with field measurements.

---

## How to cite

If you use FORA in your work, please cite it:

- **Paper:** SoftwareX — https://doi.org/10.1016/j.softx.2026.102927
- **Software (always the latest version):** Zenodo — https://doi.org/10.5281/zenodo.19546162

The **Science** section of the start page gives you the BibTeX entry.

FORA is open source (MIT licence): https://github.com/fora-platform/fora
