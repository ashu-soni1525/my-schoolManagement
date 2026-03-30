module.exports = (err, req, res, next) => {
  // simple error handler
  // eslint-disable-next-line no-console
  console.error(err);
  res.status(500).json({ error: 'Internal Server Error' });
};
