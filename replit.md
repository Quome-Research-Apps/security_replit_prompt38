# InvoiceFlow - Invoice & Billing Platform

## Overview
InvoiceFlow is a comprehensive invoice and billing platform designed for freelancers and small businesses. It enables users to create invoices, track payments, send reminders, and generate financial reports with multi-currency support.

## Tech Stack
- **Frontend**: React + TypeScript, Vite, TailwindCSS, Shadcn UI, TanStack Query, Wouter routing, Recharts
- **Backend**: Node.js, Express
- **PDF Generation**: PDFKit
- **Storage**: In-memory storage (MemStorage)

## Features
- **Client Management**: Store client details, billing addresses, payment terms, preferred currency
- **Invoice Creation**: Create itemized invoices with line items, taxes, and due dates
- **Payment Tracking**: Record payments, track outstanding balances
- **Recurring Invoices**: Set up recurring invoices on weekly, biweekly, monthly, quarterly, or yearly schedules
- **Payment Reminders**: Automated payment reminder system
- **Financial Reports**: Revenue tracking, outstanding amounts, client analytics, overdue invoice monitoring
- **PDF Generation**: Download professional invoice PDFs
- **Multi-Currency**: Support for USD, EUR, GBP, CAD, AUD, JPY, CHF, INR

## Project Structure

```
├── client/                    # Frontend React application
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   │   ├── ui/            # Shadcn UI components
│   │   │   ├── app-sidebar.tsx
│   │   │   └── theme-toggle.tsx
│   │   ├── pages/             # Page components
│   │   │   ├── dashboard.tsx
│   │   │   ├── clients.tsx
│   │   │   ├── invoices.tsx
│   │   │   ├── invoice-form.tsx
│   │   │   ├── invoice-view.tsx
│   │   │   ├── payments.tsx
│   │   │   ├── recurring.tsx
│   │   │   └── reports.tsx
│   │   ├── lib/               # Utilities
│   │   └── hooks/             # Custom hooks
├── server/                    # Backend Express application
│   ├── routes.ts              # API endpoints
│   ├── storage.ts             # In-memory storage
│   └── index.ts               # Server entry point
└── shared/                    # Shared types and schemas
    └── schema.ts              # Zod schemas and TypeScript types
```

## API Endpoints

### Dashboard
- `GET /api/dashboard/stats` - Dashboard statistics

### Clients
- `GET /api/clients` - List all clients
- `GET /api/clients/:id` - Get client by ID
- `POST /api/clients` - Create client
- `PATCH /api/clients/:id` - Update client
- `DELETE /api/clients/:id` - Delete client

### Invoices
- `GET /api/invoices` - List all invoices
- `GET /api/invoices/:id` - Get invoice with items and payments
- `POST /api/invoices` - Create invoice with items
- `PATCH /api/invoices/:id` - Update invoice
- `DELETE /api/invoices/:id` - Delete invoice
- `POST /api/invoices/:id/send` - Mark invoice as sent
- `GET /api/invoices/:id/pdf` - Download invoice PDF
- `POST /api/invoices/:id/reminder` - Send payment reminder

### Payments
- `GET /api/payments` - List all payments
- `POST /api/payments` - Record payment
- `DELETE /api/payments/:id` - Delete payment

### Recurring Invoices
- `GET /api/recurring` - List all recurring invoices
- `POST /api/recurring` - Create recurring invoice
- `PATCH /api/recurring/:id` - Update recurring invoice
- `DELETE /api/recurring/:id` - Delete recurring invoice

### Reports
- `GET /api/reports?period=all|year|quarter|month` - Generate financial reports

## Development

### Running the Application
```bash
npm run dev
```

The application runs on port 5000 with both frontend and backend served together.

### Design System
- **Primary Color**: Indigo/Blue (HSL 234 89% 63%)
- **Theme**: Light/Dark mode with toggle
- **Typography**: Inter font family
- **Components**: Shadcn UI with custom theming

## Recent Changes
- Initial implementation of Invoice & Billing Platform
- Client management with CRUD operations
- Invoice creation with line items and tax calculation
- Payment recording and tracking
- Recurring invoice templates
- Financial reports with charts and analytics
- PDF generation for invoices
- Multi-currency support
