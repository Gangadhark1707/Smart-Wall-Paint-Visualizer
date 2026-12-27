
const fs = require('fs/promises');
const path = require('path');
const sharp = require('sharp');
const { randomUUID } = require('crypto');
const { Project, ROOM_TYPES } = require('../models/Project.model');
const { UPLOAD_ROOT } = require('../config/storage');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const ROOM_UPLOAD_DIR = path.join(UPLOAD_ROOT, 'rooms');
const MAX_PIXELS = 40000000;

const createRoomProject = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'ROOM_IMAGE_REQUIRED', 'Please select a room image');
  }

  let outputPath;

  try {
    const title = typeof req.body.title === 'string'
      ? req.body.title.trim()
      : 'Untitled Room';

    const roomType = typeof req.body.roomType === 'string'
      ? req.body.roomType
      : 'Living Room';

    if (!title || title.length > 100) {
      throw new ApiError(400, 'INVALID_TITLE', 'Title must contain 1 to 100 characters');
    }

    if (!ROOM_TYPES.includes(roomType)) {
      throw new ApiError(400, 'INVALID_ROOM_TYPE', 'Please select a valid room type');
    }

    let metadata;
    try {
      metadata = await sharp(req.file.path, {
        limitInputPixels: MAX_PIXELS,
        failOn: 'error'
      }).metadata();
    } catch (error) {
      throw new ApiError(400, 'INVALID_IMAGE_CONTENT', 'The uploaded file is not a valid JPG or PNG image');
    }

    if (!['jpeg', 'png'].includes(metadata.format)) {
      throw new ApiError(400, 'INVALID_IMAGE_CONTENT', 'The uploaded file is not a valid JPG or PNG image');
    }

    if (!metadata.width || !metadata.height ||
        metadata.width * metadata.height > MAX_PIXELS) {
      throw new ApiError(400, 'IMAGE_DIMENSIONS_INVALID', 'Image dimensions are too large or invalid');
    }

    const filename = `${randomUUID()}.jpg`;
    outputPath = path.join(ROOM_UPLOAD_DIR, filename);

    let processed;
    try {
      processed = await sharp(req.file.path, {
        limitInputPixels: MAX_PIXELS,
        failOn: 'error'
      })
        .rotate()
        .flatten({ background: '#FFFFFF' })
        .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: '4:4:4' })
        .toFile(outputPath);
    } catch (error) {
      throw new ApiError(400, 'INVALID_IMAGE_CONTENT', 'The uploaded file is not a valid decodable JPG or PNG image');
    }

    const projectId = new (require('mongoose').Types.ObjectId)();
    const project = new Project({
      _id: projectId,
      userId: req.user._id,
      title,
      roomType,
      originalImage: {
        url: `/api/v1/projects/${projectId}/image`,
        filename,
        width: processed.width,
        height: processed.height,
        mimeType: 'image/jpeg',
        sizeBytes: processed.size
      }
    });
    await project.save();

    res.status(201).json({
      success: true,
      data: {
        project: {
          id: project._id,
          title: project.title,
          roomType: project.roomType,
          imageUrl: project.originalImage.url,
          width: project.originalImage.width,
          height: project.originalImage.height,
          sizeBytes: project.originalImage.sizeBytes,
          createdAt: project.createdAt
        }
      }
    });
  } catch (error) {
    if (outputPath) {
      await fs.unlink(outputPath).catch(() => {});
    }
    throw error;
  } finally {
    await fs.unlink(req.file.path).catch(() => {});
  }
});

const listProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find({ userId: req.user._id })
    .sort({ updatedAt: -1 })
    .select('_id title roomType originalImage previewImageUrl wallLayers updatedAt createdAt');

  res.status(200).json({
    success: true,
    data: {
      projects: projects.map((project) => ({
        id: project._id,
        title: project.title,
        roomType: project.roomType,
        imageUrl: project.originalImage.url,
        previewImageUrl: project.previewImageUrl,
        wallLayerCount: project.wallLayers.length,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt
      }))
    }
  });
});

