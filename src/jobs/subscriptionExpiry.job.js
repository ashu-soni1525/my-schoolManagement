const cron = require('node-cron')
const { syncExpiredSubscriptions } = require('../modules/subscription/subscription.service')

module.exports = async function subscriptionExpiry() {
  cron.schedule('0 0 * * *', async () => {
    console.log('🔄 Running subscription expiry sync...', new Date().toISOString())
    try {
      const result = await syncExpiredSubscriptions()
      console.log(`✅ Processed: ${result.processed}, Updated: ${result.updated}`)
    } catch (error) {
      console.error('❌ Error syncing expired subscriptions:', error)
    }
  })

  console.log('Expiry sync cron job scheduled')
}
