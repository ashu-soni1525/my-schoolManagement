const asyncHandler = require('../../utils/asyncHandler')
const AppError = require('../../utils/AppError')

const service = require('./subscriptionplan.service')

module.exports = {
  create: asyncHandler(async (req, res) => {
    const { name, price, duration_days, features } = req.body

    if (!name || !price || !duration_days || !features) {
      throw new AppError(400, 'All fields are required')
    }

    const plan = await service.createPlan(req.body)

    res.status(201).json({
      success: true,
      message: 'Subscription plan created successfully',
      data: plan,
    })
  }),

  getAll: asyncHandler(async (req, res) => {
    const plans = await service.getAllPlans()

    res.status(200).json({
      success: true,
      data: plans,
    })
  }),

  getById: asyncHandler(async (req, res) => {
    const plan = await service.getPlanById(req.params.id)

    res.status(200).json({
      success: true,
      data: plan,
    })
  }),

  update: asyncHandler(async (req, res) => {
    const plan = await service.updatePlan(req.params.id, req.body)

    res.status(200).json({
      success: true,
      message: 'Subscription plan updated successfully',
      data: plan,
    })
  }),

  delete: asyncHandler(async (req, res) => {
    await service.deletePlan(req.params.id)

    res.status(200).json({
      success: true,
      message: 'Subscription plan deleted successfully',
    })
  }),
}
