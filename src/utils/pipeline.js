const { default: mongoose } = require('mongoose')
const { ObjectId } = require('mongoose').Types

// const getAllClassesPipeline = (match, skip = 0, limit = 10) => {
//   return [
//     { $match: match },

//     // -------- SECTIONS --------
//     {
//       $lookup: {
//         from: 'sections',
//         localField: '_id',
//         foreignField: 'classId',
//         as: 'sections',
//       },
//     },

//     // -------- SUBJECTS --------
//     {
//       $lookup: {
//         from: 'subjects',
//         localField: 'subjects', // array of ObjectIds
//         foreignField: '_id',
//         as: 'subjects',
//       },
//     },

//     // -------- Fallback if null --------
//     {
//       $addFields: {
//         sections: { $ifNull: ['$sections', []] },
//         subjects: { $ifNull: ['$subjects', []] },
//       },
//     },

//     // -------- PROJECT FIELDS --------
//     {
//       $project: {
//         name: 1,
//         streams: 1,
//         studentCount: 1,
//         sections: 1,
//         subjects: 1,
//         academicSessionId: 1,
//         createdAt: 1,
//       },
//     },

//     { $sort: { name: 1 } },

//     { $skip: skip },
//     { $limit: limit },
//   ]
// }

const getAllClassesPipeline = (match, skip = 0, limit = 10, teacherId = null) => {
  const teacherObjectId = teacherId ? new mongoose.Types.ObjectId(teacherId) : null

  const pipeline = [
    { $match: match },

    ...(teacherId
      ? [
          {
            $lookup: {
              from: 'timetables',
              let: { classId: '$_id' },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ['$classId', '$$classId'] },
                        {
                          $anyElementTrue: {
                            $map: {
                              input: '$entries',
                              as: 'e',
                              in: {
                                $eq: ['$$e.teacherId', teacherObjectId],
                              },
                            },
                          },
                        },
                      ],
                    },
                  },
                },
              ],
              as: 'assignedTimetables',
            },
          },
          {
            $match: {
              assignedTimetables: { $ne: [] },
            },
          },

          {
            $lookup: {
              from: 'timetables',
              let: { classId: '$_id' },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ['$classId', '$$classId'] },
                        {
                          $anyElementTrue: {
                            $map: {
                              input: '$entries',
                              as: 'e',
                              in: {
                                $eq: ['$$e.teacherId', teacherObjectId],
                              },
                            },
                          },
                        },
                      ],
                    },
                  },
                },
                {
                  $group: {
                    _id: null,
                    sectionIds: { $addToSet: '$sectionId' },
                  },
                },
              ],
              as: 'filteredSections',
            },
          },

          {
            $lookup: {
              from: 'sections',
              let: {
                sectionIds: {
                  $ifNull: [
                    { $arrayElemAt: ['$filteredSections.sectionIds', 0] },
                    [],
                  ],
                },
              },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $in: ['$_id', '$$sectionIds'],
                    },
                  },
                },
              ],
              as: 'sections',
            },
          },
        ]
      : [
          {
            $lookup: {
              from: 'sections',
              localField: '_id',
              foreignField: 'classId',
              as: 'sections',
            },
          },
        ]),

    {
      $lookup: {
        from: 'subjects',
        localField: 'subjects',
        foreignField: '_id',
        as: 'subjects',
      },
    },

    {
      $addFields: {
        sections: { $ifNull: ['$sections', []] },
        subjects: { $ifNull: ['$subjects', []] },
      },
    },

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

  return pipeline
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
