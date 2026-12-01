const express = require('express')
const exigirJSON = require('../middleware/exigirJSON')
const controller = require('../controller/chatbot/chatbotController')
const router = express.Router()
router.use((request, response, next) => { response.set('Cache-Control', 'no-store'); next() })
router.post('/mensagem', exigirJSON, controller.enviarMensagem)
module.exports = router
