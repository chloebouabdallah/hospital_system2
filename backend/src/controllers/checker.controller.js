const { validateAndNormalize } = require('../services/checker.service');
const { runTriage } = require('../services/triage.service');
const { buildTriageResponse } = require('../services/response.service');


async function submit(req, res) {
  try {
    const result = await validateAndNormalize(req.body);

    if (!result.ok) {
      const body = { error: result.error };
      if (result.details) body.details = result.details;
      return res.status(result.status).json(body);
    }

    const triage = await runTriage(result.normalized);

    const response = await buildTriageResponse(triage, result.normalized);

    const body = { submission: result.normalized, result: response };
    if (process.env.NODE_ENV !== 'production') body.debug = triage;

    return res.status(200).json(body);
  } catch (err) {
    console.error('submit error:', err);
    return res.status(500).json({ error: 'Something went wrong.' });
  }
}

module.exports = { submit };