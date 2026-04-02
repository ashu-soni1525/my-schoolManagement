const cron = require('node-cron')
const { syncAcademicSessions } = require('../modules/academic_session/academic_session.service')

module.exports = {
  syncAcademicSession: async () => {
    cron.schedule('0 0 * * *', async () => {
      console.log('🔄 Running academic session sync...', new Date().toISOString())
      try {
        const result = await syncAcademicSessions()
        console.log(`✅ Processed: ${result.processed}, Updated: ${result.updated}`)
      } catch (error) {
        console.error('❌ Error syncing sessions:', error)
      }
    })

    console.log('Session sync cron job scheduled')
  },
}
