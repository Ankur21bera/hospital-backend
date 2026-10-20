import express from 'express';
import { applyLeave, cancelLeave, changeDoctorAvailability, doctorCancelAppointment, doctorCompleteAppointment, doctorDashboard, doctorLogin, doctorProfile, getCancelledApppointments, getCompletedAppointments, getDoctorAppointment, getDoctorAppointments, getDoctorPatient, getDoctorPatients, getMyLeaves, getSingleLeave, getTodayAppointments, getUpcomingAppointments, updateDoctorProfile } from '../Controllers/doctorController.js';
import doctorMiddleware from '../Middlewares/doctorMiddleware.js';
import doctorUpload from '../Middlewares/Doctormulter.js';



const doctorRouter = express.Router();

doctorRouter.post("/doctor-login",doctorLogin);
doctorRouter.get("/doctor-profile",doctorMiddleware,doctorProfile);
doctorRouter.put("/doctor-update",doctorMiddleware,doctorUpload.single("image"),updateDoctorProfile);
doctorRouter.put("/change-availability",doctorMiddleware,changeDoctorAvailability);
doctorRouter.get("/doctor-dashboard",doctorMiddleware,doctorDashboard);
doctorRouter.get("/appointments",doctorMiddleware,getDoctorAppointments);
doctorRouter.get("/appointments/today",doctorMiddleware,getTodayAppointments);
doctorRouter.get("/appointments/upcoming",doctorMiddleware,getUpcomingAppointments);
doctorRouter.get("/appointments/completed",doctorMiddleware,getCompletedAppointments);
doctorRouter.get("/appointments/cancelled",doctorMiddleware,getCancelledApppointments);
doctorRouter.get("/appointments/:appointmentId",doctorMiddleware,getDoctorAppointment);
doctorRouter.put("/appointments/cancel/:appointmentId",doctorMiddleware,doctorCancelAppointment);
doctorRouter.put("/appointments/complete/:appointmentId",doctorMiddleware,doctorCompleteAppointment);
doctorRouter.get("/patients",doctorMiddleware,getDoctorPatients);
doctorRouter.get("/patients/:patientId",doctorMiddleware,getDoctorPatient);
doctorRouter.post("/apply-leave",doctorMiddleware,applyLeave);
doctorRouter.get("/leave-list",doctorMiddleware,getMyLeaves);
doctorRouter.get("/leave-list/:leaveId",doctorMiddleware,getSingleLeave);
doctorRouter.put("/cancel-leave/:leaveId",doctorMiddleware,cancelLeave)

export default doctorRouter;



