"""Lab 9 analysis of musrSim's t1 tree: event-level vs hit-level, then a lifetime fit.

    pip install uproot awkward numpy scipy
    python3 analyse_t1.py examples/synthetic_t1.root
    python3 analyse_t1.py data/musrSim_0.root --sample-id 1 --detector-id 1

Works on real musrSim output and on the synthetic file from make_synthetic_t1.py.
"""
import argparse

import awkward as ak
import numpy as np
import uproot
from scipy.optimize import curve_fit

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("path", nargs="?", default="data/musrSim_201.root")
parser.add_argument("--sample-id", type=int, default=201, help="decay volume ID")
parser.add_argument("--detector-id", type=int, default=11, help="hit volume ID")
args = parser.parse_args()
with uproot.open(args.path) as f:
    t = f["t1"]
    d = t.arrays(["det_n", "det_ID", "det_edep", "det_time_start",
                  "muDecayTime", "muDecayDetID"], library="ak")
    print("events:", t.num_entries)

# --- event-level vs hit-level -----------------------------------------------
if not len(d):
    raise SystemExit("The t1 tree contains no events. Check the run log and event selection.")
print("hits per event (mean det_n):", round(float(ak.mean(d.det_n)), 3))
all_edep = ak.flatten(d.det_edep)                      # every hit in every detector
mask = d.det_ID == args.detector_id                # jagged mask, same shape as det_edep
detector_edep = ak.flatten(d.det_edep[mask])           # mask FIRST, then flatten
mean_edep = round(float(np.mean(detector_edep)), 3) if len(detector_edep) else "no hits"
print("hits in all detectors:", len(all_edep), f"  hits in det {args.detector_id}:", len(detector_edep),
      f"  mean Edep det {args.detector_id} [MeV]:", mean_edep)
try:
    wrong = ak.flatten(d.det_edep)[mask]               # flatten FIRST: the event structure is gone
    print("flatten-then-mask returned", len(wrong), "values (not what you wanted)")
except Exception as err:
    print("flatten-then-mask fails:", type(err).__name__)

# --- lifetime of muons that decayed in the selected sample ----------------------------
def decay(tt, N0, tau, bkg):
    return N0 * np.exp(-tt / tau) + bkg

tdec = np.asarray(d.muDecayTime)
sel = np.asarray(d.muDecayDetID) == args.sample_id
print("sentinel values (-1000) in muDecayTime:", int((tdec == -1000).sum()))

good = sel & (tdec > 0)
if not good.any():
    raise SystemExit(f"No positive decay times in volume {args.sample_id}. Check --sample-id against your macro.")

# A sentinel is not a measurement. A fixed histogram range happens to hide it; a mean does not.
print("mean decay time, sentinels kept   [us]:", round(float(tdec[sel | (tdec == -1000)].mean()), 2))
print("mean decay time, sentinels removed [us]:", round(float(tdec[good].mean()), 4))

tt = tdec[good]
counts, edges = np.histogram(tt, bins=120, range=(0, 12))
if np.count_nonzero(counts) <= 3:
    raise SystemExit("Too few occupied time bins for the three-parameter fit. Check the time units and run more events.")
centres = 0.5 * (edges[:-1] + edges[1:])
# Counts are Poisson: weight each bin by the variance the model predicts (Pearson chi2),
# iterate once so the weights come from the fit, not from the noisy counts, and keep the
# absolute errors. An unweighted fit lets the many near-empty tail bins pull as hard as
# the full bins near t = 0, and its quoted error is not an uncertainty.
popt, _ = curve_fit(decay, centres, counts, p0=[counts.max(), 2.2, 0.0])
for _ in range(2):
    sigma = np.sqrt(np.maximum(decay(centres, *popt), 1.0))
    popt, pcov = curve_fit(decay, centres, counts, p0=popt, sigma=sigma, absolute_sigma=True)
chi2 = float((((counts - decay(centres, *popt)) / sigma) ** 2).sum())
print(f"fit: tau = {popt[1]:.4f} +/- {np.sqrt(pcov[1, 1]):.4f} us   (PDG mu+: 2.1970 us)"
      f"   chi2/ndf = {chi2:.1f}/{len(counts) - 3}")
