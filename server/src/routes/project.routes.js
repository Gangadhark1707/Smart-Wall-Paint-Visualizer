const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const roomUpload = require('../middlewares/roomUpload.middleware');
const validate = require('../middlewares/validate.middleware');
const projectController = require('../controllers/project.controller');
const {
  createProjectSchema,
  updateProjectSchema
} = require('../validators/project.validator');

const router = express.Router();

router.use(authMiddleware);
router.post('/', roomUpload.single('roomImage'), validate(createProjectSchema), projectController.createRoomProject);
router.get('/', projectController.listProjects);
router.get('/:projectId', projectController.getProject);
router.patch('/:projectId', validate(updateProjectSchema), projectController.updateProject);
router.delete('/:projectId', projectController.deleteProject);
router.get('/:projectId/image', projectController.getRoomImage);

module.exports = router;
