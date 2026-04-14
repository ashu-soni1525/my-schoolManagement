const express = require('express')
const routes = require('./routes')
const cors = require('cors')
const helmet = require('helmet')
const compression = require('compression')
require('dotenv').config()

const app = express()
const corsOption = {
  // origin: ['http://localhost:5174', 'http://localhost:5173', 'http://192.168.1.16:5173'],
  origin: '*',
  methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
  exposedHeaders: ['x-access-token'],
}

const subExpiryCron = require('./jobs/subscriptionExpiry.job')
const { syncAcademicSession } = require('./jobs/acedmicSession.job')
const { limiter } = require('./config/rateLimiter')

app.use(cors(corsOption))
app.use(helmet())
app.use(compression())
app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: true, limit: '2mb' }))

app.use(limiter)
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
    return res.status(err.statusCode).json({ status: err.statusCode, message: err.message })
  }

  return res.status(500).json({ status: 500, message: 'Unexpected Error Occured' })
})

//crons
subExpiryCron()
syncAcademicSession()

module.exports = app
