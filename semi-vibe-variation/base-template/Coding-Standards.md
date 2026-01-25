# 🏗️ Coding Standards - Quick Reference

**Purpose**: Condensed cheat sheet of enterprise-grade patterns and standards
**Last Updated**: 2026-01-02

---

## 📐 Architecture Overview

```
Entry Point (Tests/Scripts)
        ↓
ServiceFactory (DI Container)
        ↓
    ┌───────┴────────┐
    ▼                ▼
Services  ────→  Repositories
(Logic)            (Data)
                    ↓
                Database
```

**Layer Flow**: Entry → Factory → Service → Repository → Database

---

## 🎯 Design Patterns

### 1. Factory Pattern
**File**: `src/impls/ServiceFactory.ts`

**Rules**:
- All object creation through factory
- Lazy initialization
- Manages cleanup

**Pattern**:
```typescript
getUserService(): IUserService {
  if (!this.userService) {
    this.userService = new UserService(this.getUserRepo());
  }
  return this.userService;
}
```

---

### 2. Dependency Injection
**Files**: All services and repositories

**Rules**:
- Constructor injection only
- Depend on interfaces, never concrete classes
- Factory wires dependencies

**Pattern**:
```typescript
export class UserService implements IUserService {
  constructor(private userRepo: IUserRepo) { }
  // ✅ Depends on IUserRepo interface, not UserRepo class
}
```

---

### 3. Repository Pattern
**Files**: `src/impls/repositories/*.ts`

**Rules**:
- ❌ NO try-catch (let errors bubble)
- ✅ Log at entry only
- ✅ Return domain models
- ✅ Data access ONLY

**Pattern**:
```typescript
async create(firstname: string, lastname: string): Promise<User> {
  Logger.debug(this.getClassName(), 'Creating user', firstname, lastname);
  return await this.db.insertInto('users').values({ firstname, lastname }).returningAll().executeTakeFirstOrThrow();
}
```

**Reference**: `src/impls/repositories/UserRepo.ts`

---

### 4. Service Layer Pattern
**Files**: `src/impls/services/*.ts`

**Rules**:
- ✅ Validate input first
- ✅ ALWAYS try-catch around repo calls
- ✅ Wrap errors with ErrorCode + `{ cause: error }`
- ✅ Log entry, success, errors

**Pattern**:
```typescript
async create(firstname: string, lastname: string): Promise<User> {
  Logger.debug(this.getClassName(), 'Creating user', firstname, lastname);

  // 1. VALIDATE
  if (!firstname || !lastname) {
    throw new Error(ErrorCode.EXTERNAL_INVALID_INPUT);
  }

  // 2. TRY-CATCH
  try {
    const user = await this.userRepo.create(firstname, lastname);
    Logger.debug(this.getClassName(), 'User created', user.id);
    return user;
  } catch (error) {
    Logger.error(this.getClassName(), 'Failed to create', error as Error);
    throw new Error(ErrorCode.INTERNAL_DATABASE_ERROR, { cause: error });
  }
}
```

**Reference**: `src/impls/services/UserService.ts`

---

### 5. Singleton Pattern
**Files**: `src/commons/Logger.ts`, `src/commons/Config.ts`

**Rules**:
- Private constructor
- Static methods only
- No instance creation

**Pattern**:
```typescript
export class Logger {
  private constructor() { }
  static level: LogLevel = LogLevel.DEBUG;
  static setLevel(level: LogLevel): void { Logger.level = level; }
  static debug(className: string, message: string, ...args: any[]): void { }
}
```

**Reference**: `src/commons/Logger.ts`

---

## 📁 Folder Structure

```
src/
├── commons/           # Cross-cutting (Logger, Config, ErrorCodes)
├── interfaces/        # Contracts (IService, IRepo, models)
└── impls/            # Implementations
    ├── ServiceFactory.ts
    ├── services/
    ├── repositories/
    └── database/

tests/
├── *.test.ts         # Test files
└── testcases/        # Test case enums (coverage tracking)
```

**Naming**:
- Interfaces: `IServiceName`, `IRepoName`
- Implementations: `ServiceName`, `RepoName`
- Models: `User`, `Activity`
- Enums: `ErrorCode`, `ConfigKeys`, `LogLevel`

---

## 🎨 SOLID Principles

| Principle | Implementation |
|-----------|---------------|
| **Single Responsibility** | Each class = one purpose (UserService = user logic only) |
| **Open/Closed** | Add new services without modifying existing code |
| **Liskov Substitution** | Any `IUserRepo` impl can replace `UserRepo` |
| **Interface Segregation** | Small focused interfaces (IUserService has 2 methods) |
| **Dependency Inversion** | Services depend on IRepo interfaces, not concrete classes |

**Reference**: See all service and repository files

---

## 🚨 Error Handling

### Flow
```
Repository → throws raw error (NO catch)
     ↓
Service → catches, logs, wraps with ErrorCode + cause
     ↓
Caller → receives Error with ErrorCode
```

### Error Codes
**File**: `src/commons/ErrorCodes.ts`

- `EXTERNAL_*` = Client fault (validation errors)
- `INTERNAL_*` = System fault (database errors)

### Service Pattern (MANDATORY)
```typescript
// 1. VALIDATE - throw EXTERNAL immediately
if (!input) {
  throw new Error(ErrorCode.EXTERNAL_INVALID_INPUT);
}

// 2. TRY-CATCH around repo
try {
  return await this.repo.method();
} catch (error) {
  Logger.error(this.getClassName(), 'Failed', error as Error);
  throw new Error(ErrorCode.INTERNAL_DATABASE_ERROR, { cause: error });
}
```

