import type { ChartSeriesItem, DashboardChartsData } from '../types';

interface AnalyticsChartsProps {
  charts: DashboardChartsData;
  titlePrefix?: string;
}

function ComparisonDonutCard({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle: string;
  items: ChartSeriesItem[];
}) {
  const total = items.reduce((acc, item) => acc + item.value, 0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;

  let cumulativeOffset = 0;

  return (
    <div className="bg-white border border-stone-200 rounded-xl p-5 flex flex-col justify-between gap-4 shadow-sm">
      <div>
        <h3 className="font-display text-base font-bold text-[#252B36]">{title}</h3>
        <p className="text-xs text-stone-500 mt-0.5">{subtitle}</p>
      </div>

      {total === 0 ? (
        <div className="py-8 text-center text-xs text-stone-500 bg-[#FAF9F6] rounded-lg border border-stone-100">
          No recorded activity yet
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 112 112" className="w-32 h-32 -rotate-90" aria-label={title}>
              <circle
                cx="56"
                cy="56"
                r={radius}
                fill="none"
                stroke="#F3F2EE"
                strokeWidth="14"
              />
              {items.map((item) => {
                if (item.value === 0) return null;
                const dash = (item.value / total) * circumference;
                const offset = -cumulativeOffset;
                cumulativeOffset += dash;
                return (
                  <circle
                    key={item.label}
                    cx="56"
                    cy="56"
                    r={radius}
                    fill="none"
                    stroke={item.color}
                    strokeWidth="14"
                    strokeDasharray={`${dash} ${circumference}`}
                    strokeDashoffset={offset}
                    strokeLinecap="butt"
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="font-mono text-xl font-bold text-[#252B36] tabular-nums">
                {total}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-stone-500 font-semibold">
                Total
              </span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-2.5">
            {items.map((item) => {
              const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-[#252B36]">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.label}
                    </span>
                    <span className="font-mono font-semibold text-[#252B36] tabular-nums">
                      {item.value} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-stone-100 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function AnalyticsCharts({ charts, titlePrefix }: AnalyticsChartsProps) {
  const responseOutcomeItems =
    charts.acceptedVsRejectedVsCancelled && charts.acceptedVsRejectedVsCancelled.length > 0
      ? charts.acceptedVsRejectedVsCancelled
      : charts.acceptedVsRejected;

  const maxMonthly = Math.max(
    1,
    ...charts.monthlyActivity.map((m) =>
      Math.max(
        m.requestsSent,
        m.accepted,
        m.rejected ?? 0,
        m.cancelled ?? 0,
        m.completed,
        m.failed
      )
    )
  );
  const totalStatusCount = charts.statusDistribution.reduce((sum, s) => sum + s.count, 0);

  return (
    <div className="space-y-6">
      {titlePrefix && (
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#252B36]">{titlePrefix}</h2>
          <span className="text-xs text-stone-500">Live database aggregations</span>
        </div>
      )}

      {/* Row 1: Accepted vs Rejected vs Cancelled & Completed vs Failed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ComparisonDonutCard
          title="Accepted vs Rejected vs Cancelled Requests"
          subtitle="Donor response and cancellation outcomes across requests"
          items={responseOutcomeItems}
        />
        <ComparisonDonutCard
          title="Completed vs Failed Donations"
          subtitle="Verified donation completion outcomes (excludes pending/accepted)"
          items={charts.successfulVsFailed}
        />
      </div>

      {/* Row 2: Monthly Activity & Overall Request Status Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-stone-200 rounded-xl p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#252B36]">
                Monthly Donor Response Activity
              </h3>
              <p className="text-xs text-stone-500">
                Last 6 months across sent, accepted, rejected, cancelled, and completed requests
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-stone-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#252B36]" /> Sent
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#16A34A]" /> Accepted
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#C91F37]" /> Rejected
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#EA580C]" /> Cancelled
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#2563EB]" /> Completed
              </span>
            </div>
          </div>

          {charts.monthlyActivity.every((m) => m.requestsSent === 0) ? (
            <div className="py-10 text-center text-xs text-stone-500 bg-[#FAF9F6] rounded-lg border border-stone-100">
              Monthly bars populate automatically as requests are created.
            </div>
          ) : (
            <div className="pt-2">
              <div className="grid grid-cols-6 gap-2 sm:gap-3 items-end h-44 border-b border-stone-200 pb-2 px-1">
                {charts.monthlyActivity.map((month) => {
                  const sentH = month.requestsSent > 0 ? Math.max(6, Math.round((month.requestsSent / maxMonthly) * 100)) : 2;
                  const accH = month.accepted > 0 ? Math.max(6, Math.round((month.accepted / maxMonthly) * 100)) : 0;
                  const rejVal = month.rejected ?? 0;
                  const rejH = rejVal > 0 ? Math.max(6, Math.round((rejVal / maxMonthly) * 100)) : 0;
                  const canVal = month.cancelled ?? 0;
                  const canH = canVal > 0 ? Math.max(6, Math.round((canVal / maxMonthly) * 100)) : 0;
                  const compH = month.completed > 0 ? Math.max(6, Math.round((month.completed / maxMonthly) * 100)) : 0;

                  return (
                    <div key={month.monthKey} className="h-full flex flex-col justify-end items-center gap-1.5">
                      <div className="w-full h-36 flex items-end justify-center gap-0.5 sm:gap-1">
                        <div
                          title={`${month.label}: ${month.requestsSent} sent`}
                          className="w-1.5 sm:w-2.5 rounded-t bg-[#252B36] transition-all"
                          style={{ height: `${sentH}%` }}
                        />
                        <div
                          title={`${month.label}: ${month.accepted} accepted`}
                          className="w-1.5 sm:w-2.5 rounded-t bg-[#16A34A] transition-all"
                          style={{ height: `${accH}%` }}
                        />
                        <div
                          title={`${month.label}: ${rejVal} rejected`}
                          className="w-1.5 sm:w-2.5 rounded-t bg-[#C91F37] transition-all"
                          style={{ height: `${rejH}%` }}
                        />
                        <div
                          title={`${month.label}: ${canVal} cancelled`}
                          className="w-1.5 sm:w-2.5 rounded-t bg-[#EA580C] transition-all"
                          style={{ height: `${canH}%` }}
                        />
                        <div
                          title={`${month.label}: ${month.completed} completed`}
                          className="w-1.5 sm:w-2.5 rounded-t bg-[#2563EB] transition-all"
                          style={{ height: `${compH}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="grid grid-cols-6 gap-2 sm:gap-3 pt-2 text-center">
                {charts.monthlyActivity.map((month) => (
                  <div key={month.monthKey} className="space-y-0.5">
                    <p className="text-[11px] font-semibold text-[#252B36] truncate">{month.label}</p>
                    <p className="font-mono text-[10px] text-stone-500 tabular-nums">
                      {month.requestsSent} req
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-stone-200 rounded-xl p-5 space-y-4 shadow-sm">
          <div>
            <h3 className="font-display text-base font-bold text-[#252B36]">
              Overall Request Status Distribution
            </h3>
            <p className="text-xs text-stone-500">Breakdown across all request lifecycle states</p>
          </div>

          <div className="space-y-3">
            {charts.statusDistribution.map((row) => {
              const pct = totalStatusCount > 0 ? Math.round((row.count / totalStatusCount) * 100) : 0;
              return (
                <div key={row.status} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#252B36]">{row.label}</span>
                    <span className="font-mono text-stone-600 tabular-nums">
                      {row.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: row.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
