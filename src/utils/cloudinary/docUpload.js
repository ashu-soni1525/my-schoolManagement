const { attachFilePath, createUploader } = require("./createUploader");

const imageMime = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/jpg",
];
const docMime = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
]
const uploadSchoolLogo = createUploader({
  allowedMime: [...imageMime],
  maxSize: 20 * 1024 * 1024,
});
const schoolDoc = [
  uploadSchoolLogo.fields([
    { name: "schoolLogo", maxCount: 1 },
   
  ]),
  attachFilePath,
];

module.exports = {
  uploadSchoolLogo,
  schoolDoc
};