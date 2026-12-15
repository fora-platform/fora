# Changelog

All notable changes to FORA will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.1] - 2026-12-16

### Fixed

- Clip and Transect: opening either tab from the 3D view switches to 2D,
  because both are drawn on the map, and in 2.0.0 the view then stayed in 2D
  after leaving the tab. Clipping, or leaving the tab, now returns to 3D, where
  the clipped plot is seen at once, unless the view was changed by hand in the
  meantime; the tab says why the view changed. Undoing the clip in the Clip tab
  goes back to 2D for a new clip.

### Changed

- Roadmap: inverted height–diameter models, the model workbook in the
  repository and a short tour on first opening added to v2.1; model choice
  and local calibration with field trees, propagation of model error, a data
  quality panel, GEDI footprints, site index and more species added to the
  ideas.

## [2.0.0] - 2026-12-15

The model library: DBH and biomass models for every species, chosen by region
in the Species tab, each with its source, data range and how its coefficients
were checked. The default DBH model changes for every species, so DBH₁ differs
from 1.12.0; FORA's previous models stay available in the Türkiye group. The
start page and the other features of 1.10 to 1.12 are unchanged; with the
sample data the Species tab preselects the Scots pine model closest to the
field diameters.

### Added

- Biomass model library: 135 above-ground and 45 root models
  (`src/biomassLibrary.js`, listed in BIOMASS_MODELS.md), generated from the FORA
  model-library workbook, in which every coefficient was checked against its
  paper. Models are grouped as Türkiye, Europe–Mediterranean or world. Among
  them are the Spanish national equations of Montero et al. (2005) for Scots,
  black and stone pine, beech and two oaks, with root equations for all but beech.
- Biomass and carbon for every species, not only Calabrian pine. In the Species
  tab the biomass model is chosen from a list grouped by scope
  (Europe–Mediterranean, Türkiye, world); the recommended model is the first
  Europe–Mediterranean one. The source, inputs, data range and how the
  coefficients were checked are shown.
- Choice of DBH model: 31 library models (`src/dbhLibrary.js`, generated from
  the workbook: Valbuena Rabadán et al. 2016, Kalliovirta & Tokola 2005,
  Balenović et al. 2015, Jucker et al. 2017 global and Palearctic, and
  Gonzalez-Benecke et al. 2014) and four Turkish Turkey oak models (Gencal 2019
  MSc thesis and its raw data; Sönmez & Gencal 2023, Bursa) next to FORA's own
  Turkish models, grouped by scope in the Species tab (`src/dbhChoice.js`).
  Each model receives the crown measure it was fitted with (mean, maximum or
  equal-area crown diameter, or crown area); the crown-based biomass models get
  the mean crown diameter.
- Every DBH and biomass model shows, under Details, the formula FORA computes
  with its coefficients and what each variable means. The formulas are
  generated from the same expressions the models run, and a test checks that
  they agree.
- Below-ground biomass from root models where the species has one (from the
  same paper as the above-ground model where possible).
- Model spread: mean tree DBH from every DBH model, and stand above-ground
  biomass and carbon from every biomass model, that fits the species, in the
  Metrics tab, the carbon panel, the CSV and the PDF.
- Trees outside a DBH or biomass model's data range are counted and flagged
  (CSV columns `DBH_out_of_range` and `Biomass_out_of_range`).
- Durkaya et al. (2016): the diameter-only total model of the young Scots pine
  plantation (y = 3.5398 + 0.2265·d², 20 trees, 5–26 cm; DUR16-PSY-A), which
  reproduces the paper's Table 5.
- Tests for every model against the workbook values and for eleven biomass
  and eleven DBH models against coefficients typed from the papers
  (`test/biomass.test.mjs`, `test/dbh.test.mjs`).

### Changed

- Default DBH model: the Europe–Mediterranean one, otherwise a Jucker et al.
  (2017) Palearctic model for the biome of the species' main range in Türkiye.
  FORA's previous models are in the Türkiye group of the DBH list.
- Sample data: the Finnish Scots pine model of Kalliovirta & Tokola (2005,
  height only) is preselected, because it is the closest of the seven Scots
  pine models to the field diameters of the sample (mean difference about 2 cm
  over 14 trees, against 17 cm for the recommended European model); the note
  next to the tree table says so.
- Turkey oak: the recommended DBH model is GEN19-QCE-DH, fitted for FORA on the
  thesis data of Gencal (2019). The model of Cimini & Salvati (2011) is no
  longer offered: FORA applied it with fixed stand values (dominant height
  25 m, dominant diameter 40 cm) that are not from the paper, and with them a
  tree of 12 m got 7 cm and every tree of 28 m or more 150 cm.
- Stone pine: model m13 of Carus & Akguş (2018), which the paper ranks first,
  replaces m8. It is inverted exactly and has no gap at the lower end (m8 gave
  2.7 cm to every tree shorter than 4.41 m). The data range is now
  4.3–14.5 m, the heights the curve covers over the diameters of the data,
  instead of the observed heights (2.0–19.7 m). The paper's volume and pages
  are corrected to 19(1):1–8.
