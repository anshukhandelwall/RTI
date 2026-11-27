'use client';

import { useEffect, useState } from 'react';
import { Activity, Database, BrainCircuit, Mail, AlertTriangle } from 'lucide-react';
import { formatDateTime } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/alert';

interface HealthPayload {
  health: {
    mongodb: string;
    geminiConfigured: boolean;
    emailConfigured: boolean;
    aiFailureCount: number;
  };
  recentAIErrors: Array<{
    id: string;
    rtiNumber: string;
    errorMessage: string;
    retryCount: number;
    updatedAt: string;
  }>;
  recentAudits: Array<{
    _id: string;
    action: string;
    actorRole?: string;
    resourceType: string;
    createdAt: string;
  }>;
}

export default function AdminHealthPage() {
  const [data, setData] = useState<HealthPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setData(d);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <Skeleton className="h-48 w-full" />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#12345A]">
          System Health &amp; Error Monitoring
        </h1>
        <p className="text-sm text-slate-600">
          Operational status of database, AI integration, email service, and
          recent error logs.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              MongoDB Status
            </CardTitle>
            <Database className="h-4 w-4 text-[#12345A]" />
          </CardHeader>
          <CardContent>
            <Badge
              variant={
                data?.health.mongodb === 'CONNECTED' ? 'success' : 'destructive'
              }
            >
              {data?.health.mongodb || 'UNKNOWN'}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Gemini AI Config
            </CardTitle>
            <BrainCircuit className="h-4 w-4 text-[#12345A]" />
          </CardHeader>
          <CardContent>
            <Badge
              variant={data?.health.geminiConfigured ? 'success' : 'warning'}
            >
              {data?.health.geminiConfigured ? 'Configured' : 'Not Configured'}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              Email (Nodemailer)
            </CardTitle>
            <Mail className="h-4 w-4 text-[#12345A]" />
          </CardHeader>
          <CardContent>
            <Badge
              variant={data?.health.emailConfigured ? 'success' : 'secondary'}
            >
              {data?.health.emailConfigured ? 'Configured' : 'In-App Only'}
            </Badge>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-600">
              AI Failures
            </CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-slate-900">
              {data?.health.aiFailureCount ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent AI Errors</CardTitle>
          </CardHeader>
          <CardContent>
            {!data?.recentAIErrors.length ? (
              <p className="text-sm text-slate-500">No AI failures recorded.</p>
            ) : (
              <div className="space-y-2.5">
                {data.recentAIErrors.map((err) => (
                  <div
                    key={err.id}
                    className="rounded-lg border border-red-200 bg-red-50/50 p-3 text-xs"
                  >
                    <div className="flex justify-between font-semibold text-red-900">
                      <span className="font-mono">{err.rtiNumber}</span>
                      <span>Retries: {err.retryCount}</span>
                    </div>
                    <p className="mt-1 text-red-800">{err.errorMessage}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <Activity className="h-4 w-4 text-[#12345A]" />
            <CardTitle className="text-base">Recent Audit Events</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {(data?.recentAudits || []).map((a) => (
                <div
                  key={a._id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-900">
                      {a.action}
                    </span>{' '}
                    <span className="text-slate-500">
                      ({a.resourceType})
                    </span>
                  </div>
                  <span className="text-slate-400">
                    {formatDateTime(a.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
