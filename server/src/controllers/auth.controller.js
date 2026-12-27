const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/auth.service');

const register = asyncHandler(async (req, res) => {
  const data = await authService.registerUser(req.body);
  res.status(201).json({
    success: true,
    data
  });
});

const login = asyncHandler(async (req, res) => {
  const data = await authService.loginUser(req.body, req);
  res.status(200).json({
    success: true,
    data
  });
});

const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toSafeJSON()
    }
  });
});

const updateMe = asyncHandler(async (req, res) => {
  const data = await authService.updateOwnProfile(req.user._id, req.body);
  res.status(200).json({
    success: true,
    data
  });
});

const logout = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      message: 'Logged out'
    }
  });
});

module.exports = {
  register,
  login,
  getMe,
  updateMe,
  logout
};