- Oriental beech (Ercanlı 2015): the model is used as published, with the
  stand's dominant height and dominant diameter (mean height and diameter of
  the 100 tallest trees per ha). The dominant diameter is entered in the Species
  tab, and without it the model gives no DBH; the dominant height is entered or
  taken from the detected trees. Up to 1.12 FORA substituted Hdom = max(h + 1,
  10) m and Ddom = 35 cm, so DBH₁ of beech hardly changed with height. Trees
  outside the paper's data (h 2.5–30 m, d 8–72 cm, Hdom 5–30 m, Ddom
  10–71 cm) are flagged, and the stand values used are written to the CSV. The
  pages of the paper are corrected to 21(2):185–202.
- Crimean pine, Durkaya et al. (2015) model 54: the paper's correction factor
  f = 1.02 is used instead of FORA's own exp(σ²/2) = 1.0113 (+0.9%).
- Ten models from five papers of Durkaya and co-authors (2009, 2010, 2015, 2016,
  2022) are marked as verified: their coefficients, sample sizes and data
  ranges were checked against the papers' text and page images on 2026-12-08.
- Carbon defaults follow the IPCC 2006 tables for temperate forests: carbon
  fraction 0.51 for conifers and 0.48 for broadleaves (Table 4.3); root-to-shoot
  ratio by species group and stand above-ground biomass per hectare (Table 4.4,
  middle class until the area is calculated). Previously R 0.29 and CF 0.47 for
  all. Leaving the boxes empty uses the automatic values; a typed value
  overrides.
- Calabrian pine with the Sönmez et al. (2016) model: the total above-ground
  biomass is multiplied by exp(RSE²/2) = 1.068, the usual correction for a model
  fitted on the log scale (the paper gives none). The same correction is
  applied to the three other log-scale models without a published one.
  Components are unchanged.
- Default biomass scope is Europe–Mediterranean: for Calabrian pine this is
  de-Miguel et al. (2014, Syria and Lebanon) instead of Sönmez et al. (2016);
  choose it in the Türkiye group of the Species tab for the previous model.
- Species list: seven species. Calabrian pine's three regional models are DBH
  models of one species instead of three species. Some Turkish names are more
  precise (Uludağ göknarı, Doğu kayını, Saçlı meşe).
- Species and models are chosen only in the Species tab; the Metrics tab shows
  the applied species and models with a link to the Species tab. After Apply,
  the Species tab confirms how many trees got DBH₁ and biomass and links to the
  tree table; it warns when the selection has changed but was not applied.
- CSV: new columns `Biomass_model`, `Biomass_out_of_range`, `BGB_source`,
  `DBH_source`, `DBH_out_of_range`; a DBH_MODEL block and the carbon block
  record the models, coefficients and their sources.
- PDF report: the DBH and biomass models, their sources and data ranges and the
  carbon method with its sources are written out.
- Species DBH models moved from `App.jsx` to `src/species.js`.

## [1.12.0] - 2026-12-13

One look for the start page and the program, the logo on the PDF report, and
a simpler side panel. No calculation changed: for the sample data the tree
CSV and the area CSV are identical, byte for byte, to those of 1.11.0 (Scots
pine applied, and Calabrian pine with biomass and carbon).

### Added

- Start page: the user manual can be reached from four places instead of one
  small link: "Manual" in the menu, a card under the drop zone, a new
  "Documentation" section (manual, model sources, release notes, roadmap) and
  the footer.
- Program: a status line under the top bar shows the file name, the number of
  points, the number of trees and the latest message, so the top bar no longer
  grows when a message appears.
- Selecting a tree on the map: while the Metrics tab is open, a click on a
  crown in the 2D map selects that tree (the nearest crown centre within the
  crown radius). Its row in the tree table is marked and brought into view, on
  whichever page it is, and the coordinates of its crown centre are shown
  above the table. A second click, or a click where there is no crown, clears
  the selection.
- Tools → LAS file: the range of height above ground (0 to the highest point).
- Clip tab, after clipping: shape, true area, number of points, elevation
  range and height above ground of the clipped area.
- The language and the theme (dark or light) are remembered in the browser.
  On a first visit the interface is Turkish in a Turkish browser and English
  otherwise; the language attribute of the page follows the interface.
- PDF report: the logo of the site in the header band.
- `src/theme.js`: the colours and type sizes shared by the start page and the
  program. `test/theme.test.mjs` checks that the dark and the light palette
  define the same roles and that text reaches a contrast of 4.5:1 (WCAG AA) on
  its backgrounds.

### Changed

- The program has the look of the start page: forest ink as background, amber
  for the action to take, canopy green for results and links, the system
  sans-serif face (a monospace face only in tables, coordinates and on the
  canvases). Text is 10–14 px (it was 7–11 px). Dark and light theme; the
  light theme is warm paper instead of white. The 2D views and the 3D scene
  take their background, grid, label and selection colours from the same
  palette. The colours of the point cloud itself (height ramp, classes,
  vegetation layers, the 16 tree colours, the transect line) are unchanged.
