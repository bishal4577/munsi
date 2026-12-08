# Munsi — System Architecture

## Overview

Munsi is a modular monolithic personal finance management platform serving Web, Android, and iOS clients from a single REST API and PostgreSQL database.

## High-Level Components

1. **Web Client (`frontend/web`)**: React 19 + Vite SPA communicating over HTTPS with HttpOnly cookie authentication + CSRF protection.
2. **Mobile Client (`frontend/mobile`)**: React Native + Expo application for Android & iOS communicating via Bearer JWT + refresh tokens stored in `expo-secure-store`.
3. **Backend API (`backend`)**: Node.js + Express modular monolith structured as:
   `Routes -> Middlewares -> Controllers -> Services -> Repositories -> PostgreSQL`.
4. **Database**: PostgreSQL with UUID primary keys, `NUMERIC(14,2)` monetary columns, foreign key constraints, and transactional integrity.

## Financial Calculation Invariants

- `Available Balance = Opening Balance + Total Income - Total Expenses - Outstanding Money Lent + Outstanding Money Borrowed`
- `Outstanding Money Lent = Total Money Lent - Lending Repayments Received`
- `Outstanding Money Borrowed = Total Money Borrowed - Borrowing Repayments Made`
- `Net Financial Position = Available Balance + Outstanding Money Lent - Outstanding Money Borrowed`
