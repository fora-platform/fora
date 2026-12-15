# FORA — FORest Analysis

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)](https://reactjs.org/)
[![Three.js](https://img.shields.io/badge/Three.js-r128-000000?logo=three.js)](https://threejs.org/)
[![Version](https://img.shields.io/badge/version-1.12.0-brightgreen.svg)](https://github.com/fora-platform/fora/releases)

**FORA** is an open-source, browser-based platform for processing forest LiDAR point clouds at the individual-tree and stand levels. All computation runs entirely on the client side — no installation, no server, no programming knowledge required, and point cloud data never leaves the user's device.

**Live demo:** [fora-platform.github.io/fora](https://fora-platform.github.io/fora)

**User manual:** [English](docs/MANUAL.md) · [Türkçe](docs/KILAVUZ.md)

## Features

- **LAS and LAZ file reading** — versions 1.2–1.4, point data record formats 0–10, with correct classification handling for the LAS 1.4 formats 6–10 (see *Notes on LAS parsing* below); LAZ is decompressed in the browser with laz-perf (WebAssembly)
- **LAS file panel** — point count, density, extent, elevation range, height above ground, class distribution and coordinate system (EPSG from the GeoKey or WKT record; chosen by the user if the file has none) of the loaded file, with warnings for coordinates in degrees or feet
- **Interactive 3D/2D visualization** with WebGL (Three.js), with point colouring by height, normalized height, RGB, intensity, classification, vegetation layer (ground / low / medium / high, adjustable thresholds), or tree segment
- **Height normalization** — grid-based minimum-Z with gap filling, or an external DTM (GeoTIFF, ESRI ASCII grid, or XYZ ground points), applied to the loaded file at once
- **Spatial clipping** — circular or rectangular regions of interest
- **CHM-based individual tree detection** — local-maxima seeds with a fixed or variable window size (VWS), followed by height-ranked region growing
- **Variable window size** — four presets (Pine, Deciduous, Combined, Linear-boreal) plus a custom-coefficient entry (linear or quadratic) for site-specific calibration
- **Crown projection** — bounding box, convex hull, or concave hull (KNN-based)
- **Area-based metrics** — height percentiles (H5–H99), density ratios (D1–D9), canopy cover (CC₁.₃), and variability statistics
- **Allometric DBH estimation** for 7 species, chosen from FORA's own Turkish models and European and global ones (Jucker et al. 2017 and others); each model gets the crown measure it was fitted with ([ALLOMETRIC_MODELS.md](ALLOMETRIC_MODELS.md))
- **Biomass for every species** from a library of 135 above-ground and 45 root models (Türkiye, Europe–Mediterranean and world), each checked against its paper; model selectable, with source, data range and model spread shown ([BIOMASS_MODELS.md](BIOMASS_MODELS.md))
- **Carbon estimate** following IPCC 2006 (root models where available, otherwise the IPCC root-to-shoot ratio; carbon fraction by species group; coefficients shown and adjustable; estimates, not field-validated)
- **Vertical transect profile** analysis
- **Multi-format export** (CSV, optionally with `;` and a decimal comma for spreadsheets with European regional settings; PNG) and a **PDF inventory report**
- **Start page with sample data** — an interactive 3D view of a real UAV-LiDAR plot, a drop zone for LAS/LAZ, and a "Try with sample data" button that opens the plot in the program with the field-measured DBH of its labelled trees
- **Tree selection** — click a row of the tree table, or a crown on the 2D map, to highlight one tree in 2D and 3D and read the coordinates of its crown centre
- **Bilingual UI** (English/Turkish) with a dark and a light theme; both choices are remembered. Fully offline after first load (the LAZ and PDF components load the first time they are used)

## Sample data

The start page and the "Try with sample data" button use plot 2 of the CULS collection (an even-aged Scots pine stand north of Prague, Czech Republic; Riegl VUX-1 UAV) from:

> Puliti, S., Pearse, G., Surový, P., Wallace, L., Hollaus, M., Wielgosz, M., Astrup, R. (2023). FOR-instance: a UAV laser scanning benchmark dataset for semantic and instance segmentation of individual trees. Zenodo. https://doi.org/10.5281/zenodo.8287792 — licensed CC BY 4.0.

Changes made for FORA: the plot was thinned at random from 3.9 million to 1 million points (`public/sample/fora_sample_CULS_plot2.laz`), and the dataset's own class codes were mapped to ASPRS codes (terrain → 2 ground; stem, live and woody branches → 5 high vegetation; out-points → 1 unclassified). The start-page scene (`public/sample/hero.pts`, 160,000 points) and the tree list with field DBH (`hero.json`) come from the same plot. The scripts are in `tools/`.

FORA's DBH models were fitted on stands in Türkiye. In this Czech stand the Scots pine model gives DBH₁ values clearly above the field measurements (about 20 cm on average for the labelled trees, computed from the labelled points); the sample shows both so the difference can be seen in the Stats tab.

## Quick start

### Use online (no install)
Open [fora-platform.github.io/fora](https://fora-platform.github.io/fora) in Chrome, Firefox, Edge, or Safari.

### Run locally
Prerequisite: Node.js 18+ (20 LTS recommended)

```bash
git clone https://github.com/fora-platform/fora.git
cd fora
npm install
npm run dev
```

### Build for production
```bash
npm run build
npm run preview
```

## Notes on LAS parsing

- The classification field is read from byte 15 for the legacy point formats 0–5 and from byte 16 for the LAS 1.4 formats 6–10, where the field is relocated.
- To preserve precision for projected coordinates with large values (e.g. UTM northings), absolute coordinates are reduced by a double-precision local origin before being stored as single-precision floats. The origin is retained internally so that absolute coordinates are reconstructed for CSV export and external-DTM matching.
- Small LAS files covering formats 0–3 and 6–8 are provided in [`test_data/`](test_data/) together with the generator script [`test_data/make_test_las.R`](test_data/make_test_las.R). Each file contains a flat ground surface (class 2) and three tree clusters (class 5). Load a file and set the point colouring to *Classification*: the ground should render brown and the tree clusters green in every format. Reading the classification byte from the wrong offset makes the two groups collapse into a single colour, so this is a direct check of the LAS 1.4 handling. The colour-carrying formats (2, 3, 7, 8) store the same brown/green pattern as RGB, which likewise checks the per-format colour offset (byte 20, 28 and 30 respectively).

## Reproducing the validation

The full validation can be reproduced with [`validation/fora_validation.R`](validation/fora_validation.R). It covers:

1. **Cross-tool agreement** over eight UAV-LiDAR datasets. FORA's exported per-tree metrics are compared against three lidR algorithms (`dalponte2016`, `silva2016`, `watershed`).
2. **Window-size settings** on the tallest dataset (EN23611_2): lidR is run under a fixed window and four crown-width functions, each compared with FORA's own tree set for that dataset.

In both parts the comparison set is FORA's own output, so the reported statistics describe cross-tool agreement, not accuracy against ground truth.

### Matching rule

For each FORA tree, the nearest lidR tree within 5 m that has not already been used is selected, so each lidR tree is matched at most once (greedy, one-to-one). Segments with fewer than five points are dropped on both sides. Positions are the crown bounding-box centre on the FORA side and the segment centroid on the lidR side; both approximate the stem position, and the mean matching distance is about 1 m.

### Exporting from FORA

Run each dataset with the default parameters (CHM cell 0.5 m, minimum height 2 m, search radius 3 m) and leave crown projection on **bounding box**, which is what the script's crown-diameter formula assumes. Export the tree metrics CSV and name it `FORA_<dataset>_metrics.csv`. The script accepts both the current column names (`H_auto`, `CD_auto`) and the older ones (`H_m`, `CD_m`).

### Inputs and clipping

Set the three paths at the top of the script:

- `las_dir` — `<id>_treesonly.laz` and `<id>_ground_classification.laz` per dataset
- `fora_dir` — the FORA metric exports
- `out_dir` — where tables and figures are written

Six of the datasets are clipped to a square around a given centre. The point cloud is clipped to twice the side of the reference square so that crowns at the edge of the reference area remain complete; the comparison itself only involves trees present in the FORA export.

### Validation data

The eight datasets are openly available from PANGAEA and were located with a search restricted to the DJI Matrice 300 RTK / YellowScan Mapper acquisition method:

- Yakutia, Russia 2021 — https://doi.org/10.1594/PANGAEA.980735
- Northwestern Canada 2022 — https://doi.org/10.1594/PANGAEA.977771
- Eastern Alaska 2023 — https://doi.org/10.1594/PANGAEA.980485
- Western and central Alaska 2024 — https://doi.org/10.1594/PANGAEA.980757

Each archive provides ground-classified point clouds and per-site vegetation returns; the files used here are the `_treesonly` and `_ground_classification` products for the eight sites listed in the article.

## Citation

If you use FORA, please cite the SoftwareX article, [doi:10.1016/j.softx.2026.102927](https://doi.org/10.1016/j.softx.2026.102927), and the archived software release (see [`CITATION.cff`](CITATION.cff)). The concept DOI [10.5281/zenodo.19546162](https://doi.org/10.5281/zenodo.19546162) always resolves to the latest version; each release also has its own version DOI.

## License

MIT — see [`LICENSE`](LICENSE).
