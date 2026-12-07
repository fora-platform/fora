# Changelog

All notable changes to FORA will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Documentation

No change to the program; the documents were corrected after the papers behind
two DBH models were checked in full on 2026-12-08.

- ALLOMETRIC_MODELS.md, stone pine: Carus & Akguş (2018) is Turkish Journal of
  Forestry 19(1):1–8, not 19(3):293–299 (the DOI was correct). The three
  coefficients match Çizelge 4. They were fitted on 4,742 of the 5,885 trees
  (208 of 259 plots), which the file gave as 5,885. New notes: over the
  diameters of the data (6–60 cm) the inverted curve covers 4.4–14.3 m, a
  narrower range than the 2.0–19.7 m the program applies; trees shorter than
  4.41 m get 2.7 cm; the paper ranks model m13 first and m8, which FORA uses,
  sixth; the coefficients of the paper's Çizelge 7 do not reproduce its data.
- ALLOMETRIC_MODELS.md, Turkey oak: Cimini & Salvati (2011) is now cited by
  its English title, and the model is described as the paper describes it (a
  Chapman–Richards curve generalised with dominant height and diameter, not a
  GADA site-index form). The two coefficients match Table 4. The data ranges
  are given. New note: the fixed stand values Hdom = 25 m and Ddom = 40 cm are
  FORA's, lie outside the paper's data, and make DBH₁ unusable in stands that
  differ from them (7.1 cm instead of 24.4 cm for a 12.16 m tree in a stand
  with the paper's mean values).
- ALLOMETRIC_MODELS.md, oriental beech: new note that with the stand values
  FORA substitutes, DBH₁ varies only from 24.1 cm at 10 m to 30.4 cm at 30 m.
- ALLOMETRIC_MODELS.md, page numbers of two more references corrected from
  their Crossref records (the DOIs were correct): Ercanlı (2015) is Revista
  Chapingo Serie Ciencias Forestales y del Ambiente 21(2):185–202, not 221–232;
  Sönmez et al. (2016) is Šumarski list 140(11–12):567–576, not 569–577.
- Manual (Turkish and English): the same cautions for stone pine, beech and
  Turkey oak in the species section, with a link to ALLOMETRIC_MODELS.md.
- ROADMAP: v2.0 named as the next release and the technical items renumbered
  v2.1; a list of ideas added ("Later"); the results of the source check
  entered under v2.0, including the corrections it found for the model library
  of v2.0 (ten Turkish biomass models confirmed against their papers; one
  correction factor and one missing model to fix).

## [1.11.0] - 2026-12-08

### Added

- Start page: the screen shown before a file is loaded is now a home page with
  an interactive 3D view of a real UAV-LiDAR plot (rotate, zoom, click a
  labelled tree to read its height, crown diameter and field-measured DBH), a
  drop zone for LAS/LAZ (a file can be dropped anywhere on the page), and a
  short description of the workflow, the features and how to cite. Loading a
  file opens the program as before; the address is unchanged. English and
  Turkish.
- "Try with sample data": opens plot 2 of the CULS collection of FOR-instance
  (Puliti et al. 2023, https://doi.org/10.5281/zenodo.8287792, CC BY 4.0;
  thinned to 1 million points, class codes mapped to ASPRS codes) in the
  program. The search radius is set to 1.5 m for this dense stand, and after
  segmentation the field-measured DBH of the labelled trees that match a
  detected tree is placed in the DBH₂ column. A note in the Metrics tab says
  that FORA's DBH models were fitted in Türkiye and give clearly higher values
  than the field measurements in this stand.
- New logo (crown contour rings seen from above with the tree-top point):
  favicon, application icons, start page and program header.

### Changed

- The external DTM choice on the start screen moved into a collapsed
  "Advanced: ground model" row under the drop zone. It can still be changed
  later in Tools → Ground (DTM).
- The BibTeX box moved into the "Science" section of the start page.
- `manifest.json` named the application "React App"; it now says FORA.
- Version reported in the interface, package.json, CITATION.cff and README
  aligned at 1.11.0.

### Fixed

- README said DBH models cover 8 species; the program has 7 species (nine
  models, three of them regional models for Calabrian pine).

## [1.10.0] - 2026-12-01

### Added

- Coordinate system: read from the file (GeoKey directory record in LAS
  1.0–1.4, WKT record in LAS 1.4, also in the extended records) and shown in
  Tools → LAS File with its EPSG code and name. If the file has none, the user
  can pick one from a list for Türkiye and Europe (TUREF / TM, WGS 84 / UTM,
  ED50 / UTM, ETRS89 / UTM) or type an EPSG code. The PDF report states the
  coordinate system and whether it came from the file or the user.
- Warning on loading when the X/Y coordinates look like latitude/longitude in
  degrees (common in photogrammetry exports) or when the horizontal units are
  feet.
- Metrics table pagination: 200 trees per page with first / previous / next /
  last buttons; selecting a tree on the map opens its page. Previously only the
  first 200 trees were listed.
- CSV option "Decimal comma" (Turkish interface: "Türkçe Excel") for the tree
  and area CSV files: fields separated by `;` and numbers with a decimal comma,
  so they open in columns in Excel with Turkish or most European regional
  settings. The choice is remembered in the browser.
- Oriental beech and stone pine DBH models: the Metrics tab counts the trees
  whose height lies outside the heights of the data the model was fitted on
  (2.5–30 m, Ercanlı 2015, Table 1; 2.0–19.7 m, Carus & Akguş 2018, Çizelge 1).
  Their DBH₁ is still given but is an extrapolation.

### Changed

- Field measurements (H₂, CD₂, DBH₂) are kept when segmentation is re-run:
  each measured tree is matched to the nearest new tree by crown centre, one to
  one (within 1.5 m or half the crown diameter, whichever is larger). The
  message says how many were carried over and how many had no new tree nearby.
  Previously they were erased.
- The ground setting (automatic or external DTM) is applied to the loaded file
  at once, from the start screen or Tools → Ground (DTM); segmentation results
  are cleared and the user is asked to run it again. Previously a DTM chosen
  after loading took effect only when the file was loaded again.
- Sp tab: explains what applying a species does, shows for the chosen species
  whether DBH₁ comes from height or from height and crown diameter and whether
  biomass and carbon are available, lists all species in a table, and after
  Apply says how many trees got a DBH₁ in the Metrics table. Previously it held
  only the species list and, for species other than Calabrian pine, little else.
- Files open in the 3D view. The Clip and T tabs switch to 2D, where clipping
  and transects are drawn.
- Faster 2D view: point colours are computed once per colour mode and the
  points are written directly into the canvas image instead of one fill call per
  point. In a test in headless Chromium with a 165,000-point file, a zoom step
  took about 45 ms instead of about 260 ms (same machine, frame waits included).
- Intensity colour mode in 2D and 3D: the colour scale runs from the 2nd to the
  98th percentile of the file's own intensity values; the legend shows them.
  Previously values were clipped at 255, so clouds from sensors that store
  0–65535 looked uniformly white.
- Version reported in the interface, package.json, CITATION.cff and README
  aligned at 1.10.0.

### Fixed

- Reference of FORA's Turkey oak DBH model: Cimini & Salvati (2011) was cited
  with a wrong title, journal and region. The paper is "Comparazione tra
  modelli ipso-diametrici generalizzati per Pinus halepensis Mill. e Quercus
  cerris L. in Sicilia", L'Italia Forestale e Montana 66(5):395–400 (the DOI
  was correct). Its coefficients could not yet be checked against the full
  text; the model stays BETA.

