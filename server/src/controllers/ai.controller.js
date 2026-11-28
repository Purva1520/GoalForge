import { aiStatus } from '../services/ai.service.js';
import { previewRoadmap } from '../services/roadmap.service.js';

export async function generateRoadmap(req, res) {
  res.json(await previewRoadmap(req.body, { today: req.today }));
}

export function status(_req, res) {
  res.json(aiStatus());
}
