const router = require('express').Router()
const validationRule = require('../../validations/admin/admin.validation.js')
const adminClassController = require('../class/class.controller.js')
const { protectAdmin } = require('../../middleware/auth.middleware.js')

//////////////----------class routes------------------////////////////

router.post(
  '/class',
  protectAdmin,
  validationRule.validate('registerClass'),
  adminClassController.addClassController
)
router.put(
  '/class/:classId',
  protectAdmin,
  validationRule.validate('updateClass'),
  adminClassController.updateClassController
)
router.get('/class/get/all', protectAdmin, adminClassController.getAllClassesController)
router.delete('/class/:id', protectAdmin, adminClassController.deleteClassController)
router.get('/class/get/:id', protectAdmin, adminClassController.getClassByIdController)

//////////////----------section routes------------------////////////////

router.post('/create-section', protectAdmin, adminClassController.createSectionController)
router.get('/get-sections', protectAdmin, adminClassController.getSectionsController)
router.put('/update-section/:id', protectAdmin, adminClassController.updateSectionController)
router.delete('/delete-section/:id', protectAdmin, adminClassController.deleteSectionController)
router.get('/get-section/:id', protectAdmin, adminClassController.getSectionByIdController)

//////////////----------subjects routes------------------////////////////

router.post('/subject/reg', protectAdmin, adminClassController.addSubjectsController)
router.put('/subject/:subjectId', protectAdmin, adminClassController.updateSubjectController)
router.get('/get/subjects', protectAdmin, adminClassController.getAllSubjectsController)
router.delete(
  '/delete/subject/:subjectId',
  protectAdmin,
  adminClassController.deleteSubjectController
)
// "69d35d03483f280368a0458e"
//////////////----------assign subjects in class routes------------------////////////////

router.put(
  '/update-subjects/:classId',
  protectAdmin,
  adminClassController.updateSubjectsOfClassController
)
router.get('/subjects/:classId', protectAdmin, adminClassController.getSubjectsOfClassController)

router.delete(
  '/remove-subjects/:classId',
  protectAdmin,
  adminClassController.removeSubjectsFromClassController
)
router.patch(
  '/subject/toggle/:subjectId',
  protectAdmin,
  adminClassController.toggleSubjectStatusController
)

//////////////----------MAKE CLASS TEACHER ------------------////////////////

router.post(
  '/class-teacher/:sectionId',
  protectAdmin,
  adminClassController.assignClassTeacherController
)

router.get(
  '/class-teacher/:sectionId',
  protectAdmin,
  adminClassController.getSectionsWithClassTeacherController
)

router.delete(
  '/class-teacher/:sectionId',
  protectAdmin,
  adminClassController.deleteClassTeacherController
)
router.get('/teachers', protectAdmin, adminClassController.getAllTeachersController)

//////////////----------ASSIGN SUBJECT AND CLASS TO TEACHER  ------------------////////////////

router.post('/assign-subject', protectAdmin, adminClassController.assignSubjectTeacherController)

// STUDENT DATA

router.get('/student-list', protectAdmin, adminClassController.getStudentData)
router.get('/student-detail/:id', protectAdmin, adminClassController.getStudentDetails)
router.get('/sections/by-class/:classId', protectAdmin, adminClassController.getSectionsByClass)
module.exports = router
