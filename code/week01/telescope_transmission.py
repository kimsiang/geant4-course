import argparse

import numpy as np


def sample_directions(N, rng, model="isotropic"):
    """Sample downward directions for the chosen toy beam.

    Isotropic means uniform per solid angle. For a sea-level intensity
    proportional to cos²(theta), crossing a horizontal plane adds one
    projected-area factor of cos(theta).
    """
    u = rng.uniform(0.0, 1.0, N)
    if model == "isotropic":
        theta = np.arccos(u)
    elif model == "uniform-theta":
        theta = u * np.pi / 2  # Deliberately biased for Step 4
    elif model == "cos2":
        theta = np.arccos(u ** (1 / 3))
    elif model == "cos3":
        theta = np.arccos(u ** (1 / 4))
    else:
        raise ValueError(f"Unknown beam model: {model}")
    phi = rng.uniform(0.0, 2 * np.pi, N)
    return theta, phi


def transmission_probability(N, L, d, seed=0, model="isotropic"):
    """Monte Carlo estimate of a two-layer telescope's conditional transmission
    probability.

    L : side length of each square layer [m]
    d : vertical separation between the two layers [m]
    The upper-layer impact point is sampled uniformly in the square.
    """
    rng = np.random.default_rng(seed)
    theta, phi = sample_directions(N, rng, model)

    # Sample the impact point uniformly across the upper square.
    x0 = rng.uniform(-L / 2, L / 2, N)
    y0 = rng.uniform(-L / 2, L / 2, N)

    # Straight-line propagation to the lower layer.
    x1 = x0 + d * np.tan(theta) * np.cos(phi)
    y1 = y0 + d * np.tan(theta) * np.sin(phi)

    hit = (np.abs(x1) < L / 2) & (np.abs(y1) < L / 2)
    k = hit.sum()
    eps = k / N
    sigma = np.sqrt(eps * (1 - eps) / N)
    return eps, sigma


if __name__ == "__main__":
    # Independent integrals of the square overlap for this geometry only.
    L, d = 0.3, 0.5
    references = {"isotropic": 0.04901, "uniform-theta": 0.17089,
                  "cos2": 0.13360, "cos3": 0.17020}
    parser = argparse.ArgumentParser(description="Two-layer telescope lab")
    parser.add_argument("--model", choices=references, default="isotropic")
    parser.add_argument("--seed", type=int, default=0)
    parser.add_argument("--validate", action="store_true",
                        help="compare one million trials with the model integral")
    args = parser.parse_args()
    if args.seed < 0:
        parser.error("Choose a nonnegative integer seed.")

    if args.validate:
        ref = references[args.model]
        eps, sigma = transmission_probability(1_000_000, L, d, args.seed, args.model)
        print(f"model={args.model} seed={args.seed} N=1000000 reference={ref:.5f}")
        print(f"eps = {eps:.5f} +/- {sigma:.5f}   pull = {(eps-ref)/sigma:+.2f} sigma")
    else:
        for N in [1_000, 10_000, 100_000]:
            eps, sigma = transmission_probability(N, L, d, args.seed, args.model)
            print(f"N={N:>7d} eps={eps:.4f} sigma={sigma:.4f} "
                  f"rel.unc.={sigma/eps:.2%}")
