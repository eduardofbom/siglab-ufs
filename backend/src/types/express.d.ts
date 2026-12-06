import type { Usuario } from "./api";

declare global {
  namespace Express {
    interface Request {
      user?: Usuario;
    }
  }
}

export {};