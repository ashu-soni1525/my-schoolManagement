module.exports = (req, res, next) => {
  if (req.user?.school_id) {
    req.schoolId = req.user.school_id
  }

  next()
}
