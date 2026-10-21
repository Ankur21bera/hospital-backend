import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import validator from "validator";
import userModel from '../Models/userModel.js';
import sendEmail from '../utils/sendEmail.js';
import { v2 as cloudinary } from 'cloudinary';
import doctorModel from '../Models/doctorModel.js';
import appointmentModel from '../Models/AppoinmentModel.js';
import Razorpay from "razorpay";
import crypto from "crypto";
import Stripe from "stripe";
import streamifier from "streamifier";
import contactModel from '../Models/contactModel.js';
import fs from 'fs'
import holidayModel from '../Models/Holidaymodel.js';
import leaveModel from '../Models/Leavemodel.js';


const uploadBufferToCloudinary = (file, options = {}) => {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: "prescriptio_appointment/users",
                resource_type: "image",
                ...options
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }

                resolve(result);
            }
        );

        streamifier
            .createReadStream(file.buffer)
            .pipe(uploadStream);
    });
};

export const registerUser = async(req,res) => {
    try {
        const {name,email,password,phone,gender} = req.body;
        if(!name || !email || !password || !phone || !gender){
            return res.status(400).json({success:false,message:"Please Fill All Required Fields"})
        }
        if(!validator.isEmail(email)){
            return res.status(400).json({success:false,message:"Please Enter Valid Email Address"})
        }
        if(!validator.isStrongPassword(password,{minLength:8,minLowercase:1,minUppercase:1,minNumbers:1,minSymbols:1})){
            return res.status(400).json({success:false,message:"Password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number and one special character"})
        }
        if(!validator.isMobilePhone(phone,"any")){
            return res.status(400).json({success:false,message:"Please Enter Valid Mobile Number"})
        }
        const existingUser = await userModel.findOne({email:email.toLowerCase()});
        if(existingUser){
            return res.status(409).json({success:false,message:"Email Is Already Registered"})
        }
        const hashedPassword = await bcrypt.hash(password,10);
        const user = await userModel.create({
            name,email:email.toLowerCase(),password:hashedPassword,phone,gender
        })
        return res.status(201).json({success:true,message:"Registration Is Successfull",user:{
            id:user._id,
            name:user.name,
            email:user.email,
            phone:user.phone,
            gender:user.gender,
            role:user.role
        }})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const loginUser = async(req,res) => {
    try {
        const {email,password} = req.body;
        if(!email || !password){
            return res.status(400).json({success:false,message:"Please Fill Email And Password"})
        }
        if(!validator.isEmail(email)){
            return res.status(400).json({success:false,message:"Please Enter A Valid Email Address"})
        }
        const user = await userModel.findOne({email:email.toLowerCase()});
        if(!user){
            return res.status(404).json({success:false,message:"Email Is Not Registered"})
        }
        const isPasswordCorrect = await bcrypt.compare(password,user.password);
        if(!isPasswordCorrect){
            return res.status(401).json({success:false,message:"Password Is Wrong"})
        }
        const token = jwt.sign({id:user._id,role:user.role,email:user.email},process.env.JWT_SECRET,{expiresIn:"7d"});
        return res.status(200).json({
            success:true,
            message:"Login Is Successfull",token,
            user:{
                id:user._id,
                name:user.name,
                email:user.email,
                phone:user.phone,gender:user.gender,
                role:user.role
            }
        })
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const forgotPassword = async(req,res) => {
    try {
        const {email} = req.body;
        if(!email){
            return res.status(400).json({success:false,message:"Email Is Required"})
        }
        if(!validator.isEmail(email)){
            return res.status(400).json({success:false,message:"Please Enter Valid Email Address"})
        }
        const user = await userModel.findOne({email:email.toLowerCase()});
        if(!user){
            return res.status(404).json({success:false,message:"Email Is Not Registered"})
        }
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const otpExpiry = new Date(Date.now() + 60 * 1000);
        user.resetOtp = otp;
        user.resetOtpExpires = otpExpiry;
        user.resetVerified = false;
        await user.save();
        await sendEmail(user.email,"Prescripto Appointment - reset password otp",
            `<div>
                <h2>Password Reset OTP</h2>

                <p>Hello ${user.name},</p>

                <p>Your password reset OTP is:</p>

                <h1>${otp}</h1>

                <p>This OTP will expire in 1 minute.</p>

                <p>If you did not request this, please ignore this email.</p>
            </div>`
        );
        return res.status(200).json({success:true,message:"Otp Sent Successfully To Your Email"})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const verifyOtp = async(req,res) => {
    try {
        const {email,otp} = req.body;
        if(!email || !otp){
            return res.status(400).json({succes:false,message:"Email And Otp Is Required"})
        }
        const user = await userModel.findOne({email:email.toLowerCase()});
        if(!user){
            return res.status(404).json({success:false,message:"Email Is Not Registered"})
        }
        if(!user.resetOtpExpires || new Date() > user.resetOtpExpires){
            user.resetOtp = "";
            user.resetOtpExpires = null;
            user.resetVerified = false;
            await user.save();
            return res.status(400).json({success:false,message:"Otp Is Expired Please Resend Again"})
        }
        if(user.resetOtp !== otp){
            return res.status(400).json({success:false,message:"Your Otp Is Incorrect Please Enter Correct Otp"})
        }
        user.resetVerified = true;
        user.resetOtp = "";
        user.resetOtpExpires = null;
        await user.save();
        return res.status(200).json({success:true,message:"Otp Verified Successfully"})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const resendOtp = async(req,res) => {
    try {
        const {email} = req.body;
        if(!email){
            return res.status(400).json({success:false,message:"Email Is Required"})
        }
        const user = await userModel.findOne({email:email.toLowerCase()});
        if(!user){
            return res.status(404).json({success:false,message:"Email Is Not Registered"})
        }
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        user.resetOtp = otp;
        user.resetOtpExpires = new Date(Date.now() + 60 * 1000);
        user.resetVerified =  false;
        await user.save();
         await sendEmail(
            user.email,
            "Hospital Management System - New OTP",
            `
            <div>
                <h2>New Password Reset OTP</h2>

                <p>Hello ${user.name},</p>

                <p>Your new OTP is:</p>

                <h1>${otp}</h1>

                <p>This OTP will expire in 1 minute.</p>
            </div>
            `
        );
        return res.status(200).json({success:true,message:"New Otp Sent Successfully"})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const resetPassword = async(req,res) => {
    try {
        const {email,password,confirmPassword} = req.body;
        if(!email || !password || !confirmPassword){
          return res.status(400).json({success:false,message:"Please Fill All Required Fields"})
        }
        const user = await userModel.findOne({email:email.toLowerCase()});
        if(!user){
            return res.status(404).json({success:false,message:"Email Is Not Registered"})
        }
        if(!user.resetVerified){
            return res.status(403).json({success:false,message:"Please Verify Otp First"})
        }
        if(!validator.isStrongPassword(password,{
            minLength:8,minLowercase:1,minUppercase:1,minNumbers:1,minSymbols:1
        })){
            return res.status(400).json({success:false,message:"Password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number and one special character"})
        }
        if(password !== confirmPassword){
            return res.status(400).json({success:false,message:"Password And Confirm Password Is Not Match"})
        }
        const hashedPassword = await bcrypt.hash(password,10);
        user.password = hashedPassword;
        user.resetVerified =  false;
        user.resetOtp = "";
        user.resetOtpExpires = null;
        await user.save();
        return res.status(200).json({success:true,message:"Password Reset Successfully Please login With Your New Password"})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const getProfile = async(req,res) => {
    try {
        const user = await userModel.findById(req.userId).select("-password -resetOtp -resetOtpExpires -resetVerified");
        if(!user){
            return res.status(404).json({success:false,message:"User Not Found"})
        }
        return res.status(200).json({success:true,user})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
} 


export const updateProfile = async (req, res) => {
    try {
        const { name, phone, address, gender, dob } = req.body;

        const user = await userModel.findById(req.userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User Not Found"
            });
        }

        // Update name
        if (name !== undefined) {
            if (typeof name !== "string" || !name.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Name Cannot Be Empty"
                });
            }

            user.name = name.trim();
        }

        // Update phone
        if (phone !== undefined) {
            const phoneNumber = String(phone).trim();

            if (!validator.isMobilePhone(phoneNumber, "any")) {
                return res.status(400).json({
                    success: false,
                    message: "Please Enter Valid Mobile Number"
                });
            }

            user.phone = phoneNumber;
        }

        // Update address
        if (address !== undefined) {
            let parsedAddress;

            try {
                parsedAddress =
                    typeof address === "string"
                        ? JSON.parse(address)
                        : address;
            } catch (error) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid Address Format"
                });
            }

            if (
                !parsedAddress ||
                typeof parsedAddress !== "object" ||
                Array.isArray(parsedAddress)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid Address Format"
                });
            }

            user.address = {
                line1:
                    typeof parsedAddress.line1 === "string"
                        ? parsedAddress.line1.trim()
                        : "",
                line2:
                    typeof parsedAddress.line2 === "string"
                        ? parsedAddress.line2.trim()
                        : ""
            };
        }

        // Update gender
        if (gender !== undefined) {
            user.gender = gender;
        }

        // Update date of birth
        if (dob !== undefined) {
            user.dob = dob;
        }

        // Upload profile image to Cloudinary
        // Compatible with multer.memoryStorage()
        if (req.file) {
            if (!req.file.mimetype?.startsWith("image/")) {
                return res.status(400).json({
                    success: false,
                    message: "Please Upload a Valid Image"
                });
            }

            const uploadResult = await uploadBufferToCloudinary(
                req.file,
                {
                    folder: "prescriptio_appointment/users"
                }
            );

            if (!uploadResult?.secure_url) {
                return res.status(500).json({
                    success: false,
                    message: "Profile Image Upload Failed"
                });
            }

            user.image = uploadResult.secure_url;
        }

        await user.save();

        return res.status(200).json({
            success: true,
            message: "Profile Updated Successfully",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                image: user.image,
                address: user.address,
                gender: user.gender,
                dob: user.dob,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Update Profile Error:", error);
        return res.status(500).json({
            success: false,
            message: "Something Went Wrong"
        });
    }
};


export const bookAppointment = async(req,res) => {
    try {
        const userId = req.userId;
        const {docId,slotDate,slotTime} = req.body;
        const docData = await doctorModel.findById(docId).select("-password");
        if(!docData){
            return res.json({success:false,message:"Doctor Not Found"})
        }
        if(!docData.available){
            return res.json({success:false,message:"Doctor Is Not Available Please Try Another Date And Slot"})
        }
        let slots_booked = docData.slots_booked || {};
        if(!slots_booked[slotDate]){
            slots_booked[slotDate] = [];
        }
        if(slots_booked[slotDate].length >= 10){
            return res.json({success:false,message:"This Slot Is Full Please Try Another Slot"})
        }
        const alreadyBooked = await appointmentModel.findOne({
            userId,
            docId,
            slotDate,
            slotTime,
            cancelled:{$ne:true},
            isCompleted:{$ne:true}
        })
        if(alreadyBooked){
            return res.json({success:false,message:"You Have Already Booked The Appointment"})
        }
        if(slots_booked[slotDate].includes(slotTime)){
            return res.json({success:false,message:"This Slot Is Already Booked"})
        }
        slots_booked[slotDate].push(slotTime);
        const userData = await userModel.findById(userId).select("-password");
        if(!userData){
            return res.json({success:false,message:"User Not Found"})
        }
        const appointmentData = {
            userId,
            docId,
            userData,docData,amount:docData.fees,slotDate,slotTime,date:Date.now()
        }
        const newAppt = new appointmentModel(appointmentData);
        await newAppt.save();
        await doctorModel.findByIdAndUpdate(docId,{slots_booked});
        try {
            if(userData.email){
                const emailSubject = "Prescripto Appointment"
                const emailHTML =  `<div style="
                        font-family: Arial, sans-serif;
                        max-width: 600px;
                        margin: auto;
                        padding: 30px;
                        border: 1px solid #e5e7eb;
                        border-radius: 12px;
                        background-color: #ffffff;
                    ">
                        <h2 style="
                            color:#2563eb;
                            margin-bottom:20px;
                        ">
                            Appointment Booked Successfully
                        </h2>
                        <p>
                            Hello
                            <strong>
                                ${userData.name}
                            </strong>,
                        </p>
                        <p>
                            Your appointment has been
                            booked successfully.
                        </p>
                        <hr style="
                            border:none;
                            border-top:1px solid #e5e7eb;
                            margin:20px 0;
                        "/>
                        <p>
                            <strong>Doctor:</strong>
                             ${docData.name}
                        </p>
                        <p>
                            <strong>Date:</strong>
                            ${slotDate}
                        </p>
                        <p>
                            <strong>Time:</strong>
                            ${slotTime}
                        </p>
                        <p>
                            <strong>Appointment ID:</strong>
                            ${newAppt._id}
                        </p>
                        <p>
                            <strong>Amount:</strong>
                            ₹${docData.fees}
                        </p>
                        <hr style="
                            border:none;
                            border-top:1px solid #e5e7eb;
                            margin:20px 0;
                        "/>
                        <p>
                            Please reach the hospital
                            on time for your appointment.
                        </p>
                        <p>
                            Thank you for using our
                            Prescripto Appointment.
                        </p>
                    </div>
                   `;
                   await sendEmail(userData.email,emailSubject,emailHTML)
            }
        } catch (emailError) {
            console.log(emailError)
        }
        return res.json({success:true,message:"Appointment Booked Successfully",appoinment:newAppt})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:error.message})
    }
}

export const listAppointment = async(req,res) => {
    try {
        const userId = req.userId;
        if(!userId){
            return res.json({success:false,message:"User Id Is Missing"})
        }
        const appointments = await appointmentModel.find({userId});
        return res.json({success:true,message:"List Appointment Fetched Successfully",appointments})
    } catch (error) {
        console.log(error);
        return res.status(500).json({Success:false,message:"Something Went Wrong"})
    }
}

export const cancelAppointment = async(req,res) => {
    try {
        const {appointmentId} = req.body;
        const userId = req.userId;
        const appointment = await appointmentModel.findById(appointmentId);
        if(!appointment){
            return res.json({success:false,message:"Appointment Not Found"})
        }
        if(appointment.userId.toString() !== userId.toString()){
            return res.json({success:false,message:"Unauthorised Action"})
        }
        if(appointment.cancelled){
            return res.json({success:false,message:"Appointment Is Already Cancelled"})
        }
        if(appointment.isCompleted){
            return res.json({success:false,message:"Your Appointment Is Complete It Cannot Be Cancelled"})
        }
        const {docId,slotDate,slotTime} = appointment;
        const doctor = await doctorModel.findById(docId);
        if(doctor && doctor.slots_booked && doctor.slots_booked[slotDate]){
            doctor.slots_booked[slotDate] = doctor.slots_booked[slotDate].filter((slot)=>slot !== slotTime);
            await doctorModel.findByIdAndUpdate(docId,{slots_booked:doctor.slots_booked})
        }
        appointment.cancelled = true;
        appointment.cancelledBy = "user";
        await appointment.save();
        try {
            if(appointment.userData?.email){
                const emailSubject = "Appointment Cancellation Confirmation";
                const emailHTML = `<div style="
                        font-family: Arial, sans-serif;
                        max-width: 600px;
                        margin: auto;
                        padding: 30px;
                        border: 1px solid #e5e7eb;
                        border-radius: 12px;
                        background-color: #ffffff;
                    ">

                        <h2 style="
                            color:#dc2626;
                            margin-bottom:20px;
                        ">
                            Appointment Cancelled
                        </h2>


                        <p>
                            Hello
                            <strong>
                                ${appointment.userData.name}
                            </strong>,
                        </p>


                        <p>
                            Your appointment has been
                            cancelled successfully.
                        </p>


                        <hr style="
                            border:none;
                            border-top:1px solid #e5e7eb;
                            margin:20px 0;
                        "/>
                        <p>
                            <strong>Doctor:</strong>
                            ${appointment.docData.name}
                        </p>
                        <p>
                            <strong>Date:</strong>
                            ${appointment.slotDate}
                        </p>
                        <p>
                            <strong>Time:</strong>
                            ${appointment.slotTime}
                        </p>
                        <p>
                            <strong>Appointment ID:</strong>
                            ${appointment._id}
                        </p>
                        <hr style="
                            border:none;
                            border-top:1px solid #e5e7eb;
                            margin:20px 0;
                        "/>
                        <p>
                            The appointment slot has
                            been cancelled successfully.
                        </p>
                    </div>
                    `;
                    await sendEmail(appointment.userData.email,emailSubject,emailHTML)
            }

        } catch (emailError) {
             console.log(emailError)
        }
        return res.json({success:true,message:"Appointment Cancelled Successfully"})
    } catch (error) {
        console.log(error);
        res.json({success:false,message:"Something Went Wrong"})
    }
}

export const requestOfflinePayment = async(req,res) => {
    try {
        const {appointmentId} = req.body;
        const userId = req.userId;
        const appointment = await appointmentModel.findById(appointmentId);
        if(!appointment){
            return res.json({success:false,message:"Appointment Is Not Found"})
        }
        if(appointment.userId.toString() !== userId.toString()){
            return res.json({success:false,message:"Unauthorised Action"})
        }
        if(appointment.paymentStatus === "paid"){
            return res.json({success:false,message:"Payment Is Already Completed"})
        }
        appointment.paymentMethod = "offline";
        appointment.paymentStatus = "requested";
        await appointment.save();
        res.json({success:true,message:"Offline Request Sent Successfully"})
    } catch (error) {
        console.log(error);
        res.json({success:false,message:"Something Went Wrong"})
    }
}

export const razorpayInstance = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

export const stripeInstance = new Stripe(
    process.env.STRIPE_KEY_SECRET
);

export const createOrderRazorpay = async (req, res) => {
    try {
        const { appointmentId } = req.body;
        const userId = req.userId;

        if (!process.env.RAZORPAY_KEY_ID ||
            !process.env.RAZORPAY_KEY_SECRET) {
            console.error("Razorpay environment variables are missing");

            return res.status(500).json({
                success: false,
                message: "Payment gateway configuration error"
            });
        }

        if (!appointmentId || !userId) {
            return res.status(400).json({
                success: false,
                message: "Appointment ID is required"
            });
        }

        const appointment = await appointmentModel.findById(
            appointmentId
        );

        if (!appointment || appointment.cancelled) {
            return res.status(404).json({
                success: false,
                message: "Appointment Not Found"
            });
        }

        if (appointment.userId.toString() !== userId.toString()) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized Action"
            });
        }

        if (appointment.paymentStatus === "paid") {
            return res.status(400).json({
                success: false,
                message: "Payment Already Completed"
            });
        }

        const amount = Math.round(Number(appointment.amount) * 100);

        if (!Number.isSafeInteger(amount) || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid Appointment Amount"
            });
        }

        const order = await razorpayInstance.orders.create({
            amount,
            currency: process.env.CURRENCY || "INR",
            receipt: appointment._id.toString()
        });

        return res.status(200).json({
            success: true,
            order
        });

    } catch (error) {
        console.error("Razorpay Create Order Error:", {
            message: error.message,
            statusCode: error.statusCode,
            description: error.error?.description
        });

        return res.status(500).json({
            success: false,
            message: "Unable to create payment order. Please try again."
        });
    }
};
export const verifyRazorpayPayment = async(req,res) => {
    try {
        const {razorpay_order_id,razorpay_payment_id,razorpay_signature} = req.body;
        const generated_signature = crypto.createHmac("sha256",process.env.RAZORPAY_KEY_SECRET).update( razorpay_order_id + "|" + razorpay_payment_id).digest("hex");
        if(generated_signature !== razorpay_signature){
            return res.json({success:false,message:"Invalid Signature"})
        }
        const order = await razorpayInstance.orders.fetch(razorpay_order_id);
        const appointment = await appointmentModel.findById(order.receipt);
        if(!appointment){
            return res.json({success:false,message:"Appointment Not Found"})
        }
        if(appointment.paymentStatus === "paid"){
            return res.json({success:true,message:"Payment Already Verified"})
        }
        appointment.payment = true;
        appointment.paymentMethod = "razorpay";
        appointment.paymentStatus = "paid";
        await appointment.save();
         try {
            await sendEmail(
                appointment.userData.email,
                "Payment Successful - Hospital Appointment",

                `
                <div style="
                    font-family: Arial, sans-serif;
                    max-width: 600px;
                    margin: auto;
                    padding: 25px;
                    border: 1px solid #e5e7eb;
                    border-radius: 10px;
                ">
                    <h2 style="color:#16a34a;">
                        Payment Successful
                    </h2>
                    <p>
                        Dear <strong>${appointment.userData.name}</strong>,
                    </p>
                    <p>
                        Your payment has been successfully received by the hospital.
                    </p>
                    <p>
                        Thank you for completing your payment.
                    </p>
                    <hr>
                    <p>
                        <strong>Appointment Details</strong>
                    </p>
                    <p>
                        Doctor:
                        <strong>${appointment.docData.name}</strong>
                    </p>
                    <p>
                        Date:
                        <strong>${appointment.slotDate}</strong>
                    </p>
                    <p>
                        Time:
                        <strong>${appointment.slotTime}</strong>
                    </p>
                    <p>
                        Amount Paid:
                        <strong>₹${appointment.amount}</strong>
                    </p>
                    <p>
                        Payment Method:
                        <strong>Razorpay</strong>
                    </p>
                    <p>
                        Payment ID:
                        <strong>${razorpay_payment_id}</strong>
                    </p>
                    <p>
                        Appointment ID:
                        <strong>${appointment._id}</strong>
                    </p>
                    <hr>
                    <p>
                        Thank you for choosing our hospital.
                    </p>
                    <p>
                        Regards,<br>
                        <strong>Prescripto Appointment System</strong>
                    </p>
                </div>
                `
            );

        } catch (emailError) {
            console.log(
                "Payment successful but email failed:",
                emailError.message
            );
        }
        return res.json({success:true,message:"Payment Is Successful and Received By Hospital",appointmentId:appointment._id})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const createStripeCheckoutSession = async (req, res) => {
    try {

        const { appointmentId } = req.body;
        const userId = req.userId;

        const appointment = await appointmentModel.findById(
            appointmentId
        );

        if (!appointment || appointment.cancelled) {
            return res.json({
                success: false,
                message: "Appointment Not Found"
            });
        }

        if (
            appointment.userId.toString() !==
            userId.toString()
        ) {
            return res.json({
                success: false,
                message: "Unauthorized Action"
            });
        }

        if (appointment.paymentStatus === "paid") {
            return res.json({
                success: false,
                message: "Payment Already Completed"
            });
        }

        // -----------------------------------------
        // FRONTEND URL
        // No .env required
        // -----------------------------------------

        const frontendUrl =
            req.headers.origin ||
            "http://localhost:5173";

        // -----------------------------------------
        // Create Stripe Checkout Session
        // -----------------------------------------

        const session =
            await stripeInstance.checkout.sessions.create({

                payment_method_types: ["card"],

                line_items: [
                    {
                        price_data: {

                            currency: (
                                process.env.CURRENCY ||
                                "INR"
                            ).toLowerCase(),

                            product_data: {
                                name:
                                    "Prescripto Appointment",

                                description:
                                    `Appointment with Dr. ${appointment.docData.name}`
                            },

                            unit_amount:
                                Math.round(
                                    Number(
                                        appointment.amount
                                    ) * 100
                                )
                        },

                        quantity: 1
                    }
                ],

                mode: "payment",

                customer_email:
                    appointment.userData.email,

                metadata: {
                    appointmentId:
                        appointment._id.toString(),

                    userId:
                        appointment.userId.toString()
                },

                success_url:
                    `${frontendUrl}/payment-success?session_id={CHECKOUT_SESSION_ID}`,

                cancel_url:
                    `${frontendUrl}/payment-failed`
            });

        return res.json({

            success: true,

            sessionId:
                session.id,

            url:
                session.url

        });
    } catch (error) {
        console.error(
            "Stripe Checkout Error:",
            error
        );
        return res.status(500).json({
            success: false,
            message:
                error?.message ||
                "Failed To Create Stripe Checkout Session"

        });
    }
};

export const verifyStripePayment = async (req, res) => {

    try {

        const { sessionId } = req.body;
        const userId = req.userId;

        if (!sessionId) {
            return res.json({
                success: false,
                message: "Stripe Session ID Is Required"
            });
        }

        // -----------------------------------------
        // Get Stripe Session
        // -----------------------------------------

        const session =
            await stripeInstance.checkout.sessions.retrieve(
                sessionId
            );

        if (!session) {
            return res.json({
                success: false,
                message: "Stripe Session Not Found"
            });
        }

        // -----------------------------------------
        // Check Payment Status
        // -----------------------------------------

        if (session.payment_status !== "paid") {

            return res.json({
                success: false,
                message: "Payment Not Completed"
            });

        }

        // -----------------------------------------
        // Get Appointment ID
        // -----------------------------------------

        const appointmentId =
            session.metadata?.appointmentId;

        if (!appointmentId) {

            return res.json({
                success: false,
                message: "Appointment ID Missing"
            });

        }

        // -----------------------------------------
        // Verify User
        // -----------------------------------------

        if (
            session.metadata?.userId !==
            userId.toString()
        ) {

            return res.json({
                success: false,
                message: "Unauthorized Payment Verification"
            });

        }

        // -----------------------------------------
        // Find Appointment
        // -----------------------------------------

        const appointment =
            await appointmentModel.findById(
                appointmentId
            );

        if (!appointment) {

            return res.json({
                success: false,
                message: "Appointment Not Found"
            });

        }

        // -----------------------------------------
        // Verify Appointment Owner
        // -----------------------------------------

        if (
            appointment.userId.toString() !==
            userId.toString()
        ) {

            return res.json({
                success: false,
                message: "Unauthorized Appointment"
            });

        }

        // -----------------------------------------
        // Already Paid
        // -----------------------------------------

        if (
            appointment.paymentStatus === "paid"
        ) {

            return res.json({
                success: true,
                message: "Payment Already Verified",
                appointmentId:
                    appointment._id
            });

        }

        // -----------------------------------------
        // Update Payment
        // -----------------------------------------

        appointment.payment = true;

        appointment.paymentMethod = "stripe";

        appointment.paymentStatus = "paid";

        await appointment.save();

        // -----------------------------------------
        // Send Email
        // -----------------------------------------

        try {

            await sendEmail(
                appointment.userData.email,

                "Payment Successful - Hospital Appointment",

                `
                <div style="
                    font-family: Arial, sans-serif;
                    max-width: 600px;
                    margin: auto;
                    padding: 25px;
                    border: 1px solid #e5e7eb;
                    border-radius: 10px;
                ">

                    <h2 style="color:#16a34a;">
                        Payment Successful
                    </h2>

                    <p>
                        Dear
                        <strong>
                            ${appointment.userData.name}
                        </strong>,
                    </p>

                    <p>
                        Your payment has been successfully received by the hospital.
                    </p>

                    <p>
                        Thank you for completing your payment.
                    </p>

                    <hr>

                    <p>
                        <strong>Appointment Details</strong>
                    </p>

                    <p>
                        Doctor:
                        <strong>
                            ${appointment.docData.name}
                        </strong>
                    </p>

                    <p>
                        Date:
                        <strong>
                            ${appointment.slotDate}
                        </strong>
                    </p>

                    <p>
                        Time:
                        <strong>
                            ${appointment.slotTime}
                        </strong>
                    </p>

                    <p>
                        Amount Paid:
                        <strong>
                            ₹${appointment.amount}
                        </strong>
                    </p>

                    <p>
                        Payment Method:
                        <strong>
                            Stripe
                        </strong>
                    </p>

                    <p>
                        Stripe Payment ID:
                        <strong>
                            ${session.payment_intent || "N/A"}
                        </strong>
                    </p>

                    <p>
                        Appointment ID:
                        <strong>
                            ${appointment._id}
                        </strong>
                    </p>

                    <hr>

                    <p>
                        Thank you for choosing our hospital.
                    </p>

                    <p>
                        Regards,<br>
                        <strong>
                            Hospital Management System
                        </strong>
                    </p>

                </div>
                `
            );

        } catch (emailError) {

            console.log(
                "Payment successful but email failed:",
                emailError.message
            );

        }

        // -----------------------------------------
        // Success Response
        // -----------------------------------------

        return res.json({

            success: true,

            message:
                "Payment Is Successful and Received By Hospital",

            appointmentId:
                appointment._id

        });

    } catch (error) {

        console.error(
            "Stripe Verification Error:",
            error
        );

        return res.status(500).json({

            success: false,

            message:
                error?.message ||
                "Something Went Wrong"

        });
    }
};

const uploadResumeToCloudinary = (file) => {
    return new Promise((resolve,reject)=>{
        const uploadStream = cloudinary.uploader.upload_stream({folder:"hospital_resumes",resource_type:"raw"},(error,result)=>{
            if(error){
                return reject(error)
            }
            resolve(result)
        })
      streamifier.createReadStream(file.buffer).pipe(uploadStream)  
    })
}

export const submitEnquiry = async(req,res) => {
    try {
        const {name,email,phone,question} = req.body;
        if(!name || !email || !phone || !question){
            return res.status(400).json({success:false,message:"Please Fill All Required Fields"})
        }
        if(!validator.isEmail(email)){
            return res.status(400).json({success:false,message:"Please Enter Valid Email Address"})
        }
        const enquiry = await contactModel.create({
            name:name.trim(),
            email:email.trim().toLowerCase(),
            phone:phone.trim(),
            question:question.trim(),
            type:"enquiry",
            status:"new"
        })
        return res.status(201).json({success:true,message:"Your enquiry has been submitted successfully. Our hospital team will contact you soon.",
            enquiry:{
                id:enquiry._id,
                name:enquiry.name,
                email:enquiry.email,
                phone:enquiry.phone,
                question:enquiry.question,
                type:enquiry.type,
                status:enquiry.status,
                createdAt:enquiry.createdAt
            }
        })
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}


export const applyJob = async (req, res) => {
    try {
        const {
            name,
            email,
            phone,
            jobType
        } = req.body;

        // Required fields validation
        if (
            !name?.trim() ||
            !email?.trim() ||
            !phone?.trim() ||
            !jobType?.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Please Fill All Required Fields"
            });
        }

        // Resume validation
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please Upload Resume"
            });
        }

        // PDF validation
        if (
            req.file.mimetype !== "application/pdf" ||
            !req.file.originalname.toLowerCase().endsWith(".pdf")
        ) {
            return res.status(400).json({
                success: false,
                message: "Only PDF Resume Is Allowed"
            });
        }

        // Create safe PDF filename
        const originalName = req.file.originalname
            .replace(/\.pdf$/i, "")
            .replace(/[^a-zA-Z0-9_-]/g, "-")
            .slice(0, 100);

        const publicId = `${Date.now()}-${originalName || "resume"}.pdf`;

        // Upload PDF to Cloudinary
        const result = await new Promise((resolve, reject) => {
            const uploadStream = cloudinary.uploader.upload_stream(
                {
                    resource_type: "raw",
                    folder: "resumes",
                    public_id: publicId,
                    overwrite: false,
                    use_filename: false,
                    unique_filename: false,
                    format: "pdf"
                },
                (error, uploadedFile) => {
                    if (error) {
                        return reject(error);
                    }

                    resolve(uploadedFile);
                }
            );

            streamifier
                .createReadStream(req.file.buffer)
                .pipe(uploadStream);
        });

        // Save career application
        const application = new contactModel({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            phone: phone.trim(),
            jobType: jobType.trim(),
            resume: result.secure_url,
            resumeName: req.file.originalname,
            resumePublicId: result.public_id,
            type: "career",
            status: "new"
        });

        await application.save();

        return res.status(201).json({
            success: true,
            message: "Job Application Submitted Successfully",
            application
        });

    } catch (error) {
        console.error(
            "Apply Job Error:",
            error.message || error
        );

        return res.status(500).json({
            success: false,
            message: "Something Went Wrong",
            error: error.message
        });
    }
};


