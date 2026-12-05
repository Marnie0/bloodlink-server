const express = require('express');
const authenticate = require('../../middleware/authentication.middleware');
const get_notifications = require('../../controllers/notifications/get_notifications.controller');
const mark_read = require('../../controllers/notifications/mark_read.controller');
const mark_all_read = require('../../controllers/notifications/mark_all_read.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', get_notifications);
router.patch('/read-all', mark_all_read);
router.patch('/:id/read', mark_read);

module.exports = router;
