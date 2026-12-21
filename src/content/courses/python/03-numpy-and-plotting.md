---
title: NumPy arrays and plots worth putting in a report
description: Replace slow loops with array operations, load a CSV in one line, and style a Matplotlib figure so it reads clearly in print.
updated: 2026-12-04
tags: [python, numpy, matplotlib, data-analysis]
sample: true
---

A pure Python loop over ten thousand samples works. Over a million samples it crawls, and the code is longer than it needs to be. NumPy gives you arrays that operate as a whole, and Matplotlib turns them into a figure.

## Arrays behave like numbers

```python title="Vector arithmetic with NumPy"
import numpy as np

t = np.linspace(0, 0.1, 5)            # 5 evenly spaced points from 0 to 0.1
v = 10 * np.sin(2 * np.pi * 50 * t)   # no loop needed
power = v**2 / 5

print(t)
print(np.round(v, 2))
print("peak power:", round(float(power.max()), 2))
```

```text title="Output"
[0.   0.025 0.05  0.075 0.1  ]
[ 0.   10.   -0.    -10.   -0.  ]
peak power: 20.0
```

The `sin` call receives the whole array. Every arithmetic operator applies element by element. The `.max()` method returns a NumPy scalar, so wrap it in `float()` before formatting or storing it in JSON.

| Operation | NumPy | Meaning |
| --- | --- | --- |
| Element-wise multiply | `a * b` | Each pair multiplied |
| Matrix product | `a @ b` | Rows dot columns |
| Dot product of vectors | `np.dot(a, b)` | Single number |
| Boolean mask | `a[a > 0]` | Elements above zero |
| Axis reduction | `a.mean(axis=0)` | Mean of each column |

A boolean mask replaces most filter loops you would otherwise write:

```python title="Filter outliers"
readings = np.array([12.1, 11.8, 12.4, 48.0, 12.0, 11.9])
clean = readings[readings < 20]
print(clean.mean().round(3))   # 12.04
```

> [!NOTE]
> NumPy arrays have a fixed type. An integer array that receives `3.5` truncates it. Build floating arrays with `np.array(data, dtype=float)` when the source is a list of mixed values.

## Loading a CSV without pandas

A two-column instrument log is easily read with `np.loadtxt` or `np.genfromtxt`.

```text title="signal.csv"
time_v,amplitude
0.000,0.00
0.005,3.09
0.010,5.88
0.015,8.09
0.020,9.51
```

```python title="Load and inspect"
data = np.genfromtxt("signal.csv", delimiter=",", names=True)
time = data["time_v"]
amplitude = data["amplitude"]
print(time.shape, amplitude.dtype)
# (5,) float64
```

`names=True` reads the header and lets you index columns by name. If your file uses commas as decimal separators, that is an export setting to fix at the source, not in Python.

## A figure that survives printing

The defaults are fine on screen and often too pale on paper. A few explicit choices fix that: a readable size, labelled axes with units, a legend when there are several lines, and a light grid behind the data.

```python title="plot_signal.py"
import numpy as np
import matplotlib.pyplot as plt

t = np.linspace(0, 0.04, 800)
freq = 50
ideal = 10 * np.sin(2 * np.pi * freq * t)
rng = np.random.default_rng(7)
noisy = ideal + rng.normal(0, 0.6, size=t.size)

fig, ax = plt.subplots(figsize=(7, 4), dpi=150)
ax.plot(t * 1000, noisy, color="#9aa7bd", linewidth=0.7, label="Measured")
ax.plot(t * 1000, ideal, color="#2350d8", linewidth=1.8, label="Ideal 50 Hz")

ax.set_xlabel("Time (ms)")
ax.set_ylabel("Amplitude (V)")
ax.set_title("Measured and ideal 50 Hz waveform")
ax.grid(True, color="#dfe3ea", linewidth=0.6)
ax.legend(frameon=False, loc="upper right")

fig.tight_layout()
fig.savefig("waveform.png")
```

![The saved waveform.png: measured samples in muted gray-blue, the ideal 50 Hz sine in accent blue, with units on both axes.](./waveform.png)

Three details make the difference between a sketch and a report figure.

- **Units on both axes.** Time in milliseconds is easier to read than `0.005` seconds.
- **A vector format.** Save as `.pdf` or `.svg` when the report is compiled from LaTeX or Word. Raster `.png` at 150 dpi is fine for slides.
- **Colour with meaning.** The measured trace is muted gray-blue, the ideal trace is the accent colour. The eye goes to the ideal line and compares against it.

> [!TIP]
> Call `fig.tight_layout()` before `savefig`, or pass `bbox_inches="tight"`. Without it, axis labels are regularly cropped off the edge of the saved image.
