
---
trigger: always_on
description: Database development standards for Drizzle ORM and PostgreSQL.
---

- Use Drizzle ORM for all database operations.
- Use PostgreSQL as the database.
- Keep database schemas organized.
- Use proper foreign key relationships.
- Define appropriate indexes and unique constraints.
- Use database transactions when multiple operations
  must succeed or fail together.
- Avoid N+1 query problems.
- Avoid fetching unnecessary columns.
- Handle null values and relational data carefully.
- Never modify database schemas without checking
  existing relationships and dependencies.
