const mongoose = require('mongoose')
const { AppError } = require('../../utils/AppError')
const ClassModel = require('../class/class.model.js')
const FeeStructure = require('../fees/feeStructure.model.js')
const StudentPayment = require('../../models/studentPayments.model.js');

module.exports = {
  createFeeStructure: async (data, schoolId) => {
    const { classId, feeHeads, totalAmount, status } = data

    const classObjectId = new mongoose.Types.ObjectId(classId)
    const schoolObjectId = new mongoose.Types.ObjectId(schoolId)

    const existClass = await ClassModel.findOne({
      _id: classObjectId,
      schoolId: schoolObjectId,
    })

    if (!existClass) {
      throw new AppError(422, 'Class not found for this school.')
    }
    const sessionObjectId = existClass.academicSessionId
    if (existClass.academicSessionId.toString() !== sessionObjectId.toString()) {
      throw new AppError(422, 'Class does not belong to the given academic session.')
    }

    const existingFee = await FeeStructure.findOne({
      classId: classObjectId,
      academicSessionId: sessionObjectId,
      schoolId: schoolObjectId,
    })

    if (existingFee) {
      throw new AppError(409, 'Fee structure already exists for this class and academic session.')
    }

    const feeStructure = new FeeStructure({
      classId: classObjectId,
      academicSessionId: sessionObjectId,
      schoolId: schoolObjectId,
      feeHeads,
      totalAmount,
      status,
    })

    const result = await feeStructure.save()

    return result
  },

  updateFeeStructure: async (id, data, schoolId) => {
    const { feeHeads, status, classId } = data

    const feeId = new mongoose.Types.ObjectId(id)
    const schoolObjectId = new mongoose.Types.ObjectId(schoolId)

    // 🔍 Find existing fee
    const existingFee = await FeeStructure.findOne({
      _id: feeId,
      schoolId: schoolObjectId,
    })

    if (!existingFee) {
      throw new AppError(404, 'Fee structure not found.')
    }

    // =====================================================
    // 🔥 ADD THIS BLOCK (class update logic)
    // =====================================================
    if (classId) {
      if (!mongoose.Types.ObjectId.isValid(classId)) {
        throw new AppError(422, 'Invalid class ID.')
      }

      // 🔍 Get new class
      const newClass = await ClassModel.findOne({
        _id: new mongoose.Types.ObjectId(classId),
        schoolId: schoolObjectId,
      })

      if (!newClass) {
        throw new AppError(404, 'Class not found.')
      }

      // 🚨 Prevent duplicate fee structure
      const duplicate = await FeeStructure.findOne({
        classId: newClass._id,
        academicSessionId: newClass.academicSessionId,
        schoolId: schoolObjectId,
      })

      if (duplicate && duplicate._id.toString() !== existingFee._id.toString()) {
        throw new AppError(409, 'Fee structure already exists for the selected class.')
      }

      // ✅ Update class + academic session
      existingFee.classId = newClass._id
      existingFee.academicSessionId = newClass.academicSessionId
    }

    // =====================================================
    // 🔍 Get class again (your original logic)
    // =====================================================
    const existClass = await ClassModel.findOne({
      _id: existingFee.classId,
      schoolId: schoolObjectId,
    })

    if (!existClass) {
      throw new AppError(422, 'CLASS_NOT_FOUND_FOR_THIS_SCHOOL')
    }

    // ✅ Ensure academicSession still matches
    if (existClass.academicSessionId.toString() !== existingFee.academicSessionId.toString()) {
      throw new AppError(422, 'Academic session does not match with the class.')
    }

    // =====================================================
    // ⚠️ Validate feeHeads
    // =====================================================
    if (feeHeads !== undefined) {
      if (!Array.isArray(feeHeads) || feeHeads.length === 0) {
        throw new AppError(422, 'Invalid fee heads provided.')
      }
    }

    // =====================================================
    // 🧠 Recalculate totalAmount
    // =====================================================
    let calculatedTotal = existingFee.totalAmount

    if (feeHeads) {
      calculatedTotal = feeHeads.reduce((sum, item) => {
        return sum + (item.amount || 0)
      }, 0)
    }

    // =====================================================
    // 💾 Update fields
    // =====================================================
    if (feeHeads) existingFee.feeHeads = feeHeads
    if (status !== undefined) existingFee.status = status
    existingFee.totalAmount = calculatedTotal

    return await existingFee.save()
  },

  getFeeStructures: async (query, schoolId) => {
    const { classId, academicSessionId } = query

    const filter = {
      schoolId: new mongoose.Types.ObjectId(schoolId),
    }

    if (classId) {
      if (!mongoose.Types.ObjectId.isValid(classId)) {
        throw new AppError(422, 'Invalid Class Id')
      }
      filter.classId = new mongoose.Types.ObjectId(classId)
    }

    if (academicSessionId) {
      if (!mongoose.Types.ObjectId.isValid(academicSessionId)) {
        throw new AppError(422, 'Invalid Academic Session Id')
      }
      filter.academicSessionId = new mongoose.Types.ObjectId(academicSessionId)
    }

    const feeStructures = await FeeStructure.find(filter)
      .populate('classId', 'name')
      .populate('academicSessionId', 'name startDate endDate')
      .sort({ createdAt: -1 })

    if (!feeStructures.length) {
      throw new AppError(404, 'No fee structure found.')
    }

    return feeStructures
  },

  deleteFeeStructure: async (feeStructureId, schoolId) => {
    const feeStructureObjectId = new mongoose.Types.ObjectId(feeStructureId)
    const schoolObjectId = new mongoose.Types.ObjectId(schoolId)

    const feeStructure = await FeeStructure.findOne({
      _id: feeStructureObjectId,
      schoolId: schoolObjectId,
    })

    if (!feeStructure) {
      throw new AppError(404, 'Fee structure not found.')
    }

    await FeeStructure.deleteOne({
      _id: feeStructureObjectId,
      schoolId: schoolObjectId,
    })

    return feeStructure
  },

  createStudentPayment: async (
    schoolId,
    studentId,
    classId,
    academicSession,
    amount,
    paymentMode,
    remark
  ) => {
    try {
      const feeByClass = await FeeStructure.findOne({ schoolId, classId });

      if (!feeByClass) {
        throw new Error("Fee structure not found for this class");
      }

      const totalFee = feeByClass?.totalAmount || 0;

      const paidData = await StudentPayment.aggregate([
        {
          $match: {
            studentId: new mongoose.Types.ObjectId(studentId),
            classId: new mongoose.Types.ObjectId(classId),
            academicSession: new mongoose.Types.ObjectId(academicSession)
          }
        },
        {
          $group: {
            _id: null,
            totalPaid: { $sum: "$amount" }
          }
        }
      ]);

      const alreadyPaid = paidData[0]?.totalPaid || 0;

      if (alreadyPaid + amount > totalFee) {
        const err = new Error(
          `Payment exceeds total fee. Remaining amount: ${totalFee - alreadyPaid}`
        );
        err.statusCode = 400;
        err.isOperational = true;

        throw err;
      }

      const createPayment = await StudentPayment.create({
        schoolId,
        studentId,
        classId,
        academicSession,
        amount,
        paymentMode: paymentMode?.toUpperCase(),
        note: remark
      });

      return createPayment;

    } catch (error) {
      throw error;
    }
  }
}
