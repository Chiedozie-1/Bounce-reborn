// POST /api/track  - the game reports anonymous progress here.
const { rpc, send, parseBody, handleError, clientIp, rateLimit, buildPayload, HttpError } = require("./_lib/core");

module.exports = async function handler(req, res) {
  try {
    if (req.method !== "POST") throw new HttpError(405, "POST only");
    if (Number(req.headers["content-length"] || 0) > 30000) throw new HttpError(413, "Too large");
    const body = parseBody(req);
    const ip = clientIp(req);
    if (!rateLimit("ip:" + ip, 240, 60000)) throw new HttpError(429, "Slow down");
    const payload = buildPayload(body, req);
    if (!rateLimit("pid:" + payload.pid, 40, 60000)) throw new HttpError(429, "Slow down");
    await rpc("ingest", { p: payload });
    return send(res, 204);
  } catch (e) {
    return handleError(res, e);
  }
};
