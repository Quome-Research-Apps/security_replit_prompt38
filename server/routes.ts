import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import PDFDocument from "pdfkit";
import {
  insertClientSchema,
  insertInvoiceSchema,
  insertInvoiceItemSchema,
  insertPaymentSchema,
  insertRecurringInvoiceSchema,
  currencies,
} from "@shared/schema";

function formatCurrency(amount: number, currency: string = "USD"): string {
  const currencyInfo = currencies.find((c) => c.code === currency);
  const symbol = currencyInfo?.symbol || "$";
  return `${symbol}${amount.toFixed(2)}`;
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function isOverdue(dueDate: string): boolean {
  return new Date(dueDate) < new Date();
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Dashboard stats
  app.get("/api/dashboard/stats", async (req, res) => {
    try {
      const invoices = await storage.getInvoices();
      const clients = await storage.getClients();
      const payments = await storage.getPayments();

      let totalRevenue = 0;
      let pendingAmount = 0;
      let overdueAmount = 0;

      for (const invoice of invoices) {
        totalRevenue += invoice.paidAmount || 0;
        const outstanding = invoice.total - (invoice.paidAmount || 0);
        if (outstanding > 0) {
          if (invoice.status === "overdue" || (invoice.status === "sent" && isOverdue(invoice.dueDate))) {
            overdueAmount += outstanding;
          } else if (invoice.status !== "paid" && invoice.status !== "cancelled") {
            pendingAmount += outstanding;
          }
        }
      }

      const recentInvoices = invoices
        .sort((a, b) => new Date(b.issueDate).getTime() - new Date(a.issueDate).getTime())
        .slice(0, 5);

      const invoicesWithClients = await Promise.all(
        recentInvoices.map(async (invoice) => ({
          ...invoice,
          client: await storage.getClient(invoice.clientId),
        }))
      );

      const recentPayments = payments
        .sort((a, b) => new Date(b.paymentDate).getTime() - new Date(a.paymentDate).getTime())
        .slice(0, 5);

      const paymentsWithInvoices = await Promise.all(
        recentPayments.map(async (payment) => ({
          ...payment,
          invoice: await storage.getInvoice(payment.invoiceId),
        }))
      );

      res.json({
        totalRevenue,
        pendingAmount,
        overdueAmount,
        clientCount: clients.length,
        invoiceCount: invoices.length,
        recentInvoices: invoicesWithClients,
        recentPayments: paymentsWithInvoices,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch dashboard stats" });
    }
  });

  // Clients
  app.get("/api/clients", async (req, res) => {
    try {
      const clients = await storage.getClients();
      res.json(clients);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch clients" });
    }
  });

  app.get("/api/clients/:id", async (req, res) => {
    try {
      const client = await storage.getClient(req.params.id);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch client" });
    }
  });

  app.post("/api/clients", async (req, res) => {
    try {
      const parsed = insertClientSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const client = await storage.createClient(parsed.data);
      res.status(201).json(client);
    } catch (error) {
      res.status(500).json({ error: "Failed to create client" });
    }
  });

  app.patch("/api/clients/:id", async (req, res) => {
    try {
      const parsed = insertClientSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const client = await storage.updateClient(req.params.id, parsed.data);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }
      res.json(client);
    } catch (error) {
      res.status(500).json({ error: "Failed to update client" });
    }
  });

  app.delete("/api/clients/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteClient(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Client not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete client" });
    }
  });

  // Invoices
  app.get("/api/invoices", async (req, res) => {
    try {
      const invoices = await storage.getInvoices();
      const invoicesWithClients = await Promise.all(
        invoices.map(async (invoice) => ({
          ...invoice,
          client: await storage.getClient(invoice.clientId),
        }))
      );
      res.json(invoicesWithClients);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch invoices" });
    }
  });

  app.get("/api/invoices/:id", async (req, res) => {
    try {
      const invoice = await storage.getInvoice(req.params.id);
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      const client = await storage.getClient(invoice.clientId);
      const items = await storage.getInvoiceItems(invoice.id);
      const payments = await storage.getPaymentsByInvoice(invoice.id);
      res.json({ ...invoice, client, items, payments });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch invoice" });
    }
  });

  app.post("/api/invoices", async (req, res) => {
    try {
      const { invoice: invoiceData, items } = req.body;
      const parsed = insertInvoiceSchema.safeParse(invoiceData);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const invoice = await storage.createInvoice(parsed.data);

      // Create invoice items
      for (const item of items) {
        await storage.createInvoiceItem({
          ...item,
          invoiceId: invoice.id,
        });
      }

      res.status(201).json(invoice);
    } catch (error) {
      res.status(500).json({ error: "Failed to create invoice" });
    }
  });

  app.patch("/api/invoices/:id", async (req, res) => {
    try {
      const { invoice: invoiceData, items } = req.body;

      // If full update with items
      if (invoiceData && items) {
        const invoice = await storage.updateInvoice(req.params.id, invoiceData);
        if (!invoice) {
          return res.status(404).json({ error: "Invoice not found" });
        }

        // Delete old items and create new ones
        await storage.deleteInvoiceItems(req.params.id);
        for (const item of items) {
          await storage.createInvoiceItem({
            ...item,
            invoiceId: invoice.id,
          });
        }

        res.json(invoice);
      } else {
        // Simple status update
        const invoice = await storage.updateInvoice(req.params.id, req.body);
        if (!invoice) {
          return res.status(404).json({ error: "Invoice not found" });
        }
        res.json(invoice);
      }
    } catch (error) {
      res.status(500).json({ error: "Failed to update invoice" });
    }
  });

  app.delete("/api/invoices/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteInvoice(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Invoice not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete invoice" });
    }
  });

  // Send invoice (mark as sent)
  app.post("/api/invoices/:id/send", async (req, res) => {
    try {
      const invoice = await storage.getInvoice(req.params.id);
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      const client = await storage.getClient(invoice.clientId);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      // Update invoice status to sent
      const updated = await storage.updateInvoice(req.params.id, { status: "sent" });

      // Create payment reminder for due date
      const reminderDate = invoice.dueDate;
      await storage.createReminder({
        invoiceId: invoice.id,
        scheduledDate: reminderDate,
        status: "pending",
        sentAt: null,
      });

      res.json({ message: "Invoice sent successfully", invoice: updated });
    } catch (error) {
      res.status(500).json({ error: "Failed to send invoice" });
    }
  });

  // Generate PDF
  app.get("/api/invoices/:id/pdf", async (req, res) => {
    try {
      const invoice = await storage.getInvoice(req.params.id);
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      const client = await storage.getClient(invoice.clientId);
      const items = await storage.getInvoiceItems(invoice.id);

      const doc = new PDFDocument({ margin: 50 });

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=invoice-${invoice.invoiceNumber}.pdf`
      );

      doc.pipe(res);

      // Header
      doc.fontSize(24).text("INVOICE", 50, 50);
      doc.fontSize(10).text(invoice.invoiceNumber, 50, 80);

      // Status
      const statusColors: Record<string, string> = {
        draft: "#6B7280",
        sent: "#3B82F6",
        paid: "#10B981",
        overdue: "#EF4444",
        cancelled: "#F59E0B",
      };
      doc.fillColor(statusColors[invoice.status] || "#6B7280");
      doc.fontSize(12).text(invoice.status.toUpperCase(), 450, 50, { align: "right" });
      doc.fillColor("#000000");

      // Dates
      doc.fontSize(10);
      doc.text(`Issue Date: ${formatDate(invoice.issueDate)}`, 450, 70, { align: "right" });
      doc.text(`Due Date: ${formatDate(invoice.dueDate)}`, 450, 85, { align: "right" });

      // Bill To
      doc.fontSize(12).text("Bill To:", 50, 130);
      doc.fontSize(10);
      if (client) {
        doc.text(client.name, 50, 150);
        if (client.company) doc.text(client.company, 50, 165);
        if (client.email) doc.text(client.email, 50, 180);
        if (client.address) doc.text(client.address, 50, 195);
        const location = [client.city, client.state, client.zipCode].filter(Boolean).join(", ");
        if (location) doc.text(location, 50, 210);
        if (client.country) doc.text(client.country, 50, 225);
      }

      // Items table
      const tableTop = 270;
      doc.fontSize(10);
      doc.text("Description", 50, tableTop);
      doc.text("Qty", 300, tableTop);
      doc.text("Unit Price", 370, tableTop);
      doc.text("Total", 450, tableTop, { align: "right" });

      doc.moveTo(50, tableTop + 15).lineTo(545, tableTop + 15).stroke();

      let yPosition = tableTop + 25;
      for (const item of items) {
        doc.text(item.description, 50, yPosition, { width: 240 });
        doc.text(item.quantity.toString(), 300, yPosition);
        doc.text(formatCurrency(item.unitPrice, invoice.currency || "USD"), 370, yPosition);
        doc.text(formatCurrency(item.total, invoice.currency || "USD"), 450, yPosition, { align: "right" });
        yPosition += 20;
      }

      // Totals
      yPosition += 20;
      doc.moveTo(350, yPosition).lineTo(545, yPosition).stroke();
      yPosition += 10;

      doc.text("Subtotal:", 350, yPosition);
      doc.text(formatCurrency(invoice.subtotal, invoice.currency || "USD"), 450, yPosition, { align: "right" });
      yPosition += 20;

      if (invoice.taxRate && invoice.taxRate > 0) {
        doc.text(`Tax (${invoice.taxRate}%):`, 350, yPosition);
        doc.text(formatCurrency(invoice.taxAmount || 0, invoice.currency || "USD"), 450, yPosition, { align: "right" });
        yPosition += 20;
      }

      doc.fontSize(12).font("Helvetica-Bold");
      doc.text("Total:", 350, yPosition);
      doc.text(formatCurrency(invoice.total, invoice.currency || "USD"), 450, yPosition, { align: "right" });
      doc.font("Helvetica");

      // Paid amount
      if (invoice.paidAmount && invoice.paidAmount > 0) {
        yPosition += 20;
        doc.fontSize(10);
        doc.fillColor("#10B981");
        doc.text("Paid:", 350, yPosition);
        doc.text(formatCurrency(invoice.paidAmount, invoice.currency || "USD"), 450, yPosition, { align: "right" });
        doc.fillColor("#000000");

        const outstanding = invoice.total - invoice.paidAmount;
        if (outstanding > 0) {
          yPosition += 20;
          doc.text("Balance Due:", 350, yPosition);
          doc.text(formatCurrency(outstanding, invoice.currency || "USD"), 450, yPosition, { align: "right" });
        }
      }

      // Notes
      if (invoice.notes) {
        yPosition += 40;
        doc.fontSize(10);
        doc.text("Notes:", 50, yPosition);
        doc.text(invoice.notes, 50, yPosition + 15, { width: 495 });
      }

      // Footer
      doc.fontSize(8).fillColor("#6B7280");
      doc.text("Generated by InvoiceFlow", 50, 750, { align: "center" });

      doc.end();
    } catch (error) {
      res.status(500).json({ error: "Failed to generate PDF" });
    }
  });

  // Payments
  app.get("/api/payments", async (req, res) => {
    try {
      const payments = await storage.getPayments();
      const paymentsWithInvoices = await Promise.all(
        payments.map(async (payment) => ({
          ...payment,
          invoice: await storage.getInvoice(payment.invoiceId),
        }))
      );
      res.json(paymentsWithInvoices);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch payments" });
    }
  });

  app.post("/api/payments", async (req, res) => {
    try {
      const parsed = insertPaymentSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }

      const payment = await storage.createPayment(parsed.data);

      // Update invoice paid amount
      const invoice = await storage.getInvoice(parsed.data.invoiceId);
      if (invoice) {
        const newPaidAmount = (invoice.paidAmount || 0) + parsed.data.amount;
        const newStatus = newPaidAmount >= invoice.total ? "paid" : invoice.status;
        await storage.updateInvoice(invoice.id, {
          paidAmount: newPaidAmount,
          status: newStatus,
        });
      }

      res.status(201).json(payment);
    } catch (error) {
      res.status(500).json({ error: "Failed to create payment" });
    }
  });

  app.delete("/api/payments/:id", async (req, res) => {
    try {
      const payment = await storage.getPayment(req.params.id);
      if (!payment) {
        return res.status(404).json({ error: "Payment not found" });
      }

      // Update invoice paid amount
      const invoice = await storage.getInvoice(payment.invoiceId);
      if (invoice) {
        const newPaidAmount = Math.max(0, (invoice.paidAmount || 0) - payment.amount);
        const newStatus = newPaidAmount >= invoice.total ? "paid" : "sent";
        await storage.updateInvoice(invoice.id, {
          paidAmount: newPaidAmount,
          status: newStatus,
        });
      }

      await storage.deletePayment(req.params.id);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete payment" });
    }
  });

  // Recurring Invoices
  app.get("/api/recurring", async (req, res) => {
    try {
      const recurring = await storage.getRecurringInvoices();
      const recurringWithClients = await Promise.all(
        recurring.map(async (r) => ({
          ...r,
          client: await storage.getClient(r.clientId),
        }))
      );
      res.json(recurringWithClients);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch recurring invoices" });
    }
  });

  app.post("/api/recurring", async (req, res) => {
    try {
      const parsed = insertRecurringInvoiceSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const recurring = await storage.createRecurringInvoice(parsed.data);
      res.status(201).json(recurring);
    } catch (error) {
      res.status(500).json({ error: "Failed to create recurring invoice" });
    }
  });

  app.patch("/api/recurring/:id", async (req, res) => {
    try {
      const parsed = insertRecurringInvoiceSchema.partial().safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: parsed.error.message });
      }
      const recurring = await storage.updateRecurringInvoice(req.params.id, parsed.data);
      if (!recurring) {
        return res.status(404).json({ error: "Recurring invoice not found" });
      }
      res.json(recurring);
    } catch (error) {
      res.status(500).json({ error: "Failed to update recurring invoice" });
    }
  });

  app.delete("/api/recurring/:id", async (req, res) => {
    try {
      const deleted = await storage.deleteRecurringInvoice(req.params.id);
      if (!deleted) {
        return res.status(404).json({ error: "Recurring invoice not found" });
      }
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ error: "Failed to delete recurring invoice" });
    }
  });

  // Reports
  app.get("/api/reports", async (req, res) => {
    try {
      const { period } = req.query;
      const invoices = await storage.getInvoices();
      const clients = await storage.getClients();
      const payments = await storage.getPayments();

      let filteredInvoices = invoices;
      const now = new Date();

      // Filter by period
      if (period === "month") {
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        filteredInvoices = invoices.filter(
          (i) => new Date(i.issueDate) >= startOfMonth
        );
      } else if (period === "quarter") {
        const quarter = Math.floor(now.getMonth() / 3);
        const startOfQuarter = new Date(now.getFullYear(), quarter * 3, 1);
        filteredInvoices = invoices.filter(
          (i) => new Date(i.issueDate) >= startOfQuarter
        );
      } else if (period === "year") {
        const startOfYear = new Date(now.getFullYear(), 0, 1);
        filteredInvoices = invoices.filter(
          (i) => new Date(i.issueDate) >= startOfYear
        );
      }

      let totalRevenue = 0;
      let totalPaid = 0;
      let totalOutstanding = 0;
      let totalOverdue = 0;
      let paidCount = 0;

      for (const invoice of filteredInvoices) {
        totalRevenue += invoice.total;
        totalPaid += invoice.paidAmount || 0;
        const outstanding = invoice.total - (invoice.paidAmount || 0);

        if (outstanding > 0) {
          totalOutstanding += outstanding;
          if (isOverdue(invoice.dueDate) && invoice.status !== "paid") {
            totalOverdue += outstanding;
          }
        }

        if (invoice.status === "paid") {
          paidCount++;
        }
      }

      // Revenue by month
      const revenueByMonth: Record<string, { revenue: number; count: number }> = {};
      for (const invoice of filteredInvoices) {
        const date = new Date(invoice.issueDate);
        const monthKey = date.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
        if (!revenueByMonth[monthKey]) {
          revenueByMonth[monthKey] = { revenue: 0, count: 0 };
        }
        revenueByMonth[monthKey].revenue += invoice.total;
        revenueByMonth[monthKey].count++;
      }

      const revenueByMonthArray = Object.entries(revenueByMonth).map(([month, data]) => ({
        month,
        revenue: data.revenue,
        count: data.count,
      }));

      // Revenue by client
      const revenueByClient: Record<string, { total: number; paidAmount: number; count: number }> = {};
      for (const invoice of filteredInvoices) {
        if (!revenueByClient[invoice.clientId]) {
          revenueByClient[invoice.clientId] = { total: 0, paidAmount: 0, count: 0 };
        }
        revenueByClient[invoice.clientId].total += invoice.total;
        revenueByClient[invoice.clientId].paidAmount += invoice.paidAmount || 0;
        revenueByClient[invoice.clientId].count++;
      }

      const topClients = await Promise.all(
        Object.entries(revenueByClient)
          .sort(([, a], [, b]) => b.total - a.total)
          .slice(0, 10)
          .map(async ([clientId, data]) => {
            const client = await storage.getClient(clientId);
            return {
              clientId,
              clientName: client?.name || "Unknown",
              total: data.total,
              paidAmount: data.paidAmount,
              count: data.count,
            };
          })
      );

      // Status breakdown
      const statusCounts: Record<string, { count: number; total: number }> = {};
      for (const invoice of filteredInvoices) {
        if (!statusCounts[invoice.status]) {
          statusCounts[invoice.status] = { count: 0, total: 0 };
        }
        statusCounts[invoice.status].count++;
        statusCounts[invoice.status].total += invoice.total;
      }

      const statusBreakdown = Object.entries(statusCounts).map(([status, data]) => ({
        status,
        count: data.count,
        total: data.total,
      }));

      // Overdue invoices
      const overdueInvoices = await Promise.all(
        filteredInvoices
          .filter(
            (i) =>
              isOverdue(i.dueDate) &&
              i.status !== "paid" &&
              i.status !== "cancelled" &&
              i.total - (i.paidAmount || 0) > 0
          )
          .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
          .map(async (invoice) => ({
            ...invoice,
            client: await storage.getClient(invoice.clientId),
          }))
      );

      res.json({
        totalRevenue,
        totalPaid,
        totalOutstanding,
        totalOverdue,
        invoiceCount: filteredInvoices.length,
        paidCount,
        clientCount: new Set(filteredInvoices.map((i) => i.clientId)).size,
        revenueByMonth: revenueByMonthArray,
        revenueByClient: topClients,
        statusBreakdown,
        topClients,
        overdueInvoices,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to generate reports" });
    }
  });

  // Send reminder email (placeholder - would need SMTP configuration)
  app.post("/api/invoices/:id/reminder", async (req, res) => {
    try {
      const invoice = await storage.getInvoice(req.params.id);
      if (!invoice) {
        return res.status(404).json({ error: "Invoice not found" });
      }

      const client = await storage.getClient(invoice.clientId);
      if (!client) {
        return res.status(404).json({ error: "Client not found" });
      }

      // In a real implementation, this would send an email
      // For now, we'll just mark the reminder as sent
      const reminders = await storage.getRemindersByInvoice(invoice.id);
      for (const reminder of reminders) {
        if (reminder.status === "pending") {
          await storage.updateReminder(reminder.id, {
            status: "sent",
            sentAt: new Date().toISOString(),
          });
        }
      }

      res.json({
        message: `Reminder would be sent to ${client.email}`,
        invoice: invoice.invoiceNumber,
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to send reminder" });
    }
  });

  return httpServer;
}
