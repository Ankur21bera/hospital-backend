import "dotenv/config";

const normalizeIndianMobile = (mobile) => {
    if (!mobile) {
        return null;
    }
    let number = String(mobile).replace(/\D/g, "");
    if (number.length === 10) {
        return number;
    }
    if (number.startsWith("91") && number.length === 12) {
        return number.substring(2);
    }
    if (number.startsWith("0") && number.length === 11) {
        return number.substring(1);
    }
    return null;
};

const sendSms = async (mobile, message) => {
    try {
        if (!process.env.FAST2SMS_API_KEY) {
            console.log("FAST2SMS_API_KEY is missing");
           return {
                success: false,
                message: "Fast2SMS API Key Missing"
            };
        }
        const normalizedMobile = normalizeIndianMobile(mobile);
        if (!normalizedMobile) {
            console.log("Invalid Mobile Number:", mobile);
            return {
                success: false,
                message: "Invalid Mobile Number"
            };
        }

        if (!message) {
            return {
                success: false,
                message: "SMS Message Is Required"
            };
        }
        const response = await fetch(
            "https://www.fast2sms.com/dev/bulkV2",
            {
                method: "POST",
                headers: {
                    Authorization: process.env.FAST2SMS_API_KEY,
                    accept: "application/json",
                    "content-type": "application/json"
                },

                body: JSON.stringify({
                    route: "q",
                    message: message,
                    numbers: normalizedMobile,
                    sms_details: "1"

                })
            }
        );
        const data = await response.json();
        console.log("Fast2SMS Response:", data);
        if (!response.ok) {
            return {
                success: false,
                message:
                    data.message ||
                    "Fast2SMS Request Failed",
                data
            };
        }
        if (data.return === false) {
            return {
                success: false,
                message:
                    data.message ||
                    "SMS Sending Failed",
                data
            };
        }
        return {
            success: true,
            message: "SMS Sent Successfully",
            data
        };

    } catch (error) {
        console.log(
            "Fast2SMS Error:",
            error.message
        );
        return {
            success: false,
            message: error.message
        };    
    }
};

export default sendSms;