---
title: Control flow, functions and a root-finding script
description: Write loops that terminate for a reason, package logic into functions, and use both to implement the bisection method properly.
updated: 2026-11-27
tags: [python, functions, loops, bisection, numerical-methods]
sample: true
---

Every numerical method in the syllabus is a loop wrapped in a rule. Bisection is the clearest example: it needs a sign change, a midpoint and a stopping condition, and each of those becomes one small piece of Python.

## Decisions and loops in one page

`if`, `elif` and `else` choose a branch. A `for` loop walks over a sequence. A `while` loop repeats until a condition becomes false.

```python title="Signal level check"
def classify(voltage):
    if voltage < 0.8:
        return "low"
    elif voltage < 2.4:
        return "nominal"
    else:
        return "high"

for reading in [0.5, 1.9, 2.9, 1.2]:
    print(reading, "->", classify(reading))
```

Output:

```text title="Output"
0.5 -> low
1.9 -> nominal
2.9 -> high
1.2 -> nominal
```

When a loop is meant to count, `enumerate` gives both the index and the value. When it is meant to stop early, `break` leaves immediately.

```python title="Find the first out-of-range reading"
readings = [1.2, 1.4, 1.1, 3.8, 1.3]
for i, value in enumerate(readings):
    if value > 3.0:
        print(f"Outlier {value} at position {i}")
        break
else:
    print("All readings in range")
```

The `else` belongs to the `for`, not to the `if`. It runs only when the loop finished without hitting `break`. A `while` loop supports the same clause.

## Functions: one job, one return value

A function earns its name when you can describe what it returns without saying "and". Small functions are also far easier to test in a viva.

```python title="Bisection method"
def f(x):
    """The function whose root we want: x^3 - x - 2."""
    return x**3 - x - 2


def bisect(func, a, b, tol=1e-6, max_iter=100):
    """Return (root, iterations) for a root of func in [a, b]."""
    fa, fb = func(a), func(b)
    if fa * fb > 0:
        raise ValueError("f(a) and f(b) must have opposite signs")

    for iteration in range(1, max_iter + 1):
        mid = (a + b) / 2
        fm = func(mid)
        if abs(fm) < tol or (b - a) / 2 < tol:
            return mid, iteration
        if fa * fm < 0:
            b, fb = mid, fm
        else:
            a, fa = mid, fm

    raise RuntimeError(f"Did not converge in {max_iter} iterations")


root, steps = bisect(f, 1, 2)
print(f"root ≈ {root:.6f} after {steps} iterations")
```

```text title="Output"
root ≈ 1.521380 after 20 iterations
```

Check `f(1) = -2` and `f(2) = 4`: the signs differ, so a root lies between them. Each iteration halves the interval, so the error after `n` steps is at most `(b - a) / 2**(n + 1)`. Twenty iterations on an interval of width one leave an error below one millionth, which matches the output.

## Why the guard clause matters

Without the sign check, bisection on the wrong bracket still returns a number after a hundred iterations. It is a confident, wrong answer. Raising `ValueError` immediately turns a silent bug into a clear failure.

> [!WARNING]
> Never write `if fa * fb < 0` and silently continue when it is false. A no-solution bracket is the most common input mistake in this lab, and it should stop the script.

## Printing the iteration table

Lab reports usually ask for a table of iterations. Keep the maths function clean and collect rows separately.

```python title="Trace the first five iterations"
a, b = 1.0, 2.0
print(f"{'n':>2} {'a':>10} {'b':>10} {'mid':>10} {'f(mid)':>12}")
for n in range(1, 6):
    mid = (a + b) / 2
    fm = f(mid)
    print(f"{n:>2} {a:>10.6f} {b:>10.6f} {mid:>10.6f} {fm:>12.6f}")
    if f(a) * fm < 0:
        b = mid
    else:
        a = mid
```

```text title="Output"
 n          a          b        mid      f(mid)
 1   1.000000   2.000000   1.500000   -0.125000
 2   1.500000   2.000000   1.750000    1.609375
 3   1.500000   1.750000   1.625000    0.666016
 4   1.500000   1.625000   1.562500    0.252197
 5   1.500000   1.562500   1.531250    0.059113
```

Format specs such as `>10.6f` mean right-align in ten characters with six decimals, which keeps columns straight without any extra library.

> [!TIP]
> Write the expected result for one small test on paper before running the script. If the output disagrees, the problem is in the code you just wrote, not in Python.
