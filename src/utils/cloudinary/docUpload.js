const { attachFilePath, createUploader } = require('./createUploader')

const imageMime = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/jpg']

const docMime = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]

// School logo uploader
const uploadSchoolLogo = createUploader({
  allowedMime: [...imageMime],
  maxSize: 20 * 1024 * 1024,
})

// NEW → Staff document uploader
const uploadStaffDocuments = createUploader({
  allowedMime: [...imageMime, ...docMime],
  maxSize: 20 * 1024 * 1024,
})

const schoolDoc = [
  uploadSchoolLogo.fields([{ name: 'schoolLogo', maxCount: 1 }]),
  attachFilePath,
]

// NEW middleware
const staffDocuments = [
  uploadStaffDocuments.fields([
    { name: 'aadhar_card', maxCount: 1 },
    { name: 'pan_card', maxCount: 1 },
    { name: 'certificates', maxCount: 10 },
  ]),
  attachFilePath,
]

module.exports = {
  uploadSchoolLogo,
  schoolDoc,
  uploadStaffDocuments,
  staffDocuments,
}