const getProject = asyncHandler(async (req, res) => {
  const project = await Project.findOne({
    _id: req.params.projectId,
    userId: req.user._id
  });

  if (!project) {
    throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Room project not found');
  }

  res.status(200).json({
    success: true,
    data: {
      project: {
        id: project._id,
        title: project.title,
        roomType: project.roomType,
        imageUrl: project.originalImage.url,
        previewImageUrl: project.previewImageUrl,
        width: project.originalImage.width,
        height: project.originalImage.height,
        sizeBytes: project.originalImage.sizeBytes,
        wallLayerCount: project.wallLayers.length,
        wallLayers: project.wallLayers,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt
      }
    }
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findOne({
    _id: req.params.projectId,
    userId: req.user._id
  });

  if (!project) {
    throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Room project not found');
  }

  if (req.body.title !== undefined) project.title = req.body.title;
  if (req.body.roomType !== undefined) project.roomType = req.body.roomType;
  if (req.body.wallLayers !== undefined) project.wallLayers = req.body.wallLayers;
  await project.save();

  res.status(200).json({
    success: true,
    data: {
      project: {
        id: project._id,
        title: project.title,
        roomType: project.roomType,
        imageUrl: project.originalImage.url,
        previewImageUrl: project.previewImageUrl,
        width: project.originalImage.width,
        height: project.originalImage.height,
        sizeBytes: project.originalImage.sizeBytes,
        wallLayerCount: project.wallLayers.length,
        wallLayers: project.wallLayers,
        createdAt: project.createdAt,
        updatedAt: project.updatedAt
      }
    }
  });
});

const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findOne({
    _id: req.params.projectId,
    userId: req.user._id
  }).select('originalImage previewImageUrl');

  if (!project) {
    throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Room project not found');
  }

  await Project.deleteOne({ _id: project._id, userId: req.user._id });

  const filename = project.originalImage?.filename;
  if (filename && /^[-a-zA-Z0-9_.]+\.[a-zA-Z0-9]+$/.test(filename)) {
    const rootPath = path.resolve(ROOM_UPLOAD_DIR);
    const filePath = path.resolve(rootPath, path.basename(filename));
    if (filePath.startsWith(rootPath + path.sep)) {
      await fs.unlink(filePath).catch(() => {});
    }
  }

  res.status(200).json({ success: true, data: { deleted: true } });
});

const getRoomImage = asyncHandler(async (req, res) => {
  const project = await Project.findOne({
    _id: req.params.projectId,
    userId: req.user._id
  }).select('originalImage');

  if (!project) {
    throw new ApiError(404, 'PROJECT_NOT_FOUND', 'Room project not found');
  }

  const filename = project.originalImage?.filename;
  if (!filename || !/^[-a-zA-Z0-9_.]+\.[a-zA-Z0-9]+$/.test(filename)) {
    throw new ApiError(400, 'INVALID_IMAGE_PATH', 'Invalid room image path');
  }

  const rootPath = path.resolve(ROOM_UPLOAD_DIR);
  const imagePath = path.resolve(rootPath, path.basename(filename));

  if (!imagePath.startsWith(rootPath + path.sep)) {
    throw new ApiError(400, 'INVALID_IMAGE_PATH', 'Invalid room image path');
  }

  res.type(project.originalImage.mimeType);
  res.setHeader('Cache-Control', 'private, no-store');
  res.sendFile(imagePath, (error) => {
    if (error && !res.headersSent) {
      res.status(404).json({
        success: false,
        error: {
          code: 'IMAGE_NOT_FOUND',
          message: 'Room image file is unavailable'
        }
      });
    }
  });
});

module.exports = {
  createRoomProject,
  listProjects,
  getProject,
  updateProject,
  deleteProject,
  getRoomImage
};

