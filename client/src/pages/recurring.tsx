import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Plus,
  Search,
  MoreHorizontal,
  Pencil,
  Trash2,
  RefreshCw,
  Calendar,
  Play,
  Pause,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { formatDate, formatDateInput, formatCurrency } from "@/lib/utils";
import {
  currencies,
  recurringFrequencies,
  type Client,
  type RecurringInvoice,
  type InsertRecurringInvoice,
} from "@shared/schema";

interface RecurringItem {
  description: string;
  quantity: number;
  unitPrice: number;
}

const frequencyLabels: Record<string, string> = {
  weekly: "Weekly",
  biweekly: "Bi-weekly",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
};

function RecurringForm({
  recurring,
  clients,
  onSubmit,
  onCancel,
  isSubmitting,
}: {
  recurring?: RecurringInvoice;
  clients: Client[];
  onSubmit: (data: InsertRecurringInvoice) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}) {
  const [clientId, setClientId] = useState(recurring?.clientId || "");
  const [templateName, setTemplateName] = useState(recurring?.templateName || "");
  const [frequency, setFrequency] = useState(recurring?.frequency || "monthly");
  const [nextDate, setNextDate] = useState(recurring?.nextDate || formatDateInput(new Date()));
  const [isActive, setIsActive] = useState(recurring?.isActive ?? true);
  const [taxRate, setTaxRate] = useState(recurring?.taxRate || 0);
  const [notes, setNotes] = useState(recurring?.notes || "");
  const [currency, setCurrency] = useState(recurring?.currency || "USD");
  const [items, setItems] = useState<RecurringItem[]>(() => {
    if (recurring?.items) {
      try {
        return JSON.parse(recurring.items);
      } catch {
        return [{ description: "", quantity: 1, unitPrice: 0 }];
      }
    }
    return [{ description: "", quantity: 1, unitPrice: 0 }];
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      clientId,
      templateName,
      frequency,
      nextDate,
      isActive,
      items: JSON.stringify(items.filter((i) => i.description)),
      taxRate,
      notes,
      currency,
    });
  };

  const updateItem = (index: number, field: keyof RecurringItem, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
  };

  const addItem = () => {
    setItems([...items, { description: "", quantity: 1, unitPrice: 0 }]);
  };

  const removeItem = (index: number) => {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    }
  };

  const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  const taxAmount = subtotal * (taxRate / 100);
  const total = subtotal + taxAmount;

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-h-[70vh] overflow-y-auto pr-2">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="templateName">Template Name *</Label>
          <Input
            id="templateName"
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
            placeholder="Monthly Retainer"
            required
            data-testid="input-recurring-name"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="client">Client *</Label>
          <Select value={clientId} onValueChange={setClientId}>
            <SelectTrigger data-testid="select-recurring-client">
              <SelectValue placeholder="Select a client" />
            </SelectTrigger>
            <SelectContent>
              {clients?.map((client) => (
                <SelectItem key={client.id} value={client.id}>
                  {client.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="frequency">Frequency</Label>
          <Select value={frequency} onValueChange={setFrequency}>
            <SelectTrigger data-testid="select-recurring-frequency">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {recurringFrequencies.map((freq) => (
                <SelectItem key={freq} value={freq}>
                  {frequencyLabels[freq]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="nextDate">Next Invoice Date</Label>
          <Input
            id="nextDate"
            type="date"
            value={nextDate}
            onChange={(e) => setNextDate(e.target.value)}
            data-testid="input-recurring-next-date"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="currency">Currency</Label>
          <Select value={currency} onValueChange={setCurrency}>
            <SelectTrigger data-testid="select-recurring-currency">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {currencies.map((curr) => (
                <SelectItem key={curr.code} value={curr.code}>
                  {curr.symbol} {curr.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Line Items</Label>
          <Button type="button" variant="outline" size="sm" onClick={addItem}>
            <Plus className="h-4 w-4 mr-1" />
            Add
          </Button>
        </div>
        {items.map((item, index) => (
          <div key={index} className="grid gap-2 sm:grid-cols-4 items-end">
            <div className="sm:col-span-2">
              <Input
                value={item.description}
                onChange={(e) => updateItem(index, "description", e.target.value)}
                placeholder="Description"
                data-testid={`input-recurring-item-${index}`}
              />
            </div>
            <Input
              type="number"
              value={item.quantity}
              onChange={(e) => updateItem(index, "quantity", parseFloat(e.target.value) || 0)}
              placeholder="Qty"
              min={0}
            />
            <div className="flex gap-2">
              <Input
                type="number"
                value={item.unitPrice}
                onChange={(e) => updateItem(index, "unitPrice", parseFloat(e.target.value) || 0)}
                placeholder="Price"
                min={0}
                step={0.01}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => removeItem(index)}
                disabled={items.length === 1}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Label htmlFor="taxRate">Tax Rate (%)</Label>
          <Input
            id="taxRate"
            type="number"
            value={taxRate}
            onChange={(e) => setTaxRate(parseFloat(e.target.value) || 0)}
            className="w-20"
            min={0}
            max={100}
            step={0.1}
          />
        </div>
        <div className="flex-1 text-right text-sm text-muted-foreground">
          Total per invoice: <span className="font-semibold text-foreground">{formatCurrency(total, currency as any)}</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Switch
          id="isActive"
          checked={isActive}
          onCheckedChange={setIsActive}
        />
        <Label htmlFor="isActive">Active</Label>
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes">Notes</Label>
        <Textarea
          id="notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes to include on invoices..."
          rows={2}
        />
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting || !clientId || !templateName} data-testid="button-save-recurring">
          {isSubmitting ? "Saving..." : recurring ? "Update" : "Create"}
        </Button>
      </DialogFooter>
    </form>
  );
}

export default function RecurringPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [editingRecurring, setEditingRecurring] = useState<RecurringInvoice | null>(null);
  const [deletingRecurring, setDeletingRecurring] = useState<RecurringInvoice | null>(null);
  const { toast } = useToast();

  const { data: recurring, isLoading } = useQuery<(RecurringInvoice & { client?: Client })[]>({
    queryKey: ["/api/recurring"],
  });

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const createMutation = useMutation({
    mutationFn: (data: InsertRecurringInvoice) => apiRequest("POST", "/api/recurring", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring"] });
      setIsAddDialogOpen(false);
      toast({ title: "Recurring invoice created" });
    },
    onError: () => {
      toast({ title: "Failed to create recurring invoice", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: InsertRecurringInvoice }) =>
      apiRequest("PATCH", `/api/recurring/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring"] });
      setEditingRecurring(null);
      toast({ title: "Recurring invoice updated" });
    },
    onError: () => {
      toast({ title: "Failed to update recurring invoice", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/recurring/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring"] });
      setDeletingRecurring(null);
      toast({ title: "Recurring invoice deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete recurring invoice", variant: "destructive" });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      apiRequest("PATCH", `/api/recurring/${id}`, { isActive }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/recurring"] });
      toast({ title: "Status updated" });
    },
  });

  const filteredRecurring = recurring?.filter(
    (r) =>
      r.templateName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.client?.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-9 w-40" />
        </div>
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-recurring-title">Recurring Invoices</h1>
          <p className="text-muted-foreground">
            Set up automated recurring invoices
          </p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-add-recurring">
              <Plus className="h-4 w-4 mr-2" />
              Create Recurring
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Create Recurring Invoice</DialogTitle>
            </DialogHeader>
            <RecurringForm
              clients={clients || []}
              onSubmit={(data) => createMutation.mutate(data)}
              onCancel={() => setIsAddDialogOpen(false)}
              isSubmitting={createMutation.isPending}
            />
          </DialogContent>
        </Dialog>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search recurring invoices..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
          data-testid="input-search-recurring"
        />
      </div>

      {filteredRecurring && filteredRecurring.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredRecurring.map((r) => {
            let items: RecurringItem[] = [];
            try {
              items = JSON.parse(r.items);
            } catch {}
            const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
            const total = subtotal * (1 + (r.taxRate || 0) / 100);

            return (
              <Card key={r.id} className="hover-elevate" data-testid={`card-recurring-${r.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold truncate" data-testid={`text-recurring-name-${r.id}`}>
                          {r.templateName}
                        </h3>
                        {r.isActive ? (
                          <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400">
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Paused</Badge>
                        )}
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {r.client?.name}
                      </p>
                    </div>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" data-testid={`button-recurring-menu-${r.id}`}>
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onClick={() => toggleMutation.mutate({ id: r.id, isActive: !r.isActive })}
                        >
                          {r.isActive ? (
                            <>
                              <Pause className="h-4 w-4 mr-2" />
                              Pause
                            </>
                          ) : (
                            <>
                              <Play className="h-4 w-4 mr-2" />
                              Activate
                            </>
                          )}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setEditingRecurring(r)}>
                          <Pencil className="h-4 w-4 mr-2" />
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setDeletingRecurring(r)}
                          className="text-destructive"
                        >
                          <Trash2 className="h-4 w-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  <div className="mt-4 space-y-2">
                    <div className="flex items-center gap-2 text-sm">
                      <RefreshCw className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>{frequencyLabels[r.frequency]}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                      <span>Next: {formatDate(r.nextDate)}</span>
                    </div>
                  </div>

                  <div className="mt-4 pt-4 border-t flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Amount</span>
                    <span className="font-semibold">
                      {formatCurrency(total, r.currency as any)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <RefreshCw className="h-12 w-12 text-muted-foreground/50 mb-4" />
            <h3 className="font-semibold text-lg mb-1">No recurring invoices</h3>
            <p className="text-muted-foreground text-center mb-4">
              {searchQuery
                ? "No recurring invoices match your search."
                : "Set up recurring invoices for regular billing."}
            </p>
            {!searchQuery && (
              <Button onClick={() => setIsAddDialogOpen(true)} data-testid="button-create-first-recurring">
                <Plus className="h-4 w-4 mr-2" />
                Create Recurring Invoice
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={!!editingRecurring} onOpenChange={() => setEditingRecurring(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Recurring Invoice</DialogTitle>
          </DialogHeader>
          {editingRecurring && (
            <RecurringForm
              recurring={editingRecurring}
              clients={clients || []}
              onSubmit={(data) => updateMutation.mutate({ id: editingRecurring.id, data })}
              onCancel={() => setEditingRecurring(null)}
              isSubmitting={updateMutation.isPending}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingRecurring} onOpenChange={() => setDeletingRecurring(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Recurring Invoice</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingRecurring?.templateName}"? This action cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingRecurring && deleteMutation.mutate(deletingRecurring.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
