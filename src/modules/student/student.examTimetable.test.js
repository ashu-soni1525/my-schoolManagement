const test = require('node:test')
const assert = require('node:assert/strict')
const mongoose = require('mongoose')

const studentService = require('./student.service')
const StudentDetails = require('./studentDetails.model')
const Enrollment = require('./enrollment.model')
const { ExamSubject } = require('../exam/exam.model')

const originalStudentFindOne = StudentDetails.findOne
const originalEnrollmentAggregate = Enrollment.aggregate
const originalExamSubjectAggregate = ExamSubject.aggregate

const makeLean = (value) => ({
  lean: async () => value,
})

test('Valid student should get own exam timetable only', async () => {
  const userId = new mongoose.Types.ObjectId()
  const schoolId = new mongoose.Types.ObjectId()
  const studentDetailId = new mongoose.Types.ObjectId()
  const classId = new mongoose.Types.ObjectId()
  const sectionId = new mongoose.Types.ObjectId()

  StudentDetails.findOne = () => makeLean({ _id: studentDetailId, userId, schoolId })

  Enrollment.aggregate = async () => [
    {
      studentId: studentDetailId,
      classId,
      sectionId,
      className: '10',
      sectionName: 'A',
    },
  ]

  ExamSubject.aggregate = async () => [
    {
      examId: new mongoose.Types.ObjectId(),
      examName: 'Mid Term',
      examStatus: 'published',
      subjectId: new mongoose.Types.ObjectId(),
      subject: 'Mathematics',
      examDate: new Date('2026-10-10T09:00:00.000Z'),
      examTime: '14:30',
      examType: null,
      maxMarks: 100,
      passMarks: 40,
    },
  ]

  const result = await studentService.getStudentExamTimetableService({
    userId: String(userId),
    schoolId: String(schoolId),
  })

  assert.equal(String(result.studentId), String(studentDetailId))
  assert.equal(String(result.class.id), String(classId))
  assert.equal(String(result.section.id), String(sectionId))
  assert.equal(result.timetable.length, 1)
  assert.equal(result.timetable[0].subject, 'Mathematics')
})

test('Student cannot access timetable outside own class scope', async () => {
  const userId = new mongoose.Types.ObjectId()
  const schoolId = new mongoose.Types.ObjectId()
  const studentDetailId = new mongoose.Types.ObjectId()
  const ownClassId = new mongoose.Types.ObjectId()

  let capturedPipeline = null

  StudentDetails.findOne = () => makeLean({ _id: studentDetailId, userId, schoolId })

  Enrollment.aggregate = async () => [
    {
      studentId: studentDetailId,
      classId: ownClassId,
      sectionId: new mongoose.Types.ObjectId(),
      className: '9',
      sectionName: 'B',
    },
  ]

  ExamSubject.aggregate = async (pipeline) => {
    capturedPipeline = pipeline
    return []
  }

  const result = await studentService.getStudentExamTimetableService({
    userId: String(userId),
    schoolId: String(schoolId),
  })

  const examLookupStage = capturedPipeline.find(
    (stage) => stage.$lookup && stage.$lookup.from === 'exams'
  )
  const examMatch = examLookupStage.$lookup.pipeline[0].$match

  assert.equal(String(examMatch.classId), String(ownClassId))
  assert.deepEqual(result.timetable, [])
})

test('No timetable available should return empty timetable array', async () => {
  const userId = new mongoose.Types.ObjectId()
  const schoolId = new mongoose.Types.ObjectId()
  const studentDetailId = new mongoose.Types.ObjectId()

  StudentDetails.findOne = () => makeLean({ _id: studentDetailId, userId, schoolId })

  Enrollment.aggregate = async () => [
    {
      studentId: studentDetailId,
      classId: new mongoose.Types.ObjectId(),
      sectionId: new mongoose.Types.ObjectId(),
      className: '8',
      sectionName: 'A',
    },
  ]

  ExamSubject.aggregate = async () => []

  const result = await studentService.getStudentExamTimetableService({
    userId: String(userId),
    schoolId: String(schoolId),
  })

  assert.ok(Array.isArray(result.timetable))
  assert.equal(result.timetable.length, 0)
})

test.after(() => {
  StudentDetails.findOne = originalStudentFindOne
  Enrollment.aggregate = originalEnrollmentAggregate
  ExamSubject.aggregate = originalExamSubjectAggregate
})
