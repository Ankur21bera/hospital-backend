import multer from "multer";

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {

    if (file.mimetype.startsWith("image/")) {
        cb(null, true);
    } else {
        cb(new Error("Only Image Files Are Allowed"), false);
    }

};

const doctorUpload = multer({
    storage,
    fileFilter
});

export default doctorUpload;