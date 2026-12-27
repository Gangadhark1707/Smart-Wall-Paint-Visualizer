const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User.model');
const ApiError = require('../utils/ApiError');
const { recordAuditLog } = require('./auditLog.service');

const BCRYPT_ROUNDS = 12;

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role
    },
    env.JWT_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: env.JWT_EXPIRES_IN
    }
  );
}

async function registerUser({ name, email, password }) {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'EMAIL_EXISTS', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: 'user',
    isActive: true
  });

  const accessToken = signAccessToken(user);
  return {
    user: user.toSafeJSON(),
    accessToken
  };
}

async function loginUser({ email, password }, req = null) {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'ACCOUNT_SUSPENDED', 'Account has been deactivated by an administrator');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  user.lastLoginAt = new Date();
  await user.save();

  if (user.role === 'admin') {
    await recordAuditLog({
      actorId: user._id,
      actorEmail: user.email,
      action: 'ADMIN_LOGIN',
      targetType: 'auth',
      targetId: user._id,
      summary: `Admin ${user.email} signed in`,
      req
    });
  }

  const accessToken = signAccessToken(user);
  return {
    user: user.toSafeJSON(),
    accessToken
  };
}

async function updateOwnProfile(userId, { name, currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  }

  if (name) {
    user.name = name;
  }

  if (newPassword) {
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new ApiError(400, 'INVALID_PASSWORD', 'Current password is incorrect');
    }
    user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  }

  await user.save();
  return {
    user: user.toSafeJSON()
  };
}

module.exports = {
  signAccessToken,
  registerUser,
  loginUser,
  updateOwnProfile
};
