// Shared storage for articles across API routes
// Use global variable to persist across serverless function invocations
declare global {
  var __articleStorage: Record<string, any> | undefined;
}

if (!global.__articleStorage) {
  global.__articleStorage = {};
}

export const articleStorage = {
  set: (id: string, article: any) => {
    global.__articleStorage![id] = article;
  },
  
  get: (id: string) => {
    return global.__articleStorage![id] || null;
  },
  
  getAll: () => {
    return global.__articleStorage!;
  },
  
  clear: () => {
    global.__articleStorage! = {};
  }
};
