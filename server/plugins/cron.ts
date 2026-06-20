import cron from 'node-cron'
import { syncAllProjects } from '~server/utils/sync'

export default defineNitroPlugin(() => {
  cron.schedule('0 0 * * *', async () => {
    console.log('[Cron] 开始每日 Release 同步:', new Date().toISOString())
    try {
      const results = await syncAllProjects()
      console.log('[Cron] 同步完成:', JSON.stringify(results))
    } catch (error) {
      console.error('[Cron] 同步失败:', error)
    }
  })
})
