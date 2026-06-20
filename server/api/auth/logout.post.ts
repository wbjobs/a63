import { defineEventHandler, sendRedirect } from 'h3'
import { clearUserSession } from '~server/utils/session'

export default defineEventHandler(async (event) => {
  clearUserSession(event)
  return sendRedirect(event, '/')
})
