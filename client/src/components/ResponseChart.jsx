import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatShortTime, formatTimestamp } from '../utils/format';

function CustomTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-time">{formatTimestamp(item.checkedAt)}</div>
      <div className="chart-tooltip-row">
        <span>Status:</span>
        <strong
          className={
            item.status === 'up'
              ? 'text-up'
              : item.status === 'degraded'
                ? 'muted'
                : 'text-down'
          }
        >
          {item.status.toUpperCase()} {item.statusCode ? `(${item.statusCode})` : ''}
        </strong>
      </div>
      <div className="chart-tooltip-row">
        <span>Response time:</span>
        <strong>{item.responseTime} ms</strong>
      </div>
    </div>
  );
}

function renderCheckDot({ cx, cy, payload }) {
  const dot =
    payload.status === 'down'
      ? { fill: 'var(--down)', r: 4 }
      : payload.status === 'degraded'
        ? { fill: 'var(--text-muted)', r: 3.5 }
        : { fill: 'var(--up)', r: 3 };

  return <circle cx={cx} cy={cy} fill={dot.fill} r={dot.r} />;
}

export default function ResponseChart({ checks, slowThresholdMs }) {
  if (!checks || checks.length === 0) {
    return (
      <div className="empty-chart">
        No check data recorded yet. Click <strong>Check Now</strong> or wait for the 1-minute ping
        job.
      </div>
    );
  }

  const data = checks.map((check) => ({
    ...check,
    timeLabel: formatShortTime(check.checkedAt),
  }));

  return (
    <div className="chart-wrapper">
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="timeLabel" stroke="var(--text-muted)" fontSize={12} minTickGap={24} />
          <YAxis stroke="var(--text-muted)" fontSize={12} unit=" ms" width={65} />
          <Tooltip content={<CustomTooltip />} />
          {slowThresholdMs > 0 && (
            <ReferenceLine
              y={slowThresholdMs}
              stroke="var(--text-muted)"
              strokeDasharray="4 4"
              ifOverflow="extendDomain"
              label={{
                value: `Slow (${slowThresholdMs} ms)`,
                position: 'insideTopRight',
                fill: 'var(--text-muted)',
                fontSize: 11,
              }}
            />
          )}
          <Area
            type="monotone"
            dataKey="responseTime"
            stroke="var(--up)"
            strokeWidth={2}
            fill="var(--up-soft)"
            dot={renderCheckDot}
            activeDot={{ r: 5 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
