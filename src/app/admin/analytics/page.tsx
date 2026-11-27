'use client';

import { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/alert';

const CHART_COLORS = [
  '#12345A',
  '#F59E0B',
  '#0EA5E9',
  '#16A34A',
  '#EA580C',
  '#64748B',
  '#8B5CF6',
  '#EC4899',
];

interface AnalyticsPayload {
  monthly: Array<{ month: string; count: number }>;
  departments: Array<{ department: string; count: number }>;
  statuses: Array<{ status: string; count: number }>;
  categories: Array<{ category: string; count: number }>;
  officerPerformance: Array<{
    officerName: string;
    assigned: number;
    completed: number;
    pending: number;
    avgProcessingHours: number;
  }>;
  aiAnalytics: {
    processingStatuses: Array<{ status: string; count: number }>;
    manualReviewRequired: number;
    draftStatuses: Array<{ status: string; count: number }>;
  };
}

export default function AdminAnalyticsPage() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/analytics')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setData(d);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#12345A]">
          Advanced Analytics
        </h1>
        <p className="text-sm text-slate-600">
          Real-time MongoDB aggregation metrics across RTI applications,
          departments, officers, and AI processing.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* A. Monthly RTI Applications */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Monthly RTI Applications
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {!data?.monthly?.length ? (
              <p className="pt-24 text-center text-sm text-slate-500">
                No monthly application data yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.monthly}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="#12345A"
                    strokeWidth={2.5}
                    name="Applications"
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* B. Department-wise Applications */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Department-Wise Applications
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {!data?.departments?.length ? (
              <p className="pt-24 text-center text-sm text-slate-500">
                No department data yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.departments}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="department" fontSize={11} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#12345A" name="RTIs" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* C. Status Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Application Status Distribution
            </CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {!data?.statuses?.length ? (
              <p className="pt-24 text-center text-sm text-slate-500">
                No status data yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.statuses}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={85}
                    label
                  >
                    {data.statuses.map((_, idx) => (
                      <Cell
                        key={idx}
                        fill={CHART_COLORS[idx % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* D. Category Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Category Distribution</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {!data?.categories?.length ? (
              <p className="pt-24 text-center text-sm text-slate-500">
                No category data yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.categories}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="category" fontSize={11} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#F59E0B" name="RTIs" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* E. Officer Performance & F. AI Analytics */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Officer Performance</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            {!data?.officerPerformance?.length ? (
              <p className="pt-24 text-center text-sm text-slate-500">
                No officer performance data yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.officerPerformance}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="officerName" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="assigned" fill="#12345A" name="Assigned" />
                  <Bar dataKey="completed" fill="#16A34A" name="Completed" />
                  <Bar dataKey="pending" fill="#F59E0B" name="Pending" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">AI Processing Analytics</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
              <span className="font-medium text-slate-700">
                Low-Confidence Manual Review Flagged
              </span>
              <Badge variant="warning">
                {data?.aiAnalytics?.manualReviewRequired || 0}
              </Badge>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                AI Pipeline Status Breakdown
              </p>
              <div className="flex flex-wrap gap-2">
                {(data?.aiAnalytics?.processingStatuses || []).map((p) => (
                  <Badge key={p.status} variant="outline">
                    {p.status || 'PENDING'}: {p.count}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Draft &amp; Response Status Breakdown
              </p>
              <div className="flex flex-wrap gap-2">
                {(data?.aiAnalytics?.draftStatuses || []).map((d) => (
                  <Badge key={d.status} variant="secondary">
                    {d.status}: {d.count}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
