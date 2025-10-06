import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "./models/User.js";

const MONGO = process.env.MONGO_URI;

const run = async () => {
  try {
    await mongoose.connect(MONGO);
    console.log("Connected to Mongo for seeding");

    const username = "admin";
    const plain = "admin123";
    const existing = await User.findOne({ username });
    if (existing) {
      console.log("Admin already exists — skipping");
      process.exit(0);
    }

    const password = await bcrypt.hash(plain, 10);
    const user = new User({ username, password, role: "admin" });
    await user.save();
    console.log("Admin user created => username: admin  password: admin123");
    process.exit(0);
  } catch (err) {
    console.error("Seed error:", err);
    process.exit(1);
  }
};

run();
