// controller/userController.js
import User from "../models/user.js";
import OTP from "../models/otp.js";

import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import axios from "axios";
import nodemailer from "nodemailer";

/* =========================
   HELPERS
========================= */

function cleanEnv(v) {
  // trims spaces and removes wrapping quotes if present
  const s = String(v ?? "").trim();
  return s.replace(/^['"]|['"]$/g, "");
}

function signToken(user, rememberme = false) {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not set in .env");

  return jwt.sign(
    {
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      image: user.image,
      isEmailVerified: user.isEmailVerified,
    },
    process.env.JWT_SECRET,
    { expiresIn: rememberme ? "30d" : "48h" }
  );
}

export function isAdmin(req) {
  return req.user != null && req.user.role === "admin";
}

/* =========================
   LAZY EMAIL TRANSPORTER (FIXES "Missing credentials for PLAIN")
========================= */

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const GMAIL_USER = cleanEnv(process.env.GMAIL_USER);
  const GMAIL_APP_PASSWORD = cleanEnv(process.env.GMAIL_APP_PASSWORD);

  if (!GMAIL_USER || !GMAIL_APP_PASSWORD) {
    throw new Error(
      "Email service not configured: set GMAIL_USER and GMAIL_APP_PASSWORD in backend .env"
    );
  }

  cachedTransporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true, // 465 = secure
    auth: {
      user: GMAIL_USER,
      pass: GMAIL_APP_PASSWORD,
    },
  });

  return cachedTransporter;
}

/* =========================
   AUTH
========================= */

export async function createUser(req, res) {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const firstName = String(req.body.firstName || "").trim();
    const lastName = String(req.body.lastName || "").trim();
    const password = String(req.body.password || "");

    if (!email) return res.status(400).json({ message: "Email is required" });
    if (!firstName) return res.status(400).json({ message: "First name is required" });
    if (!lastName) return res.status(400).json({ message: "Last name is required" });
    if (!password || password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const exists = await User.findOne({ email });
    if (exists) return res.status(400).json({ message: "User already exists with this email" });

    const hashedPassword = bcrypt.hashSync(password, 10);

    const user = new User({
      email,
      firstName,
      lastName,
      password: hashedPassword,
      role: "customer",
      isBlocked: false,
      isEmailVerified: false,
    });

    await user.save();
    return res.json({ message: "User created successfully" });
  } catch (error) {
    return res.status(500).json({ message: "Error creating user", error: error.message });
  }
}

export async function loginUser(req, res) {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User with given email not found" });

    if (user.isBlocked) {
      return res.status(403).json({
        message: "Your account is blocked. Please contact support for more information.",
      });
    }

    const ok = bcrypt.compareSync(password, user.password);
    if (!ok) return res.status(401).json({ message: "Invalid password" });

    const token = signToken(user, Boolean(req.body.rememberme));
    return res.json({ message: "Login successful", token, role: user.role });
  } catch (error) {
    return res.status(500).json({ message: "Internal server error", error: error.message });
  }
}

export async function googleLogin(req, res) {
  try {
    const googleResponse = await axios.get("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: "Bearer " + req.body.token },
    });

    const email = String(googleResponse.data.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ message: "Google email not found" });

    let user = await User.findOne({ email });

    if (!user) {
      const hashedPassword = bcrypt.hashSync("google-login", 10);

      user = new User({
        email,
        firstName: googleResponse.data.given_name || "",
        lastName: googleResponse.data.family_name || "",
        password: hashedPassword,
        image: googleResponse.data.picture || "",
        isEmailVerified: true,
        role: "customer",
        isBlocked: false,
      });

      await user.save();
    }

    if (user.isBlocked) {
      return res.status(403).json({
        message: "Your account is blocked. Please contact support for more information.",
      });
    }

    const token = signToken(user, true);
    return res.json({ message: "Login successful", token, role: user.role });
  } catch (error) {
    return res.status(500).json({ message: "Error logging in with Google", error: error.message });
  }
}

/* =========================
   PROFILE
========================= */

export function getUser(req, res) {
  if (req.user == null) return res.status(401).json({ message: "Unauthorized" });

  return res.json({
    email: req.user.email,
    firstName: req.user.firstName,
    lastName: req.user.lastName,
    role: req.user.role,
    image: req.user.image,
    isEmailVerified: req.user.isEmailVerified,
  });
}

export async function updateUserProfile(req, res) {
  if (req.user == null) return res.status(401).json({ message: "Unauthorized" });

  try {
    await User.updateOne(
      { email: req.user.email },
      {
        firstName: req.body.firstName,
        lastName: req.body.lastName,
        image: req.body.image,
      }
    );

    const user = await User.findOne({ email: req.user.email });
    const token = signToken(user, false);

    return res.json({ message: "Profile updated successfully", token });
  } catch (error) {
    return res.status(500).json({ message: "Error updating profile", error: error.message });
  }
}

