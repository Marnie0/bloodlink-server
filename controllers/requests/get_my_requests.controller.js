// GET /api/requests/mine: the logged-in user's own requests, newest first.
// The frontend page (client/src/pages/requester/MyRequestsPage.jsx) expects:
// { status: 200, message, data: { requests: [
//   { id, referenceCode, bloodType, units, pledgedUnits, urgency, status, trust, createdAt,
//     hospital: { name, area }, awaitingConfirmation } ] } }
// awaitingConfirmation = donations the donor marked as done that this requester hasn't confirmed yet.
const get_my_requests = (req, res) => {
  res.json({ message: 'get_my_requests: not built yet' });
};

module.exports = get_my_requests;
