'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
  BrainCircuit,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Save,
  Sparkles,
  AlertTriangle,
  FileSearch,
  Loader2,
  Send,
  Building2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/dialog';

interface SimilarApp {
  applicationId: string;
  rtiNumber: string;
  subject: string;
  responseSummary: string;
  departmentName?: string;
  similarityScore: number;
}

interface AnalysisData {
  processingStatus: string;
  summary?: string;
  predictedCategory?: string;
  classificationReason?: string;
  confidenceScore?: number;
  suggestedDepartmentName?: string;
  departmentConfidence?: number;
  departmentExplanation?: string;
  manualReviewRequired?: boolean;
  keywords?: string[];
  vectorSearchMode?: string;
  similarApplications?: SimilarApp[];
  errorMessage?: string;
}

interface ResponseData {
  aiDraft: string;
  finalResponse?: string;
  status: string;
  reviewNotes?: string;
}

type DialogAction = 'REGENERATE' | 'APPROVE' | 'REJECT' | 'SEND_RESPONSE' | null;

export function OfficerAIReviewPanel({
  applicationId,
  aiProcessingStatus,
  initialAnalysis,
  initialResponse,
}: {
  applicationId: string;
  aiProcessingStatus: string;
  initialAnalysis: AnalysisData | null;
  initialResponse: ResponseData | null;
}) {
  const router = useRouter();
  const [analysis, setAnalysis] = useState<AnalysisData | null>(initialAnalysis);
  const [responseDoc, setResponseDoc] = useState<ResponseData | null>(
    initialResponse
  );
  const [draftText, setDraftText] = useState(
    initialResponse?.finalResponse || initialResponse?.aiDraft || ''
  );
  const [reviewNotes, setReviewNotes] = useState(
    initialResponse?.reviewNotes || ''
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<DialogAction>(null);

  const hasManualEdits = Boolean(
    responseDoc?.finalResponse &&
      responseDoc.finalResponse.trim() !== responseDoc.aiDraft.trim()
  );

  async function handleRunAI(retry: boolean) {
    setBusyAction('process');
    try {
      const res = await fetch('/api/ai/process', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ applicationId, retry }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'AI processing failed');
        return;
      }

      const detailRes = await fetch(`/api/ai/analysis/${applicationId}`);
      if (detailRes.ok) {
        const detailData = await detailRes.json();
        setAnalysis(detailData.analysis);
        setResponseDoc(detailData.response);
        setDraftText(
          detailData.response?.finalResponse ||
            detailData.response?.aiDraft ||
            ''
        );
      }
      toast.success('AI analysis and draft generated');
      router.refresh();
    } catch {
      toast.error('Network error during AI processing');
    } finally {
      setBusyAction(null);
    }
  }

  async function executeDraftAction(
    action: 'REGENERATE' | 'EDIT' | 'APPROVE' | 'REJECT' | 'SEND_RESPONSE'
  ) {
    setBusyAction(action);
    try {
      const res = await fetch(`/api/ai/draft/${applicationId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          draftText: action === 'REGENERATE' ? undefined : draftText,
          reviewNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || `Failed to ${action.toLowerCase()} draft`);
        return;
      }

      setResponseDoc(data.response);
      if (action === 'REGENERATE') {
        if (!hasManualEdits) {
          setDraftText(data.response.aiDraft);
        }
        toast.success('New AI draft generated');
      } else if (action === 'EDIT') {
        toast.success('Edited response saved');
      } else if (action === 'APPROVE') {
        toast.success('Response approved by officer');
      } else if (action === 'REJECT') {
        toast.success('Draft rejected and returned for revision');
      } else if (action === 'SEND_RESPONSE') {
        toast.success('Official response dispatched to citizen!');
      }
      setConfirmDialog(null);
      router.refresh();
    } catch {
      toast.error('Network error while updating draft');
    } finally {
      setBusyAction(null);
    }
  }

  const status = analysis?.processingStatus || aiProcessingStatus || 'PENDING';
  const isSent = responseDoc?.status === 'SENT';
  const isApproved = responseDoc?.status === 'APPROVED';

  return (
    <div className="space-y-6">
      {/* Section B: AI Analysis */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <BrainCircuit className="h-5 w-5 text-[#12345A]" />
            <CardTitle className="text-base">B. AI Analysis</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              variant={
                status === 'COMPLETED'
                  ? 'success'
                  : status === 'FAILED'
                    ? 'destructive'
                    : 'secondary'
              }
            >
              {status}
            </Badge>
            {!isSent && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  handleRunAI(status === 'COMPLETED' || status === 'FAILED')
                }
                disabled={busyAction !== null}
              >
                {busyAction === 'process' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                {status === 'PENDING' ? 'Run AI Analysis' : 'Retry AI'}
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4 text-sm">
          {analysis?.errorMessage && (
            <Alert variant="destructive">
              AI Processing Error: {analysis.errorMessage}
            </Alert>
          )}

          {analysis?.processingStatus === 'COMPLETED' ? (
            <>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Detected Category</p>
                <p className="mt-1 font-semibold text-slate-900">
                  {analysis.predictedCategory}{' '}
                  {typeof analysis.confidenceScore === 'number' && (
                    <span className="text-xs font-normal text-slate-500">
                      ({Math.round(analysis.confidenceScore * 100)}% confidence)
                    </span>
                  )}
                </p>
                {analysis.classificationReason && (
                  <p className="mt-1 text-xs text-slate-600">
                    {analysis.classificationReason}
                  </p>
                )}
              </div>

              {analysis.summary && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    AI Summary
                  </p>
                  <p className="mt-1 text-slate-700">{analysis.summary}</p>
                </div>
              )}

              {analysis.keywords && analysis.keywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {analysis.keywords.map((kw) => (
                    <Badge key={kw} variant="outline">
                      {kw}
                    </Badge>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-slate-500">
              AI analysis has not completed yet.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Section C: Department Recommendation */}
      <Card>
        <CardHeader className="flex flex-row items-center gap-2">
          <Building2 className="h-5 w-5 text-[#12345A]" />
          <CardTitle className="text-base">
            C. Department Recommendation
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {analysis?.manualReviewRequired && (
            <Alert variant="warning" className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Low department confidence detected. Manual officer verification
                is required.
              </span>
            </Alert>
          )}
          {analysis?.suggestedDepartmentName ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">
                {analysis.suggestedDepartmentName}{' '}
                {typeof analysis.departmentConfidence === 'number' && (
                  <span className="text-xs font-normal text-slate-500">
                    ({Math.round(analysis.departmentConfidence * 100)}%
                    confidence)
                  </span>
                )}
              </p>
              {analysis.departmentExplanation && (
                <p className="mt-1 text-xs text-slate-600">
                  {analysis.departmentExplanation}
                </p>
              )}
            </div>
          ) : (
            <p className="text-slate-500">No department recommendation yet.</p>
          )}
        </CardContent>
      </Card>

      {/* Section D: Semantic Search Results */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSearch className="h-5 w-5 text-[#12345A]" />
            <CardTitle className="text-base">
              D. Semantic Search Results (Top 5 Similar RTIs)
            </CardTitle>
          </div>
          {analysis?.vectorSearchMode && (
            <Badge variant="outline" className="text-[11px]">
              {analysis.vectorSearchMode === 'ATLAS_VECTOR_SEARCH'
                ? 'Atlas Vector Search'
                : 'Local Cosine Fallback'}
            </Badge>
          )}
        </CardHeader>
        <CardContent>
          {!analysis?.similarApplications ||
          analysis.similarApplications.length === 0 ? (
            <p className="text-sm text-slate-500">
              No similar historical RTI records found.
            </p>
          ) : (
            <div className="space-y-3">
              {analysis.similarApplications.map((sim) => (
                <div
                  key={sim.applicationId}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#12345A]">
                      {sim.rtiNumber}
                    </span>
                    <div className="flex items-center gap-2">
                      {sim.departmentName && (
                        <Badge variant="outline">{sim.departmentName}</Badge>
                      )}
                      <Badge variant="secondary">
                        {(sim.similarityScore * 100).toFixed(1)}% match
                      </Badge>
                    </div>
                  </div>
                  <p className="mt-1 font-medium text-slate-900">
                    {sim.subject}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    {sim.responseSummary}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Section E: AI Draft Response & Approval Workflow */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#F59E0B]" />
            <CardTitle className="text-base">
              E. AI Draft Response &amp; Officer Approval
            </CardTitle>
          </div>
          {responseDoc && (
            <Badge
              variant={
                isApproved || isSent
                  ? 'success'
                  : responseDoc.status === 'REJECTED'
                    ? 'destructive'
                    : 'secondary'
              }
            >
              {responseDoc.status}
            </Badge>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {isSent ? (
            <Alert variant="success">
              Official response has been approved and dispatched to the citizen.
            </Alert>
          ) : (
            <Alert variant="warning">
              AI outputs are strictly drafts. Verify all facts before approving
              and sending an official response.
            </Alert>
          )}

          {responseDoc?.aiDraft && (
            <details className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <summary className="cursor-pointer font-semibold text-slate-700">
                View Original AI-Generated Draft (Read-Only Reference)
              </summary>
              <pre className="mt-2 whitespace-pre-wrap font-sans text-slate-600">
                {responseDoc.aiDraft}
              </pre>
            </details>
          )}

          <div className="space-y-2">
            <Label htmlFor="draftText">Official Response Editor</Label>
            <Textarea
              id="draftText"
              rows={10}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              disabled={isSent}
              placeholder="No AI draft generated yet..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="reviewNotes">
              Officer Review Notes / Rejection Reason
            </Label>
            <Textarea
              id="reviewNotes"
              rows={2}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              disabled={isSent}
              placeholder="Enter verification notes or rejection reason..."
            />
          </div>

          {!isSent && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() =>
                  hasManualEdits
                    ? setConfirmDialog('REGENERATE')
                    : executeDraftAction('REGENERATE')
                }
                disabled={busyAction !== null}
              >
                <RefreshCw className="h-4 w-4" />
                Regenerate Draft
              </Button>
              <Button
                variant="outline"
                onClick={() => executeDraftAction('EDIT')}
                disabled={busyAction !== null || !responseDoc}
              >
                <Save className="h-4 w-4" />
                Save Edit
              </Button>
              <Button
                onClick={() => setConfirmDialog('APPROVE')}
                disabled={busyAction !== null || !responseDoc || isApproved}
              >
                <CheckCircle2 className="h-4 w-4" />
                Approve Draft
              </Button>
              <Button
                variant="destructive"
                onClick={() => setConfirmDialog('REJECT')}
                disabled={busyAction !== null || !responseDoc}
              >
                <XCircle className="h-4 w-4" />
                Reject Draft
              </Button>
              <Button
                variant="secondary"
                onClick={() => setConfirmDialog('SEND_RESPONSE')}
                disabled={busyAction !== null || !isApproved}
              >
                <Send className="h-4 w-4" />
                Send Final Response
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        open={confirmDialog === 'REGENERATE'}
        title="Regenerate AI Draft?"
        description="You have manual edits saved. Regenerating will create a new AI draft while keeping your edited response intact until you choose to replace it."
        confirmLabel="Regenerate Draft"
        loading={busyAction === 'REGENERATE'}
        onConfirm={() => executeDraftAction('REGENERATE')}
        onCancel={() => setConfirmDialog(null)}
      />

      <ConfirmDialog
        open={confirmDialog === 'APPROVE'}
        title="Approve Official Response?"
        description="Confirm that you have verified all facts and records in this response. Once approved, it will be ready for final dispatch."
        confirmLabel="Confirm Approval"
        loading={busyAction === 'APPROVE'}
        onConfirm={() => executeDraftAction('APPROVE')}
        onCancel={() => setConfirmDialog(null)}
      />

      <ConfirmDialog
        open={confirmDialog === 'REJECT'}
        title="Reject Draft Response?"
        description="Please provide a clear rejection reason before returning this draft for revision."
        confirmLabel="Reject Draft"
        variant="destructive"
        loading={busyAction === 'REJECT'}
        onConfirm={() => executeDraftAction('REJECT')}
        onCancel={() => setConfirmDialog(null)}
      >
        <div className="space-y-2">
          <Label htmlFor="modalRejectReason">Rejection Reason *</Label>
          <Textarea
            id="modalRejectReason"
            rows={3}
            value={reviewNotes}
            onChange={(e) => setReviewNotes(e.target.value)}
            placeholder="Explain what needs correction..."
          />
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={confirmDialog === 'SEND_RESPONSE'}
        title="Send Final Official Response?"
        description="This will publish the approved official response to the citizen portal and notify the applicant. This action cannot be undone."
        confirmLabel="Dispatch Official Response"
        loading={busyAction === 'SEND_RESPONSE'}
        onConfirm={() => executeDraftAction('SEND_RESPONSE')}
        onCancel={() => setConfirmDialog(null)}
      />
    </div>
  );
}