### Documentation

- Manual (Turkish and English): coordinate system and warnings, opening in 3D,
  applying the ground at once, carried-over field measurements, pagination,
  decimal-comma CSV, intensity scaling, data ranges of the beech and stone pine
  models, the Sp tab.
- ALLOMETRIC_MODELS.md: corrected Turkey oak reference; data height ranges for
  beech and stone pine; note that FORA's stone pine model is m8 of Carus &
  Akguş (2018), while the authors recommend m13.
- ROADMAP: v1.10 items marked done.

## [1.9.3] - 2026-11-13

### Added

- 3D navigation: pan with the right or middle mouse button, Shift+drag, or the
  new pan-mode button (for touchpads); the wheel zooms toward the point under the
  cursor; on touch screens one finger rotates and two fingers pan and pinch-zoom.
  Buttons to reset the view and to look from above with north up.
- Coordinate axes in 3D: a ground grid at round easting and northing values with
  labels, an elevation axis and a north arrow. They can be hidden.
- 2D: grid labels show the file's real easting and northing (previously offsets
  from the first point), and a read-out shows the coordinates under the cursor.
- Vertical axis choice for the 3D view and the side view: height above ground
  (default when heights are normalised; the terrain is flattened, so tree heights
  can be read from the axis) or the file's elevation. In the height-above-ground
  view, points without a ground estimate are not shown.

