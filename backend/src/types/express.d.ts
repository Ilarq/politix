declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        username?: string;
        politicalAffiliation?: string | null;
      };
      auth?: {
        userId: string;
        sessionId?: string;
      };
      sessionID?: string;
    }
  }
}

export {};