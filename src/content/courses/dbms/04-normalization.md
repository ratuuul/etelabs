---
title: Normalization from 1NF to BCNF, one table at a time
description: Take a single messy lab-sheet table and split it step by step. Every decomposition is checked for the two properties that matter.
updated: 2026-12-09
tags: [normalization, functional-dependencies, bcnf, database-design]
sample: true
---

Normalization questions look like a pile of definitions. In practice you only ever do one thing. Find a dependency that lets two facts disagree, then split the table so they cannot.

## The starting table

A course coordinator keeps one sheet for lab marks. It is repeated, has a composite value and changes in several places at once.

```text title="Marks sheet, before normalization"
(student_id, student_name, course_id, course_title, instructor_id, instructor_name,
 instructor_office, mark)
```

The functional dependencies (FDs) are written `X → Y`, meaning "if two rows agree on X they must agree on Y".

- `student_id → student_name`
- `course_id → course_title, instructor_id`
- `instructor_id → instructor_name, instructor_office`
- `(student_id, course_id) → mark`

## First normal form: atomic values

A table is in **1NF** when every cell holds one indivisible value and every row is unique. Two things commonly break this:

- a cell such as `phone = 0171..., 0181...` holding a list;
- a repeating group, like the five columns `quiz1` to `quiz5` in a marks sheet.

Moving a repeating group into its own table fixes it. If a student can have several phone numbers, create `StudentPhones(student_id, phone)`. Our marks table is already atomic once composite attributes are expanded into separate columns, which is how it is written above.

## Full functional dependency and second normal form

A **prime attribute** is part of *any* candidate key. Here the only candidate key is `(student_id, course_id)`, so `student_id` and `course_id` are prime, while `mark` is not.

**2NF:** in 1NF and every non-prime attribute depends on the *whole* of every candidate key, not on part of it.

Look at `student_name`. It depends on `student_id` alone, which is only half the key. That is a *partial dependency*, and it is what 2NF removes. `course_id → course_title, instructor_id` is also partial. So we split into three tables:

```text title="After 2NF"
Students(student_id, student_name)                 -- key: student_id
Courses(course_id, course_title, instructor_id)    -- key: course_id
Marks(student_id, course_id, mark)                 -- key: (student_id, course_id)
```

The two properties we must keep are still intact. The join back on the keys reproduces the original rows, so the split is **lossless**. Every FD still lives inside one table, so the split is **dependency preserving**.

## Third normal form: no transitive dependencies

A **transitive dependency** is a non-prime attribute depending on another non-prime attribute. Inside `Courses`, `instructor_name` and `instructor_office` depend on `instructor_id`, and `instructor_id` is not a key of that table. The instructor's details are being stored once per course.

```text title="Removing the transitive dependency"
Instructors(instructor_id, instructor_name, instructor_office)
Courses(course_id, course_title, instructor_id)
```

**3NF:** in 2NF and no non-prime attribute transitively depends on a candidate key. Equivalently, for every FD `X → A`, either `A` is prime or `X` is a superkey.

> [!NOTE]
> The two definitions are the same statement in different words. For exam answers, remember the forked one: *every determinant is a superkey, or the right side is prime*.

The four tables are now in 3NF:

| Table | Functional dependencies | Key |
| --- | --- | --- |
| `Students` | `student_id → student_name` | `student_id` |
| `Instructors` | `instructor_id → instructor_name, instructor_office` | `instructor_id` |
| `Courses` | `course_id → course_title, instructor_id` | `course_id` |
| `Marks` | `(student_id, course_id) → mark` | `(student_id, course_id)` |

## BCNF: when 3NF is not enough

**BCNF** tightens the rule to one line: for every non-trivial FD `X → A`, `X` must be a superkey. The exception for prime attributes is gone.

The classic counterexample is a student-supervisor-subject table:

```text title="Not in BCNF"
(student_id, subject, supervisor)
```

with `(student_id, subject) → supervisor` and `supervisor → subject`. Each supervisor teaches exactly one subject, and each student is supervised by one supervisor for a given subject.

`supervisor` is a determinant but not a superkey, so the table is in 3NF (since `subject` is prime) and fails BCNF. Splitting on the offending dependency `supervisor → subject` gives:

- `Supervisors(supervisor, subject)`
- `Supervision(student_id, supervisor)`

> [!WARNING]
> This split is lossless but not dependency preserving. The FD `(student_id, subject) → supervisor` can only be checked by joining the two tables. That is the known price of BCNF, and it is a fair exam question.

## When to stop splitting

Normalization trades joins for consistency. A marks dashboard that joins four tables for every page load may be worth denormalizing on purpose, by storing `course_title` next to the mark or keeping a cached average. Make that a deliberate performance decision, never an accident of a lazy schema.

> [!TIP]
> For any decomposition question, state three things: the candidate keys, the normal form you are at, and which FD each split uses. That structure earns marks even if the final tables differ from the answer key.
