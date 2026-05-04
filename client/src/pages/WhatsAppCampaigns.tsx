import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Plus, Megaphone, Send, X, Trash2, ChevronRight, Calendar, Users } from "lucide-react";

interface Campaign {
  id: string;
  name: string;
  templateId: string;
  groupIds: string[];
  status: string;
  scheduledAt: string | null;
  totalRecipients: number;
  sentCount: number;
  failedCount: number;
  repliedCount: number;
  optedOutCount: number;
  aiEnabled: string;
  createdAt: string;
}

interface Template { id: string; name: string; status: string; paramCount: number; bodyText: string; msg91TemplateId?: string | null; }
interface Group { id: string; name: string; contactCount: number; }

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  draft: "outline",
  scheduled: "secondary",
  sending: "secondary",
  completed: "default",
  cancelled: "destructive",
  failed: "destructive",
};

export default function WhatsAppCampaigns() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Campaign | null>(null);

  const { data: campaigns = [], isLoading } = useQuery<Campaign[]>({ queryKey: ["/api/whatsapp/campaigns"] });
  const { data: templates = [] } = useQuery<Template[]>({ queryKey: ["/api/whatsapp/templates"] });
  const { data: groups = [] } = useQuery<Group[]>({ queryKey: ["/api/whatsapp/contact-groups"] });

  const [name, setName] = useState("");
  const [templateId, setTemplateId] = useState("");
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [params, setParams] = useState<string[]>([]);
  const [scheduleAt, setScheduleAt] = useState("");
  const [aiEnabled, setAiEnabled] = useState(true);
  const [aiAgentName, setAiAgentName] = useState("Sales Agent");
  const [aiSystemPrompt, setAiSystemPrompt] = useState("");
  const [aiUseFaqs, setAiUseFaqs] = useState(true);
  const [aiUseDocs, setAiUseDocs] = useState(true);
  const [aiUseProducts, setAiUseProducts] = useState(true);

  const selectedTemplate = templates.find(t => t.id === templateId);
  const requiredParams = selectedTemplate?.paramCount || 0;

  const reset = () => {
    setName(""); setTemplateId(""); setSelectedGroups([]); setParams([]); setScheduleAt("");
    setAiEnabled(true); setAiAgentName("Sales Agent"); setAiSystemPrompt("");
    setAiUseFaqs(true); setAiUseDocs(true); setAiUseProducts(true);
  };

  const createMutation = useMutation({
    mutationFn: async () => {
      const padded: string[] = [];
      for (let i = 0; i < requiredParams; i++) padded.push(params[i] ?? "");
      return await apiRequest("POST", "/api/whatsapp/campaigns", {
        name, templateId, groupIds: selectedGroups, templateParams: padded,
        scheduledAt: scheduleAt || null,
        aiEnabled, aiAgentName, aiSystemPrompt,
        aiUseFaqs, aiUseDocs, aiUseProducts,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/campaigns"] });
      setOpen(false); reset();
      toast({ title: "Campaign created" });
    },
    onError: (e: any) => toast({ title: "Failed", description: e.message, variant: "destructive" }),
  });

  const sendMutation = useMutation({
    mutationFn: async (id: string) => apiRequest("POST", `/api/whatsapp/campaigns/${id}/send`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/campaigns"] });
      toast({ title: "Campaign send started" });
    },
    onError: (e: any) => toast({ title: "Send failed", description: e.message, variant: "destructive" }),
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => apiRequest("POST", `/api/whatsapp/campaigns/${id}/cancel`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/campaigns"] });
      toast({ title: "Campaign cancelled" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => apiRequest("DELETE", `/api/whatsapp/campaigns/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/campaigns"] });
      toast({ title: "Campaign deleted" });
    },
  });

  const approvedTemplates = templates;

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Megaphone className="h-6 w-6 text-emerald-600" /> WhatsApp Campaigns
          </h1>
          <p className="text-sm text-gray-600 mt-1">Send template blasts to contact groups; AI negotiates replies per-campaign.</p>
        </div>
        <Button onClick={() => { reset(); setOpen(true); }} data-testid="button-new-campaign"><Plus className="h-4 w-4 mr-1" /> New Campaign</Button>
      </div>

      {isLoading ? (
        <div className="text-center text-gray-500 py-12">Loading...</div>
      ) : campaigns.length === 0 ? (
        <Card><CardContent className="text-center py-12 text-gray-500">No campaigns yet. Create your first WhatsApp marketing campaign.</CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {campaigns.map(c => (
            <Card key={c.id} className="hover:shadow-md transition-shadow" data-testid={`card-campaign-${c.id}`}>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setLocation(`/admin/whatsapp-campaigns/${c.id}`)}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold">{c.name}</span>
                      <Badge variant={STATUS_VARIANT[c.status] || "outline"}>{c.status}</Badge>
                      {c.aiEnabled === "true" && <Badge variant="outline">AI Reply</Badge>}
                    </div>
                    <div className="text-xs text-gray-500 flex flex-wrap gap-x-3 gap-y-1">
                      <span>Recipients: {c.totalRecipients}</span>
                      <span className="text-emerald-600">Sent: {c.sentCount}</span>
                      <span className="text-blue-600">Replied: {c.repliedCount}</span>
                      {c.failedCount > 0 && <span className="text-red-600">Failed: {c.failedCount}</span>}
                      {c.optedOutCount > 0 && <span className="text-amber-600">Opted-out: {c.optedOutCount}</span>}
                      {c.scheduledAt && <span><Calendar className="h-3 w-3 inline mr-0.5" />{new Date(c.scheduledAt).toLocaleString()}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {(c.status === "draft" || c.status === "scheduled") && (
                      <Button size="sm" variant="default" onClick={() => sendMutation.mutate(c.id)} disabled={sendMutation.isPending} data-testid={`button-send-${c.id}`}>
                        <Send className="h-4 w-4 mr-1" /> Send Now
                      </Button>
                    )}
                    {c.status === "sending" && (
                      <Button size="sm" variant="outline" onClick={() => cancelMutation.mutate(c.id)} data-testid={`button-cancel-${c.id}`}>
                        <X className="h-4 w-4 mr-1" /> Cancel
                      </Button>
                    )}
                    {(c.status === "draft" || c.status === "cancelled" || c.status === "failed" || c.status === "completed") && (
                      <Button size="sm" variant="ghost" onClick={() => setDeleteTarget(c)} data-testid={`button-delete-${c.id}`}>
                        <Trash2 className="h-4 w-4 text-red-600" />
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setLocation(`/admin/whatsapp-campaigns/${c.id}`)}>
                      <ChevronRight className="h-5 w-5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete campaign?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <span className="font-semibold">"{deleteTarget?.name}"</span> and all its recipient history. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700 focus:ring-red-600"
              onClick={() => {
                if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
                setDeleteTarget(null);
              }}
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>New WhatsApp Campaign</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Campaign name</label>
              <Input value={name} onChange={e => setName(e.target.value)} placeholder="Diwali offer 2026" data-testid="input-campaign-name" />
            </div>
            <div>
              <label className="text-sm font-medium">Template</label>
              <Select value={templateId} onValueChange={v => { setTemplateId(v); setParams([]); }}>
                <SelectTrigger data-testid="select-campaign-template"><SelectValue placeholder="Choose a template" /></SelectTrigger>
                <SelectContent>
                  {approvedTemplates.length === 0 && (
                    <div className="p-2 text-sm text-gray-500">
                      No templates yet — add one on the Templates page.
                    </div>
                  )}
                  {approvedTemplates.map(t => (
                    <SelectItem key={t.id} value={t.id}>{t.name} — {t.paramCount} params</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {selectedTemplate && (
              <Card className="bg-gray-50">
                <CardContent className="p-3">
                  <div className="text-xs text-gray-600 mb-1">Body preview</div>
                  <div className="text-sm whitespace-pre-wrap">{selectedTemplate.bodyText}</div>
                </CardContent>
              </Card>
            )}
            {requiredParams > 0 && (
              <div className="space-y-2">
                <label className="text-sm font-medium">Template parameters</label>
                <p className="text-xs text-gray-500">Use placeholders to pull from contact attributes: <code className="bg-gray-100 px-1 rounded">{`{{name}}`}</code>, <code className="bg-gray-100 px-1 rounded">{`{{phone}}`}</code>, or any CSV column key like <code className="bg-gray-100 px-1 rounded">{`{{city}}`}</code>.</p>
                {Array.from({ length: requiredParams }).map((_, i) => (
                  <Input
                    key={i}
                    value={params[i] || ""}
                    onChange={e => {
                      const next = [...params];
                      next[i] = e.target.value;
                      setParams(next);
                    }}
                    placeholder={`{{${i + 1}}} value (e.g. {{name}} or "Diwali Offer")`}
                    data-testid={`input-param-${i}`}
                  />
                ))}
              </div>
            )}
            <div>
              <label className="text-sm font-medium">Contact groups</label>
              <div className="border rounded-md p-2 max-h-40 overflow-y-auto space-y-1 mt-1">
                {groups.length === 0 && <div className="text-sm text-gray-500 p-2">No groups available — create one first.</div>}
                {groups.map(g => (
                  <label key={g.id} className="flex items-center gap-2 px-2 py-1 hover:bg-gray-50 rounded cursor-pointer">
                    <Checkbox
                      checked={selectedGroups.includes(g.id)}
                      onCheckedChange={(checked) => {
                        setSelectedGroups(prev => checked ? [...prev, g.id] : prev.filter(x => x !== g.id));
                      }}
                      data-testid={`checkbox-group-${g.id}`}
                    />
                    <Users className="h-4 w-4 text-gray-400" />
                    <span className="flex-1 text-sm">{g.name}</span>
                    <span className="text-xs text-gray-500">{g.contactCount} contacts</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="text-sm font-medium">Schedule (optional)</label>
              <Input type="datetime-local" value={scheduleAt} onChange={e => setScheduleAt(e.target.value)} data-testid="input-schedule" />
              <p className="text-xs text-gray-500 mt-1">Leave blank to send immediately when you click "Send Now".</p>
            </div>

            <div className="border-t pt-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold">AI replies on inbound messages</div>
                  <div className="text-xs text-gray-500">When a recipient replies, an AI agent will negotiate using your knowledge base.</div>
                </div>
                <Switch checked={aiEnabled} onCheckedChange={setAiEnabled} data-testid="switch-ai-enabled" />
              </div>

              {aiEnabled && (
                <>
                  <div>
                    <label className="text-sm font-medium">Agent name</label>
                    <Input value={aiAgentName} onChange={e => setAiAgentName(e.target.value)} placeholder="Sales Agent" />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Custom persona / negotiation instructions (optional)</label>
                    <Textarea value={aiSystemPrompt} onChange={e => setAiSystemPrompt(e.target.value)} rows={4} placeholder="You are a warm sales rep promoting our Diwali offer. Goal: get them to book a demo. Allowed discount: up to 15%..." />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <label className="flex items-center gap-2 text-sm"><Checkbox checked={aiUseFaqs} onCheckedChange={c => setAiUseFaqs(!!c)} /> Use FAQs</label>
                    <label className="flex items-center gap-2 text-sm"><Checkbox checked={aiUseDocs} onCheckedChange={c => setAiUseDocs(!!c)} /> Use training docs</label>
                    <label className="flex items-center gap-2 text-sm"><Checkbox checked={aiUseProducts} onCheckedChange={c => setAiUseProducts(!!c)} /> Use products</label>
                  </div>
                </>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              disabled={!name.trim() || !templateId || selectedGroups.length === 0 || createMutation.isPending}
              onClick={() => createMutation.mutate()}
              data-testid="button-create-campaign"
            >
              {scheduleAt ? "Schedule Campaign" : "Create Draft"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
