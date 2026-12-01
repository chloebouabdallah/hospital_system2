const express = require('express');
const router = express.Router();
const { authenticate, can } = require('../middleware/auth');
const { moderateReview, getHideReasons } = require('../controllers/review.controller');

const canManage = can((req) => req.user.role === 'admin');

router.get('/hide-reasons', authenticate, canManage, getHideReasons);
router.patch('/:id/hide', authenticate, canManage, moderateReview);

module.exports = router;