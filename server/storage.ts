import {
  type User,
  type InsertUser,
  type Client,
  type InsertClient,
  type Invoice,
  type InsertInvoice,
  type InvoiceItem,
  type InsertInvoiceItem,
  type Payment,
  type InsertPayment,
  type RecurringInvoice,
  type InsertRecurringInvoice,
  type Reminder,
  type InsertReminder,
} from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Clients
  getClients(): Promise<Client[]>;
  getClient(id: string): Promise<Client | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: string, client: Partial<InsertClient>): Promise<Client | undefined>;
  deleteClient(id: string): Promise<boolean>;

  // Invoices
  getInvoices(): Promise<Invoice[]>;
  getInvoice(id: string): Promise<Invoice | undefined>;
  getInvoicesByClient(clientId: string): Promise<Invoice[]>;
  createInvoice(invoice: InsertInvoice): Promise<Invoice>;
  updateInvoice(id: string, invoice: Partial<InsertInvoice>): Promise<Invoice | undefined>;
  deleteInvoice(id: string): Promise<boolean>;

  // Invoice Items
  getInvoiceItems(invoiceId: string): Promise<InvoiceItem[]>;
  createInvoiceItem(item: InsertInvoiceItem): Promise<InvoiceItem>;
  deleteInvoiceItems(invoiceId: string): Promise<boolean>;

  // Payments
  getPayments(): Promise<Payment[]>;
  getPayment(id: string): Promise<Payment | undefined>;
  getPaymentsByInvoice(invoiceId: string): Promise<Payment[]>;
  createPayment(payment: InsertPayment): Promise<Payment>;
  deletePayment(id: string): Promise<boolean>;

  // Recurring Invoices
  getRecurringInvoices(): Promise<RecurringInvoice[]>;
  getRecurringInvoice(id: string): Promise<RecurringInvoice | undefined>;
  createRecurringInvoice(recurring: InsertRecurringInvoice): Promise<RecurringInvoice>;
  updateRecurringInvoice(id: string, recurring: Partial<InsertRecurringInvoice>): Promise<RecurringInvoice | undefined>;
  deleteRecurringInvoice(id: string): Promise<boolean>;

  // Reminders
  getReminders(): Promise<Reminder[]>;
  getRemindersByInvoice(invoiceId: string): Promise<Reminder[]>;
  createReminder(reminder: InsertReminder): Promise<Reminder>;
  updateReminder(id: string, reminder: Partial<InsertReminder>): Promise<Reminder | undefined>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private clients: Map<string, Client>;
  private invoices: Map<string, Invoice>;
  private invoiceItems: Map<string, InvoiceItem>;
  private payments: Map<string, Payment>;
  private recurringInvoices: Map<string, RecurringInvoice>;
  private reminders: Map<string, Reminder>;

  constructor() {
    this.users = new Map();
    this.clients = new Map();
    this.invoices = new Map();
    this.invoiceItems = new Map();
    this.payments = new Map();
    this.recurringInvoices = new Map();
    this.reminders = new Map();
  }

  // Users
  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  // Clients
  async getClients(): Promise<Client[]> {
    return Array.from(this.clients.values());
  }

  async getClient(id: string): Promise<Client | undefined> {
    return this.clients.get(id);
  }

  async createClient(insertClient: InsertClient): Promise<Client> {
    const id = randomUUID();
    const client: Client = { ...insertClient, id };
    this.clients.set(id, client);
    return client;
  }

  async updateClient(id: string, updates: Partial<InsertClient>): Promise<Client | undefined> {
    const client = this.clients.get(id);
    if (!client) return undefined;
    const updated = { ...client, ...updates };
    this.clients.set(id, updated);
    return updated;
  }

  async deleteClient(id: string): Promise<boolean> {
    // Delete associated invoices and their items/payments
    const invoices = await this.getInvoicesByClient(id);
    for (const invoice of invoices) {
      await this.deleteInvoice(invoice.id);
    }
    // Delete recurring invoices
    const recurring = Array.from(this.recurringInvoices.values()).filter(
      (r) => r.clientId === id
    );
    for (const r of recurring) {
      this.recurringInvoices.delete(r.id);
    }
    return this.clients.delete(id);
  }

  // Invoices
  async getInvoices(): Promise<Invoice[]> {
    return Array.from(this.invoices.values());
  }

  async getInvoice(id: string): Promise<Invoice | undefined> {
    return this.invoices.get(id);
  }

  async getInvoicesByClient(clientId: string): Promise<Invoice[]> {
    return Array.from(this.invoices.values()).filter(
      (invoice) => invoice.clientId === clientId
    );
  }

  async createInvoice(insertInvoice: InsertInvoice): Promise<Invoice> {
    const id = randomUUID();
    const invoice: Invoice = { ...insertInvoice, id };
    this.invoices.set(id, invoice);
    return invoice;
  }

  async updateInvoice(id: string, updates: Partial<InsertInvoice>): Promise<Invoice | undefined> {
    const invoice = this.invoices.get(id);
    if (!invoice) return undefined;
    const updated = { ...invoice, ...updates };
    this.invoices.set(id, updated);
    return updated;
  }

  async deleteInvoice(id: string): Promise<boolean> {
    // Delete associated items
    await this.deleteInvoiceItems(id);
    // Delete associated payments
    const payments = await this.getPaymentsByInvoice(id);
    for (const payment of payments) {
      this.payments.delete(payment.id);
    }
    // Delete reminders
    const reminders = await this.getRemindersByInvoice(id);
    for (const reminder of reminders) {
      this.reminders.delete(reminder.id);
    }
    return this.invoices.delete(id);
  }

  // Invoice Items
  async getInvoiceItems(invoiceId: string): Promise<InvoiceItem[]> {
    return Array.from(this.invoiceItems.values()).filter(
      (item) => item.invoiceId === invoiceId
    );
  }

  async createInvoiceItem(insertItem: InsertInvoiceItem): Promise<InvoiceItem> {
    const id = randomUUID();
    const item: InvoiceItem = { ...insertItem, id };
    this.invoiceItems.set(id, item);
    return item;
  }

  async deleteInvoiceItems(invoiceId: string): Promise<boolean> {
    const items = await this.getInvoiceItems(invoiceId);
    for (const item of items) {
      this.invoiceItems.delete(item.id);
    }
    return true;
  }

  // Payments
  async getPayments(): Promise<Payment[]> {
    return Array.from(this.payments.values());
  }

  async getPayment(id: string): Promise<Payment | undefined> {
    return this.payments.get(id);
  }

  async getPaymentsByInvoice(invoiceId: string): Promise<Payment[]> {
    return Array.from(this.payments.values()).filter(
      (payment) => payment.invoiceId === invoiceId
    );
  }

  async createPayment(insertPayment: InsertPayment): Promise<Payment> {
    const id = randomUUID();
    const payment: Payment = { ...insertPayment, id };
    this.payments.set(id, payment);
    return payment;
  }

  async deletePayment(id: string): Promise<boolean> {
    return this.payments.delete(id);
  }

  // Recurring Invoices
  async getRecurringInvoices(): Promise<RecurringInvoice[]> {
    return Array.from(this.recurringInvoices.values());
  }

  async getRecurringInvoice(id: string): Promise<RecurringInvoice | undefined> {
    return this.recurringInvoices.get(id);
  }

  async createRecurringInvoice(insertRecurring: InsertRecurringInvoice): Promise<RecurringInvoice> {
    const id = randomUUID();
    const recurring: RecurringInvoice = { ...insertRecurring, id };
    this.recurringInvoices.set(id, recurring);
    return recurring;
  }

  async updateRecurringInvoice(id: string, updates: Partial<InsertRecurringInvoice>): Promise<RecurringInvoice | undefined> {
    const recurring = this.recurringInvoices.get(id);
    if (!recurring) return undefined;
    const updated = { ...recurring, ...updates };
    this.recurringInvoices.set(id, updated);
    return updated;
  }

  async deleteRecurringInvoice(id: string): Promise<boolean> {
    return this.recurringInvoices.delete(id);
  }

  // Reminders
  async getReminders(): Promise<Reminder[]> {
    return Array.from(this.reminders.values());
  }

  async getRemindersByInvoice(invoiceId: string): Promise<Reminder[]> {
    return Array.from(this.reminders.values()).filter(
      (reminder) => reminder.invoiceId === invoiceId
    );
  }

  async createReminder(insertReminder: InsertReminder): Promise<Reminder> {
    const id = randomUUID();
    const reminder: Reminder = { ...insertReminder, id };
    this.reminders.set(id, reminder);
    return reminder;
  }

  async updateReminder(id: string, updates: Partial<InsertReminder>): Promise<Reminder | undefined> {
    const reminder = this.reminders.get(id);
    if (!reminder) return undefined;
    const updated = { ...reminder, ...updates };
    this.reminders.set(id, updated);
    return updated;
  }
}

export const storage = new MemStorage();
