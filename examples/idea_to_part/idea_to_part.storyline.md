# From Idea to Part

How a one-line idea becomes a Python script, then an object you can 3D-print.

<!-- Edit any text below, then ask Claude to apply it. Keep the headings, the numbers and the "- Name:" beginnings; paragraphs may be added or removed. The voice reads each chapter's title and paragraphs, nothing else. The line in italics is the chapter's group and its short name in the chapter bar. -->

---

## 1. Objects written as code

*Overview · The product*

This project makes small objects for a 3D printer. Nobody draws them with a mouse. Each object is a Python script of about 60 lines.

There are four so far. Each began as a one-line idea, such as “my phone keeps sliding off the pile of books I lean it on”.

> **Good to know:** It is a public showcase, not a hosted service. You download it and run the scripts on your own computer.

**Labels on the board**

- Twisted vase: vase
- Phone stand: phone stand
- Cable clips: cable clips
- Pen cup: pen cup

---

## 2. Four parts, and an AI that writes

*Overview · The parts*

The **script** describes one object. A Python-based **CAD library**, called build123d, made by others, turns that description into a solid 3D shape. CAD means computer-aided design.

The **toolbox** is one file that all objects share. It checks a shape, saves it and draws a picture.

The **brief** is a text with instructions for whoever writes the script. That is usually an **AI agent**.

> **Why it matters:** The hard geometry comes from the library. The project’s own code stays small: four scripts and one toolbox.

**Labels on the board**

- Object script: one per object
- Toolbox: shared by all

---

## 3. The brief guides the AI

*Write · The brief*

A new object starts with one sentence and the few sizes that matter, such as “fits a 6 mm cable”.

The AI agent then follows the brief. It contains the **steps** for every object, known **traps** in the CAD library, and **rules for 3D printing**.

One such rule: walls are at least 1.2 mm thick, except for minor details.

> **Good to know:** The brief is plain text, so a person can use it as a checklist too.

**Labels on the board**

- AI agent: “fits a 6 mm cable”
- The brief: steps, traps, rules

---

## 4. A script reads like a recipe

*Write · The script*

**Sizes come first.** Each one is a named number at the top of the file, such as height, wall and twist.

**The shape comes next.** For the vase, the script places nine hexagons above each other, each turned a little further. The library joins them into one smooth solid.

Then a slightly smaller copy is taken away, which makes the vase hollow.

> **Why it matters:** To change a size, you edit one line at the top. The steps below it use the new number.

**Labels on the board**

- Object script: height, wall, twist
- Twisted vase: 9 hexagons, turning 90°

**Figures, top left**

- Size: 75 × 78 × 120 mm
- Plastic, if solid: ≈ 68 g

---

## 5. Each object is built in its own way

*Write · The shapes*

**Phone stand:** a side view, drawn flat and then stretched to 70 mm wide.

**Cable clips:** one recipe that works for different cable widths. The script makes three sizes.

**Pen cup:** one hexagonal window, repeated 133 times around the wall.

> **Why it matters:** The objects share the toolbox, but not each other’s code. A change to one script leaves the other objects alone.

**Labels on the board**

- Phone stand: one side view
- Cable clips: one recipe, 3 sizes
- Pen cup: one window, × 133

---

## 6. Checks come before saving

*Run · The checks*

Running a script builds the shape and hands it to the toolbox.

The toolbox checks that the shape is a **valid solid** and that it **rests on the printer’s bed**. For the stand and the cup, it also checks the **main sizes**.

If a check fails, the script stops and that shape is not saved.

> **Keep in mind:** These checks don’t cover the printing rules. Wall thickness, for example, has to be measured by whoever writes the script.

**Labels on the board**

- Toolbox: valid? on the bed? right size?
- Print files: only if it passes

**Figures, top left**

- Checks: passed

---

## 7. Then the AI looks at the picture

*Run · The picture*

After the checks, the toolbox saves two **print files** and a **picture** of the object.

The brief tells the AI agent to look at that picture. It can show a missing or doubled feature that passes every numeric check.

