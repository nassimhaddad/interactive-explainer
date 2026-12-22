# What we checked outside the source

Run on 2026-12-22 at commit `c9f1b1c`, with build123d 0.15.0 on Python 3.15, on a copy outside `source/`.
The explainer quotes this file for results that aren't in the target repo.

## As committed

All four scripts pass their checks. Sizes and volumes match the README.

| Script | Size (mm) | Volume, plastic if solid |
|---|---|---|
| `twisted_vase` | 75.2 x 77.9 x 120.0 | 55.2 cm³, ~68 g |
| `phone_stand` | 89.4 x 70.0 x 88.1 | 71.1 cm³, ~88 g |
| `cable_clip` 4 / 6 / 8 mm | 10.0 x 22.2 x 7.2 / 10.0 x 24.2 x 8.8 / 10.0 x 26.2 x 10.5 | 0.6 / 0.7 / 0.8 cm³, ~1 g each |
| `pen_cup` | 75.0 x 75.0 x 100.0 | 47.5 cm³, ~59 g |

`pen_cup` prints: 7 rows x 19 columns = 133 hexagon windows

## Pen cup with `CELL = 9.0` instead of 5.5

- 5 rows x 13 columns = 65 hexagon windows
- valid: True, sits on the bed: True, size: 75.0 x 75.0 x 100.0 mm
- volume: 37.6 cm^3 (~47 g of PLA at 100% infill)
- Picture: `images/pen_cup_cell_9.png`

## Vase with another `TWIST` (90 as committed)

- 45, 100, 120 and 150: all checks pass.
- 180, which the README suggests trying: the script stops with `ValueError: Failed creating a chamfer, try a smaller length value(s)`, at the bottom-edge chamfer. Nothing is exported. Same result in the maker's own virtual environment (also build123d 0.15.0).
- A pentagon (`5` instead of `6`), the README's other suggestion, works.
