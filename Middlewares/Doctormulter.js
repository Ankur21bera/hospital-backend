
import multer from "multer";
const storage = multer.memoryStorage();

const imageFilter = (req, file, callback) => {
    const allowedTypes = [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
    ];

    if (allowedTypes.includes(file.mimetype)) {
        callback(null, true);
    } else {
        callback(
            new Error("Only JPG, JPEG, PNG and WEBP images are allowed"),
            false
        );
    }
};

const doctorUpload = multer({
    storage,
    fileFilter: imageFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB
    },
});

export default doctorUpload;
