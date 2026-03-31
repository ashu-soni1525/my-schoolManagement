const express = require('express')
const bodyParser = require('body-parser')
const routes = require('./routes')
require('dotenv').config()

const app = express()

app.use(bodyParser.json())
app.use(bodyParser.urlencoded({ extended: true }))

app.use('/api', routes)

app.use(function (req, res) {
  res.status(404).json({
    status: 404,
    message: "Sorry can't find that!",
    data: {},
  })
})
// centralized error handler
app.use(function (err, req, res, next) {
  console.log(err.stack)
  if (err.isOperational) {
    return res.status(err.statusCode).json({ status: err.statusCode, message: err.messagereq })
  }

  return res.status(500).json({ status: 500, message: 'Unexpected Error Occured' })
})

module.exports = app
