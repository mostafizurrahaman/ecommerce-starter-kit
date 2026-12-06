
---
trigger: always_on
description: Database, backend API development, Drizzle ORM, PostgreSQL, validation, authentication, and data consistency standards.
---

# Backend Development Rules

## 1. Analyze Existing Database Architecture First

Before starting any API or module development:

- Read and understand the existing database implementation inside `./src/app/db`.
- Carefully inspect all database schemas inside `./src/app/db/schemas`.
- Read and understand database relationships inside `./src/app/db/relations`.
- Understand existing foreign keys, constraints, indexes, unique constraints, and relational dependencies.
- Reuse existing database configurations, schemas, relations, and utilities.
- Never assume the database structure without inspecting the actual implementation.

## 2. Think Before Implementation

Before starting development for any API or module:

- Analyze the requirements carefully.
- Think through the complete business workflow before writing code.
- Use the available **Ponder/Planning plugin** to plan the implementation and identify potential edge cases.
- Identify possible failure scenarios and data consistency issues.
- Consider how the new functionality will interact with existing modules.
- Identify dependencies and relationships with other database entities.
- Determine the best implementation approach before modifying any files.

Do not start coding immediately without understanding the requirements and potential consequences.

## 3. Keep Request Payloads Simple

- Keep request payloads as simple and minimal as possible.
- Pass data from the request layer to the service layer without unnecessary transformations.
- Avoid introducing unnecessary nested objects or redundant properties.
- Do not accept fields from the client that can be safely derived from authenticated user information or existing database records.
- Perform necessary transformations and business logic inside the appropriate service or utility layer.
- Never trust client-provided relational IDs, ownership information, or permission-related fields without verification.

## 4. Module Folder Structure

For every individual module, create a separate folder inside:

`./src/app/module/module_name/`

Follow this structure:

```text
src/
└── app/
    └── module/
        └── module_name/
            ├── module_name.services.ts
            ├── module_name.controllers.ts
            ├── module_name.validations.ts
            ├── module_name.routes.ts
            ├── module_name.utils.ts
            └── module_name.edge-cases.md
```

Responsibilities:

- `module_name.services.ts`: Business logic and database operations.
- `module_name.controllers.ts`: HTTP request and response handling.
- `module_name.validations.ts`: Request validation schemas.
- `module_name.routes.ts`: API routes and middleware configuration.
- `module_name.utils.ts`: Module-specific reusable utility functions, when necessary.
- `module_name.edge-cases.md`: Documentation of handled edge cases and important business rules.

Do not create unnecessary files. The utility file is optional and should only be created when module-specific reusable logic is required.

## 5. Validation Standards

- Write all module-related validations inside `module_name.validations.ts`.
- Use the existing built-in Zod validation utilities from:

  `./src/utils/zod`
- Use the existing built in DrizzleBuilder class from 
`./src/utils/drizzle-builder.ts`

- Reuse existing validation helpers instead of implementing duplicate validation logic.
- Write validation schemas for every API endpoint that accepts input.
- Validate request parameters, query parameters, and request bodies where applicable.
- Consider required fields, optional fields, nullable fields, data types, formats, minimum and maximum values, and business-specific restrictions.
- Validate relational IDs and ensure referenced records exist when required.
- Handle invalid combinations of fields and conditional validation requirements.
- Never rely exclusively on frontend validation.

Every module must have complete validation coverage based on its business requirements and edge cases.

## 6. Data Integrity and ACID Principles

Data consistency is a critical requirement.

Before implementing any create, update, or delete operation:

- Inspect all related database entities and their relationships.
- Identify dependent records and foreign key constraints.
- Consider how the operation could affect existing records.
- Prevent orphaned records and inconsistent relational data.
- Check whether an entity is referenced by other modules before deleting or modifying it.
- Determine whether deletion should be restricted, cascaded, soft-deleted, or handled through another business-specific approach.
- Prevent duplicate records and race conditions where applicable.
- Ensure updates do not violate existing business rules or database constraints.

### Database Transactions

- Use database transactions whenever multiple related database operations must succeed or fail together.
- Follow ACID principles.
- Ensure partial database updates cannot leave the system in an inconsistent state.
- Keep all dependent operations within the same transaction when atomicity is required.
- Handle transaction failures and rollbacks properly.
- Do not perform irreversible external operations inside a database transaction without an appropriate consistency strategy.

Always ask yourself:

1. What happens if this operation fails halfway through?
2. Could this operation create orphaned records?
3. Could existing relationships become invalid?
4. Could another module depend on the data being modified?
5. Is a transaction required?
6. Is soft deletion safer than permanent deletion?
7. Could concurrent requests create inconsistent data?

Choose the safest approach based on the actual business requirements.

## 7. Authentication and Role-Based Authorization

- Implement authentication and role-based authorization for every protected API.
- Verify the authenticated user's identity before accessing protected resources.
- Determine which roles are allowed to perform each operation.
- Apply permission checks at the route or appropriate authorization middleware level.
- Never rely on frontend role restrictions.
- Verify resource ownership where applicable.
- Prevent users from accessing or modifying resources belonging to other users without permission.
- Follow the existing authentication and authorization architecture.
- Do not introduce a new permission system if an existing one already handles these requirements.

Every endpoint must have an explicitly considered authentication and authorization requirement.

## 8. Edge Case Documentation

After completing each module, create or update:

`module_name.edge-cases.md`

Document:

- Important business rules.
- Validation scenarios.
- Authentication and authorization restrictions.
- Database relationship constraints.
- Create operation edge cases.
- Update operation edge cases.
- Delete operation edge cases.
- Transaction handling.
- Duplicate data prevention.
- Data consistency protection.
- Error scenarios and expected behavior.
- Any important assumptions or implementation decisions.

Document the edge cases that were actually considered and handled in the implementation. Do not claim an edge case is handled unless the corresponding code supports it.

## 9. Final Implementation Review

Before considering a module complete:

- Verify that the folder structure follows the project conventions.
- Verify that all required validations are implemented.
- Verify that existing database schemas and relations are respected.
- Verify that authentication and role-based authorization are correctly applied.
- Verify that create, update, and delete operations protect data consistency.
- Verify that transactions are used where necessary.
- Check for duplicate queries and unnecessary database operations.
- Check for missing error handling.
- Run relevant TypeScript checks, linting, and tests.
- Ensure `module_name.edge-cases.md` accurately documents the implemented behavior.

Never consider a module complete until its implementation, validations, authorization, data integrity, and edge-case documentation have been reviewed.
