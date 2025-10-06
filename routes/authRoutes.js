import express from "express";
import { register, login } from "../controllers/authController.js";
import { protect, adminOnly } from "../middleware/authMiddleware.js";

const router = express.Router();

// Only admin (authenticated) can create new users via this endpoint
router.post("/register", protect, adminOnly, register);

// Login is public
router.post("/login", login);

export default router;
