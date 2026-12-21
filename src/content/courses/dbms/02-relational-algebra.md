---
title: Relational algebra behind every query
description: Six operators explain why SQL queries return what they return. Work through selection, projection, joins and division on a small university schema.
updated: 2026-11-25
tags: [relational-algebra, query-processing, theory]
sample: true
---

When a query returns duplicate rows or misses a student with no enrollments, the cause is usually a join or a set operator. Relational algebra is the language that makes those effects visible.

## The small schema

Keep these relations open while reading. They are small enough to evaluate by hand.

```text title="University schema"
Students(student_id, name, dept_id)
Enrolls(student_id, course_id, grade)
Courses(course_id, title, credits)
```

| student_id | name | dept_id |
| --- | --- | --- |
| 1 | Ayesha | ETE |
| 2 | Rafi | ETE |
| 3 | Mim | CSE |
| 4 | Tanvir | ETE |

| student_id | course_id | grade |
| --- | --- | --- |
| 1 | C01 | A |
| 1 | C02 | B |
| 2 | C01 | A |
| 3 | C03 | A |

`Tanvir` has no row in `Enrolls`. Remember him when we reach the outer join.

## Selection and projection

Selection filters rows. Projection keeps columns. Both are written with the relation name as a subscript.

- **Selection:** `σ credits > 3 (Courses)` returns the courses worth more than three credits.
- **Projection:** `π name (Students)` returns just the names.

Projection removes duplicates by definition, while `SELECT name` in SQL keeps them unless you write `DISTINCT`. That difference appears in almost every exam question on this topic.

## Set operations

Union, intersection and difference need *union compatibility*: the same number of attributes, with matching types.

```text title="Students enrolled in C01 or C02"
π student_id (σ course_id = 'C01' (Enrolls)) ∪ π student_id (σ course_id = 'C02' (Enrolls))
```

Evaluate it: `{1, 2} ∪ {1} = {1, 2}`. If the question asks for students in *both* C01 and C02, swap the union for an intersection, which gives `{1}`.

Students in C01 who are not in C03 come from the difference. Here the result is `{1, 2}`.

## Joins

The join is a selection over a Cartesian product, written more compactly. `Students ⋈ Enrolls` matches rows that agree on the common attribute `student_id`.

| student_id | name | course_id | grade |
| --- | --- | --- | --- |
| 1 | Ayesha | C01 | A |
| 1 | Ayesha | C02 | B |
| 2 | Rafi | C01 | A |
| 3 | Mim | C03 | A |

Tanvir is gone, because he has no matching row. The **left outer join** `Students ⟕ Enrolls` keeps him and fills the missing columns with `NULL`.

A **theta join** uses any condition rather than equality. Students who scored an A in a C01-level course are found by first selecting `course_id = 'C01' ∧ grade = 'A'` and joining on `student_id`.

> [!IMPORTANT]
> A natural join joins on *every* attribute with the same name. If both tables happen to share a `name` column for different reasons, you get a wrong and empty join. Always list the join condition yourself.

## Grouping and aggregation, in algebra

The Greek letter gamma `γ` groups rows and computes aggregates per group. "Average grade points per course" becomes:

```text title="Average grade by course"
γ course_id, AVG(points) (Enrolls)
```

In SQL this is `GROUP BY course_id` with an aggregate in the select list. The rule from the algebra is the one to remember: every column in the output is either a grouping attribute or wrapped in an aggregate. SQL enforces the same rule.

## Division, the operator SQL has no syntax for

"Find students enrolled in every course" is a division. Write it as `Enrolls ÷ Courses`, and the result is the set of students whose set of enrolled courses contains the set of all courses.

Division is easier to compute with two differences:

```text title="Students enrolled in every course"
R1 = π student_id, course_id (Enrolls)
R2 = π student_id (R1) × Courses
R3 = R1 − R2
every = π student_id (π student_id, course_id (R1)) − π student_id (R3)
```

`R3` is every pair of student and course they did *not* enroll in. Subtracting those students from everyone leaves the students with no missing course. In SQL, the same query uses `NOT EXISTS` twice, which is why that pattern shows up in so many assignments.

## Practice set

1. Names of ETE students enrolled in C01.
2. Students with no enrollments at all.
3. Courses with fewer than two enrolled students.
4. Students enrolled in C01 or C02, but not both.

> [!TIP]
> For each answer, write the algebra first, then translate the operators one at a time. "No enrollments" is a difference, "or" is a union, and "not both" is a difference of unions.
