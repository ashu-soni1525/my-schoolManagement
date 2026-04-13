const router = require('express').Router()
const validationRule = require('../../validations/admin/admin.validation.js')
const adminClassController = require('../class/class.controller.js')
const { authenticate, authorizeRoles } = require('../../middleware/auth.middleware.js')
const subscriptionGuard = require('../../middleware/subscriptionGuard.middleware.js')

//////////////----------class routes------------------////////////////

router.use(authenticate, subscriptionGuard, authorizeRoles('ADMIN'))

router.post(
  '/class',
  validationRule.validate('registerClass'),
  adminClassController.addClassController
)
router.put(
  '/class/:classId',
  validationRule.validate('updateClass'),
  adminClassController.updateClassController
)
router.get('/class/get/all', adminClassController.getAllClassesController)
router.delete('/class/:id', adminClassController.deleteClassController)
router.get('/class/get/:id', adminClassController.getClassByIdController)

//////////////----------section routes------------------////////////////

router.post('/create-section', adminClassController.createSectionController)
router.get('/get-sections', adminClassController.getSectionsController)
router.put('/update-section/:id', adminClassController.updateSectionController)
router.delete('/delete-section/:id', adminClassController.deleteSectionController)
router.get('/get-section/:id', adminClassController.getSectionByIdController)

//////////////----------subjects routes------------------////////////////

router.post('/subject/reg', adminClassController.addSubjectsController)
router.put('/subject/:subjectId', adminClassController.updateSubjectController)
router.get('/get/subjects', adminClassController.getAllSubjectsController)
router.delete(
  '/delete/subject/:subjectId',

  adminClassController.deleteSubjectController
)
// "69d35d03483f280368a0458e"
//////////////----------assign subjects in class routes------------------////////////////

router.put(
  '/update-subjects/:classId',

  adminClassController.updateSubjectsOfClassController
)
router.get('/subjects/:classId', adminClassController.getSubjectsOfClassController)

router.delete(
  '/remove-subjects/:classId',

  adminClassController.removeSubjectsFromClassController
)
router.patch(
  '/subject/toggle/:subjectId',

  adminClassController.toggleSubjectStatusController
)

//////////////----------MAKE CLASS TEACHER ------------------////////////////

router.post(
  '/class-teacher/:sectionId',

  adminClassController.assignClassTeacherController
)

router.get(
  '/class-teacher/:sectionId',

  adminClassController.getSectionsWithClassTeacherController
)

router.delete(
  '/class-teacher/:sectionId',

  adminClassController.deleteClassTeacherController
)
router.get('/teachers', adminClassController.getAllTeachersController)

//////////////----------ASSIGN SUBJECT AND CLASS TO TEACHER  ------------------////////////////

router.post('/assign-subject', adminClassController.assignSubjectTeacherController)

// STUDENT DATA

router.get('/student-list', protectAdmin, adminClassController.getStudentData)
router.get('/student-detail/:id', protectAdmin, adminClassController.getStudentDetails)
router.get('/sections/by-class/:classId', protectAdmin, adminClassController.getSectionsByClass)
module.exports = router
