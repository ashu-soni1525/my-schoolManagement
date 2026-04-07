const multer = require('multer')
const path = require('path')
const fs = require('fs')
const { attachFilePath, createUploader } = require('./createUploader')
const storage = multer.memoryStorage()
const imageMime = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/jpg']

const docMime = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]

const fileFilter = (req, file, cb) => {
  if (!file.originalname.match(/\.(jpg|jpeg|png|gif|pdf|doc|docx)$/i)) {
    return cb(new Error('INVALID_FILE_TYPE'), false)
  }

  cb(null, true)
}

const uploadAssignmanet = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 },
})
const uploadSubmission = multer({
  storage,
  fileFilter,
  limits: { fileSize: 20 * 1024 * 1024 },
})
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

const schoolDoc = [uploadSchoolLogo.fields([{ name: 'schoolLogo', maxCount: 1 }]), attachFilePath]

// NEW middleware
const staffDocuments = [
  uploadStaffDocuments.fields([
    { name: 'aadhar_card', maxCount: 1 },
    { name: 'pan_card', maxCount: 1 },
    { name: 'certificates', maxCount: 10 },
  ]),
  attachFilePath,
]
const attachTempFilePath = (req, res, next) => {
  try {
    if (!req.file) return next()

    const tmpDir = '/tmp'

    const uniqueName =
      Date.now() + '-' + Math.round(Math.random() * 1e9) + path.extname(req.file.originalname)

    const tempPath = path.join(tmpDir, uniqueName)

    fs.writeFileSync(tempPath, req.file.buffer)

    req.file.path = tempPath

    next()
  } catch (err) {
    next(err)
  }
}
module.exports = {
  uploadSchoolLogo,
  schoolDoc,
  uploadStaffDocuments,
  staffDocuments,
  uploadAssignmanet,
  uploadSubmission,
  attachTempFilePath,
}
