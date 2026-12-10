const jwt = require("jsonwebtoken");

const JWT_EXPIRES_IN = "8h";

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET || process.env.SESSION_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET or SESSION_SECRET must be at least 32 characters");
  }

  return secret;
};

const signAuthToken = (user) => {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role || "user",
      tv: user.tokenVersion ?? 0
    },
    getJwtSecret(),
    {
      expiresIn: JWT_EXPIRES_IN
    }
  );
};

const verifyAuthToken = (token) => {
  return jwt.verify(token, getJwtSecret());
};

module.exports = {
  getJwtSecret,
  signAuthToken,
  verifyAuthToken
};
