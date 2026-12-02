const multer = require("multer");

const validStatuses = ["active", "inactive"];

function validId(id) {
    return /^\d+$/.test(String(id)) && Number(id) > 0;
}

const uploadNone = multer().none();

module.exports = {
    validId,
    validStatuses,
    uploadNone,
};
