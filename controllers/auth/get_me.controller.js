const get_me = (req, res) => {
  res.status(200).json({ status: 200, message: "Current user", data: { user: req.user } });
};

module.exports = get_me;
