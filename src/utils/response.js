module.exports = {
  success: (res, data) => res.json({ success: true, data }),
  error: (res, error, status = 400) =>
    res.status(status).json({ success: false, error }),
};