### Changed

- The 3D view follows changes of the window size and is redrawn only when the
  view changes, which lowers GPU load while idle.
- The 3D view keeps its position when the colour mode or point size changes; it
  is reset when a new file is loaded or an area is clipped.
- Version reported in the interface, package.json, CITATION.cff and README
  aligned at 1.9.3.

### Fixed

- Side view: the 1.3 m, 5 m … reference lines were measured from the lowest point
  of the file, not from the ground, which was misleading on slopes. They are now
  drawn in the height-above-ground view only, where they are correct.

### Documentation

- Manual (Turkish and English): 3D navigation, coordinate axes and the vertical
  axis choice.

## [1.9.2] - 2026-11-04

### Fixed

- Transect: the profile panel opened below the visible area and was drawn while
  it was still opening, so it stayed blurred until the view was switched to 3D and
  back. The 2D view now shrinks to make room for the panel, and every 2D canvas is
  redrawn when its size changes (also when the window is resized).
- Text on the 2D map, the side view and the transect was drawn at half the intended
  size on the high-resolution canvases.
- The colour-mode menu was too narrow to read.

### Added

- Colour legend in the 2D and 3D views for every colour mode: elevation range,
  height above ground, intensity, ASPRS classes and vegetation layers.
- Transect: distance axis, height axis with even steps, A and B end labels on the
  map and on the profile, and a title stating that heights are above ground.

### Changed

- Version reported in the interface, package.json, CITATION.cff and README
  aligned at 1.9.2.

## [1.9.1] - 2026-11-04

### Fixed

- Tree metrics were limited to the first 5000 segments. In larger areas the
  remaining trees were silently left out of the metrics table, the CSV, the PDF
  report, stem density and the carbon totals. The limit is removed: tree metrics
  are now computed in a single pass over the points, which gives identical results
  and is much faster on large point clouds.
- `npm test` failed on Node.js 22 and later; it now runs on Node 20 and newer.

### Added

- Tests for the carbon, vegetation-layer, LAS-info, PDF-text and LAZ modules,
  including LAZ fixtures checked point by point against their LAS originals.
- The citation box includes the BibTeX entry of the SoftwareX article.
- ROADMAP.md with the planned work.

### Security

- Updated development dependencies (Browserslist, PostCSS, nanoid,
  source-map-js, baseline-browser-mapping) to clear five of the seven `npm audit`
  advisories. None of them affected the published site, which is built to static
  files. Only versions published at least two weeks earlier were accepted. The two
  remaining advisories concern the Vite development server and need a major Vite
  upgrade, planned for v1.11.
- The lockfile now records the package version (it still read 1.8.0).

### Changed

- Version reported in the interface, package.json, CITATION.cff and README
  aligned at 1.9.1.

## [1.9.0] - 2026-11-03

### Added

- LAZ support. Compressed LAZ files open directly in the browser through
  laz-perf (WebAssembly), loaded only when a LAZ is opened. Files above
  5 million points are thinned while decompressing, keeping exactly the points
  the LAS path keeps, so a large LAZ never has to exist as a full uncompressed
  copy in memory.
