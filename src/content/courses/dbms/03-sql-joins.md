---
title: SQL joins and grouping that keep coming back
description: Four query patterns cover most of the lab report, the viva and the final exam. Each one is explained with the result set you should expect.
updated: 2026-12-02
tags: [sql, joins, group-by, lab-report]
sample: true
---

A database lab rarely asks for a single table lookup. It asks for a question phrased in English whose answer needs two tables and a count. These four patterns handle nearly all of them.

## Pattern 1: inner join for "details about"

You have `Students(student_id, name, dept_id)` and `Enrolls(student_id, course_id, grade)`. To print each enrollment with the student's name, join on the key they share.

```sql title="Enrollments with student names"
SELECT s.name, e.course_id, e.grade
FROM Students AS s
JOIN Enrolls AS e ON e.student_id = s.student_id
ORDER BY s.name, e.course_id;
```

`JOIN` without a qualifier means `INNER JOIN`. Rows without a partner on both sides disappear, so a student with no enrollments is not in the output.

![A filtered version of the Pattern 1 query in the sqlite3 shell with .headers on and .mode column. The shell sizes each column to its widest value.](./sqlite-session.png)

## Pattern 2: left join for "who has none"

The question "which students are enrolled in nothing" flips the previous query. Start from `Students`, attach enrollments if they exist, and keep only the rows where nothing was attached.

```sql title="Students with no enrollments"
SELECT s.student_id, s.name
FROM Students AS s
LEFT JOIN Enrolls AS e ON e.student_id = s.student_id
WHERE e.student_id IS NULL;
```

`WHERE e.student_id = NULL` never works because `= NULL` is unknown, not true. Use `IS NULL`.

> [!TIP]
> Put the condition on the right-hand table in `WHERE`, not in the `ON` clause, when you want to filter *after* the join. A condition in `ON` only limits which rows may match. For inner joins the two are equivalent. For outer joins they are not.

## Pattern 3: self join for "compared with each other"

One table, two roles. "Find pairs of students who took the same course" joins `Enrolls` to itself, gives each copy its own alias, and prevents a student from pairing with themselves.

```sql title="Students who share a course"
SELECT DISTINCT a.student_id AS first_student, b.student_id AS second_student,
       a.course_id
FROM Enrolls AS a
JOIN Enrolls AS b
  ON a.course_id = b.course_id
 AND a.student_id < b.student_id;
```

The `<` does two jobs: it removes pairs where both sides are the same student, and it stops `(1, 2)` and `(2, 1)` from both appearing.

The same trick answers the classic employee question: "names of employees who earn more than their manager".

```sql title="Employees earning more than their manager"
SELECT e.name AS employee, m.name AS manager
FROM Employees AS e
JOIN Employees AS m ON e.manager_id = m.emp_id
WHERE e.salary > m.salary;
```

## Pattern 4: group and filter the groups

Aggregates collapse rows. `GROUP BY` decides which rows collapse together, and `HAVING` filters after the collapse.

```sql title="Average grade points per course, only popular courses"
SELECT c.course_id, c.title,
       COUNT(*) AS attempts,
       ROUND(AVG(e.points), 2) AS avg_points
FROM Courses AS c
JOIN Enrolls AS e ON e.course_id = c.course_id
GROUP BY c.course_id, c.title
HAVING COUNT(*) >= 5
ORDER BY avg_points DESC;
```

The logical order of evaluation explains what goes where:

1. `FROM` and `JOIN` build the combined rows.
2. `WHERE` removes rows before grouping.
3. `GROUP BY` forms groups.
4. `HAVING` removes whole groups.
5. `SELECT` computes the output columns.
6. `ORDER BY` sorts the result.

Because `SELECT` runs after `HAVING`, you cannot use a select alias in `WHERE`, and you cannot use an aggregate like `COUNT(*)` in `WHERE` at all.

> [!WARNING]
> Selecting a column that is neither grouped nor aggregated works in MySQL with `ONLY_FULL_GROUP_BY` disabled and fails almost everywhere else. Do not rely on it.

## Adding a rank without losing detail

"Rank courses by average points but still show every enrollment" needs a window function. `AVG(...) OVER (PARTITION BY ...)` computes the group aggregate and keeps each row.

```sql title="Course average next to each student"
SELECT s.name, e.course_id, e.points,
       ROUND(AVG(e.points) OVER (PARTITION BY e.course_id), 2) AS course_avg,
       e.points - AVG(e.points) OVER (PARTITION BY e.course_id) AS gap
FROM Enrolls AS e
JOIN Students AS s ON s.student_id = e.student_id
ORDER BY e.course_id, gap DESC;
```

## A five-minute check

- `COUNT(*)` counts rows, including rows with `NULL`. `COUNT(column)` skips `NULL`.
- `SUM` of an empty set is `NULL`, not `0`. Wrap it in `COALESCE(SUM(x), 0)` when a zero is expected.
- A `LEFT JOIN` with a `WHERE` on the right-hand table turns into an inner join unless the condition also allows `NULL`.
