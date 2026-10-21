import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import validator from "validator";
import { v2 as cloudinary } from "cloudinary";
import doctorModel from "../Models/doctorModel.js";
import appointmentModel from "../Models/AppoinmentModel.js";
import sendEmail from "../utils/sendEmail.js";
import userModel from "../Models/userModel.js";
import leaveModel from "../Models/Leavemodel.js";
import streamifier from "streamifier";

export const doctorLogin = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res
        .status(400)
        .json({ success: false, message: "Please Enter Email And Password" });
    }
    if (!validator.isEmail(email)) {
      return res
        .status(400)
        .json({ success: false, message: "Please Enter Valid Email Address" });
    }
    const doctor = await doctorModel.findOne({ email: email.toLowerCase() });
    if (!doctor) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor Is Not Found" });
    }
    const isMatch = await bcrypt.compare(password, doctor.password);
    if (!isMatch) {
      return res
        .status(401)
        .json({ success: false, message: "Password Is Incorrect" });
    }
    const token = jwt.sign(
      { doctorId: doctor._id, email: doctor.email, role: "Doctor" },
      process.env.JWT_SECRET,
      { expiresIn: "7d" },
    );
    return res.status(200).json({
      success: true,
      message: "Doctor Login Successfull",
      token,
      doctor: {
        id: doctor._id,
        name: doctor.name,
        email: doctor.email,
        image: doctor.image,
        speciality: doctor.speciality,
        degree: doctor.degree,
        experience: doctor.experience,
        about: doctor.about,
        available: doctor.available,
        fees: doctor.fees,
        address: doctor.address,
      },
    });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

export const doctorProfile = async (req, res) => {
  try {
    const doctor = await doctorModel.findById(req.doctorId).select("-password");
    if (!doctor) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor Not Found" });
    }
    return res.status(200).json({ success: true, doctor });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

export const updateDoctorProfile = async (req, res) => {
  try {
    const doctor = await doctorModel.findById(req.doctorId);
    if (!doctor) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor Not Found" });
    }
    const {
      name,
      phone,
      speciality,
      degree,
      experience,
      about,
      fees,
      address,
    } = req.body;
    if (name !== undefined) {
      if (!name.trim()) {
        return res
          .status(400)
          .json({ success: false, message: "Doctor Name Cannot Be Empty" });
      }
      doctor.name = name.trim();
    }
    if (phone !== undefined) {
      if (!validator.isMobilePhone(String(phone), "any")) {
        return res
          .status(400)
          .json({ success: false, message: "Please Enter Valid Phone Number" });
      }
      doctor.phone = phone;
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
      if (Number(fees) < 0) {
        return res
          .status(400)
          .json({ success: false, message: "Please Enter Valid Fees Number" });
      }
      doctor.fees = Number(fees);
    }
    if (address !== undefined) {
      if (typeof address === "string") {
        try {
          doctor.address = JSON.parse(address);
        } catch (error) {
          doctor.address = { line1: address };
        }
      } else {
        doctor.address = address;
      }
    }
    if (req.file) {
      const uploadImage = () => {
        return new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              folder: "prescripto_appointment/doctors",
              resource_type: "image",
            },
            (error, result) => {
              if (error) {
                reject(error);
              } else {
                resolve(result);
              }
            },
          );
          stream.end(req.file.buffer);
        });
      };
      const result = await uploadImage();
      doctor.image = result.secure_url;
    }
    await doctor.save();
    const updatedDoctor = await doctorModel
      .findById(req.doctorId)
      .select("-password");
    return res
      .status(200)
      .json({
        success: true,
        message: "Profile Updated Successfully",
        doctor: updatedDoctor,
      });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

export const changeDoctorAvailability = async (req, res) => {
  try {
    const { available } = req.body;
    if (typeof available !== "boolean") {
      return res
        .status(400)
        .json({ success: false, message: "Available Must Be True And False" });
    }
    const doctor = await doctorModel.findById(req.doctorId);
    if (!doctor) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor Is Not Found" });
    }
    doctor.available = available;
    await doctor.save();
    return res
      .status(200)
      .json({
        success: true,
        message: available
          ? "Doctor Is Now Available"
          : "Doctor Is Now Unavailable",
        available: doctor.available,
      });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};