export async function changeUserPassword(req, res) {
  if (req.user == null) return res.status(401).json({ message: "Unauthorized" });

  try {
    const password = String(req.body.password || "");
    if (!password || password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    await User.updateOne({ email: req.user.email }, { password: hashedPassword });

    return res.json({ message: "Password changed successfully" });
  } catch (error) {
    return res.status(500).json({ message: "Error changing password", error: error.message });
  }
}

/* =========================
   FORGOT PASSWORD OTP
========================= */

export async function sendOTP(req, res) {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ message: "Email is required" });

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User with given email not found" });

    // generate OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));

    // store hashed OTP
    const otpHash = bcrypt.hashSync(otp, 10);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await OTP.findOneAndUpdate(
      { email },
      { $set: { otpHash, expiresAt } },
      { upsert: true, new: true }
    );

    const transporter = getTransporter();
    const FROM_EMAIL = cleanEnv(process.env.FROM_EMAIL) || cleanEnv(process.env.GMAIL_USER);

    await transporter.sendMail({
      from: FROM_EMAIL,
      to: email,
      subject: "Your OTP for password reset",
      text: `Your OTP is ${otp}. It is valid for 10 minutes.`,
    });

    return res.json({ message: "OTP sent successfully" });
  } catch (error) {
    console.error("❌ SendOTP Error:", error);
    return res.status(500).json({ message: "Error sending OTP", error: error.message });
  }
}

export async function verifyOTP(req, res) {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const otpCode = String(req.body.otp || "").trim();
    const newPassword = String(req.body.newPassword || "");

    if (!email || !otpCode || !newPassword) {
      return res.status(400).json({ message: "Email, OTP and newPassword are required" });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const otpRecord = await OTP.findOne({ email });
    if (!otpRecord) {
      return res.status(404).json({ message: "OTP not found. Please request a new OTP." });
    }

    if (otpRecord.expiresAt.getTime() < Date.now()) {
      await OTP.deleteOne({ email });
      return res.status(400).json({ message: "OTP expired. Please request a new OTP." });
    }

    const isValid = bcrypt.compareSync(otpCode, otpRecord.otpHash);
    if (!isValid) return res.status(400).json({ message: "Invalid OTP" });

    const hashedPassword = bcrypt.hashSync(newPassword, 10);
    await User.updateOne({ email }, { password: hashedPassword });

    await OTP.deleteOne({ email });

    return res.json({ message: "Password reset successfully" });
  } catch (error) {
    console.error("❌ verifyOTP error:", error);
    return res.status(500).json({ message: "Error verifying OTP", error: error.message });
  }
}

/* =========================
   ADMIN: USERS
========================= */

export async function getAllUsers(req, res) {
  if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });

  try {
    const pageSize = parseInt(req.params.pageSize || "10", 10);
    const pageNumber = parseInt(req.params.pageNumber || "1", 10);

    const numberOfUsers = await User.countDocuments();
    const totalPages = Math.ceil(numberOfUsers / pageSize);

    const users = await User.find({})
      .skip((pageNumber - 1) * pageSize)
      .limit(pageSize);

    return res.json({ users, totalPages });
  } catch (error) {
    return res.status(500).json({ message: "Error getting users", error: error.message });
  }
}

export async function blockOrUnblockUser(req, res) {
  if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });

  const email = String(req.body.email || "").trim().toLowerCase();
  if (!email) return res.status(400).json({ message: "Email is required" });

  if (req.user.email === email) return res.status(400).json({ message: "You cannot block yourself" });

  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User with given email not found" });

    await User.updateOne({ email }, { isBlocked: !user.isBlocked });

    return res.json({
      message: user.isBlocked ? "User unblocked successfully" : "User blocked successfully",
    });
  } catch (error) {
    return res.status(500).json({ message: "Error blocking/unblocking user", error: error.message });
  }
}

export async function changeRole(req, res) {
  if (!isAdmin(req)) return res.status(403).json({ message: "Forbidden" });

  const email = String(req.body.email || "").trim().toLowerCase();
  if (!email) return res.status(400).json({ message: "Email is required" });

  if (req.user.email === email) return res.status(400).json({ message: "You cannot change your own role" });

  try {
    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User with given email not found" });

    const nextRole = user.role === "admin" ? "customer" : "admin";
    await User.updateOne({ email }, { role: nextRole });

    return res.json({
      message:
        user.role === "admin"
          ? "User role changed to customer successfully"
          : "User role changed to admin successfully",
    });
  } catch (error) {
    return res.status(500).json({ message: "Error changing user role", error: error.message });
  }
}