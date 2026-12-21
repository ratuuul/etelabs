---
title: Setting up Python and running the first script
description: Install nothing globally, keep each lab in its own environment, and learn the handful of habits that prevent most beginner errors.
updated: 2026-11-20
tags: [python, setup, virtual-environment, basics]
sample: true
---

Most first-day Python problems are not about Python. They come from installing packages into the wrong interpreter or running the wrong file. Fix the setup once and the rest of the course runs smoothly.

## One interpreter, one folder, one environment

Create a folder for the lab, then create a virtual environment inside it. A virtual environment is a private copy of the package directory, tied to the interpreter that created it.

```bash title="Terminal"
mkdir ete-python-labs && cd ete-python-labs
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
python --version
```

After activation the prompt shows `(.venv)`. Every `python` and `pip` command now uses this folder's interpreter. Install packages only while the prompt shows that prefix.

```bash title="Installing packages"
pip install numpy matplotlib
pip freeze > requirements.txt   # lets a lab partner rebuild the same set
```

On the lab PC, where `python` may be an old alias, replace it with `python3` in the venv command. Do not skip the `-m venv` part and do not use `sudo pip install`.

> [!TIP]
> If `python` opens a different version than your environment, run `which python` and `python -c "import sys; print(sys.executable)"`. Both should point inside `.venv`.

## The first script

Save this as `hello.py` and run it with `python hello.py`.

```python title="hello.py"
mass_kg = 2.5
gravity = 9.81
weight = mass_kg * gravity

print(f"A {mass_kg} kg block weighs {weight:.2f} N")
print(f"Type of weight: {type(weight).__name__}")
```

The output is:

```text title="Output"
A 2.5 kg block weighs 24.52 N
Type of weight: float
```

An f-string evaluates anything inside braces and formats it after the colon. `:.2f` means fixed-point with two decimals. Getting comfortable with f-strings early saves you from `str()` plus `+` chains forever.

## Numbers, strings and lists

Python's four everyday types cover almost all lab code.

```python title="Types in the REPL"
>>> 7 / 2          # true division always gives a float
3.5
>>> 7 // 2         # floor division
3
>>> 7 % 2          # remainder
1
>>> 2 ** 10        # exponent
1024

>>> "sensor_" + str(3)
'sensor_3'
>>> "sensor_3".split("_")
['sensor', '3']

>>> readings = [12.1, 11.8, 12.4]
>>> readings.append(12.0)
>>> len(readings), sum(readings) / len(readings)
(4, 12.075)
```

Two traps show up in lab sheets again and again.

- `/` always returns a float in Python 3. Use `//` when you need an integer index or digit count.
- Lists are mutable and assigned by reference. `b = a` does not copy the list. Use `b = a.copy()` or `list(a)`.

## Strings are immutable, lists are not

```python title="Changing text safely"
name = "ruet ete"
title = name.title()        # returns a new string
print(title)                # Ruet Ete
print(name)                 # ruet ete, original untouched

codes = ["ETE 101", "ETE 102"]
codes[0] = "ETE 103"        # lists change in place
```

If a function seems to "not work", check whether you used the returned value. `name.title()` on its own line throws the result away.

## Reading input and formatting output

Lab scripts often take a few numbers from the user or from a file. For interactive practice, `input()` returns a string, so convert it immediately.

```python title="Simple input"
voltage = float(input("Voltage (V): "))
current = float(input("Current (A): "))
print(f"Power = {voltage * current:.3f} W")
```

Piping a file into a script with `python script.py < data.txt` keeps the same code working when the input grows from two numbers to two hundred.

## Common errors and what they mean

| Error | Usual cause | Fix |
| --- | --- | --- |
| `ModuleNotFoundError` | Package installed into another Python | Activate the venv, reinstall |
| `IndentationError` | Mixed tabs and spaces | Use four spaces everywhere |
| `ValueError: could not convert string to float` | Extra text or blank line in input | Strip and skip empty lines |
| `NameError` | Typo in a variable name | Check spelling, names are case-sensitive |
| `IndexError` | Asking for `items[len(items)]` | Last valid index is `len(items) - 1` |

> [!NOTE]
> Read the last line of a traceback first. It names the error type and message. The lines above it show the call path, and the very last frame is where you should look.
