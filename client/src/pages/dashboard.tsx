import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Eye,
  Copy,
  FileText,
  CheckSquare,
  Receipt,
  TrendingUp,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import type { Budget, Invoice, Campaign, Client, Authorization } from "@shared/schema";

// ─── helpers ────────────────────────────────────────────────────────────────

function formatBRL(value: number | string | null | undefined): string {
  const num = typeof value === "string" ? parseFloat(value) : (value ?? 0);
  if (isNaN(num)) return "0,00";
  return num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(raw: string | Date | null | undefined): string {
  if (!raw) return "—";
  const str = typeof raw === "string" ? raw : raw.toISOString();
  const parts = str.split("T")[0].split("-");
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function daysSince(raw: string | Date | null | undefined): number {
  if (!raw) return 0;
  const d = new Date(raw);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  d.setHours(0, 0, 0, 0);
  return Math.floor((now.getTime() - d.getTime()) / 86_400_000);
}

function isTomorrow(raw: string | Date | null | undefined): boolean {
  if (!raw) return false;
  const pub = new Date(raw);
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return (
    pub.getDate() === tomorrow.getDate() &&
    pub.getMonth() === tomorrow.getMonth() &&
    pub.getFullYear() === tomorrow.getFullYear()
  );
}

// ─── budget view dialog (standalone) ─────────────────────────────────────────

function BudgetViewDialog({
  budget,
  open,
  onClose,
}: {
  budget: Budget | null;
  open: boolean;
  onClose: () => void;
}) {
  if (!budget) return null;
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Visualizar Orçamento</DialogTitle>
          <DialogDescription>Detalhes do orçamento de publicação</DialogDescription>
          <div className="mt-2 p-3 bg-muted rounded-md">
            <span className="text-sm text-muted-foreground">Número do Orçamento: </span>
            <span className="font-mono font-bold text-lg">
              Nº Orc. {String(budget.budgetNumber || 0).padStart(5, "0")}
            </span>
          </div>
        </DialogHeader>

        <div className="grid gap-6 py-4">
          <div className="grid gap-4">
            <h3 className="text-sm font-semibold border-b pb-2">Dados do Cliente</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-muted-foreground text-xs">Cliente</Label>
                <p className="font-medium">{budget.clientName}</p>
              </div>
              <div>
                <Label className="text-muted-foreground text-xs">E-mail</Label>
                <p className="font-medium">{budget.clientEmail}</p>
              </div>
            </div>
          </div>

          <div className="grid gap-4">
            <h3 className="text-sm font-semibold border-b pb-2">Linhas de Publicação</h3>
            <div className="space-y-3">
              {[
                { jornal: budget.line1Jornal, valor: budget.line1ValorCmCol, formato: budget.line1Formato, incluir: budget.line1IncluirTotal },
                { jornal: budget.line2Jornal, valor: budget.line2ValorCmCol, formato: budget.line2Formato, incluir: budget.line2IncluirTotal },
                { jornal: budget.line3Jornal, valor: budget.line3ValorCmCol, formato: budget.line3Formato, incluir: budget.line3IncluirTotal },
                { jornal: budget.line4Jornal, valor: budget.line4ValorCmCol, formato: budget.line4Formato, incluir: budget.line4IncluirTotal },
                { jornal: budget.line5Jornal, valor: budget.line5ValorCmCol, formato: budget.line5Formato, incluir: budget.line5IncluirTotal },
              ].map(
                (line, i) =>
                  line.jornal && (
                    <div key={i} className="p-3 border rounded-md bg-muted/30">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {line.incluir && <CheckCircle2 className="h-4 w-4 text-chart-2" />}
                          <span className="font-medium">Linha {i + 1}: {line.jornal}</span>
                        </div>
                        <span className="text-sm text-muted-foreground">
                          Formato: {line.formato} | Valor: R$ {formatBRL(line.valor)}
                        </span>
                      </div>
                    </div>
                  )
              )}
            </div>
          </div>

          <div className="grid gap-4">
            <h3 className="text-sm font-semibold border-b pb-2">Valores</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-muted-foreground text-xs">Diagramação</Label>
                <p className="font-mono font-medium">R$ {formatBRL(budget.diagramacao)}</p>
              </div>
              <div>
                <Label className="text-muted-foreground text-xs">Valor Total</Label>
                <p className="font-mono font-bold text-lg text-chart-2">
                  R$ {formatBRL(budget.valorTotal)}
                </p>
              </div>
            </div>
          </div>

          <div className="grid gap-4">
            <h3 className="text-sm font-semibold border-b pb-2">Datas e Status</h3>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label className="text-muted-foreground text-xs">Data Orç.</Label>
                <p className="font-medium">{formatDate(budget.createdAt)}</p>
              </div>
              <div>
                <Label className="text-muted-foreground text-xs">Data Public.</Label>
                <p className="font-medium">{formatDate(budget.date)}</p>
              </div>
              <div>
                <Label className="text-muted-foreground text-xs">Status</Label>
                {budget.approved ? (
                  <div className="flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4 text-chart-2" />
                    <span className="font-medium text-chart-2">Aprovado</span>
                  </div>
                ) : (budget as any).rejected ? (
                  <div className="flex items-center gap-1">
                    <XCircle className="h-4 w-4 text-destructive" />
                    <span className="font-medium text-destructive">Reprovado</span>
                  </div>
                ) : (
                  <span className="text-muted-foreground">Pendente</span>
                )}
              </div>
            </div>
          </div>

          {budget.observations && (
            <div className="grid gap-2">
              <h3 className="text-sm font-semibold border-b pb-2">Observações</h3>
              <p className="text-sm text-muted-foreground">{budget.observations}</p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── panel header ─────────────────────────────────────────────────────────────

function PanelHeader({ icon: Icon, title }: { icon: React.ElementType; title: string }) {
  return (
    <CardHeader className="flex flex-row items-center gap-3 space-y-0 py-3 border-b">
      <div className="h-8 w-8 rounded-md bg-primary flex items-center justify-center shrink-0">
        <Icon className="h-4 w-4 text-primary-foreground" />
      </div>
      <CardTitle className="text-base font-semibold uppercase tracking-wide">{title}</CardTitle>
    </CardHeader>
  );
}

// ─── separator row ────────────────────────────────────────────────────────────

function SeparatorRow({ cols, label }: { cols: number; label: string }) {
  return (
    <tr>
      <td colSpan={cols} className="px-3 py-1 bg-muted/40 border-y border-border/60">
        <span className="text-xs text-muted-foreground font-medium">{label}</span>
      </td>
    </tr>
  );
}

// ─── empty row ────────────────────────────────────────────────────────────────

function EmptyRow({ cols, message }: { cols: number; message: string }) {
  return (
    <tr>
      <td colSpan={cols} className="p-6 text-center text-sm text-muted-foreground">
        {message}
      </td>
    </tr>
  );
}

// ─── ORÇAMENTOS panel ─────────────────────────────────────────────────────────

function OrcamentosPanel() {
  const { toast } = useToast();
  const [viewingBudget, setViewingBudget] = useState<Budget | null>(null);

  const { data: budgets = [], isLoading } = useQuery<Budget[]>({
    queryKey: ["/api/budgets"],
  });
const updateBudgetMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Record<string, any> }) => {
      const res = await apiRequest("PATCH", `/api/budgets/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets"] });
      toast({ title: "Data de contato salva!" });
    },
    onError: () => {
      toast({ title: "Erro ao salvar data de contato", variant: "destructive" });
    },
  });
  function copyEmail(email: string, name: string) {
    navigator.clipboard.writeText(email).then(() => {
      toast({ title: "E-mail copiado!", description: email });
    });
  }

  // Only pending (not approved, not rejected)
  const pending = budgets.filter((b) => !b.approved && !(b as any).rejected);

  function BudgetRow({ budget }: { budget: Budget }) {
    const yellow = isTomorrow(budget.date);
    const [contactDate, setContactDate] = useState((budget as any).lastContactDate || "");

    const handleDateChange = (newDate: string) => {
      setContactDate(newDate);
      updateBudgetMutation.mutate({
        id: budget.id,
        data: { lastContactDate: newDate || null } as any,
      });
    };

    return (
      <tr
        key={budget.id}
        data-testid={`row-budget-${budget.id}`}
        className={yellow ? "bg-yellow-100 dark:bg-yellow-900/30" : "hover:bg-muted/40"}
      >
        <td className="p-3 text-sm font-mono font-semibold whitespace-nowrap">
          {String(budget.budgetNumber || 0).padStart(5, "0")}
        </td>
        <td className="p-3 text-sm">
          <div className="flex items-center gap-1">
            <span className="font-medium">{budget.clientName}</span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => copyEmail(budget.clientEmail, budget.clientName)}
              title={`Copiar e-mail: ${budget.clientEmail}`}
              data-testid={`button-copy-email-${budget.id}`}
            >
              <Copy className="h-4 w-4 text-muted-foreground" />
            </Button>
          </div>
        </td>
        <td className="p-3 text-sm whitespace-nowrap">
          <Input
            type="date"
            value={contactDate}
            onChange={(e) => handleDateChange(e.target.value)}
            className="h-8 w-[140px] text-xs bg-yellow-100 border-yellow-400 font-medium dark:bg-yellow-900/40 dark:border-yellow-700"
            data-testid={`input-last-contact-${budget.id}`}
          />
        </td>
        <td className="p-3 text-sm font-mono font-semibold whitespace-nowrap">
          R$ {formatBRL(budget.valorTotal)}
        </td>
        <td className="p-3 text-sm text-muted-foreground whitespace-nowrap">
          {formatDate(budget.createdAt)}
        </td>
        <td className="p-3 text-sm text-muted-foreground whitespace-nowrap">
          {formatDate(budget.date)}
        </td>
        <td className="p-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setViewingBudget(budget)}
            title="Visualizar orçamento"
            data-testid={`button-view-${budget.id}`}
          >
            <Eye className="h-4 w-4" />
          </Button>
        </td>
      </tr>
    );
  }

  return (
    <Card data-testid="panel-orcamentos">
      <PanelHeader icon={FileText} title="Orçamentos" />
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Nº Orç.</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Cliente</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Último Contato</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Valor Total</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Data Orç.</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Data Public.</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Ações</th>
              </tr>
            </thead>
           <tbody>
              {isLoading ? (
                <EmptyRow cols={7} message="Carregando..." />
              ) : pending.length === 0 ? (
                <EmptyRow cols={7} message="Nenhum orçamento pendente no momento" />
              ) : (
                pending.map((b) => <BudgetRow key={b.id} budget={b} />)
              )}
            </tbody>
          </table>
        </div>
      </CardContent>

      <BudgetViewDialog
        budget={viewingBudget}
        open={!!viewingBudget}
        onClose={() => setViewingBudget(null)}
      />
    </Card>
  );
}

// Helper para desdobrar cada linha marcada de um orçamento aprovado + Diagramação
interface BudgetItemRow {
  budget: Budget;
  lineNum: 0 | 1 | 2 | 3 | 4 | 5; // 0 = Diagramação (Agência Publidias)
  rowKey: string;
  jornal: string;
  valorItem: number;
  jornalConfirmed: boolean;
  nfNumber: string | null;
  nfJornalSent: boolean;
  nfClienteSent: boolean;
}

function getApprovedBudgetItems(budgets: Budget[]): BudgetItemRow[] {
  const items: BudgetItemRow[] = [];

  for (const b of budgets) {
    if (!b.approved) continue;

    const rawLines: Array<{
      lineNum: 1 | 2 | 3 | 4 | 5;
      jornal: string | null;
      valorCmCol: string | null;
      formato: string | null;
      incluir: boolean | null;
      jornalConfirmed: boolean | null;
      nfNumber: string | null;
      nfJornalSent: boolean | null;
      nfClienteSent: boolean | null;
    }> = [
      {
        lineNum: 1,
        jornal: b.line1Jornal,
        valorCmCol: b.line1ValorCmCol,
        formato: b.line1Formato,
        incluir: b.line1IncluirTotal,
        jornalConfirmed: b.line1JornalConfirmed,
        nfNumber: b.line1NfNumber,
        nfJornalSent: b.line1NfJornalSent,
        nfClienteSent: b.line1NfClienteSent,
      },
      {
        lineNum: 2,
        jornal: b.line2Jornal,
        valorCmCol: b.line2ValorCmCol,
        formato: b.line2Formato,
        incluir: b.line2IncluirTotal,
        jornalConfirmed: b.line2JornalConfirmed,
        nfNumber: b.line2NfNumber,
        nfJornalSent: b.line2NfJornalSent,
        nfClienteSent: b.line2NfClienteSent,
      },
      {
        lineNum: 3,
        jornal: b.line3Jornal,
        valorCmCol: b.line3ValorCmCol,
        formato: b.line3Formato,
        incluir: b.line3IncluirTotal,
        jornalConfirmed: b.line3JornalConfirmed,
        nfNumber: b.line3NfNumber,
        nfJornalSent: b.line3NfJornalSent,
        nfClienteSent: b.line3NfClienteSent,
      },
      {
        lineNum: 4,
        jornal: b.line4Jornal,
        valorCmCol: b.line4ValorCmCol,
        formato: b.line4Formato,
        incluir: b.line4IncluirTotal,
        jornalConfirmed: b.line4JornalConfirmed,
        nfNumber: b.line4NfNumber,
        nfJornalSent: b.line4NfJornalSent,
        nfClienteSent: b.line4NfClienteSent,
      },
      {
        lineNum: 5,
        jornal: b.line5Jornal,
        valorCmCol: b.line5ValorCmCol,
        formato: b.line5Formato,
        incluir: b.line5IncluirTotal,
        jornalConfirmed: b.line5JornalConfirmed,
        nfNumber: b.line5NfNumber,
        nfJornalSent: b.line5NfJornalSent,
        nfClienteSent: b.line5NfClienteSent,
      },
    ];

    const activeLines = rawLines.filter((l) => l.incluir && l.jornal);
    const diag = parseFloat(String(b.diagramacao || "0")) || 0;

    if (activeLines.length > 0) {
      activeLines.forEach((l) => {
        const unit = parseFloat(String(l.valorCmCol || "0")) || 0;
        const fmt = parseFloat(String(l.formato || "0")) || 0;
        const valorItem = unit * fmt;

        items.push({
          budget: b,
          lineNum: l.lineNum,
          rowKey: `${b.id}-line${l.lineNum}`,
          jornal: l.jornal || "—",
          valorItem,
          jornalConfirmed: Boolean(l.jornalConfirmed),
          nfNumber: l.nfNumber ?? null,
          nfJornalSent: Boolean(l.nfJornalSent),
          nfClienteSent: Boolean(l.nfClienteSent),
        });
      });
    } else {
      const fallbackJornal =
        b.line1Jornal || b.line2Jornal || b.line3Jornal || b.line4Jornal || b.line5Jornal || "—";
      const totalSemDiag = Math.max(0, (parseFloat(String(b.valorTotal || "0")) || 0) - diag);
      items.push({
        budget: b,
        lineNum: 1,
        rowKey: `${b.id}-line1`,
        jornal: fallbackJornal,
        valorItem: totalSemDiag,
        jornalConfirmed: Boolean(b.line1JornalConfirmed ?? b.jornalConfirmed),
        nfNumber: b.line1NfNumber ?? b.nfNumber ?? null,
        nfJornalSent: Boolean(b.line1NfJornalSent ?? b.nfJornalSent),
        nfClienteSent: Boolean(b.line1NfClienteSent ?? b.nfClienteSent),
      });
    }

    // Se houver Diagramação (> 0), gera linha exclusiva de NF para a Agência Publidias
    if (diag > 0) {
      items.push({
        budget: b,
        lineNum: 0,
        rowKey: `${b.id}-diag`,
        jornal: "Diagramação (Publidias)",
        valorItem: diag,
        jornalConfirmed: true, // Pula Autorizações e vai direto para Notas Fiscais
        nfNumber: (b as any).diagNfNumber ?? null,
        nfJornalSent: true, // Não há envio para jornal externo
        nfClienteSent: Boolean((b as any).diagNfClienteSent),
      });
    }
  }

  return items;
}

// ─── AUTORIZAÇÃO panel ────────────────────────────────────────────────────────

function AutorizacaoPanel() {
  const { toast } = useToast();

  const { data: budgets = [], isLoading } = useQuery<Budget[]>({
    queryKey: ["/api/budgets"],
  });

  const { data: clients = [] } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  function findCnpj(clientEmail: string): string | null {
    const c = clients.find(
      (cl) => cl.email === clientEmail || cl.email2 === clientEmail || cl.email3 === clientEmail
    );
    return c?.cnpj ?? null;
  }

  function copyCnpj(cnpj: string) {
    navigator.clipboard.writeText(cnpj).then(() => {
      toast({ title: "CNPJ copiado!", description: cnpj });
    });
  }

  const confirmMutation = useMutation({
    mutationFn: async (item: BudgetItemRow) => {
      if (item.lineNum === 0) return;
      const fieldName = `line${item.lineNum}JornalConfirmed`;
      await apiRequest("PATCH", `/api/budgets/${item.budget.id}`, {
        [fieldName]: true,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets"] });
      toast({ title: "Confirmação registrada!", description: "Autorização confirmada para o jornal." });
    },
    onError: () => {
      toast({ title: "Erro", description: "Não foi possível confirmar.", variant: "destructive" });
    },
  });

  const pendentes = getApprovedBudgetItems(budgets).filter(
    (item) => item.lineNum !== 0 && !item.jornalConfirmed
  );

  return (
    <Card data-testid="panel-autorizacao">
      <PanelHeader icon={CheckSquare} title="Autorizações" />
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Nº Orç.</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Clientes</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Jornal</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Total</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Data Publ.</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Ações</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <EmptyRow cols={6} message="Carregando..." />
              ) : pendentes.length === 0 ? (
                <EmptyRow cols={6} message="Nenhuma autorização pendente de confirmação" />
              ) : (
                pendentes.map((item) => {
                  const b = item.budget;
                  return (
                    <tr
                      key={item.rowKey}
                      className="border-b bg-yellow-100 dark:bg-yellow-900/30"
                      data-testid={`row-autorizacao-${item.rowKey}`}
                    >
                      <td className="p-3 text-sm font-mono font-semibold whitespace-nowrap">
                        {String(b.budgetNumber || 0).padStart(5, "0")}
                      </td>
                      <td className="p-3 text-sm">
                        <div className="flex items-center gap-1">
                          <span className="font-medium">{b.clientName}</span>
                          {(() => {
                            const cnpj = findCnpj(b.clientEmail);
                            return cnpj ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => copyCnpj(cnpj)}
                                title={`Copiar CNPJ: ${cnpj}`}
                                data-testid={`button-copy-cnpj-${item.rowKey}`}
                              >
                                <Copy className="h-4 w-4 text-muted-foreground" />
                              </Button>
                            ) : null;
                          })()}
                        </div>
                      </td>
                      <td className="p-3 text-sm text-muted-foreground">{item.jornal}</td>
                      <td className="p-3 text-sm font-mono font-semibold whitespace-nowrap">
                        R$ {formatBRL(item.valorItem)}
                      </td>
                      <td className="p-3 text-sm text-muted-foreground whitespace-nowrap">
                        {formatDate(b.date)}
                      </td>
                      <td className="p-3">
                        <Button
                          size="sm"
                          onClick={() => confirmMutation.mutate(item)}
                          disabled={confirmMutation.isPending}
                          data-testid={`button-confirm-jornal-${item.rowKey}`}
                        >
                          Confirmação Jornal
                        </Button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── NOTAS FISCAIS panel ──────────────────────────────────────────────────────

function NotasFiscaisPanel() {
  const { toast } = useToast();
  const { data: budgets = [], isLoading } = useQuery<Budget[]>({
    queryKey: ["/api/budgets"],
  });

  const [nfInputs, setNfInputs] = useState<Record<string, string>>({});

  const pendentes = getApprovedBudgetItems(budgets).filter(
    (item) =>
      item.jornalConfirmed === true &&
      !(item.nfNumber && item.nfJornalSent && item.nfClienteSent)
  );

  const patchBudget = async (id: string, data: Record<string, unknown>) => {
    await apiRequest("PATCH", `/api/budgets/${id}`, data);
    await queryClient.invalidateQueries({ queryKey: ["/api/budgets"] });
  };

  const handleNfBlur = async (item: BudgetItemRow) => {
    const val = (nfInputs[item.rowKey] ?? "").trim();
    if (val === (item.nfNumber ?? "")) return;
    if (!val) return;
    const fieldName = item.lineNum === 0 ? "diagNfNumber" : `line${item.lineNum}NfNumber`;
    await patchBudget(item.budget.id, { [fieldName]: val });
  };

  const handleJornal = async (item: BudgetItemRow) => {
    if (item.lineNum === 0) return;
    const fieldName = `line${item.lineNum}NfJornalSent`;
    await patchBudget(item.budget.id, { [fieldName]: true });
    toast({ description: `Jornal (${item.jornal}) confirmado.` });
  };

  const handleCliente = async (item: BudgetItemRow) => {
    const fieldName = item.lineNum === 0 ? "diagNfClienteSent" : `line${item.lineNum}NfClienteSent`;
    await patchBudget(item.budget.id, { [fieldName]: true });
    toast({ description: `Cliente (${item.jornal}) confirmado.` });
  };

  const copyEmail = (email: string | null | undefined) => {
    if (!email) return;
    navigator.clipboard.writeText(email);
    toast({ description: "E-mail copiado!" });
  };

  return (
    <Card data-testid="panel-notas-fiscais">
      <PanelHeader icon={Receipt} title="Notas Fiscais" />
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Nº Orç.</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Cliente</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Jornal / Serviço</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Valor</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Ações</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <EmptyRow cols={5} message="Carregando..." />
              ) : pendentes.length === 0 ? (
                <EmptyRow cols={5} message="Nenhuma nota fiscal pendente" />
              ) : (
                pendentes.map((item) => {
                  const b = item.budget;
                  const nfVal = nfInputs[item.rowKey] ?? (item.nfNumber ?? "");
                  const isDiag = item.lineNum === 0;
                  const jornalDone = item.nfJornalSent;
                  const clienteDone = item.nfClienteSent;
                  return (
                    <tr
                      key={item.rowKey}
                      className="border-b hover:bg-muted/40"
                      data-testid={`row-nf-${item.rowKey}`}
                    >
                      <td className="p-3 text-sm font-mono font-semibold whitespace-nowrap">
                        {String(b.budgetNumber || 0).padStart(5, "0")}
                      </td>
                      <td className="p-3 text-sm">
                        <div className="flex items-center gap-1">
                          <span className="font-medium">{b.clientName}</span>
                          {b.clientEmail && (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => copyEmail(b.clientEmail)}
                              data-testid={`button-copy-email-nf-${item.rowKey}`}
                              title={`Copiar e-mail: ${b.clientEmail}`}
                            >
                              <Copy className="h-4 w-4 text-muted-foreground" />
                            </Button>
                          )}
                        </div>
                      </td>
                      <td className="p-3 text-sm text-muted-foreground">
                        {isDiag ? (
                          <span className="font-medium text-primary">{item.jornal}</span>
                        ) : (
                          item.jornal
                        )}
                      </td>
                      <td className="p-3 text-sm font-mono font-semibold whitespace-nowrap">
                        R$ {formatBRL(item.valorItem)}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <Input
                            className="h-8 w-28 text-sm font-mono"
                            placeholder="Nº NF"
                            value={nfVal}
                            onChange={(e) =>
                              setNfInputs((prev) => ({ ...prev, [item.rowKey]: e.target.value }))
                            }
                            onBlur={() => handleNfBlur(item)}
                            data-testid={`input-nf-number-${item.rowKey}`}
                          />
                          {!isDiag && (
                            <Button
                              size="sm"
                              variant={jornalDone ? "secondary" : "default"}
                              disabled={jornalDone}
                              onClick={() => handleJornal(item)}
                              data-testid={`button-jornal-${item.rowKey}`}
                            >
                              {jornalDone ? <CheckCircle2 className="h-3 w-3 mr-1" /> : null}
                              Jornal
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant={clienteDone ? "secondary" : "default"}
                            disabled={clienteDone}
                            onClick={() => handleCliente(item)}
                            data-testid={`button-cliente-${item.rowKey}`}
                          >
                            {clienteDone ? <CheckCircle2 className="h-3 w-3 mr-1" /> : null}
                            Cliente
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── MARKETING panel ──────────────────────────────────────────────────────────

function MarketingPanel() {
  const { data: campaigns = [], isLoading } = useQuery<Campaign[]>({
    queryKey: ["/api/campaigns"],
  });

  return (
    <Card data-testid="panel-marketing">
      <PanelHeader icon={TrendingUp} title="Marketing" />
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Campanha</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Canal</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Colaborador</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Status</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <EmptyRow cols={4} message="Carregando..." />
              ) : campaigns.length === 0 ? (
                <EmptyRow cols={4} message="Nenhuma campanha cadastrada" />
              ) : (
                campaigns.map((c) => (
                  <tr key={c.id} className="border-b hover:bg-muted/40" data-testid={`row-campaign-${c.id}`}>
                    <td className="p-3 text-sm font-medium">{c.name}</td>
                    <td className="p-3 text-sm text-muted-foreground">{c.channel}</td>
                    <td className="p-3 text-sm text-muted-foreground">{(c as any).collaborator || "-"}</td>
                    <td className="p-3">
                      <Badge variant={c.status === "active" ? "default" : "secondary"}>
                        {c.status === "active" ? "Ativa" : c.status}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Dashboard page ───────────────────────────────────────────────────────────

export default function Dashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold" data-testid="text-page-title">
          AÇÕES PUBLIDIAS
        </h1>
        <p className="text-muted-foreground">Visão geral do sistema corporativo</p>
      </div>

      <OrcamentosPanel />
      <AutorizacaoPanel />
      <NotasFiscaisPanel />
      <MarketingPanel />
    </div>
  );
}
