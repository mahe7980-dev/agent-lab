import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EvalHistoryPoint } from '../types';

interface EvalTrendChartProps {
  history: EvalHistoryPoint[];
  merged: boolean;
}

type ChartViewMode = 'both' | 'accuracy' | 'tokens';

interface EnrichedHistoryPoint extends EvalHistoryPoint {
  evalLabel: string;
  accStepDelta?: number;
  tokStepDelta?: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    dataKey?: string;
    value?: number;
    payload?: EnrichedHistoryPoint;
  }>;
  merged: boolean;
}

const TrendTooltip: React.FC<CustomTooltipProps> = ({ active, payload, merged }) => {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  if (!point) return null;

  return (
    <div className="rounded-[12px] bg-white/95 backdrop-blur-md border border-[#E5E7EB] shadow-[0_10px_28px_rgba(0,0,0,0.12)] px-3.5 py-2.5 text-[12px] min-w-[196px]">
      <div className="flex items-center justify-between gap-3 pb-1.5 mb-1.5 border-b border-[#F2F2F7]">
        <span className="font-mono font-semibold text-[#1D1D1F]">
          {point.evalLabel} · {point.version}
        </span>
        <span className="text-[11px] text-[#8E8E93]">
          {point.isCandidate ? (merged ? '已合入' : '本次待合入') : point.date}
        </span>
      </div>
      <div className="space-y-1.5 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#6E6E73]">
            <span className="w-2 h-2 rounded-full bg-[#007AFF]" />
            <span>准确率</span>
          </span>
          <span className="font-mono font-semibold text-[#007AFF]">
            {point.accuracy.toFixed(1)}%
            {point.accStepDelta !== undefined && (
              <span className="ml-1.5 text-[11px] text-[#16A34A]">
                ({point.accStepDelta >= 0 ? '+' : ''}
                {point.accStepDelta.toFixed(1)}%)
              </span>
            )}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#6E6E73]">
            <span className="w-2 h-2 rounded-full bg-[#D97706]" />
            <span>平均 Token</span>
          </span>
          <span className="font-mono font-semibold text-[#B45309]">
            {point.avgTokens.toLocaleString()} tok
            {point.tokStepDelta !== undefined && (
              <span className="ml-1.5 text-[11px] text-[#16A34A]">
                ({point.tokStepDelta > 0 ? '+' : ''}
                {point.tokStepDelta})
              </span>
            )}
          </span>
        </div>
      </div>
    </div>
  );
};

