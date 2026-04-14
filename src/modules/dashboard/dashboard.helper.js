const { default: mongoose } = require('mongoose')

// const getTeacherDashboardPipeline = (schoolId, teacherId, startDate, endDate) => {
//   const teacherObjectId = new mongoose.Types.ObjectId(teacherId)
//   const schoolObjectId = new mongoose.Types.ObjectId(schoolId)

//   return [
//     // ✅ STEP 1: find sections where teacher is class teacher
//     {
//       $match: {
//         schoolId: schoolObjectId,
//         classTeacherId: teacherObjectId,
//       },
//     },

//     // =========================
//     // ✅ STUDENTS COUNT
//     // =========================
//     {
//       $lookup: {
//         from: 'enrollments',
//         let: {
//           classId: '$classId',
//           sectionId: '$_id',
//         },
//         pipeline: [
//           {
//             $match: {
//               $expr: {
//                 $and: [
//                   { $eq: ['$classId', '$$classId'] },
//                   { $eq: ['$sectionId', '$$sectionId'] },
//                   { $eq: ['$result', 'active'] },
//                 ],
//               },
//             },
//           },
//         ],
//         as: 'students',
//       },
//     },

//     // =========================
//     // ✅ ASSIGNMENTS COUNT (MONTH)
//     // =========================
//     {
//       $lookup: {
//         from: 'assignments',
//         let: {},
//         pipeline: [
//           {
//             $match: {
//               $expr: {
//                 $and: [
//                   { $eq: ['$schoolId', schoolObjectId] },
//                   { $eq: ['$uploadedBy', teacherObjectId] },
//                   { $gte: ['$createdAt', startDate] },
//                   { $lte: ['$createdAt', endDate] }
//                 ]
//               }
//             }
//           },
//           {
//             $group: {
//               _id: null,
//               totalAssignments: { $sum: 1 }
//             }
//           }
//         ],
//         as: 'assignmentsData'
//       }
//     },

//     // =========================
//     // ✅ ASSIGNMENT WEEKLY CHART  ✅ NEW
//     // =========================
//     {
//       $lookup: {
//         from: 'assignments',
//         let: {},
//         pipeline: [
//           {
//             $match: {
//               $expr: {
//                 $and: [
//                   { $eq: ['$schoolId', schoolObjectId] },
//                   { $eq: ['$uploadedBy', teacherObjectId] },
//                   { $gte: ['$createdAt', startDate] },
//                   { $lte: ['$createdAt', endDate] }
//                 ]
//               }
//             }
//           },
//           {
//             $addFields: {
//               week: {
//                 $ceil: {
//                   $divide: [{ $dayOfMonth: '$createdAt' }, 7]
//                 }
//               }
//             }
//           },
//           {
//             $group: {
//               _id: '$week',
//               count: { $sum: 1 }
//             }
//           }
//         ],
//         as: 'assignmentChartData' // ✅ NEW
//       }
//     },

//     // =========================
//     // ✅ ATTENDANCE (MONTH)
//     // =========================
//     {
//       $lookup: {
//         from: 'attendances',
//         let: {},
//         pipeline: [
//           {
//             $match: {
//               schoolId: schoolObjectId,
//               teacherId: teacherObjectId,
//               type: 'teacher',
//               date: { $gte: startDate, $lte: endDate },
//             },
//           },
//         ],
//         as: 'attendanceRecords',
//       },
//     },

//     // =========================
//     // ✅ SUBJECT COUNT
//     // =========================
//     {
//       $lookup: {
//         from: 'staffs',
//         let: {},
//         pipeline: [
//           {
//             $match: {
//               $expr: {
//                 $and: [
//                   { $eq: ['$user_id', teacherObjectId] },
//                   { $eq: ['$school_id', schoolObjectId] }
//                 ]
//               }
//             }
//           },
//           {
//             $project: {
//               totalSubjects: {
//                 $size: { $ifNull: ['$subjects', []] }
//               }
//             }
//           }
//         ],
//         as: 'subjectData'
//       }
//     },

//     // =========================
//     // ✅ FINAL CALCULATIONS
//     // =========================
//     {
//       $addFields: {
//         totalStudents: {
//           $size: { $ifNull: ['$students', []] }
//         },

//         totalAssignments: {
//           $ifNull: [
//             { $arrayElemAt: ['$assignmentsData.totalAssignments', 0] },
//             0
//           ]
//         },

