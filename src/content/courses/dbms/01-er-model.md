---
title: Entities, relationships and the ER model
description: How to read a problem statement and turn it into entities, attributes and relationships before writing a single table.
updated: 2026-11-18
tags: [er-model, database-design, conceptual-design]
sample: true
---

Most marks in a database lab are lost before the first `CREATE TABLE`. If the diagram is vague, every query after it becomes a guess. The ER model is how you make the diagram precise.

## Start from the nouns

Read the problem statement and underline every noun that a system needs to remember. In a university library those might be *book*, *member*, *loan* and *fine*. Most of them become entities. An entity is a class of objects that share the same structure, not a single object. `Book` is an entity type. *Clean Code, copy 3* is an instance.

Two quick tests help:

- If a noun needs several pieces of information kept about it, it is probably an entity.
- If a noun only describes something else, it is probably an attribute. A member's phone number is not an entity. A publisher with an address and a contact person is.

## Attributes and keys

Once the entities are listed, give each one the attributes you would need to store. The kinds of attributes are worth knowing by name, because exam questions use those names.

| Kind | Meaning | Example |
| --- | --- | --- |
| Simple | Cannot be split further | `member_id`, `title` |
| Composite | Made of smaller parts | `address` = `road`, `city`, `postcode` |
| Derived | Computed from other data | `age` from `date_of_birth` |
| Multivalued | Several values per entity | `phone_numbers` of a member |
| Key | Uniquely identifies the entity | `isbn`, `member_id` |

A key can be *candidate* or *primary*. Every candidate key could identify an instance uniquely. Pick one as the primary key, usually the one that is shortest and never changes. `isbn` is a better primary key than a title because two books can share a title.

> [!WARNING]
> Multivalued attributes cannot sit in a column of a relational table. `phone_numbers` becomes its own table in the relational design step. Draw it on the ER diagram as a double oval so nobody forgets.

## Relationships and cardinality

A relationship between two entity types is drawn as a diamond, and its cardinality constrains how many instances can take part.

- **One-to-one (1:1).** A department has one head, and a head leads one department.
- **One-to-many (1:N).** One publisher publishes many books. A book has one publisher.
- **Many-to-many (M:N).** A student enrolls in many courses, a course has many students.

For the library, `Member` *borrows* `Book` is many-to-many with attributes on the relationship itself: `issue_date`, `due_date` and `return_date`. When a relationship carries data, that is the signal that it will become a table of its own.

A relationship can also be recursive. An employee *supervises* other employees. Draw one entity with two lines leaving it, labelled *supervisor* and *subordinate*. The relational version needs a `supervisor_id` column that points back to the same table.

## Participation and weak entities

Cardinality says *how many*. Participation says *whether it is optional*.

- **Total participation** (double line): every member must have at least one loan. If a member exists in the database, they should have borrowed something.
- **Partial participation** (single line): a book may sit on the shelf for a long time with no loan at all.

A weak entity cannot exist without its owner. A `BookCopy` only exists as a copy of a `Book`, and its number (`1`, `2`, `3`) is only unique inside one book. Draw it with a double rectangle and double diamond. Its key is the owner's key plus a partial key: `(isbn, copy_no)`.

## Worked example: the library

Put together, the library has three strong entities and one weak one.

| Entity | Attributes | Identifier |
| --- | --- | --- |
| Publisher | name, city, country | name |
| Book | isbn, title, edition, year | isbn |
| Member | member_id, name, email, joined_on | member_id |
| BookCopy (weak) | copy_no | (isbn, copy_no) |

The relationships are:

1. `Publisher` **publishes** `Book`, one-to-many from publisher to book.
2. `Book` **has** `BookCopy`, one-to-many and identifying.
3. `Member` **borrows** `BookCopy`, many-to-many with `issue_date`, `due_date`, `return_date`.

![Library schema after conversion. Publisher publishes Book, Book has BookCopy, and Loan resolves the many-to-many borrows relationship.](./library-schema.svg)

> [!NOTE]
> `Member` to `BookCopy` is many-to-many, not many-to-one. One member reads many books over a year, and one popular copy passes through many hands.

## From diagram to tables

The conversion rules are mechanical, and each one maps to a phrase the examiner expects.

1. Every strong entity becomes a table. Its key becomes the primary key.
2. A 1:1 relationship puts the key of one side into the other as a foreign key, choosing the side with total participation.
3. A 1:N relationship puts the key of the *one* side into the *many* side. The publisher's name goes into `Book`.
4. An M:N relationship becomes its own table whose primary key is the pair of foreign keys.
5. A multivalued attribute becomes its own table.
6. A weak entity takes its owner's key as part of its primary key.

Applied to the library, rule 4 gives the loans table:

```sql title="loans table from the M:N relationship"
CREATE TABLE loans (
  member_id   INT         NOT NULL,
  isbn        CHAR(13)    NOT NULL,
  copy_no     INT         NOT NULL,
  issue_date  DATE        NOT NULL,
  due_date    DATE        NOT NULL,
  return_date DATE,
  PRIMARY KEY (member_id, isbn, copy_no, issue_date),
  FOREIGN KEY (member_id) REFERENCES members (member_id),
  FOREIGN KEY (isbn, copy_no) REFERENCES book_copies (isbn, copy_no)
);
```

`issue_date` belongs in the primary key because the same member can borrow the same copy again after returning it.

> [!TIP]
> If you can read your diagram aloud as sentences ("one book has many copies, one copy may be borrowed many times"), the schema will almost write itself.
