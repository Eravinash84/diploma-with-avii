const express = require('express');
const { getDb, getSettingsMap } = require('../db');
const { BTEUP_BRANCHES, BTEUP_SEMESTERS, MATERIAL_CATEGORIES } = require('../constants/bteup');

const router = express.Router();

router.get('/meta', (_req, res) => {
  try {
    const db = getDb();
    const settings = getSettingsMap(db);

    res.json({
      branches: BTEUP_BRANCHES,
      semesters: BTEUP_SEMESTERS,
      categories: MATERIAL_CATEGORIES,
      settings: {
        site_name: settings.site_name || 'Diploma with Avii',
        tagline: settings.tagline || 'UP Polytechnic (BTEUP) PYQs, Handwritten Notes & Solved Papers',
        whatsapp_number: settings.whatsapp_number || '',
        support_email: settings.support_email || '',
        active_payment_provider: settings.active_payment_provider || 'direct_upi',
        ads_enabled: settings.ads_enabled === 'true',
        adsense_client_id: settings.adsense_client_id || '',
        ad_slot_banner: settings.ad_slot_banner || '',
        notice_banner: settings.notice_banner || '',
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Could not load metadata.', details: err.message });
  }
});

module.exports = router;