//         presentDays: {
//           $size: { $ifNull: ['$attendanceRecords', []] }
//         },

//         totalSubjects: {
//           $ifNull: [
//             { $arrayElemAt: ['$subjectData.totalSubjects', 0] },
//             0
//           ]
//         },

//         assignmentChartData: {
//           $ifNull: ['$assignmentChartData', []] // ✅ IMPORTANT
//         }
//       },
//     },

//     // =========================
//     // ✅ MERGE ALL SECTIONS
//     // =========================
//     {
//       $group: {
//         _id: null,
//         totalStudents: { $sum: '$totalStudents' },
//         totalAssignments: { $sum: '$totalAssignments' },
//         presentDays: { $first: '$presentDays' },
//         totalSubjects: { $first: '$totalSubjects' },
//         assignmentChartData: { $first: '$assignmentChartData' } // ✅ NEW
//       },
//     },

//     {
//       $project: {
//         _id: 0,
//         totalStudents: 1,
//         totalAssignments: 1,
//         presentDays: 1,
//         totalSubjects: 1,
//         assignmentChartData: 1 // ✅ NEW
//       },
//     },
//   ]
// }

const getTeacherDashboardPipeline = (schoolId, teacherId, startDate, endDate, groupFormat) => {
  const teacherObjectId = new mongoose.Types.ObjectId(teacherId)
  const schoolObjectId = new mongoose.Types.ObjectId(schoolId)

  return [
    {
      $match: {
        schoolId: schoolObjectId,
        classTeacherId: teacherObjectId,
      },
    },

    // ✅ STUDENTS
    {
      $lookup: {
        from: 'enrollments',
        let: { classId: '$classId', sectionId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$classId', '$$classId'] },
                  { $eq: ['$sectionId', '$$sectionId'] },
                  { $eq: ['$result', 'active'] },
                ],
              },
            },
          },
        ],
        as: 'students',
      },
    },

    // ✅ ASSIGNMENTS (COUNT + CHART)
    {
      $lookup: {
        from: 'assignments',
        pipeline: [
          {
            $match: {
              schoolId: schoolObjectId,
              uploadedBy: teacherObjectId,
              createdAt: { $gte: startDate, $lte: endDate },
            },
          },
          {
            $facet: {
              total: [{ $count: 'count' }],
              chart: [
                { $addFields: { group: groupFormat } },
                {
                  $group: {
                    _id: '$group',
                    count: { $sum: 1 },
                  },
                },
                { $sort: { _id: 1 } },
              ],
            },
          },
        ],
        as: 'assignmentData',
      },
    },

    // ✅ ATTENDANCE
    {
      $lookup: {
        from: 'attendances',
        pipeline: [
          {
            $match: {
              schoolId: schoolObjectId,
              teacherId: teacherObjectId,
              type: 'teacher',
              date: { $gte: startDate, $lte: endDate },
            },
          },
        ],
        as: 'attendanceRecords',
      },
    },

    // ✅ SUBJECTS
    {
      $lookup: {
        from: 'staffs',
        pipeline: [
          {
            $match: {
              user_id: teacherObjectId,
              school_id: schoolObjectId,
            },
          },
          {
            $project: {
              totalSubjects: {
                $size: { $ifNull: ['$subjects', []] },
              },
            },
          },
        ],
        as: 'subjectData',
      },
    },

    // ✅ FINAL
    {
      $addFields: {
        totalStudents: { $size: '$students' },

        totalAssignments: {
          $ifNull: [{ $arrayElemAt: ['$assignmentData.total.count', 0] }, 0],
        },

        chartData: {
          $ifNull: [{ $arrayElemAt: ['$assignmentData.chart', 0] }, []],
        },

        presentDays: { $size: '$attendanceRecords' },

        totalSubjects: {
          $ifNull: [{ $arrayElemAt: ['$subjectData.totalSubjects', 0] }, 0],
        },
      },
    },

    {
      $group: {
        _id: null,
        totalStudents: { $sum: '$totalStudents' },
        totalAssignments: { $sum: '$totalAssignments' },
        presentDays: { $first: '$presentDays' },
        totalSubjects: { $first: '$totalSubjects' },
        chartData: { $first: '$chartData' },
      },
    },

    {
      $project: { _id: 0 },
    },
  ]
}
module.exports = {
  getTeacherDashboardPipeline,
}
