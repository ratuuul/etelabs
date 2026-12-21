---
title: Classification, the confusion matrix and what accuracy hides
description: Turn a linear model into a classifier with the sigmoid, then judge it with precision, recall and an honest look at the errors.
updated: 2026-12-06
tags: [machine-learning, classification, logistic-regression, evaluation-metrics]
sample: true
---

Classification questions are usually stated with accuracy, and accuracy is usually the wrong thing to watch. A 40-minute lab on pass or fail predictions shows why.

## From a line to a probability

A linear model outputs any real number, from minus infinity to plus infinity. A class label needs a number between zero and one. The **sigmoid** function turns one into the other:

```text title="Sigmoid"
σ(z) = 1 / (1 + e⁻ᶻ),    z = w x + b
```

`σ(z)` is read as the model's probability that the sample belongs to the positive class. Classify as positive when the probability is above a **threshold**, 0.5 by default:

```python title="Sigmoid in NumPy"
import numpy as np

def sigmoid(z):
    return 1 / (1 + np.exp(-z))

for z in [-3, -1, 0, 1, 3]:
    print(f"z = {z:>2}  ->  p = {sigmoid(z):.3f}")
```

```text title="Output"
z = -3  ->  p = 0.047
z = -1  ->  p = 0.269
z =  0  ->  p = 0.500
z =  1  ->  p = 0.731
z =  3  ->  p = 0.953
```

Training minimises **log loss** instead of squared error, which is what makes gradient descent well behaved for this model. You do not need to derive it for the lab, only to know the loss is not the same squared error as before.

## A small, imbalanced dataset

Suppose 100 students took a course. 90 passed and 10 failed. A classifier that predicts "pass" for everyone scores 90% accuracy and is useless, because it never finds a student who needs help. In code:

```python title="A classifier that learns nothing"
from sklearn.dummy import DummyClassifier
from sklearn.metrics import accuracy_score

y_true = ["pass"] * 90 + ["fail"] * 10
baseline = DummyClassifier(strategy="most_frequent").fit([[0]] * 100, y_true)
pred = baseline.predict([[0]] * 100)

print("accuracy:", accuracy_score(y_true, pred))   # 0.9
```

That 0.9 is the number to beat. Any model that reports 89% on this data is worse than doing nothing.

## The confusion matrix

Pick one class as **positive** (here, "fail", the class we care about catching) and count the four outcomes.

| | Predicted fail | Predicted pass |
| --- | --- | --- |
| **Actually fail** | True positive (TP) | False negative (FN) |
| **Actually pass** | False positive (FP) | True negative (TN) |

Every metric for binary classification is built from these four cells:

- **Accuracy** = `(TP + TN) / all`. Misleading when classes are imbalanced.
- **Precision** = `TP / (TP + FP)`. When the model flags a student, how often is it right?
- **Recall (sensitivity)** = `TP / (TP + FN)`. Of all students who fail, how many did the model catch?
- **F1 score** = harmonic mean of precision and recall. Useful when you want one number for both.

Precision and recall pull in opposite directions. Lowering the threshold catches more failing students (recall rises) but flags more passing students too (precision falls). Which error costs more depends on the problem.

```python title="Logistic regression and its report"
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import confusion_matrix, classification_report
from sklearn.model_selection import train_test_split

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.25, random_state=0, stratify=y
)

clf = LogisticRegression(class_weight="balanced", max_iter=500)
clf.fit(X_train, y_train)
pred = clf.predict(X_test)

print(confusion_matrix(y_test, pred, labels=["fail", "pass"]))
print(classification_report(y_test, pred, digits=3))
```

Three things in that snippet matter more than the model itself:

1. **`stratify=y`** keeps the same pass/fail ratio in train and test. Without it, a 25-row test set can end up with two failing students by chance.
2. **`class_weight="balanced"`** tells the model to pay more attention to the 10% minority class. It is the first thing to try on imbalanced data.
3. **`classification_report`** prints precision, recall and F1 per class, so you cannot hide behind accuracy.

> [!WARNING]
> Never fit on the test set and never tune the threshold on it. Choose the threshold on a validation split or with cross-validation, then report the test score once.

## A calibration check

Logistic regression outputs probabilities, and a probability of 0.8 should mean the event happens about 80% of the time. Group test predictions into bins of width 0.1 and compare the mean predicted probability with the observed positive rate in each bin. If the 0.8 bin is right only half the time, the scores rank correctly but are overconfident. The model still sorts students usefully; the probability simply needs recalibration before anyone treats it as a real risk estimate.

> [!TIP]
> For imbalanced data, lead with recall for the minority class and mention precision next to it. "We catch 7 of 10 failing students, with 2 false alarms" tells the reader more than any single decimal.
