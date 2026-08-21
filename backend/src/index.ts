import express from 'express';
import cors from 'cors';
import { config } from './config/env';
import routes from './routes';
import { errorHandler } from './middleware/errorHandler.middleware';
import { ReminderCronService } from './services/reminder-cron.service';

const app = express();

// Middleware
app.use(
  cors({
    origin: [config.clientUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json());

// Request logger in development
if (config.nodeEnv === 'development') {
  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
    next();
  });
}

// Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'CareFlow Healthcare Appointment API',
    timestamp: new Date().toISOString(),
    llmConfigured: !!config.geminiApiKey,
    emailService: config.emailService,
  });
});

// API Routes
app.use('/api', routes);

// Global Error Handler
app.use(errorHandler);

// Start Server & Background Cron Jobs
const server = app.listen(config.port, () => {
  console.log(`🚀 CareFlow Healthcare API running on http://localhost:${config.port}`);
  console.log(`🏥 Environment: ${config.nodeEnv} | Client URL: ${config.clientUrl}`);
  
  // Launch Cron Background Scheduler
  ReminderCronService.startWorkers();
});

export default app;
