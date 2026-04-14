const mongoose = require("mongoose");
const Parent = require("../parent/parent.model");
const StudentDetails = require("../student/studentDetails.model");
const { AppError } = require("../../utils/AppError");

const getParentDashboardService = async ({ userId, schoolId }) => {
  const parent = await Parent.findOne({ userId, schoolId }).lean();
  if (!parent) throw new AppError(404, "Parent not found");

  const studentIds = parent.children.map((c) => c.studentId);

  const today = new Date().toLocaleString("en-US", { weekday: "long" });

  const pipeline = [
    {
      $match: {
        userId: { $in: studentIds },
        schoolId: new mongoose.Types.ObjectId(schoolId),
      },
    },

    // 👤 USER
    {
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "_id",
        as: "user",
      },
    },
    { $unwind: "$user" },

    // 🎓 ENROLLMENT
    {
      $lookup: {
        from: "enrollments",
        localField: "_id",
        foreignField: "studentId",
        as: "enrollment",
      },
    },
    { $unwind: "$enrollment" },

    // 🏫 CLASS
    {
      $lookup: {
        from: "classes",
        localField: "enrollment.classId",
        foreignField: "_id",
        as: "class",
      },
    },
    { $unwind: "$class" },

    // ================= 📊 ATTENDANCE =================
    {
      $lookup: {
        from: "attendances",
        let: { studentId: "$_id" },
        pipeline: [
          { $unwind: "$studentEntries" },
          {
            $match: {
              $expr: {
                $eq: ["$studentEntries.studentId", "$$studentId"],
              },
            },
          },
          {
            $project: {
              date: 1,
              status: "$studentEntries.status",
              remarks: "$studentEntries.remarks",
              markedAt: "$studentEntries.markedAt",
            },
          },
          { $sort: { date: -1 } },
        ],
        as: "attendance",
      },
    },

    // ================= 📚 ASSIGNMENTS =================
    {
      $lookup: {
        from: "assignments",
        let: {
          classId: "$enrollment.classId",
          sectionId: "$enrollment.sectionId",
        },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$classId", "$$classId"] },
                  { $eq: ["$sectionId", "$$sectionId"] },
                ],
              },
            },
          },
        ],
        as: "assignments",
      },
    },

    // ================= 📝 SUBMISSIONS =================
    {
      $lookup: {
        from: "submissions",
        localField: "userId",
        foreignField: "studentId",
        as: "submissions",
      },
    },

    // ================= 💰 FEES =================
    {
      $lookup: {
        from: "studentpayments",
        localField: "_id",
        foreignField: "studentId",
        as: "payments",
      },
    },

    // ================= 📝 EXAM RESULTS =================
    {
      $lookup: {
        from: "examresults",
        localField: "userId",
        foreignField: "studentId",
        as: "examResults",
      },
    },

    // ================= 📝 EXAM MARKS =================
    {
      $lookup: {
        from: "exammarks",
        localField: "userId",
        foreignField: "studentId",
        as: "examMarks",
      },
    },

    // ================= 📝 EXAMS =================
    {
      $lookup: {
        from: "exams",
        localField: "examResults.examId",
        foreignField: "_id",
        as: "examInfo",
      },
    },

    // ================= 📝 EXAM SUBJECTS =================
    {
      $lookup: {
        from: "examsubjects",
        localField: "examMarks.subjectId",
        foreignField: "subjectId",
        as: "examSubjects",
      },
    },

    // ================= 🕒 TODAY CLASSES =================
    {
      $lookup: {
        from: "timetables",
        let: {
          classId: "$enrollment.classId",
          sectionId: "$enrollment.sectionId",
        },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$classId", "$$classId"] },
                  { $eq: ["$sectionId", "$$sectionId"] },
                ],
              },
            },
          },
          { $unwind: "$entries" },
          {
            $match: {
              $expr: { $eq: ["$entries.day", today] },
            },
          },
        ],
        as: "todayClasses",
      },
    },

    // ================= 🔥 CALCULATIONS =================
    {
      $addFields: {
        present: {
          $size: {
            $filter: {
              input: "$attendance",
              as: "a",
              cond: { $eq: ["$$a.status", "present"] },
            },
          },
        },

        totalAttendance: { $size: "$attendance" },

        attendancePercentage: {
          $cond: [
            { $eq: [{ $size: "$attendance" }, 0] },
            0,
            {
              $multiply: [
                {
                  $divide: [
                    {
                      $size: {
                        $filter: {
                          input: "$attendance",
                          as: "a",
                          cond: { $eq: ["$$a.status", "present"] },
                        },
                      },
                    },
                    { $size: "$attendance" },
                  ],
                },
                100,
              ],
            },
          ],
        },

        totalAssignments: { $size: "$assignments" },

        submittedAssignments: {
          $size: "$submissions",
        },

        pendingAssignments: {
          $subtract: [
            { $size: "$assignments" },
            { $size: "$submissions" },
          ],
        },

        totalPaid: {
          $sum: {
            $map: {
              input: "$payments",
              as: "p",
              in: {
                $cond: [
                  { $eq: ["$$p.status", "SUCCESS"] },
                  "$$p.amount",
                  0,
                ],
              },
            },
          },
        },
      },
    },

    // ================= 📦 FINAL =================
    {
      $project: {
        _id: 0,

        student: {
          id: "$userId",
          name: "$user.name",
          class: "$class.name",
          rollNumber: "$enrollment.rollNumber",
        },

        summary: {
          attendancePercentage: {
            $round: ["$attendancePercentage", 2],
          },
          totalAssignments: "$totalAssignments",
          pendingAssignments: "$pendingAssignments",
          totalExams: { $size: "$examResults" },
        },

        attendance: {
          recent: { $slice: ["$attendance", 7] },
        },

        assignments: "$assignments",

        exams: {
          results: "$examResults",
          marks: "$examMarks",
          examInfo: "$examInfo",
        },

        todayClasses: "$todayClasses",

        fees: {
          totalPaid: "$totalPaid",
        },
      },
    },
  ];

  const children = await StudentDetails.aggregate(pipeline);

  return {
    parent: {
      id: parent.userId,
    },
    children,
  };
};

module.exports = {
  getParentDashboardService,
};