export const doctorDashboard = async (req, res) => {
  try {
    const doctorId = String(req.doctorId);

    const appointments = await appointmentModel.find({
      docId: doctorId,
    });

    const totalAppointments = appointments.length;

    const completedAppointments = appointments.filter(
      (item) => item.isCompleted === true
    ).length;

    const cancelledAppointments = appointments.filter(
      (item) => item.cancelled === true
    ).length;

    const pendingAppointments = appointments.filter(
      (item) =>
        item.cancelled !== true &&
        item.isCompleted !== true
    ).length;

    const paidAppointments = appointments.filter(
      (item) =>
        item.payment === true &&
        item.paymentStatus === "paid"
    );

    const totalRevenue = paidAppointments.reduce(
      (total, item) => total + Number(item.amount || 0),
      0
    );

    // Today's date in YYYY-MM-DD format
    const today = new Date();

    const todayString = `${today.getFullYear()}-${String(
      today.getMonth() + 1
    ).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    // Today's appointments
    const todayAppointments = appointments.filter(
      (item) => item.slotDate === todayString
    );

    // Future appointments that are not cancelled/completed
    const upcomingAppointments = appointments.filter((item) => {
      return (
        item.cancelled !== true &&
        item.isCompleted !== true &&
        item.slotDate > todayString
      );
    });

    // Most recent appointments
    const recentAppointments = [...appointments]
      .sort((a, b) => {
        const dateA = new Date(a.date || 0).getTime();
        const dateB = new Date(b.date || 0).getTime();

        return dateB - dateA;
      })
      .slice(0, 10);

    return res.status(200).json({
      success: true,
      dashboard: {
        totalAppointments,
        todayAppointments: todayAppointments.length,
        upcomingAppointments: upcomingAppointments.length,
        completedAppointments,
        cancelledAppointments,
        pendingAppointments,
        totalPatients: new Set(
          appointments.map((item) => String(item.userId))
        ).size,
        totalRevenue,
      },
      recentAppointments,
    });
  } catch (error) {
    console.error("Doctor dashboard error:", error);

    return res.status(500).json({
      success: false,
      message: "Something Went Wrong",
    });
  }
};


export const getDoctorAppointments = async (req, res) => {
  try {
    const doctorId = String(req.doctorId);
    const { status = "all", search = "", date = "" } = req.query;
    const appointments = await appointmentModel
      .find({ docId: doctorId })
      .sort({ date: -1 });
    let filteredAppointments = appointments;
    if (status === "completed") {
      filteredAppointments = filteredAppointments.filter(
        (item) => item.isCompleted === true,
      );
    } else if (status === "cancelled") {
      filteredAppointments = filteredAppointments.filter(
        (item) => item.cancelled === true,
      );
    } else if (status === "paid") {
      filteredAppointments = filteredAppointments.filter(
        (item) => item.payment === true && item.paymentStatus === "paid",
      );
    } else if (status === "offline-requested") {
      filteredAppointments = filteredAppointments.filter(
        (item) =>
          item.paymentMethod === "offline" &&
          item.paymentStatus === "requested",
      );
    }
    if (date.trim()) {
      filteredAppointments = filteredAppointments.filter(
        (item) => item.slotDate === date.trim(),
      );
    }
    if (search.trim()) {
      const searchText = search.trim().toLowerCase();
      filteredAppointments = filteredAppointments.filter((item) => {
        const name = item.userData?.name?.toLowerCase() || "";
        const email = item.userData?.email?.toLowerCase() || "";
        const phone = item.userData?.phone?.toLowerCase() || "";
        return (
          name.includes(searchText) ||
          email.includes(searchText) ||
          phone.includes(searchText)
        );
      });
    }
    return res
      .status(200)
      .json({
        success: true,
        count: filteredAppointments.length,
        appointments: filteredAppointments,
      });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

export const getTodayAppointments = async (req, res) => {
  try {
    const today = new Date();

    // Match database format: YYYY-MM-DD
    const todayString = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, "0"),
      String(today.getDate()).padStart(2, "0"),
    ].join("-");

    const doctorId = String(req.doctorId);

    const appointments = await appointmentModel
      .find({
        docId: doctorId,
        slotDate: todayString,
      })
      .sort({ slotTime: 1 });

    return res.status(200).json({
      success: true,
      date: todayString,
      count: appointments.length,
      appointments,
    });
  } catch (error) {
    console.error("Get Today's Appointments Error:", error);

    return res.status(500).json({
      success: false,
      message: "Something Went Wrong",
    });
  }
};

export const getUpcomingAppointments = async (req, res) => {
  try {
    const today = new Date();
    const appointments = await appointmentModel
      .find({
        docId: String(req.doctorId),
        cancelled: false,
        isCompleted: false,
      })
      .sort({ date: 1, slotTime: 1 });
    const upcoming = appointments.filter((item) => {
      const parts = String(item.slotDate || "").split(/[-_/]/);
      if (parts.length !== 3) {
        return true;
      }
      let appointmentDate;
      if (parts[0].length === 4) {
        appointmentDate = new Date(
          Number(parts[0]),
          Number(parts[1]) - 1,
          Number(parts[2]),
        );
      } else {
        appointmentDate = new Date(
          Number(parts[2]),
          Number(parts[1]) - 1,
          Number(parts[0]),
        );
      }
      appointmentDate.setHours(23, 59, 59, 999);
      return appointmentDate >= today;
    });
    return res
      .status(200)
      .json({ success: true, count: upcoming.length, appointments: upcoming });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

export const getCompletedAppointments = async (req, res) => {
  try {
    const appointments = await appointmentModel
      .find({ docId: String(req.doctorId), isCompleted: true })
      .sort({ date: -1 });
    return res
      .status(200)
      .json({ success: true, count: appointments.length, appointments });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

export const getCancelledApppointments = async (req, res) => {
  try {
    const appointments = await appointmentModel
      .find({ docId: String(req.doctorId), cancelled: true })
      .sort({ date: -1 });
    return res
      .status(200)
      .json({ success: true, count: appointments.length, appointments });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

export const getDoctorAppointment = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const appointment = await appointmentModel.findOne({
      _id: appointmentId,
      docId: String(req.doctorId),
    });
    if (!appointment) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment Not Found" });
    }
    return res.status(200).json({ success: true, appointment });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

export const doctorCancelAppointment = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const appointment = await appointmentModel.findOne({
      _id: appointmentId,
      docId: String(req.doctorId),
    });
    if (!appointment) {
      return res
        .status(404)
        .json({ success: false, message: "Appointment Not Found" });
    }
    if (appointment.cancelled) {
      return res
        .status(400)
        .json({ success: false, message: "Appointment Already Cancelled" });
    }
    if (appointment.isCompleted) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Completed Appointment Cannot Be Cancelled",
        });
    }
    const doctor = await doctorModel.findById(req.doctorId);
    if (doctor) {
      const bookedSlots = doctor.slots_booked || {};
      if (bookedSlots[appointment.slotDate]) {
        bookedSlots[appointment.slotDate] = bookedSlots[
          appointment.slotDate
        ].filter((slot) => slot !== appointment.slotTime);
        doctor.slots_booked = bookedSlots;
        await doctor.save();
      }
    }
    appointment.cancelled = true;
    appointment.cancelledBy = "doctor";
    appointment.notifications.push({
      message: `Your appointment with Dr. ${doctor?.name || "Doctor"} on ${appointment.slotDate} at ${appointment.slotTime} has been cancelled by the doctor.`,
      read: false,
    });
    await appointment.save();
    const patientEmail =
      appointment.userData?.email ||
      (await userModel.findById(appointment.userId))?.email;
    if (patientEmail) {
      await sendEmail(
        patientEmail,
        "Appointment Cancelled By Doctor",
        `<div style="font-family:Arial,sans-serif">
                    <h2>Appointment Cancelled</h2>
                    <p>Hello ${appointment.userData?.name || "Patient"},</p>
                    <p>
                        Your appointment has been cancelled by the doctor.
                    </p>
                    <p>
                        <strong>Doctor:</strong>
                        ${doctor?.name || "Doctor"}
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
                        Please book another appointment if required.
                    </p>
                </div>`,
      );
    }
    return res
      .status(200)
      .json({
        success: true,
        message: "Appointment Cancelled Successfully",
        appointment,
      });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

export const doctorCompleteAppointment = async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const appointment = await appointmentModel.findOne({
      _id: appointmentId,
      docId: String(req.doctorId),
    });
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: "Appointment Not Found",
      });
    }
    if (appointment.cancelled) {
      return res.status(400).json({
        success: false,
        message: "Cancelled Appointment Cannot Be Completed",
      });
    }
    if (appointment.isCompleted) {
      return res.status(400).json({
        success: false,
        message: "Appointment Already Completed",
      });
    }
    const doctor = await doctorModel.findById(req.doctorId);
    appointment.isCompleted = true;
    appointment.notifications.push({
      message: `Your appointment with Dr. ${doctor?.name || "Doctor"} has been marked as completed.`,
      read: false,
    });

    await appointment.save();
    const patientEmail =
      appointment.userData?.email ||
      (await userModel.findById(appointment.userId))?.email;

    if (patientEmail) {
      await sendEmail(
        patientEmail,
        "Appointment Completed",
        `
                <div style="font-family:Arial,sans-serif">
                    <h2>Appointment Completed</h2>
                    <p>
                        Hello ${appointment.userData?.name || "Patient"},
                    </p>
                    <p>
                        Your appointment with
                        <strong>${doctor?.name || "Doctor"}</strong>
                        has been completed successfully.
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
                        Thank you for using our hospital service.
                    </p>
                </div>
               `,
      );
    }
    return res.status(200).json({
      success: true,
      message: "Appointment Completed Successfully",
      appointment,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      success: false,
      message: "Something Went Wrong",
    });
  }
};

export const getDoctorPatients = async (req, res) => {
  try {
    const appointments = await appointmentModel
      .find({ docId: String(req.doctorId) })
      .sort({ date: -1 });
    const patientIds = [
      ...new Set(appointments.map((item) => String(item.userId))),
    ];
    const patients = await userModel
      .find({ _id: { $in: patientIds }, role: "Patient" })
      .select("-password -resetOtp -resetOtpExpires -resetVerified")
      .sort({ createdAt: -1 });
    const patientData = patients.map((patient) => {
      const patientsAppointment = appointments.filter(
        (item) => String(item.userId) === String(patient._id),
      );
      return {
        ...patient.toObject(),
        totalAppointments: patientsAppointment.length,
        completedAppointments: patientsAppointment.filter(
          (item) => item.isCompleted === true,
        ).length,
        cancelledAppointments: patientsAppointment.filter(
          (item) => item.cancelled === true,
        ).length,
        lastAppointment: patientsAppointment[0] || null,
      };
    });
    return res
      .status(200)
      .json({
        success: true,
        count: patientData.length,
        patients: patientData,
      });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

export const getDoctorPatient = async (req, res) => {
  try {
    const { patientId } = req.params;
    const patient = await userModel
      .findOne({
        _id: patientId,
        role: "Patient",
      })
      .select("-password -resetOtp -resetOtpExpires -resetVerified");
    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient Not Found",
      });
    }
    const appointments = await appointmentModel
      .find({
        userId: String(patientId),
        docId: String(req.doctorId),
      })
      .sort({ date: -1 });
    if (!appointments.length) {
      return res.status(403).json({
        success: false,
        message: "This Patient Has No Appointment With You",
      });
    }
    const completedAppointments = appointments.filter(
      (item) => item.isCompleted === true,
    );
    return res.status(200).json({
      success: true,
      patient: {
        id: patient._id,
        name: patient.name,
        email: patient.email,
        phone: patient.phone,
        gender: patient.gender,
        dob: patient.dob,
        address: patient.address,
        image: patient.image,
      },
      appointmentHistory: appointments,
      previousCompletedAppointments: completedAppointments,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).json({
      success: false,
      message: "Something Went Wrong",
    });
  }
};

export const applyLeave = async (req, res) => {
  try {
    if (!req.doctorId) {
      return res
        .status(403)
        .json({ success: false, message: "Doctor Access Required" });
    }
    const { leaveType, startDate, endDate, reason } = req.body;
    if (!leaveType || !startDate || !endDate || !reason) {
      return res
        .status(400)
        .json({ success: false, message: "All Leave Fields Are Required" });
    }
    const validLeaveTypes = [
      "Casual Leave",
      "Sick Leave",
      "Emergency Leave",
      "Personal Leave",
      "Other",
    ];
    if (!validLeaveTypes.includes(leaveType)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid Leave Type" });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      return res.status(400).json({
        success: false,
        message: "Start Date Must Be In YYYY-MM-DD Format",
      });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
      return res.status(400).json({
        success: false,
        message: "End Date Must Be In YYYY-MM-DD Format",
      });
    }
    const start = new Date(`${startDate}T00:00:00`);
    const end = new Date(`${endDate}T23:59:59`);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ success: false, message: "Invalid Date" });
    }
    if (start > end) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Start Date Cannot Be After End Date",
        });
    }
    if (!reason.trim()) {
      return res
        .status(400)
        .json({ success: false, message: "Leave Reason Cannot Be Empty" });
    }
    const doctor = await doctorModel
      .findById(req.doctorId)
      .select("name email");
    if (!doctor) {
      return res
        .status(404)
        .json({ success: false, message: "Doctor Not Found" });
    }
    const existingLeave = await leaveModel.findOne({
      doctorId: req.doctorId,
      status: { $in: ["Pending", "Approved"] },
      startDate: { $lte: endDate },
      endDate: { $gte: startDate },
    });
    if (existingLeave) {
      return res
        .status(409)
        .json({
          success: false,
          message:
            "You Already Have A Pending Or Approved Leave In This Date Range",
          existingLeave,
        });
    }
    const appointments = await appointmentModel.find({
      docId: req.doctorId,
      cancelled: false,
      isCompleted: false,
    });
    const conflictingAppointments = appointments.filter((appointment) => {
      const appointmentDate = normalizeAppointmentDate(appointment.slotDate);
      if (!appointmentDate) {
        return false;
      }
      return appointmentDate >= startDate && appointmentDate <= endDate;
    });
    const leave = await leaveModel.create({
      doctorId: req.doctorId,
      doctorName: doctor.name,
      doctorEmail: doctor.email,
      leaveType,
      startDate,
      endDate,
      reason: reason.trim(),
      status: "Pending",
    });
    return res
      .status(201)
      .json({
        success: true,
        message: "Leave Application Submitted Successfully",
        leave,
        appointmentConflict: conflictingAppointments.length > 0,
        conflictCount: conflictingAppointments.length,
        conflictingAppointments,
      });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

export const getMyLeaves = async (req, res) => {
  try {
    if (!req.doctorId) {
      return res
        .status(403)
        .json({ success: false, message: "Doctor Access Required" });
    }
    const { status, leaveType } = req.query;
    const filter = { doctorId: req.doctorId };
    if (status) {
      filter.status = status;
    }
    if (leaveType) {
      filter.leaveType = leaveType;
    }
    const leaves = await leaveModel.find(filter).sort({ createdAt: -1 });
    return res
      .status(200)
      .json({ success: true, count: leaves.length, leaves });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

export const getSingleLeave = async (req, res) => {
  try {
    if (!req.doctorId) {
      return res
        .status(403)
        .json({ success: false, message: "Doctor Access Required" });
    }
    const { leaveId } = req.params;
    const leave = await leaveModel.findOne({
      _id: leaveId,
      doctorId: req.doctorId,
    });
    if (!leave) {
      return res
        .status(404)
        .json({ success: false, message: "Leave Application Not Found" });
    }
    return res.status(200).json({ success: true, leave });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

export const cancelLeave = async (req, res) => {
  try {
    if (!req.doctorId) {
      return res
        .status(403)
        .json({ success: false, message: "Doctor Access Required" });
    }
    const { leaveId } = req.params;
    const leave = await leaveModel.findOne({
      _id: leaveId,
      doctorId: req.doctorId,
    });
    if (!leave) {
      return res
        .status(404)
        .json({ success: false, message: "Leave Not Found" });
    }
    if (leave.status !== "Pending") {
      return res
        .status(200)
        .json({
          success: false,
          message: "Only Pending Leave Can Be Cancelled",
        });
    }
    leave.status = "Cancelled";
    leave.cancelledAt = new Date();
    await leave.save();
    return res
      .status(200)
      .json({
        success: true,
        message: "Leave Application Cancelled Successfully",
        leave,
      });
  } catch (error) {
    console.log(error);
    return res
      .status(500)
      .json({ success: false, message: "Something Went Wrong" });
  }
};

const normalizeAppointmentDate = (slotDate) => {
  if (!slotDate) {
    return null;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(slotDate)) {
    return slotDate;
  }
  if (/^\d{2}_\d{2}_\d{4}$/.test(slotDate)) {
    const [day, month, year] = slotDate.split("_");
    return `${year}-${month}-${day}`;
  }
  if (/^\d{2}-\d{2}-\d{4}$/.test(slotDate)) {
    const [day, month, year] = slotDate.split("-");

    return `${year}-${month}-${day}`;
  }
  return null;
};
