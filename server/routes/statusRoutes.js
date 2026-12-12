const express = require('express');
const { getPublicStatus } = require('../controllers/statusController');

const router = express.Router();

router.get('/:username', getPublicStatus);

module.exports = router;
