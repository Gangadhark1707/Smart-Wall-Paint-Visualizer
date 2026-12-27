const { z } = require('zod');
const { ROOM_TYPES } = require('../models/Project.model');

const createProjectSchema = z.object({
  title: z.string().trim().min(1).max(100).optional(),
  roomType: z.enum(ROOM_TYPES).optional()
}).strict();

const updateProjectSchema = z.object({
  title: z.string().trim().min(1).max(100).optional(),
  roomType: z.enum(ROOM_TYPES).optional(),
  wallLayers: z.array(z.unknown()).max(12).optional()
}).strict().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'At least one project field is required' }
);

module.exports = {
  createProjectSchema,
  updateProjectSchema
};
