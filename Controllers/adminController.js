import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import validator from "validator";
import adminModel from "../Models/adminModel.js";
import doctorModel from "../Models/doctorModel.js";
import sendEmail from "../utils/sendEmail.js";
import { v2 as cloudinary } from 'cloudinary';
import contactModel from "../Models/contactModel.js";
import holidayModel from "../Models/Holidaymodel.js";
import mongoose from "mongoose";
import appointmentModel from "../Models/AppoinmentModel.js";
import userModel from "../Models/userModel.js";
import leaveModel from "../Models/Leavemodel.js";
import fs from "fs";
import streamifier from "streamifier";


const uploadBufferToCloudinary = (file, options = {}) => {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: "prescriptio-appointment/doctors",
                resource_type: "image",
                ...options,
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

export const createAdmin = async(req,res) => {
    try {
        const email = process.env.ADMIN_EMAIL;
        const password = process.env.ADMIN_PASSWORD;
        if(!email || !password){
            return res.status(500).json({success:false,message:"Admin Credentials Are Not Configured"})
        }
        if(!validator.isEmail(email)){
            return res.status(400).json({success:false,message:"Invalid Admin Email"})
        }
        const existingAdmin = await adminModel.findOne({email:email.toLowerCase()});
        if(existingAdmin){
            return res.status(409).json({success:false,message:"Admin Already Exist"})
        }
        const hashedPassword = await bcrypt.hash(password,10);
        const admin = await adminModel.create({email:email.toLowerCase(),password:hashedPassword});
        return res.status(201).json({success:true,message:"Admin Created Successfully",admin:{id:admin._id,email:admin.email}});
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }

}

export const adminLogin = async(req,res) => {
    try {
        const {email,password} = req.body;
        if(!email || !password){
            return res.status(400).json({success:false,message:"Please Fill Email And Password"})
        }
        if(!validator.isEmail(email)){
            return res.status(400).json({success:false,message:"Please Enter Valid Email Address"})
        }
        const admin = await adminModel.findOne({email:email.toLowerCase()});
        if(!admin){
            return res.status(404).json({success:false,message:"Admin Email Is Not Registered"})
        }
        const passwordCorrect = await bcrypt.compare(password,admin.password);
        if(!passwordCorrect){
            return res.status(401).json({success:false,message:"Your Password Is Incorrect"})
        }
        const token = jwt.sign({id:admin._id,email:admin.email,role:"Admin"},process.env.JWT_SECRET,{expiresIn:"7d"});
        return res.status(200).json({success:true,message:"Admin Login Successfull",token,admin:{id:admin._id,email:admin.email}})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const adminForgotPassword = async(req,res) => {
    try {
        const {email} = req.body;
        if(!email){
            return res.status(400).json({success:false,message:"Please Enter Email Address"})
        }
        if(!validator.isEmail(email)){
            return res.status(400).json({success:false,message:"Please Enter Valid Email Address"})
        }
        const admin = await adminModel.findOne({email:email.toLowerCase()});
        if(!admin){
            return res.status(404).json({success:false,message:"Admin Email Is Not Registered"})
        }
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        admin.resetOtp = otp;
        admin.resetOtpExpiry = new Date(Date.now() + 60 * 1000);
        admin.otpVerified = false;
        await admin.save();
        await sendEmail(admin.email,"prescripto appointment reset password otp",`<div>
                <h2>Admin Password Reset OTP</h2>
                <p>Hello Admin,</p>
                <p>Your password reset OTP is:</p>
                <h1>${otp}</h1>
                <p>This OTP will expire in 1 minute.</p>
                <p>If you did not request this, please ignore this email.</p>
            </div>`);
      return res.status(200).json({success:true,message:"Otp Sent Successfully"});      
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const adminVerifyOtp = async(req,res) => {
    try {
        const {email,otp} = req.body;
        if(!email || !otp){
            return res.status(400).json({success:false,message:"Please Enter Your Otp"})
        }
        const admin = await adminModel.findOne({email:email.toLowerCase()});
        if(!admin){
            return res.status(404).json({success:false,message:"Admin Email Is Not Registered"})
        }
        if(!admin.resetOtpExpiry || new Date() > admin.resetOtpExpiry){
            admin.resetOtp = null;
            admin.resetOtpExpiry = null;
            admin.otpVerified = false;
            await admin.save();
            return res.status(400).json({success:false,message:"Otp Is Expired Please Resend Again"})
        }
        if(admin.resetOtp !== otp){
            return res.status(400).json({success:false,message:"Your Otp Is Incorrect"})
        }
        admin.otpVerified = true;
        admin.resetOtp = null;
        admin.resetOtpExpiry = null;
        await admin.save();
        return res.status(200).json({success:true,message:"Otp Verified Successfully"})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const resendAdminOtp = async(req,res) => {
    try {
        const {email} = req.body;
        if(!email){
            return res.status(400).json({success:false,message:"Email Is Required"})
        }
        const admin = await adminModel.findOne({email:email.toLowerCase()});
        if(!admin){
            return res.status(404).json({success:false,message:"Admin Email Is Not Registered"})
        }
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        admin.resetOtp = otp;
        admin.resetOtpExpiry = new Date(Date.now() + 60 * 1000);
        admin.otpVerified = false;
        await admin.save();
        await sendEmail(admin.email,"prescripto appointment system - new admin otp",
            `<div>
                <h2>New Admin Password Reset OTP</h2>
                <p>Hello Admin,</p>
                <p>Your new OTP is:</p>
                <h1>${otp}</h1>
                <p>This OTP will expire in 1 minute.</p>
            </div>`    
        )
        return res.status(200).json({success:true,message:"New Otp Sent Successfully"})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const adminResetPassword = async(req,res) => {
    try {
        const {email,password,confirmPassword} = req.body;
        if(!email || !password || !confirmPassword){
            return res.status(400).json({success:false,message:"Please Fill All Required Fields"})
        }
        const admin = await adminModel.findOne({email:email.toLowerCase()});
        if(!admin){
            return res.status(404).json({success:false,message:"Admin Email Is Not Registered"})
        }
        if(!admin.otpVerified){
            return res.status(403).json({success:false,message:"Please Verify Otp First"})
        }
        if(!validator.isStrongPassword(password,{minLength:8,minLowercase:1,minUppercase:1,minNumbers:1,minSymbols:1})){
            return res.status(400).json({success:false,message:"Password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number and one special character"})
        }
        if(password !== confirmPassword){
            return res.status(400).json({success:false,message:"Password And Confirm Password Is Not Match"})
        }
        admin.password = await bcrypt.hash(password,10);
        admin.otpVerified = false;
        admin.resetOtp = null;
        admin.resetOtpExpiry = null;
        await admin.save();
        return res.status(200).json({success:true,message:"Password Reset Successfully"})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const addDoctor = async(req,res) => {
    try {
        const {name,email,password,speciality,degree,experience,about,fees,address} = req.body;
        if(!name || !email || !password || !speciality || !degree || !experience || !about || !fees || !address){
            return res.status(400).json({success:false,message:"Please Fill All Required Fields"})
        }
        if(!validator.isEmail(email)){
            return res.status(400).json({success:false,message:"Please Enter Valid Email Address"})
        }
        if(!validator.isStrongPassword(password,{minLength:8,minLowercase:1,minUppercase:1,minNumbers:1,minSymbols:1})){
            return res.status(400).json({success:false,message:"Password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number and one special character"})
        }
        if(!req.file){
            return res.status(400).json({success:false,message:"Doctor Image Is Required"})
        }
        const existingDoctor = await doctorModel.findOne({email:email.toLowerCase()});
        if(existingDoctor){
            return res.status(409).json({success:false,message:"Doctor Email Is Already Registered"})
        }
        let parsedAddress;
        try {
            parsedAddress = typeof address === "string" ? JSON.parse(address) : address;
        } catch (error) {
            return res.status(400).json({success:false,message:"Invalid Address Format"})
        }
    
        const uploadResult = await uploadBufferToCloudinary(req.file);
        const hashedPassword = await bcrypt.hash(password,10);
        const doctor = await doctorModel.create({
            name:name.trim(),
            email:email.toLowerCase(),
            password:hashedPassword,
            image:uploadResult.secure_url,
            speciality,
            degree,
            experience,
            about,
            fees:Number(fees),
            address:parsedAddress,
            available:true,
            date:Date.now()
        })
        return res.status(201).json({success:true,message:"Doctor Added Successfully",doctor:{
            id:doctor._id,
            name:doctor.name,
            email:doctor.email,
            image:doctor.image,
            speciality:doctor.speciality,
            degree:doctor.degree,
            experience:doctor.experience,
            about:doctor.about,
            fees:doctor.fees,
            address:doctor.address,
            available:doctor.available
        }})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const listDoctors = async(req,res) => {
    try {
        const doctors = await doctorModel.find({}).select("-password");
        return res.status(200).json({success:true,count:doctors.length,doctors})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const getDoctor = async(req,res) => {
    try {
        const {id} = req.params;
        const doctor = await doctorModel.findById(id).select("-password");
        if(!doctor){
            return res.status(404).json({success:false,message:"Doctor Not Found"})
        }
        return res.status(200).json({success:true,doctor})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}


export const UpdateDoctor = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            name,
            email,
            password,
            speciality,
            degree,
            experience,
            about,
            fees,
            address,
            available
        } = req.body;

        const doctor = await doctorModel.findById(id);

        if (!doctor) {
            return res.status(404).json({
                success: false,
                message: "Doctor Not Found"
            });
        }

        // Validate email
        if (email && !validator.isEmail(email)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Email"
            });
        }

        // Check duplicate email
        if (email && email.toLowerCase() !== doctor.email) {
            const existingDoctor = await doctorModel.findOne({
                email: email.toLowerCase(),
                _id: { $ne: id }
            });

            if (existingDoctor) {
                return res.status(409).json({
                    success: false,
                    message: "Email Is Already Exist"
                });
            }
        }

        // Update password if provided
        if (password) {
            if (
                !validator.isStrongPassword(password, {
                    minLength: 8,
                    minLowercase: 1,
                    minUppercase: 1,
                    minNumbers: 1,
                    minSymbols: 1
                })
            ) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Password must contain at least 8 characters, one uppercase letter, one lowercase letter, one number and one special character"
                });
            }

            doctor.password = await bcrypt.hash(password, 10);
        }

        // Upload new doctor image to Cloudinary
        // Compatible with multer.memoryStorage()
        if (req.file) {
            const uploadResult = await uploadBufferToCloudinary(req.file);

            if (!uploadResult || !uploadResult.secure_url) {
                return res.status(500).json({
                    success: false,
                    message: "Doctor Image Upload Failed"
                });
            }

            doctor.image = uploadResult.secure_url;
        }

        // Update doctor details
        if (name !== undefined) {
            doctor.name = name.trim();
        }

        if (email !== undefined) {
            doctor.email = email.toLowerCase();
        }

        if (speciality !== undefined) {
            doctor.speciality = speciality;
        }

        if (degree !== undefined) {
            doctor.degree = degree;
        }

        if (experience !== undefined) {
            doctor.experience = experience;
        }

        if (about !== undefined) {
            doctor.about = about;
        }

        if (fees !== undefined) {
            const parsedFees = Number(fees);

            if (!Number.isFinite(parsedFees) || parsedFees < 0) {
                return res.status(400).json({
                    success: false,
                    message: "Please Enter Valid Doctor Fees"
                });
            }

            doctor.fees = parsedFees;
        }

        // Update address
        if (address !== undefined) {
            try {
                doctor.address =
                    typeof address === "string"
                        ? JSON.parse(address)
                        : address;
            } catch (error) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid Address Format"
                });
            }
        }

        // Update availability
        if (available !== undefined) {
            doctor.available =
                available === true || available === "true";
        }

        await doctor.save();

        return res.status(200).json({
            success: true,
            message: "Doctor Updated Successfully",
            doctor: {
                id: doctor._id,
                name: doctor.name,
                email: doctor.email,
                image: doctor.image,
                speciality: doctor.speciality,
                degree: doctor.degree,
                experience: doctor.experience,
                about: doctor.about,
                fees: doctor.fees,
                address: doctor.address,
                available: doctor.available
            }
        });

    } catch (error) {
        console.error("Update Doctor Error:", error);
         console.error("UPDATE DOCTOR ERROR:", error);
    console.error("Error message:", error.message);
    console.error("Error stack:", error.stack);

        return res.status(500).json({
            success: false,
            message: "Something Went Wrong"
        });
    }
};


export const deleteDoctor = async(req,res) => {
    try {
        const {id} = req.params;
        const doctor = await doctorModel.findById(id);
        if(!doctor){
            return res.status(404).json({success:false,message:"Doctor Not Found"})
        }
        await doctorModel.findByIdAndDelete(id);
        return res.status(200).json({success:true,message:"Doctor Deleted Successfully"})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const changeDoctorAvailability = async(req,res) => {
    try {
        const {id} = req.params;
        const doctor = await doctorModel.findById(id);
        if(!doctor){
            return res.status(404).json({success:false,message:"Doctor Not Found"})
        }
        doctor.available = !doctor.available;
        await doctor.save();
        return res.status(200).json({success:true,message:doctor.available ? "Doctor Is Now Available":"Doctor Is Not Available",available:doctor.available})
    } catch (error) {
       console.log(error);
       return res.status(500).json({success:false,message:"Something Went Wrong"}) 
    }
}

export const getAllEnquiries = async(req,res) => {
    try {
        const enquiries = await contactModel.find({type:"enquiry"}).sort({createdAt:-1});
        return res.status(200).json({success:true,message:"All Hospital Enquiry Fetched Successfully",count:enquiries.length,enquiries})
    } catch (error) {
        console.log(error);
        return res.json({success:false,message:"Something Went Wrong"})
    }
}

export const getAllJobApplications = async(req,res) => {
    try {
        const applications = await contactModel.find({type:"career"}).sort({createdAt:-1})
        return res.status(200).json({success:true,message:"Job Application Detail Fetched Successfully",count:applications.length,applications})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const deleteEnquiry = async(req,res) => {
    try {
        const {id} = req.params;
        const enquiry = await contactModel.findOne({_id:id,type:"enquiry"})
        if(!enquiry){
            return res.status(404).json({success:false,message:"Enquiry Not Found"})
        }
        await contactModel.findByIdAndDelete(id);
        return res.status(200).json({success:true,message:"Enquiry Delete Successfully"})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const deleteJobApplication = async(req,res) => {
    try {
        const {id} = req.params;
        const application = await contactModel.findOne({_id:id,type:"career"});
        if(!application){
            return res.status(404).json({success:false,message:"Job Application Is Not Found"})
        }
        if(application.resumePublicId){
            try {
                await cloudinary.uploader.destroy(application.resumePublicId,{resource_type:"raw"})
            } catch (cloudinaryError) {
                 console.log(cloudinaryError)
            }
        }
        await contactModel.findByIdAndDelete(id);
        return res.status(200).json({success:true,message:"Job Application Deleted Successfully"})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const addHoliday = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const {date,reason} = req.body;
        if(!date){
            return res.status(404).json({success:false,message:"Please Enter The Date"})
        }
        const existingHoliday = await holidayModel.findOne({date:date.trim()});
        if(existingHoliday){
            return res.status(409).json({success:false,message:"Holiday Is Already Added"})
        }
        const holiday = new holidayModel({date:date.trim(),reason:reason?reason.trim() : "Holiday"});
        await holiday.save();
        return res.status(201).json({success:true,message:"Holiday Added Successfully",holiday})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const getHolidays = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const holidays = await holidayModel.find({}).sort({date:1})
        return res.json({success:true,total:holidays.length,holidays})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const deleteHoliday = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const {holidayId} = req.params;
        if(!holidayId){
            return res.status(400).json({success:false,message:"Holiday Id Is Required"})
        }
        if(!mongoose.isValidObjectId(holidayId)){
            return res.status(400).json({success:false,message:"Invalid Holiday Id"})
        }
        const holiday = await holidayModel.findByIdAndDelete(holidayId);
        if(!holiday){
            return res.status(404).json({success:false,message:"Holiday Not Found"})
        }
        return res.status(200).json({success:true,message:"Holiday Removed Successfully"})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const getOfflinePaymentRequests = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const appointments = await appointmentModel.find({paymentMethod:"offline",paymentStatus:"requested",cancelled:false}).sort({date:-1});
        return res.status(200).json({success:true,message:"offline request fetched successfully",count:appointments.length,appointments})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const approveOfflinePayment = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const {appointmentId} = req.params;
        const appointment = await appointmentModel.findById(appointmentId);
        if(!appointment){
            return res.status(404).json({success:false,message:"Appointment Not Found"})
        }
        if(appointment.cancelled){
            return res.status(400).json({success:false,message:"Cancelled Appointment Cannot Be Approved For Payment"})
        }
        if(appointment.payment === true || appointment.paymentStatus === "paid"){
            return res.status(400).json({success:false,message:"Payment Already Completed"})
        }
        if(appointment.paymentMethod !== "offline" || appointment.paymentStatus !== "requested"){
            return res.status(400).json({success:false,message:"Offline Payment Request Not Found"})
        }
        appointment.payment = true;
        appointment.paymentMethod = "offline";
        appointment.paymentStatus = "paid";
        appointment.notifications.push({message:"Your Offline Payment Has Been Approved Successfully",read:false});
        await appointment.save();
        if(appointment.userData?.email){
            await sendEmail(appointment.userData.email,"Offline Payment Approved",
                ` <h2>Payment Successful</h2>
                <p>
                    Hello ${appointment.userData.name || "Patient"},
                </p>
                <p>
                    Your offline payment has been approved by the hospital admin.
                </p>
                <p>
                    <strong>Doctor:</strong>
                    ${appointment.docData?.name || ""}
                </p>
                <p>
                    <strong>Appointment Date:</strong>
                    ${appointment.slotDate}
                </p>
                <p>
                    <strong>Appointment Time:</strong>
                    ${appointment.slotTime}
                </p>
                <p>
                    <strong>Amount Paid:</strong>
                    ₹${appointment.amount}
                </p>
                <p>
                    Thank you for choosing our hospital.
                </p>`
            )
        }
        return res.status(200).json({success:true,message:"Offline Payment Approved Successfully",appointment})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
} 

export const rejectOfflinePayment = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const {appointmentId} = req.params;
        const appointment = await appointmentModel.findById(appointmentId);
        if(!appointment){
            return res.status(404).json({success:false,message:"Appointment Not Found"})
        }
        if(appointment.cancelled){
            return res.status(400).json({success:false,message:"Appointment Is Already Cancelled"})
        }
        if(appointment.paymentMethod !== "offline" || appointment.paymentStatus !== "requested"){
          return res.status(400).json({success:false,message:"Offline Payment Request Not Found"})
        }
        appointment.payment = false;
        appointment.paymentMethod = "offline";
        appointment.paymentStatus = "rejected";
        appointment.notifications.push({message:"Your Offline Payment Requested Is Rejected Due To Some Reason",read:false});
        await appointment.save();
        if(appointment.userData?.email){
            await sendEmail(
                appointment.userData.email,
                "offline payment request rejected",
                `<h2>Offline Payment Request Rejected</h2>
                <p>
                    Hello ${appointment.userData.name || "Patient"},
                </p>
                <p>
                    Your offline payment request has been rejected by the hospital admin.
                </p>
                <p>
                    <strong>Doctor:</strong>
                    ${appointment.docData?.name || ""}
                </p>
                <p>
                    <strong>Appointment Date:</strong>
                    ${appointment.slotDate}
                </p>
                <p>
                    <strong>Appointment Time:</strong>
                    ${appointment.slotTime}
                </p>
                <p>
                    Please contact the hospital for more information.
                </p>`
            )
        }
        return res.status(200).json({success:true,message:"Offline Payment Rejected Successfully",appointment})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const getAdminDashboard = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const totalPatients = await userModel.countDocuments({role:"Patient"});
        const totalDoctors = await doctorModel.countDocuments();
        const totalAppointments = await appointmentModel.countDocuments();
        const completedAppointments = await appointmentModel.countDocuments({isCompleted:true,cancelled:false});
        const cancelledAppointments = await appointmentModel.countDocuments({cancelled:true});
        const pendingAppointments = await appointmentModel.countDocuments({cancelled:false,isCompleted:false});
        const paidAppointments = await appointmentModel.countDocuments({payment:true,paymentStatus:"paid"});
        const offlinePaymentRequests = await appointmentModel.countDocuments({paymentMethod:"offline",paymentStatus:"requested",cancelled:false});
        const revenueData = await appointmentModel.aggregate([{$match:{payment:true,paymentStatus:"paid",cancelled:false}},{$group:{_id:null,totalRevenue:{$sum:"$amount"}}}]);
        const totalRevenue = revenueData.length > 0 ? revenueData[0].totalRevenue : 0;
        const recentAppointments = await appointmentModel.find({}).sort({date:-1}).limit(10);
        return res.status(200).json({success:true,dashboard:{totalPatients,totalDoctors,totalAppointments,completedAppointments,cancelledAppointments,pendingAppointments,paidAppointments,offlinePaymentRequests,totalRevenue},recentAppointments})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const getAllPatient = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const {search = ""} = req.query;
        const filter = {role:"Patient"};
        if(search.trim()){
            filter.$or = [
                {
                    name:{
                        $regex:search.trim(),
                        $options:"i"
                    }
                },
                {
                    email: {
                        $regex: search.trim(),
                        $options: "i"
                    }
                },
                {
                    phone: {
                        $regex: search.trim(),
                        $options: "i"
                    }
                }
            ]
        }
        const patients = await userModel.find(filter).select("-password -resetOtp -resetOtpExpires -resetVerified").sort({createdAt:-1});
        return res.status(200).json({success:true,count:patients.length,patients})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const getPatient = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const {patientId} = req.params;
        const patient = await userModel.findOne({_id:patientId,role:"Patient"}).select("-password -resetOtp -resetOtpExpires -resetVerified");
        if(!patient){
            return res.status(404).json({success:false,message:"Patient Not Found"})
        }
        const appointments = await appointmentModel.find({userId:patientId}).sort({date:-1});
        return res.status(200).json({success:true,patient,appointments});
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const getAllAppointments = async (req, res) => {
    try {

        if (!req.adminEmail || req.adminRole !== "Admin") {
            return res.status(403).json({
                success: false,
                message: "Admin Access Required"
            });
        }
        const {search = "",status = ""} = req.query;
        const filter = {};
        if (search.trim()) {
            filter.$or = [
                {
                    "userData.name": {
                        $regex: search.trim(),
                        $options: "i"
                    }
                },
                {
                    "userData.email": {
                        $regex: search.trim(),
                        $options: "i"
                    }
                },
                {
                    "userData.phone": {
                        $regex: search.trim(),
                        $options: "i"
                    }
                },
                {
                    "docData.name": {
                        $regex: search.trim(),
                        $options: "i"
                    }
                },
                {
                    "docData.speciality": {
                        $regex: search.trim(),
                        $options: "i"
                    }
                }
            ];
        }

        if (status === "pending") {
            filter.cancelled = false;
            filter.isCompleted = false;
        } else if (status === "completed") {
            filter.cancelled = false;
            filter.isCompleted = true;
        } else if (status === "cancelled") {
            filter.cancelled = true;
        } else if (status === "paid") {
            filter.payment = true;
            filter.paymentStatus = "paid";
        } else if (status === "offline-requested") {
            filter.paymentMethod = "offline";
            filter.paymentStatus = "requested";
            filter.cancelled = false;
        } else if (status === "offline-rejected") {
            filter.paymentMethod = "offline";
            filter.paymentStatus = "rejected";
        }
        const appointments = await appointmentModel.find(filter).sort({date: -1});
        return res.status(200).json({
            success: true,
            count: appointments.length,
            appointments
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Something Went Wrong"
        });
    }
};

export const getAdminAppointment = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const {appointmentId} = req.params;
        const appointment = await appointmentModel.findById(appointmentId);
        if(!appointment){
            return res.status(404).json({success:false,message:"Appointment Not Found"})
        }
        return res.status(200).json({success:true,appointment});
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const adminCancelAppointment = async (req, res) => {
    try {
        if (!req.adminEmail || req.adminRole !== "Admin") {
            return res.status(403).json({
                success: false,
                message: "Admin Access Required"
            });
        }
        const { appointmentId } = req.params;
        const appointment =
        await appointmentModel.findById(appointmentId);
        if (!appointment) {
            return res.status(404).json({
                success: false,
                message: "Appointment Not Found"
            });
        }
        if (appointment.cancelled) {
            return res.status(400).json({
                success: false,
                message: "Appointment Already Cancelled"
            });
        }
        if (appointment.isCompleted) {
            return res.status(400).json({
                success: false,
                message:"Completed Appointment Cannot Be Cancelled"
            });
        }
        const doctor =
            await doctorModel.findById(
                appointment.docId
            );
        if (
            doctor &&
            doctor.slots_booked &&
            doctor.slots_booked[
                appointment.slotDate
            ]
        ) {
            doctor.slots_booked[
                appointment.slotDate
            ] =
                doctor.slots_booked[
                    appointment.slotDate
                ].filter(
                    slot =>
                        slot !== appointment.slotTime
                );
            await doctorModel.findByIdAndUpdate(
                appointment.docId,
                {
                    slots_booked:
                        doctor.slots_booked
                }
            );
        }
        appointment.cancelled = true;
        appointment.cancelledBy = "admin";
        appointment.notifications.push({
            message:
                `Your appointment with Dr. ${
                    appointment.docData?.name || "Doctor"
                } on ${
                    appointment.slotDate
                } at ${
                    appointment.slotTime
                } has been cancelled by hospital admin. Please contact the hospital for further information.`,
            read: false
        });
        await appointment.save();
        if (appointment.userData?.email) {
            await sendEmail(
                appointment.userData.email,
                "Appointment Cancelled By Hospital",
                `
                <h2>Appointment Cancelled</h2>
                <p>
                    Hello ${
                        appointment.userData.name ||
                        "Patient"
                    },
                </p>
                <p>
                    We are sorry to inform you that your appointment has been cancelled by the hospital admin.
                </p>
                <p>
                    <strong>Doctor:</strong>
                    ${
                        appointment.docData?.name ||
                        ""
                    }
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
                    Please contact the hospital if you need further information.
                </p>
                <p>
                    Thank you.
                </p>
                `
            );
        }
        return res.status(200).json({success: true,message:"Appointment Cancelled Successfully",appointment});
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

export const markAppointmentCompleted = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const {appointmentId} = req.params;
        const appointment = await appointmentModel.findById(appointmentId);
        if(!appointment){
            return res.status(404).json({success:false,message:"Appointment Not Found"})
        }
        if(appointment.cancelled){
            return res.status(400).json({success:false,message:"Cancelled Appointment Not Approved For Complete"})
        }
        if(appointment.isCompleted){
            return res.status(400).json({success:false,message:"Appointment Already Completed"})
        }
        appointment.isCompleted = true;
        appointment.notifications.push({message:`Your appointment with ${appointment.docData?.name || "Doctor"} has been completed successfully. Thank you for visiting our hospital.`,read: false});
        await appointment.save();
        if(appointment.userData?.email){
            await sendEmail(appointment.userData.email,"Appointment Completed",
                `<h2>Appointment Completed</h2>
                <p>
                    Hello ${
                        appointment.userData.name ||
                        "Patient"
                    },
                </p>
                <p>
                    Your appointment has been completed successfully.
                </p>
                <p>
                    <strong>Doctor:</strong>
                    ${
                        appointment.docData?.name ||
                        ""
                    }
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
                    Thank you for visiting our hospital.
                </p>
                <p>
                    We appreciate your trust and hope to serve you again.
                </p>
                <p>
                    <strong>Thank You!</strong>
                </p>`
            )
        }
        return res.status(200).json({success:false,message:"Appointment Mark Completed Successfully",appointment});
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const updateHoliday = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const {id} = req.params;
        const {date,reason} = req.body;
        const holiday = await holidayModel.findById(id);
        if(!holiday){
            return res.status(404).json({success:false,message:"Holiday Not Found"})
        }
        if(date && date !== holiday.date){
            const existingHoliday = await holidayModel.findOne({date,_id:{$ne:id}});
            if(existingHoliday){
                return res.status(400).json({success:false,message:"Holiday Already Exist For This Date"})
            }
            holiday.date = date;
        }
        if(reason !== undefined){
            holiday.reason = reason;
        }
        await holiday.save();
        return res.status(200).json({success:true,message:"Holiday Updated Successfully",holiday});
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const getAllLeaves = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const {status,search = "",leaveType} = req.query;
        const filter = {};
        if(status){
            filter.status = status;
        }
        if(leaveType){
            filter.leaveType = leaveType;
        }
        if (search.trim()) {
            filter.$or = [
                {
                    doctorName: {
                        $regex: search.trim(),
                        $options: "i",
                    },
                },

                {
                    doctorEmail: {
                        $regex: search.trim(),
                        $options: "i",
                    },
                },
            ];
        }
        const leaves = await leaveModel.find(filter).sort({createdAt:-1});
        return res.status(200).json({success:true,count:leaves.length,leaves})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const getPendingLeaves = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const leaves = await leaveModel.find({status:"Pending"}).sort({createdAt:1});
        return res.status(200).json({success:true,count:leaves.length,leaves})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const getSingleLeave = async (req, res) => {
    try {

        if (!req.adminEmail || req.adminRole !== "Admin") {
            return res.status(403).json({
                success: false,
                message: "Admin Access Required",
            });
        }
        const {
            leaveId,
        } = req.params;

        const leave = await leaveModel.findById(
            leaveId
        );

        if (!leave) {
            return res.status(404).json({
                success: false,
                message: "Leave Application Not Found",
            });
        }


        const appointments =
            await appointmentModel.find({
                docId: leave.doctorId,
                cancelled: false,
            });


        const conflictingAppointments =
            appointments.filter((appointment) => {

                const appointmentDate =
                    normalizeAppointmentDate(
                        appointment.slotDate
                    );


                if (!appointmentDate) {
                    return false;
                }


                return (
                    appointmentDate >= leave.startDate &&
                    appointmentDate <= leave.endDate
                );
            });


        return res.status(200).json({
            success: true,

            leave,

            appointmentConflict:
                conflictingAppointments.length > 0,

            conflictCount:
                conflictingAppointments.length,
            conflictingAppointments,
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Something Went Wrong",
        });
    }
};


export const approveLeave = async (req, res) => {
    try {
        if (!req.adminEmail || req.adminRole !== "Admin") {
            return res.status(403).json({
                success: false,
                message: "Admin Access Required",
            });
        }
        const {
            leaveId,
        } = req.params;
        const {
            adminRemark = "",
            forceApprove = false,
        } = req.body;
        const leave = await leaveModel.findById(
            leaveId
        );
        if (!leave) {
            return res.status(404).json({
                success: false,
                message: "Leave Application Not Found",
            });
        }
        if (leave.status !== "Pending") {
            return res.status(400).json({
                success: false,
                message:
                    "Only Pending Leave Can Be Approved",
            });
        }
        const overlappingLeave = await leaveModel.findOne({
                _id: {
                    $ne: leave._id,
                },
                doctorId: leave.doctorId,
                status: "Approved",
                startDate: {
                    $lte: leave.endDate,
                },
                endDate: {
                    $gte: leave.startDate,
                },
            });
        if (overlappingLeave) {
            return res.status(409).json({
                success: false,
                message:"Doctor Already Has An Approved Leave In This Date Range",
                overlappingLeave,
            });
        }
        const appointments = await appointmentModel.find({
                docId: leave.doctorId,
                cancelled: false,
                isCompleted: false,
            });
        const conflictingAppointments = appointments.filter((appointment) => {
                const appointmentDate =
                    normalizeAppointmentDate(
                        appointment.slotDate
                    );
                if (!appointmentDate) {
                    return false;
                }
                return (
                    appointmentDate >= leave.startDate &&
                    appointmentDate <= leave.endDate
                );
            });
        if (
            conflictingAppointments.length > 0 &&
            forceApprove !== true
        ) {
            return res.status(409).json({
                success: false,
                message:"Existing Appointments Found. Review Conflicts Before Approval.",
                appointmentConflict: true,
                conflictCount:conflictingAppointments.length,
                conflictingAppointments,
                requireForceApprove: true,
            });
        }
        leave.status = "Approved";
        leave.adminRemark =adminRemark.trim();
        leave.approvedAt =new Date();
        leave.approvedBy =req.adminEmail;
        await leave.save();
        return res.status(200).json({
            success: true,
            message:"Leave Approved Successfully",
            leave,
            appointmentConflict:conflictingAppointments.length > 0,
            conflictCount:conflictingAppointments.length,
        });

    } catch (error) {
        console.log(error);
        return res.status(500).json({
            success: false,
            message: "Something Went Wrong",
        });
    }
};

export const rejectLeave = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const {leaveId} = req.params;
        const {adminRemark = ""} = req.body;
        if(!adminRemark.trim()){
            return res.status(400).json({success:false,message:"Admin Remark Is Required While Rejecting Leave"})
        }
        const leave = await leaveModel.findById(leaveId);
        if(!leave){
            return res.status(404).json({success:false,message:"Leave Application Not Found"})
        }
        if(leave.status !== "Pending"){
            return res.status(400).json({success:false,message:"Only Pending Leave Can be Rejected"})
        }
        leave.status = "Rejected";
        leave.adminRemark = adminRemark.trim();
        leave.rejectedAt = new Date();
        await leave.save();
        return res.status(200).json({success:true,message:"Leave Rejected Successfully",leave})
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

export const cancelApprovedLeave = async(req,res) => {
    try {
        if(!req.adminEmail || req.adminRole !== "Admin"){
            return res.status(403).json({success:false,message:"Admin Access Required"})
        }
        const {leaveId} = req.params;
        const {adminRemark = ""} = req.body;
        const leave = await leaveModel.findById(leaveId);
        if(!leave){
            return res.status(404).json({success:false,message:"Leave Application Not Found"})
        }
        if(leave.status !== "Approved"){
            return res.status(400).json({success:false,message:"Only Approved Leave Can Be Cancelled"})
        }
        leave.status = "Cancelled";
        leave.cancelledAt = new Date();
        if(adminRemark.trim()){
            leave.adminRemark = adminRemark.trim()
        }
        await leave.save();
        return res.status(200).json({success:false,message:"Approved Leaved Cancelled Successfully",leave});
    } catch (error) {
        console.log(error);
        return res.status(500).json({success:false,message:"Something Went Wrong"})
    }
}

const normalizeAppointmentDate = (slotDate) => {
    if (!slotDate) {
        return null;
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(slotDate)) {
        return slotDate;
    }
    if (/^\d{2}_\d{2}_\d{4}$/.test(slotDate)) {
        const [
            day,
            month,
            year,
        ] = slotDate.split("_");
        return `${year}-${month}-${day}`;
    }
    if (/^\d{2}-\d{2}-\d{4}$/.test(slotDate)) {
        const [
            day,
            month,
            year,
        ] = slotDate.split("-");
        return `${year}-${month}-${day}`;
    }
    return null;
};
