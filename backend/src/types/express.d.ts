import { Request as ExpressRequest, Response as ExpressResponse } from 'express';
import { User } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
    interface Response extends ExpressResponse {}
  }
} 