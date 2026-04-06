const { default: mongoose } = require('mongoose')
const { ObjectId } = require('mongoose').Types

const getAllClassesPipeline = (match, skip = 0, limit = 10) => {
  return [
    { $match: match },

    // -------- SECTIONS --------
    {
      $lookup: {
        from: 'sections',
        localField: '_id',
        foreignField: 'classId',
        as: 'sections',
      },
    },

    // -------- SUBJECTS --------
    {
      $lookup: {
        from: 'subjects',
        localField: 'subjects', // array of ObjectIds
        foreignField: '_id',
        as: 'subjects',
      },
    },

    // -------- Fallback if null --------
    {
      $addFields: {
        sections: { $ifNull: ['$sections', []] },
        subjects: { $ifNull: ['$subjects', []] },
      },
    },

    // -------- PROJECT FIELDS --------
    {
      $project: {
        name: 1,
        streams: 1,
        studentCount: 1,
        sections: 1,
        subjects: 1,
        academicSessionId: 1,
        createdAt: 1,
      },
    },

    { $sort: { name: 1 } },

    { $skip: skip },
    { $limit: limit },
  ]
}
const getClassByIdPipeline = (match) => {
  return [
    { $match: match },

    // -------- SECTIONS --------
    {
      $lookup: {
        from: 'sections',
        localField: '_id',
        foreignField: 'classId',
        as: 'sections',
      },
    },

    // -------- SUBJECTS --------
    {
      $lookup: {
        from: 'subjects',
        localField: 'subjects',
        foreignField: '_id',
        as: 'subjects',
      },
    },

    // -------- HANDLE NULL --------
    {
      $addFields: {
        sections: { $ifNull: ['$sections', []] },
        subjects: { $ifNull: ['$subjects', []] },
      },
    },

    // -------- PROJECT --------
    {
      $project: {
        name: 1,
        streams: 1,
        studentCount: 1,
        sections: 1,
        subjects: 1,
        academicSessionId: 1,
        createdAt: 1,
      },
    },
  ]
}
module.exports = {
  getAllClassesPipeline,
  getClassByIdPipeline,
}
