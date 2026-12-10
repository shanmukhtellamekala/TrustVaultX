const isProduction =
  process.env.NODE_ENV === "production" ||
  process.env.RENDER === "true";

const getCookieOptions = () => ({
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  path: "/"
});

module.exports = {
  isProduction,
  getCookieOptions
};
