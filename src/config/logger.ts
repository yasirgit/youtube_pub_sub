import pino from 'pino';
import { config } from './index.js';

export const logger = pino({
  level: config.logging.level,
  ...(config.server.nodeEnv === 'development' && {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
      },
    },
  }),
  base: {
    env: config.server.nodeEnv,
  },
});

export const createChildLogger = (context: Record<string, unknown>) => {
  return logger.child(context);
};