export const EvalTrendChart: React.FC<EvalTrendChartProps> = ({ history, merged }) => {
  const [viewMode, setViewMode] = useState<ChartViewMode>('both');

  const chartData = useMemo<EnrichedHistoryPoint[]>(() => {
    return history.map((pt, index) => {
      const prev = index > 0 ? history[index - 1] : undefined;
      return {
        ...pt,
        evalLabel: `#${index + 1}`,
        accStepDelta: prev ? Number((pt.accuracy - prev.accuracy).toFixed(1)) : undefined,
        tokStepDelta: prev ? pt.avgTokens - prev.avgTokens : undefined,
      };
    });
  }, [history]);

  if (chartData.length === 0) return null;

  const first = chartData[0];
  const last = chartData[chartData.length - 1];
  const totalAccGain = (last.accuracy - first.accuracy).toFixed(1);
  const totalTokenReduction = Math.round(
    ((first.avgTokens - last.avgTokens) / first.avgTokens) * 100
  );

  const minAcc = Math.max(
    60,
    Math.floor((Math.min(...chartData.map((h) => h.accuracy)) - 4) / 5) * 5
  );
  const minTok = Math.max(
    0,
    Math.floor((Math.min(...chartData.map((h) => h.avgTokens)) * 0.85) / 100) * 100
  );
  const maxTok =
    Math.ceil((Math.max(...chartData.map((h) => h.avgTokens)) * 1.08) / 100) * 100;

  const showAcc = viewMode === 'both' || viewMode === 'accuracy';
  const showTok = viewMode === 'both' || viewMode === 'tokens';

  return (
    <div className="px-5 py-4 border-t border-[#F2F2F7] bg-white">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 mb-3">
        <div className="flex items-baseline gap-2.5 flex-wrap">
          <span className="text-[12.5px] font-semibold text-[#1D1D1F]">
            最近 5 次评估性能演进趋势
          </span>
          <span className="text-[11.5px] text-[#6E6E73] tabular-nums">
            准确率累计 <strong className="text-[#007AFF] font-semibold">+{totalAccGain}%</strong>
            <span className="mx-1.5 text-[#D1D5DB]">·</span>
            Token 消耗 <strong className="text-[#16A34A] font-semibold">-{totalTokenReduction}%</strong>
          </span>
        </div>

        <div className="flex items-center justify-between md:justify-end gap-4 flex-wrap">
          <div className="flex items-center gap-3.5 text-[11.5px] text-[#6E6E73]">
            {showAcc && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-3 h-[2px] rounded-full bg-[#007AFF]" />
                <span>准确率 (%)</span>
              </span>
            )}
            {showTok && (
              <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                <span className="w-3 h-0 border-t-2 border-dashed border-[#D97706]" />
                <span>Token 消耗</span>
              </span>
            )}
          </div>

          <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[8px] bg-[#F2F2F7]">
            {(
              [
                { id: 'both', label: '双轴对比' },
                { id: 'accuracy', label: '准确率' },
                { id: 'tokens', label: 'Token' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setViewMode(opt.id)}
                className={`px-2 py-0.5 rounded-[6px] text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  viewMode === opt.id
                    ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="h-[204px] w-full">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart
            data={chartData}
            margin={{ top: 10, right: 12, left: -8, bottom: 2 }}
          >
            <CartesianGrid stroke="#F2F2F7" strokeDasharray="3 3" vertical={false} />
            <XAxis
              dataKey="version"
              axisLine={{ stroke: '#E5E7EB' }}
              tickLine={false}
              tick={{
                fill: '#6E6E73',
                fontSize: 11.5,
                fontFamily: 'ui-monospace, SF Mono, monospace',
              }}
              dy={6}
            />
            {showAcc && (
              <YAxis
                yAxisId="acc"
                orientation="left"
                domain={[minAcc, 100]}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) => `${v}%`}
                tick={{
                  fill: '#007AFF',
                  fontSize: 11,
                  fontFamily: 'ui-monospace, SF Mono, monospace',
                }}
                width={48}
              />
            )}
            {showTok && (
              <YAxis
                yAxisId="tok"
                orientation={showAcc ? 'right' : 'left'}
                domain={[minTok, maxTok]}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) =>
                  v >= 1000 ? `${(v / 1000).toFixed(1)}k` : `${v}`
                }
                tick={{
                  fill: '#D97706',
                  fontSize: 11,
                  fontFamily: 'ui-monospace, SF Mono, monospace',
                }}
                width={48}
              />
            )}
            <ReferenceLine
              x={last.version}
              yAxisId={showAcc ? 'acc' : 'tok'}
              stroke="#007AFF"
              strokeOpacity={0.28}
              strokeDasharray="3 3"
              label={{
                value: merged ? '已合入' : '本次评估',
                position: 'insideTopRight',
                fill: '#007AFF',
                fontSize: 10.5,
                fontWeight: 600,
              }}
            />
            <Tooltip
              content={<TrendTooltip merged={merged} />}
              cursor={{ stroke: '#D1D5DB', strokeWidth: 1, strokeDasharray: '3 3' }}
            />
            {showAcc && (
              <Line
                yAxisId="acc"
                type="monotone"
                dataKey="accuracy"
                name="准确率"
                stroke="#007AFF"
                strokeWidth={2.4}
                dot={{ r: 3.5, fill: '#007AFF', stroke: '#FFFFFF', strokeWidth: 1.8 }}
                activeDot={{ r: 5.5, fill: '#007AFF', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            )}
            {showTok && (
              <Line
                yAxisId="tok"
                type="monotone"
                dataKey="avgTokens"
                name="平均 Token"
                stroke="#D97706"
                strokeWidth={2.2}
                strokeDasharray="5 3"
                dot={{ r: 3.5, fill: '#D97706', stroke: '#FFFFFF', strokeWidth: 1.8 }}
                activeDot={{ r: 5.5, fill: '#D97706', stroke: '#FFFFFF', strokeWidth: 2 }}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