export const getUserHolidays = async (req, res) => {
    try {
        const holidays = await holidayModel
            .find({})
            .select("date reason")
            .sort({ date: 1 });
        return res.status(200).json({
            success: true,
            total: holidays.length,
            holidays
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Something Went Wrong"
        });
    }
};


export const updateAppointment = async (req, res) => {
    try {
        const userId = req.userId;
        const { appointmentId } = req.params;
        const { slotDate, slotTime } = req.body;
        if (!slotDate || !slotTime) {
            return res.status(400).json({
                success: false,
                message: "New Date And Time Are Required"
            });
        }
        const appointment = await appointmentModel.findOne({
            _id: appointmentId,
            userId
        });
        if (!appointment) {
            return res.status(404).json({
                success: false,
                message: "Appointment Not Found"
            });
        }
        if (appointment.cancelled) {
            return res.status(400).json({
                success: false,
                message: "Cancelled Appointment Cannot Be Updated"
            });
        }
        if (appointment.isCompleted) {
            return res.status(400).json({
                success: false,
                message: "Completed Appointment Cannot Be Updated"
            });
        }
        const docId = appointment.docId;
        const docData = await doctorModel
            .findById(docId)
            .select("-password");
        if (!docData) {
            return res.status(404).json({
                success: false,
                message: "Doctor Not Found"
            });
        }
        if (!docData.available) {
            return res.status(400).json({
                success: false,
                message: "Doctor Is Not Available"
            });
        }
        if (
            appointment.slotDate === slotDate &&
            appointment.slotTime === slotTime
        ) {
            return res.status(400).json({
                success: false,
                message: "You Are Already Booked For This Date And Time"
            });
        }
        const approvedLeave = await leaveModel.findOne({
            doctorId: docId,
            status: "Approved",
            startDate: { $lte: slotDate },
            endDate: { $gte: slotDate }
        });

        if (approvedLeave) {
            return res.status(400).json({
                success: false,
                message: `Doctor Is On Leave From ${approvedLeave.startDate} To ${approvedLeave.endDate}`
            });
        }
        let slots_booked = docData.slots_booked || {};
        if (!slots_booked[slotDate]) {
            slots_booked[slotDate] = [];
        }
        if (slots_booked[slotDate].length >= 10) {
            return res.status(400).json({
                success: false,
                message: "This Slot Is Full Please Try Another Date"
            });
        }
        const slotAlreadyBooked =
            slots_booked[slotDate].includes(slotTime);

        if (slotAlreadyBooked) {
            return res.status(400).json({
                success: false,
                message: "This Slot Is Already Booked"
            });
        }
        const alreadyBooked = await appointmentModel.findOne({
            userId,
            docId,
            slotDate,
            slotTime,
            _id: { $ne: appointmentId },
            cancelled: { $ne: true },
            isCompleted: { $ne: true }
        });

        if (alreadyBooked) {
            return res.status(400).json({
                success: false,
                message: "You Have Already Booked This Appointment"
            });
        }
        const oldDate = appointment.slotDate;
        const oldTime = appointment.slotTime;

        if (slots_booked[oldDate]) {

            slots_booked[oldDate] =
                slots_booked[oldDate].filter(
                    (time) => time !== oldTime
                );

            if (slots_booked[oldDate].length === 0) {
                delete slots_booked[oldDate];
            }
        }

        if (!slots_booked[slotDate]) {
            slots_booked[slotDate] = [];
        }

        slots_booked[slotDate].push(slotTime);
        appointment.slotDate = slotDate;
        appointment.slotTime = slotTime;
        appointment.docData = docData;
        appointment.amount = docData.fees;
        await appointment.save();
        await doctorModel.findByIdAndUpdate(
            docId,
            { slots_booked }
        );
        try {
            const userData = await userModel
                .findById(userId)
                .select("-password");
            if (userData?.email) {
                const emailSubject =
                    "Appointment updated Successfully";

                const emailHTML = `
                    <div style="
                        font-family: Arial, sans-serif;
                        max-width: 600px;
                        margin: auto;
                        padding: 30px;
                        border: 1px solid #e5e7eb;
                        border-radius: 12px;
                        background-color: #ffffff;
                    ">

                        <h2 style="
                            color:#2563eb;
                            margin-bottom:20px;
                        ">
                            Appointment Updated Successfully
                        </h2>

                        <p>
                            Hello
                            <strong>
                                ${userData.name}
                            </strong>,
                        </p>

                        <p>
                            Your appointment has been
                            updated successfully.
                        </p>

                        <hr style="
                            border:none;
                            border-top:1px solid #e5e7eb;
                            margin:20px 0;
                        "/>

                        <p>
                            <strong>Doctor:</strong>
                            ${docData.name}
                        </p>

                        <p>
                            <strong>New Date:</strong>
                            ${slotDate}
                        </p>

                        <p>
                            <strong>New Time:</strong>
                            ${slotTime}
                        </p>

                        <p>
                            <strong>Appointment ID:</strong>
                            ${appointment._id}
                        </p>

                        <p>
                            <strong>Amount:</strong>
                            ₹${docData.fees}
                        </p>

                        <hr style="
                            border:none;
                            border-top:1px solid #e5e7eb;
                            margin:20px 0;
                        "/>

                        <p>
                            Please reach the hospital
                            on time for your appointment.
                        </p>

                        <p>
                            Thank you for using our
                            Hospital Management System.
                        </p>

                    </div>
                `;

                await sendEmail(
                    userData.email,
                    emailSubject,
                    emailHTML
                );
            }

        } catch (emailError) {

            console.log(
                "Update Appointment Email Error:",
                emailError.message
            );

        }

        return res.status(200).json({
            success: true,
            message: "Appointment Updated Successfully",
            appointment
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

export const listDoctors = async(req,res) => {
    try {
        const doctors = await doctorModel.find({}).select("-password");
        return res.status(200).json({
            success:true,
            count:doctors.length,
            doctors
        })
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success:false,
            message:"Something Went Wrong"
        })
    }
}
