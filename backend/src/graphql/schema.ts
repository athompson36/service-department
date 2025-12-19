/**
 * GraphQL Schema
 * Defines the GraphQL API schema for the Service Department Management System
 */

import { buildSchema } from 'graphql';

export const schema = buildSchema(`
  scalar Date
  scalar JSON

  type Query {
    # Jobs
    jobs(limit: Int, offset: Int, status: String): [Job!]!
    job(id: ID!): Job
    
    # Customers
    customers(limit: Int, offset: Int): [Customer!]!
    customer(id: ID!): Customer
    
    # Quotes
    quotes(limit: Int, offset: Int, status: String): [Quote!]!
    quote(id: ID!): Quote
    
    # Invoices
    invoices(limit: Int, offset: Int, status: String): [Invoice!]!
    invoice(id: ID!): Invoice
    
    # Employees
    employees(limit: Int, offset: Int): [Employee!]!
    employee(id: ID!): Employee
    
    # Parts/Materials
    parts(limit: Int, offset: Int, search: String): [Part!]!
    part(id: ID!): Part
    
    # Suppliers
    suppliers(limit: Int, offset: Int): [Supplier!]!
    supplier(id: ID!): Supplier
    
    # Scheduling
    scheduleItems(startDate: Date, endDate: Date): [ScheduleItem!]!
    
    # Dashboard Stats
    dashboardStats: DashboardStats!
  }

  type Mutation {
    # Jobs
    createJob(input: JobInput!): Job!
    updateJob(id: ID!, input: JobInput!): Job!
    deleteJob(id: ID!): Boolean!
    
    # Customers
    createCustomer(input: CustomerInput!): Customer!
    updateCustomer(id: ID!, input: CustomerInput!): Customer!
    deleteCustomer(id: ID!): Boolean!
    
    # Quotes
    createQuote(input: QuoteInput!): Quote!
    approveQuote(id: ID!): Quote!
    rejectQuote(id: ID!): Quote!
    
    # Invoices
    createInvoice(input: InvoiceInput!): Invoice!
    markInvoicePaid(id: ID!, amount: Float!): Invoice!
    
    # Employees
    createEmployee(input: EmployeeInput!): Employee!
    updateEmployee(id: ID!, input: EmployeeInput!): Employee!
    
    # Parts
    createPart(input: PartInput!): Part!
    updatePart(id: ID!, input: PartInput!): Part!
  }

  type Subscription {
    jobUpdated(jobId: ID): Job!
    invoiceUpdated(invoiceId: ID): Invoice!
    quoteUpdated(quoteId: ID): Quote!
  }

  # Types
  type Job {
    id: ID!
    jobNumber: String
    customerId: ID!
    customer: Customer
    status: String!
    jobSiteAddressLine1: String!
    city: String!
    state: String!
    postalCode: String!
    scheduledFor: Date
    createdAt: Date!
    updatedAt: Date!
    notes: String
    quotes: [Quote!]!
    invoices: [Invoice!]!
  }

  type Customer {
    id: ID!
    name: String!
    phone: String
    primaryEmail: String
    addressLine1: String
    city: String
    state: String
    postalCode: String
    createdAt: Date!
    updatedAt: Date!
    jobs: [Job!]!
  }

  type Quote {
    id: ID!
    quoteNumber: String
    jobId: ID!
    job: Job
    status: String!
    total: Float!
    expiresAt: Date
    createdAt: Date!
    updatedAt: Date!
  }

  type Invoice {
    id: ID!
    invoiceNumber: String
    jobId: ID!
    job: Job
    status: String!
    total: Float!
    paidAmount: Float
    dueDate: Date
    paidAt: Date
    createdAt: Date!
    updatedAt: Date!
  }

  type Employee {
    id: ID!
    name: String!
    email: String
    phone: String
    role: String!
    hourlyRate: Float
    createdAt: Date!
    updatedAt: Date!
  }

  type Part {
    id: ID!
    name: String!
    description: String
    cost: Float!
    price: Float!
    category: String
    unit: String
    createdAt: Date!
    updatedAt: Date!
  }

  type Supplier {
    id: ID!
    name: String!
    contactName: String
    email: String
    phone: String
    address: String
    createdAt: Date!
    updatedAt: Date!
  }

  type ScheduleItem {
    id: ID!
    jobId: ID!
    job: Job
    scheduledFor: Date!
    scheduledDuration: Int
    employeeId: ID
    employee: Employee
  }

  type DashboardStats {
    totalJobs: Int!
    activeJobs: Int!
    totalCustomers: Int!
    totalRevenue: Float!
    pendingInvoices: Int!
    totalEmployees: Int!
  }

  # Input Types
  input JobInput {
    customerId: ID!
    jobSiteAddressLine1: String!
    city: String!
    state: String!
    postalCode: String!
    status: String
    scheduledFor: Date
    notes: String
  }

  input CustomerInput {
    name: String!
    phone: String
    primaryEmail: String
    addressLine1: String
    city: String
    state: String
    postalCode: String
  }

  input QuoteInput {
    jobId: ID!
    total: Float!
    expiresAt: Date
  }

  input InvoiceInput {
    jobId: ID!
    total: Float!
    dueDate: Date
  }

  input EmployeeInput {
    name: String!
    email: String
    phone: String
    role: String!
    hourlyRate: Float
  }

  input PartInput {
    name: String!
    description: String
    cost: Float!
    price: Float!
    category: String
    unit: String
  }
`);

