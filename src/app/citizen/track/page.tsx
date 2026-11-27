'use client';

import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Search, ArrowRight } from 'lucide-react';
import { formatDate, formatDateTime } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/status-badge';
import { Alert } from '@/components/ui/alert';

interface TrackedApplication {
  _id: string;
  rtiNumber: string;
  subject: string;
  status: string;
  category: string;
  createdAt: string;
  dueDate: string;
  departmentId?: { name: string; code: string };
  statusHistory: Array<{
    status: string;
    note?: string;
    changedAt: string;
  }>;
}

export default function TrackRTIPage() {
  const [rtiNumber, setRtiNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackedApplication | null>(null);

  async function handleTrack(e: React.FormEvent) {
    e.preventDefault();
    const query = rtiNumber.trim();
    if (!query) {
      setError('Please enter your RTI application number.');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const res = await fetch(
        `/api/applications/track?rtiNumber=${encodeURIComponent(query)}`
      );
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error || 'Could not locate application.';
        setError(msg);
        toast.error(msg);
        return;
      }
      setResult(data.application);
    } catch {
      setError('Network error while tracking application.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#12345A]">
          Track RTI Application
        </h1>
        <p className="text-sm text-slate-600">
          Enter your unique RTI application number (e.g., RTI-2026-00001) to
          view its live status and timeline.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <form onSubmit={handleTrack} className="flex flex-col gap-3 sm:flex-row">
            <Input
              placeholder="Enter RTI Number (e.g., RTI-2026-00001)"
              value={rtiNumber}
              onChange={(e) => setRtiNumber(e.target.value)}
              className="font-mono uppercase"
            />
            <Button type="submit" disabled={loading} className="shrink-0">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Tracking...
                </>
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  Track Status
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      {error && <Alert variant="destructive">{error}</Alert>}

      {result && (
        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-mono text-sm font-bold text-[#12345A]">
                {result.rtiNumber}
              </p>
              <CardTitle className="mt-1">{result.subject}</CardTitle>
            </div>
            <StatusBadge status={result.status} />
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-3">
              <div>
                <p className="text-xs text-slate-500">Department</p>
                <p className="font-medium text-slate-900">
                  {result.departmentId?.name || 'Pending Assignment'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Submitted On</p>
                <p className="font-medium text-slate-900">
                  {formatDate(result.createdAt)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Target Due Date</p>
                <p className="font-medium text-slate-900">
                  {formatDate(result.dueDate)}
                </p>
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-sm font-semibold text-slate-900">
                Application Timeline
              </h3>
              <ol className="relative space-y-4 border-l-2 border-slate-200 pl-5">
                {result.statusHistory
                  .slice()
                  .reverse()
                  .map((entry, idx) => (
                    <li key={idx} className="relative">
                      <span className="absolute -left-[27px] top-1 h-3.5 w-3.5 rounded-full bg-[#12345A] ring-4 ring-white" />
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={entry.status} />
                        <span className="text-xs text-slate-500">
                          {formatDateTime(entry.changedAt)}
                        </span>
                      </div>
                      {entry.note && (
                        <p className="mt-1 text-sm text-slate-700">
                          {entry.note}
                        </p>
                      )}
                    </li>
                  ))}
              </ol>
            </div>

            <div className="flex justify-end">
              <Link href={`/citizen/applications/${result._id}`}>
                <Button variant="outline" size="sm">
                  View Full Application
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
