

const express = require('express');
const router = express.Router();

const superAdminRoute = require('../modules/user/user.routes');

router.get('/', (req, res) => res.json({ status: 'ok' }));

// ✅ FIX HERE
router.use('/super-admin', superAdminRoute);

module.exports = router;