- LAS file panel (Tools tab): format and version, point count (shown / total),
  point density, extent, bounding-box area, elevation range, RGB presence and
  the ASPRS class distribution.
- Carbon estimate for Calabrian pine (Pinus brutia) following the IPCC 2006
  Guidelines, Vol. 4: below-ground biomass, carbon stock, CO₂ equivalent and
  per-hectare values. The root-to-shoot ratio (default 0.29) and carbon
  fraction (default 0.47) are shown and adjustable. The values are estimates
  and have not been validated with field measurements; the interface, CSV and
  PDF say so.
- Vegetation layer colour mode: ground / low / medium / high by height above
  ground, with adjustable thresholds (default 0.5, 2 and 5 m) and the share of
  points in each layer.
- PDF inventory report (jsPDF, loaded on demand): summary figures, statistics,
  height histogram, the segmentation and ground parameters used, area and stem
  density when area metrics are calculated, and a carbon page when Calabrian
  pine is applied.
- Carbon columns (BGB_kg, Carbon_kgC, CO2eq_kg) appended at the end of the
  tree CSV, so existing column positions are unchanged, and a CARBON_ESTIMATE
  block recording the method and coefficients.
- English species names in the English interface.
- Metrics tab: species selector with Apply, column tooltips, a note separating
  FORA's estimates (H, CD, DBH₁) from field measurements (H₂, CD₂, DBH₂),
  guidance when DBH₁ is empty, a count of trees outside the species model's
  height range, and a note when only the first 200 trees are listed.
- Area tab: a note on which metrics depend on segmentation.
- User manual in Turkish and English (docs/KILAVUZ.md, docs/MANUAL.md),
  linked from the start screen and the top bar.

### Changed

- The Species column of the tree CSV always holds the English name, which
  includes the scientific name.
- Re-running segmentation clears area-based metrics, whose ITC part depends on
  the trees; the ITC section reads "No segmentation yet" instead of zeros.
- The LAZ-to-LAS conversion tips on the start screen appear only if a LAZ
  fails to open.
- The ground (DTM) setting in the Tools tab states that it applies the next
  time a file is loaded.
- Citation note in the interface and README now refer to the published
  SoftwareX article.
- Version reported in the interface, package.json, CITATION.cff and README
  aligned at 1.9.0.

### Fixed

- Applying a different species after Calabrian pine left the previous
  species' biomass on each tree, and in the CSV.
- Trees outside a species model's height range were shown and exported as
  "NaN"; they are now shown as "–" and left empty in the CSV.
- Area-based metrics calculated before segmentation kept reporting zero trees
  after segmentation was run.

## [1.8.0] - 2026-07-18

### Added

- Custom Variable Window Size coefficients: linear (a + b·H, with lower and
  upper clamps) or quadratic (a + b·H + c·H²) entered from the segmentation
  panel, alongside the four built-in presets.
- Classification colour mode in the 2D and 3D views, using the ASPRS class
  palette. Point classification was already parsed but was not displayed.
- Test LAS files covering point data record formats 0-3 and 6-8, with the
  generator script test_data/make_test_las.R.
- Validation script validation/fora_validation.R reproducing the
  cross-tool comparison against lidR reported in the article.
- CITATION.cff.

### Fixed

- Classification byte offset for LAS 1.4 point formats 6-10, where the field
  sits at byte 16 rather than byte 15. Files in these formats previously
  reported classification from the flags byte.
- Coordinate precision for projected data with large northing values.
  Coordinates are now stored relative to a double-precision local origin and
  restored to absolute values for CSV export and external DTM matching;
  single-precision storage previously introduced decimetre-level error.
- Area-based density now uses the actual region of interest (πr² for circular
  clips, the full rectangle for rectangular ones) instead of the point
  bounding box. The exported metrics record which was used in area_source.
- Tree count in the interface distinguishes measured trees from raw segments.
  Segments with fewer than five points are excluded from the metrics table, so
  the badge now reads measured / segments.

### Changed

- Version reported in the interface, package.json and CITATION.cff
  aligned at 1.8.0.
