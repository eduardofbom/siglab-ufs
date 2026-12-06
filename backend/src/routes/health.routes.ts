import { Router } from "express";
import { pool } from "../config/db";

const router = Router();

// GET /api/health
router.get("/", async (_req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT version() AS postgres_version"
    );

    res.status(200).json({
      status: "ok",
      database: "connected",
      postgresVersion: result.rows[0].postgres_version,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    next(error);
  }
});

export default router;