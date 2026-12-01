import { app } from './app.js';
import { sseService } from './services/sse.service.js';
import dotenv from 'dotenv';

dotenv.config();

const PORT = parseInt(process.env.PORT || '3000', 10);

const server = app.listen(PORT, () => {
  console.log(`Gym SMS Planner Backend listening on port ${PORT}`);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received. Shutting down gracefully...');
  sseService.destroy();
  server.close(() => {
    process.exit(0);
  });
});