- Side panel: 30 % of the window wide, between 300 and 440 px (it was 300 px),
  and the tabs carry full names in the order of the work, in two rows:
  Tools · Clip · Segment · Metrics · Species · Area · Stats · Transect
  (they were Tools · Clip · Seg · Metrics · Area · Stats · Sp · T).
- Buttons say what they do, without symbols: "Detect trees" (was "▶ Run"),
  "Clip to this area" (was "✂ Cut"), "Draw transect" and "Clear transect"
  (were "✏ Draw" and "🗑 Clear"), "Download CSV", "Download area CSV", "PDF
  report", "Save image", "Circle" and "Square" (were ⊚ and ◻), "Undo clip"
  (was ↩), "New file" (was "New"), "Light theme / Dark theme" (was ☀ / 🌙),
  "Manual" (was "?"). The main button of each step is amber, export buttons
  are outlined, and a button that cannot be used yet is greyed.
- Settings are named in full, with their unit: "Cell size (m)", "Minimum
  height (m)", "Search radius (m)", "Radius R (m)", "Point size", "Points
  shown". Section titles are in sentence case.
- Clip tab: says how to place the centre and shows the centre as easting and
  northing of the file; after clipping it sums up the clipped area and has a
  second "Undo clip" button.
- A click on the 2D map sets the clip centre only while the Clip tab is open,
  and the clip outline is drawn only there. Before, a click in any tab set the
  centre, and the outline stayed on the map, and in saved images, in every tab.
- Tree table: a header row groups the columns into "FORA's estimates" and
  "Field measurements (optional)", with the units in the header; it replaces
  the note above the table. The note on the sample data is shorter. The
  selected row is marked in amber.
- When a tree is selected, the other trees keep 30 % of their own colour, in
  2D and in 3D, instead of turning one dark colour; their crowns stay
  recognisable and can be clicked.
- Stats tab: says what is missing for each comparison (how many field
  measurements there are; for DBH, whether no species was applied or the
  measured trees have no DBH₁) instead of "min 3".
- Transect tab: one instruction instead of two; the state is written out
  ("First point set; click the second.", the number of points in the
  transect).
- Hints over the 2D and 3D views are written as sentences. In 2D the cursor
  coordinates moved from the bottom centre to the top right of the map.
- 3D: the title of the Z axis is anchored at its right end, so that it stays
  inside the view next to the wider side panel.
- Messages name tabs and buttons by their new names. The message after a clip
  that contains no points ("No points!") is now given in both languages.
- After a clip and after its undo the status line says what happened: the
  number of points in the clip, that the trees were cleared, and what happens
  to the field values. Before, the previous message stayed on screen.
- The page background before the program loads, and the browser's theme
  colour, are the ink of the palette (they were the old near-black).
- Version reported in the interface, package.json, CITATION.cff and README
  aligned at 1.12.0.

### Removed

- Tools: the "Info" block. What it showed is in "LAS file" (points, extent,
  elevation, and now the height above ground) and, for a clip, in the Clip
  tab. Its X and Y rows gave ranges in the program's internal coordinates.
- Tree table on screen: the X and Y columns. The crown centre coordinates of
  all trees stay in the CSV; those of the selected tree are shown above the
  table.

### Fixed

- Field measurements (H₂, CD₂, DBH₂) typed into the tree table were erased by
  a clip and by its undo. They are now kept and carried over to the new trees
  at the next segmentation, as after a ground change or a new segmentation
  (1.10.0). Measurements of trees outside the clipped area cannot be placed
  and are reported as not matched.
- Light theme, 3D view: with a tree selected, the other trees were drawn
  almost black on the light background. They now fade towards the background,
  as in the dark theme.
- The manual, the 1.10.0 entry below and the roadmap said that selecting a
  tree on the map opens its page in the tree table. No earlier version could
  select a tree on the map: the table followed a selection that could only be
  made in the table itself. The feature exists from this version on (see
  Added); the manual, the 1.10.0 entry and the roadmap were corrected.

### Documentation

The documents were corrected after the papers behind two DBH models were
checked in full on 2026-12-08; these corrections did not change the program.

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
- Manual (Turkish and English): tab, button and setting names follow the new
  interface; the description of the screen covers the status line and the tab
  order; the "first result in 5 minutes" steps start from the start page; the
  sections on the file block, clipping, the tree table and validation follow
  the changes listed above; Rule 2 says what happens to field values at a
  clip.
- README: the feature list names tree selection, the remembered language and
  theme, and the height above ground in the LAS file panel.
- ROADMAP: v1.12 listed as released; v2.0 is next.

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
  last buttons. Previously only the first 200 trees were listed. (This entry
  also said that selecting a tree on the map opens its page; trees could not
  be selected on the map before v1.12.)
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
