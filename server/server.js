require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const { startPingJob } = require('./jobs/pingJob');

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`PulseCheck server running on port ${PORT}`);
      startPingJob();
    });
  } catch (err) {
    console.error('Failed to start PulseCheck server:', err.message);
    process.exit(1);
  }
}

startServer();
