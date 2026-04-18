import express from "express";
import {
  blockOrUnblockUser,
  changeRole,
  changeUserPassword,
  createUser,
  getAllUsers,
  getUser,
  googleLogin,
  loginUser,
  sendOTP,
  updateUserProfile,
  verifyOTP,
} from "../controller/userController.js";

const userRouter = express.Router();

userRouter.post("/", createUser);
userRouter.post("/login", loginUser);
userRouter.post("/google-login", googleLogin);

userRouter.post("/send-otp", sendOTP);
userRouter.post("/verify-otp", verifyOTP);

userRouter.get("/profile", getUser);
userRouter.put("/", updateUserProfile);
userRouter.post("/update-password", changeUserPassword);

userRouter.get("/all/:pageSize/:pageNumber", getAllUsers);
userRouter.post("/toggle-block", blockOrUnblockUser);
userRouter.post("/toggle-role", changeRole);

export default userRouter;