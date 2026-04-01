const express = require('express')
const controller = require('./subscriptionplan.controller')

const validationRule = require('../../validations/subscription/subscriptionPlan')
const { protectSuperAdmin } = require('../../middleware/auth.middleware')

const router = express.Router()

router.post('/', protectSuperAdmin, validationRule.validate('addPlan'), controller.create)

router.get('/', protectSuperAdmin, controller.getAll)

router.get('/:id', protectSuperAdmin, controller.getById)

router.put('/:id', protectSuperAdmin, validationRule.validate('updatePlan'), controller.update)

router.patch('/:id', protectSuperAdmin, controller.updateStatus)

router.delete('/:id', protectSuperAdmin, controller.delete)

module.exports = router
