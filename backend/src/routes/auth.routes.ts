import { Router } from "express";
import { authController } from "../controllers/auth.controller";
import { authenticate } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validate.middleware";
import { loginSchema, refreshSchema } from "../schemas/auth.schemas";

export const authRoutes = Router();

authRoutes.get("/demo-accounts", authController.demoAccounts);
authRoutes.post("/login", validateBody(loginSchema), authController.login);
authRoutes.post("/refresh", validateBody(refreshSchema), authController.refresh);
authRoutes.get("/me", authenticate, authController.me);
authRoutes.post("/logout", authenticate, authController.logout);
