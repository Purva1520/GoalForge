import * as analytics from '../services/analytics.service.js';

export async function overview(req, res) {
  res.json(await analytics.overview(req.user, { today: req.today }));
}

export async function activity(req, res) {
  res.json(await analytics.activity(req.user, { today: req.today }));
}