Then the object is printed. If something is off, change a number and run the script again.

> **Good to know:** The project stores the scripts and pictures, not the print files. Running a script makes those again.

**Labels on the board**

- Print files: to the printer
- Pen cup: picture
- AI agent: does it look right?

**Figures, top left**

- Checks: passed

---

## 8. Change one number, get a new cup

*Change · One number*

One number in the pen cup’s script sets the size of its windows. For this explainer, we raised it from 5.5 to 9 and ran the script again.

The script worked out how many windows fit: **65** instead of **133**. The cup kept its outside size, and all checks passed.

It would also use less plastic.

> **Why it matters:** The script stores how the cup is made, not only the finished shape. So a variant costs one edit, not a new drawing.

**Labels on the board**

- Pen cup: window size 5.5
- Pen cup, larger windows: window size 9

**Figures, top left**

- Size: 75 × 75 × 100 mm
- Windows: 133 → 65
- Plastic, if solid: 59 → 47 g
- Checks: passed

---

## 9. What is easy to change, and what isn’t

*Outlook · What can change*

**Easy:** a small change of size, or one more object. That is a new folder with a script.

**Moderate:** the toolbox. All objects use it, so a change there reaches every one of them.

**Hard:** moving far from the original numbers. The vase turns 90 degrees. In our test, 150 still worked, but 180 stopped with an error, although the README suggests trying it.

> **Keep in mind:** No check says whether a part is strong enough or fits well. You find that out by printing it.

**Labels on the board**

- Object script: new object: easy
- Toolbox: shared: moderate
- Twisted vase: 180° twist: fails

---

# Blocks

What appears when someone clicks a block.

### Twisted vase

The idea: “a vase that looks like it was wrung out like a towel.” A rounded hexagon that turns 90 degrees on the way up.

### Phone stand

The idea: “my phone keeps sliding off the pile of books I lean it on.” It has a notch for the charging cable.

### Cable clips

The idea: “the charger cables keep falling behind my desk.” The cable snaps into a ring; the tab is screwed or taped under the desk.

### Pen cup

The idea: “a pen holder that looks less boring and uses less plastic.” A cup with a wall of hexagon windows.

### Pen cup, larger windows

The same script with one number changed. We made this version for this explainer; it is not part of the project.

### AI agent

On the block: AI agent / Claude Code

Claude Code, an AI that writes and runs code. It turns the idea into a script, runs it and checks the result. A person can do the same work by hand.

### The brief

On the block: Brief / CLAUDE.md

One text file that the AI agent follows. It covers the steps for every object, known traps of the CAD library, and design rules for 3D printing.

### Object script

On the block: Script / Python

One short Python file per object, in the object’s own folder. Its sizes are at the top, in millimetres, each with a short comment.

### CAD library

On the block: CAD library / build123d

build123d, an open-source library made by others. The scripts use its building blocks, such as cylinders, sketches and rounded edges.

### Toolbox

On the block: Toolbox / cadtools

One Python file shared by all objects. It checks a shape, saves the files for printing and draws the picture.

### Print files

On the block: Print files / STL, 3MF

The shape in two common 3D file formats. They go to the slicer, the software that prepares a shape for the printer.

---

# Legend

The coloured dots, bottom left.

- Dot 1: text
- Dot 2: 3D shape
- Dot 3: saved files

---

# Sources

For checking only: edits here are ignored.

**1. Objects written as code**

- `README.md`: “From a one-line idea to a part on the print bed, in about 60 lines of Python.”
- `README.md`: “There is no mouse-dragging”
- `README.md`: “This repo is a small showcase: four fun, useful objects, each made from a one-line idea.”
- `README.md`: “My phone keeps sliding off the pile of books I lean it on.”
- `README.md`: “git clone https://github.com/nassimhaddad/idea-to-build123d”

**2. Four parts, and an AI that writes**

