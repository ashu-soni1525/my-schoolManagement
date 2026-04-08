const mongoose = require('mongoose')
const asyncHandler = require('../../utils/asyncHandler')
const { AppError } = require('../../utils/AppError')
const feeService = require('../fees/fee.service')

const feeController = {
  createFeeStructure: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const { classId } = req.body
    if (!classId) {
      throw new AppError(422, 'Class ID and academic session ID are required.')
    }

    if (!mongoose.Types.ObjectId.isValid(classId)) {
      throw new AppError(422, 'Invalid Class Id')
    }

    const response = await feeService.createFeeStructure(req.body, schoolId)

    res.status(201).json({
      success: true,
      message: 'Fee structure created successfully',
      results: response,
    })
  }),

  updateFeeStructure: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const { id } = req.params // feeStructureId

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(422, 'Invalid Fee Structure Id')
    }

    const response = await feeService.updateFeeStructure(id, req.body, schoolId)

    res.status(200).json({
      success: true,
      message: 'Fee structure updated successfully',
      results: response,
    })
  }),
  getFeeStructures: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const response = await feeService.getFeeStructures(req.query, schoolId)

    res.status(200).json({
      success: true,
      message: 'Fee structures fetched successfully',
      results: response,
    })
  }),

  deleteFeeStructure: asyncHandler(async (req, res) => {
    const schoolId = req.user.school_id
    const { id } = req.params

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new AppError(422, 'Invalid Fee Structure Id')
    }

    const response = await feeService.deleteFeeStructure(id, schoolId)

    res.status(200).json({
      success: true,
      message: 'Fee structure deleted successfully',
      results: response,
    })
  }),

  createStudentPayment: asyncHandler(async (req, res) => {
    try {
      const schoolId = req.user.school_id;
      const { studentId, classId, academicSession, amount, paymentMode, remark } = req.body;

      const data = await feeService.createStudentPayment(
        schoolId,
        studentId,
        classId,
        academicSession,
        amount,
        paymentMode,
        remark
      );

      res.status(201).json({
        status: true,
        message: "Student payment created successfully",
        result: data
      })
    } catch (error) {
      console.log("Error in controller", error.message);
      throw error;
    }
  })
}

module.exports = feeController
