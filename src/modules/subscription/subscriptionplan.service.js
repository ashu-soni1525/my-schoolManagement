const { AppError } = require('../../utils/AppError')
const SubscriptionPlan = require('./subscriptionplan.model')

exports.createPlan = async (data) => {
  const plan = await SubscriptionPlan.create(data)
  return plan
}

exports.getAllPlans = async () => {
  return await SubscriptionPlan.find().sort({ createdAt: -1 })
}

exports.getPlanById = async (id) => {
  const plan = await SubscriptionPlan.findById(id)

  if (!plan) {
    throw new AppError(404, 'Subscription plan not found')
  }

  return plan
}

exports.updatePlan = async (id, data) => {
  const plan = await SubscriptionPlan.findByIdAndUpdate(id, data, {
    new: true,
  })

  if (!plan) {
    throw new AppError(404, 'Subscription plan not found')
  }

  return plan
}

exports.deletePlan = async (id) => {
  const plan = await SubscriptionPlan.findByIdAndDelete(id)

  if (!plan) {
    throw new AppError(404, 'Subscription plan not found')
  }

  return true
}