- `README.md`: “I design small 3D-printable objects as Python scripts with [build123d](https://github.com/gumyr/build123d), an open-source CAD library.”
- `tools/cadtools.py`: “Small helpers shared by the example scripts: checks, export and a quick PNG render.”
- `README.md`: “the brief for AI agents (and humans)”
- `README.md`: “I usually do this with Claude Code”
- `README.md`: “one folder per object: script + render”

**3. The brief guides the AI**

- `README.md`: “**Say the idea in one sentence**, with the few sizes that matter ("fits a 6 mm cable").”
- `README.md`: “gives it the workflow, the build123d gotchas and the FDM design rules”
- `CLAUDE.md`: “≥ 1.2 mm (3 perimeters); 0.8 mm only for non-structural features.”
- `CLAUDE.md`: “It works just as well as a checklist for humans.”

**4. A script reads like a recipe**

- `README.md`: “Every dimension is a named constant at the top of the file.”
- `CLAUDE.md`: “Each one reads top to bottom like a recipe.”
- `twisted_vase/twisted_vase.py`: “SECTIONS = 9  # hexagons the loft passes through: more = smoother curve”
- `README.md`: “**lofts** nine hexagons into a smooth solid, then subtracts a slightly smaller copy to hollow it out.”
- `README.md`: “[twisted_vase] volume: 55.2 cm^3 (~68 g of PLA at 100% infill)”

**5. Each object is built in its own way**

- `phone_stand/phone_stand.py`: “The whole part is one 2D side profile pushed out to the stand's width.”
- `phone_stand/phone_stand.py`: “WIDTH = 70.0  # left to right, mm”
- `cable_clip/cable_clip.py`: “CABLE_DIAMETERS = (4.0, 6.0, 8.0)  # one clip per cable size, mm”
- `README.md`: “A plain cylinder with **133 hexagonal windows** cut around its wall.”
- `pen_cup/pen_cup.py`: “from cadtools import export, render, report”

**6. Checks come before saving**

- `tools/cadtools.py`: “Print the checks every model must pass before it goes to the printer.”
- `tools/cadtools.py`: “assert part.is_valid, "invalid solid"”
- `tools/cadtools.py`: “assert abs(bb.min.Z) < 1e-6, "part must sit on z = 0"”
- `pen_cup/pen_cup.py`: “report("pen_cup", cup, expected_size=(DIAMETER, DIAMETER, HEIGHT)) export(cup, here, "pen_cup")”
- `phone_stand/phone_stand.py`: “expected_size=(BASE_LEN, WIDTH, None)”
- `CLAUDE.md`: “Measure the minimum wall thicknesses”

**7. Then the AI looks at the picture**

- `tools/cadtools.py`: “Write <name>.stl and <name>.3mf next to the script.”
- `CLAUDE.md`: “then look at the PNG: it catches missing or doubled features that pass every numeric check.”
- `README.md`: “If something's off, tweak a constant and run it again.”
- `CLAUDE.md`: “Meshes (`.stl`, `.3mf`) are gitignored: regenerate them by running the script. The PNG renders are committed for the README.”

**8. Change one number, get a new cup**

- `pen_cup/pen_cup.py`: “CELL = 5.5  # hexagon corner radius, mm”
- `README.md`: “Change `CELL` or `DIAMETER`, and the script works out how many cells fit.”
- `../notes.md`: “7 rows x 19 columns = 133 hexagon windows”
- `../notes.md`: “5 rows x 13 columns = 65 hexagon windows”
- `../notes.md`: “volume: 37.6 cm^3 (~47 g of PLA at 100% infill)”

**9. What is easy to change, and what isn’t**

- `CLAUDE.md`: “One folder per object, named after it, with one script per printable part.”
- `tools/cadtools.py`: “Small helpers shared by the example scripts”
- `README.md`: “Try `TWIST = 180`”
- `../notes.md`: “45, 100, 120 and 150: all checks pass.”
- `../notes.md`: “180, which the README suggests trying: the script stops with”
- `README.md`: “**Print it.** If something's off, tweak a constant and run it again.”

<!-- fingerprint: bc0f3e7bfa5215d0 -->
