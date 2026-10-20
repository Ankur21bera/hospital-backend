// import multer from "multer";

// const storage = multer.diskStorage({
//     filename:function(req,file,callback){
//         callback(null,file.originalname)
//     }
// })
// const upload = multer({storage});
// export default upload;

import multer from "multer";
import fs from "fs";

const uploadDir = "uploads";

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({

    destination: function (req, file, callback) {
        callback(null, uploadDir);
    },

    filename: function (req, file, callback) {
        callback(
            null,
            `${Date.now()}-${file.originalname}`
        );
    }

});

const fileFilter = (req, file, callback) => {

    const allowedTypes = [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/webp",
        "application/pdf"
    ];

    if (allowedTypes.includes(file.mimetype)) {
        callback(null, true);
    } else {
        callback(
            new Error(
                "Only JPG, JPEG, PNG, WEBP Images And PDF Files Are Allowed"
            ),
            false
        );
    }

};

const upload = multer({
    storage,
    fileFilter
});

export default upload;