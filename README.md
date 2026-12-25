# From Track to Truth · Geant4 muon simulation in 12 weeks

**A standalone, bilingual online course: twelve weekly labs that take students from a 50-line Python Monte Carlo to a virtual experiment they can defend.**

By the Muon Physics Group, Tsung-Dao Lee Institute, Shanghai Jiao Tong University.

🌐 **Site:** https://kimsiang.github.io/geant4-course/

**中文简介** · 这是一门独立完整的《从径迹到真相》Geant4 双语在线课程，共 12 周，从一个 Python 蒙特卡罗小程序开始，一直到学生能够答辩的虚拟实验。每周一页，可在英文、中文或中英对照之间切换。每页包含学习目标、讲义、三维事例动画、交互模型、可运行的 Geant4 代码及预期输出、自测题、常见错误，以及一张可分享的动图；左侧目录标出每一项的类型和预计时间，学习进度保存在浏览器中。第 1 周使用 NumPy；页面区分了 Geant4 参考运行、教学模型和第 9 周的合成数据。

---

## Contents

- [What a week looks like](#what-a-week-looks-like)
- [Event displays and figures](#event-displays-and-figures)
- [Course map](#course-map)
- [Repository layout](#repository-layout)
- [For students: running the code](#for-students-running-the-code)
- [How the numbers on the pages were produced](#how-the-numbers-on-the-pages-were-produced)
- [Validation notes](#validation-notes)
- [For maintainers](#for-maintainers)
- [Deploying to GitHub Pages](#deploying-to-github-pages)
- [Access from mainland China](#access-from-mainland-china)
- [Design](#design)
- [Credits and licence](#credits-and-licence)

---

## New to particle physics?

Students from civil engineering, geology and other fields should start with the **[background primer](primer.html)** (about 45 minutes). It explains what a muon is, where cosmic muons come from, the units (GeV, g/cm², m.w.e.), how muons lose energy in rock, how absorption and scattering muography work, and how a muography project maps onto the weeks of the course, with a bilingual glossary. Every week page also opens with a plain-language **background** section and a note on how that week is used in muography projects.

For a first result, open the **[Week 1 telescope lab](https://kimsiang.github.io/geant4-course/week01.html#s-task)**. Run the NumPy example, predict what happens when both detector dimensions double, and check the result with the same simulated tracks. Week 1 needs only Python and NumPy.

Before Week 2, every student installs Geant4 with **[Week 0 · Set up your computer](setup.html)** (about two hours).

Suggested path for muography students: core Weeks 1–8, 11 and 12; skim Week 9; Week 10 (muon spin, μSR) is optional.

## What a week looks like

Every week page is laid out like a lesson player on a MOOC platform, so students always know where they are and how long is left:

- a sticky **top bar** with the week, a progress bar and the language switch;
- a left **item navigator** listing every item with its type (reading, 3D display, interactive, lab, quiz, checklist), a time estimate and a completion tick; on phones and tablets it opens as a drawer;
- **Mark as complete** and **Next** at the end of each item (labs and quizzes complete themselves when every step is ticked or every question answered);
- a **progress card** at the end of the week (items done, quiz score, lab steps, time left) and a button to the next week.

The items are:

| Section | What it contains |
|---|---|
| **Background** | Plain-language explainers for non-physicists, and a "for muography projects" note |
| **Event display** | A 3D animated event display (Weeks 1, 2, 3, 5, 7, 10), labelled **GEANT4 11.4 DATA** or **TOY** |
| **Figures** | One or two bilingual diagrams per page (detector layouts, flowcharts, a real Bethe–Bloch curve) |
| **Goals and stage** | 3–5 learning goals, and the course stage: See → Measure → Understand → Build → Trust |
| **Lesson** | Numbered by week (Definition 4.1, Eq. (4.1), …): definitions, theorems, worked examples and pitfalls, with key terms in both languages |
| **Interactive toy** | A small in-browser model of the week's idea, labelled as a toy, with its approximations stated |
| **Hands-on lab** (Lab N or Lab N.k) | Real Geant4 C++, macros and Python, with the expected output from our own runs |
| **Self-check** | 5–6 questions; every answer explains why |
| **Common errors** | `G4Exception`-style boxes listing the mistakes that cost students days |
| **Review notes** | A short checklist before moving on |
| **Notebook or share** | Record a prediction, observation and independent check, or finish the group exercise. Each week still has a downloadable GIF. |

### Keep a lab notebook

Open **Lab notebook** from a lab or an event display. Choose **On my own** to record a prediction, observation and independent check. Use **With others** to see the group exercise. The completion button records the chosen route. Typing a note alone never awards credit.

**Save event readout** appends the current observation with its source. In Week 7, open the coordinate table and select a plane before saving to include the residual and the refit. The recorded version includes the coordinate table even without WebGL. Week 11 has separate saves for each fault. Week 12 can save the planner and download its assumptions.

Notes, language and progress are local to this browser. **Download all notes** creates a Markdown backup across the weeks. Keep a copy before clearing site data or changing devices. A shared browser profile can expose notes to the next user. The optional assistant excludes notebook entries from its automatic context.

**实验记录** · 在实验或事例显示区打开实验记录，可独立写下预测、观测和核验，也可选择与同伴合作。完成后请主动确认。记录保存在当前浏览器中，换设备或清理浏览器前请下载全部记录。第 11 周可以逐例保存排错过程，第 12 周可另存计划并导出假设。

The **course home** (`index.html`) has the course summary, what students will learn, the skills they gain, the two study paths (physics and muography), a syllabus with a preparation tab and five stage tabs, direct week links and expandable activity lists, overall progress with a **Resume** button, the instructor and an FAQ.

## Event displays and figures

Eight interactive Three.js displays follow particles through the course experiments. Each readout identifies the source of the tracks and shows the detector response. The muography cutaway exposes the rock layers, cavity and telescope. The trees, rock textures and equipment housings are illustrative. The transport calculation uses the geometry in `assets/evd-scenes.js`. On small screens, open **View** (the rotating cube) to turn or tilt the camera, enable dragging or reset the view. Escape closes the controls.

| Page | Display | Source |
|---|---|---|
| index, primer | Muography of a hill with a hidden cavity: muons through rock, more of them through the void | TOY (PDG standard-rock range, E⁻²·⁷ spectrum, cos²θ) |
| primer | Cosmic-ray air shower from ~15 km down to sea level | TOY (schematic) |
| Week 1 | Two-layer scintillator telescope; hit times from path length | TOY |
| Week 2 | 100 MeV π⁻: π → μ ν decays and through-going pions | **Geant4 11.4 data** from `pion.mac` |
| Week 3 | Muon steps through lead and recorded secondary endpoints of unknown species | **Geant4 11.4 data** (x–z projection within ±14 cm) |
| Week 5 | Coincidence trigger: two counters, noise pulses, a 20 ns window | TOY |
| Week 7 | Tracker–magnet–tracker spectrometer at 1–20 GeV gun kinetic energy, with the two-line momentum fit | **Geant4 11.4 data** (plane crossings) |
| Week 10 | Muon spin precessing in a transverse field, positrons emitted preferentially along the spin | TOY (uses γμ/2π = 135.5388 MHz/T and the a = 1/3 averaged asymmetry) |

The hill can replay a single matched ray without changing the comparison sample. In the primer, isolate one shower branch. Inspect the decay vertex in Week 2 and a projected primary step in Week 3. In Week 5, compare the geometric path in each counter with the pulse threshold and time gate. In Week 10, compare one 100 ns display interval with two 50 ns analysis bins.

The displays start only when scrolled into view and pause when off-screen or when the tab is hidden. With *reduced motion* set in the operating system, a still frame is shown and nothing plays until the student presses Play. If WebGL or three.js is unavailable, students can play, pause or replay a recording and download its original GIF. The weekly sharing panels use the same controls. On touch screens rotation is off by default so the page scrolls normally.

The fifteen static figures are inline SVG, drawn from `tools/svgfigs.py`, and follow the page colours, the light/dark theme and the language toggle. On phones a figure scrolls sideways inside its frame, not the page.

## Course map

| Week | Title | Stage | Interactive toy | Hands-on |
|---|---|---|---|---|
| [01](week01.html) | A Monte Carlo primer | See | Fire a two-layer telescope; watch the error bar shrink as 1/√N | Run, validate and break a Python transmission estimate, then give it a cos²θ sky |
| [02](week02.html) | Run, Event, Track, Step | See | Fire events; watch tracks end at a wall or a decay | Build the first Geant4 app, change the gun four ways, count decays |
| [03](week03.html) | Geometry, materials and steps | See | Change the material and count how often the muon is interrupted | Place a block, check overlaps, print steps, scan six materials |
| [04](week04.html) | Energy loss and Bethe–Bloch | Measure | Move along the Bethe–Bloch curve; most probable value vs mean | Five energies × 10⁴ events, compared with the formula |
| [05](week05.html) | From energy deposit to a hit | Measure | Readout chain and two-layer trigger knobs | Sensitive detector, coincidence trigger, noise, digitizer |
| [06](week06.html) | Physics lists and production cuts | Understand | Slide the range cut and watch where the energy goes | Secondary census, cut scan, physics-list swap |
| [07](week07.html) | Momentum from a magnetic field | Understand | B field, plane resolution and momentum vs σp/p | Tracker–magnet–tracker spectrometer, fringe-field map, integrator check |
| [08](week08.html) | The full analysis chain | Build | Break the data chain one link at a time | Multithreaded merged ntuples, read without Geant4, DAQ-parity decoder |
| [09](week09.html) | musrSim and the t1 tree | Build | Type a musrSim macro and see the geometry it builds | Build musrSim, analyse the t1 tree with uproot/awkward, production jobs |
| [10](week10.html) | Transverse-field μSR capstone | Build | Field, polarization, counters, field spread → asymmetry fit | Measure 10 mT with muon spin; no-spin control; f vs B scan |
| [11](week11.html) | Debug and validate | Trust | Walk a debugging tree through six real broken runs; validation-ladder calculator | Fault lab (six one-line bugs) and dE/dx benchmark against PDG |
| [12](week12.html) | Proposal and defence | Trust | Feasibility planner (events, CPU, systematic floor); defence-grade weights | Proposal, pilot run, tagged repository, reproducibility check, rehearsal |

## Repository layout

```
.
├── index.html            course home: summary, outcomes, syllabus, progress, FAQ
├── primer.html           background primer for engineers and geoscientists
├── setup.html            Week 0: install Geant4 11.4 + datasets (conda-forge, container, WSL2)
├── Dockerfile            course container: Geant4 11.4 from source, datasets, Python stack
├── .devcontainer/        VS Code "Reopen in Container" using the same Dockerfile
├── requirements.txt      pinned Python packages for the analysis parts
├── downloads/            generated by tools/zip_code.py: weekNN-code.zip and geant4-course-code.zip
├── landing.html          public course preview, interactive detector demo and lesson links
├── week01.html … week12.html
├── assets/
│   ├── course.css        shared style: colours, typography, light/dark themes
│   ├── course.js         language toggle, week manifest, ROOT-style plots, quiz engine,
│   │                     copy buttons, item navigator + progress, course-home syllabus
│   ├── syllabus.js       generated by tools/shell.py: every page's items, types and times
│   ├── week01.js …       each week's toy model and self-check
│   ├── evdisplay.js      3D event-display engine (three.js + hit sprites, timeline, HUD, controls)
│   ├── evd-scenes.js     the eight scenes (index, primer, Weeks 1, 2, 3, 5, 7, 10)
│   ├── evd-data.js       real Geant4 tracks for Weeks 2, 3 and 7 (≈ 38 KB)
│   ├── fonts/            local Inter, Manrope, Noto Sans SC and IBM Plex Mono webfonts and OFL licenses
│   └── vendor/three/     self-hosted three.js r128 and its eight example add-ons (MIT licence)
├── media/                share GIFs and event recordings, still previews and on-demand clips
├── feedback/             student questionnaire (reusable with real cohorts)
├── code/weekNN/          everything students compile and run that week
│   ├── CMakeLists.txt, weekNN.cc, include/, src/    Geant4 application (Weeks 2–8, 10)
│   ├── *.mac                                       macros
│   └── *.py, *.sh                                  analysis and driver scripts
└── tools/
    ├── fill_code.py      copies code/ files into the <pre data-src="…"> blocks of a page
    ├── background.py     writes the "background" section of every week page (edit the text here)
    ├── svgfigs.py        the fifteen static SVG figures and their bilingual captions
    ├── figures.py        inserts figures and event displays into the pages (re-runnable)
    ├── shell.py          wraps every page in the player shell (top bar, navigator, items,
    │                     progress card, lab download link, self-hosted fonts) and writes
    │                     assets/syllabus.js (re-runnable)
    ├── zip_code.py       builds downloads/ from code/ (re-runnable, reproducible zips)
    └── make_weekNN_gif.py  regenerates that week's share GIF
```

The code shown on a page is **inserted from the files in `code/`** by `tools/fill_code.py`, so what students copy is exactly what was compiled and run.

## For students: running the code

### Software

Students install everything by following **[Week 0 · Set up your computer](setup.html)**: conda-forge (no administrator rights; Linux, macOS, WSL2), the course container (`Dockerfile`, or VS Code *Reopen in Container*), or Windows through WSL2, with mainland-China mirrors. The recipes follow the standard conda-forge packaging and the Geant4 install guide; **they have not yet been tested end to end by the course team on every OS — run each route once before a cohort starts.**

| Weeks | You need |
|---|---|
| 1 | Python 3.9+ and NumPy |
| 2–8, 10–12 | **Geant4 11.4** (C++17, CMake ≥ 3.16), with its datasets; Python with `numpy`, `scipy`, `matplotlib`, `uproot`, `awkward` (pinned in `requirements.txt`). ROOT is not needed. |
| 9 and the musrSim parts of 10 | **Geant4 10.7.x + ROOT** for musrSim: a second conda environment (see the setup page) or a CVMFS view such as `source /cvmfs/sft.cern.ch/lcg/views/LCG_101/x86_64-centos7-gcc11-opt/setup.sh`. Keep this environment separate from 11.4. |
| 12 | `git`, and the environment of your own project |

```bash
pip install -r requirements.txt
geant4-config --version          # expect 11.4.x for the core weeks
geant4-config --check-datasets   # every dataset installed
```

Every lab page links its code as a zip (`downloads/weekNN-code.zip`; all weeks in `downloads/geant4-course-code.zip`), so students do not have to paste files one by one.

### Building a week's application

```bash
cd code/week05
mkdir build && cd build
cmake .. && make -j4
./week05 trigger.mac         # macros and scripts are copied into build/ by CMake
```

Run without a macro (`./week05`) to open the interactive viewer, which is for checking a few events by eye. Use macros for any run where you need statistics.

## How the numbers on the pages were produced

The Geant4 reference runs use **11.4.p01**. Week 1 uses NumPy, and the interactive displays identify their input as simulation records or a toy model. Our build machine could not download the Geant4 data files, so runs used a small **test physics list** that needs none of them. It has standard EM processes (photoelectric, Compton, conversion, multiple scattering, ionisation, bremsstrahlung, annihilation, muon processes) plus decay, with the same 0.7 mm production cut as `FTFP_BERT`. Pages label these outputs accordingly. Students build with the real `FTFP_BERT` and should agree within the stated uncertainties; where they don't, that is worth a question in class.

Two results have different provenance:

- **Week 9 (musrSim)** needs Geant4 10.7 and ROOT, which we could not build. Its commands and messages are taken from the musrsim-sms source, not from a run. The Python analysis was run on a **synthetic** t1 file with the same branches, units and −1000 sentinel values.
- **Week 12’s reproducibility exercise** was run end to end from a fresh tagged checkout on Linux with Geant4 11.4.3 and the pinned Python packages. Rebuilding the Week 10 example and running `tf.mac` returned 1.3551 ± 0.0021 MHz, within the exercise’s ±0.0040 MHz tolerance around 1.3573 MHz.

A separate Linux check used the conda-forge Geant4 11.4.3 build with its datasets and the physics lists shipped in the student sources. All ten CMake applications compiled. Week 2 produced the 2.5 m primary track, Week 8 produced identical summaries from the ROOT and binary decoders, and the Week 10 fit gave **10.004 ± 0.015 mT** for a 10 mT input (200,000 events). The muography on/off check used 50,000 primaries per configuration. The Week 9 analysis reproduced the printed output with the bundled synthetic sample; native musrSim was outside this check.

Selected results:

| Week | Result |
|---|---|
| 4 / 11 | Mean muon dE/dx in 10 cm plastic agrees with the path-averaged PDG table to **≤ 0.4%** from 100 MeV to 10 GeV once the histogram is wide enough. With statistical errors only the pulls are up to about 2σ; the agreement in σ depends on an *assumed* 1% reference uncertainty, and Week 11 now shows both |
| 7 | Two-line reconstruction: σp/p from 0.31% to 1.13% over 1–20 GeV; a single quadratic fit overestimates p by 47–61% |
| 10 | Precession at 10 mT: f = 1.3573 ± 0.0020 MHz → B = 10.01 mT; scan slope **135.46 ± 0.06 MHz/T** (γμ/2π = 135.539) |
| 11 | Of six one-line faults, five run to completion without an error; one aborts at initialisation |

## Validation notes

Where Geant4 11.4 or musrSim behaves differently from what older tutorials and course notes say, the page states the behaviour we measured, in a labelled box (`Course-Wxx-…`). The ones a maintainer should know about:

- **Week 2 / 11:** A gun placed outside the world is *not* stopped by Geant4 11.4. The muon is transported through air that does not exist, with no warning. Week 2 places its default gun at z = −1 m inside a 3 m cube. Its downstream boundary at +1.5 m gives a 2.5 m path for the reference muon.
- **Week 7:** A single quadratic small-deflection fit biases momentum by ~50%; the page uses a two-line fit. The default stepper in 11.4 is Dormand–Prince 4/5, not ClassicalRK4.
- **Week 8:** Ntuple merging and `CloseFile()` failure modes, as they actually behave in 11.4.
- **Week 9:** musrSim's seed offset only works with `/musr/run/randomOption 1`. `data/` must exist before the run. The run number comes from `atoi()` of the macro file name.
- **Week 10 ⚠:** musrsim-sms (commit 767208f) registers only `G4DecayPhysics`, whose `G4MuonDecayChannel` *neglects muon polarization* in both Geant4 10.7.2 and 11.4. As written, the TF-μSR asymmetry would be flat. Fix: `physicsList->RegisterPhysics(new G4SpinDecayPhysics());`. This comes from reading the source; it has not yet been tested in musrSim.
- **Week 11:** The tempting fix for Fault 2 still thresholds individual steps, which Week 5 forbids. Fault 3 is a fatal error in 11.4, not silent.
- **Week 12:** In multithreaded runs `G4DecayWithSpin` writes the muon spin into a decay table that all threads share. Results are then not bit-for-bit reproducible, although the physics is unaffected at our precision. Compare headline numbers within a statistical tolerance.

## For maintainers

### Preview locally

```bash
python3 -m http.server 8000
# open http://localhost:8000/
```

### Change the code on a page

1. Edit the file under `code/weekNN/`, then compile and run it.
2. Copy the new code into the page:
   ```bash
   python3 tools/fill_code.py weekNN.html
   ```
3. If the expected output changed, paste the new output into the page's `<div class="code out">` block.

### Regenerate the pages after an edit

The tools are idempotent and must run in this order, because each one rewrites sections that the next one decorates:

```bash
python3 tools/background.py     # only if you edited the background text
python3 tools/figures.py        # only if you edited a figure, caption or display placement
python3 tools/shell.py          # navigator, item tags, times, download links, fonts, assets/syllabus.js
python3 tools/zip_code.py       # rebuild downloads/ whenever code/ changes
python3 tools/check_course.py   # verify local links, embedded source listings and ZIP contents
```

`shell.py` reads each section's macro-command label to decide the item type (for example `hands-on · Lab 4` is a lab, `self-check` is the quiz, `4.1 · the Bethe formula` is a reading) and estimates its time: readings at about 110 English words a minute plus 1.5 minutes per box, figure, table or equation; 10 minutes for an interactive model; 1.5 minutes per quiz question; the lab gets the rest of the week's stated study time (`≈ 2.5 h` in the hero). Change those rules at the top of `tools/shell.py`.

### Edit the background sections

The per-week background text lives in `tools/background.py`. Edit it there, then run the chain above.

### Regenerate a GIF

```bash
pip install pillow numpy uproot awkward scipy
python3 tools/make_week10_gif.py <run directory with data/tf_10mT.root>
```

Each script's docstring says which run output it reads. Weeks 1, 11 and 12 need no simulation output.

### Check the independent study path

Start with `python3 tools/check_course.py` for links, listings and ZIP contents.
For the browser checks, install Playwright and Chromium and supply the Chromium
executable path below. The lab check also requires Bash, Git, CMake, NumPy and uproot.

```bash
node tools/check_events.js
python3 tools/check_material_scan.py
for check in physics geometry journey evidence notebook instruments ui
do
    python3 "tools/check_${check}.py" --chromium /path/to/chromium || exit 1
done
python3 tools/check_labs.py --chromium /path/to/chromium
python3 tools/check_quiz.py --chromium /path/to/chromium
python3 tools/check_reading.py --chromium /path/to/chromium
python3 tools/check_spectrometer.py --chromium /path/to/chromium
```

- Run the notebook check once with WebGL and once with WebGL disabled. It checks the source label and the six weekly readouts, then the 12-week download and both completion modes. For the instrument and spectrometer checks use a WebGL-enabled browser.
- The physics and geometry checks exercise statistical limits, stopped and turning tracks, selected-file consistency and invalid solid dimensions. The Week 3 scan check uses controlled build and run failures to guard against stale results.
- The lab check extracts both download layouts into temporary directories. It uses a small CMake project for Week 2, synthetic ROOT histograms with the Week 11 validator, and a disposable Git repository for the capstone. It also tests the planner near 100% efficiency and changes the projected area. A full Geant4 build and real data validation are separate checks.
- The quiz check exercises two tabs, simultaneous answers, retries, reset and undo, stored answers from earlier versions and browsers that block storage.
- The reading check measures the English page and the switch to Chinese, chart labels at twice the base text size, diagnostic hints and completion links. Rebuild all three Noto Sans SC subsets with `tools/subset_course_cjk.py` after changing Chinese text. The script identifies the pinned upstream font and its checksum.
- The spectrometer check needs WebGL. It tests all 30 events in the x–z projection, then checks the selected event, fit and camera after replay.

### Edit a figure or an event display

- **SVG figures:** edit `tools/svgfigs.py`, then run `python3 tools/figures.py`. It replaces everything between the `<!-- fig:NAME -->` markers on each page and can be run any number of times. Where each figure goes is set by `PLAN` in `figures.py`.
- **Event displays:** each scene is one `EVD.scene('name', {...})` block in `assets/evd-scenes.js`. A scene has a `build()` that draws the detector and an `event(i)` that returns tracks (point lists with start and end times) and hits (position and time). The engine in `assets/evdisplay.js` handles the timeline, localized hit flashes, HUD, controls and fallbacks. Captions, with each scene's stated approximations, live in the `EVD` dictionary in `tools/figures.py`.
- **Event checks**. Run `node tools/check_events.js` to replay the seeded event displays. The suite compares hits with trajectories, checks pulse timing and tests each 0.1 µs spin bin against an independent numerical integral.
- **Mobile checks**. Run `python3 tools/check_ui.py` with Playwright and Chromium to test the bilingual course at 320 px with doubled text. The script checks progress, quiz feedback, assistant settings and retrying an interrupted 3D download. Use `--chromium /path/to/chromium` to select a browser.
- **Fallback GIFs** (`media/evd-*.gif`) were recorded from the live displays in headless Chromium, 60 frames per scene. Run `python3 tools/record_events.py --all` with Playwright, Chromium and FFmpeg to regenerate all eight recordings, including silent videos and final-frame posters. Pass scene names such as `w07 w10` for a partial rebuild. Check the printed readouts against the bilingual results next to the zero-based event indices in `G.eventRecordings` in `assets/course.js`.
- **Recording previews**. After replacing any course GIF, run `python3 tools/prepare_recordings.py` with FFmpeg (libx264 and libwebp) to rebuild the silent MP4 clips and static event posters.

### Before a cohort starts

- Fill in the help channels at the top of `assets/course.js`: `G.support = { forum: '…', officeHours: '…', email: '…' }`. The course home's FAQ "How do I get help?" shows them; while they are empty it tells students the instructor will give them at enrolment.
- Run each install route on the setup page once on a clean machine (conda-forge on Linux/macOS, the container, WSL2) and fix anything that has drifted.

### Add, rename or hide a week

The week list lives in the manifest at the top of `assets/course.js` (`G.weeks`). Set `live: false` to show a week as "in preparation" on the index and in the prev/next navigation.

### Conventions

- Bilingual text uses paired elements: `<span lang="en">…</span><span lang="zh-Hans">…</span>`. Every visible sentence needs both.
- Anything approximated is labelled: toy models carry a **TOY MODEL** banner and an approximations box; event displays carry a **TOY** or **GEANT4 11.4 DATA** badge.
- Code tags: `GEANT4` (toolkit API and UI commands), `MUSRSIM` (application-specific), `ANALYSIS` (ROOT/Python).
- Keep pages self-contained static files: no build step and no tracking.

## Optional AI assistant (bring your own key)

Every hands-on lab has a **"Stuck? Ask the lab assistant"** button; Week 11 has a **debugging tutor** that walks the debugging tree and never reveals the fault-lab answers; Week 12 adds a **mock referee** that questions a student's proposal and scores it on the Definition 12.2 rubric (practice only); every item of the setup page has a **setup helper**. The assistant is off until a student enters their own API key. Code: `assets/assistant.js`; styles at the end of `assets/course.css`.

**Providers:** Claude (Anthropic, direct browser access) and OpenAI-compatible services usable from mainland China: DeepSeek, Kimi (Moonshot), Qwen (DashScope), GLM (Zhipu), SiliconFlow, plus OpenAI and OpenRouter. The model name is editable. Whether a given OpenAI-compatible provider accepts calls straight from a browser (CORS) is up to that provider; if it does not, the panel says so.

**Where the key goes, and where it never goes**

- It stays in the student's browser: `sessionStorage` by default (forgotten when the tab closes), `localStorage` only if they tick *Remember on this device*. *Forget my key* deletes both.
- Saved keys are bound to the chosen provider and its HTTPS origin. Changing providers starts a separate conversation and requires a key for that provider. Students with an older, unlabelled key must re-enter it once.
- It is sent in exactly one place: the HTTPS request to the provider the student chose, from an allow-list of hosts. The course has no server, no analytics and no third-party scripts (fonts and three.js are self-hosted).
- It is never written into the page, a URL, a log, an error message or a download (provider error text is scrubbed of the key).
- A **Content-Security-Policy** is added to every page by `tools/shell.py` (`connect-src 'self'` + the provider hosts, `form-action 'none'`, no external scripts, images or fonts). Even a bug in the page cannot send the key to any other host. Replies are rendered as escaped text with a small Markdown subset and never as HTML, links or images.
- What the provider receives with a question: the text, code and expected output of the section the student asked from (in their language mode), their message and the conversation so far. In Week 11 the fault-lab script is withheld.

**One caveat for GitHub Pages:** every project site under `https://<you>.github.io` shares one origin, so any page you publish there can read that origin's browser storage. If you host other pages there that also store keys or that you do not fully control, serve the course from its own custom domain (Settings → Pages → Custom domain), or advise students not to tick *Remember*.

**To add a provider:** add it to `PROVIDERS` and `ALLOWED_HOSTS` in `assets/assistant.js` and to `AI_HOSTS` in `tools/shell.py`, then run `python3 tools/shell.py`.

**Tested here:** key storage (session vs device), that the key is sent only to the provider host, that the CSP blocks other hosts, that replies cannot render HTML or images, and the Week 11 context exclusion, all with mocked provider responses. Not tested: live calls to each provider (no network access here).

## Deploying to GitHub Pages

1. **Settings → Pages → Build and deployment:** *Deploy from a branch*, branch `main`, folder `/ (root)`.
2. Add an empty `.nojekyll` file at the root so GitHub serves the files as they are, without running Jekyll.
3. Push to the configured publishing branch, then check the Pages deployment.

All links are relative, so the site also works from any sub-path or another static host.

> **Visibility:** On the free plan, a GitHub Pages site is public even when the repository is private. If the full course should stay with paying students, publish a preview here (landing page and Week 1) and serve the rest from a password-protected host or your LMS.

## Access from mainland China

- **Fonts and three.js are self-hosted.** The site loads its WOFF2 files from `assets/fonts/` and three.js r128 from `assets/vendor/three/`. English and Chinese can be read without a third-party font service. System fonts cover characters outside the shipped subsets.
- **Software:** the setup page gives TUNA/USTC mirrors for conda-forge and PyPI. Geant4 datasets and the container build still download from cern.ch / gitlab.cern.ch; allow time, or pre-download them once for a class.
- **Hosting:** `github.io` can be slow or unreachable. Because the site is plain static files, a mirror on a university web server or a domestic object-storage bucket needs no changes.

## Design

**Course interface.** The home page and course preview open with a four-layer scintillator telescope. The gold track and sequential flashes illustrate how one muon can produce four hits. The animation is slowed for teaching. Three entry points lead to the physics primer, Python telescope lab and installation guide. Returning students can resume their last activity. The syllabus supports keyboard stage selection and retains progress when switching languages. Lesson headers pair the week’s geometry with a direct lab shortcut; on phones the Contents button opens the lesson navigator.

**Interactive telescope.** Run the commands in `tools/blender/telescope.py` from the repository root to build both WebP sizes and the instanced GLB file. The script prints the projected strip coordinates used in `assets/telescope.js` (read them from top to bottom). The inspector in `assets/inspect.js` loads the GLB, GLTFLoader and OrbitControls on demand. Drag to orbit, pinch or scroll to zoom, or use the arrow keys and +/−. The spacing slider separates the layers. Home resets the view. The Cycles image stays visible with WebGL disabled. Reduced motion starts paused.

**Lesson illustrations.** The primer opens with a cosmic-ray shower over Earth's limb. Each lesson illustrates its own apparatus or physical process, from the Week 2 pion decay to the Week 12 hill cutaway. To render all 14 covers from the repository root with Blender 4.3 and Pillow, run the following commands. For a single cover, append its key (for example, `w07`) to the Blender command.

```sh
blender -b -t 6 -P tools/blender/covers.py -- /tmp/covers 1600 640 24
python tools/blender/towebp.py /tmp/covers media/brand
```

The 1600 × 640 and 800 × 320 WebPs share a frame. The 224 × 112 syllabus thumbnails use a tighter crop.

The pages keep the course's Geant4-run structure. Each page still reads like a Geant4 run: every item shows the macro command it stands for (`/run/initialize` for the goals, `/run/beamOn` for the interactive model, `G4Exception` for common errors).

- **Type:** Manrope for headings, Inter for interface text and prose, Noto Sans SC for Chinese, and IBM Plex Mono for commands and code. Inter’s Latin, extended Latin and Greek subsets include real italic faces for variables. The Manrope Latin variable font comes from `@fontsource-variable/manrope@5.3.2` with `assets/fonts/LICENSE-Manrope.txt`. The Inter files come from `@fontsource-variable/inter@5.3.0` (weight axis) and are distributed with `assets/fonts/LICENSE-Inter.txt`.
- **Colour:** Particle tracks follow the Geant4 visualisation convention (red for negative, green for neutral and blue for positive). The reading surfaces use pale paper or dark slate. Event displays and lesson covers have a dark backdrop in both themes.
- **Figures:** ROOT-style histograms, sectional diagrams, labelled detector models and amber hit markers.
- **Editable styles:** `assets/course.css` provides shared components. The home, syllabus, preview and lesson reader use `home-ui.css`, `syllabus-ui.css`, `landing-ui.css` and `player-ui.css` in the same directory. `tools/shell.py` generates shared lesson markup and the icon set.
- **Theme:** light/dark follows the reader's system setting.
- **Accessibility:** skip link, visible focus, keyboard-operable navigator, drawer and accordions, scrollable code reachable by keyboard; the vis colours have darker "ink" shades for small text so all text meets WCAG AA. All pages pass axe-core's WCAG 2 A/AA rules in both themes.

## Credits and licence

- **Course and pages:** Kim Siang Khaw (许金祥), Tsung-Dao Lee Institute, Shanghai Jiao Tong University.
- **Software:** [Geant4](https://geant4.web.cern.ch) (Agostinelli et al., NIM A 506 (2003) 250; Allison et al., NIM A 835 (2016) 186), [ROOT](https://root.cern), [musrsim-sms](https://github.com/kimsiang/musrsim-sms), [uproot](https://github.com/scikit-hep/uproot5) and [awkward](https://github.com/scikit-hep/awkward).
- **Reference data:** Particle Data Group, *Review of Particle Physics*, Phys. Rev. D 110, 030001 (2024), including the muon energy-loss tables.

- **Origin (for maintainers):** the course grew out of the textbook *The Geant4 Laboratory* (musrSim-integrated edition) by the Muon Physics Group, TDLI/SJTU. The pages are self-contained and do not refer to it.

**Licence:** not yet chosen. Until a `LICENSE` file is added, all rights are reserved. A common split for course material is **CC BY-NC-SA 4.0** for the text and figures and **MIT** for `code/` and `tools/`.

Questions, corrections and pull requests are welcome. Open an issue in this repository.
