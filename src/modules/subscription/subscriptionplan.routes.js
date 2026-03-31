const express = require('express')
const controller = require('./subscriptionplan.controller')

const validationRule = require('../../validations/subscription/subscriptionPlan')

const router = express.Router()

router.post('/', validationRule.validate('addPlan'), controller.create)

router.get('/', controller.getAll)

router.get('/:id', controller.getById)

router.put('/:id', validationRule.validate('updatePlan'), controller.update)

router.patch('/:id', controller.updateStatus)

router.delete('/:id', controller.delete)

module.exports = router
