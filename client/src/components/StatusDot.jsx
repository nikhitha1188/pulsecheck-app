import { useEffect, useRef, useState } from 'react';

export default function StatusDot({ status, lastCheckedAt }) {
  const prevCheckedAtRef = useRef(lastCheckedAt);
  const [pulseKey, setPulseKey] = useState(0);

  useEffect(() => {
    if (lastCheckedAt && lastCheckedAt !== prevCheckedAtRef.current) {
      setPulseKey((prev) => prev + 1);
    }
    prevCheckedAtRef.current = lastCheckedAt;
  }, [lastCheckedAt]);

  let tone = 'neutral';
  if (status === 'up') tone = 'up';
  if (status === 'down') tone = 'down';

  return (
    <span className="status-dot-wrap" aria-hidden="true">
      {pulseKey > 0 && <span key={pulseKey} className={`status-dot-ring status-dot-ring-${tone}`} />}
      <span className={`status-dot status-dot-${tone}`} />
    </span>
  );
}
