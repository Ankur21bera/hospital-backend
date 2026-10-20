import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./Config/Mongodb.js";
import connectCloudinary from "./Config/Cloudinary.js";
import authRouter from "./Routes/Userroute.js";
import adminRouter from "./Routes/Adminroute.js";
import doctorRouter from "./Routes/Doctorroute.js";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

connectDB();
connectCloudinary();

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Hospital Management System",
  });
});

app.use("/api/user", authRouter);
app.use("/api/admin", adminRouter);
app.use("/api/doctor", doctorRouter);


// Local development only
if (!process.env.VERCEL) {
  const PORT = process.env.PORT || 4000;

  app.listen(PORT, () => {
    console.log(`Server Is Started ${PORT}`);
  });
}

export default app;


