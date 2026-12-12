# Test Report

- Date (UTC): 2026-12-12
- Node.js: v24.11.0

## Commands

- Backend (working directory: `backend`): `NO_COLOR=1 FORCE_COLOR=0 npm_config_color=false npm run test:coverage`
- Frontend (working directory: `frontend`): `NO_COLOR=1 FORCE_COLOR=0 npm_config_color=false npm run test:coverage`

## Results

### Backend

- Test files: 16 passed, 0 failed (16 total)
- Tests: 136 passed, 0 failed (136 total)
- Command status: passed

### Frontend

- Test files: 15 passed, 0 failed (15 total)
- Tests: 64 passed, 0 failed (64 total)
- Command status: passed

## Backend coverage summary

```text
 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |   92.09 |    88.44 |   96.36 |   92.21 |                   
 src               |     100 |      100 |     100 |     100 |                   
  app.ts           |     100 |      100 |     100 |     100 |                   
 src/config        |   14.28 |        0 |       0 |   14.28 |                   
  env.ts           |   14.28 |        0 |       0 |   14.28 | 27-36             
 src/controllers   |   90.47 |       80 |     100 |   90.47 |                   
  ...Controller.ts |     100 |      100 |     100 |     100 |                   
  ...Controller.ts |      85 |       75 |     100 |      85 | 31,44,51          
  ...Controller.ts |      90 |    78.57 |     100 |      90 | 49,60,68          
  ...ationError.ts |     100 |      100 |     100 |     100 |                   
 src/db            |     100 |       50 |     100 |     100 |                   
  connection.ts    |     100 |       50 |     100 |     100 | 7                 
  migrate.ts       |     100 |      100 |     100 |     100 |                   
 src/domain        |   98.38 |     97.5 |     100 |   98.33 |                   
  appError.ts      |     100 |      100 |     100 |     100 |                   
  authSchemas.ts   |     100 |      100 |     100 |     100 |                   
  bookingPolicy.ts |     100 |      100 |     100 |     100 |                   
  ...ingSchemas.ts |     100 |      100 |     100 |     100 |                   
  errorCodes.ts    |     100 |      100 |     100 |     100 |                   
  eventSchemas.ts  |     100 |      100 |     100 |     100 |                   
  money.ts         |    90.9 |    91.66 |     100 |    90.9 | 19                
 src/middleware    |   90.62 |       90 |     100 |   90.62 |                   
  auth.ts          |   88.88 |    83.33 |     100 |   88.88 | 45-46             
  errorHandler.ts  |   92.85 |    92.85 |     100 |   92.85 | 15                
 src/repositories  |   91.01 |    80.48 |     100 |    90.8 |                   
  ...Repository.ts |   76.47 |       50 |     100 |   75.75 | ...74,124,132,143 
  ...Repository.ts |     100 |       96 |     100 |     100 | 87                
  ...Repository.ts |     100 |      100 |     100 |     100 |                   
 src/routes        |     100 |      100 |     100 |     100 |                   
  auth.ts          |     100 |      100 |     100 |     100 |                   
  bookings.ts      |     100 |      100 |     100 |     100 |                   
  events.ts        |     100 |      100 |     100 |     100 |                   
  health.ts        |     100 |      100 |     100 |     100 |                   
 src/scripts       |      50 |    66.66 |   33.33 |   53.33 |                   
  seedAdmin.ts     |      50 |    66.66 |   33.33 |   53.33 | 35-41,50          
 src/services      |     100 |      100 |     100 |     100 |                   
  authService.ts   |     100 |      100 |     100 |     100 |                   
  ...ingService.ts |     100 |      100 |     100 |     100 |                   
  eventService.ts  |     100 |      100 |     100 |     100 |                   
 tests/helpers     |   89.28 |      100 |     100 |   89.28 |                   
  factories.ts     |     100 |      100 |     100 |     100 |                   
  fakeClock.ts     |     100 |      100 |     100 |     100 |                   
  testContext.ts   |   76.92 |      100 |     100 |   76.92 | 26-28             
-------------------|---------|----------|---------|---------|-------------------
```

## Frontend coverage summary

```text
 % Coverage report from v8
-------------------|---------|----------|---------|---------|-------------------
File               | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-------------------|---------|----------|---------|---------|-------------------
All files          |    75.8 |    71.34 |   74.54 |   78.18 |                   
 src               |   64.28 |       50 |      80 |   64.28 |                   
  App.tsx          |      90 |    58.33 |      80 |      90 | 155               
  main.tsx         |       0 |        0 |     100 |       0 | 8-13              
 src/api           |   89.47 |    85.71 |      90 |   91.89 |                   
  client.ts        |   89.47 |    85.71 |      90 |   91.89 | 26,31,35          
 src/auth          |   84.44 |    77.77 |     100 |   84.44 |                   
  AuthProvider.tsx |   84.84 |    80.95 |     100 |   84.84 | 19,38,46-47,84    
  ...ctedRoute.tsx |   83.33 |    66.66 |     100 |   83.33 | 13,22             
 src/components    |   65.85 |    52.77 |     100 |      65 |                   
  AuthLayout.tsx   |     100 |      100 |     100 |     100 |                   
  Badge.tsx        |     100 |      100 |     100 |     100 |                   
  Button.tsx       |     100 |      100 |     100 |     100 |                   
  Dialog.tsx       |   58.82 |    29.16 |     100 |   57.57 | 34-51             
  Toast.tsx        |     100 |      100 |     100 |     100 |                   
 ...features/admin |   83.33 |    78.32 |   75.51 |   84.61 |                   
  ...atsDialog.tsx |   89.47 |    73.33 |     100 |   94.44 | 31                
  AdminConsole.tsx |   70.14 |    56.52 |      56 |   71.92 | ...18,153,167-173 
  EventForm.tsx    |   95.31 |    91.46 |      95 |   94.54 | 44,124,181        
 src/features/auth |   98.48 |    90.74 |     100 |   98.46 |                   
  LoginForm.tsx    |     100 |    95.83 |     100 |     100 | 51                
  RegisterForm.tsx |   97.14 |    86.66 |     100 |   97.05 | 57                
 ...tures/bookings |   89.09 |    86.36 |   88.23 |   93.75 |                   
  ...kingsPage.tsx |   89.09 |    86.36 |   88.23 |   93.75 | 65,178-184        
 ...eatures/events |   53.21 |    51.56 |      50 |   58.06 |                   
  BookDialog.tsx   |      96 |    91.66 |     100 |      96 | 37                
  EventCard.tsx    |   83.33 |      100 |      50 |   83.33 | 61                
  EventsPage.tsx   |       0 |        0 |       0 |       0 | 15-102            
  FilterBar.tsx    |   93.84 |    88.09 |     100 |   93.75 | 52,81,89,99       
  filterParams.ts  |    4.54 |        0 |       0 |    6.25 | 8-36              
  types.ts         |       0 |        0 |       0 |       0 |                   
  useEvents.ts     |       0 |        0 |       0 |       0 | 16-51             
 src/lib           |     100 |      100 |     100 |     100 |                   
  eventStatus.ts   |     100 |      100 |     100 |     100 |                   
  format.ts        |     100 |      100 |     100 |     100 |                   
 src/types         |       0 |        0 |       0 |       0 |                   
  api.ts           |       0 |        0 |       0 |       0 |                   
-------------------|---------|----------|---------|---------|-------------------
```
