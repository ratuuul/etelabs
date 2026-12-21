---
title: Linear regression from the normal equations to scikit-learn
description: Fit a line by least squares, see what gradient descent adds, and read the result with scikit-learn without treating it as a black box.
updated: 2026-11-22
tags: [machine-learning, linear-regression, gradient-descent, scikit-learn]
sample: true
---

Linear regression is the first model in every machine learning course and the one most often used without understanding. Fit it once by hand and the library call stops being mysterious.

## The model and the loss

Given inputs `x` and outputs `y`, the model predicts `ŷ = w x + b`. The weights `w` and `b` are chosen to minimise the mean squared error:

```text title="Cost function"
J(w, b) = (1 / n) * Σ (yᵢ - (w xᵢ + b))²
```

Squaring does two things: it treats overshooting and undershooting the same, and it punishes large errors much more than small ones. With one input, the minimum has a closed-form solution, the **normal equations**. For several inputs, write the data as a matrix `X` with a column of ones for the bias:

```text title="Normal equations"
θ = (Xᵀ X)⁻¹ Xᵀ y
```

## Fitting by hand

Measurements of output voltage against temperature in a sensor lab give a clean linear trend.

```python title="Least squares with NumPy"
import numpy as np

temp_c = np.array([20, 30, 40, 50, 60, 70], dtype=float)
volts  = np.array([1.02, 1.51, 1.98, 2.52, 2.97, 3.49])

X = np.column_stack([temp_c, np.ones_like(temp_c)])
theta, *_ = np.linalg.lstsq(X, volts, rcond=None)
w, b = theta
print(f"volts = {w:.4f} * temp + {b:.4f}")
```

```text title="Output"
volts = 0.0493 * temp + 0.0333
```

The slope says the sensor rises about 49 mV per degree. The intercept, about 33 mV, is the predicted output at 0 °C, outside the measured range. Be careful with that number: it is an extrapolation, not a measurement.

![Measured sensor output against temperature, with the least-squares fit line](./fit-line.svg)

> [!NOTE]
> Use `np.linalg.lstsq` rather than forming `(Xᵀ X)⁻¹` explicitly. It solves the same problem with better numerical stability and works even when `Xᵀ X` is close to singular.

## What gradient descent adds

The closed form exists only for linear models with a squared loss. Every other model is trained by gradient descent, so learn the loop on the model you already understand.

The gradients of `J` are:

```text title="Gradients"
∂J/∂w = (2 / n) * Σ xᵢ (ŷᵢ - yᵢ)
∂J/∂b = (2 / n) * Σ (ŷᵢ - yᵢ)
```

```python title="Gradient descent in ten lines"
def fit_gd(x, y, lr=0.01, epochs=4000):
    w = b = 0.0
    n = len(x)
    for _ in range(epochs):
        y_hat = w * x + b
        error = y_hat - y
        w -= lr * (2 / n) * np.dot(x, error)
        b -= lr * (2 / n) * error.sum()
    return w, b

w2, b2 = fit_gd(temp_c, volts)
print(f"volts = {w2:.4f} * temp + {b2:.4f}")
```

Standardising `x` (subtract the mean, divide by the standard deviation) before training lets you use a much larger learning rate. The fit below lands on the same slope and intercept as the closed form.

## The same fit in scikit-learn

Real pipelines use a library for convenience and consistency, not because the model is different.

```python title="Linear regression with scikit-learn"
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split

X = temp_c.reshape(-1, 1)
X_train, X_test, y_train, y_test = train_test_split(
    X, volts, test_size=0.33, random_state=42
)

model = LinearRegression()
model.fit(X_train, y_train)

print("slope:", round(float(model.coef_[0]), 4))
print("intercept:", round(float(model.intercept_), 4))

pred = model.predict(X_test)
print("MAE:", round(float(mean_absolute_error(y_test, pred)), 4))
print("R²:", round(float(r2_score(y_test, pred)), 4))
```

`X` must be two-dimensional, with one column per feature. A one-dimensional target `y` is fine. Forgetting the `reshape(-1, 1)` is the most common error at this step.

## Reading the numbers

- **MAE** is the average absolute miss, in the same units as `y`. Here it is roughly 0.03 V, so predictions land within a few hundredths of a volt.
- **R²** compares the model with always predicting the mean of `y`. A value of 0.998 means the line explains almost all the variation. On a clean calibration curve that is expected.
- **Residuals** matter more than either number on small data. Plot `y - pred` against `x`. A pattern in the residuals, such as a curve, means the relationship is not linear even when R² looks high.

> [!TIP]
> Always split before fitting if you plan to quote a test score. Evaluating on the same six points the line was fitted to makes every model look better than it is.