### Repository Pattern (MANDATORY)
```typescript
// NO TRY-CATCH - let errors bubble
async create(): Promise<User> {
  Logger.debug(this.getClassName(), 'Creating user');
  return await this.db.insertInto('users').values(...).executeTakeFirstOrThrow();
}
```

**Key Rule**: Preserve original error with `{ cause: error }`

**Reference**:
- Service: `src/impls/services/UserService.ts:15-30`
- Repository: `src/impls/repositories/UserRepo.ts:15-23`

---

## 📝 Logging

### ILoggable Interface
**File**: `src/commons/ILoggable.ts`

**Rules**:
- All services/repos implement `ILoggable`
- Implement `getClassName()` method

**Pattern**:
```typescript
export class UserService implements IUserService, ILoggable {
  getClassName(): string {
    return this.constructor.name;
  }
}
```

### Logging Pattern
```typescript
// Entry
Logger.debug(this.getClassName(), 'Creating user', firstname, lastname);

// Success
Logger.debug(this.getClassName(), 'User created', user.id);

// Error
Logger.error(this.getClassName(), 'Failed to create', error as Error);
```

### Log Levels
```typescript
Logger.setLevel(LogLevel.DEBUG);  // Development
Logger.setLevel(LogLevel.ERROR);  // Production
```

**Reference**: `src/commons/Logger.ts`

---

## 🧪 Test Organization

### Structure
```
tests/
├── UserService.test.ts              # Integration tests
└── testcases/                       # Test case enums (tracking)
    └── UserServiceTestCases.ts
```

### Test Case Enum (Coverage Tracking)
**Purpose**: Centralized visibility of all test cases

**Pattern**:
```typescript
export enum UserServiceTestCases {
  CREATE_USER_WITH_VALID_DATA = 'should create a new user with firstname and lastname',
  CREATE_USER_WITHOUT_FIRSTNAME = 'should throw error when firstname is missing',
  LIST_USERS_WHEN_EMPTY = 'should return empty array when no users exist',
}
```

### Test File Usage
```typescript
import { UserServiceTestCases } from './testcases/UserServiceTestCases.js';

describe('UserService Tests', () => {
  test(UserServiceTestCases.CREATE_USER_WITH_VALID_DATA, async () => {
    const user = await userService.create('John', 'Doe');
    expect(user.id).toBe(1);
  });
});
```

**Benefits**:
- ✅ Single source of truth for coverage
- ✅ Easy visibility into what's tested
- ✅ Consistent naming

**Reference**: `tests/UserService.test.ts`, `tests/testcases/UserServiceTestCases.ts`

---

## ➕ Adding New Features

### Quick Steps

1. **Create Interface** → `src/interfaces/IOrderService.ts`
2. **Create Repo Interface** → `src/interfaces/IOrderRepo.ts`
3. **Create Model** → `src/interfaces/models/OrderModels.ts`
4. **Implement Repo** → `src/impls/repositories/OrderRepo.ts` (NO try-catch)
5. **Implement Service** → `src/impls/services/OrderService.ts` (WITH try-catch)
6. **Register in Factory** → `src/impls/ServiceFactory.ts`
7. **Update Schema** → `src/impls/database/DatabaseSchema.ts`
8. **Create Migration** → `src/impls/database/migrations/00X_add_orders.ts`
9. **Create Test Cases** → `tests/testcases/OrderServiceTestCases.ts`
10. **Create Tests** → `tests/OrderService.test.ts`

**Reference**: See existing `User` and `Activity` implementations

---

## ✅ Checklist - New Feature

### Architecture
- [ ] Interface in `interfaces/` folder
- [ ] Implementation in `impls/` folder
- [ ] Service depends on IRepo interface (not concrete)
- [ ] Registered in ServiceFactory

### Error Handling
- [ ] Service has try-catch around ALL repo calls
- [ ] Errors wrapped: `throw new Error(ErrorCode.X, { cause: error })`
- [ ] Validation throws `EXTERNAL_INVALID_INPUT`
- [ ] Database errors throw `INTERNAL_DATABASE_ERROR`
- [ ] Repository has NO try-catch

### Logging
- [ ] Implements `ILoggable`
- [ ] Logs entry (debug)
- [ ] Logs success (debug)
- [ ] Logs errors (error) before re-throw

### Testing
- [ ] Test case enum created in `testcases/`
- [ ] Test file uses enum for descriptions
- [ ] Happy path + validation + empty tests

### Database
- [ ] Migration with `up()` and `down()`
- [ ] Schema type added to `DatabaseSchema`

---

## 🎓 Key Rules

1. **Interfaces first** - Define contract before implementation
2. **Constructor injection** - Via interfaces only
3. **Single responsibility** - One purpose per class
4. **Error chaining** - Always `{ cause: error }`
5. **Repos are thin** - NO error handling, data access only
6. **Services validate** - Check input before repo calls
7. **Services wrap errors** - Catch, log, wrap, re-throw
8. **Factory creates all** - No direct instantiation
9. **Type safety** - Strict TypeScript, no `any`
10. **Test visibility** - Centralized test case enums

---

## 📊 Pattern Summary

| Pattern | Location | Key Rule |
|---------|----------|----------|
| Factory | `ServiceFactory.ts` | All object creation here |
| DI | All classes | Constructor injection via interfaces |
| Repository | `repositories/*.ts` | NO try-catch, let errors bubble |
| Service | `services/*.ts` | ALWAYS try-catch, wrap errors |
| Singleton | `Logger.ts`, `Config.ts` | Private constructor, static methods |
| Error Handling | All services | Validate → Try → Catch → Log → Wrap → Throw |
| Logging | All classes | Entry + Success + Errors |
| Testing | `testcases/*.ts` | Centralized enum for visibility |

---

**For detailed examples, see the actual implementation files referenced throughout this document.** 🚀
