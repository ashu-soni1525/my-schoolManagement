const asyncHandler = require('../../utils/asyncHandler')
const AppError = require('../../utils/AppError')

const service = require('./subscriptionplan.service')
const { default: mongoose } = require('mongoose')

module.exports = {
  create: asyncHandler(async (req, res) => {
    const { name, price, duration_days, features } = req.body

    const plan = await service.createPlan({ name, price, duration_days, features })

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
      message: 'Subscription plan fetched',
      data: plans,
    })
  }),

  getById: asyncHandler(async (req, res) => {
    const subscriptionId = req.params.id

    if (!mongoose.Types.ObjectId.isValid(subscriptionId))
      throw new AppError(422, 'Invalid subscription plan id.')

    const plan = await service.getPlanById(req.params.id)

    res.status(200).json({
      success: true,
      message: 'Subscription plan fetched',
      data: plan,
    })
  }),

  update: asyncHandler(async (req, res) => {
    const subscriptionId = req.params.id
    const { name, price, duration_days, features } = req.body

    if (!mongoose.Types.ObjectId.isValid(subscriptionId))
      throw new AppError(422, 'Invalid subscription plan id.')

    const plan = await service.updatePlan(subscriptionId, { name, price, duration_days, features })

    res.status(200).json({
      success: true,
      message: 'Subscription plan updated successfully',
      data: plan,
    })
  }),

  updateStatus: asyncHandler(async (req, res) => {
    const subscriptionId = req.params.id
    const { status } = req.body

    if (!mongoose.Types.ObjectId.isValid(subscriptionId)) {
      throw new AppError(422, 'Invalid subscription plan id.')
    }

    if (!['active', 'inactive'].includes(status)) {
      throw new AppError(400, 'Invalid Status')
    }

    const plan = await service.updatePlan(subscriptionId, { status })

    res.status(200).json({
      success: true,
      message: 'Subscription status updated successfully',
      data: plan,
    })
  }),

  delete: asyncHandler(async (req, res) => {
    const subscriptionId = req.params.id

    if (!mongoose.Types.ObjectId.isValid(subscriptionId))
      throw new AppError(422, 'Invalid subscription plan id.')

    await service.deletePlan(subscriptionId)

    res.status(200).json({
      success: true,
      message: 'Subscription plan deleted successfully',
    })
  }),
}
