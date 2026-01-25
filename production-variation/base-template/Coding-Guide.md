Coding Guide

Reference implementation demonstrating best practices for TypeScript service-oriented architecture. Code is in the "base-template" folder.

---

Folder Structure (follows SOLID principles)
1. `src/models/` - Data models, enums, DTOs only (see `UserActivityModels.ts`, `ErrorCodes.ts`)
2. `src/interfaces/` - Service contracts only (see `IActivityService.ts`, `ILoggable.ts`, `IWorkProcessingService.ts`)
3. `src/database/` - Database infrastructure and migration files (see `DatabaseManager.ts`, `DatabaseSchema.ts`, `Migrator.ts`)
4. `src/impls/` - Service and repository implementations organized by domain (see `services/`, `repositories/`, `common/`)
5. `src/factories/` - Object creation, cleanup, and DI (see `ServiceFactory.ts`, `WorkerServiceFactory.ts`)
6. `tests/` - Centralized test cases and test files with `beforeEach`/`afterEach` pattern (see `ActivityServiceTestCases.ts` and `ActivityService.test.ts`)

---

SOLID Principles
1. Single Responsibility - Each class has one reason to change (see `ActivityService.ts` vs `ActivityRepo.ts`)
2. Dependency Inversion - Depend on interfaces, not implementations (see `ActivityService` constructor takes `IActivityRepo`)
3. Interface Segregation - Keep interfaces minimal and focused (see `ILoggable.ts`)
4. Open/Closed - Extend via interfaces without modifying existing code
5. Liskov Substitution - Any implementation of an interface is interchangeable

---

Error Handling
1. All errors defined in `models/ErrorCodes.ts` enum - never use magic strings
2. Categorize errors: `EXTERNAL_*` (client errors), `INTERNAL_*` (system errors)
3. Bubble up or rethrow errors with context (see `ActivityService.ts` log method)
4. Include original error as `cause` for debugging
5. Log errors at point of handling

---

Testing
1. Focus on before/after database states (see `tests/ActivityService.test.ts`)
2. Centralize test case descriptions in enums (see `tests/testcases/ActivityServiceTestCases.ts`)

---

Worker Threads
1. Use for CPU-intensive tasks that block the main event loop
2. Request-response pattern, timeout handling, lifecycle hooks (see `WorkerService.ts`, `worker-startup-script.ts`)
3. Separate factory for worker services (see `WorkerServiceFactory.ts`)
4. Queue-based processing with concurrency control (see `WorkProcessingService.ts`)
5. Worker-side services are regular services that run in worker thread (see `ReportGeneratorService.ts`, `WorkProcessingService.ts`)

---

Logging
1. Implement `ILoggable` interface for all services
2. Use hardcoded placeholder strings with separate args, not template strings:
   `Logger.debug(this.getClassName(), 'Generating report [userId] [startDate] [endDate]', userId, startDate, endDate);`

---

Database & Migrations
1. Use type-safe query builders (Kysely) for all queries
2. Manage schema via migrations (see `Migrator.ts`, `migrations/001_initial_schema.ts`)
3. Run `npm run migrate` before first use
4. Create indexes for query performance in migration files
5. Tests run migrations in `beforeEach` (see `ActivityService.test.ts`)

---

Code Style
1. No code comments
2. Interfaces: Prefix with `I` (e.g., `IActivityService`)
3. Filenames match class names using PascalCase
4. Use enums over static strings
5. Use defined models for return types, not inline object types (see `IActivityService.log()` returns `Activity`, not `{ id: string; ... }`)

---

New Feature Checklist

When adding functionality:
- [ ] Models defined in `src/models/`
- [ ] Interface defined in `src/interfaces/`
- [ ] Implementation in appropriate `src/impls/` subdirectory
- [ ] Factory method added if creating new service
- [ ] Error codes added to `ErrorCodes.ts` if needed
- [ ] Tests with proper `beforeEach`/`afterEach`
- [ ] Cleanup method if managing resources
- [ ] `ILoggable` implemented
- [ ] Type-safe - no `any`
- [ ] No unnecessary comments
