'use client';

import React, { useEffect, useState } from 'react';
import { Activity, Database, MessageSquare, Star, Users } from 'lucide-react';
import { api } from '@/lib/api';
import type { AnalyticsData } from '@/types';

interface AdminDashboardProps {
  token: string;
  theme: 'dark' | 'light';
}

export function AdminDashboard({ token, theme }: AdminDashboardProps) {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const isDark = theme === 'dark';
  const cardBg = isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white';
  const subText = isDark ? 'text-slate-400' : 'text-slate-600';

  useEffect(() => {
    setLoading(true);
    api
      .getAnalytics(token)
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load analytics'))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return <div className={`p-8 text-sm ${subText}`}>Loading admin analytics...</div>;
  }
  if (error || !data) {
    return (
      <div className="p-8 text-sm text-rose-400">
        {error || 'Admin access required to view analytics.'}
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold">Admin Panel & AI Performance Analytics</h2>
          <p className={`text-xs ${subText}`}>
            Live usage, database mode, PYQ coverage, provider latency, and user feedback
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
          <Database className="h-3.5 w-3.5" />
          DB Mode: {data.dbMode}
        </span>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={`rounded-2xl border p-4 ${cardBg}`}>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Total Aspirants</span>
            <Users className="h-4 w-4 text-indigo-400" />
          </div>
          <p className="mt-2 text-2xl font-bold">{data.totals.users}</p>
        </div>
        <div className={`rounded-2xl border p-4 ${cardBg}`}>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Chat Sessions / Messages</span>
            <MessageSquare className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {data.totals.sessions} / {data.totals.messages}
          </p>
        </div>
        <div className={`rounded-2xl border p-4 ${cardBg}`}>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Avg AI Latency / Cache</span>
            <Activity className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {data.aiPerformance.avgLatencyMs} ms
            <span className={`ml-2 text-xs font-normal ${subText}`}>
              ({data.cache.entries} cached)
            </span>
          </p>
        </div>
        <div className={`rounded-2xl border p-4 ${cardBg}`}>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Avg AI Response Rating</span>
            <Star className="h-4 w-4 text-yellow-400" />
          </div>
          <p className="mt-2 text-2xl font-bold">
            {data.aiPerformance.avgRating !== null ? `${data.aiPerformance.avgRating} / 5` : 'No ratings yet'}
          </p>
        </div>
      </div>

      {/* PYQ Distribution & Generated DB Capacities */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className={`rounded-2xl border p-4 ${cardBg}`}>
          <h3 className="mb-3 text-sm font-semibold">PYQ Question Bank by Exam ({data.totals.pyqs})</h3>
          <div className="space-y-2">
            {Object.entries(data.pyqsByExam).map(([exam, count]) => (
              <div key={exam} className="flex items-center justify-between text-xs">
                <span className="font-medium">{exam}</span>
                <span className="rounded bg-indigo-500/15 px-2 py-0.5 font-semibold text-indigo-400">
                  {count} Qs
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardBg}`}>
          <h3 className="mb-3 text-sm font-semibold">Topic-Generated Databases (Limit 35,000)</h3>
          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between font-medium">
                <span>Generated Question Sets</span>
                <span className="text-indigo-400">
                  {(data.totals.generatedQuestionSets || 0).toLocaleString()} /{' '}
                  {(data.totals.generatedQuestionSetsLimit || 35000).toLocaleString()}
                </span>
              </div>
            </div>
            <div>
              <div className="flex justify-between font-medium">
                <span>Generated Notes Sets</span>
                <span className="text-emerald-400">
                  {(data.totals.generatedNoteSets || 0).toLocaleString()} /{' '}
                  {(data.totals.generatedNoteSetsLimit || 35000).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className={`rounded-2xl border p-4 ${cardBg}`}>
          <h3 className="mb-3 text-sm font-semibold">AI Provider Usage Breakdown</h3>
          {Object.keys(data.aiPerformance.providerBreakdown).length === 0 ? (
            <p className={`text-xs ${subText}`}>No assistant responses generated yet.</p>
          ) : (
            <div className="space-y-2">
              {Object.entries(data.aiPerformance.providerBreakdown).map(([prov, count]) => (
                <div key={prov} className="flex items-center justify-between text-xs">
                  <span className="font-medium uppercase">{prov}</span>
                  <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-400">
                    {count} replies
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Feedback & Users */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className={`rounded-2xl border p-4 ${cardBg}`}>
          <h3 className="mb-3 text-sm font-semibold">Recent Aspirant Feedback</h3>
          {data.recentFeedback.length === 0 ? (
            <p className={`text-xs ${subText}`}>No written feedback submitted yet.</p>
          ) : (
            <div className="space-y-2">
              {data.recentFeedback.map((fb, idx) => (
                <div key={idx} className="rounded-lg border border-slate-700/40 p-2.5 text-xs">
                  <div className="flex justify-between font-semibold">
                    <span>Rating: {fb.rating}/5</span>
                    <span className={subText}>{fb.provider}</span>
                  </div>
                  <p className={`mt-1 ${subText}`}>{fb.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={`rounded-2xl border p-4 ${cardBg}`}>
          <h3 className="mb-3 text-sm font-semibold">Registered Users</h3>
          <div className="space-y-2 text-xs">
            {data.users.map((u) => (
              <div key={u.id} className="flex items-center justify-between border-b border-slate-700/30 pb-1.5">
                <div>
                  <span className="font-medium">{u.name}</span>{' '}
                  <span className={subText}>({u.email})</span>
                </div>
                <span className="rounded bg-slate-500/15 px-2 py-0.5">
                  {u.targetExam} • {u.role}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
