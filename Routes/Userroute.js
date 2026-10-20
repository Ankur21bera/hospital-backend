import express from 'express';
import {applyJob, bookAppointment, cancelAppointment, createOrderRazorpay, createStripeCheckoutSession, forgotPassword, getProfile, getUserHolidays, listAppointment, listDoctors, loginUser, registerUser, requestOfflinePayment, resendOtp, resetPassword, submitEnquiry, updateAppointment, updateProfile, verifyOtp, verifyRazorpayPayment, verifyStripePayment } from '../Controllers/userController.js';
import authMiddleware from '../Middlewares/authMiddleware.js';
import upload from '../Middlewares/multer.js';


const authRouter = express.Router();

authRouter.post("/register-user",registerUser);
authRouter.post("/login-user",loginUser);
authRouter.post("/forgot-password",forgotPassword);
authRouter.post("/verify-otp",verifyOtp);
authRouter.post("/resend-otp",resendOtp);
authRouter.post("/reset-password",resetPassword);
authRouter.get("/user-profile",authMiddleware,getProfile);
authRouter.put("/update-profile",authMiddleware,upload.single("image"),updateProfile);
authRouter.post("/book-appointment",authMiddleware,bookAppointment);
authRouter.put("/list-appointment",authMiddleware,listAppointment);
authRouter.post("/cancel-appointment",authMiddleware,cancelAppointment);
authRouter.post("/offline-payment",authMiddleware,requestOfflinePayment);
authRouter.post("/create-razorpay",authMiddleware,createOrderRazorpay);
authRouter.post("/verify-razorpay",authMiddleware,verifyRazorpayPayment);
authRouter.post("/create-stripe",authMiddleware,createStripeCheckoutSession);
authRouter.post("/verify-stripe",authMiddleware,verifyStripePayment);
authRouter.post("/submit-enquiry",submitEnquiry);
authRouter.post("/apply-job",upload.single("resume"),applyJob);
authRouter.get("/list-holidays",getUserHolidays)
authRouter.put("/update-booking/:appointmentId",authMiddleware,updateAppointment);
authRouter.get("/list-doctors",listDoctors)

export default authRouter;