import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { verifyAuthToken } from './jwt.ts';

let ioInstance: SocketIOServer | null = null;

export function initSocketServer(httpServer: HttpServer, allowedOrigins: Set<string>): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin.replace(/\/$/, ''))) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: false,
    },
  });

  io.use((socket, next) => {
    try {
      const token =
        typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token.trim()
          : '';
      if (!token) {
        next(new Error('Authentication required for real-time connection.'));
        return;
      }
      const decoded = verifyAuthToken(token);
      socket.data.user = decoded;
      next();
    } catch {
      next(new Error('Invalid real-time session token.'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.data.user as { userId: string; role: string } | undefined;
    if (user?.userId) {
      socket.join(`user:${user.userId}`);
      if (user.role === 'admin') {
        socket.join('role:admin');
      }
    }
  });

  ioInstance = io;
  return io;
}

export function emitToUser(userId: string | null | undefined, event: string, payload: unknown): void {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
}

export function emitToAdmins(event: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to('role:admin').emit(event, payload);
}
