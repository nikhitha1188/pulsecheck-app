const axios = require('axios');
const cron = require('node-cron');
const Monitor = require('../models/Monitor');
const Check = require('../models/Check');

const PING_TIMEOUT_MS = 10000;
const BATCH_CONCURRENCY = 5;

let isCycleRunning = false;

/**
 * Ping a single monitor URL, persist a Check record, and update the Monitor's latest state.
 * Never throws so one unreachable target cannot crash the background cron worker.
 */
async function pingMonitor(monitor) {
  const start = performance.now();
  let status = 'down';
  let statusCode = null;
  let errorMessage = null;

  try {
    const response = await axios.get(monitor.url, {
      timeout: PING_TIMEOUT_MS,
      maxRedirects: 5,
      maxContentLength: 5 * 1024 * 1024,
      validateStatus: () => true,
      headers: {
        'User-Agent': 'PulseCheck-Monitor/1.0',
      },
    });

    statusCode = response.status;
    if (statusCode >= 200 && statusCode < 400) {
      status = 'up';
    } else {
      status = 'down';
    }
  } catch (err) {
    status = 'down';
    statusCode = null;
    errorMessage = err.code ? `${err.code}: ${err.message}` : err.message;
  }

  const responseTime = Math.max(1, Math.round(performance.now() - start));
  const slowThresholdMs = monitor.slowThresholdMs || 1000;
  if (status === 'up' && responseTime > slowThresholdMs) {
    status = 'degraded';
  }
  const checkedAt = new Date();

  const check = await Check.create({
    monitor: monitor._id,
    status,
    statusCode,
    responseTime,
    errorMessage,
    checkedAt,
  });

  await Monitor.findByIdAndUpdate(monitor._id, {
    lastStatus: status,
    lastCheckedAt: checkedAt,
  });

  return check;
}

/**
 * Run one monitoring cycle across all active monitors with bounded concurrency.
 */
async function runPingCycle() {
  if (isCycleRunning) {
    return;
  }

  isCycleRunning = true;
  try {
    const activeMonitors = await Monitor.find({ isActive: true });

    for (let i = 0; i < activeMonitors.length; i += BATCH_CONCURRENCY) {
      const batch = activeMonitors.slice(i, i + BATCH_CONCURRENCY);
      await Promise.allSettled(batch.map((monitor) => pingMonitor(monitor)));
    }
  } catch (err) {
    console.error('Ping cycle failed:', err.message);
  } finally {
    isCycleRunning = false;
  }
}

/**
 * Schedule the background uptime check job to run every 1 minute.
 */
function startPingJob() {
  const task = cron.schedule('* * * * *', () => {
    runPingCycle();
  });
  console.log('PulseCheck pingJob scheduled (every 1 minute)');
  return task;
}

module.exports = { pingMonitor, runPingCycle, startPingJob };
